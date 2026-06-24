/**
 * ============================================================================
 * 冒险岛英语学习系统 — AKIZAÇÃO 成就系统深度化
 * 实现：多层成就体系、等级称号、里程碑、每日/每周/终身成就
 * ============================================================================
 */
(function (global) {
  'use strict';

  var _load = (typeof loadData === 'function') ? loadData : function (k, d) {
    try { var r = localStorage.getItem('elite_english_' + k); return r ? JSON.parse(r) : d; }
    catch (e) { return d; }
  };
  var _save = (typeof saveData === 'function') ? saveData : function (k, v) {
    try { localStorage.setItem('elite_english_' + k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  };

  var DeepAchievement = {
    /**
     * 成就定义表
     * 类型: daily(每日), streak(连续), milestone(里程碑), mastery(掌握), special(特殊)
     */
    ACHIEVEMENTS: [
      // 每日成就
      { id: 'daily_first', name: '清晨探险家', desc: '今天第一个完成学习', icon: '🌅', type: 'daily', category: 'start' },
      { id: 'daily_3modules', name: '全能训练', desc: '一天内完成3个以上模块训练', icon: '🎯', type: 'daily', category: 'diligent' },
      { id: 'daily_30min', name: '专注达人', desc: '单日学习超过30分钟', icon: '⏱️', type: 'daily', category: 'diligent' },

      // 连续成就
      { id: 'streak_3', name: '三天打鱼', desc: '连续学习3天', icon: '🐟', type: 'streak', category: 'streak', threshold: 3 },
      { id: 'streak_7', name: '一周坚持', desc: '连续学习7天', icon: '📅', type: 'streak', category: 'streak', threshold: 7 },
      { id: 'streak_14', name: '半月勇士', desc: '连续学习14天', icon: '🛡️', type: 'streak', category: 'streak', threshold: 14 },
      { id: 'streak_30', name: '月度冠军', desc: '连续学习30天', icon: '👑', type: 'streak', category: 'streak', threshold: 30 },
      { id: 'streak_60', name: '双月传奇', desc: '连续学习60天', icon: '🌟', type: 'streak', category: 'streak', threshold: 60 },
      { id: 'streak_100', name: '百日王者', desc: '连续学习100天', icon: '🏆', type: 'streak', category: 'streak', threshold: 100 },

      // 里程碑成就
      { id: 'milestone_100words', name: '词汇小达人', desc: '累计学习100个单词', icon: '📝', type: 'milestone', category: 'vocab', threshold: 100 },
      { id: 'milestone_500words', name: '词汇大师', desc: '累计学习500个单词', icon: '📚', type: 'milestone', category: 'vocab', threshold: 500 },
      { id: 'milestone_10hours', name: '十小时探险', desc: '累计学习10小时', icon: '⏰', type: 'milestone', category: 'time', threshold: 600 },
      { id: 'milestone_50hours', name: '五十小时修行', desc: '累计学习50小时', icon: '🏔️', type: 'milestone', category: 'time', threshold: 3000 },

      // 掌握成就
      { id: 'mastery_10wrong', name: '错误终结者', desc: '掌握10道错题', icon: '⚔️', type: 'mastery', category: 'wrong', threshold: 10 },
      { id: 'mastery_50wrong', name: '错题征服者', desc: '掌握50道错题', icon: '🔥', type: 'mastery', category: 'wrong', threshold: 50 },
      { id: 'mastery_allCorrect', name: '完美通关', desc: '一次训练中全部正确', icon: '💯', type: 'mastery', category: 'perfect' },

      // 特殊成就
      { id: 'special_night', name: '夜猫子学习', desc: '在晚上学习超过20分钟', icon: '🌙', type: 'special', category: 'fun' },
      { id: 'special_morning', name: '晨鸟先锋', desc: '在早上7点前开始学习', icon: '☀️', type: 'special', category: 'fun' },
      { id: 'special_weekend', name: '周末加油', desc: '周末坚持学习', icon: '🎉', type: 'special', category: 'fun' },
      { id: 'special_all_modules', name: '五位一体', desc: '完成全部5个模块的训练', icon: '⭐', type: 'special', category: 'master' },

      // 目标达成类成就
      {
        id: 'goal-master',
        name: '目标达成者',
        description: '完成本周学习目标',
        icon: '🎯',
        category: 'learning',
        maxProgress: 1,
        condition: function() {
          if (typeof LearningGoal !== 'undefined') {
            var goal = LearningGoal.getCurrentGoal();
            return goal && goal.progress >= goal.target ? 1 : 0;
          }
          return 0;
        }
      },
      {
        id: 'goal-streak-3',
        name: '连续达标',
        description: '连续3周完成学习目标',
        icon: '🔥',
        category: 'learning',
        maxProgress: 3,
        condition: function() {
          var goals = typeof LearningGoal !== 'undefined' ? LearningGoal.getAllGoals() : [];
          var streak = 0;
          for (var i = goals.length - 1; i >= 0; i--) {
            if (goals[i].progress >= goals[i].target) {
              streak++;
            } else {
              break;
            }
          }
          return Math.min(streak, 3);
        }
      }
    ],

    /** 已解锁成就 */
    getUnlocked: function () {
      return _load('unlockedAchievements', []);
    },

    /** 检查并解锁成就 */
    check: function (stats) {
      var unlocked = this.getUnlocked();
      var unlockedIds = {};
      unlocked.forEach(function (a) { unlockedIds[a.id] = true; });
      var newUnlocks = [];

      var self = this;
      this.ACHIEVEMENTS.forEach(function (ach) {
        if (unlockedIds[ach.id]) return;
        var earned = false;

        if (ach.type === 'streak' && stats.streakDays >= ach.threshold) earned = true;
        if (ach.type === 'milestone' && ach.category === 'time' && stats.totalMinutes >= ach.threshold) earned = true;
        if (ach.type === 'mastery' && ach.category === 'wrong' && stats.masteredWrongs >= ach.threshold) earned = true;

        // 条件判断型成就
        if (ach.condition && typeof ach.condition === 'function') {
          var progress = ach.condition();
          if (progress >= ach.maxProgress) earned = true;
        }

        if (earned) {
          unlocked.push({ id: ach.id, unlockedAt: Date.now() });
          newUnlocks.push(ach);
        }
      });

      if (newUnlocks.length > 0) {
        _save('unlockedAchievements', unlocked);
      }
      return newUnlocks;
    },

    /** 获取等级称号 */
    getTitle: function (stats) {
      var titles = [
        { min: 0, title: '冒险新手', emoji: '🌱', color: '#7F8C8D' },
        { min: 100, title: '勇敢探险家', emoji: '🗺️', color: '#27AE60' },
        { min: 300, title: '智慧学者', emoji: '📖', color: '#4A90D9' },
        { min: 600, title: '英语骑士', emoji: '⚔️', color: '#F5A623' },
        { min: 1000, title: '皇家大师', emoji: '👑', color: '#E74C3C' },
        { min: 2000, title: '英语传说', emoji: '🌟', color: '#9C27B0' }
      ];

      var exp = (stats.streakDays || 0) * 5 + (stats.totalMinutes || 0) + (stats.masteredWrongs || 0) * 3;
      var title = titles[0];
      titles.forEach(function (t) { if (exp >= t.min) title = t; });
      return title;
    },

    /** 计算单项成就进度 (0-100) */
    getProgress: function (achId, stats) {
      var ach = this.ACHIEVEMENTS.find(function (a) { return a.id === achId; });
      if (!ach || !ach.threshold) return 0;
      stats = stats || this._getStats();

      if (ach.type === 'streak') return Math.min(100, Math.round((stats.streakDays || 0) / ach.threshold * 100));
      if (ach.type === 'milestone' && ach.category === 'vocab') return Math.min(100, Math.round((stats.totalWords || 0) / ach.threshold * 100));
      if (ach.type === 'milestone' && ach.category === 'time') return Math.min(100, Math.round((stats.totalMinutes || 0) / ach.threshold * 100));
      if (ach.type === 'mastery' && ach.category === 'wrong') return Math.min(100, Math.round((stats.masteredWrongs || 0) / ach.threshold * 100));
      return 0;
    },

    /** 聚合统计数据 */
    _getStats: function () {
      var profile = (typeof getUserProfile === 'function') ? getUserProfile() : {};
      var history = (typeof getLearningHistory === 'function') ? getLearningHistory() : [];
      var wrongs = (typeof WrongAnswerTracker !== 'undefined' && WrongAnswerTracker.getAll) ? WrongAnswerTracker.getAll() : [];

      var totalMinutes = history.reduce(function (s, h) { return s + (h.totalMinutes || 0); }, 0);
      var totalWords = (typeof getTotalWordsLearned === 'function') ? getTotalWordsLearned() : (profile.totalWordsLearned || 0);
      var masteredWrongs = wrongs.filter(function (w) { return w.mastered; }).length;

      return {
        streakDays: profile.streakDays || 0,
        totalMinutes: totalMinutes,
        totalWords: totalWords,
        masteredWrongs: masteredWrongs
      };
    },

    /** 渲染成就页面 */
    renderPage: function () {
      var unlocked = this.getUnlocked();
      var unlockedIds = {};
      unlocked.forEach(function (a) { unlockedIds[a.id] = true; });
      var stats = this._getStats();

      var html = '<div class="deep-achievement-page">';

      // 按类别分组
      var categories = ['start', 'diligent', 'streak', 'vocab', 'time', 'wrong', 'perfect', 'fun', 'master'];
      var catLabels = { start: '入门', diligent: '勤奋', streak: '坚持', vocab: '词汇', time: '时间', wrong: '错题', perfect: '完美', fun: '趣味', master: '大师' };
      var catEmojis = { start: '🚀', diligent: '💪', streak: '🔥', vocab: '📝', time: '⏰', wrong: '⚔️', perfect: '💯', fun: '🎉', master: '⭐' };

      var self = this;
      categories.forEach(function (cat) {
        var items = self.ACHIEVEMENTS.filter(function (a) { return a.category === cat; });
        if (items.length === 0) return;
        html += '<div class="ach-category">';
        html += '<div class="ach-cat-header">' + (catEmojis[cat] || '') + ' ' + (catLabels[cat] || cat) + '</div>';
        html += '<div class="ach-grid">';
        items.forEach(function (ach) {
          var earned = !!unlockedIds[ach.id];
          var pct = self.getProgress(ach.id, stats);
          html += '<div class="ach-item ' + (earned ? 'earned' : 'locked') + '">';
          html += '<div class="ach-icon">' + (earned ? ach.icon : '🔒') + '</div>';
          html += '<div class="ach-name">' + ach.name + '</div>';
          html += '<div class="ach-desc">' + ach.desc + '</div>';
          if (ach.threshold) {
            var fillColor = earned ? 'linear-gradient(90deg, #FFD700, #FFA000)' : (pct >= 50 ? 'linear-gradient(90deg, #7ED321, #A8E063)' : 'linear-gradient(90deg, #4A90D9, #6DB3F2)');
            html += '<div class="ach-progress-bar"><div class="ach-progress-fill" style="width:' + pct + '%;background:' + fillColor + '"></div></div>';
            html += '<div class="ach-progress-text">' + (earned ? '已完成' : (pct + '%')) + '</div>';
          }
          html += '</div>';
        });
        html += '</div></div>';
      });

      html += '</div>';
      return html;
    }
  };

  global.DeepAchievement = DeepAchievement;
  console.log('[DeepAchievement] 深度成就系统已加载');
})(typeof window !== 'undefined' ? window : global);