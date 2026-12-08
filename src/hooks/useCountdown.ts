import { useEffect, useRef, useState, useCallback } from 'react'

export interface Countdown {
  remain: number
  elapsed: number
  running: boolean
  start: () => void
  pause: () => void
  reset: (sec?: number) => void
}

export function useCountdown(initialSec: number): Countdown {
  const [total, setTotal] = useState(initialSec)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const elapsedRef = useRef(0)
  const ref = useRef<number | null>(null)

  useEffect(() => {
    if (!running) return
    const t0 = Date.now()
    const base = elapsedRef.current
    ref.current = window.setInterval(() => {
      const v = base + (Date.now() - t0) / 1000
      elapsedRef.current = v
      setElapsed(v)
    }, 200)
    return () => { if (ref.current) window.clearInterval(ref.current) }
  }, [running])

  const start = useCallback(() => setRunning(true), [])
  const pause = useCallback(() => setRunning(false), [])
  const reset = useCallback((sec?: number) => {
    setRunning(false)
    elapsedRef.current = 0
    setElapsed(0)
    if (sec !== undefined) setTotal(sec)
  }, [])

  return { remain: Math.max(0, total - elapsed), elapsed, running, start, pause, reset }
}

export function fmt(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

let audioCtx: AudioContext | null = null
export function beep(freq = 880, dur = 0.15, times = 1) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    for (let i = 0; i < times; i++) {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.frequency.value = freq
      o.type = 'sine'
      const at = audioCtx.currentTime + i * (dur + 0.12)
      g.gain.setValueAtTime(0.001, at)
      g.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.001, at + dur)
      o.connect(g).connect(audioCtx.destination)
      o.start(at)
      o.stop(at + dur + 0.05)
    }
  } catch { /* audio unavailable */ }
}
