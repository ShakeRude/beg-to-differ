import { fmt } from '../hooks/useCountdown'
import type { Stats } from '../engine/types'

export function TimerRing({ remain, total, size = 200, danger = false, label }: { remain: number; total: number; size?: number; danger?: boolean; label?: string }) {
  const r = size / 2 - 12
  const c = 2 * Math.PI * r
  const frac = total > 0 ? Math.max(0, Math.min(1, remain / total)) : 0
  const urgent = danger || remain <= 30
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="timer-ring-svg -rotate-90" width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(155 10% 20%)" strokeWidth="8" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={urgent ? 'hsl(4 62% 55%)' : 'hsl(42 52% 54%)'}
          strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className={`font-display font-bold tabular-nums ${urgent ? 'text-red-400' : 'text-foreground'}`} style={{ fontSize: size / 4.6 }}>
          {fmt(remain)}
        </div>
        {label && <div className="text-xs text-muted-foreground mt-0.5">{label}</div>}
      </div>
    </div>
  )
}

export function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-14 shrink-0 text-muted-foreground">{label}</span>
      <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <span className="w-7 text-right tabular-nums text-muted-foreground">{value}</span>
    </div>
  )
}

export const STAT_LABELS: Array<[keyof Stats, string]> = [
  ['depth', '认知深度'],
  ['strategy', '策略水平'],
  ['pace', '语速语流'],
  ['poi', 'POI 能力'],
  ['reflex', '即兴反应'],
]

const AVATAR_COLORS = ['#b08d2e', '#5b8c5a', '#8c6bb1', '#c1666b', '#4d7ea8', '#a85751', '#6b8f71', '#b5673f', '#7a6c9e', '#3f8e8c']

/** 选手头像：颜色按名字稳定派生；发言时带声波动画 */
export function SpeakerAvatar({ name, speaking = false, size = 44 }: { name: string; speaking?: boolean; size?: number }) {
  const initials = name.split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase() || '辩'
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const color = AVATAR_COLORS[h % AVATAR_COLORS.length]
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.36) }}>
      {speaking && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40" style={{ background: color }} />}
      <span className="relative">{initials}</span>
      {speaking && (
        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] text-white">🎙</span>
      )}
    </span>
  )
}

export function DebaterCard({ name, roleLabel, roleEn, side, stats, isUser, team, tacticLabel, styleLabel }: {
  name: string; roleLabel: string; roleEn: string; side: string; stats: Stats; isUser: boolean; team?: string; tacticLabel?: string; styleLabel?: string
}) {
  return (
    <div className={`rounded-lg border p-3 ${isUser ? 'border-primary bg-primary/5' : 'border-border bg-card'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display font-bold truncate">{name}{isUser && <span className="ml-1.5 rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground align-middle">你</span>}</div>
          <div className="text-xs text-muted-foreground truncate">{roleLabel} · {roleEn}</div>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${side === 'prop' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
          {team ?? (side === 'prop' ? '正方' : '反方')}
        </span>
      </div>
      {(tacticLabel || styleLabel) && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {styleLabel && <span className="rounded border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-300">🎭 {styleLabel}</span>}
          {tacticLabel && <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">⚔ {tacticLabel}</span>}
        </div>
      )}
      <div className="mt-2 space-y-1">
        {STAT_LABELS.map(([k, zh]) => <StatBar key={k} label={zh} value={stats[k]} />)}
      </div>
    </div>
  )
}
