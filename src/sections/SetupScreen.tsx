import { useMemo, useState } from 'react'
import { FORMATS, LEVELS } from '../engine/formats'
import { motionsFor, THEME_NAMES } from '../engine/motions'
import { buildRoster } from '../engine/debaters'
import { saveCustomName, sortedStandings, TACTIC_NAMES, PERSONAS, displayName } from '../engine/leaderboard'
import { llmReady } from '../engine/llm'
import { volcReady } from '../engine/speech'
import { DebaterCard } from '../components/arena'
import Leaderboard from '../components/Leaderboard'
import Arsenal from '../components/Arsenal'
import SettingsModal from '../components/SettingsModal'
import type { FormatId, Level } from '../engine/types'

export interface GameConfig {
  formatId: FormatId
  motion: string
  level: Level
  userSlotIds: string[]
  userName: string
  coach: boolean
  panel: boolean
  /** 战术准备室：讨论时是否通报对方阵容情报与战术预警 */
  intel: boolean
  /** 对方是否会在你的 POI 窗口内起立提问（默认关闭） */
  incomingPoi: boolean
  /** 自选仿真选手：slotId → personaId */
  picks: Record<string, string>
  /** 观战学习模式：不担任任何辩手，正反双方全部由 AI 出场，全程旁听对辩 */
  spectate: boolean
}

export default function SetupScreen({ onStart, onDaily, onStats, onHistory }: {
  onStart: (c: GameConfig) => void
  onDaily: () => void
  onStats: () => void
  onHistory: () => void
}) {
  const [formatId, setFormatId] = useState<FormatId>('jwsd')
  const [level, setLevel] = useState<Level>('intermediate')
  const [userSlots, setUserSlots] = useState<string[]>(['prop2', 'prop-reply'])
  const [userName, setUserName] = useState('我')
  const [coach, setCoach] = useState(true)
  const [panel, setPanel] = useState(false)
  const [intel, setIntel] = useState(true)
  const [incomingPoi, setIncomingPoi] = useState(false)
  // 观战学习模式：不占辩位，双方全 AI，全程旁听
  const [spectate, setSpectate] = useState(false)
  const [mode, setMode] = useState<'random' | 'pick' | 'custom'>('random')
  const [motion, setMotion] = useState(() => {
    const list = motionsFor('jwsd')
    return list[Math.floor(Math.random() * list.length)].text
  })
  const [customMotion, setCustomMotion] = useState('')
  // 自定义辩题历史：最近用过的辩题存本机（最多 12 条，去重、最新在前），重开设置页点选即用
  const CUSTOM_MOTION_KEY = 'wbd-custom-motions'
  const [customHistory, setCustomHistory] = useState<string[]>(() => {
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_MOTION_KEY) ?? '[]')
      return Array.isArray(arr) ? arr.filter(m => typeof m === 'string' && m.trim()) : []
    } catch { return [] }
  })
  const persistHistory = (list: string[]) => {
    try { localStorage.setItem(CUSTOM_MOTION_KEY, JSON.stringify(list)) } catch { /* ignore */ }
  }
  // 注意：副作用必须同步执行、不能写进 setState 的 updater 里——
  // 点「开始」后 SetupScreen 会在同一批次渲染中卸载，updater 永不执行，localStorage 就不会被写入
  const pushCustomMotion = (m: string) => {
    const t = m.trim()
    if (!t) return
    const next = [t, ...customHistory.filter(x => x !== t)].slice(0, 12)
    persistHistory(next)
    setCustomHistory(next)
  }
  const removeCustomMotion = (m: string) => {
    const next = customHistory.filter(x => x !== m)
    persistHistory(next)
    setCustomHistory(next)
  }
  const clearCustomHistory = () => {
    persistHistory([])
    setCustomHistory([])
  }
  const [themeFilter, setThemeFilter] = useState<string | undefined>(undefined)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [namesVersion, setNamesVersion] = useState(0)
  const [showBoard, setShowBoard] = useState(false)
  const [showArsenal, setShowArsenal] = useState(false)
  const [picks, setPicks] = useState<Record<string, string>>({})
  // 引擎与语音设置收进弹窗（⚙），配置自动持久化在本浏览器
  const [showSettings, setShowSettings] = useState(false)
  // 首页极简：点击赛制卡片后才展开完整赛前设置
  const [formatChosen, setFormatChosen] = useState(false)

  const format = FORMATS.find(f => f.id === formatId)!
  const motions = motionsFor(formatId)
  const themesInFormat = [...new Set(motions.map(m => m.theme))]
  const pickList = motionsFor(formatId, themeFilter).filter(m =>
    !search.trim() || m.text.toLowerCase().includes(search.trim().toLowerCase()) || m.zh.includes(search.trim()))
  const effectiveMotion = mode === 'custom' ? customMotion.trim() : motion
  const selectable = format.slots.filter(s => s.userSelectable)

  const changeFormat = (id: FormatId) => {
    setFormatId(id)
    setFormatChosen(true)
    setUserSlots([])
    setThemeFilter(undefined)
    setPicks({})
    const list = motionsFor(id)
    setMotion(list[Math.floor(Math.random() * list.length)].text)
    if (mode === 'pick') setMode('random')
  }
  const reroll = () => {
    const pool = motions.filter(m => m.text !== motion)
    setMotion((pool.length ? pool : motions)[Math.floor(Math.random() * (pool.length ? pool.length : motions.length))].text)
  }

  const toggleSlot = (id: string) =>
    setUserSlots(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const replyInvalid = useMemo(() => {
    for (const id of userSlots) {
      if (id.endsWith('reply')) {
        const side = id.startsWith('prop') ? 'prop' : 'opp'
        if (!userSlots.some(x => x === `${side}1` || x === `${side}2`)) return true
      }
    }
    return false
  }, [userSlots])

  const roster = useMemo(
    () => buildRoster(format, level, userSlots, userName || '我', picks),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formatId, level, userSlots, userName, namesVersion, picks],
  )

  const valid = (userSlots.length > 0 || spectate) && !replyInvalid && effectiveMotion.length > 3

  const confirmRename = (personaId: string) => {
    saveCustomName(personaId, renameValue)
    setEditingId(null)
    setRenameValue('')
    setNamesVersion(v => v + 1)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      {/* 首页极简：仅 4 种赛制 + 设置入口，其余功能全部收进「⚙ 设置」 */}
      <section>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FORMATS.map(f => (
            <button key={f.id} onClick={() => changeFormat(f.id)}
              className={`rounded-xl border p-4 text-left transition hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer ${formatId === f.id && formatChosen ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
              <div className="font-display font-bold">{f.name}</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">{f.nameEn}</div>
              <div className="mt-2 text-xs leading-relaxed text-muted-foreground">{f.desc}</div>
            </button>
          ))}
          <button onClick={() => setShowSettings(true)}
            className="rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/60 cursor-pointer">
            <div className="font-display font-bold text-primary">⚙ 设置</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${llmReady() ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                {llmReady() ? '🌐 在线 AI' : '📦 内置引擎'}
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${volcReady() ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                {volcReady() ? '🎙 真人语音' : '🔈 浏览器语音'}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">语速 · 中文字幕 · 每日一题 · 弹药库 · 数据中心</p>
          </button>
        </div>
        {formatChosen && (
          <div className="mt-3 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground space-y-1">
            {format.notes.map((n, i) => <p key={i}>· {n}</p>)}
            <p>· 评分规则：{format.scoringDesc.join('；')}</p>
          </div>
        )}
        {!formatChosen && (
          <p className="mt-4 rounded-lg border border-dashed border-border bg-card/50 p-4 text-center text-sm text-muted-foreground">
            点击上方一个赛制卡片，展开完整赛前设置（辩题 → 级别 → 辩位 → 选手阵容 → 战术开关 → 开赛）
          </p>
        )}
      </section>

      {/* 比赛历史：任何时候都可见——回看过往每场的赛后复盘与录音 */}
      <section>
        <button onClick={onHistory}
          className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-foreground transition hover:border-primary/60 hover:text-primary cursor-pointer">
          🗂 比赛历史 <span className="text-xs text-muted-foreground">回看过往每场的赛后复盘与录音</span>
        </button>
      </section>

      {showArsenal && <Arsenal motion={effectiveMotion} onClose={() => setShowArsenal(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} onDaily={onDaily} onStats={onStats} onArsenal={() => setShowArsenal(true)} />}

      {formatChosen && (<>
      {/* 辩题 */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-primary">第二步 · 确定辩题 <span className="text-xs font-normal text-muted-foreground">（辩题库收录 {motions.length} 道本赛制真题，来自外研社杯 / WSDC / WSDA / NHSDLC 等官方赛题）</span></h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['random', 'pick', 'custom'] as const).map(m => (
            <button key={m} onClick={() => {
              setMode(m)
              // 切到自定义模式且输入框为空时，自动填入最近用过的辩题
              if (m === 'custom' && !customMotion.trim() && customHistory.length) setCustomMotion(customHistory[0])
            }}
              className={`h-10 rounded-md border px-4 text-sm transition cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${mode === m ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:border-primary/50'}`}>
              {m === 'random' ? '🎲 随机抽题' : m === 'pick' ? '📚 分类题库选题' : '✏️ 自定义辩题'}
            </button>
          ))}
          {mode === 'random' && (
            <button onClick={reroll} className="h-10 rounded-md border border-border bg-card px-4 text-sm hover:border-primary/50 cursor-pointer">换一题</button>
          )}
        </div>

        {mode === 'pick' && (
          <div className="mt-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setThemeFilter(undefined)}
                className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${!themeFilter ? 'border-primary bg-primary/15 text-primary font-semibold' : 'border-border text-muted-foreground hover:border-primary/50'}`}>
                全部主题
              </button>
              {themesInFormat.map(t => (
                <button key={t} onClick={() => setThemeFilter(t)}
                  className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${themeFilter === t ? 'border-primary bg-primary/15 text-primary font-semibold' : 'border-border text-muted-foreground hover:border-primary/50'}`}>
                  {THEME_NAMES[t] ?? t}（{motions.filter(m => m.theme === t).length}）
                </button>
              ))}
            </div>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索辩题关键词（中英文均可）"
              className="mt-3 h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
            <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {pickList.map(m => (
                <button key={m.text} onClick={() => setMotion(m.text)}
                  className={`w-full rounded-lg border p-3 text-left transition cursor-pointer ${motion === m.text ? 'border-primary bg-primary/10' : 'border-border/60 hover:border-primary/50'}`}>
                  <div className="font-en-display text-sm font-semibold leading-snug">{m.text}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{m.zh}</span>
                    <span className="rounded border border-border px-1.5 py-0.5">{THEME_NAMES[m.theme] ?? m.theme}</span>
                    <span className="rounded border border-border px-1.5 py-0.5">来源：{m.source}</span>
                  </div>
                </button>
              ))}
              {pickList.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">没有匹配的辩题，换个关键词或主题试试。</p>}
            </div>
          </div>
        )}
        {mode === 'custom' && (
          <>
            <input value={customMotion} onChange={e => setCustomMotion(e.target.value)} placeholder="输入英文辩题，如 THW ban junk food in schools"
              className="mt-2 h-11 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
            {/* 历史面板始终显示：空态给出引导，避免「功能像不存在」的困惑 */}
            <div className="mt-2.5 rounded-xl border border-border bg-card/60 p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted-foreground">📋 最近用过的辩题（点选即填入）</p>
                {customHistory.length > 0 && (
                  <button onClick={clearCustomHistory} className="text-[11px] text-muted-foreground hover:text-red-300 cursor-pointer">清空历史</button>
                )}
              </div>
              {customHistory.length > 0 ? (
                <div className="mt-2 space-y-1">
                  {customHistory.map(m => (
                    <div key={m} className="group flex items-center gap-1.5 rounded-md border border-border/70 bg-background/50 px-2.5 py-1.5 hover:border-primary/40">
                      <button onClick={() => setCustomMotion(m)} className="min-w-0 flex-1 text-left">
                        <span className="font-en-display block text-sm font-semibold leading-snug">{m}</span>
                      </button>
                      <button onClick={() => removeCustomMotion(m)} title="删除这条"
                        className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:text-red-300 cursor-pointer">✕</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  还没有历史记录。用自定义辩题打完一场（点「开始」）后，这里会自动记下你用过的辩题，下次点选即用、不再重输。
                </p>
              )}
            </div>
          </>
        )}
        <p className="mt-3 rounded-md bg-secondary/60 px-3 py-2 text-sm">
          本场辩题：<span className="font-en-display font-semibold text-primary">{effectiveMotion || '（尚未输入）'}</span>
          {mode !== 'custom' && <span className="ml-2 text-muted-foreground">{motions.find(m => m.text === motion)?.zh}</span>}
        </p>
      </section>

      {/* 水平级别 */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-primary">第三步 · 仿真选手水平</h2>
        <p className="mt-1 text-xs text-muted-foreground">正反双方所有仿真辩手（你的队友与对手）都按该级别生成，影响其论证深度、策略、语速、POI 与即兴反应，以及调用的知识弹药深度。</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {LEVELS.map(l => (
            <button key={l.id} onClick={() => setLevel(l.id)}
              className={`rounded-xl border p-4 text-left transition hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer ${level === l.id ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
              <div className="font-display font-bold">{l.name}</div>
              <div className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{l.desc}</div>
            </button>
          ))}
        </div>
      </section>

      {/* 参赛方式：上场比赛 / 观战学习 */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-primary">第四步 · 参赛方式</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <button onClick={() => setSpectate(false)}
            className={`rounded-xl border p-4 text-left transition hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer ${!spectate ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
            <div className="font-display font-bold">🎤 上场比赛</div>
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">担任以下辩位，与仿真辩手同台对辩。</div>
          </button>
          <button onClick={() => { setSpectate(true); setUserSlots([]) }}
            className={`rounded-xl border p-4 text-left transition hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer ${spectate ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
            <div className="font-display font-bold">🎧 观战学习</div>
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">不担任任何辩手：正反双方全部由 AI 辩手出场，盘问与 POI 全自动进行，你全程旁听完整对辩，赛后照常获得裁判复盘——适合学习高水平攻防。</div>
          </button>
        </div>

        {!spectate && (<>
        <h3 className="mt-5 font-display text-sm font-bold text-primary">选择你的辩位</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatId === 'wsda' ? '一对一赛制：选择你代表的持方，对方由仿真辩手担任。'
            : formatId === 'bp' ? 'BP 赛制：选择你担任的角色，你的搭档与其余三队全部由仿真辩手担任。'
              : '可多选（例如“正方二辩 + 正方 Reply”）。其余辩位自动匹配仿真选手。Reply 只能由一辩或二辩担任。'}
        </p>
        {formatId === 'wsda' ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(['prop', 'opp'] as const).map(side => {
              const ids = selectable.filter(s => s.side === side).map(s => s.id)
              const active = ids.length > 0 && ids.every(id => userSlots.includes(id))
              return (
                <button key={side} onClick={() => setUserSlots(active ? [] : ids)}
                  className={`rounded-xl border p-4 text-left transition hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer ${active ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
                  <div className="font-display font-bold">{side === 'prop' ? '我是正方 PRO' : '我是反方 CON'}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{side === 'prop' ? '支持辩题：立论 → 盘问反方 → 驳论 → 小结' : '反对辩题：盘问正方 → 立论 → 驳论 → 小结'}</div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {selectable.map(sl => {
              const active = userSlots.includes(sl.id)
              const disabled = sl.id.endsWith('reply') && !active &&
                !userSlots.some(x => x === `${sl.side}1` || x === `${sl.side}2`)
              return (
                <button key={sl.id} onClick={() => !disabled && toggleSlot(sl.id)} disabled={disabled}
                  className={`rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-ring ${active ? 'border-primary bg-primary/10' : 'border-border bg-card'} ${disabled ? 'opacity-40 cursor-not-allowed' : 'hover:border-primary/60 cursor-pointer'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold">{sl.label}</span>
                    {active && <span className="text-primary text-sm">✓</span>}
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{sl.duty}</div>
                </button>
              )
            })}
          </div>
        )}
        {replyInvalid && <p className="mt-2 text-xs text-red-400">Reply 只能由本队一辩或二辩担任——请先选择同方的「一辩」或「二辩」。</p>}
        </>)}
        {spectate && (
          <p className="mt-4 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3 text-xs leading-relaxed text-primary">
            🎧 观战模式已开启：下方名单即本场全部 AI 辩手。比赛开始后无需任何操作，可点击「快进 ⏩」跳过当前发言、点左侧发言顺序跳转环节。
          </p>
        )}
      </section>

      {/* 选手名单 */}
      {(userSlots.length > 0 || spectate) && !replyInvalid && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-bold text-primary">本场选手名单 <span className="text-xs font-normal text-muted-foreground">（已按「{LEVELS.find(l => l.id === level)?.name}」级别生成 · 点 ✎ 改名 · 下拉按风格自选队友与对手）</span></h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {selectable.map(sl => {
              const d = roster.find(r => r.slotId === sl.id)
              if (!d) return null
              const usedElsewhere = new Set(roster.filter(r => r.slotId !== sl.id && r.personaId).map(r => r.personaId))
              return (
                <div key={sl.id} className="relative">
                  <DebaterCard name={d.name} roleLabel={sl.label} roleEn={sl.roleEn} side={sl.side} team={formatId === 'bp' ? sl.team : undefined} stats={d.stats} isUser={d.isUser} tacticLabel={d.tactic ? TACTIC_NAMES[d.tactic] : undefined} styleLabel={d.styleTag} />
                  {d.personaId && (
                    <button onClick={() => { setEditingId(editingId === d.personaId ? null : d.personaId!); setRenameValue('') }}
                      className="absolute right-2 top-2 rounded border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">
                      ✎ 改名
                    </button>
                  )}
                  {editingId === d.personaId && (
                    <div className="mt-1.5 flex gap-1.5">
                      <input autoFocus value={renameValue} onChange={e => setRenameValue(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && confirmRename(d.personaId!)}
                        placeholder="输入真实对手名字，留空恢复默认" maxLength={20}
                        className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-2 focus-visible:outline-ring" />
                      <button onClick={() => confirmRename(d.personaId!)} className="h-8 rounded-md bg-primary px-3 text-xs font-bold text-primary-foreground cursor-pointer">确定</button>
                    </div>
                  )}
                  {!d.isUser && d.personaId && (
                    <select
                      value={d.personaId}
                      onChange={e => setPicks(p => ({ ...p, [sl.id]: e.target.value }))}
                      title="按风格标签自由组队：为这个辩位选择仿真选手"
                      className="mt-1.5 h-8 w-full rounded-md border border-input bg-background px-2 text-[11px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring cursor-pointer">
                      {PERSONAS.filter(p => p.id === d.personaId || !usedElsewhere.has(p.id)).map(p => (
                        <option key={p.id} value={p.id}>{displayName(p)} · {p.style}</option>
                      ))}
                    </select>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* 赛前辅导 + 裁判团 + 战术准备室 + 对方 POI 开关（观战模式下仅保留裁判团） */}
      <section className={`mt-8 grid gap-3 sm:grid-cols-2 ${spectate ? 'lg:grid-cols-1' : 'lg:grid-cols-4'}`}>
        {!spectate && (
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-primary">赛前辅导（可选）</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                开启后，教练将在讨论前用苏格拉底式提问带你对这道题做一轮思辨训练：破题 → 利益相关者 → 立场对抗 → 机制深挖 → 反驳预演 → 权衡交锋。
                教练只提问、不给答案；并会针对你过往复盘中暴露的短板插入矫正训练。
              </p>
            </div>
            <button onClick={() => setCoach(c => !c)} role="switch" aria-checked={coach}
              className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${coach ? 'bg-primary' : 'bg-secondary border border-border'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${coach ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
        </div>
        )}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-primary">淘汰赛裁判团（可选）</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                开启后由 3 人裁判团独立打分：技术流 / 表现派 / 均衡型三种判准倾向，多数决裁定胜负——可能出现 2-1 分歧票，还原真实淘汰赛判罚。
              </p>
            </div>
            <button onClick={() => setPanel(p => !p)} role="switch" aria-checked={panel}
              className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${panel ? 'bg-primary' : 'bg-secondary border border-border'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${panel ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
        </div>
        {!spectate && (<>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-primary">战术准备室（可选）</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                开启后，赛前讨论中队友会通报对方阵容情报（风格 + 战术倾向），并针对定义战 / 铺阵型 / POI 侵略型等打法给出具体应对建议。
              </p>
            </div>
            <button onClick={() => setIntel(i => !i)} role="switch" aria-checked={intel}
              className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${intel ? 'bg-primary' : 'bg-secondary border border-border'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${intel ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-primary">对方 POI 干扰（默认关）</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                默认关闭：你发言时对方不会起立打断。勾选后还原真实赛制——对方将在你的 POI 窗口内起立提问，由你决定接受或摆手拒绝。
              </p>
            </div>
            <button onClick={() => setIncomingPoi(v => !v)} role="switch" aria-checked={incomingPoi}
              className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${incomingPoi ? 'bg-primary' : 'bg-secondary border border-border'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${incomingPoi ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
        </div>
        </>)}
      </section>

      {/* 积分榜 */}
      <section className="mt-8">
        <button onClick={() => setShowBoard(s => !s)}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary cursor-pointer">
          <span>{showBoard ? '▾' : '▸'}</span> 查看选手积分榜
        </button>
        {showBoard && (
          <div className="mt-3">
            <Leaderboard standings={sortedStandings(userName || '我')} userName={userName || '我'} />
          </div>
        )}
      </section>

      {/* 开始 */}
      <section className="mt-10 flex flex-col items-start gap-3 sm:flex-row sm:items-end">
        {!spectate && (
          <div>
            <label className="text-xs text-muted-foreground">你的署名（用于裁判复盘与积分榜）</label>
            <input value={userName} onChange={e => setUserName(e.target.value)} maxLength={12}
              className="mt-1 block h-11 w-48 rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
          </div>
        )}
        <button disabled={!valid}
          onClick={() => {
            if (mode === 'custom') pushCustomMotion(effectiveMotion)
            onStart({ formatId, motion: effectiveMotion, level, userSlotIds: spectate ? [] : userSlots, userName: userName || '我', coach: spectate ? false : coach, panel, intel: spectate ? false : intel, incomingPoi: spectate ? false : incomingPoi, picks, spectate })
          }}
          className="h-12 rounded-lg bg-primary px-8 font-display text-base font-bold text-primary-foreground transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-ring">
          {spectate ? '开始观战：直接进入比赛 →' : coach ? '公布辩题，先上赛前辅导 →' : '公布辩题，开始 15 分钟准备 →'}
        </button>
        {!valid && userSlots.length === 0 && !spectate && <span className="text-xs text-red-400">请先选择你的辩位</span>}
      </section>
      </>)}
    </div>
  )
}
