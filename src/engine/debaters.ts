import type { Argument, CaseFile, Debater, FormatDef, Level, Side, SpeechRecord, SpeechSlot, Tactic } from './types'
import { detectTheme, type Theme } from './topics'
import { knowledgeForMotion, type ThemeKnowledge } from './knowledge'
import { PERSONAS, displayName, personaStats } from './leaderboard'

const JUDGES = ['裁判长 Ms. Carter', '裁判长 Mr. Whitfield', '裁判长 Ms. Okafor', '裁判长 Mr. Lindqvist']

let seed = 42
export function reseed() { seed = Math.floor(Math.random() * 1e9) }
function rnd(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}
function pick<T>(arr: T[]): T { return arr[Math.floor(rnd() * arr.length)] }

export function buildRoster(format: FormatDef, level: Level, userSlotIds: string[], userName: string, picks?: Record<string, string>): Debater[] {
  reseed()
  const slots = format.slots.filter(sl => sl.userSelectable)
  // 用户自身按中游选手估算实力，纳入队伍均衡计算
  const USER_BASE = PERSONAS[10].base
  const teamSum = new Map<string, number>()
  for (const sl of slots) {
    if (userSlotIds.includes(sl.id)) teamSum.set(sl.team, (teamSum.get(sl.team) ?? 0) + USER_BASE)
  }

  // 用户指定（自选队友/对手）：优先生效并计入队伍实力
  const fixed = new Map<string, (typeof PERSONAS)[number]>()
  for (const sl of slots) {
    if (userSlotIds.includes(sl.id)) continue
    const pid = picks?.[sl.id]
    const p = pid ? PERSONAS.find(x => x.id === pid) : undefined
    if (p && ![...fixed.values()].some(f => f.id === p.id)) {
      fixed.set(sl.id, p)
      teamSum.set(sl.team, (teamSum.get(sl.team) ?? 0) + p.base)
    }
  }

  // 自动匹配：选手按实力从高到低，贪心补进当前总实力最弱的队——保证我方与对方（BP 为四队）实力悬殊最小
  const freeSlots = new Map<string, string[]>()
  for (const sl of slots) {
    if (userSlotIds.includes(sl.id) || fixed.has(sl.id)) continue
    freeSlots.set(sl.team, [...(freeSlots.get(sl.team) ?? []), sl.id])
  }
  const auto = new Map<string, (typeof PERSONAS)[number]>()
  for (const p of PERSONAS.filter(pp => ![...fixed.values()].some(f => f.id === pp.id))) {
    let bestTeam: string | null = null
    for (const [team, ids] of freeSlots) {
      if (!ids.length) continue
      if (bestTeam === null || (teamSum.get(team) ?? 0) < (teamSum.get(bestTeam) ?? 0)) bestTeam = team
    }
    if (bestTeam === null) break
    auto.set(freeSlots.get(bestTeam)!.shift()!, p)
    teamSum.set(bestTeam, (teamSum.get(bestTeam) ?? 0) + p.base)
  }

  return slots.map(sl => {
    const isUser = userSlotIds.includes(sl.id)
    if (isUser) {
      return { id: sl.id, name: userName, slotId: sl.id, side: sl.side, team: sl.team, level, stats: personaStats(PERSONAS[10], level), isUser: true }
    }
    const p = fixed.get(sl.id) ?? auto.get(sl.id) ?? PERSONAS[0]
    return {
      id: sl.id, name: displayName(p), slotId: sl.id, side: sl.side, team: sl.team,
      level, stats: personaStats(p, level), isUser: false, personaId: p.id, voice: p.voice, tactic: p.tactic, styleTag: p.style,
    }
  })
}

export function pickJudge(): string { return pick(JUDGES) }

/** 裁判团：淘汰赛三人裁判，各自有判准倾向 */
export const JUDGE_PANEL_STYLES = [
  { style: '技术流裁判 · 看重交锋与论证完整度', w: [1.12, 0.88, 1.06] },
  { style: '表现派裁判 · 看重表达与说服力', w: [0.9, 1.16, 0.96] },
  { style: '均衡型裁判 · 三维均衡考量', w: [1.0, 1.0, 1.04] },
]
export function pickJudgePanel(): Array<{ name: string; style: string; w: number[] }> {
  const names = [...JUDGES].sort(() => Math.random() - 0.5).slice(0, 3)
  const styles = [...JUDGE_PANEL_STYLES].sort(() => Math.random() - 0.5)
  return names.map((n, i) => ({ name: n, style: styles[i].style, w: styles[i].w }))
}

export function buildCase(side: Side, motion: string, level: Level): CaseFile {
  const theme = detectTheme(motion)
  const pool = side === 'prop' ? theme.pro : theme.con
  const count = level === 'novice' ? 2 : 3
  const args = [...pool].sort(() => rnd() - 0.5).slice(0, count)
  const definition = makeDefinition(motion, theme, side)
  const framework = side === 'prop'
    ? 'We win this debate if we prove the motion brings greater benefit to the stakeholders it touches than the status quo ever could.'
    : 'We win this debate if we prove the motion fails on feasibility, fairness, or consequences — any one of these defeats it.'
  return { side, definition, framework, args, theme: theme.name }
}

function makeDefinition(motion: string, _theme: Theme, side: Side): string {
  const core = motion.replace(/^(THW|THBT|THS|THR|TH opposes|TH supports)\s*/i, '').replace(/\.$/, '')
  if (side === 'prop') {
    return `By this motion, we understand: ${core}. We define the key terms in their ordinary, reasonable sense, and we debate the principle as it would apply in the real world, not in edge cases.`
  }
  return `We broadly accept the proposition's framing of "${core}", but we will show that even under a fair reading, the motion collapses on its own logic.`
}

/* ---------------- 发言正文生成 ---------------- */

function argParagraph(a: Argument, level: Level, pos: string): string {
  const open = pos === 'first' ? 'Our first argument is that' : pos === 'second' ? 'Secondly, we believe that' : 'Our final argument is that'
  let p = `${open} ${a.claim}. `
  p += `This is because ${a.because}. `
  if (level !== 'novice') p += `Look at the real world: ${a.example}. `
  if (level === 'advanced') p += `And this matters because ${a.impact}. `
  else if (level === 'intermediate') p += `This matters: ${a.impact.split(';')[0]}. `
  return p
}

function rebutParagraph(target: Argument, level: Level, kn?: ThemeKnowledge): { en: string; zh?: string } {
  const openers = [
    `They told you that ${target.claim}. But this argument does not survive scrutiny.`,
    `Let me take down their claim that ${target.claim}.`,
    `The opposition's central assertion — that ${target.claim} — is more asserted than proven.`,
  ]
  let p = pick(openers) + ' '
  let zh: string | undefined
  if (level === 'novice') {
    p += pick([
      'They never explained why this actually happens. Saying something is true is not the same as proving it.',
      'This is just their opinion. They gave you no real reason to believe it works in the real world.',
    ])
  } else if (level === 'intermediate') {
    p += pick([
      `Their mechanism is broken: even if we accept their starting point, they never showed the causal steps that lead to their conclusion. ${target.example.charAt(0).toUpperCase() + target.example.slice(1)} is one example, not a pattern.`,
      'Their link is broken. They jump from a plausible claim to a sweeping conclusion without showing who acts differently, and why.',
    ])
    if (kn) zh = `反驳弹药（知识库）：${pick(kn.rebuttals)}`
  } else {
    p += pick([
      `Three responses. First, the claim is not unique — the status quo already delivers much of what they promise. Second, their mechanism fails: ${target.because} assumes rational, well-resourced actors that reality rarely supplies. Third, even if true, their impact is small compared to what is at stake on our side.`,
      `Let me give you a flip and then a weigh. Flip: their own example — ${target.example} — actually proves the opposite, because it shows adaptation, not the policy, doing the work. Weigh: even if they win this point entirely, it touches a small group, while our arguments decide the lives of everyone affected by this motion.`,
    ])
    if (kn) zh = `反驳弹药（知识库）：${pick(kn.rebuttals)}`
  }
  return { en: p, zh }
}

export interface GeneratedSpeech {
  text: string
  zhPoints: string[]
}

/** 从一段发言里截取可引用的短句（优先断在标点处） */
export function snippetOf(t: string, cap = 80): string {
  const clean = t.replace(/\s+/g, ' ').trim()
  if (clean.length <= cap) return clean
  const cut = clean.slice(0, cap)
  const punct = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('.'), cut.lastIndexOf('，'), cut.lastIndexOf(','), cut.lastIndexOf('；'), cut.lastIndexOf(';'))
  return (punct > 20 ? cut.slice(0, punct) : cut).trim()
}

/** 针对用户真实发言生成 POI：优先引用用户正在说的话（实时转写），其次引用其上一轮发言 */
export function targetedPoi(records: SpeechRecord[], liveTranscript?: string): string | null {
  const live = liveTranscript?.trim() ?? ''
  if (live.length > 25) {
    return pick([
      `You just said "${snippetOf(live, 60)}" — but can you prove that actually happens?`,
      `Hold on. You claimed "${snippetOf(live, 60)}". Where is the evidence?`,
    ])
  }
  const userRecs = records.filter(r => r.isUser && r.text.trim().length > 8)
  if (userRecs.length) {
    const said = snippetOf(userRecs[userRecs.length - 1].text, 70)
    return pick([
      `Earlier you argued "${said}". On what evidence does that mechanism run?`,
      `You told us "${said}" — prove the causal chain, not just the assertion.`,
      `Your speaker claimed "${said}". Even if true, why does it outweigh the costs on our side?`,
    ])
  }
  return null
}

export function generateSpeech(
  slot: SpeechSlot, side: Side, myCase: CaseFile, oppCase: CaseFile,
  level: Level, motion: string, format: FormatDef["id"], tactic: Tactic = 'balanced',
  records: SpeechRecord[] = [],
): GeneratedSpeech {
  const parts: string[] = []
  const zh: string[] = []
  const kn = knowledgeForMotion(motion)
  const speakerName = 'our side'

  const opening = format === 'bp'
    ? `Honorable judges, fellow debaters. Speaking as ${slot.roleEn}, ${side === 'prop' ? 'I am proud to propose this motion' : 'I am proud to oppose this motion'}.`
    : pick([
      'Honorable judge, worthy opponents. ',
      'Good day, judge and opponents. ',
    ]) + (side === 'prop' ? 'We firmly support today’s motion.' : 'We firmly oppose today’s motion.')
  parts.push(opening)

  if (slot.kind === 'constructive' && slot.speakerNo === 1 && side === 'prop') {
    parts.push(myCase.definition)
    zh.push('下定义：界定辩题关键词与讨论范围')
    parts.push(`Our framework: ${myCase.framework}`)
    zh.push('立标准：给出评判胜负的“尺子”')
    myCase.args.forEach((a, i) => {
      parts.push(argParagraph(a, level, i === 0 ? 'first' : i === 1 ? 'second' : 'last'))
      zh.push(`论点 ${i + 1}（${a.zh}）：${a.claim}`)
    })
  } else if (slot.kind === 'constructive' && slot.speakerNo === 1) {
    const rb1 = rebutParagraph(oppCase.args[0], level, kn)
    parts.push(`Let me start by engaging with their case. ${rb1.en}`)
    zh.push(`反驳对方一辩论点（${oppCase.args[0].zh}）`)
    if (rb1.zh) zh.push(rb1.zh)
    parts.push(myCase.definition)
    zh.push('回应定义并给出反方立场')
    myCase.args.forEach((a, i) => {
      parts.push(argParagraph(a, level, i === 0 ? 'first' : i === 1 ? 'second' : 'last'))
      zh.push(`论点 ${i + 1}（${a.zh}）：${a.claim}`)
    })
  } else if (slot.kind === 'constructive' && slot.speakerNo === 2) {
    const rb2 = rebutParagraph(oppCase.args[Math.min(1, oppCase.args.length - 1)], level, kn)
    parts.push(rb2.en)
    zh.push(`反驳对方论点（${oppCase.args[Math.min(1, oppCase.args.length - 1)].zh}）`)
    if (rb2.zh) zh.push(rb2.zh)
    parts.push(`Now let me rebuild and extend our case. ${argParagraph(myCase.args[myCase.args.length - 1], level, 'last')}`)
    zh.push(`推进本方论点（${myCase.args[myCase.args.length - 1].zh}）并补充新分析`)
    if (level === 'advanced') {
      parts.push(`And notice the comparison: their world leaves the problem untouched, while ours fixes it at the root. On both probability and magnitude, we prefer ${speakerName}.`)
      zh.push('比较双方世界：可能性与影响程度双重权衡')
    }
  } else if (slot.kind === 'constructive' && slot.speakerNo === 3) {
    // 三辩：clash by clash
    parts.push('This debate comes down to a few clear clashes. Let me settle each of them.')
    zh.push('以交锋点（clash）组织全场，而非逐条复述')
    const clashes = Math.min(2, oppCase.args.length)
    for (let i = 0; i < clashes; i++) {
      const t = oppCase.args[i]
      parts.push(`Clash ${i + 1}: ${t.claim}. First, flip the claim — ${level === 'novice' ? 'they never proved it' : 'the causal chain they rely on has a missing link, so the claim is not established'}. But even if we grant them some ground, weigh it against our case: our impacts affect more people, more deeply, and with greater certainty. That is why we win this clash.`)
      zh.push(`交锋点 ${i + 1}：flip（对方未证明）→ even if → weigh（我方影响更重）`)
    }
    if (level === 'advanced') {
      parts.push('And let me name their strategic error: their case rests on an assumption they never defended, and their two speakers pulled in opposite directions. Do not take my word for it — read their own speeches back, and the contradiction dissolves their case by itself.')
      zh.push('点出对方战略错误：未证明的假设 / 内部矛盾，但不说“所以判我赢”')
    }
  } else if (slot.kind === 'reply') {
    parts.push('This reply speech gives you the honest state of the debate — biased, yes, but accurate.')
    zh.push('Reply：带立场地“复盘”全场')
    const n = Math.min(2, myCase.args.length)
    for (let i = 0; i < n; i++) {
      parts.push(`The first voting issue: ${myCase.args[i].claim}. They never answered our mechanism, and their responses collapsed into assertion. On this clash, we stand clearly ahead.`)
      zh.push(`交锋点 ${i + 1}（${myCase.args[i].zh}）：说明为什么我方拿下`)
    }
    parts.push(`For these reasons, judge, when you weigh what was actually proven in this round, there is only one side you can vote for: ${side === 'prop' ? 'the proposition' : 'the opposition'}. Thank you.`)
    zh.push('收束：给出唯一合理的投票理由')
  } else if (slot.kind === 'rebuttal') {
    parts.push('My rebuttal speech targets the heart of their case.')
    oppCase.args.forEach((t, i) => {
      if (i < 2) {
        const rb = rebutParagraph(t, level, kn)
        parts.push(rb.en)
        zh.push(`反驳对方论点：${t.zh}`)
        if (rb.zh) zh.push(rb.zh)
      }
    })
    if (level !== 'novice') {
      parts.push('And notice what they dropped: our core mechanism stands unchallenged at the end of their speeches. Silence is concession.')
      zh.push('指出对方未回应（drop）我方核心机制')
    }
  } else if (slot.kind === 'summary') {
    parts.push('In this final focus, let me show you the two cleanest places to vote.')
    myCase.args.slice(0, 2).forEach((a, i) => {
      parts.push(`${i === 0 ? 'First' : 'Second'}, ${a.claim}. This argument survived every attack — their responses never touched its logic. ${level === 'advanced' ? 'And weigh it: on scope, magnitude and probability, this impact decides the round.' : ''}`)
      zh.push(`总结交锋点 ${i + 1}：${a.zh}，并做权衡`)
    })
    parts.push('For all these reasons, we are proud to stand on this side of the motion. Thank you.')
  }

  // BP 角色微调
  if (format === 'bp') {
    if (slot.id === 'mg' || slot.id === 'mo') {
      const ext = myCase.args[myCase.args.length - 1]
      parts.push(`Now, our extension. The opening half of this debate gave you the foundation; we give you the new dimension they missed. ${argParagraph(ext, level, 'last')} This extension is consistent with our opening half, but deeper — and on it, we clearly outperform the opening teams.`)
      zh.push(`延伸论点（Extension）：${ext.zh}，与上院一致且更深入`)
    }
    if (slot.id === 'gw' || slot.id === 'ow') {
      parts.length = 0
      parts.push(opening)
      parts.push('As the whip, I bring no new arguments. My job is to show you what this debate was really about, and who won it.')
      zh.push('党鞭：不带新论点，只做全场归纳与比较')
      const clashes = Math.min(3, oppCase.args.length)
      for (let i = 0; i < clashes; i++) {
        parts.push(`Issue ${i + 1}: ${oppCase.args[i].claim}. Our side answered this directly and comparatively; theirs left the central question hanging. On this issue, our bench takes it.`)
        zh.push(`争议焦点 ${i + 1}：论证本方阵营胜出`)
      }
      parts.push('Across every clash that matters, our side of the house — and within it, our team — has done the work. We proudly conclude.')
    }
  }

  // 听懂用户：引用用户真实发言——对方做针对性反驳，队友做承接升华
  const userRecs = records.filter(r => r.isUser && r.text.trim().length > 8)
  if (userRecs.length > 0) {
    const latest = userRecs[userRecs.length - 1]
    const userSide = latest.speaker.side
    const said = snippetOf(latest.text, 80)
    const short = snippetOf(latest.text, 26)
    if (side !== userSide) {
      parts.splice(1, 0, pick([
        `But first — their speaker just told you, and I quote, "${said}". Judge, that is exactly where their case breaks down: it is asserted, never proven.`,
        `Let me begin where their speaker left off. They claimed "${said}". Notice what was missing: no mechanism, no evidence, no weighing. We will supply all three.`,
        `Their speaker stood here and said "${said}". I will take that claim apart piece by piece, because once it falls, their whole case follows.`,
      ]))
      zh.push(`🎯 针对性回应你刚才的发言：“${short}…”——指出其断言未证`)
    } else {
      parts.splice(1, 0, pick([
        `I stand on the shoulders of what my partner just proved: "${said}". That argument remains untouched — and I will carry it one step further.`,
        `My partner has already established "${said}" — no one on the other side has answered it. Let me extend exactly that logic.`,
        `Building directly on my partner's point — "${said}" — which still stands on the flow, I now show you where it leads.`,
      ]))
      zh.push(`🤝 承接你刚才的论证并升华：“${short}…”`)
    }
  }

  // 战术倾向：改变发言组织方式而非能力高低
  if (tactic === 'definer' && slot.kind === 'constructive') {
    if (side === 'opp') {
      parts.splice(1, 0, 'But before anything else, their definition. It is drawn so generously that it rigs the debate in their favour — under a fair, ordinary reading of the motion, half of their case falls outside the scope of what we are actually debating today.')
      zh.push('定义战：质疑对方定义过宽，压缩其论证空间')
    } else {
      parts.splice(2, 0, 'And let me be precise about scope: our definition draws the motion at its reasonable core — not the edge cases the opposition will try to drag you toward.')
      zh.push('定义防守： preempt 对方的极端化解读')
    }
  }
  if (tactic === 'framer' && slot.kind === 'constructive') {
    parts.push('Judge, keep one thing in mind throughout this round: the metric. Every argument you hear — ours and theirs — should be tested against the standard we set out, not against whoever sounds louder.')
    zh.push('框架提醒：要求裁判用本方标准衡量所有论点')
  }
  if (tactic === 'flooder' && level !== 'novice' && slot.kind === 'constructive') {
    const theme = detectTheme(motion)
    const pool = side === 'prop' ? theme.pro : theme.con
    const extra = pool.find(a => !myCase.args.some(x => x.tag === a.tag))
    if (extra) {
      parts.push(`And one more independent reason: ${extra.claim}. Even briefly — ${extra.because}.`)
      zh.push(`补充论点（${extra.zh}）：多线推进，增加对方反驳负担`)
    }
  }
  if (tactic === 'weigher' && level !== 'novice' && (slot.kind === 'constructive' || slot.kind === 'rebuttal')) {
    parts.push('Now weigh. Their best case touches a real but limited group; ours decides the daily reality of everyone this motion reaches. On magnitude, on probability, and on who bears the cost of inaction — we win the comparison.')
    zh.push('权衡收束：范围 / 概率 / 代价承担者三维比较')
  }

  // 知识储备注入：级别越高，弹药越深（案例 → 数据 → 权衡框架）
  if (level === 'intermediate') {
    zh.push(`◆ 案例弹药：${pick(kn.cases)}`)
  }
  if (level === 'advanced') {
    zh.push(`◆ 案例弹药：${pick(kn.cases)}`)
    zh.push(`◆ 数据弹药：${pick(kn.data)}`)
    zh.push(`◆ 权衡框架：${pick(kn.weighing)}`)
    if (slot.kind !== 'reply' && slot.kind !== 'summary' && !(format === 'bp' && (slot.id === 'gw' || slot.id === 'ow'))) {
      parts.push(`And the comparative is where this debate is decided: the real-world record sits with us, and when you weigh scope, depth and probability together, our side of the house carries the greater stake.`)
      zh.push('权衡比较收束：范围 / 深度 / 概率三维权衡')
    }
  }

  parts.push(level === 'novice' ? 'Thank you.' : 'Thank you, judge.')

  return { text: parts.join('\n\n'), zhPoints: zh }
}

/* ---------------- POI 生成 ---------------- */

export function generatePoi(oppCase: CaseFile, level: Level): string {
  const theme = detectTheme(oppCase.args[0]?.claim ?? '')
  const pool = theme.pois.length ? theme.pois : []
  const targeted = oppCase.args.map(a =>
    level === 'advanced'
      ? `You claim ${a.claim}. Even if true, why does that outweigh the costs to those who bear them?`
      : `You said ${a.claim}. But can you prove this actually happens in the real world?`)
  const all = [...targeted, ...pool]
  return pick(all)
}

export function answerPoi(_poi: string, myCase: CaseFile, level: Level): string {
  if (level === 'novice') {
    return pick([
      'We believe our arguments already answered this concern.',
      'That is a fair question, but our main point still stands.',
      'We think the benefits clearly outweigh that problem.',
    ])
  }
  const a = myCase.args[Math.floor(rnd() * myCase.args.length)]
  return pick([
    `Thank you for the point. In fact, this is exactly what our case answers: ${a.because}. So the concern you raise is already priced into our analysis.`,
    `Good question — and the answer is no, because ${a.because}. Your objection assumes the status quo is neutral, but it is the status quo that produces the harm.`,
    `Let me take that head on. Even if your concern is real, weigh it: ${a.impact}. That is why this point does not defeat our case.`,
  ])
}

/* ---------------- 发言时长填充：延伸段落 ----------------
 * 真实赛制要求选手说满规定时长（如 BP 7 分钟）。当基础发言稿不足以填满时，
 * 依序追加有实质内容的英文延伸段落：机制深挖、利益相关者、预判回应、证据展开、权衡比较等。 */
export function extensionParagraph(slot: SpeechSlot, _side: Side, myCase: CaseFile, oppCase: CaseFile, level: Level, _motion: string, n: number): { en: string; zh?: string } {
  const a = myCase.args[n % myCase.args.length]
  const t = oppCase.args[n % oppCase.args.length]
  const claim = a.claim.charAt(0).toLowerCase() + a.claim.slice(1)
  const deepTemplates: Array<{ en: string; zh: string }> = [
    { en: `Let me slow down and walk you through the mechanism, step by step. We said that ${claim}. Here is how it actually unfolds: ${a.because}. Once those incentives shift, behaviour follows — and that is precisely why ${a.impact}`, zh: '延展分析：机制逐步拆解（激励 → 行为 → 影响）' },
    { en: `Who actually carries the weight of this motion? Not an abstract voter — but the student in the classroom, the worker on the shift, the family planning its week. For them, whether ${claim} is not a seminar topic — it is their everyday life, this week and every week. Our case speaks to exactly their reality, and the opposition's case never visits it.`, zh: '延展分析：落到具体利益相关者的一天' },
    { en: `Now, the other side will stand here and tell you that ${t.claim}. It sounds plausible — until you ask the question they hope you never ask: compared to what, at what cost, and who pays? On every one of those questions, their answer is silence.`, zh: '预判回应：提前拆解对方最可能的论点' },
    { en: `And this is not theory. Look at the evidence: ${a.example}. That is what the real world looks like when you test our claim — and it is exactly the world our case predicts and theirs cannot explain.`, zh: '证据展开：用真实案例检验论点' },
    { en: `Let me be clear about the scale of what is at stake. ${a.impact} Even if you discount our probability by half — and you should not — the magnitude of this impact still dwarfs anything sitting on their side of the ledger.`, zh: '影响放大：概率打折后量级仍然占优' },
    { en: `Remember what their world looks like. The status quo, untouched. Every harm we have identified keeps compounding — this year, next year, the year after — while they offer you worries about scenarios they never proved would occur. A risk unproven cannot outweigh a harm already happening.`, zh: '现状批判：不作为的代价逐年累积' },
    { en: `Judge, let me help you write the ballot. The question in this round is not whether their side has concerns — every motion has concerns. The question is whether those concerns outweigh the certain, distributed, compounding benefits we have proven. They do not.`, zh: '裁判指引：给出写 ballot 的比较框架' },
    { en: `A quick comparison, because this debate is won on the comparative. Their best argument touches a narrow group, at an uncertain probability, with harms that can be reversed. Ours reaches everyone this motion touches, with impacts that compound over time. Scope, depth, probability — we take all three.`, zh: '权衡三维：范围 / 深度 / 概率全面比较' },
    { en: `And let me concede what is honest to concede: our side of this debate asks something of the world. Change has costs. But the question before you is never "is change costly" — it is whether the cost of changing is smaller than the cost of staying still. On that ledger, ${claim} wins decisively.`, zh: '诚实让步后反转：改变的成本 vs 停滞的成本' },
    { en: `Return for a moment to the principle underneath all of this. Motions like this one are decided by who the rules are written for. Our case is written for those with the least power to write the rules themselves — and that, judge, is the side justice should lean toward.`, zh: '原则升维：规则为谁而写' },
  ]
  const rebutTemplates: Array<{ en: string; zh: string }> = [
    { en: `Return to their claim that ${t.claim}. Notice the structure: an assertion, an anecdote, a conclusion. What is missing is the mechanism — the "how" and the "why" that turn a story into an argument. Until they supply it, this point cannot stand.`, zh: '延伸反驳：断言—轶事—结论的结构缺陷' },
    { en: `Even if we grant them their claim that ${t.claim} — and we do not — they still have not told you why it matters more than what we have proven. An impact without a comparison is just a fact. Our side has done the comparison; theirs has not.`, zh: '延伸反驳：even if 让步后比较仍输' },
    { en: `And their example — ${t.example} — proves less than they think. One case is not a pattern. What they need is a trend; what they have is a story. We gave you the trend, the mechanism, and the comparison.`, zh: '延伸反驳：个案不等于趋势' },
    { en: `They keep returning to ${t.claim}, because it is all they have. But repetition is not proof. We have answered it three ways — on the mechanism, on the evidence, and on the weighing — and each time, it has fallen.`, zh: '延伸反驳：重复不是证明，三路回应均已击穿' },
  ]
  if (level === 'novice') {
    return { en: `Let me say this clearly, one more time, because it matters. Our point is that ${claim}. Why? Because ${a.because}. And that is good for real people, every single day. That is why you should stand with us on this motion.`, zh: '延展分析：用朴素语言重申核心论点' }
  }
  const isRebuttalish = slot.kind === 'rebuttal' || slot.kind === 'summary' || slot.kind === 'reply' || (slot.kind === 'constructive' && (slot.speakerNo ?? 1) >= 3)
  const pool = isRebuttalish ? (n % 2 === 0 ? rebutTemplates : deepTemplates) : deepTemplates
  const chosen = pool[n % pool.length]
  if (level === 'advanced' && n % 3 === 2) {
    return { en: `${chosen.en} And note the weighing frame our bench has applied all round: ${pick(['scope before sentiment', 'probability before possibility', 'the many before the loud few'])}.`, zh: chosen.zh }
  }
  return chosen
}
