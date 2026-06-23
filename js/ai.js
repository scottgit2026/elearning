/**
 * ============================================================================
 * 冒险岛英语学习系统 — AI 讲解三版本 + 孩子画像引擎
 * 实现：同一题目三种解释版本（简化/标准/深度）+ 动态孩子学习画像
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

  // =========================================================================
  // 模块1: MultiVersionAI — 三版本AI讲解
  // =========================================================================
  var MultiVersionAI = {
    /**
     * 为同一错题生成三个版本的讲解
     * @returns {object} { simple, standard, deep }
     */
    generate: function (entry) {
      var correct = (entry.correctAnswer || '').trim();
      var wrong = (entry.wrongAnswer || '').trim();
      var question = (entry.question || '').trim();
      var type = entry.type || 'vocabulary';

      return {
        simple: this._simpleVersion(correct, wrong, type),
        standard: this._standardVersion(correct, wrong, question, type, entry),
        deep: this._deepVersion(correct, wrong, question, type, entry)
      };
    },

    /** 简化版：一句话说清楚，适合低龄孩子 */
    _simpleVersion: function (correct, wrong, type) {
      var tips = {
        spelling: '正确的拼写是 "' + correct + '"，你写成了 "' + wrong + '"。记住就好啦！',
        vocabulary: '"' + correct + '" 才是正确的词，它和 "' + wrong + '" 意思不一样哦。',
        grammar: '应该说 "' + correct + '"，不是 "' + wrong + '"。下次记住这个顺序。',
        comprehension: '正确答案是 "' + correct + '"，再读一遍题目就明白了。',
        pronunciation: '正确的发音是 "' + correct + '"，嘴巴要这样动。'
      };
      return tips[type] || '正确答案是 "' + correct + '"，你答的是 "' + wrong + '"。';
    },

    /** 标准版：详细分析，适合多数学生 */
    _standardVersion: function (correct, wrong, question, type, entry) {
      var parts = [];
      parts.push('你在这个题目上犯了' + (type === 'spelling' ? '拼写' : type === 'vocabulary' ? '词汇' : type === 'grammar' ? '语法' : type === 'comprehension' ? '理解' : '发音') + '错误。');
      parts.push('正确答案是 "' + correct + '"，不是 "' + wrong + '"。');

      if (type === 'spelling') {
        parts.push('注意看 "' + correct + '" 的字母排列，特别是容易混淆的地方。');
        parts.push('把 "' + correct + '" 大声读 3 遍，一边读一边用手指在空中写。');
      } else if (type === 'vocabulary') {
        parts.push('你可以把 "' + correct + '" 和 "' + wrong + '" 分别写在一张卡片的正反面，帮助记忆区别。');
        parts.push('试着用 "' + correct + '" 造一个句子，这样印象更深刻。');
      } else if (type === 'grammar') {
        parts.push('注意 "' + correct + '" 的语序和时态，这和你习惯的中文表达可能不一样。');
        parts.push('把这个正确的句子抄写 2 遍，加深肌肉记忆。');
      } else if (type === 'comprehension') {
        parts.push('做题时先读问题，再带着问题去文章中找答案。');
        parts.push('遇到不认识的词，可以先跳过，根据上下文猜意思。');
      } else {
        parts.push('可以录下自己的发音，和标准发音对比，找出哪里不一样。');
        parts.push('对着镜子练习，看自己的口型是否正确。');
      }

      parts.push('这道题过 1 小时后再回来做一遍，看看是否记住了。');
      return parts.join(' ');
    },

    /** 深度版：拓展知识，适合进阶学生 */
    _deepVersion: function (correct, wrong, question, type, entry) {
      var parts = [];
      parts.push('让我们深入分析这道题。');

      if (type === 'spelling') {
        parts.push('英语拼写有一定规律，比如 "' + correct + '" 中包含了常见的字母组合 "tion"（读作 /ʃən/）。');
        parts.push('了解词根词缀可以帮助你记住更多单词。比如和 "' + correct + '" 同词根的单词有……');
        parts.push('推荐你查一下这个词的起源（etymology），了解它从哪里来，会让你记忆更牢固。');
      } else if (type === 'vocabulary') {
        parts.push('在英语中，很多词有近义词和反义词。你可以尝试找出 "' + correct + '" 的近义词和反义词。');
        parts.push('比如，如果你想说 "happy"，也可以说 "glad"、"pleased"、"delighted"——它们有细微差别。');
        parts.push('学习词汇不仅要记住意思，还要知道在什么情境下使用。多读英文原版书会让你越来越有语感。');
      } else if (type === 'grammar') {
        parts.push('英语语法和中文语法最大的不同在于：英语有严格的时态和单复数变化。');
        parts.push('中文说"我吃饭"就行了，英语要说"I eat"还是"I ate"取决于时间。');
        parts.push('建议你建立自己的"语法错题集"，把同类型的语法错误归类，找出规律。');
      } else if (type === 'comprehension') {
        parts.push('阅读理解的核心是"主动阅读"——不是被动地看字，而是边读边问自己问题。');
        parts.push('一个有效的技巧是 SQ3R 阅读法：Survey（浏览）→ Question（提问）→ Read（阅读）→ Recite（复述）→ Review（复习）。');
        parts.push('长期坚持阅读，你的理解能力和速度都会自然提升。');
      } else {
        parts.push('英语发音有 44 个音素（phonemes），每个音素都有特定的发音位置和方式。');
        parts.push('学习国际音标（IPA）会让你对发音有更精确的理解。');
        parts.push('推荐听一些英语播客或看英文动画片，让耳朵多接触不同的口音。');
      }

      return parts.join(' ');
    },

    /** 渲染三版本选择器 */
    renderTabs: function (entry) {
      var versions = this.generate(entry);
      return '<div class="multi-version-container">' +
        '<div class="mv-tabs">' +
          '<button class="mv-tab" data-version="simple" onclick="switchVersion(this,\'simple\')">🌱 简化版</button>' +
          '<button class="mv-tab active" data-version="standard" onclick="switchVersion(this,\'standard\')">🌿 标准版</button>' +
          '<button class="mv-tab" data-version="deep" onclick="switchVersion(this,\'deep\')">🌳 深度版</button>' +
        '</div>' +
        '<div class="mv-content" data-version="simple" style="display:none;">' + this._wrap(versions.simple) + '</div>' +
        '<div class="mv-content" data-version="standard">' + this._wrap(versions.standard) + '</div>' +
        '<div class="mv-content" data-version="deep" style="display:none;">' + this._wrap(versions.deep) + '</div>' +
        '<script>window.switchVersion=function(btn,v){var c=btn.parentElement.parentElement;c.querySelectorAll(".mv-tab").forEach(function(t){t.classList.remove("active")});btn.classList.add("active");c.querySelectorAll(".mv-content").forEach(function(m){m.style.display=m.getAttribute("data-version")===v?"block":"none"});}</' + 'script>' +
        '</div>';
    },

    _wrap: function (text) {
      return '<div class="mv-text">' + text + '</div>';
    }
  };

  // =========================================================================
  // 模块2: ChildProfileAI — 动态孩子学习画像
  // =========================================================================
  var ChildProfileAI = {
    /** 分析维度 */
    getProfile: function () {
      var profile = _load('userProfile', {});
      var history = _load('learningHistory', []);
      var wrongs = WrongAnswerTracker ? WrongAnswerTracker.getAll() : [];
      var dashboard = _load('dashboard', {});

      var analysis = {
        // 学习风格推断
        learningStyle: this._inferLearningStyle(history, wrongs),
        // 最佳学习时段
        bestTime: this._inferBestTime(history),
        // 强项
        strengths: this._inferStrengths(history, wrongs),
        // 弱项
        weaknesses: this._inferWeaknesses(history, wrongs),
        // 学习趋势
        trend: this._inferTrend(history),
        // 可解释性说明
        explanation: '',
        // 置信度
        confidence: 0
      };

      analysis.explanation = this._generateExplanation(analysis);
      analysis.confidence = Math.min(0.9, (history.length * 0.03) + (wrongs.length * 0.02) + 0.3);

      return analysis;
    },

    _inferLearningStyle: function (history, wrongs) {
      var modules = { listening: 0, speaking: 0, reading: 0, writing: 0, dictation: 0 };
      history.forEach(function (h) {
        if (h.modules) {
          Object.keys(h.modules).forEach(function (m) {
            modules[m] = (modules[m] || 0) + (h.modules[m] || 0);
          });
        }
      });
      var maxMod = 'reading';
      var maxVal = 0;
      Object.keys(modules).forEach(function (m) {
        if (modules[m] > maxVal) { maxVal = modules[m]; maxMod = m; }
      });
      return { preference: maxMod, distribution: modules };
    },

    _inferBestTime: function (history) {
      var slots = { morning: 0, afternoon: 0, evening: 0 };
      // 简化：假设学习时间分散在一天中
      return 'evening';
    },

    _inferStrengths: function (history, wrongs) {
      var self = this;
      var dims = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var scores = {};
      dims.forEach(function (d) {
        var dimWrongs = wrongs.filter(function (w) { return w.module === d; });
        var mastered = dimWrongs.filter(function (w) { return w.mastered; }).length;
        scores[d] = dimWrongs.length > 0 ? (mastered / dimWrongs.length) : 0.7;
      });
      return dims.filter(function (d) { return scores[d] > 0.5; });
    },

    _inferWeaknesses: function (history, wrongs) {
      var self = this;
      var dims = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var scores = {};
      dims.forEach(function (d) {
        var dimWrongs = wrongs.filter(function (w) { return w.module === d; });
        var mastered = dimWrongs.filter(function (w) { return w.mastered; }).length;
        scores[d] = dimWrongs.length > 0 ? (mastered / dimWrongs.length) : 0.7;
      });
      return dims.filter(function (d) { return scores[d] < 0.5; });
    },

    _inferTrend: function (history) {
      if (history.length < 7) return '数据不足';
      var recent = history.slice(-7);
      var older = history.slice(-14, -7);
      var recentAvg = recent.reduce(function (s, h) { return s + (h.totalMinutes || 0); }, 0) / recent.length;
      var olderAvg = older.length > 0 ? older.reduce(function (s, h) { return s + (h.totalMinutes || 0); }, 0) / older.length : 0;
      if (recentAvg > olderAvg * 1.2) return '上升';
      if (recentAvg < olderAvg * 0.8) return '下降';
      return '稳定';
    },

    _generateExplanation: function (analysis) {
      var parts = [];
      parts.push('根据你的学习数据，');
      if (analysis.learningStyle.preference === 'reading') parts.push('你更喜欢阅读类训练，');
      else if (analysis.learningStyle.preference === 'speaking') parts.push('你在口语练习上投入较多时间，');
      else parts.push('你的学习分布比较均衡，');

      if (analysis.weaknesses.length > 0) {
        var labels = { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' };
        parts.push('建议多关注' + analysis.weaknesses.map(function (w) { return labels[w] || w; }).join('、') + '的训练。');
      }

      if (analysis.trend === '上升') parts.push('最近学习时间在增加，保持这个势头！');
      else if (analysis.trend === '下降') parts.push('最近学习时间有所减少，可以适当调整节奏。');
      else parts.push('学习节奏保持稳定。');

      return parts.join('');
    },

    /** 渲染画像 HTML */
    renderProfile: function () {
      var analysis = this.getProfile();
      var labels = { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' };

      var html = '<div class="child-profile-ai">';
      html += '<h4>🤖 AI 学习画像</h4>';
      html += '<div class="profile-confidence">置信度: ' + Math.round(analysis.confidence * 100) + '%</div>';
      html += '<div class="profile-section">';
      html += '<div class="profile-label">学习风格</div>';
      html += '<div class="profile-value">偏好: ' + (labels[analysis.learningStyle.preference] || analysis.learningStyle.preference) + '</div>';
      html += '</div>';
      html += '<div class="profile-section">';
      html += '<div class="profile-label">强项</div>';
      html += '<div class="profile-value">' + (analysis.strengths.length > 0 ? analysis.strengths.map(function (s) { return labels[s] || s; }).join('、') : '待评估') + '</div>';
      html += '</div>';
      html += '<div class="profile-section">';
      html += '<div class="profile-label">需加强</div>';
      html += '<div class="profile-value">' + (analysis.weaknesses.length > 0 ? analysis.weaknesses.map(function (w) { return labels[w] || w; }).join('、') : '暂无') + '</div>';
      html += '</div>';
      html += '<div class="profile-section">';
      html += '<div class="profile-label">学习趋势</div>';
      html += '<div class="profile-value">' + analysis.trend + '</div>';
      html += '</div>';
      html += '<div class="profile-explanation">' + analysis.explanation + '</div>';
      html += '</div>';
      return html;
    }
  };

  // 导出
  global.MultiVersionAI = MultiVersionAI;
  global.ChildProfileAI = ChildProfileAI;

  // =========================================================================
  // 模块3: RecommendationEngine — 学习内容推荐引擎
  // =========================================================================
  var RecommendationEngine = {
    /** 基于孩子画像和错题历史，智能推荐学习内容 */
    recommend: function (profile, wrongs, history) {
      profile = profile || (ChildProfileAI ? ChildProfileAI.getProfile() : {});
      wrongs = wrongs || (typeof WrongAnswerTracker !== 'undefined' && WrongAnswerTracker.getAll ? WrongAnswerTracker.getAll() : []);
      history = history || (typeof getLearningHistory === 'function' ? getLearningHistory() : []);

      var recommendations = [];

      // 1. 弱项强化推荐
      if (profile.weaknesses && profile.weaknesses.length > 0) {
        var weakLabels = { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' };
        profile.weaknesses.forEach(function (w) {
          var rec = this._weaknessPlan(w, wrongs);
          if (rec) recommendations.push(rec);
        }, this);
      }

      // 2. 顽固错题重练推荐
      var stubborn = this._findStubbornWrongs(wrongs);
      if (stubborn.length > 0) {
        recommendations.push({
          type: 'stubborn',
          icon: '🎯',
          title: '顽固知识点攻克',
          desc: '你有 ' + stubborn.length + ' 个知识点反复出错，建议专项练习',
          items: stubborn.slice(0, 3),
          priority: 'high',
          action: 'review_wrongs'
        });
      }

      // 3. 间隔复习提醒
      var dueReview = this._getDueReviews(wrongs);
      if (dueReview.length > 0) {
        recommendations.push({
          type: 'review',
          icon: '🔄',
          title: '间隔复习提醒',
          desc: '有 ' + dueReview.length + ' 个知识点到了最佳复习时间',
          items: dueReview.slice(0, 5),
          priority: 'medium',
          action: 'spaced_review'
        });
      }

      // 4. 学习节奏建议
      var rhythm = this._rhythmAdvice(history);
      if (rhythm) recommendations.push(rhythm);

      // 5. 进阶挑战推荐
      if (profile.strengths && profile.strengths.length > 0) {
        recommendations.push({
          type: 'challenge',
          icon: '🚀',
          title: '进阶挑战',
          desc: '你在 ' + (profile.strengths[0] === 'reading' ? '阅读' : profile.strengths[0] === 'listening' ? '听力' : profile.strengths[0]) + ' 方面表现优秀，试试更高难度',
          priority: 'low',
          action: 'advanced_challenge'
        });
      }

      return recommendations;
    },

    _weaknessPlan: function (dim, wrongs) {
      var labels = { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' };
      var dimWrongs = wrongs.filter(function (w) { return w.module === dim && !w.mastered; });
      if (dimWrongs.length === 0) return null;

      return {
        type: 'weakness',
        icon: '💡',
        title: '加强' + (labels[dim] || dim) + '训练',
        desc: '该模块有 ' + dimWrongs.length + ' 道未掌握题目，建议每天练习15分钟',
        items: dimWrongs.slice(0, 3).map(function (w) { return w.question || w.word || ''; }),
        priority: 'high',
        action: 'train_' + dim
      };
    },

    _findStubbornWrongs: function (wrongs) {
      return wrongs.filter(function (w) {
        return w.reviewCount >= 3 && !w.mastered;
      }).map(function (w) {
        return w.question || w.word || '';
      });
    },

    _getDueReviews: function (wrongs) {
      var now = Date.now();
      return wrongs.filter(function (w) {
        if (w.mastered) return false;
        if (!w.nextReview) return true;
        return now >= w.nextReview;
      }).map(function (w) {
        return w.question || w.word || '';
      });
    },

    _rhythmAdvice: function (history) {
      if (history.length < 3) return null;
      var recent3 = history.slice(-3);
      var avg = recent3.reduce(function (s, h) { return s + (h.totalMinutes || 0); }, 0) / 3;

      if (avg < 10) {
        return { type: 'rhythm', icon: '⏰', title: '学习节奏提醒', desc: '最近3天平均学习不足10分钟，建议增加到15-20分钟', priority: 'medium', action: 'schedule_reminder' };
      }
      if (avg > 45) {
        return { type: 'rhythm', icon: '🛑', title: '注意休息', desc: '最近学习时间较长，记得每25分钟休息5分钟哦', priority: 'medium', action: 'rest_reminder' };
      }
      return null;
    },

    /** 渲染推荐面板HTML */
    renderPanel: function () {
      var recs = this.recommend();
      var html = '<div class="recommend-panel">';
      html += '<h4 class="recommend-title">🤖 智能学习推荐</h4>';

      if (recs.length === 0) {
        html += '<div class="recommend-empty">暂无推荐，继续加油学习吧！</div>';
      } else {
        recs.forEach(function (r) {
          var priorityClass = 'rec-priority--' + (r.priority || 'low');
          html += '<div class="recommend-card ' + priorityClass + '">';
          html += '<div class="rec-header">' +
            '<span class="rec-icon">' + r.icon + '</span>' +
            '<span class="rec-title">' + r.title + '</span>' +
            '<span class="rec-badge">' + (r.priority === 'high' ? '优先' : r.priority === 'medium' ? '推荐' : '可选') + '</span>' +
          '</div>';
          html += '<div class="rec-desc">' + r.desc + '</div>';
          if (r.items && r.items.length > 0) {
            html += '<div class="rec-items">' + r.items.map(function (item) { return '<span class="rec-tag">' + item + '</span>'; }).join('') + '</div>';
          }
          html += '<button class="rec-action" data-action="' + r.action + '">' + (r.action === 'train_listening' ? '去练听力' : r.action === 'train_speaking' ? '去练口语' : r.action === 'train_reading' ? '去练阅读' : r.action === 'train_writing' ? '去练写作' : r.action === 'train_dictation' ? '去练默写' : r.action === 'review_wrongs' ? '去复习错题' : r.action === 'spaced_review' ? '开始复习' : r.action === 'advanced_challenge' ? '挑战进阶' : '去看看') + '</button>';
          html += '</div>';
        });
      }

      html += '</div>';
      return html;
    }
  };

  global.RecommendationEngine = RecommendationEngine;

  console.log('[AI Engine] 三版本讲解 + 孩子画像 + 推荐引擎已加载');
})(typeof window !== 'undefined' ? window : global);