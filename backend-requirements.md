# WBD Voice Relay — 豆包真人语音中继代理（v2：seed-tts 3.0）

## 变更说明（v2）

上游接口已从旧的 `openspeech.bytedance.com`（AppID/Token 鉴权）切换为**豆包语音合成大模型 3.0（seed-tts 3.0）HTTP 流式接口**，鉴权改为单枚 `X-Api-Key`。如果你已实现 v1，请按本文档整体替换转发逻辑。

## 背景

我的前端应用「We Beg to Differ」（已发布的静态网站，地址 https://yhqb3gkyulzea.ok.kimi.link）需要调用火山引擎豆包语音 3.0 接口为辩论赛仿真选手生成真人级语音。该接口的 CORS 预检不允许浏览器携带 `X-Api-Key` 头直连，因此需要一个极简的后端中继代理。

**请不要重建任何前端 UI，只需要一个纯 API 后端。**

## 安全模型（重要）

- 服务端**不存储任何密钥、不持久化任何数据**（无数据库需求）。
- 每个请求由前端携带用户自己的语音 API Key，后端仅做转发。Key 绝不在服务端落盘、不写日志。

## API 契约

### GET /api/health

返回 200：`{"ok": true, "service": "wbd-voice-relay"}`

### POST /api/tts

请求头：
- `Content-Type: application/json`
- `X-Api-Key: <用户的豆包语音 API Key>`（必填，缺失返回 400）

请求体（JSON）：
```json
{
  "text": "要合成的文本",
  "voice_id": "multi_female_sarah_v3_uranus_bigtts",
  "speed": 1.0
}
```
- `text` 必填（≤ 2000 字符，超出截断）；`voice_id` 必填；`speed` 可选（0.5–2.0，默认 1.0）。

后端行为：转发到火山引擎 seed-tts 3.0 HTTP 流式接口
`POST https://voice.cn-beijing.volces.com/api/v3/text-to-speech/{voice_id}/streaming`
- 请求头：`X-Api-Key: <原样透传>`、`Content-Type: application/json`
- 请求体：
```json
{
  "text": "<text>",
  "model_id": "doubao-seed-tts-3.0",
  "output_format": { "format": "mp3", "sample_rate": 24000 },
  "voice_settings": { "speed": <speed> }
}
```
- 上游响应为 **JSONL 流**（`Content-Type: text/plain`）：逐行解析 JSON，收集所有 `"event": "audio"` 行的 `audio` 字段（base64 片段），直到出现 `"event": "final"` 行后停止；将全部片段**按顺序拼接**成一个完整的 base64 字符串（各片段本就是同一 mp3 的连续字节分片，直接字符串拼接即可）。

成功响应 200：
```json
{ "audio_base64": "<拼接后的完整 mp3 base64>", "encoding": "mp3" }
```

失败处理：
- 缺少必填头/字段 → 400 `{"error": "..."}`
- 上游返回非 200（其错误体是含 `"event":"error"` 的 JSON）→ 502 `{"error": "<上游 error.message 摘要>"}`（不要把 Key 写进错误信息）
- 上游 200 但流中出现 error 事件或没有任何 audio 事件 → 502

## CORS（关键）

必须正确响应 OPTIONS 预检，并在所有响应（含错误响应）上带 CORS 头：
- 允许的 Origin：放开为 `*`（本服务不存放任何凭证与数据，安全风险由用户自己的 Key 控制）
- 允许的方法：GET, POST, OPTIONS
- 允许的请求头：Content-Type, X-Api-Key

## 验收用例

1. `GET /api/health` → 200 且 JSON 含 `"ok": true`
2. `OPTIONS /api/tts`（带 Origin 与 Access-Control-Request-Headers: x-api-key,content-type）→ 返回正确的 Access-Control-Allow-* 头
3. `POST /api/tts` 不带 X-Api-Key 头 → 400
4. `POST /api/tts` 带伪造 Key 与合法 body → 502（上游鉴权失败透传），进程不崩溃

请实现真实服务端转发逻辑（不要 mock），完成后跑一遍验收用例，并保存一个可发布的版本。返回：版本信息、接口路径与示例、以及任何无法实现的点。不要声称已部署——本地 agent 会接着发布与验证。
