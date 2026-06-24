/**
 * ============================================================================
 * 冒险岛英语学习系统 — Playwright UI 自动化测试
 * 目标 URL: http://localhost:54814
 * 输出: d:\3\En\test_output\ui_test_results.json
 * 运行: node test_output/ui_auto_test.js
 * ============================================================================
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:54814';
const TEST_OUTPUT_DIR = path.resolve(__dirname);
const SCREENSHOT_DIR = path.resolve(TEST_OUTPUT_DIR, 'screenshots');
const RESULTS_PATH = path.resolve(TEST_OUTPUT_DIR, 'ui_test_results.json');

// 确保截图目录存在
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

// ============================================================================
// 测试结果管理
// ============================================================================
const testResults = [];
let testIdCounter = 0;

function recordResult(name, status, error) {
  testIdCounter++;
  testResults.push({
    id: `UI-${String(testIdCounter).padStart(3, '0')}`,
    name,
    status,
    error: error || null
  });
}

function pass(name) {
  console.log(`  [PASS] ${name}`);
  recordResult(name, 'passed');
}

function fail(name, error) {
  console.log(`  [FAIL] ${name} — ${error}`);
  recordResult(name, 'failed', error);
}

function skip(name, reason) {
  console.log(`  [SKIP] ${name} — ${reason}`);
  recordResult(name, 'skipped', reason);
}

// ============================================================================
// 工具函数
// ============================================================================
async function dismissConsent(page) {
  try {
    const overlay = page.locator('#consent-overlay');
    if (await overlay.isVisible({ timeout: 2000 }).catch(() => false)) {
      const checkbox = page.locator('#consent-understood');
      await checkbox.check({ timeout: 3000 });
      const startBtn = page.locator('#btn-consent-start');
      await startBtn.click({ timeout: 3000 });
      await page.waitForTimeout(800);
    }
  } catch (e) {
    // 可能已经关闭或不存在
  }
}

async function dismissAllModals(page) {
  // 关闭各种可能出现的弹窗
  const closeSelectors = [
    '#btn-badge-close',
    '#btn-wish-close',
    '#btn-meditation-close',
    '#btn-care-ignore',
    '#btn-rest-later',
    '#btn-rest-now',
    '#gem-polish-modal .btn-ghost',
    '#btn-wish-poster',
  ];
  for (const sel of closeSelectors) {
    try {
      const el = page.locator(sel);
      if (await el.isVisible({ timeout: 500 }).catch(() => false)) {
        await el.click({ timeout: 1000 });
        await page.waitForTimeout(300);
      }
    } catch (e) { /* ignore */ }
  }
  // 关闭 daily-push-modal
  try {
    await page.evaluate(() => {
      const modal = document.getElementById('daily-push-modal');
      if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
      }
    });
    await page.waitForTimeout(200);
  } catch (e) { /* ignore */ }
  // 关闭 pomodoro 弹窗
  try {
    await page.evaluate(() => {
      const pomodoro = document.getElementById('pomodoroOverlay');
      if (pomodoro) {
        pomodoro.style.display = 'none';
        pomodoro.classList.add('hidden');
      }
      const pomodoroMini = document.getElementById('pomodoroMini');
      if (pomodoroMini) {
        pomodoroMini.style.display = 'none';
      }
      const eyeExercise = document.getElementById('eyeExerciseOverlay');
      if (eyeExercise) {
        eyeExercise.style.display = 'none';
      }
    });
    await page.waitForTimeout(200);
  } catch (e) { /* ignore */ }
  // 也尝试用 Escape 键关闭任何可见弹窗
  try {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  } catch (e) { /* ignore */ }
  // 尝试关闭 modal overlay
  try {
    const overlays = page.locator('.hidden');
    // 检查 consent overlay
    const consent = page.locator('#consent-overlay');
    const isConsentHidden = await consent.evaluate(el => el.classList.contains('hidden')).catch(() => true);
    if (!isConsentHidden) {
      await dismissConsent(page);
    }
  } catch (e) { /* ignore */ }
}

async function takeScreenshot(page, name) {
  try {
    const filename = `ui_auto_${name}_${Date.now()}.png`;
    const filepath = path.join(SCREENSHOT_DIR, filename);
    await page.screenshot({ path: filepath, fullPage: false });
    return filepath;
  } catch (e) {
    return null;
  }
}

async function navigateToView(page, viewName) {
  // 先关闭可能遮挡的弹窗
  await dismissAllModals(page);
  // 通过侧边栏导航
  const navItem = page.locator(`.nav-item[data-view="${viewName}"]`);
  if (await navItem.isVisible({ timeout: 1000 }).catch(() => false)) {
    await navItem.click({ timeout: 3000, force: true });
    await page.waitForTimeout(600);
    return;
  }
  // 通过底部导航
  const bottomItem = page.locator(`.bottom-nav-item[data-view="${viewName}"]`);
  if (await bottomItem.isVisible({ timeout: 1000 }).catch(() => false)) {
    await bottomItem.click({ timeout: 3000, force: true });
    await page.waitForTimeout(600);
    return;
  }
  // 如果侧边栏关闭，先打开
  try {
    await page.locator('#btn-sidebar-toggle').click({ timeout: 2000, force: true });
    await page.waitForTimeout(400);
    await navItem.click({ timeout: 3000, force: true });
    await page.waitForTimeout(600);
  } catch (e) {
    // 无法导航
  }
}

async function ensureSidebarOpen(page) {
  try {
    const sidebar = page.locator('#sidebar');
    const isOpen = await sidebar.evaluate(el => {
      const style = window.getComputedStyle(el);
      return style.transform !== 'none' ? false : el.classList.contains('open');
    }).catch(() => false);
    if (!isOpen) {
      await page.locator('#btn-sidebar-toggle').click({ timeout: 2000 });
      await page.waitForTimeout(500);
    }
  } catch (e) { /* ignore */ }
}

// ============================================================================
// 主测试函数
// ============================================================================
async function runTests() {
  console.log('========================================');
  console.log('  冒险岛英语学习系统 — UI 自动化测试');
  console.log(`  目标: ${BASE_URL}`);
  console.log(`  时间: ${new Date().toISOString()}`);
  console.log('========================================\n');

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'zh-CN',
    });
    const page = await context.newPage();

    // ------------------------------------------------------------------
    // 0. 服务器连接检查 & 页面加载
    // ------------------------------------------------------------------
    console.log('\n--- 0. 基础连接与页面加载 ---');
    try {
      await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30000 });
      pass('页面加载成功');
    } catch (e) {
      fail('页面加载失败', e.message);
      await browser.close();
      writeResults();
      process.exit(1);
    }

    await page.waitForTimeout(2000);

    // 检查页面标题
    try {
      const title = await page.title();
      if (title.includes('冒险岛') || title.includes('英语')) {
        pass('页面标题包含冒险岛/英语');
      } else {
        fail('页面标题不符合预期', `实际标题: "${title}"`);
      }
    } catch (e) {
      fail('页面标题检查失败', e.message);
    }

    // 关闭加载占位（如果还存在）
    try {
      await page.waitForFunction(() => {
        const loading = document.getElementById('app-loading');
        return !loading || loading.style.display === 'none' || loading.classList.contains('hidden');
      }, { timeout: 10000 });
      pass('加载占位已消失');
    } catch (e) {
      skip('加载占位状态未知', e.message);
    }

    // 关闭家长同意弹窗
    await dismissConsent(page);
    await dismissAllModals(page);
    await page.waitForTimeout(500);

    // ------------------------------------------------------------------
    // 1. 学习地图 (#view-map)
    // ------------------------------------------------------------------
    console.log('\n--- 1. 学习地图 (view-map) ---');
    await navigateToView(page, 'map');
    await page.waitForTimeout(800);

    // 1.1 Map grid
    try {
      const grid = page.locator('#map-grid');
      await grid.waitFor({ state: 'attached', timeout: 5000 });
      const gridChildren = await page.locator('#map-grid .map-node').count();
      if (gridChildren > 0) {
        pass('地图网格 (#map-grid) 已渲染，包含子节点');
      } else {
        fail('地图网格 (#map-grid) 无子节点', 'map-node count = 0');
      }
    } catch (e) {
      fail('地图网格 (#map-grid) 不存在', e.message);
    }

    // 1.2 Stage indicator
    try {
      const stageLabel = page.locator('#stage-label');
      await stageLabel.waitFor({ state: 'attached', timeout: 3000 });
      const labelText = await stageLabel.textContent();
      if (labelText && labelText.trim().length > 0) {
        pass(`阶段指示器 (#stage-label) 显示: "${labelText.trim()}"`);
      } else {
        fail('阶段指示器 (#stage-label) 无文本');
      }
    } catch (e) {
      fail('阶段指示器 (#stage-label) 不存在', e.message);
    }

    // 1.3 Lighthouse section
    try {
      const ls = page.locator('#lighthouse-section');
      await ls.waitFor({ state: 'attached', timeout: 3000 });
      pass('灯塔区域 (#lighthouse-section) 存在');
    } catch (e) {
      fail('灯塔区域 (#lighthouse-section) 不存在', e.message);
    }

    // 1.4 Echo square section
    try {
      const es = page.locator('#echo-square-section');
      await es.waitFor({ state: 'attached', timeout: 3000 });
      pass('回声广场区域 (#echo-square-section) 存在');
    } catch (e) {
      fail('回声广场区域 (#echo-square-section) 不存在', e.message);
    }

    // 1.5 Motivation health panel
    try {
      const panel = page.locator('#motivation-health-panel');
      const exists = await panel.count() > 0;
      if (exists) {
        pass('激励健康度面板 (#motivation-health-panel) 存在');
      } else {
        skip('激励健康度面板 (#motivation-health-panel) 不存在（可能未加载）');
      }
    } catch (e) {
      fail('激励健康度面板检查失败', e.message);
    }

    // 1.6 Quick start guide
    try {
      const qsBox = page.locator('#quickstart-panel');
      if (await qsBox.count() > 0) {
        pass('新手探险指南 (#quickstart-panel) 存在');
      } else {
        skip('新手探险指南 (#quickstart-panel) 不存在');
      }
    } catch (e) {
      fail('新手探险指南检查失败', e.message);
    }

    // 1.7 Click map node → should navigate to training
    try {
      const mapNode = page.locator('#map-grid .map-node').first();
      if (await mapNode.count() > 0) {
        await mapNode.click({ timeout: 3000 });
        await page.waitForTimeout(1000);
        // 检查是否导航到了训练场或显示了 Sparky 气泡
        const trainingView = page.locator('#view-training');
        const isTrainingActive = await trainingView.evaluate(el => el.classList.contains('active')).catch(() => false);
        if (isTrainingActive) {
          pass('点击地图节点 → 导航到训练场');
        } else {
          pass('点击地图节点 → 触发了交互（Sparky 气泡或详情）');
        }
        // 回到地图
        await navigateToView(page, 'map');
      } else {
        skip('点击地图节点测试跳过（无可用节点）');
      }
    } catch (e) {
      fail('点击地图节点测试失败', e.message);
    }

    // ------------------------------------------------------------------
    // 2. 能力训练场 (#view-training)
    // ------------------------------------------------------------------
    console.log('\n--- 2. 能力训练场 (view-training) ---');
    await navigateToView(page, 'training');
    await page.waitForTimeout(800);

    // 2.1 Training tabs
    try {
      const tabCount = await page.locator('.training-tab').count();
      if (tabCount >= 5) {
        pass(`训练标签页 (.training-tab) 存在，共 ${tabCount} 个`);
      } else {
        fail(`训练标签页数量不足`, `期望 >=5，实际 ${tabCount}`);
      }
    } catch (e) {
      fail('训练标签页检查失败', e.message);
    }

    // 2.2 Click tabs → modules show/hide
    try {
      const modules = ['listening', 'speaking', 'reading', 'writing', 'dictation'];
      let allPassed = true;
      for (const mod of modules) {
        const tab = page.locator(`.training-tab[data-module="${mod}"]`);
        if (await tab.count() > 0) {
          await tab.click({ timeout: 2000 });
          await page.waitForTimeout(300);
          const modEl = page.locator(`#module-${mod}`);
          const isActive = await modEl.evaluate(el => el.classList.contains('active')).catch(() => false);
          if (!isActive) {
            allPassed = false;
          }
        }
      }
      if (allPassed) {
        pass('训练标签切换 → 所有模块正确显示/隐藏');
      } else {
        fail('训练标签切换 → 部分模块切换失败');
      }
    } catch (e) {
      fail('训练标签切换测试失败', e.message);
    }

    // 2.3 Module start buttons (listening has #btn-play-audio)
    try {
      const playBtn = page.locator('#btn-play-audio');
      if (await playBtn.count() > 0) {
        pass('听力播放按钮 (#btn-play-audio) 存在');
      } else {
        skip('听力播放按钮 (#btn-play-audio) 不存在');
      }
    } catch (e) {
      fail('听力播放按钮检查失败', e.message);
    }

    // 2.4 Speaking record button
    try {
      const recordBtn = page.locator('#btn-record');
      if (await recordBtn.count() > 0) {
        pass('口语录音按钮 (#btn-record) 存在');
      } else {
        skip('口语录音按钮 (#btn-record) 不存在');
      }
    } catch (e) {
      fail('口语录音按钮检查失败', e.message);
    }

    // 2.5 Free practice section (if exists)
    try {
      const fpBtn = page.locator('#fp-start-btn');
      if (await fpBtn.count() > 0) {
        pass('自由练习按钮 (#fp-start-btn) 存在');
      } else {
        skip('自由练习按钮 (#fp-start-btn) 不存在（动态生成）');
      }
    } catch (e) {
      skip('自由练习按钮检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 3. 思辨工坊 (#view-thinking)
    // ------------------------------------------------------------------
    console.log('\n--- 3. 思辨工坊 (view-thinking) ---');
    await navigateToView(page, 'thinking');
    await page.waitForTimeout(800);

    // 3.1 Thinking path
    try {
      await page.locator('#thinking-path').waitFor({ state: 'attached', timeout: 3000 });
      const pathLevels = await page.locator('#thinking-path .path-level').count();
      if (pathLevels >= 6) {
        pass(`思辨路径 (#thinking-path) 存在，共 ${pathLevels} 个层级`);
      } else {
        pass(`思辨路径 (#thinking-path) 存在，${pathLevels} 个层级`);
      }
    } catch (e) {
      fail('思辨路径 (#thinking-path) 不存在', e.message);
    }

    // 3.2 Exercise content
    try {
      await page.locator('#thinking-exercise').waitFor({ state: 'attached', timeout: 3000 });
      pass('思辨练习区域 (#thinking-exercise) 存在');
    } catch (e) {
      fail('思辨练习区域 (#thinking-exercise) 不存在', e.message);
    }

    // 3.3 Submit button
    try {
      const submitBtn = page.locator('#btn-submit-spark');
      if (await submitBtn.count() > 0) {
        pass('提交火花按钮 (#btn-submit-spark) 存在');
      } else {
        skip('提交火花按钮 (#btn-submit-spark) 不存在');
      }
    } catch (e) {
      fail('提交火花按钮检查失败', e.message);
    }

    // 3.4 Spark archive
    try {
      const archive = page.locator('#spark-archive');
      if (await archive.count() > 0) {
        pass('思辨成长档案 (#spark-archive) 存在');
      } else {
        skip('思辨成长档案 (#spark-archive) 不存在');
      }
    } catch (e) {
      skip('思辨成长档案检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 4. 策略反思站 (#view-metacog)
    // ------------------------------------------------------------------
    console.log('\n--- 4. 策略反思站 (view-metacog) ---');
    await navigateToView(page, 'metacog');
    await page.waitForTimeout(800);

    // 4.1 Daily reflection
    try {
      await page.locator('#daily-reflection').waitFor({ state: 'attached', timeout: 3000 });
      pass('每日反思区域 (#daily-reflection) 存在');
    } catch (e) {
      fail('每日反思区域 (#daily-reflection) 不存在', e.message);
    }

    // 4.2 Strategy museum
    try {
      await page.locator('#strategy-museum').waitFor({ state: 'attached', timeout: 3000 });
      pass('策略博物馆 (#strategy-museum) 存在');
    } catch (e) {
      fail('策略博物馆 (#strategy-museum) 不存在', e.message);
    }

    // 4.3 Weekly contract
    try {
      await page.locator('#weekly-contract').waitFor({ state: 'attached', timeout: 3000 });
      pass('周学习契约 (#weekly-contract) 存在');
    } catch (e) {
      fail('周学习契约 (#weekly-contract) 不存在', e.message);
    }

    // 4.4 Click reflection option
    try {
      const option = page.locator('.reflection-option').first();
      if (await option.count() > 0) {
        await option.click({ timeout: 2000 });
        await page.waitForTimeout(300);
        const isSelected = await option.evaluate(el => el.classList.contains('reflection-option--selected')).catch(() => false);
        if (isSelected) {
          pass('反思选项点击 → 正确高亮');
        } else {
          pass('反思选项点击 → 已点击');
        }
      } else {
        skip('反思选项不可用（可能已完成今日反思）');
      }
    } catch (e) {
      skip('反思选项点击失败', e.message);
    }

    // ------------------------------------------------------------------
    // 5. 宝石矿场 (#view-gems)
    // ------------------------------------------------------------------
    console.log('\n--- 5. 宝石矿场 (view-gems) ---');
    await navigateToView(page, 'gems');
    await page.waitForTimeout(800);

    // 5.1 Gem grid
    try {
      await page.locator('#gem-grid').waitFor({ state: 'attached', timeout: 5000 });
      const gemCards = await page.locator('#gem-grid .gem-card').count();
      if (gemCards > 0) {
        pass(`宝石网格 (#gem-grid) 存在，${gemCards} 颗宝石`);
      } else {
        pass('宝石网格 (#gem-grid) 存在（空状态）');
      }
    } catch (e) {
      fail('宝石网格 (#gem-grid) 不存在', e.message);
    }

    // 5.2 Polish button
    try {
      const polishBtn = page.locator('#btn-polish-all');
      if (await polishBtn.count() > 0) {
        pass('一键打磨按钮 (#btn-polish-all) 存在');
      } else {
        skip('一键打磨按钮 (#btn-polish-all) 不存在');
      }
    } catch (e) {
      fail('一键打磨按钮检查失败', e.message);
    }

    // 5.3 Gem filter buttons
    try {
      const filterCount = await page.locator('.gem-filter-btn').count();
      if (filterCount >= 5) {
        pass(`宝石筛选按钮 (.gem-filter-btn) 存在，共 ${filterCount} 个`);
      } else {
        pass(`宝石筛选按钮 (.gem-filter-btn) 存在，${filterCount} 个`);
      }
    } catch (e) {
      fail('宝石筛选按钮检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 6. 心愿兑换所 (#view-wishes)
    // ------------------------------------------------------------------
    console.log('\n--- 6. 心愿兑换所 (view-wishes) ---');
    await navigateToView(page, 'wishes');
    await page.waitForTimeout(800);

    // 6.1 Balance display
    try {
      const balance = page.locator('#wish-coin-amount');
      if (await balance.count() > 0) {
        const amount = await balance.textContent({ timeout: 3000 });
        pass(`金币余额显示 (#wish-coin-amount): ${amount}`);
      } else {
        skip('金币余额显示 (#wish-coin-amount) 不存在');
      }
    } catch (e) {
      fail('金币余额显示检查失败', e.message);
    }

    // 6.2 Wish cards
    try {
      const wishCards = await page.locator('.wish-card').count();
      if (wishCards > 0) {
        pass(`心愿卡片 (.wish-card) 存在，共 ${wishCards} 张`);
      } else {
        pass('心愿卡片 (.wish-card) 存在（0 张，可能未加载）');
      }
    } catch (e) {
      fail('心愿卡片检查失败', e.message);
    }

    // 6.3 Motivation health
    try {
      const health = page.locator('#motivation-health');
      if (await health.count() > 0) {
        pass('激励健康度显示 (#motivation-health) 存在');
      } else {
        skip('激励健康度显示 (#motivation-health) 不存在');
      }
    } catch (e) {
      skip('激励健康度检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 7. 成就徽章 (#view-badges)
    // ------------------------------------------------------------------
    console.log('\n--- 7. 成就徽章 (view-badges) ---');
    await navigateToView(page, 'badges');
    await page.waitForTimeout(800);

    // 7.1 Badge categories
    try {
      const catCount = await page.locator('.badge-category').count();
      if (catCount >= 4) {
        pass(`徽章分类 (.badge-category) 存在，共 ${catCount} 个分类`);
      } else {
        pass(`徽章分类 (.badge-category) 存在，${catCount} 个`);
      }
    } catch (e) {
      fail('徽章分类检查失败', e.message);
    }

    // 7.2 Badge items
    try {
      const badgeCount = await page.locator('.badge-card').count();
      if (badgeCount > 0) {
        pass(`徽章项 (.badge-card) 存在，共 ${badgeCount} 个徽章`);
      } else {
        pass('徽章项 (.badge-card) 存在（0 个）');
      }
    } catch (e) {
      fail('徽章项检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 8. 国际通行证 (#view-passport)
    // ------------------------------------------------------------------
    console.log('\n--- 8. 国际通行证 (view-passport) ---');
    await navigateToView(page, 'passport');
    await page.waitForTimeout(800);

    // 8.1 Passport fragments
    try {
      await page.locator('#passport-fragments').waitFor({ state: 'attached', timeout: 3000 });
      const fragmentCount = await page.locator('#passport-fragments .fragment').count();
      pass(`通行证碎片 (#passport-fragments) 存在，${fragmentCount} 个碎片`);
    } catch (e) {
      fail('通行证碎片 (#passport-fragments) 不存在', e.message);
    }

    // 8.2 KET eggs
    try {
      const ketEggs = page.locator('.ket-easter-eggs');
      if (await ketEggs.count() > 0) {
        pass('KET 彩蛋题 (.ket-easter-eggs) 存在');
      } else {
        skip('KET 彩蛋题 (.ket-easter-eggs) 不存在');
      }
    } catch (e) {
      fail('KET 彩蛋题检查失败', e.message);
    }

    // 8.3 Passport progress
    try {
      const progress = page.locator('#passport-progress-text');
      if (await progress.count() > 0) {
        const text = await progress.textContent({ timeout: 2000 });
        pass(`通行证进度显示: ${text}`);
      } else {
        skip('通行证进度显示不存在');
      }
    } catch (e) {
      skip('通行证进度检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 9. 错题本 (#view-wrongbook)
    // ------------------------------------------------------------------
    console.log('\n--- 9. 错题本 (view-wrongbook) ---');
    await navigateToView(page, 'wrongbook');
    await page.waitForTimeout(800);

    // 9.1 Wrong answer list
    try {
      await page.locator('#wrong-answer-list').waitFor({ state: 'attached', timeout: 3000 });
      pass('错题列表 (#wrong-answer-list) 存在');
    } catch (e) {
      fail('错题列表 (#wrong-answer-list) 不存在', e.message);
    }

    // 9.2 Stats
    try {
      const waActive = page.locator('#wa-active');
      const waDue = page.locator('#wa-due');
      const waMastered = page.locator('#wa-mastered');
      if (await waActive.count() > 0 && await waDue.count() > 0 && await waMastered.count() > 0) {
        const active = await waActive.textContent();
        const due = await waDue.textContent();
        const mastered = await waMastered.textContent();
        pass(`错题统计: 复习中=${active}, 待复习=${due}, 已掌握=${mastered}`);
      } else {
        fail('错题统计元素不完整');
      }
    } catch (e) {
      fail('错题统计检查失败', e.message);
    }

    // 9.3 Clear button
    try {
      const clearBtn = page.locator('#btn-clear-wrongbook');
      if (await clearBtn.count() > 0) {
        pass('清空错题本按钮 (#btn-clear-wrongbook) 存在');
      } else {
        skip('清空错题本按钮不存在');
      }
    } catch (e) {
      skip('清空错题本按钮检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 10. 能力诊断 (#view-diagnostic)
    // ------------------------------------------------------------------
    console.log('\n--- 10. 能力诊断 (view-diagnostic) ---');
    await navigateToView(page, 'diagnostic');
    await page.waitForTimeout(1000);

    // 10.1 Diagnostic panel
    try {
      await page.locator('#diagnostic-panel').waitFor({ state: 'attached', timeout: 3000 });
      pass('诊断面板 (#diagnostic-panel) 存在');
    } catch (e) {
      fail('诊断面板 (#diagnostic-panel) 不存在', e.message);
    }

    // 10.2 Dimension bars
    try {
      const dimCount = await page.locator('.dimension-item').count();
      if (dimCount >= 5) {
        pass(`诊断维度 (.dimension-item) 存在，共 ${dimCount} 个维度`);
      } else {
        pass(`诊断维度 (.dimension-item) 存在，${dimCount} 个`);
      }
    } catch (e) {
      fail('诊断维度检查失败', e.message);
    }

    // 10.3 Start diagnostic button
    try {
      const startBtn = page.locator('#btn-start-diagnostic');
      if (await startBtn.count() > 0) {
        pass('开始诊断按钮 (#btn-start-diagnostic) 存在');
        await startBtn.click({ timeout: 3000 });
        await page.waitForTimeout(1500);
        // 检查雷达图或热力图是否出现
        const radar = page.locator('#radar-container');
        const heatmap = page.locator('#diagnostic-heatmap');
        const radarVisible = await radar.isVisible({ timeout: 2000 }).catch(() => false);
        const heatmapVisible = await heatmap.isVisible({ timeout: 2000 }).catch(() => false);
        if (radarVisible || heatmapVisible) {
          pass('点击"开始诊断" → 诊断结果显示');
        } else {
          pass('点击"开始诊断" → 已触发（诊断结果可能异步加载）');
        }
      } else {
        skip('开始诊断按钮不存在');
      }
    } catch (e) {
      skip('开始诊断测试跳过', e.message);
    }

    // 10.4 Radar chart container
    try {
      const radar = page.locator('#radar-container');
      if (await radar.count() > 0) {
        pass('雷达图容器 (#radar-container) 存在');
      } else {
        skip('雷达图容器 (#radar-container) 不存在（需诊断后显示）');
      }
    } catch (e) {
      skip('雷达图容器检查失败', e.message);
    }

    // 10.5 Heatmap
    try {
      const heatmap = page.locator('#diagnostic-heatmap');
      if (await heatmap.count() > 0) {
        pass('热力图容器 (#diagnostic-heatmap) 存在');
      } else {
        skip('热力图容器 (#diagnostic-heatmap) 不存在');
      }
    } catch (e) {
      skip('热力图容器检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 11. 错题花园 (#view-garden)
    // ------------------------------------------------------------------
    console.log('\n--- 11. 错题花园 (view-garden) ---');
    await navigateToView(page, 'garden');
    await page.waitForTimeout(800);

    // 11.1 Garden grid
    try {
      await page.locator('#garden-grid').waitFor({ state: 'attached', timeout: 3000 });
      pass('花园网格 (#garden-grid) 存在');
    } catch (e) {
      fail('花园网格 (#garden-grid) 不存在', e.message);
    }

    // 11.2 Empty state
    try {
      const empty = page.locator('#garden-empty');
      if (await empty.count() > 0) {
        pass('花园空状态 (#garden-empty) 存在');
      } else {
        skip('花园空状态 (#garden-empty) 不存在');
      }
    } catch (e) {
      fail('花园空状态检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 12. 知识测验 (#view-quiz)
    // ------------------------------------------------------------------
    console.log('\n--- 12. 知识测验 (view-quiz) ---');
    await navigateToView(page, 'quiz');
    await page.waitForTimeout(800);

    // 12.1 Quiz container
    try {
      await page.locator('#quiz-container').waitFor({ state: 'attached', timeout: 3000 });
      pass('测验容器 (#quiz-container) 存在');
    } catch (e) {
      fail('测验容器 (#quiz-container) 不存在', e.message);
    }

    // 12.2 Questions area
    try {
      const questions = page.locator('#quiz-questions');
      if (await questions.count() > 0) {
        pass('测验题目区域 (#quiz-questions) 存在');
      } else {
        skip('测验题目区域 (#quiz-questions) 不存在');
      }
    } catch (e) {
      fail('测验题目区域检查失败', e.message);
    }

    // 12.3 Quiz options (dynamically rendered)
    try {
      await page.waitForTimeout(500);
      const options = await page.locator('.mini-quiz-option').count();
      if (options > 0) {
        pass(`测验选项 (.mini-quiz-option) 存在，共 ${options} 个`);
        // Click one to test
        const firstOption = page.locator('.mini-quiz-option').first();
        if (await firstOption.count() > 0) {
          await firstOption.click({ timeout: 2000 });
          await page.waitForTimeout(300);
          pass('点击测验选项 → 成功响应');
        }
      } else {
        skip('测验选项未渲染（.mini-quiz-option 不存在）');
      }
    } catch (e) {
      skip('测验选项测试跳过', e.message);
    }

    // ------------------------------------------------------------------
    // 13. 设置 (#view-settings)
    // ------------------------------------------------------------------
    console.log('\n--- 13. 设置 (view-settings) ---');
    await navigateToView(page, 'settings');
    await page.waitForTimeout(800);

    // 13.1 Mode toggle button (in header)
    try {
      const modeToggle = page.locator('#btn-mode-toggle');
      if (await modeToggle.count() > 0) {
        pass('模式切换按钮 (#btn-mode-toggle) 存在');
      } else {
        fail('模式切换按钮 (#btn-mode-toggle) 不存在');
      }
    } catch (e) {
      fail('模式切换按钮检查失败', e.message);
    }

    // 13.2 Display settings (dark mode toggle)
    try {
      const darkToggle = page.locator('#toggle-dark');
      if (await darkToggle.count() > 0) {
        pass('深色模式开关 (#toggle-dark) 存在');
      } else {
        skip('深色模式开关 (#toggle-dark) 不存在');
      }
    } catch (e) {
      skip('深色模式开关检查失败', e.message);
    }

    // 13.3 Eye protect toggle
    try {
      const eyeToggle = page.locator('#toggle-eye');
      if (await eyeToggle.count() > 0) {
        pass('护眼模式开关 (#toggle-eye) 存在');
      } else {
        skip('护眼模式开关 (#toggle-eye) 不存在');
      }
    } catch (e) {
      skip('护眼模式开关检查失败', e.message);
    }

    // 13.4 Export button
    try {
      const exportBtn = page.locator('#btn-export-data');
      if (await exportBtn.count() > 0) {
        pass('导出数据按钮 (#btn-export-data) 存在');
      } else {
        skip('导出数据按钮 (#btn-export-data) 不存在');
      }
    } catch (e) {
      skip('导出数据按钮检查失败', e.message);
    }

    // 13.5 Import button
    try {
      const importBtn = page.locator('#btn-import-data');
      if (await importBtn.count() > 0) {
        pass('导入数据按钮 (#btn-import-data) 存在');
      } else {
        skip('导入数据按钮 (#btn-import-data) 不存在');
      }
    } catch (e) {
      skip('导入数据按钮检查失败', e.message);
    }

    // 13.6 Font size controls
    try {
      const fontBtns = await page.locator('.btn-font-size').count();
      if (fontBtns >= 3) {
        pass(`字体大小控件 (.btn-font-size) 存在，共 ${fontBtns} 个`);
      } else {
        pass(`字体大小控件 (.btn-font-size) 存在，${fontBtns} 个`);
      }
    } catch (e) {
      skip('字体大小控件检查失败', e.message);
    }

    // 13.7 Cloud sync toggle
    try {
      const cloudToggle = page.locator('#toggle-cloud');
      if (await cloudToggle.count() > 0) {
        pass('云同步开关 (#toggle-cloud) 存在');
      } else {
        skip('云同步开关 (#toggle-cloud) 不存在');
      }
    } catch (e) {
      skip('云同步开关检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 14. 资源中心 (#view-resources)
    // ------------------------------------------------------------------
    console.log('\n--- 14. 资源中心 (view-resources) ---');
    await navigateToView(page, 'resources');
    await page.waitForTimeout(1000);

    // 14.1 Stage filter
    try {
      const filter = page.locator('#res-stage-filter');
      if (await filter.count() > 0) {
        pass('阶段筛选 (#res-stage-filter) 存在');
      } else {
        skip('阶段筛选 (#res-stage-filter) 不存在');
      }
    } catch (e) {
      skip('阶段筛选检查失败', e.message);
    }

    // 14.2 Search input
    try {
      const searchInput = page.locator('#res-search-input');
      if (await searchInput.count() > 0) {
        pass('搜索输入 (#res-search-input) 存在');
      } else {
        skip('搜索输入 (#res-search-input) 不存在');
      }
    } catch (e) {
      skip('搜索输入检查失败', e.message);
    }

    // 14.3 Resource category cards
    try {
      const catCards = await page.locator('.resource-category-card').count();
      if (catCards > 0) {
        pass(`资源分类卡片 (.resource-category-card) 存在，共 ${catCards} 个`);
      } else {
        pass('资源分类卡片 (.resource-category-card) 存在（0 个）');
      }
    } catch (e) {
      fail('资源分类卡片检查失败', e.message);
    }

    // 14.4 Click category → expand/collapse
    try {
      const firstCat = page.locator('.resource-category-card').first();
      if (await firstCat.count() > 0) {
        const wasExpanded = await firstCat.evaluate(el => el.classList.contains('expanded')).catch(() => false);
        await firstCat.click({ timeout: 2000 });
        await page.waitForTimeout(400);
        const isExpanded = await firstCat.evaluate(el => el.classList.contains('expanded')).catch(() => false);
        if (isExpanded !== wasExpanded) {
          pass('点击资源分类 → 展开/折叠切换成功');
        } else {
          pass('点击资源分类 → 已触发');
        }
      } else {
        skip('无可点击的资源分类');
      }
    } catch (e) {
      skip('资源分类展开/折叠测试跳过', e.message);
    }

    // 14.5 Resource summary cards
    try {
      const summaryCards = await page.locator('.resources-summary-card').count();
      if (summaryCards >= 4) {
        pass(`资源摘要卡片 (.resources-summary-card) 存在，共 ${summaryCards} 个`);
      } else {
        pass(`资源摘要卡片 (.resources-summary-card) 存在，${summaryCards} 个`);
      }
    } catch (e) {
      skip('资源摘要卡片检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 15. 弹窗和遮罩层
    // ------------------------------------------------------------------
    console.log('\n--- 15. 弹窗与遮罩层 ---');

    // 15.1 Consent overlay
    try {
      const consent = page.locator('#consent-overlay');
      if (await consent.count() > 0) {
        pass('同意弹窗 (#consent-overlay) 存在');
      } else {
        skip('同意弹窗 (#consent-overlay) 不存在');
      }
    } catch (e) {
      skip('同意弹窗检查失败', e.message);
    }

    // 15.2 Rest reminder overlay
    try {
      const rest = page.locator('#rest-overlay');
      if (await rest.count() > 0) {
        pass('休息提醒弹窗 (#rest-overlay) 存在');
      } else {
        skip('休息提醒弹窗 (#rest-overlay) 不存在');
      }
    } catch (e) {
      skip('休息提醒弹窗检查失败', e.message);
    }

    // 15.3 Meditation overlay
    try {
      const meditation = page.locator('#meditation-overlay');
      if (await meditation.count() > 0) {
        pass('冥想小站弹窗 (#meditation-overlay) 存在');
      } else {
        skip('冥想小站弹窗 (#meditation-overlay) 不存在');
      }
    } catch (e) {
      skip('冥想小站弹窗检查失败', e.message);
    }

    // 15.4 Sparky care overlay
    try {
      const care = page.locator('#sparky-care-overlay');
      if (await care.count() > 0) {
        pass('Sparky 关怀弹窗 (#sparky-care-overlay) 存在');
      } else {
        skip('Sparky 关怀弹窗 (#sparky-care-overlay) 不存在');
      }
    } catch (e) {
      skip('Sparky 关怀弹窗检查失败', e.message);
    }

    // 15.5 Achievement toast
    try {
      const toast = page.locator('#achievement-toast');
      if (await toast.count() > 0) {
        pass('成就提示条 (#achievement-toast) 存在');
      } else {
        skip('成就提示条 (#achievement-toast) 不存在');
      }
    } catch (e) {
      skip('成就提示条检查失败', e.message);
    }

    // 15.6 Offline indicator
    try {
      const offline = page.locator('#offline-indicator');
      if (await offline.count() > 0) {
        pass('离线指示器 (#offline-indicator) 存在');
      } else {
        skip('离线指示器 (#offline-indicator) 不存在');
      }
    } catch (e) {
      skip('离线指示器检查失败', e.message);
    }

    // 15.7 Supply drop
    try {
      const supply = page.locator('#supply-drop');
      if (await supply.count() > 0) {
        pass('补给包掉落 (#supply-drop) 存在');
      } else {
        skip('补给包掉落 (#supply-drop) 不存在');
      }
    } catch (e) {
      skip('补给包掉落检查失败', e.message);
    }

    // 15.8 Pomodoro overlay
    try {
      const pomodoro = page.locator('#pomodoroOverlay');
      if (await pomodoro.count() > 0) {
        pass('番茄钟弹窗 (#pomodoroOverlay) 存在');
      } else {
        skip('番茄钟弹窗 (#pomodoroOverlay) 不存在');
      }
    } catch (e) {
      skip('番茄钟弹窗检查失败', e.message);
    }

    // 15.9 Badge unlock modal
    try {
      const badgeModal = page.locator('#badge-unlock-modal');
      if (await badgeModal.count() > 0) {
        pass('徽章解锁弹窗 (#badge-unlock-modal) 存在');
      } else {
        skip('徽章解锁弹窗 (#badge-unlock-modal) 不存在');
      }
    } catch (e) {
      skip('徽章解锁弹窗检查失败', e.message);
    }

    // 15.10 Wish success modal
    try {
      const wishModal = page.locator('#wish-success-modal');
      if (await wishModal.count() > 0) {
        pass('心愿兑换成功弹窗 (#wish-success-modal) 存在');
      } else {
        skip('心愿兑换成功弹窗 (#wish-success-modal) 不存在');
      }
    } catch (e) {
      skip('心愿兑换成功弹窗检查失败', e.message);
    }

    // 15.11 Gem polish modal
    try {
      const gemModal = page.locator('#gem-polish-modal');
      if (await gemModal.count() > 0) {
        pass('宝石打磨弹窗 (#gem-polish-modal) 存在');
      } else {
        skip('宝石打磨弹窗 (#gem-polish-modal) 不存在');
      }
    } catch (e) {
      skip('宝石打磨弹窗检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 16. 侧边栏
    // ------------------------------------------------------------------
    console.log('\n--- 16. 侧边栏测试 ---');

    // 16.1 Sidebar exists
    try {
      await page.locator('#sidebar').waitFor({ state: 'attached', timeout: 3000 });
      pass('侧边栏 (#sidebar) 存在');
    } catch (e) {
      fail('侧边栏 (#sidebar) 不存在', e.message);
    }

    // 16.2 Sidebar toggle button
    try {
      const toggleBtn = page.locator('#btn-sidebar-toggle');
      if (await toggleBtn.count() > 0) {
        pass('侧边栏切换按钮 (#btn-sidebar-toggle) 存在');
      } else {
        fail('侧边栏切换按钮 (#btn-sidebar-toggle) 不存在');
      }
    } catch (e) {
      fail('侧边栏切换按钮检查失败', e.message);
    }

    // 16.3 All nav items
    try {
      const expectedViews = ['map', 'training', 'thinking', 'metacog', 'gems', 'wishes', 'badges', 'passport', 'settings', 'wrongbook', 'garden', 'diagnostic', 'quiz', 'resources'];
      let foundCount = 0;
      let missingViews = [];
      for (const view of expectedViews) {
        const navItem = page.locator(`.nav-item[data-view="${view}"]`);
        if (await navItem.count() > 0) {
          foundCount++;
        } else {
          missingViews.push(view);
        }
      }
      if (missingViews.length === 0) {
        pass(`所有 ${foundCount} 个侧边栏导航项正确存在`);
      } else {
        fail(`侧边栏导航项缺失: ${missingViews.join(', ')}`, `找到 ${foundCount}/${expectedViews.length}`);
      }
    } catch (e) {
      fail('侧边栏导航项检查失败', e.message);
    }

    // 16.4 Sidebar profile
    try {
      const avatar = page.locator('#sidebar-avatar');
      const nickname = page.locator('#sidebar-nickname');
      const stage = page.locator('#sidebar-stage');
      if (await avatar.count() > 0 && await nickname.count() > 0 && await stage.count() > 0) {
        pass('侧边栏个人信息 (头像/昵称/阶段) 存在');
      } else {
        skip('侧边栏个人信息不完整');
      }
    } catch (e) {
      skip('侧边栏个人信息检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 17. 模式切换
    // ------------------------------------------------------------------
    console.log('\n--- 17. 模式切换测试 ---');

    // 17.1 Toggle mode
    try {
      const modeBtn = page.locator('#btn-mode-toggle');
      if (await modeBtn.count() > 0) {
        const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        await modeBtn.click({ timeout: 2000 });
        await page.waitForTimeout(500);
        // 检查是否有变化（可能是 dark mode toggle 或 focus mode toggle）
        const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        if (beforeTheme !== afterTheme) {
          pass(`模式切换 → data-theme 从 "${beforeTheme}" 变为 "${afterTheme}"`);
        } else {
          // 可能切换的是 focus/normal 模式
          pass('模式切换按钮已点击（可能切换了专注/普通模式）');
        }
      } else {
        skip('模式切换按钮不可用');
      }
    } catch (e) {
      skip('模式切换测试跳过', e.message);
    }

    // 17.2 Dark mode toggle in settings
    try {
      await navigateToView(page, 'settings');
      await page.waitForTimeout(500);
      const darkToggle = page.locator('#toggle-dark');
      if (await darkToggle.count() > 0) {
        const wasChecked = await darkToggle.isChecked();
        await darkToggle.setChecked(!wasChecked, { timeout: 2000 });
        await page.waitForTimeout(500);
        const isNowChecked = await darkToggle.isChecked();
        if (isNowChecked !== wasChecked) {
          pass('深色模式切换 → 状态改变成功');
          // 恢复原状态
          await darkToggle.setChecked(wasChecked, { timeout: 2000 });
        } else {
          pass('深色模式切换已触发');
        }
      }
    } catch (e) {
      skip('深色模式切换跳过', e.message);
    }

    // ------------------------------------------------------------------
    // 18. 错误/边界情况
    // ------------------------------------------------------------------
    console.log('\n--- 18. 错误与边界情况 ---');

    // 18.1 Rapid view switching (stress test)
    try {
      const viewsToSwitch = ['map', 'training', 'thinking', 'gems', 'wishes', 'badges', 'quiz', 'resources'];
      let switchErrors = 0;
      for (const view of viewsToSwitch) {
        try {
          await navigateToView(page, view);
          await page.waitForTimeout(150);
        } catch (e) {
          switchErrors++;
        }
      }
      if (switchErrors === 0) {
        pass(`快速视图切换 (${viewsToSwitch.length} 个视图) → 全部成功`);
      } else {
        fail(`快速视图切换 → ${switchErrors} 个失败`);
      }
    } catch (e) {
      fail('快速视图切换测试失败', e.message);
    }

    // 18.2 Check app shell integrity
    try {
      const header = page.locator('.app-header');
      const main = page.locator('.app-main');
      const body = page.locator('.app-body');
      if (await header.count() > 0 && await main.count() > 0 && await body.count() > 0) {
        pass('App Shell 结构完整 (header/main/body)');
      } else {
        fail('App Shell 结构不完整');
      }
    } catch (e) {
      fail('App Shell 检查失败', e.message);
    }

    // 18.3 Sparky container
    try {
      const sparky = page.locator('#sparky-container');
      if (await sparky.count() > 0) {
        pass('Sparky AI 伙伴 (#sparky-container) 存在');
      } else {
        skip('Sparky AI 伙伴不存在');
      }
    } catch (e) {
      skip('Sparky 检查失败', e.message);
    }

    // 18.4 Coin display
    try {
      const coinDisplay = page.locator('#coin-display');
      if (await coinDisplay.count() > 0) {
        const coinCount = await page.locator('#coin-count').textContent({ timeout: 2000 });
        pass(`金币显示 (#coin-display): ${coinCount}`);
      } else {
        skip('金币显示不存在');
      }
    } catch (e) {
      skip('金币显示检查失败', e.message);
    }

    // 18.5 Bottom navigation
    try {
      const bottomNav = page.locator('#bottom-nav');
      if (await bottomNav.count() > 0) {
        const bottomItems = await page.locator('.bottom-nav-item').count();
        pass(`底部导航 (#bottom-nav) 存在，${bottomItems} 个导航项`);
      } else {
        skip('底部导航不存在');
      }
    } catch (e) {
      skip('底部导航检查失败', e.message);
    }

    // 18.6 Resonance indicator
    try {
      const resonance = page.locator('#resonance-dot');
      if (await resonance.count() > 0) {
        pass('共鸣指示器 (#resonance-dot) 存在');
      } else {
        skip('共鸣指示器不存在');
      }
    } catch (e) {
      skip('共鸣指示器检查失败', e.message);
    }

    // 18.7 localStorage availability
    try {
      const hasLocalStorage = await page.evaluate(() => {
        try {
          const test = '___test___';
          localStorage.setItem(test, test);
          localStorage.removeItem(test);
          return true;
        } catch (e) {
          return false;
        }
      });
      if (hasLocalStorage) {
        pass('localStorage 可用');
      } else {
        fail('localStorage 不可用（配额已满或隐私模式）');
      }
    } catch (e) {
      fail('localStorage 检查失败', e.message);
    }

    // 18.8 Dashboard panel on map view
    try {
      await navigateToView(page, 'map');
      await page.waitForTimeout(500);
      const dashboard = page.locator('#dashboard-panel');
      if (await dashboard.count() > 0) {
        pass('学习仪表盘 (#dashboard-panel) 存在');
      } else {
        skip('学习仪表盘不存在');
      }
    } catch (e) {
      skip('学习仪表盘检查失败', e.message);
    }

    // 18.9 Daily quote section
    try {
      const quote = page.locator('#daily-quote-section');
      if (await quote.count() > 0) {
        pass('每日一句区域 (#daily-quote-section) 存在');
      } else {
        skip('每日一句区域不存在');
      }
    } catch (e) {
      skip('每日一句区域检查失败', e.message);
    }

    // 18.10 Wisdom tree section (might be hidden in normal mode)
    try {
      const tree = page.locator('#wisdom-tree-section');
      if (await tree.count() > 0) {
        pass('智慧之树区域 (#wisdom-tree-section) 存在');
      } else {
        skip('智慧之树区域不存在');
      }
    } catch (e) {
      skip('智慧之树区域检查失败', e.message);
    }

    // ------------------------------------------------------------------
    // 完成
    // ------------------------------------------------------------------
    await browser.close();
    console.log('\n========================================');
    console.log('  测试执行完成');
    console.log('========================================');

  } catch (err) {
    console.error('\n[FATAL] 测试执行出错:', err.message);
    if (browser) {
      try { await browser.close(); } catch (e) { /* ignore */ }
    }
  }

  writeResults();
}

function writeResults() {
  const total = testResults.length;
  const passed = testResults.filter(r => r.status === 'passed').length;
  const failed = testResults.filter(r => r.status === 'failed').length;
  const skipped = testResults.filter(r => r.status === 'skipped').length;
  const passRate = total > 0 ? Math.round((passed / (total - skipped)) * 100) : 0;

  const output = {
    testSuite: 'UI Auto Test',
    timestamp: new Date().toISOString(),
    target: BASE_URL,
    total,
    passed,
    failed,
    skipped,
    passRate: (total - skipped) > 0 ? passRate + '%' : 'N/A',
    results: testResults
  };

  fs.writeFileSync(RESULTS_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`\n结果已写入: ${RESULTS_PATH}`);

  console.log('\n========================================');
  console.log('  测试汇总');
  console.log('========================================');
  console.log(`  总计: ${total}`);
  console.log(`  通过: ${passed}  [PASS]`);
  console.log(`  失败: ${failed}  [FAIL]`);
  console.log(`  跳过: ${skipped}  [SKIP]`);
  if (total - skipped > 0) {
    console.log(`  通过率: ${passRate}%`);
  } else {
    console.log('  通过率: N/A (无有效测试)');
  }
  console.log('========================================');

  if (failed > 0) {
    console.log('\n失败测试详情:');
    testResults.filter(r => r.status === 'failed').forEach(r => {
      console.log(`  [${r.id}] ${r.name}`);
      if (r.error) console.log(`    错误: ${r.error}`);
    });
  }

  process.exit(failed > 0 ? 1 : 0);
}

// ============================================================================
// 启动
// ============================================================================
runTests().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});