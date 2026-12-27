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
      capabilities: {
        canPickNativeFile: true,
        canSaveNativeFile: true,
        canChooseDataDir: true,
        canCampusProxy: true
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
      capabilities: {
        canPickNativeFile: typeof native.pickJsonFile === 'function',
        canSaveNativeFile: typeof native.saveTextFile === 'function',
        canChooseDataDir: false,
        canCampusProxy: typeof native.campusHttp === 'function'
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
        native.kvSet(String(key), String(value));
      },
      async kvDelete(key) {
        native.kvDelete(String(key));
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
      }
    };
  }

  // Register only when running inside a native shell; Web / PWA keeps zero overhead
  if (!global.__QUIZ_BRIDGE__) {
    if (hasTauriCore()) {
      global.__QUIZ_BRIDGE__ = createTauriBridge();
    } else if (hasAndroidBridge()) {
      global.__QUIZ_BRIDGE__ = createAndroidBridge();
    }
  }
})(window);
