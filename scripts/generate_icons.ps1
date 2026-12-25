$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Add-Type -AssemblyName System.Drawing

$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'
$iconDir = Join-Path $projRoot 'assets\icons'
New-Item -ItemType Directory -Force $iconDir | Out-Null

# Prepare temporary HTML SVG renderer driven by Headless Chrome for ultra-clean vector quality
$tmpDir = Join-Path $env:TEMP ('serenty_dual_icons_' + [guid]::NewGuid().ToString('N'))
$userData = Join-Path $tmpDir 'chrome_profile'
$masterDir = Join-Path $tmpDir 'masters'
New-Item -ItemType Directory -Force $userData, $masterDir | Out-Null

$rendererHtml = @'
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0; padding: 0;
    width: 1024px; height: 1024px;
    overflow: hidden;
    background: transparent;
  }
  #stage { width: 1024px; height: 1024px; display: block; }
  #stage svg { width: 1024px; height: 1024px; display: block; }
</style>
</head>
<body>
<div id="stage"></div>
<script>
(function () {
  'use strict';
  const CX = 256, CY = 256, DEG = Math.PI / 180;
  function f(n) { return n.toFixed(2); }

  function taperedArcPath(cx, cy, r, startDeg, sweepDeg, wStart, wEnd, bulgeAmp, steps) {
    steps = steps || 108;
    const outer = [], inner = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = (startDeg + sweepDeg * t) * DEG;
      const w = wStart + (wEnd - wStart) * t + bulgeAmp * Math.sin(Math.PI * t);
      const hw = w * 0.5;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      outer.push([cx + (r + hw) * ca, cy + (r + hw) * sa]);
      inner.push([cx + (r - hw) * ca, cy + (r - hw) * sa]);
    }
    const hwEnd = wEnd * 0.5, hwStart = wStart * 0.5;
    const d = ['M', f(outer[0][0]), f(outer[0][1])];
    for (let i = 1; i <= steps; i++) d.push('L', f(outer[i][0]), f(outer[i][1]));
    d.push('A', f(hwEnd), f(hwEnd), '0', '0', '1', f(inner[steps][0]), f(inner[steps][1]));
    for (let i = steps - 1; i >= 0; i--) d.push('L', f(inner[i][0]), f(inner[i][1]));
    d.push('A', f(hwStart), f(hwStart), '0', '0', '1', f(outer[0][0]), f(outer[0][1]), 'Z');
    return d.join(' ');
  }

  function compassTicksSvg(r, anglesDeg, len, strokeColor, opacity, strokeW) {
    return anglesDeg.map(deg => {
      const a = deg * DEG;
      const r1 = r - len * 0.5, r2 = r + len * 0.5;
      return `<line x1="${f(CX + r1 * Math.cos(a))}" y1="${f(CY + r1 * Math.sin(a))}" x2="${f(CX + r2 * Math.cos(a))}" y2="${f(CY + r2 * Math.sin(a))}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" opacity="${opacity}"/>`;
    }).join('');
  }

  function phaseDotsSvg(points, color, opacity) {
    return points.map(pt => {
      const a = pt.deg * DEG;
      return `<circle cx="${f(CX + pt.r * Math.cos(a))}" cy="${f(CY + pt.r * Math.sin(a))}" r="${pt.size}" fill="${color}" opacity="${opacity}"/>`;
    }).join('');
  }

  const SCHEMES = {
    A: {
      bleedHex: '#F6F4EC',
      bg: {
        c0: '#FDFCF9', c1: '#F7F5EE', c2: '#ECE9DF',
        border: '#DDD7CB', borderOpacity: '0.95',
        sheen: 'rgba(255,255,255,0.65)', sheenOp: '0.45',
        glowColor: '#C96442', glowOpacity: '0.10'
      },
      guide: { color: '#2C2A27', opOuter: '0.10', opInner: '0.09', tickColor: '#5C5953', tickOp: '0.26', tickAngles: [90, 180, 270] },
      dots: { color: '#C96442', op: '0.45', pts: [{ r: 156, deg: -24, size: 3.0 }, { r: 108, deg: -8, size: 2.5 }] },
      core: {
        c0: '#494540', c1: '#262421', c2: '#141311',
        innerRing: '#D97757', innerRingOp: '0.52',
        halo: '#C96442', haloOp: '0.16',
        shadow: 'rgba(25,22,18,0.22)'
      },
      outerArc: { c0: '#7C766D', c1: '#433F3A', c2: '#1E1D1B' },
      innerMain: { c0: '#E58A68', c1: '#C96442', c2: '#AE4F30' },
      innerSub: { c0: '#998E80', c1: '#C96442', op0: '0.84', op1: '0.58' },
      sat: { c0: '#F09B7A', c1: '#C96442', c2: '#A34527', ring: '#C96442', ringOp: '0.38', glow: '#D97757', glowOp: '0.26' }
    },
    B: {
      bleedHex: '#1D1C1A',
      bg: {
        c0: '#312F2C', c1: '#201F1D', c2: '#131211',
        border: '#FFF6E8', borderOpacity: '0.16',
        sheen: 'rgba(255,244,230,0.34)', sheenOp: '0.22',
        glowColor: '#D97757', glowOpacity: '0.24'
      },
      guide: { color: '#F5F2EB', opOuter: '0.13', opInner: '0.11', tickColor: '#ECEAE4', tickOp: '0.28', tickAngles: [0, 90, 180, 270] },
      dots: { color: '#EAC07B', op: '0.60', pts: [{ r: 156, deg: -26, size: 3.0 }, { r: 108, deg: 136, size: 2.5 }] },
      core: {
        c0: '#F5B08E', c1: '#D97757', c2: '#9E4225',
        innerRing: '#F8DFB4', innerRingOp: '0.56',
        halo: '#D97757', haloOp: '0.38',
        shadow: 'rgba(0,0,0,0.45)'
      },
      outerArc: { c0: '#6F6A62', c1: '#C5C0B6', c2: '#F6F3EC' },
      innerMain: { c0: '#D97757', c1: '#E59B69', c2: '#F0CA87' },
      innerSub: { c0: '#ECEAE4', c1: '#C2BBB0', op0: '0.82', op1: '0.44' },
      sat: { c0: '#FFFDF7', c1: '#F2C97D', c2: '#D98E4B', ring: '#EAC07B', ringOp: '0.44', glow: '#F0C070', glowOp: '0.42' }
    }
  };

  function renderVariant(schemeKey, variant) {
    const scheme = SCHEMES[schemeKey];
    const b = scheme.bg;
    const uid = `sr_${schemeKey}_${variant}`;
    const minimal = variant === 'squircle_min';
    const isBleed = variant === 'bleed_ios' || variant === 'bleed_mask';
    const isRound = variant === 'round';

    const glyphScale = variant === 'bleed_ios' ? 0.88
      : variant === 'bleed_mask' ? 0.78
      : variant === 'round' ? 0.86
      : 1.0;

    const rOuter = 156, rInner = 108, rCore = 62;
    const satAng = -42 * DEG;
    const satX = CX + rOuter * Math.cos(satAng);
    const satY = CY + rOuter * Math.sin(satAng);

    const outerPath = taperedArcPath(CX, CY, rOuter, -12, 300, minimal ? 11.5 : 8.5, minimal ? 19 : 16, minimal ? 8 : 7.5, 108);
    const innerMainPath = taperedArcPath(CX, CY, rInner, 146, 186, minimal ? 12 : 9, minimal ? 18.5 : 15.5, minimal ? 6 : 5, 84);
    const innerSubPath = taperedArcPath(CX, CY, rInner, 16, 104, minimal ? 10.5 : 8.5, minimal ? 13.5 : 11.5, minimal ? 3.5 : 3.2, 48);

    const bgShape = isBleed
      ? `<rect x="0" y="0" width="512" height="512" fill="url(#${uid}_bg)"/>
         <rect x="0" y="0" width="512" height="512" fill="url(#${uid}_glow)"/>
         <rect x="0" y="0" width="512" height="512" fill="url(#${uid}_sheen)" opacity="${b.sheenOp}"/>`
      : isRound
      ? `<circle cx="256" cy="256" r="244" fill="url(#${uid}_bg)"/>
         <circle cx="256" cy="256" r="244" fill="url(#${uid}_glow)"/>
         <circle cx="256" cy="256" r="244" fill="url(#${uid}_sheen)" opacity="${b.sheenOp}"/>`
      : `<rect x="20" y="20" width="472" height="472" rx="108" fill="url(#${uid}_bg)"/>
         <rect x="20" y="20" width="472" height="472" rx="108" fill="url(#${uid}_glow)"/>
         <rect x="20" y="20" width="472" height="472" rx="108" fill="url(#${uid}_sheen)" opacity="${b.sheenOp}"/>`;

    const borderShape = isBleed ? ''
      : isRound
      ? `<circle cx="256" cy="256" r="242.5" fill="none" stroke="${b.border}" stroke-opacity="${b.borderOpacity}" stroke-width="2.5"/>`
      : `<rect x="21" y="21" width="470" height="470" rx="107" fill="none" stroke="${b.border}" stroke-opacity="${b.borderOpacity}" stroke-width="2.2"/>`;

    const guideLayer = minimal ? '' : `
      <g>
        <circle cx="${CX}" cy="${CY}" r="${rOuter}" fill="none" stroke="${scheme.guide.color}" stroke-width="1.5" opacity="${scheme.guide.opOuter}"/>
        <circle cx="${CX}" cy="${CY}" r="${rInner}" fill="none" stroke="${scheme.guide.color}" stroke-width="1.35" opacity="${scheme.guide.opInner}"/>
        ${compassTicksSvg(174, scheme.guide.tickAngles, 9, scheme.guide.tickColor, scheme.guide.tickOp, 1.8)}
        ${phaseDotsSvg(scheme.dots.pts, scheme.dots.color, scheme.dots.op)}
      </g>`;

    const clipDef = isRound
      ? `<clipPath id="${uid}_clip"><circle cx="256" cy="256" r="244"/></clipPath>`
      : '';

    const glyphInner = `
      ${guideLayer}
      <circle cx="${CX}" cy="${CY}" r="98" fill="url(#${uid}_coreHalo)"/>
      <circle cx="${f(satX)}" cy="${f(satY)}" r="54" fill="url(#${uid}_satGlow)"/>
      <path d="${outerPath}" fill="url(#${uid}_outer)"/>
      <path d="${innerMainPath}" fill="url(#${uid}_inMain)"/>
      <path d="${innerSubPath}" fill="url(#${uid}_inSub)"/>
      <circle cx="${f(satX)}" cy="${f(satY)}" r="33" fill="none" stroke="${scheme.sat.ring}" stroke-width="${minimal ? 3.2 : 2.2}" opacity="${scheme.sat.ringOp}"/>
      <g${minimal ? '' : ` filter="url(#${uid}_drop)"`}>
        <circle cx="${CX}" cy="${CY}" r="${rCore}" fill="url(#${uid}_core)"/>
        ${minimal ? '' : `<circle cx="${CX}" cy="${CY}" r="54" fill="none" stroke="${scheme.core.innerRing}" stroke-width="1.8" opacity="${scheme.core.innerRingOp}"/>`}
      </g>
      <circle cx="${f(satX)}" cy="${f(satY)}" r="${minimal ? 25 : 23}" fill="url(#${uid}_sat)"/>`;

    const wrappedGlyph = glyphScale === 1.0
      ? glyphInner
      : `<g transform="translate(${CX} ${CY}) scale(${glyphScale}) translate(${-CX} ${-CY})">${glyphInner}</g>`;

    const content = isRound ? `<g clip-path="url(#${uid}_clip)">${bgShape}${wrappedGlyph}</g>${borderShape}` : `${bgShape}${wrappedGlyph}${borderShape}`;

    return `<svg viewBox="0 0 512 512" width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${clipDef}
    <linearGradient id="${uid}_bg" x1="12%" y1="4%" x2="88%" y2="96%">
      <stop offset="0%" stop-color="${b.c0}"/>
      <stop offset="52%" stop-color="${b.c1}"/>
      <stop offset="100%" stop-color="${b.c2}"/>
    </linearGradient>
    <radialGradient id="${uid}_glow" cx="50%" cy="48%" r="52%">
      <stop offset="0%" stop-color="${b.glowColor}" stop-opacity="${b.glowOpacity}"/>
      <stop offset="68%" stop-color="${b.glowColor}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}_sheen" cx="28%" cy="6%" r="68%">
      <stop offset="0%" stop-color="${b.sheen}"/>
      <stop offset="55%" stop-color="${b.sheen}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${b.sheen}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}_coreHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${scheme.core.halo}" stop-opacity="${scheme.core.haloOp}"/>
      <stop offset="100%" stop-color="${scheme.core.halo}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}_core" cx="44%" cy="38%" r="64%" fx="38%" fy="34%">
      <stop offset="0%" stop-color="${scheme.core.c0}"/>
      <stop offset="52%" stop-color="${scheme.core.c1}"/>
      <stop offset="100%" stop-color="${scheme.core.c2}"/>
    </radialGradient>
    <linearGradient id="${uid}_outer" x1="18%" y1="82%" x2="84%" y2="18%">
      <stop offset="0%" stop-color="${scheme.outerArc.c0}"/>
      <stop offset="50%" stop-color="${scheme.outerArc.c1}"/>
      <stop offset="100%" stop-color="${scheme.outerArc.c2}"/>
    </linearGradient>
    <linearGradient id="${uid}_inMain" x1="12%" y1="68%" x2="88%" y2="28%">
      <stop offset="0%" stop-color="${scheme.innerMain.c0}"/>
      <stop offset="54%" stop-color="${scheme.innerMain.c1}"/>
      <stop offset="100%" stop-color="${scheme.innerMain.c2}"/>
    </linearGradient>
    <linearGradient id="${uid}_inSub" x1="12%" y1="78%" x2="90%" y2="30%">
      <stop offset="0%" stop-color="${scheme.innerSub.c1}" stop-opacity="${scheme.innerSub.op1}"/>
      <stop offset="100%" stop-color="${scheme.innerSub.c0}" stop-opacity="${scheme.innerSub.op0}"/>
    </linearGradient>
    <radialGradient id="${uid}_satGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${scheme.sat.glow}" stop-opacity="${scheme.sat.glowOp}"/>
      <stop offset="100%" stop-color="${scheme.sat.glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}_sat" cx="42%" cy="36%" r="64%" fx="36%" fy="32%">
      <stop offset="0%" stop-color="${scheme.sat.c0}"/>
      <stop offset="56%" stop-color="${scheme.sat.c1}"/>
      <stop offset="100%" stop-color="${scheme.sat.c2}"/>
    </radialGradient>
    <filter id="${uid}_drop" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="${scheme.core.shadow}"/>
    </filter>
  </defs>
  ${content}
</svg>`;
  }

  function buildAdaptiveFaviconSvg() {
    const outerPath = taperedArcPath(CX, CY, 162, -12, 296, 26, 36, 9, 32);
    const innerMainPath = taperedArcPath(CX, CY, 108, 146, 184, 24, 32, 6, 24);
    const innerSubPath = taperedArcPath(CX, CY, 108, 18, 100, 22, 26, 4, 16);
    const satAng = -42 * DEG;
    const satX = f(CX + 162 * Math.cos(satAng));
    const satY = f(CY + 162 * Math.sin(satAng));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>.bg{fill:#F6F4EC;stroke:#DDD7CB;stroke-width:12}.c{fill:#24221F}.o{fill:#383531}.i{fill:#C96442}.s{fill:#9A9083}.d{fill:#C96442}@media(prefers-color-scheme:dark){.bg{fill:#1E1D1B;stroke:#3F3C36}.c{fill:#D97757}.o{fill:#F2EFE8}.i{fill:#EAC07B}.s{fill:#A8A59D}.d{fill:#F2C97D}}</style><rect class="bg" x="18" y="18" width="476" height="476" rx="110"/><path class="o" d="${outerPath}"/><path class="i" d="${innerMainPath}"/><path class="s" d="${innerSubPath}" opacity="0.78"/><circle class="c" cx="256" cy="256" r="64"/><circle class="d" cx="${satX}" cy="${satY}" r="31"/></svg>`;
  }

  window.__RENDER_ICON__ = function (schemeKey, variant) {
    document.getElementById('stage').innerHTML = renderVariant(schemeKey, variant);
  };
  window.__GET_ADAPTIVE_FAVICON__ = buildAdaptiveFaviconSvg;
})();
</script>
</body>
</html>
'@

$rendererPath = Join-Path $tmpDir 'render.html'
[System.IO.File]::WriteAllText($rendererPath, $rendererHtml, $utf8NoBom)

function Save-ResizedPng([string]$srcPng, [int]$targetSize, [string]$outPath, [bool]$forceOpaque) {
  $srcImg = [System.Drawing.Bitmap]::FromFile($srcPng)
  $outBmp = New-Object System.Drawing.Bitmap($targetSize, $targetSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($outBmp)
  try {
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    if ($forceOpaque) {
      # Ensure no semi-transparent fringe at full-bleed borders
      $g.Clear($srcImg.GetPixel(4, 4))
    } else {
      $g.Clear([System.Drawing.Color]::Transparent)
    }
    $g.DrawImage($srcImg, 0, 0, $targetSize, $targetSize)
    if ($forceOpaque) {
      # Lock alpha to 255 across the entire canvas for iOS apple-touch-icon & maskable safety
      $rect = [System.Drawing.Rectangle]::new(0, 0, $targetSize, $targetSize)
      $bd = $outBmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      try {
        $bytes = New-Object byte[] ([Math]::Abs($bd.Stride) * $targetSize)
        [System.Runtime.InteropServices.Marshal]::Copy($bd.Scan0, $bytes, 0, $bytes.Length)
        for ($i = 3; $i -lt $bytes.Length; $i += 4) { $bytes[$i] = 255 }
        [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $bd.Scan0, $bytes.Length)
      } finally {
        $outBmp.UnlockBits($bd)
      }
    }
    $outBmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $g.Dispose()
    $outBmp.Dispose()
    $srcImg.Dispose()
  }
}

function Write-MultiSizeIco([string[]]$pngPaths, [int[]]$sizes, [string]$outIco) {
  $frames = New-Object System.Collections.Generic.List[byte[]]
  foreach ($p in $pngPaths) {
    $frames.Add([System.IO.File]::ReadAllBytes($p))
  }
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)
  try {
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$frames.Count)
    $offset = 6 + 16 * $frames.Count
    for ($i = 0; $i -lt $frames.Count; $i++) {
      $sz = $sizes[$i]
      $data = $frames[$i]
      $wb = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
      $bw.Write($wb)
      $bw.Write($wb)
      $bw.Write([byte]0)
      $bw.Write([byte]0)
      $bw.Write([uint16]1)
      $bw.Write([uint16]32)
      $bw.Write([uint32]$data.Length)
      $bw.Write([uint32]$offset)
      $offset += $data.Length
    }
    foreach ($data in $frames) { $bw.Write($data) }
    [System.IO.File]::WriteAllBytes($outIco, $ms.ToArray())
  } finally {
    $bw.Dispose()
    $ms.Dispose()
  }
}

# Allocate free loopback port for Headless Chrome CDP
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = $listener.LocalEndpoint.Port
$listener.Stop()

$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$rendererUrl = 'file:///' + ($rendererPath -replace '\\', '/')
$proc = Start-Process -FilePath $chrome -ArgumentList @(
  '--headless=new', '--disable-gpu', "--remote-debugging-port=$port",
  "--user-data-dir=$userData", '--no-first-run', '--no-default-browser-check',
  '--window-size=1024,1024', $rendererUrl
) -PassThru

$wsUrl = $null
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 200
  try {
    $tabs = Invoke-RestMethod "http://127.0.0.1:$port/json/list" -TimeoutSec 2
    $page = $tabs | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
    if ($page -and $page.webSocketDebuggerUrl) { $wsUrl = $page.webSocketDebuggerUrl; break }
  } catch {}
}
if (-not $wsUrl) {
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  throw 'Failed to connect Chrome CDP for icon generation'
}

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$null = $ws.ConnectAsync([Uri]$wsUrl, $ct).GetAwaiter().GetResult()
$script:cmdId = 0

function Send-Cdp([string]$method, [hashtable]$params = @{}) {
  $script:cmdId++
  $id = $script:cmdId
  $payload = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 12 -Compress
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
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1024; height = 1024; deviceScaleFactor = 1; mobile = $false }
  $null = Send-Cdp 'Emulation.setDefaultBackgroundColorOverride' @{ color = @{ r = 0; g = 0; b = 0; a = 0 } }
  Start-Sleep -Milliseconds 450

  # Save adaptive SVG favicon (Light=A, Dark=B via prefers-color-scheme)
  $adaptiveSvg = Eval-Js 'window.__GET_ADAPTIVE_FAVICON__()'
  [System.IO.File]::WriteAllText((Join-Path $iconDir 'favicon-adaptive.svg'), $adaptiveSvg, $utf8NoBom)

  # Render 10 master 1024x1024 PNGs (A & B x 5 variants)
  $masters = @{}
  foreach ($sk in @('A', 'B')) {
    foreach ($vt in @('squircle_full', 'squircle_min', 'bleed_ios', 'bleed_mask', 'round')) {
      $null = Eval-Js "window.__RENDER_ICON__('$sk', '$vt'); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"
      Start-Sleep -Milliseconds 120
      $shot = Send-Cdp 'Page.captureScreenshot' @{ format = 'png'; clip = @{ x = 0; y = 0; width = 1024; height = 1024; scale = 1 } }
      $mPath = Join-Path $masterDir "${sk}_${vt}.png"
      [IO.File]::WriteAllBytes($mPath, [Convert]::FromBase64String($shot.data))
      $masters["${sk}_${vt}"] = $mPath
    }
  }
  Write-Host 'Rendered 10 crisp 1024x1024 masters (A Light + B Dark).'
} finally {
  try { $ws.Dispose() } catch {}
  try { if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } } catch {}
}

try {
  # ===== Light Mode (Scheme A · Warm Paper Atlas) =====
  Save-ResizedPng $masters['A_bleed_ios']     180 (Join-Path $iconDir 'apple-touch-icon-180.png') $true
  Save-ResizedPng $masters['A_squircle_full'] 192 (Join-Path $iconDir 'icon-192.png') $false
  Save-ResizedPng $masters['A_squircle_full'] 512 (Join-Path $iconDir 'icon-512.png') $false
  Save-ResizedPng $masters['A_bleed_mask']    512 (Join-Path $iconDir 'icon-512-maskable.png') $true

  $tmpA16 = Join-Path $tmpDir 'a16.png'
  $tmpA48 = Join-Path $tmpDir 'a48.png'
  Save-ResizedPng $masters['A_squircle_min']   16 $tmpA16 $false
  Save-ResizedPng $masters['A_squircle_min']   32 (Join-Path $iconDir '32x32.png') $false
  Save-ResizedPng $masters['A_squircle_min']   48 $tmpA48 $false
  Save-ResizedPng $masters['A_squircle_full'] 128 (Join-Path $iconDir '128x128.png') $false
  Save-ResizedPng $masters['A_squircle_full'] 256 (Join-Path $iconDir '128x128@2x.png') $false
  Copy-Item -LiteralPath (Join-Path $iconDir 'icon-512.png') -Destination (Join-Path $iconDir 'icon.png') -Force
  Copy-Item -LiteralPath (Join-Path $iconDir '128x128.png')  -Destination (Join-Path $iconDir 'icon-light-128.png') -Force

  Write-MultiSizeIco @(
    $tmpA16,
    (Join-Path $iconDir '32x32.png'),
    $tmpA48,
    (Join-Path $iconDir '128x128@2x.png')
  ) @(16, 32, 48, 256) (Join-Path $iconDir 'icon.ico')

  foreach ($sz in @(48, 72, 96, 144, 192)) {
    $srcKey = if ($sz -le 48) { 'A_squircle_min' } else { 'A_squircle_full' }
    Save-ResizedPng $masters[$srcKey]    $sz (Join-Path $iconDir "android-$sz.png") $false
    Save-ResizedPng $masters['A_round']  $sz (Join-Path $iconDir "android-round-$sz.png") $false
  }

  # ===== Dark Mode (Scheme B · Obsidian Copper) =====
  Save-ResizedPng $masters['B_bleed_ios']     180 (Join-Path $iconDir 'apple-touch-icon-180-dark.png') $true
  Save-ResizedPng $masters['B_squircle_full'] 192 (Join-Path $iconDir 'icon-192-dark.png') $false
  Save-ResizedPng $masters['B_squircle_full'] 512 (Join-Path $iconDir 'icon-512-dark.png') $false
  Save-ResizedPng $masters['B_bleed_mask']    512 (Join-Path $iconDir 'icon-512-maskable-dark.png') $true

  $tmpB16 = Join-Path $tmpDir 'b16.png'
  $tmpB32 = Join-Path $tmpDir 'b32.png'
  $tmpB48 = Join-Path $tmpDir 'b48.png'
  $tmpB256 = Join-Path $tmpDir 'b256.png'
  Save-ResizedPng $masters['B_squircle_min']   16 $tmpB16 $false
  Save-ResizedPng $masters['B_squircle_min']   32 $tmpB32 $false
  Save-ResizedPng $masters['B_squircle_min']   48 $tmpB48 $false
  Save-ResizedPng $masters['B_squircle_full'] 128 (Join-Path $iconDir 'icon-dark-128.png') $false
  Save-ResizedPng $masters['B_squircle_full'] 256 $tmpB256 $false

  Write-MultiSizeIco @($tmpB16, $tmpB32, $tmpB48, $tmpB256) @(16, 32, 48, 256) (Join-Path $iconDir 'icon-dark.ico')

  foreach ($sz in @(48, 72, 96, 144, 192)) {
    $srcKey = if ($sz -le 48) { 'B_squircle_min' } else { 'B_squircle_full' }
    Save-ResizedPng $masters[$srcKey]    $sz (Join-Path $iconDir "android-dark-$sz.png") $false
    Save-ResizedPng $masters['B_round']  $sz (Join-Path $iconDir "android-dark-round-$sz.png") $false
  }

  # ===== Sync icons to Windows Tauri 2 =====
  $tauriIconDir = Join-Path $projRoot 'shells\desktop-tauri\src-tauri\icons'
  New-Item -ItemType Directory -Force $tauriIconDir | Out-Null
  foreach ($fn in @('32x32.png', '128x128.png', '128x128@2x.png', 'icon.png', 'icon.ico', 'icon-light-128.png', 'icon-dark-128.png')) {
    Copy-Item -LiteralPath (Join-Path $iconDir $fn) -Destination (Join-Path $tauriIconDir $fn) -Force
  }

  # ===== Sync icons to Android (Light mipmap-* + Night mipmap-night-*) =====
  $resDir = Join-Path $projRoot 'shells\android-webview\app\src\main\res'
  $densities = @(
    @{ d = 'mdpi';    sz = 48 },
    @{ d = 'hdpi';    sz = 72 },
    @{ d = 'xhdpi';   sz = 96 },
    @{ d = 'xxhdpi';  sz = 144 },
    @{ d = 'xxxhdpi'; sz = 192 }
  )
  foreach ($den in $densities) {
    $lightDir = Join-Path $resDir "mipmap-$($den.d)"
    $nightDir = Join-Path $resDir "mipmap-night-$($den.d)"
    New-Item -ItemType Directory -Force $lightDir, $nightDir | Out-Null
    Copy-Item -LiteralPath (Join-Path $iconDir "android-$($den.sz).png")            -Destination (Join-Path $lightDir 'ic_launcher.png') -Force
    Copy-Item -LiteralPath (Join-Path $iconDir "android-round-$($den.sz).png")      -Destination (Join-Path $lightDir 'ic_launcher_round.png') -Force
    Copy-Item -LiteralPath (Join-Path $iconDir "android-dark-$($den.sz).png")       -Destination (Join-Path $nightDir 'ic_launcher.png') -Force
    Copy-Item -LiteralPath (Join-Path $iconDir "android-dark-round-$($den.sz).png") -Destination (Join-Path $nightDir 'ic_launcher_round.png') -Force
  }

  Get-ChildItem -LiteralPath $iconDir | Select-Object Name, Length | Format-Table -AutoSize
  Write-Output 'DUAL-THEME ICONS (A Light + B Dark) GENERATED & SYNCED OK!'
} finally {
  Start-Sleep -Milliseconds 250
  try { Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue } catch {}
}
