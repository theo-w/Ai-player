import type { PlayerPersona, ReadingHabit, SpendingStyle, DimensionScores } from '../types';

export const HERO_STUDIO_IMAGE = '/src/assets/images/hero_playtest_studio_1797956429987.jpg';

export const DEFAULT_PERSONAS: PlayerPersona[] = [
  {
    id: 'preset_chen',
    isPreset: true,
    name: '陈默',
    archetype: '硬核动作老手',
    summary: '常年游玩魂类与高难动作游戏，注重打击帧反馈、判定精度与技能上限，对拖沓教学零容忍。',
    avatarUrl: '/src/assets/images/persona_hardcore_chen_1797956428529.jpg',
    ageGroup: '24–29 岁',
    playFrequency: '每天 2.5 小时',
    skillLevel: 9,
    patienceMinutes: 12,
    frustrationSensitivity: 3,
    readingHabit: 'skip',
    spendingStyle: 'light',
    explorationDrive: 8,
    socialReliance: 2,
    coreHabits: '进服直接连点跳过剧情与强制弹窗，习惯用闪避取消后摇并测试受击硬直；前 3 分钟就会评估镜头锁定、输入延迟与按键布局。',
    painTriggers: '强制点亮式保姆引导、不可跳过的长动画、软绵无力的受击反馈、靠战力数值硬卡操作的精英怪。',
  },
  {
    id: 'preset_lin',
    isPreset: true,
    name: '林知夏',
    archetype: '通勤碎片上班族',
    summary: '仅在早晚地铁与午休间隙打开手机游玩，偏好 5–12 分钟即可闭环且日常减负清晰的产品。',
    avatarUrl: '/src/assets/images/persona_commuter_lin_1797956428927.jpg',
    ageGroup: '28–34 岁',
    playFrequency: '每天 35 分钟',
    skillLevel: 5,
    patienceMinutes: 7,
    frustrationSensitivity: 8,
    readingHabit: 'skim',
    spendingStyle: 'mid',
    explorationDrive: 4,
    socialReliance: 5,
    coreHabits: '单手拇指操作优先，习惯只看红点提示和醒目高亮按钮；如果遇到需要连续 10 分钟不能中断的关卡，会直接后台切走。',
    painTriggers: '繁琐的多层嵌套菜单、字体过小看不清的道具说明、强绑定晚间固定时间的日常活动、反复失败且无快速重开入口。',
  },
  {
    id: 'preset_su',
    isPreset: true,
    name: '苏予安',
    archetype: '剧情沉浸体验党',
    summary: '注重世界观统一感、美术氛围与角色塑造，愿意细读对话与图鉴，反感破坏代入感的商业化弹窗。',
    avatarUrl: '/src/assets/images/persona_story_su_1797956429733.jpg',
    ageGroup: '21–26 岁',
    playFrequency: '每周 10 小时',
    skillLevel: 4,
    patienceMinutes: 25,
    frustrationSensitivity: 7,
    readingHabit: 'thorough',
    spendingStyle: 'light',
    explorationDrive: 9,
    socialReliance: 3,
    coreHabits: '不会跳过开场演出，会停下来观察场景构图、配音情感和角色立绘细节；在自由探索阶段喜欢绕路找支线彩蛋。',
    painTriggers: '剧情刚到高潮突然弹出限时充值礼包、翻译生硬或人设割裂的对白、高难战斗强行阻断主线剧情观看。',
  },
  {
    id: 'preset_zhou',
    isPreset: true,
    name: '周恒',
    archetype: '中度策略精算师',
    summary: '喜欢研究 Build 构筑、词条协同与资源投入产出比，会主动核对抽卡概率和成长曲线。',
    avatarUrl: '/src/assets/images/persona_strategist_zhou_1797956430126.jpg',
    ageGroup: '30–36 岁',
    playFrequency: '每天 1.5 小时',
    skillLevel: 7,
    patienceMinutes: 20,
    frustrationSensitivity: 4,
    readingHabit: 'thorough',
    spendingStyle: 'mid',
    explorationDrive: 7,
    socialReliance: 4,
    coreHabits: '拿到新角色或装备后会先打开属性面板与羁绊列表算伤害公式；习惯对比免费获取周期与礼包性价比再决定是否充值。',
    painTriggers: '含糊不清的数值描述（如“大幅提升”）、隐藏概率或暗改掉落感、逼迫绑定单一强势配队导致构筑缺乏策略空间。',
  },
  {
    id: 'preset_lu',
    isPreset: true,
    name: '陆小满',
    archetype: '轻度社交尝鲜玩家',
    summary: '受朋友安利下载试玩，前 3 分钟极度依赖爽感反馈与低门槛交互，易因界面复杂直接卸载。',
    avatarUrl: '/src/assets/images/persona_social_lu_1797956430368.jpg',
    ageGroup: '19–23 岁',
    playFrequency: '每周 5 小时',
    skillLevel: 3,
    patienceMinutes: 5,
    frustrationSensitivity: 9,
    readingHabit: 'skip',
    spendingStyle: 'f2p',
    explorationDrive: 5,
    socialReliance: 9,
    coreHabits: '先看开屏画风与别人晒的截图，进服后只想尽快体验第一场爽快对战或联机开黑；超过两行文字的任务说明直接忽略。',
    painTriggers: '首屏超过 5 个未知图标入口、联机匹配门槛过高、新手期就遭遇明显战力碾压、没有清晰的朋友分享/组队入口。',
  },
];

export const SCENARIO_TEMPLATES = [
  {
    label: 'ARPG 首测前 15 分钟体验',
    gameTitle: '代号：灰烬裂隙',
    genre: '暗黑奇幻 ARPG',
    platform: '移动端 / iOS & Android',
    monetization: '免费游玩 + 角色抽卡与战令',
    stage: '核心首测（CB1）',
    scenarioDescription:
      '玩家首次进入游戏后先播放 2 分 30 秒不可跳过的世界观 CG，随后进入教学关卡，需通过 6 步强制手指点击完成普攻、闪避、大招释放和切换角色。第 6 分钟回到主城解锁铁匠铺、装备强化、每日委托、公会与邮件 5 个高亮红点入口。第 10 分钟挑战主线第一章关底精英 Boss，该 Boss 在第二阶段拥有无前摇全屏红圈技，零强化玩家通常阵亡 2 次后触发「战力不足？试试 6 元破冰武器礼包」居中弹窗，关闭按钮位于右上角且尺寸较小。第 13 分钟开放首抽池，需收集 10 枚星石（教学赠送 8 枚，需再打 2 关支线凑齐十连）。',
  },
  {
    label: '策略肉鸽卡牌原型评估',
    gameTitle: '星港行商录',
    genre: 'Roguelike 策略卡牌',
    platform: 'PC / Steam 试玩版',
    monetization: '买断制（预计 68 元）',
    stage: 'Vertical Slice 垂直切片',
    scenarioDescription:
      '主界面提供“启航”“货舱图鉴”“航线难度”三个按钮，点击启航直接选择 3 名船长之一进入首局。首局第 1 层为 3 节点交易与轻度战斗，无长篇教程，仅在鼠标悬停卡牌时显示词条说明，其中部分效果写着“显著提升航速”和“小概率引发风暴”。第 2 层加入燃料消耗与船员士气双资源系统，UI 顶部同时显示 6 种数字图标但无文字标签。首局 Boss 战约 8 分钟，若玩家未能凑出护盾流派，在第 5 回合几乎必然沉船并直接回到船长选择界面，无局外结算成就或失败原因简报。',
  },
  {
    label: '轻度休闲联机派对游戏',
    gameTitle: '云端折纸屋',
    genre: '休闲合作派对',
    platform: '移动端 + 小游戏端',
    monetization: '免费游玩 + 外观皮肤与赛季通行证',
    stage: '删档测试前评估',
    scenarioDescription:
      '玩家微信/账号一键登录后需先完成 3 个单人纸飞机滑翔练习关才能解锁 4 人组队大厅（耗时约 4 分钟）。进入大厅后有“快速开局”“好友房”“工坊”“装扮”“排行榜”“赛季手册”“任务”“商城”共 8 个图标环绕在角色四周。单局比赛限时 2 分 30 秒，核心玩法是多人协同拼接纸桥通过风洞，但游戏内暂无快捷语音或一键表情信号，误触掉下桥面后需等待 6 秒复活。结算页自动弹出“邀请 1 位好友解锁限定折纸皮肤”与“12 元季卡首月特惠”双卡片。',
  },
];

export const DIMENSION_LABELS: Record<keyof DimensionScores, string> = {
  onboarding: '新手引导清晰度',
  coreLoop: '核心循环吸引力',
  controlsFeedback: '操作反馈与容错',
  uiReadability: 'UI 与信息层级',
  retentionDrive: '留存与心流驱动',
  monetizationFairness: '付费节奏合理性',
};

export const READING_HABIT_TEXT: Record<ReadingHabit, string> = {
  skip: '跳过派',
  skim: '略读派',
  thorough: '细读派',
};

export const SPENDING_STYLE_TEXT: Record<SpendingStyle, string> = {
  f2p: '零氪党',
  light: '微氪党',
  mid: '中氪玩家',
  whale: '重氪玩家',
};

export const SEVERITY_META = {
  critical: { label: '致命阻断', text: 'text-[#B91C1C]', bg: 'bg-[#FEF2F2]', border: 'border-[#FECACA]' },
  high: { label: '高危流失', text: 'text-[#C2410C]', bg: 'bg-[#FFF7ED]', border: 'border-[#FED7AA]' },
  medium: { label: '体验摩擦', text: 'text-[#B45309]', bg: 'bg-[#FFFBEB]', border: 'border-[#FDE68A]' },
  suggestion: { label: '优化建议', text: 'text-[#1D4ED8]', bg: 'bg-[#EFF6FF]', border: 'border-[#BFDBFE]' },
};

export const EMOTION_LABELS: Record<string, { label: string; color: string }> = {
  delighted: { label: '爽感惊喜', color: '#15803D' },
  engaged: { label: '专注心流', color: '#1D4ED8' },
  curious: { label: '好奇探索', color: '#0369A1' },
  confused: { label: '理解困惑', color: '#B45309' },
  bored: { label: '乏味倦怠', color: '#667085' },
  frustrated: { label: '挫败抵触', color: '#B91C1C' },
};

export const CONFIDENCE_LABELS: Record<string, { label: string; desc: string; color: string }> = {
  high: { label: '高置信度', desc: '多视角交叉印证充分，建议直接纳入改版优先级。', color: '#15803D' },
  medium: { label: '中等置信度', desc: '已识别核心趋势，建议结合实机截图或小规模真人测二次核实。', color: '#B45309' },
  low: { label: '初步参考', desc: '样本或画面信息有限，建议补充更多分身与关键 UI 截图后重跑。', color: '#B91C1C' },
};

export const GENRE_RUBRICS: Array<{
  id: string;
  label: string;
  description: string;
  dimensionLabels: Record<keyof DimensionScores, string>;
  evidencePromptHint: string;
}> = [
  {
    id: 'general',
    label: '通用首测标准',
    description: '适用于绝大多数品类的前 30 分钟新手体验与基础留存筛查。',
    dimensionLabels: DIMENSION_LABELS,
    evidencePromptHint: '重点审查新手引导阻断、核心循环反馈、UI 层级清晰度与早期商业化弹窗时机。',
  },
  {
    id: 'action_arpg',
    label: '动作 / ARPG',
    description: '强化打击反馈、受击硬直、镜头控制与 Boss 机制公平性判定。',
    dimensionLabels: {
      onboarding: '教学与连招引导',
      coreLoop: '战斗节奏与爽感',
      controlsFeedback: '判定容错与手感反馈',
      uiReadability: '战斗 HUD 与预警可读性',
      retentionDrive: '成长与挑战驱动力',
      monetizationFairness: '数值卡关与逼氪度',
    },
    evidencePromptHint: '特别警惕无前摇全屏技、强制点亮式教学、战力数值硬锁以及按键遮挡视野；请诚实说明仅靠文本无法验证物理震动与帧延迟。',
  },
  {
    id: 'gacha_narrative',
    label: '二游 / 内容向 RPG',
    description: '聚焦序章代入感、人设一致性、日常减负与抽卡预期管理。',
    dimensionLabels: {
      onboarding: '序章代入与世界观引入',
      coreLoop: '剧情演出与探索循环',
      controlsFeedback: '日常减负与操作顺滑度',
      uiReadability: '视觉氛围与界面干净度',
      retentionDrive: '角色魅力与长草预期',
      monetizationFairness: '抽卡毒点与弹窗克制',
    },
    evidencePromptHint: '重点审查剧情高潮是否被弹窗打断、跳过键政策、首抽凑十连门槛以及翻译/文案人设割裂感。',
  },
  {
    id: 'roguelike_strategy',
    label: '策略卡牌 / Roguelike',
    description: '聚焦构筑协同空间、词条精准度、单局变数与重开驱动力。',
    dimensionLabels: {
      onboarding: '规则理解门槛',
      coreLoop: '构筑协同与决策深度',
      controlsFeedback: '操作效率与失败重开成本',
      uiReadability: '词条与数值透明清晰度',
      retentionDrive: '局外成长与重玩欲',
      monetizationFairness: '付费公平与内容定价',
    },
    evidencePromptHint: '重点审查模糊文案（如“大幅提升”“小概率”）、隐藏概率、多资源无图标说明以及暴毙缺乏失败复盘。',
  },
  {
    id: 'casual_party',
    label: '休闲 / 社交派对',
    description: '聚焦前 3 分钟爽感门槛、单局碎片时长与开黑裂变体验。',
    dimensionLabels: {
      onboarding: '前 3 分钟上手门槛',
      coreLoop: '单局爆点与搞笑互动',
      controlsFeedback: '复活等待与失误容错',
      uiReadability: '首屏图标密度与导视',
      retentionDrive: '开黑社交与分享欲',
      monetizationFairness: '外观付费与广告克制',
    },
    evidencePromptHint: '重点审查强迫单人练习关拖延组队、局内快捷信号缺失、首屏图标过载以及强拉新/季卡双弹窗。',
  },
];

export const EVIDENCE_TYPE_META: Record<string, { label: string; color: string; bg: string; desc: string }> = {
  scenario_quote: {
    label: '剧本原文证据',
    color: 'text-[#15803D]',
    bg: 'bg-[#F0FDF4]',
    desc: '直接引用自您填写的场景描述或检索资料原文',
  },
  screenshot_visual: {
    label: '截图画面证据',
    color: 'text-[#1D4ED8]',
    bg: 'bg-[#EFF6FF]',
    desc: '直接观察自您上传的实机/UI 截图位置与元素',
  },
  heuristic_inference: {
    label: '逻辑推演假设',
    color: 'text-[#B45309]',
    bg: 'bg-[#FFFBEB]',
    desc: '缺乏直接原文/画面证据，属于基于经验的推演，建议真人核实',
  },
};

export const VERIFY_CATEGORY_META: Record<string, { label: string; color: string }> = {
  divergence: { label: 'AI 分歧裁决', color: 'text-[#B45309]' },
  critical_blocker: { label: '高危阻断核实', color: 'text-[#B91C1C]' },
  ungrounded: { label: '推演假设待证', color: 'text-[#1D4ED8]' },
  human_blindspot: { label: '感官与付费盲区', color: 'text-[#475467]' },
};

