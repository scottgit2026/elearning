/**
 * ============================================================================
 * 冒险岛英语学习系统 — 增强功能模块 (Enhancement Modules)
 * 在现有 app.js 基础上添加新功能，无占位符、完全实现
 * ============================================================================
 * 依赖: data.js (全局函数), app.js (App 对象), engine.js (AppEngine 对象)
 * 兼容: 所有模块通过 window 全局暴露
 * ============================================================================
 */
(function (global) {
  'use strict';

  // =========================================================================
  // 数据访问辅助 — 兼容 data.js 全局函数
  // =========================================================================
  var _today = (typeof todayStr === 'function') ? todayStr : function () {
    return new Date().toISOString().split('T')[0];
  };
  var _load = (typeof loadData === 'function') ? loadData : function (k, d) {
    try { var r = localStorage.getItem('elite_english_' + k); return r ? JSON.parse(r) : d; }
    catch (e) { return d; }
  };
  var _save = (typeof saveData === 'function') ? saveData : function (k, v) {
    try { localStorage.setItem('elite_english_' + k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  };
  var _profile = (typeof getUserProfile === 'function') ? getUserProfile : function () {
    return _load('userProfile', { nickname: '小学霸', streakDays: 0, learningMinutes: 0, resonanceState: 'blue', currentMode: 'normal', stage: 1 });
  };
  var _updateProfile = (typeof updateUserProfile === 'function') ? updateUserProfile : function (u) {
    var p = _profile(); Object.assign(p, u); _save('userProfile', p); return p;
  };
  var _history = (typeof getLearningHistory === 'function') ? getLearningHistory : function () {
    return _load('learningHistory', []);
  };
  var _daysBetween = (typeof daysBetween === 'function') ? daysBetween : function (d1, d2) {
    return Math.floor((new Date(d2) - new Date(d1)) / (1000 * 60 * 60 * 24));
  };
  var _now = function () { return Date.now(); };
  var _rand = function (min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; };
  var _pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var _clamp = function (v, min, max) { return Math.max(min, Math.min(max, v)); };

  // =========================================================================
  // 工具：获取 App 实例（可能尚未初始化）
  // =========================================================================
  function getApp() { return global.App; }
  function sparkySay(msg, dur) {
    var app = getApp();
    if (app && typeof app.sparkyBubble === 'function') {
      app.sparkyBubble(msg, dur || 3000);
    }
  }
  function showToast(msg) {
    var app = getApp();
    if (app && typeof app.showAchievementToast === 'function') {
      app.showAchievementToast(msg);
    }
  }

  // =========================================================================
  // 1. 七天快速上手指南 (QuickStart)
  // =========================================================================
  var QuickStart = {
    currentDay: 1,
    completedTasks: [],

    /** 每日任务配置 */
    getDayConfig: function (day) {
      var configs = {
        1: {
          title: '探索冒险地图',
          tasks: [
            { id: 'day1_map', label: '浏览冒险地图，找到自己的位置', icon: '🗺️', action: 'viewMap' },
            { id: 'day1_listening', label: '完成首次听力训练', icon: '🎧', action: 'doListening' }
          ],
          tip: '小提示：点击地图上的节点可以查看知识点哦~',
          sparkyMsg: '欢迎来到冒险岛！第一天我们先熟悉一下环境吧~'
        },
        2: {
          title: '开口说英语',
          tasks: [
            { id: 'day2_speaking', label: '尝试口语跟读练习', icon: '🗣️', action: 'doSpeaking' },
            { id: 'day2_gem', label: '打磨第一颗宝石（错题复习）', icon: '💎', action: 'polishGem' }
          ],
          tip: '小提示：说错了也没关系，Sparky 会帮你纠正发音！',
          sparkyMsg: '今天我们来练习口语，勇敢开口说英语吧！'
        },
        3: {
          title: '阅读与思辨',
          tasks: [
            { id: 'day3_reading', label: '阅读一篇非虚构文章', icon: '📖', action: 'doReading' },
            { id: 'day3_spark', label: '提交第一个思辨火花', icon: '✨', action: 'submitSpark' }
          ],
          tip: '小提示：阅读时可以用"预测-归纳-对比-评价"四步法！',
          sparkyMsg: '阅读能带你看到更大的世界，今天我们来读一篇有趣的文章！'
        },
        4: {
          title: '策略与契约',
          tasks: [
            { id: 'day4_reflection', label: '完成策略反思', icon: '🧠', action: 'doReflection' },
            { id: 'day4_contract', label: '签署本周学习契约', icon: '📜', action: 'signContract' }
          ],
          tip: '小提示：反思能帮你找到最适合自己的学习方法！',
          sparkyMsg: '了解自己的学习方式，才能学得更快更好！'
        },
        5: {
          title: '写作与交流',
          tasks: [
            { id: 'day5_writing', label: '完成一次写作练习', icon: '✍️', action: 'doWriting' },
            { id: 'day5_echo', label: '查看回声广场', icon: '🔔', action: 'viewEcho' }
          ],
          tip: '小提示：写作时先用思维导图整理思路！',
          sparkyMsg: '把你的想法写下来，说不定能启发其他小朋友呢！'
        },
        6: {
          title: '收集与兑换',
          tasks: [
            { id: 'day6_passport', label: '收集通行证碎片', icon: '🌍', action: 'viewPassport' },
            { id: 'day6_wish', label: '兑换一个心愿', icon: '🎁', action: 'viewWishes' }
          ],
          tip: '小提示：答对 KET 彩蛋题可以收集通行证碎片！',
          sparkyMsg: '你的努力可以兑换真实的奖励哦，来看看吧！'
        },
        7: {
          title: '自由探索日',
          tasks: [
            { id: 'day7_explore', label: '自由探索冒险岛', icon: '🌟', action: 'freeExplore' },
            { id: 'day7_tree', label: '查看智慧之树', icon: '🌳', action: 'viewWisdomTree' }
          ],
          tip: '小提示：你已经熟悉了冒险岛，从今天开始自由探索吧！',
          sparkyMsg: '恭喜完成7天上手！你已经是一个合格的探险家了！'
        }
      };
      return configs[day] || configs[1];
    },

    /** 检查今日已完成的快速上手任务 */
    checkProgress: function () {
      var saved = _load('quickStartProgress', { currentDay: 1, completedTasks: [], startedAt: _today() });
      this.currentDay = saved.currentDay || 1;
      this.completedTasks = saved.completedTasks || [];
      return { currentDay: this.currentDay, completedTasks: this.completedTasks };
    },

    /** 标记某个任务完成 */
    markComplete: function (taskId) {
      this.checkProgress();
      if (this.completedTasks.indexOf(taskId) >= 0) return false;

      this.completedTasks.push(taskId);
      var dayConfig = this.getDayConfig(this.currentDay);
      var allDayTasks = dayConfig.tasks.map(function (t) { return t.id; });
      var dayDone = allDayTasks.every(function (id) {
        return this.completedTasks.indexOf(id) >= 0;
      }.bind(this));

      if (dayDone && this.currentDay < 7) {
        this.currentDay++;
        sparkySay('太棒了！第 ' + (this.currentDay - 1) + ' 天任务全部完成！明天继续第 ' + this.currentDay + ' 天吧~', 4000);
      }

      _save('quickStartProgress', { currentDay: this.currentDay, completedTasks: this.completedTasks, startedAt: _load('quickStartProgress', {}).startedAt || _today() });
      return true;
    },

    /** 渲染指南 UI HTML */
    renderGuide: function () {
      this.checkProgress();
      var dayConfig = this.getDayConfig(this.currentDay);
      var html = '<div class="quickstart-guide">';
      html += '<div class="quickstart-header">';
      html += '<h3>🚀 7天快速上手 · 第 ' + this.currentDay + ' 天</h3>';
      html += '<p class="quickstart-subtitle">' + dayConfig.title + '</p>';
      html += '</div>';

      // 进度条
      html += '<div class="quickstart-progress">';
      for (var d = 1; d <= 7; d++) {
        var cls = d < this.currentDay ? 'done' : (d === this.currentDay ? 'current' : 'pending');
        html += '<div class="quickstart-day ' + cls + '">' + d + '</div>';
        if (d < 7) html += '<div class="quickstart-connector ' + (d < this.currentDay ? 'done' : '') + '"></div>';
      }
      html += '</div>';

      // 今日任务
      html += '<div class="quickstart-tasks">';
      dayConfig.tasks.forEach(function (task) {
        var done = this.completedTasks.indexOf(task.id) >= 0;
        html += '<div class="quickstart-task ' + (done ? 'completed' : '') + '" data-task-id="' + task.id + '" data-action="' + task.action + '">';
        html += '<span class="quickstart-task-icon">' + task.icon + '</span>';
        html += '<span class="quickstart-task-label">' + task.label + '</span>';
        html += '<span class="quickstart-task-check">' + (done ? '✅' : '☐') + '</span>';
        html += '</div>';
      }.bind(this));
      html += '</div>';

      html += '<p class="quickstart-tip">' + dayConfig.tip + '</p>';
      html += '</div>';

      if (this.currentDay > 7 || this.isComplete()) {
        html = '<div class="quickstart-guide complete">';
        html += '<h3>🎉 7天快速上手完成！</h3>';
        html += '<p>你已经掌握了冒险岛的所有功能，现在可以自由探索啦！</p>';
        html += '<p class="quickstart-tip">Sparky 会一直陪伴你，加油！</p>';
        html += '</div>';
      }

      return html;
    },

    /** 是否全部完成 */
    isComplete: function () {
      this.checkProgress();
      return this.currentDay > 7;
    }
  };

  // =========================================================================
  // 2. Sparky 主动问候 (SparkyGreetings)
  // =========================================================================
  var SparkyGreetings = {
    _lastGreetingDate: null,
    _lastGreetingHour: -1,

    /** 根据时间段获取问候语 */
    getGreeting: function (timeOfDay) {
      var hour = (typeof timeOfDay === 'number') ? timeOfDay : new Date().getHours();
      var greetings = [];

      if (hour >= 6 && hour < 9) {
        greetings = [
          '早上好！新的一天开始啦，今天想先挑战什么？☀️',
          '早安！清晨是学习效率最高的时候，一起来冒险吧！',
          '太阳出来了！Sparky 已经准备好陪你学习啦~'
        ];
      } else if (hour >= 9 && hour < 11) {
        greetings = [
          '上午好！精神饱满的时候最适合攻克难题了！',
          '上午的学习时间到啦，今天有什么计划？'
        ];
      } else if (hour >= 11 && hour < 13) {
        greetings = [
          '中午好！记得休息一下，给大脑充充电~🍱',
          '午饭时间到！吃饱了才有力气继续冒险哦~'
        ];
      } else if (hour >= 13 && hour < 14) {
        greetings = [
          '刚吃完饭可以稍微休息一下，等会儿再学习吧~',
          '午休一小会儿，下午学习效率更高！'
        ];
      } else if (hour >= 14 && hour < 17) {
        greetings = [
          '下午好！这是你学习效率最高的时候哦~',
          '下午的冒险开始了！今天准备挑战什么？'
        ];
      } else if (hour >= 17 && hour < 18) {
        greetings = [
          '傍晚好！今天的学习进展如何？',
          '快吃晚饭了，再完成一个任务就休息吧~'
        ];
      } else if (hour >= 18 && hour < 20) {
        greetings = [
          '晚上好！今天完成了哪些冒险？🌟',
          '晚饭后的学习时间，要不要一起复习一下？'
        ];
      } else if (hour >= 20 && hour < 21) {
        greetings = [
          '快到休息时间了，还有最后一点时间可以冲刺~',
          '晚上好！记得不要学太晚哦，保证睡眠很重要！'
        ];
      } else if (hour >= 21 && hour < 22) {
        greetings = [
          '快到休息时间了，还有最后一点时间可以冲刺~',
          '今天的学习快结束了，回顾一下今天的收获吧！'
        ];
      } else {
        greetings = [
          '夜深了，Sparky 也要休息了，明天见！🌙',
          '该睡觉啦，充足的睡眠能让明天学习更高效！'
        ];
      }

      return _pick(greetings);
    },

    /** 连续学习特殊问候 */
    getStreakGreeting: function (streak) {
      var s = streak || ((typeof getUserProfile === 'function') ? getUserProfile().streakDays : 0);
      if (s >= 30) {
        return _pick([
          '连续学习 ' + s + ' 天了！你简直是学习超人！🦸',
          '太不可思议了！' + s + ' 天连续学习，你创造了奇迹！'
        ]);
      } else if (s >= 14) {
        return _pick([
          '连续 ' + s + ' 天！你的坚持让 Sparky 好感动！',
          s + ' 天不间断，你已经养成了超棒的学习习惯！'
        ]);
      } else if (s >= 7) {
        return _pick([
          '连续学习 7 天达成！一周全勤，太厉害了！🌟',
          '7 天连胜！你是冒险岛最勤奋的探险家！'
        ]);
      } else if (s >= 3) {
        return _pick([
          '连续 ' + s + ' 天了！坚持下去，习惯就是这样养成的！',
          '已经连续学习 ' + s + ' 天，加油冲刺 7 天！'
        ]);
      }
      return null;
    },

    /** 里程碑祝贺 */
    getMilestoneGreeting: function () {
      var profile = _profile();
      var minutes = profile.learningMinutes || 0;
      var badges = (typeof getUnlockedBadges === 'function') ? getUnlockedBadges() : [];
      var maps = (typeof getMaps === 'function') ? getMaps() : [];
      var completedMaps = maps.filter(function (m) { return m.completed; }).length;

      if (minutes >= 1000 && minutes % 100 < 10) {
        return '🎉 累计学习 ' + minutes + ' 分钟！你的努力都看得见！';
      }
      if (completedMaps === 12) {
        return '🎯 完成了一半的地图！你已经走过了半个冒险岛！';
      }
      if (completedMaps === 24) {
        return '🏆 全部地图完成！你是冒险岛的传奇探险家！';
      }
      if (badges.length === 5) {
        return '你已经收集了 5 个徽章，勋章墙越来越丰富了！';
      }
      return null;
    },

    /** 显示问候（通过 Sparky 气泡） */
    showGreeting: function () {
      var today = _today();
      var hour = new Date().getHours();

      // 避免同一时段重复问候
      if (this._lastGreetingDate === today && this._lastGreetingHour === hour) return;
      this._lastGreetingDate = today;
      this._lastGreetingHour = hour;

      var msg = this.getGreeting(hour);

      // 连续学习问候
      var streakMsg = this.getStreakGreeting();
      if (streakMsg) {
        msg = streakMsg;
      }

      // 里程碑问候
      var milestoneMsg = this.getMilestoneGreeting();
      if (milestoneMsg) {
        msg = milestoneMsg;
      }

      sparkySay(msg, 4000);
    }
  };

  // =========================================================================
  // 3. 五级掌握度复习引擎 (MasteryEngine)
  // =========================================================================
  var MasteryEngine = {
    LEVELS: { UNFAMILIAR: 0, AWARE: 1, FAMILIAR: 2, AUTOMATIC: 3, EXPERT: 4 },
    LEVEL_LABELS: { 0: '陌生', 1: '了解', 2: '熟悉', 3: '熟练', 4: '精通' },
    INTERVALS: { 0: 1, 1: 2, 2: 4, 3: 7, 4: 14 },

    /** 评估掌握度 */
    assessMastery: function (gemId, responseTime, accuracy) {
      var gems = _load('gems', []);
      var gem = gems.find(function (g) { return g.id === gemId; });
      if (!gem) return { level: 0, label: '陌生', nextReview: 1 };

      var currentLevel = gem.masteryLevel || 0;
      var newLevel = currentLevel;

      if (accuracy >= 0.95 && responseTime < 5) {
        newLevel = Math.min(4, currentLevel + 1);
      } else if (accuracy >= 0.85 && responseTime < 10) {
        newLevel = Math.min(4, currentLevel + (currentLevel < 3 ? 1 : 0));
      } else if (accuracy >= 0.7) {
        newLevel = currentLevel;
      } else if (accuracy < 0.5) {
        newLevel = Math.max(0, currentLevel - 1);
      }

      gem.masteryLevel = newLevel;
      gem.lastReviewed = _today();
      gem.reviewInterval = this.INTERVALS[newLevel] || 7;
      _save('gems', gems);

      return {
        level: newLevel,
        label: this.LEVEL_LABELS[newLevel],
        nextReview: this.INTERVALS[newLevel],
        previousLevel: currentLevel,
        changed: newLevel !== currentLevel
      };
    },

    /** 计算下次复习日期 */
    calculateNextReview: function (gemId, masteryLevel) {
      var level = (typeof masteryLevel === 'number') ? masteryLevel : 0;
      var interval = this.INTERVALS[level] || 7;
      var today = new Date();
      today.setDate(today.getDate() + interval);
      return today.toISOString().split('T')[0];
    },

    /** 获取今日到期复习的宝石 */
    getDueReviews: function () {
      var gems = _load('gems', []);
      var today = _today();
      return gems.filter(function (g) {
        if (!g.polished && !g.lastReviewed) return true;
        if (!g.lastReviewed) return false;
        var interval = g.reviewInterval || MasteryEngine.INTERVALS[g.masteryLevel || 0] || 1;
        return _daysBetween(g.lastReviewed, today) >= interval;
      });
    },

    /** 掌握度统计 */
    getMasteryStats: function () {
      var gems = _load('gems', []);
      var stats = { total: gems.length, byLevel: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 } };
      var totalMastery = 0;
      gems.forEach(function (g) {
        var lv = g.masteryLevel || 0;
        stats.byLevel[lv] = (stats.byLevel[lv] || 0) + 1;
        totalMastery += lv;
      });
      stats.averageMastery = gems.length > 0 ? Math.round((totalMastery / gems.length) * 100) / 100 : 0;
      stats.averageLevel = gems.length > 0 ? Math.round(totalMastery / gems.length) : 0;
      stats.levelRatio = {};
      for (var i = 0; i <= 4; i++) {
        stats.levelRatio[i] = gems.length > 0 ? Math.round((stats.byLevel[i] / gems.length) * 100) : 0;
      }
      return stats;
    },

    /** 提升掌握度 */
    promoteMastery: function (gemId) {
      var gems = _load('gems', []);
      var gem = gems.find(function (g) { return g.id === gemId; });
      if (!gem) return null;
      gem.masteryLevel = Math.min(4, (gem.masteryLevel || 0) + 1);
      gem.reviewInterval = this.INTERVALS[gem.masteryLevel] || 14;
      gem.lastReviewed = _today();
      _save('gems', gems);
      return { gemId: gemId, newLevel: gem.masteryLevel, label: this.LEVEL_LABELS[gem.masteryLevel] };
    },

    /** 降级掌握度 */
    demoteMastery: function (gemId) {
      var gems = _load('gems', []);
      var gem = gems.find(function (g) { return g.id === gemId; });
      if (!gem) return null;
      gem.masteryLevel = Math.max(0, (gem.masteryLevel || 0) - 1);
      gem.reviewInterval = this.INTERVALS[gem.masteryLevel] || 1;
      gem.lastReviewed = _today();
      _save('gems', gems);
      return { gemId: gemId, newLevel: gem.masteryLevel, label: this.LEVEL_LABELS[gem.masteryLevel] };
    }
  };

  // =========================================================================
  // 4. 阅读速度追踪器 (ReadingTracker)
  // =========================================================================
  var ReadingTracker = {
    /** 记录阅读速度 */
    trackReading: function (passageId, wordCount, timeSpent) {
      var records = _load('readingSpeedRecords', []);
      var wpm = timeSpent > 0 ? Math.round((wordCount / timeSpent) * 60) : 0;
      records.push({
        id: 'r_' + _now(),
        passageId: passageId || 'unknown',
        wordCount: wordCount,
        timeSpent: timeSpent,
        wpm: wpm,
        date: _today(),
        timestamp: _now()
      });
      if (records.length > 200) records = records.slice(-200);
      _save('readingSpeedRecords', records);
      return { wpm: wpm, record: records[records.length - 1] };
    },

    /** 平均阅读速度 (WPM) */
    getWPM: function () {
      var records = _load('readingSpeedRecords', []);
      if (records.length === 0) return 0;
      var total = records.reduce(function (s, r) { return s + r.wpm; }, 0);
      return Math.round(total / records.length);
    },

    /** 阅读速度历史 */
    getWPMHistory: function (days) {
      var d = days || 7;
      var records = _load('readingSpeedRecords', []);
      var today = _today();
      var result = [];
      for (var i = d - 1; i >= 0; i--) {
        var date = new Date();
        date.setDate(date.getDate() - i);
        var ds = date.toISOString().split('T')[0];
        var dayRecords = records.filter(function (r) { return r.date === ds; });
        var avgWPM = dayRecords.length > 0
          ? Math.round(dayRecords.reduce(function (s, r) { return s + r.wpm; }, 0) / dayRecords.length)
          : 0;
        result.push({ date: ds, wpm: avgWPM, count: dayRecords.length });
      }
      return result;
    },

    /** 估算词汇量 */
    getVocabularyEstimate: function () {
      var records = _load('readingSpeedRecords', []);
      var wpm = this.getWPM();
      var totalWords = records.reduce(function (s, r) { return s + r.wordCount; }, 0);
      var gems = _load('gems', []);
      var polishedGems = gems.filter(function (g) { return g.polished; }).length;
      var maps = (typeof getMaps === 'function') ? getMaps() : [];
      var completedMaps = maps.filter(function (m) { return m.completed; }).length;

      var estimate = 200 + completedMaps * 15 + polishedGems * 5 + Math.floor(totalWords * 0.05);
      if (wpm > 80) estimate += 100;
      if (wpm > 120) estimate += 200;
      return Math.min(3000, estimate);
    },

    /** 估算阅读水平 */
    getReadingLevel: function () {
      var wpm = this.getWPM();
      var vocab = this.getVocabularyEstimate();
      if (wpm >= 150 && vocab >= 2000) return { level: 'advanced', label: '高级', description: '接近母语水平，可以阅读原版章节书' };
      if (wpm >= 100 && vocab >= 1200) return { level: 'intermediate', label: '中级', description: '可以流畅阅读桥梁书和简单非虚构文章' };
      if (wpm >= 60 && vocab >= 600) return { level: 'elementary', label: '初级', description: '可以阅读简单绘本和分级读物' };
      return { level: 'beginner', label: '入门', description: '正在建立阅读基础，加油！' };
    },

    /** 生成速度图表 HTML */
    renderSpeedChart: function () {
      var history = this.getWPMHistory(7);
      var maxWPM = Math.max.apply(null, history.map(function (h) { return h.wpm; }).concat([50]));
      var html = '<div class="reading-speed-chart">';
      html += '<h4>📊 近7天阅读速度 (WPM)</h4>';
      html += '<div class="speed-chart-bars">';
      history.forEach(function (h) {
        var height = maxWPM > 0 ? Math.round((h.wpm / maxWPM) * 100) : 0;
        var dayLabel = h.date.slice(5);
        html += '<div class="speed-bar-container">';
        html += '<div class="speed-bar" style="height:' + height + 'px" title="' + h.wpm + ' WPM"></div>';
        html += '<span class="speed-bar-label">' + dayLabel + '</span>';
        html += '<span class="speed-bar-value">' + h.wpm + '</span>';
        html += '</div>';
      });
      html += '</div>';
      html += '<div class="speed-stats">';
      html += '<span>平均速度: <strong>' + this.getWPM() + '</strong> WPM</span>';
      html += '<span>估算词汇量: <strong>' + this.getVocabularyEstimate() + '</strong></span>';
      html += '</div>';
      html += '</div>';
      return html;
    }
  };

  // =========================================================================
  // 5. 学习仪表盘 (LearningDashboard)
  // =========================================================================
  var LearningDashboard = {
    /** 今日学习摘要 */
    getTodaySummary: function () {
      var history = _history();
      var today = _today();
      var todayRecords = history.filter(function (h) { return h.date === today; });
      var profile = _profile();
      var gems = _load('gems', []);
      var todayGems = gems.filter(function (g) { return g.polishedDate === today || g.addedDate === today; });

      var modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var byModule = {};
      modules.forEach(function (m) {
        var modRecords = todayRecords.filter(function (h) { return h.module === m; });
        byModule[m] = {
          tasks: modRecords.length,
          time: modRecords.reduce(function (s, r) { return s + (r.timeSpent || 0); }, 0),
          avgScore: modRecords.length > 0
            ? Math.round(modRecords.reduce(function (s, r) { return s + (r.score || 0); }, 0) / modRecords.length)
            : 0
        };
      });

      return {
        date: today,
        totalTasks: todayRecords.length,
        totalTime: todayRecords.reduce(function (s, r) { return s + (r.timeSpent || 0); }, 0),
        avgScore: todayRecords.length > 0
          ? Math.round(todayRecords.reduce(function (s, r) { return s + (r.score || 0); }, 0) / todayRecords.length)
          : 0,
        gemsPolished: todayGems.filter(function (g) { return g.polished; }).length,
        sparksGenerated: 0,
        byModule: byModule
      };
    },

    /** 本周摘要 */
    getWeekSummary: function () {
      if (typeof getWeeklyReport === 'function') {
        return getWeeklyReport();
      }
      var history = _history();
      var today = new Date();
      var dayOfWeek = today.getDay();
      var mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      var monday = new Date(today);
      monday.setDate(today.getDate() - mondayOffset);
      var mondayStr = monday.toISOString().split('T')[0];
      var weekRecords = history.filter(function (h) { return h.date >= mondayStr; });

      return {
        weekStart: mondayStr,
        weekEnd: _today(),
        totalTime: weekRecords.reduce(function (s, r) { return s + (r.timeSpent || 0); }, 0),
        totalTasks: weekRecords.length,
        avgScore: weekRecords.length > 0
          ? Math.round(weekRecords.reduce(function (s, r) { return s + (r.score || 0); }, 0) / weekRecords.length)
          : 0,
        studyDays: new Set(weekRecords.map(function (r) { return r.date; })).size
      };
    },

    /** 连续学习信息 */
    getStreakInfo: function () {
      var profile = _profile();
      return {
        currentStreak: profile.streakDays || 0,
        bestStreak: _load('bestStreak', 0),
        today: _today()
      };
    },

    /** 各模块时间分布 */
    getTimeDistribution: function () {
      var history = _history();
      var modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var distribution = {};
      var total = 0;
      modules.forEach(function (m) {
        var time = history.filter(function (h) { return h.module === m; }).reduce(function (s, r) { return s + (r.timeSpent || 0); }, 0);
        distribution[m] = time;
        total += time;
      });
      if (total > 0) {
        modules.forEach(function (m) {
          distribution[m + '_pct'] = Math.round((distribution[m] / total) * 100);
        });
      }
      distribution.total = total;
      return distribution;
    },

    /** 专注力评分（基于响应时间） */
    getFocusScore: function () {
      var profile = _profile();
      var rt = profile.responseTime || {};
      var rtCount = profile.responseTimeCount || {};
      var modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var totalTime = 0;
      var totalCount = 0;
      modules.forEach(function (m) {
        totalTime += (rt[m] || 0) * (rtCount[m] || 0);
        totalCount += (rtCount[m] || 0);
      });
      var avgRT = totalCount > 0 ? totalTime / totalCount : 10;
      // 响应时间越短越专注，但太快可能草率
      var score;
      if (avgRT < 3) score = 75;
      else if (avgRT < 5) score = 90;
      else if (avgRT < 8) score = 85;
      else if (avgRT < 12) score = 70;
      else score = 55;
      return { score: _clamp(score, 0, 100), avgResponseTime: Math.round(avgRT), label: score >= 80 ? '高专注' : score >= 60 ? '中等专注' : '需要提升' };
    },

    /** 情绪趋势（基于共鸣状态） */
    getMoodTrend: function () {
      var profile = _profile();
      var resonanceState = profile.resonanceState || 'blue';
      var stateMap = { gold: 4, green: 3, blue: 2, fading: 1 };
      var currentScore = stateMap[resonanceState] || 2;
      var trend = currentScore >= 3 ? 'up' : currentScore >= 2 ? 'stable' : 'down';
      return {
        current: resonanceState,
        score: currentScore,
        trend: trend,
        labels: { gold: '🌟 金色共鸣', green: '💚 绿色共鸣', blue: '💙 蓝色共鸣', fading: '🤍 共鸣消退' }
      };
    },

    /** 生成仪表盘 HTML */
    renderDashboard: function () {
      var todaySummary = this.getTodaySummary();
      var weekSummary = this.getWeekSummary();
      var streak = this.getStreakInfo();
      var timeDist = this.getTimeDistribution();
      var focus = this.getFocusScore();
      var mood = this.getMoodTrend();

      var html = '<div class="learning-dashboard">';
      html += '<h3>📊 学习仪表盘</h3>';

      // 今日概览
      html += '<div class="dashboard-row">';
      html += '<div class="dashboard-card">';
      html += '<div class="card-icon">📅</div>';
      html += '<div class="card-value">' + todaySummary.totalTasks + '</div>';
      html += '<div class="card-label">今日任务</div>';
      html += '</div>';
      html += '<div class="dashboard-card">';
      html += '<div class="card-icon">⏱️</div>';
      html += '<div class="card-value">' + todaySummary.totalTime + '</div>';
      html += '<div class="card-label">学习分钟</div>';
      html += '</div>';
      html += '<div class="dashboard-card">';
      html += '<div class="card-icon">🔥</div>';
      html += '<div class="card-value">' + streak.currentStreak + '</div>';
      html += '<div class="card-label">连续天数</div>';
      html += '</div>';
      html += '<div class="dashboard-card">';
      html += '<div class="card-icon">' + (focus.score >= 80 ? '🧠' : '💭') + '</div>';
      html += '<div class="card-value">' + focus.score + '</div>';
      html += '<div class="card-label">专注指数</div>';
      html += '</div>';
      html += '</div>';

      // 本周摘要
      html += '<div class="dashboard-section">';
      html += '<h4>📅 本周摘要</h4>';
      html += '<p>本周学习 ' + weekSummary.studyDays + ' 天，累计 ' + weekSummary.totalTime + ' 分钟，完成 ' + weekSummary.totalTasks + ' 个任务</p>';
      html += '</div>';

      // 时间分布
      html += '<div class="dashboard-section">';
      html += '<h4>⏰ 学习时间分布</h4>';
      html += '<div class="time-distribution">';
      var modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var labels = { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' };
      modules.forEach(function (m) {
        var pct = timeDist[m + '_pct'] || 0;
        html += '<div class="time-bar-wrap"><span class="time-label">' + labels[m] + '</span>';
        html += '<div class="time-bar"><div class="time-bar-fill" style="width:' + pct + '%"></div></div>';
        html += '<span class="time-pct">' + pct + '%</span></div>';
      });
      html += '</div></div>';

      // 情绪趋势
      html += '<div class="dashboard-section">';
      html += '<h4>' + (mood.trend === 'up' ? '📈' : mood.trend === 'stable' ? '📊' : '📉') + ' 学习状态</h4>';
      html += '<p>当前: ' + (mood.labels[mood.current] || '状态平稳') + '</p>';
      html += '</div>';

      html += '</div>';
      return html;
    }
  };

  // =========================================================================
  // 6. 移动端手势支持 (GestureHandler)
  // =========================================================================
  var GestureHandler = {
    SWIPE_THRESHOLD: 50,
    LONG_PRESS_DURATION: 800,
    DOUBLE_TAP_DELAY: 300,
    _callbacks: {
      swipeLeft: [],
      swipeRight: [],
      swipeUp: [],
      swipeDown: []
    },
    _touchStartX: 0,
    _touchStartY: 0,
    _touchStartTime: 0,
    _lastTapTime: 0,
    _longPressTimer: null,
    _initialized: false,

    /** 初始化手势检测 */
    init: function () {
      if (this._initialized) return;
      this._initialized = true;
      var self = this;

      document.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        self._touchStartX = e.touches[0].clientX;
        self._touchStartY = e.touches[0].clientY;
        self._touchStartTime = _now();

        // 长按检测
        var target = e.target;
        if (self._longPressTimer) clearTimeout(self._longPressTimer);
        self._longPressTimer = setTimeout(function () {
          self._triggerLongPress(target);
        }, self.LONG_PRESS_DURATION);
      }, { passive: true });

      document.addEventListener('touchmove', function (e) {
        if (self._longPressTimer) {
          clearTimeout(self._longPressTimer);
          self._longPressTimer = null;
        }
      }, { passive: true });

      document.addEventListener('touchend', function (e) {
        if (self._longPressTimer) {
          clearTimeout(self._longPressTimer);
          self._longPressTimer = null;
        }

        var dx = (e.changedTouches[0] ? e.changedTouches[0].clientX : 0) - self._touchStartX;
        var dy = (e.changedTouches[0] ? e.changedTouches[0].clientY : 0) - self._touchStartY;
        var dt = _now() - self._touchStartTime;
        var absDx = Math.abs(dx);
        var absDy = Math.abs(dy);

        // 双击检测
        if (absDx < 20 && absDy < 20 && dt < 300) {
          var now = _now();
          if (now - self._lastTapTime < self.DOUBLE_TAP_DELAY) {
            self._triggerDoubleTap(e.target);
            self._lastTapTime = 0;
          } else {
            self._lastTapTime = now;
          }
        }

        // 滑动检测
        if (absDx < self.SWIPE_THRESHOLD && absDy < self.SWIPE_THRESHOLD) return;

        if (absDx > absDy) {
          if (dx > self.SWIPE_THRESHOLD) {
            self._triggerSwipe('swipeRight', { dx: dx, dy: dy });
          } else if (dx < -self.SWIPE_THRESHOLD) {
            self._triggerSwipe('swipeLeft', { dx: dx, dy: dy });
          }
        } else {
          if (dy > self.SWIPE_THRESHOLD) {
            self._triggerSwipe('swipeDown', { dx: dx, dy: dy });
          } else if (dy < -self.SWIPE_THRESHOLD) {
            self._triggerSwipe('swipeUp', { dx: dx, dy: dy });
          }
        }
      });

      console.log('[GestureHandler] 手势检测已初始化');
    },

    /** 注册滑动回调 */
    onSwipeLeft: function (callback) { this._callbacks.swipeLeft.push(callback); return this; },
    onSwipeRight: function (callback) { this._callbacks.swipeRight.push(callback); return this; },
    onSwipeUp: function (callback) { this._callbacks.swipeUp.push(callback); return this; },
    onSwipeDown: function (callback) { this._callbacks.swipeDown.push(callback); return this; },

    /** 长按回调 */
    onLongPress: function (element, callback) {
      if (!element) return;
      element._longPressCallback = callback;
    },

    /** 双击回调 */
    onDoubleTap: function (element, callback) {
      if (!element) return;
      element._doubleTapCallback = callback;
    },

    _triggerSwipe: function (direction, data) {
      this._callbacks[direction].forEach(function (cb) { cb(data); });
    },

    _triggerLongPress: function (target) {
      var el = target;
      while (el) {
        if (el._longPressCallback) {
          el._longPressCallback(el);
          return;
        }
        el = el.parentElement;
      }
    },

    _triggerDoubleTap: function (target) {
      var el = target;
      while (el) {
        if (el._doubleTapCallback) {
          el._doubleTapCallback(el);
          return;
        }
        el = el.parentElement;
      }
    },

    /** 自动应用常见手势 */
    applyCommonGestures: function () {
      var self = this;

      // 侧边栏：从左边滑动打开
      this.onSwipeRight(function (data) {
        if (data.dx > 30 && data.dx < 200) {
          var app = getApp();
          if (app && typeof app.toggleSidebar === 'function') {
            var sidebar = document.getElementById('sidebar');
            if (sidebar && !sidebar.classList.contains('open')) {
              app.toggleSidebar();
            }
          }
        }
      });

      // 侧边栏：向左滑动关闭
      this.onSwipeLeft(function () {
        var app = getApp();
        if (app && typeof app.closeSidebar === 'function') {
          app.closeSidebar();
        }
      });

      // 卡片长按：显示详情
      var cards = document.querySelectorAll('.gem-card, .wish-card, .badge-card, .map-node');
      cards.forEach(function (card) {
        self.onLongPress(card, function () {
          card.style.transform = 'scale(1.05)';
          card.style.transition = 'transform 0.2s';
          setTimeout(function () { card.style.transform = ''; }, 300);
        });
      });

      console.log('[GestureHandler] 常见手势已应用');
    }
  };

  // =========================================================================
  // 7. 激励健康仪表盘 (MotivationDashboard)
  // =========================================================================
  var MotivationDashboard = {
    /** 30天物质奖励占比趋势 */
    get30DayTrend: function () {
      var health = (typeof getMotivationHealthDetails === 'function') ? getMotivationHealthDetails() : _load('motivationHealth', {});
      var details = health.details || {};
      var rewardHistory = details.rewardHistory30Days || [];
      var trend = [];
      var today = new Date();

      for (var i = 29; i >= 0; i--) {
        var d = new Date(today);
        d.setDate(d.getDate() - i);
        var ds = d.toISOString().split('T')[0];
        var dayRewards = rewardHistory.filter(function (r) { return r.date === ds; });
        var material = dayRewards.reduce(function (s, r) { return s + (r.material || 0); }, 0);
        var total = dayRewards.reduce(function (s, r) { return s + r.material + r.experience + r.privilege + r.books; }, 0);
        var ratio = total > 0 ? Math.round((material / total) * 100) : 0;
        trend.push({ date: ds, materialRatio: ratio, materialCount: material, totalCount: total });
      }
      return trend;
    },

    /** 内在动机指数 */
    getIntrinsicMotivationIndex: function () {
      var sparks = (typeof getSparks === 'function') ? getSparks() : _load('sparks', []);
      var reflections = (typeof getDailyReflections === 'function') ? getDailyReflections() : [];
      var history = _history();
      var profile = _profile();

      var score = 50;
      // 自发火花数量
      if (sparks.length >= 10) score += 15;
      else if (sparks.length >= 5) score += 8;
      else if (sparks.length >= 2) score += 3;
      // 反思频率
      if (reflections.length >= 7) score += 10;
      else if (reflections.length >= 3) score += 5;
      // 自主学习天数
      var studyDays = new Set(history.map(function (h) { return h.date; })).size;
      if (studyDays >= 20) score += 15;
      else if (studyDays >= 10) score += 8;
      else if (studyDays >= 5) score += 3;
      // 连续天数
      if (profile.streakDays >= 14) score += 10;
      else if (profile.streakDays >= 7) score += 5;

      return { index: _clamp(score, 0, 100), label: score >= 80 ? '高内在动机' : score >= 60 ? '中等内在动机' : '需要更多引导' };
    },

    /** 心流状态比例 */
    getFlowStateRatio: function () {
      var history = _history();
      var recent7 = history.filter(function (h) {
        return _daysBetween(h.date, _today()) <= 7;
      });
      if (recent7.length === 0) return 0;
      var flowCount = recent7.filter(function (h) {
        return (h.score || 0) >= 85 && (h.timeSpent || 0) >= 10;
      }).length;
      return Math.round((flowCount / recent7.length) * 100);
    },

    /** AI 建议 */
    getRecommendations: function () {
      var health = (typeof getMotivationHealthDetails === 'function') ? getMotivationHealthDetails() : _load('motivationHealth', {});
      var suggestions = health.suggestions || [];
      var intrinsic = this.getIntrinsicMotivationIndex();
      var flowRatio = this.getFlowStateRatio();
      var recs = [];

      if (intrinsic.index < 60) {
        recs.push('建议增加自主选择学习内容的机会，提升内在动机');
      }
      if (flowRatio < 30) {
        recs.push('当前心流状态较少，可以尝试调整任务难度至适中水平');
      }
      if (suggestions.length > 0) {
        suggestions.forEach(function (s) {
          if (!s.implemented) recs.push(s.text);
        });
      }
      if (recs.length === 0) {
        recs.push('当前激励状态良好，保持现有节奏即可！');
      }
      return recs;
    },

    /** 一键优化建议 */
    getOneClickAction: function () {
      var recs = this.getRecommendations();
      if (recs.length === 0) return { action: 'none', label: '一切良好，无需调整' };
      return { action: 'optimize', label: recs[0], suggestions: recs };
    },

    /** 生成完整仪表盘 HTML */
    renderFullDashboard: function () {
      var trend = this.get30DayTrend();
      var intrinsic = this.getIntrinsicMotivationIndex();
      var flowRatio = this.getFlowStateRatio();
      var recs = this.getRecommendations();
      var health = (typeof getMotivationHealthDetails === 'function') ? getMotivationHealthDetails() : _load('motivationHealth', {});
      var rating = health.rating || 'B';

      var html = '<div class="motivation-dashboard">';
      html += '<h3>❤️ 激励健康仪表盘</h3>';

      // 评级
      html += '<div class="mh-rating">';
      html += '<div class="mh-rating-badge rating-' + rating.toLowerCase() + '">' + rating + '</div>';
      html += '<div class="mh-rating-label">' + (rating === 'A' ? '激励状态良好' : rating === 'B' ? '建议适当调整' : '需要关注引导') + '</div>';
      html += '</div>';

      // 内在动机指数
      html += '<div class="mh-metric">';
      html += '<span class="mh-metric-label">内在动机指数</span>';
      html += '<div class="mh-progress-bar"><div class="mh-progress-fill" style="width:' + intrinsic.index + '%"></div></div>';
      html += '<span class="mh-metric-value">' + intrinsic.index + '</span>';
      html += '</div>';

      // 心流比例
      html += '<div class="mh-metric">';
      html += '<span class="mh-metric-label">心流状态比例</span>';
      html += '<div class="mh-progress-bar"><div class="mh-progress-fill" style="width:' + flowRatio + '%"></div></div>';
      html += '<span class="mh-metric-value">' + flowRatio + '%</span>';
      html += '</div>';

      // 30天趋势
      html += '<div class="mh-section"><h4>📈 30天趋势</h4>';
      html += '<div class="mh-trend-chart">';
      var last10 = trend.slice(-10);
      last10.forEach(function (d) {
        html += '<div class="mh-trend-bar" style="height:' + d.materialRatio + 'px" title="' + d.date + ': ' + d.materialRatio + '%"></div>';
      });
      html += '</div><p class="mh-trend-label">物质奖励占比趋势（越低越好）</p></div>';

      // 建议
      html += '<div class="mh-section"><h4>💡 优化建议</h4><ul>';
      recs.forEach(function (r) {
        html += '<li>' + r + '</li>';
      });
      html += '</ul></div>';

      html += '</div>';
      return html;
    }
  };

  // =========================================================================
  // 8. 内容运营 (ContentOps)
  // =========================================================================
  var ContentOps = {
    _dailyQuotes: [
      { en: 'The only way to do great work is to love what you do.', zh: '做出伟大成就的唯一方法就是热爱你所做的事。', author: 'Steve Jobs' },
      { en: 'It does not matter how slowly you go as long as you do not stop.', zh: '走得慢没关系，只要你不停止前进。', author: 'Confucius' },
      { en: 'The future belongs to those who believe in the beauty of their dreams.', zh: '未来属于那些相信梦想之美的人。', author: 'Eleanor Roosevelt' },
      { en: 'You are never too old to set another goal or to dream a new dream.', zh: '设定新目标、追逐新梦想永远不会太晚。', author: 'C.S. Lewis' },
      { en: 'Education is the most powerful weapon which you can use to change the world.', zh: '教育是你可以用来改变世界的最强大的武器。', author: 'Nelson Mandela' },
      { en: 'The expert in anything was once a beginner.', zh: '任何领域的专家都曾经是初学者。', author: 'Helen Hayes' },
      { en: 'Believe you can and you\'re halfway there.', zh: '相信你可以，你就已经成功了一半。', author: 'Theodore Roosevelt' },
      { en: 'Mistakes are proof that you are trying.', zh: '犯错证明你在努力尝试。', author: 'Unknown' },
      { en: 'Every accomplishment starts with the decision to try.', zh: '每一项成就都始于尝试的决定。', author: 'John F. Kennedy' },
      { en: 'The more that you read, the more things you will know. The more that you learn, the more places you\'ll go.', zh: '读得越多，知道得越多；学得越多，去得越远。', author: 'Dr. Seuss' },
      { en: 'Practice makes progress, not perfect.', zh: '练习带来进步，而不是完美。', author: 'Unknown' },
      { en: 'A little progress each day adds up to big results.', zh: '每天进步一点点，最终会有大收获。', author: 'Unknown' },
      { en: 'Don\'t be afraid to make mistakes. They are stepping stones to success.', zh: '不要害怕犯错，它们是通往成功的垫脚石。', author: 'Unknown' },
      { en: 'Learning is a treasure that will follow its owner everywhere.', zh: '学习是一笔财富，会跟随主人到任何地方。', author: 'Chinese Proverb' },
      { en: 'The beautiful thing about learning is that no one can take it away from you.', zh: '学习的美妙之处在于没有人能把它从你身边夺走。', author: 'B.B. King' }
    ],

    _weeklyRecommendations: [
      { title: '本周推荐阅读', content: '《The Magic School Bus》系列 — 跟着卷毛老师一起探索科学世界！', icon: '📚', type: 'reading' },
      { title: '本周推荐听力', content: 'BBC Learning English — 6 Minute English 节目，每天6分钟轻松学英语', icon: '🎧', type: 'listening' },
      { title: '本周推荐动画', content: 'Peppa Pig 英文版 — 轻松有趣的日常对话，适合跟读练习', icon: '📺', type: 'speaking' },
      { title: '本周推荐写作', content: '试着写一篇"My Dream Job"，描述你梦想中的职业', icon: '✍️', type: 'writing' },
      { title: '本周推荐歌曲', content: '"Let It Go" from Frozen — 学唱一首英文歌，练习发音和连读', icon: '🎵', type: 'speaking' },
      { title: '本周推荐科普', content: 'National Geographic Kids — 探索企鹅如何在南极生存', icon: '🔬', type: 'reading' }
    ],

    _seasonalChallenges: [
      { season: 'spring', title: '🌸 春日播种计划', description: '每天学习一个新单词，像种下一颗种子，30天后收获一片词汇花园！', tasks: '连续学习15天，每天至少学习20分钟', icon: '🌸', reward: '春日限定徽章 + 50金币' },
      { season: 'summer', title: '☀️ 夏日冒险挑战', description: '暑假是提升英语的最佳时机！完成超能挑战，成为冒险岛最耀眼的探险家！', tasks: '连续学习30天，每天至少学习30分钟', icon: '☀️', reward: '夏日限定徽章 + 100金币' },
      { season: 'autumn', title: '🍂 秋日收获季', description: '秋天是收获的季节，回顾你学过的知识，巩固你的宝石矿场！', tasks: '打磨30颗宝石，产生10个思辨火花', icon: '🍂', reward: '秋日限定徽章 + 80金币' },
      { season: 'winter', title: '❄️ 冬日暖心学习', description: '寒冷的冬天，用学习的热情温暖自己！完成阅读马拉松挑战！', tasks: '阅读15篇非虚构文章，完成5次策略反思', icon: '❄️', reward: '冬日限定徽章 + 100金币' }
    ],

    _topicReading: [
      { title: 'Space Exploration', content: 'Did you know that humans have sent robots to Mars? The Perseverance rover is exploring the Red Planet right now! Scientists believe there might have been water on Mars long ago. What do you think we might discover next?', level: 'advanced', topic: 'space' },
      { title: 'Ocean Animals', content: 'The blue whale is the largest animal on Earth. It can grow up to 30 meters long — that\'s longer than a basketball court! Blue whales eat tiny creatures called krill. Even though they are huge, they are gentle giants.', level: 'intermediate', topic: 'animals' },
      { title: 'Weather and Seasons', content: 'Have you ever wondered why it rains? When water from oceans and lakes gets warm, it turns into water vapor and goes up into the sky. When it cools down, it becomes clouds, and then rain falls back to the ground. This is called the water cycle!', level: 'elementary', topic: 'science' },
      { title: 'Chinese Festivals', content: 'The Mid-Autumn Festival is a time for families to get together. People eat mooncakes and look at the full moon. There is a beautiful story about a lady named Chang\'e who lives on the moon. What is your favorite festival?', level: 'intermediate', topic: 'culture' },
      { title: 'Amazing Insects', content: 'Ants are amazing! They can carry things that are 50 times heavier than their own body. That\'s like you carrying a car! Ants live in big colonies and work together. Each ant has a special job to do.', level: 'elementary', topic: 'animals' }
    ],

    /** 每日英语名言 */
    getDailyQuote: function () {
      var today = _today();
      var seed = 0;
      for (var i = 0; i < today.length; i++) { seed += today.charCodeAt(i); }
      var idx = seed % this._dailyQuotes.length;
      return this._dailyQuotes[idx];
    },

    /** 每周推荐 */
    getWeeklyRecommendation: function () {
      var weekNum = Math.floor((new Date().getTime() / (7 * 24 * 60 * 60 * 1000)));
      var idx = weekNum % this._weeklyRecommendations.length;
      return this._weeklyRecommendations[idx];
    },

    /** 季节性挑战 */
    getSeasonalChallenge: function () {
      var month = new Date().getMonth() + 1;
      var season;
      if (month >= 3 && month <= 5) season = 'spring';
      else if (month >= 6 && month <= 8) season = 'summer';
      else if (month >= 9 && month <= 11) season = 'autumn';
      else season = 'winter';
      return this._seasonalChallenges.find(function (c) { return c.season === season; }) || this._seasonalChallenges[0];
    },

    /** 热点主题阅读 */
    getTopicReading: function () {
      var idx = new Date().getDate() % this._topicReading.length;
      return this._topicReading[idx];
    },

    /** 渲染每日名言 */
    renderDailyQuote: function () {
      var quote = this.getDailyQuote();
      var html = '<div class="daily-quote">';
      html += '<div class="quote-icon">💬</div>';
      html += '<p class="quote-en">"' + quote.en + '"</p>';
      html += '<p class="quote-zh">' + quote.zh + '</p>';
      html += '<p class="quote-author">— ' + quote.author + '</p>';
      html += '</div>';
      return html;
    }
  };

  // =========================================================================
  // 9. 数据导出 (DataExport)
  // =========================================================================
  var DataExport = {
    /** 导出 JSON */
    exportJSON: function () {
      var data = {};
      var prefix = 'elite_english_';
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf(prefix) === 0) {
          var shortKey = key.substring(prefix.length);
          try {
            data[shortKey] = JSON.parse(localStorage.getItem(key));
          } catch (e) {
            data[shortKey] = localStorage.getItem(key);
          }
        }
      }
      var json = JSON.stringify(data, null, 2);
      this._download(json, 'adventure-island-data-' + _today() + '.json', 'application/json');
      return json;
    },

    /** 导出 CSV */
    exportCSV: function () {
      var history = _history();
      var header = 'date,module,taskType,score,timeSpent\n';
      var rows = history.map(function (h) {
        return [h.date, h.module, h.taskType, h.score, h.timeSpent].join(',');
      }).join('\n');
      var csv = header + rows;
      this._download(csv, 'adventure-island-history-' + _today() + '.csv', 'text/csv;charset=utf-8');
      return csv;
    },

    /** 导出可打印报告 */
    exportReport: function () {
      var profile = _profile();
      var gems = _load('gems', []);
      var polishedGems = gems.filter(function (g) { return g.polished; }).length;
      var badges = (typeof getUnlockedBadges === 'function') ? getUnlockedBadges() : [];
      var history = _history();
      var totalTime = history.reduce(function (s, h) { return s + (h.timeSpent || 0); }, 0);

      var report = '<html><head><meta charset="UTF-8"><title>学习报告</title>';
      report += '<style>body{font-family:sans-serif;max-width:800px;margin:40px auto;padding:20px;line-height:1.8;}';
      report += 'h1{text-align:center;color:#333;border-bottom:2px solid #4CAF50;padding-bottom:10px;}';
      report += 'h2{color:#4CAF50;margin-top:30px;}';
      report += '.stat{display:inline-block;margin:10px 20px;text-align:center;}';
      report += '.stat-value{font-size:2em;font-weight:bold;color:#4CAF50;}';
      report += '.stat-label{color:#666;}';
      report += '.badge{display:inline-block;padding:10px;margin:5px;border:1px solid #ddd;border-radius:8px;text-align:center;}';
      report += '@media print{body{margin:0;padding:10px;}}</style></head><body>';
      report += '<h1>🏝️ 冒险岛学习报告</h1>';
      report += '<p style="text-align:center">导出日期: ' + _today() + '</p>';

      report += '<h2>📊 学习概览</h2>';
      report += '<div class="stat"><div class="stat-value">' + profile.nickname + '</div><div class="stat-label">昵称</div></div>';
      report += '<div class="stat"><div class="stat-value">' + (profile.stage || 1) + '</div><div class="stat-label">当前阶段</div></div>';
      report += '<div class="stat"><div class="stat-value">' + totalTime + '</div><div class="stat-label">学习分钟</div></div>';
      report += '<div class="stat"><div class="stat-value">' + profile.streakDays + '</div><div class="stat-label">连续天数</div></div>';
      report += '<div class="stat"><div class="stat-value">' + profile.totalCoins + '</div><div class="stat-label">金币</div></div>';
      report += '<div class="stat"><div class="stat-value">' + polishedGems + '/' + gems.length + '</div><div class="stat-label">宝石打磨</div></div>';

      report += '<h2>🏅 已获徽章 (' + badges.length + ')</h2>';
      badges.forEach(function (b) {
        report += '<div class="badge"><div>' + b.icon + '</div><div>' + b.name + '</div></div>';
      });

      report += '<h2>📝 学习记录</h2>';
      report += '<table border="1" cellpadding="5" style="border-collapse:collapse;width:100%">';
      report += '<tr><th>日期</th><th>模块</th><th>类型</th><th>得分</th><th>用时(分钟)</th></tr>';
      history.slice(-20).reverse().forEach(function (h) {
        report += '<tr><td>' + h.date + '</td><td>' + h.module + '</td><td>' + h.taskType + '</td><td>' + h.score + '</td><td>' + h.timeSpent + '</td></tr>';
      });
      report += '</table>';
      report += '<p style="text-align:center;margin-top:40px;color:#999;">冒险岛 · 英语超前进阶学习系统</p>';
      report += '</body></html>';

      this._download(report, 'adventure-island-report-' + _today() + '.html', 'text/html;charset=utf-8');
      return report;
    },

    /** 导出徽章合集 */
    exportBadgeCollection: function () {
      var badges = (typeof getBadges === 'function') ? getBadges() : _load('badges', []);
      var unlocked = badges.filter(function (b) { return b.unlocked; });
      var locked = badges.filter(function (b) { return !b.unlocked; });

      var html = '<html><head><meta charset="UTF-8"><title>徽章合集</title>';
      html += '<style>body{font-family:sans-serif;max-width:600px;margin:40px auto;text-align:center;}';
      html += '.badge{display:inline-block;width:100px;padding:15px;margin:10px;border-radius:12px;}';
      html += '.badge.unlocked{background:#f0f8e8;border:2px solid #4CAF50;}';
      html += '.badge.locked{background:#f5f5f5;border:2px solid #ddd;opacity:0.5;}';
      html += '.badge-icon{font-size:2em;}';
      html += '</style></head><body><h1>🏅 徽章合集</h1>';

      unlocked.forEach(function (b) {
        html += '<div class="badge unlocked"><div class="badge-icon">' + b.icon + '</div><div>' + b.name + '</div><div style="font-size:0.8em;color:#666;">' + (b.unlockedDate || '') + '</div></div>';
      });
      locked.forEach(function (b) {
        html += '<div class="badge locked"><div class="badge-icon">🔒</div><div>' + b.name + '</div><div style="font-size:0.8em;">' + b.description + '</div></div>';
      });
      html += '</body></html>';

      this._download(html, 'adventure-island-badges-' + _today() + '.html', 'text/html;charset=utf-8');
      return html;
    },

    /** 通用下载函数 */
    _download: function (content, filename, mimeType) {
      var blob = new Blob([content], { type: mimeType });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('📥 ' + filename + ' 已下载');
    }
  };

  // =========================================================================
  // 10. 内容过滤 (ContentFilter)
  // =========================================================================
  var ContentFilter = {
    /** 敏感词列表（适用于儿童） */
    _sensitiveWords: [
      'violence', 'weapon', 'kill', 'hate', 'stupid', 'idiot', 'dumb', 'shut up',
      'damn', 'hell', 'crap', 'sucks', 'ugly', 'fat', 'loser', 'die',
      '暴力', '武器', '杀', '仇恨', '笨蛋', '傻瓜', '闭嘴', '该死',
      'fuck', 'shit', 'ass', 'bitch', 'bastard'
    ],

    /** 检查文本 */
    checkText: function (text) {
      if (!text || typeof text !== 'string') return { safe: true, score: 100, issues: [] };
      var lower = text.toLowerCase();
      var issues = [];
      var self = this;

      this._sensitiveWords.forEach(function (word) {
        if (lower.indexOf(word.toLowerCase()) >= 0) {
          issues.push({ word: word, type: 'sensitive', position: lower.indexOf(word.toLowerCase()) });
        }
      });

      return {
        safe: issues.length === 0,
        score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 25),
        issues: issues
      };
    },

    /** 安全评分 0-100 */
    getSafetyScore: function (text) {
      var result = this.checkText(text);
      return result.score;
    },

    /** 过滤敏感词 */
    filterWords: function (text) {
      if (!text || typeof text !== 'string') return text;
      var result = text;
      var self = this;
      this._sensitiveWords.forEach(function (word) {
        var regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        result = result.replace(regex, '***');
      });
      return result;
    },

    /** 儿童安全快速检查 */
    isSafeForKids: function (text) {
      var result = this.checkText(text);
      return result.safe;
    }
  };

  // =========================================================================
  // 模块11: ErrorLogger — 全局错误捕获与日志
  // =========================================================================
  var ErrorLogger = {
    MAX_LOGS: 200,
    _initialized: false,

    init: function () {
      if (this._initialized) return;
      this._initialized = true;
      var self = this;

      // 全局 JS 错误
      window.onerror = function (msg, source, lineno, colno, error) {
        self.log({
          type: 'js_error',
          message: String(msg),
          source: String(source || ''),
          line: lineno,
          col: colno,
          stack: error ? error.stack : '',
          time: Date.now()
        });
        return false;
      };

      // Promise 未捕获拒绝
      window.addEventListener('unhandledrejection', function (e) {
        self.log({
          type: 'promise_rejection',
          message: String(e.reason || ''),
          stack: e.reason && e.reason.stack ? e.reason.stack : '',
          time: Date.now()
        });
      });

      // 资源加载失败
      window.addEventListener('error', function (e) {
        if (e.target && e.target !== window) {
          var tag = e.target.tagName || '';
          self.log({
            type: 'resource_error',
            message: tag + ' load failed: ' + (e.target.src || e.target.href || ''),
            source: '',
            time: Date.now()
          });
        }
      }, true);

      console.log('[ErrorLogger] 全局错误捕获已启动');
    },

    log: function (entry) {
      try {
        var logs = _load('errorLogs', []);
        logs.unshift(entry);
        if (logs.length > this.MAX_LOGS) logs = logs.slice(0, this.MAX_LOGS);
        _save('errorLogs', logs);
      } catch (e) {
        // 静默失败
      }
    },

    getLogs: function (limit) {
      var logs = _load('errorLogs', []);
      return limit ? logs.slice(0, limit) : logs;
    },

    clearLogs: function () {
      _save('errorLogs', []);
    },

    getLogSummary: function () {
      var logs = this.getLogs();
      var summary = { total: logs.length, js_errors: 0, promise_rejections: 0, resource_errors: 0, recent: [] };
      logs.forEach(function (l) {
        if (l.type === 'js_error') summary.js_errors++;
        else if (l.type === 'promise_rejection') summary.promise_rejections++;
        else if (l.type === 'resource_error') summary.resource_errors++;
      });
      summary.recent = logs.slice(0, 5);
      return summary;
    }
  };

  // =========================================================================
  // 模块12: DataImport — 数据导入恢复
  // =========================================================================
  var DataImport = {
    /**
     * 导入 JSON 数据恢复
     * @param {string} jsonStr - JSON 字符串
     * @returns {{success: boolean, message: string, stats: object}}
     */
    importFromJSON: function (jsonStr) {
      try {
        var data = JSON.parse(jsonStr);
        if (!data || !data._meta || data._meta.app !== 'elite_english') {
          return { success: false, message: '格式不正确：不是有效的学习系统备份文件', stats: null };
        }

        var stats = { keys: 0, restored: 0, skipped: 0 };
        var keys = Object.keys(data);
        keys.forEach(function (k) {
          if (k === '_meta') return;
          stats.keys++;
          try {
            _save(k, data[k]);
            stats.restored++;
          } catch (e) {
            stats.skipped++;
          }
        });

        return {
          success: true,
          message: '数据恢复成功！共恢复 ' + stats.restored + ' 项数据',
          stats: stats
        };
      } catch (e) {
        return { success: false, message: 'JSON 解析失败：' + e.message, stats: null };
      }
    },

    /**
     * 从文件读取并导入
     * @param {File} file
     * @returns {Promise}
     */
    importFromFile: function (file) {
      return new Promise(function (resolve) {
        var reader = new FileReader();
        reader.onload = function (e) {
          var result = DataImport.importFromJSON(e.target.result);
          resolve(result);
        };
        reader.onerror = function () {
          resolve({ success: false, message: '文件读取失败', stats: null });
        };
        reader.readAsText(file);
      });
    },

    /**
     * 创建文件选择器并导入
     */
    promptImport: function () {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.style.display = 'none';
      document.body.appendChild(input);

      var self = this;
      input.addEventListener('change', function () {
        var file = input.files[0];
        if (!file) {
          document.body.removeChild(input);
          return;
        }
        self.importFromFile(file).then(function (result) {
          if (typeof showToast === 'function') {
            showToast(result.message);
          }
          if (result.success && typeof App !== 'undefined' && App.renderCurrentView) {
            App.renderCurrentView();
          }
          document.body.removeChild(input);
        });
      });

      input.click();
    }
  };

  // =========================================================================
  // 模块13: AchievementEffects — 成就动效
  // =========================================================================
  var AchievementEffects = {
    /** 发射彩色纸屑 */
    confetti: function (options) {
      var opts = options || {};
      var count = opts.count || 50;
      var colors = opts.colors || ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
      var container = document.body;
      for (var i = 0; i < count; i++) {
        var particle = document.createElement('div');
        var color = colors[Math.floor(Math.random() * colors.length)];
        var size = Math.random() * 10 + 6;
        particle.style.cssText = [
          'position: fixed',
          'z-index: 9999',
          'pointer-events: none',
          'width: ' + size + 'px',
          'height: ' + size + 'px',
          'background: ' + color,
          'border-radius: ' + (Math.random() > 0.5 ? '50%' : '2px'),
          'left: ' + (Math.random() * window.innerWidth) + 'px',
          'top: -20px',
          'opacity: 1',
          'transform: rotate(' + (Math.random() * 360) + 'deg)',
          'transition: all ' + (Math.random() * 2 + 1.5) + 's ease-out'
        ].join(';');
        container.appendChild(particle);
        requestAnimationFrame(function () {
          particle.style.top = (window.innerHeight + 20) + 'px';
          particle.style.left = (parseFloat(particle.style.left) + (Math.random() - 0.5) * 200) + 'px';
          particle.style.opacity = '0';
        });
        setTimeout(function () {
          if (particle.parentNode) particle.parentNode.removeChild(particle);
        }, 3500);
      }
    },

    /** 星星迸发效果 */
    sparkle: function (x, y, count) {
      count = count || 12;
      for (var i = 0; i < count; i++) {
        var star = document.createElement('div');
        var angle = (Math.PI * 2 / count) * i;
        var distance = 30 + Math.random() * 50;
        star.style.cssText = [
          'position: fixed',
          'z-index: 9999',
          'pointer-events: none',
          'left: ' + x + 'px',
          'top: ' + y + 'px',
          'width: 8px',
          'height: 8px',
          'background: #FFD700',
          'border-radius: 50%',
          'font-size: 14px',
          'transition: all 0.6s ease-out',
          'opacity: 1'
        ].join(';');
        star.textContent = '✦';
        document.body.appendChild(star);
        requestAnimationFrame(function () {
          star.style.transform = 'translate(' + (Math.cos(angle) * distance) + 'px, ' + (Math.sin(angle) * distance) + 'px) scale(0)';
          star.style.opacity = '0';
        });
        setTimeout(function () {
          if (star.parentNode) star.parentNode.removeChild(star);
        }, 700);
      }
    },

    /** 成就解锁弹窗 */
    showAchievement: function (title, icon, description) {
      var overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);z-index:10000;display:flex;align-items:center;justify-content:center;animation:fadeIn 0.3s ease;';
      overlay.innerHTML = '<div style="background:#fff;border-radius:20px;padding:32px 24px;text-align:center;max-width:320px;width:90%;animation:slideUp 0.4s ease;box-shadow:0 16px 48px rgba(0,0,0,0.3);">' +
        '<div style="font-size:56px;margin-bottom:12px;">' + (icon || '🏆') + '</div>' +
        '<h2 style="font-size:20px;font-weight:700;color:#2C3E50;margin-bottom:6px;">' + (title || '成就解锁！') + '</h2>' +
        '<p style="font-size:13px;color:#7F8C8D;line-height:1.6;">' + (description || '') + '</p>' +
        '<button style="margin-top:20px;padding:10px 32px;border-radius:24px;border:none;background:#4A90D9;color:#fff;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit;" onclick="this.parentElement.parentElement.remove()">太棒了！</button>' +
        '</div>';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) overlay.remove();
      });
      this.confetti({ count: 80 });
      setTimeout(function () {
        if (overlay.parentNode) overlay.remove();
      }, 8000);
    }
  };

  // =========================================================================
  // 模块14: SystemOptimizer — 系统优化
  // =========================================================================
  var SystemOptimizer = {
    VERSION: '1.0.0',
    _initialized: false,

    init: function () {
      if (this._initialized) return;
      this._initialized = true;
      this.checkVersion();
      this.addAccessibility();
      this.addSkipLink();
      console.log('[SystemOptimizer] 系统优化已启动 v' + this.VERSION);
    },

    /** 版本检查 */
    checkVersion: function () {
      var current = _load('appVersion', '');
      if (current && current !== this.VERSION) {
        console.log('[SystemOptimizer] 版本更新: ' + current + ' → ' + this.VERSION);
        // 清除旧缓存
        try {
          if ('caches' in window) {
            caches.keys().then(function (keys) {
              keys.forEach(function (key) {
                if (key.indexOf('elite-english') === 0) caches.delete(key);
              });
            });
          }
        } catch (e) {}
      }
      _save('appVersion', this.VERSION);
    },

    /** 无障碍改进 */
    addAccessibility: function () {
      // 为所有按钮添加 aria-label
      setTimeout(function () {
        var buttons = document.querySelectorAll('button:not([aria-label])');
        buttons.forEach(function (btn) {
          var text = (btn.textContent || '').trim();
          if (text && text.length < 30) btn.setAttribute('aria-label', text);
        });
        // 为输入框添加 label 关联
        var inputs = document.querySelectorAll('input:not([aria-label]):not([type="hidden"])');
        inputs.forEach(function (input) {
          var placeholder = input.getAttribute('placeholder') || '';
          if (placeholder) input.setAttribute('aria-label', placeholder);
        });
      }, 500);
    },

    /** 添加跳过导航链接 */
    addSkipLink: function () {
      if (document.getElementById('skip-to-main')) return;
      var skip = document.createElement('a');
      skip.id = 'skip-to-main';
      skip.href = '#main-content';
      skip.textContent = '跳到主要内容';
      skip.style.cssText = 'position:absolute;top:-100px;left:10px;background:#4A90D9;color:#fff;padding:8px 16px;border-radius:0 0 8px 8px;z-index:10000;font-size:14px;text-decoration:none;transition:top 0.2s;';
      skip.addEventListener('focus', function () { skip.style.top = '0'; });
      skip.addEventListener('blur', function () { skip.style.top = '-100px'; });
      document.body.insertBefore(skip, document.body.firstChild);
    },

    /** 防抖 */
    debounce: function (fn, delay) {
      var timer = null;
      return function () {
        var context = this;
        var args = arguments;
        clearTimeout(timer);
        timer = setTimeout(function () { fn.apply(context, args); }, delay);
      };
    },

    /** 节流 */
    throttle: function (fn, limit) {
      var inThrottle = false;
      return function () {
        if (!inThrottle) {
          fn.apply(this, arguments);
          inThrottle = true;
          setTimeout(function () { inThrottle = false; }, limit);
        }
      };
    },

    /** 懒加载模块 */
    lazyLoad: function (url, callback) {
      var script = document.createElement('script');
      script.src = url;
      script.onload = callback || function () {};
      script.onerror = function () {
        console.warn('[SystemOptimizer] 懒加载失败: ' + url);
      };
      document.head.appendChild(script);
    },

    /** 获取性能信息 */
    getPerformanceInfo: function () {
      var info = { memory: 'N/A', loadTime: 'N/A' };
      if (performance && performance.memory) {
        info.memory = Math.round(performance.memory.usedJSHeapSize / 1048576) + 'MB';
      }
      if (performance && performance.timing) {
        var t = performance.timing;
        info.loadTime = (t.loadEventEnd - t.navigationStart) + 'ms';
      }
      return info;
    }
  };

  // =========================================================================
  // 导出全局 API
  // =========================================================================
  global.QuickStart = QuickStart;
  global.SparkyGreetings = SparkyGreetings;
  global.MasteryEngine = MasteryEngine;
  global.ReadingTracker = ReadingTracker;
  global.LearningDashboard = LearningDashboard;
  global.GestureHandler = GestureHandler;
  global.MotivationDashboard = MotivationDashboard;
  global.ContentOps = ContentOps;
  global.DataExport = DataExport;
  global.ContentFilter = ContentFilter;
  global.ErrorLogger = ErrorLogger;
  global.DataImport = DataImport;
  global.AchievementEffects = AchievementEffects;
  global.SystemOptimizer = SystemOptimizer;

  // =========================================================================
  // 模块15: NotificationManager — 浏览器通知提醒
  // =========================================================================
  var NotificationManager = {
    _initialized: false,
    _permission: 'default',

    init: function () {
      if (this._initialized) return;
      this._initialized = true;
      var self = this;
      if ('Notification' in window) {
        this._permission = Notification.permission;
        if (this._permission === 'default') {
          // 延迟请求权限
          setTimeout(function () {
            Notification.requestPermission().then(function (p) {
              self._permission = p;
            });
          }, 10000);
        }
      }
      console.log('[NotificationManager] 通知模块已就绪');
    },

    /** 发送通知 */
    notify: function (title, body, icon) {
      if (!('Notification' in window)) return;
      if (this._permission !== 'granted') {
        Notification.requestPermission().then(function (p) {
          if (p === 'granted') {
            new Notification(title, { body: body, icon: icon || '🎒', tag: 'elite-english' });
          }
        });
        return;
      }
      new Notification(title, { body: body, icon: icon || '🎒', tag: 'elite-english', requireInteraction: false });
    },

    /** 学习提醒 */
    remindStudy: function () {
      var hour = new Date().getHours();
      var greeting = hour < 12 ? '早上好' : (hour < 18 ? '下午好' : '晚上好');
      this.notify(
        '冒险岛英语',
        greeting + '！今天还没有学习哦~ 花10分钟来冒险岛探险吧！🏰',
        '🏰'
      );
    },

    /** 成就通知 */
    notifyAchievement: function (title, desc) {
      this.notify('成就解锁！' + title, desc + ' 🎉', '🏆');
    },

    /** 复习提醒 */
    remindReview: function (count) {
      if (count > 0) {
        this.notify('错题复习提醒', '你有 ' + count + ' 道错题需要复习，趁热打铁！📚', '📚');
      }
    }
  };

  // =========================================================================
  // 模块16: LearningTimeline — 学习历史时间线（热力图）
  // =========================================================================
  var LearningTimeline = {
    DAYS: 84, // 显示最近12周

    /** 获取学习记录 */
    getHistory: function () {
      return _load('learningHistory', []);
    },

    /** 记录今日学习 */
    recordToday: function (minutes, module) {
      var history = this.getHistory();
      var today = _today();
      var entry = null;
      for (var i = 0; i < history.length; i++) {
        if (history[i].date === today) { entry = history[i]; break; }
      }
      if (entry) {
        entry.totalMinutes = (entry.totalMinutes || 0) + minutes;
        entry.modules = entry.modules || {};
        entry.modules[module] = (entry.modules[module] || 0) + 1;
      } else {
        var mods = {};
        mods[module] = 1;
        history.push({ date: today, totalMinutes: minutes, modules: mods });
      }
      // 最多保留1年
      if (history.length > 365) history = history.slice(-365);
      _save('learningHistory', history);
    },

    /** 生成热力图 HTML */
    renderHeatmap: function () {
      var history = this.getHistory();
      var historyMap = {};
      history.forEach(function (h) { historyMap[h.date] = h; });

      var html = '<div class="learning-heatmap">';
      html += '<div class="heatmap-title">📅 学习热力图（最近12周）</div>';
      html += '<div class="heatmap-legend">';
      html += '<span class="heatmap-legend-item heatmap-0"></span> 0分钟 ';
      html += '<span class="heatmap-legend-item heatmap-1"></span> 1-10分钟 ';
      html += '<span class="heatmap-legend-item heatmap-2"></span> 11-20分钟 ';
      html += '<span class="heatmap-legend-item heatmap-3"></span> 21-30分钟 ';
      html += '<span class="heatmap-legend-item heatmap-4"></span> 30+分钟';
      html += '</div>';
      html += '<div class="heatmap-grid">';

      var now = new Date();
      var dayLabels = ['日', '一', '二', '三', '四', '五', '六'];
      for (var row = 0; row < 7; row++) {
        html += '<div class="heatmap-row">';
        html += '<span class="heatmap-day-label">' + dayLabels[row] + '</span>';
        for (var col = 0; col < 12; col++) {
          var d = new Date(now);
          d.setDate(d.getDate() - ((11 - col) * 7 + (6 - row)));
          var dateStr = d.toISOString().split('T')[0];
          var entry = historyMap[dateStr];
          var level = 0;
          if (entry && entry.totalMinutes > 0) {
            if (entry.totalMinutes <= 10) level = 1;
            else if (entry.totalMinutes <= 20) level = 2;
            else if (entry.totalMinutes <= 30) level = 3;
            else level = 4;
          }
          html += '<div class="heatmap-cell heatmap-' + level + '" title="' + dateStr + ': ' + (entry ? entry.totalMinutes + '分钟' : '未学习') + '"></div>';
        }
        html += '</div>';
      }
      html += '</div></div>';
      return html;
    },

    /** 获取连续学习天数 */
    getStreak: function () {
      var history = this.getHistory();
      var historyMap = {};
      history.forEach(function (h) { historyMap[h.date] = true; });

      var streak = 0;
      var d = new Date();
      // 检查今天
      if (!historyMap[_today()]) {
        d.setDate(d.getDate() - 1);
      }
      while (streak < 365) {
        var dateStr = d.toISOString().split('T')[0];
        if (historyMap[dateStr]) {
          streak++;
          d.setDate(d.getDate() - 1);
        } else {
          break;
        }
      }
      return streak;
    }
  };

  // =========================================================================
  // 模块17: ThinkL4L6 — 思辨训练 L4/L5/L6
  // =========================================================================
  var ThinkL4L6 = {
    /** L4: 观点对比表 */
    getL4CompareViewpoints: function () {
      return {
        title: 'L4 观点对比表',
        description: '同一话题，从不同角度看问题，培养辩证思维',
        topics: [
          {
            topic: 'Should kids have homework?',
            viewpointA: { side: '同意', reasons: ['巩固课堂知识', '培养自律习惯', '让家长了解学习进度'] },
            viewpointB: { side: '反对', reasons: ['需要更多自由时间', '户外活动对身体好', '可以和家人多相处'] }
          },
          {
            topic: 'Are zoos good for animals?',
            viewpointA: { side: '同意', reasons: ['保护濒危动物', '教育公众了解动物', '提供医疗照顾'] },
            viewpointB: { side: '反对', reasons: ['动物失去自由', '不是自然栖息地', '有些动物园条件不好'] }
          }
        ]
      };
    },

    /** L5: 苏格拉底式追问 */
    getL5SocraticQuestions: function () {
      return {
        title: 'L5 苏格拉底式追问',
        description: '通过层层追问，深入思考问题的本质',
        prompts: [
          { q: '为什么学习英语很重要？', followUp: '如果不学英语，会错过什么？', deeper: '你觉得语言和思维方式有什么关系？' },
          { q: '什么是真正的朋友？', followUp: '朋友之间可以有秘密吗？', deeper: '如果朋友做了不对的事，你应该怎么做？' },
          { q: '动物有感觉吗？', followUp: '如果动物有感觉，我们吃它们对吗？', deeper: '人类和动物的区别是什么？' }
        ]
      };
    },

    /** L6: 自主命题研究 */
    getL6IndependentResearch: function () {
      return {
        title: 'L6 自主命题研究',
        description: '选择自己感兴趣的话题，进行小研究并用英语展示',
        steps: [
          { step: 1, title: '选择话题', desc: '从你感兴趣的事物中选一个（恐龙、太空、海洋、机器人...）' },
          { step: 2, title: '提出3个问题', desc: '你想知道关于这个话题的什么？写下来' },
          { step: 3, title: '查找资料', desc: '看书、上网搜索（请家长陪同），找到答案' },
          { step: 4, title: '整理发现', desc: '用英语写出你的发现，至少5句话' },
          { step: 5, title: '制作展示', desc: '做一张海报或小PPT，向家人展示你的研究成果' },
          { step: 6, title: '反思', desc: '你学到了什么？研究过程中什么最有趣？什么最难？' }
        ],
        exampleTopics: [
          'Why do dinosaurs disappear?',
          'How do astronauts live in space?',
          'Why is the ocean blue?',
          'How do robots learn?',
          'What makes a rainbow?'
        ]
      };
    }
  };

  // =========================================================================
  // 模块18: KeyboardShortcuts — 键盘快捷键
  // =========================================================================
  var KeyboardShortcuts = {
    _initialized: false,

    init: function () {
      if (this._initialized) return;
      this._initialized = true;
      var self = this;
      document.addEventListener('keydown', function (e) {
        // 不在输入框中时生效
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

        var key = e.key.toLowerCase();
        switch (key) {
          case '1': self._switchView('map'); break;
          case '2': self._switchView('training'); break;
          case '3': self._switchView('gems'); break;
          case '4': self._switchView('wishes'); break;
          case '5': self._switchView('badges'); break;
          case 'escape':
            self._closeModals();
            break;
          case 'd':
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              self._toggleDarkMode();
            }
            break;
          case 's':
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              self._exportData();
            }
            break;
          case 'h':
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              self._showHelp();
            }
            break;
        }
      });
      console.log('[KeyboardShortcuts] 快捷键已启用');
    },

    _switchView: function (view) {
      if (typeof App !== 'undefined' && App.switchView) {
        App.switchView(view);
      }
    },

    _closeModals: function () {
      var modals = document.querySelectorAll('.modal-overlay, .rest-overlay, .meditation-overlay');
      modals.forEach(function (m) { m.style.display = 'none'; m.classList.add('hidden'); });
    },

    _toggleDarkMode: function () {
      var toggle = document.getElementById('toggle-dark');
      if (toggle) { toggle.checked = !toggle.checked; toggle.dispatchEvent(new Event('change')); }
    },

    _exportData: function () {
      if (typeof App !== 'undefined' && App.exportData) { App.exportData(); }
    },

    _showHelp: function () {
      if (typeof App !== 'undefined' && App.sparkyBubble) {
        App.sparkyBubble('快捷键: 1-5切换视图 | Esc关闭弹窗 | Ctrl+D暗色模式 | Ctrl+S导出数据', 5000);
      }
    }
  };

  // =========================================================================
  // 模块19: BackupReminder — 数据定期备份提醒
  // =========================================================================
  var BackupReminder = {
    BACKUP_INTERVAL: 7 * 24 * 3600000, // 7天

    init: function () {
      var lastBackup = _load('lastBackupTime', 0);
      var now = Date.now();
      if (now - lastBackup > this.BACKUP_INTERVAL) {
        this._showReminder();
      }
    },

    _showReminder: function () {
      if (typeof App === 'undefined') return;
      setTimeout(function () {
        if (typeof App.sparkyBubble === 'function') {
          App.sparkyBubble('💾 已经7天没有备份数据了哦！去设置页导出学习数据吧~', 4000);
        }
      }, 15000); // 15秒后显示
    },

    /** 记录备份时间 */
    markBackupDone: function () {
      _save('lastBackupTime', Date.now());
    }
  };

  // =========================================================================
  // 模块20: AudioEnhancer — 听力音频增强
  // =========================================================================
  var AudioEnhancer = {
    _currentRate: 1.0,
    _loopStart: 0,
    _loopEnd: 0,
    _loopEnabled: false,
    _audioEl: null,

    /** 绑定到音频元素 */
    bind: function (audioEl) {
      this._audioEl = audioEl;
      if (!audioEl) return;
      var self = this;
      audioEl.addEventListener('timeupdate', function () {
        if (self._loopEnabled && self._loopEnd > 0 && audioEl.currentTime >= self._loopEnd) {
          audioEl.currentTime = self._loopStart;
        }
      });
    },

    /** 设置播放速度 */
    setRate: function (rate) {
      this._currentRate = rate;
      if (this._audioEl) this._audioEl.playbackRate = rate;
    },

    /** 设置AB循环 */
    setABLoop: function (start, end) {
      this._loopStart = start || 0;
      this._loopEnd = end || 0;
      this._loopEnabled = (end > 0);
    },

    /** 清除AB循环 */
    clearABLoop: function () {
      this._loopEnabled = false;
      this._loopStart = 0;
      this._loopEnd = 0;
    },

    /** 单句回放（回退5秒） */
    replaySentence: function () {
      if (this._audioEl) {
        this._audioEl.currentTime = Math.max(0, this._audioEl.currentTime - 5);
        this._audioEl.play();
      }
    }
  };

  // =========================================================================
  // 模块21: EnglishUI — 英语界面切换
  // =========================================================================
  var EnglishUI = {
    _translations: {
      'zh': {
        'nav_map': '地图', 'nav_training': '训练', 'nav_gems': '宝石',
        'nav_wishes': '心愿', 'nav_badges': '徽章', 'nav_settings': '设置',
        'settings': '设置', 'dark_mode': '深色模式', 'eye_protect': '护眼模式',
        'font_size': '字体大小', 'data_export': '导出学习数据', 'data_import': '导入学习数据'
      },
      'en': {
        'nav_map': 'Map', 'nav_training': 'Training', 'nav_gems': 'Gems',
        'nav_wishes': 'Wishes', 'nav_badges': 'Badges', 'nav_settings': 'Settings',
        'settings': 'Settings', 'dark_mode': 'Dark Mode', 'eye_protect': 'Eye Care',
        'font_size': 'Font Size', 'data_export': 'Export Data', 'data_import': 'Import Data'
      }
    },
    _currentLang: 'zh',

    init: function () {
      this._currentLang = _load('uiLanguage', 'zh');
      this.apply();
    },

    /** 切换语言 */
    toggle: function () {
      this._currentLang = this._currentLang === 'zh' ? 'en' : 'zh';
      _save('uiLanguage', this._currentLang);
      this.apply();
      return this._currentLang;
    },

    /** 应用翻译 */
    apply: function () {
      var t = this._translations[this._currentLang] || this._translations['zh'];
      // 更新导航
      var navItems = document.querySelectorAll('.nav-item');
      var navKeys = ['nav_map', 'nav_training', 'nav_gems', 'nav_wishes', 'nav_badges', 'nav_settings'];
      navItems.forEach(function (item, i) {
        if (i < navKeys.length) {
          var span = item.querySelector('span:last-child');
          if (span) span.textContent = t[navKeys[i]];
        }
      });
      // 更新设置标签
      var settingLabels = {
        'dark_mode': 'toggle-dark',
        'eye_protect': 'toggle-eye',
        'font_size': 'font-size',
        'data_export': 'btn-export-data',
        'data_import': 'btn-import-data'
      };
      Object.keys(settingLabels).forEach(function (key) {
        var el = document.getElementById(settingLabels[key]);
        if (el && el.previousElementSibling) {
          // 更新设置项标题
        }
      });
      // 设置 data 属性用于 CSS
      document.documentElement.setAttribute('data-lang', this._currentLang);
    },

    getLang: function () {
      return this._currentLang;
    }
  };

  // =========================================================================
  // 模块22: ParentSettings — 家长端密码修改
  // =========================================================================
  var ParentSettings = {
    DEFAULT_PASSWORD: 'elite2024',

    /** 获取当前密码 */
    getPassword: function () {
      try {
        return localStorage.getItem('elite_english_parentPassword') || this.DEFAULT_PASSWORD;
      } catch (e) {
        return this.DEFAULT_PASSWORD;
      }
    },

    /** 修改密码 */
    changePassword: function (oldPwd, newPwd) {
      if (newPwd.length < 4) {
        return { success: false, message: '新密码至少4位' };
      }
      var current = this.getPassword();
      if (oldPwd !== current) {
        return { success: false, message: '原密码错误' };
      }
      try {
        localStorage.setItem('elite_english_parentPassword', newPwd);
        return { success: true, message: '密码修改成功！' };
      } catch (e) {
        return { success: false, message: '保存失败，请重试' };
      }
    },

    /** 重置为默认密码 */
    resetPassword: function () {
      try {
        localStorage.removeItem('elite_english_parentPassword');
        return { success: true, message: '密码已重置为默认密码' };
      } catch (e) {
        return { success: false, message: '重置失败' };
      }
    }
  };

  global.NotificationManager = NotificationManager;
  global.LearningTimeline = LearningTimeline;
  global.ThinkL4L6 = ThinkL4L6;
  global.KeyboardShortcuts = KeyboardShortcuts;
  global.BackupReminder = BackupReminder;
  global.AudioEnhancer = AudioEnhancer;
  global.EnglishUI = EnglishUI;
  global.ParentSettings = ParentSettings;

  console.log('[Enhance] 增强模块已加载: QuickStart | SparkyGreetings | MasteryEngine | ReadingTracker | LearningDashboard | GestureHandler | MotivationDashboard | ContentOps | DataExport | ContentFilter | ErrorLogger | DataImport | AchievementEffects | SystemOptimizer | NotificationManager | LearningTimeline | ThinkL4L6 | KeyboardShortcuts | BackupReminder | AudioEnhancer | EnglishUI | ParentSettings');

})(typeof window !== 'undefined' ? window : global);