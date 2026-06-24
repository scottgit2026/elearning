/**
 * 冒险岛 · 英语超前进阶学习系统
 * Service Worker - PWA Offline Support
 * Pure vanilla JS, no external dependencies
 */

const CACHE_NAME = 'elite-english-v2';
const RESOURCE_CACHE = 'elite-english-resources-v1';
const RESOURCE_THUMBNAILS = [
  '/assets/badge_unlock.json',
  '/assets/gem_polish.json',
  '/assets/sparky_idle.json',
  '/assets/tree_growth.json',
  '/assets/confetti.json',
  '/assets/lighthouse_beam.json',
  '/assets/supply_drop.json'
];
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/parent.html',
  '/css/style.css',
  '/js/data.js',
  '/js/engine.js',
  '/js/app.js',
  '/js/app-views.js',
  '/js/app-events.js',
  '/js/speech.js',
  '/js/storage.js',
  '/js/store.js',
  '/js/ai.js',
  '/js/achieve.js',
  '/js/diagnostic.js',
  '/js/wrongbook.js',
  '/js/wronggarden.js',
  '/js/enhance.js',
  '/js/resources.js',
  '/js/report.js',
  '/data/curriculum.json',
  '/data/resources.json',
  '/data/shanghai_exam.json',
  '/data/ket_pet_bridge.json',
  '/assets/badge_unlock.json',
  '/assets/gem_polish.json',
  '/assets/sparky_idle.json',
  '/assets/tree_growth.json',
  '/assets/confetti.json',
  '/assets/lighthouse_beam.json',
  '/assets/supply_drop.json',
  '/offline.html'
];

// 语音朗读依赖浏览器原生 Web Speech API，无需预缓存音频文件

// 离线后备页面
const OFFLINE_FALLBACK = '/offline.html';

// 网络请求超时时间（毫秒）
const NETWORK_TIMEOUT = 5000;

// ==================== 工具函数 ====================

/**
 * 判断是否为静态资源请求（CSS / JS / JSON / 字体 / 图片等）
 */
function isStaticAsset(url) {
  const path = new URL(url).pathname;
  return /\.(css|js|json|woff2?|ttf|eot|svg|png|jpg|jpeg|gif|webp|ico)$/i.test(path);
}

/**
 * 判断是否为 HTML 页面请求（navigation 或显式 .html）
 */
function isHtmlRequest(request) {
  if (request.mode === 'navigate') return true;
  const url = new URL(request.url);
  const path = url.pathname;
  return /\.html$/.test(path) || path === '/' || !/\.[a-z]{2,4}$/i.test(path);
}

/**
 * 判断是否为 Lottie JSON 动画资源
 */
function isLottieAsset(url) {
  const path = new URL(url).pathname;
  return /\.json$/.test(path) && /assets\//.test(path);
}

/**
 * 带超时的 fetch
 */
function fetchWithTimeout(request, timeout) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeout);
    fetch(request).then(res => {
      clearTimeout(timer);
      resolve(res);
    }).catch(err => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

/**
 * 将 Response 放入缓存（仅缓存成功的响应）
 */
async function updateCache(request, response) {
  if (!response || response.status !== 200 || response.type !== 'basic') {
    return;
  }
  const cache = await caches.open(CACHE_NAME);
  try {
    await cache.put(request, response.clone());
  } catch (e) {
    // 忽略缓存写入失败（如分块编码等）
  }
}

/**
 * 记录离线学习数据，待联网后同步
 */
async function queueOfflineData(data) {
  try {
    const db = await openSyncDB();
    const tx = db.transaction('syncQueue', 'readwrite');
    const store = tx.objectStore('syncQueue');
    await store.add({
      timestamp: Date.now(),
      data: data
    });
    await tx.complete;
    // 注册后台同步
    if ('sync' in self.registration) {
      await self.registration.sync.register('learning-data-sync');
    }
  } catch (e) {
    console.warn('[SW] 离线数据队列失败:', e);
  }
}

// ==================== IndexedDB 同步队列 ====================

function openSyncDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EliteEnglishSync', 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', {
          keyPath: 'id',
          autoIncrement: true
        });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

async function getAllPendingSyncData() {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('syncQueue', 'readonly');
    const store = tx.objectStore('syncQueue');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function clearSyncData(ids) {
  const db = await openSyncDB();
  const tx = db.transaction('syncQueue', 'readwrite');
  const store = tx.objectStore('syncQueue');
  for (const id of ids) {
    store.delete(id);
  }
  await tx.complete;
}

// ==================== Install 事件 ====================

self.addEventListener('install', (event) => {
  console.log('[SW] 安装中...');
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      console.log('[SW] 预缓存静态资源...');
      // 逐个缓存，避免单个失败导致全部中断
      for (const asset of STATIC_ASSETS) {
        try {
          await cache.add(asset);
          console.log(`[SW] 已缓存: ${asset}`);
        } catch (err) {
          console.warn(`[SW] 缓存失败: ${asset}`, err);
        }
      }
      // 可选：缓存离线后备页面
      try {
        await cache.add(OFFLINE_FALLBACK);
      } catch (e) {
        console.warn('[SW] 离线页面缓存失败，将使用内置回退');
      }

      // ==== NEW: P1-#8 资源缩略图/图标预缓存 ====
      const resCache = await caches.open(RESOURCE_CACHE);
      console.log('[SW] 预缓存资源缩略图...');
      for (const asset of RESOURCE_THUMBNAILS) {
        try {
          await resCache.add(asset);
          console.log(`[SW] 资源缓存: ${asset}`);
        } catch (err) {
          console.warn(`[SW] 资源缓存失败: ${asset}`, err);
        }
      }
      // 预缓存 resources.json 和 curriculum.json（离线题库生成依赖）
      try {
        await resCache.add('/data/resources.json');
        console.log('[SW] 资源数据已缓存: /data/resources.json');
      } catch (err) {
        console.warn('[SW] 资源数据缓存失败: /data/resources.json', err);
      }
      try {
        await resCache.add('/data/curriculum.json');
        console.log('[SW] 课程数据已缓存: /data/curriculum.json');
      } catch (err) {
        console.warn('[SW] 课程数据缓存失败: /data/curriculum.json', err);
      }

      console.log('[SW] 安装完成');
      // 立即激活
      self.skipWaiting();
    })()
  );
});

// ==================== Activate 事件 ====================

self.addEventListener('activate', (event) => {
  console.log('[SW] 激活中...');
  event.waitUntil(
    (async () => {
      // 清理旧版本缓存
      const cacheNames = await caches.keys();
      const deletions = cacheNames
        .filter(name => name !== CACHE_NAME && name !== RESOURCE_CACHE)
        .map(name => {
          console.log(`[SW] 清理旧缓存: ${name}`);
          return caches.delete(name);
        });
      await Promise.all(deletions);

      // P2#8: 预缓存最新版本的题库JSON
      const cache = await caches.open(CACHE_NAME);
      try {
        await cache.add('/data/curriculum.json');
        console.log('[SW] 题库缓存已更新: /data/curriculum.json');
      } catch(e) { /* 忽略 */ }
      try {
        await cache.add('/data/resources.json');
        console.log('[SW] 题库缓存已更新: /data/resources.json');
      } catch(e) { /* 忽略 */ }

      // 接管所有客户端
      await self.clients.claim();
      console.log('[SW] 激活完成，已接管所有页面');
    })()
  );
});

// ==================== Fetch 事件 ====================

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 跳过非 GET 请求
  if (request.method !== 'GET') return;

  // 跳过 chrome-extension 等非 http(s) 请求
  if (!url.protocol.startsWith('http')) return;

  event.respondWith(handleFetch(request));
});

/**
 * 统一请求处理：根据资源类型使用不同策略
 *
 * 策略：
 * - data/*.json：Network First，保证数据新鲜度，离线时回退缓存
 * - HTML 页面：Network First，网络失败时回退到缓存，缓存失败回退到离线页面
 * - 静态资源 / Lottie：Cache First，缓存命中直接返回，未命中走网络并缓存
 * - 离线后备页面：Cache Only
 * - 默认：Network First
 */
async function handleFetch(request) {
  const url = new URL(request.url);

  // --- 离线后备页面：Cache Only ---
  if (url.pathname === OFFLINE_FALLBACK) {
    return cacheOnly(request);
  }

  // --- data/resources.json：StaleWhileRevalidate（资源数据） ---
  if (url.pathname === '/data/resources.json') {
    return staleWhileRevalidate(request);
  }

  // --- data/*.json：Network First（保证数据新鲜度） ---
  if (url.pathname.indexOf('/data/') === 0 && url.pathname.endsWith('.json')) {
    return networkFirst(request);
  }

  // --- HTML 页面：Network First ---
  if (isHtmlRequest(request)) {
    return networkFirst(request);
  }

  // --- 静态资源 & Lottie JSON：Cache First ---
  if (isStaticAsset(url) || isLottieAsset(url)) {
    return cacheFirst(request);
  }

  // --- 默认：Network First ---
  return networkFirst(request);
}

/**
 * Cache First 策略
 * 适用：CSS、JS、JSON、Lottie 动画、字体、图片等不常变资源
 */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    // 后台更新缓存
    updateCache(request, fetch(request).catch(() => {}));
    return cached;
  }
  // 缓存未命中，走网络
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      updateCache(request, response.clone());
    }
    return response;
  } catch (e) {
    // 返回离线回退
    return offlineFallbackResponse(request);
  }
}

/**
 * Network First 策略
 * 适用：HTML 页面，确保用户看到最新内容；离线时用缓存
 */
async function networkFirst(request) {
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT);
    if (response && response.ok) {
      updateCache(request, response.clone());
      return response;
    }
    throw new Error('non-ok response');
  } catch (e) {
    console.warn('[SW] 网络请求失败，尝试缓存:', request.url);
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    // 完全离线，返回离线页面
    return offlineFallbackResponse(request);
  }
}

/**
 * Stale-While-Revalidate 策略
 * 适用：其他请求，立即返回缓存，同时后台更新缓存
 */
async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);

  const fetchPromise = fetch(request).then(res => {
    if (res && res.status === 200) {
      updateCache(request, res.clone());
    }
    return res;
  }).catch(() => cached);

  // 有缓存立即返回，否则等网络
  return cached || fetchPromise;
}

/**
 * Cache Only 策略
 * 适用：离线后备页面
 */
async function cacheOnly(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  // 如果连离线页面都没缓存，返回一个内置的简易离线页面
  return new Response(
    `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>离线 - 冒险岛</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #FFF8E7 0%, #E8F5E9 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 24px;
    }
    .card {
      background: #fff;
      border-radius: 24px;
      padding: 48px 32px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.08);
      max-width: 400px;
      width: 100%;
    }
    .icon { font-size: 64px; margin-bottom: 16px; }
    h1 { color: #4CAF50; font-size: 24px; margin-bottom: 12px; }
    p { color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px; }
    .btn {
      display: inline-block;
      background: #4CAF50;
      color: #fff;
      border: none;
      padding: 12px 32px;
      border-radius: 12px;
      font-size: 16px;
      cursor: pointer;
      text-decoration: none;
    }
    .btn:hover { background: #388E3C; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">🏝️</div>
    <h1>冒险岛暂时离线</h1>
    <p>你当前没有网络连接。<br>请检查网络后重试，或稍后回来继续冒险！</p>
    <button class="btn" onclick="location.reload()">重新连接</button>
  </div>
</body>
</html>`,
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    }
  );
}

// ==========================================================================
// 自动更新机制 & 资源预缓存
// ==========================================================================

// 资源预缓存在主 install 事件中已处理
// 资源数据使用 StaleWhileRevalidate 策略在 fetch 中处理

/**
 * 离线回退：对于非 HTML 请求返回空响应
 */
function offlineFallbackResponse(request) {
  if (isHtmlRequest(request)) {
    return caches.match(OFFLINE_FALLBACK).then(cached => {
      if (cached) return cached;
      // 最终回退
      return cacheOnly({ url: OFFLINE_FALLBACK });
    });
  }
  return new Response('', { status: 503, statusText: 'Offline' });
}

// ==================== Sync 事件（后台同步） ====================

self.addEventListener('sync', (event) => {
  if (event.tag === 'learning-data-sync') {
    console.log('[SW] 后台同步：学习数据');
    event.waitUntil(syncLearningData());
  }
});

/**
 * 同步离线学习数据到服务器
 * 重试机制：失败后保留数据，下次 sync 事件再尝试
 */
async function syncLearningData() {
  const pendingData = await getAllPendingSyncData();
  if (pendingData.length === 0) {
    console.log('[SW] 无待同步数据');
    return;
  }

  console.log(`[SW] 开始同步 ${pendingData.length} 条离线数据...`);

  const failedIds = [];

  for (const item of pendingData) {
    try {
      const response = await fetch('/api/sync/learning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.data),
        // 保持请求凭证
        credentials: 'same-origin'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      console.log(`[SW] 同步成功: id=${item.id}`);
    } catch (err) {
      console.warn(`[SW] 同步失败: id=${item.id}`, err);
      failedIds.push(item.id);
    }
  }

  // 删除已成功同步的数据，保留失败的数据等待下次重试
  const successIds = pendingData
    .filter(item => !failedIds.includes(item.id))
    .map(item => item.id);

  if (successIds.length > 0) {
    await clearSyncData(successIds);
    console.log(`[SW] 已清除 ${successIds.length} 条已同步数据`);
  }

  if (failedIds.length > 0) {
    console.warn(`[SW] ${failedIds.length} 条数据同步失败，将在下次重试`);
    // 如果还有失败的数据，重新注册 sync
    if ('sync' in self.registration) {
      await self.registration.sync.register('learning-data-sync');
    }
  }
}

// ==================== Message 事件 ====================

self.addEventListener('message', (event) => {
  const { type, payload } = event.data || {};

  switch (type) {
    case 'SKIP_WAITING':
      // 主线程通知 SW 跳过等待，立即激活
      self.skipWaiting();
      break;

    case 'CACHE_URLS':
      // 主线程请求缓存指定的 URL 列表
      if (Array.isArray(payload)) {
        event.waitUntil(
          (async () => {
            const cache = await caches.open(CACHE_NAME);
            for (const url of payload) {
              try {
                await cache.add(url);
                console.log(`[SW] 动态缓存: ${url}`);
              } catch (err) {
                console.warn(`[SW] 动态缓存失败: ${url}`, err);
              }
            }
          })()
        );
      }
      break;

    // ==== NEW: P1-#8 缓存资源数据到 RESOURCE_CACHE ====
    case 'CACHE_RESOURCE_DATA':
      event.waitUntil(
        (async () => {
          const cache = await caches.open(RESOURCE_CACHE);
          // 缓存 resources.json
          try {
            await cache.add('/data/resources.json');
            console.log('[SW] 资源数据已刷新缓存');
          } catch (err) {
            console.warn('[SW] 资源数据刷新缓存失败:', err);
          }
          // 缓存额外 URL
          if (payload && Array.isArray(payload)) {
            for (const url of payload) {
              try {
                await cache.add(url);
                console.log(`[SW] 资源缓存: ${url}`);
              } catch (err) {
                // ignore individual failures
              }
            }
          }
        })()
      );
      break;

    case 'CLEAR_CACHE':
      // 主线程请求清除缓存
      event.waitUntil(
        (async () => {
          await caches.delete(CACHE_NAME);
          console.log(`[SW] 缓存 ${CACHE_NAME} 已清除`);
        })()
      );
      break;

    case 'QUEUE_SYNC':
      // 主线程请求将离线数据加入同步队列
      if (payload) {
        event.waitUntil(queueOfflineData(payload));
      }
      break;

    case 'FORCE_SYNC':
      // 主线程请求立即执行同步
      event.waitUntil(syncLearningData());
      break;

    case 'GET_VERSION':
      // 主线程查询 SW 版本
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({
          version: CACHE_NAME,
          assets: STATIC_ASSETS
        });
      }
      break;

    case 'GET_CACHE_STATS':
      // 主线程查询缓存统计信息
      if (event.ports && event.ports[0]) {
        event.waitUntil(
          (async () => {
            try {
              const cache = await caches.open(CACHE_NAME);
              const keys = await cache.keys();
              event.ports[0].postMessage({
                cacheName: CACHE_NAME,
                cachedCount: keys.length,
                urls: keys.map(r => r.url)
              });
            } catch (err) {
              event.ports[0].postMessage({ error: err.message });
            }
          })()
        );
      }
      break;

    // ==== NEW: P1#4 预生成题库消息 ====
    case 'PRELOAD_QUESTION_BANK':
      event.waitUntil(
        self.clients.matchAll().then(function(clients) {
          clients.forEach(function(client) {
            client.postMessage({
              type: 'START_PRELOAD',
              units: event.data && event.data.units ? event.data.units : null
            });
          });
        })
      );
      break;

    // ==== NEW: P2#8 题库版本检测 ====
    case 'CHECK_CONTENT_VERSION':
      event.waitUntil(
        (async function() {
          try {
            var filesToCheck = [
              '/data/curriculum.json',
              '/data/shanghai_exam.json',
              '/data/ket_pet_bridge.json',
              '/data/resources.json'
            ];

            var results = {};
            for (var i = 0; i < filesToCheck.length; i++) {
              var file = filesToCheck[i];
              try {
                var res = await fetch(file, { cache: 'no-cache' });
                if (res.ok) {
                  var data = await res.json();
                  results[file] = {
                    version: data.version || 'unknown',
                    updated: data.updated || 'unknown',
                    status: 'available'
                  };
                }
              } catch(e) {
                results[file] = { status: 'unavailable', error: e.message };
              }
            }

            // 返回结果给客户端
            var client = event.source;
            if (client) {
              client.postMessage({ type: 'CONTENT_VERSION_RESULT', results: results });
            }
          } catch(e) {
            console.warn('[SW] Content version check failed:', e);
          }
        })()
      );
      break;

    default:
      console.log('[SW] 未知消息类型:', type);
  }
});

// ==================== Push 事件（预留） ====================

self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    const options = {
      body: data.body || '',
      icon: data.icon || '/icon-192.png',
      badge: data.badge || '/badge.png',
      data: data.url || '/',
      vibrate: [200, 100, 200],
      actions: data.actions || [],
      requireInteraction: data.requireInteraction || false
    };
    event.waitUntil(
      self.registration.showNotification(data.title || '冒险岛', options)
    );
  } catch (e) {
    // 非 JSON 数据，尝试作为纯文本
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('冒险岛', { body: text })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(clients => {
      for (const client of clients) {
        if (client.url === url && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

console.log('[SW] Service Worker 已加载，版本:', CACHE_NAME);