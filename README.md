# We Beg to Differ · 不敢苟同

多赛制模拟辩论训练软件 —— 与 AI 辩手打满全场，从立论、盘问、驳论到总结陈词，由 AI 裁判评判并给出教练反馈。

## 支持的赛制

- **WSDA Junior 即兴辩论**（一对一）：立论 / 盘问 / 驳论 / 小结
- **JWSD 青少年世界学校辩论**（3v3）：主发言含 POI 环节，附 Reply 陈词
- **WSDC 世界学校辩论锦标赛**（3v3）：8 分钟主发言 + POI + Reply

## 功能

- 辩题库与随机抽题，准备阶段框架指引
- AI 对手与队友（可切换立场、难度、语言中英双语）
- 发言计时、POI 提醒、强制准备时间
- AI 裁判裁决 + 逐条评判理由
- 教练反馈报告、历史战绩与积分榜

## 技术栈

React + TypeScript + Vite + Tailwind CSS + shadcn/ui，AI 能力由可选的后端引擎提供（见 `backend-requirements.md`）。

## 本地运行

```bash
npm install
npm run dev
```

Windows 下也可直接双击 `启动辩论训练场.bat`。

## 构建

```bash
npm run build
```
