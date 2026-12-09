export type FormatId = 'wsda' | 'jwsd' | 'wsdc' | 'bp'
export type Level = 'novice' | 'intermediate' | 'advanced'
export type Side = 'prop' | 'opp'

/** 战术倾向：只影响发言组织方式，不影响能力数值（避免选手偏执或失能） */
export type Tactic = 'balanced' | 'weigher' | 'flooder' | 'definer' | 'poi-hunter' | 'framer'

export interface PoiWindow {
  startSec: number
  endSec: number
}

export type SlotKind =
  | 'constructive'
  | 'rebuttal'
  | 'summary'
  | 'reply'
  | 'crossexam'
  | 'prepbreak'

export interface SpeechSlot {
  id: string
  /** 中文辩位名，如 正方一辩 / 首相 */
  label: string
  /** 英文角色名，如 Prime Minister */
  roleEn: string
  side: Side
  /** BP 中四支队伍之一；其他赛制为 PROP/OPP */
  team: string
  durationSec: number
  kind: SlotKind
  /** 主发言的 POI 开放窗口（秒），无则不可 POI */
  poi?: PoiWindow
  /** 队内第几位辩手（1/2/3），用于 Reply 资格判断 */
  speakerNo?: number
  /** 该辩位是否可被用户选择 */
  userSelectable: boolean
  /** 辩位职责一句话说明 */
  duty: string
}

export interface FormatDef {
  id: FormatId
  name: string
  nameEn: string
  desc: string
  teamDesc: string
  prepMin: number
  slots: SpeechSlot[]
  scoring: 'wsda' | 'wsdc' | 'bp'
  scoringDesc: string[]
  notes: string[]
}

export interface Stats {
  depth: number // 认知深度
  strategy: number // 策略水平
  pace: number // 语速语流
  poi: number // POI 能力
  reflex: number // 即兴反应
}

/** 选手语音身份：口音区域 + 性别倾向 + 音高/语速微调（TTS 辨识度） */
export interface VoiceSpec {
  lang: string // en-US / en-GB / en-AU / en-IN 等
  gender: 'f' | 'm'
  pitch: number // 0.85-1.15
  rateDelta: number // -0.08 ~ +0.08
}

export interface Debater {
  id: string
  name: string
  slotId: string
  side: Side
  team: string
  level: Level
  stats: Stats
  isUser: boolean
  /** 固定仿真选手 ID（用于改名与积分榜追踪），用户辩位为空 */
  personaId?: string
  /** 语音身份（口音/音高/语速），仿真选手专用 */
  voice?: VoiceSpec
  /** 战术倾向，仿真选手专用 */
  tactic?: Tactic
  /** 发言风格标签（如“冷静的数据流”），仿真选手专用 */
  styleTag?: string
}

export interface Argument {
  tag: string
  claim: string
  because: string
  example: string
  impact: string
  zh: string
}

export interface CaseFile {
  side: Side
  definition: string
  framework: string
  args: Argument[]
  theme: string
}

export interface VoiceStats {
  words: number
  wpm: number
  fillers: number
  pauses: number
  transcript: string
}

export interface SpeechRecord {
  slotId: string
  speaker: Debater
  text: string
  zhPoints: string[]
  usedSec: number
  poiOffered: number
  poiAccepted: number
  /** 用户自述的发言要点（评分依据） */
  userNotes?: string
  /** 语音发言分析（语速/填充词/停顿），未启用语音时为空 */
  voiceStats?: VoiceStats
  isUser: boolean
}

export interface CategoryScore {
  label: string
  score: number
  max: number
}

export interface SpeakerScore {
  speaker: Debater
  slotLabel: string
  categories: CategoryScore[]
  total: number
  comment: string
  /** 按官方评分维度逐项给出的给分依据（Content/Style/Strategy 或 WSDA 六项） */
  breakdown?: string[]
}

export interface TeamResult {
  team: string
  side: Side
  rank: number
  total: number
  detail: string
}

export interface Verdict {
  winner: string
  winnerSide: Side | null
  speakerScores: SpeakerScore[]
  teamResults: TeamResult[]
  rfd: string
  /** 英文版判决理由（供裁判语音宣读） */
  rfdEn: string
  userFeedback: string[]
  trainingFocus: string[]
  /** 本场暴露出的用户短板（写入长期档案，供教练环节刻意矫正） */
  weaknesses: Array<'time' | 'poi' | 'mechanism' | 'notes'>
  /** 裁判团模式：每位裁判的投票（可能出现 2-1 分歧票） */
  panel?: PanelVote[]
  /** 本场评分由 LLM 裁判基于真实发言动态打出（未标记 = 内置规则评分） */
  aiScored?: boolean
}

export interface PanelVote {
  judge: string
  style: string
  winnerTeam: string
  propTotal: number
  oppTotal: number
}
