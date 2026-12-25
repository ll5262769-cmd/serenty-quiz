(function () {
  'use strict';
  const { sanitizer, validator, merge, storage, engine } = window.UQ;
  const esc = sanitizer.escapeHtml;
  const san = sanitizer.sanitizeHtml;
  const strip = sanitizer.stripHtml;

  // ===== Lucide-style minimal inline SVG icons =====
  const ICONS = {
    book: '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
    listChecks: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    bookmarkX: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/><path d="m14.5 7.5-5 5M9.5 7.5l5 5"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    note: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chevLeft: '<path d="m15 18-6-6 6-6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
    eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.97a4 4 0 0 0 3.3-1.7l5.45-8.6a4 4 0 0 1 3.3-1.7H22"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l1.41-1.41M19.07 4.93l1.41-1.41"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M12 15V3M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5"/>',
    trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    zoomIn: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    panelRight: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>'
  };
  function ic(name, cls) {
    const p = ICONS[name];
    if (!p) return '';
    return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  // ===== Application State =====
  const store = storage.createStorageAdapter();
  const appMode = window.__APP_MODE__ === 'standalone' ? 'standalone' : 'multi';

  const rt = {
    prefs: Object.assign({}, storage.DEFAULT_PREFS),
    coursesList: [],
    course: null,
    idx: null,
    progress: null,
    validation: null,

    tab: 'exam',            // 'exam' | 'judge' | 'bank' | 'wrong'
    groupFilter: 'all',     // 'all' | groupId
    sourceFilter: 'all',    // 'all' | source name
    topicFilter: 'all',     // 'all' | topicId
    onlyUnseen: false,
    onlyStarred: false,
    wrongFilter: 'all',     // 'all' | 'choice' | 'judge' | 'bank'
    retestRoundIds: null,   // Array<string> when in wrongbook retest round
    retestDoneIds: new Set(),

    focusIdx: {},
    listPage: 0,
    LIST_PAGE_SIZE: 30,
    zenMode: false,

    multiDraft: {},
    revealed: {},
    openClozes: {},         // map qid -> Set(clozeIdx)
    calcStepShown: {},      // map qid -> number of revealed steps
    expModeOverride: {},    // map qid -> 'brief' | 'teach'
    editingNoteId: '',
    feedbackById: {},       // transient banner inside card
    pinnedKeepIds: new Set(),
    lastRenderedIds: [],

    // Timed mock exam session
    mock: null,             // { preset, items, maxScore, durationSec, startedAt, endAt, answers, drafts, submitted, result }
    preMockViewMode: null,
    mockTimer: null,
    autoNextTimer: null,

    // UI transient
    searchKw: '',
    lbScale: 1,
    importReport: null,
    cheatHighlight: '',
    mergeMode: 'smart',     // 'smart' | 'overwrite'
    sessionStreak: 0,
    justPickedId: '',
    cardAnimId: ''
  };

  let saveProgTimer = null;
  let saveProgPendingOp = false;
  let lockedScrollY = 0;
  let bodyLocked = false;
  let imeComposing = false;
  let searchDebounceTimer = null;
  let audioCtx = null;

  function playFeedbackSound(isOk) {
    if (!rt.prefs.soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const playTone = (freq, startOffset, dur, gainPeak) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.linearRampToValueAtTime(gainPeak, now + startOffset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };
      if (isOk) {
        playTone(523.25, 0, 0.14, 0.06);
        playTone(659.25, 0.065, 0.18, 0.05);
      } else {
        playTone(233.08, 0, 0.16, 0.06);
      }
    } catch (e) {}
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = String(msg);
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  // ===== Dual-theme tapered star-atlas brand mark (Light=A, Dark=B) =====
  function buildBrandArcPath(cx, cy, r, startDeg, sweepDeg, wStart, wEnd, bulgeAmp, steps) {
    const deg = Math.PI / 180;
    const outer = [], inner = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = (startDeg + sweepDeg * t) * deg;
      const hw = (wStart + (wEnd - wStart) * t + bulgeAmp * Math.sin(Math.PI * t)) * 0.5;
      const ca = Math.cos(a), sa = Math.sin(a);
      outer.push([cx + (r + hw) * ca, cy + (r + hw) * sa]);
      inner.push([cx + (r - hw) * ca, cy + (r - hw) * sa]);
    }
    const f = n => n.toFixed(1);
    const d = ['M', f(outer[0][0]), f(outer[0][1])];
    for (let i = 1; i <= steps; i++) d.push('L', f(outer[i][0]), f(outer[i][1]));
    d.push('A', f(wEnd * 0.5), f(wEnd * 0.5), '0', '0', '1', f(inner[steps][0]), f(inner[steps][1]));
    for (let i = steps - 1; i >= 0; i--) d.push('L', f(inner[i][0]), f(inner[i][1]));
    d.push('A', f(wStart * 0.5), f(wStart * 0.5), '0', '0', '1', f(outer[0][0]), f(outer[0][1]), 'Z');
    return d.join(' ');
  }

  const BRAND_PATHS = {
    outer: buildBrandArcPath(256, 256, 162, -12, 296, 24, 34, 9, 40),
    innerMain: buildBrandArcPath(256, 256, 108, 146, 184, 22, 30, 6, 28),
    innerSub: buildBrandArcPath(256, 256, 108, 18, 100, 20, 24, 4, 18),
    satX: (256 + 162 * Math.cos(-42 * Math.PI / 180)).toFixed(1),
    satY: (256 + 162 * Math.sin(-42 * Math.PI / 180)).toFixed(1)
  };

  function makeFaviconUri(dark) {
    const p = dark
      ? { bg: '#1E1D1B', bd: '#3F3C36', core: '#D97757', outer: '#F2EFE8', inner: '#EAC07B', sub: '#A8A59D', sat: '#F2C97D' }
      : { bg: '#F6F4EC', bd: '#DDD7CB', core: '#24221F', outer: '#383531', inner: '#C96442', sub: '#9A9083', sat: '#C96442' };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect x="18" y="18" width="476" height="476" rx="110" fill="${p.bg}" stroke="${p.bd}" stroke-width="12"/><path d="${BRAND_PATHS.outer}" fill="${p.outer}"/><path d="${BRAND_PATHS.innerMain}" fill="${p.inner}"/><path d="${BRAND_PATHS.innerSub}" fill="${p.sub}" opacity="0.78"/><circle cx="256" cy="256" r="64" fill="${p.core}"/><circle cx="${BRAND_PATHS.satX}" cy="${BRAND_PATHS.satY}" r="31" fill="${p.sat}"/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function applyTheme() {
    const dark = rt.prefs.theme === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const mt = document.getElementById('meta-theme');
    if (mt) mt.setAttribute('content', dark ? '#1F1E1D' : '#F5F4EF');
    const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (sb) sb.setAttribute('content', dark ? 'black-translucent' : 'default');
    const fav = document.getElementById('app-favicon');
    if (fav) fav.setAttribute('href', makeFaviconUri(dark));
    const touch = document.getElementById('app-touch-icon');
    if (touch) touch.setAttribute('href', dark ? './icons/apple-touch-icon-180-dark.png' : './icons/apple-touch-icon-180.png');
    const br = store.getBridge && store.getBridge();
    if (br && typeof br.setTheme === 'function') br.setTheme(dark ? 'dark' : 'light');
  }

  function applyFontStyle() {
    document.documentElement.setAttribute('data-font', rt.prefs.fontStyle === 'sans' ? 'sans' : 'serif');
  }

  function applyParticlesPref() {
    if (UQ.particles && typeof UQ.particles.setEnabled === 'function') {
      UQ.particles.setEnabled(rt.prefs.particlesEnabled !== false);
    }
  }

  function brandLogoSvg() {
    return `<svg viewBox="36 36 440 440" aria-hidden="true">
      <path d="${BRAND_PATHS.outer}" fill="var(--logo-outer)"/>
      <path d="${BRAND_PATHS.innerMain}" fill="var(--logo-inner)"/>
      <path d="${BRAND_PATHS.innerSub}" fill="var(--logo-inner-sub)" opacity="0.78"/>
      <circle cx="256" cy="256" r="64" fill="var(--logo-core)"/>
      <circle cx="${BRAND_PATHS.satX}" cy="${BRAND_PATHS.satY}" r="31" fill="var(--logo-sat)"/>
    </svg>`;
  }

  function getChoiceProgressStats() {
    if (!rt.idx || !rt.progress) return { total: 0, done: 0, ok: 0, accPct: 0 };
    const recs = rt.progress.records || {};
    let total = 0, done = 0, ok = 0;
    rt.idx.qMap.forEach((q) => {
      if (q.kind === 'single' || q.kind === 'multi') {
        total++;
        const r = recs[q.id];
        if (r && (r.status === 'correct' || r.status === 'wrong')) {
          done++;
          if (r.status === 'correct') ok++;
        }
      }
    });
    return { total, done, ok, accPct: total > 0 ? Math.round((ok / total) * 100) : 0 };
  }

  let easterEggTimer = null;
  function clearEasterEggTimer() {
    if (easterEggTimer) { clearTimeout(easterEggTimer); easterEggTimer = null; }
  }

  function launchEasterEgg(stats, forcedTitle) {
    if (!UQ.particles || typeof UQ.particles.playEasterEgg !== 'function') return;
    const s = stats || getChoiceProgressStats();
    const title = forcedTitle || (rt.course && rt.course.courseMeta && rt.course.courseMeta.title) || '专业课';
    UQ.particles.playEasterEgg({
      courseTitle: title,
      totalChoice: s.total,
      accPct: s.accPct
    });
  }

  function checkChoiceEasterEgg(forceReplay) {
    if (!rt.course || !rt.progress) return false;
    const s = getChoiceProgressStats();
    if (s.total === 0) return false;
    const capturedId = rt.course.courseMeta.courseId;
    const capturedTitle = rt.course.courseMeta.title || '专业课';
    if (forceReplay) {
      launchEasterEgg(s, capturedTitle);
      return true;
    }
    if (s.done === s.total && !rt.progress.easterEggUnlockedAt) {
      rt.progress.easterEggUnlockedAt = Date.now();
      saveProg(false);
      clearAutoNext();
      clearEasterEggTimer();
      easterEggTimer = setTimeout(() => {
        easterEggTimer = null;
        if (!rt.course || rt.course.courseMeta.courseId !== capturedId) return;
        launchEasterEgg(s, capturedTitle);
      }, 480);
      return true;
    }
    return false;
  }

  function syncComboEmbers() {
    if (!UQ.particles || typeof UQ.particles.setComboEmbers !== 'function') return;
    const pill = document.querySelector('#main-col .streak-pill');
    if (!rt.mock && rt.prefs.particlesEnabled !== false && rt.sessionStreak >= 3 && pill) {
      UQ.particles.setComboEmbers(pill, rt.sessionStreak);
    } else {
      UQ.particles.setComboEmbers(null, 0);
    }
  }

  function applyZen() {
    document.body.classList.toggle('is-zen', !!rt.zenMode);
  }

  function clearAutoNext() {
    if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  }

  function flushSaveProgNow() {
    if (saveProgTimer) { clearTimeout(saveProgTimer); saveProgTimer = null; }
    if (!rt.progress || !rt.course) return Promise.resolve();
    const hadOp = saveProgPendingOp;
    saveProgPendingOp = false;
    rt.progress.updatedAt = Date.now();
    const p1 = store.saveProgress(rt.course.courseMeta.courseId, rt.progress);
    if (hadOp) {
      rt.prefs.unsyncedOps = (rt.prefs.unsyncedOps || 0) + 1;
      store.saveGlobalPrefs(rt.prefs);
    }
    return p1;
  }

  function saveProg(countOp) {
    if (!rt.progress || !rt.course) return Promise.resolve();
    rt.progress.updatedAt = Date.now();
    if (countOp) saveProgPendingOp = true;
    if (saveProgTimer) clearTimeout(saveProgTimer);
    saveProgTimer = setTimeout(() => {
      flushSaveProgNow();
      if (countOp && appMode === 'standalone') renderTopbar();
    }, 180);
    return Promise.resolve();
  }

  window.addEventListener('pagehide', () => { flushSaveProgNow(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSaveProgNow();
  });

  function saveResume(qid) {
    if (!rt.progress) return;
    rt.progress.resume = {
      tab: rt.tab,
      groupId: rt.groupFilter,
      questionId: qid || '',
      updatedAt: Date.now()
    };
  }

  function ensureOrders() {
    if (!rt.progress.qOrder) rt.progress.qOrder = {};
    if (!rt.progress.optOrder) rt.progress.optOrder = {};
    const tabIds = (rt.idx.tabs || []).map(t => t.id);
    tabIds.forEach(tab => {
      const full = rt.idx.byTab[tab] || [];
      const fullSet = new Set(full);
      const cur = Array.isArray(rt.progress.qOrder[tab]) ? rt.progress.qOrder[tab] : [];
      const seen = new Set();
      const out = [];
      cur.forEach(id => { if (fullSet.has(id) && !seen.has(id)) { out.push(id); seen.add(id); } });
      full.forEach(id => { if (!seen.has(id)) { out.push(id); seen.add(id); } });
      rt.progress.qOrder[tab] = out;
    });
    rt.idx.qMap.forEach(q => {
      if (q.kind === 'single' || q.kind === 'multi') {
        const orig = (q.options || []).map(o => o.key);
        const sv = rt.progress.optOrder[q.id];
        if (q.allowOptionShuffle === false || !Array.isArray(sv) || sv.length !== orig.length || !orig.every(k => sv.includes(k))) {
          rt.progress.optOrder[q.id] = orig;
        }
      }
    });
  }

  async function activateCourse(courseId, isColdStart) {
    await flushSaveProgNow();
    clearAutoNext();
    clearEasterEggTimer();
    const pack = await store.loadCourse(courseId);
    if (!pack) return false;
    rt.course = pack;
    rt.idx = engine.indexCourse(pack);
    rt.validation = validator.validateCoursePack(pack);
    let prog = await store.loadProgress(courseId);
    if (!prog) prog = merge.createEmptyProgress(courseId);
    rt.progress = prog;
    ensureOrders();

    rt.groupFilter = 'all';
    rt.sourceFilter = 'all';
    rt.topicFilter = 'all';
    rt.onlyUnseen = false;
    rt.onlyStarred = false;
    rt.wrongFilter = 'all';
    rt.retestRoundIds = null;
    rt.retestDoneIds.clear();
    rt.pinnedKeepIds.clear();
    rt.feedbackById = {};
    rt.multiDraft = {};
    rt.revealed = {};
    rt.openClozes = {};
    rt.calcStepShown = {};
    rt.expModeOverride = {};
    rt.editingNoteId = '';
    rt.cheatHighlight = '';
    rt.sessionStreak = 0;
    rt.listPage = 0;
    stopMockTimer();
    rt.mock = null;

    const validTabs = (rt.idx.tabs || []).map(t => t.id).concat(['wrong']);
    rt.focusIdx = {};
    validTabs.forEach(tid => { rt.focusIdx[tid] = 0; });

    if (isColdStart && prog.resume && prog.resume.tab && validTabs.includes(prog.resume.tab)) {
      rt.tab = prog.resume.tab;
      if (prog.resume.questionId) {
        const ids = getFilteredIds();
        const found = ids.indexOf(prog.resume.questionId);
        if (found >= 0) rt.focusIdx[rt.tab] = found;
      }
    } else {
      rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
    }

    rt.prefs.lastCourseId = courseId;
    await store.saveGlobalPrefs(rt.prefs);
    rt.coursesList = await store.listCourses();
    document.title = `${pack.courseMeta.title} · Serenty`;
    renderAll();
    return true;
  }

  function getSourcesForTab() {
    const set = new Set();
    const ids = rt.idx.byTab[rt.tab] || [];
    ids.forEach(id => {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      if (rt.groupFilter !== 'all' && q.groupId !== rt.groupFilter) return;
      if (q.source) set.add(q.source);
    });
    return Array.from(set);
  }

  function getFilteredIds() {
    if (!rt.idx) return [];
    if (rt.mock && !rt.mock.submitted) {
      return rt.mock.items.map(it => it.id);
    }
    if (rt.tab === 'wrong') {
      if (rt.retestRoundIds) {
        return rt.retestRoundIds.filter(id => rt.idx.qMap.has(id));
      }
      return engine.getWrongBookIds(rt.idx, rt.progress, rt.wrongFilter, rt.prefs.pinStubbornWrong);
    }
    const ordered = (rt.progress.qOrder && rt.progress.qOrder[rt.tab]) || rt.idx.byTab[rt.tab] || [];
    const recs = rt.progress.records || {};
    return ordered.filter(id => {
      const q = rt.idx.qMap.get(id);
      if (!q) return false;
      if (rt.groupFilter !== 'all' && q.groupId !== rt.groupFilter) return false;
      if (rt.sourceFilter !== 'all' && q.source !== rt.sourceFilter) return false;
      if (rt.topicFilter !== 'all' && q.topicId !== rt.topicFilter) return false;
      const r = recs[id];
      if (rt.onlyStarred && !(r && r.starred)) return false;
      if (rt.onlyUnseen && !rt.pinnedKeepIds.has(id)) {
        if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
          if (r && r.status === 'mastered') return false;
        } else {
          if (r && (r.status === 'correct' || r.status === 'wrong')) return false;
        }
      }
      return true;
    });
  }

  function getItemDotStatus(id) {
    if (rt.mock) {
      const ans = rt.mock.answers[id];
      if (!rt.mock.submitted) return ans !== undefined ? 'ok' : 'todo';
      return (ans && ans.ok) ? 'ok' : 'bad';
    }
    const q = rt.idx.qMap.get(id);
    const r = (rt.progress.records || {})[id];
    if (!q || !r) return 'todo';
    if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
      if (r.inWrongBook) return 'bad';
      if (r.status === 'mastered') return 'ok';
      return 'todo';
    }
    if (r.status === 'correct') return 'ok';
    if (r.status === 'wrong') return 'bad';
    return 'todo';
  }

  function hasExpTeach(q) {
    return !!(q && q.expTeach && (q.expTeach.intuition || q.expTeach.derivation || q.expTeach.pitfall));
  }

  function getActiveExpMode(q) {
    if (!hasExpTeach(q)) return 'brief';
    if (rt.expModeOverride[q.id]) return rt.expModeOverride[q.id];
    return rt.prefs.defaultExpMode === 'teach' ? 'teach' : 'brief';
  }

  function formatOptTextHtml(raw, q, optOrder) {
    const resolved = engine.resolveOptPlaceholders(raw || '', q, optOrder);
    return san(resolved);
  }

  // ===== Render Topbar & Mobile Tabbar =====
  function tabIconFor(tabObj) {
    if (tabObj.id === 'wrong') return 'bookmarkX';
    const ks = tabObj.kinds || [];
    if (ks.includes('single') || ks.includes('multi')) return 'listChecks';
    if (ks.includes('judge')) return 'checkCircle';
    if (ks.includes('cloze')) return 'note';
    if (ks.includes('calc')) return 'sparkles';
    return 'layers';
  }

  function renderTopbar() {
    const stats = rt.idx ? engine.computeOverallStats(rt.idx, rt.progress) : { pct: 0, wrongBook: 0 };
    const meta = (rt.course && rt.course.courseMeta) || {};
    const title = meta.title || '未加载课程';
    const accentCls = 'accent-' + (meta.accent || 'navy');
    const dynamicTabs = ((rt.idx && rt.idx.tabs) || []).map(t => ({
      id: t.id, label: t.label, icon: tabIconFor(t)
    }));
    const tabs = dynamicTabs.concat([{ id: 'wrong', label: '错题本', icon: 'bookmarkX', badge: stats.wrongBook }]);
    const topEl = document.getElementById('topbar');
    const warnDot = (appMode === 'standalone' && (rt.prefs.unsyncedOps || 0) >= 8) ? '<span class="tb-warn-dot" title="有新刷题记录尚未导出备份"></span>' : '';

    topEl.innerHTML = `<div class="topbar-inner">
      <div class="topbar-left">
        ${appMode === 'multi' ? `
          <button class="course-pill" data-open="bookshelf-modal" title="Serenty 课程书架（当前：${esc(title)}）">
            <span class="cp-dot">${brandLogoSvg()}</span>
            <span class="cp-title">${esc(title)}</span>
            <span class="cp-chev">${ic('chevDown', 'ic-sm')}</span>
          </button>` : `
          <div class="course-pill" style="cursor:default;">
            <span class="cp-dot">${brandLogoSvg()}</span>
            <span class="cp-title">${esc(title)}</span>
          </div>`}
        <div class="top-tabs" role="tablist" aria-label="题库分区">
          ${tabs.map(t => `<button class="top-tab ${rt.tab === t.id && !rt.mock ? 'active' : ''}" data-act="switch-tab" data-val="${t.id}" role="tab" aria-selected="${rt.tab === t.id}">
            ${ic(t.icon, 'ic-sm')}<span>${t.label}</span>
            ${t.id === 'wrong' ? `<span class="tab-cnt ${t.badge === 0 ? 'is-zero' : ''}">${t.badge > 99 ? '99+' : t.badge}</span>` : ''}
          </button>`).join('')}
        </div>
      </div>
      <div class="topbar-right">
        <button class="tb-btn" data-open="search-modal" title="全局搜索 (/)">${ic('search', 'ic-sm')}<span>搜索</span></button>
        ${(rt.course && Array.isArray(rt.course.cheatSheets) && rt.course.cheatSheets.length > 0) ? `
          <button class="tb-btn" data-open="cheat-modal" title="速查口诀与勘误 (C)">${ic('book', 'ic-sm')}<span>速查</span></button>` : ''}
        <button class="tb-btn" data-open="settings-modal" title="设置、备份与打印">${ic('settings', 'ic-sm')}<span>设置</span>${warnDot}</button>
      </div>
    </div>
    <div class="top-progress" title="总进度 ${stats.pct}%"><div class="top-progress-fill" style="width:${stats.pct}%"></div></div>`;

    const mEl = document.getElementById('mobile-tabbar');
    mEl.innerHTML = tabs.map(t => `<button class="m-tab ${rt.tab === t.id && !rt.mock ? 'active' : ''}" data-act="switch-tab" data-val="${t.id}">
      ${ic(t.icon)}<span>${t.label}</span>
      ${t.id === 'wrong' ? `<span class="tab-cnt ${t.badge === 0 ? 'is-zero' : ''}">${t.badge > 99 ? '99+' : t.badge}</span>` : ''}
    </button>`).join('');
  }

  // ===== Render Status Bar (Layer 2 Entry) =====
  function buildScopeLabel(ids) {
    if (rt.mock) return `模考 · ${rt.mock.preset.name} · ${ids.length} 题`;
    const parts = [];
    if (rt.tab === 'wrong') {
      parts.push(rt.retestRoundIds ? '本轮错题重测' : (rt.wrongFilter === 'all' ? '全部错题' : ({ choice: '选择错题', judge: '判断错题', bank: '抽背错题' }[rt.wrongFilter])));
    } else {
      if (rt.groupFilter !== 'all') {
        const g = rt.idx.groupMap.get(rt.groupFilter);
        parts.push(g ? g.name : rt.groupFilter);
      } else {
        const curTab = (rt.idx.tabs || []).find(t => t.id === rt.tab);
        parts.push(curTab ? curTab.label : rt.tab);
      }
      if (rt.sourceFilter !== 'all') parts.push(rt.sourceFilter);
      if (rt.topicFilter !== 'all') {
        const t = rt.idx.topicMap.get(rt.topicFilter);
        parts.push(t ? (t.shortName || t.name) : rt.topicFilter);
      }
    }
    if (rt.onlyUnseen) parts.push('未做');
    if (rt.onlyStarred) parts.push('星标');
    const curPos = rt.prefs.viewMode === 'focus' && ids.length > 0 ? `第 ${(rt.focusIdx[rt.tab] || 0) + 1}/${ids.length} 题` : `共 ${ids.length} 题`;
    return `${parts.join(' · ')} · ${curPos}`;
  }

  function renderStatusBar(ids) {
    const filterActive = rt.groupFilter !== 'all' || rt.sourceFilter !== 'all' || rt.topicFilter !== 'all' || rt.onlyUnseen || rt.onlyStarred || rt.wrongFilter !== 'all';
    const hasWb = window.innerWidth >= 1024;
    const streakBadge = (!rt.mock && rt.sessionStreak >= 2) ? `<span class="streak-pill" title="本轮连续答对">连对 ${rt.sessionStreak}</span>` : '';
    return `<div class="status-bar">
      <div class="status-info">
        <span class="status-text" title="${esc(buildScopeLabel(ids))}">${esc(buildScopeLabel(ids))}</span>
        ${streakBadge}
      </div>
      <div class="status-actions">
        ${!rt.mock ? `<button class="pill-btn ${filterActive ? 'active' : ''}" data-open="filter-modal">${ic('sliders', 'ic-sm')}<span>筛选与模式</span></button>` : ''}
        <button class="pill-btn" data-act="toggle-zen" title="纯净沉浸模式 (Z)">${ic('maximize', 'ic-sm')}<span>纯净</span></button>
        ${hasWb ? `<button class="pill-btn" data-act="toggle-wb" title="显示或收起右侧工作台">${ic('panelRight', 'ic-sm')}</button>` : ''}
      </div>
    </div>`;
  }

  // ===== Render Media Blocks =====
  function renderMedia(mediaList, label) {
    if (!Array.isArray(mediaList) || mediaList.length === 0) return '';
    const assets = (rt.course && rt.course.assets) || {};
    let html = '';
    mediaList.forEach((m, i) => {
      const a = assets[m.assetId];
      if (!a) return;
      const src = sanitizer.safeAssetSrc(a);
      if (!src) return;
      const cap = m.caption || a.caption || `原理图 ${i + 1}`;
      html += `<div class="media-wrap">
        <div class="media-cap">${ic('zoomIn', 'ic-sm')}<span>${esc(label ? `${label} · ${cap}` : cap)}（点击放大）</span></div>
        <div class="img-frame" data-act="open-lb" data-asset-id="${esc(m.assetId)}" data-cap="${esc(cap)}" role="button" tabindex="0">
          <img src="${src}" alt="${esc(cap)}" />
        </div>
      </div>`;
    });
    return html;
  }

  // ===== Render Note Area =====
  function renderNoteArea(q, rec) {
    const isEditing = rt.editingNoteId === q.id;
    const noteText = (rec && rec.note) || '';
    if (!isEditing && !noteText) return '';
    if (isEditing) {
      return `<div class="note-box">
        <textarea class="note-area" id="note-editor-${esc(q.id)}" placeholder="记下这道题的易错点、口诀或公式提醒（自动保存）…">${esc(noteText)}</textarea>
        <div class="submit-row" style="margin-top:6px;">
          <button class="btn-primary" style="height:32px;padding:0 12px;font-size:12.5px;" data-act="save-note" data-id="${esc(q.id)}">保存便签</button>
          <button class="btn-soft" style="height:32px;font-size:12.5px;" data-act="cancel-note">取消</button>
        </div>
      </div>`;
    }
    return `<div class="note-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
        <span style="font-size:11.5px;font-weight:800;color:var(--amber);">个人便签</span>
        <button style="font-size:12px;color:var(--amber);font-weight:700;" data-act="edit-note" data-id="${esc(q.id)}">编辑</button>
      </div>
      <div class="note-preview">${esc(noteText)}</div>
    </div>`;
  }

  // ===== Render Dual-Tier Explanation =====
  function renderExplanation(q, rec, optOrder, isOk, ansLabelHtml, isMockMode) {
    const teachAvailable = hasExpTeach(q);
    const mode = getActiveExpMode(q);
    const fb = rt.feedbackById[q.id];

    let bodyHtml = '';
    if (mode === 'teach' && teachAvailable) {
      const t = q.expTeach;
      bodyHtml = `<div class="teach-stack">
        ${t.intuition ? `<div class="teach-block"><div class="teach-lbl">${ic('sparkles', 'ic-sm')}① 人话直觉 / 类比</div><div>${formatOptTextHtml(t.intuition, q, optOrder)}</div></div>` : ''}
        ${t.derivation ? `<div class="teach-block is-derive"><div class="teach-lbl">② 条件 → 过程 → 结论 推导链</div><div>${formatOptTextHtml(t.derivation, q, optOrder)}</div></div>` : ''}
        ${t.pitfall ? `<div class="teach-block is-pitfall"><div class="teach-lbl">③ 考场防坑 / 易混辨析</div><div>${formatOptTextHtml(t.pitfall, q, optOrder)}</div></div>` : ''}
      </div>`;
    } else {
      bodyHtml = formatOptTextHtml(q.expBrief || '', q, optOrder);
      // Show aligned option notes if available
      if (q.options && optOrder) {
        const notesHtml = [];
        optOrder.forEach((origKey, idx) => {
          const o = q.options.find(x => x.key === origKey);
          if (!o || !o.note) return;
          const dispK = engine.DISP_KEYS[idx] || origKey;
          const isAnsOpt = Array.isArray(q.answer) && q.answer.includes(origKey);
          notesHtml.push(`<div class="opt-note-wrap ${isAnsOpt ? 'is-ok-note' : 'is-wrong-note'}"><strong>${dispK} 项：</strong>${formatOptTextHtml(o.note, q, optOrder)}</div>`);
        });
        if (notesHtml.length > 0) {
          bodyHtml += `<div class="opt-notes-list">${notesHtml.join('')}</div>`;
        }
      }
    }

    let fbBanner = '';
    if (fb && !isMockMode) {
      if (fb.movedOut) {
        fbBanner = `<div class="exp-tip-banner is-moved">${ic('checkCircle', 'ic-sm')}<span>已连续答对 ${rt.prefs.streakTarget} 次！切题后将自动移出错题本</span></div>`;
      } else if (fb.antiFakeBlocked) {
        fbBanner = `<div class="exp-tip-banner is-warn">${ic('clock', 'ic-sm')}<span>刚错不久立即重做不计入连对（防假会）。请从错题本开启「本轮重测」或 10 分钟后再答。</span></div>`;
      } else if (rec && rec.inWrongBook && fb.streakNow > 0 && rt.prefs.streakEnabled) {
        fbBanner = `<div class="exp-tip-banner">${ic('target', 'ic-sm')}<span>错题连对进度：${fb.streakNow} / ${rt.prefs.streakTarget}</span></div>`;
      }
    }

    return `<div class="exp-box ${isOk ? 'good' : 'bad'}">
      <div class="exp-hd">
        <div class="exp-status">
          ${ic(isOk ? 'checkCircle' : 'xCircle', 'ic-sm')}
          <span>${isOk ? '回答正确' : '回答有误'}</span>
          <span class="exp-ans-pill">${ansLabelHtml}</span>
        </div>
        ${teachAvailable ? `
          <div class="tier-seg" role="group" aria-label="解析深度切换">
            <button class="${mode === 'brief' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="brief">简答</button>
            <button class="${mode === 'teach' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="teach">教学</button>
          </div>` : ''}
      </div>
      <div class="exp-body">${bodyHtml || '<span style="color:var(--ink3);">本题暂无文字解析。</span>'}${fbBanner}</div>
      ${!isMockMode ? `<div class="exp-ft">
        <button class="btn-soft" style="height:30px;font-size:12px;" data-act="redo-q" data-id="${esc(q.id)}">${ic('rotate', 'ic-sm')}<span>${q.kind === 'judge' ? '重做此题' : '重做（换选项）'}</span></button>
        <button class="btn-soft" style="height:30px;font-size:12px;" data-act="edit-note" data-id="${esc(q.id)}">${ic('note', 'ic-sm')}<span>${(rec && rec.note) ? '编辑便签' : '添加便签'}</span></button>
      </div>` : ''}
    </div>`;
  }

  // ===== Render Card by Question Kind =====
  function renderCardHeader(q, rec, idxNum) {
    const g = rt.idx.groupMap.get(q.groupId);
    const t = rt.idx.topicMap.get(q.topicId);
    const isStar = !!(rec && rec.starred);
    const inWb = !!(rec && rec.inWrongBook);
    const gCls = (g && g.accent === 'teal') ? 'b-struct' : 'b-diel';
    const kindLbl = { single: '单选', multi: '多选', judge: '判断', flashcard: '抽背', cloze: '填空', calc: '简答/计算' }[q.kind] || q.kind;
    const isHot = Array.isArray(q.tags) && (q.tags.includes('高频必考') || q.tags.includes('民间错答纠偏'));
    const isCalcTag = Array.isArray(q.tags) && q.tags.includes('计算大题');

    return `<div class="q-head">
      <div class="q-badges">
        ${typeof idxNum === 'number' ? `<span class="badge b-idx">第 ${idxNum + 1} 题</span>` : ''}
        ${g ? `<span class="badge ${gCls}">${esc(g.name)}${q.source ? ' · ' + esc(q.source) : ''}</span>` : ''}
        ${t ? `<span class="badge b-topic">${esc(t.shortName || t.name)}</span>` : ''}
        <span class="badge b-kind">${esc(q.num || q.id)} · ${isCalcTag ? '计算大题' : kindLbl}</span>
        ${isHot ? `<span class="badge b-hot">${q.tags.includes('民间错答纠偏') ? '纠偏排雷' : '高频'}</span>` : ''}
        ${(rec && rec.wrongCount >= 2 && inWb) ? `<span class="badge b-bad">错 ${rec.wrongCount} 次</span>` : ''}
        ${(rec && inWb && rec.streak > 0 && rt.prefs.streakEnabled) ? `<span class="badge b-streak">连对 ${rec.streak}/${rt.prefs.streakTarget}</span>` : ''}
      </div>
      ${!rt.mock ? `<div class="q-quick-acts">
        <button class="q-ic-btn ${isStar ? 'on-star' : ''}" data-act="toggle-star" data-id="${esc(q.id)}" title="标星收藏 (S)" aria-pressed="${isStar}">${ic('star', 'ic-sm')}<span>${isStar ? '已星标' : '星标'}</span></button>
        <button class="q-ic-btn ${inWb ? 'on-wrong' : ''}" data-act="toggle-wrong" data-id="${esc(q.id)}" title="加入或移出错题本 (W)" aria-pressed="${inWb}">${ic('bookmarkX', 'ic-sm')}<span>${inWb ? '错题' : '标错'}</span></button>
      </div>` : ''}
    </div>`;
  }

  function renderChoiceCard(q, idxNum) {
    const isMock = !!rt.mock;
    const rec = isMock ? null : (rt.progress.records || {})[q.id];
    const mockRec = isMock ? rt.mock.answers[q.id] : null;
    const answered = isMock ? (rt.mock.submitted && mockRec !== undefined) : (rec && (rec.status === 'correct' || rec.status === 'wrong'));
    const curDraft = isMock
      ? (rt.mock.drafts[q.id] || (mockRec ? (Array.isArray(mockRec.choice) ? mockRec.choice : []) : []))
      : (rt.multiDraft[q.id] || []);
    const userChoiceArr = isMock
      ? (mockRec && Array.isArray(mockRec.choice) ? mockRec.choice : [])
      : (rec && Array.isArray(rec.choice) ? rec.choice : []);
    const isOk = isMock ? !!(mockRec && mockRec.ok) : !!(rec && rec.status === 'correct');
    const optOrder = engine.getOptOrder(q, rt.progress);

    // Check short options for 2x2 grid on PC
    const maxOptLen = Math.max(...(q.options || []).map(o => strip(o.html).length));
    const useGrid2 = (q.options || []).length === 4 && maxOptLen <= 18;

    let optsHtml = `<div class="opt-list ${useGrid2 ? 'is-grid2' : ''}">`;
    optOrder.forEach((origKey, i) => {
      const opt = (q.options || []).find(x => x.key === origKey);
      if (!opt) return;
      const dispKey = engine.DISP_KEYS[i] || origKey;
      let cls = 'opt-btn';
      let mark = '';
      if (answered) {
        if (q.answer.includes(origKey)) {
          cls += ' correct';
          if (rt.justPickedId === q.id && isOk) cls += ' just-picked';
          mark = `<span class="opt-mark">${ic('check', 'ic-sm')}</span>`;
        } else if (userChoiceArr.includes(origKey)) {
          cls += ' wrong';
          if (rt.justPickedId === q.id && !isOk) cls += ' just-picked';
          mark = `<span class="opt-mark">${ic('x', 'ic-sm')}</span>`;
        } else cls += ' dim';
      } else if (isMock && q.kind === 'single' && userChoiceArr.includes(origKey)) {
        cls += ' selected';
      } else if (q.kind === 'multi' && curDraft.includes(origKey)) {
        cls += ' selected';
      }
      optsHtml += `<button class="${cls}" data-act="${q.kind === 'single' ? 'pick-single' : 'toggle-multi'}" data-id="${esc(q.id)}" data-key="${esc(origKey)}"${answered ? ' aria-disabled="true"' : ''}>
        <span class="opt-k">${dispKey}</span>
        <span class="opt-txt">${san(opt.html)}</span>
        ${mark}
      </button>`;
    });
    optsHtml += '</div>';

    let submitRow = '';
    if (!answered && q.kind === 'multi' && !isMock) {
      submitRow = `<div class="submit-row"><button class="btn-primary" data-act="submit-multi" data-id="${esc(q.id)}" ${curDraft.length === 0 ? 'disabled' : ''}>${curDraft.length === 0 ? '多选题：请至少选 1 项' : `提交答案（已选 ${curDraft.length} 项）`}</button></div>`;
    }

    let expHtml = '';
    if (answered) {
      const dispAns = engine.formatDispAnswer(q, q.answer, optOrder);
      const dispMine = engine.formatDispAnswer(q, userChoiceArr, optOrder);
      const ansLabel = isOk ? `正确 ${dispAns}` : `你选 ${dispMine || '未答'} · 正确 ${dispAns}`;
      expHtml = renderExplanation(q, rec, optOrder, isOk, ansLabel, isMock);
    }

    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (answered ? (isOk ? ' is-done' : ' is-wrong') : '');
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="${q.kind}">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${san(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干附图')}
      ${optsHtml}
      ${submitRow}
      ${expHtml}
      ${!isMock ? renderNoteArea(q, rec) : ''}
    </article>`;
  }

  function renderJudgeCard(q, idxNum) {
    const isMock = !!rt.mock;
    const rec = isMock ? null : (rt.progress.records || {})[q.id];
    const mockRec = isMock ? rt.mock.answers[q.id] : null;
    const answered = isMock ? (rt.mock.submitted && mockRec !== undefined) : (rec && (rec.status === 'correct' || rec.status === 'wrong'));
    const userVal = isMock ? (mockRec ? mockRec.choice : null) : (rec ? rec.choice : null);
    const isOk = isMock ? !!(mockRec && mockRec.ok) : !!(rec && rec.status === 'correct');

    let tCls = 'j-btn is-t', fCls = 'j-btn is-f';
    if (answered) {
      if (q.answer === true) {
        tCls += ' correct' + (rt.justPickedId === q.id && isOk ? ' just-picked' : '');
        fCls += userVal === false ? (' wrong' + (rt.justPickedId === q.id && !isOk ? ' just-picked' : '')) : ' dim';
      } else {
        fCls += ' correct' + (rt.justPickedId === q.id && isOk ? ' just-picked' : '');
        tCls += userVal === true ? (' wrong' + (rt.justPickedId === q.id && !isOk ? ' just-picked' : '')) : ' dim';
      }
    } else if (isMock && mockRec) {
      if (userVal === true) tCls += ' selected';
      if (userVal === false) fCls += ' selected';
    }

    let expHtml = '';
    if (answered) {
      const ansWord = q.answer ? '正确（√）' : '错误（×）';
      const mineWord = userVal === true ? '√' : (userVal === false ? '×' : '未答');
      expHtml = renderExplanation(q, rec, null, isOk, isOk ? `答案 ${ansWord}` : `你选 ${mineWord} · 答案 ${ansWord}`, isMock);
    }

    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (answered ? (isOk ? ' is-done' : ' is-wrong') : '');
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="judge">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${san(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干附图')}
      <div class="judge-row">
        <button class="${tCls}" data-act="pick-judge" data-id="${esc(q.id)}" data-val="true"${answered ? ' aria-disabled="true"' : ''}>${ic('checkCircle', 'ic-sm')}正确（√）</button>
        <button class="${fCls}" data-act="pick-judge" data-id="${esc(q.id)}" data-val="false"${answered ? ' aria-disabled="true"' : ''}>${ic('xCircle', 'ic-sm')}错误（×）</button>
      </div>
      ${expHtml}
      ${!isMock ? renderNoteArea(q, rec) : ''}
    </article>`;
  }

  function renderClozeHtml(answerHtml, qid) {
    const openSet = rt.openClozes[qid] || new Set();
    let idx = 0;
    const replaced = String(answerHtml || '').replace(/\{\{([\s\S]*?)\}\}/g, (_, inner) => {
      const curIdx = idx++;
      const isOpen = openSet.has(curIdx);
      return `<span class="cloze-pill ${isOpen ? 'open' : ''}" data-act="toggle-cloze" data-id="${esc(qid)}" data-cidx="${curIdx}" role="button" tabindex="0">${san(inner)}</span>`;
    });
    return { html: replaced, count: idx };
  }

  function renderFlashCard(q, idxNum) {
    const rec = (rt.progress.records || {})[q.id];
    const isMas = !!(rec && rec.status === 'mastered');
    const isWrg = !!(rec && rec.inWrongBook);
    const isRev = !!rt.revealed[q.id];
    const hasMedia = Array.isArray(q.answerMedia) && q.answerMedia.length > 0;
    const hasTeach = hasExpTeach(q);
    const mode = getActiveExpMode(q);

    const hasExplicitCloze = /\{\{[\s\S]*?\}\}/.test(q.answerHtml || '');
    const useCloze = rt.prefs.clozeMode && hasExplicitCloze;

    let ansArea = '';
    if (!isRev && !useCloze) {
      ansArea = `<button class="flash-mask" data-act="toggle-reveal" data-id="${esc(q.id)}" style="width:100%;">
        ${ic('eye')}<span>${hasMedia && !rt.prefs.imgAlwaysShow ? '点击揭晓答案与矢量图' : '点击揭晓参考答案与采分点'}</span>
      </button>`;
    } else {
      const clozeObj = useCloze
        ? renderClozeHtml(q.answerHtml, q.id)
        : { html: san(String(q.answerHtml || '').replace(/\{\{([\s\S]*?)\}\}/g, '<strong>$1</strong>')), count: 0 };

      let teachHtml = '';
      if (mode === 'teach' && hasTeach) {
        const t = q.expTeach;
        teachHtml = `<div class="teach-stack" style="margin-top:10px;">
          ${t.intuition ? `<div class="teach-block"><div class="teach-lbl">${ic('sparkles', 'ic-sm')}① 人话直觉</div><div>${san(t.intuition)}</div></div>` : ''}
          ${t.derivation ? `<div class="teach-block is-derive"><div class="teach-lbl">② 因果推导链</div><div>${san(t.derivation)}</div></div>` : ''}
          ${t.pitfall ? `<div class="teach-block is-pitfall"><div class="teach-lbl">③ 考场防坑点</div><div>${san(t.pitfall)}</div></div>` : ''}
        </div>`;
      }

      ansArea = `<div class="flash-ans">
        <div class="flash-ans-head">
          <span style="font-size:12px;font-weight:800;color:var(--navy);">${useCloze ? `填空挖空自测（${clozeObj.count} 空 · 点胶囊揭晓）` : '参考答案与采分点'}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${hasTeach ? `<div class="tier-seg">
              <button class="${mode === 'brief' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="brief">简答</button>
              <button class="${mode === 'teach' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="teach">教学</button>
            </div>` : ''}
            ${useCloze
              ? `<button class="btn-soft" style="height:26px;padding:0 8px;font-size:11.5px;" data-act="reveal-clozes" data-id="${esc(q.id)}">全揭晓</button>`
              : `<button class="btn-soft" style="height:26px;padding:0 8px;font-size:11.5px;" data-act="toggle-reveal" data-id="${esc(q.id)}">${ic('eyeOff', 'ic-sm')}遮住</button>`}
          </div>
        </div>
        <div>${clozeObj.html}</div>
        ${teachHtml}
        ${hasMedia && !rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考矢量图') : ''}
      </div>`;
    }

    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (isWrg ? ' is-wrong' : (isMas ? ' is-done' : ''));
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="flashcard">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${san(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干原图')}
      ${hasMedia && rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考矢量图（常显）') : ''}
      ${ansArea}
      <div class="submit-row">
        <button class="btn-ok-outline ${isMas ? 'active' : ''}" data-act="mark-master" data-id="${esc(q.id)}">${ic('check', 'ic-sm')}<span>${isMas ? '已掌握' : '标记掌握'}</span></button>
        <button class="btn-bad-outline ${isWrg ? 'active' : ''}" data-act="mark-wrong-bank" data-id="${esc(q.id)}">${ic('bookmarkX', 'ic-sm')}<span>${isWrg ? '在错题本' : '加入错题'}</span></button>
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
    </article>`;
  }

  // ===== Render Interactive Cloze Card (PS-2026 Fill-in-the-blank) =====
  const CIRCLED = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];
  function renderClozeCard(q, idxNum) {
    const rec = (rt.progress.records || {})[q.id];
    const isMas = !!(rec && rec.status === 'mastered');
    const isWrg = !!(rec && rec.inWrongBook);
    const openSet = rt.openClozes[q.id] || new Set();
    const blanks = Array.isArray(q.blanks) ? q.blanks : [];
    const allOpen = blanks.length > 0 && openSet.size >= blanks.length;
    const anyOpen = openSet.size > 0;
    const hasTeach = hasExpTeach(q);
    const mode = getActiveExpMode(q);

    const stemParts = String(q.stem || '').split(/(\{\{\d+\}\})/);
    const stemHtml = stemParts.map(part => {
      const m = part.match(/^\{\{(\d+)\}\}$/);
      if (!m) return san(part);
      const bi = parseInt(m[1], 10);
      const bObj = blanks.find(x => x.index === bi) || blanks[bi];
      const ansText = (bObj && Array.isArray(bObj.accept) && bObj.accept[0]) || '—';
      const isOpen = openSet.has(bi);
      const cNum = CIRCLED[bi] || `(${bi + 1})`;
      return `<button type="button" class="cloze-inline ${isOpen ? 'open' : ''}" data-act="toggle-cloze" data-id="${esc(q.id)}" data-cidx="${bi}">${isOpen ? `${cNum} ${esc(ansText)}` : `${cNum} 点击揭晓`}</button>`;
    }).join('');

    let expBlock = '';
    if (allOpen || rt.revealed[q.id]) {
      const teachHtml = (mode === 'teach' && hasTeach)
        ? `<div class="teach-stack">
            ${q.expTeach.intuition ? `<div class="teach-block"><div class="teach-lbl">${ic('sparkles', 'ic-sm')}① 人话直觉</div><div>${san(q.expTeach.intuition)}</div></div>` : ''}
            ${q.expTeach.derivation ? `<div class="teach-block is-derive"><div class="teach-lbl">② 因果推导链</div><div>${san(q.expTeach.derivation)}</div></div>` : ''}
            ${q.expTeach.pitfall ? `<div class="teach-block is-pitfall"><div class="teach-lbl">③ 考场防坑点</div><div>${san(q.expTeach.pitfall)}</div></div>` : ''}
          </div>`
        : san(q.expBrief || '');
      expBlock = `<div class="exp-box">
        <div class="exp-hd">
          <div class="exp-status" style="color:var(--navy);">参考解析</div>
          ${hasTeach ? `<div class="tier-seg">
            <button class="${mode === 'brief' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="brief">简答</button>
            <button class="${mode === 'teach' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="teach">教学</button>
          </div>` : ''}
        </div>
        <div class="exp-body">${teachHtml || '<span style="color:var(--ink3);">暂无解析</span>'}</div>
      </div>`;
    }

    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (isWrg ? ' is-wrong' : (isMas ? ' is-done' : ''));
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="cloze">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem" style="line-height:1.85;">${stemHtml}</div>
      <div class="submit-row" style="margin-top:8px;">
        <button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="toggle-all-blanks" data-id="${esc(q.id)}">${ic(allOpen ? 'eyeOff' : 'eye', 'ic-sm')}<span>${allOpen ? '全部遮住' : `全部揭晓（${openSet.size}/${blanks.length}）`}</span></button>
      </div>
      ${expBlock}
      <div class="submit-row">
        <button class="btn-ok-outline ${isMas ? 'active' : ''}" data-act="mark-master" data-id="${esc(q.id)}">${ic('check', 'ic-sm')}<span>${isMas ? '已掌握' : '标记掌握'}</span></button>
        <button class="btn-bad-outline ${isWrg ? 'active' : ''}" data-act="mark-wrong-bank" data-id="${esc(q.id)}">${ic('bookmarkX', 'ic-sm')}<span>${isWrg ? '在错题本' : '加入错题'}</span></button>
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
    </article>`;
  }

  // ===== Render Step-by-Step Calc / Essay Card (EM-2026) =====
  function renderCalcCard(q, idxNum) {
    const rec = (rt.progress.records || {})[q.id];
    const isMas = !!(rec && rec.status === 'mastered');
    const isWrg = !!(rec && rec.inWrongBook);
    const steps = Array.isArray(q.steps) ? q.steps : [];
    const shown = rt.calcStepShown[q.id] || 0;
    const allShown = shown >= steps.length && steps.length > 0;
    const hasAnsMedia = Array.isArray(q.answerMedia) && q.answerMedia.length > 0;
    const hasTeach = hasExpTeach(q);
    const mode = getActiveExpMode(q);

    let stepsHtml = '';
    if (shown > 0) {
      const visible = steps.slice(0, shown);
      stepsHtml = `<div class="step-stack" style="margin-top:10px;">
        ${visible.map((s, i) => `<div class="step-card">
          <div class="step-title"><span class="step-idx">${i + 1}</span><span>${esc(s.title || `步骤 ${i + 1}`)}</span></div>
          <div class="step-body">${san(s.content || '')}</div>
        </div>`).join('')}
      </div>`;
    }

    let teachBlock = '';
    if (allShown && hasTeach) {
      teachBlock = `<div class="exp-box" style="margin-top:10px;">
        <div class="exp-hd">
          <span class="exp-status" style="color:var(--navy);">解析视图</span>
          <div class="tier-seg">
            <button class="${mode === 'brief' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="brief">标准</button>
            <button class="${mode === 'teach' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="teach">教学</button>
          </div>
        </div>
        ${mode === 'teach' ? `<div class="exp-body"><div class="teach-stack">
          ${q.expTeach.intuition ? `<div class="teach-block"><div class="teach-lbl">${ic('sparkles', 'ic-sm')}① 人话直觉</div><div>${san(q.expTeach.intuition)}</div></div>` : ''}
          ${q.expTeach.derivation ? `<div class="teach-block is-derive"><div class="teach-lbl">② 因果推导链</div><div>${san(q.expTeach.derivation)}</div></div>` : ''}
          ${q.expTeach.pitfall ? `<div class="teach-block is-pitfall"><div class="teach-lbl">③ 考场防坑点</div><div>${san(q.expTeach.pitfall)}</div></div>` : ''}
        </div></div>` : ''}
      </div>`;
    }

    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (isWrg ? ' is-wrong' : (isMas ? ' is-done' : ''));
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="calc">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${san(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题目原图（常显）')}
      ${hasAnsMedia && rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考图示（常显）') : ''}
      ${shown === 0 ? `<button class="flash-mask" data-act="calc-next-step" data-id="${esc(q.id)}" style="width:100%;">
        ${ic('eye')}<span>${steps.length > 1 ? `分步展开提示（共 ${steps.length} 步）` : '点击展开参考答案'}</span>
      </button>` : `${stepsHtml}${allShown && hasAnsMedia && !rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考图示') : ''}${teachBlock}`}
      <div class="submit-row" style="margin-top:8px;">
        ${!allShown ? `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-next-step" data-id="${esc(q.id)}">看下一步（${shown}/${steps.length}）</button>` : ''}
        ${!allShown ? `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-show-all" data-id="${esc(q.id)}">展开全部</button>` : `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-hide-all" data-id="${esc(q.id)}">${ic('eyeOff', 'ic-sm')}<span>收起解答</span></button>`}
      </div>
      <div class="submit-row">
        <button class="btn-ok-outline ${isMas ? 'active' : ''}" data-act="mark-master" data-id="${esc(q.id)}">${ic('check', 'ic-sm')}<span>${isMas ? '已掌握' : '标记掌握'}</span></button>
        <button class="btn-bad-outline ${isWrg ? 'active' : ''}" data-act="mark-wrong-bank" data-id="${esc(q.id)}">${ic('bookmarkX', 'ic-sm')}<span>${isWrg ? '在错题本' : '加入错题'}</span></button>
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
    </article>`;
  }

  function renderCard(id, idxNum) {
    const q = rt.idx.qMap.get(id);
    if (!q) return '';
    if (q.kind === 'single' || q.kind === 'multi') return renderChoiceCard(q, idxNum);
    if (q.kind === 'judge') return renderJudgeCard(q, idxNum);
    if (q.kind === 'cloze') return renderClozeCard(q, idxNum);
    if (q.kind === 'calc') return renderCalcCard(q, idxNum);
    return renderFlashCard(q, idxNum);
  }

  // ===== Mock Exam Banner & Result Card =====
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderMockBanner() {
    if (!rt.mock) return '';
    if (!rt.mock.submitted) {
      const doneCnt = rt.mock.items.filter(it => rt.mock.answers[it.id] !== undefined).length;
      const leftSec = Math.max(0, Math.round((rt.mock.endAt - Date.now()) / 1000));
      return `<div class="mock-banner">
        <div class="mock-banner-left">
          <span class="mock-timer ${leftSec <= 180 ? 'urgent' : ''}" id="mock-timer-val">${formatClock(leftSec)}</span>
          <div style="font-size:13px;font-weight:700;color:var(--navy);">
            ${esc(rt.mock.preset.name)} · 已答 ${doneCnt}/${rt.mock.items.length}（满分 ${rt.mock.maxScore} 分）
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn-primary" style="height:34px;padding:0 14px;font-size:13px;" data-act="submit-mock">交卷出分</button>
          <button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="exit-mock">退出</button>
        </div>
      </div>`;
    }
    const res = rt.mock.result;
    return `<div class="mock-result-card">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:12.5px;color:var(--ink3);font-weight:700;">模考交卷诊断 · ${esc(rt.mock.preset.name)}</div>
          <div class="mock-score-big">${res.score} <span style="font-size:16px;color:var(--ink3);">/ ${res.maxScore} 分</span></div>
          <div style="font-size:13px;color:var(--ink2);margin-top:2px;">答对 ${res.okCount}/${res.total} 题 · 用时 ${formatClock(res.durationSec)} · 错题已自动加入错题本</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn-primary" style="height:36px;font-size:13px;" data-act="start-mock" data-val="${esc(rt.mock.preset.id)}">再考一套</button>
          <button class="btn-soft" style="height:36px;font-size:13px;" data-act="exit-mock">返回刷题</button>
        </div>
      </div>
      <div class="mock-diag-grid">
        ${res.byTopic.map(t => `<div class="mock-diag-item ${t.acc < 75 ? 'weak' : ''}">
          <div style="font-weight:700;">${esc(t.name)}</div>
          <div style="color:${t.acc < 75 ? 'var(--red)' : 'var(--green)'};font-weight:800;">${t.ok}/${t.total}（${t.acc}%）</div>
        </div>`).join('')}
      </div>
    </div>`;
  }

  // ===== Render Main Column =====
  function renderMain(ids) {
    const el = document.getElementById('main-col');
    let html = renderStatusBar(ids);

    if (rt.mock) {
      html += renderMockBanner();
    } else if (rt.tab === 'wrong' && ids.length > 0) {
      if (rt.retestRoundIds) {
        html += `<div class="context-bar is-retest">
          <span>正在进行「本轮错题重测」（已完成 ${rt.retestDoneIds.size}/${ids.length} 题 · 答对计入防假会连对）</span>
          <button class="pill-btn" data-act="exit-retest">结束本轮</button>
        </div>`;
      } else {
        html += `<div class="context-bar">
          <span>错题本共 ${ids.length} 题${rt.prefs.streakEnabled ? ` · 需跨轮或间隔10分钟连对 ${rt.prefs.streakTarget} 次移出` : ''}</span>
          <div style="display:flex;gap:6px;">
            <button class="pill-btn is-teal" data-act="start-retest">${ic('rotate', 'ic-sm')}<span>开启本轮重测</span></button>
            <button class="pill-btn is-danger" data-act="clear-wrong">清空</button>
          </div>
        </div>`;
      }
    }

    if (ids.length === 0) {
      html += `<div class="empty-state">
        ${ic(rt.tab === 'wrong' ? 'checkCircle' : 'search', 'ic-lg')}
        <b>${rt.tab === 'wrong' ? '错题本已清空！' : '当前筛选下没有题目'}</b>
        <div style="font-size:13px;margin-bottom:14px;">${rt.tab === 'wrong' ? '目前没有待攻克的错题，可以去抽背库巩固或开启限时模考检验。' : '试着放宽筛选条件，或取消「仅看未做 / 仅看星标」。'}</div>
        ${rt.tab !== 'wrong' ? `<button class="btn-primary" data-act="reset-filters">${ic('rotate', 'ic-sm')}重置筛选</button>` : ''}
      </div>`;
    } else if (rt.prefs.viewMode === 'focus' && !(rt.mock && rt.mock.submitted)) {
      let curIdx = rt.focusIdx[rt.tab] || 0;
      if (curIdx >= ids.length) curIdx = ids.length - 1;
      if (curIdx < 0) curIdx = 0;
      rt.focusIdx[rt.tab] = curIdx;
      html += renderCard(ids[curIdx], curIdx);
      html += `<div class="focus-nav">
        <button class="focus-btn" data-act="focus-prev" ${curIdx <= 0 ? 'disabled' : ''}>${ic('chevLeft', 'ic-sm')}<span>上一题</span></button>
        <button class="focus-btn mid" data-open="sheet-modal">${ic('grid', 'ic-sm')}<span>答题卡 ${curIdx + 1}/${ids.length}</span></button>
        <button class="focus-btn primary" data-act="focus-next" ${curIdx >= ids.length - 1 ? 'disabled' : ''}><span>下一题</span>${ic('chevRight', 'ic-sm')}</button>
      </div>`;
      html += `<div class="kbd-hint">快捷键：<kbd class="kbd">←</kbd><kbd class="kbd">→</kbd> 切题 · <kbd class="kbd">1</kbd>-<kbd class="kbd">4</kbd> 选择 · <kbd class="kbd">Y</kbd>/<kbd class="kbd">N</kbd> 判断 · <kbd class="kbd">E</kbd> 切换教学 · <kbd class="kbd">Space</kbd> 揭晓 · <kbd class="kbd">/</kbd> 搜索 · <kbd class="kbd">C</kbd> 速查 · <kbd class="kbd">?</kbd> 全部</div>`;
    } else {
      const start = rt.listPage * rt.LIST_PAGE_SIZE;
      const slice = rt.mock ? ids : ids.slice(start, start + rt.LIST_PAGE_SIZE);
      slice.forEach((id, i) => { html += renderCard(id, rt.mock ? i : (start + i)); });
      if (!rt.mock && ids.length > rt.LIST_PAGE_SIZE) {
        const totalPages = Math.ceil(ids.length / rt.LIST_PAGE_SIZE);
        html += `<div class="pager-bar">
          <button class="btn-soft" data-act="page-prev" ${rt.listPage <= 0 ? 'disabled' : ''}>上一页</button>
          <span style="font-size:13px;color:var(--ink2);font-weight:700;">第 ${rt.listPage + 1} / ${totalPages} 页</span>
          <button class="btn-soft" data-act="page-next" ${rt.listPage >= totalPages - 1 ? 'disabled' : ''}>下一页</button>
        </div>`;
      }
    }

    html += `<div class="footer-note">Serenty · ${appMode === 'standalone' ? '单科离线便携版 · ' : '多科离线刷题引擎 · '}${esc(rt.course.courseMeta.title)}（${rt.idx.total} 题）· 进度自动保存</div>`;
    el.innerHTML = html;
  }

  // ===== Render PC Right Workbench =====
  function renderWorkbench(ids) {
    const el = document.getElementById('pc-workbench');
    const layoutEl = document.getElementById('layout');
    layoutEl.classList.toggle('wb-collapsed', !rt.prefs.sidebarOpen);
    if (!rt.idx) { el.innerHTML = ''; return; }

    const stats = engine.computeOverallStats(rt.idx, rt.progress);
    const diag = engine.computeTopicDiagnostics(rt.idx, rt.progress);
    const curIdx = rt.prefs.viewMode === 'focus' ? (rt.focusIdx[rt.tab] || 0) : -1;
    const sheetSlice = ids.slice(0, 120);

    const sheetDots = sheetSlice.map((id, i) => {
      const st = getItemDotStatus(id);
      return `<button class="s-dot ${st === 'ok' ? 'ok' : (st === 'bad' ? 'bad' : '')} ${i === curIdx ? 'cur' : ''}" data-act="jump-idx" data-val="${i}">${i + 1}</button>`;
    }).join('');

    const weakTopic = diag.weakest[0];
    el.innerHTML = `
      <div class="wb-card">
        <div class="wb-mini-stats">
          <div class="wb-mini-cell"><div class="wb-mini-val">${stats.done}/${stats.total}</div><div class="wb-mini-lbl">总进度</div></div>
          <div class="wb-mini-cell"><div class="wb-mini-val">${stats.objAcc === null ? '--' : stats.objAcc + '%'}</div><div class="wb-mini-lbl">正确率</div></div>
          <div class="wb-mini-cell"><div class="wb-mini-val" style="color:${stats.wrongBook > 0 ? 'var(--red)' : 'var(--green)'};">${stats.wrongBook}</div><div class="wb-mini-lbl">待清错题</div></div>
        </div>
      </div>
      <div class="wb-card">
        <div class="wb-hd"><span>${ic('grid', 'ic-sm')} 当前答题卡</span><button class="pill-btn" style="height:24px;font-size:11.5px;padding:0 8px;" data-act="jump-next-todo">下一未做</button></div>
        <div class="wb-sheet-grid">${sheetDots || '<span style="grid-column:1/-1;color:var(--ink3);font-size:12px;">暂无题目</span>'}</div>
      </div>
      <div class="wb-card">
        <div class="wb-hd"><span>${ic('target', 'ic-sm')} 全题型薄弱诊断</span>${weakTopic ? `<button class="pill-btn is-danger" style="height:24px;font-size:11.5px;padding:0 8px;" data-act="drill-topic" data-val="${esc(weakTopic.topicId)}">专刷弱项</button>` : ''}</div>
        <div class="wb-topic-list">
          ${diag.stats.map(t => `<div class="wb-topic-row ${t.isWeak ? 'weak' : ''}" data-act="drill-topic" data-val="${esc(t.topicId)}" title="${esc(t.name)}（${t.done}/${t.total}）">
            <span class="wb-t-name">${esc(t.shortName)}</span>
            <span class="wb-t-bar"><i style="width:${t.acc === null ? 0 : t.acc}%"></i></span>
            <span class="wb-t-acc">${t.acc === null ? '--' : t.acc + '%'}</span>
          </div>`).join('')}
        </div>
      </div>
      ${(rt.progress.mockHistory && rt.progress.mockHistory.length > 0) ? `
      <div class="wb-card">
        <div class="wb-hd"><span>${ic('clock', 'ic-sm')} 最近模考成绩</span></div>
        ${rt.progress.mockHistory.slice(0, 3).map(h => `<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0;border-bottom:1px solid var(--card-border);">
          <span style="color:var(--ink2);">${esc(h.presetName || h.presetId)}</span>
          <strong class="num" style="color:var(--navy);">${h.score}/${h.maxScore}</strong>
        </div>`).join('')}
      </div>` : ''}`;
  }

  function renderAll() {
    if (!rt.course || !rt.idx) return;
    const ids = getFilteredIds();
    rt.lastRenderedIds = ids;
    renderTopbar();
    renderMain(ids);
    renderWorkbench(ids);
    syncComboEmbers();
    rt.justPickedId = '';
    rt.cardAnimId = '';
  }

  function patchCardInPlace(qid) {
    if (!rt.course || !rt.idx) return;
    const ids = getFilteredIds();
    rt.lastRenderedIds = ids;
    const existing = document.querySelector(`#main-col .q-card[data-id="${CSS.escape ? CSS.escape(qid) : qid}"]`);
    const idxNum = ids.indexOf(qid);
    if (existing && idxNum >= 0) {
      const wrap = document.createElement('div');
      wrap.innerHTML = renderCard(qid, idxNum);
      const nextEl = wrap.firstElementChild;
      if (nextEl) existing.replaceWith(nextEl);
      // Lightweight status bar streak/scope update
      const sbInfo = document.querySelector('#main-col .status-bar .status-info');
      if (sbInfo) {
        const streakBadge = (!rt.mock && rt.sessionStreak >= 2) ? `<span class="streak-pill" title="本轮连续答对">连对 ${rt.sessionStreak}</span>` : '';
        sbInfo.innerHTML = `<span class="status-text" title="${esc(buildScopeLabel(ids))}">${esc(buildScopeLabel(ids))}</span>${streakBadge}`;
      }
      renderTopbar();
      renderWorkbench(ids);
      syncComboEmbers();
      rt.justPickedId = '';
      rt.cardAnimId = '';
      return;
    }
    renderAll();
  }

  // ===== Render Modals / Drawers =====
  function renderFilterModal() {
    const body = document.getElementById('filter-body');
    const sources = getSourcesForTab();
    const groups = (rt.course.courseMeta && rt.course.courseMeta.groups) || [];
    const topics = (rt.course.courseMeta && rt.course.courseMeta.topics) || [];
    const presets = (rt.course.courseMeta && rt.course.courseMeta.mockPresets) || [];

    body.innerHTML = `
      <div class="panel-sec">
        <div class="panel-h">刷什么 · 范围筛选</div>
        ${rt.tab === 'wrong' ? `
          <div class="chip-row">
            ${[['all', '全部错题'], ['choice', '选择题'], ['judge', '判断题'], ['bank', '填空/抽背/大题']].map(([k, l]) =>
              `<button class="chip ${rt.wrongFilter === k ? 'on' : ''}" data-act="set-wrong-filter" data-val="${k}">${l}</button>`).join('')}
          </div>` : `
          <div class="chip-row">
            <button class="chip ${rt.groupFilter === 'all' ? 'on' : ''}" data-act="set-group" data-val="all">全部分组</button>
            ${groups.map(g => `<button class="chip ${rt.groupFilter === g.id ? (g.accent === 'teal' ? 'on-teal' : 'on') : ''}" data-act="set-group" data-val="${esc(g.id)}">${esc(g.name)}</button>`).join('')}
          </div>
          ${sources.length > 1 ? `<div class="chip-row">
            <button class="chip ${rt.sourceFilter === 'all' ? 'on' : ''}" data-act="set-source" data-val="all">全部试卷</button>
            ${sources.map(s => `<button class="chip ${rt.sourceFilter === s ? 'on' : ''}" data-act="set-source" data-val="${esc(s)}">${esc(s)}</button>`).join('')}
          </div>` : ''}
          <div class="chip-row">
            <button class="chip ${rt.topicFilter === 'all' ? 'on' : ''}" data-act="set-topic" data-val="all">全部专题</button>
            ${topics.map(t => `<button class="chip ${rt.topicFilter === t.id ? 'on-teal' : ''}" data-act="set-topic" data-val="${esc(t.id)}">${esc(t.shortName || t.name)}</button>`).join('')}
          </div>`}
        <div class="switch-row">
          <div class="sw-txt"><b>仅看未做 / 未掌握</b><small>专注新题，自动隐藏已完成项</small></div>
          <button class="toggle-btn" data-act="toggle-unseen" aria-pressed="${rt.onlyUnseen}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>仅看疑难星标</b><small>集中回看手动标星的重点题</small></div>
          <button class="toggle-btn" data-act="toggle-starred-only" aria-pressed="${rt.onlyStarred}"></button>
        </div>
      </div>

      <div class="panel-sec">
        <div class="panel-h">怎么刷 · 浏览与记忆模式</div>
        <div class="chip-row">
          <button class="chip ${rt.prefs.viewMode === 'focus' ? 'on' : ''}" data-act="set-view-mode" data-val="focus">单题专注</button>
          <button class="chip ${rt.prefs.viewMode === 'list' ? 'on' : ''}" data-act="set-view-mode" data-val="list">列表通刷</button>
          <button class="chip" data-act="shuffle-order">${ic('shuffle', 'ic-sm')}打乱本组顺序</button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>答对自动切题</b><small>单题模式下答对自动进下一题</small></div>
          <button class="toggle-btn" data-act="toggle-pref" data-val="autoNext" aria-pressed="${rt.prefs.autoNext}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>错题连对 ${rt.prefs.streakTarget} 次移出</b><small>防假会冷却保护，真正掌握才移出</small></div>
          <button class="toggle-btn" data-act="toggle-pref" data-val="streakEnabled" aria-pressed="${rt.prefs.streakEnabled}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>顽固错题置顶</b><small>按答错次数从高到低排序错题</small></div>
          <button class="toggle-btn" data-act="toggle-pref" data-val="pinStubbornWrong" aria-pressed="${rt.prefs.pinStubbornWrong}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>抽背仅遮采分点</b><small>逐个点击填空自测，不遮小标题</small></div>
          <button class="toggle-btn" data-act="toggle-pref" data-val="clozeMode" aria-pressed="${rt.prefs.clozeMode}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>抽背矢量图常显</b><small>先看图再回忆文字采分点</small></div>
          <button class="toggle-btn" data-act="toggle-pref" data-val="imgAlwaysShow" aria-pressed="${rt.prefs.imgAlwaysShow}"></button>
        </div>
      </div>

      ${presets.length > 0 ? `
      <div class="panel-sec">
        <div class="panel-h">考场限时仿真模考</div>
        <div class="chip-row">
          ${presets.map(p => `<button class="chip on-amber" data-act="start-mock" data-val="${esc(p.id)}">${ic('clock', 'ic-sm')}${esc(p.name)}（${p.durationMin}分）</button>`).join('')}
        </div>
      </div>` : ''}
    `;
  }

  async function renderBookshelfModal() {
    const body = document.getElementById('bookshelf-body');
    const list = await store.listCourses();
    rt.coursesList = list;
    const cards = await Promise.all(list.map(async c => {
      const p = await store.loadProgress(c.courseId);
      const recs = (p && p.records) || {};
      const done = Object.keys(recs).filter(k => recs[k] && ['correct', 'wrong', 'mastered'].includes(recs[k].status)).length;
      const wrong = Object.keys(recs).filter(k => recs[k] && recs[k].inWrongBook).length;
      const pct = c.questionCount > 0 ? Math.min(100, Math.round((done / c.questionCount) * 100)) : 0;
      const active = rt.course && rt.course.courseMeta.courseId === c.courseId;
      const fullPack = await store.loadCourse(c.courseId);
      const accent = (fullPack && fullPack.courseMeta && fullPack.courseMeta.accent) || 'navy';
      const eggBadge = (p && p.easterEggUnlockedAt > 0 && active)
        ? `<button class="egg-trophy-btn" data-act="replay-easter-egg" title="重温做题王通关彩蛋">🏆 做题王</button>`
        : '';
      return `<div class="course-card ${active ? 'active' : ''}" data-act="switch-course" data-val="${esc(c.courseId)}">
        <div class="course-card-top">
          <span class="course-card-title"><span class="cc-dot accent-${esc(accent)}"></span>${esc(c.title)}</span>
          <span style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;">${eggBadge}${!c.isBuiltin ? `<button class="q-ic-btn" data-act="delete-course" data-val="${esc(c.courseId)}" title="删除此导入课程">${ic('trash', 'ic-sm')}</button>` : `<span class="badge ${active ? 'b-diel' : 'b-topic'}">${active ? '当前' : '内置'}</span>`}</span>
        </div>
        <div class="course-card-meta">${esc(c.subtitle || '')} · 已刷 ${done}/${c.questionCount}（${pct}%）· 错题 ${wrong}</div>
        <div class="cc-bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }));

    let repHtml = '';
    if (rt.importReport) {
      const r = rt.importReport;
      repHtml = `<div class="val-report ${r.ok ? 'ok' : 'err'}">
        <b>${r.ok ? '校验通过并已导入' : '导入被质检门禁拦截'}</b>
        <div style="margin-top:4px;">${esc(r.message)}</div>
        ${(r.errors || []).slice(0, 5).map(e => `<div>• [${esc(e.code)}] ${esc(e.ref)}: ${esc(e.msg)}</div>`).join('')}
        ${(r.warnings || []).length > 0 ? `<div style="margin-top:4px;color:var(--amber);">提示告警：${r.warnings.length} 条</div>` : ''}
      </div>`;
    }

    body.innerHTML = `
      ${cards.join('')}
      <div class="drop-zone" id="import-drop-zone">
        ${ic('upload', 'ic-lg')}
        <div style="margin-top:6px;font-weight:700;">导入新专业课题库包（*.course.json）</div>
        <div style="font-size:12px;margin:4px 0 10px;">支持拖入文件到窗口任意位置，自动执行 Schema v1 质检</div>
        <button class="btn-primary" style="height:34px;font-size:13px;" data-act="trigger-import-course">选择 JSON 文件</button>
      </div>
      ${repHtml}`;
  }

  function renderCheatModal() {
    const body = document.getElementById('cheat-body');
    const sheets = (rt.course && rt.course.cheatSheets) || [];
    const kw = (rt.cheatHighlight || '').trim();
    const escKw = kw ? kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
    const kwRe = escKw ? new RegExp('(' + escKw + ')', 'gi') : null;
    const fmt = (s) => {
      const safe = san(s);
      if (!kwRe) return safe;
      return safe.split(/(<[^>]+>)/).map(tok => tok.startsWith('<') ? tok : tok.replace(kwRe, '<mark class="hl">$1</mark>')).join('');
    };
    body.innerHTML = sheets.map(cs => {
      const blocksHtml = (cs.blocks || []).map(b => {
        if (b.type === 'list') {
          return `${b.heading ? `<div style="font-weight:800;margin-bottom:4px;">${esc(b.heading)}</div>` : ''}
          <ul>${(b.items || []).map(it => `<li>${fmt(it)}</li>`).join('')}</ul>`;
        }
        if (b.type === 'table') {
          return `<table class="errata-mini">
            <thead><tr>${(b.headers || []).map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${(b.rows || []).map(row => `<tr>${row.map(c => `<td>${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>`;
        }
        return '';
      }).join('');
      return `<details class="cs-sec" ${cs.defaultOpen !== false ? 'open' : ''}>
        <summary><span>${esc(cs.title)}</span>${ic('chevDown', 'ic-sm')}</summary>
        <div class="cs-body">${blocksHtml}</div>
      </details>`;
    }).join('') || '<div style="color:var(--ink3);text-align:center;padding:24px;">当前课程未配置速查表</div>';
  }

  function renderSheetModal() {
    const body = document.getElementById('sheet-body');
    const ids = rt.lastRenderedIds || [];
    const curIdx = rt.prefs.viewMode === 'focus' ? (rt.focusIdx[rt.tab] || 0) : -1;
    body.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12.5px;color:var(--ink2);">
      <span>共 ${ids.length} 题（绿对 / 红错 / 灰未做）</span>
      <button class="pill-btn" data-act="jump-next-todo">跳到下一未做</button>
    </div>
    <div class="sheet-grid-modal">
      ${ids.map((id, i) => {
        const st = getItemDotStatus(id);
        return `<button class="s-dot ${st === 'ok' ? 'ok' : (st === 'bad' ? 'bad' : '')} ${i === curIdx ? 'cur' : ''}" data-act="jump-idx" data-val="${i}">${i + 1}</button>`;
      }).join('')}
    </div>`;
  }

  function renderSearchModal() {
    const resEl = document.getElementById('search-results');
    const kw = (rt.searchKw || '').trim();
    if (!kw) {
      resEl.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:28px 12px;font-size:13px;">输入关键词跨全库检索选择题、判断题、抽背与速查勘误表</div>';
      return;
    }
    const { questions, cheatHits } = engine.globalSearch(rt.idx, rt.progress, kw, 50);
    if (questions.length === 0 && cheatHits.length === 0) {
      resEl.innerHTML = `<div style="text-align:center;color:var(--ink3);padding:24px;">未找到与「${esc(kw)}」相关的内容</div>`;
      return;
    }
    let html = '';
    if (cheatHits.length > 0) {
      html += `<div class="panel-h">速查口诀与勘误（${cheatHits.length} 条）</div>`;
      html += cheatHits.slice(0, 8).map(h => `<div class="search-hit" data-act="open-cheat-kw" data-val="${esc(kw)}">
        <div class="search-hit-hd"><span class="badge b-hot">${esc(h.sheetTitle)}</span></div>
        <div class="search-hit-body">${engine.highlightText(h.text, kw)}</div>
      </div>`).join('');
    }
    if (questions.length > 0) {
      html += `<div class="panel-h" style="margin-top:10px;">题库命中（${questions.length} 题）</div>`;
      html += questions.map(h => `<div class="search-hit" data-act="jump-search-q" data-id="${esc(h.id)}">
        <div class="search-hit-hd">
          <span class="badge b-diel">${esc(h.num)}</span>
          <span class="badge b-topic">${esc(h.topicName || h.source)}</span>
        </div>
        <div class="search-hit-body">${engine.highlightText(h.snippet, kw)}</div>
      </div>`).join('');
    }
    resEl.innerHTML = html;
  }

  function renderSettingsModal() {
    const body = document.getElementById('settings-body');
    const backend = store.getBackendInfo();
    const st = rt.validation ? rt.validation.stats : {};
    const code = merge.encodeProgressCode(rt.progress);

    body.innerHTML = `
      <div class="panel-sec">
        <div class="panel-h">阅读与默认偏好</div>
        <div class="switch-row">
          <div class="sw-txt"><b>夜间护眼模式</b><small>暖炭暗底，原图保留柔和纸底不反色</small></div>
          <button class="toggle-btn" data-act="toggle-theme" aria-pressed="${rt.prefs.theme === 'dark'}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>题干字体风格</b><small>书卷衬线沉浸阅读，无衬线更紧凑</small></div>
          <div class="tier-seg">
            <button class="${rt.prefs.fontStyle !== 'sans' ? 'on' : ''}" data-act="set-font-style" data-val="serif">衬线</button>
            <button class="${rt.prefs.fontStyle === 'sans' ? 'on' : ''}" data-act="set-font-style" data-val="sans">无衬线</button>
          </div>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>启动开屏动画</b><small>2.6 秒做题王粒子汇聚，轻触跳过</small></div>
          <button class="toggle-btn" data-act="toggle-splash" aria-pressed="${rt.prefs.splashEnabled !== false}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>刷题交互粒子</b><small>答对消散、连对火星与星尘反馈</small></div>
          <button class="toggle-btn" data-act="toggle-particles" aria-pressed="${rt.prefs.particlesEnabled !== false}"></button>
        </div>
        ${(rt.progress && rt.progress.easterEggUnlockedAt > 0) ? `
        <div class="switch-row">
          <div class="sw-txt"><b>做题王通关彩蛋</b><small>本课选择题已刷完，可随时重温</small></div>
          <button class="egg-trophy-btn" data-act="replay-easter-egg">🏆 重温彩蛋</button>
        </div>` : ''}
        <div class="switch-row">
          <div class="sw-txt"><b>答题轻音效</b><small>答对/答错柔和木琴提示音（默认静音）</small></div>
          <button class="toggle-btn" data-act="toggle-sound" aria-pressed="${!!rt.prefs.soundEnabled}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>默认解析档位</b><small>一刷推荐教学，二刷推荐简答</small></div>
          <div class="tier-seg">
            <button class="${rt.prefs.defaultExpMode === 'brief' ? 'on' : ''}" data-act="set-default-exp" data-val="brief">简答</button>
            <button class="${rt.prefs.defaultExpMode === 'teach' ? 'on' : ''}" data-act="set-default-exp" data-val="teach">教学</button>
          </div>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>快捷键速查表（?）</b><small>PC 端全键盘飙车刷题流</small></div>
          <button class="btn-soft" style="height:30px;font-size:12px;" data-open="shortcut-modal">查看</button>
        </div>
      </div>

      <div class="panel-sec">
        <div class="panel-h">当前课程质检摘要</div>
        <div style="padding:10px 12px;border-radius:10px;background:var(--surface2);font-size:12.5px;line-height:1.7;border:1px solid var(--card-border);">
          <div>存储引擎：<strong>${esc(backend.backend)}</strong> · 模式：<strong>${appMode}</strong></div>
          <div>题库统计：共 <strong>${st.total || 0}</strong> 题（单选 ${st.single || 0} / 多选 ${st.multi || 0} / 判断 ${st.judge || 0} / 填空 ${st.cloze || 0} / 抽背 ${st.flashcard || 0} / 简答计算 ${st.calc || 0}）</div>
          <div>增强覆盖：含傻瓜教学 <strong>${st.expTeach || 0}</strong> 题 · 矢量图 <strong>${st.svgAssets || 0}</strong> 张 · 原图 <strong>${st.imgAssets || 0}</strong> 张 · 校验错误 <strong>${rt.validation ? rt.validation.errors.length : 0}</strong></div>
        </div>
      </div>

      ${(backend.capabilities && backend.capabilities.canChooseDataDir) ? `
      <div class="panel-sec">
        <div class="panel-h">桌面端数据目录（独立落盘 · 可指向云盘）</div>
        <div style="padding:10px 12px;border-radius:10px;background:var(--surface2);font-size:12px;line-height:1.6;border:1px solid var(--card-border);margin-bottom:8px;word-break:break-all;">
          <div style="color:var(--ink3);margin-bottom:2px;">当前存档目录${backend.isCustomDir ? '（自定义）' : '（默认）'}：</div>
          <div style="font-family:var(--font-mono);color:var(--ink);">${esc(backend.dataDir || '—')}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft" style="flex:1;" data-act="choose-data-dir">更改数据目录</button>
          ${backend.isCustomDir ? `<button class="btn-soft" style="flex:1;" data-act="reset-data-dir">恢复默认目录</button>` : ''}
        </div>
      </div>` : ''}

      <div class="panel-sec">
        <div class="panel-h">跨设备进度备份与智能合并</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <button class="btn-soft" style="flex:1;" data-act="export-prog-json">${ic('download', 'ic-sm')}导出 progress.json</button>
          <button class="btn-soft" style="flex:1;" data-act="trigger-import-prog">${ic('upload', 'ic-sm')}导入 JSON（合并）</button>
        </div>
        <div style="font-size:12px;color:var(--ink3);margin-bottom:4px;">进度码（兼容 <code>UQZ1:</code> / <code>HVI1:</code> / <code>PS1:</code> / <code>EM1:</code>，防跨课串导）</div>
        <textarea class="code-area" id="backup-out" readonly>${esc(code)}</textarea>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button class="btn-primary" style="height:34px;font-size:12.5px;" data-act="copy-code">复制当前进度码</button>
        </div>
        <textarea class="code-area" id="backup-in" style="margin-top:10px;" placeholder="粘贴 UQZ1: / HVI1: / PS1: / EM1: 进度码"></textarea>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap;">
          <div class="tier-seg">
            <button class="${rt.mergeMode === 'smart' ? 'on' : ''}" data-act="set-merge-mode" data-val="smart">智能合并</button>
            <button class="${rt.mergeMode === 'overwrite' ? 'on' : ''}" data-act="set-merge-mode" data-val="overwrite">完全覆盖</button>
          </div>
          <button class="btn-primary" style="height:34px;font-size:12.5px;" data-act="import-code">恢复进度</button>
        </div>
      </div>

      <div class="panel-sec">
        <div class="panel-h">打印与危险操作</div>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button class="btn-soft" style="flex:1;" data-act="print-wrongbook">${ic('printer', 'ic-sm')}错题精简打印视图</button>
        </div>
        <button class="btn-danger-full" data-act="reset-all-progress">${ic('trash', 'ic-sm')}清空当前课程全部进度并换序</button>
      </div>
      <div class="settings-credit">
        <span class="sc-mark">${brandLogoSvg()}</span>
        <span>Serenty · 作者：潇黎知府九日</span>
      </div>`;
  }

  // ===== Open / Close Modals (iOS Safari scroll-lock without bleed or jump) =====
  function syncBodyLock() {
    const any = !!document.querySelector('.modal-mask.open, .lb-mask.open');
    if (any && !bodyLocked) {
      lockedScrollY = window.scrollY || window.pageYOffset || 0;
      document.body.style.position = 'fixed';
      document.body.style.top = (-lockedScrollY) + 'px';
      document.body.classList.add('modal-open');
      bodyLocked = true;
    } else if (!any && bodyLocked) {
      document.body.classList.remove('modal-open');
      document.body.style.position = '';
      document.body.style.top = '';
      window.scrollTo(0, lockedScrollY);
      bodyLocked = false;
    }
  }
  function openModal(id) {
    clearAutoNext();
    if (id === 'filter-modal') renderFilterModal();
    else if (id === 'bookshelf-modal') renderBookshelfModal();
    else if (id === 'cheat-modal') renderCheatModal();
    else if (id === 'sheet-modal') renderSheetModal();
    else if (id === 'settings-modal') renderSettingsModal();
    else if (id === 'search-modal') {
      renderSearchModal();
      setTimeout(() => { const inp = document.getElementById('global-search-input'); if (inp) inp.focus(); }, 80);
    }
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
    syncBodyLock();
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
    syncBodyLock();
  }
  function closeAllModals() {
    document.querySelectorAll('.modal-mask.open').forEach(el => el.classList.remove('open'));
    closeLightbox();
    syncBodyLock();
  }

  // ===== Lightbox =====
  function applyLbScale() {
    const inner = document.getElementById('lb-inner');
    inner.style.width = Math.round(rt.lbScale * 100) + '%';
    document.getElementById('lb-pct').textContent = Math.round(rt.lbScale * 100) + '%';
  }
  function openLightbox(assetId, cap) {
    const a = rt.course && rt.course.assets && rt.course.assets[assetId];
    if (!a) return;
    const src = sanitizer.safeAssetSrc(a);
    if (!src) return;
    document.getElementById('lb-title').textContent = cap || a.caption || '图示放大查看';
    document.getElementById('lb-inner').innerHTML = `<img src="${src}" alt="${esc(cap || '')}" />`;
    rt.lbScale = 1;
    applyLbScale();
    document.getElementById('lightbox-modal').classList.add('open');
    syncBodyLock();
  }
  function closeLightbox() {
    document.getElementById('lightbox-modal').classList.remove('open');
    document.getElementById('lb-inner').innerHTML = '';
    syncBodyLock();
  }

  // ===== Answer / Navigation Actions =====
  function handleObjectiveAnswer(q, isOk, choice) {
    if (rt.mock) {
      if (rt.mock.submitted) return;
      rt.mock.answers[q.id] = { choice, ok: isOk };
      patchCardInPlace(q.id);
      return;
    }
    const prevRec = (rt.progress.records || {})[q.id];
    const inRetest = !!(rt.retestRoundIds && rt.retestRoundIds.includes(q.id));
    const { record, feedback } = engine.evaluateAnswer(rt.idx, q, prevRec, isOk, choice, {
      cooldownSec: rt.prefs.cooldownSec,
      streakEnabled: rt.prefs.streakEnabled,
      streakTarget: rt.prefs.streakTarget,
      inRetestRound: inRetest
    });
    rt.progress.records[q.id] = record;
    rt.feedbackById[q.id] = feedback;
    rt.justPickedId = q.id;
    if (isOk) rt.sessionStreak = (rt.sessionStreak || 0) + 1;
    else rt.sessionStreak = 0;
    playFeedbackSound(isOk);
    if (inRetest) rt.retestDoneIds.add(q.id);
    if (rt.onlyUnseen || feedback.movedOut) rt.pinnedKeepIds.add(q.id);

    saveResume(q.id);
    saveProg(true);
    patchCardInPlace(q.id);

    // Subtle celebration particles after in-place card patch (never blocks explanation!)
    if (UQ.particles && rt.prefs.particlesEnabled !== false) {
      const cardEl = document.querySelector(`#main-col .q-card[data-id="${CSS.escape ? CSS.escape(q.id) : q.id}"]`);
      if (feedback.movedOut && cardEl) {
        UQ.particles.burstWrongClear(cardEl);
      } else if (isOk && cardEl) {
        const okBtn = cardEl.querySelector('.opt-btn.correct, .j-btn.correct');
        if (okBtn) UQ.particles.burstOption(okBtn, { isOk: true });
      }
    }

    if (feedback.movedOut) {
      showToast(`连续答对 ${rt.prefs.streakTarget} 次，切题后自动移出错题本`);
    } else if (feedback.antiFakeBlocked) {
      showToast('短时重做不计入连对（防假会）');
    }

    // Check "all choice questions completed" easter egg
    const triggeredEgg = checkChoiceEasterEgg(false);

    if (!triggeredEgg && isOk && rt.prefs.viewMode === 'focus' && rt.prefs.autoNext) {
      clearAutoNext();
      rt.autoNextTimer = setTimeout(() => {
        const idx = rt.focusIdx[rt.tab] || 0;
        if (idx < rt.lastRenderedIds.length - 1) stepFocus(1);
      }, 780);
    }
  }

  let cardDissolving = false;
  function stepFocus(delta) {
    clearAutoNext();
    if (cardDissolving) return;
    const ids = getFilteredIds();
    if (ids.length === 0) return;
    const cur = rt.focusIdx[rt.tab] || 0;
    const next = Math.max(0, Math.min(ids.length - 1, cur + delta));
    if (next === cur) return;

    const commit = () => {
      rt.pinnedKeepIds.clear();
      const freshIds = getFilteredIds();
      if (freshIds.length === 0) { renderAll(); return; }
      const targetIdx = Math.max(0, Math.min(freshIds.length - 1, cur + delta));
      rt.focusIdx[rt.tab] = targetIdx;
      rt.cardAnimId = freshIds[targetIdx];
      saveResume(freshIds[targetIdx]);
      saveProg(false);
      renderAll();
      window.scrollTo(0, 0);
    };

    const curId = ids[cur];
    const curRec = curId && rt.progress && rt.progress.records ? rt.progress.records[curId] : null;
    const canDissolve = (
      delta > 0 &&
      !rt.mock &&
      rt.prefs.viewMode === 'focus' &&
      rt.prefs.particlesEnabled !== false &&
      UQ.particles &&
      typeof UQ.particles.dissolveCard === 'function' &&
      curRec &&
      (curRec.status === 'correct' || curRec.status === 'mastered')
    );

    if (canDissolve) {
      const cardEl = document.querySelector('#main-col .q-card');
      if (cardEl) {
        cardDissolving = true;
        UQ.particles.dissolveCard(cardEl, {
          onPeak: () => { commit(); },
          onDone: () => { cardDissolving = false; }
        });
        return;
      }
    }
    commit();
  }

  // ===== Mock Exam Control =====
  function stopMockTimer() {
    if (rt.mockTimer) { clearInterval(rt.mockTimer); rt.mockTimer = null; }
  }
  function startMock(presetId) {
    stopMockTimer();
    const session = engine.buildMockPaper(rt.idx, presetId);
    rt.mock = Object.assign(session, {
      endAt: Date.now() + session.durationSec * 1000,
      answers: {},
      drafts: {},
      submitted: false,
      result: null
    });
    rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
    rt.focusIdx[rt.tab] = 0;
    rt.preMockViewMode = rt.prefs.viewMode;
    rt.prefs.viewMode = 'list';
    closeModal('filter-modal');
    rt.mockTimer = setInterval(() => {
      if (!rt.mock || rt.mock.submitted) { stopMockTimer(); return; }
      const left = Math.round((rt.mock.endAt - Date.now()) / 1000);
      const tEl = document.getElementById('mock-timer-val');
      if (tEl) {
        tEl.textContent = formatClock(left);
        tEl.classList.toggle('urgent', left <= 180);
      }
      if (left <= 0) submitMock(true);
    }, 1000);
    renderAll();
    window.scrollTo(0, 0);
    showToast(`已开始「${session.preset.name}」`);
  }

  function submitMock(autoTimeUp) {
    if (!rt.mock || rt.mock.submitted) return;
    stopMockTimer();
    let score = 0, okCount = 0;
    const topicAgg = new Map();
    const now = Date.now();

    rt.mock.items.forEach(it => {
      const q = rt.idx.qMap.get(it.id);
      if (!q) return;
      let ansRec = rt.mock.answers[it.id];
      if (!ansRec && q.kind === 'multi' && Array.isArray(rt.mock.drafts[it.id]) && rt.mock.drafts[it.id].length > 0) {
        const ch = rt.mock.drafts[it.id].slice().sort();
        const isOk = ch.join('') === q.answer.slice().sort().join('');
        ansRec = { choice: ch, ok: isOk };
        rt.mock.answers[it.id] = ansRec;
      }
      const isOk = !!(ansRec && ansRec.ok);
      if (isOk) { score += it.score; okCount++; }
      else {
        if (!ansRec) rt.mock.answers[it.id] = { choice: null, ok: false };
        const prevRec = rt.progress.records[q.id];
        const ev = engine.evaluateAnswer(rt.idx, q, prevRec, false, ansRec ? ansRec.choice : null, { now });
        rt.progress.records[q.id] = ev.record;
      }
      const tObj = rt.idx.topicMap.get(q.topicId);
      const tKey = q.topicId || 'other';
      const curT = topicAgg.get(tKey) || { name: tObj ? (tObj.shortName || tObj.name) : '综合', ok: 0, total: 0 };
      curT.total++;
      if (isOk) curT.ok++;
      topicAgg.set(tKey, curT);
    });

    const durationSec = Math.max(1, Math.round((now - rt.mock.startedAt) / 1000));
    const byTopic = Array.from(topicAgg.values()).map(x => ({
      name: x.name, ok: x.ok, total: x.total, acc: Math.round((x.ok / x.total) * 100)
    }));
    rt.mock.submitted = true;
    rt.mock.result = { score, maxScore: rt.mock.maxScore, okCount, total: rt.mock.items.length, durationSec, byTopic };
    rt.progress.mockHistory = rt.progress.mockHistory || [];
    rt.progress.mockHistory.unshift({
      id: 'mk_' + now,
      presetId: rt.mock.preset.id,
      presetName: rt.mock.preset.name,
      finishedAt: now,
      durationSec,
      score,
      maxScore: rt.mock.maxScore
    });
    rt.progress.mockHistory = rt.progress.mockHistory.slice(0, 50);
    saveProg(true);
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(autoTimeUp ? '时间到，已自动交卷！' : `交卷完成：${score} / ${rt.mock.maxScore} 分`);
    checkChoiceEasterEgg(false);
  }

  // ===== Course Pack & Progress Import Helpers =====
  async function importCoursePackObject(pack) {
    const report = validator.validateCoursePack(pack);
    if (!report.ok) {
      rt.importReport = { ok: false, message: `发现 ${report.errors.length} 个错误，已拒绝导入`, errors: report.errors, warnings: report.warnings };
      renderBookshelfModal();
      return rt.importReport;
    }
    await store.saveCourse(pack, false);
    rt.coursesList = await store.listCourses();
    rt.importReport = {
      ok: true,
      message: `已成功导入《${pack.courseMeta.title}》（${report.stats.total} 题）`,
      errors: [],
      warnings: report.warnings
    };
    showToast(`已导入《${pack.courseMeta.title}》`);
    await activateCourse(pack.courseMeta.courseId, false);
    if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
    return rt.importReport;
  }

  async function importCourseJsonText(text) {
    try {
      const obj = JSON.parse(text);
      return await importCoursePackObject(obj);
    } catch (e) {
      rt.importReport = { ok: false, message: 'JSON 语法解析失败：' + e.message, errors: [{ code: 'E01', ref: 'JSON', msg: e.message }], warnings: [] };
      if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
      showToast('课程包 JSON 语法错误');
      return rt.importReport;
    }
  }

  async function downloadFile(name, content, mime) {
    const br = store.getBridge && store.getBridge();
    if (br && typeof br.saveTextFile === 'function') {
      try {
        const saved = await br.saveTextFile(name, content);
        return !!saved;
      } catch (err) {
        showToast('保存失败：' + (err.message || String(err)));
        return false;
      }
    }
    const blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
    return true;
  }

  function buildPrintWrongbook() {
    const wIds = engine.getWrongBookIds(rt.idx, rt.progress, 'all', true);
    const pr = document.getElementById('print-root');
    if (wIds.length === 0) { showToast('错题本为空，无需打印'); return; }
    let html = `<h2>${esc(rt.course.courseMeta.title)} · 精简错题速背打印单（共 ${wIds.length} 题）</h2>`;
    wIds.forEach((id, i) => {
      const q = rt.idx.qMap.get(id);
      const r = rt.progress.records[id] || {};
      const ansText = (q.kind === 'single' || q.kind === 'multi')
        ? q.answer.join('')
        : (q.kind === 'judge' ? (q.answer ? '√' : '×')
        : (q.kind === 'cloze' ? (q.blanks || []).map((b, k) => `(${k + 1}) ${(b.accept || [])[0] || ''}`).join('；')
        : (q.kind === 'calc' ? (q.steps || []).map(s => `${s.title}: ${strip(s.content)}`).join(' | ')
        : strip(q.answerHtml))));
      html += `<div class="pr-item">
        <div class="pr-title">${i + 1}. [${esc(q.num || q.id)}] ${strip(q.stem)}</div>
        ${(q.options || []).map(o => `<div>${o.key}. ${strip(o.html)}</div>`).join('')}
        <div class="pr-ans">答案：${esc(ansText)}</div>
        ${q.expBrief ? `<div>解析：${strip(engine.resolveOptPlaceholders(q.expBrief, q, engine.getOptOrder(q, rt.progress)))}</div>` : ''}
        ${r.note ? `<div style="color:#B45309;">便签：${esc(r.note)}</div>` : ''}
      </div>`;
    });
    pr.innerHTML = html;
    closeAllModals();
    window.print();
  }

  // ===== Event Delegation =====
  document.addEventListener('click', async function (e) {
    const openBtn = e.target.closest('[data-open]');
    if (openBtn) {
      const targetModal = openBtn.getAttribute('data-open');
      if (targetModal === 'cheat-modal') rt.cheatHighlight = '';
      openModal(targetModal);
      return;
    }

    const closeBtn = e.target.closest('[data-close]');
    if (closeBtn) { closeModal(closeBtn.getAttribute('data-close')); return; }

    if (e.target.classList && e.target.classList.contains('modal-mask')) {
      closeModal(e.target.id); return;
    }

    // Clicking inside explanation pauses auto-next so user can read comfortably
    if (e.target.closest && e.target.closest('.exp-box')) {
      clearAutoNext();
    }

    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    const id = el.getAttribute('data-id');
    const val = el.getAttribute('data-val');

    if (act === 'delete-course') {
      e.stopPropagation();
      try {
        await store.deleteCourse(val);
        showToast('已删除课程');
        if (rt.course.courseMeta.courseId === val) {
          const left = await store.listCourses();
          if (left[0]) await activateCourse(left[0].courseId, false);
        }
        renderBookshelfModal();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (act === 'switch-course') {
      closeModal('bookshelf-modal');
      await activateCourse(val, false);
      showToast(`已切换至《${rt.course.courseMeta.title}》`);
      return;
    }
    if (act === 'switch-tab') {
      if (rt.mock && !rt.mock.submitted) {
        if (!confirm('正在模考中，切换板块将退出未交卷模考，是否继续？')) return;
        stopMockTimer(); rt.mock = null;
      } else if (rt.mock) {
        rt.mock = null;
      }
      clearAutoNext();
      rt.tab = val; rt.sourceFilter = 'all'; rt.retestRoundIds = null;
      rt.pinnedKeepIds.clear(); rt.listPage = 0;
      saveResume(''); saveProg(false);
      renderAll(); window.scrollTo(0, 0);
      return;
    }
    if (act === 'pick-single') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      if (!rt.mock) {
        const rec = rt.progress.records[id];
        if (rec && (rec.status === 'correct' || rec.status === 'wrong')) return;
      } else if (rt.mock.submitted) return;
      const key = el.getAttribute('data-key');
      handleObjectiveAnswer(q, q.answer.includes(key), [key]);
      return;
    }
    if (act === 'toggle-multi') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      if (!rt.mock) {
        const rec = rt.progress.records[id];
        if (rec && (rec.status === 'correct' || rec.status === 'wrong')) return;
      } else if (rt.mock.submitted) return;
      const key = el.getAttribute('data-key');
      const box = rt.mock ? rt.mock.drafts : rt.multiDraft;
      const arr = Array.isArray(box[id]) ? box[id].slice() : [];
      const pos = arr.indexOf(key);
      if (pos >= 0) arr.splice(pos, 1); else arr.push(key);
      arr.sort();
      box[id] = arr;
      if (rt.mock) {
        const isOk = arr.length > 0 && arr.join('') === q.answer.slice().sort().join('');
        rt.mock.answers[id] = { choice: arr, ok: isOk };
      }
      patchCardInPlace(id);
      return;
    }
    if (act === 'submit-multi') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      const arr = (rt.multiDraft[id] || []).slice().sort();
      if (arr.length === 0) return;
      const isOk = arr.join('') === q.answer.slice().sort().join('');
      delete rt.multiDraft[id];
      handleObjectiveAnswer(q, isOk, arr);
      return;
    }
    if (act === 'pick-judge') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      if (!rt.mock) {
        const rec = rt.progress.records[id];
        if (rec && (rec.status === 'correct' || rec.status === 'wrong')) return;
      } else if (rt.mock.submitted) return;
      const bVal = val === 'true';
      handleObjectiveAnswer(q, bVal === q.answer, bVal);
      return;
    }
    if (act === 'redo-q') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      const prev = merge.normRec(rt.progress.records[id]);
      prev.status = 'unseen';
      prev.choice = null;
      prev.updatedAt = Date.now();
      rt.progress.records[id] = prev;
      delete rt.multiDraft[id];
      delete rt.feedbackById[id];
      if ((q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
        rt.progress.optOrder[id] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
      }
      saveProg(false);
      patchCardInPlace(id);
      return;
    }
    if (act === 'replay-easter-egg') {
      e.stopPropagation();
      closeAllModals();
      checkChoiceEasterEgg(true);
      return;
    }
    if (act === 'toggle-splash') {
      rt.prefs.splashEnabled = !(rt.prefs.splashEnabled !== false);
      await store.saveGlobalPrefs(rt.prefs);
      renderSettingsModal();
      return;
    }
    if (act === 'toggle-particles') {
      rt.prefs.particlesEnabled = !(rt.prefs.particlesEnabled !== false);
      applyParticlesPref();
      syncComboEmbers();
      await store.saveGlobalPrefs(rt.prefs);
      renderSettingsModal();
      return;
    }
    if (act === 'set-exp-mode') {
      clearAutoNext();
      rt.expModeOverride[id] = val;
      patchCardInPlace(id);
      return;
    }
    if (act === 'toggle-reveal') {
      rt.revealed[id] = !rt.revealed[id];
      patchCardInPlace(id);
      return;
    }
    if (act === 'toggle-cloze') {
      const ci = parseInt(el.getAttribute('data-cidx'), 10);
      if (!rt.openClozes[id]) rt.openClozes[id] = new Set();
      const willOpen = !rt.openClozes[id].has(ci);
      if (willOpen) rt.openClozes[id].add(ci);
      else rt.openClozes[id].delete(ci);
      if (willOpen && UQ.particles && rt.prefs.particlesEnabled !== false) UQ.particles.burstCloze(el);
      patchCardInPlace(id);
      return;
    }
    if (act === 'toggle-all-blanks') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      const blanks = Array.isArray(q.blanks) ? q.blanks : [];
      const cur = rt.openClozes[id] || new Set();
      if (cur.size >= blanks.length) {
        rt.openClozes[id] = new Set();
        delete rt.revealed[id];
      } else {
        const s = new Set();
        blanks.forEach(b => s.add(b.index));
        rt.openClozes[id] = s;
        rt.revealed[id] = true;
      }
      patchCardInPlace(id);
      return;
    }
    if (act === 'calc-next-step') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      const total = Array.isArray(q.steps) ? q.steps.length : 0;
      rt.calcStepShown[id] = Math.min(total, (rt.calcStepShown[id] || 0) + 1);
      patchCardInPlace(id);
      return;
    }
    if (act === 'calc-show-all') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      rt.calcStepShown[id] = Array.isArray(q.steps) ? q.steps.length : 0;
      patchCardInPlace(id);
      return;
    }
    if (act === 'calc-hide-all') {
      rt.calcStepShown[id] = 0;
      patchCardInPlace(id);
      return;
    }
    if (act === 'reveal-clozes') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      const cnt = (String(q.answerHtml || '').match(/\{\{[\s\S]*?\}\}/g) || []).length;
      const s = new Set();
      for (let i = 0; i < cnt; i++) s.add(i);
      rt.openClozes[id] = s;
      patchCardInPlace(id);
      return;
    }
    if (act === 'mark-master') {
      const now = Date.now();
      const rec = merge.normRec(rt.progress.records[id]);
      const nextMas = rec.status !== 'mastered';
      rec.status = nextMas ? 'mastered' : 'unseen';
      rec.updatedAt = now;
      if (nextMas) {
        rec.inWrongBook = false; rec.wrongBookUpdatedAt = now;
        rt.sessionStreak = (rt.sessionStreak || 0) + 1;
        playFeedbackSound(true);
        if (UQ.particles && rt.prefs.particlesEnabled !== false) UQ.particles.burstOption(el, { isOk: true });
      }
      rt.progress.records[id] = rec;
      if (nextMas && rt.onlyUnseen) rt.pinnedKeepIds.add(id);
      saveProg(true); patchCardInPlace(id);
      if (nextMas && rt.prefs.viewMode === 'focus' && rt.prefs.autoNext) {
        clearAutoNext();
        rt.autoNextTimer = setTimeout(() => { if ((rt.focusIdx[rt.tab] || 0) < rt.lastRenderedIds.length - 1) stepFocus(1); }, 450);
      }
      return;
    }
    if (act === 'mark-wrong-bank') {
      const now = Date.now();
      const rec = merge.normRec(rt.progress.records[id]);
      const nextW = !rec.inWrongBook;
      rec.inWrongBook = nextW;
      rec.wrongBookUpdatedAt = now;
      if (nextW) { rec.status = 'wrong'; rec.wrongCount = (rec.wrongCount || 0) + 1; rec.lastWrongAt = now; rec.streak = 0; rt.sessionStreak = 0; playFeedbackSound(false); }
      else if (rec.status === 'wrong') rec.status = 'unseen';
      rt.progress.records[id] = rec;
      saveProg(true); patchCardInPlace(id);
      return;
    }
    if (act === 'toggle-star') {
      const now = Date.now();
      const rec = merge.normRec(rt.progress.records[id]);
      rec.starred = !rec.starred;
      rec.starredUpdatedAt = now;
      rt.progress.records[id] = rec;
      if (rec.starred && UQ.particles && rt.prefs.particlesEnabled !== false) UQ.particles.burstStar(el);
      saveProg(true); patchCardInPlace(id);
      showToast(rec.starred ? '已加星标收藏' : '已取消星标');
      return;
    }
    if (act === 'toggle-wrong') {
      const now = Date.now();
      const rec = merge.normRec(rt.progress.records[id]);
      rec.inWrongBook = !rec.inWrongBook;
      rec.wrongBookUpdatedAt = now;
      if (rec.inWrongBook) { rec.wrongCount = Math.max(1, rec.wrongCount || 1); rec.lastWrongAt = now; rec.streak = 0; }
      rt.progress.records[id] = rec;
      saveProg(true); patchCardInPlace(id);
      showToast(rec.inWrongBook ? '已加入错题本' : '已移出错题本');
      return;
    }
    if (act === 'edit-note') {
      const prevEdit = rt.editingNoteId;
      rt.editingNoteId = id;
      if (prevEdit && prevEdit !== id) patchCardInPlace(prevEdit);
      patchCardInPlace(id);
      setTimeout(() => { const ta = document.getElementById('note-editor-' + id); if (ta) ta.focus(); }, 30);
      return;
    }
    if (act === 'save-note') {
      const ta = document.getElementById('note-editor-' + id);
      const rec = merge.normRec(rt.progress.records[id]);
      rec.note = ta ? ta.value.trim() : '';
      rec.noteUpdatedAt = Date.now();
      rt.progress.records[id] = rec;
      rt.editingNoteId = '';
      saveProg(true); patchCardInPlace(id);
      showToast('便签已保存');
      return;
    }
    if (act === 'cancel-note') {
      const prevEdit = rt.editingNoteId;
      rt.editingNoteId = '';
      if (prevEdit) patchCardInPlace(prevEdit);
      return;
    }
    if (act === 'focus-prev') { stepFocus(-1); return; }
    if (act === 'focus-next') { stepFocus(1); return; }
    if (act === 'page-prev') { rt.listPage = Math.max(0, rt.listPage - 1); renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (act === 'page-next') { rt.listPage++; renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (act === 'open-lb') { openLightbox(el.getAttribute('data-asset-id'), el.getAttribute('data-cap')); return; }
    if (act === 'toggle-zen') { rt.zenMode = !rt.zenMode; applyZen(); return; }
    if (act === 'toggle-wb') { rt.prefs.sidebarOpen = !rt.prefs.sidebarOpen; await store.saveGlobalPrefs(rt.prefs); renderWorkbench(rt.lastRenderedIds); return; }
    if (act === 'toggle-theme') {
      rt.prefs.theme = rt.prefs.theme === 'dark' ? 'light' : 'dark';
      applyTheme(); await store.saveGlobalPrefs(rt.prefs);
      if (document.getElementById('settings-modal').classList.contains('open')) renderSettingsModal();
      return;
    }
    if (act === 'set-font-style') {
      rt.prefs.fontStyle = val === 'sans' ? 'sans' : 'serif';
      applyFontStyle(); await store.saveGlobalPrefs(rt.prefs);
      if (document.getElementById('settings-modal').classList.contains('open')) renderSettingsModal();
      return;
    }
    if (act === 'toggle-sound') {
      rt.prefs.soundEnabled = !rt.prefs.soundEnabled;
      await store.saveGlobalPrefs(rt.prefs);
      if (rt.prefs.soundEnabled) playFeedbackSound(true);
      if (document.getElementById('settings-modal').classList.contains('open')) renderSettingsModal();
      return;
    }
    if (act === 'set-default-exp') {
      rt.prefs.defaultExpMode = val; rt.expModeOverride = {};
      await store.saveGlobalPrefs(rt.prefs); renderSettingsModal(); renderAll(); return;
    }
    if (act === 'set-merge-mode') { rt.mergeMode = val; renderSettingsModal(); return; }
    if (act === 'set-group') { rt.groupFilter = val; rt.sourceFilter = 'all'; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-source') { rt.sourceFilter = val; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-topic') { rt.topicFilter = val; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-wrong-filter') { rt.wrongFilter = val; rt.focusIdx.wrong = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'toggle-unseen') { rt.onlyUnseen = !rt.onlyUnseen; rt.pinnedKeepIds.clear(); rt.focusIdx[rt.tab] = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'toggle-starred-only') { rt.onlyStarred = !rt.onlyStarred; rt.focusIdx[rt.tab] = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-view-mode') { rt.prefs.viewMode = val; await store.saveGlobalPrefs(rt.prefs); renderFilterModal(); renderAll(); return; }
    if (act === 'toggle-pref') { rt.prefs[val] = !rt.prefs[val]; await store.saveGlobalPrefs(rt.prefs); renderFilterModal(); renderAll(); return; }
    if (act === 'reset-filters') {
      rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = 'all';
      rt.onlyUnseen = false; rt.onlyStarred = false; rt.focusIdx[rt.tab] = 0; rt.listPage = 0;
      renderAll(); return;
    }
    if (act === 'shuffle-order') {
      const ids = getFilteredIds();
      if (ids.length > 1) {
        const shuffled = engine.shuffleDifferent(ids);
        const set = new Set(ids);
        let k = 0;
        rt.progress.qOrder[rt.tab] = rt.progress.qOrder[rt.tab].map(x => set.has(x) ? shuffled[k++] : x);
        ids.forEach(qid => {
          const q = rt.idx.qMap.get(qid);
          if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
            rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
          }
        });
        rt.focusIdx[rt.tab] = 0;
        await saveProg(false); renderAll(); closeModal('filter-modal');
        showToast('已打乱本组题序与选项顺序');
      }
      return;
    }
    if (act === 'start-retest') {
      const wIds = engine.getWrongBookIds(rt.idx, rt.progress, rt.wrongFilter, rt.prefs.pinStubbornWrong);
      if (wIds.length === 0) return;
      rt.retestRoundIds = engine.shuffleArr(wIds);
      rt.retestDoneIds.clear();
      rt.pinnedKeepIds.clear();
      rt.retestRoundIds.forEach(qid => {
        const q = rt.idx.qMap.get(qid);
        const rec = merge.normRec(rt.progress.records[qid]);
        rec.status = 'unseen'; rec.choice = null;
        rt.progress.records[qid] = rec;
        delete rt.feedbackById[qid];
        if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
          rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
        }
      });
      rt.focusIdx.wrong = 0;
      renderAll();
      saveProg(false);
      showToast(`已开启本轮重测（${wIds.length} 题，答对计入连对）`);
      return;
    }
    if (act === 'exit-retest') { rt.retestRoundIds = null; rt.retestDoneIds.clear(); rt.pinnedKeepIds.clear(); renderAll(); return; }
    if (act === 'clear-wrong') {
      if (!confirm('确定清空当前错题本吗？')) return;
      const now = Date.now();
      Object.keys(rt.progress.records).forEach(k => {
        const r = rt.progress.records[k];
        if (r && r.inWrongBook) { r.inWrongBook = false; r.wrongBookUpdatedAt = now; }
      });
      rt.retestRoundIds = null;
      await saveProg(true); renderAll(); showToast('错题本已清空');
      return;
    }
    if (act === 'drill-topic') {
      if (rt.tab === 'wrong') rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
      rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = val;
      rt.focusIdx[rt.tab] = 0; rt.listPage = 0;
      renderAll(); showToast('已筛选至该薄弱专题');
      return;
    }
    if (act === 'jump-idx') {
      const idx = parseInt(val, 10);
      closeModal('sheet-modal');
      if (rt.prefs.viewMode === 'focus') {
        rt.focusIdx[rt.tab] = idx; renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const page = Math.floor(idx / rt.LIST_PAGE_SIZE);
        rt.listPage = page; renderAll();
        const tid = rt.lastRenderedIds[idx];
        const card = tid ? document.querySelector(`.q-card[data-id="${tid}"]`) : null;
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.add('pulse-hi'); setTimeout(() => card.classList.remove('pulse-hi'), 1100); }
      }
      return;
    }
    if (act === 'jump-next-todo') {
      const ids = rt.lastRenderedIds || [];
      const found = ids.findIndex(qid => getItemDotStatus(qid) === 'todo');
      if (found < 0) { showToast('当前列表已全部完成！'); return; }
      closeModal('sheet-modal');
      if (rt.prefs.viewMode === 'focus') { rt.focusIdx[rt.tab] = found; renderAll(); }
      else {
        rt.listPage = Math.floor(found / rt.LIST_PAGE_SIZE); renderAll();
        const card = document.querySelector(`.q-card[data-id="${ids[found]}"]`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    if (act === 'start-mock') { startMock(val); return; }
    if (act === 'submit-mock') { submitMock(false); return; }
    if (act === 'exit-mock') {
      stopMockTimer(); rt.mock = null;
      if (rt.preMockViewMode) { rt.prefs.viewMode = rt.preMockViewMode; rt.preMockViewMode = null; }
      renderAll(); return;
    }
    if (act === 'open-cheat-kw') { rt.cheatHighlight = val; closeModal('search-modal'); openModal('cheat-modal'); return; }
    if (act === 'jump-search-q') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      closeModal('search-modal');
      rt.tab = rt.idx.kindToTab.get(q.kind) || (rt.idx.tabs[0] && rt.idx.tabs[0].id) || 'exam';
      rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = 'all'; rt.onlyUnseen = false; rt.onlyStarred = false;
      const ids = getFilteredIds();
      const idx = ids.indexOf(id);
      if (idx >= 0) { rt.focusIdx[rt.tab] = idx; rt.listPage = Math.floor(idx / rt.LIST_PAGE_SIZE); }
      renderAll();
      if (rt.prefs.viewMode === 'list') {
        const card = document.querySelector(`.q-card[data-id="${id}"]`);
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.add('pulse-hi'); setTimeout(() => card.classList.remove('pulse-hi'), 1100); }
      }
      return;
    }
    if (act === 'trigger-import-course') {
      const br = store.getBridge && store.getBridge();
      if (br && typeof br.pickJsonFile === 'function') {
        try {
          const picked = await br.pickJsonFile();
          if (picked && typeof picked.text === 'string') await importCourseJsonText(picked.text);
        } catch (err) { showToast('读取课程包失败：' + (err.message || String(err))); }
        return;
      }
      document.getElementById('file-import-course').click();
      return;
    }
    if (act === 'trigger-import-prog') {
      const br = store.getBridge && store.getBridge();
      if (br && typeof br.pickJsonFile === 'function') {
        try {
          const picked = await br.pickJsonFile();
          if (!picked || typeof picked.text !== 'string') return;
          const obj = JSON.parse(picked.text);
          rt.progress = rt.mergeMode === 'smart' ? merge.mergeProgress(rt.progress, obj) : obj;
          ensureOrders();
          await saveProg(false); renderAll(); closeModal('settings-modal');
          showToast('已导入 progress.json');
        } catch (err) { showToast('进度文件解析失败：' + (err.message || String(err))); }
        return;
      }
      document.getElementById('file-import-prog').click();
      return;
    }
    if (act === 'choose-data-dir' || act === 'reset-data-dir') {
      const br = store.getBridge && store.getBridge();
      if (!br) return;
      try {
        const res = act === 'choose-data-dir' ? await br.chooseDataDir() : await br.resetDataDir();
        if (!res) return;
        store.resetRuntimeCachesForDirChange(res);
        rt.prefs = await store.loadGlobalPrefs();
        applyTheme(); applyFontStyle();
        const list = await store.listCourses();
        rt.coursesList = list;
        const nextCid = (rt.prefs.lastCourseId && list.some(c => c.courseId === rt.prefs.lastCourseId))
          ? rt.prefs.lastCourseId
          : (list[0] ? list[0].courseId : '');
        if (nextCid) await activateCourse(nextCid, true);
        renderSettingsModal();
        showToast(act === 'choose-data-dir' ? '已切换数据目录' : '已恢复默认数据目录');
      } catch (err) { showToast('切换目录失败：' + (err.message || String(err))); }
      return;
    }
    if (act === 'export-prog-json') {
      const ok = await downloadFile(`${rt.course.courseMeta.courseId}_progress.json`, JSON.stringify(rt.progress, null, 2));
      if (!ok) { showToast('已取消保存'); return; }
      rt.prefs.unsyncedOps = 0; await store.saveGlobalPrefs(rt.prefs); renderTopbar();
      showToast('已导出 progress.json'); return;
    }
    if (act === 'copy-code') {
      const ta = document.getElementById('backup-out');
      const fallbackCopy = () => {
        try {
          ta.removeAttribute('readonly');
          ta.focus();
          ta.setSelectionRange(0, 999999);
          const ok = document.execCommand('copy');
          ta.setAttribute('readonly', '');
          ta.blur();
          showToast(ok ? '进度码已复制' : '请长按文本框全选复制');
        } catch (err) { showToast('请长按文本框全选复制'); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(() => showToast('进度码已复制')).catch(fallbackCopy);
      } else { fallbackCopy(); }
      rt.prefs.unsyncedOps = 0; await store.saveGlobalPrefs(rt.prefs); renderTopbar();
      return;
    }
    if (act === 'import-code') {
      const raw = (document.getElementById('backup-in').value || '').trim();
      try {
        const decoded = merge.decodeProgressCode(raw, rt.course);
        if (rt.mergeMode === 'smart') {
          rt.progress = merge.mergeProgress(rt.progress, decoded.progress);
        } else {
          rt.progress = decoded.progress;
          ensureOrders();
        }
        if (decoded.prefs && decoded.prefs.theme) { rt.prefs.theme = decoded.prefs.theme; applyTheme(); }
        if (decoded.prefs && decoded.prefs.imgAlwaysShow !== undefined) rt.prefs.imgAlwaysShow = decoded.prefs.imgAlwaysShow;
        rt.prefs.unsyncedOps = 0;
        await store.saveGlobalPrefs(rt.prefs);
        await saveProg(false);
        renderAll(); closeModal('settings-modal');
        showToast(`已从 ${decoded.format} ${rt.mergeMode === 'smart' ? '智能合并' : '覆盖恢复'} ${decoded.count} 条记录`);
      } catch (err) { showToast(err.message || '进度码解析失败'); }
      return;
    }
    if (act === 'print-wrongbook') { buildPrintWrongbook(); return; }
    if (act === 'reset-all-progress') {
      if (!confirm(`确定清空《${rt.course.courseMeta.title}》全部进度并全面换序吗？`)) return;
      rt.progress = merge.createEmptyProgress(rt.course.courseMeta.courseId);
      ensureOrders();
      (rt.idx.tabs || []).forEach(t => {
        if (Array.isArray(rt.progress.qOrder[t.id])) {
          rt.progress.qOrder[t.id] = engine.shuffleDifferent(rt.progress.qOrder[t.id]);
        }
      });
      rt.idx.qMap.forEach(q => {
        if ((q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
          rt.progress.optOrder[q.id] = engine.shuffleDifferent((q.options || []).map(o => o.key));
        }
      });
      rt.focusIdx = {};
      (rt.idx.tabs || []).forEach(t => { rt.focusIdx[t.id] = 0; });
      rt.focusIdx.wrong = 0;
      rt.retestRoundIds = null; rt.feedbackById = {};
      await saveProg(false); closeModal('settings-modal'); renderAll();
      showToast('已清空进度并全面打乱题序');
    }
  });

  // File Inputs
  document.getElementById('file-import-course').addEventListener('change', async function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    await importCourseJsonText(await f.text());
    e.target.value = '';
  });
  document.getElementById('file-import-prog').addEventListener('change', async function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      rt.progress = rt.mergeMode === 'smart' ? merge.mergeProgress(rt.progress, obj) : obj;
      ensureOrders();
      await saveProg(false); renderAll(); closeModal('settings-modal');
      showToast('已导入 progress.json');
    } catch (err) { showToast('进度文件解析失败：' + err.message); }
    e.target.value = '';
  });

  // Drag & Drop Course Pack
  if (appMode === 'multi') {
    const ov = document.getElementById('drag-overlay');
    let dragDepth = 0;
    window.addEventListener('dragenter', e => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragDepth++; ov.classList.add('show');
      }
    });
    window.addEventListener('dragover', e => { e.preventDefault(); });
    window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) ov.classList.remove('show'); });
    window.addEventListener('drop', async e => {
      e.preventDefault(); dragDepth = 0; ov.classList.remove('show');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && /\.json$/i.test(f.name)) {
        openModal('bookshelf-modal');
        await importCourseJsonText(await f.text());
      } else if (f) {
        showToast('目前单文件版仅支持拖入 *.course.json 课程包');
      }
    });
  }

  // Global Search Input (IME + 120ms debounce)
  const searchInp = document.getElementById('global-search-input');
  const scheduleSearch = (val) => {
    rt.searchKw = val;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(renderSearchModal, 120);
  };
  searchInp.addEventListener('compositionstart', () => { imeComposing = true; });
  searchInp.addEventListener('compositionend', (e) => { imeComposing = false; scheduleSearch(e.target.value); });
  searchInp.addEventListener('input', (e) => {
    if (imeComposing) return;
    scheduleSearch(e.target.value);
  });

  // Mobile Swipe Left/Right to Switch Question in Focus Mode
  (function bindCardSwipe() {
    const mainCol = document.getElementById('main-col');
    if (!mainCol) return;
    let x0 = 0, y0 = 0, ignore = false, active = false;
    mainCol.addEventListener('touchstart', (e) => {
      if (rt.prefs.viewMode !== 'focus' || rt.mock || !e.touches || e.touches.length !== 1) { active = false; return; }
      ignore = !!e.target.closest('input, textarea, table, .ans-math, .img-frame');
      if (ignore) { active = false; return; }
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      active = true;
    }, { passive: true });
    mainCol.addEventListener('touchend', (e) => {
      if (!active || ignore || !e.changedTouches || e.changedTouches.length !== 1) return;
      active = false;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0) stepFocus(1);
        else stepFocus(-1);
      }
    }, { passive: true });
  })();

  // Lightbox Controls
  document.getElementById('lb-close').addEventListener('click', closeLightbox);
  document.getElementById('lb-in').addEventListener('click', () => { rt.lbScale = Math.min(3, +(rt.lbScale + 0.5).toFixed(1)); applyLbScale(); });
  document.getElementById('lb-out').addEventListener('click', () => { rt.lbScale = Math.max(1, +(rt.lbScale - 0.5).toFixed(1)); applyLbScale(); });
  document.getElementById('lb-inner').addEventListener('dblclick', () => { rt.lbScale = rt.lbScale > 1.2 ? 1 : 2; applyLbScale(); });

  // Conflict-free Keyboard Shortcuts (Spec 6.2)
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (rt.zenMode && !document.querySelector('.modal-mask.open, .lb-mask.open')) {
        rt.zenMode = false; applyZen(); return;
      }
      closeAllModals(); return;
    }
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === '/') { e.preventDefault(); openModal('search-modal'); return; }
    if (e.key === '?') { e.preventDefault(); openModal('shortcut-modal'); return; }

    if (document.querySelector('.modal-mask.open, .lb-mask.open')) return;
    const k = e.key.toLowerCase();
    if (k === 'c') { e.preventDefault(); rt.cheatHighlight = ''; openModal('cheat-modal'); return; }
    if (k === 'z') { e.preventDefault(); rt.zenMode = !rt.zenMode; applyZen(); return; }

    const card = document.querySelector('#main-col .q-card');
    if (rt.prefs.viewMode === 'focus' && !rt.mock) {
      if (e.key === 'ArrowRight') { e.preventDefault(); stepFocus(1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepFocus(-1); return; }
    }
    if (!card) return;
    const qid = card.getAttribute('data-id');
    const kind = card.getAttribute('data-kind');

    if (k === 'e') {
      const q = rt.idx.qMap.get(qid);
      if (hasExpTeach(q)) {
        e.preventDefault();
        rt.expModeOverride[qid] = getActiveExpMode(q) === 'teach' ? 'brief' : 'teach';
        patchCardInPlace(qid);
      }
      return;
    }
    if (k === 's') { const b = card.querySelector('[data-act="toggle-star"]'); if (b) { e.preventDefault(); b.click(); } return; }
    if (k === 'w') { const b = card.querySelector('[data-act="toggle-wrong"], [data-act="mark-wrong-bank"]'); if (b) { e.preventDefault(); b.click(); } return; }
    if (k === 'm') { const b = card.querySelector('[data-act="mark-master"]'); if (b) { e.preventDefault(); b.click(); } return; }
    if (k === 'b') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }

    if (kind === 'judge') {
      const rec = (rt.progress.records || {})[qid];
      const answered = !!(rec && (rec.status === 'correct' || rec.status === 'wrong'));
      if (!answered) {
        if (k === '1' || k === 'y') { const b = card.querySelector('.j-btn.is-t'); if (b) { e.preventDefault(); b.click(); } return; }
        if (k === '2' || k === 'n') { const b = card.querySelector('.j-btn.is-f'); if (b) { e.preventDefault(); b.click(); } return; }
      }
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
    } else if (kind === 'single' || kind === 'multi') {
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
      const map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7, 'a': 0, 'b': 1, 'c': 2, 'd': 3, 'f': 5 };
      if (k in map) {
        const opts = card.querySelectorAll('.opt-btn');
        if (opts[map[k]]) { e.preventDefault(); opts[map[k]].click(); }
        return;
      }
      if (e.key === 'Enter') {
        const sub = card.querySelector('[data-act="submit-multi"]:not(:disabled)');
        if (sub) { e.preventDefault(); sub.click(); }
      }
    } else {
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
      if (e.key === ' ') {
        const actBtn = card.querySelector('[data-act="toggle-reveal"], [data-act="toggle-all-blanks"], [data-act="calc-next-step"], [data-act="reveal-clozes"]');
        if (actBtn) { e.preventDefault(); actBtn.click(); }
      }
    }
  });

  function handleBack() {
    if (UQ.particles && UQ.particles.hasActiveOverlay()) {
      UQ.particles.closeActiveOverlay();
      return true;
    }
    const anyModal = document.querySelector('.modal-mask.open, .lb-mask.open');
    if (anyModal) { closeAllModals(); return true; }
    if (rt.zenMode) { rt.zenMode = false; applyZen(); return true; }
    return false;
  }

  // Expose light inspection API for self-test & future native bridge integration
  window.__QUIZ_APP__ = {
    getState: () => rt,
    importCourseJsonText,
    activateCourse,
    startMock,
    submitMock,
    openModal,
    closeAllModals,
    renderAll,
    patchCardInPlace,
    flushSaveProgNow,
    applyTheme,
    applyFontStyle,
    handleBack,
    checkChoiceEasterEgg,
    replayEasterEgg: () => checkChoiceEasterEgg(true),
    getChoiceProgressStats
  };

  // ===== Bootstrap (Supports single or multi embedded courses) =====
  async function boot() {
    await store.init();
    rt.prefs = await store.loadGlobalPrefs();
    applyTheme();
    applyFontStyle();
    applyParticlesPref();
    if (rt.prefs.splashEnabled !== false && UQ.particles && typeof UQ.particles.playSplash === 'function') {
      UQ.particles.playSplash({ durationMs: 2650 });
    }
    if (Array.isArray(window.__EMBEDDED_COURSES__)) {
      for (let i = 0; i < window.__EMBEDDED_COURSES__.length; i++) {
        await store.saveCourse(window.__EMBEDDED_COURSES__[i], true);
      }
    } else if (window.__EMBEDDED_COURSE__) {
      await store.saveCourse(window.__EMBEDDED_COURSE__, true);
    }
    const list = await store.listCourses();
    rt.coursesList = list;
    let targetId = rt.prefs.lastCourseId;
    if (!targetId || !list.some(c => c.courseId === targetId)) {
      targetId = list[0] ? list[0].courseId : '';
    }
    if (targetId) await activateCourse(targetId, true);
  }

  boot().catch(err => {
    window.__errs = window.__errs || [];
    window.__errs.push(err && err.message ? err.message : String(err));
  });
})();
