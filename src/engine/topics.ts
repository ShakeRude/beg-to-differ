import type { Argument } from './types'

export interface Theme {
  id: string
  name: string
  keywords: string[]
  pro: Argument[]
  con: Argument[]
  pois: string[]
}

const T = (
  id: string, name: string, keywords: string[],
  pro: Array<[string, string, string, string, string]>,
  con: Array<[string, string, string, string, string]>,
  pois: string[],
): Theme => ({
  id, name, keywords,
  pro: pro.map(a => ({ tag: a[0], claim: a[1], because: a[2], example: a[3], impact: a[4], zh: a[0] })),
  con: con.map(a => ({ tag: a[0], claim: a[1], because: a[2], example: a[3], impact: a[4], zh: a[0] })),
  pois,
})

export const THEMES: Theme[] = [
  T('education', '教育', ['education', 'school', 'student', 'teacher', 'exam', 'homework', 'tutor', 'college', 'university', 'curriculum', '学习', '教育', '学校', '考试', '老师'],
    [
      ['公平', 'this policy narrows the opportunity gap between privileged and disadvantaged students', 'when rules are the same for everyone, family wealth matters less and personal effort matters more, so children from ordinary families get a fairer starting line', 'after tutoring bans, students compete on classroom learning rather than on who can afford expensive after-school academies', 'a fairer education system means talent is no longer wasted because of poverty, which benefits the whole society'],
      ['能力成长', 'students develop real skills and independence instead of just following instructions', 'when young people must make their own choices and face consequences, they build critical thinking and self-discipline that lectures cannot teach', 'students who plan their own study schedule consistently outperform passive learners in long-term retention', 'a generation that can think independently is the foundation of innovation and social progress'],
      ['身心健康', 'this protects students mental health and motivation to learn', 'excessive pressure produces anxiety and burnout, which destroys curiosity, the very engine of learning', 'schools that reduced high-stakes testing saw dropout rates and reported anxiety fall significantly', 'mentally healthy students learn better for life, while burned-out students may never recover their love of learning'],
    ],
    [
      ['执行难', 'this policy looks good on paper but fails in real classrooms', 'schools lack the staff, funding and monitoring capacity to implement it, so the policy creates new loopholes rather than solving the old problem', 'after similar bans, services simply moved underground, became more expensive, and only wealthy families could still access them', 'a policy that cannot be enforced fairly punishes the honest and rewards rule-breakers, making inequality worse'],
      ['选择权', 'it takes away the freedom of students and parents to choose what suits them', 'every child learns differently, and a single mandatory standard ignores individual needs, pace and talent', 'many students genuinely benefit from the very thing this motion restricts, for example extra coaching for those falling behind', 'when government replaces family judgment, children lose options that could have changed their lives'],
      ['意外后果', 'the motion creates worse side effects than the problem it solves', 'removing one channel of competition does not remove competition itself; it simply shifts pressure onto a narrower, more brutal track', 'when exams were de-emphasized elsewhere, a single remaining metric became even more decisive and stressful', 'you trade a visible, manageable problem for an invisible, larger one'],
    ],
    ['You claim this helps disadvantaged students, but can you name one concrete mechanism through which the policy reaches them?', 'How do you enforce this policy when families and schools have strong incentives to bypass it?', 'Your example is a single case. Why should we believe it generalizes to most students?'],
  ),
  T('tech', '科技与人工智能', ['ai', 'artificial intelligence', 'technology', 'internet', 'data', 'privacy', 'algorithm', 'social media', 'robot', 'phone', 'screen', 'online', '人工智能', '科技', '网络', '手机', '数据'],
    [
      ['效率红利', 'this technology dramatically raises productivity and frees people from repetitive work', 'automation handles routine tasks faster and more accurately than humans, so human effort shifts to creative and interpersonal work that machines cannot do', 'AI-assisted diagnosis already catches diseases earlier than average practitioners in pilot hospitals', 'higher productivity means shorter working hours, cheaper goods and more resources for education and healthcare'],
      ['普惠', 'it lowers barriers and gives ordinary people access to what only elites had before', 'digital tools spread knowledge and services at almost zero marginal cost, so a village student can access the same materials as a city elite', 'online courses brought top university lectures to millions of rural students', 'technology becomes the great equalizer, shrinking the gap between the privileged and the rest'],
      ['创新动力', 'supporting this field keeps society innovative and competitive', 'industries that embrace new technology grow; those that ban it fall behind and lose jobs to competitors abroad', 'countries that restricted the internet in the 1990s lost an entire generation of tech companies', 'blocking progress at home does not stop the world, it only ensures we are ruled by those who did not block it'],
    ],
    [
      ['失业与分化', 'the benefits flow to a few while the costs fall on ordinary workers', 'technology replaces jobs faster than it creates new ones, and the new jobs demand skills that displaced workers do not have', 'automated warehouses cut thousands of logistics jobs while profits concentrated in a handful of platforms', 'you get efficiency for shareholders and unemployment for families, widening the very inequality you claim to solve'],
      ['隐私与权力', 'it concentrates dangerous power over personal data in a few hands', 'whoever controls the data and algorithms can predict, nudge and manipulate behavior at scale without consent', 'repeated data scandals showed platforms selling user behavior to advertisers and worse', 'a society where a few companies know everyone better than they know themselves is not free, whatever its GDP'],
      ['判断力退化', 'over-reliance on technology erodes human judgment and connection', 'when machines decide, people stop practicing the skill of deciding; skills unused are skills lost', 'students using AI to write essays scored worse on independent reasoning tests afterwards', 'you raise a generation that can prompt a machine but cannot think, which is a loss no efficiency gain can repay'],
    ],
    ['You say the benefits are huge, but who exactly receives them, and who pays the cost?', 'If the technology fails or is abused, what is your remedy? Point to one real safeguard.', 'Why do you assume people will adapt quickly, when retraining programs have largely failed before?'],
  ),
  T('environment', '环境与气候', ['environment', 'climate', 'carbon', 'plastic', 'pollution', 'energy', 'fossil', 'renewable', 'eco', 'green', '环境', '气候', '碳', '塑料', '污染', '新能源'],
    [
      ['代际责任', 'we owe future generations a livable planet, and only decisive action now can deliver it', 'environmental damage compounds over time and passes a point where no money can reverse it, so delay is the most expensive option', 'every decade of delayed emissions cuts requires twice the reduction later at triple the cost', 'a stable climate is the precondition of every other right; without it, talk of growth or freedom is meaningless'],
      ['行为改变', 'putting a real cost on harmful behavior is the proven way to change it', 'people respond to incentives: when doing harm costs money or convenience, they quickly switch to alternatives', 'plastic bag charges cut usage by over 80 percent within a year in multiple countries', 'small individual changes multiply into massive collective impact across millions of people'],
      ['新机遇', 'green transition creates new industries and jobs rather than destroying them', 'every industrial revolution destroyed old jobs but created more and better new ones; renewables already employ more people than fossil fuels in leading economies', 'solar and wind sectors have been the fastest-growing employers for a decade', 'we get cleaner air and a stronger economy; the choice is not jobs versus planet'],
    ],
    [
      ['现实代价', 'the cost falls hardest on ordinary families who can least afford it', 'charges and restrictions are regressive: the rich barely notice them while the poor must cut essentials', 'fuel tax rises triggered nationwide protests because rural workers had no alternative transport', 'you protect the environment in theory by punishing the vulnerable in practice'],
      ['替代缺失', 'there is no viable alternative yet, so restriction causes harm without benefit', 'banning or pricing something before alternatives are ready does not create alternatives; it creates shortages', 'regions that shut coal plants before renewables were ready suffered blackouts and price spikes', 'good intentions with bad sequencing produce blackouts and backlash, not sustainability'],
      ['本末倒置', 'the real problem is structural, and this policy lets the true polluters off the hook', 'a small number of corporations and industries cause the majority of damage; targeting individual consumers changes almost nothing', 'one hundred companies are responsible for over 70 percent of industrial emissions', 'you busy citizens with guilt while the biggest polluters continue untouched'],
    ],
    ['Your policy assumes people have alternatives. What about those who do not?', 'How much of the total problem does this actually solve, in percentage terms?', 'Why target individuals rather than the corporations responsible for most of the damage?'],
  ),
  T('economy', '经济与民生', ['economy', 'economic', 'tax', 'money', 'price', 'market', 'trade', 'debt', 'consumption', 'voucher', 'salary', 'wage', '经济', '税', '消费', '市场'],
    [
      ['刺激活力', 'this directly stimulates demand and gets the economy moving', 'putting money or opportunity into the hands of ordinary people converts immediately into spending, which revives small businesses and jobs', 'consumption voucher programs showed multiplier effects, with every yuan issued generating several yuan of spending', 'a virtuous cycle starts: spending revives businesses, businesses hire, incomes rise'],
      ['公平分配', 'growth means nothing if its fruits are not shared fairly', 'when wealth concentrates at the top, demand stagnates and social trust erodes; redistribution keeps the whole system healthy', 'societies with narrower income gaps show higher social mobility and lower crime', 'fairness is not charity, it is the operating system of a stable economy'],
      ['长期投入', 'this is an investment whose long-term returns dwarf its cost', 'spending on people, infrastructure and education compounds like capital; the returns arrive for decades', 'countries that invested early in public goods consistently outgrew those that cut them', 'judging an investment by this quarter’s cost is how you stay poor forever'],
    ],
    [
      ['谁来买单', 'someone always pays, and it is usually the taxpayer', 'government has no money of its own; every benefit announced today is a tax, a debt or inflation tomorrow', 'stimulus programs were followed by inflation that eroded the savings of ordinary families', 'you promise a free lunch and send the bill to the very people you claim to help'],
      ['市场信号', 'intervention distorts the price signals that make markets work', 'prices tell producers what to make and consumers what to save; breaking that signal creates shortages and waste', 'rent controls consistently reduced housing supply and quality wherever they were tried long-term', 'you do not abolish the laws of economics by vote; you only hide the damage until it is bigger'],
      ['依赖与惰性', 'badly designed support creates dependency instead of opportunity', 'when support arrives without incentives to move on, rational people stay where they are and the safety net becomes a hammock', 'regions with unconditional long-term benefits saw labor participation fall for a decade', 'you trade temporary relief for permanent stagnation, which is the cruelest outcome of all'],
    ],
    ['Where exactly does the money come from? Name the source.', 'If this distorts the market, what is your mechanism to prevent abuse and dependency?', 'Your policy helps today, but what happens in year five when the bill arrives?'],
  ),
  T('law', '法律与犯罪', ['crime', 'criminal', 'law', 'punish', 'prison', 'death penalty', 'judge', 'court', 'legal', 'liable', 'liability', '罪', '法律', '刑罚', '死刑', '法官'],
    [
      ['威慑', 'clear consequences deter harmful behavior before it happens', 'rational actors weigh costs; when the expected cost of a wrong exceeds its benefit, most choose not to do it', 'after drunk driving was criminalized, related accidents fell sharply within years', 'every crime deterred is a victim who never has to suffer; prevention beats punishment'],
      ['受害者正义', 'victims deserve a system that takes their suffering seriously', 'when the state fails to deliver proportionate justice, victims pay twice, first to the criminal and then to indifference', 'families of victims consistently report that accountability, not revenge, is what allows them to heal', 'justice is a public promise; breaking it tells every citizen their safety is negotiable'],
      ['责任教育', 'holding people accountable teaches responsibility to the whole society', 'rules without consequences are merely suggestions; visible accountability shapes the norms children grow up with', 'when companies faced real liability, compliance spending and safety records improved dramatically', 'a society that excuses wrongdoing teaches everyone that rules are optional'],
    ],
    [
      ['误判风险', 'the justice system makes mistakes, and harsh rules make mistakes irreversible', 'no process is infallible; the harsher and less reversible the punishment, the greater the injustice when the system errs', 'wrongful conviction cases keep emerging even in the most advanced legal systems', 'you cannot compensate a destroyed life; a system must be designed for its worst day, not its best'],
      ['株连不公', 'punishing people for what others did violates the basic principle of individual responsibility', 'guilt is personal; extending liability to those who did not act punishes the innocent and lets the guilty hide behind others', 'holding parents liable for adult children’s crimes punished mothers who were themselves victims of the family situation', 'justice that punishes bystanders is not justice, it is collective revenge'],
      ['治标不治本', 'punishment treats symptoms while the roots of the problem grow deeper', 'most harmful behavior is driven by poverty, addiction, or despair; cells do not cure any of these', 'jurisdictions that invested in rehabilitation cut reoffending far more than those that lengthened sentences', 'you fill prisons and call it safety while the conditions producing crime stay untouched'],
    ],
    ['If an innocent person is caught by this rule, what is your remedy?', 'Can you show one place where this harsh approach actually reduced the problem long-term?', 'Why punish people who did not themselves commit the act?'],
  ),
  T('health', '医疗与健康', ['health', 'doctor', 'patient', 'medical', 'hospital', 'disease', 'smoking', 'tobacco', 'vaccine', 'surgery', 'drug', '医疗', '健康', '医生', '病人', '烟'],
    [
      ['生命至上', 'protecting life and health is the first duty of any policy, and it outweighs competing concerns', 'every other right depends on being alive and healthy; a policy that saves lives pays for itself many times over', 'countries with strong public health systems showed higher productivity and lower inequality', 'dead citizens enjoy no freedoms; health is the floor on which everything else stands'],
      ['知情自主', 'people have the right to know the truth and decide about their own bodies', 'autonomy is the foundation of medical ethics; paternalism, however kind, treats adults as children', 'patients told the truth about their conditions report higher trust and better treatment adherence', 'respecting choice respects human dignity, which no well-meaning lie can replace'],
      ['公共收益', 'individual health choices have public consequences, so society may act on them', 'disease, addiction and preventable illness burden hospitals, insurance pools and families; prevention is far cheaper than cure', 'vaccination and smoking restrictions cut public health costs by billions', 'a small individual inconvenience buys a large collective benefit; that is a trade any society should make'],
    ],
    [
      ['滑坡风险', 'once the state may override personal choice for our own good, there is no principled stopping point', 'today it is one behavior, tomorrow another; the logic of protection has no natural limit, and power given is rarely returned', 'public health justifications have historically been stretched to cover forced sterilization and worse', 'you do not defend a principle by creating the precedent that destroys it'],
      ['惩罚弱者', 'in practice such policies punish the addicted, the poor and the desperate, not the informed', 'harmful consumption correlates with poverty and stress; charging or restricting the vulnerable deepens their trap', 'smoking is concentrated among low-income groups, so smoker penalties function as a poverty tax', 'you call it health policy; the poor experience it as punishment for being poor'],
      ['信任代价', 'coercion destroys the trust on which the whole health system depends', 'people who fear the system avoid it: they hide symptoms, skip checkups, and resist treatment, making everyone less safe', 'during past mandates, distrust drove patients away from hospitals entirely', 'you may win one battle of compliance and lose the war for public trust'],
    ],
    ['How do you protect those who are pressured or addicted, rather than freely choosing?', 'Where does the power to decide for our own good stop? Give us a limiting principle.', 'What happens to people who distrust the system because of this coercion?'],
  ),
  T('society', '社会与家庭', ['marriage', 'family', 'parent', 'children', 'gender', 'women', 'men', 'adoption', 'equality', '婚姻', '家庭', '父母', '孩子', '性别', '平等'],
    [
      ['实质平等', 'formal equality is not enough; this policy delivers real, substantive equality', 'groups starting from different positions need different support to reach a genuinely equal starting line', 'affirmative policies measurably increased the representation of disadvantaged groups within a generation', 'equality that exists only on paper comforts the privileged while changing nothing for the excluded'],
      ['个体自主', 'adults should be free to shape their own lives without outdated rules', 'the state and society should interfere with personal choices only when they harm others; private arrangements are no one else’s business', 'societies that liberalized personal choices saw no collapse, only more honest and stable lives', 'freedom means the right to make choices your neighbor dislikes; otherwise it means nothing'],
      ['保护弱者', 'this protects those who currently bear the greatest invisible burden', 'unpaid and unacknowledged labor, mostly by the vulnerable, props up the entire system; recognizing it is simple justice', 'recognizing domestic labor changed divorce outcomes for millions of dependent spouses', 'when the invisible contributors are finally seen, the whole society becomes more honest and fair'],
    ],
    [
      ['传统价值', 'stable institutions evolved for reasons, and discarding them carelessly harms the vulnerable most', 'institutions like family norms embed centuries of trial and error; reforms often transfer costs to children and the elderly who cannot adapt', 'rapid institutional change elsewhere correlated with measurable rises in child instability', 'you gamble with other people’s children to prove your theory of progress'],
      ['反向歧视', 'privileging one group to correct history creates new injustice against individuals today', 'individuals cannot be responsible for history; disadvantages imposed on them for their group identity are still discrimination', 'beneficiaries of preference policies often face stigma that undermines the dignity the policy promised', 'you cannot end discrimination by practicing it with a different target'],
      ['现实复杂', 'real families and communities are too diverse for one mandatory model', 'a single legal template cannot fit wildly different cultures, economies and personal situations; forcing it produces evasion and hypocrisy', 'one-size policies in family law produced black markets and informal arrangements with zero protection', 'uniform rules feel fair in debate and fail in living rooms'],
    ],
    ['Who bears the cost of your policy in practice, and did you count children and the elderly?', 'Why should an individual today pay for historical wrongs they did not commit?', 'What happens to people whose real situation does not fit your model?'],
  ),
  T('culture', '文化与媒体', ['culture', 'art', 'media', 'copyright', 'game', 'celebrity', 'pop', 'tourism', '文化', '艺术', '媒体', '版权', '游戏'],
    [
      ['创新土壤', 'openness and exchange are the soil in which creativity grows', 'every golden age of culture, from the Renaissance to the internet, was built on borrowing, remixing and free exchange', 'open-access research measurably accelerated scientific progress wherever adopted', 'lock culture away and you protect the past by killing the future'],
      ['社会责任', 'culture shapes values, especially of the young, so it carries social responsibility', 'media does not just reflect society, it teaches it; what is normalized on screen becomes normal in life', 'studies link glamorized on-screen behavior to measurable shifts in youth attitudes', 'freedom of creation comes with the duty not to poison the well we all drink from'],
      ['文化自信', 'a confident culture engages the world from strength, not fear', 'closing doors signals weakness; cultures thrive when they compete, adapt and win hearts abroad', 'countries exporting their culture gained influence and understanding no diplomacy could buy', 'confidence means trusting your culture to survive contact with others'],
    ],
    [
      ['原创激励', 'without protection and reward, creators stop creating and culture stagnates', 'creation is labor; if anyone can take the product freely, rational people stop producing it and society loses what would have been made', 'industries with collapsed copyright saw investment in original content dry up', 'you celebrate sharing today by ensuring there is nothing worth sharing tomorrow'],
      ['价值底线', 'some content corrodes the values that hold society together, and openness is not a defense', 'normalizing violence, dishonesty or contempt through entertainment measurably coarsens behavior, especially among children', 'content rating systems exist precisely because societies accept that not everything belongs everywhere', 'a culture that will defend everything will soon stand for nothing'],
      ['盲目跟风', 'chasing trends and foreign models erases what is distinctive and valuable at home', 'imitation crowds out authenticity; when everyone copies the same global template, local traditions die quietly', 'regions that protected local cultural industries kept identities that now attract the world', 'you call it openness, but the result is monoculture wearing global brands'],
    ],
    ['If creators cannot earn a living under your model, who makes the culture you enjoy?', 'Who decides what crosses the line, and what stops that power from being abused?', 'Is your example of harm correlation or proven causation?'],
  ),
  T('ir', '国际关系', ['war', 'military', 'nuclear', 'sanction', 'alliance', 'terror', 'foreign', 'sovereignty', 'intervention', '战争', '军事', '核', '主权', '国际'],
    [
      ['责任与秩序', 'the international community has a responsibility to act when fundamental norms are broken', 'unchecked aggression anywhere invites aggression everywhere; credible collective response is what keeps the peace for everyone', 'collective security actions have repeatedly deterred larger conflicts', 'a world where the strong face no consequences is a world where the weak have no rights'],
      ['现实利益', 'in an interconnected world, no country’s security stops at its border', 'trade routes, energy, pandemics and terrorism cross borders; engagement abroad is self-defense at home', 'overseas stability operations protected shipping lanes that carry a third of world trade', 'isolation does not make you safe; it makes you blind and friendless when trouble arrives'],
      ['人道底线', 'when mass atrocities unfold, sovereignty cannot be a shield for the perpetrators', 'the world promised "never again"; a promise that stops at a border is a promise that stops at nothing', 'delayed intervention in past genocides is remembered as civilization’s shame', 'human lives weigh more than legal formalities; history judges those who hid behind them'],
    ],
    [
      ['干预恶果', 'interventions routinely make things worse, leaving chaos worse than the disease', 'outsiders lack the knowledge and legitimacy to rebuild societies; their exits leave vacuums filled by worse actors', 'repeated regime-change operations produced failed states and refugee crises lasting decades', 'you break it, you do not own it; you simply leave the bill and the bodies behind'],
      ['主权原则', 'sovereignty is the only rule that protects the weak from the strong', 'once powerful states may intervene at their discretion, the law of the jungle returns, dressed in moral language', 'the UN Charter’s sovereignty principle exists precisely because selective intervention was the road to world wars', 'principles that apply only to enemies are not principles; they are weapons'],
      ['双重标准', 'the interveners never apply their moral standards to themselves or their allies', 'selective morality destroys the credibility that moral action requires; allies’ abuses are ignored while enemies’ are punished', 'the same powers that condemn intervention practice it when convenient', 'law enforced selectively is not law; it is power wearing a robe'],
    ],
    ['Who decides when intervention is justified, and what stops that judgment from being abused?', 'After you intervene, who rebuilds, and for how many years? Show one success.', 'Would you accept the same rule applied to your own country?'],
  ),
  T('governance', '政府治理', ['government', 'official', 'welfare', 'democracy', 'election', 'policy', 'state', 'governance', 'transparency', '政府', '官员', '福利', '选举', '治理'],
    [
      ['阳光问责', 'transparency and accountability are the best disinfectant for power', 'officials behave differently when watched; disclosure and oversight deter abuse before it happens and rebuild public trust', 'regions that introduced disclosure saw measurable drops in corruption complaints', 'trust is a government’s only real currency; transparency is how it is earned'],
      ['专业效能', 'complex modern problems require professional, stable and well-resourced governance', 'amateur or paralyzed government cannot handle climate, finance or pandemics; expertise and continuity save lives and money', 'technocratic public health responses saved thousands of lives during crises', 'good intentions need competent machinery; otherwise they are just press releases'],
      ['兜底保障', 'a decent society guarantees a floor below which no citizen falls', 'security against destitution lets people take risks, change jobs and start businesses; welfare is an investment in dynamism, not just compassion', 'strong safety nets correlate with higher entrepreneurship rates', 'a floor for everyone raises the ceiling for all; fear is the enemy of enterprise'],
    ],
    [
      ['效率代价', 'every layer of oversight and procedure slows the decisions a crisis demands', 'accountability mechanisms cost time and money; pushed too far they produce paralysis where nothing can be decided or built', 'infrastructure projects strangled by review processes took decades and tripled budgets', 'you can have a government that is watched or one that works; choose the balance carefully'],
      ['财政悬崖', 'promises made today become the debts and crises of tomorrow', 'welfare commitments grow faster than the economies that fund them; the bill arrives as inflation, tax or default, always on the young', 'debt crises in Europe began with generous promises and ended with brutal austerity', 'compassion without arithmetic is just deferred cruelty'],
      ['激励扭曲', 'badly designed systems reward the wrong behavior and punish the productive', 'when benefits exceed work or disclosure exceeds reason, rational actors game the system and honest citizens pay', 'poorly designed welfare cliffs made taking a job a rational loss for thousands of families', 'systems are judged by the incentives they create, not the intentions they announce'],
    ],
    ['Who watches the watchers, and what does that oversight cost?', 'Show us the arithmetic: how is this funded in year ten?', 'What incentive does your system create for a rational person to exploit it?'],
  ),
  T('animal', '动物权益', ['animal', 'pet', 'hunting', 'farming', 'vegetarian', 'zoo', '动物', '宠物', '狩猎', '养殖', '素食'],
    [
      ['文明标尺', 'how a society treats the powerless, including animals, measures its moral progress', 'cruelty tolerated anywhere coarsens empathy everywhere; societies that protect animals protect the habits of compassion that protect people too', 'jurisdictions with strong animal welfare laws show lower rates of violence generally', 'we enlarge the circle of moral concern, and in doing so become more human ourselves'],
      ['公共健康', 'industrial animal practices threaten human health directly', 'factory farming breeds antibiotic resistance and zoonotic disease; the next pandemic is being incubated in these systems', 'most recent pandemics jumped from animals in conditions of extreme confinement', 'animal welfare is not sentiment; it is preventive medicine for humanity'],
      ['可持续', 'shifting away from intensive animal industries is essential for the environment', 'livestock is a leading driver of emissions, deforestation and water use; changing diets is among the highest-impact climate actions available', 'producing plant protein uses a fraction of the land and water of beef', 'we can feed the future or feed the status quo; we cannot do both'],
    ],
    [
      ['生计现实', 'hundreds of millions of livelihoods depend on these industries, and ideals do not pay bills', 'small farmers, herders and workers have no parachute; transition without support means poverty for the rural poor', 'abrupt restrictions elsewhere destroyed rural communities while demand was met by worse-regulated imports', 'you save animals in your speech and ruin families in reality'],
      ['饮食自主', 'what people eat and how they live is a personal and cultural choice', 'diet is bound up with culture, religion and identity; moral mandates about food breed resentment and backlash, not change', 'paternalistic food policies historically failed and provoked black markets', 'persuasion changes hearts; coercion hardens them'],
      ['本末倒置', 'human suffering must rank ahead of animal comfort when resources are scarce', 'while children lack medicine and schooling, diverting scarce public resources to animal programs misorders moral priorities', 'every unit of enforcement spent on farms is not spent on trafficking or poverty', 'compassion is a virtue; misplaced compassion is a luxury the vulnerable cannot afford'],
    ],
    ['What happens to the farmers and workers whose livelihoods you eliminate?', 'Is there any limiting principle to the rights you grant animals, and where is it?', 'Why should scarce public money go here before unmet human needs?'],
  ),
  T('sports', '体育', ['sport', 'athlete', 'olympic', 'competition', 'training', '体育', '运动员', '奥运', '比赛'],
    [
      ['卓越激励', 'high standards and early excellence inspire a whole generation', 'visible excellence creates role models, raises participation and lifts national pride; protecting people from ambition protects them from achievement', 'youth participation in sports surges after home champions emerge', 'a society that celebrates excellence produces more of it in every field'],
      ['健康成长', 'proper structure and training protect young athletes better than neglect', 'professional coaching prevents injuries, teaches discipline and opens scholarships; the amateur path leaves talent to chance and injury to ignorance', 'structured youth academies report lower injury rates than unorganized street play', 'real protection is not banning opportunity but building guardrails around it'],
      ['产业价值', 'sports drive economies, communities and inclusion at scale', 'sports industries create jobs from coaching to medicine to media, and community programs reach kids classrooms cannot', 'commercial investment funded women’s leagues that amateur eras never could', 'condemning money in sport condemns the jobs and access that money builds'],
    ],
    [
      ['童年代价', 'intense early competition steals childhood and damages developing minds and bodies', 'children are not small adults; pressure to win causes burnout, injury and anxiety whose costs surface decades later', 'elite child athletes show elevated rates of eating disorders and chronic injury', 'a medal at fourteen is a poor trade for a broken adult at forty'],
      ['公平崩塌', 'money-driven systems price out the poor and corrupt the game', 'when access costs thousands, talent from poor families never enters the pipeline, and results reflect wealth, not merit', 'youth sports costs have outpaced inflation, hollowing out working-class participation', 'you call it excellence; it is increasingly a gated community with a scoreboard'],
      ['精神异化', 'when winning is everything, cheating and cynicism follow', 'win-at-all-costs incentives produce doping, match-fixing and abuse; the means corrupt the very excellence they chase', 'doping scandals cluster precisely where rewards are highest and oversight weakest', 'sport without character is just entertainment with injuries'],
    ],
    ['Who protects the child when parents and coaches share an incentive to push too hard?', 'How does a talented child from a poor family enter your system?', 'What stops the pursuit of victory from producing doping and abuse?'],
  ),
  T('philosophy', '脑洞与价值', ['imagine', 'assume', 'would you rather', 'immortal', 'time travel', '假如', '如果', '永生', '穿越'],
    [
      ['结果主义', 'we should judge the choice by the total good it produces', 'when outcomes differ vastly, moral hesitation that sacrifices millions to keep one conscience clean is itself a choice with blood on it', 'in triage and policy alike, weighing consequences is how real lives are actually saved', 'morality that ignores results protects the decision-maker, not the affected'],
      ['人的价值', 'this choice affirms what makes human life meaningful', 'meaning comes from finitude, attachment and growth through pain; removing them removes the very texture of a worthwhile life', 'people who lose what they struggled for report emptiness, not gratitude', 'we should choose the option that keeps life worth living, not merely long'],
      ['勇气担当', 'someone must bear the burden of a hard choice, and refusing to choose is still choosing', 'history’s worst outcomes came from good people waiting for a costless option that never existed', 'in every crisis, those who acted on imperfect options saved more than those who waited for perfect ones', 'responsibility means accepting moral dirt when the alternative is moral abandonment'],
    ],
    [
      ['底线原则', 'some lines must never be crossed, whatever the promised benefit', 'principles that bend for good outcomes bend for bad ones too; once the precedent exists, power decides when to use it', 'every historical atrocity was justified by a calculation of greater good', 'a society that will do anything for results has already lost what the results were for'],
      ['未知风险', 'we cannot foresee the consequences, so humility demands restraint', 'complex systems punish confident intervention; second-order effects routinely dwarf first-order intentions', 'well-meaning interventions in ecosystems and economies repeatedly triggered collapses no one predicted', 'when the stakes are total and the model is guesswork, the only rational move is not to play'],
      ['真实人性', 'this option denies something essential about being human', 'love, mortality and struggle are not bugs to be fixed but the sources of meaning, art and connection', 'those who chose comfort over love report regret, not relief, at life’s end', 'you do not save humanity by deleting what is human'],
    ],
    ['If your calculation is wrong, who pays, and can the damage be undone?', 'Where does your principle stop, and why there?', 'Are you protecting people, or protecting your own clean conscience?'],
  ),
  T('general', '通用', [],
    [
      ['现实改变', 'this motion solves a real and urgent problem that the status quo is failing to address', 'the current situation produces measurable harm every day it continues, and doing nothing is itself a choice with victims', 'wherever similar changes were adopted, the targeted harm fell and adaptation proved easier than feared', 'every day of delay extends the harm; acting now is the only responsible option'],
      ['公平', 'the motion delivers fairer outcomes for those currently left behind', 'the present arrangement quietly concentrates advantage in those already ahead; this change rebalances the scales', 'groups previously excluded consistently gained ground after comparable reforms', 'fairness is not a luxury; it is the glue that keeps a society from tearing itself apart'],
      ['长远收益', 'short-term costs are outweighed by large, durable long-term gains', 'adaptation costs are one-time while the benefits recur every year; judging only the transition is bad accounting', 'comparable reforms were unpopular at first and indispensable within a decade', 'we should choose the future we want to live in, not the discomfort we want to avoid this week'],
    ],
    [
      ['现状合理', 'the status quo exists for good reasons the proposition has not understood', 'rules that survive long usually encode hard lessons; the burden of proof is on those who would discard them, and it has not been met', 'similar changes were tried and reversed after their hidden costs became undeniable', 'before tearing down a fence, one should ask why it was built'],
      ['执行风险', 'the proposal cannot be implemented fairly or effectively in the real world', 'enforcement requires resources, information and honesty that simply do not exist; in practice it will be arbitrary and corruptible', 'comparable rules elsewhere produced selective enforcement and black markets', 'a policy that works only in theory is a theory, not a policy'],
      ['权衡失败', 'even if the motion achieves its goal, its costs exceed its benefits', 'every benefit claimed has a price in money, freedom or risk; placed on the same scale, the proposition’s costs fall heavier', 'where similar trade-offs were made, the side effects became the bigger story within years', 'winning the argument requires winning the comparison, and the comparison is ours'],
    ],
    ['You assert this will happen, but where is the mechanism? Walk us through it step by step.', 'Even if your benefit is real, why does it outweigh the costs we have identified?', 'Who exactly benefits, who exactly pays, and have you counted both?'],
  ),
]

export function detectTheme(motion: string): Theme {
  const m = motion.toLowerCase()
  for (const t of THEMES) {
    if (t.id === 'general') continue
    if (t.keywords.some(k => m.includes(k.toLowerCase()))) return t
  }
  return THEMES.find(t => t.id === 'general')!
}

export interface Motion {
  text: string
  zh: string
  theme: string
  levels: FormatIdLite[]
}
type FormatIdLite = 'wsda' | 'jwsd' | 'wsdc' | 'bp'

const M = (text: string, zh: string, theme: string, levels: FormatIdLite[] = ['wsda', 'jwsd', 'wsdc', 'bp']): Motion => ({ text, zh, theme, levels })

export const MOTIONS: Motion[] = [
  M('Governments should charge people for using single-use plastic products.', '政府应对使用一次性塑料制品收费', 'environment'),
  M('Cities should spend more money on public transportation than on building new roads.', '城市应将更多资金投向公共交通而非新建道路', 'environment', ['wsda', 'jwsd', 'wsdc']),
  M('Team work is more valuable than individual achievement.', '团队合作比个人成就更有价值', 'philosophy', ['wsda', 'jwsd']),
  M('Reading paper books is better than reading on phones.', '阅读纸质书优于在手机上阅读', 'culture', ['wsda', 'jwsd']),
  M('Plastic bags and plastic packaging should be banned.', '应禁用塑料袋与塑料包装', 'environment', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('Technological advances have created more benefits than harms.', '科技进步利大于弊', 'tech'),
  M('History should be a required course for all grades.', '历史应成为所有年级的必修课', 'education', ['wsda', 'jwsd', 'wsdc']),
  M('College education should be free for anyone.', '大学教育应向所有人免费', 'education', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('THW ban paid private tutoring for students in compulsory education.', '应禁止义务教育阶段付费校外补课', 'education', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('THW base teachers pay on their students performance.', '教师工资应与学生成绩挂钩', 'education', ['jwsd', 'wsdc', 'bp']),
  M('THBT AI development should be primarily led by the state rather than the private sector.', '人工智能发展应由国家而非私营部门主导', 'tech', ['wsdc', 'bp']),
  M('THW recognize the right to be forgotten.', '应承认“被遗忘权”', 'tech', ['wsdc', 'bp']),
  M('THW ban junk food advertising targeted at children.', '应禁止面向儿童的垃圾食品广告', 'health', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('THS ecotourism.', '本院支持生态旅游', 'environment', ['wsdc', 'bp']),
  M('China should cap its carbon emissions.', '中国应设定碳排放上限', 'environment', ['wsdc', 'bp']),
  M('China should issue consumption vouchers to stimulate the economy.', '中国应发放消费券刺激经济', 'economy', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('China should establish an inheritance tax on the rich.', '中国应向富人征收遗产税', 'economy', ['wsdc', 'bp']),
  M('THW make parents liable for their children crimes.', '父母应为子女犯罪承担责任', 'law', ['jwsd', 'wsdc', 'bp']),
  M('Judges should be elected.', '法官应经选举产生', 'law', ['wsdc', 'bp']),
  M('China should legalize physician-assisted suicide.', '中国应将安乐死合法化', 'health', ['wsdc', 'bp']),
  M('THW ask smokers to pay for their own medical expenses.', '吸烟者应自行承担医疗费用', 'health', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('THBT women should be allowed to sell their eggs.', '应允许女性出售卵子', 'society', ['wsdc', 'bp']),
  M('THBT affirmative actions are counter-productive for achieving equality.', '平权优待反而不利于实现平等', 'society', ['wsdc', 'bp']),
  M('THW ban war simulation games.', '应立法禁止战争模拟游戏', 'culture', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('THBT Shanzhai culture is bad for China.', '山寨文化对中国有害', 'culture', ['jwsd', 'wsdc', 'bp']),
  M('THW never negotiate with terrorists.', '本院绝不同恐怖分子谈判', 'ir', ['wsdc', 'bp']),
  M('The UN should take control of Jerusalem.', '联合国应接管耶路撒冷', 'ir', ['wsdc', 'bp']),
  M('THW require government officials to make full financial disclosure to the public.', '官员应向公众全面公开财产', 'governance', ['wsdc', 'bp']),
  M('THBT government should increase welfare spending in excess of revenue growth.', '福利支出增速应超过财政收入增速', 'governance', ['wsdc', 'bp']),
  M('THW legalize big-game hunting in Africa.', '应将非洲大型动物狩猎合法化', 'animal', ['wsdc', 'bp']),
  M('China should ban factory farming.', '中国应禁止工厂化养殖', 'animal', ['jwsd', 'wsdc', 'bp']),
  M('The benefits of commercialization of sport outweigh the negative effects.', '体育商业化利大于弊', 'sports', ['wsda', 'jwsd', 'wsdc', 'bp']),
  M('The IOC should remove age requirements for children to compete in the Olympics.', '奥委会应取消儿童参赛年龄限制', 'sports', ['jwsd', 'wsdc', 'bp']),
  M('Hardship experience is necessary for young students to mature.', '苦难是青年学生成长的必需品', 'philosophy', ['wsda', 'jwsd', 'wsdc']),
  M('AI judges should replace human judges in court.', 'AI 法官应取代人类法官', 'tech', ['jwsd', 'wsdc', 'bp']),
  M('Students should elect class monitors rather than teachers appointing them.', '班级监督员应由学生选举而非老师指定', 'education', ['wsda', 'jwsd']),
]
