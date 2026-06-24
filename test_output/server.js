/**
 * 简单测试服务器 + 页面加载验证
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8765;
const ROOT = path.join(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  let filePath = path.join(ROOT, req.url === '/' ? '/index.html' : req.url.split('?')[0]);
  const ext = path.extname(filePath);
  
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
  console.log('');
  
  // 自动测试：检查所有关键文件能否被访问
  const files = [
    '/index.html',
    '/parent.html',
    '/css/style.css',
    '/js/app.js',
    '/js/data.js',
    '/js/engine.js',
    '/js/speech.js',
    '/js/storage.js',
    '/js/ai.js',
    '/js/achieve.js',
    '/js/diagnostic.js',
    '/js/wrongbook.js',
    '/js/wronggarden.js',
    '/js/enhance.js',
    '/manifest.json',
    '/sw.js'
  ];

  let passed = 0;
  let failed = 0;

  files.forEach((file, i) => {
    setTimeout(() => {
      http.get(`http://localhost:${PORT}${file}`, (res) => {
        const status = res.statusCode === 200 ? '✅' : '❌';
        if (res.statusCode === 200) passed++; else failed++;
        console.log(`${status} ${file} (${res.statusCode})`);
        
        if (i === files.length - 1) {
          setTimeout(() => {
            console.log(`\n📊 结果: ${passed} 通过, ${failed} 失败`);
            if (failed === 0) {
              console.log('✅ 所有文件可访问，系统可部署！');
            } else {
              console.log('❌ 有文件无法访问，请检查！');
            }
            process.exit(failed > 0 ? 1 : 0);
          }, 500);
        }
      }).on('error', (e) => {
        console.log(`❌ ${file} (错误: ${e.message})`);
        failed++;
      });
    }, i * 100);
  });
});