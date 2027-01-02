param(
  [switch]$SyncDrive,
  [ValidateSet('hrbust', 'generic')]
  [string]$Edition = 'hrbust'
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$projRoot = Split-Path -Parent $PSScriptRoot
$css = [System.IO.File]::ReadAllText((Join-Path $projRoot 'src\styles\app.css'), $utf8NoBom)

$css += [IO.File]::ReadAllText((Join-Path $projRoot 'src/styles/reader.css'),$utf8NoBom)
$css += [IO.File]::ReadAllText((Join-Path $projRoot 'src/styles/controls.css'),$utf8NoBom)
$courseIds = @('hvi-2026', 'ps-2026', 'em-2026')
$courseJsons = $courseIds | ForEach-Object {
  $raw = [System.IO.File]::ReadAllText((Join-Path $projRoot "courses\$_\course.json"), $utf8NoBom)
  $raw -replace '</', '<\/'
}
$coursesArrayJs = '[' + ($courseJsons -join ",`n") + ']'

$jsFiles = @(
  'src\core\sanitizer.js',
  'src\core\validator.js',
  'src\core\merge.js',
  'src\core\bridge-adapters.js',
  'src\core\storage.js',
  'src\core\updater.js',
  'src\core\campus.js',
  'src\core\engine.js',
  'src\core\today.js',
  'src\core\grades.js',
  'src\core\course-builder.js',
  'src\core\ai-client.js',
  'src\core\particles.js',
  'src\core\hrbust-model.js',
  'src\core\typing-trail.js',
  'src\ui\controls.js',
  'src\core\library.js',
  'src\core\passages.js',
  'src\ui\reader.js',
  'src\ui\ink.js',
  'src\ui\library-view.js',
  'src\ui\course-menu.js',
  'src\ui\app.js'
)
$jsBundle = ($jsFiles | ForEach-Object {
  "// === $_ ===`n" + [System.IO.File]::ReadAllText((Join-Path $projRoot $_), $utf8NoBom)
}) -join "`n`n"

$archiveJs = [IO.File]::ReadAllText((Join-Path $projRoot 'assets/reader/fflate.js'), $utf8NoBom)
$pdfModule = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $projRoot 'assets/reader/pdf.min.mjs')))
$pdfWorker = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $projRoot 'assets/reader/pdf.worker.min.mjs')))
$readerLicenses = (Get-Content (Join-Path $projRoot 'assets/reader/fflate-LICENSE.txt') -Encoding UTF8 -Raw) + (Get-Content (Join-Path $projRoot 'assets/reader/pdfjs-LICENSE.txt') -Encoding UTF8 -Raw)
$faviconSvg = [System.IO.File]::ReadAllText((Join-Path $projRoot 'assets\icons\favicon-adaptive.svg'), $utf8NoBom).Trim()
$faviconUri = 'data:image/svg+xml;charset=utf-8,' + [Uri]::EscapeDataString($faviconSvg)

function Build-AppHtml([string]$editionMode = 'hrbust') {
  $isGeneric = ($editionMode -eq 'generic')
  $embedJs = if ($isGeneric) { '[]' } else { $coursesArrayJs }
  $defaultCampusMode = if ($isGeneric) { 'generic' } else { 'hrbust' }

  return @"
<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" content="#F5F4EF" id="meta-theme" />
<meta name="format-detection" content="telephone=no, email=no, address=no" />
<link id="app-favicon" rel="icon" type="image/svg+xml" href="$faviconUri" />
<title>Serenty · 个人学术工作台</title>
<script>
(function(){try{var t=localStorage.getItem('serenty_theme_boot');if(t==='dark'||(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches)){document.documentElement.setAttribute('data-theme','dark');var m=document.getElementById('meta-theme');if(m)m.setAttribute('content','#1F1E1D');}}catch(e){}})();
</script>
<style>
$css
</style>
</head>
<body data-space="today">
<!-- Unified Equal-Weight Left Rail (Desktop >=960px collapsible, Mobile & Study auto-drawer) -->
<div class="nav-drawer-mask" id="nav-drawer-mask" aria-hidden="true"></div>
<aside class="app-rail" id="app-rail" aria-label="主导航"></aside>

<div class="app-stage" id="app-stage">
  <!-- Minimalist Workspace Topbar (shown on today | schedule | grades | campus) -->
  <header class="ws-topbar" id="ws-topbar"></header>

  <!-- Space 1: Today Overview (default landing) -->
  <section id="today-view" class="ws-view today-view" aria-label="今日总览"></section>

  <!-- Space 2: Schedule & Live Study Room Space -->
  <section id="schedule-view" class="ws-view schedule-view" aria-label="日程与自习空间"></section>

  <!-- Space 4: Grades Archive -->
  <section id="grades-view" class="ws-view grades-view" aria-label="成绩档案"></section>

  <!-- Space 5: Campus Academic Tools -->
  <section id="campus-view" class="campus-view" aria-label="校园教务工具"></section>

  <!-- Space 3: Study Space (preserved dual-pane DOM for zero regression) -->
  <header class="topbar" id="topbar"></header>
  <button class="zen-exit-btn" data-act="toggle-zen" title="退出纯净模式 (Esc / Z)">退出纯净</button>

  <div class="layout" id="layout">
    <main class="main-col" id="main-col"></main>
    <aside class="pc-workbench" id="pc-workbench" aria-label="学习工作台"></aside>
  </div>

  <nav class="mobile-tabbar" id="mobile-tabbar" aria-label="题库分区"></nav>
</div>

<!-- Mobile Workbench Drawer (Left, <1024px) -->
<div class="modal-mask drawer-left" id="workbench-drawer" role="dialog" aria-modal="true" aria-label="学习面板">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">学习面板</div>
      <button class="modal-close" data-close="workbench-drawer" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="workbench-drawer-body"></div>
  </div>
</div>

<!-- In-App Graded Confirm Modal (replaces native confirm() blocked in iOS PWA) -->
<div class="modal-mask" id="confirm-modal" role="dialog" aria-modal="true" aria-label="确认操作" style="z-index:170;">
  <div class="modal-box" style="max-width:400px;">
    <div class="modal-hd">
      <div class="modal-title" id="confirm-modal-title">确认操作</div>
      <button class="modal-close" data-close="confirm-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="confirm-modal-body"></div>
  </div>
</div>

<!-- Cross-Platform Wrongbook Print Preview Modal (works on Windows/Android/iOS PWA) -->
<div class="modal-mask" id="print-preview-modal" role="dialog" aria-modal="true" aria-label="错题打印预览" style="z-index:165;">
  <div class="modal-box" style="max-width:860px;max-height:92dvh;">
    <div class="modal-hd">
      <div class="modal-title">错题精简打印预览</div>
      <button class="modal-close" data-close="print-preview-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="print-preview-body" style="background:#FFFFFF;color:#1F1E1C;"></div>
    <div class="modal-ft" style="justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button class="chip on-teal" id="btn-toggle-print-exp" data-act="toggle-print-exp" style="height:32px;font-size:12px;">✓ 附带解析</button>
        <div class="tier-seg" id="seg-print-cols" style="display:none;">
          <button class="on" data-act="set-a4-cols" data-val="2">双栏</button>
          <button data-act="set-a4-cols" data-val="3">三栏</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-soft" id="btn-export-wrong-md" style="height:36px;font-size:12.5px;" data-act="export-wrong-md">导出 Markdown</button>
        <button class="btn-soft" style="height:36px;font-size:12.5px;" data-act="export-print-html">导出/分享打印单</button>
        <button class="btn-primary" style="height:36px;" data-act="exec-native-print">系统打印</button>
      </div>
    </div>
  </div>
</div>

<!-- Paper-Burn Theme Transition Overlay Canvas -->
<canvas id="serenty-burn-canvas" class="burn-fx-canvas" aria-hidden="true"></canvas>

<!-- Filter & Mode Modal (Layer 2) -->
<div class="modal-mask sheet-bottom" id="filter-modal" role="dialog" aria-modal="true" aria-label="筛选与模式">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">筛选与模式</div>
      <button class="modal-close" data-close="filter-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="filter-body"></div>
    <div class="modal-ft">
      <button class="btn-soft" data-act="reset-filters">重置筛选</button>
      <button class="btn-primary" data-close="filter-modal" style="height:36px;">完成</button>
    </div>
  </div>
</div>

<!-- Bookshelf Drawer (Left) -->
<div class="modal-mask drawer-left" id="bookshelf-modal" role="dialog" aria-modal="true" aria-label="课程书架">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">Serenty 课程书架</div>
      <button class="modal-close" data-close="bookshelf-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="bookshelf-body"></div>
  </div>
</div>

<!-- Cheat Sheet Drawer (Right) -->
<div class="modal-mask drawer-right" id="cheat-modal" role="dialog" aria-modal="true" aria-label="速查口诀与勘误">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">考前速查 · 口诀与勘误</div>
      <button class="modal-close" data-close="cheat-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="cheat-body"></div>
  </div>
</div>

<!-- Answer Sheet Modal -->
<div class="modal-mask sheet-bottom" id="sheet-modal" role="dialog" aria-modal="true" aria-label="答题卡">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">答题卡</div>
      <button class="modal-close" data-close="sheet-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="sheet-body"></div>
  </div>
</div>

<!-- Global Search Modal -->
<div class="modal-mask" id="search-modal" role="dialog" aria-modal="true" aria-label="全局搜索">
  <div class="modal-box">
    <div class="modal-hd" style="gap:10px;">
      <div class="modal-title" style="flex:1;min-width:0;">全局搜索</div>
      <div class="tier-seg" id="seg-search-scope" style="flex-shrink:0;">
        <button class="on" data-act="set-search-scope" data-val="current">当前课</button>
        <button data-act="set-search-scope" data-val="all">跨全科</button>
      </div>
      <button class="modal-close" data-close="search-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body">
      <form id="global-search-form" class="search-input-wrap" novalidate style="margin-bottom:12px;">
        <input id="global-search-input" type="search" enterkeyhint="search" placeholder="输入关键词搜索当前课程题库与口诀…" autocomplete="off" />
        <button type="submit" class="search-go-btn" id="global-search-go" aria-label="直达首条结果">直达 ↵</button>
      </form>
      <div id="search-files"></div><div id="search-results"></div>
    </div>
  </div>
</div>

<!-- Settings & Backup Modal -->
<div class="modal-mask" id="settings-modal" role="dialog" aria-modal="true" aria-label="设置与数据中心">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">设置 · 备份 · 打印</div>
      <button class="modal-close" data-close="settings-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="settings-body"></div>
  </div>
</div>

<!-- Exam Schedule Modal -->
<div class="modal-mask" id="exam-modal" role="dialog" aria-modal="true" aria-label="考试日程与倒计时">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">考试日程与倒计时</div>
      <button class="modal-close" data-close="exam-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="exam-body"></div>
  </div>
</div>

<!-- Campus Login Modal (Manual CAPTCHA Entry) -->
<div class="modal-mask" id="campus-login-modal" role="dialog" aria-modal="true" aria-label="登录教务在线">
  <div class="modal-box" style="max-width:410px;">
    <div class="modal-hd">
      <div class="modal-title">登录哈理工教务在线</div>
      <button class="modal-close" data-close="campus-login-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="campus-login-body"></div>
  </div>
</div>

<!-- Campus Evaluation Irreversible Confirmation Modal -->
<div class="modal-mask" id="campus-eva-confirm-modal" role="dialog" aria-modal="true" aria-label="确认提交教学评价">
  <div class="modal-box" style="max-width:440px;">
    <div class="modal-hd">
      <div class="modal-title">确认提交教学评价</div>
      <button class="modal-close" data-close="campus-eva-confirm-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="campus-eva-confirm-body"></div>
  </div>
</div>

<!-- Campus Delayed Progress Modal (>=800ms tasks) -->
<div class="modal-mask" id="campus-progress-modal" role="dialog" aria-modal="true" aria-label="正在同步教务数据">
  <div class="modal-box" style="max-width:390px;">
    <div class="modal-hd">
      <div class="modal-title">正在同步教务数据</div>
      <button class="modal-close" data-act="campus-bg-minimize" aria-label="转入后台">－</button>
    </div>
    <div class="modal-body" id="campus-progress-body"></div>
  </div>
</div>

<button class="campus-bg-pill" id="campus-bg-pill" data-act="campus-bg-restore" style="display:none;" aria-label="查看教务同步进度"></button>

<!-- Safe Delete Course Modal -->
<div class="modal-mask" id="delete-course-modal" role="dialog" aria-modal="true" aria-label="确认删除课程">
  <div class="modal-box" style="max-width:440px;">
    <div class="modal-hd">
      <div class="modal-title">确认删除课程</div>
      <button class="modal-close" data-close="delete-course-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="delete-course-body"></div>
  </div>
</div>

<!-- About Serenty Modal -->
<div class="modal-mask" id="about-serenty-modal" role="dialog" aria-modal="true" aria-label="关于 Serenty">
  <div class="modal-box" style="max-width:430px;">
    <div class="modal-hd">
      <div class="modal-title">关于 Serenty</div>
      <button class="modal-close" data-close="about-serenty-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="about-serenty-body"></div>
  </div>
</div>

<!-- In-App Update Center Modal -->
<div class="modal-mask" id="update-modal" role="dialog" aria-modal="true" aria-label="软件更新中心" style="z-index:168;">
  <div class="modal-box" style="max-width:460px;">
    <div class="modal-hd">
      <div class="modal-title">Serenty 软件更新中心</div>
      <button class="modal-close" data-close="update-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="update-modal-body"></div>
  </div>
</div>

<!-- Keyboard Shortcuts Modal -->
<div class="modal-mask" id="shortcut-modal" role="dialog" aria-modal="true" aria-label="快捷键速查表">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">PC 键盘快捷键（无冲突方案）</div>
      <button class="modal-close" data-close="shortcut-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body">
      <div class="sc-grid">
        <div class="sc-row"><span>选择题作答</span><span><kbd class="kbd">1</kbd>-<kbd class="kbd">8</kbd> / <kbd class="kbd">A</kbd>-<kbd class="kbd">F</kbd></span></div>
        <div class="sc-row"><span>判断题正 / 误</span><span><kbd class="kbd">1</kbd><kbd class="kbd">Y</kbd> / <kbd class="kbd">2</kbd><kbd class="kbd">N</kbd></span></div>
        <div class="sc-row"><span>多选提交 / 翻面揭晓</span><span><kbd class="kbd">Enter</kbd> / <kbd class="kbd">Space</kbd></span></div>
        <div class="sc-row"><span>切换 简答/教学</span><kbd class="kbd">E</kbd></div>
        <div class="sc-row"><span>上一题 / 下一题</span><span><kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd></span></div>
        <div class="sc-row"><span>星标 / 标错 / 掌握</span><span><kbd class="kbd">S</kbd> <kbd class="kbd">W</kbd> <kbd class="kbd">M</kbd></span></div>
        <div class="sc-row"><span>添加/编辑便签</span><span><kbd class="kbd">B</kbd> / <kbd class="kbd">N</kbd></span></div>
        <div class="sc-row"><span>全局搜索</span><kbd class="kbd">/</kbd></div>
        <div class="sc-row"><span>速查口诀抽屉</span><kbd class="kbd">C</kbd></div>
        <div class="sc-row"><span>纯净沉浸模式</span><kbd class="kbd">Z</kbd></div>
        <div class="sc-row"><span>切换全屏显示</span><kbd class="kbd">F11</kbd></div>
        <div class="sc-row"><span>关闭任意弹窗</span><kbd class="kbd">Esc</kbd></div>
        <div class="sc-row"><span>打开本快捷键表</span><kbd class="kbd">?</kbd></div>
      </div>
    </div>
  </div>
</div>

<!-- Lightbox -->
<div class="lb-mask" id="lightbox-modal" role="dialog" aria-modal="true" aria-label="图示放大查看">
  <div class="lb-bar">
    <div id="lb-title" style="font-size:14px;font-weight:700;">图示放大查看</div>
    <div class="lb-tools">
      <button class="lb-btn" id="lb-out" aria-label="缩小">－</button>
      <span id="lb-pct" style="font-size:12.5px;min-width:44px;text-align:center;">100%</span>
      <button class="lb-btn" id="lb-in" aria-label="放大">＋</button>
      <button class="lb-btn" id="lb-close" aria-label="关闭">✕</button>
    </div>
  </div>
  <div class="lb-stage"><div class="lb-inner" id="lb-inner"></div></div>
</div>

<!-- Focus 3D Main Building & Astrolabe Screensaver Overlay (On-demand, 0% idle cost) -->
<div class="focus-overlay" id="focus-overlay" role="dialog" aria-modal="true" aria-label="专注 · 3D 新主楼与星仪">
  <canvas id="focus-dust-canvas"></canvas>
  <div class="focus-topbar">
    <div class="focus-tb-left">
      <span class="focus-tb-title" id="focus-stage-title">专注 · 哈尔滨理工大学 新主楼</span>
      <span class="focus-timer-inline" id="focus-timer">25:00</span>
    </div>
    <div class="focus-tb-right">
      <div class="tier-seg" id="seg-focus-visual" role="group" aria-label="专注背景切换">
        <button class="on" data-act="focus-set-visual" data-val="model" id="focus-vis-model-btn">3D 新主楼</button>
        <button data-act="focus-set-visual" data-val="orbit">轨道星仪</button>
      </div>
      <button class="btn-primary" style="height:32px;padding:0 14px;font-size:12.5px;" id="focus-toggle-btn">开始专注</button>
      <button class="btn-soft" style="height:32px;padding:0 12px;font-size:12.5px;" id="focus-reset-btn">重置</button>
      <button class="btn-soft" style="height:32px;padding:0 12px;font-size:12.5px;" id="focus-close-btn">返回</button>
    </div>
  </div>
  <div class="focus-visual-area">
    <div class="hrbust-stage" id="hrbust-stage">
      <div class="hrbust-canvas-box">
        <canvas id="hrbust-canvas" aria-label="3D点云模型"></canvas>
      </div>
      <div class="stage-footer">
        <div class="stage-hud-left">
          <span class="hud-name" id="focus-hud-name">哈尔滨理工大学 · 新主楼</span>
          <span class="hud-hint">拖拽 360° 旋转 · 滚轮缩放 · 双击全屏 · 点击波纹</span>
        </div>
        <div class="stage-hud-right" role="toolbar" aria-label="3D模型视角控制">
          <button class="cam-btn active" data-act="portal-cam" data-val="hero">斜仰视</button>
          <button class="cam-btn" data-act="portal-cam" data-val="front">正立面</button>
          <button class="cam-btn" data-act="portal-cam" data-val="aerial">鸟瞰</button>
          <span class="cam-sep"></span>
          <button class="cam-btn active" data-act="portal-wire">线框</button>
          <button class="cam-btn" data-act="portal-reassemble">星尘重组</button>
        </div>
      </div>
    </div>
    <div class="focus-stage" id="focus-orbit-wrap" hidden>
      <div class="orbit-scene" id="orbit-scene">
        <svg class="orbit-ring-svg" viewBox="0 0 290 290" aria-hidden="true">
          <ellipse cx="145" cy="145" rx="122" ry="50" fill="none" stroke="var(--line)" stroke-width="1" opacity="0.5" transform="rotate(-18 145 145)"/>
          <ellipse cx="145" cy="145" rx="108" ry="70" fill="none" stroke="var(--accent-line)" stroke-width="1" opacity="0.45" transform="rotate(24 145 145)"/>
        </svg>
        <div id="focus-astrolabe-slot"></div>
      </div>
      <div class="focus-orbit-sub" id="focus-orbit-sub">专注星仪 · 电工公式轨道屏保</div>
    </div>
  </div>
</div>

<!-- Single Question Patch Edit Modal (Patch Overlay, never mutates builtin packs) -->
<div class="modal-mask" id="edit-question-modal" role="dialog" aria-modal="true" aria-label="编辑题目勘误" style="z-index:166;">
  <div class="modal-box" style="max-width:600px;">
    <div class="modal-hd">
      <div class="modal-title">单题微调 / 勘误补丁</div>
      <button class="modal-close" data-close="edit-question-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="edit-question-body"></div>
  </div>
</div>

<!-- Grades Manual Entry / Paste Table Modal -->
<div class="modal-mask" id="grade-entry-modal" role="dialog" aria-modal="true" aria-label="录入或粘贴成绩" style="z-index:164;">
  <div class="modal-box" style="max-width:560px;">
    <div class="modal-hd">
      <div class="modal-title" id="grade-entry-title">录入成绩</div>
      <button class="modal-close" data-close="grade-entry-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body" id="grade-entry-body"></div>
  </div>
</div>

<!-- Hidden File Inputs -->
<input type="file" id="file-import-course" accept=".json,application/json" style="display:none;" />
<input type="file" id="file-import-prog" accept=".json,application/json" style="display:none;" />
<input type="file" id="file-import-ics" accept=".ics,text/calendar" style="display:none;" />
<input type="file" id="file-import-doc" accept=".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none;" />

<div class="drag-overlay" id="drag-overlay">松开导入 *.course.json 专业课程包</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div id="print-root"></div>

<script type="application/json" id="embedded-courses-json">$embedJs</script>
<script>
window.__errs = [];
window.addEventListener('error', function(e) { window.__errs.push(e.message || String(e)); });
window.__APP_MODE__ = 'multi';
window.__APP_VERSION__ = '3.2.1';
window.__UPDATE_REPO__ = 'll5262769-cmd/serenty-quiz';
window.__DEFAULT_CAMPUS_MODE__ = '$defaultCampusMode';
(function(){var _c;Object.defineProperty(window,'__EMBEDDED_COURSES__',{configurable:true,enumerable:true,get:function(){if(_c===undefined){var el=document.getElementById('embedded-courses-json');_c=el?JSON.parse(el.textContent||'[]'):[];if(el)el.textContent='';}return _c;},set:function(v){_c=v;}});})();
</script>
<script id="archive-code">$archiveJs</script>
<script type="text/plain" id="pdf-code">$pdfModule</script>
<script type="text/plain" id="pdf-worker">$pdfWorker</script>
<script type="text/plain" id="reader-licenses">$readerLicenses</script>
<script>
$jsBundle
</script>
</body>
</html>
"@
}

function New-PosixZip([string]$sourceDir, [string]$zipPath, [scriptblock]$excludeFilter) {
  if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
  $fs = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::CreateNew)
  $zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create, $false)
  try {
    $baseLen = $sourceDir.TrimEnd('\', '/').Length + 1
    $files = Get-ChildItem -LiteralPath $sourceDir -Recurse -File -Force
    foreach ($f in $files) {
      $rel = $f.FullName.Substring($baseLen).Replace('\', '/')
      if ($excludeFilter -and (& $excludeFilter $rel)) { continue }
      $entry = $zip.CreateEntry($rel, [System.IO.Compression.CompressionLevel]::Optimal)
      $es = $entry.Open()
      $inStream = [System.IO.File]::OpenRead($f.FullName)
      try {
        $inStream.CopyTo($es)
      } finally {
        $inStream.Dispose()
        $es.Dispose()
      }
    }
  } finally {
    $zip.Dispose()
    $fs.Dispose()
  }
}

# 1. Single-file offline HTML (local dist\ only by default; NEVER overwrite Google Drive unless -SyncDrive is passed)
$driveDir = 'G:\我的云端硬盘'
$hasDrive = $SyncDrive -and (Test-Path -LiteralPath $driveDir)
$distDir = Join-Path $projRoot 'dist'
New-Item -ItemType Directory -Force $distDir | Out-Null

# Always generate lightweight generic pure edition (0 preset courses, generic mode)
$genericHtml = Build-AppHtml 'generic'
$outDistGeneric = Join-Path $distDir 'Serenty_通用高校纯净版.html'
[System.IO.File]::WriteAllText($outDistGeneric, $genericHtml, $utf8NoBom)

if ($Edition -eq 'generic') {
  $fiGen = Get-Item -LiteralPath $outDistGeneric
  Write-Output ("BUILD OK (generic edition only)! Pure HTML: {0:N0} bytes ({1:N2} MB)" -f $fiGen.Length, ($fiGen.Length / 1MB))
  Write-Output "Drive synced: False (skipped by default; pass -SyncDrive to mirror)"
  exit 0
}

$singleHtml = Build-AppHtml 'hrbust'

$outDistSerenty = Join-Path $distDir 'Serenty_三合一专业课刷题.html'
$outDistLegacy = Join-Path $distDir '三合一专业课_考前交互刷题版.html'

[System.IO.File]::WriteAllText($outDistSerenty, $singleHtml, $utf8NoBom)
[System.IO.File]::WriteAllText($outDistLegacy, $singleHtml, $utf8NoBom)
if ($SyncDrive -and $hasDrive) {
  [System.IO.File]::WriteAllText((Join-Path $driveDir 'Serenty_三合一专业课刷题.html'), $singleHtml, $utf8NoBom)
  [System.IO.File]::WriteAllText((Join-Path $driveDir '三合一专业课_考前交互刷题版.html'), $singleHtml, $utf8NoBom)
}

# 2. Windows Tauri 2 frontend bundle
$tauriFrontDir = Join-Path $projRoot 'shells\desktop-tauri\frontend'
New-Item -ItemType Directory -Force $tauriFrontDir | Out-Null
[System.IO.File]::WriteAllText((Join-Path $tauriFrontDir 'index.html'), $singleHtml, $utf8NoBom)

# 3. Android WebView frontend bundle
$androidFrontDir = Join-Path $projRoot 'shells\android-webview\app\src\main\assets\www'
New-Item -ItemType Directory -Force $androidFrontDir | Out-Null
[System.IO.File]::WriteAllText((Join-Path $androidFrontDir 'index.html'), $singleHtml, $utf8NoBom)

# 4. Clean legacy iPhone PWA artifacts (retired in v3.0.0)
$legacyPwaDir = Join-Path $distDir 'pwa'
if (Test-Path -LiteralPath $legacyPwaDir) { Remove-Item -Recurse -Force $legacyPwaDir }
foreach ($legacyZip in @('Serenty_iPhone_PWA离线包.zip', 'Serenty_三端源码与云端打包工程.zip')) {
  $lzPath = Join-Path $distDir $legacyZip
  if (Test-Path -LiteralPath $lzPath) { Remove-Item -Force $lzPath }
}

# 5. Package clean POSIX ZIP source archive locally in dist\ (+ mirror to Google Drive only with -SyncDrive)
$srcZipLocal = Join-Path $distDir 'Serenty_源码与云端打包工程.zip'
New-PosixZip $projRoot $srcZipLocal {
  param($rel)
  if ($rel -match '^shells/desktop-tauri/src-tauri/gen/') { return $true }
  if ($rel -match '^\.git/') { return $true }
  if ($rel -match '^dist/release/') { return $true }
  if ($rel -match '^dist/pwa/') { return $true }
  if ($rel -match '^shots/') { return $true }
  if ($rel -match '^dist/[^/]+\.html$') { return $true }
  if ($rel -match '^dist/[^/]+\.zip$') { return $true }
  if ($rel -match 'target/|build/|\.gradle/') { return $true }
  if ($rel -match '\.tmp$|\.log$|\.(jks|keystore)$') { return $true }
  return $false
}

if ($SyncDrive -and $hasDrive) {
  Copy-Item -LiteralPath $srcZipLocal -Destination (Join-Path $driveDir 'Serenty_源码与云端打包工程.zip') -Force
  Copy-Item -LiteralPath (Join-Path $projRoot 'README_三端打包与使用指南.md') -Destination (Join-Path $driveDir 'Serenty_安装与使用指南.md') -Force
  Write-Output "Drive synced: True (-SyncDrive enabled)"
} else {
  Write-Output "Drive synced: False (skipped by default; pass -SyncDrive to mirror)"
}

$fiHtml = Get-Item -LiteralPath $outDistSerenty
$fiGen = Get-Item -LiteralPath $outDistGeneric
$fiSrcZip = Get-Item -LiteralPath $srcZipLocal
Write-Output ("BUILD OK! Single HTML: {0:N0} bytes ({1:N2} MB)" -f $fiHtml.Length, ($fiHtml.Length / 1MB))
Write-Output ("Generic Pure HTML: {0:N0} bytes ({1:N2} MB)" -f $fiGen.Length, ($fiGen.Length / 1MB))
Write-Output ("SRC ZIP:   {0:N0} bytes -> $srcZipLocal" -f $fiSrcZip.Length)
