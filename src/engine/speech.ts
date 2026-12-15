/** 语音识别发言分析 + 仿真选手 TTS 朗读（均基于浏览器内置 Web Speech API，无需联网服务） */
import type { VoiceStats } from './types'

/* ---------------- 语音识别 ---------------- */

type SRInstance = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SREvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SREvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }

const SR: (new () => SRInstance) | undefined =
  (typeof window !== 'undefined' && ((window as unknown as Record<string, unknown>).SpeechRecognition as never)) ||
  (typeof window !== 'undefined' && ((window as unknown as Record<string, unknown>).webkitSpeechRecognition as never)) ||
  undefined

export function speechRecognitionAvailable(): boolean { return !!SR }

const FILLER_RE = /\b(um+|uh+|erm?|ah+|like|you know|i mean|basically|actually|so well)\b|呃|嗯+|那个|就是|然后/gi

/** 润色时剔除的纯口误词（比计分用的 FILLER_RE 窄，只删明确无信息的词） */
const STRIP_RE = /\b(um+|uh+|uhh|erm+|ah+|er+)\b|呃|嗯+|那个，?|就是，?/gi

/**
 * 语音文稿自动润色：剔除填充词/口误、连续重复词去重、修正标点间距、句首大写、补齐句末标点。
 * 裁判评分与赛后复盘引用的是润色后的文稿，而不是原始识别结果。
 */
export function polishTranscript(raw: string): string {
  if (!raw.trim()) return raw
  let t = raw.replace(STRIP_RE, ' ')
  t = t.replace(/\b(\w{2,})(\s+\1\b)+/gi, '$1')      // 连续重复词去重（"the the" → "the"）
  t = t.replace(/\s+([,.!?;:])/g, '$1')              // 标点前去空格
  t = t.replace(/([,.!?;:])(?=[^\s])/g, '$1 ')       // 标点后补空格
  t = t.replace(/\s{2,}/g, ' ').trim()
  t = t.replace(/(^|[.!?]\s+)(\w)/g, (_m, p1: string, p2: string) => p1 + p2.toUpperCase()) // 句首大写
  t = t.replace(/\bi\b/g, 'I')                             // 独立代词 i → I
  if (!/[.!?。！？]$/.test(t)) t += '.'
  return t
}

/**
 * 快速听写模式：把语音直接转成文字实时填入输入框（POI / 盘问 / 辅导回答 / 讨论输入）。
 * 逐字实时显示（含中间识别结果，说完自动定稿），停顿后浏览器断开会自动重启识别。
 * onLive 收到「本次听写会话的完整文本」（已定稿 + 中间稿），调用方把它接到输入框基础文本后。
 * onError 返回可读的失败原因（权限被拒 / 无麦克风 / 识别服务不可用），不再静默失败。
 */
export function startDictation(opts: {
  onLive: (fullText: string) => void
  onError?: (msg: string) => void
  lang?: string
}): (() => void) | null {
  if (!SR) return null
  try {
    const rec = new SR()
    rec.lang = opts.lang ?? 'en-US'
    rec.continuous = true
    rec.interimResults = true // 逐字实时显示，用户立刻看到字幕
    let stopped = false
    let finalText = ''
    rec.onresult = (e: SREvent) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalText += r[0].transcript.trim() + ' '
        else interim += r[0].transcript
      }
      opts.onLive(finalText + interim)
    }
    rec.onerror = () => {
      // 常见错误按事件无法细分类型，统一给可读提示并停止，避免无限重启
      stopped = true
      try { rec.stop() } catch { /* ignore */ }
      opts.onError?.('识别失败：请检查 ① 浏览器已授权麦克风 ② 麦克风正常 ③ 网络可用（识别需联网）。可改为手动打字。')
    }
    rec.onend = () => {
      // 停顿过久浏览器会自动断识别——自动重启续转，保证长输入不断线
      if (!stopped) {
        try { rec.start() } catch { /* ignore */ }
      }
    }
    rec.start()
    return () => { stopped = true; try { rec.stop() } catch { /* ignore */ } }
  } catch {
    return null
  }
}

export class SpeechSession {
  private rec: SRInstance | null = null
  private finalText = ''
  private lastEventAt = 0
  private pauses = 0
  private startedAt = 0
  private stopping = false
  onInterim: ((text: string) => void) | null = null

  start(): boolean {
    if (!SR) return false
    try {
      this.rec = new SR()
      this.rec.lang = 'en-US'
      this.rec.continuous = true
      this.rec.interimResults = true
      this.startedAt = Date.now()
      this.lastEventAt = this.startedAt
      this.rec.onresult = (e: SREvent) => {
        const now = Date.now()
        if (now - this.lastEventAt > 1800) this.pauses += 1
        this.lastEventAt = now
        let interim = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i]
          if (r.isFinal) this.finalText += r[0].transcript + ' '
          else interim += r[0].transcript
        }
        this.onInterim?.(this.finalText + interim)
      }
      this.rec.onerror = () => { /* 静默降级：用户仍可手填要点 */ }
      // 停顿过久浏览器会自动断识别——自动重启续转，保证长发言完整转写
      this.rec.onend = () => {
        if (!this.stopping) {
          try { this.rec?.start() } catch { /* ignore */ }
        }
      }
      this.rec.start()
      return true
    } catch {
      this.rec = null
      return false
    }
  }

  stop(): VoiceStats | null {
    if (!this.rec) return null
    this.stopping = true
    try { this.rec.stop() } catch { /* ignore */ }
    this.rec = null
    const elapsedSec = Math.max(5, (Date.now() - this.startedAt) / 1000)
    const transcript = this.finalText.trim()
    const words = transcript ? transcript.split(/\s+/).filter(Boolean).length : 0
    const wpm = Math.round(words / (elapsedSec / 60))
    const fillers = (transcript.match(FILLER_RE) || []).length
    return { words, wpm, fillers, pauses: this.pauses, transcript }
  }

  abort() {
    this.stopping = true
    if (this.rec) { try { this.rec.stop() } catch { /* ignore */ } this.rec = null }
  }
}

/* ---------------- TTS 朗读 ---------------- */

import type { VoiceSpec } from './types'

export function ttsAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

// 预加载语音列表（部分浏览器需要 voiceschanged 后才能拿到完整列表）
let voiceCache: SpeechSynthesisVoice[] = []
if (ttsAvailable()) {
  voiceCache = window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => { voiceCache = window.speechSynthesis.getVoices() }
}

const FEMALE_RE = /female|zira|samantha|susan|hazel|aria|jenny|victoria|karen|moira|tessa|fiona|sonia|libby|martha|shelley|catherine|linda|eva|stephanie/i
const MALE_RE = /male|david|daniel|alex|george|james|ryan|guy|fred|aaron|arthur|christopher|edward|brian|sean|brandon|eric|mark/i

/**
 * 按口音区域 + 性别倾向挑选最接近的系统语音。
 * 优先 Edge/Chrome 的 Neural 在线神经音色（名字含 Natural/Online/Neural，localService=false），
 * 这类音色是神经网络真人级发音，远好于传统机械合成音。
 */
function voiceScore(v: SpeechSynthesisVoice, spec?: VoiceSpec): number {
  let s = 0
  if (/natural|online|neural/i.test(v.name)) s += 100 // Edge/Chrome 神经音色
  if (v.localService === false) s += 30               // 在线音色普遍优于本地合成
  if (/google/i.test(v.name)) s += 25
  if (/aria|jenny|samantha|sonia|natasha|xiaoxiao|yunjian|xiaoyi/i.test(v.name)) s += 15
  if (spec) {
    if (spec.gender === 'f' && FEMALE_RE.test(v.name) && !MALE_RE.test(v.name)) s += 10
    if (spec.gender === 'm' && MALE_RE.test(v.name)) s += 10
  }
  return s
}

function pickVoice(spec?: VoiceSpec): SpeechSynthesisVoice | undefined {
  const vs = voiceCache.length ? voiceCache : (ttsAvailable() ? window.speechSynthesis.getVoices() : [])
  if (!vs.length) return undefined
  const norm = (l: string) => l.replace('_', '-')
  let pool = spec ? vs.filter(v => norm(v.lang) === spec.lang) : []
  if (!pool.length && spec) pool = vs.filter(v => norm(v.lang).split('-')[0] === spec.lang.split('-')[0] && /GB|AU|IN|SG|IE|NZ|ZA/.test(norm(v.lang)) === /GB|AU|IN|SG|IE|NZ|ZA/.test(spec.lang))
  if (!pool.length) pool = vs.filter(v => norm(v.lang).startsWith('en'))
  if (!pool.length) pool = vs
  return [...pool].sort((a, b) => voiceScore(b, spec) - voiceScore(a, spec))[0]
}

/**
 * 把长发言切成适合 TTS 的短句块：一次性朗读超长文本在部分浏览器会卡顿/重复，
 * 分块后排入队列连续播放；块越长句间断点越少，语流更丝滑。
 */
export function chunkText(text: string, maxLen = 340): string[] {
  const out: string[] = []
  for (const para of text.split(/\n+/)) {
    const sents = para.match(/[^.!?]+[.!?]+["'”’)\]]*\s*|[^.!?]+$/g) ?? [para]
    let buf = ''
    for (const s of sents) {
      if (buf && (buf + s).length > maxLen) { out.push(buf.trim()); buf = s }
      else buf += s
    }
    if (buf.trim()) out.push(buf.trim())
  }
  return out.filter(Boolean)
}

/** 语速标定：全部仿真选手默认 ≈168 词/分钟（真实赛场的流利语速），pace 个性微调约 ±10% */
export function paceToRate(pace: number, rateDelta: number): number {
  return 1.06 + (pace - 70) / 300 + rateDelta
}

/**
 * 豆包 seed-tts 英文实测自然语速基准（speed=1.0 时约 95 词/分钟，明显慢于浏览器 TTS 的 ~165）。
 * 生成稿量与动态调速均以此为基准标定：稿量 = 时长 × 95 × 目标倍速（默认平均 1.25 倍），
 * 保证 1.25 倍速即可说满赛制时长，不再被逼到接近 2 倍速。浏览器 TTS 仍用 165 wpm / 13.3 字符/秒。
 */
export const VOLC_NATURAL_WPM = 95
export const VOLC_CHARS_PER_SEC = 8.4 // ≈ 95 wpm × 5.3 字符/词 ÷ 60 秒

/**
 * 朗读文本。pace 为选手语速数值（20-99），voice 为选手口音身份。
 * 最终语速 = 150wpm 基准（含个人微调）× 全局语速倍率（用户可调 / 自动匹配用户语速）。
 * onBoundary：浏览器支持时按词边界回调字符位置，用于字幕与语音逐字同步；onEnd：本段朗读结束回调。
 */
export function speak(text: string, opts: { pace?: number; voice?: VoiceSpec; lang?: string; role?: 'judge' | 'coach'; onBoundary?: (charIndex: number) => void; onEnd?: () => void } = {}) {
  // 已配置豆包真人语音：优先走 seed-tts（音频自然无机械感），失败自动回退浏览器 TTS
  if (volcReady()) {
    stopSpeak()
    volcSpeakChunks([text], [0], {
      voice: opts.voice,
      role: opts.role,
      onEnd: opts.onEnd,
      onFail: () => speakBrowser(text, opts),
    })
    return
  }
  speakBrowser(text, opts)
}

function speakBrowser(text: string, opts: { pace?: number; voice?: VoiceSpec; lang?: string; onBoundary?: (charIndex: number) => void; onEnd?: () => void } = {}) {
  if (!ttsAvailable()) return
  stopSpeak()
  const u = new SpeechSynthesisUtterance(text)
  const spec = opts.voice ?? (opts.lang ? { lang: opts.lang, gender: 'f' as const, pitch: 1, rateDelta: 0 } : undefined)
  const voice = pickVoice(spec)
  u.lang = opts.lang ?? opts.voice?.lang ?? 'en-US'
  const base = paceToRate(opts.pace ?? 70, opts.voice?.rateDelta ?? 0)
  u.rate = Math.max(0.7, Math.min(2.2, base * globalRate * tempRateBoost))
  u.pitch = opts.voice?.pitch ?? 1
  if (voice) { u.voice = voice; u.lang = voice.lang }
  if (opts.onBoundary) {
    const cb = opts.onBoundary
    u.onboundary = e => { if (typeof e.charIndex === 'number') cb(e.charIndex) }
  }
  if (opts.onEnd) {
    const cb = opts.onEnd
    u.onend = () => cb()
    u.onerror = () => cb()
  }
  window.speechSynthesis.speak(u)
}

export function stopSpeak() {
  if (ttsAvailable()) window.speechSynthesis.cancel()
  queueRegistry = []
  stopVolcAudio()
}

/* ---------------- 豆包真人语音（seed-tts，经后端中继代理转发，解决浏览器跨域） ---------------- */

export interface VolcTtsConfig {
  enabled: boolean
  /** 豆包语音控制台的 API Key（seed-tts 3.0，X-Api-Key 鉴权） */
  apiKey: string
  /** 中继代理地址（无尾斜杠） */
  proxyUrl: string
  /** 音色池：voice_id 列表，按选手人设分配，保证每个选手声音不同 */
  voices: string[]
}

export const DEFAULT_PROXY_URL = 'https://ufuqnqa7hw6bc.kimi.site'

/** seed-tts 3.0 角色音色目录（出自火山引擎官方音色列表），按性别/口音/性格标注，供按角色分配 */
export interface VolcVoiceDef { id: string; name: string; gender: 'f' | 'm'; accent: 'us' | 'gb'; character: string }
export const VOLC_VOICE_CATALOG: VolcVoiceDef[] = [
  { id: 'multi_female_sarah_v3_uranus_bigtts', name: 'Sarah 3.0', gender: 'f', accent: 'us', character: '自信利落' },
  { id: 'multi_female_jenny_v3_uranus_bigtts', name: 'Jenny 3.0', gender: 'f', accent: 'us', character: '亲切清晰' },
  { id: 'multi_female_scarlet_p1_v3_uranus_bigtts', name: 'Scarlet 3.0', gender: 'f', accent: 'us', character: '明亮犀利' },
  { id: 'multi_female_zendaya_p1_v3_uranus_bigtts', name: 'Zendaya 3.0', gender: 'f', accent: 'us', character: '沉稳大气' },
  { id: 'multi_female_lana_del_rey_parky_s_p1_v3_uranus_bigtts', name: 'Ivy 3.0', gender: 'f', accent: 'us', character: '慵懒磁性' },
  { id: 'multi_female_stokie_v3_uranus_bigtts', name: 'Stokie 3.0', gender: 'f', accent: 'gb', character: '英伦女声' },
  { id: 'multi_male_kevin_v3_uranus_bigtts', name: 'Kevin 3.0', gender: 'm', accent: 'us', character: '教学男声' },
  { id: 'multi_male_josh_coery_v3_uranus_bigtts', name: 'Josiah 3.0', gender: 'm', accent: 'us', character: '醇厚讲述' },
  { id: 'multi_male_jamie_v3_uranus_bigtts', name: 'Jamie 3.0', gender: 'm', accent: 'us', character: '阳光通用' },
  { id: 'multi_male_michael_kevin_v3_uranus_bigtts', name: 'Michael 3.0', gender: 'm', accent: 'us', character: '成熟稳重' },
  { id: 'multi_male_tim_v3_uranus_bigtts', name: 'Tim 3.0', gender: 'm', accent: 'us', character: '青年活力' },
  { id: 'multi_male_benukaudiobook_v3_uranus_bigtts', name: 'Tobias 3.0', gender: 'm', accent: 'gb', character: '英伦有声书' },
]

/** 裁判宣读专用音色：Peter 3.0 · 磁性有声书男声（权威感，与所有选手音色区分） */
export const JUDGE_VOICE_ID = 'multi_male_audiobooknick_v3_uranus_bigtts'
/** 教练辅导专用音色：Myra 3.0 · 启发式教学女声（温和引导感，教学场景英文女声） */
export const COACH_VOICE_ID = 'multi_female_myra_v3_uranus_bigtts'

/** 选手默认音色池 = 完整角色目录（12 个英文真人音色，按人设确定性分配，同人同声） */
export const DEFAULT_VOLC_VOICES = VOLC_VOICE_CATALOG.map(v => v.id)
/** 旧版默认池（仅 4 个音色）：检测到时自动升级到完整目录 */
const LEGACY_DEFAULT_VOICES = [
  'multi_female_sarah_v3_uranus_bigtts',
  'multi_male_kevin_v3_uranus_bigtts',
  'multi_female_jenny_v3_uranus_bigtts',
  'multi_male_josh_coery_v3_uranus_bigtts',
]

const VOLC_KEY = 'wbd-voice-config'

export function loadVolcTts(): VolcTtsConfig {
  try {
    const raw = localStorage.getItem(VOLC_KEY)
    if (raw) {
      const c = JSON.parse(raw) as Partial<VolcTtsConfig> & { appid?: string; token?: string }
      // 兼容旧版配置（appid+token 已废弃，迁移为单 apiKey 需用户重填）
      // 历史占位/过期代理地址自动迁移到当前默认地址（旧地址会 404）
      const stale = !c.proxyUrl || c.proxyUrl.includes('wbd-voice-relay.ok.kimi.link')
      // 旧版 2.0 音色（moon_bigtts 等）在 seed-tts 3.0 接口上不可用、旧默认池（4 个音色）自动升级到完整目录
      const isLegacyDefault = Array.isArray(c.voices) && c.voices.length === LEGACY_DEFAULT_VOICES.length
        && c.voices.every((v, i) => v === LEGACY_DEFAULT_VOICES[i])
      const voices = Array.isArray(c.voices) && c.voices.length && c.voices.every(v => v.includes('_v3_')) && !isLegacyDefault
        ? c.voices : DEFAULT_VOLC_VOICES
      return {
        enabled: !!c.enabled,
        apiKey: c.apiKey ?? '',
        proxyUrl: stale ? DEFAULT_PROXY_URL : c.proxyUrl!,
        voices,
      }
    }
  } catch { /* ignore */ }
  return { enabled: false, apiKey: '', proxyUrl: DEFAULT_PROXY_URL, voices: DEFAULT_VOLC_VOICES }
}

export function saveVolcTts(c: VolcTtsConfig) {
  try { localStorage.setItem(VOLC_KEY, JSON.stringify(c)) } catch { /* ignore */ }
}

export function volcReady(): boolean {
  const c = loadVolcTts()
  return c.enabled && !!c.apiKey.trim() && !!c.proxyUrl.trim()
}

/** 按角色分配音色：裁判/教练用专属音色；选手按性别过滤音色池后按人设确定性分配（同人同声，尽量不同人不同声） */
function volcVoiceFor(spec: VoiceSpec | undefined, voices: string[], role?: 'judge' | 'coach'): string {
  if (role === 'judge') return JUDGE_VOICE_ID
  if (role === 'coach') return COACH_VOICE_ID
  if (!voices.length) return DEFAULT_VOLC_VOICES[0]
  let pool = voices
  if (spec?.gender) {
    const genderOf = (id: string) => VOLC_VOICE_CATALOG.find(v => v.id === id)?.gender
    const g = pool.filter(id => { const x = genderOf(id); return !x || x === spec.gender })
    if (g.length) pool = g
    // 英式口音人设优先匹配英式音色（Stokie/Tobias），没有英式音色时维持原池
    if (spec.lang === 'en-GB') {
      const gb = pool.filter(id => VOLC_VOICE_CATALOG.find(v => v.id === id)?.accent === 'gb')
      if (gb.length) pool = gb
    }
  }
  if (!spec) return pool[0]
  const seed = Math.abs(Math.round(spec.pitch * 97 + spec.rateDelta * 1000 + spec.lang.length * 7))
  return pool[seed % pool.length]
}

let volcToken = 0
// 全部在播的真人语音音频元素：停止朗读时必须全部暂停，只清最后一个会漏掉链中间正在播的元素（与下一段重叠）
const activeVolcAudios = new Set<HTMLAudioElement>()

function stopVolcAudio() {
  volcToken += 1
  for (const a of activeVolcAudios) {
    try { a.pause(); a.src = '' } catch { /* ignore */ }
  }
  activeVolcAudios.clear()
}

async function fetchVolcAudio(text: string, voiceId: string): Promise<string> {
  const cfg = loadVolcTts()
  const res = await fetch(`${cfg.proxyUrl.replace(/\/$/, '')}/api/tts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': cfg.apiKey.trim(),
    },
    body: JSON.stringify({
      text: text.slice(0, 1800),
      voice_id: voiceId,
      speed: Math.max(0.5, Math.min(2, globalRate * tempRateBoost)),
    }),
  })
  if (!res.ok) throw new Error(`proxy HTTP ${res.status}`)
  const data = await res.json()
  if (!data?.audio_base64) throw new Error(data?.error ?? 'no audio')
  return `data:audio/mp3;base64,${data.audio_base64}`
}

export interface VolcSpeakOpts {
  voice?: VoiceSpec
  /** 特殊角色：裁判宣读 / 教练辅导，使用专属音色（与选手音色区分） */
  role?: 'judge' | 'coach'
  /** 全部播完 */
  onEnd?: () => void
  /** 首句合成即失败（凭证错误/代理不可达等），调用方应回退浏览器 TTS */
  onFail?: () => void
  /** 播放进度：每句块按 audio.currentTime/duration 插值回调全文绝对字符位置（字幕跟读同步用） */
  onProgress?: (absCharPos: number) => void
  /** 观战录音：本句块的 MP3 base64 数据（豆包语音本身就是 MP3，直接累积即得录音文件） */
  onChunk?: (base64: string) => void
}

/**
 * 用豆包真人语音依次播完一组句块（音频预渲染，句间自然无机械断点）。
 * bases 为各句块在全文中的起始字符位置，用于 onProgress 换算绝对位置。
 * 返回 false 表示未配置豆包语音，调用方走浏览器 TTS。
 */
export function volcSpeakChunks(chunks: string[], bases: number[], opts: VolcSpeakOpts = {}): boolean {
  const cfg = loadVolcTts()
  if (!cfg.enabled || !cfg.apiKey.trim() || !chunks.length) return false
  const voiceType = volcVoiceFor(opts.voice, cfg.voices, opts.role)
  stopVolcAudio() // 新链启动前先停掉所有在播音频，杜绝上一段没读完就叠上下一段
  const tk = ++volcToken
  let i = 0
  let failed = false

  const playNext = async () => {
    if (tk !== volcToken || i >= chunks.length) {
      if (tk === volcToken && !failed) opts.onEnd?.()
      return
    }
    const text = chunks[i]
    const base = bases[i] ?? 0
    i += 1
    try {
      const url = await fetchVolcAudio(text, voiceType)
      if (tk !== volcToken) return
      opts.onChunk?.(url.slice(url.indexOf(',') + 1)) // 观战录音：累积本句块的 MP3 数据
      const audio = new Audio(url)
      activeVolcAudios.add(audio)
      const done = () => {
        activeVolcAudios.delete(audio)
        fireInterruptAfterCurrent() // POI：当前句播完即停（触发时 stopSpeak 作废本链，下面的 playNext 自动终止）
        if (tk === volcToken) void playNext()
      }
      audio.onended = done
      audio.onerror = done
      // 字幕同步：按本句块播放进度插值出全文绝对字符位置（真人语音无字词边界事件，只能靠播放进度对齐）
      audio.ontimeupdate = () => {
        if (tk !== volcToken || !audio.duration || !isFinite(audio.duration)) return
        const ratio = Math.min(1, audio.currentTime / audio.duration)
        opts.onProgress?.(base + Math.round(ratio * text.length))
      }
      await audio.play()
    } catch {
      if (i === 1) {
        // 首句就失败：凭证或代理问题，整体回退浏览器 TTS
        failed = true
        if (tk === volcToken) opts.onFail?.()
      } else if (tk === volcToken) {
        void playNext() // 中途失败跳过该句
      }
    }
  }
  void playNext()
  return true
}

/** 单句豆包语音（POI 应答、教练、备赛等）。返回 false 表示未配置，走浏览器 TTS。 */
export function volcSpeak(text: string, opts: VolcSpeakOpts = {}): boolean {
  return volcSpeakChunks([text], [0], opts)
}

/* -------- 观战录音：累积每段发言的真人语音 MP3 数据 --------
 * 豆包语音链路本身产出 MP3，直接累积各句块的 base64 即得每段发言的录音文件；
 * 浏览器 TTS 无法捕获音频（无 AudioContext 通路），该环节标记 missed 不提供下载。 */

export interface SpeechRecording { slotId: string; label: string; base64: string; missed: boolean }

const recordings = new Map<string, SpeechRecording>()

export function startSpeechRecording(slotId: string, label: string) {
  recordings.set(slotId, { slotId, label, base64: '', missed: false })
}

export function recordTtsChunk(slotId: string, base64: string) {
  const r = recordings.get(slotId)
  if (r) r.base64 += base64
}

export function markRecordingMissed(slotId: string) {
  const r = recordings.get(slotId)
  if (r) r.missed = true
}

export function getRecordings(): SpeechRecording[] {
  return [...recordings.values()]
}

export function clearRecordings() {
  recordings.clear()
}

/* MP3 静音帧：44.1kHz 128kbps 每帧 417 字节（帧头 FF FB 90 64 + 零数据），
 * 零 main_data 解码为静音——播放器普遍兼容，用于录音文件里辩位之间的间隔 */
export function mp3SilenceB64(seconds: number): string {
  const frameLen = 417
  const frames = Math.max(1, Math.round(seconds * 44100 / 1152))
  const buf = new Uint8Array(frames * frameLen)
  for (let i = 0; i < frames; i++) {
    const off = i * frameLen
    buf[off] = 0xff; buf[off + 1] = 0xfb; buf[off + 2] = 0x90; buf[off + 3] = 0x64
  }
  let bin = ''
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i])
  return btoa(bin)
}

/** 辩位间隔静音（2 秒）：合并录音时在发言块之间插入 */
export const SILENCE_GAP_B64 = mp3SilenceB64(2)

/* 辩位间隔滴声：150ms 880Hz 正弦短音（10ms 淡入淡出防爆音），lamejs 编码为 MP3，
 * 辩位切换处的声音提示——下载录音里不同辩手之间先“滴”一声再接下一段发言 */
let beepGapCache: string | null = null
export async function getBeepGapB64(): Promise<string> {
  if (beepGapCache) return beepGapCache
  try {
    const lamejs = await import('@breezystack/lamejs')
    const Mp3Encoder = lamejs.Mp3Encoder
    if (!Mp3Encoder) return SILENCE_GAP_B64
    const rate = 44100
    const n = Math.round(rate * 0.15)
    const samples = new Int16Array(n)
    for (let i = 0; i < n; i++) {
      const fade = Math.min(1, i / (rate * 0.01), (n - i) / (rate * 0.01))
      samples[i] = Math.round(Math.sin(2 * Math.PI * 880 * (i / rate)) * 12000 * fade)
    }
    const enc = new Mp3Encoder(1, rate, 128)
    const parts: number[] = []
    let out = enc.encodeBuffer(samples)
    while (out.length > 0) { parts.push(...out); out = enc.encodeBuffer(new Int16Array(0)) }
    parts.push(...enc.flush())
    let bin = ''
    for (const b of parts) bin += String.fromCharCode(b)
    beepGapCache = btoa(bin) + mp3SilenceB64(0.5) // 滴声 + 0.5 秒收尾静音
    return beepGapCache
  } catch {
    return SILENCE_GAP_B64 // 编码不可用时退回纯静音间隔
  }
}

/** 测试豆包语音：合成并播放一句示例，失败抛错（供设置页自检） */
export async function testVolcVoice(): Promise<void> {
  stopSpeak() // 试听前停掉正在进行的朗读，避免与比赛语音叠音
  const cfg = loadVolcTts()
  const url = await fetchVolcAudio(
    'Thank you judge. This is a test of the Doubao natural voice for We Beg to Differ.',
    cfg.voices[0] ?? DEFAULT_VOLC_VOICES[0],
  )
  const a = new Audio(url)
  activeVolcAudios.add(a)
  a.onended = () => activeVolcAudios.delete(a)
  a.onerror = () => activeVolcAudios.delete(a)
  await a.play()
}

/** 试听指定音色：合成并播放一句示例，失败抛错（供音色试听面板逐个试听） */
export async function testVolcVoiceById(voiceId: string, text?: string): Promise<void> {
  stopSpeak() // 试听前停掉正在进行的朗读，避免与比赛语音叠音
  const url = await fetchVolcAudio(
    text ?? 'Thank you judge. This is a test of the Doubao natural voice for We Beg to Differ.',
    voiceId,
  )
  const a = new Audio(url)
  activeVolcAudios.add(a)
  a.onended = () => activeVolcAudios.delete(a)
  a.onerror = () => activeVolcAudios.delete(a)
  await a.play()
}

/* -------- 队列式分句朗读：全部短句一次排入语音队列，句间无缝衔接（播客式连续语流） -------- */

// 防止 Chrome 对排队中的 utterance 垃圾回收导致事件丢失
let queueRegistry: SpeechSynthesisUtterance[] = []

/**
 * POI 应答打断：setInterruptAfterCurrent 设置回调后，当前正在播的「这一句」
 * （浏览器 TTS 的当前 utterance / 真人语音的当前句块）播完立即停止整段朗读并执行回调——
 * 用于「对方接受 POI：说完当前这一句后暂停作答」，答完再从断点续讲。
 */
let interruptAfterCurrentFn: (() => void) | null = null
export function setInterruptAfterCurrent(fn: (() => void) | null) {
  interruptAfterCurrentFn = fn
}
function fireInterruptAfterCurrent() {
  const fn = interruptAfterCurrentFn
  interruptAfterCurrentFn = null
  fn?.()
}

export interface SpeakQueueOpts {
  pace?: number
  voice?: VoiceSpec
  /** 回调参数为全文绝对字符位置（已加各句偏移） */
  onBoundary?: (absIndex: number) => void
  /** 全部句子朗读完毕 */
  onEnd?: () => void
}

function makeUtterance(text: string, opts: SpeakQueueOpts): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text)
  const voice = pickVoice(opts.voice)
  u.lang = opts.voice?.lang ?? 'en-US'
  u.rate = Math.max(0.7, Math.min(2.2, paceToRate(opts.pace ?? 70, opts.voice?.rateDelta ?? 0) * globalRate * tempRateBoost))
  u.pitch = opts.voice?.pitch ?? 1
  if (voice) { u.voice = voice; u.lang = voice.lang }
  return u
}

/**
 * 把整段发言的全部短句一次性排入 TTS 队列——浏览器连续播完，句间无重启、无卡顿。
 * bases[i] 为 chunks[i] 在全文中的起始字符位置，用于字幕与语音对齐。
 */
export function speakChunks(chunks: string[], bases: number[], opts: SpeakQueueOpts = {}) {
  if (!ttsAvailable() || !chunks.length) return
  stopSpeak()
  queueChunks(chunks, bases, opts)
}

/** 不打断当前播放，向队尾续排（用于时间未满时的延伸续讲） */
export function queueChunks(chunks: string[], bases: number[], opts: SpeakQueueOpts = {}) {
  if (!ttsAvailable() || !chunks.length) return
  chunks.forEach((c, i) => {
    const u = makeUtterance(c, opts)
    if (opts.onBoundary) {
      const cb = opts.onBoundary
      const base = bases[i] ?? 0
      u.onboundary = e => { if (typeof e.charIndex === 'number') cb(base + e.charIndex) }
    }
    let ended = false
    const endCb = () => {
      if (ended) return
      ended = true
      if (i === chunks.length - 1 && opts.onEnd) opts.onEnd()
      fireInterruptAfterCurrent() // POI：当前句播完即停
    }
    u.onend = endCb
    u.onerror = endCb
    queueRegistry.push(u)
    window.speechSynthesis.speak(u)
  })
  if (queueRegistry.length > 400) queueRegistry = queueRegistry.slice(-200)
}

/* 全局语速倍率：所有仿真选手统一适用，可手动选择或由用户实测语速自动匹配 */
/** 语速档位：慢速 → 标准 → 较快 → 快速 → 超快速（设置弹窗与比赛/辅导页按钮共用） */
export const SPEECH_RATE_PRESETS = [0.85, 1, 1.25, 1.5, 2]

/* POI 占用时间补时：POI 打断后剩余发言按略快语速续讲，保证原定时间内说完同样内容 */
let tempRateBoost = 1
export function setTempRateBoost(b: number) {
  tempRateBoost = Math.max(1, Math.min(1.5, b))
}
export function getTempRateBoost(): number { return tempRateBoost }
const RATE_KEY = 'debate-speech-rate'
let globalRate = (() => {
  try { const v = parseFloat(localStorage.getItem(RATE_KEY) ?? '1'); return v >= 0.7 && v <= 2.2 ? v : 1 } catch { return 1 }
})()
export function getSpeechRate(): number { return globalRate }
export function setSpeechRate(r: number) {
  globalRate = Math.max(0.7, Math.min(2.2, r))
  try { localStorage.setItem(RATE_KEY, String(globalRate)) } catch { /* ignore */ }
}

/* POI 应答接受率：我方发起 POI 时，对方按此概率决定接受（接受则说完当前句暂停作答，答完续讲；拒绝则继续发言） */
const POI_ACCEPT_KEY = 'wbd-poi-accept-rate'
export function loadPoiAcceptRate(): number {
  try {
    const v = parseFloat(localStorage.getItem(POI_ACCEPT_KEY) ?? '0.3')
    return v >= 0 && v <= 1 ? v : 0.3
  } catch { return 0.3 }
}
export function savePoiAcceptRate(r: number) {
  try { localStorage.setItem(POI_ACCEPT_KEY, String(Math.max(0, Math.min(1, r)))) } catch { /* ignore */ }
}

const TTS_KEY = 'debate-tts-enabled'
export function loadTtsEnabled(): boolean {
  try { return localStorage.getItem(TTS_KEY) !== 'off' } catch { return true }
}
export function saveTtsEnabled(on: boolean) {
  try { localStorage.setItem(TTS_KEY, on ? 'on' : 'off') } catch { /* ignore */ }
}
