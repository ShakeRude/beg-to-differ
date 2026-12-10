/**
 * 在线 AI 引擎（BYOK：自带 API Key，OpenAI 兼容协议）
 * 密钥仅保存在本机浏览器 localStorage，由浏览器直接请求服务商接口；
 * 任何失败（无 Key / 断网 / 跨域被拦 / 超时）都会在调用处自动回退到内置模板引擎。
 */
import type { CaseFile, Level, Side, SpeechRecord, SpeechSlot, Tactic, Verdict } from './types'

export interface LlmConfig {
  enabled: boolean
  provider: 'moonshot' | 'doubao' | 'custom'
  apiKey: string
  baseUrl: string
  model: string
}

export const PROVIDERS: Record<LlmConfig['provider'], { name: string; baseUrl: string; model: string; hint: string }> = {
  moonshot: {
    name: 'Moonshot Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    hint: 'platform.moonshot.cn 控制台创建 API Key；也支持 kimi-k2 系列模型名',
  },
  doubao: {
    name: '豆包 · 火山方舟',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-1-5-pro-32k-250115',
    hint: '火山方舟控制台创建 API Key；模型栏可填推理接入点 ID（ep-开头）',
  },
  custom: { name: '自定义（OpenAI 兼容）', baseUrl: '', model: '', hint: '任何兼容 /chat/completions 的接口，例如自建网关' },
}

const KEY = 'wbd-llm-config'

export function loadLlmConfig(): LlmConfig {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const c = JSON.parse(raw) as LlmConfig
      return { ...c, apiKey: c.apiKey ?? '', baseUrl: c.baseUrl ?? '', model: c.model ?? '' }
    }
  } catch { /* ignore */ }
  return { enabled: false, provider: 'moonshot', apiKey: '', baseUrl: PROVIDERS.moonshot.baseUrl, model: PROVIDERS.moonshot.model }
}

export function saveLlmConfig(c: LlmConfig) {
  try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* ignore */ }
}

export function llmReady(): boolean {
  const c = loadLlmConfig()
  return c.enabled && !!c.apiKey.trim() && !!c.baseUrl.trim() && !!c.model.trim()
}

interface ChatMsg { role: 'system' | 'user' | 'assistant'; content: string }

/** 发起一次 chat completion；失败抛错（由调用方回退） */
async function chat(cfg: LlmConfig, messages: ChatMsg[], opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30000)
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey.trim()}` },
      body: JSON.stringify({
        model: cfg.model.trim(),
        messages,
        max_tokens: opts.maxTokens ?? 1200,
        temperature: opts.temperature ?? 0.8,
        // 豆包 seed 系列默认开启深度思考，长文生成会拖到 60 秒以上；关闭后秒回
        ...(cfg.provider === 'doubao' ? { thinking: { type: 'disabled' } } : {}),
      }),
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const text = data?.choices?.[0]?.message?.content
    if (!text || typeof text !== 'string') throw new Error('empty response')
    return text.trim()
  } finally {
    clearTimeout(timer)
  }
}

export async function testConnection(cfg: LlmConfig): Promise<string> {
  const t = await chat(cfg, [{ role: 'user', content: 'Reply with exactly: online' }], { maxTokens: 10, timeoutMs: 15000, temperature: 0 })
  return t
}

/* ---------------- 提示词 ---------------- */

const LEVEL_EN: Record<Level, string> = {
  novice: 'a beginner-level junior debater: simple claims, short reasoning chains, plain vocabulary, occasional hesitation',
  intermediate: 'an intermediate debater: clear causal mechanisms, concrete examples, basic weighing',
  advanced: 'a championship-level debater: deep causal mechanisms, stakeholder analysis, evidence, and explicit weighing (scope, probability, irreversibility)',
}

const TACTIC_EN: Record<string, string> = {
  definer: 'You love fighting over definitions — challenge unfair framing early.',
  flooder: 'You flood the debate with many contentions, each briefly explained.',
  'poi-hunter': 'You are aggressive and sharp, constantly pressuring the other side.',
  framer: 'You obsess over the judging criterion and tie everything back to it.',
  weigher: 'You constantly compare impacts: scope, probability, irreversibility.',
  balanced: 'You play a balanced, all-round game.',
}

const sideEn = (s: Side) => (s === 'prop' ? 'Proposition (supporting the motion)' : 'Opposition (against the motion)')

/**
 * 赛前讨论「性格差异」：从队友的战术倾向派生固定性格，
 * 同一话题种子在不同性格的队友口中呈现完全不同的口吻与关注点。
 */
export const DISCUSSION_STYLE: Record<Tactic, { zh: string; en: string }> = {
  definer: {
    zh: '严谨定义派',
    en: 'a rigorous definition nitpicker — you obsess over precise wording, call out vague terms in the motion, and ask "what exactly do we mean by...?" before agreeing to anything',
  },
  flooder: {
    zh: '点子王',
    en: 'an idea machine — you fire off quick, scattered angles, news hooks and half-baked examples faster than anyone can write them down, and you love jumping between ideas',
  },
  'poi-hunter': {
    zh: '质疑挑刺型',
    en: "a devil's advocate — you constantly poke holes in your own team's ideas, voice the opponent's likely counter-attack, and ask the awkward question nobody wants to face",
  },
  framer: {
    zh: '框架控',
    en: 'a framework freak — you keep dragging the discussion back to "how should the judge weigh this round?" and push the team to agree on a criterion before arguing content',
  },
  weigher: {
    zh: '权衡派',
    en: 'a weigher — you instinctively compare scope, probability and irreversibility out loud, and keep asking "but which impact actually matters more?"',
  },
  balanced: {
    zh: '暖心协调型',
    en: "a warm coordinator — you connect everyone's ideas, sum up where the team stands, and keep the discussion friendly, organized and moving forward",
  },
}

function caseDigest(c: CaseFile): string {
  return `Definition: ${c.definition}\nFramework: ${c.framework}\nArguments: ${c.args.map((a, i) => `${i + 1}. ${a.claim} — because ${a.because} (example: ${a.example})`).join('; ')}`
}

function recordsDigest(records: SpeechRecord[], limit = 3): string {
  const last = records.slice(-limit)
  if (!last.length) return '(No speeches yet — you open the debate.)'
  return last.map(r => `[${r.speaker.name}${r.isUser ? ' (the human debater)' : ''}]: ${r.text.slice(0, 700)}`).join('\n\n')
}

/** 英译中：为「中文字幕」开关生成中文对照（只输出译文） */
export async function llmTranslateZh(cfg: LlmConfig, text: string): Promise<string> {
  const t = await chat(cfg, [
    { role: 'system', content: 'Translate the following English debate-related text into natural, fluent Chinese. Output ONLY the Chinese translation, nothing else. Keep names and debate terms (POI, motion, Reply) as-is.' },
    { role: 'user', content: text },
  ], { maxTokens: 900, timeoutMs: 30000, temperature: 0.3 })
  if (!t.trim()) throw new Error('empty translation')
  return t.trim()
}

/** 仿真选手发言：按赛制/辩位/级别/战术人格实时生成，引用场上真实交锋 */
export async function llmSpeech(cfg: LlmConfig, p: {
  speakerName: string
  slot: SpeechSlot
  side: Side
  motion: string
  formatName: string
  level: Level
  tactic: string
  myCase: CaseFile
  theirCase: CaseFile
  records: SpeechRecord[]
  targetWords: number
}): Promise<string> {
  const system = [
    `You are ${p.speakerName}, ${LEVEL_EN[p.level]}, competing in a ${p.formatName} debate.`,
    `Side: ${sideEn(p.side)}. Motion: "${p.motion}".`,
    TACTIC_EN[p.tactic] ?? TACTIC_EN.balanced,
    `Your team's case:\n${caseDigest(p.myCase)}`,
    `Anticipated opponent case:\n${caseDigest(p.theirCase)}`,
    'Write ONLY the speech itself, in spoken English, first person, addressing the judge naturally. Flowing paragraphs, no headings, no bullet points, no meta commentary. Rebut specific things the other side actually said (quote or paraphrase them), then rebuild and extend your own case. Sound like a real teenager at a tournament: confident, natural, persuasive.',
    'Never reuse stock phrases, sentences, or metaphors that appeared in earlier speeches — write fresh wording every time.',
  ].join('\n')
  const user = [
    `Your role now: ${p.slot.label} (${p.slot.roleEn}). Duty: ${p.slot.duty}.`,
    `Target length: about ${p.targetWords} words.`,
    `Debate so far:\n${recordsDigest(p.records)}`,
    'Now deliver your speech.',
  ].join('\n')
  return chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: user }], { maxTokens: Math.min(2600, Math.round(p.targetWords * 1.8) + 200), timeoutMs: 60000 })
}

/**
 * LLM 发言篇幅不足时的续写：延续同一篇发言、同一口吻补全新内容。
 * 替代「往 LLM 稿子里拼内置模板段落」的做法，保证通篇同一声音，不再冒出固定套话。
 * 任何失败由调用方回退内置模板兜底。
 */
export async function llmContinue(cfg: LlmConfig, p: {
  speakerName: string
  slot: SpeechSlot
  side: Side
  motion: string
  formatName: string
  level: Level
  theirCase: CaseFile
  spokenSoFar: string
  moreWords: number
}): Promise<string> {
  const system = [
    `You are ${p.speakerName}, ${LEVEL_EN[p.level]}, mid-speech in a ${p.formatName} debate.`,
    `Side: ${sideEn(p.side)}. Motion: "${p.motion}".`,
    `Your role in this speech: ${p.slot.label} (${p.slot.roleEn}). Duty: ${p.slot.duty}.`,
    `Anticipated opponent case:\n${caseDigest(p.theirCase)}`,
    `You have already spoken (the last part):\n${p.spokenSoFar.slice(-1200)}`,
    `Continue the SAME speech with about ${p.moreWords} more words of NEW material — deeper mechanisms, stakeholder impact, rebuttal of the other side, or weighing. Match the style and flow of what you already said. Write ONLY the continuation itself: no headings, no meta commentary, and do not repeat anything you already said.`,
  ].join('\n')
  return chat(cfg, [
    { role: 'system', content: system },
    { role: 'user', content: 'Continue your speech now.' },
  ], { maxTokens: Math.min(2000, Math.round(p.moreWords * 1.8) + 150), timeoutMs: 45000 })
}

/** POI 即时应答：发言人被打断，40-80 词现场回应 */
export async function llmPoiAnswer(cfg: LlmConfig, question: string, defending: CaseFile, level: Level, motion: string, speakerName: string): Promise<string> {
  const system = [
    `You are ${speakerName}, ${LEVEL_EN[level]}, mid-speech in a debate on "${motion}".`,
    `Your case:\n${caseDigest(defending)}`,
    'An opponent just interrupted you with a Point of Information. Answer it directly and confidently in 40-80 spoken English words, defending your case. No meta commentary, only the spoken answer.',
  ].join('\n')
  return chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: `Their POI: "${question}". Your answer:` }], { maxTokens: 220, timeoutMs: 20000 })
}

/** 团队讨论队友主动发言：话题种子（内置知识库）交给 AI 用自己的头脑风暴口吻重写发挥，绝不照读模板（中英双版） */
export async function llmPrepChime(cfg: LlmConfig, seed: string, p: {
  side: Side; motion: string; myCase: CaseFile; oppGuess: CaseFile; teammateName: string
  style?: { zh: string; en: string }
}): Promise<{ zh: string; en: string } | null> {
  const system = [
    `You are ${p.teammateName}, the user's teammate in the prep room before a debate. Side: ${sideEn(p.side)}. Motion: "${p.motion}".`,
    `Your personality in the prep room: ${p.style?.en ?? DISCUSSION_STYLE.balanced.en}. Stay in character — your personality shapes WHAT you focus on and HOW you phrase it, every single time you speak.`,
    `Your team's working case:\n${caseDigest(p.myCase)}`,
    `Expected opponent case:\n${caseDigest(p.oppGuess)}`,
    'You want to bring up the following discussion point — but NEVER read it out like a memo. Voice it in your own words like a real teammate brainstorming out loud: react, wonder aloud, ask a question back to your teammate, connect it to news or school life, invite them to poke holes. Fresh phrasing every time, casual prep-room tone, at least one genuine question. Under 90 words.',
    'Output EXACTLY in this format (two sections, no other text):',
    'ZH: <中文版本>',
    'EN: <English version of the same message>',
  ].join('\n')
  const raw = await chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: `Discussion point to voice: ${seed}` }], { maxTokens: 420, timeoutMs: 20000, temperature: 0.85 })
  const zh = /ZH:\s*([\s\S]*?)(?:\nEN:|$)/i.exec(raw)?.[1]?.trim()
  const en = /EN:\s*([\s\S]*)$/i.exec(raw)?.[1]?.trim()
  if (!zh && !en) return null
  return { zh: zh || raw, en: en || zh || raw }
}

/** 团队讨论队友回复：像真实队友一样头脑风暴（提问、反问、抛半成品想法、联想新闻生活），返回中英双版 */
export async function llmTeammate(cfg: LlmConfig, input: string, p: {
  side: Side; motion: string; myCase: CaseFile; oppGuess: CaseFile; teammateName: string
  style?: { zh: string; en: string }
}): Promise<{ zh: string; en: string } | null> {
  const system = [
    `You are ${p.teammateName}, the user's teammate in the prep room before a debate. Side: ${sideEn(p.side)}. Motion: "${p.motion}".`,
    `Your personality in the prep room: ${p.style?.en ?? DISCUSSION_STYLE.balanced.en}. Stay in character — your personality shapes WHAT you focus on and HOW you phrase it, every single time you speak.`,
    `Your team's working case:\n${caseDigest(p.myCase)}`,
    `Expected opponent case:\n${caseDigest(p.oppGuess)}`,
    'Reply like a REAL teammate brainstorming out loud — never a lecture, never a polished answer. Do this instead: react to what they said, push it one layer deeper with a question ("what if...", "but would that work when..."), toss out a half-formed idea and invite them to shape it, connect it to a news story, a school-life example or something you read, and ask for THEIR take before adding your own. Think together, not at them.',
    'Keep it under 80 words, casual prep-room tone, at least one genuine question back to them.',
    'Output EXACTLY in this format (two sections, no other text):',
    'ZH: <中文回复>',
    'EN: <English version of the same reply>',
  ].join('\n')
  const raw = await chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: `Teammate says: "${input}"` }], { maxTokens: 400, timeoutMs: 20000 })
  const zh = /ZH:\s*([\s\S]*?)(?:\nEN:|$)/i.exec(raw)?.[1]?.trim()
  const en = /EN:\s*([\s\S]*)$/i.exec(raw)?.[1]?.trim()
  if (!zh && !en) return null
  return { zh: zh || raw, en: en || zh || raw }
}

/** 教练阶段开场问题：结合具体辩题现场生成——剥洋葱式苏格拉底引导，融入辩论理论，针对历史短板（中英双版） */
export async function llmCoachQuestion(cfg: LlmConfig, stage: string, stageGoal: string, motion: string, side: Side, weaknesses: string[] = []): Promise<{ en: string; zh: string }> {
  const system = [
    'You are a national-team debate coach running a Socratic pre-match coaching session, like peeling an onion layer by layer. You ONLY ask questions — never hand over arguments, claims or answers.',
    `Motion: "${motion}". The student debates for ${sideEn(side)}. Current training stage: "${stage}" — ${stageGoal}`,
    weaknesses.length ? `Coach file — this student's recurring weaknesses: ${weaknesses.join(', ')}. Subtly steer the question so it exercises exactly that weak muscle (without announcing it).` : '',
    'Ask the opening question of this stage: anchor it to THIS specific motion (its keywords, stakeholders, real-world context), and plant one piece of debate craft (mechanism, stakeholder analysis, weighing, framing) as a hint they discover by answering — theory absorbed through practice, not lectured. 40-80 English words, warm but demanding coach tone. Output ONLY the question itself, no prefix.',
    'Then output a line "ZH:" followed by the natural Chinese translation of the same question.',
  ].filter(Boolean).join('\n')
  const raw = await chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: 'Ask the question now.' }], { maxTokens: 400, timeoutMs: 20000, temperature: 0.7 })
  const en = /^([\s\S]*?)(?:\nZH:|$)/i.exec(raw)?.[1]?.trim() ?? raw
  const zh = /ZH:\s*([\s\S]*)$/i.exec(raw)?.[1]?.trim() ?? ''
  return { en, zh }
}

/** 教练苏格拉底式追问：只提问不给答案、层层递进、理论融于实践、反复强化历史短板（中英双版） */
export async function llmCoachReact(cfg: LlmConfig, answer: string, stageQuestion: string, motion: string, side: Side, weaknesses: string[] = []): Promise<{ en: string; zh: string }> {
  const system = [
    'You are a national-team debate coach running a Socratic pre-match coaching session, peeling the onion layer by layer. You ONLY ask and probe — never hand over arguments, claims or answers.',
    `Motion: "${motion}". The student debates for ${sideEn(side)}. Current stage question: ${stageQuestion}`,
    weaknesses.length ? `Coach file — recurring weaknesses to keep correcting across sessions: ${weaknesses.join(', ')}. If this answer shows the same weakness, name it briefly and push a drill question that fixes it.` : '',
    'Reacting to the student\'s answer: first one sentence naming the most valuable seed in it (be specific), then ONE sharper probing question that takes them one onion layer deeper — toward mechanism (why does it happen), stakeholders (who is affected), evidence (what would prove it), or weighing (why it matters more). Teach theory through the probe, not through explanation. 40-90 English words, real-coach tone, no clichés.',
    'Then output a line "ZH:" followed by the natural Chinese translation of the same reply.',
  ].filter(Boolean).join('\n')
  const raw = await chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: `The student's answer: ${answer}` }], { maxTokens: 450, timeoutMs: 20000, temperature: 0.7 })
  const en = /^([\s\S]*?)(?:\nZH:|$)/i.exec(raw)?.[1]?.trim() ?? raw
  const zh = /ZH:\s*([\s\S]*)$/i.exec(raw)?.[1]?.trim() ?? ''
  return { en, zh }
}

/** LLM 裁判逐段发言评分：按赛制评分标准对每段真实发言打分（内容质量/表达/策略），失败返回 null 由调用方回退内置评分 */
export interface LlmSpeechScore { slotId: string; categories: Array<{ label: string; score: number; max: number; comment: string }>; total: number; comment: string }

export async function llmScoreSpeech(cfg: LlmConfig, p: {
  formatId: string
  slot: SpeechSlot
  speakerName: string
  side: Side
  motion: string
  level: Level
  /** 本段实际发言文本（用户用要点/转写稿，AI 用其发言稿） */
  speechText: string
  usedSec: number
  poiAccepted: number
  poiOffered: number
}): Promise<LlmSpeechScore | null> {
  const isReply = p.slot.kind === 'reply'
  const criteria: Array<{ label: string; max: number }> =
    p.formatId === 'wsda'
      ? [
          { label: 'Analysis', max: 2 }, { label: 'Reasoning', max: 2 }, { label: 'Rebuttal', max: 2 },
          { label: 'Cross Examination', max: 2 }, { label: 'Delivery', max: 2 }, { label: 'Overall Impact', max: 2 },
        ]
      : [
          { label: 'Content', max: isReply ? 20 : 40 }, { label: 'Style', max: isReply ? 20 : 40 }, { label: 'Strategy', max: isReply ? 10 : 20 },
        ]
  const base = p.formatId === 'wsda' ? 18 : 0
  const system = [
    `You are a strict but fair judge at an English debate tournament, scoring ONE speech against the official criteria.`,
    `Format: ${p.formatId === 'wsda' ? 'WSDA Junior Extemporaneous (base 18 + six categories, each 0-2)' : p.formatId === 'bp' ? 'British Parliamentary' : 'World Schools style'}. Motion: "${p.motion}".`,
    `Speaker: ${p.speakerName} (${p.side === 'prop' ? 'Proposition' : 'Opposition'}), ${p.level} level, speaking as ${p.slot.label} — duty: ${p.slot.duty}.`,
    `Criteria and max points: ${criteria.map(c => `${c.label} (max ${c.max})`).join(', ')}.`,
    'Score strictly on what the speech ACTUALLY delivered, not on expectations:',
    '- Content/Analysis: are claims backed by mechanisms (why it happens), examples, weighing (why it matters more)?',
    '- Reasoning: is the causal chain complete or does it jump from premise to conclusion?',
    '- Rebuttal: does it engage the opponent\'s actual arguments or just restate position?',
    '- Strategy: time discipline, POI handling, role duty fulfilled.',
    `Speech text: "${p.speechText.slice(0, 1600)}"`,
    `Time used: ${Math.round(p.usedSec)}s of ${p.slot.durationSec}s; POIs accepted: ${p.poiAccepted}, offered: ${p.poiOffered}.`,
    'Output ONLY strict JSON, no prose: {"categories":[{"label":"<name>","score":<number within 0-max>,"comment":"<one short English judge note on THIS category, quoting what the speech actually did>"}...],"total":<sum, plus 18 base for WSDA>,"comment":"<one overall comment in English>"}',
  ].join('\n')
  const raw = await chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: 'Score this speech now.' }], { maxTokens: 320, timeoutMs: 30000, temperature: 0.3 })
  try {
    const m = /\{[\s\S]*\}/.exec(raw)
    if (!m) return null
    const data = JSON.parse(m[0]) as { categories?: Array<{ label: string; score: number; comment?: string }>; total?: number; comment?: string }
    if (!Array.isArray(data.categories) || !data.categories.length) return null
    const llmCats = data.categories
    const cats = criteria.map(c => {
      const hit = llmCats.find(x => x.label.toLowerCase().startsWith(c.label.toLowerCase().slice(0, 6)))
      const score = hit ? Math.max(0, Math.min(c.max, Number(hit.score) || 0)) : 0
      return { label: c.label, score, max: c.max, comment: String(hit?.comment ?? '').slice(0, 100) }
    })
    // 总分由本地按类别求和（LLM 自行加总常与细目对不上）；WSDA 的 18 基准分仅在有实质发言时生效——
    // 裁判各项判 0（没填要点/无内容）时总分不应白拿基准分
    const hasSubstance = p.speechText.trim().length >= 40
    const total = Math.round((cats.reduce((a, c) => a + c.score, 0) + (base && hasSubstance ? base : 0)) * 10) / 10
    return { slotId: p.slot.id, categories: cats, total, comment: String(data.comment ?? '').slice(0, 120) }
  } catch {
    return null
  }
}

/** 裁判英文 RFD：基于真实发言与评分生成现场判决理由 */
export async function llmRfd(cfg: LlmConfig, v: Verdict, motion: string, userName: string, records: SpeechRecord[] = []): Promise<string> {
  const scores = v.speakerScores.map(s => `${s.speaker.name} (${s.speaker.side}): ${s.total}`).join(', ')
  const userNotes = v.speakerScores
    .filter(s => s.speaker.name === userName)
    .map(s => (s.breakdown ?? []).join(' '))
    .join(' ')
  // 场上实际论证主线：从真实发言记录提取（各方立论/驳论/小结的实际内容），供 RFD 引用真实交锋
  const clashLine = (side: 'prop' | 'opp') => {
    const recs = records.filter(r => r.speaker.side === side && (r.userNotes?.trim() || r.text).length > 40)
    if (!recs.length) return '(no speech record)'
    return recs[0].text.slice(0, 900)
  }
  const system = [
    'You are the chief judge of an English debate tournament delivering your Reason for Decision out loud.',
    `Motion: "${motion}". Winner: ${v.winner}. Speaker scores: ${scores}.`,
    `What the proposition actually argued in the round (from their real speeches): ${clashLine('prop')}`,
    `What the opposition actually argued in the round (from their real speeches): ${clashLine('opp')}`,
    `Judge notes on the human debater ${userName}: ${userNotes || '(no notes)'}`,
    `Key user weaknesses identified: ${v.weaknesses.join(', ') || 'none'}.`,
    'Deliver a spoken RFD of 180-260 English words: explain which side won the key clashes and WHY (mechanisms, weighing, evidence), name specific arguments, then give the human debater 2 concrete pieces of feedback — one praise quoting something they actually argued, one correction. Speak in second person to them. No headings, flowing speech.',
  ].join('\n')
  return chat(cfg, [{ role: 'system', content: system }, { role: 'user', content: 'Deliver your RFD now.' }], { maxTokens: 600, timeoutMs: 45000, temperature: 0.6 })
}
