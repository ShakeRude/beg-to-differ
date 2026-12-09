import { useRef, useState } from 'react'
import { loadLlmConfig, saveLlmConfig, testConnection, PROVIDERS, type LlmConfig } from '../engine/llm'
import { loadVolcTts, saveVolcTts, testVolcVoice, testVolcVoiceById, volcReady, VOLC_VOICE_CATALOG, JUDGE_VOICE_ID, COACH_VOICE_ID, getSpeechRate, setSpeechRate, SPEECH_RATE_PRESETS, loadPoiAcceptRate, savePoiAcceptRate, type VolcTtsConfig } from '../engine/speech'
import { saveShowZh } from '../engine/bilingual'
import { useShowZh } from './Bilingual'

/** 参与导出/导入的 localStorage 键（引擎与语音配置 + 语音偏好 + POI 接受率） */
const EXPORT_KEYS = ['wbd-llm-config', 'wbd-voice-config', 'debate-speech-rate', 'debate-tts-enabled', 'wbd-poi-accept-rate']

/** 引擎与语音设置弹窗：在线 AI / 豆包真人语音 / 语音速度 / 中文字幕 / 配置备份恢复 + 更多功能入口。配置自动持久化在本浏览器 localStorage。 */
export default function SettingsModal({ onClose, onDaily, onStats, onArsenal }: {
  onClose: () => void
  /** 更多功能入口（从首页收拢进设置）：每日一题 / 数据中心 / 弹药库图鉴 */
  onDaily?: () => void
  onStats?: () => void
  onArsenal?: () => void
}) {
  // 在线 AI 引擎（BYOK）：密钥仅存本机浏览器，失败自动回退内置引擎
  const [llmCfg, setLlmCfg] = useState<LlmConfig>(loadLlmConfig())
  const [llmOpen, setLlmOpen] = useState(true)
  const [llmTest, setLlmTest] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [llmTestMsg, setLlmTestMsg] = useState('')
  const updateLlm = (patch: Partial<LlmConfig>) => setLlmCfg(c => {
    const next = { ...c, ...patch }
    saveLlmConfig(next)
    return next
  })
  const changeProvider = (p: LlmConfig['provider']) => updateLlm({ provider: p, baseUrl: PROVIDERS[p].baseUrl, model: PROVIDERS[p].model })
  const testLlm = async () => {
    setLlmTest('testing'); setLlmTestMsg('')
    try {
      await testConnection(llmCfg)
      setLlmTest('ok')
      setLlmTestMsg('连接成功 ✓ 配置已保存，仿真选手发言 / POI 应答 / 队友讨论 / 教练追问 / 裁判 RFD 将全部由在线 AI 实时生成')
    } catch (e) {
      setLlmTest('fail')
      setLlmTestMsg(`连接失败：${e instanceof Error ? e.message : String(e)}。常见原因：Key 错误、模型名不对、服务商不允许网页直连（跨域拦截）。未连通时会自动回退内置引擎，比赛不受影响。`)
    }
  }

  // 豆包真人语音（BYOK）：API Key 仅存本机浏览器，经公开代理转发，失败自动回退浏览器 TTS
  const [volcCfg, setVolcCfg] = useState<VolcTtsConfig>(loadVolcTts())
  const [volcOpen, setVolcOpen] = useState(false)
  const [volcTest, setVolcTest] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [volcTestMsg, setVolcTestMsg] = useState('')
  const updateVolc = (patch: Partial<VolcTtsConfig>) => setVolcCfg(c => {
    const next = { ...c, ...patch }
    saveVolcTts(next)
    return next
  })
  const testVolc = async () => {
    setVolcTest('testing'); setVolcTestMsg('')
    try {
      await testVolcVoice()
      setVolcTest('ok')
      setVolcTestMsg('真人语音测试成功 ✓ 比赛中所有仿真选手、POI、教练、裁判宣读都将使用豆包真人音色')
    } catch (e) {
      setVolcTest('fail')
      setVolcTestMsg(`测试失败：${e instanceof Error ? e.message : String(e)}。常见原因：API Key 填错（注意是在「豆包语音」控制台创建的 Key，方舟 LLM 的 Key 不通用）、未开通语音合成大模型 3.0、代理服务暂时不可用、音色 ID 无效。未配置成功时自动回退浏览器语音，比赛不受影响。`)
    }
  }
  // 音色试听：逐个试听各角色真人发音（选手目录 + 裁判/教练专属音色）
  const [playingVoice, setPlayingVoice] = useState<string | null>(null)
  const [voiceErr, setVoiceErr] = useState('')
  const playVoiceById = async (voiceId: string) => {
    if (!volcCfg.apiKey.trim()) { setVoiceErr('请先填写上方的语音 API Key，再试听音色'); return }
    if (playingVoice) return
    setPlayingVoice(voiceId); setVoiceErr('')
    try {
      await testVolcVoiceById(voiceId)
    } catch (e) {
      setVoiceErr(`试听失败：${e instanceof Error ? e.message : String(e)}。常见原因：API Key 填错、未开通语音合成大模型 3.0、代理不可用、音色 ID 无效`)
    } finally {
      setPlayingVoice(null)
    }
  }

  // 全局语速：对所有仿真选手（真人语音与浏览器语音）统一生效，比赛/辅导页的 🗣 按钮共用同一档位
  const RATE_LABELS = ['×0.85 慢速', '×1.0 标准', '×1.25 较快', '×1.5 快速', '×2.0 超快速']
  const [speechRate, setSpeechRateState] = useState(getSpeechRate())
  const pickRate = (r: number) => { setSpeechRateState(r); setSpeechRate(r) }
  // POI 应答接受率：我方发起 POI 时，对方按此概率接受（接受 → 说完当前句暂停作答，答完续讲；拒绝 → 继续发言）
  const POI_ACCEPT_LABELS = ['10% 很少接受', '30% 偶尔接受', '50% 各半', '70% 多数接受', '100% 来者不拒']
  const [poiAcceptRate, setPoiAcceptRateState] = useState(loadPoiAcceptRate())
  const pickPoiAcceptRate = (r: number) => { setPoiAcceptRateState(r); savePoiAcceptRate(r) }
  // 中文字幕：语音始终英文，屏幕中文对照默认隐藏（方便家长按需查看）
  const showZh = useShowZh()

  // 配置备份 / 恢复：解决换浏览器、换设备、无痕窗口导致的配置丢失
  const fileRef = useRef<HTMLInputElement>(null)
  const [backupMsg, setBackupMsg] = useState('')
  const exportConfig = () => {
    const data: Record<string, string> = {}
    for (const k of EXPORT_KEYS) {
      const v = localStorage.getItem(k)
      if (v !== null) data[k] = v
    }
    const blob = new Blob([JSON.stringify({ app: 'we-beg-to-differ', version: 1, config: data }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'wbd-settings.json'
    a.click()
    URL.revokeObjectURL(a.href)
    setBackupMsg('✓ 已导出 wbd-settings.json——把它存到网盘或发到手机，换设备后「导入配置」一键恢复')
  }
  const importConfig = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { config?: Record<string, string> }
      if (!parsed.config || typeof parsed.config !== 'object') throw new Error('文件格式不对')
      let n = 0
      for (const k of EXPORT_KEYS) {
        const v = parsed.config[k]
        if (typeof v === 'string') { localStorage.setItem(k, v); n += 1 }
      }
      setLlmCfg(loadLlmConfig())
      setVolcCfg(loadVolcTts())
      setPoiAcceptRateState(loadPoiAcceptRate())
      setBackupMsg(`✓ 已恢复 ${n} 项配置，立即生效`)
    } catch (e) {
      setBackupMsg(`导入失败：${e instanceof Error ? e.message : String(e)}——请确认导入的是本软件导出的 wbd-settings.json`)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="my-6 w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-primary">⚙ 引擎与语音设置</h2>
          <button onClick={onClose} className="rounded-md border border-border px-3 py-1 text-sm text-muted-foreground hover:border-primary/60 hover:text-primary cursor-pointer">✕ 关闭</button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          所有配置自动保存在当前浏览器，重启不丢失。换设备/换浏览器时用下方「导出 / 导入配置」一键搬家。
        </p>

        {/* 配置备份 / 恢复 */}
        <div className="mt-4 rounded-xl border border-border bg-background/60 p-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold">💾 配置备份</span>
            <button onClick={exportConfig}
              className="h-9 rounded-md border border-border px-4 text-xs font-semibold hover:border-primary/60 hover:text-primary cursor-pointer">
              ⬇ 导出配置
            </button>
            <button onClick={() => fileRef.current?.click()}
              className="h-9 rounded-md border border-border px-4 text-xs font-semibold hover:border-primary/60 hover:text-primary cursor-pointer">
              ⬆ 导入配置
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) void importConfig(f); e.target.value = '' }} />
          </div>
          {backupMsg && <p className="mt-2 text-[11px] leading-relaxed text-emerald-300">{backupMsg}</p>}
          <p className="mt-1.5 text-[11px] text-muted-foreground">备份文件含你的 API Key，请勿发给他人或上传到公开群。</p>
        </div>

        {/* 语音速度 */}
        <section className="mt-4 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-lg font-bold text-primary">🗣 语音速度</div>
              <p className="mt-0.5 text-xs text-muted-foreground">对所有仿真选手、教练、裁判统一生效（真人语音与浏览器语音均适用）；比赛页和辅导页的「🗣 语速」按钮与这里同步</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {SPEECH_RATE_PRESETS.map((r, i) => (
              <button key={r} onClick={() => pickRate(r)}
                className={`h-10 rounded-md border px-4 text-sm font-semibold cursor-pointer ${Math.abs(speechRate - r) < 0.01 ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/60'}`}>
                {RATE_LABELS[i]}
              </button>
            ))}
          </div>
          {/* 中文字幕开关：语音始终英文，中文对照默认隐藏 */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background/60 px-3 py-2.5">
            <div>
              <div className="text-sm font-semibold">🀄 中文字幕（默认关闭）</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">开启后各页面在英文原文下显示中文对照，方便家长了解内容质量；语音始终为英文。每个页面顶部也有同款开关。</p>
            </div>
            <button onClick={() => saveShowZh(!showZh)} role="switch" aria-checked={showZh}
              className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${showZh ? 'bg-amber-400' : 'bg-secondary border border-border'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${showZh ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
        </section>

        {/* POI 应答接受率 */}
        <section className="mt-4 rounded-xl border border-border bg-card p-4">
          <div>
            <div className="font-display text-lg font-bold text-primary">🙋 POI 应答接受率</div>
            <p className="mt-0.5 text-xs text-muted-foreground">你向仿真选手发起 POI 时，对方按此概率决定接不接受：拒绝 → 显示“对方拒绝”，对方继续发言不受影响；接受 → 对方说完当前这一句后暂停作答，答完你点「我已口头回应」即从断点续讲</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[0.1, 0.3, 0.5, 0.7, 1].map((r, i) => (
              <button key={r} onClick={() => pickPoiAcceptRate(r)}
                className={`h-10 rounded-md border px-4 text-sm font-semibold cursor-pointer ${Math.abs(poiAcceptRate - r) < 0.01 ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/60'}`}>
                {POI_ACCEPT_LABELS[i]}
              </button>
            ))}
          </div>
        </section>

        {/* 更多功能（从首页收拢进设置） */}
        {(onDaily || onStats || onArsenal) && (
          <section className="mt-4 rounded-xl border border-border bg-card p-4">
            <div className="font-display text-lg font-bold text-primary">🧩 更多功能</div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {onDaily && (
                <button onClick={() => { onClose(); onDaily() }}
                  className="rounded-lg border border-border bg-background/60 p-3 text-left transition hover:border-primary/60 cursor-pointer">
                  <div className="text-sm font-bold">🌅 每日一题</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">苏格拉底轻训练打卡</p>
                </button>
              )}
              {onArsenal && (
                <button onClick={() => { onClose(); onArsenal() }}
                  className="rounded-lg border border-border bg-background/60 p-3 text-left transition hover:border-primary/60 cursor-pointer">
                  <div className="text-sm font-bold">🧰 弹药库图鉴</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">14 大主题 · 22 细分专题</p>
                </button>
              )}
              {onStats && (
                <button onClick={() => { onClose(); onStats() }}
                  className="rounded-lg border border-border bg-background/60 p-3 text-left transition hover:border-primary/60 cursor-pointer">
                  <div className="text-sm font-bold">📊 数据中心</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">短板趋势 · 比赛历史 · 题库导入</p>
                </button>
              )}
            </div>
          </section>
        )}

        {/* 在线 AI 引擎 */}
        <section className="mt-4 rounded-xl border border-border bg-card">
          <button onClick={() => setLlmOpen(o => !o)}
            className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left cursor-pointer">
            <div>
              <div className="font-display text-lg font-bold text-primary">🌐 在线 AI 引擎（可选）</div>
              <p className="mt-0.5 text-xs text-muted-foreground">接入豆包 / Kimi 等大模型后，仿真选手发言、POI 应答、队友讨论、教练追问、裁判 RFD 全部实时生成，不再使用储备库模板</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${llmCfg.enabled && llmCfg.apiKey ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                {llmCfg.enabled && llmCfg.apiKey ? `已启用 · ${PROVIDERS[llmCfg.provider].name}` : '未启用（内置引擎）'}
              </span>
              <span className="text-muted-foreground text-sm">{llmOpen ? '▴' : '▾'}</span>
            </div>
          </button>
          {llmOpen && (
            <div className="space-y-3 border-t border-border p-4">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PROVIDERS) as Array<LlmConfig['provider']>).map(p => (
                  <button key={p} onClick={() => changeProvider(p)}
                    className={`rounded-md border px-3 py-1.5 text-xs cursor-pointer ${llmCfg.provider === p ? 'border-primary bg-primary/10 text-primary font-semibold' : 'border-border text-muted-foreground hover:border-primary/60'}`}>
                    {PROVIDERS[p].name}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">{PROVIDERS[llmCfg.provider].hint}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs text-muted-foreground">接口地址 Base URL</span>
                  <input value={llmCfg.baseUrl} onChange={e => updateLlm({ baseUrl: e.target.value })} placeholder="https://…/v1"
                    className="mt-1 block h-10 w-full rounded-md border border-input bg-background px-3 font-en-display text-xs focus-visible:outline-2 focus-visible:outline-ring" />
                </label>
                <label className="block">
                  <span className="text-xs text-muted-foreground">模型 Model（豆包可填接入点 ep-xxx）</span>
                  <input value={llmCfg.model} onChange={e => updateLlm({ model: e.target.value })} placeholder="模型名"
                    className="mt-1 block h-10 w-full rounded-md border border-input bg-background px-3 font-en-display text-xs focus-visible:outline-2 focus-visible:outline-ring" />
                </label>
              </div>
              <label className="block">
                <span className="text-xs text-muted-foreground">API Key（只保存在你自己浏览器的 localStorage，绝不上传到任何第三方）</span>
                <input type="password" value={llmCfg.apiKey} onChange={e => updateLlm({ apiKey: e.target.value })} placeholder="sk-…"
                  className="mt-1 block h-10 w-full rounded-md border border-input bg-background px-3 font-en-display text-xs focus-visible:outline-2 focus-visible:outline-ring" />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => updateLlm({ enabled: !llmCfg.enabled })}
                  className={`h-10 rounded-md border px-5 text-sm font-semibold cursor-pointer ${llmCfg.enabled ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                  {llmCfg.enabled ? '✓ 在线 AI 已启用' : '启用在线 AI'}
                </button>
                <button onClick={testLlm} disabled={llmTest === 'testing' || !llmCfg.apiKey.trim()}
                  className="h-10 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-40 cursor-pointer">
                  {llmTest === 'testing' ? '测试连接中…' : '测试连接并保存'}
                </button>
              </div>
              {llmTestMsg && (
                <p className={`text-xs leading-relaxed ${llmTest === 'ok' ? 'text-emerald-300' : 'text-amber-300'}`}>{llmTestMsg}</p>
              )}
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                提示：部分服务商不允许浏览器网页直接调用（跨域限制）。若测试失败或比赛中生成超时，系统会无感回退到内置引擎，比赛流程永不被打断。
              </p>
            </div>
          )}
        </section>

        {/* 豆包真人语音 */}
        <section className="mt-4 rounded-xl border border-border bg-card/60 p-4">
          <button onClick={() => setVolcOpen(o => !o)} className="flex w-full items-start justify-between gap-3 text-left cursor-pointer">
            <div>
              <div className="font-display text-lg font-bold text-primary">🎙 豆包真人语音（可选）</div>
              <p className="mt-0.5 text-xs text-muted-foreground">接入火山引擎豆包语音合成（seed-tts 级真人音色）后，仿真选手发言、POI、教练辅导、裁判宣读全部用接近真人的自然语流播报，告别机械音</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 pt-1">
              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${volcReady() ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                {volcReady() ? '已启用 · 真人语音' : '未启用（浏览器语音）'}
              </span>
              <span className="text-muted-foreground text-sm">{volcOpen ? '▴' : '▾'}</span>
            </div>
          </button>
          {volcOpen && (
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">📖 一分钟开通指引（seed-tts 3.0，只需一枚 API Key）</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                  <li>打开火山引擎「豆包语音」控制台 <span className="font-mono text-foreground">console.volcengine.com/speech</span>，登录火山账号（需先完成实名认证）</li>
                  <li>开通「语音合成大模型 3.0」（seed-tts 3.0，新用户有免费额度，之后约 ¥1.4/千字符）</li>
                  <li>在控制台「概览页 → API 接入」或「API Key 管理」中创建一枚 <span className="font-mono text-foreground">API Key</span>，复制填到下面</li>
                </ol>
                <p className="mt-1.5">注意：这枚语音 Key 与上面方舟 LLM 的 Key 不通用，需要在语音控制台单独创建。Key 仅保存在你自己浏览器里，经公开语音代理原样转发给火山引擎，服务器不存储任何密钥。</p>
              </div>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">语音 API Key</span>
                <input type="password" value={volcCfg.apiKey} onChange={e => updateVolc({ apiKey: e.target.value })} placeholder="在豆包语音控制台创建的 API Key"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono outline-none focus:border-primary" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">选手音色池（每行一个 voice_id；默认 12 个英文真人音色含美式/英式，系统按选手性别与口音人设自动分配，同人同声）</span>
                <textarea rows={3} value={volcCfg.voices.join('\n')} onChange={e => updateVolc({ voices: e.target.value.split('\n').map(s => s.trim()).filter(Boolean) })}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-primary" />
              </label>
              {/* 角色音色试听面板：逐个试听各角色真人发音 */}
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-foreground">🎭 角色音色试听（点按任意音色即时试听）</p>
                  {playingVoice && <span className="text-[11px] font-semibold text-primary">合成播放中…</span>}
                </div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {VOLC_VOICE_CATALOG.map(v => (
                    <button key={v.id} onClick={() => playVoiceById(v.id)} disabled={!!playingVoice}
                      className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] cursor-pointer transition-colors ${playingVoice === v.id ? 'border-primary/60 bg-primary/10' : 'border-border hover:border-primary/40 hover:bg-primary/5'}`}>
                      <span className="min-w-0">
                        <span className="font-semibold text-foreground">{v.gender === 'f' ? '👩' : '👨'} {v.name}</span>
                        <span className="text-muted-foreground"> · {v.accent === 'gb' ? '英式' : '美式'} · {v.character}</span>
                      </span>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${playingVoice === v.id ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
                        {playingVoice === v.id ? '▶ 播放中' : '▶ 试听'}
                      </span>
                    </button>
                  ))}
                  {/* 裁判 / 教练专属音色 */}
                  <button onClick={() => playVoiceById(JUDGE_VOICE_ID)} disabled={!!playingVoice}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] cursor-pointer transition-colors ${playingVoice === JUDGE_VOICE_ID ? 'border-primary/60 bg-primary/10' : 'border-border hover:border-primary/40 hover:bg-primary/5'}`}>
                    <span className="min-w-0">
                      <span className="font-semibold text-foreground">⚖️ Peter 3.0</span>
                      <span className="text-muted-foreground"> · 裁判宣读 · 磁性有声书男声</span>
                    </span>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${playingVoice === JUDGE_VOICE_ID ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
                      {playingVoice === JUDGE_VOICE_ID ? '▶ 播放中' : '▶ 试听'}
                    </span>
                  </button>
                  <button onClick={() => playVoiceById(COACH_VOICE_ID)} disabled={!!playingVoice}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] cursor-pointer transition-colors ${playingVoice === COACH_VOICE_ID ? 'border-primary/60 bg-primary/10' : 'border-border hover:border-primary/40 hover:bg-primary/5'}`}>
                    <span className="min-w-0">
                      <span className="font-semibold text-foreground">🎓 Myra 3.0</span>
                      <span className="text-muted-foreground"> · 教练辅导 · 启发式教学女声</span>
                    </span>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${playingVoice === COACH_VOICE_ID ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
                      {playingVoice === COACH_VOICE_ID ? '▶ 播放中' : '▶ 试听'}
                    </span>
                  </button>
                </div>
                {voiceErr && <p className="mt-1.5 text-[11px] leading-relaxed text-amber-300">{voiceErr}</p>}
                <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                  系统按选手性别与口音人设从上方音色池自动分配（同人同声，尽量不同人不同声）；裁判宣读与教练辅导固定使用专属音色。语速由顶部「语音速度」档位统一控制。未配置 API Key 时试听不可用。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button onClick={() => updateVolc({ enabled: !volcCfg.enabled })}
                  className={`h-10 rounded-md border px-5 text-sm font-semibold cursor-pointer ${volcCfg.enabled ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground'}`}>
                  {volcCfg.enabled ? '✓ 真人语音已启用' : '启用真人语音'}
                </button>
                <button onClick={testVolc} disabled={volcTest === 'testing' || !volcCfg.apiKey.trim()}
                  className="h-10 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground cursor-pointer disabled:opacity-40">
                  {volcTest === 'testing' ? '合成测试中…' : '🔊 测试真人发音'}
                </button>
              </div>
              {volcTestMsg && (
                <p className={`text-xs leading-relaxed ${volcTest === 'ok' ? 'text-emerald-300' : 'text-amber-300'}`}>{volcTestMsg}</p>
              )}
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                提示：真人语音按句合成、连续播放，语流自然如播客；若某句合成失败会自动跳过，凭证或网络异常时无感回退浏览器语音，比赛流程永不被打断。未配置时建议用 <span className="text-foreground font-semibold">Microsoft Edge</span> 打开本站，会自动选用 Neural 神经网络音色。
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
