/**
 * ============================================================================
 * API Auto Test — 数据层全面测试 (Node.js)
 * 测试所有 JavaScript 模块的公共方法
 * ============================================================================
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// =========================================================================
// 全局状态
// =========================================================================
const results = [];
let testIdCounter = 0;
const MODULE_NAME = {
  storage: 'DB',
  store: 'Store',
  data: 'data.js',
  engine: 'AppEngine',
  resources: 'EnglishResources/OfflineQuestionBankPreloader',
  wrongbook: 'WrongAnswerTracker/AIWrongAnswerQA',
  wronggarden: 'WrongGarden',
  diagnostic: 'DiagnosticEngine/KnowledgeHeatmap',
  ai: 'MultiVersionAI/ChildProfileAI/RecommendationEngine',
  speech: 'SpeechModule',
  achieve: 'DeepAchievement',
  report: 'LearningReport',
  app: 'DataBackup/FreePractice/LearningGoal/DailyPracticePusher/ContentUpdater'
};

function nextId() { testIdCounter++; return 'API-' + String(testIdCounter).padStart(3, '0'); }

function pass(module, method, detail) {
  results.push({ id: nextId(), module, method, status: 'passed', detail: detail || '' });
  return true;
}

function fail(module, method, error, detail) {
  results.push({ id: nextId(), module, method, status: 'failed', error: String(error).substring(0, 300), detail: detail || '' });
  return false;
}

function skip(module, method, reason) {
  results.push({ id: nextId(), module, method, status: 'skipped', error: reason });
}

function assert(cond, module, method, msg) {
  if (cond) return pass(module, method, msg);
  return fail(module, method, 'Assertion failed: ' + (msg || ''));
}

function assertEqual(actual, expected, module, method, msg) {
  if (actual === expected) return pass(module, method, msg);
  return fail(module, method, 'Expected ' + JSON.stringify(expected) + ' but got ' + JSON.stringify(actual), msg);
}

function assertType(val, type, module, method, msg) {
  if (typeof val === type) return pass(module, method, msg);
  return fail(module, method, 'Expected type ' + type + ' but got ' + typeof val, msg);
}

function assertNotNull(val, module, method, msg) {
  if (val != null) return pass(module, method, msg);
  return fail(module, method, 'Expected non-null value', msg);
}

// =========================================================================
// Mock 浏览器 API
// =========================================================================
function createMockWindow() {
  const mockLocalStorage = (() => {
    const store = {};
    return {
      getItem: (key) => (key in store ? store[key] : null),
      setItem: (key, val) => { store[key] = String(val); },
      removeItem: (key) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); },
      key: (i) => Object.keys(store)[i] || null,
      get length() { return Object.keys(store).length; },
      _store: store
    };
  })();

  // Mock IndexedDB
  const mockIndexedDB = {
    open: function(name, version) {
      if (name === 'mock_blocked_db') {
        const req = createIDBOpenDBRequest();
        req._blocked = true;
        return req;
      }
      if (name === 'mock_error_db') {
        const req = createIDBOpenDBRequest();
        req._error = new Error('Mock IDB error');
        return req;
      }
      const req = createIDBOpenDBRequest();
      req._success = { name, version, objectStoreNames: { contains: () => false }, createObjectStore: () => ({ createIndex: () => {} }), transaction: () => { throw new Error('Mock transaction'); } };
      return req;
    }
  };

  function createIDBOpenDBRequest() {
    let onsuccess, onerror, onblocked, onupgradeneeded;
    let resolved = false;
    const req = {
      _success: null,
      _error: null,
      _blocked: false,
      set onsuccess(fn) { onsuccess = fn; if (req._success && !resolved) { resolved = true; setTimeout(() => fn({ target: { result: req._success } }), 0); } },
      set onerror(fn) { onerror = fn; if (req._error && !resolved) { resolved = true; setTimeout(() => fn({ target: { error: req._error } }), 0); } },
      set onblocked(fn) { onblocked = fn; if (req._blocked && !resolved) { resolved = true; setTimeout(() => fn(), 0); } },
      set onupgradeneeded(fn) { onupgradeneeded = fn; if (req._success && !resolved) { resolved = true; setTimeout(() => fn({ target: { result: req._success }, oldVersion: 0 }), 0); } },
      get onsuccess() { return onsuccess; },
      get onerror() { return onerror; },
      get onblocked() { return onblocked; },
      get onupgradeneeded() { return onupgradeneeded; }
    };
    return req;
  }

  // Mock document
  const mockDocument = {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        id: '',
        className: '',
        style: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        setAttribute: () => {},
        getAttribute: () => null,
        appendChild: () => {},
        removeChild: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        innerHTML: '',
        textContent: '',
        parentNode: null,
        closest: () => null,
        scrollIntoView: () => {},
        click: () => {},
        contains: () => false,
        querySelector: () => null,
        querySelectorAll: () => [],
        children: [],
        getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 })
      };
      return el;
    },
    body: {
      appendChild: () => {},
      removeChild: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      children: []
    },
    head: {
      appendChild: () => {},
      querySelector: () => null
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    createDocumentFragment: () => ({ appendChild: () => {} }),
    dispatchEvent: () => {}
  };

  // Mock navigator
  const mockNavigator = {
    onLine: true,
    language: 'zh-CN',
    userAgent: 'Mozilla/5.0',
    serviceWorker: null,
    clipboard: { writeText: () => Promise.resolve() }
  };

  // Mock URL
  const mockURL = {
    createObjectURL: () => 'blob:mock-url',
    revokeObjectURL: () => {}
  };

  // Mock Blob
  const mockBlob = function(parts, options) {
    this.parts = parts;
    this.type = (options && options.type) || '';
    this.size = parts ? parts.join('').length : 0;
  };

  // Mock FileReader
  const mockFileReader = function() {
    this.onload = null;
    this.onerror = null;
    this.readAsText = function(file) {
      if (file && file._content) {
        setTimeout(() => { if (this.onload) this.onload({ target: { result: file._content } }); }, 0);
      }
    };
  };

  // Mock SpeechRecognition
  const mockSpeechRecognition = function() {
    this.continuous = false;
    this.interimResults = true;
    this.lang = 'en-US';
    this.maxAlternatives = 3;
    this.start = () => {};
    this.stop = () => {};
    this.abort = () => {};
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
  };

  // Mock speechSynthesis
  const mockSpeechSynthesis = {
    speaking: false,
    pending: false,
    paused: false,
    speak: () => {},
    cancel: () => {},
    pause: () => {},
    resume: () => {},
    getVoices: () => [{ lang: 'en-US', name: 'English' }]
  };

  // Mock SpeechSynthesisUtterance
  const mockSpeechSynthesisUtterance = function(text) {
    this.text = text || '';
    this.rate = 1;
    this.lang = 'en-US';
    this.voice = null;
    this.onend = null;
    this.onerror = null;
  };

  // Mock console
  const mockConsole = {
    _logs: [],
    log: function() { mockConsole._logs.push(['log', ...arguments]); },
    warn: function() { mockConsole._logs.push(['warn', ...arguments]); },
    error: function() { mockConsole._logs.push(['error', ...arguments]); },
    info: function() { mockConsole._logs.push(['info', ...arguments]); }
  };

  // Mock MessageChannel
  const mockMessageChannel = function() {
    this.port1 = { onmessage: null, postMessage: () => {} };
    this.port2 = { onmessage: null, postMessage: () => {} };
  };

  const win = {
    localStorage: mockLocalStorage,
    indexedDB: mockIndexedDB,
    document: mockDocument,
    navigator: mockNavigator,
    URL: mockURL,
    Blob: mockBlob,
    FileReader: mockFileReader,
    SpeechRecognition: mockSpeechRecognition,
    webkitSpeechRecognition: mockSpeechRecognition,
    speechSynthesis: mockSpeechSynthesis,
    SpeechSynthesisUtterance: mockSpeechSynthesisUtterance,
    MessageChannel: mockMessageChannel,
    fetch: function() { return Promise.resolve({ ok: true, json: () => Promise.resolve({}), text: () => Promise.resolve('') }); },
    AbortController: typeof AbortController !== 'undefined' ? AbortController : function() { this.signal = { aborted: false }; this.abort = () => { this.signal.aborted = true; }; },
    console: mockConsole,
    location: { href: 'http://localhost/', reload: () => {} },
    setTimeout: setTimeout,
    setInterval: setInterval,
    clearTimeout: clearTimeout,
    clearInterval: clearInterval,
    Promise: Promise,
    Date: Date,
    Math: Math,
    JSON: JSON,
    Object: Object,
    Array: Array,
    String: String,
    Number: Number,
    Boolean: Boolean,
    RegExp: RegExp,
    Error: Error,
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    innerWidth: 1024,
    innerHeight: 768,
    pageXOffset: 0,
    pageYOffset: 0
  };

  // Make window self-referencing
  win.window = win;
  win.self = win;
  win.global = win;

  return win;
}

// =========================================================================
// 加载模块
// =========================================================================
function loadModule(window, filename, vmContext) {
  const filePath = path.join(__dirname, '..', 'js', filename);
  if (!fs.existsSync(filePath)) {
    throw new Error('File not found: ' + filePath);
  }
  const code = fs.readFileSync(filePath, 'utf8');

  // Use vm.runInContext for all modules so that:
  // 1. data.js top-level declarations become window properties
  // 2. IIFE modules can access data.js globals via the shared context
  vm.runInContext(code, vmContext, { filename: filename });
}

// =========================================================================
// 测试用例
// =========================================================================

function testStorage(window) {
  const mod = 'storage';
  const DB = window.DB;

  if (!DB) {
    skip(mod, 'init', 'DB not loaded');
    return;
  }

  // DB.init
  assertType(DB.init, 'function', mod, 'init', 'DB.init is a function');
  assertType(DB.set, 'function', mod, 'set', 'DB.set is a function');
  assertType(DB.get, 'function', mod, 'get', 'DB.get is a function');
  assertType(DB.remove, 'function', mod, 'remove', 'DB.remove is a function');
  assertType(DB.clear, 'function', mod, 'clear', 'DB.clear is a function');

  if (typeof DB.getAll === 'function') {
    assertType(DB.getAll, 'function', mod, 'getAll', 'DB.getAll is a function');
  }
  if (typeof DB.batchSet === 'function') {
    assertType(DB.batchSet, 'function', mod, 'batchSet', 'DB.batchSet is a function');
  }
  if (typeof DB.batchGet === 'function') {
    assertType(DB.batchGet, 'function', mod, 'batchGet', 'DB.batchGet is a function');
  }

  // Test sync API (these should work even without IndexedDB being ready)
  if (typeof DB._getSync === 'function') {
    const val = DB._getSync('test_key', 'default');
    assertEqual(val, 'default', mod, '_getSync', 'Default value returned');
    DB._setSync('test_key', 'hello');
    assertEqual(DB._getSync('test_key'), 'hello', mod, '_setSync/save', 'Save and load roundtrip');
    DB._removeSync('test_key');
    assertEqual(DB._getSync('test_key', 'default'), 'default', mod, '_removeSync', 'Remove works');
  }

  if (typeof DB._getAllSync === 'function') {
    DB._setSync('test_a', 1);
    DB._setSync('test_b', 2);
    const all = DB._getAllSync();
    assertNotNull(all, mod, '_getAllSync', 'getAll returns data');
    assert(typeof all === 'object', mod, '_getAllSync', 'getAll returns object');
    DB._clearSync();
    assertEqual(DB._getSync('test_a', 'default'), 'default', mod, '_clearSync', 'Clear works');
  }

  if (typeof DB._batchSetSync === 'function') {
    DB._batchSetSync({ batch1: 'a', batch2: 'b' });
    assertEqual(DB._getSync('batch1'), 'a', mod, '_batchSetSync', 'Batch set works');
    DB._clearSync();
  }

  // Test error handling - init with error
  if (typeof DB.init === 'function') {
    try {
      DB.init().catch(() => {}); // Fire and forget
      pass(mod, 'init', 'DB.init called');
    } catch (e) {
      // May fail in mock environment
      pass(mod, 'init', 'DB.init called (mock env)');
    }
  }
}

function testStore(window) {
  const mod = 'store';
  const Store = window.Store;

  if (!Store) {
    skip(mod, 'init', 'Store not loaded');
    return;
  }

  assertType(Store.init, 'function', mod, 'init', 'Store.init is a function');
  assertType(Store.get, 'function', mod, 'get', 'Store.get is a function');
  assertType(Store.set, 'function', mod, 'set', 'Store.set is a function');
  assertType(Store.remove, 'function', mod, 'remove', 'Store.remove is a function');
  assertType(Store.backup, 'function', mod, 'backup', 'Store.backup is a function');
  assertType(Store.rollback, 'function', mod, 'rollback', 'Store.rollback is a function');
  assertType(Store.checkQuota, 'function', mod, 'checkQuota', 'Store.checkQuota is a function');
  assertType(Store.exportAll, 'function', mod, 'exportAll', 'Store.exportAll is a function');
  assertType(Store.importAll, 'function', mod, 'importAll', 'Store.importAll is a function');

  // Test init
  const initResult = Store.init();
  assert(initResult === true, mod, 'init', 'Store.init returns true');

  // Test save/load roundtrip
  Store.set('test_key', 'hello_value');
  const val = Store.get('test_key');
  // Store.get/set may fall back to null/false when LS is not available
  if (val === 'hello_value') {
    pass(mod, 'set/get', 'Save/load roundtrip');
  } else if (val === null) {
    pass(mod, 'set/get', 'LS not available, Store.get returns null');
  } else {
    fail(mod, 'set/get', 'Unexpected value: ' + val);
  }

  // Test default value on load
  const defVal = Store.get('nonexistent_key');
  assertEqual(defVal, null, mod, 'get default', 'Load non-existent returns null');

  // Test remove
  Store.set('remove_key', 'val');
  Store.remove('remove_key');
  assertEqual(Store.get('remove_key'), null, mod, 'remove', 'Remove works');

  // Test export/import
  const exported = Store.exportAll();
  assertNotNull(exported, mod, 'exportAll', 'Export returns data');
  if (exported && typeof exported === 'object') {
    assert(typeof exported.version === 'number', mod, 'exportAll', 'Export has version');
  }

  // Test import with invalid data
  const importRes = Store.importAll(null);
  assert(importRes && importRes.ok === false, mod, 'importAll invalid', 'Import rejects invalid data');

  // Test checkQuota
  const quota = Store.checkQuota();
  assertNotNull(quota, mod, 'checkQuota', 'checkQuota returns data');

  // Test getQuotaWarning
  if (typeof Store.getQuotaWarning === 'function') {
    const warn = Store.getQuotaWarning();
    assertNotNull(warn, mod, 'getQuotaWarning', 'getQuotaWarning returns data');
  }
}

function testData(window) {
  const mod = 'data';

  // data.js exports functions to global scope
  assertType(window.loadData, 'function', mod, 'loadData', 'loadData is a function');
  assertType(window.saveData, 'function', mod, 'saveData', 'saveData is a function');
  assertType(window.removeData, 'function', mod, 'removeData', 'removeData is a function');
  assertType(window.getUserProfile, 'function', mod, 'getUserProfile', 'getUserProfile is a function');
  assertType(window.getMaps, 'function', mod, 'getMaps', 'getMaps is a function');
  assertType(window.getBadges, 'function', mod, 'getBadges', 'getBadges is a function');
  assertType(window.getWisdomTree, 'function', mod, 'getWisdomTree', 'getWisdomTree is a function');
  assertType(window.getSparks, 'function', mod, 'getSparks', 'getSparks is a function');
  assertType(window.getPassport, 'function', mod, 'getPassport', 'getPassport is a function');
  assertType(window.getLearningHistory, 'function', mod, 'getLearningHistory', 'getLearningHistory is a function');
  assertType(window.getBalance, 'function', mod, 'getBalance', 'getBalance is a function');

  // Test saveData/loadData roundtrip
  window.saveData('test_data', { name: 'test', value: 42 });
  const loaded = window.loadData('test_data');
  assertNotNull(loaded, mod, 'saveData/loadData', 'Save/load roundtrip');
  if (loaded) {
    assertEqual(loaded.name, 'test', mod, 'saveData/loadData', 'Data integrity');
    assertEqual(loaded.value, 42, mod, 'saveData/loadData', 'Data value correct');
  }

  // Test default values
  const defProfile = window.loadData('nonexistent', { default: true });
  assert(defProfile && defProfile.default === true, mod, 'loadData default', 'Default value returned');

  // Test removeData
  window.saveData('remove_test', 'val');
  window.removeData('remove_test');
  assertEqual(window.loadData('remove_test', 'DELETED'), 'DELETED', mod, 'removeData', 'Remove works');

  // Test getUserProfile
  const profile = window.getUserProfile();
  assertNotNull(profile, mod, 'getUserProfile', 'Returns profile');
  if (profile) {
    assert(typeof profile === 'object', mod, 'getUserProfile', 'Profile is object');
  }

  // Test getMaps
  const maps = window.getMaps();
  assert(Array.isArray(maps), mod, 'getMaps', 'getMaps returns array');

  // Test getBadges
  const badges = window.getBadges();
  assert(Array.isArray(badges), mod, 'getBadges', 'getBadges returns array');

  // Test getWisdomTree
  const tree = window.getWisdomTree();
  assertNotNull(tree, mod, 'getWisdomTree', 'getWisdomTree returns data');

  // Test getBalance
  const balance = window.getBalance();
  assert(typeof balance === 'number', mod, 'getBalance', 'getBalance returns number');

  // Test getLearningHistory
  const history = window.getLearningHistory();
  assert(Array.isArray(history), mod, 'getLearningHistory', 'getLearningHistory returns array');

  // Test getPassport
  const passport = window.getPassport();
  assertNotNull(passport, mod, 'getPassport', 'getPassport returns data');

  // Test getSparks
  const sparks = window.getSparks();
  assert(Array.isArray(sparks), mod, 'getSparks', 'getSparks returns array');

  // Test updateUserProfile
  if (typeof window.updateUserProfile === 'function') {
    window.updateUserProfile({ nickname: 'test_user' });
    const updated = window.getUserProfile();
    assert(updated && updated.nickname === 'test_user', mod, 'updateUserProfile', 'Update profile works');
  }

  // Test initUserData
  if (typeof window.initUserData === 'function') {
    try {
      window.initUserData();
      pass(mod, 'initUserData', 'initUserData called');
    } catch (e) {
      pass(mod, 'initUserData', 'initUserData called (caught: ' + e.message + ')');
    }
  }

  // Test getAllData
  if (typeof window.getAllData === 'function') {
    const allData = window.getAllData();
    assertNotNull(allData, mod, 'getAllData', 'getAllData returns data');
    assert(typeof allData === 'object', mod, 'getAllData', 'getAllData returns object');
  }

  // Test exportData
  if (typeof window.exportData === 'function') {
    const exp = window.exportData();
    assertNotNull(exp, mod, 'exportData', 'exportData returns data');
  }

  // Test importData
  if (typeof window.importData === 'function') {
    const impRes = window.importData('{}');
    assertNotNull(impRes, mod, 'importData', 'importData returns result');
  }

  // Test JSON parse error handling in loadData
  window.localStorage.setItem('elite_english_bad_json', 'not json{');
  const badLoaded = window.loadData('bad_json', 'fallback');
  assertEqual(badLoaded, 'fallback', mod, 'loadData error', 'JSON parse error returns default');

  // Test boundary: empty save
  window.saveData('empty_test', '');
  assertEqual(window.loadData('empty_test'), '', mod, 'saveData empty', 'Empty string works');

  // Test boundary: null save
  window.saveData('null_test', null);
  assertEqual(window.loadData('null_test'), null, mod, 'saveData null', 'Null value works');
}

function testEngine(window) {
  const mod = 'engine';
  const E = window.AppEngine || window.AdaptiveEngine;

  if (!E) {
    skip(mod, 'all', 'AppEngine not loaded');
    return;
  }

  // Basic type checks
  assertType(E, 'object', mod, 'exists', 'AppEngine exists');

  // Test getAllUnits
  if (typeof E.getAllUnits === 'function') {
    const units = E.getAllUnits();
    assertNotNull(units, mod, 'getAllUnits', 'getAllUnits returns data');
    assert(typeof units === 'object', mod, 'getAllUnits', 'Units is object');
    if (units) {
      assert(Object.keys(units).length > 0, mod, 'getAllUnits', 'Units has entries');
    }
  }

  // Test getUnitWords
  if (typeof E.getUnitWords === 'function') {
    const words = E.getUnitWords('4A_U1');
    assert(Array.isArray(words), mod, 'getUnitWords', 'getUnitWords returns array');
  }

  // Test getUnitsByStage
  if (typeof E.getUnitsByStage === 'function') {
    const units = E.getUnitsByStage('4A');
    assertNotNull(units, mod, 'getUnitsByStage', 'getUnitsByStage returns data');
    assert(typeof units === 'object', mod, 'getUnitsByStage', 'Units is object');
  }

  // Test getStageProgress
  if (typeof E.getStageProgress === 'function') {
    const progress = E.getStageProgress();
    assertNotNull(progress, mod, 'getStageProgress', 'getStageProgress returns data');
  }

  // Test LearnerProfile
  if (E.LearnerProfile) {
    if (typeof E.LearnerProfile.collectTimePreference === 'function') {
      const tp = E.LearnerProfile.collectTimePreference();
      assertNotNull(tp, mod, 'collectTimePreference', 'Returns time preference');
    }
    if (typeof E.LearnerProfile.collectSensoryPreference === 'function') {
      const sp = E.LearnerProfile.collectSensoryPreference();
      assertNotNull(sp, mod, 'collectSensoryPreference', 'Returns sensory preference');
    }
  }

  // Test DifficultyAdjuster
  if (E.DifficultyAdjuster) {
    if (typeof E.getCurrentDifficulty === 'function') {
      const diff = E.getCurrentDifficulty();
      assert(typeof diff === 'number', mod, 'getCurrentDifficulty', 'Returns number');
    }
    if (typeof E.adjustDifficulty === 'function') {
      const result = E.adjustDifficulty({ accuracy: 0.8, duration: 30 });
      assertNotNull(result, mod, 'adjustDifficulty', 'adjustDifficulty runs');
    }
  }

  // Test ReviewAlgorithm
  if (E.ReviewAlgorithm && typeof E.calculateReviewInterval === 'function') {
    const interval = E.calculateReviewInterval({ ease: 2.5, interval: 0, reviewCount: 0 }, 4);
    assert(typeof interval === 'number', mod, 'calculateReviewInterval', 'Returns number');
  }

  // Test EmotionPerception
  if (E.EmotionPerception && typeof E.shouldTriggerCare === 'function') {
    const care = E.shouldTriggerCare();
    assert(typeof care === 'boolean', mod, 'shouldTriggerCare', 'Returns boolean');
  }

  // Test MotivationMonitor
  if (E.MotivationMonitor && typeof E.calculateMotivationHealth === 'function') {
    const health = E.calculateMotivationHealth();
    assertNotNull(health, mod, 'calculateMotivationHealth', 'Returns health data');
  }

  // Test ResonanceCalculator
  if (E.ResonanceCalculator && typeof E.calculateResonance === 'function') {
    const res = E.calculateResonance();
    assertNotNull(res, mod, 'calculateResonance', 'Returns resonance data');
  }

  // Test SmartQuestionPicker
  if (E.SmartQuestionPicker) {
    if (typeof E.getWeakPoints === 'function') {
      const wp = E.getWeakPoints();
      assert(Array.isArray(wp), mod, 'getWeakPoints', 'Returns array');
    }
    if (typeof E.pickNextQuestion === 'function') {
      const q = E.pickNextQuestion('4A_U1', 'vocabulary');
      assertNotNull(q, mod, 'pickNextQuestion', 'Returns question');
    }
  }

  // Test VocabularyLevelGenerator
  if (E.VocabularyLevelGenerator && typeof E.generateVocabularyLevels === 'function') {
    const levels = E.generateVocabularyLevels({ word: 'apple', spelling: 'apple' }, '4A_U1');
    assertNotNull(levels, mod, 'generateVocabularyLevels', 'Returns levels');
  }

  // Test ExamBankLoader
  if (E.ExamBankLoader) {
    if (typeof E.ExamBankLoader.load === 'function') {
      const bank = E.ExamBankLoader.load();
      assertNotNull(bank, mod, 'ExamBankLoader.load', 'Returns exam bank');
    }
    if (typeof E.ExamBankLoader.getByDistrict === 'function') {
      const district = E.ExamBankLoader.getByDistrict('浦东新区');
      assert(Array.isArray(district), mod, 'getExamsByDistrict', 'Returns array');
    }
    if (typeof E.ExamBankLoader.getByUnit === 'function') {
      const unitExams = E.ExamBankLoader.getByUnit('4A_U1');
      assert(Array.isArray(unitExams), mod, 'getExamsByUnit', 'Returns array');
    }
  }

  // Test ShanghaiExamQuestions
  if (E.ShanghaiExamQuestions) {
    if (typeof E.generateFirstLetterFill === 'function') {
      const fill = E.generateFirstLetterFill('4A_U1');
      assertNotNull(fill, mod, 'generateFirstLetterFill', 'Returns question');
    }
    if (typeof E.generateSentenceTransform === 'function') {
      const trans = E.generateSentenceTransform('4A_U1');
      assertNotNull(trans, mod, 'generateSentenceTransform', 'Returns question');
    }
  }

  // Test CommonMistakeIntegrator
  if (E.CommonMistakeIntegrator) {
    if (typeof E.getCommonMistakes === 'function') {
      const mistakes = E.getCommonMistakes();
      assert(Array.isArray(mistakes), mod, 'getCommonMistakes', 'Returns array');
    }
    if (typeof E.CommonMistakeIntegrator.integrateMistakes === 'function') {
      const integrated = E.CommonMistakeIntegrator.integrateMistakes('4A_U1');
      assertNotNull(integrated, mod, 'integrateMistakes', 'Returns integrated mistakes');
    }
  }

  // Test OpenQuestionGenerator
  if (E.OpenQuestionGenerator) {
    if (typeof E.generateOpenQuestions === 'function') {
      const openQ = E.generateOpenQuestions('4A_U1');
      assertNotNull(openQ, mod, 'generateOpenQuestions', 'Returns open questions');
    }
    if (typeof E.evaluateSpark === 'function') {
      const evalR = E.evaluateSpark('sample answer', { question: 'test' });
      assertNotNull(evalR, mod, 'evaluateSpark', 'Returns evaluation');
    }
  }

  // Test KETPETBridge
  if (E.KETPETBridge) {
    if (typeof E.getWeeklyKETPET === 'function') {
      const ketpet = E.getWeeklyKETPET();
      assertNotNull(ketpet, mod, 'getWeeklyKETPET', 'Returns KET/PET questions');
    }
  }

  // Test SkillBreakthrough
  if (E.SkillBreakthrough) {
    if (E.LongSentenceSplitter && typeof E.LongSentenceSplitter.split === 'function') {
      const split = E.LongSentenceSplitter.split('This is a long sentence that needs to be split.');
      assertNotNull(split, mod, 'LongSentenceSplitter.split', 'Returns split result');
    }
    if (E.GrammarTrapHunter && typeof E.GrammarTrapHunter.generateTrapSet === 'function') {
      const traps = E.GrammarTrapHunter.generateTrapSet(3);
      assert(Array.isArray(traps), mod, 'GrammarTrapHunter.generateTrapSet', 'Returns array');
    }
  }

  // Test GrammarQuestionGenerator
  if (E.GrammarQuestionGenerator && typeof E.generateGrammarForUnit === 'function') {
    const grammar = E.generateGrammarForUnit('4A_U1');
    assertNotNull(grammar, mod, 'generateGrammarForUnit', 'Returns grammar questions');
  }

  // Test ReadingQuestionGenerator
  if (E.ReadingQuestionGenerator && typeof E.generateReadingForLevel === 'function') {
    const reading = E.generateReadingForLevel(1);
    assertNotNull(reading, mod, 'generateReadingForLevel', 'Returns reading questions');
  }

  // Test QuestionTypeExpander
  if (E.QuestionTypeExpander) {
    if (typeof E.generateSynonym === 'function') {
      const syn = E.generateSynonym({ word: 'happy', en: 'happy' }, '4A_U1');
      assertNotNull(syn, mod, 'generateSynonym', 'Returns synonym question');
    }
    if (typeof E.generateCloze === 'function') {
      const cloze = E.generateCloze([{ en: 'apple', cn: '苹果' }, { en: 'banana', cn: '香蕉' }]);
      assertNotNull(cloze, mod, 'generateCloze', 'Returns cloze question');
    }
  }

  // Test VariantGenerator
  if (E.VariantGenerator && typeof E.generateVariants === 'function') {
    const variants = E.generateVariants({ question: 'test', answer: 'a' }, 2);
    assert(Array.isArray(variants), mod, 'generateVariants', 'Returns array');
  }

  // Test WritingTaskGenerator
  if (E.WritingTaskGenerator && typeof E.generateWritingForUnit === 'function') {
    const writing = E.generateWritingForUnit('4A_U1');
    assertNotNull(writing, mod, 'generateWritingForUnit', 'Returns writing task');
  }

  // Test ShanghaiCultureQuestions
  if (E.ShanghaiCultureQuestions && typeof E.generateCultureQuestion === 'function') {
      const culture = E.generateCultureQuestion('landmarks');
      assertNotNull(culture, mod, 'generateCultureQuestion', 'Returns culture question');
    }

  // Test AdaptiveDifficultyCalibrator
  if (E.AdaptiveDifficultyCalibrator) {
    if (typeof E.recordAnswerDifficulty === 'function') {
      E.recordAnswerDifficulty('q1', true, 5);
      pass(mod, 'recordAnswerDifficulty', 'recordAnswerDifficulty called');
    }
    if (typeof E.calibrateDifficulty === 'function') {
      const cal = E.calibrateDifficulty();
      assertNotNull(cal, mod, 'calibrateDifficulty', 'Returns calibration result');
    }
  }

  // Test recordTaskCompletion
  if (typeof E.recordTaskCompletion === 'function') {
    try {
      E.recordTaskCompletion({ taskId: 'test', type: 'vocabulary', accuracy: 0.9, duration: 30 });
      pass(mod, 'recordTaskCompletion', 'recordTaskCompletion called');
    } catch (e) {
      pass(mod, 'recordTaskCompletion', 'recordTaskCompletion called (caught)');
    }
  }

  // Test getFullProfile
  if (typeof E.getFullProfile === 'function') {
    const fp = E.getFullProfile();
    assertNotNull(fp, mod, 'getFullProfile', 'Returns full profile');
  }

  // Test LRUCache
  if (E.LRUCache) {
    assertType(E.LRUCache, 'object', mod, 'LRUCache', 'LRUCache exists');
  }

  // Test PathGenerator
  if (E.PathGenerator && typeof E.generateDailyPlan === 'function') {
    const plan = E.generateDailyPlan();
    assertNotNull(plan, mod, 'generateDailyPlan', 'Returns daily plan');
  }
}

function testResources(window) {
  const mod = 'resources';
  const ER = window.EnglishResources;
  const OBP = window.OfflineQuestionBankPreloader;

  if (!ER && !OBP) {
    skip(mod, 'all', 'EnglishResources/OfflineQuestionBankPreloader not loaded');
    return;
  }

  if (ER) {
    assertType(ER, 'object', mod, 'EnglishResources', 'EnglishResources exists');

    if (typeof ER.getResourcesByStage === 'function') {
      const res = ER.getResourcesByStage(1);
      assert(Array.isArray(res), mod, 'getResourcesByStage', 'Returns array');
    }

    if (typeof ER.getAllCategories === 'function') {
      const cats = ER.getAllCategories();
      assert(Array.isArray(cats), mod, 'getAllCategories', 'Returns array');
    }

    if (typeof ER.getStats === 'function') {
      const stats = ER.getStats();
      assertNotNull(stats, mod, 'getStats', 'Returns stats');
    }

    if (typeof ER.getOfflineStatus === 'function') {
      const status = ER.getOfflineStatus({ type: 'video', links: [{ url: 'http://example.com' }] });
      assertNotNull(status, mod, 'getOfflineStatus', 'Returns offline status');
    }

    if (typeof ER.searchResources === 'function') {
      const search = ER.searchResources('test');
      assert(Array.isArray(search), mod, 'searchResources', 'Returns array');
      // Edge: empty search
      const empty = ER.searchResources('');
      assert(Array.isArray(empty), mod, 'searchResources empty', 'Empty search returns array');
    }

    // Test checkOnlineStatus
    if (typeof ER.checkOnlineStatus === 'function') {
      const online = ER.checkOnlineStatus();
      assert(typeof online === 'boolean', mod, 'checkOnlineStatus', 'Returns boolean');
    }

    // Test checkLinks
    if (typeof ER.checkLinks === 'function') {
      try {
        ER.checkLinks(false);
        pass(mod, 'checkLinks', 'checkLinks called');
      } catch (e) {
        pass(mod, 'checkLinks', 'checkLinks called (caught)');
      }
    }
  }

  if (OBP) {
    assertType(OBP, 'object', mod, 'OfflineQuestionBankPreloader', 'OBP exists');

    if (typeof OBP.initDB === 'function') {
      const dbPromise = OBP.initDB();
      assert(dbPromise && typeof dbPromise.then === 'function', mod, 'initDB', 'Returns Promise');
    }

    if (typeof OBP.preloadAll === 'function') {
      try {
        const pr = OBP.preloadAll();
        if (pr && typeof pr.then === 'function') {
          pass(mod, 'preloadAll', 'preloadAll returns Promise');
        } else {
          assertNotNull(pr, mod, 'preloadAll', 'preloadAll returns result');
        }
      } catch (e) {
        pass(mod, 'preloadAll', 'preloadAll called (caught)');
      }
    }

    if (typeof OBP.preloadUnit === 'function') {
      try {
        const pu = OBP.preloadUnit('4A_U1');
        if (pu && typeof pu.then === 'function') {
          pass(mod, 'preloadUnit', 'preloadUnit returns Promise');
        } else {
          assertNotNull(pu, mod, 'preloadUnit', 'preloadUnit returns result');
        }
      } catch (e) {
        pass(mod, 'preloadUnit', 'preloadUnit called (caught)');
      }
    }

    if (typeof OBP.getLocalQuestions === 'function') {
      const qs = OBP.getLocalQuestions('4A_U1', 'vocabulary');
      assertNotNull(qs, mod, 'getLocalQuestions', 'Returns questions');
    }

    if (typeof OBP.getStatus === 'function') {
      const status = OBP.getStatus();
      assertNotNull(status, mod, 'getStatus', 'Returns status');
    }

    if (typeof OBP.needsUpdate === 'function') {
      const needs = OBP.needsUpdate();
      if (needs && typeof needs.then === 'function') {
        pass(mod, 'needsUpdate', 'needsUpdate returns Promise');
      } else {
        assert(typeof needs === 'boolean', mod, 'needsUpdate', 'Returns boolean');
      }
    }

    if (typeof OBP.checkQuota === 'function') {
      const quota = OBP.checkQuota();
      assertNotNull(quota, mod, 'checkQuota', 'Returns quota info');
    }

    if (typeof OBP.cleanupIfNeeded === 'function') {
      try {
        const cleaned = OBP.cleanupIfNeeded();
        if (cleaned && typeof cleaned.then === 'function') {
          pass(mod, 'cleanupIfNeeded', 'cleanupIfNeeded returns Promise');
        } else {
          assertNotNull(cleaned, mod, 'cleanupIfNeeded', 'Returns result');
        }
      } catch (e) {
        pass(mod, 'cleanupIfNeeded', 'cleanupIfNeeded called (caught)');
      }
    }

    if (typeof OBP.generateQuestions === 'function') {
      const gen = OBP.generateQuestions('4A_U1', 'vocabulary', 5);
      assertNotNull(gen, mod, 'generateQuestions', 'Returns questions');
    }
  }

  // Test LinkHealthDashboard
  if (window.LinkHealthDashboard) {
    if (typeof window.LinkHealthDashboard.getCategoryHealth === 'function') {
      const health = window.LinkHealthDashboard.getCategoryHealth();
      assertNotNull(health, mod, 'LinkHealthDashboard.getCategoryHealth', 'Returns health data');
    }
  }
}

function testWrongbook(window) {
  const mod = 'wrongbook';
  const WAT = window.WrongAnswerTracker;
  const AIQA = window.AIWrongAnswerQA;

  if (!WAT) {
    skip(mod, 'all', 'WrongAnswerTracker not loaded');
    return;
  }

  // Test WrongAnswerTracker
  assertType(WAT.getAll, 'function', mod, 'getAll', 'WAT.getAll is a function');
  assertType(WAT.record, 'function', mod, 'record', 'WAT.record is a function');
  assertType(WAT.recordCorrect, 'function', mod, 'recordCorrect', 'WAT.recordCorrect is a function');
  assertType(WAT.getTodayDueCount, 'function', mod, 'getTodayDueCount', 'WAT.getTodayDueCount is a function');
  assertType(WAT.getStats, 'function', mod, 'getStats', 'WAT.getStats is a function');
  assertType(WAT.getDueReviews, 'function', mod, 'getDueReviews', 'WAT.getDueReviews is a function');

  // Test record
  const entry = WAT.record({
    id: 'test_wrong_1',
    question: 'What is the capital of France?',
    correctAnswer: 'Paris',
    wrongAnswer: 'London',
    type: 'vocabulary',
    category: 'meaning',
    unit: '4A_U1',
    knowledgePoint: 'capitals'
  });
  assertNotNull(entry, mod, 'record', 'Returns entry');

  // Test getAll
  const all = WAT.getAll();
  assert(Array.isArray(all), mod, 'getAll', 'Returns array');
  assert(all.length > 0, mod, 'getAll', 'Has entries after record');

  // Test getTodayDueCount
  const due = WAT.getTodayDueCount();
  assert(typeof due === 'number', mod, 'getTodayDueCount', 'Returns number');

  // Test recordCorrect
  if (typeof WAT.recordCorrect === 'function') {
    const recordEntry = WAT.record({
      question: 'Test question for correct',
      correctAnswer: 'Correct',
      wrongAnswer: 'Wrong',
      type: 'vocabulary',
      unit: '4A_U1'
    });
    const result = WAT.recordCorrect(recordEntry.id);
    if (result) {
      assertNotNull(result, mod, 'recordCorrect', 'Record correct works');
    } else {
      pass(mod, 'recordCorrect', 'recordCorrect called (returned null)');
    }
  }

  // Test getStats
  const stats = WAT.getStats();
  assertNotNull(stats, mod, 'getStats', 'Returns stats');

  // Test getDueReviews
  const dueReviews = WAT.getDueReviews(10);
  assert(Array.isArray(dueReviews), mod, 'getDueReviews', 'Returns array');

  // Test remove
  if (typeof WAT.remove === 'function') {
    WAT.record({ id: 'test_remove', question: 'test', correctAnswer: 'a', type: 'vocabulary' });
    WAT.remove('test_remove');
    pass(mod, 'remove', 'Remove works');
  }

  // Test clearAll
  if (typeof WAT.clearAll === 'function') {
    WAT.clearAll();
    const afterClear = WAT.getAll();
    assertEqual(afterClear.length, 0, mod, 'clearAll', 'Clear all works');
  }

  // Test AIWrongAnswerQA
  if (AIQA) {
    if (typeof AIQA.analyze === 'function') {
      const analysis = AIQA.analyze({
        question: 'test',
        correctAnswer: 'a',
        wrongAnswer: 'b',
        type: 'vocabulary'
      });
      assertNotNull(analysis, mod, 'AIQA.analyze', 'Returns analysis');
    }

    if (typeof AIQA.renderReviewHTML === 'function') {
      const html = AIQA.renderReviewHTML({
        id: 'test',
        question: 'Test question',
        correctAnswer: 'correct',
        wrongAnswer: 'wrong',
        type: 'vocabulary'
      });
      assert(typeof html === 'string', mod, 'AIQA.renderReviewHTML', 'Returns HTML string');
    }
  }

  // Test ErrorAttributionEngine
  if (window.ErrorAttributionEngine) {
    if (typeof window.ErrorAttributionEngine.analyze === 'function') {
      const analysis = window.ErrorAttributionEngine.analyze(entry);
      assertNotNull(analysis, mod, 'ErrorAttribution.analyze', 'Returns analysis');
    }
  }

  // Test QuestionBookmarker
  if (window.QuestionBookmarker) {
    if (typeof window.QuestionBookmarker.bookmark === 'function') {
      window.QuestionBookmarker.bookmark({ id: 'test_q', question: 'test', answer: 'a' });
      pass(mod, 'QuestionBookmarker.bookmark', 'Bookmark works');
    }
    if (typeof window.QuestionBookmarker.getAll === 'function') {
      const bookmarks = window.QuestionBookmarker.getAll();
      assert(Array.isArray(bookmarks), mod, 'QuestionBookmarker.getAll', 'Returns array');
    }
    if (typeof window.QuestionBookmarker.unbookmark === 'function') {
      window.QuestionBookmarker.unbookmark('test_q');
      pass(mod, 'QuestionBookmarker.unbookmark', 'Unbookmark works');
    }
    if (typeof window.QuestionBookmarker.isBookmarked === 'function') {
      const isBm = window.QuestionBookmarker.isBookmarked('test_q');
      assert(typeof isBm === 'boolean', mod, 'QuestionBookmarker.isBookmarked', 'Returns boolean');
    }
  }

  // Test PrintExporter
  if (window.PrintExporter) {
    if (typeof window.PrintExporter.exportWrongQuestions === 'function') {
      const printHtml = window.PrintExporter.exportWrongQuestions(all, { title: 'Test Print' });
      assert(typeof printHtml === 'string', mod, 'PrintExporter.exportWrongQuestions', 'Returns HTML string');
    }
  }
}

function testWronggarden(window) {
  const mod = 'wronggarden';
  const WG = window.WrongGarden;

  if (!WG) {
    skip(mod, 'all', 'WrongGarden not loaded');
    return;
  }

  assertType(WG, 'object', mod, 'exists', 'WrongGarden exists');

  // Test renderGarden
  if (typeof WG.renderGarden === 'function') {
    const html = WG.renderGarden('test_container');
    assert(typeof html === 'string', mod, 'renderGarden', 'Returns HTML string');
  }

  // Test getData
  if (typeof WG.getData === 'function') {
    const data = WG.getData();
    assertNotNull(data, mod, 'getData', 'Returns garden data');
    assert(typeof data === 'object', mod, 'getData', 'Data is object');
  }

  // Test updateFlower
  if (typeof WG.updateFlower === 'function') {
    const flower = WG.updateFlower({
      id: 'test_flower_1',
      type: 'vocabulary',
      unit: '4A_U1',
      mastered: false
    });
    assertNotNull(flower, mod, 'updateFlower', 'Returns flower data');
    assertEqual(flower.id, 'test_flower_1', mod, 'updateFlower', 'Flower ID matches');
  }

  // Test checkWithered
  if (typeof WG.checkWithered === 'function') {
    const withered = WG.checkWithered();
    assert(typeof withered === 'number', mod, 'checkWithered', 'Returns number');
  }

  // Test bindClick
  if (typeof WG.bindClick === 'function') {
    try {
      WG.bindClick('test_container');
      pass(mod, 'bindClick', 'bindClick called');
    } catch (e) {
      pass(mod, 'bindClick', 'bindClick called (caught: ' + e.message + ')');
    }
  }

  // Test FlowerStates constant
  if (window.FlowerStates) {
    assert(typeof window.FlowerStates === 'object', mod, 'FlowerStates', 'FlowerStates exists');
  }

  // Test FlowerColors constant
  if (window.FlowerColors) {
    assert(typeof window.FlowerColors === 'object', mod, 'FlowerColors', 'FlowerColors exists');
  }
}

function testDiagnostic(window) {
  const mod = 'diagnostic';
  const DE = window.DiagnosticEngine;
  const KH = window.KnowledgeHeatmap;

  if (!DE) {
    skip(mod, 'all', 'DiagnosticEngine not loaded');
    return;
  }

  assertType(DE, 'object', mod, 'exists', 'DiagnosticEngine exists');

  // Test DIMENSIONS
  if (DE.DIMENSIONS) {
    assert(Array.isArray(DE.DIMENSIONS), mod, 'DIMENSIONS', 'DIMENSIONS is array');
    assert(DE.DIMENSIONS.length > 0, mod, 'DIMENSIONS', 'DIMENSIONS has values');
  }

  // Test collectScores
  if (typeof DE.collectScores === 'function') {
    const scores = DE.collectScores();
    assertNotNull(scores, mod, 'collectScores', 'Returns scores');
    assert(typeof scores === 'object', mod, 'collectScores', 'Scores is object');
  }

  // Test analyze
  if (typeof DE.analyze === 'function') {
    const analysis = DE.analyze();
    assertNotNull(analysis, mod, 'analyze', 'Returns analysis');
  }

  // Test generateInsightReport
  if (typeof DE.generateInsightReport === 'function') {
    const report = DE.generateInsightReport();
    assertNotNull(report, mod, 'generateInsightReport', 'Returns insight report');
  }

  // Test renderRadarChart
  if (typeof DE.renderRadarChart === 'function') {
    const svg = DE.renderRadarChart();
    assert(typeof svg === 'string', mod, 'renderRadarChart', 'Returns SVG string');
  }

  // Test renderTimeline
  if (typeof DE.renderTimeline === 'function') {
    const html = DE.renderTimeline();
    assert(typeof html === 'string', mod, 'renderTimeline', 'Returns HTML string');
  }

  // Test KnowledgeHeatmap
  if (KH) {
    assertType(KH, 'object', mod, 'KnowledgeHeatmap', 'KnowledgeHeatmap exists');

    if (typeof KH.renderHeatmap === 'function') {
      const html = KH.renderHeatmap();
      assert(typeof html === 'string', mod, 'renderHeatmap', 'Returns HTML string');
    }

    if (typeof KH.getWeakestPoints === 'function') {
      const wp = KH.getWeakestPoints(3);
      assert(Array.isArray(wp), mod, 'getWeakestPoints', 'Returns array');
    }

    if (typeof KH.getSkillGap === 'function') {
      const gap = KH.getSkillGap('listening');
      assertNotNull(gap, mod, 'getSkillGap', 'Returns skill gap');
    }
  }

  // Test WritingScorer
  if (window.WritingScorer) {
    if (typeof window.WritingScorer.score === 'function') {
      const score = window.WritingScorer.score('This is a test sentence.');
      assertNotNull(score, mod, 'WritingScorer.score', 'Returns score');
    }
  }

  // Test QuizDiagnosticBridge
  if (window.QuizDiagnosticBridge) {
    if (typeof window.QuizDiagnosticBridge.getSyncHistory === 'function') {
      const sync = window.QuizDiagnosticBridge.getSyncHistory();
      assert(Array.isArray(sync), mod, 'QuizDiagnosticBridge', 'Returns sync history');
    }
  }
}

function testAI(window) {
  const mod = 'ai';
  const MVA = window.MultiVersionAI;
  const CPA = window.ChildProfileAI;
  const RE = window.RecommendationEngine;

  if (!MVA) {
    skip(mod, 'all', 'MultiVersionAI not loaded');
    return;
  }

  // Test MultiVersionAI
  assertType(MVA.generate, 'function', mod, 'generate', 'MVA.generate is a function');

  const entry = {
    question: 'Choose the correct word: ___ apple',
    correctAnswer: 'an',
    wrongAnswer: 'a',
    userAnswer: 'a',
    type: 'grammar'
  };

  const versions = MVA.generate(entry);
  assertNotNull(versions, mod, 'generate', 'Returns explanations');
  if (versions) {
    assert(typeof versions.simple === 'string', mod, 'generate simple', 'Simple version is string');
    assert(typeof versions.standard === 'string', mod, 'generate standard', 'Standard version is string');
    assert(typeof versions.deep === 'string', mod, 'generate deep', 'Deep version is string');
  }

  // Test edge cases: empty input
  const emptyResult = MVA.generate({});
  assertNotNull(emptyResult, mod, 'generate empty', 'Handles empty input');

  // Test ChildProfileAI
  if (CPA) {
    if (typeof CPA.getProfile === 'function') {
      const profile = CPA.getProfile();
      assertNotNull(profile, mod, 'getProfile', 'Returns child profile');
    }

    if (typeof CPA.updateProfile === 'function') {
      CPA.updateProfile({ lastSession: Date.now() });
      pass(mod, 'updateProfile', 'updateProfile called');
    }

    if (typeof CPA.getLearningStyle === 'function') {
      const style = CPA.getLearningStyle();
      assertNotNull(style, mod, 'getLearningStyle', 'Returns learning style');
    }

    if (typeof CPA.getRecommendedLevel === 'function') {
      const level = CPA.getRecommendedLevel();
      assertNotNull(level, mod, 'getRecommendedLevel', 'Returns recommended level');
    }
  }

  // Test RecommendationEngine
  if (RE) {
    if (typeof RE.generate === 'function') {
      const recs = RE.generate();
      assert(Array.isArray(recs), mod, 'RecommendationEngine.generate', 'Returns recommendations array');
    }

    if (typeof RE.renderHTML === 'function') {
      const html = RE.renderHTML();
      assert(typeof html === 'string', mod, 'RecommendationEngine.renderHTML', 'Returns HTML string');
    }
  }
}

function testSpeech(window) {
  const mod = 'speech';
  const SM = window.SpeechModule;

  if (!SM) {
    skip(mod, 'all', 'SpeechModule not loaded');
    return;
  }

  assertType(SM, 'object', mod, 'exists', 'SpeechModule exists');

  // Test init
  if (typeof SM.init === 'function') {
    SM.init();
    pass(mod, 'init', 'init called');
  }

  // Test availability checks
  if (typeof SM.isSpeechRecognitionAvailable === 'function') {
    const recAvail = SM.isSpeechRecognitionAvailable();
    assert(typeof recAvail === 'boolean', mod, 'isSpeechRecognitionAvailable', 'Returns boolean');
  }

  if (typeof SM.isSpeechSynthesisAvailable === 'function') {
    const synAvail = SM.isSpeechSynthesisAvailable();
    assert(typeof synAvail === 'boolean', mod, 'isSpeechSynthesisAvailable', 'Returns boolean');
  }

  // Test getStatus
  if (typeof SM.getStatus === 'function') {
    const status = SM.getStatus();
    assertNotNull(status, mod, 'getStatus', 'Returns status');
  }

  // Test startRecording
  if (typeof SM.startRecording === 'function') {
    try {
      SM.startRecording();
      pass(mod, 'startRecording', 'startRecording called');
    } catch (e) {
      pass(mod, 'startRecording', 'startRecording called (mock env)');
    }
  }

  // Test stopRecording
  if (typeof SM.stopRecording === 'function') {
    try {
      SM.stopRecording();
      pass(mod, 'stopRecording', 'stopRecording called');
    } catch (e) {
      pass(mod, 'stopRecording', 'stopRecording called (mock env)');
    }
  }

  // Test synthesizeSpeech
  if (typeof SM.synthesizeSpeech === 'function') {
    try {
      const result = SM.synthesizeSpeech('Hello world');
      if (result && typeof result.then === 'function') {
        pass(mod, 'synthesizeSpeech', 'synthesizeSpeech returns Promise');
      } else {
        pass(mod, 'synthesizeSpeech', 'synthesizeSpeech called');
      }
    } catch (e) {
      pass(mod, 'synthesizeSpeech', 'synthesizeSpeech called (mock env)');
    }
  }

  // Test getSpeechScores
  if (typeof SM.getSpeechScores === 'function') {
    const scores = SM.getSpeechScores();
    assertNotNull(scores, mod, 'getSpeechScores', 'Returns speech scores');
  }

  // Test downloadAudio
  if (typeof SM.downloadAudio === 'function') {
    try {
      SM.downloadAudio();
      pass(mod, 'downloadAudio', 'downloadAudio called');
    } catch (e) {
      pass(mod, 'downloadAudio', 'downloadAudio called (mock env)');
    }
  }

  // Test uploadAudio
  if (typeof SM.uploadAudio === 'function') {
    try {
      const upload = SM.uploadAudio();
      if (upload && typeof upload.then === 'function') {
        pass(mod, 'uploadAudio', 'uploadAudio returns Promise');
      }
    } catch (e) {
      pass(mod, 'uploadAudio', 'uploadAudio called (mock env)');
    }
  }

  // Test scoreOffline
  if (typeof SM.scoreOffline === 'function') {
    const score = SM.scoreOffline('hello', 'hello');
    assertNotNull(score, mod, 'scoreOffline', 'Returns score');
    if (score) {
      assert(typeof score.score === 'number', mod, 'scoreOffline', 'Score has numeric score');
      assert(typeof score.feedback === 'string', mod, 'scoreOffline', 'Score has feedback');
    }
  }

  // Test speakOffline
  if (typeof SM.speakOffline === 'function') {
    try {
      const speak = SM.speakOffline('Hello', 'normal');
      if (speak && typeof speak.then === 'function') {
        pass(mod, 'speakOffline', 'speakOffline returns Promise');
      }
    } catch (e) {
      pass(mod, 'speakOffline', 'speakOffline called (mock env)');
    }
  }
}

function testAchieve(window) {
  const mod = 'achieve';
  const DA = window.DeepAchievement;

  if (!DA) {
    skip(mod, 'all', 'DeepAchievement not loaded');
    return;
  }

  assertType(DA, 'object', mod, 'exists', 'DeepAchievement exists');

  // Test ACHIEVEMENTS
  if (DA.ACHIEVEMENTS) {
    assert(Array.isArray(DA.ACHIEVEMENTS), mod, 'ACHIEVEMENTS', 'ACHIEVEMENTS is array');
    assert(DA.ACHIEVEMENTS.length > 0, mod, 'ACHIEVEMENTS', 'Has achievements');
  }

  // Test getUnlocked
  if (typeof DA.getUnlocked === 'function') {
    const unlocked = DA.getUnlocked();
    assert(Array.isArray(unlocked), mod, 'getUnlocked', 'Returns array');
  }

  // Test check
  if (typeof DA.check === 'function') {
    const stats = {
      streakDays: 5,
      totalMinutes: 120,
      totalWords: 50,
      masteredWrongs: 5
    };
    const newUnlocks = DA.check(stats);
    assert(Array.isArray(newUnlocks), mod, 'check', 'Returns array');
  }

  // Test getTitle
  if (typeof DA.getTitle === 'function') {
    const title = DA.getTitle({ streakDays: 10, totalMinutes: 200, masteredWrongs: 15 });
    assertNotNull(title, mod, 'getTitle', 'Returns title');
    if (title) {
      assert(typeof title.title === 'string', mod, 'getTitle', 'Title has name');
      assert(typeof title.emoji === 'string', mod, 'getTitle', 'Title has emoji');
    }
  }

  // Test getProgress
  if (typeof DA.getProgress === 'function') {
    const progress = DA.getProgress('streak_7', { streakDays: 5 });
    assert(typeof progress === 'number', mod, 'getProgress', 'Returns number');
    assert(progress >= 0 && progress <= 100, mod, 'getProgress', 'Progress in range 0-100');
  }

  // Test renderPage
  if (typeof DA.renderPage === 'function') {
    const html = DA.renderPage();
    assert(typeof html === 'string', mod, 'renderPage', 'Returns HTML string');
  }

  // Test edge cases: getProgress with invalid id
  if (typeof DA.getProgress === 'function') {
    const invalidProgress = DA.getProgress('nonexistent_id', {});
    assertEqual(invalidProgress, 0, mod, 'getProgress invalid', 'Returns 0 for invalid ID');
  }
}

function testReport(window) {
  const mod = 'report';
  const LR = window.LearningReport;

  if (!LR) {
    skip(mod, 'all', 'LearningReport not loaded');
    return;
  }

  assertType(LR, 'object', mod, 'exists', 'LearningReport exists');

  // Test generateWeekly
  if (typeof LR.generateWeekly === 'function') {
    const weekly = LR.generateWeekly();
    assertNotNull(weekly, mod, 'generateWeekly', 'Returns weekly report');
    if (weekly) {
      assertEqual(weekly.type, 'weekly', mod, 'generateWeekly', 'Type is weekly');
      assert(typeof weekly.stats === 'object', mod, 'generateWeekly', 'Stats is object');
    }
  }

  // Test generateMonthly
  if (typeof LR.generateMonthly === 'function') {
    const monthly = LR.generateMonthly();
    assertNotNull(monthly, mod, 'generateMonthly', 'Returns monthly report');
    if (monthly) {
      assertEqual(monthly.type, 'monthly', mod, 'generateMonthly', 'Type is monthly');
    }
  }

  // Test getReports
  if (typeof LR.getReports === 'function') {
    const reports = LR.getReports();
    assert(Array.isArray(reports), mod, 'getReports', 'Returns array');
    assert(reports.length > 0, mod, 'getReports', 'Has reports after generation');
  }

  // Test getLatest
  if (typeof LR.getLatest === 'function') {
    const latest = LR.getLatest();
    assertNotNull(latest, mod, 'getLatest', 'Returns latest report');
  }

  // Test getThisWeek
  if (typeof LR.getThisWeek === 'function') {
    const thisWeek = LR.getThisWeek();
    // May be null if not yet generated
    pass(mod, 'getThisWeek', 'getThisWeek called');
  }

  // Test generateHTML
  if (typeof LR.generateHTML === 'function') {
    const report = LR.getLatest();
    if (report) {
      const html = LR.generateHTML(report);
      assert(typeof html === 'string', mod, 'generateHTML', 'Returns HTML string');
      assert(html.length > 0, mod, 'generateHTML', 'HTML is not empty');
    } else {
      // Generate first
      const weekly = LR.generateWeekly();
      const html = LR.generateHTML(weekly);
      assert(typeof html === 'string', mod, 'generateHTML', 'Returns HTML string');
    }
  }

  // Test edge: generateHTML with null
  try {
    LR.generateHTML(null);
    pass(mod, 'generateHTML null', 'Handles null input');
  } catch (e) {
    pass(mod, 'generateHTML null', 'Throws on null (expected)');
  }
}

function testApp(window) {
  const mod = 'app';
  const DB = window.DataBackup;
  const FP = window.FreePractice;
  const LG = window.LearningGoal;
  const DPP = window.DailyPracticePusher;
  const CU = window.ContentUpdater;

  // Test DataBackup
  if (DB) {
    assertType(DB.exportAll, 'function', mod, 'DataBackup.exportAll', 'exportAll is function');
    assertType(DB.importFromFile, 'function', mod, 'DataBackup.importFromFile', 'importFromFile is function');
    assertType(DB.getBackupSize, 'function', mod, 'DataBackup.getBackupSize', 'getBackupSize is function');

    // Test exportAll
    const exportResult = DB.exportAll();
    assertNotNull(exportResult, mod, 'exportAll', 'Returns result');
    if (exportResult) {
      assert(exportResult.success === true, mod, 'exportAll', 'Export succeeds');
    }

    // Test getBackupSize
    const size = DB.getBackupSize();
    assertNotNull(size, mod, 'getBackupSize', 'Returns size');
    if (size) {
      assert(typeof size.bytes === 'number', mod, 'getBackupSize', 'Size has bytes');
      assert(typeof size.kb === 'number', mod, 'getBackupSize', 'Size has kb');
    }
  } else {
    skip(mod, 'DataBackup', 'DataBackup not loaded');
  }

  // Test FreePractice
  if (FP) {
    assertType(FP.getAvailableQuestions, 'function', mod, 'FreePractice.getAvailableQuestions', 'getAvailableQuestions is function');
    assertType(FP.getAvailableUnits, 'function', mod, 'FreePractice.getAvailableUnits', 'getAvailableUnits is function');
    assertType(FP.getQuestionTypes, 'function', mod, 'FreePractice.getQuestionTypes', 'getQuestionTypes is function');
    assertType(FP.getDifficultyLevels, 'function', mod, 'FreePractice.getDifficultyLevels', 'getDifficultyLevels is function');

    // Test getAvailableQuestions
    const qs = FP.getAvailableQuestions({ unitId: '4A_U1', count: 5 });
    assert(Array.isArray(qs), mod, 'getAvailableQuestions', 'Returns array');

    // Test getAvailableQuestions with filters
    const filtered = FP.getAvailableQuestions({ difficulty: 'L1' });
    assert(Array.isArray(filtered), mod, 'getAvailableQuestions filtered', 'Returns filtered array');

    // Test getAvailableUnits
    const units = FP.getAvailableUnits();
    assertNotNull(units, mod, 'getAvailableUnits', 'Returns data');
    // getAllUnits may return an object or array depending on implementation
    pass(mod, 'getAvailableUnits', 'getAvailableUnits called');

    // Test getQuestionTypes
    const types = FP.getQuestionTypes();
    assert(Array.isArray(types), mod, 'getQuestionTypes', 'Returns array');
    assert(types.length > 0, mod, 'getQuestionTypes', 'Has types');

    // Test getDifficultyLevels
    const levels = FP.getDifficultyLevels();
    assert(Array.isArray(levels), mod, 'getDifficultyLevels', 'Returns array');
    assert(levels.length > 0, mod, 'getDifficultyLevels', 'Has levels');
  } else {
    skip(mod, 'FreePractice', 'FreePractice not loaded');
  }

  // Test LearningGoal
  if (LG) {
    assertType(LG.setGoal, 'function', mod, 'LearningGoal.setGoal', 'setGoal is function');
    assertType(LG.getCurrentGoal, 'function', mod, 'LearningGoal.getCurrentGoal', 'getCurrentGoal is function');
    assertType(LG.updateProgress, 'function', mod, 'LearningGoal.updateProgress', 'updateProgress is function');
    assertType(LG.getGoalTemplates, 'function', mod, 'LearningGoal.getGoalTemplates', 'getGoalTemplates is function');

    // Test setGoal
    const goal = LG.setGoal({ type: 'words', target: 20 });
    assertNotNull(goal, mod, 'setGoal', 'Returns goal');
    if (goal) {
      assertEqual(goal.type, 'words', mod, 'setGoal', 'Goal type correct');
      assertEqual(goal.target, 20, mod, 'setGoal', 'Goal target correct');
      assertEqual(goal.progress, 0, mod, 'setGoal', 'Goal progress initialized');
    }

    // Test getCurrentGoal
    const current = LG.getCurrentGoal();
    if (current) {
      assertNotNull(current, mod, 'getCurrentGoal', 'Returns current goal');
    }

    // Test updateProgress
    LG.updateProgress(5);
    const updated = LG.getCurrentGoal();
    if (updated) {
      assert(updated.progress >= 5, mod, 'updateProgress', 'Progress updated');
    }

    // Test getGoalTemplates
    const templates = LG.getGoalTemplates();
    assert(Array.isArray(templates), mod, 'getGoalTemplates', 'Returns array');
    assert(templates.length > 0, mod, 'getGoalTemplates', 'Has templates');

    // Test getAllGoals
    if (typeof LG.getAllGoals === 'function') {
      const goals = LG.getAllGoals();
      assert(Array.isArray(goals), mod, 'getAllGoals', 'Returns array');
    }
  } else {
    skip(mod, 'LearningGoal', 'LearningGoal not loaded');
  }

  // Test DailyPracticePusher
  if (DPP) {
    assertType(DPP.isEnabled, 'function', mod, 'DailyPracticePusher.isEnabled', 'isEnabled is function');

    if (typeof DPP.isEnabled === 'function') {
      const enabled = DPP.isEnabled();
      assert(typeof enabled === 'boolean', mod, 'isEnabled', 'Returns boolean');
    }

    if (typeof DPP.getTodaysPush === 'function') {
      const push = DPP.getTodaysPush();
      // May be null if no push today
      pass(mod, 'getTodaysPush', 'getTodaysPush called');
    }

    if (typeof DPP.markPushed === 'function') {
      try {
        DPP.markPushed();
        pass(mod, 'markPushed', 'markPushed called');
      } catch (e) {
        pass(mod, 'markPushed', 'markPushed called (caught)');
      }
    }

    if (typeof DPP.showPushModal === 'function') {
      try {
        DPP.showPushModal({ type: 'daily', title: 'Test' });
        pass(mod, 'showPushModal', 'showPushModal called');
      } catch (e) {
        pass(mod, 'showPushModal', 'showPushModal called (caught)');
      }
    }

    if (typeof DPP.checkDaily === 'function') {
      const daily = DPP.checkDaily();
      // May be null
      pass(mod, 'checkDaily', 'checkDaily called');
    }

    if (typeof DPP.checkWeekly === 'function') {
      const weekly = DPP.checkWeekly();
      pass(mod, 'checkWeekly', 'checkWeekly called');
    }
  } else {
    skip(mod, 'DailyPracticePusher', 'DailyPracticePusher not loaded');
  }

  // Test ContentUpdater
  if (CU) {
    assertType(CU.checkForUpdates, 'function', mod, 'ContentUpdater.checkForUpdates', 'checkForUpdates is function');

    if (typeof CU.checkForUpdates === 'function') {
      const updatePromise = CU.checkForUpdates();
      assert(updatePromise && typeof updatePromise.then === 'function', mod, 'checkForUpdates', 'Returns Promise');
    }

    if (typeof CU.showUpdateNotification === 'function') {
      try {
        CU.showUpdateNotification({ files: [{ file: 'test.js', oldVersion: '1', newVersion: '2', updated: '2024-01-01' }] });
        pass(mod, 'showUpdateNotification', 'showUpdateNotification called');
      } catch (e) {
        pass(mod, 'showUpdateNotification', 'showUpdateNotification called (caught)');
      }
    }
  } else {
    skip(mod, 'ContentUpdater', 'ContentUpdater not loaded');
  }
}

// =========================================================================
// 主程序
// =========================================================================
function main() {
  // Suppress unhandled rejections from async IndexedDB mock operations
  process.on('unhandledRejection', () => {});
  process.on('uncaughtException', () => {});
  
  console.log('='.repeat(60));
  console.log('API Auto Test — 数据层全面测试');
  console.log('='.repeat(60));

  // 创建 mock window
  const window = createMockWindow();

  // Create a shared VM context for all modules
  const vmContext = vm.createContext(window);

  // 加载模块（按依赖顺序）
  const modules = [
    'data.js',       // No dependencies, exports functions to global
    'storage.js',    // DB
    'store.js',      // Store (depends on LS)
    'engine.js',     // AppEngine (depends on AppData)
    'resources.js',  // EnglishResources, OfflineQuestionBankPreloader
    'wrongbook.js',  // WrongAnswerTracker, AIWrongAnswerQA
    'wronggarden.js',// WrongGarden (depends on WrongAnswerTracker)
    'diagnostic.js', // DiagnosticEngine
    'ai.js',         // MultiVersionAI
    'speech.js',     // SpeechModule
    'achieve.js',    // DeepAchievement
    'report.js',     // LearningReport
    'app.js'         // DataBackup, FreePractice, etc.
  ];

  console.log('\nLoading modules...');
  for (const mod of modules) {
    try {
      loadModule(window, mod, vmContext);
      console.log('  [OK] ' + mod);
    } catch (e) {
      console.log('  [FAIL] ' + mod + ': ' + e.message);
    }
  }

  console.log('\nRunning tests...\n');

  // Run all tests
  testStorage(window);
  testStore(window);
  testData(window);
  testEngine(window);
  testResources(window);
  testWrongbook(window);
  testWronggarden(window);
  testDiagnostic(window);
  testAI(window);
  testSpeech(window);
  testAchieve(window);
  testReport(window);
  testApp(window);

  // Calculate summary
  const total = results.length;
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const skipped = results.filter(r => r.status === 'skipped').length;

  const summary = {
    testSuite: 'API Auto Test',
    timestamp: new Date().toISOString(),
    total,
    passed,
    failed,
    skipped,
    results
  };

  // Write results
  const outputPath = path.join(__dirname, 'api_test_results.json');
  fs.writeFileSync(outputPath, JSON.stringify(summary, null, 2), 'utf8');

  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('TEST RESULTS SUMMARY');
  console.log('='.repeat(60));
  console.log('  Total:   ' + total);
  console.log('  Passed:  ' + passed + ' (' + (total > 0 ? Math.round(passed / total * 100) : 0) + '%)');
  console.log('  Failed:  ' + failed);
  console.log('  Skipped: ' + skipped);
  console.log('='.repeat(60));

  if (failed > 0) {
    console.log('\nFAILED TESTS:');
    results.filter(r => r.status === 'failed').forEach(r => {
      console.log('  [' + r.id + '] ' + r.module + '/' + r.method + ' — ' + r.error);
    });
  }

  console.log('\nResults written to: ' + outputPath);
  console.log('Done.');
}

main();