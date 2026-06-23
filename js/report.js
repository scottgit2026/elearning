/**
 * 学习周报/月报自动生成模块
 * 依赖: data.js 全局函数 (loadData/saveData/getUserProfile/getQuizResults等)
 */
(function(global) {
  'use strict';

  var _load = (typeof loadData === 'function') ? loadData : function(k, d) {
    try { var r = localStorage.getItem('elite_english_' + k); return r ? JSON.parse(r) : d; }
    catch(e) { return d; }
  };
  var _save = (typeof saveData === 'function') ? saveData : function(k, v) {
    try { localStorage.setItem('elite_english_' + k, JSON.stringify(v)); return true; }
    catch(e) { return false; }
  };

  var LearningReport = {
    STORAGE_KEY: 'learningReports',
    MAX_REPORTS: 12,

    /**
     * 生成周报
     * @returns {object} 报告对象
     */
    generateWeekly: function() {
      var now = new Date();
      var weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay()); // 周日
      weekStart.setHours(0,0,0,0);
      var weekStartStr = weekStart.toISOString().split('T')[0];
      var todayStr = now.toISOString().split('T')[0];

      // 收集本周数据
      var profile = (typeof getUserProfile === 'function') ? getUserProfile() : _load('userProfile', {});
      var quizResults = _load('quizResults', []);
      var wrongAnswers = _load('wrongAnswers', []);
      var writingScores = _load('writingScores', []);
      var speechScores = _load('speechScores', []);

      // 筛选本周数据
      var thisWeekQuiz = quizResults.filter(function(q) { return q.timestamp >= weekStartStr; });
      var thisWeekWrong = wrongAnswers.filter(function(w) { return w.timestamp >= weekStartStr; });
      var thisWeekWriting = writingScores.filter(function(w) { return w.timestamp >= weekStartStr; });
      var thisWeekSpeech = speechScores.filter(function(s) { return s.timestamp >= weekStartStr; });

      // 计算统计
      var totalQuestions = thisWeekQuiz.reduce(function(s, q) { return s + (q.totalQuestions || 0); }, 0);
      var correctCount = thisWeekQuiz.reduce(function(s, q) { return s + (q.correctCount || 0); }, 0);
      var accuracy = totalQuestions > 0 ? Math.round(correctCount / totalQuestions * 100) : 0;

      // 学习天数
      var studyDays = {};
      thisWeekQuiz.forEach(function(q) { studyDays[q.timestamp] = true; });
      thisWeekWrong.forEach(function(w) { studyDays[w.timestamp] = true; });
      var dayCount = Object.keys(studyDays).length;

      // 薄弱知识点 TOP3
      var kpErrors = {};
      thisWeekWrong.forEach(function(w) {
        var kp = w.knowledgePoint || 'unknown';
        kpErrors[kp] = (kpErrors[kp] || 0) + 1;
      });
      var weakPoints = Object.keys(kpErrors)
        .map(function(k) { return { point: k, errors: kpErrors[k] }; })
        .sort(function(a, b) { return b.errors - a.errors; })
        .slice(0, 3);

      // 本周成就
      var achievements = [];
      if (dayCount >= 5) achievements.push('全勤学习');
      if (accuracy >= 90) achievements.push('准确率90%+');
      if (thisWeekWriting.length >= 2) achievements.push('写作达人');
      if (thisWeekSpeech.length >= 5) achievements.push('口语先锋');

      var report = {
        id: 'weekly-' + weekStartStr,
        type: 'weekly',
        weekStart: weekStartStr,
        weekEnd: todayStr,
        generatedAt: now.toISOString(),
        stats: {
          studyDays: dayCount,
          totalQuestions: totalQuestions,
          correctCount: correctCount,
          accuracy: accuracy,
          wrongCount: thisWeekWrong.length,
          writingCount: thisWeekWriting.length,
          speechCount: thisWeekSpeech.length,
          streakDays: profile.streakDays || 0,
          learningMinutes: profile.learningMinutes || 0
        },
        weakPoints: weakPoints,
        achievements: achievements,
        quizAverage: thisWeekQuiz.length > 0 ? Math.round(thisWeekQuiz.reduce(function(s, q) { return s + (q.score || 0); }, 0) / thisWeekQuiz.length) : 0
      };

      this._saveReport(report);
      return report;
    },

    /**
     * 生成月报
     */
    generateMonthly: function() {
      var now = new Date();
      var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      var monthStartStr = monthStart.toISOString().split('T')[0];
      var todayStr = now.toISOString().split('T')[0];

      var quizResults = _load('quizResults', []);
      var wrongAnswers = _load('wrongAnswers', []);

      var thisMonthQuiz = quizResults.filter(function(q) { return q.timestamp >= monthStartStr; });
      var thisMonthWrong = wrongAnswers.filter(function(w) { return w.timestamp >= monthStartStr; });

      var totalQuestions = thisMonthQuiz.reduce(function(s, q) { return s + (q.totalQuestions || 0); }, 0);
      var correctCount = thisMonthQuiz.reduce(function(s, q) { return s + (q.correctCount || 0); }, 0);
      var accuracy = totalQuestions > 0 ? Math.round(correctCount / totalQuestions * 100) : 0;

      var studyDays = {};
      thisMonthQuiz.forEach(function(q) { studyDays[q.timestamp] = true; });
      var dayCount = Object.keys(studyDays).length;

      // 月度趋势（每周正确率）
      var weeklyTrend = [];
      for (var w = 0; w < 4; w++) {
        var ws = new Date(now.getFullYear(), now.getMonth(), 1 + w * 7);
        var we = new Date(now.getFullYear(), now.getMonth(), 1 + (w + 1) * 7 - 1);
        var wsStr = ws.toISOString().split('T')[0];
        var weStr = we.toISOString().split('T')[0];
        var wQuiz = thisMonthQuiz.filter(function(q) { return q.timestamp >= wsStr && q.timestamp <= weStr; });
        var wTotal = wQuiz.reduce(function(s, q) { return s + (q.totalQuestions || 0); }, 0);
        var wCorrect = wQuiz.reduce(function(s, q) { return s + (q.correctCount || 0); }, 0);
        weeklyTrend.push({ week: w + 1, accuracy: wTotal > 0 ? Math.round(wCorrect / wTotal * 100) : 0, questions: wTotal });
      }

      var report = {
        id: 'monthly-' + monthStartStr,
        type: 'monthly',
        monthStart: monthStartStr,
        monthEnd: todayStr,
        generatedAt: now.toISOString(),
        stats: {
          studyDays: dayCount,
          totalQuestions: totalQuestions,
          correctCount: correctCount,
          accuracy: accuracy,
          wrongCount: thisMonthWrong.length
        },
        weeklyTrend: weeklyTrend
      };

      this._saveReport(report);
      return report;
    },

    /**
     * 获取所有报告
     */
    getReports: function() {
      return _load(this.STORAGE_KEY, []);
    },

    /**
     * 获取最新报告
     */
    getLatest: function() {
      var reports = this.getReports();
      return reports.length > 0 ? reports[reports.length - 1] : null;
    },

    /**
     * 获取本周报告（如果已生成）
     */
    getThisWeek: function() {
      var now = new Date();
      var weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      var weekStartStr = weekStart.toISOString().split('T')[0];
      var reports = this.getReports();
      for (var i = reports.length - 1; i >= 0; i--) {
        if (reports[i].id === 'weekly-' + weekStartStr) return reports[i];
      }
      return null;
    },

    _saveReport: function(report) {
      var reports = this.getReports();
      // 去重：同ID替换
      var found = false;
      for (var i = 0; i < reports.length; i++) {
        if (reports[i].id === report.id) { reports[i] = report; found = true; break; }
      }
      if (!found) reports.push(report);
      // 保留最近12份
      if (reports.length > this.MAX_REPORTS) reports = reports.slice(-this.MAX_REPORTS);
      _save(this.STORAGE_KEY, reports);
    },

    /**
     * 生成HTML格式报告（可打印）
     */
    generateHTML: function(report) {
      var html = '<div class="report-print" style="font-family: sans-serif; max-width: 700px; margin: 0 auto; padding: 20px;">';
      html += '<h1 style="text-align:center; color: #2196F3;">英语学习' + (report.type === 'weekly' ? '周报' : '月报') + '</h1>';
      html += '<p style="text-align:center; color: #666;">' + (report.weekStart || report.monthStart) + ' ~ ' + (report.weekEnd || report.monthEnd) + '</p>';
      html += '<hr>';

      html += '<h2>学习概览</h2>';
      html += '<table style="width:100%; border-collapse:collapse;">';
      var stats = report.stats;
      var rows = [
        ['学习天数', stats.studyDays + ' 天'],
        ['做题总数', stats.totalQuestions + ' 题'],
        ['正确率', stats.accuracy + '%'],
        ['错题数', stats.wrongCount + ' 题']
      ];
      if (stats.streakDays !== undefined) rows.push(['连续学习', stats.streakDays + ' 天']);
      if (stats.learningMinutes !== undefined) rows.push(['学习时长', stats.learningMinutes + ' 分钟']);
      if (stats.writingCount !== undefined) rows.push(['写作练习', stats.writingCount + ' 篇']);
      if (stats.speechCount !== undefined) rows.push(['口语练习', stats.speechCount + ' 次']);
      if (report.quizAverage !== undefined) rows.push(['测验均分', report.quizAverage + ' 分']);
      rows.forEach(function(r) {
        html += '<tr><td style="padding:6px;border-bottom:1px solid #eee;">' + r[0] + '</td><td style="padding:6px;border-bottom:1px solid #eee;font-weight:bold;">' + r[1] + '</td></tr>';
      });
      html += '</table>';

      if (report.weakPoints && report.weakPoints.length > 0) {
        html += '<h2>薄弱知识点 TOP3</h2><ol>';
        report.weakPoints.forEach(function(w) {
          html += '<li>' + w.point + '（' + w.errors + ' 次错误）</li>';
        });
        html += '</ol>';
      }

      if (report.achievements && report.achievements.length > 0) {
        html += '<h2>本周成就</h2><ul>';
        report.achievements.forEach(function(a) { html += '<li>' + a + '</li>'; });
        html += '</ul>';
      }

      if (report.weeklyTrend) {
        html += '<h2>每周趋势</h2>';
        report.weeklyTrend.forEach(function(w) {
          html += '<p>第' + w.week + '周: 正确率 ' + w.accuracy + '% | 做题 ' + w.questions + ' 题</p>';
        });
      }

      html += '<p style="text-align:center;color:#999;margin-top:30px;">生成时间: ' + new Date(report.generatedAt).toLocaleString() + '</p>';
      html += '</div>';
      return html;
    }
  };

  global.LearningReport = LearningReport;
})(window);