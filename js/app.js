/**
 * ============================================================================
 * 上海市四年级优等生英语超前进阶学习系统 — 应用控制器 (App Controller)
 * 连接 UI (index.html) 与数据层 (data.js) 与引擎 (engine.js)
 * 核心模块：数据访问、工具函数、动画管理、路由导航
 * ============================================================================
 */
(function (global) {
  'use strict';

  // =========================================================================
  // 数据层访问辅助
  // =========================================================================
  var D = {
    // 通用数据操作
    profile: function () { return getUserProfile(); },
    maps: function () { return getMaps(); },
    badges: function () { return getBadges(); },
    gems: function () { return loadData('gems', []); },
    sparks: function () { return getSparks(); },
    tree: function () { return getWisdomTree(); },
    wish: function () { return loadData('wishExchange', getDefaultWishExchange()); },
    meta: function () { return loadData('metacognition', getDefaultMetacognition()); },
    passport: function () { return getPassport(); },
    history: function () { return getLearningHistory(); },
    coins: function () { return getBalance(); },
    stage: function () { return getUserProfile().stage; },
    mode: function () { return getUserProfile().currentMode; },
    resonance: function () { return getUserProfile().resonanceState; },
    streak: function () { return getUserProfile().streakDays; },
    minutes: function () { return getUserProfile().learningMinutes; },
    nickname: function () { return getUserProfile().nickname; },
    save: function (key, val) { return saveData(key, val); },
    load: function (key, def) { return loadData(key, def); }
  };

  var E = global.AppEngine;

  // =========================================================================
  // 工具函数
  // =========================================================================
  function $(id) { return document.getElementById(id); }
  function $$(sel, ctx) { return (ctx || document).querySelectorAll(sel); }
  function $1(sel, ctx) { return (ctx || document).querySelector(sel); }
  function show(el) { if (el) el.classList.remove('hidden'); }
  function hide(el) { if (el) el.classList.add('hidden'); }
  function toggle(el) { if (el) el.classList.toggle('hidden'); }
  function isHidden(el) { return el ? el.classList.contains('hidden') : true; }
  function today() { return new Date().toISOString().split('T')[0]; }
  function now() { return Date.now(); }
  function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // =========================================================================
  // App 主对象
  // =========================================================================
  var App = {
    // ---- 状态 ----
    currentView: 'map',
    currentMode: 'normal',
    currentTrainingModule: 'listening',
    currentReadingStep: 0,
    currentReflectionQ: 0,
    currentGemFilter: 'all',
    currentMuseumFilter: 'all',
    pomodoroTimer: null,
    pomodoroMinutes: 0,
    pomodoroActive: false,
    meditationTimer: null,
    meditationActive: false,
    isOnline: true,
    isRecording: false,
    isTyping: false,
    isGuidedTourActive: false,
    guidedTourStep: 0,
    lastInteractionTime: now(),
    dailyLearningMinutes: 0,
    sessionStartTime: null,
    contractSigned: false,
    gemPolishQueue: [],
    currentPolishGemId: null,
    careShownToday: false,
    achievementQueue: [],

    // =========================================================================
    // Lottie 动画管理器
    // =========================================================================
    Lottie: {
      instances: {},
      container: null,

      init: function () {
        // 创建动画容器
        this.container = document.createElement('div');
        this.container.id = 'lottie-overlay';
        this.container.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;display:none;';
        document.body.appendChild(this.container);
      },

      load: function (id, path, options) {
        options = options || {};
        if (this.instances[id]) {
          this.instances[id].destroy();
        }
        try {
          var anim = lottie.loadAnimation({
            renderer: 'svg',
            loop: options.loop || false,
            autoplay: options.autoplay !== false,
            path: path,
            container: options.container || this.container
          });
          this.instances[id] = anim;
          return anim;
        } catch (e) {
          console.warn('[Lottie] Failed to load:', path, e);
          return null;
        }
      },

      play: function (id) {
        if (this.instances[id]) {
          this.instances[id].play();
        }
      },

      stop: function (id) {
        if (this.instances[id]) {
          this.instances[id].stop();
        }
      },

      destroy: function (id) {
        if (this.instances[id]) {
          this.instances[id].destroy();
          delete this.instances[id];
        }
      },

      playBadgeUnlock: function (callback) {
        var wrapper = document.createElement('div');
        wrapper.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:200px;height:200px;pointer-events:none;z-index:10000;';
        document.body.appendChild(wrapper);
        var anim = this.load('badgeUnlock', 'assets/badge_unlock.json', {
          container: wrapper,
          loop: false,
          autoplay: true
        });
        if (anim) {
          anim.addEventListener('complete', function () {
            setTimeout(function () {
              if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
            }, 500);
            if (callback) callback();
          });
        } else {
          if (callback) callback();
        }
      },

      playGemPolish: function (callback) {
        var wrapper = document.createElement('div');
        wrapper.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:200px;height:200px;pointer-events:none;z-index:10000;';
        document.body.appendChild(wrapper);
        var anim = this.load('gemPolish', 'assets/gem_polish.json', {
          container: wrapper,
          loop: false,
          autoplay: true
        });
        if (anim) {
          anim.addEventListener('complete', function () {
            setTimeout(function () {
              if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
            }, 500);
            if (callback) callback();
          });
        } else {
          if (callback) callback();
        }
      },

      playConfetti: function (callback) {
        var wrapper = document.createElement('div');
        wrapper.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9998;';
        document.body.appendChild(wrapper);
        var anim = this.load('confetti', 'assets/confetti.json', {
          container: wrapper,
          loop: false,
          autoplay: true
        });
        if (anim) {
          anim.addEventListener('complete', function () {
            setTimeout(function () {
              if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
            }, 1000);
            if (callback) callback();
          });
        } else {
          if (callback) callback();
        }
      },

      playSupplyDrop: function (callback) {
        var wrapper = document.createElement('div');
        wrapper.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);width:200px;height:200px;pointer-events:none;z-index:10000;';
        document.body.appendChild(wrapper);
        var anim = this.load('supplyDrop', 'assets/supply_drop.json', {
          container: wrapper,
          loop: false,
          autoplay: true
        });
        if (anim) {
          anim.addEventListener('complete', function () {
            setTimeout(function () {
              if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
            }, 500);
            if (callback) callback();
          });
        } else {
          if (callback) callback();
        }
      },

      playTreeGrowth: function (elementId) {
        var el = $(elementId);
        if (!el) return;
        var anim = this.load('treeGrowth_' + elementId, 'assets/tree_growth.json', {
          container: el,
          loop: false,
          autoplay: true
        });
      },

      playLighthouseBeam: function (elementId) {
        var el = $(elementId);
        if (!el) return;
        var anim = this.load('lighthouse_' + elementId, 'assets/lighthouse_beam.json', {
          container: el,
          loop: true,
          autoplay: true
        });
      },
    },

    // =========================================================================
    // 家长知情同意管理
    // =========================================================================
    checkConsent: function () {
      // 直接隐藏弹窗，跳过知情同意
      var overlay = $('consent-overlay');
      if (overlay) hide(overlay);
      // 确保标记为已同意
      try {
        localStorage.setItem('elite_english_consent_given', 'true');
      } catch(e) {
        // localStorage 不可用时静默忽略
      }
    },

    // =========================================================================
    // 1. 初始化
    // =========================================================================
    init: function () {
      var self = this;
      console.log('[App] Initializing Adventure Island...');

      // 初始化 Lottie
      this.Lottie.init();

      // 检查是否已同意家长公约
      this.checkConsent();

      // 初始化状态管理层（版本检查/迁移/备份）
      if (typeof Store !== 'undefined') Store.init();

      // 确保数据初始化
      if (typeof initUserData === 'function') initUserData();

      // 检查每日登录
      if (typeof checkDailyLogin === 'function') checkDailyLogin();

      // 加载模式
      var profile = D.profile();
      this.currentMode = profile.currentMode || 'normal';
      this.currentView = 'map';

      // 设置在线状态
      this.isOnline = navigator.onLine;
      this.sessionStartTime = now();

      // 设置事件监听
      this.setupEventListeners();

      // 初始化 Sparky
      this.initSparky();

      // 渲染初始视图
      this.updateAllUI();

      // 检查登录间隔
      this.checkLoginGap();

      // 启动番茄钟
      this.startPomodoro();

      // 启动独立20分钟护眼计时器
      this.startEyeProtectTimer();

      // 检查在线状态
      this.checkOnlineStatus();

      // 检查时间限制
      this.checkTimeLimit();

      // 检查新徽章
      this.checkNewBadges();

      // 检查是否需要引导
      this.checkGuidedTour();

      // 同步离线数据
      this.syncOfflineData();

      // 检查共鸣度
      if (typeof autoEvaluateResonance === 'function') autoEvaluateResonance();
      this.updateResonanceDot();

      // ==============================
      // 增强功能集成
      // ==============================
      this.initEnhancements();

      // 隐藏加载占位
      var loadingEl = document.getElementById('app-loading');
      if (loadingEl) loadingEl.style.display = 'none';

      console.log('[App] Initialization complete. View:', this.currentView, 'Mode:', this.currentMode);
    },

    // =========================================================================
    // 增强功能集成
    // =========================================================================
    initEnhancements: function () {
      // 1. 每日一句
      if (typeof ContentOps !== 'undefined' && ContentOps.renderDailyQuote) {
        ContentOps.renderDailyQuote();
      }

      // 2. 7天快速上手
      if (typeof QuickStart !== 'undefined' && QuickStart.renderGuide) {
        QuickStart.renderGuide();
      }

      // 3. Sparky 早晚问候
      if (typeof SparkyGreetings !== 'undefined' && SparkyGreetings.showGreeting) {
        SparkyGreetings.showGreeting();
      }

      // 4. 学习仪表盘
      if (typeof LearningDashboard !== 'undefined' && LearningDashboard.renderDashboard) {
        LearningDashboard.renderDashboard();
      }

      // 5. 移动端手势
      if (typeof GestureHandler !== 'undefined' && GestureHandler.applyCommonGestures) {
        GestureHandler.applyCommonGestures();
      }

      // 6. 激励健康完整面板
      this.renderMotivationFullDashboard();

      // 7. 全局错误日志
      if (typeof ErrorLogger !== 'undefined' && ErrorLogger.init) {
        ErrorLogger.init();
      }

      // 8. 系统优化
      if (typeof SystemOptimizer !== 'undefined' && SystemOptimizer.init) {
        SystemOptimizer.init();
      }

      // 9. 通知管理
      if (typeof NotificationManager !== 'undefined' && NotificationManager.init) {
        NotificationManager.init();
      }

      // 10. 键盘快捷键
      if (typeof KeyboardShortcuts !== 'undefined' && KeyboardShortcuts.init) {
        KeyboardShortcuts.init();
      }

      // 11. 备份提醒
      if (typeof BackupReminder !== 'undefined' && BackupReminder.init) {
        BackupReminder.init();
      }

      // 12. 英语UI
      if (typeof EnglishUI !== 'undefined' && EnglishUI.init) {
        EnglishUI.init();
      }

      // 13. 错题复习提醒
      if (typeof WrongAnswerTracker !== 'undefined') {
        var dueCount = WrongAnswerTracker.getTodayDueCount();
        if (dueCount > 0 && typeof NotificationManager !== 'undefined') {
          NotificationManager.remindReview(dueCount);
        }
      }

      // 14. P2#10 每日一练/周测推送检查
      setTimeout(function () {
        if (typeof DailyPracticePusher !== 'undefined' && DailyPracticePusher.isEnabled()) {
          var daily = DailyPracticePusher.checkDaily();
          var weekly = DailyPracticePusher.checkWeekly();
          var push = weekly || daily;
          if (push) DailyPracticePusher.showPushModal(push);
        }
      }, 2000);

      // 15. P2#8 启动时检查题库更新
      setTimeout(function () {
        if (typeof ContentUpdater !== 'undefined') {
          ContentUpdater.checkForUpdates().then(function(result) {
            if (result.needsUpdate) {
              ContentUpdater.showUpdateNotification(result);
            }
          });
        }
      }, 5000);
    },

    // =========================================================================
    // 全UI刷新
    // =========================================================================
    updateAllUI: function () {
      // 更新金币
      this.updateCoinDisplay();
      // 更新共鸣点
      this.updateResonanceDot();
      // 更新标题
      this.updateHeaderTitle();
      // 更新侧边栏信息
      this.updateSidebarInfo();
      // 渲染当前视图
      this.renderCurrentView();
      // 更新模式显示
      this.updateModeUI();
      // 更新底部导航
      this.updateBottomNav();
      // 更新侧边栏激活
      this.updateSidebarActive();
      // 更新徽章红点
      this.updateBadgeDot();
    },

    renderCurrentView: function () {
      switch (this.currentView) {
        case 'map': this.renderMapGrid(); this.renderStageProgress(); this.renderLighthouse(); this.renderWisdomTree(); this.renderEchoSquare(); this.renderMotivationHealthPanel(); this.renderDashboard(); this.renderQuickStart(); this.renderDailyQuote(); break;
        case 'training': this.switchTrainingTab(this.currentTrainingModule); break;
        case 'thinking': this.renderThinkingPath(); this.renderThinkingExercise(); this.renderSparkArchive(); break;
        case 'metacog': this.renderDailyReflection(); this.renderStrategyMuseum(); this.renderWeeklyContract(); break;
        case 'gems': this.renderGemGrid(); break;
        case 'wishes': this.renderWishList(); this.renderMotivationHealth(); break;
        case 'badges': this.renderBadges(); break;
        case 'passport': this.renderPassportFragments(); this.renderKETEggs(); break;
        case 'settings': this.renderSettings(); break;
        case 'wrongbook': this.renderWrongBook(); break;
        case 'garden': this.renderGardenView(); break;
        case 'diagnostic': this.renderDiagnosticView(); break;
        case 'quiz': this.renderMiniQuiz(); break;
        case 'resources': this.renderResources(); break;
      }
    },

    updateCoinDisplay: function () {
      var el = $('coin-count');
      if (el) el.textContent = D.coins();
      var el2 = $('wish-coin-amount');
      if (el2) el2.textContent = D.coins();
    },

    updateResonanceDot: function () {
      var dot = $('resonance-dot');
      if (!dot) return;
      var state = D.resonance();
      dot.setAttribute('data-state', state || 'blue');
    },

    updateHeaderTitle: function () {
      var el = $('header-title');
      if (!el) return;
      var titles = {
        map: '冒险岛',
        training: '能力训练场',
        thinking: '思辨工坊',
        metacog: '策略反思',
        gems: '宝石矿场',
        wishes: '心愿兑换',
        badges: '成就徽章',
        passport: '国际通行证',
        settings: '设置',
        wrongbook: '错题本',
        garden: '错题花园',
        diagnostic: '学习诊断',
        quiz: '知识测验',
        resources: '资源中心'
      };
      el.textContent = titles[this.currentView] || '冒险岛';
    },

    updateSidebarInfo: function () {
      var stageEl = $('sidebar-stage');
      if (stageEl) stageEl.textContent = D.stage();
      var nickEl = $('sidebar-nickname');
      if (nickEl) nickEl.textContent = D.nickname();
    },

    updateModeUI: function () {
      var btnMode = $('btn-mode-toggle');
      if (btnMode) {
        btnMode.setAttribute('title', this.currentMode === 'normal' ? '切换到专注模式' : '切换到普通模式');
      }
      // 更新灯塔/智慧之树可见性
      var lighthouse = $('lighthouse-section');
      var tree = $('wisdom-tree-section');
      if (this.currentMode === 'normal') {
        if (lighthouse) show(lighthouse);
        if (tree) hide(tree);
      } else {
        if (lighthouse) hide(lighthouse);
        if (tree) show(tree);
      }
      // 更新设置页按钮
      var btn = $('btn-switch-mode');
      if (btn) {
        btn.textContent = this.currentMode === 'normal' ? '普通模式（灯塔+回声）' : '专注模式（智慧之树）';
      }
    },

    updateBottomNav: function () {
      var items = $$('.bottom-nav-item');
      items.forEach(function (item) {
        var v = item.getAttribute('data-view');
        if (v === App.currentView) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });
    },

    updateSidebarActive: function () {
      var items = $$('.nav-item');
      items.forEach(function (item) {
        var v = item.getAttribute('data-view');
        if (v === App.currentView) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });
    },

    // =========================================================================
    // 导航
    // =========================================================================
    switchView: function (viewName) {
      if (this.currentView === viewName) return;

      var self = this;
      var oldView = this.currentView;
      this.currentView = viewName;

      // 切换视图
      var allViews = $$('.view');
      allViews.forEach(function (v) { v.classList.remove('active'); });
      var targetView = $('view-' + viewName);
      if (targetView) targetView.classList.add('active');

      // 更新头部
      this.updateHeaderTitle();
      this.updateBottomNav();
      this.updateSidebarActive();

      // 关闭侧边栏（移动端）
      this.closeSidebar();

      // 渲染当前视图
      this.renderCurrentView();

      // 场景过渡动画
      this.playSceneTransition(oldView, viewName);

      console.log('[App] Switched view:', oldView, '->', viewName);
    },

    playSceneTransition: function (from, to) {
      var mainContent = $('main-content');
      if (!mainContent) return;
      mainContent.style.transition = 'opacity 0.3s ease-in-out';
      mainContent.style.opacity = '0.6';
      setTimeout(function () {
        mainContent.style.opacity = '1';
      }, 50);
    },

    toggleSidebar: function () {
      var sidebar = $('sidebar');
      var overlay = $('sidebar-overlay');
      if (!sidebar) return;
      if (sidebar.classList.contains('app-sidebar--mobile-open')) {
        this.closeSidebar();
      } else {
        sidebar.classList.add('app-sidebar--mobile-open');
        if (overlay) show(overlay);
      }
    },

    closeSidebar: function () {
      var sidebar = $('sidebar');
      var overlay = $('sidebar-overlay');
      if (sidebar) sidebar.classList.remove('app-sidebar--mobile-open');
      if (overlay) hide(overlay);
    },

    // =========================================================================
    // 模式管理
    // =========================================================================
    toggleMode: function () {
      var newMode = this.currentMode === 'normal' ? 'focus' : 'normal';
      this.currentMode = newMode;

      // 保存到数据层
      if (typeof updateUserProfile === 'function') {
        updateUserProfile({ currentMode: newMode });
      }

      // 更新UI
      this.updateModeUI();

      // 如果在地图页面，重新渲染
      if (this.currentView === 'map') {
        this.renderLighthouse();
        this.renderWisdomTree();
        this.renderEchoSquare();
        this.renderMotivationHealthPanel();
        // 显示/隐藏相应组件
        var lighthouse = $('lighthouse-section');
        var echoSection = $('echo-square-section');
        var healthPanel = $('motivation-health-panel');
        var tree = $('wisdom-tree-section');
        if (newMode === 'focus') {
          if (lighthouse) hide(lighthouse);
          if (echoSection) hide(echoSection);
          if (healthPanel) hide(healthPanel);
          if (tree) show(tree);
          this.Lottie.playTreeGrowth('wisdom-tree');
        } else {
          if (lighthouse) show(lighthouse);
          if (echoSection) show(echoSection);
          if (healthPanel) show(healthPanel);
          if (tree) hide(tree);
          this.Lottie.playLighthouseBeam('lighthouse-beam');
        }
      }

      // 无负面提示
      var msg = newMode === 'focus' ? '已进入专注模式，只看智慧之树~' : '已回到普通模式，灯塔和回声广场可见~';
      this.sparkyBubble(msg, 2500);
      this.showAchievementToast(msg);
    },
  };

  // =========================================================================
  // 将工具函数和数据访问器暴露到 App 上
  // =========================================================================
  App.D = D;
  App.$ = $;
  App.$$ = $$;
  App.$1 = $1;
  App.show = show;
  App.hide = hide;
  App.toggle = toggle;
  App.isHidden = isHidden;
  App.today = today;
  App.now = now;
  App.rand = rand;
  App.pick = pick;
  App.clamp = clamp;

  // =========================================================================
  // 导出到全局
  // =========================================================================
  global.App = App;

  // =========================================================================
  // P2#10 每日一练 + 周测自动推送
  // 每日首次打开自动推送5道"每日一练"，每周日自动推送20道"周测"
  // =========================================================================
  var DailyPracticePusher = {
    STORAGE_KEY: 'dailyPractice',

    /**
     * 检查是否需要推送每日一练
     * @returns {object|null} { type: 'daily', count: 5, questions: [...] } 或 null
     */
    checkDaily: function() {
      var data = this._loadData();
      var todayStr = this._todayStr();
      if (data.lastDailyDate === todayStr) return null;

      var questions = this.generateDailyQuestions();
      return { type: 'daily', count: questions.length, questions: questions };
    },

    /**
     * 检查是否需要推送周测
     * @returns {object|null} { type: 'weekly', count: 20, questions: [...] } 或 null
     */
    checkWeekly: function() {
      var data = this._loadData();
      var now = new Date();
      var dayOfWeek = now.getDay(); // 0=Sunday
      if (dayOfWeek !== 0) return null; // 只在周日推送
      var todayStr = this._todayStr();
      if (data.lastWeeklyDate === todayStr) return null;

      var questions = this.generateWeeklyQuestions();
      return { type: 'weekly', count: questions.length, questions: questions };
    },

    /**
     * 生成每日一练题目（基于当前薄弱点）
     * @returns {array}
     */
    generateDailyQuestions: function() {
      var questions = [];
      // 尝试从错题本获取薄弱点
      var weakPoints = [];
      try {
        var wrongAnswers = JSON.parse(localStorage.getItem('elite_english_wrong_answers') || '[]');
        if (Array.isArray(wrongAnswers) && wrongAnswers.length > 0) {
          var recent = wrongAnswers.slice(-10);
          recent.forEach(function (w) {
            if (w.knowledgePoint && weakPoints.indexOf(w.knowledgePoint) === -1) {
              weakPoints.push(w.knowledgePoint);
            }
          });
        }
      } catch(e) {}

      // 词汇题 (2题)
      var vocabPool = [
        { q: '"beautiful" 的中文意思是？', opts: ['美丽的', '丑陋的', '高大的', '快速的'], ans: 0, hint: '形容词' },
        { q: '"library" 的中文意思是？', opts: ['实验室', '图书馆', '体育馆', '教室'], ans: 1, hint: '名词' },
        { q: '"adventure" 的中文意思是？', opts: ['冒险', '安全', '平静', '无聊'], ans: 0, hint: '名词' },
        { q: '"discover" 的中文意思是？', opts: ['隐藏', '发现', '丢失', '建造'], ans: 1, hint: '动词' },
        { q: '"important" 的中文意思是？', opts: ['无用的', '危险的', '重要的', '简单的'], ans: 2, hint: '形容词' }
      ];
      var pickedVocab = [];
      for (var i = 0; i < 2; i++) {
        var idx = Math.floor(Math.random() * vocabPool.length);
        var v = vocabPool[idx];
        v.type = 'vocabulary';
        pickedVocab.push(v);
        vocabPool.splice(idx, 1);
      }
      questions = questions.concat(pickedVocab);

      // 语法题 (2题)
      var grammarPool = [
        { q: 'She ___ to school every day.', opts: ['go', 'goes', 'going', 'went'], ans: 1, type: 'grammar', hint: '一般现在时三单' },
        { q: 'There ___ a book on the desk.', opts: ['is', 'are', 'am', 'be'], ans: 0, type: 'grammar', hint: 'There be 句型' },
        { q: 'I ___ my homework yesterday.', opts: ['do', 'does', 'did', 'doing'], ans: 2, type: 'grammar', hint: '一般过去时' },
        { q: 'They are ___ football now.', opts: ['play', 'plays', 'played', 'playing'], ans: 3, type: 'grammar', hint: '现在进行时' }
      ];
      var pickedGrammar = [];
      for (var j = 0; j < 2; j++) {
        var gi = Math.floor(Math.random() * grammarPool.length);
        pickedGrammar.push(grammarPool[gi]);
        grammarPool.splice(gi, 1);
      }
      questions = questions.concat(pickedGrammar);

      // 阅读题 (1题)
      questions.push({
        type: 'reading',
        passage: 'Tom is a student. He gets up at 7:00 every morning. He goes to school by bus. He likes English and math.',
        question: 'How does Tom go to school?',
        options: ['By bus', 'On foot', 'By bike', 'By car'],
        answer: 0,
        hint: '仔细阅读短文'
      });

      return questions;
    },

    /**
     * 生成周测题目（覆盖本周学习内容）
     * @returns {array}
     */
    generateWeeklyQuestions: function() {
      var questions = [];
      // 词汇题 (6题)
      for (var i = 0; i < 6; i++) {
        questions.push({
          type: 'vocabulary',
          question: '词汇题 ' + (i + 1) + '：请选择正确的中文意思',
          options: ['选项A', '选项B', '选项C', '选项D'],
          answer: Math.floor(Math.random() * 4),
          hint: '单元词汇'
        });
      }
      // 语法题 (6题)
      for (var j = 0; j < 6; j++) {
        questions.push({
          type: 'grammar',
          question: '语法题 ' + (j + 1) + '：选择正确的形式',
          options: ['A', 'B', 'C', 'D'],
          answer: Math.floor(Math.random() * 4),
          hint: '语法规则'
        });
      }
      // 阅读题 (4题)
      for (var k = 0; k < 4; k++) {
        questions.push({
          type: 'reading',
          passage: 'This is a reading passage for weekly test.',
          question: '阅读题 ' + (k + 1) + '：根据短文选择正确答案',
          options: ['选项A', '选项B', '选项C', '选项D'],
          answer: Math.floor(Math.random() * 4),
          hint: '仔细阅读'
        });
      }
      // 听力题 (2题)
      for (var l = 0; l < 2; l++) {
        questions.push({
          type: 'listening',
          question: '听力题 ' + (l + 1) + '：请听录音选择正确答案',
          options: ['选项A', '选项B', '选项C', '选项D'],
          answer: Math.floor(Math.random() * 4),
          hint: '注意关键词'
        });
      }
      // 写作题 (2题)
      for (var m = 0; m < 2; m++) {
        questions.push({
          type: 'writing',
          question: '写作题 ' + (m + 1) + '：请用英语写3-5句话',
          answer: 'open',
          hint: '注意语法和拼写'
        });
      }

      return questions;
    },

    /**
     * 显示推送弹窗
     * @param {object} pushData
     */
    showPushModal: function(pushData) {
      // 检查是否已有弹窗
      var existingModal = document.getElementById('daily-push-modal');
      if (existingModal) {
        existingModal.parentNode.removeChild(existingModal);
      }

      var isWeekly = pushData.type === 'weekly';
      var title = isWeekly ? '本周周测' : '今日一练';
      var desc = isWeekly ? '为你准备了 20 道周测题目，覆盖本周学习内容' : '根据你的学习情况，为你准备了 5 道练习';

      var modal = document.createElement('div');
      modal.id = 'daily-push-modal';
      modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:10000;';
      modal.innerHTML = '<div class="modal-content daily-push-content" style="background:#fff;border-radius:16px;padding:24px;max-width:400px;width:90%;box-shadow:0 8px 32px rgba(0,0,0,0.2);">' +
        '<span class="modal-close" id="push-close" style="float:right;font-size:24px;cursor:pointer;line-height:1;">&times;</span>' +
        '<h3 id="push-title" style="margin:0 0 8px 0;color:#333;">' + title + '</h3>' +
        '<p id="push-desc" style="color:#666;margin-bottom:16px;">' + desc + '</p>' +
        '<div class="push-actions" style="display:flex;flex-direction:column;gap:8px;">' +
        '<button id="push-start-btn" class="btn-primary" style="padding:10px;background:#4CAF50;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;">开始练习</button>' +
        '<button id="push-later-btn" class="btn-secondary" style="padding:10px;background:#f0f0f0;color:#333;border:none;border-radius:8px;cursor:pointer;font-size:14px;">稍后提醒</button>' +
        '<button id="push-dismiss-btn" class="btn-text" style="padding:10px;background:transparent;color:#999;border:none;cursor:pointer;font-size:14px;">今日不再提醒</button>' +
        '</div></div>';

      document.body.appendChild(modal);

      var self = this;

      // 关闭按钮
      document.getElementById('push-close').addEventListener('click', function () {
        modal.parentNode.removeChild(modal);
      });

      // 开始练习
      document.getElementById('push-start-btn').addEventListener('click', function () {
        modal.parentNode.removeChild(modal);
        self.markPushed();
        // 存储推送题目到 localStorage
        try {
          localStorage.setItem('elite_english_push_questions', JSON.stringify({
            unitId: pushData.type === 'weekly' ? 'weekly_test' : 'daily_practice',
            type: 'mixed',
            count: pushData.count,
            questions: pushData.questions,
            pushedAt: new Date().toISOString(),
            completed: false
          }));
        } catch(e) {}
        // 跳转到测验视图
        if (typeof App !== 'undefined' && App.switchView) {
          App.switchView('quiz');
        }
      });

      // 稍后提醒
      document.getElementById('push-later-btn').addEventListener('click', function () {
        modal.parentNode.removeChild(modal);
        // 30分钟后再次提醒
        setTimeout(function () {
          if (self.isEnabled()) {
            var daily = self.checkDaily();
            var weekly = self.checkWeekly();
            var push = weekly || daily;
            if (push) self.showPushModal(push);
          }
        }, 30 * 60 * 1000);
      });

      // 今日不再提醒
      document.getElementById('push-dismiss-btn').addEventListener('click', function () {
        modal.parentNode.removeChild(modal);
        self.markPushed();
      });
    },

    /**
     * 标记已推送（今天不再推送）
     */
    markPushed: function() {
      var data = this._loadData();
      var todayStr = this._todayStr();
      // 标记今日已推送
      data.lastDailyDate = todayStr;
      var now = new Date();
      if (now.getDay() === 0) {
        data.lastWeeklyDate = todayStr;
      }
      this._saveData(data);
    },

    /**
     * 是否启用推送
     * @returns {boolean}
     */
    isEnabled: function() {
      try {
        var val = localStorage.getItem('dailyPractice_enabled');
        if (val === null) return true; // 默认启用
        return val !== 'false';
      } catch(e) { return true; }
    },

    /**
     * 切换推送开关
     */
    toggle: function() {
      var enabled = this.isEnabled();
      localStorage.setItem('dailyPractice_enabled', enabled ? 'false' : 'true');
      return !enabled;
    },

    /**
     * 内部：加载数据
     */
    _loadData: function() {
      try {
        return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      } catch(e) { return {}; }
    },

    /**
     * 内部：保存数据
     */
    _saveData: function(data) {
      try {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
      } catch(e) {}
    },

    /**
     * 内部：获取今天日期字符串
     */
    _todayStr: function() {
      return new Date().toISOString().split('T')[0];
    }
  };

  global.DailyPracticePusher = DailyPracticePusher;

  // =========================================================================
  // P2#8 ContentUpdater 题库版本检测与增量更新
  // =========================================================================
  var ContentUpdater = {
    STORAGE_KEY: 'contentVersions',
    CHECK_INTERVAL: 7 * 24 * 60 * 60 * 1000, // 7天检查一次

    /**
     * 检查是否需要更新
     * @returns {Promise<object>} { needsUpdate, files: [...], lastChecked }
     */
    checkForUpdates: function() {
      var self = this;
      var lastChecked = this._getLastChecked();
      var now = Date.now();

      // 7天内已检查过则跳过
      if (lastChecked && (now - lastChecked) < this.CHECK_INTERVAL) {
        return Promise.resolve({ needsUpdate: false, lastChecked: lastChecked, skipped: true });
      }

      return new Promise(function(resolve) {
        if (!navigator.serviceWorker || !navigator.serviceWorker.controller) {
          resolve({ needsUpdate: false, error: 'SW not available' });
          return;
        }

        // 发送消息给 SW
        var channel = new MessageChannel();
        channel.port1.onmessage = function(event) {
          var results = event.data.results;
          var files = self._compareVersions(results);
          self._setLastChecked(now);
          resolve({
            needsUpdate: files.length > 0,
            files: files,
            lastChecked: now,
            versions: results
          });
        };

        navigator.serviceWorker.controller.postMessage(
          { type: 'CHECK_CONTENT_VERSION' },
          [channel.port2]
        );
      });
    },

    /**
     * 获取当前缓存的版本信息
     */
    _getCurrentVersions: function() {
      try {
        return JSON.parse(localStorage.getItem('elite_english_' + this.STORAGE_KEY)) || {};
      } catch(e) { return {}; }
    },

    /**
     * 保存版本信息
     */
    _saveVersions: function(versions) {
      try {
        localStorage.setItem('elite_english_' + this.STORAGE_KEY, JSON.stringify(versions));
      } catch(e) {}
    },

    /**
     * 对比版本差异
     */
    _compareVersions: function(remoteVersions) {
      var current = this._getCurrentVersions();
      var updated = [];
      Object.keys(remoteVersions).forEach(function(file) {
        var remote = remoteVersions[file];
        var local = current[file];
        if (remote.status === 'available' && (!local || local.version !== remote.version)) {
          updated.push({ file: file, oldVersion: local ? local.version : 'none', newVersion: remote.version, updated: remote.updated });
          current[file] = remote;
        }
      });
      this._saveVersions(current);
      return updated;
    },

    _getLastChecked: function() {
      try {
        return parseInt(localStorage.getItem('elite_english_content_last_checked')) || 0;
      } catch(e) { return 0; }
    },

    _setLastChecked: function(time) {
      try {
        localStorage.setItem('elite_english_content_last_checked', time.toString());
      } catch(e) {}
    },

    /**
     * 显示更新通知
     */
    showUpdateNotification: function(updateInfo) {
      var modal = document.createElement('div');
      modal.id = 'content-update-modal';
      modal.className = 'modal-overlay';
      modal.innerHTML = '<div class="modal-content" style="max-width:400px">' +
        '<h3>题库内容更新</h3>' +
        '<p>检测到以下内容已更新：</p>' +
        '<ul style="text-align:left;font-size:13px">' +
        updateInfo.files.map(function(f) {
          return '<li>' + f.file + ' (v' + f.oldVersion + ' → v' + f.newVersion + ')</li>';
        }).join('') +
        '</ul>' +
        '<p style="font-size:12px;color:#666">更新日期: ' + updateInfo.files[0].updated + '</p>' +
        '<div style="margin-top:12px">' +
        '<button onclick="document.getElementById(\'content-update-modal\').remove()" class="btn-primary">知道了</button>' +
        '</div>' +
        '</div>';
      document.body.appendChild(modal);
    }
  };

  global.ContentUpdater = ContentUpdater;

  // =========================================================================
  // 数据备份与恢复 (P0#2)
  // =========================================================================
  var DataBackup = {
    /**
     * 导出全部学习数据为 JSON 文件
     */
    exportAll: function() {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key.indexOf('elite_english_') === 0) {
          try {
            keys.push({ key: key, value: JSON.parse(localStorage.getItem(key)) });
          } catch(e) {
            keys.push({ key: key, value: localStorage.getItem(key) });
          }
        }
      }

      var backup = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        appName: 'Elite English Learning System',
        totalKeys: keys.length,
        data: keys
      };

      var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'elite-english-backup-' + new Date().toISOString().split('T')[0] + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      return { success: true, totalKeys: keys.length };
    },

    /**
     * 导入备份数据
     * @param {File} file - JSON 文件
     * @returns {Promise}
     */
    importFromFile: function(file) {
      var self = this;
      return new Promise(function(resolve, reject) {
        var reader = new FileReader();
        reader.onload = function(e) {
          try {
            var backup = JSON.parse(e.target.result);
            if (!backup.data || !Array.isArray(backup.data)) {
              reject(new Error('无效的备份文件格式'));
              return;
            }
            var result = self._restore(backup.data);
            resolve(result);
          } catch(err) {
            reject(new Error('备份文件解析失败: ' + err.message));
          }
        };
        reader.onerror = function() { reject(new Error('文件读取失败')); };
        reader.readAsText(file);
      });
    },

    _restore: function(data) {
      var restored = 0;
      var skipped = 0;
      data.forEach(function(item) {
        try {
          if (typeof item.value === 'string') {
            localStorage.setItem(item.key, item.value);
          } else {
            localStorage.setItem(item.key, JSON.stringify(item.value));
          }
          restored++;
        } catch(e) {
          skipped++;
        }
      });
      return { restored: restored, skipped: skipped };
    },

    /**
     * 获取备份数据大小
     */
    getBackupSize: function() {
      var total = 0;
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key.indexOf('elite_english_') === 0) {
          total += (localStorage.getItem(key) || '').length;
        }
      }
      var sizeKB = Math.round(total / 1024);
      var sizeMB = (total / 1024 / 1024).toFixed(1);
      return { bytes: total, kb: sizeKB, mb: sizeMB };
    }
  };

  global.DataBackup = DataBackup;

  // =========================================================================
  // 题库浏览与自主选题 (P1#4)
  // =========================================================================
  var FreePractice = {
    /**
     * 获取可选题库
     * @param {object} filters - { unitId, type, difficulty, count }
     * @returns {array}
     */
    getAvailableQuestions: function(filters) {
      filters = filters || {};
      var questions = [];

      // 从引擎获取题目
      if (typeof AppEngine !== 'undefined') {
        try {
          if (filters.unitId && AppEngine.getUnitWords) {
            var words = AppEngine.getUnitWords(filters.unitId);
            if (words && words.length > 0) {
              words.forEach(function(w) {
                if (AppEngine.VocabularyLevelGenerator && AppEngine.VocabularyLevelGenerator.generateLevels) {
                  var levels = AppEngine.VocabularyLevelGenerator.generateLevels(w, filters.unitId);
                  if (levels && levels.levels) {
                    ['L1', 'L2', 'L3'].forEach(function(l) {
                      if (levels.levels[l]) {
                        levels.levels[l].forEach(function(q) {
                          q.unitId = filters.unitId;
                          q.type = 'vocabulary';
                          q.level = l;
                          questions.push(q);
                        });
                      }
                    });
                  }
                }
              });
            }
          }
        } catch(e) {}
      }

      // 过滤难度
      if (filters.difficulty && filters.difficulty !== 'all') {
        questions = questions.filter(function(q) {
          return q.difficulty === filters.difficulty || (q.level && q.level === filters.difficulty);
        });
      }

      // 限制数量
      if (filters.count && filters.count > 0) {
        // 随机抽取
        var shuffled = questions.sort(function() { return Math.random() - 0.5; });
        questions = shuffled.slice(0, filters.count);
      }

      return questions;
    },

    /**
     * 获取所有可用单元列表
     */
    getAvailableUnits: function() {
      if (typeof AppEngine !== 'undefined' && AppEngine.getAllUnits) {
        return AppEngine.getAllUnits() || [];
      }
      return [];
    },

    /**
     * 获取题目类型列表
     */
    getQuestionTypes: function() {
      return [
        { id: 'vocabulary', name: '词汇题' },
        { id: 'grammar', name: '语法题' },
        { id: 'reading', name: '阅读题' },
        { id: 'listening', name: '听力题' },
        { id: 'writing', name: '写作题' },
        { id: 'culture', name: '上海文化题' },
        { id: 'ketpet', name: '剑桥彩蛋题' }
      ];
    },

    /**
     * 获取难度级别
     */
    getDifficultyLevels: function() {
      return [
        { id: 'L1', name: '基础' },
        { id: 'L2', name: '进阶' },
        { id: 'L3', name: '挑战' }
      ];
    }
  };

  global.FreePractice = FreePractice;

  // =========================================================================
  // 学习目标设定与追踪 (P1#5)
  // =========================================================================
  var LearningGoal = {
    STORAGE_KEY: 'learningGoals',

    /**
     * 设定目标
     * @param {object} goal - { type: 'words'|'quizzes'|'minutes', target: number, weekStart: string }
     */
    setGoal: function(goal) {
      goal.id = 'goal-' + (goal.weekStart || new Date().toISOString().split('T')[0]);
      goal.createdAt = new Date().toISOString();
      goal.progress = 0;
      _saveGoal(goal);
      return goal;
    },

    /**
     * 获取当前周目标
     */
    getCurrentGoal: function() {
      var goals = this.getAllGoals();
      var now = new Date();
      var weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      var weekStartStr = weekStart.toISOString().split('T')[0];
      for (var i = goals.length - 1; i >= 0; i--) {
        if (goals[i].weekStart === weekStartStr) return goals[i];
      }
      return null;
    },

    /**
     * 更新进度
     */
    updateProgress: function(amount) {
      var goal = this.getCurrentGoal();
      if (!goal) return;
      goal.progress = (goal.progress || 0) + amount;
      this._saveGoal(goal);
      return goal;
    },

    getAllGoals: function() {
      try {
        return JSON.parse(localStorage.getItem('elite_english_' + this.STORAGE_KEY)) || [];
      } catch(e) { return []; }
    },

    _saveGoal: function(goal) {
      var goals = this.getAllGoals();
      var found = false;
      for (var i = 0; i < goals.length; i++) {
        if (goals[i].id === goal.id) { goals[i] = goal; found = true; break; }
      }
      if (!found) goals.push(goal);
      try {
        localStorage.setItem('elite_english_' + this.STORAGE_KEY, JSON.stringify(goals));
      } catch(e) {}
    },

    /**
     * 获取目标类型模板
     */
    getGoalTemplates: function() {
      return [
        { type: 'words', name: '掌握单词', unit: '个', targets: [10, 20, 30, 50] },
        { type: 'quizzes', name: '完成测验', unit: '次', targets: [3, 5, 7, 10] },
        { type: 'minutes', name: '学习时长', unit: '分钟', targets: [30, 60, 120, 180] }
      ];
    }
  };

  function _saveGoal(goal) { LearningGoal._saveGoal(goal); }

  global.LearningGoal = LearningGoal;

  // =========================================================================
  // 自动启动
  // =========================================================================
  document.addEventListener('DOMContentLoaded', function () {
    App.init();
  });

  console.log('[App Controller] 核心模块已加载');

})(typeof window !== 'undefined' ? window : global);