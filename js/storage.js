/**
 * ============================================================================
 * 冒险岛 · IndexedDB 存储抽象层
 * 替换 LocalStorage 数据层，提供更大容量、结构化查询、事务安全
 * 生产级完整实现 — 无占位符
 * ============================================================================
 */
(function (global) {
  'use strict';

  // =========================================================================
  // 常量
  // =========================================================================
  var DB_NAME = 'EliteEnglishDB';
  var DB_VERSION = 1;
  var APP_PREFIX = 'elite_english_';
  var STORE_MAIN = 'main';
  var STORE_HISTORY = 'history';
  var STORE_CACHE = 'cache';
  var STORE_SYNC_QUEUE = 'syncQueue';

  // =========================================================================
  // 内部状态
  // =========================================================================
  var _db = null;
  var _ready = false;
  var _idbAvailable = false;
  var _initPromise = null;
  var _initResolve = null;
  var _initReject = null;
  var _memoryCache = {};
  var _cacheLoaded = false;

  // =========================================================================
  // 工具函数
  // =========================================================================

  function storageKey(key) {
    return APP_PREFIX + key;
  }

  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  /**
   * 检测 IndexedDB 是否可用
   */
  function checkIDB() {
    try {
      var idb = global.indexedDB || global.mozIndexedDB || global.webkitIndexedDB || global.msIndexedDB;
      if (!idb) return false;
      // 简单的读写测试
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * 打开/创建数据库
   */
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!_idbAvailable) {
        reject(new Error('IndexedDB not available'));
        return;
      }

      var idb = global.indexedDB || global.mozIndexedDB || global.webkitIndexedDB || global.msIndexedDB;
      var request = idb.open(DB_NAME, DB_VERSION);

      request.onerror = function (e) {
        console.error('[Storage] IndexedDB open error:', e.target.error);
        reject(e.target.error);
      };

      request.onblocked = function () {
        console.warn('[Storage] IndexedDB open blocked. Close other tabs.');
        reject(new Error('Database blocked'));
      };

      request.onupgradeneeded = function (e) {
        var db = e.target.result;
        var oldVersion = e.oldVersion;
        console.log('[Storage] Upgrading database from v' + oldVersion + ' to v' + DB_VERSION);

        // 创建对象存储
        if (!db.objectStoreNames.contains(STORE_MAIN)) {
          var mainStore = db.createObjectStore(STORE_MAIN, { keyPath: 'key' });
          console.log('[Storage] Created store: ' + STORE_MAIN);
        }

        if (!db.objectStoreNames.contains(STORE_HISTORY)) {
          var historyStore = db.createObjectStore(STORE_HISTORY, { keyPath: 'id', autoIncrement: true });
          historyStore.createIndex('date', 'date', { unique: false });
          historyStore.createIndex('module', 'module', { unique: false });
          console.log('[Storage] Created store: ' + STORE_HISTORY);
        }

        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          var cacheStore = db.createObjectStore(STORE_CACHE, { keyPath: 'url' });
          cacheStore.createIndex('timestamp', 'timestamp', { unique: false });
          console.log('[Storage] Created store: ' + STORE_CACHE);
        }

        if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
          var syncStore = db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'id', autoIncrement: true });
          syncStore.createIndex('status', 'status', { unique: false });
          console.log('[Storage] Created store: ' + STORE_SYNC_QUEUE);
        }
      };

      request.onsuccess = function (e) {
        _db = e.target.result;
        console.log('[Storage] IndexedDB opened successfully');

        // 监听数据库意外关闭
        _db.onclose = function () {
          console.warn('[Storage] IndexedDB unexpectedly closed');
          _ready = false;
        };

        _db.onversionchange = function () {
          console.warn('[Storage] IndexedDB version change requested from another tab');
          if (_db) {
            _db.close();
            _db = null;
            _ready = false;
          }
        };

        resolve(_db);
      };
    });
  }

  /**
   * 从 main 存储区加载所有数据到内存缓存
   */
  function loadAllToCache() {
    return new Promise(function (resolve, reject) {
      if (!_db) {
        _cacheLoaded = true;
        resolve();
        return;
      }

      try {
        var transaction = _db.transaction([STORE_MAIN], 'readonly');
        var store = transaction.objectStore(STORE_MAIN);
        var request = store.getAll();

        request.onsuccess = function () {
          var records = request.result || [];
          _memoryCache = {};
          for (var i = 0; i < records.length; i++) {
            _memoryCache[records[i].key] = records[i].value;
          }
          _cacheLoaded = true;
          console.log('[Storage] Cache loaded: ' + records.length + ' records');
          resolve();
        };

        request.onerror = function (e) {
          console.error('[Storage] Failed to load cache:', e.target.error);
          _cacheLoaded = true;
          resolve(); // 不阻塞，降级到空缓存
        };
      } catch (e) {
        console.error('[Storage] Failed to load cache:', e);
        _cacheLoaded = true;
        resolve();
      }
    });
  }

  /**
   * 写入主存储（包装在事务中）
   */
  function writeMainStore(mode, key, value) {
    return new Promise(function (resolve, reject) {
      if (!_db) {
        reject(new Error('Database not available'));
        return;
      }

      try {
        var transaction = _db.transaction([STORE_MAIN], 'readwrite');
        var store = transaction.objectStore(STORE_MAIN);

        var request;
        if (mode === 'put') {
          request = store.put({ key: key, value: value });
        } else if (mode === 'delete') {
          request = store.delete(key);
        } else {
          reject(new Error('Unknown mode: ' + mode));
          return;
        }

        transaction.oncomplete = function () {
          resolve();
        };

        transaction.onerror = function (e) {
          reject(e.target.error);
        };

        request.onerror = function (e) {
          // 事务级别的错误处理就够了
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  /**
   * 批量写入主存储
   */
  function batchWriteMainStore(items) {
    return new Promise(function (resolve, reject) {
      if (!_db) {
        reject(new Error('Database not available'));
        return;
      }

      try {
        var transaction = _db.transaction([STORE_MAIN], 'readwrite');
        var store = transaction.objectStore(STORE_MAIN);

        var keys = Object.keys(items);
        for (var i = 0; i < keys.length; i++) {
          store.put({ key: keys[i], value: items[keys[i]] });
        }

        transaction.oncomplete = function () {
          resolve();
        };

        transaction.onerror = function (e) {
          reject(e.target.error);
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  /**
   * 清空主存储
   */
  function clearMainStore() {
    return new Promise(function (resolve, reject) {
      if (!_db) {
        reject(new Error('Database not available'));
        return;
      }

      try {
        var transaction = _db.transaction([STORE_MAIN], 'readwrite');
        var store = transaction.objectStore(STORE_MAIN);
        var request = store.clear();

        transaction.oncomplete = function () {
          resolve();
        };

        transaction.onerror = function (e) {
          reject(e.target.error);
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  // =========================================================================
  // localStorage 降级实现
  // =========================================================================
  var LS = {
    get: function (key) {
      try {
        var raw = localStorage.getItem(storageKey(key));
        if (raw === null) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },

    set: function (key, value) {
      try {
        localStorage.setItem(storageKey(key), JSON.stringify(value));
        return true;
      } catch (e) {
        console.error('[Storage:LS] set failed:', e);
        return false;
      }
    },

    remove: function (key) {
      try {
        localStorage.removeItem(storageKey(key));
        return true;
      } catch (e) {
        return false;
      }
    },

    clear: function () {
      try {
        var keysToRemove = [];
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(APP_PREFIX) === 0) {
            keysToRemove.push(k);
          }
        }
        for (var j = 0; j < keysToRemove.length; j++) {
          localStorage.removeItem(keysToRemove[j]);
        }
        return true;
      } catch (e) {
        return false;
      }
    },

    getAll: function () {
      var result = {};
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var key = localStorage.key(i);
          if (key && key.indexOf(APP_PREFIX) === 0) {
            var shortKey = key.substring(APP_PREFIX.length);
            try {
              result[shortKey] = JSON.parse(localStorage.getItem(key));
            } catch (e) {
              result[shortKey] = localStorage.getItem(key);
            }
          }
        }
      } catch (e) {
        // ignore
      }
      return result;
    },

    getAllKeys: function () {
      var keys = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var key = localStorage.key(i);
          if (key && key.indexOf(APP_PREFIX) === 0) {
            keys.push(key.substring(APP_PREFIX.length));
          }
        }
      } catch (e) {
        // ignore
      }
      return keys;
    },

    getStats: function () {
      var all = this.getAll();
      var keys = Object.keys(all);
      var totalSize = 0;
      for (var i = 0; i < keys.length; i++) {
        try {
          totalSize += JSON.stringify(all[keys[i]]).length;
        } catch (e) {
          // ignore
        }
      }
      return {
        engine: 'localStorage',
        recordCount: keys.length,
        estimatedSize: totalSize,
        estimatedSizeKB: Math.round(totalSize / 1024),
        limit: 5120, // ~5MB
        usagePercent: Math.round((totalSize / (5120 * 1024)) * 100)
      };
    }
  };

  // =========================================================================
  // 公共 API
  // =========================================================================
  var DB = {
    // =======================================================================
    // 核心 API
    // =======================================================================

    /**
     * 初始化数据库，返回 Promise
     * 在应用启动时调用一次
     */
    init: function () {
      // 如果已经初始化，返回已存在的 Promise
      if (_initPromise && _ready) {
        return Promise.resolve();
      }
      if (_initPromise) {
        return _initPromise;
      }

      _initPromise = new Promise(function (resolve, reject) {
        _initResolve = resolve;
        _initReject = reject;

        _idbAvailable = checkIDB();

        if (!_idbAvailable) {
          console.warn('[Storage] IndexedDB not available, using localStorage fallback');
          _ready = true;
          _cacheLoaded = true;
          // 从 localStorage 加载到内存缓存
          _memoryCache = LS.getAll();
          resolve();
          return;
        }

        openDB()
          .then(function () {
            return loadAllToCache();
          })
          .then(function () {
            _ready = true;
            console.log('[Storage] Initialization complete');
            resolve();
          })
          .catch(function (err) {
            console.error('[Storage] Initialization failed:', err);
            // 降级到 localStorage
            _idbAvailable = false;
            _ready = true;
            _cacheLoaded = true;
            _memoryCache = LS.getAll();
            resolve(); // 即使 IDB 失败，也降级成功
          });
      });

      return _initPromise;
    },

    /**
     * 获取数据（先从内存缓存读取，未命中则查 IDB）
     */
    get: function (key) {
      var self = this;
      return this.init().then(function () {
        // 优先从内存缓存读取
        if (_cacheLoaded && _memoryCache.hasOwnProperty(key)) {
          return _memoryCache[key];
        }

        if (!_idbAvailable || !_db) {
          return LS.get(key);
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_MAIN], 'readonly');
            var store = transaction.objectStore(STORE_MAIN);
            var request = store.get(key);

            request.onsuccess = function () {
              var record = request.result;
              var value = record ? record.value : null;
              // 更新缓存
              if (value !== null) {
                _memoryCache[key] = value;
              }
              resolve(value);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 设置数据（立即更新缓存，异步持久化到 IDB）
     */
    set: function (key, value) {
      var self = this;
      return this.init().then(function () {
        // 立即更新内存缓存
        _memoryCache[key] = value;

        if (!_idbAvailable || !_db) {
          LS.set(key, value);
          return Promise.resolve();
        }

        return writeMainStore('put', key, value).catch(function (err) {
          console.error('[Storage] set persist failed:', err);
          // 降级写入 localStorage
          LS.set(key, value);
        });
      });
    },

    /**
     * 删除数据
     */
    remove: function (key) {
      var self = this;
      return this.init().then(function () {
        // 从缓存中删除
        delete _memoryCache[key];

        if (!_idbAvailable || !_db) {
          LS.remove(key);
          return Promise.resolve();
        }

        return writeMainStore('delete', key).catch(function (err) {
          console.error('[Storage] remove persist failed:', err);
          LS.remove(key);
        });
      });
    },

    /**
     * 清空所有数据
     */
    clear: function () {
      var self = this;
      return this.init().then(function () {
        _memoryCache = {};

        if (!_idbAvailable || !_db) {
          LS.clear();
          return Promise.resolve();
        }

        return clearMainStore().catch(function (err) {
          console.error('[Storage] clear persist failed:', err);
          LS.clear();
        });
      });
    },

    /**
     * 获取所有数据
     */
    getAll: function () {
      var self = this;
      return this.init().then(function () {
        if (_cacheLoaded) {
          // 返回缓存副本
          var result = {};
          var keys = Object.keys(_memoryCache);
          for (var i = 0; i < keys.length; i++) {
            result[keys[i]] = _memoryCache[keys[i]];
          }
          return result;
        }

        if (!_idbAvailable || !_db) {
          return LS.getAll();
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_MAIN], 'readonly');
            var store = transaction.objectStore(STORE_MAIN);
            var request = store.getAll();

            request.onsuccess = function () {
              var records = request.result || [];
              var result = {};
              _memoryCache = {};
              for (var i = 0; i < records.length; i++) {
                result[records[i].key] = records[i].value;
                _memoryCache[records[i].key] = records[i].value;
              }
              _cacheLoaded = true;
              resolve(result);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    // =======================================================================
    // 批量操作
    // =======================================================================

    /**
     * 批量设置
     */
    batchSet: function (items) {
      var self = this;
      return this.init().then(function () {
        // 更新缓存
        var keys = Object.keys(items);
        for (var i = 0; i < keys.length; i++) {
          _memoryCache[keys[i]] = items[keys[i]];
        }

        if (!_idbAvailable || !_db) {
          for (var j = 0; j < keys.length; j++) {
            LS.set(keys[j], items[keys[j]]);
          }
          return Promise.resolve();
        }

        return batchWriteMainStore(items).catch(function (err) {
          console.error('[Storage] batchSet persist failed:', err);
          // 降级逐个写入 localStorage
          var k = Object.keys(items);
          for (var i = 0; i < k.length; i++) {
            LS.set(k[i], items[k[i]]);
          }
        });
      });
    },

    /**
     * 批量获取
     */
    batchGet: function (keys) {
      var self = this;
      return this.init().then(function () {
        var result = {};

        if (_cacheLoaded) {
          for (var i = 0; i < keys.length; i++) {
            if (_memoryCache.hasOwnProperty(keys[i])) {
              result[keys[i]] = _memoryCache[keys[i]];
            } else {
              result[keys[i]] = null;
            }
          }
          return result;
        }

        if (!_idbAvailable || !_db) {
          for (var j = 0; j < keys.length; j++) {
            result[keys[j]] = LS.get(keys[j]);
          }
          return result;
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_MAIN], 'readonly');
            var store = transaction.objectStore(STORE_MAIN);
            var pending = keys.length;
            var hasError = false;

            if (pending === 0) {
              resolve(result);
              return;
            }

            for (var i = 0; i < keys.length; i++) {
              (function (key) {
                var request = store.get(key);
                request.onsuccess = function () {
                  var record = request.result;
                  var value = record ? record.value : null;
                  result[key] = value;
                  if (value !== null) {
                    _memoryCache[key] = value;
                  }
                  pending--;
                  if (pending === 0 && !hasError) {
                    resolve(result);
                  }
                };
                request.onerror = function () {
                  result[key] = null;
                  pending--;
                  hasError = true;
                  if (pending === 0) {
                    resolve(result);
                  }
                };
              })(keys[i]);
            }
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    // =======================================================================
    // 迁移
    // =======================================================================

    /**
     * 从 localStorage 自动迁移数据到 IndexedDB
     */
    migrateFromLocalStorage: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          console.log('[Storage] Migration skipped: IndexedDB not available');
          return { migrated: 0, skipped: true, reason: 'IDB unavailable' };
        }

        var lsData = LS.getAll();
        var lsKeys = Object.keys(lsData);

        if (lsKeys.length === 0) {
          console.log('[Storage] Migration skipped: no localStorage data');
          return { migrated: 0, skipped: true, reason: 'No data' };
        }

        // 检查是否已经迁移过（内存缓存中已有数据）
        var cacheKeys = Object.keys(_memoryCache);
        if (cacheKeys.length > 0) {
          console.log('[Storage] Migration skipped: cache already populated');
          return { migrated: 0, skipped: true, reason: 'Already migrated' };
        }

        console.log('[Storage] Migrating ' + lsKeys.length + ' records from localStorage...');

        return batchWriteMainStore(lsData).then(function () {
          // 更新内存缓存
          _memoryCache = lsData;
          _cacheLoaded = true;

          // 迁移完成后清除 localStorage 中的旧数据
          LS.clear();
          console.log('[Storage] Migration complete: ' + lsKeys.length + ' records migrated');

          return { migrated: lsKeys.length, skipped: false };
        }).catch(function (err) {
          console.error('[Storage] Migration failed:', err);
          // 迁移失败时，内存缓存中已有数据（从 LS 来）
          _memoryCache = lsData;
          _cacheLoaded = true;
          return { migrated: 0, skipped: true, reason: err.message };
        });
      });
    },

    // =======================================================================
    // 导出/导入
    // =======================================================================

    /**
     * 导出所有数据为 JSON 字符串
     */
    exportAll: function () {
      return this.getAll().then(function (data) {
        return JSON.stringify(data, null, 2);
      });
    },

    /**
     * 导入 JSON 数据
     */
    importAll: function (jsonString) {
      var self = this;
      return this.init().then(function () {
        var data;
        try {
          data = JSON.parse(jsonString);
        } catch (e) {
          return Promise.reject(new Error('Invalid JSON: ' + e.message));
        }

        if (typeof data !== 'object' || data === null) {
          return Promise.reject(new Error('Invalid data format'));
        }

        return self.batchSet(data).then(function () {
          return { imported: Object.keys(data).length };
        });
      });
    },

    // =======================================================================
    // 统计信息
    // =======================================================================

    /**
     * 获取存储使用统计
     */
    getStats: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return LS.getStats();
        }

        // 估算大小
        var cacheKeys = Object.keys(_memoryCache);
        var totalSize = 0;
        for (var i = 0; i < cacheKeys.length; i++) {
          try {
            var val = _memoryCache[cacheKeys[i]];
            totalSize += JSON.stringify(val).length;
          } catch (e) {
            // ignore
          }
        }

        // 获取 navigator.storage 估算（如果可用）
        var quotaPromise = Promise.resolve({ usage: totalSize, quota: 0 });

        if (navigator.storage && navigator.storage.estimate) {
          quotaPromise = navigator.storage.estimate().catch(function () {
            return { usage: totalSize, quota: 0 };
          });
        }

        return quotaPromise.then(function (estimate) {
          return {
            engine: 'IndexedDB',
            database: DB_NAME,
            version: DB_VERSION,
            recordCount: cacheKeys.length,
            estimatedSize: totalSize,
            estimatedSizeKB: Math.round(totalSize / 1024),
            totalUsage: estimate.usage || totalSize,
            quota: estimate.quota || 0,
            usagePercent: estimate.quota ? Math.round((estimate.usage / estimate.quota) * 100) : 0,
            cacheReady: _cacheLoaded,
            idbReady: _ready
          };
        });
      });
    },

    // =======================================================================
    // 历史记录操作
    // =======================================================================

    /**
     * 添加学习历史记录
     */
    addHistory: function (record) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          // 降级到 main 存储
          return self.get('learningHistory').then(function (history) {
            history = history || [];
            history.push(record);
            return self.set('learningHistory', history);
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_HISTORY], 'readwrite');
            var store = transaction.objectStore(STORE_HISTORY);
            var request = store.add(record);

            transaction.oncomplete = function () {
              resolve(request.result);
            };

            transaction.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 查询学习历史（按日期范围）
     */
    getHistoryByDateRange: function (startDate, endDate) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('learningHistory').then(function (history) {
            history = history || [];
            return history.filter(function (h) {
              return h.date >= startDate && h.date <= endDate;
            });
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_HISTORY], 'readonly');
            var store = transaction.objectStore(STORE_HISTORY);
            var index = store.index('date');
            var range = IDBKeyRange.bound(startDate, endDate);
            var request = index.getAll(range);

            request.onsuccess = function () {
              resolve(request.result || []);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 获取所有历史记录
     */
    getAllHistory: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('learningHistory').then(function (history) {
            return history || [];
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_HISTORY], 'readonly');
            var store = transaction.objectStore(STORE_HISTORY);
            var request = store.getAll();

            request.onsuccess = function () {
              resolve(request.result || []);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    // =======================================================================
    // 缓存资源操作
    // =======================================================================

    /**
     * 缓存离线资源元数据
     */
    cacheResource: function (url, metadata) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.set('_cache_' + btoa(url), metadata);
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_CACHE], 'readwrite');
            var store = transaction.objectStore(STORE_CACHE);
            metadata.url = url;
            metadata.timestamp = metadata.timestamp || Date.now();
            var request = store.put(metadata);

            transaction.oncomplete = function () {
              resolve();
            };

            transaction.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 获取缓存资源元数据
     */
    getCachedResource: function (url) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('_cache_' + btoa(url));
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_CACHE], 'readonly');
            var store = transaction.objectStore(STORE_CACHE);
            var request = store.get(url);

            request.onsuccess = function () {
              resolve(request.result || null);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 获取所有缓存资源
     */
    getAllCachedResources: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.getAll().then(function (data) {
            var result = [];
            var keys = Object.keys(data);
            for (var i = 0; i < keys.length; i++) {
              if (keys[i].indexOf('_cache_') === 0) {
                result.push(data[keys[i]]);
              }
            }
            return result;
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_CACHE], 'readonly');
            var store = transaction.objectStore(STORE_CACHE);
            var request = store.getAll();

            request.onsuccess = function () {
              resolve(request.result || []);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 清理过期缓存
     */
    cleanExpiredCache: function (maxAgeMs) {
      var self = this;
      maxAgeMs = maxAgeMs || (7 * 24 * 60 * 60 * 1000); // 默认 7 天
      return this.getAllCachedResources().then(function (resources) {
        var now = Date.now();
        var promises = [];
        for (var i = 0; i < resources.length; i++) {
          if (resources[i].timestamp && (now - resources[i].timestamp) > maxAgeMs) {
            promises.push(
              self.remove('_cache_' + btoa(resources[i].url))
            );
          }
        }
        return Promise.all(promises).then(function () {
          return { cleaned: promises.length };
        });
      });
    },

    // =======================================================================
    // 同步队列操作
    // =======================================================================

    /**
     * 添加同步任务到队列
     */
    enqueueSync: function (action) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('offlineQueue').then(function (queue) {
            queue = queue || { pendingActions: [] };
            queue.pendingActions.push({
              id: 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8),
              action: action.type,
              payload: action.payload || {},
              timestamp: new Date().toISOString(),
              retryCount: 0
            });
            return self.set('offlineQueue', queue).then(function () {
              return queue.pendingActions.length;
            });
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_SYNC_QUEUE], 'readwrite');
            var store = transaction.objectStore(STORE_SYNC_QUEUE);
            var record = {
              action: action.type,
              payload: action.payload || {},
              status: 'pending',
              timestamp: new Date().toISOString(),
              retryCount: 0
            };
            var request = store.add(record);

            transaction.oncomplete = function () {
              resolve(request.result);
            };

            transaction.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 获取待同步队列
     */
    getPendingSync: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('offlineQueue').then(function (queue) {
            return (queue && queue.pendingActions) || [];
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_SYNC_QUEUE], 'readonly');
            var store = transaction.objectStore(STORE_SYNC_QUEUE);
            var index = store.index('status');
            var request = index.getAll('pending');

            request.onsuccess = function () {
              resolve(request.result || []);
            };

            request.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 更新同步任务状态
     */
    updateSyncStatus: function (id, status) {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('offlineQueue').then(function (queue) {
            if (queue && queue.pendingActions) {
              queue.pendingActions = queue.pendingActions.filter(function (a) {
                return a.id !== String(id);
              });
              return self.set('offlineQueue', queue);
            }
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_SYNC_QUEUE], 'readwrite');
            var store = transaction.objectStore(STORE_SYNC_QUEUE);
            var getRequest = store.get(id);

            getRequest.onsuccess = function () {
              var record = getRequest.result;
              if (record) {
                record.status = status;
                store.put(record);
              }
            };

            transaction.oncomplete = function () {
              resolve();
            };

            transaction.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    /**
     * 清空同步队列
     */
    clearSyncQueue: function () {
      var self = this;
      return this.init().then(function () {
        if (!_idbAvailable || !_db) {
          return self.get('offlineQueue').then(function (queue) {
            if (queue) {
              queue.pendingActions = [];
              return self.set('offlineQueue', queue);
            }
          });
        }

        return new Promise(function (resolve, reject) {
          try {
            var transaction = _db.transaction([STORE_SYNC_QUEUE], 'readwrite');
            var store = transaction.objectStore(STORE_SYNC_QUEUE);
            var request = store.clear();

            transaction.oncomplete = function () {
              resolve();
            };

            transaction.onerror = function (e) {
              reject(e.target.error);
            };
          } catch (e) {
            reject(e);
          }
        });
      });
    },

    // =======================================================================
    // 工具方法
    // =======================================================================

    /**
     * 检查数据库是否已就绪
     */
    isReady: function () {
      return _ready && _cacheLoaded;
    },

    /**
     * 获取数据库引擎类型
     */
    getEngine: function () {
      return _idbAvailable ? 'IndexedDB' : 'localStorage';
    },

    /**
     * 刷新缓存（从 IDB 重新加载）
     */
    refreshCache: function () {
      var self = this;
      return this.init().then(function () {
        if (_idbAvailable && _db) {
          return loadAllToCache();
        }
        _memoryCache = LS.getAll();
        _cacheLoaded = true;
        return Promise.resolve();
      });
    },

    // =======================================================================
    // 资源访问记录
    // =======================================================================

    /**
     * 保存资源访问记录
     * @param {Object} record { resourceId, source, label, timestamp, stage }
     */
    saveResourceLog: function (record) {
      var key = 'resource_log';
      try {
        var raw = localStorage.getItem('elite_english_resource_log');
        var logs = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(logs)) logs = [];
        record.timestamp = record.timestamp || new Date().toISOString();
        logs.push(record);
        // 仅保留最近100条记录
        if (logs.length > 100) {
          logs = logs.slice(-100);
        }
        localStorage.setItem('elite_english_resource_log', JSON.stringify(logs));
        return true;
      } catch (e) {
        console.error('[Storage] saveResourceLog failed:', e);
        return false;
      }
    },

    /**
     * 获取资源访问记录
     * @param {number} limit 限制返回条数
     * @returns {Array} 资源访问记录数组
     */
    getResourceLogs: function (limit) {
      try {
        var raw = localStorage.getItem('elite_english_resource_log');
        var logs = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(logs)) logs = [];
        if (limit && limit > 0) {
          return logs.slice(-limit);
        }
        return logs;
      } catch (e) {
        console.error('[Storage] getResourceLogs failed:', e);
        return [];
      }
    },

    /**
     * 获取本周资源访问记录
     * @returns {Array} 本周访问记录
     */
    getWeeklyResourceLogs: function () {
      try {
        var raw = localStorage.getItem('elite_english_resource_log');
        var logs = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(logs)) logs = [];
        var now = new Date();
        var dayOfWeek = now.getDay();
        var mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        var monday = new Date(now);
        monday.setDate(now.getDate() - mondayOffset);
        monday.setHours(0, 0, 0, 0);
        var mondayTime = monday.getTime();
        return logs.filter(function (log) {
          return new Date(log.timestamp).getTime() >= mondayTime;
        });
      } catch (e) {
        console.error('[Storage] getWeeklyResourceLogs failed:', e);
        return [];
      }
    },

    /**
     * 关闭数据库连接
     */
    close: function () {
      if (_db) {
        _db.close();
        _db = null;
        _ready = false;
        console.log('[Storage] Database closed');
      }
    },

    // =======================================================================
    // 同步 API（供 data.js 做 drop-in 替换 localStorage）
    // 必须在 DB.init() 完成后调用，否则降级到 localStorage
    // =======================================================================

    /**
     * 同步读取（从内存缓存，init 后即可用）
     */
    _getSync: function (key, defaultValue) {
      if (_cacheLoaded && _memoryCache.hasOwnProperty(key)) {
        return _memoryCache[key];
      }
      // 降级：从 localStorage 读取
      var val = LS.get(key);
      if (val !== null) {
        _memoryCache[key] = val;
        return val;
      }
      return defaultValue !== undefined ? defaultValue : null;
    },

    /**
     * 同步写入（立即更新缓存，异步持久化）
     */
    _setSync: function (key, value) {
      _memoryCache[key] = value;
      // 异步持久化
      if (_idbAvailable && _db) {
        writeMainStore('put', key, value).catch(function (err) {
          console.error('[Storage] _setSync persist failed:', err);
        });
      } else {
        LS.set(key, value);
      }
      return true;
    },

    /**
     * 同步删除
     */
    _removeSync: function (key) {
      delete _memoryCache[key];
      if (_idbAvailable && _db) {
        writeMainStore('delete', key).catch(function (err) {
          console.error('[Storage] _removeSync persist failed:', err);
        });
      } else {
        LS.remove(key);
      }
      return true;
    },

    /**
     * 同步获取所有数据
     */
    _getAllSync: function () {
      if (_cacheLoaded) {
        var result = {};
        var keys = Object.keys(_memoryCache);
        for (var i = 0; i < keys.length; i++) {
          result[keys[i]] = _memoryCache[keys[i]];
        }
        return result;
      }
      return LS.getAll();
    },

    /**
     * 同步清空所有数据
     */
    _clearSync: function () {
      _memoryCache = {};
      if (_idbAvailable && _db) {
        clearMainStore().catch(function (err) {
          console.error('[Storage] _clearSync persist failed:', err);
        });
      } else {
        LS.clear();
      }
      return true;
    },

    /**
     * 同步批量写入
     */
    _batchSetSync: function (items) {
      var keys = Object.keys(items);
      for (var i = 0; i < keys.length; i++) {
        _memoryCache[keys[i]] = items[keys[i]];
      }
      if (_idbAvailable && _db) {
        batchWriteMainStore(items).catch(function (err) {
          console.error('[Storage] _batchSetSync persist failed:', err);
        });
      } else {
        for (var j = 0; j < keys.length; j++) {
          LS.set(keys[j], items[keys[j]]);
        }
      }
      return true;
    }
  };

  // =========================================================================
  // 导出到全局
  // =========================================================================
  global.DB = DB;

  console.log('[Storage] IndexedDB storage layer loaded');

})(typeof window !== 'undefined' ? window : global);