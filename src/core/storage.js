(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const DB_NAME = 'uq_universal_quiz_v1';
  const DB_VER = 1;
  const LS_PREFIX = 'uq_v1_';

  const DEFAULT_PREFS = {
    theme: 'light',
    fontStyle: 'serif',          // 'serif' | 'sans'
    soundEnabled: false,
    splashEnabled: true,
    particlesEnabled: true,
    defaultExpMode: 'brief',     // 'brief' | 'teach'
    viewMode: 'focus',           // 'focus' | 'list'
    autoNext: true,
    streakEnabled: true,
    streakTarget: 2,
    cooldownSec: 600,
    pinStubbornWrong: true,
    imgAlwaysShow: false,
    clozeMode: true,             // true: 仅遮采分点; false: 整段遮罩
    lastCourseId: '',
    sidebarOpen: true,
    unsyncedOps: 0
  };

  function probeLocalStorage() {
    try {
      const k = '__uq_probe__';
      global.localStorage.setItem(k, '1');
      global.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function openIdb() {
    return new Promise((resolve) => {
      try {
        if (!global.indexedDB) return resolve(null);
        const req = global.indexedDB.open(DB_NAME, DB_VER);
        let settled = false;
        const done = (db) => { if (!settled) { settled = true; resolve(db); } };
        const timer = setTimeout(() => done(null), 1500);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains('courses')) db.createObjectStore('courses', { keyPath: 'courseId' });
          if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'courseId' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        };
        req.onsuccess = function () { clearTimeout(timer); done(req.result); };
        req.onerror = function () { clearTimeout(timer); done(null); };
        req.onblocked = function () { clearTimeout(timer); done(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  function idbOp(db, store, mode, fn) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(store, mode);
        const os = tx.objectStore(store);
        const req = fn(os);
        if (req) {
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        } else {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        }
      } catch (e) {
        reject(e);
      }
    });
  }

  function createStorageAdapter() {
    let bridge = null;
    let bridgeInfo = { dataDir: '', isCustomDir: false };
    let db = null;
    let lsOk = probeLocalStorage();
    let backend = 'memory';
    const memCourses = new Map();
    const memProgress = new Map();
    let memPrefs = Object.assign({}, DEFAULT_PREFS);

    async function init() {
      if (global.__QUIZ_BRIDGE__ && typeof global.__QUIZ_BRIDGE__.kvGet === 'function') {
        try {
          const b = global.__QUIZ_BRIDGE__;
          const info = (typeof b.init === 'function') ? await b.init() : {};
          bridge = b;
          bridgeInfo = {
            dataDir: (info && info.dataDir) || '',
            isCustomDir: !!(info && info.isCustomDir)
          };
          backend = b.platform || 'native-bridge';
          return getBackendInfo();
        } catch (e) {
          bridge = null;
        }
      }

      db = await openIdb();
      if (db) {
        backend = 'indexeddb';
      } else if (lsOk) {
        backend = 'localstorage';
      } else {
        backend = 'memory';
      }
      return getBackendInfo();
    }

    function resetRuntimeCachesForDirChange(newInfo) {
      if (newInfo) {
        bridgeInfo = {
          dataDir: newInfo.dataDir || '',
          isCustomDir: !!newInfo.isCustomDir
        };
      }
      memProgress.clear();
      memPrefs = Object.assign({}, DEFAULT_PREFS);
      // Keep only builtin courses in memory; custom courses reload from new dataDir
      Array.from(memCourses.entries()).forEach(([cid, entry]) => {
        if (!entry || !entry.isBuiltin) memCourses.delete(cid);
      });
    }

    function summarize(pack, isBuiltin) {
      const m = pack.courseMeta || {};
      return {
        courseId: m.courseId,
        title: m.title || m.courseId,
        subtitle: m.subtitle || '',
        version: m.version || '1.0',
        questionCount: Array.isArray(pack.questions) ? pack.questions.length : 0,
        isBuiltin: !!isBuiltin,
        importedAt: pack._importedAt || 0
      };
    }

    async function saveCourse(pack, isBuiltin) {
      const cid = pack.courseMeta.courseId;
      const entry = { courseId: cid, pack, isBuiltin: !!isBuiltin, importedAt: Date.now() };
      memCourses.set(cid, entry);
      if (bridge) {
        // Builtin packs are already embedded inside app bundle: skip redundant disk copy
        if (!isBuiltin) {
          try {
            await bridge.kvSet('courses/' + cid, JSON.stringify(entry));
          } catch (e) {}
        }
        return summarize(pack, isBuiltin);
      }
      if (db) {
        try { await idbOp(db, 'courses', 'readwrite', os => os.put(entry)); } catch (e) {}
      }
      return summarize(pack, isBuiltin);
    }

    async function listCourses() {
      const map = new Map();
      memCourses.forEach((v, k) => map.set(k, summarize(v.pack, v.isBuiltin)));
      if (bridge) {
        try {
          const keys = await bridge.kvListPrefix('courses/');
          for (let i = 0; i < keys.length; i++) {
            const raw = await bridge.kvGet(keys[i]);
            if (!raw) continue;
            const entry = JSON.parse(raw);
            if (entry && entry.courseId && entry.pack) {
              if (!map.has(entry.courseId)) memCourses.set(entry.courseId, entry);
              map.set(entry.courseId, summarize(entry.pack, entry.isBuiltin));
            }
          }
        } catch (e) {}
        return Array.from(map.values());
      }
      if (db) {
        try {
          const rows = await idbOp(db, 'courses', 'readonly', os => os.getAll());
          (rows || []).forEach(v => {
            if (v && v.courseId && v.pack) {
              if (!map.has(v.courseId)) memCourses.set(v.courseId, v);
              map.set(v.courseId, summarize(v.pack, v.isBuiltin));
            }
          });
        } catch (e) {}
      }
      return Array.from(map.values());
    }

    async function loadCourse(courseId) {
      if (memCourses.has(courseId)) return memCourses.get(courseId).pack;
      if (bridge) {
        try {
          const raw = await bridge.kvGet('courses/' + courseId);
          if (raw) {
            const entry = JSON.parse(raw);
            if (entry && entry.pack) {
              memCourses.set(courseId, entry);
              return entry.pack;
            }
          }
        } catch (e) {}
        return null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'courses', 'readonly', os => os.get(courseId));
          if (row && row.pack) {
            memCourses.set(courseId, row);
            return row.pack;
          }
        } catch (e) {}
      }
      return null;
    }

    async function deleteCourse(courseId) {
      const entry = memCourses.get(courseId);
      if (entry && entry.isBuiltin) throw new Error('不能删除内置默认课程');
      memCourses.delete(courseId);
      memProgress.delete(courseId);
      if (bridge) {
        try { await bridge.kvDelete('courses/' + courseId); } catch (e) {}
        try { await bridge.kvDelete('progress/' + courseId); } catch (e) {}
        return;
      }
      if (db) {
        try { await idbOp(db, 'courses', 'readwrite', os => os.delete(courseId)); } catch (e) {}
        try { await idbOp(db, 'progress', 'readwrite', os => os.delete(courseId)); } catch (e) {}
      }
      if (lsOk) {
        try { global.localStorage.removeItem(LS_PREFIX + 'prog_' + courseId); } catch (e) {}
      }
    }

    async function loadProgress(courseId) {
      if (bridge) {
        try {
          const raw = await bridge.kvGet('progress/' + courseId);
          if (raw) {
            const parsed = JSON.parse(raw);
            memProgress.set(courseId, parsed);
            return parsed;
          }
        } catch (e) {}
        return memProgress.get(courseId) || null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'progress', 'readonly', os => os.get(courseId));
          if (row && row.data) { memProgress.set(courseId, row.data); return row.data; }
        } catch (e) {}
      }
      if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'prog_' + courseId);
          if (raw) {
            const parsed = JSON.parse(raw);
            memProgress.set(courseId, parsed);
            return parsed;
          }
        } catch (e) {}
      }
      return memProgress.get(courseId) || null;
    }

    async function saveProgress(courseId, progress) {
      memProgress.set(courseId, progress);
      if (bridge) {
        try { await bridge.kvSet('progress/' + courseId, JSON.stringify(progress)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'prog_' + courseId, JSON.stringify(progress)); } catch (e) { lsOk = false; }
      }
      if (db) {
        try { await idbOp(db, 'progress', 'readwrite', os => os.put({ courseId, data: progress })); } catch (e) {}
      }
    }

    async function loadGlobalPrefs() {
      let saved = null;
      if (bridge) {
        try {
          const raw = await bridge.kvGet('meta/prefs');
          if (raw) saved = JSON.parse(raw);
        } catch (e) {}
      } else {
        if (db) {
          try {
            const row = await idbOp(db, 'meta', 'readonly', os => os.get('prefs'));
            if (row && row.value) saved = row.value;
          } catch (e) {}
        }
        if (!saved && lsOk) {
          try {
            const raw = global.localStorage.getItem(LS_PREFIX + 'prefs');
            if (raw) saved = JSON.parse(raw);
          } catch (e) {}
        }
      }
      if (!saved && global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
        memPrefs.theme = 'dark';
      }
      if (saved && typeof saved === 'object') {
        memPrefs = Object.assign({}, DEFAULT_PREFS, saved);
      }
      return Object.assign({}, memPrefs);
    }

    async function saveGlobalPrefs(prefs) {
      memPrefs = Object.assign({}, DEFAULT_PREFS, prefs);
      if (bridge) {
        try { await bridge.kvSet('meta/prefs', JSON.stringify(memPrefs)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'prefs', JSON.stringify(memPrefs)); } catch (e) {}
      }
      if (db) {
        try { await idbOp(db, 'meta', 'readwrite', os => os.put({ key: 'prefs', value: memPrefs })); } catch (e) {}
      }
    }

    function getBackendInfo() {
      return {
        backend,
        lsOk,
        idbOk: !!db,
        dataDir: bridgeInfo.dataDir || '',
        isCustomDir: !!bridgeInfo.isCustomDir,
        capabilities: bridge && bridge.capabilities
          ? Object.assign({}, bridge.capabilities)
          : { canPickNativeFile: false, canSaveNativeFile: false, canChooseDataDir: false }
      };
    }

    function getBridge() {
      return bridge;
    }

    return {
      init,
      resetRuntimeCachesForDirChange,
      saveCourse,
      listCourses,
      loadCourse,
      deleteCourse,
      loadProgress,
      saveProgress,
      loadGlobalPrefs,
      saveGlobalPrefs,
      getBackendInfo,
      getBridge,
      DEFAULT_PREFS
    };
  }

  UQ.storage = { createStorageAdapter, DEFAULT_PREFS };
})(window);
