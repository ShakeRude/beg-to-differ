import type { Standing } from '../engine/leaderboard'

interface Props {
  standings: Standing[]
  /** 本场积分变动（name -> delta），设置页预览时可为空 */
  deltas?: Map<string, number>
  userName: string
}

/** 选手积分榜：按赛制积分规则累计，用户行金色高亮 */
export default function Leaderboard({ standings, deltas, userName }: Props) {
  if (standings.length === 0) {
    return <p className="text-sm text-muted-foreground">还没有比赛记录。完成第一场模拟赛后，这里会显示所有选手的积分排名。</p>
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[540px] text-sm">
        <thead>
          <tr className="border-b border-border bg-secondary/50 text-left text-xs text-muted-foreground">
            <th className="px-3 py-2 w-12">#</th>
            <th className="px-3 py-2">选手</th>
            <th className="px-3 py-2">积分</th>
            <th className="px-3 py-2">场次</th>
            <th className="px-3 py-2">胜场</th>
            <th className="px-3 py-2">辩手总分</th>
            {deltas && <th className="px-3 py-2">本场变动</th>}
          </tr>
        </thead>
        <tbody>
          {standings.map((s, i) => {
            const delta = deltas?.get(s.name)
            return (
              <tr key={s.name}
                className={`border-b border-border/50 ${s.isUser ? 'bg-primary/10 ring-1 ring-inset ring-primary/60' : ''}`}>
                <td className="px-3 py-2 font-display font-bold text-primary">{i + 1}</td>
                <td className="px-3 py-2 font-semibold">
                  {s.name}
                  {s.isUser && <span className="ml-1.5 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">你</span>}
                </td>
                <td className="px-3 py-2 font-display font-bold tabular-nums text-primary">{s.points}</td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{s.rounds}</td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{s.wins}</td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{s.spk}</td>
                {deltas && (
                  <td className="px-3 py-2">
                    {delta !== undefined
                      ? <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${delta > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-secondary text-muted-foreground'}`}>{delta > 0 ? `+${delta}` : delta}</span>
                      : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-[11px] text-muted-foreground border-t border-border/50">
        积分规则：WSDA / JWSD / WSDC 胜场 +3 分；BP 按队伍排名 3-2-1-0 分。同分时以累计辩手总分（speaker points）决胜。{userName ? '' : ''}
      </p>
    </div>
  )
}
