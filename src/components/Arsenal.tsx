import { useMemo, useState } from 'react'
import { COMPENDIUM, COMPENDIUM_THEMES, compendiumHitsForMotion, type CompendiumEntry } from '../engine/knowledge'

/** 弹药库图鉴：可浏览的大类主题框架 + 细分专题弹药（反驳/案例/数据/权衡/教练追问） */
export default function Arsenal({ motion, onClose }: { motion: string; onClose: () => void }) {
  const [themeId, setThemeId] = useState<string | undefined>(undefined)
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  const hits = useMemo(() => new Set(motion.trim().length > 3 ? compendiumHitsForMotion(motion) : []), [motion])

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return COMPENDIUM.filter(e => {
      if (themeId && e.themeId !== themeId) return false
      if (!q) return true
      const hay = [e.name, ...e.rebuttals, ...e.cases, ...e.data, ...e.weighing, ...e.coachProbes].join('\n').toLowerCase()
      return hay.includes(q)
    })
  }, [themeId, search])

  // 命中的条目排最前
  const sorted = useMemo(() =>
    [...list].sort((a, b) => Number(hits.has(b.id)) - Number(hits.has(a.id)) || (a.kind === b.kind ? 0 : a.kind === 'theme' ? -1 : 1)),
    [list, hits])

  const themeCount = COMPENDIUM.filter(e => e.kind === 'theme').length
  const subCount = COMPENDIUM.filter(e => e.kind === 'sub').length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-card shadow-2xl"
        onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div>
            <h2 className="font-display text-lg font-bold text-primary">🧰 弹药库图鉴</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {themeCount} 个大类主题框架 + {subCount} 个细分专题弹药 · 仿真选手的反驳、案例、数据与权衡全部来自这里
              {hits.size > 0 && <span className="ml-1 text-primary">· 已按本场辩题高亮 {hits.size} 组命中弹药</span>}
            </p>
          </div>
          <button onClick={onClose}
            className="h-8 w-8 shrink-0 rounded-md border border-border text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">✕</button>
        </div>

        {/* 主题筛选 + 搜索 */}
        <div className="border-b border-border p-4 pb-3">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setThemeId(undefined)}
              className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${!themeId ? 'border-primary bg-primary/15 text-primary font-semibold' : 'border-border text-muted-foreground hover:border-primary/50'}`}>
              全部
            </button>
            {COMPENDIUM_THEMES.map(t => {
              const n = COMPENDIUM.filter(e => e.themeId === t.id).length
              if (!n) return null
              return (
                <button key={t.id} onClick={() => setThemeId(t.id)}
                  className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${themeId === t.id ? 'border-primary bg-primary/15 text-primary font-semibold' : 'border-border text-muted-foreground hover:border-primary/50'}`}>
                  {t.name}（{n}）
                </button>
              )
            })}
          </div>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="搜索弹药内容，如「核废料」「再犯率」「无知之幕」"
            className="mt-3 h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
        </div>

        {/* 条目列表 */}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
          {sorted.map(e => (
            <ArsenalCard key={e.id} entry={e} hit={hits.has(e.id)}
              open={openId === e.id} onToggle={() => setOpenId(openId === e.id ? null : e.id)} />
          ))}
          {sorted.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">没有匹配的弹药条目，换个关键词试试。</p>}
        </div>

        <p className="border-t border-border px-4 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
          使用建议：赛前翻到本场辩题命中的专题，记住 1 个案例 + 1 组数据 + 1 条权衡框架；比赛中仿真选手也会调用同一弹药库——你看到的，就是他们可能打出来的牌。
        </p>
      </div>
    </div>
  )
}

function ArsenalCard({ entry, hit, open, onToggle }: { entry: CompendiumEntry; hit: boolean; open: boolean; onToggle: () => void }) {
  const total = entry.rebuttals.length + entry.cases.length + entry.data.length + entry.weighing.length + entry.coachProbes.length
  return (
    <div className={`rounded-xl border transition ${hit ? 'border-primary/70 bg-primary/5' : 'border-border bg-background/40'}`}>
      <button onClick={onToggle} className="flex w-full items-center justify-between gap-3 p-3 text-left cursor-pointer">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold">{entry.name}</span>
            {hit && <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">🎯 本场命中</span>}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {total} 条弹药 · 反驳 {entry.rebuttals.length} · 案例 {entry.cases.length} · 数据 {entry.data.length} · 权衡 {entry.weighing.length}
            {entry.coachProbes.length > 0 && ` · 教练追问 ${entry.coachProbes.length}`}
          </div>
        </div>
        <span className={`shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-border/60 p-3">
          <Section icon="🛡" title="反驳弹药" items={entry.rebuttals} />
          <Section icon="📌" title="案例弹药" items={entry.cases} />
          <Section icon="📊" title="数据弹药" items={entry.data} />
          <Section icon="⚖️" title="权衡框架" items={entry.weighing} />
          {entry.coachProbes.length > 0 && <Section icon="🧭" title="教练苏格拉底追问" items={entry.coachProbes} />}
        </div>
      )}
    </div>
  )
}

function Section({ icon, title, items }: { icon: string; title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="text-xs font-bold text-primary">{icon} {title}</h3>
      <ul className="mt-1 space-y-1">
        {items.map((it, i) => (
          <li key={i} className="text-xs leading-relaxed text-foreground/85">· {it}</li>
        ))}
      </ul>
    </div>
  )
}
