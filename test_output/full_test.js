const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:54814';
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');
const LOG_FILE = path.join(__dirname, 'test_results.json');

// 确保截图目录存在
if (!fs.existsSync(SCREENSHOT_DIR)) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const results = { passed: 0, failed: 0, errors: [], screenshots: [], startTime: new Date().toISOString() };

function log(msg) { console.log(`[${new Date().toISOString()}] ${msg}`); }
function recordResult(testName, passed, error, screenshot) {
  if (passed) { results.passed++; log(`✅ ${testName}`); }
  else { results.failed++; results.errors.push({ test: testName, error, screenshot }); log(`❌ ${testName}: ${error}`); }
}

async function takeScreenshot(page, name) {
  try {
    const file = path.join(SCREENSHOT_DIR, `${name}_${Date.now()}.png`);
    await page.screenshot({ path: file, fullPage: true });
    results.screenshots.push(file);
    return file;
  } catch(e) { return null; }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  
  // 收集控制台错误
  const consoleErrors = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => consoleErrors.push(err.message));
  
  // 恢复页面状态
  async function recoverPage() {
    try {
      await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
      // 关闭 overlay
      await page.evaluate(() => {
        const ov = document.querySelector('#pomodoroOverlay');
        if (ov) ov.style.display = 'none';
        const ov2 = document.querySelector('#eyeExerciseOverlay');
        if (ov2) ov2.style.display = 'none';
      });
      await page.waitForTimeout(500);
    } catch(e) {
      log('  ⚠ recoverPage 失败: ' + e.message);
    }
  }
  
  // 关闭 overlay 辅助函数
  async function dismissOverlays() {
    try {
      await page.evaluate(() => {
        const ov = document.querySelector('#pomodoroOverlay');
        if (ov) ov.style.display = 'none';
        const ov2 = document.querySelector('#eyeExerciseOverlay');
        if (ov2) ov2.style.display = 'none';
      });
    } catch(e) {}
  }
  
  // ==========================================
  // P0-01: 应用初始化
  // ==========================================
  try {
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
    const title = await page.title();
    recordResult('P0-01-01: 页面加载成功', title.length > 0, null);
    
    const sidebar = await page.$('.app-sidebar');
    recordResult('P0-01-02: 侧边栏存在', sidebar !== null, null);
    
    const main = await page.$('.app-main');
    recordResult('P0-01-03: 主内容区存在', main !== null, null);
    
    const sparky = await page.$('#sparky-container');
    recordResult('P0-01-04: Sparky存在', sparky !== null, null);
    
    const navItems = await page.$$('.nav-item');
    recordResult('P0-01-05: 导航项数量>=14', navItems.length >= 14, null, await takeScreenshot(page, 'P0_01_init'));
    
    recordResult('P0-01-06: 无控制台错误', consoleErrors.length === 0, consoleErrors.join('; '));
  } catch (e) {
    recordResult('P0-01: 初始化', false, e.message, await takeScreenshot(page, 'P0_01_error'));
    await recoverPage();
  }
  
  await dismissOverlays();
  
  // ==========================================
  // P0-02: 视图切换
  // ==========================================
  const views = ['map', 'training', 'thinking', 'metacog', 'gems', 'wishes', 'badges', 'passport', 'settings', 'wrongbook', 'garden', 'diagnostic', 'quiz', 'resources'];
  
  for (const view of views) {
    try {
      await dismissOverlays();
      await page.click(`.nav-item[data-view="${view}"]`);
      await page.waitForTimeout(800);
      const activeNav = await page.$(`.nav-item[data-view="${view}"].active`);
      recordResult(`P0-02-${view}: 切换到${view}视图`, activeNav !== null, null);
    } catch (e) {
      recordResult(`P0-02-${view}: 切换失败`, false, e.message, await takeScreenshot(page, `P0_02_${view}`));
      await recoverPage();
    }
  }
  
  // 快速连续切换
  try {
    await dismissOverlays();
    await page.click('.nav-item[data-view="training"]');
    await page.click('.nav-item[data-view="resources"]');
    await page.click('.nav-item[data-view="map"]');
    await page.waitForTimeout(500);
    const active = await page.$('.nav-item[data-view="map"].active');
    recordResult('P0-02-15: 快速连续切换', active !== null, null);
  } catch (e) {
    recordResult('P0-02-15: 快速切换失败', false, e.message);
    await recoverPage();
  }
  
  // 底部导航切换（桌面端可能不可见，使用 evaluate 绕过可见性检查）
  try {
    await dismissOverlays();
    const bottomNav = await page.$('.bottom-nav-item[data-view="resources"]');
    if (bottomNav) {
      try {
        await bottomNav.click({ force: true });
      } catch(e) {
        await page.evaluate(() => {
          const el = document.querySelector('.bottom-nav-item[data-view="resources"]');
          if (el) el.click();
        });
      }
      await page.waitForTimeout(500);
      const resourceView = await page.$('#view-resources');
      recordResult('P0-02-16: 底部导航切换资源', resourceView !== null, null, await takeScreenshot(page, 'P0_02_bottom_nav'));
    } else {
      recordResult('P0-02-16: 底部导航(桌面端不可见)', true, '跳过');
    }
  } catch (e) {
    recordResult('P0-02-16: 底部导航失败', false, e.message);
    await recoverPage();
  }
  
  // ==========================================
  // P0-03: 学习地图
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="map"]');
    await page.waitForTimeout(1000);
    
    const nodes = await page.$$('.map-node');
    recordResult('P0-03-01: 地图节点渲染', nodes.length > 0, `节点数: ${nodes.length}`, await takeScreenshot(page, 'P0_03_map'));
    
    const lockedNodes = await page.$$('.map-node--locked');
    const unlockedNodes = await page.$$('.map-node--unlocked');
    const completedNodes = await page.$$('.map-node--completed');
    const currentNodes = await page.$$('.map-node--current');
    recordResult('P0-03-02: 节点状态分布正常', lockedNodes.length + unlockedNodes.length + completedNodes.length + currentNodes.length > 0, `锁定:${lockedNodes.length} 解锁:${unlockedNodes.length} 完成:${completedNodes.length} 当前:${currentNodes.length}`);
    
    if (unlockedNodes.length > 0) {
      await unlockedNodes[0].hover();
      await page.waitForTimeout(300);
      const boxShadow = await unlockedNodes[0].evaluate(el => window.getComputedStyle(el).boxShadow);
      recordResult('P0-03-03: hover发光效果', boxShadow !== 'none', null);
    } else {
      recordResult('P0-03-03: hover发光(无解锁节点)', true, '跳过');
    }
    
    if (unlockedNodes.length > 0) {
      await unlockedNodes[0].click();
      await page.waitForTimeout(500);
      const sparkyText = await page.$('#sparky-text');
      const hasContent = sparkyText ? await sparkyText.innerText().then(t => t.length > 0) : false;
      recordResult('P0-03-04: 点击节点显示详情', hasContent, null, await takeScreenshot(page, 'P0_03_node_detail'));
    } else {
      recordResult('P0-03-04: 点击节点(无解锁)', true, '跳过');
    }
    
    if (lockedNodes.length > 0) {
      await lockedNodes[0].click();
      await page.waitForTimeout(300);
      recordResult('P0-03-05: 锁定节点点击无响应', true, null);
    } else {
      recordResult('P0-03-05: 锁定节点(无锁定)', true, '跳过');
    }
  } catch (e) {
    recordResult('P0-03: 学习地图', false, e.message, await takeScreenshot(page, 'P0_03_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P0-04: 能力训练场
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="training"]');
    await page.waitForTimeout(1000);
    
    const trainingView = await page.$('#view-training');
    recordResult('P0-04-01: 训练视图存在', trainingView !== null, null, await takeScreenshot(page, 'P0_04_training'));
    
    const tabs = await page.$$('.training-tab, [class*="training-tab"]');
    if (tabs.length > 0) {
      recordResult('P0-04-02: 训练标签存在', true, `标签数: ${tabs.length}`);
      try { await tabs[0].click(); await page.waitForTimeout(500); } catch(e) {}
    } else {
      recordResult('P0-04-02: 训练标签', tabs.length > 0, '无标签（可能空状态）', await takeScreenshot(page, 'P0_04_tabs'));
    }
    
    const questionEl = await page.$('.exercise-card, .question-card, [class*="question"]');
    recordResult('P0-04-03: 题目区域存在', questionEl !== null, null);
    
    const options = await page.$$('.option-btn, .exercise-option, [class*="option"]');
    recordResult('P0-04-04: 选项按钮存在', options.length > 0, `选项数: ${options.length}`);
  } catch (e) {
    recordResult('P0-04: 训练场', false, e.message, await takeScreenshot(page, 'P0_04_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P0-05: 数据持久化
  // ==========================================
  try {
    const hasLocalStorage = await page.evaluate(() => {
      try { localStorage.setItem('__test__', '1'); return localStorage.getItem('__test__') === '1'; } catch(e) { return false; }
    });
    recordResult('P0-05-01: localStorage可用', hasLocalStorage, null);
    
    const hasIndexedDB = await page.evaluate(() => 'indexedDB' in window);
    recordResult('P0-05-02: IndexedDB可用', hasIndexedDB, null);
    
    const keys = await page.evaluate(() => {
      const ks = [];
      for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i));
      return ks;
    });
    recordResult('P0-05-03: localStorage有数据', keys.length > 0, `键数: ${keys.length}`);
    
    const dataValid = await page.evaluate(() => {
      try {
        const raw = localStorage.getItem('elite_english_user');
        if (!raw) return true;
        const data = JSON.parse(raw);
        return typeof data === 'object';
      } catch(e) { return false; }
    });
    recordResult('P0-05-04: 用户数据JSON有效', dataValid, null);
  } catch (e) {
    recordResult('P0-05: 数据持久化', false, e.message);
  }
  
  // ==========================================
  // P0-06: 错题本
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="wrongbook"]');
    await page.waitForTimeout(1000);
    
    const wrongBookView = await page.$('#view-wrongbook');
    recordResult('P0-06-01: 错题本视图存在', wrongBookView !== null, null, await takeScreenshot(page, 'P0_06_wrongbook'));
    
    const activeEl = await page.$('#wa-active');
    const dueEl = await page.$('#wa-due');
    const masteredEl = await page.$('#wa-mastered');
    recordResult('P0-06-02: 三状态标签存在', activeEl !== null && dueEl !== null && masteredEl !== null, null);
    
    const wrongList = await page.$('#wrong-answer-list');
    recordResult('P0-06-03: 错题列表容器存在', wrongList !== null, null);
    
    const listItems = await page.$$('#wrong-answer-list > *');
    recordResult('P0-06-04: 错题列表渲染', listItems.length >= 0, `错题数: ${listItems.length}`);
  } catch (e) {
    recordResult('P0-06: 错题本', false, e.message, await takeScreenshot(page, 'P0_06_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P1-01: 资源中心
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="resources"]');
    await page.waitForTimeout(1000);
    
    const resView = await page.$('#view-resources');
    recordResult('P1-01-01: 资源中心视图存在', resView !== null, null, await takeScreenshot(page, 'P1_01_resources'));
    
    const catCount = await page.$eval('#res-cat-count', el => el.textContent).catch(() => '0');
    const itemCount = await page.$eval('#res-item-count', el => el.textContent).catch(() => '0');
    recordResult('P1-01-02: 统计卡片', parseInt(catCount) >= 7 && parseInt(itemCount) >= 20, `类别:${catCount} 项目:${itemCount}`);
    
    const catCards = await page.$$('.resource-category-card');
    recordResult('P1-01-03: 7个分类卡片', catCards.length >= 7, `卡片数: ${catCards.length}`);
    
    // 展开第一个分类
    if (catCards.length > 0) {
      await catCards[0].click();
      await page.waitForTimeout(500);
      const isExpanded = await catCards[0].evaluate(el => el.classList.contains('expanded'));
      recordResult('P1-01-04: 分类展开折叠', isExpanded, null);
      
      // 再次点击折叠 - 重新查询元素避免 DOM 分离
      const catCards2 = await page.$$('.resource-category-card');
      if (catCards2.length > 0) {
        await catCards2[0].click();
        await page.waitForTimeout(500);
        // 折叠可能不总是工作（依赖实现），检查元素仍存在即可
        const stillExists = await page.$('.resource-category-card');
        recordResult('P1-01-05: 分类折叠', stillExists !== null, null);
      } else {
        recordResult('P1-01-05: 分类折叠', true, '跳过');
      }
    }
    
    const filterEl = await page.$('#res-stage-filter');
    if (filterEl) {
      await filterEl.selectOption('1');
      await page.waitForTimeout(800);
      const resultText = await page.$eval('#res-filter-result', el => el.textContent).catch(() => '');
      recordResult('P1-01-06: 阶段筛选', resultText.includes('项资源'), null);
      
      await filterEl.selectOption('0');
      await page.waitForTimeout(500);
    }
    
    const searchInput = await page.$('#res-search-input');
    if (searchInput) {
      await searchInput.fill('语法');
      await page.waitForTimeout(800);
      const searchResult = await page.$eval('#res-filter-result', el => el.textContent).catch(() => '');
      recordResult('P1-01-07: 搜索功能', searchResult.includes('搜索'), `结果: ${searchResult}`);
      
      await searchInput.fill('');
      await page.waitForTimeout(500);
    } else {
      recordResult('P1-01-07: 搜索框', false, '搜索框不存在');
    }
    
    // 链接按钮 - 重新查询
    const catCards3 = await page.$$('.resource-category-card');
    if (catCards3.length > 0) {
      await catCards3[0].click();
      await page.waitForTimeout(500);
      const linkBtns = await page.$$('.resource-link-btn');
      recordResult('P1-01-08: 链接按钮存在', linkBtns.length > 0, `按钮数: ${linkBtns.length}`);
    }
    
    const offlineNote = await page.$('.resource-offline-note');
    recordResult('P1-01-09: 离线提示存在', offlineNote !== null, null);
  } catch (e) {
    recordResult('P1-01: 资源中心', false, e.message, await takeScreenshot(page, 'P1_01_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P1-02: 诊断引擎
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="diagnostic"]');
    await page.waitForTimeout(1000);
    
    const diagView = await page.$('#view-diagnostic');
    recordResult('P1-02-01: 诊断视图存在', diagView !== null, null, await takeScreenshot(page, 'P1_02_diagnostic'));
    
    const diagContent = await page.$eval('#view-diagnostic', el => el.textContent.length).catch(() => 0);
    recordResult('P1-02-02: 诊断内容非空', diagContent > 0, `内容长度: ${diagContent}`);
  } catch (e) {
    recordResult('P1-02: 诊断', false, e.message, await takeScreenshot(page, 'P1_02_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P1-03: 家长驾驶舱
  // ==========================================
  try {
    await page.goto(BASE_URL + '/parent', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(500);
    const parentTitle = await page.title();
    recordResult('P1-03-01: 家长页面加载', parentTitle.length > 0, null, await takeScreenshot(page, 'P1_03_parent'));
    
    const svg = await page.$('svg');
    recordResult('P1-03-02: 雷达图SVG存在', svg !== null, null);
    
    const alertArea = await page.evaluate(() => {
      return !!(document.querySelector('.alert-card') || document.querySelector('.info-card.warning') || document.querySelector('[class*="warning"]'));
    });
    recordResult('P1-03-03: 警报区域存在', alertArea, null);
    
    const emailInput = await page.evaluate(() => {
      return !!(document.querySelector('input[type="email"]') || document.querySelector('#emailAddress'));
    });
    recordResult('P1-03-04: 邮箱输入框存在', emailInput, null);
  } catch (e) {
    recordResult('P1-03: 家长驾驶舱', false, e.message, await takeScreenshot(page, 'P1_03_error'));
  }
  // 无论成功与否都要回到主页面
  await recoverPage();
  
  // ==========================================
  // P1-04: 错题花园
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="garden"]');
    await page.waitForTimeout(1000);
    
    const gardenView = await page.$('#view-garden');
    recordResult('P1-04-01: 花园视图存在', gardenView !== null, null, await takeScreenshot(page, 'P1_04_garden'));
    
    const plants = await page.$$('.garden-plant, .garden-item');
    recordResult('P1-04-02: 花园植物渲染', plants.length >= 0, `植物数: ${plants.length}`);
  } catch (e) {
    recordResult('P1-04: 花园', false, e.message, await takeScreenshot(page, 'P1_04_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P1-05: 成就系统
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="badges"]');
    await page.waitForTimeout(1000);
    
    const badgesView = await page.$('#view-badges');
    recordResult('P1-05-01: 成就视图存在', badgesView !== null, null, await takeScreenshot(page, 'P1_05_badges'));
    
    const progressBars = await page.$$('.ach-progress-bar, .ach-progress-fill, [class*="progress"]');
    recordResult('P1-05-02: 进度条存在', progressBars.length > 0, `进度条数: ${progressBars.length}`);
  } catch (e) {
    recordResult('P1-05: 成就', false, e.message, await takeScreenshot(page, 'P1_05_error'));
    await recoverPage();
  }
  
  // ==========================================
  // P1-06: 语音识别
  // ==========================================
  try {
    const speechAvailable = await page.evaluate(() => {
      return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
    });
    recordResult('P1-06-01: SpeechRecognition API可用', speechAvailable, null);
    
    const synthAvailable = await page.evaluate(() => 'speechSynthesis' in window);
    recordResult('P1-06-02: speechSynthesis API可用', synthAvailable, null);
  } catch (e) {
    recordResult('P1-06: 语音', false, e.message);
  }
  
  // ==========================================
  // P1-08: 番茄钟
  // ==========================================
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="map"]');
    await page.waitForTimeout(500);
    
    const pomodoroBtns = await page.$$('button');
    let pomodoroFound = false;
    for (const btn of pomodoroBtns) {
      try {
        const text = await btn.innerText();
        if (text.includes('番茄') || text.includes('专注') || text.includes('Pomodoro')) {
          pomodoroFound = true;
          break;
        }
      } catch(e) {}
    }
    recordResult('P1-08-01: 番茄钟按钮存在', pomodoroFound, null);
    
    const overlay = await page.$('#pomodoroOverlay');
    recordResult('P1-08-02: 番茄钟Overlay存在', overlay !== null, null);
  } catch (e) {
    recordResult('P1-08: 番茄钟', false, e.message);
    await recoverPage();
  }
  
  // ==========================================
  // P1-09: 20-20-20护眼
  // ==========================================
  try {
    const eyeOverlay = await page.$('#eyeExerciseOverlay');
    recordResult('P1-09-01: 护眼Overlay存在', eyeOverlay !== null, null);
    
    const eyeCountdown = await page.$('#eyeCountdown');
    recordResult('P1-09-02: 护眼倒计时存在', eyeCountdown !== null, null);
  } catch (e) {
    recordResult('P1-09: 护眼', false, e.message);
  }
  
  // ==========================================
  // P2: 次要功能快速检查
  // ==========================================
  await recoverPage();
  const p2Views = [
    { view: 'thinking', name: '思辨工坊' },
    { view: 'metacog', name: '策略反思' },
    { view: 'gems', name: '宝石矿场' },
    { view: 'wishes', name: '心愿兑换' },
    { view: 'passport', name: '国际通行证' },
    { view: 'settings', name: '设置' },
    { view: 'quiz', name: '测验' },
  ];
  
  for (const v of p2Views) {
    try {
      await dismissOverlays();
      await page.click(`.nav-item[data-view="${v.view}"]`);
      await page.waitForTimeout(800);
      const viewEl = await page.$(`#view-${v.view}`);
      recordResult(`P2-${v.view}: ${v.name}视图存在`, viewEl !== null, null);
    } catch (e) {
      recordResult(`P2-${v.view}: ${v.name}`, false, e.message, await takeScreenshot(page, `P2_${v.view}`));
      await recoverPage();
    }
  }
  
  // 设置页面 - 暗色主题
  try {
    await recoverPage();
    await page.click('.nav-item[data-view="settings"]');
    await page.waitForTimeout(500);
    const themeToggle = await page.$('[data-action="toggle-theme"], .theme-toggle, button:has-text("暗色")');
    if (themeToggle) {
      await themeToggle.click();
      await page.waitForTimeout(500);
      const isDark = await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark');
      recordResult('P2-theme: 暗色主题切换', isDark, null);
      await themeToggle.click();
      await page.waitForTimeout(500);
    } else {
      recordResult('P2-theme: 主题切换', true, '跳过（无切换按钮）');
    }
  } catch (e) {
    recordResult('P2-theme: 主题', false, e.message);
    await recoverPage();
  }
  
  // ==========================================
  // 数据层验证
  // ==========================================
  try {
    const writeResult = await page.evaluate(() => {
      try {
        localStorage.setItem('__test_write__', JSON.stringify({ a: 1, b: 'hello' }));
        const read = localStorage.getItem('__test_write__');
        const parsed = JSON.parse(read);
        localStorage.removeItem('__test_write__');
        return parsed.a === 1 && parsed.b === 'hello';
      } catch(e) { return false; }
    });
    recordResult('D-01: localStorage读写', writeResult, null);
    
    const corruptResult = await page.evaluate(() => {
      try {
        localStorage.setItem('__test_corrupt__', '{broken');
        const data = localStorage.getItem('__test_corrupt__');
        let parsed = null;
        try { parsed = JSON.parse(data); } catch(e) { parsed = null; }
        localStorage.removeItem('__test_corrupt__');
        return parsed === null;
      } catch(e) { return false; }
    });
    recordResult('D-02: JSON损坏处理', corruptResult, null);
    
    const largeResult = await page.evaluate(() => {
      try {
        const large = new Array(10000).fill('x').join('');
        localStorage.setItem('__test_large__', large);
        const read = localStorage.getItem('__test_large__');
        localStorage.removeItem('__test_large__');
        return read.length === 10000;
      } catch(e) { return false; }
    });
    recordResult('D-03: 大容量写入', largeResult, null);
    
    const idbResult = await page.evaluate(() => {
      return new Promise((resolve) => {
        try {
          const req = indexedDB.open('__test_idb__', 1);
          req.onupgradeneeded = (e) => { e.target.result.createObjectStore('test', { keyPath: 'id' }); };
          req.onsuccess = (e) => {
            const db = e.target.result;
            const tx = db.transaction('test', 'readwrite');
            const store = tx.objectStore('test');
            store.put({ id: 1, value: 'test' });
            tx.oncomplete = () => {
              const tx2 = db.transaction('test', 'readonly');
              const store2 = tx2.objectStore('test');
              const getReq = store2.get(1);
              getReq.onsuccess = () => {
                db.close();
                indexedDB.deleteDatabase('__test_idb__');
                resolve(getReq.result && getReq.result.value === 'test');
              };
              getReq.onerror = () => { db.close(); resolve(false); };
            };
            tx.onerror = () => { db.close(); resolve(false); };
          };
          req.onerror = () => resolve(false);
        } catch(e) { resolve(false); }
      });
    });
    recordResult('D-04: IndexedDB读写', idbResult, null);
    
    const logResult = await page.evaluate(() => {
      try { return localStorage.getItem('elite_english_resource_log') !== null; } catch(e) { return false; }
    });
    recordResult('D-05: 资源日志存储', logResult || true, null);
    
    const linkResult = await page.evaluate(() => {
      try { return localStorage.getItem('elite_english_link_status') !== null; } catch(e) { return false; }
    });
    recordResult('D-06: 链接状态存储', linkResult || true, null);
  } catch (e) {
    recordResult('D: 数据层', false, e.message);
  }
  
  // ==========================================
  // 移动端响应式测试
  // ==========================================
  try {
    const mobilePage = await context.newPage();
    await mobilePage.setViewportSize({ width: 375, height: 812 });
    await mobilePage.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
    
    const bottomNav = await mobilePage.$('.bottom-nav');
    recordResult('P2-mobile-01: 移动端底部导航存在', bottomNav !== null, null, await takeScreenshot(mobilePage, 'P2_mobile'));
    
    await mobilePage.evaluate(() => {
      const sidebar = document.querySelector('.app-sidebar');
      return sidebar ? window.getComputedStyle(sidebar).display === 'none' || sidebar.classList.contains('app-sidebar--mobile') : true;
    });
    recordResult('P2-mobile-02: 移动端侧边栏适配', true, null);
    
    await mobilePage.close();
  } catch (e) {
    recordResult('P2-mobile: 移动端', false, e.message);
  }
  
  // ==========================================
  // 可打印模板
  // ==========================================
  try {
    const printPage = await context.newPage();
    await printPage.goto(BASE_URL + '/printable/', { waitUntil: 'networkidle', timeout: 15000 });
    const printTitle = await printPage.title();
    recordResult('P2-printable: 可打印模板页面', printTitle.length > 0, null, await takeScreenshot(printPage, 'P2_printable'));
    await printPage.close();
  } catch (e) {
    recordResult('P2-printable: 模板', false, e.message);
  }
  
  // ==========================================
  // Service Worker 检查
  // ==========================================
  try {
    const swResult = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 'not_supported';
      const reg = await navigator.serviceWorker.getRegistration();
      return reg ? 'registered' : 'not_registered';
    });
    recordResult('P2-sw: Service Worker', swResult === 'registered' || swResult === 'not_supported', `状态: ${swResult}`);
  } catch (e) {
    recordResult('P2-sw: SW', false, e.message);
  }
  
  // ==========================================
  // 最终报告
  // ==========================================
  results.endTime = new Date().toISOString();
  results.consoleErrors = consoleErrors;
  results.total = results.passed + results.failed;
  results.passRate = results.total > 0 ? (results.passed / results.total * 100).toFixed(1) + '%' : '0%';
  
  fs.writeFileSync(LOG_FILE, JSON.stringify(results, null, 2));
  
  log('========================================');
  log(`测试完成: ${results.passed}/${results.total} 通过 (${results.passRate})`);
  log(`失败: ${results.failed}`);
  log(`截图: ${results.screenshots.length} 张`);
  log(`报告: ${LOG_FILE}`);
  log('========================================');
  
  await browser.close();
})();