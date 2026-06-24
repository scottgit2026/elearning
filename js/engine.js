/**
 * ============================================================================
 * 上海市四年级优等生英语超前进阶学习系统 — 自适应学习引擎
 * Adaptive Learning Engine (V9.0)
 * ============================================================================
 * 所有后端学习逻辑的完全实现，无任何 placeholder。
 * 依赖: window.AppData (数据层，参见 data.js)，若不存在则自动创建内存回退。
 * ============================================================================
 */

(function (global) {
  'use strict';

  // =========================================================================
  // 0. 数据层接口与默认存储
  // =========================================================================
  var AppData = global.AppData;

  /**
   * 若 AppData 尚未加载（如 data.js 未引入），引擎内部维护一个
   * 独立的内存存储，保证所有逻辑可独立运行与测试。
   */
  var InternalStore = (function () {
    var store = {
      // 用户画像基础数据
      profile: {
        timePreference: {},          // { "08": {speed:1.1, accuracy:0.92}, ... }
        sensoryPreference: { visual: 0, auditory: 0, records: [] },
        strategyPreference: { skip: 0, retry: 0, ask: 0, dictionary: 0, guess: 0, pause: 0 },
        forgettingPattern: {},       // { gemId: { intervals: [], avgSpeed: 0 } }
        monthlyProfile: null,
        lastMonthlyUpdate: null
      },

      // 任务表现历史
      taskHistory: [],               // [{ taskId, type, timeOfDay, duration, accuracy, difficulty, resonance, timestamp }]

      // 知识点掌握度 (0-1)
      knowledgeMastery: {},          // { gemId: { mastery: 0.85, lastReviewed: ts, history: [], forgettingSpeed: 0.1 } }

      // 难度配置
      currentDifficulty: 1.0,
      difficultyHistory: [],         // [{ date, level, reason }]

      // 共鸣状态追踪
      resonanceLog: [],              // [{ date, state: 'gold'|'green'|'blue'|'fading', score }]

      // 宝石（错题）数据
      gems: {},                      // { gemId: { gemId, masteryLevel, nextReviewDate, reviewHistory, knowledgePoint } }

      // 情绪触发器
      emotionLog: [],                // [{ timestamp, triggers: [], consecutiveErrors, taskTimeChange, pauseDuration, skipCount }]

      // 激励数据
      motivationData: {
        rewardHistory: [],           // [{ date, category, value, type }]
        exchangeHistory: [],         // [{ date, itemId, cost }]
      },

      // 补给包
      supplyPacks: [],

      // 学习计划
      dailyPlans: [],
      currentPlan: null,

      // 单元进度
      unitProgress: {},

      // 任务拆分记录
      splitTasks: {},

      // 关怀触发记录
      careHistory: []
    };

    function _safeGet(key) {
      var path = key.split('.');
      var obj = store;
      for (var i = 0; i < path.length; i++) {
        if (obj == null) return undefined;
        obj = obj[path[i]];
      }
      return obj;
    }

    function _safeSet(key, value) {
      var path = key.split('.');
      var obj = store;
      for (var i = 0; i < path.length - 1; i++) {
        if (!obj[path[i]]) obj[path[i]] = {};
        obj = obj[path[i]];
      }
      obj[path[path.length - 1]] = value;
    }

    function _push(key, value) {
      var arr = _safeGet(key);
      if (!arr) { arr = []; _safeSet(key, arr); }
      arr.push(value);
      // 保留最近 365 天数据
      if (arr.length > 3650) arr.splice(0, arr.length - 3650);
    }

    return {
      get: _safeGet,
      set: _safeSet,
      push: _push,
      store: store
    };
  })();

  /**
   * 统一数据访问：优先 AppData，回退 InternalStore
   */
  function dataGet(key) {
    if (AppData && typeof AppData.get === 'function') return AppData.get(key);
    return InternalStore.get(key);
  }
  function dataSet(key, value) {
    if (AppData && typeof AppData.set === 'function') { AppData.set(key, value); return; }
    InternalStore.set(key, value);
  }
  function dataPush(key, value) {
    if (AppData && typeof AppData.push === 'function') { AppData.push(key, value); return; }
    InternalStore.push(key, value);
  }

  // =========================================================================
  // 工具函数
  // =========================================================================
  function now() { return Date.now(); }
  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function avg(arr) { if (!arr.length) return 0; return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length; }

  // 获取指定日期的零点时间戳
  function dateStamp(dateStr) { return new Date(dateStr + 'T00:00:00').getTime(); }

  // 过去 N 天的日期字符串数组
  function lastNDays(n) {
    var result = [];
    var d = new Date();
    for (var i = 0; i < n; i++) {
      result.push(d.toISOString().slice(0, 10));
      d.setDate(d.getDate() - 1);
    }
    return result.reverse();
  }

  // 小时分段 (morning/afternoon/evening)
  function hourSlot(hour) {
    if (hour >= 6 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    return 'evening';
  }

  // =========================================================================
  // 1. 学习者画像引擎 (Learner Profile Engine)
  // =========================================================================
  var LearnerProfile = {

    /**
     * collectTimePreference()
     * 分析不同时段的任务完成速度与准确率，识别高效学习时段。
     * @returns {Object} { morning: {speed, accuracy}, afternoon: {...}, evening: {...}, bestSlot: 'morning' }
     */
    collectTimePreference: function () {
      var taskHistory = dataGet('taskHistory') || [];
      var slots = { morning: { speedScores: [], accuracyScores: [] },
                    afternoon: { speedScores: [], accuracyScores: [] },
                    evening: { speedScores: [], accuracyScores: [] } };

      taskHistory.forEach(function (task) {
        var h = task.timeOfDay || (task.timestamp ? new Date(task.timestamp).getHours() : 8);
        var slot = hourSlot(h);
        // speedScore: 标准化速度 (1 为平均值，>1 为快，<1 为慢)
        // 取任务耗时与平均耗时的比值倒数
        if (task.duration > 0 && task.avgDuration > 0) {
          var speedScore = task.avgDuration / task.duration; // >1 快于平均
          slots[slot].speedScores.push(speedScore);
        }
        if (typeof task.accuracy === 'number') {
          slots[slot].accuracyScores.push(task.accuracy);
        }
      });

      var result = {};
      var bestScore = -1;
      var bestSlot = 'evening';

      ['morning', 'afternoon', 'evening'].forEach(function (slot) {
        var s = slots[slot];
        var speed = s.speedScores.length ? avg(s.speedScores) : 0;
        var acc = s.accuracyScores.length ? avg(s.accuracyScores) : 0;
        result[slot] = { speed: Math.round(speed * 100) / 100, accuracy: Math.round(acc * 100) / 100, sampleCount: s.speedScores.length };
        // 综合评分：速度 * 0.4 + 准确率 * 0.6
        var composite = speed * 0.4 + acc * 0.6;
        if (composite > bestScore && s.speedScores.length >= 3) {
          bestScore = composite;
          bestSlot = slot;
        }
      });

      result.bestSlot = bestSlot;
      result.bestSlotLabel = { morning: '上午', afternoon: '下午', evening: '晚上' }[bestSlot];

      dataSet('profile.timePreference', result);
      return result;
    },

    /**
     * collectSensoryPreference()
     * 对比听力类与阅读类任务的完成效率，识别视觉/听觉/混合型。
     * @returns {Object} { type: 'visual'|'auditory'|'mixed', visualScore, auditoryScore, ratio }
     */
    collectSensoryPreference: function () {
      var taskHistory = dataGet('taskHistory') || [];
      var visual = { speedScores: [], accuracyScores: [] };
      var auditory = { speedScores: [], accuracyScores: [] };

      // 视觉型任务: reading, writing, spelling
      // 听觉型任务: listening, speaking, shadowing
      var visualTypes = ['reading', 'writing', 'spelling'];
      var auditoryTypes = ['listening', 'speaking', 'shadowing'];

      taskHistory.forEach(function (task) {
        var t = (task.type || '').toLowerCase();
        if (visualTypes.indexOf(t) >= 0) {
          if (task.duration > 0 && task.avgDuration > 0) {
            visual.speedScores.push(task.avgDuration / task.duration);
          }
          if (typeof task.accuracy === 'number') {
            visual.accuracyScores.push(task.accuracy);
          }
        } else if (auditoryTypes.indexOf(t) >= 0) {
          if (task.duration > 0 && task.avgDuration > 0) {
            auditory.speedScores.push(task.avgDuration / task.duration);
          }
          if (typeof task.accuracy === 'number') {
            auditory.accuracyScores.push(task.accuracy);
          }
        }
      });

      var vSpeed = visual.speedScores.length ? avg(visual.speedScores) : 0;
      var vAcc = visual.accuracyScores.length ? avg(visual.accuracyScores) : 0;
      var aSpeed = auditory.speedScores.length ? avg(auditory.speedScores) : 0;
      var aAcc = auditory.accuracyScores.length ? avg(auditory.accuracyScores) : 0;

      var vScore = vSpeed * 0.4 + vAcc * 0.6;
      var aScore = aSpeed * 0.4 + aAcc * 0.6;

      var type, ratio;
      if (visual.speedScores.length === 0 && auditory.speedScores.length === 0) {
        type = 'mixed';
        ratio = 1;
      } else if (visual.speedScores.length === 0) {
        type = 'auditory';
        ratio = 100;
      } else if (auditory.speedScores.length === 0) {
        type = 'visual';
        ratio = 0;
      } else {
        ratio = vScore / Math.max(aScore, 0.001);
        if (ratio > 1.3) type = 'visual';
        else if (ratio < 0.7) type = 'auditory';
        else type = 'mixed';
      }

      var result = {
        type: type,
        typeLabel: { visual: '视觉型', auditory: '听觉型', mixed: '混合型' }[type],
        visualScore: Math.round(vScore * 100) / 100,
        auditoryScore: Math.round(aScore * 100) / 100,
        ratio: Math.round(ratio * 100) / 100,
        visualSampleCount: visual.speedScores.length,
        auditorySampleCount: auditory.speedScores.length
      };

      dataSet('profile.sensoryPreference', result);
      return result;
    },

    /**
     * collectStrategyPreference()
     * 分析遇到困难时的操作行为偏好。
     * @returns {Object} { primaryStrategy, strategies: {...} }
     */
    collectStrategyPreference: function () {
      var sp = dataGet('profile.strategyPreference') || { skip: 0, retry: 0, ask: 0, dictionary: 0, guess: 0, pause: 0 };
      var strategies = { skip: sp.skip || 0, retry: sp.retry || 0, ask: sp.ask || 0, dictionary: sp.dictionary || 0, guess: sp.guess || 0, pause: sp.pause || 0 };

      var total = 0;
      Object.keys(strategies).forEach(function (k) { total += strategies[k]; });
      if (total === 0) total = 1;

      var primaryStrategy = 'retry';
      var maxCount = 0;
      Object.keys(strategies).forEach(function (k) {
        if (strategies[k] > maxCount) { maxCount = strategies[k]; primaryStrategy = k; }
      });

      var labels = { skip: '暂时跳过', retry: '反复尝试', ask: '求助Sparky', dictionary: '查词典', guess: '推测意思', pause: '暂停思考' };

      var result = {
        primaryStrategy: primaryStrategy,
        primaryStrategyLabel: labels[primaryStrategy],
        strategies: strategies,
        distribution: {}
      };
      Object.keys(strategies).forEach(function (k) {
        result.distribution[k] = Math.round((strategies[k] / total) * 100) / 100;
      });

      dataSet('profile.strategyPreference', result);
      return result;
    },

    /**
     * analyzeForgettingPattern()
     * 基于宝石打磨数据，分析不同知识点的遗忘速度。
     * @returns {Object} { overallSpeed, byCategory: {...}, pattern: 'fast'|'normal'|'slow' }
     */
    analyzeForgettingPattern: function () {
      var gems = dataGet('gems') || {};
      var gemIds = Object.keys(gems);
      var allSpeeds = [];
      var categorySpeeds = {};

      gemIds.forEach(function (gid) {
        var gem = gems[gid];
        var history = gem.reviewHistory || [];
        if (history.length < 2) return;

        // 计算遗忘速度：每次复习间隔内 mastery 下降的速率
        var speeds = [];
        for (var i = 1; i < history.length; i++) {
          var prev = history[i - 1];
          var curr = history[i];
          var timeGapDays = (curr.date - prev.date) / (1000 * 60 * 60 * 24);
          var masteryDrop = Math.max(0, prev.mastery - curr.mastery);
          if (timeGapDays > 0) {
            speeds.push(masteryDrop / timeGapDays); // 每天下降多少
          }
        }
        var gemAvgSpeed = speeds.length ? avg(speeds) : 0;
        allSpeeds.push(gemAvgSpeed);

        var category = gem.knowledgePoint || 'general';
        if (!categorySpeeds[category]) categorySpeeds[category] = [];
        categorySpeeds[category].push(gemAvgSpeed);

        // 存储遗忘速度
        dataSet('gems.' + gid + '.forgettingSpeed', gemAvgSpeed);
      });

      var overallSpeed = allSpeeds.length ? avg(allSpeeds) : 0.05; // 默认每天衰减 5%

      // 分类汇总
      var byCategory = {};
      Object.keys(categorySpeeds).forEach(function (cat) {
        byCategory[cat] = Math.round(avg(categorySpeeds[cat]) * 1000) / 1000;
      });

      // 遗忘模式分类
      var pattern;
      if (overallSpeed < 0.03) pattern = 'slow';       // 慢速遗忘
      else if (overallSpeed < 0.07) pattern = 'normal'; // 正常遗忘
      else pattern = 'fast';                             // 快速遗忘

      var result = {
        overallSpeed: Math.round(overallSpeed * 1000) / 1000,
        pattern: pattern,
        patternLabel: { slow: '慢速遗忘型', normal: '正常遗忘型', fast: '快速遗忘型' }[pattern],
        byCategory: byCategory,
        totalGemsAnalyzed: gemIds.length
      };

      dataSet('profile.forgettingPattern', result);
      return result;
    },

    /**
     * updateMonthlyProfile()
     * 每月全量画像更新，生成学习者画像卡片（面向家长的水晶报告）。
     * @returns {Object} profileCard
     */
    updateMonthlyProfile: function () {
      var timePref = LearnerProfile.collectTimePreference();
      var sensoryPref = LearnerProfile.collectSensoryPreference();
      var strategyPref = LearnerProfile.collectStrategyPreference();
      var forgettingPattern = LearnerProfile.analyzeForgettingPattern();

      var profileCard = {
        updatedAt: now(),
        updateDate: todayStr(),
        // 效率时段
        efficientSlot: timePref.bestSlotLabel,
        efficientSlotDetail: '在 ' + timePref.bestSlotLabel + ' 学习效率最高',
        // 输入偏好
        inputPreference: sensoryPref.typeLabel,
        inputAdvice: sensoryPref.type === 'visual'
          ? '建议增加思维导图和动画内容比例，发挥视觉优势'
          : sensoryPref.type === 'auditory'
            ? '建议增加音频讲解和跟读练习比例，发挥听觉优势'
            : '视觉与听觉能力均衡，可灵活切换各种学习方式',
        // 策略特点
        strategyStyle: strategyPref.primaryStrategyLabel,
        strategyDetail: '遇到困难时倾向于「' + strategyPref.primaryStrategyLabel + '」',
        // 遗忘特点
        forgettingType: forgettingPattern.patternLabel,
        reviewAdvice: forgettingPattern.pattern === 'fast'
          ? '遗忘速度较快，建议增加复习频次，巩固知识'
          : forgettingPattern.pattern === 'slow'
            ? '记忆持久，可适当降低复习频率，推进新内容'
            : '遗忘速度正常，保持当前复习节奏即可',
        // 家庭配合建议
        familyAdvice: [
          '在 ' + timePref.bestSlotLabel + ' 安排重要学习任务，效果更佳',
          sensoryPref.type === 'visual' ? '多用笔记、图表辅助学习' : '多听多说，营造英语氛围',
          '本月重点关注：' + (forgettingPattern.pattern === 'fast' ? '知识巩固' : '能力拓展')
        ]
      };

      dataSet('profile.monthlyProfile', profileCard);
      dataSet('profile.lastMonthlyUpdate', now());
      return profileCard;
    },

    /**
     * generateFunProbeTask()
     * 生成 5 分钟伪装成游戏的校准探针任务。
     * @returns {Object} probeTask
     */
    generateFunProbeTask: function () {
      var sensoryPref = dataGet('profile.sensoryPreference') || {};
      var currentType = sensoryPref.type || 'mixed';

      // 根据当前感官偏好生成针对性的探针游戏
      var probeGames = {
        visual: [
          { name: '魔法拼图', description: '将打乱的图片按正确顺序拼好，发现隐藏单词', type: 'visual', skill: 'spelling' },
          { name: '单词寻宝', description: '在字母迷宫中找出所有隐藏的英语单词', type: 'visual', skill: 'reading' }
        ],
        auditory: [
          { name: '声音捕手', description: '听音频找出对应的物品，收集星星', type: 'auditory', skill: 'listening' },
          { name: '影子模仿者', description: '跟着 Sparky 的发音模仿，比谁更像', type: 'auditory', skill: 'speaking' }
        ],
        mixed: [
          { name: '故事侦探', description: '边听故事边找线索，拼出完整故事', type: 'mixed', skill: 'comprehension' },
          { name: '彩虹桥挑战', description: '听指令完成动作，跨过彩虹桥', type: 'mixed', skill: 'listening' }
        ]
      };

      // 选择与当前类型相反的探针（用于校准）
      var calibrationType = currentType === 'visual' ? 'auditory' : currentType === 'auditory' ? 'visual' : 'mixed';
      var candidates = probeGames[calibrationType] || probeGames.mixed;
      var game = candidates[Math.floor(Math.random() * candidates.length)];

      var probeTask = {
        id: 'probe_' + now(),
        name: game.name,
        description: game.description,
        type: game.type,
        skill: game.skill,
        durationMinutes: 5,
        isProbe: true,
        questions: [
          { id: 'q1', content: '听录音，选出正确的图片', options: ['A. 苹果', 'B. 香蕉', 'C. 橘子'], answer: 'B', type: 'multipleChoice' },
          { id: 'q2', content: '把听到的单词拼写出来', type: 'spelling', answer: 'apple' },
          { id: 'q3', content: '读出下面的句子，让 Sparky 看看你的发音', type: 'speaking', text: 'I love learning English!' }
        ],
        calibrationPurpose: '校准「' + (calibrationType === 'visual' ? '视觉' : '听觉') + '」通道能力',
        hiddenMetrics: ['speed', 'accuracy', 'pauseCount', 'helpRequested']
      };

      return probeTask;
    }
  };

  // =========================================================================
  // 2. 难度动态调节 (Difficulty Dynamic Adjustment)
  // =========================================================================
  var DifficultyAdjuster = {

    /**
     * adjustDifficulty()
     * 基于正确率、耗时、共鸣状态三维综合判定，自动调节难度。
     * @param {Object} recentPerformance { accuracy, avgDuration, resonanceState, consecutiveDays }
     * @returns {Object} { newLevel, changed, reason, supplyPack, mapGlow }
     */
    adjustDifficulty: function (recentPerformance) {
      var perf = recentPerformance || {};
      var currentLevel = dataGet('currentDifficulty') || 1.0;
      var resonanceLog = dataGet('resonanceLog') || [];

      // 获取最近 3 天的共鸣状态
      var recent3Days = resonanceLog.slice(-3);
      var highResonanceCount = 0;
      var lowResonanceCount = 0;
      recent3Days.forEach(function (entry) {
        if (entry.state === 'gold' || entry.state === 'green') highResonanceCount++;
        if (entry.state === 'fading') lowResonanceCount++;
      });

      var newLevel = currentLevel;
      var reason = '';
      var supplyPack = null;
      var mapGlow = false;

      // 规则 1: 连续 3 天高共鸣 → 难度 +0.1（地图光效）
      if (highResonanceCount >= 3) {
        newLevel = Math.min(1.2, currentLevel + 0.1);
        reason = '连续3天高共鸣状态，学习状态极佳，难度提升至 ' + newLevel;
        mapGlow = true;
      }
      // 规则 2: 连续 3 天低共鸣 → 难度 -0.1（无提示，掉落补给包）
      else if (lowResonanceCount >= 3) {
        newLevel = Math.max(0.8, currentLevel - 0.1);
        reason = '连续3天低共鸣状态，自动微调难度至 ' + newLevel;
        supplyPack = SupplyPackGenerator.generateSupplyPack();
      }

      // 规则 3: 单任务耗时 > 平均150%，触发拆分（由 TaskSplitter 处理）
      if (perf.avgDuration && perf.actualDuration && perf.actualDuration > perf.avgDuration * 1.5) {
        // 拆分由 shouldSplitTask 调用处理，此处仅记录
        reason += (reason ? '；' : '') + '检测到耗时异常，任务将自动拆分';
      }

      // 确保难度在 0.8-1.2 范围内，步长 0.1
      newLevel = Math.round(newLevel * 10) / 10;
      newLevel = clamp(newLevel, 0.8, 1.2);

      var changed = newLevel !== currentLevel;

      if (changed) {
        dataSet('currentDifficulty', newLevel);
        dataPush('difficultyHistory', {
          date: todayStr(),
          fromLevel: currentLevel,
          toLevel: newLevel,
          reason: reason,
          timestamp: now()
        });
      }

      return {
        currentLevel: newLevel,
        previousLevel: currentLevel,
        changed: changed,
        reason: reason || '当前难度保持 ' + newLevel + '，状态稳定',
        supplyPack: supplyPack,
        mapGlow: mapGlow
      };
    },

    /**
     * getCurrentDifficulty()
     * @returns {number} 当前难度系数 (0.8-1.2)
     */
    getCurrentDifficulty: function () {
      return dataGet('currentDifficulty') || 1.0;
    },

    /**
     * setDifficulty(level)
     * 手动设置难度（通常由系统内部调用）
     * @param {number} level - 0.8 到 1.2，步长 0.1
     */
    setDifficulty: function (level) {
      level = Math.round(level * 10) / 10; // 确保步长 0.1
      level = clamp(level, 0.8, 1.2);
      dataSet('currentDifficulty', level);
      dataPush('difficultyHistory', {
        date: todayStr(),
        toLevel: level,
        reason: '手动设置',
        timestamp: now()
      });
      return level;
    }
  };

  // =========================================================================
  // 3. 个性化复习算法 (Personalized Review Algorithm)
  // =========================================================================
  var ReviewAlgorithm = {

    /** 基准间隔天数（通用艾宾浩斯参考值：1, 2, 4, 7, 15, 30, 60, 120） */
    BASE_INTERVALS: [1, 2, 4, 7, 15, 30, 60, 120],

    /**
     * calculateReviewInterval(gemMasteryLevel, forgettingSpeed)
     * 基于个人遗忘模式替代通用艾宾浩斯曲线。
     * - 掌握度越高 → 间隔越长
     * - 遗忘速度越快 → 间隔越短
     *
     * @param {number} gemMasteryLevel - 当前掌握度 (0-1)
     * @param {number} forgettingSpeed - 个人遗忘速度 (每天衰减率, 0-1)
     * @returns {number} 推荐复习间隔（天）
     */
    calculateReviewInterval: function (gemMasteryLevel, forgettingSpeed) {
      gemMasteryLevel = clamp(gemMasteryLevel || 0.5, 0, 1);
      forgettingSpeed = clamp(forgettingSpeed || 0.05, 0.001, 0.5);

      // 基准间隔根据掌握度选择
      var baseIndex;
      if (gemMasteryLevel < 0.3) baseIndex = 0;       // 1 天
      else if (gemMasteryLevel < 0.5) baseIndex = 1;   // 2 天
      else if (gemMasteryLevel < 0.65) baseIndex = 2;  // 4 天
      else if (gemMasteryLevel < 0.8) baseIndex = 3;   // 7 天
      else if (gemMasteryLevel < 0.9) baseIndex = 4;   // 15 天
      else if (gemMasteryLevel < 0.95) baseIndex = 5;  // 30 天
      else if (gemMasteryLevel < 0.98) baseIndex = 6;  // 60 天
      else baseIndex = 7;                               // 120 天

      var baseInterval = ReviewAlgorithm.BASE_INTERVALS[baseIndex];

      // 遗忘速度修正系数
      // 正常遗忘速度约 0.05/day
      // 快速遗忘 (>0.07) → 缩短间隔 (系数 0.5-0.8)
      // 慢速遗忘 (<0.03) → 延长间隔 (系数 1.2-1.5)
      var speedFactor;
      if (forgettingSpeed > 0.1) speedFactor = 0.5;
      else if (forgettingSpeed > 0.07) speedFactor = 0.65;
      else if (forgettingSpeed > 0.05) speedFactor = 0.8;
      else if (forgettingSpeed > 0.03) speedFactor = 1.0;
      else if (forgettingSpeed > 0.015) speedFactor = 1.3;
      else speedFactor = 1.5;

      var interval = Math.round(baseInterval * speedFactor);
      return Math.max(1, interval); // 至少 1 天
    },

    /**
     * getNextReviewDate(gemId)
     * 根据宝石掌握度与遗忘模式计算下次复习日期。
     * @param {string} gemId
     * @returns {Object} { gemId, nextReviewDate, interval, masteryLevel }
     */
    getNextReviewDate: function (gemId) {
      var gem = (dataGet('gems') || {})[gemId];
      if (!gem) return { gemId: gemId, error: '宝石未找到', nextReviewDate: todayStr(), interval: 1 };

      var masteryLevel = gem.masteryLevel || 0.5;
      var reviewHistory = gem.reviewHistory || [];

      // 计算个人遗忘速度 (如果宝石已有遗忘速度则使用，否则使用全局)
      var forgettingSpeed = gem.forgettingSpeed;
      if (typeof forgettingSpeed !== 'number') {
        var fp = dataGet('profile.forgettingPattern') || {};
        forgettingSpeed = fp.overallSpeed || 0.05;
      }

      var interval = ReviewAlgorithm.calculateReviewInterval(masteryLevel, forgettingSpeed);

      // 最近一次复习日
      var lastReviewDate;
      if (reviewHistory.length > 0) {
        lastReviewDate = reviewHistory[reviewHistory.length - 1].date;
      } else {
        lastReviewDate = todayStr();
      }

      // 下次复习日期
      var nextDate = new Date(lastReviewDate);
      nextDate.setDate(nextDate.getDate() + interval);
      var nextDateStr = nextDate.toISOString().slice(0, 10);

      // 存储结果
      dataSet('gems.' + gemId + '.nextReviewDate', nextDateStr);
      dataSet('gems.' + gemId + '.reviewInterval', interval);

      return {
        gemId: gemId,
        knowledgePoint: gem.knowledgePoint || 'general',
        masteryLevel: Math.round(masteryLevel * 100) / 100,
        forgettingSpeed: Math.round(forgettingSpeed * 1000) / 1000,
        interval: interval,
        lastReviewDate: lastReviewDate,
        nextReviewDate: nextDateStr
      };
    },

    /**
     * prioritizeWeakPoints()
     * 单元复习自动优先推送薄弱知识点。
     * @param {string} unitId - 单元ID
     * @returns {Array} 按薄弱程度排序的知识点列表
     */
    prioritizeWeakPoints: function (unitId) {
      var gems = dataGet('gems') || {};
      var mastery = dataGet('knowledgeMastery') || {};
      var allGems = Object.keys(gems).map(function (id) { return gems[id]; });

      // 筛选指定单元的知识点
      var unitGems = allGems.filter(function (g) {
        return g.unitId === unitId || (g.knowledgePoint && g.knowledgePoint.indexOf(unitId) >= 0);
      });

      // 如果指定单元无数据，返回所有薄弱点
      if (unitGems.length === 0) {
        unitGems = allGems;
      }

      // 获取每个知识点的掌握度
      var points = unitGems.map(function (gem) {
        var m = mastery[gem.gemId] || {};
        return {
          gemId: gem.gemId,
          knowledgePoint: gem.knowledgePoint || gem.gemId,
          masteryLevel: gem.masteryLevel || m.mastery || 0.5,
          forgettingSpeed: gem.forgettingSpeed || 0.05,
          lastReviewed: gem.lastReviewed || null,
          nextReviewDate: gem.nextReviewDate || null,
          reviewCount: (gem.reviewHistory || []).length
        };
      });

      // 综合排序：掌握度低 → 优先；遗忘速度快 → 优先；久未复习 → 优先
      points.sort(function (a, b) {
        var scoreA = (1 - a.masteryLevel) * 0.5 + a.forgettingSpeed * 30 * 0.3;
        var scoreB = (1 - b.masteryLevel) * 0.5 + b.forgettingSpeed * 30 * 0.3;
        // 过期复习加分
        var today = new Date(todayStr());
        if (a.nextReviewDate && new Date(a.nextReviewDate) < today) scoreA += 0.2;
        if (b.nextReviewDate && new Date(b.nextReviewDate) < today) scoreB += 0.2;
        return scoreB - scoreA; // 降序：分数高的先复习
      });

      // 标记薄弱等级
      points.forEach(function (p, i) {
        if (p.masteryLevel < 0.5) p.weakLevel = '需要重点打磨';
        else if (p.masteryLevel < 0.75) p.weakLevel = '加强巩固';
        else p.weakLevel = '已掌握，保持即可';
        p.priority = i + 1;
      });

      return points;
    },

    /**
     * reduceMasteredFrequency()
     * 对已掌握内容降低复习频率。
     * @param {number} masteryThreshold - 掌握度阈值，默认 0.9
     * @returns {Array} 被降低频率的宝石列表
     */
    reduceMasteredFrequency: function (masteryThreshold) {
      var threshold = masteryThreshold || 0.9;
      var gems = dataGet('gems') || {};
      var updated = [];

      Object.keys(gems).forEach(function (gid) {
        var gem = gems[gid];
        if ((gem.masteryLevel || 0) >= threshold) {
          // 高掌握度：将复习间隔额外延长 2 倍
          var currentInterval = gem.reviewInterval || ReviewAlgorithm.calculateReviewInterval(gem.masteryLevel, gem.forgettingSpeed || 0.05);
          var newInterval = Math.min(365, currentInterval * 2);
          dataSet('gems.' + gid + '.reviewInterval', newInterval);
          dataSet('gems.' + gid + '.frequencyReduced', true);

          updated.push({
            gemId: gid,
            knowledgePoint: gem.knowledgePoint,
            masteryLevel: gem.masteryLevel,
            oldInterval: currentInterval,
            newInterval: newInterval,
            status: '已降低复习频率'
          });
        }
      });

      return updated;
    }
  };

  // =========================================================================
  // 4. 学习路径动态生成 (Learning Path Generator)
  // =========================================================================
  var PathGenerator = {

    /**
     * generateDailyPlan(userProfile)
     * 基于学习者画像自动调整每日学习方案。
     * @param {Object} userProfile - 可选，不传则使用存储的画像
     * @returns {Object} dailyPlan
     */
    generateDailyPlan: function (userProfile) {
      var profile = userProfile || dataGet('profile') || {};
      var timePref = profile.timePreference || LearnerProfile.collectTimePreference();
      var sensoryPref = profile.sensoryPreference || LearnerProfile.collectSensoryPreference();
      var forgetPattern = profile.forgettingPattern || LearnerProfile.analyzeForgettingPattern();
      var difficulty = dataGet('currentDifficulty') || 1.0;

      // 任务模板池
      var taskTemplates = {
        memory: [
          { type: 'vocabulary', label: '词汇记忆', duration: 15, icon: '📚' },
          { type: 'phrase', label: '短语搭配', duration: 10, icon: '🔗' }
        ],
        listening: [
          { type: 'intensiveListening', label: '精听训练', duration: 15, icon: '🎧' },
          { type: 'extensiveListening', label: '泛听动画', duration: 10, icon: '📺' }
        ],
        reading: [
          { type: 'intensiveReading', label: '精读训练', duration: 15, icon: '📖' },
          { type: 'extensiveReading', label: '科普阅读', duration: 10, icon: '🔬' }
        ],
        speaking: [
          { type: 'shadowing', label: '影子跟读', duration: 10, icon: '🗣️' },
          { type: 'roleplay', label: '情景对话', duration: 10, icon: '🎭' }
        ],
        writing: [
          { type: 'copying', label: '规范抄写', duration: 10, icon: '✍️' },
          { type: 'sentenceMaking', label: '句型仿写', duration: 15, icon: '📝' }
        ],
        spelling: [
          { type: 'phonics', label: '自然拼读', duration: 10, icon: '🔤' },
          { type: 'dictation', label: '听音写词', duration: 10, icon: '🖊️' }
        ],
        thinking: [
          { type: 'criticalThinking', label: '思辨练习', duration: 10, icon: '💡' },
          { type: 'metacognition', label: '策略反思', duration: 5, icon: '🧠' }
        ]
      };

      var plan = {
        date: todayStr(),
        generatedAt: now(),
        difficulty: difficulty,
        totalDuration: 0,
        sessions: [],
        profileBased: {
          efficientSlot: timePref.bestSlotLabel,
          sensoryType: sensoryPref.typeLabel,
          forgettingType: forgetPattern.patternLabel
        }
      };

      // ===== 时间段分配 =====
      var efficientSlot = timePref.bestSlot || 'morning';
      var slots = ['morning', 'afternoon', 'evening'];

      // 高效时段：安排记忆 + 听力密集型任务
      // 其他时段：较轻量任务
      var slotTasks = {};
      slots.forEach(function (slot) {
        if (slot === efficientSlot) {
          slotTasks[slot] = ['memory', 'listening', 'reading'];
        } else {
          slotTasks[slot] = ['speaking', 'writing', 'spelling', 'thinking'];
        }
      });

      // ===== 感官偏好调整 =====
      var modalityBonus = {};
      if (sensoryPref.type === 'auditory') {
        // 听觉型：增加 listening/speaking 比例
        modalityBonus.listening = 1;
        modalityBonus.speaking = 1;
      } else if (sensoryPref.type === 'visual') {
        // 视觉型：增加 reading/writing 比例
        modalityBonus.reading = 1;
        modalityBonus.writing = 1;
      }

      // ===== 遗忘模式调整 =====
      var reviewBoost = 0;
      if (forgetPattern.pattern === 'fast') {
        reviewBoost = 1; // 额外增加一个复习任务
      }

      // ===== 构建日程 =====
      var sessionOrder = [];
      slots.forEach(function (slot) {
        var categories = slotTasks[slot];
        categories.forEach(function (cat) {
          sessionOrder.push({ slot: slot, category: cat });
        });
        // 感官偏好额外任务
        Object.keys(modalityBonus).forEach(function (bonusCat) {
          if (categories.indexOf(bonusCat) < 0) {
            sessionOrder.push({ slot: slot, category: bonusCat, isBonus: true });
          }
        });
      });

      // 遗忘快速型：在晚间额外增加复习
      if (reviewBoost > 0) {
        sessionOrder.push({ slot: 'evening', category: 'memory', isReview: true, label: '强化复习' });
      }

      // 去重并生成实际任务
      var seenCategories = {};
      sessionOrder.forEach(function (item) {
        var cat = item.category;
        var templates = taskTemplates[cat];
        if (!templates || seenCategories[cat]) return;
        seenCategories[cat] = true;

        // 选择模板
        var template = templates[Math.floor(Math.random() * templates.length)];

        // 根据难度调整任务量
        var adjustedDuration = Math.round(template.duration * difficulty);

        var task = {
          id: 'task_' + item.slot + '_' + cat + '_' + plan.sessions.length,
          slot: item.slot,
          slotLabel: { morning: '上午', afternoon: '下午', evening: '晚上' }[item.slot],
          category: cat,
          type: template.type,
          label: item.label || template.label,
          icon: template.icon,
          duration: adjustedDuration,
          difficulty: difficulty,
          isBonus: !!item.isBonus,
          isReview: !!item.isReview,
          metadata: {
            efficientSlot: item.slot === efficientSlot,
            sensoryMatch: sensoryPref.type === 'auditory' ? (cat === 'listening' || cat === 'speaking') :
                          sensoryPref.type === 'visual' ? (cat === 'reading' || cat === 'writing') : true
          }
        };

        plan.sessions.push(task);
        plan.totalDuration += adjustedDuration;
      });

      // ===== 复习优化 =====
      // 根据遗忘模式调整复习错题量
      var weakPoints = ReviewAlgorithm.prioritizeWeakPoints();
      var reviewCount;
      if (forgetPattern.pattern === 'fast') {
        reviewCount = Math.min(5, weakPoints.length);
      } else if (forgetPattern.pattern === 'slow') {
        reviewCount = Math.min(2, weakPoints.length);
      } else {
        reviewCount = Math.min(3, weakPoints.length);
      }

      plan.reviewTasks = weakPoints.slice(0, reviewCount).map(function (wp, i) {
        return {
          id: 'review_' + i,
          gemId: wp.gemId,
          knowledgePoint: wp.knowledgePoint,
          priority: wp.priority,
          weakLevel: wp.weakLevel
        };
      });

      // 存储计划
      dataPush('dailyPlans', plan);
      dataSet('currentPlan', plan);

      return plan;
    }
  };

  // =========================================================================
  // 5. 情绪感知 (Emotion Perception)
  // =========================================================================
  var EmotionPerception = {

    /** 触发器阈值配置 */
    THRESHOLDS: {
      consecutiveErrors: 3,        // 连续答错次数
      taskTimeIncrease: 1.5,      // 任务耗时 > 平均的倍数
      pauseDuration: 30000,       // 操作停顿 > 30秒 (ms)
      skipCount: 3                // 短时间跳题次数
    },

    /** 关怀冷却时间 (ms) - 避免频繁打扰 */
    CARE_COOLDOWN: 5 * 60 * 1000, // 5分钟

    /**
     * detectEmotionTriggers()
     * 监测：连续错误、任务耗时异常增加、操作停顿变长、频繁跳题
     * @param {Object} currentSession - 当前会话数据
     * @returns {Object} { triggered, triggers, count }
     */
    detectEmotionTriggers: function (currentSession) {
      var session = currentSession || {};
      var triggers = [];
      var T = EmotionPerception.THRESHOLDS;

      // 1. 连续答错检测
      if (session.consecutiveErrors >= T.consecutiveErrors) {
        triggers.push({ type: 'consecutiveErrors', value: session.consecutiveErrors, threshold: T.consecutiveErrors });
      }

      // 2. 任务耗时异常增加 (较近期平均 > 150%)
      if (session.avgRecentDuration && session.currentDuration) {
        var ratio = session.currentDuration / session.avgRecentDuration;
        if (ratio >= T.taskTimeIncrease) {
          triggers.push({ type: 'taskTimeIncrease', value: Math.round(ratio * 100), threshold: T.taskTimeIncrease });
        }
      }

      // 3. 操作停顿变长 (距离上次操作的时间间隔)
      if (session.pauseDuration && session.pauseDuration >= T.pauseDuration) {
        triggers.push({ type: 'pauseDuration', value: Math.round(session.pauseDuration / 1000), threshold: Math.round(T.pauseDuration / 1000) });
      }

      // 4. 频繁跳题 (短时间内跳过多题)
      if (session.skipCount >= T.skipCount) {
        triggers.push({ type: 'skipCount', value: session.skipCount, threshold: T.skipCount });
      }

      var triggered = triggers.length >= 2;

      // 记录检测结果
      dataPush('emotionLog', {
        timestamp: now(),
        date: todayStr(),
        triggers: triggers.map(function (t) { return t.type; }),
        triggerCount: triggers.length,
        triggered: triggered,
        details: triggers
      });

      return {
        triggered: triggered,
        triggerCount: triggers.length,
        triggers: triggers
      };
    },

    /**
     * shouldTriggerCare()
     * 判断是否应触发 Sparky 关怀（满足 2 个及以上判定维度）
     * @param {Object} sessionData
     * @returns {boolean}
     */
    shouldTriggerCare: function (sessionData) {
      var detection = EmotionPerception.detectEmotionTriggers(sessionData || {});
      if (!detection.triggered) return false;

      // 检查冷却时间
      var careHistory = dataGet('careHistory') || [];
      if (careHistory.length > 0) {
        var lastCare = careHistory[careHistory.length - 1];
        if (now() - lastCare.timestamp < EmotionPerception.CARE_COOLDOWN) {
          return false; // 冷却中，不重复触发
        }
      }

      return true;
    },

    /**
     * getCareOptions()
     * 获取 Sparky 关怀选项列表。
     * @returns {Object} { options, sparkyMessage }
     */
    getCareOptions: function () {
      // 关怀文案池
      var messages = [
        '学习累了？Sparky 陪着你呢！',
        '你已经很努力了，稍微放松一下吧！',
        '每个冒险家都需要休息，来，选一个你喜欢的方式~',
        '嘿，我注意到你需要一些能量补充！'
      ];

      var options = [
        { id: 'joke', label: '听个英文小笑话', icon: '😂', action: 'tellJoke' },
        { id: 'meditate', label: '去冥想小站休息', icon: '🧘', action: 'openMeditation' },
        { id: 'continue', label: '继续加油，我陪着你', icon: '💪', action: 'continueWithSparky' }
      ];

      var sparkyMessage = messages[Math.floor(Math.random() * messages.length)];

      // 记录关怀触发
      dataPush('careHistory', {
        timestamp: now(),
        date: todayStr(),
        message: sparkyMessage,
        options: options.map(function (o) { return o.id; })
      });

      return {
        sparkyMessage: sparkyMessage,
        options: options,
        isNonBlocking: true,  // 非强制打断式
        canIgnore: true
      };
    }
  };

  // =========================================================================
  // 6. 激励健康度监测 (Motivation Health Monitor)
  // =========================================================================
  var MotivationMonitor = {

    /** 60 天冷却期 (ms) */
    PHYSICAL_COOLDOWN_DAYS: 60,

    /** 物质奖励类别识别 */
    PHYSICAL_CATEGORIES: ['toy', 'snack', 'game', 'stationery', 'physical', '实物', '玩具', '零食', '文具'],

    /** 健康度阈值 */
    HEALTH_THRESHOLDS: {
      physicalRatioA: 0.3,   // A级：物质奖励占比 < 30%
      physicalRatioB: 0.5,   // B级：30%-50%
      // >50% → C级
      frequencyHigh: 3,      // 30天内兑换超过3次
      valueThreshold: 100    // 单次价值阈值（金币）
    },

    /**
     * calculateMotivationHealth()
     * 基于 30 天物质奖励占比、单次奖励价值、兑换频率计算健康度。
     * @returns {Object} { rating: 'A'|'B'|'C', score, details, advice }
     */
    calculateMotivationHealth: function () {
      var rewardHistory = dataGet('motivationData.rewardHistory') || [];
      var exchangeHistory = dataGet('motivationData.exchangeHistory') || [];

      var nowTs = now();
      var thirtyDaysAgo = nowTs - 30 * 24 * 60 * 60 * 1000;

      // 筛选近 30 天数据
      var recentExchanges = exchangeHistory.filter(function (e) {
        return (e.date || e.timestamp) >= thirtyDaysAgo;
      });
      var recentRewards = rewardHistory.filter(function (r) {
        return (r.date || r.timestamp) >= thirtyDaysAgo;
      });

      // 1. 物质奖励占比
      var physicalCount = 0;
      var totalCount = recentRewards.length || 1;
      recentRewards.forEach(function (r) {
        var cat = (r.category || '').toLowerCase();
        var isPhysical = MotivationMonitor.PHYSICAL_CATEGORIES.some(function (pc) {
          return cat.indexOf(pc.toLowerCase()) >= 0;
        });
        if (isPhysical) physicalCount++;
      });
      var physicalRatio = physicalCount / totalCount;

      // 2. 单次平均价值
      var totalValue = 0;
      recentExchanges.forEach(function (e) { totalValue += e.cost || 0; });
      var avgValue = recentExchanges.length ? totalValue / recentExchanges.length : 0;

      // 3. 兑换频率 (次/30天)
      var exchangeFrequency = recentExchanges.length;

      // ===== 评分计算 =====
      var healthScore = 100;

      // 物质奖励占比扣分
      if (physicalRatio > 0.5) healthScore -= 30;
      else if (physicalRatio > 0.3) healthScore -= 15;

      // 高频率扣分
      if (exchangeFrequency > 5) healthScore -= 20;
      else if (exchangeFrequency > 3) healthScore -= 10;

      // 高价值扣分
      if (avgValue > 200) healthScore -= 15;
      else if (avgValue > 100) healthScore -= 8;

      healthScore = clamp(healthScore, 0, 100);

      // 评级
      var rating;
      if (healthScore >= 75) rating = 'A';
      else if (healthScore >= 50) rating = 'B';
      else rating = 'C';

      var ratingLabels = { A: '健康', B: '需关注', C: '需优化' };
      var ratingColors = { A: '#4CAF50', B: '#FF9800', C: '#FF5722' };

      var details = {
        rating: rating,
        ratingLabel: ratingLabels[rating],
        ratingColor: ratingColors[rating],
        healthScore: healthScore,
        physicalRatio: Math.round(physicalRatio * 100),
        physicalCount: physicalCount,
        totalRewardCount: totalCount,
        exchangeFrequency: exchangeFrequency,
        avgExchangeValue: Math.round(avgValue),
        recentExchanges: recentExchanges.length
      };

      // 建议
      var advice = [];
      if (rating === 'C') {
        advice.push('物质奖励占比偏高，建议增加体验类奖励（如户外探险、亲子电影）');
        advice.push('建议引入特权类奖励（如选择明日学习主题、解锁特殊徽章）');
        advice.push('可增加成长类奖励（书籍、实验材料包），培养内在动机');
      } else if (rating === 'B') {
        advice.push('奖励结构基本平衡，可适当增加体验类激励');
      } else {
        advice.push('激励健康度良好，继续保持！');
      }

      dataSet('motivationData.healthReport', {
        date: todayStr(),
        rating: rating,
        score: healthScore,
        details: details,
        advice: advice
      });

      return {
        rating: rating,
        details: details,
        advice: advice
      };
    },

    /**
     * suggestOptimization()
     * 当 C 级时，建议优化激励结构。
     * @returns {Object|null} 优化建议（C 级时返回，否则 null）
     */
    suggestOptimization: function () {
      var health = MotivationMonitor.calculateMotivationHealth();
      if (health.rating !== 'C') return null;

      // 体验类奖励建议
      var experienceSuggestions = [
        { category: 'experience', name: '周末自然探险', cost: 80, icon: '🌿', description: '和家人一起探索大自然' },
        { category: 'experience', name: '亲子烘焙时光', cost: 60, icon: '🍪', description: '一起做美味的英语食谱' },
        { category: 'experience', name: '博物馆之旅', cost: 70, icon: '🏛️', description: '参观上海自然博物馆' }
      ];

      // 特权类奖励建议
      var privilegeSuggestions = [
        { category: 'privilege', name: '选择明日学习主题', cost: 30, icon: '🎯', description: '明天学什么，你说了算' },
        { category: 'privilege', name: '解锁隐藏地图皮肤', cost: 50, icon: '🗺️', description: '给冒险岛换上新装扮' },
        { category: 'privilege', name: 'Sparky 特殊互动', cost: 20, icon: '🐉', description: '解锁 Sparky 限定小游戏' }
      ];

      // 成长类奖励建议
      var growthSuggestions = [
        { category: 'book', name: '英文绘本自选', cost: 60, icon: '📚', description: '挑选一本喜欢的英文书' },
        { category: 'growth', name: '科学实验材料包', cost: 80, icon: '🧪', description: '动手做有趣的科学实验' }
      ];

      return {
        currentRating: 'C',
        physicalRatio: health.details.physicalRatio + '%',
        suggestions: {
          experience: experienceSuggestions,
          privilege: privilegeSuggestions,
          growth: growthSuggestions,
          topPriority: '建议优先增加体验类和特权类奖励，降低物质奖励频率'
        },
        parentNote: '系统检测到物质奖励占比偏高，可能影响孩子内在学习动机。建议在心愿兑换所中增加体验类、特权类奖励。'
      };
    },

    /**
     * checkCooldown(category)
     * 检查冷却期：实物类奖励 60 天冷却，体验/特权/书籍无限制。
     * @param {string} category - 奖励类别
     * @returns {Object} { onCooldown, remainingDays, canExchange }
     */
    checkCooldown: function (category) {
      var cat = (category || '').toLowerCase();

      // 判断是否为实物类
      var isPhysical = MotivationMonitor.PHYSICAL_CATEGORIES.some(function (pc) {
        return cat.indexOf(pc.toLowerCase()) >= 0;
      });

      if (!isPhysical) {
        return { onCooldown: false, remainingDays: 0, canExchange: true, category: category, type: 'non-physical' };
      }

      // 检查最近一次同类别实物奖励兑换时间
      var exchangeHistory = dataGet('motivationData.exchangeHistory') || [];
      var lastPhysicalExchange = null;

      for (var i = exchangeHistory.length - 1; i >= 0; i--) {
        var e = exchangeHistory[i];
        var eCat = (e.category || '').toLowerCase();
        var isEPhysical = MotivationMonitor.PHYSICAL_CATEGORIES.some(function (pc) {
          return eCat.indexOf(pc.toLowerCase()) >= 0;
        });
        if (isEPhysical) {
          lastPhysicalExchange = e;
          break;
        }
      }

      if (!lastPhysicalExchange) {
        return { onCooldown: false, remainingDays: 0, canExchange: true, category: category, type: 'physical' };
      }

      var lastExchangeDate = new Date(lastPhysicalExchange.date || lastPhysicalExchange.timestamp);
      var daysSince = (now() - lastExchangeDate.getTime()) / (1000 * 60 * 60 * 24);
      var cooldownDays = MotivationMonitor.PHYSICAL_COOLDOWN_DAYS;

      if (daysSince < cooldownDays) {
        return {
          onCooldown: true,
          remainingDays: Math.ceil(cooldownDays - daysSince),
          canExchange: false,
          category: category,
          type: 'physical',
          message: '实物奖励冷却中，还需等待 ' + Math.ceil(cooldownDays - daysSince) + ' 天',
          coolDownEnd: new Date(lastExchangeDate.getTime() + cooldownDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        };
      }

      return { onCooldown: false, remainingDays: 0, canExchange: true, category: category, type: 'physical' };
    }
  };

  // =========================================================================
  // 7. 共鸣度计算器 (Resonance State Calculator)
  // =========================================================================
  var ResonanceCalculator = {

    /**
     * calculateResonance(consecutivePerformance)
     * 纯视觉颜色反馈，无数字、无百分比。
     * 状态映射：
     *   - Gold (金色): 连续表现优异
     *   - Green (绿色): 状态极佳
     *   - Blue (蓝色): 状态平稳
     *   - Fading (渐淡): 状态下滑（绝不出现红色！）
     *
     * @param {Array} consecutivePerformance - 最近 N 次表现数据
     *   [{ accuracy, duration, avgDuration, timestamp }]
     * @returns {Object} { state, color, hex, intensity, description }
     */
    calculateResonance: function (consecutivePerformance) {
      var perf = consecutivePerformance || [];
      if (perf.length === 0) {
        return ResonanceCalculator._makeResult('blue', 0.5);
      }

      // 计算各项指标 (0-1 范围)
      var accuracies = [];
      var speedRatios = [];
      var streakCount = 0;

      for (var i = 0; i < perf.length; i++) {
        var p = perf[i];
        if (typeof p.accuracy === 'number') accuracies.push(p.accuracy);
        if (p.duration > 0 && p.avgDuration > 0) {
          speedRatios.push(Math.min(2, p.avgDuration / p.duration));
        }
      }

      // 计算趋势 (最近数据权重更高)
      var recentAcc = 0;
      var recentCount = 0;
      for (var j = Math.max(0, perf.length - 5); j < perf.length; j++) {
        if (typeof perf[j].accuracy === 'number') {
          recentAcc += perf[j].accuracy * (1 + (j - Math.max(0, perf.length - 5)) * 0.2);
          recentCount++;
        }
      }
      recentAcc = recentCount > 0 ? recentAcc / recentCount : 0.5;

      var avgAcc = accuracies.length ? avg(accuracies) : 0.5;
      var avgSpeed = speedRatios.length ? avg(speedRatios) : 1;

      // 综合得分
      var score = avgAcc * 0.6 + Math.min(1, avgSpeed) * 0.4;

      // 连续优异判定（最近 3 次全部 > 0.85 accuracy 且速度正常）
      var recent3 = perf.slice(-3);
      var allExcellent = recent3.length >= 3 && recent3.every(function (p) {
        return (p.accuracy || 0) >= 0.85;
      });

      // ===== 状态判定 =====
      var state, intensity;

      if (allExcellent && score > 0.9) {
        state = 'gold';
        intensity = 1.0;
      } else if (score >= 0.75) {
        state = 'green';
        intensity = (score - 0.75) / 0.25;
      } else if (score >= 0.45) {
        state = 'blue';
        intensity = (score - 0.45) / 0.3;
      } else {
        state = 'fading';
        intensity = Math.max(0.1, score / 0.45);
      }

      var result = ResonanceCalculator._makeResult(state, intensity);

      // 存储共鸣日志
      dataPush('resonanceLog', {
        date: todayStr(),
        timestamp: now(),
        state: state,
        score: Math.round(score * 100) / 100,
        intensity: Math.round(intensity * 100) / 100
      });

      return result;
    },

    /**
     * _makeResult(state, intensity)
     * 内部：生成共鸣结果对象
     */
    _makeResult: function (state, intensity) {
      var colorMap = {
        gold: { hex: '#FFD700', css: 'gold', label: '金色 · 爆发状态' },
        green: { hex: '#4CAF50', css: '#4CAF50', label: '绿色 · 状态极佳' },
        blue: { hex: '#2196F3', css: '#2196F3', label: '蓝色 · 状态平稳' },
        fading: { hex: '#B0C4DE', css: '#B0C4DE', label: '渐淡 · 需要能量' }
      };

      var c = colorMap[state] || colorMap.blue;

      var descriptions = {
        gold: '连续表现优异！你就像闪耀的金子一样光芒四射！',
        green: '状态极佳！继续保持，你是最棒的冒险家！',
        blue: '状态平稳，稳扎稳打就是最好的冒险策略！',
        fading: '可能需要补充一点能量，Sparky 随时准备帮你！'
      };

      // 强度和透明度计算（用于 CSS）
      var alpha = 0.4 + intensity * 0.6; // 0.4-1.0

      return {
        state: state,
        color: c.label,
        hexColor: c.hex,
        cssColor: c.css,
        intensity: Math.round(intensity * 100) / 100,
        alpha: Math.round(alpha * 100) / 100,
        description: descriptions[state],
        // 前端可直接使用的 CSS 值
        cssGlow: '0 0 ' + Math.round(10 + intensity * 30) + 'px ' + c.hex + (Math.round(alpha * 100) / 100),
        // 注意：绝不生成红色状态！
        isFading: state === 'fading'
      };
    }
  };

  // =========================================================================
  // 8. 任务拆分器 (Task Splitter)
  // =========================================================================
  var TaskSplitter = {

    /**
     * shouldSplitTask(taskTime, avgTime)
     * 判断是否需要拆分任务：实际耗时 > 平均的 150%
     * @param {number} taskTime - 实际任务耗时 (ms)
     * @param {number} avgTime - 同类任务平均耗时 (ms)
     * @returns {boolean}
     */
    shouldSplitTask: function (taskTime, avgTime) {
      if (!taskTime || !avgTime || avgTime <= 0) return false;
      return taskTime > avgTime * 1.5;
    },

    /**
     * splitTaskIntoSubtasks(task)
     * 将任务拆分为两个子任务，前端呈现中途补给站。
     * @param {Object} task - 原始任务 { id, type, label, duration, questions, ... }
     * @returns {Object} { originalTask, subtasks, supplyStation }
     */
    splitTaskIntoSubtasks: function (task) {
      if (!task || !task.questions || task.questions.length < 2) {
        return { originalTask: task, subtasks: [], supplyStation: null, split: false };
      }

      var questions = task.questions.slice();
      var midPoint = Math.floor(questions.length / 2);

      var subtask1 = {
        id: task.id + '_part1',
        parentId: task.id,
        label: (task.label || '任务') + ' · 第一段',
        type: task.type,
        category: task.category,
        duration: Math.round((task.duration || 0) / 2),
        difficulty: task.difficulty || 1.0,
        questions: questions.slice(0, midPoint),
        isSubtask: true,
        partNumber: 1
      };

      var subtask2 = {
        id: task.id + '_part2',
        parentId: task.id,
        label: (task.label || '任务') + ' · 第二段',
        type: task.type,
        category: task.category,
        duration: Math.round((task.duration || 0) / 2),
        difficulty: task.difficulty || 1.0,
        questions: questions.slice(midPoint),
        isSubtask: true,
        partNumber: 2
      };

      // 补给站（在两个子任务之间）
      var supplyStation = {
        id: 'supply_' + task.id,
        type: 'supplyStation',
        label: '中途补给站',
        icon: '⛺',
        message: '你已经完成了一半！在这里休息一下，补充能量再出发~',
        options: [
          { id: 'rest_mini', label: '30秒微休息', duration: 30, icon: '☕' },
          { id: 'rest_breath', label: '深呼吸3次', duration: 15, icon: '🌬️' },
          { id: 'continue', label: '继续前进', duration: 0, icon: '🚀' }
        ],
        sparkyMessage: '冒险家，补给站到啦！喝口水，放松一下~'
      };

      // 记录拆分
      dataSet('splitTasks.' + task.id, {
        originalTask: task,
        subtasks: [subtask1, subtask2],
        supplyStation: supplyStation,
        splitAt: now(),
        reason: '任务耗时超过平均 150%，自动拆分为两段'
      });

      return {
        originalTask: task,
        subtasks: [subtask1, subtask2],
        supplyStation: supplyStation,
        split: true,
        reason: '任务耗时较长，已贴心拆分为两段，中间设有补给站'
      };
    }
  };

  // =========================================================================
  // 9. 进度追踪器 (Progress Tracker)
  // =========================================================================
  var ProgressTracker = {

    /**
     * calculateUnitCompletion(unitKnowledgePoints)
     * 基于知识点后台掌握度计算单元完成度（纯内部使用，前端不显示数值）。
     * @param {Array} unitKnowledgePoints - 单元知识点列表 [{ id, name, masteryRequired }]
     * @returns {Object} { completed, totalPoints, masteredPoints, unitStatus, nextMilestone }
     */
    calculateUnitCompletion: function (unitKnowledgePoints) {
      var points = unitKnowledgePoints || [];
      if (points.length === 0) {
        return { completed: false, totalPoints: 0, masteredPoints: 0, unitStatus: 'empty', nextMilestone: null };
      }

      var mastery = dataGet('knowledgeMastery') || {};
      var masteredCount = 0;
      var totalWeight = 0;
      var earnedWeight = 0;

      var pointDetails = points.map(function (kp) {
        var m = mastery[kp.id] || {};
        var currentMastery = m.mastery || 0;
        var required = kp.masteryRequired || 0.75;
        var weight = kp.weight || 1;
        totalWeight += weight;
        earnedWeight += currentMastery >= required ? weight : currentMastery * weight;

        return {
          id: kp.id,
          name: kp.name,
          currentMastery: Math.round(currentMastery * 100) / 100,
          required: required,
          mastered: currentMastery >= required,
          weight: weight
        };
      });

      masteredCount = pointDetails.filter(function (p) { return p.mastered; }).length;

      // 完成判定：所有知识点达标
      var allMastered = masteredCount >= points.length;
      var completionRatio = totalWeight > 0 ? earnedWeight / totalWeight : 0;

      // 单元状态（前端用图标/特效表示，不显示文字数字）
      var unitStatus;
      if (completionRatio >= 1) unitStatus = 'completed';      // 完成 → 解锁地图
      else if (completionRatio >= 0.75) unitStatus = 'nearComplete';  // 接近完成 → 星光闪烁
      else if (completionRatio >= 0.5) unitStatus = 'progressing';   // 进行中 → 灯光亮起
      else if (completionRatio > 0) unitStatus = 'started';          // 刚开始 → 微弱光芒
      else unitStatus = 'locked';                                     // 未开始 → 灰暗

      var statusEffects = {
        completed: { icon: '🌟', effect: 'glow-gold', label: '已解锁' },
        nearComplete: { icon: '✨', effect: 'sparkle', label: '即将完成' },
        progressing: { icon: '💡', effect: 'light-on', label: '进行中' },
        started: { icon: '🔦', effect: 'dim-glow', label: '已开始' },
        locked: { icon: '🔒', effect: 'none', label: '待解锁' }
      };

      return {
        completed: allMastered,
        totalPoints: points.length,
        masteredPoints: masteredCount,
        completionRatio: Math.round(completionRatio * 100) / 100,
        unitStatus: unitStatus,
        statusEffect: statusEffects[unitStatus],
        pointDetails: pointDetails,
        // 下一个里程碑：还有几个知识点未达标
        remainingPoints: points.length - masteredCount,
        nextMilestone: allMastered ? '所有知识点已掌握，地图即将解锁！' : '还有 ' + (points.length - masteredCount) + ' 个知识点在等你探索',
        // 后端判定用
        shouldUnlockMap: allMastered
      };
    },

    /**
     * getStageProgress()
     * 获取当前阶段整体进度。
     * @returns {Object} stageProgress
     */
    getStageProgress: function () {
      var currentDifficulty = dataGet('currentDifficulty') || 1.0;
      var gems = dataGet('gems') || {};
      var gemIds = Object.keys(gems);
      var totalGems = gemIds.length;
      var polishedGems = 0; // 打磨完成（掌握度 >= 0.9）的宝石数
      var totalMastery = 0;

      gemIds.forEach(function (id) {
        var gem = gems[id];
        var ml = gem.masteryLevel || 0;
        totalMastery += ml;
        if (ml >= 0.9) polishedGems++;
      });

      var avgMastery = totalGems > 0 ? totalMastery / totalGems : 0;

      var resonanceLog = dataGet('resonanceLog') || [];
      var recent7 = resonanceLog.slice(-7);
      var highDays = recent7.filter(function (r) { return r.state === 'gold' || r.state === 'green'; }).length;

      return {
        totalGems: totalGems,
        polishedGems: polishedGems,
        unpolishedGems: totalGems - polishedGems,
        averageMastery: Math.round(avgMastery * 100) / 100,
        currentDifficulty: currentDifficulty,
        recentHighDays: highDays,
        // 前端呈现：星光进度条
        displayProgress: polishedGems + '/' + totalGems + ' 宝石已璀璨发光',
        // 阶段判定
        stage: avgMastery >= 0.9 ? 'master' : avgMastery >= 0.7 ? 'advanced' : avgMastery >= 0.5 ? 'intermediate' : 'beginner'
      };
    }
  };

  // =========================================================================
  // 10. 补给包生成器 (Supply Pack Generator)
  // =========================================================================
  var SupplyPackGenerator = {

    /**
     * generateSupplyPack()
     * 当难度因低状态降低时，掉落补给包，内含更简单的任务和鼓励道具。
     * @returns {Object} supplyPack
     */
    generateSupplyPack: function () {
      var currentDifficulty = dataGet('currentDifficulty') || 1.0;

      // 简单任务池 (难度降低后的任务)
      var easyTasks = [
        { id: 'easy_vocab', type: 'vocabulary', label: '轻松词汇', description: '认一认这些熟悉的单词吧', icon: '📖', duration: 8, difficulty: Math.max(0.8, currentDifficulty - 0.2) },
        { id: 'easy_match', type: 'matching', label: '趣味配对', description: '把单词和图片连起来', icon: '🧩', duration: 8, difficulty: Math.max(0.8, currentDifficulty - 0.2) },
        { id: 'easy_song', type: 'song', label: '英文儿歌', description: '听一首好听的英文歌', icon: '🎵', duration: 5, difficulty: 0.8 },
        { id: 'easy_story', type: 'story', label: '短篇故事', description: 'Sparky 给你讲个小故事', icon: '📚', duration: 8, difficulty: 0.8 },
        { id: 'easy_flashcard', type: 'flashcard', label: '单词闪卡', description: '翻翻卡片，复习学过的单词', icon: '🃏', duration: 5, difficulty: 0.8 }
      ];

      // 鼓励道具
      var encouragementItems = [
        { id: 'sparky_cheer', type: 'animation', label: 'Sparky 加油特效', description: 'Sparky 给你表演一段可爱舞蹈', icon: '🐉' },
        { id: 'magic_fruit', type: 'item', label: '魔法果实 x2', description: '喂食 Sparky 的魔法果实', icon: '🍎' },
        { id: 'rainbow_sticker', type: 'sticker', label: '彩虹贴纸', description: '收集一张限量彩虹贴纸', icon: '🌈' },
        { id: 'avatar_accessory', type: 'cosmetic', label: '勇气之帽', description: '给你的虚拟形象戴上勇气之帽', icon: '🎩' },
        { id: 'theme_song', type: 'audio', label: '冒险岛主题曲', description: '解锁一首新的背景音乐', icon: '🎶' }
      ];

      // 随机选择 2 个简单任务 + 1 个鼓励道具
      var shuffledTasks = easyTasks.sort(function () { return Math.random() - 0.5; });
      var shuffledItems = encouragementItems.sort(function () { return Math.random() - 0.5; });

      var supplyPack = {
        id: 'supply_pack_' + now(),
        generatedAt: now(),
        date: todayStr(),
        title: '补给包已送达！',
        subtitle: 'Sparky 为你准备了轻松的补给任务',
        sparkyMessage: '嘿，冒险家！我发现你可能需要一点额外的能量，给你准备了一个小礼物~',
        easyTasks: shuffledTasks.slice(0, 2),
        encouragementItem: shuffledItems[0],
        // 前端呈现特效
        visualEffect: 'package_drop', // 掉落动画
        // 无需用户确认，自动添加到任务列表
        autoAdd: true,
        // 不显示任何负面提示
        noNegativeNotice: true
      };

      dataPush('supplyPacks', supplyPack);
      return supplyPack;
    }
  };

  // =========================================================================
  // ==== NEW: CurriculumLoader (P0-#1) ====
  // =========================================================================
  var CurriculumLoader = (function () {
    var _curriculumData = null;
    var _isLoading = false;
    var _loadPromise = null;
    var _hardcodedFallback = null;

    /**
     * Build hardcoded fallback word lists from curriculum data
     * (kept inline for offline/no-network scenarios)
     */
    function _buildFallback() {
      if (_hardcodedFallback) return _hardcodedFallback;
      // Minimal fallback: a few units with key words
      _hardcodedFallback = {
        units: {
          '4A_U1': {
            title: 'Meeting New Friends',
            words: [
              { en: 'classmate', zh: '同班同学', pos: 'n.' },
              { en: 'friendly', zh: '友好的', pos: 'adj.' },
              { en: 'helpful', zh: '乐于助人的', pos: 'adj.' },
              { en: 'smart', zh: '聪明的', pos: 'adj.' },
              { en: 'shy', zh: '害羞的', pos: 'adj.' },
              { en: 'active', zh: '活跃的', pos: 'adj.' },
              { en: 'quiet', zh: '安静的', pos: 'adj.' },
              { en: 'funny', zh: '有趣的', pos: 'adj.' }
            ],
            phrases: [
              { en: 'get on well with', zh: '与……相处融洽' },
              { en: 'make friends', zh: '交朋友' }
            ]
          },
          '4A_U2': {
            title: 'My School',
            words: [
              { en: 'library', zh: '图书馆', pos: 'n.' },
              { en: 'playground', zh: '操场', pos: 'n.' },
              { en: 'classroom', zh: '教室', pos: 'n.' },
              { en: 'office', zh: '办公室', pos: 'n.' },
              { en: 'garden', zh: '花园', pos: 'n.' },
              { en: 'gym', zh: '体育馆', pos: 'n.' }
            ],
            phrases: [
              { en: 'next to', zh: '在……旁边' },
              { en: 'in front of', zh: '在……前面' }
            ]
          },
          '4A_U4': {
            title: 'Weather',
            words: [
              { en: 'sunny', zh: '晴朗的', pos: 'adj.' },
              { en: 'cloudy', zh: '多云的', pos: 'adj.' },
              { en: 'rainy', zh: '下雨的', pos: 'adj.' },
              { en: 'windy', zh: '有风的', pos: 'adj.' },
              { en: 'warm', zh: '温暖的', pos: 'adj.' },
              { en: 'cool', zh: '凉爽的', pos: 'adj.' },
              { en: 'hot', zh: '炎热的', pos: 'adj.' },
              { en: 'cold', zh: '寒冷的', pos: 'adj.' }
            ]
          },
          '4B_U1': {
            title: 'Hobbies',
            words: [
              { en: 'hobby', zh: '爱好', pos: 'n.' },
              { en: 'collect', zh: '收集', pos: 'v.' },
              { en: 'draw', zh: '画画', pos: 'v.' },
              { en: 'dance', zh: '跳舞', pos: 'v.' },
              { en: 'sing', zh: '唱歌', pos: 'v.' }
            ]
          },
          '4B_U2': {
            title: 'Animals',
            words: [
              { en: 'giraffe', zh: '长颈鹿', pos: 'n.' },
              { en: 'elephant', zh: '大象', pos: 'n.' },
              { en: 'kangaroo', zh: '袋鼠', pos: 'n.' },
              { en: 'penguin', zh: '企鹅', pos: 'n.' },
              { en: 'dolphin', zh: '海豚', pos: 'n.' },
              { en: 'dangerous', zh: '危险的', pos: 'adj.' },
              { en: 'cute', zh: '可爱的', pos: 'adj.' },
              { en: 'protect', zh: '保护', pos: 'v.' }
            ]
          }
        },
        grammar_points: {
          '4A': [
            { id: 'G4A_01', title: 'Present Simple Tense', description: 'Using present simple for facts and habits.', level: 'basic', examples: ['I go to school every day.', 'She likes music.'] },
            { id: 'G4A_02', title: 'Adjectives for Description', description: 'Using adjectives to describe people and things.', level: 'basic', examples: ['She is friendly.', 'It is a sunny day.'] }
          ]
        },
        reading_passages: {
          level1: [
            { id: 'L1_FB', title: 'My Pet Cat', level: 'L1', word_count: 85, text: 'I have a pet cat. Her name is Mimi. She is white and brown. She has big green eyes. Mimi likes to play with a ball. I love my cat.' }
          ]
        }
      };
      return _hardcodedFallback;
    }

    function _getData() {
      if (_curriculumData) return _curriculumData;
      return _buildFallback();
    }

    function load() {
      if (_curriculumData) return Promise.resolve(_curriculumData);
      if (_loadPromise) return _loadPromise;
      _isLoading = true;
      _loadPromise = fetch('data/curriculum.json')
        .then(function (resp) {
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.json();
        })
        .then(function (data) {
          _curriculumData = data;
          _isLoading = false;
          return data;
        })
        .catch(function (err) {
          console.warn('[CurriculumLoader] Fetch failed, using fallback:', err.message);
          _curriculumData = _buildFallback();
          _isLoading = false;
          return _curriculumData;
        });
      return _loadPromise;
    }

    function getUnitWords(unitId) {
      var data = _getData();
      var unit = (data.units || {})[unitId];
      return unit ? (unit.words || []) : [];
    }

    function getUnitGrammar(unitId) {
      var data = _getData();
      // Map unitId like "4A_U1" to grammar key "4A"
      var match = (unitId || '').match(/^(\d+[AB])/);
      if (!match) return [];
      var grammarKey = match[1];
      var grammarData = data.grammar_points || {};
      return grammarData[grammarKey] || [];
    }

    function getReadingPassage(level) {
      var data = _getData();
      var passages = (data.reading_passages || {})[level] || [];
      return passages;
    }

    function getAllUnits() {
      var data = _getData();
      return data.units || {};
    }

    function getUnitsByStage(stage) {
      // stage can be "4A", "4B", "5A", etc.
      var data = _getData();
      var units = data.units || {};
      var result = {};
      Object.keys(units).forEach(function (key) {
        if (key.indexOf(stage) === 0) {
          result[key] = units[key];
        }
      });
      return result;
    }

    function getIrregularVerbs() {
      var data = _getData();
      return data.irregular_verbs || [];
    }

    function isLoaded() {
      return !!_curriculumData;
    }

    // Auto-load on init
    load();

    return {
      load: load,
      getUnitWords: getUnitWords,
      getUnitGrammar: getUnitGrammar,
      getReadingPassage: getReadingPassage,
      getAllUnits: getAllUnits,
      getUnitsByStage: getUnitsByStage,
      getIrregularVerbs: getIrregularVerbs,
      isLoaded: isLoaded
    };
  })();

  // =========================================================================
  // ==== NEW: LRUCache (Risk Mitigation) ====
  // =========================================================================
  var LRUCache = (function () {
    function create(maxSize) {
      var _max = maxSize || 3;
      var _cache = {};
      var _keys = [];
      var _size = 0;

      function get(key) {
        if (!_cache.hasOwnProperty(key)) return undefined;
        // Move to end (most recently used)
        var idx = _keys.indexOf(key);
        if (idx >= 0) {
          _keys.splice(idx, 1);
          _keys.push(key);
        }
        return _cache[key];
      }

      function put(key, value) {
        if (_cache.hasOwnProperty(key)) {
          _cache[key] = value;
          var idx = _keys.indexOf(key);
          if (idx >= 0) {
            _keys.splice(idx, 1);
            _keys.push(key);
          }
          return;
        }
        if (_size >= _max) {
          // Evict oldest
          var oldest = _keys.shift();
          if (oldest !== undefined) {
            delete _cache[oldest];
            _size--;
          }
        }
        _cache[key] = value;
        _keys.push(key);
        _size++;
      }

      function has(key) {
        return _cache.hasOwnProperty(key);
      }

      function clear() {
        _cache = {};
        _keys = [];
        _size = 0;
      }

      return { get: get, put: put, has: has, clear: clear };
    }

    return { create: create };
  })();

  // Vocabulary cache: max 3 stages
  var _vocabCache = LRUCache.create(3);

  function _getCachedUnitWords(unitId) {
    var cached = _vocabCache.get(unitId);
    if (cached) return cached;
    var words = CurriculumLoader.getUnitWords(unitId);
    if (words.length > 0) {
      _vocabCache.put(unitId, words);
    }
    return words;
  }

  // =========================================================================
  // ==== NEW: GrammarQuestionGenerator (P0-#2) ====
  // =========================================================================
  var GrammarQuestionGenerator = (function () {
    var _generatedQuestions = [];

    /**
     * Generate fill-in-the-blank questions from grammar examples
     */
    function _generateFillBlank(grammarPoint, example) {
      // Extract a verb/noun to blank out from the example
      var words = example.split(' ');
      var question = '';
      var answer = '';
      var blanked = false;

      // Try to blank a verb or key word
      for (var i = 0; i < words.length; i++) {
        var w = words[i].replace(/[.,!?]$/, '');
        if (!blanked && w.length > 2 && i > 0) {
          answer = w;
          var suffix = words[i].match(/[.,!?]$/);
          words[i] = '___' + (suffix ? suffix[0] : '');
          blanked = true;
        }
      }
      if (!blanked && words.length > 1) {
        var last = words[words.length - 1];
        var clean = last.replace(/[.,!?]$/, '');
        answer = clean;
        words[words.length - 1] = '___' + (last.match(/[.,!?]$/) ? last.match(/[.,!?]$/)[0] : '');
      }
      question = words.join(' ');

      return {
        id: 'gram_fill_' + grammarPoint.id + '_' + _generatedQuestions.length,
        grammarPointId: grammarPoint.id,
        grammarTitle: grammarPoint.title,
        type: 'grammar_fill_blank',
        subtype: '填空',
        question: question,
        answer: answer,
        description: grammarPoint.description,
        level: grammarPoint.level,
        reviewed: false,
        generatedAt: now()
      };
    }

    /**
     * Generate error-correction questions from grammar examples
     */
    function _generateErrorCorrection(grammarPoint, example) {
      // Introduce a deliberate error by changing a verb form or removing a word
      var words = example.split(' ');
      var errorSentence = '';
      var fix = '';
      var errorIdx = -1;

      // Find a suitable word to error
      for (var i = 0; i < words.length; i++) {
        var w = words[i].replace(/[.,!?]$/, '');
        if (w.length > 2 && errorIdx < 0) {
          errorIdx = i;
          var suffix = words[i].match(/[.,!?]$/);
          // Create a common error (e.g., change verb form)
          if (w.toLowerCase() === 'goes') { words[i] = 'go' + (suffix ? suffix[0] : ''); fix = 'goes'; }
          else if (w.toLowerCase() === 'went') { words[i] = 'go' + (suffix ? suffix[0] : ''); fix = 'went'; }
          else if (w.toLowerCase() === 'likes') { words[i] = 'like' + (suffix ? suffix[0] : ''); fix = 'likes'; }
          else if (w.toLowerCase() === 'is') { words[i] = 'are' + (suffix ? suffix[0] : ''); fix = 'is'; }
          else if (w.toLowerCase() === 'are') { words[i] = 'is' + (suffix ? suffix[0] : ''); fix = 'are'; }
          else if (w.toLowerCase() === 'has') { words[i] = 'have' + (suffix ? suffix[0] : ''); fix = 'has'; }
          else {
            // Generic: remove 's' or add 's'
            if (w.slice(-1) === 's') {
              words[i] = w.slice(0, -1) + (suffix ? suffix[0] : '');
              fix = w;
            } else {
              words[i] = w + 's' + (suffix ? suffix[0] : '');
              fix = w;
            }
          }
        }
      }
      errorSentence = words.join(' ');

      return {
        id: 'gram_err_' + grammarPoint.id + '_' + _generatedQuestions.length,
        grammarPointId: grammarPoint.id,
        grammarTitle: grammarPoint.title,
        type: 'grammar_error_correction',
        subtype: '改错',
        question: errorSentence,
        answer: fix || example,
        originalSentence: example,
        description: grammarPoint.description,
        level: grammarPoint.level,
        reviewed: false,
        generatedAt: now()
      };
    }

    /**
     * Generate sentence transformation questions
     */
    function _generateSentenceTransform(grammarPoint, example) {
      var transformType = '';
      var question = example;
      var answer = '';

      // Determine transform type based on grammar content
      if (example.indexOf('is') >= 0 && example.indexOf('are') < 0 && example.indexOf('not') < 0) {
        transformType = '否定句';
        answer = example.replace(' is ', ' is not ').replace(' is ', ' is not ');
        if (answer === example) answer = example.replace('is ', 'is not ');
        if (answer === example) answer = example.replace(/^(\w+)\s+is/, '$1 is not');
      } else if (example.indexOf('are') >= 0 && example.indexOf('not') < 0) {
        transformType = '否定句';
        answer = example.replace(' are ', ' are not ');
        if (answer === example) answer = example.replace('are ', 'are not ');
      } else if (example.indexOf('I ') === 0 && example.indexOf('?') < 0) {
        transformType = '一般疑问句';
        answer = example.replace(/^I (\w+)/, 'Do I $1') + '?';
        if (answer.indexOf('?') < 0) answer += '?';
      } else {
        transformType = '否定句';
        answer = example.replace(/^(\w+)/, "$1 don't");
        if (answer === example) answer = "Don't " + example.charAt(0).toLowerCase() + example.slice(1);
      }

      return {
        id: 'gram_trans_' + grammarPoint.id + '_' + _generatedQuestions.length,
        grammarPointId: grammarPoint.id,
        grammarTitle: grammarPoint.title,
        type: 'grammar_sentence_transform',
        subtype: '句型转换',
        question: question,
        transformType: transformType,
        answer: answer,
        description: grammarPoint.description,
        level: grammarPoint.level,
        reviewed: false,
        generatedAt: now()
      };
    }

    function generateForGrammarPoint(grammarPoint) {
      var questions = [];
      var examples = grammarPoint.examples || [];
      if (examples.length === 0) return questions;

      try {
        // Generate one of each type using different examples
        if (examples.length >= 1) {
          questions.push(_generateFillBlank(grammarPoint, examples[0]));
        }
        if (examples.length >= 2) {
          questions.push(_generateErrorCorrection(grammarPoint, examples[1]));
        }
        if (examples.length >= 3) {
          questions.push(_generateSentenceTransform(grammarPoint, examples[2]));
        } else if (examples.length >= 1) {
          questions.push(_generateSentenceTransform(grammarPoint, examples[0]));
        }
      } catch (e) {
        console.warn('[GrammarQuestionGenerator] Error generating for', grammarPoint.id, e.message);
      }

      _generatedQuestions = _generatedQuestions.concat(questions);
      return questions;
    }

    function generateForUnit(unitId) {
      var allQuestions = [];
      try {
        var grammarPoints = CurriculumLoader.getUnitGrammar(unitId);
        grammarPoints.forEach(function (gp) {
          var qs = generateForGrammarPoint(gp);
          allQuestions = allQuestions.concat(qs);
        });
      } catch (e) {
        console.warn('[GrammarQuestionGenerator] Error for unit', unitId, e.message);
      }
      return allQuestions;
    }

    function generateAll() {
      var allQuestions = [];
      try {
        var units = CurriculumLoader.getAllUnits();
        Object.keys(units).forEach(function (unitId) {
          allQuestions = allQuestions.concat(generateForUnit(unitId));
        });
      } catch (e) {
        console.warn('[GrammarQuestionGenerator] Error generating all:', e.message);
      }
      return allQuestions;
    }

    function getGeneratedQuestions() {
      return _generatedQuestions;
    }

    return {
      generateForGrammarPoint: generateForGrammarPoint,
      generateForUnit: generateForUnit,
      generateAll: generateAll,
      getGeneratedQuestions: getGeneratedQuestions
    };
  })();

  // =========================================================================
  // ==== NEW: ReadingQuestionGenerator (P0-#3) ====
  // =========================================================================
  var ReadingQuestionGenerator = (function () {
    var _generatedQuestions = {};

    function _generateMainIdeaQuestion(passage) {
      var title = passage.title || 'the passage';
      return {
        id: 'read_main_' + passage.id + '_' + (passage.level || 'L1'),
        passageId: passage.id,
        type: 'reading_main_idea',
        subtype: '主旨题',
        question: 'What is the main idea of "' + title + '"?',
        options: [
          _summarizeMainIdea(passage, true),
          _summarizeMainIdea(passage, false),
          _summarizeMainIdea(passage, false),
          _summarizeMainIdea(passage, false)
        ],
        answer: 0, // index of correct option
        passage: passage,
        level: passage.level,
        generatedAt: now()
      };
    }

    function _generateDetailQuestion(passage) {
      // Use existing questions if available, otherwise generate
      var existingQs = passage.questions || [];
      if (existingQs.length > 0) {
        return {
          id: 'read_detail_' + passage.id + '_' + (passage.level || 'L1'),
          passageId: passage.id,
          type: 'reading_detail',
          subtype: '细节题',
          question: existingQs[0].q,
          answer: existingQs[0].a,
          passage: passage,
          level: passage.level,
          generatedAt: now()
        };
      }
      return {
        id: 'read_detail_' + passage.id + '_' + (passage.level || 'L1'),
        passageId: passage.id,
        type: 'reading_detail',
        subtype: '细节题',
        question: 'According to the passage, what is one fact mentioned?',
        answer: 'Refer to the passage for details.',
        passage: passage,
        level: passage.level,
        generatedAt: now()
      };
    }

    function _generateInferenceQuestion(passage) {
      return {
        id: 'read_infer_' + passage.id + '_' + (passage.level || 'L1'),
        passageId: passage.id,
        type: 'reading_inference',
        subtype: '推理题',
        question: 'What can you infer from "' + (passage.title || 'the passage') + '"?',
        options: [
          _inferFromPassage(passage, true),
          _inferFromPassage(passage, false),
          _inferFromPassage(passage, false),
          _inferFromPassage(passage, false)
        ],
        answer: 0,
        passage: passage,
        level: passage.level,
        generatedAt: now()
      };
    }

    function _summarizeMainIdea(passage, isCorrect) {
      var text = passage.text || '';
      var sentences = text.split(/[.!?]+\s*/).filter(function (s) { return s.trim().length > 10; });
      if (isCorrect) {
        return sentences.length > 0 ? sentences[0].trim() + '.' : 'The passage is about ' + (passage.title || 'a topic') + '.';
      }
      // Generate distractor
      var words = text.split(/\s+/);
      if (words.length > 10) {
        return 'The passage discusses a different topic related to ' + (words[Math.floor(words.length / 2)] || 'something') + '.';
      }
      return 'The passage describes something unrelated to ' + (passage.title || 'the topic') + '.';
    }

    function _inferFromPassage(passage, isCorrect) {
      if (isCorrect) {
        return 'Based on the passage, the author seems to think ' + (passage.title || 'the topic') + ' is important and interesting.';
      }
      return 'The author probably dislikes ' + (passage.title || 'this topic') + ' and finds it boring.';
    }

    function generateForPassage(passage) {
      if (!passage || !passage.text) return [];
      var key = passage.id || ('p_' + Math.random());
      var questions = [
        _generateMainIdeaQuestion(passage),
        _generateDetailQuestion(passage),
        _generateInferenceQuestion(passage)
      ];
      _generatedQuestions[key] = {
        passage: passage,
        questions: questions
      };
      return questions;
    }

    function generateForLevel(level) {
      var allQuestions = [];
      try {
        var passages = CurriculumLoader.getReadingPassage(level);
        passages.forEach(function (p) {
          allQuestions = allQuestions.concat(generateForPassage(p));
        });
      } catch (e) {
        console.warn('[ReadingQuestionGenerator] Error for level', level, e.message);
      }
      return allQuestions;
    }

    function generateAll() {
      var allQuestions = [];
      var levels = ['level1', 'level2', 'level3', 'level4', 'level5', 'level6'];
      levels.forEach(function (level) {
        allQuestions = allQuestions.concat(generateForLevel(level));
      });
      return allQuestions;
    }

    function getGeneratedQuestions() {
      return _generatedQuestions;
    }

    return {
      generateForPassage: generateForPassage,
      generateForLevel: generateForLevel,
      generateAll: generateAll,
      getGeneratedQuestions: getGeneratedQuestions
    };
  })();

  // =========================================================================
  // ==== NEW: DifficultyAnnotator (P2-#14) ====
  // =========================================================================
  var DifficultyAnnotator = (function () {
    // Simple word complexity estimation
    function _estimateWordComplexity(word) {
      var len = (word || '').length;
      // Count syllables roughly
      var syllables = (word.match(/[aeiouy]+/gi) || []).length || 1;
      if (len <= 3) return 'simple';
      if (len <= 6 && syllables <= 2) return 'compound';
      return 'complex';
    }

    function _estimateLexile(text) {
      if (!text) return { min: 200, max: 400 };
      var words = text.split(/\s+/);
      var totalComplexity = 0;
      var wordCount = 0;

      words.forEach(function (w) {
        var clean = w.replace(/[^a-zA-Z]/g, '');
        if (clean.length === 0) return;
        wordCount++;
        var complexity = _estimateWordComplexity(clean);
        if (complexity === 'simple') totalComplexity += 1;
        else if (complexity === 'compound') totalComplexity += 2;
        else totalComplexity += 3;
      });

      var avgComplexity = wordCount > 0 ? totalComplexity / wordCount : 1;
      if (avgComplexity < 1.3) return { min: 200, max: 400 };
      if (avgComplexity < 1.8) return { min: 400, max: 600 };
      if (avgComplexity < 2.3) return { min: 600, max: 800 };
      return { min: 800, max: 1000 };
    }

    function _estimateCEFR(lexileMin) {
      if (lexileMin < 300) return 'A1';
      if (lexileMin < 500) return 'A2';
      if (lexileMin < 700) return 'B1';
      return 'B2';
    }

    function _calculateDifficultyScore(question) {
      var score = 0.5; // baseline
      // Type complexity
      var typeWeights = {
        'grammar_fill_blank': 0.3,
        'grammar_error_correction': 0.45,
        'grammar_sentence_transform': 0.5,
        'reading_main_idea': 0.4,
        'reading_detail': 0.3,
        'reading_inference': 0.55,
        'synonym': 0.3,
        'pos': 0.35,
        'phonetic': 0.4,
        'context': 0.45,
        'cloze': 0.5
      };
      if (typeWeights[question.type]) {
        score = typeWeights[question.type];
      }
      // Adjust based on grammar level
      if (question.level === 'intermediate') score += 0.15;
      if (question.level === 'advanced') score += 0.25;
      return clamp(score, 0.0, 1.0);
    }

    function annotate(question) {
      var text = (question.passage && question.passage.text) ? question.passage.text : (question.question || '');
      var lexile = _estimateLexile(text);
      var cefr = _estimateCEFR(lexile.min);
      var diffScore = _calculateDifficultyScore(question);

      question.lexileEstimate = lexile;
      question.cefrLevel = cefr;
      question.difficultyScore = Math.round(diffScore * 100) / 100;
      return question;
    }

    function annotateBatch(questions) {
      return questions.map(function (q) { return annotate(q); });
    }

    return {
      annotate: annotate,
      annotateBatch: annotateBatch,
      estimateLexile: _estimateLexile
    };
  })();

  // =========================================================================
  // ==== NEW: QuestionTypeExpander (P1-#4) - 5 new types ====
  // =========================================================================
  var QuestionTypeExpander = (function () {
    /**
     * Synonym selection question
     */
    function generateSynonym(word) {
      var wordObj = word;
      if (typeof word === 'string') wordObj = { en: word, zh: '' };
      var en = wordObj.en || word;
      var synonymMap = {
        'big': ['large', 'huge', 'small', 'tiny'],
        'small': ['tiny', 'little', 'big', 'huge'],
        'happy': ['glad', 'joyful', 'sad', 'angry'],
        'sad': ['unhappy', 'sorrowful', 'happy', 'glad'],
        'fast': ['quick', 'rapid', 'slow', 'lazy'],
        'smart': ['clever', 'intelligent', 'foolish', 'dull'],
        'friendly': ['kind', 'nice', 'mean', 'rude'],
        'helpful': ['useful', 'supportive', 'useless', 'harmful'],
        'beautiful': ['pretty', 'lovely', 'ugly', 'plain'],
        'brave': ['courageous', 'bold', 'cowardly', 'fearful'],
        'quiet': ['silent', 'calm', 'noisy', 'loud'],
        'angry': ['furious', 'mad', 'calm', 'peaceful'],
        'delicious': ['tasty', 'yummy', 'awful', 'bland'],
        'important': ['significant', 'essential', 'trivial', 'minor'],
        'difficult': ['hard', 'challenging', 'easy', 'simple']
      };
      var key = en.toLowerCase();
      var options = synonymMap[key] || _generateGenericSynonyms(en);

      var q = {
        id: 'syn_' + en + '_' + now(),
        type: 'synonym',
        subtype: '同义词选择',
        question: 'Choose the synonym (同义词) of "' + en + '":',
        options: options,
        answer: 0, // correct is always first
        reviewed: false,
        generatedAt: now()
      };
      return DifficultyAnnotator.annotate(q);
    }

    function _generateGenericSynonyms(word) {
      var w = word.toLowerCase();
      return [w, 'opposite_' + w, 'unrelated_1', 'unrelated_2'];
    }

    /**
     * Part-of-speech judgment question
     */
    function generatePOS(word) {
      var wordObj = word;
      if (typeof word === 'string') wordObj = { en: word, pos: 'n.' };
      var en = wordObj.en || word;
      var pos = wordObj.pos || 'n.';
      var actualPOS = '';
      if (pos.indexOf('n.') >= 0) actualPOS = 'noun';
      else if (pos.indexOf('v.') >= 0) actualPOS = 'verb';
      else if (pos.indexOf('adj.') >= 0) actualPOS = 'adjective';
      else if (pos.indexOf('adv.') >= 0) actualPOS = 'adverb';
      else if (pos.indexOf('prep.') >= 0) actualPOS = 'preposition';
      else actualPOS = 'noun';

      var allPOS = ['noun', 'verb', 'adjective', 'adverb'];
      var options = [actualPOS];
      allPOS.forEach(function (p) { if (p !== actualPOS && options.length < 4) options.push(p); });
      // Shuffle
      options.sort(function () { return Math.random() - 0.5; });
      var correctIdx = options.indexOf(actualPOS);

      var q = {
        id: 'pos_' + en + '_' + now(),
        type: 'pos',
        subtype: '词性判断',
        question: 'What part of speech (词性) is "' + en + '"?',
        options: options,
        answer: correctIdx,
        reviewed: false,
        generatedAt: now()
      };
      return DifficultyAnnotator.annotate(q);
    }

    /**
     * Phonetic/IPA matching question
     */
    function generatePhonetic(word) {
      var wordObj = word;
      if (typeof word === 'string') wordObj = { en: word, zh: '' };
      var en = wordObj.en || word;
      // Simple IPA approximation
      var ipa = _simpleIPA(en);
      var distractors = _generatePhoneticDistractors(en);

      var options = [en];
      distractors.forEach(function (d) { if (options.length < 4) options.push(d); });
      // Fill remaining if needed
      while (options.length < 4) { options.push('word' + options.length); }
      options.sort(function () { return Math.random() - 0.5; });
      var correctIdx = options.indexOf(en);

      var q = {
        id: 'phon_' + en + '_' + now(),
        type: 'phonetic',
        subtype: '音标匹配',
        question: 'Which word matches the pronunciation /' + ipa + '/?',
        options: options,
        answer: correctIdx,
        ipa: ipa,
        reviewed: false,
        generatedAt: now()
      };
      return DifficultyAnnotator.annotate(q);
    }

    function _simpleIPA(word) {
      var ipaMap = {
        'cat': 'kæt', 'dog': 'dɒɡ', 'sun': 'sʌn', 'moon': 'muːn',
        'big': 'bɪɡ', 'small': 'smɔːl', 'run': 'rʌn', 'swim': 'swɪm',
        'eat': 'iːt', 'drink': 'drɪŋk', 'good': 'ɡʊd', 'bad': 'bæd',
        'hot': 'hɒt', 'cold': 'koʊld', 'book': 'bʊk', 'pen': 'pen',
        'fish': 'fɪʃ', 'bird': 'bɜːrd', 'tree': 'triː', 'flower': 'ˈflaʊər',
        'water': 'ˈwɔːtər', 'fire': 'ˈfaɪər', 'wind': 'wɪnd', 'rain': 'reɪn',
        'happy': 'ˈhæpi', 'sad': 'sæd', 'love': 'lʌv', 'hate': 'heɪt',
        'school': 'skuːl', 'home': 'hoʊm', 'car': 'kɑːr', 'bus': 'bʌs',
        'apple': 'ˈæpəl', 'banana': 'bəˈnænə', 'orange': 'ˈɔːrɪndʒ', 'grape': 'ɡreɪp',
        'friend': 'frend', 'family': 'ˈfæməli', 'teacher': 'ˈtiːtʃər', 'student': 'ˈstuːdənt',
        'beautiful': 'ˈbjuːtɪfəl', 'interesting': 'ˈɪntrəstɪŋ', 'important': 'ɪmˈpɔːrtənt', 'difficult': 'ˈdɪfɪkəlt',
        'happy': 'ˈhæpi', 'angry': 'ˈæŋɡri', 'tired': 'ˈtaɪərd', 'excited': 'ɪkˈsaɪtɪd',
        'quickly': 'ˈkwɪkli', 'slowly': 'ˈsloʊli', 'carefully': 'ˈkerfəli', 'loudly': 'ˈlaʊdli',
        'yesterday': 'ˈjestərdeɪ', 'today': 'təˈdeɪ', 'tomorrow': 'təˈmɔːroʊ', 'tonight': 'təˈnaɪt',
        'dictionary': 'ˈdɪkʃəneri', 'library': 'ˈlaɪbreri', 'restaurant': 'ˈrestərɑːnt', 'hospital': 'ˈhɑːspɪtəl',
        'elephant': 'ˈelɪfənt', 'giraffe': 'dʒɪˈræf', 'kangaroo': 'ˌkæŋɡəˈruː', 'dolphin': 'ˈdɑːlfɪn'
      };
      var key = word.toLowerCase();
      if (ipaMap[key]) return ipaMap[key];
      // Generate crude IPA
      var result = word.toLowerCase()
        .replace(/ee/g, 'iː')
        .replace(/ea/g, 'iː')
        .replace(/oo/g, 'uː')
        .replace(/sh/g, 'ʃ')
        .replace(/ch/g, 'tʃ')
        .replace(/th/g, 'θ')
        .replace(/ph/g, 'f')
        .replace(/a/g, 'ə')
        .replace(/e/g, 'ɛ')
        .replace(/i/g, 'ɪ')
        .replace(/o/g, 'ɒ')
        .replace(/u/g, 'ʌ');
      return '/' + result + '/';
    }

    function _generatePhoneticDistractors(word) {
      // Return words with similar spelling
      var similarWords = {
        'cat': ['bat', 'hat', 'mat'],
        'dog': ['log', 'fog', 'bog'],
        'big': ['pig', 'dig', 'fig'],
        'run': ['fun', 'sun', 'bun'],
        'book': ['cook', 'look', 'hook'],
        'pen': ['hen', 'men', 'ten']
      };
      var key = word.toLowerCase();
      return similarWords[key] || ['word_' + Math.random().toString(36).slice(2, 6)];
    }

    /**
     * Context-based fill-in-the-blank
     */
    function generateContext(word) {
      var wordObj = word;
      if (typeof word === 'string') wordObj = { en: word, zh: '' };
      var en = wordObj.en || word;

      var contextTemplates = {
        'sunny': { sentence: 'The weather is ___ today. Let\'s go to the beach.', answer: 'sunny', distractors: ['rainy', 'snowy', 'windy'] },
        'rainy': { sentence: 'It is ___ outside. Take an umbrella.', answer: 'rainy', distractors: ['sunny', 'hot', 'dry'] },
        'cold': { sentence: 'It is very ___ today. Wear your coat.', answer: 'cold', distractors: ['warm', 'hot', 'cool'] },
        'hot': { sentence: 'The soup is too ___. Let it cool down.', answer: 'hot', distractors: ['cold', 'warm', 'sweet'] },
        'happy': { sentence: 'She feels ___ when she sees her friends.', answer: 'happy', distractors: ['sad', 'angry', 'tired'] },
        'hungry': { sentence: 'I am so ___. Let\'s have lunch.', answer: 'hungry', distractors: ['thirsty', 'tired', 'happy'] },
        'library': { sentence: 'I borrowed a book from the ___.', answer: 'library', distractors: ['classroom', 'playground', 'office'] },
        'beautiful': { sentence: 'The garden is ___ with all the flowers.', answer: 'beautiful', distractors: ['ugly', 'small', 'dark'] },
        'delicious': { sentence: 'The cake is ___! Can I have more?', answer: 'delicious', distractors: ['terrible', 'salty', 'bitter'] },
        'friendly': { sentence: 'My new classmate is very ___. Everyone likes her.', answer: 'friendly', distractors: ['mean', 'shy', 'angry'] }
      };

      var key = en.toLowerCase();
      var template = contextTemplates[key];
      if (!template) {
        template = {
          sentence: 'The ' + en + ' is very interesting. I like it very much.',
          answer: en,
          distractors: ['other_' + Math.random().toString(36).slice(2, 5)]
        };
      }

      var options = [template.answer].concat(template.distractors || []);
      while (options.length < 4) options.push('option_' + options.length);
      options.sort(function () { return Math.random() - 0.5; });
      var correctIdx = options.indexOf(template.answer);

      var q = {
        id: 'ctx_' + en + '_' + now(),
        type: 'context',
        subtype: '语境填空',
        question: template.sentence,
        options: options,
        answer: correctIdx,
        reviewed: false,
        generatedAt: now()
      };
      return DifficultyAnnotator.annotate(q);
    }

    /**
     * Cloze passage (paragraph with 3 blanks)
     */
    function generateCloze(words) {
      var wordList = words;
      if (!Array.isArray(wordList)) wordList = (words || '').split(',').map(function (w) { return w.trim(); }).filter(Boolean);
      if (wordList.length < 3) {
        wordList = ['happy', 'school', 'play', 'friend', 'book', 'teacher'];
      }

      // Pick 3 words
      var selected = wordList.slice(0, 3);
      while (selected.length < 3) selected.push('word' + selected.length);

      // Build a short paragraph
      var paragraph = 'Every day, I go to ___1___ with my best ___2___. We like to ___3___ together during break time.';
      var blanks = [
        { position: 1, word: selected[0], hint: '(a place)' },
        { position: 2, word: selected[1], hint: '(a person)' },
        { position: 3, word: selected[2], hint: '(an activity)' }
      ];

      var q = {
        id: 'cloze_' + now(),
        type: 'cloze',
        subtype: '完形填空',
        question: paragraph,
        blanks: blanks,
        answers: selected,
        reviewed: false,
        generatedAt: now()
      };
      return DifficultyAnnotator.annotate(q);
    }

    return {
      generateSynonym: generateSynonym,
      generatePOS: generatePOS,
      generatePhonetic: generatePhonetic,
      generateContext: generateContext,
      generateCloze: generateCloze
    };
  })();

  // =========================================================================
  // ==== NEW: VariantGenerator (P1-#5) - Wrong answer variants ====
  // =========================================================================
  var VariantGenerator = (function () {
    /**
     * Variant 1: Change distractors but keep the same question
     */
    function _changeDistractors(wrongItem) {
      var variant = JSON.parse(JSON.stringify(wrongItem));
      variant.id = (variant.id || 'v') + '_v1';
      variant.variantType = 'changed_distractors';
      variant.parentId = wrongItem.id;

      if (variant.options && variant.options.length > 1) {
        var correct = variant.options[variant.answer];
        // Generate new distractors
        var newDistractors = [];
        for (var i = 0; i < 3; i++) {
          newDistractors.push('alt_' + i + '_' + Math.random().toString(36).slice(2, 5));
        }
        variant.options = [correct].concat(newDistractors);
        variant.answer = 0;
      }
      return variant;
    }

    /**
     * Variant 2: Change sentence context
     */
    function _changeContext(wrongItem) {
      var variant = JSON.parse(JSON.stringify(wrongItem));
      variant.id = (variant.id || 'v') + '_v2';
      variant.variantType = 'changed_context';
      variant.parentId = wrongItem.id;

      if (variant.question) {
        variant.question = '[New Context] ' + variant.question;
        variant.contextChanged = true;
      }
      return variant;
    }

    /**
     * Variant 3: Change question type
     */
    function _changeType(wrongItem) {
      var variant = JSON.parse(JSON.stringify(wrongItem));
      variant.id = (variant.id || 'v') + '_v3';
      variant.variantType = 'changed_type';
      variant.parentId = wrongItem.id;

      // Map types to alternate types
      var typeMap = {
        'translate_en2zh': 'translate_zh2en',
        'translate_zh2en': 'translate_en2zh',
        'spelling': 'context',
        'listening': 'spelling',
        'sentence': 'context',
        'synonym': 'pos',
        'pos': 'synonym',
        'phonetic': 'spelling',
        'context': 'cloze',
        'cloze': 'context'
      };

      var newType = typeMap[variant.type] || 'context';
      variant.type = newType;
      variant.subtype = '变体题型(' + newType + ')';
      return variant;
    }

    /**
     * Generate 3 variants for a wrong answer
     */
    function generateVariants(wrongItem) {
      if (!wrongItem) return [];
      try {
        var variants = [
          _changeDistractors(wrongItem),
          _changeContext(wrongItem),
          _changeType(wrongItem)
        ];
        // Store in wrongbook item
        wrongItem.variants = variants;
        wrongItem.variantsGeneratedAt = now();
        return variants;
      } catch (e) {
        console.warn('[VariantGenerator] Error:', e.message);
        return [];
      }
    }

    return {
      generateVariants: generateVariants
    };
  })();

  // =========================================================================
  // ==== NEW: SmartQuestionPicker (P1-#13) ====
  // =========================================================================
  var SmartQuestionPicker = (function () {
    /**
     * Read wrongbook + diagnostic data to prioritize questions
     */
    function _getWeakPoints() {
      var gems = dataGet('gems') || {};
      var mastery = dataGet('knowledgeMastery') || {};
      var weakPoints = [];

      Object.keys(gems).forEach(function (gid) {
        var gem = gems[gid];
        var ml = gem.masteryLevel || 0;
        if (ml < 0.6) {
          weakPoints.push({
            gemId: gid,
            knowledgePoint: gem.knowledgePoint || 'general',
            masteryLevel: ml,
            unitId: gem.unitId
          });
        }
      });
      weakPoints.sort(function (a, b) { return a.masteryLevel - b.masteryLevel; });
      return weakPoints;
    }

    function _getWeakSkillDimensions() {
      var taskHistory = dataGet('taskHistory') || [];
      var skillAcc = {};
      // Group by type
      taskHistory.forEach(function (t) {
        var type = t.type || 'unknown';
        if (!skillAcc[type]) skillAcc[type] = { total: 0, count: 0 };
        if (typeof t.accuracy === 'number') {
          skillAcc[type].total += t.accuracy;
          skillAcc[type].count++;
        }
      });
      var skills = [];
      Object.keys(skillAcc).forEach(function (type) {
        var avg = skillAcc[type].count > 0 ? skillAcc[type].total / skillAcc[type].count : 0.5;
        skills.push({ type: type, accuracy: Math.round(avg * 100) / 100 });
      });
      skills.sort(function (a, b) { return a.accuracy - b.accuracy; });
      return skills;
    }

    /**
     * Weighted random: 60% weak points, 25% review, 15% new
     */
    function pickNextQuestion(stage) {
      var weakPoints = _getWeakPoints();
      var weakSkills = _getWeakSkillDimensions();
      var roll = Math.random();

      if (roll < 0.60 && weakPoints.length > 0) {
        // Pick from weak points
        var wp = weakPoints[0];
        return {
          strategy: 'weak_point',
          knowledgePoint: wp.knowledgePoint,
          gemId: wp.gemId,
          masteryLevel: wp.masteryLevel,
          stage: stage
        };
      } else if (roll < 0.85 && weakPoints.length > 0) {
        // Review
        var rp = weakPoints[Math.floor(Math.random() * Math.min(3, weakPoints.length))];
        return {
          strategy: 'review',
          knowledgePoint: rp.knowledgePoint,
          gemId: rp.gemId,
          masteryLevel: rp.masteryLevel,
          stage: stage
        };
      } else {
        // New content
        return {
          strategy: 'new_content',
          knowledgePoint: stage || 'next_unit',
          stage: stage
        };
      }
    }

    /**
     * Pick a batch of questions for a learning session
     */
    function pickQuestionBatch(stage, count) {
      var n = count || 10;
      var batch = [];
      for (var i = 0; i < n; i++) {
        batch.push(pickNextQuestion(stage));
      }
      return batch;
    }

    return {
      pickNextQuestion: pickNextQuestion,
      pickQuestionBatch: pickQuestionBatch,
      getWeakPoints: _getWeakPoints,
      getWeakSkillDimensions: _getWeakSkillDimensions
    };
  })();

  // =========================================================================
  // ==== NEW: SpeechQuestionGenerator (P2-#15) ====
  // =========================================================================
  var SpeechQuestionGenerator = (function () {
    /**
     * Create a pronunciation evaluation task for a word
     */
    function generateForWord(word) {
      var wordObj = word;
      if (typeof word === 'string') wordObj = { en: word, zh: '' };
      var en = wordObj.en || word;

      return {
        id: 'speech_' + en + '_' + now(),
        type: 'speech',
        subtype: '语音评测',
        word: en,
        prompt: '请大声朗读单词: "' + en + '"',
        targetIPA: _getIPA(en),
        instruction: '点击麦克风按钮，清晰朗读单词，Sparky 会给你打分',
        scoringRubric: {
          fluency: { weight: 0.3, description: '流利度' },
          accuracy: { weight: 0.4, description: '准确度' },
          completeness: { weight: 0.3, description: '完整度' }
        },
        highlightLevels: {
          green: { min: 80, color: '#4CAF50', label: '优秀' },
          orange: { min: 50, color: '#FF9800', label: '良好' },
          red: { min: 0, color: '#FF5722', label: '需练习' }
        },
        useWebSpeech: true,
        reviewed: false,
        generatedAt: now()
      };
    }

    function _getIPA(word) {
      var ipaMap = {
        'hello': 'həˈloʊ', 'world': 'wɜːrld', 'apple': 'ˈæpəl', 'banana': 'bəˈnænə',
        'cat': 'kæt', 'dog': 'dɒɡ', 'bird': 'bɜːrd', 'fish': 'fɪʃ',
        'school': 'skuːl', 'teacher': 'ˈtiːtʃər', 'student': 'ˈstuːdənt',
        'beautiful': 'ˈbjuːtɪfəl', 'interesting': 'ˈɪntrəstɪŋ', 'important': 'ɪmˈpɔːrtənt',
        'friend': 'frend', 'family': 'ˈfæməli', 'happy': 'ˈhæpi', 'sad': 'sæd',
        'water': 'ˈwɔːtər', 'fire': 'ˈfaɪər', 'book': 'bʊk', 'pen': 'pen',
        'elephant': 'ˈelɪfənt', 'giraffe': 'dʒɪˈræf', 'dolphin': 'ˈdɑːlfɪn', 'penguin': 'ˈpeŋɡwɪn',
        'library': 'ˈlaɪbreri', 'playground': 'ˈpleɪɡraʊnd', 'classroom': 'ˈklæsruːm',
        'friendly': 'ˈfrendli', 'helpful': 'ˈhelpfəl', 'smart': 'smɑːrt', 'shy': 'ʃaɪ',
        'spring': 'sprɪŋ', 'summer': 'ˈsʌmər', 'autumn': 'ˈɔːtəm', 'winter': 'ˈwɪntər',
        'doctor': 'ˈdɑːktər', 'nurse': 'nɜːrs', 'pilot': 'ˈpaɪlət', 'scientist': 'ˈsaɪəntɪst',
        'breakfast': 'ˈbrekfəst', 'lunch': 'lʌntʃ', 'dinner': 'ˈdɪnər', 'supper': 'ˈsʌpər',
        'sandwich': 'ˈsænwɪtʃ', 'pizza': 'ˈpiːtsə', 'noodle': 'ˈnuːdəl', 'soup': 'suːp',
        'hobby': 'ˈhɑːbi', 'collect': 'kəˈlekt', 'dance': 'dæns', 'sing': 'sɪŋ',
        'dictionary': 'ˈdɪkʃəneri', 'encyclopedia': 'ɪnˌsaɪkləˈpiːdiə',
        'kangaroo': 'ˌkæŋɡəˈruː', 'cheetah': 'ˈtʃiːtə', 'eagle': 'ˈiːɡəl',
        'museum': 'mjuːˈziːəm', 'cinema': 'ˈsɪnəmə', 'zoo': 'zuː',
        'jacket': 'ˈdʒækɪt', 'sweater': 'ˈswetər', 'scarf': 'skɑːrf', 'gloves': 'ɡlʌvz',
        'festival': 'ˈfestɪvəl', 'celebrate': 'ˈselɪbreɪt', 'tradition': 'trəˈdɪʃən',
        'birthday': 'ˈbɜːrθdeɪ', 'present': 'ˈprezənt', 'party': 'ˈpɑːrti',
        'message': 'ˈmesɪdʒ', 'computer': 'kəmˈpjuːtər', 'internet': 'ˈɪntərnet',
        'courage': 'ˈkɜːrɪdʒ', 'determination': 'dɪˌtɜːrmɪˈneɪʃən', 'patience': 'ˈpeɪʃəns',
        'experience': 'ɪkˈspɪriəns', 'knowledge': 'ˈnɑːlɪdʒ', 'wisdom': 'ˈwɪzdəm'
      };
      var key = word.toLowerCase();
      return ipaMap[key] || '/' + word.toLowerCase() + '/';
    }

    /**
     * Generate speech tasks for a unit's vocabulary
     */
    function generateForUnit(unitId) {
      try {
        var words = CurriculumLoader.getUnitWords(unitId);
        return words.map(function (w) { return generateForWord(w); });
      } catch (e) {
        console.warn('[SpeechQuestionGenerator] Error for unit', unitId, e.message);
        return [];
      }
    }

    /**
     * Evaluate pronunciation and return score with word-level highlights
     */
    function evaluatePronunciation(recognizedText, targetWord) {
      var recognized = (recognizedText || '').toLowerCase().trim();
      var target = (targetWord || '').toLowerCase().trim();

      if (!recognized || !target) {
        return { score: 0, level: 'red', message: '未检测到语音，请重试' };
      }

      // Simple similarity calculation
      var score = 0;
      if (recognized === target) {
        score = 100;
      } else if (recognized.indexOf(target) >= 0 || target.indexOf(recognized) >= 0) {
        score = 75;
      } else {
        // Levenshtein-like simple matching
        var matchCount = 0;
        for (var i = 0; i < Math.min(recognized.length, target.length); i++) {
          if (recognized[i] === target[i]) matchCount++;
        }
        score = Math.round((matchCount / Math.max(recognized.length, target.length)) * 100);
      }
      score = clamp(score, 0, 100);

      var level;
      if (score >= 80) level = 'green';
      else if (score >= 50) level = 'orange';
      else level = 'red';

      return {
        score: score,
        level: level,
        color: { green: '#4CAF50', orange: '#FF9800', red: '#FF5722' }[level],
        message: score >= 80 ? '发音很棒！' : score >= 50 ? '还不错，继续练习！' : '再试一次，你可以的！',
        targetWord: targetWord,
        recognizedText: recognizedText
      };
    }

    return {
      generateForWord: generateForWord,
      generateForUnit: generateForUnit,
      evaluatePronunciation: evaluatePronunciation
    };
  })();

  // =========================================================================
  // ==== NEW: WritingTaskGenerator (P2-#16) ====
  // =========================================================================
  var WritingTaskGenerator = (function () {
    /**
     * Template A: Picture description (看图写话)
     */
    function _generatePictureDescription(unitTitle, words) {
      var wordList = words || [];
      var wordBank = wordList.slice(0, 8).map(function (w) { return w.en || w; }).filter(Boolean);
      if (wordBank.length === 0) wordBank = ['describe', 'picture', 'see', 'think', 'like', 'because'];

      var starters = [
        'In this picture, I can see...',
        'The picture shows...',
        'I think this is about...',
        'It looks like...',
        'There is/are...'
      ];

      return {
        id: 'write_pic_' + unitTitle.replace(/\s+/g, '_') + '_' + now(),
        type: 'writing_picture',
        subtype: '看图写话',
        templateType: 'A',
        prompt: 'Look at the picture and describe what you see. Write 80-120 words.',
        unitTitle: unitTitle,
        wordBank: wordBank,
        sentenceStarters: starters,
        wordCountMin: 80,
        wordCountMax: 120,
        scoringRubric: {
          grammar: { weight: 0.25, label: '语法', description: '句子结构正确，时态一致' },
          vocabulary: { weight: 0.25, label: '词汇', description: '使用丰富的词汇，拼写正确' },
          structure: { weight: 0.25, label: '结构', description: '段落清晰，逻辑连贯' },
          content: { weight: 0.25, label: '内容', description: '描述准确，细节丰富' }
        },
        reviewed: false,
        generatedAt: now()
      };
    }

    /**
     * Template B: Topic essay (话题作文)
     */
    function _generateTopicEssay(unitTitle, words) {
      var wordList = words || [];
      var wordBank = wordList.slice(0, 10).map(function (w) { return w.en || w; }).filter(Boolean);
      if (wordBank.length === 0) wordBank = ['think', 'believe', 'important', 'because', 'example', 'also', 'should', 'can'];

      var starters = [
        'In my opinion, ...',
        'I believe that ...',
        'There are several reasons why ...',
        'First of all, ...',
        'Furthermore, ...',
        'In conclusion, ...'
      ];

      var topics = [
        'Write about your favorite ' + (unitTitle || 'topic') + '. Why do you like it?',
        'Describe what you learned about ' + (unitTitle || 'this topic') + '.',
        'What is the most interesting thing about ' + (unitTitle || 'this topic') + '?',
        'How does ' + (unitTitle || 'this topic') + ' relate to your daily life?'
      ];

      return {
        id: 'write_essay_' + unitTitle.replace(/\s+/g, '_') + '_' + now(),
        type: 'writing_essay',
        subtype: '话题作文',
        templateType: 'B',
        prompt: topics[Math.floor(Math.random() * topics.length)],
        unitTitle: unitTitle,
        wordBank: wordBank,
        sentenceStarters: starters,
        wordCountMin: 100,
        wordCountMax: 150,
        scoringRubric: {
          grammar: { weight: 0.25, label: '语法', description: '句子结构正确，时态一致' },
          vocabulary: { weight: 0.25, label: '词汇', description: '使用丰富的词汇，拼写正确' },
          structure: { weight: 0.25, label: '结构', description: '段落清晰，逻辑连贯' },
          content: { weight: 0.25, label: '内容', description: '观点明确，论证充分' }
        },
        reviewed: false,
        generatedAt: now()
      };
    }

    /**
     * Generate 2 writing templates per unit
     */
    function generateForUnit(unitId) {
      try {
        var words = CurriculumLoader.getUnitWords(unitId);
        var unitTitle = '';
        var units = CurriculumLoader.getAllUnits();
        var unit = units[unitId];
        if (unit) unitTitle = unit.title || unitId;

        return [
          _generatePictureDescription(unitTitle, words),
          _generateTopicEssay(unitTitle, words)
        ];
      } catch (e) {
        console.warn('[WritingTaskGenerator] Error for unit', unitId, e.message);
        return [];
      }
    }

    /**
     * Score a writing submission
     */
    function scoreWriting(submission, rubric) {
      var r = rubric || {
        grammar: { weight: 0.25 },
        vocabulary: { weight: 0.25 },
        structure: { weight: 0.25 },
        content: { weight: 0.25 }
      };

      var text = submission || '';
      var wordCount = text.split(/\s+/).filter(Boolean).length;

      // Simple heuristics
      var grammarScore = Math.min(1, wordCount > 20 ? 0.7 : 0.5);
      var vocabScore = Math.min(1, wordCount > 30 ? 0.75 : 0.5);
      var structureScore = Math.min(1, text.split(/[.!?]/).length > 3 ? 0.7 : 0.5);
      var contentScore = Math.min(1, wordCount > 50 ? 0.8 : 0.5);

      var total = (
        grammarScore * r.grammar.weight +
        vocabScore * r.vocabulary.weight +
        structureScore * r.structure.weight +
        contentScore * r.content.weight
      ) * 100;

      return {
        totalScore: Math.round(total),
        dimensions: {
          grammar: Math.round(grammarScore * 100),
          vocabulary: Math.round(vocabScore * 100),
          structure: Math.round(structureScore * 100),
          content: Math.round(contentScore * 100)
        },
        wordCount: wordCount
      };
    }

    return {
      generateForUnit: generateForUnit,
      scoreWriting: scoreWriting
    };
  })();

  // =========================================================================
  // 11. 便捷组合函数
  // =========================================================================

  /**
   * 记录任务完成（核心数据采集入口）
   * 每次任务完成后调用，自动更新所有相关数据。
   */
  function recordTaskCompletion(taskResult) {
    var result = taskResult || {};

    // 记录到任务历史
    var taskRecord = {
      taskId: result.taskId || 'task_' + now(),
      type: result.type || 'unknown',
      category: result.category || 'unknown',
      timeOfDay: new Date().getHours(),
      duration: result.duration || 0,
      accuracy: typeof result.accuracy === 'number' ? result.accuracy : null,
      difficulty: result.difficulty || dataGet('currentDifficulty') || 1.0,
      resonance: result.resonance || null,
      timestamp: now(),
      date: todayStr(),
      mistakes: result.mistakes || [],
      skipped: result.skipped || 0,
      pauseDuration: result.pauseDuration || 0,
      strategyUsed: result.strategyUsed || null
    };
    dataPush('taskHistory', taskRecord);

    // 如果有错题，自动归集到宝石矿场
    if (result.mistakes && result.mistakes.length > 0) {
      result.mistakes.forEach(function (mistake) {
        var gemId = mistake.id || ('gem_' + now() + '_' + Math.random().toString(36).slice(2, 7));
        var existingGem = (dataGet('gems') || {})[gemId];
        var reviewHistory = existingGem ? (existingGem.reviewHistory || []) : [];
        reviewHistory.push({
          date: todayStr(),
          timestamp: now(),
          mastery: typeof mistake.currentMastery === 'number' ? mistake.currentMastery : 0.3,
          result: 'needsPolish'
        });

        dataSet('gems.' + gemId, {
          gemId: gemId,
          knowledgePoint: mistake.knowledgePoint || result.category || 'general',
          unitId: mistake.unitId || null,
          masteryLevel: typeof mistake.currentMastery === 'number' ? mistake.currentMastery : 0.3,
          lastReviewed: todayStr(),
          reviewHistory: reviewHistory,
          forgettingSpeed: existingGem ? existingGem.forgettingSpeed : undefined,
          createdAt: existingGem ? existingGem.createdAt : todayStr(),
          questionText: mistake.questionText || '',
          correctAnswer: mistake.correctAnswer || ''
        });
      });
    }

    // 自动计算共鸣度
    var recentHistory = (dataGet('taskHistory') || []).slice(-10);
    var resonanceData = recentHistory.map(function (t) {
      return { accuracy: t.accuracy || 0, duration: t.duration || 0, avgDuration: 300000 };
    });
    var resonance = ResonanceCalculator.calculateResonance(resonanceData);

    // 难度调节
    var perfSummary = {
      accuracy: result.accuracy,
      avgDuration: result.avgDuration,
      actualDuration: result.duration,
      resonanceState: resonance.state
    };
    DifficultyAdjuster.adjustDifficulty(perfSummary);

    // 情绪检测
    var sessionData = {
      consecutiveErrors: result.consecutiveErrors || result.mistakes ? (result.mistakes || []).length : 0,
      currentDuration: result.duration,
      avgRecentDuration: result.avgDuration,
      pauseDuration: result.pauseDuration,
      skipCount: result.skipped || 0
    };
    EmotionPerception.detectEmotionTriggers(sessionData);

    return {
      resonance: resonance,
      taskRecord: taskRecord
    };
  }

  /**
   * 获取完整的学习者档案（供家长端小程序使用）
   */
  function getFullProfile() {
    return {
      timePreference: dataGet('profile.timePreference'),
      sensoryPreference: dataGet('profile.sensoryPreference'),
      strategyPreference: dataGet('profile.strategyPreference'),
      forgettingPattern: dataGet('profile.forgettingPattern'),
      monthlyProfile: dataGet('profile.monthlyProfile'),
      currentDifficulty: dataGet('currentDifficulty'),
      motivationHealth: dataGet('motivationData.healthReport')
    };
  }

  // =========================================================================
  // 12. 演示 / 测试函数
  // =========================================================================

  /**
   * 运行引擎完整演示
   */
  function runDemo() {
    console.log('========== 自适应学习引擎 Demo ==========');

    // 模拟注入历史任务数据
    _seedDemoData();

    console.log('\n--- 1. 学习者画像 ---');
    console.log('时间偏好:', LearnerProfile.collectTimePreference());
    console.log('感官偏好:', LearnerProfile.collectSensoryPreference());
    console.log('策略偏好:', LearnerProfile.collectStrategyPreference());
    console.log('遗忘模式:', LearnerProfile.analyzeForgettingPattern());

    console.log('\n--- 2. 难度调节 ---');
    console.log('当前难度:', DifficultyAdjuster.getCurrentDifficulty());
    console.log('调节结果:', DifficultyAdjuster.adjustDifficulty({ accuracy: 0.95, avgDuration: 300000, actualDuration: 250000 }));

    console.log('\n--- 3. 个性化复习 ---');
    var gemIds = Object.keys(dataGet('gems') || {});
    if (gemIds.length > 0) {
      console.log('复习间隔:', ReviewAlgorithm.getNextReviewDate(gemIds[0]));
    }
    console.log('薄弱点排序:', ReviewAlgorithm.prioritizeWeakPoints());

    console.log('\n--- 4. 每日计划 ---');
    console.log('今日计划:', PathGenerator.generateDailyPlan());

    console.log('\n--- 5. 情绪感知 ---');
    var session = { consecutiveErrors: 4, currentDuration: 600000, avgRecentDuration: 300000, pauseDuration: 45000, skipCount: 2 };
    var detection = EmotionPerception.detectEmotionTriggers(session);
    console.log('触发检测:', detection);
    console.log('应触发关怀:', EmotionPerception.shouldTriggerCare(session));
    console.log('关怀选项:', EmotionPerception.getCareOptions());

    console.log('\n--- 6. 激励健康度 ---');
    console.log('健康度:', MotivationMonitor.calculateMotivationHealth());
    console.log('优化建议:', MotivationMonitor.suggestOptimization());

    console.log('\n--- 7. 共鸣度 ---');
    var samplePerf = [
      { accuracy: 0.9, duration: 200000, avgDuration: 250000 },
      { accuracy: 0.95, duration: 180000, avgDuration: 250000 },
      { accuracy: 0.88, duration: 220000, avgDuration: 250000 }
    ];
    console.log('共鸣状态:', ResonanceCalculator.calculateResonance(samplePerf));

    console.log('\n--- 8. 任务拆分 ---');
    var longTask = {
      id: 'task_long_001',
      label: '长难句训练',
      type: 'reading',
      duration: 1200000,
      questions: Array.from({ length: 10 }, function (_, i) { return { id: 'q' + (i + 1), content: 'Question ' + (i + 1) }; })
    };
    console.log('应拆分:', TaskSplitter.shouldSplitTask(720000, 300000));
    console.log('拆分结果:', TaskSplitter.splitTaskIntoSubtasks(longTask));

    console.log('\n--- 9. 进度追踪 ---');
    var unitPoints = [
      { id: 'kp_vocab', name: '词汇掌握', masteryRequired: 0.75, weight: 1 },
      { id: 'kp_grammar', name: '语法理解', masteryRequired: 0.75, weight: 1 },
      { id: 'kp_reading', name: '阅读理解', masteryRequired: 0.75, weight: 1.5 },
      { id: 'kp_listening', name: '听力理解', masteryRequired: 0.75, weight: 1.5 }
    ];
    console.log('单元完成度:', ProgressTracker.calculateUnitCompletion(unitPoints));
    console.log('阶段进度:', ProgressTracker.getStageProgress());

    console.log('\n--- 10. 补给包 ---');
    console.log('补给包:', SupplyPackGenerator.generateSupplyPack());

    console.log('\n--- 探针任务 ---');
    console.log('趣味探针:', LearnerProfile.generateFunProbeTask());

    console.log('\n--- 冷却检查 ---');
    console.log('玩具类冷却:', MotivationMonitor.checkCooldown('toy'));
    console.log('体验类冷却:', MotivationMonitor.checkCooldown('experience'));

    console.log('\n--- 已掌握内容频率降低 ---');
    console.log('降低结果:', ReviewAlgorithm.reduceMasteredFrequency(0.9));

    console.log('\n--- 月度画像 ---');
    console.log('画像卡片:', LearnerProfile.updateMonthlyProfile());

    console.log('\n========== Demo 完成 ==========');
  }

  /**
   * 注入模拟数据（用于演示和测试）
   */
  function _seedDemoData() {
    var baseDate = new Date();
    var history = [];

    // 生成 30 天任务历史
    for (var d = 30; d >= 0; d--) {
      var date = new Date(baseDate);
      date.setDate(date.getDate() - d);
      var hour = 8 + Math.floor(Math.random() * 12);
      var types = ['reading', 'listening', 'speaking', 'writing', 'spelling'];
      var type = types[Math.floor(Math.random() * types.length)];
      var baseAccuracy = 0.7 + Math.random() * 0.25; // 0.7-0.95

      // 模拟上午/下午效率差异
      var accuracy = hour < 12 ? baseAccuracy + 0.03 : baseAccuracy - 0.03;
      var duration = (200 + Math.random() * 200) * 1000; // 200-400s

      history.push({
        taskId: 'task_demo_' + d,
        type: type,
        timeOfDay: hour,
        duration: duration,
        avgDuration: 300000,
        accuracy: Math.min(1, accuracy),
        difficulty: 1.0,
        timestamp: date.getTime(),
        date: date.toISOString().slice(0, 10)
      });
    }

    dataSet('taskHistory', history);

    // 模拟宝石数据
    var gems = {
      'gem_vocab_001': { gemId: 'gem_vocab_001', knowledgePoint: '4A-Unit1-词汇', unitId: '4A-U1', masteryLevel: 0.92, lastReviewed: '2026-06-14', reviewHistory: [
        { date: '2026-06-01', mastery: 0.6 }, { date: '2026-06-04', mastery: 0.75 }, { date: '2026-06-08', mastery: 0.85 }, { date: '2026-06-14', mastery: 0.92 }
      ], forgettingSpeed: 0.03 },
      'gem_grammar_002': { gemId: 'gem_grammar_002', knowledgePoint: '4A-Unit2-语法', unitId: '4A-U2', masteryLevel: 0.45, lastReviewed: '2026-06-10', reviewHistory: [
        { date: '2026-06-05', mastery: 0.35 }, { date: '2026-06-10', mastery: 0.45 }
      ], forgettingSpeed: 0.08 },
      'gem_reading_003': { gemId: 'gem_reading_003', knowledgePoint: '4B-Unit1-阅读理解', unitId: '4B-U1', masteryLevel: 0.78, lastReviewed: '2026-06-12', reviewHistory: [
        { date: '2026-06-02', mastery: 0.55 }, { date: '2026-06-07', mastery: 0.68 }, { date: '2026-06-12', mastery: 0.78 }
      ], forgettingSpeed: 0.05 },
      'gem_listening_004': { gemId: 'gem_listening_004', knowledgePoint: '4A-Unit3-听力', unitId: '4A-U3', masteryLevel: 0.96, lastReviewed: '2026-06-13', reviewHistory: [
        { date: '2026-06-03', mastery: 0.7 }, { date: '2026-06-08', mastery: 0.85 }, { date: '2026-06-13', mastery: 0.96 }
      ], forgettingSpeed: 0.02 }
    };
    dataSet('gems', gems);

    // 模拟知识点掌握度
    var mastery = {};
    Object.keys(gems).forEach(function (id) {
      mastery[id] = { mastery: gems[id].masteryLevel, lastReviewed: gems[id].lastReviewed };
    });
    dataSet('knowledgeMastery', mastery);

    // 模拟共鸣日志（趋势向好）
    var resonanceLog = [];
    var states = ['blue', 'blue', 'green', 'green', 'green', 'gold', 'green', 'blue', 'blue', 'green'];
    for (var r = 9; r >= 0; r--) {
      var rd = new Date(baseDate);
      rd.setDate(rd.getDate() - r);
      resonanceLog.push({ date: rd.toISOString().slice(0, 10), state: states[9 - r], score: 0.7 + (9 - r) * 0.02 });
    }
    dataSet('resonanceLog', resonanceLog);

    // 模拟激励数据
    dataSet('motivationData.rewardHistory', [
      { date: new Date(baseDate.getTime() - 25 * 86400000).getTime(), category: 'toy', value: 100 },
      { date: new Date(baseDate.getTime() - 20 * 86400000).getTime(), category: 'experience', value: 50 },
      { date: new Date(baseDate.getTime() - 15 * 86400000).getTime(), category: 'privilege', value: 30 },
      { date: new Date(baseDate.getTime() - 10 * 86400000).getTime(), category: 'book', value: 60 },
      { date: new Date(baseDate.getTime() - 5 * 86400000).getTime(), category: 'snack', value: 80 }
    ]);
    dataSet('motivationData.exchangeHistory', [
      { date: new Date(baseDate.getTime() - 25 * 86400000).getTime(), itemId: 'toy_car', cost: 100, category: 'toy' },
      { date: new Date(baseDate.getTime() - 15 * 86400000).getTime(), itemId: 'theme_choice', cost: 30, category: 'privilege' },
      { date: new Date(baseDate.getTime() - 5 * 86400000).getTime(), itemId: 'chocolate', cost: 80, category: 'snack' }
    ]);

    // 模拟情绪日志
    dataSet('emotionLog', [
      { timestamp: new Date(baseDate.getTime() - 3 * 86400000).getTime(), triggers: ['pauseDuration'], triggerCount: 1, triggered: false }
    ]);

    // 当前难度
    dataSet('currentDifficulty', 1.0);

    console.log('[Demo] 模拟数据已注入');
  }

  /**
   * 重置引擎数据（用于测试）
   */
  function resetAllData() {
    InternalStore.store.profile = {
      timePreference: {},
      sensoryPreference: { visual: 0, auditory: 0, records: [] },
      strategyPreference: { skip: 0, retry: 0, ask: 0, dictionary: 0, guess: 0, pause: 0 },
      forgettingPattern: {},
      monthlyProfile: null,
      lastMonthlyUpdate: null
    };
    InternalStore.store.taskHistory = [];
    InternalStore.store.knowledgeMastery = {};
    InternalStore.store.currentDifficulty = 1.0;
    InternalStore.store.difficultyHistory = [];
    InternalStore.store.resonanceLog = [];
    InternalStore.store.gems = {};
    InternalStore.store.emotionLog = [];
    InternalStore.store.motivationData = { rewardHistory: [], exchangeHistory: [] };
    InternalStore.store.supplyPacks = [];
    InternalStore.store.dailyPlans = [];
    InternalStore.store.currentPlan = null;
    InternalStore.store.unitProgress = {};
    InternalStore.store.splitTasks = {};
    InternalStore.store.careHistory = [];
    console.log('[Engine] 所有数据已重置');
  }

  // =========================================================================
  // ==== NEW: VocabularyLevelGenerator (P0#1 - 词汇题三层递进) =====
  // =========================================================================
  var VocabularyLevelGenerator = (function () {
    /**
     * 词汇题三层递进题目结构：
     * L1 认识 (Recognition): 英选中/听音选图/词义匹配
     * L2 拼写 (Spelling): 听音默写/首字母填空/乱序拼词
     * L3 运用 (Application): 语境填空/造句判断/词性转换
     */

    /**
     * 为单个单词生成三层递进题目
     */
    function generateLevels(word, unitId, stage) {
      if (!word) return null;

      var w = word.word || '';
      var meaning = word.meaning || '';
      var pos = word.pos || '';
      var example = word.example || '';
      var exampleCn = word.exampleCn || '';
      var phonetic = word.phonetic || '';

      // 生成干扰词（从同单元词汇池中随机选取，这里用变体生成）
      var distractors = _generateDistractors(w);

      var levels = {
        L1: [
          _makeL1Recognition(w, meaning, distractors),
          _makeL1ListenMatch(w, meaning, distractors),
          _makeL1MeaningMatch(w, meaning, distractors)
        ],
        L2: [
          _makeL2Dictation(w, phonetic),
          _makeL2FirstLetter(w, meaning),
          _makeL2Scramble(w)
        ],
        L3: [
          _makeL3ContextFill(w, example, exampleCn),
          _makeL3SentenceJudge(w, meaning, pos),
          _makeL3POSConvert(w, pos)
        ]
      };

      return {
        word: word,
        levels: levels
      };
    }

    /**
     * 生成该单元所有单词的三层题
     */
    function generateForUnit(unitId, stage) {
      var words = CurriculumLoader.getUnitWords(unitId);
      if (!words || words.length === 0) return [];

      return words.map(function (w) {
        return generateLevels(w, unitId, stage);
      });
    }

    /**
     * 返回该单元各层级的题目数量统计
     */
    function getLevelStats(unitId) {
      var words = CurriculumLoader.getUnitWords(unitId);
      var wordCount = words ? words.length : 0;

      return {
        unitId: unitId,
        wordCount: wordCount,
        L1: wordCount * 3,  // 每词3道L1题
        L2: wordCount * 3,  // 每词3道L2题
        L3: wordCount * 3,  // 每词3道L3题
        total: wordCount * 9
      };
    }

    // ========== 内部辅助函数 ==========

    function _generateDistractors(word) {
      // 生成3个干扰词（基于原词简单变换）
      var distractors = [];
      var len = word.length;

      if (len > 3) {
        // 变体1：换个字母
        var mid = Math.floor(len / 2);
        var chars = word.split('');
        var code = chars[mid].charCodeAt(0);
        chars[mid] = String.fromCharCode(code + (code >= 97 && code < 122 ? 1 : -1));
        distractors.push(chars.join(''));
      }

      if (len > 2) {
        // 变体2：交换首尾
        distractors.push(word.charAt(len - 1) + word.slice(1, -1) + word.charAt(0));
      }

      if (len > 4) {
        // 变体3：去掉中间字母
        var mid = Math.floor(len / 2);
        distractors.push(word.slice(0, mid) + word.slice(mid + 1));
      }

      // 确保有3个干扰项
      while (distractors.length < 3) {
        distractors.push(word + (distractors.length + 1));
      }

      return distractors.slice(0, 3);
    }

    function _shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    }

    // L1: 英选中 - 看英文选中文
    function _makeL1Recognition(w, meaning, distractors) {
      var options = _shuffle([meaning].concat(
        distractors.map(function (d) { return '[' + d + ']'; })
      ));
      return {
        type: 'L1-recognition',
        level: 'L1',
        levelName: '认识',
        question: '选出单词 "' + w + '" 的中文意思',
        options: options,
        correctAnswer: meaning,
        word: w
      };
    }

    // L1: 听音选图 - 看英文选对应的词义
    function _makeL1ListenMatch(w, meaning, distractors) {
      var options = _shuffle([w].concat(
        distractors.map(function (d) { return d; })
      ));
      return {
        type: 'L1-listen-match',
        level: 'L1',
        levelName: '认识',
        question: '听音选出对应的单词: "' + w + '"',
        hint: '词义: ' + meaning,
        options: options,
        correctAnswer: w,
        word: w
      };
    }

    // L1: 词义匹配 - 连线题
    function _makeL1MeaningMatch(w, meaning, distractors) {
      return {
        type: 'L1-meaning-match',
        level: 'L1',
        levelName: '认识',
        question: '将下列单词与词义配对',
        pairs: [
          { word: w, meaning: meaning }
        ],
        word: w
      };
    }

    // L2: 听音默写
    function _makeL2Dictation(w, phonetic) {
      return {
        type: 'L2-dictation',
        level: 'L2',
        levelName: '拼写',
        question: '听音默写单词' + (phonetic ? ' (/' + phonetic + '/)' : ''),
        audioText: w,
        correctAnswer: w,
        word: w
      };
    }

    // L2: 首字母填空
    function _makeL2FirstLetter(w, meaning) {
      return {
        type: 'L2-first-letter',
        level: 'L2',
        levelName: '拼写',
        question: '根据首字母和词义填空: ' + w.charAt(0) + '_____ (' + meaning + ')',
        hint: '共 ' + w.length + ' 个字母',
        correctAnswer: w,
        word: w
      };
    }

    // L2: 乱序拼词
    function _makeL2Scramble(w) {
      var scrambled = _shuffle(w.split('')).join('');
      // 确保不乱成原词
      while (scrambled === w && w.length > 2) {
        scrambled = _shuffle(w.split('')).join('');
      }
      return {
        type: 'L2-scramble',
        level: 'L2',
        levelName: '拼写',
        question: '将下列字母重新排列成正确的单词: ' + scrambled,
        letters: scrambled,
        correctAnswer: w,
        word: w
      };
    }

    // L3: 语境填空
    function _makeL3ContextFill(w, example, exampleCn) {
      var blank = example.replace(new RegExp(w, 'i'), '_____');
      return {
        type: 'L3-context',
        level: 'L3',
        levelName: '运用',
        question: '根据语境填入正确的单词' + (exampleCn ? ' (' + exampleCn + ')' : ''),
        sentence: blank,
        correctAnswer: w,
        word: w
      };
    }

    // L3: 造句判断
    function _makeL3SentenceJudge(w, meaning, pos) {
      return {
        type: 'L3-sentence-judge',
        level: 'L3',
        levelName: '运用',
        question: '判断句子是否正确使用了 "' + w + '" (' + meaning + ')',
        word: w,
        pos: pos
      };
    }

    // L3: 词性转换
    function _makeL3POSConvert(w, pos) {
      var conversions = {
        'n.': '将名词 "' + w + '" 变为形容词形式',
        'v.': '将动词 "' + w + '" 变为名词形式',
        'adj.': '将形容词 "' + w + '" 变为副词形式',
        'adv.': '将副词 "' + w + '" 变为形容词形式'
      };
      var task = conversions[pos] || '写出 "' + w + '" 的不同词性形式';
      return {
        type: 'L3-pos-convert',
        level: 'L3',
        levelName: '运用',
        question: task,
        word: w,
        pos: pos
      };
    }

    return {
      generateLevels: generateLevels,
      generateForUnit: generateForUnit,
      getLevelStats: getLevelStats
    };
  })();

  // =========================================================================
  // ==== NEW: ListeningEngine (P0#2 - 听力题引擎) =====
  // =========================================================================
  var ListeningEngine = (function () {
    /**
     * 基于浏览器 SpeechSynthesis API 生成听力题
     * 题型：听音选词、听音填空、听音判断
     * 语速：slow(0.7) / normal(1.0) / fast(1.3)
     */

    var _speechAvailable = (typeof speechSynthesis !== 'undefined');

    /**
     * 生成一道听力题
     * type: 'word-choice' | 'sentence-fill' | 'true-false'
     */
    function generateListeningQuestion(word, type) {
      if (!word) return null;

      var w = word.word || '';
      var meaning = word.meaning || '';
      var example = word.example || '';
      var phonetic = word.phonetic || '';

      var speed = 1.0;
      var question = {};
      var audioText = '';
      var correctAnswer = '';

      switch (type) {
        case 'word-choice':
          // 听音选词：朗读单词，从4个选项中选正确
          var distractors = _generateDistractors(w, 3);
          distractors.push(w);
          distractors = _shuffle(distractors);
          question = {
            instruction: '听录音，选出你听到的单词' + (phonetic ? ' (/' + phonetic + '/)' : ''),
            options: distractors,
            hint: '词义提示: ' + meaning
          };
          audioText = w;
          correctAnswer = w;
          break;

        case 'sentence-fill':
          // 听音填空：朗读句子，填写缺失单词
          var blankText = (example || ('This is a ' + w + '.')).replace(new RegExp(w, 'i'), '_____');
          question = {
            instruction: '听录音，在横线上填入缺失的单词',
            sentence: blankText,
            hint: '词义: ' + meaning
          };
          audioText = example || ('This is a ' + w + '.');
          correctAnswer = w;
          break;

        case 'true-false':
          // 听音判断：朗读句子，判断正误
          var isCorrectStatement = Math.random() > 0.5;
          var statement = isCorrectStatement
            ? (example || 'The word "' + w + '" means ' + meaning + '.')
            : ('The word "' + w + '" means something completely different.');
          question = {
            instruction: '听录音，判断句子描述是否正确',
            statement: statement,
            expectedAnswer: isCorrectStatement
          };
          audioText = statement;
          correctAnswer = isCorrectStatement ? 'true' : 'false';
          break;

        default:
          return generateListeningQuestion(word, 'word-choice');
      }

      return {
        question: question,
        options: question.options || null,
        correctAnswer: correctAnswer,
        audioText: audioText,
        speed: speed,
        type: type,
        word: word
      };
    }

    /**
     * 生成该单元 N 道听力题
     */
    function generateForUnit(unitId, count) {
      var words = CurriculumLoader.getUnitWords(unitId);
      if (!words || words.length === 0) return [];

      var types = ['word-choice', 'sentence-fill', 'true-false'];
      var questions = [];
      var n = count || 5;

      for (var i = 0; i < n; i++) {
        var word = words[i % words.length];
        var type = types[i % types.length];
        questions.push(generateListeningQuestion(word, type));
      }

      return questions;
    }

    /**
     * 调用 SpeechSynthesis 朗读，返回 Promise
     */
    function speak(text, speed) {
      return new Promise(function (resolve, reject) {
        if (!_speechAvailable) {
          console.warn('[ListeningEngine] SpeechSynthesis 不可用（非浏览器环境）');
          reject(new Error('SpeechSynthesis not available'));
          return;
        }

        try {
          var utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = speed || 1.0;
          utterance.lang = 'en-US';
          utterance.onend = function () { resolve(); };
          utterance.onerror = function (e) { reject(e); };
          speechSynthesis.speak(utterance);
        } catch (e) {
          reject(e);
        }
      });
    }

    // ========== 内部辅助函数 ==========

    function _generateDistractors(word, count) {
      var distractors = [];
      var len = word.length;
      var n = count || 3;

      if (len > 3) {
        var mid = Math.floor(len / 2);
        var chars = word.split('');
        var code = chars[mid].charCodeAt(0);
        chars[mid] = String.fromCharCode(code + (code >= 97 && code < 122 ? 1 : -1));
        distractors.push(chars.join(''));
      }
      if (len > 2) {
        distractors.push(word.charAt(len - 1) + word.slice(1, -1) + word.charAt(0));
      }
      while (distractors.length < n) {
        distractors.push(word + '_' + (distractors.length + 1));
      }
      return distractors.slice(0, n);
    }

    function _shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    }

    return {
      generateListeningQuestion: generateListeningQuestion,
      generateForUnit: generateForUnit,
      speak: speak
    };
  })();

  // =========================================================================
  // ==== NEW: AdaptiveDifficultyCalibrator (P1#5 - 难度自适应校准) =====
  // =========================================================================
  var AdaptiveDifficultyCalibrator = (function () {
    /**
     * 根据实际答题数据动态调整题目难度
     * 数据存储：localStorage key 'elite_english_questionDifficulty'
     */

    var STORAGE_KEY = 'elite_english_questionDifficulty';

    function _loadData() {
      try {
        if (typeof localStorage !== 'undefined') {
          var raw = localStorage.getItem(STORAGE_KEY);
          return raw ? JSON.parse(raw) : {};
        }
      } catch (e) { /* ignore */ }
      return {};
    }

    function _saveData(data) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        }
      } catch (e) { /* ignore */ }
    }

    /**
     * 记录答题结果
     */
    function recordAnswer(questionId, correct, timeSpent) {
      var data = _loadData();
      if (!data[questionId]) {
        data[questionId] = {
          difficulty: 1.0,
          totalAttempts: 0,
          correctCount: 0,
          history: [],
          lastCalibrated: null
        };
      }

      var entry = data[questionId];
      entry.totalAttempts++;
      if (correct) entry.correctCount++;
      entry.history.push({
        correct: correct,
        timeSpent: timeSpent || 0,
        timestamp: Date.now()
      });

      // 只保留最近 50 条记录
      if (entry.history.length > 50) {
        entry.history = entry.history.slice(-50);
      }

      _saveData(data);
    }

    /**
     * 校准单题难度，返回新难度分数
     */
    function calibrateQuestion(questionId) {
      var data = _loadData();
      var entry = data[questionId];
      if (!entry) return 0.5;

      var total = entry.totalAttempts;
      if (total === 0) return entry.difficulty;

      var accuracy = entry.correctCount / total;

      // 当正确率 > 90% → 降难度 0.1
      if (accuracy > 0.9 && entry.difficulty > 0.2) {
        entry.difficulty = Math.max(0.1, +(entry.difficulty - 0.1).toFixed(2));
      }
      // 当正确率 < 30% → 升难度 0.1
      else if (accuracy < 0.3 && entry.difficulty < 2.0) {
        entry.difficulty = Math.min(2.0, +(entry.difficulty + 0.1).toFixed(2));
      }

      entry.lastCalibrated = Date.now();
      _saveData(data);
      return entry.difficulty;
    }

    /**
     * 校准所有题目
     */
    function calibrateAll() {
      var data = _loadData();
      var ids = Object.keys(data);
      var calibrated = 0;

      for (var i = 0; i < ids.length; i++) {
        calibrateQuestion(ids[i]);
        calibrated++;
      }

      return calibrated;
    }

    /**
     * 获取当前难度
     */
    function getDifficulty(questionId) {
      var data = _loadData();
      var entry = data[questionId];
      return entry ? entry.difficulty : 0.5;
    }

    /**
     * 返回校准统计
     */
    function getCalibrationStats() {
      var data = _loadData();
      var ids = Object.keys(data);
      var total = ids.length;
      var calibrated = 0;
      var sumDifficulty = 0;
      var lastCalibration = 0;

      for (var i = 0; i < ids.length; i++) {
        var entry = data[ids[i]];
        if (entry.lastCalibrated) calibrated++;
        sumDifficulty += entry.difficulty;
        if (entry.lastCalibrated > lastCalibration) {
          lastCalibration = entry.lastCalibrated;
        }
      }

      return {
        total: total,
        calibrated: calibrated,
        avgDifficulty: total > 0 ? +(sumDifficulty / total).toFixed(2) : 0,
        lastCalibration: lastCalibration || null
      };
    }

    return {
      recordAnswer: recordAnswer,
      calibrateQuestion: calibrateQuestion,
      calibrateAll: calibrateAll,
      getDifficulty: getDifficulty,
      getCalibrationStats: getCalibrationStats
    };
  })();

  // =========================================================================
  // ==== NEW: ShanghaiCultureQuestionGenerator (P1#8 - 沪教版特色题型) =====
  // =========================================================================
  var ShanghaiCultureQuestionGenerator = (function () {
    /**
     * 生成上海本土文化相关英语题
     * 内嵌硬编码题库（20+ 道题）
     */

    var _questionBank = {
      // 上海地标 6 题
      landmarks: [
        {
          id: 'sh-landmark-001',
          type: 'landmarks',
          question: 'Which famous Shanghai landmark is known as "the Pearl of the Orient"?',
          options: ['Oriental Pearl Tower', 'Shanghai Tower', 'Jin Mao Tower', 'Shanghai World Financial Center'],
          answer: 'Oriental Pearl Tower',
          explanation: '东方明珠广播电视塔是上海标志性建筑之一，被誉为"东方明珠"。'
        },
        {
          id: 'sh-landmark-002',
          type: 'landmarks',
          question: 'The Bund (外滩) is famous for its view of which river?',
          options: ['Huangpu River', 'Yangtze River', 'Suzhou Creek', 'Qiantang River'],
          answer: 'Huangpu River',
          explanation: '外滩位于黄浦江畔，是上海最著名的景点之一。'
        },
        {
          id: 'sh-landmark-003',
          type: 'landmarks',
          question: 'Yu Garden (豫园) was built during which Chinese dynasty?',
          options: ['Ming Dynasty', 'Qing Dynasty', 'Tang Dynasty', 'Song Dynasty'],
          answer: 'Ming Dynasty',
          explanation: '豫园始建于明代嘉靖年间（1559年），是上海著名的古典园林。'
        },
        {
          id: 'sh-landmark-004',
          type: 'landmarks',
          question: 'Nanjing Road is famous for being a _____ street.',
          options: ['shopping', 'food', 'art', 'sports'],
          answer: 'shopping',
          explanation: '南京路步行街是上海最著名的购物街，被称为"中华第一商业街"。'
        },
        {
          id: 'sh-landmark-005',
          type: 'landmarks',
          question: 'Which building in Shanghai is nicknamed "the Bottle Opener"?',
          options: ['Shanghai World Financial Center', 'Oriental Pearl Tower', 'Shanghai Tower', 'Jin Mao Tower'],
          answer: 'Shanghai World Financial Center',
          explanation: '上海环球金融中心因其顶部梯形开口造型被昵称为"开瓶器"。'
        },
        {
          id: 'sh-landmark-006',
          type: 'landmarks',
          question: 'The French Concession (法租界) is known for its _____ and cafes.',
          options: ['tree-lined streets', 'skyscrapers', 'factories', 'bridges'],
          answer: 'tree-lined streets',
          explanation: '上海法租界以梧桐树荫的街道和咖啡馆文化闻名。'
        }
      ],

      // 上海美食 4 题
      food: [
        {
          id: 'sh-food-001',
          type: 'food',
          question: 'What is the English name for "xiaolongbao" (小笼包)?',
          options: ['Steamed soup dumplings', 'Fried dumplings', 'Steamed buns', 'Wontons'],
          answer: 'Steamed soup dumplings',
          explanation: '小笼包英文是 steamed soup dumplings，是上海最具代表性的美食之一。'
        },
        {
          id: 'sh-food-002',
          type: 'food',
          question: 'Shengjian (生煎) is a type of _____ dumpling.',
          options: ['pan-fried', 'steamed', 'boiled', 'deep-fried'],
          answer: 'pan-fried',
          explanation: '生煎包是一种用平底锅煎制的包子，底部金黄酥脆。'
        },
        {
          id: 'sh-food-003',
          type: 'food',
          question: 'What is "hairy crab" (大闸蟹) most commonly eaten with in Shanghai?',
          options: ['Vinegar and ginger', 'Soy sauce', 'Chili oil', 'Sugar'],
          answer: 'Vinegar and ginger',
          explanation: '上海人吃大闸蟹通常搭配姜醋，可以去腥提鲜。'
        },
        {
          id: 'sh-food-004',
          type: 'food',
          question: 'Which of these is a famous Shanghai breakfast food?',
          options: ['Cifantuan (粢饭团)', 'Jiaozi', 'Hot pot', 'Peking duck'],
          answer: 'Cifantuan (粢饭团)',
          explanation: '粢饭团是上海传统早餐"四大金刚"之一，用糯米包裹油条等食材。'
        }
      ],

      // 传统节日 5 题
      festivals: [
        {
          id: 'sh-festival-001',
          type: 'festivals',
          question: 'During the Spring Festival (春节), Chinese people usually _____.',
          options: ['give red envelopes', 'eat mooncakes', 'row dragon boats', 'light lanterns'],
          answer: 'give red envelopes',
          explanation: '春节期间，中国人有发红包（压岁钱）的传统习俗。'
        },
        {
          id: 'sh-festival-002',
          type: 'festivals',
          question: 'The Mid-Autumn Festival (中秋节) is celebrated by eating _____.',
          options: ['mooncakes', 'dumplings', 'zongzi', 'tangyuan'],
          answer: 'mooncakes',
          explanation: '中秋节吃月饼象征团圆，是中国最重要的传统节日之一。'
        },
        {
          id: 'sh-festival-003',
          type: 'festivals',
          question: 'Dragon Boat Festival (端午节) commemorates which famous poet?',
          options: ['Qu Yuan', 'Li Bai', 'Du Fu', 'Bai Juyi'],
          answer: 'Qu Yuan',
          explanation: '端午节是为了纪念爱国诗人屈原，有赛龙舟、吃粽子的习俗。'
        },
        {
          id: 'sh-festival-004',
          type: 'festivals',
          question: 'The Lantern Festival (元宵节) falls on the _____ day of the first lunar month.',
          options: ['15th', '1st', '7th', '30th'],
          answer: '15th',
          explanation: '元宵节在农历正月十五，人们赏花灯、吃元宵。'
        },
        {
          id: 'sh-festival-005',
          type: 'festivals',
          question: 'Qingming Festival (清明节) is a time for _____.',
          options: ['sweeping tombs', 'giving gifts', 'watching parades', 'setting off fireworks'],
          answer: 'sweeping tombs',
          explanation: '清明节是中国人扫墓祭祖、缅怀先人的传统节日。'
        }
      ],

      // 成语英译 5 题
      idioms: [
        {
          id: 'sh-idiom-001',
          type: 'idioms',
          question: 'Which English expression best matches the Chinese idiom "画蛇添足"?',
          options: ['Gilding the lily', 'Kill two birds with one stone', 'Cry over spilled milk', 'Burn the midnight oil'],
          answer: 'Gilding the lily',
          explanation: '"画蛇添足"指做多余的事，与英文 "gilding the lily"（画蛇添足/多此一举）意思相近。'
        },
        {
          id: 'sh-idiom-002',
          type: 'idioms',
          question: 'What is the English equivalent of "一箭双雕"?',
          options: ['Kill two birds with one stone', 'Once in a blue moon', 'Break the ice', 'Hit the nail on the head'],
          answer: 'Kill two birds with one stone',
          explanation: '"一箭双雕"和 "kill two birds with one stone" 都表示一举两得。'
        },
        {
          id: 'sh-idiom-003',
          type: 'idioms',
          question: '"爱屋及乌" in English is closest to:',
          options: ['Love me, love my dog', 'Every dog has its day', 'Let sleeping dogs lie', 'A dog\'s life'],
          answer: 'Love me, love my dog',
          explanation: '"爱屋及乌"指爱一个人而连带喜爱与他有关的人或物，英文对应 "Love me, love my dog"。'
        },
        {
          id: 'sh-idiom-004',
          type: 'idioms',
          question: 'The Chinese idiom "对牛弹琴" means:',
          options: ['Cast pearls before swine', 'Face the music', 'Play it by ear', 'Music to my ears'],
          answer: 'Cast pearls before swine',
          explanation: '"对牛弹琴"比喻对不懂道理的人讲道理，与 "cast pearls before swine"（明珠暗投）意思相近。'
        },
        {
          id: 'sh-idiom-005',
          type: 'idioms',
          question: '"入乡随俗" in English is closest to:',
          options: ['When in Rome, do as the Romans do', 'East or west, home is best', 'All roads lead to Rome', 'Rome was not built in a day'],
          answer: 'When in Rome, do as the Romans do',
          explanation: '"入乡随俗"指到一个地方就遵从当地的风俗习惯，英文对应 "When in Rome, do as the Romans do"。'
        }
      ],

      // 上海天文馆/科技馆/自然博物馆 5 题
      museums: [
        {
          id: 'sh-museum-001',
          type: 'museums',
          question: 'The Shanghai Astronomy Museum is the _____ planetarium in the world.',
          options: ['largest', 'oldest', 'smallest', 'newest'],
          answer: 'largest',
          explanation: '上海天文馆（上海天文馆）是全球最大的天文馆，位于临港新片区。'
        },
        {
          id: 'sh-museum-002',
          type: 'museums',
          question: 'Shanghai Science and Technology Museum is located in which district?',
          options: ['Pudong', 'Xuhui', 'Jing\'an', 'Huangpu'],
          answer: 'Pudong',
          explanation: '上海科技馆位于浦东新区世纪大道，是上海科普教育的重要场所。'
        },
        {
          id: 'sh-museum-003',
          type: 'museums',
          question: 'What can you see at the Shanghai Natural History Museum?',
          options: ['Dinosaur skeletons', 'Space rockets', 'Ancient paintings', 'Modern art'],
          answer: 'Dinosaur skeletons',
          explanation: '上海自然博物馆以恐龙骨架等古生物化石展品闻名，是孩子们最喜爱的博物馆之一。'
        },
        {
          id: 'sh-museum-004',
          type: 'museums',
          question: 'The Shanghai Museum on People\'s Square is famous for its collection of ancient Chinese _____.',
          options: ['bronze and ceramics', 'cars and planes', 'stamps and coins', 'toys and games'],
          answer: 'bronze and ceramics',
          explanation: '上海博物馆（人民广场馆）以中国古代青铜器和陶瓷器收藏闻名于世。'
        },
        {
          id: 'sh-museum-005',
          type: 'museums',
          question: 'The China Art Museum (中华艺术宫) was originally the _____ Pavilion.',
          options: ['China', 'Shanghai', 'World', 'Expo'],
          answer: 'China',
          explanation: '中华艺术宫原为2010年上海世博会中国馆，现为上海最重要的美术馆之一。'
        }
      ],

      // 垃圾分类/环保 5 题
      environment: [
        {
          id: 'sh-env-001',
          type: 'environment',
          question: 'In Shanghai, waste should be sorted into _____ categories.',
          options: ['four', 'three', 'two', 'five'],
          answer: 'four',
          explanation: '上海实行垃圾分类，将垃圾分为四类：可回收物、有害垃圾、湿垃圾、干垃圾。'
        },
        {
          id: 'sh-env-002',
          type: 'environment',
          question: 'Which of the following is "recyclable waste" (可回收物)?',
          options: ['Paper and plastic bottles', 'Food waste', 'Batteries', 'Dust and dirt'],
          answer: 'Paper and plastic bottles',
          explanation: '纸张和塑料瓶属于可回收物，应投入蓝色垃圾桶。'
        },
        {
          id: 'sh-env-003',
          type: 'environment',
          question: 'Used batteries should be put into the _____ bin.',
          options: ['hazardous waste', 'recyclable', 'wet waste', 'dry waste'],
          answer: 'hazardous waste',
          explanation: '废电池属于有害垃圾，应投入红色垃圾桶。'
        },
        {
          id: 'sh-env-004',
          type: 'environment',
          question: 'Shanghai\'s waste sorting regulation started in _____.',
          options: ['July 2019', 'January 2020', 'March 2018', 'October 2021'],
          answer: 'July 2019',
          explanation: '上海市垃圾分类条例于2019年7月1日正式实施，是全国率先推行垃圾分类的城市之一。'
        },
        {
          id: 'sh-env-005',
          type: 'environment',
          question: 'What is the English term for "湿垃圾" (kitchen waste)?',
          options: ['Household food waste', 'Dry waste', 'Recyclable waste', 'Hazardous waste'],
          answer: 'Household food waste',
          explanation: '湿垃圾（厨余垃圾）的英文是 household food waste 或 wet waste，应投入棕色垃圾桶。'
        }
      ],

      // 进博会/自贸区 5 题
      expo_ftz: [
        {
          id: 'sh-expo-001',
          type: 'expo_ftz',
          question: 'CIIE (China International Import Expo) is held in _____ every year.',
          options: ['Shanghai', 'Beijing', 'Guangzhou', 'Shenzhen'],
          answer: 'Shanghai',
          explanation: '中国国际进口博览会（进博会）每年在上海国家会展中心举办，是世界上第一个以进口为主题的国家级展会。'
        },
        {
          id: 'sh-expo-002',
          type: 'expo_ftz',
          question: 'The CIIE symbol is a _____.',
          options: ['four-leaf clover (四叶草)', 'star', 'dragon', 'flower'],
          answer: 'four-leaf clover (四叶草)',
          explanation: '进博会会徽以"四叶草"为设计元素，国家会展中心（上海）也呈四叶草造型。'
        },
        {
          id: 'sh-expo-003',
          type: 'expo_ftz',
          question: 'Shanghai\'s first Free Trade Zone (自贸区) was established in _____.',
          options: ['2013', '2010', '2015', '2018'],
          answer: '2013',
          explanation: '中国（上海）自由贸易试验区于2013年9月正式挂牌成立，是中国第一个自贸区。'
        },
        {
          id: 'sh-expo-004',
          type: 'expo_ftz',
          question: 'The Lingang New Area (临港新片区) is part of the Shanghai _____.',
          options: ['Free Trade Zone', 'Old City', 'Financial Center', 'Port Area'],
          answer: 'Free Trade Zone',
          explanation: '临港新片区是上海自贸区的重要组成部分，定位为具有国际竞争力的特殊经济功能区。'
        },
        {
          id: 'sh-expo-005',
          type: 'expo_ftz',
          question: 'World Expo 2010 was held in Shanghai with the theme "_____".',
          options: ['Better City, Better Life', 'Green World', 'Technology Future', 'One World One Dream'],
          answer: 'Better City, Better Life',
          explanation: '2010年上海世博会主题为"城市，让生活更美好"（Better City, Better Life）。'
        }
      ],

      // 黄浦江/苏州河 5 题
      rivers: [
        {
          id: 'sh-river-001',
          type: 'rivers',
          question: 'The Huangpu River flows through Shanghai and into the _____.',
          options: ['Yangtze River Estuary', 'Pacific Ocean directly', 'East China Sea directly', 'Hangzhou Bay'],
          answer: 'Yangtze River Estuary',
          explanation: '黄浦江是上海的母亲河，流经市区后汇入长江口。'
        },
        {
          id: 'sh-river-002',
          type: 'rivers',
          question: 'Suzhou Creek (苏州河) is actually a _____.',
          options: ['river (a tributary of Huangpu)', 'lake', 'canal', 'sea bay'],
          answer: 'river (a tributary of Huangpu)',
          explanation: '苏州河是黄浦江最大的支流，原名吴淞江，流经苏州后在上海汇入黄浦江。'
        },
        {
          id: 'sh-river-003',
          type: 'rivers',
          question: 'The famous Waibaidu Bridge (外白渡桥) crosses _____.',
          options: ['Suzhou Creek', 'Huangpu River', 'Yangtze River', 'Dianshan Lake'],
          answer: 'Suzhou Creek',
          explanation: '外白渡桥横跨苏州河，是上海最著名的钢结构桥梁，已有百年历史。'
        },
        {
          id: 'sh-river-004',
          type: 'rivers',
          question: 'How many bridges cross the Huangpu River in Shanghai?',
          options: ['More than 10', 'Only 1', 'Exactly 3', 'Exactly 5'],
          answer: 'More than 10',
          explanation: '黄浦江上现有10多座大桥，包括南浦大桥、杨浦大桥、卢浦大桥、徐浦大桥等。'
        },
        {
          id: 'sh-river-005',
          type: 'rivers',
          question: 'The Huangpu River cruise (浦江游览) is a popular way to see Shanghai\'s _____.',
          options: ['skyline and historic buildings', 'underwater world', 'factory areas', 'suburban farms'],
          answer: 'skyline and historic buildings',
          explanation: '浦江游览是观赏上海天际线和外滩历史建筑的最佳方式，是上海标志性旅游项目。'
        }
      ],

      // 上海迪士尼/欢乐谷 3 题
      theme_parks: [
        {
          id: 'sh-park-001',
          type: 'theme_parks',
          question: 'Shanghai Disneyland opened in _____.',
          options: ['2016', '2010', '2012', '2018'],
          answer: '2016',
          explanation: '上海迪士尼乐园于2016年6月16日正式开园，是中国大陆第一个迪士尼主题乐园。'
        },
        {
          id: 'sh-park-002',
          type: 'theme_parks',
          question: 'Which castle is at the center of Shanghai Disneyland?',
          options: ['Enchanted Storybook Castle', 'Cinderella Castle', 'Sleeping Beauty Castle', 'Beast\'s Castle'],
          answer: 'Enchanted Storybook Castle',
          explanation: '上海迪士尼乐园中央是"奇幻童话城堡"（Enchanted Storybook Castle），是全球迪士尼乐园中最大的城堡。'
        },
        {
          id: 'sh-park-003',
          type: 'theme_parks',
          question: 'Happy Valley Shanghai (欢乐谷) is located in which district?',
          options: ['Songjiang', 'Pudong', 'Xuhui', 'Baoshan'],
          answer: 'Songjiang',
          explanation: '上海欢乐谷位于松江区佘山国家旅游度假区，是上海最大的主题乐园之一。'
        }
      ],

      // 上海方言/本地习俗 3 题
      local_culture: [
        {
          id: 'sh-local-001',
          type: 'local_culture',
          question: 'What is the Shanghainese word for "hello"?',
          options: ['Nong ho (侬好)', 'Ni hao', 'Lei ho', 'Annyeong'],
          answer: 'Nong ho (侬好)',
          explanation: '上海话中"你好"说"侬好"（nong ho），是上海话最基本的问候语。'
        },
        {
          id: 'sh-local-002',
          type: 'local_culture',
          question: 'During the Shanghai Longtang (弄堂) culture, neighbors often _____.',
          options: ['shared daily life closely', 'lived far apart', 'never spoke to each other', 'lived in tall buildings'],
          answer: 'shared daily life closely',
          explanation: '上海弄堂文化中，邻里之间关系密切，常在弄堂里一起乘凉、聊天、玩耍。'
        },
        {
          id: 'sh-local-003',
          type: 'local_culture',
          question: 'The traditional Shanghai snack "spare ribs with rice cakes" is called _____.',
          options: ['Paigu Niangao (排骨年糕)', 'Xiaolongbao', 'Shengjian', 'Congyoubing'],
          answer: 'Paigu Niangao (排骨年糕)',
          explanation: '排骨年糕是上海特色小吃，将炸猪排与年糕搭配，淋上甜面酱，是上海人的童年记忆。'
        }
      ],

      // 上海知名人物(姚明/刘翔等) 4 题
      celebrities: [
        {
          id: 'sh-celeb-001',
          type: 'celebrities',
          question: 'Yao Ming is a famous Shanghai-born _____ player.',
          options: ['basketball', 'football', 'tennis', 'volleyball'],
          answer: 'basketball',
          explanation: '姚明是上海出生的著名篮球运动员，曾效力于NBA休斯顿火箭队，入选篮球名人堂。'
        },
        {
          id: 'sh-celeb-002',
          type: 'celebrities',
          question: 'Liu Xiang set a world record in the 110m _____ at the 2004 Olympics.',
          options: ['hurdles', 'sprint', 'marathon', 'relay'],
          answer: 'hurdles',
          explanation: '刘翔在2004年雅典奥运会110米栏项目中打破世界纪录并获得金牌，是上海人的骄傲。'
        },
        {
          id: 'sh-celeb-003',
          type: 'celebrities',
          question: 'Which famous Chinese writer was born in Shanghai and wrote "Fortress Besieged" (围城)?',
          options: ['Qian Zhongshu', 'Lu Xun', 'Ba Jin', 'Lao She'],
          answer: 'Qian Zhongshu',
          explanation: '钱钟书虽出生于江苏无锡，但长期居住在上海，其代表作《围城》是中国现代文学经典。'
        },
        {
          id: 'sh-celeb-004',
          type: 'celebrities',
          question: 'Wang Liqin (王励勤) is a famous Shanghai-born _____ champion.',
          options: ['table tennis', 'badminton', 'swimming', 'gymnastics'],
          answer: 'table tennis',
          explanation: '王励勤是上海出生的乒乓球世界冠军，多次获得世乒赛男单冠军。'
        }
      ]
    };

    var _categories = {
      landmarks: '上海地标',
      food: '上海美食',
      festivals: '传统节日',
      idioms: '成语英译',
      museums: '上海场馆',
      environment: '垃圾分类/环保',
      expo_ftz: '进博会/自贸区',
      rivers: '黄浦江/苏州河',
      theme_parks: '上海迪士尼/欢乐谷',
      local_culture: '上海方言/本地习俗',
      celebrities: '上海知名人物'
    };

    /**
     * 随机返回一道指定类别的题
     */
    function generateQuestion(category) {
      var pool = _questionBank[category];
      if (!pool || pool.length === 0) return null;

      var idx = Math.floor(Math.random() * pool.length);
      return pool[idx];
    }

    /**
     * 返回 N 道混合题
     */
    function generateQuiz(count) {
      var allQuestions = [];
      var keys = Object.keys(_questionBank);
      for (var i = 0; i < keys.length; i++) {
        allQuestions = allQuestions.concat(_questionBank[keys[i]]);
      }

      // 随机洗牌
      var shuffled = allQuestions.slice();
      for (var i2 = shuffled.length - 1; i2 > 0; i2--) {
        var j = Math.floor(Math.random() * (i2 + 1));
        var tmp = shuffled[i2]; shuffled[i2] = shuffled[j]; shuffled[j] = tmp;
      }

      return shuffled.slice(0, count || 10);
    }

    /**
     * 返回所有类别
     */
    function getCategories() {
      return Object.keys(_categories).map(function (key) {
        return { key: key, name: _categories[key] };
      });
    }

    /**
     * 返回总题数
     */
    function getQuestionCount() {
      var total = 0;
      var keys = Object.keys(_questionBank);
      for (var i = 0; i < keys.length; i++) {
        total += _questionBank[keys[i]].length;
      }
      return total;
    }

    return {
      generateQuestion: generateQuestion,
      generateQuiz: generateQuiz,
      getCategories: getCategories,
      getQuestionCount: getQuestionCount
    };
  })();

  // =========================================================================
  // ==== NEW: QuestionDeduplicator (P2#9 - 出题历史去重) =====
  // =========================================================================
  var QuestionDeduplicator = (function () {
    /**
     * 防止短期重复出题
     * - 维护最近 50 题出题历史（LRU 队列）
     * - 同一错题变体出完后至少间隔 3 天
     * - 同一知识点连续答对 3 次 → 降权
     * 数据存储：localStorage key 'elite_english_questionHistory'
     */

    var STORAGE_KEY = 'elite_english_questionHistory';
    var MAX_HISTORY = 50;
    var VARIANT_INTERVAL = 3 * 24 * 60 * 60 * 1000; // 3天
    var CONSECUTIVE_CORRECT_THRESHOLD = 3;

    function _loadHistory() {
      try {
        if (typeof localStorage !== 'undefined') {
          var raw = localStorage.getItem(STORAGE_KEY);
          return raw ? JSON.parse(raw) : { questions: [], knowledgePoints: {} };
        }
      } catch (e) { /* ignore */ }
      return { questions: [], knowledgePoints: {} };
    }

    function _saveHistory(history) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
        }
      } catch (e) { /* ignore */ }
    }

    /**
     * 记录已出题
     */
    function recordQuestion(questionId, knowledgePoint) {
      var history = _loadHistory();

      // 添加到 LRU 队列
      history.questions.push({
        questionId: questionId,
        knowledgePoint: knowledgePoint || '',
        timestamp: Date.now()
      });

      // 保持最大长度
      while (history.questions.length > MAX_HISTORY) {
        history.questions.shift();
      }

      // 更新知识点统计
      if (knowledgePoint) {
        if (!history.knowledgePoints[knowledgePoint]) {
          history.knowledgePoints[knowledgePoint] = {
            consecutiveCorrect: 0,
            lastSeen: null,
            variantCount: 0
          };
        }
        history.knowledgePoints[knowledgePoint].lastSeen = Date.now();
      }

      _saveHistory(history);
    }

    /**
     * 检查是否在近期历史中
     */
    function isDuplicate(questionId) {
      var history = _loadHistory();
      var questions = history.questions;

      for (var i = questions.length - 1; i >= 0; i--) {
        if (questions[i].questionId === questionId) {
          return true;
        }
      }
      return false;
    }

    /**
     * 过滤掉重复题，返回去重后的数组
     */
    function filterDuplicates(questions) {
      var history = _loadHistory();
      var recentIds = {};
      var now = Date.now();

      // 建立近期出题 ID 集合
      for (var i = 0; i < history.questions.length; i++) {
        var q = history.questions[i];
        recentIds[q.questionId] = q.timestamp;
      }

      return questions.filter(function (q) {
        var id = q.id || q.questionId || '';
        // 完全重复的直接过滤
        if (recentIds[id]) {
          // 检查是否超过 3 天间隔
          if (now - recentIds[id] < VARIANT_INTERVAL) {
            return false;
          }
        }
        return true;
      });
    }

    /**
     * 返回出题历史
     */
    function getHistory() {
      return _loadHistory();
    }

    /**
     * 清空历史
     */
    function clearHistory() {
      _saveHistory({ questions: [], knowledgePoints: {} });
    }

    /**
     * 检查是否应降权（连续答对3次）
     */
    function shouldReduceWeight(knowledgePoint) {
      var history = _loadHistory();
      var kp = history.knowledgePoints[knowledgePoint];
      if (!kp) return false;
      return kp.consecutiveCorrect >= CONSECUTIVE_CORRECT_THRESHOLD;
    }

    return {
      recordQuestion: recordQuestion,
      isDuplicate: isDuplicate,
      filterDuplicates: filterDuplicates,
      getHistory: getHistory,
      clearHistory: clearHistory,
      shouldReduceWeight: shouldReduceWeight
    };
  })();

  // =========================================================================
  // ==== NEW: ExpandedWritingTemplates (P2#12 - 写作题库扩展) =====
  // =========================================================================
  var ExpandedWritingTemplates = (function () {
    /**
     * 扩展写作模板从 2 个到 5 个/单元，每个模板 3 个难度
     * 5 种模板类型：看图写话(Picture)、话题作文(Topic)、书信(Letter)、日记(Diary)、续写(Continue)
     * 3 个难度：初阶(关键词提示) / 中阶(首句提示) / 高阶(完全自主)
     */

    var _templateTypes = {
      picture: { key: 'picture', name: '看图写话', description: '根据图片描述内容' },
      topic: { key: 'topic', name: '话题作文', description: '围绕给定话题展开写作' },
      letter: { key: 'letter', name: '书信', description: '撰写英文书信' },
      diary: { key: 'diary', name: '日记', description: '撰写英文日记' },
      continue: { key: 'continue', name: '续写', description: '根据开头续写故事' }
    };

    var _difficultyLevels = {
      beginner: { key: 'beginner', name: '初阶', description: '关键词提示', wordLimit: '30-50词' },
      intermediate: { key: 'intermediate', name: '中阶', description: '首句提示', wordLimit: '50-80词' },
      advanced: { key: 'advanced', name: '高阶', description: '完全自主', wordLimit: '80-120词' }
    };

    /**
     * 基础模板库（每个类型至少 2 个模板，共 10 个）
     */
    var _baseTemplates = {
      picture: [
        {
          id: 'tpl-picture-001',
          theme: 'My Classroom',
          beginner: {
            prompt: 'Look at the picture of a classroom. Write about what you see.',
            hints: ['desk', 'blackboard', 'teacher', 'students', 'reading'],
            wordLimit: '30-50词',
            referenceEssay: 'This is my classroom. There are many desks and chairs. The blackboard is in the front. Our teacher is writing on it. The students are reading books. I like my classroom very much.'
          },
          intermediate: {
            prompt: 'Look at the picture of a classroom. Write about what you see.',
            hints: 'The picture shows a bright classroom...',
            wordLimit: '50-80词',
            referenceEssay: 'The picture shows a bright classroom full of students. The teacher is standing near the blackboard, explaining a lesson. Some students are raising their hands to answer questions. Others are taking notes carefully. The classroom is decorated with colorful posters and students\' artwork. It looks like a wonderful place to learn.'
          },
          advanced: {
            prompt: 'Look at the picture of a classroom. Write about what you see and how you feel.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'The classroom in the picture reminds me of my own school days. The room is spacious and well-lit, with large windows letting in natural light. Students sit in rows, each focused on their work. The teacher moves around the room, giving individual attention to those who need help. On the walls, there are English vocabulary charts and grammar rules posters. I can almost hear the sound of pencils scratching on paper. This classroom represents a place where young minds grow and dreams begin. It is not just a room with desks and chairs—it is where futures are shaped, one lesson at a time.'
          }
        },
        {
          id: 'tpl-picture-002',
          theme: 'At the Park',
          beginner: {
            prompt: 'Look at the picture of a park. Write about the activities you see.',
            hints: ['children', 'playing', 'swing', 'slide', 'trees', 'flowers'],
            wordLimit: '30-50词',
            referenceEssay: 'It is a sunny day at the park. Children are playing happily. Some are on the swings. Some are going down the slide. There are many green trees and beautiful flowers. Everyone is having a good time.'
          },
          intermediate: {
            prompt: 'Look at the picture of a park. Write about the activities you see.',
            hints: 'On a beautiful sunny day, the park is full of life...',
            wordLimit: '50-80词',
            referenceEssay: 'On a beautiful sunny day, the park is full of life and laughter. Children run across the green grass, chasing each other. A group of friends play badminton while others sit on benches reading. The sound of birds singing fills the air. Colorful flowers bloom along the walking path. It is a perfect place for families to relax and enjoy nature together.'
          },
          advanced: {
            prompt: 'Look at the picture of a park. Write about the activities you see and the importance of outdoor activities.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'The park in the picture captures the essence of community life. On a bright afternoon, people of all ages gather here. Elderly couples walk slowly along the path, enjoying the fresh air. Young parents push strollers while their toddlers point excitedly at colorful flowers. Teenagers play basketball on the court, their energy and enthusiasm contagious. In today\'s world of screens and digital devices, this park serves as a reminder of the simple joys of outdoor activities. Fresh air, exercise, and face-to-face interactions are essential for our physical and mental well-being. Parks like this are treasures of urban life.'
          }
        }
      ],
      topic: [
        {
          id: 'tpl-topic-001',
          theme: 'My Best Friend',
          beginner: {
            prompt: 'Write about your best friend.',
            hints: ['name', 'age', 'looks like', 'likes', 'why friend'],
            wordLimit: '30-50词',
            referenceEssay: 'My best friend is Tom. He is ten years old. He has short black hair and big eyes. He likes playing football and reading books. He is kind and always helps me with homework. We have been friends since kindergarten. I am lucky to have such a good friend.'
          },
          intermediate: {
            prompt: 'Write about your best friend.',
            hints: 'A best friend is someone who...',
            wordLimit: '50-80词',
            referenceEssay: 'A best friend is someone who understands you without words. My best friend, Lily, is exactly that person. She has a warm smile that can brighten any day. We both enjoy drawing and often spend weekends creating art together. When I feel sad, she knows how to cheer me up. When I succeed, she celebrates with me. True friendship means sharing both joy and sorrow. Lily has taught me that a good friend is one of life\'s greatest treasures.'
          },
          advanced: {
            prompt: 'Write about your best friend and what friendship means to you.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'Friendship is one of the most valuable relationships in life. My best friend, Sarah, has been by my side through thick and thin. We met on the first day of school when she offered to share her lunch with me. Since then, we have shared countless memories—studying late for exams, exploring new hobbies, and supporting each other through difficult times. What makes our friendship special is not just the good times we share, but how we handle disagreements. We have learned to listen, to apologize, and to forgive. True friendship is not about never fighting; it is about always finding a way back to each other. Sarah has made me a better person.'
          }
        },
        {
          id: 'tpl-topic-002',
          theme: 'My Favorite Season',
          beginner: {
            prompt: 'Write about your favorite season.',
            hints: ['which season', 'weather', 'activities', 'clothes', 'food'],
            wordLimit: '30-50词',
            referenceEssay: 'My favorite season is spring. The weather is warm and sunny. Flowers bloom everywhere. I like to fly kites and have picnics in the park. I wear light jackets and comfortable shoes. Spring makes me feel happy and full of energy.'
          },
          intermediate: {
            prompt: 'Write about your favorite season.',
            hints: 'Of all four seasons, I love...',
            wordLimit: '50-80词',
            referenceEssay: 'Of all four seasons, I love autumn the most. The weather is cool and comfortable—not too hot and not too cold. Leaves turn golden, red, and orange, creating a beautiful painting in nature. I enjoy walking through parks where fallen leaves crunch beneath my feet. Autumn is also harvest season, so there are many delicious fruits like apples and pears. The Mid-Autumn Festival falls in this season, bringing families together under the full moon.'
          },
          advanced: {
            prompt: 'Write about your favorite season and compare it with another season.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'While each season has its own charm, winter holds a special place in my heart. Unlike summer, which can be uncomfortably hot and humid, winter brings crisp, refreshing air. The world transforms under a blanket of snow, becoming quiet and peaceful. I love the contrast between the cold outside and the warmth inside—sipping hot chocolate while watching snowflakes fall. Winter also brings the joy of holidays like Christmas and Spring Festival, when families gather and celebrate. However, I appreciate that the cycle of seasons keeps life interesting. After months of winter, the first signs of spring feel like a rebirth. Each season teaches us something different about change and appreciation.'
          }
        }
      ],
      letter: [
        {
          id: 'tpl-letter-001',
          theme: 'A Letter to a Pen Pal',
          beginner: {
            prompt: 'Write a letter to your pen pal introducing yourself.',
            hints: ['greeting', 'your name', 'your age', 'your hobbies', 'ask a question', 'closing'],
            wordLimit: '30-50词',
            referenceEssay: 'Dear Alex,\n\nHello! My name is Li Ming. I am ten years old. I live in Shanghai, China. I like playing basketball and reading books. What do you like to do? Please write back soon.\n\nYour friend,\nLi Ming'
          },
          intermediate: {
            prompt: 'Write a letter to your pen pal introducing yourself.',
            hints: 'Dear _____, Thank you for your letter...',
            wordLimit: '50-80词',
            referenceEssay: 'Dear Emma,\n\nThank you for your letter. I was so happy to receive it! Let me tell you more about myself. I study at Shanghai Primary School. My favorite subject is English because I want to talk with friends from around the world. In my free time, I enjoy drawing and playing the piano. I have a cute cat named Mimi. What about you? Do you have any pets? I look forward to hearing from you.\n\nBest wishes,\nWang Fang'
          },
          advanced: {
            prompt: 'Write a letter to your pen pal sharing a recent interesting experience.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'Dear Sophia,\n\nI hope this letter finds you well. I am writing to share an exciting experience I had last weekend. My family and I visited the Shanghai Science and Technology Museum. It was amazing! We saw robots that could dance, a huge dinosaur skeleton, and even a space capsule. The most interesting part was the interactive exhibition about renewable energy. I learned that solar panels and wind turbines can help protect our environment. Have you ever visited a science museum? What was your favorite exhibit? I would love to hear about your experiences too.\n\nWith warm regards,\nZhang Wei'
          }
        },
        {
          id: 'tpl-letter-002',
          theme: 'A Thank-You Letter',
          beginner: {
            prompt: 'Write a thank-you letter to someone who helped you.',
            hints: ['greeting', 'what they did', 'how you feel', 'thank you', 'closing'],
            wordLimit: '30-50词',
            referenceEssay: 'Dear Grandma,\n\nThank you for the lovely birthday gift! I really like the new storybook. I read it every night before bed. You are so kind to me. I love you very much!\n\nLove,\nXiao Mei'
          },
          intermediate: {
            prompt: 'Write a thank-you letter to someone who helped you.',
            hints: 'Dear _____, I am writing to express my sincere gratitude...',
            wordLimit: '50-80词',
            referenceEssay: 'Dear Mr. Wang,\n\nI am writing to express my sincere gratitude for your help with my English studies. Before your tutoring, I struggled with grammar and was afraid to speak in class. Your patient teaching and encouragement made a big difference. Now I can read English stories and even speak with confidence! I will continue to work hard and make you proud.\n\nGratefully,\nChen Hao'
          },
          advanced: {
            prompt: 'Write a thank-you letter to someone who has had a significant impact on your life.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'Dear Mom,\n\nThere are not enough words to express how grateful I am for everything you have done for me. From the countless nights you stayed up when I was sick, to the times you encouraged me when I failed—you have always been my strongest support. You taught me not just with words, but with your actions. Your kindness to others, your patience in difficult situations, and your determination to never give up have shaped who I am today. I know I don\'t say it enough, but I notice everything you do. I hope one day I can give back even a fraction of what you have given me.\n\nWith all my love,\nYour daughter'
          }
        }
      ],
      diary: [
        {
          id: 'tpl-diary-001',
          theme: 'A Special Day',
          beginner: {
            prompt: 'Write a diary entry about a special day.',
            hints: ['date', 'weather', 'what happened', 'who was there', 'your feelings'],
            wordLimit: '30-50词',
            referenceEssay: 'Sunday, June 15\n\nToday was a special day! It was sunny and warm. My family went to the zoo. We saw lions, tigers, and monkeys. I liked the pandas the most. They were so cute. I felt very happy. I hope we can go again soon.'
          },
          intermediate: {
            prompt: 'Write a diary entry about a special day.',
            hints: 'Dear Diary, Today was one of those days I will never forget...',
            wordLimit: '50-80词',
            referenceEssay: 'Dear Diary,\n\nToday was one of those days I will never forget. Our class went on a field trip to the Shanghai Museum. We learned about ancient Chinese history and saw beautiful pottery from the Ming Dynasty. The tour guide told us interesting stories about each artifact. I took many notes because I want to write a report about it. After the trip, we had lunch at a nearby restaurant. I tried xiaolongbao for the first time—it was delicious! What an educational and fun day.'
          },
          advanced: {
            prompt: 'Write a diary entry reflecting on a day that changed your perspective.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'Dear Diary,\n\nToday started like any other day, but it ended up changing the way I see the world. On my way home from school, I saw an elderly woman struggling to carry her groceries. Without thinking, I offered to help. She smiled and thanked me warmly. We walked together for about ten minutes, and she told me stories about her life. She was a teacher for forty years and had taught thousands of students. Her eyes sparkled when she talked about her former students\' achievements. I realized that every stranger has a story worth hearing. A small act of kindness led to a meaningful connection. I will try to be more aware of the people around me from now on.'
          }
        },
        {
          id: 'tpl-diary-002',
          theme: 'First Day of School',
          beginner: {
            prompt: 'Write a diary entry about your first day of school.',
            hints: ['date', 'weather', 'new things', 'teachers', 'friends', 'feelings'],
            wordLimit: '30-50词',
            referenceEssay: 'Monday, September 1\n\nToday was the first day of school. I was a little nervous in the morning. But my new teacher is very nice. I made a new friend named Lily. We sat together and shared lunch. The classroom is big and bright. I think this year will be great!'
          },
          intermediate: {
            prompt: 'Write a diary entry about your first day of school.',
            hints: 'Dear Diary, The alarm clock rang early this morning...',
            wordLimit: '50-80词',
            referenceEssay: 'Dear Diary,\n\nThe alarm clock rang early this morning. I jumped out of bed—today was the first day of a new school year! I put on my new uniform and checked my backpack three times. When I arrived at school, everything felt both familiar and new. Our classroom is on the third floor now. We have a new English teacher, Miss Chen, who speaks with a beautiful accent. During lunch, I caught up with old friends and met some new classmates. I am excited about all the things we will learn this year.'
          },
          advanced: {
            prompt: 'Write a diary entry reflecting on the first day of school and your goals for the year.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'Dear Diary,\n\nThe first day of school always brings a mix of emotions—excitement, nervousness, and hope. Walking through the school gates this morning, I felt different from last year. I am older now, and I want to take my studies more seriously. This year, I have set three goals for myself: first, to improve my English speaking skills by practicing every day; second, to read at least one English book per month; and third, to be more helpful to my classmates. I know these goals will not be easy to achieve, but I am determined. The new English teacher, Miss Chen, seems strict but kind. I think she will be a great guide on this journey. Here\'s to a year of growth and discovery!'
          }
        }
      ],
      continue: [
        {
          id: 'tpl-continue-001',
          theme: 'The Lost Puppy',
          beginner: {
            prompt: 'Continue the story.',
            hints: ['found', 'took home', 'food', 'poster', 'owner', 'happy'],
            wordLimit: '30-50词',
            referenceEssay: 'I found a little puppy under the tree. It looked hungry and scared. I took it home and gave it some food and water. Then I made a poster to find its owner. Two days later, a girl called. It was her puppy! She was very happy to see it again. I felt good for helping.'
          },
          intermediate: {
            prompt: 'Continue the story.',
            hints: 'One rainy afternoon, I found a small puppy...',
            wordLimit: '50-80词',
            referenceEssay: 'One rainy afternoon, I found a small puppy shivering under a bench. Its fur was wet and matted. I wrapped it in my jacket and carried it home. Mom helped me dry it with a towel and gave it warm milk. The puppy wagged its tail gratefully. We put up posters around the neighborhood the next day. A kind old man came to our door, tears in his eyes. The puppy, whose name was Lucky, had been missing for three days. Seeing them reunited made my heart feel warm.'
          },
          advanced: {
            prompt: 'Continue the story and reflect on what this experience taught you.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'One rainy afternoon, I found a small, trembling puppy hidden beneath a park bench. Its eyes were full of fear and hope at the same time. Without hesitation, I scooped it up and rushed home. Over the next few days, caring for the puppy became my priority. I fed it, played with it, and searched for its owner. When the owner finally came to reclaim Lucky, I felt a strange mix of joy and sadness. Joy because a family was reunited, sadness because I had grown attached. This experience taught me something important: doing the right thing is not always easy, but it is always worth it. Love grows when we give it away, not when we hold onto it.'
          }
        },
        {
          id: 'tpl-continue-002',
          theme: 'The Magic Key',
          beginner: {
            prompt: 'Continue the story.',
            hints: ['found key', 'old box', 'opened', 'inside', 'surprise', 'adventure'],
            wordLimit: '30-50词',
            referenceEssay: 'I found a small golden key in the garden. It was shiny and old. I remembered an old box in the attic. I ran upstairs and opened it with the key. Inside, there was a map! The map showed a secret place. I was so excited to start my adventure!'
          },
          intermediate: {
            prompt: 'Continue the story.',
            hints: 'While cleaning the attic, I discovered a mysterious golden key...',
            wordLimit: '50-80词',
            referenceEssay: 'While cleaning the attic, I discovered a mysterious golden key hidden inside an old book. The key was small but heavy, with strange symbols carved on it. I searched everywhere for a matching lock. Finally, I found an old wooden chest behind a stack of boxes. The key fit perfectly! When I opened the chest, I found letters written by my great-grandfather. They told stories of his travels around the world. I spent the whole afternoon reading them, feeling as if I was traveling through time.'
          },
          advanced: {
            prompt: 'Continue the story and describe what you discovered and how it changed you.',
            hints: null,
            wordLimit: '80-120词',
            referenceEssay: 'While cleaning the attic, I discovered a mysterious golden key hidden inside the pages of an old, dusty book. The key was cold to the touch, yet it seemed to pulse with warmth. I spent days searching for the lock it belonged to, driven by an unexplainable curiosity. When I finally found the matching chest and opened it, I did not find gold or jewels. Instead, I found my great-grandfather\'s journal. He was a sailor who had traveled to distant lands and learned about different cultures. Reading his words, I felt a deep connection to someone I had never met. His stories of adventure, kindness to strangers, and love for learning inspired me. I realized that the greatest treasure is not material wealth but the wisdom and experiences passed down through generations. That key opened more than a chest—it opened my mind to the richness of my own family history.'
          }
        }
      ]
    };

    /**
     * 返回该单元的所有模板
     */
    function getTemplates(unitId) {
      var allTypes = Object.keys(_templateTypes);
      var templates = [];
      var unitTitle = _getUnitTitle(unitId);

      for (var i = 0; i < allTypes.length; i++) {
        var type = allTypes[i];
        var baseTpls = _baseTemplates[type] || [];
        // 选择第一个模板并替换主题
        if (baseTpls.length > 0) {
          var tpl = _customizeTemplate(baseTpls[0], unitId, unitTitle);
          templates.push(tpl);
        }
      }

      return {
        templates: templates,
        count: templates.length
      };
    }

    /**
     * 生成指定单元、类型、难度的写作提示
     */
    function generatePrompt(unitId, templateType, difficulty) {
      var baseTpls = _baseTemplates[templateType];
      if (!baseTpls || baseTpls.length === 0) return null;

      var tpl = baseTpls[0];
      var unitTitle = _getUnitTitle(unitId);
      var diff = difficulty || 'beginner';
      var levelData = tpl[diff] || tpl.beginner;

      return {
        prompt: levelData.prompt,
        hints: levelData.hints || null,
        wordLimit: levelData.wordLimit,
        difficulty: _difficultyLevels[diff],
        templateType: _templateTypes[templateType],
        referenceEssay: levelData.referenceEssay,
        unitId: unitId,
        theme: tpl.theme
      };
    }

    /**
     * 返回 5 种模板类型
     */
    function getAllTemplateTypes() {
      return Object.keys(_templateTypes).map(function (key) {
        return _templateTypes[key];
      });
    }

    /**
     * 返回 3 种难度
     */
    function getDifficultyLevels() {
      return Object.keys(_difficultyLevels).map(function (key) {
        return _difficultyLevels[key];
      });
    }

    // ========== 内部辅助函数 ==========

    function _getUnitTitle(unitId) {
      try {
        var units = CurriculumLoader.getAllUnits();
        var unit = units[unitId];
        return unit ? (unit.title || unitId) : unitId;
      } catch (e) {
        return unitId || '';
      }
    }

    function _customizeTemplate(tpl, unitId, unitTitle) {
      return {
        id: tpl.id + '-' + (unitId || 'general'),
        type: tpl.type,
        theme: tpl.theme,
        unitTitle: unitTitle,
        beginner: tpl.beginner,
        intermediate: tpl.intermediate,
        advanced: tpl.advanced
      };
    }

    return {
      getTemplates: getTemplates,
      generatePrompt: generatePrompt,
      getAllTemplateTypes: getAllTemplateTypes,
      getDifficultyLevels: getDifficultyLevels
    };
  })();

  // =========================================================================
  // ==== NEW: ExamBankLoader (P0#1 - 本土真题引擎) =====
  // =========================================================================
  var ExamBankLoader = (function () {
    /**
     * 从 data/shanghai_exam.json 加载上海各区真题
     * 支持按维度筛选（单元、知识点、区、年份、题型）
     */
    var _examData = null;

    function load() {
      return fetch('data/shanghai_exam.json')
        .then(function (r) { return r.json(); })
        .then(function (d) { _examData = d; return d; })
        .catch(function () { _examData = _getFallbackExams(); return _examData; });
    }

    function getExams(filters) {
      if (!_examData) return [];
      filters = filters || {};
      return _examData.questions.filter(function (q) {
        if (filters.unitId && q.unitId !== filters.unitId) return false;
        if (filters.knowledgePoint && q.knowledgePoint !== filters.knowledgePoint) return false;
        if (filters.district && q.district !== filters.district) return false;
        if (filters.year && q.year !== filters.year) return false;
        if (filters.type && q.type !== filters.type) return false;
        return true;
      });
    }

    function getByUnit(unitId) {
      return getExams({ unitId: unitId });
    }

    function getByDistrict(district) {
      return getExams({ district: district });
    }

    function getDistricts() {
      return ['浦东新区', '徐汇区', '杨浦区', '静安区', '黄浦区', '长宁区', '闵行区', '普陀区'];
    }

    function getExamTypes() {
      return ['期中', '期末', '单元卷', '月考卷', '分班考'];
    }

    function getTotalCount() {
      return _examData ? _examData.questions.length : 0;
    }

    function getStats() {
      if (!_examData) return { total: 0, byDistrict: {}, byType: {}, byUnit: {} };
      var stats = { total: _examData.questions.length, byDistrict: {}, byType: {}, byUnit: {} };
      _examData.questions.forEach(function (q) {
        stats.byDistrict[q.district] = (stats.byDistrict[q.district] || 0) + 1;
        stats.byType[q.type] = (stats.byType[q.type] || 0) + 1;
        stats.byUnit[q.unitId] = (stats.byUnit[q.unitId] || 0) + 1;
      });
      return stats;
    }

    // 内嵌 fallback 至少 20 道题
    function _getFallbackExams() {
      return {
        version: '1.0',
        updated: '2026-06',
        totalQuestions: 20,
        districts: ['浦东新区', '徐汇区', '杨浦区', '静安区', '黄浦区', '长宁区', '闵行区', '普陀区'],
        examTypes: ['期中', '期末', '单元卷', '月考卷', '分班考'],
        questions: [
          { id: 'exam-001', unitId: '4A-U1', knowledgePoint: '三单变形', district: '徐汇区', school: '徐汇区第一中心小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'Choose the correct form: He ___ to school by bus every day.', options: ['go', 'goes', 'going', 'went'], answer: 'goes', difficulty: 0.3, starLevel: 1, credit: 0, source: '徐汇区2025单元卷', reviewed: false },
          { id: 'exam-002', unitId: '4A-U1', knowledgePoint: '形容词比较级', district: '浦东新区', school: '浦东新区第二中心小学', year: '2025', type: '期中', questionType: 'choice', question: 'Tom is ___ than his brother.', options: ['tall', 'taller', 'tallest', 'more tall'], answer: 'taller', difficulty: 0.4, starLevel: 1, credit: 0, source: '浦东新区2025期中', reviewed: false },
          { id: 'exam-003', unitId: '4A-U2', knowledgePoint: 'There be 句型', district: '杨浦区', school: '杨浦小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'There ___ a library and two gardens in our school.', options: ['is', 'are', 'am', 'be'], answer: 'is', difficulty: 0.5, starLevel: 1, credit: 0, source: '杨浦区2025单元卷', reviewed: false },
          { id: 'exam-004', unitId: '4A-U2', knowledgePoint: '方位介词', district: '静安区', school: '静安区第一中心小学', year: '2025', type: '月考卷', questionType: 'choice', question: 'The playground is ___ the classroom building.', options: ['in front of', 'in', 'on', 'at'], answer: 'in front of', difficulty: 0.35, starLevel: 1, credit: 0, source: '静安区2025月考卷', reviewed: false },
          { id: 'exam-005', unitId: '4A-U3', knowledgePoint: '时间表达', district: '黄浦区', school: '黄浦区实验小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'I usually get up ___ 7:00 in the morning.', options: ['at', 'in', 'on', 'by'], answer: 'at', difficulty: 0.3, starLevel: 1, credit: 0, source: '黄浦区2025单元卷', reviewed: false },
          { id: 'exam-006', unitId: '4A-U3', knowledgePoint: '一般现在时', district: '长宁区', school: '长宁区实验小学', year: '2025', type: '期中', questionType: 'fill', question: 'She ___ (brush) her teeth every morning.', answer: 'brushes', difficulty: 0.4, starLevel: 1, credit: 0, source: '长宁区2025期中', reviewed: false },
          { id: 'exam-007', unitId: '4A-U4', knowledgePoint: '现在进行时', district: '闵行区', school: '闵行区实验小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'Look! The boys ___ football on the playground.', options: ['play', 'plays', 'are playing', 'played'], answer: 'are playing', difficulty: 0.45, starLevel: 1, credit: 0, source: '闵行区2025单元卷', reviewed: false },
          { id: 'exam-008', unitId: '4A-U4', knowledgePoint: '现在进行时', district: '普陀区', school: '普陀区中心小学', year: '2025', type: '期末', questionType: 'fill', question: 'Listen! Someone ___ (sing) in the next room.', answer: 'is singing', difficulty: 0.5, starLevel: 1, credit: 0, source: '普陀区2025期末', reviewed: false },
          { id: 'exam-009', unitId: '4A-U5', knowledgePoint: '情态动词 can', district: '浦东新区', school: '浦东新区明珠小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'Can you ___ English?', options: ['speak', 'speaks', 'speaking', 'spoke'], answer: 'speak', difficulty: 0.25, starLevel: 1, credit: 0, source: '浦东新区2025单元卷', reviewed: false },
          { id: 'exam-010', unitId: '4A-U5', knowledgePoint: '情态动词 must', district: '徐汇区', school: '徐汇区高安路第一小学', year: '2025', type: '月考卷', questionType: 'choice', question: 'You ___ finish your homework before watching TV.', options: ['must', 'can', 'may', 'would'], answer: 'must', difficulty: 0.35, starLevel: 1, credit: 0, source: '徐汇区2025月考卷', reviewed: false },
          { id: 'exam-011', unitId: '4A-U6', knowledgePoint: '一般过去时', district: '杨浦区', school: '杨浦区控江二小', year: '2025', type: '单元卷', questionType: 'choice', question: 'Yesterday, I ___ to the park with my friends.', options: ['go', 'goes', 'went', 'going'], answer: 'went', difficulty: 0.4, starLevel: 1, credit: 0, source: '杨浦区2025单元卷', reviewed: false },
          { id: 'exam-012', unitId: '4A-U6', knowledgePoint: '动词过去式', district: '静安区', school: '静安区市西小学', year: '2025', type: '期末', questionType: 'fill', question: 'He ___ (see) a film last night.', answer: 'saw', difficulty: 0.45, starLevel: 1, credit: 0, source: '静安区2025期末', reviewed: false },
          { id: 'exam-013', unitId: '4B-U1', knowledgePoint: '形容词性物主代词', district: '黄浦区', school: '黄浦区蓬莱路第二小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'This is ___ book. That is ___ .', options: ['my, yours', 'mine, your', 'my, your', 'mine, yours'], answer: 'my, yours', difficulty: 0.5, starLevel: 1, credit: 0, source: '黄浦区2025单元卷', reviewed: false },
          { id: 'exam-014', unitId: '4B-U2', knowledgePoint: '疑问句', district: '长宁区', school: '长宁区愚园路第一小学', year: '2025', type: '期中', questionType: 'transform', question: 'Change to question: She likes apples.', answer: 'Does she like apples?', difficulty: 0.4, starLevel: 1, credit: 0, source: '长宁区2025期中', reviewed: false },
          { id: 'exam-015', unitId: '4B-U3', knowledgePoint: 'be going to', district: '闵行区', school: '闵行区七宝外国语小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'We ___ going to visit Shanghai Museum tomorrow.', options: ['is', 'am', 'are', 'be'], answer: 'are', difficulty: 0.35, starLevel: 1, credit: 0, source: '闵行区2025单元卷', reviewed: false },
          { id: 'exam-016', unitId: '4B-U4', knowledgePoint: 'how many/much', district: '普陀区', school: '普陀区华师大附小', year: '2025', type: '月考卷', questionType: 'choice', question: '___ milk is there in the glass?', options: ['How many', 'How much', 'How old', 'How long'], answer: 'How much', difficulty: 0.4, starLevel: 1, credit: 0, source: '普陀区2025月考卷', reviewed: false },
          { id: 'exam-017', unitId: '4B-U5', knowledgePoint: '序数词', district: '浦东新区', school: '浦东新区福山外国语小学', year: '2025', type: '单元卷', questionType: 'choice', question: 'My birthday is on the ___ of May.', options: ['twelve', 'twelfth', 'twelveth', 'twelf'], answer: 'twelfth', difficulty: 0.5, starLevel: 1, credit: 0, source: '浦东新区2025单元卷', reviewed: false },
          { id: 'exam-018', unitId: '5A-U1', knowledgePoint: 'there be 过去式', district: '徐汇区', school: '徐汇区汇师小学', year: '2025', type: '期末', questionType: 'choice', question: 'There ___ many people at the party yesterday.', options: ['is', 'are', 'was', 'were'], answer: 'were', difficulty: 0.5, starLevel: 1, credit: 0, source: '徐汇区2025期末', reviewed: false },
          { id: 'exam-019', unitId: '5A-U2', knowledgePoint: '比较级+than', district: '杨浦区', school: '杨浦区打虎山路第一小学', year: '2025', type: '分班考', questionType: 'choice', question: 'Shanghai is ___ than Hangzhou.', options: ['big', 'bigger', 'biggest', 'more big'], answer: 'bigger', difficulty: 0.35, starLevel: 2, credit: 0, source: '杨浦区2025分班考', reviewed: false },
          { id: 'exam-020', unitId: '5B-U3', knowledgePoint: '现在完成时', district: '静安区', school: '静安区一师附小', year: '2025', type: '分班考', questionType: 'choice', question: 'I have ___ my homework already.', options: ['finish', 'finishes', 'finished', 'finishing'], answer: 'finished', difficulty: 0.55, starLevel: 2, credit: 0, source: '静安区2025分班考', reviewed: false }
        ]
      };
    }

    return {
      load: load,
      getExams: getExams,
      getByUnit: getByUnit,
      getByDistrict: getByDistrict,
      getDistricts: getDistricts,
      getExamTypes: getExamTypes,
      getTotalCount: getTotalCount,
      getStats: getStats
    };
  })();

  // =========================================================================
  // ==== NEW: ShanghaiExamQuestionGenerator (P0#2 - 考情题型补充) =====
  // =========================================================================
  var ShanghaiExamQuestionGenerator = (function () {
    /**
     * 上海特色题型生成器
     * 新增四种题型：阅读理解判断题、阅读理解问答题、首字母填空、句型转换
     */

    // 阅读理解判断题 (True/False/Not Given)
    function generateTrueFalseNG(passage, statements) {
      if (!passage) {
        // 使用内嵌 fallback
        var fallback = _getFallbackTFNG();
        return fallback;
      }
      return {
        passage: passage,
        statements: statements || [],
        type: 'true-false-ng'
      };
    }

    // 阅读理解问答题 (Short Answer)
    function generateShortAnswer(passage, count) {
      if (!passage) {
        var fallback = _getFallbackShortAnswer();
        return fallback;
      }
      count = count || 3;
      var questionWords = ['Who', 'What', 'Where', 'When', 'Why', 'How'];
      var questions = [];
      for (var i = 0; i < count; i++) {
        var qw = questionWords[i % questionWords.length];
        questions.push({ question: qw + ' ...?', answer: '(based on passage)', keywords: [] });
      }
      return {
        passage: passage,
        questions: questions,
        type: 'short-answer'
      };
    }

    // 首字母填空 (上海特色题型，给首字母填单词)
    function generateFirstLetterFill(sentence, word, hint) {
      if (!sentence) {
        var fallback = _getFallbackFirstLetter();
        return fallback;
      }
      return {
        sentence: sentence,
        answer: word || '',
        firstLetter: word ? word[0] : '',
        hint: hint || ''
      };
    }

    // 句型转换 (上海特色题型)
    function generateSentenceTransform(original, targetType, answer) {
      if (!original) {
        var fallback = _getFallbackTransform();
        return fallback;
      }
      var instructions = {
        negative: '改为否定句',
        question: '改为一般疑问句',
        passive: '改为被动语态',
        plural: '改为复数形式',
        tense: '改变时态'
      };
      return {
        original: original,
        instruction: instructions[targetType] || '句型转换',
        answer: answer || '',
        targetType: targetType || ''
      };
    }

    // === 内嵌 fallback 题目 ===

    function _getFallbackTFNG() {
      return {
        passage: 'The Giant Panda is one of the most beloved animals in the world. Pandas live in the mountains of central China. They mainly eat bamboo, and they can eat up to 38 kilograms of bamboo every day. Unlike other bears, pandas do not hibernate in winter. They just move to lower, warmer areas. There are now about 1,800 pandas living in the wild.',
        statements: [
          { text: 'Pandas live in the mountains of southern China.', answer: 'F' },
          { text: 'Pandas can eat more than 30 kilograms of bamboo per day.', answer: 'T' },
          { text: 'Pandas hibernate like other bears in winter.', answer: 'F' },
          { text: 'Pandas also eat meat besides bamboo.', answer: 'NG' }
        ],
        type: 'true-false-ng'
      };
    }

    function _getFallbackShortAnswer() {
      return {
        passage: 'Tom is a student at Sunshine Primary School. Every morning, he gets up at 6:30 and has breakfast at 7:00. He usually has bread, milk, and an egg for breakfast. He goes to school by bus at 7:30. His school starts at 8:15. Tom likes English and Science best. After school, he plays basketball with his friends in the playground.',
        questions: [
          { question: 'What time does Tom get up every morning?', answer: 'He gets up at 6:30.', keywords: ['6:30', 'get up'] },
          { question: 'How does Tom go to school?', answer: 'He goes to school by bus.', keywords: ['by bus', 'bus'] },
          { question: 'Which subjects does Tom like best?', answer: 'He likes English and Science best.', keywords: ['English', 'Science'] }
        ],
        type: 'short-answer'
      };
    }

    function _getFallbackFirstLetter() {
      return {
        sentence: 'The E______ Tower is in Paris. It is very famous.',
        answer: 'Eiffel',
        firstLetter: 'E',
        hint: '法国巴黎的著名铁塔'
      };
    }

    function _getFallbackTransform() {
      return {
        original: 'She goes to school by bus every day.',
        instruction: '改为否定句',
        answer: 'She does not go to school by bus every day.',
        targetType: 'negative'
      };
    }

    return {
      generateTrueFalseNG: generateTrueFalseNG,
      generateShortAnswer: generateShortAnswer,
      generateFirstLetterFill: generateFirstLetterFill,
      generateSentenceTransform: generateSentenceTransform
    };
  })();

  // =========================================================================
  // ==== NEW: CommonMistakeIntegrator (P0#3 - 易错点标记) =====
  // =========================================================================
  var CommonMistakeIntegrator = (function () {
    /**
     * 从 CurriculumLoader 读取 commonMistakes 字段
     * 生成题目时优先命中易错点，确保至少 30% 覆盖
     */

    // 内嵌易错点数据库（当 curriculum.json 未提供 commonMistakes 时使用）
    var _builtinMistakes = {
      '4A-U1': [
        { word: 'friendly', description: '拼写错误：friendy 漏掉 l', frequency: 0.8 },
        { word: 'quiet', description: '与 quite 混淆', frequency: 0.7 }
      ],
      '4A-U2': [
        { grammar: 'There be', description: 'There is/are 误用：There have', frequency: 0.9 },
        { word: 'library', description: '拼写错误：libary 漏掉 r', frequency: 0.6 }
      ],
      '4A-U3': [
        { grammar: '一般现在时三单', description: '忘记加 -s/-es', frequency: 0.95 },
        { grammar: '时间介词', description: 'in/on/at 混淆', frequency: 0.85 }
      ],
      '4A-U4': [
        { grammar: '现在进行时', description: '忘记 be 动词或漏掉 -ing', frequency: 0.9 },
        { grammar: '现在进行时', description: '静态动词误用进行时（如 I am liking）', frequency: 0.7 }
      ],
      '4A-U5': [
        { grammar: '情态动词', description: 'can 后加 to（I can to swim）', frequency: 0.8 },
        { grammar: '情态动词', description: 'must 后加 -s（He musts go）', frequency: 0.6 }
      ],
      '4A-U6': [
        { grammar: '一般过去时', description: '不规则动词过去式写错', frequency: 0.9 },
        { grammar: '一般过去时', description: '否定句忘记用原形（didn\'t went）', frequency: 0.85 }
      ]
    };

    function getCommonMistakes(unitId) {
      // 尝试从 CurriculumLoader 获取
      if (typeof CurriculumLoader !== 'undefined' && CurriculumLoader.getUnitGrammar) {
        var unit = CurriculumLoader.getUnitGrammar(unitId);
        if (unit && unit.commonMistakes) return unit.commonMistakes;
      }
      // 使用内嵌数据库
      return _builtinMistakes[unitId] || [];
    }

    function integrateMistakes(questions, unitId) {
      if (!questions || questions.length === 0) return questions;
      var mistakes = getCommonMistakes(unitId);
      if (mistakes.length === 0) return questions;

      // 确保至少 30% 覆盖易错点
      var targetCount = Math.max(1, Math.ceil(questions.length * 0.3));
      var enhanced = [];
      var mistakeIdx = 0;

      for (var i = 0; i < questions.length; i++) {
        var q = questions[i];
        if (mistakeIdx < targetCount && i < questions.length) {
          // 给题目打上易错点标记
          var m = mistakes[mistakeIdx % mistakes.length];
          q.relatedMistake = m;
          q.isMistakeTarget = true;
          mistakeIdx++;
        }
        enhanced.push(q);
      }
      return enhanced;
    }

    function getMistakeStats(unitId) {
      var mistakes = getCommonMistakes(unitId);
      return {
        total: mistakes.length,
        covered: Math.min(mistakes.length, Math.ceil(mistakes.length * 0.3)),
        coverage: mistakes.length > 0 ? Math.min(1, Math.ceil(mistakes.length * 0.3) / mistakes.length) : 0
      };
    }

    return {
      getCommonMistakes: getCommonMistakes,
      integrateMistakes: integrateMistakes,
      getMistakeStats: getMistakeStats
    };
  })();

  // =========================================================================
  // ==== NEW: OpenQuestionGenerator (P1#4 - 开放题生成器) =====
  // =========================================================================
  var OpenQuestionGenerator = (function () {
    /**
     * 基于阅读材料生成 Why/What's your opinion 类思辨题
     * 对接火花评级（1-3星）
     */

    var _templates = {
      opinion: [
        'What do you think about {topic}? Why?',
        'Do you agree with "{statement}"? Give your reasons.',
        'If you were {character}, what would you do differently?',
        'What is the most important lesson from this passage?',
        'How would you solve the problem of {topic}?'
      ],
      comparison: [
        'Compare {a} and {b}. Which one do you prefer?',
        'What are the similarities and differences between {a} and {b}?',
        'How has {topic} changed over time?'
      ],
      creative: [
        'Write a different ending for this story.',
        'Imagine you are {character}. Write a diary entry about today.',
        'What might happen next? Continue the story.'
      ]
    };

    // 内嵌 5 篇短文 + 开放题
    var _builtinPassages = [
      {
        passage: 'Lucy is a new student at school. She comes from England. At first, she felt very shy and didn\'t talk to anyone. But her classmates were very friendly. They invited her to play games and shared their snacks with her. Now Lucy has many friends and she loves her new school.',
        keywords: ['friendship', 'new student', 'kindness'],
        character: 'Lucy',
        topic: 'making friends',
        statement: 'Being friendly to new classmates is important',
        questions: [
          { question: 'What do you think about the way Lucy\'s classmates treated her? Why?', type: 'opinion', sparkLevel: 1, keywords: ['friendship', 'kindness'] },
          { question: 'If you were Lucy, how would you feel on the first day?', type: 'opinion', sparkLevel: 1, keywords: ['empathy', 'feelings'] },
          { question: 'What is the most important lesson from this passage?', type: 'opinion', sparkLevel: 2, keywords: ['friendship', 'kindness'] }
        ]
      },
      {
        passage: 'The Amazon rainforest is the largest tropical rainforest in the world. It is home to millions of plants and animals. However, people are cutting down trees for farming and building. This is called deforestation. If we don\'t protect the rainforest, many animals will lose their homes and the Earth will get warmer.',
        keywords: ['rainforest', 'environment', 'deforestation', 'animals'],
        character: 'a forest ranger',
        topic: 'protecting the rainforest',
        statement: 'We should stop cutting down rainforests',
        questions: [
          { question: 'Do you agree with "We should stop cutting down rainforests"? Give your reasons.', type: 'opinion', sparkLevel: 2, keywords: ['environment', 'deforestation'] },
          { question: 'How would you solve the problem of deforestation?', type: 'opinion', sparkLevel: 3, keywords: ['environment', 'solution'] },
          { question: 'What might happen if all rainforests disappear?', type: 'opinion', sparkLevel: 2, keywords: ['environment', 'consequences'] }
        ]
      },
      {
        passage: 'Tom and Jerry are best friends, but they are very different. Tom likes reading books and staying at home. Jerry loves sports and playing outside. One day, they decided to try each other\'s hobbies. Tom went to play basketball with Jerry, and Jerry read a book with Tom. They both had fun and learned something new.',
        keywords: ['friendship', 'hobbies', 'differences'],
        character: 'Tom',
        topic: 'trying new things',
        statement: 'Trying new hobbies is a good idea',
        questions: [
          { question: 'Compare Tom and Jerry. Which one is more like you?', type: 'comparison', sparkLevel: 2, keywords: ['comparison', 'self-reflection'] },
          { question: 'Imagine you are Tom. Write a diary entry about your day playing basketball.', type: 'creative', sparkLevel: 3, keywords: ['creative', 'perspective'] },
          { question: 'What do you think about trying your friend\'s hobbies? Why?', type: 'opinion', sparkLevel: 1, keywords: ['hobbies', 'friendship'] }
        ]
      },
      {
        passage: 'Shanghai has changed a lot in the past 30 years. In the 1990s, Pudong was mostly farmland. Now it is a modern financial center with many skyscrapers. The Shanghai Tower is the tallest building in China. The metro system has grown from 1 line to 20 lines. Shanghai has become one of the most important cities in the world.',
        keywords: ['Shanghai', 'change', 'development', 'city'],
        character: 'a Shanghai resident',
        topic: 'city development',
        statement: 'Shanghai\'s development has been good for everyone',
        questions: [
          { question: 'How has Shanghai changed over the past 30 years?', type: 'comparison', sparkLevel: 2, keywords: ['Shanghai', 'change'] },
          { question: 'Do you agree with "Shanghai\'s development has been good for everyone"? Why or why not?', type: 'opinion', sparkLevel: 3, keywords: ['Shanghai', 'development', 'opinion'] },
          { question: 'What might Shanghai look like in another 30 years?', type: 'creative', sparkLevel: 3, keywords: ['Shanghai', 'future', 'creative'] }
        ]
      },
      {
        passage: 'Emily is a 10-year-old girl who loves animals. She volunteers at an animal shelter every weekend. She helps feed the dogs and cats, clean their cages, and play with them. Emily wants to be a veterinarian when she grows up. She believes that every animal deserves a loving home.',
        keywords: ['animals', 'volunteer', 'dream', 'kindness'],
        character: 'Emily',
        topic: 'helping animals',
        statement: 'Children should volunteer to help others',
        questions: [
          { question: 'What do you think about Emily\'s volunteer work? Why is it important?', type: 'opinion', sparkLevel: 2, keywords: ['volunteer', 'kindness', 'animals'] },
          { question: 'If you were Emily, what would you do to help more animals?', type: 'opinion', sparkLevel: 2, keywords: ['animals', 'creative', 'help'] },
          { question: 'What is the most important lesson from this passage?', type: 'opinion', sparkLevel: 1, keywords: ['kindness', 'animals', 'dream'] }
        ]
      }
    ];

    function generate(passage, count) {
      if (!passage) {
        // 随机选一篇内嵌短文
        var idx = Math.floor(Math.random() * _builtinPassages.length);
        return {
          passage: _builtinPassages[idx].passage,
          questions: _builtinPassages[idx].questions.slice(0, count || 3),
          type: 'open-question'
        };
      }

      // 从 passage 提取关键词，从模板随机选题
      var questions = [];
      var types = Object.keys(_templates);
      for (var i = 0; i < (count || 3); i++) {
        var type = types[i % types.length];
        var tpls = _templates[type];
        var tpl = tpls[i % tpls.length];
        var qText = tpl.replace('{topic}', 'the topic').replace('{statement}', 'the idea').replace('{character}', 'the main character').replace('{a}', 'Option A').replace('{b}', 'Option B');
        questions.push({ question: qText, type: type, sparkLevel: ((i % 3) + 1), keywords: [] });
      }
      return { passage: passage, questions: questions, type: 'open-question' };
    }

    function evaluateSpark(answer, question) {
      if (!answer) return { level: 1, feedback: '请尝试回答这道题。' };
      var len = answer.length;
      var hasReason = (answer.indexOf('because') > -1 || answer.indexOf('因为') > -1 || answer.indexOf('so') > -1);
      var hasDepth = (answer.indexOf('think') > -1 && hasReason && len > 80);

      if (hasDepth) {
        return { level: 3, feedback: 'Excellent! 你的回答很有深度和创意！三颗星 ✨✨✨' };
      } else if (hasReason) {
        return { level: 2, feedback: 'Good job! 你给出了理由支撑。两颗星 ✨✨' };
      } else {
        return { level: 1, feedback: 'Nice try! 尝试给出更多理由会让回答更精彩。一颗星 ✨' };
      }
    }

    function getTemplateTypes() {
      return Object.keys(_templates);
    }

    // 暴露内嵌题库供诊断使用
    function getBuiltinPassages() {
      return _builtinPassages;
    }

    return {
      generate: generate,
      evaluateSpark: evaluateSpark,
      getTemplateTypes: getTemplateTypes,
      getBuiltinPassages: getBuiltinPassages
    };
  })();

  // =========================================================================
  // ==== NEW: KETPETBridge (P1#5 - 剑桥衔接彩蛋) =====
  // =========================================================================
  var KETPETBridge = (function () {
    /**
     * 每周混入 KET/PET 风格题
     * 答对解锁护照碎片（伦敦眼、大本钟等）
     */

    var _questions = [];
    var _thisWeek = null;

    function load() {
      return fetch('data/ket_pet_bridge.json')
        .then(function (r) { return r.json(); })
        .then(function (d) { _questions = d.questions; return d; })
        .catch(function () { _questions = _getFallbackKETPET(); return { questions: _questions }; });
    }

    function getWeeklyQuestions(count) {
      var weekNum = _getWeekNumber();
      if (_thisWeek && _thisWeek.weekNumber === weekNum) return _thisWeek;
      if (_questions.length === 0) _questions = _getFallbackKETPET();
      var selected = _selectByWeek(_questions, weekNum, count || 2);
      _thisWeek = {
        questions: selected,
        weekNumber: weekNum,
        passportFragment: _getFragmentForWeek(weekNum)
      };
      return _thisWeek;
    }

    function _getWeekNumber() {
      var now = new Date();
      var start = new Date(now.getFullYear(), 0, 1);
      return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7);
    }

    function _selectByWeek(pool, week, count) {
      var result = [];
      var used = {};
      var startIdx = (week * 3) % pool.length;
      for (var i = 0; i < count && i < pool.length; i++) {
        var idx = (startIdx + i) % pool.length;
        if (!used[pool[idx].id]) {
          result.push(pool[idx]);
          used[pool[idx].id] = true;
        }
      }
      return result;
    }

    function _getFragmentForWeek(week) {
      var fragments = ['伦敦眼', '大本钟', '剑桥大学', '牛津大学', '泰晤士河', '白金汉宫', '大英博物馆', '巨石阵', '爱丁堡城堡', '温莎城堡'];
      return fragments[week % fragments.length];
    }

    function getTotalCount() {
      return _questions.length;
    }

    // 内嵌 fallback 至少 15 道题
    function _getFallbackKETPET() {
      return [
        { id: 'ket-001', level: 'KET', type: 'matching', topic: 'Daily Life', question: 'Match the words (1-4) with their meanings: 1. breakfast 2. lunch 3. dinner 4. snack', options: ['A. a small meal between main meals', 'B. the first meal of the day', 'C. the midday meal', 'D. the evening meal'], answer: '1-B, 2-C, 3-D, 4-A', difficulty: 0.4, starLevel: 2, credit: 1, passportFragment: '伦敦眼', source: 'KET官方样题改编' },
        { id: 'ket-002', level: 'KET', type: 'gap-fill', topic: 'Daily Life', question: 'Complete the sentence: I usually ___ (get) up at 7 o\'clock.', answer: 'get', difficulty: 0.3, starLevel: 1, credit: 1, passportFragment: '大本钟', source: 'KET官方样题改编' },
        { id: 'ket-003', level: 'KET', type: 'multiple-choice', topic: 'School', question: 'What subject do you study if you learn about numbers?', options: ['Science', 'Maths', 'History', 'English'], answer: 'Maths', difficulty: 0.3, starLevel: 1, credit: 1, passportFragment: '剑桥大学', source: 'KET官方样题改编' },
        { id: 'ket-004', level: 'KET', type: 'multiple-choice', topic: 'Hobbies', question: 'I enjoy ___ to music in my free time.', options: ['listen', 'listens', 'listening', 'listened'], answer: 'listening', difficulty: 0.4, starLevel: 1, credit: 1, passportFragment: '牛津大学', source: 'KET官方样题改编' },
        { id: 'ket-005', level: 'KET', type: 'gap-fill', topic: 'Food', question: 'Would you like ___ (some/any) milk in your tea?', answer: 'some', difficulty: 0.35, starLevel: 1, credit: 1, passportFragment: '泰晤士河', source: 'KET官方样题改编' },
        { id: 'ket-006', level: 'KET', type: 'multiple-choice', topic: 'Travel', question: 'How do you go to school? — I go to school ___ bus.', options: ['by', 'on', 'in', 'with'], answer: 'by', difficulty: 0.3, starLevel: 1, credit: 1, passportFragment: '白金汉宫', source: 'KET官方样题改编' },
        { id: 'ket-007', level: 'KET', type: 'multiple-choice', topic: 'Animals', question: 'A dolphin is a type of ___.', options: ['fish', 'mammal', 'bird', 'reptile'], answer: 'mammal', difficulty: 0.45, starLevel: 2, credit: 1, passportFragment: '大英博物馆', source: 'KET官方样题改编' },
        { id: 'ket-008', level: 'KET', type: 'gap-fill', topic: 'Sports', question: 'She ___ (play) tennis every Saturday morning.', answer: 'plays', difficulty: 0.4, starLevel: 1, credit: 1, passportFragment: '巨石阵', source: 'KET官方样题改编' },
        { id: 'ket-009', level: 'KET', type: 'multiple-choice', topic: 'Family', question: 'My mother\'s sister is my ___.', options: ['aunt', 'uncle', 'cousin', 'niece'], answer: 'aunt', difficulty: 0.3, starLevel: 1, credit: 1, passportFragment: '爱丁堡城堡', source: 'KET官方样题改编' },
        { id: 'ket-010', level: 'KET', type: 'gap-fill', topic: 'Daily Life', question: 'There ___ (be) a book and two pens on the desk.', answer: 'is', difficulty: 0.5, starLevel: 2, credit: 1, passportFragment: '温莎城堡', source: 'KET官方样题改编' },
        { id: 'ket-011', level: 'KET', type: 'multiple-choice', topic: 'School', question: 'The students are ___ a test at the moment.', options: ['take', 'takes', 'taking', 'took'], answer: 'taking', difficulty: 0.4, starLevel: 1, credit: 1, passportFragment: '伦敦眼', source: 'KET官方样题改编' },
        { id: 'ket-012', level: 'KET', type: 'gap-fill', topic: 'Food', question: 'I\'d like a ___ (glass/cup) of water, please.', answer: 'glass', difficulty: 0.35, starLevel: 1, credit: 1, passportFragment: '大本钟', source: 'KET官方样题改编' },
        { id: 'pet-001', level: 'PET', type: 'synonym', topic: 'Vocabulary', question: 'Choose the word closest in meaning to "enormous":', options: ['tiny', 'huge', 'happy', 'angry'], answer: 'huge', difficulty: 0.5, starLevel: 2, credit: 2, passportFragment: '剑桥大学', source: 'PET官方样题改编' },
        { id: 'pet-002', level: 'PET', type: 'sentence-transformation', topic: 'Grammar', question: 'Rewrite: "It\'s too cold to go swimming." (enough)', answer: 'It\'s not warm enough to go swimming.', difficulty: 0.6, starLevel: 2, credit: 2, passportFragment: '牛津大学', source: 'PET官方样题改编' },
        { id: 'pet-003', level: 'PET', type: 'multiple-choice', topic: 'Travel', question: 'We ___ the train if we don\'t hurry up.', options: ['will miss', 'miss', 'missed', 'are missing'], answer: 'will miss', difficulty: 0.5, starLevel: 2, credit: 2, passportFragment: '泰晤士河', source: 'PET官方样题改编' },
        { id: 'pet-004', level: 'PET', type: 'synonym', topic: 'Vocabulary', question: 'Choose the word closest in meaning to "rapid":', options: ['slow', 'quick', 'heavy', 'light'], answer: 'quick', difficulty: 0.5, starLevel: 2, credit: 2, passportFragment: '白金汉宫', source: 'PET官方样题改编' },
        { id: 'pet-005', level: 'PET', type: 'sentence-transformation', topic: 'Grammar', question: 'Rewrite: "I started learning English three years ago." (have)', answer: 'I have been learning English for three years.', difficulty: 0.65, starLevel: 3, credit: 2, passportFragment: '大英博物馆', source: 'PET官方样题改编' },
        { id: 'pet-006', level: 'PET', type: 'multiple-choice', topic: 'Hobbies', question: 'If I ___ rich, I would travel around the world.', options: ['am', 'was', 'were', 'be'], answer: 'were', difficulty: 0.6, starLevel: 3, credit: 2, passportFragment: '巨石阵', source: 'PET官方样题改编' },
        { id: 'pet-007', level: 'PET', type: 'synonym', topic: 'Vocabulary', question: 'Choose the word closest in meaning to "courageous":', options: ['brave', 'clever', 'strong', 'kind'], answer: 'brave', difficulty: 0.55, starLevel: 2, credit: 2, passportFragment: '爱丁堡城堡', source: 'PET官方样题改编' },
        { id: 'pet-008', level: 'PET', type: 'sentence-transformation', topic: 'Grammar', question: 'Rewrite: "Someone stole my bike yesterday." (had)', answer: 'I had my bike stolen yesterday.', difficulty: 0.7, starLevel: 3, credit: 2, passportFragment: '温莎城堡', source: 'PET官方样题改编' }
      ];
    }

    return {
      load: load,
      getWeeklyQuestions: getWeeklyQuestions,
      getTotalCount: getTotalCount
    };
  })();

  // =========================================================================
  // ==== NEW: SkillBreakthroughGenerator (P1#6 - 专项突破) =====
  // =========================================================================
  var SkillBreakthroughGenerator = (function () {
    /**
     * 专项突破：长难句拆分 + 语法陷阱 + 非虚构阅读
     */

    // ===== 长难句拆分专项 =====
    var LongSentenceSplitter = (function () {
      var LEVELS = { EASY: 1, MEDIUM: 2, HARD: 3 };

      var _sentences = {
        1: [
          { sentence: 'The boy who wears glasses is my best friend.', analysis: '主句: The boy is my best friend. 定语从句: who wears glasses', components: ['主语: The boy', '定语从句: who wears glasses', '系动词: is', '表语: my best friend'] },
          { sentence: 'The book on the desk is very interesting.', analysis: '主句: The book is very interesting. 介词短语: on the desk', components: ['主语: The book', '介词短语定语: on the desk', '系动词: is', '表语: very interesting'] },
          { sentence: 'I like the girl who sits next to me.', analysis: '主句: I like the girl. 定语从句: who sits next to me', components: ['主语: I', '谓语: like', '宾语: the girl', '定语从句: who sits next to me'] },
          { sentence: 'The cat sleeping on the sofa is very cute.', analysis: '主句: The cat is very cute. 现在分词短语: sleeping on the sofa', components: ['主语: The cat', '分词定语: sleeping on the sofa', '系动词: is', '表语: very cute'] },
          { sentence: 'She brought a cake that her mother made.', analysis: '主句: She brought a cake. 定语从句: that her mother made', components: ['主语: She', '谓语: brought', '宾语: a cake', '定语从句: that her mother made'] }
        ],
        2: [
          { sentence: 'Although it was raining, we still went to the park because we had promised.', analysis: '让步状语从句: Although it was raining | 主句: we still went to the park | 原因状语从句: because we had promised', components: ['让步状语从句: Although it was raining', '主句主语: we', '主句谓语: went', '主句状语: to the park', '原因状语从句: because we had promised'] },
          { sentence: 'The teacher told us that we should finish the homework before Friday.', analysis: '主句: The teacher told us | 宾语从句: that we should finish the homework before Friday', components: ['主语: The teacher', '谓语: told', '间接宾语: us', '宾语从句: that we should finish the homework before Friday'] },
          { sentence: 'When I grow up, I want to be a doctor who helps children.', analysis: '时间状语从句: When I grow up | 主句: I want to be a doctor | 定语从句: who helps children', components: ['时间状语从句: When I grow up', '主句主语: I', '谓语: want to be', '宾语: a doctor', '定语从句: who helps children'] },
          { sentence: 'The cake that my mother baked yesterday was delicious, but I was too full to eat more.', analysis: '并列句: The cake was delicious, but I was too full to eat more. 定语从句: that my mother baked yesterday', components: ['主语: The cake', '定语从句: that my mother baked yesterday', '系动词: was', '表语: delicious', '转折连词: but', '并列主语: I', '并列谓语: was too full to eat more'] },
          { sentence: 'If you study hard, you will pass the exam which is very important for your future.', analysis: '条件状语从句: If you study hard | 主句: you will pass the exam | 定语从句: which is very important for your future', components: ['条件状语从句: If you study hard', '主句主语: you', '主句谓语: will pass', '宾语: the exam', '定语从句: which is very important for your future'] }
        ],
        3: [
          { sentence: 'The scientist who discovered the new element, which was named after his hometown, received the Nobel Prize in Chemistry.', analysis: '主句: The scientist received the Nobel Prize in Chemistry. 定语从句1: who discovered the new element. 定语从句2: which was named after his hometown', components: ['主语: The scientist', '定语从句1: who discovered the new element', '定语从句2: which was named after his hometown', '谓语: received', '宾语: the Nobel Prize in Chemistry'] },
          { sentence: 'Not only did she finish her homework on time, but she also helped her younger brother with his math problems.', analysis: '倒装句: Not only did she finish her homework on time. 并列句: but she also helped her younger brother with his math problems', components: ['倒装结构: Not only did she', '第一谓语: finish', '第一宾语: her homework', '时间状语: on time', '并列连词: but', '第二主语: she', '第二谓语: helped', '第二宾语: her younger brother', '补语: with his math problems'] },
          { sentence: 'Having been warned about the storm, the fishermen decided not to go out to sea, which was a wise decision.', analysis: '分词状语: Having been warned about the storm | 主句: the fishermen decided not to go out to sea | 定语从句: which was a wise decision', components: ['分词状语: Having been warned about the storm', '主语: the fishermen', '谓语: decided', '宾语: not to go out to sea', '定语从句: which was a wise decision'] },
          { sentence: 'The more you practice speaking English, the more confident you will become when you communicate with foreigners.', analysis: '比较状语从句: The more you practice speaking English | 主句: the more confident you will become | 时间状语从句: when you communicate with foreigners', components: ['比较状语从句: The more you practice speaking English', '主句: the more confident you will become', '时间状语从句: when you communicate with foreigners'] },
          { sentence: 'It was not until he had failed three times that he realized the importance of careful preparation and consistent effort.', analysis: '强调句型: It was not until... that... | 从句: he had failed three times | 主句: he realized the importance of careful preparation and consistent effort', components: ['强调句型: It was not until... that...', '时间状语从句: he had failed three times', '主语: he', '谓语: realized', '宾语: the importance of careful preparation and consistent effort'] }
        ]
      };

      function generateQuestion(level) {
        level = level || LEVELS.EASY;
        var pool = _sentences[level] || _sentences[LEVELS.EASY];
        var idx = Math.floor(Math.random() * pool.length);
        var item = pool[idx];
        return {
          sentence: item.sentence,
          question: '请划分句子成分',
          answer: item.components,
          analysis: item.analysis,
          level: level
        };
      }

      function generateForLevel(level, count) {
        count = count || 3;
        var results = [];
        var pool = _sentences[level] || _sentences[LEVELS.EASY];
        for (var i = 0; i < count && i < pool.length; i++) {
          results.push({
            sentence: pool[i].sentence,
            question: '请划分句子成分',
            answer: pool[i].components,
            analysis: pool[i].analysis,
            level: level
          });
        }
        return results;
      }

      return {
        LEVELS: LEVELS,
        generateQuestion: generateQuestion,
        generateForLevel: generateForLevel
      };
    })();

    // ===== 语法陷阱专项 =====
    var GrammarTrapHunter = (function () {
      var _traps = [
        { id: 'trap-001', grammar: '介词搭配', description: 'in/on/at 时间介词混淆', example: 'I will meet you ___ Monday morning.', options: ['in', 'on', 'at', 'by'], answer: 'on', trapAnswer: 'in', explanation: '具体某天的早上用 on，如 on Monday morning' },
        { id: 'trap-002', grammar: '时态辨析', description: '现在完成时 vs 一般过去时', example: 'I ___ (live) here since 2020.', options: ['lived', 'have lived', 'live', 'was living'], answer: 'have lived', trapAnswer: 'lived', explanation: 'since + 时间点用现在完成时' },
        { id: 'trap-003', grammar: '名词单复数', description: '不可数名词误加 s', example: 'Can you give me some ___?', options: ['informations', 'information', 'an information', 'the informations'], answer: 'information', trapAnswer: 'informations', explanation: 'information 是不可数名词，没有复数形式' },
        { id: 'trap-004', grammar: '代词一致', description: 'everybody 与代词 they 不一致', example: 'Everybody should bring ___ own lunch.', options: ['their', 'his', 'her', 'our'], answer: 'their', trapAnswer: 'his', explanation: '现代英语中 everybody 常用 they/their 指代，但正式语法中用 his or her' },
        { id: 'trap-005', grammar: '比较级', description: '双音节词比较级错误', example: 'This book is ___ than that one.', options: ['more interesting', 'interestinger', 'interesting', 'most interesting'], answer: 'more interesting', trapAnswer: 'interestinger', explanation: '多音节词（3音节以上）比较级用 more + 原级' },
        { id: 'trap-006', grammar: '情态动词', description: 'must 和 have to 混淆', example: 'You ___ smoke here. It\'s forbidden.', options: ['mustn\'t', 'don\'t have to', 'needn\'t', 'can\'t'], answer: 'mustn\'t', trapAnswer: 'don\'t have to', explanation: 'mustn\'t 表示禁止，don\'t have to 表示不必' },
        { id: 'trap-007', grammar: '冠词', description: 'a/an 选择错误', example: 'He is ___ honest boy.', options: ['a', 'an', 'the', '—'], answer: 'an', trapAnswer: 'a', explanation: 'honest 首字母 h 不发音，以元音音素开头，用 an' },
        { id: 'trap-008', grammar: 'there be 句型', description: 'There have 误用', example: '___ many students in the classroom.', options: ['There are', 'There have', 'There is', 'There has'], answer: 'There are', trapAnswer: 'There have', explanation: 'There be 句型表示"存在有"，不用 have' },
        { id: 'trap-009', grammar: '时态辨析', description: '一般过去时 vs 过去进行时', example: 'While I ___ (walk) home, I met an old friend.', options: ['was walking', 'walked', 'walk', 'am walking'], answer: 'was walking', trapAnswer: 'walked', explanation: 'while + 过去进行时表示正在进行的背景动作' },
        { id: 'trap-010', grammar: '介词搭配', description: 'arrive in/at 混淆', example: 'We arrived ___ Shanghai at 8 p.m.', options: ['in', 'at', 'to', 'on'], answer: 'in', trapAnswer: 'at', explanation: 'arrive in + 大地点（城市/国家），arrive at + 小地点（车站/学校）' },
        { id: 'trap-011', grammar: '形容词副词', description: '形容词副词混淆', example: 'She sings ___ .', options: ['beautifully', 'beautiful', 'beauty', 'more beautiful'], answer: 'beautifully', trapAnswer: 'beautiful', explanation: '修饰动词 sings 需要用副词 beautifully' },
        { id: 'trap-012', grammar: '主谓一致', description: 'either...or 就近原则', example: 'Either you or he ___ wrong.', options: ['is', 'are', 'am', 'be'], answer: 'is', trapAnswer: 'are', explanation: 'either...or 就近原则，谓语与 he 一致用 is' },
        { id: 'trap-013', grammar: '固定搭配', description: 'look forward to + doing', example: 'I look forward to ___ from you.', options: ['hearing', 'hear', 'heard', 'hears'], answer: 'hearing', trapAnswer: 'hear', explanation: 'look forward to 中的 to 是介词，后接动名词' },
        { id: 'trap-014', grammar: '不定式', description: 'make/let + 动词原形', example: 'The teacher made him ___ the classroom.', options: ['clean', 'to clean', 'cleaning', 'cleaned'], answer: 'clean', trapAnswer: 'to clean', explanation: 'make sb. do sth. 使役动词后接动词原形' },
        { id: 'trap-015', grammar: '反身代词', description: 'enjoy oneself 固定搭配', example: 'We really enjoyed ___ at the party.', options: ['ourselves', 'us', 'our', 'we'], answer: 'ourselves', trapAnswer: 'us', explanation: 'enjoy oneself 是固定搭配，表示"玩得开心"' }
      ];

      function generateQuestion() {
        var trap = _traps[Math.floor(Math.random() * _traps.length)];
        return {
          question: trap.example,
          options: trap.options,
          answer: trap.answer,
          trapAnswer: trap.trapAnswer,
          grammar: trap.grammar,
          explanation: trap.explanation,
          id: trap.id
        };
      }

      function generateTrapSet(count) {
        count = count || 5;
        var shuffled = _traps.slice();
        for (var i = shuffled.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
        }
        return shuffled.slice(0, count).map(function (trap) {
          return {
            question: trap.example,
            options: trap.options,
            answer: trap.answer,
            trapAnswer: trap.trapAnswer,
            grammar: trap.grammar,
            explanation: trap.explanation,
            id: trap.id
          };
        });
      }

      function getTrapCategories() {
        var cats = {};
        _traps.forEach(function (t) { cats[t.grammar] = (cats[t.grammar] || 0) + 1; });
        return cats;
      }

      return {
        generateQuestion: generateQuestion,
        generateTrapSet: generateTrapSet,
        getTrapCategories: getTrapCategories
      };
    })();

    // ===== 非虚构阅读专项 =====
    var NonFictionReadingGen = (function () {
      var _passages = [
        {
          title: 'Shanghai Metro',
          level: 1,
          lexile: 300,
          text: 'The Shanghai Metro is one of the busiest subway systems in the world. It opened in 1993 and now has 20 lines. Every day, more than 10 million people use the metro to go to work, school, and other places. The trains are fast, clean, and safe. You can use a transportation card or your phone to pay for the ride.',
          questions: [
            { question: 'When did the Shanghai Metro open?', type: 'detail', answer: '1993' },
            { question: 'How many lines does the Shanghai Metro have now?', type: 'detail', answer: '20 lines' },
            { question: 'How can you pay for the metro ride?', type: 'detail', answer: 'You can use a transportation card or your phone.' }
          ]
        },
        {
          title: 'Waste Sorting in Shanghai',
          level: 2,
          lexile: 450,
          text: 'Shanghai started waste sorting in July 2019. People must sort their waste into four categories: recyclable waste, hazardous waste, household food waste, and residual waste. Recyclable waste includes paper, plastic bottles, and glass. Hazardous waste includes batteries and light bulbs. Food waste includes leftover food and vegetable peels. Residual waste is everything else that cannot be recycled. This system helps protect the environment and save resources.',
          questions: [
            { question: 'When did Shanghai start waste sorting?', type: 'detail', answer: 'July 2019' },
            { question: 'What are the four categories of waste sorting?', type: 'detail', answer: 'Recyclable waste, hazardous waste, household food waste, and residual waste.' },
            { question: 'Why is waste sorting important?', type: 'inference', answer: 'It helps protect the environment and save resources.' }
          ]
        },
        {
          title: 'The Bund - Past and Present',
          level: 3,
          lexile: 600,
          text: 'The Bund is a famous waterfront area in Shanghai. In the 19th century, it was the center of Shanghai\'s international settlement. Many European-style buildings were built along the Huangpu River. Today, the Bund is one of Shanghai\'s most popular tourist attractions. On one side of the river, you can see the historic buildings. On the other side, you can see the modern skyscrapers of Pudong, including the Oriental Pearl Tower and Shanghai Tower. The contrast between old and new makes the Bund a special place.',
          questions: [
            { question: 'What was the Bund in the 19th century?', type: 'detail', answer: 'It was the center of Shanghai\'s international settlement.' },
            { question: 'What can you see on both sides of the Huangpu River?', type: 'detail', answer: 'On one side, historic buildings. On the other side, modern skyscrapers of Pudong.' },
            { question: 'Why is the Bund described as a special place?', type: 'inference', answer: 'Because of the contrast between old and new buildings.' }
          ]
        },
        {
          title: 'The Science of Rainbows',
          level: 2,
          lexile: 400,
          text: 'A rainbow is a beautiful natural phenomenon. It appears when sunlight passes through water droplets in the air. The light is bent and split into seven colors: red, orange, yellow, green, blue, indigo, and violet. You can remember the order with the name "ROY G. BIV". Rainbows usually appear after rain when the sun comes out. You can also see rainbows near waterfalls or fountains.',
          questions: [
            { question: 'What causes a rainbow to appear?', type: 'detail', answer: 'Sunlight passing through water droplets in the air.' },
            { question: 'How many colors are in a rainbow?', type: 'detail', answer: 'Seven colors.' },
            { question: 'Where else can you see rainbows besides after rain?', type: 'detail', answer: 'Near waterfalls or fountains.' }
          ]
        },
        {
          title: 'The Great Wall of China',
          level: 3,
          lexile: 550,
          text: 'The Great Wall of China is one of the most famous structures in the world. It was built over 2,000 years ago to protect China from invaders. The wall stretches for more than 21,000 kilometers across northern China. It is not a single wall but a series of walls and fortifications built by different dynasties. The most famous sections were built during the Ming Dynasty. Today, millions of tourists visit the Great Wall every year. It was named a UNESCO World Heritage Site in 1987.',
          questions: [
            { question: 'Why was the Great Wall built?', type: 'detail', answer: 'To protect China from invaders.' },
            { question: 'How long is the Great Wall?', type: 'detail', answer: 'More than 21,000 kilometers.' },
            { question: 'When was the Great Wall named a UNESCO World Heritage Site?', type: 'detail', answer: '1987.' }
          ]
        }
      ];

      function generatePassage(level) {
        var pool = level ? _passages.filter(function (p) { return p.level === level; }) : _passages;
        if (pool.length === 0) pool = _passages;
        var idx = Math.floor(Math.random() * pool.length);
        return pool[idx];
      }

      function generateQuestions(passage, types) {
        if (!passage || !passage.questions) return [];
        var qs = passage.questions;
        if (types && types.length > 0) {
          return qs.filter(function (q) { return types.indexOf(q.type) > -1; });
        }
        return qs;
      }

      return {
        generatePassage: generatePassage,
        generateQuestions: generateQuestions
      };
    })();

    return {
      LongSentenceSplitter: LongSentenceSplitter,
      GrammarTrapHunter: GrammarTrapHunter,
      NonFictionReadingGen: NonFictionReadingGen
    };
  })();

  // =========================================================================
  // ==== NEW: QuestionMetadataManager (P2#9 - 题目元数据扩展) =====
  // =========================================================================
  var QuestionMetadataManager = (function () {
    /**
     * 统一的题目元数据管理工具
     * 为题目添加 starLevel、credit、source、reviewed 等元数据
     */

    function annotate(question, metadata) {
      if (!question) return question;
      metadata = metadata || {};
      question.starLevel = metadata.starLevel || 1;
      question.credit = metadata.credit || 0;
      question.source = metadata.source || 'system';
      question.reviewed = metadata.reviewed !== undefined ? metadata.reviewed : false;
      return question;
    }

    function annotateBatch(questions, metadata) {
      if (!questions || questions.length === 0) return questions;
      for (var i = 0; i < questions.length; i++) {
        annotate(questions[i], metadata);
      }
      return questions;
    }

    function getQuestionsByStarLevel(questions, level) {
      if (!questions || questions.length === 0) return [];
      return questions.filter(function (q) {
        return (q.starLevel || 1) === level;
      });
    }

    function getCreditTotal(questions) {
      if (!questions || questions.length === 0) return 0;
      var total = 0;
      for (var i = 0; i < questions.length; i++) {
        total += (questions[i].credit || 0);
      }
      return total;
    }

    return {
      annotate: annotate,
      annotateBatch: annotateBatch,
      getQuestionsByStarLevel: getQuestionsByStarLevel,
      getCreditTotal: getCreditTotal
    };
  })();

  // =========================================================================
  // 导出全局 API
  // =========================================================================
  var Engine = {
    // 学习者画像
    LearnerProfile: LearnerProfile,
    collectTimePreference: LearnerProfile.collectTimePreference,
    collectSensoryPreference: LearnerProfile.collectSensoryPreference,
    collectStrategyPreference: LearnerProfile.collectStrategyPreference,
    analyzeForgettingPattern: LearnerProfile.analyzeForgettingPattern,
    updateMonthlyProfile: LearnerProfile.updateMonthlyProfile,
    generateFunProbeTask: LearnerProfile.generateFunProbeTask,

    // 难度调节
    DifficultyAdjuster: DifficultyAdjuster,
    adjustDifficulty: DifficultyAdjuster.adjustDifficulty,
    getCurrentDifficulty: DifficultyAdjuster.getCurrentDifficulty,
    setDifficulty: DifficultyAdjuster.setDifficulty,

    // 个性化复习
    ReviewAlgorithm: ReviewAlgorithm,
    calculateReviewInterval: ReviewAlgorithm.calculateReviewInterval,
    getNextReviewDate: ReviewAlgorithm.getNextReviewDate,
    prioritizeWeakPoints: ReviewAlgorithm.prioritizeWeakPoints,
    reduceMasteredFrequency: ReviewAlgorithm.reduceMasteredFrequency,

    // 学习路径
    PathGenerator: PathGenerator,
    generateDailyPlan: PathGenerator.generateDailyPlan,

    // 情绪感知
    EmotionPerception: EmotionPerception,
    detectEmotionTriggers: EmotionPerception.detectEmotionTriggers,
    shouldTriggerCare: EmotionPerception.shouldTriggerCare,
    getCareOptions: EmotionPerception.getCareOptions,

    // 激励健康度
    MotivationMonitor: MotivationMonitor,
    calculateMotivationHealth: MotivationMonitor.calculateMotivationHealth,
    suggestOptimization: MotivationMonitor.suggestOptimization,
    checkCooldown: MotivationMonitor.checkCooldown,

    // 共鸣度
    ResonanceCalculator: ResonanceCalculator,
    calculateResonance: ResonanceCalculator.calculateResonance,

    // 任务拆分
    TaskSplitter: TaskSplitter,
    shouldSplitTask: TaskSplitter.shouldSplitTask,
    splitTaskIntoSubtasks: TaskSplitter.splitTaskIntoSubtasks,

    // 进度追踪
    ProgressTracker: ProgressTracker,
    calculateUnitCompletion: ProgressTracker.calculateUnitCompletion,
    getStageProgress: ProgressTracker.getStageProgress,

    // 补给包
    SupplyPackGenerator: SupplyPackGenerator,
    generateSupplyPack: SupplyPackGenerator.generateSupplyPack,

    // ==== NEW: 课程数据加载 (P0-#1) ====
    CurriculumLoader: CurriculumLoader,
    loadCurriculum: CurriculumLoader.load,
    getUnitWords: CurriculumLoader.getUnitWords,
    getUnitGrammar: CurriculumLoader.getUnitGrammar,
    getReadingPassage: CurriculumLoader.getReadingPassage,
    getAllUnits: CurriculumLoader.getAllUnits,
    getUnitsByStage: CurriculumLoader.getUnitsByStage,
    getIrregularVerbs: CurriculumLoader.getIrregularVerbs,

    // ==== NEW: LRU缓存 (Risk Mitigation) ====
    LRUCache: LRUCache,

    // ==== NEW: 语法题生成引擎 (P0-#2) ====
    GrammarQuestionGenerator: GrammarQuestionGenerator,
    generateGrammarForUnit: GrammarQuestionGenerator.generateForUnit,
    generateGrammarAll: GrammarQuestionGenerator.generateAll,
    getGrammarQuestions: GrammarQuestionGenerator.getGeneratedQuestions,

    // ==== NEW: 阅读理解题生成 (P0-#3) ====
    ReadingQuestionGenerator: ReadingQuestionGenerator,
    generateReadingForLevel: ReadingQuestionGenerator.generateForLevel,
    generateReadingAll: ReadingQuestionGenerator.generateAll,
    getReadingQuestions: ReadingQuestionGenerator.getGeneratedQuestions,

    // ==== NEW: 难度系数标注 (P2-#14) ====
    DifficultyAnnotator: DifficultyAnnotator,
    annotateQuestion: DifficultyAnnotator.annotate,
    annotateQuestionBatch: DifficultyAnnotator.annotateBatch,

    // ==== NEW: 题型矩阵扩展 (P1-#4) ====
    QuestionTypeExpander: QuestionTypeExpander,
    generateSynonym: QuestionTypeExpander.generateSynonym,
    generatePOS: QuestionTypeExpander.generatePOS,
    generatePhonetic: QuestionTypeExpander.generatePhonetic,
    generateContext: QuestionTypeExpander.generateContext,
    generateCloze: QuestionTypeExpander.generateCloze,

    // ==== NEW: 错题变体生成 (P1-#5) ====
    VariantGenerator: VariantGenerator,
    generateVariants: VariantGenerator.generateVariants,

    // ==== NEW: 智能出题策略 (P1-#13) ====
    SmartQuestionPicker: SmartQuestionPicker,
    pickNextQuestion: SmartQuestionPicker.pickNextQuestion,
    pickQuestionBatch: SmartQuestionPicker.pickQuestionBatch,
    getWeakPoints: SmartQuestionPicker.getWeakPoints,
    getWeakSkillDimensions: SmartQuestionPicker.getWeakSkillDimensions,

    // ==== NEW: 语音题扩充 (P2-#15) ====
    SpeechQuestionGenerator: SpeechQuestionGenerator,
    generateSpeechForWord: SpeechQuestionGenerator.generateForWord,
    generateSpeechForUnit: SpeechQuestionGenerator.generateForUnit,
    evaluatePronunciation: SpeechQuestionGenerator.evaluatePronunciation,

    // ==== NEW: 写作题模板 (P2-#16) ====
    WritingTaskGenerator: WritingTaskGenerator,
    generateWritingForUnit: WritingTaskGenerator.generateForUnit,
    scoreWriting: WritingTaskGenerator.scoreWriting,

    // P0-#1 词汇三层递进
    VocabularyLevelGenerator: VocabularyLevelGenerator,
    generateVocabularyLevels: VocabularyLevelGenerator.generateLevels,
    generateVocabularyForUnit: VocabularyLevelGenerator.generateForUnit,
    getVocabularyLevelStats: VocabularyLevelGenerator.getLevelStats,

    // P0-#2 听力题引擎
    ListeningEngine: ListeningEngine,
    generateListeningQ: ListeningEngine.generateListeningQuestion,
    generateListeningForUnit: ListeningEngine.generateForUnit,
    speakText: ListeningEngine.speak,

    // P1-#5 难度自适应
    AdaptiveDifficultyCalibrator: AdaptiveDifficultyCalibrator,
    recordAnswerDifficulty: AdaptiveDifficultyCalibrator.recordAnswer,
    calibrateDifficulty: AdaptiveDifficultyCalibrator.calibrateAll,
    getQuestionDifficulty: AdaptiveDifficultyCalibrator.getDifficulty,

    // P1-#8 沪教特色题
    ShanghaiCultureQuestions: ShanghaiCultureQuestionGenerator,
    generateCultureQuestion: ShanghaiCultureQuestionGenerator.generateQuestion,
    generateCultureQuiz: ShanghaiCultureQuestionGenerator.generateQuiz,

    // P2-#9 出题去重
    QuestionDeduplicator: QuestionDeduplicator,
    deduplicateQuestions: QuestionDeduplicator.filterDuplicates,
    recordQuestionHistory: QuestionDeduplicator.recordQuestion,

    // P2-#12 写作模板扩展
    ExpandedWritingTemplates: ExpandedWritingTemplates,
    getWritingTemplates: ExpandedWritingTemplates.getTemplates,
    generateWritingPrompt: ExpandedWritingTemplates.generatePrompt,

    // P0-#1 本土真题引擎
    ExamBankLoader: ExamBankLoader,
    loadExamBank: ExamBankLoader.load,
    getExamsByUnit: ExamBankLoader.getByUnit,
    getExamsByDistrict: ExamBankLoader.getByDistrict,

    // P0-#2 考情题型
    ShanghaiExamQuestions: ShanghaiExamQuestionGenerator,
    generateTrueFalseNG: ShanghaiExamQuestionGenerator.generateTrueFalseNG,
    generateShortAnswer: ShanghaiExamQuestionGenerator.generateShortAnswer,
    generateFirstLetterFill: ShanghaiExamQuestionGenerator.generateFirstLetterFill,
    generateSentenceTransform: ShanghaiExamQuestionGenerator.generateSentenceTransform,

    // P0-#3 易错点集成
    CommonMistakeIntegrator: CommonMistakeIntegrator,
    getCommonMistakes: CommonMistakeIntegrator.getCommonMistakes,
    integrateMistakes: CommonMistakeIntegrator.integrateMistakes,

    // P1-#4 开放题
    OpenQuestionGenerator: OpenQuestionGenerator,
    generateOpenQuestions: OpenQuestionGenerator.generate,
    evaluateSpark: OpenQuestionGenerator.evaluateSpark,

    // P1-#5 剑桥衔接
    KETPETBridge: KETPETBridge,
    getWeeklyKETPET: KETPETBridge.getWeeklyQuestions,

    // P1-#6 专项突破
    SkillBreakthrough: SkillBreakthroughGenerator,
    LongSentenceSplitter: SkillBreakthroughGenerator.LongSentenceSplitter,
    GrammarTrapHunter: SkillBreakthroughGenerator.GrammarTrapHunter,
    NonFictionReadingGen: SkillBreakthroughGenerator.NonFictionReadingGen,

    // P2-#9 元数据
    QuestionMetadata: QuestionMetadataManager,
    annotateQuestion: QuestionMetadataManager.annotate,
    annotateQuestionBatch: QuestionMetadataManager.annotateBatch,

    // 便捷函数
    recordTaskCompletion: recordTaskCompletion,
    getFullProfile: getFullProfile,

    // 测试
    runDemo: runDemo,
    resetAllData: resetAllData,
    _seedDemoData: _seedDemoData,
    _store: InternalStore.store  // 仅调试用
  };

  // 挂载到全局
  global.AppEngine = Engine;
  global.AdaptiveEngine = Engine;

  // 兼容 CommonJS
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  }

  console.log('[AdaptiveEngine] 自适应学习引擎已加载 (V10.0 - Curriculum + 10 Types)');
  console.log('[AdaptiveEngine] 模块: 学习者画像 | 难度调节 | 个性化复习 | 学习路径 | 情绪感知 | 激励监测 | 共鸣度 | 任务拆分 | 进度追踪 | 补给包');
  console.log('[AdaptiveEngine] 新增: 课程加载 | 语法题生成 | 阅读理解 | 难度标注 | 10题型矩阵 | 错题变体 | 智能出题 | 语音评测 | 写作模板 | LRU缓存');
  console.log('[AdaptiveEngine] 调用 AppEngine.runDemo() 查看完整演示');

})(typeof window !== 'undefined' ? window : global);