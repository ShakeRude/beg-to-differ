import type { Level, Stats, Tactic, VoiceSpec } from './types'

/** 固定仿真选手阵容（虚构人物，可在设置中改名） */
export interface Persona {
  id: string
  name: string
  /** 0-100 基础实力，决定同级别人群中的相对强弱 */
  base: number
  style: string
  /** 语音身份：模拟真实赛场上不同地区选手的口音 */
  voice: VoiceSpec
  /** 战术倾向：影响发言组织方式而非能力强弱 */
  tactic: Tactic
}

export const TACTIC_NAMES: Record<Tactic, string> = {
  balanced: '均衡型',
  weigher: '权衡型 · 主打影响比较',
  flooder: '铺陈型 · 论点多线推进',
  definer: '定义战型 · 争夺概念边界',
  'poi-hunter': 'POI 侵略型 · 质询密集',
  framer: '框架型 · 先立评判标准',
}

const V = (lang: string, gender: 'f' | 'm', pitch: number, rateDelta = 0): VoiceSpec => ({ lang, gender, pitch, rateDelta })

export const PERSONAS: Persona[] = [
  { id: 'p01', name: 'Aurora Lin', base: 94, style: '冷静的数据流，权衡比较极强', voice: V('en-GB', 'f', 1.05, 0.02), tactic: 'weigher' },
  { id: 'p02', name: 'Theo Zhang', base: 90, style: '机制拆解型，因果链严密', voice: V('en-US', 'm', 0.92), tactic: 'framer' },
  { id: 'p03', name: 'Isabella Qian', base: 88, style: '台风稳健，Reply 大师', voice: V('en-AU', 'f', 1.0), tactic: 'balanced' },
  { id: 'p04', name: 'Marcus Ho', base: 85, style: 'POI 狙击手，提问尖锐', voice: V('en-SG', 'm', 1.0, 0.04), tactic: 'poi-hunter' },
  { id: 'p05', name: 'Sofia Wen', base: 82, style: '故事化表达，画面感强', voice: V('en-US', 'f', 1.1, -0.02), tactic: 'flooder' },
  { id: 'p06', name: 'Lucas Feng', base: 79, style: '反驳快准狠，临场反应快', voice: V('en-GB', 'm', 0.9, 0.05), tactic: 'balanced' },
  { id: 'p07', name: 'Chloe Deng', base: 76, style: '结构清晰，稳扎稳打', voice: V('en-US', 'f', 1.0), tactic: 'framer' },
  { id: 'p08', name: 'Ryan Cao', base: 73, style: '论点丰富但偶尔超时', voice: V('en-AU', 'm', 0.95, 0.07), tactic: 'flooder' },
  { id: 'p09', name: 'Mia Sun', base: 70, style: '上升期选手，机制在补强', voice: V('en-GB', 'f', 1.08), tactic: 'balanced' },
  { id: 'p10', name: 'Henry Peng', base: 67, style: '表达流畅，深度待挖', voice: V('en-US', 'm', 1.0, 0.02), tactic: 'weigher' },
  { id: 'p11', name: 'Emma Chen', base: 64, style: '勤奋型，准备充分', voice: V('en-GB', 'f', 0.98, -0.03), tactic: 'definer' },
  { id: 'p12', name: 'Noah Wu', base: 61, style: '有灵气但不够稳定', voice: V('en-US', 'm', 1.05, 0.04), tactic: 'flooder' },
  { id: 'p13', name: 'Ava Zhou', base: 58, style: '新手上路，学习能力强', voice: V('en-AU', 'f', 1.06, -0.04), tactic: 'definer' },
  { id: 'p14', name: 'Liam Xu', base: 55, style: '敢打敢拼，细节粗糙', voice: V('en-IN', 'm', 1.0, 0.03), tactic: 'poi-hunter' },
  { id: 'p15', name: 'Ethan Zhang', base: 52, style: '入门选手，正在找感觉', voice: V('en-US', 'm', 0.95, -0.05), tactic: 'balanced' },
  { id: 'p16', name: 'Olivia Liu', base: 50, style: '第一次打正式赛制', voice: V('en-GB', 'f', 1.02, -0.06), tactic: 'balanced' },
]

export function voiceFor(personaId?: string): VoiceSpec | undefined {
  return PERSONAS.find(p => p.id === personaId)?.voice
}

export interface Standing {
  name: string
  points: number   // 积分（胜场/排名分）
  rounds: number
  wins: number
  spk: number      // 累计辩手分（平分决胜用）
  isUser?: boolean
}

const KEY = 'debate-leaderboard-v1'
const NAME_KEY = 'debate-persona-names-v1'

export function loadStandings(): Record<string, Standing> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}
export function saveStandings(s: Record<string, Standing>) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
}

/** 自定义改名（用户可把仿真选手改成自己真实对手的名字） */
export function loadCustomNames(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(NAME_KEY) || '{}') } catch { return {} }
}
export function saveCustomName(id: string, name: string) {
  const m = loadCustomNames()
  if (name.trim()) m[id] = name.trim(); else delete m[id]
  try { localStorage.setItem(NAME_KEY, JSON.stringify(m)) } catch { /* ignore */ }
}
export function displayName(p: Persona): string {
  return loadCustomNames()[p.id] ?? p.name
}

/** 按级别 + 基础实力生成五维数值 */
export function personaStats(p: Persona, level: Level): Stats {
  const band = level === 'novice' ? [30, 55] : level === 'intermediate' ? [52, 76] : [74, 96]
  const scale = (p.base / 100)
  const v = (jitter: number) => Math.round(band[0] + (band[1] - band[0]) * scale + (Math.random() * 2 - 1) * jitter)
  const c = (x: number) => Math.max(20, Math.min(99, x))
  return { depth: c(v(4)), strategy: c(v(4)), pace: c(v(6)), poi: c(v(5)), reflex: c(v(5)) }
}

export interface MatchPointsInput {
  format: 'wsda' | 'jwsd' | 'wsdc' | 'bp'
  /** 每位参赛者：名字、队伍/持方、队排名、个人总分 */
  entries: Array<{ name: string; rank: number; total: number; won: boolean }>
}

/** 计算本场积分变动并写回，返回变动映射 name -> delta */
export function applyMatchPoints(input: MatchPointsInput): Map<string, number> {
  const standings = loadStandings()
  const deltas = new Map<string, number>()
  for (const e of input.entries) {
    const pts = input.format === 'bp' ? [3, 2, 1, 0][e.rank - 1] ?? 0 : (e.won ? 3 : 0)
    const cur = standings[e.name] ?? { name: e.name, points: 0, rounds: 0, wins: 0, spk: 0 }
    cur.points += pts
    cur.rounds += 1
    cur.wins += e.won ? 1 : 0
    cur.spk = Math.round((cur.spk + e.total) * 10) / 10
    standings[e.name] = cur
    deltas.set(e.name, pts)
  }
  saveStandings(standings)
  return deltas
}

export function sortedStandings(userName: string): Standing[] {
  const s = loadStandings()
  const list = Object.values(s)
  if (!list.some(x => x.name === userName)) list.push({ name: userName, points: 0, rounds: 0, wins: 0, spk: 0, isUser: true })
  list.forEach(x => { x.isUser = x.name === userName })
  return list.sort((a, b) => b.points - a.points || b.spk - a.spk)
}

/* ---------------- 用户短板档案 ---------------- */

export interface WeakProfile { time: number; poi: number; mechanism: number; notes: number }
const WKEY = 'debate-weak-profile-v1'

export function loadWeakProfile(): WeakProfile {
  try { return { time: 0, poi: 0, mechanism: 0, notes: 0, ...JSON.parse(localStorage.getItem(WKEY) || '{}') } } catch { return { time: 0, poi: 0, mechanism: 0, notes: 0 } }
}
export function bumpWeakness(keys: Array<keyof WeakProfile>) {
  const p = loadWeakProfile()
  keys.forEach(k => (p[k] += 1))
  try { localStorage.setItem(WKEY, JSON.stringify(p)) } catch { /* ignore */ }
}
export function topWeaknesses(): Array<{ key: keyof WeakProfile; label: string; count: number }> {
  const p = loadWeakProfile()
  const map: Record<keyof WeakProfile, string> = { time: '时间管理', poi: 'POI 应对', mechanism: '机制展开深度', notes: '赛后记录习惯' }
  return (Object.keys(p) as Array<keyof WeakProfile>)
    .map(k => ({ key: k, label: map[k], count: p[k] }))
    .filter(x => x.count > 0)
    .sort((a, b) => b.count - a.count)
}
