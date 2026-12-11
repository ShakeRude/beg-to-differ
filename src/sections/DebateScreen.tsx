import { useEffect, useMemo, useRef, useState } from 'react'
import { beep, fmt, useCountdown } from '../hooks/useCountdown'
import { answerPoi, generatePoi, generateSpeech, targetedPoi } from '../engine/debaters'
import { SpeechSession, chunkText, loadTtsEnabled, saveTtsEnabled, speak, speakChunks, queueChunks, polishTranscript, paceToRate, speechRecognitionAvailable, stopSpeak, getSpeechRate, setSpeechRate, volcReady, volcSpeakChunks, SPEECH_RATE_PRESETS, setTempRateBoost, setInterruptAfterCurrent, loadPoiAcceptRate, VOLC_NATURAL_WPM, VOLC_CHARS_PER_SEC, startSpeechRecording, recordTtsChunk, markRecordingMissed } from '../engine/speech'
import { TimerRing, SpeakerAvatar } from '../components/arena'
import { ZhToggle, ZhText, useShowZh } from '../components/Bilingual'
import { MicButton } from '../components/MicButton'
import { loadLlmConfig, llmReady, llmSpeech, llmContinue, llmPoiAnswer, llmPoiQuestion } from '../engine/llm'
import type { CaseFile, Debater, FormatDef, Level, SpeechRecord, SpeechSlot, VoiceStats } from '../engine/types'

interface Props {
  format: FormatDef
  motion: string
  level: Level
  debaters: Debater[]
  userSide: 'prop' | 'opp'
  propCase: CaseFile
  oppCase: CaseFile
  /** 对方是否会在用户发言的 POI 窗口内起立提问（默认关闭，由用户在赛前设置中自行勾选） */
  incomingPoi: boolean
  /** 观战学习模式：双方全 AI，盘问/准备全自动进行，用户只旁听 */
  spectate?: boolean
  onFinish: (records: SpeechRecord[], poiAskedByUser: number, userQuestions: string[]) => void
}

interface PoiOffer { from: string; question: string; atSec: number; voice?: import('../engine/types').VoiceSpec }

type SubPhase = 'ready' | 'speaking' | 'notes'

export default function DebateScreen({ format, motion, level, debaters, userSide, propCase, oppCase, incomingPoi, spectate, onFinish }: Props) {
  const slots = format.slots
  const [idx, setIdx] = useState(0)
  const [records, setRecords] = useState<SpeechRecord[]>([])
  const [sub, setSub] = useState<SubPhase>('ready')
  const [notes, setNotes] = useState('')
  const [poiAccepted, setPoiAccepted] = useState(0)
  const [poiAskedByUser, setPoiAskedByUser] = useState(0)
  const [activeOffer, setActiveOffer] = useState<PoiOffer | null>(null)
  const [offerAnswered, setOfferAnswered] = useState(false)
  const [askingPoi, setAskingPoi] = useState(false)
  const [poiInput, setPoiInput] = useState('')
  const [poiAnswer, setPoiAnswer] = useState('')
  const [poiSrc, setPoiSrc] = useState<'llm' | 'builtin'>('builtin')
  // 我方发起 POI 的新流程：对方按接受率决定接不接受——
  // 拒绝 → 显示拒绝提示、对方继续发言；接受 → 对方说完当前这一句后暂停作答，答完我从断点续讲
  const [poiPending, setPoiPending] = useState(false) // 对方已接受 POI：说话人暂停待答状态
  const poiPendingRef = useRef(false) // 同步镜像：打断回调在异步流程中触发，需读最新状态避免竞态
  const [poiDeclinedNote, setPoiDeclinedNote] = useState('') // 对方拒绝 POI 的提示（自动消失）
  const [lastPoiQuestion, setLastPoiQuestion] = useState('') // 最近一次我方 POI 的问题文本（应答面板展示）
  // POI 发起冷却：每次发起后 15 秒内不能再提（真实赛场：发言人须答完上一问才能再被质询）
  const [poiCooldown, setPoiCooldown] = useState(0) // 剩余冷却秒数
  const poiCooldownRef = useRef<number | null>(null)
  useEffect(() => () => { if (poiCooldownRef.current) window.clearInterval(poiCooldownRef.current) }, [])
  const poiCutRef = useRef(0) // POI 打断时「当前这一句」说完的全文位置（续讲断点）
  const revealedRef = useRef(0)
  // POI 20 秒硬限制：提问与应答各 20 秒，超时主席敲桌打断（还原真实规则）
  const [poiClock, setPoiClock] = useState<number | null>(null)
  const [poiCutNote, setPoiCutNote] = useState('')
  const [cxLog, setCxLog] = useState<Array<{ q: string; a: string; byUser: boolean }>>([])
  const [cxInput, setCxInput] = useState('')
  const [ttsOn, setTtsOn] = useState(loadTtsEnabled())
  const [speechRate, setSpeechRateState] = useState(getSpeechRate())
  const manualRateRef = useRef(false) // 用户手动选过语速后不再自动匹配
  // 动态语速：计时固定走、语速自适应剩余时间（默认 1.25，紧张加速/充裕放慢）；用户手动选档后退出自动控制
  const [dynRate, setDynRate] = useState(1.25)
  const [liveTranscript, setLiveTranscript] = useState('')
  const [userQuestions, setUserQuestions] = useState<string[]>([])
  const voiceRef = useRef<SpeechSession | null>(null)
  const voiceStatsRef = useRef<VoiceStats | null>(null)
  const voiceAvail = useMemo(() => speechRecognitionAvailable(), [])
  const showZh = useShowZh()

  const slot: SpeechSlot = slots[idx]
  const speaker = debaters.find(d => d.slotId === slot.id)
  const isUserTurn = !!speaker?.isUser
  const myCase = slot.side === 'prop' ? propCase : oppCase
  const theirCase = slot.side === 'prop' ? oppCase : propCase

  const cd = useCountdown(slot.durationSec)

  // AI 发言文本（每个 slot 生成一次）：在线 AI 启用时由大模型按赛制/辩位/战术/场上交锋实时生成，
  // 失败或无 Key 自动回退内置引擎；篇幅不足规定时长时依序追加实质延伸段落，保证 7 分钟就是 7 分钟
  const [aiSpeech, setAiSpeech] = useState<{ text: string; zhPoints: string[] } | null>(null)
  const [aiSrc, setAiSrc] = useState<'llm' | 'builtin'>('builtin') // 本场发言来源：在线 AI / 内置引擎
  const llmOn = useMemo(() => llmReady(), [])
  useEffect(() => {
    if (isUserTurn || slot.kind === 'crossexam' || slot.kind === 'prepbreak') { setAiSpeech(null); return }
    let cancelled = false
    const g = generateSpeech(slot, slot.side, myCase, theirCase, level, motion, format.id, speaker?.tactic ?? 'balanced', records)
    // 稿量按「固定设计语速」计算：默认平均 1.25 倍（用户手动选过语速则以手动档为准）。
    // 绝不继承 getSpeechRate() 的当前值——那是上一环节调速器留下的结果（紧张时可能已被推到 2 倍），
    // 用它算稿量会让下一环节按高倍速体量生成稿子、实际却从 1.25 倍播起 → 稿子偏长读不完。
    const sizeRate = manualRateRef.current ? getSpeechRate() : 1.25
    const effRate = Math.max(0.7, Math.min(2.2, paceToRate(speaker?.stats.pace ?? 70, speaker?.voice?.rateDelta ?? 0) * sizeRate))
    // 稿量基准按所用语音标定：豆包实测自然语速约 95 wpm（慢于浏览器 TTS 的 165），生成目标 = 说满时长 × 平均 1.25 倍速
    const cps = volcReady() ? VOLC_CHARS_PER_SEC : 13.3
    const need = Math.round(slot.durationSec * cps * effRate * 0.98)
    // 不用内置模板凑时长：稿子偏短就偏短，念完即结束环节（need 仅用于决定是否请大模型续写）
    const finalize = (raw: string, zh: string[]) => ({ text: raw.trim(), zhPoints: zh })
    const cfg = loadLlmConfig()
    if (cfg.enabled && cfg.apiKey.trim()) {
      const naturalWpm = volcReady() ? VOLC_NATURAL_WPM : 165
      const targetWords = Math.max(120, Math.round((slot.durationSec / 60) * naturalWpm * sizeRate))
      llmSpeech(cfg, {
        speakerName: speaker?.name ?? 'Debater', slot, side: slot.side, motion,
        formatName: format.name, level, tactic: speaker?.tactic ?? 'balanced',
        myCase, theirCase, records, targetWords,
      })
        .then(async res => {
          if (cancelled) return
          setAiSrc('llm')
          let text = res.text.trim()
          // 要点速览用 LLM 基于本次发言实际论点的中文摘要（不再是赛前 Case 模板的预制要点）
          const zh = res.zh.length ? res.zh : [...g.zhPoints]
          // 篇幅不足：优先请大模型续写同口吻的新内容，杜绝内置模板拼进 LLM 稿子（那正是套话反复出现的来源）；
          // 续写失败或仍不足时由 finalize 回退内置模板兜底
          if (text.length < need) {
            try {
              const moreWords = Math.max(80, Math.round((need - text.length) / 6))
              const cont = (await llmContinue(cfg, {
                speakerName: speaker?.name ?? 'Debater', slot, side: slot.side, motion,
                formatName: format.name, level, theirCase, spokenSoFar: text, moreWords,
              })).trim()
              if (!cancelled && cont) text = `${text}\n\n${cont}`
            } catch { /* 续写失败：finalize 内置模板兜底 */ }
          }
          if (!cancelled) setAiSpeech(finalize(text, zh))
        })
        .catch(() => { if (!cancelled) { setAiSrc('builtin'); setAiSpeech(finalize(g.text, [...g.zhPoints])) } })
    } else {
      setAiSpeech(finalize(g.text, [...g.zhPoints]))
    }
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])

  // 完整发言文本（基础稿 + 运行中追加的延伸续讲）
  const [fullText, setFullText] = useState('')
  const fullTextRef = useRef('')
  const ttsToken = useRef(0)          // 每次发起朗读 +1，作废旧的回调
  const boundaryActiveRef = useRef(false) // 浏览器支持词边界事件后，字幕改由语音驱动
  const finishingRef = useRef(false)  // 快进/收尾中，禁止续讲
  // 分句朗读：长文本一次性交给 TTS 会卡顿/重复，切成短句后整批排入语音队列（播客式连续语流）
  const chunksRef = useRef<string[]>([])
  const chunkBaseRef = useRef<number[]>([])
  // 朗读跟读高亮：按句切分全文，revealed 落在哪句就高亮哪句，并自动轻滚动跟随（免去手动找位置）
  const sentenceElsRef = useRef<Array<HTMLElement | null>>([])
  const sentenceHolderRef = useRef<HTMLParagraphElement | null>(null)
  const volcSyncedAtRef = useRef(0) // 最近一次真人语音播放进度回调时间戳：新鲜时时间兜底不得抢跑
  const lastVoicePosRef = useRef(0) // 最近一次语音同步的绝对字符位置（词边界/播放进度）：调速回切的句对齐基准
  const cdElapsedRef = useRef(0) // 计时镜像：动态语速控制器读取最新已用时间

  const [revealed, setRevealed] = useState(0)
  revealedRef.current = revealed // 每次渲染同步镜像，供 POI 打断回调读取最新呈现位置
  cdElapsedRef.current = cd.elapsed // 计时镜像：动态语速控制器读取最新已用时间
  poiPendingRef.current = poiPending // 同步镜像：setPoiPending 后下一次渲染即同步，回调不会读到过期值
  fullTextRef.current = fullText // 每次渲染同步镜像，供续讲回调读取最新全文
  const [reviewIdx, setReviewIdx] = useState<number | null>(null) // 单击已完成的环节，回头复看该轮发言全文
  // 真实计时：仿真选手的发言语音严格走满赛制规定时长（BP 7 分钟就是真实 7 分钟），
  // 但文字一次性完整呈现——你可以不等语音直接读完全文，用「快进 ⏩」跳过朗读，大幅节省时间

  // 跟读高亮：按句切分全文（记录每句起始字符位置），revealed 落在哪句就高亮哪句
  const speechSentences = useMemo(() => {
    const out: Array<{ text: string; start: number }> = []
    const re = /[^.!?\n]+[.!?]+["'”’)\]]*\s*|[^.!?]+$/g
    let m: RegExpExecArray | null
    while ((m = re.exec(fullText))) out.push({ text: m[0], start: m.index })
    return out
  }, [fullText])
  const currentSentence = useMemo(() => {
    let i = -1
    for (let k = 0; k < speechSentences.length; k++) {
      if (speechSentences[k].start < revealed) i = k
      else break
    }
    return i
  }, [speechSentences, revealed])
  useEffect(() => {
    const el = sentenceElsRef.current[currentSentence]
    if (!el) return
    const holder = sentenceHolderRef.current
    if (!holder) return
    // 仅在当前句未完整可见时滚动（block:nearest），已可见则不打扰；尊重用户手动滚动
    const elRect = el.getBoundingClientRect()
    const hRect = holder.getBoundingClientRect()
    const fullyVisible = elRect.top >= hRect.top && elRect.bottom <= hRect.bottom
    if (!fullyVisible) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [currentSentence])

  // 进入新 slot 时重置
  useEffect(() => {
    stopSpeak()
    voiceRef.current?.abort()
    voiceRef.current = null
    voiceStatsRef.current = null
    setLiveTranscript('')
    cd.reset(slot.durationSec)
    setSub(slot.kind === 'prepbreak' ? 'speaking' : 'ready')
    setRevealed(0)
    setFullText('')
    fullTextRef.current = ''
    setAiSpeech(null) // 作废上一环节的稿件：新稿生成期间（LLM 数秒）不得让自动开讲/朗读读到旧稿
    chunksRef.current = []
    chunkBaseRef.current = []
    ttsToken.current += 1
    boundaryActiveRef.current = false
    finishingRef.current = false
    setTempRateBoost(1) // POI 补时语速只在当前环节生效，换环节还原
    if (!manualRateRef.current) setDynRate(1.25) // 调速从 1.25 基准重新自适应，不继承上一环节被逼出的高倍速
    setPoiAccepted(0)
    setNotes('')
    setActiveOffer(null)
    setOfferAnswered(false)
    setAskingPoi(false)
    setPoiInput('')
    setPoiAnswer('')
    setPoiPending(false)
    poiPendingRef.current = false
    setPoiDeclinedNote('')
    setInterruptAfterCurrent(null)
    poiCutRef.current = 0
    setCxLog([])
    firedOffers.current = new Set()
    bellFlags.current = new Set()
    offersRef.current = incomingPoi ? makeOffers(slot, level, debaters) : []
    if (slot.kind === 'prepbreak') cd.start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])

  // 发言文本就绪后同步到 fullText（在线生成是异步的，可能在进入环节数秒后才到达）
  useEffect(() => {
    if (aiSpeech) { setFullText(aiSpeech.text); fullTextRef.current = aiSpeech.text }
  }, [aiSpeech])

  // AI 发言自动开始（随机起立延迟，模拟真人准备感）+ 逐字呈现
  useEffect(() => {
    if (aiSpeech && sub === 'ready') {
      const delay = 650 + Math.random() * 950
      const t = window.setTimeout(() => { cd.start(); setSub('speaking'); beep(660, 0.12, 1) }, delay)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiSpeech, sub])

  // AI 发言文字呈现：浏览器 TTS 由词边界事件驱动、真人语音由播放进度回调驱动（均与发音严格同步）；
  // 两者都不可用时，才按真实时间匀速兜底
  useEffect(() => {
    if (!aiSpeech || sub !== 'speaking') return
    if (ttsOn && boundaryActiveRef.current) return
    if (ttsOn && Date.now() - volcSyncedAtRef.current < 2000) return // 真人语音进度新鲜：时间估算会超前，禁止抢跑
    const total = fullText.length
    if (!total) return
    const target = Math.min(total, Math.floor(total * Math.min(1, cd.elapsed / (slot.durationSec * 0.92))))
    setRevealed(r => (target > r ? target : r))
  }, [aiSpeech, sub, cd.elapsed, slot.durationSec, fullText, ttsOn])

  // POI 提示音与时间到提示（统一按真实计时）
  const effElapsed = cd.elapsed
  const bellFlags = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (sub !== 'speaking') return
    if (slot.poi) {
      if (effElapsed >= slot.poi.startSec && !bellFlags.current.has('open')) { bellFlags.current.add('open'); beep(720, 0.1, 1) }
      if (effElapsed >= slot.poi.endSec && !bellFlags.current.has('close')) { bellFlags.current.add('close'); beep(720, 0.1, 1) }
    }
    if (cd.remain <= 0 && !bellFlags.current.has('end')) { bellFlags.current.add('end'); beep(520, 0.14, 2) }
  }, [effElapsed, cd.remain, sub, slot.poi])

  // AI 发言时间到自动收尾（倒计时归零后再停留 5 秒供读完结尾）
  useEffect(() => {
    if (aiSpeech && sub === 'speaking' && cd.remain <= 0) {
      const t = window.setTimeout(finishAi, 5000)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cd.remain, sub, aiSpeech])

  // 分块工具：把文本切成短句并记录每句在全文中的偏移（供字幕对齐）
  const appendChunks = (piece: string, full: string, fromPos: number) => {
    let from = fromPos
    for (const c of chunkText(piece)) {
      const at = full.indexOf(c, from)
      const base = at >= 0 ? at : from
      chunksRef.current.push(c)
      chunkBaseRef.current.push(base)
      from = base + c.length
    }
  }
  const rebuildChunks = (full: string, fromPos: number) => {
    chunksRef.current = []
    chunkBaseRef.current = []
    appendChunks(full.slice(fromPos), full, fromPos)
  }

  // 队列式朗读：全部短句一次性排入浏览器语音队列，句间无缝衔接（不再逐句重启，消除机械卡顿）；
  // onBoundary 驱动字幕逐字对齐；最后一句播完且时间未满 → 自动续讲
  const speakQueued = (chunks: string[], bases: number[], queue: boolean) => {
    if (!chunks.length) { extendRef.current(); return }
    const tk = ++ttsToken.current
    setRevealed(r => (bases[0] > r ? bases[0] : r)) // 句首立即对齐，杜绝字幕滞后
    const fire = queue ? queueChunks : speakChunks
    const fireBrowser = () => fire(chunks, bases, {
      pace: speaker?.stats.pace ?? 70,
      voice: speaker?.voice,
      onBoundary: pos => {
        if (ttsToken.current !== tk) return
        boundaryActiveRef.current = true
        lastVoicePosRef.current = pos
        setRevealed(r => (pos > r ? pos : r))
      },
      onEnd: () => { if (ttsToken.current === tk) extendRef.current() },
    })
    // 已配置豆包真人语音：优先走真人语音——播放进度回调精确同步字幕（真人语音无字词边界事件，
    // 时间线性估算会越跑越快对不上语音，必须按 audio.currentTime/duration 插值对齐）；
    // 首句合成失败（凭证错误/代理不可达）自动回退浏览器 TTS，比赛中不断线
    if (volcReady()) {
      volcSyncedAtRef.current = 0 // 新链启动：清掉旧进度时间戳，时间兜底让位给播放进度
      const started = volcSpeakChunks(chunks, bases, {
        voice: speaker?.voice,
        onProgress: pos => {
          if (ttsToken.current !== tk) return
          volcSyncedAtRef.current = Date.now()
          lastVoicePosRef.current = pos
          setRevealed(pos) // 直接对齐播放位置（允许回拉，修正时间估算的超前漂移）
        },
        onChunk: isSpectate ? b64 => recordTtsChunk(slot.id, b64) : undefined, // 观战录音：累积本句块 MP3
        onEnd: () => { if (ttsToken.current === tk) extendRef.current() },
        onFail: () => { if (ttsToken.current === tk) { if (isSpectate) markRecordingMissed(slot.id); fireBrowser() } },
      })
      if (started) return
    }
    fireBrowser()
  }

  // 用最新 state 包装的「朗读完毕」回调（避免闭包过期）：稿子念完即结束本环节——
  // 不再用内置模板凑时长（说满时长的任务由生成端按 1.25 倍语速的体量保证，念完就结束，画蛇添足的填充已移除）
  const extendRef = useRef<() => void>(() => {})
  extendRef.current = () => {
    if (finishingRef.current) return
    if (sub !== 'speaking' || isUserTurn || !aiSpeech) return
    finishAi()
  }

  // TTS：AI 发言朗读（口音/音高/语速随选手身份），环节结束即停
  useEffect(() => {
    if (aiSpeech && sub === 'speaking' && ttsOn) {
      rebuildChunks(aiSpeech.text, 0)
      setSpeechRateState(dynRate) // 动态语速同步到全局倍率（speakQueued 内部读 getSpeechRate）
      setSpeechRate(dynRate)
      if (isSpectate) startSpeechRecording(slot.id, slot.label) // 观战录音：本环节开始累积 MP3
      speakQueued(chunksRef.current, chunkBaseRef.current, false)
    }
    if (sub !== 'speaking') stopSpeak()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, aiSpeech, ttsOn])

  // 估算「实际朗读到」的绝对字符位置：词边界/播放进度同步优先（精确到词），
  // 都无（部分音色不触发词边界事件 / 取音频的网络间隙）时按时间线性估算并回退约 2 秒——宁重播半句、不切断半句
  const estimateSpokenPos = () => {
    if (boundaryActiveRef.current && lastVoicePosRef.current > 0) return lastVoicePosRef.current
    const effRate = Math.max(0.7, Math.min(2.2, paceToRate(speaker?.stats.pace ?? 70, speaker?.voice?.rateDelta ?? 0) * getSpeechRate()))
    const sched = fullTextRef.current.length * Math.min(1, cdElapsedRef.current / (slot.durationSec * 0.92))
    const cps = volcReady() ? VOLC_CHARS_PER_SEC : 13.3
    return Math.max(0, Math.round(sched - cps * effRate * 2))
  }
  // 回切到包含 pos 的句子的句首（句对齐：保证整句完整说完再进入下一句，绝不从句中切断）
  const sentenceStartAt = (pos: number) => {
    let cut = 0
    for (const s of speechSentences) { if (s.start <= pos) cut = s.start; else break }
    return cut
  }
  const lastRateRestartAtRef = useRef(0) // 上次调速重启时间：2.5 秒节流，避免频繁重播当前句

  // 动态语速控制器：计时固定走（与发言速度解耦），语速随剩余时间自适应——
  // 默认 1.25 倍起步（LLM 稿件普遍偏长，默认略快保证说满）；剩余时间紧张则按缺口加速（封顶 2 倍），
  // 时间充裕则放慢（下限 0.85）。用户手动选过语速后退出自动控制。POI/提问中不介入。
  useEffect(() => {
    if (!aiSpeech || sub !== 'speaking' || isUserTurn || !ttsOn) return
    if (manualRateRef.current || finishingRef.current) return
    if (poiPending || askingPoi || activeOffer) return // POI 应答/提问中不调速
    if (!chunksRef.current.length) return // 朗读尚未建立（等 TTS effect 先建块）
    if (cd.remain > slot.durationSec || cd.remain <= 0) return
    const total = fullText.length
    if (!total || revealedRef.current >= total) return
    // 需要达到的语速 = 剩余字符 ÷ 剩余时间 ÷ 基准字符率（按所用语音标定：豆包 8.4 / 浏览器 13.3 字符/秒）
    const cps = volcReady() ? VOLC_CHARS_PER_SEC : 13.3
    const needRate = (total - revealedRef.current) / Math.max(1, cd.remain - 3) / (cps * getSpeechRate())
    let target = 1.25 // 默认 1.25 倍：LLM 稿件偏长，默认略快保证说满
    if (needRate > 1.15) target = Math.min(2, needRate) // 时间紧张：按缺口加速（封顶 2 倍）
    else if (needRate < 1.0) target = Math.max(1.0, needRate) // 时间充裕：放慢（下限 1.0，不低于标准语速）
    if (Math.abs(target - dynRate) < 0.03) return // 已接近目标档，不动
    setDynRate(target)
    setSpeechRateState(target) // 🗣 按钮标签同步显示当前生效倍率
    setTempRateBoost(1) // 复位补时 boost，让新倍率干净生效
    // 换倍率时绝不从句子中间切断：回切到「正在朗读的句子」的句首，整句按新倍率说完再进入下一句；
    // 真人语音逐句合成实时读取新倍率、不打断当前句；浏览器 TTS 重启做 2.5 秒节流，避免频繁重播
    setSpeechRate(target)
    if (volcReady()) return // 真人语音：下一句合成时自然按新倍率，正在播的句子完整播完
    if (Date.now() - lastRateRestartAtRef.current < 2500) return // 节流：排队中的后续句子按新倍率生效
    lastRateRestartAtRef.current = Date.now()
    stopSpeak()
    rebuildChunks(fullText, sentenceStartAt(estimateSpokenPos()))
    speakQueued(chunksRef.current, chunkBaseRef.current, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cd.remain])

  // 卸载时停止一切语音
  useEffect(() => () => { stopSpeak(); voiceRef.current?.abort() }, [])

  const toggleTts = () => {
    const next = !ttsOn
    setTtsOn(next)
    saveTtsEnabled(next)
    if (!next) stopSpeak()
  }

  // 语速选择：慢速 ×0.85 / 标准 ×1.0 / 较快 ×1.25 / 快速 ×1.5 / 超快速 ×2.0 循环；手动选择后不再自动匹配
  const cycleRate = () => {
    const i = SPEECH_RATE_PRESETS.findIndex(p => Math.abs(p - speechRate) < 0.01)
    const next = SPEECH_RATE_PRESETS[(i + 1) % SPEECH_RATE_PRESETS.length]
    manualRateRef.current = true
    setDynRate(next)
    setSpeechRateState(next)
    setSpeechRate(next)
    // 语速即时生效：若正在朗读，从当前句的句首按新倍率重说（句对齐，绝不半句跳句）；
    // 真人语音不打断，下一句合成自然按新倍率
    if (aiSpeech && sub === 'speaking' && ttsOn && revealedRef.current < fullTextRef.current.length && !volcReady()) {
      stopSpeak()
      rebuildChunks(fullTextRef.current, sentenceStartAt(estimateSpokenPos()))
      speakQueued(chunksRef.current, chunkBaseRef.current, false)
    }
  }
  const rateLabel = Math.abs(dynRate - 1) < 0.01 ? '语速：标准'
    : Math.abs(dynRate - 1.25) < 0.01 ? '语速：×1.25 默认'
    : Math.abs(dynRate - 1.5) < 0.01 ? '语速：快速 ×1.5'
    : Math.abs(dynRate - 2) < 0.01 ? '语速：超快速 ×2.0'
    : dynRate < 1 ? `语速：慢速 ×${dynRate.toFixed(2)}` : `语速：快速 ×${dynRate.toFixed(2)}`

  // 对方 AI 在用户发言时提出 POI
  const firedOffers = useRef<Set<number>>(new Set())
  const offersRef = useRef<PoiOffer[]>([])
  useEffect(() => {
    if (!isUserTurn || sub !== 'speaking' || activeOffer) return
    offersRef.current.forEach((o, i) => {
      if (cd.elapsed >= o.atSec && !firedOffers.current.has(i)) {
        firedOffers.current.add(i)
        // 优先针对用户真实发言提问（实时转写中的话 / 上一轮发言），体现“对方在认真听”
        const q = targetedPoi(records, liveTranscript) ?? generatePoi(myCase, level)
        setActiveOffer({ ...o, question: q })
        setOfferAnswered(false)
        beep(980, 0.12, 1)
        if (ttsOn) speak(`Point of information! ${q}`, { pace: 78, voice: o.voice })
      }
    })
  }, [cd.elapsed, isUserTurn, sub, activeOffer, ttsOn])

  // POI 20 秒硬限制倒计时：提问（askingPoi）或应答（offerAnswered / poiPending 我方 POI 应答）进行中启动
  useEffect(() => {
    if (!askingPoi && !offerAnswered && !poiPending) { setPoiClock(null); return }
    setPoiClock(20)
    const t = window.setInterval(() => {
      setPoiClock(c => {
        if (c === null) return c
        if (c <= 1) {
          window.clearInterval(t)
          beep(520, 0.14, 2)
          if (askingPoi) {
            setAskingPoi(false)
            setPoiInput('')
            setPoiCutNote('⏱ 主席敲桌：POI 超过 20 秒，提问被打断！真实赛场上会被直接叫停——下次压缩成一句话。')
          } else if (poiPending) {
            // 我方 POI 应答超时：视为已回应，直接从断点续讲
            poiPendingRef.current = false
            setInterruptAfterCurrent(null)
            setPoiAccepted(c2 => c2 + 1)
            setPoiPending(false)
            setPoiAnswer('')
            resumeAfterPoi()
          } else {
            setPoiAccepted(c2 => c2 + 1)
            setActiveOffer(null)
            setOfferAnswered(false)
            setPoiCutNote('⏱ 主席敲桌：POI 应答已达 20 秒上限，必须回到你的主线论证。')
          }
          window.setTimeout(() => setPoiCutNote(''), 7000)
          return null
        }
        return c - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [askingPoi, offerAnswered, poiPending])

  // prepbreak 结束自动推进
  useEffect(() => {
    if (slot.kind === 'prepbreak' && cd.remain <= 0) next(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cd.remain, slot.kind])

  function finishAi() {
    finishingRef.current = true
    ttsToken.current += 1
    cd.pause()
    stopSpeak()
    const rec: SpeechRecord = {
      slotId: slot.id, speaker: speaker!, text: fullText, zhPoints: aiSpeech?.zhPoints ?? [],
      usedSec: slot.durationSec, poiOffered: 0, poiAccepted: 0, isUser: false,
    }
    next(rec)
  }

  function startUserSpeech() {
    cd.start()
    setSub('speaking')
    beep(660, 0.12, 1)
    // 语音发言分析：开始识别（不支持时静默降级为手动记录）
    if (voiceAvail) {
      const s = new SpeechSession()
      s.onInterim = t => setLiveTranscript(t)
      if (s.start()) voiceRef.current = s
    }
  }

  function finishUserSpeech() {
    cd.pause()
    setActiveOffer(null)
    stopSpeak()
    // 停止语音识别并计算语速分析
    if (voiceRef.current) {
      const vs = voiceRef.current.stop()
      voiceRef.current = null
      if (vs && vs.words > 0) {
        voiceStatsRef.current = vs
        // 识别稿自动润色（剔除填充词/口误、修正语法）后填入要点，裁判据此评估内容分
        setNotes(prev => prev.trim() ? prev : polishTranscript(vs.transcript))
        // 语速自动匹配：你测过语速后，所有仿真选手的语速自动向你靠拢（手动选择过则以手动为准）
        if (!manualRateRef.current && vs.wpm >= 60) {
          const matched = Math.max(0.8, Math.min(1.25, Math.round((vs.wpm / 130) * 100) / 100))
          setSpeechRateState(matched)
          setSpeechRate(matched)
        }
      }
    }
    setSub('notes')
  }

  function submitNotes() {
    const rec: SpeechRecord = {
      slotId: slot.id, speaker: speaker!, text: notes, zhPoints: [],
      usedSec: Math.min(cd.elapsed, slot.durationSec * 1.3), poiOffered: 0, poiAccepted,
      userNotes: notes, voiceStats: voiceStatsRef.current ?? undefined, isUser: true,
    }
    voiceStatsRef.current = null
    next(rec)
  }

  function next(rec: SpeechRecord | null) {
    const all = rec ? [...records, rec] : records
    setRecords(all)
    if (idx >= slots.length - 1) onFinish(all, poiAskedByUser, userQuestions)
    else setIdx(idx + 1)
  }

  /**
   * 环节自由跳转：点左侧发言顺序任意一项即跳到该环节。
   * 后退 = 该环节及之后的记录全部作废、从该环节重新开始；前进 = 直接跳过中间的环节。
   */
  function jumpTo(i: number) {
    if (i === idx || i < 0 || i >= slots.length) return
    stopSpeak()
    voiceRef.current?.abort()
    voiceRef.current = null
    voiceStatsRef.current = null
    setReviewIdx(null)
    const keepIds = new Set(slots.slice(0, i).map(s => s.id))
    setRecords(prev => prev.filter(r => keepIds.has(r.slotId)))
    setIdx(i)
  }

  /* ---- 交叉质询（WSDA） ---- */
  const isSpectate = !!spectate
  // 观战模式：盘问双方都是 AI——自动问答、自动推进，用户只旁听
  const cxAuto = isSpectate && slot.kind === 'crossexam'
  const cxByUser = slot.kind === 'crossexam' && slot.side === userSide && !isSpectate // 用户所在方提问

  // 观战·盘问自动开题：进入环节后稍作停顿自动开始计时
  useEffect(() => {
    if (cxAuto && sub === 'ready') {
      const t = window.setTimeout(() => { cd.start(); setSub('speaking'); beep(660, 0.12, 1) }, 1200)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cxAuto, sub])

  // 观战·盘问自动进行：提问方 AI 用 LLM 基于场上真实交锋现场拟题（失败回退内置题库），
  // 应答方 LLM 作答并 TTS 朗读——问 → 答（朗读）→ 记录 → 下一轮，问答不重叠；
  // 满 CX_ROUNDS 轮后停顿片刻自动进入下一环节
  const CX_ROUNDS = 3
  useEffect(() => {
    if (!cxAuto || sub !== 'speaking') return
    if (cxLog.length >= CX_ROUNDS) {
      const t = window.setTimeout(() => next(null), 2500)
      return () => window.clearTimeout(t)
    }
    let cancelled = false
    const askingCase = slot.side === 'prop' ? propCase : oppCase
    const defendingCase = slot.side === 'prop' ? oppCase : propCase
    const asker = debaters.find(d => d.side === slot.side && !d.isUser)
    const defender = debaters.find(d => d.side !== slot.side && !d.isUser)
    const ask = (q: string) => {
      if (cancelled) return
      if (!ttsOn) {
        // 无 TTS：问答直接记录，下一轮稍后
        void answerThen(q)
        return
      }
      speak(q, { pace: asker?.stats.pace, voice: asker?.voice, onEnd: () => answerThen(q) })
    }
    const answerThen = async (q: string) => {
      const cfg = loadLlmConfig()
      let a: string
      if (cfg.enabled && cfg.apiKey.trim()) {
        try { a = await llmPoiAnswer(cfg, q, defendingCase, level, motion, defender?.name ?? 'Debater') }
        catch { a = answerPoi(q, defendingCase, level) }
      } else {
        a = answerPoi(q, defendingCase, level)
      }
      if (cancelled) return
      // 无 TTS：AI 应答直接记录，effect 凭 cxLog 变化自动排下一轮
      if (!ttsOn) {
        setCxLog(prev => [...prev, { q, a, byUser: false }])
        return
      }
      // TTS：朗读 AI 应答，播完才记录并进入下一轮（提问方等回答方答完再提下一个问题）
      speak(a, { pace: defender?.stats.pace, voice: defender?.voice, onEnd: () => { if (!cancelled) setCxLog(prev => [...prev, { q, a, byUser: false }]) } })
    }
    const t = window.setTimeout(() => {
      const cfg = loadLlmConfig()
      const askLlm = async () => {
      let q: string
      if (cfg.enabled && cfg.apiKey.trim()) {
        try { q = await llmPoiQuestion(cfg, { motion, askingSide: slot.side, myCase: askingCase, theirCase: defendingCase, level, records }) ?? targetedPoi(records) ?? generatePoi(askingCase, level) }
        catch { q = targetedPoi(records) ?? generatePoi(askingCase, level) }
      } else {
        q = targetedPoi(records) ?? generatePoi(askingCase, level)
      }
      if (cancelled) return
      ask(q)
    }
    void askLlm()
    }, cxLog.length === 0 ? 1500 : 2500)
    return () => { cancelled = true; window.clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cxAuto, sub, cxLog.length])

  // 观战·强制准备自动快进：双方准备环节不停留，3 秒后直接进入下一环节
  useEffect(() => {
    if (isSpectate && slot.kind === 'prepbreak') {
      const t = window.setTimeout(() => next(null), 3000)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpectate, slot.kind])
  const cxQuestions = useMemo(() => {
    if (slot.kind !== 'crossexam') return []
    return [0, 1, 2].map(() => generatePoi(slot.side === 'prop' ? propCase : oppCase, level))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])
  const [cxAiQ, setCxAiQ] = useState('')
  useEffect(() => {
    if (slot.kind === 'crossexam' && !cxByUser && cxLog.length < 2) {
      let cancelled = false
      const t = window.setTimeout(() => {
        const cfg = loadLlmConfig()
        const askLlm = async () => {
          const askingCase = slot.side === 'prop' ? propCase : oppCase
          const defendingCase = slot.side === 'prop' ? oppCase : propCase
          let q: string
          if (cfg.enabled && cfg.apiKey.trim()) {
            try { q = await llmPoiQuestion(cfg, { motion, askingSide: slot.side, myCase: askingCase, theirCase: defendingCase, level, records }) ?? targetedPoi(records) ?? generatePoi(askingCase, level) }
            catch { q = targetedPoi(records) ?? generatePoi(askingCase, level) }
          } else {
            q = targetedPoi(records) ?? generatePoi(askingCase, level)
          }
          if (!cancelled) setCxAiQ(q)
        }
        void askLlm()
      }, 1200 + cxLog.length * 800)
      return () => { cancelled = true; window.clearTimeout(t) }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, cxLog.length])

  async function userAsk(q: string) {
    if (!q.trim()) return
    const targetCase = slot.side === 'prop' ? propCase : oppCase
    const cfg = loadLlmConfig()
    let a: string
    if (cfg.enabled && cfg.apiKey.trim()) {
      try { a = await llmPoiAnswer(cfg, q, targetCase, level, motion, debaters.find(d => d.side !== slot.side)?.name ?? 'Debater') }
      catch { a = answerPoi(q, targetCase, level) }
    } else {
      a = answerPoi(q, targetCase, level)
    }
    setCxLog(prev => [...prev, { q, a, byUser: true }])
    setUserQuestions(prev => [...prev, q])
    setCxInput('')
    // AI 应答朗读（之前只显示文字没合成语音）
    if (ttsOn) {
      const defender = debaters.find(d => d.side !== slot.side && !d.isUser)
      speak(a, { pace: defender?.stats.pace, voice: defender?.voice })
    }
  }

  const poiWindowOpen = !!slot.poi && effElapsed >= slot.poi.startSec && effElapsed <= slot.poi.endSec
  const canUserPoi = !isSpectate && !isUserTurn && !!slot.poi && slot.side !== userSide && sub === 'speaking' && poiWindowOpen && format.id !== 'wsda' && poiCooldown <= 0

  const userSlotIdxs = slots.map((s, i) => ({ s, i })).filter(x => debaters.find(d => d.slotId === x.s.id)?.isUser)

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 lg:grid-cols-[260px_1fr]">
      {/* 发言顺序 */}
      <aside className="order-2 lg:order-1">
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="px-1 pb-2 font-display text-sm font-bold text-primary">发言顺序</div>
          <ol className="space-y-1">
            {slots.map((s, i) => {
              const d = debaters.find(dd => dd.slotId === s.id)
              const state = i < idx ? 'done' : i === idx ? 'now' : 'todo'
              const rec = records.find(r => r.slotId === s.id)
              const reviewable = state === 'done' && !!rec
              return (
                <li key={s.id}
                  onClick={() => jumpTo(i)}
                  title={state === 'done' ? '单击跳回该环节重新开始（后续环节作废重来）' : state === 'todo' ? '单击直接跳到该环节（跳过中间环节）' : '当前环节'}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs cursor-pointer ${state === 'now' ? 'bg-primary/15 text-primary font-semibold' : state === 'done' ? 'text-muted-foreground hover:bg-secondary' : 'text-foreground/80 hover:bg-secondary/60'}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${state === 'done' ? 'bg-emerald-500/20 text-emerald-300' : state === 'now' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {state === 'done' ? '✓' : i + 1}
                  </span>
                  <span className="flex-1 truncate">{s.label}{d?.isUser ? '（你）' : ''}</span>
                  {reviewable && (
                    <button onClick={e => { e.stopPropagation(); setReviewIdx(i) }} title="复看本轮发言全文"
                      className="shrink-0 rounded border border-border px-1 py-0.5 text-[10px] text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">👁</button>
                  )}
                  <span className="tabular-nums text-muted-foreground">{Math.round(s.durationSec / 60)}min</span>
                </li>
              )
            })}
          </ol>
          <p className="mt-2 border-t border-border px-1 pt-2 text-[11px] leading-relaxed text-muted-foreground">
            单击任意环节即可跳转：后退重新开始该环节，前进直接跳过。👁 复看已完成发言。
          </p>
          {userSlotIdxs.length > 0 && (
            <p className="mt-2 border-t border-border px-1 pt-2 text-[11px] leading-relaxed text-muted-foreground">
              你的辩位：{userSlotIdxs.map(x => x.s.label).join('、')}
            </p>
          )}
        </div>
      </aside>

      {/* 主舞台 */}
      <div className="order-1 lg:order-2">
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>第 {idx + 1} / {slots.length} 环节 · {slot.kind === 'crossexam' ? '交叉盘问' : slot.kind === 'prepbreak' ? '强制准备' : '发言'}</span>
                <button onClick={toggleTts} title="仿真选手发言朗读开关"
                  className={`rounded-full border px-2 py-0.5 text-[11px] cursor-pointer ${ttsOn ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
                  {ttsOn ? '🔊 语音开' : '🔇 语音关'}
                </button>
                <button onClick={cycleRate} title={manualRateRef.current ? '所有仿真选手的语速倍率（点击循环切换：手动档）' : 'AI 发言语速自动适配剩余时间（默认 ×1.25，紧张加速/充裕放慢）；点击后切换为手动档'}
                  className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">
                  🗣 {rateLabel}{!manualRateRef.current && ' 自动'}
                </button>
                <ZhToggle compact />
                {aiSpeech && (
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${aiSrc === 'llm' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                    {aiSrc === 'llm' ? '🌐 在线 AI 生成' : '📦 内置引擎'}
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-3">
                {speaker && <SpeakerAvatar name={speaker.name} speaking={sub === 'speaking' && slot.kind !== 'prepbreak'} size={46} />}
                <div>
                  <h2 className="font-display text-xl font-bold">{slot.label}
                    {speaker && <span className="ml-2 text-sm font-normal text-muted-foreground">{speaker.name}{speaker.isUser ? '（你）' : ''} · {slot.roleEn}</span>}
                  </h2>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">职责：{slot.duty}</p>
                </div>
              </div>
            </div>
            <TimerRing
              remain={cd.remain}
              total={slot.durationSec}
              size={150}
              label={slot.poi ? (poiWindowOpen ? 'POI 开放中' : (effElapsed < slot.poi.startSec ? '保护时间' : 'POI 已关闭')) : '计时中'}
            />
          </div>

          {slot.poi && (
            <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>POI 窗口 {fmt(slot.poi.startSec)} – {fmt(slot.poi.endSec)}</span>
              <span className={`rounded-full px-2 py-0.5 ${poiWindowOpen ? 'bg-emerald-500/15 text-emerald-300' : 'bg-muted text-muted-foreground'}`}>
                {poiWindowOpen ? '可以提问' : (effElapsed < slot.poi.startSec ? '保护时间' : '已关闭')}
              </span>
            </div>
          )}

          <div className="mt-4 border-t border-border pt-4">
            {/* 强制准备 */}
            {slot.kind === 'prepbreak' && (
              <div className="text-center">
                <p className="text-sm text-muted-foreground">双方准备下一环节。整理你的反驳思路。</p>
                <button onClick={() => next(null)} className="mt-4 h-11 rounded-md bg-primary px-6 text-sm font-bold text-primary-foreground hover:brightness-110 cursor-pointer">准备完毕，继续 →</button>
              </div>
            )}

            {/* 交叉盘问 */}
            {slot.kind === 'crossexam' && (
              <div>
                {sub === 'ready' && (cxAuto
                  ? <p className="animate-pulse text-sm text-muted-foreground">🎙 双方辩手就位，盘问即将开始……</p>
                  : (
                  <button onClick={() => { cd.start(); setSub('speaking'); beep(660, 0.12, 1) }}
                    className="h-11 rounded-md bg-primary px-6 text-sm font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
                    开始盘问（1 分钟）→
                  </button>
                  )
                )}
                {sub === 'speaking' && (
                  <div className="space-y-3">
                    {cxAuto ? (
                      <p className="text-sm text-muted-foreground">
                        ⚔️ {slot.side === 'prop' ? '正方' : '反方'} AI 正在盘问对方，问答自动进行中（{Math.min(cxLog.length, CX_ROUNDS)} / {CX_ROUNDS} 轮）……
                      </p>
                    ) : cxByUser ? (
                      <>
                        <p className="text-sm text-muted-foreground">轮到你方提问。选择一个预设问题，或自己输入：</p>
                        <div className="grid gap-2">
                          {cxQuestions.map((q, i) => (
                            <button key={i} onClick={() => userAsk(q)}
                              className="rounded-md border border-border bg-background p-2.5 text-left text-xs leading-relaxed hover:border-primary/60 cursor-pointer">{q}</button>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input value={cxInput} onChange={e => setCxInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && userAsk(cxInput)}
                            placeholder="自己提一个问题…" className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
                          <MicButton value={cxInput} onChange={setCxInput} title="语音输入问题（英文识别）" />
                          <button onClick={() => userAsk(cxInput)} className="h-10 rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground cursor-pointer">提问</button>
                        </div>
                      </>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground">对方正在盘问你方，请口头作答后点击“已作答”：</p>
                        {cxAiQ && (
                          <div className="mt-2 rounded-md border border-primary/40 bg-primary/5 p-3">
                            <div className="text-[11px] text-muted-foreground">对方提问</div>
                            <p className="mt-1 font-en-display text-sm leading-relaxed">{cxAiQ}</p>
                            <ZhText en={cxAiQ} className="mt-1" />
                            <button onClick={() => { setCxLog(prev => [...prev, { q: cxAiQ, a: '（你方现场作答）', byUser: false }]); setCxAiQ('') }}
                              className="mt-2 h-9 rounded-md bg-primary px-4 text-xs font-bold text-primary-foreground cursor-pointer">已作答 ✓</button>
                          </div>
                        )}
                      </div>
                    )}
                    {cxLog.map((c, i) => (
                      <div key={i} className="rounded-md bg-secondary/60 p-2.5 text-xs leading-relaxed">
                        <p><span className="text-primary font-semibold">Q：</span>{c.q}</p>
                        <p className="mt-1"><span className="text-emerald-300 font-semibold">A：</span>{c.a}</p>
                      </div>
                    ))}
                    {!cxAuto && (
                      <button onClick={() => next(null)} className="h-10 rounded-md border border-border bg-card px-5 text-sm hover:border-primary/60 cursor-pointer">结束盘问 →</button>
                    )}
                    {cxAuto && cxLog.length >= CX_ROUNDS && (
                      <p className="text-xs text-muted-foreground">盘问结束，即将进入下一环节……</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* AI 发言 */}
            {!aiSpeech && !isUserTurn && slot.kind !== 'crossexam' && slot.kind !== 'prepbreak' && (
              <p className="animate-pulse text-sm text-muted-foreground">
                🎤 {speaker?.name} 起立，整理笔记{llmOn ? '，正在联网生成发言（在线 AI 实时写作，通常几秒）…' : '，走向发言台……'}
              </p>
            )}
            {aiSpeech && (
              <div>
                {sub === 'ready' && (
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <p className="animate-pulse text-sm text-muted-foreground">🎤 {speaker?.name} 起立，整理笔记，走向发言台……</p>
                    {idx < slots.length - 1 && (
                      <button onClick={() => jumpTo(idx + 1)} className="rounded-md border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">跳过本环节 ⏭</button>
                    )}
                  </div>
                )}
                <div className="rounded-lg bg-background/60 p-4">
                  <p ref={sentenceHolderRef} className="max-h-[46vh] whitespace-pre-wrap overflow-y-auto pr-2 font-en-display text-[15px] leading-relaxed text-foreground/90">
                    {sub === 'speaking' && speechSentences.length ? speechSentences.map((s, i) => (
                      <span key={i} ref={el => { sentenceElsRef.current[i] = el }}
                        className={`transition-colors duration-300 ${i === currentSentence ? 'rounded-md bg-primary/20 text-foreground font-semibold shadow-sm' : ''}`}>
                        {s.text}
                      </span>
                    )) : (
                      <span className={sub === 'speaking' ? 'transition-colors' : ''}>{fullText}</span>
                    )}
                  </p>
                </div>
                {showZh && aiSpeech.zhPoints.length > 0 && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3">
                    <div className="text-[11px] font-semibold text-muted-foreground">要点速览（中文）</div>
                    <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-muted-foreground">
                      {aiSpeech.zhPoints.map((p, i) => <li key={i}>{p}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {canUserPoi && !askingPoi && !poiAnswer && !poiPending && (
                    <button onClick={() => setAskingPoi(true)} className="h-10 rounded-md border border-primary/60 bg-primary/10 px-4 text-sm font-semibold text-primary hover:bg-primary/20 cursor-pointer">🙋 提出 POI</button>
                  )}
                  {slot.poi && slot.side !== userSide && format.id !== 'wsda' && !canUserPoi && poiCooldown > 0 && sub === 'speaking' && (
                    <span className="h-10 self-center rounded-md border border-border bg-card px-4 text-sm text-muted-foreground tabular-nums" title="POI 冷却中：刚发起过，须间隔 15 秒">⏳ POI 冷却 {poiCooldown}s</span>
                  )}
                  {sub === 'speaking' && (
                    <button onClick={finishAi} className="h-10 rounded-md border border-border bg-card px-4 text-sm hover:border-primary/60 cursor-pointer">快进 ⏩</button>
                  )}
                </div>
                {askingPoi && (
                  <div className="mt-3 rounded-md border border-primary/40 bg-primary/5 p-3">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>POI 须在 20 秒内说完，简短尖锐</span>
                      {poiClock !== null && (
                        <span className={`rounded-full px-2 py-0.5 font-display font-bold tabular-nums ${poiClock <= 5 ? 'bg-red-500/20 text-red-300 animate-pulse' : 'bg-amber-400/15 text-amber-300'}`}>⏱ {poiClock}s</span>
                      )}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input value={poiInput} onChange={e => setPoiInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && submitPoi()}
                        placeholder="例如：你怎么证明这个机制真的会发生？" className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
                      <MicButton value={poiInput} onChange={setPoiInput} title="语音输入 POI（英文识别）" />
                      <button onClick={submitPoi} className="h-10 rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground cursor-pointer">提出</button>
                      <button onClick={() => setAskingPoi(false)} className="h-10 rounded-md border border-border px-3 text-sm cursor-pointer">取消</button>
                    </div>
                  </div>
                )}
                {poiCutNote && !askingPoi && (
                  <div className="mt-3 rounded-md border border-red-400/50 bg-red-400/10 p-2.5 text-xs text-red-300">{poiCutNote}</div>
                )}
                {poiAnswer && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3 text-sm leading-relaxed">
                    <span className="text-[11px] text-muted-foreground mb-1 flex items-center gap-2">
                      发言人回应你的 POI
                      {poiSrc === 'llm' && <span className="rounded bg-emerald-500/15 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] text-emerald-300">🌐 在线 AI 生成</span>}
                      {poiPending && poiClock !== null && (
                        <span className={`rounded-full px-2 py-0.5 font-display text-[11px] font-bold tabular-nums ${poiClock <= 5 ? 'bg-red-500/20 text-red-300 animate-pulse' : 'bg-amber-400/15 text-amber-300'}`}>⏱ {poiClock}s</span>
                      )}
                    </span>
                    {poiPending && lastPoiQuestion && (
                      <p className="font-en-display text-xs italic text-muted-foreground">你的提问：“{lastPoiQuestion}”</p>
                    )}
                    {poiAnswer}
                    <ZhText en={poiAnswer} className="mt-1.5 border-t border-border/60 pt-1.5" />
                    {poiPending && (
                      <button onClick={confirmPoiAnswered}
                        className="mt-2 h-9 rounded-md bg-emerald-600 px-4 text-xs font-bold text-white cursor-pointer">我已口头回应 ✓ 继续发言</button>
                    )}
                  </div>
                )}
                {poiDeclinedNote && (
                  <div className="mt-3 rounded-md border border-sky-400/40 bg-sky-400/10 p-2.5 text-xs text-sky-200">{poiDeclinedNote}</div>
                )}
              </div>
            )}

            {/* 用户发言 */}
            {isUserTurn && slot.kind !== 'crossexam' && (
              <div>
                {sub === 'ready' && (
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">轮到你发言：{slot.duty}</p>
                    <button onClick={startUserSpeech}
                      className="mt-4 h-12 rounded-lg bg-primary px-10 font-display text-base font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
                      开始发言，启动倒计时 ⏱
                    </button>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {voiceAvail ? '🎙 语音分析已就绪：发言将自动转写并统计语速 / 填充词 / 停顿' : '🎙 当前浏览器不支持语音识别，发言后请手动记录要点'}
                    </p>
                  </div>
                )}
                {sub === 'speaking' && (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm leading-relaxed">
                      正在发言中…… 开口说出来，把论点按“观点 → 解释 → 例子 → 回扣辩题”讲完整。
                      {slot.poi && incomingPoi && <span className="mt-1 block text-xs text-muted-foreground">对方可能在 {fmt(slot.poi.startSec)}–{fmt(slot.poi.endSec)} 之间向你提出 POI，注意接受 1-2 个。</span>}
                      {slot.poi && !incomingPoi && <span className="mt-1 block text-xs text-muted-foreground">本场对方不会起立 POI（可在赛前设置中开启）。你的 POI 窗口：{fmt(slot.poi.startSec)}–{fmt(slot.poi.endSec)}。</span>}
                    </div>
                    {voiceRef.current && (
                      <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
                          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span></span>
                          语音记录中 · 实时转写
                        </div>
                        <p className="mt-1.5 max-h-24 overflow-y-auto font-en-display text-xs leading-relaxed text-foreground/80">
                          {liveTranscript || '（开口说话后这里会实时显示识别文字）'}
                        </p>
                      </div>
                    )}
                    {activeOffer && (
                      <div className="rounded-lg border border-amber-400/60 bg-amber-400/10 p-3">
                        <div className="text-[11px] font-semibold text-amber-300">{activeOffer.from} 起立：“Point of Information!”</div>
                        {!offerAnswered ? (
                          <div className="mt-2 flex gap-2">
                            <button onClick={() => setOfferAnswered(true)} className="h-9 rounded-md bg-primary px-4 text-xs font-bold text-primary-foreground cursor-pointer">接受（请讲）</button>
                            <button onClick={() => setActiveOffer(null)} className="h-9 rounded-md border border-border px-4 text-xs cursor-pointer">拒绝（摆手）</button>
                          </div>
                        ) : (
                          <div className="mt-2">
                            <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-amber-300/80">请口头作答（上限 20 秒，主席会掐表）</span>
                              {poiClock !== null && (
                                <span className={`rounded-full px-2 py-0.5 font-display text-[11px] font-bold tabular-nums ${poiClock <= 5 ? 'bg-red-500/20 text-red-300 animate-pulse' : 'bg-amber-400/15 text-amber-300'}`}>⏱ {poiClock}s</span>
                              )}
                            </div>
                            <p className="mt-1 font-en-display text-sm leading-relaxed">{activeOffer.question}</p>
                            <button onClick={() => { setPoiAccepted(c => c + 1); setActiveOffer(null); setOfferAnswered(false) }}
                              className="mt-2 h-9 rounded-md bg-emerald-600 px-4 text-xs font-bold text-white cursor-pointer">我已口头回应 ✓</button>
                          </div>
                        )}
                      </div>
                    )}
                    {poiCutNote && (
                      <div className="rounded-md border border-red-400/50 bg-red-400/10 p-2.5 text-xs text-red-300">{poiCutNote}</div>
                    )}
                    <button onClick={finishUserSpeech} className="h-11 w-full rounded-lg bg-red-500/90 font-display font-bold text-white hover:bg-red-500 cursor-pointer">
                      结束发言（用时 {fmt(cd.elapsed)}）
                    </button>
                  </div>
                )}
                {sub === 'notes' && (
                  <div className="rounded-lg border border-border bg-background/60 p-4">
                    <div className="font-display text-sm font-bold text-primary">记录你的发言要点</div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {voiceStatsRef.current
                        ? '✨ 以上文稿由你的语音实时转写并自动润色（剔除口误、修正语法），可直接编辑；裁判将依据这份文稿打分与赛后复盘。'
                        : '裁判将据此评估你的内容分。写 1-3 句：你讲了哪些论点？怎么回应对方的？做了什么比较？（中英文均可）'}
                    </p>
                    {voiceStatsRef.current && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${voiceStatsRef.current.wpm >= 105 && voiceStatsRef.current.wpm <= 155 ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/50 bg-amber-400/10 text-amber-300'}`}>
                          语速 {voiceStatsRef.current.wpm} WPM（理想 105-155）
                        </span>
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${voiceStatsRef.current.fillers <= 4 ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/50 bg-amber-400/10 text-amber-300'}`}>
                          填充词 {voiceStatsRef.current.fillers} 次
                        </span>
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${voiceStatsRef.current.pauses < 4 ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/50 bg-amber-400/10 text-amber-300'}`}>
                          长停顿 {voiceStatsRef.current.pauses} 次
                        </span>
                        <span className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">
                          识别 {voiceStatsRef.current.words} 词
                        </span>
                      </div>
                    )}
                    <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4}
                      placeholder="例如：我提出了两个论点：第一……因为……这意味着……；我回应了对方关于……的说法，指出他们没有证明……"
                      className="mt-3 w-full rounded-md border border-input bg-background p-3 text-sm leading-relaxed focus-visible:outline-2 focus-visible:outline-ring" />
                    <button onClick={submitNotes} className="mt-3 h-11 w-full rounded-lg bg-primary font-display font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
                      提交，进入下一环节 →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 历史发言复看：点左侧已完成环节的 👁 查看该轮全文 */}
      {reviewIdx !== null && (() => {
        const rec = records.find(r => r.slotId === slots[reviewIdx].id)
        if (!rec) return null
        const recSlot = slots.find(s => s.id === rec.slotId)
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setReviewIdx(null)}>
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div>
                  <div className="font-display font-bold">{recSlot?.label ?? rec.slotId} · {rec.speaker.name}{rec.isUser ? '（你）' : ''}</div>
                  <div className="text-[11px] text-muted-foreground">用时 {fmt(rec.usedSec)}{rec.poiAccepted ? ` · 接受 POI ×${rec.poiAccepted}` : ''}</div>
                </div>
                <button onClick={() => setReviewIdx(null)} className="h-9 rounded-md border border-border px-4 text-sm hover:border-primary/60 cursor-pointer">关闭 ✕</button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {rec.text
                  ? <p className="whitespace-pre-wrap font-en-display text-sm leading-relaxed text-foreground/90">{rec.text}</p>
                  : <p className="text-sm text-muted-foreground">（该环节为交叉盘问/准备时间，无完整发言稿）</p>}
                {showZh && rec.zhPoints.length > 0 && (
                  <div className="mt-3 rounded-md border border-border bg-secondary/40 p-3">
                    <div className="text-[11px] font-semibold text-muted-foreground">要点速览（中文）</div>
                    <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-muted-foreground">
                      {rec.zhPoints.map((p, i) => <li key={i}>{p}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )

  /**
   * POI 应答结束后从断点续讲：POI 占用了发言时间，略微加快语速补时，
   * 保证在原定时间内说完同样的发言内容（还原真实赛场节奏）
   */
  function resumeAfterPoi() {
    if (finishingRef.current || sub !== 'speaking') return
    const cut = poiCutRef.current
    if (cut <= 0 || fullText.length <= cut) return
    const leftChars = fullText.length - cut
    const baseRate = paceToRate(speaker?.stats.pace ?? 70, speaker?.voice?.rateDelta ?? 0) * getSpeechRate()
    if (cd.remain > 10 && leftChars > 0) {
      const needPerSec = leftChars / Math.max(1, cd.remain - 4)
      const boost = needPerSec / ((volcReady() ? VOLC_CHARS_PER_SEC : 13.3) * baseRate)
      setTempRateBoost(boost > 1.08 ? boost : 1)
    }
    rebuildChunks(fullText, cut)
    speakQueued(chunksRef.current, chunkBaseRef.current, false)
  }

  async function submitPoi() {
    const q = poiInput.trim()
    if (!q) return
    setPoiAskedByUser(c => c + 1)
    setUserQuestions(prev => [...prev, q])
    setAskingPoi(false)
    setPoiInput('')
    setPoiDeclinedNote('')
    setLastPoiQuestion(q)
    setPoiAnswer('')
    // 发起冷却：15 秒内不能再提下一次 POI
    setPoiCooldown(15)
    if (poiCooldownRef.current) window.clearInterval(poiCooldownRef.current)
    poiCooldownRef.current = window.setInterval(() => {
      setPoiCooldown(c => {
        if (c <= 1) {
          if (poiCooldownRef.current) { window.clearInterval(poiCooldownRef.current); poiCooldownRef.current = null }
          return 0
        }
        return c - 1
      })
    }, 1000)
    // 对方按「POI 接受率」决定接不接受：拒绝 → 继续发言不受影响；接受 → 说完当前这一句后暂停作答
    const accepted = Math.random() < loadPoiAcceptRate()
    if (!accepted) {
      setPoiDeclinedNote(`🙅 ${speaker?.name ?? '对方辩手'} 摆手拒绝了你的 POI：“${q}”——对方不受影响，继续发言。`)
      window.setTimeout(() => setPoiDeclinedNote(''), 6000)
      return
    }
    // 接受：先说完当前这一句再暂停（打断点 = 当前句播完的位置），然后对方作答，答完我从断点续讲
    setPoiPending(true)
    poiPendingRef.current = true
    setPoiAnswer('（对方接受 POI，正在组织应答…）')
    if (aiSpeech && sub === 'speaking') {
      setInterruptAfterCurrent(() => {
        if (!poiPendingRef.current) return // 用户已确认应答并续讲，勿再打断
        poiCutRef.current = revealedRef.current
        stopSpeak()
      })
    }
    // 在线 AI：根据辩题、被质询方的 Case 与问题实时生成应答；失败回退内置应答
    const cfg = loadLlmConfig()
    let a: string
    let src: 'llm' | 'builtin' = 'builtin'
    if (cfg.enabled && cfg.apiKey.trim()) {
      try {
        a = await llmPoiAnswer(cfg, q, slot.side === 'prop' ? propCase : oppCase, level, motion, speaker?.name ?? 'Debater')
        src = 'llm'
      } catch {
        a = answerPoi(q, slot.side === 'prop' ? propCase : oppCase, level)
      }
    } else {
      a = answerPoi(q, slot.side === 'prop' ? propCase : oppCase, level)
    }
    setPoiSrc(src)
    setPoiAnswer(a)
    if (ttsOn) speak(`Thank you. ${a}`, { pace: speaker?.stats.pace ?? 70, voice: speaker?.voice })
  }

  /** 我确认对方已答完 POI → 计数并从断点续讲 */
  function confirmPoiAnswered() {
    poiPendingRef.current = false
    setInterruptAfterCurrent(null) // 清除打断钩子：防止稍后到达的回调误停续讲语音
    setPoiAccepted(c => c + 1)
    setPoiPending(false)
    setPoiAnswer('')
    resumeAfterPoi()
  }
}

function makeOffers(slot: SpeechSlot, level: Level, debaters: Debater[]): PoiOffer[] {
  if (!slot.poi) return []
  const opponents = debaters.filter(d => !d.isUser && d.side !== slot.side)
  // POI 猎手型对手会更频繁起立提问（封顶 4 次）
  const hunters = opponents.filter(d => d.tactic === 'poi-hunter').length
  const base = level === 'novice' ? 1 : level === 'intermediate' ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2)
  const count = Math.min(4, base + (hunters > 0 ? 1 : 0))
  const span = slot.poi.endSec - slot.poi.startSec
  const offers: PoiOffer[] = []
  for (let i = 0; i < count; i++) {
    const at = slot.poi.startSec + ((i + 0.5) / count) * span + (Math.random() - 0.5) * span * 0.2
    offers.push({ from: opponents[i % Math.max(1, opponents.length)]?.name ?? '对方辩手', question: '', atSec: at, voice: opponents[i % Math.max(1, opponents.length)]?.voice })
  }
  return offers
}
