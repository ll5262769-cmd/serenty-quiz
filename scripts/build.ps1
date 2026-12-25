$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$projRoot = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path $projRoot 'dist\release'
New-Item -ItemType Directory -Force $releaseDir | Out-Null
$css = [System.IO.File]::ReadAllText((Join-Path $projRoot 'src\styles\app.css'), $utf8NoBom)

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
  'src\core\engine.js',
  'src\core\particles.js',
  'src\ui\app.js'
)
$jsBundle = ($jsFiles | ForEach-Object {
  "// === $_ ===`n" + [System.IO.File]::ReadAllText((Join-Path $projRoot $_), $utf8NoBom)
}) -join "`n`n"

$faviconSvg = [System.IO.File]::ReadAllText((Join-Path $projRoot 'assets\icons\favicon-adaptive.svg'), $utf8NoBom).Trim()
$faviconUri = 'data:image/svg+xml;charset=utf-8,' + [Uri]::EscapeDataString($faviconSvg)

function Build-AppHtml([bool]$withPwa) {
  $pwaHead = ''
  $pwaSw = ''
  if ($withPwa) {
    $pwaHead = @"
<link rel="manifest" href="./manifest.webmanifest" />
<link id="app-touch-icon" rel="apple-touch-icon" sizes="180x180" href="./icons/apple-touch-icon-180.png" />
<meta name="apple-mobile-web-app-title" content="Serenty" />
"@
    $pwaSw = @"
<script>
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then(function(reg) {
      reg.addEventListener('updatefound', function() {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function() {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            var t = document.getElementById('toast');
            if (t) { t.textContent = '发现新版本，下次重开自动更新'; t.classList.add('show'); setTimeout(function(){ t.classList.remove('show'); }, 2800); }
          }
        });
      });
    }).catch(function() {});
  });
}
</script>
"@
  }

  return @"
<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" content="#F5F4EF" id="meta-theme" />
<meta name="format-detection" content="telephone=no, email=no, address=no" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<link id="app-favicon" rel="icon" type="image/svg+xml" href="$faviconUri" />
$pwaHead
<title>Serenty · 专业课离线刷题</title>
<style>
$css
</style>
</head>
<body>
<header class="topbar" id="topbar"></header>
<button class="zen-exit-btn" data-act="toggle-zen" title="退出纯净模式 (Esc / Z)">退出纯净</button>

<div class="layout" id="layout">
  <main class="main-col" id="main-col"></main>
  <aside class="pc-workbench" id="pc-workbench" aria-label="学习工作台"></aside>
</div>

<nav class="mobile-tabbar" id="mobile-tabbar" aria-label="题库分区"></nav>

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
      <div class="modal-title">Serenty 课程书架（严格隔离）</div>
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
    <div class="modal-hd">
      <div class="modal-title">全局搜索（仅限当前课程 + 口诀勘误）</div>
      <button class="modal-close" data-close="search-modal" aria-label="关闭">✕</button>
    </div>
    <div class="modal-body">
      <div class="search-input-wrap" style="margin-bottom:12px;">
        <input id="global-search-input" type="search" placeholder="输入关键词搜索当前课程题库与口诀…" autocomplete="off" />
      </div>
      <div id="search-results"></div>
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

<!-- Hidden File Inputs -->
<input type="file" id="file-import-course" accept=".json,application/json" style="display:none;" />
<input type="file" id="file-import-prog" accept=".json,application/json" style="display:none;" />

<div class="drag-overlay" id="drag-overlay">松开导入 *.course.json 专业课程包</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div id="print-root"></div>

<script>
window.__errs = [];
window.addEventListener('error', function(e) { window.__errs.push(e.message || String(e)); });
window.__APP_MODE__ = 'multi';
window.__EMBEDDED_COURSES__ = $coursesArrayJs;
</script>
<script>
$jsBundle
</script>
$pwaSw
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

# 1. Single-file offline HTML (both new Serenty name & legacy filename kept in sync)
$singleHtml = Build-AppHtml $false
$distDir = Join-Path $projRoot 'dist'
New-Item -ItemType Directory -Force $distDir | Out-Null

$outDistSerenty = Join-Path $distDir 'Serenty_三合一专业课刷题.html'
$outDistLegacy = Join-Path $distDir '三合一专业课_考前交互刷题版.html'

[System.IO.File]::WriteAllText($outDistSerenty, $singleHtml, $utf8NoBom)
[System.IO.File]::WriteAllText($outDistLegacy, $singleHtml, $utf8NoBom)

# 2. Windows Tauri 2 frontend bundle
$tauriFrontDir = Join-Path $projRoot 'shells\desktop-tauri\frontend'
New-Item -ItemType Directory -Force $tauriFrontDir | Out-Null
[System.IO.File]::WriteAllText((Join-Path $tauriFrontDir 'index.html'), $singleHtml, $utf8NoBom)

# 3. Android WebView frontend bundle
$androidFrontDir = Join-Path $projRoot 'shells\android-webview\app\src\main\assets\www'
New-Item -ItemType Directory -Force $androidFrontDir | Out-Null
[System.IO.File]::WriteAllText((Join-Path $androidFrontDir 'index.html'), $singleHtml, $utf8NoBom)

# 4. iPhone PWA Offline Bundle (dist/pwa)
$pwaDir = Join-Path $distDir 'pwa'
$pwaIconsDir = Join-Path $pwaDir 'icons'
if (Test-Path -LiteralPath $pwaDir) { Remove-Item -Recurse -Force $pwaDir }
New-Item -ItemType Directory -Force $pwaIconsDir | Out-Null

$pwaHtml = Build-AppHtml $true
$pwaIndexPath = Join-Path $pwaDir 'index.html'
[System.IO.File]::WriteAllText($pwaIndexPath, $pwaHtml, $utf8NoBom)

$iconSrcDir = Join-Path $projRoot 'assets\icons'
$pwaIconFiles = @(
  'apple-touch-icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png',
  'apple-touch-icon-180-dark.png',
  'icon-192-dark.png',
  'icon-512-dark.png',
  'icon-512-maskable-dark.png'
)
foreach ($fn in $pwaIconFiles) {
  Copy-Item -LiteralPath (Join-Path $iconSrcDir $fn) -Destination (Join-Path $pwaIconsDir $fn) -Force
}

$manifestJson = @'
{
  "name": "Serenty",
  "short_name": "Serenty",
  "description": "三合一专业课离线刷题应用（622 题全量三段式教学解析）",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#F5F4EF",
  "theme_color": "#F5F4EF",
  "icons": [
    {
      "src": "./icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "./icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "./icons/icon-512-maskable.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
'@
[System.IO.File]::WriteAllText((Join-Path $pwaDir 'manifest.webmanifest'), $manifestJson, $utf8NoBom)

$hashHex = (Get-FileHash -LiteralPath $pwaIndexPath -Algorithm SHA256).Hash.Substring(0, 8).ToLowerInvariant()
$swJs = @"
const CACHE_NAME = 'serenty-pwa-v1-$hashHex';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180-dark.png',
  './icons/icon-192-dark.png',
  './icons/icon-512-dark.png',
  './icons/icon-512-maskable-dark.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) =>
        cached || fetch(req).then((resp) => {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
          return resp;
        })
      ).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return resp;
      });
    })
  );
});
"@
[System.IO.File]::WriteAllText((Join-Path $pwaDir 'sw.js'), $swJs, $utf8NoBom)

$headersTxt = @"
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
  Content-Type: application/manifest+json; charset=utf-8
"@
[System.IO.File]::WriteAllText((Join-Path $pwaDir '_headers'), $headersTxt, $utf8NoBom)

# 5. Package clean POSIX ZIP archives + guide copy under dist\release
$pwaZip = Join-Path $releaseDir 'Serenty_iPhone_PWA离线包.zip'
New-PosixZip $pwaDir $pwaZip $null

$srcZip = Join-Path $releaseDir 'Serenty_三端源码与云端打包工程.zip'
New-PosixZip $projRoot $srcZip {
  param($rel)
  if ($rel -match '^\.git/') { return $true }
  if ($rel -match '^shots/') { return $true }
  if ($rel -match '^dist/[^/]+\.html$') { return $true }
  if ($rel -match '^dist/release/') { return $true }
  if ($rel -match 'target/|build/|\.gradle/') { return $true }
  if ($rel -match '\.tmp$|\.log$') { return $true }
  return $false
}

$guideOut = Join-Path $releaseDir 'Serenty_三端安装与使用指南.md'
Copy-Item -LiteralPath (Join-Path $projRoot 'README_三端打包与使用指南.md') -Destination $guideOut -Force

# Optional: keep the original Google Drive handoff folder in sync when mounted.
$driveDir = 'G:\我的云端硬盘'
if (Test-Path -LiteralPath $driveDir) {
  Copy-Item -LiteralPath $outDistSerenty -Destination (Join-Path $driveDir 'Serenty_三合一专业课刷题.html') -Force
  Copy-Item -LiteralPath $outDistLegacy -Destination (Join-Path $driveDir '三合一专业课_考前交互刷题版.html') -Force
  Copy-Item -LiteralPath $pwaZip -Destination $driveDir -Force
  Copy-Item -LiteralPath $srcZip -Destination $driveDir -Force
  Copy-Item -LiteralPath $guideOut -Destination $driveDir -Force
}

$fiHtml = Get-Item -LiteralPath $outDistSerenty
$fiPwaZip = Get-Item -LiteralPath $pwaZip
$fiSrcZip = Get-Item -LiteralPath $srcZip
Write-Output ("BUILD OK! Single HTML: {0:N0} bytes ({1:N2} MB)" -f $fiHtml.Length, ($fiHtml.Length / 1MB))
Write-Output ("PWA Cache: serenty-pwa-v1-$hashHex")
Write-Output ("PWA ZIP:   {0:N0} bytes -> $pwaZip" -f $fiPwaZip.Length)
Write-Output ("SRC ZIP:   {0:N0} bytes -> $srcZip" -f $fiSrcZip.Length)
