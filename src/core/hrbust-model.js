(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  // 哈尔滨理工大学新主楼 · 测绘级高精 3D 激光点云引擎（Float32Array + 分桶批量 fillRect）
  let cv = null;
  let ctx = null;
  let raf = 0;
  let ro = null;
  let boundEl = null;
  let handlers = null;

  let N = 0;
  let tx, ty, tz, px, py, pz, vx, vy, vz, kind, seed, sz;
  let wireEdges = [];   // [x1,y1,z1, x2,y2,z2, isAccent]
  let groundArcs = [];  // Array<Array<[x,y,z]>>
  let lastMobile = false;
  let modelMode = 'hrbust'; // 'hrbust' | 'astrolabe'
  let lastMode = 'hrbust';
  let paused = false;

  let preset = 'hero';
  let wireframe = true;
  let fullscreen = false;
  let isMobileMode = false;
  let onToggleFullscreen = null;

  let yaw = -0.38, pitch = -0.09, zoom = 1.05;
  let tYaw = -0.38, tPitch = -0.09, tZoom = 1.05;
  let vYaw = 0, vPitch = 0;
  let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
  let hoverX = -9999, hoverY = -9999, hovering = false;
  let lastInteract = performance.now();
  let ripples = [];
  let scanY = -10;
  let scanTimer = 0;
  let running = false;
  let w = 800, h = 400, dpr = 1;
  const centerY = 21.0;
  let lastDrawTime = 0;
  let lastFrameMs = 0;

  // 预分配分桶渲染数组（零每帧 GC）
  const bEdge = [[], [], []];
  const bWin = [[], [], []];
  const bGnd = [[], [], []];
  const bTree = [[], [], []];
  const bLit = [];
  const bSpire = [];
  const bScan = [];

  function seeded(i) {
    const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  function prefersReduced() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function buildHrbustGeometry(isMob) {
    const pts = []; // [x, y, z, kind, size]
    wireEdges = [];
    groundArcs = [];
    const edgeStep = isMob ? 1.95 : 1.08;
    const winMul = isMob ? 0.62 : 1.0;
    let rngIdx = 1;
    const rand = () => seeded(rngIdx++);

    function pushPt(x, y, z, k, s) {
      pts.push(x, y, z, k, s);
    }
    function addSeg(x1, y1, z1, x2, y2, z2, step, k, s, withWire, wireAccent) {
      if (withWire) wireEdges.push([x1, y1, z1, x2, y2, z2, wireAccent ? 1 : 0]);
      const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const cnt = Math.max(2, Math.round(len / step));
      for (let i = 0; i <= cnt; i++) {
        const t = i / cnt;
        pushPt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t, k, s);
      }
    }
    function addBox(x0, x1, y0, y1, z0, z1, opts) {
      const o = opts || {};
      const st = o.step || edgeStep;
      const ek = o.edgeKind !== undefined ? o.edgeKind : 0;
      const es = o.edgeSize || 1.25;
      const wa = !!o.wireAccent;
      const skipBottom = !!o.skipBottom;
      const litProb = o.litProb !== undefined ? o.litProb : 0.23;
      const xs = [x0, x1], zs = [z0, z1];
      for (const x of xs) for (const z of zs) addSeg(x, y0, z, x, y1, z, st, ek, es, !o.noWire, wa);
      for (const z of zs) addSeg(x0, y1, z, x1, y1, z, st, ek, es, !o.noWire, wa);
      for (const x of xs) addSeg(x, y1, z0, x, y1, z1, st, ek, es, !o.noWire, wa);
      if (!skipBottom) {
        for (const z of zs) addSeg(x0, y0, z, x1, y0, z, st * 1.35, ek, es * 0.85, false, false);
        for (const x of xs) addSeg(x, y0, z0, x, y0, z1, st * 1.35, ek, es * 0.85, false, false);
      }
      if (o.beltY) {
        for (const by of o.beltY) {
          for (const z of zs) addSeg(x0, by, z, x1, by, z, st * 1.5, ek, es * 0.9, false, false);
          for (const x of xs) addSeg(x, by, z0, x, by, z1, st * 1.5, ek, es * 0.9, false, false);
        }
      }
      if (o.winX && o.winY) {
        const cols = Math.max(2, Math.round(o.winX * winMul));
        const rows = Math.max(2, Math.round(o.winY * (isMob ? 0.68 : 1)));
        for (let r = 0; r < rows; r++) {
          const wy = y0 + (y1 - y0) * ((r + 0.62) / (rows + 0.25));
          for (let c = 0; c < cols; c++) {
            const wx = x0 + (x1 - x0) * ((c + 0.5) / cols);
            const litF = rand() < litProb ? 4 : 1;
            pushPt(wx, wy, z1, litF, litF === 4 ? 1.5 : 1.0);
            if (!o.frontOnly) {
              const litB = rand() < litProb * 0.82 ? 4 : 1;
              pushPt(wx, wy, z0, litB, litB === 4 ? 1.35 : 0.95);
            }
          }
        }
      }
      if (o.winZ && o.winY) {
        const cols = Math.max(2, Math.round(o.winZ * winMul));
        const rows = Math.max(2, Math.round(o.winY * (isMob ? 0.68 : 1)));
        for (let r = 0; r < rows; r++) {
          const wy = y0 + (y1 - y0) * ((r + 0.62) / (rows + 0.25));
          for (let c = 0; c < cols; c++) {
            const wz = z0 + (z1 - z0) * ((c + 0.5) / cols);
            const litL = rand() < litProb * 0.86 ? 4 : 1;
            const litR = rand() < litProb * 0.86 ? 4 : 1;
            pushPt(x0, wy, wz, litL, litL === 4 ? 1.4 : 0.95);
            pushPt(x1, wy, wz, litR, litR === 4 ? 1.4 : 0.95);
          }
        }
      }
    }
    function addTree(cx, cz, height, radius) {
      const trunkTop = height * 0.42;
      addSeg(cx, 0, cz, cx, trunkTop, cz, 1.5, 5, 0.95, false, false);
      const count = isMob ? 10 : 20;
      for (let i = 0; i < count; i++) {
        const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
        const th = Math.PI * (1 + Math.sqrt(5)) * i + rand() * 0.4;
        const r = radius * (0.72 + rand() * 0.36);
        pushPt(
          cx + Math.sin(phi) * Math.cos(th) * r,
          trunkTop + height * 0.32 + Math.cos(phi) * r * 0.78,
          cz + Math.sin(phi) * Math.sin(th) * r,
          5, 1.15
        );
      }
    }

    // 1. 中央主楼躯干 + 通高竖向肋柱幕墙 + 两层挑空镂空冠顶
    addBox(-10.0, 10.0, 0, 32.5, -6.4, 6.4, {
      winX: 12, winY: 17, skipBottom: true, beltY: [10.0, 21.0, 30.8], litProb: 0.27
    });
    for (const rx of [-6.8, -3.4, 0, 3.4, 6.8]) {
      addSeg(rx, 9.0, 6.48, rx, 32.5, 6.48, edgeStep * 1.15, 0, 1.18, true, false);
      addSeg(rx, 9.0, -6.48, rx, 32.5, -6.48, edgeStep * 1.35, 0, 1.05, false, false);
    }
    addBox(-8.2, 8.2, 32.5, 34.6, -5.4, 5.4, { winX: 8, winY: 2, step: edgeStep, edgeKind: 2, edgeSize: 1.25, wireAccent: true, skipBottom: true });
    addBox(-7.4, 7.4, 34.6, 38.6, -4.8, 4.8, { step: edgeStep * 1.05, edgeKind: 2, edgeSize: 1.32, wireAccent: true, skipBottom: true });
    for (let i = -3; i <= 3; i++) {
      const px0 = i * 2.1;
      addSeg(px0, 34.6, 4.8, px0, 38.6, 4.8, 0.95, 2, 1.28, true, true);
      addSeg(px0, 34.6, -4.8, px0, 38.6, -4.8, 1.2, 2, 1.12, false, false);
    }
    addSeg(-7.4, 36.6, 4.8, 7.4, 36.6, 4.8, 1.15, 2, 1.15, false, false);
    addSeg(-7.4, 36.6, -4.8, 7.4, 36.6, -4.8, 1.35, 2, 1.05, false, false);

    // 2. 中央四座高耸角塔（前塔三阶退台 + 双避雷尖针；后塔双阶退台 + 尖针）
    for (const sx of [-1, 1]) {
      const fx0 = sx < 0 ? -13.8 : 7.4;
      const fx1 = sx < 0 ? -7.4 : 13.8;
      const mx = sx * 10.6;
      addBox(fx0, fx1, 0, 44.5, 3.2, 9.4, {
        winX: 4, winY: 21, winZ: 4, edgeSize: 1.36, beltY: [12.0, 24.0, 36.0], skipBottom: true, litProb: 0.30
      });
      for (const rOff of [-1.4, 1.4]) {
        addSeg(mx + rOff, 0, 9.48, mx + rOff, 44.5, 9.48, edgeStep * 1.1, 0, 1.2, false, false);
      }
      const s1x0 = sx < 0 ? -13.0 : 8.2, s1x1 = sx < 0 ? -8.2 : 13.0;
      addBox(s1x0, s1x1, 44.5, 48.5, 4.0, 8.6, { step: edgeStep * 1.0, edgeKind: 2, edgeSize: 1.32, wireAccent: true, skipBottom: true });
      const s2x0 = sx < 0 ? -12.1 : 9.1, s2x1 = sx < 0 ? -9.1 : 12.1;
      addBox(s2x0, s2x1, 48.5, 52.6, 4.9, 7.7, { step: edgeStep * 1.0, edgeKind: 2, edgeSize: 1.34, wireAccent: true, skipBottom: true });
      const s3x0 = sx < 0 ? -11.4 : 9.8, s3x1 = sx < 0 ? -9.8 : 11.4;
      addBox(s3x0, s3x1, 52.6, 54.4, 5.5, 7.1, { step: edgeStep * 1.1, edgeKind: 2, edgeSize: 1.3, wireAccent: true, skipBottom: true });
      addSeg(mx, 54.4, 6.3, mx, 63.0, 6.3, 0.95, 2, 1.42, true, true);
      pushPt(mx, 63.2, 6.3, 2, 2.55);
      const innerNeedleX = sx * 8.6;
      addSeg(innerNeedleX, 48.5, 8.2, innerNeedleX, 56.5, 8.2, 1.25, 2, 1.22, true, true);
      pushPt(innerNeedleX, 56.7, 8.2, 2, 1.9);

      addBox(fx0, fx1, 0, 41.5, -9.4, -3.2, {
        winX: 4, winY: 19, winZ: 4, edgeSize: 1.28, beltY: [12.0, 24.0, 35.0], skipBottom: true, litProb: 0.24
      });
      addBox(s1x0, s1x1, 41.5, 45.4, -8.6, -4.0, { step: edgeStep * 1.05, edgeKind: 2, edgeSize: 1.26, wireAccent: true, skipBottom: true });
      addBox(s2x0, s2x1, 45.4, 49.0, -7.7, -4.9, { step: edgeStep * 1.1, edgeKind: 2, edgeSize: 1.26, wireAccent: true, skipBottom: true });
      addSeg(mx, 49.0, -6.3, mx, 57.5, -6.3, 1.15, 2, 1.35, true, true);
      pushPt(mx, 57.7, -6.3, 2, 2.2);

      const lx0 = sx < 0 ? -13.5 : 9.7, lx1 = sx < 0 ? -9.7 : 13.5;
      addBox(lx0, lx1, 0, 36.2, -3.2, 3.2, { winZ: 4, winY: 15, skipBottom: true, litProb: 0.20 });
    }

    // 3. 正门双层门廊 + 暖光玻璃大堂 + 5×4 井字采光天窗 + 三级大台阶
    addBox(-9.6, 9.6, 6.8, 9.0, 7.2, 15.6, {
      step: edgeStep * 1.02, edgeKind: 2, edgeSize: 1.35, wireAccent: true, beltY: [7.9]
    });
    const colXs = [-8.6, -5.2, -1.9, 1.9, 5.2, 8.6];
    for (const cx of colXs) {
      addSeg(cx, 0.9, 15.0, cx, 6.8, 15.0, 0.85, 2, 1.32, true, true);
      addSeg(cx, 0.9, 14.2, cx, 6.8, 14.2, 1.1, 0, 1.15, false, false);
    }
    for (const sx of [-1, 1]) {
      for (const cz of [9.0, 11.2, 13.4]) {
        addSeg(sx * 9.0, 0.9, cz, sx * 9.0, 6.8, cz, 1.05, 0, 1.2, true, false);
      }
    }
    for (let gx = -6.8; gx <= 6.8; gx += 1.7) {
      for (let gy = 1.4; gy <= 6.2; gy += 1.2) {
        pushPt(gx, gy, 7.6, 4, 1.55);
        if (Math.abs(gx) <= 4.0 && gy <= 4.2) pushPt(gx, gy, 9.4, 4, 1.35);
      }
    }
    for (let gx = -7.2; gx <= 7.2; gx += 2.4) {
      addSeg(gx, 9.08, 8.2, gx, 9.08, 14.6, 1.05, 4, 1.25, true, true);
    }
    for (let gz = 8.2; gz <= 14.6; gz += 1.6) {
      addSeg(-7.6, 9.08, gz, 7.6, 9.08, gz, 1.15, 4, 1.22, false, false);
    }
    for (let s = 0; s < 3; s++) {
      const sy = 0.9 - s * 0.3;
      const sz1 = 15.6 + s * 0.95;
      addSeg(-10.2 - s * 0.6, sy, sz1, 10.2 + s * 0.6, sy, sz1, 1.35, 3, 1.15, s === 2, false);
    }

    // 4. 内侧连接翼楼（底层架空柱廊 + 8 层×9 列窗格 + 女儿墙）
    for (const sx of [-1, 1]) {
      const ax0 = sx < 0 ? -25.4 : 13.8;
      const ax1 = sx < 0 ? -13.8 : 25.4;
      addBox(ax0, ax1, 0, 17.8, -5.0, 5.0, {
        winX: 9, winY: 8, beltY: [4.2, 16.6], skipBottom: true, litProb: 0.23
      });
      addSeg(ax0, 18.4, 4.9, ax1, 18.4, 4.9, 1.4, 0, 1.05, false, false);
      addSeg(ax0, 18.4, -4.9, ax1, 18.4, -4.9, 1.6, 0, 0.95, false, false);
      for (let k = 0; k < 5; k++) {
        const px0 = ax0 + (ax1 - ax0) * (k / 4);
        addSeg(px0, 0, 5.05, px0, 4.2, 5.05, 1.15, 0, 1.18, true, false);
        addSeg(px0, 0, -5.05, px0, 4.2, -5.05, 1.45, 0, 1.0, false, false);
      }
    }

    // 5. 中翼深纵展教学楼 + 前后双阶退台卫塔 + 屋顶设备间
    for (const sx of [-1, 1]) {
      const bx0 = sx < 0 ? -31.0 : 25.4;
      const bx1 = sx < 0 ? -25.4 : 31.0;
      const bmx = sx * 28.2;
      addBox(bx0, bx1, 0, 20.8, -14.0, 7.6, {
        winZ: 10, winY: 10, beltY: [10.4, 19.6], skipBottom: true, litProb: 0.21
      });
      const mx0 = sx < 0 ? -29.4 : 27.0, mx1 = sx < 0 ? -27.0 : 29.4;
      addBox(mx0, mx1, 20.8, 22.8, -5.8, -1.2, { step: 1.8, edgeKind: 0, edgeSize: 1.0, noWire: true, skipBottom: true });

      addBox(bx0, bx1, 0, 26.2, 2.0, 8.2, { winX: 3, winY: 12, winZ: 3, beltY: [13.5], skipBottom: true, litProb: 0.26 });
      const bcx0 = sx < 0 ? -29.9 : 26.5, bcx1 = sx < 0 ? -26.5 : 29.9;
      addBox(bcx0, bcx1, 26.2, 31.4, 3.1, 7.1, { step: edgeStep * 1.05, edgeKind: 2, edgeSize: 1.28, wireAccent: true, skipBottom: true });
      addSeg(bmx, 31.4, 5.1, bmx, 39.2, 5.1, 1.0, 2, 1.35, true, true);
      pushPt(bmx, 39.4, 5.1, 2, 2.25);
      addSeg(sx * 26.9, 26.2, 7.4, sx * 26.9, 34.4, 7.4, 1.35, 2, 1.15, true, true);

      addBox(bx0, bx1, 0, 24.2, -14.2, -8.4, { winX: 3, winY: 10, winZ: 3, skipBottom: true, litProb: 0.19 });
      addBox(bcx0, bcx1, 24.2, 28.6, -13.1, -9.5, { step: edgeStep * 1.1, edgeKind: 2, edgeSize: 1.22, wireAccent: true, skipBottom: true });
      addSeg(bmx, 28.6, -11.3, bmx, 35.0, -11.3, 1.2, 2, 1.26, true, true);
      pushPt(bmx, 35.2, -11.3, 2, 1.9);
    }

    // 6. 外翼连廊 + 前折 U 形环抱端翼教学楼
    for (const sx of [-1, 1]) {
      const cx0 = sx < 0 ? -41.8 : 31.0;
      const cx1 = sx < 0 ? -31.0 : 41.8;
      addBox(cx0, cx1, 0, 11.6, -4.6, 4.6, {
        winX: 7, winY: 5, beltY: [3.8], skipBottom: true, litProb: 0.22
      });
      for (let k = 0; k < 4; k++) {
        const px0 = cx0 + (cx1 - cx0) * (k / 3);
        addSeg(px0, 0, 4.65, px0, 3.8, 4.65, 1.25, 0, 1.08, false, false);
      }
      const dx0 = sx < 0 ? -47.4 : 41.8;
      const dx1 = sx < 0 ? -41.8 : 47.4;
      addBox(dx0, dx1, 0, 14.8, -5.6, 12.2, {
        winX: 3, winY: 6, winZ: 6, beltY: [3.8, 13.8], skipBottom: true, litProb: 0.21
      });
      const dcx0 = sx < 0 ? -46.2 : 43.0, dcx1 = sx < 0 ? -43.0 : 46.2;
      addBox(dcx0, dcx1, 14.8, 18.2, -4.2, -0.2, { step: edgeStep * 1.15, edgeKind: 2, edgeSize: 1.22, wireAccent: true, skipBottom: true });
      addSeg(sx * 44.6, 18.2, -2.2, sx * 44.6, 22.0, -2.2, 1.35, 2, 1.18, true, true);
    }

    // 7. 前广场实景微缩生态（铺装刻度 + 螺旋雕塑 + 国旗台 + 6 盏双翼路灯 + 树冠）
    for (const sx of [-1, 1]) {
      addSeg(sx * 6.5, 0, 18.4, sx * 6.5, 0, 33.8, 1.75, 3, 1.1, true, false);
      addSeg(sx * 2.4, 0, 18.4, sx * 2.4, 0, 33.8, 2.2, 3, 0.95, false, false);
    }
    for (let pz0 = 20.5; pz0 <= 32.5; pz0 += 3.0) {
      addSeg(-6.5, 0, pz0, 6.5, 0, pz0, 2.1, 3, 0.92, false, false);
    }
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      pushPt(Math.cos(ang) * 2.1, 0.4, 22.8 + Math.sin(ang) * 2.1, 3, 1.0);
      pushPt(Math.cos(ang * 1.6) * (1.2 - a * 0.05), 0.7 + a * 0.24, 22.8 + Math.sin(ang * 1.6) * (1.2 - a * 0.05), 2, 1.3);
    }
    pushPt(0, 4.9, 22.8, 2, 2.2);

    addBox(-2.0, 2.0, 0, 0.85, 29.0, 32.6, { step: 1.5, edgeKind: 3, edgeSize: 1.0, skipBottom: true });
    addSeg(0, 0.85, 30.8, 0, 13.6, 30.8, 1.1, 2, 1.15, true, true);
    for (let fx = 0.4; fx <= 2.9; fx += 0.8) {
      for (let fy = 11.4; fy <= 13.2; fy += 0.8) {
        pushPt(fx, fy, 30.8 + Math.sin(fx * 1.8) * 0.35, 2, 1.25);
      }
    }

    const lamps = [
      [-9.8, 28.0], [9.8, 28.0],
      [-20.8, 24.5], [20.8, 24.5],
      [-33.6, 20.8], [33.6, 20.8]
    ];
    for (const [lx, lz] of lamps) {
      addSeg(lx, 0, lz, lx, 6.2, lz, 1.15, 0, 1.05, true, false);
      addSeg(lx - 1.35, 6.8, lz, lx, 5.5, lz, 1.0, 2, 1.05, true, true);
      addSeg(lx + 1.35, 6.8, lz, lx, 5.5, lz, 1.0, 2, 1.05, true, true);
      pushPt(lx - 1.35, 6.9, lz, 2, 1.9);
      pushPt(lx + 1.35, 6.9, lz, 2, 1.9);
    }

    const trees = [
      [-16.2, 14.2, 5.4, 2.2], [-21.6, 13.8, 6.0, 2.4], [16.2, 14.2, 5.4, 2.2], [21.6, 13.8, 6.0, 2.4],
      [-35.0, 12.8, 5.2, 2.1], [-39.0, 16.0, 4.8, 1.9], [35.0, 12.8, 5.2, 2.1], [39.0, 16.0, 4.8, 1.9],
      [-50.5, 4.0, 5.6, 2.3], [50.5, 4.0, 5.6, 2.3]
    ];
    for (const [tcx, tcz, th, tr] of trees) addTree(tcx, tcz, th, tr);

    // 8. Serenty 双同心刻度星仪地环
    const rings = isMob
      ? [{ r: 50, segs: 56, a0: 0.2, a1: Math.PI * 1.9 }]
      : [{ r: 44, segs: 76, a0: 0.10, a1: Math.PI * 1.76 }, { r: 58, segs: 92, a0: 0.52, a1: Math.PI * 2.22 }];
    for (const rg of rings) {
      const arcPts = [];
      for (let i = 0; i <= rg.segs; i++) {
        const t = i / rg.segs;
        const a = rg.a0 + (rg.a1 - rg.a0) * t;
        const rx = Math.cos(a) * rg.r;
        const rz = Math.sin(a) * rg.r * 0.66;
        arcPts.push([rx, 0, rz]);
        if (i % 2 === 0) pushPt(rx, 0, rz, 3, 1.0);
      }
      groundArcs.push(arcPts);
    }
    for (const [dx, dz] of [[58, 0], [-58, 0], [0, 38.3], [0, -38.3]]) {
      addSeg(dx * 0.94, 0, dz * 0.94, dx * 1.04, 0, dz * 1.04, 1.5, 2, 1.15, true, true);
    }

    N = pts.length / 5;
    tx = new Float32Array(N); ty = new Float32Array(N); tz = new Float32Array(N);
    px = new Float32Array(N); py = new Float32Array(N); pz = new Float32Array(N);
    vx = new Float32Array(N); vy = new Float32Array(N); vz = new Float32Array(N);
    kind = new Uint8Array(N);
    seed = new Float32Array(N);
    sz = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      tx[i] = pts[i * 5];
      ty[i] = pts[i * 5 + 1];
      tz[i] = pts[i * 5 + 2];
      kind[i] = pts[i * 5 + 3];
      sz[i] = pts[i * 5 + 4];
      seed[i] = seeded(i * 1.7 + 3);
      px[i] = tx[i]; py[i] = ty[i]; pz[i] = tz[i];
    }
    lastMobile = isMob;
    lastMode = 'hrbust';
  }

  function buildAstrolabeGeometry(isMob) {
    const pts = [];
    wireEdges = [];
    groundArcs = [];
    let rngIdx = 91;
    const rand = () => seeded(rngIdx++);
    const cy0 = 24.5;

    function pushPt(x, y, z, k, s) {
      pts.push(x, y, z, k, s);
    }
    function rotX(x, y, z, a) {
      const ca = Math.cos(a), sa = Math.sin(a);
      return [x, y * ca - z * sa, y * sa + z * ca];
    }
    function rotZ(x, y, z, a) {
      const ca = Math.cos(a), sa = Math.sin(a);
      return [x * ca - y * sa, x * sa + y * ca, z];
    }
    function addRing(r, segs, k, s, tiltX, tiltZ, opts) {
      const o = opts || {};
      const arc = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        let p = [Math.cos(a) * r, 0, Math.sin(a) * r];
        if (tiltX) p = rotX(p[0], p[1], p[2], tiltX);
        if (tiltZ) p = rotZ(p[0], p[1], p[2], tiltZ);
        const wx = p[0], wy = cy0 + p[1], wz = p[2];
        if (o.withWire && i > 0) {
          wireEdges.push([arc[i - 1][0], arc[i - 1][1], arc[i - 1][2], wx, wy, wz, o.wireAccent ? 1 : 0]);
        }
        arc.push([wx, wy, wz]);
        if (i < segs) {
          pushPt(wx, wy, wz, k, s);
          if (o.doubleBand) {
            let p2 = [Math.cos(a) * (r + o.doubleBand), 0, Math.sin(a) * (r + o.doubleBand)];
            if (tiltX) p2 = rotX(p2[0], p2[1], p2[2], tiltX);
            if (tiltZ) p2 = rotZ(p2[0], p2[1], p2[2], tiltZ);
            pushPt(p2[0], cy0 + p2[1], p2[2], k, s * 0.92);
          }
          if (o.ticks && i % o.ticks === 0) {
            let pIn = [Math.cos(a) * (r - o.tickLen), 0, Math.sin(a) * (r - o.tickLen)];
            let pOut = [Math.cos(a) * (r + o.tickLen * 0.8), 0, Math.sin(a) * (r + o.tickLen * 0.8)];
            if (tiltX) { pIn = rotX(pIn[0], pIn[1], pIn[2], tiltX); pOut = rotX(pOut[0], pOut[1], pOut[2], tiltX); }
            if (tiltZ) { pIn = rotZ(pIn[0], pIn[1], pIn[2], tiltZ); pOut = rotZ(pOut[0], pOut[1], pOut[2], tiltZ); }
            wireEdges.push([pIn[0], cy0 + pIn[1], pIn[2], pOut[0], cy0 + pOut[1], pOut[2], o.tickAccent ? 1 : 0]);
            pushPt(pOut[0], cy0 + pOut[1], pOut[2], 2, s * 1.15);
          }
        }
      }
      return arc;
    }

    // 1. 中心恒星核心（Fibonacci 球面高密点云）
    const coreCount = isMob ? 360 : 720;
    const coreR = 7.4;
    for (let i = 0; i < coreCount; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / coreCount));
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = coreR * (0.94 + rand() * 0.12);
      const x = Math.sin(phi) * Math.cos(th) * r;
      const y = Math.cos(phi) * r;
      const z = Math.sin(phi) * Math.sin(th) * r;
      const isBand = Math.abs(y) < 1.3;
      pushPt(x, cy0 + y, z, isBand ? 4 : 2, isBand ? 1.48 : 1.15);
    }

    // 2. 内层光环
    addRing(14.5, isMob ? 72 : 120, 4, 1.12, 0.22, -0.18, { withWire: true, wireAccent: true });
    addRing(19.5, isMob ? 84 : 150, 0, 1.05, -0.35, 0.42, { withWire: true, wireAccent: false });

    // 3. 主赤道双层精密环 + 24 等分刻度
    addRing(33.5, isMob ? 120 : 216, 0, 1.24, 0, 0, {
      withWire: true, wireAccent: false, doubleBand: 1.5, ticks: isMob ? 10 : 9, tickLen: 2.2, tickAccent: true
    });

    // 4. 23.5° 倾角黄道主环（赤铜/暖金高亮） + 12 宫节点
    addRing(29.0, isMob ? 108 : 192, 2, 1.30, 0.41, 0.12, {
      withWire: true, wireAccent: true, doubleBand: 1.1, ticks: isMob ? 9 : 16, tickLen: 2.0, tickAccent: true
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      let p = [Math.cos(a) * 29.55, 0, Math.sin(a) * 29.55];
      p = rotX(p[0], p[1], p[2], 0.41);
      p = rotZ(p[0], p[1], p[2], 0.12);
      pushPt(p[0], cy0 + p[1], p[2], 4, 2.05);
    }

    // 5. 正交双子午经线外环
    addRing(38.0, isMob ? 120 : 200, 0, 1.14, Math.PI * 0.5, 0, {
      withWire: true, wireAccent: false, ticks: isMob ? 15 : 10, tickLen: 1.6, tickAccent: false
    });
    addRing(38.0, isMob ? 120 : 200, 1, 1.06, Math.PI * 0.5, Math.PI * 0.5, {
      withWire: true, wireAccent: false
    });

    // 6. 极轴星针与南北极星点
    const axisLen = 46.5;
    wireEdges.push([0, cy0 - 28.0, 0, 0, cy0 + axisLen, 0, 1]);
    const axisSteps = isMob ? 32 : 58;
    for (let i = 0; i <= axisSteps; i++) {
      const t = i / axisSteps;
      const ay = (cy0 - 24.0) + (axisLen + 24.0) * t;
      pushPt(0, ay, 0, (t > 0.85 || t < 0.12) ? 2 : 3, (t > 0.92 || t < 0.08) ? 1.5 : 1.02);
    }
    pushPt(0, cy0 + axisLen + 0.6, 0, 2, 2.65);

    // 7. 倾斜伴星轨道与 3 颗多层柔光伴星
    const satOrbits = [
      { r: 42.5, tx: 0.34, tz: -0.46, satA: 0.72, satR: 2.3 },
      { r: 24.2, tx: -0.62, tz: 0.28, satA: 2.65, satR: 1.75 },
      { r: 35.8, tx: -0.22, tz: -0.82, satA: 4.90, satR: 1.95 }
    ];
    for (const so of satOrbits) {
      addRing(so.r, isMob ? 72 : 128, 3, 0.95, so.tx, so.tz, { withWire: false });
      let sp0 = [Math.cos(so.satA) * so.r, 0, Math.sin(so.satA) * so.r];
      sp0 = rotX(sp0[0], sp0[1], sp0[2], so.tx);
      sp0 = rotZ(sp0[0], sp0[1], sp0[2], so.tz);
      const sx = sp0[0], sy = cy0 + sp0[1], sz0 = sp0[2];
      const scnt = isMob ? 36 : 72;
      for (let j = 0; j < scnt; j++) {
        const phi = Math.acos(1 - 2 * ((j + 0.5) / scnt));
        const th = Math.PI * (1 + Math.sqrt(5)) * j;
        pushPt(
          sx + Math.sin(phi) * Math.cos(th) * so.satR,
          sy + Math.cos(phi) * so.satR,
          sz0 + Math.sin(phi) * Math.sin(th) * so.satR,
          4, 1.38
        );
      }
      pushPt(sx, sy, sz0, 2, 2.4);
    }

    // 8. 稀疏星云粒子外罩（空间纵深）
    const dustCount = isMob ? 420 : 900;
    for (let i = 0; i < dustCount; i++) {
      const a = rand() * Math.PI * 2;
      const b = (rand() - 0.5) * Math.PI;
      const r = 16 + rand() * 34;
      pushPt(
        Math.cos(a) * Math.cos(b) * r,
        cy0 + Math.sin(b) * r * 0.72,
        Math.sin(a) * Math.cos(b) * r,
        rand() < 0.2 ? 4 : 1,
        0.72 + rand() * 0.55
      );
    }

    // 9. 地面星仪双弧底座与四向刻度
    const gRings = isMob
      ? [{ r: 44, segs: 56, a0: 0.15, a1: Math.PI * 1.85 }]
      : [{ r: 36, segs: 72, a0: 0.08, a1: Math.PI * 1.78 }, { r: 50, segs: 92, a0: 0.48, a1: Math.PI * 2.18 }];
    for (const rg of gRings) {
      const arcPts = [];
      for (let i = 0; i <= rg.segs; i++) {
        const t = i / rg.segs;
        const a = rg.a0 + (rg.a1 - rg.a0) * t;
        const rx = Math.cos(a) * rg.r;
        const rz = Math.sin(a) * rg.r * 0.68;
        arcPts.push([rx, 0, rz]);
        if (i % 2 === 0) pushPt(rx, 0, rz, 3, 1.0);
      }
      groundArcs.push(arcPts);
    }
    for (const [dx, dz] of [[50, 0], [-50, 0], [0, 34], [0, -34]]) {
      wireEdges.push([dx * 0.92, 0, dz * 0.92, dx * 1.06, 0, dz * 1.06, 1]);
      pushPt(dx, 0, dz, 2, 1.45);
    }

    // 10. 桌面端精密星仪补密环（确保总粒子量丰沛立体）
    const extraRings = isMob ? 1 : 3;
    for (let er = 0; er < extraRings; er++) {
      addRing(22.5 + er * 6.5, isMob ? 90 : 180, er % 2 === 0 ? 1 : 3, 0.96, 0.18 * (er + 1), -0.25 * (er - 1), { withWire: false });
    }

    N = pts.length / 5;
    tx = new Float32Array(N); ty = new Float32Array(N); tz = new Float32Array(N);
    px = new Float32Array(N); py = new Float32Array(N); pz = new Float32Array(N);
    vx = new Float32Array(N); vy = new Float32Array(N); vz = new Float32Array(N);
    kind = new Uint8Array(N);
    seed = new Float32Array(N);
    sz = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      tx[i] = pts[i * 5];
      ty[i] = pts[i * 5 + 1];
      tz[i] = pts[i * 5 + 2];
      kind[i] = pts[i * 5 + 3];
      sz[i] = pts[i * 5 + 4];
      seed[i] = seeded(i * 1.7 + 11);
      px[i] = tx[i]; py[i] = ty[i]; pz[i] = tz[i];
    }
    lastMobile = isMob;
    lastMode = 'astrolabe';
  }

  function buildGeometry(isMob) {
    if (modelMode === 'astrolabe') buildAstrolabeGeometry(isMob);
    else buildHrbustGeometry(isMob);
  }

  function scatter(isIntro) {
    if (prefersReduced() || !N) {
      for (let i = 0; i < N; i++) {
        px[i] = tx[i]; py[i] = ty[i]; pz[i] = tz[i];
        vx[i] = vy[i] = vz[i] = 0;
      }
      return;
    }
    for (let i = 0; i < N; i++) {
      const ang = seed[i] * Math.PI * 2 + (ty[i] * 0.08);
      const rad = isIntro ? (20 + seed[i] * 50) : (28 + seed[i] * 60);
      px[i] = Math.cos(ang) * rad;
      pz[i] = Math.sin(ang) * rad * 0.85;
      py[i] = isIntro ? (-8 + (seed[i] * 28)) : (ty[i] + (seed[i] - 0.5) * 46);
      vx[i] = Math.cos(ang + 1.57) * (isIntro ? 0.55 : 1.85);
      vz[i] = Math.sin(ang + 1.57) * (isIntro ? 0.55 : 1.85);
      vy[i] = (seed[i] - 0.35) * (isIntro ? 0.75 : 2.0);
    }
    scanY = -6;
  }

  function setCamera(p) {
    preset = p === 'front' || p === 'aerial' ? p : 'hero';
    lastInteract = performance.now();
    if (modelMode === 'astrolabe') {
      if (preset === 'front') { tYaw = 0.0; tPitch = 0.02; tZoom = 0.98; }
      else if (preset === 'aerial') { tYaw = -0.56; tPitch = 0.76; tZoom = 0.96; }
      else { tYaw = -0.45; tPitch = 0.18; tZoom = 0.98; }
      return;
    }
    if (preset === 'front') { tYaw = 0.0; tPitch = 0.02; tZoom = 1.06; }
    else if (preset === 'aerial') { tYaw = -0.52; tPitch = 0.58; tZoom = 0.98; }
    else { tYaw = -0.38; tPitch = -0.09; tZoom = 1.05; }
  }

  function projectPoint(x, y, z, cy, sy, cp, sp, focal, scale, cx, cyScr) {
    const yy = y - centerY;
    const rx = x * cy - z * sy;
    const rz0 = x * sy + z * cy;
    const ry = yy * cp - rz0 * sp;
    const rz = Math.max(24, 158 - rz0 * cp - yy * sp);
    const sc = focal / rz;
    return [cx + rx * sc * scale, cyScr - ry * sc * scale, rz, sc];
  }

  function resize() {
    if (!cv || !cv.parentElement || !ctx) return;
    const rect = cv.parentElement.getBoundingClientRect();
    const nw = Math.max(120, Math.round(rect.width));
    const nh = Math.max(120, Math.round(rect.height));
    const ndpr = Math.min(2, global.devicePixelRatio || 1);
    if (nw === w && nh === h && ndpr === dpr && cv.width === Math.round(nw * ndpr) && cv.height === Math.round(nh * ndpr)) return;
    w = nw;
    h = nh;
    dpr = ndpr;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function flushRects(arr, fillStyle) {
    if (!arr.length) return;
    ctx.fillStyle = fillStyle;
    for (let j = 0; j < arr.length; j += 3) {
      const x = arr[j], y = arr[j + 1], r = arr[j + 2];
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function renderFrame(now) {
    if (!cv || !ctx) return;
    const t0 = performance.now();
    const reduced = prefersReduced();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const dt = Math.min(32, now - (lastDrawTime || now));
    lastDrawTime = now;

    if (!dragging && !reduced && now - lastInteract > 4000) {
      if (preset === 'front') tYaw = Math.sin(now * 0.00028) * 0.09;
      else tYaw += 0.0013;
    }
    if (!dragging) {
      tYaw += vYaw;
      tPitch = Math.max(-0.22, Math.min(0.88, tPitch + vPitch));
      vYaw *= 0.90;
      vPitch *= 0.90;
    }
    yaw += (tYaw - yaw) * 0.11;
    pitch += (tPitch - pitch) * 0.11;
    zoom += (tZoom - zoom) * 0.12;

    scanTimer += dt;
    if (scanTimer > 8800) { scanTimer = 0; scanY = -4; }
    if (scanY < 68) scanY += dt * 0.042;

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].r += dt * 0.055;
      ripples[i].alpha -= dt * 0.00105;
      if (ripples[i].alpha <= 0) ripples.splice(i, 1);
    }

    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const focal = 158;
    const isFs = fullscreen;
    const isAstro = modelMode === 'astrolabe';
    const fitScale = isAstro
      ? Math.min(w / (isMobileMode ? 128 : (isFs ? 116 : 122)), h / (isFs ? 98 : 108)) * zoom
      : Math.min(w / (isMobileMode ? 132 : (isFs ? 110 : 114)), h / (isFs ? 76 : 84)) * zoom;
    const cx = w * 0.5;
    const cyScr = h * (isAstro ? 0.50 : (preset === 'aerial' ? 0.53 : 0.56));

    ctx.clearRect(0, 0, w, h);

    // 1. 地面星仪双弧线
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(217, 119, 87, 0.24)' : 'rgba(138, 128, 112, 0.24)';
    for (const arc of groundArcs) {
      ctx.beginPath();
      for (let i = 0; i < arc.length; i++) {
        const p = projectPoint(arc[i][0], arc[i][1], arc[i][2], cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }

    // 2. 极细建筑主骨架线框
    if (wireframe) {
      ctx.lineWidth = isFs ? 0.9 : 0.78;
      ctx.strokeStyle = isDark ? 'rgba(236, 234, 228, 0.14)' : 'rgba(36, 34, 31, 0.12)';
      ctx.beginPath();
      for (let i = 0; i < wireEdges.length; i++) {
        const e = wireEdges[i];
        if (e[6]) continue;
        const a = projectPoint(e[0], e[1], e[2], cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        const b = projectPoint(e[3], e[4], e[5], cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();

      ctx.strokeStyle = isDark ? 'rgba(242, 201, 125, 0.28)' : 'rgba(201, 100, 66, 0.26)';
      ctx.beginPath();
      for (let i = 0; i < wireEdges.length; i++) {
        const e = wireEdges[i];
        if (!e[6]) continue;
        const a = projectPoint(e[0], e[1], e[2], cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        const b = projectPoint(e[3], e[4], e[5], cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
    }

    // 3. 分桶缓冲复用（零每帧 GC）
    bEdge[0].length = bEdge[1].length = bEdge[2].length = 0;
    bWin[0].length = bWin[1].length = bWin[2].length = 0;
    bGnd[0].length = bGnd[1].length = bGnd[2].length = 0;
    bTree[0].length = bTree[1].length = bTree[2].length = 0;
    bLit.length = 0; bSpire.length = 0; bScan.length = 0;

    const k = 0.088, damp = 0.80;
    const hoverR2 = 64 * 64;
    const hasRipples = ripples.length > 0;
    const sizeScale = isMobileMode ? 0.62 : (isFs ? 0.78 : 0.62);

    for (let i = 0; i < N; i++) {
      if (!reduced) {
        vx[i] = (vx[i] + (tx[i] - px[i]) * k) * damp;
        vy[i] = (vy[i] + (ty[i] - py[i]) * k) * damp;
        vz[i] = (vz[i] + (tz[i] - pz[i]) * k) * damp;
        px[i] += vx[i]; py[i] += vy[i]; pz[i] += vz[i];
      } else {
        px[i] = tx[i]; py[i] = ty[i]; pz[i] = tz[i];
      }

      let lift = 0;
      if (hasRipples) {
        for (let r = 0; r < ripples.length; r++) {
          const rp = ripples[r];
          const diff = Math.abs(Math.hypot(px[i] - rp.x, pz[i] - rp.z) - rp.r);
          if (diff < 6.5) lift += (1 - diff / 6.5) * 2.4 * rp.alpha;
        }
      }

      const yy = (py[i] + lift) - centerY;
      const rx = px[i] * cy - pz[i] * sy;
      const rz0 = px[i] * sy + pz[i] * cy;
      const ry = yy * cp - rz0 * sp;
      const rz = Math.max(24, 158 - rz0 * cp - yy * sp);
      const sc = focal / rz;
      let sx = cx + rx * sc * fitScale;
      let sy2 = cyScr - ry * sc * fitScale;

      if (sx < -6 || sx > w + 6 || sy2 < -6 || sy2 > h + 6) continue;

      if (hovering && !reduced && !dragging) {
        const dx = sx - hoverX;
        const dy = sy2 - hoverY;
        const d2 = dx * dx + dy * dy;
        if (d2 < hoverR2 && d2 > 1) {
          const dist = Math.sqrt(d2);
          const f = (1 - dist / 64) * 14;
          sx += (dx / dist) * f;
          sy2 += (dy / dist) * f;
        }
      }

      const rad = Math.max(0.55, Math.min(1.65, sz[i] * sc * sizeScale));
      if (!reduced && Math.abs(py[i] - scanY) < 3.2) {
        bScan.push(sx, sy2, rad * 1.15);
        continue;
      }
      const kd = kind[i];
      if (kd === 2) { bSpire.push(sx, sy2, rad, i); continue; }
      if (kd === 4) { bLit.push(sx, sy2, rad, i); continue; }
      const bucket = rz < 145 ? 2 : (rz < 172 ? 1 : 0);
      if (kd === 0) bEdge[bucket].push(sx, sy2, rad);
      else if (kd === 1) bWin[bucket].push(sx, sy2, rad);
      else if (kd === 5) bTree[bucket].push(sx, sy2, rad);
      else bGnd[bucket].push(sx, sy2, rad);
    }

    const gndCols = isDark ? ['rgba(217,119,87,0.22)', 'rgba(217,119,87,0.34)', 'rgba(217,119,87,0.48)'] : ['rgba(120,112,98,0.22)', 'rgba(120,112,98,0.34)', 'rgba(120,112,98,0.46)'];
    const treeCols = isDark ? ['rgba(100,158,128,0.28)', 'rgba(100,158,128,0.44)', 'rgba(100,158,128,0.58)'] : ['rgba(94,116,96,0.32)', 'rgba(94,116,96,0.46)', 'rgba(94,116,96,0.60)'];
    const winCols = isDark ? ['rgba(155,145,130,0.22)', 'rgba(155,145,130,0.34)', 'rgba(155,145,130,0.48)'] : ['rgba(110,104,95,0.22)', 'rgba(110,104,95,0.36)', 'rgba(110,104,95,0.50)'];
    const edgeCols = isDark ? ['rgba(237,232,221,0.42)', 'rgba(237,232,221,0.68)', 'rgba(244,240,232,0.92)'] : ['rgba(36,34,31,0.36)', 'rgba(36,34,31,0.62)', 'rgba(31,30,28,0.88)'];

    for (let b = 0; b < 3; b++) flushRects(bGnd[b], gndCols[b]);
    for (let b = 0; b < 3; b++) flushRects(bTree[b], treeCols[b]);
    for (let b = 0; b < 3; b++) flushRects(bWin[b], winCols[b]);
    for (let b = 0; b < 3; b++) flushRects(bEdge[b], edgeCols[b]);

    // 4. 晚自习暖光窗格与大堂内透（柔和圆点）
    const tSec = now * 0.002;
    if (bLit.length) {
      if (isDark) {
        ctx.fillStyle = 'rgba(234, 192, 123, 0.16)';
        ctx.beginPath();
        for (let j = 0; j < bLit.length; j += 4) {
          const x = bLit[j], y = bLit[j + 1], r = bLit[j + 2] * 2.2;
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
        for (let j = 0; j < bLit.length; j += 4) {
          const pulse = 0.68 + 0.32 * Math.sin(tSec * 0.8 + seed[bLit[j + 3]] * 12);
          ctx.fillStyle = `rgba(240, 204, 138, ${(0.88 * pulse).toFixed(2)})`;
          const x = bLit[j], y = bLit[j + 1], r = bLit[j + 2] * 0.96;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(196, 102, 68, 0.62)';
        ctx.beginPath();
        for (let j = 0; j < bLit.length; j += 4) {
          const x = bLit[j], y = bLit[j + 1], r = bLit[j + 2] * 0.92;
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }

    // 5. 塔尖、冠顶、门廊、路灯、雕塑与国旗（双层柔圆微光）
    if (bSpire.length) {
      ctx.fillStyle = isDark ? 'rgba(242, 201, 125, 0.20)' : 'rgba(201, 100, 66, 0.16)';
      ctx.beginPath();
      for (let j = 0; j < bSpire.length; j += 4) {
        const x = bSpire[j], y = bSpire[j + 1], r = bSpire[j + 2] * 2.4;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = isDark ? 'rgba(246, 210, 140, 0.96)' : 'rgba(201, 100, 66, 0.94)';
      ctx.beginPath();
      for (let j = 0; j < bSpire.length; j += 4) {
        const x = bSpire[j], y = bSpire[j + 1], r = bSpire[j + 2] * 1.05;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // 6. 扫描光带
    if (bScan.length) {
      flushRects(bScan, isDark ? 'rgba(244, 206, 134, 0.92)' : 'rgba(201, 100, 66, 0.88)');
    }

    // 7. 点击全息波纹
    for (let r = 0; r < ripples.length; r++) {
      const rp = ripples[r];
      ctx.strokeStyle = isDark ? `rgba(217, 119, 87, ${rp.alpha * 0.68})` : `rgba(201, 100, 66, ${rp.alpha * 0.56})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k2 = 0; k2 <= 36; k2++) {
        const a = (k2 / 36) * Math.PI * 2;
        const pt = projectPoint(rp.x + Math.cos(a) * rp.r, 0.3, rp.z + Math.sin(a) * rp.r, cy, sy, cp, sp, focal, fitScale, cx, cyScr);
        if (k2 === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
    }

    lastFrameMs = performance.now() - t0;
  }

  function loop(now) {
    if (!running || paused) return;
    renderFrame(now);
    raf = requestAnimationFrame(loop);
  }

  function unbindEvents() {
    if (boundEl && handlers) {
      boundEl.removeEventListener('pointerdown', handlers.down);
      boundEl.removeEventListener('pointermove', handlers.move);
      boundEl.removeEventListener('pointerup', handlers.up);
      boundEl.removeEventListener('pointerleave', handlers.leave);
      boundEl.removeEventListener('dblclick', handlers.dbl);
      boundEl.removeEventListener('wheel', handlers.wheel);
    }
    boundEl = null;
    handlers = null;
  }

  function bindEvents(el) {
    unbindEvents();
    const down = (e) => {
      dragging = true;
      lastX = downX = e.clientX;
      lastY = downY = e.clientY;
      lastInteract = performance.now();
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const move = (e) => {
      const rect = el.getBoundingClientRect();
      hoverX = e.clientX - rect.left;
      hoverY = e.clientY - rect.top;
      hovering = true;
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      tYaw -= dx * 0.0085;
      tPitch = Math.max(-0.22, Math.min(0.88, tPitch + dy * 0.0065));
      vYaw = -dx * 0.003;
      vPitch = dy * 0.002;
      lastInteract = performance.now();
    };
    const up = (e) => {
      dragging = false;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved < 5) {
        ripples.push({ x: 0, y: 0, z: 6, r: 2, alpha: 1.0 });
        lastInteract = performance.now();
      }
    };
    const leave = () => { hovering = false; dragging = false; };
    const dbl = () => { if (typeof onToggleFullscreen === 'function') onToggleFullscreen(); };
    const wheel = (e) => {
      e.preventDefault();
      tZoom = Math.max(0.70, Math.min(1.62, tZoom - e.deltaY * 0.00085));
      lastInteract = performance.now();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('dblclick', dbl);
    el.addEventListener('wheel', wheel, { passive: false });
    boundEl = el;
    handlers = { down, move, up, leave, dbl, wheel };
  }

  function mount(el, opts) {
    if (!el) return;
    stop();
    const o = opts || {};
    cv = el;
    ctx = cv.getContext('2d');
    isMobileMode = (o.isMobile !== undefined) ? !!o.isMobile : ((global.innerWidth || 1024) < 768);
    if (o.mode === 'astrolabe' || o.mode === 'hrbust') modelMode = o.mode;
    if (o.wireframe !== undefined) wireframe = !!o.wireframe;
    if (o.fullscreen !== undefined) fullscreen = !!o.fullscreen;
    if (o.preset) setCamera(o.preset);
    if (typeof o.onToggleFullscreen === 'function') onToggleFullscreen = o.onToggleFullscreen;

    if (!N || lastMobile !== isMobileMode || lastMode !== modelMode) buildGeometry(isMobileMode);
    w = 0; h = 0;
    paused = false;
    resize();
    bindEvents(cv);

    if (typeof ResizeObserver === 'function' && cv.parentElement) {
      ro = new ResizeObserver(() => {
        const nextMob = (global.innerWidth || 1024) < 768;
        if (nextMob !== isMobileMode) {
          isMobileMode = nextMob;
          buildGeometry(isMobileMode);
        }
        resize();
        renderFrame(performance.now());
      });
      ro.observe(cv.parentElement);
    }

    if (o.introScatter) scatter(true);
    running = true;
    lastDrawTime = performance.now();
    renderFrame(lastDrawTime);
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    paused = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (ro) { ro.disconnect(); ro = null; }
    unbindEvents();
    cv = null;
    ctx = null;
  }

  function pause() {
    if (!running || paused) return;
    paused = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function resume() {
    if (!running || !paused) return;
    paused = false;
    lastDrawTime = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function setMode(mode, withScatter) {
    const next = mode === 'astrolabe' ? 'astrolabe' : 'hrbust';
    if (next === modelMode && lastMode === next && N > 0) return;
    modelMode = next;
    buildGeometry(isMobileMode);
    setCamera(preset);
    if (withScatter) scatter(false);
    if (cv && ctx) renderFrame(performance.now());
  }

  function getStats() {
    let nonEmpty = 0;
    if (cv && ctx && cv.width > 10 && cv.height > 10) {
      try {
        const sx = Math.round(cv.width * 0.2);
        const sy = Math.round(cv.height * 0.12);
        const sw = Math.max(1, Math.round(cv.width * 0.6));
        const sh = Math.max(1, Math.round(cv.height * 0.76));
        const img = ctx.getImageData(sx, sy, sw, sh).data;
        for (let i = 3; i < img.length; i += 64) { if (img[i] > 20) nonEmpty++; }
      } catch (_) {}
    }
    return {
      particles: N,
      wireEdges: wireEdges.length,
      nonEmptySamples: nonEmpty,
      lastFrameMs: Number(lastFrameMs.toFixed(2)),
      yaw,
      pitch,
      preset,
      wireframe,
      fullscreen,
      isMobile: isMobileMode,
      mode: modelMode,
      paused,
      running
    };
  }

  function getProjectedPoint(x, y, z) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const focal = 158;
    const isFs = fullscreen;
    const isAstro = modelMode === 'astrolabe';
    const fitScale = isAstro
      ? Math.min(w / (isMobileMode ? 128 : (isFs ? 116 : 122)), h / (isFs ? 98 : 108)) * zoom
      : Math.min(w / (isMobileMode ? 132 : (isFs ? 110 : 114)), h / (isFs ? 76 : 84)) * zoom;
    const cx = w * 0.5;
    const cyScr = h * (isAstro ? 0.50 : (preset === 'aerial' ? 0.53 : 0.56));
    const p = projectPoint(x, y, z, cy, sy, cp, sp, focal, fitScale, cx, cyScr);
    return { x: Number(p[0].toFixed(2)), y: Number(p[1].toFixed(2)), rz: Number(p[2].toFixed(2)) };
  }

  UQ.hrbustModel = {
    mount,
    stop,
    pause,
    resume,
    setMode,
    resize,
    setCamera,
    setWireframe(v) { wireframe = !!v; if (cv && ctx) renderFrame(performance.now()); },
    setFullscreen(v) { fullscreen = !!v; resize(); if (cv && ctx) renderFrame(performance.now()); },
    reassemble() { scatter(false); lastInteract = performance.now(); },
    renderOnce() { if (cv && ctx) renderFrame(performance.now()); },
    getProjectedPoint,
    getStats
  };
})(window);
