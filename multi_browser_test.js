/**
 * 冒险岛英语学习系统 — 多浏览器兼容性测试
 * 在 Chromium / Firefox / WebKit 上运行关键用例
 */
const { chromium, firefox, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:54814';
const REPORT_FILE = path.join(__dirname, 'browser_compat_report.json');

const results = {
  timestamp: new Date().toISOString(),
  browsers: {}
};

function log(msg) { console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`); }

async function dismissOverlays(page) {
  try {
    await page.evaluate(() => {
      const ids = ['pomodoroOverlay', 'eyeExerciseOverlay', 'nightLockOverlay', 'consent-overlay'];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.style.display !== 'none') el.style.display = 'none';
      });
      document.querySelectorAll('div[style*="z-index: 9"], div[style*="z-index:9"]').forEach(o => {
        const z = parseInt(window.getComputedStyle(o).zIndex) || 0;
        if (z >= 9000 && o.style.display !== 'none') o.style.display = 'none';
      });
    });
  } catch(e) {}
}

async function runBrowserTests(browserType, browserName) {
  log(`\n========== ${browserName} 测试 ==========`);
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  const browserResults = { name: browserName, passed: 0, failed: 0, errors: [], tests: {} };
  const consoleErrors = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => consoleErrors.push(err.message));

  function record(name, passed, error) {
    if (passed) { browserResults.passed++; log(`  ✅ ${name}`); }
    else { browserResults.failed++; browserResults.errors.push({ test: name, error }); log(`  ❌ ${name}: ${error}`); }
    browserResults.tests[name] = { passed, error };
  }

  try {
    // 1. 页面加载
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(2000);
    record('页面加载', true, null);

    // 2. 核心元素存在
    const sidebar = await page.$('.app-sidebar, .sidebar');
    record('侧边栏存在', sidebar !== null, null);

    const navItems = await page.$$('.nav-item');
    record('导航项≥14', navItems.length >= 14, `实际: ${navItems.length}`);

    // 3. 视图切换
    await dismissOverlays(page);
    const views = ['map', 'training', 'wrongbook', 'garden', 'diagnostic', 'resources'];
    for (const view of views) {
      try {
        await page.click(`.nav-item[data-view="${view}"]`, { timeout: 5000 });
        await page.waitForTimeout(500);
        const viewEl = await page.$(`#view-${view}`);
        record(`视图切换-${view}`, viewEl !== null, null);
      } catch (e) {
        record(`视图切换-${view}`, false, e.message);
      }
    }

    // 4. localStorage 读写
    try {
      const lsOk = await page.evaluate(() => {
        try {
          localStorage.setItem('browser_test', 'ok');
          var val = localStorage.getItem('browser_test');
          localStorage.removeItem('browser_test');
          return val === 'ok';
        } catch (e) { return false; }
      });
      record('localStorage读写', lsOk, null);
    } catch (e) {
      record('localStorage读写', false, e.message);
    }

    // 5. IndexedDB 可用性
    try {
      const idbOk = await page.evaluate(() => {
        return new Promise(resolve => {
          try {
            var req = indexedDB.open('CompatTest', 1);
            req.onsuccess = () => { indexedDB.deleteDatabase('CompatTest'); resolve(true); };
            req.onerror = () => resolve(false);
            req.onupgradeneeded = () => {};
            setTimeout(() => resolve(false), 3000);
          } catch (e) { resolve(false); }
        });
      });
      record('IndexedDB可用', idbOk, null);
    } catch (e) {
      record('IndexedDB可用', false, e.message);
    }

    // 6. Web Speech API
    const speechApis = await page.evaluate(() => ({
      recognition: typeof SpeechRecognition !== 'undefined' || typeof webkitSpeechRecognition !== 'undefined',
      synthesis: typeof speechSynthesis !== 'undefined'
    }));
    record('SpeechRecognition', speechApis.recognition, null);
    record('SpeechSynthesis', speechApis.synthesis, null);

    // 7. Service Worker
    const swOk = await page.evaluate(() => 'serviceWorker' in navigator);
    record('ServiceWorker支持', swOk, null);

    // 8. CSS 特性检测
    const cssFeatures = await page.evaluate(() => {
      const el = document.createElement('div');
      return {
        grid: 'grid' in document.body.style || typeof el.style.grid !== 'undefined',
        flexbox: typeof el.style.flex !== 'undefined' || typeof el.style.flexWrap !== 'undefined',
        animations: typeof el.style.animation !== 'undefined',
        variables: typeof document.body.style.getPropertyValue === 'function'
      };
    });
    record('CSS Grid', cssFeatures.grid, null);
    record('CSS Flexbox', cssFeatures.flexbox, null);
    record('CSS Animations', cssFeatures.animations, null);
    record('CSS Variables', cssFeatures.variables, null);

    // 9. 控制台错误
    record('控制台零错误', consoleErrors.length === 0, consoleErrors.join('; '));

  } catch (e) {
    record('浏览器测试异常', false, e.message);
  }

  browserResults.consoleErrors = consoleErrors;
  await browser.close();
  return browserResults;
}

function saveReport() {
  try { fs.writeFileSync(REPORT_FILE, JSON.stringify(results, null, 2)); } catch(e) {}
}

async function withTimeout(promise, ms, errorMsg) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(errorMsg)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

(async () => {
  log('=== 多浏览器兼容性测试 ===');

  // 测试 Chromium
  try {
    results.browsers.chromium = await runBrowserTests(chromium, 'Chromium');
  } catch (e) {
    results.browsers.chromium = { name: 'Chromium', error: e.message };
  }
  saveReport();

  // 测试 Firefox
  try {
    results.browsers.firefox = await runBrowserTests(firefox, 'Firefox');
  } catch (e) {
    results.browsers.firefox = { name: 'Firefox', error: e.message };
  }
  saveReport();

  // 测试 WebKit (Safari) — Windows 可能缺少 DLL，加 30s 超时
  try {
    results.browsers.webkit = await withTimeout(
      runBrowserTests(webkit, 'WebKit (Safari)'),
      30000,
      'WebKit 启动超时 (Windows 可能缺少依赖 DLL)'
    );
  } catch (e) {
    results.browsers.webkit = { name: 'WebKit', error: e.message };
  }
  saveReport();

  // 汇总
  log('\n========== 兼容性汇总 ==========');
  const browsers = Object.values(results.browsers);
  browsers.forEach(b => {
    if (b.error) {
      log(`❌ ${b.name}: 启动失败 - ${b.error}`);
    } else {
      const total = b.passed + b.failed;
      const pct = total > 0 ? Math.round((b.passed / total) * 100) : 0;
      const icon = pct === 100 ? '✅' : pct >= 90 ? '🟡' : '🔴';
      log(`${icon} ${b.name}: ${b.passed}/${total} (${pct}%)`);
    }
  });

  saveReport();
  log('\n报告已保存: ' + REPORT_FILE);
})();