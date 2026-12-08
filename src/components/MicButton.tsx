import { useEffect, useRef, useState } from 'react'
import { startDictation, speechRecognitionAvailable } from '../engine/speech'

/**
 * 🎤 语音输入按钮：点击开始听写，识别文字逐字实时填入输入框（含中间结果，说完自动定稿）；
 * 再次点击停止。识别失败（权限/麦克风/网络）或长时间无任何识别结果时给出可读提示。
 * 电脑、平板、手机浏览器均可使用；不支持语音识别的浏览器自动隐藏。
 */
export function MicButton({ value, onChange, lang = 'en-US', title }: {
  value: string
  onChange: (v: string) => void
  lang?: string
  title?: string
}) {
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')
  const stopRef = useRef<(() => void) | null>(null)
  const baseRef = useRef('')
  const gotResultRef = useRef(false)
  const watchdogRef = useRef<number | null>(null)
  const avail = speechRecognitionAvailable()

  useEffect(() => () => {
    stopRef.current?.()
    if (watchdogRef.current) window.clearTimeout(watchdogRef.current)
  }, [])

  if (!avail) return null

  const stop = () => {
    stopRef.current?.()
    stopRef.current = null
    setActive(false)
    if (watchdogRef.current) { window.clearTimeout(watchdogRef.current); watchdogRef.current = null }
  }

  const click = () => {
    if (active) { stop(); return }
    setError('')
    baseRef.current = value ? value.trimEnd() + ' ' : ''
    gotResultRef.current = false
    const fn = startDictation({
      onLive: t => {
        if (t.trim()) gotResultRef.current = true
        onChange((baseRef.current + t).trimStart())
      },
      onError: msg => { stopRef.current = null; setActive(false); setError(msg) },
      lang,
    })
    if (fn) {
      stopRef.current = fn
      setActive(true)
      // 无结果看门狗：接口存在但识别服务不可用的浏览器内核（如内置 WebView）会永远收不到结果，
      // 8 秒无任何文字就明确提示并停止，不让用户空等
      watchdogRef.current = window.setTimeout(() => {
        if (!gotResultRef.current) {
          stopRef.current?.()
          stopRef.current = null
          setActive(false)
          setError('没有收到任何识别结果。如果你是在 Kimi 内置浏览器里使用：该内核没有语音识别服务，请改用 Chrome / Edge 打开公开网址（https://yhqb3gkyulzea.ok.kimi.link）后再试；如果是 Chrome/Edge：请检查麦克风权限与网络，也可以直接手动打字。')
        }
      }, 8000)
    } else {
      setError('当前浏览器不支持语音识别，请手动打字')
    }
  }

  return (
    <span className="relative inline-flex shrink-0">
      <button onClick={click} type="button"
        title={title ?? (active ? '停止语音输入' : '语音输入：开口说话，文字实时填入')}
        className={`h-10 shrink-0 rounded-md border px-3 text-sm cursor-pointer ${active ? 'border-red-400/70 bg-red-400/10 text-red-300 animate-pulse' : 'border-border text-muted-foreground hover:border-primary/60 hover:text-primary'}`}>
        {active ? '⏹ 听写中' : '🎤'}
      </button>
      {error && (
        <span role="alert" className="absolute right-0 top-full z-10 mt-1 w-72 rounded-md border border-red-400/60 bg-red-950/90 px-2.5 py-1.5 text-[11px] leading-relaxed text-red-200 shadow-lg">
          {error}
        </span>
      )}
    </span>
  )
}
