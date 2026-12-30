$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Add-Type -AssemblyName System.IO.Compression.FileSystem

$projRoot = Split-Path -Parent $PSScriptRoot
$pwaDir = Join-Path $projRoot 'dist\pwa'
$shotsDir = Join-Path $projRoot 'shots'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
New-Item -ItemType Directory -Force $shotsDir | Out-Null

$failed = 0
function Check([string]$name, [bool]$ok, [string]$detail) {
  if ($ok) { Write-Host "[PASS] $name  $detail" -ForegroundColor Green }
  else { Write-Host "[FAIL] $name  $detail" -ForegroundColor Red; $script:failed++ }
}

# ===== Start lightweight local HTTP server on 127.0.0.1 for PWA Service Worker test =====
$tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$tcp.Start()
$httpPort = $tcp.LocalEndpoint.Port
$tcp.Stop()
$prefix = "http://127.0.0.1:$httpPort/"

$serverScript = {
  param($rootDir, $urlPrefix)
  $listener = New-Object System.Net.HttpListener
  $listener.Prefixes.Add($urlPrefix)
  $listener.Start()
  $mime = @{
    '.html'        = 'text/html; charset=utf-8'
    '.js'          = 'application/javascript; charset=utf-8'
    '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.json'        = 'application/json; charset=utf-8'
    '.png'         = 'image/png'
    '.ico'         = 'image/x-icon'
    '.svg'         = 'image/svg+xml'
  }
  try {
    while ($listener.IsListening) {
      $ctx = $listener.GetContext()
      $reqPath = $ctx.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrEmpty($reqPath)) { $reqPath = 'index.html' }
      if ($reqPath -eq '__stop__') {
        $ctx.Response.StatusCode = 200
        $ctx.Response.Close()
        break
      }
      $fullPath = [System.IO.Path]::Combine($rootDir, ($reqPath -replace '/', '\'))
      if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        $ctx.Response.StatusCode = 404
        $ctx.Response.Close()
        continue
      }
      $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
      $ct = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($fullPath)
      $ctx.Response.StatusCode = 200
      $ctx.Response.ContentType = $ct
      $ctx.Response.ContentLength64 = $bytes.Length
      if ($reqPath -eq 'sw.js') { $ctx.Response.AddHeader('Cache-Control', 'no-cache') }
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.Close()
    }
  } finally {
    try { $listener.Stop(); $listener.Close() } catch {}
  }
}

$psServer = [powershell]::Create().AddScript($serverScript).AddArgument($pwaDir).AddArgument($prefix)
$serverAsync = $psServer.BeginInvoke()
Start-Sleep -Milliseconds 500

$tcp2 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$tcp2.Start()
$cdpPort = $tcp2.LocalEndpoint.Port
$tcp2.Stop()
$tcp3 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$tcp3.Start()
$androidCdpPort = $tcp3.LocalEndpoint.Port
$tcp3.Stop()
$userData = Join-Path $env:TEMP ("serenty_shells_" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $userData | Out-Null
$proc = Start-Process -FilePath $chrome -ArgumentList @(
  '--headless=new', '--disable-gpu', "--remote-debugging-port=$cdpPort",
  "--user-data-dir=$userData", '--no-first-run', '--no-default-browser-check',
  '--window-size=390,844', $prefix
) -PassThru

$wsUrl = $null
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 250
  try {
    $tabs = Invoke-RestMethod "http://127.0.0.1:$cdpPort/json/list" -TimeoutSec 2
    $page = $tabs | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
    if ($page -and $page.webSocketDebuggerUrl) { $wsUrl = $page.webSocketDebuggerUrl; break }
  } catch {}
}
if (-not $wsUrl) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue; throw 'Failed to connect CDP' }

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$null = $ws.ConnectAsync([Uri]$wsUrl, $ct).GetAwaiter().GetResult()
$script:cmdId = 0

function Send-Cdp([string]$method, [hashtable]$params = @{}) {
  $script:cmdId++
  $id = $script:cmdId
  $payload = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
  $null = $ws.SendAsync((New-Object System.ArraySegment[byte]($bytes, 0, $bytes.Length)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).GetAwaiter().GetResult()
  $buf = New-Object byte[] 65536
  while ($true) {
    $ms = New-Object System.IO.MemoryStream
    do {
      $res = $ws.ReceiveAsync((New-Object System.ArraySegment[byte]($buf, 0, $buf.Length)), $ct).GetAwaiter().GetResult()
      $ms.Write($buf, 0, $res.Count)
    } while (-not $res.EndOfMessage)
    $obj = [System.Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
    if ($obj.id -eq $id) {
      if ($obj.error) { throw "CDP error ($method): $($obj.error.message)" }
      return $obj.result
    }
  }
}

function Eval-Js([string]$expr) {
  $r = Send-Cdp 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true; awaitPromise = $true }
  if ($r.exceptionDetails) { throw "JS Exception: $($r.exceptionDetails.text) | $($r.exceptionDetails.exception.description)" }
  return $r.result.value
}

try {
  $null = Send-Cdp 'Page.enable'
  $null = Send-Cdp 'Runtime.enable'
  $null = Send-Cdp 'Network.enable'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  Start-Sleep -Milliseconds 1200

  # S1: PWA manifest & 8 dual-theme icons (Light A + Dark B) HTTP 200 + decoded
  $s1 = Eval-Js @'
(async function(){
  const mr = await fetch('./manifest.webmanifest');
  const m = await mr.json();
  const iconUrls = [
    './icons/apple-touch-icon-180.png',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-512-maskable.png',
    './icons/apple-touch-icon-180-dark.png',
    './icons/icon-192-dark.png',
    './icons/icon-512-dark.png',
    './icons/icon-512-maskable-dark.png'
  ];
  const decoded = await Promise.all(iconUrls.map(u => new Promise(res => {
    const im = new Image();
    im.onload = () => res({ u, w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res({ u, w: 0, h: 0 });
    im.src = u;
  })));
  const bad = decoded.filter(x => x.w <= 0).map(x => x.u);
  return JSON.stringify({ status: mr.status, name: m.name, display: m.display, iconCount: decoded.length, bad });
})()
'@ | ConvertFrom-Json
  Check 'S1. PWA manifest & 8 dual-theme icons HTTP 200 + valid PNG' ($s1.status -eq 200 -and $s1.name -eq 'Serenty' -and $s1.display -eq 'standalone' -and $s1.iconCount -eq 8 -and $s1.bad.Count -eq 0) ($s1 | ConvertTo-Json -Compress)

  # S2: Service Worker activated & precached
  $s2 = Eval-Js @'
(async function(){
  const reg = await navigator.serviceWorker.ready;
  await new Promise(r => setTimeout(r, 400));
  const keys = await caches.keys();
  const serentyKey = keys.find(k => k.startsWith('serenty-pwa-v')) || '';
  let cachedPaths = [];
  if (serentyKey) {
    const c = await caches.open(serentyKey);
    const reqs = await c.keys();
    cachedPaths = reqs.map(r => new URL(r.url).pathname);
  }
  return JSON.stringify({ active: !!(reg && reg.active), serentyKey, cachedCount: cachedPaths.length, hasIndex: cachedPaths.some(p => p.endsWith('/index.html') || p === '/'), hasManifest: cachedPaths.some(p => p.endsWith('/manifest.webmanifest')) });
})()
'@ | ConvertFrom-Json
  Check 'S2. Service Worker activated & versioned cache populated' ($s2.active -and $s2.serentyKey -ne '' -and $s2.hasIndex -and $s2.hasManifest) ($s2 | ConvertTo-Json -Compress)

  # S3: True OFFLINE reload test via CDP Network emulation
  $null = Send-Cdp 'Network.emulateNetworkConditions' @{ offline = $true; latency = 0; downloadThroughput = 0; uploadThroughput = 0 }
  $null = Send-Cdp 'Page.reload' @{ ignoreCache = $false }
  Start-Sleep -Milliseconds 1400
  $s3 = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 600));
  const rt = window.__QUIZ_APP__.getState();
  const sum = (window.__EMBEDDED_COURSES__ || []).reduce((acc, c) => acc + c.questions.length, 0);
  return JSON.stringify({ errs: window.__errs || [], courses: rt.coursesList.length, sum, offlineTitle: document.title, sw: document.documentElement.scrollWidth, iw: window.innerWidth });
})()
'@ | ConvertFrom-Json
  $shot = Send-Cdp 'Page.captureScreenshot' @{ format = 'png' }
  [IO.File]::WriteAllBytes((Join-Path $shotsDir '13_ios_pwa_offline_390.png'), [Convert]::FromBase64String($shot.data))
  $null = Send-Cdp 'Network.emulateNetworkConditions' @{ offline = $false; latency = 0; downloadThroughput = -1; uploadThroughput = -1 }
  Check 'S3. PWA true OFFLINE reload boots 3 courses / 622 Qs' ($s3.errs.Count -eq 0 -and $s3.courses -eq 3 -and $s3.sum -eq 622 -and $s3.sw -le $s3.iw) ($s3 | ConvertTo-Json -Compress)

  # S4: Simulated Windows Tauri 2 native bridge
  $tauriHtmlUrl = 'file:///' + ((Join-Path $projRoot 'shells\desktop-tauri\frontend\index.html') -replace '\\', '/')
  $mockTauri = @'
(function(){
  const kv = {};
  window.__MOCK_DIR__ = { dataDir: 'C:\\Users\\Demo\\AppData\\Roaming\\com.serenty.quiz', isCustomDir: false };
  window.__TAURI_CALLS__ = [];
  window.__TAURI_REQS__ = [];
  window.__MOCK_GH_UP__ = false;
  window.__MOCK_CDN_BLOCKED__ = false;
  const GH_MANIFEST_URL = 'https://github.com/ll5262769-cmd/serenty-quiz/releases/latest/download/update-manifest.json';
  const MIRROR_MANIFEST_URL = 'https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json';
  const GH_PORTABLE_URL = 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v2.5.0/Serenty-Windows-Portable.exe';
  const MIRROR_PORTABLE_URL = 'https://ll5262769-cmd.github.io/serenty-quiz/updates/v2.5.0/Serenty-Windows-Portable.exe';
  const CDN_BASE = 'https://gcore.jsdelivr.net/gh/ll5262769-cmd/serenty-quiz@assets-v2.5.0/';
  window.__TAURI__ = {
    core: {
      invoke: async function(cmd, args) {
        window.__TAURI_CALLS__.push(cmd);
        window.__TAURI_REQS__.push({ cmd: cmd, args: args || null });
        if (cmd === 'get_storage_info') return window.__MOCK_DIR__;
        if (cmd === 'kv_get') return Object.prototype.hasOwnProperty.call(kv, args.key) ? kv[args.key] : null;
        if (cmd === 'kv_set') { kv[args.key] = args.value; return null; }
        if (cmd === 'kv_delete') { delete kv[args.key]; return null; }
        if (cmd === 'kv_list_prefix') return Object.keys(kv).filter(k => k.startsWith(args.prefix));
        if (cmd === 'choose_data_dir') { window.__MOCK_DIR__ = { dataDir: 'G:\\Cloud\\SerentyData', isCustomDir: true }; return window.__MOCK_DIR__; }
        if (cmd === 'reset_data_dir') { window.__MOCK_DIR__ = { dataDir: 'C:\\Users\\Demo\\AppData\\Roaming\\com.serenty.quiz', isCustomDir: false }; return window.__MOCK_DIR__; }
        if (cmd === 'pick_json_file') return { name: 'demo.json', text: JSON.stringify({ schemaVersion: 1, courseMeta: { courseId: 'tauri-demo', title: 'Tauri 测试课', version: '1.0', topics: [{ id: 't1', name: '专题一' }] }, assets: {}, questions: [{ id: 'T1', kind: 'judge', topicId: 't1', stem: '测试判断题', answer: true, expBrief: '测试' }], cheatSheets: [] }) };
        if (cmd === 'save_text_file') return true;
        if (cmd === 'update_get_info') return { platform: 'windows-tauri', currentVersion: '2.4.5', installMode: 'portable', canWriteSelfDir: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: GH_MANIFEST_URL };
        if (cmd === 'update_check') {
          const u = (args && args.manifestUrl) || '';
          const isMirror = u.indexOf('github.io') >= 0;
          if (!isMirror && !window.__MOCK_GH_UP__) throw new Error('error sending request for url (' + u + ')');
          return JSON.stringify({ schemaVersion: 1, tag: 'v2.5.0', version: '2.5.0', notes: '模拟更新测试', releaseUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/tag/v2.5.0', mirrors: [{ name: 'jsdelivr-gcore', provider: 'jsdelivr', baseUrl: CDN_BASE }], windows: { portable: { fileName: 'Serenty-Windows-Portable.exe', url: isMirror ? MIRROR_PORTABLE_URL : GH_PORTABLE_URL, sha256: 'A'.repeat(64), size: 12582912 } } });
        }
        if (cmd === 'update_download_and_install') {
          const u = (args && args.req && args.req.url) || '';
          if (u.indexOf('github.com') >= 0) throw new Error('下载更新包失败: error sending request for url (' + u + ')');
          if (u.indexOf('jsdelivr') >= 0 && window.__MOCK_CDN_BLOCKED__) throw new Error('下载更新包失败: error sending request for url (' + u + ')');
          setTimeout(() => window.__SERENTY_UPDATE_PROGRESS__ && window.__SERENTY_UPDATE_PROGRESS__({ stage: 'downloading', downloadedBytes: 6291456, totalBytes: 12582912, percent: 50, message: '正在下载更新包…' }), 15);
          return { status: 'restarting', mode: 'portable' };
        }
        if (cmd === 'update_cancel') return true;
        if (cmd === 'open_external_url') return null;
        return null;
      }
    }
  };
  window.__DUMP_KV_KEYS__ = () => Object.keys(kv);
})();
'@
  $null = Send-Cdp 'Page.addScriptToEvaluateOnNewDocument' @{ source = $mockTauri }
  $null = Send-Cdp 'Page.navigate' @{ url = $tauriHtmlUrl }
  Start-Sleep -Milliseconds 900
  $s4 = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 400));
  window.__QUIZ_APP__.openModal('settings-modal');
  const txt = document.getElementById('settings-body').innerText;
  const hasDirSection = txt.indexOf('桌面端数据目录') >= 0 && txt.indexOf('windows-tauri') >= 0;
  const keysBefore = window.__DUMP_KV_KEYS__();
  const noBuiltinRedundancy = !keysBefore.some(k => k.indexOf('courses/hvi-2026') === 0 || k.indexOf('courses/ps-2026') === 0);
  // Trigger dir switch & native save
  document.querySelector('[data-act="choose-data-dir"]').click();
  await new Promise(r => setTimeout(r, 200));
  const switchedTxt = document.getElementById('settings-body').innerText;
  const dirSwitched = switchedTxt.indexOf('G:\\Cloud\\SerentyData') >= 0;
  document.querySelector('[data-act="export-prog-json"]').click();
  await new Promise(r => setTimeout(r, 150));
  const saveCalled = window.__TAURI_CALLS__.includes('save_text_file');
  // Toggle dark mode -> verify set_window_theme + dynamic favicon + data-theme sync
  window.__QUIZ_APP__.getState().prefs.theme = 'dark';
  window.__QUIZ_APP__.applyTheme();
  await new Promise(r => setTimeout(r, 100));
  const themeCalled = window.__TAURI_CALLS__.includes('set_window_theme');
  const favHref = (document.getElementById('app-favicon') || {}).getAttribute ? (document.getElementById('app-favicon').getAttribute('href') || '') : '';
  const darkFavOk = document.documentElement.getAttribute('data-theme') === 'dark' && favHref.includes('%231E1D1B');
  // Verify Tauri native update check: GitHub manifest blocked -> Pages mirror fallback
  const updChk = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const checkUrls = window.__TAURI_REQS__.filter(r => r.cmd === 'update_check').map(r => r.args && r.args.manifestUrl);
  const mirrorManifest = 'https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json';
  const mirrorChkOk = !!(updChk && updChk.status === 'available' && updChk.remoteVersion === '2.5.0' && updChk.usedMirror === true && updChk.manifestSource === mirrorManifest);
  const checkTriedBoth = checkUrls.length === 2 && checkUrls[0].indexOf('github.com') >= 0 && checkUrls[1] === mirrorManifest;
  const updStart = await window.__QUIZ_APP__.startAppUpdate();
  const hasAutoBak = window.__DUMP_KV_KEYS__().includes('meta/auto_pre_update_backup');
  const dlUrls1 = window.__TAURI_REQS__.filter(r => r.cmd === 'update_download_and_install').map(r => r.args && r.args.req && r.args.req.url);
  const cdnFirstOk = !!(updStart && updStart.status === 'restarting' && hasAutoBak && dlUrls1.length === 1 && dlUrls1[0].indexOf('gcore.jsdelivr.net') >= 0 && dlUrls1[0].endsWith('Serenty-Windows-Portable.exe.bin') && window.__TAURI_CALLS__.includes('update_download_and_install'));
  // GitHub manifest reachable, but jsDelivr CDN + GitHub asset downloads blocked -> automatic Pages retry
  window.__MOCK_GH_UP__ = true;
  window.__MOCK_CDN_BLOCKED__ = true;
  const updChk2 = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const assets2 = (updChk2 && Array.isArray(updChk2.assetUrls)) ? updChk2.assetUrls : [];
  const primaryChkOk = !!(updChk2 && updChk2.status === 'available' && updChk2.usedMirror === false && assets2.length === 3 && assets2[0].indexOf('gcore.jsdelivr.net') >= 0 && assets2[0].endsWith('Serenty-Windows-Portable.exe.bin') && assets2[1].indexOf('github.com') >= 0 && assets2[2].indexOf('github.io') >= 0);
  const updStart2 = await window.__QUIZ_APP__.startAppUpdate();
  const dlUrls = window.__TAURI_REQS__.filter(r => r.cmd === 'update_download_and_install').map(r => r.args && r.args.req && r.args.req.url);
  const dlRetryOk = !!(updStart2 && updStart2.status === 'restarting' && dlUrls.length === 4 && dlUrls[1].indexOf('gcore.jsdelivr.net') >= 0 && dlUrls[1].endsWith('Serenty-Windows-Portable.exe.bin') && dlUrls[2].indexOf('github.com') >= 0 && dlUrls[3].indexOf('github.io') >= 0);
  const updOk = mirrorChkOk && checkTriedBoth && cdnFirstOk && primaryChkOk && dlRetryOk;
  return JSON.stringify({ hasDirSection, noBuiltinRedundancy, dirSwitched, saveCalled, themeCalled, darkFavOk, updOk, mirrorChkOk, checkTriedBoth, cdnFirstOk, primaryChkOk, dlRetryOk, dlUrls, calls: window.__TAURI_CALLS__.slice(0, 18) });
})()
'@ | ConvertFrom-Json
  Check 'S4. Tauri 2 bridge (backend, no builtin dup, dir, save, dual icon theme, native updater: mirror fallback + jsDelivr CDN + asset retry)' ($s4.hasDirSection -and $s4.noBuiltinRedundancy -and $s4.dirSwitched -and $s4.saveCalled -and $s4.themeCalled -and $s4.darkFavOk -and $s4.updOk) ($s4 | ConvertTo-Json -Compress)

  # S5: Simulated Android WebView bridge + back key + theme sync
  # Reload fresh page with Android mock (clear previous addScript by opening new tab or simple fresh inject via fresh navigate after removing script)
  $androidProc = Start-Process -FilePath $chrome -ArgumentList @(
    '--headless=new', '--disable-gpu', "--remote-debugging-port=$androidCdpPort",
    "--user-data-dir=${userData}_and", '--no-first-run', '--no-default-browser-check',
    '--window-size=390,844', 'about:blank'
  ) -PassThru
  $awsUrl = $null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 200
    try {
      $tabs2 = Invoke-RestMethod "http://127.0.0.1:$androidCdpPort/json/list" -TimeoutSec 2
      $p2 = $tabs2 | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
      if ($p2 -and $p2.webSocketDebuggerUrl) { $awsUrl = $p2.webSocketDebuggerUrl; break }
    } catch {}
  }
  $aws = New-Object System.Net.WebSockets.ClientWebSocket
  $null = $aws.ConnectAsync([Uri]$awsUrl, $ct).GetAwaiter().GetResult()
  $script:acmdId = 0
  function Send-ACdp([string]$method, [hashtable]$params = @{}) {
    $script:acmdId++
    $id = $script:acmdId
    $payload = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
    $null = $aws.SendAsync((New-Object System.ArraySegment[byte]($bytes, 0, $bytes.Length)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).GetAwaiter().GetResult()
    $buf = New-Object byte[] 65536
    while ($true) {
      $ms = New-Object System.IO.MemoryStream
      do {
        $res = $aws.ReceiveAsync((New-Object System.ArraySegment[byte]($buf, 0, $buf.Length)), $ct).GetAwaiter().GetResult()
        $ms.Write($buf, 0, $res.Count)
      } while (-not $res.EndOfMessage)
      $obj = [System.Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
      if ($obj.id -eq $id) { return $obj.result }
    }
  }
  try {
    $null = Send-ACdp 'Page.enable'
    $null = Send-ACdp 'Runtime.enable'
    $mockAnd = @'
(function(){
  const kv = {};
  window.__AND_THEMES__ = [];
  window.__AND_UPDATE_CHECK_URLS__ = [];
  window.__AND_DL_URLS__ = [];
  window.__AND_GH_UP__ = false;
  window.__AND_GH_DL_BLOCKED__ = false;
  window.__AND_CDN_BLOCKED__ = false;
  window.AndroidQuizBridge = {
    getDataDir: () => '/data/user/0/com.serenty.app/files/quiz_data',
    kvGet: (k) => Object.prototype.hasOwnProperty.call(kv, k) ? kv[k] : '',
    kvSet: (k, v) => { kv[k] = String(v); },
    kvDelete: (k) => { delete kv[k]; },
    kvListPrefix: (p) => JSON.stringify(Object.keys(kv).filter(k => k.startsWith(p))),
    setTheme: (t) => { window.__AND_THEMES__.push(t); },
    pickJsonFile: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, null), 10),
    saveTextFile: (reqId, name, content) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10),
    campusHttp: (reqId, reqJson) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ ok: true, status: 200, finalUrl: 'http://jwzx.hrbust.edu.cn/academic/listLeft.do', contentType: 'text/html;charset=UTF-8', bodyBase64: '', elapsedMs: 12 })), 10),
    campusClearCookies: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10),
    campusVaultGet: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ username: '2026000001', remember: true })), 10),
    campusVaultSet: (reqId, payload) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10),
    campusVaultClear: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10),
    updateGetInfo: () => JSON.stringify({ platform: 'android-webview', currentVersion: '2.4.5', versionCode: 11, certSha256: '11'.repeat(32), canInstallPackages: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/latest/download/update-manifest.json' }),
    updateCheck: (reqId, u) => setTimeout(() => {
      const url = String(u || '');
      window.__AND_UPDATE_CHECK_URLS__.push(url);
      if (url.indexOf('github.com') >= 0 && !window.__AND_GH_UP__) {
        window.__ANDROID_BRIDGE_CB__(reqId, false, '检查更新失败: error sending request for url (' + url + ')');
        return;
      }
      const isMirror = url.indexOf('github.io') >= 0;
      window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ schemaVersion: 1, tag: 'v2.5.0', version: '2.5.0', notes: 'Android update', mirrors: [{ name: 'jsdelivr-gcore', provider: 'jsdelivr', baseUrl: 'https://gcore.jsdelivr.net/gh/ll5262769-cmd/serenty-quiz@assets-v2.5.0/' }], android: { fileName: 'Serenty-Android.apk', url: isMirror ? 'https://ll5262769-cmd.github.io/serenty-quiz/updates/v2.5.0/Serenty-Android.apk' : 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v2.5.0/Serenty-Android.apk', sha256: 'B'.repeat(64), size: 3145728, versionCode: 11, certSha256: '22'.repeat(32) } }));
    }, 10),
    updateDownloadAndInstall: (reqId, reqJson) => setTimeout(() => {
      let url = '';
      try { url = JSON.parse(reqJson || '{}').url || ''; } catch (e) {}
      window.__AND_DL_URLS__.push(url);
      if (url.indexOf('github.com') >= 0 && window.__AND_GH_DL_BLOCKED__) {
        window.__ANDROID_BRIDGE_CB__(reqId, false, '下载更新包失败: error sending request for url (' + url + ')');
        return;
      }
      if (url.indexOf('jsdelivr') >= 0 && window.__AND_CDN_BLOCKED__) {
        window.__ANDROID_BRIDGE_CB__(reqId, false, '下载更新包失败: error sending request for url (' + url + ')');
        return;
      }
      window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ status: 'installing', apkReady: true }));
    }, 10),
    updateInstallReady: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ status: 'installing', apkReady: true })), 10),
    updateCancel: () => {},
    openInstallPermissionSettings: () => {},
    openExternalUrl: () => true
  };
})();
'@
    $null = Send-ACdp 'Page.addScriptToEvaluateOnNewDocument' @{ source = $mockAnd }
    $andUrl = 'file:///' + ((Join-Path $projRoot 'shells\android-webview\app\src\main\assets\www\index.html') -replace '\\', '/')
    $null = Send-ACdp 'Page.navigate' @{ url = $andUrl }
    Start-Sleep -Milliseconds 900
    $s5Raw = Send-ACdp 'Runtime.evaluate' @{ expression = @'
(async function(){
  // First verify handleBack closes splash overlay cleanly
  const backClosedSplash = window.__QUIZ_APP__.handleBack();
  await new Promise(r => setTimeout(r, 350));
  window.__QUIZ_APP__.openModal('settings-modal');
  const txt = document.getElementById('settings-body').innerText;
  const isAndroidBackend = txt.indexOf('android-webview') >= 0;
  // Back closes modal
  const backClosedModal = window.__QUIZ_APP__.handleBack();
  const backWhenIdle = window.__QUIZ_APP__.handleBack();
  // Toggle dark theme syncs native status bar
  window.__QUIZ_APP__.getState().prefs.theme = 'dark';
  window.__QUIZ_APP__.applyTheme();
  const themeSynced = window.__AND_THEMES__.includes('dark');
  const saved = await window.__QUIZ_BRIDGE__.saveTextFile('test.json', '{}');
  const campusCap = !!(window.__QUIZ_BRIDGE__.capabilities && window.__QUIZ_BRIDGE__.capabilities.canCampusProxy);
  const cHttp = await window.__QUIZ_BRIDGE__.campusHttp({ method: 'GET', url: 'http://jwzx.hrbust.edu.cn/academic/listLeft.do' });
  const cVault = await window.__QUIZ_BRIDGE__.campusVaultGet();
  const updChk = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const sigWarnOk = !!(updChk && updChk.status === 'available' && updChk.signatureMismatch && updChk.usedMirror === true);
  const andCheckUrls = window.__AND_UPDATE_CHECK_URLS__.slice();
  const andCheckFallbackOk = andCheckUrls.length === 2 && andCheckUrls[0].indexOf('github.com') >= 0 && andCheckUrls[1] === 'https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json';
  // GitHub manifest reachable, but jsDelivr CDN + GitHub asset downloads blocked -> automatic Pages retry
  window.__AND_GH_UP__ = true;
  window.__AND_GH_DL_BLOCKED__ = true;
  window.__AND_CDN_BLOCKED__ = true;
  const updChk2 = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const andAssets2 = (updChk2 && Array.isArray(updChk2.assetUrls)) ? updChk2.assetUrls : [];
  const andPrimaryOk = !!(updChk2 && updChk2.status === 'available' && updChk2.usedMirror === false && updChk2.signatureMismatch && andAssets2.length === 3 && andAssets2[0].indexOf('gcore.jsdelivr.net') >= 0 && andAssets2[0].endsWith('Serenty-Android.apk') && andAssets2[1].indexOf('github.com') >= 0 && andAssets2[2].indexOf('github.io') >= 0);
  const updStart = await window.__QUIZ_APP__.startAppUpdate();
  window.__AND_GH_DL_BLOCKED__ = false;
  window.__AND_CDN_BLOCKED__ = false;
  const andDlUrls = window.__AND_DL_URLS__.slice();
  const andRetryOk = !!(updStart && updStart.status === 'installing' && andDlUrls.length === 3 && andDlUrls[0].indexOf('gcore.jsdelivr.net') >= 0 && andDlUrls[0].endsWith('Serenty-Android.apk') && andDlUrls[1].indexOf('github.com') >= 0 && andDlUrls[2].indexOf('github.io') >= 0);
  const updDl = await window.__QUIZ_BRIDGE__.updateDownloadAndInstall({ url: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v2.5.0/Serenty-Android.apk', sha256: 'B'.repeat(64) });
  return JSON.stringify({ backClosedSplash, isAndroidBackend, backClosedModal, backWhenIdle, themeSynced, saved, campusCap, cHttpOk: !!(cHttp && cHttp.ok), cVaultOk: !!(cVault && cVault.username === '2026000001'), sigWarnOk, andCheckFallbackOk, andPrimaryOk, andRetryOk, updDlOk: !!(updDl && updDl.status === 'installing') });
})()
'@; returnByValue = $true; awaitPromise = $true }
    $s5 = $s5Raw.result.value | ConvertFrom-Json
    Check 'S5. Android WebView bridge (backend, handleBack, theme, SAF, campus proxy, updater: mirror fallback + jsDelivr CDN + retry + sig)' ($s5.backClosedSplash -and $s5.isAndroidBackend -and $s5.backClosedModal -and (-not $s5.backWhenIdle) -and $s5.themeSynced -and $s5.saved -and $s5.campusCap -and $s5.cHttpOk -and $s5.cVaultOk -and $s5.sigWarnOk -and $s5.andCheckFallbackOk -and $s5.andPrimaryOk -and $s5.andRetryOk -and $s5.updDlOk) ($s5 | ConvertTo-Json -Compress)
  } finally {
    try { $aws.Dispose() } catch {}
    Stop-Process -Id $androidProc.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 200
    Remove-Item -Recurse -Force "${userData}_and" -ErrorAction SilentlyContinue
  }

  # S6: Static integrity of shells, CI workflows, ZIP archives & zero forbidden brands
  $mustFiles = @(
    'shells\desktop-tauri\src-tauri\Cargo.toml',
    'shells\desktop-tauri\src-tauri\build.rs',
    'shells\desktop-tauri\src-tauri\src\main.rs',
    'shells\desktop-tauri\src-tauri\src\lib.rs',
    'shells\desktop-tauri\src-tauri\src\campus.rs',
    'shells\desktop-tauri\src-tauri\src\updater.rs',
    'shells\desktop-tauri\src-tauri\tauri.conf.json',
    'shells\desktop-tauri\src-tauri\capabilities\default.json',
    'shells\desktop-tauri\src-tauri\icons\icon.ico',
    'shells\desktop-tauri\src-tauri\icons\icon-light-128.png',
    'shells\desktop-tauri\src-tauri\icons\icon-dark-128.png',
    'shells\desktop-tauri\frontend\index.html',
    'shells\android-webview\settings.gradle.kts',
    'shells\android-webview\gradle.properties',
    'shells\android-webview\build.gradle.kts',
    'shells\android-webview\app\build.gradle.kts',
    'shells\android-webview\app\src\main\AndroidManifest.xml',
    'shells\android-webview\app\src\main\res\xml\network_security_config.xml',
    'shells\android-webview\app\src\main\res\xml\file_paths.xml',
    'shells\android-webview\app\src\main\res\mipmap-night-xxxhdpi\ic_launcher.png',
    'shells\android-webview\app\src\main\java\com\serenty\app\MainActivity.kt',
    'shells\android-webview\app\src\main\java\com\serenty\app\QuizBridge.kt',
    'shells\android-webview\app\src\main\java\com\serenty\app\CampusProxy.kt',
    'shells\android-webview\app\src\main\java\com\serenty\app\UpdateManager.kt',
    'shells\android-webview\app\src\main\assets\www\index.html',
    'src\core\updater.js',
    'src\core\campus.js',
    'src\core\hrbust-model.js',
    'src\core\typing-trail.js',
    '.github\workflows\build-three-platforms.yml',
    '.github\workflows\deploy-iphone-pwa.yml',
    'README_三端打包与使用指南.md'
  )
  $missing = @($mustFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $projRoot $_)) })
  # Validate JSON syntax of Tauri configs & PWA manifest
  $tauriConf = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\tauri.conf.json'), $utf8NoBom) | ConvertFrom-Json
  $null = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\capabilities\default.json'), $utf8NoBom) | ConvertFrom-Json
  $null = [IO.File]::ReadAllText((Join-Path $pwaDir 'manifest.webmanifest'), $utf8NoBom) | ConvertFrom-Json
  $gAppTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\build.gradle.kts'), $utf8NoBom)
  $cargoPreTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\Cargo.toml'), $utf8NoBom)
  $verOk = ($tauriConf.version -eq '2.4.5') -and ($cargoPreTxt -match 'version\s*=\s*"2\.4\.5"') -and ($gAppTxt -match 'versionName\s*=\s*"2\.4\.5"') -and ($gAppTxt -match 'versionCode\s*=\s*11')
  $tauriCapTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\capabilities\default.json'), $utf8NoBom)
  $swTxt = [IO.File]::ReadAllText((Join-Path $pwaDir 'sw.js'), $utf8NoBom)
  $ciTxt = [IO.File]::ReadAllText((Join-Path $projRoot '.github\workflows\build-three-platforms.yml'), $utf8NoBom)
  $hasV24Updater = ($gAppTxt -match 'signingConfigs') -and ($cargoPreTxt -match 'tauri-plugin-opener') -and ($cargoPreTxt -match 'sha2') -and ($tauriCapTxt -match 'opener:default') -and (Test-Path -LiteralPath (Join-Path $pwaDir 'pwa-version.json')) -and ($swTxt -match 'SERENTY_SKIP_WAITING') -and ($ciTxt -match 'publish-release')
  $gProps = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\gradle.properties'), $utf8NoBom)
  $hasAndroidX = $gProps -match 'android\.useAndroidX=true'
  $mainKt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\MainActivity.kt'), $utf8NoBom)
  $hasInsetsFix = ($mainKt -match 'FrameLayout') -and ($mainKt -match 'displayCutout\(\)') -and ($mainKt -match 'ime\(\)') -and ($mainKt -match 'WindowInsetsCompat\.CONSUMED') -and ($mainKt -match 'serenty_prefs')
  $cargoTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\Cargo.toml'), $utf8NoBom)
  $libRs = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\lib.rs'), $utf8NoBom)
  $hasWinBootTheme = ($libRs -match 'theme\.txt') -and ($libRs -match 'set_background_color') -and ($libRs -match 'OnceLock')
  $hasV23Hardening = ($libRs -match 'sync_all') -and ($libRs -match 'campus_cancel_http') -and ($libRs -match 'json\.bak') -and ($mainKt -match 'performHapticFeedback')
  $genPurePath = Join-Path $projRoot 'dist\Serenty_通用高校纯净版.html'
  $genPureOk = (Test-Path -LiteralPath $genPurePath) -and ([IO.File]::ReadAllText($genPurePath, $utf8NoBom) -match "window\.__DEFAULT_CAMPUS_MODE__ = 'generic';") -and ([IO.File]::ReadAllText($genPurePath, $utf8NoBom) -match 'window\.__EMBEDDED_COURSES__ = \[\];')
  $quizKt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\QuizBridge.kt'), $utf8NoBom)
  $proxyKt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\CampusProxy.kt'), $utf8NoBom)
  $hasV23Hardening = $hasV23Hardening -and ($quizKt -match 'fun campusCancelHttp') -and ($quizKt -match 'fun haptic') -and ($proxyKt -match 'ConcurrentHashMap')
  $manXml = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\AndroidManifest.xml'), $utf8NoBom)
  $hasV24Updater = $hasV24Updater -and ($manXml -match 'REQUEST_INSTALL_PACKAGES') -and ($manXml -match 'FileProvider')
  $updJsTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'src\core\updater.js'), $utf8NoBom)
  $updRsTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\updater.rs'), $utf8NoBom)
  $deployYmlTxt = [IO.File]::ReadAllText((Join-Path $projRoot '.github\workflows\deploy-iphone-pwa.yml'), $utf8NoBom)
  $hasV243Hardening = ($cargoPreTxt -match 'system-proxy') -and ($cargoPreTxt -match 'winreg') `
    -and ($updRsTxt -match 'HTTPS_PROXY') -and ($updRsTxt -match 'ProxyEnable') -and ($updRsTxt -match 'Proxy::all') -and ($updRsTxt -match 'detect_proxy_url') `
    -and ($updJsTxt -match 'buildManifestCandidates') -and ($updJsTxt -match 'github\.io') -and ($updJsTxt -match 'buildAssetCandidates') -and ($updJsTxt -match 'usedMirror') `
    -and ($deployYmlTxt -match 'workflow_run') -and ($deployYmlTxt -match 'update-manifest\.json') -and ($deployYmlTxt -match 'updates/\$TAG') -and ($deployYmlTxt -match 'gh release download') -and ($deployYmlTxt -match "'mirror'")
  $updKtTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\UpdateManager.kt'), $utf8NoBom)
  $hasV244DirectUpdate = ($updJsTxt -match 'manifest\.mirrors') -and ($updJsTxt -match 'finish\(\{ manifest: m, source: candidate \}\)') `
    -and ($updJsTxt -match "mirrorName \+= '\.bin'") `
    -and ($updRsTxt -match 'jsdelivr\.net') -and ($updRsTxt -match 'read_timeout') -and ($updRsTxt -match 'describe_reqwest_error') `
    -and ($updKtTxt -match 'jsdelivr\.net') -and ($updKtTxt -match 'github\.io') `
    -and ($ciTxt -match 'jsdelivr') -and ($ciTxt -match 'ASSET_TAG="assets-\$\{TAG\}"') -and ($ciTxt -match "'mirrors'") -and ($ciTxt -match 'basename "\$f"\)\.bin')
  $nscXml = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\res\xml\network_security_config.xml'), $utf8NoBom)
  $campusWiringOk = ($cargoTxt -match 'reqwest') -and ($cargoTxt -match 'encoding_rs') -and ($cargoTxt -match 'base64') `
    -and ($libRs -match 'campus::campus_http') -and ($libRs -match 'campus::campus_vault_get') `
    -and ($quizKt -match 'fun campusHttp') -and ($quizKt -match 'fun campusVaultGet') `
    -and ($manXml -match 'android\.permission\.INTERNET') -and ($manXml -match 'networkSecurityConfig') `
    -and ($nscXml -match 'jwzx\.hrbust\.edu\.cn') -and ($nscXml -match 'base-config cleartextTrafficPermitted="false"')

  # Validate ZIP archives have POSIX forward slashes & expected roots
  $pwaZip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path $projRoot 'dist\Serenty_iPhone_PWA离线包.zip'))
  $pwaEntries = @($pwaZip.Entries | ForEach-Object { $_.FullName })
  $pwaZip.Dispose()
  $pwaZipOk = ($pwaEntries -contains 'index.html') -and ($pwaEntries -contains 'manifest.webmanifest') -and ($pwaEntries -contains 'sw.js') -and (-not ($pwaEntries | Where-Object { $_ -match '\\' }))

  $srcZip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path $projRoot 'dist\Serenty_三端源码与云端打包工程.zip'))
  $srcEntries = @($srcZip.Entries | ForEach-Object { $_.FullName })
  $srcZip.Dispose()
  $srcZipOk = ($srcEntries -contains '.github/workflows/build-three-platforms.yml') -and ($srcEntries -contains 'shells/desktop-tauri/src-tauri/src/lib.rs') -and ($srcEntries -contains 'shells/desktop-tauri/src-tauri/src/updater.rs') -and ($srcEntries -contains 'shells/android-webview/app/src/main/java/com/serenty/app/UpdateManager.kt') -and ($srcEntries -contains 'src/core/updater.js') -and (-not ($srcEntries | Where-Object { $_ -match '\\' })) -and (-not ($srcEntries | Where-Object { $_ -match '\.(zip|jks|keystore)$' }))

  # Scan all source/config/output text for forbidden brand names & legacy Google icon hexes
  $scanPaths = @(
    (Join-Path $projRoot 'dist\Serenty_三合一专业课刷题.html'),
    (Join-Path $pwaDir 'index.html'),
    (Join-Path $pwaDir 'sw.js'),
    (Join-Path $pwaDir 'manifest.webmanifest'),
    (Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\lib.rs'),
    (Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\campus.rs'),
    (Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\MainActivity.kt'),
    (Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\CampusProxy.kt'),
    (Join-Path $projRoot 'README_三端打包与使用指南.md')
  )
  $brandHits = 0
  foreach ($sp in $scanPaths) {
    $txt = [IO.File]::ReadAllText($sp, $utf8NoBom)
    $brandHits += ([regex]::Matches($txt, '(?i)\b(?:claude|anthropic)\b')).Count
  }

  $legacyHexHits = 0
  foreach ($lp in @(
    (Join-Path $projRoot 'src\ui\app.js'),
    (Join-Path $projRoot 'src\core\particles.js'),
    (Join-Path $projRoot 'scripts\build.ps1'),
    (Join-Path $projRoot 'scripts\generate_icons.ps1')
  )) {
    $ltxt = [IO.File]::ReadAllText($lp, $utf8NoBom)
    $legacyHexHits += ([regex]::Matches($ltxt, '(?i)#(?:4285F4|EA4335|FBBC05|34A853)')).Count
  }

  Check 'S6. Shells, configs, v2.4.5, fixed-signing, updater proxy+mirror+direct CDN(.exe.bin), cold-start theme, generic pure HTML, POSIX zips, zero brand & legacy hex' ($missing.Count -eq 0 -and $verOk -and $hasV24Updater -and $hasV243Hardening -and $hasV244DirectUpdate -and $hasAndroidX -and $hasInsetsFix -and $hasWinBootTheme -and $hasV23Hardening -and $genPureOk -and $campusWiringOk -and $pwaZipOk -and $srcZipOk -and $brandHits -eq 0 -and $legacyHexHits -eq 0) ("miss=$($missing.Count), verOk=$verOk, v24Upd=$hasV24Updater, v243Hard=$hasV243Hardening, v244Direct=$hasV244DirectUpdate, v23Hard=$hasV23Hardening, androidX=$hasAndroidX, insetsFix=$hasInsetsFix, winBootTheme=$hasWinBootTheme, genPureOk=$genPureOk, campusWiring=$campusWiringOk, pwaZipOk=$pwaZipOk($($pwaEntries.Count)), srcZipOk=$srcZipOk($($srcEntries.Count)), brandHits=$brandHits, legacyHexHits=$legacyHexHits")

  Write-Host ("`n=== SHELLS SUMMARY: failed={0} ===" -f $failed)
  if ($failed -gt 0) { exit 1 }
} finally {
  try { $ws.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  try {
    $wc = New-Object System.Net.WebClient
    $null = $wc.DownloadString($prefix + '__stop__')
    $wc.Dispose()
  } catch {}
  try { $psServer.BeginStop($null, $null) | Out-Null } catch {}
  try { $psServer.Dispose() } catch {}
  Start-Sleep -Milliseconds 300
  Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
}
