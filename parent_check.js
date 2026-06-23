/**
 * 验证 parent.html 中的 JavaScript 语法
 */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'parent.html'), 'utf-8');

// 提取所有 <script> 标签中的内容
const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
let match;
let allScripts = '';
let scriptCount = 0;

while ((match = scriptRegex.exec(html)) !== null) {
  const content = match[1].trim();
  if (content) {
    scriptCount++;
    allScripts += content + '\n';
  }
}

console.log(`找到 ${scriptCount} 个内联脚本\n`);

// 检查关键函数
const checks = [
  'switchMode',
  'switchTab',
  'toggleVoice',
  'updateParentRadar',
  'evaluateDynamicAlerts',
  'showToast',
  'addWish',
  'deleteWish',
];

checks.forEach((fn) => {
  const regex = new RegExp(`function\\s+${fn}\\s*\\(`, 'i');
  if (regex.test(allScripts)) {
    console.log(`✅ 函数 ${fn}() 已定义`);
  } else {
    console.log(`❌ 函数 ${fn}() 未定义`);
  }
});

// 检查DOM元素引用
const ids = [
  'dynamicAlerts',
  'parentRadarSvg',
  'parentRadarData',
  'tab-alert',
  'tab-report',
  'tab-profile',
  'vpProgress',
  'vpPlayBtn',
];

ids.forEach((id) => {
  const regex = new RegExp(`getElementById\\(['"]${id}['"]\\)`);
  if (regex.test(allScripts) || html.includes(`id="${id}"`)) {
    console.log(`✅ DOM元素 #${id} 存在`);
  } else {
    console.log(`⚠️ DOM元素 #${id} 可能缺失`);
  }
});

// 检查括号匹配
let open = 0;
for (let i = 0; i < allScripts.length; i++) {
  if (allScripts[i] === '{') open++;
  if (allScripts[i] === '}') open--;
}
if (open === 0) {
  console.log('\n✅ 括号匹配正确');
} else {
  console.log(`\n❌ 括号不匹配 (差值: ${open})`);
}

console.log('\n✅ parent.html 验证完成');