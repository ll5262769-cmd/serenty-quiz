$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$htmlPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist/Serenty_粒子动画预览版.html'
$outDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'shots'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 9253
$userData = Join-Path $env:TEMP ("serenty_prev_" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $userData, $outDir | Out-Null

$url = 'file:///' + ($htmlPath -replace '\\', '/')
$proc = Start-Process -FilePath $chrome -ArgumentList @(
  '--headless=new', '--disable-gpu', "--remote-debugging-port=$port",
  "--user-data-dir=$userData", '--no-first-run', '--no-default-browser-check',
  '--window-size=1440,900', $url
) -PassThru

$wsUrl = $null
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 250
  try {
    $tabs = Invoke-RestMethod "http://127.0.0.1:$port/json/list" -TimeoutSec 2
    $page = $tabs | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
    if ($page -and $page.webSocketDebuggerUrl) { $wsUrl = $page.webSocketDebuggerUrl; break }
  } catch {}
}
if (-not $wsUrl) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue; throw 'Failed to connect Chrome CDP' }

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
  if ($r.exceptionDetails) {
    throw "JS Exception: $($r.exceptionDetails.text) | $($r.exceptionDetails.exception.description)"
  }
  return $r.result.value
}

function Snap([string]$name) {
  $r = Send-Cdp 'Page.captureScreenshot' @{ format = 'png' }
  [IO.File]::WriteAllBytes((Join-Path $outDir $name), [Convert]::FromBase64String($r.data))
}

$failed = 0
function Check([string]$name, [bool]$ok, [string]$detail) {
  if ($ok) { Write-Host "[PASS] $name  $detail" -ForegroundColor Green }
  else { Write-Host "[FAIL] $name  $detail" -ForegroundColor Red; $script:failed++ }
}

try {
  $null = Send-Cdp 'Page.enable'
  $null = Send-Cdp 'Runtime.enable'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }

  # Wait ~1.85s so auto-played opening splash portrait is fully assembled & glint visible
  Start-Sleep -Milliseconds 1850
  $splashUp = Eval-Js "!!document.getElementById('serenty-splash-overlay')"
  Snap 'p1_splash_portrait_pc.png'

  # Test instant tap-to-skip
  $skipRes = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 700));
  return JSON.stringify({
    stillOpen: !!document.getElementById('serenty-splash-overlay'),
    errs: window.__errs || [],
    iw: window.innerWidth,
    sw: document.documentElement.scrollWidth
  });
})()
'@ | ConvertFrom-Json
  Check 'P1. Splash assembled + tap-to-skip closes cleanly' ($splashUp -and (-not $skipRes.stillOpen) -and $skipRes.errs.Count -eq 0 -and $skipRes.sw -le $skipRes.iw) ($skipRes | ConvertTo-Json -Compress)

  # Capture main preview page with answered card mid-dissolve
  $null = Eval-Js "window.__PREVIEW_API__.answerCorrect();"
  Start-Sleep -Milliseconds 180
  $null = Eval-Js "document.getElementById('demo-card').scrollIntoView({ block: 'center' }); window.__PREVIEW_API__.dissolveNow();"
  Start-Sleep -Milliseconds 170
  Snap 'p2_card_dissolve_pc.png'
  Start-Sleep -Milliseconds 700
  $nextIdx = Eval-Js "window.__PREVIEW_API__.getIdx()"
  Check 'P2. Correct burst + card dissolve advances question' ($nextIdx -eq 1) "idx=$nextIdx"

  # Capture Easter egg particle typography on PC
  $null = Eval-Js "window.__PREVIEW_API__.launchEgg();"
  Start-Sleep -Milliseconds 1950
  $eggUp = Eval-Js "!!document.getElementById('serenty-egg-overlay')"
  Snap 'p3_easter_egg_pc.png'
  # Simulate pointer sweep across particles
  $null = Eval-Js @'
(function(){
  const ov = document.getElementById('serenty-egg-overlay');
  if (ov) {
    for (let x = 360; x <= 1080; x += 60) {
      ov.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: 380, bubbles: true }));
    }
  }
})()
'@
  Check 'P3. PC Easter egg renders & pointer sweep ok' ($eggUp -and (Eval-Js "(window.__errs||[]).length === 0")) "eggUp=$eggUp"

  # Switch to Mobile 390x844 Dark mode + Easter egg two-line layout
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $null = Eval-Js "window.UQ.particles.closeActiveOverlay(); window.__PREVIEW_API__.setTheme('dark'); window.__PREVIEW_API__.launchEgg();"
  Start-Sleep -Milliseconds 1950
  Snap 'p4_easter_egg_mob390_dark.png'
  $mobOk = Eval-Js "document.documentElement.scrollWidth <= window.innerWidth"
  Check 'P4. Mobile 390 dark Easter egg zero overflow' $mobOk "ok=$mobOk"

  # Also check main preview mobile layout (after closing egg)
  $null = Eval-Js "window.UQ.particles.closeActiveOverlay(); window.__PREVIEW_API__.setTheme('light');"
  Start-Sleep -Milliseconds 250
  $mobMainOk = Eval-Js "document.documentElement.scrollWidth <= window.innerWidth"
  Snap 'p5_preview_main_mob390.png'
  Check 'P5. Mobile 390 main preview zero overflow' $mobMainOk "ok=$mobMainOk"

  # Check zero forbidden brand mentions
  $raw = [System.IO.File]::ReadAllText($htmlPath, [System.Text.UTF8Encoding]::new($false))
  $brandHits = ([regex]::Matches($raw, '(?i)\b(?:claude|anthropic)\b')).Count
  Check 'P6. Zero forbidden brand mentions' ($brandHits -eq 0) "hits=$brandHits"

  Write-Host ("`n=== PREVIEW SUMMARY: failed={0} ===" -f $failed)
  if ($failed -gt 0) { exit 1 }
} finally {
  try { $ws.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 300
  Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
}
