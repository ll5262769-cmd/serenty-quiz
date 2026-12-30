(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const DEFAULT_REPO = 'll5262769-cmd/serenty-quiz';
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

  let mockAdapter = null;
  let listeners = new Set();

  const state = {
    status: 'idle', // idle | checking | up_to_date | available | downloading | verifying | need_permission | installing | restarting | pwa_ready | error | unsupported
    platform: 'web',
    installMode: 'web',
    canWriteSelfDir: true,
    canInstallPackages: true,
    currentVersion: String(global.__APP_VERSION__ || '2.4.5'),
    currentVersionCode: 0,
    certSha256: '',
    repo: String(global.__UPDATE_REPO__ || DEFAULT_REPO),
    manifestUrl: '',
    manifestSource: '',
    usedMirror: false,
    assetUrls: [],
    manifest: null,
    remoteVersion: '',
    remoteVersionCode: 0,
    releaseNotes: '',
    releasePageUrl: '',
    asset: null,
    signatureMismatch: false,
    progress: { stage: '', downloadedBytes: 0, totalBytes: 0, percent: -1, message: '' },
    errorMessage: '',
    lastCheckedAt: 0,
    hasUnreadBadge: false,
    apkReady: false,
    pwaWaitingReg: null,
    pwaRemoteHash: '',
    pwaCurrentHash: String(global.__PWA_BUILD_HASH__ || ''),
    autoBackupAt: 0
  };

  function emit() {
    const snap = getState();
    listeners.forEach(fn => {
      try { fn(snap); } catch (e) {}
    });
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return Object.assign({}, state, {
      progress: Object.assign({}, state.progress),
      asset: state.asset ? Object.assign({}, state.asset) : null
    });
  }

  function normalizeVer(v) {
    return String(v || '').trim().replace(/^v/i, '');
  }

  function compareSemver(a, b) {
    const pa = normalizeVer(a).split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
    const pb = normalizeVer(b).split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
      const x = pa[i] || 0;
      const y = pb[i] || 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }

  function formatBytesMB(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0.0 MB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function repoPagesBase(repo) {
    const m = /^([^\/\s]+)\/([^\/\s]+)$/.exec(String(repo || '').trim());
    if (!m) return '';
    return 'https://' + m[1].toLowerCase() + '.github.io/' + m[2] + '/';
  }

  function buildMirrorManifestUrl(repo) {
    const base = repoPagesBase(repo);
    return base ? base + 'update-manifest.json' : '';
  }

  function buildManifestCandidates() {
    const list = [];
    const add = (u) => {
      const s = String(u || '').trim();
      if (s && list.indexOf(s) < 0) list.push(s);
    };
    add(state.manifestUrl);
    add(buildMirrorManifestUrl(state.repo || DEFAULT_REPO));
    return list;
  }

  function buildAssetCandidates(manifest, asset) {
    const list = [];
    const add = (u) => {
      const s = String(u || '').trim();
      if (s && list.indexOf(s) < 0) list.push(s);
    };
    const repo = state.repo || DEFAULT_REPO;
    const tag = String((manifest && manifest.tag) || '').trim();
    const fileName = String((asset && asset.fileName) || '').trim();
    // 发布清单可声明高速镜像（如 jsDelivr /gh 源），按文件名拼接；
    // 它们只负责传输，下载完成后仍由原生端按清单里的 SHA-256 校验。
    const mirrors = Array.isArray(manifest && manifest.mirrors) ? manifest.mirrors : [];
    if (fileName) {
      mirrors.forEach(m => {
        const base = String((m && (m.baseUrl || m.urlBase)) || '').trim();
        if (!base) return;
        let mirrorName = fileName;
        // jsDelivr 屏蔽 .exe 扩展名（403 Forbidden），CDN 侧以 .exe.bin 存放同一份字节；
        // 下载落地后的文件名由本地更新器决定，完整性仍由清单里的 SHA-256 保证。
        if (String((m && m.provider) || '') === 'jsdelivr' && /\.exe$/i.test(mirrorName)) mirrorName += '.bin';
        add((base.charAt(base.length - 1) === '/' ? base : base + '/') + mirrorName);
      });
    }
    if (asset && asset.url) add(asset.url);
    if (tag && fileName) {
      if (repo) add('https://github.com/' + repo + '/releases/download/' + tag + '/' + fileName);
      const base = repoPagesBase(repo);
      if (base) add(base + 'updates/' + tag + '/' + fileName);
    }
    return list;
  }

  function summarizeCheckErrors(errors) {
    return (errors || [])
      .map(e => String(e || '').replace(/^检查更新失败[:：]\s*/, '').trim())
      .filter(Boolean)
      .join(' | ');
  }

  function isPwaContext() {
    return !!(
      !mockAdapter &&
      !(global.__QUIZ_BRIDGE__ && global.__QUIZ_BRIDGE__.capabilities && global.__QUIZ_BRIDGE__.capabilities.canNativeUpdate) &&
      (global.location && /^https?:$/i.test(global.location.protocol)) &&
      (global.__PWA_BUILD_HASH__ || (global.navigator && global.navigator.serviceWorker))
    );
  }

  function getActiveBridge() {
    if (mockAdapter) return mockAdapter;
    const br = global.__QUIZ_BRIDGE__;
    if (br && br.capabilities && br.capabilities.canNativeUpdate) return br;
    return null;
  }

  function setMockAdapter(adapter) {
    mockAdapter = adapter || null;
    if (!mockAdapter) {
      state.status = 'idle';
      state.signatureMismatch = false;
      state.hasUnreadBadge = false;
      state.errorMessage = '';
      state.asset = null;
      state.assetUrls = [];
      state.manifest = null;
      state.manifestSource = '';
      state.usedMirror = false;
      state.remoteVersion = '';
      state.apkReady = false;
      state.progress = { stage: '', downloadedBytes: 0, totalBytes: 0, percent: -1, message: '' };
    }
    emit();
  }

  async function buildFullBackupPayload(store, rt) {
    const courses = await store.listCourses();
    const progressByCourse = {};
    const customCourses = [];
    for (let i = 0; i < courses.length; i++) {
      const c = courses[i];
      if (!c || !c.courseId) continue;
      const prog = await store.loadProgress(c.courseId);
      if (prog) progressByCourse[c.courseId] = prog;
      if (!c.isBuiltin) {
        const pack = await store.loadCourse(c.courseId);
        if (pack) customCourses.push(pack);
      }
    }
    if (rt && rt.course && rt.progress && rt.course.courseMeta && rt.course.courseMeta.courseId) {
      progressByCourse[rt.course.courseMeta.courseId] = rt.progress;
    }
    let campusState = null;
    if (store && typeof store.loadCampusState === 'function') {
      try { campusState = await store.loadCampusState(); } catch (e) {}
    }
    return JSON.parse(JSON.stringify({
      format: 'serenty-full-backup-v1',
      schemaVersion: 1,
      appVersion: String(global.__APP_VERSION__ || '2.4.5'),
      exportedAt: Date.now(),
      prefs: Object.assign({}, (rt && rt.prefs) || {}),
      progressByCourse,
      customCourses,
      campusState
    }));
  }

  async function saveAutoPreUpdateBackup(store, rt) {
    try {
      const payload = await buildFullBackupPayload(store, rt);
      const raw = JSON.stringify(payload);
      const br = store.getBridge && store.getBridge();
      if (br && typeof br.kvSet === 'function') {
        await br.kvSet('meta/auto_pre_update_backup', raw);
      } else if (global.localStorage) {
        try { global.localStorage.setItem('serenty_auto_pre_update_backup', raw); } catch (e) {}
      }
      state.autoBackupAt = payload.exportedAt;
      return payload;
    } catch (e) {
      return null;
    }
  }

  async function loadAutoPreUpdateBackup(store) {
    try {
      const br = store && store.getBridge && store.getBridge();
      let raw = null;
      if (br && typeof br.kvGet === 'function') {
        raw = await br.kvGet('meta/auto_pre_update_backup');
      }
      if (!raw && global.localStorage) {
        try { raw = global.localStorage.getItem('serenty_auto_pre_update_backup'); } catch (e) {}
      }
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.format === 'serenty-full-backup-v1') {
        if (parsed.exportedAt && !state.autoBackupAt) state.autoBackupAt = Number(parsed.exportedAt) || 0;
        return parsed;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  async function initInfo() {
    const br = getActiveBridge();
    const repo = String(global.__UPDATE_REPO__ || DEFAULT_REPO);
    state.repo = repo;
    state.releasePageUrl = `https://github.com/${repo}/releases/latest`;
    state.currentVersion = String(global.__APP_VERSION__ || '2.4.5');

    if (br && typeof br.updateGetInfo === 'function') {
      try {
        const info = await br.updateGetInfo();
        if (info) {
          state.platform = info.platform || br.platform || 'native';
          state.currentVersion = String(info.currentVersion || state.currentVersion);
          state.currentVersionCode = Number(info.versionCode) || 0;
          state.certSha256 = String(info.certSha256 || '').toUpperCase();
          state.installMode = info.installMode || (state.platform === 'android-webview' ? 'apk' : 'portable');
          state.canWriteSelfDir = info.canWriteSelfDir !== false;
          state.canInstallPackages = info.canInstallPackages !== false;
          state.repo = String(info.repo || repo);
          state.manifestUrl = String(info.manifestUrl || `https://github.com/${state.repo}/releases/latest/download/update-manifest.json`);
          state.releasePageUrl = `https://github.com/${state.repo}/releases/latest`;
        }
      } catch (e) {}
      emit();
      return getState();
    }

    if (isPwaContext()) {
      state.platform = 'pwa';
      state.installMode = 'pwa';
      state.manifestUrl = './pwa-version.json';
      emit();
      return getState();
    }

    state.platform = 'web';
    state.installMode = 'offline-html';
    state.manifestUrl = '';
    emit();
    return getState();
  }

  function pickAssetForPlatform(manifest) {
    if (!manifest || typeof manifest !== 'object') return null;
    if (state.platform === 'windows-tauri') {
      const win = manifest.windows || {};
      if (state.installMode === 'nsis' && win.nsis && win.nsis.url) {
        return Object.assign({ mode: 'nsis' }, win.nsis);
      }
      if (win.portable && win.portable.url) {
        return Object.assign({ mode: 'portable' }, win.portable);
      }
      if (win.nsis && win.nsis.url) {
        return Object.assign({ mode: 'nsis' }, win.nsis);
      }
      return null;
    }
    if (state.platform === 'android-webview') {
      const and = manifest.android || null;
      return (and && and.url) ? Object.assign({ mode: 'apk' }, and) : null;
    }
    return null;
  }

  async function check(opts) {
    const o = opts || {};
    const silent = !!o.silent;
    const rt = o.rt || null;
    const store = o.store || null;

    if (state.status === 'downloading' || state.status === 'verifying' || state.status === 'installing') {
      return getState();
    }

    await initInfo();
    const skippedVer = normalizeVer((rt && rt.prefs && rt.prefs.skippedUpdateVersion) || '');

    if (silent) {
      if (global.navigator && global.navigator.onLine === false) return getState();
      const last = Number((rt && rt.prefs && rt.prefs.lastUpdateCheckAt) || 0);
      if (last > 0 && (Date.now() - last) < SIX_HOURS_MS) return getState();
    }

    if (state.platform === 'web' && !mockAdapter) {
      state.status = 'unsupported';
      state.errorMessage = '';
      emit();
      return getState();
    }

    state.status = 'checking';
    state.errorMessage = '';
    state.signatureMismatch = false;
    state.manifestSource = '';
    state.usedMirror = false;
    state.assetUrls = [];
    emit();

    try {
      if (state.platform === 'pwa' && !mockAdapter) {
        const res = await fetch('./pwa-version.json?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('拉取版本清单失败（HTTP ' + res.status + '）');
        const pv = await res.json();
        const now = Date.now();
        state.lastCheckedAt = now;
        if (rt && rt.prefs && store) {
          rt.prefs.lastUpdateCheckAt = now;
          store.saveGlobalPrefs(rt.prefs).catch(() => {});
        }
        const remVer = normalizeVer(pv && pv.version);
        const remHash = String((pv && pv.buildHash) || '');
        state.remoteVersion = remVer;
        state.pwaRemoteHash = remHash;
        state.releaseNotes = String((pv && pv.notes) || '');
        const hasNew = (compareSemver(remVer, state.currentVersion) > 0) ||
          (!!state.pwaCurrentHash && !!remHash && remHash !== state.pwaCurrentHash);
        if (hasNew) {
          state.status = 'available';
          state.hasUnreadBadge = !(silent && skippedVer && skippedVer === remVer);
          if (global.navigator && global.navigator.serviceWorker) {
            try {
              const reg = await global.navigator.serviceWorker.getRegistration();
              if (reg) {
                await reg.update();
                if (reg.waiting) state.pwaWaitingReg = reg;
              }
            } catch (e) {}
          }
        } else {
          state.status = 'up_to_date';
          state.hasUnreadBadge = false;
        }
        emit();
        return getState();
      }

      const br = getActiveBridge();
      if (!br || typeof br.updateCheck !== 'function') {
        state.status = 'unsupported';
        emit();
        return getState();
      }

      const candidates = buildManifestCandidates();
      if (!candidates.length) throw new Error('未配置更新清单地址');
      // 并发请求全部清单源，谁先返回有效清单就用谁：
      // 直连时 GitHub 常常超时，而 Pages 镜像或走代理的 GitHub 很快；
      // 竞速后检查更新不必先苦等 GitHub 10 秒超时。
      const checkErrors = new Array(candidates.length).fill('');
      const winner = await new Promise((resolve) => {
        let remaining = candidates.length;
        let finished = false;
        const finish = (value) => {
          if (finished) return;
          finished = true;
          resolve(value);
        };
        candidates.forEach((candidate, idx) => {
          Promise.resolve()
            .then(() => br.updateCheck(candidate))
            .then(m => {
              if (!m || typeof m !== 'object') throw new Error('更新清单无效');
              if (!normalizeVer(m.version)) throw new Error('更新清单缺少版本号');
              finish({ manifest: m, source: candidate });
            })
            .catch(e => {
              checkErrors[idx] = (e && e.message) ? e.message : String(e);
            })
            .then(() => {
              remaining -= 1;
              if (remaining === 0) finish(null);
            });
        });
      });
      if (!winner) {
        const detail = summarizeCheckErrors(checkErrors);
        const combined = candidates.length > 1
          ? '检查更新失败：GitHub 更新源与备用镜像均无法连接，请检查网络或开启系统代理/加速器后重试，也可点击「发布页」手动下载。'
          : '检查更新失败。';
        throw new Error(combined + (detail ? '（' + detail + '）' : ''));
      }
      const manifest = winner.manifest;
      const manifestSource = winner.source;

      const now = Date.now();
      state.lastCheckedAt = now;
      state.manifest = manifest;
      state.manifestSource = manifestSource;
      state.usedMirror = manifestSource !== candidates[0];
      if (rt && rt.prefs && store) {
        rt.prefs.lastUpdateCheckAt = now;
        store.saveGlobalPrefs(rt.prefs).catch(() => {});
      }

      const remVer = normalizeVer(manifest.version);
      state.remoteVersion = remVer;
      state.releaseNotes = String((manifest && manifest.notes) || '');
      state.releasePageUrl = String((manifest && manifest.releaseUrl) || state.releasePageUrl);

      const asset = pickAssetForPlatform(manifest);
      state.asset = asset;
      state.assetUrls = asset ? buildAssetCandidates(manifest, asset) : [];
      const remCode = Number(asset && asset.versionCode) || 0;
      state.remoteVersionCode = remCode;

      let hasNew = compareSemver(remVer, state.currentVersion) > 0;
      if (state.platform === 'android-webview' && remCode > state.currentVersionCode && state.currentVersionCode > 0) {
        hasNew = true;
      }

      if (hasNew && asset) {
        state.status = 'available';
        if (state.platform === 'android-webview') {
          const remoteCert = String(asset.certSha256 || '').trim().toUpperCase();
          if (remoteCert && state.certSha256 && remoteCert !== state.certSha256) {
            state.signatureMismatch = true;
          }
        }
        state.hasUnreadBadge = !(silent && skippedVer && skippedVer === remVer);
      } else {
        state.status = 'up_to_date';
        state.hasUnreadBadge = false;
      }
      emit();
      return getState();
    } catch (err) {
      state.status = 'error';
      state.errorMessage = (err && err.message) ? err.message : String(err);
      emit();
      return getState();
    }
  }

  function handleNativeProgress(payload) {
    if (!payload || typeof payload !== 'object') return;
    state.progress = {
      stage: String(payload.stage || ''),
      downloadedBytes: Number(payload.downloadedBytes) || 0,
      totalBytes: Number(payload.totalBytes) || 0,
      percent: typeof payload.percent === 'number' ? payload.percent : -1,
      message: String(payload.message || '')
    };
    if (state.progress.stage === 'downloading') state.status = 'downloading';
    else if (state.progress.stage === 'verifying') state.status = 'verifying';
    else if (state.progress.stage === 'need_permission') { state.status = 'need_permission'; state.apkReady = true; }
    else if (state.progress.stage === 'installing') state.status = 'installing';
    else if (state.progress.stage === 'cancelled') state.status = 'available';
    else if (state.progress.stage === 'error') {
      state.status = 'error';
      state.errorMessage = state.progress.message || '更新失败';
    }
    emit();
  }

  function notifyPwaWaiting(reg) {
    state.pwaWaitingReg = reg || null;
    if (state.status !== 'downloading' && state.status !== 'installing') {
      state.status = 'pwa_ready';
      state.hasUnreadBadge = true;
    }
    emit();
  }

  async function startUpdate(opts) {
    const o = opts || {};
    const store = o.store || null;
    const rt = o.rt || null;
    const flushSave = o.flushSave || null;

    if (typeof flushSave === 'function') {
      try { await flushSave(); } catch (e) {}
    }
    if (store && rt) {
      await saveAutoPreUpdateBackup(store, rt);
    }

    if (state.platform === 'pwa' && !mockAdapter) {
      if (state.pwaWaitingReg && state.pwaWaitingReg.waiting) {
        const sw = state.pwaWaitingReg.waiting;
        global.navigator.serviceWorker.addEventListener('controllerchange', () => {
          global.location.reload();
        }, { once: true });
        sw.postMessage({ type: 'SERENTY_SKIP_WAITING' });
        state.status = 'restarting';
        emit();
        return getState();
      }
      if (global.navigator && global.navigator.serviceWorker) {
        const reg = await global.navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            state.pwaWaitingReg = reg;
            global.navigator.serviceWorker.addEventListener('controllerchange', () => {
              global.location.reload();
            }, { once: true });
            reg.waiting.postMessage({ type: 'SERENTY_SKIP_WAITING' });
            state.status = 'restarting';
            emit();
            return getState();
          }
        }
      }
      global.location.reload();
      return getState();
    }

    const br = getActiveBridge();
    if (!br || typeof br.updateDownloadAndInstall !== 'function' || !state.asset) {
      state.status = 'error';
      state.errorMessage = '当前环境不支持自动下载更新，请前往发布页手动下载';
      emit();
      return getState();
    }

    if (state.platform === 'windows-tauri' && state.installMode === 'portable' && !state.canWriteSelfDir) {
      state.status = 'error';
      state.errorMessage = '当前便携版所在目录不可写，请移动到用户目录或前往发布页下载';
      emit();
      return getState();
    }

    state.status = 'downloading';
    state.errorMessage = '';
    state.progress = { stage: 'downloading', downloadedBytes: 0, totalBytes: Number(state.asset.size) || 0, percent: 0, message: '已自动备份进度，正在准备下载…' };
    emit();

    const assetUrls = (Array.isArray(state.assetUrls) && state.assetUrls.length)
      ? state.assetUrls.slice()
      : [state.asset.url];
    let lastError = null;
    for (let i = 0; i < assetUrls.length; i++) {
      const targetUrl = assetUrls[i];
      try {
        const res = await br.updateDownloadAndInstall({
          url: targetUrl,
          sha256: state.asset.sha256,
          mode: state.asset.mode || state.installMode,
          fileName: state.asset.fileName || ''
        });
        state.asset.url = targetUrl;
        if (res && res.status === 'need_permission') {
          state.status = 'need_permission';
          state.apkReady = true;
        } else if (res && res.status === 'restarting') {
          state.status = 'restarting';
        } else if (res && res.status === 'installing') {
          state.status = 'installing';
        }
        emit();
        return getState();
      } catch (err) {
        lastError = err;
        const msg = (err && err.message) ? err.message : String(err);
        const fatal = msg.indexOf('取消') >= 0 || msg.indexOf('不可写') >= 0 || msg.indexOf('已有更新任务') >= 0 || msg.indexOf('不支持') >= 0;
        if (fatal || i >= assetUrls.length - 1) break;
        state.progress = { stage: 'downloading', downloadedBytes: 0, totalBytes: Number(state.asset.size) || 0, percent: 0, message: '更新源连接失败，正在切换备用更新源…' };
        emit();
      }
    }
    const msg = (lastError && lastError.message) ? lastError.message : String(lastError || '更新失败');
    if (msg.indexOf('取消') >= 0) {
      state.status = 'available';
      state.errorMessage = '';
    } else {
      state.status = 'error';
      state.errorMessage = msg;
    }
    state.progress = { stage: '', downloadedBytes: 0, totalBytes: 0, percent: -1, message: '' };
    emit();
    return getState();
  }

  async function installReadyApk() {
    const br = getActiveBridge();
    if (!br || typeof br.updateInstallReady !== 'function') return getState();
    try {
      const res = await br.updateInstallReady();
      if (res && res.status === 'need_permission') {
        state.status = 'need_permission';
      } else {
        state.status = 'installing';
      }
      emit();
    } catch (err) {
      state.status = 'error';
      state.errorMessage = (err && err.message) ? err.message : String(err);
      emit();
    }
    return getState();
  }

  function cancelUpdate() {
    const br = getActiveBridge();
    if (br && typeof br.updateCancel === 'function') br.updateCancel();
    state.status = state.asset ? 'available' : 'idle';
    state.progress = { stage: '', downloadedBytes: 0, totalBytes: 0, percent: -1, message: '' };
    state.errorMessage = '';
    emit();
  }

  async function skipCurrentRemote(store, rt) {
    if (!state.remoteVersion) return;
    if (rt && rt.prefs && store) {
      rt.prefs.skippedUpdateVersion = state.remoteVersion;
      await store.saveGlobalPrefs(rt.prefs);
    }
    state.hasUnreadBadge = false;
    emit();
  }

  function openPermissionSettings() {
    const br = getActiveBridge();
    if (br && typeof br.openInstallPermissionSettings === 'function') {
      br.openInstallPermissionSettings();
    }
  }

  async function openReleasePage(customUrl) {
    const url = String(customUrl || state.releasePageUrl || `https://github.com/${state.repo}/releases/latest`);
    const br = getActiveBridge();
    if (br && typeof br.openExternalUrl === 'function') {
      const ok = await br.openExternalUrl(url);
      if (ok) return true;
    }
    try { global.open(url, '_blank', 'noopener,noreferrer'); } catch (e) {}
    return true;
  }

  async function onAppResume() {
    if (state.status !== 'need_permission' || !state.apkReady) return getState();
    await initInfo();
    if (state.canInstallPackages) {
      return await installReadyApk();
    }
    return getState();
  }

  UQ.updater = {
    getState,
    subscribe,
    compareSemver,
    formatBytesMB,
    initInfo,
    check,
    startUpdate,
    installReadyApk,
    onAppResume,
    cancelUpdate,
    skipCurrentRemote,
    openPermissionSettings,
    openReleasePage,
    handleNativeProgress,
    notifyPwaWaiting,
    buildFullBackupPayload,
    saveAutoPreUpdateBackup,
    loadAutoPreUpdateBackup,
    setMockAdapter
  };
})(window);
