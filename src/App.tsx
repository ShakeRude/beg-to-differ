import { useMemo, useState } from 'react'
import SetupScreen, { type GameConfig } from './sections/SetupScreen'
import CoachScreen from './sections/CoachScreen'
import PrepScreen from './sections/PrepScreen'
import DebateScreen from './sections/DebateScreen'
import VerdictScreen from './sections/VerdictScreen'
import StatsScreen from './sections/StatsScreen'
import HistoryScreen from './sections/HistoryScreen'
import { FORMATS } from './engine/formats'
import { MOTION_BANK } from './engine/motions'
import { detectTheme } from './engine/topics'
import { buildCase, buildRoster, pickJudge, pickJudgePanel } from './engine/debaters'
import { buildPrepScript, buildSoloPrepScript } from './engine/prep'
import { adjudicate, mergeLlmScores } from './engine/judge'
import { loadLlmConfig, llmRfd, llmScoreSpeech } from './engine/llm'
import { getRecordings, clearRecordings, type SpeechRecording } from './engine/speech'
import { saveRecordings, saveSpeeches } from './engine/recordings-db'
import { applyMatchPoints, bumpWeakness, sortedStandings, type Standing } from './engine/leaderboard'
import { addRecord, dailyMotion, markDailyDone, recordsForMotion, type MatchRecord } from './engine/history'
import type { Debater, FormatDef, SpeechRecord, Verdict } from './engine/types'

type Phase = 'setup' | 'coach' | 'prep' | 'debate' | 'aiScoring' | 'verdict' | 'stats' | 'daily' | 'history'

export default function App() {
  const [phase, setPhase] = useState<Phase>('setup')
  const [config, setConfig] = useState<GameConfig | null>(null)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [deltas, setDeltas] = useState<Map<string, number> | undefined>(undefined)
  const [standings, setStandings] = useState<Standing[]>([])
  const [motionHistory, setMotionHistory] = useState<MatchRecord[]>([])
  const [matchRecords, setMatchRecords] = useState<SpeechRecord[]>([]) // 本场发言记录（判决页发言回顾）
  const [spectateRecordings, setSpectateRecordings] = useState<SpeechRecording[]>([]) // 观战录音（判决页下载）
  const [userWon, setUserWon] = useState(false)
  const [sessionKey, setSessionKey] = useState(0)

  const format = FORMATS.find(f => f.id === config?.formatId)

  const game = useMemo(() => {
    if (!config) return null
    const roster = buildRoster(format!, config.level, config.userSlotIds, config.userName, config.picks)
    const userSide = (format!.slots.find(s => s.id === config.userSlotIds[0])?.side ?? 'prop') as 'prop' | 'opp'
    const propCase = buildCase('prop', config.motion, config.level)
    const oppCase = buildCase('opp', config.motion, config.level)
    const userTeams = new Set(roster.filter(d => d.isUser).map(d => d.team))
    const teammates = roster.filter(d => !d.isUser && (config.formatId === 'bp' ? userTeams.has(d.team) : d.side === userSide))
    const opponents = config.intel ? roster.filter(d => !d.isUser && (config.formatId === 'bp' ? !userTeams.has(d.team) : d.side !== userSide)) : []
    const solo = config.formatId === 'wsda'
    const script = solo
      ? buildSoloPrepScript(userSide, userSide === 'prop' ? propCase : oppCase, userSide === 'prop' ? oppCase : propCase, config.motion, opponents)
      : buildPrepScript(userSide, userSide === 'prop' ? propCase : oppCase, userSide === 'prop' ? oppCase : propCase, teammates, config.motion, config.level, opponents)
    return { roster, userSide, propCase, oppCase, teammates, solo, script, judge: pickJudge(), panel: config.panel ? pickJudgePanel() : undefined }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, sessionKey])

  const start = (c: GameConfig) => { setConfig(c); setVerdict(null); setDeltas(undefined); setMotionHistory([]); setMatchRecords([]); setSpectateRecordings([]); clearRecordings(); setPhase(c.spectate ? 'debate' : c.coach ? 'coach' : 'prep') }

  // LLM 裁判逐段发言动态评分：内置评分先出（保证永有结果），在线 AI 启用时对每段真实发言打分，
  // 覆盖内置分——评分依据是场上说了什么，而不是赛前预制的规则系数
  const finishDebate = async (records: SpeechRecord[], poiAskedByUser: number, userQuestions: string[] = []) => {
    if (!config || !game) return
    const v0 = adjudicate({ format: format!, records, debaters: game.roster, motion: config.motion, propCase: game.propCase, oppCase: game.oppCase, poiAskedByUser, userPoiQuestions: userQuestions }, game.panel)
    const cfg = loadLlmConfig()
    let v = v0
    if (cfg.enabled && cfg.apiKey.trim()) {
      setPhase('aiScoring')
      try {
        const results = await Promise.all(records.map(async rec => {
          const slot = format!.slots.find(s => s.id === rec.slotId)
          if (!slot || slot.kind === 'prepbreak' || slot.kind === 'crossexam') return null
          return llmScoreSpeech(cfg, {
            formatId: config.formatId,
            slot,
            speakerName: rec.speaker.name,
            side: rec.speaker.side,
            motion: config.motion,
            level: config.level,
            speechText: rec.userNotes?.trim() || rec.text,
            usedSec: rec.usedSec,
            poiAccepted: rec.poiAccepted,
            poiOffered: rec.poiOffered,
          })
        }))
        const merged = mergeLlmScores(v0, { format: format!, records, debaters: game.roster, motion: config.motion, propCase: game.propCase, oppCase: game.oppCase, poiAskedByUser, userPoiQuestions: userQuestions }, results, game.panel)
        if (merged) v = merged
      } catch { /* 评分失败保留内置评分 */ }
    }

    // 积分榜：BP 按队伍排名 3-2-1-0；其余赛制胜 3 负 0，辩手总分作平分决胜
    let entries: Array<{ name: string; rank: number; total: number; won: boolean }>
    if (format!.scoring === 'bp') {
      const teamTotals = new Map<string, number>()
      v.speakerScores.forEach(ss => teamTotals.set(ss.speaker.team, (teamTotals.get(ss.speaker.team) ?? 0) + ss.total))
      const order = [...teamTotals.entries()].sort((a, b) => b[1] - a[1])
      const rankByTeam = new Map(order.map(([t], i) => [t, i + 1]))
      entries = v.speakerScores.map(ss => {
        const rank = rankByTeam.get(ss.speaker.team) ?? 4
        return { name: ss.speaker.name, rank, total: ss.total, won: rank === 1 }
      })
    } else {
      entries = v.speakerScores.map(ss => ({
        name: ss.speaker.name,
        rank: ss.speaker.side === v.winnerSide ? 1 : 2,
        total: ss.total,
        won: ss.speaker.side === v.winnerSide,
      }))
    }
    const won = entries.filter(e => e.name === config.userName).some(e => e.won)
    setUserWon(won)
    const d = applyMatchPoints({ format: config.formatId, entries })
    bumpWeakness(v.weaknesses)
    setDeltas(d)
    setStandings(sortedStandings(config.userName))

    // 写入历史档案（同题回放 / 短板趋势数据源）
    const rec = addRecord({
      formatId: config.formatId,
      motion: config.motion,
      theme: detectTheme(config.motion).id,
      level: config.level,
      userSlots: config.userSlotIds.map(id => format!.slots.find(s => s.id === id)?.label ?? id),
      userTotal: Math.round(v.speakerScores.filter(s => s.speaker.isUser).reduce((a, s) => a + s.total, 0) * 10) / 10,
      won,
      winner: v.winner,
      weaknesses: v.weaknesses,
      spectate: !!config.spectate,
      verdict: v, // 复盘快照：历史页可回看评分单/RFD/反馈
      hasRecordings: !!config.spectate && getRecordings().some(r => !r.missed && r.base64), // 录音已存 IndexedDB
    })
    setMotionHistory(recordsForMotion(config.motion, rec.id))
    setMatchRecords(records)
    setSpectateRecordings(getRecordings()) // 观战录音（真人语音环节）
    // 录音与讲稿持久化到 IndexedDB——关掉页面后仍可在历史页回看讲稿、下载录音
    if (config.spectate) {
      void saveRecordings(rec.id, getRecordings())
      void saveSpeeches(rec.id, records)
    }

    setVerdict(v)
    setPhase('verdict')
    // 在线 AI：裁判英文 RFD 由大模型基于真实交锋与评分实时撰写（语音宣读更贴近现场）；失败保留内置版
    if (cfg.enabled && cfg.apiKey.trim()) {
      llmRfd(cfg, v, config.motion, config.userName, records)
        .then(({ en, zh }) => setVerdict(prev => (prev ? { ...prev, rfdEn: en, rfd: zh || prev.rfd } : prev)))
        .catch(() => { /* 回退内置 RFD */ })
    }
  }
  const restart = () => { setConfig(null); setVerdict(null); setDeltas(undefined); setMotionHistory([]); setMatchRecords([]); setSpectateRecordings([]); clearRecordings(); setSessionKey(k => k + 1); setPhase('setup') }

  // 每日一题：确定性抽题 + 日期奇偶决定持方
  const daily = useMemo(() => {
    const m = dailyMotion(MOTION_BANK)
    const side = new Date().getDate() % 2 === 0 ? 'prop' as const : 'opp' as const
    return { motion: m.text, side }
  }, [])

  const phaseLabel = { setup: '① 赛前设置', coach: '② 赛前教练辅导', prep: '② 团队讨论 15:00', debate: '③ 正式比赛', aiScoring: '④ AI 裁判评分中', verdict: '④ 裁判复盘与积分榜', stats: '📊 数据中心', daily: '🌅 每日一题', history: '🗂 比赛历史' }[phase]

  return (
    <div className="min-h-dvh chamber-bg">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-display text-lg font-black text-primary-foreground">WBD</div>
            <div>
              <h1 className="font-display text-base font-black leading-tight">We Beg to Differ</h1>
              <p className="text-[11px] text-muted-foreground">不敢苟同 · WSDA · JWSD · WSDC · BP 四赛制仿真</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{phaseLabel}</span>
            {phase !== 'setup' && (
              <button onClick={restart} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground cursor-pointer">
                重新设置
              </button>
            )}
          </div>
        </div>
        {/* 全局辩题横幅：比赛各阶段始终置顶，标注各方辩位 */}
        {config && game && format && phase !== 'setup' && phase !== 'stats' && phase !== 'daily' && (
          <MotionBanner motion={config.motion} format={format} roster={game.roster} />
        )}
      </header>

      <main className="py-6">
        {phase === 'setup' && <SetupScreen onStart={start} onDaily={() => setPhase('daily')} onStats={() => setPhase('stats')} onHistory={() => setPhase('history')} />}

        {phase === 'stats' && <StatsScreen onBack={() => setPhase('setup')} />}

        {phase === 'history' && <HistoryScreen onBack={() => setPhase('setup')} />}

        {phase === 'daily' && (
          <CoachScreen
            motion={daily.motion}
            side={daily.side}
            finishLabel="完成今日打卡 ✓"
            doneHint="今日训练完成。明天同一时间，教练会带着新题等你。"
            onFinish={() => { markDailyDone(); restart() }}
          />
        )}

        {phase === 'coach' && config && game && (
          <CoachScreen
            motion={config.motion}
            side={game.userSide}
            onFinish={() => setPhase('prep')}
            onSkipToMatch={() => setPhase('debate')}
          />
        )}

        {phase === 'prep' && config && game && (
          <PrepScreen
            motion={config.motion}
            side={game.userSide}
            prepMin={format!.prepMin}
            teammates={game.teammates}
            myCase={game.userSide === 'prop' ? game.propCase : game.oppCase}
            oppCaseGuess={game.userSide === 'prop' ? game.oppCase : game.propCase}
            script={game.script}
            solo={game.solo}
            onFinish={() => setPhase('debate')}
          />
        )}

        {phase === 'debate' && config && game && (
          <DebateScreen
            format={format!}
            motion={config.motion}
            level={config.level}
            debaters={game.roster}
            userSide={game.userSide}
            propCase={game.propCase}
            oppCase={game.oppCase}
            incomingPoi={config.incomingPoi}
            spectate={config.spectate}
            onFinish={finishDebate}
          />
        )}

        {phase === 'aiScoring' && config && game && (
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-24 text-center">
            <div className="text-5xl">⚖️</div>
            <div className="font-display text-xl font-bold text-primary">AI 裁判正在逐段评分</div>
            <p className="text-sm text-muted-foreground">
              裁判正在按赛制评分标准审阅每位选手的场上发言（内容质量 / 表达 / 策略），基于实际表现动态打分——通常十几秒
            </p>
            <div className="flex gap-1.5">
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70" />
            </div>
          </div>
        )}

        {phase === 'verdict' && config && verdict && game && (
          <VerdictScreen
            format={format!}
            motion={config.motion}
            verdict={verdict}
            judgeName={game.judge}
            userName={config.userName}
            standings={standings}
            deltas={deltas}
            history={motionHistory}
            records={matchRecords}
            recordings={spectateRecordings}
            userWon={userWon}
            onRestart={restart}
          />
        )}
      </main>

      <footer className="border-t border-border/60 py-4 text-center text-[11px] text-muted-foreground">
        We Beg to Differ · 不敢苟同 · 仿真选手与裁判由内置辩论引擎驱动 · 供训练复盘使用
      </footer>
    </div>
  )
}

/** 全局辩题横幅：置顶展示辩题 + 各方辩位与选手名单（你的位置高亮） */
function MotionBanner({ motion, format, roster }: { motion: string; format: FormatDef; roster: Debater[] }) {
  const isBp = format.scoring === 'bp'
  const TEAM_NAMES: Record<string, string> = {
    OG: '正方一队 OG · 开幕政府',
    OO: '反方一队 OO · 开幕反对党',
    CG: '正方二队 CG · 闭幕政府',
    CO: '反方二队 CO · 闭幕反对党',
  }
  const memberOf = (s: FormatDef['slots'][number]) => {
    const d = roster.find(r => r.slotId === s.id)
    return { label: s.label, name: d?.name ?? '—', isUser: !!d?.isUser }
  }
  const speakable = format.slots.filter(s => s.kind !== 'prepbreak' && s.kind !== 'crossexam')
  const groups: Array<{ key: string; title: string; side: 'prop' | 'opp'; members: ReturnType<typeof memberOf>[] }> = isBp
    ? ['OG', 'OO', 'CG', 'CO'].map(t => ({
        key: t,
        title: TEAM_NAMES[t],
        side: (t === 'OG' || t === 'CG' ? 'prop' : 'opp') as 'prop' | 'opp',
        members: speakable.filter(s => s.team === t).map(memberOf),
      }))
    : (['prop', 'opp'] as const).map(side => ({
        key: side,
        title: side === 'prop' ? '正方 PROP · 支持辩题' : '反方 OPP · 反对辩题',
        side,
        members: speakable.filter(s => s.side === side).map(memberOf),
      }))

  return (
    <div className="border-t border-border/60 bg-card/70">
      <div className="mx-auto max-w-6xl px-4 py-2">
        <div className="text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">本场辩题 Motion</div>
          <div className="font-en-display text-[13px] font-semibold leading-snug">{motion}</div>
        </div>
        <div className="mt-1.5 flex flex-wrap items-stretch justify-center gap-1.5">
          {groups.map(g => {
            const mine = g.members.some(m => m.isUser)
            return (
              <div key={g.key}
                className={`rounded-md border px-2 py-1 text-[11px] leading-tight ${mine ? 'border-primary/70 bg-primary/10 ring-1 ring-inset ring-primary/40' : 'border-border/70 bg-background/50'}`}>
                <span className={`font-semibold ${g.side === 'prop' ? 'text-emerald-300' : 'text-sky-300'}`}>{g.title}</span>
                <span className="ml-1.5 text-muted-foreground">
                  {g.members.map((m, i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      <span className={m.isUser ? 'font-bold text-primary' : ''}>{m.label} {m.name}{m.isUser ? '（你）' : ''}</span>
                    </span>
                  ))}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
