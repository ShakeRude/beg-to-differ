import { useEffect, useState } from 'react'
import { loadHistory, type MatchRecord } from '../engine/history'
import { loadRecordings, deleteRecordings, loadSpeeches } from '../engine/recordings-db'
import { getBeepGapB64, type SpeechRecording } from '../engine/speech'
import type { SpeechRecord } from '../engine/types'
import { FORMATS } from '../engine/formats'

const FORMAT_NAME = (id: string) => FORMATS.find(f => f.id === id)?.name ?? id

/** 比赛历史：看过/打过的每场比赛列表，点击回看赛后复盘（评分单/RFD/反馈）、双方讲稿与录音 */
export default function HistoryScreen({ onBack }: { onBack: () => void }) {
  const [history, setHistory] = useState<MatchRecord[]>([])
  const [selected, setSelected] = useState<MatchRecord | null>(null)
  const [recordings, setRecordings] = useState<SpeechRecording[]>([])
  const [loadingRecordings, setLoadingRecordings] = useState(false)
  const [speeches, setSpeeches] = useState<SpeechRecord[]>([])
  const [loadingSpeeches, setLoadingSpeeches] = useState(false)

  useEffect(() => { setHistory(loadHistory().slice().reverse()) }, [])

  // 打开一场比赛：加载该场录音与双方讲稿（IndexedDB 异步读取）
  useEffect(() => {
    if (!selected) { setRecordings([]); setSpeeches([]); return }
    let cancelled = false
    setLoadingRecordings(true)
    loadRecordings(selected.id).then(rs => {
      if (!cancelled) { setRecordings(rs); setLoadingRecordings(false) }
    })
    setLoadingSpeeches(true)
    loadSpeeches(selected.id).then(ss => {
      if (!cancelled) { setSpeeches(ss); setLoadingSpeeches(false) }
    })
    return () => { cancelled = true }
  }, [selected])

  const safeName = (s: string) => s.replace(/[\\/:*?"<>|\n\r]+/g, '').trim().slice(0, 60) || 'speech'
  const downloadText = (text: string, filename: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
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
    // 合并全场录音：不同辩位之间插入「滴」声 + 静音间隔
    const parts = recordings.filter(r => !r.missed && r.base64).map(r => atob(r.base64))
    if (!parts.length) return
    const gap = atob(await getBeepGapB64()) // base64 先解码成二进制再拼进字节流
    downloadBlob(btoa(parts.join(gap)), `${safeName(selected!.motion)}.mp3`)
  }
  const removeRecordings = async () => {
    if (!selected) return
    await deleteRecordings(selected.id)
    setRecordings([])
  }

  // 列表视图
  if (!selected) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-16">
        <div className="flex items-center justify-between pt-6">
          <button onClick={onBack} className="text-sm text-muted-foreground hover:text-primary cursor-pointer">← 返回赛前设置</button>
          <span className="text-xs text-muted-foreground">共 {history.length} 场</span>
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-primary">🗂 比赛历史 <span className="text-xs font-normal text-muted-foreground">（打过 / 观战过的每场比赛，点击回看赛后复盘）</span></h2>
        {history.length === 0 && (
          <div className="mt-10 rounded-xl border border-border bg-card p-8 text-center">
            <div className="text-4xl">🗂</div>
            <p className="mt-3 text-sm text-muted-foreground">还没有比赛记录。打过一场或观战一场后，这里会记下每场比赛，点击即可回看复盘与录音。</p>
          </div>
        )}
        {history.map(r => (
          <button key={r.id} onClick={() => setSelected(r)}
            className="mt-3 w-full rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/60 hover:bg-primary/5 cursor-pointer">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{FORMAT_NAME(r.formatId)}</span>
                  {r.spectate
                    ? <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-300">🎧 观战</span>
                    : <span className={`rounded-full border px-2 py-0.5 text-[10px] ${r.won ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-red-500/40 bg-red-500/10 text-red-300'}`}>{r.won ? '胜' : '负'}</span>}
                  {r.hasRecordings && <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">🎙 有录音</span>}
                </div>
                <div className="mt-1.5 truncate font-en-display text-sm font-semibold">{r.motion}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {new Date(r.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  {' · '}{r.level === 'novice' ? '初级' : r.level === 'intermediate' ? '中级' : '高级'}
                  {r.userSlots.length > 0 && <> · 辩位：{r.userSlots.join('、')}</>}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className={`font-display text-lg font-bold ${r.won ? 'text-emerald-300' : 'text-red-300'}`}>
                  {r.spectate ? '—' : r.userTotal}
                </div>
                {!r.spectate && <div className="text-[10px] text-muted-foreground">个人总分</div>}
              </div>
            </div>
          </button>
        ))}
      </div>
    )
  }

  // 详情视图：赛后复盘（verdict 快照）+ 录音下载
  const v = selected.verdict
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <button onClick={() => setSelected(null)} className="mt-6 text-sm text-muted-foreground hover:text-primary cursor-pointer">← 返回历史列表</button>

      {/* 比赛概要 */}
      <div className="mt-4 rounded-xl border border-primary/50 bg-primary/10 p-5">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">
          {selected.spectate ? '观战学习' : '参赛复盘'} · {FORMAT_NAME(selected.formatId)} · {new Date(selected.at).toLocaleString('zh-CN')}
        </div>
        <div className="mt-1.5 font-en-display text-base font-bold">{selected.motion}</div>
        {selected.spectate
          ? <div className="mt-1 text-xs text-muted-foreground">未占辩位，全程旁听 AI 对辩</div>
          : <div className="mt-1 text-xs text-muted-foreground">辩位：{selected.userSlots.join('、')} · 个人总分 <span className="font-bold text-primary">{selected.userTotal}</span> · {selected.won ? '胜' : '负'}</div>}
      </div>

      {/* 录音下载（观战比赛） */}
      {selected.spectate && (
        <section className="mt-5 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-primary">🎙 全场录音</h3>
            {recordings.length > 0 && (
              <div className="flex gap-2">
                <button onClick={downloadAll} className="h-9 rounded-md bg-primary px-4 text-xs font-bold text-primary-foreground cursor-pointer">⬇ 下载全场（{safeName(selected.motion)}.mp3）</button>
                <button onClick={removeRecordings} className="h-9 rounded-md border border-border px-3 text-xs text-muted-foreground hover:text-red-300 cursor-pointer">删除录音</button>
              </div>
            )}
          </div>
          {loadingRecordings
            ? <p className="mt-3 text-xs text-muted-foreground">录音加载中……</p>
            : recordings.length === 0
              ? <p className="mt-3 text-xs text-muted-foreground">该场比赛无录音（可能未开启真人语音或录音已清理）。</p>
              : (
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
                      <button onClick={() => downloadBlob(r.base64, `${safeName(selected.motion)}-${safeName(r.label)}.mp3`)}
                        className="shrink-0 rounded-md border border-primary/50 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary cursor-pointer">⬇ 下载</button>
                    )}
                  </div>
                ))}
              </div>
              )}
        </section>
      )}

      {/* 全场讲稿：双方各辩位的发言全文（可查看 + 下载 txt） */}
      {selected.spectate && (() => {
        // SpeechRecord 只有 slotId——从赛制构建辩位标签映射
        const slotLabelOf = new Map(FORMATS.find(f => f.id === selected.formatId)?.slots.map(s => [s.id, s.label]) ?? [])
        return (
        <section className="mt-5 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-primary">📜 双方讲稿</h3>
            {speeches.length > 0 && (
              <button onClick={() => downloadText(
                speeches.map(s => `【${slotLabelOf.get(s.slotId) ?? s.slotId}】${s.speaker.name}${s.speaker.isUser ? '（你）' : ''}\n${(s.text || '').trim()}`).join('\n\n'),
                `${safeName(selected.motion)}-讲稿.txt`)}
                className="h-9 rounded-md bg-primary px-4 text-xs font-bold text-primary-foreground cursor-pointer">
                ⬇ 下载全场讲稿（txt）
              </button>
            )}
          </div>
          {loadingSpeeches
            ? <p className="mt-3 text-xs text-muted-foreground">讲稿加载中……</p>
            : speeches.length === 0
              ? <p className="mt-3 text-xs text-muted-foreground">该场比赛未保存讲稿（旧记录）。</p>
              : (
              <div className="mt-3 space-y-3">
                {speeches.map((s, i) => (
                  <details key={i} open={s.isUser} className="rounded-lg border border-border bg-background/60">
                    <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:border-primary/50">
                      <span className="font-semibold">{slotLabelOf.get(s.slotId) ?? s.slotId}</span>
                      <span className={s.isUser ? 'text-primary font-bold' : 'text-muted-foreground'}>{s.speaker.name}{s.isUser && '（你）'}</span>
                      <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{Math.round(s.usedSec)}s</span>
                    </summary>
                    <p className="mt-1 border-t border-border/60 px-3 pb-3 pt-2 whitespace-pre-wrap font-en-display text-[13px] leading-relaxed text-foreground/90">
                      {(s.text || '').trim() || '（该环节无完整发言稿）'}
                    </p>
                  </details>
                ))}
              </div>
              )}
        </section>
        )
      })()}

      {/* 赛后复盘（verdict 快照） */}
      {v ? (
        <section className="mt-5 rounded-xl border border-border bg-card p-5">
          <h3 className="font-display text-lg font-bold text-primary">⚖️ 赛后复盘</h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50 text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2">辩手</th>
                  <th className="px-3 py-2">辩位</th>
                  {v.speakerScores[0]?.categories.map(c => <th key={c.label} className="px-3 py-2">{c.label}</th>)}
                  <th className="px-3 py-2">总分</th>
                </tr>
              </thead>
              <tbody>
                {v.speakerScores.map((s, i) => (
                  <tr key={i} className={`border-b border-border/50 ${s.speaker.isUser ? 'bg-primary/5' : ''}`}>
                    <td className="px-3 py-2 font-semibold">{s.speaker.name}{s.speaker.isUser && <span className="ml-1 rounded bg-primary px-1 py-0.5 text-[10px] text-primary-foreground">你</span>}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{s.slotLabel}</td>
                    {s.categories.map(c => <td key={c.label} className="px-3 py-2 tabular-nums">{c.score}<span className="text-muted-foreground text-[10px]">/{c.max}</span></td>)}
                    <td className="px-3 py-2 font-display font-bold tabular-nums text-primary">{s.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* 比分 */}
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {v.teamResults.map(t => (
              <div key={t.team} className={`rounded-lg border p-3 ${t.rank === 1 ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-xl font-black text-primary">#{t.rank}</span>
                  <span className="font-display text-lg font-bold tabular-nums">{t.total}</span>
                </div>
                <div className="mt-0.5 text-sm font-semibold">{t.team}</div>
              </div>
            ))}
          </div>
          {/* RFD */}
          {(v.rfd || v.rfdEn) && (
            <div className="mt-3 space-y-2">
              {v.rfd && (
                <div className="rounded-md border border-border bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                  <div className="text-[11px] font-semibold text-foreground">判决理由 RFD（中文）</div>
                  <p className="mt-1 whitespace-pre-wrap">{v.rfd}</p>
                </div>
              )}
              {v.rfdEn && (
                <div className="rounded-md border border-border bg-secondary/40 p-3 text-xs leading-relaxed">
                  <div className="text-[11px] font-semibold text-muted-foreground">Reason for Decision（英文宣读稿）</div>
                  <p className="mt-1 whitespace-pre-wrap font-en-display">{v.rfdEn}</p>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <p className="mt-5 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">该场比赛未保存复盘快照（旧记录）。</p>
      )}

      {/* 短板与训练重点 */}
      {(selected.weaknesses.length > 0 || v?.userFeedback && v.userFeedback.length > 0 || v?.trainingFocus && v.trainingFocus.length > 0) && (
        <section className="mt-5 rounded-xl border border-border bg-card p-5">
          <h3 className="font-display text-lg font-bold text-primary">📋 复盘反馈</h3>
          <ul className="mt-3 space-y-1.5">
            {selected.weaknesses.map((w, i) => <li key={i} className="text-xs text-muted-foreground">⚠ 短板：{w === 'time' ? '时间管理' : w === 'poi' ? 'POI 应答' : w === 'mechanism' ? '论证机制' : '要点记录'}</li>)}
            {v?.userFeedback.map((f, i) => <li key={`f${i}`} className="text-xs leading-relaxed text-muted-foreground">{f}</li>)}
            {v?.trainingFocus.map((f, i) => <li key={`t${i}`} className="text-xs leading-relaxed text-muted-foreground">🎯 {f}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
