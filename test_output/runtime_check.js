/**
 * 深度运行时检查脚本
 * 模拟浏览器环境加载所有JS文件，检查错误
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

// 创建模拟浏览器环境
const sandbox = {
  window: {},
  global: {},
  document: {
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    getElementsByClassName: () => [],
    createElement: () => ({ style: {}, classList: { add: () => {} }, appendChild: () => {} }),
    body: { appendChild: () => {} },
    documentElement: { setAttribute: () => {}, getAttribute: () => '' }
  },
  localStorage: {
    _data: {},
    getItem: function(k) { return this._data[k] || null; },
    setItem: function(k, v) { this._data[k] = v; },
    removeItem: function(k) { delete this._data[k]; }
  },
  navigator: { userAgent: 'test', language: 'zh-CN' },
  console: {
    log: (...args) => { /* console.log(...args); */ },
    warn: (...args) => { /* console.warn(...args); */ },
    error: (...args) => { console.error(...args); }
  },
  setTimeout: (fn, t) => { if (typeof fn === 'function') fn(); return 0; },
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  location: { href: 'http://localhost/', reload: () => {} },
  fetch: () => Promise.reject(new Error('fetch not available')),
  self: {},
  caches: { open: () => Promise.resolve({ add: () => Promise.resolve(), match: () => Promise.resolve() }) },
  clients: { claim: () => Promise.resolve() },
  addEventListener: () => {},
  skipWaiting: () => {},
  Date: Date,
  JSON: JSON,
  Math: Math,
  Array: Array,
  Object: Object,
  String: String,
  Number: Number,
  Boolean: Boolean,
  RegExp: RegExp,
  Error: Error,
  Promise: Promise,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  isNaN: isNaN,
  parseInt: parseInt,
  parseFloat: parseFloat
};

// 确保 window 和 global 共享
sandbox.window = sandbox;
sandbox.global = sandbox;
sandbox.self = sandbox;

const context = vm.createContext(sandbox);

// 加载顺序（按照 index.html 中的顺序）
const loadOrder = [
  'js/speech.js',
  'js/storage.js',
  'js/data.js',
  'js/engine.js',
  'js/enhance.js',
  'js/wrongbook.js',
  'js/wronggarden.js',
  'js/diagnostic.js',
  'js/achieve.js',
  'js/ai.js',
  'js/app.js'
];

let errors = [];
let passed = 0;

console.log('=== 运行时加载检查 ===\n');

loadOrder.forEach((file) => {
  try {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf-8');
    vm.runInContext(code, context, { filename: file });
    console.log(`✅ ${file} - 加载成功`);
    passed++;
  } catch (e) {
    console.log(`❌ ${file} - 加载失败: ${e.message.split('\n')[0]}`);
    errors.push({ file, error: e.message });
  }
});

// 检查关键全局变量
console.log('\n=== 全局变量检查 ===\n');

const checks = [
  { name: 'App', type: 'object' },
  { name: 'AppEngine', type: 'object' },
  { name: 'DeepAchievement', type: 'object' },
  { name: 'MultiVersionAI', type: 'object' },
  { name: 'ChildProfileAI', type: 'object' },
  { name: 'RecommendationEngine', type: 'object' },
  { name: 'DiagnosticEngine', type: 'object' },
  { name: 'WrongAnswerTracker', type: 'object' },
  { name: 'WrongGarden', type: 'object' },
  { name: 'SpeechEngine', type: 'object' },
  { name: 'getUserProfile', type: 'function' },
  { name: 'getMaps', type: 'function' },
  { name: 'getLearningHistory', type: 'function' },
  { name: 'loadData', type: 'function' },
  { name: 'saveData', type: 'function' },
  { name: 'getCurrentMap', type: 'function' },
  { name: 'getBalance', type: 'function' },
  { name: 'getSparks', type: 'function' },
  { name: 'getWisdomTree', type: 'function' },
  { name: 'getPassport', type: 'function' },
];

checks.forEach((check) => {
  const val = sandbox[check.name];
  const actualType = typeof val;
  if (actualType === check.type) {
    console.log(`✅ ${check.name} (${check.type})`);
    passed++;
  } else if (actualType === 'undefined') {
    console.log(`⚠️ ${check.name} - 未定义 (期望 ${check.type})`);
  } else {
    console.log(`⚠️ ${check.name} - 类型不匹配: ${actualType} (期望 ${check.type})`);
  }
});

console.log(`\n📊 总计: ${passed} 通过, ${errors.length} 失败`);
if (errors.length === 0) {
  console.log('✅ 运行时检查通过！');
} else {
  console.log('❌ 存在错误，请检查！');
  errors.forEach(e => console.log(`   - ${e.file}: ${e.error.split('\n')[0]}`));
}