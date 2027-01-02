(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const LS_VAULT_KEY = 'serenty_ai_vault_v1';
  const DEFAULT_TIMEOUT_MS = 105000;
  const STREAM_IDLE_MS = 45000;

  const PRESETS = {
    deepseek: {
      id: 'deepseek',
      label: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      note: '国内免代理直连 · 性价比高'
    },
    qwen: {
      id: 'qwen',
      label: '通义百炼',
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: 'qwen-plus',
      note: '阿里云百炼 · 国内直连'
    },
    kimi: {
      id: 'kimi',
      label: 'Kimi',
      baseUrl: 'https://api.moonshot.cn/v1',
      model: 'moonshot-v1-8k',
      note: 'Moonshot AI · 国内直连'
    },
    custom: {
      id: 'custom',
      label: '自定义',
      baseUrl: '',
      model: '',
      note: '任意 OpenAI 兼容端点（Windows 支持本机 Ollama）'
    }
  };

  let mockTransport = null;
  let seq = 0;
  const activeStreams = new Map();

  let currentCfg = normConfig(null);

  function normConfig(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    const provider = Object.prototype.hasOwnProperty.call(PRESETS, r.provider) ? r.provider : 'deepseek';
    const preset = PRESETS[provider];
    return {
      enabled: r.enabled !== false,
      provider,
      baseUrl: typeof r.baseUrl === 'string' ? r.baseUrl.trim() : preset.baseUrl,
      model: typeof r.model === 'string' ? r.model.trim() : preset.model,
      apiKey: typeof r.apiKey === 'string' ? r.apiKey.trim() : ''
    };
  }

  function isLoopbackUrl(urlStr) {
    try {
      const u = new URL(String(urlStr || '').trim());
      const h = (u.hostname || '').toLowerCase();
      return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
    } catch (e) {
      return false;
    }
  }

  function getPlatform() {
    const br = global.__QUIZ_BRIDGE__;
    return (br && br.platform) ? String(br.platform) : 'web';
  }

  function validateEndpoint(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return { ok: false, error: '请先填写 API Base URL' };
    let u;
    try {
      u = new URL(s);
    } catch (e) {
      return { ok: false, error: 'Base URL 格式无效，请以 https:// 开头' };
    }
    const proto = u.protocol.toLowerCase();
    const plat = getPlatform();
    if (proto === 'https:') return { ok: true, isLoopback: isLoopbackUrl(s) };
    if (proto === 'http:') {
      if (plat === 'android-webview') {
        return { ok: false, error: 'Android 端安全基线仅允许 HTTPS AI 接口地址' };
      }
      if (isLoopbackUrl(s)) {
        return { ok: true, isLoopback: true };
      }
      return { ok: false, error: '非本机地址仅允许 HTTPS 协议（明文 HTTP 仅限本机 localhost / 127.0.0.1）' };
    }
    return { ok: false, error: '仅支持 HTTPS 或本机回环 HTTP 协议' };
  }

  function buildChatCompletionsUrl(baseUrl) {
    const clean = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!clean) return '';
    if (/\/chat\/completions$/i.test(clean)) return clean;
    return clean + '/chat/completions';
  }

  function isConfigured(cfgOverride) {
    const c = cfgOverride ? normConfig(cfgOverride) : currentCfg;
    if (!c || c.enabled === false) return false;
    if (!c.baseUrl || !c.model) return false;
    const v = validateEndpoint(c.baseUrl);
    if (!v.ok) return false;
    if (c.apiKey && c.apiKey.length >= 4) return true;
    // Windows loopback (e.g. Ollama) can work without an API key
    return v.isLoopback && getPlatform() !== 'android-webview';
  }

  function getConfig() {
    return Object.assign({}, currentCfg);
  }

  function getProviderLabel(cfgOverride) {
    const c = cfgOverride ? normConfig(cfgOverride) : currentCfg;
    return (PRESETS[c.provider] && PRESETS[c.provider].label) || '自定义';
  }

  // The top-level record is still readable by older versions. Only the vault
  // contains inactive profiles. Callers and transport receive a single profile.
  let otherProfiles = new Map(), vaultBlocked = false, writing = false;
  const knownProvider = id => Object.prototype.hasOwnProperty.call(PRESETS, id);
  function profile(id) {
    if (!knownProvider(id)) throw new Error('无效的 AI 底座');
    const saved = id === currentCfg.provider ? currentCfg : otherProfiles.get(id);
    return normConfig({ ...(saved || {}), provider: id, enabled: currentCfg.enabled });
  }
  async function loadConfig() {
    const br = global.__QUIZ_BRIDGE__;
    try {
      const loaded = br && typeof br.aiVaultGet === 'function'
        ? await br.aiVaultGet() : JSON.parse(global.localStorage.getItem(LS_VAULT_KEY) || 'null');
      if (loaded && (!knownProvider(loaded.provider || 'deepseek') || typeof loaded !== 'object')) throw new Error();
      const next = normConfig(loaded), others = new Map();
      for (const id of Object.keys(PRESETS)) {
        const item = loaded?.profiles?.[id];
        if (id !== next.provider && item && item.provider === id) others.set(id, normConfig(item));
      }
      otherProfiles = others;
      currentCfg = next;
      vaultBlocked = false;
    } catch (_) { vaultBlocked = true; }
    return getConfig();
  }
  async function commit(next, others) {
    if (vaultBlocked || writing) throw new Error('配置暂不可写');
    writing = true;
    try {
      const payload = { ...next, profiles: Object.fromEntries(others) };
      const br = global.__QUIZ_BRIDGE__;
      if (br && typeof br.aiVaultSet === 'function') await br.aiVaultSet(payload);
      else if (br && (br.aiVaultGet || br.platform === 'android-webview' || br.platform === 'tauri')) throw new Error();
      else global.localStorage.setItem(LS_VAULT_KEY, JSON.stringify(payload));
      currentCfg = next;
      otherProfiles = others;
      return getConfig();
    } finally { writing = false; }
  }
  async function saveConfig(cfg) {
    const next = normConfig(cfg), others = new Map(otherProfiles);
    if (next.provider !== currentCfg.provider) others.set(currentCfg.provider, getConfig());
    others.delete(next.provider);
    return commit(next, others);
  }
  async function clearKey(id = currentCfg.provider) {
    const cleared = { ...profile(id), apiKey: '' };
    if (id === currentCfg.provider) return saveConfig(cleared);
    const others = new Map(otherProfiles);
    if (others.has(id)) others.set(id, cleared);
    return commit(getConfig(), others);
  }


  function setMockTransport(adapter) {
    mockTransport = adapter || null;
  }

  function buildAuthHeaders(cfg) {
    const hdrs = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) hdrs.Authorization = 'Bearer ' + cfg.apiKey;
    return hdrs;
  }

  function nextReqId(prefix) {
    seq += 1;
    return (prefix || 'ai_') + Date.now() + '_' + seq;
  }

  function describeHttpError(status, rawBody) {
    let detail = '';
    try {
      const obj = JSON.parse(String(rawBody || ''));
      if (obj && obj.error && typeof obj.error.message === 'string') detail = obj.error.message;
      else if (obj && typeof obj.message === 'string') detail = obj.message;
    } catch (e) {
      detail = String(rawBody || '').trim().slice(0, 140);
    }
    if (status === 401 || status === 403) return 'API Key 无效或无权限（HTTP ' + status + '）' + (detail ? '：' + detail : '');
    if (status === 404) return '接口路径不存在，请检查 Base URL 与模型名（HTTP 404）';
    if (status === 429) return '请求频率超限或余额不足（HTTP 429）' + (detail ? '：' + detail : '');
    if (status >= 500) return 'AI 服务端暂时繁忙（HTTP ' + status + '）';
    return 'AI 服务返回错误（HTTP ' + status + '）' + (detail ? '：' + detail : '');
  }

  function extractDeltaFromSsePayload(dataStr) {
    try {
      const obj = JSON.parse(dataStr);
      const ch = obj && Array.isArray(obj.choices) ? obj.choices[0] : null;
      if (!ch) return '';
      if (ch.delta && typeof ch.delta.content === 'string') return ch.delta.content;
      if (ch.message && typeof ch.message.content === 'string') return ch.message.content;
      if (typeof ch.text === 'string') return ch.text;
      return '';
    } catch (e) {
      return '';
    }
  }

  function extractContentFromFullBody(bodyText) {
    const raw = String(bodyText || '');
    const obj = JSON.parse(raw);
    const ch = obj && Array.isArray(obj.choices) ? obj.choices[0] : null;
    if (!ch) throw new Error('响应缺少 choices 字段');
    if (ch.message && typeof ch.message.content === 'string') return ch.message.content;
    if (typeof ch.text === 'string') return ch.text;
    return '';
  }

  function stripAndParseJson(rawText) {
    let s = String(rawText || '').replace(/^\uFEFF/, '').trim();
    const fence = s.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
    if (fence && fence[1]) s = fence[1].trim();
    const firstArr = s.indexOf('[');
    const firstObj = s.indexOf('{');
    let start = -1;
    let end = -1;
    if (firstArr >= 0 && (firstObj < 0 || firstArr < firstObj)) {
      start = firstArr;
      end = s.lastIndexOf(']');
    } else if (firstObj >= 0) {
      start = firstObj;
      end = s.lastIndexOf('}');
    }
    if (start >= 0 && end > start) s = s.slice(start, end + 1);
    s = s.replace(/,\s*([}\]])/g, '$1').trim();
    return JSON.parse(s);
  }

  function handleNativeStreamEvent(evt) {
    if (!evt || !evt.reqId) return;
    const entry = activeStreams.get(evt.reqId);
    if (!entry || entry.finished) return;
    entry.resetIdle();

    if (evt.type === 'sse') {
      const piece = extractDeltaFromSsePayload(evt.data);
      if (piece) {
        entry.fullText += piece;
        if (entry.onDelta) entry.onDelta(piece, entry.fullText);
      }
      return;
    }
    if (evt.type === 'raw') {
      try {
        const content = extractContentFromFullBody(evt.data);
        if (content) {
          entry.fullText += content;
          if (entry.onDelta) entry.onDelta(content, entry.fullText);
        }
      } catch (e) {}
      return;
    }
    if (evt.type === 'done') {
      entry.finish('done');
      return;
    }
    if (evt.type === 'cancelled') {
      entry.finish('cancelled');
      return;
    }
    if (evt.type === 'error') {
      const msg = evt.status ? describeHttpError(evt.status, evt.data || evt.message) : (evt.message || '流式连接失败');
      entry.finish('error', new Error(msg));
    }
  }

  function streamChat(messages, opts) {
    const o = opts || {};
    const cfg = o.config ? normConfig(o.config) : currentCfg;
    const v = validateEndpoint(cfg.baseUrl);
    if (!v.ok) {
      const err = new Error(v.error);
      if (o.onError) o.onError(err);
      return { reqId: '', cancel: () => {}, promise: Promise.reject(err) };
    }
    if (!cfg.model) {
      const err = new Error('请先在设置中填写模型名称');
      if (o.onError) o.onError(err);
      return { reqId: '', cancel: () => {}, promise: Promise.reject(err) };
    }

    const reqId = nextReqId('ais_');
    const url = buildChatCompletionsUrl(cfg.baseUrl);
    const bodyObj = {
      model: cfg.model,
      messages: Array.isArray(messages) ? messages : [],
      temperature: typeof o.temperature === 'number' ? o.temperature : 0.4,
      stream: true
    };
    if (o.maxTokens) bodyObj.max_tokens = o.maxTokens;

    let cancelImpl = () => {};
    let entryRef = null;

    const promise = new Promise((resolve, reject) => {
      let idleTimer = null;
      const entry = {
        reqId,
        fullText: '',
        finished: false,
        onDelta: o.onDelta || null,
        resetIdle() {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(() => {
            cancelImpl();
            entry.finish('error', new Error('流式响应超时，请稍后重试'));
          }, o.idleTimeoutMs || STREAM_IDLE_MS);
        },
        finish(kind, errObj) {
          if (entry.finished) return;
          entry.finished = true;
          if (idleTimer) clearTimeout(idleTimer);
          activeStreams.delete(reqId);
          if (kind === 'done') {
            if (o.onDone) o.onDone(entry.fullText);
            resolve({ ok: true, text: entry.fullText, cancelled: false });
          } else if (kind === 'cancelled') {
            if (o.onDone) o.onDone(entry.fullText, true);
            resolve({ ok: false, text: entry.fullText, cancelled: true });
          } else {
            const err = errObj || new Error('AI 生成失败');
            if (o.onError) o.onError(err);
            reject(err);
          }
        }
      };
      entryRef = entry;
      activeStreams.set(reqId, entry);
      entry.resetIdle();

      const reqPayload = {
        reqId,
        method: 'POST',
        url,
        headers: buildAuthHeaders(cfg),
        body: JSON.stringify(bodyObj),
        timeoutMs: o.timeoutMs || DEFAULT_TIMEOUT_MS
      };

      // Priority 1: Mock transport for automated verification
      if (mockTransport && typeof mockTransport.streamChat === 'function') {
        let mockCancel = null;
        cancelImpl = () => {
          if (typeof mockCancel === 'function') mockCancel();
          entry.finish('cancelled');
        };
        try {
          const ret = mockTransport.streamChat(reqPayload, {
            onDelta: (piece) => {
              if (entry.finished) return;
              entry.resetIdle();
              if (piece) {
                entry.fullText += piece;
                if (entry.onDelta) entry.onDelta(piece, entry.fullText);
              }
            },
            onDone: () => entry.finish('done'),
            onError: (err) => entry.finish('error', err instanceof Error ? err : new Error(String(err)))
          });
          if (ret && typeof ret.cancel === 'function') mockCancel = ret.cancel;
        } catch (e) {
          entry.finish('error', e);
        }
        return;
      }

      // Priority 2: Native shell proxy (zero CORS on Windows Rust / Android Kotlin)
      const br = global.__QUIZ_BRIDGE__;
      if (br && br.capabilities && br.capabilities.canAiProxy && typeof br.aiStreamStart === 'function') {
        cancelImpl = () => {
          if (typeof br.aiStreamCancel === 'function') br.aiStreamCancel(reqId);
          entry.finish('cancelled');
        };
        Promise.resolve(br.aiStreamStart(reqPayload)).catch((e) => {
          entry.finish('error', e instanceof Error ? e : new Error(String(e)));
        });
        return;
      }

      // Priority 3: Offline HTML / browser direct fetch fallback
      const ac = (typeof AbortController === 'function') ? new AbortController() : null;
      cancelImpl = () => {
        if (ac) ac.abort();
        entry.finish('cancelled');
      };
      fetch(url, {
        method: 'POST',
        headers: reqPayload.headers,
        body: reqPayload.body,
        signal: ac ? ac.signal : undefined
      }).then(async (resp) => {
        if (!resp.ok) {
          const t = await resp.text().catch(() => '');
          entry.finish('error', new Error(describeHttpError(resp.status, t)));
          return;
        }
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('text/event-stream') || !resp.body || typeof resp.body.getReader !== 'function') {
          const t = await resp.text();
          try {
            const c = extractContentFromFullBody(t);
            if (c) {
              entry.fullText += c;
              if (entry.onDelta) entry.onDelta(c, entry.fullText);
            }
          } catch (e) {}
          entry.finish('done');
          return;
        }
        const reader = resp.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buf = '';
        while (!entry.finished) {
          const { done, value } = await reader.read();
          if (done) break;
          entry.resetIdle();
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() || '';
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i].trim();
            if (!ln || ln.startsWith(':')) continue;
            if (ln.startsWith('data:')) {
              const payload = ln.slice(5).trim();
              if (payload === '[DONE]') { entry.finish('done'); return; }
              const piece = extractDeltaFromSsePayload(payload);
              if (piece) {
                entry.fullText += piece;
                if (entry.onDelta) entry.onDelta(piece, entry.fullText);
              }
            }
          }
        }
        entry.finish('done');
      }).catch((err) => {
        if (entry.finished) return;
        const msg = (err && err.name === 'AbortError')
          ? '已停止生成'
          : '浏览器直连被拦截（可能是 CORS 跨域或断网），建议使用 Windows/Android 客户端或支持跨域的端点';
        if (err && err.name === 'AbortError') entry.finish('cancelled');
        else entry.finish('error', new Error(msg));
      });
    });

    return {
      reqId,
      cancel: () => {
        if (entryRef && !entryRef.finished) cancelImpl();
      },
      promise
    };
  }

  async function rawCompleteOnce(messages, opts) {
    const o = opts || {};
    const cfg = o.config ? normConfig(o.config) : currentCfg;
    const v = validateEndpoint(cfg.baseUrl);
    if (!v.ok) throw new Error(v.error);
    if (!cfg.model) throw new Error('请先在设置中填写模型名称');

    const reqId = o.reqId || nextReqId('aij_');
    const url = buildChatCompletionsUrl(cfg.baseUrl);
    const bodyObj = {
      model: cfg.model,
      messages: Array.isArray(messages) ? messages : [],
      temperature: typeof o.temperature === 'number' ? o.temperature : 0.25,
      stream: false
    };
    if (o.maxTokens) bodyObj.max_tokens = o.maxTokens;
    const reqPayload = {
      reqId,
      method: 'POST',
      url,
      headers: buildAuthHeaders(cfg),
      body: JSON.stringify(bodyObj),
      timeoutMs: o.timeoutMs || DEFAULT_TIMEOUT_MS
    };

    let res;
    if (mockTransport && typeof mockTransport.httpRequest === 'function') {
      res = await mockTransport.httpRequest(reqPayload);
    } else {
      const br = global.__QUIZ_BRIDGE__;
      if (br && br.capabilities && br.capabilities.canAiProxy && typeof br.aiHttpRequest === 'function') {
        res = await br.aiHttpRequest(reqPayload);
      } else {
        const ac = (typeof AbortController === 'function') ? new AbortController() : null;
        const timer = setTimeout(() => { if (ac) ac.abort(); }, reqPayload.timeoutMs);
        try {
          const resp = await fetch(url, {
            method: 'POST',
            headers: reqPayload.headers,
            body: reqPayload.body,
            signal: ac ? ac.signal : undefined
          });
          const text = await resp.text();
          res = { ok: resp.ok, status: resp.status, contentType: resp.headers.get('content-type') || '', body: text, error: null };
        } catch (err) {
          const isAbort = err && err.name === 'AbortError';
          res = {
            ok: false, status: 0, contentType: '', body: '',
            error: isAbort ? '请求超时，请检查网络或缩短分段长度' : '浏览器直连被拦截（可能是 CORS 或断网），建议使用桌面或安卓客户端'
          };
        } finally {
          clearTimeout(timer);
        }
      }
    }

    if (!res) throw new Error('未收到 AI 服务响应');
    if (res.error) throw new Error(String(res.error));
    if (!res.ok) throw new Error(describeHttpError(res.status || 0, res.body));
    return extractContentFromFullBody(res.body);
  }

  async function completeJson(messages, opts) {
    const o = opts || {};
    const retries = typeof o.retries === 'number' ? o.retries : 1;
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const text = await rawCompleteOnce(messages, o);
        const parsed = stripAndParseJson(text);
        return { ok: true, data: parsed, rawText: text, attempts: attempt + 1 };
      } catch (err) {
        lastErr = err;
        const msg = (err && err.message) ? err.message : String(err);
        // Never retry auth / cancellation / endpoint validation errors
        if (/取消|API Key 无效|401|403|404|HTTPS|Host|主机名|CORS|未配置/.test(msg)) break;
        if (attempt >= retries) break;
      }
    }
    throw lastErr || new Error('AI JSON 解析失败');
  }

  function cancelRequest(reqId) {
    if (!reqId) return;
    const entry = activeStreams.get(reqId);
    if (entry && !entry.finished) entry.finish('cancelled');
    const br = global.__QUIZ_BRIDGE__;
    if (br && typeof br.aiStreamCancel === 'function') br.aiStreamCancel(reqId);
  }

  async function testConnection(overrideCfg) {
    const started = Date.now();
    const cfg = overrideCfg ? normConfig(overrideCfg) : currentCfg;
    try {
      const reply = await rawCompleteOnce(
        [{ role: 'user', content: '请只回复 OK 两个字母。' }],
        { config: cfg, timeoutMs: 20000, maxTokens: 16, temperature: 0 }
      );
      return {
        ok: true,
        latencyMs: Date.now() - started,
        reply: String(reply || '').trim().slice(0, 40),
        error: ''
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        reply: '',
        error: (err && err.message) ? err.message : String(err)
      };
    }
  }

  // ===== Grounded Domain Prompts & Normalizers =====
  function stripTags(html) {
    return String(html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  function buildQuestionAnchor(q, ctx) {
    const c = ctx || {};
    const lines = [
      `【课程】${c.courseTitle || '专业课'}`,
      `【题型】${q.kind} · 【题号】${q.num || q.id}`,
      `【题干】${stripTags(q.stem)}`
    ];
    if (Array.isArray(q.options) && q.options.length > 0) {
      const order = Array.isArray(c.optOrder) && c.optOrder.length > 0 ? c.optOrder : q.options.map(o => o.key);
      const disp = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      order.forEach((origK, i) => {
        const opt = q.options.find(x => x.key === origK);
        if (opt) lines.push(`${disp[i] || origK}. ${stripTags(opt.html)}`);
      });
    }
    if (c.wrongChoiceLine) lines.push(c.wrongChoiceLine);
    if (c.correctLabel) lines.push(`【标准参考答案（必须以此为唯一依据，严禁编造）】${c.correctLabel}`);
    if (q.expBrief) lines.push(`【题库内置解析】${stripTags(q.expBrief)}`);
    return lines.join('\n');
  }

  function buildSocraticMessages(q, ctx) {
    const c = ctx || {};
    const step = c.step || 1;
    const anchor = buildQuestionAnchor(q, c);
    const sys = [
      '你是 Serenty 内置的高校专业课一对一私教，风格克制、清晰、绝不说教和废话。',
      '必须严格以题目提供的【标准参考答案】与【题库内置解析】为事实锚点，绝不可推翻标准答案或瞎编公式。',
      '输出简洁的中文（可用少量清晰公式符号，不使用复杂 LaTeX 宏）。'
    ].join('\n');

    const msgs = [{ role: 'system', content: sys }];
    if (step === 1) {
      msgs.push({
        role: 'user',
        content: anchor + '\n\n请执行【第 1 步 · 苏格拉底点拨】：不要直接念答案，用 2～3 句直觉提示 + 1 个关键反问，帮我顺着自己的误区自己想通。'
      });
    } else if (step === 2) {
      msgs.push({
        role: 'user',
        content: anchor + '\n\n请执行【第 2 步 · 原理拆解】：给出：① 核心物理/学科直觉（1 句）；② 清晰因果推导（2～4 步）；③ 考场防坑口诀（1 句）。'
      });
    } else {
      msgs.push({ role: 'user', content: anchor });
      if (Array.isArray(c.history)) {
        c.history.slice(-6).forEach(m => {
          if (m && m.role && m.content) msgs.push({ role: m.role, content: String(m.content) });
        });
      }
      if (c.userFollowUp) msgs.push({ role: 'user', content: String(c.userFollowUp) });
    }
    return msgs;
  }

  function buildVariantMessages(q, ctx) {
    const anchor = buildQuestionAnchor(q, ctx);
    return [
      {
        role: 'system',
        content: '你是高校专业课命题助教。请严格只输出 1 个合法 JSON 对象，不要包含 Markdown 代码块或任何多余解释。'
      },
      {
        role: 'user',
        content: [
          anchor,
          '',
          '请基于上述同一核心考点，出一道【风格一致但换条件/换情景/换陷阱的变式题】方便我当场检验是否真懂。',
          'JSON 格式要求（选择题优先）：',
          '{"kind":"single","stem":"变式题干","options":[{"key":"A","html":"选项A"},{"key":"B","html":"选项B"},{"key":"C","html":"选项C"},{"key":"D","html":"选项D"}],"answer":["A"],"expBrief":"精炼解析"}'
        ].join('\n')
      }
    ];
  }

  function normalizeVariantQuestion(rawObj, origQ) {
    if (!rawObj || typeof rawObj !== 'object' || !rawObj.stem) return null;
    const stem = String(rawObj.stem).trim();
    if (!stem) return null;
    const baseId = String((origQ && origQ.id) || 'Q').replace(/[^a-zA-Z0-9_-]/g, '');
    const id = 'VAR-' + baseId + '-' + Date.now().toString(36).slice(-5);
    const kindRaw = String(rawObj.kind || (Array.isArray(rawObj.options) ? 'single' : 'judge')).toLowerCase();

    const out = {
      id,
      num: '变式',
      kind: 'single',
      groupId: (origQ && origQ.groupId) || 'g-default',
      topicId: (origQ && origQ.topicId) || 't-default',
      source: 'AI 变式 · ' + ((origQ && (origQ.num || origQ.id)) || ''),
      stem,
      expBrief: String(rawObj.expBrief || rawObj.explanation || '').trim(),
      tags: ['AI变式'],
      _isVariant: true,
      _parentQid: (origQ && origQ.id) || ''
    };

    if ((kindRaw === 'single' || kindRaw === 'multi') && Array.isArray(rawObj.options) && rawObj.options.length >= 2) {
      const disp = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      out.options = rawObj.options.slice(0, 6).map((opt, idx) => ({
        key: String((opt && opt.key) || disp[idx]).toUpperCase().slice(0, 1),
        html: String((opt && (opt.html || opt.text)) || opt || '').trim(),
        note: ''
      }));
      let ans = rawObj.answer;
      if (typeof ans === 'string') ans = ans.toUpperCase().replace(/[^A-H]/g, '').split('');
      if (!Array.isArray(ans)) ans = [out.options[0].key];
      ans = Array.from(new Set(ans.map(x => String(x).toUpperCase().slice(0, 1)).filter(k => out.options.some(o => o.key === k))));
      if (ans.length === 0) ans = [out.options[0].key];
      out.answer = ans;
      out.kind = ans.length > 1 ? 'multi' : 'single';
      out.allowOptionShuffle = true;
      return out;
    }

    if (kindRaw === 'judge' || typeof rawObj.answer === 'boolean' || typeof rawObj.answerBool === 'boolean') {
      out.kind = 'judge';
      out.answer = typeof rawObj.answer === 'boolean' ? rawObj.answer : !!rawObj.answerBool;
      return out;
    }

    out.kind = 'flashcard';
    out.answerHtml = String(rawObj.answerHtml || rawObj.answer || out.expBrief || '').trim();
    return out;
  }

  function buildChunkExtractMessages(chunkText, meta) {
    const m = meta || {};
    const prefix = 'P' + (m.idx || 1) + '-';
    return [
      {
        role: 'system',
        content: '你是高校专业课出题助教。请严格只输出一个纯 JSON 数组（questions），不要包含 Markdown 代码围栏或额外说明文字。'
      },
      {
        role: 'user',
        content: [
          `请从下方第 ${m.idx || 1}/${m.total || 1} 段资料中提取关键考点题目（3～12 题）。`,
          `每题 id 请使用 "${prefix}1", "${prefix}2"... 格式；`,
          '题型字段：single/multi（options:[{key,html}], answer:["A"]）、judge（answer:true/false）、flashcard（answerHtml）。每题附 expBrief。',
          '--- 资料正文 ---',
          String(chunkText || '').slice(0, 6000)
        ].join('\n')
      }
    ];
  }

  function buildNoticeExtractMessages(rawText, knownCourses, nowIso) {
    const courseHint = Array.isArray(knownCourses) && knownCourses.length > 0
      ? knownCourses.join('、')
      : '无预设课程';
    return [
      {
        role: 'system',
        content: '你是大学教务与日程整理助手。请把群通知拆解为待办数组，严格只输出纯 JSON 数组，不要多余解释。'
      },
      {
        role: 'user',
        content: [
          `当前时间：${nowIso || new Date().toISOString()}`,
          `已知课程：${courseHint}`,
          '输出 JSON 数组，每项格式：{"title":"简短行动标题","dueDate":"YYYY-MM-DD","dueTime":"HH:MM","courseName":"匹配到的课程名或空字符串"}。只有明确截止才填写 dueDate 和 dueTime，未注明的字段留空。活动开始和结束不视为截止，时间区间与地点保留在标题。',
          '--- 通知原文 ---',
          String(rawText || '').slice(0, 4000)
        ].join('\n')
      }
    ];
  }

  function buildTodayBriefMessages(ctx) {
    const c = ctx || {};
    return [
      {
        role: 'system',
        content: '你是极简克制的个人学术助理。请用 2～3 句平实中文给出此刻最重要的行动建议，绝不使用感叹号轰炸或废话开场。'
      },
      {
        role: 'user',
        content: JSON.stringify({
          nextClass: c.nextClassText || '今日无课',
          nearestExam: c.nearestExamText || '暂无近期考试',
          todosCount: c.todosCount || 0,
          dueConsolidation: c.dueConsolidation || 0,
          urgentTodoTitles: Array.isArray(c.urgentTodoTitles) ? c.urgentTodoTitles.slice(0, 4) : []
        })
      }
    ];
  }

  UQ.aiClient = {
    PRESETS,
    profile,
    loadConfig,
    saveConfig,
    clearKey,
    getConfig,
    getProviderLabel,
    isConfigured,
    validateEndpoint,
    buildChatCompletionsUrl,
    streamChat,
    completeJson,
    cancelRequest,
    testConnection,
    handleNativeStreamEvent,
    setMockTransport,
    buildSocraticMessages,
    buildVariantMessages,
    normalizeVariantQuestion,
    buildChunkExtractMessages,
    buildNoticeExtractMessages,
    buildTodayBriefMessages,
    stripAndParseJson
  };
})(window);
