// Check if the original checkConsent had 6 opens and 6 closes by testing with a dummy
var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');

// Replace the current checkConsent with the original to test
var originalConsent = `      checkConsent: function () {
        var consentGiven = localStorage.getItem('elite_english_consent_given');
        var overlay = $('consent-overlay');
        var checkbox = $('consent-understood');
        var startBtn = $('btn-consent-start');

        if (consentGiven === 'true') {
          if (overlay) hide(overlay);
          return;
        }

        if (overlay) show(overlay);

        var appShell = $('app-shell');
        if (appShell) hide(appShell);

        if (checkbox && startBtn) {
          checkbox.addEventListener('change', function () {
            startBtn.disabled = !checkbox.checked;
          });
        }

        if (startBtn) {
          startBtn.addEventListener('click', function () {
            if (!checkbox.checked) return;
            localStorage.setItem('elite_english_consent_given', 'true');
            hide(overlay);
            if (appShell) show(appShell);
            App.sparkyBubble('欢迎来到冒险岛！我是 Sparky，接下来的学习旅程我会一直陪着你~', 5000);
            App.showAchievementToast('🎉 冒险之旅正式开始！');
          });
        }
      },`;

var currentConsent = `      checkConsent: function () {
        // 直接隐藏弹窗，跳过知情同意
        var overlay = $('consent-overlay');
        if (overlay) hide(overlay);
        // 确保标记为已同意
        localStorage.setItem('elite_english_consent_given', 'true');
      },`;

// Test with original consent
var testContent1 = content.replace(currentConsent, originalConsent);
try {
  new Function(testContent1);
  console.log('Original consent: VALID');
} catch (e) {
  console.log('Original consent: INVALID - ' + e.message);
}

// Test current content
try {
  new Function(content);
  console.log('Current content: VALID');
} catch (e) {
  console.log('Current content: INVALID - ' + e.message);
}

// Count braces in both versions
function countBraces(s) {
  var open = 0, close = 0, inStr = false, strChar = '', inSC = false, inBC = false;
  for (var i = 0; i < s.length; i++) {
    var c = s[i], nc = i+1 < s.length ? s[i+1] : '';
    if (inBC) { if (c === '*' && nc === '/') { inBC = false; i++; } continue; }
    if (inSC) continue;
    if (c === '/' && nc === '/') { inSC = true; i++; continue; }
    if (c === '/' && nc === '*') { inBC = true; i++; continue; }
    if (inStr) { if (c === '\\') { i++; continue; } if (c === strChar) inStr = false; continue; }
    if (c === '"' || c === "'" || c === '`') { inStr = true; strChar = c; continue; }
    if (c === '{') open++;
    if (c === '}') close++;
  }
  return { open: open, close: close };
}

var origCount = countBraces(originalConsent);
var currCount = countBraces(currentConsent);
console.log('\nOriginal consent braces: {=' + origCount.open + ' }=' + origCount.close);
console.log('Current consent braces:  {=' + currCount.open + ' }=' + currCount.close);
console.log('Diff: {=' + (origCount.open - currCount.open) + ' }=' + (origCount.close - currCount.close));

var fileCount = countBraces(content);
console.log('\nFull file: {=' + fileCount.open + ' }=' + fileCount.close + ' diff=' + (fileCount.open - fileCount.close));