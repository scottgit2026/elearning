const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('http://localhost:54814', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(2000);

  // Check App state
  const state = await page.evaluate(() => {
    const result = {};
    result.AppExists = typeof App !== 'undefined';
    if (!result.AppExists) return result;
    
    result.setupEventListeners = typeof App.setupEventListeners;
    result.init = typeof App.init;
    result.switchView = typeof App.switchView;
    result.renderMapGrid = typeof App.renderMapGrid;
    result.renderResources = typeof App.renderResources;
    result.renderCurrentView = typeof App.renderCurrentView;
    result.currentView = App.currentView;
    result.D = typeof App.D;
    result.$ = typeof App.$;
    
    // Check nav items
    const navItems = document.querySelectorAll('.nav-item');
    result.navItemCount = navItems.length;
    
    // Check first nav item visibility
    if (navItems.length > 0) {
      const first = navItems[0];
      const rect = first.getBoundingClientRect();
      result.firstNavVisible = rect.width > 0 && rect.height > 0;
      result.firstNavRect = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
      const style = window.getComputedStyle(first);
      result.firstNavDisplay = style.display;
      result.firstNavVisibility = style.visibility;
      result.firstNavPointerEvents = style.pointerEvents;
    }
    
    // Check if sidebar is visible
    const sidebar = document.querySelector('.app-sidebar');
    if (sidebar) {
      const sRect = sidebar.getBoundingClientRect();
      result.sidebarRect = { x: sRect.x, y: sRect.y, w: sRect.width, h: sRect.height };
    }
    
    // Check for any covering elements
    const bodyCenter = document.elementFromPoint(100, 100);
    if (bodyCenter) {
      result.elementAtClickPoint = bodyCenter.tagName + '.' + bodyCenter.className;
    }
    
    return result;
  });
  
  console.log('=== App State ===');
  console.log(JSON.stringify(state, null, 2));
  console.log('=== Console Errors ===');
  console.log(errors.join('\n'));
  
  // Try clicking a nav item
  try {
    await page.click('.nav-item[data-view="map"]', { timeout: 5000 });
    console.log('Click SUCCESS');
  } catch (e) {
    console.log('Click FAILED:', e.message);
  }
  
  await page.screenshot({ path: 'debug_split.png', fullPage: true });
  console.log('Screenshot saved to debug_split.png');
  
  await browser.close();
})();