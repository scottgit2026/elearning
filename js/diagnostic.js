/**
 * ============================================================================
 * 冒险岛英语学习系统 — 诊断引擎（雷达图SVG + 薄弱点分析 + 时间轴）
 * 实现：雷达图、薄弱点自动诊断、知识点掌握度矩阵、学习时间轴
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

  var DiagnosticEngine = {
    /** 技能维度 */
    DIMENSIONS: ['listening', 'speaking', 'reading', 'writing', 'dictation'],
    DIM_LABELS: { listening: '听力', speaking: '口语', reading: '阅读', writing: '写作', dictation: '默写' },
    DIM_COLORS: { listening: '#4A90D9', speaking: '#F5A623', reading: '#7ED321', writing: '#E91E63', dictation: '#9C27B0' },

    /** 采集技能分数 */
    collectScores: function () {
      var scores = {};
      var self = this;
      this.DIMENSIONS.forEach(function (dim) {
        // 从多个数据源聚合
        var history = _load('learningHistory', []);
        var moduleCount = 0;
        var totalMinutes = 0;
        history.forEach(function (h) {
          if (h.modules && h.modules[dim]) {
            moduleCount += h.modules[dim];
            totalMinutes += (h.totalMinutes || 0);
          }
        });

        // 从错题本获取错误率
        var wrongs = WrongAnswerTracker ? WrongAnswerTracker.getAll() : [];
        var dimWrongs = wrongs.filter(function (w) { return w.module === dim; });
        var errorRate = dimWrongs.length > 0 ? Math.max(0.1, 1 - (dimWrongs.filter(function (w) { return w.mastered; }).length / Math.max(1, dimWrongs.length))) : 0.9;

        // 从学习仪表盘获取
        var dashboard = _load('dashboard', {});
        var dimMinutes = (dashboard && dashboard[dim]) ? dashboard[dim] : 0;

        // 综合评分 (0-100)
        var rawScore = (moduleCount * 15) + (Math.min(totalMinutes / 60, 1) * 30) + (errorRate * 40);
        scores[dim] = Math.min(100, Math.round(rawScore));
      });

      _save('diagnosticScores', { scores: scores, updated: Date.now() });
      return scores;
    },

    /** 生成雷达图 SVG */
    renderRadar: function (containerId, scores) {
      scores = scores || this.collectScores();
      var self = this;
      var size = 280;
      var cx = size / 2;
      var cy = size / 2;
      var r = 110;
      var levels = 5;

      var svg = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" class="radar-chart">';

      // 背景网格
      for (var l = 1; l <= levels; l++) {
        var lr = r * l / levels;
        var points = [];
        self.DIMENSIONS.forEach(function (_, i) {
          var angle = (Math.PI * 2 / self.DIMENSIONS.length) * i - Math.PI / 2;
          points.push((cx + lr * Math.cos(angle)).toFixed(1) + ',' + (cy + lr * Math.sin(angle)).toFixed(1));
        });
        svg += '<polygon points="' + points.join(' ') + '" fill="none" stroke="#e0e0e0" stroke-width="1"/>';
      }

      // 轴线
      self.DIMENSIONS.forEach(function (_, i) {
        var angle = (Math.PI * 2 / self.DIMENSIONS.length) * i - Math.PI / 2;
        var ex = cx + r * Math.cos(angle);
        var ey = cy + r * Math.sin(angle);
        svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="#e0e0e0" stroke-width="1"/>';
        // 标签
        var lx = cx + (r + 25) * Math.cos(angle);
        var ly = cy + (r + 25) * Math.sin(angle);
        svg += '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="#555">' + (self.DIM_LABELS[self.DIMENSIONS[i]] || '') + '</text>';
      });

      // 数据雷达
      var dataPoints = [];
      self.DIMENSIONS.forEach(function (dim, i) {
        var angle = (Math.PI * 2 / self.DIMENSIONS.length) * i - Math.PI / 2;
        var score = (scores[dim] || 0) / 100;
        var px = cx + r * score * Math.cos(angle);
        var py = cy + r * score * Math.sin(angle);
        dataPoints.push(px.toFixed(1) + ',' + py.toFixed(1));
      });
      svg += '<polygon points="' + dataPoints.join(' ') + '" fill="rgba(74,144,217,0.2)" stroke="#4A90D9" stroke-width="2"/>';

      // 数据点
      self.DIMENSIONS.forEach(function (dim, i) {
        var angle = (Math.PI * 2 / self.DIMENSIONS.length) * i - Math.PI / 2;
        var score = (scores[dim] || 0) / 100;
        var px = cx + r * score * Math.cos(angle);
        var py = cy + r * score * Math.sin(angle);
        svg += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="5" fill="' + (self.DIM_COLORS[dim] || '#4A90D9') + '" stroke="#fff" stroke-width="2"/>';
        // 分数标签
        svg += '<text x="' + px.toFixed(1) + '" y="' + (py - 10).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="600" fill="#333">' + (scores[dim] || 0) + '</text>';
      });

      svg += '</svg>';

      return svg;
    },

    /** 生成薄弱点诊断 */
    renderWeakness: function (scores) {
      scores = scores || this.collectScores();
      var self = this;
      var html = '<div class="diagnostic-weakness">';
      html += '<h4>📊 薄弱点分析</h4>';

      var sorted = this.DIMENSIONS.map(function (dim) {
        return { dim: dim, score: scores[dim] || 0 };
      }).sort(function (a, b) { return a.score - b.score; });

      sorted.forEach(function (item) {
        var level = item.score < 30 ? '严重薄弱' : (item.score < 50 ? '需要加强' : (item.score < 70 ? '中等' : '良好'));
        var color = item.score < 30 ? '#E74C3C' : (item.score < 50 ? '#F5A623' : (item.score < 70 ? '#4A90D9' : '#27AE60'));
        var icon = item.score < 30 ? '🔴' : (item.score < 50 ? '🟡' : (item.score < 70 ? '🔵' : '🟢'));
        html += '<div class="weakness-item">';
        html += '<div class="weakness-header">';
        html += '<span class="weakness-icon">' + icon + '</span>';
        html += '<span class="weakness-name">' + (self.DIM_LABELS[item.dim] || item.dim) + '</span>';
        html += '<span class="weakness-score" style="color:' + color + ';">' + item.score + '分</span>';
        html += '<span class="weakness-level" style="background:' + color + ';">' + level + '</span>';
        html += '</div>';
        html += '<div class="weakness-bar"><div class="weakness-fill" style="width:' + item.score + '%;background:' + color + ';"></div></div>';
        html += '<div class="weakness-advice">' + self.getAdvice(item.dim, item.score) + '</div>';
        html += '</div>';
      });

      html += '</div>';
      return html;
    },

    /** 获取针对性建议 */
    getAdvice: function (dim, score) {
      var advices = {
        listening: {
          low: '建议每天听10分钟英语音频，从简单的开始，逐步增加难度。',
          mid: '听力中等，可以尝试盲听，先不看书，听完再对照。',
          high: '听力不错！可以挑战倍速播放或不同口音的音频。'
        },
        speaking: {
          low: '大声跟读录音，每天至少5分钟，用手机录下自己的声音对比。',
          mid: '可以尝试影子跟读法，比原声慢半拍跟读。',
          high: '口语很棒！可以尝试用英语描述日常事物，或参加英语角。'
        },
        reading: {
          low: '每天读一篇短文，从L1级别开始，遇到生词先猜后查。',
          mid: '阅读中等，可以尝试非虚构类文章，拓宽词汇量。',
          high: '阅读能力强！可以挑战L3级别的科普文章或简单英文小说。'
        },
        writing: {
          low: '每天写3句话，描述今天做了什么，先求正确再求优美。',
          mid: '可以尝试写小段落，注意使用连接词和多样的句式。',
          high: '写作很棒！可以尝试写英语日记或给朋友写英文邮件。'
        },
        dictation: {
          low: '从听写单词开始，逐步过渡到短句，注意拼写规律。',
          mid: '可以听写简单句子，注意大小写和标点符号。',
          high: '默写能力很强！可以挑战段落听写，提升速度和准确度。'
        }
      };
      var a = advices[dim] || { low: '建议多加练习', mid: '继续努力', high: '保持优秀' };
      if (score < 30) return a.low;
      if (score < 70) return a.mid;
      return a.high;
    },

    /** 生成学习时间轴 */
    renderTimeline: function () {
      var history = _load('learningHistory', []);
      var html = '<div class="learning-timeline">';
      html += '<h4>📅 学习时间轴</h4>';

      if (history.length === 0) {
        html += '<div class="empty-state"><p>还没有学习记录</p></div>';
        html += '</div>';
        return html;
      }

      // 取最近30天
      var recent = history.slice(-30);
      var self = this;

      html += '<div class="timeline-list">';
      recent.reverse().forEach(function (day) {
        var date = new Date(day.date);
        var dayName = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
        html += '<div class="timeline-item">';
        html += '<div class="timeline-date">' + day.date + ' 周' + dayName + '</div>';
        html += '<div class="timeline-content">';
        html += '<span class="timeline-minutes">⏱ ' + (day.totalMinutes || 0) + '分钟</span>';
        html += '<div class="timeline-modules">';
        if (day.modules) {
          Object.keys(day.modules).forEach(function (mod) {
            html += '<span class="timeline-module" style="background:' + (self.DIM_COLORS[mod] || '#ccc') + ';">' + (self.DIM_LABELS[mod] || mod) + ' ×' + day.modules[mod] + '</span>';
          });
        }
        html += '</div></div></div>';
      });
      html += '</div></div>';
      return html;
    }
  };

  // ==== NEW: KnowledgeHeatmap ====
  var KnowledgeHeatmap = {
    DIMENSIONS: DiagnosticEngine.DIMENSIONS,
    DIM_LABELS: DiagnosticEngine.DIM_LABELS,

    /** 获取所有知识点（从 maps 数据中提取） */
    getAllKnowledgePoints: function () {
      var maps = _load('maps', []);
      var kps = [];
      var seen = {};
      maps.forEach(function (map) {
        (map.knowledgePoints || []).forEach(function (kp) {
          if (!seen[kp]) {
            seen[kp] = true;
            kps.push(kp);
          }
        });
      });
      return kps;
    },

    /** 构建 知识点 × 技能 掌握度矩阵 */
    buildMatrix: function () {
      var self = this;
      var kps = this.getAllKnowledgePoints();
      var gems = _load('gems', []);
      var matrix = {};

      kps.forEach(function (kp) {
        if (!matrix[kp]) matrix[kp] = {};
        self.DIMENSIONS.forEach(function (dim) {
          // 计算该知识点在该技能维度的掌握度
          var kpGems = gems.filter(function (g) {
            return g.knowledgePoint === kp && g.module === dim;
          });
          if (kpGems.length === 0) {
            // 没有相关数据，默认 0.5（中性未知）
            matrix[kp][dim] = 0.5;
          } else {
            // 基于打磨率和 masteryLevel 综合计算
            var polished = kpGems.filter(function (g) { return g.polished; }).length;
            var polishRate = polished / kpGems.length;
            var avgMastery = kpGems.reduce(function (s, g) { return s + (g.masteryLevel || 0); }, 0) / kpGems.length;
            // mastery: polishRate 权重 0.6, avgMastery/5 权重 0.4
            var mastery = polishRate * 0.6 + (avgMastery / 5) * 0.4;
            matrix[kp][dim] = Math.min(1, Math.max(0, mastery));
          }
        });
      });

      return matrix;
    },

    /** 获取掌握度等级颜色 */
    getColor: function (value) {
      if (value <= 0.3) return '#E74C3C'; // 红色 - 薄弱
      if (value <= 0.6) return '#F5A623'; // 橙色 - 进行中
      if (value <= 0.8) return '#FFD700'; // 黄色 - 接近掌握
      return '#27AE60'; // 绿色 - 已掌握
    },

    /** 获取掌握度等级标签 */
    getLevelLabel: function (value) {
      if (value <= 0.3) return '薄弱';
      if (value <= 0.6) return '进行中';
      if (value <= 0.8) return '接近掌握';
      return '已掌握';
    },

    /** 渲染热力图 HTML 表格 */
    renderHeatmap: function () {
      var self = this;
      var matrix = this.buildMatrix();
      var kps = Object.keys(matrix);

      if (kps.length === 0) {
        return '<div class="empty-state"><p>暂无知识点数据，完成学习后会自动生成热力图</p></div>';
      }

      var html = '<div class="heatmap-container">';
      html += '<h4>🔥 知识点掌握热力图</h4>';
      html += '<div class="heatmap-legend">';
      html += '<span style="background:#E74C3C;color:#fff;padding:2px 8px;border-radius:3px;font-size:11px;">薄弱</span>';
      html += '<span style="background:#F5A623;color:#fff;padding:2px 8px;border-radius:3px;font-size:11px;">进行中</span>';
      html += '<span style="background:#FFD700;color:#333;padding:2px 8px;border-radius:3px;font-size:11px;">接近掌握</span>';
      html += '<span style="background:#27AE60;color:#fff;padding:2px 8px;border-radius:3px;font-size:11px;">已掌握</span>';
      html += '</div>';
      html += '<div class="heatmap-table-wrapper" style="overflow-x:auto;">';
      html += '<table class="heatmap-table" style="border-collapse:collapse;width:100%;min-width:600px;">';

      // 表头
      html += '<thead><tr><th style="padding:6px 8px;text-align:left;font-size:12px;background:#f5f5f5;position:sticky;left:0;z-index:1;">知识点</th>';
      self.DIMENSIONS.forEach(function (dim) {
        html += '<th style="padding:6px 8px;text-align:center;font-size:11px;background:#f5f5f5;">' + (self.DIM_LABELS[dim] || dim) + '</th>';
      });
      html += '<th style="padding:6px 8px;text-align:center;font-size:11px;background:#f5f5f5;">平均</th>';
      html += '</tr></thead><tbody>';

      kps.forEach(function (kp) {
        html += '<tr>';
        html += '<td style="padding:4px 8px;font-size:12px;white-space:nowrap;position:sticky;left:0;background:#fff;border-right:1px solid #eee;">' + kp + '</td>';
        var sum = 0;
        self.DIMENSIONS.forEach(function (dim) {
          var val = matrix[kp][dim] || 0;
          sum += val;
          var color = self.getColor(val);
          var label = self.getLevelLabel(val);
          html += '<td style="padding:0;text-align:center;" title="' + (self.DIM_LABELS[dim] || dim) + ': ' + label + ' (' + Math.round(val * 100) + '%)">';
          html += '<div style="width:100%;height:28px;background:' + color + ';opacity:' + (0.3 + val * 0.7) + ';display:flex;align-items:center;justify-content:center;font-size:10px;color:#333;font-weight:600;">' + Math.round(val * 100) + '%</div>';
          html += '</td>';
        });
        var avg = Math.round((sum / self.DIMENSIONS.length) * 100);
        var avgColor = self.getColor(sum / self.DIMENSIONS.length);
        html += '<td style="padding:2px;text-align:center;font-weight:bold;font-size:11px;color:' + avgColor + ';">' + avg + '%</td>';
        html += '</tr>';
      });

      html += '</tbody></table></div></div>';

      // 缓存热力图数据
      _save('heatmapData', { matrix: matrix, updated: Date.now() });

      return html;
    },

    /** 获取最薄弱的 N 个知识点 */
    getWeakestPoints: function (n) {
      var self = this;
      var matrix = this.buildMatrix();
      var kps = Object.keys(matrix);
      var points = [];

      kps.forEach(function (kp) {
        var sum = 0;
        self.DIMENSIONS.forEach(function (dim) {
          sum += matrix[kp][dim] || 0;
        });
        var avg = sum / self.DIMENSIONS.length;
        points.push({ knowledgePoint: kp, avgMastery: avg, details: matrix[kp] });
      });

      points.sort(function (a, b) { return a.avgMastery - b.avgMastery; });
      return points.slice(0, n || 5);
    },

    /** 获取某个技能维度下最薄弱的知识点 */
    getSkillGap: function (skill) {
      var self = this;
      var matrix = this.buildMatrix();
      var kps = Object.keys(matrix);
      var vals = [];

      kps.forEach(function (kp) {
        vals.push({ knowledgePoint: kp, mastery: matrix[kp][skill] || 0 });
      });

      vals.sort(function (a, b) { return a.mastery - b.mastery; });

      var avg = 0;
      vals.forEach(function (v) { avg += v.mastery; });
      avg = vals.length > 0 ? avg / vals.length : 0;

      return {
        skill: skill,
        skillLabel: self.DIM_LABELS[skill] || skill,
        averageMastery: avg,
        weakestPoints: vals.slice(0, 3),
        totalPoints: vals.length
      };
    }
  };

  // ==== NEW: WritingScorer ====
  var WritingScorer = {
    /**
     * 评分一篇写作
     * @param {string} text - 写作内容
     * @param {object} expectations - 期望的关键词和主题
     * @returns {object} { total, grammar, vocabulary, structure, content, feedback }
     */
    scoreWriting: function (text, expectations) {
      expectations = expectations || {};
      var text_lower = (text || '').toLowerCase();
      var words = text_lower.match(/[a-zA-Z]+/g) || [];
      var sentences = (text || '').split(/[.!?]+/).filter(function (s) { return s.trim().length > 0; });
      var paragraphs = (text || '').split(/\n\s*\n/).filter(function (p) { return p.trim().length > 0; });

      var grammarScore = this._scoreGrammar(text, sentences);
      var vocabularyScore = this._scoreVocabulary(words, expectations);
      var structureScore = this._scoreStructure(sentences, paragraphs);
      var contentScore = this._scoreContent(text_lower, expectations);

      var total = Math.round(grammarScore * 25 + vocabularyScore * 25 + structureScore * 25 + contentScore * 25);

      var scores = {
        total: Math.min(100, Math.max(0, total)),
        grammar: Math.round(grammarScore * 100),
        vocabulary: Math.round(vocabularyScore * 100),
        structure: Math.round(structureScore * 100),
        content: Math.round(contentScore * 100),
        feedback: this.generateFeedback({
          grammar: grammarScore,
          vocabulary: vocabularyScore,
          structure: structureScore,
          content: contentScore
        })
      };

      return scores;
    },

    /** 语法评分：检查常见错误 */
    _scoreGrammar: function (text, sentences) {
      if (!text || sentences.length === 0) return 0;
      var text_lower = (text || '').toLowerCase();
      var score = 1.0;
      var errorCount = 0;

      // 检查主谓一致: he/she/it + 动词原形（缺少 -s）
      var thirdPersonPattern = /\b(he|she|it|the\s+\w+)\s+(go|do|have|make|take|get|come|like|want|need|play|run|walk|talk|eat|drink|read|write|sing|dance|fly|swim|jump|sit|stand|sleep|work|study|live|start|begin|stop|try|use|help|look|think|know|say|see|tell|ask|call|find|give|put|let|keep|move|turn|open|close|bring|buy|send|show|feel|hear|hold|fall|grow|leave|lose|pay|sell|speak|spend|stand|teach|win)\b/gi;
      var thirdPersonMatches = text_lower.match(thirdPersonPattern);
      if (thirdPersonMatches) {
        errorCount += Math.min(thirdPersonMatches.length, 5);
      }

      // 检查冠词缺失: a/an 缺失
      var articlePattern = /\b(is|was|are|were|am)\s+(a|an)\s/gi;
      // 检查常见错误: "I goes", "he go" 等
      var svaPatterns = [
        /\bi\s+(goes|does|has|makes|takes|gets|comes|likes|wants|needs|plays|runs|walks|talks|eats|drinks|reads|writes|sings|dances|flies|swims|jumps|sits|stands|sleeps|works|studies|lives|starts|begins|stops|tries|uses|helps|looks|thinks|knows|says|sees|tells|asks|calls|finds|gives|puts|lets|keeps|moves|turns|opens|closes|brings|buys|sends|shows|feels|hears|holds|falls|grows|leaves|loses|pays|sells|speaks|spends|teachs|wins)\b/gi,
        /\bthey\s+(goes|does|has|makes|takes|gets|comes|likes|wants|needs|plays|runs|walks|talks|eats|drinks|reads|writes|sings|dances|flies|swims|jumps|sits|stands|sleeps|works|studies|lives|starts|begins|stops|tries|uses|helps|looks|thinks|knows|says|sees|tells|asks|calls|finds|gives|puts|lets|keeps|moves|turns|opens|closes|brings|buys|sends|shows|feels|hears|holds|falls|grows|leaves|loses|pays|sells|speaks|spends|teachs|wins)\b/gi,
        /\bwe\s+(goes|does|has|makes|takes|gets|comes|likes|wants|needs|plays|runs|walks|talks|eats|drinks|reads|writes|sings|dances|flies|swims|jumps|sits|stands|sleeps|works|studies|lives|starts|begins|stops|tries|uses|helps|looks|thinks|knows|says|sees|tells|asks|calls|finds|gives|puts|lets|keeps|moves|turns|opens|closes|brings|buys|sends|shows|feels|hears|holds|falls|grows|leaves|loses|pays|sells|speaks|spends|teachs|wins)\b/gi
      ];
      svaPatterns.forEach(function (pattern) {
        var matches = text_lower.match(pattern);
        if (matches) {
          errorCount += matches.length;
        }
      });

      // 检查时态一致性
      var pastMarkers = /\b(yesterday|last\s+\w+|ago|before|in\s+\d{4})\b/gi;
      var presentMarkers = /\b(now|today|currently|at\s+the\s+moment|every\s+day|usually|always|often|sometimes|never)\b/gi;

      // 简化：每个句子长度检查
      if (sentences.length > 0) {
        sentences.forEach(function (s) {
          if (s.trim().length < 5 && s.trim().length > 0) {
            errorCount += 0.5;
          }
        });
      }

      score = Math.max(0, score - errorCount * 0.05);
      return Math.max(0, Math.min(1, score));
    },

    /** 词汇评分：检查独特词汇和预期词汇 */
    _scoreVocabulary: function (words, expectations) {
      if (words.length === 0) return 0;
      var uniqueWords = {};
      words.forEach(function (w) {
        if (w.length > 1) uniqueWords[w] = true;
      });
      var uniqueCount = Object.keys(uniqueWords).length;

      // 基础分：至少10个独特词
      var score = Math.min(1, uniqueCount / 20);

      // 预期词汇匹配
      var expectedVocab = expectations.keywords || [];
      if (expectedVocab.length > 0) {
        var matched = 0;
        expectedVocab.forEach(function (kw) {
          if (words.indexOf(kw.toLowerCase()) !== -1) {
            matched++;
          }
        });
        var vocabBonus = matched / expectedVocab.length * 0.3;
        score = Math.min(1, score + vocabBonus);
      }

      return Math.max(0, Math.min(1, score));
    },

    /** 结构评分：检查段落结构 */
    _scoreStructure: function (sentences, paragraphs) {
      if (sentences.length === 0) return 0;
      var score = 0;

      // 段落数
      if (paragraphs.length >= 3) {
        score += 0.4; // 有 intro/body/conclusion
      } else if (paragraphs.length >= 2) {
        score += 0.25;
      } else {
        score += 0.1;
      }

      // 句子数量
      if (sentences.length >= 6) {
        score += 0.3;
      } else if (sentences.length >= 3) {
        score += 0.2;
      } else {
        score += 0.1;
      }

      // 句子长度变化（多样化）
      var lengths = sentences.map(function (s) { return s.trim().length; });
      var avgLen = lengths.reduce(function (a, b) { return a + b; }, 0) / lengths.length;
      var hasVariety = lengths.some(function (l) { return Math.abs(l - avgLen) > avgLen * 0.5; });
      if (hasVariety) score += 0.15;

      // 首句和末句存在（intro/conclusion）
      if (sentences.length >= 2 && sentences[0].trim().length > 10 && sentences[sentences.length - 1].trim().length > 10) {
        score += 0.15;
      }

      return Math.max(0, Math.min(1, score));
    },

    /** 内容评分：关键词匹配 */
    _scoreContent: function (text_lower, expectations) {
      var keywords = expectations.keywords || [];
      if (keywords.length === 0) {
        // 无期望时，按文本长度给基础分
        return Math.min(1, (text_lower || '').length / 200);
      }

      var matched = 0;
      keywords.forEach(function (kw) {
        if (text_lower.indexOf(kw.toLowerCase()) !== -1) {
          matched++;
        }
      });

      var score = matched / keywords.length;

      // 文本长度加分
      if ((text_lower || '').length > 100) score = Math.min(1, score + 0.1);

      return Math.max(0, Math.min(1, score));
    },

    /** 生成改进建议 */
    generateFeedback: function (scores) {
      var feedback = [];

      if (scores.grammar < 0.5) {
        feedback.push('语法需要加强：注意第三人称单数动词加 -s，以及主谓一致。每天练习写3个完整句子。');
      } else if (scores.grammar < 0.75) {
        feedback.push('语法基本正确，可以多注意时态的一致性和冠词的使用。');
      } else {
        feedback.push('语法掌握良好！可以尝试使用更复杂的句式（如从句、被动语态）。');
      }

      if (scores.vocabulary < 0.5) {
        feedback.push('词汇量需要扩展：尝试使用更多不同的词汇，避免重复使用同一个词。每天学习5个新单词。');
      } else if (scores.vocabulary < 0.75) {
        feedback.push('词汇使用不错，可以尝试使用更丰富的形容词和副词。');
      } else {
        feedback.push('词汇丰富！可以尝试使用一些高级词汇和习惯表达。');
      }

      if (scores.structure < 0.5) {
        feedback.push('文章结构需要优化：建议使用"开头-主体-结尾"的三段式结构，每段有明确的主题。');
      } else if (scores.structure < 0.75) {
        feedback.push('结构基本清晰，可以尝试让段落之间过渡更自然，使用连接词。');
      } else {
        feedback.push('文章结构完整！可以尝试使用不同的开头方式（如提问式、引用式）。');
      }

      if (scores.content < 0.5) {
        feedback.push('内容需要充实：确保回答了题目要求，添加更多细节和例子来支撑观点。');
      } else if (scores.content < 0.75) {
        feedback.push('内容基本覆盖要点，可以添加更多具体的例子让文章更生动。');
      } else {
        feedback.push('内容充实完整！观点清晰，例证有力。');
      }

      return feedback;
    }
  };

  // =========================================================================
  // 模块: QuizDiagnosticBridge — 测验结果→诊断联动增强
  // =========================================================================
  var QuizDiagnosticBridge = {
    STORAGE_KEY: 'quizDiagnosticHistory',
    ALERTS_KEY: 'learningAlerts',

    /**
     * 将测验结果同步到诊断热力图
     * @param {object} quizResult - { unitId, questions: [{ knowledgePoint, correct, ... }], score, timestamp }
     */
    syncQuizToHeatmap: function (quizResult) {
      if (!quizResult || !quizResult.questions) return null;

      var syncRecord = {
        id: 'qds_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
        quizId: quizResult.quizId || '',
        unitId: quizResult.unitId || '',
        score: quizResult.score || 0,
        timestamp: quizResult.timestamp || new Date().toISOString(),
        questions: quizResult.questions,
        syncedAt: Date.now()
      };

      // 更新 KnowledgeHeatmap 数据
      if (typeof KnowledgeHeatmap !== 'undefined') {
        var matrix = KnowledgeHeatmap.buildMatrix();
        _save('heatmapData', { matrix: matrix, updated: Date.now() });
      }

      // 保存同步历史
      var history = _load(this.STORAGE_KEY, []);
      history.push(syncRecord);
      // 保留最近 50 条
      if (history.length > 50) history = history.slice(-50);
      _save(this.STORAGE_KEY, history);

      // 自动分析薄弱点
      this.analyzeWeakPoints(quizResult);

      // 检查警报
      this.checkAlerts();

      return syncRecord;
    },

    /**
     * 分析测验后薄弱点
     * @param {object} quizResult
     * @returns {array} 薄弱知识点列表，按错误次数排序
     */
    analyzeWeakPoints: function (quizResult) {
      if (!quizResult || !quizResult.questions) return [];

      var errorMap = {};
      quizResult.questions.forEach(function (q) {
        var kp = q.knowledgePoint || 'unknown';
        if (!errorMap[kp]) {
          errorMap[kp] = { knowledgePoint: kp, total: 0, errors: 0, errorRate: 0 };
        }
        errorMap[kp].total++;
        if (!q.correct) {
          errorMap[kp].errors++;
        }
      });

      var weakPoints = [];
      Object.keys(errorMap).forEach(function (kp) {
        var info = errorMap[kp];
        info.errorRate = info.total > 0 ? Math.round((info.errors / info.total) * 100) : 0;
        weakPoints.push(info);
      });

      // 按错误次数降序排序
      weakPoints.sort(function (a, b) { return b.errors - a.errors; });

      return weakPoints;
    },

    /**
     * 检查是否需要触发学习警报
     * 同一知识点连续3次以上错误 → 返回警报信息
     * @returns {array} 警报列表 [{ knowledgePoint, consecutiveErrors, severity }]
     */
    checkAlerts: function () {
      var history = _load(this.STORAGE_KEY, []);
      var alerts = _load(this.ALERTS_KEY, []);
      var newAlerts = [];

      // 统计每个知识点的连续错误次数
      var kpErrors = {};
      history.forEach(function (record) {
        if (!record.questions) return;
        record.questions.forEach(function (q) {
          var kp = q.knowledgePoint || 'unknown';
          if (!kpErrors[kp]) {
            kpErrors[kp] = { consecutive: 0, lastCorrect: true };
          }
          if (!q.correct) {
            if (kpErrors[kp].lastCorrect) {
              // 上次正确，重置连续错误
              kpErrors[kp].consecutive = 1;
            } else {
              kpErrors[kp].consecutive++;
            }
            kpErrors[kp].lastCorrect = false;
          } else {
            kpErrors[kp].consecutive = 0;
            kpErrors[kp].lastCorrect = true;
          }
        });
      });

      // 检查是否触发警报（连续3次以上错误）
      Object.keys(kpErrors).forEach(function (kp) {
        if (kpErrors[kp].consecutive >= 3) {
          var severity = kpErrors[kp].consecutive >= 5 ? 'high' : (kpErrors[kp].consecutive >= 4 ? 'medium' : 'low');
          var existingAlert = null;
          for (var i = 0; i < alerts.length; i++) {
            if (alerts[i].knowledgePoint === kp && !alerts[i].cleared) {
              existingAlert = alerts[i];
              break;
            }
          }

          if (!existingAlert) {
            var alert = {
              id: 'alert_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
              knowledgePoint: kp,
              consecutiveErrors: kpErrors[kp].consecutive,
              severity: severity,
              created: Date.now(),
              cleared: false,
              clearedAt: null
            };
            alerts.push(alert);
            newAlerts.push(alert);
          } else {
            // 更新已有警报
            existingAlert.consecutiveErrors = kpErrors[kp].consecutive;
            existingAlert.severity = severity;
            existingAlert.updated = Date.now();
          }
        }
      });

      _save(this.ALERTS_KEY, alerts);
      return newAlerts;
    },

    /**
     * 获取测验→诊断的联动历史
     * @returns {array}
     */
    getSyncHistory: function () {
      return _load(this.STORAGE_KEY, []);
    },

    /**
     * 获取当前未清除的警报
     * @returns {array}
     */
    getActiveAlerts: function () {
      var alerts = _load(this.ALERTS_KEY, []);
      return alerts.filter(function (a) { return !a.cleared; });
    },

    /**
     * 清除警报
     * @param {string} alertId
     */
    clearAlert: function (alertId) {
      var alerts = _load(this.ALERTS_KEY, []);
      for (var i = 0; i < alerts.length; i++) {
        if (alerts[i].id === alertId) {
          alerts[i].cleared = true;
          alerts[i].clearedAt = Date.now();
          break;
        }
      }
      _save(this.ALERTS_KEY, alerts);
      return alerts;
    }
  };

  global.DiagnosticEngine = DiagnosticEngine;
  global.KnowledgeHeatmap = KnowledgeHeatmap;
  global.WritingScorer = WritingScorer;
  global.QuizDiagnosticBridge = QuizDiagnosticBridge;
  console.log('[Diagnostic] 诊断引擎已加载（含热力图+写作评分+测验联动）');
})(typeof window !== 'undefined' ? window : global);