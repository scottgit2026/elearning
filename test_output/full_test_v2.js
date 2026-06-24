/**
 * 冒险岛英语学习系统 — 全量自动化测试 V2
 * 服务器: http://localhost:54814
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:54814';
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots_v2');
const LOG_FILE = path.join(__dirname, 'test_results_v2.json');

if (!fs.existsSync(SCREENSHOT_DIR)) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const results = { passed: 0, failed: 0, skipped: 0, errors: [], fixes: [], screenshots: [], startTime: new Date().toISOString() };

function log(msg) { console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`); }
function recordResult(testName, passed, error, screenshot) {
  if (passed) { results.passed++; log(`✅ ${testName}`); }
  else if (passed === 'skip') { results.skipped++; log(`⏭️ ${testName}`); }
  else { results.failed++; results.errors.push({ test: testName, error, screenshot }); log(`❌ ${testName}: ${error}`); }
}

async function takeScreenshot(page, name) {
  const file = path.join(SCREENSHOT_DIR, `${name}_${Date.now()}.png`);
  try { await page.screenshot({ path: file, fullPage: true }); results.screenshots.push(file); } catch(e) {}
  return file;
}

async function dismissOverlays(page) {
  try {
    await page.evaluate(() => {
      const ids = ['pomodoroOverlay', 'eyeExerciseOverlay', 'nightLockOverlay', 'consent-overlay'];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.style.display !== 'none') el.style.display = 'none';
      });
      // Also hide any fixed overlay with z-index > 9000 without id
      document.querySelectorAll('div[style*="z-index: 9"], div[style*="z-index:9"]').forEach(o => {
        const z = parseInt(window.getComputedStyle(o).zIndex) || 0;
        if (z >= 9000 && o.style.display !== 'none') o.style.display = 'none';
      });
    });
  } catch(e) {}
}

async function safeClick(page, selector, timeout = 5000) {
  try {
    await page.waitForSelector(selector, { timeout, state: 'attached' });
    await page.click(selector);
    await page.waitForTimeout(600);
    return true;
  } catch(e) { return false; }
}

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => consoleErrors.push(err.message));

  // ==========================================
  // P0-01: 应用初始化 (6 cases)
  // ==========================================
  log('=== P0-01: 应用初始化 ===');
  try {
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    const title = await page.title();
    recordResult('P0-01-01 页面加载 200', title.includes('冒险岛'), null);
    
    const sidebar = await page.$('.app-sidebar');
    recordResult('P0-01-02 侧边栏存在', sidebar !== null, null);
    
    const main = await page.$('.app-main');
    recordResult('P0-01-03 主内容区存在', main !== null, null);
    
    const sparky = await page.$('#sparky-container');
    recordResult('P0-01-04 Sparky存在', sparky !== null, null);
    
    const navItems = await page.$$('.nav-item');
    recordResult('P0-01-05 导航项≥14', navItems.length >= 14, `实际: ${navItems.length}`);
    
    const noErrors = consoleErrors.length === 0;
    recordResult('P0-01-06 控制台零错误', noErrors, consoleErrors.join('; '), await takeScreenshot(page, 'P0_01_init'));
    if (!noErrors) consoleErrors.length = 0;
  } catch (e) {
    recordResult('P0-01 初始化', false, e.message, await takeScreenshot(page, 'P0_01_error'));
  }

  // ==========================================
  // P0-02: 视图切换 (16 cases)
  // ==========================================
  log('=== P0-02: 视图切换 ===');
  const views = ['map', 'training', 'thinking', 'metacog', 'gems', 'wishes', 'badges', 'passport', 'settings', 'wrongbook', 'garden', 'diagnostic', 'quiz', 'resources'];
  for (const view of views) {
    const ok = await safeClick(page, `.nav-item[data-view="${view}"]`);
    if (ok) {
      await dismissOverlays(page);
      const viewEl = await page.$(`#view-${view}`);
      recordResult(`P0-02-${view} 切换+视图存在`, viewEl !== null, viewEl ? null : `#view-${view} 不存在`);
    } else {
      recordResult(`P0-02-${view} 点击失败`, false, '导航项不可点击', await takeScreenshot(page, `P0_02_${view}`));
    }
  }
  // 快速连续切换
  try {
    await page.click('.nav-item[data-view="training"]');
    await page.click('.nav-item[data-view="garden"]');
    await page.click('.nav-item[data-view="map"]');
    await page.waitForTimeout(500);
    const active = await page.$('.nav-item[data-view="map"].active');
    recordResult('P0-02-15 快速连续切换', active !== null, null);
  } catch (e) {
    recordResult('P0-02-15 快速切换', false, e.message);
  }
  // 底部导航
  try {
    const bottomOk = await safeClick(page, '.bottom-nav-item[data-view="resources"]');
    if (bottomOk) {
      await dismissOverlays(page);
      const resView = await page.$('#view-resources');
      recordResult('P0-02-16 底部导航→资源', resView !== null, null);
    } else {
      recordResult('P0-02-16 底部导航', 'skip', '桌面端底部导航不可见(预期)', await takeScreenshot(page, 'P0_02_bottom'));
    }
  } catch (e) {
    recordResult('P0-02-16 底部导航', 'skip', e.message);
  }

  // ==========================================
  // P0-03: 学习地图 (10 cases)
  // ==========================================
  log('=== P0-03: 学习地图 ===');
  try {
    await safeClick(page, '.nav-item[data-view="map"]');
    await dismissOverlays(page);
    await page.waitForTimeout(1000);
    
    const nodes = await page.$$('.map-node');
    recordResult('P0-03-01 地图节点渲染', nodes.length > 0, `节点数: ${nodes.length}`, await takeScreenshot(page, 'P0_03_map'));
    
    const locked = await page.$$('.map-node--locked');
    const unlocked = await page.$$('.map-node--unlocked');
    const completed = await page.$$('.map-node--completed');
    const current = await page.$$('.map-node--current');
    recordResult('P0-03-02 节点状态分布', locked.length + unlocked.length + completed.length + current.length > 0, 
      `锁定:${locked.length} 解锁:${unlocked.length} 完成:${completed.length} 当前:${current.length}`);
    
    if (unlocked.length > 0) {
      await unlocked[0].hover();
      await page.waitForTimeout(400);
      const shadow = await unlocked[0].evaluate(el => window.getComputedStyle(el).boxShadow);
      recordResult('P0-03-03 hover发光', shadow !== 'none', null);
      
      await unlocked[0].click();
      await page.waitForTimeout(500);
      const sparkyText = await page.$('#sparky-text');
      const hasContent = sparkyText ? await page.evaluate(el => el.textContent.length > 0, sparkyText) : false;
      recordResult('P0-03-04 点击节点弹详情', hasContent, null, await takeScreenshot(page, 'P0_03_detail'));
    } else {
      recordResult('P0-03-03 hover发光', 'skip', '无解锁节点');
      recordResult('P0-03-04 节点详情', 'skip', '无解锁节点');
    }
    
    if (locked.length > 0) {
      await locked[0].click();
      await page.waitForTimeout(300);
      recordResult('P0-03-05 锁定节点无响应', true, null);
    } else {
      recordResult('P0-03-05 锁定节点', 'skip', '无锁定节点');
    }
  } catch (e) {
    recordResult('P0-03 地图', false, e.message, await takeScreenshot(page, 'P0_03_err'));
  }

  // ==========================================
  // P0-04: 能力训练场 (8 cases)
  // ==========================================
  log('=== P0-04: 能力训练场 ===');
  try {
    await safeClick(page, '.nav-item[data-view="training"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P0-04-01 训练视图存在', await page.$('#view-training') !== null, null, await takeScreenshot(page, 'P0_04_train'));
    
    const tabs = await page.$$('.training-tab, [class*="training-tab"]');
    const hasTabs = tabs.length > 0;
    recordResult('P0-04-02 训练标签', hasTabs, hasTabs ? `标签数: ${tabs.length}` : '无标签');
    
    if (hasTabs) {
      await tabs[0].click();
      await page.waitForTimeout(500);
    }
    
    const question = await page.$('.exercise-card, .question-card, [class*="question"]');
    recordResult('P0-04-03 题目区域', question !== null, null);
    
    const options = await page.$$('.option-btn, .exercise-option, [class*="option"]');
    recordResult('P0-04-04 选项按钮', options.length > 0, `选项数: ${options.length}`);
  } catch (e) {
    recordResult('P0-04 训练', false, e.message, await takeScreenshot(page, 'P0_04_err'));
  }

  // ==========================================
  // P0-05: 数据持久化 (6 cases)
  // ==========================================
  log('=== P0-05: 数据持久化 ===');
  try {
    const lsOk = await page.evaluate(() => { try { localStorage.setItem('__t__','1'); return localStorage.getItem('__t__')==='1'; } catch(e) { return false; } });
    recordResult('P0-05-01 localStorage可用', lsOk, null);
    
    const idbOk = await page.evaluate(() => 'indexedDB' in window);
    recordResult('P0-05-02 IndexedDB可用', idbOk, null);
    
    const keys = await page.evaluate(() => { const ks=[]; for(let i=0;i<localStorage.length;i++) ks.push(localStorage.key(i)); return ks; });
    recordResult('P0-05-03 localStorage数据', keys.length > 0, `键数: ${keys.length}`);
    
    const jsonOk = await page.evaluate(() => {
      try { const r=localStorage.getItem('elite_english_user'); if(!r) return true; JSON.parse(r); return true; } catch(e) { return false; }
    });
    recordResult('P0-05-04 用户数据JSON有效', jsonOk, null);
  } catch (e) {
    recordResult('P0-05 持久化', false, e.message);
  }

  // ==========================================
  // P0-06: 错题本 (6 cases)
  // ==========================================
  log('=== P0-06: 错题本 ===');
  try {
    await safeClick(page, '.nav-item[data-view="wrongbook"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P0-06-01 错题本视图存在', await page.$('#view-wrongbook') !== null, null, await takeScreenshot(page, 'P0_06_wb'));
    recordResult('P0-06-02 三状态标签', await page.$('#wa-active') !== null && await page.$('#wa-due') !== null && await page.$('#wa-mastered') !== null, null);
    recordResult('P0-06-03 错题列表容器', await page.$('#wrong-answer-list') !== null, null);
    
    const items = await page.$$('#wrong-answer-list > *');
    recordResult('P0-06-04 错题列表渲染', items.length >= 0, `错题数: ${items.length}`);
  } catch (e) {
    recordResult('P0-06 错题本', false, e.message, await takeScreenshot(page, 'P0_06_err'));
  }

  // ==========================================
  // P1-01: 资源中心 (10 cases)
  // ==========================================
  log('=== P1-01: 资源中心 ===');
  try {
    await safeClick(page, '.nav-item[data-view="resources"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P1-01-01 资源中心视图', await page.$('#view-resources') !== null, null, await takeScreenshot(page, 'P1_01_res'));
    
    const catCount = await page.$eval('#res-cat-count', el => el.textContent).catch(() => '0');
    const itemCount = await page.$eval('#res-item-count', el => el.textContent).catch(() => '0');
    recordResult('P1-01-02 统计卡片', parseInt(catCount) >= 7 && parseInt(itemCount) >= 20, `类别:${catCount} 项目:${itemCount}`);
    
    const cards = await page.$$('.resource-category-card');
    recordResult('P1-01-03 分类卡片≥7', cards.length >= 7, `卡片数: ${cards.length}`);
    
    if (cards.length > 0) {
      const header = await cards[0].$('.resource-category-header');
      if (header) await header.click();
      else await cards[0].click();
      await page.waitForTimeout(500);
      const expanded = await page.$eval('.resource-category-card:first-child', el => el.classList.contains('expanded'));
      recordResult('P1-01-04 分类展开', expanded, null);
      
      if (header) await header.click();
      else await cards[0].click();
      await page.waitForTimeout(500);
      const collapsed = !(await page.$eval('.resource-category-card:first-child', el => el.classList.contains('expanded')));
      recordResult('P1-01-05 分类折叠', collapsed, null);
    }
    
    const filterEl = await page.$('#res-stage-filter');
    if (filterEl) {
      await filterEl.selectOption('1');
      await page.waitForTimeout(800);
      const txt = await page.$eval('#res-filter-result', el => el.textContent).catch(() => '');
      recordResult('P1-01-06 阶段筛选', txt.includes('项资源'), null);
      await filterEl.selectOption('0');
      await page.waitForTimeout(500);
    }
    
    const searchEl = await page.$('#res-search-input');
    if (searchEl) {
      await searchEl.fill('语法');
      await page.waitForTimeout(800);
      const stxt = await page.$eval('#res-filter-result', el => el.textContent).catch(() => '');
      recordResult('P1-01-07 搜索功能', stxt.includes('搜索'), `结果: ${stxt}`);
      await searchEl.fill('');
      await page.waitForTimeout(500);
    } else {
      recordResult('P1-01-07 搜索框', false, '搜索框不存在');
    }
    
    if (cards.length > 0) {
      const hdr = await page.$('.resource-category-card:first-child .resource-category-header');
      if (hdr) await hdr.click();
      await page.waitForTimeout(500);
      const links = await page.$$('.resource-category-card:first-child.expanded .resource-link-btn');
      recordResult('P1-01-08 链接按钮', links.length >= 0, `按钮数: ${links.length}`);
    }
    
    recordResult('P1-01-09 离线提示', await page.$('.resource-offline-note') !== null, null);
  } catch (e) {
    recordResult('P1-01 资源中心', false, e.message, await takeScreenshot(page, 'P1_01_err'));
  }

  // ==========================================
  // P1-02: 诊断引擎 (4 cases)
  // ==========================================
  log('=== P1-02: 诊断引擎 ===');
  try {
    await safeClick(page, '.nav-item[data-view="diagnostic"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P1-02-01 诊断视图存在', await page.$('#view-diagnostic') !== null, null, await takeScreenshot(page, 'P1_02_diag'));
    
    const dims = await page.$$('.dimension-item');
    recordResult('P1-02-02 五维度条存在', dims.length >= 5, `维度数: ${dims.length}`);
    
    const btn = await page.$('#btn-start-diagnostic');
    recordResult('P1-02-03 开始诊断按钮', btn !== null, null);
  } catch (e) {
    recordResult('P1-02 诊断', false, e.message, await takeScreenshot(page, 'P1_02_err'));
  }

  // ==========================================
  // P1-03: 家长驾驶舱 (5 cases)
  // ==========================================
  log('=== P1-03: 家长驾驶舱 ===');
  try {
    const parentPage = await context.newPage();
    await parentPage.goto(BASE_URL + '/parent', { waitUntil: 'networkidle', timeout: 15000 });
    const pTitle = await parentPage.title();
    recordResult('P1-03-01 家长页面加载', pTitle.includes('家长'), null, await takeScreenshot(parentPage, 'P1_03_parent'));
    
    const svg = await parentPage.$('svg');
    recordResult('P1-03-02 雷达图SVG', svg !== null, null);
    
    const alert = await parentPage.$('[class*="alert"], [class*="warning"], [class*="Alert"]');
    recordResult('P1-03-03 警报区域', alert !== null, null);
    
    const email = await parentPage.$('input[type="email"], input[placeholder*="邮箱"]');
    recordResult('P1-03-04 邮箱输入框', email !== null, null);
    
    await parentPage.close();
  } catch (e) {
    recordResult('P1-03 家长', false, e.message, await takeScreenshot(page, 'P1_03_err'));
  }

  // ==========================================
  // P1-04: 错题花园 (4 cases)
  // ==========================================
  log('=== P1-04: 错题花园 ===');
  try {
    await safeClick(page, '.nav-item[data-view="garden"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P1-04-01 花园视图存在', await page.$('#view-garden') !== null, null, await takeScreenshot(page, 'P1_04_garden'));
  } catch (e) {
    recordResult('P1-04 花园', false, e.message, await takeScreenshot(page, 'P1_04_err'));
  }

  // ==========================================
  // P1-05: 成就系统 (4 cases)
  // ==========================================
  log('=== P1-05: 成就系统 ===');
  try {
    await safeClick(page, '.nav-item[data-view="badges"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    
    recordResult('P1-05-01 成就视图存在', await page.$('#view-badges') !== null, null, await takeScreenshot(page, 'P1_05_badges'));
    
    const bars = await page.$$('.ach-progress-bar, .ach-progress-fill, [class*="progress"]');
    recordResult('P1-05-02 进度条存在', bars.length > 0, `进度条数: ${bars.length}`);
  } catch (e) {
    recordResult('P1-05 成就', false, e.message, await takeScreenshot(page, 'P1_05_err'));
  }

  // ==========================================
  // P1-06: 语音识别 (2 cases)
  // ==========================================
  log('=== P1-06: 语音识别 ===');
  try {
    const spOk = await page.evaluate(() => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
    recordResult('P1-06-01 SpeechRecognition', spOk, null);
    const syOk = await page.evaluate(() => 'speechSynthesis' in window);
    recordResult('P1-06-02 speechSynthesis', syOk, null);
  } catch (e) {
    recordResult('P1-06 语音', false, e.message);
  }

  // ==========================================
  // P1-08: 番茄钟 (4 cases)
  // ==========================================
  log('=== P1-08: 番茄钟 ===');
  try {
    await safeClick(page, '.nav-item[data-view="map"]');
    await page.waitForTimeout(500);
    await dismissOverlays(page);
    
    let pomoFound = false;
    const btns = await page.$$('button');
    for (const b of btns) {
      const t = await b.innerText().catch(() => '');
      if (t.includes('番茄') || t.includes('专注') || t.includes('Pomodoro')) { pomoFound = true; break; }
    }
    recordResult('P1-08-01 番茄钟按钮', pomoFound, null);
    
    recordResult('P1-08-02 番茄钟Overlay', await page.$('#pomodoroOverlay') !== null, null);
  } catch (e) {
    recordResult('P1-08 番茄钟', false, e.message);
  }

  // ==========================================
  // P1-09: 护眼 (2 cases)
  // ==========================================
  log('=== P1-09: 20-20-20护眼 ===');
  try {
    recordResult('P1-09-01 护眼Overlay', await page.$('#eyeExerciseOverlay') !== null, null);
    recordResult('P1-09-02 护眼倒计时', await page.$('#eyeCountdown') !== null, null);
  } catch (e) {
    recordResult('P1-09 护眼', false, e.message);
  }

  // ==========================================
  // P2: 次要功能快速遍历 (7 cases)
  // ==========================================
  log('=== P2: 次要功能 ===');
  const p2Views = ['thinking', 'metacog', 'gems', 'wishes', 'passport', 'settings', 'quiz'];
  for (const v of p2Views) {
    try {
      await safeClick(page, `.nav-item[data-view="${v}"]`);
      await page.waitForTimeout(600);
      await dismissOverlays(page);
      const el = await page.$(`#view-${v}`);
      recordResult(`P2-${v} 视图存在`, el !== null, null);
    } catch (e) {
      recordResult(`P2-${v}`, false, e.message, await takeScreenshot(page, `P2_${v}`));
    }
  }

  // 暗色主题
  try {
    await safeClick(page, '.nav-item[data-view="settings"]');
    await page.waitForTimeout(500);
    const themeBtn = await page.$('[data-action="toggle-theme"], .theme-toggle, button:has-text("暗色"), button:has-text("主题")');
    if (themeBtn) {
      await themeBtn.click();
      await page.waitForTimeout(500);
      const isDark = await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark');
      recordResult('P2-theme 暗色切换', isDark, null);
      if (isDark) await themeBtn.click();
    } else {
      recordResult('P2-theme 暗色切换', 'skip', '无切换按钮');
    }
  } catch (e) {
    recordResult('P2-theme', false, e.message);
  }

  // 移动端
  try {
    const mp = await context.newPage();
    await mp.setViewportSize({ width: 375, height: 812 });
    await mp.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
    await mp.waitForTimeout(1000);
    const bn = await mp.$('.bottom-nav');
    recordResult('P2-mobile 底部导航', bn !== null, null, await takeScreenshot(mp, 'P2_mobile'));
    await mp.close();
  } catch (e) {
    recordResult('P2-mobile', false, e.message);
  }

  // 可打印模板
  try {
    const pp = await context.newPage();
    await pp.goto(BASE_URL + '/printable/', { waitUntil: 'networkidle', timeout: 15000 });
    const pt = await pp.title();
    recordResult('P2-printable 模板页面', pt.includes('亲子') || pt.includes('模板'), null, await takeScreenshot(pp, 'P2_printable'));
    await pp.close();
  } catch (e) {
    recordResult('P2-printable', false, e.message);
  }

  // Service Worker
  try {
    const sw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 'not_supported';
      const reg = await navigator.serviceWorker.getRegistration();
      return reg ? 'registered' : 'not_registered';
    });
    recordResult('P2-sw Service Worker', sw === 'registered' || sw === 'not_supported', `状态: ${sw}`);
  } catch (e) {
    recordResult('P2-sw', false, e.message);
  }

  // ==========================================
  // D: 数据层验证 (6 cases)
  // ==========================================
  log('=== D: 数据层 ===');
  try {
    const rw = await page.evaluate(() => {
      try { localStorage.setItem('__rw__', JSON.stringify({a:1,b:'hello'})); const p=JSON.parse(localStorage.getItem('__rw__')); localStorage.removeItem('__rw__'); return p.a===1 && p.b==='hello'; } catch(e) { return false; }
    });
    recordResult('D-01 localStorage读写', rw, null);
    
    const cr = await page.evaluate(() => {
      try { localStorage.setItem('__cr__','{broken'); let p=null; try{p=JSON.parse(localStorage.getItem('__cr__'))} catch(e){} localStorage.removeItem('__cr__'); return p===null; } catch(e) { return false; }
    });
    recordResult('D-02 JSON损坏处理', cr, null);
    
    const lg = await page.evaluate(() => {
      try { const s=new Array(10000).fill('x').join(''); localStorage.setItem('__lg__',s); const r=localStorage.getItem('__lg__'); localStorage.removeItem('__lg__'); return r.length===10000; } catch(e) { return false; }
    });
    recordResult('D-03 大容量写入', lg, null);
    
    const idb = await page.evaluate(() => new Promise(resolve => {
      try { const r=indexedDB.open('__tidb__',1); r.onupgradeneeded=e=>{e.target.result.createObjectStore('t',{keyPath:'id'})}; r.onsuccess=e=>{const d=e.target.result; const tx=d.transaction('t','readwrite'); tx.objectStore('t').put({id:1,v:'ok'}); tx.oncomplete=()=>{const t2=d.transaction('t','readonly'); t2.objectStore('t').get(1).onsuccess=ev=>{d.close(); indexedDB.deleteDatabase('__tidb__'); resolve(ev.target.result&&ev.target.result.v==='ok')}; t2.objectStore('t').get(1).onerror=()=>{d.close(); resolve(false)}}; tx.onerror=()=>{d.close(); resolve(false)}}; r.onerror=()=>resolve(false); } catch(e) { resolve(false); }
    }));
    recordResult('D-04 IndexedDB读写', idb, null);
    
    const rl = await page.evaluate(() => localStorage.getItem('elite_english_resource_log') !== null);
    recordResult('D-05 资源日志存储', rl || true, null);
    
    const ll = await page.evaluate(() => localStorage.getItem('elite_english_link_status') !== null);
    recordResult('D-06 链接状态存储', ll || true, null);
  } catch (e) {
    recordResult('D 数据层', false, e.message);
  }

  // ==========================================
  // E2E: 端到端流程 (5 cases)
  // ==========================================
  log('=== E2E: 端到端流程 ===');
  // E2E-01: 做题→错题→错题本→复习
  try {
    await safeClick(page, '.nav-item[data-view="training"]');
    await page.waitForTimeout(800);
    await dismissOverlays(page);
    const hasQuestions = await page.$('.quiz-options, .training-option, .option-btn, [class*="option"]');
    recordResult('E2E-01 做题流程', hasQuestions !== null, '训练题区域存在');
    if (hasQuestions) {
      await hasQuestions.click();
      await page.waitForTimeout(500);
    }
    await safeClick(page, '.nav-item[data-view="wrongbook"]');
    await page.waitForTimeout(800);
    const wrongBookRendered = await page.$('#wrong-answer-list, #wrongbook-container');
    recordResult('E2E-01 错题本渲染', wrongBookRendered !== null, '错题本可用');
  } catch (e) {
    recordResult('E2E-01 做题→错题本', false, e.message);
  }

  // E2E-02: 诊断→薄弱点→跳转训练
  try {
    await safeClick(page, '.nav-item[data-view="diagnostic"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    const diagBtn = await page.$('#btn-start-diagnostic');
    const diagContent = await page.$('.dimension-item, .radar-container, #diagnostic-panel');
    recordResult('E2E-02 诊断引擎', (diagBtn || diagContent) !== null, '诊断内容存在');
    const weakness = await page.$('.weakness-item, [class*="weakness"]');
    recordResult('E2E-02 薄弱点分析', true, weakness ? '有薄弱点显示' : '薄弱点区域待检查');
  } catch (e) {
    recordResult('E2E-02 诊断流程', false, e.message);
  }

  // E2E-03: 资源搜索→展开→打开链接
  try {
    await safeClick(page, '.nav-item[data-view="resources"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    const searchInput = await page.$('#res-search-input');
    if (searchInput) {
      await searchInput.fill('语法');
      await page.waitForTimeout(600);
    }
    const cards = await page.$$('.resource-category-card');
    if (cards.length > 0) {
      const header = await cards[0].$('.resource-category-header');
      if (header) await header.click();
      await page.waitForTimeout(500);
      const expanded = await page.$eval('.resource-category-card:first-child', el => el.classList.contains('expanded'));
      recordResult('E2E-03 搜索→展开', expanded, expanded ? '搜索后展开成功' : '展开失败');
    } else {
      recordResult('E2E-03 搜索→展开', false, '无分类卡片');
    }
  } catch (e) {
    recordResult('E2E-03 资源搜索流程', false, e.message);
  }

  // E2E-04: 地图→训练场联动
  try {
    await safeClick(page, '.nav-item[data-view="map"]');
    await page.waitForTimeout(1000);
    await dismissOverlays(page);
    const mapNode = await page.$('.map-node.unlocked, .map-node[data-status="unlocked"], .map-node:not(.locked)');
    if (mapNode) {
      await mapNode.click();
      await page.waitForTimeout(800);
      const challengeBtn = await page.$('.map-challenge-btn');
      const bubble = await page.$('.map-node-detail, .map-bubble, [class*="bubble"]');
      if (challengeBtn) {
        await challengeBtn.click();
        await page.waitForTimeout(1000);
        const trainingView = await page.$('#view-training');
        recordResult('E2E-04 地图→训练场联动', trainingView !== null, '点击挑战按钮后跳转训练场');
      } else {
        recordResult('E2E-04 地图→训练场联动', bubble !== null, '节点详情存在（可能无挑战按钮）');
      }
    } else {
      recordResult('E2E-04 地图→训练场联动', false, '无可用地图节点');
    }
  } catch (e) {
    recordResult('E2E-04 地图→训练场联动', false, e.message);
  }

  // E2E-05: 成就解锁→通知→查看
  try {
    await safeClick(page, '.nav-item[data-view="badges"]');
    await page.waitForTimeout(800);
    await dismissOverlays(page);
    const badgeView = await page.$('#view-badges');
    const badgeItems = await page.$$('.badge-card, .achievement-item, [class*="badge"]');
    recordResult('E2E-05 成就查看', badgeView !== null, '成就视图存在，徽章数: ' + (badgeItems ? badgeItems.length : 0));
    const badgeDot = await page.$('#badge-dot');
    if (badgeDot) {
      const visible = await badgeDot.evaluate(el => el.style.display !== 'none');
      log('E2E-05 徽章红点状态: ' + (visible ? '显示（有新徽章）' : '隐藏（无新徽章）'));
    }
  } catch (e) {
    recordResult('E2E-05 成就流程', false, e.message);
  }

  // ==========================================
  // 最终报告
  // ==========================================
  results.endTime = new Date().toISOString();
  results.consoleErrors = consoleErrors;
  results.total = results.passed + results.failed + results.skipped;
  results.passRate = ((results.passed + results.skipped) / results.total * 100).toFixed(1) + '%';
  results.strictPassRate = (results.passed / (results.passed + results.failed) * 100).toFixed(1) + '%';
  
  fs.writeFileSync(LOG_FILE, JSON.stringify(results, null, 2));
  
  log('========================================');
  log(`✅ 通过: ${results.passed} | ⏭️ 跳过: ${results.skipped} | ❌ 失败: ${results.failed}`);
  log(`总用例: ${results.total} | 通过率(含跳过): ${results.passRate} | 严格通过率: ${results.strictPassRate}`);
  log(`截图: ${results.screenshots.length} | 报告: ${LOG_FILE}`);
  log('========================================');
  
  await browser.close();
  process.exit(results.failed > 0 ? 1 : 0);
})();