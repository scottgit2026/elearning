const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  const issues = [];
  page.on('response', resp => {
    if (resp.status() !== 200 && resp.status() !== 304) {
      issues.push(`RESP ${resp.status()}: ${resp.url()}`);
    }
  });
  page.on('requestfailed', req => {
    issues.push(`FAIL: ${req.url()} - ${req.failure() ? req.failure().errorText : 'unknown'}`);
  });
  await page.goto('http://localhost:54814/', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(2000);
  if (issues.length === 0) console.log('All requests OK');
  else issues.forEach(e => console.log(e));
  await browser.close();
})();