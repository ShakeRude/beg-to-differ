import type { FormatId } from './types'

export interface MotionEntry {
  text: string
  zh: string
  theme: string
  source: string
  formats: FormatId[]
}

const ALL: FormatId[] = ['wsda', 'jwsd', 'wsdc', 'bp']
const JNR: FormatId[] = ['wsda', 'jwsd', 'wsdc'] // 不适合 BP 的青少年题
const SNR: FormatId[] = ['wsdc', 'bp'] // 只适合高中/大学深度题
const TM: FormatId[] = ['jwsd', 'wsdc', 'bp'] // 团队赛制题

const M = (text: string, zh: string, theme: string, source: string, formats: FormatId[] = ALL): MotionEntry => ({ text, zh, theme, source, formats })

export const MOTION_BANK: MotionEntry[] = [
  /* ============ 教育 Education ============ */
  M('THW base teachers pay on their students performance', '教师工资应与学生成绩挂钩', 'education', '外研社杯', TM),
  M('THBT Chinese compulsory education should be extended to 12 years', '义务教育应延长至 12 年', 'education', '外研社杯', SNR),
  M('China should abolish English as a compulsory subject in postgraduate entrance examinations', '考研应取消英语必修（第13届）', 'education', '外研社杯', SNR),
  M('China should make military training compulsory for all college students', '大学生应强制军训', 'education', '外研社杯', TM),
  M('THW make community service compulsory for all college students', '大学生应强制参加社区服务', 'education', '外研社杯', TM),
  M('THW ban paid private tutoring for students in compulsory education', '应禁止义务教育阶段付费校外补课', 'education', '外研社杯·华东赛区'),
  M('THW legalize and subsidize home-schooling', '应允许并补助在家上学', 'education', '外研社杯', TM),
  M('THBT high school students should be discouraged from studying abroad', '不应鼓励高中生出国留学', 'education', '外研社杯', TM),
  M('THW admit migrant workers children to public schools where their parents work', '务工人员子女应入读父母务工地公立学校', 'education', '外研社杯', TM),
  M('THW stop gender stereotyping education in schools', '学校应停止性别刻板印象教育', 'education', '外研社杯', TM),
  M('THBT toy companies should not promote gender stereotypes in children toys', '玩具公司不应在儿童玩具中宣扬性别刻板印象', 'education', '外研社杯', JNR),
  M('China should criminalize academic dishonesty', '学术造假应入刑（第15届）', 'education', '外研社杯', SNR),
  M('Examinations do more harm than good', '考试弊大于利（第1届）', 'education', '外研社杯'),
  M('Part-time jobs do more good than harm to university students', '大学生兼职利大于弊（第2届）', 'education', '外研社杯', TM),
  M('Private educational institutions should be encouraged in China', '中国应鼓励民办教育（第6届）', 'education', '外研社杯', TM),
  M('THW allocate college enrollment quotas based on graduate employment rates', '应按毕业生就业率分配高校招生名额', 'education', '外研社杯', SNR),
  M('History should be a required course for all grades', '历史应成为所有年级必修课', 'education', 'WSDA Junior 2023'),
  M('College education should be free for anyone', '大学教育应向所有人免费', 'education', 'WSDA Junior 2023'),
  M('Students should elect class monitors rather than teachers appointing them', '班级监督员应由学生选举而非老师指定', 'education', 'NHSDLC JWSD 复盘真题', ['wsda', 'jwsd']),
  M('Schools should prioritize soft skills over traditional academic subjects', '学校应把软技能置于传统学科之上', 'education', 'NHSDLC JWSD 2025秋 已备辩题Ⅱ'),
  M('THBT neurodiverse students should not be separated from mainstream students in the classroom', '神经多样性学生不应在课堂中被隔离分班', 'education', 'AJCS 2023 U12', JNR),
  M('TH would impose a limit on the number of extracurricular activities a child can pursue', '应限制孩子参加课外活动的数量', 'education', 'AJCS 2023', JNR),
  M('THR the glorification of child prodigies', '本院对“神童”的推崇感到遗憾', 'education', 'AJCS 2023 R1', JNR),
  M('THW subsidize university degree programs according to market needs', '应按市场需求补贴大学专业', 'education', 'Nationals WSDC 2023 R1', SNR),
  M('THBT developing countries should drop local languages in favor of a world language as the primary medium of instruction', '发展中国家应以世界语言取代本地语言作为主要教学语言', 'education', 'WSDC 2023 R8', SNR),
  M('Hardship experience is necessary for young students to mature', '苦难是青年学生成长的必需品（第7届）', 'philosophy', '外研社杯', JNR),

  /* ============ 科技与人工智能 Technology & AI ============ */
  M('THBT AI development should be primarily led by the state rather than the private sector', 'AI 发展应由国家而非私营部门主导（第28届决赛）', 'tech', '外研社杯', SNR),
  M('THW prohibit phone companies from collecting user data', '应禁止手机企业收集用户信息', 'tech', '外研社杯推广赛', TM),
  M('THW recognize the right to be forgotten', '应承认“被遗忘权”（第19届）', 'tech', '外研社杯', SNR),
  M('THW require internet companies to reveal user information to the government for security purposes', '互联网公司应向政府提供用户信息用于安全目的', 'tech', '外研社杯·华东赛区', SNR),
  M('Information technology dominates rather than facilitates people lives', '信息技术支配而非便利了生活（第5届）', 'tech', '外研社杯', TM),
  M('The cloning of human beings should be banned by law', '应立法禁止克隆人（第5届）', 'tech', '外研社杯', SNR),
  M('THW allow parents to genetically modify attributes of their next generation', '应允许父母修改下一代的基因特征', 'tech', '外研社杯·华东决赛', SNR),
  M('THBT AI-generated digital creativity benefits the development of art', 'AI 数字创意有利于艺术发展（第27届校选）', 'tech', '外研社杯', TM),
  M('Technological advances have created more benefits than harms', '科技进步利大于弊', 'tech', 'WSDA Junior 2023'),
  M('AI judges should replace human judges in court', 'AI 法官应取代人类法官', 'tech', 'NHSDLC JWSD 复盘真题', TM),
  M('THW mandate that all social media accounts operate under verified real names', '应强制社交媒体账号实名认证', 'tech', 'Penn WSDC 2025 R5', SNR),
  M('THW require social media platforms to display fact-check warnings on all political content', '应要求社交平台对所有政治内容显示事实核查警告', 'tech', 'Tabroom WSD 2025', SNR),
  M('TH Opposes internet gurus selling their own products and services', '本院反对网络“专家”带货自售产品', 'tech', 'WSDC 2023 R3', SNR),
  M('THP a world ruled by a benevolent AI programmed to maximize utility', '本院更愿生活在一个由仁慈 AI 统治的世界', 'tech', 'WSDC 2023 总决赛', SNR),
  M('THW opt out of social media', '本院将退出社交媒体', 'tech', 'AJCS 2023 R4', JNR),
  M('THW ban children under 16 from using social media', '应禁止 16 岁以下儿童使用社交媒体', 'tech', 'WSDA 风格题', JNR),

  /* ============ 环境与气候 Environment & Climate ============ */
  M('THS ecotourism', '本院支持生态旅游', 'environment', '外研社杯', TM),
  M('China should cap its carbon emissions', '中国应设定碳排放上限', 'environment', '外研社杯', SNR),
  M('Developed nations should accept global warming refugees', '发达国家应接收气候难民', 'environment', '外研社杯', SNR),
  M('Those affected by climate change should have the right to sue major carbon-emitting nations', '气候受害者应有权起诉排放大国', 'environment', '外研社杯', SNR),
  M('THW ban the extraction and consumption of all fossil fuels', '应禁止一切化石燃料的开采与使用', 'environment', '外研社杯·华西赛区', SNR),
  M('Environmental protection is more important than economic development in China', '环保优先于经济发展（第4届）', 'environment', '外研社杯', TM),
  M('Renewable energy should be given priority in China energy development', '中国应优先发展可再生能源（第5届）', 'environment', '外研社杯', TM),
  M('THW ban agricultural products from being labeled as non-GMO', '应禁止农产品标注“非转基因”', 'environment', '外研社杯·华东赛区', SNR),
  M('Plastic bags and plastic packaging should be banned', '应禁用塑料袋与塑料包装', 'environment', 'WSDA Junior 2023'),
  M('Governments should charge people for using single-use plastic products', '政府应对使用一次性塑料制品收费', 'environment', 'WSDA 2026 全国总决赛小学组'),
  M('Cities should spend more money on public transportation than on building new roads', '城市应将更多资金投向公共交通而非新建道路', 'environment', 'WSDA 2026 全国总决赛小学组', JNR),
  M('THR China ban on plastic waste imports', '本院对中国禁止进口塑料垃圾感到遗憾', 'environment', 'Penn WSDC 2025 R4', SNR),
  M('THS the use of the nine planetary boundaries framework', '本院支持采用“九大行星边界”框架', 'environment', 'WSDC 2023 R2', SNR),
  M('THW prosecute business leaders for environmental crimes committed by their companies', '应起诉犯下环境罪行的企业负责人', 'environment', 'AJCS 2023 R3', TM),
  M('THW make climate change education compulsory in schools', '应将气候变化教育列为必修课', 'environment', '青少年常规题', JNR),

  /* ============ 经济与民生 Economy ============ */
  M('China should issue consumption vouchers to stimulate the economy', '中国应发放消费券刺激经济', 'economy', '外研社杯', TM),
  M('THBT China should stop buying US debt', '中国应停止购买美国国债', 'economy', '外研社杯', SNR),
  M('TH supports a new international trading currency', '应建立新的国际结算货币', 'economy', '外研社杯', SNR),
  M('China should establish an inheritance tax on the rich', '中国应向富人征收遗产税（第15届半决赛）', 'economy', '外研社杯', SNR),
  M('Chinese local governments should abolish housing purchase restrictions based on hukou', '各地应废除户籍限购（第15届半决赛）', 'economy', '外研社杯', SNR),
  M('THW prohibit individual investors from directly trading high-risk financial products', '应禁止散户直接交易高风险金融产品（第19届）', 'economy', '外研社杯', SNR),
  M('THR the decline of global oil prices', '本院对国际油价下跌感到遗憾（第19届）', 'economy', '外研社杯', SNR),
  M('THW ban online P2P lending services', '应禁止网络 P2P 借贷', 'economy', '外研社杯·华北决赛', SNR),
  M('China should use taxpayers money to compensate the entertainment industry for piracy losses', '应用税款补偿娱乐业盗版损失（第15届）', 'economy', '外研社杯', SNR),
  M('THBT e-commerce does more good than harm to traditional retail', '电商对传统零售利大于弊', 'economy', 'NHSDLC JWSD 2025秋 已备辩题Ⅰ', TM),
  M('THS minimalism as a lifestyle', '本院支持极简主义生活方式', 'economy', 'NHSDLC JWSD 2025秋 已备辩题Ⅱ', JNR),
  M('THW replace agricultural companies with farmers cooperatives', '应以农民合作社取代农业公司', 'economy', 'WSDC 2023 R7', SNR),
  M('THBT workers should be allowed to trade employment standards for their monetary equivalent', '应允许劳动者用加班费等劳动权益折现', 'economy', 'Penn WSDC 2025 半决赛', SNR),
  M('THBT the World Bank Group should adopt a one-country-one-vote system', '世界银行集团应实行一国一票制', 'economy', 'WSDC 2023 R1', SNR),
  M('THW pay individuals who migrate from highly populated cities to rural areas', '应向从大城市迁往乡村的人支付补贴', 'economy', 'AJCS 2023 R5', TM),

  /* ============ 法律与犯罪 Crime & Justice ============ */
  M('THW make parents liable for their children crimes', '父母应为子女犯罪担责', 'law', '外研社杯', TM),
  M('THW hold parents criminally liable for felonies committed by minors', '父母应为未成年子女的重罪负刑责', 'law', '外研社杯·华南赛区', TM),
  M('China should hold passengers of drunk drivers criminally liable', '醉驾同车乘客应负刑责（第15届）', 'law', '外研社杯', SNR),
  M('China should establish a national DNA database of all citizens for criminal investigations', '应建立全民 DNA 数据库用于刑侦', 'law', '外研社杯', SNR),
  M('China should allow prisoners to donate organs in exchange for reduced sentences', '应允许囚犯捐器官减刑（第15届）', 'law', '外研社杯', SNR),
  M('THBT unsuccessful attempts of crimes should be punished the same as successful crimes', '犯罪未遂应与既遂同罚（第19届）', 'law', '外研社杯', SNR),
  M('Criminals sentenced to life without parole should be allowed to choose death', '无期不得假释者应有权选择死刑', 'law', '外研社杯', SNR),
  M('China should apply capital punishment only to homicide cases', '死刑应只适用于杀人罪', 'law', '外研社杯', SNR),
  M('China should fully establish a jury-by-peers system', '中国应全面建立陪审团制度', 'law', '外研社杯', SNR),
  M('Judges should be elected', '法官应经选举产生', 'law', '外研社杯', SNR),
  M('In fighting corruption, THW only punish bribe-takers, not bribe-givers', '反腐应只罚受贿不罚行贿', 'law', '外研社杯·华北赛区', SNR),
  M('THBT it is legitimate for states to target culturally important sites in times of war', '战争中有权攻击对方文化遗址（第19届）', 'law', '外研社杯', SNR),
  M('THP lay juries over expert juries for criminal cases', '刑事案件中本院更偏好外行陪审团而非专家陪审团', 'law', 'Penn WSDC 2025 R3', SNR),
  M('THW exempt businesses from laws that force them to violate their religious beliefs', '应豁免企业遵守迫使其违背宗教信仰的法律', 'law', 'Nationals WSDC 2023 R2', SNR),
  M('THW ban TV programmes and movies from portraying convicted criminals as sympathetic', '应禁止影视作品把罪犯塑造成令人同情的形象', 'law', 'Nationals WSDC 2023 总决赛', TM),

  /* ============ 医疗与健康 Health ============ */
  M('China should legalize physician-assisted suicide', '中国应将安乐死合法化', 'health', '外研社杯', SNR),
  M('THW require all healthy citizens to register bone marrow data and donate when needed', '健康公民应强制登记骨髓并在需要时捐献', 'health', '外研社杯', SNR),
  M('THW encourage healthy people tested positive for cancer genes to take preventive surgeries', '应鼓励癌症基因阳性者做预防性切除', 'health', '外研社杯·华南赛区', SNR),
  M('THW grant terminally ill patients the right to access treatments that have not completed clinical testing', '绝症患者应有权使用未完成临床试验的新药', 'health', '外研社杯', SNR),
  M('THW ask smokers to pay for their own medical expenses', '吸烟者应自费医疗', 'health', '外研社杯', TM),
  M('The PRC should ban the production, sale and consumption of all tobacco products', '中国应全面禁烟（第14届决赛）', 'health', '外研社杯', TM),
  M('THBT doctors should never lie to their patients, even for their own good', '医生绝不应向病人隐瞒病情', 'health', '外研社杯', TM),
  M('China should require an annual physical health examination for all citizens', '全体公民应每年强制体检（第12届）', 'health', '外研社杯', TM),
  M('China should ban smoking in all public places', '公共场所全面禁烟（第12届）', 'health', '外研社杯', TM),
  M('THW require doctors to perform life-saving procedures against the patient will', '医生应违背患者意愿实施救命手术', 'health', '外研社杯·华南赛区', SNR),
  M('The WHO should have the authority to quarantine in times of health crises', '世卫组织应有权在疫情时强制隔离', 'health', '外研社杯', SNR),
  M('THW ban junk food advertising targeted at children', '应禁止面向儿童的垃圾食品广告', 'health', 'WSDA 风格题', JNR),
  M('THW ban junk food in schools', '本院将在学校禁止垃圾食品', 'health', '外研社BP 规则示例题', JNR),
  M('THBT an artist struggle with mental illness should not be emphasized when celebrating their work', '纪念艺术家时不应强调其与精神疾病的抗争', 'health', 'AJCS 2023 U11/U12 决赛', TM),

  /* ============ 社会与性别 Society & Gender ============ */
  M('China should legalize marriage between homosexuals', '中国应承认同性婚姻', 'society', '外研社杯', SNR),
  M('China should allow international adoption by legally-recognized homosexual couples', '应允许婚姻合法的外国同性伴侣领养中国儿童（第15届）', 'society', '外研社杯', SNR),
  M('THBT women should be allowed to sell their eggs', '应允许女性出售卵子', 'society', '外研社杯', SNR),
  M('THW require the father consent for abortions', '堕胎应经父亲同意', 'society', '外研社杯', SNR),
  M('THW abolish marriage and allow customized relationship contracts', '应废除婚姻制、改为自定义契约（第19届）', 'society', '外研社杯', SNR),
  M('THW allow women to sign employment contracts promising not to have children', '应允许女性签“不生育”劳动合同（第19届半决赛）', 'society', '外研社杯', SNR),
  M('THBT ladies first contributes to gender equality', '“女士优先”有助于性别平等（第27届初赛）', 'society', '外研社杯', TM),
  M('THBT in patriarchal societies, governments should pay a monthly salary to househusbands', '父权社会应给家庭主夫发月薪', 'society', '外研社杯·华西赛区', SNR),
  M('THB in a mandatory retirement age', '应有强制退休年龄（第9届）', 'society', '外研社杯', TM),
  M('China should provide financial incentives to rural families who bear and raise daughters', '应给农村生养女孩的家庭发补贴（第15届）', 'society', '外研社杯', SNR),
  M('THBT parents should support their children to invest in their physical appearance', '父母应支持孩子投资外貌', 'society', '外研社杯·华西决赛', TM),
  M('Migrant-worker parents should stay in the cities rather than return home to raise children', '打工父母应留城而非回乡育儿（第19届）', 'society', '外研社杯', TM),
  M('THBT affirmative actions are counter-productive for achieving equality', '平权优待反而不利于平等（第19届）', 'society', '外研社杯', SNR),
  M('THBT the feminist movement should promote individual empowerment over solidarity among women', '女权运动应提倡个体赋能优先于女性团结', 'society', 'WSDC 2023 R4', SNR),
  M('THBT the LGBTQ+ community should actively embrace the nuclear family ideal', 'LGBTQ+ 群体应主动拥抱核心家庭理想', 'society', 'WSDC 2023 半决赛', SNR),
  M('THBT the use of satire in LGBTQ+ messaging has done more good than harm', 'LGBTQ+ 倡导中使用讽刺利大于弊', 'society', 'Nationals WSDC 2023 R3', SNR),

  /* ============ 文化与媒体 Culture & Media ============ */
  M('THBT Shanzhai culture is bad for China', '山寨文化对中国有害', 'culture', '外研社杯', TM),
  M('All money spent on Confucius Institutes abroad should be spent on alleviating domestic poverty', '海外孔子学院经费应全部用于国内扶贫（第14届）', 'culture', '外研社杯', SNR),
  M('THW remove copyright restrictions for academic publishing', '应取消学术出版的版权限制（第19届）', 'culture', '外研社杯', SNR),
  M('THW ban time-travel TV series in prime time', '应禁止黄金档播出穿越剧', 'culture', '外研社杯', TM),
  M('THW ban beauty pageants', '应禁止选美比赛', 'culture', '外研社杯', TM),
  M('Contestants who have undergone cosmetic surgery should be banned from beauty pageants', '整容者应被禁止参加选美（第15届）', 'culture', '外研社杯', TM),
  M('THBT all art awards should be gender neutral', '艺术奖项应取消性别分类', 'culture', '外研社杯·华北赛区', SNR),
  M('THR the increasing association of pop culture with the feminist movement', '对流行文化与女权运动的结合感到遗憾', 'culture', '外研社杯·华南赛区', SNR),
  M('THBT romantic love as the main criterion for marriage in pop culture does more harm than good', '流行文化把爱情当婚姻首要标准弊大于利', 'culture', '外研社杯·华北赛区', TM),
  M('THW ban war simulation games', '应立法禁止战争模拟游戏', 'culture', '外研社杯', JNR),
  M('THW require study of traditional-style Chinese writing', '应要求学习繁体字', 'culture', '外研社杯', TM),
  M('TH opposes private ownership of artifacts deemed national treasures', '反对私人持有国宝级文物', 'culture', '外研社杯', SNR),
  M('THBT cop shows do more harm than good', '警匪剧弊大于利', 'culture', 'WSDC 2021 R4', TM),
  M('THR the rise of reality dating shows', '本院对恋爱真人秀的兴起感到遗憾', 'culture', 'Nationals WSDC 2023 R4', TM),
  M('THBT offensive art should not be commissioned for public spaces', '冒犯性艺术不应进入公共空间', 'culture', 'WSDC 2023 四分之一决赛', SNR),
  M('Reading paper books is better than reading on phones', '阅读纸质书优于在手机上阅读', 'culture', 'WSDA Junior 训练题', ['wsda', 'jwsd']),

  /* ============ 国际关系 International Relations ============ */
  M('China should establish military bases abroad', '中国应建立海外军事基地（第15届）', 'ir', '外研社杯', SNR),
  M('China should explicitly support Iran right to develop nuclear weapons', '中国应支持伊朗拥核（第15届）', 'ir', '外研社杯', SNR),
  M('The Arab League should take the lead in promoting regime change in Libya', '阿盟应主导利比亚政权更迭（第15届）', 'ir', '外研社杯', SNR),
  M('The US was justified in violating Pakistan sovereignty to assassinate Osama Bin Laden', '美国越境击毙本·拉登是正当的（第15届）', 'ir', '外研社杯', SNR),
  M('The UN should take control of Jerusalem', '联合国应接管耶路撒冷', 'ir', '外研社杯', SNR),
  M('NATO should fully withdraw from Afghanistan', '北约应提前撤出阿富汗', 'ir', '外研社杯', SNR),
  M('The USA should stop promoting democracy as part of its foreign policy', '美国应停止输出民主', 'ir', '外研社杯', SNR),
  M('Pre-emptive strikes on Somalia to curb piracy are justified', '为打击海盗可先发制人打击索马里', 'ir', '外研社杯', SNR),
  M('THW never negotiate with terrorists', '绝不同恐怖分子谈判', 'ir', '外研社杯·华西赛区', SNR),
  M('THR Moscow decision to grant asylum to Edward Snowden', '对莫斯科庇护斯诺登感到遗憾', 'ir', '外研社杯·华南赛区', SNR),
  M('THBT all Asian countries should refuse to join the TPP', '亚洲国家都应拒绝加入 TPP', 'ir', '外研社杯·华东赛区', SNR),
  M('Direct US-North Korea negotiations are preferable to the Six-Party Talks', '美朝直接谈判优于六方会谈', 'ir', '外研社杯', SNR),
  M('The Shanghai Cooperation Organization should admit Iran as a full member', '上合组织应接纳伊朗为正式成员', 'ir', '外研社杯', SNR),
  M('THBT African countries should recognise the sovereignty of Somaliland', '非洲国家应承认索马里兰主权', 'ir', 'WSDC 2023 R5', SNR),
  M('THBT the African Union should prioritize regional alliances over continental unification', '非盟应优先强化区域联盟而非大陆一体化', 'ir', 'Tabroom WSD 2025', SNR),
  M('THP a world with Iranian nuclear weapons', '本院更愿看到一个伊朗拥核的世界', 'ir', 'Penn WSDC 2025 四分之一决赛', SNR),
  M('THW prevent nations guilty of human rights violations from hosting major sporting events', '应禁止侵犯人权的国家主办大型体育赛事', 'ir', 'AJCS 2023 R2', TM),
  M('Countries have the obligation to accept refugees fleeing from war zones', '各国有义务接收战区难民', 'ir', 'NHSDLC 2016 全国赛', SNR),

  /* ============ 政府治理 Governance ============ */
  M('THW require government officials to make full financial disclosure to the public', '官员应向公众全面公开财产', 'governance', '外研社杯', SNR),
  M('THW make all NPC representatives full-time professional legislators', '人大代表应全部专职化', 'governance', '外研社杯', SNR),
  M('THW make one-year military service a qualification for public servants', '公务员应服一年兵役', 'governance', '外研社杯', SNR),
  M('THBT government should increase welfare spending in excess of revenue growth', '福利支出增速应超过财政收入增速', 'governance', '外研社杯·华南赛区', SNR),
  M('THBT the state should establish awards to honor failures in business start-ups', '国家应设奖表彰创业失败者（第19届决赛）', 'governance', '外研社杯', SNR),
  M('Charity should begin at home', '慈善应先顾好自家人（第9届）', 'governance', '外研社杯', TM),
  M('THBT nationalism is a positive sentiment', '民族主义是积极情感（第8届决赛）', 'governance', '外研社杯', SNR),
  M('THBT opposition parties should boycott elections that are not free and fair', '反对党应抵制不自由不公正的选举', 'governance', 'WSDC 2020 R2', SNR),
  M('THW ban external political groups from funding student protests on university campuses', '应禁止外部政治团体资助大学校园抗议', 'governance', 'Penn WSDC 2025 R1', SNR),
  M('THS strict state secularism in Western liberal democracies', '本院支持西方自由民主国家实行政教严格分离', 'governance', 'WSDC 2024 R1', SNR),
  M('THW designate specific non-residential areas where drug users can legally buy and use drugs', '应划定特定非居住区合法买卖与使用毒品', 'governance', 'WSDC 2020 R1', SNR),

  /* ============ 动物权益 Animal Welfare ============ */
  M('THW legalize big-game hunting in Africa', '应将非洲大型动物狩猎合法化（第19届）', 'animal', '外研社杯', SNR),
  M('China should ban factory farming', '中国应禁止工厂化养殖（第12届）', 'animal', '外研社杯', TM),
  M('Beijing should ban ownership of pets', '北京应禁止饲养宠物（第12届）', 'animal', '外研社杯', JNR),
  M('China should create standards for the ethical treatment of animals', '中国应制定动物伦理待遇标准（第12届）', 'animal', '外研社杯', TM),
  M('THBT animals should not be used as objects of sport and entertainment', '动物不应被用于体育和娱乐', 'animal', '外研社杯', TM),
  M('THS vegetarianism', '本院倡导素食主义', 'animal', '外研社杯', TM),
  M('THR depictions of veganism as trendy', '本院对把素食主义包装成潮流感到遗憾', 'animal', 'WSDC 2023 双十六强', SNR),

  /* ============ 体育 Sports ============ */
  M('The IOC should remove age requirements for children to compete in the Olympics', '奥委会应取消儿童参赛年龄限制（第15届表演赛）', 'sports', '外研社杯', JNR),
  M('Only amateur athletes should be allowed to compete in the Olympic Games', '奥运会应只允许业余运动员参赛（第12届）', 'sports', '外研社杯', TM),
  M('The Olympic Games should add debating as an official contest', '奥运会应把辩论列为正式项目（第12届）', 'sports', '外研社杯', JNR),
  M('The benefits of commercialization of sport outweigh the negative effects', '体育商业化利大于弊（第6届）', 'sports', '外研社杯', TM),
  M('THW ban schools from admitting sports-talent students into non-sport majors with lower standards', '应禁止体育特长生低分进非体育专业', 'sports', '外研社杯·华南赛区', SNR),
  M('THR the professionalisation of youth sports', '青少年体育职业化弊大于利', 'sports', 'NHSDLC JWSD 2025秋 已备辩题Ⅰ / WSDC 2023 R6', TM),
  M('Team work is more valuable than individual achievement', '团队合作比个人成就更有价值', 'sports', 'WSDA 2026 全国总决赛小学组', ['wsda', 'jwsd']),

  /* ============ 脑洞与价值 Philosophy & Values ============ */
  M('Assuming time travel is possible, TH, as a Jew, would go back and kill baby Hitler', '若能穿越时空，应回到过去杀死婴儿希特勒（第19届）', 'philosophy', '外研社杯', SNR),
  M('Assuming there is a potion that permanently prevents you from falling in love, TH, as a young person, would take it', '若有永不动情的药水，年轻人应喝下', 'philosophy', '外研社杯·华西赛区', JNR),
  M('Assuming it is possible, TH, as a teenager, would not choose to be immortal', '若能永生，少年不应选择永生', 'philosophy', '外研社杯·华北赛区', JNR),
  M('THB in the principle of kin covering for each other', '本院认同“亲亲相隐”（第19届硕士组半决赛）', 'philosophy', '外研社杯', SNR),
  M('THBT one should serve the country regardless of personal fortune', '苟利国家生死以，岂因祸福避趋之（第19届硕士组决赛）', 'philosophy', '外研社杯', SNR),
  M('It is more important to support the weak than the strong', '扶弱比扶强更重要（第4届）', 'philosophy', '外研社杯', TM),
  M('Tradition inevitably gives way to modernization', '传统必然让位于现代化（第6届）', 'philosophy', '外研社杯', TM),
  M('THR the narrative that humility is a virtue', '本院对“谦逊是美德”的叙事感到遗憾', 'philosophy', 'Penn WSDC 2025 R2', TM),
  M('THR the narrative that a good life is one lived selflessly', '本院对“好的人生是无私的人生”的叙事感到遗憾', 'philosophy', 'Nationals WSDC 2023 四分之一决赛', TM),
  M('THP a world in which exclusively professionals, rather than friends and family, provide emotional support', '本院更愿生活在一个情感支持全由专业人士提供的世界', 'philosophy', 'Nationals WSDC 2023 半决赛', SNR),
  M('THBT national war memorials should commemorate casualties on all sides of the conflict', '国家战争纪念碑应纪念冲突各方的死难者', 'philosophy', 'Nationals WSDC 2023 新手组决赛', TM),

  /* ============ WSDA 即兴辩论真题扩充（官方赛季合集 + 选手提供） ============ */
  /* —— Junior 小学组（4-6 年级）—— */
  M('The benefits of a cashless society outweigh the harms', '无现金社会利大于弊', 'economy', 'WSDA 2026 国赛小学组即兴题', ['wsda', 'jwsd']),
  M('Artificial intelligence will create more jobs than it removes', '人工智能创造的就业岗位将多于其取代的岗位', 'tech', 'WSDA 2026 国赛小学组即兴题', ['wsda', 'jwsd']),
  M("It's better to have a school near the countryside than a city", '学校建在乡村附近比在城市附近更好', 'education', 'WSDA 2025.4 线上赛小学组', ['wsda', 'jwsd']),
  M('It is better to learn from mistakes than to avoid them', '应该从错误中学习，而不是避免错误', 'philosophy', 'WSDA 2025.4 线上赛小学组', ['wsda', 'jwsd']),
  M('Living in a bungalow is better than living in a loft', '住平房比住阁楼好', 'society', 'WSDA 2024 青岛线下赛小学组', ['wsda', 'jwsd']),
  M('Plastic straws should be banned', '塑料吸管应被禁用', 'environment', 'WSDA 2024 青岛线下赛小学组', ['wsda', 'jwsd']),
  M('Participation in a debate tournament is more valuable than winning', '参加辩论赛的过程比获胜更有价值', 'philosophy', 'WSDA 2025春 3月备稿题', ['wsda', 'jwsd']),
  M('Human gene editing should be legalized for preventing genetic diseases', '为预防遗传疾病，人类基因编辑应合法化', 'health', 'WSDA 2025春 4月备稿题', ['wsda', 'jwsd']),
  M('Governments should prioritize funding for common diseases over rare diseases', '政府应优先资助常见病而非罕见病的研究', 'health', 'WSDA 2025春 5月备稿题', ['wsda', 'jwsd']),
  M('Humanity should prioritize colonizing other planets to ensure survival', '人类应优先殖民其他星球以确保生存', 'tech', 'WSDA 2025春 6月备稿题', ['wsda', 'jwsd']),
  M('The teacher is more important than the teaching content', '老师比教学内容更重要', 'education', 'WSDA 2024秋 10月备稿题', ['wsda', 'jwsd']),
  M('Public transportation should be free for all students', '公共交通应对所有学生免费', 'economy', 'WSDA 2024秋 11月备稿题', ['wsda', 'jwsd']),
  M("Standardized tests are an accurate measure of a student's intelligence", '标准化测试是衡量学生智力的准确方法', 'education', 'WSDA 2024秋 12月备稿题', ['wsda', 'jwsd']),
  M('Children should be allowed to decide their own bedtime', '孩子应被允许自己决定睡觉时间', 'society', 'WSDA 2025-26秋 10月线上赛 Junior', ['wsda', 'jwsd']),
  M("Parents should limit their kids' screen time", '家长应限制孩子的屏幕时间', 'tech', 'WSDA 2025-26秋 10月线上赛 Junior', ['wsda', 'jwsd']),
  M('Year-round schooling is better than the traditional school calendar', '全年制上学优于传统校历', 'education', 'WSDA 2025-26秋 10月线上赛 Junior', ['wsda', 'jwsd']),
  M('Classrooms should have no more than 20 students', '每个班不应超过 20 名学生', 'education', 'WSDA 2025-26秋 10月线上赛 Junior', ['wsda', 'jwsd']),
  M('Kids should learn how to grow their own food', '孩子应学习自己种植食物', 'education', 'WSDA 2025-26秋 10月线上赛 Junior', ['wsda', 'jwsd']),
  M('Primary school students should be encouraged to read English comics', '应鼓励小学生读英语漫画', 'education', 'WSDA 2025-26秋 11月线上赛 Junior', ['wsda', 'jwsd']),
  M('Primary school students should learn English grammar before vocabulary', '小学生应先学语法再学词汇', 'education', 'WSDA 2025-26秋 11月线上赛 Junior', ['wsda', 'jwsd']),
  M('AI can be trusted to control self-driving cars', 'AI 可以被信任来驾驶自动驾驶汽车', 'tech', 'WSDA 2025-26秋 11月线上赛 Junior', ['wsda', 'jwsd']),
  M('AI-generated content should have a separate category in speech competitions', 'AI 生成内容应在演讲比赛中单列类别', 'tech', 'WSDA 2025-26秋 11月线上赛 Junior', ['wsda', 'jwsd']),
  M('Short video apps should be banned', '短视频应用应被禁用', 'tech', 'WSDA 2025-26秋 11月线上赛 Junior', ['wsda', 'jwsd']),
  M('Students should only study for half the day and spend the other half outdoors', '学生应只上半天课，另外半天户外活动', 'education', 'WSDA 2025-26秋 11月/广州赛 Junior', ['wsda', 'jwsd']),
  M('School cafeterias should let students choose the menu', '学校食堂应让学生决定菜单', 'health', 'WSDA 2025-26秋 11月/广州赛 Junior', ['wsda', 'jwsd']),
  M('In space exploration, AI astronauts are better suited for dangerous missions than humans', '太空探索中 AI 宇航员比人类更适合危险任务', 'tech', 'WSDA 2025-26秋 11月/广州赛 Junior', ['wsda', 'jwsd']),
  M('AI and programming courses are more important than traditional labor and technical courses in school', '在中小学，AI 与编程课比传统劳动技术课更重要', 'education', 'WSDA 2025-26秋 11月/广州赛 Junior', ['wsda', 'jwsd']),
  M("It's better to read one book deeply than to read many books quickly", '精读一本书胜过泛读很多书', 'culture', 'WSDA 2025-26秋 11月/广州赛 Junior', ['wsda', 'jwsd']),
  M('Education relies on testing too much', '教育过度依赖考试', 'education', 'WSDA 2025-26秋 武汉公开赛 Junior', ['wsda', 'jwsd']),
  M('Junk food should be banned from school canteens', '学校食堂应禁售垃圾食品', 'health', 'WSDA 2025-26秋 武汉公开赛 Junior', ['wsda', 'jwsd']),
  M('Zoos should be banned', '动物园应被取缔', 'animal', 'WSDA 2025-26秋 武汉公开赛 Junior', ['wsda', 'jwsd']),
  M('Electric vehicles should replace traditional gasoline cars as the primary mode of transportation by 2030', '电动车应在 2030 年前取代燃油车成为主要交通方式', 'environment', 'WSDA 2025-26秋 武汉公开赛 / NSDA 备赛题', ['wsda', 'jwsd', 'wsdc']),

  /* —— 中学组（7-12 年级，NSDA 规则）—— */
  M('China should embrace a four-day work week', '中国应推行四天工作制', 'economy', 'WSDA 2025-26秋 PF 辩题 / NSDA 备赛题', ['wsda', 'jwsd', 'wsdc']),
  M('China should prioritize nuclear power over other forms of renewable energy', '中国应优先发展核能而非其他可再生能源', 'environment', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('On balance, intensive agricultural practices in developing countries bring more benefits than harms', '发展中国家高强度农业实践利大于弊', 'environment', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M("On balance, Russia's rising influence in Latin America increases regional instability", '俄罗斯在拉丁美洲影响力的上升加剧了地区不稳定', 'ir', 'WSDA 中学组往届即兴题', ['wsda', 'wsdc']),
  M('On balance, multilateral free trade agreements benefit developing countries more than they harm them', '多边自由贸易协定对发展中国家利大于弊', 'economy', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('The economic benefits of the African Continental Free Trade Area outweigh its harms', '非洲大陆自贸区的经济效益超过其弊端', 'economy', 'WSDA 中学组往届即兴题', ['wsda', 'wsdc']),
  M('The costs of using standardized testing to evaluate students are justified', '用标准化考试评估学生的代价是合理的', 'education', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('On balance, standardization of education leads to mediocrity', '教育标准统一导致平庸', 'education', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('Violent juvenile offenders should be treated as adults in the criminal justice system', '暴力青少年罪犯应像成年人一样被刑事司法系统对待', 'law', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('On balance, cryptocurrencies are more beneficial than harmful', '加密货币总体利大于弊', 'economy', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('Universal basic income is more beneficial than harmful to society', '全民基本收入对社会利大于弊', 'economy', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('Developed countries should substantially increase nuclear power generation', '发达国家应大幅增加核能发电', 'environment', 'WSDA 中学组往届即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('Just governments should establish a social wealth fund', '公正的政府应设立社会财富基金', 'governance', 'WSDA 中学组往届即兴题', ['wsda', 'wsdc']),
  M('Healthcare services for all citizens should be fully funded by the government', '全民医疗服务应由政府全额负担', 'health', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Space tourism fails to justify its environmental and financial costs', '太空旅游无法自证其环境与金钱代价合理', 'tech', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Biotechnology in agriculture creates more food security issues than it solves', '农业生物技术制造的粮食安全问题多于其解决的', 'environment', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Governments must regulate junk food advertising to combat obesity', '政府必须管制垃圾食品广告以应对肥胖', 'health', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Remote work exacerbates economic inequality between urban and rural areas', '远程办公加剧了城乡经济不平等', 'economy', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('The digital revolution of the 21st century surpasses the Agricultural Revolution in transformative impact', '21 世纪数字革命的变革性影响超过农业革命', 'tech', 'WSDA 2025-26秋 10月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Education should be privatized entirely', '教育应完全私有化', 'education', 'WSDA 2025-26秋 11月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Modern social media make people less socially active', '现代社交媒体让人们更少社交', 'tech', 'WSDA 2025-26秋 11月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M("Fast fashion's environmental impact justifies regulation through higher taxes", '快时尚的环境代价应以更高税收加以管制', 'environment', 'WSDA 2025-26秋 11月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Gene editing technologies like CRISPR must remain unavailable for non-medical enhancements', 'CRISPR 等基因编辑技术不得用于非医疗增强', 'tech', 'WSDA 2025-26秋 11月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Governments must regulate big tech companies to prevent monopolies', '政府必须管制大型科技公司以防止垄断', 'tech', 'WSDA 2025-26秋 11月线上赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Automation in jobs creates more unemployment than opportunities', '工作自动化造成的失业多于机会', 'economy', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Globalization brings more benefits in promoting universal healthcare', '全球化在推动全民医疗方面利大于弊', 'health', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Esports deserve recognition as legitimate sports in schools and the Olympics', '电竞应被学校和奥运会承认为正式体育项目', 'sports', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Electronic databases will fully substitute brick-and-mortar libraries', '电子数据库将完全取代实体图书馆', 'culture', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Social media companies bear legal responsibility for spreading misinformation', '社交媒体公司应对传播虚假信息承担法律责任', 'law', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Genetically modified foods are a viable solution', '转基因食品是可行的解决方案', 'health', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Taxes that increase at accelerating rates are fair', '累进加速的税率是公平的', 'economy', 'WSDA 2025-26秋 11月/广州赛中学组', ['wsda', 'jwsd', 'wsdc']),
  M('Creativity is more important than knowledge', '创造力比知识更重要', 'philosophy', 'WSDA 2025 国赛中学组即兴题', ['wsda', 'jwsd', 'wsdc']),
  M('Students should be allowed to choose what they learn', '学生应被允许自主选择学习内容', 'education', 'WSDA 2025 国赛中学组即兴题', ['wsda', 'jwsd']),

  /* —— NHSDLC Junior WSD 已备辩题 —— */
  M('E-commerce does more good than harm to the economy', '电商对经济利大于弊', 'economy', 'NHSDLC JWSD 2026秋 已备辩题Ⅰ', ['jwsd', 'wsdc']),
  M('The professionalization of youth sports does more harm than good', '青少年体育职业化弊大于利', 'sports', 'NHSDLC JWSD 2026秋 已备辩题Ⅱ', ['jwsd', 'wsdc']),
]

export const THEME_NAMES: Record<string, string> = {
  education: '教育', tech: '科技与 AI', environment: '环境气候', economy: '经济民生',
  law: '法律犯罪', health: '医疗健康', society: '社会性别', culture: '文化媒体',
  ir: '国际关系', governance: '政府治理', animal: '动物权益', sports: '体育', philosophy: '脑洞价值',
}

export function motionsFor(formatId: FormatId, theme?: string): MotionEntry[] {
  // 合并用户自定义导入的辩题（题库扩充机制）
  let custom: MotionEntry[] = []
  try {
    const raw = localStorage.getItem('debate-custom-motions-v1')
    if (raw) custom = JSON.parse(raw)
  } catch { /* ignore */ }
  return [...MOTION_BANK, ...custom].filter(m => m.formats.includes(formatId) && (!theme || m.theme === theme))
}

export function bankSize(): number {
  let custom = 0
  try { custom = JSON.parse(localStorage.getItem('debate-custom-motions-v1') || '[]').length } catch { /* ignore */ }
  return MOTION_BANK.length + custom
}
