import { useMemo, useState } from 'react'
import { importCustomMotions, loadCustomMotions, loadHistory, weaknessTrend, clearHistory } from '../engine/history'
import { FORMATS } from '../engine/formats'
import { THEME_NAMES } from '../engine/motions'

const WEAK_META: Array<{ key: 'time' | 'poi' | 'mechanism' | 'notes'; label: string; color: string }> = [
  { key: 'time', label: '时间管理', color: '#f59e0b' },
  { key: 'poi', label: 'POI 应对', color: '#38bdf8' },
  { key: 'mechanism', label: '机制深度', color: '#f472b6' },
  { key: 'notes', label: '记录习惯', color: '#a3a380' },
]

/** 数据中心：短板趋势图 · 比赛历史 · 题库扩充 */
export default function StatsScreen({ onBack }: { onBack: () => void }) {
  const [importText, setImportText] = useState('')
  const [importMsg, setImportMsg] = useState('')
  const [version, setVersion] = useState(0)

  const history = useMemo(() => loadHistory(), [version]) // eslint-disable-line react-hooks/exhaustive-deps
  const trend = useMemo(() => weaknessTrend(), [version]) // eslint-disable-line react-hooks/exhaustive-deps
  const customCount = loadCustomMotions().length

  const doImport = () => {
    const n = importCustomMotions(importText)
    setImportMsg(n > 0 ? `✓ 成功导入 ${n} 道辩题（自动完成主题分类），已并入选题题库` : '没有可导入的新辩题（可能为空或与已有题目重复）')
    if (n > 0) setImportText('')
    setVersion(v => v + 1)
  }

  /* ---- 趋势图几何 ---- */
  const W = 720, H = 200, PAD = 28
  const maxV = Math.max(2, ...trend.map(t => Math.max(t.time, t.poi, t.mechanism, t.notes)))
  const x = (i: number) => PAD + (trend.length <= 1 ? W / 2 - PAD : (i / (trend.length - 1)) * (W - PAD * 2))
  const y = (v: number) => H - PAD - (v / maxV) * (H - PAD * 2)

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-black text-primary">📊 数据中心</h2>
        <button onClick={onBack} className="rounded-full border border-border px-4 py-1.5 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground cursor-pointer">← 返回设置</button>
      </div>

      {/* 短板趋势 */}
      <section className="mt-5 rounded-xl border border-border bg-card p-5">
        <h3 className="font-display text-lg font-bold text-primary">短板趋势图</h3>
        <p className="mt-1 text-xs text-muted-foreground">每场比赛后裁判标记的短板次数。曲线向下走，说明矫正训练在起作用。</p>
        {trend.length >= 2 ? (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full">
              {[0, 1, 2].map(g => (
                <line key={g} x1={PAD} x2={W - PAD} y1={y(g)} y2={y(g)} stroke="currentColor" className="text-border" strokeWidth="1" strokeDasharray="4 4" />
              ))}
              {WEAK_META.map(m => (
                <g key={m.key}>
                  <polyline
                    fill="none" stroke={m.color} strokeWidth="2.5" strokeLinejoin="round"
                    points={trend.map(t => `${x(t.i)},${y(t[m.key])}`).join(' ')} />
                  {trend.map(t => <circle key={t.i} cx={x(t.i)} cy={y(t[m.key])} r="3.5" fill={m.color} />)}
                </g>
              ))}
              {trend.map(t => (
                <text key={t.i} x={x(t.i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground" fontSize="10">{t.label}</text>
              ))}
            </svg>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {WEAK_META.map(m => (
                <span key={m.key} className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />{m.label}
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-4 rounded-lg bg-secondary/50 p-4 text-sm text-muted-foreground">
            完成至少 2 场正式模拟赛后，这里会画出你的短板变化曲线。当前已有 {trend.length} 场记录。
          </p>
        )}
      </section>

      {/* 比赛历史 */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-primary">比赛历史（{history.length} 场）</h3>
          {history.length > 0 && (
            <button onClick={() => { if (window.confirm('确定清空所有比赛历史？积分榜不受影响。')) { clearHistory(); setVersion(v => v + 1) } }}
              className="text-xs text-muted-foreground hover:text-red-400 cursor-pointer">清空历史</button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">还没有比赛记录。打完第一场后，这里会留下完整档案。</p>
        ) : (
          <div className="mt-3 space-y-2">
            {[...history].reverse().map(r => (
              <div key={r.id} className="rounded-lg border border-border/60 bg-background/50 p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground">{new Date(r.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="rounded border border-border px-1.5 py-0.5">{FORMATS.find(f => f.id === r.formatId)?.name ?? r.formatId}</span>
                  <span className="rounded border border-border px-1.5 py-0.5">{THEME_NAMES[r.theme] ?? r.theme}</span>
                  <span className={`rounded px-1.5 py-0.5 font-bold ${r.won ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>{r.won ? '胜' : '负'}</span>
                  <span className="tabular-nums text-muted-foreground">个人分 {r.userTotal}</span>
                </div>
                <p className="mt-1.5 font-en-display text-sm font-semibold leading-snug">{r.motion}</p>
                {r.weaknesses.length > 0 && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    本场短板：{[...new Set(r.weaknesses)].map(w => WEAK_META.find(m => m.key === w)?.label ?? w).join('、')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 题库扩充 */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h3 className="font-display text-lg font-bold text-primary">题库扩充 <span className="text-xs font-normal text-muted-foreground">（当前自定义辩题 {customCount} 道）</span></h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          新赛季官方辩题公布后，粘贴到下面即可并入题库：每行一道，格式为 <code className="rounded bg-secondary px-1">英文辩题 | 中文释义</code>（中文可省略）。系统会自动识别主题分类，并在设置页的选题列表中显示「自定义导入」来源标签。
        </p>
        <textarea value={importText} onChange={e => setImportText(e.target.value)} rows={4}
          placeholder={'THW ban homework in primary schools | 应禁止小学布置家庭作业\nTHBT zoos do more harm than good'}
          className="mt-3 w-full rounded-md border border-input bg-background p-3 font-mono text-xs leading-relaxed focus-visible:outline-2 focus-visible:outline-ring" />
        <div className="mt-2 flex items-center gap-3">
          <button onClick={doImport} disabled={importText.trim().length < 6}
            className="h-10 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-40 cursor-pointer">
            导入题库
          </button>
          {importMsg && <span className="text-xs text-muted-foreground">{importMsg}</span>}
        </div>
      </section>
    </div>
  )
}
