(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const DB_NAME = 'uq_universal_quiz_v1';
  const DB_VER = 1;
  const LS_PREFIX = 'uq_v1_';

  const DEFAULT_EXAM_SCHEDULES = {
    'hvi-2026': { date: '2026-12-29', time: '18:00', endTime: '19:40', location: '西-新J407' },
    'ps-2026': { date: '2026-12-28', time: '18:00', endTime: '19:40', location: '西-新J409' },
    'em-2026': { date: '2027-01-05', time: '10:10', endTime: '11:50', location: '西-新H507' }
  };

  const DEFAULT_PREFS = {
    theme: 'light',
    fontStyle: 'serif',          // 'serif' | 'sans'
    fontSize: 'normal',          // 'compact' | 'normal' | 'large'
    soundEnabled: false,
    splashEnabled: true,
    particlesEnabled: true,
    defaultExpMode: 'brief',     // 'brief' | 'teach'
    viewMode: 'focus',           // 'focus' | 'list'
    autoNext: true,
    loopQuiz: false,
    listExpFold: true,
    streakEnabled: true,
    streakTarget: 2,
    cooldownSec: 600,
    pinStubbornWrong: true,
    imgAlwaysShow: false,
    clozeMode: true,             // true: 仅遮采分点; false: 整段遮罩
    lastCourseId: '',
    sidebarOpen: true,
    unsyncedOps: 0,
    modelWireframe: true,
    typingTrailEnabled: true,
    campusMode: (global.__DEFAULT_CAMPUS_MODE__ === 'generic') ? 'generic' : 'hrbust', // 'hrbust' | 'generic'
    schoolName: '',
    ambientBgEnabled: true,
    hapticEnabled: true,
    hiddenBuiltinIds: [],
    deletedBuiltinIds: [],
    customTimetable: [],
    customOverrides: [],
    todos: [],
    semesterStartMonday: '',
    customExams: [],
    examSchedules: {},
    exemptTopicsByCourse: {},
    dailyTotals: {},
    recentSearches: [],
    printWithExp: true,
    askCopyMode: 'prompt',       // 'prompt' | 'plain'
    skippedUpdateVersion: '',
    lastUpdateCheckAt: 0
  };

  function normTodoItem(it) {
    if (!it || typeof it !== 'object') return null;
    const title = typeof it.title === 'string' ? it.title.trim().slice(0, 80) : '';
    if (!title) return null;
    return {
      id: typeof it.id === 'string' && it.id.trim() ? it.id.trim() : ('td_' + Math.random().toString(36).slice(2, 10)),
      title,
      dueDate: typeof it.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.dueDate.trim()) ? it.dueDate.trim() : '',
      dueTime: typeof it.dueTime === 'string' && /^\d{1,2}:\d{2}$/.test(it.dueTime.trim()) ? it.dueTime.trim() : '',
      courseName: typeof it.courseName === 'string' ? it.courseName.trim().slice(0, 40) : '',
      done: !!it.done,
      doneAt: Number(it.doneAt) || 0,
      createdAt: Number(it.createdAt) || Date.now()
    };
  }

  function normOverrideItem(ov) {
    if (!ov || typeof ov !== 'object') return null;
    const week = parseInt(ov.week, 10);
    const dayIdx = parseInt(ov.dayIdx, 10);
    const periodIdx = parseInt(ov.periodIdx, 10);
    if (!week || week < 1 || week > 30) return null;
    if (isNaN(dayIdx) || dayIdx < 0 || dayIdx > 6) return null;
    if (isNaN(periodIdx) || periodIdx < 0 || periodIdx > 5) return null;
    const action = (ov.action === 'cancel' || ov.action === 'replace') ? ov.action : 'add';
    return {
      id: typeof ov.id === 'string' && ov.id.trim() ? ov.id.trim() : ('ov_' + Math.random().toString(36).slice(2, 10)),
      week,
      dayIdx,
      periodIdx,
      action,
      title: typeof ov.title === 'string' ? ov.title.trim().slice(0, 60) : '',
      location: typeof ov.location === 'string' ? ov.location.trim().slice(0, 40) : '',
      teacher: typeof ov.teacher === 'string' ? ov.teacher.trim().slice(0, 30) : '',
      note: typeof ov.note === 'string' ? ov.note.trim().slice(0, 80) : '',
      createdAt: Number(ov.createdAt) || Date.now()
    };
  }

  function clonePrefs(src) {
    const defCampus = (global.__DEFAULT_CAMPUS_MODE__ === 'generic') ? 'generic' : 'hrbust';
    const cleanSrc = Object.assign({}, src || {});
    delete cleanSrc.startupSpace;
    const out = Object.assign({}, DEFAULT_PREFS, cleanSrc);
    out.campusMode = (out.campusMode === 'generic' || out.campusMode === 'hrbust') ? out.campusMode : defCampus;
    out.schoolName = typeof out.schoolName === 'string' ? out.schoolName.trim().slice(0, 40) : '';
    out.modelWireframe = out.modelWireframe !== false;
    out.loopQuiz = !!out.loopQuiz;
    out.listExpFold = out.listExpFold !== false;
    out.typingTrailEnabled = out.typingTrailEnabled !== false;
    out.ambientBgEnabled = out.ambientBgEnabled !== false;
    out.hapticEnabled = out.hapticEnabled !== false;
    out.hiddenBuiltinIds = Array.isArray(out.hiddenBuiltinIds) ? out.hiddenBuiltinIds.slice() : [];
    out.deletedBuiltinIds = Array.isArray(out.deletedBuiltinIds) ? out.deletedBuiltinIds.slice() : [];
    out.customTimetable = Array.isArray(out.customTimetable) ? out.customTimetable.slice() : [];
    out.customOverrides = Array.isArray(out.customOverrides)
      ? out.customOverrides.map(normOverrideItem).filter(Boolean).slice(0, 200)
      : [];
    out.todos = Array.isArray(out.todos)
      ? out.todos.map(normTodoItem).filter(Boolean).slice(0, 300)
      : [];
    out.semesterStartMonday = (typeof out.semesterStartMonday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(out.semesterStartMonday.trim()))
      ? out.semesterStartMonday.trim() : '';
    out.customExams = Array.isArray(out.customExams) ? out.customExams.slice() : [];
    out.examSchedules = (out.examSchedules && typeof out.examSchedules === 'object' && !Array.isArray(out.examSchedules))
      ? Object.assign({}, out.examSchedules) : {};
    const nextExempt = {};
    if (out.exemptTopicsByCourse && typeof out.exemptTopicsByCourse === 'object' && !Array.isArray(out.exemptTopicsByCourse)) {
      Object.keys(out.exemptTopicsByCourse).forEach(cid => {
        const arr = out.exemptTopicsByCourse[cid];
        if (!Array.isArray(arr)) return;
        const clean = Array.from(new Set(arr.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim())));
        if (clean.length > 0) nextExempt[cid] = clean;
      });
    }
    out.exemptTopicsByCourse = nextExempt;
    out.dailyTotals = (out.dailyTotals && typeof out.dailyTotals === 'object' && !Array.isArray(out.dailyTotals))
      ? Object.assign({}, out.dailyTotals) : {};
    out.recentSearches = Array.isArray(out.recentSearches)
      ? out.recentSearches.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 40)).slice(0, 8)
      : [];
    out.printWithExp = out.printWithExp !== false;
    out.askCopyMode = out.askCopyMode === 'plain' ? 'plain' : 'prompt';
    out.skippedUpdateVersion = typeof out.skippedUpdateVersion === 'string' ? out.skippedUpdateVersion.trim().slice(0, 32) : '';
    out.lastUpdateCheckAt = Number(out.lastUpdateCheckAt) || 0;
    return out;
  }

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
    let memPrefs = clonePrefs();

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
      memPrefs = clonePrefs();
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
      } else if (lsOk && !isBuiltin) {
        try {
          global.localStorage.setItem(LS_PREFIX + 'course_' + cid, JSON.stringify(entry));
          const rawIdx = global.localStorage.getItem(LS_PREFIX + 'custom_course_ids');
          const arr = rawIdx ? JSON.parse(rawIdx) : [];
          const nextIds = Array.isArray(arr) ? arr.filter(x => x !== cid) : [];
          nextIds.push(cid);
          global.localStorage.setItem(LS_PREFIX + 'custom_course_ids', JSON.stringify(nextIds));
        } catch (e) {}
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
      } else if (lsOk) {
        try {
          const rawIdx = global.localStorage.getItem(LS_PREFIX + 'custom_course_ids');
          const ids = rawIdx ? JSON.parse(rawIdx) : [];
          if (Array.isArray(ids)) {
            ids.forEach(cid => {
              if (!cid) return;
              const raw = global.localStorage.getItem(LS_PREFIX + 'course_' + cid);
              if (!raw) return;
              const entry = JSON.parse(raw);
              if (entry && entry.courseId && entry.pack) {
                if (!map.has(entry.courseId)) memCourses.set(entry.courseId, entry);
                map.set(entry.courseId, summarize(entry.pack, entry.isBuiltin));
              }
            });
          }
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
      } else if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'course_' + courseId);
          if (raw) {
            const entry = JSON.parse(raw);
            if (entry && entry.pack) {
              memCourses.set(courseId, entry);
              return entry.pack;
            }
          }
        } catch (e) {}
      }
      return null;
    }

    async function deleteCourse(courseId) {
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
        try {
          global.localStorage.removeItem(LS_PREFIX + 'course_' + courseId);
          const rawIdx = global.localStorage.getItem(LS_PREFIX + 'custom_course_ids');
          if (rawIdx) {
            const arr = JSON.parse(rawIdx);
            if (Array.isArray(arr)) {
              global.localStorage.setItem(LS_PREFIX + 'custom_course_ids', JSON.stringify(arr.filter(x => x !== courseId)));
            }
          }
        } catch (e) {}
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
        memPrefs = clonePrefs(saved);
      }
      return clonePrefs(memPrefs);
    }

    async function saveGlobalPrefs(prefs) {
      memPrefs = clonePrefs(prefs);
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

    async function loadCampusState() {
      if (bridge) {
        try {
          const raw = await bridge.kvGet('campus/state');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'meta', 'readonly', os => os.get('campus_state'));
          if (row && row.value) return row.value;
        } catch (e) {}
      }
      if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'campus_state');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
      }
      return null;
    }

    async function saveCampusState(stateObj) {
      if (!stateObj || typeof stateObj !== 'object') return;
      if (bridge) {
        try { await bridge.kvSet('campus/state', JSON.stringify(stateObj)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'campus_state', JSON.stringify(stateObj)); } catch (e) {}
      }
      if (db) {
        try { await idbOp(db, 'meta', 'readwrite', os => os.put({ key: 'campus_state', value: stateObj })); } catch (e) {}
      }
    }

    async function loadGradesArchive() {
      if (bridge) {
        try {
          const raw = await bridge.kvGet('grades/archive');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'meta', 'readonly', os => os.get('grades_archive'));
          if (row && row.value) return row.value;
        } catch (e) {}
      }
      if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'grades_archive');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
      }
      return null;
    }

    async function saveGradesArchive(archiveObj) {
      if (!archiveObj || typeof archiveObj !== 'object') return;
      if (bridge) {
        try { await bridge.kvSet('grades/archive', JSON.stringify(archiveObj)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'grades_archive', JSON.stringify(archiveObj)); } catch (e) {}
      }
      if (db) {
        try { await idbOp(db, 'meta', 'readwrite', os => os.put({ key: 'grades_archive', value: archiveObj })); } catch (e) {}
      }
    }

    async function loadCoursePatches() {
      if (bridge) {
        try {
          const raw = await bridge.kvGet('meta/course_patches');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'meta', 'readonly', os => os.get('course_patches'));
          if (row && row.value) return row.value;
        } catch (e) {}
      }
      if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'course_patches');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
      }
      return null;
    }

    async function saveCoursePatches(patchesMap) {
      if (!patchesMap || typeof patchesMap !== 'object') return;
      if (bridge) {
        try { await bridge.kvSet('meta/course_patches', JSON.stringify(patchesMap)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'course_patches', JSON.stringify(patchesMap)); } catch (e) {}
      }
      if (db) {
        try { await idbOp(db, 'meta', 'readwrite', os => os.put({ key: 'course_patches', value: patchesMap })); } catch (e) {}
      }
    }

    async function loadCourseVariants() {
      if (bridge) {
        try {
          const raw = await bridge.kvGet('meta/course_variants');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
      }
      if (db) {
        try {
          const row = await idbOp(db, 'meta', 'readonly', os => os.get('course_variants'));
          if (row && row.value) return row.value;
        } catch (e) {}
      }
      if (lsOk) {
        try {
          const raw = global.localStorage.getItem(LS_PREFIX + 'course_variants');
          if (raw) return JSON.parse(raw);
        } catch (e) {}
      }
      return null;
    }

    async function saveCourseVariants(variantsMap) {
      if (!variantsMap || typeof variantsMap !== 'object') return;
      if (bridge) {
        try { await bridge.kvSet('meta/course_variants', JSON.stringify(variantsMap)); } catch (e) {}
        return;
      }
      if (lsOk) {
        try { global.localStorage.setItem(LS_PREFIX + 'course_variants', JSON.stringify(variantsMap)); } catch (e) {}
      }
      if (db) {
        try { await idbOp(db, 'meta', 'readwrite', os => os.put({ key: 'course_variants', value: variantsMap })); } catch (e) {}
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
          : { canPickNativeFile: false, canSaveNativeFile: false, canChooseDataDir: false, canCampusProxy: false }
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
      loadCampusState,
      saveCampusState,
      loadGradesArchive,
      saveGradesArchive,
      loadCoursePatches,
      saveCoursePatches,
      loadCourseVariants,
      saveCourseVariants,
      getBackendInfo,
      getBridge,
      DEFAULT_PREFS
    };
  }

  UQ.storage = { createStorageAdapter, DEFAULT_PREFS, DEFAULT_EXAM_SCHEDULES };
})(window);
