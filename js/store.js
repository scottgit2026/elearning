/**
 * Store — 状态管理层
 * 封装 localStorage 操作，提供版本控制、数据迁移、备份回滚、配额监控
 * 依赖：storage.js (LS 对象)
 */
(function (global) {
  'use strict';

  var STORE_VERSION = 1;
  var VERSION_KEY = 'elite_english_data_version';
  var BACKUP_PREFIX = 'elite_english_backup_';

  // =========================================================================
  // 版本管理
  // =========================================================================
  function getStoredVersion() {
    try {
      var v = localStorage.getItem(VERSION_KEY);
      return v ? parseInt(v, 10) : 0;
    } catch (e) {
      return 0;
    }
  }

  function setStoredVersion(v) {
    try {
      localStorage.setItem(VERSION_KEY, String(v));
    } catch (e) {
      console.error('[Store] setVersion failed:', e);
    }
  }

  // =========================================================================
  // 迁移定义：添加新版本时在此注册迁移函数
  // =========================================================================
  var migrations = {
    // 0 -> 1: 首次初始化，无需迁移
    '0_1': function () {
      console.log('[Store] Migration 0→1: initial setup');
      return true;
    }
  };

  function runMigrations(fromVer, toVer) {
    for (var v = fromVer; v < toVer; v++) {
      var key = v + '_' + (v + 1);
      var fn = migrations[key];
      if (fn) {
        console.log('[Store] Running migration:', key);
        var ok = fn();
        if (!ok) {
          console.error('[Store] Migration failed:', key);
          return false;
        }
      } else {
        console.log('[Store] No migration for:', key, '(skipping)');
      }
    }
    return true;
  }

  // =========================================================================
  // 备份与回滚
  // =========================================================================
  function backup() {
    try {
      var data = {};
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('elite_english') === 0 && k.indexOf('backup_') !== 0) {
          data[k] = localStorage.getItem(k);
        }
      }
      var ts = Date.now();
      localStorage.setItem(BACKUP_PREFIX + ts, JSON.stringify(data));
      // 只保留最近 3 个备份
      var backups = [];
      for (var j = 0; j < localStorage.length; j++) {
        var bk = localStorage.key(j);
        if (bk && bk.indexOf(BACKUP_PREFIX) === 0) {
          backups.push(bk);
        }
      }
      backups.sort();
      while (backups.length > 3) {
        localStorage.removeItem(backups.shift());
      }
      console.log('[Store] Backup created at', new Date(ts).toISOString());
      return ts;
    } catch (e) {
      console.error('[Store] Backup failed:', e);
      return null;
    }
  }

  function rollback(timestamp) {
    try {
      var key = BACKUP_PREFIX + (timestamp || '');
      if (!timestamp) {
        // 回滚到最新备份
        var backups = [];
        for (var i = 0; i < localStorage.length; i++) {
          var bk = localStorage.key(i);
          if (bk && bk.indexOf(BACKUP_PREFIX) === 0) {
            backups.push(bk);
          }
        }
        if (backups.length === 0) return false;
        backups.sort();
        key = backups[backups.length - 1];
      }
      var raw = localStorage.getItem(key);
      if (!raw) return false;
      var data = JSON.parse(raw);
      // 清除当前数据
      for (var j = localStorage.length - 1; j >= 0; j--) {
        var k = localStorage.key(j);
        if (k && k.indexOf('elite_english') === 0 && k.indexOf('backup_') !== 0) {
          localStorage.removeItem(k);
        }
      }
      // 恢复备份数据
      Object.keys(data).forEach(function (k) {
        localStorage.setItem(k, data[k]);
      });
      console.log('[Store] Rollback completed from:', key);
      return true;
    } catch (e) {
      console.error('[Store] Rollback failed:', e);
      return false;
    }
  }

  // =========================================================================
  // 配额监控
  // =========================================================================
  function checkQuota() {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        return navigator.storage.estimate().then(function (est) {
          var usage = est.usage || 0;
          var quota = est.quota || 0;
          var pct = quota > 0 ? Math.round((usage / quota) * 100) : 0;
          return { usage: usage, quota: quota, pct: pct, ok: pct < 90 };
        });
      }
      return Promise.resolve({ usage: 0, quota: 0, pct: 0, ok: true });
    } catch (e) {
      return Promise.resolve({ usage: 0, quota: 0, pct: 0, ok: true });
    }
  }

  function getQuotaWarning() {
    return checkQuota().then(function (info) {
      if (!info.ok) {
        return '存储空间已使用 ' + info.pct + '%，建议清理旧数据以避免数据丢失。';
      }
      if (info.pct > 70) {
        return '存储空间已使用 ' + info.pct + '%，建议定期备份数据。';
      }
      return null;
    });
  }

  // =========================================================================
  // 数据导出/导入增强
  // =========================================================================
  function exportAll() {
    try {
      var data = { version: STORE_VERSION, exportedAt: Date.now() };
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('elite_english') === 0 && k.indexOf('backup_') === 0) continue;
        if (k && k.indexOf('elite_english') === 0) {
          try { data[k] = JSON.parse(localStorage.getItem(k)); } catch (e) { data[k] = localStorage.getItem(k); }
        }
      }
      return data;
    } catch (e) {
      console.error('[Store] Export failed:', e);
      return null;
    }
  }

  function importAll(data) {
    if (!data || typeof data !== 'object') return { ok: false, error: '无效的数据格式' };
    if (!data.version) return { ok: false, error: '数据缺少版本号，无法导入' };

    // 导入前自动备份
    backup();

    try {
      Object.keys(data).forEach(function (k) {
        if (k === 'version' || k === 'exportedAt') return;
        var val = data[k];
        localStorage.setItem(k, typeof val === 'object' ? JSON.stringify(val) : String(val));
      });
      setStoredVersion(STORE_VERSION);
      return { ok: true };
    } catch (e) {
      // 导入失败，尝试回滚
      rollback();
      return { ok: false, error: '导入失败，已自动回滚到导入前状态: ' + e.message };
    }
  }

  // =========================================================================
  // Store 公开 API
  // =========================================================================
  var Store = {
    version: STORE_VERSION,

    /** 初始化：检查版本，执行迁移 */
    init: function () {
      var stored = getStoredVersion();
      if (stored < STORE_VERSION) {
        console.log('[Store] Version mismatch: stored=' + stored + ', current=' + STORE_VERSION);
        backup(); // 迁移前自动备份
        if (runMigrations(stored, STORE_VERSION)) {
          setStoredVersion(STORE_VERSION);
          console.log('[Store] Migration complete, version=' + STORE_VERSION);
        } else {
          console.error('[Store] Migration failed, rolling back');
          rollback();
          return false;
        }
      } else if (stored > STORE_VERSION) {
        console.warn('[Store] Data version (' + stored + ') is newer than code version (' + STORE_VERSION + '), possible downgrade');
      }
      return true;
    },

    /** 读取数据 */
    get: function (key) {
      return (typeof LS !== 'undefined') ? LS.get(key) : null;
    },

    /** 写入数据 */
    set: function (key, value) {
      return (typeof LS !== 'undefined') ? LS.set(key, value) : false;
    },

    /** 删除数据 */
    remove: function (key) {
      return (typeof LS !== 'undefined') ? LS.remove(key) : false;
    },

    /** 备份当前数据 */
    backup: backup,

    /** 回滚到指定备份（不传参则回滚到最新） */
    rollback: rollback,

    /** 检查存储配额 */
    checkQuota: checkQuota,

    /** 获取配额警告信息 */
    getQuotaWarning: getQuotaWarning,

    /** 导出全部数据 */
    exportAll: exportAll,

    /** 导入数据（含校验） */
    importAll: importAll
  };

  global.Store = Store;
})(typeof window !== 'undefined' ? window : global);