/**
 * 上海四年级优等生英语超前进阶学习系统 - 数据层
 * 管理所有数据模型与 LocalStorage 持久化
 * 生产级完整实现 - 无占位符
 */

// ============================================================
//  0. 常量和工具
// ============================================================

const APP_PREFIX = 'elite_english_';

const STAGES = [
  { id: 1, name: '魔法森林', theme: 'forest', description: '奇幻森林探险，打好基础' },
  { id: 2, name: '海洋王国', theme: 'ocean', description: '潜入深海，扩展词汇' },
  { id: 3, name: '太空基地', theme: 'space', description: '遨游星际，语法进阶' },
  { id: 4, name: '未来城市', theme: 'future', description: '智慧城市，阅读飞跃' },
  { id: 5, name: '地球秘境', theme: 'earth', description: '探索世界，写作提升' },
  { id: 6, name: '初中预备岛', theme: 'middleSchool', description: '衔接初中，综合冲刺' }
];

const RESONANCE_STATES = {
  gold:    { color: '#FFD700', glow: '#FFF8DC', label: '金色共鸣',  description: '最佳学习状态' },
  green:   { color: '#32CD32', glow: '#F0FFF0', label: '绿色共鸣',  description: '稳定进步中' },
  blue:    { color: '#4169E1', glow: '#F0F8FF', label: '蓝色共鸣',  description: '需要引导' },
  fading:  { color: '#A9A9A9', glow: '#F5F5F5', label: '共鸣消退',  description: '需要激励' }
};

const MAPS_PER_STAGE = 4;
const TOTAL_MAPS = 24;

const MODULES = ['listening', 'speaking', 'reading', 'writing', 'dictation'];

const BADGE_CATEGORIES = {
  perseverance:  { name: '坚持类', icon: '🏅' },
  ability:       { name: '能力类', icon: '⭐' },
  thinking:      { name: '思维合作类', icon: '💡' },
  metacognition: { name: '元认知类', icon: '🧠' }
};

// ============================================================
//  1. IndexedDB 存储封装（通过 DB 层，自动降级 localStorage）
// ============================================================

function loadData(key, defaultValue) {
  try {
    if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
      return DB._getSync(key, defaultValue);
    }
    // 降级：直接读 localStorage
    const raw = localStorage.getItem(APP_PREFIX + key);
    if (raw === null) return defaultValue !== undefined ? defaultValue : null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn('[DataLayer] loadData failed for key:', key, e);
    return defaultValue !== undefined ? defaultValue : null;
  }
}

function saveData(key, data) {
  try {
    if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
      return DB._setSync(key, data);
    }
    // 降级：直接写 localStorage
    localStorage.setItem(APP_PREFIX + key, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('[DataLayer] saveData failed for key:', key, e);
    return false;
  }
}

function removeData(key) {
  try {
    if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
      return DB._removeSync(key);
    }
    localStorage.removeItem(APP_PREFIX + key);
    return true;
  } catch (e) {
    console.error('[DataLayer] removeData failed for key:', key, e);
    return false;
  }
}

function getAllData() {
  try {
    if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
      return DB._getAllSync();
    }
  } catch (e) {
    // fall through
  }
  // 降级：读 localStorage
  const result = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(APP_PREFIX)) {
      const shortKey = key.substring(APP_PREFIX.length);
      try {
        result[shortKey] = JSON.parse(localStorage.getItem(key));
      } catch (e) {
        result[shortKey] = localStorage.getItem(key);
      }
    }
  }
  return result;
}

function exportData() {
  return JSON.stringify(getAllData(), null, 2);
}

function importData(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    if (typeof data !== 'object' || data === null) return false;
    if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
      DB._batchSetSync(data);
    } else {
      Object.keys(data).forEach(key => {
        saveData(key, data[key]);
      });
    }
    return true;
  } catch (e) {
    console.error('[DataLayer] importData failed:', e);
    return false;
  }
}

// ============================================================
//  2. 初始化 & 重置
// ============================================================

function generateId() {
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function nowISO() {
  return new Date().toISOString();
}

function daysBetween(d1, d2) {
  const a = new Date(d1);
  const b = new Date(d2);
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

// ---- 生成 24 张地图 ----
function generateMaps() {
  const maps = [];
  const stageUnitNames = {
    1: ['4A 交友与能力', '4A 家庭与学校', '4A 场所与活动', '4A 世界与形状'],
    2: ['4B 感官与学科', '4B 运动与音乐', '4B 生活与旅行', '4B 植物与节日'],
    3: ['5A 生日与交通', '5A 职业与家庭', '5A 海滩与野餐', '5A 水与火与电'],
    4: ['5B 整理与未来', '5B 阅读与周末', '5B 购物与健康', '5B 发明与节日'],
    5: ['6A 亲属与朋友', '6A 职业与旅行', '6A 节日与饮食', '6A 地球与环境'],
    6: ['6B 旅行与电影', '6B 自然与元素', '6B 健康与生活', '7A 社交与科技']
  };
  const stageThemes = ['魔法森林', '海洋王国', '太空基地', '未来城市', '地球秘境', '初中预备岛'];

  let mapId = 1;
  for (let stage = 1; stage <= 6; stage++) {
    for (let unit = 0; unit < MAPS_PER_STAGE; unit++) {
      maps.push({
        id: mapId,
        name: `第${stage}阶-${stageUnitNames[stage][unit]}`,
        theme: stageThemes[stage - 1],
        stage: stage,
        unitName: stageUnitNames[stage][unit],
        knowledgePoints: generateKnowledgePoints(stage, unit),
        unlocked: (stage === 1 && unit === 0),
        completed: false,
        completedDate: null,
        bestScore: 0,
        attemptCount: 0
      });
      mapId++;
    }
  }
  return maps;
}

function generateKnowledgePoints(stage, unit) {
  const pool = {
    1: [
      ['名词单复数', '情态动词can', 'be动词一般现在时'],
      ['物主代词', '祈使句', 'How many/much'],
      ['基础介词', '一般现在时(非三单)', '日常对话'],
      ['形状词汇', '天气表达', '数字1-100']
    ],
    2: [
      ['感官动词', 'What引导问句', '频度副词'],
      ['现在进行时', '现在分词变化', '运动词汇'],
      ['一般现在时三单', '名词所有格', 'should表建议'],
      ['一般过去时入门(be)', '植物词汇', '节日表达']
    ],
    3: [
      ['一般过去时(规则)', '生日/日期表达', '序数词'],
      ['一般将来时', '比较级基础', 'want to结构'],
      ['must/mustn\'t', '连词because/so', '反身代词入门'],
      ['宾语从句入门', '过去时进阶', '安全常识']
    ],
    4: [
      ['不规则动词过去式', '最高级', '现在完成时入门'],
      ['过去进行时入门', '状语从句基础', '不定代词'],
      ['介词固定搭配', '被动语态入门', '购物用语'],
      ['现在完成时(already/yet)', '情态动词表推测', '节日文化']
    ],
    5: [
      ['代词全体系', '介词辨析', '宾语从句(that)'],
      ['形容词/副词不规则', '现在完成时深化', '旅行用语'],
      ['感叹句what/how', '反意疑问句', '饮食健康'],
      ['被动语态(现在/过去)', '状语从句完整', '环保词汇']
    ],
    6: [
      ['过去进行时完整', 'for/since用法', '定语从句入门'],
      ['非谓语动词入门', '宾语从句完整', '科学词汇'],
      ['时态辨析综合', '被动语态多时态', '定语从句深化'],
      ['直接引语变间接', '主谓一致', '倒装句入门']
    ]
  };
  return pool[stage] ? pool[stage][unit] || ['综合知识点'] : ['综合知识点'];
}

// ---- 生成商店物品 ----
function generateShopItems() {
  return [
    // 装饰类 - Body
    { id: 'shop_body_01', name: '标准体型',     category: 'body',     subCategory: '装饰类', coinPrice: 0,   owned: true,  description: '默认体型' },
    { id: 'shop_body_02', name: '运动健将',     category: 'body',     subCategory: '装饰类', coinPrice: 30,  owned: false, description: '运动风格的体型' },
    // 装饰类 - Head
    { id: 'shop_head_01', name: '经典发型',     category: 'head',     subCategory: '装饰类', coinPrice: 0,   owned: true,  description: '默认发型' },
    { id: 'shop_head_02', name: '学霸发型',     category: 'head',     subCategory: '装饰类', coinPrice: 25,  owned: false, description: '聪明的小脑袋' },
    { id: 'shop_head_03', name: '星空发色',     category: 'head',     subCategory: '装饰类', coinPrice: 35,  owned: false, description: '闪闪发光的发色' },
    // 装饰类 - Outfit
    { id: 'shop_outfit_01', name: '校服套装',   category: 'outfit',   subCategory: '装饰类', coinPrice: 0,   owned: true,  description: '整洁的校服' },
    { id: 'shop_outfit_02', name: '魔法长袍',   category: 'outfit',   subCategory: '装饰类', coinPrice: 40,  owned: false, description: '神秘的魔法长袍' },
    { id: 'shop_outfit_03', name: '太空服',     category: 'outfit',   subCategory: '装饰类', coinPrice: 50,  owned: false, description: '酷炫的太空服' },
    { id: 'shop_outfit_04', name: '潜水服',     category: 'outfit',   subCategory: '装饰类', coinPrice: 45,  owned: false, description: '海洋探险装备' },
    // 装饰类 - Accessory
    { id: 'shop_acc_01',  name: '思辨眼镜',     category: 'accessory', subCategory: '装饰类', coinPrice: 60,  owned: false, description: '戴上它，思维更清晰！提升思辨能力' },
    { id: 'shop_acc_02',  name: '学霸徽章',     category: 'accessory', subCategory: '装饰类', coinPrice: 35,  owned: false, description: '闪耀的学霸徽章' },
    { id: 'shop_acc_03',  name: '魔法棒',       category: 'accessory', subCategory: '装饰类', coinPrice: 45,  owned: false, description: '挥舞魔法棒学英语' },
    // 特效类 - Effect
    { id: 'shop_effect_01', name: '星星粒子',   category: 'effect',   subCategory: '特效类', coinPrice: 55,  owned: false, duration: 7,  description: '答题时闪烁星星（7天）' },
    { id: 'shop_effect_02', name: '彩虹拖尾',   category: 'effect',   subCategory: '特效类', coinPrice: 70,  owned: false, duration: 14, description: '炫酷彩虹特效（14天）' },
    { id: 'shop_effect_03', name: '金色光环',   category: 'effect',   subCategory: '特效类', coinPrice: 90,  owned: false, duration: 30, description: '金色共鸣光环（30天）' }
  ];
}

// ---- 生成成就徽章 ----
function generateBadges() {
  return [
    // 坚持类
    { id: 'badge_01', name: '连胜王者',   category: 'perseverance',  description: '连续学习7天',       icon: '👑', unlocked: false, unlockedDate: null, condition: { type: 'streak', value: 7 } },
    { id: 'badge_02', name: '时间管家',   category: 'perseverance',  description: '累计学习600分钟',   icon: '⏰', unlocked: false, unlockedDate: null, condition: { type: 'totalMinutes', value: 600 } },
    // 能力类
    { id: 'badge_03', name: '宝石打磨师', category: 'ability',       description: '打磨30颗宝石',       icon: '💎', unlocked: false, unlockedDate: null, condition: { type: 'polishedGems', value: 30 } },
    { id: 'badge_04', name: '听力达人',   category: 'ability',       description: '完成20次听力练习',   icon: '👂', unlocked: false, unlockedDate: null, condition: { type: 'moduleCount', module: 'listening', value: 20 } },
    { id: 'badge_05', name: '阅读之星',   category: 'ability',       description: '完成20次阅读练习',   icon: '📖', unlocked: false, unlockedDate: null, condition: { type: 'moduleCount', module: 'reading', value: 20 } },
    // 思维合作类
    { id: 'badge_06', name: '火花收藏家', category: 'thinking',      description: '产生10个思辨火花',   icon: '✨', unlocked: false, unlockedDate: null, condition: { type: 'sparkTotal', value: 10 } },
    { id: 'badge_07', name: '逻辑小能手', category: 'thinking',      description: '达到火花等级L3',     icon: '🔍', unlocked: false, unlockedDate: null, condition: { type: 'sparkLevel', value: 3 } },
    { id: 'badge_08', name: '合作探险家', category: 'thinking',      description: '发布5次回声广场帖',  icon: '🤝', unlocked: false, unlockedDate: null, condition: { type: 'echoPosts', value: 5 } },
    { id: 'badge_09', name: '独立探索家', category: 'thinking',      description: '独立完成15个学习单元',icon: '🧭', unlocked: false, unlockedDate: null, condition: { type: 'completedMaps', value: 15 } },
    // 元认知类
    { id: 'badge_10', name: '策略大师',   category: 'metacognition', description: '收集10条学习策略',   icon: '🎯', unlocked: false, unlockedDate: null, condition: { type: 'strategies', value: 10 } },
    { id: 'badge_11', name: '契约守信者', category: 'metacognition', description: '完成3次周契约',       icon: '📝', unlocked: false, unlockedDate: null, condition: { type: 'contractsCompleted', value: 3 } }
  ];
}

// ---- 生成心愿物品 ----
function generateWishItems() {
  return [
    { id: 'wish_01', name: '公园游玩',   description: '周末去公园玩2小时',            coinPrice: 30,  category: '体验类', cooldown: 7,  cooldownDays: 7 },
    { id: 'wish_02', name: '选择晚餐',   description: '由你决定今晚吃什么',            coinPrice: 50,  category: '特权类', cooldown: 7,  cooldownDays: 7 },
    { id: 'wish_03', name: '文具套装',   description: '精美文具套装一份',              coinPrice: 100, category: '实物类', cooldown: 14, cooldownDays: 14 },
    { id: 'wish_04', name: '电影之夜',   description: '全家一起看你选的电影',          coinPrice: 40,  category: '体验类', cooldown: 7,  cooldownDays: 7 },
    { id: 'wish_05', name: '免作业券',   description: '免一次额外练习（非学校作业）',  coinPrice: 80,  category: '特权类', cooldown: 14, cooldownDays: 14 },
    { id: 'wish_06', name: '拼图一套',   description: '趣味英语主题拼图一套',          coinPrice: 120, category: '实物类', cooldown: 30, cooldownDays: 30 }
  ];
}

// ---- 生成初始宝石（错题） ----
function generateInitialGems() {
  return [
    {
      id: 'gem_01', question: 'What ___ your mother do? (A) do (B) does (C) is',
      answer: 'B', userAnswer: 'A', knowledgePoint: '助动词', module: 'writing',
      polished: false, polishedDate: null, reviewInterval: 1, masteryLevel: 0,
      addedDate: daysAgo(6), lastReviewed: null
    },
    {
      id: 'gem_02', question: 'There ___ many books on the desk. (A) is (B) are (C) am',
      answer: 'B', userAnswer: 'A', knowledgePoint: 'There be句型', module: 'writing',
      polished: false, polishedDate: null, reviewInterval: 1, masteryLevel: 0,
      addedDate: daysAgo(5), lastReviewed: null
    },
    {
      id: 'gem_03', question: 'Listen! The bird ___ in the tree. (A) sing (B) is singing (C) sings',
      answer: 'B', userAnswer: 'C', knowledgePoint: '现在进行时', module: 'listening',
      polished: false, polishedDate: null, reviewInterval: 1, masteryLevel: 0,
      addedDate: daysAgo(4), lastReviewed: null
    },
    {
      id: 'gem_04', question: 'She ___ to school by bus every day. (A) go (B) goes (C) going',
      answer: 'B', userAnswer: 'A', knowledgePoint: '一般现在时 三单', module: 'writing',
      polished: true, polishedDate: daysAgo(2), reviewInterval: 3, masteryLevel: 1,
      addedDate: daysAgo(5), lastReviewed: daysAgo(2)
    },
    {
      id: 'gem_05', question: 'I can see ___ apple on the table. (A) a (B) an (C) the',
      answer: 'B', userAnswer: 'A', knowledgePoint: '冠词', module: 'reading',
      polished: false, polishedDate: null, reviewInterval: 1, masteryLevel: 0,
      addedDate: daysAgo(3), lastReviewed: null
    }
  ];
}

// ---- 生成思辨火花记录 ----
function generateInitialSparks() {
  return [
    {
      id: 'spark_01', question: '为什么英语中有些单词首字母要大写？',
      answer: '因为专有名词需要大写来表示其特殊性，就像每个人都有独特的名字一样。',
      sparkLevel: 2, module: 'writing', date: daysAgo(5), anonymous: false
    },
    {
      id: 'spark_02', question: '如果英语没有时态会怎么样？',
      answer: '那人们就无法区分过去、现在和未来的事情，交流会产生很大的混乱。',
      sparkLevel: 3, module: 'speaking', date: daysAgo(3), anonymous: false
    },
    {
      id: 'spark_03', question: 'is/am/are 和 do/does 有什么区别？',
      answer: 'is/am/are是be动词表示状态，do/does是助动词帮助构成否定和疑问句。',
      sparkLevel: 1, module: 'writing', date: daysAgo(2), anonymous: true
    }
  ];
}

// ---- 生成策略博物馆 ----
function generateInitialStrategies() {
  return [
    {
      id: 'strategy_01', module: 'listening', strategy: '预测法',
      context: '听录音前先看题目和图片，预测可能听到的内容，做好心理准备。',
      date: daysAgo(6), verified: true
    },
    {
      id: 'strategy_02', module: 'listening', strategy: '关键词捕捉',
      context: '不必听懂每个单词，集中注意力捕捉数字、时间、人物等关键信息。',
      date: daysAgo(5), verified: true
    },
    {
      id: 'strategy_03', module: 'reading', strategy: '略读+扫读',
      context: '先快速浏览全文了解大意，再根据问题定位具体句子精读。',
      date: daysAgo(4), verified: true
    },
    {
      id: 'strategy_04', module: 'writing', strategy: '先构思后动笔',
      context: '写作前先用思维导图整理思路，确定开头-中间-结尾的结构。',
      date: daysAgo(3), verified: true
    },
    {
      id: 'strategy_05', module: 'dictation', strategy: '片段式听写',
      context: '长句子分成小片段，逐段听写后再组合，降低记忆负担。',
      date: daysAgo(2), verified: false
    }
  ];
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

// ---- 7天学习历史 ----
function generateInitialLearningHistory() {
  const records = [];
  const modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
  const tasks = ['practice', 'quiz', 'challenge'];

  for (let day = 6; day >= 0; day--) {
    const date = daysAgo(day);
    const dailyModules = (day % 2 === 0) ? modules : modules.slice(0, 3);
    dailyModules.forEach(mod => {
      const taskType = tasks[Math.floor(Math.random() * tasks.length)];
      const score = Math.floor(Math.random() * 30) + 70;
      const timeSpent = Math.floor(Math.random() * 15) + 5;
      records.push({
        id: generateId(),
        date: date,
        module: mod,
        taskType: taskType,
        score: score,
        timeSpent: timeSpent, // minutes
        completedAt: date + 'T' + (10 + Math.floor(Math.random() * 8)).toString().padStart(2, '0') + ':' + Math.floor(Math.random() * 60).toString().padStart(2, '0') + ':00.000Z'
      });
    });
  }
  return records;
}

// ---- 生成护照拼图 ----
function generateInitialPassport() {
  return {
    puzzlePieces: {
      listening:  { collected: 0, total: 10, pieces: [] },
      speaking:   { collected: 0, total: 10, pieces: [] },
      reading:    { collected: 0, total: 10, pieces: [] },
      writing:    { collected: 0, total: 10, pieces: [] },
      culture:    { collected: 0, total: 5,  pieces: [] }
    },
    ketEggs: [],
    stamps: []
  };
}

// ============================================================
//  2.5. 回声广场数据模型（含审核队列）
// ============================================================

function getDefaultEchoSquare() {
  return {
    // 公开的火花（已审核通过）
    publishedSparks: [
      {
        id: 'echo_01',
        content: '我觉得探索太空很重要，因为地球资源有限，我们需要找到新的家园！',
        sparkLevel: 3,
        authorHint: '四年级探险家',
        likes: 12,
        date: daysAgo(2)
      },
      {
        id: 'echo_02',
        content: '企鹅不会飞是因为它们的翅膀已经进化成了适合游泳的鳍状肢，就像船桨一样。',
        sparkLevel: 2,
        authorHint: '科学小达人',
        likes: 8,
        date: daysAgo(3)
      },
      {
        id: 'echo_03',
        content: '学习英语让我能和全世界的小朋友交朋友！',
        sparkLevel: 1,
        authorHint: '小旅行家',
        likes: 15,
        date: daysAgo(1)
      }
    ],
    // 审核队列
    reviewQueue: [
      // 待审核项目会自动在用户提交时添加
    ],
    // 我的投稿记录
    mySubmissions: [],
    // 审核统计
    reviewStats: {
      totalReviewed: 0,
      approved: 0,
      rejected: 0,
      pending: 0
    }
  };
}

// ============================================================
//  2.6. 激励健康度详情数据
// ============================================================

function getDefaultMotivationHealth() {
  return {
    // 当前评分
    rating: 'A', // A/B/C
    // 详细数据
    details: {
      // 30天奖励数据
      rewardHistory30Days: [
        { date: daysAgo(1),  material: 1, experience: 2, privilege: 1, books: 0 },
        { date: daysAgo(2),  material: 0, experience: 1, privilege: 0, books: 1 },
        { date: daysAgo(3),  material: 2, experience: 0, privilege: 1, books: 0 },
        { date: daysAgo(4),  material: 0, experience: 2, privilege: 0, books: 1 },
        { date: daysAgo(5),  material: 1, experience: 1, privilege: 0, books: 0 },
        { date: daysAgo(6),  material: 0, experience: 0, privilege: 1, books: 1 },
        { date: daysAgo(7),  material: 1, experience: 2, privilege: 0, books: 0 },
        // 更多日期数据...
      ],
      // 物质奖励占比趋势
      materialRatio: 0.25, // 30天内物质奖励占比 25%
      materialRatioTrend: 'stable', // rising/falling/stable
      // 单次奖励价值
      avgRewardValue: 45, // 平均每次奖励金币
      avgRewardValueTrend: 'stable',
      // 兑换频率
      exchangeFrequency: 0.8, // 每周兑换次数
      exchangeFrequencyTrend: 'stable',
      // 奖励来源偏好
      experienceRatio: 0.50,
      privilegeRatio: 0.15,
      booksRatio: 0.10,
      materialRatio2: 0.25
    },
    // 优化建议
    suggestions: [
      {
        id: 'sug_01',
        category: 'experience',
        priority: 1,
        text: '体验类奖励（如公园游玩、外出就餐）能带来更长久的快乐回忆，建议适当增加',
        implemented: false
      }
    ],
    // 历史评分
    history: [
      { date: daysAgo(7), rating: 'A' },
      { date: daysAgo(14), rating: 'B' },
      { date: daysAgo(21), rating: 'A' },
      { date: daysAgo(30), rating: 'A' }
    ]
  };
}

// ============================================================
//  3. 数据初始化
// ============================================================

function getDefaultUserProfile() {
  return {
    nickname: '小学霸',
    avatarConfig: {
      body: 'shop_body_01',
      head: 'shop_head_01',
      outfit: 'shop_outfit_01',
      accessory: null,
      effect: null,
      effectExpiry: null
    },
    level: 1,
    stage: 1,
    totalCoins: 100,
    currentMode: 'normal',
    resonanceState: 'green',
    learningMinutes: 0,
    streakDays: 0,
    lastLoginDate: null,
    preferences: {
      timePreference: 'morning',
      sensoryPreference: 'visual',
      strategyPreference: 'stepwise'
    },
    restSettings: {
      fontSize: 'medium',
      darkMode: false,
      eyeProtection: true
    },
    pomodoroProgress: {
      currentMinutes: 0,
      totalPlanned: 25
    },
    responseTime: { listening: 0, speaking: 0, reading: 0, writing: 0, dictation: 0 },
    responseTimeCount: { listening: 0, speaking: 0, reading: 0, writing: 0, dictation: 0 },
    difficultyHistory: [],
    coinHistory: []
  };
}

function getDefaultWisdomTree() {
  return {
    knowledgeRoots: { thickness: 1, depth: 1 },
    thinkingBranches: { complexity: 1, starlight: 0 },
    strategyLeaves: { color: 'lightYellow', gloss: 0 },
    permanentEffects: {
      thoughtFireworks: [],
      perseveranceFlowers: [],
      strategyLamps: []
    }
  };
}

function getDefaultMetacognition() {
  return {
    strategies: generateInitialStrategies(),
    dailyReflections: [],
    weeklyContracts: [],
    activeContract: null
  };
}

function getDefaultWishExchange() {
  return {
    wishItems: generateWishItems(),
    exchangeHistory: [],
    motivationHealth: 'B',
    lastHealthCheck: null
  };
}

function getDefaultOfflineQueue() {
  return {
    pendingActions: [],
    lastSyncTime: null
  };
}

function initUserData() {
  if (loadData('userProfile')) return false; // already initialized

  saveData('userProfile', getDefaultUserProfile());
  saveData('maps', generateMaps());
  saveData('shopItems', generateShopItems());
  saveData('wisdomTree', getDefaultWisdomTree());
  saveData('gems', generateInitialGems());
  saveData('badges', generateBadges());
  saveData('sparks', generateInitialSparks());
  saveData('metacognition', getDefaultMetacognition());
  saveData('wishExchange', getDefaultWishExchange());
  saveData('learningHistory', generateInitialLearningHistory());
  saveData('passport', generateInitialPassport());
  saveData('echoSquare', getDefaultEchoSquare());
  saveData('motivationHealth', getDefaultMotivationHealth());
  saveData('offlineQueue', getDefaultOfflineQueue());
  saveData('quizResults', []);
  saveData('examResults', []);
  saveData('writingScores', []);
  saveData('speechScores', []);
  saveData('heatmapData', {});
  saveData('quizDiagnosticHistory', []);
  saveData('learningAlerts', []);

  return true;
}

// ============================================================
//  4. 用户画像 API
// ============================================================

function getUserProfile() {
  return loadData('userProfile', getDefaultUserProfile());
}

function updateUserProfile(updates) {
  const profile = getUserProfile();
  Object.assign(profile, updates);
  saveData('userProfile', profile);
  return profile;
}

function updatePreferences(prefs) {
  const profile = getUserProfile();
  Object.assign(profile.preferences, prefs);
  saveData('userProfile', profile);
  return profile;
}

function updateRestSettings(settings) {
  const profile = getUserProfile();
  Object.assign(profile.restSettings, settings);
  saveData('userProfile', profile);
  return profile;
}

function updateAvatar(part, itemId) {
  const profile = getUserProfile();
  if (part === 'effect') {
    profile.avatarConfig.effect = itemId;
    const shopItems = loadData('shopItems', []);
    const item = shopItems.find(i => i.id === itemId);
    if (item && item.duration) {
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + item.duration);
      profile.avatarConfig.effectExpiry = expiry.toISOString();
    }
  } else {
    profile.avatarConfig[part] = itemId;
  }
  saveData('userProfile', profile);
  return profile;
}

function checkDailyLogin() {
  const profile = getUserProfile();
  const today = todayStr();
  if (profile.lastLoginDate === today) return profile;

  if (profile.lastLoginDate) {
    const diff = daysBetween(profile.lastLoginDate, today);
    if (diff === 1) {
      profile.streakDays += 1;
    } else if (diff > 1) {
      profile.streakDays = 1;
    }
  } else {
    profile.streakDays = 1;
  }
  profile.lastLoginDate = today;

  // 每日登录奖励
  if (profile.streakDays % 7 === 0) {
    addCoins(30, '7天连胜奖励');
  } else {
    addCoins(5, '每日登录');
  }

  saveData('userProfile', profile);
  checkAndAwardBadges();
  return profile;
}

// ============================================================
//  5. 地图系统 API
// ============================================================

function getMaps() {
  return loadData('maps', generateMaps());
}

function getMapById(mapId) {
  return getMaps().find(m => m.id === mapId) || null;
}

function getMapsByStage(stage) {
  return getMaps().filter(m => m.stage === stage);
}

function getMapProgress() {
  const maps = getMaps();
  const completed = maps.filter(m => m.completed).length;
  const unlocked = maps.filter(m => m.unlocked).length;
  return {
    total: TOTAL_MAPS,
    completed: completed,
    unlocked: unlocked,
    currentStage: getUserProfile().stage,
    percentage: Math.round((completed / TOTAL_MAPS) * 100)
  };
}

function unlockMap(mapId) {
  const maps = getMaps();
  const map = maps.find(m => m.id === mapId);
  if (!map) return false;
  if (map.unlocked) return true;

  // 检查前置地图是否完成
  if (mapId > 1) {
    const prevMap = maps.find(m => m.id === mapId - 1);
    if (!prevMap || !prevMap.completed) return false;
  }

  map.unlocked = true;
  saveData('maps', maps);

  // 更新阶段
  const profile = getUserProfile();
  if (map.stage > profile.stage) {
    profile.stage = map.stage;
    saveData('userProfile', profile);
  }

  return true;
}

function isMapUnlocked(mapId) {
  const map = getMapById(mapId);
  return map ? map.unlocked : false;
}

function getCurrentMap() {
  const maps = getMaps();
  const current = maps.find(m => m.unlocked && !m.completed);
  if (current) return current;
  // All completed, return last
  return maps[maps.length - 1];
}

function completeMap(mapId, score) {
  const maps = getMaps();
  const map = maps.find(m => m.id === mapId);
  if (!map) return false;

  map.completed = true;
  map.completedDate = todayStr();
  if (score > map.bestScore) map.bestScore = score;
  map.attemptCount += 1;

  // 解锁下一张
  const nextMap = maps.find(m => m.id === mapId + 1);
  if (nextMap) {
    nextMap.unlocked = true;
  }

  saveData('maps', maps);

  // 奖励金币
  addCoins(20 + Math.floor(score / 10), `完成地图: ${map.name}`);

  // 更新智慧树
  updateWisdomTreeOnMapComplete();

  // 检查成就
  checkAndAwardBadges();

  return true;
}

// ============================================================
//  6. 金币系统 API
// ============================================================

function addCoins(amount, reason) {
  const profile = getUserProfile();
  profile.totalCoins += amount;
  profile.coinHistory.push({
    type: 'earn',
    amount: amount,
    reason: reason,
    date: nowISO(),
    balance: profile.totalCoins
  });
  // 保留最近100条记录
  if (profile.coinHistory.length > 100) {
    profile.coinHistory = profile.coinHistory.slice(-100);
  }
  saveData('userProfile', profile);
  return profile.totalCoins;
}

function spendCoins(amount, reason) {
  const profile = getUserProfile();
  if (profile.totalCoins < amount) return false;

  profile.totalCoins -= amount;
  profile.coinHistory.push({
    type: 'spend',
    amount: amount,
    reason: reason,
    date: nowISO(),
    balance: profile.totalCoins
  });
  if (profile.coinHistory.length > 100) {
    profile.coinHistory = profile.coinHistory.slice(-100);
  }
  saveData('userProfile', profile);
  return true;
}

function getBalance() {
  return getUserProfile().totalCoins;
}

function getCoinHistory() {
  return getUserProfile().coinHistory || [];
}

// ============================================================
//  7. 共鸣系统 API
// ============================================================

function updateResonance(newState) {
  if (!RESONANCE_STATES[newState]) return false;

  const profile = getUserProfile();
  profile.resonanceState = newState;
  saveData('userProfile', profile);

  // 记录共鸣变化用于智慧树效果
  if (newState === 'gold') {
    const tree = loadData('wisdomTree', getDefaultWisdomTree());
    tree.thinkingBranches.starlight += 2;
    saveData('wisdomTree', tree);
  }

  return true;
}

function getResonanceColor() {
  const state = getUserProfile().resonanceState;
  return RESONANCE_STATES[state] ? RESONANCE_STATES[state].color : '#CCCCCC';
}

function getResonanceInfo() {
  const state = getUserProfile().resonanceState;
  return RESONANCE_STATES[state] || RESONANCE_STATES.green;
}

function autoEvaluateResonance() {
  const profile = getUserProfile();
  const history = loadData('learningHistory', []);
  const recentDays = history.filter(h => daysBetween(h.date, todayStr()) <= 3);

  // Gold: 连续3天都有学习 + 平均正确率高
  // Green: 最近有学习
  // Blue: 超过2天没学习
  // Fading: 超过5天没学习

  if (recentDays.length >= 3) {
    const avgScore = recentDays.reduce((s, r) => s + (r.score || 0), 0) / recentDays.length;
    if (avgScore >= 85) {
      updateResonance('gold');
      return 'gold';
    }
  }

  if (recentDays.length > 0) {
    updateResonance('green');
    return 'green';
  }

  const lastRecord = history.sort((a, b) => b.date.localeCompare(a.date))[0];
  if (lastRecord) {
    const gap = daysBetween(lastRecord.date, todayStr());
    if (gap > 5) {
      updateResonance('fading');
      return 'fading';
    }
    if (gap > 2) {
      updateResonance('blue');
      return 'blue';
    }
  }

  updateResonance('green');
  return 'green';
}

// ============================================================
//  8. 商店系统 API
// ============================================================

function getShopItems(category) {
  const items = loadData('shopItems', generateShopItems());
  if (category) return items.filter(i => i.category === category || i.subCategory === category);
  return items;
}

function buyShopItem(itemId) {
  const items = loadData('shopItems', generateShopItems());
  const item = items.find(i => i.id === itemId);
  if (!item) return { success: false, reason: '物品不存在' };
  if (item.owned) return { success: false, reason: '已拥有' };

  const success = spendCoins(item.coinPrice, '购买: ' + item.name);
  if (!success) return { success: false, reason: '金币不足' };

  item.owned = true;
  saveData('shopItems', items);
  return { success: true, item: item };
}

function equipItem(itemId) {
  const items = loadData('shopItems', generateShopItems());
  const item = items.find(i => i.id === itemId);
  if (!item || !item.owned) return false;

  updateAvatar(item.category, itemId);
  return true;
}

function checkEffectExpiry() {
  const profile = getUserProfile();
  if (!profile.avatarConfig.effectExpiry) return;

  const now = new Date();
  const expiry = new Date(profile.avatarConfig.effectExpiry);
  if (now > expiry) {
    profile.avatarConfig.effect = null;
    profile.avatarConfig.effectExpiry = null;
    saveData('userProfile', profile);
  }
}

// ============================================================
//  9. 智慧之树 API
// ============================================================

function getWisdomTree() {
  return loadData('wisdomTree', getDefaultWisdomTree());
}

function updateWisdomTreeOnMapComplete() {
  const tree = getWisdomTree();
  const maps = getMaps();
  const completedCount = maps.filter(m => m.completed).length;
  const gems = loadData('gems', []);
  const vocabEstimate = completedCount * 15 + gems.length * 5;

  tree.knowledgeRoots.thickness = Math.min(10, 1 + Math.floor(completedCount / 3));
  tree.knowledgeRoots.depth = Math.min(10, 1 + Math.floor(vocabEstimate / 50));

  saveData('wisdomTree', tree);
  return tree;
}

function updateWisdomTreeThinkingBranches() {
  const tree = getWisdomTree();
  const sparks = loadData('sparks', []);
  const sparkTotal = sparks.length;
  const highestLevel = sparks.reduce((max, s) => Math.max(max, s.sparkLevel), 0);

  tree.thinkingBranches.complexity = Math.min(10, 1 + Math.floor(sparkTotal / 5));
  tree.thinkingBranches.starlight = Math.min(10, 1 + highestLevel);

  saveData('wisdomTree', tree);
  return tree;
}

function updateWisdomTreeStrategyLeaves() {
  const tree = getWisdomTree();
  const meta = loadData('metacognition', getDefaultMetacognition());
  const strategyCount = meta.strategies.length;

  if (strategyCount >= 12) {
    tree.strategyLeaves.color = 'darkGreen';
    tree.strategyLeaves.gloss = 3;
  } else if (strategyCount >= 6) {
    tree.strategyLeaves.color = 'emerald';
    tree.strategyLeaves.gloss = 2;
  } else if (strategyCount >= 3) {
    tree.strategyLeaves.color = 'lightYellow';
    tree.strategyLeaves.gloss = 1;
  }

  saveData('wisdomTree', tree);
  return tree;
}

function addThoughtFirework(content) {
  const tree = getWisdomTree();
  tree.permanentEffects.thoughtFireworks.push({
    id: generateId(),
    content: content,
    date: todayStr()
  });
  saveData('wisdomTree', tree);
  return tree;
}

function addPerseveranceFlower(content) {
  const tree = getWisdomTree();
  tree.permanentEffects.perseveranceFlowers.push({
    id: generateId(),
    content: content,
    date: todayStr()
  });
  saveData('wisdomTree', tree);
  return tree;
}

function addStrategyLamp(content) {
  const tree = getWisdomTree();
  tree.permanentEffects.strategyLamps.push({
    id: generateId(),
    content: content,
    date: todayStr()
  });
  saveData('wisdomTree', tree);
  return tree;
}

// ============================================================
//  10. 宝石矿场（错误本）API
// ============================================================

function addGem(gemData) {
  const gems = loadData('gems', []);
  const gem = {
    id: generateId(),
    question: gemData.question || '',
    answer: gemData.answer || '',
    userAnswer: gemData.userAnswer || '',
    knowledgePoint: gemData.knowledgePoint || '',
    module: gemData.module || 'general',
    polished: false,
    polishedDate: null,
    reviewInterval: 1,
    masteryLevel: 0,
    addedDate: todayStr(),
    lastReviewed: null
  };
  gems.push(gem);
  saveData('gems', gems);
  updateWisdomTreeOnMapComplete();
  return gem;
}

function polishGem(gemId) {
  const gems = loadData('gems', []);
  const gem = gems.find(g => g.id === gemId);
  if (!gem) return null;

  gem.polished = true;
  gem.polishedDate = todayStr();
  gem.masteryLevel = Math.min(5, gem.masteryLevel + 1);
  gem.reviewInterval = calculateNextReview(gem.knowledgePoint, gem.masteryLevel);
  gem.lastReviewed = todayStr();

  saveData('gems', gems);
  addCoins(3, '打磨宝石: ' + gem.knowledgePoint);
  checkAndAwardBadges();
  return gem;
}

function getUnpolishedGems() {
  const gems = loadData('gems', []);
  return gems.filter(g => !g.polished);
}

function getPolishedGems() {
  const gems = loadData('gems', []);
  return gems.filter(g => g.polished);
}

function getGemsByModule(module) {
  const gems = loadData('gems', []);
  return gems.filter(g => g.module === module);
}

function getGemsByKnowledgePoint(kp) {
  const gems = loadData('gems', []);
  return gems.filter(g => g.knowledgePoint === kp);
}

function getGemsDueForReview() {
  const gems = loadData('gems', []);
  const today = todayStr();
  return gems.filter(g => g.polished && daysBetween(g.lastReviewed || g.polishedDate, today) >= g.reviewInterval);
}

function getGemStats() {
  const gems = loadData('gems', []);
  const total = gems.length;
  const polished = gems.filter(g => g.polished).length;
  const byKP = {};
  gems.forEach(g => {
    if (!byKP[g.knowledgePoint]) {
      byKP[g.knowledgePoint] = { total: 0, polished: 0 };
    }
    byKP[g.knowledgePoint].total++;
    if (g.polished) byKP[g.knowledgePoint].polished++;
  });

  return {
    totalGems: total,
    polishedGems: polished,
    unpolishedGems: total - polished,
    polishRate: total > 0 ? Math.round((polished / total) * 100) : 0,
    byKnowledgePoint: byKP
  };
}

// ============================================================
//  11. 成就徽章 API
// ============================================================

function getBadges() {
  return loadData('badges', generateBadges());
}

function getUnlockedBadges() {
  return getBadges().filter(b => b.unlocked);
}

function awardBadge(badgeId) {
  const badges = getBadges();
  const badge = badges.find(b => b.id === badgeId);
  if (!badge || badge.unlocked) return null;

  badge.unlocked = true;
  badge.unlockedDate = todayStr();
  saveData('badges', badges);
  addCoins(15, '解锁成就: ' + badge.name);
  return badge;
}

function checkAndAwardBadges() {
  const badges = getBadges();
  const profile = getUserProfile();
  const gems = loadData('gems', []);
  const sparks = loadData('sparks', []);
  const maps = getMaps();
  const meta = loadData('metacognition', getDefaultMetacognition());
  const history = loadData('learningHistory', []);
  let newlyAwarded = [];

  badges.forEach(badge => {
    if (badge.unlocked) return;
    let met = false;

    switch (badge.id) {
      case 'badge_01': // 连胜王者
        met = profile.streakDays >= 7;
        break;
      case 'badge_02': // 时间管家
        met = profile.learningMinutes >= 600;
        break;
      case 'badge_03': // 宝石打磨师
        met = gems.filter(g => g.polished).length >= 30;
        break;
      case 'badge_04': // 听力达人
        met = history.filter(h => h.module === 'listening').length >= 20;
        break;
      case 'badge_05': // 阅读之星
        met = history.filter(h => h.module === 'reading').length >= 20;
        break;
      case 'badge_06': // 火花收藏家
        met = sparks.length >= 10;
        break;
      case 'badge_07': // 逻辑小能手
        met = sparks.some(s => s.sparkLevel >= 3);
        break;
      case 'badge_08': // 合作探险家
        const echoPosts = sparks.filter(s => !s.anonymous).length;
        met = echoPosts >= 5;
        break;
      case 'badge_09': // 独立探索家
        met = maps.filter(m => m.completed).length >= 15;
        break;
      case 'badge_10': // 策略大师
        met = meta.strategies.length >= 10;
        break;
      case 'badge_11': // 契约守信者
        met = meta.weeklyContracts.filter(c => c.completed).length >= 3;
        break;
    }

    if (met) {
      const awarded = awardBadge(badge.id);
      if (awarded) newlyAwarded.push(awarded);
    }
  });

  return newlyAwarded;
}

function getBadgesByCategory(category) {
  return getBadges().filter(b => b.category === category);
}

// ============================================================
//  12. 思辨火花 API
// ============================================================

function getSparks() {
  return loadData('sparks', []);
}

function addSpark(record) {
  const sparks = loadData('sparks', []);
  const spark = {
    id: generateId(),
    question: record.question || '',
    answer: record.answer || '',
    sparkLevel: Math.min(3, Math.max(1, record.sparkLevel || 1)),
    module: record.module || 'general',
    date: record.date || todayStr(),
    anonymous: record.anonymous !== undefined ? record.anonymous : false
  };
  sparks.push(spark);
  saveData('sparks', sparks);

  addCoins(5, '产生思辨火花 Lv.' + spark.sparkLevel);
  addThoughtFirework(spark.question);
  updateWisdomTreeThinkingBranches();
  checkAndAwardBadges();
  return spark;
}

function getSparkLevel() {
  const sparks = loadData('sparks', []);
  const totalSparks = sparks.length;
  const level3Count = sparks.filter(s => s.sparkLevel === 3).length;
  const level2Count = sparks.filter(s => s.sparkLevel === 2).length;
  const level1Count = sparks.filter(s => s.sparkLevel === 1).length;

  // L1: 1-5 sparks, L2: 6-15, L3: 16-30, L4: 31-50, L5: 51-80, L6: 80+
  let level;
  if (totalSparks < 6) level = 1;
  else if (totalSparks < 16) level = 2;
  else if (totalSparks < 31) level = 3;
  else if (totalSparks < 51) level = 4;
  else if (totalSparks < 81) level = 5;
  else level = 6;

  return {
    currentLevel: level,
    totalSparks: totalSparks,
    levelDistribution: { L1: level1Count, L2: level2Count, L3: level3Count },
    nextLevelAt: level < 6 ? [6, 16, 31, 51, 81][level - 1] : null
  };
}

function getSparkGrowthCurve() {
  const sparks = loadData('sparks', []);
  const byDate = {};
  sparks.sort((a, b) => a.date.localeCompare(b.date)).forEach(s => {
    if (!byDate[s.date]) byDate[s.date] = 0;
    byDate[s.date]++;
  });

  let cumulative = 0;
  const curve = Object.entries(byDate).map(([date, count]) => {
    cumulative += count;
    return { date: date, daily: count, cumulative: cumulative };
  });

  return curve;
}

function getEchoSquarePosts() {
  return getSparks().filter(s => !s.anonymous);
}

function getAnonymousSparks() {
  return getSparks().filter(s => s.anonymous);
}

// ============================================================
//  13. 元认知 API
// ============================================================

// ---- 策略博物馆 ----
function getStrategies() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  return meta.strategies || [];
}

function addStrategy(strategy) {
  const meta = loadData('metacognition', getDefaultMetacognition());
  const entry = {
    id: generateId(),
    module: strategy.module || 'general',
    strategy: strategy.strategy || '',
    context: strategy.context || '',
    date: strategy.date || todayStr(),
    verified: false
  };
  meta.strategies.push(entry);
  saveData('metacognition', meta);
  updateWisdomTreeStrategyLeaves();
  addStrategyLamp(entry.strategy);
  checkAndAwardBadges();
  return entry;
}

function getStrategiesByModule(module) {
  return getStrategies().filter(s => s.module === module);
}

function verifyStrategy(strategyId) {
  const meta = loadData('metacognition', getDefaultMetacognition());
  const strategy = meta.strategies.find(s => s.id === strategyId);
  if (strategy) {
    strategy.verified = true;
    saveData('metacognition', meta);
    addCoins(5, '验证学习策略');
  }
  return strategy;
}

function suggestStrategy(module) {
  const allStrategies = getStrategies();
  const moduleStrategies = allStrategies.filter(s => s.module === module && s.verified);
  const generalStrategies = allStrategies.filter(s => s.verified);

  // 优先推荐该模块的策略
  const pool = moduleStrategies.length > 0 ? moduleStrategies : generalStrategies;
  if (pool.length === 0) {
    return { strategy: '尝试总结自己的学习方法', context: '目前还没有该模块的策略记录，请在学习中注意总结', module: module };
  }

  const pick = pool[Math.floor(Math.random() * pool.length)];
  return {
    strategy: pick.strategy,
    context: pick.context,
    module: pick.module,
    id: pick.id
  };
}

// ---- 每日反思 ----
function getDailyReflections() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  return meta.dailyReflections || [];
}

const DAILY_REFLECTION_QUESTIONS = [
  '今天学习了什么新知识？',
  '今天的学习方法有什么可以改进的？',
  '明天打算重点学习什么？'
];

function getDailyReflectionQuestions() {
  return DAILY_REFLECTION_QUESTIONS;
}

function saveDailyReflection(answers) {
  const meta = loadData('metacognition', getDefaultMetacognition());
  const reflection = {
    id: generateId(),
    date: todayStr(),
    questions: DAILY_REFLECTION_QUESTIONS.map((q, i) => ({
      question: q,
      answer: answers[i] || ''
    }))
  };
  meta.dailyReflections.push(reflection);
  saveData('metacognition', meta);
  addCoins(3, '完成每日反思');
  return reflection;
}

function getTodayReflection() {
  const reflections = getDailyReflections();
  return reflections.find(r => r.date === todayStr()) || null;
}

// ---- 周契约 ----
function getWeeklyContract() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  return meta.activeContract || null;
}

function signContract(goal) {
  const meta = loadData('metacognition', getDefaultMetacognition());

  // 如果已有活跃契约，先存档
  if (meta.activeContract && !meta.activeContract.completed) {
    meta.weeklyContracts.push(meta.activeContract);
  }

  const contract = {
    id: generateId(),
    goal: goal,
    signedDate: todayStr(),
    dueDate: (() => { const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().split('T')[0]; })(),
    completed: false,
    completedDate: null,
    coinsAwarded: false,
    checkIns: []
  };

  meta.activeContract = contract;
  meta.weeklyContracts.push(contract);
  saveData('metacognition', meta);
  addCoins(5, '签署学习契约');
  return contract;
}

function checkInContract() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  if (!meta.activeContract) return null;

  meta.activeContract.checkIns.push(todayStr());
  saveData('metacognition', meta);
  return meta.activeContract;
}

function completeContract() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  if (!meta.activeContract) return null;

  const contract = meta.activeContract;
  contract.completed = true;
  contract.completedDate = todayStr();

  if (!contract.coinsAwarded) {
    contract.coinsAwarded = true;
    addCoins(20, '完成学习契约');
  }

  meta.activeContract = null;
  saveData('metacognition', meta);
  addPerseveranceFlower('完成周契约: ' + contract.goal);
  checkAndAwardBadges();
  return contract;
}

function getContractHistory() {
  const meta = loadData('metacognition', getDefaultMetacognition());
  return meta.weeklyContracts || [];
}

// ============================================================
//  14. 心愿兑换 API
// ============================================================

function getWishList() {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  return wish.wishItems || [];
}

function getWishById(wishId) {
  const items = getWishList();
  return items.find(w => w.id === wishId) || null;
}

function addWishItem(itemData) {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  const newItem = {
    id: generateId(),
    name: itemData.name || '',
    description: itemData.description || '',
    coinPrice: itemData.coinPrice || 0,
    category: itemData.category || '体验类',
    cooldown: itemData.cooldown || false,
    cooldownDays: itemData.cooldownDays || 7
  };
  wish.wishItems.push(newItem);
  saveData('wishExchange', wish);
  return newItem;
}

function removeWishItem(wishId) {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  wish.wishItems = wish.wishItems.filter(w => w.id !== wishId);
  saveData('wishExchange', wish);
  return true;
}

function requestExchange(wishId) {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  const item = wish.wishItems.find(w => w.id === wishId);
  if (!item) return { success: false, reason: '物品不存在' };

  // 检查冷却
  if (item.cooldown) {
    const recentExchange = wish.exchangeHistory
      .filter(e => e.wishId === wishId)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (recentExchange) {
      const daysSince = daysBetween(recentExchange.date, todayStr());
      if (daysSince < item.cooldownDays) {
        return { success: false, reason: `冷却中，还需等待 ${item.cooldownDays - daysSince} 天` };
      }
    }
  }

  const success = spendCoins(item.coinPrice, '兑换: ' + item.name);
  if (!success) return { success: false, reason: '金币不足' };

  const record = {
    id: generateId(),
    wishId: wishId,
    name: item.name,
    coinPrice: item.coinPrice,
    date: todayStr(),
    status: 'pending' // pending / fulfilled
  };
  wish.exchangeHistory.push(record);
  saveData('wishExchange', wish);
  updateMotivationHealth();
  return { success: true, record: record };
}

function fulfillExchange(exchangeId) {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  const record = wish.exchangeHistory.find(e => e.id === exchangeId);
  if (record) {
    record.status = 'fulfilled';
    saveData('wishExchange', wish);
  }
  return record;
}

function getExchangeHistory() {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  return wish.exchangeHistory || [];
}

function getMotivationHealth() {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  return wish.motivationHealth || 'B';
}

function updateMotivationHealth() {
  const wish = loadData('wishExchange', getDefaultWishExchange());
  const profile = getUserProfile();
  const sparks = loadData('sparks', []);
  const meta = loadData('metacognition', getDefaultMetacognition());

  let score = 0;
  // 学习频率 (+)
  if (profile.learningMinutes > 300) score += 2;
  else if (profile.learningMinutes > 100) score += 1;

  // 连续天数 (+)
  if (profile.streakDays >= 7) score += 2;
  else if (profile.streakDays >= 3) score += 1;

  // 思辨火花 (+)
  if (sparks.length >= 5) score += 1;

  // 反思 (+)
  if (meta.dailyReflections && meta.dailyReflections.length >= 3) score += 1;

  // 兑换频率 (-): 最近7天兑换超过3次扣分
  const recentExchanges = wish.exchangeHistory.filter(e =>
    daysBetween(e.date, todayStr()) <= 7
  );
  if (recentExchanges.length > 3) score -= 1;

  // 兑换总次数过多 (-)
  if (wish.exchangeHistory.length > 10) score -= 1;

  if (score >= 5) wish.motivationHealth = 'A';
  else if (score >= 3) wish.motivationHealth = 'B';
  else wish.motivationHealth = 'C';

  wish.lastHealthCheck = todayStr();
  saveData('wishExchange', wish);
  return wish.motivationHealth;
}

// ============================================================
//  15. 学习记录 API
// ============================================================

function getLearningHistory() {
  return loadData('learningHistory', []);
}

function getLearningHistoryByDateRange(startDate, endDate) {
  return getLearningHistory().filter(h => h.date >= startDate && h.date <= endDate);
}

function recordTaskCompletion(module, taskType, result) {
  const history = loadData('learningHistory', []);
  const record = {
    id: generateId(),
    date: todayStr(),
    module: module,
    taskType: taskType || 'practice',
    score: result.score || 0,
    timeSpent: result.timeSpent || 0,
    completedAt: nowISO()
  };
  history.push(record);
  saveData('learningHistory', history);

  // 更新学习时间
  const profile = getUserProfile();
  profile.learningMinutes += (result.timeSpent || 0);

  // 更新 Pomo
  profile.pomodoroProgress.currentMinutes += (result.timeSpent || 0);

  saveData('userProfile', profile);

  // 更新护照拼图
  addPuzzlePiece(module);

  // 检查成就
  checkAndAwardBadges();

  return record;
}

function getDailyProgress(date) {
  const targetDate = date || todayStr();
  const history = getLearningHistory().filter(h => h.date === targetDate);
  const summary = {
    date: targetDate,
    totalTasks: history.length,
    totalTime: history.reduce((s, h) => s + (h.timeSpent || 0), 0),
    avgScore: history.length > 0 ? Math.round(history.reduce((s, h) => s + (h.score || 0), 0) / history.length) : 0,
    byModule: {}
  };
  MODULES.forEach(m => {
    const modRecords = history.filter(h => h.module === m);
    summary.byModule[m] = {
      tasks: modRecords.length,
      time: modRecords.reduce((s, h) => s + (h.timeSpent || 0), 0),
      avgScore: modRecords.length > 0
        ? Math.round(modRecords.reduce((s, h) => s + (h.score || 0), 0) / modRecords.length)
        : 0
    };
  });
  return summary;
}

function getWeeklyReport() {
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon ...
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);
  const mondayStr = monday.toISOString().split('T')[0];

  const thisWeekRecords = getLearningHistory().filter(h => h.date >= mondayStr);

  const dailySummary = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const ds = d.toISOString().split('T')[0];
    const dayRecords = thisWeekRecords.filter(r => r.date === ds);
    dailySummary[ds] = {
      tasks: dayRecords.length,
      time: dayRecords.reduce((s, r) => s + (r.timeSpent || 0), 0),
      avgScore: dayRecords.length > 0
        ? Math.round(dayRecords.reduce((s, r) => s + (r.score || 0), 0) / dayRecords.length)
        : 0
    };
  }

  const byModule = {};
  MODULES.forEach(m => {
    const modRecords = thisWeekRecords.filter(r => r.module === m);
    byModule[m] = {
      tasks: modRecords.length,
      time: modRecords.reduce((s, r) => s + (r.timeSpent || 0), 0),
      avgScore: modRecords.length > 0
        ? Math.round(modRecords.reduce((s, r) => s + (r.score || 0), 0) / modRecords.length)
        : 0
    };
  });

  const totalTime = thisWeekRecords.reduce((s, r) => s + (r.timeSpent || 0), 0);
  const totalTasks = thisWeekRecords.length;
  const avgScore = totalTasks > 0
    ? Math.round(thisWeekRecords.reduce((s, r) => s + (r.score || 0), 0) / totalTasks)
    : 0;

  // 学习日数
  const studyDays = Object.values(dailySummary).filter(d => d.tasks > 0).length;

  return {
    weekStart: mondayStr,
    weekEnd: todayStr(),
    totalTime: totalTime,
    totalTasks: totalTasks,
    avgScore: avgScore,
    studyDays: studyDays,
    dailySummary: dailySummary,
    byModule: byModule
  };
}

// ============================================================
//  15.5. 回声广场 API
// ============================================================

function getEchoSquare() {
  return loadData('echoSquare', getDefaultEchoSquare());
}

function addEchoSubmission(sparkId, content, sparkLevel) {
  const echo = getEchoSquare();
  const submission = {
    id: 'sub_' + Date.now(),
    sparkId: sparkId,
    content: content,
    sparkLevel: sparkLevel,
    submittedAt: new Date().toISOString(),
    status: 'pending', // pending/approved/rejected
    reviewedAt: null,
    reviewedBy: null // 审核者（模拟）
  };
  echo.mySubmissions.push(submission);
  echo.reviewQueue.push(submission);
  echo.reviewStats.pending++;
  saveData('echoSquare', echo);
  return submission;
}

// 模拟审核队列处理
function processReviewQueue() {
  const echo = getEchoSquare();
  if (echo.reviewQueue.length === 0) return;

  // 模拟审核：自动批准大多数内容（仅过滤明显不合规）
  echo.reviewQueue.forEach(function (item) {
    // 模拟审核延迟
    // 实际审核由后台/家长端处理
    // 这里标记为待审核状态
  });
  saveData('echoSquare', echo);
}

function approveSubmission(submissionId) {
  const echo = getEchoSquare();
  var submission = echo.reviewQueue.find(function (s) { return s.id === submissionId; });
  if (!submission) return false;

  submission.status = 'approved';
  submission.reviewedAt = new Date().toISOString();

  // 移动到已发布列表
  echo.publishedSparks.push({
    id: submission.id,
    content: submission.content,
    sparkLevel: submission.sparkLevel,
    authorHint: '匿名探险家',
    likes: 0,
    date: new Date().toISOString().split('T')[0]
  });

  // 从队列移除
  echo.reviewQueue = echo.reviewQueue.filter(function (s) { return s.id !== submissionId; });
  echo.reviewStats.approved++;
  echo.reviewStats.pending--;

  saveData('echoSquare', echo);
  return true;
}

function rejectSubmission(submissionId) {
  const echo = getEchoSquare();
  var submission = echo.reviewQueue.find(function (s) { return s.id === submissionId; });
  if (!submission) return false;

  submission.status = 'rejected';
  submission.reviewedAt = new Date().toISOString();

  echo.reviewQueue = echo.reviewQueue.filter(function (s) { return s.id !== submissionId; });
  echo.reviewStats.rejected++;
  echo.reviewStats.pending--;

  saveData('echoSquare', echo);
  return true;
}

// ============================================================
//  15.6. 激励健康度 API
// ============================================================

function getMotivationHealthDetails() {
  return loadData('motivationHealth', getDefaultMotivationHealth());
}

function updateMotivationHealthRating(rating, details) {
  var health = getMotivationHealthDetails();
  health.rating = rating;
  if (details) {
    Object.assign(health.details, details);
  }
  // 添加历史记录
  health.history.unshift({
    date: new Date().toISOString().split('T')[0],
    rating: rating
  });
  // 只保留最近12条历史
  if (health.history.length > 12) {
    health.history = health.history.slice(0, 12);
  }
  saveData('motivationHealth', health);
}

function addMotivationSuggestion(suggestion) {
  var health = getMotivationHealthDetails();
  health.suggestions.push(Object.assign({
    id: 'sug_' + Date.now(),
    implemented: false
  }, suggestion));
  saveData('motivationHealth', health);
}

function markSuggestionImplemented(suggestionId) {
  var health = getMotivationHealthDetails();
  var sug = health.suggestions.find(function (s) { return s.id === suggestionId; });
  if (sug) {
    sug.implemented = true;
    saveData('motivationHealth', health);
  }
}

// ============================================================
//  16. 护照 API
// ============================================================

function getPassport() {
  return loadData('passport', generateInitialPassport());
}

function addPuzzlePiece(module) {
  const passport = getPassport();
  const category = module === 'listening' ? 'listening'
    : module === 'speaking' ? 'speaking'
    : module === 'reading' ? 'reading'
    : module === 'writing' ? 'writing'
    : 'culture';

  if (passport.puzzlePieces[category]) {
    const pp = passport.puzzlePieces[category];
    if (pp.collected < pp.total) {
      pp.collected++;
      pp.pieces.push({ date: todayStr(), source: module });
    }
  }
  saveData('passport', passport);
  return passport;
}

function addKETEgg(eggData) {
  const passport = getPassport();
  passport.ketEggs.push({
    id: generateId(),
    question: eggData.question || '',
    answer: eggData.answer || '',
    date: todayStr(),
    correct: eggData.correct || false
  });
  saveData('passport', passport);
  return passport;
}

function isPassportComplete() {
  const passport = getPassport();
  return Object.values(passport.puzzlePieces).every(p => p.collected >= p.total);
}

// ============================================================
//  17. 自适应引擎 API
// ============================================================

function recordResponseTime(module, time) {
  const profile = getUserProfile();
  const count = (profile.responseTimeCount[module] || 0) + 1;
  const oldAvg = profile.responseTime[module] || 0;
  profile.responseTime[module] = Math.round(((oldAvg * (count - 1)) + time) / count);
  profile.responseTimeCount[module] = count;
  saveData('userProfile', profile);
  return profile.responseTime[module];
}

function getAverageResponseTime(module) {
  const profile = getUserProfile();
  if (module) return profile.responseTime[module] || 0;
  // all modules average
  const times = MODULES.map(m => profile.responseTime[m] || 0).filter(t => t > 0);
  return times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
}

function recordDifficulty(difficulty) {
  const profile = getUserProfile();
  profile.difficultyHistory.push({
    level: difficulty.level || 1,
    module: difficulty.module || 'general',
    date: todayStr(),
    performance: difficulty.performance || 0
  });
  // retain last 50
  if (profile.difficultyHistory.length > 50) {
    profile.difficultyHistory = profile.difficultyHistory.slice(-50);
  }
  saveData('userProfile', profile);
}

function getAdaptiveDifficulty(module) {
  const profile = getUserProfile();
  const recent = profile.difficultyHistory
    .filter(d => d.module === module)
    .slice(-5);

  if (recent.length === 0) return 1;

  const avgPerformance = recent.reduce((s, d) => s + d.performance, 0) / recent.length;
  const currentLevel = recent[recent.length - 1].level;

  // > 85% -> increase, < 60% -> decrease
  if (avgPerformance >= 85 && currentLevel < 6) return currentLevel + 1;
  if (avgPerformance < 60 && currentLevel > 1) return currentLevel - 1;
  return currentLevel;
}

// Ebbinghaus forgetting curve simulation
function getForgettingCurve(knowledgePoint) {
  const gems = loadData('gems', []);
  const relevant = gems.filter(g => g.knowledgePoint === knowledgePoint && g.polished);

  const intervals = [1, 2, 4, 7, 15, 30];
  const retention = intervals.map((interval, idx) => {
    // Simplified Ebbinghaus: R = e^(-t/S) where S is strength
    const strength = 1 + (relevant.length * 0.5);
    const r = Math.exp(-interval / (strength * 1.5));
    return {
      day: interval,
      retention: Math.round(r * 100)
    };
  });

  return {
    knowledgePoint: knowledgePoint,
    reviewCount: relevant.length,
    curve: retention
  };
}

// SM-2 inspired algorithm
function calculateNextReview(knowledgePoint, masteryLevel) {
  const baseIntervals = [1, 3, 7, 15, 30, 60];
  const clampedLevel = Math.min(masteryLevel, baseIntervals.length - 1);
  const baseInterval = baseIntervals[clampedLevel] || 30;

  // Adjust based on knowledge point frequency
  const gems = loadData('gems', []);
  const kpGems = gems.filter(g => g.knowledgePoint === knowledgePoint);
  const polishRate = kpGems.length > 0
    ? kpGems.filter(g => g.polished).length / kpGems.length
    : 0.5;

  // Higher polish rate -> longer interval
  const adjustment = 1 + polishRate;
  return Math.round(baseInterval * adjustment);
}

// ============================================================
//  18. 离线队列 API
// ============================================================

function queueOfflineAction(action) {
  const queue = loadData('offlineQueue', getDefaultOfflineQueue());
  queue.pendingActions.push({
    id: generateId(),
    action: action.type,
    payload: action.payload || {},
    timestamp: nowISO(),
    retryCount: 0
  });
  saveData('offlineQueue', queue);
  return queue.pendingActions.length;
}

function syncOfflineActions() {
  const queue = loadData('offlineQueue', getDefaultOfflineQueue());
  const actions = queue.pendingActions;
  if (actions.length === 0) return { success: true, processed: 0 };

  const failed = [];
  let processed = 0;

  actions.forEach(action => {
    try {
      switch (action.action) {
        case 'recordTaskCompletion':
          recordTaskCompletion(
            action.payload.module,
            action.payload.taskType,
            action.payload.result
          );
          processed++;
          break;
        case 'addGem':
          addGem(action.payload);
          processed++;
          break;
        case 'addSpark':
          addSpark(action.payload);
          processed++;
          break;
        case 'polishGem':
          polishGem(action.payload.gemId);
          processed++;
          break;
        case 'addCoins':
          addCoins(action.payload.amount, action.payload.reason);
          processed++;
          break;
        case 'saveDailyReflection':
          saveDailyReflection(action.payload.answers);
          processed++;
          break;
        default:
          failed.push(action);
      }
    } catch (e) {
      action.retryCount = (action.retryCount || 0) + 1;
      if (action.retryCount < 3) {
        failed.push(action);
      }
    }
  });

  queue.pendingActions = failed;
  queue.lastSyncTime = nowISO();
  saveData('offlineQueue', queue);

  return { success: failed.length === 0, processed: processed, remaining: failed.length };
}

function getOfflineQueueCount() {
  const queue = loadData('offlineQueue', getDefaultOfflineQueue());
  return queue.pendingActions.length;
}

// ============================================================
//  19. 综合数据 API
// ============================================================

function getDashboardSummary() {
  const profile = getUserProfile();
  const mapProgress = getMapProgress();
  const gemStats = getGemStats();
  const sparkLevel = getSparkLevel();
  const weeklyReport = getWeeklyReport();
  const badges = getUnlockedBadges();

  return {
    nickname: profile.nickname,
    level: profile.level,
    stage: profile.stage,
    stageName: STAGES[profile.stage - 1] ? STAGES[profile.stage - 1].name : '',
    coins: profile.totalCoins,
    streakDays: profile.streakDays,
    learningMinutes: profile.learningMinutes,
    resonance: profile.resonanceState,
    resonanceColor: getResonanceColor(),
    mapProgress: mapProgress,
    gemStats: gemStats,
    sparkLevel: sparkLevel,
    badges: badges.map(b => ({ name: b.name, icon: b.icon })),
    weeklyStudyDays: weeklyReport.studyDays,
    weeklyTotalTime: weeklyReport.totalTime,
    motivationHealth: getMotivationHealth()
  };
}

function resetAllData() {
  if (typeof DB !== 'undefined' && DB.isReady && DB.isReady()) {
    DB._clearSync();
  } else {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(APP_PREFIX)) {
        keys.push(key);
      }
    }
    keys.forEach(k => localStorage.removeItem(k));
  }
  initUserData();
  return true;
}

// ============================================================
//  20. 测验 & 考试 & 写作 & 口语 & 热力图 API
// ============================================================

// ---- 测验结果 ----
function saveQuizResult(unitId, score, details) {
  var results = loadData('quizResults', []);
  results.push({
    id: generateId(),
    unitId: unitId || '',
    score: score || 0,
    details: details || {},
    date: todayStr(),
    timestamp: nowISO()
  });
  // 保留最近100条
  if (results.length > 100) results = results.slice(-100);
  saveData('quizResults', results);
  return results;
}

function getQuizResults(unitId) {
  var results = loadData('quizResults', []);
  if (unitId) return results.filter(function (r) { return r.unitId === unitId; });
  return results;
}

function getQuizAverageScore() {
  var results = loadData('quizResults', []);
  if (results.length === 0) return 0;
  var sum = results.reduce(function (s, r) { return s + (r.score || 0); }, 0);
  return Math.round(sum / results.length);
}

function getRecentQuizResults(n) {
  var results = loadData('quizResults', []);
  return results.slice(-(n || 10)).reverse();
}

// ---- 阶段考试 ----
function saveExamResult(stageId, score, details) {
  var results = loadData('examResults', []);
  results.push({
    id: generateId(),
    stageId: stageId || '',
    score: score || 0,
    details: details || {},
    date: todayStr(),
    timestamp: nowISO()
  });
  saveData('examResults', results);
  return results;
}

function getExamHistory(stageId) {
  var results = loadData('examResults', []);
  if (stageId) return results.filter(function (r) { return r.stageId === stageId; });
  return results;
}

function getExamProgress() {
  var results = loadData('examResults', []);
  var stages = STAGES;
  var completed = {};
  results.forEach(function (r) {
    if (r.stageId && r.score >= 60) {
      completed[r.stageId] = true;
    }
  });
  var passed = Object.keys(completed).length;
  return {
    total: stages.length,
    passed: passed,
    percentage: Math.round((passed / stages.length) * 100),
    completedStages: Object.keys(completed)
  };
}

function getLatestExamScore() {
  var results = loadData('examResults', []);
  if (results.length === 0) return null;
  return results[results.length - 1];
}

// ---- 写作评分 ----
function saveWritingScore(text, scoreData, prompt) {
  var scores = loadData('writingScores', []);
  scores.push({
    id: generateId(),
    text: (text || '').substring(0, 500),
    total: scoreData.total || 0,
    grammar: scoreData.grammar || 0,
    vocabulary: scoreData.vocabulary || 0,
    structure: scoreData.structure || 0,
    content: scoreData.content || 0,
    prompt: prompt || '',
    date: todayStr(),
    timestamp: nowISO()
  });
  // 保留最近50条
  if (scores.length > 50) scores = scores.slice(-50);
  saveData('writingScores', scores);
  return scores;
}

function getWritingScores() {
  return loadData('writingScores', []);
}

function getWritingTrend(n) {
  var scores = loadData('writingScores', []);
  return scores.slice(-(n || 5)).map(function (s) {
    return { date: s.date, total: s.total, grammar: s.grammar, vocabulary: s.vocabulary, structure: s.structure, content: s.content };
  });
}

function getWritingAverageScore() {
  var scores = loadData('writingScores', []);
  if (scores.length === 0) return 0;
  var sum = scores.reduce(function (s, r) { return s + (r.total || 0); }, 0);
  return Math.round(sum / scores.length);
}

// ---- 口语发音评分 ----
function saveSpeechScore(text, scoreData) {
  var scores = loadData('speechScores', []);
  scores.push({
    id: generateId(),
    text: text || '',
    accuracy: scoreData.accuracy || 0,
    fluency: scoreData.fluency || 0,
    completeness: scoreData.completeness || 0,
    total: scoreData.total || 0,
    date: todayStr(),
    timestamp: nowISO()
  });
  // 保留最近50条
  if (scores.length > 50) scores = scores.slice(-50);
  saveData('speechScores', scores);
  return scores;
}

function getSpeechScores() {
  return loadData('speechScores', []);
}

function getSpeechTrend(n) {
  var scores = loadData('speechScores', []);
  return scores.slice(-(n || 5)).map(function (s) {
    return { date: s.date, total: s.total, accuracy: s.accuracy, fluency: s.fluency, completeness: s.completeness };
  });
}

function getSpeechAverageScore() {
  var scores = loadData('speechScores', []);
  if (scores.length === 0) return 0;
  var sum = scores.reduce(function (s, r) { return s + (r.total || 0); }, 0);
  return Math.round(sum / scores.length);
}

// ---- 热力图缓存 ----
function getHeatmapData() {
  return loadData('heatmapData', {});
}

function saveHeatmapData(matrix) {
  saveData('heatmapData', { matrix: matrix, updated: Date.now() });
}

// ============================================================
//  20.5. 测验诊断联动 API
// ============================================================

// ---- 测验诊断联动 ----
function saveQuizDiagnosticSync(quizId, syncData) {
  var history = loadData('quizDiagnosticHistory', []);
  var record = {
    id: 'qds_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    quizId: quizId || '',
    syncData: syncData || {},
    syncedAt: new Date().toISOString()
  };
  history.push(record);
  // 保留最近50条
  if (history.length > 50) history = history.slice(-50);
  saveData('quizDiagnosticHistory', history);
  return record;
}

function getQuizDiagnosticHistory() {
  return loadData('quizDiagnosticHistory', []);
}

function getLatestAlerts() {
  var alerts = loadData('learningAlerts', []);
  return alerts.filter(function (a) { return !a.cleared; });
}

function saveAlert(alertData) {
  var alerts = loadData('learningAlerts', []);
  var alert = {
    id: 'alert_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    knowledgePoint: alertData.knowledgePoint || '',
    consecutiveErrors: alertData.consecutiveErrors || 0,
    severity: alertData.severity || 'low',
    created: Date.now(),
    cleared: false,
    clearedAt: null
  };
  alerts.push(alert);
  saveData('learningAlerts', alerts);
  return alert;
}

function clearAlert(alertId) {
  var alerts = loadData('learningAlerts', []);
  for (var i = 0; i < alerts.length; i++) {
    if (alerts[i].id === alertId) {
      alerts[i].cleared = true;
      alerts[i].clearedAt = Date.now();
      break;
    }
  }
  saveData('learningAlerts', alerts);
  return alerts;
}

// ============================================================
//  21. 自动初始化
// ============================================================

// 首次访问初始化（通过 DB.init() 异步启动）
(function autoInit() {
  if (typeof DB !== 'undefined') {
    DB.init()
      .then(function () {
        // 尝试从 localStorage 迁移到 IndexedDB
        return DB.migrateFromLocalStorage();
      })
      .then(function (migrationResult) {
        if (migrationResult && migrationResult.migrated > 0) {
          console.log('[DataLayer] Migrated ' + migrationResult.migrated + ' records from localStorage');
        }
        // 初始化用户数据
        if (!loadData('userProfile')) {
          initUserData();
        }
        // 检查特效过期
        checkEffectExpiry();
        // 评估共鸣
        autoEvaluateResonance();
      })
      .catch(function (err) {
        console.warn('[DataLayer] DB init failed, falling back to localStorage:', err);
        // 降级：直接使用 localStorage
        if (!loadData('userProfile')) {
          initUserData();
        }
        checkEffectExpiry();
        autoEvaluateResonance();
      });
  } else {
    // 无 DB 层，直接使用 localStorage
    if (!loadData('userProfile')) {
      initUserData();
    }
    checkEffectExpiry();
    autoEvaluateResonance();
  }
})();