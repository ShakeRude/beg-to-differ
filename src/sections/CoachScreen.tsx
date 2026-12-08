import { useEffect, useMemo, useRef, useState } from 'react'
import { buildCoachScript, coachReact } from '../engine/coach'
import { detectTheme } from '../engine/topics'
import { topWeaknesses } from '../engine/leaderboard'
import { loadTtsEnabled, saveTtsEnabled, speak, stopSpeak, getSpeechRate, setSpeechRate, SPEECH_RATE_PRESETS } from '../engine/speech'
import { loadLlmConfig, llmCoachReact, llmCoachQuestion } from '../engine/llm'
import { ZhToggle, ZhText } from '../components/Bilingual'
import { MicButton } from '../components/MicButton'
import type { Side } from '../engine/types'

interface Props {
  motion: string
  side: Side
  onFinish: () => void
  /** 中途跳过辅导与团队讨论，直接进入正式比赛 */
  onSkipToMatch?: () => void
  /** 结束按钮文案（每日一题模式下为打卡） */
  finishLabel?: string
  doneHint?: string
}

interface Msg {
  from: 'coach' | 'user'
  text: string
  /** llm = 在线大模型实时生成（带标识）；无值 = 内置脚本 */
  src?: 'llm'
  /** 中文对照（在线 AI 双版输出时自带；否则由中文字幕开关按需翻译） */
  zh?: string
}

/** 短板档案的英文标签 */
const WEAK_LABELS_EN: Record<string, string> = {
  time: 'time management',
  poi: 'POI play',
  mechanism: 'mechanism depth',
  notes: 'review habit',
}

/** 主题 ID → 英文名（辅导页全英文显示用） */
const THEME_LABELS_EN: Record<string, string> = {
  education: 'Education', tech: 'Tech & AI', environment: 'Environment & Climate',
  economy: 'Economy', law: 'Law & Crime', health: 'Health', society: 'Society & Family',
  culture: 'Culture & Media', ir: 'International Relations', governance: 'Governance',
  animal: 'Animal Rights', sports: 'Sports', philosophy: 'Values & Hypotheticals', general: 'General',
}

/** 苏格拉底式赛前辅导：教练只提问与追问，绝不代答 */
export default function CoachScreen({ motion, side, onFinish, onSkipToMatch, finishLabel, doneHint }: Props) {
  const sideZh = side === 'prop' ? '正方' : '反方'
  const script = useMemo(() => buildCoachScript(motion, sideZh), [motion, sideZh])
  const theme = useMemo(() => detectTheme(motion), [motion])
  const weak = useMemo(() => topWeaknesses(), [])

  const [stageIdx, setStageIdx] = useState(0)
  const [answeredInStage, setAnsweredInStage] = useState(0)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const llmOn = useMemo(() => { const c = loadLlmConfig(); return c.enabled && !!c.apiKey.trim() }, [])
  // 教练档案：历史短板（英文标签），LLM 辅导时反复针对性强化
  const weakLabels = useMemo(() => weak.map(w => WEAK_LABELS_EN[w.key] ?? w.label), [weak])
  // 阶段开场问题：在线 AI 启用时由大模型结合本道辩题现场生成，失败回退预设脚本
  const askStageQuestion = async (idx: number) => {
    const s = script[Math.min(idx, script.length - 1)]
    setThinking(true)
    const cfg = loadLlmConfig()
    if (cfg.enabled && cfg.apiKey.trim()) {
      try {
        const q = await llmCoachQuestion(cfg, s.stage, s.question, motion, side, weakLabels)
        setThinking(false)
        setMsgs(m => [...m, { from: 'coach', text: q.en, zh: q.zh || undefined, src: 'llm' }])
        return
      } catch { /* 回退预设问题 */ }
    }
    setThinking(false)
    setMsgs(m => [...m, { from: 'coach', text: s.question }])
  }
  const startedRef = useRef(false)
  useEffect(() => {
    if (!startedRef.current) { startedRef.current = true; void askStageQuestion(0) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [input, setInput] = useState('')
  const [done, setDone] = useState(false)
  const [ttsOn, setTtsOn] = useState(loadTtsEnabled())
  const bottomRef = useRef<HTMLDivElement>(null)

  const stage = script[Math.min(stageIdx, script.length - 1)]
  const isLast = stageIdx === script.length - 1

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs, done])

  // 教练语音：新教练消息出现时朗读（英文，可随时切换语音/文字模式）
  useEffect(() => {
    if (!ttsOn) { stopSpeak(); return }
    const last = msgs[msgs.length - 1]
    if (last?.from === 'coach') speak(last.text, { lang: 'en-US', pace: 62, role: 'coach' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, ttsOn])

  // 辅导语速：慢速 ×0.85 / 标准 ×1.0 / 较快 ×1.25 / 快速 ×1.5 / 超快速 ×2.0 循环（对真人语音与浏览器语音同时生效）
  const [speechRate, setSpeechRateState] = useState(getSpeechRate())
  const cycleRate = () => {
    const i = SPEECH_RATE_PRESETS.findIndex(p => Math.abs(p - speechRate) < 0.01)
    const next = SPEECH_RATE_PRESETS[(i + 1) % SPEECH_RATE_PRESETS.length]
    setSpeechRateState(next)
    setSpeechRate(next)
  }

  useEffect(() => () => stopSpeak(), [])

  const toggleTts = () => {
    const next = !ttsOn
    setTtsOn(next)
    saveTtsEnabled(next)
    if (!next) stopSpeak()
  }

  const [thinking, setThinking] = useState(false)
  const submit = async () => {
    const a = input.trim()
    if (!a || done || thinking) return
    setMsgs(m => [...m, { from: 'user', text: a }])
    setAnsweredInStage(n => n + 1)
    setInput('')
    setThinking(true)
    // 在线 AI：教练针对你的真实回答生成个性化苏格拉底式追问；失败回退内置追问
    let reply: { en: string; zh: string } | null = null
    const cfg = loadLlmConfig()
    if (cfg.enabled && cfg.apiKey.trim()) {
      try {
        reply = await llmCoachReact(cfg, a, stage.question, motion, side, weakLabels)
      } catch { reply = null }
    }
    setThinking(false)
    setMsgs(m => [...m, reply
      ? { from: 'coach' as const, text: reply.en, zh: reply.zh || undefined, src: 'llm' as const }
      : { from: 'coach' as const, text: coachReact(a, stage.followups, answeredInStage) }])
  }

  const nextStage = () => {
    if (thinking) return
    if (isLast) {
      setDone(true)
      setMsgs(m => [...m, {
        from: 'coach',
        text: finishLabel
          ? 'Session complete. Write down your single strongest insight from today in one sentence — do this for 30 days and you will not recognize your old self.'
          : 'That is all for today\'s coaching. Remember my three rules:\n① Every argument must answer "why does it happen, who is affected, and why does it matter more than theirs";\n② Rebut mechanisms, not positions;\n③ Weigh on four scales: scope, magnitude, probability, reversibility.\n\nNow head into the 15-minute team prep — put what you just found to work.',
      }])
      return
    }
    const n = stageIdx + 1
    setStageIdx(n)
    setAnsweredInStage(0)
    void askStageQuestion(n)
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      {/* 题面与阶段进度 */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-primary/15 border border-primary/50 px-3 py-1 text-xs font-semibold text-primary">🎓 Pre-Match Coaching · Socratic</span>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">Theme: {THEME_LABELS_EN[theme.id] ?? theme.name}</span>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">Your side: {sideZh === '正方' ? 'Proposition' : 'Opposition'}</span>
          <span className={`rounded-full border px-3 py-1 text-xs ${llmOn ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
            {llmOn ? '🌐 Engine: Online AI' : '📦 Engine: Built-in (enable Online AI in Settings)'}
          </span>
          <button onClick={toggleTts} title="Coach voice on/off (off = text only)"
            className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${ttsOn ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
            {ttsOn ? '🔊 Voice' : '🔇 Text'}
          </button>
          <button onClick={cycleRate} title="Coach speech rate"
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">
            🗣 {speechRate}×
          </button>
          <ZhToggle />
          {!finishLabel && (
            <button onClick={() => { stopSpeak(); onFinish() }} title="跳过辅导，进入 15 分钟团队讨论"
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">
              ⏭ 跳过辅导，去讨论
            </button>
          )}
          {!finishLabel && onSkipToMatch && (
            <button onClick={() => { stopSpeak(); onSkipToMatch() }} title="跳过赛前辅导与团队讨论，直接进入正式比赛"
              className="rounded-full border border-primary/60 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/20 cursor-pointer">
              ⏭⏭ 跳过全部，直接开赛
            </button>
          )}
        </div>
        <p className="mt-3 font-en-display text-sm font-semibold text-foreground/90">{motion}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {script.map((s, i) => (
            <span key={i}
              className={`rounded-full px-2.5 py-1 text-[11px] border ${i < stageIdx ? 'border-primary/60 bg-primary/15 text-primary' : i === stageIdx ? 'border-primary bg-primary text-primary-foreground font-bold' : 'border-border text-muted-foreground'}`}>
              {i + 1}·{s.stage}
            </span>
          ))}
        </div>
        {weak.length > 0 && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Coach file: your recurring weaknesses from past rounds are <span className="text-primary font-semibold">{weak.map(w => `${WEAK_LABELS_EN[w.key] ?? w.label} (${w.count}×)`).join(', ')}</span> — a targeted correction drill has been added to this session.
          </p>
        )}
      </div>

      {/* 对话区 */}
      <div className="mt-4 rounded-xl border border-border bg-card p-4">
        <div className="max-h-[52dvh] space-y-3 overflow-y-auto pr-1">
          {msgs.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.from === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${m.from === 'coach' ? 'bg-primary/20 border border-primary/50' : 'bg-secondary border border-border'}`}>
                {m.from === 'coach' ? '🎓' : 'ME'}
              </div>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-4 py-2.5 text-sm leading-relaxed ${m.from === 'coach' ? 'rounded-tl-none bg-secondary/70' : 'rounded-tr-none bg-primary/15 border border-primary/40'}`}>
                {m.text}
                {m.src === 'llm' && (
                  <span className="ml-2 inline-block rounded bg-emerald-500/15 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] text-emerald-300 align-middle">🌐 Online AI</span>
                )}
                {m.from === 'coach' && <ZhText en={m.text} zh={m.zh} className="mt-1.5 border-t border-border/40 pt-1.5" />}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 border border-primary/50 text-sm">🎓</div>
              <div className="max-w-[85%] rounded-xl rounded-tl-none bg-secondary/70 px-4 py-2.5 text-sm text-muted-foreground animate-pulse">
                Coach is thinking…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {!done ? (
          <>
            <div className="mt-4 flex gap-2">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() } }}
                rows={2}
                placeholder="Write your thinking (the coach only probes, never answers — the more specific you are, the deeper the probes go)"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring resize-none"
              />
              <MicButton value={input} onChange={setInput} title="Dictate your answer in English — text fills in automatically" />
              <button onClick={submit} disabled={!input.trim() || thinking}
                className="self-end h-10 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-40 cursor-pointer">
                Answer
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Enter to send · Shift+Enter for new line · {answeredInStage} answer(s) this stage</span>
              <button onClick={nextStage}
                className="text-xs text-primary hover:underline cursor-pointer">
                {isLast ? 'Finish coaching →' : `Skip to: ${script[stageIdx + 1].stage} →`}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="text-sm text-muted-foreground">{doneHint ?? 'Coaching complete. Take 1 minute to write down your strongest insight before heading into team prep.'}</p>
            <button onClick={onFinish}
              className="h-12 rounded-lg bg-primary px-10 font-display font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
              {finishLabel ?? 'Enter 15-min Team Prep →'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
