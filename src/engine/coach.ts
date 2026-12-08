import { topWeaknesses } from './leaderboard'

export interface CoachTurn {
  from: 'coach' | 'user'
  text: string
}

/** Socratic pre-match coaching: questions and probes only — never hands over arguments or answers */
export interface CoachScript {
  stage: string
  question: string
  followups: string[]  // probe pool after the user answers
}

export function buildCoachScript(motion: string, sideZh: string): CoachScript[] {
  const weak = topWeaknesses().slice(0, 2)
  const sideEn = sideZh === '正方' ? 'Proposition' : 'Opposition'
  // 通用英文攻击与追问（知识库原文为中文，辅导环节要求全英文，故此处用教练通用话术）
  const genericAttack1 = 'Your mechanism assumes people actually change their behavior — but inertia beats policy in the real world'
  const genericAttack2 = 'Your impact only reaches a small group, while our side of the house affects everyone'
  const genericProbe = 'What piece of evidence would make a judge believe this link — a study, a statistic, a historical case? Name one.'
  const genericWeighing = 'Which impact can the world least afford to get wrong — even at low probability?'

  const script: CoachScript[] = [
    {
      stage: 'Framing',
      question: `I'm your coach. Before we start — no research, no arguments yet. Just tell me: after reading "${motion}", what are the first three words that jump into your head? And why those three?`,
      followups: [
        'Of those three words, which definition is most likely to become the battlefield of the whole round?',
        'If the judge could remember only one word, which one do you want it to be?',
        'Which word will the other side try to redefine? How would they define it?',
      ],
    },
    {
      stage: 'Stakeholders',
      question: 'Now grab pen and paper: list everyone this motion affects — including the people who are not in the room. Then tell me: who gains the most? Who pays the highest price? Who has the least voice?',
      followups: [
        'From your list, which group will the other side definitely build their case on? Describe one concrete day in that person\'s life.',
        'The most silent stakeholder — who speaks for them? You, or the other side?',
        'If we rank your list by "worst-off first", how does the order change?',
      ],
    },
    {
      stage: 'Clash',
      question: `You are ${sideEn}. But forget your side for a moment: come up with the single STRONGEST argument for each side — the strongest, not the easiest. Tell me when you have both.`,
      followups: [
        'Is the argument you built for the other side actually stronger than your own? Be honest.',
        'Are those two best arguments even on the same battlefield — or are they talking past each other?',
        'Now back to your side: does your strongest argument survive the strongest attack you just built yourself?',
      ],
    },
    {
      stage: 'Mechanism',
      question: 'Pick the argument you trust most. Now answer four questions — skip none: ① Why does it happen? ② Whose behavior changes because of it? ③ How likely is that change in the real world? ④ Who is affected at the end, and how deeply?',
      followups: [
        'Which link in your mechanism is the weakest? Where would the opposing coach attack it?',
        genericProbe,
        'Say the mechanism out loud three times as "because... therefore... therefore..." — each round with one more concrete detail than the last.',
      ],
    },
    {
      stage: 'Rebuttal Drill',
      question: `Switch sides. I'm the opposing coach now. Here is our most likely attack on you: "${genericAttack1}". You have 30 seconds — what's your first response?`,
      followups: [
        `Not enough. Take this one too: "${genericAttack2}". This time do you deny it, or use "even if..."? Why?`,
        'Rebuttal has three levels: "you are wrong", "you have not proven it", and "even if true, it doesn\'t matter". Which level did you just use? Which level should the strongest rebuttal use?',
      ],
    },
    {
      stage: 'Weighing',
      question: 'Final stage. Assume both sides\' arguments stand — now the round is decided by whose impacts matter more. Measure your case with the four scales: scope (how many people), magnitude (how heavily), probability (how likely), reversibility (can it be undone). On which scale do you win?',
      followups: [
        'On which scale does the OTHER side win? How do you prove your scale matters more?',
        'Imagine the judge gives you 30 seconds for a final crystallization: which single sentence wins you the round?',
        genericWeighing,
      ],
    },
  ]

  // Targeted correction drills for historical weaknesses
  if (weak.length > 0) {
    const w = weak[0]
    const drill: Record<string, CoachScript> = {
      mechanism: {
        stage: 'Fix: Mechanism Depth',
        question: 'Coach noticed your past ballots flagged "incomplete mechanism" more than once. Extra drill today: give me any one of your arguments, and I will ask "why" five times in a row — until it annoys you. That is exactly how real mechanism depth is built. Go.',
        followups: [
          'Why? — don\'t stop, that was only the first why.',
          'Go deeper: why does THAT happen?',
          'Keep going: who in this link has the incentive to act this way?',
          'Fourth why: if this link fails, does the whole chain still stand?',
          'Final one: compress that five-step causal chain into a 15-second version. That is the version you use on stage.',
        ],
      },
      poi: {
        stage: 'Fix: POI Play',
        question: 'You were too passive on POIs in past rounds. Simple rule: you now ask ME three questions about this motion — each under 15 seconds, and each must hit a mechanism, not a fact. Go.',
        followups: [
          'What is the attack point of that question? If the speaker blocks it with one sentence, what do you chase?',
          'Good question. But a POI is not a speech — cut every adjective and ask it again.',
          'Which of your three questions is most likely to be taken? Why would the speaker choose to take it?',
        ],
      },
      time: {
        stage: 'Fix: Time Management',
        question: 'Your speaking-time utilization has been low. Today we do one thing only: in 60 seconds, deliver "definition + one argument + one impact line". Fixed structure: 10s framing, 40s argument, 10s tie-back. Go.',
        followups: [
          'Now cut half the warm-up and do it again.',
          'Timing sense comes from rehearsal, not talent. Compress what you just said into 40 seconds.',
          'Good. Now deliver the same content in 90 seconds — you will find filling time is harder than cutting, and that is an argument-depth problem.',
        ],
      },
      notes: {
        stage: 'Fix: Review Habit',
        question: 'Your post-round notes have been thin, which makes judge feedback hard to aim. New rule from today: after this session, write down in three sentences your strongest idea, your weakest link, and one question to look up. Say them out loud first.',
        followups: [
          'The "weakest link" is not specific enough — name the exact sentence, the exact moment.',
          'Turn the "question to look up" into a checkable, factual question.',
        ],
      },
    }
    script.splice(4, 0, drill[w.key] ?? drill.mechanism)
  }

  return script
}

/** Coach's instant reaction to the user's answer: catch it first, then probe deeper. Never answers for them. */
export function coachReact(answer: string, followups: string[], step: number): string {
  const len = answer.trim().length
  const follow = followups[step % followups.length]
  let prefix: string
  if (len < 15) {
    prefix = 'Stop. That answer is too short — you are still at the level of opinion. Stretch it into one full sentence: who, under what conditions, does what, with what result.'
  } else if (len < 60) {
    prefix = 'The direction is there. But what I heard is a conclusion, not the reasoning.'
  } else if (/because|therefore|so that|leads to|means that|results in/i.test(answer)) {
    prefix = 'Good — that answer has a causal chain in it. That is what judges reward.'
  } else {
    prefix = 'The information is there, but I have not heard the "why" yet.'
  }
  return `${prefix}\n\nProbe: ${follow}`
}
