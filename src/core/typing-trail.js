(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const POOL_SIZE = 8;
  const UNSUPPORTED_TYPES = new Set([
    'password', 'hidden', 'file', 'checkbox', 'radio',
    'button', 'submit', 'reset', 'color', 'range', 'image'
  ]);

  let enabled = true;
  let globalBound = false;
  let measureCtx = null;
  let canvasChecked = false;
  let mirrorEl = null;

  const attachedSet = new WeakMap(); // el -> state
  const activeStates = new Set();    // states currently running RAF loop
  const stats = {
    mountedCount: 0,
    pulseCount: 0,
    ghostSpawns: 0,
    wakeSpawns: 0
  };

  function prefersReduced() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isEligibleInput(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute('data-no-trail')) return false;
    if (el.readOnly || el.disabled) return false;
    if (el.tagName !== 'INPUT') return false;
    const type = String(el.getAttribute('type') || 'text').toLowerCase();
    if (UNSUPPORTED_TYPES.has(type)) return false;
    if (el.id === 'campus-p' || el.id === 'campus-c' || el.id === 'ai-api-key') return false;
    return true;
  }

  function isEligibleTextarea(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName !== 'TEXTAREA') return false;
    if (el.hasAttribute('data-no-trail') || el.readOnly || el.disabled) return false;
    return true;
  }

  function getMeasureCtx() {
    if (canvasChecked) return measureCtx;
    canvasChecked = true;
    try {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    } catch (e) {
      measureCtx = null;
    }
    return measureCtx;
  }

  function ensureMirror() {
    if (mirrorEl && mirrorEl.parentNode) return mirrorEl;
    mirrorEl = document.createElement('span');
    mirrorEl.className = 'typing-trail-mirror';
    mirrorEl.setAttribute('aria-hidden', 'true');
    mirrorEl.style.cssText = [
      'position:fixed',
      'left:-9999px',
      'top:-9999px',
      'visibility:hidden',
      'pointer-events:none',
      'white-space:pre',
      'margin:0',
      'padding:0',
      'border:0'
    ].join(';');
    document.body.appendChild(mirrorEl);
    return mirrorEl;
  }

  function measureTextWidth(text, m) {
    if (!text) return 0;
    const ctx = getMeasureCtx();
    if (ctx) {
      const fontStr = `${m.fontStyle} ${m.fontWeight} ${m.fontSize} ${m.fontFamily}`;
      if (ctx.font !== fontStr) ctx.font = fontStr;
      let w = ctx.measureText(text).width;
      if (m.letterSpacingPx > 0) {
        w += m.letterSpacingPx * Math.max(0, Array.from(text).length - 1);
      }
      return w;
    }
    const el = ensureMirror();
    el.style.fontFamily = m.fontFamily;
    el.style.fontSize = m.fontSize;
    el.style.fontWeight = m.fontWeight;
    el.style.fontStyle = m.fontStyle;
    el.style.letterSpacing = m.letterSpacing;
    el.textContent = text;
    return el.getBoundingClientRect().width;
  }

  function extractDelta(prevVal, nextVal) {
    const a = String(prevVal || '');
    const b = String(nextVal || '');
    if (a === b) return null;
    if (b.length > a.length) {
      let i = 0;
      const minLen = Math.min(a.length, b.length);
      while (i < minLen && a.charCodeAt(i) === b.charCodeAt(i)) i++;
      let jA = a.length - 1;
      let jB = b.length - 1;
      while (jA >= i && jB >= i && a.charCodeAt(jA) === b.charCodeAt(jB)) { jA--; jB--; }
      const inserted = b.slice(i, jB + 1);
      return {
        isInsert: true,
        text: (inserted || b.slice(-1)).slice(-4),
        prefixBefore: b.slice(0, i),
        prefixAfter: b.slice(0, jB + 1)
      };
    }
    let i = 0;
    const minLen = Math.min(a.length, b.length);
    while (i < minLen && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    const removed = a.slice(i, i + (a.length - b.length)).slice(0, 2);
    return {
      isInsert: false,
      text: removed,
      prefixBefore: a.slice(0, i + removed.length),
      prefixAfter: b.slice(0, i)
    };
  }

  function createLayer(el) {
    const host = el.parentElement;
    if (!host) return null;
    const hostCs = global.getComputedStyle(host);
    if (hostCs.position === 'static') host.classList.add('typing-trail-host');

    const layer = document.createElement('div');
    layer.className = 'typing-trail-layer';
    layer.setAttribute('aria-hidden', 'true');

    const wake = document.createElement('span');
    wake.className = 'typing-trail-wake';
    layer.appendChild(wake);

    const spark = document.createElement('span');
    spark.className = 'typing-trail-spark';
    layer.appendChild(spark);

    const pool = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const g = document.createElement('span');
      g.className = 'typing-trail-ghost';
      layer.appendChild(g);
      pool.push(g);
    }

    host.appendChild(layer);
    return {
      host,
      layer,
      wake,
      spark,
      pool,
      cursor: 0,
      metrics: null,
      rafId: 0,
      lastTs: 0,
      active: false,
      targetX: 0,
      headX: 0,
      tailX: 0,
      energy: 0,
      dir: 1
    };
  }

  function syncLayerRect(el, st) {
    const { host, layer } = st;
    if (!host.contains(el)) return null;
    if (!host.contains(layer)) host.appendChild(layer);
    const elCs = global.getComputedStyle(el);
    const padL = parseFloat(elCs.paddingLeft) || 0;
    const padR = parseFloat(elCs.paddingRight) || 0;
    const bL = parseFloat(elCs.borderLeftWidth) || 0;
    const bR = parseFloat(elCs.borderRightWidth) || 0;
    const bT = parseFloat(elCs.borderTopWidth) || 0;
    const bB = parseFloat(elCs.borderBottomWidth) || 0;
    const elW = el.offsetWidth;
    const elH = el.offsetHeight;

    const left = el.offsetLeft + bL + padL;
    const top = el.offsetTop + bT;
    const width = Math.max(0, elW - bL - bR - padL - padR);
    const height = Math.max(0, elH - bT - bB);
    layer.style.left = left + 'px';
    layer.style.top = top + 'px';
    layer.style.width = width + 'px';
    layer.style.height = height + 'px';
    layer.style.fontFamily = elCs.fontFamily;
    layer.style.fontSize = elCs.fontSize;
    layer.style.fontWeight = elCs.fontWeight;
    layer.style.fontStyle = elCs.fontStyle;
    layer.style.letterSpacing = elCs.letterSpacing;
    layer.style.lineHeight = height + 'px';

    const lsRaw = elCs.letterSpacing;
    const letterSpacingPx = (lsRaw && lsRaw !== 'normal') ? (parseFloat(lsRaw) || 0) : 0;
    const m = {
      width,
      height,
      elW,
      elH,
      fontStyle: elCs.fontStyle || 'normal',
      fontWeight: elCs.fontWeight || '400',
      fontSize: elCs.fontSize || '14px',
      fontFamily: elCs.fontFamily || 'sans-serif',
      letterSpacing: lsRaw || 'normal',
      letterSpacingPx
    };
    st.metrics = m;
    return m;
  }

  function applyWakeVisual(st) {
    const m = st.metrics;
    if (!m || m.width <= 0) return;
    const alpha = Math.max(0, Math.min(1, st.energy));
    let x, w, sparkX;
    if (st.dir >= 0) {
      const right = Math.max(st.headX, st.tailX);
      const left = Math.min(st.headX, st.tailX);
      w = Math.min(82, Math.max(right - left, st.energy > 0.06 ? 15 * st.energy : 0));
      x = Math.max(0, Math.min(m.width - 1, right - w));
      w = Math.max(0, Math.min(w, m.width - x));
      sparkX = Math.max(0, Math.min(m.width - 1, right));
    } else {
      const left = Math.min(st.headX, st.tailX);
      const right = Math.max(st.headX, st.tailX);
      w = Math.min(62, Math.max(right - left, st.energy > 0.06 ? 12 * st.energy : 0));
      x = Math.max(0, Math.min(m.width - 1, left));
      w = Math.max(0, Math.min(w, m.width - x));
      sparkX = x;
    }
    st.wake.style.transform = `translate3d(${x.toFixed(2)}px, -50%, 0) scaleX(${(w / 100).toFixed(4)})`;
    st.wake.style.opacity = alpha.toFixed(3);
    st.spark.style.transform = `translate3d(${(sparkX - 1.75).toFixed(2)}px, -50%, 0) scale(${(0.5 + 0.5 * alpha).toFixed(3)})`;
    st.spark.style.opacity = (alpha * 0.92).toFixed(3);
  }

  function stopWake(st) {
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    st.active = false;
    st.energy = 0;
    st.lastTs = 0;
    activeStates.delete(st);
    if (st.wake) st.wake.style.opacity = '0';
    if (st.spark) st.spark.style.opacity = '0';
  }

  function ensureWakeLoop(st, el) {
    if (st.rafId) return;
    activeStates.add(st);
    st.lastTs = performance.now();
    const tick = (ts) => {
      if (!el.isConnected || !enabled || !st.active) {
        stopWake(st);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (ts - st.lastTs) / 1000));
      st.lastTs = ts;
      st.headX += (st.targetX - st.headX) * (1 - Math.exp(-32 * dt));
      st.tailX += (st.targetX - st.tailX) * (1 - Math.exp(-11.5 * dt));
      st.energy *= Math.exp(-7.2 * dt);
      applyWakeVisual(st);
      if (
        Math.abs(st.targetX - st.tailX) < 0.35 &&
        Math.abs(st.targetX - st.headX) < 0.25 &&
        st.energy < 0.015
      ) {
        stopWake(st);
        return;
      }
      st.rafId = requestAnimationFrame(tick);
    };
    st.rafId = requestAnimationFrame(tick);
  }

  function playGhost(st, visibleText, clampedX, isInsert) {
    const g = st.pool[st.cursor % POOL_SIZE];
    st.cursor = (st.cursor + 1) % POOL_SIZE;
    if (g._uqAnim) {
      try { g._uqAnim.cancel(); } catch (e) {}
      g._uqAnim = null;
    }
    g.textContent = visibleText;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const startX = isInsert ? (clampedX - 5.5) : clampedX;
    const endX = isInsert ? clampedX : (clampedX + 5.5);
    const startOp = isInsert ? (isDark ? 0.34 : 0.28) : (isDark ? 0.26 : 0.20);
    const dur = isInsert ? 250 : 175;
    if (typeof g.animate === 'function') {
      g.style.opacity = '0';
      const anim = g.animate(
        [
          { opacity: startOp, transform: `translate3d(${startX.toFixed(1)}px, 0, 0)` },
          { opacity: 0, transform: `translate3d(${endX.toFixed(1)}px, 0, 0)` }
        ],
        { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'none' }
      );
      g._uqAnim = anim;
      anim.onfinish = () => { if (g._uqAnim === anim) g._uqAnim = null; };
    } else {
      g.style.transform = `translate3d(${endX.toFixed(1)}px, 0, 0)`;
      g.style.opacity = String(startOp);
      clearTimeout(g._uqTimer);
      g._uqTimer = setTimeout(() => { g.style.opacity = '0'; }, dur);
    }
    stats.ghostSpawns++;
  }

  function playTrail(el, st, prevVal, nextVal) {
    if (!enabled || prefersReduced() || !isEligibleInput(el)) return false;
    if (!el.isConnected || !st.host || !st.host.isConnected) return false;
    const delta = extractDelta(prevVal, nextVal);
    if (!delta) return false;

    const m = (st.metrics && el.offsetWidth === st.metrics.elW && el.offsetHeight === st.metrics.elH)
      ? st.metrics
      : syncLayerRect(el, st);
    if (!m || m.width < 12) return false;

    const scrollX = el.scrollLeft || 0;
    const rawBefore = measureTextWidth(delta.prefixBefore, m) - scrollX;
    const rawAfter = measureTextWidth(delta.prefixAfter, m) - scrollX;
    const clampedAfter = Math.max(0, Math.min(m.width, rawAfter));
    const stepW = Math.abs(rawAfter - rawBefore);

    // 1. Continuous spring-damped wake + leading spark
    if (!st.active) {
      st.headX = clampedAfter;
      st.tailX = delta.isInsert
        ? Math.max(0, clampedAfter - Math.min(28, Math.max(14, stepW)))
        : Math.min(m.width, clampedAfter + Math.min(22, Math.max(12, stepW)));
      st.energy = delta.isInsert ? 0.88 : 0.72;
    } else {
      st.headX = st.headX + (clampedAfter - st.headX) * 0.48;
      st.energy = Math.min(1, Math.max(st.energy * 0.72 + 0.56, delta.isInsert ? 0.82 : 0.66));
    }
    st.targetX = clampedAfter;
    st.dir = delta.isInsert ? 1 : -1;
    st.active = true;
    st.wake.classList.toggle('is-del', st.dir < 0);
    st.spark.classList.toggle('is-del', st.dir < 0);
    applyWakeVisual(st);
    ensureWakeLoop(st, el);
    stats.wakeSpawns++;

    // 2. GPU-only WAAPI character echo from fixed 8-node pool
    const visibleText = delta.text.replace(/\s+/g, ' ');
    if (visibleText) {
      const gWidth = measureTextWidth(visibleText, m);
      const anchorX = delta.isInsert ? (rawAfter - gWidth) : rawAfter;
      const clampedX = Math.max(-2, Math.min(m.width - 2, anchorX));
      playGhost(st, visibleText, clampedX, delta.isInsert);
    }

    stats.pulseCount++;
    return true;
  }

  function pulseTextareaGlow(el) {
    if (!enabled || prefersReduced() || !isEligibleTextarea(el)) return;
    el.classList.add('is-typing-glow');
    clearTimeout(el._uqGlowTimer);
    el._uqGlowTimer = setTimeout(() => el.classList.remove('is-typing-glow'), 220);
  }

  function attach(el) {
    if (isEligibleTextarea(el)) {
      if (attachedSet.has(el)) return attachedSet.get(el);
      const onTaInput = () => pulseTextareaGlow(el);
      el.addEventListener('input', onTaInput);
      const taSt = { textarea: true, destroy: () => el.removeEventListener('input', onTaInput) };
      attachedSet.set(el, taSt);
      return taSt;
    }
    if (!isEligibleInput(el)) return null;
    const existing = attachedSet.get(el);
    if (existing) {
      if (!existing.host || !existing.host.isConnected) {
        stopWake(existing);
        if (existing.layer && existing.layer.parentNode) existing.layer.parentNode.removeChild(existing.layer);
        const rebuilt = createLayer(el);
        if (rebuilt) Object.assign(existing, rebuilt);
      }
      return existing;
    }
    const layerInfo = createLayer(el);
    if (!layerInfo) return null;

    const st = Object.assign({
      prevVal: el.value || '',
      composing: false,
      compBase: undefined
    }, layerInfo);

    const onCompStart = () => {
      st.composing = true;
      st.compBase = el.value || '';
    };
    const onCompEnd = () => {
      st.composing = false;
      const next = el.value || '';
      const base = st.compBase !== undefined ? st.compBase : st.prevVal;
      playTrail(el, st, base, next);
      st.prevVal = next;
      st.compBase = undefined;
    };
    const onInput = () => {
      if (st.composing) return;
      const next = el.value || '';
      playTrail(el, st, st.prevVal, next);
      st.prevVal = next;
    };
    const onFocus = () => {
      st.prevVal = el.value || '';
      syncLayerRect(el, st);
    };
    const onBlur = () => {
      stopWake(st);
    };

    el.addEventListener('compositionstart', onCompStart);
    el.addEventListener('compositionend', onCompEnd);
    el.addEventListener('input', onInput);
    el.addEventListener('focus', onFocus);
    el.addEventListener('blur', onBlur);

    st.destroy = () => {
      stopWake(st);
      st.pool.forEach(g => {
        if (g._uqAnim) { try { g._uqAnim.cancel(); } catch (e) {} g._uqAnim = null; }
        clearTimeout(g._uqTimer);
      });
      el.removeEventListener('compositionstart', onCompStart);
      el.removeEventListener('compositionend', onCompEnd);
      el.removeEventListener('input', onInput);
      el.removeEventListener('focus', onFocus);
      el.removeEventListener('blur', onBlur);
      if (st.layer && st.layer.parentNode) st.layer.parentNode.removeChild(st.layer);
      attachedSet.delete(el);
    };

    attachedSet.set(el, st);
    stats.mountedCount++;
    return st;
  }

  function pulse(el, prevVal, nextVal) {
    if (!isEligibleInput(el)) return false;
    const st = attach(el);
    if (!st) return false;
    const ok = playTrail(el, st, prevVal, nextVal);
    st.prevVal = String(nextVal !== undefined ? nextVal : (el.value || ''));
    return ok;
  }

  function initGlobal() {
    if (globalBound) return;
    globalBound = true;
    document.addEventListener('focusin', (e) => {
      const target = e.target;
      if (isEligibleInput(target) || isEligibleTextarea(target)) {
        attach(target);
      }
    }, true);
    global.addEventListener('resize', () => {
      activeStates.forEach((st) => { st.metrics = null; });
    }, { passive: true });
  }

  function setEnabled(v) {
    enabled = !!v;
    document.documentElement.setAttribute('data-typing-trail', enabled ? 'on' : 'off');
    if (!enabled) {
      Array.from(activeStates).forEach((st) => stopWake(st));
    }
  }

  initGlobal();

  UQ.typingTrail = {
    attach,
    pulse,
    setEnabled,
    isEnabled: () => enabled,
    getStats: () => Object.assign({ enabled, activeLoops: activeStates.size }, stats)
  };
})(window);
