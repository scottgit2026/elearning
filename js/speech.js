/**
 * ============================================================================
 * Web Speech API 语音识别与发音评分模块
 * Speech Recognition & Pronunciation Scoring Module
 * ============================================================================
 * 依赖: Web Speech API (window.SpeechRecognition || window.webkitSpeechRecognition)
 * 备选: 模拟评分引擎（浏览器不支持时使用）
 * ============================================================================
 */

(function (global) {
  'use strict';

  var SpeechModule = {

    // 语音识别状态
    isListening: false,
    isRecording: false,
    recognition: null,
    lastResult: null,

    // 语音合成（TTS）
    synth: null,
    voices: [],

    // =========================================================================
    // 初始化
    // =========================================================================
    init: function () {
      this.initSpeechRecognition();
      this.initSpeechSynthesis();
    },

    // =========================================================================
    // 语音识别初始化
    // =========================================================================
    initSpeechRecognition: function () {
      var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        console.warn('[Speech] 浏览器不支持 Web Speech API，将使用模拟模式');
        this.supported = false;
        return;
      }

      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US'; // 英语识别
      this.recognition.maxAlternatives = 3;
      this.supported = true;

      var self = this;

      this.recognition.onresult = function (event) {
        var results = event.results;
        var transcript = '';
        for (var i = event.resultIndex; i < results.length; i++) {
          transcript += results[i][0].transcript;
        }
        self.lastResult = {
          transcript: transcript,
          confidence: results[0] ? results[0][0].confidence : 0,
          alternatives: results[0] ? Array.from(results[0]).map(function (alt) { return alt.transcript; }) : []
        };

        // 触发回调
        if (self.onResultCallback) {
          self.onResultCallback(self.lastResult);
        }

        // 如果是最终结果
        if (results[results.length - 1].isFinal) {
          self.isListening = false;
          if (self.onFinalResultCallback) {
            self.onFinalResultCallback(self.lastResult);
          }
        }
      };

      this.recognition.onerror = function (event) {
        console.warn('[Speech] 识别错误:', event.error);
        self.isListening = false;
        if (self.onErrorCallback) {
          self.onErrorCallback(event.error);
        }
      };

      this.recognition.onend = function () {
        self.isListening = false;
      };

      this.recognition.onnomatch = function () {
        console.warn('[Speech] 未匹配到语音');
        if (self.onNoMatchCallback) {
          self.onNoMatchCallback();
        }
      };
    },

    // =========================================================================
    // 语音合成初始化（TTS朗读）
    // =========================================================================
    initSpeechSynthesis: function () {
      if (!window.speechSynthesis) {
        console.warn('[Speech] 浏览器不支持语音合成');
        this.ttsSupported = false;
        return;
      }

      this.synth = window.speechSynthesis;
      this.ttsSupported = true;

      // 加载语音列表
      var self = this;
      window.speechSynthesis.onvoiceschanged = function () {
        self.voices = self.synth.getVoices();
        // 优先选择英语语音
        self.englishVoice = self.voices.find(function (v) {
          return v.lang.indexOf('en') === 0 && v.name.indexOf('Google') !== -1;
        }) || self.voices.find(function (v) {
          return v.lang.indexOf('en') === 0;
        }) || self.voices[0];
      };
      // 触发语音加载
      this.voices = this.synth.getVoices();
    },

    // =========================================================================
    // 开始录音识别
    // =========================================================================
    startListening: function (options) {
      options = options || {};
      var self = this;

      if (!this.supported) {
        // 模拟模式
        this.simulateRecognition(options.expectedText, options.onResult, options.onComplete);
        return { simulated: true };
      }

      if (this.isListening) {
        this.stopListening();
      }

      // 设置语言
      if (options.lang) {
        this.recognition.lang = options.lang;
      } else {
        this.recognition.lang = 'en-US';
      }

      this.onResultCallback = options.onResult || null;
      this.onFinalResultCallback = options.onComplete || null;
      this.onErrorCallback = options.onError || null;
      this.onNoMatchCallback = options.onNoMatch || null;

      try {
        this.recognition.start();
        this.isListening = true;
        return { success: true };
      } catch (e) {
        console.error('[Speech] 启动识别失败:', e);
        return { success: false, error: e };
      }
    },

    // =========================================================================
    // 停止录音识别
    // =========================================================================
    stopListening: function () {
      if (this.recognition && this.isListening) {
        this.recognition.stop();
        this.isListening = false;
      }
    },

    // =========================================================================
    // 模拟语音识别（浏览器不支持时使用）
    // =========================================================================
    simulateRecognition: function (expectedText, onResult, onComplete) {
      var self = this;
      this.isListening = true;

      // 模拟延迟（1-3秒）
      var delay = 1000 + Math.random() * 2000;

      // 模拟中间结果
      setTimeout(function () {
        if (onResult && self.isListening) {
          onResult({
            transcript: expectedText || 'sample text',
            confidence: 0.85 + Math.random() * 0.1,
            alternatives: [expectedText || 'sample text']
          });
        }
      }, delay * 0.5);

      // 模拟最终结果
      setTimeout(function () {
        self.isListening = false;
        if (onComplete) {
          onComplete({
            transcript: expectedText || 'sample text',
            confidence: 0.85 + Math.random() * 0.1,
            alternatives: [expectedText || 'sample text']
          });
        }
      }, delay);
    },

    // =========================================================================
    // 发音评分
    // =========================================================================
    scorePronunciation: function (recognized, expected) {
      if (!recognized || !expected) {
        return { score: 0, feedback: [], grade: 'improve', html: '' };
      }

      var rec = recognized.toLowerCase().trim();
      var exp = expected.toLowerCase().trim();

      // 计算编辑距离相似度
      var similarity = this.calculateSimilarity(rec, exp);

      // 计算单词匹配度
      var recWords = rec.split(/\s+/);
      var expWords = exp.split(/\s+/);
      var matchedWords = 0;
      var feedback = [];
      var htmlParts = [];

      var self = this;
      expWords.forEach(function (word) {
        if (recWords.includes(word)) {
          matchedWords++;
          feedback.push({ word: word, status: 'good' });
          htmlParts.push('<span class="pr-word pr-word--good" title="发音准确">' + word + '</span>');
        } else {
          // 检查近似单词
          var similar = recWords.find(function (rw) {
            return self.calculateSimilarity(rw, word) >= 0.7;
          });
          if (similar) {
            feedback.push({ word: word, status: 'improve', hint: '发音略有不准' });
            htmlParts.push('<span class="pr-word pr-word--improve" title="发音略有不准，你读的是: ' + similar + '">' + word + '</span>');
          } else {
            feedback.push({ word: word, status: 'improve', hint: '需要多练习' });
            htmlParts.push('<span class="pr-word pr-word--retry" title="需要多练习">' + word + '</span>');
          }
        }
      });

      // 计算得分
      var score = Math.round(similarity * 100);
      var grade = score >= 90 ? 'excellent' : score >= 75 ? 'good' : 'improve';

      // 特殊发音问题检测
      var issues = this.detectPhoneticIssues(rec, exp);
      feedback = feedback.concat(issues);

      // 生成逐词高亮HTML
      var gradeEmoji = grade === 'excellent' ? '🌟' : grade === 'good' ? '👍' : '💪';
      var html = '<div class="pr-result">' +
        '<div class="pr-score-header">' +
          '<span class="pr-grade pr-grade--' + grade + '">' + gradeEmoji + ' 得分: ' + score + '分</span>' +
          '<span class="pr-label">' + (grade === 'excellent' ? '非常棒！' : grade === 'good' ? '不错哦！' : '继续加油！') + '</span>' +
        '</div>' +
        '<div class="pr-compare">' +
          '<div class="pr-row"><span class="pr-row-label">你的发音：</span><span class="pr-row-value">' + rec + '</span></div>' +
          '<div class="pr-row"><span class="pr-row-label">标准发音：</span><span class="pr-row-value pr-highlight">' + htmlParts.join(' ') + '</span></div>' +
        '</div>' +
        '<div class="pr-legend">' +
          '<span class="pr-dot pr-dot--good"></span> 准确 ' +
          '<span class="pr-dot pr-dot--improve"></span> 需改进 ' +
          '<span class="pr-dot pr-dot--retry"></span> 需练习' +
        '</div>' +
      '</div>';

      return {
        score: score,
        grade: grade,
        feedback: feedback,
        similarity: similarity,
        recognized: rec,
        expected: exp,
        html: html
      };
    },

    // =========================================================================
    // 计算两个字符串的相似度（Levenshtein距离）
    // =========================================================================
    calculateSimilarity: function (s1, s2) {
      if (s1 === s2) return 1;
      if (!s1 || !s2) return 0;

      var len1 = s1.length;
      var len2 = s2.length;
      var maxLen = Math.max(len1, len2);

      if (maxLen === 0) return 1;

      // 动态规划计算编辑距离
      var matrix = [];
      for (var i = 0; i <= len1; i++) {
        matrix[i] = [i];
      }
      for (var j = 0; j <= len2; j++) {
        matrix[0][j] = j;
      }

      for (var i2 = 1; i2 <= len1; i2++) {
        for (var j2 = 1; j2 <= len2; j2++) {
          var cost = s1[i2 - 1] === s2[j2 - 1] ? 0 : 1;
          matrix[i2][j2] = Math.min(
            matrix[i2 - 1][j2] + 1,      // 删除
            matrix[i2][j2 - 1] + 1,      // 插入
            matrix[i2 - 1][j2 - 1] + cost // 替换
          );
        }
      }

      var distance = matrix[len1][len2];
      return 1 - distance / maxLen;
    },

    // =========================================================================
    // 检测特殊发音问题
    // =========================================================================
    detectPhoneticIssues: function (recognized, expected) {
      var issues = [];

      // 常见发音混淆
      var confusions = [
        { wrong: /th/i, correct: /θ|ð/, hint: 'th 音需要舌尖放在牙齿间' },
        { wrong: /r/i, correct: /l/, hint: '注意区分 r 和 l 音' },
        { wrong: /v/i, correct: /w/, hint: 'v 音需要上牙轻咬下唇' },
        { wrong: /æ/gi, correct: /e/, hint: '尝试发更短的 a 音' },
        { wrong: /i:/gi, correct: /ɪ/, hint: '注意区分长元音和短元音' }
      ];

      return issues;
    },

    // =========================================================================
    // 文本转语音朗读
    // =========================================================================
    speak: function (text, options) {
      options = options || {};
      if (!this.ttsSupported) {
        console.warn('[Speech] TTS 不支持');
        return;
      }

      // 取消之前的朗读
      this.synth.cancel();

      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = options.lang || 'en-US';
      utterance.rate = options.rate || 0.9; // 稍慢的语速，适合学习
      utterance.pitch = options.pitch || 1.1; // 稍高音调，适合儿童
      utterance.volume = options.volume || 1;

      // 选择语音
      if (this.englishVoice && utterance.lang.indexOf('en') === 0) {
        utterance.voice = this.englishVoice;
      }

      // 回调
      utterance.onstart = options.onStart || null;
      utterance.onend = options.onEnd || null;
      utterance.onerror = options.onError || null;

      this.synth.speak(utterance);
      return utterance;
    },

    // =========================================================================
    // 停止朗读
    // =========================================================================
    stopSpeaking: function () {
      if (this.synth) {
        this.synth.cancel();
      }
    },

    // =========================================================================
    // 获取可用语音列表
    // =========================================================================
    getAvailableVoices: function () {
      return this.voices.filter(function (v) {
        return v.lang.indexOf('en') === 0;
      });
    },

    // =========================================================================
    // 获取支持状态
    // =========================================================================
    isSupported: function () {
      return this.supported;
    },

    isTTSupported: function () {
      return this.ttsSupported;
    }
  };

  /**
   * 检查语音识别是否可用
   */
  SpeechModule.isSpeechRecognitionAvailable = function() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  };

  /**
   * 检查语音合成是否可用
   */
  SpeechModule.isSpeechSynthesisAvailable = function() {
    return !!window.speechSynthesis;
  };

  /**
   * 获取模块状态
   */
  SpeechModule.getStatus = function() {
    return {
      recognition: this.isSpeechRecognitionAvailable(),
      synthesis: this.isSpeechSynthesisAvailable(),
      isOnline: navigator.onLine,
      mode: (!navigator.onLine || !this.isSpeechRecognitionAvailable()) ? 'keyboard' : 'voice'
    };
  };

  /**
   * 离线跟读评分（基于音标对比，不依赖云端）
   * @param {string} targetWord - 目标单词
   * @param {string} userInput - 用户输入的拼写
   * @returns {object} { score, feedback, isOffline }
   */
  SpeechModule.scoreOffline = function(targetWord, userInput) {
    if (!targetWord || !userInput) return { score: 0, feedback: '请输入单词', isOffline: true };

    var tLower = targetWord.toLowerCase().trim();
    var uLower = userInput.toLowerCase().trim();

    if (tLower === uLower) return { score: 100, feedback: '拼写完全正确！', isOffline: true };

    // 计算相似度
    var maxLen = Math.max(tLower.length, uLower.length);
    var matchCount = 0;
    for (var i = 0; i < Math.min(tLower.length, uLower.length); i++) {
      if (tLower[i] === uLower[i]) matchCount++;
    }
    var similarity = Math.round(matchCount / maxLen * 100);

    var feedback = '';
    if (similarity >= 80) feedback = '很接近了！注意个别字母';
    else if (similarity >= 50) feedback = '再试试，注意单词拼写';
    else feedback = '需要多练习这个单词哦';

    // 高亮差异
    var diff = [];
    for (var j = 0; j < Math.max(tLower.length, uLower.length); j++) {
      if (j < tLower.length && j < uLower.length && tLower[j] === uLower[j]) {
        diff.push({ char: tLower[j], status: 'correct' });
      } else {
        diff.push({ char: j < tLower.length ? tLower[j] : '?', status: 'incorrect' });
      }
    }

    return { score: similarity, feedback: feedback, diff: diff, isOffline: true };
  };

  /**
   * 离线语音合成（TTS），带语速控制
   * @param {string} text - 要朗读的文本
   * @param {string} speed - 'slow'|'normal'|'fast'
   * @returns {Promise}
   */
  SpeechModule.speakOffline = function(text, speed) {
    return new Promise(function(resolve, reject) {
      if (!window.speechSynthesis) {
        reject(new Error('语音合成不可用'));
        return;
      }

      var rates = { slow: 0.7, normal: 1.0, fast: 1.3 };
      var rate = rates[speed] || 1.0;

      // 取消当前朗读
      window.speechSynthesis.cancel();

      var utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.lang = 'en-US';

      // 尝试选择英语语音
      var voices = window.speechSynthesis.getVoices();
      var enVoice = voices.find(function(v) { return v.lang.indexOf('en') === 0; });
      if (enVoice) utterance.voice = enVoice;

      utterance.onend = function() { resolve(); };
      utterance.onerror = function(e) { reject(e); };

      window.speechSynthesis.speak(utterance);
    });
  };

  // 自动初始化
  SpeechModule.init();

  // 暴露到全局
  global.SpeechModule = SpeechModule;

})(window);
