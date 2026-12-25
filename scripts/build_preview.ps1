$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'
$particlesJs = [System.IO.File]::ReadAllText((Join-Path $projRoot 'src\core\particles.js'), $utf8NoBom)
$icon512B64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes((Join-Path $projRoot 'assets\icons\icon-512.png')))
$apple180B64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes((Join-Path $projRoot 'assets\icons\apple-touch-icon-180.png')))

$html = @"
<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#F5F4EF" id="meta-theme" />
<meta name="format-detection" content="telephone=no" />
<title>Serenty · 粒子动画与新图标预览版</title>
<style>
  :root {
    --bg: #F5F4EF;
    --paper: #FAF9F5;
    --card: #FFFFFF;
    --line: #E3DFD6;
    --card-border: #EAE6DD;
    --ink: #2B2926;
    --ink2: #5D5850;
    --ink3: #888277;
    --accent: #C96442;
    --accent-soft: #FBF1EC;
    --green: #2E7D5B;
    --green-soft: #EAF5EF;
    --green-line: #B6DEC9;
    --red: #B84239;
    --red-soft: #FDEEEC;
    --red-line: #F0C2BD;
    --gold: #C88A2B;
    --gold-soft: #FBF5E8;
    --font-serif: "Iowan Old Style", "New York", "Songti SC", "STSong", "Noto Serif SC", Georgia, serif;
    --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    --sab: env(safe-area-inset-bottom, 0px);
    --sat: env(safe-area-inset-top, 0px);
  }
  html[data-theme="dark"] {
    --bg: #1F1E1D;
    --paper: #272523;
    --card: #2B2927;
    --line: #44413C;
    --card-border: #3C3934;
    --ink: #EFECE4;
    --ink2: #C2BDB2;
    --ink3: #928D82;
    --accent: #D97757;
    --accent-soft: #382720;
    --green: #52B788;
    --green-soft: #1E332A;
    --green-line: #315E49;
    --red: #E57A71;
    --red-soft: #3A2220;
    --red-line: #663834;
    --gold: #E8B85D;
    --gold-soft: #332B1A;
  }
  *, *::before, *::after { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body {
    margin: 0; padding: 0; width: 100%;
    background: var(--bg); color: var(--ink);
    font-family: var(--font-sans); font-size: 15px; line-height: 1.6;
    overflow-x: clip;
  }
  .topbar {
    position: sticky; top: 0; z-index: 40;
    padding: calc(10px + var(--sat)) 16px 10px;
    background: color-mix(in srgb, var(--bg) 86%, transparent);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--card-border);
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .brand img { width: 32px; height: 32px; border-radius: 8px; flex-shrink: 0; display: block; }
  .brand-txt { display: flex; flex-direction: column; line-height: 1.2; min-width: 0; }
  .brand-txt strong { font-family: var(--font-serif); font-size: 17px; letter-spacing: 0.02em; white-space: nowrap; }
  .brand-txt span { font-size: 11.5px; color: var(--ink3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .top-acts { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .pill-btn {
    height: 34px; padding: 0 13px; border-radius: 999px;
    border: 1px solid var(--line); background: var(--card); color: var(--ink);
    font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; flex-shrink: 0;
  }
  .pill-btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .pill-btn:active { transform: scale(0.97); }
  .wrap {
    max-width: 820px; margin: 0 auto;
    padding: 18px 14px calc(68px + var(--sab));
    display: flex; flex-direction: column; gap: 16px;
  }
  .panel {
    background: var(--card); border: 1px solid var(--card-border);
    border-radius: 18px; padding: 18px;
    box-shadow: 0 6px 24px rgba(31, 30, 28, 0.04);
  }
  .panel-hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
  .panel-title { font-family: var(--font-serif); font-size: 18px; font-weight: 700; margin: 0; }
  .tag {
    font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 999px;
    background: var(--accent-soft); color: var(--accent); white-space: nowrap; flex-shrink: 0;
  }
  .icon-grid {
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
  }
  .icon-scene {
    border-radius: 14px; padding: 18px 10px 14px;
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    border: 1px solid var(--card-border);
  }
  .icon-scene.light { background: #F0EFEA; color: #3D3A35; }
  .icon-scene.dark { background: #1A1918; color: #ECEAE4; }
  .icon-scene.ios { background: linear-gradient(155deg, #DDE6F2 0%, #EFE8DF 100%); color: #2B2926; }
  .icon-scene img { width: 72px; height: 72px; display: block; box-shadow: 0 8px 20px rgba(0,0,0,0.14); }
  .icon-scene.ios img { border-radius: 18px; }
  .icon-scene.light img, .icon-scene.dark img { border-radius: 16px; }
  .icon-scene small { font-size: 12px; font-weight: 600; white-space: nowrap; }
  .btn-grid { display: flex; flex-wrap: wrap; gap: 10px; }
  .big-btn {
    flex: 1 1 220px; min-height: 46px; padding: 10px 16px; border-radius: 12px;
    border: 1px solid var(--line); background: var(--paper); color: var(--ink);
    font-size: 14px; font-weight: 650; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 8px;
    text-align: center;
  }
  .big-btn.accent { background: var(--accent); border-color: var(--accent); color: #fff; }
  .big-btn.gold { background: var(--gold-soft); border-color: #E2C68A; color: var(--gold); }
  .big-btn:active { transform: scale(0.985); }

  /* Demo quiz card */
  .combo-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .combo-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 5px 12px; border-radius: 999px;
    background: var(--paper); border: 1px solid var(--line);
    font-size: 13px; font-weight: 700; color: var(--ink2); white-space: nowrap;
  }
  .combo-pill.hot { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
  .q-card {
    background: var(--paper); border: 1px solid var(--card-border);
    border-radius: 16px; padding: 18px;
    transition: opacity 0.22s ease, transform 0.26s ease;
  }
  .q-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
  .q-badges { display: flex; flex-wrap: wrap; gap: 6px; }
  .badge {
    font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 6px;
    background: var(--card); border: 1px solid var(--card-border); color: var(--ink2); white-space: nowrap;
  }
  .q-stem {
    font-family: var(--font-serif); font-size: 17.5px; font-weight: 600; line-height: 1.55;
    margin: 6px 0 14px; color: var(--ink);
  }
  .opt-list { display: flex; flex-direction: column; gap: 9px; }
  .opt-btn {
    width: 100%; display: flex; align-items: flex-start; gap: 10px;
    text-align: left; padding: 11px 13px; border-radius: 12px;
    border: 1px solid var(--line); background: var(--card); color: var(--ink);
    font-size: 14.5px; cursor: pointer;
  }
  .opt-btn .opt-k {
    width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0;
    display: inline-flex; align-items: center; justify-content: center;
    background: var(--paper); border: 1px solid var(--line);
    font-size: 12.5px; font-weight: 700; color: var(--ink2); margin-top: 1px;
  }
  .opt-btn.correct { background: var(--green-soft); border-color: var(--green); }
  .opt-btn.correct .opt-k { background: var(--green); border-color: var(--green); color: #fff; }
  .opt-btn.wrong { background: var(--red-soft); border-color: var(--red); }
  .opt-btn.wrong .opt-k { background: var(--red); border-color: var(--red); color: #fff; }
  .exp-box {
    margin-top: 12px; padding: 12px 14px; border-radius: 12px;
    font-size: 13.5px; line-height: 1.65;
    background: var(--green-soft); border: 1px solid var(--green-line); color: var(--ink);
  }
  .exp-box.bad { background: var(--red-soft); border-color: var(--red-line); }
  .card-ft { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; align-items: center; }

  /* Extra mini interactive demos */
  .mini-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; align-items: center; }
  .cloze-demo {
    display: inline-flex; align-items: center; justify-content: center;
    min-width: 112px; padding: 5px 12px; border-radius: 8px;
    border: 1px dashed var(--accent); background: var(--accent-soft); color: var(--accent);
    font-size: 13.5px; font-weight: 650; cursor: pointer; white-space: nowrap;
  }
  .cloze-demo.open { border-style: solid; border-color: var(--green); background: var(--green-soft); color: var(--green); }
  .note-list { margin: 0; padding-left: 18px; color: var(--ink2); font-size: 13.5px; line-height: 1.75; }
  .note-list strong { color: var(--ink); }

  @media (max-width: 480px) {
    .icon-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .icon-scene { padding: 14px 6px 10px; }
    .icon-scene img { width: 56px; height: 56px; }
    .icon-scene small { font-size: 11px; }
    .panel { padding: 14px; }
    .q-card { padding: 14px; }
    .q-stem { font-size: 16.5px; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="brand">
    <img src="data:image/png;base64,$icon512B64" alt="Serenty" />
    <div class="brand-txt">
      <strong>Serenty</strong>
      <span>阶段 1 · 新图标与粒子动画验收预览</span>
    </div>
  </div>
  <div class="top-acts">
    <button class="pill-btn" id="btn-theme">暗色模式</button>
    <button class="pill-btn primary" id="btn-replay-top">重播开屏</button>
  </div>
</header>

<main class="wrap">
  <section class="panel">
    <div class="panel-hd">
      <h2 class="panel-title">1. Serenty 谷歌四色星核新图标</h2>
      <span class="tag">无英文 · 4× 超采样</span>
    </div>
    <div class="icon-grid">
      <div class="icon-scene light">
        <img src="data:image/png;base64,$icon512B64" alt="浅色桌面" />
        <small>浅色桌面</small>
      </div>
      <div class="icon-scene dark">
        <img src="data:image/png;base64,$icon512B64" alt="深色桌面" />
        <small>深色桌面</small>
      </div>
      <div class="icon-scene ios">
        <img src="data:image/png;base64,$apple180B64" alt="iPhone 主屏" />
        <small>iPhone 主屏</small>
      </div>
    </div>
  </section>

  <section class="panel">
    <div class="panel-hd">
      <h2 class="panel-title">2. 开屏动画 & 通关彩蛋（直接点击试看）</h2>
      <span class="tag">Star Atlas 暖纸风</span>
    </div>
    <div class="btn-grid">
      <button class="big-btn accent" id="btn-splash">▶ 重播 2.6s「做题王」粒子开屏（轻触跳过）</button>
      <button class="big-btn gold" id="btn-egg">🏆 预览「你才是真正的做题王」彩蛋</button>
    </div>
  </section>

  <section class="panel">
    <div class="panel-hd">
      <h2 class="panel-title">3. 刷题交互粒子体验区</h2>
      <span class="tag">答对消散不挡解析</span>
    </div>
    <div class="combo-bar">
      <span class="combo-pill" id="combo-pill">连对数：<span id="combo-num">0</span></span>
      <span style="font-size:12.5px;color:var(--ink3);">连对 ≥ 3 激活顶部暖金燃力火星</span>
    </div>
    <article class="q-card" id="demo-card"></article>
    <div class="mini-row">
      <button class="pill-btn" id="btn-star">☆ 星标微星</button>
      <button class="pill-btn" id="btn-wrong-clear">✓ 错题斩杀收束</button>
      <span style="font-size:13px;color:var(--ink2);">抽背挖空：</span>
      <button class="cloze-demo" id="btn-cloze">点击拂尘见字</button>
    </div>
  </section>

  <section class="panel">
    <div class="panel-hd">
      <h2 class="panel-title">4. 防冲突设计自检说明</h2>
      <span class="tag">正式合入规则</span>
    </div>
    <ul class="note-list">
      <li><strong>答对化粒子消散</strong>只在单题专注模式<strong>切往下一题瞬间</strong>触发：选对当下先绽放翠绿星尘并保留完整解析，绝不遮挡你看解析。</li>
      <li><strong>列表模式 & 模考模式</strong>自动禁用整卡消散，防止整页塌陷跳动或提前剧透对错。</li>
      <li><strong>2.6 秒开屏动画</strong>任意手指轻触或按键盘任意键即可在 0.25s 内柔和散开直达刷题页；正式版设置里提供独立开关。</li>
      <li><strong>全屏粒子层</strong>严守 <code>pointer-events: none</code>，绝不拦截手机滚动、点击与左右滑切题；切后台自动暂停帧率省电。</li>
    </ul>
  </section>
</main>

<script>
window.__errs = [];
window.addEventListener('error', function(e) { window.__errs.push(e.message || String(e)); });
</script>
<script>
$particlesJs
</script>
<script>
(function() {
  const QS = [
    {
      course: '高电压绝缘技术',
      num: '单2 · 单选',
      stem: '下列关于极性电介质与非极性电介质基本极化特征的说法，最准确的是（　）。',
      opts: [
        { k: 'A', t: '电子位移极化只存在于非极性电介质中' },
        { k: 'B', t: '电子位移极化存在于一切电介质中，几乎无损耗' },
        { k: 'C', t: '偶极子转向极化建立最快，属于瞬时极化' },
        { k: 'D', t: '界面极化在工频高频段贡献最大' }
      ],
      ans: 'B',
      exp: '核外电子云一切物质都有，故电子位移极化（10⁻¹⁶~10⁻¹⁵ s）存在于一切电介质中且无损耗。'
    },
    {
      course: '电力工程',
      num: '单5 · 单选',
      stem: '高压输电线路采用分裂导线的主要电气效果是（　）。',
      opts: [
        { k: 'A', t: '减小等值电抗 x，增大对地电容 C（电纳 b）' },
        { k: 'B', t: '增大等值电抗 x，减小对地电容 C' },
        { k: 'C', t: '同时减小等值电抗 x 和对地电纳 b' },
        { k: 'D', t: '只增大电阻，不影响电晕起始电压' }
      ],
      ans: 'A',
      exp: '分裂导线增大等效半径 req → 表面场强下降防电晕，电抗 x 减小而对地电容/电纳增大。'
    },
    {
      course: '电工材料基础',
      num: '单7 · 单选',
      stem: '依据国际绝缘材料耐热分级，H 级绝缘的最高允许工作温度为（　）。',
      opts: [
        { k: 'A', t: '130℃' },
        { k: 'B', t: '155℃' },
        { k: 'C', t: '180℃' },
        { k: 'D', t: '200℃ 以上' }
      ],
      ans: 'C',
      exp: '顺口溜 Y-A-E-B-F-H-C 依次对应 90 / 105 / 120 / 130 / 155 / 180 / ≥200℃。'
    }
  ];

  let idx = 0;
  let picked = '';
  let streak = 0;
  let clozeOpen = false;
  let dissolving = false;

  const cardEl = document.getElementById('demo-card');
  const comboPill = document.getElementById('combo-pill');
  const comboNum = document.getElementById('combo-num');
  const btnTheme = document.getElementById('btn-theme');

  function syncThemeBtn() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    btnTheme.textContent = dark ? '浅色暖纸' : '暗色模式';
    document.getElementById('meta-theme').setAttribute('content', dark ? '#1F1E1D' : '#F5F4EF');
  }

  function renderCard() {
    const q = QS[idx];
    const done = !!picked;
    const isOk = picked === q.ans;
    cardEl.innerHTML =
      '<div class="q-head"><div class="q-badges">' +
      '<span class="badge">' + q.course + '</span>' +
      '<span class="badge">' + q.num + '</span>' +
      '<span class="badge">样题 ' + (idx + 1) + '/' + QS.length + '</span>' +
      '</div></div>' +
      '<div class="q-stem">' + q.stem + '</div>' +
      '<div class="opt-list">' +
      q.opts.map(o => {
        let cls = 'opt-btn';
        if (done) {
          if (o.k === q.ans) cls += ' correct';
          else if (o.k === picked) cls += ' wrong';
        }
        return '<button type="button" class="' + cls + '" data-k="' + o.k + '">' +
          '<span class="opt-k">' + o.k + '</span><span>' + o.t + '</span></button>';
      }).join('') +
      '</div>' +
      (done ? ('<div class="exp-box ' + (isOk ? '' : 'bad') + '"><strong>' +
        (isOk ? '回答正确！' : '回答有误，正解 ' + q.ans + '。') + '</strong> ' + q.exp + '</div>') : '') +
      '<div class="card-ft">' +
        '<button type="button" class="pill-btn primary" id="btn-next-dissolve">' +
          (done ? '下一题（化为粒子消散 ✨）' : '直接体验卡片化粒子消散') +
        '</button>' +
        (done ? '<button type="button" class="pill-btn" id="btn-redo-demo">重答此题</button>' : '') +
      '</div>';

    cardEl.querySelectorAll('.opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (picked || dissolving) return;
        picked = btn.getAttribute('data-k');
        const ok = picked === q.ans;
        window.UQ.particles.burstOption(btn, { isOk: ok });
        if (ok) streak += 1;
        else streak = 0;
        comboNum.textContent = String(streak);
        comboPill.classList.toggle('hot', streak >= 3);
        window.UQ.particles.setComboEmbers(comboPill, streak);
        renderCard();
      });
    });

    const nextBtn = document.getElementById('btn-next-dissolve');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (dissolving) return;
        dissolving = true;
        window.UQ.particles.dissolveCard(cardEl, {
          onPeak: () => {
            idx = (idx + 1) % QS.length;
            picked = '';
            renderCard();
          },
          onDone: () => { dissolving = false; }
        });
      });
    }
    const redoBtn = document.getElementById('btn-redo-demo');
    if (redoBtn) redoBtn.addEventListener('click', () => { picked = ''; renderCard(); });
  }

  btnTheme.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark');
    syncThemeBtn();
  });

  function launchSplash() {
    window.UQ.particles.playSplash({ force: true, durationMs: 2650 });
  }
  function launchEgg() {
    window.UQ.particles.playEasterEgg({
      courseTitle: '电力工程',
      totalChoice: 65,
      accPct: 92
    });
  }
  document.getElementById('btn-splash').addEventListener('click', launchSplash);
  document.getElementById('btn-replay-top').addEventListener('click', launchSplash);
  document.getElementById('btn-egg').addEventListener('click', launchEgg);

  document.getElementById('btn-star').addEventListener('click', function() {
    this.textContent = this.textContent.indexOf('已') >= 0 ? '☆ 星标微星' : '★ 已标星';
    window.UQ.particles.burstStar(this);
  });
  document.getElementById('btn-wrong-clear').addEventListener('click', function() {
    window.UQ.particles.burstWrongClear(this);
  });
  document.getElementById('btn-cloze').addEventListener('click', function() {
    clozeOpen = !clozeOpen;
    this.classList.toggle('open', clozeOpen);
    this.textContent = clozeOpen ? '极不均匀场' : '点击拂尘见字';
    if (clozeOpen) window.UQ.particles.burstCloze(this);
  });

  window.__PREVIEW_API__ = {
    launchSplash,
    launchEgg,
    dissolveNow: () => document.getElementById('btn-next-dissolve').click(),
    answerCorrect: () => {
      const q = QS[idx];
      const b = cardEl.querySelector('.opt-btn[data-k="' + q.ans + '"]');
      if (b) b.click();
    },
    setTheme: (t) => {
      document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
      syncThemeBtn();
    },
    getIdx: () => idx,
    getStreak: () => streak
  };

  renderCard();
  syncThemeBtn();
  // Auto-play opening splash once on arrival
  launchSplash();
})();
</script>
</body>
</html>
"@

$distDir = Join-Path $projRoot 'dist'
New-Item -ItemType Directory -Force $distDir | Out-Null
$outDist = Join-Path $distDir 'Serenty_粒子动画预览版.html'
$outDrive = 'G:\我的云端硬盘\Serenty_粒子动画预览版.html'
[System.IO.File]::WriteAllText($outDist, $html, $utf8NoBom)
[System.IO.File]::WriteAllText($outDrive, $html, $utf8NoBom)

$fi = Get-Item -LiteralPath $outDrive
Write-Output ("PREVIEW OK! Size: {0:N0} bytes ({1:N1} KB)" -f $fi.Length, ($fi.Length / 1KB))
Write-Output ("Drive: $outDrive")
