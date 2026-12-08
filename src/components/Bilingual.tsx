import { useEffect, useState } from 'react'
import { loadShowZh, saveShowZh, translateToZh, ZH_EVENT } from '../engine/bilingual'

/** 中文对照显示开关的全局状态（默认关）：任何页面点击「中文字幕」按钮，所有页面同步切换 */
export function useShowZh(): boolean {
  const [on, setOn] = useState(loadShowZh())
  useEffect(() => {
    const h = () => setOn(loadShowZh())
    window.addEventListener(ZH_EVENT, h)
    return () => window.removeEventListener(ZH_EVENT, h)
  }, [])
  return on
}

/** 每个页面顶部的「中文字幕」显隐按钮（初始默认隐藏中文） */
export function ZhToggle({ compact }: { compact?: boolean }) {
  const on = useShowZh()
  return (
    <button onClick={() => saveShowZh(!on)}
      title="显示/隐藏中文对照字幕——语音始终为英文，中文仅供家长了解内容（默认关闭）"
      className={`rounded-full border text-[11px] cursor-pointer ${compact ? 'px-2 py-0.5' : 'px-2.5 py-1'} ${on ? 'border-amber-400/60 bg-amber-400/10 text-amber-300' : 'border-border text-muted-foreground hover:border-primary/60 hover:text-primary'}`}>
      {on ? '中文字幕：开' : '中文字幕：关'}
    </button>
  )
}

/**
 * 中文对照文本：开启中文字幕后显示。
 * zh 有值直接展示；无值且已配置在线 AI 时自动调用翻译（结果缓存），否则显示提示。
 */
export function ZhText({ en, zh, className = '' }: { en: string; zh?: string | null; className?: string }) {
  const on = useShowZh()
  const [auto, setAuto] = useState<string | null>(zh ?? null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (zh) { setAuto(zh); return }
    if (!on || !en.trim()) { setAuto(null); return }
    let cancelled = false
    setBusy(true)
    void translateToZh(en).then(t => { if (!cancelled) { setAuto(t); setBusy(false) } })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [en, zh, on])
  if (!on) return null
  if (busy) return <p className={`text-xs text-muted-foreground animate-pulse ${className}`}>中文对照翻译中…</p>
  if (!auto) return <p className={`text-[11px] text-muted-foreground ${className}`}>（中文对照需在「⚙ 引擎与语音」中启用在线 AI 后自动生成）</p>
  return <p className={`text-xs leading-relaxed text-muted-foreground ${className}`}>{auto}</p>
}
