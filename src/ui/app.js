(function () {
  'use strict';
  const { sanitizer, validator, merge, storage, campus, engine, today, grades, courseBuilder, aiClient } = window.UQ;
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
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    campus: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>',
    focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
    home: '<path d="m3 10 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    trendingUp: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    menu: '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
    panelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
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
    consolidationRoundIds: null, // Array<string> when in cross-day consolidation round
    consolidationDoneIds: new Set(),

    focusIdx: {},
    activeListIdx: {},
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
    searchScope: 'current',
    lbScale: 1,
    importReport: null,
    cheatHighlight: '',
    mergeMode: 'smart',     // 'smart' | 'overwrite'
    sessionStreak: 0,
    justPickedId: '',
    cardAnimId: '',
    sessionLimit: 0,
    sessionBatchOffset: 0,
    bookshelfManageMode: false,
    bookshelfTab: 'import',
    pasteJsonOpen: false,
    deletedCourseUndo: null,
    pendingDeleteCourse: null,
    deleteCountdownTimer: null,
    pendingConflictPack: null,
    lastUndo: null,
    activeDissolve: null,
    extinguishingId: '',
    conqueredFoldOpen: false,
    pastExamsFoldOpen: false,
    expandedListExpIds: new Set(),
    lastRenderedTabId: '',
    campusTaskToken: 0,
    promptDraft: {
      title: '',
      kinds: ['single', 'judge', 'flashcard'],
      withTeach: true,
      withCheat: true,
      scenario: 'full',
      examDate: '',
      examTime: '',
      examLoc: ''
    },

    // Phase 2: Campus Portal State (strictly isolated from quiz progress)
    campus: {
      activeTab: 'exams',          // 'exams' | 'timetable' | 'rooms' | 'eva'
      loggedIn: false,
      termLabel: '',
      dateText: '',
      currentWeek: 17,
      menuUrls: {},
      exams: [],
      examsFetchedAt: 0,
      examChanges: [],
      timetable: null,             // { years, terms, selectedYear, selectedTerm, entries, courseList, fetchedAt }
      ttWeek: 17,
      ttView: 'grid',              // 'grid' | 'list' | 'day'
      ttDayIdx: (new Date().getDay() + 6) % 7,
      ttSelectedEntry: null,
      roomFormMeta: null,
      roomSelections: {},
      roomResult: null,            // ALWAYS fetched live, never persisted to disk
      roomPeriodFilter: 'all',     // 'all' | 'now' | '0'..'5'
      evaPlan: [],                 // transient draft plan
      evaFetchedAt: 0,
      evaBusy: false,
      evaBatchAbort: false,
      captchaDataUrl: '',
      captchaError: '',
      loginAfterCallback: null,
      loginUsername: '',
      loginPassword: '',
      loginRemember: true
    },
    // Serenty v3.0 · 5 Equal-Weight Spaces State
    space: 'today',                // 'today' | 'schedule' | 'study' | 'grades' | 'campus'
    scheduleSubTab: 'timetable',   // 'timetable' | 'todos' | 'rooms'
    railCollapsed: false,
    navDrawerOpen: false,
    todayStudyRecs: [],
    todayStudyRecsStatus: 'idle',  // 'idle' | 'loading' | 'ready' | 'need_login' | 'error'
    todayStudyRecsMeta: { scannedBuildings: [], totalRequests: 0 },
    todayStudyRecsLoadedOnce: false,
    noticePanelOpen: false,
    // Serenty v3.1 · Grades Archive, Patch Overlay, Builder & Exam Rescue
    gradesArchive: grades.createEmptyArchive(),
    coursePatches: {},
    // Serenty v3.2 · Optional AI Base (BYOK), Socratic Tutor & Course Variants
    courseVariants: {},
    aiCfg: aiClient ? publicAiConfig(aiClient.getConfig()) : { enabled: true, provider: 'deepseek', baseUrl: '', model: '', apiKey: '' },

                 // { testing, ok, msg, latencyMs }
    aiTutorByQid: {},              // { [qid]: { open, step, loading, streamReqId, messages, streamBuf, error, variant, variantPicked, variantSubmitted, variantSavedId } }
    aiChunkJob: null,              // { running, cur, total, cancelFlag, errorIdx }
    aiNoticeDrafts: null,          // Array<{ title, dueDate, dueTime, courseName, checked }>
    aiNoticeLoading: false,
    aiTodayBrief: null,            // { loading, text, error, reqId, visible }
    gradeSimOpen: false,
    gradeSimOverrides: {},
    gradeSimTargetAvg: '',
    gradeSimFutureCr: '10',
    gradeEditId: '',
    rubricChecks: {},
    printMode: 'wrongbook',        // 'wrongbook' | 'a4-rescue'
    a4LayoutCols: 2,               // 2 | 3
    cbTitle: '',
    cbRawDraft: '',
    cbRawPreview: null,
    cbChunkSource: '',
    cbChunks: [],
    cbChunkInputs: [],
    cbChunkResult: null,
    noticeRawText: '',
    noticeDraft: null,
    overrideFormOpen: false,
    evaInfoOpen: false,
    focusVisualMode: 'model',      // 'model' | 'orbit'
    portalQuery: '',
    portalExpanded: false,
    portalActiveIdx: 0,
    portalCamPreset: 'hero',
    portalStageFullscreen: false,
    focusOpen: false,
    focusSec: 25 * 60,
    focusRunning: false,
    filterScopeOpen: false,
    ephemeralWarnDismissed: false,
    campusAddCourseOpen: false,
    campusAddExamOpen: false,
    purgedBuiltinMetas: [],
    courseSearchCache: new Map(),

    campusTask: null               // { id, label, detail, startedAt, cancelled, minimized, showTimer, tickTimer }
  };

  let nextClassTickTimer = null;

  let portalTypingTimer = null;
  let focusInterval = null;
  let focusDustRaf = 0;
  let focusSymEls = [];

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
  UQ.brandPaths = BRAND_PATHS;

  let portalBrandTear = null;
  let aboutBrandTear = null;
  let activeThemeVt = null;
  let themeMorphTimer = null;
  let settingsScrollFrame = 0;
  function cancelSettingsScroll() {
    if (settingsScrollFrame) cancelAnimationFrame(settingsScrollFrame);
    settingsScrollFrame = 0;
  }
  // Follow the actual transition, including an interrupted or throttled frame.
  function scrollSettingsTo(body, sec) {
    cancelSettingsScroll();
    const motion = document.documentElement.dataset.uiMotion;
    const ms = motion==='off' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : motion==='lite' ? 180 : 230;
    const from = body.scrollTop, start = performance.now();
    const bar = body.querySelector('.settings-anchor-bar');
    function step() {
      settingsScrollFrame = 0;
      if (!sec.isConnected || compactSettings.matches) return;
      const top = body.scrollTop + sec.getBoundingClientRect().top - body.getBoundingClientRect().top - (bar?.offsetHeight || 48) - 8;
      const goal = Math.min(body.scrollHeight - body.clientHeight, Math.max(0, top));
      const t = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
      body.scrollTo({top:goal + (from-goal)*Math.pow(1-t,3),behavior:'instant'});
      if (t<1) settingsScrollFrame = requestAnimationFrame(step);
    }
    step();
  }

  const segResizeObserver = (typeof ResizeObserver === 'function')
    ? new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const seg = entries[i].target;
          if (seg && seg.offsetWidth > 0) syncSegThumb(seg, false);
        }
      })
    : null;

  function ensureSegThumb(segEl) {
    if (!segEl) return null;
    for(const b of segEl.querySelectorAll(':scope > button')){
      const pressed=String(b.matches('.on,.on-good,.on-poor,.on-mid,.on-exc'));
      if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
    }
    let th = segEl.querySelector(':scope > .seg-thumb');
    if (!th) {
      th = document.createElement('span');
      th.className = 'seg-thumb';
      th.setAttribute('aria-hidden', 'true');
      segEl.insertBefore(th, segEl.firstChild);
    }
    segEl.classList.add('has-thumb');
    if (segResizeObserver && !segEl.__segObserved) {
      segEl.__segObserved = true;
      try { segResizeObserver.observe(segEl); } catch (e) {}
    }
    return th;
  }

  function syncSegThumb(segEl, animate) {
    if (!segEl) return;
    const th = ensureSegThumb(segEl);
    if (!th) return;
    const active = segEl.querySelector('button.on, button.on-exc, button.on-good, button.on-mid, button.on-poor');
    if (!active || segEl.offsetWidth <= 0 || active.offsetWidth <= 0) {
      // If container is temporarily hidden (e.g. zenMode), preserve previous measured geometry
      // and fall back cleanly if it has never been measured yet.
      if (!th.style.width || th.style.width === '0px') {
        th.classList.remove('is-ready');
        segEl.classList.remove('thumb-ready');
      }
      return;
    }
    if (segEl.classList.contains('eva-tier-seg')) {
      const tone = active.classList.contains('on-exc') ? 'exc'
        : (active.classList.contains('on-good') ? 'good'
          : (active.classList.contains('on-mid') ? 'mid'
            : (active.classList.contains('on-poor') ? 'poor' : '')));
      if (tone) th.setAttribute('data-tone', tone);
    }
    if (!animate) th.style.transition = 'none';
    th.style.top = `${active.offsetTop}px`;
    th.style.height = `${active.offsetHeight}px`;
    th.style.width = `${active.offsetWidth}px`;
    th.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
    th.classList.add('is-ready');
    segEl.classList.add('thumb-ready');
    if (!animate) {
      void th.offsetWidth;
      th.style.transition = '';
    } else {
      th.classList.add('is-moving');
      clearTimeout(th.__moveTimer);
      th.__moveTimer = setTimeout(() => th.classList.remove('is-moving'), 280);
    }
  }

  function syncAllSegThumbs(root, animate) {
    const scope = root || document;
    const segs = Array.from(scope.querySelectorAll('.tier-seg'));
    if (segs.length === 0) return;
    // Phase 1: Batch all DOM reads (zero forced reflow inside write loop)
    const plans = segs.map(segEl => {
      const th = ensureSegThumb(segEl);
      if (!th) return null;
      const active = segEl.querySelector('button.on, button.on-exc, button.on-good, button.on-mid, button.on-poor');
      if (!active || segEl.offsetWidth <= 0 || active.offsetWidth <= 0) {
        return { segEl, th, ready: false, hasCached: !!(th.style.width && th.style.width !== '0px') };
      }
      let tone = '';
      if (segEl.classList.contains('eva-tier-seg')) {
        tone = active.classList.contains('on-exc') ? 'exc'
          : (active.classList.contains('on-good') ? 'good'
            : (active.classList.contains('on-mid') ? 'mid'
              : (active.classList.contains('on-poor') ? 'poor' : '')));
      }
      return { segEl, th, ready: true, w: active.offsetWidth, x: active.offsetLeft, y: active.offsetTop, h: active.offsetHeight, tone };
    });
    // Phase 2: Batch all DOM writes
    const needRestore = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (!p) continue;
      if (!p.ready) {
        if (!p.hasCached) {
          p.th.classList.remove('is-ready');
          p.segEl.classList.remove('thumb-ready');
        }
        continue;
      }
      if (p.tone) p.th.setAttribute('data-tone', p.tone);
      if (!animate) p.th.style.transition = 'none';
      p.th.style.top = `${p.y}px`;
      p.th.style.height = `${p.h}px`;
      p.th.style.width = `${p.w}px`;
      p.th.style.transform = `translate3d(${p.x}px, 0, 0)`;
      p.th.classList.add('is-ready');
      p.segEl.classList.add('thumb-ready');
      if (!animate) needRestore.push(p.th);
      else {
        p.th.classList.add('is-moving');
        clearTimeout(p.th.__moveTimer);
        p.th.__moveTimer = setTimeout(() => p.th.classList.remove('is-moving'), 280);
      }
    }
    if (needRestore.length > 0) {
      requestAnimationFrame(() => {
        for (let i = 0; i < needRestore.length; i++) needRestore[i].style.transition = '';
      });
    }
  }

  function pulseToggleStretch(btn) {
    if (!btn) return;
    btn.classList.add('is-stretching');
    clearTimeout(btn.__stretchTimer);
    btn.__stretchTimer = setTimeout(() => btn.classList.remove('is-stretching'), 170);
  }

  function setSegActiveInPlace(segEl, matchVal, animate) {
    if (!segEl) return;
    segEl.querySelectorAll('button[data-val]').forEach(b => {
      b.classList.toggle('on', b.getAttribute('data-val') === String(matchVal));
    });
    syncSegThumb(segEl, animate !== false);
  }

  function syncSettingsControlsInPlace(animate) {
    const sm = document.getElementById('settings-modal');
    if (!sm || !sm.classList.contains('open')) return;
    const hrbust = isHrbustMode();
    const schoolRow = document.getElementById('pref-school-name-row');
    if (schoolRow) schoolRow.hidden = hrbust;
    const campusSeg = sm.querySelector('#seg-pref-campus');
    if (campusSeg) setSegActiveInPlace(campusSeg, hrbust ? 'hrbust' : 'generic', animate);
    const fontSeg = sm.querySelector('#seg-pref-font');
    if (fontSeg) setSegActiveInPlace(fontSeg, rt.prefs.fontStyle === 'sans' ? 'sans' : 'serif', animate);
    const sizeSeg = sm.querySelector('#seg-pref-size');
    if (sizeSeg) setSegActiveInPlace(sizeSeg, (rt.prefs.fontSize === 'compact' || rt.prefs.fontSize === 'large') ? rt.prefs.fontSize : 'normal', animate);
    const expSeg = sm.querySelector('#seg-pref-exp');
    if (expSeg) setSegActiveInPlace(expSeg, rt.prefs.defaultExpMode === 'brief' ? 'brief' : 'teach', animate);
    const mergeSeg = sm.querySelector('#seg-pref-merge');
    if (mergeSeg) setSegActiveInPlace(mergeSeg, rt.mergeMode === 'overwrite' ? 'overwrite' : 'smart', animate);

    const setTog = (sel, on) => {
      const b = sm.querySelector(sel);
      if (b) b.setAttribute('aria-pressed', String(!!on));
    };
    setTog('[data-act="toggle-theme"]', rt.prefs.theme === 'dark');
    setTog('[data-act="toggle-ambient-bg"]', rt.prefs.ambientBgEnabled !== false);
    setTog('[data-act="toggle-typing-trail"]', rt.prefs.typingTrailEnabled !== false);
    setTog('[data-act="toggle-haptic"]', rt.prefs.hapticEnabled !== false);
    setTog('[data-act="toggle-splash"]', rt.prefs.splashEnabled !== false);
    setTog('[data-act="toggle-particles"]', rt.prefs.particlesEnabled !== false);
    setTog('[data-act="toggle-sound"]', !!rt.prefs.soundEnabled);
  }

  function makeFaviconUri(dark) {
    const p = dark
      ? { bg: '#1E1D1B', bd: '#3F3C36', core: '#D97757', outer: '#F2EFE8', inner: '#EAC07B', sub: '#A8A59D', sat: '#F2C97D' }
      : { bg: '#F6F4EC', bd: '#DDD7CB', core: '#24221F', outer: '#383531', inner: '#C96442', sub: '#9A9083', sat: '#C96442' };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect x="18" y="18" width="476" height="476" rx="110" fill="${p.bg}" stroke="${p.bd}" stroke-width="12"/><path d="${BRAND_PATHS.outer}" fill="${p.outer}"/><path d="${BRAND_PATHS.innerMain}" fill="${p.inner}"/><path d="${BRAND_PATHS.innerSub}" fill="${p.sub}" opacity="0.78"/><circle cx="256" cy="256" r="64" fill="${p.core}"/><circle cx="${BRAND_PATHS.satX}" cy="${BRAND_PATHS.satY}" r="31" fill="${p.sat}"/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function isHrbustMode() {
    return rt.prefs.campusMode !== 'generic';
  }

  function getCampusSpaceTitle() {
    return isHrbustMode() ? '校园教务空间' : '教务控制台';
  }

  function isEphemeralWebEnv() {
    if (rt.ephemeralWarnDismissed) return false;
    if (store.getBridge && store.getBridge()) return false;
    const href = String(location.href || '');
    if (/^content:\/\//i.test(href) || /mm\.external|micromessenger/i.test(href + ' ' + (navigator.userAgent || ''))) {
      return true;
    }
    const bi = store.getBackendInfo ? store.getBackendInfo() : null;
    if (bi && bi.backend === 'memory') return true;
    return false;
  }

  function triggerHaptic(kind) {
    if (rt.prefs.hapticEnabled === false) return;
    const br = store.getBridge && store.getBridge();
    if (br && typeof br.haptic === 'function') {
      try { br.haptic(kind || 'toggle'); return; } catch (e) {}
    }
    if (!navigator || typeof navigator.vibrate !== 'function') return;
    try {
      const map = { toggle: 8, jelly: [10, 26, 8], ok: 12, bad: [14, 38, 18] };
      navigator.vibrate(map[kind] || 8);
    } catch (e) {}
  }

  function playJellyBounce(el, soft) {
    if (!el || typeof el.animate !== 'function') return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    if (el.__jellyAnim && typeof el.__jellyAnim.cancel === 'function') {
      try { el.__jellyAnim.cancel(); } catch (e) {}
    }
    const k = soft ? 0.55 : 1.0;
    const keyframes = [
      { transform: 'scale(1, 1) rotate(0deg)' },
      { transform: `scale(${(1 + 0.16 * k).toFixed(3)}, ${(1 - 0.15 * k).toFixed(3)}) rotate(${(-4 * k).toFixed(1)}deg)`, offset: 0.22 },
      { transform: `scale(${(1 - 0.12 * k).toFixed(3)}, ${(1 + 0.14 * k).toFixed(3)}) rotate(${(3.5 * k).toFixed(1)}deg)`, offset: 0.44 },
      { transform: `scale(${(1 + 0.07 * k).toFixed(3)}, ${(1 - 0.06 * k).toFixed(3)}) rotate(${(-2 * k).toFixed(1)}deg)`, offset: 0.66 },
      { transform: `scale(${(1 - 0.03 * k).toFixed(3)}, ${(1 + 0.03 * k).toFixed(3)}) rotate(${(1 * k).toFixed(1)}deg)`, offset: 0.84 },
      { transform: 'scale(1, 1) rotate(0deg)' }
    ];
    const anim = el.animate(keyframes, { duration: soft ? 380 : 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    const cleanup = () => {
      if (el.__jellyAnim === anim) el.__jellyAnim = null;
      el.style.transform = '';
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    el.__jellyAnim = anim;
  }

  function applyAmbientBgPref() {
    const on = rt.prefs.ambientBgEnabled !== false;
    document.documentElement.setAttribute('data-ambient-bg', on ? 'on' : 'off');
    if (UQ.particles && UQ.particles.ambientBackdrop) {
      UQ.particles.ambientBackdrop.setEnabled(on && !rt.zenMode);
    }
  }

  const systemDark=window.matchMedia('(prefers-color-scheme: dark)');
  function syncThemeChecks(){
    document.querySelectorAll('[data-act="follow-system"]').forEach(b=>b.setAttribute('aria-pressed',String(!!rt.prefs.followSystem)));
    document.querySelectorAll('.toggle-btn[data-act="toggle-theme"]').forEach(b=>b.setAttribute('aria-pressed',String(rt.prefs.theme==='dark')));
  }
  systemDark.addEventListener?.('change',()=>{
    if(!rt.prefs?.followSystem)return;
    rt.prefs.theme=systemDark.matches?'dark':'light';applyTheme();syncThemeChecks()
  });
  let themeEpoch = 0;
  function applyTheme(evt) {
    const epoch=++themeEpoch;
    if(rt.prefs.followSystem)rt.prefs.theme=systemDark.matches?'dark':'light';
    let committed=false;
    const dark = rt.prefs.theme === 'dark';
    try { localStorage.setItem('serenty_theme_boot', dark ? 'dark' : 'light'); } catch (e) {}
    const syncNative = () => {
      if(epoch!==themeEpoch) return;
      const br = store.getBridge && store.getBridge();
      if (br && typeof br.setTheme === 'function') {
        try { br.setTheme(dark ? 'dark' : 'light'); } catch (e) {}
      }
    };
    const commitVarsAndCanvases = (ambientMode) => {
      if(epoch!==themeEpoch || committed)return; committed=true;
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      const mt = document.getElementById('meta-theme');
      if (mt) mt.setAttribute('content', dark ? '#1F1E1D' : '#F5F4EF');
      const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
      if (sb) sb.setAttribute('content', dark ? 'black-translucent' : 'default');
      const fav = document.getElementById('app-favicon');
      if (fav) fav.setAttribute('href', makeFaviconUri(dark));
      const touch = document.getElementById('app-touch-icon');
      if (touch) touch.setAttribute('href', dark ? './icons/apple-touch-icon-180-dark.png' : './icons/apple-touch-icon-180.png');
      if (UQ.particles && UQ.particles.ambientBackdrop) {
        UQ.particles.ambientBackdrop.onThemeChange(ambientMode === 'smooth', dark);
      }
      if (portalBrandTear && typeof portalBrandTear.onThemeChange === 'function') portalBrandTear.onThemeChange();
      else if (portalBrandTear) portalBrandTear.rebuild();
      if (aboutBrandTear && typeof aboutBrandTear.onThemeChange === 'function') aboutBrandTear.onThemeChange();
      else if (aboutBrandTear) aboutBrandTear.rebuild();
      if (rt.focusOpen && rt.focusVisualMode === 'model' && UQ.hrbustModel && typeof UQ.hrbustModel.renderOnce === 'function') {
        UQ.hrbustModel.renderOnce();
      }
      syncPortalTopThemeBtn();
    };
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canBurn = !!(UQ.particles && typeof UQ.particles.playPaperBurnTransition === 'function');

    if (evt && evt.target && evt.target.closest) {
      const btn = evt.target.closest('button');
      if (btn) {
        btn.classList.remove('theme-icon-morph');
        btn.getAnimations?.().filter(a=>a.animationName==='theme-icon-morph').forEach(a=>a.cancel());
        btn.classList.add('theme-icon-morph');
        clearTimeout(btn.__tmTimer);
        btn.__tmTimer = setTimeout(() => btn.classList.remove('theme-icon-morph'), 420);
      }
    }

    if (UQ.particles && typeof UQ.particles.cancelPaperBurnTransition === 'function') {
      UQ.particles.cancelPaperBurnTransition();
    }
    if (activeThemeVt && typeof activeThemeVt.skipTransition === 'function') {
      try { activeThemeVt.skipTransition(); } catch (e) {}
      activeThemeVt = null;
    }
    if (themeMorphTimer) { clearTimeout(themeMorphTimer); themeMorphTimer = null; }

    if (!reduced && evt && canBurn && rt.prefs.burnMode!=='off') {
      let resumed = false;
      const finishTheme = () => {
        if (resumed) return;
        resumed = true;
        if(!committed)commitVarsAndCanvases('instant');
        if (typeof requestIdleCallback === 'function') requestIdleCallback(syncNative, { timeout: 300 });
        else syncNative();
      };

      UQ.particles.playPaperBurnTransition({
        toDark: dark,
        duration: rt.prefs.burnDuration,
        lite: rt.prefs.burnMode==='lite' || (rt.focusOpen && rt.focusVisualMode==='model'),
        onCommit: () => {
          commitVarsAndCanvases('instant');
        },
        onFinish: finishTheme
      });
    } else {
      document.documentElement.classList.remove('is-theme-switching', 'is-theme-morph');
      commitVarsAndCanvases('instant');
      syncNative();
    }
  }

  function applyTypingTrailPref() {
    if (UQ.typingTrail && typeof UQ.typingTrail.setEnabled === 'function') {
      UQ.typingTrail.setEnabled(rt.prefs.typingTrailEnabled !== false);
    }
  }

  function syncPortalTopThemeBtn() {
    const btn = document.getElementById('portal-theme-btn');
    if (!btn) return;
    const isDark = rt.prefs.theme === 'dark';
    btn.innerHTML = `${ic(isDark ? 'sun' : 'moon', 'ic-sm')}<span class="tool-lbl">${isDark ? '日间' : '夜间'}</span>`;
  }

  function astrolabeSvg(size, cls) {
    return `<svg class="astrolabe-svg ${cls || ''}" width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true">
      <rect class="ab-bg" x="18" y="18" width="476" height="476" rx="110" stroke-width="14"/>
      <path class="ab-outer" d="${BRAND_PATHS.outer}"/>
      <path class="ab-inner" d="${BRAND_PATHS.innerMain}"/>
      <path class="ab-sub" d="${BRAND_PATHS.innerSub}"/>
      <circle class="ab-core" cx="256" cy="256" r="64"/>
      <circle class="ab-sat" cx="${BRAND_PATHS.satX}" cy="${BRAND_PATHS.satY}" r="31"/>
    </svg>`;
  }

  function renderOdometer(num, digits) {
    const d = digits || 2;
    const str = String(Math.max(0, Math.round(Number(num) || 0))).padStart(d, '0');
    return `<span class="odo">${str.split('').map(ch => {
      const col = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';
      return `<span class="odo-digit"><span class="odo-strip" style="transform:translateY(-${Number(ch) || 0}em)">${col}</span></span>`;
    }).join('')}</span>`;
  }

  function syncUiMotion() {
    document.documentElement.dataset.uiMotion = rt.prefs.burnMode || 'auto';
  }
  function applyFontStyle() {
    syncUiMotion();
    document.documentElement.setAttribute('data-font', rt.prefs.fontStyle === 'sans' ? 'sans' : 'serif');
  }

  function syncDocumentTitle() {
    if (rt.space === 'campus') {
      document.title = `${getCampusSpaceTitle()} · Serenty`;
    } else if (rt.space === 'study') {
      const t = rt.course && rt.course.courseMeta && rt.course.courseMeta.title;
      document.title = t ? `${t} · Serenty` : '专业刷题空间 · Serenty';
    } else {
      document.title = 'Serenty · 校园与专业课工作台';
    }
  }

  function computeDailyStudyTarget(courseId, pack, prog) {
    const disp = formatExamDisplay(getCourseExamInfo(courseId, pack));
    if (!disp || disp.daysLeft < 0 || disp.isFinished) return null;
    const total = (pack && Array.isArray(pack.questions)) ? pack.questions.length : 0;
    if (total <= 0) return null;
    const recs = (prog && prog.records) || {};
    let done = 0;
    pack.questions.forEach(q => {
      const r = recs[q.id];
      if (r && (r.status === 'correct' || r.status === 'wrong' || r.status === 'mastered')) done++;
    });
    const remaining = Math.max(0, total - done);
    if (remaining === 0) return { daysLeft: disp.daysLeft, remaining: 0, perDay: 0, label: '已刷完' };
    const effectiveDays = Math.max(1, disp.daysLeft);
    const perDay = Math.ceil(remaining / effectiveDays);
    return {
      daysLeft: disp.daysLeft,
      remaining,
      perDay,
      label: disp.daysLeft === 0 ? `今日开考 · 剩 ${remaining} 题` : `今日建议 ${perDay} 题`
    };
  }

  async function rebuildCourseSearchCache() {
    const list = await store.listCourses();
    rt.coursesList = list;
    const hiddenSet = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
    const deletedSet = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
    const visibleIds = new Set();
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.isBuiltin && (hiddenSet.has(c.courseId) || deletedSet.has(c.courseId))) continue;
      visibleIds.add(c.courseId);
      if (!rt.courseSearchCache.has(c.courseId)) {
        const pack = await store.loadCourse(c.courseId);
        if (pack) {
          rt.courseSearchCache.set(c.courseId, {
            title: pack.courseMeta.title || c.courseId,
            idx: engine.indexCourse(pack)
          });
        }
      }
    }
    for(const cid of visibleIds){
      const entry=rt.courseSearchCache.get(cid);
      if(entry&&cid!==rt.course?.courseMeta.courseId)cachedStudy.set(cid,{idx:entry.idx,progress:await store.loadProgress(cid)});
    }
    if(rt.space==='today'&&getGlobalAcademicSummary().dueConsCount&&!rt.noticePanelOpen&&!document.activeElement?.matches('input,textarea')){
      renderRail();renderTodayView();
    }
    Array.from(rt.courseSearchCache.keys()).forEach(cid => {
      if (!visibleIds.has(cid)) rt.courseSearchCache.delete(cid);
    });
  }

  function applyFontSize() {
    const fs = rt.prefs.fontSize;
    document.documentElement.setAttribute('data-font-size', (fs === 'compact' || fs === 'large') ? fs : 'normal');
  }

  function formatStemHtml(raw) {
    const safe = san(raw || '');
    return safe.split(/(<[^>]+>)/).map(tok => {
      if (tok.startsWith('<')) return tok;
      return tok.replace(/([^\s<]{1,2})([（(][\s\u3000]*[）)][。．.？?！!]?)/g, '<span class="nowrap-tail">$1$2</span>');
    }).join('');
  }

  function todayKey(d) {
    const dt = d || new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function recordDailyActivity() {
    if (!rt.progress) return;
    const k = todayKey();
    rt.progress.dailyActivity = (rt.progress.dailyActivity && typeof rt.progress.dailyActivity === 'object') ? rt.progress.dailyActivity : {};
    rt.progress.dailyActivity[k] = (Number(rt.progress.dailyActivity[k]) || 0) + 1;
    rt.prefs.dailyTotals = (rt.prefs.dailyTotals && typeof rt.prefs.dailyTotals === 'object') ? rt.prefs.dailyTotals : {};
    rt.prefs.dailyTotals[k] = (Number(rt.prefs.dailyTotals[k]) || 0) + 1;
    // Keep only recent 65 days globally to stay lightweight
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 65);
    const minKey = todayKey(cutoff);
    Object.keys(rt.prefs.dailyTotals).forEach(dk => {
      if (dk < minKey) delete rt.prefs.dailyTotals[dk];
    });
    store.saveGlobalPrefs(rt.prefs);
  }

  function getCourseExamInfo(courseId, pack) {
    const cid = courseId || (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || '';
    const map = (rt.prefs && rt.prefs.examSchedules) || {};
    if (Object.prototype.hasOwnProperty.call(map, cid)) {
      const custom = map[cid];
      if (!custom || custom.cleared) return null;
      if (custom.date) return custom;
    }
    const p = pack || (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId === cid ? rt.course : null);
    if (p && p.courseMeta && p.courseMeta.examInfo && p.courseMeta.examInfo.date) {
      return p.courseMeta.examInfo;
    }
    const defs = storage.DEFAULT_EXAM_SCHEDULES || {};
    return defs[cid] || null;
  }

  function parseHmMinutes(hm) {
    const m = String(hm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function formatExamDisplay(info) {
    if (!info || !info.date) return null;
    const m = String(info.date).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const now = new Date();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const exam0 = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)).getTime();
    const daysLeft = Math.round((exam0 - today0) / 86400000);
    const shortDate = `${m[2]}.${m[3]}`;
    const timeStr = (info.time || '').trim();
    const endStr = (info.endTime || '').trim();
    const locStr = (info.location || '').trim();
    const shortLabel = timeStr ? `${shortDate} ${timeStr}` : shortDate;
    const fullLabel = locStr ? `${shortLabel} · ${locStr}` : shortLabel;
    const rangeLabel = endStr && timeStr ? `${info.date} ${timeStr}–${endStr}` : (timeStr ? `${info.date} ${timeStr}` : info.date);
    const startMin = parseHmMinutes(timeStr);
    const endMin = parseHmMinutes(endStr) !== null ? parseHmMinutes(endStr) : (startMin !== null ? Math.min(23 * 60 + 59, startMin + 120) : null);
    const curMin = now.getHours() * 60 + now.getMinutes();
    const endedToday = daysLeft === 0 && endMin !== null && curMin > endMin;
    const inExamNow = daysLeft === 0 && !endedToday && startMin !== null && curMin >= startMin;
    const isFinished = daysLeft < 0 || endedToday;
    const isSoon = !isFinished && daysLeft >= 0 && daysLeft <= 3;
    let countdownText;
    if (daysLeft < 0) countdownText = '已考完';
    else if (endedToday) countdownText = '今日已考完';
    else if (inExamNow) countdownText = '正在考试';
    else if (daysLeft === 0) countdownText = timeStr ? `今天 ${timeStr}` : '今天考试';
    else countdownText = `剩 ${daysLeft} 天`;
    const sortMinutes = Math.round(exam0 / 60000) + (startMin !== null ? startMin : 540);
    return { daysLeft, isFinished, sortMinutes, shortDate, timeStr, endStr, locStr, location: locStr, shortLabel, fullLabel, rangeLabel, isSoon, countdownText };
  }

  function getDaysToExam() {
    const info = getCourseExamInfo();
    const disp = formatExamDisplay(info);
    return disp ? disp.daysLeft : null;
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

  function getTabProgressStats(tabId) {
    if (!rt.idx || !rt.progress) return { tabId, label: tabId, total: 0, done: 0, ok: 0, accPct: 0 };
    const tabObj = (rt.idx.tabs || []).find(t => t.id === tabId);
    const label = tabObj ? tabObj.label : (tabId === 'exam' ? '选择题' : tabId);
    const ids = (rt.idx.byTab && rt.idx.byTab[tabId]) || [];
    const recs = rt.progress.records || {};
    let total = 0, done = 0, ok = 0;
    ids.forEach((id) => {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      total++;
      const r = recs[id];
      if (!r) return;
      if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
        if (r.status === 'mastered' && !r.inWrongBook) { done++; ok++; }
        else if (r.inWrongBook || r.status === 'wrong') { done++; }
      } else {
        if (r.status === 'correct') { done++; ok++; }
        else if (r.status === 'wrong') { done++; }
      }
    });
    return { tabId, label, total, done, ok, accPct: total > 0 ? Math.round((ok / total) * 100) : 0 };
  }

  function getChoiceProgressStats() {
    const choiceTab = (rt.idx && rt.idx.tabs || []).find(t => (t.kinds || []).some(k => k === 'single' || k === 'multi'));
    return getTabProgressStats(choiceTab ? choiceTab.id : 'exam');
  }

  let easterEggTimer = null;
  function clearEasterEggTimer() {
    if (easterEggTimer) { clearTimeout(easterEggTimer); easterEggTimer = null; }
  }

  function launchEasterEgg(stats, forcedTitle, variant) {
    if (!UQ.particles || typeof UQ.particles.playEasterEgg !== 'function') return;
    const s = stats || getChoiceProgressStats();
    const title = forcedTitle || (rt.course && rt.course.courseMeta && rt.course.courseMeta.title) || '专业课';
    UQ.particles.playEasterEgg({
      variant: variant === 'grub' ? 'grub' : 'king',
      courseTitle: title,
      tabLabel: s.label || '选择题',
      totalCount: s.total,
      totalChoice: s.total,
      accPct: s.accPct
    });
  }

  function checkTabEasterEgg(tabId, forceVariant) {
    if (!rt.course || !rt.progress || !rt.idx) return false;
    if (!tabId || tabId === 'wrong') return false;
    const s = getTabProgressStats(tabId);
    if (s.total === 0) return false;
    const capturedId = rt.course.courseMeta.courseId;
    const capturedTitle = rt.course.courseMeta.title || '专业课';
    if (forceVariant === 'king' || forceVariant === 'grub') {
      launchEasterEgg(s, capturedTitle, forceVariant);
      return true;
    }
    if (s.done !== s.total) return false;
    let variant = null;
    if (s.accPct > 90) variant = 'king';
    else if (s.accPct < 60) variant = 'grub';
    if (!variant) return false;

    if (!rt.progress.tabEggs || typeof rt.progress.tabEggs !== 'object') rt.progress.tabEggs = {};
    const slot = rt.progress.tabEggs[tabId] = rt.progress.tabEggs[tabId] || {
      kingAt: 0, grubAt: 0, lastAcc: 0, lastTotal: 0, lastLabel: s.label, updatedAt: 0
    };
    const key = variant === 'king' ? 'kingAt' : 'grubAt';
    if (slot[key] > 0) return false;

    const now = Date.now();
    slot[key] = now;
    slot.lastAcc = s.accPct;
    slot.lastTotal = s.total;
    slot.lastLabel = s.label;
    slot.updatedAt = now;
    if (variant === 'king' && tabId === 'exam') {
      rt.progress.easterEggUnlockedAt = Math.max(Number(rt.progress.easterEggUnlockedAt) || 0, now);
    }
    saveProg(false);
    clearAutoNext();
    clearEasterEggTimer();
    easterEggTimer = setTimeout(() => {
      easterEggTimer = null;
      if (!rt.course || rt.course.courseMeta.courseId !== capturedId) return;
      launchEasterEgg(s, capturedTitle, variant);
    }, 480);
    return true;
  }

  function checkChoiceEasterEgg(forceReplay) {
    const choiceTab = (rt.idx && rt.idx.tabs || []).find(t => (t.kinds || []).some(k => k === 'single' || k === 'multi'));
    return checkTabEasterEgg(choiceTab ? choiceTab.id : 'exam', forceReplay ? 'king' : null);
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

  let zenIdleTimer = null;
  function pokeZenExitPill() {
    const btn = document.querySelector('.zen-exit-btn');
    if (!btn) return;
    btn.classList.remove('is-idle');
    if (zenIdleTimer) { clearTimeout(zenIdleTimer); zenIdleTimer = null; }
    if (rt.zenMode) {
      zenIdleTimer = setTimeout(() => {
        if (rt.zenMode) {
          const b = document.querySelector('.zen-exit-btn');
          if (b) b.classList.add('is-idle');
        }
      }, 2000);
    }
  }

  function applyZen() {
    document.body.classList.toggle('is-zen', !!rt.zenMode);
    if (UQ.particles && UQ.particles.ambientBackdrop) {
      UQ.particles.ambientBackdrop.setEnabled(rt.prefs.ambientBgEnabled !== false && !rt.zenMode);
    }
    if (rt.zenMode) pokeZenExitPill();
    else {
      if (zenIdleTimer) { clearTimeout(zenIdleTimer); zenIdleTimer = null; }
      const btn = document.querySelector('.zen-exit-btn');
      if (btn) btn.classList.remove('is-idle');
      const mainCol = document.getElementById('main-col');
      if (mainCol) {
        syncAllSegThumbs(mainCol, false);
        requestAnimationFrame(() => syncAllSegThumbs(mainCol, false));
      }
    }
  }

  function clearAutoNext() {
    if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  }

  window.addEventListener('serenty-write-error',()=>{
    if(document.getElementById('save-failed'))return;
    const btn=document.createElement('button');btn.id='save-failed';btn.className='btn-primary';
    btn.textContent='保存失败 · 点击重试';btn.setAttribute('role','alert');
    btn.style.cssText='position:fixed;right:12px;bottom:70px;z-index:999999';
    btn.onclick=async()=>{try{await store.retryWrites();btn.remove();showToast('已重新保存')}catch{showToast('请检查设备空间和目录权限')}};
    document.body.append(btn);
  });
  function flushSaveProgNow() {
    if(rt.restoring)return Promise.resolve();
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
      if (countOp && appMode === 'standalone') updateTopbarStatsInPlace();
    }, 360);
    return Promise.resolve();
  }

  window.addEventListener('pagehide', () => { flushSaveProgNow(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSaveProgNow();
  });

  function saveResume(qid) {
    if (!rt.progress) return;
    if (!rt.progress.resumeByTab || typeof rt.progress.resumeByTab !== 'object') rt.progress.resumeByTab = {};
    const now = Date.now();
    rt.progress.resume = {
      tab: rt.tab,
      groupId: rt.groupFilter,
      questionId: qid || '',
      updatedAt: now
    };
    if (qid && rt.tab) {
      rt.progress.resumeByTab[rt.tab] = { questionId: qid, updatedAt: now };
    }
  }

  function getTabRoundInfo(tabId) {
    const tid = tabId || rt.tab;
    if (!rt.progress) return { round: 1, orderMode: 'orig', lastDoneAt: 0 };
    if (!rt.progress.rounds || typeof rt.progress.rounds !== 'object') rt.progress.rounds = {};
    const cur = rt.progress.rounds[tid];
    if (!cur || typeof cur !== 'object') {
      return { round: 1, orderMode: 'orig', lastDoneAt: 0 };
    }
    return {
      round: Math.max(1, Number(cur.round) || 1),
      orderMode: cur.orderMode === 'shuffle' ? 'shuffle' : 'orig',
      lastDoneAt: Number(cur.lastDoneAt) || 0
    };
  }

  function isAnsweredInCurrentRound(q, rec, tabId) {
    if (!q || !rec) return false;
    if(rt.consolidationRoundIds?.includes(q.id)&&!rt.consolidationDoneIds.has(q.id))return false;
    const tid = tabId || rt.tab;
    const rInfo = getTabRoundInfo(tid);
    const done = (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze')
      ? (rec.status === 'mastered' || rec.status === 'wrong' || !!rec.inWrongBook)
      : (rec.status === 'correct' || rec.status === 'wrong');
    if (!done) return false;
    if (tid === 'wrong') return true;
    const ansR = Number(rec.answeredRound) || 1;
    return ansR >= rInfo.round;
  }

  function advanceTabRound(tabId, orderMode) {
    if (!rt.progress || !rt.idx) return;
    const tid = tabId || rt.tab;
    if (tid === 'wrong') return;
    if (!rt.progress.rounds || typeof rt.progress.rounds !== 'object') rt.progress.rounds = {};
    const prev = getTabRoundInfo(tid);
    const nextMode = (orderMode === 'shuffle' || orderMode === 'orig') ? orderMode : prev.orderMode;
    const nextRound = prev.round + 1;
    rt.progress.rounds[tid] = { round: nextRound, orderMode: nextMode, lastDoneAt: Date.now() };
    const baseIds = (rt.idx.byTab && rt.idx.byTab[tid]) ? rt.idx.byTab[tid].slice() : [];
    if (nextMode === 'shuffle' && baseIds.length > 1) {
      rt.progress.qOrder[tid] = engine.shuffleDifferent(baseIds);
      baseIds.forEach(qid => {
        const q = rt.idx.qMap.get(qid);
        if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
          rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
        }
      });
    } else {
      rt.progress.qOrder[tid] = baseIds;
      baseIds.forEach(qid => {
        const q = rt.idx.qMap.get(qid);
        if (q && (q.kind === 'single' || q.kind === 'multi')) {
          rt.progress.optOrder[qid] = (q.options || []).map(o => o.key);
        }
      });
    }
    // Clear transient reveal/draft UI states so cloze/flashcard/calc start masked on the new round
    baseIds.forEach(qid => {
      delete rt.openClozes[qid];
      delete rt.revealed[qid];
      delete rt.calcStepShown[qid];
      delete rt.multiDraft[qid];
      if (rt.expFoldOpen) delete rt.expFoldOpen[qid];
      delete rt.feedbackById[qid];
    });
    // Preserve mastery, wrongCount, inWrongBook, conqueredAt, tabEggs & overall stats!
    rt.focusIdx[tid] = 0;
    rt.listPage = 0;
    rt.lastUndo = null;
    rt.pinnedKeepIds.clear();
    if (rt.progress.resumeByTab) delete rt.progress.resumeByTab[tid];
    saveProg(false);
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`已开启第 ${nextRound} 轮（${nextMode === 'shuffle' ? '乱序' : '原序'}）· 历史掌握度与错题完整保留`);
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

  function getExemptTopicSet(courseId) {
    const cid = courseId || (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || '';
    const map = (rt.prefs && rt.prefs.exemptTopicsByCourse) || {};
    const arr = (cid && Array.isArray(map[cid])) ? map[cid] : [];
    return new Set(arr);
  }

  function hydratePack(pack) {
    let out = pack;
    if (!out || !courseBuilder) return out;
    if (typeof courseBuilder.applyCoursePatches === 'function') {
      out = courseBuilder.applyCoursePatches(out, rt.coursePatches);
    }
    if (typeof courseBuilder.applyCourseVariants === 'function') {
      out = courseBuilder.applyCourseVariants(out, rt.courseVariants);
    }
    return out;
  }

  function isAiReady() {
    return !!(aiClient && aiClient.isConfigured());
  }

  function getAiTutorState(qid) {
    if (!rt.aiTutorByQid[qid]) {
      rt.aiTutorByQid[qid] = {
        open: false,
        step: 0,
        loading: false,
        streamReqId: '',
        messages: [],
        streamBuf: '',
        error: '',
        variant: null,
        variantLoading: false,
        variantPicked: null,
        variantSubmitted: false,
        variantSavedId: ''
      };
    }
    return rt.aiTutorByQid[qid];
  }

  function getQuestionAnswerAnchor(q) {
    const order = engine.getOptOrder(q, rt.progress);
    let correctLabel = '';
    if (Array.isArray(q.options) && q.options.length > 0) {
      correctLabel = engine.formatDispAnswer(q, q.answer, order);
    } else if (q.kind === 'judge') {
      correctLabel = q.answer ? '正确（√）' : '错误（×）';
    } else if (q.kind === 'cloze') {
      correctLabel = (q.blanks || []).map((b, i) => `(${i + 1}) ${(b.accept || [])[0] || ''}`).join('；');
    } else if (q.kind === 'calc') {
      correctLabel = (q.steps || []).map(s => `${s.title}: ${strip(s.content)}`).join(' | ');
    } else if (q.answerHtml) {
      correctLabel = strip(q.answerHtml);
    }
    return {
      courseTitle: (rt.course && rt.course.courseMeta && rt.course.courseMeta.title) || '专业课',
      optOrder: order,
      wrongChoiceLine: getWrongChoiceLine(q, order),
      correctLabel
    };
  }

  function renderAiTutorPanelHtml(q) {
    if (!q || rt.mock) return '';
    const ts = rt.aiTutorByQid[q.id];
    if (!ts || !ts.open) return '';

    const msgHtml = ts.messages.map(m => {
      const roleCls = m.role === 'user' ? 'is-user' : 'is-ai';
      const lbl = m.role === 'user' ? '我的追问' : (m.label || 'AI 私教');
      return `<div class="ai-msg ${roleCls}"><div class="ai-msg-role">${esc(lbl)}</div><div class="ai-msg-txt">${esc(m.content).replace(/\n/g, '<br/>')}</div></div>`;
    }).join('');

    const streamingHtml = ts.loading ? `<div class="ai-msg is-ai is-streaming"><div class="ai-msg-role">${esc(ts.step === 2 ? '② 原理拆解' : (ts.step === 1 ? '① 苏格拉底点拨' : 'AI 回答中'))}</div><div class="ai-msg-txt">${esc(ts.streamBuf || '正在思考…').replace(/\n/g, '<br/>')}<span class="ai-cursor"></span></div></div>` : '';

    const errHtml = ts.error ? `<div class="ai-err-line">${esc(ts.error)}</div>` : '';

    let varHtml = '';
    if (ts.variantLoading) {
      varHtml = `<div class="ai-variant-card"><div class="ai-msg-role">③ 正在生成同考点变式题…</div></div>`;
    } else if (ts.variant) {
      const vq = ts.variant;
      const isJudge = vq.kind === 'judge';
      const isChoice = (vq.kind === 'single' || vq.kind === 'multi') && Array.isArray(vq.options);
      let bodyHtml = '';
      if (isChoice) {
        bodyHtml = `<div class="ai-var-opts">${vq.options.map(opt => {
          const picked = Array.isArray(ts.variantPicked) && ts.variantPicked.includes(opt.key);
          const isRight = Array.isArray(vq.answer) && vq.answer.includes(opt.key);
          let cls = 'ai-var-opt';
          if (ts.variantSubmitted) {
            if (isRight) cls += ' is-ok';
            else if (picked) cls += ' is-bad';
          } else if (picked) cls += ' is-picked';
          return `<button type="button" class="${cls}" data-act="ai-var-pick" data-id="${esc(q.id)}" data-key="${esc(opt.key)}"><b>${esc(opt.key)}.</b> ${san(opt.html)}</button>`;
        }).join('')}</div>`;
      } else if (isJudge) {
        bodyHtml = `<div class="ai-var-opts">
          <button type="button" class="ai-var-opt ${ts.variantSubmitted ? (vq.answer === true ? 'is-ok' : (ts.variantPicked === true ? 'is-bad' : '')) : (ts.variantPicked === true ? 'is-picked' : '')}" data-act="ai-var-pick" data-id="${esc(q.id)}" data-key="true">正确（√）</button>
          <button type="button" class="ai-var-opt ${ts.variantSubmitted ? (vq.answer === false ? 'is-ok' : (ts.variantPicked === false ? 'is-bad' : '')) : (ts.variantPicked === false ? 'is-picked' : '')}" data-act="ai-var-pick" data-id="${esc(q.id)}" data-key="false">错误（×）</button>
        </div>`;
      } else {
        bodyHtml = `<div style="font-size:12.5px;color:var(--ink2);margin-top:6px;">${san(vq.answerHtml || '')}</div>`;
      }
      const varExp = ts.variantSubmitted ? `<div class="ai-var-exp">${esc(vq.expBrief || '已判分，可收录至题库巩固。')}</div>` : '';
      const saved = !!ts.variantSavedId;
      varHtml = `<div class="ai-variant-card" data-variant-card="${esc(q.id)}">
        <div class="ai-var-hd">
          <span>③ 当场变式检验（${isJudge ? '判断' : (isChoice ? (vq.kind === 'multi' ? '多选' : '单选') : '问答')}）</span>
          <button type="button" class="pill-btn ${saved ? 'active' : 'is-teal'}" style="height:24px;font-size:11px;padding:0 9px;" data-act="ai-var-save" data-id="${esc(q.id)}" ${saved ? 'disabled' : ''}>${saved ? '✓ 已收录变式' : '+ 收录为本题库变式'}</button>
        </div>
        <div class="ai-var-stem">${san(vq.stem)}</div>
        ${bodyHtml}
        ${varExp}
      </div>`;
    }

    return `<div class="ai-tutor-panel" data-ai-tutor="${esc(q.id)}">
      <div class="ai-tutor-hd">
        <span class="ai-tutor-title">${ic('sparkles', 'ic-sm')}AI 错题私教 · ${esc(aiClient ? aiClient.getProviderLabel() : '')}</span>
        <div style="display:flex;gap:5px;align-items:center;">
          ${ts.loading ? `<button type="button" class="pill-btn is-danger" style="height:24px;font-size:11px;" data-act="ai-tutor-stop" data-id="${esc(q.id)}">停止</button>` : ''}
          <button type="button" class="pill-btn" style="height:24px;font-size:11px;" data-act="ai-tutor-close" data-id="${esc(q.id)}">收起</button>
        </div>
      </div>
      <div class="ai-tutor-body">
        ${msgHtml}${streamingHtml}${errHtml}${varHtml}
      </div>
      <div class="ai-tutor-steps">
        <button type="button" class="chip ${ts.step === 1 ? 'on' : ''}" style="height:26px;font-size:11.5px;" data-act="ai-tutor-step" data-id="${esc(q.id)}" data-val="1" ${ts.loading ? 'disabled' : ''}>① 苏格拉底点拨</button>
        <button type="button" class="chip ${ts.step === 2 ? 'on' : ''}" style="height:26px;font-size:11.5px;" data-act="ai-tutor-step" data-id="${esc(q.id)}" data-val="2" ${ts.loading ? 'disabled' : ''}>② 原理拆解</button>
        <button type="button" class="chip ${ts.variant ? 'on-teal' : ''}" style="height:26px;font-size:11.5px;" data-act="ai-tutor-variant" data-id="${esc(q.id)}" ${ts.loading || ts.variantLoading ? 'disabled' : ''}>③ 出 1 道变式题</button>
      </div>
      <form class="ai-tutor-ask-form" data-ai-ask-for="${esc(q.id)}" novalidate>
        <input type="text" class="ai-tutor-input" id="ai-ask-input-${esc(q.id)}" placeholder="继续追问（如：为什么不是另一个选项？）" autocomplete="off" />
        <button type="submit" class="btn-soft" style="height:30px;padding:0 10px;font-size:12px;" ${ts.loading ? 'disabled' : ''}>发送</button>
      </form>
    </div>`;
  }

  function refreshAiTutorDomInPlace(qid) {
    const q = rt.idx && rt.idx.qMap.get(qid);
    if (!q) return;
    const escId = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(qid) : qid;
    const card = document.querySelector(`#main-col .q-card[data-id="${escId}"]`);
    if (!card) return;
    const existing = card.querySelector('.ai-tutor-panel');
    const html = renderAiTutorPanelHtml(q);
    if (!html) {
      if (existing) existing.remove();
      return;
    }
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const nextEl = tmp.firstElementChild;
    if (existing) {
      // Preserve input focus & value across streaming updates
      const log=existing.querySelector('.ai-tutor-body');
      const top=log.scrollTop,atEnd=log.scrollHeight-top-log.clientHeight<28;
      const form=existing.querySelector('form'),newForm=nextEl.querySelector('form');
      // Keep the actual input node mounted so streaming completion never resets IME composition.
      for(const part of ['.ai-tutor-body','.ai-tutor-steps','.ai-tutor-hd']){
        existing.querySelector(part).replaceWith(nextEl.querySelector(part));
      }
      form.querySelector('button').disabled=newForm.querySelector('button').disabled;
      const nextLog=existing.querySelector('.ai-tutor-body');
      nextLog.scrollTop=atEnd?nextLog.scrollHeight:top;
    } else {
      card.appendChild(nextEl);
    }
  }

  async function runAiTutorStep(qid, stepNum, followUpText) {
    if (!isAiReady()) { showToast('请先在设置中配置 AI API Key'); return; }
    const q = rt.idx && rt.idx.qMap.get(qid);
    if (!q) return;
    const ts = getAiTutorState(qid);
    const version=ts.version=(ts.version||0)+1;
    const current=()=>rt.aiTutorByQid[qid]===ts&&ts.version===version;
    if (ts.streamReqId) { aiClient.cancelRequest(ts.streamReqId); ts.streamReqId = ''; }
    ts.open = true;
    ts.error = '';
    ts.loading = true;
    ts.streamBuf = '';
    ts.step = stepNum;
    if (followUpText) {
      ts.messages.push({ role: 'user', content: followUpText });
    }
    refreshAiTutorDomInPlace(qid);

    const anchor = getQuestionAnswerAnchor(q);
    const msgs = aiClient.buildSocraticMessages(q, Object.assign({}, anchor, {
      step: followUpText ? 3 : stepNum,
      history: ts.messages,
      userFollowUp: followUpText || ''
    }));
    const lbl = followUpText ? 'AI 私教追答' : (stepNum === 2 ? '② 原理拆解' : '① 苏格拉底点拨');

    const handle = aiClient.streamChat(msgs, {
      onDelta: (_piece, full) => {
        if(!current()||!ts.loading)return;
        ts.streamBuf=full;
        if(!ts.paint)ts.paint=requestAnimationFrame(()=>{
          ts.paint=0;if(!ts.loading||!current())return;
          const node=document.querySelector('#main-col .q-card[data-id="'+CSS.escape(qid)+'"] .is-streaming .ai-msg-txt');
          if(!node){refreshAiTutorDomInPlace(qid);return}
          const scroller=node.closest('.ai-tutor-body');
          const follow=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<28;
          const cursor=node.querySelector('.ai-cursor');
          node.style.whiteSpace='pre-wrap';
          if(node.firstChild?.nodeType===3 && node.childNodes.length===2)node.firstChild.data=ts.streamBuf;
          else {node.textContent=ts.streamBuf;if(cursor)node.append(cursor)}
          if(follow&&scroller.clientHeight>=630)scroller.scrollTop=scroller.scrollHeight;
        });
      },
      onDone: (full, cancelled) => {
        if(!current()||!ts.loading)return;
        ts.loading = false;
        ts.streamReqId = '';
        if (full && full.trim()) {
          ts.messages.push({ role: 'assistant', content: full.trim(), label: lbl });
        } else if (cancelled) {
          ts.error = '已停止生成';
        }
        ts.streamBuf = '';
        refreshAiTutorDomInPlace(qid);
      },
      onError: (err) => {
        if(!current()||!ts.loading)return;
        ts.loading = false;
        ts.streamReqId = '';
        ts.streamBuf = '';
        ts.error = (err && err.message) ? err.message : '请求失败，可先使用右侧复制按钮';
        refreshAiTutorDomInPlace(qid);
      }
    });
    if(current()&&ts.loading)ts.streamReqId = handle.reqId;
    try { await handle.promise; } catch (e) {}
  }

  async function runAiGenerateVariant(qid) {
    if (!isAiReady()) { showToast('请先在设置中配置 AI API Key'); return; }
    const q = rt.idx && rt.idx.qMap.get(qid);
    if (!q) return;
    const ts = getAiTutorState(qid);
    ts.open = true;
    ts.error = '';
    ts.variantLoading = true;
    ts.variant = null;
    ts.variantPicked = null;
    ts.variantSubmitted = false;
    ts.variantSavedId = '';
    refreshAiTutorDomInPlace(qid);
    try {
      const anchor = getQuestionAnswerAnchor(q);
      const msgs = aiClient.buildVariantMessages(q, anchor);
      const res = await aiClient.completeJson(msgs, { timeoutMs: 60000, retries: 1 });
      const rawObj = Array.isArray(res.data) ? res.data[0] : res.data;
      const vq = aiClient.normalizeVariantQuestion(rawObj, q);
      if (!vq) throw new Error('未能解析出合法变式题，请重试');
      ts.variant = vq;
    } catch (err) {
      ts.error = (err && err.message) ? err.message : '生成变式题失败，请重试';
    } finally {
      ts.variantLoading = false;
      if(rt.aiTutorByQid[qid]===ts)refreshAiTutorDomInPlace(qid);
    }
  }

  async function saveVariantToCourse(qid) {
    const ts = rt.aiTutorByQid[qid];
    if (!ts || !ts.variant || !rt.course) return;
    const cid = rt.course.courseMeta.courseId;
    const vq = Object.assign({}, ts.variant, { _isVariant: true, _parentQid: qid });
    if (!rt.courseVariants || typeof rt.courseVariants !== 'object') rt.courseVariants = {};
    if (!Array.isArray(rt.courseVariants[cid])) rt.courseVariants[cid] = [];
    if (!rt.courseVariants[cid].some(x => x.id === vq.id)) {
      rt.courseVariants[cid].push(vq);
    }
    await store.saveCourseVariants(rt.courseVariants);
    if(rt.course?.courseMeta.courseId!==cid || rt.aiTutorByQid[qid]!==ts)return;
    ts.variantSavedId = vq.id;
    // Re-hydrate current course pack so variant appears immediately without losing quiz position
    const rawPack = await store.loadCourse(cid);
    if (rawPack && rt.course?.courseMeta.courseId===cid) {
      rt.course = hydratePack(rawPack);
      rt.idx = engine.indexCourse(rt.course);
      ensureOrders();
    }
    refreshAiTutorDomInPlace(qid);
    updateWorkbenchInPlace(qid, getFilteredIds());
    showToast('已收录为本题库变式（纯净分享默认不附带）');
  }

  async function removeVariantFromCourse(variantId) {
    if (!rt.course || !variantId) return;
    const cid = rt.course.courseMeta.courseId;
    if (!rt.courseVariants || !Array.isArray(rt.courseVariants[cid])) return;
    rt.courseVariants[cid] = rt.courseVariants[cid].filter(x => x && x.id !== variantId);
    if (rt.courseVariants[cid].length === 0) delete rt.courseVariants[cid];
    await store.saveCourseVariants(rt.courseVariants);
    const rawPack = await store.loadCourse(cid);
    if (rawPack && rt.course?.courseMeta.courseId===cid) {
      rt.course = hydratePack(rawPack);
      rt.idx = engine.indexCourse(rt.course);
    }
    renderAll();
    showToast('已移除该 AI 变式题');
  }

  let courseEpoch=0;
  async function activateCourse(courseId, isColdStart, opts) {
    const ticket=++courseEpoch;
    await flushSaveProgNow();
    clearAutoNext();
    clearEasterEggTimer();
    const rawPack = await store.loadCourse(courseId);
    if (!rawPack) return false;
    const pack = hydratePack(rawPack);
    let prog = await store.loadProgress(courseId);
    if(ticket!==courseEpoch)return false;
    Object.values(rt.aiTutorByQid).forEach(ts=>{if(ts.streamReqId)aiClient.cancelRequest(ts.streamReqId)});
    rt.aiTutorByQid=Object.create(null);
    if(rt.course&&rt.progress)cachedStudy.set(rt.course.courseMeta.courseId,{idx:rt.idx,progress:rt.progress});
    rt.consolidationRoundIds=null;rt.consolidationDoneIds.clear();
    rt.course = pack;
    rt.idx = engine.indexCourse(pack);
    const deferVal = !!(opts && opts.deferValidate);
    if (deferVal) {
      rt.validation = { ok: true, errors: [], warnings: [], deferred: true };
      const runDeferredVal = () => { if (rt.course === pack && rt.validation && rt.validation.deferred) rt.validation = validator.validateCoursePack(pack); };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(runDeferredVal, { timeout: 1500 });
      else setTimeout(runDeferredVal, 700);
    } else {
      rt.validation = validator.validateCoursePack(pack);
    }
    if (!prog) prog = merge.createEmptyProgress(courseId);
    if (!prog.tabEggs || typeof prog.tabEggs !== 'object') prog.tabEggs = {};
    if (!prog.dailyActivity || typeof prog.dailyActivity !== 'object') prog.dailyActivity = {};
    if (!prog.rounds || typeof prog.rounds !== 'object') prog.rounds = {};
    if (!prog.resumeByTab || typeof prog.resumeByTab !== 'object') prog.resumeByTab = {};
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
    rt.sessionBatchOffset = 0;
    rt.pendingConflictPack = null;
    rt.lastUndo = null;
    rt.expandedListExpIds = new Set();
    rt.lastRenderedTabId = '';
    rt.listPage = 0;
    stopMockTimer();
    rt.mock = null;

    const validTabs = (rt.idx.tabs || []).map(t => t.id).concat(['wrong']);
    rt.focusIdx = {};
    validTabs.forEach(tid => { rt.focusIdx[tid] = 0; });

    if (isColdStart && prog.resume && prog.resume.tab && validTabs.includes(prog.resume.tab)) {
      rt.tab = prog.resume.tab;
      const ids = getFilteredIds();
      if (rt.tab === 'wrong' && ids.length === 0) {
        rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
      } else {
        const targetQid = (prog.resumeByTab[rt.tab] && prog.resumeByTab[rt.tab].questionId) || prog.resume.questionId;
        if (targetQid) {
          const found = ids.indexOf(targetQid);
          if (found >= 0) { rt.focusIdx[rt.tab] = found; rt.listPage = Math.floor(found / rt.LIST_PAGE_SIZE); }
        }
      }
    } else {
      rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
      const ids = getFilteredIds();
      const targetQid = prog.resumeByTab[rt.tab] && prog.resumeByTab[rt.tab].questionId;
      if (targetQid) {
        const found = ids.indexOf(targetQid);
        if (found >= 0) { rt.focusIdx[rt.tab] = found; rt.listPage = Math.floor(found / rt.LIST_PAGE_SIZE); }
      }
    }

    rt.prefs.lastCourseId = courseId;
    await store.saveGlobalPrefs(rt.prefs);
    rt.coursesList = await store.listCourses();
    syncDocumentTitle();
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

  function getFilteredIdsFull() {
    if (!rt.idx) return [];
    if (rt.mock && !rt.mock.submitted) {
      return rt.mock.items.map(it => it.id);
    }
    if (rt.tab === 'wrong') {
      if (rt.retestRoundIds) {
        return rt.retestRoundIds.filter(id => rt.idx.qMap.has(id));
      }
      if (rt.consolidationRoundIds) {
        return rt.consolidationRoundIds.filter(id => rt.idx.qMap.has(id));
      }
      return engine.getWrongBookIds(rt.idx, rt.progress, rt.wrongFilter, rt.prefs.pinStubbornWrong);
    }
    const ordered = (rt.progress.qOrder && rt.progress.qOrder[rt.tab]) || rt.idx.byTab[rt.tab] || [];
    const recs = rt.progress.records || {};
    const exemptSet = getExemptTopicSet();
    return ordered.filter(id => {
      const q = rt.idx.qMap.get(id);
      if (!q) return false;
      if (rt.groupFilter !== 'all' && q.groupId !== rt.groupFilter) return false;
      if (rt.sourceFilter !== 'all' && q.source !== rt.sourceFilter) return false;
      if (rt.topicFilter !== 'all') {
        if (q.topicId !== rt.topicFilter) return false;
      } else if (exemptSet.has(q.topicId)) {
        return false;
      }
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

  function getFilteredIds() {
    const all = getFilteredIdsFull();
    if (!rt.mock && !rt.retestRoundIds && !rt.consolidationRoundIds && rt.tab !== 'wrong' && rt.sessionLimit === 20 && all.length > 0) {
      const maxOff = Math.max(0, Math.floor((all.length - 1) / 20) * 20);
      const off = Math.min(Math.max(0, rt.sessionBatchOffset || 0), maxOff);
      rt.sessionBatchOffset = off;
      return all.slice(off, off + 20);
    }
    return all;
  }

  function getDotMeta(id) {
    if (rt.mock) {
      const ans = rt.mock.answers[id];
      if (!rt.mock.submitted) return { state: ans !== undefined ? 'ok' : 'todo', cls: ans !== undefined ? 'ok' : '', roundTodo: false, lastErr: false };
      return ans && ans.ok ? { state: 'ok', cls: 'lv-ok2', roundTodo: false, lastErr: false } : { state: 'bad', cls: 'lv-bad2', roundTodo: false, lastErr: false };
    }
    const q = rt.idx && rt.idx.qMap.get(id);
    const r = (rt.progress && rt.progress.records || {})[id];
    if (!q || !r) return { state: 'todo', cls: '', roundTodo: false, lastErr: false };
    let mastery = (typeof r.mastery === 'number' && !isNaN(r.mastery)) ? Math.max(-3, Math.min(3, Math.trunc(r.mastery))) : 0;
    const isSubj = (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze');
    if (mastery === 0) {
      if (isSubj) {
        if (r.inWrongBook) mastery = -1;
        else if (r.status === 'mastered') mastery = 1;
      } else {
        if (r.status === 'correct') mastery = 1;
        else if (r.status === 'wrong') mastery = -1;
      }
    }
    const rInfo = getTabRoundInfo(rt.tab);
    const roundDone = isSubj
      ? (r.status === 'mastered' || r.status === 'wrong' || !!r.inWrongBook)
      : (r.status === 'correct' || r.status === 'wrong');
    const isRoundTodo = rt.tab !== 'wrong' && rInfo.round > 1 && mastery !== 0 && (!roundDone || (Number(r.answeredRound) || 1) < rInfo.round);
    let cls = '';
    let state = 'todo';
    if (mastery > 0) { cls = 'lv-ok' + Math.min(3, mastery); state = 'ok'; }
    else if (mastery < 0) { cls = 'lv-bad' + Math.min(3, -mastery); state = 'bad'; }
    if (isRoundTodo) { cls += ' round-todo'; state = 'todo'; }
    const lastErr = mastery < 0 && !!r.inWrongBook;
    return { state, cls: cls.trim(), roundTodo: isRoundTodo, lastErr, mastery };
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
    const rInfo = getTabRoundInfo(rt.tab);
    if (rt.tab !== 'wrong' && rInfo.round > 1 && (Number(r.answeredRound) || 1) < rInfo.round) return 'todo';
    if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
      if (r.inWrongBook) return 'bad';
      if (r.status === 'mastered') return 'ok';
      return 'todo';
    }
    if (r.status === 'correct') return 'ok';
    if (r.status === 'wrong') return 'bad';
    return 'todo';
  }

  function renderSheetLegend() {
    return `<div class="sheet-legend-bar" aria-label="掌握度色档图例">
      <span>待加强</span>
      <i class="sheet-legend-grad" aria-hidden="true"></i>
      <span>已掌握</span>
      <span class="sl-sep">·</span>
      <span title="右上角小三角表示仍在错题本"><i class="sl-tri" aria-hidden="true"></i>错题</span>
    </div>`;
  }

  function renderFlameBadge(rec, qid) {
    const ext = rt.extinguishingId && rt.extinguishingId === qid;
    const wc = (rec && Number(rec.wrongCount)) || 0;
    const inWb = !!(rec && rec.inWrongBook);
    if (!ext && (!inWb || wc < 1)) return '';
    const tier = wc >= 4 ? 4 : (wc >= 3 ? 3 : (wc >= 2 ? 2 : 1));
    const lbl = wc >= 4 ? `顽固错题 · 错 ${wc} 次` : `错 ${wc} 次`;
    return `<span class="wrong-flame-badge ${ext ? 'is-extinguishing' : ''}" data-tier="${tier}" title="${esc(lbl)}" aria-label="${esc(lbl)}"><svg class="wf-svg" viewBox="0 0 16 18" aria-hidden="true"><path class="wf-outer" fill="currentColor" d="M8.6 0.8C8.8 3.6 6.2 5.4 5.2 7.6C4.7 8.7 4.6 9.8 5.0 10.9C4.1 10.4 3.5 9.5 3.3 8.4C1.8 10.1 1.3 12.2 2.2 14.3C3.2 16.5 5.4 17.6 8.0 17.6C11.7 17.6 14.4 15.0 14.4 11.4C14.4 8.2 12.2 5.6 10.7 3.7C10.0 2.8 9.2 1.8 8.6 0.8Z"/><path class="wf-core" fill="rgba(255,238,196,0.88)" d="M8.1 8.5C8.2 9.9 6.8 10.9 6.4 12.1C5.8 13.7 6.8 15.4 8.4 15.4C10.1 15.4 11.2 14.0 11.1 12.3C11.0 10.9 9.5 9.7 8.1 8.5Z"/><circle class="wf-spark" cx="10.8" cy="3.6" r="1.1" fill="#F2C66D"/></svg><span>${wc}</span></span>`;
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
    const stats = rt.idx ? engine.computeOverallStats(rt.idx, rt.progress, getExemptTopicSet()) : { pct: 0, wrongBook: 0 };
    const meta = (rt.course && rt.course.courseMeta) || {};
    const title = meta.title || '未加载课程';
    const accentCls = 'accent-' + (meta.accent || 'navy');
    const dynamicTabs = ((rt.idx && rt.idx.tabs) || []).map(t => ({
      id: t.id, label: t.label, icon: tabIconFor(t)
    }));
    const tabs = dynamicTabs.concat([{ id: 'wrong', label: '错题本', icon: 'bookmarkX', badge: stats.wrongBook }]);
    const topEl = document.getElementById('topbar');
    const warnDot = (appMode === 'standalone' && (rt.prefs.unsyncedOps || 0) >= 8) ? '<span class="tb-warn-dot" title="有新刷题记录尚未导出备份"></span>' : '';
    const exDisp = formatExamDisplay(getCourseExamInfo(meta.courseId, rt.course));
    const examChipHtml = exDisp ? `<button class="exam-chip-pc ${exDisp.isSoon ? 'is-soon' : ''}" data-open="exam-modal" title="考试安排：${esc(exDisp.fullLabel)}（${esc(exDisp.countdownText)}，点击查看或修改）">${ic('calendar', 'ic-sm')}<span class="ec-time">${esc(exDisp.shortLabel)}</span>${exDisp.location ? `<span class="ec-sep">·</span><span class="ec-loc">${esc(exDisp.location)}</span>` : ''}</button>` : '';

    topEl.innerHTML = `<div class="topbar-inner">
      <div class="topbar-left">
        <button class="study-rail-btn" data-act="toggle-rail" title="展开导航栏" aria-label="展开导航栏">${ic('menu', 'ic-sm')}</button>
        ${appMode === 'multi' ? `
          <button class="course-pill" data-open="bookshelf-modal" title="Serenty 课程书架（当前：${esc(title)}）">
            <span class="cp-dot jelly-logo" data-jelly-logo="1">${brandLogoSvg()}</span>
            <span class="cp-title">${esc(title)}</span>
            <span class="cp-chev">${ic('chevDown', 'ic-sm')}</span>
          </button>` : `
          <div class="course-pill" style="cursor:default;">
            <span class="cp-dot jelly-logo" data-jelly-logo="1">${brandLogoSvg()}</span>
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
        <button class="next-class-pill" data-act="enter-space" data-val="schedule" hidden></button>
        ${examChipHtml}
        <button class="tb-btn tb-mob-wb-btn" data-open="workbench-drawer" aria-controls="workbench-drawer" aria-haspopup="dialog" aria-expanded="false" title="打开学习面板（统计、诊断、热力图）" aria-label="学习面板，当前答题卡">${ic('panelRight', 'ic-sm')}<span>面板</span></button>
        <button class="tb-btn tb-campus-btn" data-act="enter-space" data-val="campus" title="切换至${esc(getCampusSpaceTitle())}">${isHrbustMode() ? `<span class="campus-dot ${rt.campusTask ? 'is-busy' : (rt.campus.loggedIn ? 'is-online' : '')}"></span>` : ''}${ic('swap', 'ic-sm')}<span>${isHrbustMode() ? '教务' : '日程'}</span></button>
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
    syncUpdateBadges();
    refreshNextClassReminderUi();
  }

  function updateTopbarStatsInPlace() {
    if (!rt.idx || !rt.progress) return;
    const stats = engine.computeOverallStats(rt.idx, rt.progress, getExemptTopicSet());
    const fill = document.querySelector('#topbar .top-progress-fill');
    if (fill) fill.style.width = `${stats.pct}%`;
    const progWrap = document.querySelector('#topbar .top-progress');
    if (progWrap) progWrap.title = `总进度 ${stats.pct}%`;
    const badgeTxt = stats.wrongBook > 99 ? '99+' : String(stats.wrongBook);
    document.querySelectorAll('#topbar .top-tab[data-val="wrong"] .tab-cnt, #mobile-tabbar .m-tab[data-val="wrong"] .tab-cnt').forEach(b => {
      b.textContent = badgeTxt;
      b.classList.toggle('is-zero', stats.wrongBook === 0);
    });
  }

  // ===== Render Status Bar (Layer 2 Entry) =====
  function buildScopeLabel(ids) {
    if (rt.mock) return `模考 · ${rt.mock.preset.name} · ${ids.length} 题`;
    const parts = [];
    if (rt.tab === 'wrong') {
      parts.push(rt.retestRoundIds ? '本轮错题重测' : (rt.consolidationRoundIds ? '跨天巩固' : (rt.wrongFilter === 'all' ? '全部错题' : ({ choice: '选择错题', judge: '判断错题', bank: '抽背错题', due: '到期复习' }[rt.wrongFilter] || '错题'))));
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
    if (!rt.mock && rt.tab !== 'wrong' && rt.sessionLimit === 20) parts.push('20题微刷');
    const curPos = rt.prefs.viewMode === 'focus' && ids.length > 0 ? `第 ${(rt.focusIdx[rt.tab] || 0) + 1}/${ids.length} 题` : `共 ${ids.length} 题`;
    return `${parts.join(' · ')} · ${curPos}`;
  }

  function renderStudyToolbarLeftHtml(ids) {
    const streakBadge = (!rt.mock && rt.sessionStreak >= 2) ? `<span class="streak-pill" title="本轮连续答对">连对 ${rt.sessionStreak}</span>` : '';
    const rInfo = (!rt.mock && rt.tab !== 'wrong') ? getTabRoundInfo(rt.tab) : null;
    const roundPill = (rInfo && rInfo.round > 1) ? `<span class="round-pill" title="当前第 ${rInfo.round} 轮（${rInfo.orderMode === 'shuffle' ? '乱序' : '原序'}）">第 ${rInfo.round} 轮</span>` : '';
    return `${roundPill}<span class="st-scope" title="${esc(buildScopeLabel(ids))}">${esc(buildScopeLabel(ids))}</span>${streakBadge}`;
  }

  function renderStudyToolbarHtml(ids) {
    const filterActive = rt.groupFilter !== 'all' || rt.sourceFilter !== 'all' || rt.topicFilter !== 'all' || rt.onlyUnseen || rt.onlyStarred || rt.wrongFilter !== 'all';
    const isList = rt.prefs.viewMode === 'list';
    return `<div id="study-toolbar" role="toolbar" aria-label="刷题控制条">
      <div class="st-left" id="st-left-slot">${renderStudyToolbarLeftHtml(ids)}</div>
      <div class="st-right">
        ${!rt.mock ? `<div class="tier-seg tb-mode-seg" id="seg-tb-view-mode" role="group" aria-label="浏览模式">
          <button class="${!isList ? 'on' : ''}" data-act="set-view-mode-inline" data-val="focus">单题</button>
          <button class="${isList ? 'on' : ''}" data-act="set-view-mode-inline" data-val="list">列表</button>
        </div>` : ''}
        ${!rt.mock ? `<button class="pill-btn ${filterActive ? 'active' : ''}" data-open="filter-modal" id="st-filter-btn">${ic('sliders', 'ic-sm')}<span class="lbl-hide-sm">筛选</span></button>` : ''}
        <button class="pill-btn" data-act="toggle-zen" title="纯净沉浸模式 (Z)">${ic('maximize', 'ic-sm')}<span class="lbl-hide-sm">纯净</span></button>
        <button class="pill-btn" id="st-wb-toggle-btn" data-act="toggle-wb" title="显示或收起右侧工作台" style="${window.innerWidth >= 1024 ? '' : 'display:none;'}">${ic('panelRight', 'ic-sm')}</button>
      </div>
    </div>`;
  }

  function updateStudyToolbarInPlace(ids) {
    const tb = document.getElementById('study-toolbar');
    if (!tb) return;
    const left = document.getElementById('st-left-slot');
    if (left) left.innerHTML = renderStudyToolbarLeftHtml(ids);
    const modeSeg = document.getElementById('seg-tb-view-mode');
    if (modeSeg) {
      modeSeg.style.display = rt.mock ? 'none' : '';
      setSegActiveInPlace(modeSeg, rt.prefs.viewMode === 'list' ? 'list' : 'focus', true);
    }
    const filterBtn = document.getElementById('st-filter-btn');
    if (filterBtn) {
      filterBtn.style.display = rt.mock ? 'none' : '';
      const filterActive = rt.groupFilter !== 'all' || rt.sourceFilter !== 'all' || rt.topicFilter !== 'all' || rt.onlyUnseen || rt.onlyStarred || rt.wrongFilter !== 'all';
      filterBtn.classList.toggle('active', filterActive);
    }
    const wbBtn = document.getElementById('st-wb-toggle-btn');
    if (wbBtn) wbBtn.style.display = window.innerWidth >= 1024 ? '' : 'none';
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
      if (fb.conquered || fb.movedOut) {
        const daysHint = fb.nextConsolidationDays ? `，${fb.nextConsolidationDays} 天后轻巩固` : '';
        fbBanner = `<div class="exp-tip-banner is-moved">${ic('checkCircle', 'ic-sm')}<span>重测答对！火苗已熄灭，本题已收进「已攻克」${daysHint}</span></div>`;
      } else if (fb.consolidationGraduated) {
        fbBanner = `<div class="exp-tip-banner is-moved">${ic('checkCircle', 'ic-sm')}<span>已完成 1→3→7→15 天全阶梯巩固，本题已彻底毕业</span></div>`;
      } else if (fb.consolidationAdvanced) {
        fbBanner = `<div class="exp-tip-banner is-moved">${ic('checkCircle', 'ic-sm')}<span>巩固答对！下次轻巩固排期至 ${fb.nextConsolidationDays} 天后</span></div>`;
      } else if (rec && rec.inWrongBook) {
        fbBanner = `<div class="exp-tip-banner">${ic('target', 'ic-sm')}<span>本题仍在错题本中，需在错题本「本轮重测」答对才能熄灭火苗并攻克</span></div>`;
      }
    }

    const canUndo = !isMockMode && rt.lastUndo && rt.lastUndo.qid === q.id && rt.lastUndo.courseId === (rt.course && rt.course.courseMeta.courseId);
    const isListMode = rt.prefs.viewMode === 'list' && !isMockMode;
    const isFoldPref = rt.prefs.listExpFold !== false;
    const rawPlainLen = strip(q.expBrief || '').length + ((q.options || []).reduce((a, o) => a + (o.note ? strip(o.note).length : 0), 0));
    const shouldFold = isListMode && isFoldPref && mode === 'brief' && rawPlainLen > 120 && !(rt.expandedListExpIds && rt.expandedListExpIds.has(q.id));

    return `<div class="exp-box ${isOk ? 'good' : 'bad'}">
      <div class="exp-hd">
        <div class="exp-status">
          ${ic(isOk ? 'checkCircle' : 'xCircle', 'ic-sm')}
          <span>${isOk ? '回答正确' : '回答有误'}</span>
          <span class="exp-ans-pill">${ansLabelHtml}</span>
          ${!isMockMode ? `<button class="undo-ans-btn" data-act="ink-card" data-id="${esc(q.id)}">查看教材</button>` : ''}
          ${canUndo ? `<button class="undo-ans-btn" data-act="undo-last-answer" title="撤回刚误触的作答 (Ctrl+Z)">${ic('undo', 'ic-sm')}撤回</button>` : ''}
        </div>
        ${teachAvailable ? `
          <div class="tier-seg" role="group" aria-label="解析深度切换">
            <button class="${mode === 'brief' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="brief">简答</button>
            <button class="${mode === 'teach' ? 'on' : ''}" data-act="set-exp-mode" data-id="${esc(q.id)}" data-val="teach">教学</button>
          </div>` : ''}
      </div>
      <div class="exp-body ${shouldFold ? 'is-folded' : ''}">${bodyHtml || '<span style="color:var(--ink3);">本题暂无文字解析。</span>'}${fbBanner}</div>
      ${shouldFold ? `<div style="padding:0 14px 8px;display:flex;justify-content:center;"><button class="pill-btn" style="height:26px;font-size:11.5px;" data-act="expand-list-exp" data-id="${esc(q.id)}">展开全文 ▾</button></div>` : ''}
      ${!isMockMode ? `<div class="exp-ft ${isListMode ? 'is-compact' : ''}">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:${isListMode ? 'nowrap' : 'wrap'};">
          <button class="btn-soft" style="height:${isListMode ? '28' : '30'}px;font-size:${isListMode ? '11.5' : '12'}px;" data-act="redo-q" data-id="${esc(q.id)}">${ic('rotate', 'ic-sm')}<span>${isListMode ? '重做' : (q.kind === 'judge' ? '重做此题' : '重做（换选项）')}</span></button>
          ${renderAskCopyControl(q, isListMode ? 'compact' : 'normal')}
        </div>
        <button class="btn-soft" style="height:${isListMode ? '28' : '30'}px;font-size:${isListMode ? '11.5' : '12'}px;" data-act="edit-note" data-id="${esc(q.id)}">${ic('note', 'ic-sm')}<span>${(rec && rec.note) ? (isListMode ? '便签' : '编辑便签') : (isListMode ? '便签' : '添加便签')}</span></button>
      </div>` : ''}
    </div>`;
  }

  // ===== Render Card by Question Kind =====
  async function showCourseLibrary(cid,fileId){
      clearAutoNext();
      setNavDrawerOpen(false);closeAllModals();
      try{
        await UQ.openLibrary({store,questions:inkQuestions,jump:inkJump,
          backupLearning:async()=>{await flushSaveProgNow();await store.retryWrites();return UQ.updater.buildFullBackupPayload(store,rt)},
          restoreLearning:importBackupOrProgressObj,fileId,courses:getVisibleCourses(),cid:cid||rt.course?.courseMeta.courseId,
          refresh:renderRail,toast:showToast,study:async cid=>{
            if(rt.course?.courseMeta.courseId!==cid&&!await activateCourse(cid,false))return;
            enterSpace('study');
          }});
      }catch(e){showToast(e.message)}
  }
  function inkQuestion(cid,q,progress){
    return {cid,id:q.id,num:q.num,stem:strip(q.stem||'').trim().slice(0,300),wrong:!!progress?.records?.[q.id]?.inWrongBook};
  }
  async function inkQuestions(cid){
    if(!getVisibleCourses().some(c=>c.courseId===cid))return [];
    const current=rt.course?.courseMeta.courseId===cid;
    const pack=current?rt.course:hydratePack(await store.loadCourse(cid));
    const prog=current?rt.progress:await store.loadProgress(cid);
    return (pack?.questions||[]).map(q=>inkQuestion(cid,q,prog)).sort((a,b)=>Number(b.wrong)-Number(a.wrong));
  }
  async function inkJump(ref){
    if(rt.mock)return showToast('请先结束模拟考试');
    const cid=ref.cid;
    if(!getVisibleCourses().some(c=>c.courseId===cid))return showToast('找不到关联课程');
    if(rt.course?.courseMeta.courseId!==cid&&!await activateCourse(cid,false))return;
    const q=rt.idx.qMap.get(ref.id);
    if(!q||inkQuestion(cid,q).stem!==ref.stem)return showToast('题目已变更，请重新关联');
    clearAutoNext();
    const current=getFilteredIds().indexOf(ref.id);
    if(current<0){
      rt.tab=rt.idx.kindToTab.get(q.kind)||rt.idx.tabs[0].id;
      rt.groupFilter=rt.sourceFilter=rt.topicFilter='all';rt.onlyStarred=rt.onlyUnseen=false;
      if(getExemptTopicSet().has(q.topicId))rt.topicFilter=q.topicId;
      const full=getFilteredIdsFull().indexOf(q.id);
      if(full<0)return showToast('题目不在当前范围内');
      if(rt.sessionLimit===20)rt.sessionBatchOffset=Math.floor(full/20)*20;
    }
    const i=getFilteredIds().indexOf(q.id);
    if(i<0)return showToast('请切换到该题所在批次');
    rt.focusIdx[rt.tab]=rt.activeListIdx[rt.tab]=i;rt.listPage=Math.floor(i/rt.LIST_PAGE_SIZE);
    enterSpace('study');
    requestAnimationFrame(()=>[...document.querySelectorAll('.q-card')].find(el=>el.dataset.id===q.id)?.scrollIntoView({block:'center'}));
  }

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
        ${q._patched ? `<span class="badge b-patched">已微调</span>` : ''}
        ${q._isVariant ? `<span class="badge b-variant">AI变式</span>` : ''}
        ${renderFlameBadge(rec, q.id)}
      </div>
      ${!rt.mock ? `<div class="q-quick-acts">
        <button class="q-ic-btn" data-act="ink-card" data-id="${esc(q.id)}" title="关联教材与批注">教材</button>
        ${q._isVariant ? `<button class="q-ic-btn" data-act="remove-variant" data-id="${esc(q.id)}" title="移除此 AI 变式题" aria-label="移除变式">${ic('trash', 'ic-sm')}</button>` : ''}
        <button class="q-ic-btn" data-act="edit-question" data-id="${esc(q.id)}" title="微调勘误（不改原包）" aria-label="编辑题目">${ic('edit', 'ic-sm')}</button>
        <button class="q-ic-btn ${isStar ? 'on-star' : ''}" data-act="toggle-star" data-id="${esc(q.id)}" title="标星收藏 (S)" aria-pressed="${isStar}">${ic('star', 'ic-sm')}<span>${isStar ? '已星标' : '星标'}</span></button>
        <button class="q-ic-btn ${inWb ? 'on-wrong' : ''}" data-act="toggle-wrong" data-id="${esc(q.id)}" title="加入或移出错题本 (W)" aria-pressed="${inWb}">${ic('bookmarkX', 'ic-sm')}<span>${inWb ? '错题' : '标错'}</span></button>
      </div>` : ''}
    </div>`;
  }

  function renderChoiceCard(q, idxNum) {
    const isMock = !!rt.mock;
    const rec = isMock ? null : (rt.progress.records || {})[q.id];
    const mockRec = isMock ? rt.mock.answers[q.id] : null;
    const answered = isMock ? (rt.mock.submitted && mockRec !== undefined) : (rec && isAnsweredInCurrentRound(q, rec, rt.tab));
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
      <div class="q-stem">${formatStemHtml(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干附图')}
      ${optsHtml}
      ${submitRow}
      ${expHtml}
      ${!isMock ? renderNoteArea(q, rec) : ''}
      ${!isMock ? renderAiTutorPanelHtml(q) : ''}
    </article>`;
  }

  function renderJudgeCard(q, idxNum) {
    const isMock = !!rt.mock;
    const rec = isMock ? null : (rt.progress.records || {})[q.id];
    const mockRec = isMock ? rt.mock.answers[q.id] : null;
    const answered = isMock ? (rt.mock.submitted && mockRec !== undefined) : (rec && isAnsweredInCurrentRound(q, rec, rt.tab));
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
      <div class="q-stem">${formatStemHtml(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干附图')}
      <div class="judge-row">
        <button class="${tCls}" data-act="pick-judge" data-id="${esc(q.id)}" data-val="true"${answered ? ' aria-disabled="true"' : ''}>${ic('checkCircle', 'ic-sm')}正确（√）</button>
        <button class="${fCls}" data-act="pick-judge" data-id="${esc(q.id)}" data-val="false"${answered ? ' aria-disabled="true"' : ''}>${ic('xCircle', 'ic-sm')}错误（×）</button>
      </div>
      ${expHtml}
      ${!isMock ? renderNoteArea(q, rec) : ''}
      ${!isMock ? renderAiTutorPanelHtml(q) : ''}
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

  function buildRubricItems(q) {
    if (!q) return [];
    if (Array.isArray(q.rubric) && q.rubric.length > 0) {
      return q.rubric.map((r, i) => ({
        idx: i,
        label: strip(r.label || r.text || `采分点 ${i + 1}`).slice(0, 64),
        points: Math.max(1, Number(r.points) || 1)
      }));
    }
    if (q.kind === 'calc' && Array.isArray(q.steps) && q.steps.length > 0) {
      const perPts = Math.max(1, Math.round(10 / q.steps.length));
      return q.steps.map((s, i) => ({
        idx: i,
        label: strip(s.title || s.content || `步骤 ${i + 1}`).slice(0, 56),
        points: perPts
      }));
    }
    if (q.kind === 'flashcard' && /\{\{[\s\S]*?\}\}/.test(q.answerHtml || '')) {
      const out = [];
      let idx = 0;
      String(q.answerHtml || '').replace(/\{\{([\s\S]*?)\}\}/g, (_, inner) => {
        const clean = strip(inner).trim();
        if (clean && idx < 8) out.push({ idx, label: clean.slice(0, 40), points: 2 });
        idx++;
        return '';
      });
      return out;
    }
    return [];
  }

  function computeRubricScore(q) {
    const items = buildRubricItems(q);
    if (items.length === 0) return null;
    const checked = rt.rubricChecks[q.id] instanceof Set ? rt.rubricChecks[q.id] : new Set();
    let got = 0, total = 0;
    items.forEach(it => {
      total += it.points;
      if (checked.has(it.idx)) got += it.points;
    });
    const pct = total > 0 ? Math.round((got / total) * 100) : 0;
    return { items, checked, got, total, pct, hasChecked: checked.size > 0 };
  }

  function renderRubricChecklistHtml(q) {
    const sc = computeRubricScore(q);
    if (!sc) return '';
    return `<div class="rubric-box" data-rubric-for="${esc(q.id)}">
      <div class="rubric-hd">
        <span>踩分点自评（勾选写出的要点）</span>
        <span class="rubric-score ${sc.hasChecked && sc.pct < 80 ? 'is-low' : ''}">自评：${sc.got} / ${sc.total} 分（${sc.pct}%）</span>
      </div>
      ${sc.items.map(it => `<label class="rubric-item">
        <input type="checkbox" data-act="toggle-rubric" data-id="${esc(q.id)}" data-ridx="${it.idx}" ${sc.checked.has(it.idx) ? 'checked' : ''} />
        <span>${esc(it.label)}</span>
        <span class="rubric-pts">+${it.points}分</span>
      </label>`).join('')}
    </div>`;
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
        ${(isRev || (useCloze && (rt.openClozes[q.id] && rt.openClozes[q.id].size >= clozeObj.count))) ? renderRubricChecklistHtml(q) : ''}
      </div>`;
    }

    const rSc = computeRubricScore(q);
    const sugOk = rSc && rSc.hasChecked && rSc.pct >= 80;
    const sugBad = rSc && rSc.hasChecked && rSc.pct < 80;
    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (isWrg ? ' is-wrong' : (isMas ? ' is-done' : ''));
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="flashcard">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${formatStemHtml(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题干原图')}
      ${hasMedia && rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考矢量图（常显）') : ''}
      ${ansArea}
      <div class="submit-row">
        <button class="btn-ok-outline ${isMas ? 'active' : ''}${sugOk ? ' is-suggested' : ''}" data-act="mark-master" data-id="${esc(q.id)}">${ic('check', 'ic-sm')}<span>${isMas ? '已掌握' : (sugOk ? '建议掌握' : '标记掌握')}</span></button>
        <button class="btn-bad-outline ${isWrg ? 'active' : ''}${sugBad ? ' is-suggested' : ''}" data-act="mark-wrong-bank" data-id="${esc(q.id)}">${ic('bookmarkX', 'ic-sm')}<span>${isWrg ? '在错题本' : (sugBad ? '建议标错' : '加入错题')}</span></button>
        ${renderAskCopyControl(q, 'tall')}
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
      ${renderAiTutorPanelHtml(q)}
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
        ${renderAskCopyControl(q, 'tall')}
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
      ${renderAiTutorPanelHtml(q)}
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

    const rSc = computeRubricScore(q);
    const sugOk = rSc && rSc.hasChecked && rSc.pct >= 80;
    const sugBad = rSc && rSc.hasChecked && rSc.pct < 80;
    const enterCls = (rt.cardAnimId === q.id) ? ' card-enter' : '';
    const cardCls = 'q-card' + enterCls + (isWrg ? ' is-wrong' : (isMas ? ' is-done' : ''));
    return `<article class="${cardCls}" data-id="${esc(q.id)}" data-kind="calc">
      ${renderCardHeader(q, rec, idxNum)}
      <div class="q-stem">${formatStemHtml(q.stem)}</div>
      ${renderMedia(q.stemMedia, '题目原图（常显）')}
      ${hasAnsMedia && rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考图示（常显）') : ''}
      ${shown === 0 ? `<button class="flash-mask" data-act="calc-next-step" data-id="${esc(q.id)}" style="width:100%;">
        ${ic('eye')}<span>${steps.length > 1 ? `分步展开提示（共 ${steps.length} 步）` : '点击展开参考答案'}</span>
      </button>` : `${stepsHtml}${allShown && hasAnsMedia && !rt.prefs.imgAlwaysShow ? renderMedia(q.answerMedia, '参考图示') : ''}${allShown ? renderRubricChecklistHtml(q) : ''}${teachBlock}`}
      <div class="submit-row" style="margin-top:8px;">
        ${!allShown ? `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-next-step" data-id="${esc(q.id)}">看下一步（${shown}/${steps.length}）</button>` : ''}
        ${!allShown ? `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-show-all" data-id="${esc(q.id)}">展开全部</button>` : `<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="calc-hide-all" data-id="${esc(q.id)}">${ic('eyeOff', 'ic-sm')}<span>收起解答</span></button>`}
      </div>
      <div class="submit-row">
        <button class="btn-ok-outline ${isMas ? 'active' : ''}${sugOk ? ' is-suggested' : ''}" data-act="mark-master" data-id="${esc(q.id)}">${ic('check', 'ic-sm')}<span>${isMas ? '已掌握' : (sugOk ? '建议掌握' : '标记掌握')}</span></button>
        <button class="btn-bad-outline ${isWrg ? 'active' : ''}${sugBad ? ' is-suggested' : ''}" data-act="mark-wrong-bank" data-id="${esc(q.id)}">${ic('bookmarkX', 'ic-sm')}<span>${isWrg ? '在错题本' : (sugBad ? '建议标错' : '加入错题')}</span></button>
        ${renderAskCopyControl(q, 'tall')}
        <button class="btn-soft" style="height:40px;" data-act="edit-note" data-id="${esc(q.id)}" title="添加便签 (N)">${ic('note', 'ic-sm')}</button>
      </div>
      ${renderNoteArea(q, rec)}
      ${renderAiTutorPanelHtml(q)}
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

  // ===== Render Main Column (Persistent #study-toolbar preserves sliding thumbs) =====
  function buildStudyCardsHtml(ids) {
    let html = '';
    if (rt.mock) {
      html += renderMockBanner();
    } else if (rt.tab !== 'wrong' && rt.topicFilter !== 'all' && getExemptTopicSet().has(rt.topicFilter)) {
      const tObj = rt.idx.topicMap.get(rt.topicFilter);
      html += `<div class="exempt-banner">
        <span>当前专题「${esc((tObj && (tObj.shortName || tObj.name)) || rt.topicFilter)}」已设为非考纲免刷，默认不计入总进度。</span>
        <button class="pill-btn" style="height:26px;font-size:11.5px;" data-act="toggle-exempt-topic" data-val="${esc(rt.topicFilter)}">恢复该专题</button>
      </div>`;
    } else if (rt.tab === 'wrong') {
      if (ids.length > 0) {
        if (rt.retestRoundIds) {
          html += `<div class="context-bar is-retest">
            <span>本轮错题重测（已完成 ${rt.retestDoneIds.size}/${ids.length} 题 · 答对熄灭火苗并移入「已攻克」）</span>
            <button class="pill-btn" data-act="exit-retest">结束本轮</button>
          </div>`;
        } else if (rt.consolidationRoundIds) {
          html += `<div class="context-bar is-retest">
            <span>跨天防复忘巩固（已完成 ${rt.consolidationDoneIds.size}/${ids.length} 题 · 答对进阶 1→3→7→15 天）</span>
            <button class="pill-btn" data-act="exit-consolidation">结束巩固</button>
          </div>`;
        } else {
          const consIds = dueFor(rt.idx,rt.progress,rt.course?.courseMeta.courseId);
          html += `<div class="context-bar">
            <span>待攻克错题 ${ids.length} 题 · 在「本轮重测」答对即可熄灭火苗${consIds.length > 0 ? ` · 到期巩固 ${consIds.length} 题` : ''}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${consIds.length > 0 ? `<button class="pill-btn" data-act="start-consolidation">${ic('clock', 'ic-sm')}<span>巩固 ${consIds.length} 题</span></button>` : ''}
              <button class="pill-btn is-teal" data-act="start-retest">${ic('rotate', 'ic-sm')}<span>开启本轮重测</span></button>
              <button class="pill-btn is-danger" data-act="clear-wrong">清空</button>
            </div>
          </div>`;
        }
      } else if (rt.consolidationRoundIds) {
        html += `<div class="context-bar is-retest"><span>本次巩固已完成</span><button class="pill-btn" data-act="exit-consolidation">返回</button></div>`;
      } else {
        const consIds = dueFor(rt.idx,rt.progress,rt.course?.courseMeta.courseId);
        if (consIds.length > 0) {
          html += `<div class="context-bar"><span>今日有 ${consIds.length} 道已攻克错题到期轻巩固</span><button class="pill-btn is-teal" data-act="start-consolidation">${ic('clock', 'ic-sm')}<span>开始巩固</span></button></div>`;
        }
      }
    }

    if (ids.length === 0) {
      html += `<div class="empty-state">
        ${ic(rt.tab === 'wrong' ? 'checkCircle' : 'search', 'ic-lg')}
        <b>${rt.tab === 'wrong' ? '待攻克错题已清零！' : '当前筛选下没有题目'}</b>
        <div style="font-size:13px;margin-bottom:14px;">${rt.tab === 'wrong' ? '目前没有活跃错题，可展开下方「已攻克」回顾，或去题库巩固。' : '试着放宽筛选条件，或取消「仅看未做 / 仅看星标」。'}</div>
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
      html += `<div class="kbd-hint">快捷键：<kbd class="kbd">←</kbd><kbd class="kbd">→</kbd> 切题 · <kbd class="kbd">1</kbd>-<kbd class="kbd">4</kbd> 选择 · <kbd class="kbd">Space</kbd>/<kbd class="kbd">Enter</kbd> 揭晓或下一题 · <kbd class="kbd">Ctrl+Z</kbd> 撤回 · <kbd class="kbd">E</kbd> 教学 · <kbd class="kbd">/</kbd> 搜索</div>`;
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

    // Scheme B: Conquered wrongbook fold section at bottom (never permanently deleted)
    if (!rt.mock && rt.tab === 'wrong' && !rt.retestRoundIds && !rt.consolidationRoundIds) {
      const conqIds = engine.getConqueredWrongIds(rt.idx, rt.progress, rt.wrongFilter);
      if (conqIds.length > 0) {
        html += `<details class="conquered-fold" id="conquered-fold" ${rt.conqueredFoldOpen ? 'open' : ''}>
          <summary><span>已攻克 ${conqIds.length} 题（重测答对熄灭火苗）</span>${ic('chevDown', 'ic-sm')}</summary>
          <div style="padding:0 14px 12px;display:flex;flex-direction:column;gap:8px;">
            ${conqIds.slice(0, 60).map(qid => {
              const q = rt.idx.qMap.get(qid);
              if (!q) return '';
              return `<div class="campus-exam-row" style="padding:8px 10px;">
                <div style="min-width:0;">
                  <div style="font-size:12.5px;font-weight:650;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(q.num || q.id)} · ${esc(strip(q.stem).slice(0, 48))}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button class="btn-soft" style="height:26px;font-size:11.5px;padding:0 8px;" data-act="restore-conquered" data-id="${esc(qid)}">恢复待攻克</button>
                  <button class="btn-soft" style="height:26px;font-size:11.5px;padding:0 8px;color:var(--red);border-color:var(--red-line);" data-act="purge-conquered" data-id="${esc(qid)}">移除</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </details>`;
      }
    }

    // Unified round completion card (supports loop quiz next round without erasing mastery/eggs)
    if (!rt.mock && rt.tab !== 'wrong' && ids.length > 0) {
      const rInfo = getTabRoundInfo(rt.tab);
      const tabAllIds = (rt.idx.byTab && rt.idx.byTab[rt.tab]) || [];
      const curTabAllDone = tabAllIds.length > 0 && tabAllIds.every(qid => {
        const q = rt.idx.qMap.get(qid);
        const r = (rt.progress.records || {})[qid];
        return isAnsweredInCurrentRound(q, r, rt.tab);
      });
      if (curTabAllDone && rt.groupFilter === 'all' && rt.sourceFilter === 'all' && rt.topicFilter === 'all' && !rt.onlyUnseen && !rt.onlyStarred) {
        const okCnt = tabAllIds.filter(qid => {
          const r = (rt.progress.records || {})[qid];
          return r && (r.status === 'correct' || (r.status === 'mastered' && !r.inWrongBook));
        }).length;
        const pct = Math.round((okCnt / tabAllIds.length) * 100);
        const loopHint = rt.prefs.loopQuiz ? '已开启循环刷题 · 可直接开始下一轮巩固' : '历史掌握度、答题卡色档与彩蛋完整保留';
        html += `<div class="round-done-card">
          <div><b>本轮刷题完成（第 ${rInfo.round} 轮 · ${pct}%）</b><div style="font-size:12px;color:var(--ink2);margin-top:3px;">${loopHint}</div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:10px;">
            <button class="btn-primary" style="height:34px;font-size:12.5px;" data-act="start-next-round" data-val="orig">原序再来一轮</button>
            <button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="start-next-round" data-val="shuffle">${ic('shuffle', 'ic-sm')}乱序再来一轮</button>
          </div>
        </div>`;
      }
    }

    if (!rt.mock && !rt.retestRoundIds && rt.tab !== 'wrong' && rt.sessionLimit === 20 && ids.length > 0) {
      const fullIds = getFilteredIdsFull();
      const batchDone = ids.filter(qid => getItemDotStatus(qid) !== 'todo').length;
      if (batchDone === ids.length) {
        const batchOk = ids.filter(qid => getItemDotStatus(qid) === 'ok').length;
        const bAcc = Math.round((batchOk / ids.length) * 100);
        const hasNext = (rt.sessionBatchOffset + ids.length) < fullIds.length;
        html += `<div class="session-done-card">
          <div><b>本组 20 题微刷完成</b> · 掌握/正确 <strong>${batchOk}/${ids.length}（${bAcc}%）</strong></div>
          <div style="display:flex;gap:6px;">
            ${hasNext ? `<button class="btn-primary" style="height:32px;font-size:12.5px;" data-act="next-session-batch">下一组 20 题</button>` : ''}
            <button class="btn-soft" style="height:32px;font-size:12.5px;" data-act="set-session-limit" data-val="0">恢复全部题量</button>
          </div>
        </div>`;
      }
    }

    html += `<div class="footer-note">Serenty · ${appMode === 'standalone' ? '单科离线便携版 · ' : '多科离线刷题引擎 · '}${esc(rt.course.courseMeta.title)}（${rt.idx.total} 题）· 进度自动保存</div>`;
    return html;
  }

  function renderMain(ids) {
    const el = document.getElementById('main-col');
    const meta = (rt.course && rt.course.courseMeta) || {};
    const exDisp = formatExamDisplay(getCourseExamInfo(meta.courseId, rt.course));
    const campusDotCls = rt.campusTask ? 'is-busy' : (rt.campus.loggedIn ? 'is-online' : '');
    const topStripHtml = `<button class="exam-strip-main ${exDisp && exDisp.isSoon ? 'is-soon' : ''}" data-open="exam-modal" aria-label="查看或编辑考试日程">
        <span class="es-left">${ic('calendar', 'ic-sm')}<span>${exDisp ? esc(exDisp.countdownText) : '考试日程'}</span></span>
        <span class="es-right">${exDisp ? esc(exDisp.fullLabel) : '点击设置或从教务同步'}</span>
      </button>
      <button class="campus-strip-btn" data-act="enter-space" data-val="campus" aria-label="切换至${esc(getCampusSpaceTitle())}">${isHrbustMode() ? `<span class="campus-dot ${campusDotCls}"></span>` : ''}${ic('swap', 'ic-sm')}<span>${isHrbustMode() ? '教务' : '日程'}</span></button>`;

    const existingToolbar = document.getElementById('study-toolbar');
    const existingCardsRoot = document.getElementById('study-cards-root');
    const existingStrip = document.getElementById('study-top-strip');
    if (existingToolbar && existingCardsRoot && existingStrip) {
      // Preserve #study-toolbar DOM so sliding thumb transitions smoothly!
      existingStrip.innerHTML = topStripHtml;
      updateStudyToolbarInPlace(ids);
      existingCardsRoot.innerHTML = buildStudyCardsHtml(ids);
      return;
    }
    el.innerHTML = `<div class="exam-strip-mob" id="study-top-strip">${topStripHtml}</div>`
      + renderStudyToolbarHtml(ids)
      + `<div id="study-cards-root">${buildStudyCardsHtml(ids)}</div>`;
  }

  function renderStudyCardsOnly(ids) {
    const cardsRoot = document.getElementById('study-cards-root');
    if (!cardsRoot) { renderMain(ids); return; }
    updateStudyToolbarInPlace(ids);
    cardsRoot.innerHTML = buildStudyCardsHtml(ids);
    requestAnimationFrame(() => syncAllSegThumbs(cardsRoot, false));
  }

  // ===== Render PC Right Workbench & Mobile Left Drawer =====
  function getCurrentSheetIdx() {
    if (rt.prefs.viewMode === 'focus') return rt.focusIdx[rt.tab] || 0;
    const v = rt.activeListIdx && rt.activeListIdx[rt.tab];
    return typeof v === 'number' ? v : -1;
  }

  function syncSheetCurHighlight(idx) {
    ['#pc-workbench', '#workbench-drawer-body', '#sheet-body'].forEach(sel => {
      const box = document.querySelector(sel);
      if (!box) return;
      box.querySelectorAll('.s-dot.cur').forEach(b => b.classList.remove('cur'));
      if (idx >= 0) {
        const hit = box.querySelector(`.s-dot[data-val="${idx}"]`);
        if (hit) hit.classList.add('cur');
      }
    });
  }

  function buildWorkbenchInnerHtml(ids, inDrawer) {
    const stats = engine.computeOverallStats(rt.idx, rt.progress, getExemptTopicSet());
    const diag = engine.computeTopicDiagnostics(rt.idx, rt.progress);
    const curIdx = getCurrentSheetIdx();
    const sheetSlice = ids.slice(0, 120);

    const sheetDots = sheetSlice.map((id, i) => {
      const dm = getDotMeta(id);
      return `<button class="s-dot ${dm.cls} ${dm.lastErr ? 'last-err' : ''} ${i === curIdx ? 'cur' : ''}" data-act="jump-idx" data-val="${i}">${i + 1}</button>`;
    }).join('');

    const weakTopic = diag.weakest[0];
    const drawerPinFooter = '';

    return `
      <div class="wb-card">
        <div class="wb-mini-stats">
          <div class="wb-mini-cell"><div class="wb-mini-val" data-wb-stat="progress">${stats.done}/${stats.total}</div><div class="wb-mini-lbl">总进度</div></div>
          <div class="wb-mini-cell"><div class="wb-mini-val" data-wb-stat="acc">${stats.objAcc === null ? '--' : stats.objAcc + '%'}</div><div class="wb-mini-lbl">正确率</div></div>
          <div class="wb-mini-cell"><div class="wb-mini-val" data-wb-stat="wrong" style="color:${stats.wrongBook > 0 ? 'var(--red)' : 'var(--green)'};">${stats.wrongBook}</div><div class="wb-mini-lbl">待清错题</div></div>
        </div>
      </div>
      <div class="wb-card">
        <div class="wb-hd"><span>${ic('grid', 'ic-sm')} 当前答题卡</span><button class="pill-btn" style="height:24px;font-size:11.5px;padding:0 8px;" data-act="jump-next-todo">下一未做</button></div>
        <div class="wb-sheet-grid">${sheetDots || '<span style="grid-column:1/-1;color:var(--ink3);font-size:12px;">暂无题目</span>'}</div>
        ${ids.length > sheetSlice.length ? `<div style="margin-top:6px;text-align:center;"><button class="pill-btn" style="height:24px;font-size:11px;padding:0 10px;" data-open="sheet-modal">展开全部 ${ids.length} 题</button></div>` : ''}
        ${renderSheetLegend()}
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
      </div>` : ''}
      ${renderHeatmapCard()}
      ${drawerPinFooter}`;
  }

  let wbScrollCtxKey = '';
  function renderWorkbench(ids) {
    const el = document.getElementById('pc-workbench');
    const layoutEl = document.getElementById('layout');
    layoutEl.classList.toggle('wb-collapsed', !rt.prefs.sidebarOpen);
    if (!rt.idx) { el.innerHTML = ''; wbScrollCtxKey = ''; return; }
    const nextKey = `${rt.course ? rt.course.courseMeta.courseId : ''}::${rt.tab}`;
    const keepScroll = (nextKey === wbScrollCtxKey) ? el.scrollTop : 0;
    wbScrollCtxKey = nextKey;
    el.innerHTML = buildWorkbenchInnerHtml(ids, false);
    if (keepScroll > 0) el.scrollTop = keepScroll;
  }

  function renderWorkbenchDrawer() {
    const body = document.getElementById('workbench-drawer-body');
    if (!body) return;
    if (!rt.idx) { body.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:24px;">当前未加载课程</div>'; return; }
    body.innerHTML = buildWorkbenchInnerHtml(rt.lastRenderedIds || getFilteredIds(), true);
  }

  function updateWorkbenchInPlace(qid, ids) {
    if (!rt.idx || !rt.progress) return;
    const stats = engine.computeOverallStats(rt.idx, rt.progress, getExemptTopicSet());
    const list = ids || rt.lastRenderedIds || [];
    const idx = list.indexOf(qid);
    const curIdx = getCurrentSheetIdx();
    const targets = [];
    const wb = document.getElementById('pc-workbench');
    if (wb) targets.push(wb);
    const drawer = document.getElementById('workbench-drawer');
    const drawerBody = document.getElementById('workbench-drawer-body');
    if (drawer && drawer.classList.contains('open') && drawerBody) targets.push(drawerBody);
    targets.forEach(host => {
      const pEl = host.querySelector('[data-wb-stat="progress"]');
      const aEl = host.querySelector('[data-wb-stat="acc"]');
      const wEl = host.querySelector('[data-wb-stat="wrong"]');
      if (pEl) pEl.textContent = `${stats.done}/${stats.total}`;
      if (aEl) aEl.textContent = stats.objAcc === null ? '--' : stats.objAcc + '%';
      if (wEl) {
        wEl.textContent = String(stats.wrongBook);
        wEl.style.color = stats.wrongBook > 0 ? 'var(--red)' : 'var(--green)';
      }
      if (idx >= 0 && idx < 120) {
        const dot = host.querySelector(`.wb-sheet-grid .s-dot[data-val="${idx}"]`);
        if (dot) {
          const dm = getDotMeta(qid);
          dot.className = `s-dot ${dm.cls} ${dm.lastErr ? 'last-err' : ''} ${idx === curIdx ? 'cur' : ''}`.trim();
        }
      }
    });
  }

  function renderHeatmapCard() {
    const totals = (rt.prefs && rt.prefs.dailyTotals) || {};
    const cells = [];
    const now = new Date();
    const todayStr = todayKey(now);
    const todayCnt = Number(totals[todayStr]) || 0;
    for (let i = 27; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = todayKey(d);
      const cnt = Number(totals[key]) || 0;
      const lv = cnt >= 40 ? 'hm-lv4' : (cnt >= 20 ? 'hm-lv3' : (cnt >= 8 ? 'hm-lv2' : (cnt >= 1 ? 'hm-lv1' : '')));
      cells.push(`<div class="hm-cell ${lv} ${i === 0 ? 'is-today' : ''}" title="${key}：刷 ${cnt} 题"></div>`);
    }
    return `<div class="wb-card" id="wb-heatmap-card">
      <div class="wb-hd"><span>${ic('calendar', 'ic-sm')} 近 28 天刷题足迹</span><span class="num" style="font-size:11.5px;color:var(--ink3);font-weight:600;">今日 ${todayCnt} 题</span></div>
      <div class="hm-grid">${cells.join('')}</div>
      <div class="hm-foot">
        <span>4 周前</span>
        <span class="hm-legend">少 <i class="hm-cell"></i><i class="hm-cell hm-lv1"></i><i class="hm-cell hm-lv2"></i><i class="hm-cell hm-lv3"></i><i class="hm-cell hm-lv4"></i> 多</span>
      </div>
    </div>`;
  }

  function renderEmptyCourseState() {
    const hasPurged = Array.isArray(rt.prefs.deletedBuiltinIds) && rt.prefs.deletedBuiltinIds.length > 0 && rt.purgedBuiltinMetas.length > 0;
    const mainEl = document.getElementById('main-col');
    const topEl = document.getElementById('topbar');
    const mEl = document.getElementById('mobile-tabbar');
    const wbEl = document.getElementById('pc-workbench');
    const layoutEl = document.getElementById('layout');
    if (layoutEl) layoutEl.classList.add('is-empty-shelf');
    if (wbEl) wbEl.innerHTML = '';
    if (mEl) mEl.innerHTML = '';
    if (topEl) {
      topEl.innerHTML = `<div class="topbar-inner">
        <div class="topbar-left">
          <button class="tb-back-portal" data-act="enter-space" data-val="portal" title="返回 Serenty 星仪门户">${ic('arrowLeft', 'ic-sm')}<span>门户</span></button>
          <button class="course-pill" data-open="bookshelf-modal" title="Serenty 课程书架">
            <span class="cp-dot jelly-logo" data-jelly-logo="1">${brandLogoSvg()}</span>
            <span class="cp-title">Serenty 书架</span>
            <span class="cp-chev">${ic('chevDown', 'ic-sm')}</span>
          </button>
        </div>
        <div class="topbar-right">
          <button class="tb-btn tb-campus-btn" data-act="enter-space" data-val="campus">${ic('swap', 'ic-sm')}<span>${isHrbustMode() ? '教务' : '日程'}</span></button>
          <button class="tb-btn" data-open="settings-modal">${ic('settings', 'ic-sm')}<span>设置</span></button>
        </div>
      </div>`;
      syncUpdateBadges();
    }
    if (mainEl) {
      mainEl.innerHTML = `<div class="empty-state" style="margin-top:26px;display:flex;flex-direction:column;align-items:center;">
        ${astrolabeSvg(64)}
        <b style="display:block;font-size:19px;margin:12px 0 6px;color:var(--ink);">当前书架为空</b>
        <div style="font-size:13.5px;color:var(--ink2);max-width:400px;margin:0 auto 18px;line-height:1.6;">
          所有课程已移除并释放内存。你可以随时导入任意专业课 <code>*.course.json</code> 题库包，或用 AI 提示词一键生成。
        </div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button class="btn-primary" style="height:38px;padding:0 16px;" data-act="open-bookshelf-import">${ic('upload', 'ic-sm')}导入 *.course.json 课程包</button>
          <button class="btn-soft" style="height:38px;padding:0 16px;" data-act="open-bookshelf-prompt">${ic('sparkles', 'ic-sm')}AI 生成导课提示词</button>
        </div>
        ${hasPurged ? `<div style="margin-top:14px;"><button class="pill-btn" data-open="bookshelf-modal">管理已删除内置课程</button></div>` : ''}
      </div>`;
    }
  }

  function renderAll() {
    if (!rt.course || !rt.idx) {
      renderEmptyCourseState();
      return;
    }
    const layoutEl = document.getElementById('layout');
    if (layoutEl) layoutEl.classList.remove('is-empty-shelf');
    const ids = getFilteredIds();
    rt.lastRenderedIds = ids;
    renderTopbar();
    renderMain(ids);
    renderWorkbench(ids);
    const wbDr = document.getElementById('workbench-drawer');
    if (wbDr && wbDr.classList.contains('open')) renderWorkbenchDrawer();
    requestAnimationFrame(() => syncAllSegThumbs(document.getElementById('main-col'), false));
    syncComboEmbers();
    rt.justPickedId = '';
    rt.cardAnimId = '';
  }

  function patchCardInPlace(qid, opts) {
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
      updateStudyToolbarInPlace(ids);
      updateTopbarStatsInPlace();
      if (opts && opts.rebuildWb) renderWorkbench(ids);
      else updateWorkbenchInPlace(qid, ids);
      syncComboEmbers();
      if (nextEl) requestAnimationFrame(() => syncAllSegThumbs(nextEl, !!(opts && opts.animateSeg)));
      rt.justPickedId = '';
      rt.cardAnimId = '';
      return;
    }
    renderAll();
  }

  // ===== Render Modals / Drawers =====
  function renderFilterModal() {
    const body = document.getElementById('filter-body');
    if (!rt.course || !rt.idx) {
      body.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:24px;">当前未加载课程，请先导入课程包。</div>';
      return;
    }
    const sources = getSourcesForTab();
    const groups = (rt.course.courseMeta && rt.course.courseMeta.groups) || [];
    const topics = (rt.course.courseMeta && rt.course.courseMeta.topics) || [];
    const presets = (rt.course.courseMeta && rt.course.courseMeta.mockPresets) || [];

    const scopeParts = [];
    if (rt.tab === 'wrong') {
      if (rt.wrongFilter !== 'all') scopeParts.push({ due: '到期应复习', choice: '选择题', judge: '判断题', bank: '抽背大题' }[rt.wrongFilter] || rt.wrongFilter);
    } else {
      if (rt.groupFilter !== 'all') {
        const gObj = groups.find(x => x.id === rt.groupFilter);
        scopeParts.push(gObj ? gObj.name : rt.groupFilter);
      }
      if (rt.sourceFilter !== 'all') scopeParts.push(rt.sourceFilter);
      if (rt.topicFilter !== 'all') {
        const tObj = topics.find(x => x.id === rt.topicFilter);
        scopeParts.push(tObj ? (tObj.shortName || tObj.name) : rt.topicFilter);
      }
    }
    const scopeSummary = scopeParts.length > 0 ? scopeParts.join(' · ') : '全部范围';
    const scopeIsFiltered = scopeParts.length > 0;

    const foldHtml = rt.tab === 'wrong' ? `
      <div class="chip-scroll-row" style="margin-bottom:9px;">
        ${(() => {
          const dueCnt = engine.countDueWrong ? engine.countDueWrong(rt.idx, rt.progress) : 0;
          return [['all', '全部错题'], ['due', '到期应复习' + (dueCnt > 0 ? ` (${dueCnt})` : '')], ['choice', '选择题'], ['judge', '判断题'], ['bank', '填空/抽背/大题']].map(([k, l]) =>
            `<button class="chip ${rt.wrongFilter === k ? (k === 'due' ? 'on-teal' : 'on') : ''}" data-act="set-wrong-filter" data-val="${k}">${l}</button>`).join('');
        })()}
      </div>` : `
      <div class="filter-fold-card ${rt.filterScopeOpen ? 'is-open' : ''}" id="filter-scope-card">
        <button class="filter-fold-hd" data-act="toggle-filter-scope" aria-expanded="${!!rt.filterScopeOpen}">
          <span class="filter-fold-hd-left">
            <b>范围筛选</b>
            <span class="filter-summary-pill ${scopeIsFiltered ? 'is-active' : ''}">${esc(scopeSummary)}</span>
          </span>
          <span class="filter-fold-chev">${ic('chevDown', 'ic-sm')}</span>
        </button>
        <div class="filter-fold-body">
          <div class="filter-fold-inner">
            <div class="filter-fold-content">
              ${groups.length > 0 ? `<div class="filter-dim-label">分组</div>
              <div class="chip-scroll-row">
                <button class="chip ${rt.groupFilter === 'all' ? 'on' : ''}" data-act="set-group" data-val="all">全部分组</button>
                ${groups.map(g => `<button class="chip ${rt.groupFilter === g.id ? (g.accent === 'teal' ? 'on-teal' : 'on') : ''}" data-act="set-group" data-val="${esc(g.id)}">${esc(g.name)}</button>`).join('')}
              </div>` : ''}
              ${sources.length > 1 ? `<div class="filter-dim-label">试卷</div>
              <div class="chip-scroll-row">
                <button class="chip ${rt.sourceFilter === 'all' ? 'on' : ''}" data-act="set-source" data-val="all">全部试卷</button>
                ${sources.map(s => `<button class="chip ${rt.sourceFilter === s ? 'on' : ''}" data-act="set-source" data-val="${esc(s)}">${esc(s)}</button>`).join('')}
              </div>` : ''}
              ${topics.length > 0 ? `<div class="filter-dim-label">专题</div>
              <div class="chip-scroll-row">
                <button class="chip ${rt.topicFilter === 'all' ? 'on' : ''}" data-act="set-topic" data-val="all">全部专题</button>
                ${topics.map(t => `<button class="chip ${rt.topicFilter === t.id ? 'on-teal' : ''}" data-act="set-topic" data-val="${esc(t.id)}">${esc(t.shortName || t.name)}</button>`).join('')}
              </div>
              ${(() => {
                const exSet = getExemptTopicSet();
                let exQ = 0;
                if (rt.idx && exSet.size > 0) rt.idx.qMap.forEach(q => { if (exSet.has(q.topicId)) exQ++; });
                return `<div class="filter-dim-label" style="margin-top:8px;">非考纲免刷（${exSet.size > 0 ? `已免刷 ${exSet.size} 章 / ${exQ} 题` : '全部纳入进度'}）</div>
                <div class="chip-scroll-row">
                  ${topics.map(t => {
                    const isEx = exSet.has(t.id);
                    return `<button class="chip ${isEx ? 'on' : ''}" data-act="toggle-exempt-topic" data-val="${esc(t.id)}" title="${isEx ? '点击恢复纳入复习' : '点击标记非考纲免刷'}">${isEx ? '已免刷 · ' : ''}${esc(t.shortName || t.name)}</button>`;
                  }).join('')}
                </div>`;
              })()}` : ''}
            </div>
          </div>
        </div>
      </div>`;

    body.innerHTML = `
      <div class="panel-sec">
        <div class="panel-h">刷什么</div>
        ${foldHtml}
        <div class="switch-row">
          <div class="sw-txt"><b>仅看未做 / 未掌握</b><small>专注新题，自动隐藏已完成项</small></div>
          <button class="toggle-btn" aria-label="仅看未做 / 未掌握" data-act="toggle-unseen" aria-pressed="${rt.onlyUnseen}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>仅看疑难星标</b><small>集中回看手动标星的重点题</small></div>
          <button class="toggle-btn" aria-label="仅看疑难星标" data-act="toggle-starred-only" aria-pressed="${rt.onlyStarred}"></button>
        </div>
      </div>

      <div class="panel-sec">
        <div class="panel-h">怎么刷 · 顺序与循环</div>
        <div class="switch-row">
          <div class="sw-txt"><b>题序模式</b><small>切换原序或乱序（立即重排当前分组）</small></div>
          <div class="tier-seg" id="seg-filter-order">
            <button class="${getTabRoundInfo(rt.tab).orderMode !== 'shuffle' ? 'on' : ''}" data-act="set-order-mode" data-val="orig">原序</button>
            <button class="${getTabRoundInfo(rt.tab).orderMode === 'shuffle' ? 'on' : ''}" data-act="set-order-mode" data-val="shuffle">乱序</button>
          </div>
        </div>
        ${rt.tab !== 'wrong' ? `<div class="chip-row">
          <button class="chip ${rt.sessionLimit === 0 ? 'on-teal' : ''}" data-act="set-session-limit" data-val="0">题量不限</button>
          <button class="chip ${rt.sessionLimit === 20 ? 'on-teal' : ''}" data-act="set-session-limit" data-val="20">20 题微刷</button>
        </div>` : ''}
        <div class="switch-row">
          <div class="sw-txt"><b>循环刷题</b><small>本轮刷完自动提示开启下一轮（保留掌握度与错题）</small></div>
          <button class="toggle-btn" aria-label="循环刷题" data-act="toggle-pref" data-val="loopQuiz" aria-pressed="${!!rt.prefs.loopQuiz}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>答对自动切题</b><small>单题模式下答对自动进下一题</small></div>
          <button class="toggle-btn" aria-label="答对自动切题" data-act="toggle-pref" data-val="autoNext" aria-pressed="${rt.prefs.autoNext}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>列表解析默认折叠</b><small>列表模式下长简答折叠，切「教学」直接展开</small></div>
          <button class="toggle-btn" aria-label="列表解析默认折叠" data-act="toggle-pref" data-val="listExpFold" aria-pressed="${rt.prefs.listExpFold !== false}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>顽固错题置顶</b><small>按答错次数从高到低排序错题</small></div>
          <button class="toggle-btn" aria-label="顽固错题置顶" data-act="toggle-pref" data-val="pinStubbornWrong" aria-pressed="${rt.prefs.pinStubbornWrong}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>抽背仅遮采分点</b><small>逐个点击填空自测，不遮小标题</small></div>
          <button class="toggle-btn" aria-label="抽背仅遮采分点" data-act="toggle-pref" data-val="clozeMode" aria-pressed="${rt.prefs.clozeMode}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>抽背矢量图常显</b><small>先看图再回忆文字采分点</small></div>
          <button class="toggle-btn" aria-label="抽背矢量图常显" data-act="toggle-pref" data-val="imgAlwaysShow" aria-pressed="${rt.prefs.imgAlwaysShow}"></button>
        </div>
      </div>

      ${(() => {
        const stubbornCnt = engine.getStubbornObjectiveCandidates ? engine.getStubbornObjectiveCandidates(rt.idx, rt.progress).length : 0;
        const allPresets = presets.slice();
        if (stubbornCnt >= 3) {
          allPresets.push({ id: '__stubborn_wrong__', name: `顽固错题冲刺卷 (${Math.min(20, stubbornCnt)}题)`, durationMin: 15, isStubborn: true });
        }
        if (allPresets.length === 0) return '';
        return `
      <div class="panel-sec">
        <div class="panel-h">考场限时仿真模考</div>
        <div class="chip-row">
          ${allPresets.map(p => `<button class="chip ${p.isStubborn ? 'on-red' : 'on-amber'}" data-act="start-mock" data-val="${esc(p.id)}">${ic(p.isStubborn ? 'target' : 'clock', 'ic-sm')}${esc(p.name)}（${p.durationMin}分）</button>`).join('')}
        </div>
      </div>`;
      })()}
    `;
  }

  function stripJsonFences(text) {
    let s = String(text || '').trim();
    s = s.replace(/^\uFEFF/, '');
    const m = s.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
    if (m && m[1]) s = m[1].trim();
    const first = s.indexOf('{');
    const last = s.lastIndexOf('}');
    if (first > 0 && last > first) s = s.slice(first, last + 1);
    return s;
  }

  function copyTextSafely(text, okMsg) {
    const val = String(text || '');
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = val;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(ok ? okMsg : '复制失败，请手动复制');
      } catch (e) { showToast('复制失败，请手动复制'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(() => showToast(okMsg)).catch(fallback);
    } else {
      fallback();
    }
  }

  function getWrongChoiceLine(q, optOrder) {
    const rec = (rt.progress && rt.progress.records && rt.progress.records[q.id]) || null;
    if (!rec || rec.status !== 'wrong' || rec.choice === null || rec.choice === undefined) return '';
    if (Array.isArray(q.options) && q.options.length > 0 && Array.isArray(rec.choice) && rec.choice.length > 0) {
      const dispMine = engine.formatDispAnswer(q, rec.choice, optOrder);
      return dispMine ? `【我的误选】${dispMine}` : '';
    }
    if (q.kind === 'judge' && typeof rec.choice === 'boolean') {
      return `【我的误选】${rec.choice ? '正确（√）' : '错误（×）'}`;
    }
    return '';
  }

  function buildAskAiText(q, optOrder) {
    if (!q) return '';
    const order = optOrder || engine.getOptOrder(q, rt.progress);
    const lines = [
      `我在刷《${(rt.course && rt.course.courseMeta && rt.course.courseMeta.title) || '专业课'}》时卡在这道题，请帮我用通俗易懂的语言讲透原理、常见陷阱和记忆口诀：`,
      '',
      `【题型】${q.kind} · 【题号】${q.num || q.id}`,
      `【题干】${strip(q.stem)}`
    ];
    if (Array.isArray(q.options) && q.options.length > 0) {
      order.forEach((origK, idx) => {
        const o = q.options.find(x => x.key === origK);
        if (o) lines.push(`${engine.DISP_KEYS[idx] || origK}. ${strip(o.html)}`);
      });
      const wrongLine = getWrongChoiceLine(q, order);
      if (wrongLine) lines.push(wrongLine);
      lines.push(`【参考答案】${engine.formatDispAnswer(q, q.answer, order)}`);
    } else if (q.kind === 'judge') {
      const wrongLine = getWrongChoiceLine(q, order);
      if (wrongLine) lines.push(wrongLine);
      lines.push(`【参考答案】${q.answer ? '正确（√）' : '错误（×）'}`);
    } else if (q.kind === 'cloze') {
      lines.push(`【参考填空】${(q.blanks || []).map((b, i) => `(${i + 1}) ${(b.accept || [])[0] || ''}`).join('；')}`);
    } else if (q.kind === 'calc') {
      lines.push(`【参考步骤】${(q.steps || []).map(s => `${s.title}: ${strip(s.content)}`).join(' | ')}`);
    } else if (q.answerHtml) {
      lines.push(`【参考答案】${strip(q.answerHtml)}`);
    }
    if (q.expBrief) {
      lines.push(`【已有解析】${strip(engine.resolveOptPlaceholders(q.expBrief, q, order))}`);
    }
    lines.push('', '请先给一句生活化直觉，再一步步推导，最后告诉我考场上怎么一眼识别干扰项。');
    return lines.join('\n');
  }

  function buildPlainQuestionText(q, optOrder) {
    if (!q) return '';
    const order = optOrder || engine.getOptOrder(q, rt.progress);
    let stemPlain = strip(q.stem).trim();
    if (q.kind === 'cloze') {
      stemPlain = stemPlain.replace(/\{\{\d+\}\}/g, '______');
    } else if (q.kind === 'judge' && !/[（(]\s*[）)]/.test(stemPlain)) {
      stemPlain += '（ ）';
    }
    const lines = [stemPlain];
    if (Array.isArray(q.options) && q.options.length > 0) {
      order.forEach((origK, idx) => {
        const o = q.options.find(x => x.key === origK);
        if (o) lines.push(`${engine.DISP_KEYS[idx] || origK}. ${strip(o.html).trim()}`);
      });
    }
    return lines.join('\n');
  }

  function getAskCopyMode() {
    return rt.prefs && rt.prefs.askCopyMode === 'plain' ? 'plain' : 'prompt';
  }

  function renderAskCopyControl(q, sizeMode) {
    const mode = getAskCopyMode();
    const isPlain = mode === 'plain';
    const szCls = sizeMode === 'compact' ? ' is-compact' : (sizeMode === 'tall' ? ' is-tall' : '');
    if (isAiReady()) {
      const copyLbl = isPlain ? '仅题' : '复制';
      const copyTitle = isPlain ? '仅复制纯净题目与选项（不含答案与提示词）' : '复制带提问引导与误选错因的提示词';
      const toggleTitle = isPlain ? '切换为「带提问引导」并立即复制' : '切换为「仅题目与选项」并立即复制';
      return `<span class="ask-split is-ai-on${szCls}" data-mode="${mode}" data-ask-split="1">
        <button type="button" class="ask-split-tutor" data-act="open-ai-tutor" data-id="${esc(q.id)}" title="呼出 AI 错题私教（苏格拉底点拨 / 原理拆解 / 变式题）">${ic('sparkles', 'ic-sm')}<span>${sizeMode === 'tall' ? '私教' : 'AI 私教'}</span></button>
        <button type="button" class="ask-split-main" data-act="ask-ai" data-id="${esc(q.id)}" title="${copyTitle}">${ic('copy', 'ic-sm')}<span data-ask-lbl="1">${copyLbl}</span></button>
        <button type="button" class="ask-split-toggle" data-act="toggle-ask-copy-mode" data-id="${esc(q.id)}" title="${toggleTitle}" aria-label="${toggleTitle}">${ic('swap', 'ic-sm')}</button>
      </span>`;
    }
    const lbl = sizeMode === 'tall'
      ? (isPlain ? '仅题' : '问AI')
      : (sizeMode === 'compact' ? (isPlain ? '仅题' : '问 AI') : (isPlain ? '仅题目与选项' : '问 AI · 带引导'));
    const title = isPlain
      ? '当前模式：仅复制纯净题目与选项（不含答案与提示词）'
      : '当前模式：复制带提问引导与误选错因的提示词';
    const toggleTitle = isPlain
      ? '切换为「带提问引导」并立即复制'
      : '切换为「仅题目与选项」并立即复制';
    return `<span class="ask-split${szCls}" data-mode="${mode}" data-ask-split="1">
      <button type="button" class="ask-split-main" data-act="ask-ai" data-id="${esc(q.id)}" title="${title}">${ic('copy', 'ic-sm')}<span data-ask-lbl="1">${lbl}</span></button>
      <button type="button" class="ask-split-toggle" data-act="toggle-ask-copy-mode" data-id="${esc(q.id)}" title="${toggleTitle}" aria-label="${toggleTitle}">${ic('swap', 'ic-sm')}</button>
    </span>`;
  }

  function syncAskCopyControlsInPlace() {
    const mode = getAskCopyMode();
    const isPlain = mode === 'plain';
    document.querySelectorAll('.ask-split[data-ask-split="1"]').forEach(wrap => {
      wrap.setAttribute('data-mode', mode);
      const isAiOn = wrap.classList.contains('is-ai-on');
      const isTall = wrap.classList.contains('is-tall');
      const isCompact = wrap.classList.contains('is-compact');
      const lbl = wrap.querySelector('[data-ask-lbl="1"]');
      if (lbl) {
        if (isAiOn) {
          lbl.textContent = isPlain ? '仅题' : '复制';
        } else {
          lbl.textContent = isTall
            ? (isPlain ? '仅题' : '问AI')
            : (isCompact ? (isPlain ? '仅题' : '问 AI') : (isPlain ? '仅题目与选项' : '问 AI · 带引导'));
        }
      }
      const mainBtn = wrap.querySelector('.ask-split-main');
      if (mainBtn) {
        mainBtn.title = isPlain
          ? '当前模式：仅复制纯净题目与选项（不含答案与提示词）'
          : '当前模式：复制带提问引导与误选错因的提示词';
      }
      const togBtn = wrap.querySelector('.ask-split-toggle');
      if (togBtn) {
        const tt = isPlain ? '切换为「带提问引导」并立即复制' : '切换为「仅题目与选项」并立即复制';
        togBtn.title = tt;
        togBtn.setAttribute('aria-label', tt);
      }
    });
  }

  function copyQuestionByMode(q, modeOverride) {
    if (!q) return '';
    const mode = (modeOverride === 'plain' || modeOverride === 'prompt') ? modeOverride : getAskCopyMode();
    const order = engine.getOptOrder(q, rt.progress);
    if (mode === 'plain') {
      const txt = buildPlainQuestionText(q, order);
      copyTextSafely(txt, '已复制（仅题目与选项）');
      return txt;
    }
    const txt = buildAskAiText(q, order);
    const hasWrong = !!getWrongChoiceLine(q, order);
    copyTextSafely(txt, hasWrong ? '已复制（带提问引导与错因）' : '已复制（带提问引导）');
    return txt;
  }

  function buildAiCoursePrompt(draft) {
    const d = draft || rt.promptDraft;
    const isPhoto = d.scenario === 'photo';
    const title = (d.title || '').trim() || '【填入课程名，如：电机学】';
    const kinds = Array.isArray(d.kinds) && d.kinds.length > 0 ? d.kinds : (isPhoto ? ['single', 'judge', 'flashcard'] : ['single', 'judge', 'flashcard']);
    const kindNames = {
      single: '单选 (single)',
      multi: '多选 (multi)',
      judge: '判断 (judge)',
      cloze: '填空 (cloze)',
      flashcard: '抽背/简答 (flashcard)',
      calc: '分步计算/大题 (calc)'
    };
    const examBlock = d.examDate
      ? `,\n    "examInfo": { "date": "${d.examDate}", "time": "${d.examTime || '09:00'}", "endTime": "", "location": "${d.examLoc || ''}" }`
      : '';
    const teachSpec = d.withTeach
      ? '每道题必须包含三段式 "expTeach": { "intuition": "生活化人话直觉", "derivation": "条件→过程→结论推导链", "pitfall": "考场防坑/易混辨析" }，其中 intuition 类比必须遵守 5 条审校标准：① 角色与真实物理量一一对应；② 因果方向与真实机理一致；③ 过渡态/关键机理不能丢；④ 用日常场景而非新专业词解释；⑤ 不确定时直写大白话，绝不牵强比喻；'
      : '"expTeach" 可省略；';
    const cheatSpec = d.withCheat
      ? '请在 "cheatSheets" 中补充 1~2 张考前核心口诀与易错勘误表；'
      : '"cheatSheets" 可设为 []；';
    const scenarioBlock = isPhoto
      ? [
          `【场景模式：拍照 / PDF / 错题本速记包】`,
          `- 我将发送试卷照片、复习提纲截图或错题本文字。请先精准识别每一题的题干、选项、公式与答案，自动纠正 OCR 常见错别字（如下标、希腊字母与正负号）；`,
          `- 优先提炼易错考点与记忆钩子，若截图里缺少选项或答案，请在 expBrief 明确标注「待核对」而非胡乱编造。`
        ].join('\n')
      : [
          `【场景模式：整科备考题库】`,
          `- 请按照教材章节或知识点专题合理划分 courseMeta.topics，完整覆盖我提供的真题、练习册与重点概念。`
        ].join('\n');

    return [
      `请你作为专业课命题与排版工程师，根据我接下来提供的资料，生成一个可直接导入 Serenty 刷题软件的合法 JSON 课程包（*.course.json）。`,
      ``,
      scenarioBlock,
      ``,
      `【课程信息】`,
      `- 课程名称：${title}`,
      `- 包含题型：${kinds.map(k => kindNames[k] || k).join('、')}`,
      `- ${teachSpec}`,
      `- ${cheatSpec}`,
      ``,
      `【必须严格遵守的 Schema v1 质检规则（违反任意一条将被软件拦截）】`,
      `1. 只输出纯 JSON 对象，不要附加任何解释文字或额外代码块之外的内容（若用 Markdown 代码块，仅限单个 json 块）。`,
      `2. 顶层必须包含 "schemaVersion": 1、"courseMeta"、"assets": {}、"questions"（非空数组）、"cheatSheets"。`,
      `3. courseMeta.courseId 必须为 2~48 位小写字母/数字/-/_（例如 "motor-2026"）；courseMeta.topics 为非空数组，每项含 id 与 name。`,
      `4. 每道题 id 唯一，仅允许字母/数字/./_/-（如 "C1-Q1"），且 topicId 必须存在于 courseMeta.topics 中。`,
      `5. 题型字段规范：`,
      `   - single / multi：options 为 2~8 项，key 仅限 A~H 且不重复，answer 必须是字符串数组（single 长度=1，multi 长度>=2）。`,
      `   - 防打乱错位规范：当 allowOptionShuffle 为 true 时，expBrief 与 expTeach 中禁止硬编码“选A/B项错/答案为C”，请改用动态占位符 {{opt:A}} 或直接引用选项内容文本，也可把解析写进 options[].note！`,
      `   - judge：answer 必须为布尔值 true 或 false。`,
      `   - flashcard：必须有非空 answerHtml，可用 {{采分点}} 包裹需要遮罩挖空的关键词。`,
      `   - cloze：stem 中用 {{0}} {{1}} 标记空位，blanks 数组每项为 { "index": 0, "accept": ["标准答案"] }。`,
      `   - calc：必须有非空 steps 数组，每项为 { "title": "步骤标题", "content": "推导与公式" }。`,
      `6. 若使用 $...$ 写公式，务必保证 $ 成对闭合；禁止出现 <script> 或 on* 事件属性。`,
      ``,
      `【JSON 最小骨架参考】`,
      `{`,
      `  "schemaVersion": 1,`,
      `  "courseMeta": {`,
      `    "courseId": "custom-course-2026",`,
      `    "title": "${title}",`,
      `    "subtitle": "共 X 题 · AI 生成课程包",`,
      `    "version": "1.0",`,
      `    "accent": "teal",`,
      `    "topics": [{ "id": "t1", "name": "核心专题一", "shortName": "专题一" }]${examBlock}`,
      `  },`,
      `  "assets": {},`,
      `  "questions": [`,
      `    {`,
      `      "id": "Q1", "kind": "single", "topicId": "t1", "num": "单1",`,
      `      "stem": "题干内容（　　）。", "allowOptionShuffle": true,`,
      `      "options": [{ "key": "A", "html": "选项A" }, { "key": "B", "html": "选项B" }, { "key": "C", "html": "选项C" }, { "key": "D", "html": "选项D" }],`,
      `      "answer": ["A"],`,
      `      "expBrief": "核心答案是 {{opt:A}}，简要解析…",`,
      `      "expTeach": { "intuition": "…", "derivation": "…", "pitfall": "…" }`,
      `    }`,
      `  ],`,
      `  "cheatSheets": []`,
      `}`,
      ``,
      `现在请等我发送${isPhoto ? '照片/PDF/错题文字' : '教材/真题/笔记材料'}后，直接开始生成完整的 *.course.json。`
    ].join('\n');
  }

  function clearDeleteCountdown() {
    if (rt.deleteCountdownTimer) { clearInterval(rt.deleteCountdownTimer); rt.deleteCountdownTimer = null; }
  }

  function updateDeleteModalState() {
    const p = rt.pendingDeleteCourse;
    const btn = document.getElementById('btn-confirm-delete-course');
    const inp = document.getElementById('delete-confirm-input');
    if (!p || !btn || !inp) return;
    const matched = inp.value.trim() === p.title;
    const leftMs = Math.max(0, p.unlockAt - Date.now());
    const ready = matched && leftMs <= 0;
    btn.disabled = !ready;
    if (leftMs > 0) {
      btn.textContent = `确认永久删除（${(leftMs / 1000).toFixed(1)}s）`;
    } else if (!matched) {
      btn.textContent = '请输入完整课程名以解锁';
    } else {
      btn.textContent = '确认永久删除';
    }
  }

  async function openDeleteCourseModal(courseId) {
    const list = await store.listCourses();
    const target = list.find(c => c.courseId === courseId);
    if (!target) return;
    const prog = await store.loadProgress(courseId);
    const fullPack = await store.loadCourse(courseId);
    const approxKb = fullPack ? Math.max(1, Math.round(JSON.stringify(fullPack).length / 1024)) : 0;
    const recs = (prog && prog.records) || {};
    const done = Object.keys(recs).filter(k => recs[k] && ['correct', 'wrong', 'mastered'].includes(recs[k].status)).length;
    const wrong = Object.keys(recs).filter(k => recs[k] && recs[k].inWrongBook).length;

    clearDeleteCountdown();
    rt.pendingDeleteCourse = {
      courseId,
      title: target.title,
      subtitle: target.subtitle || '',
      isBuiltin: !!target.isBuiltin,
      questionCount: target.questionCount,
      done,
      wrong,
      unlockAt: Date.now() + 1500
    };

    const body = document.getElementById('delete-course-body');
    const kindHint = target.isBuiltin
      ? `内置课程删除后会立即清理本地存档并释放运行内存${approxKb ? `（约 ${approxKb} KB）` : ''}；考完释放空间，后续随时可在书架底部取消删除标记并在下次打开恢复。`
      : `将彻底删除自导课程及全部刷题进度。`;
    body.innerHTML = `
      <div style="padding:11px 13px;border-radius:11px;background:var(--red-soft);border:1px solid var(--red-line);color:var(--red);font-size:13px;line-height:1.55;margin-bottom:12px;">
        <div style="font-weight:700;display:flex;align-items:center;gap:5px;margin-bottom:3px;">${ic('shield', 'ic-sm')}高风险删除保护</div>
        <div>即将删除${target.isBuiltin ? '内置' : '自导'}课程 <strong>《${esc(target.title)}》</strong>（共 ${target.questionCount} 题，已刷 ${done} 题，错题 ${wrong} 题）。${kindHint}删除后 12 秒内可在书架撤销。</div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button class="btn-soft" style="flex:1;" data-act="export-course-prog" data-val="${esc(courseId)}">${ic('download', 'ic-sm')}备份进度</button>
        <button class="btn-soft" style="flex:1;" data-act="export-course-pack" data-val="${esc(courseId)}">${ic('upload', 'ic-sm')}导出题库包</button>
      </div>
      <label style="display:block;font-size:12.5px;color:var(--ink2);font-weight:600;">
        请输入完整课程名「<strong>${esc(target.title)}</strong>」以确认：
        <input type="text" class="danger-confirm-input" id="delete-confirm-input" placeholder="${esc(target.title)}" autocomplete="off" />
      </label>
      <div style="display:flex;gap:8px;margin-top:14px;">
        <button class="btn-soft" style="flex:1;height:40px;" data-close="delete-course-modal">取消</button>
        <button class="btn-danger-full" style="flex:1.4;height:40px;" id="btn-confirm-delete-course" data-act="confirm-delete-course" disabled>确认永久删除（1.5s）</button>
      </div>`;

    openModal('delete-course-modal');
    updateDeleteModalState();
    rt.deleteCountdownTimer = setInterval(() => {
      if (!rt.pendingDeleteCourse) { clearDeleteCountdown(); return; }
      updateDeleteModalState();
      if (Date.now() >= rt.pendingDeleteCourse.unlockAt) clearDeleteCountdown();
    }, 200);
    setTimeout(() => { const inp = document.getElementById('delete-confirm-input'); if (inp) inp.focus(); }, 60);
  }

  async function restoreDeletedCourse() {
    const snap = rt.deletedCourseUndo;
    if (!snap) return;
    if (snap.timer) clearTimeout(snap.timer);
    rt.deletedCourseUndo = null;
    const cid = snap.pack.courseMeta.courseId;
    if (snap.isBuiltin) {
      rt.prefs.deletedBuiltinIds = (rt.prefs.deletedBuiltinIds || []).filter(x => x !== cid);
      rt.purgedBuiltinMetas = (rt.purgedBuiltinMetas || []).filter(x => x.courseId !== cid);
      await store.saveGlobalPrefs(rt.prefs);
    }
    await store.saveCourse(snap.pack, !!snap.isBuiltin);
    if (snap.progress) await store.saveProgress(cid, snap.progress);
    rt.courseSearchCache.set(cid, { title: snap.pack.courseMeta.title || cid, idx: engine.indexCourse(snap.pack) });
    rt.coursesList = await store.listCourses();
    if (!rt.course) await activateCourse(cid, false);
    if (rt.space === 'portal') refreshPortalStatusOnly();
    showToast(`已撤销删除，恢复《${snap.pack.courseMeta.title}》`);
    if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
  }

  async function exportCoursePack(courseId, opts) {
    const rawPack = await store.loadCourse(courseId);
    if (!rawPack) { showToast('未找到该课程数据包'); return false; }
    const varList = (rt.courseVariants && Array.isArray(rt.courseVariants[courseId])) ? rt.courseVariants[courseId] : [];
    const includeVariants = !!(opts && opts.includeVariants);
    if (!opts && varList.length > 0 && typeof openConfirmModal === 'function') {
      openConfirmModal({
        title: '导出纯净分享课程包',
        messageHtml: `将自动合并勘误并剥离所有个人作答、错题与便签。<br/>检测到本课有 <strong>${varList.length}</strong> 道个人 AI 变式题，默认不附带导出以保持原课纯净。<br/><label style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:12.5px;color:var(--ink);cursor:pointer;"><input type="checkbox" id="export-include-variants-chk" /> 附带导出这 ${varList.length} 道 AI 变式题</label>`,
        okLabel: '导出分享包',
        cancelLabel: '取消',
        onConfirm: async () => {
          const chk = document.getElementById('export-include-variants-chk');
          await exportCoursePack(courseId, { includeVariants: !!(chk && chk.checked) });
        }
      });
      return true;
    }
    const purePack = (courseBuilder && typeof courseBuilder.buildPureShareCoursePack === 'function')
      ? courseBuilder.buildPureShareCoursePack(rawPack, rt.coursePatches, { includeVariants, courseVariants: rt.courseVariants })
      : rawPack;
    const ok = await downloadFile(`${courseId}.pure.course.json`, JSON.stringify(purePack, null, 2));
    if (ok) showToast(`已导出纯净分享包《${purePack.courseMeta.title}》（${includeVariants ? '含 AI 变式题' : '已剥离个人变式与记录'}）`);
    return ok;
  }

  function getUnlockedEggEntries(prog) {
    const out = [];
    if (!prog) return out;
    const map = prog.tabEggs && typeof prog.tabEggs === 'object' ? prog.tabEggs : {};
    Object.keys(map).forEach(tid => {
      const slot = map[tid];
      if (!slot) return;
      const lbl = slot.lastLabel || tid;
      if (slot.kingAt > 0) out.push({ tabId: tid, variant: 'king', label: lbl, acc: slot.lastAcc, unlockedAt: Number(slot.kingAt) || 0 });
      if (slot.grubAt > 0) out.push({ tabId: tid, variant: 'grub', label: lbl, acc: slot.lastAcc, unlockedAt: Number(slot.grubAt) || 0 });
    });
    if (out.length === 0 && prog.easterEggUnlockedAt > 0) {
      out.push({ tabId: 'exam', variant: 'king', label: '选择题', acc: null, unlockedAt: Number(prog.easterEggUnlockedAt) || 0 });
    }
    return out;
  }

  let shelfRender=0;
  let shelfResize;
  async function renderBookshelfModal(panelOnly=false) {
    const ticket=++shelfRender;
    const body = document.getElementById('bookshelf-body');
    const list = await store.listCourses();
    rt.coursesList = list;
    const hiddenSet = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
    const deletedSet = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
    const visibleList = list.filter(c => !(c.isBuiltin && (hiddenSet.has(c.courseId) || deletedSet.has(c.courseId))));
    const hiddenBuiltins = list.filter(c => c.isBuiltin && hiddenSet.has(c.courseId) && !deletedSet.has(c.courseId));
    const purgedBuiltins = (rt.purgedBuiltinMetas || []).filter(m => deletedSet.has(m.courseId));

    const cards = await Promise.all(visibleList.map(async c => {
      const p = await store.loadProgress(c.courseId);
      const recs = (p && p.records) || {};
      const done = Object.keys(recs).filter(k => recs[k] && ['correct', 'wrong', 'mastered'].includes(recs[k].status)).length;
      const wrong = Object.keys(recs).filter(k => recs[k] && recs[k].inWrongBook).length;
      const pct = c.questionCount > 0 ? Math.min(100, Math.round((done / c.questionCount) * 100)) : 0;
      const active = rt.course && rt.course.courseMeta.courseId === c.courseId;
      const fullPack = await store.loadCourse(c.courseId);
      const accent = (fullPack && fullPack.courseMeta && fullPack.courseMeta.accent) || 'navy';
      const exDisp = formatExamDisplay(getCourseExamInfo(c.courseId, fullPack));
      const allEggs = getUnlockedEggEntries(p);
      const kingList = allEggs.filter(eg => eg.variant === 'king').sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0));
      const grubList = allEggs.filter(eg => eg.variant === 'grub').sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0));
      const badgeParts = [];
      if (kingList.length > 0) {
        const latest = kingList[0];
        const kNames = kingList.map(x => x.label).join('、');
        const multHtml = kingList.length >= 2 ? `<span class="egg-mult">×${kingList.length}</span>` : '';
        badgeParts.push(`<button class="egg-trophy-btn" data-act="replay-tab-egg" data-course="${esc(c.courseId)}" data-val="${esc(latest.tabId)}" data-variant="king" title="已累计 ${kingList.length} 座做题王奖杯（${esc(kNames)}）· 点击重温">🏆 做题王${multHtml}</button>`);
      }
      if (grubList.length > 0) {
        const latestG = grubList[0];
        const gNames = grubList.map(x => x.label).join('、');
        const multG = grubList.length >= 2 ? `<span class="egg-mult">×${grubList.length}</span>` : '';
        badgeParts.push(`<button class="egg-trophy-btn is-grub" data-act="replay-tab-egg" data-course="${esc(c.courseId)}" data-val="${esc(latestG.tabId)}" data-variant="grub" title="已触发 ${grubList.length} 次做题蛆彩蛋（${esc(gNames)}）· 点击重温">🐛 做题蛆${multG}</button>`);
      }
      const eggBadges = badgeParts.join('');
      let rightAct = `<span class="badge ${active ? 'b-diel' : 'b-topic'}">${active ? '当前' : (c.isBuiltin ? '内置' : '自导')}</span>`;
      if (rt.bookshelfManageMode) {
        rightAct = `<span style="display:inline-flex;gap:5px;align-items:center;">
          <button class="btn-soft" style="height:26px;padding:0 8px;font-size:11.5px;" data-act="export-course-pack" data-val="${esc(c.courseId)}" title="导出为 *.course.json 分享给同学">导出</button>
          <button class="btn-soft" style="height:26px;padding:0 9px;font-size:11.5px;color:var(--red);border-color:var(--red-line);" data-act="delete-course" data-val="${esc(c.courseId)}">${ic('trash', 'ic-sm')}删除</button>
        </span>`;
      }
      return `<div class="course-card ${active ? 'active' : ''}" data-act="switch-course" data-val="${esc(c.courseId)}">
        <div class="course-card-top">
          <span class="course-card-title"><span class="cc-dot accent-${esc(accent)}"></span>${esc(c.title)}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">${eggBadges}${rightAct}</span>
        </div>
        <div class="course-card-meta">${esc(c.subtitle || '')} · 已刷 ${done}/${c.questionCount}（${pct}%）· 错题 ${wrong}${exDisp ? ` · 考试 ${esc(exDisp.shortLabel)}` : ''}</div>
        <div class="cc-bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }));

    const emptyShelfHint = visibleList.length === 0 ? `<div style="padding:18px 14px;border-radius:12px;background:var(--surface2);border:1px dashed var(--line);text-align:center;color:var(--ink2);font-size:12.5px;margin-bottom:10px;">当前书架暂无课程，可从下方导入题库包或用 AI 生成。</div>` : '';

    const undoHtml = rt.deletedCourseUndo ? `<div class="undo-banner">
      <span>已删除《${esc(rt.deletedCourseUndo.pack.courseMeta.title)}》</span>
      <button class="btn-soft" style="height:26px;padding:0 10px;font-size:12px;" data-act="undo-delete-course">${ic('undo', 'ic-sm')}撤销删除</button>
    </div>` : '';

    const foldCount = hiddenBuiltins.length + purgedBuiltins.length;
    const hiddenHtml = foldCount > 0 ? `<details class="hidden-courses-box">
      <summary><span>已移除 / 隐藏的内置课程（${foldCount} 门）</span>${ic('chevDown', 'ic-sm')}</summary>
      <div class="hidden-courses-list">
        ${hiddenBuiltins.map(c => `<div class="hidden-course-row">
          <span>${esc(c.title)}（${c.questionCount} 题 · 已隐藏）</span>
          <button class="btn-soft" style="height:26px;padding:0 10px;font-size:11.5px;" data-act="restore-builtin-course" data-val="${esc(c.courseId)}">恢复显示</button>
        </div>`).join('')}
        ${purgedBuiltins.map(c => `<div class="hidden-course-row">
          <span>${esc(c.title)}（${c.questionCount} 题 · 已释放内存）</span>
          <button class="btn-soft" style="height:26px;padding:0 10px;font-size:11.5px;" data-act="unmark-deleted-builtin" data-val="${esc(c.courseId)}">重开恢复</button>
        </div>`).join('')}
      </div>
    </details>` : '';

    let conflictHtml = '';
    if (rt.pendingConflictPack) {
      const cp = rt.pendingConflictPack;
      conflictHtml = `<div class="val-report" style="border-color:var(--amber-line);background:var(--amber-soft);color:var(--ink);">
        <b style="color:var(--amber);">检测到同 ID 课程：《${esc(cp.courseMeta.title)}》（${esc(cp.courseMeta.courseId)}）</b>
        <div style="margin:4px 0 8px;font-size:12px;color:var(--ink2);">请选择导入方式，绝不静默覆盖原有刷题记录：</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-primary" style="height:30px;font-size:12px;padding:0 12px;" data-act="conflict-overwrite">更新题库并保留进度</button>
          <button class="btn-soft" style="height:30px;font-size:12px;" data-act="conflict-clone">另存为新课程</button>
          <button class="btn-soft" style="height:30px;font-size:12px;" data-act="conflict-cancel">取消</button>
        </div>
      </div>`;
    }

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

    const pd = rt.promptDraft;
    const promptText = buildAiCoursePrompt(pd);
    const kindOptions = [['single', '单选'], ['multi', '多选'], ['judge', '判断'], ['cloze', '填空'], ['flashcard', '抽背'], ['calc', '计算大题']];

    const bsTab = rt.bookshelfTab || 'import';
    const rawPrev = rt.cbRawPreview;
    const rawTabHtml = `
      <div class="bs-panel-card">
        <div class="bs-field">
          <label for="cb-raw-title">课程名称</label>
          <input id="cb-raw-title" class="bs-input" type="text" placeholder="如：信号与系统复习" value="${esc(rt.cbTitle || '')}" />
        </div>
        <div class="bs-field">
          <label for="cb-raw-text">粘贴题库文本或导入 .txt / .md / .docx（纯离线 0.5 秒解析）</label>
          <textarea id="cb-raw-text" class="code-area" style="height:126px;" placeholder="示例：\n1. 以下说法正确的是（ ）。\nA. 选项一\nB. 选项二\n答案：B\n解析：简要说明…">${esc(rt.cbRawDraft || '')}</textarea>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="trigger-import-doc" data-val="raw">${ic('upload', 'ic-sm')}选择 Word/TXT</button>
          <button class="btn-primary" style="flex:1;height:34px;font-size:12.5px;" data-act="cb-parse-raw">离线解析预览</button>
        </div>
        ${rawPrev ? `<div class="cb-preview-box">
          <div>共识别 <strong>${rawPrev.stats.total}</strong> 题（单选 ${rawPrev.stats.single} · 多选 ${rawPrev.stats.multi} · 判断 ${rawPrev.stats.judge} · 填空 ${rawPrev.stats.cloze} · 问答 ${rawPrev.stats.flashcard}）${rawPrev.stats.warnings > 0 ? ` · 跳过 ${rawPrev.stats.warnings} 段` : ''}</div>
          ${rawPrev.validation && rawPrev.validation.errors && rawPrev.validation.errors.length > 0 ? `<div style="color:var(--red);margin-top:4px;">校验问题：${esc(rawPrev.validation.errors.slice(0, 2).join('；'))}</div>` : `<button class="btn-primary" style="width:100%;height:34px;font-size:12.5px;margin-top:8px;" data-act="cb-import-raw-pack">一键入库并开刷</button>`}
        </div>` : ''}
      </div>`;

    const chunks = Array.isArray(rt.cbChunks) ? rt.cbChunks : [];
    const chunkTabHtml = `
      <div class="bs-panel-card">
        <div class="bs-field">
          <label for="cb-chunk-title">目标课程名称</label>
          <input id="cb-chunk-title" class="bs-input" type="text" placeholder="如：自动控制原理重点" value="${esc(rt.cbTitle || '')}" />
        </div>
        <div class="bs-field">
          <label for="cb-chunk-source">粘入长资料 / 讲义（免 API Key 自动分段）</label>
          <textarea id="cb-chunk-source" class="code-area" style="height:90px;" placeholder="把长篇复习提纲、教材章节或 Word 文本贴在这里…">${esc(rt.cbChunkSource || '')}</textarea>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft" style="height:32px;font-size:12px;" data-act="trigger-import-doc" data-val="chunk">${ic('upload', 'ic-sm')}读 Word/TXT</button>
          <button class="btn-primary" style="flex:1;height:32px;font-size:12.5px;" data-act="cb-split-chunks">智能分段生成提示词</button>
        </div>
        ${chunks.length > 0 ? `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--ink2);">
            <span>已切分 <strong>${chunks.length}</strong> 段（${isAiReady() ? '可自动调用 AI 或手动复制' : '逐段复制发给网页 AI，将 JSON 贴回下方'}）：</span>
            ${isAiReady() ? (rt.aiChunkJob && rt.aiChunkJob.running
              ? `<button class="btn-soft" style="height:26px;font-size:11.5px;color:var(--red);" data-act="cb-ai-cancel-chunks">取消 (${rt.aiChunkJob.cur}/${rt.aiChunkJob.total})</button>`
              : `<button class="btn-primary" style="height:26px;font-size:11.5px;padding:0 10px;" data-act="cb-ai-auto-chunks">${ic('sparkles', 'ic-sm')}AI 自动切片成库</button>`) : ''}
          </div>
          ${rt.aiChunkJob && rt.aiChunkJob.running ? `<div class="ai-chunk-prog"><i style="width:${Math.round((rt.aiChunkJob.cur / Math.max(1, rt.aiChunkJob.total)) * 100)}%"></i></div>` : ''}
          ${chunks.map((ck, i) => `<div style="display:flex;flex-direction:column;gap:4px;">
            <div class="cb-chunk-row">
              <span>第 ${ck.idx}/${ck.total} 段（${ck.text.length} 字）${(rt.aiChunkJob && rt.aiChunkJob.errorIdx && rt.aiChunkJob.errorIdx.includes(i)) ? ' <b style="color:var(--red);">失败</b>' : ''}</span>
              <button class="pill-btn" style="height:24px;font-size:11px;" data-act="cb-copy-chunk-prompt" data-val="${i}">复制提示词</button>
            </div>
            <textarea class="code-area cb-chunk-json" data-cidx="${i}" style="height:56px;" placeholder="粘贴第 ${ck.idx} 段 AI 返回的 JSON 数组…">${esc((rt.cbChunkInputs && rt.cbChunkInputs[i]) || '')}</textarea>
          </div>`).join('')}
          <button class="btn-primary" style="width:100%;height:34px;font-size:12.5px;margin-top:4px;" data-act="cb-merge-chunks">容错合并各段并入库</button>
          ${rt.cbChunkResult ? `<div class="cb-preview-box">${esc(rt.cbChunkResult)}</div>` : ''}
        </div>` : ''}
      </div>`;

    const bottomHtml = bsTab === 'raw' ? rawTabHtml : (bsTab === 'chunk' ? chunkTabHtml : (bsTab === 'prompt' ? `
      <div class="bs-panel-card">
        <div class="bs-field">
          <label>场景模板</label>
          <div class="tier-seg" style="width:100%;">
            <button style="flex:1;" class="${pd.scenario !== 'photo' ? 'on' : ''}" data-act="prompt-set-scenario" data-val="full">整科备考题库</button>
            <button style="flex:1;" class="${pd.scenario === 'photo' ? 'on' : ''}" data-act="prompt-set-scenario" data-val="photo">拍照·错题速记包</button>
          </div>
        </div>
        <div class="bs-field">
          <label for="prompt-title">课程名称（选填，不填则留占位符）</label>
          <input id="prompt-title" class="bs-input" type="text" placeholder="如：电机学 / 自动控制原理" value="${esc(pd.title)}" />
        </div>
        <div class="bs-field">
          <label>需要包含的题型</label>
          <div class="chip-row" style="margin-bottom:0;">
            ${kindOptions.map(([k, l]) => `<button class="chip ${pd.kinds.includes(k) ? 'on' : ''}" style="height:28px;font-size:12px;padding:0 10px;" data-act="prompt-toggle-kind" data-val="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div class="bs-row2 bs-field">
          <button class="chip ${pd.withTeach ? 'on-teal' : ''}" style="justify-content:center;height:30px;font-size:12px;" data-act="prompt-toggle-flag" data-val="withTeach">${pd.withTeach ? '✓ ' : ''}三段式傻瓜教学</button>
          <button class="chip ${pd.withCheat ? 'on-teal' : ''}" style="justify-content:center;height:30px;font-size:12px;" data-act="prompt-toggle-flag" data-val="withCheat">${pd.withCheat ? '✓ ' : ''}考前口诀速查表</button>
        </div>
        <div class="bs-row2 bs-field">
          <div><label for="prompt-exam-date">考试日期（选填）</label><input id="prompt-exam-date" class="bs-input" type="date" value="${esc(pd.examDate)}" /></div>
          <div><label for="prompt-exam-time">开考时间（选填）</label><input id="prompt-exam-time" class="bs-input" type="time" value="${esc(pd.examTime)}" /></div>
        </div>
        <div class="bs-field">
          <label for="prompt-exam-loc">考场地点（选填）</label>
          <input id="prompt-exam-loc" class="bs-input" type="text" placeholder="如：教三-204" value="${esc(pd.examLoc)}" />
        </div>
        <button class="btn-primary" style="width:100%;height:38px;font-size:13px;" data-act="copy-ai-prompt">${ic('copy', 'ic-sm')}一键复制给 AI 的导课提示词</button>
        <details class="prompt-preview">
          <summary>展开预览生成的提示词（自动对齐 Schema v1 校验规则）</summary>
          <pre id="prompt-preview-pre">${esc(promptText)}</pre>
        </details>
      </div>` : `
      <div class="drop-zone" id="import-drop-zone">
        ${ic('upload', 'ic-lg')}
        <div style="margin-top:6px;font-weight:700;">导入新专业课题库包（*.course.json）</div>
        <div style="font-size:12px;margin:4px 0 10px;">支持拖入文件或直接粘贴 AI 生成的 JSON，自动质检</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button class="btn-primary" style="height:34px;font-size:13px;" data-act="trigger-import-course">选择 JSON 文件</button>
          <button class="btn-soft" style="height:34px;font-size:13px;" data-act="toggle-paste-json">${rt.pasteJsonOpen ? '收起粘贴框' : '粘贴 JSON 文本'}</button>
        </div>
        ${rt.pasteJsonOpen ? `<div style="margin-top:10px;text-align:left;">
          <textarea class="code-area" id="paste-course-json" style="height:120px;" placeholder="直接粘贴 AI 生成的 JSON（自动识别并剥离 json 代码块标记）…"></textarea>
          <button class="btn-primary" style="width:100%;height:34px;font-size:12.5px;margin-top:6px;" data-act="import-pasted-json">校验并导入粘贴的课程</button>
        </div>` : ''}
      </div>
      ${conflictHtml}
      ${repHtml}`));

    if(ticket!==shelfRender)return;
    const panel=body.querySelector('#shelf-mode-panel');
    if(panelOnly&&panel){
      panel.innerHTML=bottomHtml;
      syncAllSegThumbs(panel,false);
      return;
    }
    body.innerHTML = `
      <div class="bookshelf-tools">
        <span>可见课程 <strong>${visibleList.length}</strong> 门${foldCount > 0 ? ` · 已移出 ${foldCount}` : ''}</span>
        <button class="pill-btn ${rt.bookshelfManageMode ? 'active' : ''}" style="height:28px;font-size:12px;" data-act="toggle-bookshelf-manage">${rt.bookshelfManageMode ? '完成管理' : '管理课程'}</button>
      </div>
      ${undoHtml}
      ${emptyShelfHint}
      ${cards.join('')}
      ${hiddenHtml}
      <div style="display:flex;justify-content:center;margin-top:14px;">
        <div class="tier-seg shelf-modes" role="group" aria-label="添加课程方式">
          <button class="${bsTab === 'import' ? 'on' : ''}" data-act="set-bookshelf-tab" data-val="import">导入 JSON</button>
          <button class="${bsTab === 'raw' ? 'on' : ''}" data-act="set-bookshelf-tab" data-val="raw">文本秒导</button>
          <button class="${bsTab === 'chunk' ? 'on' : ''}" data-act="set-bookshelf-tab" data-val="chunk">分段向导</button>
          <button class="${bsTab === 'prompt' ? 'on' : ''}" data-act="set-bookshelf-tab" data-val="prompt">AI 提示词</button>
        </div>
      </div>
      <div id="shelf-mode-panel">${bottomHtml}</div>`;
    const group=body.querySelector('.shelf-modes');
    if(window.ResizeObserver){
      shelfResize?.disconnect();
      shelfResize=new ResizeObserver(()=>{if(group.isConnected)syncSegThumb(group,false)});
      shelfResize.observe(group);
    }
    for(const b of group.querySelectorAll('button')){
      b.setAttribute('aria-controls','shelf-mode-panel');
      b.setAttribute('aria-pressed',String(b.classList.contains('on')));
    }
    syncAllSegThumbs(body,false);
  }

  async function renderExamModal() {
    const body = document.getElementById('exam-body');
    const list = await store.listCourses();
    const hiddenSet = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
    const deletedSet = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
    const visibleList = list.filter(c => !(c.isBuiltin && (hiddenSet.has(c.courseId) || deletedSet.has(c.courseId))));
    const curCid = rt.course && rt.course.courseMeta.courseId;
    const rawRows = await Promise.all(visibleList.map(async c => {
      const pack = await store.loadCourse(c.courseId);
      const info = getCourseExamInfo(c.courseId, pack);
      const d = formatExamDisplay(info);
      return { c, d };
    }));
    const upcoming = rawRows.filter(x => x.d && !x.d.isFinished).sort((a, b) => a.d.sortMinutes - b.d.sortMinutes);
    const unset = rawRows.filter(x => !x.d);
    const past = rawRows.filter(x => x.d && x.d.isFinished).sort((a, b) => b.d.sortMinutes - a.d.sortMinutes);
    const mkRow = ({ c, d }) => `<div class="exam-list-row ${c.courseId === curCid ? 'is-active' : ''}" style="cursor:pointer;" data-act="switch-course-from-exam" data-val="${esc(c.courseId)}">
        <div style="min-width:0;">
          <div style="font-weight:650;color:var(--ink);">${esc(c.title)}</div>
          <div style="font-size:12px;color:var(--ink2);">${d ? `${esc(d.rangeLabel)}${d.locStr ? ' · ' + esc(d.locStr) : ''}` : '暂未设置考试时间'}</div>
        </div>
        ${d ? `<span class="badge ${d.isFinished ? 'b-kind' : (d.isSoon ? 'b-hot' : 'b-topic')}" style="flex-shrink:0;">${esc(d.countdownText)}</span>` : '<span class="badge b-kind">未设置</span>'}
      </div>`;
    const rows = upcoming.concat(unset).map(mkRow);
    const pastFold = past.length > 0 ? `<details class="conquered-fold" style="margin-top:8px;">
      <summary><span>已考完 ${past.length} 门</span>${ic('chevDown', 'ic-sm')}</summary>
      <div style="padding:0 10px 8px;display:flex;flex-direction:column;gap:6px;">${past.map(mkRow).join('')}</div>
    </details>` : '';

    const curInfo = curCid ? (getCourseExamInfo(curCid, rt.course) || {}) : {};
    const editSec = curCid ? `<div class="panel-sec">
        <div class="panel-h">编辑当前课程考试信息：《${esc(rt.course.courseMeta.title || '')}》</div>
        <div class="bs-row2 bs-field">
          <div><label for="exam-edit-date">考试日期</label><input id="exam-edit-date" class="bs-input" type="date" value="${esc(curInfo.date || '')}" /></div>
          <div><label for="exam-edit-loc">考场地点</label><input id="exam-edit-loc" class="bs-input" type="text" placeholder="如：教三-204" value="${esc(curInfo.location || '')}" /></div>
        </div>
        <div class="bs-row2 bs-field">
          <div><label for="exam-edit-time">开始时间</label><input id="exam-edit-time" class="bs-input" type="time" value="${esc(curInfo.time || '')}" /></div>
          <div><label for="exam-edit-end">结束时间（选填）</label><input id="exam-edit-end" class="bs-input" type="time" value="${esc(curInfo.endTime || '')}" /></div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" style="flex:1.4;height:36px;font-size:13px;" data-act="save-exam-info">保存考试日程</button>
          <button class="btn-soft" style="flex:1;height:36px;font-size:13px;" data-act="clear-exam-info">清除显示</button>
        </div>
      </div>` : `<div class="panel-sec"><div style="font-size:12.5px;color:var(--ink3);text-align:center;">可在「${esc(getCampusSpaceTitle())}」中添加非题库科目的自定义考试日程。</div></div>`;
    body.innerHTML = `
      <div class="panel-sec">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <div class="panel-h" style="margin-bottom:0;">全部课程排考总览（点击可切换课程）</div>
          ${isHrbustMode() ? `<button class="pill-btn" style="height:28px;font-size:12px;" data-act="exam-modal-sync-campus">${ic('rotate', 'ic-sm')}教务同步最新考试</button>` : `<button class="pill-btn" style="height:28px;font-size:12px;" data-act="enter-space" data-val="campus">打开${esc(getCampusSpaceTitle())}</button>`}
        </div>
        ${rows.length > 0 || past.length > 0 ? rows.join('') + pastFold : '<div style="font-size:12.5px;color:var(--ink3);padding:8px 0;">当前书架暂无题库课程。</div>'}
      </div>
      ${editSec}`;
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
    body.innerHTML = `<div style="display:flex;justify-content:flex-end;margin-bottom:8px;">
      <button class="pill-btn is-teal" style="height:28px;font-size:12px;" data-act="print-a4-rescue">${ic('printer', 'ic-sm')}生成 A4 一页纸速查单</button>
    </div>` + (sheets.map(cs => {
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
    }).join('') || '<div style="color:var(--ink3);text-align:center;padding:24px;">当前课程未配置速查表，可点击右上角汇总错题与便签生成 A4 速查单</div>');
  }

  function renderSheetModal(requested) {
    const body = document.getElementById('sheet-body');
    const ids = rt.lastRenderedIds || [];
    const curIdx = getCurrentSheetIdx();
    const chunk=240,paged=ids.length>480;
    const pages=Math.ceil(ids.length/chunk);
    const page=paged?Math.max(0,Math.min(pages-1,requested??Math.floor(curIdx/chunk))):0;
    const start=page*chunk;
    const bar=paged?`<div class="sheet-chunks">
      <select id="sheet-page" aria-label="答题卡范围" class="bs-input">
        ${Array.from({length:pages},(_,n)=>`<option value="${n}" ${page===n?'selected':''}>第 ${n*chunk+1}–${Math.min((n+1)*chunk,ids.length)} 题</option>`).join('')}
      </select>
      <input class="bs-input" id="sheet-number" type="number" inputmode="numeric" min="1" max="${ids.length}" placeholder="题号" aria-label="跳到第几题">
      <button type="button" class="pill-btn" id="sheet-direct">直达</button>
    </div>`:'';
    body.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12.5px;color:var(--ink2);flex-wrap:wrap;gap:6px;">
      <span>共 ${ids.length} 题</span>
      <button class="pill-btn" data-act="jump-next-todo">跳到下一未做</button>
    </div>
    ${renderSheetLegend()}
    ${bar}
    <div class="sheet-grid-modal" style="margin-top:8px;">
      ${ids.slice(start,paged?start+chunk:ids.length).map((id, offset) => {
        const i=start+offset,dm = getDotMeta(id);
        return `<button class="s-dot ${dm.cls} ${dm.lastErr ? 'last-err' : ''} ${i === curIdx ? 'cur' : ''}" data-act="jump-idx" data-val="${i}">${i + 1}</button>`;
      }).join('')}
    </div>`;
    if(!paged)return;
    body.scrollTop=0;
    body.querySelector('#sheet-page').onchange=e=>{
      renderSheetModal(+e.target.value);
      body.querySelector('#sheet-page').focus({preventScroll:true});
    };
    const input=body.querySelector('#sheet-number');
    function jump(){
      const n=Number(input.value);
      input.setCustomValidity(Number.isInteger(n)&&n>=1&&n<=ids.length?'':'请输入 1 到 '+ids.length+' 之间的整数');
      if(!input.reportValidity())return;
      renderSheetModal(Math.floor((n-1)/chunk));
      body.querySelector('[data-act="jump-idx"][data-val="'+(n-1)+'"]').click();
    }
    input.oninput=()=>input.setCustomValidity('');
    input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();jump()}};
    body.querySelector('#sheet-direct').onclick=jump;
  }

  function pushRecentSearch(rawKw) {
    const kw = String(rawKw || '').trim();
    if (!kw || kw.length < 1) return;
    const prev = Array.isArray(rt.prefs.recentSearches) ? rt.prefs.recentSearches : [];
    const next = [kw].concat(prev.filter(x => x !== kw)).slice(0, 6);
    rt.prefs.recentSearches = next;
    store.saveGlobalPrefs(rt.prefs).catch(() => {});
  }

  function renderSearchModal() {
    const resEl = document.getElementById('search-results');
    const scopeSeg = document.getElementById('seg-search-scope');
    if (scopeSeg) setSegActiveInPlace(scopeSeg, rt.searchScope === 'all' ? 'all' : 'current', false);
    const inp = document.getElementById('global-search-input');
    if (inp) {
      inp.placeholder = rt.searchScope === 'all'
        ? '输入关键词跨全部可见专业课题库检索…'
        : '输入关键词搜索当前课程题库与口诀…';
    }
    const kw = (rt.searchKw || '').trim();
    const fileBox=document.getElementById('search-files');
    if(fileBox){
      fileBox.replaceChildren();
      if(kw){
        const fileHits=(rt.fileSearch||[]).filter(f=>typeof f.name==='string'&&f.name.toLowerCase().includes(kw.toLowerCase())).slice(0,6);
        for(const file of fileHits){
          const btn=document.createElement('button');btn.type='button';btn.className='search-hit';
          btn.textContent='资料 · '+file.name;btn.dataset.act='library-home';btn.dataset.val=file.cid;btn.dataset.file=file.id;fileBox.append(btn);
        }
      }
    }
    if (!kw) {
      const recents = Array.isArray(rt.prefs.recentSearches) ? rt.prefs.recentSearches : [];
      const recentHtml = recents.length > 0
        ? `<div style="margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span class="panel-h" style="margin:0;">最近搜索</span>
              <button style="font-size:11.5px;color:var(--ink3);" data-act="clear-recent-searches">清空</button>
            </div>
            <div class="chip-row">${recents.map(r => `<button class="chip" data-act="pick-recent-search" data-val="${esc(r)}">${esc(r)}</button>`).join('')}</div>
          </div>`
        : '';
      resEl.innerHTML = `${recentHtml}<div style="text-align:center;color:var(--ink3);padding:22px 12px;font-size:13px;">${rt.searchScope === 'all' ? '跨全部可见课程题库与当前速查表联合检索' : '输入关键词检索当前课程选择题、判断题、抽背与速查勘误表'}</div>`;
      return;
    }

    if (rt.searchScope === 'all') {
      const curCid = (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || '';
      const curSearch = rt.idx ? engine.globalSearch(rt.idx, rt.progress, kw, 30) : { questions: [], cheatHits: [] };
      const allQHits = curSearch.questions.map(h => Object.assign({}, h, {
        courseId: curCid,
        courseTitle: (rt.course && rt.course.courseMeta && rt.course.courseMeta.title) || curCid
      }));
      rt.courseSearchCache.forEach((entry, cid) => {
        if (!entry || !entry.idx || cid === curCid) return;
        const sub = engine.globalSearch(entry.idx, null, kw, 20);
        sub.questions.forEach(h => {
          if (allQHits.length < 60) {
            allQHits.push(Object.assign({}, h, { courseId: cid, courseTitle: entry.title || cid }));
          }
        });
      });
      if (allQHits.length === 0 && curSearch.cheatHits.length === 0) {
        resEl.innerHTML = `<div style="text-align:center;color:var(--ink3);padding:24px;">跨全部可见课程未找到与「${esc(kw)}」相关的内容</div>`;
        return;
      }
      let html = '';
      if (curSearch.cheatHits.length > 0) {
        html += `<div class="panel-h">当前课速查口诀（${curSearch.cheatHits.length} 条）</div>`;
        html += curSearch.cheatHits.slice(0, 6).map(h => `<div class="search-hit" data-act="open-cheat-kw" data-val="${esc(kw)}">
          <div class="search-hit-hd"><span class="badge b-hot">${esc(h.sheetTitle)}</span></div>
          <div class="search-hit-body">${engine.highlightText(h.text, kw)}</div>
        </div>`).join('');
      }
      if (allQHits.length > 0) {
        html += `<div class="panel-h" style="margin-top:10px;">跨科题库命中（${allQHits.length} 题）</div>`;
        html += allQHits.map(h => `<div class="search-hit" data-act="jump-search-q" data-cid="${esc(h.courseId)}" data-id="${esc(h.id)}">
          <div class="search-hit-hd">
            <span class="badge ${h.courseId === curCid ? 'b-struct' : 'b-hot'}">${esc(h.courseTitle)}</span>
            <span class="badge b-diel">${esc(h.num)}</span>
            ${(h.topicName || h.source) ? `<span class="badge b-topic">${esc(h.topicName || h.source)}</span>` : ''}
          </div>
          <div class="search-hit-body">${engine.highlightText(h.snippet, kw)}</div>
        </div>`).join('');
      }
      resEl.innerHTML = html;
      return;
    }

    if (!rt.idx) {
      resEl.innerHTML = '<div style="text-align:center;color:var(--ink3);padding:24px;">当前未加载课程</div>';
      return;
    }
    const { questions, cheatHits } = engine.globalSearch(rt.idx, rt.progress, kw, 50);
    if (questions.length === 0 && cheatHits.length === 0) {
      resEl.innerHTML = `<div style="text-align:center;color:var(--ink3);padding:24px;">当前课未找到与「${esc(kw)}」相关的内容 · <button style="color:var(--accent);font-weight:650;" data-act="set-search-scope" data-val="all">试试跨全科搜索 ›</button></div>`;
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

  function renderAboutSerentyModal() {
    const body = document.getElementById('about-serenty-body');
    if (!body) return;
    if (aboutBrandTear) { aboutBrandTear.destroy(); aboutBrandTear = null; }
    body.innerHTML = `
      <div class="about-brand-tear-box">
        <div class="about-brand-tear" id="about-brand-tear-wrap" title="悬停或轻划体验相位撕裂 · 点击脉冲重组">
          <canvas class="brand-tear-canvas" aria-label="Serenty 交互品牌标志"></canvas>
        </div>
        <div style="font-size:11.5px;color:var(--ink3);line-height:1.45;flex:1;min-width:140px;">
          <b style="color:var(--ink2);display:block;font-size:12px;">v${esc(window.__APP_VERSION__ || '2.4.5')} · 固定签名与三端更新</b>
          悬停划过体验相位撕裂，轻点脉冲重组
        </div>
      </div>
      <div class="about-serenty-grid">
        <div class="about-meaning-card"><b>Seren</b><span>源自 Serendipity，寓意复习路上不期而遇的好运与豁然开朗。</span></div>
        <div class="about-meaning-card"><b>Ty</b><span>呼应幸运女神 Tyche，愿每一次临场判断都偏向准备充分的你。</span></div>
        <div class="about-meaning-card"><b>Serenity</b><span>从容与笃定，界面克制不喧哗，考前再紧也能静下心来。</span></div>
        <div class="about-meaning-card"><b>Certainty</b><span>十拿九稳的确定感，用错题连对与三段推导把运气变成实力。</span></div>
      </div>
      <div style="font-size:12px;color:var(--ink3);text-align:center;line-height:1.6;">
        作者：潇黎知府九日 · 本地优先 · 严格隔离 · 零追踪
      </div>`;
    const wrap = document.getElementById('about-brand-tear-wrap');
    if (wrap && UQ.particles && typeof UQ.particles.mountBrandTear === 'function') {
      requestAnimationFrame(() => {
        aboutBrandTear = UQ.particles.mountBrandTear(wrap, { isHero: true, onTap: () => triggerHaptic('jelly') });
      });
    }
  }

  function getUpdatePlatformLabel(st) {
    if (!st) return '离线网页';
    if (st.platform === 'windows-tauri') return st.installMode === 'nsis' ? 'Windows 安装版' : 'Windows 便携版';
    if (st.platform === 'android-webview') return 'Android 原生 APK';
    return '单文件离线网页';
  }

  function renderUpdateCardHtml(st) {
    const upd = UQ.updater;
    const u = st || (upd ? upd.getState() : { status: 'unsupported', currentVersion: window.__APP_VERSION__ || '3.0.0' });
    const platLabel = getUpdatePlatformLabel(u);
    const hasNew = u.status === 'available' || u.status === 'downloading' || u.status === 'verifying' || u.status === 'need_permission' || u.status === 'installing' || u.status === 'restarting';
    const isBusy = u.status === 'checking' || u.status === 'downloading' || u.status === 'verifying' || u.status === 'installing' || u.status === 'restarting';
    const skipped = (rt.prefs && rt.prefs.skippedUpdateVersion) || '';
    const isSkipped = u.remoteVersion && skipped === u.remoteVersion && u.status === 'available';

    let badgeHtml = '';
    if (u.status === 'checking') badgeHtml = '<span class="upd-pill">检查中…</span>';
    else if (u.status === 'up_to_date') badgeHtml = '<span class="upd-pill is-ok">已是最新</span>';
    else if (hasNew) badgeHtml = `<span class="upd-pill">发现 v${esc(u.remoteVersion || '新版')}</span>`;
    else if (u.status === 'error') badgeHtml = '<span class="upd-pill is-warn">检查失败</span>';

    const sizeTxt = (u.asset && u.asset.size && upd) ? ` · ${upd.formatBytesMB(u.asset.size)}` : '';
    const modeNote = (u.platform === 'windows-tauri' && u.installMode === 'portable' && !u.canWriteSelfDir)
      ? `<div class="upd-warn">当前便携版所在目录不可写，请移动到用户目录或点击「发布页」手动下载。</div>`
      : '';
    const sigWarn = u.signatureMismatch
      ? `<div class="upd-warn">检测到签名证书切换（如 debug 签名升至正式固定签名）。无法直接覆盖安装：请先导出整机备份，卸载旧版后再安装新版并恢复。</div>`
      : '';
    const skipNote = isSkipped ? `<div style="font-size:11.5px;color:var(--ink3);">你已跳过 v${esc(u.remoteVersion)} 的静默提醒，仍可在此随时更新。</div>` : '';
    const notesHtml = (hasNew && u.releaseNotes) ? `<div class="upd-notes">${esc(u.releaseNotes)}</div>` : '';
    const errHtml = u.errorMessage ? `<div class="upd-err">${esc(u.errorMessage)}</div>` : '';
    const sourceHtml = (u.usedMirror && u.manifestSource)
      ? `<div style="font-size:11px;color:var(--ink3);line-height:1.45;">更新源：GitHub Pages 备用镜像（GitHub 直连不可用时自动切换）</div>`
      : '';
    const unsupportedHtml = u.status === 'unsupported'
      ? `<div style="font-size:12px;color:var(--ink3);line-height:1.5;">当前为单文件离线 HTML，可直接前往发布页获取最新版或安装 Windows / Android 原生版享受一键更新。</div>`
      : '';

    let progHtml = '';
    if (u.status === 'downloading' || u.status === 'verifying' || u.status === 'installing' || u.status === 'restarting') {
      const p = u.progress || {};
      const pct = (typeof p.percent === 'number' && p.percent >= 0) ? Math.min(100, p.percent) : 32;
      const dlText = (p.totalBytes > 0 && upd)
        ? `${upd.formatBytesMB(p.downloadedBytes)} / ${upd.formatBytesMB(p.totalBytes)}`
        : (p.downloadedBytes > 0 && upd ? upd.formatBytesMB(p.downloadedBytes) : '');
      progHtml = `<div class="upd-prog-wrap">
        <div class="upd-prog-bar"><div class="upd-prog-fill" style="width:${pct}%;"></div></div>
        <div class="upd-prog-txt"><span>${esc(p.message || '正在处理更新…')}</span><span>${esc(dlText || (p.percent >= 0 ? pct + '%' : ''))}</span></div>
      </div>`;
    }

    const actions = [];
    if (u.status === 'downloading') {
      actions.push(`<button class="btn-soft" style="flex:1;height:34px;font-size:12.5px;" data-act="cancel-app-update">取消下载</button>`);
    } else if (u.status === 'need_permission') {
      actions.push(`<button class="btn-primary" style="flex:1.2;height:34px;font-size:12.5px;" data-act="open-update-perm">去授权安装权限</button>`);
      actions.push(`<button class="btn-soft" style="flex:1;height:34px;font-size:12.5px;" data-act="install-ready-apk">已授权，立即安装</button>`);
    } else if (u.status === 'available' && !u.signatureMismatch) {
      actions.push(`<button class="btn-primary" style="flex:1.3;height:34px;font-size:12.5px;" data-act="start-app-update" ${isBusy ? 'disabled' : ''}>立即更新（自动备份${esc(sizeTxt)}）</button>`);
      actions.push(`<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="skip-app-update">跳过</button>`);
    } else {
      actions.push(`<button class="btn-soft" style="flex:1;height:34px;font-size:12.5px;" data-act="check-app-update" ${isBusy ? 'disabled' : ''}>${u.status === 'checking' ? '正在检查…' : '检查更新'}</button>`);
    }
    actions.push(`<button class="btn-soft" data-act="library-home">资料库 · ZIP 迁移</button>`);
    actions.push(`<button class="btn-soft" data-act="restore-previous">导入前快照</button>`);
    actions.push('<button class="btn-soft" data-act="library-home">完整迁移与资料恢复</button>');
    actions.push(`<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="export-full-backup">导出整机备份（不含资料原件）</button>`);
    actions.push(`<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="trigger-import-prog">恢复备份</button>`);
    if (u.platform === 'web' || u.status === 'error' || u.signatureMismatch) {
      actions.push(`<button class="btn-soft" style="height:34px;font-size:12.5px;" data-act="open-release-page">发布页</button>`);
    }

    return `<div class="upd-card ${hasNew ? 'has-new' : ''}">
      <div class="upd-head">
        <div class="upd-ver-row"><span>v${esc(u.currentVersion || window.__APP_VERSION__ || '3.0.0')}</span><span style="font-weight:500;font-size:11.5px;color:var(--ink3);">· ${esc(platLabel)}</span></div>
        ${badgeHtml}
      </div>
      ${u.autoBackupAt ? `<div style="font-size:11px;color:var(--green);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span>已于 ${esc(fmtSyncTime(u.autoBackupAt))} 完成自动整机备份</span><button style="font-size:11px;color:var(--accent);font-weight:650;" data-act="restore-auto-backup">从此快照恢复</button></div>` : ''}
      ${modeNote}${sigWarn}${skipNote}${unsupportedHtml}${notesHtml}${progHtml}${errHtml}${sourceHtml}
      <div class="upd-actions">${actions.join('')}</div>
    </div>`;
  }

  function renderUpdateModal() {
    const body = document.getElementById('update-modal-body');
    if (!body) return;
    body.innerHTML = renderUpdateCardHtml();
  }

  function syncUpdateBadges(st) {
    const u = st || (UQ.updater ? UQ.updater.getState() : null);
    const show = !!(u && u.hasUnreadBadge);
    document.querySelectorAll('button.tb-btn[data-open="settings-modal"], button.v2-btn[data-open="settings-modal"], button.rail-settings-btn[data-open="settings-modal"]').forEach(btn => {
      let dot = btn.querySelector('.upd-dot');
      if (show && !dot) {
        dot = document.createElement('span');
        dot.className = 'upd-dot';
        dot.setAttribute('aria-label', '发现新版本');
        btn.appendChild(dot);
      } else if (!show && dot) {
        dot.remove();
      }
    });
    const pBtn = document.getElementById('portal-update-btn');
    if (pBtn) {
      pBtn.hidden = !show;
      if (show) {
        pBtn.innerHTML = `${ic('download', 'ic-sm')}<span><span class="tool-lbl">新版 </span>v${esc(u.remoteVersion || '')}</span>`;
      } else {
        pBtn.innerHTML = '';
      }
    }
  }

  function refreshUpdateUi(st) {
    syncUpdateBadges(st);
    const slot = document.getElementById('settings-update-slot');
    if (slot) slot.innerHTML = renderUpdateCardHtml(st);
    const m = document.getElementById('update-modal');
    if (m && m.classList.contains('open')) renderUpdateModal();
  }

  // Drafts live only for the lifetime of this settings session.
  let settingsSession = null;
  function publicAiConfig(cfg) {
    const { apiKey, ...safe } = cfg;
    return safe;
  }
  function beginSettings() {
    const root = document.getElementById('settings-modal');
    const saved = aiClient ? aiClient.getConfig() : rt.aiCfg;
    settingsSession = { root, owner: settingsOwner || document.activeElement, positions: new Map(),
      page: 'set-sec-pref', provider: saved.provider, drafts: new Map(), pending: false };
    settingsOwner = null;
    if (!aiClient) return;
    rt.aiCfg = publicAiConfig(saved);
    const key = root.querySelector('#ai-api-key');
    key.removeAttribute('value');
    const url = root.querySelector('#ai-base-url');
    const model = root.querySelector('#ai-model-name');
    const s = settingsSession;
    s.fields = { baseUrl: url, model, apiKey: key };
    for (const [name, input] of Object.entries(s.fields)) {
      input.addEventListener('input', () => {
        const d = s.drafts.get(s.provider);
        if (name === 'baseUrl' && input.value.trim().replace(/\/+$/, '') !== d.baseUrl.trim().replace(/\/+$/, '') && key.value) {
          d.apiKey = key.value = '';
          maskSecret(s);
          d.message = '地址已变更，请为新地址重新填写 Key。';
        } else d.message = '';
        d[name] = input.value;
        d.ok = false;
        d.token = null;
        paintAiStatus(s);
      });
    }
    switchProfile(s, s.provider);
  }
  function maskSecret(s) {
    if (!s.fields) return;
    s.fields.apiKey.type = 'password';
    const eye = s.root.querySelector('[data-act="ai-toggle-show-key"]');
    eye.title = '显示 Key';
    eye.setAttribute('aria-pressed', 'false');
    eye.innerHTML = ic('eye', 'ic-sm');
  }
  function paintAiStatus(s) {
    if (s !== settingsSession) return;
    const d = s.drafts.get(s.provider), root = s.root;
    const active = aiClient.getConfig();
    const status = root.querySelector('.ai-status-pill');
    status.classList.toggle('is-ready', isAiReady());
    status.textContent = !active.enabled ? '已关闭' : isAiReady() ? '使用中 · ' + aiClient.getProviderLabel(active) : '未配置';
    root.querySelector('[data-act="ai-toggle-enabled"]').setAttribute('aria-pressed', String(active.enabled));
    const msg = root.querySelector('.ai-test-msg');
    msg.textContent = d.message || '';
    msg.hidden = !d.message;
    msg.className = 'ai-test-msg ' + (d.ok ? 'is-ok' : 'is-bad');
    const test = root.querySelector('[data-act="ai-test-conn"]');
    test.textContent = d.token ? '测试中…' : '测试连通';
    test.disabled = !!d.token || s.pending;
    for (const b of root.querySelectorAll('[data-act="ai-save-cfg"],[data-act="ai-clear-key"],[data-act="ai-toggle-enabled"]')) b.disabled = s.pending;
  }
  function switchProfile(s, id) {
    if (!Object.prototype.hasOwnProperty.call(aiClient.PRESETS, id)) return;
    if (s.drafts.has(s.provider)) {
      const prev = s.drafts.get(s.provider);
      for (const [name, input] of Object.entries(s.fields)) prev[name] = input.value;
    }
    if (!s.drafts.has(id)) s.drafts.set(id, aiClient.profile(id));
    s.provider = id;
    const d = s.drafts.get(id), preset = aiClient.PRESETS[id];
    maskSecret(s);
    for (const [name, input] of Object.entries(s.fields)) input.value = d[name];
    s.fields.baseUrl.placeholder = preset.baseUrl || 'https://…/v1';
    s.fields.model.placeholder = preset.model || '模型名称';
    s.root.querySelector('.ai-preset-note').textContent = preset.note + (window.__QUIZ_BRIDGE__?.platform === 'android-webview' ? '（Android 端强制 HTTPS）' : '');
    setSegActiveInPlace(s.root.querySelector('#seg-ai-provider'), id, true);
    paintAiStatus(s);
  }
  async function settingsAiAction(act, val, el) {
    const s = settingsSession;
    if (!s || !s.fields) return;
    const id = s.provider, d = s.drafts.get(id), key = s.fields.apiKey;
    if (act === 'ai-set-provider') {
      const body = s.root.querySelector('#settings-body'), top = body.scrollTop;
      switchProfile(s, val);
      el.focus({preventScroll:true});
      body.scrollTop = top;
      return;
    }
    if (act === 'ai-toggle-show-key') {
      if (key.type === 'text') maskSecret(s);
      else {
        key.type = 'text'; el.title = '隐藏 Key'; el.innerHTML = ic('eyeOff', 'ic-sm');
        el.setAttribute('aria-pressed','true');
      }
      return;
    }
    if (s.pending) return;
    const cfg = { provider: id, enabled: aiClient.getConfig().enabled };
    for (const [name, input] of Object.entries(s.fields)) cfg[name] = input.value.trim();
    maskSecret(s);
    if (act === 'ai-save-cfg' || act === 'ai-test-conn') {
      const v = aiClient.validateEndpoint(cfg.baseUrl);
      if (!v.ok || !cfg.model || /[?#]/.test(cfg.baseUrl) || new URL(cfg.baseUrl).username || new URL(cfg.baseUrl).password) {
        d.ok = false; d.message = !v.ok ? v.error : !cfg.model ? '请填写模型名称' : '请使用不含凭据、查询参数或片段的接口地址。';
        paintAiStatus(s); return;
      }
      if (cfg.apiKey && cfg.apiKey === d.apiKey.trim() && cfg.baseUrl !== d.baseUrl.trim()) {
        d.ok = false; d.message = '地址已更改，请重新填写 Key。'; d.apiKey = key.value = ''; paintAiStatus(s); return;
      }
    }
    if (act === 'ai-test-conn') {
      const token = d.token = {};
      d.message = ''; paintAiStatus(s);
      const result = await aiClient.testConnection({ ...cfg, enabled: true }).catch(() => ({ok:false}));
      if (s !== settingsSession || token !== d.token) return;
      d.token = null; d.ok = result.ok;
      d.message = result.ok ? '连通成功（' + result.latencyMs + ' ms）' : '连接失败，请检查地址、模型、Key 和网络。';
      paintAiStatus(s); return;
    }
    if (act === 'ai-clear-key') {
      if (!await UQ.controls.confirm('清空 ' + aiClient.PRESETS[id].label + ' 的本机 Key 和本次输入？其他底座不受影响。')) return;
      if (s !== settingsSession || s.provider !== id) return;
    }
    s.pending = true; d.token = null; paintAiStatus(s);
    for (const input of Object.values(s.fields)) input.readOnly = true;
    try {
      if (act === 'ai-toggle-enabled') {
        triggerHaptic('toggle');
        const saved = aiClient.getConfig();
        await aiClient.saveConfig({...saved, enabled: !saved.enabled});
        d.message = saved.enabled ? '已关闭 AI 辅助。' : '已开启 AI 辅助。';
      } else if (act === 'ai-clear-key') {
        await aiClient.clearKey(id);
        d.apiKey = '';
        if (s === settingsSession && id === s.provider) key.value = '';
        d.message = '已清空当前底座的 Key。';
      } else {
        await aiClient.saveConfig(cfg);
        d.message = '已保存 ' + aiClient.PRESETS[id].label + ' 配置。';
      }
      rt.aiCfg = publicAiConfig(aiClient.getConfig());
      d.ok = true;
    } catch (_) {
      d.ok = false; d.message = '无法写入本机存储，原配置未更改。';
      return;
    } finally {
      s.pending = false;
      for (const input of Object.values(s.fields)) input.readOnly = false;
      paintAiStatus(s);
    }
    renderAll();
    if (rt.space === 'today') renderTodayView();
  }

  let settingsOwner = null;
  const compactSettings = matchMedia('(max-width: 959px)');
  function setupSettingsPages() {
    const s = settingsSession, root = s.root, body = root.querySelector('#settings-body');
    const header = root.querySelector('.modal-hd'), title = header.querySelector('.modal-title');
    let back = header.querySelector('.settings-back');
    if (!back) {
      back = document.createElement('button'); back.className = 'settings-back btn-soft';
      back.textContent = '‹ 返回'; back.setAttribute('aria-label','返回设置');
      back.onclick = () => settingsBack();
      header.prepend(back);
    }
    const nav = document.createElement('nav'); nav.className = 'settings-groups';
    nav.setAttribute('aria-label','设置分组');
    for (const [id,label,sub] of [['ai','AI 底座','服务商、模型与本机 Key'],['motion','交互与动效','动画、触感与声音'],['data','数据与备份','更新、迁移、恢复与打印']]) {
      const link = document.createElement('button');
      link.dataset.group = 'set-sec-' + id;
      link.setAttribute('aria-controls', link.dataset.group);
      link.innerHTML = '<span><b>' + label + '</b><small>' + sub + '</small></span><span aria-hidden="true">›</span>';
      link.onclick = () => changeSettingsPage(link.dataset.group);
      if (id === 'data') {
        const info = store.getBackendInfo();
        link.querySelector('small').textContent = '更新、恢复与打印 · ' + info.backend + ' · v' + (window.__APP_VERSION__ || '3.2.1');
      }
      nav.append(link);
    }
    body.prepend(nav);
    s.title = title; s.back = back; s.body = body;
    s.desktopTitle = '设置 · 备份 · 打印';
    const transition = body.querySelector('[data-motion-pref="burnMode"]').closest('.switch-row');
    const originalNext = transition.nextElementSibling;
    function placeTransition() {
      if (compactSettings.matches) body.querySelector('#set-sec-motion .panel-h').after(transition);
      else originalNext.before(transition);
    }
    placeTransition();
    s.resize = () => {
      placeTransition();
      const seg = body.querySelector('#seg-settings-anchor');
      const id = seg.dataset.activeSec || 'set-sec-pref';
      if (compactSettings.matches) { changeSettingsPage(id, true); maskSecret(s); }
      else {
        delete root.dataset.page;
        title.textContent = s.desktopTitle;
        syncAllSegThumbs(body,false);
        const section = body.querySelector('#'+s.page);
        body.scrollTop = Math.max(0, section.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 64);
      }
    };
    compactSettings.addEventListener('change', s.resize);
    if (compactSettings.matches) changeSettingsPage(s.page,true);
    else title.textContent = s.desktopTitle;
    requestAnimationFrame(()=>{if(s===settingsSession)root.querySelector('.modal-close').focus({preventScroll:true})});
  }
  function changeSettingsPage(id,initial=false) {
    const s = settingsSession;
    if (!s || !compactSettings.matches || !s.body.querySelector('#'+id)) return;
    const {root, body, title, back} = s, prev = s.page, home = id === 'set-sec-pref';
    if (!initial) s.positions.set(prev, body.scrollTop);
    if (prev === 'set-sec-ai') maskSecret(s);
    root.dataset.page = s.page = id;
    title.textContent = home ? '设置' : body.querySelector('[data-group="'+id+'"] b').textContent;
    const seg = body.querySelector('#seg-settings-anchor');
    seg.dataset.activeSec = id;
    setSegActiveInPlace(seg,id,false);
    syncAllSegThumbs(body,false);
    body.scrollTop = s.positions.get(id) || 0;
    if (initial) return;
    const target = home ? body.querySelector('[data-group="'+prev+'"]') : back;
    target?.focus({preventScroll:true});
    const motion = document.documentElement.dataset.uiMotion;
    if (body.animate && motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.animation?.cancel();
      s.animation = body.animate([{opacity:.65,transform:'translateX('+(motion==='lite'?0:home?-18:18)+'px)'},{opacity:1,transform:'none'}],
        {duration:motion==='lite'?180:220,easing:'cubic-bezier(.2,.7,.3,1)'});
    }
  }
  function settingsBack() {
    const s = settingsSession;
    if (!s || !compactSettings.matches || s.page === 'set-sec-pref' || !s.root.classList.contains('open')) return false;
    if (document.querySelector('.modal-mask.open:not(#settings-modal),.lb-mask.open,dialog[open]')) return false;
    changeSettingsPage('set-sec-pref');
    return true;
  }
  function endSettings() {
    cancelSettingsScroll();
    const s = settingsSession;
    if (!s) return;
    settingsSession = null;
    compactSettings.removeEventListener('change',s.resize);
    s.animation?.cancel();
    maskSecret(s);
    if (s.fields) s.fields.apiKey.value = '';
    s.drafts.clear();
    delete s.root.dataset.page;
    s.body.replaceChildren();
    requestAnimationFrame(()=>{
      if (settingsSession || document.querySelector('.modal-mask.open,dialog[open]')) return;
      const target = s.owner?.isConnected && s.owner.offsetWidth && !s.owner.closest("[inert]") ? s.owner :
        Array.from(document.querySelectorAll('.ws-tb-right [data-open="settings-modal"],.topbar [data-open="settings-modal"],.rail-settings-btn')).find(b=>b.offsetWidth&&!b.closest('[inert]')) || visibleToggle();
      target?.focus({preventScroll:true});
    });
  }

  function renderAiVaultSectionHtml() {
    const cfg = rt.aiCfg || (aiClient ? aiClient.getConfig() : { enabled: true, provider: 'deepseek', baseUrl: '', model: '', apiKey: '' });
    const ready = isAiReady();
    const presets = aiClient ? aiClient.PRESETS : {};
    const curPreset = presets[cfg.provider] || { note: '' };

    const isAnd = !!(window.__QUIZ_BRIDGE__ && window.__QUIZ_BRIDGE__.platform === 'android-webview');
    return `
      <div class="panel-sec" id="set-sec-ai">
        <div class="panel-h" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span>AI 底座</span>
          <span class="ai-status-pill ${ready ? 'is-ready' : ''}">${ready ? `已就绪 · ${esc(aiClient.getProviderLabel(cfg))}` : '未配置 · 零干扰纯复制'}</span>
        </div>
        <div class="ai-vault-card">
          <div class="switch-row" style="padding-top:0;">
            <div class="sw-txt"><b>启用 AI 私教与辅助拆解</b><small>未配 Key 时 100% 保持原双模秒复制，绝不弹报错</small></div>
            <button class="toggle-btn" aria-label="启用 AI 私教与辅助拆解" data-act="ai-toggle-enabled" aria-pressed="${cfg.enabled !== false}"></button>
          </div>
          <div class="tier-seg" id="seg-ai-provider" style="width:100%;">
            ${['deepseek', 'qwen', 'kimi', 'custom'].map(pid => `<button style="flex:1;" class="${cfg.provider === pid ? 'on' : ''}" data-act="ai-set-provider" data-val="${pid}">${esc((presets[pid] && presets[pid].label) || pid)}</button>`).join('')}
          </div>
          <div class="ai-preset-note">${esc(curPreset.note || '')}${isAnd ? '（Android 端强制 HTTPS）' : ''}</div>
          <div class="bs-field" style="margin-bottom:0;">
            <label for="ai-base-url">API Base URL</label>
            <input id="ai-base-url" class="bs-input" type="url" data-no-trail="1" autocomplete="off" placeholder="https://api.deepseek.com/v1" value="${esc(cfg.baseUrl || '')}" />
          </div>
          <div class="bs-field" style="margin-bottom:0;">
            <label for="ai-model-name">模型名称</label>
            <input id="ai-model-name" class="bs-input" type="text" data-no-trail="1" autocomplete="off" placeholder="deepseek-chat" value="${esc(cfg.model || '')}" />
          </div>
          <div class="bs-field" style="margin-bottom:0;">
            <label for="ai-api-key">API Key（${window.__QUIZ_BRIDGE__?.aiVaultSet ? "本机保险箱" : "浏览器本地存储，未加密"} · 不随备份导出）</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input id="ai-api-key" class="bs-input" style="flex:1;" type="password" data-no-trail="1" autocomplete="off" spellcheck="false" placeholder="填写当前服务商的 Key"  />
              <button type="button" class="btn-soft" style="height:34px;padding:0 10px;" data-act="ai-toggle-show-key" title="显示 Key" aria-label="切换 Key 可见性">${ic('eye', 'ic-sm')}</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-primary" style="flex:1.2;height:34px;font-size:12.5px;" data-act="ai-save-cfg">保存配置</button>
            <button type="button" class="btn-soft" style="flex:1;height:34px;font-size:12.5px;" data-act="ai-test-conn">测试连通</button>
          <button type="button" class="btn-soft" style="height:34px;font-size:12.5px;color:var(--red);" data-act="ai-clear-key">清空 Key</button>
          </div>
          <div class="ai-test-msg" role="status" hidden></div>
        </div>
      </div>`;
  }

  function renderSettingsModal() {
    const body = document.getElementById('settings-body');
    const backend = store.getBackendInfo();
    const st = rt.validation ? rt.validation.stats : {};
    const code = rt.progress ? merge.encodeProgressCode(rt.progress) : '';

    body.innerHTML = `
      <div class="settings-anchor-bar">
        <div class="tier-seg" id="seg-settings-anchor" style="width:100%;">
          <button style="flex:1;" class="on" data-act="settings-jump-sec" data-val="set-sec-pref">偏好</button>
          <button style="flex:1;" data-act="settings-jump-sec" data-val="set-sec-ai">AI 底座</button>
          <button style="flex:1;" data-act="settings-jump-sec" data-val="set-sec-motion">动效</button>
          <button style="flex:1;" data-act="settings-jump-sec" data-val="set-sec-data">数据</button>
        </div>
      </div>
      <div class="panel-sec" id="set-sec-pref">
        <div class="panel-h">阅读与工作台偏好</div>
        <div class="switch-row">
          <div class="sw-txt"><b>适用校园模式</b><small>切换后持久固定，无需每次重选</small></div>
          <div class="tier-seg" id="seg-pref-campus">
            <button class="${isHrbustMode() ? 'on' : ''}" data-act="set-campus-mode" data-val="hrbust">哈理工</button>
            <button class="${!isHrbustMode() ? 'on' : ''}" data-act="set-campus-mode" data-val="generic">通用高校</button>
          </div>
        </div>
        <div class="switch-row" id="pref-school-name-row" style="gap:8px;" ${isHrbustMode() ? 'hidden' : ''}>
          <div class="sw-txt"><b>学校 / 抬头名称</b><small>选填，显示于门户顶栏状态胶囊</small></div>
          <input id="pref-school-name" class="bs-input" type="text" style="width:150px;height:30px;font-size:12.5px;" placeholder="通用高校" value="${esc(rt.prefs.schoolName || '')}" />
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>跟随系统外观</b><small>手动切换日夜会关闭跟随</small></div>
          <button class="toggle-btn" aria-label="跟随系统外观" data-act="follow-system" aria-pressed="${!!rt.prefs.followSystem}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>夜间护眼模式</b><small>暖炭暗底，原图保留柔和纸底不反色</small></div>
          <button class="toggle-btn" aria-label="夜间护眼模式" data-act="toggle-theme" aria-pressed="${rt.prefs.theme === 'dark'}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>宽屏固定刷题导航</b><small>窗口宽度达到 1360 px 时，侧栏与答题卡并排</small></div>
          <button class="toggle-btn" aria-label="宽屏固定刷题导航" data-act="pin-study-rail" aria-pressed="${!!rt.prefs.pinStudyRail}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>日夜转场</b><small>仅调整焰边，保留晶格光轨</small></div>
          <select aria-label="日夜转场效果" class="bs-input" style="width:auto" data-motion-pref="burnMode">${[['auto','自适应'],['lite','轻量'],['off','关闭']].map(([v,l])=>`<option value="${v}" ${rt.prefs.burnMode===v?'selected':''}>${l}</option>`).join('')}</select>
          <select aria-label="转场时长" class="bs-input" style="width:auto" data-motion-pref="burnDuration">${[650,1000,1420,1800].map(v=>`<option value="${v}" ${(Number(rt.prefs.burnDuration)||1420)===v?'selected':''}>${v/1000} 秒</option>`).join('')}</select>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>题干字体风格</b><small>书卷衬线沉浸阅读，无衬线更紧凑</small></div>
          <div class="tier-seg" id="seg-pref-font">
            <button class="${rt.prefs.fontStyle !== 'sans' ? 'on' : ''}" data-act="set-font-style" data-val="serif">衬线</button>
            <button class="${rt.prefs.fontStyle === 'sans' ? 'on' : ''}" data-act="set-font-style" data-val="sans">无衬线</button>
          </div>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>阅读字号大小</b><small>兼顾 2K 最大化宽屏与睡前手机阅读</small></div>
          <div class="tier-seg" id="seg-pref-size">
            <button class="${rt.prefs.fontSize === 'compact' ? 'on' : ''}" data-act="set-font-size" data-val="compact">紧凑</button>
            <button class="${!rt.prefs.fontSize || rt.prefs.fontSize === 'normal' ? 'on' : ''}" data-act="set-font-size" data-val="normal">标准</button>
            <button class="${rt.prefs.fontSize === 'large' ? 'on' : ''}" data-act="set-font-size" data-val="large">舒展</button>
          </div>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>默认解析档位</b><small>一刷推荐教学，二刷推荐简答</small></div>
          <div class="tier-seg" id="seg-pref-exp">
            <button class="${rt.prefs.defaultExpMode === 'brief' ? 'on' : ''}" data-act="set-default-exp" data-val="brief">简答</button>
            <button class="${rt.prefs.defaultExpMode === 'teach' ? 'on' : ''}" data-act="set-default-exp" data-val="teach">教学</button>
          </div>
        </div>
      </div>

      ${renderAiVaultSectionHtml()}

      <div class="panel-sec" id="set-sec-motion">
        <div class="panel-h">交互、动效与彩蛋</div>
        <div class="switch-row">
          <div class="sw-txt"><b>精密光轨晶格背景</b><small>44px 缓存微栅与微光脉冲，关闭则绝对纯色</small></div>
          <button class="toggle-btn" aria-label="精密光轨晶格背景" data-act="toggle-ambient-bg" aria-pressed="${rt.prefs.ambientBgEnabled !== false}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>打字轻微拖影动效</b><small>命令栏、搜索栏落字轻残影与微光拖尾（密码框屏蔽）</small></div>
          <button class="toggle-btn" aria-label="打字轻微拖影动效" data-act="toggle-typing-trail" aria-pressed="${rt.prefs.typingTrailEnabled !== false}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>触感微震反馈</b><small>移动端切开关、点图标与答题时轻震（仅支持设备）</small></div>
          <button class="toggle-btn" aria-label="触感微震反馈" data-act="toggle-haptic" aria-pressed="${rt.prefs.hapticEnabled !== false}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>示波点阵晶化开屏</b><small>锁相扫描与 4K 矢量徽章晶化，轻触跳过</small></div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="btn-soft" style="height:28px;font-size:11.5px;padding:0 10px;" data-act="replay-splash">重播</button>
            <button class="toggle-btn" aria-label="示波点阵晶化开屏" data-act="toggle-splash" aria-pressed="${rt.prefs.splashEnabled !== false}"></button>
          </div>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>专注星仪屏保</b><small>番茄钟 + ${isHrbustMode() ? '电工公式' : '学术符号'}轨道（按需开启零耗电）</small></div>
          <button class="btn-soft" style="height:28px;font-size:11.5px;padding:0 10px;" data-act="open-focus">${ic('focus', 'ic-sm')}开启</button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>刷题交互粒子</b><small>答对消散、连对火星与星尘反馈</small></div>
          <button class="toggle-btn" aria-label="刷题交互粒子" data-act="toggle-particles" aria-pressed="${rt.prefs.particlesEnabled !== false}"></button>
        </div>
        ${(() => {
          const eggs = getUnlockedEggEntries(rt.progress);
          if (eggs.length === 0) return '';
          const kingCount = eggs.filter(eg => eg.variant === 'king').length;
          return `<div class="switch-row" style="flex-wrap:wrap;">
            <div class="sw-txt"><b>已解锁题型彩蛋${kingCount >= 2 ? ` · 做题王 ×${kingCount}` : ''}</b><small>答完全部某类题型 &gt;90% 做题王 / &lt;60% 做题蛆</small></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${eggs.map(eg => `<button class="egg-trophy-btn ${eg.variant === 'grub' ? 'is-grub' : ''}" data-act="replay-tab-egg" data-val="${esc(eg.tabId)}" data-variant="${eg.variant}">${eg.variant === 'grub' ? '🐛' : '🏆'} ${esc(eg.label)}${eg.variant === 'grub' ? '蛆' : '王'}</button>`).join('')}
            </div>
          </div>`;
        })()}
        <div class="switch-row">
          <div class="sw-txt"><b>答题轻音效</b><small>答对/答错柔和木琴提示音（默认静音）</small></div>
          <button class="toggle-btn" aria-label="答题轻音效" data-act="toggle-sound" aria-pressed="${!!rt.prefs.soundEnabled}"></button>
        </div>
        <div class="switch-row">
          <div class="sw-txt"><b>快捷键速查表（?）</b><small>PC 端全键盘飙车刷题流</small></div>
          <button class="btn-soft" style="height:30px;font-size:12px;" data-open="shortcut-modal">查看</button>
        </div>
      </div>

      <div class="panel-sec" id="set-sec-data">
        <div class="panel-h">应用更新与整机备份</div>
        <div id="settings-update-slot" style="margin-bottom:12px;">${renderUpdateCardHtml()}</div>
        <div class="panel-h">当前课程质检摘要</div>
        <div style="padding:10px 12px;border-radius:10px;background:var(--surface2);font-size:12.5px;line-height:1.7;border:1px solid var(--card-border);">
          <div>存储引擎：<strong>${esc(backend.backend)}</strong> · 版本：<strong>v${esc(window.__APP_VERSION__ || '3.0.0')}</strong></div>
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
          <button class="btn-soft" style="flex:1;" data-act="export-prog-json" ${rt.course ? '' : 'disabled'}>${ic('download', 'ic-sm')}导出 progress.json</button>
          <button class="btn-soft" style="flex:1;" data-act="trigger-import-prog" ${rt.course ? '' : 'disabled'}>${ic('upload', 'ic-sm')}导入 JSON（合并）</button>
        </div>
        <div style="font-size:12px;color:var(--ink3);margin-bottom:4px;">进度码（兼容 <code>UQZ1:</code> / <code>HVI1:</code> / <code>PS1:</code> / <code>EM1:</code>，防跨课串导）</div>
        <textarea class="code-area" id="backup-out" readonly>${esc(code)}</textarea>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button class="btn-primary" style="height:34px;font-size:12.5px;" data-act="copy-code" ${rt.course ? '' : 'disabled'}>复制当前进度码</button>
        </div>
        <textarea class="code-area" id="backup-in" style="margin-top:10px;" placeholder="粘贴 UQZ1: / HVI1: / PS1: / EM1: 进度码"></textarea>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap;">
          <div class="tier-seg" id="seg-pref-merge">
            <button class="${rt.mergeMode === 'smart' ? 'on' : ''}" data-act="set-merge-mode" data-val="smart">智能合并</button>
            <button class="${rt.mergeMode === 'overwrite' ? 'on' : ''}" data-act="set-merge-mode" data-val="overwrite">完全覆盖</button>
          </div>
          <button class="btn-primary" style="height:34px;font-size:12.5px;" data-act="import-code" ${rt.course ? '' : 'disabled'}>恢复进度</button>
        </div>
      </div>

      <div class="panel-sec">
        <div class="panel-h">打印、导出与危险操作</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <button class="btn-soft" style="flex:1;" data-act="print-wrongbook" ${rt.course ? '' : 'disabled'}>${ic('printer', 'ic-sm')}错题打印预览</button>
          <button class="btn-soft" style="flex:1;" data-act="print-a4-rescue" ${rt.course ? '' : 'disabled'}>${ic('printer', 'ic-sm')}A4 一页纸速查</button>
          <button class="btn-soft" style="flex:1;" data-act="export-wrong-md" ${rt.course ? '' : 'disabled'}>${ic('download', 'ic-sm')}导出错题 Markdown</button>
        </div>
        <button class="btn-danger-full" data-act="reset-all-progress" ${rt.course ? '' : 'disabled'}>${ic('trash', 'ic-sm')}清空当前课程全部进度并换序</button>
      </div>
      <div class="settings-credit">
        <button class="settings-credit-btn" data-act="open-about-serenty" title="查看 Serenty 品牌寓意">
          <span class="sc-mark">${brandLogoSvg()}</span>
          <span>Serenty · 作者：潇黎知府九日</span>
          <span style="opacity:.65;">寓意 ›</span>
        </button>
      </div>`;
    body.scrollTop = 0;
    cancelSettingsScroll();
    const anchorSeg = body.querySelector('#seg-settings-anchor');
    if (anchorSeg) anchorSeg.dataset.activeSec = 'set-sec-pref';
    beginSettings();
    setupSettingsPages();
    syncAllSegThumbs(body, false);
  }

  // ===== Open / Close Modals (iOS Safari scroll-lock without bleed or jump) =====
  // The list and toolbar share the mobile workbench. A preview never locks the page.
  const wbPanel = document.getElementById('workbench-drawer');
  const wbBox = wbPanel.querySelector('.modal-box');
  const wbSheet = document.getElementById('sheet-modal');
  const wbButton = () => document.querySelector('[data-open="workbench-drawer"]');
  let listDrag = null, wbReturn = null, sheetReturn = null;

  function syncWorkbenchFocus() {
    const open = wbPanel.classList.contains('open');
    const nested = open && wbSheet.classList.contains('open');
    if (!open && !wbReturn) return;
    const button = wbButton();
    button?.setAttribute('aria-expanded', String(open));
    wbPanel.inert = nested;
    if (!open) {
      const dest = wbReturn;
      sheetReturn = wbReturn = null;
      if (!document.querySelector('.modal-mask.open,.lb-mask.open')) {
        (dest?.isConnected && dest.offsetWidth ? dest : button)?.focus({preventScroll:true});
      }
    } else if (!wbReturn) {
      wbReturn = button || document.activeElement;
      wbPanel.querySelector('[data-close]')?.focus({preventScroll:true});
    } else if (nested && !sheetReturn) {
      sheetReturn = wbPanel.querySelector('[data-open="sheet-modal"]') || wbPanel.querySelector('[data-close]');
      wbSheet.querySelector('[data-close]')?.focus({preventScroll:true});
    } else if (!nested && sheetReturn) {
      sheetReturn.focus({preventScroll:true});
      sheetReturn = null;
    }
  }

  function listSwipeAllowed(open) {
    return rt.space === 'study' && rt.prefs.viewMode === 'list' && !rt.mock &&
      !rt.navDrawerOpen && !rt.focusOpen && !railGesture && !rt.zenMode &&
      (open || (innerWidth < 1024 && rt.lastRenderedIds?.length)) &&
      open === wbPanel.classList.contains('open') && window.getSelection()?.isCollapsed &&
      !document.querySelector('dialog[open],.modal-mask.open:not(#workbench-drawer),.lb-mask.open,.course-pop');
  }

  function endListDrag(e) {
    const s = listDrag;
    if (!s) return;
    listDrag = null;
    document.removeEventListener('touchmove', moveListDrag, true);
    if (!s.drag) return;
    const t = e?.changedTouches?.[0];
    if (t && !e.touches.length && t.identifier === s.id && s.target.isConnected && listSwipeAllowed(s.open)) {
      const travel = (t.clientX - s.x) * (s.open ? -1 : 1);
      if (travel >= Math.min(94, s.width * .28) && travel > Math.abs(t.clientY - s.y) * 1.6) {
        if (s.open) closeModal('workbench-drawer');
        else openModal('workbench-drawer');
      }
    }
    wbPanel.classList.remove('wb-tracking');
    wbPanel.style.removeProperty('--wb-offset');
    wbPanel.style.removeProperty('--wb-shade');
    if (!s.open) wbPanel.inert = false;
  }

  function moveListDrag(e) {
    const s = listDrag;
    if (!s) return;
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.identifier !== s.id || !e.cancelable ||
        !s.target.isConnected || !window.getSelection()?.isCollapsed) return endListDrag();
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    const travel = s.open ? -dx : dx;
    if (!s.drag) {
      if (Math.hypot(dx, dy) < 10) return;
      if (travel <= Math.abs(dy)*1.6 || performance.now()-s.time > 400 ||
          !listSwipeAllowed(s.open) || Math.abs(scrollY - s.scroll) > 2) return endListDrag();
      s.drag = true;
      if (!s.open) {
        wbPanel.inert = true;
        renderWorkbenchDrawer();
        document.getElementById('workbench-drawer-body').scrollTop = 0;
      }
      wbPanel.classList.add('wb-tracking');
    }
    e.preventDefault();
    const offset = Math.min(0, Math.max(-s.width, (s.open ? 0 : -s.width) + dx));
    wbPanel.style.setProperty('--wb-offset', offset+'px');
    wbPanel.style.setProperty('--wb-shade', String(.44*(1+offset/s.width)));
  }

  document.addEventListener('touchstart', e => {
    endListDrag();
    if (e.touches.length !== 1 || rt.space !== 'study' || rt.prefs.viewMode !== 'list') return;
    const el = e.target, open = wbPanel.classList.contains('open');
    if (open ? !wbBox.contains(el) : !el.closest('#study-cards-root .q-card')) return;
    const t = e.touches[0], x = t.clientX;
    if (x < 26 || x > innerWidth-26 || !listSwipeAllowed(open)) return;
    if (el.closest('input,textarea,select,[contenteditable],a,summary,table,pre,code,canvas,video,img,.img-frame,.ans-math,.katex,math,mjx-container,[role=slider],[draggable=true]')) return;
    if (!open && el.closest('button:not(.opt-btn),[role=button]')) return;
    for (let n=el; n && n!==document.body; n=n.parentElement) {
      if (n.scrollWidth > n.clientWidth+2 && /scroll|auto/.test(getComputedStyle(n).overflowX)) return;
    }
    listDrag = {target:el, id:t.identifier, x, y:t.clientY, open, time:performance.now(),
      scroll:scrollY, width:wbBox.offsetWidth, drag:false};
    document.addEventListener('touchmove', moveListDrag, {capture:true, passive:false});
  }, {capture:true, passive:true});
  document.addEventListener('touchend', endListDrag, true);
  for (const event of ['touchcancel','visibilitychange','selectionchange','contextmenu']) {
    document.addEventListener(event, () => {
      if (event !== 'selectionchange' || !window.getSelection()?.isCollapsed) endListDrag();
    }, true);
  }
  for (const event of ['blur','resize']) window.addEventListener(event, () => endListDrag());
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !wbReturn || document.querySelector('dialog[open],.modal-mask.open:not(#workbench-drawer,#sheet-modal)')) return;
    const root = sheetReturn ? wbSheet : wbPanel;
    const items = Array.from(root.querySelectorAll('button:enabled,input:enabled,select:enabled,[tabindex="0"]')).filter(el => el.offsetWidth);
    if (!items.length) return;
    if (!root.contains(document.activeElement) || document.activeElement === (e.shiftKey ? items[0] : items.at(-1))) {
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0]).focus();
    }
  });


  function syncBodyLock() {
    const any = !!document.querySelector('.modal-mask.open, .lb-mask.open');
    const rail=document.getElementById('app-rail');
    if(rail)syncRailAccess();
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
    syncWorkbenchFocus();
  }
  function openModal(id) {
    endListDrag();
    clearAutoNext();
    if(rt.navDrawerOpen)setNavDrawerOpen(false);
    if (id === 'filter-modal') renderFilterModal();
    else if (id === 'bookshelf-modal') renderBookshelfModal();
    else if (id === 'exam-modal') renderExamModal();
    else if (id === 'about-serenty-modal') renderAboutSerentyModal();
    else if (id === 'update-modal') renderUpdateModal();
    else if (id === 'campus-modal') {
      enterSpace('campus');
      return;
    }
    else if (id === 'cheat-modal') renderCheatModal();
    else if (id === 'sheet-modal') renderSheetModal();
    else if (id === 'workbench-drawer' && !wbPanel.classList.contains('wb-tracking')) {
      renderWorkbenchDrawer();
      document.getElementById('workbench-drawer-body').scrollTop = 0;
    }
    else if (id === 'settings-modal' && !settingsSession) renderSettingsModal();
    else if (id === 'search-modal') {
      rt.fileSearch=[];
      store.loadMeta('library_v1').then(data=>{rt.fileSearch=data?.files||[];if(document.getElementById(id)?.classList.contains('open'))renderSearchModal()}).catch(()=>{});
      renderSearchModal();
      setTimeout(() => { const inp = document.getElementById('global-search-input'); if (inp) inp.focus(); }, 80);
    }
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('open');
      syncAllSegThumbs(el, false);
      requestAnimationFrame(() => syncAllSegThumbs(el, false));
    }
    syncBodyLock();
  }
  // ===== Phase 2: Campus Portal Center (Strictly Isolated & Non-Blocking) =====
  function fmtSyncTime(ts) {
    if (!ts) return '未同步';
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function refreshExamChipDomOnly() {
    const meta = (rt.course && rt.course.courseMeta) || {};
    const exDisp = formatExamDisplay(getCourseExamInfo(meta.courseId, rt.course));
    const dotCls = rt.campusTask ? 'is-busy' : (rt.campus.loggedIn ? 'is-online' : '');
    document.querySelectorAll('.campus-dot').forEach(el => {
      el.className = 'campus-dot' + (dotCls ? ' ' + dotCls : '');
    });
    const pcChip = document.querySelector('.exam-chip-pc');
    if (pcChip && exDisp) {
      pcChip.className = 'exam-chip-pc' + (exDisp.isSoon ? ' is-soon' : '');
      pcChip.title = `考试安排：${exDisp.fullLabel}（${exDisp.countdownText}，点击查看或修改）`;
      pcChip.innerHTML = `${ic('calendar', 'ic-sm')}<span class="ec-time">${esc(exDisp.shortLabel)}</span>${exDisp.location ? `<span class="ec-sep">·</span><span class="ec-loc">${esc(exDisp.location)}</span>` : ''}`;
    } else if (!pcChip && exDisp) {
      const rightBar = document.querySelector('.topbar-right');
      const campusBtn = rightBar && rightBar.querySelector('.tb-campus-btn');
      if (rightBar && campusBtn) {
        const tmp = document.createElement('button');
        tmp.className = 'exam-chip-pc' + (exDisp.isSoon ? ' is-soon' : '');
        tmp.setAttribute('data-open', 'exam-modal');
        tmp.title = `考试安排：${exDisp.fullLabel}（${exDisp.countdownText}，点击查看或修改）`;
        tmp.innerHTML = `${ic('calendar', 'ic-sm')}<span class="ec-time">${esc(exDisp.shortLabel)}</span>${exDisp.location ? `<span class="ec-sep">·</span><span class="ec-loc">${esc(exDisp.location)}</span>` : ''}`;
        rightBar.insertBefore(tmp, campusBtn);
      }
    }
    const mobMain = document.querySelector('.exam-strip-main');
    if (mobMain) {
      mobMain.className = 'exam-strip-main' + (exDisp && exDisp.isSoon ? ' is-soon' : '');
      mobMain.innerHTML = `<span class="es-left">${ic('calendar', 'ic-sm')}<span>${exDisp ? esc(exDisp.countdownText) : '考试日程'}</span></span><span class="es-right">${exDisp ? esc(exDisp.fullLabel) : '点击设置或从教务同步'}</span>`;
    }
  }

  async function saveCampusCache() {
    // STRICT: never store roomResult (live classroom occupancy must always be fresh!)
    const payload = {
      termLabel: rt.campus.termLabel,
      dateText: rt.campus.dateText,
      currentWeek: rt.campus.currentWeek,
      exams: rt.campus.exams,
      examsFetchedAt: rt.campus.examsFetchedAt,
      timetable: rt.campus.timetable
    };
    try { await store.saveCampusState(payload); } catch (e) {}
  }

  function applyCampusCacheObj(cached) {
    if (!cached || typeof cached !== 'object') return;
    if (cached.termLabel) rt.campus.termLabel = cached.termLabel;
    if (cached.dateText) rt.campus.dateText = cached.dateText;
    if (cached.currentWeek) { rt.campus.currentWeek = cached.currentWeek; rt.campus.ttWeek = cached.currentWeek; }
    if (Array.isArray(cached.exams)) rt.campus.exams = cached.exams;
    if (cached.examsFetchedAt) rt.campus.examsFetchedAt = cached.examsFetchedAt;
    if (cached.timetable && typeof cached.timetable === 'object') rt.campus.timetable = cached.timetable;
  }

  async function loadCampusCache() {
    try {
      applyCampusCacheObj(await store.loadCampusState());
    } catch (e) {}
  }

  function updateCampusProgressUi() {
    const task = rt.campusTask;
    const modal = document.getElementById('campus-progress-modal');
    const body = document.getElementById('campus-progress-body');
    const pill = document.getElementById('campus-bg-pill');
    if (!task) {
      if (modal) modal.classList.remove('open');
      if (pill) pill.style.display = 'none';
      syncBodyLock();
      refreshExamChipDomOnly();
      return;
    }
    const sec = ((Date.now() - task.startedAt) / 1000).toFixed(1);
    if (body) {
      body.innerHTML = `<div style="font-size:13.5px;font-weight:650;color:var(--ink);">${esc(task.label)}</div>
        <div style="font-size:12.5px;color:var(--ink2);margin-top:4px;">${esc(task.detail || '正在等待教务系统响应，刷题进度完全不受影响…')}</div>
        <div class="campus-prog-bar"><i></i></div>
        <div style="font-size:11.5px;color:var(--ink3);margin-bottom:12px;">已等待 ${sec}s · 若校园网较慢可转入后台继续刷题</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-soft" style="flex:1.2;height:36px;font-size:12.5px;" data-act="campus-bg-minimize">后台继续（返回刷题）</button>
          <button class="btn-soft" style="flex:0.8;height:36px;font-size:12.5px;color:var(--red);border-color:var(--red-line);" data-act="campus-task-cancel">取消</button>
        </div>`;
    }
    if (pill) {
      if (task.minimized && task.shownOnce) {
        pill.style.display = 'inline-flex';
        pill.innerHTML = `<span class="campus-dot is-busy"></span><span>${esc(task.label)} (${sec}s)</span>`;
      } else {
        pill.style.display = 'none';
      }
    }
  }

  function finishCampusTask(task) {
    if (!task) return;
    if (task.showTimer) clearTimeout(task.showTimer);
    if (task.tickTimer) clearInterval(task.tickTimer);
    if (rt.campusTask && rt.campusTask.id === task.id) {
      rt.campusTask = null;
      updateCampusProgressUi();
    }
  }

  async function runCampusTask(label, fn, opts) {
    const o = opts || {};
    const silent = !!o.silent;
    const myToken = ++rt.campusTaskToken;
    const reqId = 'req_' + Date.now() + '_' + myToken;
    const task = {
      id: 'ct_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      token: myToken,
      activeReqId: reqId,
      label,
      detail: o.detail || '',
      startedAt: Date.now(),
      cancelled: false,
      minimized: false,
      shownOnce: false,
      showTimer: null,
      tickTimer: null
    };
    if (!silent) {
      if (rt.campusTask) finishCampusTask(rt.campusTask);
      rt.campusTask = task;
      refreshExamChipDomOnly();
      // Only pop up progress dialog if the request actually takes >= 800ms (e.g. 3~5s campus lag)
      task.showTimer = setTimeout(() => {
        if (!rt.campusTask || rt.campusTask.id !== task.id || task.cancelled) return;
        task.shownOnce = true;
        updateCampusProgressUi();
        if (!task.minimized) {
          const modal = document.getElementById('campus-progress-modal');
          if (modal) modal.classList.add('open');
          syncBodyLock();
        }
        task.tickTimer = setInterval(() => {
          if (!rt.campusTask || rt.campusTask.id !== task.id) {
            clearInterval(task.tickTimer);
            return;
          }
          updateCampusProgressUi();
        }, 250);
      }, 800);
    }
    const ctx = {
      reqId,
      isCancelled: () => task.cancelled || (!silent && myToken !== rt.campusTaskToken),
      setDetail: (txt) => { task.detail = txt; if (!silent && task.shownOnce) updateCampusProgressUi(); }
    };
    try {
      const result = await fn(ctx);
      if (ctx.isCancelled()) return null;
      return result;
    } catch (err) {
      if (ctx.isCancelled()) return null;
      throw err;
    } finally {
      if (!silent) finishCampusTask(task);
    }
  }

  async function applySessionInfo(sess) {
    rt.campus.loggedIn = !!sess.loggedIn;
    if (sess.termLabel) rt.campus.termLabel = sess.termLabel;
    if (sess.dateText) rt.campus.dateText = sess.dateText;
    if (sess.currentWeek) {
      rt.campus.currentWeek = sess.currentWeek;
      if (!rt.campus.ttWeek) rt.campus.ttWeek = sess.currentWeek;
    }
    if (sess.menuUrls && typeof sess.menuUrls === 'object') rt.campus.menuUrls = sess.menuUrls;
    refreshExamChipDomOnly();
    await saveCampusCache();
  }

  async function ensureCampusSessionQuiet() {
    if (!campus.isSupported()) return false;
    try {
      const sess = await campus.probeSession();
      await applySessionInfo(sess);
      if (rt.space === 'campus') renderCampusView();
      else if (rt.space === 'schedule') renderScheduleView();
      else if (rt.space === 'today') renderTodayView();
      renderRail();
      return !!sess.loggedIn;
    } catch (e) {
      return false;
    }
  }

  async function loadLoginCaptcha() {
    rt.campus.captchaError = '';
    rt.campus.captchaDataUrl = '';
    renderCampusLoginModal();
    try {
      const dataUrl = await campus.fetchCaptcha();
      rt.campus.captchaDataUrl = dataUrl;
    } catch (e) {
      rt.campus.captchaError = e.message || '获取验证码失败';
    }
    if (document.getElementById('campus-login-modal').classList.contains('open')) {
      renderCampusLoginModal();
    }
  }

  function renderCampusLoginModal() {
    const body = document.getElementById('campus-login-body');
    if (!body) return;
    body.innerHTML = `
      <div style="font-size:12.5px;color:var(--ink2);margin-bottom:11px;line-height:1.5;">
        直连 <code>jwzx.hrbust.edu.cn</code>，凭证通过系统级加密保存于本机。会话有效时无需重复输入密码，验证码仅由本人手动填写。
      </div>
      <div class="bs-field">
        <label for="campus-u">学号</label>
        <input id="campus-u" class="bs-input" type="text" placeholder="请输入教务在线学号" value="${esc(rt.campus.loginUsername || '')}" autocomplete="username" />
      </div>
      <div class="bs-field">
        <label for="campus-p">密码</label>
        <input id="campus-p" class="bs-input" type="password" data-no-trail="1" placeholder="请输入教务密码" value="${esc(rt.campus.loginPassword || '')}" autocomplete="current-password" />
      </div>
      <div class="bs-field">
        <label for="campus-c">验证码（点击图片可刷新）</label>
        <div class="captcha-row">
          <input id="campus-c" class="bs-input" type="text" data-no-trail="1" placeholder="输入图中验证码" maxlength="8" autocomplete="off" />
          <button type="button" class="captcha-img-btn" data-act="campus-refresh-captcha" title="点击刷新验证码">
            ${rt.campus.captchaDataUrl ? `<img src="${rt.campus.captchaDataUrl}" alt="验证码" />` : (rt.campus.captchaError ? '点击重试' : '加载中…')}
          </button>
        </div>
        ${rt.campus.captchaError ? `<div style="font-size:12px;color:var(--red);margin-top:4px;">${esc(rt.campus.captchaError)}</div>` : ''}
      </div>
      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--ink2);margin:8px 0 14px;cursor:pointer;">
        <input id="campus-remember" type="checkbox" ${rt.campus.loginRemember !== false ? 'checked' : ''} />
        <span>在本机加密记住账号密码（下次仅需核对会话）</span>
      </label>
      <div id="campus-login-err" style="font-size:12.5px;color:var(--red);margin-bottom:8px;min-height:16px;"></div>
      <div style="display:flex;gap:8px;">
        <button class="btn-soft" style="flex:0.8;height:38px;" data-close="campus-login-modal">取消</button>
        <button class="btn-primary" style="flex:1.4;height:38px;" id="btn-campus-do-login" data-act="campus-do-login">登录教务在线</button>
      </div>`;
  }

  async function openCampusLoginModal(afterCb) {
    rt.campus.loginAfterCallback = typeof afterCb === 'function' ? afterCb : null;
    if (!rt.campus.loginUsername) {
      const saved = await campus.vaultGet();
      if (saved && saved.username) {
        rt.campus.loginUsername = saved.username;
        rt.campus.loginPassword = saved.password || '';
        rt.campus.loginRemember = saved.remember !== false;
      }
    }
    const el = document.getElementById('campus-login-modal');
    if (el) el.classList.add('open');
    syncBodyLock();
    await loadLoginCaptcha();
    setTimeout(() => {
      const target = rt.campus.loginUsername ? document.getElementById('campus-c') : document.getElementById('campus-u');
      if (target) target.focus();
    }, 60);
  }

  async function syncCampusExams(opts) {
    const o = opts || {};
    if (!campus.isSupported()) {
      if (!o.silent) showToast('请在 Windows/Android 客户端中使用教务直连');
      return;
    }
    const res = await runCampusTask('正在同步最新考试安排', async (ctx) => {
      return await campus.fetchExams(rt.campus.menuUrls, { reqId: ctx.reqId });
    }, { silent: !!o.silent });
    if (!res) return;
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      if (!o.silent) {
        showToast('教务会话已过期，请先登录');
        await openCampusLoginModal(() => syncCampusExams(opts));
      }
      return;
    }
    rt.campus.exams = res.exams || [];
    rt.campus.examsFetchedAt = res.fetchedAt || Date.now();
    const matched = campus.matchExamsToCourses(rt.campus.exams, rt.coursesList, rt.prefs.examSchedules);
    rt.campus.examChanges = matched.changes || [];
    if (matched.changes.length > 0) {
      rt.prefs.examSchedules = matched.updatedSchedules;
      await store.saveGlobalPrefs(rt.prefs);
      showToast(`已同步 ${rt.campus.exams.length} 门考试，发现 ${matched.changes.length} 处更新！`);
    } else if (!o.silent) {
      showToast(`已同步最新考试安排（共 ${rt.campus.exams.length} 门，无变更）`);
    }
    await saveCampusCache();
    // STRICT: Only update exam chip DOM; NEVER call renderAll() so quiz draft/progress stays untouched!
    refreshExamChipDomOnly();
    if (document.getElementById('exam-modal').classList.contains('open')) renderExamModal();
    if (rt.space === 'campus') renderCampusView();
    else if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'today') renderTodayView();
    renderRail();
  }

  async function syncCampusTimetable(optYear, optTerm) {
    const res = await runCampusTask('正在拉取学期课程表', async (ctx) => {
      return await campus.fetchTimetable(rt.campus.menuUrls, optYear, optTerm, { reqId: ctx.reqId });
    });
    if (!res) return;
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      showToast('教务会话已过期，请先登录');
      await openCampusLoginModal(() => syncCampusTimetable(optYear, optTerm));
      return;
    }
    rt.campus.timetable = res;
    if (!rt.campus.ttWeek) rt.campus.ttWeek = rt.campus.currentWeek || 17;
    await saveCampusCache();
    if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'campus') renderCampusView();
    else if (rt.space === 'today') renderTodayView();
    refreshNextClassReminderUi();
    showToast(`已更新课表（${res.courseList.length} 门课程）`);
  }

  async function initRoomQueryForm() {
    const res = await runCampusTask('正在读取教学楼与教室列表', async (ctx) => {
      return await campus.loadRoomQueryForm(rt.campus.menuUrls, rt.campus.currentWeek, { reqId: ctx.reqId });
    });
    if (!res) return;
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      await openCampusLoginModal(() => initRoomQueryForm());
      return;
    }
    rt.campus.roomFormMeta = res.formMeta;
    const sels = {};
    res.formMeta.selects.forEach(s => { sels[s.name] = s.value; });
    rt.campus.roomSelections = sels;
    if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'campus') renderCampusView();
  }

  async function cascadeRoomForm() {
    if (!rt.campus.roomFormMeta) return;
    const res = await runCampusTask('正在更新下级教室选项', async (ctx) => {
      return await campus.loadRoomCascade(rt.campus.roomFormMeta, rt.campus.roomSelections, { reqId: ctx.reqId });
    });
    if (!res) return;
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      await openCampusLoginModal(() => cascadeRoomForm());
      return;
    }
    rt.campus.roomFormMeta = res.formMeta;
    const nextSel = Object.assign({}, rt.campus.roomSelections);
    res.formMeta.selects.forEach(s => { nextSel[s.name] = s.value; });
    rt.campus.roomSelections = nextSel;
    if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'campus') renderCampusView();
  }

  let liveRoom=null;
  function resetLiveRooms(){
    rt.campus.roomResult=null;
    if(!liveRoom)return;
    const task=rt.campusTask;
    if(task&&task.activeReqId===liveRoom.req){
      task.cancelled=true;finishCampusTask(task);
      try{campus.cancelActiveHttp?.(task.activeReqId)}catch{}
    }
    liveRoom=null;
  }
  function liveKey(){return JSON.stringify([rt.prefs.campusMode,rt.campus.roomSelections,getActiveWeekNum()])}
  function runLiveRoomQuery(){
    const key=liveKey();
    if(liveRoom?.key===key)return liveRoom.promise;
    resetLiveRooms();
    const token=liveRoom={key};
    token.promise=queryLiveRooms(token).finally(()=>{if(liveRoom===token)liveRoom=null});
    return token.promise;
  }
  async function queryLiveRooms(token) {
    if (!rt.campus.roomFormMeta) { await initRoomQueryForm(); if (!rt.campus.roomFormMeta) return; }
    if(liveRoom!==token)return;
    token.key=liveKey();
    const current=()=>liveRoom===token&&token.key===liveKey();
    const selection={...rt.campus.roomSelections};
    const bSel = (rt.campus.roomFormMeta.selects || []).find(s => s.role === 'building');
    const isAllBld = !!(bSel && rt.campus.roomSelections[bSel.name] === '__ALL__');
    const res = await runCampusTask(isAllBld ? '正在分批查询全部教学楼空教室' : '正在实时查询教务教室占用', async (ctx) => {
      token.req=ctx.reqId;
      if (isAllBld && typeof campus.queryAllBuildingsRoomsLive === 'function') {
        ctx.setDetail('2 并发查询各教学楼实时占用，可随时取消…');
        return await campus.queryAllBuildingsRoomsLive(rt.campus.roomFormMeta, selection, {
          reqIdPrefix: ctx.reqId + '_',
          isCancelled: ctx.isCancelled,
          onProgress: (bName, done, total, allRooms, groups) => {
            if(ctx.isCancelled()||!current())return;
            ctx.setDetail(`已查询 ${done}/${total} 栋（刚完成：${bName}，累计 ${allRooms.length} 间）`);
            rt.campus.roomResult = { ok: true, fetchedAt: Date.now(), rooms: allRooms, groups, isAllBuildings: true };
            if (rt.space === 'schedule' && rt.scheduleSubTab === 'rooms') renderScheduleView();
            else if (rt.space === 'campus' && rt.campus.activeTab === 'rooms') renderCampusView();
          }
        });
      }
      ctx.setDetail('直连教务系统实时核查占用，不使用任何本地缓存…');
      return await campus.queryRoomsLive(rt.campus.roomFormMeta, selection, { reqId: ctx.reqId });
    });
    if (!res||!current()){if(current())rt.campus.roomResult=null;return}
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      liveRoom=null;await openCampusLoginModal(() => runLiveRoomQuery());
      return;
    }
    rt.campus.roomResult = {...res,fetchedAt:res.fetchedAt||Date.now()};
    if (res.formMeta && res.formMeta.selects.length > 0) rt.campus.roomFormMeta = res.formMeta;
    if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'campus') renderCampusView();
    showToast(`实时查询完成：返回 ${(res.rooms || []).length} 间教室`);
  }

  async function syncCampusEvaList() {
    const res = await runCampusTask('正在拉取教学评价课程列表', async (ctx) => {
      return await campus.fetchEvaList(rt.campus.menuUrls, { reqId: ctx.reqId });
    });
    if (!res) return;
    if (res.loginRequired) {
      rt.campus.loggedIn = false;
      refreshExamChipDomOnly();
      await openCampusLoginModal(() => syncCampusEvaList());
      return;
    }
    rt.campus.evaPlan = campus.buildCompliantPlan(res.items || []);
    rt.campus.evaFetchedAt = res.fetchedAt || Date.now();
    if (rt.space === 'campus') renderCampusView();
    const pend = rt.campus.evaPlan.filter(x => x.status !== 'done').length;
    showToast(`已拉取 ${rt.campus.evaPlan.length} 门课程，待评 ${pend} 门（默认拟评「优」，科内 11 优 2 良）`);
  }

  function openEvaConfirmModal(mode, singleIdx) {
    const plan = rt.campus.evaPlan || [];
    const ratios = campus.computePlanRatios(plan);
    const targets = mode === 'single'
      ? (plan[singleIdx] ? [plan[singleIdx]] : [])
      : plan.filter(x => x.status !== 'done' && x.evaUrl);
    if (targets.length === 0) { showToast('当前没有可提交的未评课程'); return; }
    const body = document.getElementById('campus-eva-confirm-body');
    body.innerHTML = `
      <div style="padding:11px 13px;border-radius:11px;background:var(--amber-soft);border:1px solid var(--amber-line);color:var(--ink);font-size:13px;line-height:1.55;margin-bottom:11px;">
        <strong style="color:var(--amber);">提交后不可修改、不可撤回！</strong><br>
        即将提交 <strong>${targets.length}</strong> 门课程评价。拟评「优」<strong>${ratios.excellent}/${ratios.total}</strong> 科；每门课程 13 项指标均按非全同分布（如「优」= <strong>11 优 + 2 良</strong>）自动填充并透传官方隐藏域令牌。
      </div>
      <div style="max-height:170px;overflow:auto;font-size:12px;color:var(--ink2);border:1px solid var(--card-border);border-radius:9px;padding:8px 10px;margin-bottom:12px;">
        ${targets.map(t => {
          const mix = campus.getInnerMix(t.tier, 13);
          const tierTxt = { excellent: '优', good: '良', mid: '中', poor: '差' }[t.tier] || t.tier;
          return `<div style="margin-bottom:5px;">• <strong>${esc(t.courseName)}</strong>（${esc(t.teacher)}）→ 拟评「<strong>${tierTxt}</strong>」<span style="color:var(--ink3);"> · ${esc(mix.label)}</span></div>`;
        }).join('')}
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn-soft" style="flex:1;height:38px;" data-close="campus-eva-confirm-modal">返回核对</button>
        <button class="btn-primary" style="flex:1.4;height:38px;" data-act="campus-eva-confirm-exec" data-val="${mode}" data-idx="${mode === 'single' ? singleIdx : ''}">确认不可逆提交</button>
      </div>`;
    const m = document.getElementById('campus-eva-confirm-modal');
    if (m) m.classList.add('open');
    syncBodyLock();
  }

  async function executeEvaSubmissions(mode, singleIdx) {
    closeModal('campus-eva-confirm-modal');
    const plan = rt.campus.evaPlan || [];
    const targetIndices = mode === 'single'
      ? [singleIdx]
      : plan.map((x, i) => (x.status !== 'done' && x.evaUrl ? i : -1)).filter(i => i >= 0);
    if (targetIndices.length === 0) return;

    rt.campus.evaBusy = true;
    rt.campus.evaBatchAbort = false;
    let okCount = 0;
    await runCampusTask(`正在提交教学评价（0/${targetIndices.length}）`, async (ctx) => {
      for (let k = 0; k < targetIndices.length; k++) {
        if (ctx.isCancelled() || rt.campus.evaBatchAbort) break;
        const idx = targetIndices[k];
        const it = plan[idx];
        if (!it || it.status === 'done') continue;
        ctx.setDetail(`正在提交第 ${k + 1}/${targetIndices.length} 门：${it.courseName}（${it.teacher}）`);
        if (rt.campusTask) rt.campusTask.label = `正在提交教学评价（${k + 1}/${targetIndices.length}）`;
        try {
          const r = await campus.submitSingleEva(it.evaUrl, it.tier, it.comments, { reqId: `${ctx.reqId}_${k}` });
          if (r.loginRequired) {
            rt.campus.loggedIn = false;
            showToast('登录已过期，已中止剩余评教');
            break;
          }
          if (r.ok) {
            it.status = 'done';
            it.submitMsg = '已提交';
            okCount++;
          } else {
            it.submitMsg = r.message || '提交失败';
          }
        } catch (e) {
          it.submitMsg = e.message || '网络错误';
        }
        if (rt.space === 'campus') renderCampusView();
        if (k < targetIndices.length - 1 && !ctx.isCancelled() && !rt.campus.evaBatchAbort) {
          await new Promise(r => setTimeout(r, 900));
        }
      }
    });
    rt.campus.evaBusy = false;
    refreshExamChipDomOnly();
    if (rt.space === 'campus') renderCampusView();
    showToast(`评教执行结束：成功提交 ${okCount}/${targetIndices.length} 门`);
  }

  function courseToneIdx(name) {
    let h = 0;
    const s = String(name || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 5;
  }

  function renderCampusTabExams() {
    const exams = rt.campus.exams || [];
    const changes = rt.campus.examChanges || [];
    const changedNames = new Set(changes.map(c => campus.normCourseName(c.title)));
    const enriched = exams.map(ex => {
      const d = ex.date ? formatExamDisplay({ date: ex.date, time: ex.time, endTime: ex.endTime, location: ex.location }) : null;
      return { ex, d, isPast: !!(d && d.isFinished) };
    });
    const upcoming = enriched.filter(x => x.d && !x.isPast).sort((a, b) => a.d.sortMinutes - b.d.sortMinutes);
    const unset = enriched.filter(x => !x.d);
    const past = enriched.filter(x => x.isPast).sort((a, b) => b.d.sortMinutes - a.d.sortMinutes);
    const mkRow = ({ ex, d, isPast }) => {
      const isChanged = changedNames.has(campus.normCourseName(ex.courseName));
      return `<div class="campus-exam-row ${isPast ? 'is-past' : ''} ${isChanged ? 'is-changed' : ''}">
        <div style="min-width:0;">
          <div style="font-weight:650;color:var(--ink);font-size:13.5px;">${esc(ex.courseName)}${isChanged ? ' <span class="badge b-hot">已更新</span>' : ''}</div>
          <div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc(ex.rawTime || `${ex.date} ${ex.time}${ex.endTime ? '-' + ex.endTime : ''}`)}${ex.location ? ' · ' + esc(ex.location) : ''}</div>
        </div>
        <div style="flex-shrink:0;text-align:right;">
          ${d ? (d.daysLeft > 0 && d.daysLeft <= 99 ? `<span class="badge ${isPast ? 'b-kind' : (d.isSoon ? 'b-hot' : 'b-topic')}" style="gap:3px;">剩 ${renderOdometer(d.daysLeft, d.daysLeft >= 10 ? 2 : 1)} 天</span>` : `<span class="badge ${isPast ? 'b-kind' : (d.isSoon ? 'b-hot' : 'b-topic')}">${esc(d.countdownText)}</span>`) : ''}
          ${ex.examType ? `<div style="font-size:10.5px;color:var(--ink3);margin-top:2px;">${esc(ex.examType)}</div>` : ''}
        </div>
      </div>`;
    };
    const rows = upcoming.concat(unset).map(mkRow).join('');
    const pastFold = past.length > 0 ? `<details class="conquered-fold" style="margin-top:8px;">
      <summary><span>已考完 ${past.length} 门</span>${ic('chevDown', 'ic-sm')}</summary>
      <div style="padding:0 10px 8px;display:flex;flex-direction:column;gap:6px;">${past.map(mkRow).join('')}</div>
    </details>` : '';
    return `
      <div class="campus-toolbar">
        <span>上次同步：<strong>${esc(fmtSyncTime(rt.campus.examsFetchedAt))}</strong>（同步后自动更新右上角考试芯片）</span>
        <button class="btn-primary" style="height:32px;font-size:12px;padding:0 12px;" data-act="campus-sync-exams">${ic('rotate', 'ic-sm')}立即刷新考试</button>
      </div>
      ${changes.length > 0 ? `<div class="campus-notice" style="border-color:var(--amber-line);background:var(--amber-soft);"><b>检测到 ${changes.length} 处考场/时间变更</b>${changes.map(c => `<div>• ${esc(c.title)}：${esc(c.oldVal)} → <strong>${esc(c.newVal)}</strong></div>`).join('')}</div>` : ''}
      ${exams.length > 0 ? (rows + pastFold) : `<div class="campus-notice"><b>暂未拉取考试安排</b>点击右上角「立即刷新考试」从教务在线获取最新排考信息。</div>`}`;
  }

  function renderCampusTabTimetable() {
    const tt = rt.campus.timetable;
    const wk = rt.campus.ttWeek || rt.campus.currentWeek || 17;
    const view = rt.campus.ttView || (window.innerWidth < 680 ? 'day' : 'grid');
    const todayIdx = (new Date().getDay() + 6) % 7;

    const yearOpts = (tt && Array.isArray(tt.years) && tt.years.length > 0)
      ? `<select aria-label="学年" id="tt-year-sel" class="bs-input" style="width:auto;height:30px;font-size:12px;padding:0 8px;">${tt.years.map(y => `<option value="${esc(y.value)}" ${y.value === tt.selectedYear ? 'selected' : ''}>${esc(y.label)}</option>`).join('')}</select>`
      : '';
    const termOpts = (tt && Array.isArray(tt.terms) && tt.terms.length > 0)
      ? `<select aria-label="学期" id="tt-term-sel" class="bs-input" style="width:auto;height:30px;font-size:12px;padding:0 8px;">${tt.terms.map(t => `<option value="${esc(t.value)}" ${t.value === tt.selectedTerm ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>`
      : '';

    const toolbar = `<div class="campus-toolbar">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        ${yearOpts}${termOpts}
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="上一周" data-act="tt-week-step" data-val="-1">‹</button>
        <strong style="font-size:12.5px;min-width:68px;text-align:center;display:inline-flex;align-items:center;justify-content:center;gap:2px;">第 ${renderOdometer(wk, 2)} 周</strong>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="下一周" data-act="tt-week-step" data-val="1">›</button>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 9px;" data-act="tt-week-now">本周</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <div class="tier-seg">
          <button class="${view === 'grid' ? 'on' : ''}" data-act="tt-set-view" data-val="grid">周网格</button>
          <button class="${view === 'day' ? 'on' : ''}" data-act="tt-set-view" data-val="day">按天</button>
          <button class="${view === 'list' ? 'on' : ''}" data-act="tt-set-view" data-val="list">清单</button>
        </div>
        <button class="btn-primary" style="height:30px;font-size:12px;padding:0 11px;" data-act="campus-sync-tt">${ic('rotate', 'ic-sm')}刷新课表</button>
      </div>
    </div>`;

    if (!tt) {
      return toolbar + `<div class="campus-notice"><b>暂未拉取本学期课表</b>点击「刷新课表」同步最新课程与教学周安排（支持切换历史学年学期）。</div>`;
    }
    const entries = Array.isArray(tt.entries) ? tt.entries : [];
    const activeEntries = entries.filter(en => campus.isActiveInWeek(en.weekSpec, wk));
    let bodyHtml = '';

    if (view === 'list') {
      const list = Array.isArray(tt.courseList) ? tt.courseList : [];
      bodyHtml = list.length > 0
        ? list.map(c => `<div class="campus-exam-row"><div style="min-width:0;"><div style="font-weight:650;font-size:13.5px;color:var(--ink);">${esc(c.name)}</div><div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([c.teacher, c.prop, c.credit ? c.credit + '学分' : ''].filter(Boolean).join(' · '))}</div><div style="font-size:11.5px;color:var(--ink3);margin-top:2px;">${esc(c.timeSummary || '无固定排课时间（实践/网课）')}</div></div></div>`).join('')
        : `<div class="campus-notice">当前学期课程清单为空</div>`;
    } else if (view === 'day') {
      const dIdx = rt.campus.ttDayIdx !== undefined ? rt.campus.ttDayIdx : todayIdx;
      const dayTabs = `<div class="tt-day-tabs">${campus.WEEKDAYS.map((lbl, i) => `<button class="chip ${i === dIdx ? 'on' : ''}" data-act="tt-set-day" data-val="${i}">${lbl.replace('周', '')}</button>`).join('')}</div>`;
      const dayItems = activeEntries.filter(en => en.dayIdx === dIdx).sort((a, b) => a.periodIdx - b.periodIdx);
      bodyHtml = dayTabs + (dayItems.length > 0
        ? dayItems.map(en => {
            const p = campus.PERIOD_SLOTS[en.periodIdx] || { label: '', start: '' };
            return `<div class="tt-day-card"><div class="tt-day-time">${esc(p.label)}<div style="color:var(--ink3);font-weight:500;">${esc(p.start)}</div></div><div style="min-width:0;"><div style="font-weight:700;font-size:13.5px;color:var(--ink);">${esc(en.title)}</div><div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([en.location, en.teacher, en.weekSpec].filter(Boolean).join(' · '))}</div></div></div>`;
          }).join('')
        : `<div class="campus-notice">第 ${wk} 周 ${campus.WEEKDAYS[dIdx]} 暂无排课</div>`);
    } else {
      const headRow = `<tr><th class="tt-period-col">节次</th>${campus.WEEKDAYS.map((lbl, i) => `<th class="${i === todayIdx ? 'is-today' : ''}">${lbl}</th>`).join('')}</tr>`;
      const bodyRows = campus.PERIOD_SLOTS.map(slot => {
        const tds = campus.WEEKDAYS.map((_, d) => {
          const cellItems = activeEntries.filter(en => en.dayIdx === d && en.periodIdx === slot.idx);
          const cards = cellItems.map(en => {
            const ei = entries.indexOf(en);
            return `<button class="tt-cell-card tt-tone-${courseToneIdx(en.title)}" data-act="tt-pick-entry" data-val="${ei}"><b>${esc(en.title)}</b><div>${esc(en.location)}</div><div style="opacity:.82;">${esc(en.teacher)}</div></button>`;
          }).join('');
          return `<td>${cards}</td>`;
        }).join('');
        return `<tr><td class="tt-period-col"><strong>${esc(slot.label)}</strong><small>${esc(slot.start)}</small></td>${tds}</tr>`;
      }).join('');
      bodyHtml = `<div class="tt-scroll"><table class="tt-grid"><thead>${headRow}</thead><tbody>${bodyRows}</tbody></table></div>`;
    }

    const sel = rt.campus.ttSelectedEntry;
    const detailHtml = sel ? `<div class="tt-detail-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;"><strong style="color:var(--ink);font-size:13.5px;">${esc(sel.title)}</strong><button class="modal-close" style="width:24px;height:24px;" data-act="tt-close-detail">✕</button></div>
      <div>地点：${esc(sel.location || '待定')} · 教师：${esc(sel.teacher || '未知')}</div>
      <div>周次：${esc(sel.weekSpec || '全周')}${sel.extra ? ' · ' + esc(sel.extra) : ''}</div>
    </div>` : '';

    return toolbar + bodyHtml + detailHtml + `<div style="font-size:11.5px;color:var(--ink3);">本学期第 ${wk} 周活跃课块：${activeEntries.length} 节 · 上次同步：${esc(fmtSyncTime(tt.fetchedAt))}</div>`;
  }

  function renderCampusTabRooms() {
    const fm = rt.campus.roomFormMeta;
    const res = rt.campus.roomResult;
    const pFilter = rt.campus.roomPeriodFilter || 'all';
    const curP = campus.getCurrentPeriodIndex();

    const roleLabel = (s) => {
      const roleMap = { area: '教学区', building: '教学楼', room: '教室', week: '教学周', weekday: '星期' };
      if (s.role && roleMap[s.role]) return roleMap[s.role];
      if (/whichweek|zc|weekno|weeknum/i.test(s.name || '')) return '教学周';
      return s.name;
    };
    const controlsHtml = fm && fm.selects.length > 0
      ? `<div class="room-filter-grid">
          ${fm.selects.map(s => {
            const curVal = String(rt.campus.roomSelections[s.name] !== undefined ? rt.campus.roomSelections[s.name] : s.value);
            const allOpt = (s.role === 'building' && (s.options || []).length > 1)
              ? `<option value="__ALL__" ${curVal === '__ALL__' ? 'selected' : ''}>全部教学楼（分批）</option>` : '';
            return `<div class="bs-field" style="margin-bottom:0;">
            <label for="rf-${esc(s.name)}">${esc(roleLabel(s))}</label>
            <select aria-label="${esc(s.label||s.name)}" id="rf-${esc(s.name)}" class="bs-input room-sel" data-name="${esc(s.name)}" data-role="${esc(s.role)}">
              ${allOpt}
              ${s.options.map(o => `<option value="${esc(o.value)}" ${curVal === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
            </select>
          </div>`;
          }).join('')}
        </div>`
      : `<div class="campus-notice"><b>尚未加载教务实时查询表单</b>点击下方「初始化表单」直连教务在线获取最新教学楼与教室列表。</div>`;

    const periodChips = `<div class="chip-row" style="margin-bottom:0;">
      <button class="chip ${pFilter === 'all' ? 'on' : ''}" style="height:28px;font-size:11.5px;padding:0 10px;" data-act="room-period-filter" data-val="all">全天</button>
      <button class="chip ${pFilter === 'now' ? 'on-teal' : ''}" style="height:28px;font-size:11.5px;padding:0 10px;" data-act="room-period-filter" data-val="now">当前时段(${esc(campus.PERIOD_SLOTS[curP].label)})</button>
      ${campus.PERIOD_SLOTS.map(s => `<button class="chip ${pFilter === String(s.idx) ? 'on' : ''}" style="height:28px;font-size:11.5px;padding:0 9px;" data-act="room-period-filter" data-val="${s.idx}">${esc(s.label)}</button>`).join('')}
    </div>`;

    let resultHtml = '';
    if (res) {
      const targetIdx = pFilter === 'now' ? curP : (pFilter === 'all' ? -1 : parseInt(pFilter, 10));
      const renderRoomCard = (rm) => {
        const isFreeTarget = targetIdx >= 0 ? !!(rm.slots[targetIdx] && rm.slots[targetIdx].free) : rm.allFree;
        return `<div class="room-card ${isFreeTarget ? 'is-free' : ''}">
          <div class="room-card-hd"><strong style="font-size:13.5px;color:var(--ink);">${esc(rm.name)}</strong><span class="badge ${isFreeTarget ? 'b-diel' : 'b-kind'}">${isFreeTarget ? '空闲' : '部分占用'}</span></div>
          <div class="room-slots">${rm.slots.map(sl => `<div class="room-slot ${sl.free ? 'free' : 'busy'}"><div>${esc(sl.period)}</div><div>${esc(sl.free ? '空' : sl.detail.slice(0, 8))}</div></div>`).join('')}</div>
        </div>`;
      };
      const sortRooms = (arr) => {
        const copy = (arr || []).slice();
        if (targetIdx >= 0) {
          copy.sort((a, b) => {
            const af = a.slots[targetIdx] && a.slots[targetIdx].free ? 0 : 1;
            const bf = b.slots[targetIdx] && b.slots[targetIdx].free ? 0 : 1;
            return af - bf;
          });
        }
        return copy;
      };
      let bodyRoomsHtml = '';
      if (Array.isArray(res.groups) && res.groups.length > 0) {
        bodyRoomsHtml = res.groups.map(g => {
          const rs = sortRooms(g.rooms);
          return `<div class="panel-h" style="margin:8px 0 4px;">${esc(g.building)}（${rs.length} 间）</div>` + rs.map(renderRoomCard).join('');
        }).join('');
      } else {
        bodyRoomsHtml = sortRooms(res.rooms).map(renderRoomCard).join('');
      }
      const totalRooms = (res.rooms || []).length;
      const diagBtn = totalRooms === 0 ? `<div style="margin-top:8px;"><button class="btn-soft" style="height:30px;font-size:12px;" data-act="copy-room-diag">${ic('copy', 'ic-sm')}复制脱敏诊断摘要</button></div>` : '';
      const rawHtml = res.rawTableHtml ? `<details class="hidden-courses-box"><summary><span>查看教务系统原始占用表格（兜底核对）</span>${ic('chevDown', 'ic-sm')}</summary><div class="room-raw-table" style="padding:10px;">${res.rawTableHtml}</div></details>` : '';
      resultHtml = `<div style="font-size:12px;color:var(--ink2);">实时获取时间：<strong>${esc(fmtSyncTime(res.fetchedAt))}</strong>${res.elapsedMs ? ` · 耗时 ${res.elapsedMs}ms` : ''} · 共 ${totalRooms} 间</div>` + (bodyRoomsHtml || `<div class="campus-notice">未能结构化解析教室矩阵（0 间），请展开下方原始表格核对或复制脱敏诊断摘要反馈排查。${diagBtn}</div>`) + rawHtml;
    }

    return `
      <div class="campus-toolbar">
        <span class="campus-live-tag">● 教务直连实时数据 · 无本地缓存</span>
        <div style="display:flex;gap:6px;">
          <button class="btn-soft" style="height:30px;font-size:12px;" data-act="campus-init-rooms">${fm ? '重载选项' : '初始化表单'}</button>
          <button class="btn-primary" style="height:30px;font-size:12px;padding:0 12px;" data-act="campus-query-rooms">${ic('search', 'ic-sm')}实时查询</button>
        </div>
      </div>
      ${controlsHtml}
      ${periodChips}
      ${resultHtml}`;
  }

  function renderCampusTabEva() {
    const plan = rt.campus.evaPlan || [];
    const ratios = campus.computePlanRatios(plan);
    const pendingCount = plan.filter(x => x.status !== 'done' && x.evaUrl).length;
    const tierLabels = [['excellent', '优', 'on-exc'], ['good', '良', 'on-good'], ['mid', '中', 'on-mid'], ['poor', '差', 'on-poor']];
    const tierChipMap = { excellent: ['green', '优'], good: ['indigo', '良'], mid: ['amber', '中'], poor: ['red', '差'] };
    const defaultMix = campus.getInnerMix('excellent', 13);

    const ratioCard = plan.length > 0 ? `<div class="eva-ratio-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="font-size:13px;font-weight:700;color:var(--ink);">单科防全优校验 · 全部合规</div>
        <span class="v2-chip green">拟评「优」${ratios.excellent}/${ratios.total} 科 · 每科均非全同/全优</span>
      </div>
      <div class="eva-bar" title="默认单科 13 项分布：11 优 + 2 良">
        <i class="seg-exc" style="width:${(defaultMix.exc / defaultMix.total * 100).toFixed(1)}%"></i>
        <i class="seg-good" style="width:${(defaultMix.good / defaultMix.total * 100).toFixed(1)}%"></i>
      </div>
      <div style="font-size:12px;color:var(--ink2);line-height:1.55;">
        默认全部待评课程最终拟评档位为「优」，每科内部 13 项指标按「<strong>${esc(defaultMix.label)}</strong>」自动分布以规避教务系统“不能全选优秀/全同”校验。可逐科自由切换优/良/中/差，提交前仍透传隐藏域并弹出不可逆二次确认。
      </div>
    </div>` : '';

    const itemsHtml = plan.map((it, idx) => {
      const done = it.status === 'done';
      const mix = campus.getInnerMix(it.tier || 'excellent', 13);
      const tc = tierChipMap[it.tier || 'excellent'] || tierChipMap.excellent;
      return `<div class="eva-item-card ${done ? 'is-done' : ''}">
        <div class="eva-item-hd">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <span style="font-weight:650;font-size:13.5px;color:var(--ink);">${esc(it.courseName)}</span>
              <span class="v2-chip ${tc[0]}" style="height:21px;font-size:11px;">最终拟评：${tc[1]}</span>
            </div>
            <div style="font-size:12px;color:var(--ink2);margin-top:3px;">教师：${esc(it.teacher)} · 科内 13 项：${esc(mix.label)}（${esc(mix.scoreHint)}）${it.submitMsg ? ` · <strong style="color:${done ? 'var(--green)' : 'var(--red)'};">${esc(it.submitMsg)}</strong>` : ''}</div>
          </div>
          ${done ? `<span class="badge b-diel">已评估</span>` : `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="tier-seg eva-tier-seg">${tierLabels.map(([tv, tl, tcls]) => `<button class="${(it.tier || 'excellent') === tv ? tcls : ''}" data-act="eva-set-tier" data-idx="${idx}" data-val="${tv}">${tl}</button>`).join('')}</div>
            <button class="btn-soft" style="height:28px;font-size:11.5px;padding:0 9px;" data-act="eva-submit-one" data-idx="${idx}" ${it.evaUrl ? '' : 'disabled'}>提交</button>
          </div>`}
        </div>
        <div class="eva-inner-bar">
          ${mix.exc ? `<i class="seg-exc" style="width:${(mix.exc / mix.total * 100).toFixed(1)}%"></i>` : ''}
          ${mix.good ? `<i class="seg-good" style="width:${(mix.good / mix.total * 100).toFixed(1)}%"></i>` : ''}
          ${mix.mid ? `<i class="seg-mid" style="width:${(mix.mid / mix.total * 100).toFixed(1)}%"></i>` : ''}
          ${mix.poor ? `<i class="seg-poor" style="width:${(mix.poor / mix.total * 100).toFixed(1)}%"></i>` : ''}
        </div>
        ${!done ? `<details style="margin-top:7px;"><summary style="font-size:11.5px;color:var(--ink3);cursor:pointer;">预览/修改自动填充的 4 段文字评语</summary>
          <div style="margin-top:7px;display:flex;flex-direction:column;gap:6px;">
            ${['值得肯定之处', '应该改进之处', '教材及参考书建议', '其他建议'].map((lbl, ci) => `<label style="font-size:11px;color:var(--ink2);">${lbl}<textarea class="code-area eva-comment-ta" data-idx="${idx}" data-ci="${ci}" style="height:50px;margin-top:2px;">${esc((it.comments && it.comments[ci]) || '')}</textarea></label>`).join('')}
          </div>
        </details>` : ''}
      </div>`;
    }).join('');

    return `
      <div class="campus-toolbar">
        <span style="font-size:12px;display:inline-flex;align-items:center;gap:6px;">教学评价助手（默认拟评「优」防全优）<button type="button" class="v3-info-btn" data-act="toggle-eva-info" title="查看评教规则说明" aria-label="查看评教规则说明">${ic('info', 'ic-sm')}</button></span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-soft" style="height:30px;font-size:12px;" data-act="campus-sync-eva">${ic('rotate', 'ic-sm')}刷新列表</button>
          ${pendingCount > 0 ? `<button class="btn-soft" style="height:30px;font-size:12px;" data-act="eva-set-all-exc">全部设为优</button>
          <button class="btn-soft" style="height:30px;font-size:12px;" data-act="eva-auto-quota">25/50/25 参考</button>
          <button class="btn-primary" style="height:30px;font-size:12px;padding:0 12px;" data-act="eva-submit-all">确认提交全部 (${pendingCount}门)</button>` : ''}
        </div>
      </div>
      ${rt.evaInfoOpen ? `<div class="v3-info-note" style="margin-top:0;margin-bottom:10px;">每门课程默认拟评「优」，科内 13 项指标自动按 <strong>11 优 + 2 良</strong> 非全同分布填充并透传隐藏令牌，提交前必须由本人二次确认。</div>` : ''}
      ${ratioCard}
      ${plan.length > 0 ? itemsHtml : `<div class="campus-notice"><b>暂未拉取待评课程</b>点击「刷新列表」读取本学期教学评价任务。</div>`}`;
  }

  // ===== Serenty 2.0: Standalone Portal, 3D Model Stage, Campus Space & Focus Orbit =====
  function getPortalGreeting() {
    const h = new Date().getHours();
    const hello = h < 5 ? '夜深了' : (h < 11 ? '早上好' : (h < 14 ? '中午好' : (h < 18 ? '下午好' : '晚上好')));
    if (!isHrbustMode()) {
      const tag = (rt.prefs.schoolName || '').trim() || '离线就绪';
      return `${hello} · ${tag}`;
    }
    const wk = rt.campus.currentWeek ? `第 ${rt.campus.currentWeek} 周` : '离线就绪';
    return `${hello} · ${wk}`;
  }

  function getVisibleCourses() {
    const hiddenSet = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
    const deletedSet = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
    return (rt.coursesList || []).filter(c => !(c.isBuiltin && (hiddenSet.has(c.courseId) || deletedSet.has(c.courseId))));
  }

  function getTotalCourseQuestionCount() {
    return getVisibleCourses().reduce((acc, c) => acc + (Number(c.totalCount || c.questionCount) || 0), 0);
  }

  function getNextExamSummaryText() {
    const pool = getVisibleCourses().map(c => ({ title: c.title, info: getCourseExamInfo(c.courseId) }))
      .concat((rt.prefs.customExams || []).map(ex => ({ title: ex.title, info: ex })))
      .map(x => ({ title: x.title, disp: formatExamDisplay(x.info) }))
      .filter(x => x.disp && !x.disp.isFinished)
      .sort((a, b) => a.disp.sortMinutes - b.disp.sortMinutes);
    if (pool.length === 0) return isHrbustMode() ? '支持周课表、排考与实时空教室' : '支持 .ics 课表导入与自定义考试倒计时';
    const next = pool[0];
    return `最近排考：《${next.title}》${next.disp.countdownText}`;
  }

  function scoreCourseMatch(c, rawQ) {
    const q = String(rawQ || '').trim().toLowerCase();
    if (!q) return 0;
    const core = q.replace(/(?:请|帮我|我想|我要|进入|打开|去刷|去|刷题|题库|练习|课程|复习|一下|的|吧|啊)/g, '').trim();
    const tLow = String(c.title || '').toLowerCase();
    const idLow = String(c.courseId || '').toLowerCase();
    let score = 0;
    if (core) {
      if (tLow === core) score += 160;
      else if (tLow.includes(core)) score += 120;
      if (idLow === core || idLow.includes(core)) score += 80;
      // Bigram overlap for partial fuzzy titles like "高压" matching "高电压绝缘技术"
      const chars = Array.from(core);
      let seqIdx = -1, seqHit = 0;
      for (let i = 0; i < chars.length; i++) {
        const pos = tLow.indexOf(chars[i], seqIdx + 1);
        if (pos >= 0) { seqHit++; seqIdx = pos; }
      }
      if (chars.length >= 2 && seqHit === chars.length) score += 95;
      else if (chars.length >= 2 && seqHit >= 2) score += Math.round((seqHit / chars.length) * 55);
      // Explicit short aliases
      if (/高压/.test(core) && /高电压/.test(tLow)) score += 110;
      if (/电力/.test(core) && /电力/.test(tLow)) score += 105;
      if (/材料/.test(core) && /材料/.test(tLow)) score += 105;
    } else if (/题|刷|复习|错题/.test(q)) {
      score = (rt.course && rt.course.courseMeta.courseId === c.courseId) ? 35 : 15;
    }
    return score;
  }

  function parsePortalIntent(raw) {
    const q = String(raw || '').trim();
    const hrbust = isHrbustMode();
    const spaceName = getCampusSpaceTitle();
    const tags = [];
    if (hrbust && /东区/.test(q)) tags.push('东区');
    if (hrbust && /西区/.test(q)) tags.push('西区');
    if (hrbust && /现在|此刻|空教室|教室|自习/.test(q)) tags.push('空教室');
    if (/课表|下周|今天|周|ics/i.test(q)) tags.push('课表');
    if (/考|排考|倒计时|计划|日程/.test(q)) tags.push('考试日程');
    if (hrbust && /评教|评价/.test(q)) tags.push('评教');

    const visibleCourses = getVisibleCourses();
    const isCampusOnlyQuery = /(?:教室|空教室|东区|西区|自习|课表|评教|评价|排考|考场|倒计时)/.test(q) && !/(?:题|刷|复习|错题|高压|电力|材料)/.test(q);
    const scoredCourses = (q && !isCampusOnlyQuery)
      ? visibleCourses.map(c => ({ c, s: scoreCourseMatch(c, q) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
      : [];
    if (scoredCourses.length > 0) tags.push('刷题空间');

    const items = [];
    // Push top matched courses FIRST when the query clearly targets a course name
    const topCourseScore = scoredCourses[0] ? scoredCourses[0].s : 0;
    const pushCourses = () => {
      scoredCourses.slice(0, 3).forEach(({ c }) => {
        items.push({
          ico: 'book', title: `进入《${c.title}》刷题`, sub: `独立专业刷题空间 · 共 ${c.questionCount} 题`, tag: '进入刷题',
          action: { space: 'study', courseId: c.courseId }
        });
      });
    };

    if (topCourseScore >= 80) pushCourses();

    if (hrbust && /教室|东区|西区|自习/.test(q)) {
      const areaLabel = /东区/.test(q) ? '东区' : (/西区/.test(q) ? '西区' : '全部校区');
      items.push({
        ico: 'door', title: `实时查询${areaLabel}空教室`, sub: `${spaceName} · 直连教务零本地缓存`, tag: '进入教务',
        action: { space: 'campus', tab: 'rooms' }
      });
    }
    if (/考|排考|倒计时|计划|日程/.test(q)) {
      items.push({
        ico: 'clock', title: '查看考试日程与复习计划', sub: getNextExamSummaryText(), tag: spaceName,
        action: { space: 'campus', tab: 'exams' }
      });
    }
    if (/课表|下周|今天|周|ics/i.test(q)) {
      items.push({
        ico: 'calendar', title: hrbust ? `打开第 ${rt.campus.currentWeek || 17} 周课表` : '打开周课表与 .ics 导入',
        sub: hrbust ? `${spaceName} · 自动区分单双周` : `${spaceName} · 支持手动排课与 .ics`,
        tag: spaceName,
        action: { space: 'campus', tab: 'timetable' }
      });
    }
    if (hrbust && /评教|评价/.test(q)) {
      items.push({
        ico: 'shield', title: '打开教学评价助手', sub: '默认全科拟评「优」，科内 11 优 2 良防全优', tag: '进入教务',
        action: { space: 'campus', tab: 'eva' }
      });
    }

    if (topCourseScore < 80) pushCourses();

    // P0-3: Cross-course question search across ALL visible courses
    if (q.length >= 2) {
      const qHits = [];
      const curCid = rt.course && rt.course.courseMeta.courseId;
      const cacheEntries = Array.from(rt.courseSearchCache.entries());
      cacheEntries.sort((a, b) => (a[0] === curCid ? -1 : (b[0] === curCid ? 1 : 0)));
      cacheEntries.forEach(([cid, entry]) => {
        if (!entry || !entry.idx) return;
        const hit = engine.globalSearch(entry.idx, cid === curCid ? rt.progress : null, q, 2);
        if (hit && Array.isArray(hit.questions)) {
          hit.questions.slice(0, 2).forEach(hq => {
            qHits.push({ cid, title: entry.title, hq });
          });
        }
      });
      qHits.slice(0, 4).forEach(x => {
        items.push({
          ico: 'search',
          title: strip(x.hq.snippet || x.hq.stem || '').slice(0, 34),
          sub: `《${x.title}》· 直达原题`,
          tag: '跳转原题',
          action: { space: 'study', courseId: x.cid, jumpQid: x.hq.id }
        });
      });
      if (qHits.length > 0 && !tags.includes('跨课搜题')) tags.push('跨课搜题');
    }

    if (items.length === 0) {
      if (hrbust) {
        items.push(
          { ico: 'calendar', title: `打开第 ${rt.campus.currentWeek || 17} 周课表`, sub: `${spaceName} · 单双周过滤`, tag: spaceName, action: { space: 'campus', tab: 'timetable' } },
          { ico: 'door', title: '实时查询此刻空教室', sub: `${spaceName} · 零本地缓存`, tag: spaceName, action: { space: 'campus', tab: 'rooms' } }
        );
      } else {
        items.push(
          { ico: 'clock', title: '查看考试日程与复习计划', sub: getNextExamSummaryText(), tag: spaceName, action: { space: 'campus', tab: 'exams' } },
          { ico: 'calendar', title: '管理周课表（支持 .ics 导入）', sub: `${spaceName} · 离线本地保存`, tag: spaceName, action: { space: 'campus', tab: 'timetable' } }
        );
      }
      items.push({
        ico: 'book',
        title: visibleCourses.length > 0 ? '进入专业课独立刷题空间' : '导入新专业课题库包',
        sub: visibleCourses.length > 0 ? `${visibleCourses.length} 门课程严格隔离 · 共 ${getTotalCourseQuestionCount()} 题` : '支持 *.course.json 与 AI 一键提示词',
        tag: '刷题空间',
        action: { space: 'study' }
      });
    }

    return { tags, items: items.slice(0, 5) };
  }

  async function executePortalCommand(idx) {
    const p = parsePortalIntent(rt.portalQuery);
    const items = p.items || [];
    if (items.length === 0) return false;
    const safeIdx = Math.max(0, Math.min(items.length - 1, Number(idx) || 0));
    const item = items[safeIdx];
    if (!item || !item.action) return false;
    rt.portalExpanded = false;
    rt.portalActiveIdx = 0;
    if (item.action.courseId && (!rt.course || rt.course.courseMeta.courseId !== item.action.courseId)) {
      await activateCourse(item.action.courseId, false);
    }
    if (item.action.space === 'study' && item.action.jumpQid && rt.idx) {
      const q = rt.idx.qMap.get(item.action.jumpQid);
      if (q) {
        rt.tab = rt.idx.kindToTab.get(q.kind) || (rt.idx.tabs[0] && rt.idx.tabs[0].id) || 'exam';
        rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = 'all'; rt.onlyUnseen = false; rt.onlyStarred = false;
        const ids = getFilteredIds();
        const qIdx = ids.indexOf(q.id);
        if (qIdx >= 0) { rt.focusIdx[rt.tab] = qIdx; rt.listPage = Math.floor(qIdx / rt.LIST_PAGE_SIZE); }
      }
    }
    enterSpace(item.action.space, { tab: item.action.tab });
    return true;
  }

  function refreshPortalStatusOnly() {
    const chip = document.getElementById('portal-campus-chip');
    if (chip) {
      const hrbust = isHrbustMode();
      const cls = !hrbust ? 'indigo' : (rt.campusTask ? 'amber' : (rt.campus.loggedIn ? 'green' : ''));
      const txt = !hrbust
        ? `${(rt.prefs.schoolName || '').trim() || '通用高校'} · 离线就绪`
        : (!campus.isSupported()
          ? '离线工作台 · PWA 模式'
          : (rt.campus.loggedIn ? `第 ${rt.campus.currentWeek || 17} 周 · 教务在线` : `第 ${rt.campus.currentWeek || 17} 周 · 未登录教务`));
      chip.className = 'v2-chip portal-status-chip ' + cls;
      chip.innerHTML = `<span class="live-dot" style="background:${!hrbust ? 'var(--indigo)' : (rt.campus.loggedIn ? 'var(--green)' : (rt.campusTask ? 'var(--amber)' : 'var(--ink3)'))};"></span>${esc(txt)}`;
    }
    const examMeta = document.getElementById('portal-campus-meta');
    if (examMeta) examMeta.textContent = getNextExamSummaryText();
  }

  function getCourseExamBrief(courseId) {
    const info = getCourseExamInfo(courseId);
    return info ? formatExamDisplay(info) : null;
  }

  function getNearestExamSummary() {
    const pool = getVisibleCourses().map(c => ({ courseId: c.courseId, title: c.title, hasQuiz: true, info: getCourseExamInfo(c.courseId) }))
      .concat((rt.prefs.customExams || []).map(ex => ({ courseId: '', title: ex.title, hasQuiz: false, info: ex })))
      .concat((isHrbustMode() && Array.isArray(rt.campus.exams) ? rt.campus.exams : []).map(ex => {
        const hit = getVisibleCourses().find(c => campus.normCourseName(c.title) && campus.normCourseName(ex.courseName).includes(campus.normCourseName(c.title)));
        return { courseId: hit ? hit.courseId : '', title: ex.courseName, hasQuiz: !!hit, info: { date: ex.date, time: ex.time, endTime: ex.endTime, location: ex.location } };
      }))
      .map(x => ({ courseId: x.courseId, title: x.title, hasQuiz: x.hasQuiz, disp: formatExamDisplay(x.info) }))
      .filter(x => x.disp && !x.disp.isFinished)
      .sort((a, b) => a.disp.sortMinutes - b.disp.sortMinutes);
    if (pool.length === 0) return null;
    const seen = new Set();
    const dedup = pool.filter(x => {
      const k = (x.courseId || '') + '|' + campus.normCourseName(x.title) + '|' + x.disp.rangeLabel;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const top = dedup[0];
    return {
      courseId: top.courseId,
      title: top.title,
      hasQuiz: top.hasQuiz,
      daysLeft: top.disp.daysLeft,
      countdownText: top.disp.countdownText,
      rangeLabel: top.disp.rangeLabel,
      location: top.disp.locStr || '',
      isSoon: top.disp.isSoon
    };
  }

  function getActiveWeekNum() {
    if (isHrbustMode()) return rt.campus.currentWeek || 17;
    return rt.campus.ttWeek || 1;
  }

  function getTodayClassSnapshot() {
    return today.resolveNextClass({
      nowDate: today.getNowDate(),
      weekNum: getActiveWeekNum(),
      hrbustMode: isHrbustMode(),
      campusTimetable: rt.campus.timetable,
      customTimetable: rt.prefs.customTimetable,
      customOverrides: rt.prefs.customOverrides
    });
  }

  const cachedStudy=new Map();
  function dueFor(idx,progress,cid){
    const excluded=getExemptTopicSet(cid);
    return engine.getDueConsolidationIds(idx,progress).filter(id=>!excluded.has(idx.qMap.get(id)?.topicId));
  }
  function getGlobalAcademicSummary() {
    const visible = getVisibleCourses();
    const totalQ = visible.reduce((a, c) => a + (Number(c.totalCount || c.questionCount) || 0), 0);
    const activeCid = rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId;
    const curStats = (rt.idx && rt.progress) ? engine.computeOverallStats(rt.idx, rt.progress, getExemptTopicSet()) : { pct: 0, done: 0, total: 0, wrongBook: 0 };
    const dueCourses=[];
    for(const c of visible){
      const state=c.courseId===activeCid?rt:cachedStudy.get(c.courseId);
      if(!state?.idx||!state.progress)continue;
      const count=dueFor(state.idx,state.progress,c.courseId).length;
      if(count)dueCourses.push({cid:c.courseId,title:c.title,count});
    }
    return {
      courseCount: visible.length,
      totalQ,
      activeCid,
      pct: curStats.pct,
      wrongBook: curStats.wrongBook,
      dueCourses,dueConsCount:dueCourses.reduce((sum,c)=>sum+c.count,0),
      dueConsCourseId: dueCourses[0]?.cid||activeCid||''
    };
  }

  function refreshNextClassReminderUi() {
    const pills = document.querySelectorAll('.next-class-pill');
    if (!pills.length) return;
    if (rt.space === 'today') {
      pills.forEach(p => { p.hidden = true; p.classList.remove('is-urgent'); });
      return;
    }
    const snap = getTodayClassSnapshot();
    const show = !!(snap && snap.state === 'today_upcoming' && snap.showReminderPill && snap.cls);
    pills.forEach(p => {
      if (!show) {
        p.hidden = true;
        p.classList.remove('is-urgent');
        return;
      }
      const loc = snap.cls.location ? ` · ${snap.cls.location}` : '';
      p.hidden = false;
      p.classList.toggle('is-urgent', !!snap.isUrgent);
      p.innerHTML = `${ic('clock', 'ic-sm')}<span>${esc(snap.countdownLabel)}${esc(loc)}</span>`;
      p.title = `下一节课：${snap.cls.title}（${snap.cls.start} ${snap.cls.location || ''}）`;
    });
  }

  // One in-memory trail for workspace navigation. Each space owns its domain state.
  const workspaceTrail = [];
  let workspaceMotion, railOrigin, railGesture, recentNav;
  const inDrawerMode = () => innerWidth < 960 || (rt.space === 'study' && !document.body.classList.contains('study-fixed'));
  const visibleToggle = () => document.querySelector(rt.space==='study'?'.study-rail-btn':'.ws-topbar .rail-toggle-btn');
  function syncRailAccess() {
    const rail=document.getElementById('app-rail'), stage=document.getElementById('app-stage');
    if(!rail || !stage)return;
    const open=!!rt.navDrawerOpen;
    const hidden=!open && (innerWidth<960 || document.body.classList.contains('rail-collapsed'));
    rail.inert=hidden||!!document.querySelector('.modal-mask.open,.lb-mask.open');
    stage.inert=open||!!document.querySelector('#workbench-drawer.open');
    for(const b of stage.querySelectorAll('[data-act=toggle-rail]')){
      b.setAttribute('aria-controls','app-rail');
      b.setAttribute('aria-expanded',String(!hidden));
    }
  }
  function markNavigation(el){
    if(!el)return;
    recentNav={el,time:performance.now()};
  }
  function currentPlace(){
    const el=recentNav && performance.now()-recentNav.time<800 ? recentNav.el : document.activeElement;
    const fromRail=el?.closest?.('#app-rail');
    const holder=fromRail ? '#app-rail' : '#app-stage';
    let key='';
    if(el?.dataset?.act && (fromRail || el.closest('#app-stage'))){
      key='[data-act="'+CSS.escape(el.dataset.act)+'"]';
      for(const attr of ['val','id','payload']) if(el.hasAttribute('data-'+attr))key+='[data-'+attr+'="'+CSS.escape(el.dataset[attr])+'"]';
    }
    const items=key ? [...document.querySelectorAll(holder+' '+key)] : [];
    const y=bodyLocked?lockedScrollY:window.scrollY;
    const anchor=rt.space==='study'?[...document.querySelectorAll('#main-col .q-card[data-id]')].find(q=>q.getBoundingClientRect().bottom>80):null;
    return {space:rt.space,y,holder,key,index:items.indexOf(el),tab:rt.space==='schedule'?rt.scheduleSubTab:rt.campus.activeTab,
      course:rt.course?.courseMeta?.courseId,question:anchor?.dataset.id,offset:anchor?.getBoundingClientRect().top};
  }
  function planSpace(next,o){
    if(next===rt.space){recentNav=null;return null}
    // Only restore visual context for the same course. Never rewrite study filters or answers on Back.
    const last=workspaceTrail.at(-1);
    const back=last?.space===next && (!o.tab||last.tab===o.tab) && (next!=='study'||last.course===rt.course?.courseMeta?.courseId);
    let restore=null;
    if(back)restore=workspaceTrail.pop();
    else if(o.returning && last?.space===next)workspaceTrail.pop();
    else if(next==='today')restore=workspaceTrail.find(p=>p.space==='today')||null;
    else {
      workspaceTrail.push(currentPlace());
      if(workspaceTrail.length>16)workspaceTrail.splice(1,1);
    }
    recentNav=null;
    if(next==='today')workspaceTrail.length=0;
    return restore;
  }
  function moveWorkspace(node,reverse){
    workspaceMotion?.cancel();
    const mode=document.documentElement.dataset.uiMotion;
    if(!node?.animate||mode==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const dx=mode==='lite'?0:reverse?-18:18;
    workspaceMotion=node.animate([{opacity:.72,transform:'translateX('+dx+'px)'},{opacity:1,transform:'none'}],
      {duration:mode==='lite'?180:220,easing:'cubic-bezier(.2,.7,.3,1)'});
  }
  function placeWorkspace(node,place,reverse){
    let y=place?.y||0;
    workspaceMotion?.cancel();
    if(place?.question && rt.space==='study'){
      const q=document.querySelector('#main-col .q-card[data-id="'+CSS.escape(place.question)+'"]');
      if(q)y=window.scrollY+q.getBoundingClientRect().top-place.offset;
    }
    window.scrollTo({top:y,behavior:'instant'});
    const trigger=place?.key && document.querySelectorAll(place.holder+' '+place.key)[place.index];
    const dest=trigger?.offsetWidth && !trigger.closest('[inert]') ? trigger :
      place?.holder==='#app-rail' && visibleToggle()?.offsetWidth ? visibleToggle() : node;
    if(dest && !document.querySelector('dialog[open],.modal-mask.open')){
      if(dest===node)node.tabIndex=-1;
      dest.focus({preventScroll:true});
    }
    moveWorkspace(node,reverse);
  }
  function goBackSpace(){
    if(rt.space==='today')return false;
    const last=workspaceTrail.at(-1);
    enterSpace(last?.space||'today',{returning:true});
    return true;
  }
  function railBlocked(){
    return rt.zenMode||rt.focusOpen||document.querySelector('dialog[open],.modal-mask.open,.lb-mask.open,.course-pop')||
      !window.getSelection()?.isCollapsed;
  }
  function endRailDrag(commit=false){
    const s=railGesture;
    if(!s)return;
    railGesture=null;
    document.removeEventListener('touchmove',dragRail,true);
    if(!s.drag)return;
    const {rail,mask}=s;
    rail.style.removeProperty('transition');
    mask.style.removeProperty('transition');
    rail.style.removeProperty('transform');
    mask.style.removeProperty('opacity');
    if(commit){
      const advance=(s.open?-1:1)*s.dx;
      const fast=performance.now()-s.last<90 && (s.open?-1:1)*s.v>.44;
      const cross=advance>=s.width*.42 || (advance>=30 && fast);
      setNavDrawerOpen(cross?!s.open:s.open);
    }
  }
  function dragRail(e){
    const s=railGesture;
    if(!s)return;
    if(e.touches.length!==1 || !e.cancelable || (!s.drag && railBlocked()))return endRailDrag();
    const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y,now=performance.now();
    if(!s.drag){
      if(Math.hypot(dx,dy)<9)return;
      if(Math.abs(dx)<Math.abs(dy)*1.6 || (s.open?dx>=0:dx<=0) || now-s.last>420)return endRailDrag();
      s.drag=true;
      s.rail.style.transition='none';
      s.mask.style.transition='none';
    }
    e.preventDefault();
    s.v=(dx-s.dx)/Math.max(1,now-s.last);s.last=now;s.dx=dx;
    const offset=Math.min(0,Math.max(-s.width,(s.open?0:-s.width)+dx));
    s.rail.style.transform='translate3d('+offset+'px,0,0)';
    s.mask.style.opacity=String(1+offset/s.width);
  }
  document.addEventListener('touchstart',e=>{
    endRailDrag();
    if(e.touches.length!==1||!inDrawerMode()||railBlocked())return;
    const t=e.touches[0],x=t.clientX,open=rt.navDrawerOpen,el=e.target;
    if(x<26||x>innerWidth-26||(!open&&x>80))return;
    if(!open && (!el.closest('#app-stage') || el.closest('#main-col,.mobile-tabbar,.top-tabs,.tier-seg,.v3-subtabs,.v3-ddl-strip,table,[role=slider]')))return;
    if(open && !el.closest('#app-rail,#nav-drawer-mask'))return;
    if(el.closest('input,textarea,select,[contenteditable],a,summary,video,canvas')||(!open && el.closest('button:not([data-act=toggle-rail])')))return;
    for(let n=el;n&&n!==document.body;n=n.parentElement)
      if(n.scrollWidth>n.clientWidth+2 && /scroll|auto/.test(getComputedStyle(n).overflowX))return;
    const rail=document.getElementById('app-rail'),mask=document.getElementById('nav-drawer-mask');
    railGesture={x,y:t.clientY,dx:0,last:performance.now(),v:0,open,rail,mask,width:rail.offsetWidth};
    document.addEventListener('touchmove',dragRail,{capture:true,passive:false});
  },{passive:true,capture:true});
  document.addEventListener('touchend',()=>endRailDrag(true),true);
  for(const name of ['touchcancel','visibilitychange'])document.addEventListener(name,()=>endRailDrag(),true);
  window.addEventListener('resize',()=>endRailDrag(),{passive:true});
  window.addEventListener('blur',()=>endRailDrag());
  document.addEventListener('keydown',e=>{
    if(!rt.navDrawerOpen||e.key!=='Tab'||document.querySelector('.course-pop,dialog[open]'))return;
    const items=[...document.querySelectorAll('#app-rail button:not(:disabled)')].filter(b=>b.offsetWidth);
    const first=items[0],last=items.at(-1);
    if((e.shiftKey && document.activeElement===first)||(!e.shiftKey && document.activeElement===last)){
      e.preventDefault();(e.shiftKey?last:first)?.focus();
    }
  });

  function syncRailBodyClasses() {
    const fixed=rt.space==='study'&&rt.prefs.pinStudyRail&&innerWidth>=1360;
    if(fixed || (rt.space!=='study'&&innerWidth>=960))rt.navDrawerOpen=false;
    document.body.classList.toggle('study-fixed',!!fixed);
    document.body.classList.toggle('rail-collapsed',rt.space==='study'?!fixed:!!rt.prefs.hideRail);
    document.body.classList.toggle('rail-drawer-open', !!rt.navDrawerOpen);
    const mask = document.getElementById('nav-drawer-mask');
    if (mask) mask.classList.toggle('open', !!rt.navDrawerOpen);
    syncRailAccess();
  }

  function setNavDrawerOpen(open) {
    endRailDrag();
    const was=rt.navDrawerOpen;
    if(open&&!was)railOrigin=visibleToggle();
    rt.navDrawerOpen = !!open;
    syncRailBodyClasses();
    if(!was&&rt.navDrawerOpen)document.querySelector('.rail-collapse-btn')?.focus({preventScroll:true});
    if(was&&!rt.navDrawerOpen){
      const target=railOrigin?.isConnected ? railOrigin : visibleToggle();
      target?.focus({preventScroll:true});railOrigin=null;
    }
  }

  function toggleRailOrDrawer() {
    const isNarrow = (window.innerWidth || 1024) < 960;
    if (isNarrow || rt.space === 'study') {
      setNavDrawerOpen(!rt.navDrawerOpen);
    } else {
      rt.prefs.hideRail=!rt.prefs.hideRail;store.saveGlobalPrefs(rt.prefs);
      syncRailBodyClasses();
    }
  }

  function renderRail() {
    const rail = document.getElementById('app-rail');
    if (!rail) return;
    const hrbust = isHrbustMode();
    const visibleCourses = getVisibleCourses().slice().sort((a,b)=>Number(b.courseId===rt.prefs.pinnedCourse)-Number(a.courseId===rt.prefs.pinnedCourse));
    const activeCid = rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId;
    const acad = getGlobalAcademicSummary();
    const pendingTodos = (rt.prefs.todos || []).filter(t => t && !t.done).length;
    const todayBadge = pendingTodos + acad.dueConsCount;

    const navItems = [
      ['today', 'home', '今日', todayBadge > 0 ? String(todayBadge) : ''],
      ['schedule', 'calendar', '日程', ''],
      ['study', 'book', '刷题', ''],
      ['grades', 'trendingUp', '成绩', ''],
      ['campus', 'campus', '教务', '']
    ];

    rail.innerHTML = `
      <div class="rail-head">
        <div class="brand-tear-wrap" id="portal-brand-tear" data-jelly-logo="1" data-act="enter-space" data-val="today" title="Serenty · 返回今日总览">
          <canvas class="brand-tear-canvas" aria-label="Serenty"></canvas>
        </div>
        <button class="rail-collapse-btn" data-act="close-rail-or-drawer" title="收起导航" aria-label="收起导航">${ic('panelLeft', 'ic-sm')}</button>
      </div>
      <button class="rail-search-btn" data-open="search-modal" title="搜索题目与口诀 (Ctrl K)">
        <span class="rail-search-left">${ic('search', 'ic-sm')}<span>搜索</span></span>
        <span class="rail-search-kbd">Ctrl K</span>
      </button>
      <nav class="rail-nav" aria-label="五大板块">
        ${navItems.map(([sp, iconName, label, badge]) => `
          <button class="rail-item ${rt.space === sp ? 'is-active' : ''}" data-act="enter-space" data-val="${sp}" aria-current="${rt.space===sp?'page':'false'}">
            <span class="rail-item-left">${ic(iconName, 'ic-sm')}<span class="rail-item-label">${label}</span></span>
            ${badge ? `<span class="rail-badge">${esc(badge)}</span>` : ''}
          </button>`).join('')}
      </nav>
      <div class="rail-sec-label"><button data-act="library-home">资料库</button><button data-open="bookshelf-modal" aria-label="添加与管理课程">＋ 管理</button></div>
      <div class="rail-courses">
        ${visibleCourses.length > 0 ? visibleCourses.map(c => {
          const dotColor = today.getCourseColor(c.title);
          const isCur = c.courseId === activeCid && rt.space === 'study';
          return `<div class="rail-entry"><button class="rail-course-btn ${isCur ? 'is-current' : ''}" data-act="rail-open-course" data-val="${esc(c.courseId)}" title="查看《${esc(c.title)}》资料">
            <span class="rail-course-left"><span class="v3-course-dot" style="background:${dotColor};"></span><span class="rail-course-name">${esc(c.title)}</span></span>
            <span class="rail-course-pct">${c.questionCount}</span>
          </button><button class="course-more" aria-label="课程操作" data-val="${esc(c.courseId)}" data-course-menu>···</button></div>`;
        }).join('') : `<button class="rail-course-btn" data-act="open-bookshelf-import">${ic('plus', 'ic-sm')}<span class="rail-course-name">导入课程包</span></button>`}
      </div>
      <div class="rail-footer">
        <button class="rail-item" data-act="open-focus" title="专注"><span class="rail-item-left">${ic('focus', 'ic-sm')}<span class="rail-item-label">专注</span></span></button>
        <button class="rail-item rail-settings-btn" data-open="settings-modal" title="设置、备份与更新"><span class="rail-item-left">${ic('settings', 'ic-sm')}<span class="rail-item-label">设置</span></span></button>
      </div>`;

    if (portalBrandTear) { portalBrandTear.destroy(); portalBrandTear = null; }
    const tearWrap = document.getElementById('portal-brand-tear');
    if (tearWrap && UQ.particles && typeof UQ.particles.mountBrandTear === 'function') {
      portalBrandTear = UQ.particles.mountBrandTear(tearWrap, { isHero: false, onTap: () => triggerHaptic('jelly') });
    }
    syncUpdateBadges();
  }

  function renderWsTopbar() {
    const tb = document.getElementById('ws-topbar');
    if (!tb) return;
    const isDark = rt.prefs.theme === 'dark';
    const titleMap = {
      today: '今日',
      schedule: '日程',
      grades: '成绩',
      campus: getCampusSpaceTitle()
    };
    const title = titleMap[rt.space] || 'Serenty';
    const hrbust = isHrbustMode();
    tb.innerHTML = `
      <div class="ws-tb-left">
        <button class="rail-toggle-btn" data-act="toggle-rail" title="展开导航" aria-label="展开导航">${ic('menu', 'ic-sm')}</button>
        ${rt.space==='today'? '<span class="ws-tb-title">'+esc(title)+'</span>' :
          '<button class="ws-tb-title space-return" data-act="workspace-back" aria-label="返回上一页，当前'+esc(title)+'">'+ic('arrowLeft','ic-sm')+esc(title)+'</button>'}
      </div>
      <div class="ws-tb-right">
        <button class="next-class-pill" data-act="enter-space" data-val="schedule" hidden></button>
        <button class="v2-btn" id="portal-update-btn" data-open="update-modal" title="发现新版本，点击查看更新" hidden></button>
        <button class="v2-btn" id="portal-theme-btn" data-act="toggle-theme" title="切换日间/夜间主题">${ic(isDark ? 'sun' : 'moon', 'ic-sm')}<span class="tool-lbl">${isDark ? '日间' : '夜间'}</span></button>
        <button class="v2-btn" data-act="open-focus" title="${hrbust ? '专注 · 3D新主楼' : '专注 · 天球星仪'}">${ic('focus', 'ic-sm')}<span class="tool-lbl">专注</span></button>
        <button class="v2-btn icon-only" data-open="settings-modal" title="设置与数据中心">${ic('settings', 'ic-sm')}</button>
      </div>`;
    syncUpdateBadges();
    refreshNextClassReminderUi();
  }

  function renderDueTagHtml(dueObj) {
    if (!dueObj || !dueObj.label) return '';
    return `<span class="v3-due-tag is-${dueObj.tone}">${esc(dueObj.label)}</span>`;
  }

  function todoText(t,compact=false) {
    const raw=rt.notices?.[t.noticeId]?.text;
    const id=esc(t.id);
    return `<div class="notice-entry">
      <span class="v3-todo-title ${t.done?'is-done':''}">${esc(t.title)}</span>
      ${t.location?'<span class="notice-location">'+esc(t.location)+'</span>':''}
      <div class="notice-actions">
        ${raw?`<button type="button" data-act="todo-read" data-id="${id}" aria-expanded="false">全文</button>`:''}
        <button type="button" data-act="todo-detail" data-id="${id}">编辑</button>
      </div>
      ${!compact&&raw?`<span class="notice-preview">${esc(raw.slice(0,250))}</span>`:''}
      <div class="notice-full" hidden></div>
    </div>`;
  }
  function noticeFields(t){
    const input=(key,type,label)=>`<label>${label}<input class="bs-input" type="${type}" data-when="${key}" value="${esc(t[key]||'')}" ${key==='dueDate'||key==='dueTime'?'id="notice-draft-'+(key==='dueDate'?'date':'time')+'"':''}></label>`;
    return `<div class="notice-when">
      ${input('startDate','date','开始日期')}${input('startTime','time','开始时间')}
      ${input('endDate','date','结束日期')}${input('endTime','time','结束时间')}
      ${input('dueDate','date','截止日期（选填）')}${input('dueTime','time','截止时间')}
      ${input('location','text','地点')}
    </div>`;
  }
  function readNoticeFields(root){
    const t=Object.fromEntries([...root.querySelectorAll('[data-when]')].map(x=>[x.dataset.when,x.value.trim()]));
    if(t.dueTime&&!t.dueDate){showToast('请填写截止日期或清空截止时间');return null}
    if(t.endTime&&!t.startTime || t.endDate&&!t.startDate){showToast('请补充开始日期或时间');return null}
    if(t.endTime&&!t.endDate)t.endDate=t.startDate;
    if(t.endDate<t.startDate&&t.endDate || t.endTime&&t.endDate===t.startDate&&t.endTime<=t.startTime){showToast('结束应晚于开始，跨日请填写结束日期');return null}
    return t;
  }

  function redrawTodos(){
    renderRail();
    if(rt.space==='today')renderTodayView();
    if(rt.space==='schedule')renderScheduleView();
  }
  let savingNotice=false;
  async function commitNotice(items,raw) {
    if(savingNotice)return;
    savingNotice=true;
    try{await persistNotice(items,raw)}catch(err){showToast('保存失败，原文仍保留，请重试')}finally{savingNotice=false}
  }
  async function persistNotice(items,raw) {
    const noticeId='n_'+crypto.randomUUID();
    const previous=rt.prefs.todos||[];
    const notices=Object.assign(Object.create(null),rt.notices,{[noticeId]:{text:raw,createdAt:Date.now()}});
    const todos=items.map(item=>({...item,id:'td_'+crypto.randomUUID(),noticeId,done:false,doneAt:0,createdAt:Date.now()})).concat(previous);
    await store.saveMeta('notices',notices);
    rt.notices=notices;
    await store.saveGlobalPrefs({...rt.prefs,todos});
    rt.prefs.todos=todos;
    rt.noticeRawText='';rt.noticeDraft=null;rt.aiNoticeDrafts=null;rt.noticePanelOpen=false;
    redrawTodos();showToast('已保存 '+items.length+' 条待办');
  }
  function openTodo(t) {
    if(!t)return;
    const item=rt.notices?.[t.noticeId];
    const dlg=document.createElement('dialog');dlg.className='ser-dialog';
    dlg.innerHTML='<h3>编辑待办</h3><small></small><label>标题<input class="bs-input" required></label><label>课程<input class="bs-input"></label>'+noticeFields(t).replaceAll('id="notice-draft-', 'id="todo-edit-')+'<pre></pre><div class="ser-actions"><button class="btn-soft">返回</button><button class="btn-soft">复制原文</button><button class="btn-soft"></button><button class="btn-primary">保存</button></div>';
    dlg.querySelector('small').textContent=(item?'粘贴通知':'待办')+' · '+new Date(t.createdAt).toLocaleString();
    if(t.dueAt&&!t.dueDate){
      const legacy=new Date(t.dueAt);
      if(Number.isFinite(+legacy))dlg.querySelector('small').textContent+=' · 原截止 '+legacy.toLocaleString();
    }
    const original=dlg.querySelector('pre');
    original.textContent=item?.text||'没有保存原文，旧版本只保留摘要时可在这里补录。';
    const edit=document.createElement('button'),draft=document.createElement('textarea');
    edit.className='btn-soft';edit.textContent=item?'编辑这项的原文':'补录原文';
    draft.className='bs-input notice-edit';draft.hidden=true;draft.value=item?.text||'';
    draft.setAttribute('aria-label','通知原文');
    edit.onclick=()=>{draft.hidden=!draft.hidden;original.hidden=!draft.hidden;edit.textContent=draft.hidden?'编辑原文':'取消编辑原文';if(!draft.hidden)draft.focus()};
    original.after(edit,draft);
    const inputs=[...dlg.querySelectorAll('input')];
    const keys=['title','courseName'];
    keys.forEach((k,i)=>inputs[i].value=t[k]||'');
    const [back,copy,toggle,save]=dlg.querySelectorAll('.ser-actions button');
    back.onclick=()=>dlg.close();copy.hidden=!item;copy.onclick=()=>copyTextSafely(item.text,'已复制原文');
    toggle.textContent=t.done?'恢复待办':'标为完成';
    async function update(change){
      if(!inputs[0].value.trim())return inputs[0].focus();
      const fields=readNoticeFields(dlg);
      if(!fields)return;
      const next={...t,...fields,updatedAt:Date.now()};
      if(t.dueAt&&fields.dueDate&&fields.dueDate!==t.dueDate)delete next.dueAt;
      keys.forEach((k,i)=>next[k]=inputs[i].value.trim());
      if(!next.dueDate)next.dueTime='';
      if(change){next.done=!next.done;next.doneAt=next.done?Date.now():0}
      if(save.disabled)return;
      save.disabled=toggle.disabled=true;
      try{
        if(!draft.hidden&&draft.value.trim()&&draft.value!==item?.text){
          const newId='n_'+crypto.randomUUID();
          const notices={...rt.notices,[newId]:{text:draft.value,createdAt:item?.createdAt||Date.now(),updatedAt:Date.now()}};
          await store.saveMeta('notices',notices);
          next.noticeId=newId;rt.notices=notices;
        }
        const todos=rt.prefs.todos.map(x=>x.id===t.id?next:x);
        await store.saveGlobalPrefs({...rt.prefs,todos});rt.prefs.todos=todos;
        if(t.noticeId&&t.noticeId!==next.noticeId&&!todos.some(x=>x.noticeId===t.noticeId)){
          delete rt.notices[t.noticeId];await store.saveMeta('notices',rt.notices).catch(()=>{});
        }
        dlg.close();redrawTodos();
      }catch(e){dlg.querySelector('small').textContent='保存失败，已保留输入，请重试'}
      finally{save.disabled=toggle.disabled=false}
    }
    toggle.onclick=()=>update(true);save.onclick=()=>update(false);
    dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();
  }
  document.addEventListener('input',e=>{if(e.target.id==='notice-raw-input'){rt.noticeRawText=e.target.value}});
  function renderNoticeBoxHtml() {
    if (!rt.noticePanelOpen) return '';
    const d = rt.noticeDraft;
    const aiBatch = Array.isArray(rt.aiNoticeDrafts) ? rt.aiNoticeDrafts : null;
    return `<div class="v3-notice-box">
      <textarea id="notice-raw-input" class="v3-notice-ta" placeholder="粘贴微信群/课程群通知，离线自动识别时间、截止日期与课程名…">${esc(rt.noticeRawText || '')}</textarea>
      <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
        <button class="btn-soft" style="height:28px;font-size:12px;" data-act="close-notice-panel">收起</button>
        ${isAiReady() ? `<button class="btn-soft" style="height:28px;font-size:12px;color:var(--accent);border-color:var(--accent-line);" data-act="ai-parse-notice-batch" ${rt.aiNoticeLoading ? 'disabled' : ''}>${ic('sparkles', 'ic-sm')}${rt.aiNoticeLoading ? '拆解中…' : 'AI 拆解多条'}</button>` : ''}
        <button class="btn-primary" style="height:28px;font-size:12px;padding:0 12px;" data-act="parse-notice-text">离线识别</button>
      </div>
      ${aiBatch && aiBatch.length > 0 ? `<div class="ai-notice-batch" data-ai-notice-batch="1">
        <div style="font-size:11.5px;font-weight:600;color:var(--ink2);margin-bottom:4px;">AI 识别到 ${aiBatch.length} 条待办（确认勾选后才会写入）：</div>
        ${aiBatch.map((it, i) => `<label class="ai-notice-item">
          <input type="checkbox" class="ai-notice-chk" data-idx="${i}" ${it.checked !== false ? 'checked' : ''} />
          <span class="ai-notice-item-body">
            <b>${esc(it.title)}</b>
            <small>${esc([it.startDate,it.startTime,it.endDate,it.endTime,it.location,it.dueDate?'截止 '+it.dueDate:'', it.dueTime, it.courseName].filter(Boolean).join(' · ') || '待排期')}</small>
          </span>
        </label>`).join('')}
        <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:6px;">
          <button class="btn-soft" style="height:28px;font-size:12px;" data-act="discard-ai-notice-batch">取消</button>
          <button class="btn-primary" style="height:28px;font-size:12px;padding:0 12px;" data-act="confirm-ai-notice-batch">确认加入已选待办</button>
        </div>
      </div>` : ''}
      ${d ? `<div class="v3-notice-draft">
        ${d.dateWarning?`<small style="grid-column:1/-1;color:var(--accent)">${esc(d.dateWarning)}</small>`:""}<input id="notice-draft-title" class="bs-input" style="height:30px;font-size:12.5px;grid-column:1/-1;" value="${esc(d.title)}" placeholder="任务标题" />
        ${noticeFields(d)}
        <input id="notice-draft-course" class="bs-input" style="height:30px;font-size:12.5px;grid-column:1/-1;" value="${esc(d.courseName)}" placeholder="关联课程（选填）" />
        <div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:6px;margin-top:2px;">
          <button class="btn-soft" style="height:28px;font-size:12px;" data-act="discard-notice-draft">取消</button>
          <button class="btn-primary" style="height:28px;font-size:12px;padding:0 12px;" data-act="confirm-notice-todo">确认加入待办</button>
        </div>
      </div>` : ''}
    </div>`;
  }

  function renderTodayView() {
    const host = document.getElementById('today-view');
    if (!host) return;
    const now = today.getNowDate();
    const h = now.getHours();
    const hello = h < 5 ? '夜深了' : (h < 11 ? '上午好' : (h < 14 ? '中午好' : (h < 18 ? '下午好' : '晚上好')));
    const wkNum = getActiveWeekNum();
    const wNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const dateLine = `${now.getMonth() + 1}月${now.getDate()}日 ${wNames[now.getDay()]}${isHrbustMode() && rt.campus.termLabel ? ' · ' + rt.campus.termLabel : (!isHrbustMode() && rt.prefs.schoolName ? ' · ' + rt.prefs.schoolName : '')}`;

    const snap = getTodayClassSnapshot();
    const nearestExam = getNearestExamSummary();
    const acad = getGlobalAcademicSummary();
    const allTodos = Array.isArray(rt.prefs.todos) ? rt.prefs.todos : [];
    const pendingTodos = allTodos
      .filter(t => t && !t.done)
      .map(t => ({ t, due: today.formatTodoTag(t,now) }))
      .sort((a, b) => a.due.sortMs - b.due.sortMs);
    const hasOverdueTodo = pendingTodos.some(x => x.due.tone === 'overdue');
    const dueTodayCount = pendingTodos.filter(x => (x.t.dueDate||x.t.dueAt)&&(x.due.tone === 'overdue'||x.due.tone === 'soon')).length;
    const scheduledCount=pendingTodos.filter(x=>!x.t.dueDate&&!x.t.dueAt&&x.due.tone==='soon').length;
    const totalPending = pendingTodos.length + acad.dueConsCount;

    // 4 equal-weight hairline metrics
    let nextVal = '今日无课', nextSub = '安心自习或巩固错题';
    if (snap.state === 'today_upcoming' && snap.cls) {
      nextVal = snap.cls.start;
      nextSub = `<span class="v3-course-dot" style="background:${snap.cls.color};"></span><span>${esc(snap.countdownLabel)}${snap.cls.location ? ' · ' + esc(snap.cls.location) : ''}</span>`;
    } else if (snap.state === 'ongoing' && snap.cls) {
      nextVal = '上课中';
      nextSub = `<span class="v3-course-dot" style="background:${snap.cls.color};"></span><span>${esc(snap.cls.title)} · ${esc(snap.countdownLabel)}</span>`;
    } else if (snap.state === 'tomorrow_first' && snap.cls) {
      nextVal = snap.cls.start;
      nextSub = `<span class="v3-course-dot" style="background:${snap.cls.color};"></span><span>明日首节 · ${esc(snap.cls.location || snap.cls.title)}</span>`;
    }

    const examVal = nearestExam ? (nearestExam.daysLeft === 0 ? '今天' : `${nearestExam.daysLeft} 天后`) : '暂无';
    const examSub = nearestExam
      ? `<span class="v3-course-dot" style="background:${today.getCourseColor(nearestExam.title)};"></span><span>${esc(nearestExam.title)}</span>`
      : '点此查看或录入排考';

    const todoSub = totalPending === 0
      ? '今日清空'
      : (!dueTodayCount&&scheduledCount&&!acad.dueConsCount ? scheduledCount+' 项今明安排' : acad.dueConsCount > 0 ? `${dueTodayCount}项临期 · ${acad.dueConsCount}题待巩固` : `${dueTodayCount} 项今明截止`);

    const insights = today.buildTodayInsights({
      nextClassInfo: snap,
      studyRecs: rt.todayStudyRecs,
      nearestExam,
      todos: allTodos,
      dueConsolidation: { total: acad.dueConsCount, courseId: acad.dueConsCourseId },
      activeWrong: { total: acad.wrongBook, courseId: acad.activeCid },
      nowDate: now
    });

    const ephWarn = isEphemeralWebEnv() ? `<div class="ephemeral-warn-bar" style="margin-bottom:14px;">
      <span>当前为临时预览环境，记录可能随关闭丢失；建议安装 Windows 或 Android 客户端持久保存。</span>
      <button class="ephemeral-warn-close" data-act="dismiss-ephemeral-warn" aria-label="忽略提示">✕</button>
    </div>` : '';

    const aiBrief = rt.aiTodayBrief;
    const showAiBrief = !!(aiBrief && aiBrief.visible);
    const insightHtml = (insights.items.length > 0 || showAiBrief || isAiReady()) ? `
      <div class="v3-insight" id="today-insight-block">
        <div class="v3-insight-hd">
          <span class="v3-insight-title">${ic('sparkles', 'ic-sm')}${showAiBrief ? 'AI 今日简报' : (insights.items.length > 0 ? `今日提要 · ${esc(insights.summary)}` : '今日提要 · 暂无限期事项')}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${isAiReady() ? `<button class="pill-btn ${showAiBrief ? 'active' : ''}" style="height:24px;font-size:11px;padding:0 8px;" data-act="today-toggle-ai-brief">${showAiBrief ? '切回规则' : '✦ 简报'}</button>` : ''}
            <button class="v3-insight-refresh" data-act="refresh-today-insights" title="刷新今日提要与自习推荐" aria-label="刷新">${ic('rotate', 'ic-sm')}</button>
          </div>
        </div>
        ${showAiBrief ? `<div class="ai-brief-body">${aiBrief.error ? `<span style="color:var(--red);">${esc(aiBrief.error)}</span>` : esc(aiBrief.text || '正在生成今日简报…').replace(/\n/g, '<br/>')}${aiBrief.loading ? '<span class="ai-cursor"></span>' : ''}</div>` : `
        <div class="v3-insight-list">
          ${insights.items.map(it => `
            <button class="v3-insight-row" data-act="today-insight-act" data-val="${esc(it.action)}" data-payload="${esc(it.payload || '')}">
              <span class="v3-insight-row-left">${ic(it.icon, 'ic-sm')}<span class="v3-insight-row-txt">${esc(it.text)}</span></span>
              <span class="v3-due-tag is-${esc(it.tagTone || 'week')}">${esc(it.tag)}</span>
            </button>`).join('')}
        </div>`}
      </div>` : '';

    // Left column: Today's classes with completed folded
    const mkClsRow = (c, highlight) => `
      <div class="v3-tl-row ${highlight ? 'is-highlight' : ''}">
        <div class="v3-tl-time">${esc(c.start)}<div style="font-size:10.5px;color:var(--ink3);">${esc(c.end)}</div></div>
        <span class="v3-tl-bar" style="background:${c.color};"></span>
        <div class="v3-tl-main">
          <div class="v3-tl-name">${esc(c.title)}${c.isOverride ? ' <span class="v3-due-tag is-soon" style="font-size:10px;padding:1px 4px;">调课</span>' : ''}</div>
          <div class="v3-tl-meta">${esc([c.location, c.teacher].filter(Boolean).join(' · ') || c.slotLabel)}</div>
        </div>
        <span style="font-size:11px;color:${highlight ? 'var(--accent)' : 'var(--ink3)'};font-weight:${highlight ? '600' : '400'};">${highlight ? (snap.state === 'ongoing' ? '进行中' : esc(snap.countdownLabel)) : esc(c.slotLabel)}</span>
      </div>`;

    const finishedHtml = snap.todayFinished.length > 0 ? `
      <details class="v3-tl-done" id="today-finished-fold">
        <summary>${ic('chevRight', 'ic-sm')}<span>已上完 ${snap.todayFinished.length} 节</span></summary>
        <div class="v3-tl-list">${snap.todayFinished.map(c => mkClsRow(c, false)).join('')}</div>
      </details>` : '';

    const activeClsHtml = snap.todayOngoing.map(c => mkClsRow(c, true)).join('')
      + snap.todayUpcoming.map((c, idx) => mkClsRow(c, snap.todayOngoing.length === 0 && idx === 0)).join('');

    const classesEmpty = snap.todayAll.length === 0;
    const classesBody = classesEmpty
      ? `<div class="v3-empty-line"><span>今天没有排课</span><button class="v3-sec-link" data-act="enter-space" data-val="schedule" style="color:var(--accent);">去日程查看周表 ›</button></div>`
      : `${finishedHtml}<div class="v3-tl-list">${activeClsHtml}</div>`;

    // Right column: Recent todos (max 4 + optional consolidation entry)
    const consRows = acad.dueCourses.map(c=>`<button class="v3-todo-cons-row" data-act="start-consolidation" data-val="${esc(c.cid)}"><span>${esc(c.title)} · 到期巩固</span><span class="v3-due-tag is-week">${c.count} 题</span></button>`);
    const consTodoHtml=consRows.slice(0,2).join('')+(consRows.length>2?'<details class="extra-due"><summary>另有 '+(consRows.length-2)+' 门到期巩固</summary>'+consRows.slice(2).join('')+'</details>':'');
    const maxTodoShown = Math.max(1,4-acad.dueCourses.length);
    const todoRowsHtml = pendingTodos.slice(0, maxTodoShown).map(({ t, due }) => `
      <div class="v3-todo-row">
        <div class="v3-todo-row-left">
          <button type="button" class="v3-todo-check" data-act="toggle-todo" data-id="${esc(t.id)}" aria-label="完成待办">${ic('check', 'ic-sm')}</button>
          ${todoText(t,true)}
          ${t.courseName ? `<span class="v3-todo-meta">${esc(t.courseName)}</span>` : ''}
        </div>
        ${renderDueTagHtml(due)}
      </div>`).join('');

    host.innerHTML = `
      ${ephWarn}
      <h1 class="v3-greeting">${esc(hello)} · 第 ${wkNum} 周</h1>
      <div class="v3-subline">
        <span>${esc(dateLine)}</span>
        ${isHrbustMode() && campus.isSupported() ? `<span>·</span><span>${rt.campus.loggedIn ? '教务已连接' : '教务未登录（离线）'}</span>` : ''}
      </div>

      <div class="v3-stat-row" role="region" aria-label="今日关键状态">
        <button class="v3-stat-cell" data-act="enter-space" data-val="schedule">
          <span class="v3-stat-lbl">下一节</span>
          <span class="v3-stat-val ${snap.state === 'today_upcoming' && snap.showReminderPill ? 'is-accent' : ''}">${esc(nextVal)}</span>
          <span class="v3-stat-sub">${nextSub}</span>
        </button>
        <button class="v3-stat-cell" data-act="today-open-exam" data-val="${esc(nearestExam ? nearestExam.courseId : '')}">
          <span class="v3-stat-lbl">最近考试</span>
          <span class="v3-stat-val ${nearestExam && nearestExam.daysLeft <= 3 ? 'is-accent' : ''}">${esc(examVal)}</span>
          <span class="v3-stat-sub">${examSub}</span>
        </button>
        <button class="v3-stat-cell" data-act="today-open-todos">
          <span class="v3-stat-lbl">待办</span>
          <span class="v3-stat-val ${hasOverdueTodo ? 'is-overdue' : ''}">${totalPending}</span>
          <span class="v3-stat-sub">${esc(todoSub)}</span>
        </button>
        <button class="v3-stat-cell" data-act="enter-space" data-val="${(rt.gradesArchive && rt.gradesArchive.records && rt.gradesArchive.records.length > 0) ? 'grades' : 'study'}">
          <span class="v3-stat-lbl">学业</span>
          ${(() => {
            const gRecs = (rt.gradesArchive && Array.isArray(rt.gradesArchive.records)) ? rt.gradesArchive.records : [];
            if (gRecs.length > 0 && grades) {
              const gs = grades.computeSummary(gRecs, { gpaScale: rt.gradesArchive.gpaScale, scopeFilter: rt.gradesArchive.scopeFilter });
              const blur = !!rt.gradesArchive.privacyBlur;
              const valStr = gs.weightedAvg !== null ? `${gs.weightedAvg.toFixed(1)} / ${gs.gpa.toFixed(2)}` : `${gs.totalCredits} 学分`;
              return `<span class="v3-stat-val ${blur ? 'is-privacy-blur' : ''}" style="font-size:20px;">${blur ? '••.• / •.••' : esc(valStr)}</span>
                <span class="v3-stat-sub">已修 ${gs.totalCredits} 学分 · 看成绩</span>`;
            }
            return `<span class="v3-stat-val">${acad.pct}%</span>
              <span class="v3-stat-sub progress-summary">${esc(rt.course?.courseMeta.title||"暂无课程")}<span>当前课进度</span></span>`;
          })()}
        </button>
      </div>

      ${insightHtml}

      <div class="v3-today-cols">
        <section>
          <div class="v3-sec-hd">
            <span class="v3-sec-title">今日的课</span>
            <button class="v3-sec-link" data-act="enter-space" data-val="schedule">周课表 ›</button>
          </div>
          ${classesBody}
        </section>
        <section>
          <div class="v3-sec-hd">
            <span class="v3-sec-title">近期待办</span>
            <div style="display:flex;align-items:center;gap:10px;">
              <button class="v3-sec-link" data-act="toggle-notice-panel" style="color:var(--accent);">粘贴通知</button>
              <button class="v3-sec-link" data-act="today-open-todos">全部 ›</button>
            </div>
          </div>
          <form class="v3-todo-quick" id="today-todo-form" novalidate>
            <input id="today-todo-input" class="v3-todo-input" type="text" placeholder="速记待办（如：交实验报告）" autocomplete="off" />
            <button type="submit" class="btn-soft" style="height:33px;padding:0 10px;font-size:12px;">添加</button>
          </form>
          ${renderNoticeBoxHtml()}
          <div class="v3-todo-list">
            ${consTodoHtml}
            ${todoRowsHtml || (!consTodoHtml ? `<div class="v3-empty-line"><span>暂无未完成待办</span></div>` : '')}
          </div>
          ${pendingTodos.length > maxTodoShown ? `<div style="margin-top:6px;text-align:right;"><button class="v3-sec-link" data-act="today-open-todos">还有 ${pendingTodos.length - maxTodoShown} 项 ›</button></div>` : ''}
        </section>
      </div>`;
  }

  function renderScheduleDeadlineStrip(wkNum) {
    const now = today.getNowDate();
    const exams = [];
    const seen = new Set();
    getVisibleCourses().forEach(c => {
      const d = formatExamDisplay(getCourseExamInfo(c.courseId));
      if (d && !d.isFinished && d.daysLeft >= 0 && d.daysLeft <= 10) {
        const k = campus.normCourseName(c.title);
        if (!seen.has(k)) { seen.add(k); exams.push({ title: c.title, label: d.countdownText, isExam: true, courseId: c.courseId }); }
      }
    });
    (rt.prefs.customExams || []).forEach(ex => {
      const d = formatExamDisplay(ex);
      if (d && !d.isFinished && d.daysLeft >= 0 && d.daysLeft <= 10) {
        exams.push({ title: ex.title, label: d.countdownText, isExam: true, courseId: '' });
      }
    });
    const ddls = (rt.prefs.todos || [])
      .filter(t => t && !t.done && t.dueDate)
      .map(t => ({ t, due: today.formatTodoTag(t,now) }))
      .filter(x => x.due.sortMs <= now.getTime() + 10 * 86400000)
      .sort((a, b) => a.due.sortMs - b.due.sortMs)
      .slice(0, 4);

    if (exams.length === 0 && ddls.length === 0) return '';
    return `<div class="v3-ddl-strip">
      <span style="font-weight:600;color:var(--ink3);font-size:11.5px;">近期截止</span>
      ${exams.slice(0, 3).map(e => `<button class="v3-ddl-chip is-exam" data-act="today-open-exam" data-val="${esc(e.courseId)}">${ic('target', 'ic-sm')}<span>${esc(e.title)} · ${esc(e.label)}</span></button>`).join('')}
      ${ddls.map(({ t, due }) => `<button class="v3-ddl-chip" data-act="schedule-set-subtab" data-val="todos"><span>${esc(t.title)} · ${esc(due.label)}</span></button>`).join('')}
    </div>`;
  }

  function renderScheduleTimetablePanel() {
    const hrbust = isHrbustMode();
    const wk = rt.campus.ttWeek || getActiveWeekNum();
    const weekDays = today.getWeekSchedule({
      hrbustMode: hrbust,
      campusTimetable: rt.campus.timetable,
      customTimetable: rt.prefs.customTimetable,
      customOverrides: rt.prefs.customOverrides,
      weekNum: wk
    });
    const todayIdx = (today.getNowDate().getDay() + 6) % 7;
    const view = rt.campus.ttView || ((window.innerWidth || 1024) < 680 ? 'day' : 'grid');
    const overrides = (rt.prefs.customOverrides || []).filter(ov => ov && ov.week === wk);
    const hasAnyBase = hrbust
      ? !!(rt.campus.timetable && Array.isArray(rt.campus.timetable.entries) && rt.campus.timetable.entries.length > 0)
      : (Array.isArray(rt.prefs.customTimetable) && rt.prefs.customTimetable.length > 0);

    const toolbar = `<div class="campus-toolbar time-tools">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="上一周" data-act="tt-week-step" data-val="-1">‹</button>
        <strong style="font-size:12.5px;min-width:68px;text-align:center;display:inline-flex;align-items:center;justify-content:center;gap:2px;">第 ${renderOdometer(wk, 2)} 周</strong>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="下一周" data-act="tt-week-step" data-val="1">›</button>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 9px;" data-act="tt-week-now">${hrbust ? '本周' : '第1周'}</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <div class="tier-seg">
          <button class="${view === 'grid' ? 'on' : ''}" data-act="tt-set-view" data-val="grid">周网格</button>
          <button class="${view === 'day' ? 'on' : ''}" data-act="tt-set-view" data-val="day">按天</button>
          <button class="${view === 'list' ? 'on' : ''}" data-act="tt-set-view" data-val="list">清单</button>
        </div>
        <button class="btn-soft" style="height:30px;font-size:12px;" data-act="toggle-override-form">${ic('plus', 'ic-sm')}${rt.overrideFormOpen ? '收起' : '临时调课'}</button>
        ${hrbust
          ? `<button class="btn-primary" style="height:30px;font-size:12px;padding:0 11px;" data-act="campus-sync-tt">${ic('rotate', 'ic-sm')}刷新课表</button>`
          : `<button class="btn-soft" style="height:30px;font-size:12px;" data-act="trigger-import-ics">${ic('upload', 'ic-sm')}导入 .ics</button>
             <button class="btn-primary" style="height:30px;font-size:12px;padding:0 11px;" data-act="toggle-add-course-form">${ic('plus', 'ic-sm')}${rt.campusAddCourseOpen ? '收起' : '添加课程'}</button>`}
      </div>
    </div>`;

    const overrideForm = rt.overrideFormOpen ? `<div class="generic-form-card">
      <div style="font-size:12px;color:var(--ink2);margin-bottom:8px;">仅对<strong>第 ${wk} 周</strong>指定时段生效，绝不污染原固定周课表。</div>
      <div class="generic-form-grid">
        <div><label class="filter-dim-label" style="margin-top:0;">操作类型</label><select aria-label="操作类型" id="ov-action" class="bs-input"><option value="add">临时加课 / 实验课</option><option value="replace">替换为其他课程</option><option value="cancel">停课 / 取消</option></select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">课程名称</label><input id="ov-title" class="bs-input" type="text" placeholder="如：高电压实验" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">星期</label><select aria-label="星期" id="ov-day" class="bs-input">${campus.WEEKDAYS.map((l, i) => `<option value="${i}" ${i === todayIdx ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">节次</label><select aria-label="节次" id="ov-period" class="bs-input">${campus.PERIOD_SLOTS.map((s, i) => `<option value="${i}">${s.label} (${s.start})</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">教室地点（选填）</label><input id="ov-loc" class="bs-input" type="text" placeholder="如：西-实验楼302" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">任课教师（选填）</label><input id="ov-teacher" class="bs-input" type="text" placeholder="选填" /></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button class="btn-soft" style="height:32px;font-size:12px;" data-act="toggle-override-form">取消</button>
        <button class="btn-primary" style="height:32px;font-size:12px;padding:0 14px;" data-act="save-override">应用到第 ${wk} 周</button>
      </div>
    </div>` : '';

    const addCourseForm = (!hrbust && rt.campusAddCourseOpen) ? `<div class="generic-form-card">
      <div class="generic-form-grid">
        <div><label class="filter-dim-label" style="margin-top:0;">课程名称</label><input id="gen-tt-name" class="bs-input" type="text" placeholder="如：高等数学" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">教室地点（选填）</label><input id="gen-tt-loc" class="bs-input" type="text" placeholder="如：教三-201" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">星期</label><select aria-label="星期" id="gen-tt-day" class="bs-input">${campus.WEEKDAYS.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">节次</label><select aria-label="节次" id="gen-tt-period" class="bs-input">${campus.PERIOD_SLOTS.map((s, i) => `<option value="${i}">${s.label} (${s.start})</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">任课教师（选填）</label><input id="gen-tt-teacher" class="bs-input" type="text" placeholder="如：李老师" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">周次范围</label><input id="gen-tt-weeks" class="bs-input" type="text" value="1-16周" placeholder="如：1-16周 / 1-15单周" /></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button class="btn-soft" style="height:32px;font-size:12px;" data-act="toggle-add-course-form">取消</button>
        <button class="btn-primary" style="height:32px;font-size:12px;padding:0 14px;" data-act="save-custom-course">保存课程</button>
      </div>
    </div>` : '';

    const overrideTags = overrides.length > 0 ? `<div class="v3-override-list">
      ${overrides.map(ov => {
        const actTxt = ov.action === 'cancel' ? '停课' : (ov.action === 'replace' ? '替换' : '临时加课');
        const pLbl = (campus.PERIOD_SLOTS[ov.periodIdx] || {}).label || '';
        return `<span class="v3-override-tag"><span>${esc(campus.WEEKDAYS[ov.dayIdx])} ${esc(pLbl)} · ${actTxt}${ov.title ? ' ' + esc(ov.title) : ''}</span><button data-act="delete-override" data-id="${esc(ov.id)}" style="color:var(--red);" title="移除此条临时调课">✕</button></span>`;
      }).join('')}
    </div>` : '';

    let bodyHtml = '';
    if (!hasAnyBase && overrides.length === 0) {
      bodyHtml = hrbust
        ? `<div class="campus-notice"><b>暂未拉取学期课表</b>${campus.isSupported() ? '请先在「教务」登录并点击「刷新课表」，或先用「临时调课」记录课程。' : '当前为离线静态网页，可使用「临时调课」或切至「通用高校模式」导入 .ics 课表。'}</div>`
        : `<div class="campus-notice"><b>暂未添加个人课表</b>支持直接导入标准 <code>.ics</code> 文件，或点击「添加课程」手动录入，全部数据仅保存在本地。</div>`;
    } else if (view === 'day') {
      const dIdx = rt.campus.ttDayIdx !== undefined ? rt.campus.ttDayIdx : todayIdx;
      const dayTabs = `<div class="tt-day-tabs">${campus.WEEKDAYS.map((lbl, i) => `<button class="chip ${i === dIdx ? 'on' : ''}" data-act="tt-set-day" data-val="${i}">${lbl.replace('周', '')}</button>`).join('')}</div>`;
      const dayItems = weekDays[dIdx] || [];
      bodyHtml = dayTabs + (dayItems.length > 0
        ? dayItems.map(c => `<div class="tt-day-card"><div class="tt-day-time">${esc(c.slotLabel)}<div style="color:var(--ink3);font-weight:500;">${esc(c.start)}</div></div><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13.5px;color:var(--ink);">${esc(c.title)}${c.isOverride ? ' <span class="v3-due-tag is-soon" style="font-size:10px;">临时</span>' : ''}</div><div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([c.location, c.teacher, c.weekSpec].filter(Boolean).join(' · '))}</div></div></div>`).join('')
        : `<div class="campus-notice">第 ${wk} 周 ${campus.WEEKDAYS[dIdx]} 暂无排课</div>`);
    } else if (view === 'list') {
      const flat = [];
      weekDays.forEach((arr, d) => arr.forEach(c => flat.push({ d, c })));
      bodyHtml = flat.length > 0 ? flat.map(({ d, c }) => `<div class="campus-exam-row">
        <div style="min-width:0;">
          <div style="font-weight:650;font-size:13.5px;color:var(--ink);display:flex;align-items:center;gap:6px;"><span class="v3-course-dot" style="background:${c.color};"></span><span>${esc(c.title)}</span>${c.isOverride ? '<span class="v3-due-tag is-soon" style="font-size:10px;">调课</span>' : ''}</div>
          <div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([campus.WEEKDAYS[d], c.slotLabel, c.location, c.teacher, c.weekSpec].filter(Boolean).join(' · '))}</div>
        </div>
        ${c.isOverride ? `<button class="btn-soft" style="height:26px;font-size:11.5px;color:var(--red);" data-act="delete-override" data-id="${esc(c.overrideId)}">移除</button>` : ''}
      </div>`).join('') : `<div class="campus-notice">第 ${wk} 周暂无活跃课程</div>`;
    } else {
      const headRow = `<tr><th class="tt-period-col">节次</th>${campus.WEEKDAYS.map((lbl, i) => `<th class="${i === todayIdx ? 'is-today' : ''}">${lbl}</th>`).join('')}</tr>`;
      const bodyRows = campus.PERIOD_SLOTS.map(slot => {
        const tds = campus.WEEKDAYS.map((_, d) => {
          const cellItems = (weekDays[d] || []).filter(c => c.periodIdx === slot.idx);
          const cards = cellItems.map(c => `<div class="tt-cell-card tt-tone-${courseToneIdx(c.title)}" style="cursor:default;"><b>${esc(c.title)}${c.isOverride ? ' · 调' : ''}</b><div>${esc(c.location || '')}</div><div style="opacity:.82;">${esc(c.teacher || '')}</div></div>`).join('');
          return `<td>${cards}</td>`;
        }).join('');
        return `<tr><td class="tt-period-col"><strong>${esc(slot.label)}</strong><small>${esc(slot.start)}</small></td>${tds}</tr>`;
      }).join('');
      bodyHtml = `<div class="tt-scroll"><table class="tt-grid"><thead>${headRow}</thead><tbody>${bodyRows}</tbody></table></div>`;
    }

    const manage = !hrbust && hasAnyBase ? `<details class="generic-form-card">
      <summary style="cursor:pointer">管理本地排课（${rt.prefs.customTimetable.length}）</summary>
      ${rt.prefs.customTimetable.map((c,i)=>c?`<div class="tt-day-card">
        <div style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${esc(c.courseName||c.title||'未命名')}</b>
        <div style="color:var(--ink2);font-size:12px">${esc([campus.WEEKDAYS[c.weekday],campus.PERIOD_SLOTS[c.periodIdx]?.label,c.weeks,c.location].filter(Boolean).join(' · '))}</div></div>
        <button class="btn-soft" data-act="delete-custom-course" data-idx="${i}">移除</button></div>`:'').join('')}
    </details>` : '';
    return toolbar + renderScheduleDeadlineStrip(wk) + overrideForm + addCourseForm + overrideTags + bodyHtml + manage;
  }

  function renderScheduleTodosPanel() {
    const now = today.getNowDate();
    const allTodos = Array.isArray(rt.prefs.todos) ? rt.prefs.todos : [];
    const pending = allTodos.filter(t => t && !t.done)
      .map(t => ({ t, due: today.formatTodoTag(t,now) }))
      .sort((a, b) => a.due.sortMs - b.due.sortMs);
    const completed = allTodos.filter(t => t && t.done);
    const displayLimit=rt.todoLimit||60;
    const dayEnd=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime();
    const groupOf=({due})=>due.sortMs===Number.MAX_SAFE_INTEGER?'无截止':due.tone==='overdue'?'已逾期':due.sortMs<dayEnd?'今天':'稍后';
    const groups=new Map();
    for(const entry of pending){
      const key=groupOf(entry);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(entry.t.id);
    }
    const visible=pending.slice(0,displayLimit);
    const section=(entry,i)=>{
      const label=groupOf(entry);
      if(i&&groupOf(visible[i-1])===label)return '';
      const count=groups.get(label).length,shown=Math.min(displayLimit-i,count);
      return '<div class="task-break"><b>'+label+' · '+count+'</b>'+(shown>1?'<button data-act="batch-finish" data-val="'+label+'">完成本组 '+shown+' 项</button>':'')+'</div>';
    };

    return `
      <form class="v3-todo-quick" id="schedule-todo-form" novalidate style="flex-wrap:wrap;">
        <input id="sched-todo-title" class="v3-todo-input" style="min-width:180px;flex:2;" type="text" placeholder="任务标题（如：电力工程第3章作业）" />
        <input id="sched-todo-date" class="v3-todo-input" style="width:136px;flex:0 0 auto;" type="date" />
        <input id="sched-todo-time" class="v3-todo-input" style="width:94px;flex:0 0 auto;" type="time" value="23:59" />
        <input id="sched-todo-course" class="v3-todo-input" style="width:118px;flex:0 0 auto;" type="text" placeholder="课程（选填）" />
        <button type="submit" class="btn-primary" style="height:33px;font-size:12px;padding:0 13px;">添加</button>
        <button type="button" class="btn-soft" style="height:33px;font-size:12px;" data-act="toggle-notice-panel">粘贴通知</button>
      </form>
      ${renderNoticeBoxHtml()}
      <div class="v3-todo-list">
        ${rt.undoBatch?'<div class="task-break undo-batch" role="status">已完成 '+rt.undoBatch.ids.length+' 项<button data-act="batch-undo">撤销批量完成</button></div>':''}
        ${pending.length > 0 ? visible.map(({ t, due },i) => `
          ${section(visible[i],i)}
          <div data-group="${groupOf(visible[i])}" class="v3-todo-row" style="border-bottom:1px solid var(--card-border);border-radius:0;padding:10px 6px;">
            <div class="v3-todo-row-left">
              <button type="button" class="v3-todo-check" data-act="toggle-todo" data-id="${esc(t.id)}" aria-label="完成">${ic('check', 'ic-sm')}</button>
              ${todoText(t)}
              ${t.courseName ? `<span class="v3-todo-meta">${esc(t.courseName)}</span>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${renderDueTagHtml(due)}
              <button type="button" class="v3-todo-del" aria-label="删除待办" data-act="delete-todo" data-id="${esc(t.id)}" title="删除">✕</button>
            </div>
          </div>`).join('') : `<div class="v3-empty-line"><span>当前没有未完成待办</span></div>`}
      </div>
      ${Math.max(pending.length,completed.length)>displayLimit?`<button class="btn-soft" data-act="more-todos">显示更多待办与已完成项目</button>`:""}
      ${completed.length > 0 ? `<details class="conquered-fold" style="margin-top:14px;">
        <summary><span>已完成 ${completed.length} 项</span>${ic('chevDown', 'ic-sm')}</summary>
        <div style="padding:0 10px 8px;">
          ${completed.slice(0,displayLimit).map(t => `<div class="v3-todo-row">
            <div class="v3-todo-row-left">
              <button type="button" class="v3-todo-check is-done" data-act="toggle-todo" data-id="${esc(t.id)}" aria-label="恢复">${ic('check', 'ic-sm')}</button>
              ${todoText(t)}
            </div>
            <button type="button" class="v3-todo-del" aria-label="删除待办" data-act="delete-todo" data-id="${esc(t.id)}">✕</button>
          </div>`).join('')}
        </div>
      </details>` : ''}`;
  }

  function renderScheduleRoomsPanel() {
    const supported = campus.isSupported();
    if (!supported) {
      return `<div class="campus-notice"><b>当前为离线网页模式</b>实时空教室直连需在 Windows (.exe) 或 Android (.apk) 原生客户端中使用，数据零本地缓存。</div>`;
    }
    const recs = rt.todayStudyRecs || [];
    const meta = rt.todayStudyRecsMeta || { scannedBuildings: [], totalRequests: 0 };
    const statusHint = rt.todayStudyRecsStatus === 'loading'
      ? '正在按需逐级扫楼（先查下节课楼栋）…'
      : (rt.todayStudyRecsStatus === 'need_login'
        ? '请先在「教务」登录会话后再一键推荐。'
        : (meta.scannedBuildings.length > 0
          ? `已实时查询 ${meta.totalRequests} 次（${meta.scannedBuildings.join('、')}），结果仅驻内存不落盘。`
          : '零缓存按需查询：优先扫下节课所在楼栋，不够再扩至同校区最多 4 栋。'));

    return `
      <div class="campus-toolbar room-tools">
        <span style="font-size:12px;color:var(--ink2);">${esc(statusHint)}</span>
        <button class="btn-primary" style="height:30px;font-size:12px;padding:0 12px;" data-act="run-study-room-rec">${ic('sparkles', 'ic-sm')}智能推荐自习位</button>
      </div>
      ${recs.length > 0 ? `<div class="v3-room-rec-list">
        ${recs.map(r => `<div class="v3-room-rec">
          <div>
            <div class="v3-room-rec-name">${esc(r.roomName)}</div>
            <div class="v3-room-rec-meta">${esc([r.building, r.untilLabel, r.proximityLabel].filter(Boolean).join(' · '))}</div>
          </div>
          <span class="v3-due-tag is-week">${esc(r.continuousLabel)}</span>
        </div>`).join('')}
      </div>` : ''}
      <details class="conquered-fold" open style="margin-top:8px;">
        <summary><span>手动按教学楼 / 节次查询全部空教室</span>${ic('chevDown', 'ic-sm')}</summary>
        <div style="padding:10px 12px 12px;">${renderCampusTabRooms()}</div>
      </details>`;
  }

  function renderScheduleView() {
    const host = document.getElementById('schedule-view');
    if (!host) return;
    const hrbust = isHrbustMode();
    let sub = rt.scheduleSubTab || 'timetable';
    if (!hrbust && sub === 'rooms') sub = 'timetable';
    rt.scheduleSubTab = sub;

    const tabs = [['timetable', '周课表'], ['todos', '待办']];
    if (hrbust) tabs.push(['rooms', '自习位']);

    let bodyHtml = '';
    if (sub === 'todos') bodyHtml = renderScheduleTodosPanel();
    else if (sub === 'rooms') bodyHtml = renderScheduleRoomsPanel();
    else bodyHtml = renderScheduleTimetablePanel();

    host.innerHTML = `
      <h1 class="v3-greeting" style="margin-bottom:14px;">日程与空间</h1>
      <div class="v3-subtabs" role="tablist">
        ${tabs.map(([k, lbl]) => `<button class="v3-subtab ${sub === k ? 'is-active' : ''}" role="tab" aria-selected="${sub===k}" aria-controls="schedule-panel" id="tab-${k}" data-act="schedule-set-subtab" data-val="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="schedule-panel" role="tabpanel" id="schedule-panel" aria-labelledby="tab-${sub}">${bodyHtml}</div>`;
    requestAnimationFrame(() => syncAllSegThumbs(host, false));
  }

  function renderGradesTrendSvg(series) {
    if (!Array.isArray(series) || series.length < 2) return '';
    const valid = series.filter(s => s.weightedAvg !== null);
    if (valid.length < 2) return '';
    const W = 680, H = 132, padL = 34, padR = 24, padT = 20, padB = 26;
    const minV = Math.max(0, Math.floor((Math.min(...valid.map(x => x.weightedAvg)) - 4) / 5) * 5);
    const maxV = Math.min(100, Math.ceil((Math.max(...valid.map(x => x.weightedAvg)) + 4) / 5) * 5);
    const span = Math.max(10, maxV - minV);
    const xAt = (i) => padL + (i / (valid.length - 1)) * (W - padL - padR);
    const yAt = (v) => padT + ((maxV - v) / span) * (H - padT - padB);
    const pts = valid.map((s, i) => `${xAt(i).toFixed(1)},${yAt(s.weightedAvg).toFixed(1)}`).join(' ');
    const midV = Math.round((minV + maxV) / 2);
    return `<div class="gr-trend-box">
      <div class="gr-trend-hd">
        <span>学期加权均分趋势</span>
        <span style="font-size:11px;color:var(--ink3);">${valid.length} 个学期</span>
      </div>
      <svg class="gr-trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-label="学期趋势折线图">
        <line class="gr-trend-grid" x1="${padL}" y1="${yAt(maxV).toFixed(1)}" x2="${W - padR}" y2="${yAt(maxV).toFixed(1)}" />
        <line class="gr-trend-grid" x1="${padL}" y1="${yAt(midV).toFixed(1)}" x2="${W - padR}" y2="${yAt(midV).toFixed(1)}" />
        <line class="gr-trend-grid" x1="${padL}" y1="${yAt(minV).toFixed(1)}" x2="${W - padR}" y2="${yAt(minV).toFixed(1)}" />
        <text class="gr-trend-lbl" x="0" y="${(yAt(maxV) + 3).toFixed(1)}">${maxV}</text>
        <text class="gr-trend-lbl" x="0" y="${(yAt(midV) + 3).toFixed(1)}">${midV}</text>
        <text class="gr-trend-lbl" x="0" y="${(yAt(minV) + 3).toFixed(1)}">${minV}</text>
        <polyline class="gr-trend-line" points="${pts}" />
        ${valid.map((s, i) => {
          const cx = xAt(i).toFixed(1);
          const cy = yAt(s.weightedAvg).toFixed(1);
          return `<circle class="gr-trend-dot" cx="${cx}" cy="${cy}" r="3.5" />
            <text class="gr-trend-val" x="${cx}" y="${(yAt(s.weightedAvg) - 8).toFixed(1)}" text-anchor="middle">${s.weightedAvg.toFixed(1)}</text>
            <text class="gr-trend-lbl" x="${cx}" y="${H - 6}" text-anchor="middle">${esc(s.label)}</text>`;
        }).join('')}
      </svg>
    </div>`;
  }

  function renderGradesView() {
    const host = document.getElementById('grades-view');
    if (!host) return;
    const hrbust = isHrbustMode();
    const arch = grades.normArchive(rt.gradesArchive);
    rt.gradesArchive = arch;
    const scale = arch.gpaScale || 'hrbust';
    const scope = arch.scopeFilter || 'all';
    const blur = !!arch.privacyBlur;
    const blurCls = blur ? 'is-privacy-blur' : '';
    const sum = grades.computeSummary(arch.records, { gpaScale: scale, scopeFilter: scope });
    const simKeys = Object.keys(rt.gradeSimOverrides || {});
    const sim = grades.simulateWhatIf(arch.records, {
      gpaScale: scale,
      scopeFilter: scope,
      overrides: rt.gradeSimOverrides,
      targetAvg: rt.gradeSimTargetAvg,
      futureCredits: rt.gradeSimFutureCr
    });
    const newCnt = arch.records.filter(r => r.isNew).length;
    const maxGpa = scale === 'hrbust' ? 5 : 4;
    const scaleLbl = scale === 'hrbust' ? '哈理工 5.0' : (scale === 'std4' ? '标准 4.0' : '北大 4.0');

    // Group all records by term (descending)
    const termGroups = new Map();
    const scopedRecs = scope === 'core'
      ? arch.records.filter(r => r.category === 'required' || r.category === 'limited')
      : arch.records;
    scopedRecs.forEach(r => {
      if (!termGroups.has(r.term)) termGroups.set(r.term, { term: r.term, label: r.termLabel || r.term, items: [] });
      termGroups.get(r.term).items.push(r);
    });
    const sortedTerms = Array.from(termGroups.values()).sort((a, b) => b.term.localeCompare(a.term));

    const sandboxHtml = arch.records.length > 0 ? `
      <details class="gr-sandbox" ${rt.gradeSimOpen || simKeys.length > 0 ? 'open' : ''} id="gr-sandbox-fold">
        <summary>
          <span>目标分与重修沙盘${simKeys.length > 0 ? `（已模拟 ${simKeys.length} 科）` : ''}</span>
          <span style="font-size:11.5px;color:var(--ink3);">${simKeys.length > 0 ? `Δ 均分 ${sim.deltaAvg >= 0 ? '+' : ''}${sim.deltaAvg.toFixed(2)}` : '展开推演'}</span>
        </summary>
        <div class="gr-sandbox-body">
          <div class="gr-bar-pair">
            <div class="gr-bar-row">
              <span style="color:var(--ink3);">当前基线</span>
              <div class="gr-bar-track"><div class="gr-bar-fill" style="width:${Math.min(100, Math.max(0, sim.base.weightedAvg || 0))}%"></div></div>
              <span class="gr-bar-val ${blurCls}">${sim.base.weightedAvg !== null ? sim.base.weightedAvg.toFixed(2) : '—'}</span>
            </div>
            <div class="gr-bar-row">
              <span style="color:var(--accent);font-weight:600;">模拟预期</span>
              <div class="gr-bar-track"><div class="gr-bar-fill is-sim" style="width:${Math.min(100, Math.max(0, sim.next.weightedAvg || 0))}%"></div></div>
              <span class="gr-bar-val ${blurCls}" style="color:var(--accent);">${sim.next.weightedAvg !== null ? sim.next.weightedAvg.toFixed(2) : '—'}</span>
            </div>
          </div>
          ${simKeys.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            ${simKeys.map(rid => {
              const rec = arch.records.find(x => x.id === rid);
              if (!rec) return '';
              return `<span class="gr-sim-chip">${esc(rec.courseName)}: ${esc(rec.rawScore)} → <strong>${esc(rt.gradeSimOverrides[rid])}</strong> <button data-act="gr-sim-del" data-id="${esc(rid)}" aria-label="移除模拟">×</button></span>`;
            }).join('')}
            <button class="pill-btn" style="height:24px;font-size:11px;" data-act="gr-sim-clear">清除全部模拟</button>
          </div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:12px;color:var(--ink2);">后续计划</span>
            <input id="gr-target-cr" class="bs-input" type="number" min="1" max="120" step="0.5" style="width:74px;height:30px;padding:0 8px;" value="${esc(rt.gradeSimFutureCr)}" placeholder="学分" />
            <span style="font-size:12px;color:var(--ink2);">学分 · 目标均分</span>
            <input id="gr-target-avg" class="bs-input" type="number" min="60" max="100" step="0.5" style="width:78px;height:30px;padding:0 8px;" value="${esc(rt.gradeSimTargetAvg)}" placeholder="如 88" />
            <button class="btn-soft" style="height:30px;font-size:12px;padding:0 10px;" data-act="gr-calc-target">测算</button>
            ${sim.neededAvg !== null ? `<span style="font-size:12px;color:${sim.achievable ? '#3B8070' : '#B44C3D'};font-weight:600;">${sim.achievable ? `后续需均分 ≥ ${sim.neededAvg}` : `需均分 ${sim.neededAvg}（超出100分）`}</span>` : ''}
          </div>
        </div>
      </details>` : '';

    const termsHtml = sortedTerms.length > 0 ? sortedTerms.map((tg, tIdx) => {
      const tStat = sum.termSeries.find(x => x.term === tg.term);
      return `<details class="gr-term-group" ${tIdx < 2 ? 'open' : ''}>
        <summary>
          <span>${esc(tg.label)} <span style="font-size:12px;font-weight:400;color:var(--ink3);">(${tg.items.length} 科)</span></span>
          <span class="${blurCls}" style="font-size:12px;font-weight:500;color:var(--ink2);font-variant-numeric:tabular-nums;">${tStat && tStat.weightedAvg !== null ? `均分 ${tStat.weightedAvg.toFixed(2)} · GPA ${tStat.gpa.toFixed(2)} · ${tStat.credits}学分` : `${tStat ? tStat.credits : 0} 学分`}</span>
        </summary>
        ${tg.items.map(r => {
          const sv = grades.parseScoreValue(r.rawScore);
          const gp = (!sv.isPassFail && sv.numeric !== null) ? grades.scoreToGpa(sv.numeric, scale) : null;
          const isSup = sum.supersededIds.has(r.id);
          const scCls = sv.isEmpty ? '' : (!sv.passed ? 'is-fail' : (sv.numeric >= 90 ? 'is-high' : ''));
          return `<div class="gr-row ${isSup ? 'is-superseded' : ''}">
            <div class="gr-row-name">
              <span class="v3-course-dot" style="background:${today.getCourseColor(r.courseName)};"></span>
              <span class="gr-row-title" title="${esc(r.courseName)}">${esc(r.courseName)}</span>
              ${r.isNew ? `<span class="v3-due-tag is-soon" style="font-size:10px;padding:1px 4px;">新</span>` : ''}
              ${isSup ? `<span class="v3-due-tag is-week" style="font-size:10px;padding:1px 4px;">已替换</span>` : ''}
              ${r.category === 'elective' ? `<span class="v3-due-tag is-week" style="font-size:10px;padding:1px 4px;">任选</span>` : ''}
            </div>
            <div class="gr-num">${r.credit} 学分</div>
            <div class="gr-score ${scCls} ${blurCls}">${esc(sv.display)}${sv.needsReview?' · 待核验':''}</div>
            <div class="gr-num gr-row-gp ${blurCls}">${gp !== null ? gp.toFixed(2) : (sv.isPassFail ? '计学分' : '—')}</div>
            <div class="gr-row-acts">
              ${(!sv.isPassFail && sv.numeric !== null) ? `<button class="gr-act-btn" data-act="gr-sim-pick" data-id="${esc(r.id)}" title="模拟重修或提分">推演</button>` : ''}
              <button class="gr-act-btn" data-act="gr-edit" data-id="${esc(r.id)}">编辑</button>
              <button class="gr-act-btn" data-act="gr-del" data-id="${esc(r.id)}">删除</button>
            </div>
          </div>`;
        }).join('')}
      </details>`;
    }).join('') : `<div class="v3-empty-line" style="margin-top:20px;flex-direction:column;align-items:flex-start;gap:10px;">
      <span>还没有归档成绩。${hrbust ? '可点击「教务抓分」一键同步，或粘贴教务网页表格 / 手动录入。' : '请点击「粘贴成绩表」识别教务网页表格，或直接手动录入。'}</span>
    </div>`;

    host.innerHTML = `
      <h1 class="v3-greeting">成绩档案</h1>
      <div class="v3-subline">
        <span>本地永久归档 · ${scaleLbl}${arch.lastSyncedAt ? ` · 上次更新 ${fmtSyncTime(arch.lastSyncedAt)}` : ''}</span>
        ${newCnt > 0 ? `<button class="v3-due-tag is-soon" style="cursor:pointer;" data-act="gr-mark-read">+${newCnt} 新出分 · 标已读</button>` : ''}
      </div>

      <div class="gr-toolbar">
        <div class="gr-toolbar-group">
          ${hrbust ? `<button class="btn-primary" style="height:32px;font-size:12.5px;padding:0 12px;" data-act="gr-sync-campus">${ic('rotate', 'ic-sm')}<span>教务抓分</span></button>` : ''}
          <button class="btn-soft" style="height:32px;font-size:12.5px;" data-act="gr-open-paste">${ic('upload', 'ic-sm')}<span>粘贴成绩表</span></button>
          <button class="btn-soft" style="height:32px;font-size:12.5px;" data-act="gr-open-manual">${ic('plus', 'ic-sm')}<span>手动录入</span></button>
        </div>
        <div class="gr-toolbar-group">
          <div class="tier-seg" id="seg-gr-scale">
            <button class="${scale === 'hrbust' ? 'on' : ''}" data-act="gr-set-scale" data-val="hrbust">哈理工</button>
            <button class="${scale === 'std4' ? 'on' : ''}" data-act="gr-set-scale" data-val="std4">标准4.0</button>
            <button class="${scale === 'pku4' ? 'on' : ''}" data-act="gr-set-scale" data-val="pku4">北大4.0</button>
          </div>
          <button class="pill-btn ${scope === 'core' ? 'is-teal' : ''}" style="height:28px;font-size:11.5px;" data-act="gr-toggle-scope">${scope === 'core' ? '仅必修+限选' : '全部课程'}</button>
          <button class="pill-btn ${blur ? 'active' : ''}" style="height:28px;font-size:11.5px;" data-act="gr-toggle-blur">${ic(blur ? 'eyeOff' : 'eye', 'ic-sm')}<span>${blur ? '已模糊' : '隐私'}</span></button>
        </div>
      </div>

      <div class="v3-stat-row" role="region" aria-label="成绩核心指标">
        <div class="v3-stat-cell">
          <span class="v3-stat-lbl">加权均分</span>
          <span class="v3-stat-val ${blurCls}">${sum.weightedAvg !== null ? (blur ? '••.•' : sum.weightedAvg.toFixed(2)) : '—'}</span>
          <span class="v3-stat-sub">计分 ${sum.numericCredits} 学分</span>
        </div>
        <div class="v3-stat-cell">
          <span class="v3-stat-lbl">GPA（/${maxGpa}.0）</span>
          <span class="v3-stat-val ${blurCls}">${sum.gpa !== null ? (blur ? '•.••' : sum.gpa.toFixed(2)) : '—'}</span>
          <span class="v3-stat-sub">${esc(scaleLbl)}</span>
        </div>
        <div class="v3-stat-cell">
          <span class="v3-stat-lbl">已修学分</span>
          <span class="v3-stat-val">${sum.totalCredits}</span>
          <span class="v3-stat-sub">重修去重计 1 次</span>
        </div>
        <div class="v3-stat-cell">
          <span class="v3-stat-lbl">归档科目</span>
          <span class="v3-stat-val">${sum.courseCount}</span>
          <span class="v3-stat-sub">${sum.failedCount > 0 ? `${sum.failedCount} 科待重修/补考` : `通过 ${sum.passedCount} 科`}</span>
        </div>
      </div>

      <details class="conquered-fold"><summary>查看统计口径与待核验成绩</summary>
        <p style="padding:10px;font-size:13px;color:var(--ink2)">优先按课程代码归组，缺少代码时按规范化名称归组。同组保留最高有效成绩，平分时选较新学期。编辑时可改为独立计分。数值成绩按学分加权，通过制只计通过学分。待核验记录暂不计入。当前参与计分 ${sum.numericCredits} 学分，待核验 ${arch.records.filter(r=>grades.parseScoreValue(r.rawScore).needsReview).length} 条。</p>
        ${!blur&&sum.numericCredits?`<div class="grade-formula">
          <b>均分 ${sum.weightedSum} ÷ ${sum.numericCredits}　·　GPA ${sum.gpaSum} ÷ ${sum.numericCredits}</b>
          ${sum.effectiveRecords.filter(r=>r.credit>0&&grades.parseScoreValue(r.rawScore).numeric!=null).map(r=>`<div><span>${esc(r.courseName)} · ${esc(r.courseCode||r.termLabel)}${r.independent?' · 独立':''}</span><span>${grades.parseScoreValue(r.rawScore).numeric} × ${r.credit}</span></div>`).join('')}
        </div>`:''}
      </details>
      ${blur?'':renderGradesTrendSvg(sum.termSeries)}
      ${sandboxHtml}
      ${termsHtml}`;
    requestAnimationFrame(() => syncAllSegThumbs(host, false));
  }

  async function saveGradesArchiveNow() {
    await store.saveGradesArchive(rt.gradesArchive);
  }

  async function syncCampusGrades() {
    if (!isHrbustMode() || !campus.isSupported()) {
      showToast('当前环境不支持直连教务，请使用「粘贴成绩表」');
      return;
    }
    const okLogin = await ensureCampusSessionQuiet();
    if (!okLogin) {
      openCampusLoginModal(() => syncCampusGrades());
      return;
    }
    const taskId = beginCampusTask('正在从教务抓取成绩并归档…');
    try {
      const res = await campus.fetchGrades(rt.campus.menuUrls, { reqId: taskId });
      endCampusTask(taskId);
      if (res.loginRequired) {
        rt.campus.loggedIn = false;
        openCampusLoginModal(() => syncCampusGrades());
        return;
      }
      if (!res.records || res.records.length === 0) {
        const diag = campus.buildGradesDiagnosticSummary(res);
        showToast('教务未返回可识别成绩（可能需评教或结构变动），已支持粘贴表格录入');
        try { console.info('Serenty grades diag:', diag); } catch (e) {}
        return;
      }
      const merged = grades.mergeGradesArchive(rt.gradesArchive, res.records, 'campus');
      rt.gradesArchive = merged.archive;
      await saveGradesArchiveNow();
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      showToast(`已归档成绩 ${res.records.length} 条${merged.newCount > 0 ? `（+${merged.newCount} 新出分）` : '（暂无新分）'}`);
    } catch (err) {
      endCampusTask(taskId);
      showToast('抓分失败：' + ((err && err.message) || err));
    }
  }

  function openGradeEntryModal(mode, editId) {
    const titleEl = document.getElementById('grade-entry-title');
    const body = document.getElementById('grade-entry-body');
    if (!body) return;
    rt.gradeEditId = editId || '';
    if (mode === 'paste') {
      if (titleEl) titleEl.textContent = '粘贴教务成绩表（自动识别）';
      body.innerHTML = `<div style="font-size:12.5px;color:var(--ink2);margin-bottom:8px;line-height:1.5;">打开学校教务系统成绩页 → 全选复制表格行 → 粘贴到下方（支持 Tab / 多空格分隔，自动识别学期、课程名、学分、分数/五级制/二级制）。</div>
        <textarea id="gr-paste-area" class="code-area" style="height:170px;" placeholder="示例：\n学期\t课程名称\t学分\t成绩\t属性\n2025-2026-1\t高电压绝缘技术\t3.0\t92\t必修\n2025-2026-1\t电工材料基础\t2.5\t优\t必修"></textarea>
        <div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end;">
          <button class="btn-soft" data-close="grade-entry-modal">取消</button>
          <button class="btn-primary" data-act="gr-commit-paste">识别并归档</button>
        </div>`;
    } else {
      const existing = editId ? (rt.gradesArchive.records || []).find(x => x.id === editId) : null;
      if (titleEl) titleEl.textContent = existing ? '编辑成绩记录' : '手动录入成绩';
      body.innerHTML = `<div class="bs-row2 bs-field">
          <div><label for="gr-inp-term">学期</label><input id="gr-inp-term" class="bs-input" type="text" placeholder="如 2025-2026-1 或 2026秋" value="${esc(existing ? existing.term : '2026-2027-1')}" /></div>
          <div><label for="gr-inp-credit">学分</label><input id="gr-inp-credit" class="bs-input" type="number" step="0.5" min="0" max="20" value="${esc(existing ? existing.credit : '2.0')}" /></div>
        </div>
        <div class="bs-field">
          <label for="gr-inp-name">课程名称</label>
          <input id="gr-inp-name" class="bs-input" type="text" placeholder="如：高电压绝缘技术" value="${esc(existing ? existing.courseName : '')}" />
        </div>
        <div class="bs-row2 bs-field">
          <div><label for="gr-inp-score">成绩（百分制 / 优·良·中·及格 / 合格）</label><input id="gr-inp-score" class="bs-input" type="text" placeholder="如 89 或 优 或 合格" value="${esc(existing ? existing.rawScore : '')}" /></div>
          <div><label for="gr-inp-cat">课程属性</label>
            <select aria-label="成绩类别" id="gr-inp-cat" class="bs-input">
              <option value="required" ${(!existing || existing.category === 'required') ? 'selected' : ''}>必修</option>
              <option value="limited" ${(existing && existing.category === 'limited') ? 'selected' : ''}>限选</option>
              <option value="elective" ${(existing && existing.category === 'elective') ? 'selected' : ''}>任选</option>
              <option value="other" ${(existing && existing.category === 'other') ? 'selected' : ''}>其他</option>
            </select>
          </div>
        </div>
        <div class="bs-field">
          <label for="gr-inp-code">课程代码（选填）</label>
          <input id="gr-inp-code" maxlength="32" class="bs-input" placeholder="同代码按重修规则计算" value="${esc(existing?.courseCode||'')}" />
          <label style="display:flex;gap:7px;align-items:center;margin:10px 0"><input type="checkbox" id="gr-independent" ${existing?.independent?'checked':''}>本条独立计分，不合并同名或同代码课程</label>
          <label for="gr-inp-type">考试性质</label>
          <input id="gr-inp-type" class="bs-input" type="text" placeholder="正常 / 补考 / 重修" value="${esc(existing ? existing.examType : '正常')}" />
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end;">
          <button class="btn-soft" data-close="grade-entry-modal">取消</button>
          <button class="btn-primary" data-act="gr-commit-manual">${existing ? '保存修改' : '保存归档'}</button>
        </div>`;
    }
    openModal('grade-entry-modal');
  }

  function openEditQuestionModal(qid) {
    if (!rt.course || !rt.idx) return;
    const q = rt.idx.qMap.get(qid);
    if (!q) return;
    const body = document.getElementById('edit-question-body');
    if (!body) return;
    const cid = rt.course.courseMeta.courseId;
    const hasPatch = !!(rt.coursePatches && rt.coursePatches[cid] && rt.coursePatches[cid][qid]);
    const isChoice = q.kind === 'single' || q.kind === 'multi';
    const optsHtml = isChoice ? (q.options || []).map((o, i) => `
      <div class="bs-field" style="display:flex;gap:6px;align-items:center;">
        <span style="width:20px;font-weight:700;color:var(--ink2);">${esc(o.key)}</span>
        <input class="bs-input eq-opt-input" data-okey="${esc(o.key)}" value="${esc(strip(o.html))}" />
      </div>`).join('') : '';
    const ansInputHtml = isChoice
      ? `<div class="bs-field"><label for="eq-ans">正确答案字母（如 A 或 ABC）</label><input id="eq-ans" class="bs-input" value="${esc((q.answer || []).join(''))}" /></div>`
      : (q.kind === 'judge'
        ? `<div class="bs-field"><label for="eq-ans-bool">判断正误</label><select aria-label="判断题答案" id="eq-ans-bool" class="bs-input"><option value="true" ${q.answer === true ? 'selected' : ''}>正确（√）</option><option value="false" ${q.answer !== true ? 'selected' : ''}>错误（×）</option></select></div>`
        : (q.kind === 'flashcard'
          ? `<div class="bs-field"><label for="eq-ans-html">参考答案</label><textarea id="eq-ans-html" class="code-area" style="height:86px;">${esc(q.answerHtml || '')}</textarea></div>`
          : ''));

    body.innerHTML = `<div style="font-size:12px;color:var(--ink3);margin-bottom:8px;">修改仅保存在本机补丁层（Patch Overlay），绝不破坏内置原包；导出分享包时自动合并勘误。</div>
      <div class="bs-field"><label for="eq-stem">题干（${esc(q.num || q.id)}）</label><textarea id="eq-stem" class="code-area" style="height:86px;">${esc(q.stem || '')}</textarea></div>
      ${optsHtml}
      ${ansInputHtml}
      <div class="bs-field"><label for="eq-exp">简明解析</label><textarea id="eq-exp" class="code-area" style="height:86px;">${esc(q.expBrief || '')}</textarea></div>
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:10px;">
        <div>${hasPatch ? `<button class="btn-soft" style="color:var(--red);" data-act="eq-reset-patch" data-id="${esc(qid)}">恢复原题</button>` : ''}</div>
        <div style="display:flex;gap:8px;">
          <button class="btn-soft" data-close="edit-question-modal">取消</button>
          <button class="btn-primary" data-act="eq-save-patch" data-id="${esc(qid)}">保存微调</button>
        </div>
      </div>`;
    openModal('edit-question-modal');
  }

  function buildPrintA4RescueSheet(layoutCols) {
    if (!rt.course || !rt.idx) { showToast('当前未加载课程'); return; }
    const cols = (layoutCols === 3 || rt.a4LayoutCols === 3) ? 3 : 2;
    rt.a4LayoutCols = cols;
    rt.printMode = 'a4-rescue';
    const exemptSet = getExemptTopicSet();
    const sheets = Array.isArray(rt.course.cheatSheets) ? rt.course.cheatSheets : [];
    const recs = (rt.progress && rt.progress.records) || {};
    const stubborn = [];
    const noted = [];
    rt.idx.qMap.forEach(q => {
      if (exemptSet.has(q.topicId)) return;
      const r = recs[q.id];
      if (!r) return;
      if (r.inWrongBook || (Number(r.wrongCount) || 0) >= 2) {
        stubborn.push({ num: q.num || q.id, stem: strip(q.stem).slice(0, 80), exp: strip(q.expBrief || '').slice(0, 70), wc: Number(r.wrongCount) || 1 });
      }
      if (r.note && r.note.trim()) {
        noted.push({ num: q.num || q.id, note: r.note.trim().slice(0, 120) });
      }
    });
    stubborn.sort((a, b) => b.wc - a.wc);

    const cards = [];
    sheets.forEach(cs => {
      const items = [];
      (cs.blocks || []).forEach(b => {
        if (b.type === 'list' && Array.isArray(b.items)) {
          b.items.slice(0, 10).forEach(it => items.push(`<li>${esc(strip(it).slice(0, 96))}</li>`));
        } else if (b.type === 'table' && Array.isArray(b.rows)) {
          b.rows.slice(0, 8).forEach(row => {
            if (Array.isArray(row)) items.push(`<li>${esc(row.map(c => strip(c)).join(' · ').slice(0, 96))}</li>`);
          });
        }
      });
      if (items.length > 0) cards.push(`<div class="a4-card"><h4>${esc(cs.title)}</h4><ul>${items.join('')}</ul></div>`);
    });
    if (stubborn.length > 0) {
      cards.push(`<div class="a4-card"><h4>高频 / 顽固错题（Top ${Math.min(10, stubborn.length)}）</h4><ul>${stubborn.slice(0, 10).map(s => `<li><b>[${esc(s.num)}]</b> ${esc(s.stem)}${s.exp ? ` → ${esc(s.exp)}` : ''}</li>`).join('')}</ul></div>`);
    }
    if (noted.length > 0) {
      cards.push(`<div class="a4-card"><h4>个人考前便签（${Math.min(12, noted.length)}）</h4><ul>${noted.slice(0, 12).map(n => `<li><b>[${esc(n.num)}]</b> ${esc(n.note)}</li>`).join('')}</ul></div>`);
    }
    if (cards.length === 0) {
      cards.push('<div class="a4-card"><h4>暂无速查内容</h4><div>当前课程暂无口诀表、错题或便签。</div></div>');
    }

    const title = `${rt.course.courseMeta.title} · A4 一页纸救命速查单（${cols} 栏）`;
    const gridHtml = `<h3 style="margin:0 0 10px;font-family:var(--font-serif);color:#1F1E1C;font-size:16px;">${esc(title)}</h3><div class="a4-grid cols-${cols}">${cards.join('')}</div>`;
    const pr = document.getElementById('print-root');
    const prevBody = document.getElementById('print-preview-body');
    if (pr) pr.innerHTML = gridHtml;
    if (prevBody) prevBody.innerHTML = gridHtml;
    lastPrintExportHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>@page{size:A4 portrait;margin:8mm;}body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1F1E1C;font-size:10.5px;line-height:1.4;margin:0;padding:10px;}h3{margin:0 0 8px;border-bottom:2px solid #C96442;padding-bottom:4px;font-size:14px;}.a4-grid{display:grid;gap:8px;grid-template-columns:repeat(${cols},minmax(0,1fr));}.a4-card{border:1px solid #DFDDD5;border-radius:4px;padding:6px 8px;break-inside:avoid;}.a4-card h4{margin:0 0 3px;color:#C96442;font-size:11px;border-bottom:1px solid #EFEDE6;padding-bottom:2px;}.a4-card ul{margin:0;padding-left:14px;}.a4-card li{margin:2px 0;}</style></head><body>${gridHtml}</body></html>`;
    const expBtn = document.getElementById('btn-toggle-print-exp');
    const mdBtn = document.getElementById('btn-export-wrong-md');
    const colsSeg = document.getElementById('seg-print-cols');
    if (expBtn) expBtn.style.display = 'none';
    if (mdBtn) mdBtn.style.display = 'none';
    if (colsSeg) { colsSeg.style.display = ''; setSegActiveInPlace(colsSeg, String(cols), false); }
    const mTitle = document.querySelector('#print-preview-modal .modal-title');
    if (mTitle) mTitle.textContent = 'A4 一页纸救命速查单';
    openModal('print-preview-modal');
  }

  let roomRequest=0,roomKey='';
  async function runSmartStudyRoomRecommendation(opts) {
    const key=JSON.stringify([getActiveWeekNum(),rt.campus.roomSelections,rt.prefs.campusMode]);
    if(rt.todayStudyRecsStatus==='loading'&&key===roomKey)return;
    roomKey=key;
    const request=++roomRequest,week=getActiveWeekNum();
    const stale=()=>{
      if(request!==roomRequest)return true;
      if(!isHrbustMode()||week!==getActiveWeekNum()||!rt.campus.loggedIn){rt.todayStudyRecsStatus='idle';return true}
      return false;
    };
    const o = opts || {};
    if (!isHrbustMode() || !campus.isSupported()) return;
    if (!rt.campus.loggedIn) {
      rt.todayStudyRecsStatus = 'need_login';
      if (!o.silent && rt.space === 'schedule') renderScheduleView();
      return;
    }
    rt.todayStudyRecsStatus = 'loading';
    if (!o.silent && rt.space === 'schedule') renderScheduleView();
    try {
      if (!rt.campus.roomFormMeta) {
        const fRes = await campus.loadRoomQueryForm(rt.campus.menuUrls, getActiveWeekNum(), { reqId: 'rec_form_' + Date.now() });
        if(stale())return;
        if (!fRes || fRes.loginRequired) {
          rt.campus.loggedIn = false;
          rt.todayStudyRecsStatus = 'need_login';
          if (rt.space === 'today') renderTodayView();
          else if (rt.space === 'schedule') renderScheduleView();
          return;
        }
        rt.campus.roomFormMeta = fRes.formMeta;
        const sels = {};
        (fRes.formMeta.selects || []).forEach(s => { sels[s.name] = s.value; });
        rt.campus.roomSelections = sels;
      }
      const nextSnap = getTodayClassSnapshot();
      const recRes = await today.recommendStudyRoomsLive({
        formMeta: rt.campus.roomFormMeta,
        selections: rt.campus.roomSelections,
        nowDate: today.getNowDate(),
        nextClass: nextSnap,
        currentWeek: getActiveWeekNum(),
        reqIdPrefix: 'rec_' + Date.now() + '_'
      });
      if(stale())return;
      if (!recRes || recRes.loginRequired) {
        rt.campus.loggedIn = false;
        rt.todayStudyRecsStatus = 'need_login';
      } else if (recRes.ok) {
        rt.todayStudyRecs = recRes.recommendations || [];
        rt.todayStudyRecsMeta = { scannedBuildings: recRes.scannedBuildings || [], totalRequests: recRes.totalRequests || 0 };
        rt.todayStudyRecsStatus = 'ready';
        rt.todayStudyRecsLoadedOnce = true;
      } else {
        rt.todayStudyRecsStatus = 'error';
      }
    } catch (e) {
      if(stale())return;
      rt.todayStudyRecsStatus = 'error';
    }
    if (rt.space === 'today') renderTodayView();
    else if (rt.space === 'schedule' && rt.scheduleSubTab === 'rooms') renderScheduleView();
  }

  function renderPortalView() {
    renderTodayView();
  }

  function refreshPortalStatusOnly() {
    refreshNextClassReminderUi();
    if (rt.space === 'today') renderTodayView();
    else if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'campus') renderCampusView();
    renderRail();
  }

  function toggleStageFullscreen(forceVal) {
    const next = typeof forceVal === 'boolean' ? forceVal : !rt.portalStageFullscreen;
    rt.portalStageFullscreen = next;
    const stage = document.getElementById('hrbust-stage');
    if (stage) stage.classList.toggle('is-fullscreen', next);
    if (UQ.hrbustModel) UQ.hrbustModel.setFullscreen(next);
  }

  function renderGenericTabTimetable() {
    const wk = rt.campus.ttWeek || 1;
    const view = rt.campus.ttView || (window.innerWidth < 680 ? 'day' : 'grid');
    const todayIdx = (new Date().getDay() + 6) % 7;
    const entries = Array.isArray(rt.prefs.customTimetable) ? rt.prefs.customTimetable : [];
    const activeEntries = entries.filter(en => campus.isActiveInWeek(en.weeks || en.weekSpec || '1-16周', wk));

    const toolbar = `<div class="campus-toolbar">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="上一周" data-act="tt-week-step" data-val="-1">‹</button>
        <strong style="font-size:12.5px;min-width:68px;text-align:center;display:inline-flex;align-items:center;justify-content:center;gap:2px;">第 ${renderOdometer(wk, 2)} 周</strong>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 8px;" aria-label="下一周" data-act="tt-week-step" data-val="1">›</button>
        <button class="pill-btn" style="height:28px;font-size:12px;padding:0 9px;" data-act="tt-week-now">第1周</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <div class="tier-seg">
          <button class="${view === 'grid' ? 'on' : ''}" data-act="tt-set-view" data-val="grid">周网格</button>
          <button class="${view === 'day' ? 'on' : ''}" data-act="tt-set-view" data-val="day">按天</button>
          <button class="${view === 'list' ? 'on' : ''}" data-act="tt-set-view" data-val="list">清单</button>
        </div>
        <button class="btn-soft" style="height:30px;font-size:12px;" data-act="trigger-import-ics">${ic('upload', 'ic-sm')}导入 .ics</button>
        <button class="btn-primary" style="height:30px;font-size:12px;padding:0 11px;" data-act="toggle-add-course-form">${ic('plus', 'ic-sm')}${rt.campusAddCourseOpen ? '收起' : '添加课程'}</button>
      </div>
    </div>`;

    const addForm = rt.campusAddCourseOpen ? `<div class="generic-form-card">
      <div class="generic-form-grid">
        <div><label class="filter-dim-label" style="margin-top:0;">课程名称</label><input id="gen-tt-name" class="bs-input" type="text" placeholder="如：高等数学" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">教室地点（选填）</label><input id="gen-tt-loc" class="bs-input" type="text" placeholder="如：教三-201" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">星期</label><select aria-label="星期" id="gen-tt-day" class="bs-input">${campus.WEEKDAYS.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">节次</label><select aria-label="节次" id="gen-tt-period" class="bs-input">${campus.PERIOD_SLOTS.map((s, i) => `<option value="${i}">${s.label} (${s.start})</option>`).join('')}</select></div>
        <div><label class="filter-dim-label" style="margin-top:0;">任课教师（选填）</label><input id="gen-tt-teacher" class="bs-input" type="text" placeholder="如：李老师" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">周次范围</label><input id="gen-tt-weeks" class="bs-input" type="text" value="1-16周" placeholder="如：1-16周 / 1-15单周" /></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button class="btn-soft" style="height:32px;font-size:12px;" data-act="toggle-add-course-form">取消</button>
        <button class="btn-primary" style="height:32px;font-size:12px;padding:0 14px;" data-act="save-custom-course">保存课程</button>
      </div>
    </div>` : '';

    if (entries.length === 0) {
      return toolbar + addForm + `<div class="campus-notice"><b>暂未添加个人课表</b>支持直接导入 WakeUp 课程表 / 苹果日历导出的标准 <code>.ics</code> 文件，或点击右上角「添加课程」手动录入，全部数据仅保存在本地。</div>`;
    }

    let bodyHtml = '';
    if (view === 'list') {
      bodyHtml = entries.map((en, idx) => `<div class="campus-exam-row">
        <div style="min-width:0;">
          <div style="font-weight:650;font-size:13.5px;color:var(--ink);">${esc(en.courseName || en.title)}</div>
          <div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([campus.WEEKDAYS[en.weekday] || '', (campus.PERIOD_SLOTS[en.periodIdx] || {}).label || '', en.location, en.teacher, en.weeks || '1-16周'].filter(Boolean).join(' · '))}</div>
        </div>
        <button class="btn-soft" style="height:26px;font-size:11.5px;color:var(--red);border-color:var(--red-line);" data-act="delete-custom-course" data-idx="${idx}">删除</button>
      </div>`).join('');
    } else if (view === 'day') {
      const dIdx = rt.campus.ttDayIdx !== undefined ? rt.campus.ttDayIdx : todayIdx;
      const dayTabs = `<div class="tt-day-tabs">${campus.WEEKDAYS.map((lbl, i) => `<button class="chip ${i === dIdx ? 'on' : ''}" data-act="tt-set-day" data-val="${i}">${lbl.replace('周', '')}</button>`).join('')}</div>`;
      const dayItems = activeEntries.filter(en => (en.weekday !== undefined ? en.weekday : en.dayIdx) === dIdx).sort((a, b) => a.periodIdx - b.periodIdx);
      bodyHtml = dayTabs + (dayItems.length > 0
        ? dayItems.map(en => {
            const p = campus.PERIOD_SLOTS[en.periodIdx] || { label: '', start: '' };
            const oi = entries.indexOf(en);
            return `<div class="tt-day-card"><div class="tt-day-time">${esc(p.label)}<div style="color:var(--ink3);font-weight:500;">${esc(p.start)}</div></div><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13.5px;color:var(--ink);">${esc(en.courseName || en.title)}</div><div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc([en.location, en.teacher, en.weeks || '1-16周'].filter(Boolean).join(' · '))}</div></div><button class="btn-soft" style="height:26px;font-size:11.5px;color:var(--red);border-color:var(--red-line);flex-shrink:0;" data-act="delete-custom-course" data-idx="${oi}">删</button></div>`;
          }).join('')
        : `<div class="campus-notice">第 ${wk} 周 ${campus.WEEKDAYS[dIdx]} 暂无排课</div>`);
    } else {
      const headRow = `<tr><th class="tt-period-col">节次</th>${campus.WEEKDAYS.map((lbl, i) => `<th class="${i === todayIdx ? 'is-today' : ''}">${lbl}</th>`).join('')}</tr>`;
      const bodyRows = campus.PERIOD_SLOTS.map(slot => {
        const tds = campus.WEEKDAYS.map((_, d) => {
          const cellItems = activeEntries.filter(en => (en.weekday !== undefined ? en.weekday : en.dayIdx) === d && en.periodIdx === slot.idx);
          const cards = cellItems.map(en => {
            const ei = entries.indexOf(en);
            const nm = en.courseName || en.title;
            return `<button class="tt-cell-card tt-tone-${courseToneIdx(nm)}" data-act="tt-pick-custom-entry" data-val="${ei}"><b>${esc(nm)}</b><div>${esc(en.location || '')}</div><div style="opacity:.82;">${esc(en.teacher || '')}</div></button>`;
          }).join('');
          return `<td>${cards}</td>`;
        }).join('');
        return `<tr><td class="tt-period-col"><strong>${esc(slot.label)}</strong><small>${esc(slot.start)}</small></td>${tds}</tr>`;
      }).join('');
      bodyHtml = `<div class="tt-scroll"><table class="tt-grid"><thead>${headRow}</thead><tbody>${bodyRows}</tbody></table></div>`;
    }

    const sel = rt.campus.ttSelectedEntry;
    const selIdx = sel && sel._custom ? sel._idx : -1;
    const detailHtml = (sel && sel._custom) ? `<div class="tt-detail-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;"><strong style="color:var(--ink);font-size:13.5px;">${esc(sel.title)}</strong><div style="display:flex;gap:6px;"><button class="btn-soft" style="height:24px;font-size:11px;color:var(--red);border-color:var(--red-line);" data-act="delete-custom-course" data-idx="${selIdx}">删除</button><button class="modal-close" style="width:24px;height:24px;" data-act="tt-close-detail">✕</button></div></div>
      <div>地点：${esc(sel.location || '待定')} · 教师：${esc(sel.teacher || '未知')} · 周次：${esc(sel.weekSpec || '1-16周')}</div>
    </div>` : '';

    return toolbar + addForm + bodyHtml + detailHtml + `<div style="font-size:11.5px;color:var(--ink3);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span>离线课表共 ${entries.length} 条 · 第 ${wk} 周活跃 ${activeEntries.length} 节</span><button style="color:var(--red);font-size:11.5px;" data-act="clear-custom-timetable">清空课表</button></div>`;
  }

  function renderGenericTabExams() {
    const visibleCourses = getVisibleCourses();
    const courseRows = visibleCourses.map(c => {
      const info = getCourseExamInfo(c.courseId);
      const disp = formatExamDisplay(info);
      return {
        isCourse: true,
        courseId: c.courseId,
        title: c.title,
        info,
        disp
      };
    }).filter(x => x.disp);

    const customRows = (rt.prefs.customExams || []).map((ex, idx) => ({
      isCourse: false,
      customIdx: idx,
      title: ex.title,
      info: ex,
      disp: formatExamDisplay(ex)
    })).filter(x => x.disp);

    const allRows = courseRows.concat(customRows).sort((a, b) => a.disp.sortMinutes - b.disp.sortMinutes);
    const activeRows = allRows.filter(x => !x.disp.isFinished);
    const pastRows = allRows.filter(x => x.disp.isFinished).sort((a, b) => b.disp.sortMinutes - a.disp.sortMinutes);

    const toolbar = `<div class="campus-toolbar">
      <span>汇总题库排考与自定义考试日程（全程离线保存）</span>
      <button class="btn-primary" style="height:30px;font-size:12px;padding:0 11px;" data-act="toggle-add-exam-form">${ic('plus', 'ic-sm')}${rt.campusAddExamOpen ? '收起' : '添加考试'}</button>
    </div>`;

    const addForm = rt.campusAddExamOpen ? `<div class="generic-form-card">
      <div class="generic-form-grid">
        <div><label class="filter-dim-label" style="margin-top:0;">考试科目</label><input id="gen-ex-title" class="bs-input" type="text" placeholder="如：概率论与数理统计" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">考场地点（选填）</label><input id="gen-ex-loc" class="bs-input" type="text" placeholder="如：一教-302" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">考试日期</label><input id="gen-ex-date" class="bs-input" type="date" /></div>
        <div><label class="filter-dim-label" style="margin-top:0;">开考时间（选填）</label><input id="gen-ex-time" class="bs-input" type="time" /></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button class="btn-soft" style="height:32px;font-size:12px;" data-act="toggle-add-exam-form">取消</button>
        <button class="btn-primary" style="height:32px;font-size:12px;padding:0 14px;" data-act="save-custom-exam">保存考试</button>
      </div>
    </div>` : '';

    const mkGenRow = x => {
      const daily = (x.isCourse && rt.course && rt.course.courseMeta.courseId === x.courseId)
        ? computeDailyStudyTarget(x.courseId, rt.course, rt.progress)
        : null;
      const dailyStr = (daily && daily.remaining > 0) ? ` · ${daily.label}` : '';
      return `<div class="campus-exam-row ${x.disp.daysLeft < 0 ? 'is-past' : ''}">
      <div style="min-width:0;">
        <div style="font-weight:650;color:var(--ink);font-size:13.5px;">${esc(x.title)}${x.isCourse ? ' <span class="badge b-diel" style="font-size:10.5px;">题库</span>' : ''}</div>
        <div style="font-size:12px;color:var(--ink2);margin-top:2px;">${esc(x.disp.rangeLabel)}${x.disp.locStr ? ' · ' + esc(x.disp.locStr) : ''}${esc(dailyStr)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
        <span class="badge ${x.disp.daysLeft < 0 ? 'b-kind' : (x.disp.isSoon ? 'b-hot' : 'b-topic')}">${esc(x.disp.countdownText)}</span>
        ${x.isCourse
          ? `<button class="btn-soft" style="height:26px;font-size:11.5px;" data-act="switch-course-go-study" data-val="${esc(x.courseId)}">刷题</button>`
          : `<button class="btn-soft" style="height:26px;font-size:11.5px;color:var(--red);border-color:var(--red-line);" data-act="delete-custom-exam" data-idx="${x.customIdx}">删</button>`}
      </div>
    </div>`;
    };
    const pastGenFold = pastRows.length > 0 ? `<details class="conquered-fold" style="margin-top:8px;">
      <summary><span>已考完 ${pastRows.length} 门</span>${ic('chevDown', 'ic-sm')}</summary>
      <div style="padding:0 10px 8px;display:flex;flex-direction:column;gap:6px;">${pastRows.map(mkGenRow).join('')}</div>
    </details>` : '';
    const listHtml = allRows.length > 0 ? (activeRows.map(mkGenRow).join('') + pastGenFold) : `<div class="campus-notice"><b>暂未添加考试日程</b>点击「添加考试」录入任意科目的考试时间与地点，即可获得倒计时提醒。</div>`;

    return toolbar + addForm + listHtml;
  }

  function renderCampusView() {
    const host = document.getElementById('campus-view');
    if (!host) return;
    const hrbust = isHrbustMode();
    const supported = campus.isSupported();

    if (!hrbust) {
      host.innerHTML = `<div class="campus-scroll">
        <div class="campus-inner v2-enter">
          <div class="campus-status-bar">
            <div class="campus-status-pill"><span class="live-dot" style="background:var(--indigo);"></span><span>${esc((rt.prefs.schoolName || '').trim() || '通用高校模式')} · 本地离线运行</span></div>
            <button class="btn-soft" style="height:28px;font-size:12px;" data-open="settings-modal">切换模式</button>
          </div>
          ${renderGenericTabExams()}
        </div>
      </div>`;
      return;
    }

    const dotCls = rt.campusTask ? 'is-busy' : (rt.campus.loggedIn ? 'is-online' : '');
    const statusTxt = !supported
      ? '离线网页模式（需 Windows / Android 客户端直连）'
      : (rt.campus.loggedIn ? `已连接 · ${rt.campus.termLabel || ''} ${rt.campus.currentWeek ? '第' + rt.campus.currentWeek + '周' : ''}`.trim() : '未登录教务在线');

    const tabs = [
      ['exams', '考试安排', 'clock'],
      ['eva', '教学评价', 'shield']
    ];
    let activeTab = rt.campus.activeTab;
    if (activeTab !== 'exams' && activeTab !== 'eva') {
      activeTab = 'exams';
      rt.campus.activeTab = 'exams';
    }

    let panelHtml = '';
    if (!supported) {
      panelHtml = `<div class="campus-notice"><b>当前为离线静态网页模式</b>受浏览器跨域安全策略（CORS）限制，静态网页无法直接连接 <code>jwzx.hrbust.edu.cn</code>。请在 <strong>Windows 独立版 (.exe)</strong> 或 <strong>Android 客户端 (.apk)</strong> 中使用实时教务直连功能。<br><br>你仍可回到刷题与日程板块管理考试倒计时，或在设置中切换为「通用高校模式」。</div>`;
    } else if (activeTab === 'eva') {
      panelHtml = renderCampusTabEva();
    } else {
      panelHtml = renderCampusTabExams();
    }

    host.innerHTML = `
      <div class="campus-scroll">
        <div class="campus-inner v2-enter">
          <h1 class="v3-greeting" style="margin-bottom:12px;">校园教务</h1>
          <div class="v3-subtabs" role="tablist">
            ${tabs.map(([tid, lbl]) => `<button class="v3-subtab ${activeTab === tid ? 'is-active' : ''}" data-act="campus-set-tab" data-val="${tid}">${lbl}</button>`).join('')}
          </div>
          <div class="campus-status-bar">
            <div class="campus-status-pill"><span class="campus-dot ${dotCls}"></span><span>${esc(statusTxt)}</span></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${supported ? `<button class="btn-soft" style="height:28px;font-size:12px;" data-act="campus-open-login">${rt.campus.loggedIn ? '切换/重登' : '登录教务'}</button>` : ''}
              ${supported && rt.campus.loggedIn ? `<button class="btn-soft" style="height:28px;font-size:12px;color:var(--red);border-color:var(--red-line);" data-act="campus-logout">退出登录</button>` : ''}
            </div>
          </div>
          ${panelHtml}
        </div>
      </div>`;
    requestAnimationFrame(() => syncAllSegThumbs(host, false));
  }

  function renderCampusModal() {
    if (rt.space === 'schedule') renderScheduleView();
    else renderCampusView();
  }

  function enterSpace(targetSpace, opts) {
    const o = opts || {};
    let sp = targetSpace;
    if (sp === 'portal') sp = 'today';
    if (sp === 'campus' && (o.tab === 'timetable' || o.tab === 'rooms')) {
      sp = 'schedule';
      rt.scheduleSubTab = o.tab;
    }
    if (sp !== 'today' && sp !== 'schedule' && sp !== 'study' && sp !== 'grades' && sp !== 'campus') {
      sp = 'today';
    }
    clearAutoNext();
    clearInterval(portalTypingTimer);
    portalTypingTimer = null;
    if (!rt.focusOpen && UQ.hrbustModel) UQ.hrbustModel.stop();
    rt.portalStageFullscreen = false;
    rt.navDrawerOpen = false;

    const prevSpace = rt.space;
    endRailDrag();
    const place=planSpace(sp,o);
    if(place && sp==='schedule' && !o.tab)rt.scheduleSubTab=place.tab;
    if(place && sp==='campus' && !o.tab)rt.campus.activeTab=place.tab;
    if(prevSpace==='schedule'&&sp!=='schedule')resetLiveRooms();
    rt.space = sp;
    // Desktop: auto-collapse left rail in study space to preserve dual-pane width; expand on other 4 spaces
    if (sp === 'study') {
      rt.railCollapsed = true;
    } else if (prevSpace === 'study') {
      rt.railCollapsed = false;
    }
    document.body.setAttribute('data-space', sp);
    syncRailBodyClasses();
    syncDocumentTitle();
    renderRail();
    renderWsTopbar();

    if (sp === 'today') {
      renderTodayView();
      if (isHrbustMode() && campus.isSupported() && rt.campus.loggedIn && !rt.todayStudyRecsLoadedOnce && rt.todayStudyRecsStatus === 'idle') {
        setTimeout(() => { runSmartStudyRoomRecommendation({ silent: true }); }, 200);
      }
    } else if (sp === 'schedule') {
      if (o.tab === 'timetable' || o.tab === 'todos' || o.tab === 'rooms') rt.scheduleSubTab = o.tab;
      renderScheduleView();
      if (isHrbustMode() && campus.isSupported()) {
        if (!rt.campus.loggedIn && !rt.campusTask) ensureCampusSessionQuiet();
        if (rt.scheduleSubTab === 'rooms' && !rt.campus.roomFormMeta && rt.campus.loggedIn) initRoomQueryForm();
        if (rt.scheduleSubTab === 'timetable' && !rt.campus.timetable && rt.campus.loggedIn) syncCampusTimetable();
      }
    } else if (sp === 'grades') {
      renderGradesView();
    } else if (sp === 'campus') {
      if (o.tab === 'exams' || o.tab === 'eva') rt.campus.activeTab = o.tab;
      renderCampusView();
      if (isHrbustMode() && campus.isSupported()) {
        if (!rt.campus.loggedIn && !rt.campusTask) ensureCampusSessionQuiet();
        if (rt.campus.activeTab === 'eva' && rt.campus.evaPlan.length === 0 && rt.campus.loggedIn) syncCampusEvaList();
      }
    } else if (sp === 'study') {
      renderAll();
    }
    refreshNextClassReminderUi();
    const targetEl = sp === 'today' ? document.getElementById('today-view')
      : (sp === 'schedule' ? document.getElementById('schedule-view')
      : (sp === 'grades' ? document.getElementById('grades-view')
      : (sp === 'campus' ? document.getElementById('campus-view') : document.getElementById('layout'))));
    syncRailAccess();
    if(targetEl && prevSpace!==sp)placeWorkspace(targetEl,place,!!place||o.returning||sp==='today');
  }

  async function setCampusMode(mode, notify) {
    resetLiveRooms();++roomRequest;rt.todayStudyRecsStatus='idle';rt.todayStudyRecs=[];rt.todayStudyRecsLoadedOnce=false;
    const next = mode === 'generic' ? 'generic' : 'hrbust';
    rt.prefs.campusMode = next;
    await store.saveGlobalPrefs(rt.prefs);
    syncDocumentTitle();
    renderRail();
    renderWsTopbar();
    if (rt.space === 'today') renderTodayView();
    else if (rt.space === 'schedule') renderScheduleView();
    else if (rt.space === 'grades') renderGradesView();
    else if (rt.space === 'campus') renderCampusView();
    else renderAll();
    if (document.getElementById('settings-modal').classList.contains('open')) syncSettingsControlsInPlace(true);
    if (notify !== false) {
      showToast(next === 'generic'
        ? '已切换并固定为「通用高校模式」（离线日程 + 天球星仪）'
        : '已切换并固定为「哈理工专属模式」（教务直连 + 新主楼）');
    }
  }

  async function setStartupSpace() {
    // Removed in v3.0: cold boot always opens the clean Today overview.
    return;
  }

  // ===== Focus 3D Main Building & Astrolabe Screensaver =====
  function updateFocusTimerDom() {
    const el = document.getElementById('focus-timer');
    if (el) el.textContent = `${String(Math.floor(rt.focusSec / 60)).padStart(2, '0')}:${String(rt.focusSec % 60).padStart(2, '0')}`;
  }

  function applyFocusVisualMode(mode) {
    const next = mode === 'orbit' ? 'orbit' : 'model';
    rt.focusVisualMode = next;
    const hrbust = isHrbustMode();
    const stageEl = document.getElementById('hrbust-stage');
    const orbitEl = document.getElementById('focus-orbit-wrap');
    const seg = document.getElementById('seg-focus-visual');
    if (seg) setSegActiveInPlace(seg, next, true);
    if (stageEl) stageEl.hidden = (next !== 'model');
    if (orbitEl) orbitEl.hidden = (next !== 'orbit');
    const titleEl = document.getElementById('focus-stage-title');
    if (titleEl) titleEl.textContent = hrbust ? '专注 · 哈尔滨理工大学 新主楼' : '专注 · Serenty 天球星仪';
    const hudName = document.getElementById('focus-hud-name');
    if (hudName) hudName.textContent = hrbust ? '哈尔滨理工大学 · 新主楼' : 'Serenty · 精密天球星仪';
    const modelBtn = document.getElementById('focus-vis-model-btn');
    if (modelBtn) modelBtn.textContent = hrbust ? '3D 新主楼' : '3D 星仪';
    const subEl = document.getElementById('focus-orbit-sub');
    if (subEl) subEl.textContent = hrbust ? '专注星仪 · 电工公式轨道屏保' : '专注星仪 · 学术符号轨道屏保';

    const camBtns = document.querySelectorAll('#hrbust-stage [data-act="portal-cam"]');
    const labels = hrbust ? ['斜仰视', '正立面', '鸟瞰'] : ['斜仰视', '赤道正视', '极轴俯视'];
    camBtns.forEach((b, i) => { if (labels[i]) b.textContent = labels[i]; });

    if (next === 'model' && rt.focusOpen) {
      const cvEl = document.getElementById('hrbust-canvas');
      if (cvEl && UQ.hrbustModel) {
        UQ.hrbustModel.mount(cvEl, {
          mode: hrbust ? 'hrbust' : 'astrolabe',
          introScatter: false,
          isMobile: (window.innerWidth || 1024) < 768,
          wireframe: rt.prefs.modelWireframe !== false,
          fullscreen: false,
          preset: rt.portalCamPreset || 'hero',
          onToggleFullscreen: () => {}
        });
      }
    } else if (UQ.hrbustModel) {
      UQ.hrbustModel.stop();
    }
  }

  function openFocusMode(optMode) {
    const ov = document.getElementById('focus-overlay');
    if (!ov) return;
    if (optMode === 'orbit' || optMode === 'model') rt.focusVisualMode = optMode;
    const slot = document.getElementById('focus-astrolabe-slot');
    if (slot && !slot.firstChild) slot.innerHTML = astrolabeSvg(110, 'spin-slow');
    const scene = document.getElementById('orbit-scene');
    const syms = isHrbustMode()
      ? ['εᵣ', 'tanδ', 'E_b', '∇·D = ρ', 'U_N', 'Z = R+jX', 'I = U/Z']
      : ['∑', '∫', '∞', 'Δ', 'π', 'α', 'λ'];
    if (scene) {
      if (focusSymEls.length !== syms.length) {
        focusSymEls.forEach(s => s.remove());
        focusSymEls = syms.map(txt => {
          const s = document.createElement('span');
          s.className = 'orbit-sym';
          s.textContent = txt;
          scene.appendChild(s);
          return s;
        });
      } else {
        focusSymEls.forEach((s, i) => { s.textContent = syms[i]; });
      }
    }
    updateFocusTimerDom();
    rt.focusOpen = true;
    ov.classList.add('open');
    applyFocusVisualMode(rt.focusVisualMode || 'model');
    requestAnimationFrame(() => syncAllSegThumbs(ov, false));

    const cv = document.getElementById('focus-dust-canvas');
    const ctx = cv ? cv.getContext('2d') : null;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = (t) => {
      if (!rt.focusOpen) return;
      if (rt.focusVisualMode === 'orbit') {
        focusSymEls.forEach((s, i) => {
          const ang = (i / focusSymEls.length) * Math.PI * 2 + (reduced ? 0 : t * 0.00028);
          s.style.transform = `translate(${(Math.cos(ang) * (i % 2 ? 106 : 124)).toFixed(1)}px, ${(Math.sin(ang) * (i % 2 ? 70 : 50)).toFixed(1)}px)`;
        });
      }
      if (cv && ctx) {
        const w = cv.clientWidth || window.innerWidth, h = cv.clientHeight || window.innerHeight;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        ctx.clearRect(0, 0, w, h);
      }
      if (!reduced) focusDustRaf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(focusDustRaf);
    step(0);
  }

  function closeFocusMode() {
    const ov = document.getElementById('focus-overlay');
    if (!ov) return;
    rt.focusOpen = false;
    ov.classList.remove('open');
    cancelAnimationFrame(focusDustRaf);
    if (UQ.hrbustModel) UQ.hrbustModel.stop();
    if (focusInterval) { clearInterval(focusInterval); focusInterval = null; rt.focusRunning = false; }
    const tb = document.getElementById('focus-toggle-btn');
    if (tb) tb.textContent = '开始专注';
  }

  function closeModal(id) {
    endListDrag();
    if (id === 'settings-modal') endSettings();
    if (id === 'delete-course-modal') { clearDeleteCountdown(); rt.pendingDeleteCourse = null; }
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
    syncBodyLock();
  }
  function closeAllModals() {
    endListDrag();
    endSettings();
    clearDeleteCountdown();
    rt.pendingDeleteCourse = null;
    if (rt.campusTask && !rt.campusTask.minimized) {
      rt.campusTask.minimized = true;
      updateCampusProgressUi();
    }
    document.querySelectorAll('.modal-mask.open').forEach(el => el.classList.remove('open'));
    if (aboutBrandTear) { aboutBrandTear.destroy(); aboutBrandTear = null; }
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
    const inConsolidation = !!(rt.consolidationRoundIds && rt.consolidationRoundIds.includes(q.id));
    // Save undo snapshot for accidental clicks during normal practice
    if (!inRetest && !inConsolidation && !rt.mock) {
      const todayStr = todayKey();
      const prevDayCnt = Number((rt.prefs.dailyTotals && rt.prefs.dailyTotals[todayStr]) || 0);
      rt.lastUndo = {
        courseId: rt.course && rt.course.courseMeta.courseId,
        tab: rt.tab,
        qid: q.id,
        prevRec: prevRec ? JSON.parse(JSON.stringify(prevRec)) : null,
        prevStreak: rt.sessionStreak || 0,
        prevDayKey: todayStr,
        prevDayCnt
      };
    } else {
      rt.lastUndo = null;
    }

    const rInfo = getTabRoundInfo(rt.tab);
    const { record, feedback } = engine.evaluateAnswer(rt.idx, q, prevRec, isOk, choice, {
      cooldownSec: rt.prefs.cooldownSec,
      streakEnabled: false,
      streakTarget: rt.prefs.streakTarget,
      inRetestRound: inRetest,
      inConsolidation,
      round: rInfo.round,
      daysToExam: getDaysToExam()
    });
    rt.progress.records[q.id] = record;
    rt.feedbackById[q.id] = feedback;
    rt.justPickedId = q.id;
    if (feedback.conquered) {
      rt.extinguishingId = q.id;
      setTimeout(() => { if (rt.extinguishingId === q.id) rt.extinguishingId = ''; }, 520);
    }
    recordDailyActivity();
    if (isOk) rt.sessionStreak = (rt.sessionStreak || 0) + 1;
    else rt.sessionStreak = 0;
    triggerHaptic(isOk ? 'ok' : 'bad');
    playFeedbackSound(isOk);
    if (inRetest) rt.retestDoneIds.add(q.id);
    if (inConsolidation) rt.consolidationDoneIds.add(q.id);
    if (rt.onlyUnseen || feedback.conquered || feedback.consolidationAdvanced || feedback.consolidationGraduated) rt.pinnedKeepIds.add(q.id);

    saveResume(q.id);
    saveProg(true);
    patchCardInPlace(q.id);

    // Subtle celebration particles after in-place card patch (never blocks explanation!)
    if (UQ.particles && rt.prefs.particlesEnabled !== false) {
      const cardEl = document.querySelector(`#main-col .q-card[data-id="${CSS.escape ? CSS.escape(q.id) : q.id}"]`);
      if ((feedback.conquered || feedback.movedOut) && cardEl) {
        UQ.particles.burstWrongClear(cardEl);
      } else if (isOk && cardEl) {
        const okBtn = cardEl.querySelector('.opt-btn.correct, .j-btn.correct');
        if (okBtn) UQ.particles.burstOption(okBtn, { isOk: true });
      }
    }

    if (feedback.conquered || feedback.movedOut) {
      showToast(`重测答对！火苗已熄灭，${feedback.nextConsolidationDays || 1} 天后轻巩固`);
    } else if (feedback.consolidationGraduated) {
      showToast('已通过 1→3→7→15 天巩固，本题毕业！');
    } else if (feedback.consolidationAdvanced) {
      showToast(`巩固答对！下次安排在 ${feedback.nextConsolidationDays} 天后`);
    }

    // Check dual easter egg (>90% 做题王 / <60% 做题蛆) for this question's category tab
    const eggTabId = rt.idx.kindToTab.get(q.kind) || rt.tab;
    const triggeredEgg = checkTabEasterEgg(eggTabId, null);

    if (!triggeredEgg && isOk && rt.prefs.viewMode === 'focus' && rt.prefs.autoNext) {
      clearAutoNext();
      rt.autoNextTimer = setTimeout(() => {
        const idx = rt.focusIdx[rt.tab] || 0;
        if (idx < rt.lastRenderedIds.length - 1) stepFocus(1);
      }, 780);
    }
  }

  let cardDissolving = false;
  function undoLastAnswer() {
    const u = rt.lastUndo;
    if (!u || !rt.course || !rt.progress || rt.course.courseMeta.courseId !== u.courseId) return;
    clearAutoNext();
    clearEasterEggTimer();
    if (u.prevRec) rt.progress.records[u.qid] = u.prevRec;
    else delete rt.progress.records[u.qid];
    delete rt.feedbackById[u.qid];
    rt.sessionStreak = u.prevStreak || 0;
    if (rt.prefs.dailyTotals && u.prevDayKey) {
      rt.prefs.dailyTotals[u.prevDayKey] = Math.max(0, u.prevDayCnt);
      store.saveGlobalPrefs(rt.prefs);
    }
    rt.lastUndo = null;
    saveProg(false);
    patchCardInPlace(u.qid, { rebuildWb: true });
    showToast('已撤回刚刚的误触作答');
  }

  function stepFocus(delta) {
    clearAutoNext();
    if (rt.activeDissolve && typeof rt.activeDissolve.cancel === 'function') {
      rt.activeDissolve.cancel();
      rt.activeDissolve = null;
      cardDissolving = false;
    }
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
      renderStudyCardsOnly(freshIds);
      renderWorkbench(freshIds);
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
        const tok = UQ.particles.dissolveCard(cardEl, {
          onPeak: () => { if (rt.activeDissolve === tok) commit(); },
          onDone: () => { if (rt.activeDissolve === tok) rt.activeDissolve = null; cardDissolving = false; }
        });
        rt.activeDissolve = tok || null;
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
    const session = engine.buildMockPaper(rt.idx, presetId, rt.progress);
    if (!session.items || session.items.length === 0) {
      showToast('当前没有可用于组卷的题目');
      return;
    }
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
        const ev = engine.evaluateAnswer(rt.idx, q, prevRec, false, ansRec ? ansRec.choice : null, { now, daysToExam: getDaysToExam() });
        rt.progress.records[q.id] = ev.record;
      }
      recordDailyActivity();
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
    (rt.idx.tabs || []).some(t => checkTabEasterEgg(t.id, null));
  }

  // ===== Course Pack & Progress Import Helpers =====
  async function importCoursePackObject(pack, opts) {
    const report = validator.validateCoursePack(pack);
    if (!report.ok) {
      rt.pendingConflictPack = null;
      rt.importReport = { ok: false, message: `发现 ${report.errors.length} 个错误，已拒绝导入`, errors: report.errors, warnings: report.warnings };
      if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
      return rt.importReport;
    }
    const o = opts || {};
    const cid = pack.courseMeta.courseId;
    const existingList = await store.listCourses();
    const exists = existingList.some(c => c.courseId === cid);
    if (exists && !o.forceOverwrite && !o.asNewCopy) {
      rt.pendingConflictPack = pack;
      rt.importReport = null;
      if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
      return { ok: false, conflict: true, courseId: cid, message: '检测到同 ID 课程，请在书架中选择更新或另存为新课程' };
    }
    let finalPack = pack;
    if (o.asNewCopy) {
      finalPack = JSON.parse(JSON.stringify(pack));
      const suffix = '-' + Math.random().toString(36).slice(2, 6);
      finalPack.courseMeta.courseId = (cid.slice(0, 42) + suffix).replace(/[^a-z0-9_-]/g, '-');
      finalPack.courseMeta.title = finalPack.courseMeta.title + '（副本）';
    }
    rt.pendingConflictPack = null;
    await store.saveCourse(finalPack, false);
    rt.courseSearchCache.set(finalPack.courseMeta.courseId, {
      title: finalPack.courseMeta.title || finalPack.courseMeta.courseId,
      idx: engine.indexCourse(finalPack)
    });
    rt.coursesList = await store.listCourses();
    rt.importReport = {
      ok: true,
      message: `已成功导入《${finalPack.courseMeta.title}》（${report.stats.total} 题）`,
      errors: [],
      warnings: report.warnings
    };
    showToast(`已导入《${finalPack.courseMeta.title}》`);
    await activateCourse(finalPack.courseMeta.courseId, false);
    if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
    return rt.importReport;
  }

  async function importCourseJsonText(text, opts) {
    try {
      const cleaned = stripJsonFences(text);
      const obj = JSON.parse(cleaned);
      return await importCoursePackObject(obj, opts);
    } catch (e) {
      rt.pendingConflictPack = null;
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

  let pendingConfirmAction = null;
  function openConfirmModal(opts) {
    const o = opts || {};
    const titleEl = document.getElementById('confirm-modal-title');
    const bodyEl = document.getElementById('confirm-modal-body');
    const mask = document.getElementById('confirm-modal');
    if (!mask || !bodyEl) return;
    if (titleEl) titleEl.textContent = o.title || '确认操作';
    pendingConfirmAction = typeof o.onConfirm === 'function' ? o.onConfirm : null;
    const isHold = !!o.hold;
    const okLabel = o.okLabel || '确认';
    bodyEl.innerHTML = `<div style="font-size:13.5px;color:var(--ink2);line-height:1.6;margin-bottom:14px;">${o.messageHtml || esc(o.message || '')}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn-soft" style="height:36px;padding:0 14px;" data-close="confirm-modal">${esc(o.cancelLabel || '取消')}</button>
        ${isHold
          ? `<button class="hold-confirm-btn" id="btn-hold-confirm" type="button" aria-label="按住 0.8 秒确认"><span class="hc-fill"></span><span class="hc-label">${esc(okLabel)}（按住 0.8s）</span></button>`
          : `<button class="btn-primary" style="height:36px;padding:0 16px;" data-act="exec-confirm-modal">${esc(okLabel)}</button>`}
      </div>`;
    mask.classList.add('open');
    syncBodyLock();
    if (isHold) {
      const hBtn = document.getElementById('btn-hold-confirm');
      if (hBtn) {
        let timer = null;
        const cancelHold = () => {
          if (timer) { clearTimeout(timer); timer = null; }
          hBtn.classList.remove('is-holding');
        };
        const startHold = (ev) => {
          if (ev.button !== undefined && ev.button !== 0) return;
          cancelHold();
          hBtn.classList.add('is-holding');
          timer = setTimeout(() => {
            timer = null;
            hBtn.classList.remove('is-holding');
            const fn = pendingConfirmAction;
            pendingConfirmAction = null;
            closeModal('confirm-modal');
            if (fn) fn();
          }, 800);
        };
        hBtn.addEventListener('pointerdown', startHold);
        hBtn.addEventListener('pointerup', cancelHold);
        hBtn.addEventListener('pointerleave', cancelHold);
        hBtn.addEventListener('pointercancel', cancelHold);
        hBtn.addEventListener('keydown', (ev) => {
          if ((ev.key === 'Enter' || ev.key === ' ') && !timer) { ev.preventDefault(); startHold(ev); }
        });
        hBtn.addEventListener('keyup', cancelHold);
      }
    }
  }

  let lastPrintExportHtml = '';
  function syncPrintExpToggleBtn() {
    const btn = document.getElementById('btn-toggle-print-exp');
    if (!btn) return;
    const on = rt.prefs.printWithExp !== false;
    btn.className = 'chip' + (on ? ' on-teal' : '');
    btn.textContent = (on ? '✓ ' : '') + '附带解析';
  }

  function buildWrongbookItemsData() {
    if (!rt.course || !rt.idx) return [];
    const wIds = engine.getWrongBookIds(rt.idx, rt.progress, 'all', true);
    return wIds.map((id, i) => {
      const q = rt.idx.qMap.get(id);
      if (!q) return null;
      const r = (rt.progress && rt.progress.records && rt.progress.records[id]) || {};
      const origKeys = (q.options || []).map(o => o.key);
      const ansText = (q.kind === 'single' || q.kind === 'multi')
        ? q.answer.join('')
        : (q.kind === 'judge' ? (q.answer ? '√' : '×')
        : (q.kind === 'cloze' ? (q.blanks || []).map((b, k) => `(${k + 1}) ${(b.accept || [])[0] || ''}`).join('；')
        : (q.kind === 'calc' ? (q.steps || []).map(s => `${s.title}: ${strip(s.content)}`).join(' | ')
        : strip(q.answerHtml))));
      const expPlain = q.expBrief ? strip(engine.resolveOptPlaceholders(q.expBrief, q, origKeys)) : '';
      return {
        index: i + 1,
        id,
        num: q.num || q.id,
        kind: q.kind,
        wrongCount: Number(r.wrongCount) || 1,
        stemPlain: strip(q.stem),
        options: (q.options || []).map(o => ({ key: o.key, plain: strip(o.html) })),
        ansText,
        expPlain,
        note: r.note || ''
      };
    }).filter(Boolean);
  }

  function buildWrongbookMarkdown() {
    if (!rt.course || !rt.idx) return '';
    const items = buildWrongbookItemsData();
    if (items.length === 0) return '';
    const withExp = rt.prefs.printWithExp !== false;
    const lines = [
      `# 《${rt.course.courseMeta.title}》错题精编（共 ${items.length} 题）`,
      '',
      `> 导出时间：${new Date().toLocaleString('zh-CN')} · 按顽固度（累计答错次数）优先排序`,
      ''
    ];
    items.forEach(it => {
      lines.push(`### ${it.index}. [${it.num}] ${it.stemPlain}${it.wrongCount >= 2 ? ` *(错 ${it.wrongCount} 次)*` : ''}`);
      if (it.options.length > 0) {
        lines.push('');
        it.options.forEach(o => lines.push(`- **${o.key}.** ${o.plain}`));
      }
      lines.push('');
      lines.push(`- **参考答案**：${it.ansText}`);
      if (withExp && it.expPlain) lines.push(`- **核心解析**：${it.expPlain}`);
      if (it.note) lines.push(`- **个人便签**：${it.note}`);
      lines.push('');
    });
    return lines.join('\n');
  }

  function buildPrintWrongbook() {
    if (!rt.course || !rt.idx) return;
    rt.printMode = 'wrongbook';
    const expBtn = document.getElementById('btn-toggle-print-exp');
    const mdBtn = document.getElementById('btn-export-wrong-md');
    const colsSeg = document.getElementById('seg-print-cols');
    if (expBtn) expBtn.style.display = '';
    if (mdBtn) mdBtn.style.display = '';
    if (colsSeg) colsSeg.style.display = 'none';
    const mTitle = document.querySelector('#print-preview-modal .modal-title');
    if (mTitle) mTitle.textContent = '错题精简打印预览';
    const items = buildWrongbookItemsData();
    const pr = document.getElementById('print-root');
    const prevBody = document.getElementById('print-preview-body');
    if (items.length === 0) { showToast('错题本为空，无需打印'); return; }
    const withExp = rt.prefs.printWithExp !== false;
    const title = `${rt.course.courseMeta.title} · 精简错题速背打印单（共 ${items.length} 题${withExp ? ' · 含解析' : ' · 纯答案版'}）`;
    let itemsHtml = '';
    let previewHtml = `<h3 style="margin:0 0 12px;font-family:var(--font-serif);color:#1F1E1C;font-size:17px;">${esc(title)}</h3>`;
    items.forEach(it => {
      const optRows = it.options.map(o => `<div style="margin:2px 0;">${esc(o.key)}. ${esc(o.plain)}</div>`).join('');
      itemsHtml += `<div class="pr-item">
        <div class="pr-title">${it.index}. [${esc(it.num)}] ${esc(it.stemPlain)}</div>
        ${optRows}
        <div class="pr-ans">答案：${esc(it.ansText)}</div>
        ${(withExp && it.expPlain) ? `<div>解析：${esc(it.expPlain)}</div>` : ''}
        ${it.note ? `<div style="color:#B45309;">便签：${esc(it.note)}</div>` : ''}
      </div>`;
      previewHtml += `<div class="print-prev-item">
        <div><b>${it.index}. [${esc(it.num)}]</b> ${esc(it.stemPlain)}</div>
        ${optRows}
        <div style="color:#C96442;font-weight:700;margin-top:3px;">答案：${esc(it.ansText)}</div>
        ${(withExp && it.expPlain) ? `<div style="color:#4E4B45;margin-top:2px;">解析：${esc(it.expPlain)}</div>` : ''}
        ${it.note ? `<div style="color:#B45309;margin-top:2px;">便签：${esc(it.note)}</div>` : ''}
      </div>`;
    });
    if (pr) pr.innerHTML = `<h2>${esc(title)}</h2>${itemsHtml}`;
    lastPrintExportHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#1F1E1C;line-height:1.55;}h2{font-size:18px;border-bottom:2px solid #C96442;padding-bottom:8px;}.pr-item{padding:10px 0;border-bottom:1px solid #E5E2DA;font-size:13px;page-break-inside:avoid;}.pr-title{font-weight:700;margin-bottom:4px;}.pr-ans{color:#C96442;font-weight:700;margin-top:4px;}</style></head><body><h2>${esc(title)}</h2>${itemsHtml}</body></html>`;
    if (prevBody) prevBody.innerHTML = previewHtml;
    syncPrintExpToggleBtn();
    openModal('print-preview-modal');
  }

  async function importBackupOrProgressObj(obj,libraryIndex=null) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('备份文件内容不是合法的 JSON 对象');
    }
    await flushSaveProgNow();
    // Case 1: Full-device backup (serenty-full-backup-v1)
    if (obj.format === 'serenty-full-backup-v1') {
      const isSmart = !!libraryIndex || rt.mergeMode === 'smart';
      if(rt.restoring)throw Error('请等待当前恢复任务完成');
      if(obj.customCourses&&!Array.isArray(obj.customCourses))throw Error('课程数据异常');
      if(obj.gradesArchive&&!Array.isArray(obj.gradesArchive.records))throw Error('成绩清单异常');
      if(obj.prefs&&(!obj.prefs||typeof obj.prefs!=='object'||Array.isArray(obj.prefs)))throw Error('偏好数据异常');
      if(isSmart&&obj.notices)for(const [key,x] of Object.entries(obj.notices)){
        if(rt.notices[key]&&rt.notices[key].text!==x?.text)throw Error('存在同编号但正文不同的通知，已停止合并');
      }
      if(obj.notices&&Object.entries(obj.notices).some(([key,x])=>!/^n_[0-9a-f-]{36}$/.test(key)||typeof x?.text!=='string'))throw Error('通知原文清单异常');
      if(obj.prefs?.todos&&(!Array.isArray(obj.prefs.todos)||obj.prefs.todos.some(t=>!t||typeof t.title!=='string'||typeof t.id!=='string')))throw Error('待办记录无效');
      if(obj.schemaVersion && Number(obj.schemaVersion)>1)throw Error('该备份来自更新版本');
      const conflicts=[];
      for(const pack of obj.customCourses||[]){
        if(!validator.validateCoursePack(pack)?.ok)throw Error('备份中含无效题库，已停止');
        const cid=pack.courseMeta.courseId;
        if(rt.coursesList.some(c=>c.courseId===cid && c.isBuiltin))throw Error('备份不能覆盖内置课程');
        if(isSmart && rt.coursesList.some(c=>c.courseId===cid) && JSON.stringify(await store.loadCourse(cid))!==JSON.stringify(pack))conflicts.push(pack.courseMeta.title);
      }
      if(conflicts.length)throw Error('同编号题库内容不同，已停止合并：'+conflicts.join('、'));
      if(!obj.progressByCourse || Array.isArray(obj.progressByCourse) || typeof obj.progressByCourse!=='object')throw Error('进度清单无效');
      for(const [cid,progress] of Object.entries(obj.progressByCourse)){
        if(!/^[a-z0-9_-]{2,48}$/.test(cid)||!progress||typeof progress!=='object'||Array.isArray(progress)||!progress.records||Array.isArray(progress.records))throw Error('进度记录异常，未导入');
      }
      const before=await UQ.updater.buildFullBackupPayload(store,rt);
      await store.saveMeta('before_restore',before);
      const touched=Object.keys(obj.progressByCourse).map(id=>'progress/'+id);
      for(const p of obj.customCourses||[])touched.push('courses/'+p.courseMeta.courseId);
      const previous={};
      for(const k of ['progress','prefs','notices','gradesArchive','courseVariants','coursePatches','coursesList','campus'])previous[k]=structuredClone(rt[k]);
      const snapshot=await store.beginRestore(touched);
      rt.restoring=true;
      const blocker=document.createElement('dialog');blocker.className='ser-dialog';
      blocker.textContent='正在恢复，请稍候…';blocker.oncancel=e=>e.preventDefault();
      document.body.append(blocker);
      let customCnt = 0,progCnt=0;
      try{
      blocker.showModal();
      if(libraryIndex)await store.saveMeta('library_v1',libraryIndex);
      if (Array.isArray(obj.customCourses)) {
        for (let i = 0; i < obj.customCourses.length; i++) {
          const pack = obj.customCourses[i];
          const rep = validator.validateCoursePack(pack);
          if (rep && rep.ok) {
            await store.saveCourse(pack, false);
            customCnt++;
          }
        }
      }
      const pMap = (obj.progressByCourse && typeof obj.progressByCourse === 'object') ? obj.progressByCourse : {};
      const cids = Object.keys(pMap);
      for (let i = 0; i < cids.length; i++) {
        const cid = cids[i];
        const remProg = pMap[cid];
        if (!remProg || typeof remProg !== 'object') continue;
        const locProg = isSmart
          ? ((rt.course && rt.course.courseMeta.courseId === cid && rt.progress) ? rt.progress : await store.loadProgress(cid))
          : null;
        const nextProg = isSmart
          ? merge.mergeProgress(locProg || merge.createEmptyProgress(cid), remProg)
          : merge.mergeProgress(merge.createEmptyProgress(cid), remProg);
        await store.saveProgress(cid, nextProg);
        if (rt.course && rt.course.courseMeta.courseId === cid) {
          rt.progress = nextProg;
        }
        progCnt++;
      }
      if (obj.prefs && typeof obj.prefs === 'object') {
        const remP = obj.prefs;
        if (isSmart) {
          const mergedDaily = Object.assign({}, rt.prefs.dailyTotals || {});
          if (remP.dailyTotals && typeof remP.dailyTotals === 'object') {
            Object.keys(remP.dailyTotals).forEach(dk => {
              const v = Math.max(Number(mergedDaily[dk]) || 0, Number(remP.dailyTotals[dk]) || 0);
              if (v > 0) mergedDaily[dk] = v;
            });
          }
          const mergedExams = Object.assign({}, remP.examSchedules || {}, rt.prefs.examSchedules || {});
          rt.prefs.dailyTotals = mergedDaily;
          rt.prefs.examSchedules = mergedExams;
          if ((!rt.prefs.customTimetable || rt.prefs.customTimetable.length === 0) && Array.isArray(remP.customTimetable)) {
            rt.prefs.customTimetable = remP.customTimetable.slice();
          }
          if ((!rt.prefs.customExams || rt.prefs.customExams.length === 0) && Array.isArray(remP.customExams)) {
            rt.prefs.customExams = remP.customExams.slice();
          }
          if (Array.isArray(remP.todos) && remP.todos.length > 0) {
            const tMap = new Map();
            (rt.prefs.todos || []).forEach(x => { if (x && x.id) tMap.set(x.id, x); });
            remP.todos.forEach(x => { if (x && x.id && !tMap.has(x.id)) tMap.set(x.id, x); });
            rt.prefs.todos = Array.from(tMap.values());
          }
          if (Array.isArray(remP.customOverrides) && remP.customOverrides.length > 0) {
            const oMap = new Map();
            (rt.prefs.customOverrides || []).forEach(x => { if (x && x.id) oMap.set(x.id, x); });
            remP.customOverrides.forEach(x => { if (x && x.id && !oMap.has(x.id)) oMap.set(x.id, x); });
            rt.prefs.customOverrides = Array.from(oMap.values());
          }
          if (remP.askCopyMode === 'plain' || remP.askCopyMode === 'prompt') {
            rt.prefs.askCopyMode = remP.askCopyMode;
          }
          if (remP.exemptTopicsByCourse && typeof remP.exemptTopicsByCourse === 'object') {
            const nextEx = Object.assign({}, rt.prefs.exemptTopicsByCourse || {});
            Object.keys(remP.exemptTopicsByCourse).forEach(cid => {
              const a = Array.isArray(nextEx[cid]) ? nextEx[cid] : [];
              const b = Array.isArray(remP.exemptTopicsByCourse[cid]) ? remP.exemptTopicsByCourse[cid] : [];
              const merged = Array.from(new Set(a.concat(b).filter(Boolean)));
              if (merged.length > 0) nextEx[cid] = merged;
            });
            rt.prefs.exemptTopicsByCourse = nextEx;
          }
        } else {
          rt.prefs = Object.assign({}, storage.DEFAULT_PREFS, remP);
          if(!obj.notices){rt.notices=Object.create(null);await store.saveMeta('notices',{})}
        }
        rt.prefs.unsyncedOps = 0;
        await store.saveGlobalPrefs(rt.prefs);
      }
      if(obj.notices && typeof obj.notices==='object'){
        rt.notices=Object.assign(Object.create(null),isSmart?rt.notices:{},obj.notices);
        await store.saveMeta('notices',rt.notices);
      }
      if (obj.gradesArchive && typeof obj.gradesArchive === 'object') {
        if (isSmart && rt.gradesArchive && Array.isArray(rt.gradesArchive.records) && rt.gradesArchive.records.length > 0) {
          const mg = grades.mergeGradesArchive(rt.gradesArchive, obj.gradesArchive.records || [], 'backup');
          rt.gradesArchive = mg.archive;
        } else {
          rt.gradesArchive = grades.normArchive(obj.gradesArchive);
        }
        await store.saveGradesArchive(rt.gradesArchive);
      }
      if (obj.coursePatches && typeof obj.coursePatches === 'object' && !Array.isArray(obj.coursePatches)) {
        if (isSmart) {
          const nextP = Object.assign({}, rt.coursePatches || {});
          Object.keys(obj.coursePatches).forEach(cid => {
            if (!obj.coursePatches[cid] || typeof obj.coursePatches[cid] !== 'object') return;
            nextP[cid] = Object.assign({}, obj.coursePatches[cid], nextP[cid] || {});
          });
          rt.coursePatches = nextP;
        } else {
          rt.coursePatches = JSON.parse(JSON.stringify(obj.coursePatches));
        }
        await store.saveCoursePatches(rt.coursePatches);
      }
      if (obj.courseVariants && typeof obj.courseVariants === 'object' && !Array.isArray(obj.courseVariants)) {
        if (isSmart) {
          const nextV = Object.assign({}, rt.courseVariants || {});
          Object.keys(obj.courseVariants).forEach(cid => {
            const incoming = Array.isArray(obj.courseVariants[cid]) ? obj.courseVariants[cid] : [];
            const existing = Array.isArray(nextV[cid]) ? nextV[cid] : [];
            const seen = new Set(existing.map(x => x && x.id).filter(Boolean));
            const merged = existing.slice();
            incoming.forEach(vq => {
              if (vq && vq.id && !seen.has(vq.id)) {
                seen.add(vq.id);
                merged.push(vq);
              }
            });
            if (merged.length > 0) nextV[cid] = merged;
          });
          rt.courseVariants = nextV;
        } else {
          rt.courseVariants = JSON.parse(JSON.stringify(obj.courseVariants));
        }
        await store.saveCourseVariants(rt.courseVariants);
      }
      if (obj.campusState && typeof obj.campusState === 'object') {
        const hasLocalCampus = (rt.campus.exams && rt.campus.exams.length > 0) || !!rt.campus.timetable;
        if (!isSmart || !hasLocalCampus) {
          await store.saveCampusState(obj.campusState);
          await loadCampusCache();
        }
      }
      await store.commitRestore();
      }catch(error){
        Object.assign(rt,previous);
        try{await store.recoverRestore(snapshot)}
        catch(rollbackError){
          rt.restoreBlocked=true;
          blocker.textContent='回滚未完成，已暂停操作。请释放空间并重新打开，系统将重试恢复。';
          throw Error('回滚未完成，请重启');
        }
        throw Error('已回滚到导入前状态 · '+error.message);
      }finally{
        if(!rt.restoreBlocked){rt.restoring=false;blocker.remove()}
      }
      if(libraryIndex)libraryIndex.committed=true;
      rt.coursesList = await store.listCourses();
      await rebuildCourseSearchCache();
      const curCid = (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || rt.prefs.lastCourseId || (rt.coursesList[0] && rt.coursesList[0].courseId) || '';
      if (curCid) await activateCourse(curCid, true);
      applyTheme();
      applyFontStyle();
      applyFontSize();
      renderAll();
      if(rt.space==='today')renderTodayView();
      else if(rt.space==='schedule')renderScheduleView();
      else if(rt.space==='grades')renderGradesView();
      else if(rt.space==='campus')renderCampusView();
      renderRail();
      closeModal('settings-modal');
      closeModal('update-modal');
      showToast(`已${isSmart ? '智能合并' : '完整恢复'}整机备份（${progCnt} 门进度${customCnt ? ` · ${customCnt} 门自导课` : ''}）`);
      return { kind: 'full-backup', coursesRestored: progCnt, customCoursesRestored: customCnt };
    }

    // Case 2: Misrouted course pack (*.course.json)
    if (obj.courseMeta && Array.isArray(obj.questions)) {
      await importCourseJsonText(JSON.stringify(obj));
      return { kind: 'course-pack' };
    }

    // Case 3: Single-course progress.json
    if (!obj.records || typeof obj.records !== 'object' || Array.isArray(obj.records)) {
      throw new Error('无法识别的备份格式：缺少 records 或 serenty-full-backup-v1 标识');
    }
    const activeCid = (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || '';
    const fileCid = (typeof obj.courseId === 'string' && obj.courseId.trim()) ? obj.courseId.trim() : '';
    const hasFileCourse = fileCid && (rt.coursesList || []).some(c => c.courseId === fileCid);
    const targetCid = hasFileCourse ? fileCid : activeCid;
    if (!targetCid) throw new Error('当前未加载任何课程，无法导入单科进度');

    const isSmart = rt.mergeMode === 'smart';
    if (targetCid === activeCid && rt.course) {
      rt.progress = isSmart
        ? merge.mergeProgress(rt.progress, obj)
        : merge.mergeProgress(merge.createEmptyProgress(activeCid), obj);
      ensureOrders();
      await saveProg(false);
      renderAll();
      closeModal('settings-modal');
      showToast(`已${isSmart ? '智能合并' : '覆盖恢复'}《${rt.course.courseMeta.title}》进度`);
    } else {
      const existing = isSmart ? await store.loadProgress(targetCid) : null;
      const merged = isSmart
        ? merge.mergeProgress(existing || merge.createEmptyProgress(targetCid), obj)
        : merge.mergeProgress(merge.createEmptyProgress(targetCid), obj);
      await store.saveProgress(targetCid, merged);
      const cMeta = (rt.coursesList || []).find(c => c.courseId === targetCid);
      closeModal('settings-modal');
      showToast(`已将进度精准导入至《${(cMeta && cMeta.title) || targetCid}》（未影响当前科目）`);
    }
    return { kind: 'single-progress', courseId: targetCid };
  }

  // ===== Event Delegation =====
  document.addEventListener('change',e=>{
    const key=e.target.dataset.motionPref;
    if(key==='burnMode'||key==='burnDuration'){
      rt.prefs[key]=e.target.value;syncUiMotion();store.saveGlobalPrefs(rt.prefs);
    }
  });
  document.addEventListener('click', async function (e) {
    markNavigation(e.target.closest('[data-act],[data-open]'));
    const openBtn = e.target.closest('[data-open]');
    if (openBtn) {
      const targetModal = openBtn.getAttribute('data-open');
      if (targetModal === 'cheat-modal') rt.cheatHighlight = '';
      if (targetModal === 'settings-modal') settingsOwner = openBtn;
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

    if(act==='pin-course'){rt.prefs.pinnedCourse=rt.prefs.pinnedCourse===val?'':val;renderRail();await store.saveGlobalPrefs(rt.prefs);return}
    if(act==='pin-study-rail'){rt.prefs.pinStudyRail=!rt.prefs.pinStudyRail;syncRailBodyClasses();el.setAttribute('aria-pressed',String(rt.prefs.pinStudyRail));await store.saveGlobalPrefs(rt.prefs);return}
    if (act === 'delete-course') {
      e.stopPropagation();
      openDeleteCourseModal(val);
      return;
    }
    if (act === 'export-course-pack') {
      e.stopPropagation();
      await exportCoursePack(val);
      return;
    }
    if (act === 'unmark-deleted-builtin') {
      e.stopPropagation();
      rt.prefs.deletedBuiltinIds = (rt.prefs.deletedBuiltinIds || []).filter(x => x !== val);
      await store.saveGlobalPrefs(rt.prefs);
      renderBookshelfModal();
      showToast('已取消删除标记，重开软件后即可自动重新加载');
      return;
    }
    if (act === 'open-bookshelf-import') {
      rt.bookshelfTab = 'import';
      openModal('bookshelf-modal');
      return;
    }
    if (act === 'open-bookshelf-prompt') {
      rt.bookshelfTab = 'prompt';
      openModal('bookshelf-modal');
      return;
    }
    if (act === 'open-about-serenty') {
      openModal('about-serenty-modal');
      return;
    }
    if (act === 'dismiss-ephemeral-warn') {
      rt.ephemeralWarnDismissed = true;
      const bar = document.querySelector('.ephemeral-warn-bar');
      if (bar) bar.remove();
      return;
    }
    if (act === 'set-campus-mode') {
      triggerHaptic('toggle');
      await setCampusMode(val, true);
      return;
    }
    if (act === 'toggle-ambient-bg') {
      triggerHaptic('toggle');
      rt.prefs.ambientBgEnabled = !(rt.prefs.ambientBgEnabled !== false);
      el.setAttribute('aria-pressed', String(rt.prefs.ambientBgEnabled));
      pulseToggleStretch(el);
      applyAmbientBgPref();
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'toggle-haptic') {
      rt.prefs.hapticEnabled = !(rt.prefs.hapticEnabled !== false);
      el.setAttribute('aria-pressed', String(rt.prefs.hapticEnabled));
      pulseToggleStretch(el);
      if (rt.prefs.hapticEnabled) triggerHaptic('toggle');
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'toggle-filter-scope') {
      rt.filterScopeOpen = !rt.filterScopeOpen;
      const fc = document.getElementById('filter-scope-card');
      if (fc) {
        fc.classList.toggle('is-open', rt.filterScopeOpen);
        const hd = fc.querySelector('.filter-fold-hd');
        if (hd) hd.setAttribute('aria-expanded', String(rt.filterScopeOpen));
      } else {
        renderFilterModal();
      }
      return;
    }
    if (act === 'confirm-delete-course') {
      const p = rt.pendingDeleteCourse;
      if (!p) return;
      const inp = document.getElementById('delete-confirm-input');
      if (!inp || inp.value.trim() !== p.title || Date.now() < p.unlockAt) { updateDeleteModalState(); return; }
      try {
        const snapPack = await store.loadCourse(p.courseId);
        const snapProg = await store.loadProgress(p.courseId);
        await store.deleteCourse(p.courseId);
        rt.courseSearchCache.delete(p.courseId);
        if (p.isBuiltin) {
          const dset = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
          dset.add(p.courseId);
          rt.prefs.deletedBuiltinIds = Array.from(dset);
          if (!rt.purgedBuiltinMetas.some(m => m.courseId === p.courseId)) {
            rt.purgedBuiltinMetas.push({ courseId: p.courseId, title: p.title, subtitle: p.subtitle || '', questionCount: p.questionCount });
          }
          await store.saveGlobalPrefs(rt.prefs);
        }
        closeModal('delete-course-modal');
        if (rt.deletedCourseUndo && rt.deletedCourseUndo.timer) clearTimeout(rt.deletedCourseUndo.timer);
        if (snapPack) {
          const timer = setTimeout(() => {
            rt.deletedCourseUndo = null;
            if (document.getElementById('bookshelf-modal').classList.contains('open')) renderBookshelfModal();
          }, 12000);
          rt.deletedCourseUndo = { pack: snapPack, progress: snapProg, isBuiltin: !!p.isBuiltin, timer };
        }
        rt.coursesList = await store.listCourses();
        if (rt.course && rt.course.courseMeta.courseId === p.courseId) {
          const next = getVisibleCourses()[0];
          if (next) {
            await activateCourse(next.courseId, false);
          } else {
            rt.course = null;
            rt.idx = null;
            rt.progress = null;
            rt.validation = null;
            rt.prefs.lastCourseId = '';
            await store.saveGlobalPrefs(rt.prefs);
            renderAll();
          }
        }
        if (rt.space === 'portal') refreshPortalStatusOnly();
        showToast(p.isBuiltin ? '已删除内置课程并释放内存，12 秒内可撤销' : '已删除课程，12 秒内可在书架撤销');
        renderBookshelfModal();renderRail();
        if(rt.deletedCourseUndo){
          document.querySelector('.undo-course')?.remove();
          const b=document.createElement('button');b.className='btn-soft undo-course';b.dataset.act='undo-delete-course';b.textContent='撤销删除';
          document.body.append(b);setTimeout(()=>b.remove(),12000);
        }
      } catch (err) { showToast(err.message); }
      return;
    }
    if (act === 'export-course-prog') {
      const p = await store.loadProgress(val);
      const ok = await downloadFile(`${val}_progress.json`, JSON.stringify(p || merge.createEmptyProgress(val), null, 2));
      if (ok) showToast('已导出该课程进度备份');
      return;
    }
    if (act === 'undo-delete-course') {
      document.querySelector('.undo-course')?.remove();await restoreDeletedCourse();renderRail();
      return;
    }
    if (act === 'toggle-bookshelf-manage') {
      rt.bookshelfManageMode = !rt.bookshelfManageMode;
      renderBookshelfModal();
      return;
    }
    if (act === 'hide-builtin-course') {
      e.stopPropagation();
      const hidden = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
      const all = await store.listCourses();
      const visCount = all.filter(c => !(c.isBuiltin && hidden.has(c.courseId))).length;
      if (visCount <= 1) { showToast('至少保留一门可见课程'); return; }
      hidden.add(val);
      rt.prefs.hiddenBuiltinIds = Array.from(hidden);
      await store.saveGlobalPrefs(rt.prefs);
      if (rt.course && rt.course.courseMeta.courseId === val) {
        const next = all.find(c => !(c.isBuiltin && hidden.has(c.courseId)));
        if (next) await activateCourse(next.courseId, false);
      }
      renderBookshelfModal();
      showToast('已隐藏内置课程，可随时在底部恢复');
      return;
    }
    if (act === 'restore-builtin-course') {
      e.stopPropagation();
      const hidden = new Set(Array.isArray(rt.prefs.hiddenBuiltinIds) ? rt.prefs.hiddenBuiltinIds : []);
      hidden.delete(val);
      rt.prefs.hiddenBuiltinIds = Array.from(hidden);
      await store.saveGlobalPrefs(rt.prefs);
      renderBookshelfModal();
      showToast('已恢复内置课程显示');
      return;
    }
    if (act === 'exec-confirm-modal') {
      const fn = pendingConfirmAction;
      pendingConfirmAction = null;
      closeModal('confirm-modal');
      if (fn) fn();
      return;
    }
    if (act === 'exec-native-print') {
      closeModal('print-preview-modal');
      setTimeout(() => { try { window.print(); } catch (err) { showToast('当前环境不支持直接打印，请使用「导出/分享打印单」'); } }, 60);
      return;
    }
    if (act === 'export-print-html') {
      if (!lastPrintExportHtml) return;
      const cid = (rt.course && rt.course.courseMeta.courseId) || 'wrongbook';
      const suffix = rt.printMode === 'a4-rescue' ? '_A4速查单.html' : '_错题打印单.html';
      const ok = await downloadFile(`${cid}${suffix}`, lastPrintExportHtml, 'text/html;charset=utf-8');
      if (ok) showToast(rt.printMode === 'a4-rescue' ? '已导出 A4 一页纸速查单 HTML' : '已导出可打印 HTML 错题单');
      return;
    }
    if (act === 'print-a4-rescue') {
      buildPrintA4RescueSheet(rt.a4LayoutCols);
      return;
    }
    if (act === 'set-a4-cols') {
      const c = parseInt(val, 10) === 3 ? 3 : 2;
      buildPrintA4RescueSheet(c);
      return;
    }
    if (act === 'toggle-exempt-topic') {
      const cid = rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId;
      if (!cid || !val) return;
      const map = Object.assign({}, rt.prefs.exemptTopicsByCourse || {});
      const curSet = new Set(Array.isArray(map[cid]) ? map[cid] : []);
      if (curSet.has(val)) curSet.delete(val);
      else curSet.add(val);
      if (curSet.size > 0) map[cid] = Array.from(curSet);
      else delete map[cid];
      rt.prefs.exemptTopicsByCourse = map;
      await store.saveGlobalPrefs(rt.prefs);
      renderAll();
      if (document.getElementById('filter-modal').classList.contains('open')) renderFilterModal();
      showToast(curSet.has(val) ? '已标记非考纲免刷（默认不计入总进度）' : '已恢复纳入复习');
      return;
    }
    if (act === 'toggle-rubric') {
      const ridx = parseInt(el.getAttribute('data-ridx'), 10);
      if (!id || isNaN(ridx)) return;
      if (!(rt.rubricChecks[id] instanceof Set)) rt.rubricChecks[id] = new Set();
      if (el.checked) rt.rubricChecks[id].add(ridx);
      else rt.rubricChecks[id].delete(ridx);
      const q = rt.idx && rt.idx.qMap.get(id);
      if (q) {
        const sc = computeRubricScore(q);
        const box = el.closest('.rubric-box');
        if (box && sc) {
          const sEl = box.querySelector('.rubric-score');
          if (sEl) {
            sEl.textContent = `自评：${sc.got} / ${sc.total} 分（${sc.pct}%）`;
            sEl.classList.toggle('is-low', sc.hasChecked && sc.pct < 80);
          }
        }
        const card = el.closest('.q-card');
        if (card && sc) {
          const okBtn = card.querySelector('[data-act="mark-master"]');
          const badBtn = card.querySelector('[data-act="mark-wrong-bank"]');
          if (okBtn) okBtn.classList.toggle('is-suggested', sc.hasChecked && sc.pct >= 80);
          if (badBtn) badBtn.classList.toggle('is-suggested', sc.hasChecked && sc.pct < 80);
        }
      }
      return;
    }
    if (act === 'edit-question') {
      openEditQuestionModal(id);
      return;
    }
    if (act === 'eq-save-patch') {
      if (!rt.course || !rt.idx || !id) return;
      const cid = rt.course.courseMeta.courseId;
      const origQ = rt.idx.qMap.get(id);
      if (!origQ) return;
      const stem = (document.getElementById('eq-stem') || {}).value;
      const exp = (document.getElementById('eq-exp') || {}).value;
      const patch = { stem: String(stem || '').trim(), expBrief: String(exp || '').trim(), updatedAt: Date.now() };
      const optInputs = Array.from(document.querySelectorAll('#edit-question-body .eq-opt-input'));
      if (optInputs.length > 0) {
        patch.options = optInputs.map(inp => {
          const key = inp.getAttribute('data-okey');
          const oldO = (origQ.options || []).find(o => o.key === key);
          return { key, html: inp.value.trim(), note: (oldO && oldO.note) || '' };
        });
      }
      const ansEl = document.getElementById('eq-ans');
      if (ansEl) {
        const letters = Array.from(new Set(String(ansEl.value || '').toUpperCase().replace(/[^A-H]/g, '').split('')));
        if (letters.length > 0) patch.answer = letters;
      }
      const ansBoolEl = document.getElementById('eq-ans-bool');
      if (ansBoolEl) patch.answer = ansBoolEl.value === 'true';
      const ansHtmlEl = document.getElementById('eq-ans-html');
      if (ansHtmlEl) patch.answerHtml = ansHtmlEl.value.trim();

      const nextMap = Object.assign({}, rt.coursePatches || {});
      nextMap[cid] = Object.assign({}, nextMap[cid] || {}, { [id]: patch });
      rt.coursePatches = nextMap;
      await store.saveCoursePatches(rt.coursePatches);
      const rawPack = await store.loadCourse(cid);
      if (rawPack) {
        rt.course = hydratePack(rawPack);
        rt.idx = engine.indexCourse(rt.course);
      }
      closeModal('edit-question-modal');
      renderAll();
      showToast('已保存单题微调（不改动内置原包）');
      return;
    }
    if (act === 'eq-reset-patch') {
      if (!rt.course || !id) return;
      const cid = rt.course.courseMeta.courseId;
      if (rt.coursePatches && rt.coursePatches[cid]) {
        delete rt.coursePatches[cid][id];
        if (Object.keys(rt.coursePatches[cid]).length === 0) delete rt.coursePatches[cid];
        await store.saveCoursePatches(rt.coursePatches);
      }
      const rawPack = await store.loadCourse(cid);
      if (rawPack) {
        rt.course = hydratePack(rawPack);
        rt.idx = engine.indexCourse(rt.course);
      }
      closeModal('edit-question-modal');
      renderAll();
      showToast('已恢复原题内容');
      return;
    }
    if (act === 'trigger-import-doc') {
      const fInp = document.getElementById('file-import-doc');
      if (fInp) { fInp.dataset.target = val === 'chunk' ? 'chunk' : 'raw'; fInp.click(); }
      return;
    }
    if (act === 'cb-parse-raw') {
      rt.cbTitle = ((document.getElementById('cb-raw-title') || {}).value || '').trim();
      rt.cbRawDraft = ((document.getElementById('cb-raw-text') || {}).value || '');
      if (!rt.cbRawDraft.trim()) { showToast('请先粘贴题目文本或选择 Word/TXT'); return; }
      rt.cbRawPreview = courseBuilder.parseRawQuizText(rt.cbRawDraft, { title: rt.cbTitle || '离线速导课程' });
      renderBookshelfModal();
      return;
    }
    if (act === 'cb-import-raw-pack') {
      if (!rt.cbRawPreview || !rt.cbRawPreview.pack) return;
      const jsonStr = JSON.stringify(rt.cbRawPreview.pack);
      rt.cbRawPreview = null;
      rt.cbRawDraft = '';
      await importCourseJsonText(jsonStr);
      return;
    }
    if (act === 'cb-split-chunks') {
      rt.cbTitle = ((document.getElementById('cb-chunk-title') || {}).value || '').trim();
      rt.cbChunkSource = ((document.getElementById('cb-chunk-source') || {}).value || '');
      if (!rt.cbChunkSource.trim()) { showToast('请先粘入需要分段的资料文本'); return; }
      rt.cbChunks = courseBuilder.splitDocumentChunks(rt.cbChunkSource, 2200);
      rt.cbChunkInputs = rt.cbChunks.map(() => '');
      rt.cbChunkResult = '';
      renderBookshelfModal();
      showToast(`已切分 ${rt.cbChunks.length} 段，可逐段复制给网页 AI`);
      return;
    }
    if (act === 'cb-copy-chunk-prompt') {
      const idx = parseInt(val, 10);
      const ck = rt.cbChunks && rt.cbChunks[idx];
      if (!ck) return;
      try {
        await navigator.clipboard.writeText(ck.prompt);
        showToast(`已复制第 ${ck.idx}/${ck.total} 段提示词`);
      } catch (err) {
        showToast('复制失败，请手动复制');
      }
      return;
    }
    if (act === 'cb-merge-chunks') {
      rt.cbTitle = ((document.getElementById('cb-chunk-title') || {}).value || rt.cbTitle || '').trim();
      const areas = Array.from(document.querySelectorAll('.cb-chunk-json'));
      if (areas.length > 0) rt.cbChunkInputs = areas.map(a => a.value || '');
      const merged = courseBuilder.mergePartialJsonChunks(rt.cbChunkInputs || [], { title: rt.cbTitle || '分段导入课程' });
      if (!merged.ok) {
        rt.cbChunkResult = `未识别出有效题目，失败段索引：${merged.failedIndices.map(i => i + 1).join(', ') || '无'}`;
        renderBookshelfModal();
        return;
      }
      const skipMsg = merged.failedIndices.length > 0 ? `（跳过损坏段：第 ${merged.failedIndices.map(i => i + 1).join(', ')} 段，可局部重粘）` : '';
      rt.cbChunkResult = `已合并 ${merged.parsedChunks} 段共 ${merged.pack.questions.length} 题${skipMsg}`;
      await importCourseJsonText(JSON.stringify(merged.pack));
      return;
    }
    if (act === 'cb-ai-cancel-chunks') {
      if (rt.aiChunkJob) rt.aiChunkJob.cancelFlag = true;
      return;
    }
    if (act === 'cb-ai-auto-chunks') {
      if (!isAiReady()) { showToast('请先在设置中配置 AI API Key'); return; }
      const chunks = Array.isArray(rt.cbChunks) ? rt.cbChunks : [];
      if (chunks.length === 0) { showToast('请先点击「智能分段」'); return; }
      rt.cbTitle = ((document.getElementById('cb-chunk-title') || {}).value || rt.cbTitle || 'AI 切片课程').trim();
      if (!Array.isArray(rt.cbChunkInputs) || rt.cbChunkInputs.length !== chunks.length) {
        rt.cbChunkInputs = chunks.map(() => '');
      }
      const job = { running: true, cur: 0, total: chunks.length, cancelFlag: false, errorIdx: [] };
      rt.aiChunkJob = job;
      rt.cbChunkResult = '正在调用 AI 自动提取题目…';
      renderBookshelfModal();
      for (let i = 0; i < chunks.length; i++) {
        if (job.cancelFlag) {
          rt.cbChunkResult = `已取消（已完成 ${job.cur}/${job.total} 段）`;
          break;
        }
        job.cur = i + 1;
        renderBookshelfModal();
        try {
          const msgs = aiClient.buildChunkExtractMessages(chunks[i].text, { idx: chunks[i].idx, total: chunks[i].total });
          const res = await aiClient.completeJson(msgs, { timeoutMs: 105000, retries: 1 });
          rt.cbChunkInputs[i] = JSON.stringify(res.data, null, 2);
        } catch (err) {
          job.errorIdx.push(i);
          if (!rt.cbChunkInputs[i]) rt.cbChunkInputs[i] = '';
        }
      }
      job.running = false;
      const merged = courseBuilder.mergePartialJsonChunks(rt.cbChunkInputs, { title: rt.cbTitle || 'AI 切片课程' });
      if (merged.ok) {
        const failTip = job.errorIdx.length > 0 ? `（${job.errorIdx.length} 段失败，可重粘或重试）` : '';
        rt.cbChunkResult = `AI 切片完成：共 ${merged.pack.questions.length} 题${failTip}`;
        await importCourseJsonText(JSON.stringify(merged.pack));
      } else {
        rt.cbChunkResult = '未成功提取出有效题目，请检查 API 配置或改用手动分段粘贴';
      }
      renderBookshelfModal();
      return;
    }
    // v3.1 Grades actions
    if (act === 'gr-sync-campus') { await syncCampusGrades(); return; }
    if (act === 'gr-open-paste') { openGradeEntryModal('paste'); return; }
    if (act === 'gr-open-manual') { openGradeEntryModal('manual'); return; }
    if (act === 'gr-set-scale') {
      rt.gradesArchive.gpaScale = (val === 'std4' || val === 'pku4') ? val : 'hrbust';
      await saveGradesArchiveNow();
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      return;
    }
    if (act === 'gr-toggle-scope') {
      rt.gradesArchive.scopeFilter = rt.gradesArchive.scopeFilter === 'core' ? 'all' : 'core';
      await saveGradesArchiveNow();
      renderGradesView();
      return;
    }
    if (act === 'gr-toggle-blur') {
      rt.gradesArchive.privacyBlur = !rt.gradesArchive.privacyBlur;
      await saveGradesArchiveNow();
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      return;
    }
    if (act === 'gr-mark-read') {
      rt.gradesArchive.records.forEach(r => { r.isNew = false; });
      rt.gradesArchive.lastNewCount = 0;
      await saveGradesArchiveNow();
      renderGradesView();
      return;
    }
    if (act === 'gr-commit-paste') {
      const txt = ((document.getElementById('gr-paste-area') || {}).value || '').trim();
      const parsed = grades.parsePastedGradesText(txt);
      if (!parsed.ok) { showToast('未识别出有效成绩行，请确认每行至少含课程名与成绩'); return; }
      const merged = grades.mergeGradesArchive(rt.gradesArchive, parsed.records, 'paste');
      rt.gradesArchive = merged.archive;
      await saveGradesArchiveNow();
      closeModal('grade-entry-modal');
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      showToast(`已识别并归档 ${parsed.records.length} 条成绩${parsed.skippedLines > 0 ? `（跳过 ${parsed.skippedLines} 行）` : ''}`);
      return;
    }
    if (act === 'gr-commit-manual') {
      const term = ((document.getElementById('gr-inp-term') || {}).value || '').trim();
      const credit = parseFloat(((document.getElementById('gr-inp-credit') || {}).value || '0')) || 0;
      const name = ((document.getElementById('gr-inp-name') || {}).value || '').trim();
      const score = ((document.getElementById('gr-inp-score') || {}).value || '').trim();
      const cat = ((document.getElementById('gr-inp-cat') || {}).value || 'required');
      const examType = ((document.getElementById('gr-inp-type') || {}).value || '正常').trim();
      if (!name || !score) { showToast('请填写课程名称与成绩'); return; }
      const rec = grades.normRecord({
        id: rt.gradeEditId || undefined,
        courseCode:document.getElementById('gr-inp-code').value.trim(),
        independent:document.getElementById('gr-independent').checked,
        term, credit, courseName: name, rawScore: score, category: cat, examType, source: 'manual'
      });
      if (rt.gradeEditId) {
        const idx = rt.gradesArchive.records.findIndex(x => x.id === rt.gradeEditId);
        if (idx >= 0) rt.gradesArchive.records[idx] = rec;
        else rt.gradesArchive.records.push(rec);
      } else {
        rt.gradesArchive.records.push(rec);
      }
      rt.gradeEditId = '';
      await saveGradesArchiveNow();
      closeModal('grade-entry-modal');
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      showToast('已保存成绩记录');
      return;
    }
    if (act === 'gr-edit') { openGradeEntryModal('manual', id); return; }
    if (act === 'gr-del') {
      rt.gradesArchive.records = rt.gradesArchive.records.filter(x => x.id !== id);
      delete rt.gradeSimOverrides[id];
      await saveGradesArchiveNow();
      renderGradesView();
      if (rt.space === 'today') renderTodayView();
      return;
    }
    if (act === 'gr-sim-pick') {
      const rec = rt.gradesArchive.records.find(x => x.id === id);
      if (!rec) return;
      const sv = grades.parseScoreValue(rec.rawScore);
      const nextScore = sv.numeric !== null ? Math.min(100, Math.max(85, sv.numeric + 15)) : 90;
      rt.gradeSimOverrides[id] = String(nextScore);
      rt.gradeSimOpen = true;
      renderGradesView();
      return;
    }
    if (act === 'gr-sim-del') {
      delete rt.gradeSimOverrides[id];
      renderGradesView();
      return;
    }
    if (act === 'gr-sim-clear') {
      rt.gradeSimOverrides = {};
      rt.gradeSimTargetAvg = '';
      renderGradesView();
      return;
    }
    if (act === 'gr-calc-target') {
      rt.gradeSimFutureCr = ((document.getElementById('gr-target-cr') || {}).value || '10').trim();
      rt.gradeSimTargetAvg = ((document.getElementById('gr-target-avg') || {}).value || '').trim();
      rt.gradeSimOpen = true;
      renderGradesView();
      return;
    }
    if (act === 'toggle-print-exp') {
      rt.prefs.printWithExp = !(rt.prefs.printWithExp !== false);
      await store.saveGlobalPrefs(rt.prefs);
      buildPrintWrongbook();
      return;
    }
    if (act === 'export-wrong-md') {
      const md = buildWrongbookMarkdown();
      if (!md) { showToast('当前课程错题本为空'); return; }
      const cid = (rt.course && rt.course.courseMeta.courseId) || 'wrongbook';
      const ok = await downloadFile(`${cid}_错题精编.md`, md, 'text/markdown;charset=utf-8');
      if (ok) showToast('已导出错题 Markdown 笔记');
      return;
    }
    if (act === 'set-search-scope') {
      rt.searchScope = val === 'all' ? 'all' : 'current';
      if (rt.searchScope === 'all' && rt.courseSearchCache.size === 0) {
        await rebuildCourseSearchCache();
      }
      const seg = document.getElementById('seg-search-scope');
      if (seg) setSegActiveInPlace(seg, rt.searchScope, true);
      renderSearchModal();
      return;
    }
    if (act === 'pick-recent-search') {
      const inp = document.getElementById('global-search-input');
      rt.searchKw = val || '';
      if (inp) { inp.value = rt.searchKw; inp.focus(); }
      renderSearchModal();
      return;
    }
    if (act === 'clear-recent-searches') {
      rt.prefs.recentSearches = [];
      await store.saveGlobalPrefs(rt.prefs);
      renderSearchModal();
      return;
    }
    if (act === 'undo-last-answer') {
      undoLastAnswer();
      return;
    }
    if (act === 'expand-list-exp') {
      if (!rt.expandedListExpIds) rt.expandedListExpIds = new Set();
      rt.expandedListExpIds.add(id);
      patchCardInPlace(id);
      return;
    }
    if (act === 'set-view-mode-inline') {
      const nextMode = val === 'list' ? 'list' : 'focus';
      if (rt.prefs.viewMode === nextMode) return;
      rt.prefs.viewMode = nextMode;
      const seg = document.getElementById('seg-tb-view-mode');
      if (seg) setSegActiveInPlace(seg, nextMode, true);
      await store.saveGlobalPrefs(rt.prefs);
      renderStudyCardsOnly(getFilteredIds());
      renderWorkbench(getFilteredIds());
      return;
    }
    if (act === 'set-order-mode') {
      const nextOrder = val === 'shuffle' ? 'shuffle' : 'orig';
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, nextOrder, true);
      if (!rt.progress.rounds || typeof rt.progress.rounds !== 'object') rt.progress.rounds = {};
      const rInfo = getTabRoundInfo(rt.tab);
      rt.progress.rounds[rt.tab] = Object.assign({}, rInfo, { orderMode: nextOrder });
      const baseIds = (rt.idx.byTab && rt.idx.byTab[rt.tab]) ? rt.idx.byTab[rt.tab].slice() : [];
      if (nextOrder === 'shuffle' && baseIds.length > 1) {
        rt.progress.qOrder[rt.tab] = engine.shuffleDifferent(baseIds);
        baseIds.forEach(qid => {
          const q = rt.idx.qMap.get(qid);
          if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
            rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
          }
        });
      } else {
        rt.progress.qOrder[rt.tab] = baseIds;
        baseIds.forEach(qid => {
          const q = rt.idx.qMap.get(qid);
          if (q && (q.kind === 'single' || q.kind === 'multi')) {
            rt.progress.optOrder[qid] = (q.options || []).map(o => o.key);
          }
        });
      }
      rt.focusIdx[rt.tab] = 0; rt.listPage = 0;
      await saveProg(false);
      renderAll();
      showToast(nextOrder === 'shuffle' ? '已切换为乱序（已保留作答进度）' : '已恢复原序');
      return;
    }
    if (act === 'start-next-round') {
      advanceTabRound(rt.tab, val === 'shuffle' ? 'shuffle' : 'orig');
      return;
    }
    if (act === 'restore-conquered') {
      const rec = merge.normRec(rt.progress.records[id]);
      const now = Date.now();
      rec.inWrongBook = true;
      rec.conqueredAt = 0;
      rec.wrongBookUpdatedAt = now;
      rt.progress.records[id] = rec;
      await saveProg(true);
      renderAll();
      showToast('已恢复到待攻克错题本');
      return;
    }
    if (act === 'purge-conquered') {
      const rec = merge.normRec(rt.progress.records[id]);
      rec.inWrongBook = false;
      rec.conqueredAt = 0;
      rec.wrongBookUpdatedAt = Date.now();
      rt.progress.records[id] = rec;
      await saveProg(true);
      renderAll();
      showToast('已从已攻克记录中移除');
      return;
    }
    if (act === 'settings-jump-sec') {
      if (compactSettings.matches) { changeSettingsPage(val); return; }
      const body = document.getElementById('settings-body');
      const seg = document.getElementById('seg-settings-anchor');
      if (seg) {
        seg.dataset.activeSec = val;
        setSegActiveInPlace(seg, val, true);
      }
      const sec = document.getElementById(val);
      if (body && sec) scrollSettingsTo(body, sec);
      return;
    }
    if (act === 'copy-room-diag') {
      const summary = (typeof campus.buildRoomDiagnosticSummary === 'function')
        ? campus.buildRoomDiagnosticSummary(rt.campus.roomResult, rt.campus.roomFormMeta)
        : '暂无诊断信息';
      copyTextSafely(summary, '已复制脱敏诊断摘要（不含学号/密码/Cookie）');
      return;
    }
    if (act === 'set-bookshelf-tab') {
      rt.bookshelfTab = (val === 'prompt' || val === 'raw' || val === 'chunk') ? val : 'import';
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, rt.bookshelfTab, true);
      if(seg)for(const b of seg.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===el));
      await renderBookshelfModal(true);
      return;
    }
    if (act === 'toggle-paste-json') {
      rt.pasteJsonOpen = !rt.pasteJsonOpen;
      renderBookshelfModal();
      if (rt.pasteJsonOpen) setTimeout(() => { const ta = document.getElementById('paste-course-json'); if (ta) ta.focus(); }, 40);
      return;
    }
    if (act === 'import-pasted-json') {
      const ta = document.getElementById('paste-course-json');
      const raw = ta ? ta.value : '';
      if (!raw.trim()) { showToast('请先粘贴 JSON 内容'); return; }
      await importCourseJsonText(raw);
      return;
    }
    if (act === 'conflict-overwrite') {
      if (!rt.pendingConflictPack) return;
      const pk = rt.pendingConflictPack;
      await importCoursePackObject(pk, { forceOverwrite: true });
      return;
    }
    if (act === 'conflict-clone') {
      if (!rt.pendingConflictPack) return;
      const pk = rt.pendingConflictPack;
      await importCoursePackObject(pk, { asNewCopy: true });
      return;
    }
    if (act === 'conflict-cancel') {
      rt.pendingConflictPack = null;
      renderBookshelfModal();
      return;
    }
    if (act === 'prompt-set-scenario') {
      rt.promptDraft.scenario = val === 'photo' ? 'photo' : 'full';
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, rt.promptDraft.scenario, true);
      const pre = document.getElementById('prompt-preview-pre');
      if (pre) pre.textContent = buildAiCoursePrompt(rt.promptDraft);
      return;
    }
    if (act === 'prompt-toggle-kind') {
      const arr = Array.isArray(rt.promptDraft.kinds) ? rt.promptDraft.kinds.slice() : [];
      const i = arr.indexOf(val);
      if (i >= 0) { if (arr.length > 1) arr.splice(i, 1); else { showToast('至少保留一种题型'); return; } }
      else arr.push(val);
      rt.promptDraft.kinds = arr;
      renderBookshelfModal();
      return;
    }
    if (act === 'prompt-toggle-flag') {
      rt.promptDraft[val] = !rt.promptDraft[val];
      renderBookshelfModal();
      return;
    }
    if (act === 'copy-ai-prompt') {
      copyTextSafely(buildAiCoursePrompt(rt.promptDraft), '已复制 AI 导课提示词，直接发给 AI 即可');
      return;
    }
    if (act === 'ask-ai') {
      const q = rt.idx && rt.idx.qMap.get(id);
      if (q) copyQuestionByMode(q);
      return;
    }
    if (act === 'toggle-ask-copy-mode') {
      const nextMode = getAskCopyMode() === 'plain' ? 'prompt' : 'plain';
      rt.prefs.askCopyMode = nextMode;
      syncAskCopyControlsInPlace();
      await store.saveGlobalPrefs(rt.prefs);
      const q = rt.idx && rt.idx.qMap.get(id);
      if (q) copyQuestionByMode(q, nextMode);
      return;
    }
    // Serenty v3.2 · AI Vault, Socratic Tutor, Variants, Notice Batch & Today Brief
    if (['ai-toggle-enabled','ai-set-provider','ai-toggle-show-key','ai-save-cfg','ai-test-conn','ai-clear-key'].includes(act)) {
      await settingsAiAction(act,val,el);
      return;
    }
    if (act === 'open-ai-tutor') {
      const ts = getAiTutorState(id);
      if (ts.open && !ts.loading) {
        ts.open = false;
        refreshAiTutorDomInPlace(id);
        return;
      }
      if (ts.messages.length === 0 && !ts.loading) {
        await runAiTutorStep(id, 1);
      } else {
        ts.open = true;
        refreshAiTutorDomInPlace(id);
      }
      return;
    }
    if (act === 'ai-tutor-close') {
      const ts = rt.aiTutorByQid[id];
      if (ts) {
        if (ts.streamReqId) { aiClient.cancelRequest(ts.streamReqId); ts.streamReqId = ''; }
        ts.version=(ts.version||0)+1;
        ts.loading = false;
        ts.open = false;
        refreshAiTutorDomInPlace(id);
      }
      return;
    }
    if (act === 'ai-tutor-stop') {
      const ts = rt.aiTutorByQid[id];
      if (ts && ts.streamReqId) {
        ts.version=(ts.version||0)+1;
        aiClient.cancelRequest(ts.streamReqId);
        ts.streamReqId = '';ts.loading=false;
        if(ts.streamBuf)ts.messages.push({role:'assistant',content:ts.streamBuf,label:'已停止'});
        ts.streamBuf='';refreshAiTutorDomInPlace(id);
      }
      return;
    }
    if (act === 'ai-tutor-step') {
      await runAiTutorStep(id, parseInt(val, 10) || 1);
      return;
    }
    if (act === 'ai-tutor-variant') {
      await runAiGenerateVariant(id);
      return;
    }
    if (act === 'ai-var-pick') {
      const ts = rt.aiTutorByQid[id];
      if (!ts || !ts.variant || ts.variantSubmitted) return;
      const vq = ts.variant;
      const key = el.getAttribute('data-key');
      if (vq.kind === 'judge') {
        ts.variantPicked = key === 'true';
        ts.variantSubmitted = true;
      } else if (vq.kind === 'single') {
        ts.variantPicked = [key];
        ts.variantSubmitted = true;
      } else if (vq.kind === 'multi') {
        const arr = Array.isArray(ts.variantPicked) ? ts.variantPicked.slice() : [];
        const idx = arr.indexOf(key);
        if (idx >= 0) arr.splice(idx, 1); else arr.push(key);
        ts.variantPicked = arr;
        if (arr.length >= (Array.isArray(vq.answer) ? vq.answer.length : 2)) ts.variantSubmitted = true;
      }
      refreshAiTutorDomInPlace(id);
      return;
    }
    if (act === 'ai-var-save') {
      await saveVariantToCourse(id);
      return;
    }
    if (act === 'remove-variant') {
      await removeVariantFromCourse(id);
      return;
    }
    if (act === 'ai-parse-notice-batch') {
      if (!isAiReady()) { showToast('请先在设置中配置 AI API Key'); return; }
      const ta = document.getElementById('notice-raw-input');
      const raw = ta ? ta.value : (rt.noticeRawText || '');
      rt.noticeRawText = raw;
      if (!raw.trim()) { showToast('请先粘贴通知正文'); return; }
      if(raw.length>4000){showToast('超过 AI 单次范围，请分段处理或使用离线识别保留全文');return}
      rt.aiNoticeSource=raw;rt.aiNoticeLoading = true;
      rt.aiNoticeDrafts = null;
      if (rt.space === 'today') renderTodayView(); else if (rt.space === 'schedule') renderScheduleView();
      try {
        const known = getVisibleCourses().map(c => c.title);
        const msgs = aiClient.buildNoticeExtractMessages(raw, known, today.getNowDate().toISOString());
        const res = await aiClient.completeJson(msgs, { timeoutMs: 45000, retries: 1 });
        const arr = Array.isArray(res.data) ? res.data : (res.data && Array.isArray(res.data.todos) ? res.data.todos : []);
        const clean = arr.map(it => ({
          title: String((it && it.title) || '').trim().slice(0, 60),
          dueDate: String((it && it.dueDate) || '').trim(),
          dueTime: String((it && it.dueTime) || '').trim(),
          courseName: String((it && it.courseName) || '').trim(),
          checked: true
        })).filter(it => !!it.title);
        if (clean.length === 0) throw new Error('未识别出明确待办事项');
        const parsed=today.parseNoticeToTodoDraft(raw,known,today.getNowDate());
        if(clean.length===1&&parsed){
          const {title,courseName,dateWarning,...fields}=parsed;
          Object.assign(clean[0],fields);
        }else{
          const parts=raw.split(/[，,；;。！!\n]/).map(x=>today.parseNoticeToTodoDraft(x,known,today.getNowDate())).filter(Boolean);
          for(const it of clean){
            const matched=parts.filter(x=>x.dueDate&&x.dueDate===it.dueDate&&x.dueTime===it.dueTime);
            if(!matched.length){it.dueDate='';it.dueTime=''}
          }
        }
        rt.aiNoticeDrafts = clean;
      } catch (err) {
        showToast('AI 拆解失败：' + ((err && err.message) || '已保留离线识别'));
      } finally {
        rt.aiNoticeLoading = false;
        if (rt.space === 'today') renderTodayView(); else if (rt.space === 'schedule') renderScheduleView();
      }
      return;
    }
    if (act === 'discard-ai-notice-batch') {
      rt.aiNoticeDrafts = null;
      if (rt.space === 'today') renderTodayView(); else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'confirm-ai-notice-batch') {
      const batch = Array.isArray(rt.aiNoticeDrafts) ? rt.aiNoticeDrafts : [];
      const chks = Array.from(document.querySelectorAll('.ai-notice-chk'));
      const picked = batch.filter((it, idx) => chks[idx] ? chks[idx].checked : it.checked !== false);
      if (picked.length === 0) { showToast('请至少勾选 1 条待办'); return; }
      if(rt.aiNoticeSource!==rt.noticeRawText){showToast("原文已改变，请重新拆解");return}
      await commitNotice(picked.map(({checked,...item})=>item),rt.noticeRawText);
      return;
    }
    if (act === 'today-toggle-ai-brief') {
      if (rt.aiTodayBrief && rt.aiTodayBrief.visible) {
        if (rt.aiTodayBrief.reqId) aiClient.cancelRequest(rt.aiTodayBrief.reqId);
        rt.aiTodayBrief.visible = false;
        rt.aiTodayBrief.loading = false;
        renderTodayView();
        return;
      }
      if (!isAiReady()) { showToast('请先在设置中配置 AI API Key'); return; }
      const snap = getTodayClassSnapshot();
      const nex = getNearestExamSummary();
      const acad = getGlobalAcademicSummary();
      const pending = (rt.prefs.todos || []).filter(t => t && !t.done);
      rt.aiTodayBrief = { visible: true, loading: true, text: '', error: '', reqId: '' };
      renderTodayView();
      const msgs = aiClient.buildTodayBriefMessages({
        nextClassText: snap.cls ? `${snap.cls.title} ${snap.cls.start} ${snap.cls.location || ''}` : '今日无课',
        nearestExamText: nex ? `${nex.title}（${nex.daysLeft}天后）` : '暂无近期考试',
        todosCount: pending.length,
        dueConsolidation: acad.dueConsCount,
        urgentTodoTitles: pending.slice(0, 4).map(t => t.title)
      });
      const handle = aiClient.streamChat(msgs, {
        temperature: 0.35,
        onDelta: (_p, full) => {
          if (!rt.aiTodayBrief) return;
          rt.aiTodayBrief.text = full;
          const b = document.querySelector('#today-insight-block .ai-brief-body');
          if (b) b.innerHTML = esc(full).replace(/\n/g, '<br/>') + '<span class="ai-cursor"></span>';
        },
        onDone: (full) => {
          if (!rt.aiTodayBrief) return;
          rt.aiTodayBrief.loading = false;
          rt.aiTodayBrief.reqId = '';
          if (full) rt.aiTodayBrief.text = full;
          renderTodayView();
        },
        onError: (err) => {
          if (!rt.aiTodayBrief) return;
          rt.aiTodayBrief.loading = false;
          rt.aiTodayBrief.reqId = '';
          rt.aiTodayBrief.error = (err && err.message) || '生成简报失败';
          renderTodayView();
        }
      });
      rt.aiTodayBrief.reqId = handle.reqId;
      try { await handle.promise; } catch (e) {}
      return;
    }
    if(act==='workspace-back'){goBackSpace();return}
    if (act === 'toggle-rail') {
      toggleRailOrDrawer();
      if(!inDrawerMode())document.querySelector('.rail-collapse-btn')?.focus({preventScroll:true});
      return;
    }
    if (act === 'close-rail-or-drawer') {
      if(document.body.classList.contains('study-fixed')){rt.prefs.pinStudyRail=false;syncRailBodyClasses();await store.saveGlobalPrefs(rt.prefs)}
      else if(innerWidth<960||rt.space==='study')setNavDrawerOpen(false);
      else { toggleRailOrDrawer();visibleToggle()?.focus({preventScroll:true}); }
      return;
    }
    if(act==='ink-card'){
      const q=rt.idx?.qMap.get(id);
      if(!q||rt.mock)return;
      clearAutoNext();
      const origin=inkQuestion(rt.course.courseMeta.courseId,q,rt.progress);
      origin.topic=rt.idx.topicMap.get(q.topicId)?.name||'';
      if(rt.progress.records?.[id]?.status)origin.explanation=strip(q.expBrief||q.expTeach?.intuition||q.answerHtml||'').slice(0,260);
      try{
        await UQ.ink.fromCard({store,origin,questions:inkQuestions,jump:inkJump,toast:showToast,
          openLibrary:()=>showCourseLibrary(origin.cid)});
      }catch(e){showToast(e.message)}
      return;
    }
    if(act==='rail-open-course'||act==='library-home')return showCourseLibrary(val,el.dataset.file);
    if (act === 'focus-set-visual') { applyFocusVisualMode(val); return; }
    if (act === 'toggle-eva-info') { rt.evaInfoOpen = !rt.evaInfoOpen; renderCampusView(); return; }
    if (act === 'schedule-set-subtab') {
      const tabs=['timetable','todos','rooms'],before=tabs.indexOf(rt.scheduleSubTab);
      if(val!=='rooms')resetLiveRooms();
      rt.scheduleSubTab = val;
      renderScheduleView();
      const host=document.getElementById('schedule-view');
      host.querySelector('.v3-subtab.is-active')?.focus({preventScroll:true});
      if(before!==tabs.indexOf(val))moveWorkspace(host.querySelector('.schedule-panel'),before>tabs.indexOf(val));
      if (val === 'rooms' && isHrbustMode() && campus.isSupported() && !rt.campus.roomFormMeta && rt.campus.loggedIn) {
        initRoomQueryForm();
      }
      return;
    }
    if (act === 'today-open-exam') {
      if (val) {
        await activateCourse(val, false);
        enterSpace('study');
      } else {
        enterSpace('campus', { tab: 'exams' });
      }
      return;
    }
    if (act === 'today-open-todos') {
      rt.scheduleSubTab = 'todos';
      enterSpace('schedule', { tab: 'todos' });
      return;
    }
    if (act === 'refresh-today-insights') {
      if (isHrbustMode() && campus.isSupported() && rt.campus.loggedIn) {
        await runSmartStudyRoomRecommendation({ silent: true });
      }
      renderTodayView();
      showToast('已刷新今日提要');
      return;
    }
    if (act === 'today-insight-act') {
      const payload = el.getAttribute('data-payload') || '';
      if (val === 'go-schedule-rooms') { rt.scheduleSubTab = 'rooms'; enterSpace('schedule', { tab: 'rooms' }); }
      else if (val === 'go-schedule-todos') { rt.scheduleSubTab = 'todos'; enterSpace('schedule', { tab: 'todos' }); }
      else if (val === 'go-campus-exams') { enterSpace('campus', { tab: 'exams' }); }
      else if (val === 'open-course-study') {
        if (payload) await activateCourse(payload, false);
        enterSpace('study');
      } else if (val === 'open-course-wrong') {
        if (payload) await activateCourse(payload, false);
        rt.tab = 'wrong';
        enterSpace('study');
      } else if (val === 'start-consolidation') {
        await startConsolidationRound(payload);
      }
      return;
    }
    if (act === 'toggle-notice-panel') {
      rt.noticePanelOpen = !rt.noticePanelOpen;
      if (!rt.noticePanelOpen) rt.noticeDraft = null;
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'close-notice-panel') {
      rt.noticePanelOpen = false;
      rt.noticeDraft = null;
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'parse-notice-text') {
      const ta = document.getElementById('notice-raw-input');
      const raw = ta ? ta.value : (rt.noticeRawText || '');
      rt.noticeRawText = raw;
      const known = getVisibleCourses().map(c => c.title);
      const draft = today.parseNoticeToTodoDraft(raw, known, today.getNowDate());
      if (!draft) { showToast('请先粘贴通知正文'); return; }
      rt.noticeDraft = draft;rt.noticeSource=raw;
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'discard-notice-draft') {
      rt.noticeDraft = null;
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'confirm-notice-todo') {
      const title = (document.getElementById('notice-draft-title')?.value || '').trim();
      const fields=readNoticeFields(el.closest('.v3-notice-draft'));
      if(!fields)return;
      const courseName = (document.getElementById('notice-draft-course')?.value || '').trim();
      if (!title) { showToast('请输入待办标题'); return; }
      const raw=document.getElementById('notice-raw-input')?.value||rt.noticeRawText;
      if(raw!==rt.noticeSource){showToast('原文有修改，请重新识别');return}
      await commitNotice([{title,...fields,courseName}],raw);
      return;
    }
    if(act==='batch-finish'||act==='batch-undo'){
      if(rt.batchSaving)return;
      const undo=act==='batch-undo',last=rt.undoBatch;
      if(undo&&!last)return;
      const ids=undo?last.ids:[...document.querySelectorAll('#schedule-view [data-group]')].filter(x=>x.dataset.group===val).map(x=>x.querySelector('[data-act=toggle-todo]').dataset.id);
      if(!ids.length)return;
      const keys=new Set(ids),at=Date.now();
      const todos=rt.prefs.todos.map(t=>{
        if(!keys.has(t.id)||(undo?(!t.done||t.doneAt!==last.at):t.done))return t;
        return {...t,done:!undo,doneAt:undo?0:at,updatedAt:at};
      });
      rt.batchSaving=true;
      try{
        await store.saveGlobalPrefs({...rt.prefs,todos});
        rt.prefs.todos=todos;rt.undoBatch=undo?null:{ids,at};
        redrawTodos();showToast(undo?'已撤销批量完成':'已完成 '+ids.length+' 项，可撤销');
      }catch(e){await store.saveGlobalPrefs(rt.prefs).catch(()=>{});showToast('保存失败，请重试')}
      finally{rt.batchSaving=false}
      return;
    }
    if(act==='more-todos'){rt.todoLimit=(rt.todoLimit||60)+60;renderScheduleView();return}
    if(act==='todo-read'){
      const entry=el.closest('.notice-entry'),body=entry.querySelector('.notice-full');
      const item=rt.prefs.todos.find(x=>x.id===id);
      if(!item)return;
      const expand=body.hidden;
      body.textContent=expand?rt.notices?.[item.noticeId]?.text||'':'';
      body.hidden=!expand;
      const preview=entry.querySelector('.notice-preview');
      if(preview)preview.hidden=expand;
      el.setAttribute('aria-expanded',String(expand));
      el.textContent=expand?'收起':'全文';
      return;
    }

    if(act==='todo-detail'){openTodo(rt.prefs.todos.find(x=>x.id===id));return}
    if (act === 'toggle-todo') {
      const list = Array.isArray(rt.prefs.todos) ? rt.prefs.todos : [];
      const item = list.find(t => t && t.id === id);
      if (!item) return;
      item.done = !item.done;
      item.doneAt = item.done ? Date.now() : 0;
      await store.saveGlobalPrefs(rt.prefs);
      renderRail();
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      return;
    }
    if (act === 'delete-todo') {
      const old=rt.prefs.todos.find(x=>x.id===id);
      if(!await UQ.controls.confirm('删除这条待办？'))return;
      rt.prefs.todos = (rt.prefs.todos || []).filter(t => t && t.id !== id);
      if(old?.noticeId&&!rt.prefs.todos.some(x=>x.noticeId===old.noticeId)){
        await store.saveGlobalPrefs(rt.prefs);
        delete rt.notices[old.noticeId];await store.saveMeta('notices',rt.notices);
      }
      await store.saveGlobalPrefs(rt.prefs);
      renderRail();
      if (rt.space === 'today') renderTodayView();
      else if (rt.space === 'schedule') renderScheduleView();
      showToast('已删除待办');
      return;
    }
    if (act === 'toggle-override-form') {
      rt.overrideFormOpen = !rt.overrideFormOpen;
      renderScheduleView();
      return;
    }
    if (act === 'save-override') {
      const wk = rt.campus.ttWeek || getActiveWeekNum();
      const action = document.getElementById('ov-action')?.value || 'add';
      const title = (document.getElementById('ov-title')?.value || '').trim();
      const dayIdx = parseInt(document.getElementById('ov-day')?.value || '0', 10);
      const periodIdx = parseInt(document.getElementById('ov-period')?.value || '0', 10);
      const location = (document.getElementById('ov-loc')?.value || '').trim();
      const teacher = (document.getElementById('ov-teacher')?.value || '').trim();
      if (action !== 'cancel' && !title) { showToast('请填写调课或临时课程名称'); return; }
      rt.prefs.customOverrides = Array.isArray(rt.prefs.customOverrides) ? rt.prefs.customOverrides : [];
      rt.prefs.customOverrides.push({
        id: 'ov_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        week: wk, dayIdx, periodIdx, action, title, location, teacher, note: '', createdAt: Date.now()
      });
      rt.overrideFormOpen = false;
      await store.saveGlobalPrefs(rt.prefs);
      refreshNextClassReminderUi();
      renderScheduleView();
      showToast(`已应用到第 ${wk} 周（不修改原固定课表）`);
      return;
    }
    if (act === 'delete-override') {
      rt.prefs.customOverrides = (rt.prefs.customOverrides || []).filter(ov => ov && ov.id !== id);
      await store.saveGlobalPrefs(rt.prefs);
      refreshNextClassReminderUi();
      renderScheduleView();
      showToast('已移除临时调课');
      return;
    }
    if (act === 'run-study-room-rec') {
      await runSmartStudyRoomRecommendation({ silent: false });
      return;
    }
    if (act === 'start-consolidation') {
      await startConsolidationRound(val || '');
      return;
    }
    if (act === 'exit-consolidation') {
      rt.consolidationRoundIds = null;
      rt.consolidationDoneIds.clear();
      rt.pinnedKeepIds.clear();
      renderAll();
      return;
    }
    if (act === 'switch-course-from-exam') {
      closeModal('exam-modal');
      await activateCourse(val, false);
      showToast(`已切换至《${rt.course.courseMeta.title}》`);
      return;
    }
    if (act === 'save-exam-info') {
      const cid = rt.course && rt.course.courseMeta.courseId;
      const date = (document.getElementById('exam-edit-date').value || '').trim();
      const time = (document.getElementById('exam-edit-time').value || '').trim();
      const endTime = (document.getElementById('exam-edit-end').value || '').trim();
      const location = (document.getElementById('exam-edit-loc').value || '').trim();
      if (!date) { showToast('请选择考试日期'); return; }
      rt.prefs.examSchedules = rt.prefs.examSchedules || {};
      rt.prefs.examSchedules[cid] = { date, time, endTime, location };
      await store.saveGlobalPrefs(rt.prefs);
      renderTopbar();
      renderMain(rt.lastRenderedIds);
      renderExamModal();
      showToast('考试日程已保存');
      return;
    }
    if (act === 'clear-exam-info') {
      const cid = rt.course && rt.course.courseMeta.courseId;
      rt.prefs.examSchedules = rt.prefs.examSchedules || {};
      rt.prefs.examSchedules[cid] = { cleared: true };
      await store.saveGlobalPrefs(rt.prefs);
      renderTopbar();
      renderMain(rt.lastRenderedIds);
      renderExamModal();
      showToast('已清除当前课程考试时间显示');
      return;
    }
    if (act === 'enter-space') { enterSpace(val); return; }
    if (act === 'toggle-pin-space' || act === 'set-startup-space') { return; }
    if (act === 'toggle-typing-trail') {
      triggerHaptic('toggle');
      rt.prefs.typingTrailEnabled = !(rt.prefs.typingTrailEnabled !== false);
      el.setAttribute('aria-pressed', String(rt.prefs.typingTrailEnabled));
      pulseToggleStretch(el);
      applyTypingTrailPref();
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'open-focus') { setNavDrawerOpen(false);closeAllModals(); openFocusMode(); return; }
    if (act === 'replay-splash') {
      closeAllModals();
      if (UQ.particles && typeof UQ.particles.playSplash === 'function') {
        UQ.particles.playSplash({ force: true, durationMs: 2150, targetLabel: '正在唤醒 Serenty 学术工作台', dotColor: 'var(--accent)' });
      }
      return;
    }
    if (act === 'portal-cam') {
      rt.portalCamPreset = val;
      if (UQ.hrbustModel) UQ.hrbustModel.setCamera(val);
      document.querySelectorAll('[data-act="portal-cam"]').forEach(b => b.classList.toggle('active', b === el));
      return;
    }
    if (act === 'portal-wire') {
      rt.prefs.modelWireframe = !(rt.prefs.modelWireframe !== false);
      el.classList.toggle('active', rt.prefs.modelWireframe);
      if (UQ.hrbustModel) UQ.hrbustModel.setWireframe(rt.prefs.modelWireframe);
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'portal-reassemble') { if (UQ.hrbustModel) UQ.hrbustModel.reassemble(); return; }
    if (act === 'portal-fullscreen') { toggleStageFullscreen(); return; }
    if (act === 'portal-demo-prompt') { runPortalTyping(val || ''); return; }
    if (act === 'portal-cmd-nav') {
      await executePortalCommand(Number(el.getAttribute('data-idx')));
      return;
    }
    if (act === 'trigger-import-ics') {
      document.getElementById('file-import-ics').click();
      return;
    }
    if (act === 'toggle-add-course-form') {
      rt.campusAddCourseOpen = !rt.campusAddCourseOpen;
      renderCampusModal();
      return;
    }
    if (act === 'save-custom-course') {
      const name = (document.getElementById('gen-tt-name')?.value || '').trim();
      if (!name) { showToast('请输入课程名称'); return; }
      const entry = {
        id: 'manual_' + Date.now(),
        courseName: name,
        location: (document.getElementById('gen-tt-loc')?.value || '').trim(),
        teacher: (document.getElementById('gen-tt-teacher')?.value || '').trim(),
        weekday: parseInt(document.getElementById('gen-tt-day')?.value || '0', 10) || 0,
        periodIdx: parseInt(document.getElementById('gen-tt-period')?.value || '0', 10) || 0,
        weeks: (document.getElementById('gen-tt-weeks')?.value || '1-16周').trim() || '1-16周',
        source: 'manual'
      };
      const clashes=(rt.prefs.customTimetable||[]).filter(x=>x.weekday===entry.weekday&&x.periodIdx===entry.periodIdx&&
        Array.from({length:30},(_,i)=>i+1).some(w=>campus.isActiveInWeek(x.weeks,w)&&campus.isActiveInWeek(entry.weeks,w)));
      if(clashes.some(x=>x.courseName===name&&x.weeks===entry.weeks&&x.location===entry.location)){showToast('这门课程已在课表中');return}
      if(clashes.length&&!await UQ.controls.confirm('该时段与 '+clashes.map(x=>x.courseName).join('、')+' 有重合，仍要添加吗？'))return;
      rt.prefs.customTimetable = (rt.prefs.customTimetable || []).concat([entry]);
      await store.saveGlobalPrefs(rt.prefs);
      rt.campusAddCourseOpen = false;
      renderCampusModal();
      showToast(`已添加课程《${name}》`);
      return;
    }
    if (act === 'delete-custom-course') {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      if (idx >= 0 && Array.isArray(rt.prefs.customTimetable)) {
        const c=rt.prefs.customTimetable[idx];
        if(!c||!await UQ.controls.confirm('从课表中移除《'+(c.courseName||c.title||'未命名')+'》的这条排课？题库和资料会保留。'))return;
        rt.prefs.customTimetable.splice(idx, 1);
        rt.campus.ttSelectedEntry = null;
        await store.saveGlobalPrefs(rt.prefs);
        renderCampusModal();
        showToast('已删除该课程');
      }
      return;
    }
    if (act === 'tt-pick-custom-entry') {
      const ei = parseInt(val, 10);
      const en = (rt.prefs.customTimetable || [])[ei];
      if (en) {
        rt.campus.ttSelectedEntry = { _custom: true, _idx: ei, title: en.courseName, location: en.location, teacher: en.teacher, weekSpec: en.weeks };
        renderCampusModal();
      }
      return;
    }
    if (act === 'clear-custom-timetable') {
      openConfirmModal({
        title: '清空通用课表',
        message: '确定清空本地保存的通用课表吗？清空后需重新添加或导入 .ics。',
        okLabel: '清空课表',
        hold: true,
        onConfirm: async () => {
          rt.prefs.customTimetable = [];
          rt.campus.ttSelectedEntry = null;
          await store.saveGlobalPrefs(rt.prefs);
          renderCampusModal();
          showToast('已清空课表');
        }
      });
      return;
    }
    if (act === 'toggle-add-exam-form') {
      rt.campusAddExamOpen = !rt.campusAddExamOpen;
      renderCampusView();
      return;
    }
    if (act === 'save-custom-exam') {
      const title = (document.getElementById('gen-ex-title')?.value || '').trim();
      const date = (document.getElementById('gen-ex-date')?.value || '').trim();
      if (!title || !date) { showToast('请填写考试科目与日期'); return; }
      const item = {
        id: 'ex_' + Date.now(),
        title,
        date,
        time: (document.getElementById('gen-ex-time')?.value || '').trim(),
        location: (document.getElementById('gen-ex-loc')?.value || '').trim()
      };
      rt.prefs.customExams = (rt.prefs.customExams || []).concat([item]);
      await store.saveGlobalPrefs(rt.prefs);
      rt.campusAddExamOpen = false;
      renderCampusView();
      showToast(`已添加考试《${title}》`);
      return;
    }
    if (act === 'delete-custom-exam') {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      if (idx >= 0 && Array.isArray(rt.prefs.customExams)) {
        rt.prefs.customExams.splice(idx, 1);
        await store.saveGlobalPrefs(rt.prefs);
        renderCampusView();
        showToast('已删除考试日程');
      }
      return;
    }
    if (act === 'switch-course-go-study') {
      closeAllModals();setNavDrawerOpen(false);if(!await activateCourse(val, false))return;
      enterSpace('study');
      return;
    }
    if (act === 'exam-modal-sync-campus') {
      await syncCampusExams({ silent: false });
      return;
    }
    if (act === 'campus-set-tab') {
      const prevTab=rt.campus.activeTab;
      rt.campus.activeTab = val;
      renderCampusModal();
      const host=document.getElementById('campus-view');
      host.querySelector('[data-act="campus-set-tab"][data-val="'+CSS.escape(val)+'"]')?.focus({preventScroll:true});
      if(prevTab!==val)moveWorkspace(host,val==='exams');
      if (val === 'rooms' && !rt.campus.roomFormMeta && rt.campus.loggedIn) initRoomQueryForm();
      if (val === 'eva' && rt.campus.evaPlan.length === 0 && rt.campus.loggedIn) syncCampusEvaList();
      if (val === 'timetable' && !rt.campus.timetable && rt.campus.loggedIn) syncCampusTimetable();
      return;
    }
    if (act === 'campus-open-login') {
      await openCampusLoginModal();
      return;
    }
    if (act === 'campus-refresh-captcha') {
      await loadLoginCaptcha();
      return;
    }
    if (act === 'campus-do-login') {
      const u = (document.getElementById('campus-u')?.value || '').trim();
      const p = document.getElementById('campus-p')?.value || '';
      const c = (document.getElementById('campus-c')?.value || '').trim();
      const remember = !!document.getElementById('campus-remember')?.checked;
      rt.campus.loginUsername = u;
      rt.campus.loginPassword = p;
      rt.campus.loginRemember = remember;
      const errEl = document.getElementById('campus-login-err');
      if (errEl) errEl.textContent = '';
      const btn = document.getElementById('btn-campus-do-login');
      if (btn) { btn.disabled = true; btn.textContent = '正在验证登录…'; }
      try {
        const res = await campus.login(u, p, c);
        if (!res.ok) {
          if (errEl) errEl.textContent = res.message || '登录失败';
          if (res.reason === 'captcha') await loadLoginCaptcha();
          return;
        }
        if (remember) await campus.vaultSet({ username: u, password: p, remember: true });
        else await campus.vaultClear();
        await applySessionInfo(res.session);
        closeModal('campus-login-modal');
        showToast(`登录成功${rt.campus.currentWeek ? `（第 ${rt.campus.currentWeek} 周）` : ''}`);
        const cb = rt.campus.loginAfterCallback;
        rt.campus.loginAfterCallback = null;
        if (rt.space === 'campus') renderCampusView();
        else if (rt.space === 'schedule') renderScheduleView();
        else if (rt.space === 'today') renderTodayView();
        renderRail();
        if (typeof cb === 'function') await cb();
      } catch (err) {
        if (errEl) errEl.textContent = err.message || '网络异常，请确认已连接校园网';
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '登录教务在线'; }
      }
      return;
    }
    if (act === 'campus-logout') {
      await campus.logout();
      rt.campus.loggedIn = false;
      rt.campus.menuUrls = {};
      rt.campus.roomResult = null;
      refreshExamChipDomOnly();
      renderCampusModal();
      showToast('已退出教务在线登录');
      return;
    }
    if (act === 'campus-sync-exams') { await syncCampusExams({ silent: false }); return; }
    if (act === 'campus-sync-tt') {
      const y = document.getElementById('tt-year-sel')?.value || '';
      const t = document.getElementById('tt-term-sel')?.value || '';
      await syncCampusTimetable(y, t);
      return;
    }
    if (act === 'tt-week-step') {
      const delta = parseInt(val, 10) || 0;
      rt.campus.ttWeek = Math.min(26, Math.max(1, (rt.campus.ttWeek || rt.campus.currentWeek || 17) + delta));
      renderCampusModal();
      return;
    }
    if (act === 'tt-week-now') {
      rt.campus.ttWeek = rt.campus.currentWeek || 17;
      renderCampusModal();
      return;
    }
    if (act === 'tt-set-view') {
      rt.campus.ttView = val;
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, val, true);
      setTimeout(() => renderCampusModal(), 200);
      return;
    }
    if (act === 'tt-set-day') { rt.campus.ttDayIdx = parseInt(val, 10) || 0; renderCampusModal(); return; }
    if (act === 'tt-pick-entry') {
      const ei = parseInt(val, 10);
      const list = (rt.campus.timetable && rt.campus.timetable.entries) || [];
      rt.campus.ttSelectedEntry = list[ei] || null;
      renderCampusModal();
      return;
    }
    if (act === 'tt-close-detail') { rt.campus.ttSelectedEntry = null; renderCampusModal(); return; }
    if (act === 'campus-init-rooms') { await initRoomQueryForm(); return; }
    if (act === 'campus-query-rooms') { await runLiveRoomQuery(); return; }
    if (act === 'room-period-filter') {
      rt.campus.roomPeriodFilter = val; renderCampusModal();
      document.querySelector('#schedule-view [data-act=room-period-filter][data-val="'+CSS.escape(val)+'"]')?.focus({preventScroll:true});
      return;
    }
    if (act === 'campus-sync-eva') { await syncCampusEvaList(); return; }
    if (act === 'eva-set-all-exc') {
      (rt.campus.evaPlan || []).forEach(it => { if (it.status !== 'done') it.tier = 'excellent'; });
      renderCampusView();
      showToast('已将全部待评课程设为拟评「优」（科内 11 优 + 2 良非全优）');
      return;
    }
    if (act === 'eva-auto-quota') {
      rt.campus.evaPlan = campus.buildQuotaPlan(rt.campus.evaPlan);
      renderCampusView();
      showToast('已按 25%/50%/25% 参考比例重新分配（未提交）');
      return;
    }
    if (act === 'eva-set-tier') {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      if (rt.campus.evaPlan[idx] && rt.campus.evaPlan[idx].status !== 'done') {
        rt.campus.evaPlan[idx].tier = val;
        const seg = el.closest('.tier-seg');
        if (seg) {
          seg.querySelectorAll('button[data-val]').forEach(b => {
            const tv = b.getAttribute('data-val');
            const clsMap = { excellent: 'on-exc', good: 'on-good', mid: 'on-mid', poor: 'on-poor' };
            b.className = tv === val ? (clsMap[tv] || 'on') : '';
          });
          syncSegThumb(seg, true);
        }
        setTimeout(() => renderCampusModal(), 210);
      }
      return;
    }
    if (act === 'eva-submit-one') {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      openEvaConfirmModal('single', idx);
      return;
    }
    if (act === 'eva-submit-all') { openEvaConfirmModal('all', -1); return; }
    if (act === 'campus-eva-confirm-exec') {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      await executeEvaSubmissions(val === 'single' ? 'single' : 'all', isNaN(idx) ? -1 : idx);
      return;
    }
    if (act === 'campus-bg-minimize') {
      if (rt.campusTask) {
        rt.campusTask.minimized = true;
        const pm = document.getElementById('campus-progress-modal');
        if (pm) pm.classList.remove('open');
        syncBodyLock();
        updateCampusProgressUi();
      }
      return;
    }
    if (act === 'campus-bg-restore') {
      if (rt.campusTask) {
        rt.campusTask.minimized = false;
        const pm = document.getElementById('campus-progress-modal');
        if (pm) pm.classList.add('open');
        syncBodyLock();
        updateCampusProgressUi();
      }
      return;
    }
    if (act === 'campus-task-cancel') {
      const t = rt.campusTask;
      if (t) {
        t.cancelled = true;
        rt.campus.evaBatchAbort = true;
        rt.campusTaskToken++;
        if (t.activeReqId && typeof campus.cancelActiveHttp === 'function') {
          try { campus.cancelActiveHttp(t.activeReqId); } catch (err) {}
        }
        finishCampusTask(t);
        const pm = document.getElementById('campus-progress-modal');
        if (pm) pm.classList.remove('open');
        syncBodyLock();
        showToast('已立即取消当前教务同步');
      }
      return;
    }
    if (act === 'switch-course') {
      if (rt.bookshelfManageMode) return;
      closeModal('bookshelf-modal');
      await activateCourse(val, false);
      showToast(`已切换至《${rt.course.courseMeta.title}》`);
      return;
    }
    if (act === 'switch-tab') {
      const doSwitch = () => {
        stopMockTimer(); rt.mock = null;
        clearAutoNext();
        rt.tab = val; rt.sourceFilter = 'all'; rt.retestRoundIds = null; rt.consolidationRoundIds = null;
        rt.sessionBatchOffset = 0;
        rt.pinnedKeepIds.clear();
        // Per-tab resume breakpoint
        const ids = getFilteredIds();
        const rbt = rt.progress && rt.progress.resumeByTab && rt.progress.resumeByTab[val];
        const found = (rbt && rbt.questionId) ? ids.indexOf(rbt.questionId) : -1;
        if (found >= 0) {
          rt.focusIdx[val] = found;
          rt.listPage = Math.floor(found / rt.LIST_PAGE_SIZE);
        } else {
          if (typeof rt.focusIdx[val] !== 'number' || rt.focusIdx[val] >= ids.length) rt.focusIdx[val] = 0;
          rt.listPage = Math.floor((rt.focusIdx[val] || 0) / rt.LIST_PAGE_SIZE);
        }
        saveResume(ids[rt.focusIdx[val] || 0] || '');
        saveProg(false);
        renderAll(); window.scrollTo(0, 0);
      };
      if (rt.mock && !rt.mock.submitted) {
        openConfirmModal({
          title: '退出模考并切换',
          message: '正在模考中，切换板块将退出未交卷的模考，是否继续？',
          okLabel: '退出并切换',
          onConfirm: doSwitch
        });
        return;
      }
      doSwitch();
      return;
    }
    if (act === 'pick-single') {
      const q = rt.idx.qMap.get(id);
      if (!q) return;
      if (!rt.mock) {
        const rec = rt.progress.records[id];
        if (rec && isAnsweredInCurrentRound(q, rec, rt.tab)) return;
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
        if (rec && isAnsweredInCurrentRound(q, rec, rt.tab)) return;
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
        if (rec && isAnsweredInCurrentRound(q, rec, rt.tab)) return;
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
    if (act === 'replay-tab-egg') {
      e.stopPropagation();
      const targetCid = el.getAttribute('data-course');
      const variant = el.getAttribute('data-variant') === 'grub' ? 'grub' : 'king';
      closeAllModals();
      if (targetCid && (!rt.course || rt.course.courseMeta.courseId !== targetCid)) {
        await activateCourse(targetCid, false);
      }
      checkTabEasterEgg(val, variant);
      return;
    }
    if (act === 'set-font-size') {
      rt.prefs.fontSize = (val === 'compact' || val === 'large') ? val : 'normal';
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, rt.prefs.fontSize, true);
      applyFontSize();
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'set-session-limit') {
      rt.sessionLimit = parseInt(val, 10) === 20 ? 20 : 0;
      rt.sessionBatchOffset = 0;
      rt.focusIdx[rt.tab] = 0;
      rt.listPage = 0;
      if (document.getElementById('filter-modal').classList.contains('open')) renderFilterModal();
      renderAll();
      return;
    }
    if (act === 'next-session-batch') {
      const all = getFilteredIdsFull();
      const nextOff = rt.sessionBatchOffset + 20;
      rt.sessionBatchOffset = nextOff < all.length ? nextOff : 0;
      rt.focusIdx[rt.tab] = 0;
      rt.listPage = 0;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (act === 'toggle-splash') {
      triggerHaptic('toggle');
      rt.prefs.splashEnabled = !(rt.prefs.splashEnabled !== false);
      el.setAttribute('aria-pressed', String(rt.prefs.splashEnabled));
      pulseToggleStretch(el);
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'toggle-particles') {
      triggerHaptic('toggle');
      rt.prefs.particlesEnabled = !(rt.prefs.particlesEnabled !== false);
      el.setAttribute('aria-pressed', String(rt.prefs.particlesEnabled));
      pulseToggleStretch(el);
      applyParticlesPref();
      syncComboEmbers();
      await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'set-exp-mode') {
      clearAutoNext();
      rt.expModeOverride[id] = val;
      const seg = el.closest('.tier-seg');
      const cardEl = el.closest('.q-card');
      if (seg) setSegActiveInPlace(seg, val, true);
      // Swap explanation content immediately (0ms) while preserving .tier-seg DOM so thumb glides smoothly
      if (cardEl && rt.idx) {
        const ids = getFilteredIds();
        const idxNum = ids.indexOf(id);
        if (idxNum >= 0) {
          const wrap = document.createElement('div');
          wrap.innerHTML = renderCard(id, idxNum);
          const freshCard = wrap.firstElementChild;
          if (freshCard) {
            const liveExp = cardEl.querySelector('.exp-body');
            const freshExp = freshCard.querySelector('.exp-body');
            if (liveExp && freshExp) {
              liveExp.className = freshExp.className;
              liveExp.innerHTML = freshExp.innerHTML;
            }
            const liveExpandBtn = cardEl.querySelector('[data-act="expand-list-exp"]');
            const freshExpandBtn = freshCard.querySelector('[data-act="expand-list-exp"]');
            if (liveExpandBtn && !freshExpandBtn && liveExpandBtn.parentElement) {
              liveExpandBtn.parentElement.remove();
            } else if (!liveExpandBtn && freshExpandBtn && liveExp && freshExpandBtn.parentElement) {
              liveExp.insertAdjacentElement('afterend', freshExpandBtn.parentElement.cloneNode(true));
            }
            // Flashcard puts teach-stack directly inside .flash-ans
            const liveFlash = cardEl.querySelector('.flash-ans');
            const freshFlash = freshCard.querySelector('.flash-ans');
            if (liveFlash && freshFlash && !liveExp) {
              const oldStack = liveFlash.querySelector('.teach-stack');
              const newStack = freshFlash.querySelector('.teach-stack');
              if (oldStack && !newStack) oldStack.remove();
              else if (oldStack && newStack) oldStack.replaceWith(newStack);
              else if (!oldStack && newStack) liveFlash.appendChild(newStack);
            }
            return;
          }
        }
      }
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
      const inRetest = !!(rt.retestRoundIds && rt.retestRoundIds.includes(id));
      rec.status = nextMas ? 'mastered' : 'unseen';
      rec.updatedAt = now;
      if (nextMas) {
        rec.mastery = engine.stepMastery(rec.mastery, true);
        rec.answeredRound = getTabRoundInfo(rt.tab).round;
        if (inRetest && rec.inWrongBook) {
          rec.inWrongBook = false; rec.conqueredAt = now; rec.wrongBookUpdatedAt = now; rec.nextReviewAt = 0;
          rt.extinguishingId = id;
          setTimeout(() => { if (rt.extinguishingId === id) rt.extinguishingId = ''; }, 520);
          showToast('重测已掌握！火苗已熄灭，移入「已攻克」');
        }
        rt.sessionStreak = (rt.sessionStreak || 0) + 1;
        recordDailyActivity();
        playFeedbackSound(true);
        if (UQ.particles && rt.prefs.particlesEnabled !== false) UQ.particles.burstOption(el, { isOk: true });
      }
      rt.progress.records[id] = rec;
      if (nextMas && rt.onlyUnseen) rt.pinnedKeepIds.add(id);
      saveProg(true); patchCardInPlace(id);
      const qObj = rt.idx.qMap.get(id);
      const eggTab = (qObj && rt.idx.kindToTab.get(qObj.kind)) || rt.tab;
      const triggeredEgg = nextMas ? checkTabEasterEgg(eggTab, null) : false;
      if (!triggeredEgg && nextMas && rt.prefs.viewMode === 'focus' && rt.prefs.autoNext) {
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
      if (nextW) {
        rec.status = 'wrong';
        rec.conqueredAt = 0;
        rec.mastery = engine.stepMastery(rec.mastery, false);
        rec.answeredRound = getTabRoundInfo(rt.tab).round;
        rec.wrongCount = (rec.wrongCount || 0) + 1;
        rec.lastWrongAt = now;
        rec.nextReviewAt = now + (rt.prefs.cooldownSec || 600) * 1000;
        rec.streak = 0;
        rt.sessionStreak = 0;
        recordDailyActivity();
        playFeedbackSound(false);
      } else if (rec.status === 'wrong') {
        rec.status = 'unseen';
        rec.nextReviewAt = 0;
      }
      rt.progress.records[id] = rec;
      saveProg(true); patchCardInPlace(id);
      if (nextW) {
        const qObj = rt.idx.qMap.get(id);
        checkTabEasterEgg((qObj && rt.idx.kindToTab.get(qObj.kind)) || rt.tab, null);
      }
      return;
    }
    if (act === 'toggle-star') {
      const now = Date.now();
      const rec = merge.normRec(rt.progress.records[id]);
      rec.starred = !rec.starred;
      rec.starredUpdatedAt = now;
      rt.progress.records[id] = rec;
      if (rec.starred && UQ.particles && rt.prefs.particlesEnabled !== false) UQ.particles.burstStar(el);
      saveProg(true);
      if(rt.onlyStarred||!el.closest('.q-card'))patchCardInPlace(id);
      else{
        el.classList.toggle('on-star',rec.starred);
        el.setAttribute('aria-pressed',String(rec.starred));
        const label=el.querySelector('span');if(label)label.textContent=rec.starred?'已星标':'星标';
        updateWorkbenchInPlace(id,rt.lastRenderedIds||getFilteredIds());
      }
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
    if(act==='follow-system'){
      rt.prefs.followSystem=!rt.prefs.followSystem;
      el.setAttribute('aria-pressed',String(rt.prefs.followSystem));
      if(rt.prefs.followSystem){rt.prefs.theme=systemDark.matches?'dark':'light';applyTheme(e);syncThemeChecks()}
      await store.saveGlobalPrefs(rt.prefs);return;
    }
    if (act === 'toggle-theme') {
      rt.prefs.followSystem=false;
      triggerHaptic('toggle');
      rt.prefs.theme = rt.prefs.theme === 'dark' ? 'light' : 'dark';
      if (el.classList.contains('toggle-btn')) {
        el.setAttribute('aria-pressed', String(rt.prefs.theme === 'dark'));
        pulseToggleStretch(el);
      }
      applyTheme(e);syncThemeChecks();await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'set-font-style') {
      rt.prefs.fontStyle = val === 'sans' ? 'sans' : 'serif';
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, rt.prefs.fontStyle, true);
      applyFontStyle(); await store.saveGlobalPrefs(rt.prefs);
      return;
    }
    if (act === 'toggle-sound') {
      triggerHaptic('toggle');
      rt.prefs.soundEnabled = !rt.prefs.soundEnabled;
      el.setAttribute('aria-pressed', String(rt.prefs.soundEnabled));
      pulseToggleStretch(el);
      await store.saveGlobalPrefs(rt.prefs);
      if (rt.prefs.soundEnabled) playFeedbackSound(true);
      return;
    }
    if (act === 'set-default-exp') {
      rt.prefs.defaultExpMode = val; rt.expModeOverride = {};
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, val, true);
      await store.saveGlobalPrefs(rt.prefs); renderAll(); return;
    }
    if (act === 'set-merge-mode') {
      rt.mergeMode = val;
      const seg = el.closest('.tier-seg');
      if (seg) setSegActiveInPlace(seg, val, true);
      return;
    }
    if (act === 'set-group') { rt.groupFilter = val; rt.sourceFilter = 'all'; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-source') { rt.sourceFilter = val; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-topic') { rt.topicFilter = val; rt.focusIdx[rt.tab] = 0; rt.listPage = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'set-wrong-filter') { rt.wrongFilter = val; rt.focusIdx.wrong = 0; renderFilterModal(); renderAll(); return; }
    if (act === 'toggle-unseen') {
      triggerHaptic('toggle');
      rt.onlyUnseen = !rt.onlyUnseen;
      el.setAttribute('aria-pressed', String(rt.onlyUnseen));
      pulseToggleStretch(el);
      rt.pinnedKeepIds.clear(); rt.focusIdx[rt.tab] = 0; renderAll(); return;
    }
    if (act === 'toggle-starred-only') {
      triggerHaptic('toggle');
      rt.onlyStarred = !rt.onlyStarred;
      el.setAttribute('aria-pressed', String(rt.onlyStarred));
      pulseToggleStretch(el);
      rt.focusIdx[rt.tab] = 0; renderAll(); return;
    }
    if (act === 'set-view-mode') { rt.prefs.viewMode = val; await store.saveGlobalPrefs(rt.prefs); renderFilterModal(); renderAll(); return; }
    if (act === 'toggle-pref') {
      triggerHaptic('toggle');
      rt.prefs[val] = !rt.prefs[val];
      el.setAttribute('aria-pressed', String(!!rt.prefs[val]));
      pulseToggleStretch(el);
      await store.saveGlobalPrefs(rt.prefs); renderAll(); return;
    }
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
        delete rt.openClozes[qid];
        delete rt.revealed[qid];
        delete rt.calcStepShown[qid];
        delete rt.multiDraft[qid];
        if (rt.expFoldOpen) delete rt.expFoldOpen[qid];
        delete rt.feedbackById[qid];
        if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
          rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
        }
      });
      rt.focusIdx.wrong = 0;
      renderAll();
      saveProg(false);
      showToast(`已开启本轮重测（${wIds.length} 题，答案已遮挡，答对熄灭火苗）`);
      return;
    }
    if (act === 'exit-retest') { rt.retestRoundIds = null; rt.retestDoneIds.clear(); rt.pinnedKeepIds.clear(); renderAll(); return; }
    if (act === 'clear-wrong') {
      openConfirmModal({
        title: '清空当前错题本',
        message: '确定清空当前课程的待攻克错题本吗？此操作无法撤销。',
        okLabel: '清空错题本',
        hold: true,
        onConfirm: async () => {
          const now = Date.now();
          Object.keys(rt.progress.records).forEach(k => {
            const r = rt.progress.records[k];
            if (r && r.inWrongBook) { r.inWrongBook = false; r.wrongBookUpdatedAt = now; }
          });
          rt.retestRoundIds = null;
          await saveProg(true); renderAll(); showToast('错题本已清空');
        }
      });
      return;
    }
    if (act === 'drill-topic') {
      closeModal('workbench-drawer');
      if (rt.tab === 'wrong') rt.tab = (rt.idx.tabs && rt.idx.tabs[0]) ? rt.idx.tabs[0].id : 'exam';
      rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = val;
      rt.focusIdx[rt.tab] = 0; rt.listPage = 0;
      renderAll(); showToast('已筛选至该薄弱专题');
      return;
    }
    if (act === 'jump-idx') {
      const idx = parseInt(val, 10);
      const fromDrawer = !!(el.closest && el.closest('#workbench-drawer'));
      const fromSheet = !!(el.closest && el.closest('#sheet-modal'));
      if (rt.prefs.viewMode === 'focus') {
        rt.focusIdx[rt.tab] = idx;
      } else {
        rt.activeListIdx[rt.tab] = idx;
        rt.listPage = Math.floor(idx / rt.LIST_PAGE_SIZE);
      }
      syncSheetCurHighlight(idx);
      const finishJump = () => {
        if (fromSheet) closeModal('sheet-modal');
        if (fromDrawer || (fromSheet && wbReturn)) closeModal('workbench-drawer');
        renderAll();
        if (rt.prefs.viewMode === 'focus') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const tid = rt.lastRenderedIds[idx];
          const card = tid ? document.querySelector(`.q-card[data-id="${tid}"]`) : null;
          if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.add('pulse-hi'); setTimeout(() => card.classList.remove('pulse-hi'), 1100); }
        }
      };
      if (fromDrawer || fromSheet) {
        setTimeout(finishJump, 150);
      } else {
        finishJump();
      }
      return;
    }
    if (act === 'jump-next-todo') {
      const ids = rt.lastRenderedIds || [];
      const found = ids.findIndex(qid => getItemDotStatus(qid) === 'todo');
      if (found < 0) { showToast('当前列表已全部完成！'); return; }
      closeModal('sheet-modal');
      closeModal('workbench-drawer');
      if (rt.prefs.viewMode === 'focus') { rt.focusIdx[rt.tab] = found; renderAll(); }
      else {
        rt.activeListIdx[rt.tab] = found;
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
    if (act === 'open-cheat-kw') { pushRecentSearch(val); rt.cheatHighlight = val; closeModal('search-modal'); openModal('cheat-modal'); return; }
    if (act === 'jump-search-q') {
      pushRecentSearch(rt.searchKw);
      const targetCid = el.getAttribute('data-cid') || '';
      if (targetCid && (!rt.course || rt.course.courseMeta.courseId !== targetCid)) {
        await activateCourse(targetCid, false);
      }
      const q = rt.idx && rt.idx.qMap.get(id);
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
          const obj = JSON.parse(stripJsonFences(picked.text));
          await importBackupOrProgressObj(obj);
        } catch (err) { showToast('备份解析失败：' + (err.message || String(err))); }
        return;
      }
      document.getElementById('file-import-prog').click();
      return;
    }
    if(act==='restore-previous'){
      const snap=await store.loadMeta('before_restore');
      if(!snap){showToast('尚无导入前快照');return}
      if(await UQ.controls.confirm('用上次导入前的快照恢复已有记录？新增加的课程会保留。')){
        const mode=rt.mergeMode;rt.mergeMode='replace';
        try{await importBackupOrProgressObj(snap)}finally{rt.mergeMode=mode}
      }
      return;
    }
    if (act === 'restore-auto-backup') {
      if (!UQ.updater || typeof UQ.updater.loadAutoPreUpdateBackup !== 'function') return;
      try {
        const snap = await UQ.updater.loadAutoPreUpdateBackup(store);
        if (!snap) { showToast('未找到本机自动备份快照'); return; }
        await importBackupOrProgressObj(snap);
      } catch (err) { showToast('恢复快照失败：' + (err.message || String(err))); }
      return;
    }
    if (act === 'choose-data-dir' || act === 'reset-data-dir') {
      const br = store.getBridge && store.getBridge();
      if (!br) return;
      try {
        await flushSaveProgNow();await store.retryWrites();
        const res = act === 'choose-data-dir' ? await br.chooseDataDir() : await br.resetDataDir();
        if (!res) return;
        cachedStudy.clear();rt.courseSearchCache.clear();store.resetRuntimeCachesForDirChange(res);
        rt.course=null;rt.progress=null;rt.idx=null;++courseEpoch;
        rt.gradesArchive=grades.normArchive(await store.loadGradesArchive());
        rt.coursePatches=await store.loadCoursePatches()||{};
        rt.courseVariants=await store.loadCourseVariants()||{};
        rt.prefs = await store.loadGlobalPrefs();
    rt.notices=Object.assign(Object.create(null),await store.loadMeta('notices')||{});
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
      if (!rt.course) return;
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
    if (act === 'check-app-update') {
      if (UQ.updater) {
        const st = await UQ.updater.check({ silent: false, store, rt });
        if (st.status === 'up_to_date') showToast('当前已是最新版本');
        else if (st.status === 'available') showToast(`发现新版本 v${st.remoteVersion}`);
        else if (st.status === 'unsupported') showToast('单文件网页请点「发布页」获取新版');
        else if (st.status === 'error') showToast(st.errorMessage || '检查更新失败');
      }
      return;
    }
    if (act === 'start-app-update') {
      if (UQ.updater) {
        await UQ.updater.startUpdate({ store, rt, flushSave: flushSaveProgNow });
      }
      return;
    }
    if (act === 'install-ready-apk') {
      if (UQ.updater) await UQ.updater.installReadyApk();
      return;
    }
    if (act === 'cancel-app-update') {
      if (UQ.updater) {
        UQ.updater.cancelUpdate();
        showToast('已取消更新下载');
      }
      return;
    }
    if (act === 'skip-app-update') {
      if (UQ.updater) {
        await UQ.updater.skipCurrentRemote(store, rt);
        showToast('已跳过此版本提醒');
      }
      return;
    }
    if (act === 'open-update-perm') {
      if (UQ.updater) UQ.updater.openPermissionSettings();
      return;
    }
    if (act === 'open-release-page') {
      if (UQ.updater) await UQ.updater.openReleasePage();
      return;
    }
    if (act === 'export-full-backup') {
      if (UQ.updater) {
        await flushSaveProgNow();
        const payload = await UQ.updater.buildFullBackupPayload(store, rt);
        const dayStr = new Date().toISOString().slice(0, 10);
        const ok = await downloadFile(`Serenty_FullBackup_${dayStr}.json`, JSON.stringify(payload, null, 2));
        showToast(ok ? '已导出整机备份 JSON' : '已取消保存');
      }
      return;
    }
    if (act === 'reset-all-progress') {
      if (!rt.course) return;
      openConfirmModal({
        title: '清空课程全部进度',
        message: `确定清空《${esc(rt.course.courseMeta.title)}》的全部作答记录与错题本并全面换序吗？`,
        okLabel: '清空进度',
        hold: true,
        onConfirm: async () => {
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
          rt.retestRoundIds = null; rt.feedbackById = {}; rt.lastUndo = null;
          await saveProg(false); closeModal('settings-modal'); renderAll();
          showToast('已清空进度并全面打乱题序');
        }
      });
      return;
    }
  });

  document.addEventListener('click', function (e) {
    if (rt.space === 'portal' && rt.portalExpanded && !e.target.closest('#portal-capsule')) {
      rt.portalExpanded = false;
      updatePortalDropdown();
    }
  });

  // Focus Astrolabe button bindings
  const focusToggleBtn = document.getElementById('focus-toggle-btn');
  let focusEnd=0;
  function refreshFocusCountdown(){
    if(!rt.focusRunning)return;
    rt.focusSec=Math.max(0,Math.ceil((focusEnd-Date.now())/1000));updateFocusTimerDom();
    if(!rt.focusSec){
      clearInterval(focusInterval);focusInterval=null;rt.focusRunning=false;
      focusToggleBtn.textContent='重新开始';
    }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshFocusCountdown()});
  if(focusToggleBtn)focusToggleBtn.addEventListener('click',()=>{
    if(rt.focusRunning){
      refreshFocusCountdown();clearInterval(focusInterval);focusInterval=null;rt.focusRunning=false;
      focusToggleBtn.textContent=rt.focusSec?'继续专注':'重新开始';return;
    }
    if(!rt.focusSec)rt.focusSec=25*60;
    focusEnd=Date.now()+rt.focusSec*1000;rt.focusRunning=true;
    focusToggleBtn.textContent='暂停';refreshFocusCountdown();
    focusInterval=setInterval(refreshFocusCountdown,500);
  });
  const focusResetBtn = document.getElementById('focus-reset-btn');
  if (focusResetBtn) focusResetBtn.addEventListener('click', () => {
    if (focusInterval) { clearInterval(focusInterval); focusInterval = null; }
    rt.focusRunning = false; rt.focusSec = 25 * 60; updateFocusTimerDom();
    if (focusToggleBtn) focusToggleBtn.textContent = '开始专注';
  });
  const focusCloseBtn = document.getElementById('focus-close-btn');
  if (focusCloseBtn) focusCloseBtn.addEventListener('click', closeFocusMode);

  async function startConsolidationRound(courseId) {
    const cid = courseId || (rt.course && rt.course.courseMeta && rt.course.courseMeta.courseId) || '';
    if (cid && (!rt.course || rt.course.courseMeta.courseId !== cid)) {
      if(!await activateCourse(cid, false))return;
    }
    if (!rt.idx || !rt.progress) return;
    const dueIds = dueFor(rt.idx,rt.progress,rt.course?.courseMeta.courseId);
    if (dueIds.length === 0) {
      showToast('当前没有到期的巩固题目');
      return;
    }
    rt.tab = 'wrong';
    rt.retestRoundIds = null;
    rt.consolidationRoundIds = engine.shuffleArr(dueIds);
    rt.consolidationDoneIds.clear();
    rt.pinnedKeepIds.clear();
    rt.consolidationRoundIds.forEach(qid => {
      delete rt.openClozes[qid];
      delete rt.revealed[qid];
      delete rt.calcStepShown[qid];
      delete rt.multiDraft[qid];
      delete rt.feedbackById[qid];
      const q = rt.idx.qMap.get(qid);
      const rec = rt.progress.records[qid];
      // The current round is transient. Keep the last recorded answer until submission.
      if (q && (q.kind === 'single' || q.kind === 'multi') && q.allowOptionShuffle !== false) {
        rt.progress.optOrder[qid] = engine.shuffleDifferent(engine.getOptOrder(q, rt.progress));
      }
    });
    rt.focusIdx.wrong = 0;
    enterSpace('study');
    showToast(`已开启跨天巩固（${dueIds.length} 题 · 答对推进 1→3→7→15 天）`);
  }

  // Stop 3D canvas animation when tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (UQ.hrbustModel) UQ.hrbustModel.stop(); }
    else if (rt.focusOpen && rt.focusVisualMode === 'model') applyFocusVisualMode('model');
  });

  // Clicking nav drawer mask closes drawer
  const navMaskEl = document.getElementById('nav-drawer-mask');
  if (navMaskEl) navMaskEl.addEventListener('click', () => setNavDrawerOpen(false));

  // Live input listeners for Safe Delete, AI Prompt Generator & Portal Command Capsule
  document.addEventListener('input', function (e) {
    if(e.isComposing||document.querySelector('dialog[open]'))return;
    const tid = e.target && e.target.id;
    if (tid === 'portal-cmd-input') {
      clearInterval(portalTypingTimer);
      portalTypingTimer = null;
      rt.portalQuery = e.target.value;
      rt.portalActiveIdx = 0;
      rt.portalExpanded = rt.portalQuery.trim().length > 0;
      updatePortalDropdown();
      return;
    }
    if (tid === 'pref-school-name') {
      rt.prefs.schoolName = e.target.value.trim().slice(0, 40);
      store.saveGlobalPrefs(rt.prefs);
      refreshPortalStatusOnly();
      return;
    }
    if (tid === 'delete-confirm-input') {
      updateDeleteModalState();
      return;
    }
    if (tid === 'prompt-title' || tid === 'prompt-exam-date' || tid === 'prompt-exam-time' || tid === 'prompt-exam-loc') {
      const map = { 'prompt-title': 'title', 'prompt-exam-date': 'examDate', 'prompt-exam-time': 'examTime', 'prompt-exam-loc': 'examLoc' };
      rt.promptDraft[map[tid]] = e.target.value;
      const pre = document.getElementById('prompt-preview-pre');
      if (pre) pre.textContent = buildAiCoursePrompt(rt.promptDraft);
      return;
    }
    if (e.target && e.target.classList && e.target.classList.contains('eva-comment-ta')) {
      const idx = parseInt(e.target.getAttribute('data-idx'), 10);
      const ci = parseInt(e.target.getAttribute('data-ci'), 10);
      if (rt.campus.evaPlan[idx] && ci >= 0 && ci < 4) {
        if (!Array.isArray(rt.campus.evaPlan[idx].comments)) rt.campus.evaPlan[idx].comments = ['', '', '', ''];
        rt.campus.evaPlan[idx].comments[ci] = e.target.value;
      }
    }
  });

  // Live change listeners for campus timetable & cascading classroom selects
  document.addEventListener('change', function (e) {
    const t = e.target;
    if (!t) return;
    if (t.classList && t.classList.contains('room-sel')) {
      const name = t.getAttribute('data-name');
      const role = t.getAttribute('data-role');
      resetLiveRooms();
      rt.campus.roomSelections[name] = t.value;
      if (role === 'area' || role === 'building') {
        cascadeRoomForm();
      }
      return;
    }
    if (t.id === 'tt-year-sel' || t.id === 'tt-term-sel') {
      const y = document.getElementById('tt-year-sel')?.value || '';
      const tm = document.getElementById('tt-term-sel')?.value || '';
      syncCampusTimetable(y, tm);
    }
  });

  // File Inputs
  document.getElementById('file-import-ics').addEventListener('change', async function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const txt = await f.text();
      const res = campus.parseIcsTimetable(txt);
      if (!res.entries.length) throw new Error('未识别到可导入的课程条目');
      rt.prefs.customTimetable = res.entries;
      rt.campus.ttWeek = 1;
      await store.saveGlobalPrefs(rt.prefs);
      renderCampusView();
      showToast(`已导入 ${res.entries.length} 条课表记录${res.skippedCount ? `（跳过 ${res.skippedCount} 条）` : ''}`);
    } catch (err) {
      showToast('导入 .ics 失败：' + (err.message || String(err)));
    }
    e.target.value = '';
  });

  // Portal Command Form submit + arrow/Enter navigation (IME-safe)
  document.addEventListener('submit', async function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('ai-tutor-ask-form')) {
      e.preventDefault();
      if (imeComposing) return;
      const qid = e.target.getAttribute('data-ai-ask-for');
      const inp = e.target.querySelector('.ai-tutor-input');
      const txt = (inp && inp.value || '').trim();
      if (!qid || !txt || rt.aiTutorByQid[qid]?.loading) return;
      inp.value = '';
      await runAiTutorStep(qid, 3, txt);
      return;
    }
    const fid = e.target && e.target.id;
    if (fid === 'today-todo-form') {
      e.preventDefault();
      if (imeComposing) return;
      const inp = document.getElementById('today-todo-input');
      const title = (inp && inp.value || '').trim();
      if (!title) return;
      const now = today.getNowDate();
      const pad = n => String(n).padStart(2, '0');
      const dueDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      rt.prefs.todos = Array.isArray(rt.prefs.todos) ? rt.prefs.todos : [];
      rt.prefs.todos.unshift({
        id: 'td_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title, dueDate, dueTime: '23:59', courseName: '', done: false, doneAt: 0, createdAt: Date.now()
      });
      await store.saveGlobalPrefs(rt.prefs);
      renderRail();
      renderTodayView();
      showToast('已添加今日待办');
      return;
    }
    if (fid === 'schedule-todo-form') {
      e.preventDefault();
      if (imeComposing) return;
      const title = (document.getElementById('sched-todo-title')?.value || '').trim();
      const dueDate = (document.getElementById('sched-todo-date')?.value || '').trim();
      const dueTime = (document.getElementById('sched-todo-time')?.value || '').trim();
      const courseName = (document.getElementById('sched-todo-course')?.value || '').trim();
      if (!title) { showToast('请输入任务标题'); return; }
      rt.prefs.todos = Array.isArray(rt.prefs.todos) ? rt.prefs.todos : [];
      rt.prefs.todos.unshift({
        id: 'td_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title, dueDate, dueTime, courseName, done: false, doneAt: 0, createdAt: Date.now()
      });
      await store.saveGlobalPrefs(rt.prefs);
      renderRail();
      renderScheduleView();
      showToast('已添加待办 DDL');
      return;
    }
    if (fid === 'portal-cmd-form') {
      e.preventDefault();
      if (imeComposing) return;
      executePortalCommand(rt.portalActiveIdx || 0);
      return;
    }
    if (fid === 'global-search-form') {
      e.preventDefault();
      if (imeComposing) return;
      const inp = document.getElementById('global-search-input');
      if (inp) {
        if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
        rt.searchKw = inp.value;
        renderSearchModal();
      }
      const firstHit = document.querySelector('#search-results .search-hit');
      if (firstHit) firstHit.click();
    }
  });

  document.addEventListener('keydown', function (e) {
    if(document.querySelector('.ui-panel[open]'))return;
    const tid = e.target && e.target.id;
    if (tid === 'portal-cmd-input') {
      if (e.isComposing || imeComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const p = parsePortalIntent(rt.portalQuery);
        if (!p.items.length) return;
        e.preventDefault();
        rt.portalExpanded = true;
        rt.portalActiveIdx = ((rt.portalActiveIdx || 0) + (e.key === 'ArrowDown' ? 1 : -1) + p.items.length) % p.items.length;
        updatePortalDropdown();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        executePortalCommand(rt.portalActiveIdx || 0);
        return;
      }
    }
    if (tid === 'global-search-input' && e.key === 'Enter') {
      if (e.isComposing || imeComposing) return;
      e.preventDefault();
      if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
      rt.searchKw = e.target.value;
      renderSearchModal();
      const firstHit = document.querySelector('#search-results .search-hit');
      if (firstHit) firstHit.click();
    }
  });

  // Jelly brand logo hover & press bounce delegation (phase-tear lockup handles its own canvas FX)
  document.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'mouse') return;
    const j = e.target.closest && e.target.closest('[data-jelly-logo]');
    if (j && !j.classList.contains('brand-tear-wrap')) playJellyBounce(j, true);
  }, true);
  document.addEventListener('pointerdown', function (e) {
    const j = e.target.closest && e.target.closest('[data-jelly-logo]');
    if (j && !j.classList.contains('brand-tear-wrap')) {
      triggerHaptic('jelly');
      playJellyBounce(j, false);
    }
  }, true);
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      syncRailBodyClasses();
      syncAllSegThumbs(document, false);
      const wbBtn = document.getElementById('st-wb-toggle-btn');
      if (wbBtn) wbBtn.style.display = window.innerWidth >= 1024 ? '' : 'none';
      if (portalBrandTear) portalBrandTear.rebuild();
      if (aboutBrandTear) aboutBrandTear.rebuild();
    });
  }, { passive: true });

  // Wake up idle zen exit pill on user activity
  ['pointermove', 'touchstart', 'scroll'].forEach(ev => {
    window.addEventListener(ev, () => { if (rt.zenMode) pokeZenExitPill(); }, { passive: true });
  });

  // Left-swipe inside any .drawer-left (#workbench-drawer & #bookshelf-modal) tracks finger & closes smoothly
  (function bindDrawerSwipe() {
    document.querySelectorAll('.modal-mask.drawer-left').forEach(drawer => {
      const box = drawer.querySelector('.modal-box');
      if (!box) return;
      let x0 = 0, y0 = 0, t0 = 0, lastDx = 0, tracking = false, lockedAxis = '';
      const resetInline = () => {
        box.style.transition = '';
        box.style.transform = '';
        drawer.style.background = '';
      };
      box.addEventListener('touchstart', (e) => {
        if (drawer === wbPanel && rt.prefs.viewMode === 'list') return;
        if (!drawer.classList.contains('open') || !e.touches || e.touches.length !== 1) return;
        const tgt = e.target;
        if (tgt && tgt.closest && tgt.closest('input, textarea, select, [contenteditable="true"]')) return;
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
        t0 = performance.now();
        lastDx = 0;
        lockedAxis = '';
        tracking = true;
      }, { passive: true });
      box.addEventListener('touchmove', (e) => {
        if (!tracking || !e.touches || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - x0;
        const dy = e.touches[0].clientY - y0;
        if (!lockedAxis) {
          if (Math.hypot(dx, dy) < 10) return;
          if (Math.abs(dy) >= Math.abs(dx) * 0.85) { tracking = false; return; }
          lockedAxis = 'x';
        }
        if (dx < 0) {
          lastDx = dx;
          box.style.transition = 'none';
          box.style.transform = `translate3d(${dx}px, 0, 0)`;
          const ratio = Math.max(0.25, 1 - Math.abs(dx) / Math.max(200, box.offsetWidth || 320));
          drawer.style.background = `rgba(18, 17, 15, ${(0.42 * ratio).toFixed(3)})`;
        } else {
          lastDx = 0;
          box.style.transform = '';
          drawer.style.background = '';
        }
      }, { passive: true });
      const endSwipe = (e) => {
        if (!tracking) return;
        tracking = false;
        const touch = e.changedTouches && e.changedTouches[0];
        const dx = touch ? (touch.clientX - x0) : lastDx;
        const dy = touch ? (touch.clientY - y0) : 0;
        const dt = Math.max(1, performance.now() - t0);
        const vx = dx / dt;
        const shouldClose = lockedAxis !== 'y' && Math.abs(dx) > Math.abs(dy) * 1.15 && (dx < -54 || (dx < -28 && vx < -0.35));
        resetInline();
        if (shouldClose) closeModal(drawer.id);
      };
      box.addEventListener('touchend', endSwipe, { passive: true });
      box.addEventListener('touchcancel', () => { tracking = false; resetInline(); }, { passive: true });
    });
  })();

  // Track conquered fold open state across re-renders
  document.addEventListener('toggle', function (e) {
    if (e.target && e.target.id === 'conquered-fold') rt.conqueredFoldOpen = !!e.target.open;
  }, true);

  // Settings modal scroll-spy updates the sticky 3-segment anchor bar without fighting click-jumps
  (function bindSettingsScrollSpy() {
    const body = document.getElementById('settings-body');
    if (!body) return;
    let spyRaf = 0;
    const unlockSpy = cancelSettingsScroll;
    body.addEventListener('wheel', unlockSpy, { passive: true });
    body.addEventListener('touchstart', unlockSpy, { passive: true });
    body.addEventListener('pointerdown', unlockSpy, { passive: true });
    body.addEventListener('keydown', e => {
      if (['PageUp','PageDown','ArrowUp','ArrowDown','Home','End',' '].includes(e.key)) unlockSpy();
    });
    body.addEventListener('scroll', () => {
      if (compactSettings.matches || settingsScrollFrame) return;
      if (spyRaf) return;
      spyRaf = requestAnimationFrame(() => {
        spyRaf = 0;
        if (compactSettings.matches || settingsScrollFrame) return;
        const seg = document.getElementById('seg-settings-anchor');
        if (!seg) return;
        const ids = ['set-sec-pref', 'set-sec-ai', 'set-sec-motion', 'set-sec-data'];
        let activeId = ids[0];
        if (body.scrollTop + body.clientHeight >= body.scrollHeight - 12) {
          activeId = ids[ids.length - 1];
        } else {
          const bodyRect = body.getBoundingClientRect();
          const anchorBar = body.querySelector('.settings-anchor-bar');
          const threshold = (anchorBar ? anchorBar.offsetHeight : 48) + 14;
          for (let i = 0; i < ids.length; i++) {
            const sec = document.getElementById(ids[i]);
            if (sec && (sec.getBoundingClientRect().top - bodyRect.top) <= threshold) activeId = ids[i];
          }
        }
        if (seg.dataset.activeSec !== activeId) {
          seg.dataset.activeSec = activeId;
          setSegActiveInPlace(seg, activeId, true);
        }
      });
    }, { passive: true });
  })();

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
      const obj = JSON.parse(stripJsonFences(await f.text()));
      await importBackupOrProgressObj(obj);
    } catch (err) { showToast('备份解析失败：' + err.message); }
    e.target.value = '';
  });
  const docInp = document.getElementById('file-import-doc');
  if (docInp) {
    docInp.addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        let text = '';
        if (/\.docx$/i.test(f.name)) {
          text = await courseBuilder.extractDocxTextFromArrayBuffer(await f.arrayBuffer());
        } else {
          text = await f.text();
        }
        const target = docInp.dataset.target === 'chunk' ? 'chunk' : 'raw';
        if (target === 'chunk') {
          rt.cbChunkSource = text;
          rt.bookshelfTab = 'chunk';
          if (!rt.cbTitle) rt.cbTitle = f.name.replace(/\.[^.]+$/, '');
        } else {
          rt.cbRawDraft = text;
          rt.bookshelfTab = 'raw';
          if (!rt.cbTitle) rt.cbTitle = f.name.replace(/\.[^.]+$/, '');
          rt.cbRawPreview = courseBuilder.parseRawQuizText(text, { title: rt.cbTitle || '离线速导课程' });
        }
        renderBookshelfModal();
        showToast(`已读取《${f.name}》（${text.length} 字）`);
      } catch (err) {
        showToast('读取失败：' + (err && err.message ? err.message : err));
      }
      e.target.value = '';
    });
  }

  // Drag & Drop Course Pack or Backup JSON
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
        const rawTxt = await f.text();
        try {
          const parsed = JSON.parse(stripJsonFences(rawTxt));
          if (parsed && (parsed.format === 'serenty-full-backup-v1' || (parsed.records && !parsed.courseMeta))) {
            await importBackupOrProgressObj(parsed);
            return;
          }
        } catch (err) {}
        openModal('bookshelf-modal');
        await importCourseJsonText(rawTxt);
      } else if (f) {
        showToast('支持拖入 *.course.json 课程包或整机备份 JSON');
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
    if(e.isComposing||document.querySelector('dialog[open]'))return;
    if(e.target.matches?.('.v3-subtab[role=tab],.shelf-modes button') && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      const items=[...e.target.parentElement.querySelectorAll('button')],n=items.length;
      const idx=e.key==='Home'?0:e.key==='End'?n-1:(items.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)+n)%n;
      e.preventDefault();items[idx].focus();items[idx].click();return;
    }
    if (e.key === 'F11') {
      e.preventDefault();
      const br = store.getBridge && store.getBridge();
      if (br && typeof br.toggleFullscreen === 'function') {
        br.toggleFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      }
      return;
    }
    if (e.key === 'Escape') {
      if (listDrag?.drag || sheetReturn || rt.navDrawerOpen || railGesture?.drag) {handleBack();return}
      if(!rt.portalStageFullscreen && !rt.focusOpen && !rt.zenMode && !document.querySelector('.modal-mask.open,.lb-mask.open') && !e.target.closest?.('input,select,textarea,[contenteditable]')){
        goBackSpace();return;
      }
      if (rt.portalStageFullscreen) { toggleStageFullscreen(false); return; }
      if (rt.focusOpen) { closeFocusMode(); return; }
      if (rt.zenMode && rt.space === 'study' && !document.querySelector('.modal-mask.open, .lb-mask.open')) {
        rt.zenMode = false; applyZen(); return;
      }
      if (!settingsBack()) closeAllModals(); return;
    }
    if(e.isComposing||document.querySelector('dialog[open]'))return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (rt.space === 'study' && rt.lastUndo && !document.querySelector('.modal-mask.open, .lb-mask.open')) {
        e.preventDefault();
        undoLastAnswer();
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (rt.space === 'today' || rt.space === 'schedule' || rt.space === 'grades' || rt.space === 'campus') {
        openModal('search-modal');
      } else {
        openModal('search-modal');
      }
      return;
    }
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (rt.space !== 'study') return;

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
      const q = rt.idx.qMap.get(qid);
      const rec = (rt.progress.records || {})[qid];
      const answered = !!(rec && q && isAnsweredInCurrentRound(q, rec, rt.tab));
      if (!answered) {
        if (k === '1' || k === 'y') { const b = card.querySelector('.j-btn.is-t'); if (b) { e.preventDefault(); b.click(); } return; }
        if (k === '2' || k === 'n') { const b = card.querySelector('.j-btn.is-f'); if (b) { e.preventDefault(); b.click(); } return; }
      } else if ((e.key === ' ' || e.key === 'Enter') && rt.prefs.viewMode === 'focus' && !rt.mock) {
        e.preventDefault(); stepFocus(1); return;
      }
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
    } else if (kind === 'single' || kind === 'multi') {
      const q = rt.idx.qMap.get(qid);
      const rec = (rt.progress.records || {})[qid];
      const answered = !!(rec && q && isAnsweredInCurrentRound(q, rec, rt.tab));
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
      const map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7, 'a': 0, 'b': 1, 'c': 2, 'd': 3, 'f': 5 };
      if (k in map) {
        const opts = card.querySelectorAll('.opt-btn');
        if (opts[map[k]]) { e.preventDefault(); opts[map[k]].click(); }
        return;
      }
      if (e.key === 'Enter') {
        const sub = card.querySelector('[data-act="submit-multi"]:not(:disabled)');
        if (sub) { e.preventDefault(); sub.click(); return; }
        if (answered && rt.prefs.viewMode === 'focus' && !rt.mock) { e.preventDefault(); stepFocus(1); return; }
      }
      if (e.key === ' ' && answered && rt.prefs.viewMode === 'focus' && !rt.mock) {
        e.preventDefault(); stepFocus(1); return;
      }
    } else {
      if (k === 'n') { const b = card.querySelector('[data-act="edit-note"]'); if (b) { e.preventDefault(); b.click(); } return; }
      const actBtn = card.querySelector('[data-act="toggle-reveal"]:not(.btn-soft), [data-act="calc-next-step"], [data-act="toggle-all-blanks"]');
      if (e.key === ' ') {
        const revealBtn = card.querySelector('[data-act="toggle-reveal"], [data-act="toggle-all-blanks"], [data-act="calc-next-step"], [data-act="reveal-clozes"]');
        if (revealBtn) { e.preventDefault(); revealBtn.click(); return; }
      }
      if (e.key === 'Enter' && !actBtn && rt.prefs.viewMode === 'focus' && !rt.mock) {
        e.preventDefault(); stepFocus(1); return;
      }
    }
  });

  function handleBack() {
    if(listDrag?.drag){endListDrag();return true}
    if(railGesture?.drag){endRailDrag();return true}
    if(document.querySelector('.course-pop')){
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true;
    }
    const dlg=Array.from(document.querySelectorAll('dialog[open]')).pop();if(dlg){if(dlg.dispatchEvent(new Event('cancel',{cancelable:true})))dlg.close();return true}
    if (UQ.particles && UQ.particles.hasActiveOverlay()) {
      UQ.particles.closeActiveOverlay();
      return true;
    }
    if (rt.portalStageFullscreen) { toggleStageFullscreen(false); return true; }
    if (rt.focusOpen) { closeFocusMode(); return true; }
    const progModal = document.getElementById('campus-progress-modal');
    if (progModal && progModal.classList.contains('open') && rt.campusTask) {
      rt.campusTask.minimized = true;
      progModal.classList.remove('open');
      syncBodyLock();
      updateCampusProgressUi();
      return true;
    }
    const loginModal = document.getElementById('campus-login-modal');
    if (loginModal && loginModal.classList.contains('open')) { closeModal('campus-login-modal'); return true; }
    const evaConfirm = document.getElementById('campus-eva-confirm-modal');
    if (evaConfirm && evaConfirm.classList.contains('open')) { closeModal('campus-eva-confirm-modal'); return true; }
    const wbDrawer = document.getElementById('workbench-drawer');
    if (sheetReturn) { closeModal('sheet-modal'); return true; }
    if (wbDrawer && wbDrawer.classList.contains('open')) { closeModal('workbench-drawer'); return true; }
    const anyModal = document.querySelector('.modal-mask.open, .lb-mask.open');
    if (anyModal) { if (!settingsBack()) closeAllModals(); return true; }
    if (rt.navDrawerOpen) { setNavDrawerOpen(false); return true; }
    if (rt.space === 'study' && rt.zenMode) { rt.zenMode = false; applyZen(); return true; }
    return goBackSpace();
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
    applyFontSize,
    handleBack,
    checkChoiceEasterEgg,
    checkTabEasterEgg,
    replayEasterEgg: () => checkChoiceEasterEgg(true),
    getChoiceProgressStats,
    getTabProgressStats,
    getCourseExamInfo,
    formatExamDisplay,
    buildAiCoursePrompt,
    buildAskAiText,
    buildPlainQuestionText,
    getAskCopyMode,
    startConsolidationRound,
    refreshNextClassReminderUi,
    runSmartStudyRoomRecommendation,
    setNavDrawerOpen,
    toggleRailOrDrawer,
    applyFocusVisualMode,
    stripJsonFences,
    openDeleteCourseModal,
    restoreDeletedCourse,
    recordDailyActivity,
    enterSpace,
    setStartupSpace,
    setCampusMode,
    executePortalCommand,
    parsePortalIntent,
    playJellyBounce,
    computeDailyStudyTarget,
    exportCoursePack,
    openFocusMode,
    closeFocusMode,
    toggleStageFullscreen,
    getModelStats: () => (UQ.hrbustModel ? UQ.hrbustModel.getStats() : null),
    getTypingTrailStats: () => (UQ.typingTrail ? UQ.typingTrail.getStats() : null),
    getSplashLayout: () => (UQ.particles && UQ.particles.getLastSplashLayout ? UQ.particles.getLastSplashLayout() : null),
    getBrandTearState: () => (portalBrandTear ? portalBrandTear.getState() : null),
    getAmbientState: () => (UQ.particles && UQ.particles.ambientBackdrop ? UQ.particles.ambientBackdrop.getState() : null),
    getPaperBurnMetrics: () => (UQ.particles && UQ.particles.getPaperBurnMetrics ? UQ.particles.getPaperBurnMetrics() : null),
    syncAllSegThumbs,
    openCampusModal: (tab) => { enterSpace('campus', { tab }); },
    getCampusState: () => rt.campus,
    refreshExamChipDomOnly,
    syncCampusExams,
    syncCampusTimetable,
    initRoomQueryForm,
    runLiveRoomQuery,
    syncCampusEvaList,
    getConqueredWrongIds: (fk) => engine.getConqueredWrongIds(rt.idx, rt.progress, fk || 'all'),
    getDotMeta,
    openConfirmModal,
    advanceTabRound,
    getTabRoundInfo,
    undoLastAnswer,
    buildPrintWrongbook,
    buildPrintA4RescueSheet,
    buildWrongbookMarkdown,
    importBackupOrProgressObj,
    syncCampusGrades,
    openEditQuestionModal,
    getGradesArchive: () => rt.gradesArchive,
    setGradesArchive: async (a) => { rt.gradesArchive = grades.normArchive(a); await saveGradesArchiveNow(); if (rt.space === 'grades') renderGradesView(); if (rt.space === 'today') renderTodayView(); },
    getCoursePatches: () => rt.coursePatches,
    setCoursePatches: async (p) => { rt.coursePatches = p || {}; await store.saveCoursePatches(rt.coursePatches); },
    getCourseVariants: () => rt.courseVariants,
    setCourseVariants: async (v) => { rt.courseVariants = v || {}; await store.saveCourseVariants(rt.courseVariants); if (rt.course) await activateCourse(rt.course.courseMeta.courseId, false); },
    setAiMockTransport: (adapter) => { if (aiClient) aiClient.setMockTransport(adapter); },
    saveAiConfig: async (cfg) => { rt.aiCfg = publicAiConfig(await aiClient.saveConfig(cfg)); renderAll(); if (rt.space === 'today') renderTodayView(); return rt.aiCfg; },
    clearAiKey: async () => { rt.aiCfg = publicAiConfig(await aiClient.clearKey()); renderAll(); if (rt.space === 'today') renderTodayView(); return rt.aiCfg; },
    isAiConfigured: () => isAiReady(),
    exportPureCoursePack: async (cid, opts) => {
      const rawPack = await store.loadCourse(cid);
      if (!rawPack) return null;
      return courseBuilder.buildPureShareCoursePack(rawPack, rt.coursePatches, Object.assign({ includeVariants: false, courseVariants: rt.courseVariants }, opts || {}));
    },
    getExemptTopicSet: (cid) => Array.from(getExemptTopicSet(cid)),
    getUpdaterState: () => (UQ.updater ? UQ.updater.getState() : null),
    checkUpdates: (opts) => (UQ.updater ? UQ.updater.check(Object.assign({ store, rt }, opts || {})) : Promise.resolve(null)),
    startAppUpdate: () => (UQ.updater ? UQ.updater.startUpdate({ store, rt, flushSave: flushSaveProgNow }) : Promise.resolve(null)),
    cancelAppUpdate: () => (UQ.updater ? UQ.updater.cancelUpdate() : undefined),
    skipAppUpdate: () => (UQ.updater ? UQ.updater.skipCurrentRemote(store, rt) : Promise.resolve()),
    exportFullBackupPayload: () => (UQ.updater ? UQ.updater.buildFullBackupPayload(store, rt) : Promise.resolve(null)),
    setUpdaterMock: (adapter) => (UQ.updater ? UQ.updater.setMockAdapter(adapter) : undefined)
  };

  // ===== Bootstrap (Supports single or multi embedded courses + pinned startup space) =====
  async function boot() {
    await store.init();
    try{if(await store.recoverRestore())setTimeout(()=>showToast('上次导入中断，已恢复导入前的记录'),1500)}
    catch(e){document.body.textContent='恢复中断，已暂停写入。请检查设备空间与权限后重新打开。';return}
    const [loadedPrefs, loadedNotices, savedGr, savedPatches, savedVars, loadedAi, loadedCampus] = await Promise.all([
      store.loadGlobalPrefs(),
      store.loadMeta('notices').catch(() => null),
      store.loadGradesArchive().catch(() => null),
      store.loadCoursePatches().catch(() => null),
      store.loadCourseVariants().catch(() => null),
      aiClient ? aiClient.loadConfig().catch(() => null) : Promise.resolve(null),
      store.loadCampusState().catch(() => null)
    ]);
    rt.prefs = loadedPrefs;
    rt.notices = Object.assign(Object.create(null), loadedNotices || {});
    try { rt.gradesArchive = grades.normArchive(savedGr); } catch (e) { rt.gradesArchive = grades.createEmptyArchive(); }
    rt.coursePatches = (savedPatches && typeof savedPatches === 'object' && !Array.isArray(savedPatches)) ? savedPatches : {};
    rt.courseVariants = (savedVars && typeof savedVars === 'object' && !Array.isArray(savedVars)) ? savedVars : {};
    if (aiClient && loadedAi) rt.aiCfg = publicAiConfig(loadedAi);
    applyCampusCacheObj(loadedCampus);
    applyTheme();
    if (UQ.particles && UQ.particles.ambientBackdrop) UQ.particles.ambientBackdrop.init();
    applyAmbientBgPref();
    applyFontStyle();
    applyFontSize();
    applyParticlesPref();
    applyTypingTrailPref();

    const startSp = 'today';
    rt.space = startSp;
    document.body.setAttribute('data-space', startSp);

    if (rt.prefs.splashEnabled !== false && UQ.particles && typeof UQ.particles.playSplash === 'function') {
      UQ.particles.playSplash({
        durationMs: 1850,
        targetLabel: '正在唤醒 Serenty 学术工作台',
        dotColor: 'var(--accent)'
      });
    }

    const deletedSet = new Set(Array.isArray(rt.prefs.deletedBuiltinIds) ? rt.prefs.deletedBuiltinIds : []);
    rt.purgedBuiltinMetas = [];
    if (Array.isArray(window.__EMBEDDED_COURSES__)) {
      for (let i = 0; i < window.__EMBEDDED_COURSES__.length; i++) {
        const pack = window.__EMBEDDED_COURSES__[i];
        if (!pack || !pack.courseMeta) continue;
        const cid = pack.courseMeta.courseId;
        if (deletedSet.has(cid)) {
          // Strip heavy questions/assets & release reference so deleted builtin courses consume zero runtime memory
          rt.purgedBuiltinMetas.push({
            courseId: cid,
            title: pack.courseMeta.title || cid,
            subtitle: pack.courseMeta.subtitle || '',
            questionCount: Array.isArray(pack.questions) ? pack.questions.length : 0
          });
          window.__EMBEDDED_COURSES__[i] = null;
          await store.deleteCourse(cid);
          continue;
        }
        await store.saveCourse(pack, true);
      }
    } else if (window.__EMBEDDED_COURSE__) {
      const cid = window.__EMBEDDED_COURSE__.courseMeta && window.__EMBEDDED_COURSE__.courseMeta.courseId;
      if (cid && deletedSet.has(cid)) {
        rt.purgedBuiltinMetas.push({
          courseId: cid,
          title: window.__EMBEDDED_COURSE__.courseMeta.title || cid,
          subtitle: window.__EMBEDDED_COURSE__.courseMeta.subtitle || '',
          questionCount: Array.isArray(window.__EMBEDDED_COURSE__.questions) ? window.__EMBEDDED_COURSE__.questions.length : 0
        });
        window.__EMBEDDED_COURSE__ = null;
        await store.deleteCourse(cid);
      } else {
        await store.saveCourse(window.__EMBEDDED_COURSE__, true);
      }
    }
    const list = await store.listCourses();
    rt.coursesList = list;
    const visibleList = getVisibleCourses();
    let targetId = rt.prefs.lastCourseId;
    if (!targetId || !visibleList.some(c => c.courseId === targetId)) {
      targetId = visibleList[0] ? visibleList[0].courseId : '';
    }
    if (targetId) {
      const targetMeta = visibleList.find(c => c.courseId === targetId);
      const hasCustomOverlay = !!(rt.coursePatches && rt.coursePatches[targetId] && Object.keys(rt.coursePatches[targetId]).length) || !!(rt.courseVariants && Array.isArray(rt.courseVariants[targetId]) && rt.courseVariants[targetId].length);
      await activateCourse(targetId, true, { deferValidate: !!(targetMeta && targetMeta.isBuiltin && !hasCustomOverlay) });
    }
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => { rebuildCourseSearchCache(); }, { timeout: 1200 });
    } else {
      setTimeout(() => { rebuildCourseSearchCache(); }, 600);
    }
    enterSpace('today');
    setTimeout(()=>store.loadMeta('library_v1').then(model=>{
      if(model?.files?.length&&!document.querySelector('dialog[open]'))UQ.passages.schedule(store,model,rt.course?.courseMeta?.courseId||'');
    }).catch(()=>{}),1800);
    if (nextClassTickTimer) clearInterval(nextClassTickTimer);
    nextClassTickTimer = setInterval(refreshNextClassReminderUi, 30000);
    if (UQ.updater) {
      UQ.updater.subscribe(refreshUpdateUi);
      UQ.updater.loadAutoPreUpdateBackup(store).catch(() => {});
      window.__SERENTY_ON_RESUME__ = () => {
        if (UQ.updater && typeof UQ.updater.onAppResume === 'function') {
          UQ.updater.onAppResume().catch(() => {});
        }
      };
      UQ.updater.initInfo().then(() => {
        syncUpdateBadges();
        setTimeout(() => {
          UQ.updater.check({ silent: true, store, rt }).catch(() => {});
        }, 4500);
      }).catch(() => {});
    }
    if (isHrbustMode() && campus.isSupported()) {
      setTimeout(async () => {
        const ok = await ensureCampusSessionQuiet();
        if (ok) syncCampusExams({ silent: true });
      }, 1200);
    }
  }

  boot().catch(err => {
    window.__errs = window.__errs || [];
    window.__errs.push(err && err.message ? err.message : String(err));
  });
})();
