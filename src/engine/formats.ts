import type { FormatDef, SpeechSlot } from './types'

const s = (min: number) => min * 60

function slot(partial: Partial<SpeechSlot> & Pick<SpeechSlot, 'id' | 'label' | 'roleEn' | 'side' | 'durationSec' | 'kind' | 'duty'>): SpeechSlot {
  return { team: partial.side === 'prop' ? 'PROP' : 'OPP', userSelectable: true, ...partial }
}

/* ---------------- WSDA Junior 即兴辩论（一对一） ---------------- */
const wsdaSlots: SpeechSlot[] = [
  slot({ id: 'prop-c', label: '正方立论', roleEn: 'PRO Constructive', side: 'prop', durationSec: s(2), kind: 'constructive', speakerNo: 1, duty: '确立主张：Claim + Reasoning + Impact，搭建本方 Case' }),
  slot({ id: 'cx-1', label: '反方盘问正方', roleEn: 'CON questions PRO', side: 'opp', durationSec: s(1), kind: 'crossexam', userSelectable: false, duty: '反方就正方立论提问，双方问答' }),
  slot({ id: 'opp-c', label: '反方立论', roleEn: 'CON Constructive', side: 'opp', durationSec: s(2), kind: 'constructive', speakerNo: 1, duty: '确立反方主张，搭建反方 Case' }),
  slot({ id: 'cx-2', label: '正方盘问反方', roleEn: 'PRO questions CON', side: 'prop', durationSec: s(1), kind: 'crossexam', userSelectable: false, duty: '正方就反方立论提问，双方问答' }),
  slot({ id: 'prep-1', label: '强制准备时间', roleEn: 'Mandatory Prep', side: 'prop', durationSec: s(1), kind: 'prepbreak', userSelectable: false, duty: '双方各 1 分钟准备驳论' }),
  slot({ id: 'prop-r', label: '正方驳论', roleEn: 'PRO Rebuttal', side: 'prop', durationSec: s(2), kind: 'rebuttal', speakerNo: 1, duty: '逐条攻击反方论点的逻辑链，修补本方被攻击处' }),
  slot({ id: 'opp-r', label: '反方驳论', roleEn: 'CON Rebuttal', side: 'opp', durationSec: s(2), kind: 'rebuttal', speakerNo: 1, duty: '逐条攻击正方论点的逻辑链，修补本方被攻击处' }),
  slot({ id: 'prep-2', label: '强制准备时间', roleEn: 'Mandatory Prep', side: 'prop', durationSec: s(1), kind: 'prepbreak', userSelectable: false, duty: '双方各 1 分钟准备小结' }),
  slot({ id: 'prop-s', label: '正方小结', roleEn: 'PRO Final Focus', side: 'prop', durationSec: s(2), kind: 'summary', speakerNo: 1, duty: '收拢交锋点并做权衡比较，告诉裁判为什么正方赢' }),
  slot({ id: 'opp-s', label: '反方小结', roleEn: 'CON Final Focus', side: 'opp', durationSec: s(2), kind: 'summary', speakerNo: 1, duty: '收拢交锋点并做权衡比较，告诉裁判为什么反方赢' }),
]

/* ---------------- JWSD（NHSDLC 青少年世界学校辩论，3v3） ---------------- */
function jwsdSlots(): SpeechSlot[] {
  const main = (no: number, side: 'prop' | 'opp', duty: string): SpeechSlot =>
    slot({
      id: `${side}${no}`, label: `${side === 'prop' ? '正方' : '反方'}${['一', '二', '三'][no - 1]}辩`,
      roleEn: `${side === 'prop' ? 'Prop' : 'Opp'} Speaker ${no}`, side, durationSec: s(4), kind: 'constructive',
      poi: { startSec: 60, endSec: 180 }, speakerNo: no, duty,
    })
  return [
    main(1, 'prop', '清晰定义辩题，搭建正方框架，提出 2 个核心论点'),
    main(1, 'opp', '回应定义（必要时），反驳正方一辩，搭建反方框架'),
    main(2, 'prop', '反驳反方一辩，扩展本方论证并补充新论据'),
    main(2, 'opp', '反驳正方，扩展反方论证并补充新论据'),
    main(3, 'prop', '整理交锋点（clash），逐点比较，展示正方胜利路径'),
    main(3, 'opp', '整理交锋点（clash），逐点比较，展示反方胜利路径'),
    slot({ id: 'opp-reply', label: '反方 Reply', roleEn: 'Opp Reply', side: 'opp', durationSec: s(2), kind: 'reply', duty: '由一辩或二辩担任：把全场归纳为 2-3 个交锋点，证明反方获胜，不得提新论点' }),
    slot({ id: 'prop-reply', label: '正方 Reply', roleEn: 'Prop Reply', side: 'prop', durationSec: s(2), kind: 'reply', duty: '由一辩或二辩担任：压轴总结，证明正方获胜，不得提新论点' }),
  ]
}

/* ---------------- WSDC（世界学校辩论锦标赛，3v3） ---------------- */
function wsdcSlots(): SpeechSlot[] {
  const main = (no: number, side: 'prop' | 'opp', duty: string): SpeechSlot =>
    slot({
      id: `${side}${no}`, label: `${side === 'prop' ? '正方' : '反方'}${['一', '二', '三'][no - 1]}辩`,
      roleEn: `${side === 'prop' ? 'Prop' : 'Opp'} Speaker ${no}`, side, durationSec: s(8), kind: 'constructive',
      poi: { startSec: 60, endSec: 420 }, speakerNo: no, duty,
    })
  return [
    main(1, 'prop', '定义辩题、给出评判框架，提出 2-3 个机制完整的论点'),
    main(1, 'opp', '回应定义与框架，反驳正方一辩，立起反方核心论点'),
    main(2, 'prop', '系统性反驳反方一辩，推进本方论证并补充新分析'),
    main(2, 'opp', '系统性反驳正方，推进反方论证并补充新分析'),
    main(3, 'prop', 'clash by clash 反驳与权衡（不提新论点），证明正方胜利路径'),
    main(3, 'opp', 'clash by clash 反驳与权衡（不提新论点），证明反方胜利路径'),
    slot({ id: 'opp-reply', label: '反方 Reply', roleEn: 'Opp Reply', side: 'opp', durationSec: s(4), kind: 'reply', duty: '由一辩或二辩担任：有立场地“ adjudicate ”全场，归纳 2-3 个交锋点，不得提新论点' }),
    slot({ id: 'prop-reply', label: '正方 Reply', roleEn: 'Prop Reply', side: 'prop', durationSec: s(4), kind: 'reply', duty: '由一辩或二辩担任：压轴总结，证明正方获胜，不得提新论点' }),
  ]
}

/* ---------------- BP（英国议会制，四队八人） ---------------- */
function bpSlots(): SpeechSlot[] {
  const bp = (id: string, label: string, roleEn: string, side: 'prop' | 'opp', team: string, duty: string): SpeechSlot =>
    ({ id, label, roleEn, side, team, durationSec: s(7), kind: 'constructive', poi: { startSec: 60, endSec: 360 }, userSelectable: true, duty })
  return [
    bp('pm', '首相', 'Prime Minister (PM)', 'prop', 'OG', '定义辩题、框定讨论范围，提出正方一队 2-3 个核心论点'),
    bp('lo', '反对党领袖', 'Leader of Opposition (LO)', 'opp', 'OO', '回应定义，反驳 PM，立起反方一队的主要论点'),
    bp('dpm', '副首相', 'Deputy Prime Minister (DPM)', 'prop', 'OG', '反驳 LO、修补本方论点，补充新论据加固正方一队'),
    bp('dlo', '反对党副领袖', 'Deputy Leader of Opposition (DLO)', 'opp', 'OO', '继续反驳正方一队，补充新角度充实反方上院'),
    bp('mg', '政府阁员', 'Member of Government (MG)', 'prop', 'CG', '提出正方“延伸论点”：与上院一致但更深入的新角度，压过 OG'),
    bp('mo', '反对党阁员', 'Member of Opposition (MO)', 'opp', 'CO', '重点反驳 MG 的延伸，提出反方二队自己的延伸论点'),
    bp('gw', '政府党鞭', 'Government Whip (GW)', 'prop', 'CG', '站在全场高度梳理交锋点，证明正方阵营胜出；不得提新论点'),
    bp('ow', '反对党党鞭', 'Opposition Whip (OW)', 'opp', 'CO', '压轴总结，证明反方阵营胜出；不得提新论点'),
  ]
}

export const FORMATS: FormatDef[] = [
  {
    id: 'wsda', name: 'WSDA 即兴辩论', nameEn: 'Junior Extemporaneous Debate', desc: '一对一 · 15 分钟准备 · 立论/交叉盘问/驳论/小结全部 2 分钟',
    teamDesc: '1v1 个人赛', prepMin: 15, slots: wsdaSlots, scoring: 'wsda',
    scoringDesc: ['每位辩手 18 分为基准分', 'Analysis / Reasoning / Rebuttal / Cross Examination / Delivery / Overall Impact 六项各加 0-2 分', '总分区间 18-30'],
    notes: ['所有发言均为保护时间，不可打断', '交叉盘问环节 1 分钟，一问一答', '即兴赛制不要求引用数据，重在逻辑链完整'],
  },
  {
    id: 'jwsd', name: 'JWSD 青少年世界学校辩论', nameEn: 'Junior World Schools Debate', desc: '3v3 · 4 分钟立论 · 2 分钟 Reply · POI 开放窗口 1:00-3:00',
    teamDesc: '每队 3 人上场 + Reply（由一/二辩担任）', prepMin: 15, slots: jwsdSlots(), scoring: 'wsdc',
    scoringDesc: ['按 Content（内容）/ Style（表达）/ Strategy（策略）评分', '主发言 60-80 分，Reply 30-40 分', '全队总分高者获胜'],
    notes: ['POI 仅在各队前三次主发言的 1:00-3:00 开放（发言后 1 分钟～结束前 1 分钟），提问与应答各不超过 20 秒', '发言人应至少接受 1 个 POI，全部拒绝会被扣分', 'Reply 只能由一辩或二辩完成，不得提新论点', 'JWSD 允许三辩补充新的理由、机制、例子与影响'],
  },
  {
    id: 'wsdc', name: 'WSDC 世界学校辩论', nameEn: 'World Schools Debating Championships', desc: '3v3 · 8 分钟主发言 · 4 分钟 Reply · POI 开放窗口 1:00-7:00',
    teamDesc: '每队 3 人上场 + Reply（由一/二辩担任）', prepMin: 15, slots: wsdcSlots(), scoring: 'wsdc',
    scoringDesc: ['Content 40% / Style 40% / Strategy 20%', '主发言 60-80 分，Reply 30-40 分（内容/风格/策略 20/20/10）', '全队总分高者获胜'],
    notes: ['POI 在主发言的第 1-7 分钟开放，首尾 1 分钟为保护时间', 'POI 提问与应答各不超过 20 秒，惯例是每次发言接受 2 个左右', 'Reply 反方先讲、正方压轴，只能由一辩或二辩担任', '三辩严禁新论点，核心工作是 clash by clash 的权衡比较'],
  },
  {
    id: 'bp', name: 'BP 英国议会制（外研社杯）', nameEn: 'British Parliamentary', desc: '四队八人 · 每人 7 分钟 · POI 开放窗口 1:00-6:00 · 四队排名制',
    teamDesc: 'OG / OO / CG / CO 四队，每队 2 人，同阵营两队也是对手', prepMin: 15, slots: bpSlots(), scoring: 'bp',
    scoringDesc: ['Matter（内容）/ Manner（表达）/ Method（策略）三维度', '四支队伍分别排名 1-4 名', '循环赛积分：第 1 名 3 分、第 2 名 2 分、第 3 名 1 分、第 4 名 0 分'],
    notes: ['第 1 分钟与最后 1 分钟为保护时间，POI 在 1:00-6:00 开放', 'POI 提问与应答各不超过 20 秒', '下半场（CG/CO）必须与上半场方向一致且提出“延伸论点”', '党鞭（GW/OW）只能归纳比较，不得提新论点', '全程不接任何 POI 会被酌情扣分'],
  },
]

export const LEVELS = [
  { id: 'novice' as const, name: '初级', desc: '刚接触辩论：论点较直接，机制链不完整，POI 较少且温和，适合入门训练', stats: [35, 50] },
  { id: 'intermediate' as const, name: '中级', desc: '有比赛经验：论点有机制与例证，会主动权衡，POI 有针对性', stats: [55, 75] },
  { id: 'advanced' as const, name: '高级', desc: '成熟辩手：完整因果链 + 利益相关者分析 + 权衡比较，POI 尖锐、即兴反应快', stats: [78, 95] },
]
