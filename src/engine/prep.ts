import type { CaseFile, Debater, Level, Side, Tactic } from './types'
import { TACTIC_NAMES } from './leaderboard'

export interface ChatMsg {
  id: string
  from: string
  isUser: boolean
  text: string
  /** 英文对照/朗读稿：有值时语音播报用英文，中文仅作屏幕显示 */
  en?: string
  /** llm = 在线大模型实时生成（带标识）；无值 = 内置脚本/模板 */
  src?: 'llm'
  at: number
}

/** 战术倾向英文名（备赛语音用） */
const TACTIC_EN: Record<Tactic, string> = {
  definer: 'definition fighter',
  flooder: 'argument flooder',
  'poi-hunter': 'POI aggressor',
  framer: 'frame controller',
  weigher: 'weighing specialist',
  balanced: 'all-rounder',
}

export interface PrepLine { zh: string; en: string }

/** 战术预警：根据对方阵容的战术倾向生成针对性提醒与应对建议（中英双版，语音播英文） */
export function tacticWarnings(opponents: Debater[]): PrepLine[] {
  const out: PrepLine[] = []
  const has = (t: Tactic) => opponents.some(o => o.tactic === t)
  if (has('definer')) out.push({
    zh: '⚠️ 对方有【定义战】选手：他们很可能在开局就挑战我方定义。对策——定义写得公平、窄而清晰，并预备一句防守话术："Our definition reflects the ordinary meaning of the motion; theirs rigs the debate."',
    en: 'Heads up: they run a definition fighter. Expect them to challenge our definition right at the start. Counter: keep our definition fair, narrow and clear, and prepare this line — "Our definition reflects the ordinary meaning of the motion; theirs rigs the debate."',
  })
  if (has('flooder')) out.push({
    zh: '⚠️ 对方有【铺阵型】选手：他们会堆 3 个以上论点。对策——别逐条追打！抓住他们最深的那个论点打穿机制，其余的用一句话打包："The rest are variations of the same logic, and it fails for the same reason."',
    en: 'Heads up: they run an argument flooder — three or more contentions coming at you. Do not chase every single one. Break the mechanism of their strongest argument, and group the rest in one line: "The rest are variations of the same logic, and it fails for the same reason."',
  })
  if (has('poi-hunter')) out.push({
    zh: '⚠️ 对方有【POI 侵略型】选手：会在你的 POI 窗口频繁起立。对策——发言前就想好 2 句 POI 应答模板，接 1-2 个，答完立刻回到主线，别被带节奏。',
    en: 'Heads up: they run a POI aggressor — they will be on their feet constantly during your protected window. Prepare two short POI answers in advance, take one or two, answer fast, and snap straight back to your main line. Do not let them set your tempo.',
  })
  if (has('framer')) out.push({
    zh: '⚠️ 对方有【框架型】选手：会试图让裁判用他们的标准衡量全场。对策——我们发言开头就立住自己的评判标准，并在每个交锋点结尾回扣它。',
    en: 'Heads up: they run a frame controller — they will try to make the judge weigh the whole round on their standard. Plant our own framework at the top of every speech, and tie every clash point back to it.',
  })
  if (has('weigher')) out.push({
    zh: '⚠️ 对方有【权衡型】选手：收尾时会做漂亮的 weighing。对策——不要把比较留到最后，每个论点讲完就补一句小权衡（范围/概率/不可逆性），让裁判习惯用我们的比较框架。',
    en: 'Heads up: they run a weighing specialist — expect polished weighing at the end. Do not save comparison for the last speech. After every argument, add one line of weighing — scope, probability, irreversibility — so the judge gets used to our comparative frame.',
  })
  if (!out.length) out.push({
    zh: '对方阵容比较均衡，没有明显的极端战术。按我们的节奏打，注意每个交锋点都做权衡。',
    en: 'Their lineup looks balanced — no extreme tactical lean. Play our own game, and remember to weigh every clash point.',
  })
  return out
}

/** 赛前 15 分钟团队讨论：队友按时间表主动发言（语音播英文，屏幕中文+英文对照） */
export function buildPrepScript(
  side: Side, myCase: CaseFile, oppCaseGuess: CaseFile, teammates: Debater[], motion: string, level: Level,
  opponents: Debater[] = [],
): Array<{ atSec: number; from: string; text: string; en: string }> {
  const names = teammates.map(t => t.name)
  const n = (i: number) => names[i % Math.max(1, names.length)] ?? '队友'
  const sideZh = side === 'prop' ? '正方' : '反方'
  const sideEn = side === 'prop' ? 'Proposition' : 'Opposition'
  const items: Array<{ atSec: number; from: string; text: string; en: string }> = []

  items.push({
    atSec: 1, from: n(0),
    text: `时间紧，我们先把分工定下来：前 5 分钟头脑风暴 + 定框架，中间 7 分钟各自写提纲，最后 3 分钟对口径。我们是${sideZh}，辩题：「${motion}」。`,
    en: `Time is tight, so let's lock the split: first five minutes brainstorm and set the framework, middle seven minutes everyone writes their own outline, last three minutes we align. We are ${sideEn}. The motion: ${motion}.`,
  })
  // 战术准备室：对方阵容情报与针对性预警
  if (opponents.length) {
    const intel = opponents.map(o => `${o.name}${o.styleTag ? `（${o.styleTag}${o.tactic ? `·${TACTIC_NAMES[o.tactic]}` : ''}）` : ''}`).join('、')
    const intelEn = opponents.map(o => `${o.name}${o.tactic ? `, a ${TACTIC_EN[o.tactic]}` : ''}`).join('; ')
    items.push({
      atSec: 45, from: n(1),
      text: `先通报对方阵容情报：${intel}。`,
      en: `Quick intel on their lineup: ${intelEn}.`,
    })
    tacticWarnings(opponents).forEach((w, i) => {
      items.push({ atSec: 60 + i * 20, from: n(i % 2), text: w.zh, en: w.en })
    })
  }
  const off = opponents.length ? 60 : 0
  items.push({
    atSec: 90 + off, from: n(1),
    text: `定义我先抛个半成品：${myCase.definition}——你觉得这样写公平吗？会不会被对方抓住挑战？帮我挑挑毛病。`,
    en: `Here's my half-formed definition draft: ${myCase.definition} — but does it feel fair to you? Could they challenge it? Tear it apart for me.`,
  })
  items.push({
    atSec: 150 + off, from: n(0),
    text: `评判标准我想到一个：${myCase.framework} 但我没把握——你觉得裁判会买账吗？你有没有更好的尺子？`,
    en: `One framework idea: ${myCase.framework} — but I'm not sold on it. Would the judge buy it? Do you have a better yardstick?`,
  })
  myCase.args.forEach((a, i) => {
    items.push({
      atSec: 220 + off + i * 60, from: n(i),
      text: `我想到一个可能的方向（${a.zh}）：${a.claim}。机制大概是：${a.because}——但这一步我还没想透，你觉得站得住吗？${level !== 'novice' ? `比如 ${a.example} 这个例子能帮我救回来吗？` : ''}你帮我戳一戳。`,
      en: `I'm toying with a direction — ${a.claim}. The mechanism might be: ${a.because} — but I haven't thought that link through. Does it hold?${level !== 'novice' ? ` Could the example of ${a.example} rescue it?` : ''} Poke holes in it for me.`,
    })
  })
  items.push({
    atSec: 560, from: n(0),
    text: `换位思考一下：对方最可能打什么？我猜是${oppCaseGuess.args.map(a => `「${a.claim}」`).slice(0, 2).join('、')}。如果是你，你会从哪里下手——断他们的因果链，还是 even if 之后在比较里赢回来？`,
    en: `Let's switch shoes: what will they most likely run? My guess: ${oppCaseGuess.args.map(a => `"${a.claim}"`).slice(0, 2).join(', ')}. If it were you, where would you attack first — break their causal chain, or even-if it and win the weighing?`,
  })
  items.push({
    atSec: 680, from: n(1),
    text: 'POI 准备：对方发言时我们至少准备 2 个问题，要短、要打在对方机制最弱的一环。我们自己发言时记得接 1-2 个 POI，全程不接会被扣分。',
    en: "POI prep: have at least two questions ready for their speeches — short, aimed at the weakest link in their mechanism. And when we speak, take one or two POIs; refusing all of them costs speaker points.",
  })
  items.push({
    atSec: 760, from: n(0),
    text: '最后对一下口径：每人 2 个论点以内，观点→解释→例子→回扣辩题，别写成小作文照着念。有问题随时在讨论里说。',
    en: "Final alignment: two contentions each at most — claim, reasoning, example, then tie back to the motion. No essays read off the page. Shout in the chat if anything comes up.",
  })
  return items
}

/** 队友对用户输入的规则化回应（中英双版，语音播英文） */
export function teammateReply(input: string, myCase: CaseFile, oppCaseGuess: CaseFile, _side: Side): PrepLine {
  const t = input.toLowerCase()
  if (/定义|define|definition/.test(t)) return {
    zh: `关于定义，我建议这样说：${myCase.definition} 关键是别让定义显得偏袒我方，公平合理的定义才站得住。`,
    en: `On the definition, I'd run it like this: ${myCase.definition} The key is not to make it look rigged in our favour — only a fair, reasonable definition survives a challenge.`,
  }
  if (/论点|argument|claim|观点/.test(t)) return {
    zh: `我们手上的论点牌有：${myCase.args.map((a, i) => `${i + 1}. ${a.zh}——${a.claim}`).join('；')}。你更想主打哪一个？`,
    en: `Here's our hand of arguments: ${myCase.args.map((a, i) => `${i + 1}. ${a.claim}`).join('; ')}. Which one do you want to lead with?`,
  }
  if (/反驳|rebut|对方|攻击/.test(t)) return {
    zh: `预判对方会说：${oppCaseGuess.args.map(a => `「${a.claim}」`).join('、')}。回应思路：先指出对方没证明机制（为什么会发生？），再用 even if 做权衡。`,
    en: `Expect them to say: ${oppCaseGuess.args.map(a => `"${a.claim}"`).join(', ')}. Response plan: first show they never proved the mechanism — why would it actually happen? — then even-if it and win the weighing.`,
  }
  if (/poi|质询|提问/.test(t)) return {
    zh: 'POI 要短而尖：挑对方因果链最弱的一环问“你怎么证明这会发生？”或者“受影响的是谁？”。对方发言的开放窗口内大胆举手。',
    en: 'POIs should be short and sharp: aim at the weakest link in their causal chain — "How do you prove this actually happens?" or "Who exactly is affected?" Get on your feet the moment their window opens.',
  }
  if (/分工|谁.*讲|安排/.test(t)) return {
    zh: '分工建议：一辩立框架和前两个论点，二辩负责反驳加推进，三辩/Reply 整理交锋点做权衡。每个人都可以主动认领。',
    en: 'Suggested split: first speaker sets the framework and the opening contentions, second speaker rebuilds and extends, third and Reply crystallise the clashes and weigh. Feel free to claim your piece.',
  }
  if (/例子|example|证据|evidence/.test(t)) return myCase.args[0]
    ? {
      zh: `可以用这个例子：${myCase.args[0].example}。记住例子要短，说完立刻回扣论点。`,
      en: `You can use this example: ${myCase.args[0].example}. Keep examples short — deliver it, then tie straight back to the claim.`,
    }
    : {
      zh: '例子贵精不贵多，一个讲透的例子胜过三个一笔带过的。',
      en: 'Quality over quantity — one example fully explained beats three mentioned in passing.',
    }
  if (/时间|分配|流程/.test(t)) return {
    zh: '建议节奏：前 5 分钟风暴定框架，中间写提纲，最后 3 分钟互相对口径。发言结构三段式：先说要讲什么，再逐条讲，最后回扣为什么我方赢。',
    en: "Suggested rhythm: five minutes to brainstorm and set the framework, then write your outline, then three minutes to align. Structure each speech in three moves: signpost what you'll say, argue it point by point, then close on why we win.",
  }
  const fallbacks: PrepLine[] = [
    {
      zh: `有意思——顺着这个往下想：它最后影响到谁？影响多大？你先说说，我们再看看能不能挂到「${myCase.framework}」这把尺子下面。`,
      en: `Interesting — push it one step further: who does it end up affecting, and how much? You take a stab first, then we can check whether it hangs off our framework of "${myCase.framework}".`,
    },
    {
      zh: '这个火花我喜欢。先别急着定型——你觉得它最弱的一环在哪里？对方会从哪里打？',
      en: 'I like that spark. Before we lock it in — where is its weakest link? Where would they attack it?',
    },
    {
      zh: '让我想到前几天看到的一个新闻/例子……回头我找找。先记下你这个点——你再说两句，我们把机制聊透？',
      en: "That reminds me of a news story I saw the other day — I'll dig it up later. Your point is noted — tell me a bit more so we can flesh out the mechanism together?",
    },
  ]
  return fallbacks[Math.floor(Math.random() * fallbacks.length)]
}

/** WSDA 1v1 单人备赛引导（无队友，语音播英文） */
export function buildSoloPrepScript(side: Side, myCase: CaseFile, oppCaseGuess: CaseFile, _motion: string, opponents: Debater[] = []): Array<{ atSec: number; from: string; text: string; en: string }> {
  const items: Array<{ atSec: number; from: string; text: string; en: string }> = [
    {
      atSec: 1, from: '备赛引导',
      text: `你是${side === 'prop' ? '正方（支持辩题）' : '反方（反对辩题）'}。15 分钟建议这样分：5 分钟理解辩题与查资料，7 分钟写立论，3 分钟预测对手并准备盘问问题。`,
      en: `You are ${side === 'prop' ? 'Proposition, defending the motion' : 'Opposition, arguing against the motion'}. Split your fifteen minutes like this: five minutes to unpack the motion and research, seven minutes to write your case, three minutes to predict your opponent and draft crossfire questions.`,
    },
  ]
  if (opponents.length) {
    const o = opponents[0]
    items.push({
      atSec: 45, from: '备赛引导',
      text: `对手情报：${o.name}${o.styleTag ? `——${o.styleTag}` : ''}${o.tactic ? `，战术倾向【${TACTIC_NAMES[o.tactic]}】` : ''}。`,
      en: `Opponent intel: ${o.name}${o.tactic ? `, tactically a ${TACTIC_EN[o.tactic]}` : ''}.`,
    })
    tacticWarnings(opponents).forEach((w, i) => items.push({ atSec: 60 + i * 20, from: '备赛引导', text: w.zh, en: w.en }))
  }
  items.push(
    {
      atSec: 150, from: '备赛引导',
      text: `破题第一步，下定义：${myCase.definition}`,
      en: `Step one, define the motion: ${myCase.definition}`,
    },
    {
      atSec: 240, from: '备赛引导',
      text: `第二步，搭 Case。每个论点按 Claim → Reasoning → Impact 三步：${myCase.args.map((a, i) => `论点${i + 1}（${a.zh}）：${a.claim}`).join('；')}。`,
      en: `Step two, build the case. Every argument runs Claim, Reasoning, Impact: ${myCase.args.map((a, i) => `contention ${i + 1}: ${a.claim}`).join('; ')}.`,
    },
    {
      atSec: 460, from: '备赛引导',
      text: `第三步，预测对手：对方最可能说${oppCaseGuess.args.map(a => `「${a.claim}」`).slice(0, 2).join('、')}。为每一点写一句反驳：对方哪里没证明？哪里以偏概全？`,
      en: `Step three, predict your opponent. Their most likely lines: ${oppCaseGuess.args.map(a => `"${a.claim}"`).slice(0, 2).join(', ')}. For each one, draft a one-line rebuttal: what did they fail to prove? Where did they over-generalise?`,
    },
    {
      atSec: 640, from: '备赛引导',
      text: '最后：准备 2 个交叉盘问问题（问对方机制的断点），并把小结的权衡句想好——“即便对方赢下 X，我方的影响仍然更大，因为……”',
      en: 'Finally: prepare two crossfire questions aimed at the breakpoints in their mechanism, and pre-write your weighing line — "Even if they win X, our impact still outweighs, because..."',
    },
  )
  return items
}
