/**
 * 构建脚本 — 语法检查 / 压缩 / 开发模式
 * 用法: node scripts/build.js [check|css|js|all|dev]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JS_FILES = [
  'js/storage.js', 'js/data.js', 'js/engine.js',
  'js/speech.js', 'js/enhance.js', 'js/app.js'
];
const CSS_FILES = ['css/style.css'];

function checkSyntax() {
  console.log('\n=== 语法检查 ===');
  let allOk = true;
  const files = [...JS_FILES, ...CSS_FILES];
  files.forEach(f => {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) {
      console.log(`  MISSING: ${f}`);
      allOk = false;
      return;
    }
    try {
      const content = fs.readFileSync(fp, 'utf8');
      if (f.endsWith('.js')) {
        try { new Function(content); } catch (e) {
          console.log(`  FAIL: ${f} — ${e.message}`);
          allOk = false;
          return;
        }
      }
      console.log(`  OK: ${f} (${Math.round(content.length/1024)}KB)`);
    } catch (e) {
      console.log(`  ERROR: ${f} — ${e.message}`);
      allOk = false;
    }
  });
  return allOk;
}

function concatJS() {
  return JS_FILES.map(f => {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) return '';
    return fs.readFileSync(fp, 'utf8');
  }).join('\n;');
}

function concatCSS() {
  return CSS_FILES.map(f => {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) return '';
    return fs.readFileSync(fp, 'utf8');
  }).join('\n');
}

function buildJS() {
  console.log('\n=== 构建 JS ===');
  const distDir = path.join(ROOT, 'dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
  const combined = concatJS();
  const srcSize = combined.length;
  let minified;
  try {
    const UglifyJS = require('uglify-js');
    const result = UglifyJS.minify(combined, {
      compress: { drop_console: true, passes: 2 },
      mangle: { reserved: ['App', 'AppEngine', 'DB', 'window', 'document'] },
      output: { comments: false }
    });
    if (result.error) throw result.error;
    minified = result.code;
  } catch (e) {
    console.log('  uglify-js 不可用，使用内置压缩');
    minified = combined
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*\n/g, '\n')
      .replace(/\n\s*\n/g, '\n')
      .replace(/;\s*;/g, ';');
  }
  const dstSize = minified.length;
  fs.writeFileSync(path.join(distDir, 'app.min.js'), minified);
  console.log(`  app.min.js: ${Math.round(srcSize/1024)}KB → ${Math.round(dstSize/1024)}KB (${Math.round((1-dstSize/srcSize)*100)}% 缩减)`);
}

function buildCSS() {
  console.log('\n=== 构建 CSS ===');
  const distDir = path.join(ROOT, 'dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
  const combined = concatCSS();
  const srcSize = combined.length;
  let minified;
  try {
    const CleanCSS = require('clean-css');
    const result = new CleanCSS({ level: 2 }).minify(combined);
    if (result.errors.length) throw result.errors[0];
    minified = result.styles;
  } catch (e) {
    console.log('  clean-css 不可用，使用内置压缩');
    minified = combined
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\n\s*\n/g, '\n')
      .replace(/;\s*/g, ';')
      .replace(/:\s+/g, ':')
      .replace(/\s*\{\s*/g, '{')
      .replace(/\s*\}\s*/g, '}')
      .replace(/\s+/g, ' ');
  }
  const dstSize = minified.length;
  fs.writeFileSync(path.join(distDir, 'style.min.css'), minified);
  console.log(`  style.min.css: ${Math.round(srcSize/1024)}KB → ${Math.round(dstSize/1024)}KB (${Math.round((1-dstSize/srcSize)*100)}% 缩减)`);
}

function buildAll() {
  checkSyntax();
  buildJS();
  buildCSS();
  console.log('\n构建完成！输出目录: dist/');
}

// 入口
const cmd = process.argv[2] || 'all';
switch (cmd) {
  case 'check': checkSyntax(); break;
  case 'css': buildCSS(); break;
  case 'js': buildJS(); break;
  case 'all': buildAll(); break;
  case 'dev':
    console.log('开发模式: 直接使用原始文件，无需构建');
    checkSyntax();
    break;
  default:
    console.log('用法: node scripts/build.js [check|css|js|all|dev]');
}