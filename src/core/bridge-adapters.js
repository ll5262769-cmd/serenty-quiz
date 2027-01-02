(function (global) {
  'use strict';

  function hasTauriCore() {
    return !!(
      global.__TAURI__ &&
      global.__TAURI__.core &&
      typeof global.__TAURI__.core.invoke === 'function'
    );
  }

  function hasAndroidBridge() {
    return !!(
      global.AndroidQuizBridge &&
      typeof global.AndroidQuizBridge.kvGet === 'function'
    );
  }

  function createTauriBridge() {
    const invoke = global.__TAURI__.core.invoke;
    return {
      platform: 'windows-tauri',
      libraryIO:(action,id,offset=0,data='')=>invoke('library_io',{action,id,offset,data}),
      capabilities: {
        canPickNativeFile: true,
        canSaveNativeFile: true,
        canChooseDataDir: true,
        canCampusProxy: true,
        canAiProxy: true,
        canNativeUpdate: true,
        canOpenExternalUrl: true
      },
      async init() {
        const info = await invoke('get_storage_info');
        return {
          dataDir: (info && info.dataDir) || '',
          isCustomDir: !!(info && info.isCustomDir)
        };
      },
      async kvGet(key) {
        const res = await invoke('kv_get', { key });
        return (res === undefined || res === null) ? null : String(res);
      },
      async kvSet(key, value) {
        await invoke('kv_set', { key, value: String(value) });
      },
      async kvDelete(key) {
        await invoke('kv_delete', { key });
      },
      async kvListPrefix(prefix) {
        const arr = await invoke('kv_list_prefix', { prefix });
        return Array.isArray(arr) ? arr : [];
      },
      async pickJsonFile() {
        const res = await invoke('pick_json_file');
        if (!res || typeof res.text !== 'string') return null;
        return { name: String(res.name || 'file.json'), text: res.text };
      },
      async saveTextFile(filename, content) {
        return !!(await invoke('save_text_file', {
          filename: String(filename || 'export.json'),
          content: String(content || '')
        }));
      },
      async chooseDataDir() {
        const res = await invoke('choose_data_dir');
        if (!res) return null;
        return {
          dataDir: String(res.dataDir || ''),
          isCustomDir: !!res.isCustomDir
        };
      },
      async resetDataDir() {
        const res = await invoke('reset_data_dir');
        if (!res) return null;
        return {
          dataDir: String(res.dataDir || ''),
          isCustomDir: !!res.isCustomDir
        };
      },
      setTheme(theme) {
        invoke('set_window_theme', { theme: theme === 'dark' ? 'dark' : 'light' }).catch(() => {});
      },
      async toggleFullscreen() {
        return !!(await invoke('toggle_fullscreen'));
      },
      async campusHttp(req) {
        return await invoke('campus_http', { req });
      },
      campusCancelHttp(reqId) {
        return invoke('campus_cancel_http', { reqId: String(reqId || '') }).catch(() => false);
      },
      async campusClearCookies() {
        await invoke('campus_clear_cookies');
      },
      async campusVaultGet() {
        const res = await invoke('campus_vault_get');
        if (!res) return null;
        try { return JSON.parse(String(res)); } catch (e) { return null; }
      },
      async campusVaultSet(obj) {
        await invoke('campus_vault_set', { payload: JSON.stringify(obj || {}) });
      },
      async campusVaultClear() {
        await invoke('campus_vault_clear');
      },
      async aiVaultGet() {
        const res = await invoke('ai_vault_get');
        if (!res) return null;
        try { return JSON.parse(String(res)); } catch (e) { return null; }
      },
      async aiVaultSet(obj) {
        await invoke('ai_vault_set', { payload: JSON.stringify(obj || {}) });
      },
      async aiVaultClear() {
        await invoke('ai_vault_clear');
      },
      async aiHttpRequest(req) {
        return await invoke('ai_http_request', { req });
      },
      async aiStreamStart(req) {
        return !!(await invoke('ai_stream_start', { req }));
      },
      aiStreamCancel(reqId) {
        return invoke('ai_stream_cancel', { reqId: String(reqId || '') }).catch(() => false);
      },
      async updateGetInfo() {
        return await invoke('update_get_info');
      },
      async updateCheck(manifestUrl) {
        const raw = await invoke('update_check', { manifestUrl: manifestUrl || null });
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      },
      async updateDownloadAndInstall(req) {
        return await invoke('update_download_and_install', { req });
      },
      updateCancel() {
        return invoke('update_cancel').catch(() => false);
      },
      async openExternalUrl(url) {
        await invoke('open_external_url', { url: String(url || '') });
        return true;
      }
    };
  }

  function createAndroidBridge() {
    const native = global.AndroidQuizBridge;
    const pending = new Map();
    let seq = 0;

    global.__ANDROID_BRIDGE_CB__ = function (reqId, ok, payload) {
      const entry = pending.get(reqId);
      if (!entry) return;
      pending.delete(reqId);
      if (ok) entry.resolve(payload);
      else entry.reject(new Error(typeof payload === 'string' ? payload : 'Android bridge error'));
    };

    function nextReqId() {
      seq += 1;
      return 'req_' + Date.now() + '_' + seq;
    }

    function callAsync(fn) {
      return new Promise((resolve, reject) => {
        const reqId = nextReqId();
        pending.set(reqId, { resolve, reject });
        try {
          fn(reqId);
        } catch (err) {
          pending.delete(reqId);
          reject(err);
        }
      });
    }

    return {
      platform: 'android-webview',
      libraryIO:(action,id,offset=0,data='')=>callAsync(req=>global.SerentyFiles.command(req,action,id,offset,data)),
      capabilities: {
        canPickNativeFile: typeof native.pickJsonFile === 'function',
        canSaveNativeFile: typeof native.saveTextFile === 'function',
        canChooseDataDir: false,
        canCampusProxy: typeof native.campusHttp === 'function',
        canAiProxy: typeof native.aiHttpRequest === 'function' && typeof native.aiStreamStart === 'function',
        canNativeUpdate: typeof native.updateGetInfo === 'function' && typeof native.updateCheck === 'function',
        canOpenExternalUrl: typeof native.openExternalUrl === 'function'
      },
      async init() {
        let dataDir = '';
        if (typeof native.getDataDir === 'function') {
          try { dataDir = String(native.getDataDir() || ''); } catch (e) {}
        }
        return { dataDir, isCustomDir: false };
      },
      async kvGet(key) {
        const res = native.kvGet(String(key));
        return (res === undefined || res === null || res === '') ? null : String(res);
      },
      async kvSet(key, value) {
        if(native.kvSet(String(key),String(value))===false)throw Error('设备保存失败，请检查可用空间');
      },
      async kvDelete(key) {
        if(native.kvDelete(String(key))===false)throw Error('设备删除失败');
      },
      async kvListPrefix(prefix) {
        const raw = native.kvListPrefix(String(prefix));
        if (!raw) return [];
        try {
          const parsed = JSON.parse(String(raw));
          return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          return [];
        }
      },
      async pickJsonFile() {
        const res = await callAsync((reqId) => native.pickJsonFile(reqId));
        if (!res) return null;
        if (typeof res === 'string') {
          try {
            const obj = JSON.parse(res);
            if (!obj || typeof obj.text !== 'string') return null;
            return { name: String(obj.name || 'file.json'), text: obj.text };
          } catch (e) {
            return null;
          }
        }
        if (typeof res.text !== 'string') return null;
        return { name: String(res.name || 'file.json'), text: res.text };
      },
      async saveTextFile(filename, content) {
        const res = await callAsync((reqId) =>
          native.saveTextFile(reqId, String(filename || 'export.json'), String(content || ''))
        );
        return !!res;
      },
      chooseDataDir: null,
      resetDataDir: null,
      setTheme(theme) {
        if (typeof native.setTheme === 'function') {
          try { native.setTheme(theme === 'dark' ? 'dark' : 'light'); } catch (e) {}
        }
      },
      async campusHttp(req) {
        const raw = await callAsync((reqId) => native.campusHttp(reqId, JSON.stringify(req || {})));
        if (typeof raw === 'string') return JSON.parse(raw);
        return raw;
      },
      campusCancelHttp(reqId) {
        if (typeof native.campusCancelHttp === 'function') {
          try { native.campusCancelHttp(String(reqId || '')); } catch (e) {}
        }
      },
      haptic(kind) {
        if (typeof native.haptic === 'function') {
          try { native.haptic(String(kind || 'toggle')); } catch (e) {}
        }
      },
      async campusClearCookies() {
        await callAsync((reqId) => native.campusClearCookies(reqId));
      },
      async campusVaultGet() {
        const raw = await callAsync((reqId) => native.campusVaultGet(reqId));
        if (!raw) return null;
        if (typeof raw === 'string') {
          try { return JSON.parse(raw); } catch (e) { return null; }
        }
        return raw;
      },
      async campusVaultSet(obj) {
        await callAsync((reqId) => native.campusVaultSet(reqId, JSON.stringify(obj || {})));
      },
      async campusVaultClear() {
        await callAsync((reqId) => native.campusVaultClear(reqId));
      },
      async aiVaultGet() {
        if (typeof native.aiVaultGet !== 'function') return null;
        const raw = await callAsync((reqId) => native.aiVaultGet(reqId));
        if (!raw) return null;
        if (typeof raw === 'string') {
          try { return JSON.parse(raw); } catch (e) { return null; }
        }
        return raw;
      },
      async aiVaultSet(obj) {
        if (typeof native.aiVaultSet !== 'function') return;
        await callAsync((reqId) => native.aiVaultSet(reqId, JSON.stringify(obj || {})));
      },
      async aiVaultClear() {
        if (typeof native.aiVaultClear !== 'function') return;
        await callAsync((reqId) => native.aiVaultClear(reqId));
      },
      async aiHttpRequest(req) {
        const raw = await callAsync((reqId) => native.aiHttpRequest(reqId, JSON.stringify(req || {})));
        if (typeof raw === 'string') return JSON.parse(raw);
        return raw;
      },
      async aiStreamStart(req) {
        const raw = await callAsync((reqId) => native.aiStreamStart(reqId, JSON.stringify(req || {})));
        return raw === true || raw === 'true';
      },
      aiStreamCancel(reqId) {
        if (typeof native.aiStreamCancel === 'function') {
          try { native.aiStreamCancel(String(reqId || '')); } catch (e) {}
        }
      },
      async updateGetInfo() {
        if (typeof native.updateGetInfo !== 'function') return null;
        const raw = native.updateGetInfo();
        return raw ? JSON.parse(String(raw)) : null;
      },
      async updateCheck(manifestUrl) {
        const raw = await callAsync((reqId) => native.updateCheck(reqId, String(manifestUrl || '')));
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      },
      async updateDownloadAndInstall(req) {
        const raw = await callAsync((reqId) => native.updateDownloadAndInstall(reqId, JSON.stringify(req || {})));
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      },
      async updateInstallReady() {
        const raw = await callAsync((reqId) => native.updateInstallReady(reqId));
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      },
      updateCancel() {
        if (typeof native.updateCancel === 'function') {
          try { native.updateCancel(); } catch (e) {}
        }
      },
      openInstallPermissionSettings() {
        if (typeof native.openInstallPermissionSettings === 'function') {
          try { native.openInstallPermissionSettings(); } catch (e) {}
        }
      },
      async openExternalUrl(url) {
        if (typeof native.openExternalUrl === 'function') {
          try { return !!native.openExternalUrl(String(url || '')); } catch (e) { return false; }
        }
        return false;
      }
    };
  }

  global.__SERENTY_UPDATE_PROGRESS__ = function (payload) {
    try {
      if (global.UQ && global.UQ.updater && typeof global.UQ.updater.handleNativeProgress === 'function') {
        global.UQ.updater.handleNativeProgress(payload);
      }
    } catch (e) {}
  };

  global.__SERENTY_AI_STREAM__ = function (payload) {
    try {
      if (global.UQ && global.UQ.aiClient && typeof global.UQ.aiClient.handleNativeStreamEvent === 'function') {
        global.UQ.aiClient.handleNativeStreamEvent(payload);
      }
    } catch (e) {}
  };

  // Register only when running inside a native shell; Web / PWA keeps zero overhead
  if (!global.__QUIZ_BRIDGE__) {
    if (hasTauriCore()) {
      global.__QUIZ_BRIDGE__ = createTauriBridge();
    } else if (hasAndroidBridge()) {
      global.__QUIZ_BRIDGE__ = createAndroidBridge();
    }
  }
})(window);
