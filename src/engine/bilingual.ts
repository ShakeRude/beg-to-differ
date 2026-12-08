/**
 * 中英双语字幕基建：语音始终英文，屏幕文字英文为主、中文对照可开关。
 * 中文显示默认关闭（wbd-show-zh），每个页面顶部的「中文字幕」按钮统一控制，
 * 方便家长在孩子全英文模拟时查看内容质量与逻辑；未配置在线 AI 时动态内容无中文对照。
 */
import { loadLlmConfig, llmTranslateZh } from './llm'

const ZH_KEY = 'wbd-show-zh'
const ZH_EVENT = 'wbd-zh-change'

export function loadShowZh(): boolean {
  try { return localStorage.getItem(ZH_KEY) === 'on' } catch { return false }
}

export function saveShowZh(on: boolean) {
  try { localStorage.setItem(ZH_KEY, on ? 'on' : 'off') } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(ZH_EVENT))
}

export { ZH_EVENT }

/* ---------------- 中文翻译（在线 AI，带缓存） ---------------- */

const cache = new Map<string, string>()
const pending = new Map<string, Promise<string | null>>()

/** 把英文文本翻译成中文对照；未启用在线 AI 或失败返回 null。结果按文本缓存，同一内容不重复计费。 */
export function translateToZh(text: string): Promise<string | null> {
  const key = text.slice(0, 1600)
  const hit = cache.get(key)
  if (hit) return Promise.resolve(hit)
  const inflight = pending.get(key)
  if (inflight) return inflight
  const cfg = loadLlmConfig()
  if (!cfg.enabled || !cfg.apiKey.trim()) return Promise.resolve(null)
  const p = llmTranslateZh(cfg, key)
    .then(zh => { cache.set(key, zh); pending.delete(key); return zh })
    .catch(() => { pending.delete(key); return null })
  pending.set(key, p)
  return p
}
