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

    // Update & draw particles
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const pt = fxParticles[i];
      pt.t += dt;
      if (pt.t >= pt.life) {
        fxParticles.splice(i, 1);
        continue;
      }
      const p = pt.t / pt.life;
      // Optional curl drift for organic card dissolve
      if (pt.curl) {
        const wave = Math.sin(pt.y * 0.028 + pt.seed + pt.t * 4.5) * pt.curl;
        pt.vx += wave * dt;
      }
      pt.vy += pt.gy * dt;
      pt.vx *= Math.pow(pt.drag, dt * 60);
      pt.vy *= Math.pow(pt.drag, dt * 60);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;

      let alpha = pt.alpha;
      if (p < pt.fadeIn) alpha *= (p / pt.fadeIn);
      else alpha *= Math.max(0, 1 - Math.pow((p - pt.fadeIn) / (1 - pt.fadeIn), pt.fadePow));
      if (alpha <= 0.01) continue;

      const rad = Math.max(0.45, pt.size * (pt.shrink ? (1 - p * 0.52) : 1));
      fxCtx.beginPath();
      fxCtx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
      fxCtx.fillStyle = rgbStr(pt.color, alpha);
      fxCtx.fill();
    }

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
    const total = isMob ? 560 : 820;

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

    // Subtle soft fade/lift on original card before swap
    const origTransition = cardEl.style.transition;
    const origOpacity = cardEl.style.opacity;
    const origTransform = cardEl.style.transform;
    cardEl.style.transition = 'opacity 0.22s ease, transform 0.26s ease, filter 0.24s ease';
    cardEl.style.opacity = '0';
    cardEl.style.transform = 'translateX(14px) scale(0.982)';
    cardEl.style.filter = 'blur(1.5px)';

    setTimeout(() => {
      if (onPeak) onPeak();
      cardEl.style.transition = origTransition;
      cardEl.style.opacity = origOpacity;
      cardEl.style.transform = origTransform;
      cardEl.style.filter = '';
    }, 210);

    setTimeout(() => {
      if (onDone) onDone();
    }, 760);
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

  // ===== 7. Opening Splash Animation (2.6s "做题王" Particle Assembly, Tap to Skip) =====
  function playSplash(opts) {
    closeActiveOverlay();
    const onDone = opts && opts.onDone;
    const durationMs = (opts && opts.durationMs) || 2650;
    const force = !!(opts && opts.force);

    if (!force && (!fxEnabled || prefersReduced())) {
      if (onDone) onDone();
      return { skip: () => {} };
    }

    const pal = getPalette();
    const vw = global.innerWidth || 1024;
    const vh = global.innerHeight || 768;
    const isMob = vw < 640;

    const wrap = document.createElement('div');
    wrap.id = 'serenty-splash-overlay';
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:200',
      `background:${pal.bg}`,
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'cursor:pointer',
      'touch-action:none',
      'opacity:1',
      'transition:opacity 0.28s ease'
    ].join(';');

    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    wrap.appendChild(cv);

    const hint = document.createElement('div');
    hint.style.cssText = [
      'position:absolute',
      'bottom:max(34px, calc(24px + env(safe-area-inset-bottom, 0px)))',
      'left:0',
      'right:0',
      'text-align:center',
      'pointer-events:none',
      'transition:opacity 0.35s ease',
      'opacity:0'
    ].join(';');
    hint.innerHTML = `<div style="font-family:'Iowan Old Style','Georgia','Songti SC',serif;font-size:${isMob ? 26 : 30}px;font-weight:700;letter-spacing:0.06em;color:${pal.titleText};line-height:1.2;">Serenty</div>`
      + `<div style="margin-top:6px;font-size:12.5px;color:${pal.subText};letter-spacing:0.04em;">轻触任意位置直接进入</div>`;
    wrap.appendChild(hint);

    // Lock background scroll while full-screen overlay is visible (eliminates side scrollbar)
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
    const dpr = Math.min(global.devicePixelRatio || 1, MAX_DPR);
    cv.width = Math.max(1, Math.round(vw * dpr));
    cv.height = Math.max(1, Math.round(vh * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pScale = isMob ? Math.min(vw * 0.84, vh * 0.50) : Math.min(vw * 0.36, vh * 0.60, 410);
    const centerX = vw * 0.5;
    const centerY = vh * 0.44;
    const count = isMob ? 1400 : 1850;
    const sampled = samplePortraitParticles(count);

    // Ambient orbital star dust
    const orbitDust = [];
    for (let i = 0; i < 72; i++) {
      orbitDust.push({
        ring: i % 2,
        ang: rand(0, Math.PI * 2),
        spd: (i % 2 === 0 ? 1 : -1) * rand(0.10, 0.24),
        size: rand(0.8, 1.65),
        alpha: rand(0.18, 0.42)
      });
    }

    const particles = sampled.points.map((pt) => {
      const tx = centerX + (pt.x / sampled.size - 0.5) * pScale;
      const ty = centerY + (pt.y / sampled.size - 0.5) * pScale;
      const ang = rand(0, Math.PI * 2);
      const dist = rand(pScale * 0.55, Math.max(vw, vh) * 0.55);
      const sx = centerX + Math.cos(ang) * dist;
      const sy = centerY + Math.sin(ang) * dist;
      let col = pal.ink;
      let sz = rand(0.85, 1.55);
      if (pt.kind === 'key') {
        const r = Math.random();
        col = r < 0.76 ? pal.ink : (r < 0.90 ? pal.accent : pal.blue);
        sz = isMob ? rand(1.0, 1.65) : rand(1.05, 1.75);
      } else if (pt.kind === 'mid') {
        col = Math.random() < 0.82 ? pal.ink : pal.inkSoft;
        sz = rand(0.85, 1.40);
      } else {
        col = Math.random() < 0.70 ? pal.inkSoft : pal.accent;
        sz = rand(0.65, 1.15);
      }
      return {
        tx, ty,
        x: sx, y: sy,
        sx, sy,
        ex: tx + Math.cos(ang) * rand(120, 320),
        ey: ty + Math.sin(ang) * rand(90, 260) - 45,
        size: sz,
        color: col,
        alpha: pt.kind === 'key' ? rand(0.82, 0.98) : (pt.kind === 'mid' ? rand(0.58, 0.84) : rand(0.28, 0.52)),
        delay: pt.kind === 'key' ? rand(0.05, 0.34) : rand(0.14, 0.52),
        seed: rand(0, 6.28)
      };
    });

    let raf = 0;
    let started = performance.now();
    let skipping = false;
    let skipAt = 0;
    let destroyed = false;

    function finish() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      wrap.removeEventListener('pointerdown', triggerSkip);
      global.removeEventListener('keydown', triggerSkip);
      restoreScroll();
      wrap.style.opacity = '0';
      setTimeout(() => {
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (activeOverlay && activeOverlay.id === 'splash') activeOverlay = null;
        if (onDone) onDone();
      }, 280);
    }

    function triggerSkip(e) {
      if (e && e.type === 'keydown' && e.key === 'Tab') return;
      if (skipping || destroyed) return;
      skipping = true;
      skipAt = performance.now();
      hint.style.opacity = '0';
    }

    wrap.addEventListener('pointerdown', triggerSkip);
    global.addEventListener('keydown', triggerSkip);

    function frame(now) {
      if (destroyed) return;
      const elapsed = now - started;
      const tSec = elapsed / 1000;
      ctx.clearRect(0, 0, vw, vh);

      const exitDur = skipping ? 260 : 380;
      const exitStart = skipping ? (skipAt - started) : (durationMs - exitDur);
      const exitProg = elapsed >= exitStart ? Math.min(1, (elapsed - exitStart) / exitDur) : 0;

      // Show title & skip hint smoothly as portrait locks in
      if (!skipping && elapsed > 360 && elapsed < exitStart) {
        hint.style.opacity = '1';
      } else if (exitProg > 0.1) {
        hint.style.opacity = '0';
      }

      // 1. Serene Star-Atlas orbital rings behind portrait
      const ringAlpha = (1 - exitProg) * Math.min(1, tSec / 0.45);
      const r1 = pScale * 0.56;
      const r2 = pScale * 0.68;
      ctx.save();
      ctx.globalAlpha = ringAlpha;
      ctx.translate(centerX, centerY);

      ctx.beginPath();
      ctx.arc(0, 0, r1, 0, Math.PI * 2);
      ctx.strokeStyle = pal.orbit;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(tSec * 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r2, 0.25, 1.95);
      ctx.strokeStyle = rgbStr(pal.blue, 0.22);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r2, 3.35, 4.9);
      ctx.strokeStyle = rgbStr(pal.accent, 0.24);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      orbitDust.forEach((d) => {
        const rad = d.ring === 0 ? r1 : r2;
        const a = d.ang + tSec * d.spd;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, d.size, 0, Math.PI * 2);
        ctx.fillStyle = pal.orbitDot;
        ctx.globalAlpha = d.alpha * ringAlpha;
        ctx.fill();
      });
      ctx.restore();

      // 2. Draw portrait particles
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const local = Math.max(0, tSec - pt.delay);
        const assemble = Math.min(1, local / 1.15);
        // Smooth springy cubic ease-out
        const e = 1 - Math.pow(1 - assemble, 3.4);

        let x = pt.sx + (pt.tx - pt.sx) * e;
        let y = pt.sy + (pt.ty - pt.sy) * e;

        // Subtle calm breathing when assembled
        if (assemble > 0.85 && exitProg === 0) {
          const breathe = Math.sin(tSec * 2.6 + pt.seed) * 0.9;
          x += breathe;
          y += Math.cos(tSec * 2.1 + pt.seed) * 0.7;
        }

        // Exit dispersion
        let a = pt.alpha * Math.min(1, local / 0.35 + 0.15);
        if (exitProg > 0) {
          const ep = exitProg * exitProg;
          x = x + (pt.ex - pt.tx) * ep;
          y = y + (pt.ey - pt.ty) * ep;
          a *= (1 - exitProg);
        }

        if (a <= 0.02) continue;
        ctx.beginPath();
        ctx.arc(x, y, pt.size, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(pt.color, a);
        ctx.fill();
      }

      // 3. Delicate diagonal specular glint sweeping across lenses (never obscures eyes)
      if (!skipping && tSec > 1.38 && tSec < 2.02) {
        const gp = (tSec - 1.38) / 0.64;
        const gx = centerX + (-0.17 + gp * 0.34) * pScale;
        const gy = centerY + (192 / 440 - 0.5) * pScale;
        const ga = Math.sin(gp * Math.PI) * 0.36;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(-0.55);
        const grad = ctx.createLinearGradient(-pScale * 0.04, 0, pScale * 0.04, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, rgbStr(pal.blue, ga));
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-pScale * 0.04, -pScale * 0.055, pScale * 0.08, pScale * 0.11);
        ctx.restore();
      }

      if (exitProg >= 1) {
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    const api = {
      id: 'splash',
      skip: triggerSkip,
      destroy: () => {
        if (!destroyed) {
          destroyed = true;
          if (raf) cancelAnimationFrame(raf);
          wrap.removeEventListener('pointerdown', triggerSkip);
          global.removeEventListener('keydown', triggerSkip);
          restoreScroll();
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }
      }
    };
    activeOverlay = api;
    return api;
  }

  // ===== 8. Completion Easter Egg: "你才是真正的做题王" Interactive Particle Typography =====
  function playEasterEgg(opts) {
    closeActiveOverlay();
    const courseTitle = (opts && opts.courseTitle) || '专业课';
    const totalChoice = (opts && opts.totalChoice) || 0;
    const accPct = (opts && opts.accPct);
    const onClose = opts && opts.onClose;

    const pal = getPalette();
    let vw = global.innerWidth || 1024;
    let vh = global.innerHeight || 768;
    let isNarrow = vw < 680;

    const wrap = document.createElement('div');
    wrap.id = 'serenty-egg-overlay';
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
    statBadge.innerHTML = `<span style="white-space:nowrap;">《${String(courseTitle).replace(/</g, '&lt;')}》</span>`
      + ` <span style="white-space:nowrap;">${totalChoice ? totalChoice + '/' + totalChoice + ' 选择题' : '选择题'}全部通关</span>${accStr}`;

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
    closeBtn.textContent = '收下勋章，继续刷题';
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

      const lines = isNarrow ? ['你才是真正的', '做题王'] : ['你才是真正的做题王'];
      const maxW = vw * (isNarrow ? 0.90 : 0.88);
      const fontSize = isNarrow
        ? Math.max(38, Math.min(62, Math.floor((maxW - 18) / 6.2)))
        : Math.max(48, Math.min(94, Math.floor((maxW - 36) / 9.4)));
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
    closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeEgg(); });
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

  UQ.particles = {
    setEnabled(val) {
      fxEnabled = !!val;
      if (!fxEnabled) setComboEmbers(null, 0);
    },
    isEnabled: () => fxEnabled,
    playSplash,
    playEasterEgg,
    dissolveCard,
    burstOption,
    burstCloze,
    burstStar,
    burstWrongClear,
    setComboEmbers,
    closeActiveOverlay,
    hasActiveOverlay: () => !!activeOverlay
  };
})(window);
