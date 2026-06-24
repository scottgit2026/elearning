/**
 * 冒险岛英语学习系统 — 性能基线与回归测试
 * 服务器: http://localhost:54814
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:54814';
const BASELINE_FILE = path.join(__dirname, 'perf_baseline.json');
const REPORT_FILE = path.join(__dirname, 'perf_report.json');

const results = {
  timestamp: new Date().toISOString(),
  loadTime: {},
  viewSwitch: {},
  largeDataRender: {},
  summary: {}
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

function loadBaseline() {
  try {
    if (fs.existsSync(BASELINE_FILE)) {
      return JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
    }
  } catch (e) { /* ignore */ }
  return null;
}

function saveResults() {
  fs.writeFileSync(REPORT_FILE, JSON.stringify(results, null, 2));
  log('性能报告已保存: ' + REPORT_FILE);
}

function compareWithBaseline(baseline) {
  if (!baseline) { log('⚠️ 无基线数据，本次结果将作为新基线'); return; }
  log('\n========== 性能回归对比 ==========');
  
  // 加载时间对比
  if (baseline.loadTime && results.loadTime) {
    Object.keys(results.loadTime).forEach(k => {
      const old = baseline.loadTime[k];
      const cur = results.loadTime[k];
      if (old && cur) {
        const diff = cur - old;
        const pct = ((diff / old) * 100).toFixed(1);
        const icon = diff > 200 ? '🔴' : diff > 50 ? '🟡' : '🟢';
        log(`${icon} ${k}: ${old}ms → ${cur}ms (${diff > 0 ? '+' : ''}${diff}ms, ${pct}%)`);
      }
    });
  }
  
  // 视图切换对比
  if (baseline.viewSwitch && results.viewSwitch) {
    let totalDiff = 0;
    Object.keys(results.viewSwitch).forEach(k => {
      const old = baseline.viewSwitch[k];
      const cur = results.viewSwitch[k];
      if (old && cur) {
        totalDiff += (cur - old);
      }
    });
    log(`📊 14视图切换总耗时变化: ${totalDiff > 0 ? '+' : ''}${totalDiff.toFixed(0)}ms`);
  }
}

(async () => {
  log('=== 性能基线测试 ===');
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const context = await browser.newContext();
  const page = await context.newPage();

  // ---- 1. 页面加载性能 ----
  log('\n--- 1. 首页加载性能 ---');
  const navStart = Date.now();
  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });
  const loadEnd = Date.now();
  results.loadTime.total = loadEnd - navStart;

  // 获取性能指标
  const perfMetrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paint = performance.getEntriesByType('paint');
    return {
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd - nav.startTime) : 0,
      loadComplete: nav ? Math.round(nav.loadEventEnd - nav.startTime) : 0,
      firstPaint: paint.find(p => p.name === 'first-paint') ? Math.round(paint.find(p => p.name === 'first-paint').startTime) : 0,
      firstContentfulPaint: paint.find(p => p.name === 'first-contentful-paint') ? Math.round(paint.find(p => p.name === 'first-contentful-paint').startTime) : 0,
      domNodes: document.querySelectorAll('*').length,
      scriptCount: document.querySelectorAll('script').length
    };
  });
  Object.assign(results.loadTime, perfMetrics);
  log(`  DOMContentLoaded: ${perfMetrics.domContentLoaded}ms`);
  log(`  LoadComplete: ${perfMetrics.loadComplete}ms`);
  log(`  FirstPaint: ${perfMetrics.firstPaint}ms`);
  log(`  FCP: ${perfMetrics.firstContentfulPaint}ms`);
  log(`  DOM节点: ${perfMetrics.domNodes}`);
  log(`  总加载: ${results.loadTime.total}ms`);

  await page.waitForTimeout(2000);

  // ---- 2. 视图切换性能 ----
  log('\n--- 2. 视图切换性能 ---');
  await dismissOverlays(page);
  const views = ['map', 'training', 'thinking', 'metacog', 'gems', 'wishes', 'badges', 'passport', 'settings', 'wrongbook', 'garden', 'diagnostic', 'quiz', 'resources'];
  
  for (const view of views) {
    const start = Date.now();
    try {
      await page.click(`.nav-item[data-view="${view}"]`, { timeout: 5000 });
      await page.waitForSelector(`#view-${view}`, { timeout: 5000 });
      const elapsed = Date.now() - start;
      results.viewSwitch[view] = elapsed;
      log(`  ${view}: ${elapsed}ms`);
    } catch (e) {
      results.viewSwitch[view] = -1;
      log(`  ${view}: 失败 - ${e.message}`);
    }
    await page.waitForTimeout(200);
  }

  // 计算统计
  const validTimes = Object.values(results.viewSwitch).filter(v => v > 0);
  results.summary.viewSwitchAvg = validTimes.length > 0 ? Math.round(validTimes.reduce((a, b) => a + b, 0) / validTimes.length) : 0;
  results.summary.viewSwitchMax = validTimes.length > 0 ? Math.max(...validTimes) : 0;
  results.summary.viewSwitchMin = validTimes.length > 0 ? Math.min(...validTimes) : 0;
  log(`  平均: ${results.summary.viewSwitchAvg}ms | 最快: ${results.summary.viewSwitchMin}ms | 最慢: ${results.summary.viewSwitchMax}ms`);

  // ---- 3. 大数据量渲染性能 ----
  log('\n--- 3. 大数据量渲染性能 ---');
  
  // 3.1 大量错题渲染
  try {
    await dismissOverlays(page);
    await page.click('.nav-item[data-view="wrongbook"]', { timeout: 5000 });
    await page.waitForTimeout(500);
    const wrongStart = Date.now();
    await page.evaluate(() => {
      // 模拟写入大量错题数据
      var fakeData = [];
      for (var i = 0; i < 100; i++) {
        fakeData.push({
          id: 'perf_test_' + i,
          question: 'Test question ' + i + ' - What is the meaning of this word?',
          answer: 'Answer ' + i,
          userAnswer: 'Wrong ' + i,
          timestamp: Date.now() - i * 3600000,
          mastery: Math.floor(Math.random() * 5),
          module: ['listening', 'speaking', 'reading', 'writing', 'dictation'][i % 5]
        });
      }
      localStorage.setItem('elite_english_wrong_answers', JSON.stringify(fakeData));
      // 触发重新渲染
      if (typeof App !== 'undefined' && App.renderWrongBook) {
        App.renderWrongBook();
      }
    });
    const wrongElapsed = Date.now() - wrongStart;
    results.largeDataRender.wrongbook100 = wrongElapsed;
    log(`  100条错题渲染: ${wrongElapsed}ms`);
  } catch (e) {
    results.largeDataRender.wrongbook100 = -1;
    log(`  100条错题渲染: 失败 - ${e.message}`);
  }

  // 3.2 IndexedDB 读写性能
  try {
    const idbStart = Date.now();
    await page.evaluate(() => {
      return new Promise((resolve, reject) => {
        var req = indexedDB.open('EliteEnglishDB', 1);
        req.onsuccess = function(e) {
          var db = e.target.result;
          var tx = db.transaction('study_logs', 'readwrite');
          var store = tx.objectStore('study_logs');
          var count = 0;
          for (var i = 0; i < 50; i++) {
            store.put({ id: 'perf_idb_' + i, time: Date.now(), data: '性能测试数据_' + i });
          }
          tx.oncomplete = function() { resolve(); };
          tx.onerror = function() { reject(tx.error); };
        };
        req.onerror = function() { resolve(); }; // DB可能不存在
        setTimeout(function() { resolve(); }, 3000);
      });
    });
    const idbElapsed = Date.now() - idbStart;
    results.largeDataRender.indexedDB50 = idbElapsed;
    log(`  50条IndexedDB写入: ${idbElapsed}ms`);
  } catch (e) {
    results.largeDataRender.indexedDB50 = -1;
    log(`  50条IndexedDB写入: 失败 - ${e.message}`);
  }

  // 3.3 localStorage 大容量读写
  try {
    const lsStart = Date.now();
    await page.evaluate(() => {
      var largeData = '';
      for (var i = 0; i < 10000; i++) {
        largeData += 'x';
      }
      localStorage.setItem('elite_english_perf_test', largeData);
      var readBack = localStorage.getItem('elite_english_perf_test');
      localStorage.removeItem('elite_english_perf_test');
      return readBack.length;
    });
    const lsElapsed = Date.now() - lsStart;
    results.largeDataRender.localStorageLarge = lsElapsed;
    log(`  10KB localStorage读写: ${lsElapsed}ms`);
  } catch (e) {
    results.largeDataRender.localStorageLarge = -1;
    log(`  10KB localStorage读写: 失败 - ${e.message}`);
  }

  await browser.close();

  // ---- 4. 保存结果 ----
  saveResults();
  const baseline = loadBaseline();
  compareWithBaseline(baseline);

  // 如果没有基线，保存当前结果作为基线
  if (!baseline) {
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(results, null, 2));
    log('✅ 新基线已保存: ' + BASELINE_FILE);
  }

  log('\n=== 性能测试完成 ===');
  log(`首屏加载: ${results.loadTime.total}ms`);
  log(`视图切换平均: ${results.summary.viewSwitchAvg}ms`);
  log(`百条错题渲染: ${results.largeDataRender.wrongbook100}ms`);
})();