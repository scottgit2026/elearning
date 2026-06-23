/**
 * ============================================================================
 * 上海市四年级优等生英语超前进阶学习系统 — 视图渲染模块
 * 包含所有视图渲染和训练模块方法
 * ============================================================================
 */
(function(global) {
  'use strict';
  var App = global.App;
  var $ = App.$;
  var $$ = App.$$;
  var $1 = App.$1;
  var show = App.show;
  var hide = App.hide;
  var toggle = App.toggle;
  var isHidden = App.isHidden;
  var today = App.today;
  var now = App.now;
  var rand = App.rand;
  var pick = App.pick;
  var clamp = App.clamp;
  var D = App.D;

  // =========================================================================
  // 激励健康仪表盘
  // =========================================================================
  App.renderMotivationFullDashboard = function () {
    if (typeof MotivationDashboard === 'undefined') return;
    var panel = $('motivation-health-panel');
    if (!panel) return;
    var html = MotivationDashboard.renderFullDashboard();
    var container = panel.querySelector('.motivation-dashboard-body');
    if (!container) {
      container = document.createElement('div');
      container.className = 'motivation-dashboard-body';
      panel.appendChild(container);
    }
    container.innerHTML = html;
  };

  App.renderDashboard = function () {
    if (typeof LearningDashboard === 'undefined') return;
    var panel = $('dashboard-panel');
    if (!panel) return;
    // 更新仪表盘数据
    var summary = LearningDashboard.getTodaySummary();
    var streak = LearningDashboard.getStreakInfo();
    var gems = typeof getUnpolishedGems === 'function' ? getUnpolishedGems() : [];
    var wpm = typeof ReadingTracker !== 'undefined' ? ReadingTracker.getWPM() : '--';

    var el = $('dash-streak'); if (el) el.textContent = streak.current || 0;
    var el2 = $('dash-minutes'); if (el2) el2.textContent = summary.totalMinutes || 0;
    var el3 = $('dash-wpm'); if (el3) el3.textContent = wpm || '--';
    var el4 = $('dash-gems'); if (el4) el4.textContent = gems.length || 0;

    // 渲染模块时间分布
    var chart = $('dashboard-chart');
    if (chart && summary.moduleTime) {
      var modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      var colors = ['#FFB347', '#FF8A65', '#4FC3F7', '#AED581', '#CE93D8'];
      var icons = ['🎧', '🗣️', '📖', '✍️', '📝'];
      var maxMins = Math.max(1, modules.reduce(function (m, mod) { return Math.max(m, summary.moduleTime[mod] || 0); }, 0));
      chart.innerHTML = '';
      modules.forEach(function (mod, i) {
        var val = summary.moduleTime[mod] || 0;
        var h = Math.max(4, val / maxMins * 60);
        var bar = document.createElement('div');
        bar.style.cssText = 'flex:1;display:flex;flex-direction:column;align-items:center;';
        bar.innerHTML = '<div class="dashboard-chart-bar" style="height:' + h + 'px;background:' + colors[i] + '" title="' + icons[i] + ' ' + val + '分钟"></div>' +
          '<span class="dashboard-chart-label">' + icons[i] + '</span>';
        chart.appendChild(bar);
      });
    }

    // 渲染资源使用统计
    this.renderResourceUsage();

    // ==== NEW: 测验平均分 ====
    var quizEl = $('dash-quiz-avg');
    if (quizEl && typeof getQuizAverageScore === 'function') {
      quizEl.textContent = getQuizAverageScore() || '--';
    }

    // ==== NEW: 阶段考试进度 ====
    var examProgress = $('dash-exam-progress');
    if (examProgress && typeof getExamProgress === 'function') {
      var ep = getExamProgress();
      examProgress.innerHTML = '<div class="dash-exam-bar" style="height:6px;background:#e0e0e0;border-radius:3px;margin-top:4px;overflow:hidden;">' +
        '<div style="height:100%;width:' + ep.percentage + '%;background:linear-gradient(90deg,#4A90D9,#7ED321);border-radius:3px;transition:width 0.5s;"></div></div>' +
        '<span style="font-size:11px;color:#888;">' + ep.passed + '/' + ep.total + ' 阶段</span>';
    }

    // ==== NEW: 写作进步趋势 ====
    var writingTrend = $('dash-writing-trend');
    if (writingTrend && typeof getWritingTrend === 'function') {
      var wt = getWritingTrend(5);
      if (wt.length === 0) {
        writingTrend.innerHTML = '<span style="font-size:11px;color:#aaa;">暂无写作记录</span>';
      } else {
        var maxScore = Math.max.apply(null, wt.map(function (s) { return s.total || 0; }));
        maxScore = Math.max(maxScore, 1);
        var dots = wt.map(function (s) {
          var h = Math.max(4, (s.total || 0) / maxScore * 40);
          return '<div style="display:inline-flex;flex-direction:column;align-items:center;margin:0 3px;">' +
            '<div style="width:20px;height:' + h + 'px;background:linear-gradient(180deg,#E91E63,#F48FB1);border-radius:2px;transition:height 0.3s;" title="' + s.date + ': ' + s.total + '分"></div>' +
            '<span style="font-size:9px;color:#aaa;">' + s.total + '</span></div>';
        }).join('');
        writingTrend.innerHTML = '<div style="display:flex;align-items:flex-end;justify-content:center;height:50px;">' + dots + '</div>';
      }
    }

    // ==== NEW: 口语发音趋势 ====
    var speechTrend = $('dash-speech-trend');
    if (speechTrend && typeof getSpeechTrend === 'function') {
      var st = getSpeechTrend(5);
      if (st.length === 0) {
        speechTrend.innerHTML = '<span style="font-size:11px;color:#aaa;">暂无口语记录</span>';
      } else {
        var maxSpeech = Math.max.apply(null, st.map(function (s) { return s.total || 0; }));
        maxSpeech = Math.max(maxSpeech, 1);
        var dotsS = st.map(function (s) {
          var h = Math.max(4, (s.total || 0) / maxSpeech * 40);
          return '<div style="display:inline-flex;flex-direction:column;align-items:center;margin:0 3px;">' +
            '<div style="width:20px;height:' + h + 'px;background:linear-gradient(180deg,#F5A623,#FFE082);border-radius:2px;transition:height 0.3s;" title="' + s.date + ': ' + s.total + '分"></div>' +
            '<span style="font-size:9px;color:#aaa;">' + s.total + '</span></div>';
        }).join('');
        speechTrend.innerHTML = '<div style="display:flex;align-items:flex-end;justify-content:center;height:50px;">' + dotsS + '</div>';
      }
    }

    // ==== NEW: P1#6 资源链接健康度仪表盘 ====
    this.renderLinkHealth();
    // ==== NEW: P2#13 家长端题库透明化 ====
    this.renderQBankTransparency();

    // ==== NEW: 学习目标 (P1#5) ====
    var goal = null;
    if (typeof LearningGoal !== 'undefined') {
      goal = LearningGoal.getCurrentGoal();
    }
    var goalEmpty = document.getElementById('goal-empty');
    var goalProgress = document.getElementById('goal-progress');
    var goalName = document.getElementById('goal-name');
    var goalStatus = document.getElementById('goal-status');
    var goalBarFill = document.getElementById('goal-bar-fill');

    if (goal) {
      if (goalEmpty) goalEmpty.classList.add('hidden');
      if (goalProgress) goalProgress.classList.remove('hidden');
      if (goalName) {
        var templates = typeof LearningGoal !== 'undefined' ? LearningGoal.getGoalTemplates() : [];
        var typeName = goal.type;
        templates.forEach(function(t) { if (t.type === goal.type) typeName = t.name; });
        goalName.textContent = typeName;
      }
      if (goalStatus) goalStatus.textContent = (goal.progress || 0) + '/' + goal.target;
      if (goalBarFill) {
        var pct = goal.target > 0 ? Math.min(100, Math.round((goal.progress || 0) / goal.target * 100)) : 0;
        goalBarFill.style.width = pct + '%';
      }
    } else {
      if (goalEmpty) goalEmpty.classList.remove('hidden');
      if (goalProgress) goalProgress.classList.add('hidden');
    }

    var goalSetBtn = document.getElementById('goal-set-btn');
    if (goalSetBtn) {
      goalSetBtn.addEventListener('click', function() {
        // 简单弹窗设定目标
        var modal = document.createElement('div');
        modal.className = 'modal-overlay';
        var htm = '<div class="modal-content" style="max-width:350px;"><h3>设定本周目标</h3>';
        if (typeof LearningGoal !== 'undefined') {
          LearningGoal.getGoalTemplates().forEach(function(t) {
            htm += '<div style="margin:8px 0;"><strong>' + t.name + '</strong><br>';
            t.targets.forEach(function(target) {
              htm += '<button class="btn-sm goal-option" data-type="' + t.type + '" data-target="' + target + '" style="margin:4px;">' + target + t.unit + '</button>';
            });
            htm += '</div>';
          });
        }
        htm += '<button class="btn-text" style="margin-top:8px;" onclick="this.closest(\'.modal-overlay\').remove()">取消</button></div>';
        modal.innerHTML = htm;
        document.body.appendChild(modal);

        modal.querySelectorAll('.goal-option').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var type = this.dataset.type;
            var target = parseInt(this.dataset.target);
            if (typeof LearningGoal !== 'undefined') {
              var now = new Date();
              var weekStart = new Date(now);
              weekStart.setDate(now.getDate() - now.getDay());
              LearningGoal.setGoal({ type: type, target: target, weekStart: weekStart.toISOString().split('T')[0] });
            }
            modal.remove();
            location.reload();
          });
        });
      });
    }
  };

  App.renderResourceUsage = function () {
    var container = $('dash-resource-usage');
    if (!container) return;

    var weeklyLogs = typeof DB !== 'undefined' && DB.getWeeklyResourceLogs ? DB.getWeeklyResourceLogs() : [];
    var recentLogs = typeof DB !== 'undefined' && DB.getResourceLogs ? DB.getResourceLogs(3) : [];

    var html = '<div class="dash-resource-usage-title">📖 本周访问资源</div>';

    if (weeklyLogs.length === 0) {
      html += '<div class="dash-resource-usage-empty">本周暂无资源访问记录，去资源中心探索吧~</div>';
    } else {
      html += '<div class="dash-resource-usage-count">本周共访问 <strong>' + weeklyLogs.length + '</strong> 个资源</div>';
      html += '<div class="dash-resource-usage-list">';
      recentLogs.forEach(function (log) {
        html += '<div class="dash-resource-usage-item">';
        html += '<span class="dash-resource-usage-icon">📎</span>';
        html += '<span class="dash-resource-usage-label">' + (log.label || log.source || '未命名资源') + '</span>';
        html += '</div>';
      });
      html += '</div>';
    }

    container.innerHTML = html;
  };

  App.renderQuickStart = function () {
    if (typeof QuickStart === 'undefined' || !QuickStart.renderGuide) return;
    var panel = $('quickstart-panel');
    if (!panel) return;
    if (QuickStart.isComplete && QuickStart.isComplete()) {
      panel.style.display = 'none';
      return;
    }
    panel.style.display = 'block';
    var dayLabel = $('quickstart-day-label');
    var progressFill = $('quickstart-progress-fill');
    var progressText = $('quickstart-progress-text');
    var tasks = $('quickstart-tasks');
    var day = QuickStart.currentDay || 1;
    if (dayLabel) dayLabel.textContent = '第 ' + day + ' 天';
    if (progressFill) progressFill.style.width = Math.round(day / 7 * 100) + '%';
    if (progressText) progressText.textContent = day + '/7';
    if (tasks) {
      tasks.innerHTML = '';
      var config = QuickStart.getDayConfig(day);
      if (config && config.tasks) {
        config.tasks.forEach(function (t) {
          var done = QuickStart.completedTasks.indexOf(t.id) !== -1;
          var div = document.createElement('div');
          div.className = 'quickstart-task' + (done ? ' completed' : '');
          div.innerHTML = '<span class="task-check">' + (done ? '✓' : '') + '</span><span class="task-desc">' + t.icon + ' ' + t.desc + '</span>';
          tasks.appendChild(div);
        });
      }
    }
  };

  App.renderDailyQuote = function () {
    if (typeof ContentOps === 'undefined') return;
    var quoteEl = $('daily-quote-text');
    var transEl = $('daily-quote-translation');
    if (!quoteEl) return;
    var quote = ContentOps.getDailyQuote();
    if (quote && quoteEl) quoteEl.textContent = '"' + (quote.english || '') + '"';
    if (quote && transEl) transEl.textContent = quote.chinese || '';
  };

  // =========================================================================
  // 冒险地图
  // =========================================================================
  App.renderMapGrid = function () {
    var grid = $('map-grid');
    if (!grid) return;
    grid.innerHTML = '';

    var maps = D.maps();
    var currentMap = typeof getCurrentMap === 'function' ? getCurrentMap() : null;
    var currentId = currentMap ? currentMap.id : 1;
    var completed = maps.filter(function (m) { return m.completed; }).length;
    var total = 24;
    var self = this;

    maps.forEach(function (map) {
      var node = document.createElement('div');
      node.className = 'map-node';
      node.setAttribute('data-map-id', map.id);
      node.setAttribute('data-stage', map.stage || 1);
      node.title = map.name || map.unitName || '';

      var icon = document.createElement('div');
      icon.className = 'map-node__icon';

      var label = document.createElement('div');
      label.className = 'map-node__label';
      label.textContent = map.unitName || map.name || '';

      // 进度条
      var progress = document.createElement('div');
      progress.className = 'map-node__progress';

      if (map.completed) {
        node.classList.add('map-node--completed');
        icon.textContent = '🌟';
        progress.style.width = '100%';
        progress.style.background = 'linear-gradient(90deg, #FFD700, #FFA000)';
      } else if (map.id === currentId && map.unlocked) {
        node.classList.add('map-node--current');
        node.classList.add('map-node--pulse');
        icon.textContent = '📍';
        var mapPct = map.progress || Math.round((completed / total) * 100);
        progress.style.width = mapPct + '%';
        progress.style.background = 'linear-gradient(90deg, #4A90D9, #6DB3F2)';
      } else if (map.unlocked) {
        node.classList.add('map-node--unlocked');
        icon.textContent = '🗺️';
        var pct = map.progress || 0;
        progress.style.width = pct + '%';
        progress.style.background = 'linear-gradient(90deg, #7ED321, #A8E063)';
      } else {
        node.classList.add('map-node--locked');
        icon.textContent = '🔒';
        progress.style.width = '0%';
        progress.style.background = 'transparent';
      }

      node.appendChild(icon);
      node.appendChild(label);
      node.appendChild(progress);

      // 点击跳转
      node.addEventListener('click', function () {
        self.showMapNodeDetail(map.id);
        if (map.unlocked && map.id === currentId) {
          self.switchView('training');
        }
      });

      // 解锁粒子动效
      if (map.unlocked && !map.completed && map.id === currentId) {
        node.classList.add('map-node--unlocking');
      }

      grid.appendChild(node);
    });

    this.renderStageProgress();

    // P2#10: 为可解锁节点绑定粒子动画
    var unlockableNodes = document.querySelectorAll('.map-node[data-status="unlockable"]');
    unlockableNodes.forEach(function(node) {
      node.addEventListener('click', function(e) {
        var rect = node.getBoundingClientRect();
        var mapEl = document.getElementById('map-container');
        var mapRect = mapEl ? mapEl.getBoundingClientRect() : { left: 0, top: 0 };
        createUnlockParticles(
          rect.left - mapRect.left + rect.width / 2,
          rect.top - mapRect.top + rect.height / 2,
          '#4ECDC4',
          15
        );
      });
    });

    // P2#10: 为已解锁节点添加光晕hover效果
    var unlockedNodes = document.querySelectorAll('.map-node[data-status="unlocked"]');
    unlockedNodes.forEach(function(node) {
      node.addEventListener('mouseenter', function() {
        node.style.boxShadow = '0 0 15px rgba(255, 215, 0, 0.5)';
      });
      node.addEventListener('mouseleave', function() {
        node.style.boxShadow = '';
      });
    });
  };

  App.renderStageProgress = function () {
    var maps = D.maps();
    var completed = maps.filter(function (m) { return m.completed; }).length;
    var total = 24;
    var pct = Math.round((completed / total) * 100);

    var fill = $('stage-progress-fill');
    if (fill) fill.style.width = pct + '%';

    var stage = D.stage();
    var stageNames = ['', '魔法森林', '海洋王国', '太空基地', '未来城市', '地球秘境', '初中预备岛'];
    var label = $('stage-label');
    if (label) label.textContent = '第' + stage + '阶段 · ' + (stageNames[stage] || '魔法森林');
  };

  App.showMapNodeDetail = function (mapId) {
    var maps = D.maps();
    var map = maps.find(function (m) { return m.id === mapId; });
    if (!map) return;
    if (!map.unlocked) {
      this.sparkyBubble('这个地图还没解锁哦，先完成前面的冒险吧~', 2000);
      return;
    }

    var kps = map.knowledgePoints || [];
    var kpList = kps.map(function (kp) { return '✦ ' + kp; }).join('<br>');

    // 构建资源推荐区块
    var resourceBlock = '';
    var stage = map.stage || 0;
    if (stage > 0 && typeof EnglishResources !== 'undefined') {
      var stageResources = EnglishResources.getResourcesByStage(stage);
      var recItems = [];
      // 收集所有匹配的资源链接
      stageResources.forEach(function (cat) {
        cat.items.forEach(function (item) {
          if (item.links && item.links.length > 0) {
            item.links.forEach(function (link) {
              if (link.url) {
                recItems.push({
                  category: cat.name,
                  categoryId: cat.id,
                  itemId: item.id,
                  source: item.source,
                  label: link.label,
                  url: link.url,
                  fallback: link.fallback || ''
                });
              }
            });
          }
        });
      });
      // 取最多3个
      var selected = recItems.slice(0, 3);
      if (selected.length > 0) {
        resourceBlock = '<div style="margin-top:12px;padding-top:10px;border-top:1px dashed rgba(255,255,255,0.2);">';
        resourceBlock += '<div style="font-size:12px;color:var(--accent-yellow);margin-bottom:6px;">📖 本单元推荐资源</div>';
        var self = this;
        selected.forEach(function (rec) {
          var escapedUrl = rec.url.replace(/'/g, "\\'");
          var escapedFallback = rec.fallback.replace(/'/g, "\\'");
          var escapedLabel = rec.label.replace(/'/g, "\\'");
          var escapedSource = rec.source.replace(/'/g, "\\'");
          resourceBlock += '<div class="map-resource-link" style="font-size:11px;margin-bottom:4px;padding:4px 8px;background:rgba(255,255,255,0.08);border-radius:6px;cursor:pointer;" data-cat-id="' + rec.categoryId + '" data-stage="' + stage + '" data-url="' + escapedUrl + '" data-fallback="' + escapedFallback + '" data-item-id="' + rec.itemId + '" data-source="' + escapedSource + '" data-label="' + escapedLabel + '">🔗 ' + rec.label + ' <span style="color:var(--text-lighter);font-size:10px;">' + rec.source + '</span></div>';
        });
        resourceBlock += '</div>';
      }
    }

    var bubble = $('sparky-text');
    if (bubble) {
      bubble.innerHTML = '<strong>' + map.name + '</strong><br><small>' + kpList + '</small>' + resourceBlock + '<button class="map-challenge-btn" data-map-id="' + mapId + '" style="margin-top:12px;padding:8px 16px;background:var(--accent-yellow);color:#1a1a2e;border:none;border-radius:8px;cursor:pointer;font-weight:bold;width:100%;">⚔️ 开始挑战</button>';
      this.showSparkyBubble();
    }
  };

  // =========================================================================
  // 成长展示
  // =========================================================================
  App.renderLighthouse = function () {
    if (this.currentMode !== 'normal') return;
    var cards = $('milestone-cards');
    if (!cards) return;

    var milestones = [
      { icon: '🌟', text: '某位小探险家刚刚解锁了「丛林探险家」徽章！' },
      { icon: '💎', text: '一位冒险家打磨了第30颗宝石，光芒四射！' },
      { icon: '🎯', text: '有小伙伴完成了本周的学习契约，太厉害了！' },
      { icon: '📖', text: '一位探险家读完了第20本非虚构读物！' },
      { icon: '✨', text: '有人产生了第10个思辨火花，思维在发光！' }
    ];

    // 随机选2-3个
    var shuffled = milestones.sort(function () { return Math.random() - 0.5; });
    var selected = shuffled.slice(0, rand(2, 3));

    cards.innerHTML = '';
    selected.forEach(function (m) {
      var card = document.createElement('div');
      card.className = 'milestone-card';
      card.innerHTML = '<div class="milestone-card__icon">' + m.icon + '</div><p class="milestone-card__text">' + m.text + '</p>';
      cards.appendChild(card);
    });
  };

  // 渲染回声广场
  App.renderEchoSquare = function () {
    var container = $('echo-cards');
    if (!container) return;

    var echo = typeof getEchoSquare === 'function' ? getEchoSquare() : { publishedSparks: [] };

    // 显示前3条已发布的火花
    var sparks = echo.publishedSparks || [];
    var displaySparks = sparks.slice(0, 3);

    container.innerHTML = '';
    if (displaySparks.length === 0) {
      container.innerHTML = '<p class="echo-empty">还没有火花，勇敢提交你的思考吧~</p>';
      return;
    }

    var self = this;
    displaySparks.forEach(function (spark) {
      var stars = '';
      for (var i = 0; i < 3; i++) {
        stars += i < spark.sparkLevel ? '⭐' : '☆';
      }
      var card = document.createElement('div');
      card.className = 'echo-card';
      card.innerHTML = '<p class="echo-content">' + spark.content + '</p>' +
        '<div class="echo-meta">' +
        '<span class="echo-stars">' + stars + '</span>' +
        '<span class="echo-author">—— ' + spark.authorHint + '</span>' +
        '<span class="echo-likes">❤️ ' + spark.likes + '</span>' +
        '</div>';
      container.appendChild(card);
    });
  };

  // 渲染激励健康度详情面板
  App.renderMotivationHealthPanel = function () {
    var panel = $('motivation-health-panel');
    var ratingDisplay = $('health-rating-display');
    var chart = $('health-chart');
    var suggestions = $('health-suggestions');
    if (!panel) return;

    var health = typeof getMotivationHealthDetails === 'function' ? getMotivationHealthDetails() : { rating: 'A', details: {}, suggestions: [] };

    // 评级显示
    if (ratingDisplay) {
      var badge = ratingDisplay.querySelector('.health-rating-badge');
      var label = ratingDisplay.querySelector('.health-label');
      if (badge) {
        badge.textContent = health.rating;
        badge.className = 'health-rating-badge rating-' + health.rating.toLowerCase();
      }
      if (label) {
        var labels = { A: '激励状态良好', B: '建议适当调整', C: '需要关注引导' };
        label.textContent = labels[health.rating] || '激励状态良好';
      }
    }

    // 奖励分布柱状图
    if (chart) {
      var d = health.details;
      var exp = d.experienceRatio || 0.5;
      var book = d.booksRatio || 0.1;
      var priv = d.privilegeRatio || 0.15;
      var mat = d.materialRatio2 || 0.25;
      var total = exp + book + priv + mat;

      chart.innerHTML = '' +
        '<div class="health-chart-bar experience" style="height:' + (exp * 100 / total * 60) + 'px" title="体验类 ' + Math.round(exp * 100) + '%"></div>' +
        '<div class="health-chart-bar books" style="height:' + (book * 100 / total * 60) + 'px" title="书籍类 ' + Math.round(book * 100) + '%"></div>' +
        '<div class="health-chart-bar privilege" style="height:' + (priv * 100 / total * 60) + 'px" title="特权类 ' + Math.round(priv * 100) + '%"></div>' +
        '<div class="health-chart-bar material" style="height:' + (mat * 100 / total * 60) + 'px" title="实物类 ' + Math.round(mat * 100) + '%"></div>';

      // 图例
      var legend = document.createElement('div');
      legend.className = 'health-chart-legend';
      legend.innerHTML = '' +
        '<span><span style="width:10px;height:10px;background:var(--success);border-radius:2px;display:inline-block"></span> 体验类</span>' +
        '<span><span style="width:10px;height:10px;background:var(--color-sky-blue);border-radius:2px;display:inline-block"></span> 书籍类</span>' +
        '<span><span style="width:10px;height:10px;background:var(--color-lavender);border-radius:2px;display:inline-block"></span> 特权类</span>' +
        '<span><span style="width:10px;height:10px;background:var(--color-coral);border-radius:2px;display:inline-block"></span> 实物类</span>';
      chart.parentNode.insertBefore(legend, chart.nextSibling);
    }

    // 优化建议
    if (suggestions) {
      suggestions.innerHTML = '';
      (health.suggestions || []).forEach(function (sug) {
        var card = document.createElement('div');
        card.className = 'health-suggestion-card' + (sug.implemented ? ' implemented' : '');
        card.innerHTML = '<p>' + sug.text + '</p>';
        suggestions.appendChild(card);
      });
    }
  };

  App.renderWisdomTree = function () {
    if (this.currentMode !== 'focus') return;
    var tree = D.tree();
    if (!tree) return;

    // 树根
    var roots = $('tree-roots');
    if (roots) {
      var thickness = tree.knowledgeRoots ? tree.knowledgeRoots.thickness : 1;
      var depth = tree.knowledgeRoots ? tree.knowledgeRoots.depth : 1;
      roots.style.setProperty('--root-thickness', thickness);
      roots.style.setProperty('--root-depth', depth);
      roots.style.transform = 'scaleX(' + (0.5 + thickness / 10) + ') scaleY(' + (0.5 + depth / 10) + ')';
    }

    // 树枝
    var branches = $('tree-branches');
    if (branches) {
      var complexity = tree.thinkingBranches ? tree.thinkingBranches.complexity : 1;
      var starlight = tree.thinkingBranches ? tree.thinkingBranches.starlight : 0;
      branches.style.setProperty('--branch-complexity', complexity);
      branches.style.opacity = 0.4 + (complexity / 10) * 0.6;
      if (starlight > 0) {
        branches.style.boxShadow = '0 0 ' + (starlight * 3) + 'px rgba(255, 215, 0, ' + (starlight / 10) + ')';
      }
    }

    // 树叶颜色
    var leaves = $('tree-leaves');
    if (leaves) {
      var leafColor = tree.strategyLeaves ? tree.strategyLeaves.color : 'lightYellow';
      var colorMap = {
        lightYellow: '#E8F5E9',
        emerald: '#66BB6A',
        darkGreen: '#2E7D32'
      };
      leaves.style.backgroundColor = colorMap[leafColor] || '#E8F5E9';
      var gloss = tree.strategyLeaves ? tree.strategyLeaves.gloss : 0;
      leaves.style.filter = 'brightness(' + (1 + gloss * 0.15) + ')';
    }

    // 永久特效
    var effects = $('tree-effects');
    if (effects && tree.permanentEffects) {
      effects.innerHTML = '';
      var ef = tree.permanentEffects;

      // 思维烟花
      if (ef.thoughtFireworks && ef.thoughtFireworks.length > 0) {
        ef.thoughtFireworks.slice(-3).forEach(function (fw) {
          var span = document.createElement('span');
          span.className = 'tree-effect firework';
          span.textContent = '🎆';
          span.title = fw.content || '';
          effects.appendChild(span);
        });
      }

      // 坚韧之花
      if (ef.perseveranceFlowers && ef.perseveranceFlowers.length > 0) {
        ef.perseveranceFlowers.slice(-3).forEach(function (pf) {
          var span = document.createElement('span');
          span.className = 'tree-effect flower';
          span.textContent = '🌸';
          span.title = pf.content || '';
          effects.appendChild(span);
        });
      }

      // 策略之灯
      if (ef.strategyLamps && ef.strategyLamps.length > 0) {
        ef.strategyLamps.slice(-3).forEach(function (sl) {
          var span = document.createElement('span');
          span.className = 'tree-effect lamp';
          span.textContent = '🏮';
          span.title = sl.content || '';
          effects.appendChild(span);
        });
      }
    }
  };

  App.showTreeExplanation = function (e) {
    var target = e.target;
    var tree = D.tree();
    var msg = '';

    if (target.closest('#tree-roots') || target.closest('.tree-roots')) {
      var roots = tree.knowledgeRoots || {};
      msg = '这是知识之根！你完成了 ' + (roots.thickness || 1) + ' 个层级的积累，根基越来越扎实了！继续加油，根系会越来越深。';
    } else if (target.closest('#tree-branches') || target.closest('.tree-branches') || target.closest('.tree-trunk')) {
      var branches = tree.thinkingBranches || {};
      msg = '这是思辨之枝！你的火花数量让树枝分出了 ' + (branches.complexity || 1) + ' 个层级，思维越来越开阔了！';
    } else if (target.closest('#tree-leaves') || target.closest('.tree-leaves')) {
      var leaves = tree.strategyLeaves || {};
      var colorNames = { lightYellow: '浅黄嫩芽', emerald: '翠绿茂叶', darkGreen: '墨绿深叶' };
      msg = '这是策略之叶！叶子变成了' + (colorNames[leaves.color] || '嫩绿') + '，说明你收集的学习策略越来越多！';
    } else if (target.closest('.tree-effect')) {
      var title = target.title || '';
      msg = title || '这是你努力获得的永久特效，会一直留在智慧之树上！';
    } else {
      msg = '这是我的智慧之树，每一片叶子、每一根树枝都记录着你的成长！点击不同部位可以看到详细信息哦~';
    }

    this.sparkyBubble(msg, 4000);
  };

  // =========================================================================
  // 五位一体训练场
  // =========================================================================
  App.switchTrainingTab = function (module) {
    this.currentTrainingModule = module;

    // 更新标签
    var tabs = $$('.training-tab');
    tabs.forEach(function (tab) {
      tab.classList.remove('active');
      if (tab.getAttribute('data-module') === module) tab.classList.add('active');
    });

    // 更新内容
    var modules = $$('.training-module');
    modules.forEach(function (mod) {
      mod.classList.remove('active');
    });
    var target = $('module-' + module);
    if (target) target.classList.add('active');

    // 根据模块推荐策略
    this.suggestStrategy(module);
  };

  // ---- 听力 ----
  App.playAudio = function () {
    var btn = $('btn-play-audio');
    if (!btn) return;
    btn.textContent = '⏸ 播放中...';
    btn.disabled = true;

    // 模拟音频播放进度
    var progress = $1('.audio-progress-fill');
    var time = $1('.audio-time');
    var duration = 90;
    var elapsed = 0;
    var self = this;

    var interval = setInterval(function () {
      elapsed += 1;
      if (progress) progress.style.width = Math.round((elapsed / duration) * 100) + '%';
      if (time) {
        var m = Math.floor(elapsed / 60);
        var s = elapsed % 60;
        time.textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s + ' / 01:30';
      }
      if (elapsed >= duration) {
        clearInterval(interval);
        if (btn) { btn.textContent = '▶ 重新播放'; btn.disabled = false; }
      }
    }, 1000);
  };

  App.handleListeningAnswer = function (btn, correct) {
    var allOpts = $$('#listening-options .option-btn');
    allOpts.forEach(function (o) { o.disabled = true; });

    if (correct) {
      btn.classList.add('correct');
      btn.style.background = 'linear-gradient(135deg, #A5D6A7, #66BB6A)';
      btn.style.boxShadow = '0 0 15px rgba(76, 175, 80, 0.5)';
      btn.style.color = '#fff';
      this.sparkyBubble('太棒了！你听得很认真！', 2000);
      this.updateResonanceDot();

      // 显示思辨问题
      var thinkingPrompt = $1('.thinking-prompt');
      if (thinkingPrompt) {
        thinkingPrompt.style.border = '2px solid var(--color-gold-warm)';
        thinkingPrompt.style.boxShadow = '0 0 10px rgba(255, 179, 71, 0.2)';
      }
    } else {
      // 金色/琥珀色提示，无红色
      btn.style.background = 'linear-gradient(135deg, #FFE082, #FFB347)';
      btn.style.boxShadow = '0 0 12px rgba(255, 179, 71, 0.5)';
      // 高亮正确答案
      allOpts.forEach(function (o) {
        if (o.getAttribute('data-correct') === 'true') {
          o.style.background = 'linear-gradient(135deg, #A5D6A7, #81C784)';
          o.style.boxShadow = '0 0 10px rgba(76, 175, 80, 0.4)';
        }
      });
      this.sparkyBubble('再听一遍试试？注意关键词哦~', 2500);
    }
  };

  // ---- 口语 ----
  App.startRecording = function () {
    var btn = $('btn-record');
    var wave = $('recording-wave');
    if (!btn) return;

    if (this.isRecording) {
      this.stopRecording();
      return;
    }

    this.isRecording = true;
    btn.textContent = '🔴 停止录音';
    btn.classList.add('recording');
    if (wave) show(wave);

    // 获取待跟读句子
    var modelSentence = $('model-sentence');
    var expectedText = modelSentence ? modelSentence.textContent : 'I enjoy reading books about space exploration.';

    // Web Speech API 录音
    var self = this;
    var speechResult = SpeechModule.startListening({
      lang: 'en-US',
      expectedText: expectedText,
      onResult: function (result) {
        console.log('[Speech] 中间结果:', result.transcript);
      },
      onComplete: function (result) {
        // 评分
        var scoreResult = SpeechModule.scorePronunciation(result.transcript, expectedText);
        self.showPronunciationFeedbackWithScore(scoreResult);
      },
      onError: function (error) {
        console.warn('[Speech] 识别失败，启用模拟模式');
        self.showPronunciationFeedback();
      },
      onNoMatch: function () {
        self.sparkyBubble('没有听清楚呢，试试离麦克风近一点~', 2500);
      }
    });

    // 如果是模拟模式（浏览器不支持）
    if (speechResult && speechResult.simulated) {
      this.sparkyBubble('浏览器不支持语音识别，已启用模拟模式~', 2500);
    }

    // 模拟波形动画
    var waveInterval = setInterval(function () {
      if (!self.isRecording) { clearInterval(waveInterval); return; }
      if (wave) {
        wave.style.height = (rand(10, 40)) + 'px';
        wave.style.opacity = 0.5 + Math.random() * 0.5;
      }
    }, 150);

    // 3秒后自动停止
    this._recordingTimer = setTimeout(function () {
      if (self.isRecording) self.stopRecording();
    }, 3000);
  };

  App.stopRecording = function () {
    this.isRecording = false;
    var btn = $('btn-record');
    var wave = $('recording-wave');
    if (btn) {
      btn.textContent = '🎤 开始跟读';
      btn.classList.remove('recording');
    }
    if (wave) { wave.style.height = '0'; hide(wave); }
    if (this._recordingTimer) clearTimeout(this._recordingTimer);

    // 停止语音识别
    SpeechModule.stopListening();

    // 发音反馈
    this.showPronunciationFeedback();
  };

  App.showPronunciationFeedbackWithScore = function (scoreResult) {
    var feedback = $('pronunciation-feedback');
    if (!feedback) return;

    feedback.innerHTML = '';

    scoreResult.feedback.forEach(function (item) {
      var span = document.createElement('span');
      span.className = 'feedback-word ' + (item.status === 'good' ? 'good' : 'improve');
      span.textContent = item.word;
      if (item.hint) {
        span.title = item.hint;
      }
      feedback.appendChild(span);
    });

    // 根据分数显示鼓励
    if (scoreResult.grade === 'excellent') {
      this.sparkyBubble('发音太棒了！🌟 继续保持！', 3000);
      this.showAchievementToast('🎤 发音优秀！');
    } else if (scoreResult.grade === 'good') {
      this.sparkyBubble('很好！再练习一下这几个词~', 2500);
    } else {
      this.sparkyBubble('别灰心！多听几遍再试试~', 2500);
    }
  };

  App.showPronunciationFeedback = function () {
    var feedback = $('pronunciation-feedback');
    if (!feedback) return;

    var words = [
      { text: 'enjoy', quality: 'good' },
      { text: 'reading', quality: 'good' },
      { text: 'exploration', quality: 'improve' }
    ];

    feedback.innerHTML = '';
    words.forEach(function (w) {
      var span = document.createElement('span');
      span.className = 'feedback-word ' + w.quality;
      span.textContent = w.text;
      feedback.appendChild(span);
    });

    feedback.style.animation = 'none';
    feedback.offsetHeight;
    feedback.style.animation = 'fadeIn 0.5s ease';
  };

  App.selectDebateSide = function (btn) {
    var allBtns = $$('.debate-btn');
    allBtns.forEach(function (b) { b.classList.remove('selected'); });
    btn.classList.add('selected');
    this.sparkyBubble('有自己的观点很棒！在下面写下你的理由吧~', 2000);
  };

  // ---- 阅读 ----
  App.switchReadingStep = function (stepIndex) {
    this.currentReadingStep = stepIndex;
    var steps = $$('.circle-step');
    steps.forEach(function (s, i) {
      s.classList.remove('active');
      if (i === stepIndex) s.classList.add('active');
    });

    var content = $('circle-content');
    if (!content) return;

    var stepData = [
      { question: '在阅读之前，猜猜看企鹅为什么不会飞？', placeholder: '写下你的预测...' },
      { question: '读完文章后，用一句话概括企鹅的特点。', placeholder: '写下主旨...' },
      { question: '中国的企鹅和南极的企鹅有什么不同？', placeholder: '比较文化差异...' },
      { question: '你觉得保护企鹅栖息地重要吗？为什么？', placeholder: '写下你的评价...' }
    ];

    var sd = stepData[stepIndex] || stepData[0];
    content.innerHTML = '<p class="circle-question">' + sd.question + '</p><textarea placeholder="' + sd.placeholder + '"></textarea><button class="btn btn-small btn-primary">提交</button>';

    // 绑定提交按钮
    var submitBtn = $1('.btn-primary', content);
    if (submitBtn) {
      var self = this;
      submitBtn.addEventListener('click', function () {
        self.sparkyBubble('你的思考很精彩！继续下一步吧~', 2000);
      });
    }
  };

  // ---- 写作 ----
  App.printTemplate = function () {
    this.sparkyBubble('正在准备打印模板...', 1500);
    setTimeout(function () {
      global.print();
    }, 500);
  };

  // ---- 默写 ----
  App.checkDictation = function () {
    var input = $('dictation-input');
    if (!input || !input.value.trim()) {
      this.sparkyBubble('请输入你听到的单词哦~', 2000);
      return;
    }

    var entered = input.value.trim().toLowerCase();
    var correctWord = 'exploration';

    if (entered === correctWord) {
      this.sparkyBubble('完全正确！拼写很棒！', 2000);
      input.style.borderColor = 'var(--feedback-green)';
      input.style.boxShadow = '0 0 10px rgba(76, 175, 80, 0.3)';
    } else {
      // 琥珀色提示，自动添加到宝石矿场
      input.style.borderColor = 'var(--feedback-soft-amber)';
      this.sparkyBubble('接近了！这个单词已经存入宝石矿场，下次再打磨吧~', 2500);

      // 自动添加到宝石矿场
      if (typeof addGem === 'function') {
        addGem({
          question: '单词拼写: ' + correctWord,
          answer: correctWord,
          userAnswer: entered,
          knowledgePoint: '单词拼写',
          module: 'dictation'
        });
      }
    }
  };

  App.setupDragDrop = function () {
    var sortWords = $$('.sort-word');
    sortWords.forEach(function (word) {
      word.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', this.textContent);
        this.style.opacity = '0.5';
      });
      word.addEventListener('dragend', function () {
        this.style.opacity = '1';
      });
    });

    var zones = $$('.sort-zone');
    zones.forEach(function (zone) {
      zone.addEventListener('dragover', function (e) { e.preventDefault(); });
      zone.addEventListener('drop', function (e) {
        e.preventDefault();
        var word = e.dataTransfer.getData('text/plain');
        var category = this.getAttribute('data-category');
        var correctMap = { adjectives: ['beautiful', 'happy'], nouns: ['elephant', 'teacher'] };

        if (correctMap[category] && correctMap[category].indexOf(word) >= 0) {
          this.style.background = 'rgba(76, 175, 80, 0.2)';
          this.style.boxShadow = '0 0 10px rgba(76, 175, 80, 0.3)';
          App.sparkyBubble('分类正确！' + word + ' 确实是' + (category === 'adjectives' ? '形容词' : '名词') + '！', 2000);
        } else {
          this.style.background = 'rgba(255, 179, 71, 0.2)';
          this.style.boxShadow = '0 0 10px rgba(255, 179, 71, 0.3)';
          App.sparkyBubble('再想想？' + word + ' 应该归到哪一类呢？', 2000);
        }
      });
    });
  };

  // =========================================================================
  // 思辨工坊
  // =========================================================================
  App.renderThinkingPath = function () {
    var path = $('thinking-path');
    if (!path) return;

    var sparkInfo = typeof getSparkLevel === 'function' ? getSparkLevel() : { currentLevel: 2 };
    var currentLevel = sparkInfo.currentLevel || 2;

    var levels = path.querySelectorAll('.path-level');
    var connectors = path.querySelectorAll('.path-connector');

    levels.forEach(function (level, i) {
      var lv = i + 1;
      level.classList.remove('active', 'done');
      var status = level.querySelector('.level-status');
      if (lv < currentLevel) {
        level.classList.add('done');
        if (status) { status.textContent = '✓'; status.className = 'level-status done'; }
      } else if (lv === currentLevel) {
        level.classList.add('active');
        if (status) { status.textContent = '▶'; status.className = 'level-status current'; }
      } else {
        if (status) { status.textContent = '🔒'; status.className = 'level-status locked'; }
      }
    });

    connectors.forEach(function (conn, i) {
      conn.classList.remove('done');
      if (i + 1 < currentLevel) conn.classList.add('done');
    });

    // 更新层级徽章
    var badge = $('spark-level-badge');
    if (badge) {
      var levelNames = ['', 'L1 事实提取', 'L2 因果推理', 'L3 归纳总结', 'L4 对比辨析', 'L5 批判表达', 'L6 假设创新'];
      badge.textContent = '当前层级：' + (levelNames[currentLevel] || 'L2 因果推理');
    }
  };

  App.renderThinkingExercise = function () {
    // 砖块推理练习已内嵌在HTML中，无需重新渲染
    // 重置结果区域
    var result = $('spark-result');
    if (result) result.style.opacity = '0.5';
  };

  App.submitSpark = function () {
    var inputs = $$('#brick-inputs .brick-input');
    var reasons = [];
    inputs.forEach(function (inp) {
      if (inp.value.trim()) reasons.push(inp.value.trim());
    });

    if (reasons.length === 0) {
      this.sparkyBubble('试着写一个原因吧，哪怕一句话也行！', 2000);
      return;
    }

    // 评估火花等级
    var sparkLevel = 1;
    if (reasons.length >= 3) {
      sparkLevel = 3;
    } else if (reasons.length >= 2) {
      sparkLevel = 2;
    }

    // 保存火花
    if (typeof addSpark === 'function') {
      addSpark({
        question: '体育课改在室内的原因',
        answer: reasons.join('；'),
        sparkLevel: sparkLevel,
        module: 'thinking',
        anonymous: false
      });
    }

    // 更新火花显示
    var result = $('spark-result');
    if (result) {
      result.style.opacity = '1';
      result.style.animation = 'none';
      result.offsetHeight;
      result.style.animation = 'fadeIn 0.5s ease';

      var stars = result.querySelectorAll('.spark-star');
      stars.forEach(function (star, i) {
        if (i < sparkLevel) {
          star.classList.remove('dim');
          star.style.color = '#FFD700';
          star.style.textShadow = '0 0 8px rgba(255, 215, 0, 0.6)';
        } else {
          star.classList.add('dim');
        }
      });

      var comment = result.querySelector('.spark-comment');
      if (comment) {
        var comments = {
          1: '有明确观点！试着补充更多理由让火花更亮吧~',
          2: '观点+理由，很棒！再想想还有没有其他角度？',
          3: '观点完整、论据充分！你的火花达到了三星！可以分享到回声广场~'
        };
        comment.textContent = comments[sparkLevel] || '';
      }
    }

    // 更新智慧之树
    if (typeof updateWisdomTreeThinkingBranches === 'function') {
      updateWisdomTreeThinkingBranches();
    }
    if (typeof addThoughtFirework === 'function') {
      addThoughtFirework('思辨火花 Lv.' + sparkLevel);
    }

    this.updateCoinDisplay();
    this.showAchievementToast('✨ 产生了' + sparkLevel + '星火花！');
    this.sparkyBubble(sparkLevel === 3 ? '三星火花！太厉害了！可以分享到回声广场哦~' : '火花产生了！继续加油让它更亮吧~', 2500);
  };

  App.shareToEcho = function () {
    // 获取当前火花内容
    var sparkResult = $('spark-result');
    var contentEl = sparkResult ? sparkResult.querySelector('.spark-comment') : null;
    var content = contentEl ? contentEl.textContent : '';
    var sparkLevel = 2; // 从火花结果中获取

    // 添加到回声广场审核队列
    if (typeof addEchoSubmission === 'function') {
      addEchoSubmission('spark_' + Date.now(), content, sparkLevel);
      this.sparkyBubble('正在提交审核...', 1500);
      setTimeout(function () {
        App.sparkyBubble('投稿成功！审核通过后会展示在回声广场~', 3000);
        App.showAchievementToast('📮 已提交审核');
      }, 1500);
    } else {
      // 模拟模式
      this.sparkyBubble('正在匿名投稿到回声广场...', 1500);
      setTimeout(function () {
        App.sparkyBubble('投稿成功！你的思考会帮助其他探险家~', 2500);
        App.showAchievementToast('📮 已匿名投稿至回声广场');
      }, 1500);
    }
  };

  App.renderSparkArchive = function () {
    var timeline = $('spark-timeline');
    if (!timeline) return;

    var sparks = D.sparks();
    if (sparks.length === 0) {
      timeline.innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:2rem;">还没有思辨火花记录，去思辨工坊产生第一个火花吧！</p>';
      return;
    }

    timeline.innerHTML = '';
    sparks.slice().reverse().slice(0, 10).forEach(function (spark) {
      var entry = document.createElement('div');
      entry.className = 'spark-entry';
      var starStr = '';
      for (var i = 0; i < 3; i++) { starStr += i < spark.sparkLevel ? '⭐' : '☆'; }
      entry.innerHTML = '<div class="spark-entry-date">' + spark.date + '</div>' +
        '<div class="spark-entry-stars">' + starStr + '</div>' +
        '<div class="spark-entry-question">' + spark.question + '</div>' +
        '<div class="spark-entry-answer">' + spark.answer + '</div>';
      timeline.appendChild(entry);
    });
  };

  // =========================================================================
  // 元认知
  // =========================================================================
  App.renderDailyReflection = function () {
    // 检查今天是否已完成
    var todayReflection = typeof getTodayReflection === 'function' ? getTodayReflection() : null;
    if (todayReflection) {
      var card = $1('.reflection-card');
      if (card) {
        card.innerHTML = '<div style="text-align:center;padding:2rem;"><p style="font-size:1.5rem;">🌟</p><p>今天的反思已完成！</p><p style="color:var(--text-tertiary);">明天再来聊聊吧~</p></div>';
      }
    }
  };

  App.selectReflectionOption = function (option) {
    var parent = option.parentElement;
    if (parent) {
      var siblings = parent.querySelectorAll('.reflection-option');
      siblings.forEach(function (s) { s.classList.remove('reflection-option--selected'); });
    }
    option.classList.add('reflection-option--selected');
  };

  App.saveReflection = function () {
    var selectedOptions = $$('.reflection-option--selected');
    var answers = [];
    selectedOptions.forEach(function (opt) { answers.push(opt.getAttribute('data-value')); });

    var textInput = $1('.reflection-input');
    if (textInput && textInput.value.trim()) {
      answers.push(textInput.value.trim());
    }

    if (answers.length === 0) {
      this.sparkyBubble('至少选一个选项吧~', 2000);
      return;
    }

    if (typeof saveDailyReflection === 'function') {
      saveDailyReflection(answers);
    }

    this.sparkyBubble('反思已保存！你又进步了一点点~', 2500);
    this.showAchievementToast('🧠 反思已保存');

    // 更新策略博物馆
    this.renderStrategyMuseum();
    this.renderWisdomTree();
  };

  App.renderStrategyMuseum = function (filter) {
    var cards = $('museum-cards');
    if (!cards) return;
    var f = filter || this.currentMuseumFilter || 'all';

    var strategies = typeof getStrategies === 'function' ? getStrategies() : [];
    if (f !== 'all') {
      strategies = strategies.filter(function (s) { return s.module === f; });
    }

    if (strategies.length === 0) {
      cards.innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:2rem;">还没有收集到策略，完成反思后会出现在这里！</p>';
      return;
    }

    cards.innerHTML = '';
    strategies.slice().reverse().slice(0, 8).forEach(function (strategy) {
      var card = document.createElement('div');
      card.className = 'museum-card';
      card.innerHTML = '<div class="museum-card__module">' + strategy.module + '</div>' +
        '<div class="museum-card__strategy">' + strategy.strategy + '</div>' +
        '<div class="museum-card__context">' + strategy.context + '</div>';
      cards.appendChild(card);
    });
  };

  App.suggestStrategy = function (module) {
    var suggestion = $('strategy-suggestion');
    if (!suggestion) return;

    if (typeof suggestStrategy === 'function') {
      var rec = suggestStrategy(module);
      if (rec && rec.strategy) {
        var el = $('suggested-strategy');
        if (el) el.textContent = rec.strategy;
        show(suggestion);
      }
    }
  };

  App.renderWeeklyContract = function () {
    var contract = typeof getWeeklyContract === 'function' ? getWeeklyContract() : null;
    if (!contract) return;

    this.contractSigned = true;
    var target = $('contract-target');
    if (target) target.textContent = contract.goal || '完成学习任务';

    var status = $('contract-status');
    var actions = $1('.contract-signature');
    if (status) show(status);
    if (actions) hide(actions);

    this.renderContractProgress();
  };

  App.signContract = function () {
    var nameInput = $('contract-name');
    var name = nameInput ? nameInput.value.trim() : '';

    if (!name) {
      this.sparkyBubble('签上你的名字吧，这是我们的约定！', 2000);
      return;
    }

    if (typeof signContract === 'function') {
      signContract('完成 5 次阅读训练');
    }

    this.contractSigned = true;
    var actions = $1('.contract-signature');
    var status = $('contract-status');
    if (actions) hide(actions);
    if (status) show(status);

    this.sparkyBubble('契约签署成功！' + name + '，我们一起加油吧！', 3000);
    this.showAchievementToast('📜 学习契约已签署');
    this.renderContractProgress();
  };

  App.renderContractProgress = function () {
    var fill = $1('.contract-progress-fill');
    var text = $1('.contract-progress-text');
    if (!fill || !text) return;

    var contract = typeof getWeeklyContract === 'function' ? getWeeklyContract() : null;
    var checkIns = contract ? contract.checkIns.length : 3;
    var total = 5;
    var pct = Math.round((checkIns / total) * 100);

    fill.style.width = pct + '%';
    text.textContent = checkIns + '/' + total + ' 已完成';
  };

  App.generateContractPoster = function () {
    this.sparkyBubble('正在生成契约海报...', 1500);
    setTimeout(function () {
      App.sparkyBubble('海报已生成！可以截图保存哦~', 2500);
      App.showAchievementToast('📸 契约海报已生成');
    }, 1500);
  };

  // =========================================================================
  // 宝石矿场
  // =========================================================================
  App.renderGemGrid = function (filter) {
    var grid = $('gem-grid');
    if (!grid) return;
    var f = filter || this.currentGemFilter || 'all';

    var gems = D.gems();
    if (f !== 'all') {
      gems = gems.filter(function (g) { return g.module === f; });
    }

    // 更新统计
    var unpolished = gems.filter(function (g) { return !g.polished; }).length;
    var polished = gems.filter(function (g) { return g.polished; }).length;
    var unpolishedEl = $('gem-unpolished-count');
    var polishedEl = $('gem-polished-count');
    if (unpolishedEl) unpolishedEl.textContent = unpolished;
    if (polishedEl) polishedEl.textContent = polished;

    if (gems.length === 0) {
      grid.innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:2rem;">还没有宝石，做错的题目会自动变成宝石哦~</p>';
      return;
    }

    grid.innerHTML = '';
    gems.forEach(function (gem) {
      var card = document.createElement('div');
      card.className = 'gem-card';
      if (gem.polished) {
        card.classList.add('gem-card--polished');
      } else if (gem.masteryLevel > 0) {
        card.classList.add('gem-card--polishing');
      } else {
        card.classList.add('gem-card--rough');
      }

      var icon = document.createElement('div');
      icon.className = 'gem-card__icon';
      if (gem.polished) {
        icon.textContent = '💎';
      } else if (gem.masteryLevel > 0) {
        icon.textContent = '🔶';
      } else {
        icon.textContent = '🪨';
      }

      var category = document.createElement('span');
      category.className = 'gem-card__category';
      category.textContent = gem.module;

      var label = document.createElement('div');
      label.className = 'gem-card__label';
      label.textContent = gem.knowledgePoint || '未知知识点';

      card.appendChild(icon);
      card.appendChild(category);
      card.appendChild(label);

      if (!gem.polished) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function () {
          App.openGemPolish(gem.id);
        });
      }

      grid.appendChild(card);
    });
  };

  App.openGemPolish = function (gemId) {
    var gems = D.gems();
    var gem = gems.find(function (g) { return g.id === gemId; });
    if (!gem || gem.polished) return;

    this.currentPolishGemId = gemId;
    var modal = $('gem-polish-modal');
    var question = $('gem-question');
    var input = $('gem-answer-input');
    var hint = $('gem-hint');
    var animation = $('gem-animation');

    if (question) question.textContent = gem.question;
    if (input) { input.value = ''; input.disabled = false; }
    if (hint) { hint.textContent = ''; hide(hint); }
    if (animation) animation.innerHTML = '💎';

    show(modal);
    if (input) setTimeout(function () { input.focus(); }, 300);
  };

  App.submitGemAnswer = function () {
    var gemId = this.currentPolishGemId;
    if (!gemId) return;

    var input = $('gem-answer-input');
    var answer = input ? input.value.trim() : '';
    if (!answer) {
      this.sparkyBubble('请输入你的答案哦~', 1500);
      return;
    }

    var gems = D.gems();
    var gem = gems.find(function (g) { return g.id === gemId; });
    if (!gem) return;

    var isCorrect = answer.toUpperCase() === (gem.answer || '').toUpperCase();

    if (isCorrect) {
      // 正确 → 打磨成功
      if (typeof polishGem === 'function') {
        polishGem(gemId);
      }

      // Lottie 宝石抛光动画
      App.Lottie.playGemPolish(function () {
        App.sparkyBubble('宝石打磨完成！闪闪发光！', 2500);
        App.showAchievementToast('💎 宝石打磨成功！+3金币');
        hide($('gem-polish-modal'));
      });

      // 金币奖励
      App.updateCoinDisplay();

      // 关闭弹窗
      setTimeout(function () {
        hide($('gem-polish-modal'));
        App.renderGemGrid();
      }, 1500);
    } else {
      // 错误 → 温和提示
      var hint = $('gem-hint');
      if (hint) {
        hint.textContent = '再想想？试着回忆一下这个知识点...';
        show(hint);
      }
      App.sparkyBubble('差一点点！再想想看？', 2000);
    }
  };

  App.polishAll = function () {
    var gems = D.gems();
    var unpolished = gems.filter(function (g) { return !g.polished; });

    if (unpolished.length === 0) {
      this.sparkyBubble('今天没有需要打磨的宝石了，太棒了！', 2500);
      return;
    }

    this.gemPolishQueue = unpolished.map(function (g) { return g.id; });
    this.sparkyBubble('开始打磨 ' + unpolished.length + ' 颗宝石！', 2000);
    this.processNextGem();
  };

  App.processNextGem = function () {
    if (this.gemPolishQueue.length === 0) {
      this.sparkyBubble('全部打磨完成！你真是宝石大师！', 2500);
      this.renderGemGrid();
      return;
    }
    var gemId = this.gemPolishQueue.shift();
    this.openGemPolish(gemId);
  };

  // =========================================================================
  // 心愿兑换
  // =========================================================================
  App.renderWishList = function () {
    var list = $('wish-list');
    if (!list) return;

    var wishData = D.wish();
    var items = wishData.wishItems || [];
    var coins = D.coins();

    list.innerHTML = '';
    items.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'wish-card';

      // 体验/特权类标记小太阳
      if (item.category === '体验类' || item.category === '特权类') {
        card.classList.add('wish-card--recommended');
      }

      var canAfford = coins >= item.coinPrice;
      if (!canAfford) card.classList.add('wish-card--locked');

      var typeIcon = { '体验类': '🌟', '特权类': '👑', '实物类': '🎁' };
      var icon = typeIcon[item.category] || '🎁';

      card.innerHTML = '<div class="wish-card__icon">' + icon + '</div>' +
        '<div class="wish-card__type wish-card__type--' + (item.category === '体验类' ? 'experience' : item.category === '特权类' ? 'privilege' : 'material') + '">' +
        (item.category === '体验类' || item.category === '特权类' ? '☀️ ' : '') + item.category + '</div>' +
        '<div class="wish-card__name">' + item.name + '</div>' +
        '<div class="wish-card__desc">' + (item.description || '') + '</div>' +
        '<div class="wish-card__price"><span class="wish-card__price-amount">' + item.coinPrice + '</span> 金币</div>';

      if (item.cooldown && item.cooldownDays) {
        var cooldownEl = document.createElement('div');
        cooldownEl.className = 'wish-card__cooldown';
        cooldownEl.textContent = '冷却: ' + item.cooldownDays + '天';
        card.appendChild(cooldownEl);
      }

      if (canAfford) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function () {
          App.requestExchange(item.id);
        });
      }

      list.appendChild(card);
    });
  };

  App.requestExchange = function (wishId) {
    var item = typeof getWishById === 'function' ? getWishById(wishId) : null;
    if (!item) return;

    var coins = D.coins();
    if (coins < item.coinPrice) {
      this.sparkyBubble('金币还不够哦，继续加油赚金币吧！', 2500);
      return;
    }

    // 显示确认
    var confirmed = confirm('确定要用 ' + item.coinPrice + ' 金币兑换「' + item.name + '」吗？');
    if (!confirmed) return;

    if (typeof requestExchange === 'function') {
      var result = requestExchange(wishId);
      if (result && result.success) {
        this.confirmExchange(item);
      } else {
        this.sparkyBubble(result && result.reason ? result.reason : '兑换失败，请稍后再试', 2500);
      }
    } else {
      this.confirmExchange(item);
    }
  };

  App.confirmExchange = function (item) {
    this.updateCoinDisplay();
    this.renderWishList();

    // 成功弹窗
    var modal = $('wish-success-modal');
    var text = $('wish-success-text');
    if (modal && text) {
      text.textContent = '你成功兑换了「' + item.name + '」！';
      show(modal);

      // 五彩纸屑效果
      var confetti = $1('.confetti-container');
      if (confetti) {
        confetti.innerHTML = '';
        // Lottie 五彩纸屑动画
        App.Lottie.playConfetti(function () {
          confetti.innerHTML = '';
        });
      }
    }

    this.sparkyBubble('愿望成真！' + item.name + ' 已兑换！', 3000);
    this.showAchievementToast('🎉 愿望成真！');
    this.renderMotivationHealth();
  };

  App.generateWishPoster = function () {
    this.sparkyBubble('正在生成愿望成真纪念海报...', 1500);
    setTimeout(function () {
      App.sparkyBubble('海报已生成！可以截图保存哦~', 2500);
      App.showAchievementToast('📸 纪念海报已生成');
    }, 1500);
  };

  App.renderMotivationHealth = function () {
    var health = $('motivation-health');
    if (!health) return;

    var rating = typeof getMotivationHealth === 'function' ? getMotivationHealth() : 'B';
    var ratingEl = $1('.health-rating', health);
    if (ratingEl) ratingEl.textContent = rating;
    health.setAttribute('data-rating', rating);

    var colors = { A: '#4CAF50', B: '#FF9800', C: '#FF5722' };
    if (ratingEl) ratingEl.style.color = colors[rating] || '#FF9800';
  };

  // =========================================================================
  // 成就徽章
  // =========================================================================
  App.renderBadges = function () {
    var badges = D.badges();
    var categories = {
      perseverance: { el: $('badge-persistence'), name: '坚持类' },
      ability: { el: $('badge-ability'), name: '能力类' },
      thinking: { el: $('badge-thinking'), name: '思维合作类' },
      metacognition: { el: $('badge-metacog'), name: '元认知类' }
    };

    Object.keys(categories).forEach(function (cat) {
      var container = categories[cat].el;
      if (!container) return;
      container.innerHTML = '';

      var catBadges = badges.filter(function (b) { return b.category === cat; });
      catBadges.forEach(function (badge) {
        var card = document.createElement('div');
        card.className = 'badge-card';
        if (!badge.unlocked) card.classList.add('badge-card--locked');

        card.innerHTML = '<div class="badge-card__icon">' + (badge.unlocked ? badge.icon : '🔒') + '</div>' +
          '<div class="badge-card__name">' + badge.name + '</div>' +
          '<div class="badge-card__desc">' + badge.description + '</div>';

        if (badge.unlocked && badge.unlockedDate) {
          var date = document.createElement('div');
          date.className = 'badge-card__date';
          date.textContent = badge.unlockedDate;
          card.appendChild(date);
        }

        container.appendChild(card);
      });
    });
  };

  App.checkNewBadges = function () {
    if (typeof checkAndAwardBadges === 'function') {
      var newlyAwarded = checkAndAwardBadges();
      if (newlyAwarded && newlyAwarded.length > 0) {
        this.achievementQueue = newlyAwarded;
        this.processNextAchievement();
      }
    }
  };

  App.processNextAchievement = function () {
    if (this.achievementQueue.length === 0) return;
    var badge = this.achievementQueue.shift();
    this.showBadgeUnlock(badge);
  };

  App.showBadgeUnlock = function (badge) {
    var modal = $('badge-unlock-modal');
    var icon = $('unlock-badge-icon');
    var name = $('unlock-badge-name');
    var desc = $('unlock-badge-desc');

    if (!modal) return;

    if (icon) icon.textContent = badge.icon || '🏅';
    if (name) name.textContent = badge.name || '';
    if (desc) desc.textContent = badge.description || '';

    show(modal);

    // Lottie 徽章解锁动画
    var self = this;
    this.Lottie.playBadgeUnlock(function () {
      // 动画完成后持续发光
      if (icon) {
        icon.style.animation = 'none';
        icon.offsetHeight;
        icon.style.animation = 'badgeGlow 1.5s ease infinite';
      }
    });

    this.showAchievementToast('🏅 解锁新徽章：' + badge.name);
    this.sparkyBubble('太厉害了！你解锁了「' + badge.name + '」徽章！', 3000);
  };

  App.showAchievementToast = function (message) {
    var toast = $('achievement-toast');
    var text = $('achievement-toast-text');
    if (!toast || !text) return;

    text.textContent = message;
    show(toast);
    toast.style.animation = 'none';
    toast.offsetHeight;
    toast.style.animation = 'toastIn 0.4s ease';

    setTimeout(function () {
      hide(toast);
    }, 3000);
  };

  // =========================================================================
  // 国际通行证
  // =========================================================================
  App.renderPassportFragments = function () {
    var fragments = $$('.fragment');
    var passport = D.passport();
    if (!passport) return;

    // 更新碎片状态
    var collectedCount = 0;
    fragments.forEach(function (frag) {
      var id = frag.getAttribute('data-id');
      // 根据护照数据判断是否收集
      if (id === '1') {
        var listening = passport.puzzlePieces && passport.puzzlePieces.listening;
        if (listening && listening.collected > 0) { frag.classList.add('collected'); collectedCount++; }
      } else if (id === '2') {
        var speaking = passport.puzzlePieces && passport.puzzlePieces.speaking;
        if (speaking && speaking.collected > 0) { frag.classList.add('collected'); collectedCount++; }
      } else if (id === '3') {
        var reading = passport.puzzlePieces && passport.puzzlePieces.reading;
        if (reading && reading.collected > 0) { frag.classList.add('collected'); collectedCount++; }
      } else if (id === '4') {
        var writing = passport.puzzlePieces && passport.puzzlePieces.writing;
        if (writing && writing.collected > 0) { frag.classList.add('collected'); collectedCount++; }
      } else if (id === '5') {
        var culture = passport.puzzlePieces && passport.puzzlePieces.culture;
        if (culture && culture.collected > 0) { frag.classList.add('collected'); collectedCount++; }
      }
    });

    var pct = Math.round((collectedCount / 5) * 100);
    var fill = $('passport-progress-fill');
    var text = $('passport-progress-text');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = collectedCount + '/5 碎片已收集';
  };

  App.renderKETEggs = function () {
    // KET 彩蛋题已内嵌在HTML中
  };

  App.handleKETEggAnswer = function (btn, correct) {
    var allOpts = $$('.easter-egg-options .option-btn');
    allOpts.forEach(function (o) { o.disabled = true; });

    if (correct) {
      btn.style.background = 'linear-gradient(135deg, #A5D6A7, #66BB6A)';
      btn.style.boxShadow = '0 0 15px rgba(76, 175, 80, 0.5)';
      btn.style.color = '#fff';

      // 收集碎片
      if (typeof addPuzzlePiece === 'function') {
        addPuzzlePiece('reading');
      }

      App.sparkyBubble('答对了！你收集到了一枚通行证碎片！', 3000);
      App.showAchievementToast('🌍 收集到通行证碎片！');
      App.renderPassportFragments();
    } else {
      btn.style.background = 'linear-gradient(135deg, #FFE082, #FFB347)';
      allOpts.forEach(function (o) {
        if (o.getAttribute('data-correct') === 'true') {
          o.style.background = 'linear-gradient(135deg, #A5D6A7, #81C784)';
        }
      });
      App.sparkyBubble('再想想？明天还有新的彩蛋题哦~', 2500);
    }
  };

  // =========================================================================
  // 设置
  // =========================================================================
  App.renderSettings = function () {
    // 同步当前设置到UI
    var html = document.documentElement;
    var theme = html.getAttribute('data-theme') || 'light';
    var eyeProtect = html.getAttribute('data-eye-protect') || 'on';
    var fontSize = html.getAttribute('data-font-size') || 'medium';

    var toggleDark = $('toggle-dark');
    if (toggleDark) toggleDark.checked = (theme === 'dark');

    var toggleEye = $('toggle-eye');
    if (toggleEye) toggleEye.checked = (eyeProtect === 'on');

    // 字体大小按钮
    var fontBtns = $$('.btn-font-size');
    fontBtns.forEach(function (btn) {
      btn.classList.remove('active');
      if (btn.getAttribute('data-size') === fontSize) btn.classList.add('active');
    });

    // 数据管理
    var backupSize = document.getElementById('data-backup-size');
    if (backupSize && typeof DataBackup !== 'undefined') {
      var size = DataBackup.getBackupSize();
      backupSize.textContent = size.kb + ' KB';
    }

    var btnExport = document.getElementById('btn-export-data');
    if (btnExport && !btnExport._bound) {
      btnExport._bound = true;
      btnExport.addEventListener('click', function() {
        if (typeof DataBackup !== 'undefined') {
          DataBackup.exportAll();
        }
      });
    }

    var fileImport = document.getElementById('file-import-data');
    if (fileImport && !fileImport._bound) {
      fileImport._bound = true;
      fileImport.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var resultDiv = document.getElementById('import-result');
        if (typeof DataBackup !== 'undefined') {
          DataBackup.importFromFile(file).then(function(result) {
            if (resultDiv) {
              resultDiv.classList.remove('hidden');
              resultDiv.style.background = '#e8f5e9';
              resultDiv.textContent = '导入成功！恢复 ' + result.restored + ' 条数据';
            }
            // 刷新页面
            setTimeout(function() { location.reload(); }, 2000);
          }).catch(function(err) {
            if (resultDiv) {
              resultDiv.classList.remove('hidden');
              resultDiv.style.background = '#ffebee';
              resultDiv.textContent = '导入失败: ' + err.message;
            }
          });
        }
      });
    }

    // 存储用量
    if (typeof OfflineQuestionBankPreloader !== 'undefined') {
      var quotaEl = document.getElementById('storage-quota');
      if (quotaEl) {
        OfflineQuestionBankPreloader.checkQuota().then(function(q) {
          quotaEl.textContent = q.usageMB + ' / ' + q.quotaMB + ' MB (' + q.percent + '%)';
          if (q.percent > 80) {
            quotaEl.style.color = '#f44336';
          }
        });
      }
    }
  };

  // =========================================================================
  // 错题处理
  // =========================================================================
  App.handleWrongAnswerCorrect = function (id) {
    if (typeof WrongAnswerTracker !== 'undefined') {
      WrongAnswerTracker.recordCorrect(id);
      this.sparkyBubble('太棒了！这道题已标记为掌握 ✅', 2000);
      if (typeof AchievementEffects !== 'undefined') {
        AchievementEffects.confetti({ count: 30 });
      }
      this.renderWrongBook();
    }
  };

  App.handleWrongAnswerAgain = function (id) {
    if (typeof WrongAnswerTracker !== 'undefined') {
      var wrongs = WrongAnswerTracker.getAll();
      var entry = null;
      for (var i = 0; i < wrongs.length; i++) {
        if (wrongs[i].id === id) { entry = wrongs[i]; break; }
      }
      if (entry) {
        WrongAnswerTracker.record(entry);
        this.sparkyBubble('没关系，过一会儿再试试！💪', 2000);
      }
    }
  };

  /** 渲染错题本 */
  App.renderWrongBook = function () {
    var container = document.getElementById('wrong-answer-list');
    if (!container) return;

    if (typeof WrongAnswerTracker === 'undefined' || typeof AIWrongAnswerQA === 'undefined') {
      container.innerHTML = '<div class="empty-state"><p>错题系统加载中...</p></div>';
      return;
    }

    var wrongs = WrongAnswerTracker.getAll();
    var stats = WrongAnswerTracker.getStats();

    var waActive = document.getElementById('wa-active');
    var waDue = document.getElementById('wa-due');
    var waMastered = document.getElementById('wa-mastered');
    if (waActive) waActive.textContent = stats.active;
    if (waDue) waDue.textContent = stats.dueNow;
    if (waMastered) waMastered.textContent = stats.mastered;

    if (wrongs.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="icon">📝</div><p>还没有错题记录</p><p style="font-size:11px;">完成训练后，答错的题目会自动出现在这里</p></div>';
      return;
    }

    // 优先显示待复习的
    var due = WrongAnswerTracker.getDueReviews();
    var dueIds = {};
    due.forEach(function (d) { dueIds[d.id] = true; });

    var sorted = wrongs.sort(function (a, b) {
      // 待复习的优先
      if (dueIds[a.id] && !dueIds[b.id]) return -1;
      if (!dueIds[a.id] && dueIds[b.id]) return 1;
      // 然后按最后错误时间降序
      return (b.lastWrong || 0) - (a.lastWrong || 0);
    });

    var html = '';
    sorted.forEach(function (entry) {
      html += AIWrongAnswerQA.renderReviewHTML(entry);
    });
    container.innerHTML = html;
  };

  /** 清空错题本 */
  App.clearWrongBook = function () {
    if (confirm('确定要清空全部错题记录吗？此操作不可恢复。')) {
      if (typeof WrongAnswerTracker !== 'undefined') {
        WrongAnswerTracker.clearAll();
        this.renderWrongBook();
        this.sparkyBubble('错题本已清空', 2000);
      }
    }
  };

  /** 渲染错题花园 */
  App.renderGardenView = function () {
    var container = document.getElementById('view-garden');
    if (!container) return;
    if (typeof WrongGarden !== 'undefined') {
      var grid = document.getElementById('garden-grid');
      var empty = document.getElementById('garden-empty');
      if (grid) { grid.innerHTML = WrongGarden.renderGarden(); }
      WrongGarden.bindClick('garden-grid');
      // 更新空状态显示
      if (empty) {
        var hasPlants = grid && grid.innerHTML && grid.innerHTML.indexOf('garden-plant') !== -1;
        empty.style.display = hasPlants ? 'none' : 'block';
      }
    }
  };

  /** 渲染诊断引擎 */
  App.renderDiagnosticView = function () {
    var container = document.getElementById('view-diagnostic');
    if (!container) return;
    if (typeof DiagnosticEngine !== 'undefined') {
      var scores = DiagnosticEngine.collectScores();
      // 更新五维进度条（保留原有 HTML 结构）
      var dimMap = { listening: 'dim-hearing', speaking: 'dim-speaking', reading: 'dim-reading', writing: 'dim-writing', dictation: 'dim-dictation' };
      Object.keys(dimMap).forEach(function (dim) {
        var el = document.getElementById(dimMap[dim]);
        if (el) { el.style.width = (scores[dim] || 0) + '%'; el.textContent = (scores[dim] || 0) + '分'; }
      });
      // 更新诊断结果区
      var resultDiv = document.getElementById('diagnostic-result');
      if (resultDiv) {
        resultDiv.style.display = 'block';
        resultDiv.innerHTML = '<h3>📊 诊断结果</h3>' +
          '<div class="radar-container">' + DiagnosticEngine.renderRadar('radar', scores) + '</div>' +
          DiagnosticEngine.renderWeakness(scores) +
          DiagnosticEngine.renderTimeline();
      }
      // ==== NEW: 热力图 Tab ====
      var heatmapDiv = document.getElementById('diagnostic-heatmap');
      if (heatmapDiv && typeof KnowledgeHeatmap !== 'undefined') {
        var heatmapHtml = KnowledgeHeatmap.renderHeatmap();

        // 最薄弱知识点
        var weakest = KnowledgeHeatmap.getWeakestPoints(5);
        if (weakest.length > 0) {
          heatmapHtml += '<div class="diagnostic-weakpoints"><h4>🎯 最薄弱知识点</h4>';
          weakest.forEach(function (wp, idx) {
            var pct = Math.round(wp.avgMastery * 100);
            var color = pct <= 30 ? '#E74C3C' : (pct <= 60 ? '#F5A623' : '#FFD700');
            heatmapHtml += '<div class="weakpoint-item" style="padding:8px;margin-bottom:6px;background:' + color + '15;border-left:3px solid ' + color + ';border-radius:4px;">';
            heatmapHtml += '<strong>' + wp.knowledgePoint + '</strong> — 掌握度 ' + pct + '%';
            heatmapHtml += '<div style="font-size:11px;color:#666;margin-top:2px;">建议：针对该知识点多做专项练习，特别关注薄弱维度。</div>';
            heatmapHtml += '</div>';
          });
          heatmapHtml += '</div>';
        }

        // 技能差距
        var skillGaps = [];
        DiagnosticEngine.DIMENSIONS.forEach(function (dim) {
          skillGaps.push(KnowledgeHeatmap.getSkillGap(dim));
        });
        skillGaps.sort(function (a, b) { return a.averageMastery - b.averageMastery; });
        if (skillGaps.length > 0) {
          heatmapHtml += '<div class="diagnostic-skillgaps"><h4>📉 技能差距</h4>';
          skillGaps.forEach(function (gap) {
            var pct = Math.round(gap.averageMastery * 100);
            var color = pct <= 30 ? '#E74C3C' : (pct <= 60 ? '#F5A623' : '#27AE60');
            heatmapHtml += '<div class="skillgap-item" style="padding:8px;margin-bottom:6px;background:' + color + '15;border-left:3px solid ' + color + ';border-radius:4px;">';
            heatmapHtml += '<strong>' + gap.skillLabel + '</strong> — 平均掌握度 ' + pct + '%';
            if (gap.weakestPoints && gap.weakestPoints.length > 0) {
              heatmapHtml += '<div style="font-size:11px;color:#666;margin-top:2px;">建议加强：' + gap.weakestPoints.map(function (wp) { return wp.knowledgePoint; }).join('、') + '</div>';
            }
            heatmapHtml += '</div>';
          });
          heatmapHtml += '</div>';
        }

        heatmapDiv.innerHTML = heatmapHtml;
      }
      // 首次进入自动触发诊断
      var hasHistory = false;
      Object.keys(scores).forEach(function(k) { if (scores[k] > 0) hasHistory = true; });
      if (!hasHistory && typeof App.startDiagnostic === 'function') {
        setTimeout(function() { App.startDiagnostic(); }, 800);
      }
    }
  };

  /** 渲染知识测验 */
  App.renderMiniQuiz = function () {
    var container = document.getElementById('view-quiz');
    if (!container) return;
    var quiz = this._generateQuiz();
    var questionsEl = document.getElementById('quiz-questions');
    var resultEl = document.getElementById('quiz-result');
    if (questionsEl) {
      questionsEl.innerHTML = '<div class="mini-quiz-container">' +
        '<div class="mini-quiz-header"><span class="mini-quiz-title">' + quiz.question + '</span><span class="mini-quiz-tag" style="background:#4A90D9;">' + (quiz.type || 'vocabulary') + '</span></div>' +
        '<div class="mini-quiz-options">' +
        quiz.options.map(function (opt, i) {
          return '<div class="mini-quiz-option" data-index="' + i + '">' + opt + '</div>';
        }).join('') +
        '</div>' +
        '</div>';
    }
    if (resultEl) { resultEl.style.display = 'none'; }
    this._currentQuiz = quiz;

    // 自由练习入口
    var fpUnit = document.getElementById('fp-unit');
    if (fpUnit && typeof FreePractice !== 'undefined') {
      var units = FreePractice.getAvailableUnits();
      units.forEach(function(u) {
        var opt = document.createElement('option');
        opt.value = u.id || u;
        opt.textContent = u.name || u;
        fpUnit.appendChild(opt);
      });
    }

    var fpType = document.getElementById('fp-type');
    if (fpType && typeof FreePractice !== 'undefined') {
      FreePractice.getQuestionTypes().forEach(function(t) {
        var opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.name;
        fpType.appendChild(opt);
      });
    }

    var fpDifficulty = document.getElementById('fp-difficulty');
    if (fpDifficulty && typeof FreePractice !== 'undefined') {
      FreePractice.getDifficultyLevels().forEach(function(d) {
        var opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = d.name;
        fpDifficulty.appendChild(opt);
      });
    }

    var fpStartBtn = document.getElementById('fp-start-btn');
    if (fpStartBtn && !fpStartBtn._bound) {
      fpStartBtn._bound = true;
      fpStartBtn.addEventListener('click', function() {
        var unitId = fpUnit ? fpUnit.value : '';
        var type = fpType ? fpType.value : 'all';
        var difficulty = fpDifficulty ? fpDifficulty.value : 'all';
        var count = parseInt((document.getElementById('fp-count') || {}).value) || 10;

        var questions = [];
        if (typeof FreePractice !== 'undefined') {
          questions = FreePractice.getAvailableQuestions({ unitId: unitId, type: type, difficulty: difficulty, count: count });
        }

        var fpc = document.getElementById('fp-questions');
        if (fpc) {
          fpc.classList.remove('hidden');
          if (questions.length === 0) {
            fpc.innerHTML = '<p style="color:#999;">暂无可选题目，请选择不同条件</p>';
          } else {
            var fphtml = '<h5>练习题目（' + questions.length + '题）</h5>';
            questions.forEach(function(q, i) {
              fphtml += '<div class="fp-question-item" style="margin:8px 0;padding:8px;background:#fff;border-radius:4px;">';
              fphtml += '<strong>' + (i + 1) + '.</strong> ' + (q.question || q.prompt || '');
              if (q.options) {
                fphtml += '<div style="margin-left:16px;">';
                q.options.forEach(function(o, j) {
                  fphtml += '<div>' + String.fromCharCode(65 + j) + '. ' + o + '</div>';
                });
                fphtml += '</div>';
              }
              fphtml += '</div>';
            });
            fpc.innerHTML = fphtml;
          }
        }
      });
    }
  };

  App._generateQuiz = function () {
    var questions = [
      { question: 'What is the past tense of "go"?', options: ['goed', 'went', 'goes', 'gone'], correct: 1, type: 'grammar' },
      { question: 'Which word means "友好的"?', options: ['friendly', 'funny', 'family', 'finally'], correct: 0, type: 'vocabulary' },
      { question: 'Choose the correct spelling:', options: ['beutiful', 'beautiful', 'beautifull', 'beutifull'], correct: 1, type: 'spelling' },
      { question: 'What season comes after spring?', options: ['winter', 'autumn', 'summer', 'spring'], correct: 2, type: 'comprehension' },
      { question: 'Which is NOT a fruit?', options: ['apple', 'banana', 'carrot', 'orange'], correct: 2, type: 'vocabulary' },
      { question: 'How many planets are in our solar system?', options: ['7', '8', '9', '10'], correct: 1, type: 'comprehension' },
      { question: 'What is the opposite of "hot"?', options: ['warm', 'cool', 'cold', 'freeze'], correct: 2, type: 'vocabulary' },
      { question: 'Choose the correct sentence:', options: ['He go to school.', 'He goes to school.', 'He going to school.', 'He gone to school.'], correct: 1, type: 'grammar' }
    ];
    return questions[Math.floor(Math.random() * questions.length)];
  };

  App.checkMiniQuiz = function (index) {
    var quiz = this._currentQuiz;
    if (!quiz) return;
    var options = document.querySelectorAll('.mini-quiz-option');
    options.forEach(function (opt) { opt.classList.remove('correct', 'wrong'); opt.style.pointerEvents = 'none'; });
    options[index].classList.add(index === quiz.correct ? 'correct' : 'wrong');
    options[quiz.correct].classList.add('correct');
    var scoreEl = document.getElementById('quiz-score');
    scoreEl.style.display = 'block';
    if (index === quiz.correct) {
      scoreEl.innerHTML = '<strong>✅ 正确！</strong> 太棒了！';
      if (typeof AchievementEffects !== 'undefined') AchievementEffects.sparkle(window.innerWidth / 2, window.innerHeight / 2, 15);
    } else {
      scoreEl.innerHTML = '<strong>❌ 错误</strong> 正确答案是: ' + quiz.options[quiz.correct];
      if (typeof WrongAnswerTracker !== 'undefined') {
        WrongAnswerTracker.record({
          module: 'reading',
          question: quiz.question,
          wrongAnswer: quiz.options[index],
          correctAnswer: quiz.options[quiz.correct],
          type: quiz.type,
          unit: 'quiz'
        });
      }
    }
    setTimeout(function () { options.forEach(function (opt) { opt.style.pointerEvents = 'auto'; }); }, 1500);
  };

  // =========================================================================
  // 资源中心渲染
  // =========================================================================
  App.renderResources = function () {
    var self = this;
    var grid = document.getElementById('resources-grid');
    if (!grid) return;

    // 更新统计
    if (typeof EnglishResources !== 'undefined') {
      var stats = EnglishResources.getStats();
      var catCount = document.getElementById('res-cat-count');
      var itemCount = document.getElementById('res-item-count');
      var offlineCount = document.getElementById('res-offline-count');
      var onlineIcon = document.getElementById('res-online-icon');
      var onlineStatus = document.getElementById('res-online-status');
      if (catCount) catCount.textContent = stats.categories;
      if (itemCount) itemCount.textContent = stats.totalItems;
      if (offlineCount) offlineCount.textContent = stats.offlineItems;
      if (onlineIcon) onlineIcon.textContent = navigator.onLine ? '🌐' : '🔌';
      if (onlineStatus) {
        onlineStatus.textContent = navigator.onLine ? '在线' : '离线';
        onlineStatus.style.color = navigator.onLine ? 'var(--primary)' : '#E65100';
      }
    }

    // 获取当前阶段筛选
    var filterEl = document.getElementById('res-stage-filter');
    var filterStage = filterEl ? parseInt(filterEl.value) || 0 : 0;
    if (filterEl && !filterEl._bound) {
      filterEl._bound = true;
      filterEl.addEventListener('change', function () {
        self.renderResources();
      });
    }

    // 获取搜索关键词
    var searchInput = document.getElementById('res-search-input');
    var searchKeyword = searchInput ? (searchInput.value || '').trim().toLowerCase() : '';
    if (searchInput && !searchInput._bound) {
      searchInput._bound = true;
      searchInput.addEventListener('input', function () {
        self.renderResources();
      });
      // 搜索建议
      searchInput.addEventListener('focus', function () {
        var kw = (searchInput.value || '').trim().toLowerCase();
        if (kw) showSuggestions(kw);
      });
      searchInput.addEventListener('blur', function () {
        setTimeout(function () {
          var sug = document.getElementById('res-search-suggestions');
          if (sug) sug.style.display = 'none';
        }, 200);
      });
      // 搜索建议点击事件委托
      var sugContainer = document.getElementById('res-search-suggestions');
      if (sugContainer) {
        sugContainer.addEventListener('mousedown', function(e) {
          var target = e.target.closest('.suggestion-item');
          if (target && target.getAttribute('data-value')) {
            var value = target.getAttribute('data-value');
            var input = document.getElementById('res-search-input');
            if (input) input.value = value;
            self.renderResources();
            e.preventDefault();
          }
        });
      }
    }

    // 搜索建议函数
    function showSuggestions(keyword) {
      var sug = document.getElementById('res-search-suggestions');
      if (!sug) return;
      if (!keyword) { sug.style.display = 'none'; return; }
      var allTags = [];
      if (typeof EnglishResources !== 'undefined') {
        var cats = EnglishResources.getAllCategories();
        cats.forEach(function (cat) {
          cat.items.forEach(function (item) {
            if (item.tags) item.tags.forEach(function (t) { if (allTags.indexOf(t) === -1) allTags.push(t); });
            if (item.source && allTags.indexOf(item.source) === -1) allTags.push(item.source);
          });
        });
      }
      var matches = allTags.filter(function (t) { return t.toLowerCase().indexOf(keyword) !== -1; }).slice(0, 8);
      if (matches.length === 0) { sug.style.display = 'none'; return; }
      sug.innerHTML = matches.map(function (m) {
        var escaped = m.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        return '<div class="suggestion-item" style="padding:6px 12px;cursor:pointer;font-size:13px;border-bottom:1px solid var(--border-color);" data-value="' + escaped + '">' + escaped + '</div>';
      }).join('');
      sug.style.display = 'block';
    }

    // 更新筛选结果统计
    var filteredResources;
    if (filterStage > 0 && typeof EnglishResources !== 'undefined') {
      filteredResources = EnglishResources.getResourcesByStage(filterStage);
    } else {
      filteredResources = typeof EnglishResources !== 'undefined' ? EnglishResources.getAllCategories() : [];
    }

    // 搜索过滤
    var searchApplied = false;
    if (searchKeyword) {
      searchApplied = true;
      filteredResources = filteredResources.map(function (cat) {
        var filteredItems = cat.items.filter(function (item) {
          var nameMatch = (item.source || '').toLowerCase().indexOf(searchKeyword) !== -1;
          var descMatch = (item.description || '').toLowerCase().indexOf(searchKeyword) !== -1;
          var tagsMatch = (item.tags || []).some(function (tag) {
            return tag.toLowerCase().indexOf(searchKeyword) !== -1;
          });
          var linksMatch = (item.links || []).some(function (link) {
            return (link.label || '').toLowerCase().indexOf(searchKeyword) !== -1;
          });
          return nameMatch || descMatch || tagsMatch || linksMatch;
        });
        if (filteredItems.length === 0) return null;
        var catCopy = {};
        var catKeys = Object.keys(cat);
        for (var ki = 0; ki < catKeys.length; ki++) {
          catCopy[catKeys[ki]] = cat[catKeys[ki]];
        }
        catCopy.items = filteredItems;
        return catCopy;
      }).filter(function (cat) { return cat !== null; });
    }

    var totalFiltered = (filteredResources || []).reduce(function (sum, cat) { return sum + (cat.items ? cat.items.length : 0); }, 0);
    var resultEl = document.getElementById('res-filter-result');
    if (resultEl) {
      if (searchApplied) {
        resultEl.textContent = '搜索"' + searchKeyword + '"：找到 ' + totalFiltered + ' 项匹配资源';
      } else {
        resultEl.textContent = '共 ' + filteredResources.length + ' 类 / ' + totalFiltered + ' 项资源';
      }
    }

    // 渲染资源卡片
    var html = '';
    var isOnline = navigator.onLine !== false;

    filteredResources.forEach(function (cat) {
      html += '<div class="resource-category-card" data-cat-id="' + (cat.id || '') + '">';
      html += '<div class="resource-category-header">';
      html += '<div class="resource-category-icon" style="background:' + (cat.color || '#4CAF50') + '20">' + (cat.icon || '📦') + '</div>';
      html += '<div class="resource-category-info">';
      html += '<div class="resource-category-name">' + cat.name + '</div>';
      html += '<div class="resource-category-desc">' + cat.description + '</div>';
      html += '</div>';
      html += '<span class="resource-category-count">' + cat.items.length + '项</span>';
      html += '<span class="resource-category-arrow">▼</span>';
      html += '</div>';

      html += '<div class="resource-items">';
      cat.items.forEach(function (item) {
        var offlineStatus = typeof EnglishResources !== 'undefined' ? EnglishResources.getOfflineStatus(item) : { available: true, icon: '🌐', label: '需要联网' };

        html += '<div class="resource-item">';
        html += '<div class="resource-item-header">';
        html += '<span class="resource-item-source">' + item.source + '</span>';
        html += '<span class="resource-item-authority">' + item.authority + '</span>';
        html += '</div>';
        html += '<div class="resource-item-desc">' + item.description + '</div>';

        // 标签
        if (item.tags && item.tags.length > 0) {
          html += '<div class="resource-item-tags">';
          item.tags.forEach(function (tag) {
            var tagClass = 'resource-tag';
            if (tag === '官方' || tag === '权威') tagClass += ' official';
            if (tag === '可打印' || tag === '已集成') tagClass += ' offline';
            html += '<span class="' + tagClass + '">' + tag + '</span>';
          });
          if (item.status === '已集成') {
            html += '<span class="resource-tag" style="background:#E8F5E9;color:#2E7D32;border-color:#A5D6A7;">' + item.status + '</span>';
          }
          html += '</div>';
        }

        // 思辨提示
        if (item.thinkingPrompts && item.thinkingPrompts.length > 0) {
          html += '<div class="resource-thinking">';
          html += '<div class="resource-thinking-title">💭 思辨提问</div>';
          item.thinkingPrompts.forEach(function (prompt) {
            html += '<div class="resource-thinking-item">' + prompt + '</div>';
          });
          html += '</div>';
        }

        // 活动建议
        if (item.activities && item.activities.length > 0) {
          html += '<div class="resource-activities">';
          item.activities.forEach(function (act) {
            html += '<span class="resource-activity-tag">🎯 ' + act + '</span>';
          });
          html += '</div>';
        }

        // 功能特性
        if (item.features && item.features.length > 0) {
          html += '<div class="resource-features">';
          item.features.forEach(function (feat) {
            html += '<span class="resource-feature-item">✅ ' + feat + '</span>';
          });
          html += '</div>';
        }

        // 链接
        if (item.links && item.links.length > 0) {
          html += '<div class="resource-links">';
          item.links.forEach(function (link) {
            if (link.url) {
              if (isOnline || item.type === 'printable' || item.type === 'tech') {
                var offlineAttr = link.offline ? ' data-offline="1"' : '';
                html += '<button class="resource-link-btn"' + offlineAttr + ' data-url="' + link.url + '" data-fallback="' + (link.fallback || '') + '" data-item-id="' + (item.id || '') + '" data-source="' + (item.source || '').replace(/'/g, "\\'") + '" data-label="' + (link.label || '').replace(/'/g, "\\'") + '" data-stage="' + (filterStage || 0) + '">🔗 ' + link.label + '</button>';
              } else {
                html += '<span class="resource-link-btn offline-btn">🔌 ' + link.label + '（需联网）</span>';
              }
            } else if (link.printable) {
              html += '<button class="resource-link-btn printable-link" data-label="' + link.label + '">📄 ' + link.label + '</button>';
            }
          });
          html += '</div>';
        }

        // 离线提示
        html += '<div class="resource-offline-note' + (offlineStatus.available ? ' available' : '') + '">';
        html += '<span>' + offlineStatus.icon + '</span>';
        html += '<span>' + item.offlineNote + '</span>';
        html += '</div>';

        // 合规提示
        if (item.compliance) {
          html += '<div class="resource-compliance">📋 ' + item.compliance + '</div>';
        }

        // 注册引导
        if (item.registerGuide) {
          html += '<div style="font-size:12px;color:var(--text-secondary);margin-top:6px;padding:6px 10px;background:var(--bg-primary);border-radius:6px;">📝 ' + item.registerGuide + '</div>';
        }

        html += '</div>';
      });
      html += '</div>';
      html += '</div>';
    });

    grid.innerHTML = html;
  };

  App.toggleResourceCategory = function (card) {
    if (!card) return;
    card.classList.toggle('expanded');
  };

  App.openResourceLink = function (event, url, fallbackUrl, resourceId, source, label, stage) {
    if (event) event.stopPropagation();
    if (!url) return;

    var self = this;

    // 记录资源访问
    if (typeof DB !== 'undefined' && DB.saveResourceLog) {
      DB.saveResourceLog({
        resourceId: resourceId || '',
        source: source || '',
        label: label || '',
        stage: stage || 0,
        timestamp: new Date().toISOString()
      });
    }

    var win = window.open(url, '_blank', 'noopener,noreferrer');

    // 2秒后检测新窗口是否成功打开
    setTimeout(function () {
      if (win && !win.closed) {
        // 链接打开成功
        self.trackResourceLinkStatus(resourceId, url, 'success');
      } else if (win === null && fallbackUrl) {
        // 弹窗被拦截，尝试 fallback
        var fbWin = window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
        setTimeout(function () {
          if (fbWin && !fbWin.closed) {
            self.trackResourceLinkStatus(resourceId, fallbackUrl, 'fallback_success');
          } else {
            self.trackResourceLinkStatus(resourceId, url, 'failed');
            self.sparkyBubble('链接暂时无法访问，请稍后再试', 3000);
          }
        }, 2000);
      } else if (fallbackUrl) {
        var fbWin2 = window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
        setTimeout(function () {
          if (fbWin2 && !fbWin2.closed) {
            self.trackResourceLinkStatus(resourceId, fallbackUrl, 'fallback_success');
          } else {
            self.trackResourceLinkStatus(resourceId, url, 'failed');
            self.sparkyBubble('链接暂时无法访问，请稍后再试', 3000);
          }
        }, 2000);
      } else {
        self.trackResourceLinkStatus(resourceId, url, 'failed');
        self.sparkyBubble('链接暂时无法访问，请稍后再试', 3000);
      }
    }, 2000);
  };

  /**
   * 从地图跳转到资源中心并定位到指定分类
   */
  App.navToResource = function (categoryId, stage, url, fallbackUrl, itemId, source, label) {
    this.switchView('resources');
    var self = this;
    setTimeout(function () {
      var filterEl = document.getElementById('res-stage-filter');
      if (filterEl) { filterEl.value = stage; }
      self.renderResources();
      // 展开对应分类卡片
      setTimeout(function () {
        var cat = document.querySelector('.resource-category-card[data-cat-id="' + (categoryId || '') + '"]');
        if (cat && !cat.classList.contains('expanded')) {
          cat.classList.add('expanded');
        }
      }, 100);
    }, 100);
    // 同时打开资源链接
    if (url) {
      this.openResourceLink(null, url, fallbackUrl, itemId, source, label, stage);
    }
  };

  App.trackResourceLinkStatus = function (resourceId, url, status) {
    try {
      var key = 'elite_english_link_status';
      var raw = localStorage.getItem(key);
      var records = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(records)) records = [];
      records.push({
        resourceId: resourceId || '',
        url: url || '',
        status: status,
        timestamp: new Date().toISOString()
      });
      if (records.length > 200) records = records.slice(-200);
      localStorage.setItem(key, JSON.stringify(records));
    } catch (e) {
      // 静默失败
    }
  };

  App.openPrintable = function (label) {
    // 打开可打印模板页面，传递锚点定位到具体模板
    var anchor = '';
    if (label.indexOf('三明治') >= 0) anchor = '#recipe-sandwich';
    else if (label.indexOf('水果沙拉') >= 0) anchor = '#recipe-fruit-salad';
    else if (label.indexOf('饼干') >= 0) anchor = '#recipe-cookies';
    else if (label.indexOf('火山') >= 0) anchor = '#experiment-volcano';
    else if (label.indexOf('彩虹') >= 0) anchor = '#experiment-rainbow';
    else if (label.indexOf('自然探索') >= 0 || label.indexOf('公园') >= 0) anchor = '#explore-nature';
    else if (label.indexOf('超市') >= 0) anchor = '#explore-supermarket';
    else if (label.indexOf('建筑') >= 0) anchor = '#explore-architecture';
    window.open('printable/index.html' + anchor, '_blank', 'noopener,noreferrer');
    this.sparkyBubble('📄 ' + label + '：模板已打开，可以打印使用！', 3000);
  };

  console.log('[App Views] 视图渲染模块已加载');

  // =========================================================================
  // P1#6 资源链接健康度仪表盘渲染
  // =========================================================================
  App.renderLinkHealth = function () {
    var container = document.getElementById('dash-link-health');
    if (!container) return;

    // 检查 LinkHealthDashboard 是否可用
    if (typeof LinkHealthDashboard === 'undefined') {
      container.innerHTML = '<div class="dash-card-title">资源链接健康度</div><p style="padding:12px;color:#999;">数据加载中...</p>';
      return;
    }

    var overview = LinkHealthDashboard.getOverview();
    var score = overview.score || 0;
    var barColor = score >= 80 ? '#4CAF50' : (score >= 50 ? '#FF9800' : '#F44336');

    var html = '<div class="dash-card-title">资源链接健康度</div>';
    html += '<div class="link-health-stats" style="display:flex;flex-wrap:wrap;gap:12px;margin:8px 0;">';
    html += '<span>总链接: <strong id="lh-total">' + overview.total + '</strong></span>';
    html += '<span>正常: <strong id="lh-healthy" style="color:#4CAF50;">' + overview.healthy + '</strong></span>';
    html += '<span>失效: <strong id="lh-dead" style="color:#F44336;">' + overview.dead + '</strong></span>';
    html += '<span>备用已激活: <strong id="lh-fallback">' + (overview.fallbackActive || 0) + '</strong></span>';
    html += '</div>';
    html += '<div class="link-health-bar" style="height:8px;background:#e0e0e0;border-radius:4px;margin:8px 0;overflow:hidden;">';
    html += '<div class="link-health-fill" id="lh-bar" style="width:' + score + '%;height:100%;background:' + barColor + ';border-radius:4px;transition:width 0.5s;"></div>';
    html += '</div>';
    html += '<div class="link-health-score">健康度: <strong id="lh-score" style="color:' + barColor + ';">' + score + '</strong>/100</div>';
    html += '<button id="lh-check-btn" class="btn-sm" style="margin-top:8px;padding:6px 16px;background:#2196F3;color:#fff;border:none;border-radius:6px;cursor:pointer;">检测全部链接</button>';

    container.innerHTML = html;

    // 绑定检测按钮
    var self = this;
    var checkBtn = document.getElementById('lh-check-btn');
    if (checkBtn) {
      checkBtn.addEventListener('click', function () {
        checkBtn.textContent = '检测中...';
        checkBtn.disabled = true;
        LinkHealthDashboard.runFullCheck().then(function () {
          checkBtn.textContent = '检测已启动';
          setTimeout(function () {
            self.renderLinkHealth();
          }, 5000);
        });
      });
    }
  };

  // =========================================================================
  // P2#13 家长端题库透明化面板渲染
  // =========================================================================
  App.renderQBankTransparency = function () {
    var container = document.getElementById('dash-qbank-transparency');
    if (!container) return;

    var html = '<div class="dash-card-title">题库使用情况</div>';

    // 计算已做题目数
    var doneCount = 0;
    try {
      var quizResults = JSON.parse(localStorage.getItem('elite_english_quiz_results') || '{}');
      var examResults = JSON.parse(localStorage.getItem('elite_english_exam_results') || '{}');
      var wrongAnswers = JSON.parse(localStorage.getItem('elite_english_wrong_answers') || '[]');

      // 统计测验结果
      Object.keys(quizResults).forEach(function (key) {
        if (Array.isArray(quizResults[key])) {
          doneCount += quizResults[key].length;
        }
      });
      // 统计考试结果
      Object.keys(examResults).forEach(function (key) {
        if (Array.isArray(examResults[key])) {
          doneCount += examResults[key].length;
        }
      });
      // 统计错题数
      if (Array.isArray(wrongAnswers)) {
        doneCount += wrongAnswers.length;
      }
    } catch (e) { /* 忽略解析错误 */ }

    // 获取题库总量
    var totalQuestions = 0;
    var loadedUnits = 0;
    if (typeof OfflineQuestionBankPreloader !== 'undefined') {
      OfflineQuestionBankPreloader.getStatus().then(function (status) {
        var totalEl = document.getElementById('qbt-total');
        var rateEl = document.getElementById('qbt-rate');
        var barEl = document.getElementById('qbt-bar');
        if (totalEl) totalEl.textContent = status.totalQuestions || '--';
        if (rateEl) {
          var rate = status.totalQuestions > 0 ? Math.round(doneCount / status.totalQuestions * 100) : 0;
          rateEl.textContent = rate + '%';
        }
        if (barEl) {
          var pct = status.totalQuestions > 0 ? Math.round(doneCount / status.totalQuestions * 100) : 0;
          barEl.style.width = pct + '%';
        }
      });
    }

    html += '<div class="qbank-stats" style="display:flex;gap:16px;margin:8px 0;">';
    html += '<div class="qbank-stat-item" style="text-align:center;">';
    html += '<span class="qbank-stat-label" style="font-size:12px;color:#666;">已做题目</span>';
    html += '<span class="qbank-stat-value" id="qbt-done" style="font-size:20px;font-weight:bold;color:#2196F3;">' + doneCount + '</span>';
    html += '</div>';
    html += '<div class="qbank-stat-item" style="text-align:center;">';
    html += '<span class="qbank-stat-label" style="font-size:12px;color:#666;">题库总量</span>';
    html += '<span class="qbank-stat-value" id="qbt-total" style="font-size:20px;font-weight:bold;color:#2196F3;">加载中...</span>';
    html += '</div>';
    html += '<div class="qbank-stat-item" style="text-align:center;">';
    html += '<span class="qbank-stat-label" style="font-size:12px;color:#666;">完成率</span>';
    html += '<span class="qbank-stat-value" id="qbt-rate" style="font-size:20px;font-weight:bold;color:#2196F3;">--</span>';
    html += '</div>';
    html += '</div>';

    html += '<div class="qbank-progress-bar" style="height:8px;background:#e0e0e0;border-radius:4px;margin:8px 0;overflow:hidden;">';
    html += '<div class="qbank-progress-fill" id="qbt-bar" style="width:0%;height:100%;background:#4CAF50;border-radius:4px;transition:width 0.5s;"></div>';
    html += '</div>';

    // 各题型正确率统计
    html += '<div class="qbank-type-stats" id="qbt-type-stats" style="margin:8px 0;">';
    var typeStats = this._getTypeAccuracyStats();
    if (typeStats.length > 0) {
      typeStats.forEach(function (ts) {
        html += '<div style="display:flex;align-items:center;justify-content:space-between;margin:4px 0;">';
        html += '<span style="font-size:12px;">' + ts.label + '</span>';
        html += '<span style="font-size:12px;font-weight:bold;color:' + (ts.accuracy >= 70 ? '#4CAF50' : (ts.accuracy >= 40 ? '#FF9800' : '#F44336')) + ';">' + ts.accuracy + '%</span>';
        html += '</div>';
      });
    } else {
      html += '<span style="font-size:12px;color:#999;">暂无练习数据</span>';
    }
    html += '</div>';

    // 推送区域
    html += '<div class="qbank-push-area" style="margin-top:12px;padding-top:12px;border-top:1px solid #eee;">';
    html += '<p class="qbank-push-hint" style="font-size:12px;color:#666;margin-bottom:6px;">选择题目推送给孩子练习：</p>';
    html += '<select id="qbt-push-unit" style="margin:4px;padding:4px 8px;">';
    html += '<option value="">选择单元...</option>';

    // 填充单元选项
    if (typeof EnglishResources !== 'undefined' && typeof CurriculumLoader !== 'undefined' && CurriculumLoader.getAllUnits) {
      var units = CurriculumLoader.getAllUnits();
      units.forEach(function (u) {
        html += '<option value="' + u.id + '">' + (u.name || u.id) + '</option>';
      });
    }
    html += '</select>';
    html += '<select id="qbt-push-type" style="margin:4px;padding:4px 8px;">';
    html += '<option value="vocabulary">词汇题</option>';
    html += '<option value="grammar">语法题</option>';
    html += '<option value="reading">阅读题</option>';
    html += '<option value="mixed">混合题</option>';
    html += '</select>';
    html += '<select id="qbt-push-count" style="margin:4px;padding:4px 8px;">';
    html += '<option value="5">5题</option>';
    html += '<option value="10" selected>10题</option>';
    html += '<option value="20">20题</option>';
    html += '</select>';
    html += '<button id="qbt-push-btn" class="btn-primary btn-sm" style="margin:4px;padding:6px 16px;background:#4CAF50;color:#fff;border:none;border-radius:6px;cursor:pointer;">推送练习</button>';
    html += '</div>';
    html += '<div id="qbt-push-result" class="qbank-push-result hidden" style="margin-top:8px;padding:8px;border-radius:4px;display:none;"></div>';

    container.innerHTML = html;

    // 绑定推送按钮
    var self = this;
    var pushBtn = document.getElementById('qbt-push-btn');
    if (pushBtn) {
      pushBtn.addEventListener('click', function () {
        self._handlePushQuestions();
      });
    }
  };

  /**
   * 获取各题型正确率统计
   */
  App._getTypeAccuracyStats = function () {
    var stats = [];
    try {
      var quizResults = JSON.parse(localStorage.getItem('elite_english_quiz_results') || '{}');
      var typeCounts = {};
      var typeCorrect = {};

      Object.keys(quizResults).forEach(function (key) {
        var results = quizResults[key];
        if (Array.isArray(results)) {
          results.forEach(function (r) {
            var type = r.type || 'unknown';
            if (!typeCounts[type]) { typeCounts[type] = 0; typeCorrect[type] = 0; }
            typeCounts[type]++;
            if (r.score >= 60) typeCorrect[type]++; // 60分及以上算正确
          });
        }
      });

      var typeLabels = {
        vocabulary: '词汇题',
        grammar: '语法题',
        reading: '阅读题',
        listening: '听力题',
        writing: '写作题',
        speaking: '口语题',
        mixed: '混合题'
      };

      Object.keys(typeCounts).forEach(function (type) {
        if (typeCounts[type] > 0) {
          stats.push({
            type: type,
            label: typeLabels[type] || type,
            total: typeCounts[type],
            correct: typeCorrect[type] || 0,
            accuracy: Math.round((typeCorrect[type] || 0) / typeCounts[type] * 100)
          });
        }
      });
    } catch (e) { /* 忽略 */ }
    return stats;
  };

  /**
   * 处理推送题目
   */
  App._handlePushQuestions = function () {
    var unitEl = document.getElementById('qbt-push-unit');
    var typeEl = document.getElementById('qbt-push-type');
    var countEl = document.getElementById('qbt-push-count');
    var unitId = unitEl ? unitEl.value : '';
    var type = typeEl ? typeEl.value : 'vocabulary';
    var count = parseInt(countEl ? countEl.value : '10', 10);

    // 使用 OfflineQuestionBankPreloader 生成题目
    var questions = [];
    if (typeof OfflineQuestionBankPreloader !== 'undefined' && typeof OfflineQuestionBankPreloader.generateQuestions === 'function') {
      questions = OfflineQuestionBankPreloader.generateQuestions(unitId, type, count);
    } else {
      // 回退：生成简单题目
      for (var i = 0; i < count; i++) {
        questions.push({
          type: type === 'mixed' ? (['vocabulary', 'grammar', 'reading'][i % 3]) : type,
          question: 'Question ' + (i + 1),
          options: ['A', 'B', 'C', 'D'],
          answer: 0,
          hint: '题目生成中...'
        });
      }
    }

    // 存入 localStorage
    try {
      var pushData = {
        unitId: unitId || 'custom',
        type: type,
        count: count,
        questions: questions,
        pushedAt: new Date().toISOString(),
        completed: false
      };
      localStorage.setItem('elite_english_push_questions', JSON.stringify(pushData));

      var resultEl = document.getElementById('qbt-push-result');
      if (resultEl) {
        resultEl.style.display = 'block';
        resultEl.style.background = '#E8F5E9';
        resultEl.style.color = '#2E7D32';
        resultEl.textContent = '已推送 ' + count + ' 道' + (type === 'mixed' ? '混合' : '') + '题目，孩子下次打开时将自动显示。';
        resultEl.classList.remove('hidden');
      }
    } catch (e) {
      var resultEl2 = document.getElementById('qbt-push-result');
      if (resultEl2) {
        resultEl2.style.display = 'block';
        resultEl2.style.background = '#FFEBEE';
        resultEl2.style.color = '#C62828';
        resultEl2.textContent = '推送失败：' + (e.message || '未知错误');
        resultEl2.classList.remove('hidden');
      }
    }
  };

})(typeof window !== 'undefined' ? window : global);

// =========================================================================
// P2#10 关卡解锁粒子动画
// =========================================================================

/**
 * 创建关卡解锁粒子动画
 * @param {number} x - 中心X坐标
 * @param {number} y - 中心Y坐标
 * @param {string} color - 粒子颜色
 * @param {number} count - 粒子数量
 */
function createUnlockParticles(x, y, color, count) {
  var container = document.getElementById('map-container');
  if (!container) return;

  var particles = [];
  var colors = [color, '#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1'];

  for (var i = 0; i < (count || 15); i++) {
    var particle = document.createElement('div');
    particle.className = 'unlock-particle';
    var size = 4 + Math.random() * 8;
    var angle = (Math.PI * 2 * i) / count;
    var distance = 30 + Math.random() * 80;
    var dx = Math.cos(angle) * distance;
    var dy = Math.sin(angle) * distance;
    var rotation = Math.random() * 360;
    var colorIdx = Math.floor(Math.random() * colors.length);

    particle.style.cssText = [
      'position: absolute',
      'left: ' + x + 'px',
      'top: ' + y + 'px',
      'width: ' + size + 'px',
      'height: ' + size + 'px',
      'background: ' + colors[colorIdx],
      'border-radius: 50%',
      'pointer-events: none',
      'z-index: 1000',
      'opacity: 1',
      'transform: translate(0, 0) rotate(0deg)',
      'transition: all 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
    ].join(';');

    container.appendChild(particle);
    particles.push({ el: particle, dx: dx, dy: dy, rotation: rotation });
  }

  // 触发动画
  requestAnimationFrame(function() {
    particles.forEach(function(p) {
      p.el.style.transform = 'translate(' + p.dx + 'px, ' + p.dy + 'px) rotate(' + p.rotation + 'deg)';
      p.el.style.opacity = '0';
    });
  });

  // 动画结束后清理
  setTimeout(function() {
    particles.forEach(function(p) {
      if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    });
  }, 900);
}

/**
 * 创建节点解锁光晕动画
 * @param {HTMLElement} nodeEl - 节点元素
 * @param {string} color - 光晕颜色
 */
function createNodeUnlockGlow(nodeEl, color) {
  if (!nodeEl) return;

  // 添加解锁光晕
  var glow = document.createElement('div');
  glow.className = 'node-unlock-glow';
  glow.style.cssText = [
    'position: absolute',
    'top: 50%',
    'left: 50%',
    'width: 0',
    'height: 0',
    'border-radius: 50%',
    'background: radial-gradient(circle, ' + color + ' 0%, transparent 70%)',
    'transform: translate(-50%, -50%)',
    'pointer-events: none',
    'z-index: 999',
    'opacity: 0.6',
    'transition: all 0.6s ease-out'
  ].join(';');

  nodeEl.style.position = nodeEl.style.position || 'relative';
  nodeEl.appendChild(glow);

  // 触发光晕扩散
  requestAnimationFrame(function() {
    glow.style.width = '120px';
    glow.style.height = '120px';
    glow.style.opacity = '0';
  });

  // 清理
  setTimeout(function() {
    if (glow.parentNode) glow.parentNode.removeChild(glow);
  }, 700);

  // 节点闪烁
  nodeEl.style.transition = 'transform 0.3s ease, box-shadow 0.3s ease';
  nodeEl.style.transform = 'scale(1.15)';
  nodeEl.style.boxShadow = '0 0 20px ' + color + ', 0 0 40px ' + color;

  setTimeout(function() {
    nodeEl.style.transform = 'scale(1)';
    nodeEl.style.boxShadow = '';
  }, 300);
}

/**
 * 触发节点解锁动画（粒子+光晕）
 * @param {string} nodeId - 节点DOM ID
 */
function triggerNodeUnlock(nodeId) {
  var node = document.getElementById(nodeId);
  if (!node) return;

  var rect = node.getBoundingClientRect();
  var mapContainer = document.getElementById('map-container');
  var mapRect = mapContainer ? mapContainer.getBoundingClientRect() : { left: 0, top: 0 };

  var x = rect.left - mapRect.left + rect.width / 2;
  var y = rect.top - mapRect.top + rect.height / 2;

  // 先发光晕
  createNodeUnlockGlow(node, '#FFD700');

  // 延迟发射粒子
  setTimeout(function() {
    createUnlockParticles(x, y, '#FFD700', 20);
  }, 200);
}

// 导出到全局
if (typeof window !== 'undefined') {
  window.triggerNodeUnlock = triggerNodeUnlock;
  window.createUnlockParticles = createUnlockParticles;
} else if (typeof global !== 'undefined') {
  global.triggerNodeUnlock = triggerNodeUnlock;
  global.createUnlockParticles = createUnlockParticles;
}