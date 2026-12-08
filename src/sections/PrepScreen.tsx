import { useEffect, useMemo, useRef, useState } from 'react'
import { fmt, useCountdown } from '../hooks/useCountdown'
import type { ChatMsg } from '../engine/prep'
import { teammateReply } from '../engine/prep'
import { loadTtsEnabled, saveTtsEnabled, speak, stopSpeak } from '../engine/speech'
import { loadLlmConfig, llmTeammate, llmPrepChime, DISCUSSION_STYLE } from '../engine/llm'
import { ZhToggle, useShowZh } from '../components/Bilingual'
import { MicButton } from '../components/MicButton'
import type { CaseFile, Debater, Side } from '../engine/types'

interface Props {
  motion: string
  side: Side
  prepMin: number
  teammates: Debater[]
  myCase: CaseFile
  oppCaseGuess: CaseFile
  script: Array<{ atSec: number; from: string; text: string; en?: string }>
  solo: boolean
  onFinish: () => void
}

export default function PrepScreen({ motion, side, prepMin, teammates, myCase, oppCaseGuess, script, solo, onFinish }: Props) {
  const cd = useCountdown(prepMin * 60)
  const [msgs, setMsgs] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const firedRef = useRef(new Set<number>())
  const listRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(false)
  const spokenRef = useRef(new Set<string>())
  const [ttsOn, setTtsOn] = useState(loadTtsEnabled())
  const showZh = useShowZh()
  // 战术准备室：已部署在线 AI 时，队友的每一条主动发言都由 AI 实时生成（内置文本仅作话题种子）
  const llmOn = useMemo(() => { const c = loadLlmConfig(); return c.enabled && !!c.apiKey.trim() }, [])
  // 性格差异：按队友的战术倾向派生讨论性格（严谨定义派/点子王/质疑挑刺型…），同一话题不同队友口吻不同
  const styleOf = (name: string) => {
    const t = teammates.find(x => x.name === name)?.tactic ?? 'balanced'
    return DISCUSSION_STYLE[t] ?? DISCUSSION_STYLE.balanced
  }

  useEffect(() => { cd.start() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // 队友语音：讨论消息出现时朗读——有英文稿则播英文（真实赛场语言），屏幕保留中文+英文对照
  useEffect(() => {
    if (!ttsOn) { stopSpeak(); return }
    const last = msgs[msgs.length - 1]
    if (last && !last.isUser && !spokenRef.current.has(last.id)) {
      spokenRef.current.add(last.id)
      speak(last.en ?? last.text, { lang: last.en ? 'en-US' : 'zh-CN', pace: 78 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, ttsOn])

  useEffect(() => () => stopSpeak(), [])

  const toggleTts = () => {
    const next = !ttsOn
    setTtsOn(next)
    saveTtsEnabled(next)
    if (!next) stopSpeak()
  }

  // 脚本消息按时间投放（用 ref 读最新计时，interval 只创建一次）
  const elapsedRef = useRef(0)
  const remainRef = useRef(prepMin * 60)
  useEffect(() => { elapsedRef.current = cd.elapsed; remainRef.current = cd.remain }, [cd.elapsed, cd.remain])
  useEffect(() => {
    const timer = window.setInterval(() => {
      const elapsed = elapsedRef.current
      script.forEach((it, i) => {
        if (it.atSec <= elapsed && !firedRef.current.has(i)) {
          firedRef.current.add(i)
          const push = (text: string, en: string | undefined, src?: 'llm') =>
            setMsgs(prev => [...prev, { id: `s${i}`, from: it.from, isUser: false, text, en, src, at: Date.now() }])
          if (llmOn) {
            // 在线 AI：内置话题种子交给 AI 用头脑风暴口吻重写发挥；失败回退内置文本
            const cfg = loadLlmConfig()
            void llmPrepChime(cfg, it.text, { side, motion, myCase, oppGuess: oppCaseGuess, teammateName: it.from, style: styleOf(it.from) })
              .then(reply => push(reply ? reply.zh : it.text, reply ? reply.en : it.en, reply ? 'llm' : undefined))
              .catch(() => push(it.text, it.en))
          } else {
            push(it.text, it.en)
          }
        }
      })
      if (remainRef.current <= 0 && !doneRef.current) { doneRef.current = true; onFinish() }
    }, 500)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs])

  const send = () => {
    const text = input.trim()
    if (!text) return
    setMsgs(prev => [...prev, { id: `u${Date.now()}`, from: '你', isUser: true, text, at: Date.now() }])
    setInput('')
    if (!solo) {
      const from = teammates[0]?.name ?? '队友'
      window.setTimeout(async () => {
        // 在线 AI：队友结合辩题/双方 Case 实时协作回复；失败回退内置回应
        let reply: { zh: string; en: string } | null = null
        const cfg = loadLlmConfig()
        if (cfg.enabled && cfg.apiKey.trim()) {
          try {
            reply = await llmTeammate(cfg, text, { side, motion, myCase, oppGuess: oppCaseGuess, teammateName: from, style: styleOf(from) })
          } catch { reply = null }
        }
        const fb = teammateReply(text, myCase, oppCaseGuess, side)
        const final = reply ?? { zh: fb.zh, en: fb.en }
        setMsgs(prev => [...prev, { id: `r${Date.now()}`, from, isUser: false, text: final.zh, en: final.en, src: reply ? 'llm' as const : undefined, at: Date.now() }])
      }, 900 + Math.random() * 1200)
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 lg:grid-cols-[1fr_320px]">
      <div className="flex min-h-[60vh] flex-col rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            <div className="font-display font-bold">赛前准备 · {solo ? '单人备赛' : `${side === 'prop' ? '正方' : '反方'}队内讨论`}</div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{solo ? '按备赛引导完成破题与提纲' : '仅限本队可见 · 对方队伍无法看到你们的讨论'}</span>
              {!solo && (
                <span className={`rounded-full border px-2 py-0.5 text-[10px] ${llmOn ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-border'}`}>
                  {llmOn ? '🌐 队友发言：在线 AI 实时生成' : '📦 队友发言：内置脚本（可在设置中启用在线 AI）'}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTts} title="队友语音朗读开关（关闭则纯文字）"
              className={`rounded-full border px-2.5 py-1 text-[11px] cursor-pointer ${ttsOn ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
              {ttsOn ? '🔊 语音' : '🔇 文字'}
            </button>
            <ZhToggle compact />
            <button onClick={() => { script.forEach((_, i) => firedRef.current.add(i)); stopSpeak() }}
              title="跳过后续所有备赛引导消息（已进入讨论的内容保留）"
              className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">
              ⏭ 跳过引导
            </button>
            <button onClick={() => { stopSpeak(); doneRef.current = true; onFinish() }}
              title="跳过剩余讨论时间，直接进入正式比赛"
              className="rounded-full border border-primary/60 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20 cursor-pointer">
              ⏭⏭ 直接开赛
            </button>
            <div className={`rounded-lg border px-4 py-1.5 font-display text-2xl font-bold tabular-nums ${cd.remain <= 180 ? 'border-red-500/60 text-red-400' : 'border-border text-primary'}`}>
              {fmt(cd.remain)}
            </div>
          </div>
        </div>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.length === 0 && <p className="text-sm text-muted-foreground">讨论即将开始……</p>}
          {msgs.map(m => (
            <div key={m.id} className={`flex ${m.isUser ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed ${m.isUser ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                <div className={`mb-0.5 text-[11px] ${m.isUser ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                  {m.from}
                  {/* 性格徽标：展示该队友的讨论性格（由战术倾向派生） */}
                  {!m.isUser && <span className="ml-1.5 rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">{styleOf(m.from).zh}</span>}
                  {m.src === 'llm' && <span className="ml-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] text-emerald-300">🌐 在线 AI</span>}
                </div>
                {m.en ?? m.text}
                {/* 中文对照默认隐藏，点页面顶部「中文字幕」按钮显示（语音始终英文） */}
                {showZh && m.en && <div className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] leading-relaxed opacity-70">{m.text}</div>}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-border p-3">
          <div className="flex gap-2">
            <input value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder={solo ? '记录你的思路与提纲要点…' : '和队友讨论：定义、论点、分工、POI…'}
              className="h-11 flex-1 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
            <MicButton value={input} onChange={setInput} lang="zh-CN" title="语音输入（识别文字实时填入）" />
            <button onClick={send} className="h-11 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
              {solo ? '记录' : '发送'}
            </button>
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="text-xs text-muted-foreground">本场辩题 Motion</div>
          <div className="mt-1 font-en-display text-sm font-semibold leading-relaxed">{motion}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="font-display text-sm font-bold text-primary">我方 Case 框架（队友整理）</div>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
            {myCase.args.map((a, i) => (
              <li key={i}><span className="text-foreground font-semibold">{a.zh}：</span>{a.claim}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="font-display text-sm font-bold text-primary">预判对方</div>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
            {oppCaseGuess.args.slice(0, 2).map((a, i) => (
              <li key={i}>对方可能主张：{a.claim}</li>
            ))}
          </ul>
        </div>
        <button onClick={() => { doneRef.current = true; onFinish() }}
          className="h-12 w-full rounded-lg bg-primary font-display font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
          准备完毕，进入比赛 →
        </button>
        <p className="text-center text-[11px] text-muted-foreground">倒计时结束将自动进入比赛</p>
      </aside>
    </div>
  )
}
