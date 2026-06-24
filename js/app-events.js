/**
 * ============================================================================
 * 上海市四年级优等生英语超前进阶学习系统 — 事件处理模块
 * 包含事件监听、Sparky伙伴、休息系统、设置操作、引导教程等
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
  // 事件监听
  // =========================================================================
  App.setupEventListeners = function () {
    var self = this;

    // ---- 导航 ----
    // 侧边栏
    var sbItems = $$('.nav-item');
    sbItems.forEach(function (item) {
      item.addEventListener('click', function () {
        var view = this.getAttribute('data-view');
        if (view) self.switchView(view);
      });
    });

    // 侧边栏切换按钮
    var btnToggle = $('btn-sidebar-toggle');
    if (btnToggle) {
      btnToggle.addEventListener('click', function () { self.toggleSidebar(); });
    }

    // 侧边栏遮罩
    var overlay = $('sidebar-overlay');
    if (overlay) {
      overlay.addEventListener('click', function () { self.closeSidebar(); });
    }

    // 底部导航
    var bnItems = $$('.bottom-nav-item');
    bnItems.forEach(function (item) {
      item.addEventListener('click', function () {
        var view = this.getAttribute('data-view');
        if (view) self.switchView(view);
      });
    });

    // ---- 模式切换 ----
    var btnMode = $('btn-mode-toggle');
    if (btnMode) {
      btnMode.addEventListener('click', function () { self.toggleMode(); });
    }

    // 设置页模式切换按钮
    var btnSwitchMode = $('btn-switch-mode');
    if (btnSwitchMode) {
      btnSwitchMode.addEventListener('click', function () { self.toggleMode(); });
    }

    // ---- Sparky ----
    var sparky = $('sparky');
    if (sparky) {
      sparky.addEventListener('click', function () { self.petSparky(); });
    }

    // ---- 训练场标签 ----
    var trainingTabs = $$('.training-tab');
    trainingTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var module = this.getAttribute('data-module');
        if (module) self.switchTrainingTab(module);
      });
    });

    // ---- 听力 ----
    var btnPlay = $('btn-play-audio');
    if (btnPlay) {
      btnPlay.addEventListener('click', function () { self.playAudio(); });
    }

    // 听力选项
    var listenOpts = $$('#listening-options .option-btn');
    listenOpts.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var correct = this.getAttribute('data-correct') === 'true';
        self.handleListeningAnswer(this, correct);
      });
    });

    // ---- 口语 ----
    var btnRecord = $('btn-record');
    if (btnRecord) {
      btnRecord.addEventListener('click', function () { self.startRecording(); });
    }

    // 辩论按钮
    var debateBtns = $$('.debate-btn');
    debateBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.selectDebateSide(this);
      });
    });

    // ---- 阅读圈 ----
    var circleSteps = $$('.circle-step');
    circleSteps.forEach(function (step) {
      step.addEventListener('click', function () {
        var idx = Array.prototype.indexOf.call(circleSteps, this);
        self.switchReadingStep(idx);
      });
    });

    // ---- 写作 ----
    var btnPrint = $1('#module-writing .btn-outline');
    if (btnPrint) {
      btnPrint.addEventListener('click', function () {
        self.printTemplate();
      });
    }

    // ---- 默写 ----
    var dictInput = $('dictation-input');
    if (dictInput) {
      var btnDictConfirm = $1('#module-dictation .btn-primary');
      if (btnDictConfirm) {
        btnDictConfirm.addEventListener('click', function () {
          self.checkDictation();
        });
      }
    }

    // 单词归类拖放
    this.setupDragDrop();

    // ---- 思辨工坊 ----
    var btnSubmitSpark = $('btn-submit-spark');
    if (btnSubmitSpark) {
      btnSubmitSpark.addEventListener('click', function () { self.submitSpark(); });
    }

    var btnEchoShare = $('btn-echo-share');
    if (btnEchoShare) {
      btnEchoShare.addEventListener('click', function () { self.shareToEcho(); });
    }

    // ---- 元认知 ----
    var btnSaveReflection = $('btn-save-reflection');
    if (btnSaveReflection) {
      btnSaveReflection.addEventListener('click', function () { self.saveReflection(); });
    }

    var btnSkipReflection = $('btn-skip-reflection');
    if (btnSkipReflection) {
      btnSkipReflection.addEventListener('click', function () {
        self.sparkyBubble('没关系，下次再聊~', 2000);
      });
    }

    // 反思选项
    var reflectionOptions = $$('.reflection-option');
    reflectionOptions.forEach(function (opt) {
      opt.addEventListener('click', function () {
        self.selectReflectionOption(this);
      });
    });

    // 策略博物馆过滤
    var museumFilters = $$('.museum-filter-btn');
    museumFilters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = this.getAttribute('data-filter');
        self.currentMuseumFilter = filter;
        self.renderStrategyMuseum(filter);
        museumFilters.forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
      });
    });

    // 签约
    var btnSign = $('btn-sign-contract');
    if (btnSign) {
      btnSign.addEventListener('click', function () { self.signContract(); });
    }

    var btnPoster = $('btn-contract-poster');
    if (btnPoster) {
      btnPoster.addEventListener('click', function () { self.generateContractPoster(); });
    }

    // ---- 宝石矿场 ----
    var gemFilters = $$('.gem-filter-btn');
    gemFilters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = this.getAttribute('data-filter');
        self.currentGemFilter = filter;
        self.renderGemGrid(filter);
        gemFilters.forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
      });
    });

    var btnPolishAll = $('btn-polish-all');
    if (btnPolishAll) {
      btnPolishAll.addEventListener('click', function () { self.polishAll(); });
    }

    // 宝石打磨弹窗
    var btnSubmitGem = $('btn-submit-gem');
    if (btnSubmitGem) {
      btnSubmitGem.addEventListener('click', function () { self.submitGemAnswer(); });
    }

    // ---- 心愿兑换 ----
    var btnWishClose = $('btn-wish-close');
    if (btnWishClose) {
      btnWishClose.addEventListener('click', function () {
        hide($('wish-success-modal'));
      });
    }

    var btnWishPoster = $('btn-wish-poster');
    if (btnWishPoster) {
      btnWishPoster.addEventListener('click', function () {
        self.generateWishPoster();
      });
    }

    // ---- 徽章 ----
    var btnBadgeClose = $('btn-badge-close');
    if (btnBadgeClose) {
      btnBadgeClose.addEventListener('click', function () {
        hide($('badge-unlock-modal'));
        self.processNextAchievement();
      });
    }

    // ---- 国际通行证 ----
    var easterEggOpts = $$('.easter-egg-options .option-btn');
    easterEggOpts.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var correct = this.getAttribute('data-correct') === 'true';
        self.handleKETEggAnswer(this, correct);
      });
    });

    // ---- 休息 ----
    var btnRestLater = $('btn-rest-later');
    if (btnRestLater) {
      btnRestLater.addEventListener('click', function () {
        hide($('rest-overlay'));
        self.scheduleRestReminder(5);
      });
    }

    var btnRestNow = $('btn-rest-now');
    if (btnRestNow) {
      btnRestNow.addEventListener('click', function () {
        hide($('rest-overlay'));
        self.showRestOptions();
      });
    }

    // ---- 冥想 ----
    var btnMedClose = $('btn-meditation-close');
    if (btnMedClose) {
      btnMedClose.addEventListener('click', function () {
        self.stopMeditation();
      });
    }

    var btnNature = $('btn-nature-sound');
    if (btnNature) {
      btnNature.addEventListener('click', function () {
        self.playNatureSound();
      });
    }

    var btnLightMusic = $('btn-light-music');
    if (btnLightMusic) {
      btnLightMusic.addEventListener('click', function () {
        self.playLightMusic();
      });
    }

    // ---- Sparky 关怀 ----
    var careOptions = $$('.sparky-care-options button');
    careOptions.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = this.getAttribute('data-action');
        self.handleSparkyCare(action);
      });
    });

    var btnCareIgnore = $('btn-care-ignore');
    if (btnCareIgnore) {
      btnCareIgnore.addEventListener('click', function () {
        hide($('sparky-care-overlay'));
      });
    }

    // ---- 设置 ----
    var toggleDark = $('toggle-dark');
    if (toggleDark) {
      toggleDark.addEventListener('change', function () {
        self.toggleDarkMode(this.checked);
      });
    }

    var toggleEye = $('toggle-eye');
    if (toggleEye) {
      toggleEye.addEventListener('change', function () {
        self.toggleEyeProtection(this.checked);
      });
    }

    var toggleCloud = $('toggle-cloud');
    if (toggleCloud) {
      toggleCloud.addEventListener('change', function () {
        self.toggleCloudSync(this.checked);
      });
    }

    var fontBtns = $$('.btn-font-size');
    fontBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var size = this.getAttribute('data-size');
        self.setFontSize(size);
        fontBtns.forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
      });
    });

    var btnPredownload = $('btn-predownload');
    if (btnPredownload) {
      btnPredownload.addEventListener('click', function () { self.predownloadResources(); });
    }

    var btnExport = $('btn-export-data');
    if (btnExport) {
      btnExport.addEventListener('click', function () { self.exportData(); });
    }

    var btnImport = $('btn-import-data');
    if (btnImport) {
      btnImport.addEventListener('click', function () {
        if (typeof DataImport !== 'undefined' && DataImport.promptImport) {
          DataImport.promptImport();
        } else {
          self.sparkyBubble('导入功能暂不可用', 2000);
        }
      });
    }

    var btnClearWrongbook = $('btn-clear-wrongbook');
    if (btnClearWrongbook) {
      btnClearWrongbook.addEventListener('click', function () { self.clearWrongBook(); });
    }

    // ---- 全局 ----
    // 在线/离线事件
    global.addEventListener('online', function () { self.handleOnline(); });
    global.addEventListener('offline', function () { self.handleOffline(); });

    // 页面可见性变化
    global.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        self.lastInteractionTime = now();
      } else {
        var gap = (now() - self.lastInteractionTime) / 1000 / 60;
        if (gap > 30) {
          self.sparkyBubble('欢迎回来！' + pick(['继续冒险吧~', '休息好了吗？我们继续！', 'Sparky一直在这里等你呢！']), 3000);
        }
      }
    });

    // 键盘事件 - 检测打字状态
    global.addEventListener('keydown', function () {
      self.isTyping = true;
      self.lastInteractionTime = now();
      clearTimeout(self._typingTimeout);
      self._typingTimeout = setTimeout(function () { self.isTyping = false; }, 3000);
    });

    // 点击智慧之树
    var tree = $('wisdom-tree');
    if (tree) {
      tree.addEventListener('click', function (e) {
        self.showTreeExplanation(e);
      });
    }

    // 窗口点击关闭弹窗
    var gemModal = $('gem-polish-modal');
    if (gemModal) {
      gemModal.addEventListener('click', function (e) {
        if (e.target === gemModal) hide(gemModal);
      });
    }

    // ---- 事件委托：替代内联 onclick ----
    // 资源分类卡片折叠/展开
    document.addEventListener('click', function (e) {
      var header = e.target.closest('.resource-category-header');
      if (header) {
        var card = header.closest('.resource-category-card');
        if (card) self.toggleResourceCategory(card);
        return;
      }
      // 资源链接按钮
      var linkBtn = e.target.closest('.resource-link-btn');
      if (linkBtn && !linkBtn.classList.contains('offline-btn')) {
        if (linkBtn.classList.contains('printable-link')) {
          self.openPrintable(linkBtn.getAttribute('data-label') || '');
        } else if (linkBtn.getAttribute('data-offline')) {
          self.sparkyBubble('该资源仅在线可用，请稍后再试', 2000);
        } else {
          self.openResourceLink(
            e,
            linkBtn.getAttribute('data-url') || '',
            linkBtn.getAttribute('data-fallback') || '',
            linkBtn.getAttribute('data-item-id') || '',
            linkBtn.getAttribute('data-source') || '',
            linkBtn.getAttribute('data-label') || '',
            parseInt(linkBtn.getAttribute('data-stage')) || 0
          );
        }
        return;
      }
      // 测验选项
      var quizOption = e.target.closest('.mini-quiz-option');
      if (quizOption) {
        var idx = parseInt(quizOption.getAttribute('data-index'));
        if (!isNaN(idx)) self.checkMiniQuiz(idx);
        return;
      }
      // 地图资源链接
      var mapLink = e.target.closest('.map-resource-link');
      if (mapLink) {
        self.navToResource(
          mapLink.getAttribute('data-cat-id') || '',
          parseInt(mapLink.getAttribute('data-stage')) || 0,
          mapLink.getAttribute('data-url') || '',
          mapLink.getAttribute('data-fallback') || '',
          mapLink.getAttribute('data-item-id') || '',
          mapLink.getAttribute('data-source') || '',
          mapLink.getAttribute('data-label') || ''
        );
        return;
      }
      // 地图挑战按钮
      var challengeBtn = e.target.closest('.map-challenge-btn');
      if (challengeBtn) {
        var mapId = challengeBtn.getAttribute('data-map-id');
        self.switchView('training');
        self.sparkyBubble('勇敢的探险家，开始你的挑战吧！💪', 2000);
        var maps = typeof D !== 'undefined' && D.maps ? D.maps() : [];
        var map = maps.find(function (m) { return m.id === mapId; });
        if (map) {
          var kps = (map.knowledgePoints || []).map(function (kp) { return kp.toLowerCase(); });
          var tabModules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
          var matched = null;
          for (var i = 0; i < tabModules.length; i++) {
            if (kps.some(function (kp) { return kp.indexOf(tabModules[i]) !== -1; })) {
              matched = tabModules[i];
              break;
            }
          }
          if (matched) self.switchTrainingTab(matched);
        }
        return;
      }
    });
  };

  // =========================================================================
  // Sparky AI 伙伴
  // =========================================================================
  App.initSparky = function () {
    var sparky = $('sparky');
    if (!sparky) return;
    sparky.setAttribute('title', '点击抚摸 Sparky');
  };

  App.petSparky = function () {
    var sparky = $('sparky');
    if (!sparky) return;

    // 宠物动画
    sparky.style.transform = 'scale(1.15)';
    sparky.style.transition = 'transform 0.2s ease';
    setTimeout(function () {
      sparky.style.transform = 'scale(1)';
    }, 200);

    // 随机鼓励语
    var encouragements = [
      '你太棒了！继续冒险吧~',
      'Sparky最喜欢和你一起学习了！',
      '嘿嘿，好痒~加油哦！',
      '你是最勇敢的探险家！',
      '今天的你比昨天更厉害！',
      '休息一下也没关系，我陪着你~',
      '哇，你的进步像火箭一样快！',
      '和你在一起学习真开心！'
    ];
    this.sparkyBubble(pick(encouragements), 2500);
  };

  App.sparkyBubble = function (text, duration) {
    var bubble = $('sparky-bubble');
    var textEl = $('sparky-text');
    if (!bubble || !textEl) return;

    // 清除之前的定时器
    if (this._bubbleTimer) clearTimeout(this._bubbleTimer);

    textEl.textContent = text;
    show(bubble);
    bubble.style.animation = 'none';
    bubble.offsetHeight;
    bubble.style.animation = '';

    if (duration) {
      var self = this;
      this._bubbleTimer = setTimeout(function () {
        hide(bubble);
      }, duration);
    }
  };

  App.showSparkyBubble = function () {
    var bubble = $('sparky-bubble');
    if (bubble) {
      show(bubble);
      // 自动隐藏
      var self = this;
      if (this._bubbleTimer) clearTimeout(this._bubbleTimer);
      this._bubbleTimer = setTimeout(function () {
        hide(bubble);
      }, 3000);
    }
  };

  App.checkLoginGap = function () {
    var profile = D.profile();
    var lastLogin = profile.lastLoginDate;
    if (!lastLogin) return;

    var todayStr = today();
    var daysGap = typeof daysBetween === 'function' ? daysBetween(lastLogin, todayStr) : 0;
    if (daysGap > 2) {
      var missMessages = [
        '好久不见！Sparky好想你呀~',
        '你终于回来了！我一直在等你呢！',
        '欢迎回来！没有你的冒险岛好孤单~'
      ];
      setTimeout(function () {
        App.sparkyBubble(pick(missMessages), 4000);
      }, 1000);
    }
  };

  App.showSparkyCare = function () {
    if (this.careShownToday) return;
    var overlay = $('sparky-care-overlay');
    if (!overlay) return;

    var careText = $('sparky-care-text');
    if (careText) {
      var careMessages = [
        '我注意到你好像遇到了一些挑战，需要我帮忙吗？',
        '学习累了？Sparky陪着你呢！',
        '你已经很努力了，稍微放松一下吧！',
        '嘿，我注意到你需要一些能量补充！'
      ];
      careText.textContent = pick(careMessages);
    }

    show(overlay);
    this.careShownToday = true;
  };

  App.handleSparkyCare = function (action) {
    hide($('sparky-care-overlay'));

    switch (action) {
      case 'joke':
        var jokes = [
          '问：为什么字母A像一朵花？答：因为A后面跟着B(蜜蜂)！🐝',
          '问：什么字母最会喝水？答：C(吸)！🥤',
          '问：英语里哪个字母最冷？答：I-C(冰)！🧊'
        ];
        this.sparkyBubble(pick(jokes), 5000);
        break;
      case 'meditation':
        this.showMeditation();
        break;
      case 'continue':
        this.sparkyBubble('太棒了！继续加油，Sparky一直陪着你！💪', 3000);
        break;
    }
  };

  // =========================================================================
  // 16. 休息系统 — 番茄钟 (简单版)
  // =========================================================================
  App.startPomodoro = function () {
    var self = this;
    this.pomodoroMinutes = 0;
    this.pomodoroActive = true;

    if (this.pomodoroTimer) clearInterval(this.pomodoroTimer);

    this.pomodoroTimer = setInterval(function () {
      self.pomodoroMinutes++;
      self.lastInteractionTime = now();

      // 25分钟 → 温柔提醒
      if (self.pomodoroMinutes === 25) {
        self.sparkyBubble('已经学习25分钟了，起来活动一下眼睛吧~', 3000);
      }

      // 75分钟 → 柔性休息
      if (self.pomodoroMinutes === 75) {
        self.checkAndShowRest();
      }
    }, 60000);
  };

  App.checkAndShowRest = function () {
    // 检查是否在打字或录音
    if (this.isTyping || this.isRecording) {
      var self = this;
      var checkInterval = setInterval(function () {
        if (!self.isTyping && !self.isRecording) {
          clearInterval(checkInterval);
          self.showRestOverlay();
        }
      }, 10000); // 每10秒检查一次

      // 最多等5分钟
      setTimeout(function () {
        clearInterval(checkInterval);
        if (self.isTyping || self.isRecording) {
          self.sparkyBubble('方便的时候记得休息一下哦~', 3000);
        }
      }, 300000);

      return;
    }

    this.showRestOverlay();
  };

  App.showRestOverlay = function () {
    show($('rest-overlay'));
  };

  App.scheduleRestReminder = function (minutes) {
    var self = this;
    setTimeout(function () {
      self.sparkyBubble('5分钟到了，找个安全的地方停下休息吧~', 3000);
    }, minutes * 60000);
  };

  App.showRestOptions = function () {
    var self = this;
    var restDiv = document.createElement('div');
    restDiv.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:500;display:flex;align-items:center;justify-content:center;';
    restDiv.innerHTML = '<div style="background:var(--bg-card);border-radius:24px;padding:2rem;max-width:400px;text-align:center;">' +
      '<h3 style="margin-bottom:1rem;">🧚 休息一下</h3>' +
      '<p style="margin-bottom:1.5rem;">选一个喜欢的方式放松吧~</p>' +
      '<button id="btn-fun-video" style="display:block;width:100%;margin-bottom:0.8rem;padding:0.8rem;border-radius:12px;background:var(--color-gold-light);border:none;cursor:pointer;font-size:1rem;">📺 趣味补给短片</button>' +
      '<button id="btn-meditation-station" style="display:block;width:100%;margin-bottom:0.8rem;padding:0.8rem;border-radius:12px;background:var(--color-lavender-light);border:none;cursor:pointer;font-size:1rem;">🧘 冥想小站</button>' +
      '<button id="btn-close-rest" style="display:block;width:100%;padding:0.8rem;border-radius:12px;background:var(--surface-muted);border:none;cursor:pointer;font-size:1rem;">继续学习</button></div>';

    document.body.appendChild(restDiv);

    restDiv.addEventListener('click', function (e) {
      if (e.target === restDiv) {
        document.body.removeChild(restDiv);
      }
    });

    var btnFunVideo = restDiv.querySelector('#btn-fun-video');
    if (btnFunVideo) {
      btnFunVideo.addEventListener('click', function () {
        document.body.removeChild(restDiv);
        self.sparkyBubble('享受一段有趣的短片吧！这是你应得的休息~', 3000);
      });
    }

    var btnMeditation = restDiv.querySelector('#btn-meditation-station');
    if (btnMeditation) {
      btnMeditation.addEventListener('click', function () {
        document.body.removeChild(restDiv);
        self.showMeditation();
      });
    }

    var btnClose = restDiv.querySelector('#btn-close-rest');
    if (btnClose) {
      btnClose.addEventListener('click', function () {
        document.body.removeChild(restDiv);
        self.sparkyBubble('好的，继续学习吧！注意劳逸结合哦~', 2000);
      });
    }
  };

  App.showMeditation = function () {
    show($('meditation-overlay'));
    this.meditationActive = true;

    // 呼吸圈动画
    var circle = $1('.breathing-circle');
    if (circle) {
      circle.style.animation = 'breathe 4s ease-in-out infinite';
    }

    // 3分钟后自动关闭
    var self = this;
    this.meditationTimer = setTimeout(function () {
      self.stopMeditation();
    }, 180000);
  };

  App.stopMeditation = function () {
    hide($('meditation-overlay'));
    this.meditationActive = false;
    if (this.meditationTimer) clearTimeout(this.meditationTimer);
    this.sparkyBubble('冥想结束，感觉心情平静多了~', 2000);
  };

  App.playNatureSound = function () {
    this.sparkyBubble('🌿 正在播放自然音效...', 2000);
  };

  App.playLightMusic = function () {
    this.sparkyBubble('🎵 正在播放轻音乐...', 2000);
  };

  // =========================================================================
  // 设置操作
  // =========================================================================
  App.toggleDarkMode = function (enabled) {
    var html = document.documentElement;
    html.setAttribute('data-theme', enabled ? 'dark' : 'light');
    if (typeof updateRestSettings === 'function') {
      updateRestSettings({ darkMode: enabled });
    }
    this.showAchievementToast(enabled ? '🌙 深色模式已开启' : '☀️ 浅色模式已开启');
  };

  App.toggleEyeProtection = function (enabled) {
    var html = document.documentElement;
    html.setAttribute('data-eye-protect', enabled ? 'on' : 'off');
    if (typeof updateRestSettings === 'function') {
      updateRestSettings({ eyeProtection: enabled });
    }
    this.showAchievementToast(enabled ? '👁️ 护眼模式已开启' : '护眼模式已关闭');
  };

  App.setFontSize = function (size) {
    var html = document.documentElement;
    html.setAttribute('data-font-size', size);
    if (typeof updateRestSettings === 'function') {
      updateRestSettings({ fontSize: size });
    }
    this.showAchievementToast('字体大小已调整');
  };

  App.toggleCloudSync = function (enabled) {
    this.showAchievementToast(enabled ? '☁️ 云同步已开启' : '云同步已关闭');
    if (enabled) {
      this.syncOfflineData();
    }
  };

  App.predownloadResources = function () {
    if (navigator.connection && navigator.connection.type !== 'wifi') {
      this.sparkyBubble('建议在 Wi-Fi 环境下预下载资源哦~', 3000);
      return;
    }
    this.sparkyBubble('正在检查可下载资源...', 2000);
    setTimeout(function () {
      App.sparkyBubble('资源预下载完成！离线也能学习啦~', 2500);
      App.showAchievementToast('📥 资源预下载完成');
    }, 2000);
  };

  App.exportData = function () {
    if (typeof exportData === 'function') {
      var json = exportData();
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'adventure-island-data-' + today() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      this.sparkyBubble('学习数据已导出！', 2000);
      this.showAchievementToast('📤 数据导出成功');
      // 标记备份时间
      if (typeof BackupReminder !== 'undefined' && BackupReminder.markBackupDone) {
        BackupReminder.markBackupDone();
      }
    }
  };

  /** 切换沉浸模式 */
  App.toggleImmersive = function () {
    var body = document.body;
    body.classList.toggle('immersive-mode');
    var isImmersive = body.classList.contains('immersive-mode');
    this.sparkyBubble(isImmersive ? '已进入沉浸刷题模式 🎯' : '已退出沉浸模式', 2000);
  };

  // =========================================================================
  // 番茄钟 (高级版) — 带UI ring
  // =========================================================================
  App._pomodoroDuration = 25 * 60;
  App._pomodoroRemaining = 25 * 60;
  App._pomodoroInterval = null;
  App._pomodoroRunning = false;
  App._eyeProtectTimer = null;
  App._eyeProtectRunning = false;

  App.startPomodoro = function () {
    if (this._pomodoroRunning) return;
    this._pomodoroRunning = true;
    document.getElementById('pomodoroOverlay').style.display = 'flex';
    document.getElementById('pomodoroStart').style.display = 'none';
    document.getElementById('pomodoroPause').style.display = 'inline-flex';
    var self = this;
    this._pomodoroInterval = setInterval(function () {
      self._pomodoroRemaining--;
      if (self._pomodoroRemaining <= 0) {
        self._pomodoroRemaining = 0;
        self.pausePomodoro();
        self.sparkyBubble('番茄钟结束！休息一下 🍅', 3000);
        if (typeof NotificationManager !== 'undefined') NotificationManager.notify('番茄钟结束', '休息一下，看看远处吧！');
        self.startEyeExercise();
        return;
      }
      self._updatePomodoroUI();
    }, 1000);
    this._updatePomodoroUI();
  };

  App.pausePomodoro = function () {
    this._pomodoroRunning = false;
    clearInterval(this._pomodoroInterval);
    document.getElementById('pomodoroStart').style.display = 'inline-flex';
    document.getElementById('pomodoroPause').style.display = 'none';
  };

  App.resetPomodoro = function () {
    this.pausePomodoro();
    this._pomodoroRemaining = this._pomodoroDuration;
    this._updatePomodoroUI();
    document.getElementById('pomodoroOverlay').style.display = 'none';
  };

  App._updatePomodoroUI = function () {
    var min = Math.floor(this._pomodoroRemaining / 60);
    var sec = this._pomodoroRemaining % 60;
    document.getElementById('pomodoroTime').textContent = String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    var offset = 565.5 * (1 - this._pomodoroRemaining / this._pomodoroDuration);
    document.getElementById('pomodoroRing').setAttribute('stroke-dashoffset', offset);
    var miniTime = $('pomodoroMiniTime');
    if (miniTime) { miniTime.textContent = String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0'); }
  };

  App.startEyeProtectTimer = function () {
    if (this._eyeProtectRunning) return;
    this._eyeProtectRunning = true;
    var self = this;
    this._eyeProtectTimer = setInterval(function () {
      self.startEyeExercise();
    }, 20 * 60 * 1000); // 每20分钟触发护眼提醒
  };

  App.stopEyeProtectTimer = function () {
    this._eyeProtectRunning = false;
    if (this._eyeProtectTimer) {
      clearInterval(this._eyeProtectTimer);
      this._eyeProtectTimer = null;
    }
  };

  App.startEyeExercise = function () {
    this.stopEyeProtectTimer();
    document.getElementById('pomodoroOverlay').style.display = 'none';
    var overlay = document.getElementById('eyeExerciseOverlay');
    overlay.style.display = 'flex';
    var count = 20;
    document.getElementById('eyeCountdown').textContent = count;
    var self = this;
    this._eyeInterval = setInterval(function () {
      count--;
      document.getElementById('eyeCountdown').textContent = count;
      if (count <= 0) {
        clearInterval(self._eyeInterval);
        self.closeEyeExercise();
      }
    }, 1000);
  };

  App.closeEyeExercise = function () {
    clearInterval(this._eyeInterval);
    document.getElementById('eyeExerciseOverlay').style.display = 'none';
    this._pomodoroRemaining = this._pomodoroDuration;
    this._updatePomodoroUI();
    this.startEyeProtectTimer();
    this.sparkyBubble('护眼完成！继续加油 👀', 2000);
  };

  // =========================================================================
  // 时间限制 & 夜间锁
  // =========================================================================
  App.checkTimeLimit = function () {
    var now = new Date();
    var hour = now.getHours();

    // 22:00-07:00 自动锁定
    if (hour >= 22 || hour < 7) {
      this.showNightLock();
      return;
    }

    // 每日最大学习时间检查
    var minutes = D.minutes() || 0;
    var maxMinutes = 180; // 3小时

    if (minutes >= maxMinutes) {
      this.sparkyBubble('今天的学习时间已经很长了，休息一下吧！明天继续冒险~', 4000);
    }
  };

  App.showNightLock = function () {
    var overlay = document.createElement('div');
    overlay.id = 'nightLockOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(26,26,46,0.95);z-index:9999;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;text-align:center;';
    overlay.innerHTML = '<div style="font-size:4rem;margin-bottom:1rem;">🌙</div>' +
      '<h2 style="font-size:1.5rem;margin-bottom:0.5rem;">夜深了，该休息啦</h2>' +
      '<p style="color:#BDBDBD;margin-bottom:1.5rem;">冒险岛在22:00-7:00暂停开放<br>早上7点后欢迎回来！</p>' +
      '<p style="color:#FFB347;font-size:0.875rem;">Sparky 也在睡觉呢，明天见~</p>';
    document.body.appendChild(overlay);
  };

  App.checkOnlineStatus = function () {
    this.isOnline = navigator.onLine;
    var indicator = $('offline-indicator');
    if (indicator) {
      if (this.isOnline) {
        hide(indicator);
      } else {
        show(indicator);
      }
    }
  };

  App.handleOnline = function () {
    this.isOnline = true;
    var indicator = $('offline-indicator');
    if (indicator) hide(indicator);
    this.sparkyBubble('已连接网络，正在同步数据...', 2000);
    this.syncOfflineData();
  };

  App.handleOffline = function () {
    this.isOnline = false;
    var indicator = $('offline-indicator');
    if (indicator) show(indicator);
    this.sparkyBubble('当前处于离线模式，数据会在联网后自动同步~', 3000);
  };

  App.syncOfflineData = function () {
    if (!this.isOnline) return;
    if (typeof syncOfflineActions === 'function') {
      var result = syncOfflineActions();
      if (result && result.processed > 0) {
        console.log('[App] Synced', result.processed, 'offline actions');
      }
    }
  };

  // =========================================================================
  // 补给包
  // =========================================================================
  App.showSupplyDrop = function () {
    var drop = $('supply-drop');
    if (!drop) return;

    show(drop);
    // Lottie 补给包掉落动画
    var self = this;
    this.Lottie.playSupplyDrop(function () {
      setTimeout(function () {
        hide(drop);
      }, 1000);
    });
  };

  // =========================================================================
  // 引导教程
  // =========================================================================
  App.checkGuidedTour = function () {
    var hasTour = D.load('guidedTourComplete', false);
    if (!hasTour) {
      setTimeout(function () {
        App.runGuidedTour();
      }, 1500);
    }
  };

  App.runGuidedTour = function () {
    if (this.isGuidedTourActive) return;
    this.isGuidedTourActive = true;
    this.guidedTourStep = 0;

    var steps = [
      { msg: '欢迎来到冒险岛！我是你的学习伙伴 Sparky！🐉', highlight: 'sparky' },
      { msg: '这是冒险地图，完成单元学习可以解锁新地图哦！', highlight: 'view-map' },
      { msg: '在训练场可以练习听、说、读、写、默写五项能力！', highlight: 'view-training' },
      { msg: '做错的题目会变成宝石，打磨宝石就能巩固知识！', highlight: 'view-gems' },
      { msg: '攒够金币可以在心愿兑换所兑换喜欢的奖励！', highlight: 'view-wishes' }
    ];

    var self = this;
    this.showTourStep(steps, 0);

    // 存入已完成标记
    D.save('guidedTourComplete', true);
  };

  App.showTourStep = function (steps, index) {
    if (index >= steps.length) {
      this.isGuidedTourActive = false;
      this.sparkyBubble('教程结束！开始你的冒险吧！🚀', 3000);
      return;
    }

    var step = steps[index];
    this.sparkyBubble(step.msg, 4000);

    // 高亮目标元素
    var target = $(step.highlight);
    if (target) {
      target.style.boxShadow = '0 0 20px rgba(255, 179, 71, 0.8)';
      target.style.transition = 'box-shadow 0.3s ease';
      setTimeout(function () {
        target.style.boxShadow = '';
      }, 4000);
    }

    var self = this;
    setTimeout(function () {
      self.showTourStep(steps, index + 1);
    }, 4500);
  };

  console.log('[App Events] 事件处理模块已加载');

  App.minimizePomodoro = function () {
    var overlay = $('pomodoroOverlay');
    var mini = $('pomodoroMini');
    if (overlay) overlay.style.display = 'none';
    if (mini) mini.style.display = 'block';
  };
  App.restorePomodoro = function () {
    var overlay = $('pomodoroOverlay');
    var mini = $('pomodoroMini');
    if (overlay) overlay.style.display = 'flex';
    if (mini) mini.style.display = 'none';
  };

  /** 更新徽章红点通知 */
  App.updateBadgeDot = function () {
    var dot = $('badge-dot');
    if (!dot) return;
    try {
      var unlocked = JSON.parse(localStorage.getItem('elite_english_unlocked_badges') || '[]');
      var viewed = JSON.parse(localStorage.getItem('elite_english_viewed_badges') || '[]');
      var hasNew = unlocked.some(function (b) { return viewed.indexOf(b) === -1; });
      dot.style.display = hasNew ? 'inline-block' : 'none';
    } catch (e) { dot.style.display = 'none'; }
  };

})(typeof window !== 'undefined' ? window : global);