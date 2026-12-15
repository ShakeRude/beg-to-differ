import { useEffect, useMemo } from 'react'
import type { FormatDef, SpeechRecord, Verdict } from '../engine/types'
import type { SpeechRecording } from '../engine/speech'
import type { Standing } from '../engine/leaderboard'
import type { MatchRecord } from '../engine/history'
import { speak, stopSpeak, getBeepGapB64 } from '../engine/speech'
import { ZhToggle, ZhText } from '../components/Bilingual'
import Leaderboard from '../components/Leaderboard'

interface Props {
  format: FormatDef
  motion: string
  verdict: Verdict
  judgeName: string
  userName: string
  standings: Standing[]
  deltas?: Map<string, number>
  /** 同一辩题的历史对战记录（不含本场） */
  history: MatchRecord[]
  /** 本场各环节的发言记录（发言回顾面板） */
  records: SpeechRecord[]
  /** 观战录音（MP3，按辩题命名下载；浏览器语音环节无录音） */
  recordings: SpeechRecording[]
  /** 用户本场是否获胜（BP 按队伍排名，其余按持方） */
  userWon: boolean
  onRestart: () => void
}

export default function VerdictScreen({ format, motion, verdict, judgeName, userName, standings, deltas, history, records, recordings, userWon, onRestart }: Props) {
  const userScores = verdict.speakerScores.filter(s => s.speaker.isUser)
  // 离开复盘页时停止宣读
  useEffect(() => () => stopSpeak(), [])
  // 发言回顾：按环节切分全文，稿内「要点」（裁判评分依据的论证点）加粗高亮
  const reviewSlots = useMemo(() => {
    const slotById = new Map(format.slots.map(s => [s.id, s]))
    return records
      .filter(r => {
        const sl = slotById.get(r.slotId)
        return sl && sl.kind !== 'prepbreak' && (r.userNotes?.trim() || r.text).trim().length > 0
      })
      .map(r => {
        const sl = slotById.get(r.slotId)!
        const text = (r.userNotes?.trim() || r.text).trim()
        const points = (r.zhPoints ?? []).filter(p => p.trim().length >= 4)
        // 收集要点短语在全文中的出现位置 → 高亮区间
        const ranges: Array<[number, number]> = []
        for (const p of points) {
          let from = 0
          while (from < text.length) {
            const at = text.indexOf(p, from)
            if (at < 0) break
            ranges.push([at, at + p.length])
            from = at + p.length
          }
        }
        ranges.sort((a, b) => a[0] - b[0])
        // 按区间切分全文：普通段 + 加粗段
        const segs: Array<{ text: string; bold: boolean }> = []
        let cursor = 0
        for (const [s, e] of ranges) {
          if (s < cursor) continue // 重叠区间跳过
          if (s > cursor) segs.push({ text: text.slice(cursor, s), bold: false })
          segs.push({ text: text.slice(s, e), bold: true })
          cursor = e
        }
        if (cursor < text.length) segs.push({ text: text.slice(cursor), bold: false })
        return { slotLabel: sl.label, speakerName: r.speaker.name, isUser: !!r.speaker.isUser, usedSec: r.usedSec, segs: segs.length ? segs : [{ text, bold: false }] }
      })
  }, [records, format])

  // 录音下载：base64 → Blob，按辩题命名（MP3）
  const safeName = (s: string) => s.replace(/[\\/:*?"<>|\n\r]+/g, '').trim().slice(0, 60) || 'speech'
  const downloadBlob = (b64: string, filename: string) => {
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  const downloadAll = async () => {
    // 合并全场录音为一个 MP3（MP3 帧自包含，直接拼接字节即连续音频）；
    // 不同辩位之间插入「滴」声 + 静音间隔，便于分辨发言边界
    const parts = recordings.filter(r => !r.missed && r.base64).map(r => atob(r.base64))
    if (!parts.length) return
    const gap = atob(await getBeepGapB64()) // base64 先解码成二进制再拼进字节流
    downloadBlob(btoa(parts.join(gap)), `${safeName(motion)}.mp3`)
  }
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      {/* 判决横幅 */}
      <div className="rounded-xl border border-primary/50 bg-primary/10 p-6 text-center">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">
          {verdict.panel?.length ? `${verdict.panel.map(p => p.judge).join(' · ')} · 裁判团判决` : `${judgeName} · 判决 Verdict`}
        </div>
        <div className="mt-2 font-display text-2xl font-black text-primary sm:text-3xl">
          {format.scoring === 'bp' ? `第一名：${verdict.winner}` : `${verdict.winner}获胜`}
        </div>
        <div className="mt-1 text-xs text-muted-foreground font-en-display">{motion}</div>
      </div>

      {/* 裁判团投票 */}
      {verdict.panel && verdict.panel.length > 0 && (
        <section className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <h3 className="font-display text-sm font-bold text-amber-300">⚖ 裁判团投票明细 <span className="font-normal text-muted-foreground">（每位裁判独立打分，多数决定胜负）</span></h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {verdict.panel.map((p, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold">{p.judge}</span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">{p.style}</span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  投给：<span className={`font-bold ${format.scoring === 'bp' ? 'text-foreground' : p.winnerTeam === '正方' ? 'text-emerald-300' : 'text-red-300'}`}>
                    {p.winnerTeam}
                  </span>
                </div>
                {format.scoring !== 'bp' && (
                  <div className="mt-1 text-[11px] tabular-nums text-muted-foreground">正方 {p.propTotal} : 反方 {p.oppTotal}</div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 队伍结果 */}
      <section className="mt-6">
        <h3 className="font-display text-lg font-bold text-primary">{format.scoring === 'bp' ? '四队排名' : '比分'}</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {verdict.teamResults.map(t => (
            <div key={t.team} className={`rounded-lg border p-4 ${t.rank === 1 ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-black text-primary">#{t.rank}</span>
                <span className="font-display text-xl font-bold tabular-nums">{t.total}</span>
              </div>
              <div className="mt-1 text-sm font-semibold">{t.team}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{t.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Ballot 评分明细 */}
      <section className="mt-6">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-lg font-bold text-primary">评分单 Ballot</h3>
          {verdict.aiScored && (
            <span className="rounded-full border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">🤖 AI 裁判基于场上发言动态评分</span>
          )}
        </div>
        <div className="mt-3 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/50 text-left text-xs text-muted-foreground">
                <th className="px-3 py-2">辩手</th>
                <th className="px-3 py-2">辩位</th>
                {verdict.speakerScores[0]?.categories.map(c => <th key={c.label} className="px-3 py-2">{c.label}</th>)}
                <th className="px-3 py-2">总分</th>
                <th className="px-3 py-2">简评</th>
              </tr>
            </thead>
            <tbody>
              {verdict.speakerScores.map((s, i) => (
                <tr key={i} className={`border-b border-border/50 ${s.speaker.isUser ? 'bg-primary/5' : ''}`}>
                  <td className="px-3 py-2 font-semibold">{s.speaker.name}{s.speaker.isUser && <span className="ml-1 rounded bg-primary px-1 py-0.5 text-[10px] text-primary-foreground">你</span>}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{s.slotLabel}</td>
                  {s.categories.map(c => <td key={c.label} className="px-3 py-2 tabular-nums">{c.score}<span className="text-muted-foreground text-[10px]">/{c.max}</span></td>)}
                  <td className="px-3 py-2 font-display font-bold tabular-nums text-primary">{s.total}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">
                    {s.comment}
                    {s.breakdown && s.breakdown.length > 0 && (
                      <ul className="mt-1.5 space-y-1 border-t border-border/50 pt-1.5">
                        {s.breakdown.map((b, bi) => <li key={bi} className="text-[11px] leading-relaxed text-muted-foreground/90">{b}</li>)}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 发言回顾：每个环节的稿子全文，稿内要点（裁判评分依据的论证点）加粗 */}
      {reviewSlots.length > 0 && (
        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h3 className="font-display text-lg font-bold text-primary">📜 全场发言回顾 <span className="text-xs font-normal text-muted-foreground">（每个环节的稿子全文；<span className="font-bold text-primary">加粗</span>的即裁判评分依据的论证要点）</span></h3>
          <div className="mt-3 space-y-3">
            {reviewSlots.map((rs, i) => (
              <details key={i} open={rs.isUser} className="group rounded-lg border border-border bg-background/60">
                <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:border-primary/50">
                  <span className="font-semibold">{rs.slotLabel}</span>
                  <span className={rs.isUser ? 'text-primary font-bold' : 'text-muted-foreground'}>{rs.speakerName}{rs.isUser && '（你）'}</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">用时 {Math.round(rs.usedSec)}s</span>
                </summary>
                <p className="mt-1 border-t border-border/60 px-3 pb-3 pt-2 font-en-display text-[13px] leading-relaxed text-foreground/90">
                  {rs.segs.map((seg, si) => seg.bold
                    ? <strong key={si} className="rounded bg-primary/15 px-0.5 text-foreground">{seg.text}</strong>
                    : <span key={si}>{seg.text}</span>)}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* 观战录音下载：真人语音环节自动录音（MP3），按辩题命名 */}
      {recordings.length > 0 && (
        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-primary">🎙 全场录音 <span className="text-xs font-normal text-muted-foreground">（观战模式自动录制 · MP3 · 按辩题命名）</span></h3>
            <button onClick={downloadAll} disabled={!recordings.some(r => !r.missed && r.base64)}
              className="h-9 rounded-md bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-40 cursor-pointer">
              ⬇ 下载全场录音（{safeName(motion)}.mp3）
            </button>
          </div>
          <div className="mt-3 space-y-1.5">
            {recordings.map((r, i) => (
              <div key={i} className="flex items-center gap-2 rounded-md border border-border bg-background/60 px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate text-xs">
                  <span className="font-semibold">{r.label}</span>
                  {r.missed
                    ? <span className="text-muted-foreground"> · 该环节回退浏览器语音，无法录音</span>
                    : <span className="text-muted-foreground"> · {Math.round(r.base64.length * 3 / 4 / 1024)} KB</span>}
                </span>
                {!r.missed && r.base64 && (
                  <button onClick={() => downloadBlob(r.base64, `${safeName(motion)}-${safeName(r.label)}.mp3`)}
                    className="shrink-0 rounded-md border border-primary/50 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary cursor-pointer">
                    ⬇ 下载
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 积分榜 */}
      <section className="mt-6 rounded-xl border border-primary/50 bg-card p-5">
        <h3 className="font-display text-lg font-bold text-primary">🏆 选手积分榜 <span className="text-xs font-normal text-muted-foreground">（本场变动已更新，你的排名已用金色圈出）</span></h3>
        <div className="mt-3">
          <Leaderboard standings={standings} deltas={deltas} userName={userName} />
        </div>
      </section>

      {/* 同题历史回放 */}
      {history.length > 0 && (
        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h3 className="font-display text-lg font-bold text-primary">🔁 同题历史回放 <span className="text-xs font-normal text-muted-foreground">（这道题你打过 {history.length} 次）</span></h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50 text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2">场次</th>
                  <th className="px-3 py-2">日期</th>
                  <th className="px-3 py-2">赛制</th>
                  <th className="px-3 py-2">结果</th>
                  <th className="px-3 py-2">个人总分</th>
                  <th className="px-3 py-2">短板</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r, i) => (
                  <tr key={r.id} className="border-b border-border/50">
                    <td className="px-3 py-2 text-muted-foreground">第 {i + 1} 次</td>
                    <td className="px-3 py-2 text-muted-foreground">{new Date(r.at).toLocaleDateString('zh-CN')}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{r.formatId.toUpperCase()}</td>
                    <td className="px-3 py-2"><span className={`rounded px-1.5 py-0.5 text-xs font-bold ${r.won ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>{r.won ? '胜' : '负'}</span></td>
                    <td className="px-3 py-2 tabular-nums">{r.userTotal}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{r.weaknesses.length ? `${r.weaknesses.length} 项` : '无'}</td>
                  </tr>
                ))}
                <tr className="bg-primary/10">
                  <td className="px-3 py-2 font-semibold text-primary">本次</td>
                  <td className="px-3 py-2 text-muted-foreground">今天</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{format.id.toUpperCase()}</td>
                  <td className="px-3 py-2"><span className={`rounded px-1.5 py-0.5 text-xs font-bold ${userWon ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>{userWon ? '胜' : '负'}</span></td>
                  <td className="px-3 py-2 tabular-nums font-bold text-primary">
                    {Math.round(userScores.reduce((a, s) => a + s.total, 0) * 10) / 10}
                    {history.length > 0 && (() => {
                      const last = history[history.length - 1].userTotal
                      const cur = Math.round(userScores.reduce((a, s) => a + s.total, 0) * 10) / 10
                      const diff = Math.round((cur - last) * 10) / 10
                      return diff !== 0 ? <span className={`ml-1.5 text-xs ${diff > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{diff > 0 ? `↑${diff}` : `↓${Math.abs(diff)}`}</span> : null
                    })()}
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{verdict.weaknesses.length ? `${verdict.weaknesses.length} 项` : '无'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* RFD */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-primary">判决理由 Reasons for Decision</h3>
          <div className="flex items-center gap-2">
            <ZhToggle compact />
            <button onClick={() => speak(verdict.rfdEn, { voice: { lang: 'en-GB', gender: 'm', pitch: 0.92, rateDelta: -0.04 }, pace: 58, role: 'judge' })}
              className="rounded-full border border-primary/50 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 cursor-pointer">
              🔊 听裁判宣读判决（英文）
            </button>
          </div>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{verdict.rfdEn || verdict.rfd}</p>
        {verdict.rfdEn && <ZhText en={verdict.rfdEn} zh={verdict.rfd} className="mt-2 border-t border-border/60 pt-2" />}
      </section>

      {/* 针对用户的复盘 */}
      <section className="mt-6 rounded-xl border border-primary/50 bg-primary/5 p-5">
        <h3 className="font-display text-lg font-bold text-primary">给你的赛后复盘 · {userName}</h3>
        <p className="mt-1 text-xs text-muted-foreground">针对你担任的辩位：{userScores.map(s => s.slotLabel).join('、') || '—'}</p>
        <ul className="mt-3 space-y-2">
          {verdict.userFeedback.map((f, i) => (
            <li key={i} className="rounded-md bg-background/60 p-3 text-sm leading-relaxed">{f}</li>
          ))}
        </ul>
      </section>

      {/* 训练重点 */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h3 className="font-display text-lg font-bold text-primary">下一阶段训练重点</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground/90">
          {verdict.trainingFocus.map((t, i) => <li key={i}>{t}</li>)}
        </ol>
      </section>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button onClick={() => window.print()}
          className="h-12 rounded-lg border border-primary/60 bg-primary/10 px-8 font-display font-bold text-primary hover:bg-primary/20 cursor-pointer">
          🖨 导出复盘报告 PDF
        </button>
        <button onClick={onRestart}
          className="h-12 rounded-lg bg-primary px-10 font-display font-bold text-primary-foreground hover:brightness-110 cursor-pointer">
          再来一场 ↺
        </button>
      </div>

      {/* 打印版复盘报告（仅打印/PDF 导出时可见） */}
      <div className="print-report">
        <h1>模拟辩论复盘报告</h1>
        <p className="meta">辩题：{motion} ｜ 赛制：{format.name} ｜ {judgeName} ｜ 选手：{userName} ｜ 生成时间：{new Date().toLocaleString('zh-CN')}</p>
        <h2>判决结果</h2>
        <p>{format.scoring === 'bp' ? `第一名：${verdict.winner}` : `${verdict.winner}获胜`}（{userWon ? '你方获胜' : '你方落败'}）</p>
        {verdict.panel && verdict.panel.length > 0 && (
          <p>裁判团投票：{verdict.panel.map(p => `${p.judge}（${p.style}）→ ${p.winnerTeam}`).join('；')}</p>
        )}
        <h2>评分单 Ballot</h2>
        <table>
          <thead>
            <tr>
              <th>辩手</th><th>辩位</th>
              {verdict.speakerScores[0]?.categories.map(c => <th key={c.label}>{c.label}</th>)}
              <th>总分</th>
            </tr>
          </thead>
          <tbody>
            {verdict.speakerScores.map((s, i) => (
              <tr key={i}>
                <td>{s.speaker.name}{s.speaker.isUser ? '（本人）' : ''}</td>
                <td>{s.slotLabel}</td>
                {s.categories.map(c => <td key={c.label}>{c.score}/{c.max}</td>)}
                <td><strong>{s.total}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>判决理由 Reasons for Decision</h2>
        <p style={{ whiteSpace: 'pre-wrap' }}>{verdict.rfd}</p>
        <h2>个人赛后复盘 · {userName}</h2>
        <ul>{verdict.userFeedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
        <h2>下一阶段训练重点</h2>
        <ol>{verdict.trainingFocus.map((t, i) => <li key={i}>{t}</li>)}</ol>
        {history.length > 0 && (
          <>
            <h2>同题历史对比</h2>
            <table>
              <thead><tr><th>场次</th><th>日期</th><th>结果</th><th>个人总分</th><th>短板数</th></tr></thead>
              <tbody>
                {history.map((r, i) => (
                  <tr key={r.id}>
                    <td>第 {i + 1} 次</td>
                    <td>{new Date(r.at).toLocaleDateString('zh-CN')}</td>
                    <td>{r.won ? '胜' : '负'}</td>
                    <td>{r.userTotal}</td>
                    <td>{r.weaknesses.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  )
}
