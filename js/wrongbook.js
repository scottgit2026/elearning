/**
 * ============================================================================
 * 冒险岛英语学习系统 — 错题自适应系统 + AI错题问答
 * 包含: WrongAnswerTracker (错题追踪+SM-2间隔复习) + AIWrongAnswerQA (智能分析)
 * ============================================================================
 */
(function (global) {
  'use strict';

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

  // =========================================================================
  // 模块1: WrongAnswerTracker — 错题自适应追踪引擎
  // =========================================================================
  var WrongAnswerTracker = {
    STORAGE_KEY: 'wrongAnswers',
    EASE_INITIAL: 2.5,
    EASE_MIN: 1.3,

    /**
     * 标准 SM-2 算法：根据质量评分计算下次复习间隔
     * @param {object} entry - 错题记录
     * @param {number} quality - 0-5 质量评分
     */
    _applySM2: function (entry, quality) {
      var ef = entry.ease || this.EASE_INITIAL;
      var interval = entry.interval || 0;
      var reviewCount = entry.reviewCount || 0;

      if (quality >= 3) {
        // 回答正确或接近正确：增长间隔
        if (reviewCount === 0) {
          interval = 1;
        } else if (reviewCount === 1) {
          interval = 6;
        } else {
          interval = Math.round(interval * ef);
        }
        reviewCount++;

        // 动态调整 EF
        var qDiff = 5 - quality;
        ef = ef + (0.1 - qDiff * (0.08 + qDiff * 0.02));
        if (ef < this.EASE_MIN) ef = this.EASE_MIN;
      } else {
        // 回答错误：重置间隔，EF 不变
        reviewCount = 0;
        interval = 1;
      }

      entry.ease = ef;
      entry.interval = interval;
      entry.reviewCount = reviewCount;
      entry.lastReviewDate = (typeof todayStr === 'function' ? todayStr() : new Date().toISOString().split('T')[0]);
      entry.nextReview = Date.now() + interval * 86400000; // interval 单位为天
    },

    /**
     * 记录一个错题
     * @param {object} entry
     *   - module: 'listening'|'speaking'|'reading'|'writing'|'dictation'
     *   - question: 题目文本
     *   - wrongAnswer: 错误答案
     *   - correctAnswer: 正确答案
     *   - type: 'spelling'|'vocabulary'|'grammar'|'comprehension'|'pronunciation'
     *   - difficulty: 1-5 难度等级
     *   - unit: 所属单元
     */
    record: function (entry) {
      var wrongs = _load(this.STORAGE_KEY, []);
      var now = Date.now();
      var today = _today();

      // 查找是否已有相同错题
      var existing = null;
      for (var i = 0; i < wrongs.length; i++) {
        if (wrongs[i].question === entry.question && wrongs[i].module === entry.module) {
          existing = wrongs[i];
          break;
        }
      }

      // 根据 wrongCount（已有错误次数）计算 0-5 质量评分
      var wrongCount = existing ? (existing.attemptCount || 0) : 0;
      var quality;
      if (wrongCount <= 0) { quality = 5; }
      else if (wrongCount <= 1) { quality = 4; }
      else if (wrongCount <= 2) { quality = 3; }
      else if (wrongCount <= 3) { quality = 2; }
      else { quality = 1; }

      if (existing) {
        existing.attemptCount = (existing.attemptCount || 0) + 1;
        existing.lastWrong = now;
        existing.lastWrongDate = today;
        existing.lastResult = 'wrong';
        existing.difficulty = Math.min(5, (existing.difficulty || 3) + 0.5);

        // 使用标准 SM-2 算法计算新间隔
        this._applySM2(existing, quality);
      } else {
        entry.id = 'wa_' + now + '_' + Math.random().toString(36).substr(2, 6);
        entry.created = now;
        entry.firstWrongDate = today;
        entry.lastWrong = now;
        entry.lastWrongDate = today;
        entry.attemptCount = 1;
        entry.correctCount = 0;
        entry.ease = this.EASE_INITIAL;
        entry.interval = 0;
        entry.reviewCount = 0;
        entry.lastResult = 'wrong';
        entry.mastered = false;
        entry.difficulty = entry.difficulty || 3;
        entry.unit = entry.unit || 'unknown';
        entry.aiNotes = '';
        wrongs.push(entry);

        // 使用标准 SM-2 算法初始化间隔
        this._applySM2(entry, quality);
      }

      _save(this.STORAGE_KEY, wrongs);
      return entry;
    },

    /**
     * 记录正确回答（复习时答对）
     */
    recordCorrect: function (id) {
      var wrongs = _load(this.STORAGE_KEY, []);
      var entry = null;
      for (var i = 0; i < wrongs.length; i++) {
        if (wrongs[i].id === id) { entry = wrongs[i]; break; }
      }
      if (!entry) return null;

      entry.correctCount = (entry.correctCount || 0) + 1;
      entry.lastResult = 'correct';
      entry.lastCorrect = Date.now();
      entry.difficulty = Math.max(1, (entry.difficulty || 3) - 0.3);

      // 使用标准 SM-2 算法，答对 quality=5
      this._applySM2(entry, 5);

      // 连续答对3次以上标记为已掌握
      if (entry.correctCount >= 3) {
        entry.mastered = true;
      }

      _save(this.STORAGE_KEY, wrongs);
      return entry;
    },

    /**
     * 获取待复习的错题列表（按优先级排序）
     */
    getDueReviews: function (limit) {
      var wrongs = _load(this.STORAGE_KEY, []);
      var now = Date.now();
      var due = [];

      for (var i = 0; i < wrongs.length; i++) {
        var w = wrongs[i];
        if (w.mastered) continue;
        if (w.nextReview && w.nextReview <= now) {
          // 计算优先级: 越容易忘(ease低) + 越久没复习 + 错误次数多 = 优先级越高
          w.priority = ((3.0 - (w.ease || 2.5)) * 10) + (w.attemptCount * 2) + ((now - w.lastWrong) / 3600000);
          due.push(w);
        }
      }

      // 按优先级降序排列
      due.sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });

      return limit ? due.slice(0, limit) : due;
    },

    /**
     * 获取所有错题（含已掌握）
     */
    getAll: function () {
      return _load(this.STORAGE_KEY, []);
    },

    /**
     * 获取错题统计
     */
    getStats: function () {
      var wrongs = this.getAll();
      var stats = {
        total: wrongs.length,
        mastered: 0,
        active: 0,
        dueNow: 0,
        byModule: { listening: 0, speaking: 0, reading: 0, writing: 0, dictation: 0 },
        byType: { spelling: 0, vocabulary: 0, grammar: 0, comprehension: 0, pronunciation: 0 },
        avgEase: 0,
        totalCorrect: 0,
        totalAttempts: 0,
        stubbornWords: [] // 最顽固的错题
      };

      var now = Date.now();
      var easeSum = 0;
      var easeCount = 0;

      wrongs.forEach(function (w) {
        if (w.mastered) {
          stats.mastered++;
        } else {
          stats.active++;
          if (w.nextReview && w.nextReview <= now) stats.dueNow++;
        }

        if (stats.byModule[w.module] !== undefined) stats.byModule[w.module]++;
        if (stats.byType[w.type] !== undefined) stats.byType[w.type]++;

        if (w.ease) { easeSum += w.ease; easeCount++; }
        stats.totalCorrect += (w.correctCount || 0);
        stats.totalAttempts += (w.attemptCount || 0);
      });

      stats.avgEase = easeCount > 0 ? Math.round(easeSum / easeCount * 100) / 100 : 2.5;

      // 顽固错题: 尝试次数最多且未掌握的
      stats.stubbornWords = wrongs
        .filter(function (w) { return !w.mastered; })
        .sort(function (a, b) { return (b.attemptCount || 0) - (a.attemptCount || 0); })
        .slice(0, 10);

      return stats;
    },

    /**
     * 删除错题
     */
    remove: function (id) {
      var wrongs = _load(this.STORAGE_KEY, []);
      wrongs = wrongs.filter(function (w) { return w.id !== id; });
      _save(this.STORAGE_KEY, wrongs);
    },

    /**
     * 清空所有错题
     */
    clearAll: function () {
      _save(this.STORAGE_KEY, []);
    },

    /**
     * 获取今日应复习数量
     */
    getTodayDueCount: function () {
      return this.getDueReviews().length;
    }
  };

  // =========================================================================
  // 模块2: AIWrongAnswerQA — AI错题智能问答
  // =========================================================================
  var AIWrongAnswerQA = {
    /**
     * 分析错题并生成智能解释
     * @param {object} entry - 错题记录
     * @returns {object} 分析结果
     */
    analyze: function (entry) {
      var result = {
        errorType: entry.type || this._detectErrorType(entry),
        explanation: '',
        memoryTip: '',
        exampleSentences: [],
        similarWords: [],
        grammarRule: '',
        difficultyLevel: this._getDifficultyLabel(entry.difficulty || 3),
        improvement: ''
      };

      var wrong = (entry.wrongAnswer || '').toLowerCase().trim();
      var correct = (entry.correctAnswer || '').toLowerCase().trim();

      switch (result.errorType) {
        case 'spelling':
          result = this._analyzeSpelling(entry, result, wrong, correct);
          break;
        case 'vocabulary':
          result = this._analyzeVocabulary(entry, result, wrong, correct);
          break;
        case 'grammar':
          result = this._analyzeGrammar(entry, result, wrong, correct);
          break;
        case 'comprehension':
          result = this._analyzeComprehension(entry, result);
          break;
        case 'pronunciation':
          result = this._analyzePronunciation(entry, result, wrong, correct);
          break;
        default:
          result = this._analyzeGeneral(entry, result, wrong, correct);
      }

      return result;
    },

    /** 自动检测错误类型 */
    _detectErrorType: function (entry) {
      var wrong = (entry.wrongAnswer || '').toLowerCase();
      var correct = (entry.correctAnswer || '').toLowerCase();

      // 如果只有一个字母差异 → 拼写
      if (this._levenshtein(wrong, correct) <= 2 && wrong.length === correct.length) {
        return 'spelling';
      }
      // 如果错误答案是完全不同的词 → 词汇
      if (wrong.length > 0 && correct.length > 0 && this._levenshtein(wrong, correct) > 3) {
        return 'vocabulary';
      }
      return 'vocabulary';
    },

    _levenshtein: function (a, b) {
      if (a.length === 0) return b.length;
      if (b.length === 0) return a.length;
      var matrix = [];
      for (var i = 0; i <= b.length; i++) { matrix[i] = [i]; }
      for (var j = 0; j <= a.length; j++) { matrix[0][j] = j; }
      for (var i = 1; i <= b.length; i++) {
        for (var j = 1; j <= a.length; j++) {
          if (b.charAt(i - 1) === a.charAt(j - 1)) {
            matrix[i][j] = matrix[i - 1][j - 1];
          } else {
            matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
          }
        }
      }
      return matrix[b.length][a.length];
    },

    _analyzeSpelling: function (entry, result, wrong, correct) {
      // 找出差异字符
      var diff = this._findDiff(wrong, correct);
      result.explanation = '拼写错误：你把 "' + correct + '" 写成了 "' + wrong + '"。';
      if (diff) {
        result.explanation += ' 注意区分 "' + diff.wrongPart + '" 和 "' + diff.correctPart + '" 的位置。';
      }
      result.memoryTip = '试试把 "' + correct + '" 分成音节来记：' + this._syllabify(correct) + '。大声读三遍，边读边写。';
      result.exampleSentences = [
        'I can spell "' + correct + '" correctly now.',
        'The word "' + correct + '" is easy to remember.'
      ];
      result.improvement = '多加练习拼写，可以用手指在空中写字母，帮助大脑记忆。';
      return result;
    },

    _analyzeVocabulary: function (entry, result, wrong, correct) {
      result.explanation = '词汇混淆：你把 "' + correct + '" 和 "' + wrong + '" 搞混了。这两个词的意思不同哦！';
      result.memoryTip = '给 "' + correct + '" 编一个小故事或画一幅图，把它和你知道的东西联系起来。比如想象一个场景，其中必须用到这个词。';
      result.exampleSentences = [
        'I learned a new word: "' + correct + '".',
        'Can you use "' + correct + '" in a sentence?'
      ];
      result.similarWords = this._getSimilarWords(correct);
      result.improvement = '建议制作单词卡片，正面写英文，反面写中文和例句。每天翻看5张。';
      return result;
    },

    _analyzeGrammar: function (entry, result, wrong, correct) {
      result.explanation = '语法错误：正确的表达应该是 "' + correct + '" 而不是 "' + wrong + '"。';
      result.grammarRule = '请复习对应的语法规则，注意时态和语序。';
      result.memoryTip = '把正确的句子抄写3遍，然后尝试自己造一个类似的句子。';
      result.exampleSentences = [
        'The correct way to say it is: "' + correct + '".',
        'Remember this pattern for next time!'
      ];
      result.improvement = '多读英文原版书，语感会自然提升。';
      return result;
    },

    _analyzeComprehension: function (entry, result) {
      result.explanation = '阅读理解错误：你可能没有完全理解题目或文章的意思。';
      result.memoryTip = '阅读时先看问题，再带着问题去读文章。遇到不认识的词，先根据上下文猜一猜。';
      result.exampleSentences = ['Read the question carefully before answering.', 'Try to find key words in the passage.'];
      result.improvement = '建议每天阅读一篇短文，读完用自己的话复述一遍。';
      return result;
    },

    _analyzePronunciation: function (entry, result, wrong, correct) {
      result.explanation = '发音混淆：你把 "' + correct + '" 读成了 "' + wrong + '" 的发音。';
      result.memoryTip = '注意 "' + correct + '" 的发音口型。对着镜子练习，看自己的嘴型是否正确。';
      result.exampleSentences = ['Listen carefully to the pronunciation.', 'Repeat after the audio three times.'];
      result.improvement = '多听原版音频，模仿跟读，可以用手机录下自己的声音对比。';
      return result;
    },

    _analyzeGeneral: function (entry, result, wrong, correct) {
      result.explanation = '你在这个题目上出了错。正确答案是 "' + correct + '"，而不是 "' + wrong + '"。';
      result.memoryTip = '把这道题抄在错题本上，过一天再回来做一遍。';
      result.exampleSentences = ['Practice makes perfect!', 'You will get it next time.'];
      result.improvement = '坚持每天复习，错误会越来越少！';
      return result;
    },

    /** 找出两个字符串的差异 */
    _findDiff: function (a, b) {
      var maxLen = Math.max(a.length, b.length);
      for (var i = 0; i < maxLen; i++) {
        if (a[i] !== b[i]) {
          return {
            wrongPart: a.substring(i, i + 3),
            correctPart: b.substring(i, i + 3),
            position: i
          };
        }
      }
      return null;
    },

    /** 简单音节划分 */
    _syllabify: function (word) {
      var vowels = 'aeiou';
      var result = '';
      for (var i = 0; i < word.length; i++) {
        result += word[i];
        if (vowels.indexOf(word[i]) >= 0 && i < word.length - 1 && vowels.indexOf(word[i + 1]) < 0) {
          if (i < word.length - 2) result += '·';
        }
      }
      return result || word;
    },

    /** 获取相近词汇 */
    _getSimilarWords: function (word) {
      var similarMap = {
        'there': ['their', 'they\'re'],
        'their': ['there', 'they\'re'],
        'your': ['you\'re'],
        'its': ['it\'s'],
        'to': ['too', 'two'],
        'two': ['to', 'too'],
        'too': ['to', 'two'],
        'here': ['hear'],
        'hear': ['here'],
        'write': ['right'],
        'right': ['write'],
        'where': ['wear'],
        'wear': ['where'],
        'buy': ['by', 'bye'],
        'by': ['buy', 'bye'],
        'weather': ['whether'],
        'whether': ['weather']
      };
      return similarMap[word] || [];
    },

    _getDifficultyLabel: function (level) {
      var labels = ['非常容易', '比较容易', '中等', '比较难', '非常难'];
      return labels[Math.round(level) - 1] || '中等';
    },

    /**
     * 生成错题复习报告 HTML
     */
    renderReviewHTML: function (entry) {
      var analysis = this.analyze(entry);
      return '<div class="wrong-answer-review" data-id="' + (entry.id || '') + '">' +
        '<div class="war-question">📝 <strong>题目:</strong> ' + this._escape(entry.question || '') + '</div>' +
        '<div class="war-answers">' +
          '<div class="war-wrong">❌ 你的答案: <span class="war-wrong-text">' + this._escape(entry.wrongAnswer || '') + '</span></div>' +
          '<div class="war-correct">✅ 正确答案: <span class="war-correct-text">' + this._escape(entry.correctAnswer || '') + '</span></div>' +
        '</div>' +
        '<div class="war-analysis">' +
          '<div class="war-section-title">🤖 AI 分析</div>' +
          '<div class="war-explain">' + this._escape(analysis.explanation) + '</div>' +
          '<div class="war-section-title">💡 记忆技巧</div>' +
          '<div class="war-tip">' + this._escape(analysis.memoryTip) + '</div>' +
          (analysis.grammarRule ? '<div class="war-section-title">📏 语法规则</div><div class="war-grammar">' + this._escape(analysis.grammarRule) + '</div>' : '') +
          '<div class="war-section-title">📖 例句</div>' +
          '<div class="war-examples">' + analysis.exampleSentences.map(function (s) { return '<div class="war-example">· ' + this._escape(s) + '</div>'; }.bind(this)).join('') + '</div>' +
          (analysis.similarWords.length > 0 ? '<div class="war-section-title">⚠️ 易混淆词</div><div class="war-similar">' + analysis.similarWords.join(' / ') + '</div>' : '') +
          '<div class="war-section-title">📈 改进建议</div>' +
          '<div class="war-improve">' + this._escape(analysis.improvement) + '</div>' +
        '</div>' +
        '<div class="war-meta">' +
          '<span>难度: ' + analysis.difficultyLevel + '</span>' +
          '<span>错误次数: ' + (entry.attemptCount || 1) + '</span>' +
          '<span>正确次数: ' + (entry.correctCount || 0) + '</span>' +
          '<span>掌握度: ' + (entry.mastered ? '✅ 已掌握' : '📚 复习中') + '</span>' +
        '</div>' +
        '<div class="war-actions">' +
          '<button class="war-btn war-btn-correct" onclick="if(typeof App!==\'undefined\')App.handleWrongAnswerCorrect(\'' + (entry.id || '') + '\')">✅ 我会了</button>' +
          '<button class="war-btn war-btn-again" onclick="if(typeof App!==\'undefined\')App.handleWrongAnswerAgain(\'' + (entry.id || '') + '\')">🔄 再练一次</button>' +
        '</div>' +
        '</div>';
    },

    _escape: function (str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
  };

  // =========================================================================
  // 模块3: ErrorAttributionEngine — 错题深度归因 + 同类题强化
  // =========================================================================

  // 编辑距离计算（Levenshtein Distance）
  function levenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    var matrix = [];
    for (var i = 0; i <= b.length; i++) { matrix[i] = [i]; }
    for (var j = 0; j <= a.length; j++) { matrix[0][j] = j; }
    for (var i = 1; i <= b.length; i++) {
      for (var j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) { matrix[i][j] = matrix[i - 1][j - 1]; }
        else { matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i - 1][j] + 1, matrix[i][j - 1] + 1); }
      }
    }
    return matrix[b.length][a.length];
  }

  var ErrorAttributionEngine = {
    STORAGE_KEY: 'errorAttributions',

    /**
     * 分析错题原因
     * @param {object} wrongEntry - 错题记录 { question, correctAnswer, userAnswer, timeSpent, questionType, options }
     * @returns {object} { category, confidence, detail }
     */
    analyze: function (wrongEntry) {
      var correct = (wrongEntry.correctAnswer || '').toLowerCase().trim();
      var user = (wrongEntry.userAnswer || '').toLowerCase().trim();
      var timeSpent = wrongEntry.timeSpent || 0;
      var questionType = wrongEntry.questionType || '';
      var options = wrongEntry.options || [];

      // 超时检测：答题时间 > 30秒且答错
      if (timeSpent > 30) {
        return { category: 'timeout', confidence: 0.9, detail: '答题时间超过30秒，可能对该知识点不熟悉或犹豫不决' };
      }

      // 粗心检测：答题时间 < 3秒且答错
      if (timeSpent < 3) {
        return { category: 'careless', confidence: 0.85, detail: '答题时间极短（< 3秒），可能没有仔细审题就匆忙作答' };
      }

      // 拼写错误检测：编辑距离小
      var distance = levenshteinDistance(user, correct);
      var maxLen = Math.max(correct.length, user.length);
      if (maxLen > 0 && distance <= Math.ceil(maxLen * 0.4) && distance <= 3) {
        if (correct.length >= 3 && user.length >= 3) {
          return { category: 'spelling', confidence: Math.max(0.5, 1 - distance / maxLen), detail: '答案与正确答案拼写相近，编辑距离为 ' + distance };
        }
      }

      // 语法混淆检测：常见语法错误模式
      var grammarMarkers = ['is', 'are', 'am', 'was', 'were', 'do', 'does', 'did', 'has', 'have', 'had',
        'go', 'goes', 'went', 'ing', 'ed', 's', 'es', 'a', 'an', 'the'];
      var grammarHits = 0;
      for (var i = 0; i < grammarMarkers.length; i++) {
        if (correct.indexOf(grammarMarkers[i]) >= 0 || user.indexOf(grammarMarkers[i]) >= 0) {
          grammarHits++;
        }
      }
      if (grammarHits >= 2 && distance > 2) {
        return { category: 'grammar', confidence: 0.7, detail: '答案涉及语法词（时态/单复数/冠词等），可能是语法混淆' };
      }

      // 词义不清检测：选择题中有语义相近的选项
      if (questionType === 'choice' || questionType === 'multiple' || options.length > 0) {
        return { category: 'meaning', confidence: 0.65, detail: '选择题中选择了语义相近但错误的选项，可能对词义理解不够准确' };
      }

      // 默认：词义不清
      return { category: 'meaning', confidence: 0.5, detail: '答案与正确答案差异较大，可能对词义或知识点掌握不足' };
    },

    /**
     * 为错题生成同类强化题
     * @param {object} wrongEntry - 错题记录
     * @param {number} count - 生成数量(默认3)
     * @returns {array} 同类题数组
     */
    generateSimilarQuestions: function (wrongEntry, count) {
      count = count || 3;
      var attribution = this.analyze(wrongEntry);
      var category = attribution.category;
      var correct = wrongEntry.correctAnswer || '';
      var question = wrongEntry.question || '';
      var questions = [];

      // 根据错因类型生成不同风格的同类题
      var templates = {
        spelling: [
          '请拼写单词: ___(提示: 与"' + correct + '"相似)',
          '下列哪个拼写是正确的？ (A) ' + correct + ' (B) ' + this._scrambleWord(correct) + ' (C) ' + this._scrambleWord(correct),
          '找出拼写错误的单词并改正: "The ' + this._scrambleWord(correct) + ' is on the table."',
          '听写题: 请写出你听到的单词 ___',
          '补全单词: ' + this._partialWord(correct) + ' (完整的单词是?)'
        ],
        grammar: [
          '选择正确的形式填空: She ___ (go/goes) to school every day.',
          '改错: He don\'t like apples. → 应改为: __________',
          '用正确的时态填空: Yesterday, I ___ (see) a movie.',
          '选择正确的冠词: I have ___ apple. (A) a (B) an (C) the',
          '将下列句子改为否定句: She likes ice cream.'
        ],
        meaning: [
          '选择与"' + correct + '"意思最接近的选项',
          '"' + correct + '" 的中文意思是？',
          '用"' + correct + '"造句: __________',
          '下列哪个词与"' + correct + '"属于同一类别？',
          '选出与"' + correct + '"意思相反的词'
        ],
        careless: [
          '请仔细阅读题目后作答: ' + (question || '请重新作答本题'),
          '再试一次: ' + (question || '请仔细审题'),
          '慢一点，认真读题: ' + (question || '不要着急，仔细看题目要求'),
          '检查你的答案: 你的答案和题目要求一致吗？',
          '审题练习: 请先圈出题目中的关键词，再作答'
        ],
        timeout: [
          '限时练习（简化版）: ' + (question || '请快速作答'),
          '计时挑战: 请在15秒内完成本题',
          '快速反应: 看到题目后立即作答',
          '速度训练: 快速判断对错',
          '限时选择题: 30秒内完成'
        ]
      };

      var pool = templates[category] || templates['meaning'];
      for (var i = 0; i < count && i < pool.length; i++) {
        questions.push({
          id: 'sq_' + Date.now() + '_' + i,
          question: pool[i],
          category: category,
          sourceQuestion: question,
          sourceAnswer: correct,
          knowledgePoint: wrongEntry.knowledgePoint || '',
          type: 'similar'
        });
      }

      // 如果模板不够，补充通用题
      while (questions.length < count) {
        questions.push({
          id: 'sq_' + Date.now() + '_' + questions.length,
          question: '请重新练习: ' + (question || '本题'),
          category: category,
          sourceQuestion: question,
          sourceAnswer: correct,
          knowledgePoint: wrongEntry.knowledgePoint || '',
          type: 'similar'
        });
      }

      return questions;
    },

    /**
     * 获取错因分布统计
     * @returns {object} { spelling: 5, grammar: 3, meaning: 8, careless: 2, timeout: 1 }
     */
    getAttributionStats: function () {
      var attributions = _load(this.STORAGE_KEY, []);
      var stats = { spelling: 0, grammar: 0, meaning: 0, careless: 0, timeout: 0 };
      attributions.forEach(function (a) {
        if (stats[a.category] !== undefined) {
          stats[a.category]++;
        }
      });
      return stats;
    },

    /**
     * 获取某个知识点的错题列表
     * @param {string} knowledgePoint - 知识点ID
     * @returns {array}
     */
    getErrorsByKnowledgePoint: function (knowledgePoint) {
      var wrongs = WrongAnswerTracker.getAll();
      return wrongs.filter(function (w) {
        return w.knowledgePoint === knowledgePoint;
      });
    },

    /**
     * 保存错因分析结果
     * @param {string} wrongId - 错题ID
     * @param {object} attribution - 分析结果
     */
    saveAttribution: function (wrongId, attribution) {
      var attributions = _load(this.STORAGE_KEY, []);
      // 查找是否已有
      var found = false;
      for (var i = 0; i < attributions.length; i++) {
        if (attributions[i].wrongId === wrongId) {
          attributions[i] = Object.assign(attributions[i], attribution, { wrongId: wrongId, updated: Date.now() });
          found = true;
          break;
        }
      }
      if (!found) {
        attributions.push({
          wrongId: wrongId,
          category: attribution.category,
          confidence: attribution.confidence,
          detail: attribution.detail,
          created: Date.now(),
          updated: Date.now()
        });
      }
      _save(this.STORAGE_KEY, attributions);
      return attributions;
    },

    // 辅助函数：打乱单词字母
    _scrambleWord: function (word) {
      if (!word || word.length <= 2) return word;
      var arr = word.split('');
      // 简单交换中间字符
      if (arr.length >= 4) {
        var mid = Math.floor(arr.length / 2);
        var temp = arr[mid];
        arr[mid] = arr[mid - 1];
        arr[mid - 1] = temp;
      }
      return arr.join('');
    },

    // 辅助函数：显示部分单词
    _partialWord: function (word) {
      if (!word || word.length <= 2) return word;
      var half = Math.ceil(word.length / 2);
      return word.substring(0, half) + '_'.repeat(word.length - half);
    }
  };

  // =========================================================================
  // 模块4: QuestionBookmarker — 题目收藏管理
  // =========================================================================
  var QuestionBookmarker = {
    STORAGE_KEY: 'bookmarkedQuestions',

    /**
     * 收藏题目
     * @param {object} question - { id, question, answer, type, knowledgePoint, unitId, source }
     */
    bookmark: function (question) {
      var bookmarks = _load(this.STORAGE_KEY, []);
      // 检查是否已收藏
      for (var i = 0; i < bookmarks.length; i++) {
        if (bookmarks[i].id === question.id) {
          return bookmarks[i]; // 已收藏，不重复添加
        }
      }
      question.bookmarkedAt = Date.now();
      question.bookmarkedDate = _today();
      bookmarks.push(question);
      _save(this.STORAGE_KEY, bookmarks);
      return question;
    },

    /**
     * 取消收藏
     * @param {string} questionId
     */
    unbookmark: function (questionId) {
      var bookmarks = _load(this.STORAGE_KEY, []);
      var newBookmarks = [];
      for (var i = 0; i < bookmarks.length; i++) {
        if (bookmarks[i].id !== questionId) {
          newBookmarks.push(bookmarks[i]);
        }
      }
      _save(this.STORAGE_KEY, newBookmarks);
      return newBookmarks;
    },

    /**
     * 检查是否已收藏
     * @param {string} questionId
     * @returns {boolean}
     */
    isBookmarked: function (questionId) {
      var bookmarks = _load(this.STORAGE_KEY, []);
      for (var i = 0; i < bookmarks.length; i++) {
        if (bookmarks[i].id === questionId) {
          return true;
        }
      }
      return false;
    },

    /**
     * 获取所有收藏
     * @param {string} filter - 可选: 'all' | 'vocabulary' | 'grammar' | 'reading' | 'writing'
     * @returns {array}
     */
    getBookmarks: function (filter) {
      var bookmarks = _load(this.STORAGE_KEY, []);
      if (!filter || filter === 'all') {
        return bookmarks;
      }
      return bookmarks.filter(function (b) {
        return b.type === filter;
      });
    },

    /**
     * 获取收藏统计
     * @returns {object} { total, byType: {...}, byUnit: {...} }
     */
    getBookmarkStats: function () {
      var bookmarks = _load(this.STORAGE_KEY, []);
      var stats = { total: bookmarks.length, byType: {}, byUnit: {} };
      bookmarks.forEach(function (b) {
        var type = b.type || 'other';
        if (!stats.byType[type]) stats.byType[type] = 0;
        stats.byType[type]++;

        var unit = b.unitId || 'unknown';
        if (!stats.byUnit[unit]) stats.byUnit[unit] = 0;
        stats.byUnit[unit]++;
      });
      return stats;
    }
  };

  // =========================================================================
  // 模块5: PrintExporter — 错题/收藏题打印导出
  // =========================================================================
  var PrintExporter = {
    /**
     * 导出错题为 HTML 字符串（可直接打印）
     * @param {array} wrongEntries - 错题列表
     * @param {object} options - { title, includeAnswers, includeAttribution, includeKnowledgePoint }
     * @returns {string} HTML 字符串
     */
    exportWrongQuestions: function (wrongEntries, options) {
      options = options || {};
      var title = options.title || ('错题打印 — ' + _today());
      var items = [];
      for (var i = 0; i < wrongEntries.length; i++) {
        var w = wrongEntries[i];
        var item = {
          index: i + 1,
          question: w.question || '',
          correctAnswer: options.includeAnswers !== false ? (w.correctAnswer || '') : '',
          userAnswer: w.userAnswer || '',
          category: '',
          knowledgePoint: options.includeKnowledgePoint !== false ? (w.knowledgePoint || '') : ''
        };
        // 如果启用错因分析
        if (options.includeAttribution) {
          var attr = ErrorAttributionEngine.analyze(w);
          item.category = attr.category;
          item.detail = attr.detail;
        }
        items.push(item);
      }
      return this._generateHTML(title, items, options);
    },

    /**
     * 导出收藏题为 HTML 字符串
     * @param {array} bookmarkedQuestions
     * @param {object} options
     * @returns {string} HTML 字符串
     */
    exportBookmarks: function (bookmarkedQuestions, options) {
      options = options || {};
      var title = options.title || ('收藏题打印 — ' + _today());
      var items = [];
      for (var i = 0; i < bookmarkedQuestions.length; i++) {
        var b = bookmarkedQuestions[i];
        items.push({
          index: i + 1,
          question: b.question || '',
          correctAnswer: options.includeAnswers !== false ? (b.answer || '') : '',
          userAnswer: '',
          category: '收藏题',
          knowledgePoint: options.includeKnowledgePoint !== false ? (b.knowledgePoint || '') : ''
        });
      }
      return this._generateHTML(title, items, options);
    },

    /**
     * 触发打印（打开新窗口并调用 print）
     * @param {string} htmlContent
     */
    print: function (htmlContent) {
      var printWindow = window.open('', '_blank', 'width=800,height=600');
      if (!printWindow) {
        console.warn('[PrintExporter] 弹窗被拦截，请允许弹窗后重试');
        return false;
      }
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      // 等待内容渲染后打印
      setTimeout(function () {
        printWindow.print();
        // printWindow.close(); // 部分浏览器打印后自动关闭
      }, 500);
      return true;
    },

    /**
     * 生成 PDF 友好的 HTML 模板
     * @param {string} title
     * @param {array} items
     * @param {object} options
     * @returns {string}
     */
    _generateHTML: function (title, items, options) {
      options = options || {};
      var now = new Date();
      var dateStr = now.getFullYear() + '-' +
        ('0' + (now.getMonth() + 1)).slice(-2) + '-' +
        ('0' + now.getDate()).slice(-2);

      var html = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n';
      html += '<meta charset="UTF-8">\n';
      html += '<title>' + this._escape(title) + '</title>\n';
      html += '<style>\n';
      html += '  * { margin: 0; padding: 0; box-sizing: border-box; }\n';
      html += '  body { font-family: "Microsoft YaHei", "SimHei", "PingFang SC", sans-serif; font-size: 14px; color: #333; line-height: 1.6; padding: 20px; }\n';
      html += '  .print-header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 15px; margin-bottom: 20px; }\n';
      html += '  .print-header h1 { font-size: 22px; margin-bottom: 5px; }\n';
      html += '  .print-header .subtitle { font-size: 12px; color: #888; }\n';
      html += '  .print-item { border: 1px solid #ddd; border-radius: 6px; padding: 15px; margin-bottom: 15px; page-break-inside: avoid; }\n';
      html += '  .print-item .item-num { display: inline-block; background: #4A90D9; color: #fff; width: 24px; height: 24px; line-height: 24px; text-align: center; border-radius: 50%; font-size: 12px; font-weight: bold; margin-right: 8px; }\n';
      html += '  .print-item .question { font-size: 15px; font-weight: 600; margin-bottom: 10px; }\n';
      html += '  .print-item .answer-row { display: flex; gap: 20px; flex-wrap: wrap; margin-bottom: 5px; }\n';
      html += '  .print-item .correct { color: #27AE60; }\n';
      html += '  .print-item .user-answer { color: #E74C3C; }\n';
      html += '  .print-item .tags { margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap; }\n';
      html += '  .print-item .tag { display: inline-block; padding: 2px 8px; border-radius: 3px; font-size: 11px; color: #fff; }\n';
      html += '  .tag-spelling { background: #E67E22; }\n';
      html += '  .tag-grammar { background: #9B59B6; }\n';
      html += '  .tag-meaning { background: #3498DB; }\n';
      html += '  .tag-careless { background: #E74C3C; }\n';
      html += '  .tag-timeout { background: #F39C12; }\n';
      html += '  .tag-bookmark { background: #2ECC71; }\n';
      html += '  .tag-kp { background: #1ABC9C; }\n';
      html += '  .print-footer { text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #ddd; font-size: 11px; color: #aaa; }\n';

      // @media print 优化
      html += '  @media print {\n';
      html += '    body { padding: 0; font-size: 12px; }\n';
      html += '    .print-item { border: 1px solid #ccc; padding: 10px; margin-bottom: 10px; }\n';
      html += '    @page { size: A4; margin: 15mm; }\n';
      html += '    .no-print { display: none !important; }\n';
      html += '  }\n';
      html += '</style>\n</head>\n<body>\n';

      // 页面标题
      html += '<div class="print-header">\n';
      html += '<h1>' + this._escape(title) + '</h1>\n';
      html += '<div class="subtitle">共 ' + items.length + ' 题 | 生成日期: ' + dateStr + '</div>\n';
      html += '</div>\n';

      // 题目列表
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        html += '<div class="print-item">\n';
        html += '<div class="question"><span class="item-num">' + item.index + '</span>' + this._escape(item.question) + '</div>\n';

        // 答案行
        if (item.correctAnswer || item.userAnswer) {
          html += '<div class="answer-row">\n';
          if (item.correctAnswer) {
            html += '<span class="correct">✅ 正确答案: ' + this._escape(item.correctAnswer) + '</span>\n';
          }
          if (item.userAnswer) {
            html += '<span class="user-answer">❌ 你的答案: ' + this._escape(item.userAnswer) + '</span>\n';
          }
          html += '</div>\n';
        }

        // 标签
        var hasTags = item.category || item.knowledgePoint;
        if (hasTags) {
          html += '<div class="tags">\n';
          if (item.category) {
            var tagClass = 'tag-' + item.category;
            var tagLabels = { spelling: '拼写错误', grammar: '语法混淆', meaning: '词义不清', careless: '粗心', timeout: '超时', '收藏题': '收藏' };
            html += '<span class="tag ' + tagClass + '">' + (tagLabels[item.category] || item.category) + '</span>\n';
          }
          if (item.knowledgePoint) {
            html += '<span class="tag tag-kp">📚 ' + this._escape(item.knowledgePoint) + '</span>\n';
          }
          html += '</div>\n';
        }

        html += '</div>\n';
      }

      html += '<div class="print-footer">\n';
      html += '<p>冒险岛英语学习系统 — 自动生成于 ' + dateStr + '</p>\n';
      html += '</div>\n';

      html += '</body>\n</html>';
      return html;
    },

    _escape: function (str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
  };

  // =========================================================================
  // 导出
  // =========================================================================
  global.WrongAnswerTracker = WrongAnswerTracker;
  global.AIWrongAnswerQA = AIWrongAnswerQA;
  global.ErrorAttributionEngine = ErrorAttributionEngine;
  global.QuestionBookmarker = QuestionBookmarker;
  global.PrintExporter = PrintExporter;

  console.log('[WrongBook] 错题自适应系统 + AI问答 + 错因归因 + 收藏打印已加载');
})(typeof window !== 'undefined' ? window : global);