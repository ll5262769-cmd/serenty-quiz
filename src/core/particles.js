(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const MAX_DPR = 2;
  let fxCanvas = null;
  let fxCtx = null;
  let fxRaf = 0;
  let fxParticles = [];
  let fxRings = [];
  let fxW = 0;
  let fxH = 0;
  let fxLastTs = 0;

  let comboTimer = null;
  let comboAnchor = null;
  let comboStreak = 0;
  let fxEnabled = true;

  let activeOverlay = null; // splash or easter-egg controller

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function prefersReduced() {
    try {
      return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function getPalette() {
    if (isDark()) {
      return {
        bg: '#1F1E1D',
        bgAlpha: 'rgba(31, 30, 29, 0.94)',
        ink: [239, 236, 228],       // warm ivory
        inkSoft: [176, 171, 160],
        accent: [224, 134, 102],    // warm terracotta gold
        gold: [242, 198, 109],
        blue: [143, 178, 212],      // slate indigo (dark)
        green: [82, 183, 136],
        orbit: 'rgba(239, 236, 228, 0.14)',
        orbitDot: 'rgba(239, 236, 228, 0.34)',
        glint: '#EAC07B',
        subText: 'rgba(239, 236, 228, 0.68)',
        titleText: '#F5F2EB'
      };
    }
    return {
      bg: '#F5F4EF',
      bgAlpha: 'rgba(245, 244, 239, 0.95)',
      ink: [43, 41, 38],            // warm charcoal ink
      inkSoft: [110, 105, 96],
      accent: [201, 100, 66],       // warm terracotta
      gold: [212, 152, 54],
      blue: [63, 98, 134],          // engineering slate indigo
      green: [46, 125, 91],
      orbit: 'rgba(43, 41, 38, 0.11)',
      orbitDot: 'rgba(43, 41, 38, 0.28)',
      glint: '#C96442',
      subText: 'rgba(43, 41, 38, 0.62)',
      titleText: '#1F1E1C'
    };
  }

  function rgbStr(rgb, a) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function ensureFxCanvas() {
    if (fxCanvas && document.body.contains(fxCanvas)) return fxCanvas;
    fxCanvas = document.createElement('canvas');
    fxCanvas.id = 'serenty-fx-canvas';
    fxCanvas.setAttribute('aria-hidden', 'true');
    fxCanvas.style.cssText = [
      'position:fixed',
      'inset:0',
      'width:100%',
      'height:100%',
      'pointer-events:none',
      'z-index:120'
    ].join(';');
    document.body.appendChild(fxCanvas);
    fxCtx = fxCanvas.getContext('2d');
    resizeFxCanvas();
    global.addEventListener('resize', resizeFxCanvas, { passive: true });
    return fxCanvas;
  }

  function resizeFxCanvas() {
    if (!fxCanvas || !fxCtx) return;
    const dpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
    fxW = global.innerWidth || 1024;
    fxH = global.innerHeight || 768;
    fxCanvas.width = Math.max(1, Math.round(fxW * dpr));
    fxCanvas.height = Math.max(1, Math.round(fxH * dpr));
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function startFxLoop() {
    if (fxRaf) return;
    fxLastTs = performance.now();
    fxRaf = requestAnimationFrame(tickFx);
  }

  function tickFx(ts) {
    fxRaf = 0;
    if (document.hidden) {
      fxParticles.length = 0;
      fxRings.length = 0;
      if (fxCtx) fxCtx.clearRect(0, 0, fxW, fxH);
      return;
    }
    const dt = Math.min(0.05, Math.max(0.004, (ts - fxLastTs) / 1000));
    fxLastTs = ts;
    if (!fxCtx) return;
    fxCtx.clearRect(0, 0, fxW, fxH);

    // Update & draw expanding / contracting rings
    for (let i = fxRings.length - 1; i >= 0; i--) {
      const r = fxRings[i];
      r.t += dt;
      if (r.t >= r.life) {
        fxRings.splice(i, 1);
        continue;
      }
      const p = r.t / r.life;
      const ease = 1 - Math.pow(1 - p, 3);
      const rad = r.r0 + (r.r1 - r.r0) * ease;
      const alpha = r.alpha * (1 - p);
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, Math.max(0.5, rad), 0, Math.PI * 2);
      fxCtx.strokeStyle = rgbStr(r.color, alpha);
      fxCtx.lineWidth = r.lw * (1 - p * 0.55);
      if (r.dash) fxCtx.setLineDash(r.dash);
      fxCtx.stroke();
      fxCtx.restore();
    }

    // Update & draw particles batched by color + alpha bucket (minimal fill calls, zero per-frame GC)
    const fxBuckets = tickFx._buckets || (tickFx._buckets = new Map());
    fxBuckets.forEach(arr => { arr.length = 0; });
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const pt = fxParticles[i];
      pt.t += dt;
      if (pt.t >= pt.life) {
        fxParticles.splice(i, 1);
        continue;
      }
      const p = pt.t / pt.life;
      if (pt.curl) {
        const wave = Math.sin(pt.y * 0.028 + pt.seed + pt.t * 4.5) * pt.curl;
        pt.vx += wave * dt;
      }
      pt.vy += pt.gy * dt;
      const damp = Math.pow(pt.drag, dt * 60);
      pt.vx *= damp;
      pt.vy *= damp;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;

      let alpha = pt.alpha;
      if (p < pt.fadeIn) alpha *= (p / pt.fadeIn);
      else alpha *= Math.max(0, 1 - Math.pow((p - pt.fadeIn) / (1 - pt.fadeIn), pt.fadePow));
      if (alpha <= 0.02) continue;

      const rad = Math.max(0.45, pt.size * (pt.shrink ? (1 - p * 0.52) : 1));
      const ab = Math.min(5, Math.max(1, Math.round(alpha * 5)));
      const col = pt.color;
      const key = (col[0] << 16) | (col[1] << 8) | col[2] | (ab << 24);
      let list = fxBuckets.get(key);
      if (!list) { list = []; fxBuckets.set(key, list); }
      list.push(pt.x, pt.y, rad);
    }
    fxBuckets.forEach((arr, key) => {
      if (!arr.length) return;
      const ab = (key >>> 24) & 0x0f;
      const r = (key >>> 16) & 0xff;
      const g = (key >>> 8) & 0xff;
      const b = key & 0xff;
      fxCtx.fillStyle = `rgba(${r},${g},${b},${(ab * 0.2).toFixed(2)})`;
      fxCtx.beginPath();
      for (let j = 0; j < arr.length; j += 3) {
        const x = arr[j], y = arr[j + 1], rad = arr[j + 2];
        fxCtx.moveTo(x + rad, y);
        fxCtx.arc(x, y, rad, 0, Math.PI * 2);
      }
      fxCtx.fill();
    });

    if (fxParticles.length > 0 || fxRings.length > 0) {
      fxRaf = requestAnimationFrame(tickFx);
    }
  }

  function addParticle(opts) {
    if (!fxEnabled || prefersReduced()) return;
    ensureFxCanvas();
    if (fxParticles.length > 1400) fxParticles.shift();
    fxParticles.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      gy: opts.gy !== undefined ? opts.gy : 0,
      drag: opts.drag !== undefined ? opts.drag : 0.96,
      size: opts.size || 2,
      color: opts.color,
      alpha: opts.alpha !== undefined ? opts.alpha : 0.9,
      life: opts.life || 0.5,
      t: 0,
      fadeIn: opts.fadeIn || 0.06,
      fadePow: opts.fadePow || 1.4,
      curl: opts.curl || 0,
      seed: opts.seed || rand(0, 6.28),
      shrink: opts.shrink !== false
    });
    startFxLoop();
  }

  function addRing(opts) {
    if (!fxEnabled || prefersReduced()) return;
    ensureFxCanvas();
    fxRings.push({
      x: opts.x,
      y: opts.y,
      r0: opts.r0 || 6,
      r1: opts.r1 || 64,
      lw: opts.lw || 2,
      color: opts.color,
      alpha: opts.alpha || 0.7,
      life: opts.life || 0.55,
      t: 0,
      dash: opts.dash || null
    });
    startFxLoop();
  }

  // ===== 1. Interactive FX: Answer Burst =====
  function burstOption(el, opts) {
    if (!fxEnabled || prefersReduced() || !el) return;
    const isOk = !opts || opts.isOk !== false;
    const pal = getPalette();
    const badge = el.querySelector('.opt-k') || el;
    const rect = badge.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const colors = isOk ? [pal.green, pal.gold, pal.blue] : [pal.accent, pal.inkSoft];
    const count = isOk ? 24 : 10;

    if (isOk) {
      addRing({ x: cx, y: cy, r0: 10, r1: 42, lw: 1.8, color: pal.green, alpha: 0.55, life: 0.36 });
    }
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + rand(-0.22, 0.22);
      const spd = isOk ? rand(65, 165) : rand(35, 80);
      addParticle({
        x: cx + Math.cos(ang) * 8,
        y: cy + Math.sin(ang) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isOk ? 18 : 0),
        gy: isOk ? 120 : 190,
        drag: 0.91,
        size: isOk ? rand(1.6, 3.1) : rand(1.2, 2.2),
        color: colors[i % colors.length],
        alpha: isOk ? rand(0.75, 0.98) : 0.55,
        life: isOk ? rand(0.32, 0.52) : rand(0.22, 0.36)
      });
    }
  }

  // ===== 2. Interactive FX: Cloze "Dust Wipe" =====
  function burstCloze(el) {
    if (!fxEnabled || prefersReduced() || !el) return;
    const pal = getPalette();
    const rect = el.getBoundingClientRect();
    const count = 16;
    for (let i = 0; i < count; i++) {
      addParticle({
        x: rect.left + rand(4, Math.max(8, rect.width - 4)),
        y: rect.top + rand(2, Math.max(6, rect.height - 2)),
        vx: rand(22, 78),
        vy: rand(-42, -10),
        gy: -15,
        drag: 0.93,
        size: rand(1.3, 2.5),
        color: i % 3 === 0 ? pal.accent : pal.inkSoft,
        alpha: rand(0.55, 0.85),
        life: rand(0.32, 0.54),
        curl: 40
      });
    }
  }

  // ===== 3. Interactive FX: Star Spark =====
  function burstStar(el) {
    if (!fxEnabled || prefersReduced() || !el) return;
    const pal = getPalette();
    const rect = el.getBoundingClientRect();
    const cx = rect.left + Math.min(20, rect.width * 0.35);
    const cy = rect.top + rect.height * 0.5;
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + rand(-0.18, 0.18);
      const spd = rand(40, 105);
      addParticle({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gy: 45, drag: 0.92,
        size: rand(1.5, 2.8),
        color: i % 2 === 0 ? pal.gold : pal.accent,
        alpha: 0.92,
        life: rand(0.30, 0.48)
      });
    }
  }

  // ===== 4. Interactive FX: Wrongbook Clear Ring =====
  function burstWrongClear(el) {
    if (!fxEnabled || prefersReduced() || !el) return;
    const pal = getPalette();
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    // Contracting golden orbit followed by blooming burst
    addRing({ x: cx, y: cy, r0: 96, r1: 22, lw: 2.2, color: pal.gold, alpha: 0.72, life: 0.32, dash: [6, 5] });
    addRing({ x: cx, y: cy, r0: 14, r1: 112, lw: 1.6, color: pal.green, alpha: 0.58, life: 0.58 });
    for (let i = 0; i < 38; i++) {
      const ang = (Math.PI * 2 * i) / 38 + rand(-0.1, 0.1);
      const spd = rand(90, 220);
      addParticle({
        x: cx + Math.cos(ang) * 14,
        y: cy + Math.sin(ang) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        gy: 65, drag: 0.93,
        size: rand(1.8, 3.4),
        color: i % 3 === 0 ? pal.gold : (i % 3 === 1 ? pal.green : pal.blue),
        alpha: 0.92,
        life: rand(0.42, 0.68)
      });
    }
  }

  // ===== 5. Interactive FX: Combo Embers (>= 3 streak) =====
  function setComboEmbers(el, streak) {
    comboAnchor = el || null;
    comboStreak = Number(streak || 0);
    if (comboTimer) {
      clearInterval(comboTimer);
      comboTimer = null;
    }
    if (!fxEnabled || prefersReduced() || !comboAnchor || comboStreak < 3) return;
    comboTimer = setInterval(() => {
      if (document.hidden || !comboAnchor || !document.body.contains(comboAnchor) || comboStreak < 3) {
        clearInterval(comboTimer);
        comboTimer = null;
        return;
      }
      const pal = getPalette();
      const rect = comboAnchor.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const n = comboStreak >= 6 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        addParticle({
          x: rect.left + rand(6, rect.width - 6),
          y: rect.top + rand(2, rect.height * 0.6),
          vx: rand(-14, 14),
          vy: rand(-48, -22),
          gy: -12,
          drag: 0.97,
          size: rand(1.2, 2.3),
          color: Math.random() < 0.65 ? pal.accent : pal.gold,
          alpha: rand(0.55, 0.85),
          life: rand(0.48, 0.82),
          fadeIn: 0.14
        });
      }
    }, 170);
  }

  // ===== 6. Signature FX: Question Card Dissolve into Particles =====
  function dissolveCard(cardEl, opts) {
    const onPeak = opts && opts.onPeak;
    const onDone = opts && opts.onDone;
    if (!fxEnabled || prefersReduced() || !cardEl) {
      if (onPeak) onPeak();
      if (onDone) onDone();
      return;
    }

    const pal = getPalette();
    const cRect = cardEl.getBoundingClientRect();
    const vw = global.innerWidth || 1024;
    const vh = global.innerHeight || 768;

    const top = Math.max(0, cRect.top);
    const bot = Math.min(vh, cRect.bottom);
    const left = Math.max(0, cRect.left);
    const right = Math.min(vw, cRect.right);

    if (bot - top < 20 || right - left < 20) {
      if (onPeak) onPeak();
      if (onDone) onDone();
      return;
    }

    // Collect visual sub-block rectangles so particles visibly mirror the real card content
    const blocks = cardEl.querySelectorAll('.q-stem, .opt-btn, .q-badges, .exp-box, .j-btn, .badge');
    const boxes = [];
    blocks.forEach((b) => {
      const r = b.getBoundingClientRect();
      if (r.width > 12 && r.height > 8 && r.bottom > 0 && r.top < vh) {
        boxes.push({
          l: r.left, t: r.top, r: r.right, b: r.bottom,
          w: r.width, h: r.height,
          isGood: b.classList.contains('correct') || b.classList.contains('good')
        });
      }
    });

    const isMob = vw < 640;
    const total = isMob ? 320 : 540;

    // Sample 70% along real content blocks + 30% along card frame/surface
    for (let i = 0; i < total; i++) {
      let x, y, col;
      const roll = Math.random();
      if (boxes.length > 0 && roll < 0.72) {
        const bx = boxes[Math.floor(Math.random() * boxes.length)];
        // Bias slightly toward edges and text lines
        if (Math.random() < 0.45) {
          x = rand(bx.l, bx.r);
          y = Math.random() < 0.5 ? bx.t + rand(0, 5) : bx.b - rand(0, 5);
        } else {
          x = rand(bx.l + 6, Math.max(bx.l + 10, bx.r - 6));
          y = rand(bx.t + 4, Math.max(bx.t + 8, bx.b - 4));
        }
        col = bx.isGood
          ? (Math.random() < 0.65 ? pal.green : pal.gold)
          : (Math.random() < 0.55 ? pal.ink : (Math.random() < 0.6 ? pal.accent : pal.blue));
      } else {
        // Card outline & airy scatter
        if (Math.random() < 0.55) {
          const edge = Math.floor(Math.random() * 4);
          if (edge === 0) { x = rand(left, right); y = top + rand(0, 6); }
          else if (edge === 1) { x = rand(left, right); y = bot - rand(0, 6); }
          else if (edge === 2) { x = left + rand(0, 6); y = rand(top, bot); }
          else { x = right - rand(0, 6); y = rand(top, bot); }
        } else {
          x = rand(left, right);
          y = rand(top, bot);
        }
        col = Math.random() < 0.4 ? pal.accent : (Math.random() < 0.6 ? pal.inkSoft : pal.green);
      }

      // Left-to-right staggered drift wave across the card
      const normX = (x - left) / Math.max(1, right - left);
      const speedX = rand(95, 290) + normX * 140;
      const speedY = rand(-115, 28) - (1 - (y - top) / Math.max(1, bot - top)) * 42;
      addParticle({
        x, y,
        vx: speedX,
        vy: speedY,
        gy: -26,
        drag: 0.945,
        size: rand(1.4, 3.3),
        color: col,
        alpha: rand(0.62, 0.95),
        life: rand(0.46, 0.88),
        fadeIn: 0.04,
        fadePow: 1.25,
        curl: rand(55, 130) * (Math.random() < 0.5 ? 1 : -1)
      });
    }

    // Subtle GPU-only fade/lift on original card (zero blur filter) with cancellable token
    const origTransition = cardEl.style.transition;
    const origOpacity = cardEl.style.opacity;
    const origTransform = cardEl.style.transform;
    const origWillChange = cardEl.style.willChange;
    cardEl.style.willChange = 'opacity, transform';
    cardEl.style.transition = 'opacity 175ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
    cardEl.style.opacity = '0';
    cardEl.style.transform = 'translate3d(14px, 0, 0) scale(0.984)';

    let cancelled = false;
    let peaked = false;
    const restoreCard = () => {
      cardEl.style.transition = origTransition;
      cardEl.style.opacity = origOpacity;
      cardEl.style.transform = origTransform;
      cardEl.style.willChange = origWillChange;
    };
    const peakTimer = setTimeout(() => {
      if (cancelled) return;
      peaked = true;
      if (onPeak) onPeak();
      restoreCard();
    }, 175);
    const doneTimer = setTimeout(() => {
      if (cancelled) return;
      if (onDone) onDone();
    }, 460);

    return {
      cancel() {
        if (cancelled) return;
        cancelled = true;
        clearTimeout(peakTimer);
        clearTimeout(doneTimer);
        restoreCard();
        if (!peaked && onPeak) onPeak();
      }
    };
  }

  // ===== Offscreen Sampler: Iconic "做题王" Glasses Portrait =====
  function samplePortraitParticles(targetCount) {
    const size = 440;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const c = off.getContext('2d');

    c.clearRect(0, 0, size, size);
    // Use RGB channels as semantic weights:
    //   R = key iconic lines (glasses frame, eyes, mustache, hair edge, collar) -> highest density
    //   G = mid structural features (face contour, ears, nose, brows, shoulders)
    //   B = subtle stipple fill (buzz-cut hair mass, subtle cheek/jaw shading, shirt body)
    c.lineCap = 'round';
    c.lineJoin = 'round';

    // --- Layer B: Soft mass fills (buzz-cut hair + subtle uniform shoulders) ---
    c.fillStyle = 'rgb(0,0,255)';
    // Buzz-cut top hair mass
    c.beginPath();
    c.moveTo(148, 174);
    c.bezierCurveTo(142, 118, 162, 68, 220, 66);
    c.bezierCurveTo(278, 68, 298, 118, 292, 174);
    c.quadraticCurveTo(286, 134, 272, 118);
    c.quadraticCurveTo(250, 108, 220, 108);
    c.quadraticCurveTo(190, 108, 168, 118);
    c.quadraticCurveTo(154, 134, 148, 174);
    c.closePath();
    c.fill();

    // Subtle school-jacket shoulder silhouette
    c.beginPath();
    c.moveTo(92, 412);
    c.quadraticCurveTo(100, 342, 178, 318);
    c.lineTo(262, 318);
    c.quadraticCurveTo(340, 342, 348, 412);
    c.closePath();
    c.fill();

    // Very light right-cheek shading for 3/4 calm depth
    c.beginPath();
    c.moveTo(268, 220);
    c.quadraticCurveTo(284, 248, 260, 286);
    c.quadraticCurveTo(272, 250, 268, 220);
    c.closePath();
    c.fill();

    // --- Layer G: Structural contour lines (face, ears, neck, shirt collar, eyebrows) ---
    c.strokeStyle = 'rgb(0,255,0)';
    c.lineWidth = 4.6;

    // Face jawline (slightly masculine, calm chin)
    c.beginPath();
    c.moveTo(152, 168);
    c.bezierCurveTo(149, 212, 152, 244, 164, 268);
    c.bezierCurveTo(176, 290, 196, 304, 220, 306);
    c.bezierCurveTo(244, 304, 264, 290, 276, 268);
    c.bezierCurveTo(288, 244, 291, 212, 288, 168);
    c.stroke();

    // Ears
    c.beginPath();
    c.moveTo(151, 184);
    c.bezierCurveTo(135, 182, 134, 214, 146, 228);
    c.quadraticCurveTo(150, 234, 156, 230);
    c.stroke();
    c.beginPath();
    c.moveTo(289, 184);
    c.bezierCurveTo(305, 182, 306, 214, 294, 228);
    c.quadraticCurveTo(290, 234, 284, 230);
    c.stroke();

    // Inner ear curve
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(146, 196);
    c.quadraticCurveTo(141, 206, 148, 216);
    c.moveTo(294, 196);
    c.quadraticCurveTo(299, 206, 292, 216);
    c.stroke();

    // Neck
    c.lineWidth = 4.4;
    c.beginPath();
    c.moveTo(188, 294);
    c.lineTo(186, 336);
    c.moveTo(252, 294);
    c.lineTo(254, 336);
    c.stroke();

    // Outer shoulder + jacket contour
    c.lineWidth = 5.0;
    c.beginPath();
    c.moveTo(86, 416);
    c.bezierCurveTo(96, 352, 128, 330, 178, 316);
    c.moveTo(354, 416);
    c.bezierCurveTo(344, 352, 312, 330, 262, 316);
    c.stroke();

    // Jacket shoulder stripes / collar folds
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(116, 414);
    c.quadraticCurveTo(126, 366, 162, 338);
    c.moveTo(324, 414);
    c.quadraticCurveTo(314, 366, 278, 338);
    c.stroke();

    // Nose bridge & gentle tip (subtle, recognizable)
    c.lineWidth = 3.3;
    c.beginPath();
    c.moveTo(217, 196);
    c.lineTo(215, 229);
    c.quadraticCurveTo(220, 236, 227, 232);
    c.moveTo(209, 231);
    c.quadraticCurveTo(212, 236, 216, 234);
    c.stroke();

    // Mouth line (calm determined expression)
    c.lineWidth = 3.8;
    c.beginPath();
    c.moveTo(199, 264);
    c.quadraticCurveTo(220, 261, 241, 264);
    c.stroke();
    // Subtle lower lip shadow
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(211, 272);
    c.quadraticCurveTo(220, 275, 229, 272);
    c.stroke();

    // Eyebrows (straight focused determined brows)
    c.lineWidth = 5.4;
    c.beginPath();
    c.moveTo(166, 168);
    c.quadraticCurveTo(185, 160, 206, 168);
    c.moveTo(234, 168);
    c.quadraticCurveTo(255, 160, 274, 168);
    c.stroke();

    // --- Layer R: High-priority iconic features (bold hair top edge, glasses frame, eyes, mustache, collar V) ---
    c.strokeStyle = 'rgb(255,0,0)';
    c.fillStyle = 'rgb(255,0,0)';

    // Crisp outer buzz-cut hair crown edge
    c.lineWidth = 5.6;
    c.beginPath();
    c.moveTo(148, 174);
    c.bezierCurveTo(142, 114, 164, 66, 220, 64);
    c.bezierCurveTo(276, 66, 298, 114, 292, 174);
    c.stroke();

    // Hairline
    c.lineWidth = 3.8;
    c.beginPath();
    c.moveTo(156, 152);
    c.quadraticCurveTo(162, 118, 180, 112);
    c.quadraticCurveTo(220, 102, 260, 112);
    c.quadraticCurveTo(278, 118, 284, 152);
    c.stroke();

    // Iconic Rectangular-Rounded Glasses Frame (signature of "做题王")
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }

    c.lineWidth = 6.2;
    // Left lens frame
    drawRoundRect(160, 177, 50, 32, 8);
    c.stroke();
    // Right lens frame
    drawRoundRect(230, 177, 50, 32, 8);
    c.stroke();
    // Glasses bridge & outer temples
    c.lineWidth = 5.6;
    c.beginPath();
    c.moveTo(210, 187);
    c.quadraticCurveTo(220, 182, 230, 187);
    c.moveTo(160, 184);
    c.lineTo(148, 189);
    c.moveTo(280, 184);
    c.lineTo(292, 189);
    c.stroke();

    // Focused eyes inside lenses
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(172, 193);
    c.quadraticCurveTo(185, 187, 198, 193);
    c.moveTo(242, 193);
    c.quadraticCurveTo(255, 187, 268, 193);
    c.stroke();
    // Pupils
    c.beginPath();
    c.arc(185, 194, 4.4, 0, Math.PI * 2);
    c.arc(255, 194, 4.4, 0, Math.PI * 2);
    c.fill();

    // Signature light mustache stubble (clean straight upper lip, ultra-light chin dots)
    const stubble = [
      [203, 252], [208, 251], [213, 250], [218, 250],
      [222, 250], [227, 250], [232, 251], [237, 252],
      // ultra-subtle chin hint (sparse & natural)
      [215, 294], [220, 295], [225, 294]
    ];
    stubble.forEach(([sx, sy]) => {
      c.beginPath();
      c.arc(sx, sy, 1.35, 0, Math.PI * 2);
      c.fill();
    });

    // Crisp classic standing/polo collar V-neck (matches reference blue/white uniform!)
    c.lineWidth = 5.0;
    c.beginPath();
    c.moveTo(182, 314);
    c.lineTo(154, 336);
    c.lineTo(182, 366);
    c.lineTo(220, 396);
    c.lineTo(258, 366);
    c.lineTo(286, 336);
    c.lineTo(258, 314);
    c.stroke();

    // Inner collar V line
    c.lineWidth = 3.8;
    c.beginPath();
    c.moveTo(184, 330);
    c.lineTo(220, 378);
    c.lineTo(256, 330);
    c.stroke();

    // Weighted importance sampling
    const imgData = c.getImageData(0, 0, size, size).data;
    const keyPts = [];
    const midPts = [];
    const fillPts = [];
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const idx = (y * size + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        if (r > 90) keyPts.push({ x, y, kind: 'key' });
        else if (g > 90) midPts.push({ x, y, kind: 'mid' });
        else if (b > 90) fillPts.push({ x, y, kind: 'fill' });
      }
    }

    function pickSample(arr, n) {
      const res = [];
      if (!arr.length || n <= 0) return res;
      if (arr.length <= n) {
        for (let i = 0; i < arr.length; i++) res.push(arr[i]);
        return res;
      }
      // Shuffle slice for uniform crisp distribution
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy.slice(0, n);
    }

    const nKey = Math.round(targetCount * 0.50);
    const nMid = Math.round(targetCount * 0.34);
    const nFill = Math.max(0, targetCount - nKey - nMid);

    return {
      size,
      points: [
        ...pickSample(keyPts, nKey),
        ...pickSample(midPts, nMid),
        ...pickSample(fillPts, nFill)
      ]
    };
  }

  // ===== Offscreen Sampler: Easter Egg Particle Text =====
  function sampleTextParticles(lines, boxW, boxH, fontSize, targetCount) {
    const off = document.createElement('canvas');
    off.width = Math.max(200, Math.round(boxW));
    off.height = Math.max(120, Math.round(boxH));
    const c = off.getContext('2d');
    c.clearRect(0, 0, off.width, off.height);
    c.fillStyle = '#000';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${fontSize}px "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, serif`;

    const lineGap = fontSize * 1.38;
    const startY = off.height * 0.5 - ((lines.length - 1) * lineGap) * 0.5;
    lines.forEach((ln, i) => {
      c.fillText(ln, off.width * 0.5, startY + i * lineGap);
    });

    const data = c.getImageData(0, 0, off.width, off.height).data;
    const step = off.width > 700 ? 2 : 2;
    const pts = [];
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const a = data[(y * off.width + x) * 4 + 3];
        if (a > 110) pts.push({ x, y });
      }
    }

    if (pts.length <= targetCount) {
      return { w: off.width, h: off.height, points: pts };
    }
    const copy = pts.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return { w: off.width, h: off.height, points: copy.slice(0, targetCount) };
  }

  function closeActiveOverlay() {
    if (activeOverlay && typeof activeOverlay.destroy === 'function') {
      activeOverlay.destroy();
    }
    activeOverlay = null;
  }

  // ===== 7. Opening Splash Animation (Scheme 3: Telemetry Oscilloscope Lock + 4K Vector Crystal) =====
  let lastSplashLayout = null;

  function buildFallbackArcPath(cx, cy, r, startDeg, sweepDeg, wStart, wEnd, bulgeAmp, steps) {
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

  function getBrandPaths() {
    if (UQ.brandPaths && UQ.brandPaths.outer) return UQ.brandPaths;
    return {
      outer: buildFallbackArcPath(256, 256, 162, -12, 296, 24, 34, 9, 40),
      innerMain: buildFallbackArcPath(256, 256, 108, 146, 184, 22, 30, 6, 28),
      innerSub: buildFallbackArcPath(256, 256, 108, 18, 100, 20, 24, 4, 18),
      satX: (256 + 162 * Math.cos(-42 * Math.PI / 180)).toFixed(1),
      satY: (256 + 162 * Math.sin(-42 * Math.PI / 180)).toFixed(1)
    };
  }

  function drawBrandEmblemVector(c2, dark, size) {
    const bp = getBrandPaths();
    const sc = size / 512;
    c2.save();
    c2.scale(sc, sc);
    const rx = 18, rw = 476, rr = 110;
    c2.beginPath();
    c2.moveTo(rx + rr, rx);
    c2.lineTo(rx + rw - rr, rx);
    c2.quadraticCurveTo(rx + rw, rx, rx + rw, rx + rr);
    c2.lineTo(rx + rw, rx + rw - rr);
    c2.quadraticCurveTo(rx + rw, rx + rw, rx + rw - rr, rx + rw);
    c2.lineTo(rx + rr, rx + rw);
    c2.quadraticCurveTo(rx, rx + rw, rx, rx + rw - rr);
    c2.lineTo(rx, rx + rr);
    c2.quadraticCurveTo(rx, rx, rx + rr, rx);
    c2.closePath();

    const bgG = c2.createLinearGradient(0, 0, 512, 512);
    if (dark) {
      bgG.addColorStop(0, '#2F2D2A');
      bgG.addColorStop(1, '#161513');
    } else {
      bgG.addColorStop(0, '#FFFFFF');
      bgG.addColorStop(1, '#EFECE3');
    }
    c2.fillStyle = bgG;
    c2.fill();

    c2.strokeStyle = dark ? 'rgba(255,246,232,0.18)' : 'rgba(31,30,28,0.12)';
    c2.lineWidth = 8;
    c2.stroke();

    c2.save();
    c2.strokeStyle = dark ? 'rgba(234,192,123,0.16)' : 'rgba(31,30,28,0.08)';
    c2.lineWidth = 3.5;
    c2.setLineDash([5, 16]);
    c2.beginPath();
    c2.arc(256, 256, 202, 0, Math.PI * 2);
    c2.stroke();
    c2.restore();

    const outG = c2.createLinearGradient(80, 80, 430, 430);
    if (dark) { outG.addColorStop(0, '#F7F4ED'); outG.addColorStop(1, '#B9B4A8'); }
    else { outG.addColorStop(0, '#262421'); outG.addColorStop(1, '#5B564D'); }
    c2.fillStyle = outG;
    c2.fill(new Path2D(bp.outer));

    const inG = c2.createLinearGradient(120, 120, 380, 380);
    if (dark) { inG.addColorStop(0, '#EAC07B'); inG.addColorStop(1, '#D97757'); }
    else { inG.addColorStop(0, '#D46E4A'); inG.addColorStop(1, '#B14E2F'); }
    c2.fillStyle = inG;
    c2.fill(new Path2D(bp.innerMain));

    c2.fillStyle = dark ? 'rgba(155,150,139,0.72)' : 'rgba(143,134,122,0.62)';
    c2.fill(new Path2D(bp.innerSub));

    const coreG = c2.createRadialGradient(232, 226, 8, 256, 256, 68);
    if (dark) {
      coreG.addColorStop(0, '#F3A882');
      coreG.addColorStop(0.55, '#D97757');
      coreG.addColorStop(1, '#853D27');
    } else {
      coreG.addColorStop(0, '#5A554E');
      coreG.addColorStop(0.56, '#24221F');
      coreG.addColorStop(1, '#100F0D');
    }
    c2.beginPath();
    c2.arc(256, 256, 64, 0, Math.PI * 2);
    c2.fillStyle = coreG;
    c2.fill();
    c2.strokeStyle = dark ? 'rgba(255,228,195,0.28)' : 'rgba(201,100,66,0.38)';
    c2.lineWidth = 3.5;
    c2.stroke();

    const sx = Number(bp.satX), sy = Number(bp.satY);
    const satG = c2.createRadialGradient(sx - 9, sy - 9, 2, sx, sy, 32);
    if (dark) {
      satG.addColorStop(0, '#FFF5D1');
      satG.addColorStop(0.52, '#EAC07B');
      satG.addColorStop(1, '#AC7630');
    } else {
      satG.addColorStop(0, '#F29F7D');
      satG.addColorStop(0.55, '#C96442');
      satG.addColorStop(1, '#883920');
    }
    c2.beginPath();
    c2.arc(sx, sy, 31, 0, Math.PI * 2);
    c2.fillStyle = satG;
    c2.fill();
    c2.restore();
  }

  function buildSplashVectorEmblem(dark, iconSize, dpr) {
    const pad = Math.round(iconSize * 0.28);
    const total = Math.round(iconSize + pad * 2);
    const cc = document.createElement('canvas');
    cc.width = Math.round(total * dpr);
    cc.height = Math.round(total * dpr);
    const c2 = cc.getContext('2d');
    c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    c2.save();
    c2.shadowColor = dark ? 'rgba(0,0,0,0.52)' : 'rgba(31,30,28,0.16)';
    c2.shadowBlur = Math.round(iconSize * 0.24);
    c2.shadowOffsetY = Math.round(iconSize * 0.08);
    c2.translate(pad, pad);
    drawBrandEmblemVector(c2, dark, iconSize);
    c2.restore();
    return { canvas: cc, total, pad };
  }

  function buildSplashVectorWord(pal, wordSize, dpr) {
    const w = Math.round(wordSize * 5.2);
    const h = Math.round(wordSize * 1.8);
    const cc = document.createElement('canvas');
    cc.width = Math.round(w * dpr);
    cc.height = Math.round(h * dpr);
    const c2 = cc.getContext('2d');
    c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    c2.font = `700 ${wordSize}px "Iowan Old Style", "New York", Georgia, "Songti SC", serif`;
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillStyle = rgbStr(pal.ink, 1);
    c2.fillText('Serenty', w * 0.5, h * 0.5);
    return { canvas: cc, w, h };
  }

  function sampleSplashDustTargets(iconSize, wordSize, wordOffsetY, targetCount) {
    const bp = getBrandPaths();
    const offW = Math.round(Math.max(iconSize * 1.8, wordSize * 4.8));
    const offH = Math.round(wordOffsetY + wordSize * 1.2 + iconSize * 0.8);
    const off = document.createElement('canvas');
    off.width = offW;
    off.height = offH;
    const oc = off.getContext('2d');
    const ox = offW * 0.5;
    const oy = iconSize * 0.72;

    oc.save();
    oc.translate(ox - iconSize * 0.5, oy - iconSize * 0.5);
    oc.scale(iconSize / 512, iconSize / 512);
    oc.fillStyle = 'rgb(255,0,0)';
    oc.fill(new Path2D(bp.outer));
    oc.fillStyle = 'rgb(0,255,0)';
    oc.fill(new Path2D(bp.innerMain));
    oc.beginPath();
    oc.arc(256, 256, 64, 0, Math.PI * 2);
    oc.fillStyle = 'rgb(255,160,0)';
    oc.fill();
    oc.beginPath();
    oc.arc(Number(bp.satX), Number(bp.satY), 31, 0, Math.PI * 2);
    oc.fillStyle = 'rgb(255,255,0)';
    oc.fill();
    oc.strokeStyle = 'rgb(120,0,255)';
    oc.lineWidth = 10;
    const rx = 24, rw = 464, rr = 106;
    oc.beginPath();
    oc.moveTo(rx + rr, rx);
    oc.lineTo(rx + rw - rr, rx);
    oc.quadraticCurveTo(rx + rw, rx, rx + rw, rx + rr);
    oc.lineTo(rx + rw, rx + rw - rr);
    oc.quadraticCurveTo(rx + rw, rx + rw, rx + rw - rr, rx + rw);
    oc.lineTo(rx + rr, rx + rw);
    oc.quadraticCurveTo(rx, rx + rw, rx, rx + rw - rr);
    oc.lineTo(rx, rx + rr);
    oc.quadraticCurveTo(rx, rx, rx + rr, rx);
    oc.closePath();
    oc.stroke();
    oc.restore();

    oc.font = `700 ${wordSize}px "Iowan Old Style", "New York", Georgia, serif`;
    oc.textAlign = 'center';
    oc.textBaseline = 'middle';
    oc.fillStyle = 'rgb(0,120,255)';
    oc.fillText('Serenty', ox, oy + wordOffsetY);

    const data = oc.getImageData(0, 0, offW, offH).data;
    const pts = [];
    for (let y = 0; y < offH; y += 2) {
      for (let x = 0; x < offW; x += 2) {
        const i = (y * offW + x) * 4;
        if (data[i + 3] < 110) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        let role = 'text';
        if (r > 200 && g > 200 && b < 60) role = 'sat';
        else if (r > 200 && g > 120 && b < 60) role = 'core';
        else if (r > 200 && g < 60 && b < 60) role = 'outer';
        else if (g > 200 && r < 60 && b < 60) role = 'inner';
        else if (r > 80 && b > 200 && g < 60) role = 'sub';
        pts.push({ dx: x - ox, dy: y - oy, role });
      }
    }
    if (pts.length > targetCount) {
      const copy = pts.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy.slice(0, targetCount);
    }
    return pts;
  }

  function playSplash(opts) {
    closeActiveOverlay();
    const onDone = opts && opts.onDone;
    const durationMs = (opts && opts.durationMs) || 1850;
    const force = !!(opts && opts.force);
    const holdAtMs = (opts && typeof opts.holdAtMs === 'number') ? opts.holdAtMs : null;
    const targetLabel = (opts && opts.targetLabel) || '正在唤醒 Serenty 光轨工作台';
    const dotColor = (opts && opts.dotColor) || 'var(--accent)';

    if (!force && holdAtMs === null && (!fxEnabled || prefersReduced())) {
      if (onDone) onDone();
      return { skip: () => {}, destroy: () => {} };
    }

    const wrap = document.createElement('div');
    wrap.id = 'serenty-splash-overlay';
    wrap.className = 'splash-overlay';
    wrap.setAttribute('role', 'presentation');

    const cv = document.createElement('canvas');
    cv.className = 'splash-canvas';
    cv.setAttribute('aria-hidden', 'true');
    wrap.appendChild(cv);

    const footer = document.createElement('div');
    footer.className = 'splash-footer';
    footer.innerHTML = `<div class="splash-pill">
        <span class="splash-pill-dot" style="background:${dotColor};"></span>
        <span>${String(targetLabel).replace(/</g, '&lt;')}</span>
      </div>
      <div class="splash-hint">轻触跳过 · Serenty</div>`;
    wrap.appendChild(footer);

    const prevDocOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    function restoreScroll() {
      document.documentElement.style.overflow = prevDocOverflow;
      document.body.style.overflow = prevBodyOverflow;
    }

    document.body.appendChild(wrap);
    const ctx = cv.getContext('2d');

    let W = 1024, H = 768, dpr = 1;
    let isPortrait = false, R = 100, boxHalf = 118, iconSize = 132, wordSize = 40;
    let cx = 512, cy = 300, boxBottom = 418, wordY = 470, wordTop = 450, subY = 496;
    let emblemAsset = null, wordAsset = null, sheenCv = null, sheenCtx = null;
    let particles = [], orbitMotes = [], wordOffsetY = 0, assetsReady = false;

    function setupLayout() {
      W = Math.max(240, global.innerWidth || 1024);
      H = Math.max(360, global.innerHeight || 768);
      dpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
      if(cv.width!==Math.round(W*dpr)) cv.width = Math.round(W*dpr);
      if(cv.height!==Math.round(H*dpr)) cv.height = Math.round(H*dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      isPortrait = H > W * 1.05;
      R = isPortrait ? Math.min(W * 0.21, 84, Math.max(54, H * 0.125)) : Math.min(Math.min(W, H) * 0.145, 110);
      boxHalf = Math.round(R * 1.18);
      iconSize = R * 1.32;
      wordSize = isPortrait ? Math.round(R * 0.42) : Math.round(R * 0.39);
      cx = W * 0.5;
      // Keep bottom of emblem+wordmark+sublabel comfortably above footer pill even on 360x640
      const desiredWordGap = Math.max(28, Math.round(wordSize * 0.90));
      const desiredSubGap = Math.max(22, Math.round(wordSize * 0.68));
      const footerReserve = isPortrait ? 132 : 118;
      const maxCy = H - footerReserve - boxHalf - desiredWordGap - wordSize * 0.5 - desiredSubGap;
      cy = Math.max(boxHalf + 54, Math.min(H * (isPortrait ? 0.37 : 0.39), maxCy));
      boxBottom = cy + boxHalf;
      wordOffsetY = boxHalf + desiredWordGap + wordSize * 0.5;
      wordY = cy + wordOffsetY;
      wordTop = wordY - wordSize * 0.5;
      subY = wordY + desiredSubGap;

      lastSplashLayout = {
        W, H, isPortrait, cx, cy, R, boxHalf, boxBottom,
        iconSize, wordSize, wordY, wordTop, subY,
        ringGap: Number((wordTop - boxBottom).toFixed(1))
      };
      assetsReady = false;
    }

    function ensureSceneAssets() {
      if (assetsReady) return;
      assetsReady = true;
      const dark = isDark();
      const pal = getPalette();
      emblemAsset = buildSplashVectorEmblem(dark, iconSize, dpr);
      wordAsset = buildSplashVectorWord(pal, wordSize, dpr);
      sheenCv = document.createElement('canvas');
      sheenCv.width = emblemAsset.canvas.width;
      sheenCv.height = emblemAsset.canvas.height;
      sheenCtx = sheenCv.getContext('2d');
      sheenCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const dustCount = isPortrait ? 860 : 1280;
      const sampled = sampleSplashDustTargets(iconSize, wordSize, wordOffsetY, dustCount);
      const colorMap = {
        outer: dark ? [242, 239, 232] : [45, 42, 38],
        inner: dark ? [234, 192, 123] : [201, 100, 66],
        sub: dark ? [155, 150, 139] : [143, 134, 122],
        core: pal.accent,
        sat: pal.gold,
        text: pal.inkSoft
      };
      particles = sampled.map((s, i) => {
        const ang = Math.atan2(s.dy, s.dx) + rand(-0.4, 0.4);
        const dist = isPortrait ? rand(R * 1.4, Math.max(W, H) * 0.50) : rand(R * 1.6, Math.max(W, H) * 0.46);
        return {
          tx: cx + s.dx,
          ty: cy + s.dy,
          sx: cx + Math.cos(ang) * dist,
          sy: cy + Math.sin(ang) * dist,
          role: s.role,
          col: colorMap[s.role] || pal.accent,
          sz: isPortrait ? rand(0.56, 1.00) : rand(0.62, 1.10),
          delay: (Math.abs(s.dx) / Math.max(1, boxHalf * 1.5)) * 0.22 + rand(0, 0.08),
          seed: i * 1.13
        };
      });

      orbitMotes = Array.from({ length: 30 }, (_, i) => ({
        ang: (i / 30) * Math.PI * 2 + rand(-0.08, 0.08),
        rad: boxHalf * (1.10 + (i % 4) * 0.12),
        spd: (i % 2 === 0 ? 1 : -1) * rand(0.08, 0.20),
        sz: rand(0.8, 1.55),
        gold: i % 3 === 0,
        ph: rand(0, 6.28)
      }));
    }

    function setupScene() {
      setupLayout();
      ensureSceneAssets();
    }

    function particlePos(pt, tSec) {
      const convDur = 0.66;
      const local = Math.max(0, tSec - pt.delay);
      const p = Math.min(1, local / convDur);
      const e = 1 - Math.pow(1 - p, 3.6);
      const helix = Math.sin((1 - e) * Math.PI * 2.6 + (pt.seed % 2 > 1 ? Math.PI : 0)) * (1 - e) * 28;
      return {
        x: pt.sx + (pt.tx - pt.sx) * e + helix,
        y: pt.sy + (pt.ty - pt.sy) * e,
        p, local
      };
    }

    function drawFrame(elapsedMs) {
      ensureSceneAssets();
      const dark = isDark();
      const pal = getPalette();
      const tSec = elapsedMs / 1000;
      ctx.clearRect(0, 0, W, H);

      // Subtle copper zenith glow centered on lock-on box
      const glowA = Math.min(1, tSec / 0.45) * (dark ? 0.22 : 0.11);
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, boxHalf * 2.15);
      g.addColorStop(0, rgbStr(pal.accent, glowA));
      g.addColorStop(0.55, rgbStr(pal.gold, glowA * 0.34));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Orthogonal micro-grid (Scheme 3 signature)
      const scanP = Math.min(1, tSec / 0.55);
      const gridStep = isPortrait ? 36 : 44;
      ctx.beginPath();
      for (let x = cx % gridStep; x < W; x += gridStep) {
        ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H);
      }
      for (let y = cy % gridStep; y < H; y += gridStep) {
        ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5);
      }
      ctx.strokeStyle = rgbStr(pal.ink, (dark ? 0.085 : 0.062) * scanP);
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gentle horizontal laser scanline sweep
      const sy = ((tSec * 0.62) % 1) * H;
      const sg = ctx.createLinearGradient(0, sy - 44, 0, sy + 2);
      sg.addColorStop(0, rgbStr(pal.accent, 0));
      sg.addColorStop(1, rgbStr(pal.accent, (dark ? 0.24 : 0.14) * scanP));
      ctx.fillStyle = sg;
      ctx.fillRect(0, sy - 44, W, 46);
      ctx.beginPath();
      ctx.moveTo(0, sy + 0.5); ctx.lineTo(W, sy + 0.5);
      ctx.strokeStyle = rgbStr(pal.gold, (dark ? 0.58 : 0.42) * scanP);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Lock-on corner brackets (strictly square box around emblem)
      const bl = isPortrait ? 16 : 20;
      const x0 = cx - boxHalf, x1 = cx + boxHalf;
      const y0 = cy - boxHalf, y1 = cy + boxHalf;
      const boxScale = 1.12 - 0.12 * Math.min(1, tSec / 0.55);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(boxScale, boxScale);
      ctx.translate(-cx, -cy);
      ctx.strokeStyle = rgbStr(pal.accent, (dark ? 0.78 : 0.64) * scanP);
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + bl); ctx.lineTo(x0, y0); ctx.lineTo(x0 + bl, y0);
      ctx.moveTo(x1 - bl, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + bl);
      ctx.moveTo(x0, y1 - bl); ctx.lineTo(x0, y1); ctx.lineTo(x0 + bl, y1);
      ctx.moveTo(x1 - bl, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - bl);
      ctx.stroke();

      // Hairline side ticks on lock-on box
      ctx.strokeStyle = rgbStr(pal.gold, (dark ? 0.45 : 0.34) * scanP);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 - 8, cy); ctx.lineTo(x0 - 2, cy);
      ctx.moveTo(x1 + 2, cy); ctx.lineTo(x1 + 8, cy);
      ctx.stroke();
      ctx.restore();

      // Crisp telemetry readout cleanly above lock-on box
      ctx.font = `600 ${isPortrait ? 10 : 11}px "SF Mono", Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = rgbStr(pal.gold, (dark ? 0.86 : 0.78) * scanP);
      const hz = (48 + Math.min(12, tSec * 16)).toFixed(1);
      ctx.fillText(`PHASE ${hz} Hz · ${W}×${H}`, cx, y0 - 12);

      // Ambient outer motes (never over the emblem core)
      for (let i = 0; i < orbitMotes.length; i++) {
        const m = orbitMotes[i];
        const a = m.ang + tSec * m.spd;
        const tw = 0.32 + 0.68 * Math.sin(tSec * 2.2 + m.ph);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * m.rad, cy + Math.sin(a) * m.rad, m.sz, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(m.gold ? pal.gold : pal.accent, (dark ? 0.50 : 0.38) * tw * scanP);
        ctx.fill();
      }

      // Stage 1: Ultra-fine double-helix dust collapse (fades cleanly once vector crystallizes)
      const dustFadeOut = tSec < 0.66 ? 1 : Math.max(0, 1 - (tSec - 0.66) / 0.28);
      if (dustFadeOut > 0.015) {
        ctx.lineCap = 'round';
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const cur = particlePos(pt, tSec);
          const prev = particlePos(pt, Math.max(0, tSec - 0.045));
          const fadeIn = Math.min(1, cur.local / 0.14 + 0.10);
          const a = fadeIn * dustFadeOut * (pt.role === 'sub' ? 0.52 : 0.80);
          if (a <= 0.02) continue;

          if (cur.p < 0.96) {
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(cur.x, cur.y);
            ctx.strokeStyle = rgbStr(pt.col, a * 0.54);
            ctx.lineWidth = Math.max(0.55, pt.sz * 0.82);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(cur.x, cur.y, pt.sz, 0, Math.PI * 2);
          ctx.fillStyle = rgbStr(pt.col, a);
          ctx.fill();
        }
      }

      // Stage 2: Lock-on crisp ripple ring
      if (tSec >= 0.82 && tSec <= 1.48) {
        const rp = (tSec - 0.82) / 0.66;
        const re = 1 - Math.pow(1 - rp, 2.8);
        ctx.beginPath();
        ctx.arc(cx, cy, iconSize * 0.52 + re * boxHalf * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = rgbStr(pal.accent, (1 - rp) * (dark ? 0.56 : 0.42));
        ctx.lineWidth = 1.6 * (1 - rp * 0.6);
        ctx.stroke();
      }

      // Stage 3: 4K Vector Emblem crystallization + diagonal optical sheen
      const crystalP = Math.max(0, Math.min(1, (tSec - 0.58) / 0.36));
      if (crystalP > 0.01 && emblemAsset) {
        const ce = 1 - Math.pow(1 - crystalP, 3);
        const sc = 0.92 + 0.08 * ce;
        const drawSz = emblemAsset.total * sc;

        ctx.save();
        ctx.globalAlpha = ce;
        ctx.drawImage(emblemAsset.canvas, cx - drawSz * 0.5, cy - drawSz * 0.5, drawSz, drawSz);

        const sheenP = (tSec - 0.92) / 0.55;
        if (sheenP > 0 && sheenP < 1 && sheenCtx) {
          sheenCtx.globalCompositeOperation = 'source-over';
          sheenCtx.clearRect(0, 0, emblemAsset.total, emblemAsset.total);
          sheenCtx.drawImage(emblemAsset.canvas, 0, 0, emblemAsset.total, emblemAsset.total);
          sheenCtx.globalCompositeOperation = 'source-atop';
          const sxPos = (sheenP * 1.9 - 0.45) * emblemAsset.total;
          const sheenGrad = sheenCtx.createLinearGradient(sxPos - 36, 0, sxPos + 36, emblemAsset.total * 0.65);
          sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
          sheenGrad.addColorStop(0.5, dark ? 'rgba(255,244,218,0.34)' : 'rgba(255,255,255,0.52)');
          sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
          sheenCtx.fillStyle = sheenGrad;
          sheenCtx.fillRect(0, 0, emblemAsset.total, emblemAsset.total);
          sheenCtx.globalCompositeOperation = 'source-over';
          ctx.drawImage(sheenCv, cx - drawSz * 0.5, cy - drawSz * 0.5, drawSz, drawSz);
        }
        ctx.restore();
      }

      // Stage 4: Print-sharp serif "Serenty" strictly BELOW lock-on box
      const wordP = Math.max(0, Math.min(1, (tSec - 0.66) / 0.36));
      if (wordP > 0.01 && wordAsset) {
        const we = 1 - Math.pow(1 - wordP, 3);
        const yOff = (1 - we) * 10;
        ctx.save();
        ctx.globalAlpha = we;
        ctx.drawImage(wordAsset.canvas, cx - wordAsset.w * 0.5, wordY - wordAsset.h * 0.5 + yOff, wordAsset.w, wordAsset.h);

        const subP = Math.max(0, Math.min(1, (tSec - 0.84) / 0.34));
        if (subP > 0.01) {
          ctx.globalAlpha = subP * 0.64;
          ctx.font = `500 ${isPortrait ? 9.5 : 10.5}px "SF Mono", Consolas, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = rgbStr(pal.inkSoft, 1);
          ctx.fillText('TELEMETRY LOCK · 60.0Hz', cx, subY + (1 - subP) * 6);
        }
        ctx.restore();
      }
    }

    setupLayout();
    let t0 = performance.now();
    let raf = 0;
    let fadeTimer = 0;
    let destroyed = false;
    let leaving = false;

    function onResize() {
      if (destroyed) return;
      setupScene();
      if (holdAtMs !== null) drawFrame(holdAtMs);
    }

    function finish() {
      if (leaving || destroyed) return;
      leaving = true;
      if (raf) cancelAnimationFrame(raf);
      wrap.removeEventListener('pointerdown', triggerSkip);
      global.removeEventListener('keydown', triggerSkip);
      global.removeEventListener('resize', onResize);
      restoreScroll();
      wrap.classList.add('leaving');
      fadeTimer = setTimeout(() => {
        destroyed = true;
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (activeOverlay && activeOverlay.id === 'splash') activeOverlay = null;
        if (onDone) onDone();
      }, 300);
    }

    function triggerSkip(e) {
      if (e && e.type === 'keydown' && e.key === 'Tab') return;
      finish();
    }

    function tick(now) {
      if (destroyed || leaving) return;
      const elapsed = now - t0;
      drawFrame(elapsed);
      if (elapsed >= durationMs) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    wrap.addEventListener('pointerdown', triggerSkip, { once: true });
    global.addEventListener('keydown', triggerSkip);
    global.addEventListener('resize', onResize, { passive: true });

    if (holdAtMs !== null) {
      drawFrame(holdAtMs);
    } else {
      raf = requestAnimationFrame(now => {
        if (destroyed || leaving) return;
        t0 = now;
        drawFrame(0);
        raf = requestAnimationFrame(tick);
      });
    }

    const api = {
      id: 'splash',
      skip: triggerSkip,
      destroy: () => {
        if (raf) cancelAnimationFrame(raf);
        if (fadeTimer) clearTimeout(fadeTimer);
        if (!destroyed) {
          destroyed = true;
          wrap.removeEventListener('pointerdown', triggerSkip);
          global.removeEventListener('keydown', triggerSkip);
          global.removeEventListener('resize', onResize);
          restoreScroll();
        }
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };
    activeOverlay = api;
    return api;
  }

  // ===== 7b. Brand Lockup Electromagnetic Phase-Tear Widget (Dual-Theme Prebaked + PAD=24 Bleed + Touch Auto-Reset) =====
  function mountBrandTear(wrapEl, opts) {
    if (!wrapEl) return null;
    if (wrapEl.__brandTear && typeof wrapEl.__brandTear.destroy === 'function') {
      wrapEl.__brandTear.destroy();
    }
    const cv = wrapEl.querySelector('canvas') || document.createElement('canvas');
    if (!cv.parentNode) {
      cv.className = 'brand-tear-canvas';
      wrapEl.appendChild(cv);
    }
    const ctx = cv.getContext('2d');
    const isHero = !!(opts && opts.isHero);
    const onTap = opts && opts.onTap;
    const PAD = 24;

    let cw = 178, ch = 44, bufW = 226, bufH = 92, dpr = 1;
    let pts = [];
    let crispLightCanvas = null, crispDarkCanvas = null, maskCanvas = null, maskCtx = null;
    let crispMeta = { iconSize: 30, iconX: 2, iconY: 7, fontSize: 21, wordX: 40, wordY: 22 };
    let pointer = { x: -9999, y: -9999, active: false, lastTs: 0, isTouch: false, lastTouchTs: 0 };
    let pulseT = -1, pulseX = 0, pulseY = 0;
    let maxDisp = 0;
    let raf = 0, lastTs = 0, idleSince = 0;
    let dead = false;

    function getPalFor(darkFlag) {
      if (darkFlag) {
        return {
          ink: [239, 236, 228],
          accent: [224, 134, 102],
          gold: [242, 198, 109]
        };
      }
      return {
        ink: [43, 41, 38],
        accent: [201, 100, 66],
        gold: [212, 152, 54]
      };
    }

    function paintCrisp(targetDark) {
      const cc = document.createElement('canvas');
      cc.width = Math.round(bufW * dpr);
      cc.height = Math.round(bufH * dpr);
      const c2 = cc.getContext('2d');
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      const p2 = getPalFor(targetDark);
      c2.save();
      c2.translate(crispMeta.iconX + PAD, crispMeta.iconY + PAD);
      drawBrandEmblemVector(c2, targetDark, crispMeta.iconSize);
      c2.restore();
      c2.font = `700 ${crispMeta.fontSize}px "Iowan Old Style", "New York", Georgia, "Songti SC", serif`;
      c2.textBaseline = 'middle';
      c2.textAlign = 'left';
      c2.fillStyle = rgbStr(p2.ink, 1);
      c2.fillText('Serenty', crispMeta.wordX + PAD, crispMeta.wordY + PAD);
      return cc;
    }

    function activeCrisp() {
      return isDark() ? crispDarkCanvas : crispLightCanvas;
    }

    function rebuild(force) {
      if (dead) return;
      const rect = wrapEl.getBoundingClientRect();
      const nw = Math.max(110, Math.round(rect.width || (isHero ? 250 : 178)));
      const nh = Math.max(32, Math.round(rect.height || (isHero ? 64 : 44)));
      const ndpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
      if (!force && crispLightCanvas && nw === cw && nh === ch && ndpr === dpr) {
        drawCalm();
        return;
      }
      cw = nw; ch = nh; dpr = ndpr;
      bufW = cw + PAD * 2;
      bufH = ch + PAD * 2;
      cv.style.left = `-${PAD}px`;
      cv.style.top = `-${PAD}px`;
      cv.style.width = `${bufW}px`;
      cv.style.height = `${bufH}px`;
      cv.style.pointerEvents = 'none';
      cv.width = Math.round(bufW * dpr);
      cv.height = Math.round(bufH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bp = getBrandPaths();
      const iconSize = isHero ? Math.min(ch * 0.78, 50) : Math.min(ch * 0.72, 30);
      const iconX = isHero ? 6 : 2;
      const iconY = (ch - iconSize) * 0.5;
      const fontSize = isHero ? Math.round(Math.min(iconSize * 0.88, 42)) : Math.round(Math.min(iconSize * 0.75, 22));
      const wordX = iconX + iconSize + (isHero ? 14 : 9);
      const wordY = ch * 0.52;
      crispMeta = { iconSize, iconX, iconY, fontSize, wordX, wordY };

      // Prebake BOTH light and dark crisp vector lockups once (0 getImageData on theme switch)
      crispLightCanvas = paintCrisp(false);
      crispDarkCanvas = paintCrisp(true);

      maskCanvas = document.createElement('canvas');
      maskCanvas.width = crispLightCanvas.width;
      maskCanvas.height = crispLightCanvas.height;
      maskCtx = maskCanvas.getContext('2d');
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = 2;
      const off = document.createElement('canvas');
      off.width = Math.round(cw * scale);
      off.height = Math.round(ch * scale);
      const oc = off.getContext('2d');
      oc.scale(scale, scale);
      oc.save();
      oc.translate(iconX, iconY);
      oc.scale(iconSize / 512, iconSize / 512);
      oc.strokeStyle = 'rgb(120,0,255)';
      oc.lineWidth = 14;
      const rx = 28, rw = 456, rr = 104;
      oc.beginPath();
      oc.moveTo(rx + rr, rx);
      oc.lineTo(rx + rw - rr, rx);
      oc.quadraticCurveTo(rx + rw, rx, rx + rw, rx + rr);
      oc.lineTo(rx + rw, rx + rw - rr);
      oc.quadraticCurveTo(rx + rw, rx + rw, rx + rw - rr, rx + rw);
      oc.lineTo(rx + rr, rx + rw);
      oc.quadraticCurveTo(rx, rx + rw, rx, rx + rw - rr);
      oc.lineTo(rx, rx + rr);
      oc.quadraticCurveTo(rx, rx, rx + rr, rx);
      oc.closePath();
      oc.stroke();
      oc.fillStyle = 'rgb(255,0,0)';
      oc.fill(new Path2D(bp.outer));
      oc.fillStyle = 'rgb(0,255,0)';
      oc.fill(new Path2D(bp.innerMain));
      oc.fillStyle = 'rgb(120,0,255)';
      oc.fill(new Path2D(bp.innerSub));
      oc.beginPath();
      oc.arc(256, 256, 64, 0, Math.PI * 2);
      oc.fillStyle = 'rgb(255,160,0)';
      oc.fill();
      oc.beginPath();
      oc.arc(Number(bp.satX), Number(bp.satY), 31, 0, Math.PI * 2);
      oc.fillStyle = 'rgb(255,255,0)';
      oc.fill();
      oc.restore();

      oc.font = `700 ${fontSize}px "Iowan Old Style", "New York", Georgia, "Songti SC", serif`;
      oc.textBaseline = 'middle';
      oc.textAlign = 'left';
      oc.fillStyle = 'rgb(0,120,255)';
      oc.fillText('Serenty', wordX, wordY);

      const data = oc.getImageData(0, 0, off.width, off.height).data;
      const sampled = [];
      for (let py = 0; py < off.height; py += 2) {
        for (let px = 0; px < off.width; px += 2) {
          const i = (py * off.width + px) * 4;
          if (data[i + 3] < 105) continue;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          let role = 'text';
          if (r > 200 && g > 200 && b < 60) role = 'sat';
          else if (r > 200 && g > 120 && b < 60) role = 'core';
          else if (r > 200 && g < 60 && b < 60) role = 'outer';
          else if (g > 200 && r < 60 && b < 60) role = 'inner';
          else if (r > 80 && b > 200 && g < 60) role = 'sub';
          sampled.push({ tx: px / scale + PAD, ty: py / scale + PAD, role });
        }
      }
      const maxPts = isHero ? 2100 : 1200;
      let chosen = sampled;
      if (sampled.length > maxPts) {
        const stride = sampled.length / maxPts;
        chosen = [];
        for (let i = 0; i < maxPts; i++) chosen.push(sampled[Math.floor(i * stride)]);
      }
      const mapLight = {
        outer: [45, 42, 38],
        inner: [201, 100, 66],
        sub: [143, 134, 122],
        core: [36, 34, 31],
        sat: [201, 100, 66],
        text: [43, 41, 38]
      };
      const mapDark = {
        outer: [242, 239, 232],
        inner: [234, 192, 123],
        sub: [155, 150, 139],
        core: [217, 119, 87],
        sat: [242, 201, 125],
        text: [239, 236, 228]
      };
      pts = chosen.map((s, idx) => ({
        tx: s.tx, ty: s.ty, x: s.tx, y: s.ty, vx: 0, vy: 0,
        role: s.role,
        colLight: mapLight[s.role] || mapLight.text,
        colDark: mapDark[s.role] || mapDark.text,
        sz: isHero ? (s.role === 'core' || s.role === 'sat' ? 1.06 : 0.86) : 0.72,
        seed: idx * 0.73
      }));
      maxDisp = 0;
      drawCalm();
    }

    function drawCalm() {
      ctx.clearRect(0, 0, bufW, bufH);
      const cc = activeCrisp();
      if (cc) ctx.drawImage(cc, 0, 0, bufW, bufH);
    }

    function onThemeChange() {
      if (dead) return;
      if (!crispLightCanvas) { rebuild(true); return; }
      if (!raf) drawCalm();
    }

    function wake() {
      if (dead || prefersReduced()) return;
      idleSince = 0;
      if (!raf) {
        lastTs = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }

    function releasePointer() {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
      wake();
    }

    function tick(now) {
      raf = 0;
      if (dead) return;
      try {
        const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
        lastTs = now;
        const t = now / 1000;
        const dark = isDark();
        const pal = getPalFor(dark);

        // Watchdog: force release stale touch/webview pointer so logo NEVER stays erased
        if (pointer.active && pointer.isTouch && (now - pointer.lastTs) > 900) {
          pointer.active = false;
          pointer.x = -9999;
          pointer.y = -9999;
        }

        const repulseR = isHero ? 56 : 40;
        const repulseR2 = repulseR * repulseR;
        if (pulseT >= 0) {
          pulseT += dt;
          if (pulseT > 0.65) pulseT = -1;
        }
        const hasPulse = pulseT >= 0;

        let curMax = 0;
        const displaced = [];

        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          pt.vx += (pt.tx - pt.x) * 0.21;
          pt.vy += (pt.ty - pt.y) * 0.21;

          if (pointer.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)) {
            const dx = pt.x - pointer.x;
            const dy = pt.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < repulseR2 && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const k = (repulseR - d) / repulseR;
              const band = Math.sin((pt.ty - PAD) * 0.45 + t * 24) >= 0 ? 1 : -1;
              pt.vx += band * k * (isHero ? 11.5 : 7.8) + (dx / d) * k * 2.2;
              pt.vy += (dy / d) * k * 2.8;
            }
          }

          if (hasPulse) {
            const pdx = pt.x - pulseX;
            const pdy = pt.y - pulseY;
            const pd = Math.hypot(pdx, pdy) || 1;
            const ringR = pulseT * (isHero ? 240 : 175);
            const diff = Math.abs(pd - ringR);
            if (diff < 22) {
              const pf = (1 - diff / 22) * (isHero ? 6.8 : 4.6) * (1 - pulseT / 0.65);
              pt.vx += (pdx / pd) * pf;
              pt.vy += (pdy / pd) * pf;
            }
          }

          pt.vx *= 0.78;
          pt.vy *= 0.78;
          pt.x += pt.vx;
          pt.y += pt.vy;

          const disp = Math.hypot(pt.x - pt.tx, pt.y - pt.ty);
          if (disp > curMax) curMax = disp;
          if (disp > 2.0 && displaced.length < 72) displaced.push(pt);
        }

        ctx.clearRect(0, 0, bufW, bufH);
        const isActiveFx = pointer.active || hasPulse || curMax > 0.42;
        const crispCanvas = activeCrisp();

        if (crispCanvas && maskCanvas && maskCtx) {
          if (!isActiveFx) {
            ctx.drawImage(crispCanvas, 0, 0, bufW, bufH);
          } else {
            maskCtx.globalCompositeOperation = 'source-over';
            maskCtx.clearRect(0, 0, bufW, bufH);
            maskCtx.drawImage(crispCanvas, 0, 0, bufW, bufH);
            maskCtx.globalCompositeOperation = 'destination-out';
            if (pointer.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)) {
              const holeR = Math.max(1, repulseR * 0.96);
              const mg = maskCtx.createRadialGradient(pointer.x, pointer.y, holeR * 0.14, pointer.x, pointer.y, holeR);
              mg.addColorStop(0, 'rgba(0,0,0,1)');
              mg.addColorStop(0.60, 'rgba(0,0,0,0.92)');
              mg.addColorStop(1, 'rgba(0,0,0,0)');
              maskCtx.fillStyle = mg;
              maskCtx.beginPath();
              maskCtx.arc(pointer.x, pointer.y, holeR, 0, Math.PI * 2);
              maskCtx.fill();
            }
            if (hasPulse) {
              const pr = Math.max(0.5, pulseT * (isHero ? 240 : 175));
              maskCtx.strokeStyle = `rgba(0,0,0,${Math.max(0, 0.85 * (1 - pulseT / 0.65)).toFixed(3)})`;
              maskCtx.lineWidth = 26;
              maskCtx.beginPath();
              maskCtx.arc(pulseX, pulseY, pr, 0, Math.PI * 2);
              maskCtx.stroke();
            }
            maskCtx.globalCompositeOperation = 'source-over';
            ctx.drawImage(maskCanvas, 0, 0, bufW, bufH);
          }
        }

        if (isActiveFx) {
          const meltR = repulseR * 1.12;
          const meltR2 = meltR * meltR;
          const pr = hasPulse ? Math.max(0.5, pulseT * (isHero ? 240 : 175)) : -999;
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            const disp = Math.hypot(pt.x - pt.tx, pt.y - pt.ty);
            let nearPtr = false;
            if (pointer.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)) {
              const ddx = pt.tx - pointer.x;
              const ddy = pt.ty - pointer.y;
              nearPtr = (ddx * ddx + ddy * ddy) < meltR2;
            }
            const nearPulse = hasPulse && Math.abs(Math.hypot(pt.tx - pulseX, pt.ty - pulseY) - pr) < 26;
            if (!nearPtr && !nearPulse && disp < 0.4) continue;

            if (disp > 2.0) {
              ctx.fillStyle = rgbStr(pal.accent, 0.44);
              ctx.fillRect(pt.x - 1.6, pt.y - pt.sz * 0.5, pt.sz * 1.15, pt.sz);
              ctx.fillStyle = rgbStr(pal.gold, 0.44);
              ctx.fillRect(pt.x + 1.6, pt.y - pt.sz * 0.5, pt.sz * 1.15, pt.sz);
            }
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, Math.max(0.3, pt.sz * (disp > 2.8 ? 1.14 : 1)), 0, Math.PI * 2);
            ctx.fillStyle = rgbStr(dark ? pt.colDark : pt.colLight, (pt.role === 'sub' ? 0.72 : 0.96));
            ctx.fill();
          }

          if (displaced.length > 2) {
            ctx.beginPath();
            for (let i = 0; i < displaced.length; i++) {
              const p1 = displaced[i];
              for (let j = i + 1; j < displaced.length; j++) {
                const p2 = displaced[j];
                if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < 18) {
                  ctx.moveTo(p1.x, p1.y);
                  ctx.lineTo(p2.x, p2.y);
                }
              }
            }
            ctx.strokeStyle = rgbStr(pal.accent, dark ? 0.42 : 0.30);
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }

          if (pointer.active && Number.isFinite(pointer.x)) {
            ctx.beginPath();
            ctx.moveTo(pointer.x, PAD + 2);
            ctx.lineTo(pointer.x, PAD + ch - 2);
            ctx.strokeStyle = rgbStr(pal.gold, dark ? 0.38 : 0.28);
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          if (hasPulse) {
            const ringRad = Math.max(0.5, pulseT * (isHero ? 200 : 145));
            ctx.beginPath();
            ctx.arc(pulseX, pulseY, ringRad, 0, Math.PI * 2);
            ctx.strokeStyle = rgbStr(pal.accent, (1 - pulseT / 0.65) * 0.48);
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }

        maxDisp = Math.max(curMax, maxDisp * 0.92);

        if (!pointer.active && !hasPulse && curMax < 0.22) {
          if (!idleSince) idleSince = now;
          if (now - idleSince > 350) {
            for (let i = 0; i < pts.length; i++) {
              pts[i].x = pts[i].tx; pts[i].y = pts[i].ty;
              pts[i].vx = 0; pts[i].vy = 0;
            }
            drawCalm();
            return;
          }
        } else {
          idleSince = 0;
        }

        raf = requestAnimationFrame(tick);
      } catch (err) {
        pulseT = -1;
        pointer.active = false;
        pointer.x = -9999;
        pointer.y = -9999;
        drawCalm();
        return;
      }
    }

    function onMove(e) {
      const now = performance.now();
      const rect = wrapEl.getBoundingClientRect();
      const nx = (e.clientX - rect.left) + PAD;
      const ny = (e.clientY - rect.top) + PAD;
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      const isSynthTouch = !!(e.pointerType && e.pointerType !== 'mouse') || (now - pointer.lastTouchTs) < 900;
      if (isSynthTouch && e.pointerType !== 'mouse') pointer.lastTouchTs = now;
      pointer.x = nx;
      pointer.y = ny;
      pointer.active = true;
      pointer.isTouch = isSynthTouch;
      pointer.lastTs = now;
      wake();
    }
    function onLeave() {
      releasePointer();
    }
    function onUp(e) {
      if (!e || e.pointerType !== 'mouse') {
        pointer.lastTouchTs = performance.now();
        releasePointer();
      }
    }
    function onDown(e) {
      const now = performance.now();
      const rect = wrapEl.getBoundingClientRect();
      const nx = (e.clientX - rect.left) + PAD;
      const ny = (e.clientY - rect.top) + PAD;
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      const isSynthTouch = !!(e.pointerType && e.pointerType !== 'mouse') || (now - pointer.lastTouchTs) < 900;
      if (isSynthTouch) pointer.lastTouchTs = now;
      pointer.x = nx;
      pointer.y = ny;
      pointer.isTouch = isSynthTouch;
      pointer.lastTs = now;
      if (!isSynthTouch) pointer.active = true;
      pulseT = 0;
      pulseX = nx;
      pulseY = ny;
      if (typeof onTap === 'function') onTap();
      wake();
    }
    function onTouchStart() {
      pointer.lastTouchTs = performance.now();
      pointer.isTouch = true;
    }
    function onTouchEnd() {
      pointer.lastTouchTs = performance.now();
      releasePointer();
    }
    function onVisibilityChange() {
      if (!dead && !document.hidden && !raf) drawCalm();
    }

    wrapEl.addEventListener('pointermove', onMove);
    wrapEl.addEventListener('pointerdown', onDown);
    wrapEl.addEventListener('pointerup', onUp);
    wrapEl.addEventListener('pointerleave', onLeave);
    wrapEl.addEventListener('pointercancel', onLeave);
    wrapEl.addEventListener('touchstart', onTouchStart, { passive: true });
    wrapEl.addEventListener('touchend', onTouchEnd, { passive: true });
    wrapEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    rebuild(true);

    const api = {
      rebuild: (force) => rebuild(!!force),
      onThemeChange,
      triggerPulse: () => {
        pulseT = 0;
        pulseX = PAD + crispMeta.iconX + crispMeta.iconSize * 0.5;
        pulseY = PAD + ch * 0.5;
        wake();
      },
      getState: () => ({ cw, ch, bufW, bufH, pad: PAD, count: pts.length, pointerActive: pointer.active, maxDisp: Number(maxDisp.toFixed(2)), running: !!raf }),
      destroy: () => {
        dead = true;
        if (raf) cancelAnimationFrame(raf);
        wrapEl.removeEventListener('pointermove', onMove);
        wrapEl.removeEventListener('pointerdown', onDown);
        wrapEl.removeEventListener('pointerup', onUp);
        wrapEl.removeEventListener('pointerleave', onLeave);
        wrapEl.removeEventListener('pointercancel', onLeave);
        wrapEl.removeEventListener('touchstart', onTouchStart);
        wrapEl.removeEventListener('touchend', onTouchEnd);
        wrapEl.removeEventListener('touchcancel', onTouchEnd);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (wrapEl.__brandTear === api) delete wrapEl.__brandTear;
      }
    };
    wrapEl.__brandTear = api;
    return api;
  }

  // ===== 7c. Scheme 3 Precision Micro-Grid Telemetry Backdrop (Dual-Theme Prebaked + Sprite Filaments, 0 GC) =====
  const ambientBackdrop = (function () {
    let trails, trailCtx, paintedMix = -1, cv = null, ctx = null, hudEl = null, tlEl = null, brEl = null;
    let staticLightCv = null, staticDarkCv = null, spriteCv = null;
    let w = 0, h = 0, dpr = 1, pitch = 44;
    let enabled = true, paused = false, raf = 0, lastTs = 0, ready = false;
    let themeMix = isDark() ? 1 : 0; // 0 = light, 1 = dark
    let themeAnim = null;
    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false, lastTs: 0 };
    const proxBuckets = [[], [], []];
    const pulses = Array.from({ length: 10 }, (_, i) => ({
      horiz: i % 2 === 0,
      idx: i,
      pos: rand(0, 1),
      dir: i % 3 === 0 ? -1 : 1,
      spd: rand(0.065, 0.13),
      len: rand(60, 120),
      gold: i % 3 === 0
    }));

    function palFor(darkFlag) {
      return darkFlag
        ? { ink: [239, 236, 228], accent: [224, 134, 102], gold: [242, 198, 109] }
        : { ink: [43, 41, 38], accent: [201, 100, 66], gold: [212, 152, 54] };
    }

    // Prebake light-filament sprites into one tiny sprite sheet (eliminates per-frame createLinearGradient GC)
    function buildSprites() {
      const sCv = document.createElement('canvas');
      sCv.width = 256;
      sCv.height = 64;
      const sc = sCv.getContext('2d');
      const rows = [
        { y: 0, col: [201, 100, 66], a: 0.42 },  // 0: light accent
        { y: 16, col: [212, 152, 54], a: 0.40 }, // 1: light gold
        { y: 32, col: [224, 134, 102], a: 0.62 },// 2: dark accent
        { y: 48, col: [242, 198, 109], a: 0.60 } // 3: dark gold
      ];
      rows.forEach(row => {
        const grd = sc.createLinearGradient(0, row.y, 120, row.y);
        grd.addColorStop(0, rgbStr(row.col, 0));
        grd.addColorStop(1, rgbStr(row.col, row.a));
        sc.fillStyle = grd;
        sc.fillRect(0, row.y + 7, 120, 2);
        // glowing filament head dot
        sc.beginPath();
        sc.arc(120, row.y + 8, 2.2, 0, Math.PI * 2);
        sc.fillStyle = rgbStr(row.col, Math.min(1, row.a + 0.22));
        sc.fill();
        // vertical sprite variant at x=140..256 (len=116, drawn rotated or pre-rendered)
        const vGrd = sc.createLinearGradient(140, row.y, 256, row.y);
        vGrd.addColorStop(0, rgbStr(row.col, Math.min(1, row.a + 0.22)));
        vGrd.addColorStop(1, rgbStr(row.col, 0));
        sc.fillStyle = vGrd;
        sc.fillRect(140, row.y + 7, 116, 2);
      });
      spriteCv = sCv;
    }

    function paintStaticGrid(darkFlag) {
      const target = document.createElement('canvas');
      target.width = Math.round(w * dpr);
      target.height = Math.round(h * dpr);
      const sctx = target.getContext('2d');
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pal = palFor(darkFlag);

      // Soft zenith radial wash
      const g = sctx.createRadialGradient(w * 0.5, -40, 20, w * 0.5, h * 0.18, Math.max(w, h) * 0.66);
      g.addColorStop(0, rgbStr(pal.accent, darkFlag ? 0.14 : 0.075));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, w, h);

      // Crisp orthogonal micro-grid
      sctx.beginPath();
      for (let x = pitch; x < w; x += pitch) {
        sctx.moveTo(x + 0.5, 0);
        sctx.lineTo(x + 0.5, h);
      }
      for (let y = pitch; y < h; y += pitch) {
        sctx.moveTo(0, y + 0.5);
        sctx.lineTo(w, y + 0.5);
      }
      sctx.strokeStyle = rgbStr(pal.ink, darkFlag ? 0.088 : 0.060);
      sctx.lineWidth = 1;
      sctx.stroke();

      // Sparse subtle intersection dots
      const cols = Math.floor(w / pitch);
      const rows = Math.floor(h / pitch);
      sctx.fillStyle = rgbStr(pal.ink, darkFlag ? 0.13 : 0.09);
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          if ((r + c) % 3 === 0) {
            sctx.fillRect(c * pitch - 0.8, r * pitch - 0.8, 1.6, 1.6);
          }
        }
      }

      // Corner optical viewfinder brackets
      const bPad = w < 560 ? 12 : 18;
      const bTop = w < 560 ? 66 : 64;
      const bBot = w < 560 ? 66 : 16;
      const bLen = 13;
      sctx.strokeStyle = rgbStr(pal.accent, darkFlag ? 0.36 : 0.26);
      sctx.lineWidth = 1.25;
      sctx.beginPath();
      sctx.moveTo(bPad, bTop + bLen); sctx.lineTo(bPad, bTop); sctx.lineTo(bPad + bLen, bTop);
      sctx.moveTo(w - bPad - bLen, bTop); sctx.lineTo(w - bPad, bTop); sctx.lineTo(w - bPad, bTop + bLen);
      sctx.moveTo(bPad, h - bBot - bLen); sctx.lineTo(bPad, h - bBot); sctx.lineTo(bPad + bLen, h - bBot);
      sctx.moveTo(w - bPad - bLen, h - bBot); sctx.lineTo(w - bPad, h - bBot); sctx.lineTo(w - bPad, h - bBot - bLen);
      sctx.stroke();
      return target;
    }

    function rebuildStaticGrid() {
      if (!cv || w <= 0 || h <= 0) return;
      pitch = w < 560 ? 36 : 44;
      if (!spriteCv) buildSprites();
      staticLightCv = paintStaticGrid(false);
      staticDarkCv = paintStaticGrid(true);
      if (tlEl) tlEl.textContent = w < 560 ? `${pitch}px · 60Hz` : `PITCH ${pitch}px · TELEMETRY LOCK`;
      if (brEl) brEl.textContent = `${w} × ${h} · GRID`;
    }

    function resize() {
      if (!cv) return;
      const nw = Math.max(200, global.innerWidth || 1024);
      const nh = Math.max(200, global.innerHeight || 768);
      const ndpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
      if (staticLightCv && nw === w && nh === h && ndpr === dpr) return;
      w = nw; h = nh; dpr = ndpr;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintedMix = -1;
      trails.width = cv.width; trails.height = cv.height;
      trailCtx.setTransform(dpr,0,0,dpr,0,0);
      rebuildStaticGrid();
      draw(0.016);
    }

    function draw(dt, nowTs) {
      if (!cv || !ctx || !enabled) return;
      const now = nowTs || performance.now();
      if (themeAnim) {
        const p = Math.min(1, (now - themeAnim.t0) / themeAnim.dur);
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        themeMix = themeAnim.from + (themeAnim.to - themeAnim.from) * ease;
        if (p >= 1) themeAnim = null;
      }

      if (paintedMix !== themeMix) {
      paintedMix = themeMix;
      ctx.clearRect(0, 0, w, h);
      if (staticLightCv && staticDarkCv) {
        if (themeMix <= 0.005) {
          ctx.drawImage(staticLightCv, 0, 0, w, h);
        } else if (themeMix >= 0.995) {
          ctx.drawImage(staticDarkCv, 0, 0, w, h);
        } else {
          ctx.drawImage(staticLightCv, 0, 0, w, h);
          ctx.globalAlpha = themeMix;
          ctx.drawImage(staticDarkCv, 0, 0, w, h);
          ctx.globalAlpha = 1;
        }
      }

      }
      if (!sharedTrails) paintTrails(trailCtx, dt, now);
    }

    let sharedTrails = false;
    function paintTrails(ctx, dt, now) {
      if (ctx === trailCtx) ctx.clearRect(0,0,w,h);
      const dark = themeMix >= 0.5;
      const pal = palFor(dark);
      const cols = Math.floor(w / pitch);
      const rows = Math.floor(h / pitch);

      // Edge-biased copper/gold micro-circuit light filaments via prebaked sprite sheet (0 GC)
      if (spriteCv) {
        for (let i = 0; i < pulses.length; i++) {
          const p = pulses[i];
          p.pos += p.dir * p.spd * dt;
          if (p.pos > 1.25) p.pos = -0.25;
          if (p.pos < -0.25) p.pos = 1.25;
          const rowY = (dark ? 32 : 0) + (p.gold ? 16 : 0);
          if (p.horiz) {
            const rowIdx = i < 4 ? Math.max(1, i + 1) : Math.max(1, rows - (i % 3));
            const y = Math.min(rows, rowIdx) * pitch + 0.5;
            const xHead = p.pos * w;
            ctx.save();
            ctx.translate(xHead, y);
            if (p.dir < 0) ctx.scale(-1, 1);
            ctx.drawImage(spriteCv, 0, rowY, 124, 16, -p.len, -8, p.len + 4, 16);
            ctx.restore();
          } else {
            const colIdx = i < 5 ? Math.max(1, (i % 2) + 1) : Math.max(1, cols - (i % 2));
            const x = Math.min(cols, colIdx) * pitch + 0.5;
            const yHead = p.pos * h;
            ctx.save();
            ctx.translate(x, yHead);
            ctx.rotate(p.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
            ctx.drawImage(spriteCv, 0, rowY, 124, 16, -p.len, -8, p.len + 4, 16);
            ctx.restore();
          }
        }
      }

      // Pointer proximity glowing grid intersections (smoothly interpolated + 3-bucket batched fill)
      const idleAge = now - ptr.lastTs;
      if (ptr.active && idleAge < 1750) {
        const follow = 1 - Math.exp(-24 * dt);
        ptr.x += (ptr.tx - ptr.x) * follow;
        ptr.y += (ptr.ty - ptr.y) * follow;
        const proxR = w < 560 ? 114 : 188;
        const c0 = Math.max(1, Math.floor((ptr.x - proxR) / pitch));
        const c1 = Math.min(cols, Math.ceil((ptr.x + proxR) / pitch));
        const r0 = Math.max(1, Math.floor((ptr.y - proxR) / pitch));
        const r1 = Math.min(rows, Math.ceil((ptr.y + proxR) / pitch));
        let fade = 1;
        if (idleAge > 1100) {
          const u = Math.min(1, (idleAge - 1100) / 650);
          fade = 1 - u * u * (3 - 2 * u); // smoothstep
        }
        proxBuckets[0].length = proxBuckets[1].length = proxBuckets[2].length = 0;
        for (let r = r0; r <= r1; r++) {
          const gy = r * pitch;
          for (let c = c0; c <= c1; c++) {
            const gx = c * pitch;
            const d = Math.hypot(gx - ptr.x, gy - ptr.y);
            if (d < proxR) {
              const k = (1 - d / proxR) * fade;
              const rad = 1.3 + k * 2.15;
              const bi = k >= 0.62 ? 2 : (k >= 0.30 ? 1 : 0);
              proxBuckets[bi].push(gx, gy, rad);
            }
          }
        }
        const baseA = dark ? 0.58 : 0.42;
        const alphas = [baseA * 0.24, baseA * 0.56, baseA * 0.94];
        for (let b = 0; b < 3; b++) {
          const arr = proxBuckets[b];
          if (!arr.length) continue;
          ctx.beginPath();
          for (let j = 0; j < arr.length; j += 3) {
            const gx = arr[j], gy = arr[j + 1], rad = arr[j + 2];
            ctx.moveTo(gx + rad, gy);
            ctx.arc(gx, gy, rad, 0, Math.PI * 2);
          }
          ctx.fillStyle = rgbStr(pal.accent, alphas[b]);
          ctx.fill();
        }
      }
    }

    function loop(now) {
      raf = 0;
      if (!enabled || paused || document.hidden || prefersReduced()) return;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      draw(dt, now);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (!ready || !enabled || paused || document.hidden || prefersReduced() || raf) return;
      lastTs = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function init() {
      if (ready) { start(); return; }
      ready = true;
      themeMix = isDark() ? 1 : 0;
      cv = document.getElementById('serenty-ambient-canvas');
      if (!cv) {
        cv = document.createElement('canvas');
        cv.id = 'serenty-ambient-canvas';
        cv.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(cv, document.body.firstChild);
      }
      ctx = cv.getContext('2d');
      trails = document.createElement('canvas');
      trails.id='serenty-trails'; trails.setAttribute('aria-hidden','true');
      cv.after(trails); trailCtx=trails.getContext('2d');
      hudEl = document.getElementById('serenty-ambient-hud');
      if (!hudEl) {
        hudEl = document.createElement('div');
        hudEl.id = 'serenty-ambient-hud';
        hudEl.setAttribute('aria-hidden', 'true');
        hudEl.innerHTML = '<span class="ambient-hud-coord tl"></span><span class="ambient-hud-coord br"></span>';
        document.body.insertBefore(hudEl, cv.nextSibling);
      }
      tlEl = hudEl.querySelector('.tl');
      brEl = hudEl.querySelector('.br');

      let resizeRaf = 0;
      global.addEventListener('resize', () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
      }, { passive: true });
      const updatePtr = (x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        const now = performance.now();
        if (!ptr.active || (now - ptr.lastTs) > 1400) {
          ptr.x = x; ptr.y = y;
        }
        ptr.tx = x; ptr.ty = y;
        ptr.active = true;
        ptr.lastTs = now;
      };
      global.addEventListener('pointerdown', (e) => { updatePtr(e.clientX, e.clientY); }, { passive: true });
      global.addEventListener('pointermove', (e) => { updatePtr(e.clientX, e.clientY); }, { passive: true });
      global.addEventListener('touchstart', (e) => {
        const t0 = e.touches && e.touches[0];
        if (t0) updatePtr(t0.clientX, t0.clientY);
      }, { passive: true });
      global.addEventListener('touchmove', (e) => {
        const t0 = e.touches && e.touches[0];
        if (t0) updatePtr(t0.clientX, t0.clientY);
      }, { passive: true });
      global.addEventListener('pointerleave', () => { ptr.active = false; }, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      });

      const motion = global.matchMedia?.('(prefers-reduced-motion: reduce)');
      const syncMotion = () => {
        if (motion.matches) {
          stop();
          paperBurn.cancel();
        } else if (!document.hidden) start();
      };
      if (motion?.addEventListener) motion.addEventListener('change', syncMotion);
      else motion?.addListener?.(syncMotion);
      resize();
      start();
    }

    return {
      init,
      // Both live layers sit above the outgoing page. Composite trails first
      // on the flame canvas to avoid repainting a second full-screen texture.
      shareTrails(target) {
        if (!trails || !enabled || paused || document.body.classList.contains('is-zen')) return null;
        target.drawImage(trails,0,0,w,h);
        sharedTrails = true;
        trails.style.display = 'none';
        return {
          draw(dt, now) {
            if (!enabled || paused || document.body.classList.contains('is-zen')) return;
            target.save();
            paintTrails(target, dt, now);
            target.restore();
          },
          release() {
            sharedTrails = false;
            target.save(); target.resetTransform();
            target.clearRect(0,0,target.canvas.width,target.canvas.height); target.restore();
            trails.style.display = enabled ? '' : 'none';
            if (enabled && !paused) paintTrails(trailCtx, 0, performance.now());
          }
        };
      },
      setEnabled(val) {
        enabled = !!val;
        if (cv) cv.style.display = enabled ? '' : 'none';
        if (trails) trails.style.display = enabled && !sharedTrails ? '' : 'none';
        if (hudEl) hudEl.style.display = enabled ? '' : 'none';
        if (!enabled) stop();
        else { if (!staticLightCv) rebuildStaticGrid(); draw(0.016); start(); }
      },
      pause() { paused = true; stop(); },
      resume() { paused = false; if (enabled) { draw(0.016); start(); } },
      onThemeChange(animate, explicitDark) {
        if (!ready) return;
        const wantDark = typeof explicitDark === 'boolean' ? explicitDark : isDark();
        const target = wantDark ? 1 : 0;
        if (animate && !prefersReduced() && enabled) {
          themeAnim = { from: themeMix, to: target, t0: performance.now(), dur: 580 };
          start();
        } else {
          themeAnim = null;
          themeMix = target;
          if (enabled) draw(0.016);
        }
      },
      renderOnce() { if (ready && enabled) draw(0.016); },
      getState: () => ({ pulse: pulses[0]?.pos, ready, enabled, paused, running: !!raf, w, h, pitch, themeMix: Number(themeMix.toFixed(2)), prebaked: !!(staticLightCv && staticDarkCv && spriteCv) })
    };
  })();

  // ===== 8. Completion Dual Easter Eggs: "你才是真正的做题王" (>90%) & "原来是做题蛆啊" (<60%) =====
  function playEasterEgg(opts) {
    closeActiveOverlay();
    const variant = (opts && opts.variant === 'grub') ? 'grub' : 'king';
    const isGrub = variant === 'grub';
    const courseTitle = (opts && opts.courseTitle) || '专业课';
    const tabLabel = (opts && opts.tabLabel) || '选择题';
    const totalCount = (opts && (opts.totalCount || opts.totalChoice)) || 0;
    const accPct = (opts && opts.accPct);
    const onClose = opts && opts.onClose;
    const onAction = opts && opts.onAction;

    const pal = getPalette();
    let vw = global.innerWidth || 1024;
    let vh = global.innerHeight || 768;
    let isNarrow = vw < 680;

    const wrap = document.createElement('div');
    wrap.id = 'serenty-egg-overlay';
    wrap.setAttribute('data-variant', variant);
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:210',
      `background:${pal.bgAlpha}`,
      'backdrop-filter:blur(12px)',
      '-webkit-backdrop-filter:blur(12px)',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'touch-action:none',
      'opacity:0',
      'transition:opacity 0.32s ease'
    ].join(';');

    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;';
    wrap.appendChild(cv);

    const panel = document.createElement('div');
    panel.style.cssText = [
      'position:absolute',
      'bottom:max(36px, calc(26px + env(safe-area-inset-bottom, 0px)))',
      'left:16px',
      'right:16px',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'gap:12px',
      'z-index:2'
    ].join(';');

    const accStr = (typeof accPct === 'number' && !isNaN(accPct)) ? ` · <span style="white-space:nowrap;">正确率 ${accPct}%</span>` : '';
    const statBadge = document.createElement('div');
    statBadge.style.cssText = [
      'padding:7px 16px',
      'border-radius:999px',
      `background:${isDark() ? 'rgba(42,40,37,0.88)' : 'rgba(255,255,255,0.88)'}`,
      `border:1px solid ${isDark() ? 'rgba(255,255,255,0.12)' : 'rgba(31,30,28,0.10)'}`,
      `color:${pal.titleText}`,
      'font-size:13.5px',
      'font-weight:600',
      'text-align:center',
      'line-height:1.45',
      'box-shadow:0 6px 24px rgba(0,0,0,0.10)'
    ].join(';');
    const escTitle = String(courseTitle).replace(/</g, '&lt;');
    const escTab = String(tabLabel).replace(/</g, '&lt;');
    if (isGrub) {
      statBadge.innerHTML = `<span style="white-space:nowrap;">《${escTitle}》</span>`
        + ` <span style="white-space:nowrap;">${totalCount ? totalCount + '/' + totalCount + ' ' : ''}${escTab}已答完</span>${accStr}`
        + ` · <span style="white-space:nowrap;">别慌，去错题本杀个回马枪</span>`;
    } else {
      statBadge.innerHTML = `<span style="white-space:nowrap;">《${escTitle}》</span>`
        + ` <span style="white-space:nowrap;">${totalCount ? totalCount + '/' + totalCount + ' ' : ''}${escTab}全部通关</span>${accStr}`;
    }

    const tip = document.createElement('div');
    tip.style.cssText = `font-size:12px;color:${pal.subText};text-align:center;`;
    tip.textContent = isNarrow ? '用手指划过上方文字，拨开星尘试试 ✨' : '移动鼠标或划过上方文字，拨开星尘试试 ✨';

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center;';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.textContent = '再看一遍汇聚';
    replayBtn.style.cssText = [
      'height:40px', 'padding:0 18px', 'border-radius:999px', 'font-size:13.5px', 'font-weight:600',
      `background:${isDark() ? '#2E2C29' : '#FFFFFF'}`,
      `color:${pal.titleText}`,
      `border:1px solid ${isDark() ? '#4A4741' : '#DDD9D0'}`,
      'cursor:pointer', 'white-space:nowrap'
    ].join(';');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = isGrub ? '知耻后勇，继续刷题' : '收下勋章，继续刷题';
    closeBtn.style.cssText = [
      'height:40px', 'padding:0 22px', 'border-radius:999px', 'font-size:13.5px', 'font-weight:650',
      `background:${isDark() ? '#D97757' : '#C96442'}`,
      'color:#FFFFFF', 'border:none', 'cursor:pointer', 'white-space:nowrap',
      'box-shadow:0 6px 20px rgba(201,100,66,0.28)'
    ].join(';');

    btnRow.appendChild(replayBtn);
    btnRow.appendChild(closeBtn);
    panel.appendChild(statBadge);
    panel.appendChild(tip);
    panel.appendChild(btnRow);
    const prevDocOvEgg = document.documentElement.style.overflow;
    const prevBodyOvEgg = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    function restoreEggScroll() {
      document.documentElement.style.overflow = prevDocOvEgg;
      document.body.style.overflow = prevBodyOvEgg;
    }

    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => { wrap.style.opacity = '1'; });

    let centerX = vw * 0.5;
    let centerY = vh * 0.42;
    let sampled = null;
    let particles = [];
    let halos = [];

    function buildEggGeometry() {
      vw = global.innerWidth || 1024;
      vh = global.innerHeight || 768;
      isNarrow = vw < 680;
      const dpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
      cv.width = Math.max(1, Math.round(vw * dpr));
      cv.height = Math.max(1, Math.round(vh * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const lines = isGrub
        ? (isNarrow ? ['原来是', '做题蛆啊'] : ['原来是做题蛆啊'])
        : (isNarrow ? ['你才是真正的', '做题王'] : ['你才是真正的做题王']);
      const maxW = vw * (isNarrow ? 0.90 : 0.88);
      const fontSize = isGrub
        ? (isNarrow
          ? Math.max(40, Math.min(64, Math.floor((maxW - 18) / 4.6)))
          : Math.max(48, Math.min(94, Math.floor((maxW - 36) / 7.8))))
        : (isNarrow
          ? Math.max(38, Math.min(62, Math.floor((maxW - 18) / 6.2)))
          : Math.max(48, Math.min(94, Math.floor((maxW - 36) / 9.4))));
      const boxH = isNarrow ? fontSize * 3.1 : fontSize * 1.9;
      const textCount = isNarrow ? 2100 : 2550;
      sampled = sampleTextParticles(lines, maxW, boxH, fontSize, textCount);
      centerX = vw * 0.5;
      centerY = vh * 0.42;
      tip.textContent = isNarrow ? '用手指划过上方文字，拨开星尘试试 ✨' : '移动鼠标或划过上方文字，拨开星尘试试 ✨';

      particles = sampled.points.map((pt, i) => {
        const tx = centerX + (pt.x - sampled.w * 0.5);
        const ty = centerY + (pt.y - sampled.h * 0.5);
        const ang = rand(0, Math.PI * 2);
        const dist = rand(Math.min(vw, vh) * 0.25, Math.max(vw, vh) * 0.65);
        const sx = centerX + Math.cos(ang) * dist;
        const sy = centerY + Math.sin(ang) * dist;
        const r = i % 19;
        const col = r === 0 ? pal.blue : (r === 4 ? pal.green : (r % 4 === 0 ? pal.accent : (r % 6 === 0 ? pal.gold : pal.ink)));
        return {
          tx, ty, x: sx, y: sy, sx, sy, vx: 0, vy: 0,
          size: isNarrow ? rand(0.95, 1.55) : rand(1.10, 1.80),
          color: col, alpha: rand(0.80, 0.98), delay: rand(0.0, 0.42), seed: rand(0, 6.28)
        };
      });
      halos = [];
      for (let i = 0; i < 42; i++) {
        halos.push({
          ang: rand(0, Math.PI * 2),
          rad: rand(Math.min(vw, vh) * 0.22, Math.min(vw, vh) * 0.48),
          spd: (i % 2 === 0 ? 1 : -1) * rand(0.08, 0.24),
          size: rand(1.0, 2.4),
          color: i % 4 === 0 ? pal.blue : (i % 4 === 1 ? pal.green : (i % 4 === 2 ? pal.gold : pal.accent))
        });
      }
    }

    function onResize() {
      if (destroyed) return;
      buildEggGeometry();
    }

    const ctx = cv.getContext('2d');
    buildEggGeometry();
    global.addEventListener('resize', onResize, { passive: true });

    const pointer = { x: -9999, y: -9999, active: false };
    function onPointerMove(e) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }
    function onPointerLeave() {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    }
    wrap.addEventListener('pointermove', onPointerMove);
    wrap.addEventListener('pointerdown', onPointerMove);
    wrap.addEventListener('pointerup', onPointerLeave);
    wrap.addEventListener('pointercancel', onPointerLeave);
    wrap.addEventListener('pointerleave', onPointerLeave);

    let raf = 0;
    let started = performance.now();
    let destroyed = false;

    function resetSwirl() {
      started = performance.now();
      particles.forEach((pt) => {
        const ang = rand(0, Math.PI * 2);
        const dist = rand(Math.min(vw, vh) * 0.28, Math.max(vw, vh) * 0.62);
        pt.sx = centerX + Math.cos(ang) * dist;
        pt.sy = centerY + Math.sin(ang) * dist;
        pt.x = pt.sx;
        pt.y = pt.sy;
        pt.vx = 0;
        pt.vy = 0;
        pt.delay = rand(0.0, 0.42);
      });
    }

    function closeEgg() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerdown', onPointerMove);
      wrap.removeEventListener('pointerup', onPointerLeave);
      wrap.removeEventListener('pointercancel', onPointerLeave);
      wrap.removeEventListener('pointerleave', onPointerLeave);
      global.removeEventListener('keydown', onKey);
      global.removeEventListener('resize', onResize);
      restoreEggScroll();
      wrap.style.opacity = '0';
      setTimeout(() => {
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (activeOverlay && activeOverlay.id === 'egg') activeOverlay = null;
        if (onClose) onClose();
      }, 300);
    }

    function onKey(e) {
      if (e.key === 'Escape') closeEgg();
    }
    replayBtn.addEventListener('click', (e) => { e.stopPropagation(); resetSwirl(); });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeEgg();
      if (typeof onAction === 'function') onAction();
    });
    global.addEventListener('keydown', onKey);

    function frame(now) {
      if (destroyed) return;
      const tSec = (now - started) / 1000;
      ctx.clearRect(0, 0, vw, vh);

      // Rotating star-atlas orbits
      const ringR = Math.min(vw, vh) * 0.36;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = pal.orbit;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(tSec * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 1.16, 0.1, 1.5);
      ctx.strokeStyle = rgbStr(pal.gold, 0.25);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 1.16, 3.2, 4.7);
      ctx.strokeStyle = rgbStr(pal.blue, 0.24);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      halos.forEach((h) => {
        const a = h.ang + tSec * h.spd;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * h.rad, Math.sin(a) * h.rad * 0.62, h.size, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(h.color, 0.42);
        ctx.fill();
      });
      ctx.restore();

      // Particle typography spring + pointer repulsion
      const repulseR = isNarrow ? 72 : 95;
      const repulseR2 = repulseR * repulseR;

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const local = Math.max(0, tSec - pt.delay);
        if (local < 1.25) {
          const p = Math.min(1, local / 1.25);
          const e = 1 - Math.pow(1 - p, 3.4);
          pt.x = pt.sx + (pt.tx - pt.sx) * e;
          pt.y = pt.sy + (pt.ty - pt.sy) * e;
          pt.vx = 0; pt.vy = 0;
        } else {
          // Spring back to target + gentle idle shimmer
          const tx = pt.tx + Math.sin(tSec * 1.9 + pt.seed) * 0.9;
          const ty = pt.ty + Math.cos(tSec * 1.6 + pt.seed) * 0.9;
          pt.vx += (tx - pt.x) * 0.14;
          pt.vy += (ty - pt.y) * 0.14;

          if (pointer.active) {
            const dx = pt.x - pointer.x;
            const dy = pt.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < repulseR2 && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const force = ((repulseR - d) / repulseR) * 14;
              pt.vx += (dx / d) * force;
              pt.vy += (dy / d) * force;
            }
          }

          pt.vx *= 0.82;
          pt.vy *= 0.82;
          pt.x += pt.vx;
          pt.y += pt.vy;
        }

        const fade = Math.min(1, local / 0.35 + 0.15);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(pt.color, pt.alpha * fade);
        ctx.fill();
      }

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    const api = {
      id: 'egg',
      replay: resetSwirl,
      close: closeEgg,
      destroy: () => {
        if (!destroyed) {
          destroyed = true;
          if (raf) cancelAnimationFrame(raf);
          global.removeEventListener('keydown', onKey);
          global.removeEventListener('resize', onResize);
          restoreEggScroll();
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }
      }
    };
    activeOverlay = api;
    return api;
  }

  // ===== 9. Paper-Burn Theme Transition Engine (60fps ViewTransition + Evenodd Organic Contour) =====
  const paperBurn = (function () {
    let cv = null, ctx = null;
    let raf = 0;
    let activeSession = null;
    let pendingReplay = null;
    let ashPool = [];
    let sprites = null;
    let easeBudget=0;
    let lastOverload=-Infinity, recoverAt=0;
    let lastMetrics = {
      active: false,
      frames: 0,
      avgFrameMs: 0,
      maxFrameMs: 0,
      peakNonEmpty: 0,
      usedVT: false,
      lastDir: ''
    };

    // The match falls on the sheet, independently of pointer or keyboard focus.
    const origins = [[.50,.54],[.59,.40],[.47,.49],[.54,.52]];
    let ignition = 0;
    function ensureSprites() {
      if (sprites) return;
      function feather(rgb) {
        const c = document.createElement('canvas');
        c.width = 64; c.height = 128;
        const g = c.getContext('2d');
        const ink = g.createLinearGradient(0,124,0,0);
        ink.addColorStop(0,'rgba(152,100,222,0)');
        ink.addColorStop(.10,'rgba('+rgb+',.60)');
        ink.addColorStop(.55,'rgba('+rgb+',.34)');
        ink.addColorStop(1,'rgba('+rgb+',.02)');
        g.fillStyle = ink;
        for (let j=-2; j<=2; j++) {
          const x=32+j*10, h=[78,93,122,69,100][j+2], bend=j*4;
          g.beginPath(); g.moveTo(x-10,125);
          g.bezierCurveTo(x-3,115-h*.36,x+15,134-h*.57,x-3+bend,125-h);
          g.bezierCurveTo(x+22,125-h*.65,x+6,125-h*.51,x+9,125);
          g.closePath(); g.fill();
        }
        return c;
      }
      sprites = { violet:feather('125,98,211'), blue:feather('89,144,222') };
    }

    // Static burn times on a padded grid. The threshold only advances, so
    // tongues of fresh paper never grow back, even where holes join.
    function makePaper(w,h,ox,oy,seed,lite) {
      const step=Math.max(lite?9:5, Math.ceil(Math.sqrt(w*h/(lite?8500:26000))));
      const left=Math.ceil(ox/step)+2, top=Math.ceil(oy/step)+2;
      const cols=left+Math.ceil((w-ox)/step)+3, rows=top+Math.ceil((h-oy)/step)+3;
      const n=cols*rows, time=new Float32Array(n);
      let state=73121+seed*1753;
      function noise() {
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        return state/2147483648-1;
      }
      const scale=Math.min(w,h);
      for (const [period,gain] of [[.31,.16],[.136,.088],[.053,.043],[.021,.019],[.008,.007]]) {
        const pitch=Math.max(1,scale*period/step);
        const stride=Math.ceil(cols/pitch)+2;
        const field=new Float32Array(stride*(Math.ceil(rows/pitch)+2));
        for(let i=0;i<field.length;i++) field[i]=noise();
        for(let y=0;y<rows;y++) {
          const v=y/pitch, iy=v|0, fy=v-iy, b=fy*fy*(3-2*fy);
          for(let x=0;x<cols;x++) {
            const u=x/pitch, ix=u|0, fx=u-ix, a=fx*fx*(3-2*fx), i=iy*stride+ix;
            const t=field[i]*(1-a)+field[i+1]*a;
            const l=field[i+stride]*(1-a)+field[i+stride+1]*a;
            time[y*cols+x]+=(t+(l-t)*b)*gain*scale;
          }
        }
      }
      let end=0;
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
        const i=y*cols+x;
        if(!x||!y||x===cols-1||y===rows-1) { time[i]=1e8; continue; }
        const dx=(x-left)*step, dy=(y-top)*step;
        const r=Math.sqrt(dx*dx+dy*dy);
        const t=r+time[i]*Math.min(1,r/(scale*.25));
        time[i]=Math.max(.38*r,t);
        end=Math.max(end,time[i]);
      }

      // Marching squares. Shared edge IDs join adjacent cells without
      // coordinate hashing. Each closed loop is used by both clip and paint.
      const first=new Int32Array(n*2), second=new Int32Array(n*2);
      const ids=new Int32Array(n*2), xs=new Float32Array(n*2), ys=new Float32Array(n*2);
      let size=0;
      function link(a,b) {
        if(first[a]<0) {first[a]=b; ids[size++]=a;} else second[a]=b;
        if(first[b]<0) {first[b]=a; ids[size++]=b;} else second[b]=a;
      }
      function trace(p) {
        const u=Math.max(0,(p-.066)/.934);
        const level=(Math.min(1,u*7)*step*.95)+(end+1)*Math.pow(u,1.54);
        first.fill(-1); size=0;
        let path='', loops=0, visible=0;
        if(!u) return {path,loops,visible};
        for(let y=0;y<rows-1;y++) for(let x=0,i=y*cols;x<cols-1;x++,i++) {
          const a=time[i]<level, b=time[i+1]<level, c=time[i+1+cols]<level, d=time[i+cols]<level;
          if(a===b && b===c && c===d) continue;
          const north=i*2, east=north+3, south=north+cols*2, west=north+1;
          if(a!==b) {
            if(c!==d && a!==d) {
              const mid=(time[i]+time[i+1]+time[i+cols]+time[i+1+cols])*.25;
              if((mid<level)===a) {link(north,east);link(south,west);}
              else {link(north,west);link(south,east);}
            } else link(north,b!==c?east:c!==d?south:west);
          } else if(b!==c) link(east,c!==d?south:west);
          else link(south,west);
        }
        for(let k=0;k<size;k++) {
          let id=ids[k];
          if(first[id]<0) continue;
          let prev=-1;
          loops++;
          path+='M';
          do {
            const i=id>>1, vertical=id&1;
            const f=(level-time[i])/(time[i+(vertical?cols:1)]-time[i]);
            const x=ox+(i%cols-left+(vertical?0:f))*step;
            const y=oy+((i/cols|0)-top+(vertical?f:0))*step;
            path+=Math.round(x)+' '+Math.round(y)+' ';
            if(x>=-2 && y>=-2 && x<=w+2 && y<=h+2) {
              xs[visible]=x; ys[visible++]=y;
            }
            const next=first[id]===prev?second[id]:first[id];
            first[id]=-1; prev=id; id=next;
          } while(first[id]>=0);
          path+='Z';
        }
        return {path,loops,visible};
      }
      return {trace,xs,ys};
    }

    function paintPaper(paper,front,ox,oy,p,t,toDark,lite,maxPool,dt,constrained) {
      const {path,visible}=front;
      if(path) {
        const rim=new Path2D(path);
        ctx.lineJoin='round';
        for(const [width,color] of constrained ? [[11,'rgba(235,112,36,.25)'],[3.1,'#492519'],[1,'#ffb363']] : [[13,'rgba(235,112,36,.15)'],[6,'rgba(215,94,30,.29)'],
          [3.1,'#492519'],[1.5,'#9d4930'],[.7,'#ffb363']]) {
          ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke(rim);
        }
      }
      if(p<.185) {
        const a=Math.min(1,(.185-p)/.09);
        const y=oy-6*Math.max(0,1-p/.06);
        const glow=ctx.createRadialGradient(ox,y,1,ox,y,18);
        glow.addColorStop(0,'#fff3b3');glow.addColorStop(.2,'#fc8e38');glow.addColorStop(1,'rgba(185,67,14,0)');
        ctx.globalAlpha=a;ctx.fillStyle=glow;ctx.fillRect(ox-18,y-18,36,36);
        ctx.beginPath();ctx.moveTo(ox,y);ctx.lineTo(ox+10*a,y+12*a);
        ctx.lineWidth=1.6;ctx.strokeStyle='#87402b';ctx.stroke();
        ctx.fillStyle='#ffcf76';ctx.beginPath();ctx.arc(ox,y,2.8,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=1;
      }
      const sprite=toDark?sprites.violet:sprites.blue;
      const rise=Math.min(1,Math.max(0,(p-.11)*6));
      const stride=Math.max(1,Math.ceil(visible/(lite?105:constrained?165:380)));
      for(let i=0;i<visible;i+=stride) {
        const x=paper.xs[i], y=paper.ys[i];
        const wave=Math.sin(x*.025+y*.011+t*4)+.68*Math.sin(y*.046-x*.018-t*3.5);
        const heat=Math.max(0,(wave+.16)*.55)*rise;
        if(heat<.06) continue;
        const h=5+(lite?48:83)*heat*heat*(.72+.28*Math.sin(t*17+x*.19+y*.27));
        const w=6+h*.38, wind=-.24+.29*Math.sin(y*.031+x*.037+t*5)+.09*Math.sin(x*.12-y*.24+t*9);
        ctx.save();
        ctx.translate(x,y);ctx.transform(1,0,-wind,1,0,0);
        ctx.globalAlpha=.42+.44*heat;
        ctx.drawImage(sprite,-w/2,-h*.96,w,h);
        ctx.restore();
      }
      if(visible && p>.18 && p<.93 && Math.random()<dt*(lite?8:23)) {
        const i=Math.floor(Math.random()*visible);
        spawnAsh(paper.xs[i],paper.ys[i],-1.9,toDark,Math.random()<.32,maxPool);
      }
      return visible;
    }

    function ensureCanvas() {
      if (!cv || !document.body.contains(cv)) {
        cv = document.getElementById('serenty-burn-canvas');
        if (!cv) {
          cv = document.createElement('canvas');
          cv.id = 'serenty-burn-canvas';
          cv.className = 'burn-fx-canvas';
          cv.setAttribute('aria-hidden', 'true');
          document.body.appendChild(cv);
        }
        ctx = cv.getContext('2d');
      }
      return cv;
    }

    function clearCanvasDom() {
      document.documentElement.style.removeProperty('--burn-clip');
      if (cv) {
        cv.classList.remove('is-vt-layer', 'is-active');
        if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
      }
    }

    function clearPendingReplay() {
      if (!pendingReplay) return;
      if (pendingReplay.timer) { clearTimeout(pendingReplay.timer); pendingReplay.timer = 0; }
      if (typeof pendingReplay.cleanup === 'function') {
        try { pendingReplay.cleanup(); } catch (e) {}
      }
      pendingReplay = null;
    }

    function detachInteractGuard(session) {
      if (session && typeof session.guardOff === 'function') {
        try { session.guardOff(); } catch (e) {}
        session.guardOff = null;
      }
    }

    function finishSession(session, forceClearCanvas) {
      if (!session || session.finished) return;
      session.finished = true;
      detachInteractGuard(session);
      session.trails?.release();
      if(session.clipAnim){
        try{session.clipAnim.cancel()}catch{}
        session.clipAnim=null;
      }
      if (session.holdAnim) {
        try { session.holdAnim.cancel(); } catch (e) {}
        session.holdAnim = null;
      }
      if (session.vt) {
        try { session.vt.skipTransition(); } catch (e) {}
        session.vt = null;
      }
      document.documentElement.style.removeProperty('--burn-clip');
      document.documentElement.classList.remove('is-theme-switching');
      if (cv) cv.classList.remove('is-vt-layer');
      if (typeof session.onFinish === 'function') {
        try { session.onFinish(); } catch (e) {}
      }
      if (forceClearCanvas) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        ashPool.length = 0;
        if (cv) {
          cv.classList.remove('is-active');
          if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
        }
        lastMetrics.active = false;
        if (activeSession === session) activeSession = null;
      }
    }

    function cancel() {
      clearPendingReplay();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      const s = activeSession;
      activeSession = null;
      ashPool.length = 0;
      if (s && !s.finished) {
        finishSession(s, true);
      } else {
        clearCanvasDom();
        document.documentElement.classList.remove('is-theme-switching', 'is-theme-morph');
        lastMetrics.active = false;
      }
    }

    function spawnAsh(x, y, outAng, toDark, isSpark, maxPool) {
      if (ashPool.length >= maxPool) return;
      const spd = isSpark ? rand(20, 62) : rand(10, 36);
      const vx = Math.cos(outAng) * spd * 0.44 + rand(-14, 14);
      const vy = Math.sin(outAng) * spd * 0.20 - rand(20, 56);
      if (isSpark) {
        ashPool.push({
          spark: true,
          x, y, vx, vy,
          life: rand(0.22, 0.48),
          t: 0,
          size: rand(1.0, 2.1),
          col: toDark
            ? (Math.random() < 0.45 ? [255, 228, 170] : [224, 109, 63])
            : (Math.random() < 0.48 ? [255, 244, 210] : [126, 164, 232]),
          phase: rand(0, 6.28)
        });
      } else {
        ashPool.push({
          spark: false,
          x, y, vx, vy,
          life: rand(0.33, 0.60),
          t: 0,
          w: rand(2.6, 6.2),
          h: rand(1.6, 4.0),
          rot: rand(0, 6.28),
          vrot: rand(-4.2, 4.2),
          col: toDark
            ? (Math.random() < 0.65 ? [38, 28, 22] : [92, 62, 42])
            : (Math.random() < 0.65 ? [146, 150, 158] : [206, 198, 186]),
          phase: rand(0, 6.28)
        });
      }
    }

    function stepAsh(dt, W, H) {
      if (!ashPool.length || !ctx) return;
      for (let i = ashPool.length - 1; i >= 0; i--) {
        const pt = ashPool[i];
        pt.t += dt;
        if (pt.t >= pt.life) {
          ashPool.splice(i, 1);
          continue;
        }
        const p = pt.t / pt.life;
        pt.vx += Math.sin(pt.t * 6.5 + pt.phase) * 32 * dt;
        pt.vy += (pt.spark ? -26 : 120) * dt;
        const damp = Math.pow(0.96, dt * 60);
        pt.vx *= damp;
        pt.vy *= damp;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.x < -20 || pt.x > W + 20 || pt.y < -20 || pt.y > H + 20) {
          ashPool.splice(i, 1);
          continue;
        }
        const alpha = (1 - p * p) * (pt.spark ? 0.90 : 0.68);
        if (pt.spark) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1 - p * 0.45), 0, Math.PI * 2);
          ctx.fillStyle = rgbStr(pt.col, alpha);
          ctx.fill();
        } else {
          pt.rot += pt.vrot * dt;
          const cw = pt.w * 0.5;
          const ch = pt.h * 0.5;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.beginPath();
          ctx.moveTo(-cw, -ch * 0.6);
          ctx.lineTo(cw * 0.85, -ch);
          ctx.lineTo(cw, ch * 0.75);
          ctx.lineTo(-cw * 0.7, ch);
          ctx.closePath();
          ctx.fillStyle = rgbStr(pt.col, alpha);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    function play(opts) {
      cancel();
      const o = opts || {};
      const toDark = !!o.toDark;
      const onCommit = o.onCommit || (() => {});
      const onBeforeStart = o.onBeforeStart || (() => {});
      const onFinish = o.onFinish || (() => {});
      const W = global.innerWidth || 1024, H = global.innerHeight || 768;
      // Protect bursts on software renderers. Never hide the effect when the
      // user explicitly selects Lite. A later tap retries at reduced density.
      const recovering = !o.lite && performance.now() < recoverAt;
      if (recovering || prefersReduced() || typeof document.startViewTransition !== 'function' ||
          !global.Path2D || !global.CSS?.supports('clip-path','path(evenodd, "M0 0H1V1Z")')) {
        lastMetrics = {active:false, usedVT:false, quality:'instant', reason:recovering?'budget':'unsupported', frames:0, lastDir:toDark?'day->night':'night->day'};
        try { onCommit(); } finally { onFinish(); }
        return;
      }
      const seed=ignition++ % origins.length;
      const [cx,cy]=origins[seed], ox=W*cx, oy=H*cy;
      const isMob = W < 680;
      const startMs=performance.now();
      const lite=!!o.lite||easeBudget>0||navigator.deviceMemory<=2;
      const samples=[];
      function record(session){
        samples.sort((a,b)=>a-b);
        lastMetrics.p95=+(samples[Math.floor(samples.length*.95)]||0).toFixed(1);
        lastMetrics.overBudget=samples.filter(n=>n>33.34).length;
        if(!o.lite && (samples.length < 12 || lastMetrics.firstMs > 135)) easeBudget=2;
        else if(!o.lite){
          if(lastMetrics.p95>25||lastMetrics.overBudget>Math.max(2,samples.length*.035))easeBudget=2;
          else if(lastMetrics.p95<=20&&easeBudget>0)easeBudget--;
        }
        if (!o.lite) {
          const avg = session.frameSum / Math.max(1,samples.length);
          const overloaded = samples.length < 8 ||
            (avg > 42 && lastMetrics.overBudget > samples.length * .35);
          const now = performance.now();
          if (overloaded && lite && now-lastOverload < 10000) {
            recoverAt = now + 12000;
            lastMetrics.recoveryMs = 12000;
            easeBudget = 2;
          }
          lastOverload = overloaded ? now : -Infinity;
        }
        lastMetrics.quality=lite?'lite':'normal';
        lastMetrics.clipMode=session.clipAnim?'snapshot':session.clipFallback?'css':'canvas';
        lastMetrics.frames=session.frameCnt;
      }
      const maxPool = lite ? 6 : isMob ? 10 : 18;
      const burnDurMs = Math.max(360, Math.min(Number(o.duration) || 1420, 2200));
      const dpr = lite ? 0.70 : W >= 1024 ? 1 : Math.min(global.devicePixelRatio || 1, 1.25);
      ensureCanvas();
      if (!ctx) {
        try { onCommit(); } finally { onFinish(); }
        return;
      }
      ensureSprites();
      if(cv.width!==Math.round(W*dpr)) cv.width = Math.round(W*dpr);
      if(cv.height!==Math.round(H*dpr)) cv.height = Math.round(H*dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ashPool.length = 0;

      lastMetrics = {
        active: true,
        frames: 0,
        avgFrameMs: 0,
        maxFrameMs: 0,
        peakNonEmpty: 0,
        usedVT: false,
        origin: [cx,cy], maxLoops:0, duration:burnDurMs,
        lastDir: toDark ? 'day->night' : 'night->day'
      };

      let paper;
      const session = {
        vt: null,
        holdAnim: null,
        onFinish,
        finished: false,
        armedAt: performance.now() + 55,
        guardOff: null,
        frameSum: 0,
        frameMax: 0,
        frameCnt: 0
      };
      activeSession = session;

      function runAshTailLoop(lastTs, maxTailMs) {
        if (activeSession !== session) return;
        const limitMs = maxTailMs || 620;
        const tailStart = performance.now();
        let dirty=null;
        function tailTick(now) {
          if (activeSession !== session) return;
          const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
          lastTs = now;
          if(dirty)ctx.clearRect(dirty.x,dirty.y,dirty.w,dirty.h);
          else ctx.clearRect(0,0,W,H);
          stepAsh(dt, W, H);
          let left=W,top=H,right=0,bottom=0;
          for(const a of ashPool){left=Math.min(left,a.x);top=Math.min(top,a.y);right=Math.max(right,a.x);bottom=Math.max(bottom,a.y)}
          dirty=Number.isFinite(left)&&right>=left&&bottom>=top?{x:left-36,y:top-36,w:right-left+72,h:bottom-top+72}:null;
          if (ashPool.length > 0 && (now - tailStart) < limitMs) {
            raf = requestAnimationFrame(tailTick);
          } else {
            raf = 0;
            ashPool.length = 0;
            ctx.clearRect(0, 0, W, H);
            cv.classList.remove('is-active');
            lastMetrics.active = false;
            if (activeSession === session) activeSession = null;
          }
        }
        raf = requestAnimationFrame(tailTick);
      }

      function yieldForInteraction(s) {
        if (!s || s.finished) return;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        finishSession(s, false);
        if (ashPool.length > 0) {
          runAshTailLoop(performance.now(), 320);
        } else {
          if (cv) {
            cv.classList.remove('is-active');
            if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
          }
          lastMetrics.active = false;
          if (activeSession === s) activeSession = null;
        }
      }

      function findScrollable(el) {
        let cur = el;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          try {
            const st = getComputedStyle(cur);
            if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 1) {
              return cur;
            }
          } catch (e) {}
          cur = cur.parentElement;
        }
        return document.scrollingElement || document.documentElement;
      }

      function attachInteractGuard(s) {
        const ACT_SEL = 'button, a, input, textarea, select, label, summary, [data-act], [role="button"], .door-card, .opt-btn, .search-hit, .course-card, .exam-list-row';
        const isRootTarget = (t) => (!t || t === document.documentElement || t === document.body);
        const onPointerDown = (e) => {
          if (activeSession !== s || s.finished) return;
          if (performance.now() < s.armedAt) return;
          if (e.isPrimary === false) return;
          if (!isRootTarget(e.target)) return;

          yieldForInteraction(s);
          const under = document.elementFromPoint(e.clientX, e.clientY);
          if (under && /^(INPUT|TEXTAREA|SELECT)$/.test(under.tagName)) {
            try { under.focus(); } catch (err) {}
          }
          if (under && under.id === 'hrbust-canvas') {
            try {
              under.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                cancelable: true,
                clientX: e.clientX,
                clientY: e.clientY,
                pointerId: e.pointerId || 1,
                pointerType: e.pointerType || 'mouse',
                button: e.button || 0,
                buttons: e.buttons || 1
              }));
            } catch (err) {}
          }

          if (e.button === 0 || e.pointerType === 'touch') {
            clearPendingReplay();
            const rec = { x: e.clientX, y: e.clientY, target: under, handled: false, timer: 0, cleanup: null };
            const fireTarget = (cx, cy) => {
              if(!rec.target?.isConnected || rec.target.closest('[data-act*=delete],[data-act*=reset]'))return;
              const hit = document.elementFromPoint(cx, cy) || rec.target;
              const actEl = (hit && hit.closest) ? (hit.closest(ACT_SEL) || hit) : hit;
              if (rec.target?.isConnected && (rec.target.closest(ACT_SEL)||rec.target)===actEl && actEl && !isRootTarget(actEl) && typeof actEl.click === 'function') {
                actEl.click();
              }
            };
            const onCapClick = (ce) => {
              if (rec.handled) { clearPendingReplay(); return; }
              if (!isRootTarget(ce.target)) { rec.handled = true; clearPendingReplay(); return; }
              if (Math.hypot(ce.clientX - rec.x, ce.clientY - rec.y) > 14) {
                rec.handled = true; clearPendingReplay(); return;
              }
              rec.handled = true;
              try { ce.stopImmediatePropagation(); ce.preventDefault(); } catch (err) {}
              clearPendingReplay();
              fireTarget(ce.clientX, ce.clientY);
            };
            const onUp = (ue) => {
              if (rec.handled) return;
              if (Math.hypot(ue.clientX - rec.x, ue.clientY - rec.y) > 14) {
                rec.handled = true;
                clearPendingReplay();
                return;
              }
              rec.timer = setTimeout(() => {
                if (rec.handled) return;
                rec.handled = true;
                clearPendingReplay();
                fireTarget(ue.clientX, ue.clientY);
              }, 45);
            };
            const expireTimer = setTimeout(() => {
              if (!rec.handled) clearPendingReplay();
            }, 350);
            rec.cleanup = () => {
              clearTimeout(expireTimer);
              global.removeEventListener('pointercancel',clearPendingReplay,true);
              global.removeEventListener('click', onCapClick, true);
              global.removeEventListener('pointerup', onUp, true);
            };
            pendingReplay = rec;
            global.addEventListener('pointercancel',clearPendingReplay,true);
            global.addEventListener('click', onCapClick, true);
            global.addEventListener('pointerup', onUp, { capture: true, once: true });
          }
        };

        const onWheel = (e) => {
          if (activeSession !== s || s.finished) return;
          if (performance.now() < s.armedAt) return;
          if (!isRootTarget(e.target)) return;
          yieldForInteraction(s);
          const under = document.elementFromPoint(e.clientX, e.clientY);
          const sc = findScrollable(under);
          if (sc && typeof sc.scrollBy === 'function') {
            try { sc.scrollBy(e.deltaX || 0, e.deltaY || 0); } catch (err) {}
          }
        };

        global.addEventListener('pointerdown', onPointerDown, true);
        global.addEventListener('wheel', onWheel, { capture: true, passive: true });
        s.guardOff = () => {
          global.removeEventListener('pointerdown', onPointerDown, true);
          global.removeEventListener('wheel', onWheel, true);
        };
      }

      // Full View Transitions Dual-Layer Paper Burn
      lastMetrics.usedVT = true;
      try { onBeforeStart(); } catch (e) {}
      cv.classList.add('is-active', 'is-vt-layer');
      document.documentElement.classList.remove('is-theme-morph');
      document.documentElement.classList.add('is-theme-switching');
      document.documentElement.style.setProperty('--burn-clip', `path(evenodd, "M-2 -2H${W + 4}V${H + 4}H-2Z")`);
      attachInteractGuard(session);
      const detach = session.guardOff;
      const endEarly=()=>{if(activeSession===session) cancel()};
      global.addEventListener('resize',endEarly);
      document.addEventListener('visibilitychange',endEarly);
      session.guardOff=()=>{detach();global.removeEventListener('resize',endEarly);document.removeEventListener('visibilitychange',endEarly)};

      let vt = null;
      try {
        session.trails = ambientBackdrop.shareTrails(ctx);
        vt = document.startViewTransition(() => {
          if (activeSession===session && !session.finished) onCommit();
        });
      } catch (e) {
        document.documentElement.classList.remove('is-theme-switching');
        document.documentElement.style.removeProperty('--burn-clip');
        cv.classList.remove('is-vt-layer', 'is-active');
        try { onCommit(); } catch (e2) {}
        finishSession(session, true);
        return;
      }

      session.vt = vt;
      vt.ready.then(() => {
        if (activeSession !== session || session.finished) return;
        // Keep the snapshot's transition guard until finishSession (including cancellation).
        // Re-enabling backdrop filters here invalidates the entire page at ignition.
        try {
          session.holdAnim = document.documentElement.animate(
            { opacity: [1, 1] },
            { duration: burnDurMs + 500, pseudoElement: '::view-transition-old(root)' }
          );
        } catch (e) {}

        const t0 = performance.now();
        // Reuse the lightweight burn mesh on a slow snapshot, without skipping ignition or shortening the effect.
        const strained=t0-startMs>105;
        // Only the transparent flame overlay is rasterized at reduced density.
        // Text, reader pages, paper mask and the application snapshot stay native.
        if (strained && !lite && W*H>1500000) {
          const scale=Math.sqrt(1200000/(W*H));
          cv.width=Math.round(W*scale);cv.height=Math.round(H*scale);
          ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0);
        }
        paper=makePaper(W,H,ox,oy,seed,lite||strained);
        lastMetrics.readyMs=+(t0-startMs).toFixed(1);
        let constrained = strained, missed=0;
        let last = t0;
        function tick(now) {
          if (activeSession !== session || session.finished) return;
          const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
          const fMs = now - last;
          last = now;
          if (session.frameCnt > 0) {
            samples.push(fMs);session.frameSum += fMs;
            if (fMs > session.frameMax) session.frameMax = fMs;
          }
          session.frameCnt++;

          const elapsed = Math.max(0,now - t0);
          // Absorb a slow snapshot progressively without skipping the match.
          const budget = Math.max(burnDurMs*.76, burnDurMs-(t0-startMs));
          const p = session.frameCnt===1 ? 0 : Math.min(1, elapsed / budget);
          if(session.frameCnt===1) lastMetrics.firstMs=+(performance.now()-startMs).toFixed(1);
          if (session.frameCnt>1 && fMs>34 && ++missed>=3) constrained=true;
          lastMetrics.constrained=constrained;
          const front=paper.trace(p);
          lastMetrics.maxLoops=Math.max(lastMetrics.maxLoops,front.loops);
          const clip='path(evenodd, "M-2 -2H'+(W+4)+'V'+(H+4)+'H-2Z'+front.path+'")';
          if(session.prevClip!==clip){
            // Limit the changing path to the outgoing snapshot. A root variable update
            // on every frame otherwise invalidates styles throughout the question list.
            if(!session.clipFallback){
              try{
                if(!session.clipAnim){
                  if(!global.KeyframeEffect||!('pseudoElement' in KeyframeEffect.prototype))throw Error();
                  const target='::view-transition-old(root)';
                  const fx=new KeyframeEffect(document.documentElement,[{clipPath:clip},{clipPath:clip}],
                    {duration:burnDurMs+500,pseudoElement:target});
                  if(fx.pseudoElement!==target)throw Error();
                  session.clipAnim=new Animation(fx,document.timeline);
                  session.clipAnim.play();
                }else session.clipAnim.effect.setKeyframes([{clipPath:clip},{clipPath:clip}]);
              }catch{
                session.clipAnim?.cancel();session.clipAnim=null;session.clipFallback=true;
              }
            }
            if(session.clipFallback)document.documentElement.style.setProperty('--burn-clip',clip);
            session.prevClip=clip;
          }
          ctx.clearRect(0, 0, W, H);
          session.trails?.draw(dt, now);
          const vis = paintPaper(paper,front,ox,oy,p,elapsed/1000,toDark,lite,maxPool,dt,constrained);
          if (vis > lastMetrics.peakNonEmpty) lastMetrics.peakNonEmpty = vis;
          stepAsh(dt, W, H);

          if (p < 1) {
            raf = requestAnimationFrame(tick);
          } else {
            record(session);
            lastMetrics.avgFrameMs = +(session.frameSum / Math.max(1, session.frameCnt - 1)).toFixed(2);
            lastMetrics.maxFrameMs = +session.frameMax.toFixed(2);
            finishSession(session, false);
            runAshTailLoop(now, 480);
          }
        }
        raf = requestAnimationFrame(tick);
      }).catch(() => {
        finishSession(session, true);
      });

      vt.finished.then(() => {
        if (!session.finished) {
          finishSession(session, true);
        }
      }).catch(() => {
        if (!session.finished) {
          finishSession(session, true);
        }
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && activeSession) cancel();
    });

    if(global.requestIdleCallback)global.requestIdleCallback(()=>{
      if(prefersReducedMotionSafe()||document.hidden||activeSession)return;
      ensureSprites();ensureCanvas();
      const w=global.innerWidth,h=global.innerHeight;
      if(w>=1024&&w*h<=2400000){
        cv.width=w;cv.height=h;
        ctx.drawImage(sprites.violet,0,0);ctx.clearRect(0,0,64,64);
      }
    },{timeout:1400});
    function prefersReducedMotionSafe(){return global.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
    return {
      play,
      cancel,
      getMetrics: () => Object.assign({}, lastMetrics)
    };
  })();

  UQ.particles = {
    setEnabled(val) {
      fxEnabled = !!val;
      if (!fxEnabled) setComboEmbers(null, 0);
    },
    isEnabled: () => fxEnabled,
    playSplash,
    getLastSplashLayout: () => lastSplashLayout,
    mountBrandTear,
    ambientBackdrop,
    playEasterEgg,
    dissolveCard,
    burstOption,
    burstCloze,
    burstStar,
    burstWrongClear,
    setComboEmbers,
    playPaperBurnTransition: paperBurn.play,
    cancelPaperBurnTransition: paperBurn.cancel,
    getPaperBurnMetrics: paperBurn.getMetrics,
    closeActiveOverlay,
    hasActiveOverlay: () => !!activeOverlay
  };
})(window);
