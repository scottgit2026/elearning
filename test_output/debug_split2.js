const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage();
  await page.goto('http://localhost:54814', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(2000);

  // Check what's at the click position of the first nav item
  const info = await page.evaluate(() => {
    const navItem = document.querySelector('.nav-item[data-view="map"]');
    if (!navItem) return { error: 'no nav item' };
    const rect = navItem.getBoundingClientRect();
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    
    // Check what's at this position
    const el = document.elementFromPoint(cx, cy);
    const result = {
      navPos: { x: cx, y: cy },
      interceptEl: el ? { tag: el.tagName, id: el.id, class: el.className, style: el.getAttribute('style') } : null
    };
    
    // Walk up the tree
    if (el) {
      let parent = el;
      const chain = [];
      while (parent && parent !== document.body) {
        chain.push({ tag: parent.tagName, id: parent.id, class: parent.className });
        parent = parent.parentElement;
      }
      result.chain = chain;
    }
    
    // Check all overlays and modals
    const overlays = [];
    document.querySelectorAll('[class*="overlay"], [class*="modal"], [class*="Overlay"], [class*="Modal"]').forEach(o => {
      const r = o.getBoundingClientRect();
      overlays.push({ id: o.id, class: o.className, display: window.getComputedStyle(o).display, rect: { x: r.x, y: r.y, w: r.width, h: r.height } });
    });
    result.overlays = overlays;
    
    // Check all fixed/absolute positioned elements
    const positioned = [];
    document.querySelectorAll('*').forEach(el => {
      const style = window.getComputedStyle(el);
      if ((style.position === 'fixed' || style.position === 'absolute') && style.display !== 'none') {
        const r = el.getBoundingClientRect();
        if (r.width > 200 && r.height > 200) {
          positioned.push({ tag: el.tagName, id: el.id, class: el.className, pos: style.position, zIndex: style.zIndex, rect: { x: r.x, y: r.y, w: r.width, h: r.height } });
        }
      }
    });
    result.positioned = positioned.slice(0, 10);
    
    return result;
  });
  
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();