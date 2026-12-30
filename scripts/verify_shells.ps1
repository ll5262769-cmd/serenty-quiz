$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Add-Type -AssemblyName System.IO.Compression.FileSystem

$projRoot = Split-Path -Parent $PSScriptRoot
$shotsDir = Join-Path $projRoot 'shots'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
New-Item -ItemType Directory -Force $shotsDir | Out-Null

$failed = 0
function Check([string]$name, [bool]$ok, [string]$detail) {
  if ($ok) { Write-Host "[PASS] $name  $detail" -ForegroundColor Green }
  else { Write-Host "[FAIL] $name  $detail" -ForegroundColor Red; $script:failed++ }
}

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

$mainHtmlPath = Join-Path $projRoot 'dist\Serenty_三合一专业课刷题.html'
$genHtmlPath = Join-Path $projRoot 'dist\Serenty_通用高校纯净版.html'
$mainHtmlUrl = 'file:///' + ($mainHtmlPath -replace '\\', '/')
$genHtmlUrl = 'file:///' + ($genHtmlPath -replace '\\', '/')

$proc = Start-Process -FilePath $chrome -ArgumentList @(
  '--headless=new', '--disable-gpu', "--remote-debugging-port=$cdpPort",
  "--user-data-dir=$userData", '--no-first-run', '--no-default-browser-check',
  '--window-size=1240,840', $mainHtmlUrl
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
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  Start-Sleep -Milliseconds 1000

  # S1: Single-file offline HTML (HRBUST 3 courses / 622 Qs + Generic Pure HTML 0 courses) boot directly into Today
  $s1a = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 600));
  const rt = window.__QUIZ_APP__.getState();
  const sum = (window.__EMBEDDED_COURSES__ || []).reduce((acc, c) => acc + c.questions.length, 0);
  return JSON.stringify({
    errs: window.__errs || [],
    ver: window.__APP_VERSION__,
    space: document.body.getAttribute('data-space'),
    courses: rt.coursesList.length,
    sum,
    hasTodayObj: !!(window.UQ && window.UQ.today),
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth
  });
})()
'@ | ConvertFrom-Json
  $null = Send-Cdp 'Page.navigate' @{ url = $genHtmlUrl }
  Start-Sleep -Milliseconds 900
  $s1b = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 400));
  const rt = window.__QUIZ_APP__.getState();
  return JSON.stringify({
    errs: window.__errs || [],
    ver: window.__APP_VERSION__,
    space: document.body.getAttribute('data-space'),
    defaultCampusMode: window.__DEFAULT_CAMPUS_MODE__,
    embeddedCount: (window.__EMBEDDED_COURSES__ || []).length
  });
})()
'@ | ConvertFrom-Json
  Check 'S1. Offline HTML boots cleanly into today (HRBUST 3 courses/622 Qs + Generic 0 courses)' ($s1a.errs.Count -eq 0 -and $s1a.ver -eq '3.2.0' -and $s1a.space -eq 'today' -and $s1a.courses -eq 3 -and $s1a.sum -eq 622 -and $s1a.hasTodayObj -and $s1a.sw -le $s1a.iw -and $s1b.errs.Count -eq 0 -and $s1b.ver -eq '3.2.0' -and $s1b.space -eq 'today' -and $s1b.defaultCampusMode -eq 'generic' -and $s1b.embeddedCount -eq 0) (($s1a | ConvertTo-Json -Compress) + ' ' + ($s1b | ConvertTo-Json -Compress))

  # S2: Version consistency across build.ps1, tauri.conf.json, Cargo.toml, build.gradle.kts, updater.js
  $buildTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'scripts\build.ps1'), $utf8NoBom)
  $tauriConf = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\tauri.conf.json'), $utf8NoBom) | ConvertFrom-Json
  $cargoTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\Cargo.toml'), $utf8NoBom)
  $gAppTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\build.gradle.kts'), $utf8NoBom)
  $updJsTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'src\core\updater.js'), $utf8NoBom)
  $verOk = ($buildTxt -match "window\.__APP_VERSION__ = '3\.2\.0';") `
    -and ($tauriConf.version -eq '3.2.0') `
    -and ($cargoTxt -match 'version\s*=\s*"3\.2\.0"') `
    -and ($gAppTxt -match 'versionName\s*=\s*"3\.2\.0"') `
    -and ($gAppTxt -match 'versionCode\s*=\s*14') `
    -and ($updJsTxt -match "'3\.2\.0'")
  Check 'S2. Version 3.2.0 & Android versionCode 14 consistent across all targets' $verOk ("tauri=$($tauriConf.version), gradleMatch=$($gAppTxt -match 'versionCode\s*=\s*14')")

  # S3: Apple / iPhone PWA cleanly removed & update mirror workflow present
  $noPwaDir = -not (Test-Path -LiteralPath (Join-Path $projRoot 'dist\pwa'))
  $noPwaZip = -not (Test-Path -LiteralPath (Join-Path $projRoot 'dist\Serenty_iPhone_PWA离线包.zip'))
  $noOldWf = -not (Test-Path -LiteralPath (Join-Path $projRoot '.github\workflows\deploy-iphone-pwa.yml'))
  $hasNewWf = Test-Path -LiteralPath (Join-Path $projRoot '.github\workflows\deploy-update-mirror.yml')
  $noPwaBranch = -not ($updJsTxt -match 'pwa_ready|notifyPwaWaiting|isPwaContext')
  Check 'S3. Apple PWA artifacts & branches removed, deploy-update-mirror.yml active' ($noPwaDir -and $noPwaZip -and $noOldWf -and $hasNewWf -and $noPwaBranch) ("noPwaDir=$noPwaDir, noPwaZip=$noPwaZip, noOldWf=$noOldWf, hasNewWf=$hasNewWf, noPwaBranch=$noPwaBranch")

  # S4: Simulated Windows Tauri 2 native bridge (jsDelivr .exe.bin + GitHub Pages fallback)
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
  const GH_PORTABLE_URL = 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v3.2.0/Serenty-Windows-Portable.exe';
  const MIRROR_PORTABLE_URL = 'https://ll5262769-cmd.github.io/serenty-quiz/updates/v3.2.0/Serenty-Windows-Portable.exe';
  const CDN_BASE = 'https://gcore.jsdelivr.net/gh/ll5262769-cmd/serenty-quiz@assets-v3.2.0/';
  const aiVault = { val: null };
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
        if (cmd === 'ai_vault_get') return aiVault.val;
        if (cmd === 'ai_vault_set') { aiVault.val = args.payload; return null; }
        if (cmd === 'ai_vault_clear') { aiVault.val = null; return null; }
        if (cmd === 'ai_http_request') return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'OK' } }] }), elapsedMs: 18, error: null };
        if (cmd === 'ai_stream_start') {
          const rid = args && args.req && args.req.reqId;
          setTimeout(() => window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__({ reqId: rid, type: 'sse', data: JSON.stringify({ choices: [{ delta: { content: '你好' } }] }), status: 200, message: '' }), 5);
          setTimeout(() => window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__({ reqId: rid, type: 'done', data: '', status: 200, message: '' }), 15);
          return true;
        }
        if (cmd === 'ai_stream_cancel') return true;
        if (cmd === 'update_get_info') return { platform: 'windows-tauri', currentVersion: '3.1.0', installMode: 'portable', canWriteSelfDir: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: GH_MANIFEST_URL };
        if (cmd === 'update_check') {
          const u = (args && args.manifestUrl) || '';
          const isMirror = u.indexOf('github.io') >= 0;
          if (!isMirror && !window.__MOCK_GH_UP__) throw new Error('error sending request for url (' + u + ')');
          return JSON.stringify({ schemaVersion: 1, tag: 'v3.2.0', version: '3.2.0', notes: '模拟更新测试', releaseUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/tag/v3.2.0', mirrors: [{ name: 'jsdelivr-gcore', provider: 'jsdelivr', baseUrl: CDN_BASE }], windows: { portable: { fileName: 'Serenty-Windows-Portable.exe', url: isMirror ? MIRROR_PORTABLE_URL : GH_PORTABLE_URL, sha256: 'A'.repeat(64), size: 12582912 } } });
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
  document.querySelector('[data-act="choose-data-dir"]').click();
  await new Promise(r => setTimeout(r, 200));
  const switchedTxt = document.getElementById('settings-body').innerText;
  const dirSwitched = switchedTxt.indexOf('G:\\Cloud\\SerentyData') >= 0;
  document.querySelector('[data-act="export-prog-json"]').click();
  await new Promise(r => setTimeout(r, 150));
  const saveCalled = window.__TAURI_CALLS__.includes('save_text_file');
  window.__QUIZ_APP__.getState().prefs.theme = 'dark';
  window.__QUIZ_APP__.applyTheme();
  await new Promise(r => setTimeout(r, 100));
  const themeCalled = window.__TAURI_CALLS__.includes('set_window_theme');
  const favHref = (document.getElementById('app-favicon') || {}).getAttribute ? (document.getElementById('app-favicon').getAttribute('href') || '') : '';
  const darkFavOk = document.documentElement.getAttribute('data-theme') === 'dark' && favHref.includes('%231E1D1B');
  const updChk = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const checkUrls = window.__TAURI_REQS__.filter(r => r.cmd === 'update_check').map(r => r.args && r.args.manifestUrl);
  const mirrorManifest = 'https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json';
  const mirrorChkOk = !!(updChk && updChk.status === 'available' && updChk.remoteVersion === '3.2.0' && updChk.usedMirror === true && updChk.manifestSource === mirrorManifest);
  const checkTriedBoth = checkUrls.length === 2 && checkUrls[0].indexOf('github.com') >= 0 && checkUrls[1] === mirrorManifest;
  const updStart = await window.__QUIZ_APP__.startAppUpdate();
  const hasAutoBak = window.__DUMP_KV_KEYS__().includes('meta/auto_pre_update_backup');
  const dlUrls1 = window.__TAURI_REQS__.filter(r => r.cmd === 'update_download_and_install').map(r => r.args && r.args.req && r.args.req.url);
  const cdnFirstOk = !!(updStart && updStart.status === 'restarting' && hasAutoBak && dlUrls1.length === 1 && dlUrls1[0].indexOf('gcore.jsdelivr.net') >= 0 && dlUrls1[0].endsWith('Serenty-Windows-Portable.exe.bin') && window.__TAURI_CALLS__.includes('update_download_and_install'));
  window.__MOCK_GH_UP__ = true;
  window.__MOCK_CDN_BLOCKED__ = true;
  const updChk2 = await window.__QUIZ_APP__.checkUpdates({ silent: false });
  const assets2 = (updChk2 && Array.isArray(updChk2.assetUrls)) ? updChk2.assetUrls : [];
  const primaryChkOk = !!(updChk2 && updChk2.status === 'available' && updChk2.usedMirror === false && assets2.length === 3 && assets2[0].indexOf('gcore.jsdelivr.net') >= 0 && assets2[0].endsWith('Serenty-Windows-Portable.exe.bin') && assets2[1].indexOf('github.com') >= 0 && assets2[2].indexOf('github.io') >= 0);
  const updStart2 = await window.__QUIZ_APP__.startAppUpdate();
  const dlUrls = window.__TAURI_REQS__.filter(r => r.cmd === 'update_download_and_install').map(r => r.args && r.args.req && r.args.req.url);
  const dlRetryOk = !!(updStart2 && updStart2.status === 'restarting' && dlUrls.length === 4 && dlUrls[1].indexOf('gcore.jsdelivr.net') >= 0 && dlUrls[1].endsWith('Serenty-Windows-Portable.exe.bin') && dlUrls[2].indexOf('github.com') >= 0 && dlUrls[3].indexOf('github.io') >= 0);
  const updOk = mirrorChkOk && checkTriedBoth && cdnFirstOk && primaryChkOk && dlRetryOk;
  // v3.2 native AI proxy & vault check
  const aiCapOk = !!(window.__QUIZ_BRIDGE__.capabilities && window.__QUIZ_BRIDGE__.capabilities.canAiProxy);
  await window.__QUIZ_BRIDGE__.aiVaultSet({ provider: 'deepseek', apiKey: 'sk-test-tauri-1234', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' });
  const av = await window.__QUIZ_BRIDGE__.aiVaultGet();
  const aiVaultOk = !!(av && av.apiKey === 'sk-test-tauri-1234');
  const aiHttpRes = await window.__QUIZ_BRIDGE__.aiHttpRequest({ url: 'https://api.deepseek.com/v1/chat/completions', method: 'POST', body: '{}' });
  let streamGot = '';
  const sh = window.UQ.aiClient.streamChat([{ role: 'user', content: 'hi' }], { config: { enabled: true, provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: 'sk-test-tauri-1234' }, onDelta: (_p, full) => { streamGot = full; } });
  const sr = await sh.promise;
  await window.__QUIZ_BRIDGE__.aiVaultClear();
  const avCleared = await window.__QUIZ_BRIDGE__.aiVaultGet();
  const aiOk = aiCapOk && aiVaultOk && !!(aiHttpRes && aiHttpRes.ok) && !!(sr && sr.ok && streamGot === '你好') && !avCleared;
  return JSON.stringify({ hasDirSection, noBuiltinRedundancy, dirSwitched, saveCalled, themeCalled, darkFavOk, updOk, mirrorChkOk, checkTriedBoth, cdnFirstOk, primaryChkOk, dlRetryOk, aiOk, aiCapOk, aiVaultOk, streamGot });
})()
'@ | ConvertFrom-Json
  Check 'S4. Tauri 2 bridge (backend, no builtin dup, dir, save, dual icon theme, native updater + native AI proxy/SSE/vault)' ($s4.hasDirSection -and $s4.noBuiltinRedundancy -and $s4.dirSwitched -and $s4.saveCalled -and $s4.themeCalled -and $s4.darkFavOk -and $s4.updOk -and $s4.aiOk) ($s4 | ConvertTo-Json -Compress)

  # S5: Simulated Android WebView bridge + back key + theme sync + updater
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
    aiVaultGet: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, window.__AND_AI_VAULT__ || null), 10),
    aiVaultSet: (reqId, payload) => { window.__AND_AI_VAULT__ = String(payload || ''); setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10); },
    aiVaultClear: (reqId) => { window.__AND_AI_VAULT__ = null; setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 10); },
    aiHttpRequest: (reqId) => setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'OK' } }] }), elapsedMs: 15, error: null })), 10),
    aiStreamStart: (reqId, reqJson) => {
      let rid = reqId;
      try { rid = JSON.parse(reqJson || '{}').reqId || reqId; } catch (e) {}
      setTimeout(() => window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__({ reqId: rid, type: 'sse', data: JSON.stringify({ choices: [{ delta: { content: '安卓流' } }] }), status: 200, message: '' }), 5);
      setTimeout(() => window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__({ reqId: rid, type: 'done', data: '', status: 200, message: '' }), 15);
      setTimeout(() => window.__ANDROID_BRIDGE_CB__(reqId, true, true), 18);
    },
    aiStreamCancel: () => {},
    updateGetInfo: () => JSON.stringify({ platform: 'android-webview', currentVersion: '3.1.0', versionCode: 13, certSha256: '11'.repeat(32), canInstallPackages: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/latest/download/update-manifest.json' }),
    updateCheck: (reqId, u) => setTimeout(() => {
      const url = String(u || '');
      window.__AND_UPDATE_CHECK_URLS__.push(url);
      if (url.indexOf('github.com') >= 0 && !window.__AND_GH_UP__) {
        window.__ANDROID_BRIDGE_CB__(reqId, false, '检查更新失败: error sending request for url (' + url + ')');
        return;
      }
      const isMirror = url.indexOf('github.io') >= 0;
      window.__ANDROID_BRIDGE_CB__(reqId, true, JSON.stringify({ schemaVersion: 1, tag: 'v3.2.0', version: '3.2.0', notes: 'Android update', mirrors: [{ name: 'jsdelivr-gcore', provider: 'jsdelivr', baseUrl: 'https://gcore.jsdelivr.net/gh/ll5262769-cmd/serenty-quiz@assets-v3.2.0/' }], android: { fileName: 'Serenty-Android.apk', url: isMirror ? 'https://ll5262769-cmd.github.io/serenty-quiz/updates/v3.2.0/Serenty-Android.apk' : 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v3.2.0/Serenty-Android.apk', sha256: 'B'.repeat(64), size: 3145728, versionCode: 14, certSha256: '22'.repeat(32) } }));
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
  const backClosedSplash = window.__QUIZ_APP__.handleBack();
  await new Promise(r => setTimeout(r, 350));
  window.__QUIZ_APP__.openModal('settings-modal');
  const txt = document.getElementById('settings-body').innerText;
  const isAndroidBackend = txt.indexOf('android-webview') >= 0;
  const backClosedModal = window.__QUIZ_APP__.handleBack();
  const backWhenIdle = window.__QUIZ_APP__.handleBack();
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
  const updDl = await window.__QUIZ_BRIDGE__.updateDownloadAndInstall({ url: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v3.2.0/Serenty-Android.apk', sha256: 'B'.repeat(64) });
  // v3.2 Android AI proxy + strict HTTPS rejection of loopback HTTP
  const aiCap = !!(window.__QUIZ_BRIDGE__.capabilities && window.__QUIZ_BRIDGE__.capabilities.canAiProxy);
  await window.__QUIZ_BRIDGE__.aiVaultSet({ provider: 'deepseek', apiKey: 'sk-and-9999', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' });
  const avAnd = await window.__QUIZ_BRIDGE__.aiVaultGet();
  const blockHttp = !window.UQ.aiClient.validateEndpoint('http://127.0.0.1:11434/v1').ok;
  let andStream = '';
  const shAnd = window.UQ.aiClient.streamChat([{ role: 'user', content: 'hi' }], { config: { enabled: true, provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: 'sk-and-9999' }, onDelta: (_p, full) => { andStream = full; } });
  const srAnd = await shAnd.promise;
  await window.__QUIZ_BRIDGE__.aiVaultClear();
  const aiAndOk = aiCap && !!(avAnd && avAnd.apiKey === 'sk-and-9999') && blockHttp && !!(srAnd && srAnd.ok && andStream === '安卓流');
  return JSON.stringify({ backClosedSplash, isAndroidBackend, backClosedModal, backWhenIdle, themeSynced, saved, campusCap, cHttpOk: !!(cHttp && cHttp.ok), cVaultOk: !!(cVault && cVault.username === '2026000001'), sigWarnOk, andCheckFallbackOk, andPrimaryOk, andRetryOk, updDlOk: !!(updDl && updDl.status === 'installing'), aiAndOk, blockHttp, andStream });
})()
'@; returnByValue = $true; awaitPromise = $true }
    $s5 = $s5Raw.result.value | ConvertFrom-Json
    Check 'S5. Android WebView bridge (backend, handleBack, theme, SAF, campus proxy, updater + AI proxy/HTTPS-only/SSE/vault)' ($s5.backClosedSplash -and $s5.isAndroidBackend -and $s5.backClosedModal -and (-not $s5.backWhenIdle) -and $s5.themeSynced -and $s5.saved -and $s5.campusCap -and $s5.cHttpOk -and $s5.cVaultOk -and $s5.sigWarnOk -and $s5.andCheckFallbackOk -and $s5.andPrimaryOk -and $s5.andRetryOk -and $s5.updDlOk -and $s5.aiAndOk) ($s5 | ConvertTo-Json -Compress)
  } finally {
    try { $aws.Dispose() } catch {}
    Stop-Process -Id $androidProc.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 200
    Remove-Item -Recurse -Force "${userData}_and" -ErrorAction SilentlyContinue
  }

  # S6: Static integrity of dual-platform shells, CI workflows, POSIX source ZIP & zero forbidden brands / legacy hex
  $mustFiles = @(
    'shells\desktop-tauri\src-tauri\Cargo.toml',
    'shells\desktop-tauri\src-tauri\build.rs',
    'shells\desktop-tauri\src-tauri\src\main.rs',
    'shells\desktop-tauri\src-tauri\src\lib.rs',
    'shells\desktop-tauri\src-tauri\src\ai.rs',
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
    'shells\android-webview\app\src\main\java\com\serenty\app\AiProxy.kt',
    'shells\android-webview\app\src\main\java\com\serenty\app\CampusProxy.kt',
    'shells\android-webview\app\src\main\java\com\serenty\app\UpdateManager.kt',
    'shells\android-webview\app\src\main\assets\www\index.html',
    'src\core\updater.js',
    'src\core\campus.js',
    'src\core\today.js',
    'src\core\grades.js',
    'src\core\course-builder.js',
    'src\core\ai-client.js',
    'src\core\hrbust-model.js',
    'src\core\typing-trail.js',
    '.github\workflows\build-three-platforms.yml',
    '.github\workflows\deploy-update-mirror.yml',
    'README_三端打包与使用指南.md'
  )
  $missing = @($mustFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $projRoot $_)) })
  $null = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\capabilities\default.json'), $utf8NoBom) | ConvertFrom-Json
  $ciTxt = [IO.File]::ReadAllText((Join-Path $projRoot '.github\workflows\build-three-platforms.yml'), $utf8NoBom)
  $deployYmlTxt = [IO.File]::ReadAllText((Join-Path $projRoot '.github\workflows\deploy-update-mirror.yml'), $utf8NoBom)
  $updRsTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\updater.rs'), $utf8NoBom)
  $updKtTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\UpdateManager.kt'), $utf8NoBom)
  $libRs = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\lib.rs'), $utf8NoBom)
  $mainKt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\MainActivity.kt'), $utf8NoBom)
  $quizKt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\QuizBridge.kt'), $utf8NoBom)
  $manXml = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\AndroidManifest.xml'), $utf8NoBom)
  $nscXml = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\res\xml\network_security_config.xml'), $utf8NoBom)

  $hasDirectUpdate = ($updJsTxt -match 'manifest\.mirrors') -and ($updJsTxt -match 'finish\(\{ manifest: m, source: candidate \}\)') `
    -and ($updJsTxt -match "mirrorName \+= '\.bin'") `
    -and ($updRsTxt -match 'jsdelivr\.net') -and ($updKtTxt -match 'jsdelivr\.net') `
    -and ($ciTxt -match 'ASSET_TAG="assets-\$\{TAG\}"') -and ($ciTxt -match 'basename "\$f"\)\.bin') `
    -and ($ciTxt -notmatch 'build-iphone-pwa') -and ($ciTxt -match 'deploy-update-mirror\.yml') `
    -and ($deployYmlTxt -match 'update-manifest\.json') -and ($deployYmlTxt -match 'updates/\$TAG') -and ($deployYmlTxt -match "'mirror'")
  $aiRsTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\ai.rs'), $utf8NoBom)
  $aiKtTxt = [IO.File]::ReadAllText((Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\AiProxy.kt'), $utf8NoBom)
  $securityOk = ($manXml -match 'REQUEST_INSTALL_PACKAGES') -and ($manXml -match 'FileProvider') `
    -and ($nscXml -match 'base-config cleartextTrafficPermitted="false"') `
    -and ($libRs -match 'campus::campus_http') -and ($libRs -match 'ai::ai_stream_start') `
    -and ($quizKt -match 'fun campusHttp') -and ($quizKt -match 'fun aiStreamStart') `
    -and ($aiRsTxt -match 'is_loopback_host') -and ($aiKtTxt -match 'equals\("https"') `
    -and ($mainKt -match 'serenty_prefs')

  $srcZip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path $projRoot 'dist\Serenty_源码与云端打包工程.zip'))
  $srcEntries = @($srcZip.Entries | ForEach-Object { $_.FullName })
  $srcZip.Dispose()
  $srcZipOk = ($srcEntries -contains '.github/workflows/build-three-platforms.yml') `
    -and ($srcEntries -contains '.github/workflows/deploy-update-mirror.yml') `
    -and ($srcEntries -contains 'src/core/today.js') `
    -and ($srcEntries -contains 'src/core/ai-client.js') `
    -and ($srcEntries -contains 'shells/desktop-tauri/src-tauri/src/ai.rs') `
    -and ($srcEntries -contains 'shells/android-webview/app/src/main/java/com/serenty/app/AiProxy.kt') `
    -and ($srcEntries -contains 'src/core/updater.js') `
    -and (-not ($srcEntries | Where-Object { $_ -match '\\' })) `
    -and (-not ($srcEntries | Where-Object { $_ -match '\.(zip|jks|keystore)$' }))

  $brandHits = 0
  foreach ($sp in @(
    $mainHtmlPath,
    $genHtmlPath,
    (Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\lib.rs'),
    (Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\ai.rs'),
    (Join-Path $projRoot 'shells\desktop-tauri\src-tauri\src\campus.rs'),
    (Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\MainActivity.kt'),
    (Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\AiProxy.kt'),
    (Join-Path $projRoot 'shells\android-webview\app\src\main\java\com\serenty\app\CampusProxy.kt')
  )) {
    $txt = [IO.File]::ReadAllText($sp, $utf8NoBom)
    $brandHits += ([regex]::Matches($txt, '(?i)\b(?:claude|anthropic)\b')).Count
  }

  $legacyHexHits = 0
  foreach ($lp in @(
    (Join-Path $projRoot 'src\ui\app.js'),
    (Join-Path $projRoot 'src\core\today.js'),
    (Join-Path $projRoot 'src\core\ai-client.js'),
    (Join-Path $projRoot 'src\core\particles.js'),
    (Join-Path $projRoot 'scripts\build.ps1'),
    (Join-Path $projRoot 'scripts\generate_icons.ps1')
  )) {
    $ltxt = [IO.File]::ReadAllText($lp, $utf8NoBom)
    $legacyHexHits += ([regex]::Matches($ltxt, '(?i)#(?:4285F4|EA4335|FBBC05|34A853)')).Count
  }

  Check 'S6. Dual-platform shells, CI mirror(.exe.bin+Pages), security redlines, POSIX src zip, zero brand & legacy hex' ($missing.Count -eq 0 -and $hasDirectUpdate -and $securityOk -and $srcZipOk -and $brandHits -eq 0 -and $legacyHexHits -eq 0) ("miss=$($missing.Count), directUpd=$hasDirectUpdate, security=$securityOk, srcZip=$srcZipOk($($srcEntries.Count)), brandHits=$brandHits, legacyHexHits=$legacyHexHits")

  Write-Host ("`n=== SHELLS SUMMARY: failed={0} ===" -f $failed)
  if ($failed -gt 0) { exit 1 }
} finally {
  try { $ws.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 300
  Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
}
