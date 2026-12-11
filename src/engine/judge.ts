import type { CaseFile, Debater, FormatDef, PanelVote, Side, SpeechRecord, SpeakerScore, TeamResult, Verdict } from './types'
import type { LlmSpeechScore } from './llm'
import { snippetOf } from './debaters'

let seed = 7
export function reseedJudge() { seed = Math.floor(Math.random() * 1e9) }
function rnd(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}
function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)) }

const QUALITY_WORDS = ['because', 'therefore', 'impact', 'weigh', 'compare', 'stakeholder', 'example', 'evidence', 'mechanism', 'outweigh', 'clash', 'framework', 'definition', 'so that', 'which means', 'in reality', 'for example', 'first', 'second', 'finally', '因为', '所以', '影响', '比较', '权衡', '例子', '机制', '定义', '标准', '交锋']

/** 评估用户自述要点的质量 0-10 */
function evalUserNotes(notes: string | undefined): number {
  if (!notes || notes.trim().length < 4) return 2.5
  const lower = notes.toLowerCase()
  const hits = QUALITY_WORDS.filter(w => lower.includes(w)).length
  const lenScore = clamp(notes.trim().length / 40, 0, 4)
  return clamp(2 + hits * 1.1 + lenScore, 2, 10)
}

/** 时间利用评分 0-10 */
function evalTime(used: number, target: number): number {
  const r = used / target
  if (r >= 0.75 && r <= 1.0) return 10
  if (r >= 0.6 && r < 0.75) return 8
  if (r > 1.0 && r <= 1.1) return 7
  if (r >= 0.45 && r < 0.6) return 6
  if (r > 1.1) return 4
  return 4
}

function catLabel(total: number): string {
  if (total >= 78) return '表现非常出色，已具备成熟辩手风范'
  if (total >= 72) return '发挥稳健，职责完成度高'
  if (total >= 66) return '基本完成任务，但深度与交锋仍有提升空间'
  return '尚在起步阶段，需要补强论证完整性与临场应对'
}

interface EvalInput {
  format: FormatDef
  records: SpeechRecord[]
  debaters: Debater[]
  motion: string
  propCase: CaseFile
  oppCase: CaseFile
  poiAskedByUser: number
  /** 用户实际提出的 POI / 交叉盘问问题原文（用于评估提问质量） */
  userPoiQuestions: string[]
}

/** POI/盘问提问质量 0-10：官方标准看重问题是否攻击机制、是否简短尖锐 */
function evalPoiQuestions(qs: string[]): number {
  if (!qs.length) return 0
  const mechanismWords = ['why', 'how', 'prove', 'evidence', 'mechanism', 'guarantee', 'ensure', 'what stops', 'even if', '为什么', '怎么证明', '如何', '机制', '证据', '保证', '即便', '数据']
  let score = 0
  for (const q of qs) {
    const lower = q.toLowerCase()
    const hits = mechanismWords.filter(w => lower.includes(w)).length
    const short = q.trim().length <= 60 ? 1.5 : q.trim().length <= 110 ? 0.8 : 0.2
    score += clamp(2 + hits * 1.8 + short, 2, 10)
  }
  return Math.round((score / qs.length) * 10) / 10
}

type WeakKey = 'time' | 'poi' | 'mechanism' | 'notes'

interface BallotResult {
  winner: string
  winnerSide: Side | null
  speakerScores: SpeakerScore[]
  teamResults: TeamResult[]
  rfd: string
  rfdEn: string
  userFeedback: string[]
  trainingFocus: string[]
  weaknesses: WeakKey[]
}

/** 单张评分单：weights = [内容权重, 表达权重, 策略权重]，裁判团中每位裁判倾向不同 */
function runBallot(input: EvalInput, w: number[] = [1, 1, 1]): BallotResult {
  reseedJudge()
  const { format, records, motion, propCase, oppCase } = input
  const speakerScores: SpeakerScore[] = []
  const userFeedback: string[] = []
  const trainingFocus: string[] = []
  const weakSet = new Set<WeakKey>()

  const slotById = new Map(format.slots.map(sl => [sl.id, sl]))
  const poiQ = evalPoiQuestions(input.userPoiQuestions)

  // WSDA 一对一：按辩手聚合（立论/驳论/小结三个环节取平均），与真实 Ballot 一致
  if (format.scoring === 'wsda') {
    const cats = ['Analysis', 'Reasoning', 'Rebuttal', 'Cross Examination', 'Delivery', 'Overall Impact']
    const catW = [w[0], w[0], w[0], w[2], w[1], w[2]]
    const speechRecs = records.filter(r => {
      const sl = slotById.get(r.slotId)
      return sl && (sl.kind === 'constructive' || sl.kind === 'rebuttal' || sl.kind === 'summary')
    })
    const sides = [...new Set(speechRecs.map(r => r.speaker.side))]
    for (const side of sides) {
      const recs = speechRecs.filter(r => r.speaker.side === side)
      const d = recs[0].speaker
      const marks = cats.map((_, ci) => {
        const per = recs.map(rec => {
          const slot = slotById.get(rec.slotId)!
          if (rec.isUser) {
            const q = evalUserNotes(rec.userNotes)
            const t = evalTime(rec.usedSec, slot.durationSec)
            const base = (q + t) / 20 + (rec.poiAccepted > 0 || input.poiAskedByUser > 0 ? 0.08 : 0)
            const raw = clamp(base * 2 + (rnd() - 0.4) * 0.6 + (ci === 2 && rec.userNotes && rec.userNotes.length > 30 ? 0.3 : 0), 0, 2)
            return Math.round(raw * 2) / 2
          }
          const m = d.level === 'novice' ? 0.75 : d.level === 'intermediate' ? 1.25 : 1.75
          return clamp(Math.round((m + (rnd() - 0.5) * 0.8) * 2) / 2, 0, 2)
        })
        const avg = per.reduce((a, b) => a + b, 0) / per.length
        return clamp(Math.round(avg * catW[ci] * 2) / 2, 0, 2)
      })
      const total = 18 + marks.reduce((a, b) => a + b, 0)
      // WSDA 官方六项评分的逐项依据
      const userRecs = recs.filter(r => r.isUser)
      const breakdown: string[] = []
      if (userRecs.length) {
        const avgQ = userRecs.reduce((a, r) => a + evalUserNotes(r.userNotes), 0) / userRecs.length
        const avgT = userRecs.reduce((a, r) => a + evalTime(r.usedSec, slotById.get(r.slotId)?.durationSec ?? 120), 0) / userRecs.length
        const voiceRec = userRecs.find(r => r.voiceStats && r.voiceStats.words > 0)
        breakdown.push(`Analysis 分析（${marks[0]}/2）：${avgQ >= 7.5 ? '能拆解议题核心矛盾并按利益相关者展开' : avgQ >= 5 ? '有分析意识，但对议题核心张力的拆解不深' : '更多是立场宣告而非分析——未回答"为什么这是真问题"'}`)
        breakdown.push(`Reasoning 推理（${marks[1]}/2）：${avgQ >= 7.5 ? '因果链完整（机制→概率→影响）' : '因果链存在断点——从前提跳到结论，中间环节未证明'}`)
        breakdown.push(`Rebuttal 反驳（${marks[2]}/2）：${avgQ >= 6 ? '反驳攻击对方论证而非立场' : '反驳停留在"我不同意"层面，未攻击对方的机制或证据'}`)
        breakdown.push(`Cross Examination 交叉盘问（${marks[3]}/2）：${input.userPoiQuestions.length ? (poiQ >= 6 ? '提问打在对方机制与证据上，简短尖锐' : '提问偏事实确认，应更多攻击机制与举证责任') : '没有有效提问记录——盘问环节是展示理解的直接机会'}`)
        breakdown.push(`Delivery 表达（${marks[4]}/2）：${voiceRec?.voiceStats ? `语速 ${voiceRec.voiceStats.wpm} WPM，填充词 ${voiceRec.voiceStats.fillers} 次` : avgT >= 8 ? '时间利用率高，节奏稳定' : '时间利用率偏低，内容量不足'}`)
        breakdown.push(`Overall Impact 整体影响（${marks[5]}/2）：权衡比较（为什么我方影响更重要）${avgQ >= 7 ? '贯穿发言' : '不足——小结环节务必做 weighing'}`)
      }
      speakerScores.push({
        speaker: d, slotLabel: side === 'prop' ? '正方 PRO（立论/驳论/小结）' : '反方 CON（立论/驳论/小结）',
        categories: cats.map((c, i) => ({ label: c, score: marks[i], max: 2 })),
        total,
        comment: catLabel(60 + (total - 18) * 3),
        breakdown,
      })
    }
  }

  for (const rec of records) {
    const slot = slotById.get(rec.slotId)
    if (!slot) continue
    if (slot.kind === 'prepbreak') continue
    const d = rec.speaker

    if (format.scoring === 'wsda') {
      // 已在上方按辩手聚合
    } else {
      // WSDC/JWSD/BP：Content / Style / Strategy
      const isReply = slot.kind === 'reply'
      const maxes = isReply ? [20, 20, 10] : [40, 40, 20]
      const q = rec.isUser ? evalUserNotes(rec.userNotes) : 0
      const t = evalTime(rec.usedSec, slot.durationSec)
      let vals: number[]
      if (rec.isUser) {
        const poiBonus = clamp(rec.poiAccepted, 0, 2) * 0.5 + clamp(rec.poiOffered, 0, 3) * 0.4 + input.poiAskedByUser * 0.3
        vals = maxes.map((mx, i) => {
          const qShare = i === 0 ? q * (mx / 10) * 0.8 : i === 1 ? ((q + t) / 2) * (mx / 10) : t * (mx / 10) * 0.6 + poiBonus
          return clamp((qShare + mx * 0.1 + rnd() * mx * 0.08) * w[i], mx * 0.55, mx)
        })
      } else {
        const m = d.level === 'novice' ? 0.68 : d.level === 'intermediate' ? 0.74 : 0.8
        vals = maxes.map((mx, i) => clamp((mx * m + (rnd() - 0.5) * mx * 0.14) * w[i], mx * 0.55, mx))
      }
      const total = Math.round(vals.reduce((a, b) => a + b, 0) * 10) / 10
      // 按官方评分维度逐项给出依据
      const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString()
      let breakdown: string[] = []
      if (rec.isUser) {
        const v = rec.voiceStats
        const isExtension = slot.id === 'mg' || slot.id === 'mo'
        breakdown.push(`Content 内容（${fmt1(vals[0])}/${maxes[0]}）：${q >= 7.5
          ? '逻辑性与完整性俱佳——机制（为什么会发生）、例证、影响与权衡比较齐全，知识深度达标'
          : q >= 5
            ? '论点方向正确、有基本分析，但机制链不完整：为什么会发生→谁因此改变行为→概率多大→影响谁，缺环即失分'
            : '内容停留在断言层面，缺少因果机制、例证与影响分析——Content 是权重最高的维度（40 分），这里的失分最难补回'}${isExtension ? '。延伸论点（Extension）需与上院一致且明显更深，这是下半场 Content 的核心考点' : ''}${isReply ? '。Reply 不含新论点，Content 看的是交锋归纳是否诚实准确' : ''}`)
        breakdown.push(`Style 表达（${fmt1(vals[1])}/${maxes[1]}）：${v && v.words > 0
          ? `语速 ${v.wpm} WPM（理想 105-155）、填充词 ${v.fillers} 次、长停顿 ${v.pauses} 次；${v.wpm >= 105 && v.wpm <= 155 && v.fillers <= 4 ? '表达维度表现出色' : '语音数据已列出，对照改进'}`
          : t >= 8 ? '时间利用率优秀，发言组织清晰' : '发言结构与时间分配仍有提升空间——用路标词（First / More importantly / Finally）组织听感'}`)
        breakdown.push(`Strategy 策略（${fmt1(vals[2])}/${maxes[2]}）：${rec.poiAccepted > 0 ? `接受 ${rec.poiAccepted} 次 POI 且回应计入表现` : '未接受 POI（全程拒绝在官方评分中视为回避交锋）'}${input.userPoiQuestions.length ? `；你的提问质量：${poiQ >= 6 ? '打在机制与举证责任上，简短尖锐' : '偏事实确认型——好的 POI 应攻击机制、概率或举证责任'}` : ''}；时间纪律 ${t >= 8 ? '优秀' : t >= 6 ? '合格' : '待改进'}${isReply ? '；Reply 满分 50（Content20/Style20/Strategy10），权重约为半场发言' : ''}`)
      } else {
        const lv = d.level === 'advanced' ? '机制完整、例证与数据充分，权衡比较清晰' : d.level === 'intermediate' ? '论证基本完整，机制展开与权衡深度中等' : '以基础论点为主，机制与权衡较少'
        breakdown = [
          `Content 内容（${fmt1(vals[0])}/${maxes[0]}）：${lv}`,
          `Style 表达（${fmt1(vals[1])}/${maxes[1]}）：${d.level === 'novice' ? '表达尚显生涩' : '表达流畅，结构清晰'}`,
          `Strategy 策略（${fmt1(vals[2])}/${maxes[2]}）：角色任务完成度${d.level === 'advanced' ? '高' : '中等'}，POI 参与${d.level === 'novice' ? '较少' : '积极'}`,
        ]
      }
      speakerScores.push({
        speaker: d, slotLabel: slot.label,
        categories: ['Content 内容', 'Style 表达', 'Strategy 策略'].map((c, i) => ({ label: c, score: Math.round(vals[i] * 10) / 10, max: maxes[i] })),
        total,
        comment: catLabel(isReply ? total * 2 : total),
        breakdown,
      })
    }

    if (rec.isUser) {
      const uc = userComments(rec, slot?.durationSec ?? 120, slot?.label ?? '')
      userFeedback.push(...uc.texts)
      uc.weak.forEach(wk => weakSet.add(wk))
    }
  }

  /* 提问质量反馈（每场一次） */
  if (input.userPoiQuestions.length > 0) {
    userFeedback.push(`【提问质量】你本场提出 ${input.userPoiQuestions.length} 个问题（POI/盘问）。${poiQ >= 6 ? '问题打在对方机制与举证责任上，简短尖锐——这是官方评分中高质量的质询。' : '部分问题偏事实确认型（“是不是/有没有”）。高质量 POI 攻击三点：机制是否成立、概率有多大、证据在哪里，且要在 15 秒内说完。'}`)
  }

  /* 队伍成绩与胜负 */
  const teamResults: TeamResult[] = []
  if (format.scoring === 'bp') {
    const teams = ['OG', 'OO', 'CG', 'CO']
    const rows = teams.map(team => {
      const scores = speakerScores.filter(ss => ss.speaker.team === team)
      const total = scores.reduce((a, b) => a + b.total, 0)
      return { team, side: scores[0]?.speaker.side ?? 'prop', total }
    })
    rows.sort((a, b) => b.total - a.total)
    rows.forEach((r, i) => teamResults.push({
      team: r.team === 'OG' ? '正方一队 OG' : r.team === 'OO' ? '反方一队 OO' : r.team === 'CG' ? '正方二队 CG' : '反方二队 CO',
      side: r.side as TeamResult['side'], rank: i + 1, total: Math.round(r.total * 10) / 10,
      detail: `队内均分 ${(r.total / Math.max(1, speakerScores.filter(ss => ss.speaker.team === r.team).length)).toFixed(1)} · 循环赛积分 ${3 - i}`,
    }))
  } else {
    for (const side of ['prop', 'opp'] as const) {
      const scores = speakerScores.filter(ss => ss.speaker.side === side)
      const total = scores.reduce((a, b) => a + b.total, 0)
      teamResults.push({ team: side === 'prop' ? '正方' : '反方', side, rank: 0, total: Math.round(total * 10) / 10, detail: `${scores.length} 次发言合计` })
    }
    teamResults.sort((a, b) => b.total - a.total)
    teamResults.forEach((r, i) => (r.rank = i + 1))
  }

  const winnerTeam = teamResults[0]
  const rfd = buildRfd(format, motion, propCase, oppCase, winnerTeam, teamResults, records)
  const rfdEn = buildRfdEn(format, motion, propCase, oppCase, winnerTeam, teamResults, records)
  trainingFocus.push(...buildTraining(format.id, records, slotById))

  return {
    winner: winnerTeam.team,
    winnerSide: winnerTeam.side,
    speakerScores: speakerScores.sort((a, b) => b.total - a.total),
    teamResults,
    rfd,
    rfdEn,
    userFeedback,
    trainingFocus,
    weaknesses: [...weakSet],
  }
}

export interface PanelJudge { name: string; style: string; w: number[] }

/** 裁决入口：panel 为空 → 单裁判；三人裁判团 → 各自独立评分后多数决（可能出现 2-1 分歧票） */
export function adjudicate(input: EvalInput, panel?: PanelJudge[]): Verdict {
  if (!panel || panel.length < 2) {
    const b = runBallot(input)
    return { ...b }
  }

  const ballots = panel.map(j => runBallot(input, j.w))
  // 多数决
  const voteCount = new Map<string, number>()
  ballots.forEach(b => voteCount.set(b.winner, (voteCount.get(b.winner) ?? 0) + 1))
  const winnerTeam = [...voteCount.entries()].sort((a, b) => b[1] - a[1])[0][0]
  const votes = voteCount.get(winnerTeam) ?? 0
  const majority = ballots.find(b => b.winner === winnerTeam)!

  // 平均个人分（展示用）；队伍排名按得票数 → 平均分排序
  const avgScores = averageScores(ballots.map(b => b.speakerScores))
  const avgTeamTotal = new Map<string, number>()
  for (const t of majority.teamResults) {
    const totals = ballots.map(b => b.teamResults.find(x => x.team === t.team)?.total ?? 0)
    avgTeamTotal.set(t.team, Math.round(totals.reduce((a, c) => a + c, 0) / totals.length * 10) / 10)
  }
  const teamResults: TeamResult[] = majority.teamResults
    .map(t => ({
      ...t,
      total: avgTeamTotal.get(t.team) ?? t.total,
      detail: `${t.detail} · 得票 ${voteCount.get(t.team) ?? 0}/${panel.length}`,
    }))
    .sort((a, b) => (voteCount.get(b.team) ?? 0) - (voteCount.get(a.team) ?? 0) || b.total - a.total)
  teamResults.forEach((t, i) => (t.rank = i + 1))

  const panelVotes: PanelVote[] = panel.map((j, i) => {
    const b = ballots[i]
    const propT = b.teamResults.find(t => t.side === 'prop')?.total ?? 0
    const oppT = b.teamResults.find(t => t.side === 'opp')?.total ?? 0
    return { judge: j.name, style: j.style, winnerTeam: b.winner, propTotal: propT, oppTotal: oppT }
  })
  const splitTxt = panelVotes.map(p => `${p.judge.replace('裁判长 ', '')}（${p.style.split(' · ')[0]}）→ ${p.winnerTeam}`).join('；')
  const title = votes === panel.length ? `裁判团一致判决 ${votes}-0` : `裁判团分歧判决 ${votes}-${panel.length - votes}`
  const winnerSide = teamResults[0]?.side ?? majority.winnerSide

  return {
    ...majority,
    winner: winnerTeam,
    winnerSide,
    speakerScores: avgScores,
    teamResults,
    rfd: `【${title}】${splitTxt}\n\n${majority.rfd}`,
    rfdEn: `Panel decision: ${votes} to ${panel.length - votes}. ${panelVotes.map((p, i) => `${p.judge.replace('裁判长 ', '')} votes for ${input.format.scoring === 'bp' ? p.winnerTeam : ballots[i].winnerSide === 'prop' ? 'the proposition' : 'the opposition'}`).join('; ')}.\n\n${majority.rfdEn}`,
    userFeedback: majority.userFeedback,
    trainingFocus: majority.trainingFocus,
    weaknesses: majority.weaknesses,
    panel: panelVotes,
  }
}

/** 按裁判权重对新评分单重算个人分（WSDA 六项按 catW 映射，其余按类别序） */
function rescoreWithWeights(scores: SpeakerScore[], w: number[], wsda: boolean): SpeakerScore[] {
  return scores.map(ss => {
    const cats = ss.categories.map((c, ci) => {
      const m = wsda ? [w[0], w[0], w[0], w[2], w[1], w[2]][ci] ?? 1 : (w[ci] ?? 1)
      return { label: c.label, max: c.max, score: Math.max(0, Math.min(c.max, Math.round(c.score * m * 2) / 2)) }
    })
    const total = wsda ? 18 + cats.reduce((a, c) => a + c.score, 0) : Math.round(cats.reduce((a, c) => a + c.score, 0) * 10) / 10
    return { ...ss, categories: cats, total }
  })
}

/**
 * LLM 动态评分合并：用大模型对每段真实发言打出的分覆盖内置评分单，
 * 重构个人分、队伍排名、胜负与裁判团票（裁判团按各裁判权重对新分重算，保留 2-1 分歧票语义）。
 * 全部 LLM 评分失败时返回 null（调用方保留内置评分）。
 */
export function mergeLlmScores(base: Verdict, input: EvalInput, results: Array<LlmSpeechScore | null>, panel?: PanelJudge[]): Verdict | null {
  if (!results.some(r => r)) return null
  const { format, records } = input
  const slotById = new Map(format.slots.map(sl => [sl.id, sl]))
  const bySlot = new Map<string, LlmSpeechScore>()
  results.forEach((r, i) => {
    const rec = records[i]
    if (r && rec && slotById.get(rec.slotId) && slotById.get(rec.slotId)!.kind !== 'prepbreak') bySlot.set(rec.slotId, r)
  })
  if (!bySlot.size) return null

  const wsda = format.scoring === 'wsda'
  const speakerScores: SpeakerScore[] = []
  if (wsda) {
    // WSDA 按持方聚合：各发言段 LLM 分取平均
    for (const side of ['prop', 'opp'] as const) {
      const baseEntry = base.speakerScores.find(s => s.speaker.side === side)
      const scores = records.filter(r => r.speaker.side === side).map(r => bySlot.get(r.slotId)).filter((s): s is LlmSpeechScore => !!s)
      if (!scores.length || !baseEntry) continue
      const cats = baseEntry.categories.map((c, ci) => {
        const vals = scores.map(s => s.categories[ci]?.score ?? 0)
        return { label: c.label, max: c.max, score: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 2) / 2 }
      })
      // breakdown 用 LLM 逐维度评语重建（沿用内置评语会与表格新分对不上）
      const breakdown = cats.map((c, ci) => {
        const note = scores.map(s => s.categories[ci]?.comment).find(Boolean)
        return `${c.label}（${c.score}/${c.max}）：${note || (baseEntry.breakdown?.[ci] ?? '')}`
      })
      // WSDA 的 18 基准分仅在「有实质发言且不偏离辩题」时生效——裁判判 0 或离题时总分不应白拿基准分
      const sideRecs = records.filter(r => r.speaker.side === side)
      const hasSubstance = sideRecs.some(r => (r.userNotes?.trim() || r.text).trim().length >= 40)
        && scores.some(s => s.relevance !== 'off-topic')
      speakerScores.push({ ...baseEntry, categories: cats, total: (hasSubstance ? 18 : 0) + cats.reduce((a, c) => a + c.score, 0), comment: scores[0].comment || baseEntry.comment, breakdown })
    }
  } else {
    for (const rec of records) {
      const slot = slotById.get(rec.slotId)
      if (!slot || slot.kind === 'prepbreak') continue
      const baseEntry = base.speakerScores.find(s => s.slotLabel === slot.label && s.speaker.name === rec.speaker.name)
      if (!baseEntry) continue
      const llm = bySlot.get(rec.slotId)
      if (llm) {
        const breakdown = llm.categories.map((c, ci) => `${c.label}（${c.score}/${c.max}）：${c.comment || (baseEntry.breakdown?.[ci] ?? '')}`)
        speakerScores.push({ ...baseEntry, categories: llm.categories, total: llm.total, comment: llm.comment || baseEntry.comment, breakdown })
      } else {
        speakerScores.push(baseEntry)
      }
    }
  }
  if (!speakerScores.length) return null

  // 重新汇总队伍成绩与排名
  const teamResults: TeamResult[] = []
  if (format.scoring === 'bp') {
    const rows = (['OG', 'OO', 'CG', 'CO'] as const).map(team => {
      const scores = speakerScores.filter(ss => ss.speaker.team === team)
      return { team, side: scores[0]?.speaker.side ?? 'prop', total: scores.reduce((a, b) => a + b.total, 0) }
    })
    rows.sort((a, b) => b.total - a.total)
    rows.forEach((r, i) => teamResults.push({
      team: r.team === 'OG' ? '正方一队 OG' : r.team === 'OO' ? '反方一队 OO' : r.team === 'CG' ? '正方二队 CG' : '反方二队 CO',
      side: r.side as TeamResult['side'], rank: i + 1, total: Math.round(r.total * 10) / 10,
      detail: `队内均分 ${(r.total / Math.max(1, speakerScores.filter(ss => ss.speaker.team === r.team).length)).toFixed(1)}`,
    }))
  } else {
    for (const side of ['prop', 'opp'] as const) {
      const scores = speakerScores.filter(ss => ss.speaker.side === side)
      teamResults.push({ team: side === 'prop' ? '正方' : '反方', side, rank: 0, total: Math.round(scores.reduce((a, b) => a + b.total, 0) * 10) / 10, detail: `${scores.length} 次发言合计` })
    }
    teamResults.sort((a, b) => b.total - a.total)
    teamResults.forEach((r, i) => (r.rank = i + 1))
  }
  const winnerTeam = teamResults[0]

  // 裁判团票：按各裁判权重对新评分重算（保留分歧票语义）
  let panelVotes: PanelVote[] | undefined = base.panel
  if (panel && panel.length) {
    panelVotes = panel.map(j => {
      const bs = rescoreWithWeights(speakerScores, j.w, wsda)
      const propT = bs.filter(s => s.speaker.side === 'prop').reduce((a, b) => a + b.total, 0)
      const oppT = bs.filter(s => s.speaker.side === 'opp').reduce((a, b) => a + b.total, 0)
      if (format.scoring === 'bp') {
        const teams = (['OG', 'OO', 'CG', 'CO'] as const).map(t => ({ t, total: bs.filter(s => s.speaker.team === t).reduce((a, b) => a + b.total, 0) }))
        teams.sort((a, b) => b.total - a.total)
        const wt = teams[0].t
        return {
          judge: j.name, style: j.style,
          winnerTeam: wt === 'OG' ? '正方一队 OG' : wt === 'OO' ? '反方一队 OO' : wt === 'CG' ? '正方二队 CG' : '反方二队 CO',
          propTotal: propT, oppTotal: oppT,
        }
      }
      return { judge: j.name, style: j.style, winnerTeam: propT >= oppT ? '正方' : '反方', propTotal: propT, oppTotal: oppT }
    })
  }

  return {
    ...base,
    speakerScores: speakerScores.sort((a, b) => b.total - a.total),
    teamResults,
    winner: winnerTeam.team,
    winnerSide: winnerTeam.side,
    panel: panelVotes,
    aiScored: true,
  }
}

/** 裁判团个人分取三张评分单的平均 */
function averageScores(list: SpeakerScore[][]): SpeakerScore[] {
  const byKey = new Map<string, SpeakerScore[]>()
  for (const scores of list) {
    for (const s of scores) {
      const key = `${s.slotLabel}|${s.speaker.name}`
      byKey.set(key, [...(byKey.get(key) ?? []), s])
    }
  }
  const out: SpeakerScore[] = []
  for (const group of byKey.values()) {
    const base = group[0]
    const cats = base.categories.map((c, ci) => ({
      label: c.label, max: c.max,
      score: Math.round(group.reduce((a, g) => a + g.categories[ci].score, 0) / group.length * 10) / 10,
    }))
    out.push({
      ...base,
      categories: cats,
      total: Math.round(group.reduce((a, g) => a + g.total, 0) / group.length * 10) / 10,
    })
  }
  return out.sort((a, b) => b.total - a.total)
}

function userComments(rec: SpeechRecord, target: number, slotLabel: string): { texts: string[]; weak: WeakKey[] } {
  const out: string[] = []
  const weak = new Set<WeakKey>()
  const ratio = rec.usedSec / target
  const head = `【${slotLabel}】`
  if (ratio < 0.6) {
    out.push(`${head} 发言用时 ${Math.round(rec.usedSec)} 秒，只用了规定时长的 ${Math.round(ratio * 100)}%。评委会认为内容量不足——下次把论点按“观点→解释→例子→回扣辩题”四步讲完整，把时间用满。`)
    weak.add('time')
  } else if (ratio <= 1.02) {
    out.push(`${head} 时间控制出色（${Math.round(rec.usedSec)} 秒 / 目标 ${Math.round(target)} 秒），这是成熟辩手的标志。`)
  } else {
    out.push(`${head} 超时发言会被扣分。练习时给每个论点预设时间盒，到点即收。`)
    weak.add('time')
  }
  if (rec.poiAccepted === 0 && target >= 180) {
    out.push(`${head} 本次没有接受任何 POI。全程拒绝质询会显得不敢应战，建议每次发言至少接 1-2 个有把握的 POI。`)
    weak.add('poi')
  }
  if (rec.poiAccepted >= 1) out.push(`${head} 接受了 ${rec.poiAccepted} 次 POI，临场应对积极，这是策略分的来源。`)
  // 语音发言分析（语速 / 填充词 / 停顿）
  if (rec.voiceStats && rec.voiceStats.words > 0) {
    const v = rec.voiceStats
    const mins = Math.max(0.2, rec.usedSec / 60)
    const fpm = v.fillers / mins
    if (v.wpm >= 105 && v.wpm <= 155) out.push(`${head} 语速 ${v.wpm} WPM，处于青少年英式/议会制辩论的理想区间（105-155），裁判跟听无压力。`)
    else if (v.wpm < 105) out.push(`${head} 语速 ${v.wpm} WPM 偏慢，信息密度不足会让裁判认为内容单薄。目标区间 105-155 WPM：不是说得更快，而是把机制说得更实。`)
    else out.push(`${head} 语速 ${v.wpm} WPM 偏快，超过 155 后裁判的笔记会跟不上你的论点。练习在关键词前停顿半秒，比加速更有力量。`)
    if (fpm > 2) out.push(`${head} 填充词（um / uh / like / 呃 / 那个等）约 ${v.fillers} 次（每分钟 ${fpm.toFixed(1)} 次）。改法：想停顿时直接沉默半秒——沉默显得自信，填充词显得慌乱。`)
    if (v.pauses >= 4) out.push(`${head} 检测到 ${v.pauses} 次较长停顿（>1.8 秒）。长停顿通常意味着论点之间的连接不熟，建议按“路标词”（First / More importantly / Finally）组织过渡。`)
  }
  const userText = (rec.userNotes?.trim() || rec.text.trim())
  if (userText.length >= 4) {
    const q = evalUserNotes(userText)
    const said = snippetOf(userText, 34)
    if (q >= 7.5) out.push(`${head} 你提出的“${said}”——论证包含机制、例证与比较，结构完整，继续保持。`)
    else if (q >= 5) {
      out.push(`${head} 你说到“${said}”——方向是对的，但从发言看，机制和影响的展开还不充分。多问一步：为什么会发生？谁会因此改变行为？最后影响谁？`)
      weak.add('mechanism')
    } else {
      out.push(`${head} 你提到“${said}”，但展开的要点偏少。建议赛后立即记录自己的 Claim / 机制 / 影响，这既是复盘习惯，也是裁判判断你论证深度的依据。`)
      weak.add('mechanism')
      weak.add('notes')
    }
  } else {
    out.push(`${head} 你没有记录发言要点，裁判只能按最低信息量评估。请养成赛后立刻记录要点的习惯。`)
    weak.add('notes')
  }
  return { texts: out, weak: [...weak] }
}

/** 裁判点名引用用户真实发言：最强一环 + 最弱一环（中英文双版，供 RFD 与宣读） */
function userMomentNotes(format: FormatDef, records: SpeechRecord[]): { zh: string; en: string } {
  const userRecs = records.filter(r => r.isUser && (r.userNotes?.trim() || r.text.trim()).length > 8)
  if (!userRecs.length) return { zh: '', en: '' }
  const scored = userRecs.map(r => ({ r, q: evalUserNotes(r.userNotes?.trim() || r.text) })).sort((a, b) => b.q - a.q)
  const best = scored[0]
  const bestSlot = format.slots.find(s => s.id === best.r.slotId)?.label ?? '发言'
  const bestSaid = snippetOf(best.r.userNotes?.trim() || best.r.text, 36)
  const zh: string[] = []
  const en: string[] = []
  zh.push(`关于你的个人表现，裁判要直接点名两个瞬间：你在「${bestSlot}」中说“${bestSaid}”——${best.q >= 7 ? '这是全场你最有分量的一段论证，机制与例证完整，裁判在投票时给了它很高权重' : '这是你本场相对最完整的一段论证'}。`)
  en.push(`To ${best.r.speaker.name} directly: in your ${bestSlot} speech, you argued "${bestSaid}" — ${best.q >= 7 ? 'that was your strongest material of the round: mechanism, example and impact all present, and it weighed heavily in my decision' : 'that was your most complete piece of analysis in this round'}.`)
  const worst = scored[scored.length - 1]
  if (scored.length > 1 && worst.r.slotId !== best.r.slotId && worst.q < best.q) {
    const worstSlot = format.slots.find(s => s.id === worst.r.slotId)?.label ?? '另一环节'
    const worstSaid = snippetOf(worst.r.userNotes?.trim() || worst.r.text, 30)
    zh.push(`但在「${worstSlot}」环节，你的“${worstSaid}”回应深度不足——对方的追问你没有在机制层面接住，停在了立场重复。真实赛场上，这一进一出就是胜负手。`)
    en.push(`But in your ${worstSlot} speech, "${worstSaid}" stayed at the level of restating your position — you did not answer their pressure at the level of mechanism. That gap is where rounds are won and lost.`)
  }
  return { zh: zh.join(''), en: en.join(' ') }
}

/** 从真实发言记录提取各方「实际论证主线」：取立论/驳论/小结环节的中文要点摘要（场上真正说出来的），无要点时回退发言文本首句——杜绝 RFD 引用赛前计划稿而与场上发言脱节 */
function actualClashLine(format: FormatDef, records: SpeechRecord[], side: Side): string {
  const slotById = new Map(format.slots.map(sl => [sl.id, sl]))
  const recs = records.filter(r => {
    const sl = slotById.get(r.slotId)
    return r.speaker.side === side && sl && (sl.kind === 'constructive' || sl.kind === 'rebuttal' || sl.kind === 'summary')
  })
  if (!recs.length) return ''
  const zh = recs.flatMap(r => r.zhPoints ?? []).filter(p => p.trim().length >= 4)
  if (zh.length) return zh.slice(0, 3).join('；')
  const first = recs.find(r => !r.isUser) ?? recs[0]
  const text = (first.userNotes?.trim() || first.text.trim())
  return snippetOf(text, 60)
}

function buildRfd(format: FormatDef, motion: string, propCase: CaseFile, oppCase: CaseFile, winner: TeamResult, teamResults: TeamResult[], records: SpeechRecord[] = []): string {
  const parts: string[] = []
  // 交锋依据：优先引用场上实际论证主线（真实发言要点），无记录时回退赛前 Case 计划
  const propLine = actualClashLine(format, records, 'prop') || propCase.args[0]?.claim || ''
  const oppLine = actualClashLine(format, records, 'opp') || oppCase.args[0]?.claim || ''
  if (format.scoring === 'bp') {
    parts.push(`本场辩题为「${motion}」。四支队伍的核心分歧集中在：${propLine ? `正方主张${propLine}` : ''}，而反方以${oppLine ? `「${oppLine}」` : ''}予以回应。`)
    parts.push(`排名决定理由：第一名 ${winner.team} 在内容（Matter）上提供了最完整的因果链，在策略（Method）上准确完成了角色任务${winner.team.includes('C') ? '，其延伸论点与上院方向一致且明显更深入' : ''}。`)
    const r2 = teamResults[1]
    parts.push(`${r2.team} 屈居第二，主要差距在权衡比较：他们证明了自己的论点成立，但没有充分说明为什么自己的交锋点比对手更重要。`)
    const last = teamResults[3]
    parts.push(`${last.team} 排名末位：论点停留在断言层面，缺少“为什么会发生、影响谁、为什么更重要”的机制展开，POI 应对也偏被动。`)
  } else {
    parts.push(`本场辩题为「${motion}」。裁判将全场归纳为 ${Math.min(2, propCase.args.length) + 1} 个主要交锋点。`)
    parts.push(`交锋点一：${propCase.args[0]?.zh ?? '核心立论'}。正方实际论证 ${propLine || (propCase.args[0]?.claim ?? '（无记录）')}；反方实际回应 ${oppLine || (oppCase.args[0]?.claim ?? '（无记录）')}。裁判认为，${winner.side === 'prop' ? '正方的机制链条更完整，从行为变化推到了最终影响，而反方的回应停留在断言层面' : '反方成功切断了正方的因果链——正方未能证明其机制在现实中成立，而反方给出了具体的受损人群与代价'}。`)
    if (propCase.args[1]) {
      parts.push(`交锋点二：${propCase.args[1].zh}。这一点的争夺更为接近。最终${winner.side === 'prop' ? '正方在影响比较（weighing）上胜出：受影响人群更广、后果更不可逆' : '反方证明：即便正方赢下这一点，其影响也小于反方所强调的代价'}。`)
    }
    if (format.scoring === 'wsda') {
      parts.push(`综合 Analysis / Reasoning / Rebuttal / Cross Examination / Delivery / Overall Impact 六项评分（18 分基准），${winner.team}以 ${winner.total} 分获胜。败方需要补强的不是“提出观点”，而是“完成论证”：每个 Claim 都要回答为什么会发生、可能性多大、影响谁、为什么比对方更重要；小结环节务必做权衡比较。`)
    } else {
      parts.push(`综合 Content / Style / Strategy 三维评分，${winner.team}以 ${winner.total} 分获胜。败方需要补强的不是“提出观点”，而是“完成论证”：每个 Claim 都要回答为什么会发生、可能性多大、影响谁、为什么比对方更重要。`)
    }
  }
  const moment = userMomentNotes(format, records)
  if (moment.zh) parts.push(moment.zh)
  return parts.join('\n\n')
}

/** 英文版：从真实发言记录提取各方实际论证主线（英文发言文本首段），无记录时回退赛前 Case 计划 */
function actualClashLineEn(format: FormatDef, records: SpeechRecord[], side: Side): string {
  const slotById = new Map(format.slots.map(sl => [sl.id, sl]))
  const recs = records.filter(r => {
    const sl = slotById.get(r.slotId)
    return r.speaker.side === side && sl && (sl.kind === 'constructive' || sl.kind === 'rebuttal' || sl.kind === 'summary') && !r.isUser
  })
  if (!recs.length) return ''
  const text = (recs[0].text ?? '').trim()
  return text ? snippetOf(text, 90) : ''
}

/** 英文版 RFD：供裁判语音宣读 */
function buildRfdEn(format: FormatDef, motion: string, propCase: CaseFile, oppCase: CaseFile, winner: TeamResult, teamResults: TeamResult[], records: SpeechRecord[] = []): string {
  const parts: string[] = []
  const winSideWord = winner.side === 'prop' ? 'the proposition' : 'the opposition'
  // 交锋依据：优先引用场上实际论证主线（真实发言），无记录时回退赛前 Case 计划
  const propLine = actualClashLineEn(format, records, 'prop') || propCase.args[0]?.claim || ''
  const oppLine = actualClashLineEn(format, records, 'opp') || oppCase.args[0]?.claim || ''
  if (format.scoring === 'bp') {
    parts.push(`The motion before the house was: "${motion}". After careful deliberation, first place goes to ${winner.team}.`)
    parts.push(`This debate turned on a clear divide: the government benches argued that ${propLine}, while the opposition answered that ${oppLine}. ${winner.team} provided the most complete causal chain on Matter, and fulfilled its role duty most precisely on Method.`)
    const last = teamResults[3]
    parts.push(`${last.team} takes fourth place: their arguments remained assertions without mechanism — they never told us why their claims happen, whom they affect, or why they matter more.`)
  } else {
    parts.push(`The motion before us today was: "${motion}".`)
    parts.push(`I have boiled this debate down to ${Math.min(2, propCase.args.length) + 1} major clashes. On the first clash — ${propCase.args[0]?.zh ?? 'the core case'} — the proposition argued that ${propLine || propCase.args[0]?.claim || '(nothing of substance was given)'}, and the opposition answered that ${oppLine || oppCase.args[0]?.claim || '(nothing of substance was given)'}.`)
    parts.push(`${winner.side === 'prop'
      ? 'On that clash, the proposition wins: their mechanism runs from changed incentives to changed behavior to final impact, while the opposition never got past assertion.'
      : 'On that clash, the opposition wins: they cut the causal chain — the proposition never proved their mechanism operates in the real world, while the opposition showed exactly who bears the cost.'}`)
    parts.push(`Weighing what was actually proven in this round — scope, probability, and magnitude — the win goes to ${winSideWord}, on ${winner.total} points.`)
  }
  const moment = userMomentNotes(format, records)
  if (moment.en) parts.push(moment.en)
  return parts.join(' ')
}

function buildTraining(formatId: string, records: SpeechRecord[], slotById: Map<string, { durationSec: number }>): string[] {
  const out: string[] = []
  const userRecs = records.filter(r => r.isUser)
  const anyShort = userRecs.some(r => r.usedSec / (slotById.get(r.slotId)?.durationSec ?? 120) < 0.6)
  const anyNoPoi = userRecs.some(r => (slotById.get(r.slotId)?.durationSec ?? 0) >= 180 && r.poiAccepted === 0)
  if (anyShort) out.push('时间管理：用“时间盒”分配每个论点，宁可砍掉第三个论点，也不要让前两个讲不完整。')
  if (anyNoPoi) out.push('POI 训练：对手发言时准备 2-3 个简短尖锐的问题；自己发言时主动接 1-2 个 POI 并干脆利落地回答。')
  out.push('论证链条：每个论点按 Claim → Stakeholder → Mechanism → Likelihood → Impact → Comparison 六问自查，缺一环就只是观点不是论证。')
  if (formatId === 'wsda') out.push('即兴辩论特训：小结（Final Focus）必须做权衡——告诉裁判“即便对方赢下某点，为什么我方的影响更大、更可能、更紧迫”。')
  if (formatId === 'jwsd' || formatId === 'wsdc') out.push('三辩/Reply 特训：按 clash 而非逐条（line by line）组织发言；每个 clash 内部用 flip → even if → weigh 三步走。')
  if (formatId === 'bp') out.push('BP 特训：下半场必须给出与上院一致但更深入的延伸论点；党鞭只归纳比较，绝不要提新论点。')
  out.push('复盘习惯：每场结束后记录一个具体失分点和一个可以保留的优点，精确到“哪一个论点、哪一句回应”。')
  return out
}
