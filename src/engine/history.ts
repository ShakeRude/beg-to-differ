/** 比赛历史档案：同题回放、短板趋势、自定义辩题导入、每日一题打卡 */
import { detectTheme } from './topics'
import type { FormatId, Level, Verdict } from './types'
import type { MotionEntry } from './motions'

export interface MatchRecord {
  id: string
  at: string // ISO 时间
  formatId: FormatId
  motion: string
  theme: string
  level: Level
  userSlots: string[]
  userTotal: number
  won: boolean
  winner: string
  weaknesses: string[]
  /** 观战学习模式（未占辩位、双方全 AI） */
  spectate: boolean
  /** 赛后复盘快照（评分单/比分/RFD/反馈），供历史页复盘展示 */
  verdict?: Verdict
  /** 是否有可下载录音（IndexedDB 持久化） */
  hasRecordings?: boolean
}

const HKEY = 'debate-history-v1'

export function loadHistory(): MatchRecord[] {
  try { return JSON.parse(localStorage.getItem(HKEY) || '[]') } catch { return [] }
}
function saveHistory(h: MatchRecord[]) {
  try { localStorage.setItem(HKEY, JSON.stringify(h)) } catch { /* ignore */ }
}
export function addRecord(r: Omit<MatchRecord, 'id' | 'at'>): MatchRecord {
  const rec: MatchRecord = { ...r, id: `m${Date.now()}`, at: new Date().toISOString() }
  const h = loadHistory()
  h.push(rec)
  saveHistory(h)
  return rec
}
export function clearHistory() { saveHistory([]) }

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** 同一道辩题的历史记录（按时间升序，不含 currentId） */
export function recordsForMotion(motion: string, excludeId?: string): MatchRecord[] {
  const n = norm(motion)
  return loadHistory().filter(r => norm(r.motion) === n && r.id !== excludeId)
}

/** 短板趋势：按比赛场次排列的短板出现次数（用于趋势图） */
export function weaknessTrend(): Array<{ i: number; label: string; time: number; poi: number; mechanism: number; notes: number; total: number }> {
  return loadHistory().map((r, i) => ({
    i,
    label: new Date(r.at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }),
    time: r.weaknesses.filter(w => w === 'time').length,
    poi: r.weaknesses.filter(w => w === 'poi').length,
    mechanism: r.weaknesses.filter(w => w === 'mechanism').length,
    notes: r.weaknesses.filter(w => w === 'notes').length,
    total: r.weaknesses.length,
  }))
}

/* ---------------- 自定义辩题导入 ---------------- */

const CKEY = 'debate-custom-motions-v1'

export function loadCustomMotions(): MotionEntry[] {
  try { return JSON.parse(localStorage.getItem(CKEY) || '[]') } catch { return [] }
}

/** 粘贴导入：每行一道，格式 “英文辩题 | 中文释义”（中文可省）。返回成功导入条数。 */
export function importCustomMotions(raw: string): number {
  const lines = raw.split('\n').map(l => l.trim()).filter(l => l.length > 5)
  if (lines.length === 0) return 0
  const existing = new Set([...loadCustomMotions()].map(m => norm(m.text)))
  const added: MotionEntry[] = []
  for (const line of lines) {
    const [en, zh] = line.split('|').map(s => s.trim())
    if (!en || existing.has(norm(en))) continue
    added.push({
      text: en, zh: zh || '（自定义辩题）',
      theme: detectTheme(en).id,
      source: '自定义导入',
      formats: ['wsda', 'jwsd', 'wsdc', 'bp'],
    })
    existing.add(norm(en))
  }
  if (added.length) {
    try { localStorage.setItem(CKEY, JSON.stringify([...loadCustomMotions(), ...added])) } catch { /* ignore */ }
  }
  return added.length
}

/* ---------------- 每日一题打卡 ---------------- */

export interface DailyState { lastDone: string; streak: number; total: number }
const DKEY = 'debate-daily-v1'

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function loadDaily(): DailyState {
  try { return { lastDone: '', streak: 0, total: 0, ...JSON.parse(localStorage.getItem(DKEY) || '{}') } } catch { return { lastDone: '', streak: 0, total: 0 } }
}

export function markDailyDone(): DailyState {
  const s = loadDaily()
  const today = todayStr()
  if (s.lastDone === today) return s
  const yesterday = new Date(Date.now() - 86400000)
  const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  const next: DailyState = { lastDone: today, streak: s.lastDone === yStr ? s.streak + 1 : 1, total: s.total + 1 }
  try { localStorage.setItem(DKEY, JSON.stringify(next)) } catch { /* ignore */ }
  return next
}

/** 今日辩题：按日期从题库确定性抽取（全体用户同一天同题） */
export function dailyMotion(bank: MotionEntry[]): MotionEntry {
  const today = todayStr()
  let hash = 0
  for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) >>> 0
  return bank[hash % bank.length]
}
