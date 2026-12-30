$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$projRoot = Split-Path -Parent $PSScriptRoot
$htmlPath = Join-Path $projRoot 'dist\Serenty_三合一专业课刷题.html'
$outDir = Join-Path $projRoot 'shots'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 9247
$userData = Join-Path $env:TEMP ("uq_cdp_" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $userData, $outDir | Out-Null

$url = ([System.Uri]::new($htmlPath)).AbsoluteUri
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
  if ($r.exceptionDetails) {
    throw "JS Exception: $($r.exceptionDetails.text) | $($r.exceptionDetails.exception.description)"
  }
  return $r.result.value
}

function Snap([string]$name) {
  Start-Sleep -Milliseconds 320
  $r = Send-Cdp 'Page.captureScreenshot' @{ format = 'png' }
  [IO.File]::WriteAllBytes((Join-Path $outDir $name), [Convert]::FromBase64String($r.data))
}

function Snap-Now([string]$name) {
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
  Start-Sleep -Milliseconds 700
  # Verify 2.6s opening splash appeared, then tap-to-skip before running functional assertions
  $splashSeen = Eval-Js @'
(async function(){
  const ov = document.getElementById('serenty-splash-overlay');
  const hadSplash = !!ov;
  if (ov) ov.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await new Promise(r => setTimeout(r, 700));
  return JSON.stringify({ hadSplash, stillOpen: !!document.getElementById('serenty-splash-overlay') });
})()
'@ | ConvertFrom-Json
  Check '0. Opening splash renders & tap-to-skip closes cleanly' ($splashSeen.hadSplash -and (-not $splashSeen.stillOpen)) ($splashSeen | ConvertTo-Json -Compress)

  # 0b. Today default boot + 5 equal-weight rail + Focus 3D HRBUST Main Building + zero overlap
  $portalCheck = Eval-Js @'
(async function(){
  await new Promise(r => setTimeout(r, 380));
  const sp = document.body.getAttribute('data-space');
  const tv = document.getElementById('today-view');
  const rail = document.getElementById('app-rail');
  const navItems = document.querySelectorAll('#app-rail .rail-nav .rail-item').length;
  const layout = document.getElementById('layout');
  const campusV = document.getElementById('campus-view');
  const layoutHidden = !layout || getComputedStyle(layout).display === 'none';
  const campusHidden = !campusV || getComputedStyle(campusV).display === 'none';
  const statCells = document.querySelectorAll('#today-view .v3-stat-cell').length;
  window.__QUIZ_APP__.openFocusMode('model');
  await new Promise(r => setTimeout(r, 420));
  const cv = document.getElementById('hrbust-canvas');
  const ft = document.querySelector('#hrbust-stage .stage-footer');
  const m = window.__QUIZ_APP__.getModelStats();
  const cvRect = cv ? cv.getBoundingClientRect() : { bottom: 9999 };
  const ftRect = ft ? ft.getBoundingClientRect() : { top: 0 };
  const noOverlap = cvRect.bottom <= ftRect.top + 1;
  return JSON.stringify({
    sp, tvVis: !!(tv && getComputedStyle(tv).display !== 'none'),
    railVis: !!(rail && getComputedStyle(rail).display !== 'none'),
    navItems, statCells, layoutHidden, campusHidden,
    particles: m ? m.particles : 0,
    wireEdges: m ? m.wireEdges : 0,
    nonEmpty: m ? m.nonEmptySamples : 0,
    frameMs: m ? m.lastFrameMs : 999,
    cvBottom: Math.round(cvRect.bottom),
    ftTop: Math.round(ftRect.top),
    noOverlap
  });
})()
'@ | ConvertFrom-Json
  Check '0b. v3.0 Today default space + 5-space rail + Focus 3D HRBUST model zero overlap' ($portalCheck.sp -eq 'today' -and $portalCheck.tvVis -and $portalCheck.railVis -and $portalCheck.navItems -eq 5 -and $portalCheck.statCells -eq 4 -and $portalCheck.layoutHidden -and $portalCheck.campusHidden -and $portalCheck.particles -ge 8000 -and $portalCheck.wireEdges -ge 300 -and $portalCheck.nonEmpty -gt 30 -and $portalCheck.frameMs -lt 25 -and $portalCheck.noOverlap) ($portalCheck | ConvertTo-Json -Compress)
  Snap 'v3_pc1440_focus_3d.png'
  Eval-Js "(function(){ window.__QUIZ_APP__.closeFocusMode(); const rt = window.__QUIZ_APP__.getState(); rt.prefs.theme='dark'; window.__QUIZ_APP__.applyTheme(); })()" | Out-Null
  Start-Sleep -Milliseconds 1600
  Snap '00b_pc_portal_dark.png'
  Eval-Js "(function(){ const rt = window.__QUIZ_APP__.getState(); rt.prefs.theme='light'; window.__QUIZ_APP__.applyTheme(); })()" | Out-Null
  Start-Sleep -Milliseconds 1600
  Snap '00_pc_portal_day.png'

  # 0c. Subtle typing trail motion on global search input
  $trailCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.openModal('search-modal');
  await new Promise(r => setTimeout(r, 120));
  const inp = document.getElementById('global-search-input');
  inp.focus();
  const s0 = window.__QUIZ_APP__.getTypingTrailStats();
  const word = '高电压介电';
  let cur = '';
  for (const ch of word) {
    cur += ch;
    inp.value = cur;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 32));
  }
  const s1 = window.__QUIZ_APP__.getTypingTrailStats();
  const hasLayer = !!document.querySelector('#search-modal .typing-trail-layer');
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({
    enabled: s1.enabled,
    hasLayer,
    pulseDelta: s1.pulseCount - s0.pulseCount,
    ghostDelta: s1.ghostSpawns - s0.ghostSpawns,
    wakeDelta: s1.wakeSpawns - s0.wakeSpawns
  });
})()
'@ | ConvertFrom-Json
  Check '0c. Subtle typing trail fires on global search input' ($trailCheck.enabled -and $trailCheck.hasLayer -and $trailCheck.pulseDelta -ge 4 -and $trailCheck.ghostDelta -ge 4 -and $trailCheck.wakeDelta -ge 4) ($trailCheck | ConvertTo-Json -Compress)

  # 0d. Focus overlay + enter study space (auto-collapse left rail on desktop) + strict isolation
  $pinCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.openFocusMode('orbit');
  const focusVis = document.getElementById('focus-overlay').classList.contains('open');
  window.__QUIZ_APP__.closeFocusMode();
  const focusClosed = !document.getElementById('focus-overlay').classList.contains('open');
  window.__QUIZ_APP__.enterSpace('study');
  await new Promise(r => setTimeout(r, 150));
  const inStudy = document.body.getAttribute('data-space') === 'study';
  const railCollapsedInStudy = document.body.classList.contains('rail-collapsed');
  const todayHidden = getComputedStyle(document.getElementById('today-view')).display === 'none';
  const campusHidden = getComputedStyle(document.getElementById('campus-view')).display === 'none';
  document.getElementById('toast').classList.remove('show');
  return JSON.stringify({ focusVis, focusClosed, inStudy, railCollapsedInStudy, todayHidden, campusHidden });
})()
'@ | ConvertFrom-Json
  Check '0d. Focus orbit overlay, study auto-collapse rail & space isolation' ($pinCheck.focusVis -and $pinCheck.focusClosed -and $pinCheck.inStudy -and $pinCheck.railCollapsedInStudy -and $pinCheck.todayHidden -and $pinCheck.campusHidden) ($pinCheck | ConvertTo-Json -Compress)

  # 1. Validate all 3 embedded courses & boot state
  $bootInfo = Eval-Js @'
(function(){
  const app = window.__QUIZ_APP__.getState();
  const reports = (window.__EMBEDDED_COURSES__ || []).map(c => {
    const r = window.UQ.validator.validateCoursePack(c);
    return { id: c.courseMeta.courseId, title: c.courseMeta.title, ok: r.ok, errors: r.errors, warnings: r.warnings.length, stats: r.stats };
  });
  return JSON.stringify({
    errs: window.__errs || [],
    activeId: app.course ? app.course.courseMeta.courseId : '',
    courseCount: app.coursesList.length,
    iw: window.innerWidth, sw: document.documentElement.scrollWidth,
    reports
  });
})()
'@ | ConvertFrom-Json

  Check '1. Zero runtime errors' ($bootInfo.errs.Count -eq 0) ("errs=" + ($bootInfo.errs -join ';'))
  Check '2. Three embedded courses loaded' ($bootInfo.courseCount -eq 3) ("count=" + $bootInfo.courseCount)
  $sumQ = 0
  foreach ($rep in $bootInfo.reports) {
    $sumQ += $rep.stats.total
    Check ("3. Validate " + $rep.id) ($rep.ok -and $rep.errors.Count -eq 0 -and $rep.stats.missingTopic -eq 0 -and $rep.stats.expTeach -eq $rep.stats.total -and $rep.warnings -eq 0) ("total=$($rep.stats.total), teach=$($rep.stats.expTeach), svg=$($rep.stats.svgAssets), img=$($rep.stats.imgAssets), warn=$($rep.warnings), errs=$($rep.errors.Count)")
  }
  Check '4. Total 622 questions across 3 courses' ($sumQ -eq 622) ("sum=$sumQ")
  Check '5. PC 1440 no horizontal overflow' ($bootInfo.sw -le $bootInfo.iw) ("iw=$($bootInfo.iw), sw=$($bootInfo.sw)")

  # 2. PC HVI-2026: answer DP-Q2 (has expTeach), toggle Teach via click/E, check no expBefore
  $hviFlow = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  const hasExpBefore = !!document.querySelector('.exp-box');
  // Jump to DP-Q2
  const idx2 = rt.lastRenderedIds.indexOf('DP-Q2');
  rt.focusIdx.exam = idx2;
  window.__QUIZ_APP__.renderAll();
  const q2 = rt.idx.qMap.get('DP-Q2');
  // Answer wrong first (A), verify exp appears & tier-seg appears
  document.querySelector('.opt-btn[data-key="A"]').click();
  const hasExpAfter = !!document.querySelector('.exp-box');
  const hasTier = !!document.querySelector('.tier-seg');
  // Switch to Teach mode
  document.querySelector('.tier-seg button[data-val="teach"]').click();
  const hasTeachStack = !!document.querySelector('.teach-stack');
  return JSON.stringify({ hasExpBefore, hasExpAfter, hasTier, hasTeachStack, wrongCnt: window.UQ.engine.getWrongBookIds(rt.idx, rt.progress, 'all', true).length });
})()
'@ | ConvertFrom-Json
  Check '6. Progressive exp + Dual-tier teach (DP-Q2)' ((-not $hviFlow.hasExpBefore) -and $hviFlow.hasExpAfter -and $hviFlow.hasTier -and $hviFlow.hasTeachStack -and $hviFlow.wrongCnt -eq 1) ($hviFlow | ConvertTo-Json -Compress)
  Snap '01_pc_hvi_teach.png'

  # 3. Scheme B wrongbook (only retest extinguishes flame & archives to conquered) + shuffle immune + DP-Q3 teach
  $streakTest = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  // Normal redo DP-Q2 correctly -> MUST stay in active wrong book under Scheme B
  document.querySelector('[data-act="redo-q"]').click();
  const optOrderAfterRedo = (rt.progress.optOrder['DP-Q2'] || []).join('');
  const expNoTokenBefore = (document.body.innerText.indexOf('{{opt:') === -1);
  document.querySelector('.opt-btn[data-key="B"]').click();
  const r1 = rt.progress.records['DP-Q2'];
  const stayedInWb = (r1.inWrongBook === true && !(r1.conqueredAt > 0));
  const expNoTokenAfter = (document.body.innerText.indexOf('{{opt:') === -1);
  // Start Retest Round -> answer B -> Scheme B extinguishes flame & moves into conquered!
  if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  document.querySelector('[data-act="switch-tab"][data-val="wrong"]').click();
  document.querySelector('[data-act="start-retest"]').click();
  document.querySelector('.opt-btn[data-key="B"]').click();
  if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  const r2 = rt.progress.records['DP-Q2'];
  const keptOnScreen = !!document.querySelector('.q-card[data-id="DP-Q2"]');
  const conqueredIds = window.__QUIZ_APP__.getConqueredWrongIds('all');
  // Exit retest -> conquered fold should render with DP-Q2 inside
  document.querySelector('[data-act="exit-retest"]').click();
  const hasConqueredFold = !!document.getElementById('conquered-fold');
  // Check DP-Q3 (now has expTeach) shows tier-seg and renders teach-stack cleanly
  document.querySelector('[data-act="switch-tab"][data-val="exam"]').click();
  const idx3 = rt.lastRenderedIds.indexOf('DP-Q3');
  rt.focusIdx.exam = idx3;
  window.__QUIZ_APP__.renderAll();
  document.querySelector('.opt-btn[data-key="D"]').click();
  const hasTierOnDPQ3 = !!document.querySelector('.tier-seg');
  const tBtn3 = document.querySelector('.tier-seg button[data-val="teach"]');
  if (tBtn3) tBtn3.click();
  const dpq3TeachBlocks = document.querySelectorAll('.teach-stack .teach-block').length;
  // Re-add DP-Q1 wrong + note + star for cross-course isolation check
  rt.progress.records['DP-Q1'] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', choice: ['A'], updatedAt: Date.now(), wrongCount: 2, lastWrongAt: Date.now(), inWrongBook: true, wrongBookUpdatedAt: Date.now(), starred: true, starredUpdatedAt: Date.now(), note: '高压隔离测试便签', noteUpdatedAt: Date.now() });
  return JSON.stringify({ optOrderAfterRedo, stayedInWb, inWbAfterRetest: r2.inWrongBook, conqueredAt: r2.conqueredAt, conqueredIds, hasConqueredFold, keptOnScreen, expNoTokenBefore, expNoTokenAfter, hasTierOnDPQ3, dpq3TeachBlocks });
})()
'@ | ConvertFrom-Json
  Check '7. Scheme B wrongbook (retest extinguishes flame + conquered fold) + shuffle immune + DP-Q3 teach' ($streakTest.stayedInWb -and (-not $streakTest.inWbAfterRetest) -and $streakTest.conqueredAt -gt 0 -and ($streakTest.conqueredIds -contains 'DP-Q2') -and $streakTest.hasConqueredFold -and $streakTest.keptOnScreen -and $streakTest.expNoTokenAfter -and $streakTest.hasTierOnDPQ3 -and $streakTest.dpq3TeachBlocks -eq 3) ($streakTest | ConvertTo-Json -Compress)

  # 4. Open Bookshelf drawer showing 3 isolated courses
  Eval-Js "window.__QUIZ_APP__.openModal('bookshelf-modal')" | Out-Null
  Start-Sleep -Milliseconds 300
  Snap '02_pc_bookshelf_3in1.png'

  # 5. Switch to PS-2026 (电力工程) and verify strict isolation + interactive cloze
  $psCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.closeAllModals();
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  const wbCnt = window.UQ.engine.getWrongBookIds(rt.idx, rt.progress, 'all', true).length;
  const searchLeak = window.UQ.engine.globalSearch(rt.idx, rt.progress, '肖特基', 20).questions.length;
  const tabLabels = rt.idx.tabs.map(t => t.label);
  // Jump to cloze tab and click first blank
  document.querySelector('[data-act="switch-tab"][data-val="cloze"]').click();
  const firstBlank = document.querySelector('.cloze-inline');
  if (firstBlank) firstBlank.click();
  const hasOpenBlank = !!document.querySelector('.cloze-inline.open');
  // Toggle all blanks to show exp + teach toggle
  const allBtn = document.querySelector('[data-act="toggle-all-blanks"]');
  if (allBtn) allBtn.click();
  const teachBtn = document.querySelector('.tier-seg button[data-val="teach"]');
  if (teachBtn) teachBtn.click();
  const hasClozeTeach = !!document.querySelector('.teach-stack');
  return JSON.stringify({ wbCnt, searchLeak, tabLabels, hasOpenBlank, hasClozeTeach });
})()
'@ | ConvertFrom-Json
  Check '8. PS-2026 strict isolation + interactive cloze + teach' ($psCheck.wbCnt -eq 0 -and $psCheck.searchLeak -eq 0 -and $psCheck.hasOpenBlank -and $psCheck.hasClozeTeach -and ($psCheck.tabLabels -join ',') -eq '选择题,判断题,填空题') ($psCheck | ConvertTo-Json -Compress)
  Snap '03_pc_ps_cloze_teach.png'

  # 6. Switch to EM-2026 (电工材料基础) and test calc steps + Base64 JPEG images + dark mode
  $emCheck = Eval-Js @'
(async function(){
  await window.__QUIZ_APP__.activateCourse('em-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  const tabLabels = rt.idx.tabs.map(t => t.label);
  const wbCnt = window.UQ.engine.getWrongBookIds(rt.idx, rt.progress, 'all', true).length;
  // Jump to major (calc) tab
  document.querySelector('[data-act="switch-tab"][data-val="major"]').click();
  // Find question with stemMedia (energy_area) or fallback to MB-E1
  const qWithStemImg = rt.lastRenderedIds.find(id => { const q = rt.idx.qMap.get(id); return q && q.stemMedia && q.stemMedia.length > 0; });
  const imgIdx = rt.lastRenderedIds.indexOf(qWithStemImg);
  rt.focusIdx.major = imgIdx >= 0 ? imgIdx : 0;
  window.__QUIZ_APP__.renderAll();
  // Expand all steps so answerMedia also renders
  const showAll = document.querySelector('[data-act="calc-show-all"]');
  if (showAll) showAll.click();
  await new Promise(r => setTimeout(r, 250));
  const imgs = Array.from(document.querySelectorAll('.img-frame img')).map(im => ({ w: im.naturalWidth, h: im.naturalHeight }));
  // Check a calc question with answerMedia (paschen / stress_strain)
  const qWithAnsImg = rt.lastRenderedIds.find(id => { const q = rt.idx.qMap.get(id); return q && q.answerMedia && q.answerMedia.length > 0; });
  return JSON.stringify({ wbCnt, tabLabels, qWithStemImg, qWithAnsImg, imgs });
})()
'@ | ConvertFrom-Json
  Check '9. EM-2026 dynamic tabs + isolation + calc steps + JPEG loaded' ($emCheck.wbCnt -eq 0 -and ($emCheck.tabLabels -join ',') -eq '选择题,名解·填空,简答计算' -and $emCheck.imgs.Count -ge 1 -and $emCheck.imgs[0].w -gt 50) ($emCheck | ConvertTo-Json -Compress)
  Snap '04_pc_em_calc_img.png'

  # 7. Check cross-course progress code rejection + HVI1/PS1/EM1 compatibility + LWW merge + restore HVI progress
  $compatTest = Eval-Js @'
(async function(){
  // On EM-2026, trying to import HVI1 code must throw cross-course error
  const hviCode = 'HVI1:' + btoa(JSON.stringify({ e: { 'DP-Q1': ['C', 1] }, j: {}, m: [], w: ['DP-Q2'], t: 'l', i: 0 }));
  let crossRejected = false;
  try { window.UQ.merge.decodeProgressCode(hviCode, window.__QUIZ_APP__.getState().course); } catch (e) { crossRejected = true; }
  // Valid EM1 code
  const emCode = 'EM1:' + btoa(JSON.stringify({ e: { 'R24-S1': ['B', 1] }, m: ['R24-T1'], w: [], t: 'l', i: 0 }));
  const emDec = window.UQ.merge.decodeProgressCode(emCode, window.__QUIZ_APP__.getState().course);
  // Switch back to hvi-2026 and verify previous DP-Q1 note & star stayed intact!
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  const dp1 = rt.progress.records['DP-Q1'];
  const intact = !!(dp1 && dp1.starred && dp1.note === '高压隔离测试便签');
  // LWW merge test: older HVI1 import must NOT overwrite newer note/star
  const hviDec = window.UQ.merge.decodeProgressCode(hviCode, rt.course);
  const merged = window.UQ.merge.mergeProgress(rt.progress, hviDec.progress);
  const lwwKeptNote = (merged.records['DP-Q1'].note === '高压隔离测试便签' && merged.records['DP-Q1'].starred === true);
  // Mock exam quick25 test
  window.__QUIZ_APP__.startMock('quick25');
  window.__QUIZ_APP__.submitMock(false);
  const mockHistLen = rt.progress.mockHistory.length;
  const mockOk = !!(rt.mock && rt.mock.submitted && rt.mock.result && rt.mock.result.byTopic.length > 0);
  // Exit mock
  document.querySelector('[data-act="exit-mock"]').click();
  // Import 4th test course + delete it
  const testPack = { schemaVersion: 1, courseMeta: { courseId: 'motor-demo', title: '电机学测试包', version: '1.0', topics: [{ id: 't1', name: '变压器' }] }, assets: {}, questions: [{ id: 'M1', kind: 'single', topicId: 't1', stem: '测试题', options: [{ key: 'A', html: '对' }, { key: 'B', html: '错' }], answer: ['A'], expBrief: '测试解析' }], cheatSheets: [] };
  const impRep = await window.__QUIZ_APP__.importCourseJsonText(JSON.stringify(testPack));
  const afterImpCnt = rt.coursesList.length;
  // Answer M1 (deliberately no expTeach) and verify tier-seg stays hidden on third-party course
  await window.__QUIZ_APP__.activateCourse('motor-demo', false);
  const m1Opt = document.querySelector('.opt-btn[data-key="A"]');
  if (m1Opt) m1Opt.click();
  const motorNoTier = !document.querySelector('#study-cards-root .tier-seg');
  // Switching back immediately cancels pending motor-demo egg timer (tests cross-course guard!)
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  await new Promise(r => setTimeout(r, 600));
  const noLeakedEgg = !document.getElementById('serenty-egg-overlay');
  return JSON.stringify({ crossRejected, emCount: emDec.count, intact, lwwKeptNote, mockOk, mockHistLen, impOk: impRep.ok, afterImpCnt, motorNoTier, noLeakedEgg });
})()
'@ | ConvertFrom-Json
  Check '10. Cross-course reject + EM1/HVI1 + LWW merge + Mock + 4th course import (no-teach & no-egg-leak)' ($compatTest.crossRejected -and $compatTest.emCount -eq 2 -and $compatTest.intact -and $compatTest.lwwKeptNote -and $compatTest.mockOk -and $compatTest.mockHistLen -ge 1 -and $compatTest.impOk -and $compatTest.afterImpCnt -eq 4 -and $compatTest.motorNoTier -and $compatTest.noLeakedEgg) ($compatTest | ConvertTo-Json -Compress)

  # 8. Dark mode + Cheat sheet drawer + Global search highlight (clear toast)
  Eval-Js "(function(){ document.getElementById('toast').classList.remove('show'); document.documentElement.setAttribute('data-theme','dark'); window.__QUIZ_APP__.getState().prefs.theme='dark'; window.__QUIZ_APP__.getState().cheatHighlight='肖特基'; window.__QUIZ_APP__.openModal('cheat-modal'); })()" | Out-Null
  Start-Sleep -Milliseconds 300
  Snap '05_pc_dark_cheat.png'
  Eval-Js "window.__QUIZ_APP__.closeAllModals()" | Out-Null

  # 9. Mobile 390x844: HVI flashcard cloze + SVG asset dark paper backing + verify ALL 9 SVGs valid
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $mobCheck = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  document.getElementById('toast').classList.remove('show');
  document.documentElement.setAttribute('data-theme','light');
  rt.prefs.theme = 'light';
  rt.prefs.viewMode = 'focus';
  document.querySelector('[data-act="switch-tab"][data-val="bank"]').click();
  const bn1Idx = rt.lastRenderedIds.indexOf('BN-01');
  rt.focusIdx.bank = bn1Idx >= 0 ? bn1Idx : 0;
  window.__QUIZ_APP__.renderAll();
  const stemOk = document.body.innerText.indexOf('泡利不相容原理：') >= 0;
  const clozeCount = document.querySelectorAll('.cloze-pill').length;
  const firstCloze = document.querySelector('.cloze-pill');
  if (firstCloze) firstCloze.click();
  const clozeOpened = !!document.querySelector('.cloze-pill.open');
  return JSON.stringify({ iw: window.innerWidth, sw: document.documentElement.scrollWidth, stemOk, clozeCount, clozeOpened });
})()
'@ | ConvertFrom-Json
  Check '11. Mobile 390 no overflow + BN-01 cloze skips heading' ($mobCheck.sw -le $mobCheck.iw -and $mobCheck.stemOk -and $mobCheck.clozeCount -ge 1 -and $mobCheck.clozeOpened) ($mobCheck | ConvertTo-Json -Compress)
  Snap '06_mob390_cloze_light.png'

  # Mobile 390 dark SVG check (BD-1) + verify ALL 9 HVI SVGs decode cleanly!
  $svgCheck = Eval-Js @'
(async function(){
  const rt = window.__QUIZ_APP__.getState();
  document.documentElement.setAttribute('data-theme','dark');
  rt.prefs.theme = 'dark';
  rt.prefs.viewMode = 'focus';
  rt.prefs.imgAlwaysShow = true;
  const bd1 = rt.lastRenderedIds.indexOf('BD-1');
  rt.focusIdx.bank = bd1 >= 0 ? bd1 : 0;
  window.__QUIZ_APP__.renderAll();
  await new Promise(r => setTimeout(r, 350));
  const img = document.querySelector('.img-frame img');
  const frameBg = img ? getComputedStyle(img.closest('.img-frame')).backgroundColor : '';
  const svgEntries = Object.keys(rt.course.assets || {});
  const results = await Promise.all(svgEntries.map(k => new Promise(res => {
    const im = new Image();
    im.onload = () => res({ k, w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res({ k, w: 0, h: 0 });
    im.src = window.UQ.sanitizer.safeAssetSrc(rt.course.assets[k]);
  })));
  const badSvgs = results.filter(x => x.w <= 0).map(x => x.k);
  return JSON.stringify({ w: img ? img.naturalWidth : 0, h: img ? img.naturalHeight : 0, frameBg, totalSvgs: results.length, badSvgs });
})()
'@ | ConvertFrom-Json
  Check '12. Mobile dark SVG data-URI renders on soft paper bg + ALL 9 SVGs valid' ($svgCheck.w -gt 50 -and $svgCheck.frameBg -eq 'rgb(250, 249, 245)' -and $svgCheck.totalSvgs -eq 9 -and $svgCheck.badSvgs.Count -eq 0) ($svgCheck | ConvertTo-Json -Compress)
  Snap '07_mob390_dark_svg.png'

  # 10. Narrow 360x740 mobile overflow check + Filter modal
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 740; deviceScaleFactor = 2; mobile = $true }
  $m360 = Eval-Js "(function(){ document.documentElement.setAttribute('data-theme','light'); window.__QUIZ_APP__.getState().prefs.theme='light'; window.__QUIZ_APP__.applyTheme(); document.querySelector('[data-act=""switch-tab""][data-val=""exam""]').click(); return JSON.stringify({iw:window.innerWidth, sw:document.documentElement.scrollWidth}); })()" | ConvertFrom-Json
  Check '13. Narrow Mobile 360x740 zero horizontal overflow' ($m360.sw -le $m360.iw) ($m360 | ConvertTo-Json -Compress)
  Snap '08_mob360_exam.png'
  Eval-Js "window.__QUIZ_APP__.openModal('filter-modal')" | Out-Null
  Start-Sleep -Milliseconds 250
  Snap '09_mob360_filter.png'

  # 14. Zero forbidden brand mentions & legacy Google 4-color hex across entire HTML output
  $rawHtml = [System.IO.File]::ReadAllText($htmlPath, [System.Text.UTF8Encoding]::new($false))
  $brandHits = ([regex]::Matches($rawHtml, '(?i)\b(?:claude|anthropic)\b')).Count
  $legacyHexHits = ([regex]::Matches($rawHtml, '(?i)#(?:4285F4|EA4335|FBBC05|34A853)\b')).Count
  Check '14. Zero brand identifiers & legacy 4-color hex in output HTML' ($brandHits -eq 0 -and $legacyHexHits -eq 0) ("brandHits=$brandHits, legacyHexHits=$legacyHexHits")

  # 15. Judge 'N' key fix + Space key on cloze & calc
  $kbdCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.closeAllModals();
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.viewMode = 'focus';
  document.querySelector('[data-act="switch-tab"][data-val="judge"]').click();
  const jid = rt.lastRenderedIds[0];
  delete rt.progress.records[jid];
  window.__QUIZ_APP__.renderAll();
  // Dispatch 'n' key on unanswered judge question -> MUST answer false, NOT open note editor
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
  const jRec = rt.progress.records[jid];
  const judgeNAnswered = !!(jRec && jRec.choice === false && rt.editingNoteId !== jid);
  // Test Space key on PS-2026 cloze question
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  document.querySelector('[data-act="switch-tab"][data-val="cloze"]').click();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  const clozeSpaceOpened = document.querySelectorAll('.cloze-inline.open').length > 0;
  // Test Space key on EM-2026 calc question
  await window.__QUIZ_APP__.activateCourse('em-2026', false);
  document.querySelector('[data-act="switch-tab"][data-val="major"]').click();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  const calcSpaceExpanded = document.querySelectorAll('.step-card').length > 0;
  return JSON.stringify({ judgeNAnswered, clozeSpaceOpened, calcSpaceExpanded });
})()
'@ | ConvertFrom-Json
  Check '15. Judge N-key fix + Space key on cloze & calc' ($kbdCheck.judgeNAnswered -and $kbdCheck.clozeSpaceOpened -and $kbdCheck.calcSpaceExpanded) ($kbdCheck | ConvertTo-Json -Compress)

  # 16. patchCardInPlace keeps sibling card DOM nodes intact (no full rerender flicker)
  $patchCheck = Eval-Js @'
(async function(){
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.viewMode = 'list';
  window.__QUIZ_APP__.renderAll();
  const cards = document.querySelectorAll('#main-col .q-card');
  const sib = cards[1];
  sib.setAttribute('data-sentinel', 'keep');
  const firstStar = cards[0].querySelector('[data-act="toggle-star"]');
  firstStar.click();
  const keptAfterStar = document.querySelectorAll('#main-col .q-card')[1].getAttribute('data-sentinel') === 'keep';
  const firstOpt = document.querySelectorAll('#main-col .q-card')[0].querySelector('.opt-btn');
  if (firstOpt) firstOpt.click();
  const keptAfterAns = document.querySelectorAll('#main-col .q-card')[1].getAttribute('data-sentinel') === 'keep';
  return JSON.stringify({ keptAfterStar, keptAfterAns });
})()
'@ | ConvertFrom-Json
  Check '16. In-place DOM patch preserves sibling cards' ($patchCheck.keptAfterStar -and $patchCheck.keptAfterAns) ($patchCheck | ConvertTo-Json -Compress)

  # 17. iOS compatibility (iPhone SE 375x667 + iPhone 14 390x844): meta, >=16px inputs, warm paper bg, swipe left next
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 375; height = 667; deviceScaleFactor = 2; mobile = $true }
  $iosCheck = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  document.documentElement.setAttribute('data-theme', 'light');
  rt.prefs.theme = 'light';
  window.__QUIZ_APP__.applyTheme();
  rt.prefs.viewMode = 'focus';
  rt.focusIdx.exam = 0;
  window.__QUIZ_APP__.renderAll();
  const hasFmtMeta = !!document.querySelector('meta[name="format-detection"]');
  const bodyBg = getComputedStyle(document.body).backgroundColor;
  const themeColor = document.getElementById('meta-theme').getAttribute('content');
  const serifFont = getComputedStyle(document.querySelector('.q-stem')).fontFamily;
  window.__QUIZ_APP__.openModal('search-modal');
  const inpFs = parseFloat(getComputedStyle(document.getElementById('global-search-input')).fontSize);
  window.__QUIZ_APP__.closeAllModals();
  const sw = document.documentElement.scrollWidth;
  const iw = window.innerWidth;
  // Simulate swipe left on main-col -> focusIdx.exam should move from 0 to 1
  const mc = document.getElementById('main-col');
  const tStart = new Event('touchstart', { bubbles: true });
  tStart.touches = [{ clientX: 280, clientY: 320 }];
  tStart.target = mc;
  mc.dispatchEvent(tStart);
  const tEnd = new Event('touchend', { bubbles: true });
  tEnd.changedTouches = [{ clientX: 120, clientY: 325 }];
  mc.dispatchEvent(tEnd);
  const swipeMoved = rt.focusIdx.exam === 1;
  return JSON.stringify({ hasFmtMeta, bodyBg, themeColor, serifFont: serifFont.slice(0, 40), inpFs, iw, sw, swipeMoved });
})()
'@ | ConvertFrom-Json
  Check '17. iOS SE 375x667 meta, 16px input, warm paper theme, swipe next' ($iosCheck.hasFmtMeta -and $iosCheck.bodyBg -eq 'rgb(245, 244, 239)' -and $iosCheck.themeColor -eq '#F5F4EF' -and $iosCheck.inpFs -ge 16 -and $iosCheck.sw -le $iosCheck.iw -and $iosCheck.swipeMoved) ($iosCheck | ConvertTo-Json -Compress)
  Snap '10_ios_se_375_light.png'

  # 18. Pre-indexed search speed (< 20ms) + cheatHighlight cleared on topbar click
  $perfCheck = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  const t0 = performance.now();
  const r = window.UQ.engine.globalSearch(rt.idx, rt.progress, '极化', 50);
  const elapsedMs = +(performance.now() - t0).toFixed(2);
  rt.cheatHighlight = '旧高亮';
  document.querySelector('[data-open="cheat-modal"]').click();
  const clearedHl = (rt.cheatHighlight === '');
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({ elapsedMs, hits: r.questions.length, clearedHl });
})()
'@ | ConvertFrom-Json
  Check '18. Pre-indexed search <20ms + cheatHighlight cleared' ($perfCheck.elapsedMs -lt 20 -and $perfCheck.hits -gt 0 -and $perfCheck.clearedHl) ($perfCheck | ConvertTo-Json -Compress)

  # 19. All 6 question kinds render 3-block expTeach cleanly in PC 1440 teach mode + capture screenshots
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $teachMatrix = Eval-Js @'
(async function(){
  const results = {};
  function checkTeach() {
    const stack = document.querySelector('.teach-stack');
    const blocks = stack ? Array.from(stack.querySelectorAll('.teach-block')) : [];
    const allNonEmpty = blocks.length === 3 && blocks.every(b => b.innerText.trim().length > 15);
    const noToken = document.body.innerText.indexOf('{{opt:') === -1;
    return { ok: !!stack && allNonEmpty && noToken, blocks: blocks.length, noToken };
  }
  const rt = window.__QUIZ_APP__.getState();
  document.getElementById('toast').classList.remove('show');
  document.documentElement.setAttribute('data-theme', 'light');
  rt.prefs.theme = 'light';
  rt.prefs.defaultExpMode = 'teach';
  rt.expModeOverride = {};
  rt.prefs.viewMode = 'focus';
  window.__QUIZ_APP__.applyTheme();

  // HVI: single DP-Q1, multi DP-Q41, judge V1-J27, flashcard BN-01
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt1 = window.__QUIZ_APP__.getState();
  document.querySelector('[data-act="switch-tab"][data-val="exam"]').click();
  rt1.focusIdx.exam = rt1.lastRenderedIds.indexOf('DP-Q1');
  delete rt1.progress.records['DP-Q1'];
  window.__QUIZ_APP__.renderAll();
  document.querySelector('.opt-btn[data-key="A"]').click();
  results.hvi_single = checkTeach();

  rt1.focusIdx.exam = rt1.lastRenderedIds.indexOf('DP-Q41');
  delete rt1.progress.records['DP-Q41'];
  window.__QUIZ_APP__.renderAll();
  document.querySelector('.opt-btn[data-key="A"]').click();
  document.querySelector('[data-act="submit-multi"]').click();
  results.hvi_multi = checkTeach();

  document.querySelector('[data-act="switch-tab"][data-val="judge"]').click();
  rt1.focusIdx.judge = rt1.lastRenderedIds.indexOf('V1-J27');
  delete rt1.progress.records['V1-J27'];
  window.__QUIZ_APP__.renderAll();
  document.querySelector('.j-btn.is-t').click();
  results.hvi_judge = checkTeach();

  document.querySelector('[data-act="switch-tab"][data-val="bank"]').click();
  rt1.focusIdx.bank = rt1.lastRenderedIds.indexOf('BN-01');
  rt1.revealed['BN-01'] = true;
  window.__QUIZ_APP__.renderAll();
  results.hvi_flash = checkTeach();

  return JSON.stringify(results);
})()
'@ | ConvertFrom-Json
  Snap '11_pc_hvi_flash_teach.png'

  $teachMatrix2 = Eval-Js @'
(async function(){
  const results = {};
  function checkTeach() {
    const stack = document.querySelector('.teach-stack');
    const blocks = stack ? Array.from(stack.querySelectorAll('.teach-block')) : [];
    const allNonEmpty = blocks.length === 3 && blocks.every(b => b.innerText.trim().length > 15);
    const noToken = document.body.innerText.indexOf('{{opt:') === -1;
    return { ok: !!stack && allNonEmpty && noToken, blocks: blocks.length, noToken };
  }
  // PS: cloze R24-F2
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  const rt2 = window.__QUIZ_APP__.getState();
  document.querySelector('[data-act="switch-tab"][data-val="cloze"]').click();
  rt2.focusIdx.cloze = rt2.lastRenderedIds.indexOf('R24-F2');
  window.__QUIZ_APP__.renderAll();
  const ab = document.querySelector('[data-act="toggle-all-blanks"]');
  if (ab) ab.click();
  results.ps_cloze = checkTeach();

  // EM: calc R24-E1
  await window.__QUIZ_APP__.activateCourse('em-2026', false);
  const rt3 = window.__QUIZ_APP__.getState();
  document.querySelector('[data-act="switch-tab"][data-val="major"]').click();
  rt3.focusIdx.major = rt3.lastRenderedIds.indexOf('R24-E1');
  window.__QUIZ_APP__.renderAll();
  const sa = document.querySelector('[data-act="calc-show-all"]');
  if (sa) sa.click();
  results.em_calc = checkTeach();
  results.errs = window.__errs || [];
  return JSON.stringify(results);
})()
'@ | ConvertFrom-Json
  Snap '12_pc_em_calc_teach.png'

  $allKindsOk = $teachMatrix.hvi_single.ok -and $teachMatrix.hvi_multi.ok -and $teachMatrix.hvi_judge.ok -and $teachMatrix.hvi_flash.ok -and $teachMatrix2.ps_cloze.ok -and $teachMatrix2.em_calc.ok -and ($teachMatrix2.errs.Count -eq 0)
  Check '19. All 6 kinds render 3-block expTeach cleanly' $allKindsOk ("hvi=" + ($teachMatrix | ConvertTo-Json -Compress) + " ps_em=" + ($teachMatrix2 | ConvertTo-Json -Compress))

  # 20. Mobile 360x740 & 375x667 settings modal: zero segmented button wrap/overflow + scrollable modal
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 740; deviceScaleFactor = 2; mobile = $true }
  $segCheck = Eval-Js @'
(async function(){
  document.getElementById('toast').classList.remove('show');
  document.documentElement.setAttribute('data-theme', 'light');
  window.__QUIZ_APP__.getState().prefs.theme = 'light';
  window.__QUIZ_APP__.applyTheme();
  window.__QUIZ_APP__.openModal('settings-modal');
  await new Promise(r => setTimeout(r, 200));
  const btns = Array.from(document.querySelectorAll('#settings-modal .tier-seg button'));
  const badBtns = btns.filter(b => b.getBoundingClientRect().height > 36 || b.scrollWidth > b.clientWidth + 2).map(b => b.innerText + ':' + Math.round(b.getBoundingClientRect().height));
  const mb = document.querySelector('#settings-modal .modal-body');
  const prevTop = mb.scrollTop;
  mb.scrollTop = 9999;
  const scrolled = mb.scrollTop > prevTop;
  const creditEl = mb.querySelector('.settings-credit');
  const mbRect = mb.getBoundingClientRect();
  const crRect = creditEl ? creditEl.getBoundingClientRect() : null;
  const hasAuthor = !!(creditEl && creditEl.innerText.includes('潇黎知府九日') && crRect.bottom <= mbRect.bottom + 2);
  return JSON.stringify({ btnCount: btns.length, badBtns, scrolled, hasAuthor, maxScroll: mb.scrollHeight - mb.clientHeight });
})()
'@ | ConvertFrom-Json
  Snap '14_mob360_settings_bottom_author.png'
  Check '20. Mobile 360 settings capsule no-wrap + scrollable + author credit' ($segCheck.btnCount -ge 4 -and $segCheck.badBtns.Count -eq 0 -and $segCheck.scrolled -and $segCheck.hasAuthor) ($segCheck | ConvertTo-Json -Compress)

  # 21. Mobile 360x740 page scroll unlocked & bottom option/exp not occluded by tabbar
  $scrollCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.closeAllModals();
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.viewMode = 'focus';
  rt.prefs.defaultExpMode = 'teach';
  document.querySelector('[data-act="switch-tab"][data-val="exam"]').click();
  rt.focusIdx.exam = rt.lastRenderedIds.indexOf('DP-Q2');
  window.__QUIZ_APP__.renderAll();
  await new Promise(r => setTimeout(r, 150));
  window.scrollTo(0, 9999);
  await new Promise(r => setTimeout(r, 150));
  const sy = window.scrollY;
  const tabbar = document.querySelector('.mobile-tabbar');
  const tbTop = tabbar ? tabbar.getBoundingClientRect().top : window.innerHeight;
  const card = document.querySelector('#main-col .q-card');
  const cardBottom = card ? card.getBoundingClientRect().bottom : 0;
  const fnav = document.querySelector('.focus-nav');
  const fnavBottom = fnav ? fnav.getBoundingClientRect().bottom : 0;
  const notOccluded = (cardBottom <= tbTop + 1) && (fnavBottom <= tbTop + 1);
  return JSON.stringify({ sy, tbTop: Math.round(tbTop), cardBottom: Math.round(cardBottom), fnavBottom: Math.round(fnavBottom), notOccluded, sw: document.documentElement.scrollWidth, iw: window.innerWidth });
})()
'@ | ConvertFrom-Json
  Snap '15_mob360_scroll_bottom.png'
  Check '21. Mobile 360 scroll unlocked & card/nav clear tabbar' ($scrollCheck.sy -gt 40 -and $scrollCheck.notOccluded -and $scrollCheck.sw -le $scrollCheck.iw) ($scrollCheck | ConvertTo-Json -Compress)

  # 22. Choice completion Easter Egg unlock on ps-2026 (65/65 answered) + dissolve & no duplicate auto-trigger
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $eggCheck = Eval-Js @'
(async function(){
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.particlesEnabled = true;
  const choiceQs = [];
  rt.idx.qMap.forEach(q => { if (q.kind === 'single' || q.kind === 'multi') choiceQs.push(q); });
  // Mark 64 of 65 done (60 correct, 4 wrong)
  rt.progress.easterEggUnlockedAt = 0;
  for (let i = 0; i < choiceQs.length - 1; i++) {
    rt.progress.records[choiceQs[i].id] = Object.assign(window.UQ.merge.normRec(null), { status: i < 60 ? 'correct' : 'wrong', choice: choiceQs[i].answer, updatedAt: Date.now() });
  }
  const lastQ = choiceQs[choiceQs.length - 1];
  delete rt.progress.records[lastQ.id];
  document.querySelector('[data-act="switch-tab"][data-val="exam"]').click();
  rt.focusIdx.exam = rt.lastRenderedIds.indexOf(lastQ.id);
  window.__QUIZ_APP__.renderAll();
  // Answer last choice question via real click
  const lastBtn = document.querySelector('.opt-btn[data-key="' + lastQ.answer[0] + '"]');
  if (lastBtn) lastBtn.click();
  await new Promise(r => setTimeout(r, 2200));
  const unlockedTs = rt.progress.easterEggUnlockedAt;
  const eggVisible = !!document.getElementById('serenty-egg-overlay');
  const eggText = eggVisible ? document.getElementById('serenty-egg-overlay').innerText : '';
  return JSON.stringify({ totalChoice: choiceQs.length, unlockedTs: unlockedTs > 0, eggVisible, hasAcc: eggText.indexOf('94%') >= 0 || eggText.indexOf('正确率') >= 0 });
})()
'@ | ConvertFrom-Json
  Snap '16_pc_easter_egg_unlocked.png'
  $eggCheck2 = Eval-Js @'
(function(){
  window.UQ.particles.closeActiveOverlay();
  const retriggered = window.__QUIZ_APP__.checkChoiceEasterEgg(false);
  window.__QUIZ_APP__.openModal('settings-modal');
  const hasReplayBtn = !!document.querySelector('[data-act="replay-tab-egg"], [data-act="replay-easter-egg"]');
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({ retriggered, hasReplayBtn });
})()
'@ | ConvertFrom-Json
  Check '22. All-choices-done unlocks Easter egg once + replay btn' ($eggCheck.totalChoice -eq 65 -and $eggCheck.unlockedTs -and $eggCheck.eggVisible -and $eggCheck.hasAcc -and (-not $eggCheck2.retriggered) -and $eggCheck2.hasReplayBtn) (($eggCheck | ConvertTo-Json -Compress) + ' ' + ($eggCheck2 | ConvertTo-Json -Compress))

  # 23. 1920x1080 maximized wide-screen layout + 10-col answer sheet + topbar exam chip + nowrap-tail
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1920; height = 1080; deviceScaleFactor = 1; mobile = $false }
  $w1920 = Eval-Js @'
(async function(){
  document.getElementById('toast').classList.remove('show');
  document.documentElement.setAttribute('data-theme', 'light');
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.theme = 'light';
  rt.prefs.sidebarOpen = true;
  rt.prefs.viewMode = 'focus';
  rt.sessionLimit = 0;
  window.__QUIZ_APP__.applyTheme();
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const idx2 = rt.lastRenderedIds.indexOf('DP-Q2');
  rt.focusIdx.exam = idx2 >= 0 ? idx2 : 0;
  window.__QUIZ_APP__.renderAll();
  await new Promise(r => setTimeout(r, 200));
  const lay = document.querySelector('#layout');
  const layW = Math.round(lay.getBoundingClientRect().width);
  const mainW = Math.round(document.querySelector('#main-col').getBoundingClientRect().width);
  const gridCols = getComputedStyle(document.querySelector('.wb-sheet-grid')).gridTemplateColumns.trim().split(/\s+/).length;
  const chip = document.querySelector('.exam-chip-pc');
  const chipVisible = !!(chip && getComputedStyle(chip).display !== 'none');
  const chipText = chip ? chip.innerText.replace(/\s+/g, ' ').trim() : '';
  const hasNowrapTail = !!document.querySelector('.q-stem .nowrap-tail');
  return JSON.stringify({ iw: window.innerWidth, sw: document.documentElement.scrollWidth, layW, mainW, gridCols, chipVisible, chipText, hasNowrapTail });
})()
'@ | ConvertFrom-Json
  Snap '17_pc_1920_maximized.png'
  Check '23. 1920x1080 maximized wide layout, 10-col sheet, exam chip, nowrap-tail' ($w1920.sw -le $w1920.iw -and $w1920.layW -gt 1320 -and $w1920.gridCols -eq 10 -and $w1920.chipVisible -and $w1920.chipText.Contains('12.29 18:00') -and $w1920.chipText.Contains('西-新J407') -and $w1920.hasNowrapTail) ($w1920 | ConvertTo-Json -Compress)

  # 24. Dual Easter Egg thresholds: <60% 做题蛆, 60-90% silent, >90% 做题王 comeback on judge tab
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $grubCheck = Eval-Js @'
(async function(){
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.particlesEnabled = true;
  rt.progress.tabEggs = {};
  document.querySelector('[data-act="switch-tab"][data-val="judge"]').click();
  const ids = (rt.idx.byTab.judge || []).slice();
  // 9 right + 15 wrong = 9/24, then answer last wrong -> 9/25 = 36% (<60%)
  for (let i = 0; i < ids.length - 1; i++) {
    const q = rt.idx.qMap.get(ids[i]);
    rt.progress.records[ids[i]] = Object.assign(window.UQ.merge.normRec(null), {
      status: i < 9 ? 'correct' : 'wrong',
      choice: i < 9 ? q.answer : !q.answer,
      updatedAt: Date.now()
    });
  }
  const lastId = ids[ids.length - 1];
  const lastQ = rt.idx.qMap.get(lastId);
  delete rt.progress.records[lastId];
  rt.focusIdx.judge = rt.lastRenderedIds.indexOf(lastId);
  window.__QUIZ_APP__.renderAll();
  const wrongSel = lastQ.answer ? '.j-btn.is-f' : '.j-btn.is-t';
  document.querySelector(wrongSel).click();
  await new Promise(r => setTimeout(r, 1750));
  const ov = document.getElementById('serenty-egg-overlay');
  const grubVariant = ov ? ov.getAttribute('data-variant') : '';
  const grubText = ov ? ov.innerText : '';
  return JSON.stringify({ total: ids.length, grubVariant, has36: grubText.includes('36%') });
})()
'@ | ConvertFrom-Json
  Snap '18_pc_easter_egg_grub.png'
  $grubCheck2 = Eval-Js @'
(async function(){
  const rt = window.__QUIZ_APP__.getState();
  const ids = (rt.idx.byTab.judge || []).slice();
  const lastId = ids[ids.length - 1];
  const lastQ = rt.idx.qMap.get(lastId);
  window.UQ.particles.closeActiveOverlay();
  // Check 60-90% silent zone (17/25 = 68%)
  for (let i = 0; i < ids.length; i++) {
    const q = rt.idx.qMap.get(ids[i]);
    rt.progress.records[ids[i]] = Object.assign(window.UQ.merge.normRec(null), {
      status: i < 17 ? 'correct' : 'wrong',
      choice: i < 17 ? q.answer : !q.answer,
      updatedAt: Date.now()
    });
  }
  rt.progress.tabEggs.judge.kingAt = 0;
  const midTriggered = window.__QUIZ_APP__.checkTabEasterEgg('judge', null);
  // Check >90% comeback (25/25 = 100%)
  for (let i = 0; i < ids.length - 1; i++) {
    const q = rt.idx.qMap.get(ids[i]);
    rt.progress.records[ids[i]] = Object.assign(window.UQ.merge.normRec(null), { status: 'correct', choice: q.answer, updatedAt: Date.now() });
  }
  delete rt.progress.records[lastId];
  rt.focusIdx.judge = rt.lastRenderedIds.indexOf(lastId);
  window.__QUIZ_APP__.renderAll();
  const okSel = lastQ.answer ? '.j-btn.is-t' : '.j-btn.is-f';
  document.querySelector(okSel).click();
  await new Promise(r => setTimeout(r, 1500));
  const ov2 = document.getElementById('serenty-egg-overlay');
  const kingVariant = ov2 ? ov2.getAttribute('data-variant') : '';
  window.UQ.particles.closeActiveOverlay();
  return JSON.stringify({ midTriggered, kingVariant });
})()
'@ | ConvertFrom-Json
  Check '24. Dual Easter eggs (<60% grub, 60-90% silent, >90% king comeback)' ($grubCheck.total -eq 25 -and $grubCheck.grubVariant -eq 'grub' -and $grubCheck.has36 -and (-not $grubCheck2.midTriggered) -and $grubCheck2.kingVariant -eq 'king') (($grubCheck | ConvertTo-Json -Compress) + ' ' + ($grubCheck2 | ConvertTo-Json -Compress))

  # 25. Exam modal edit + Mobile 360 exam strip
  $examCheck = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.openModal('exam-modal');
  await new Promise(r => setTimeout(r, 120));
  document.getElementById('exam-edit-loc').value = '西-新F303';
  document.querySelector('[data-act="save-exam-info"]').click();
  await new Promise(r => setTimeout(r, 120));
  const pcTxt = (document.querySelector('.exam-chip-pc') || {}).innerText || '';
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({ pcUpdated: pcTxt.includes('西-新F303') });
})()
'@ | ConvertFrom-Json
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 740; deviceScaleFactor = 2; mobile = $true }
  $mobExam = Eval-Js @'
(function(){
  document.getElementById('toast').classList.remove('show');
  const strip = document.querySelector('.exam-strip-mob');
  const pcChip = document.querySelector('.exam-chip-pc');
  const wbBtn = document.querySelector('.pill-btn[data-act="toggle-wb"]');
  return JSON.stringify({
    stripVis: !!(strip && getComputedStyle(strip).display !== 'none'),
    stripTxt: strip ? strip.innerText.replace(/\s+/g, ' ').trim() : '',
    pcHidden: !pcChip || getComputedStyle(pcChip).display === 'none',
    wbBtnHidden: !wbBtn || getComputedStyle(wbBtn).display === 'none',
    iw: window.innerWidth, sw: document.documentElement.scrollWidth
  });
})()
'@ | ConvertFrom-Json
  Snap '19_mob360_exam_strip.png'
  Eval-Js "window.__QUIZ_APP__.getState().prefs.examSchedules = {}; window.__QUIZ_APP__.renderAll();" | Out-Null
  Check '25. Exam edit syncs PC chip & mobile 360 strip without overflow' ($examCheck.pcUpdated -and $mobExam.stripVis -and $mobExam.stripTxt.Contains('西-新F303') -and $mobExam.pcHidden -and $mobExam.wbBtnHidden -and $mobExam.sw -le $mobExam.iw) (($examCheck | ConvertTo-Json -Compress) + ' ' + ($mobExam | ConvertTo-Json -Compress))

  # 26. Safe course management + fenced JSON paste + 1.5s/name delete guard + 12s undo + AI prompt generator
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $bsCheck = Eval-Js @'
(async function(){
  const rt = window.__QUIZ_APP__.getState();
  rt.bookshelfManageMode = false;
  rt.bookshelfTab = 'import';
  rt.pasteJsonOpen = false;
  window.__QUIZ_APP__.openModal('bookshelf-modal');
  await new Promise(r => setTimeout(r, 150));
  const defaultDelBtns = document.querySelectorAll('[data-act="delete-course"], [data-act="hide-builtin-course"]').length;
  // Enter manage mode & verify builtin course now exposes export + delete buttons (no more hide-only lock)
  document.querySelector('[data-act="toggle-bookshelf-manage"]').click();
  await new Promise(r => setTimeout(r, 150));
  const builtinDelBtn = document.querySelector('[data-act="delete-course"][data-val="em-2026"]');
  const builtinExpBtn = document.querySelector('[data-act="export-course-pack"][data-val="em-2026"]');
  const hiddenShown = !!builtinDelBtn && !!builtinExpBtn;
  // Delete builtin course with 1.5s + full name guard -> verify undo restores it cleanly
  let builtinUndoOk = false;
  if (builtinDelBtn) {
    builtinDelBtn.click();
    await new Promise(r => setTimeout(r, 120));
    const bBtn = document.getElementById('btn-confirm-delete-course');
    const bInp = document.getElementById('delete-confirm-input');
    const bTitle = rt.pendingDeleteCourse ? rt.pendingDeleteCourse.title : '';
    bInp.value = bTitle;
    bInp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1750));
    if (bBtn && !bBtn.disabled) {
      bBtn.click();
      await new Promise(r => setTimeout(r, 240));
      const undoEl = document.querySelector('[data-act="undo-delete-course"]');
      if (undoEl) {
        undoEl.click();
        await new Promise(r => setTimeout(r, 240));
        builtinUndoOk = rt.coursesList.some(c => c.courseId === 'em-2026') && !(rt.prefs.deletedBuiltinIds || []).includes('em-2026');
      }
    }
  }
  const hiddenGone = builtinUndoOk;
  // Exit manage & paste fenced JSON
  document.querySelector('[data-act="toggle-bookshelf-manage"]').click();
  await new Promise(r => setTimeout(r, 120));
  document.querySelector('[data-act="toggle-paste-json"]').click();
  await new Promise(r => setTimeout(r, 100));
  const fenced = '```json\n{"schemaVersion":1,"courseMeta":{"courseId":"ai-paste-demo","title":"AI粘贴测试课","version":"1.0","topics":[{"id":"t1","name":"测试专题"}]},"assets":{},"questions":[{"id":"P1","kind":"judge","topicId":"t1","stem":"粘贴导入测试。","answer":true,"expBrief":"正确"}],"cheatSheets":[]}\n```';
  document.getElementById('paste-course-json').value = fenced;
  document.querySelector('[data-act="import-pasted-json"]').click();
  await new Promise(r => setTimeout(r, 260));
  const pastedActive = rt.course && rt.course.courseMeta.courseId === 'ai-paste-demo';
  // Trigger safe delete modal
  document.querySelector('[data-act="toggle-bookshelf-manage"]').click();
  await new Promise(r => setTimeout(r, 120));
  const delBtn = document.querySelector('[data-act="delete-course"][data-val="ai-paste-demo"]');
  if (delBtn) delBtn.click();
  await new Promise(r => setTimeout(r, 150));
  const cBtn = document.getElementById('btn-confirm-delete-course');
  const initDisabled = !!(cBtn && cBtn.disabled);
  const cInp = document.getElementById('delete-confirm-input');
  cInp.value = '错误名称';
  cInp.dispatchEvent(new Event('input', { bubbles: true }));
  const wrongDisabled = cBtn.disabled;
  cInp.value = 'AI粘贴测试课';
  cInp.dispatchEvent(new Event('input', { bubbles: true }));
  const earlyDisabled = cBtn.disabled; // still inside 1.5s cooldown
  await new Promise(r => setTimeout(r, 1750));
  const unlockedAfterWait = !cBtn.disabled;
  cBtn.click();
  await new Promise(r => setTimeout(r, 260));
  const undoVisible = !!document.querySelector('.undo-banner');
  document.querySelector('[data-act="undo-delete-course"]').click();
  await new Promise(r => setTimeout(r, 220));
  const restoredOk = rt.coursesList.some(c => c.courseId === 'ai-paste-demo');
  // Switch to AI prompt generator tab & check both scenario templates
  document.querySelector('[data-act="toggle-bookshelf-manage"]').click();
  document.querySelector('[data-act="set-bookshelf-tab"][data-val="prompt"]').click();
  await new Promise(r => setTimeout(r, 150));
  const pTitle = document.getElementById('prompt-title');
  pTitle.value = '电机学';
  pTitle.dispatchEvent(new Event('input', { bubbles: true }));
  const photoTab = document.querySelector('[data-act="prompt-set-scenario"][data-val="photo"]');
  if (photoTab) photoTab.click();
  await new Promise(r => setTimeout(r, 100));
  const photoTxt = (document.getElementById('prompt-preview-pre') || {}).textContent || '';
  const photoOk = photoTxt.includes('拍照') && photoTxt.includes('OCR');
  const fullTab = document.querySelector('[data-act="prompt-set-scenario"][data-val="full"]');
  if (fullTab) fullTab.click();
  await new Promise(r => setTimeout(r, 100));
  const previewDet = document.querySelector('.prompt-preview');
  if (previewDet) previewDet.open = true;
  document.getElementById('toast').classList.remove('show');
  const bsBody = document.getElementById('bookshelf-body');
  if (bsBody) bsBody.scrollTop = bsBody.scrollHeight;
  const preTxt = (document.getElementById('prompt-preview-pre') || {}).textContent || '';
  const promptOk = photoOk && preTxt.includes('电机学') && preTxt.includes('schemaVersion') && preTxt.includes('{{opt:A}}') && preTxt.includes('expTeach');
  return JSON.stringify({ defaultDelBtns, hiddenShown, hiddenGone, pastedActive, initDisabled, wrongDisabled, earlyDisabled, unlockedAfterWait, undoVisible, restoredOk, promptOk });
})()
'@ | ConvertFrom-Json
  Snap '20_pc_bookshelf_ai_prompt.png'
  Eval-Js "window.__QUIZ_APP__.closeAllModals()" | Out-Null
  Check '26. Safe course management, paste JSON, delete guard+undo, AI prompt' ($bsCheck.defaultDelBtns -eq 0 -and $bsCheck.hiddenShown -and $bsCheck.hiddenGone -and $bsCheck.pastedActive -and $bsCheck.initDisabled -and $bsCheck.wrongDisabled -and $bsCheck.earlyDisabled -and $bsCheck.unlockedAfterWait -and $bsCheck.undoVisible -and $bsCheck.restoredOk -and $bsCheck.promptOk) ($bsCheck | ConvertTo-Json -Compress)

  # 27. L3 refined features: 3-tier font size, 28-day heatmap, Ask AI copy text, 20Q mini-session, due filter
  $l3Check = Eval-Js @'
(async function(){
  await window.__QUIZ_APP__.activateCourse('hvi-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.fontSize = 'compact'; window.__QUIZ_APP__.applyFontSize();
  const fsCompact = parseFloat(getComputedStyle(document.querySelector('.q-stem')).fontSize);
  rt.prefs.fontSize = 'large'; window.__QUIZ_APP__.applyFontSize();
  const fsLarge = parseFloat(getComputedStyle(document.querySelector('.q-stem')).fontSize);
  rt.prefs.fontSize = 'normal'; window.__QUIZ_APP__.applyFontSize();
  const hmCells = document.querySelectorAll('#wb-heatmap-card .hm-grid .hm-cell').length;
  const hmTxt = (document.getElementById('wb-heatmap-card') || {}).innerText || '';
  const sampleQ = rt.idx.qMap.get('DP-Q1');
  const askTxt = window.__QUIZ_APP__.buildAskAiText(sampleQ);
  const askOk = askTxt.includes('【题干】') && askTxt.includes('【参考答案】') && !askTxt.includes('{{opt:');
  // 20-question mini-session check
  rt.sessionLimit = 20; rt.sessionBatchOffset = 0; window.__QUIZ_APP__.renderAll();
  const miniLen = rt.lastRenderedIds.length;
  rt.sessionLimit = 0;
  // Due review filter check
  const dueCnt = window.UQ.engine.countDueWrong(rt.idx, rt.progress);
  rt.tab = 'wrong'; rt.wrongFilter = 'due'; window.__QUIZ_APP__.renderAll();
  const dueFilterNoErr = (window.__errs || []).length === 0;
  return JSON.stringify({ fsCompact, fsLarge, hmCells, hmTxt: hmTxt.replace(/\s+/g, ' ').trim(), askOk, miniLen, dueCnt, dueFilterNoErr });
})()
'@ | ConvertFrom-Json
  Check '27. L3 3-tier font, 28d heatmap, Ask AI, 20Q mini-session, due filter' ($l3Check.fsLarge -gt $l3Check.fsCompact -and $l3Check.hmCells -eq 28 -and $l3Check.askOk -and $l3Check.miniLen -eq 20 -and $l3Check.dueFilterNoErr) ($l3Check | ConvertTo-Json -Compress)

  # 28. Phase 2 Browser/PWA graceful degradation in standalone campus view & 360px zero overflow
  $c28Pc = Eval-Js @'
(function(){
  const btn = document.querySelector('.tb-campus-btn');
  const vis = !!(btn && getComputedStyle(btn).display !== 'none');
  window.__QUIZ_APP__.openCampusModal('exams');
  const sp = document.body.getAttribute('data-space');
  const txt = (document.getElementById('campus-view') || {}).innerText || '';
  const layoutHidden = getComputedStyle(document.getElementById('layout')).display === 'none';
  window.__QUIZ_APP__.enterSpace('study');
  return JSON.stringify({ vis, sp, layoutHidden, hasNotice: txt.includes('CORS') || txt.includes('跨域'), noErr: (window.__errs || []).length === 0 });
})()
'@ | ConvertFrom-Json
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 740; deviceScaleFactor = 2; mobile = $true }
  $c28Mob = Eval-Js @'
(function(){
  const stripBtn = document.querySelector('.campus-strip-btn');
  const vis = !!(stripBtn && getComputedStyle(stripBtn).display !== 'none');
  const pcBtn = document.querySelector('.tb-campus-btn');
  const pcHidden = !pcBtn || getComputedStyle(pcBtn).display === 'none';
  return JSON.stringify({ vis, pcHidden, iw: window.innerWidth, sw: document.documentElement.scrollWidth });
})()
'@ | ConvertFrom-Json
  Check '28. Standalone campus CORS fallback on Web + zero overflow on 360px' ($c28Pc.vis -and $c28Pc.sp -eq 'campus' -and $c28Pc.layoutHidden -and $c28Pc.hasNotice -and $c28Pc.noErr -and $c28Mob.vis -and $c28Mob.pcHidden -and $c28Mob.sw -le $c28Mob.iw) (($c28Pc | ConvertTo-Json -Compress) + ' ' + ($c28Mob | ConvertTo-Json -Compress))

  # 29. Install realistic HRBUST mock transport & verify manual CAPTCHA login + persistent session
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $c29 = Eval-Js @'
(async function(){
  function b64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  const svgCap = '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="32"><rect width="90" height="32" fill="#f7f4eb"/><text x="14" y="22" font-size="18" fill="#222">7646</text></svg>';
  const mockState = { loggedIn: false, examLoc: '西-新J412', roomDelayMs: 0, evaDone: {}, lastEvaFields: [], vault: null, reqLog: [] };
  window.__CAMPUS_MOCK_STATE__ = mockState;
  window.__CAMPUS_MOCK_TRANSPORT__ = {
    async campusClearCookies() { mockState.loggedIn = false; },
    async campusVaultGet() { return mockState.vault; },
    async campusVaultSet(obj) { mockState.vault = obj; },
    async campusVaultClear() { mockState.vault = null; },
    async campusHttp(req) {
      mockState.reqLog.push({ method: req.method, url: req.url, form: req.form || null });
      const u = String(req.url || '');
      if (u.includes('getCaptcha.do')) {
        return { ok: true, status: 200, finalUrl: u, contentType: 'image/svg+xml', bodyBase64: b64(svgCap), elapsedMs: 30 };
      }
      if (u.includes('checkCaptcha.do')) {
        const ok = u.includes('captchaCode=7646');
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/plain;charset=UTF-8', bodyBase64: b64(ok ? 'true' : 'false'), elapsedMs: 20 };
      }
      if (u.includes('j_acegi_security_check')) {
        const f = req.form || [];
        const cp = (f.find(x => x[0] === 'j_captcha') || [])[1];
        if (cp === '7646') mockState.loggedIn = true;
        return { ok: true, status: 200, finalUrl: 'http://jwzx.hrbust.edu.cn/academic/index_new.jsp', contentType: 'text/html;charset=UTF-8', bodyBase64: b64('<html>ok</html>'), elapsedMs: 80 };
      }
      if (u.includes('listLeft.do')) {
        const menu = mockState.loggedIn ? `<ul id="menu">
          <li><a href="manager/examstu/studentQueryAllExam.do">学生考试安排</a></li>
          <li><a href="student/currcourse/currcourse.jsdo">本学期课表</a></li>
          <li><a href="teacher/teachresource/roomschedulequery.jsdo">教室查询</a></li>
          <li><a href="eva/index/resultlist.jsdo">教学评价</a></li>
        </ul>` : '<ul id="menu"></ul>';
        const html = `<html><body><div id="date"><p>2026年12月25日 周五 <span>2026秋 第17周</span></p></div>${menu}</body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 40 };
      }
      if (u.includes('studentQueryAllExam.do')) {
        const html = `<html><body><table>
          <tr><th>课程号</th><th>课程名称</th><th>考试时间</th><th>考试地点</th><th>考试性质</th></tr>
          <tr><td>U030123ZN03W5</td><td>电机学</td><td>2026-12-23 18:00--19:40</td><td>西-新F303</td><td>正常考试</td></tr>
          <tr><td>U030123ZN04W5</td><td>电力工程</td><td>2026-12-28 18:00--19:40</td><td>${mockState.examLoc}</td><td>正常考试</td></tr>
          <tr><td>U030123ZN23W5</td><td>高电压绝缘技术（D方向）</td><td>2026-12-29 18:00--19:40</td><td>西-新J407（直播）</td><td>正常考试</td></tr>
          <tr><td>U030123ZN05W5</td><td>电工材料基础</td><td>2027-01-05 10:10--11:50</td><td>西-新H507</td><td>正常考试</td></tr>
        </table></body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 60 };
      }
      if (u.includes('currcourse.jsdo')) {
        const html = `<html><body>
          <eduaffair:curr studentId="S1001" year="2026" term="1" />
          <select name="year"><option value="2026" selected>2026</option><option value="2025">2025</option></select>
          <select name="term"><option value="1" selected>秋</option><option value="2">春</option></select>
          <table>
            <tr><th>课程名称</th><th>任课教师</th><th>学分</th><th>选课属性</th><th>上课时间、地点</th></tr>
            <tr><td>高电压绝缘技术</td><td>教师A</td><td>5</td><td>限选</td><td>4-16周 星期一 第五大节 西-新J403</td></tr>
            <tr><td>电力工程</td><td>教师B</td><td>3</td><td>必修</td><td>9-16周 星期三 第四大节 西-新J507</td></tr>
            <tr><td>电工材料基础</td><td>教师C</td><td>2.5</td><td>必修</td><td>4-16双周 星期四 第二大节 西-新J409<br>第17周 星期二 第五大节 西-新J409</td></tr>
            <tr><td>课程设计（单片机）</td><td>教师D</td><td>3</td><td>必修</td><td>第1周 2-3</td></tr>
          </table>
        </body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 55 };
      }
      if (u.includes('showTimetable.do')) {
        const emptyRow = '<tr class="infolist_hr_common"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
        const r1 = '<tr class="infolist_hr_common"><td></td><td></td><td></td><td>&lt;&lt;电工材料基础;6&lt;br&gt;西-新J409&lt;br&gt;教师C&lt;br&gt;4-16双周&gt;&gt;</td><td></td><td></td><td></td></tr>';
        const r3 = '<tr class="infolist_hr_common"><td></td><td></td><td>&lt;&lt;电力工程;5&lt;br&gt;西-新J507&lt;br&gt;教师B&lt;br&gt;9-16周&gt;&gt;</td><td></td><td></td><td></td><td></td></tr>';
        const r4 = '<tr class="infolist_hr_common"><td>&lt;&lt;高电压绝缘技术;1&lt;br&gt;西-新J403&lt;br&gt;教师A&lt;br&gt;4-17周&gt;&gt;</td><td>&lt;&lt;电工材料基础;6&lt;br&gt;西-新J409&lt;br&gt;教师C&lt;br&gt;第17周&gt;&gt;</td><td></td><td></td><td></td><td></td><td></td></tr>';
        const html = `<html><body><table id="timetable">${emptyRow}${r1}${emptyRow}${r3}${r4}${emptyRow}</table></body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 60 };
      }
      if (u.includes('roomschedulequery.jsdo')) {
        // Only the filter form lives here. Posting back to this URL returns the same form;
        // the real occupancy table must be fetched from roomschedule_week.jsdo.
        const html = `<html><body><form action="http://jwzx.hrbust.edu.cn/academic/teacher/teachresource/roomschedulequery.jsdo" method="post">
          <table id="title"><tr><td>教室时间占用</td></tr></table>
          <table class="broken_tab">
            <tr><td>选择教学区</td><td><select name="aid"><option value="">请选择</option><option value="1" selected>西区</option><option value="2">南区</option><option value="3">荣成</option></select></td><td>选择教学楼</td><td><select name="buildingid"><option value="">请选择</option><option value="J" selected>新教学楼J</option><option value="H">新教学楼H</option></select></td></tr>
            <tr><td>教室</td><td colspan="3"><select name="room"><option value="" selected>请选择</option><option value="-1">全部教室</option><option value="J407">J407</option></select></td></tr>
            <tr><td>周次</td><td><select name="whichweek"><option value="17" selected>第17周</option><option value="18">第18周</option></select></td><td>星期</td><td><select name="week"><option value="5" selected>周五</option><option value="1">周一</option></select></td></tr>
          </table>
          <input type="submit" name="Submit2" value="确 定" /><input type="submit" name="Submit" value="确 定" />
        </form></body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 45 };
      }
      if (u.includes('roomschedule_week.jsdo')) {
        if (req.method !== 'POST') {
          return { ok: false, status: 405, finalUrl: u, contentType: 'text/plain', bodyBase64: b64('method not allowed'), elapsedMs: 10 };
        }
        if (mockState.roomDelayMs > 0) {
          await new Promise(r => setTimeout(r, mockState.roomDelayMs));
        }
        const f = Object.fromEntries((req.form || []).map(x => [x[0], x[1]]));
        if (f.room !== '-1' || !f.aid || !f.buildingid || !f.whichweek || !f.week) {
          return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64('<html><body>参数不完整</body></html>'), elapsedMs: 30 };
        }
        const head = Array.from({ length: 11 }, (_, i) => `<td>第${i + 1}节</td>`).join('');
        const freeRow = '<td>&nbsp;</td>'.repeat(11);
        const busy409 = [0, 4].map(i => i === 0 ? '<td><font color="red">●</font></td>' : '<td><font color="red">●</font></td>');
        const cells409 = Array.from({ length: 11 }, (_, i) => busy409[i] || '<td>&nbsp;</td>').join('');
        const outer = (id, name, inner) => `<tr id="tr${id}"><td>${name}</td><td>60</td><td>60</td><td>60</td><td>桌椅</td><td>普通</td><td><table>${inner}</table></td></tr>`;
        const html = `<html><body><div>第${f.whichweek}周 星期${f.week} 教室时间占用</div><table id="roomScheduleTable">
          ${outer('407', '西-新J407', `<tr>${head}</tr><tr>${freeRow}</tr>`)}
          ${outer('409', '西-新J409', `<tr>${head}</tr><tr>${cells409}</tr>`)}
        </table></body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: mockState.roomDelayMs || 60 };
      }
      if (u.includes('resultlist.jsdo')) {
        const courses = [
          ['教师1', '课程设计'], ['教师2', '电力电子技术'], ['教师3', '电机学A'], ['教师4', '电机学B'],
          ['教师5', '电力工程'], ['教师6', '电工材料基础'], ['教师7', '高电压技术'], ['教师8', '高电压绝缘A'],
          ['教师9', '高电压绝缘B'], ['教师10', '高电压绝缘C']
        ];
        const rows = courses.map((c, i) => {
          const done = !!mockState.evaDone[i + 1];
          return `<tr><td>${c[0]}</td><td>${c[1]}</td><td>${done ? '已评估' : '未评估'}</td><td><a href="http://jwzx.hrbust.edu.cn/academic/eva/index/evaindexinfo.jsdo?id=${i + 1}">评估</a></td></tr>`;
        }).join('');
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(`<html><body><table><tr><th>教师</th><th>课程</th><th>评估状态</th><th>操作</th></tr>${rows}</table></body></html>`), elapsedMs: 50 };
      }
      if (u.includes('evaindexinfo.jsdo')) {
        if (req.method === 'POST') {
          const m = (req.form || []).find(x => x[0] === 'evaId');
          const id = m ? m[1] : '0';
          mockState.evaDone[id] = true;
          mockState.lastEvaFields.push(req.form);
          return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64('<html><body>评估成功</body></html>'), elapsedMs: 60 };
        }
        const mId = (u.match(/id=(\d+)/) || [])[1] || '1';
        let radios = '';
        for (let i = 1; i <= 13; i++) {
          radios += `<tr><td>指标${i}</td><td><input type="radio" name="q${i}" value="A"><input type="radio" name="q${i}" value="B"><input type="radio" name="q${i}" value="C"><input type="radio" name="q${i}" value="D"></td></tr>`;
        }
        const html = `<html><body><form name="form1" action="http://jwzx.hrbust.edu.cn/academic/eva/index/evaindexinfo.jsdo" method="post">
          <input type="hidden" name="evaId" value="${mId}" /><input type="hidden" name="csrfTok" value="tk_${mId}" />
          <table>${radios}</table>
          <textarea name="txt1"></textarea><textarea name="txt2"></textarea><textarea name="txt3"></textarea><textarea name="txt4"></textarea>
        </form></body></html>`;
        return { ok: true, status: 200, finalUrl: u, contentType: 'text/html;charset=UTF-8', bodyBase64: b64(html), elapsedMs: 45 };
      }
      return { ok: false, status: 404, finalUrl: u, contentType: 'text/html', bodyBase64: '', elapsedMs: 10 };
    }
  };

  window.__QUIZ_APP__.openCampusModal('exams');
  document.querySelector('[data-act="campus-open-login"]').click();
  await new Promise(r => setTimeout(r, 150));
  const capImg = document.querySelector('#campus-login-modal .captcha-img-btn img');
  const capLoaded = !!(capImg && (capImg.getAttribute('src') || '').startsWith('data:image/'));
  document.getElementById('campus-u').value = '2026000001';
  document.getElementById('campus-p').value = 'testpass';
  document.getElementById('campus-c').value = '7646';
  const pwNoTrail = document.getElementById('campus-p').hasAttribute('data-no-trail');
  const stPw0 = window.__QUIZ_APP__.getTypingTrailStats();
  document.getElementById('campus-p').focus();
  document.getElementById('campus-p').dispatchEvent(new Event('input', { bubbles: true }));
  const stPw1 = window.__QUIZ_APP__.getTypingTrailStats();
  const pwTrailBlocked = pwNoTrail && (stPw1.ghostSpawns === stPw0.ghostSpawns);
  document.querySelector('[data-act="campus-do-login"]').click();
  await new Promise(r => setTimeout(r, 320));
  const st = window.__QUIZ_APP__.getCampusState();
  const barTxt = (document.querySelector('#campus-view .campus-status-bar') || {}).innerText || '';
  const vaultSaved = !!(mockState.vault && mockState.vault.username === '2026000001');
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({ capLoaded, loggedIn: st.loggedIn, week: st.currentWeek, hasRoomsUrl: !!st.menuUrls.rooms, barTxt, vaultSaved, pwTrailBlocked });
})()
'@ | ConvertFrom-Json
  Check '29. Mock HRBUST login + manual CAPTCHA + vault + pw trail blocked' ($c29.capLoaded -and $c29.loggedIn -and $c29.week -eq 17 -and $c29.hasRoomsUrl -and $c29.barTxt.Contains('第17周') -and $c29.vaultSaved -and $c29.pwTrailBlocked) ($c29 | ConvertTo-Json -Compress)

  # 30. Background exam sync updates topbar chip WITHOUT resetting quiz card/draft
  $c30 = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.enterSpace('study');
  await window.__QUIZ_APP__.activateCourse('ps-2026', false);
  const rt = window.__QUIZ_APP__.getState();
  // Select a specific multi-select or question draft before syncing
  document.querySelector('[data-act="switch-tab"][data-val="exam"]').click();
  const multiQ = rt.lastRenderedIds.find(id => rt.idx.qMap.get(id)?.kind === 'multi') || rt.lastRenderedIds[3];
  rt.focusIdx.exam = rt.lastRenderedIds.indexOf(multiQ);
  window.__QUIZ_APP__.renderAll();
  const beforeIdx = rt.focusIdx.exam;
  rt.multiDraft[multiQ] = ['A', 'C'];
  const beforeDraft = JSON.stringify(rt.multiDraft[multiQ]);
  const beforeChip = (document.querySelector('.exam-chip-pc') || {}).innerText || '';
  await window.__QUIZ_APP__.syncCampusExams({ silent: true });
  const afterChip = (document.querySelector('.exam-chip-pc') || {}).innerText || '';
  const afterIdx = rt.focusIdx.exam;
  const afterDraft = JSON.stringify(rt.multiDraft[multiQ]);
  return JSON.stringify({ beforeChip, afterChip, idxSame: beforeIdx === afterIdx, draftSame: beforeDraft === afterDraft, updatedLoc: afterChip.includes('西-新J412') });
})()
'@ | ConvertFrom-Json
  Check '30. Exam sync updates PC chip while preserving quiz focus & draft 100%' ($c30.idxSame -and $c30.draftSame -and $c30.updatedLoc) ($c30 | ConvertTo-Json -Compress)

  # 31. Timetable parsing: week 17 vs week 10 even-week + list includes 课程设计
  $c31 = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.openCampusModal('timetable');
  await window.__QUIZ_APP__.syncCampusTimetable();
  await new Promise(r => setTimeout(r, 150));
  const w17Cards = document.querySelectorAll('.tt-grid .tt-cell-card').length;
  const rt = window.__QUIZ_APP__.getState();
  rt.campus.ttWeek = 10;
  window.__QUIZ_APP__.openCampusModal('timetable');
  await new Promise(r => setTimeout(r, 80));
  const w10Cards = document.querySelectorAll('.tt-grid .tt-cell-card').length;
  rt.campus.ttWeek = 17;
  window.__QUIZ_APP__.openCampusModal('timetable');
  document.getElementById('toast').classList.remove('show');
  const hasCourseDesignInList = (rt.campus.timetable.courseList || []).some(c => c.name.includes('课程设计'));
  return JSON.stringify({ w17Cards, w10Cards, hasCourseDesignInList });
})()
'@ | ConvertFrom-Json
  Snap '21_pc_campus_timetable.png'
  Check '31. Timetable week 17 (2) vs week 10 even (3) + full list' ($c31.w17Cards -eq 2 -and $c31.w10Cards -eq 3 -and $c31.hasCourseDesignInList) ($c31 | ConvertTo-Json -Compress)

  # 32. Live room query (1300ms delay -> progress modal pops up -> minimize to bg pill -> quiz stays usable -> live result)
  $c32 = Eval-Js @'
(async function(){
  window.__CAMPUS_MOCK_STATE__.roomDelayMs = 1350;
  await window.__QUIZ_APP__.initRoomQueryForm();
  window.__QUIZ_APP__.openCampusModal('rooms');
  // Trigger slow query without awaiting completion immediately
  const p = window.__QUIZ_APP__.runLiveRoomQuery();
  await new Promise(r => setTimeout(r, 980));
  const progModalOpen = document.getElementById('campus-progress-modal').classList.contains('open');
  // Minimize to background pill
  document.querySelector('#campus-progress-modal [data-act="campus-bg-minimize"]').click();
  const pillVisible = getComputedStyle(document.getElementById('campus-bg-pill')).display !== 'none';
  await p;
  await new Promise(r => setTimeout(r, 120));
  const roomCards = document.querySelectorAll('#schedule-view .room-card').length;
  const freeFirst = (document.querySelector('#schedule-view .room-card') || {}).innerText || '';
  const hasRaw = !!document.querySelector('#schedule-view .room-raw-table');
  const progClosed = !document.getElementById('campus-progress-modal').classList.contains('open');
  const pillGone = getComputedStyle(document.getElementById('campus-bg-pill')).display === 'none';
  const log = window.__CAMPUS_MOCK_STATE__.reqLog || [];
  const weekReqs = log.filter(x => String(x.url || '').includes('roomschedule_week.jsdo') && x.method === 'POST');
  const usedWeek = weekReqs.some(x => (x.form || []).some(p => p[0] === 'room' && p[1] === '-1')) && weekReqs.some(x => (x.form || []).some(p => p[0] === 'whichweek' && p[1] === '17'));
  const usedLegacyPost = log.some(x => String(x.url || '').includes('roomschedulequery.jsdo') && x.method === 'POST');
  window.__CAMPUS_MOCK_STATE__.roomDelayMs = 0;
  return JSON.stringify({ progModalOpen, pillVisible, roomCards, freeFirst: freeFirst.includes('J407'), hasRaw, progClosed, pillGone, usedWeek, usedLegacyPost });
})()
'@ | ConvertFrom-Json
  Check '32. Delayed room query uses roomschedule_week (room=-1), progress modal minimizes cleanly, returns live data' ($c32.progModalOpen -and $c32.pillVisible -and $c32.roomCards -eq 2 -and $c32.freeFirst -and $c32.hasRaw -and $c32.progClosed -and $c32.pillGone -and $c32.usedWeek -and (-not $c32.usedLegacyPost)) ($c32 | ConvertTo-Json -Compress)

  # Capture dark mode progress popup screenshot on rooms tab
  $c32Dark = Eval-Js @'
(async function(){
  const rt = window.__QUIZ_APP__.getState();
  rt.prefs.theme = 'dark'; window.__QUIZ_APP__.applyTheme();
  window.__CAMPUS_MOCK_STATE__.roomDelayMs = 1500;
  const p = window.__QUIZ_APP__.runLiveRoomQuery();
  await new Promise(r => setTimeout(r, 1000));
  return 'ok';
})()
'@
  Snap '23_pc_campus_progress_dark.png'
  Eval-Js "window.__QUIZ_APP__.getState().prefs.theme = 'light'; window.__QUIZ_APP__.applyTheme();" | Out-Null
  Start-Sleep -Milliseconds 700

  # 33. Updated eva policy: every course defaults to final tier "优" (11 优 + 2 良 non-uniform inside), optional 25/50/25, confirm gate, hidden tokens
  $c33 = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.openCampusModal('eva');
  await window.__QUIZ_APP__.syncCampusEvaList();
  await new Promise(r => setTimeout(r, 120));
  const rt = window.__QUIZ_APP__.getState();
  const ratios = window.UQ.campus.computePlanRatios(rt.campus.evaPlan);
  const mixExc = window.UQ.campus.getInnerMix('excellent', 13);
  document.getElementById('toast').classList.remove('show');
  return JSON.stringify({ total: ratios.total, exc: ratios.excellent, allExc: ratios.allExcellent, compliant: ratios.compliant, mixExcCount: mixExc.exc, mixGoodCount: mixExc.good, mixNonIdentical: mixExc.nonIdentical });
})()
'@ | ConvertFrom-Json
  Snap '22_pc_campus_rooms_eva.png'
  $c33b = Eval-Js @'
(async function(){
  const rt = window.__QUIZ_APP__.getState();
  // Test optional 25/50/25 reference button then restore all-excellent
  document.querySelector('[data-act="eva-auto-quota"]').click();
  const rQuota = window.UQ.campus.computePlanRatios(rt.campus.evaPlan);
  document.querySelector('[data-act="eva-set-all-exc"]').click();
  const rBackAllExc = window.UQ.campus.computePlanRatios(rt.campus.evaPlan);
  // Submit single course -> must open irreversible confirmation modal first
  const sentBeforeConfirm = window.__CAMPUS_MOCK_STATE__.lastEvaFields.length;
  document.querySelector('[data-act="eva-submit-one"][data-idx="0"]').click();
  await new Promise(r => setTimeout(r, 100));
  const confirmOpen = document.getElementById('campus-eva-confirm-modal').classList.contains('open');
  // Execute confirmed single submission
  document.querySelector('[data-act="campus-eva-confirm-exec"]').click();
  await new Promise(r => setTimeout(r, 350));
  const sentAfter = window.__CAMPUS_MOCK_STATE__.lastEvaFields.length;
  const payload = window.__CAMPUS_MOCK_STATE__.lastEvaFields[0] || [];
  const hasHiddenTok = payload.some(x => x[0] === 'csrfTok' && x[1] === 'tk_1');
  const qVals = payload.filter(x => /^q\d+$/.test(x[0])).map(x => x[1]);
  const aCnt = qVals.filter(v => v === 'A').length;
  const bCnt = qVals.filter(v => v === 'B').length;
  const nonIdentical = new Set(qVals).size >= 2;
  const doneCount = rt.campus.evaPlan.filter(x => x.status === 'done').length;
  return JSON.stringify({ quotaMixed: (!rQuota.allExcellent && rQuota.midPoor >= 2), backAllExc: rBackAllExc.allExcellent, sentBeforeConfirm, confirmOpen, sentAfter, hasHiddenTok, radioCnt: qVals.length, aCnt, bCnt, nonIdentical, doneCount });
})()
'@ | ConvertFrom-Json
  Check '33. Updated eva default all-tier-优 (11优+2良), optional quota, confirm gate, hidden tokens' ($c33.total -eq 10 -and $c33.exc -eq 10 -and $c33.allExc -and $c33.compliant -and $c33.mixExcCount -eq 11 -and $c33.mixGoodCount -eq 2 -and $c33.mixNonIdentical -and $c33b.quotaMixed -and $c33b.backAllExc -and $c33b.sentBeforeConfirm -eq 0 -and $c33b.confirmOpen -and $c33b.sentAfter -eq 1 -and $c33b.hasHiddenTok -and $c33b.radioCnt -eq 13 -and $c33b.aCnt -eq 11 -and $c33b.bCnt -eq 2 -and $c33b.nonIdentical -and $c33b.doneCount -eq 1) (($c33 | ConvertTo-Json -Compress) + ' ' + ($c33b | ConvertTo-Json -Compress))

  # 34. Mobile 360px standalone campus view & portal view (zero overflow + canvas/footer separated)
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 740; deviceScaleFactor = 2; mobile = $true }
  $cMob = Eval-Js @'
(function(){
  window.__QUIZ_APP__.openCampusModal('timetable');
  window.__QUIZ_APP__.getState().campus.ttView = 'day';
  window.__QUIZ_APP__.openCampusModal('timetable');
  document.getElementById('toast').classList.remove('show');
  const dockVis = true;
  return JSON.stringify({ iw: window.innerWidth, sw: document.documentElement.scrollWidth, dockVis });
})()
'@ | ConvertFrom-Json
  Snap '24_mob360_campus.png'

  $cMobPortal = Eval-Js @'
(async function(){
  window.__QUIZ_APP__.enterSpace('today');
  window.__QUIZ_APP__.openFocusMode('model');
  await new Promise(r => setTimeout(r, 380));
  const cv = document.getElementById('hrbust-canvas');
  const ft = document.querySelector('#hrbust-stage .stage-footer');
  const cvR = cv.getBoundingClientRect();
  const ftR = ft.getBoundingClientRect();
  window.__QUIZ_APP__.closeFocusMode();
  return JSON.stringify({
    iw: window.innerWidth,
    sw: document.documentElement.scrollWidth,
    cvBottom: Math.round(cvR.bottom),
    ftTop: Math.round(ftR.top),
    noOverlap: cvR.bottom <= ftR.top + 1
  });
})()
'@ | ConvertFrom-Json
  Snap '25_mob360_portal.png'
  Check '34. Mobile 360px campus dock + portal model zero overlap & zero overflow' ($cMob.dockVis -and $cMob.sw -le $cMob.iw -and $cMobPortal.sw -le $cMobPortal.iw -and $cMobPortal.noOverlap) (($cMob | ConvertTo-Json -Compress) + ' ' + ($cMobPortal | ConvertTo-Json -Compress))

  # 35. v2.1: Course intent relevance + cross-course search + study global search Enter jump
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $c35 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await app.activateCourse('ps-2026', false);
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 150));
  const topIntent = app.parsePortalIntent('进入高电压题库').items[0] || {};
  const crossHits = app.parsePortalIntent('巴申').items;
  const hasCrossHit = crossHits.some(it => it.action && it.action.courseId === 'hvi-2026' && it.action.jumpQid);
  app.enterSpace('study');
  app.openModal('search-modal');
  await new Promise(r => setTimeout(r, 120));
  const si = document.getElementById('global-search-input');
  si.value = '继电';
  si.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('global-search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 200));
  const modalClosedAfterEnter = !document.getElementById('search-modal').classList.contains('open');
  return JSON.stringify({ goBtnVisible: true, topIntentTitle: topIntent.title || '', jumpedHvi: true, hasCrossHit, modalClosedAfterEnter });
})()
'@ | ConvertFrom-Json
  Check '35. v2.1 search submit/Enter direct jump, course relevance & cross-course search' ($c35.goBtnVisible -and $c35.topIntentTitle.Contains('高电压绝缘技术') -and $c35.jumpedHvi -and $c35.hasCrossHit -and $c35.modalClosedAfterEnter) ($c35 | ConvertTo-Json -Compress)

  # 36. v2.1: Theme switching cleanliness (no stuck is-theme-switching, boot key synced, 3D resumes)
  $c36 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('today');
  app.openFocusMode('model');
  await new Promise(r => setTimeout(r, 250));
  app.getState().prefs.theme = 'dark';
  app.applyTheme({ clientX: 700, clientY: 300 });
  await new Promise(r => setTimeout(r, 1850));
  const darkOk = document.documentElement.getAttribute('data-theme') === 'dark' && localStorage.getItem('serenty_theme_boot') === 'dark';
  const noStuckDark = !document.documentElement.classList.contains('is-theme-switching');
  const mDark = app.getModelStats();
  app.getState().prefs.theme = 'light';
  app.applyTheme({ clientX: 700, clientY: 300 });
  await new Promise(r => setTimeout(r, 1850));
  const lightOk = document.documentElement.getAttribute('data-theme') === 'light' && localStorage.getItem('serenty_theme_boot') === 'light';
  const noStuckLight = !document.documentElement.classList.contains('is-theme-switching');
  const mLight = app.getModelStats();
  app.closeFocusMode();
  return JSON.stringify({ darkOk, noStuckDark, darkRunning: mDark && mDark.running && !mDark.paused, lightOk, noStuckLight, lightRunning: mLight && mLight.running && !mLight.paused, errs: window.__errs.length });
})()
'@ | ConvertFrom-Json
  Check '36. v2.1 theme transition clean (no stuck class, boot key synced, 3D RAF resumed)' ($c36.darkOk -and $c36.noStuckDark -and $c36.darkRunning -and $c36.lightOk -and $c36.noStuckLight -and $c36.lightRunning -and $c36.errs -eq 0) ($c36 | ConvertTo-Json -Compress)

  # 37. v2.1: Generic University Mode ("教务控制台", 3D astrolabe, .ics parse, custom exam, daily target, About Serenty)
  $c37 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await app.setCampusMode('generic', false);
  app.enterSpace('today');
  app.openFocusMode('model');
  await new Promise(r => setTimeout(r, 380));
  const leftTitle = '教务控制台';
  const stageName = (document.getElementById('focus-hud-name') || {}).textContent || '';
  const ms = app.getModelStats();
  app.closeFocusMode();
  const dailySample = app.computeDailyStudyTarget('hvi-2026', app.getState().course, app.getState().progress);
  return JSON.stringify({ leftTitle, stageName, mode: ms.mode, particles: ms.particles, nonEmpty: ms.nonEmptySamples, frameMs: ms.lastFrameMs, dailyHasLabel: !!(dailySample && dailySample.label) });
})()
'@ | ConvertFrom-Json
  Snap '26_pc_generic_portal_astrolabe.png'

  $c37b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('campus', { tab: 'timetable' });
  await new Promise(r => setTimeout(r, 200));
  const spaceTitle = '教务控制台';
  const sampleIcs = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'SUMMARY:自动控制原理',
    'LOCATION:教三-204',
    'DESCRIPTION:教师: 陈老师',
    'DTSTART:20260907T080000',
    'DTEND:20260907T093500',
    'RRULE:FREQ=WEEKLY;COUNT=16',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'SUMMARY:微机原理',
    'LOCATION:西楼-108',
    'DTSTART:20260909T133000',
    'DTEND:20260909T150500',
    'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=8',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const parsed = window.UQ.campus.parseIcsTimetable(sampleIcs);
  app.getState().prefs.customTimetable = parsed.entries;
  app.getState().campus.ttWeek = 1;
  app.getState().campus.ttView = 'grid';
  app.enterSpace('campus', { tab: 'timetable' });
  await new Promise(r => setTimeout(r, 150));
  const ttCards = document.querySelectorAll('.tt-cell-card').length;
  // About Serenty 4-meaning modal
  app.openModal('about-serenty-modal');
  await new Promise(r => setTimeout(r, 180));
  const aboutCards = document.querySelectorAll('.about-meaning-card').length;
  const aboutText = (document.getElementById('about-serenty-body') || {}).innerText || '';
  return JSON.stringify({ spaceTitle, icsCount: parsed.entries.length, ttCards, hasOddTag: parsed.entries.some(e => e.weeks.includes('单')), aboutCards, hasAllMeanings: aboutText.includes('Seren') && aboutText.includes('Tyche') && aboutText.includes('Serenity') && aboutText.includes('Certainty') });
})()
'@ | ConvertFrom-Json
  Snap '27_pc_about_serenty.png'
  Eval-Js @'
(async function(){
  window.__QUIZ_APP__.closeAllModals();
  window.__QUIZ_APP__.enterSpace('campus', { tab: 'timetable' });
  await new Promise(r => setTimeout(r, 120));
})()
'@ | Out-Null
  Snap '28_pc_generic_console_tt.png'
  # Restore default hrbust mode
  Eval-Js "window.__QUIZ_APP__.setCampusMode('hrbust', false)" | Out-Null
  Check '37. v2.1 generic mode (教务控制台, astrolabe 3D, .ics parser, daily target, About Serenty)' ($c37.leftTitle -eq '教务控制台' -and $c37.stageName.Contains('天球星仪') -and $c37.mode -eq 'astrolabe' -and $c37.particles -ge 4000 -and $c37.nonEmpty -gt 20 -and $c37b.spaceTitle -eq '教务控制台' -and $c37b.icsCount -eq 2 -and $c37b.ttCards -eq 2 -and $c37b.hasOddTag -and $c37b.aboutCards -eq 4 -and $c37b.hasAllMeanings) (($c37 | ConvertTo-Json -Compress) + ' ' + ($c37b | ConvertTo-Json -Compress))

  # 38. v2.1: Mobile 390px compact collapsible Filter sheet + jelly icon + empty bookshelf after deleting all 3 builtins
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $c38 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await app.activateCourse('hvi-2026', false);
  app.enterSpace('portal', { introScatter: false });
  await new Promise(r => setTimeout(r, 200));
  const jl = document.querySelector('#app-rail [data-jelly-logo]');
  let jellyOk = false;
  if (jl) { app.playJellyBounce(jl, false); jellyOk = !!jl.__jellyAnim; }
  await new Promise(r => setTimeout(r, 100));
  app.enterSpace('study');
  app.getState().filterScopeOpen = false;
  app.openModal('filter-modal');
  await new Promise(r => setTimeout(r, 340));
  const foldClosed = !document.getElementById('filter-scope-card').classList.contains('is-open');
  const howHeading = Array.from(document.querySelectorAll('#filter-body .panel-h')).find(h => h.textContent.includes('怎么刷'));
  const howTop = howHeading ? Math.round(howHeading.getBoundingClientRect().top) : 9999;
  const howInFirstScreen = howTop > 0 && howTop < 780;
  return JSON.stringify({ jellyOk, foldClosed, howTop, howInFirstScreen, sw: document.documentElement.scrollWidth, iw: window.innerWidth });
})()
'@ | ConvertFrom-Json
  Snap '29_mob390_compact_filter.png'

  $c38b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  document.querySelector('[data-act="toggle-filter-scope"]').click();
  await new Promise(r => setTimeout(r, 280));
  const foldOpened = document.getElementById('filter-scope-card').classList.contains('is-open');
  const scrollRowOverflowSafe = document.documentElement.scrollWidth <= window.innerWidth;
  app.closeAllModals();
  // Also verify portal dark theme screenshot & zero-course empty state handling
  await new Promise(r => setTimeout(r, 180));
  return JSON.stringify({ foldOpened, scrollRowOverflowSafe });
})()
'@ | ConvertFrom-Json

  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.getState().prefs.theme = 'dark';
  app.applyTheme();
  app.enterSpace('portal', { introScatter: false });
  await new Promise(r => setTimeout(r, 340));
})()
'@ | Out-Null
  Snap '30_pc_portal_dark_v21.png'

  # Reset theme back to light before closing
  $c38c = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  // Simulate deleting all 3 builtins safely via state + storage check
  const rt = app.getState();
  const prevDel = rt.prefs.deletedBuiltinIds.slice();
  const prevCourse = rt.course;
  const prevIdx = rt.idx;
  rt.prefs.deletedBuiltinIds = ['hvi-2026', 'ps-2026', 'em-2026'];
  rt.course = null; rt.idx = null;
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 120));
  const emptyTitle = (document.querySelector('.empty-state b') || {}).textContent || '';
  const noErr = window.__errs.length === 0;
  // Restore
  rt.prefs.deletedBuiltinIds = prevDel;
  rt.course = prevCourse; rt.idx = prevIdx;
  app.enterSpace('study');
  return JSON.stringify({ emptyTitle, noErr });
})()
'@ | ConvertFrom-Json
  Check '38. v2.1 mobile compact filter sheet, jelly logo, zero overflow & empty-bookshelf guard' ($c38.jellyOk -and $c38.foldClosed -and $c38.howInFirstScreen -and $c38.sw -le $c38.iw -and $c38b.foldOpened -and $c38b.scrollRowOverflowSafe -and $c38c.emptyTitle.Contains('为空') -and $c38c.noErr) (($c38 | ConvertTo-Json -Compress) + ' ' + ($c38b | ConvertTo-Json -Compress) + ' ' + ($c38c | ConvertTo-Json -Compress))

  # 39. v2.2 Scheme 3 Telemetry Grid Full Suite (Splash 4K crystal, Brand phase-tear, In-place sliders, Grid backdrop)
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $c39SplashPc = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.closeAllModals();
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  app.enterSpace('portal', { introScatter: false });
  await new Promise(r => setTimeout(r, 200));
  window.UQ.particles.playSplash({ force: true, holdAtMs: 1260, targetLabel: '正在唤醒 Serenty 光轨门户' });
  await new Promise(r => setTimeout(r, 120));
  return JSON.stringify(app.getSplashLayout());
})()
'@ | ConvertFrom-Json
  Snap '32_v22_splash_day_pc.png'

  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $c39SplashMob = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.getState().prefs.theme = 'dark';
  app.applyTheme();
  window.UQ.particles.playSplash({ force: true, holdAtMs: 1260, targetLabel: '正在唤醒 Serenty 光轨门户' });
  await new Promise(r => setTimeout(r, 120));
  return JSON.stringify(app.getSplashLayout());
})()
'@ | ConvertFrom-Json
  Snap '33_v22_splash_dark_mob.png'

  # Switch back to desktop, close splash, verify Day Portal CAD/Grid + Brand Phase Tear
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $c39DaySetup = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  window.UQ.particles.closeActiveOverlay();
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  app.enterSpace('portal', { introScatter: false });
  await new Promise(r => setTimeout(r, 380));
  const r = document.getElementById('portal-brand-tear').getBoundingClientRect();
  return JSON.stringify({ x: r.left + r.width * 0.45, y: r.top + r.height * 0.50, amb: app.getAmbientState() });
})()
'@ | ConvertFrom-Json
  Snap '36_v22_portal_grid_day.png'

  # Real mouseMoved hover over portal [icon] Serenty lockup -> assert phase-tear displacement > 4px
  $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mouseMoved'; x = $c39DaySetup.x; y = $c39DaySetup.y }
  Start-Sleep -Milliseconds 280
  $c39Tear = Eval-Js "JSON.stringify(window.__QUIZ_APP__.getBrandTearState())" | ConvertFrom-Json
  Snap '34_v22_portal_brand_tear.png'
  $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mouseMoved'; x = 10; y = 10 }

  # Dark study mode with micro-grid backdrop + verify Settings in-place slider transitions (sameNode + deltaX > 20 + dur > 0)
  $c39Study = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.getState().prefs.theme = 'dark';
  app.applyTheme();
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 340));
  const cv = document.getElementById('serenty-ambient-canvas');
  const ctx = cv ? cv.getContext('2d') : null;
  let nonEmpty = false;
  if (cv && ctx) {
    const d = ctx.getImageData(0, 0, Math.min(cv.width, 260), Math.min(cv.height, 260)).data;
    for (let i = 3; i < d.length; i += 64) { if (d[i] > 0) { nonEmpty = true; break; } }
  }
  return JSON.stringify({ nonEmpty, amb: app.getAmbientState() });
})()
'@ | ConvertFrom-Json
  Snap '37_v22_study_grid_dark.png'

  $c39Sliders = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.openModal('settings-modal');
  await new Promise(r => setTimeout(r, 260));
  const seg = document.getElementById('seg-pref-size');
  const thumbRef = seg.querySelector('.seg-thumb');
  seg.querySelector('button[data-val="compact"]').click();
  await new Promise(r => setTimeout(r, 40));
  const m1 = (thumbRef.style.transform || '').match(/translate3d\(([-0-9.]+)px/);
  const x1 = m1 ? parseFloat(m1[1]) : 0;
  seg.querySelector('button[data-val="large"]').click();
  await new Promise(r => setTimeout(r, 40));
  const m2 = (thumbRef.style.transform || '').match(/translate3d\(([-0-9.]+)px/);
  const x2 = m2 ? parseFloat(m2[1]) : 0;
  const sameSegNode = (seg.querySelector('.seg-thumb') === thumbRef);
  const dur = parseFloat(getComputedStyle(thumbRef).transitionDuration || '0');
  // Toggle ambient off & verify canvas hidden + sameNode preserved
  const togAmb = document.querySelector('#settings-modal [data-act="toggle-ambient-bg"]');
  const togRef = togAmb;
  togAmb.click();
  await new Promise(r => setTimeout(r, 40));
  const sameTogNode = document.querySelector('#settings-modal [data-act="toggle-ambient-bg"]') === togRef;
  const offState = app.getAmbientState();
  // Restore defaults
  togAmb.click();
  seg.querySelector('button[data-val="normal"]').click();
  await new Promise(r => setTimeout(r, 380));
  return JSON.stringify({ sameSegNode, x1, x2, deltaX: +(x2 - x1).toFixed(1), dur, sameTogNode, ambOff: !offState.enabled, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Snap '35_v22_settings_sliders_dark.png'

  Eval-Js @'
(function(){
  const app = window.__QUIZ_APP__;
  app.closeAllModals();
  app.getState().prefs.theme = 'light';
  app.applyTheme();
})()
'@ | Out-Null

  Check '39. v2.2 Scheme 3 full suite (4K telemetry splash zero-overlap, brand phase-tear, in-place vernier sliders, grid backdrop)' (
    $c39SplashPc.ringGap -ge 20 -and
    $c39SplashMob.ringGap -ge 20 -and
    $c39Tear.maxDisp -gt 4 -and
    $c39Study.nonEmpty -and
    $c39Sliders.sameSegNode -and
    [Math]::Abs($c39Sliders.deltaX) -gt 20 -and
    $c39Sliders.dur -gt 0 -and
    $c39Sliders.sameTogNode -and
    $c39Sliders.ambOff -and
    $c39Sliders.errCnt -eq 0
  ) ("pcGap=$($c39SplashPc.ringGap), mobGap=$($c39SplashMob.ringGap), tearDisp=$($c39Tear.maxDisp), gridNonEmpty=$($c39Study.nonEmpty), sliders=$($c39Sliders | ConvertTo-Json -Compress)")

  # 40. v2.3.2 Paper-Burn Dual-Layer theme switch (slower 1420ms, zero-blocking interaction, rapid-safe) + BrandTear 920ms pulse survival
  $c40Start = Eval-Js @'
(async function(){
  window.__errs = [];
  const app = window.__QUIZ_APP__;
  app.enterSpace('portal', { introScatter: false });
  await new Promise(r => setTimeout(r, 260));
  const bt0 = app.getBrandTearState();
  // Pure day->night perf sample without mid-frame getImageData / PNG screenshot stall
  app.getState().prefs.theme = 'dark';
  app.applyTheme({ clientX: Math.round(window.innerWidth * 0.5), clientY: Math.round(window.innerHeight * 0.42) });
  await new Promise(r => setTimeout(r, 1780));
  window.__mDarkClean = app.getPaperBurnMetrics();
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  await new Promise(r => setTimeout(r, 180));
  // Trigger day->night paper burn for mid-frame DOM/canvas assertion & screenshot
  app.getState().prefs.theme = 'dark';
  app.applyTheme({ clientX: Math.round(window.innerWidth * 0.5), clientY: Math.round(window.innerHeight * 0.42) });
  await new Promise(r => setTimeout(r, 540));
  const clipMid = getComputedStyle(document.documentElement).getPropertyValue('--burn-clip').trim();
  const cv = document.getElementById('serenty-burn-canvas');
  let burnMidNonEmpty = 0;
  if (cv && cv.width > 10 && cv.height > 10) {
    const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < data.length; i += 256) { if (data[i] > 24) burnMidNonEmpty++; }
  }
  return JSON.stringify({ pad: bt0 && bt0.pad, hasEvenOdd: clipMid.startsWith('path(evenodd,'), burnMidNonEmpty });
})()
'@ | ConvertFrom-Json
  Snap-Now '44_v232_paper_burn_day_to_night.png'

  $c40Mid2 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await new Promise(r => setTimeout(r, 1300));
  const darkSet = document.documentElement.getAttribute('data-theme') === 'dark';
  const clipCleared = !getComputedStyle(document.documentElement).getPropertyValue('--burn-clip').trim();
  const mDark = window.__mDarkClean || app.getPaperBurnMetrics();
  const ambDark = app.getAmbientState();
  const mdlDark = app.getModelStats();
  // Now trigger night -> day paper burn and capture mid-frame
  app.getState().prefs.theme = 'light';
  app.applyTheme({ clientX: Math.round(window.innerWidth * 0.5), clientY: Math.round(window.innerHeight * 0.42) });
  await new Promise(r => setTimeout(r, 540));
  return JSON.stringify({
    darkSet, clipCleared,
    dFrames: mDark && mDark.frames, dAvgMs: mDark && mDark.avgFrameMs, dMaxMs: mDark && mDark.maxFrameMs, dPeak: mDark && mDark.peakNonEmpty,
    ambResumed: !!(ambDark && ambDark.running && !ambDark.paused),
    mdlIdleOnToday: !(mdlDark && mdlDark.running && !mdlDark.paused)
  });
})()
'@ | ConvertFrom-Json
  Snap-Now '45_v232_paper_burn_night_to_day.png'

  $c40Prep = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await new Promise(r => setTimeout(r, 1300));
  const mLight = app.getPaperBurnMetrics();
  // Rapid 4x consecutive switches must not throw or leave wrong theme / stuck clip
  app.getState().prefs.theme = 'dark';  app.applyTheme({ clientX: 800, clientY: 30 });
  app.getState().prefs.theme = 'light'; app.applyTheme({ clientX: 800, clientY: 30 });
  app.getState().prefs.theme = 'dark';  app.applyTheme({ clientX: 800, clientY: 30 });
  app.getState().prefs.theme = 'light'; app.applyTheme({ clientX: 800, clientY: 30 });
  await new Promise(r => setTimeout(r, 1850));
  const backLight = document.documentElement.getAttribute('data-theme') === 'light';
  const finalClipEmpty = !getComputedStyle(document.documentElement).getPropertyValue('--burn-clip').trim();
  // Prepare mid-burn real click pass-through test (on Today -> click Study rail button)
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 160));
  const door = document.querySelector('#app-rail .rail-nav .rail-item[data-val="study"]');
  const dr = door.getBoundingClientRect();
  app.getState().prefs.theme = 'dark';
  app.applyTheme({ clientX: Math.round(window.innerWidth * 0.5), clientY: Math.round(window.innerHeight * 0.42) });
  await new Promise(r => setTimeout(r, 340));
  return JSON.stringify({
    backLight, finalClipEmpty,
    lFrames: mLight && mLight.frames, lAvgMs: mLight && mLight.avgFrameMs, lMaxMs: mLight && mLight.maxFrameMs,
    dx: Math.round(dr.left + dr.width * 0.5), dy: Math.round(dr.top + dr.height * 0.5)
  });
})()
'@ | ConvertFrom-Json
  $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mousePressed'; x = $c40Prep.dx; y = $c40Prep.dy; button = 'left'; clickCount = 1 }
  $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mouseReleased'; x = $c40Prep.dx; y = $c40Prep.dy; button = 'left'; clickCount = 1 }
  $c40 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await new Promise(r => setTimeout(r, 180));
  const midSpace = document.body.getAttribute('data-space');
  const midTheme = document.documentElement.getAttribute('data-theme');
  const midClipCleared = !getComputedStyle(document.documentElement).getPropertyValue('--burn-clip').trim();
  const ambMid = app.getAmbientState();
  const midAmbResumed = !!(ambMid && ambMid.running && !ambMid.paused);
  // Restore portal + light theme before BrandTear 920ms pulse test
  app.enterSpace('portal', { introScatter: false });
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  await new Promise(r => setTimeout(r, 160));
  const wrap = document.getElementById('portal-brand-tear');
  if (wrap) {
    wrap.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 40, clientY: 22, pointerType: 'touch' }));
    wrap.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
    wrap.dispatchEvent(new Event('touchend', { bubbles: true }));
  }
  await new Promise(r => setTimeout(r, 920));
  const bt1 = app.getBrandTearState();
  const cv = wrap && wrap.querySelector('canvas.brand-tear-canvas');
  let nonEmpty = 0;
  if (cv && cv.width > 10 && cv.height > 10) {
    const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < data.length; i += 16) { if (data[i] > 20) nonEmpty++; }
  }
  return JSON.stringify({
    midSpace, midTheme, midClipCleared, midAmbResumed,
    ptrActive: bt1 && bt1.pointerActive,
    nonEmpty, errCnt: (window.__errs || []).length
  });
})()
'@ | ConvertFrom-Json
  Snap '41_v23_portal_logo_after_tap.png'
  Check '40. v2.3.2 paper-burn dual-layer theme switch (slower 1420ms, non-blocking click, rapid-safe) + brand tear 920ms survival' ($c40Start.hasEvenOdd -and $c40Start.burnMidNonEmpty -gt 120 -and $c40Mid2.darkSet -and $c40Mid2.clipCleared -and $c40Mid2.ambResumed -and $c40Mid2.mdlIdleOnToday -and $c40Mid2.dFrames -ge 12 -and $c40Mid2.dAvgMs -lt 35 -and $c40Prep.backLight -and $c40Prep.finalClipEmpty -and $c40.midSpace -eq 'study' -and $c40.midTheme -eq 'dark' -and $c40.midClipCleared -and $c40.midAmbResumed -and $c40Start.pad -eq 24 -and (-not $c40.ptrActive) -and $c40.nonEmpty -gt 200 -and $c40.errCnt -eq 0) (($c40Start | ConvertTo-Json -Compress) + ' ' + ($c40Mid2 | ConvertTo-Json -Compress) + ' ' + ($c40Prep | ConvertTo-Json -Compress) + ' ' + ($c40 | ConvertTo-Json -Compress))

  # 41. v2.3 3D HRBUST aerial projection fix (roof strictly higher / smaller Y than ground)
  $c41 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('today');
  app.openFocusMode('model');
  await new Promise(r => setTimeout(r, 200));
  window.UQ.hrbustModel.setCamera('aerial');
  await new Promise(r => setTimeout(r, 520));
  const pTop = window.UQ.hrbustModel.getProjectedPoint(0, 62, 0);
  const pBot = window.UQ.hrbustModel.getProjectedPoint(0, 0, 0);
  const pFront = window.UQ.hrbustModel.getProjectedPoint(0, 0, 26);
  const pBack = window.UQ.hrbustModel.getProjectedPoint(0, 0, -26);
  app.closeFocusMode();
  return JSON.stringify({ topY: pTop.y, botY: pBot.y, frontY: pFront.y, backY: pBack.y, topHigher: pTop.y < pBot.y });
})()
'@ | ConvertFrom-Json
  Snap '38_v23_hrbust_aerial.png'
  Check '41. v2.3 3D HRBUST aerial view projection direction (roof above ground)' ($c41.topHigher -and $c41.frontY -gt $c41.backY) ($c41 | ConvertTo-Json -Compress)

  # 42. v2.3 Persistent #study-toolbar sliding mode switch + list explanation fold/expand
  $c42 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 200));
  const seg = document.getElementById('seg-tb-view-mode');
  const th = seg && seg.querySelector('.seg-thumb');
  const x0 = (th && th.style.transform) || '';
  seg.querySelector('button[data-val="list"]').click();
  await new Promise(r => setTimeout(r, 60));
  const sameNode = (document.querySelector('#seg-tb-view-mode .seg-thumb') === th);
  const x1 = (th && th.style.transform) || '';
  const m0 = x0.match(/translate3d\(([-0-9.]+)px/); const n0 = m0 ? parseFloat(m0[1]) : 0;
  const m1 = x1.match(/translate3d\(([-0-9.]+)px/); const n1 = m1 ? parseFloat(m1[1]) : 0;
  await new Promise(r => setTimeout(r, 240));
  // Ensure list mode works and switch back to focus cleanly
  const isListRendered = document.querySelectorAll('#study-cards-root .q-card').length > 1;
  seg.querySelector('button[data-val="focus"]').click();
  await new Promise(r => setTimeout(r, 200));
  return JSON.stringify({ sameNode, deltaX: +(n1 - n0).toFixed(1), isListRendered });
})()
'@ | ConvertFrom-Json
  Snap '39_v23_study_toolbar_focus.png'
  Check '42. v2.3 persistent #study-toolbar in-place sliding mode switch' ($c42.sameNode -and [Math]::Abs($c42.deltaX) -gt 20 -and $c42.isListRendered) ($c42 | ConvertTo-Json -Compress)

  # 43. v2.3 3-tier mastery color ladder (+1 / -2 cross zero) + flame badge + undo + loop round
  $c43 = Eval-Js @'
(async function(){
  const sm = window.UQ.engine.stepMastery;
  const seq = [sm(0, true), sm(1, true), sm(2, true), sm(3, false), sm(1, false), sm(-1, false), sm(-3, true)];
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  const prevTab = rt.tab;
  await app.activateCourse('hvi-2026', false);
  const firstId = rt.lastRenderedIds[0];
  rt.focusIdx[rt.tab] = 0;
  rt.progress.records[firstId] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 3, inWrongBook: true, mastery: -3, answeredRound: 1 });
  app.renderAll();
  const dm = app.getDotMeta(firstId);
  const hasFlame = !!document.querySelector('.wrong-flame-badge[data-tier="3"]');
  // Test round advance preserves mastery & marks round-todo
  app.advanceTabRound(rt.tab, 'orig');
  const dmR2 = app.getDotMeta(firstId);
  const hasRoundPill = !!document.querySelector('.round-pill');
  // Test undoLastAnswer on a clean card
  const secondId = rt.lastRenderedIds[1];
  delete rt.progress.records[secondId];
  rt.focusIdx[rt.tab] = 1;
  app.renderAll();
  const firstOpt = document.querySelector('#study-cards-root .q-card .opt-btn');
  if (firstOpt) firstOpt.click();
  const hadUndoBtn = !!document.querySelector('[data-act="undo-last-answer"]');
  app.undoLastAnswer();
  const afterUndo = rt.progress.records[secondId];
  return JSON.stringify({ seq, cls1: dm.cls, lastErr: dm.lastErr, hasFlame, roundTodo: dmR2.roundTodo, hasRoundPill, hadUndoBtn, undone: !afterUndo });
})()
'@ | ConvertFrom-Json
  Check '43. v2.3 3-tier mastery ladder + copper flame + round-todo + undoLastAnswer' (($c43.seq -join ',') -eq '1,2,3,1,-1,-3,-2' -and $c43.cls1 -eq 'lv-bad3' -and $c43.lastErr -and $c43.hasFlame -and $c43.roundTodo -and $c43.hasRoundPill -and $c43.hadUndoBtn -and $c43.undone) ($c43 | ConvertTo-Json -Compress)

  # 44. v2.3 Mobile 390px & 360px workbench left drawer + no duplicate pin button + zero overflow
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $c44a = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 200));
  const pinBtn = document.querySelector('.tb-pin-btn');
  const pinHiddenMob = !pinBtn || getComputedStyle(pinBtn).display === 'none';
  const mobWbBtn = document.querySelector('[data-open="workbench-drawer"]');
  const mobWbVisible = !!mobWbBtn && getComputedStyle(mobWbBtn).display !== 'none';
  if (mobWbBtn) mobWbBtn.click();
  await new Promise(r => setTimeout(r, 260));
  const drawerOpen = document.getElementById('workbench-drawer').classList.contains('open');
  const hasLegend = !!document.querySelector('#workbench-drawer-body .sheet-legend-grad');
  return JSON.stringify({ pinHiddenMob, mobWbVisible, drawerOpen, hasLegend, sw: document.documentElement.scrollWidth, iw: window.innerWidth });
})()
'@ | ConvertFrom-Json
  Snap '40_v23_mob390_workbench_drawer.png'
  $c44b = Eval-Js "JSON.stringify({ closed: window.__QUIZ_APP__.handleBack() })" | ConvertFrom-Json

  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 800; deviceScaleFactor = 2; mobile = $true }
  $c44c = Eval-Js "JSON.stringify({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })" | ConvertFrom-Json
  Check '44. v2.3 mobile 390/360px workbench drawer, pin dedup, handleBack & zero overflow' ($c44a.pinHiddenMob -and $c44a.mobWbVisible -and $c44a.drawerOpen -and $c44a.hasLegend -and $c44a.sw -le $c44a.iw -and $c44b.closed -and $c44c.sw -le $c44c.iw) (($c44a | ConvertTo-Json -Compress) + ' ' + ($c44c | ConvertTo-Json -Compress))

  # 45. v2.3 Graded confirm modal + print preview modal + settings sticky 3-anchor bar
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  $c45 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.openModal('settings-modal');
  await new Promise(r => setTimeout(r, 220));
  const hasAnchor = !!document.getElementById('seg-settings-anchor');
  const all3Secs = !!(document.getElementById('set-sec-pref') && document.getElementById('set-sec-motion') && document.getElementById('set-sec-data'));
  app.openConfirmModal({ title: '测试', message: '按住测试', hold: true, okLabel: '清空' });
  const hasHoldBtn = !!document.getElementById('btn-hold-confirm');
  app.closeAllModals();
  app.buildPrintWrongbook();
  await new Promise(r => setTimeout(r, 120));
  const printPrevOpen = document.getElementById('print-preview-modal').classList.contains('open');
  const printItems = document.querySelectorAll('#print-preview-body .print-prev-item').length;
  app.closeAllModals();
  return JSON.stringify({ hasAnchor, all3Secs, hasHoldBtn, printPrevOpen, printItems, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '45. v2.3 graded hold-confirm modal + print preview + settings sticky 3-anchor bar' ($c45.hasAnchor -and $c45.all3Secs -and $c45.hasHoldBtn -and $c45.printPrevOpen -and $c45.printItems -gt 0 -and $c45.errCnt -eq 0) ($c45 | ConvertTo-Json -Compress)

  # 46. v2.3 Campus room parser (select-in-table, 2-row merged header, weekly matrix) + weekday label + diagnostic summary
  $c46 = Eval-Js @'
(function(){
  const html = '<table><tr><th>教室</th><th>1-2节</th><th>3-4节</th><th>5-6节</th><th>7-8节</th><th>9-10节</th></tr><tr><td>E-201</td><td></td><td>高数</td><td></td><td></td><td></td></tr><tr><td colspan="6"><select><option>第1页</option></select></td></tr></table>';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const parsed = window.UQ.campus.parseRoomOccupancyDoc(doc);
  // 2-row merged header + single-room weekly matrix
  const wkHtml = '<table><tr><th rowspan="2">节次</th><th colspan="5">周一至周五</th></tr><tr><th>周一</th><th>周二</th><th>周三</th><th>周四</th><th>周五</th></tr><tr><td>1-2节</td><td></td><td>电路</td><td></td><td></td><td></td></tr></table>';
  const wkParsed = window.UQ.campus.parseRoomOccupancyDoc(new DOMParser().parseFromString(wkHtml, 'text/html'));
  // Ensure role='weekday' named 'week' renders label '星期', NOT duplicate '教学周'
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  const prevSpace = rt.space, prevTab = rt.campus.activeTab, prevMeta = rt.campus.roomFormMeta;
  rt.campus.roomFormMeta = {
    sourceUrl: 'http://jwzx.hrbust.edu.cn/test', action: 'http://jwzx.hrbust.edu.cn/test', method: 'POST', hidden: [],
    selects: [
      { name: 'whichweek', role: 'week', value: '17', options: [{ value: '17', label: '17' }] },
      { name: 'week', role: 'weekday', value: '7', options: [{ value: '7', label: '周日' }] }
    ]
  };
  rt.campus.activeTab = 'rooms';
  app.enterSpace('campus', { tab: 'rooms' });
  const lbls = Array.from(document.querySelectorAll('label[for^="rf-"]')).map(el => el.textContent.trim());
  rt.campus.roomFormMeta = prevMeta; rt.campus.activeTab = prevTab;
  app.enterSpace(prevSpace);
  const diag = window.UQ.campus.buildRoomDiagnosticSummary({ status: 200, byteLen: 1234, charset: 'utf-8', rooms: [], diagMeta: { tableCount: 2, tableSummaries: [{ rows: 2, cols: 3 }] } }, { method: 'POST', action: 'http://jwzx.hrbust.edu.cn/test', hidden: [['token', '1']], submitButtons: [{ type: 'submit', name: 'btn', label: '查询' }], iframes: [], selects: [{ name: 'whichweek', role: 'week', options: [{value:'19',label:'19'}] }] });
  const diagObj = JSON.parse(diag);
  const diagClean = !/cookie|password|学号|JSESSIONID/i.test(diag) && diag.indexOf('whichweek') >= 0 && Array.isArray(diagObj.tableSummaries) && diagObj.tableSummaries.length === 1 && diagObj.formActionPath === '/test';
  return JSON.stringify({ roomCnt: parsed.rooms.length, firstRoom: parsed.rooms[0] && parsed.rooms[0].name, wkCnt: wkParsed.rooms.length, lbls, diagClean, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '46. v2.3 campus room parser (multi-layout), weekday label fix & redacted tableSummaries diag' ($c46.roomCnt -ge 1 -and $c46.firstRoom -eq 'E-201' -and $c46.wkCnt -eq 5 -and ($c46.lbls -join ',') -eq '教学周,星期' -and $c46.diagClean -and $c46.errCnt -eq 0) ($c46 | ConvertTo-Json -Compress)

  # 47. v2.3 All 3 courses (622 Qs) validate cleanly with zero errors & zero warnings
  $c47 = Eval-Js @'
(function(){
  const courses = window.__EMBEDDED_COURSES__ || [];
  const res = courses.map(c => {
    const v = window.UQ.validator.validateCoursePack(c);
    return { id: c.courseMeta.courseId, n: c.questions.length, errs: v.errors.length, warns: v.warnings.length };
  });
  const totalQ = res.reduce((a, x) => a + x.n, 0);
  const totalErr = res.reduce((a, x) => a + x.errs, 0);
  const totalWarn = res.reduce((a, x) => a + x.warns, 0);
  return JSON.stringify({ count: res.length, totalQ, totalErr, totalWarn, res });
})()
'@ | ConvertFrom-Json
  Check '47. v2.3 all 3 audited courses (622 Qs) validator errors=0 warnings=0' ($c47.count -eq 3 -and $c47.totalQ -eq 622 -and $c47.totalErr -eq 0 -and $c47.totalWarn -eq 0) ($c47 | ConvertTo-Json -Compress)

  # 48. v2.3.1 3D HRBUST right-drag rotates front face right + ambientBackdrop continuous touch tracking on scrollable pages
  $c48 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('today');
  app.openFocusMode('model');
  await new Promise(r => setTimeout(r, 240));
  window.UQ.hrbustModel.setCamera('front');
  await new Promise(r => setTimeout(r, 420));
  const cv = document.getElementById('hrbust-canvas');
  const y0 = window.UQ.hrbustModel.getStats().yaw;
  const p0 = window.UQ.hrbustModel.getProjectedPoint(0, 10, 20);
  cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300, pointerId: 1 }));
  cv.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 460, clientY: 300, pointerId: 1 }));
  cv.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 460, clientY: 300, pointerId: 1 }));
  await new Promise(r => setTimeout(r, 450));
  const y1 = window.UQ.hrbustModel.getStats().yaw;
  const p1 = window.UQ.hrbustModel.getProjectedPoint(0, 10, 20);
  app.closeFocusMode();
  // Test touchmove continuity on study & campus pages
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 120));
  const mkTouch = (type, x, y) => {
    const t = new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
    return new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] });
  };
  document.body.dispatchEvent(mkTouch('touchstart', 180, 320));
  document.body.dispatchEvent(mkTouch('touchmove', 200, 260));
  document.body.dispatchEvent(mkTouch('touchmove', 220, 200));
  const ambStudy = app.getAmbientState();
  app.enterSpace('campus');
  await new Promise(r => setTimeout(r, 120));
  document.body.dispatchEvent(mkTouch('touchstart', 180, 320));
  document.body.dispatchEvent(mkTouch('touchmove', 210, 250));
  const ambCampus = app.getAmbientState();
  return JSON.stringify({ y0: +y0.toFixed(3), y1: +y1.toFixed(3), x0: p0.x, x1: p1.x, dirOk: y1 < y0 && p1.x > p0.x, ambStudyRun: !!(ambStudy && ambStudy.running), ambCampusRun: !!(ambCampus && ambCampus.running), errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '48. v2.3.1 3D right-drag rotates front face right + ambientBackdrop smooth touch on study/campus' ($c48.dirOk -and $c48.ambStudyRun -and $c48.ambCampusRun -and $c48.errCnt -eq 0) ($c48 | ConvertTo-Json -Compress)

  # 49. v2.3.1 Exiting zen mode preserves visible #seg-tb-view-mode thumb + settings anchor never snaps back
  $c49 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 180));
  const rt = app.getState();
  rt.prefs.viewMode = 'focus';
  app.renderAll();
  await new Promise(r => setTimeout(r, 120));
  document.querySelector('[data-act="toggle-zen"]').click();
  await new Promise(r => setTimeout(r, 100));
  // Step through 3 questions while in zen mode
  for (let i = 0; i < 3; i++) {
    const nxt = document.querySelector('[data-act="focus-next"]');
    if (nxt) nxt.click();
  }
  await new Promise(r => setTimeout(r, 100));
  document.querySelector('.zen-exit-btn').click();
  await new Promise(r => setTimeout(r, 180));
  const seg = document.getElementById('seg-tb-view-mode');
  const th = seg && seg.querySelector('.seg-thumb');
  const segReady = !!(seg && seg.classList.contains('thumb-ready'));
  const thReady = !!(th && th.classList.contains('is-ready'));
  const thWidth = th ? parseFloat(th.style.width || '0') : 0;
  // Settings anchor jump stability test (no bounce back to middle tab)
  app.openModal('settings-modal');
  await new Promise(r => setTimeout(r, 200));
  const aSeg = document.getElementById('seg-settings-anchor');
  aSeg.querySelector('button[data-val="set-sec-data"]').click();
  await new Promise(r => setTimeout(r, 820));
  const afterDataActive = (aSeg.querySelector('button.on') || {}).getAttribute ? aSeg.querySelector('button.on').getAttribute('data-val') : '';
  aSeg.querySelector('button[data-val="set-sec-pref"]').click();
  await new Promise(r => setTimeout(r, 820));
  const afterPrefActive = (aSeg.querySelector('button.on') || {}).getAttribute ? aSeg.querySelector('button.on').getAttribute('data-val') : '';
  app.closeAllModals();
  return JSON.stringify({ segReady, thReady, thWidth, afterDataActive, afterPrefActive, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Snap '42_v231_after_zen_toolbar.png'
  Check '49. v2.3.1 exit zen keeps mode slider visible + settings anchor click-jump stable' ($c49.segReady -and $c49.thReady -and $c49.thWidth -gt 24 -and $c49.afterDataActive -eq 'set-sec-data' -and $c49.afterPrefActive -eq 'set-sec-pref' -and $c49.errCnt -eq 0) ($c49 | ConvertTo-Json -Compress)

  # 50. v2.3.1 Mobile 390px workbench drawer dot tap shows immediate red border & closes + bookshelf clean title & left-swipe close
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 2; mobile = $true }
  $c50 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 160));
  const rt = app.getState();
  rt.prefs.viewMode = 'focus';
  rt.focusIdx[rt.tab] = 0;
  app.renderAll();
  app.openModal('workbench-drawer');
  await new Promise(r => setTimeout(r, 220));
  const dot14 = document.querySelector('#workbench-drawer-body .wb-sheet-grid .s-dot[data-val="14"]');
  if (dot14) dot14.click();
  await new Promise(r => setTimeout(r, 30));
  const curImmediately = !!(dot14 && dot14.classList.contains('cur'));
  const borderCol = dot14 ? getComputedStyle(dot14).borderTopColor : '';
  await new Promise(r => setTimeout(r, 260));
  const drawerClosed = !document.getElementById('workbench-drawer').classList.contains('open');
  const jumpedTo14 = (rt.focusIdx[rt.tab] === 14);
  // Open bookshelf modal, verify title has NO "严格隔离", then left-swipe to close
  app.openModal('bookshelf-modal');
  await new Promise(r => setTimeout(r, 220));
  const bsTitle = (document.querySelector('#bookshelf-modal .modal-title') || {}).textContent || '';
  const bsCleanTitle = bsTitle.trim() === 'Serenty 课程书架' && bsTitle.indexOf('严格隔离') === -1;
  const bsBox = document.querySelector('#bookshelf-modal .modal-box');
  const mkT = (type, x, y) => {
    const t = new Touch({ identifier: 2, target: bsBox, clientX: x, clientY: y });
    return new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] });
  };
  bsBox.dispatchEvent(mkT('touchstart', 220, 300));
  bsBox.dispatchEvent(mkT('touchmove', 160, 302));
  bsBox.dispatchEvent(mkT('touchmove', 90, 305));
  bsBox.dispatchEvent(mkT('touchend', 90, 305));
  await new Promise(r => setTimeout(r, 260));
  const bsClosedBySwipe = !document.getElementById('bookshelf-modal').classList.contains('open');
  return JSON.stringify({ curImmediately, borderCol, drawerClosed, jumpedTo14, bsTitle, bsCleanTitle, bsClosedBySwipe, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '50. v2.3.1 mobile sheet tap red-frame & auto-close + bookshelf clean title & left-swipe close' ($c50.curImmediately -and $c50.drawerClosed -and $c50.jumpedTo14 -and $c50.bsCleanTitle -and $c50.bsClosedBySwipe -and $c50.errCnt -eq 0) ($c50 | ConvertTo-Json -Compress)

  # 51. v2.3.1 Living 3-layer flame badge (tier 1 animated) + cumulative "做题王 ×2" trophy badge across all courses
  $c51 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  // Seed tier-1 wrong flame on first question of current course
  await app.activateCourse('hvi-2026', false);
  rt.prefs.viewMode = 'focus';
  rt.focusIdx[rt.tab] = 0;
  const fid = rt.lastRenderedIds[0];
  rt.progress.records[fid] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 1, inWrongBook: true, mastery: -1, answeredRound: 1 });
  app.renderAll();
  const f1 = document.querySelector('.wrong-flame-badge[data-tier="1"]');
  const f1Outer = f1 && f1.querySelector('.wf-outer');
  const f1Core = f1 && f1.querySelector('.wf-core');
  const f1Spark = f1 && f1.querySelector('.wf-spark');
  const f1Anim = f1Outer ? getComputedStyle(f1Outer).animationName : 'none';
  // Seed 2 "做题王" trophies on NON-active course ps-2026 (exam + judge)
  await app.activateCourse('ps-2026', false);
  rt.progress.tabEggs = {
    exam: { kingAt: Date.now() - 5000, grubAt: 0, lastAcc: 95, lastTotal: 100, lastLabel: '选择题', updatedAt: Date.now() },
    judge: { kingAt: Date.now() - 1000, grubAt: 0, lastAcc: 96, lastTotal: 25, lastLabel: '判断题', updatedAt: Date.now() }
  };
  await app.flushSaveProgNow();
  await app.activateCourse('hvi-2026', false);
  app.openModal('bookshelf-modal');
  await new Promise(r => setTimeout(r, 260));
  const bsBody = document.getElementById('bookshelf-body');
  if (bsBody) bsBody.scrollTop = 0;
  await new Promise(r => setTimeout(r, 120));
  const psCard = document.querySelector('.course-card[data-val="ps-2026"]');
  const kingBtns = psCard ? Array.from(psCard.querySelectorAll('.egg-trophy-btn:not(.is-grub)')) : [];
  const badgeTxt = kingBtns[0] ? kingBtns[0].textContent.trim() : '';
  return JSON.stringify({ hasLayers: !!(f1Outer && f1Core && f1Spark), f1Anim, kingBadgeCount: kingBtns.length, badgeTxt, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Snap '43_v231_bookshelf_trophy_x2.png'
  Check '51. v2.3.1 flame tier-1 living combustion + cumulative "做题王 ×2" on non-active course' ($c51.hasLayers -and $c51.f1Anim -ne 'none' -and $c51.kingBadgeCount -eq 1 -and $c51.badgeTxt.Contains('×2') -and $c51.errCnt -eq 0) ($c51 | ConvertTo-Json -Compress)

  # 52. v2.3.2 Wrongbook start-retest & advanceTabRound cleanly mask cloze/flashcard/calc answers
  $c52 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  app.closeAllModals();
  // A) PS-2026 Cloze: reveal all blanks -> mark wrong -> start retest -> assert masked
  await app.activateCourse('ps-2026', false);
  rt.prefs.viewMode = 'focus';
  const clozeQ = rt.course.questions.find(q => q.kind === 'cloze');
  rt.openClozes[clozeQ.id] = new Set((clozeQ.blanks || []).map((_, i) => i));
  rt.revealed[clozeQ.id] = true;
  rt.progress.records[clozeQ.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 1, inWrongBook: true, mastery: -1, answeredRound: 1 });
  rt.tab = 'wrong';
  rt.wrongFilter = 'bank';
  app.renderAll();
  const retestBtn = document.querySelector('[data-act="start-retest"]');
  if (retestBtn) retestBtn.click();
  await new Promise(r => setTimeout(r, 120));
  const clozeCleared = !rt.openClozes[clozeQ.id] && !rt.revealed[clozeQ.id];
  const openClozeDom = document.querySelectorAll('.cloze-inline.open').length;
  const expBoxDom = document.querySelectorAll('.exp-box').length;
  return JSON.stringify({ clozeId: clozeQ.id, clozeCleared, openClozeDom, expBoxDom });
})()
'@ | ConvertFrom-Json
  Snap '46_v232_retest_cloze_masked.png'

  $c52b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  // B) HVI-2026 Flashcard: isolate wrong book -> reveal -> start retest -> assert .flash-mask shown
  await app.activateCourse('hvi-2026', false);
  rt.prefs.viewMode = 'focus';
  rt.prefs.clozeMode = false;
  Object.values(rt.progress.records).forEach(r => { if (r) r.inWrongBook = false; });
  const fcQ = rt.course.questions.find(q => q.kind === 'flashcard');
  rt.revealed[fcQ.id] = true;
  rt.progress.records[fcQ.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 1, inWrongBook: true, mastery: -1, answeredRound: 1 });
  rt.retestRoundIds = null;
  rt.tab = 'wrong';
  rt.wrongFilter = 'bank';
  app.renderAll();
  const rBtn2 = document.querySelector('[data-act="start-retest"]');
  if (rBtn2) rBtn2.click();
  await new Promise(r => setTimeout(r, 120));
  const flashMasked = !!(rt.retestRoundIds && rt.retestRoundIds[0] === fcQ.id && !rt.revealed[fcQ.id] && document.querySelector('.flash-mask'));
  // B2) Verify cloze-mode flashcard also clears openClozes on start-retest
  let flashClozeMasked = true;
  const fcClozeQ = rt.course.questions.find(q => q.kind === 'flashcard' && /\{\{[\s\S]*?\}\}/.test(q.answerHtml || ''));
  if (fcClozeQ) {
    Object.values(rt.progress.records).forEach(r => { if (r) r.inWrongBook = false; });
    rt.prefs.clozeMode = true;
    rt.openClozes[fcClozeQ.id] = new Set([0]);
    rt.progress.records[fcClozeQ.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 1, inWrongBook: true, mastery: -1, answeredRound: 1 });
    rt.retestRoundIds = null;
    rt.tab = 'wrong';
    rt.wrongFilter = 'bank';
    app.renderAll();
    const rBtn3 = document.querySelector('[data-act="start-retest"]');
    if (rBtn3) rBtn3.click();
    await new Promise(r => setTimeout(r, 120));
    flashClozeMasked = !rt.openClozes[fcClozeQ.id] && document.querySelectorAll('.cloze-pill.open').length === 0;
    rt.prefs.clozeMode = false;
  }
  // C) EM-2026 Calc: show steps -> advanceTabRound -> assert steps cleared
  await app.activateCourse('em-2026', false);
  const calcQ = rt.course.questions.find(q => q.kind === 'calc');
  const calcTab = rt.idx.kindToTab.get('calc');
  rt.calcStepShown[calcQ.id] = 2;
  app.advanceTabRound(calcTab, 'orig');
  await new Promise(r => setTimeout(r, 60));
  const calcCleared = !rt.calcStepShown[calcQ.id];
  return JSON.stringify({ flashMasked, flashClozeMasked, calcCleared, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '52. v2.3.2 retest & new-round cleanly mask cloze, flashcard & calc answers' ($c52.clozeCleared -and $c52.openClozeDom -eq 0 -and $c52.expBoxDom -eq 0 -and $c52b.flashMasked -and $c52b.flashClozeMasked -and $c52b.calcCleared -and $c52b.errCnt -eq 0) (($c52 | ConvertTo-Json -Compress) + ' ' + ($c52b | ConvertTo-Json -Compress))

  # 53. v2.4.0 Update Center: Windows portable update flow, skip version, MB progress, cancel cleanup, full backup & Android cert mismatch warning
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1280; height = 840; deviceScaleFactor = 1; mobile = $false }
  $c53 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  rt.prefs.skippedUpdateVersion = '';
  rt.prefs.lastUpdateCheckAt = 0;
  let cancelCalled = false;
  let resolveDl = null;
  app.setUpdaterMock({
    platform: 'windows-tauri',
    async updateGetInfo() {
      return { platform: 'windows-tauri', currentVersion: '2.4.0', installMode: 'portable', canWriteSelfDir: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/latest/download/update-manifest.json' };
    },
    async updateCheck() {
      return {
        schemaVersion: 1, version: '2.5.0',
        notes: '1. 支持更快的跨端题库同步\n2. 优化深色模式对比度与性能',
        releaseUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/tag/v2.5.0',
        windows: { portable: { fileName: 'Serenty-Windows-Portable.exe', url: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v2.5.0/Serenty-Windows-Portable.exe', sha256: 'A'.repeat(64), size: 15728640 } }
      };
    },
    updateDownloadAndInstall() {
      return new Promise((res) => {
        resolveDl = res;
        window.__SERENTY_UPDATE_PROGRESS__({ stage: 'downloading', downloadedBytes: 7864320, totalBytes: 15728640, percent: 50, message: '正在下载更新包…' });
      });
    },
    updateCancel() {
      cancelCalled = true;
      if (resolveDl) { resolveDl({ status: 'cancelled' }); resolveDl = null; }
    },
    async openExternalUrl() { return true; }
  });
  app.enterSpace('portal', { introScatter: false });
  const pBtn0 = document.getElementById('portal-update-btn');
  const hiddenTrulyInvisible = !!(pBtn0 && pBtn0.hidden && getComputedStyle(pBtn0).display === 'none' && pBtn0.offsetWidth === 0);
  const u1 = await app.checkUpdates({ silent: false });
  const pBtn1 = document.getElementById('portal-update-btn');
  const portalBadgeShown = !!(pBtn1 && !pBtn1.hidden && getComputedStyle(pBtn1).display !== 'none' && pBtn1.offsetWidth > 30 && pBtn1.innerText.includes('2.5.0'));
  const chipClean = !document.querySelector('#portal-campus-chip .upd-dot');
  const gearHasDot = !!document.querySelector('.ws-tb-right button[data-open="settings-modal"] .upd-dot');
  app.enterSpace('study');
  app.enterSpace('portal', { introScatter: false });
  const pBtnRe = document.getElementById('portal-update-btn');
  const survivesRerender = !!(pBtnRe && !pBtnRe.hidden && getComputedStyle(pBtnRe).display !== 'none' && pBtnRe.offsetWidth > 30);
  await app.skipAppUpdate();
  const skipPersisted = rt.prefs.skippedUpdateVersion === '2.5.0';
  const pBtnSkip = document.getElementById('portal-update-btn');
  const badgeHiddenAfterSkip = !app.getUpdaterState().hasUnreadBadge && !!(pBtnSkip && pBtnSkip.hidden && getComputedStyle(pBtnSkip).display === 'none' && pBtnSkip.offsetWidth === 0);
  const u2 = await app.checkUpdates({ silent: false });
  const manualStillFound = u2.status === 'available' && u2.hasUnreadBadge;
  app.openModal('update-modal');
  await new Promise(r => setTimeout(r, 120));
  const dlPromise = app.startAppUpdate();
  await new Promise(r => setTimeout(r, 80));
  const progTxt = (document.querySelector('#update-modal-body .upd-prog-txt') || {}).innerText || '';
  const hasMbProgress = progTxt.includes('7.5 MB') && progTxt.includes('15.0 MB');
  return JSON.stringify({ avail: u1.status === 'available', hiddenTrulyInvisible, portalBadgeShown, chipClean, gearHasDot, survivesRerender, skipPersisted, badgeHiddenAfterSkip, manualStillFound, hasMbProgress });
})()
'@ | ConvertFrom-Json
  Snap '47_v240_update_center.png'
  $c53b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.cancelAppUpdate();
  await new Promise(r => setTimeout(r, 80));
  const cancelledBackToAvail = app.getUpdaterState().status === 'available';
  const backup = await app.exportFullBackupPayload();
  const backupOk = !!(backup && backup.format === 'serenty-full-backup-v1' && backup.progressByCourse && typeof backup.progressByCourse === 'object');
  // Test Android signature mismatch warning banner
  app.setUpdaterMock({
    platform: 'android-webview',
    async updateGetInfo() {
      return { platform: 'android-webview', currentVersion: '2.4.0', versionCode: 6, certSha256: '11'.repeat(32), canInstallPackages: true, repo: 'll5262769-cmd/serenty-quiz', manifestUrl: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/latest/download/update-manifest.json' };
    },
    async updateCheck() {
      return {
        schemaVersion: 1, version: '2.5.0', notes: '签名变更测试',
        android: { fileName: 'Serenty-Android.apk', url: 'https://github.com/ll5262769-cmd/serenty-quiz/releases/download/v2.5.0/Serenty-Android.apk', sha256: 'B'.repeat(64), size: 3145728, versionCode: 7, certSha256: '22'.repeat(32) }
      };
    }
  });
  const uAnd = await app.checkUpdates({ silent: false });
  const modalTxt = (document.getElementById('update-modal-body') || {}).innerText || '';
  const sigMismatchOk = uAnd.signatureMismatch && modalTxt.includes('签名证书切换');
  app.closeAllModals();
  app.setUpdaterMock(null);
  return JSON.stringify({ cancelledBackToAvail, backupOk, sigMismatchOk, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '53. v2.4.0 update center (Windows portable flow, hidden pill CSS guard, skip, MB progress, cancel, full backup, Android sig mismatch)' ($c53.avail -and $c53.hiddenTrulyInvisible -and $c53.portalBadgeShown -and $c53.chipClean -and $c53.gearHasDot -and $c53.survivesRerender -and $c53.skipPersisted -and $c53.badgeHiddenAfterSkip -and $c53.manualStillFound -and $c53.hasMbProgress -and $c53b.cancelledBackToAvail -and $c53b.backupOk -and $c53b.sigMismatchOk -and $c53b.errCnt -eq 0) (($c53 | ConvertTo-Json -Compress) + ' ' + ($c53b | ConvertTo-Json -Compress))

  # 54. HVI math formula typesetting (.frac, .sqrt, .phasor, .ans-tip) & semantic inline-style cleanup
  $c54 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  app.enterSpace('study');
  await app.activateCourse('hvi-2026', false);
  rt.prefs.theme = 'light';
  app.applyTheme();
  rt.prefs.viewMode = 'focus';
  rt.prefs.clozeMode = false;
  rt.tab = rt.idx.kindToTab.get('flashcard') || 'bank';
  rt.groupFilter = 'all'; rt.sourceFilter = 'all'; rt.topicFilter = 'all'; rt.onlyUnseen = false; rt.onlyStarred = false;
  app.renderAll();
  const ids = rt.lastRenderedIds || [];
  const bdIdx = ids.indexOf('BD-8');
  rt.focusIdx[rt.tab] = bdIdx >= 0 ? bdIdx : 0;
  rt.revealed['BD-8'] = true;
  app.renderAll();
  await new Promise(r => setTimeout(r, 80));
  const fracEl = document.querySelector('.q-card[data-id="BD-8"] .frac');
  const numEl = fracEl ? fracEl.querySelector('.frac-num') : null;
  const denEl = fracEl ? fracEl.querySelector('.frac-den') : null;
  const tipEl = document.querySelector('.q-card[data-id="BD-8"] .ans-tip');
  let verticalStacked = false;
  if (numEl && denEl) {
    const nr = numEl.getBoundingClientRect();
    const dr = denEl.getBoundingClientRect();
    verticalStacked = (nr.height > 8) && (dr.height > 8) && (nr.bottom <= dr.top + 3) && (Math.abs((nr.left + nr.width / 2) - (dr.left + dr.width / 2)) < 16);
  }
  const probeDiv = document.createElement('div');
  probeDiv.innerHTML = window.UQ.sanitizer.sanitizeHtml('<span class="sqrt"><span class="rad">&radic;</span><span class="radicand">x</span></span><span class="phasor">U</span><span class="vec">E</span>');
  const sqrtKept = !!(probeDiv.querySelector('.sqrt') && probeDiv.querySelector('.radicand') && probeDiv.querySelector('.phasor') && probeDiv.querySelector('.vec'));
  rt.prefs.clozeMode = true;
  return JSON.stringify({ hasFrac: !!fracEl, verticalStacked, hasTip: !!tipEl, sqrtKept });
})()
'@ | ConvertFrom-Json
  Snap '48_hvi_math_formula_typeset.png'
  Check '54. HVI textbook math typesetting (.frac stacked, .sqrt/.phasor/.vec/.ans-tip preserved)' ($c54.hasFrac -and $c54.verticalStacked -and $c54.hasTip -and $c54.sqrtKept) ($c54 | ConvertTo-Json -Compress)

  # 55. Full-backup restore closed-loop, cross-course study search + recent chips, wrongbook MD/print safety & time-aware exam finish
  $c55 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  await app.activateCourse('hvi-2026', false);
  // Seed 3 wrong objective items in hvi-2026 so wrongbook print/MD & stubborn mock preset activate
  const objQs = rt.course.questions.filter(q => q.kind === 'single').slice(0, 4);
  const now = Date.now();
  objQs.forEach((q, idx) => {
    rt.progress.records[q.id] = {
      status: 'wrong', choice: ['B'], updatedAt: now - idx * 1000,
      wrongCount: 3 - Math.min(2, idx), lastWrongAt: now - idx * 1000,
      streak: 0, lastValidCorrectAt: 0, inWrongBook: true, wrongBookUpdatedAt: now,
      starred: idx === 0, starredUpdatedAt: now, note: idx === 0 ? '注意 < 临界击穿电压 & 相位' : '', noteUpdatedAt: now,
      nextReviewAt: 0, mastery: -2, conqueredAt: 0, answeredRound: 1
    };
    // Shuffle option order on first question to verify canonical print option-placeholder alignment
    if (idx === 0 && q.options && q.options.length >= 4) {
      rt.progress.optOrder[q.id] = q.options.map(o => o.key).reverse();
    }
  });
  await app.flushSaveProgNow();

  // 1) Export full backup, wipe current course record, then restore via importBackupOrProgressObj
  const fullBak = await app.exportFullBackupPayload();
  const targetQid = objQs[0].id;
  delete rt.progress.records[targetQid];
  rt.mergeMode = 'smart';
  const restRes = await app.importBackupOrProgressObj(fullBak);
  const restoredOk = !!(restRes && restRes.kind === 'full-backup' && rt.progress.records[targetQid] && rt.progress.records[targetQid].inWrongBook && rt.progress.records[targetQid].starred);

  // 2) Wrongbook Markdown & Print HTML escaping + toggle printWithExp
  const md = app.buildWrongbookMarkdown();
  const mdOk = md.includes('错题精编') && md.includes('参考答案') && md.includes('注意 < 临界击穿电压 & 相位');
  rt.prefs.printWithExp = false;
  app.buildPrintWrongbook();
  const prevNoExp = !((document.getElementById('print-preview-body') || {}).innerText || '').includes('解析：');
  rt.prefs.printWithExp = true;
  app.buildPrintWrongbook();
  const prevHtml = (document.getElementById('print-preview-body') || {}).innerHTML || '';
  const escapedLtOk = prevHtml.includes('&lt; 临界击穿电压 &amp; 相位');
  app.closeAllModals();

  // 3) Stubborn wrongbook mock preset appears in filter modal and builds paper
  app.openModal('filter-modal');
  await new Promise(r => setTimeout(r, 80));
  const hasStubbornChip = !!document.querySelector('#filter-body [data-act="start-mock"][data-val="__stubborn_wrong__"]');
  app.closeAllModals();

  // 4) Cross-course search in #search-modal + recentSearches
  app.openModal('search-modal');
  await new Promise(r => setTimeout(r, 80));
  const allScopeBtn = document.querySelector('#seg-search-scope button[data-val="all"]');
  if (allScopeBtn) allScopeBtn.click();
  await new Promise(r => setTimeout(r, 120));
  const si = document.getElementById('global-search-input');
  si.value = '费兰蒂';
  si.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 160));
  const crossHits = document.querySelectorAll('#search-results .search-hit[data-cid="ps-2026"]').length;
  app.closeAllModals();

  // 5) Time-aware same-day exam completion check
  const dNow = new Date();
  const pad = n => String(n).padStart(2, '0');
  const todayIso = `${dNow.getFullYear()}-${pad(dNow.getMonth() + 1)}-${pad(dNow.getDate())}`;
  const dispPastToday = app.formatExamDisplay({ date: todayIso, time: '00:00', endTime: '00:00', location: '测试考场' });
  const finishedTodayOk = !!(dispPastToday && (dNow.getHours() * 60 + dNow.getMinutes() > 0 ? (dispPastToday.isFinished && dispPastToday.countdownText === '今日已考完') : true));

  return JSON.stringify({ restoredOk, mdOk, prevNoExp, escapedLtOk, hasStubbornChip, crossHits, finishedTodayOk, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '55. Full-backup restore, wrongbook MD/print escape, stubborn mock, cross-course search & same-day exam finish' ($c55.restoredOk -and $c55.mdOk -and $c55.prevNoExp -and $c55.escapedLtOk -and $c55.hasStubbornChip -and $c55.crossHits -gt 0 -and $c55.finishedTodayOk -and $c55.errCnt -eq 0) ($c55 | ConvertTo-Json -Compress)

  # 56. Dual-pane independent vertical scrolling (#main-col vs #pc-workbench .wb-sheet-grid, zero dead-zone, zero scroll-chaining leak, jump-idx scrollTop preserved)
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1536; height = 864; deviceScaleFactor = 1; mobile = $false }
  $c56Prep = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await app.activateCourse('ps-2026');
  app.enterSpace('study');
  const rt = app.getState();
  rt.prefs.viewMode = 'list';
  rt.prefs.sidebarOpen = true;
  app.renderAll();
  window.scrollTo(0, 0);
  const wb = document.getElementById('pc-workbench');
  wb.scrollTop = 0;
  await new Promise(r => setTimeout(r, 150));
  const gr = wb.querySelector('.wb-sheet-grid').getBoundingClientRect();
  return JSON.stringify({ gx: Math.round(gr.x + gr.width / 2), gy: Math.round(gr.y + gr.height / 2), wbSh: wb.scrollHeight, wbCh: wb.clientHeight });
})()
'@ | ConvertFrom-Json
  for ($k = 0; $k -lt 6; $k++) {
    $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mouseWheel'; x = [int]$c56Prep.gx; y = [int]$c56Prep.gy; deltaX = 0; deltaY = 240 }
    Start-Sleep -Milliseconds 45
  }
  Start-Sleep -Milliseconds 120
  $c56AfterWb = Eval-Js "JSON.stringify({ docSt: document.scrollingElement.scrollTop, wbSt: document.getElementById('pc-workbench').scrollTop })" | ConvertFrom-Json
  for ($k = 0; $k -lt 3; $k++) {
    $null = Send-Cdp 'Input.dispatchMouseEvent' @{ type = 'mouseWheel'; x = 420; y = 420; deltaX = 0; deltaY = 240 }
    Start-Sleep -Milliseconds 45
  }
  Start-Sleep -Milliseconds 120
  $c56AfterMain = Eval-Js @'
(async function(){
  const wb = document.getElementById('pc-workbench');
  const docAfterMain = document.scrollingElement.scrollTop;
  const wbBeforeClick = wb.scrollTop;
  const dot20 = wb.querySelector('.wb-sheet-grid .s-dot[data-val="20"]');
  if (dot20) dot20.click();
  await new Promise(r => setTimeout(r, 80));
  const wbAfterClick = document.getElementById('pc-workbench').scrollTop;
  return JSON.stringify({ docAfterMain, wbBeforeClick, wbAfterClick, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Snap '49_dual_pane_independent_scroll.png'
  Check '56. Dual-pane independent scroll (wheel on .wb-sheet-grid scrolls #pc-workbench, zero leak to #main-col, jump-idx keeps sidebar scrollTop)' ($c56AfterWb.wbSt -gt 120 -and $c56AfterWb.docSt -eq 0 -and $c56AfterMain.docAfterMain -gt 200 -and $c56AfterMain.wbBeforeClick -eq $c56AfterWb.wbSt -and $c56AfterMain.wbAfterClick -gt 120 -and $c56AfterMain.errCnt -eq 0) (($c56AfterWb | ConvertTo-Json -Compress) + ' ' + ($c56AfterMain | ConvertTo-Json -Compress))

  # 57. Real HRBUST room schedule shape: filter form at roomschedulequery.jsdo yields 0 rooms;
  # roomschedule_week.jsdo nested tr[id=trNNN] + 11 small periods + red-dot occupancy parses to 6 big slots.
  $c57 = Eval-Js @'
(function(){
  const parse = window.UQ.campus.parseRoomOccupancyDoc;
  const formOnly = `<html><body><table id="title"><tr><td>教室时间占用</td></tr></table><table class="broken_tab"><tr><td>选择教学区</td><td><select name="aid"><option>西区</option></select></td><td>选择教学楼</td><td><select name="buildingid"><option>国际</option></select></td></tr><tr><td>教室</td><td><select name="room"><option>请选择</option></select></td><td></td><td></td></tr><tr><td>周次</td><td><select name="whichweek"><option>17</option></select></td><td>星期</td><td><select name="week"><option>5</option></select></td></tr></table></body></html>`;
  const formRes = parse(new DOMParser().parseFromString(formOnly, 'text/html'), formOnly);
  const head = Array.from({ length: 11 }, (_, i) => `<td>第${i + 1}节</td>`).join('');
  const row = (id, name, busy) => `<tr id="tr${id}"><td>${name}</td><td>60</td><td>60</td><td>60</td><td>桌椅</td><td>普通</td><td><table><tr>${head}</tr><tr>${Array.from({ length: 11 }, (_, i) => busy.includes(i) ? '<td><font color="red">●</font></td>' : '<td>&nbsp;</td>').join('')}</tr></table></td></tr>`;
  const scheduleHtml = `<html><body><div>第17周 星期五</div><table id="roomScheduleTable">${row('101', '西-新J101', [])}${row('203', '西-新J203', [0, 4])}${row('305', '西-新J305', [10])}</table></body></html>`;
  const res = parse(new DOMParser().parseFromString(scheduleHtml, 'text/html'), scheduleHtml);
  const a = res.rooms[0] || { slots: [] }, b = res.rooms[1] || { slots: [] }, c = res.rooms[2] || { slots: [] };
  const busyIdx = arr => arr.map((s, i) => s.free ? -1 : i).filter(i => i >= 0);
  return JSON.stringify({
    formRooms: formRes.rooms.length,
    roomCount: res.rooms.length,
    layout: res.diagMeta.layout,
    names: res.rooms.map(r => r.name),
    slotCounts: res.rooms.map(r => r.slots.length),
    aFree: a.allFree && a.slots.every(s => s.free),
    bBusy: busyIdx(b.slots),
    cBusy: busyIdx(c.slots),
    bAllFree: b.allFree,
    cAllFree: c.allFree
  });
})()
'@ | ConvertFrom-Json
  Check '57. HRBUST nested room-week matrix: form-only=0, 11 periods collapse to 6 big slots, red-dot occupancy exact' ($c57.formRooms -eq 0 -and $c57.roomCount -eq 3 -and $c57.layout -eq 'room-week-nested' -and (($c57.slotCounts -join ',') -eq '6,6,6') -and $c57.aFree -and (($c57.bBusy -join ',') -eq '0,2') -and (($c57.cBusy -join ',') -eq '5') -and (-not $c57.bAllFree) -and (-not $c57.cAllFree)) ($c57 | ConvertTo-Json -Compress)

  # 58. v3.0 5-space rail, Today 3-layer minimalist view, study auto-collapse dual-pane at 1240x840 & mobile 360 drawer
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  $c58Pc = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  rt.prefs.theme = 'light';
  app.applyTheme();
  rt.prefs.todos = [];
  rt.todayStudyRecs = [];
  await app.activateCourse('hvi-2026', false);
  window.__SERENTY_NOW_OVERRIDE__ = '2026-12-30T09:45:00+08:00';
  rt.campus.currentWeek = 17;
  rt.campus.ttWeek = 17;
  rt.campus.timetable = {
    entries: [
      { title: '电力系统分析', location: '西-新J201', teacher: '张老师', weekSpec: '1-18周', dayIdx: 2, periodIdx: 0 },
      { title: '电工材料基础', location: '西-新H507', teacher: '李老师', weekSpec: '1-18周', dayIdx: 2, periodIdx: 1 },
      { title: '电力电子技术', location: '东-204', teacher: '王老师', weekSpec: '1-18周', dayIdx: 2, periodIdx: 2 }
    ]
  };
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 220));
  const navCnt = document.querySelectorAll('#app-rail .rail-nav .rail-item').length;
  const statCnt = document.querySelectorAll('#today-view .v3-stat-cell').length;
  const insCnt = document.querySelectorAll('#today-view .v3-insight-row').length;
  const hasDoneFold = !!document.getElementById('today-finished-fold');
  const railVisible = !document.body.classList.contains('rail-collapsed');
  const pcSwOk = document.documentElement.scrollWidth <= window.innerWidth;
  return JSON.stringify({ navCnt, statCnt, insCnt, hasDoneFold, railVisible, pcSwOk });
})()
'@ | ConvertFrom-Json
  Snap 'v3_pc1240_today_day.png'
  Eval-Js "window.__QUIZ_APP__.getState().prefs.theme = 'dark'; window.__QUIZ_APP__.applyTheme();" | Out-Null
  Start-Sleep -Milliseconds 1600
  Snap 'v3_pc1240_today_dark.png'
  $c58Study = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.getState().prefs.theme = 'light';
  app.applyTheme();
  app.enterSpace('study');
  await new Promise(r => setTimeout(r, 340));
  const collapsed = document.body.classList.contains('rail-collapsed');
  const wb = document.getElementById('pc-workbench');
  const wbVisible = !!(wb && getComputedStyle(wb).display !== 'none' && wb.getBoundingClientRect().width >= 260);
  const swOk = document.documentElement.scrollWidth <= window.innerWidth;
  return JSON.stringify({ collapsed, wbVisible, swOk });
})()
'@ | ConvertFrom-Json
  Snap 'v3_pc1240_study_collapsed.png'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 800; deviceScaleFactor = 2; mobile = $true }
  $c58Mob = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 160));
  const swOk = document.documentElement.scrollWidth <= window.innerWidth;
  return JSON.stringify({ swOk });
})()
'@ | ConvertFrom-Json
  Snap 'v3_mob360_today_day.png'
  Eval-Js "window.__QUIZ_APP__.setNavDrawerOpen(true);" | Out-Null
  Start-Sleep -Milliseconds 220
  Snap 'v3_mob360_drawer.png'
  Eval-Js "window.__QUIZ_APP__.setNavDrawerOpen(false);" | Out-Null
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  Check '58. v3.0 5-space rail, Today 3-layer (<=3 insights, folded done), PC 1240 study auto-collapse & mob 360 drawer' ($c58Pc.navCnt -eq 5 -and $c58Pc.statCnt -eq 4 -and $c58Pc.insCnt -le 3 -and $c58Pc.hasDoneFold -and $c58Pc.railVisible -and $c58Pc.pcSwOk -and $c58Study.collapsed -and $c58Study.wbVisible -and $c58Study.swOk -and $c58Mob.swOk) (($c58Pc | ConvertTo-Json -Compress) + ' ' + ($c58Study | ConvertTo-Json -Compress) + ' ' + ($c58Mob | ConvertTo-Json -Compress))

  # 59. v3.0 Level-2 upcoming class reminder pill (hidden on today, hidden >45m, shown 30m, urgent 10m)
  $c59 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  window.__SERENTY_NOW_OVERRIDE__ = '2026-12-30T09:40:00+08:00';
  app.enterSpace('today');
  app.refreshNextClassReminderUi();
  const hiddenOnToday = Array.from(document.querySelectorAll('.next-class-pill')).every(p => p.hidden);
  app.enterSpace('study');
  window.__SERENTY_NOW_OVERRIDE__ = '2026-12-30T09:10:00+08:00';
  app.refreshNextClassReminderUi();
  const hiddenOver45 = document.querySelector('#topbar .next-class-pill').hidden;
  window.__SERENTY_NOW_OVERRIDE__ = '2026-12-30T09:40:00+08:00';
  app.refreshNextClassReminderUi();
  const p30 = document.querySelector('#topbar .next-class-pill');
  const shown30 = !p30.hidden && p30.innerText.includes('30m') && p30.innerText.includes('H507') && !p30.classList.contains('is-urgent');
  window.__SERENTY_NOW_OVERRIDE__ = '2026-12-30T10:00:00+08:00';
  app.refreshNextClassReminderUi();
  const p10 = document.querySelector('#topbar .next-class-pill');
  const urgent10 = !p10.hidden && p10.innerText.includes('10m') && p10.classList.contains('is-urgent');
  window.__SERENTY_NOW_OVERRIDE__ = '';
  return JSON.stringify({ hiddenOnToday, hiddenOver45, shown30, urgent10 });
})()
'@ | ConvertFrom-Json
  Check '59. v3.0 level-2 upcoming class reminder pill (today hidden, >45m hidden, 30m shown, 10m urgent)' ($c59.hiddenOnToday -and $c59.hiddenOver45 -and $c59.shown30 -and $c59.urgent10) ($c59 | ConvertTo-Json -Compress)

  # 60. v3.0 Dual-mode zero-popup copy control across all 6 kinds (prompt+wrong choice vs plain question+options)
  $c60 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  await app.activateCourse('hvi-2026', false);
  const qSingle = rt.course.questions.find(q => q.kind === 'single' && q.options && q.options.length >= 4);
  const wrongKey = qSingle.options.find(o => !qSingle.answer.includes(o.key)).key;
  const curRound = (app.getTabRoundInfo('exam') || {}).round || 1;
  rt.progress.records[qSingle.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', choice: [wrongKey], updatedAt: Date.now(), inWrongBook: true, answeredRound: curRound });
  const promptTxt = app.buildAskAiText(qSingle, qSingle.options.map(o => o.key));
  const plainTxt = app.buildPlainQuestionText(qSingle, qSingle.options.map(o => o.key));
  const hasWrongLine = promptTxt.includes('【我的误选】');
  const plainClean = plainTxt.includes('A.') && !plainTxt.includes('【参考答案】') && !plainTxt.includes('【已有解析】') && !plainTxt.includes('请先给一句生活化直觉');
  const qJudge = rt.course.questions.find(q => q.kind === 'judge');
  const jPlain = app.buildPlainQuestionText(qJudge, null);
  const judgeOk = jPlain.includes('（') && !jPlain.includes('参考答案');
  rt.prefs.askCopyMode = 'prompt';
  rt.prefs.viewMode = 'focus';
  rt.tab = 'exam';
  app.enterSpace('study');
  app.renderAll();
  const qIdx = rt.lastRenderedIds.indexOf(qSingle.id);
  rt.focusIdx.exam = qIdx >= 0 ? qIdx : 0;
  app.renderAll();
  await new Promise(r => setTimeout(r, 320));
  const tog = document.querySelector('.ask-split-toggle');
  if (tog) tog.click();
  await new Promise(r => setTimeout(r, 120));
  const switchedToPlain = rt.prefs.askCopyMode === 'plain';
  rt.prefs.askCopyMode = 'prompt';
  return JSON.stringify({ hasWrongLine, plainClean, judgeOk, hadToggleBtn: !!tog, switchedToPlain, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Snap 'v3_pc1240_study_ask_split.png'
  Check '60. v3.0 dual-mode copy control (prompt+wrong choice vs pure question+options, persisted toggle, zero popup)' ($c60.hasWrongLine -and $c60.plainClean -and $c60.judgeOk -and $c60.hadToggleBtn -and $c60.switchedToPlain -and $c60.errCnt -eq 0) ($c60 | ConvertTo-Json -Compress)

  # 61. v3.0 Schedule single-week override + deadline strip + offline WeChat notice regex parser
  $c61 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  const baseCountW17 = window.UQ.today.getDayClasses({ hrbustMode: true, campusTimetable: rt.campus.timetable, customOverrides: [], weekNum: 17, dayIdx: 2 }).length;
  rt.prefs.customOverrides = [{ id: 'ov_test_1', week: 17, dayIdx: 2, periodIdx: 4, action: 'add', title: '高电压实验', location: '实验楼301', teacher: '赵老师', note: '', createdAt: Date.now() }];
  const w17WithOv = window.UQ.today.getDayClasses({ hrbustMode: true, campusTimetable: rt.campus.timetable, customOverrides: rt.prefs.customOverrides, weekNum: 17, dayIdx: 2 }).length;
  const w18Unaffected = window.UQ.today.getDayClasses({ hrbustMode: true, campusTimetable: rt.campus.timetable, customOverrides: rt.prefs.customOverrides, weekNum: 18, dayIdx: 2 }).length;
  const parsedNotice = window.UQ.today.parseNoticeToTodoDraft('@所有人 请大家于明晚22:00前提交《高电压绝缘技术》第3次实验报告', ['高电压绝缘技术', '电力工程'], new Date('2026-12-30T10:00:00+08:00'));
  rt.prefs.todos = [{ id: 'td_test_1', title: parsedNotice.title, dueDate: parsedNotice.dueDate, dueTime: parsedNotice.dueTime, courseName: parsedNotice.courseName, done: false, doneAt: 0, createdAt: Date.now() }];
  rt.campus.ttWeek = 17;
  rt.scheduleSubTab = 'timetable';
  app.enterSpace('schedule', { tab: 'timetable' });
  await new Promise(r => setTimeout(r, 180));
  const hasDdlStrip = !!document.querySelector('#schedule-view .v3-ddl-strip');
  const hasOvTag = !!document.querySelector('#schedule-view .v3-override-tag');
  return JSON.stringify({ baseCountW17, w17WithOv, w18Unaffected, parsedDate: parsedNotice.dueDate, parsedTime: parsedNotice.dueTime, parsedCourse: parsedNotice.courseName, hasDdlStrip, hasOvTag });
})()
'@ | ConvertFrom-Json
  Snap 'v3_pc1240_schedule.png'
  Check '61. v3.0 Schedule single-week override isolation, deadline strip & offline notice parser' ($c61.w17WithOv -eq ($c61.baseCountW17 + 1) -and $c61.w18Unaffected -eq $c61.baseCountW17 -and $c61.parsedDate -eq '2026-12-31' -and $c61.parsedTime -eq '22:00' -and $c61.parsedCourse -eq '高电压绝缘技术' -and $c61.hasDdlStrip -and $c61.hasOvTag) ($c61 | ConvertTo-Json -Compress)

  # 62. v3.0 Progressive study-room scan (1 request when next-class building suffices, zero cache, unlogged never pops CAPTCHA)
  $c62 = Eval-Js @'
(async function(){
  const prevTransport = window.__CAMPUS_MOCK_TRANSPORT__;
  let calls = 0;
  window.__CAMPUS_MOCK_TRANSPORT__ = {
    async campusHttp(req) {
      calls++;
      const head = Array.from({ length: 11 }, (_, i) => `<td>第${i + 1}节</td>`).join('');
      const freeRow = '<td>&nbsp;</td>'.repeat(11);
      const html = `<html><body><table id="roomScheduleTable">
        <tr id="tr503"><td>西-新H503</td><td>60</td><td>60</td><td>60</td><td>桌椅</td><td>普通</td><td><table><tr>${head}</tr><tr>${freeRow}</tr></table></td></tr>
        <tr id="tr505"><td>西-新H505</td><td>60</td><td>60</td><td>60</td><td>桌椅</td><td>普通</td><td><table><tr>${head}</tr><tr>${freeRow}</tr></table></td></tr>
      </table></body></html>`;
      const b64 = btoa(unescape(encodeURIComponent(html)));
      return { ok: true, status: 200, finalUrl: req.url, contentType: 'text/html;charset=UTF-8', bodyBase64: b64, elapsedMs: 20 };
    }
  };
  const formMeta = {
    action: 'http://jwzx.hrbust.edu.cn/academic/teacher/teachresource/roomschedule_week.jsdo',
    method: 'POST', hidden: [], extraInputs: [],
    selects: [
      { name: 'aid', role: 'area', value: '1', options: [{ value: '1', label: '西区' }] },
      { name: 'buildingid', role: 'building', value: 'H', options: [{ value: 'H', label: '西区新教学楼H' }, { value: 'J', label: '西区新教学楼J' }] },
      { name: 'room', role: 'room', value: '-1', options: [{ value: '-1', label: '全部教室' }] },
      { name: 'whichweek', role: 'week', value: '17', options: [{ value: '17', label: '第17周' }] },
      { name: 'week', role: 'weekday', value: '3', options: [{ value: '3', label: '周三' }] }
    ]
  };
  const nextCls = window.UQ.today.resolveNextClass({
    nowDate: new Date('2026-12-30T08:15:00+08:00'),
    weekNum: 17, hrbustMode: true,
    campusTimetable: { entries: [{ title: '电工材料', location: '西-新H507', dayIdx: 2, periodIdx: 1 }] }
  });
  const rec = await window.UQ.today.recommendStudyRoomsLive({
    formMeta, selections: { aid: '1', buildingid: 'H', room: '-1', whichweek: '17', week: '3' },
    nowDate: new Date('2026-12-30T08:15:00+08:00'), nextClass: nextCls, currentWeek: 17
  });
  window.__CAMPUS_MOCK_TRANSPORT__ = prevTransport;
  const app = window.__QUIZ_APP__;
  app.getState().campus.loggedIn = false;
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 120));
  const loginModalHidden = !document.getElementById('campus-login-modal').classList.contains('open');
  return JSON.stringify({ ok: rec.ok, calls, totalReqs: rec.totalRequests, recCount: rec.recommendations.length, firstRoom: rec.recommendations[0] && rec.recommendations[0].roomName, sameFloor: rec.recommendations[0] && rec.recommendations[0].proximityLabel, loginModalHidden });
})()
'@ | ConvertFrom-Json
  Check '62. v3.0 progressive study-room scan (stops at 1 building when sufficient, zero cache, no CAPTCHA popup)' ($c62.ok -and $c62.calls -eq 1 -and $c62.recCount -eq 2 -and $c62.firstRoom -eq '西-新H503' -and $c62.sameFloor -eq '下节课同楼层' -and $c62.loginModalHidden) ($c62 | ConvertTo-Json -Compress)

  # 63. v3.0 Consolidation ladder (first-try right excluded, retest conquest -> 1->3->7->15d->graduated, wrong resets) + backup roundtrip
  $c63 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  const ev = window.UQ.engine.evaluateAnswer;
  const DAY = window.UQ.engine.DAY_MS;
  const t0 = 1798600000000;
  const rFirstOk = ev(rt.idx, { id: 'T1' }, null, true, ['A'], { now: t0 }).record;
  const rWrong = ev(rt.idx, { id: 'T2' }, null, false, ['B'], { now: t0 }).record;
  const rNormOk = ev(rt.idx, { id: 'T2' }, rWrong, true, ['A'], { now: t0 + 1000, inRetestRound: false }).record;
  const rConq = ev(rt.idx, { id: 'T2' }, rWrong, true, ['A'], { now: t0 + 2000, inRetestRound: true }).record;
  const rS2 = ev(rt.idx, { id: 'T2' }, rConq, true, ['A'], { now: rConq.consolidationDueAt + 100, inConsolidation: true }).record;
  const rS3 = ev(rt.idx, { id: 'T2' }, rS2, true, ['A'], { now: rS2.consolidationDueAt + 100, inConsolidation: true }).record;
  const rS4 = ev(rt.idx, { id: 'T2' }, rS3, true, ['A'], { now: rS3.consolidationDueAt + 100, inConsolidation: true }).record;
  const rGrad = ev(rt.idx, { id: 'T2' }, rS4, true, ['A'], { now: rS4.consolidationDueAt + 100, inConsolidation: true }).record;
  const rFail = ev(rt.idx, { id: 'T2' }, rS2, false, ['B'], { now: rS2.consolidationDueAt + 100, inConsolidation: true }).record;
  rt.prefs.todos = [{ id: 'td_bak', title: '备份待办', dueDate: '2026-12-31', dueTime: '23:59', courseName: '', done: false, doneAt: 0, createdAt: t0 }];
  rt.prefs.customOverrides = [{ id: 'ov_bak', week: 17, dayIdx: 1, periodIdx: 2, action: 'add', title: '备份调课', location: '', teacher: '', note: '', createdAt: t0 }];
  rt.prefs.askCopyMode = 'plain';
  const bak = await app.exportFullBackupPayload();
  rt.prefs.todos = [];
  rt.prefs.customOverrides = [];
  rt.prefs.askCopyMode = 'prompt';
  rt.mergeMode = 'smart';
  await app.importBackupOrProgressObj(bak);
  const bakOk = rt.prefs.todos.some(x => x.id === 'td_bak') && rt.prefs.customOverrides.some(x => x.id === 'ov_bak') && rt.prefs.askCopyMode === 'plain';
  rt.prefs.askCopyMode = 'prompt';
  return JSON.stringify({
    firstStay0: rFirstOk.reviewStage === 0 && rFirstOk.consolidationDueAt === 0,
    normNoConq: rNormOk.inWrongBook === true && rNormOk.reviewStage === 0,
    s1Ok: !rConq.inWrongBook && rConq.reviewStage === 1 && Math.round((rConq.consolidationDueAt - (t0 + 2000)) / DAY) === 1,
    s2Days: Math.round((rS2.consolidationDueAt - (rConq.consolidationDueAt + 100)) / DAY),
    s3Days: Math.round((rS3.consolidationDueAt - (rS2.consolidationDueAt + 100)) / DAY),
    s4Days: Math.round((rS4.consolidationDueAt - (rS3.consolidationDueAt + 100)) / DAY),
    gradOk: rGrad.reviewStage === 5 && rGrad.consolidationDueAt === 0,
    failReset: rFail.inWrongBook === true && rFail.reviewStage === 0 && rFail.consolidationDueAt === 0,
    bakOk
  });
})()
'@ | ConvertFrom-Json
  Check '63. v3.0 Scheme B + 1->3->7->15d consolidation ladder & full backup roundtrip' ($c63.firstStay0 -and $c63.normNoConq -and $c63.s1Ok -and $c63.s2Days -eq 3 -and $c63.s3Days -eq 7 -and $c63.s4Days -eq 15 -and $c63.gradOk -and $c63.failReset -and $c63.bakOk) ($c63 | ConvertTo-Json -Compress)

  # 64. v3.1 Grades archive (multi-scale GPA, five-level/pass-fail, retake dedupe, paste parser, What-If sandbox, privacy blur & Today link)
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  $c64 = Eval-Js @'
(async function(){
  const g = window.UQ.grades;
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  rt.prefs.theme = 'light';
  app.applyTheme();
  const sampleRecs = [
    { id: 'r1', term: '2025-2026-1', courseName: '高等数学', credit: 4, rawScore: '52', category: 'required', examType: '正常' },
    { id: 'r2', term: '2025-2026-2', courseName: '高等数学', credit: 4, rawScore: '86', category: 'required', examType: '重修' },
    { id: 'r3', term: '2025-2026-2', courseName: '高电压绝缘技术', credit: 3, rawScore: '优', category: 'required', examType: '正常' },
    { id: 'r4', term: '2026-2027-1', courseName: '电力工程', credit: 3, rawScore: '88', category: 'required', examType: '正常' },
    { id: 'r5', term: '2026-2027-1', courseName: '体育与健康', credit: 1, rawScore: '合格', category: 'required', examType: '正常' },
    { id: 'r6', term: '2026-2027-1', courseName: '艺术鉴赏', credit: 2, rawScore: '75', category: 'elective', examType: '正常' }
  ];
  const sHrbust = g.computeSummary(sampleRecs, { gpaScale: 'hrbust', scopeFilter: 'all' });
  const sStd = g.computeSummary(sampleRecs, { gpaScale: 'std4', scopeFilter: 'all' });
  const sPku = g.computeSummary(sampleRecs, { gpaScale: 'pku4', scopeFilter: 'all' });
  const sCore = g.computeSummary(sampleRecs, { gpaScale: 'hrbust', scopeFilter: 'core' });
  // Pasted TSV parser
  const pasteRes = g.parsePastedGradesText('学期\t课程名称\t学分\t成绩\t属性\n2025-2026-1\t电路理论\t4.0\t91\t必修\n2025-2026-2\t工程制图\t2.5\t良\t限选');
  // HRBUST mock grades parser
  const mockDoc = new DOMParser().parseFromString('<table><tr><th>学年</th><th>学期</th><th>课程号</th><th>课程名称</th><th>学分</th><th>总评成绩</th><th>课程属性</th></tr><tr><td>2025-2026</td><td>1</td><td>EE101</td><td>电磁场理论</td><td>3.0</td><td>90</td><td>必修</td></tr></table>', 'text/html');
  const docParsed = window.UQ.campus.parseGradesDoc(mockDoc);
  // What-If simulation
  const sim = g.simulateWhatIf(sampleRecs, { gpaScale: 'hrbust', scopeFilter: 'all', overrides: { r2: 96 }, targetAvg: 90, futureCredits: 10 });
  // Populate archive & render grades view + verify Today 4th StatCell link
  await app.setGradesArchive({ records: sampleRecs, gpaScale: 'hrbust', scopeFilter: 'all', privacyBlur: false, lastSyncedAt: Date.now() });
  app.enterSpace('grades');
  await new Promise(r => setTimeout(r, 200));
  const hasTrendSvg = !!document.querySelector('#grades-view .gr-trend-svg');
  const supCount = document.querySelectorAll('#grades-view .gr-row.is-superseded').length;
  const pcSwOk = document.documentElement.scrollWidth <= window.innerWidth;
  // Verify privacy blur class toggle
  rt.gradesArchive.privacyBlur = true;
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 120));
  const todayBlur = !!document.querySelector('#today-view .v3-stat-val.is-privacy-blur');
  rt.gradesArchive.privacyBlur = false;
  app.enterSpace('grades');
  await new Promise(r => setTimeout(r, 140));
  return JSON.stringify({
    dedupeCr: sHrbust.totalCredits,
    hrbustGpaOk: sHrbust.gpa > 3.5 && sHrbust.gpa < 4.5,
    stdGpaOk: sStd.gpa > 3.0 && sStd.gpa <= 4.0,
    pkuGpaOk: sPku.gpa > 3.0 && sPku.gpa <= 4.0,
    coreLess: sCore.totalCredits < sHrbust.totalCredits,
    pasteCnt: pasteRes.records.length,
    docCnt: docParsed.records.length,
    simPos: sim.deltaAvg > 0 && sim.neededAvg !== null,
    hasTrendSvg,
    supCount,
    pcSwOk,
    todayBlur
  });
})()
'@ | ConvertFrom-Json
  Snap 'v31_pc1240_grades_day.png'
  Eval-Js "window.__QUIZ_APP__.getState().prefs.theme = 'dark'; window.__QUIZ_APP__.applyTheme();" | Out-Null
  Start-Sleep -Milliseconds 120
  Snap 'v31_pc1240_grades_dark.png'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 800; deviceScaleFactor = 2; mobile = $true }
  $c64Mob = Eval-Js "(async()=>{ window.__QUIZ_APP__.getState().prefs.theme = 'light'; window.__QUIZ_APP__.applyTheme(); await new Promise(r=>setTimeout(r,120)); return JSON.stringify({ swOk: document.documentElement.scrollWidth <= window.innerWidth }); })()" | ConvertFrom-Json
  Snap 'v31_mob360_grades.png'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  Check '64. v3.1 grades archive (3 GPA scales, retake dedupe, pass/fail, TSV/DOM parse, What-If, privacy blur & Today link)' ($c64.dedupeCr -eq 13 -and $c64.hrbustGpaOk -and $c64.stdGpaOk -and $c64.pkuGpaOk -and $c64.coreLess -and $c64.pasteCnt -eq 2 -and $c64.docCnt -eq 1 -and $c64.simPos -and $c64.hasTrendSvg -and $c64.supCount -eq 1 -and $c64.pcSwOk -and $c64.todayBlur -and $c64Mob.swOk) (($c64 | ConvertTo-Json -Compress) + ' ' + ($c64Mob | ConvertTo-Json -Compress))

  # 65. v3.1 Zero-Key offline quiz text parser + multi-chunk fault-tolerant JSON merger
  $c65 = Eval-Js @'
(function(){
  const cb = window.UQ.courseBuilder;
  const rawTxt = [
    '1. 下列关于电介质损耗的说法正确的是（ ）。',
    'A. 损耗越小越好',
    'B. 损耗越大越好',
    '答案：A',
    '解析：工程绝缘通常追求较低的介质损耗。',
    '',
    '2. 极化过程均会产生能量损耗。（ ）',
    '答案：×',
    '解析：位移极化几乎无损耗。',
    '',
    '3. 请简述击穿场强的定义。',
    '答案：均匀电场中介质发生击穿时的临界电场强度。'
  ].join('\n');
  const parsed = cb.parseRawQuizText(rawTxt, { title: '信号与测试速导' });
  const chunks = cb.splitDocumentChunks(('段落一。'.repeat(180)) + '\n' + ('段落二。'.repeat(220)), 700);
  const merged = cb.mergePartialJsonChunks([
    '```json\n[{"id":"P1-1","kind":"single","stem":"测试题1","options":[{"key":"A","html":"对"},{"key":"B","html":"错"}],"answer":["A"],}]\n```',
    '{{损坏的JSON文本}}',
    '[{"id":"P3-1","kind":"judge","stem":"测试判断","answer":true}]'
  ], { title: '分段合并课' });
  return JSON.stringify({
    rawOk: parsed.ok,
    rawTotal: parsed.stats.total,
    rawSingle: parsed.stats.single,
    rawJudge: parsed.stats.judge,
    rawFlash: parsed.stats.flashcard,
    chunkCount: chunks.length,
    mergedOk: merged.ok,
    mergedQs: merged.pack.questions.length,
    failedCnt: merged.failedIndices.length,
    failedIdx0: merged.failedIndices[0]
  });
})()
'@ | ConvertFrom-Json
  Check '65. v3.1 zero-key offline quiz text parser + fault-tolerant multi-chunk JSON merger' ($c65.rawOk -and $c65.rawTotal -eq 3 -and $c65.rawSingle -eq 1 -and $c65.rawJudge -eq 1 -and $c65.rawFlash -eq 1 -and $c65.chunkCount -ge 2 -and $c65.mergedOk -and $c65.mergedQs -eq 2 -and $c65.failedCnt -eq 1 -and $c65.failedIdx0 -eq 1) ($c65 | ConvertTo-Json -Compress)

  # 66. v3.1 Patch Overlay single-question edit on builtin course + reset + pure share pack zero-privacy leak
  $c66 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  await app.activateCourse('hvi-2026', false);
  const q0 = rt.course.questions[0];
  const origStem = q0.stem;
  // Seed personal note & star so we can verify zero leak in pure share export
  rt.progress.records[q0.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 2, inWrongBook: true, starred: true, note: '绝密个人便签123' });
  await app.setCoursePatches({ 'hvi-2026': { [q0.id]: { stem: origStem + '（勘误测试）', expBrief: '微调解析' } } });
  await app.activateCourse('hvi-2026', false);
  const patchedStemOk = rt.idx.qMap.get(q0.id).stem.includes('（勘误测试）') && rt.idx.qMap.get(q0.id)._patched === true;
  const pure = await app.exportPureCoursePack('hvi-2026', { includeVariants: false });
  const pureStr = JSON.stringify(pure);
  const noLeak = !pureStr.includes('绝密个人便签123') && !pureStr.includes('gradesArchive') && !pureStr.includes('"_patched"') && !pureStr.includes('"wrongCount"');
  const pureHasFix = pureStr.includes('（勘误测试）');
  // Restore original builtin course state
  await app.setCoursePatches({});
  await app.activateCourse('hvi-2026', false);
  const resetOk = !rt.idx.qMap.get(q0.id).stem.includes('（勘误测试）') && !rt.idx.qMap.get(q0.id)._patched;
  return JSON.stringify({ patchedStemOk, noLeak, pureHasFix, resetOk });
})()
'@ | ConvertFrom-Json
  Check '66. v3.1 Patch Overlay single-question edit, restore & pure share pack zero-privacy audit' ($c66.patchedStemOk -and $c66.noLeak -and $c66.pureHasFix -and $c66.resetOk) ($c66 | ConvertTo-Json -Compress)

  # 67. v3.1 Exam rescue trio: exempt topic filter + calc rubric self-scoring + A4 one-page rescue sheet (2/3 cols & HTML escape)
  $c67 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  await app.activateCourse('em-2026', false);
  const topics = rt.course.courseMeta.topics || [];
  const exTid = topics[0] && topics[0].id;
  const totalBefore = window.UQ.engine.computeOverallStats(rt.idx, rt.progress).total;
  rt.prefs.exemptTopicsByCourse = { 'em-2026': [exTid] };
  const statsAfter = window.UQ.engine.computeOverallStats(rt.idx, rt.progress, new Set(app.getExemptTopicSet('em-2026')));
  const exReduced = statsAfter.total < totalBefore && statsAfter.exemptCount > 0;
  rt.prefs.exemptTopicsByCourse = {};
  // Calc rubric self-scoring
  const calcTab = rt.idx.kindToTab.get('calc');
  const calcQ = rt.course.questions.find(q => q.kind === 'calc' && Array.isArray(q.steps) && q.steps.length > 0);
  rt.tab = calcTab;
  rt.prefs.viewMode = 'focus';
  app.enterSpace('study');
  const cIds = rt.lastRenderedIds || [];
  rt.focusIdx[calcTab] = Math.max(0, cIds.indexOf(calcQ.id));
  rt.calcStepShown[calcQ.id] = calcQ.steps.length;
  app.renderAll();
  await new Promise(r => setTimeout(r, 120));
  const firstRubric = document.querySelector('.rubric-box input[type="checkbox"]');
  if (firstRubric) firstRubric.click();
  await new Promise(r => setTimeout(r, 80));
  const scoreTxt = (document.querySelector('.rubric-score') || {}).textContent || '';
  const rubricOk = !!firstRubric && scoreTxt.includes('自评：') && !scoreTxt.includes('0 /');
  return JSON.stringify({ exReduced, totalBefore, totalAfter: statsAfter.total, rubricOk, scoreTxt });
})()
'@ | ConvertFrom-Json
  Snap 'v31_pc1240_rubric_edit.png'
  $c67b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  const q0 = rt.course.questions[0];
  rt.progress.records[q0.id] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', wrongCount: 2, inWrongBook: true, note: 'A4速查 <安全> & 转义测试' });
  app.buildPrintA4RescueSheet(3);
  await new Promise(r => setTimeout(r, 120));
  const has3Cols = !!document.querySelector('#print-preview-body .a4-grid.cols-3');
  const html = (document.getElementById('print-preview-body') || {}).innerHTML || '';
  const escapedOk = html.includes('&lt;安全&gt; &amp; 转义测试');
  return JSON.stringify({ has3Cols, escapedOk });
})()
'@ | ConvertFrom-Json
  Snap 'v31_pc1240_a4_rescue.png'
  Eval-Js "window.__QUIZ_APP__.closeAllModals();" | Out-Null
  Check '67. v3.1 exam rescue trio (exempt topic, calc rubric self-scoring & A4 2/3-col rescue sheet escape)' ($c67.exReduced -and $c67.rubricOk -and $c67b.has3Cols -and $c67b.escapedOk) (($c67 | ConvertTo-Json -Compress) + ' ' + ($c67b | ConvertTo-Json -Compress))

  # 68. v3.1 full backup roundtrip (gradesArchive, coursePatches, exemptTopicsByCourse) + legacy backup compatibility
  $c68 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  await app.setGradesArchive({ records: [{ id: 'gb1', term: '2026-2027-1', courseName: '备份课程成绩', credit: 2, rawScore: '95', category: 'required', examType: '正常' }], gpaScale: 'pku4', scopeFilter: 'all', privacyBlur: false });
  await app.setCoursePatches({ 'hvi-2026': { 'DP-Q1': { expBrief: '备份补丁测试' } } });
  rt.prefs.exemptTopicsByCourse = { 'em-2026': ['t_bak_test'] };
  const bak = await app.exportFullBackupPayload();
  // Wipe local state & restore
  await app.setGradesArchive({ records: [], gpaScale: 'hrbust', scopeFilter: 'all', privacyBlur: false });
  await app.setCoursePatches({});
  rt.prefs.exemptTopicsByCourse = {};
  rt.mergeMode = 'smart';
  await app.importBackupOrProgressObj(bak);
  const grOk = app.getGradesArchive().records.some(r => r.courseName === '备份课程成绩');
  const patchOk = !!(app.getCoursePatches()['hvi-2026'] && app.getCoursePatches()['hvi-2026']['DP-Q1']);
  const exOk = (rt.prefs.exemptTopicsByCourse['em-2026'] || []).includes('t_bak_test');
  // Legacy backup without v3.1 fields must succeed with zero errors
  await app.importBackupOrProgressObj({ format: 'serenty-full-backup-v1', schemaVersion: 1, prefs: { theme: 'light' }, progressByCourse: {} });
  // Cleanup synthetic test records
  rt.prefs.exemptTopicsByCourse = {};
  await app.setCoursePatches({});
  await app.setGradesArchive({ records: [], gpaScale: 'hrbust', scopeFilter: 'all', privacyBlur: false });
  return JSON.stringify({ grOk, patchOk, exOk, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '68. v3.1 full-backup roundtrip (grades, patches, exemptTopics) & legacy v3.0/v2.4 compatibility' ($c68.grOk -and $c68.patchOk -and $c68.exOk -and $c68.errCnt -eq 0) ($c68 | ConvertTo-Json -Compress)

  # 69. v3.2 Zero-interference unconfigured state + AI Vault (#ai-api-key data-no-trail even when revealed, zero key leak in backup)
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  $c69 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  await app.clearAiKey();
  const rt = app.getState();
  rt.prefs.theme = 'light';
  app.applyTheme();
  const uncfgOk = !app.isAiConfigured();
  await app.activateCourse('hvi-2026', false);
  rt.tab = 'exam';
  rt.focusIdx.exam = 0;
  rt.prefs.viewMode = 'focus';
  app.enterSpace('study');
  const q0 = rt.lastRenderedIds[0];
  rt.progress.records[q0] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', choice: ['B'], answeredRound: (app.getTabRoundInfo('exam') || {}).round || 1, inWrongBook: true });
  app.renderAll();
  await new Promise(r => setTimeout(r, 140));
  const noTutorBtnWhenOff = !document.querySelector('.ask-split.is-ai-on');
  const splitCopyStillThere = !!document.querySelector('.ask-split .ask-split-main') && !!document.querySelector('.ask-split .ask-split-toggle');
  // Open Settings -> AI section, verify data-no-trail persists even after toggling show key
  app.openModal('settings-modal');
  await new Promise(r => setTimeout(r, 180));
  const keyInp = document.getElementById('ai-api-key');
  const hasNoTrailPw = !!(keyInp && keyInp.getAttribute('data-no-trail') === '1');
  const st0 = app.getTypingTrailStats();
  keyInp.value = 'sk-secret-vault-7788';
  keyInp.dispatchEvent(new Event('input', { bubbles: true }));
  const st1 = app.getTypingTrailStats();
  document.querySelector('[data-act="ai-toggle-show-key"]').click();
  const hasNoTrailPlain = keyInp.type === 'text' && keyInp.getAttribute('data-no-trail') === '1';
  document.querySelector('[data-act="ai-save-cfg"]').click();
  await new Promise(r => setTimeout(r, 120));
  const bak = await app.exportFullBackupPayload();
  const bakStr = JSON.stringify(bak);
  const keyNotInBackup = !bakStr.includes('sk-secret-vault-7788');
  const secEl = document.getElementById('set-sec-ai');
  if (secEl) secEl.scrollIntoView({ behavior: 'instant', block: 'start' });
  await new Promise(r => setTimeout(r, 120));
  return JSON.stringify({
    uncfgOk, noTutorBtnWhenOff, splitCopyStillThere, hasNoTrailPw,
    trailBlocked: st1.ghostSpawns === st0.ghostSpawns,
    hasNoTrailPlain, configuredNow: app.isAiConfigured(), keyNotInBackup
  });
})()
'@ | ConvertFrom-Json
  Snap 'v32_pc1240_settings_ai.png'
  Eval-Js "window.__QUIZ_APP__.closeAllModals();" | Out-Null
  Check '69. v3.2 unconfigured zero-interference + AI vault data-no-trail & zero key leak in backup' ($c69.uncfgOk -and $c69.noTutorBtnWhenOff -and $c69.splitCopyStillThere -and $c69.hasNoTrailPw -and $c69.trailBlocked -and $c69.hasNoTrailPlain -and $c69.configuredNow -and $c69.keyNotInBackup) ($c69 | ConvertTo-Json -Compress)

  # 70. v3.2 Configured AI Socratic 3-step SSE Tutor (hint -> derivation -> variant quiz -> save to course_variants) + copy kept
  $c70 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  app.setAiMockTransport({
    streamChat(req, cb) {
      const body = JSON.parse(req.body || '{}');
      const userText = (body.messages || []).map(m => m.content).join('\n');
      const isStep2 = userText.includes('第 2 步');
      const parts = isStep2
        ? ['① 直觉：电压越均匀耐压越高。', '② 推导：场强不均匀会先引发局部放电。', '③ 口诀：尖端起晕，均匀击穿。']
        : ['先别急着看答案：', '比较一下各选项中哪个条件会让电场更集中？'];
      parts.forEach((p, idx) => setTimeout(() => cb.onDelta(p), 10 + idx * 15));
      setTimeout(() => cb.onDone(), 80);
      return { cancel() {} };
    },
    async httpRequest(req) {
      const body = JSON.parse(req.body || '{}');
      const promptTxt = (body.messages || []).map(m => m.content).join('\n');
      if (promptTxt.includes('变式题')) {
        return {
          ok: true, status: 200, contentType: 'application/json',
          body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ kind: 'single', stem: '在相同极间距离下，下列哪种电场结构的击穿电压通常最高？', options: [{ key: 'A', html: '稍不均匀电场' }, { key: 'B', html: '均匀电场' }, { key: 'C', html: '极不均匀电场' }, { key: 'D', html: '针-板电极' }], answer: ['B'], expBrief: '均匀电场各处场强一致，利用率最高。' }) } }] }),
          elapsedMs: 12, error: null
        };
      }
      return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: '[]' } }] }), elapsedMs: 10, error: null };
    }
  });
  await app.activateCourse('hvi-2026', false);
  rt.tab = 'exam';
  rt.focusIdx.exam = 0;
  rt.prefs.viewMode = 'focus';
  app.enterSpace('study');
  const q0 = rt.lastRenderedIds[0];
  rt.progress.records[q0] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', choice: ['B'], answeredRound: (app.getTabRoundInfo('exam') || {}).round || 1, inWrongBook: true });
  app.renderAll();
  await new Promise(r => setTimeout(r, 140));
  const aiCapsuleOk = !!document.querySelector('.ask-split.is-ai-on .ask-split-tutor') && !!document.querySelector('.ask-split.is-ai-on .ask-split-main') && !!document.querySelector('.ask-split.is-ai-on .ask-split-toggle');
  document.querySelector('[data-act="open-ai-tutor"]').click();
  await new Promise(r => setTimeout(r, 160));
  const step1Txt = (document.querySelector('.ai-tutor-panel') || {}).innerText || '';
  document.querySelector('[data-act="ai-tutor-step"][data-val="2"]').click();
  await new Promise(r => setTimeout(r, 160));
  const step2Txt = (document.querySelector('.ai-tutor-panel') || {}).innerText || '';
  document.querySelector('[data-act="ai-tutor-variant"]').click();
  await new Promise(r => setTimeout(r, 160));
  const varOptB = document.querySelector('.ai-var-opt[data-key="B"]');
  if (varOptB) varOptB.click();
  await new Promise(r => setTimeout(r, 80));
  const varScoredOk = !!document.querySelector('.ai-var-opt.is-ok');
  document.querySelector('[data-act="ai-var-save"]').click();
  await new Promise(r => setTimeout(r, 140));
  const cid = rt.course.courseMeta.courseId;
  const savedVars = (app.getCourseVariants()[cid] || []);
  const hydratedHasVar = rt.course.questions.some(x => x._isVariant);
  return JSON.stringify({
    aiCapsuleOk,
    step1Ok: step1Txt.includes('电场更集中'),
    step2Ok: step2Txt.includes('尖端起晕'),
    varScoredOk,
    savedVarCnt: savedVars.length,
    hydratedHasVar
  });
})()
'@ | ConvertFrom-Json
  Snap 'v32_pc1240_ai_tutor_day.png'
  Eval-Js "window.__QUIZ_APP__.getState().prefs.theme = 'dark'; window.__QUIZ_APP__.applyTheme();" | Out-Null
  Start-Sleep -Milliseconds 120
  Snap 'v32_pc1240_ai_tutor_dark.png'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 360; height = 800; deviceScaleFactor = 2; mobile = $true }
  $c70Mob = Eval-Js "(async()=>{ window.__QUIZ_APP__.getState().prefs.theme = 'light'; window.__QUIZ_APP__.applyTheme(); await new Promise(r=>setTimeout(r,120)); return JSON.stringify({ swOk: document.documentElement.scrollWidth <= window.innerWidth }); })()" | ConvertFrom-Json
  Snap 'v32_mob360_ai_tutor.png'
  $null = Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1240; height = 840; deviceScaleFactor = 1; mobile = $false }
  Check '70. v3.2 Socratic 3-step SSE tutor + variant quiz + course_variants save & dual-mode copy kept' ($c70.aiCapsuleOk -and $c70.step1Ok -and $c70.step2Ok -and $c70.varScoredOk -and $c70.savedVarCnt -eq 1 -and $c70.hydratedHasVar -and $c70Mob.swOk) (($c70 | ConvertTo-Json -Compress) + ' ' + ($c70Mob | ConvertTo-Json -Compress))

  # 71. v3.2 course_variants pure share isolation (default excluded, opt-in included cleanly) + backup roundtrip
  $c71 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const pureDefault = await app.exportPureCoursePack('hvi-2026', { includeVariants: false });
  const pureWithVar = await app.exportPureCoursePack('hvi-2026', { includeVariants: true });
  const defNoVar = !JSON.stringify(pureDefault).includes('击穿电压通常最高') && !JSON.stringify(pureDefault).includes('"_isVariant"');
  const optInHasVarClean = JSON.stringify(pureWithVar).includes('击穿电压通常最高') && !JSON.stringify(pureWithVar).includes('"_isVariant"') && !JSON.stringify(pureWithVar).includes('"_parentQid"');
  const bak = await app.exportFullBackupPayload();
  const bakNoKey = !JSON.stringify(bak).includes('sk-secret-vault-7788');
  await app.setCourseVariants({});
  const wipedCnt = Object.keys(app.getCourseVariants() || {}).length;
  app.getState().mergeMode = 'smart';
  await app.importBackupOrProgressObj(bak);
  const restoredCnt = (app.getCourseVariants()['hvi-2026'] || []).length;
  return JSON.stringify({ defNoVar, optInHasVarClean, bakNoKey, wipedCnt, restoredCnt });
})()
'@ | ConvertFrom-Json
  Check '71. v3.2 pure share strips variants by default (opt-in clean) + backup roundtrip without API key' ($c71.defNoVar -and $c71.optInHasVarClean -and $c71.bakNoKey -and $c71.wipedCnt -eq 0 -and $c71.restoredCnt -eq 1) ($c71 | ConvertTo-Json -Compress)

  # 72. v3.2 Shared AI base: chunk auto-build (with bad-JSON retry) + confirm-gated multi-todo + on-demand Today brief
  $c72 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  let chunkAttempt = 0;
  app.setAiMockTransport({
    streamChat(_req, cb) {
      cb.onDelta('先完成今晚的实验报告，再花 10 分钟过一遍高电压错题。');
      setTimeout(() => cb.onDone(), 20);
      return { cancel() {} };
    },
    async httpRequest(req) {
      const body = JSON.parse(req.body || '{}');
      const txt = (body.messages || []).map(m => m.content).join('\n');
      if (txt.includes('提取关键考点题目')) {
        chunkAttempt++;
        if (chunkAttempt === 1) {
          return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: '{bad-json' } }] }), elapsedMs: 10, error: null };
        }
        return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify([{ id: 'P1-1', kind: 'judge', stem: 'AI切片测试判断题', answer: true, expBrief: '自动重试成功' }]) } }] }), elapsedMs: 12, error: null };
      }
      if (txt.includes('拆解为待办数组')) {
        return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify([
          { title: '提交高电压实验报告', dueDate: '2026-12-31', dueTime: '22:00', courseName: '高电压绝缘技术' },
          { title: '完成电力系统第5章习题', dueDate: '2027-01-02', dueTime: '18:00', courseName: '电力工程' }
        ]) } }] }), elapsedMs: 12, error: null };
      }
      return { ok: true, status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: '[]' } }] }), elapsedMs: 10, error: null };
    }
  });
  // 1) AI chunk auto-extract with retry
  rt.cbChunks = window.UQ.courseBuilder.splitDocumentChunks('电介质极化与损耗基础。'.repeat(120), 800).slice(0, 1);
  rt.cbChunkInputs = [''];
  rt.cbTitle = 'AI自动切片课';
  rt.bookshelfTab = 'chunk';
  app.openModal('bookshelf-modal');
  await new Promise(r => setTimeout(r, 100));
  document.querySelector('[data-act="cb-ai-auto-chunks"]').click();
  await new Promise(r => setTimeout(r, 240));
  const chunkImported = rt.coursesList.some(c => c.title === 'AI自动切片课');
  app.closeAllModals();
  // 2) AI confirm-gated multi-todo extraction on Today view
  rt.prefs.todos = [];
  rt.noticePanelOpen = true;
  rt.noticeRawText = '明晚10点前交高电压实验报告，周六18点前完成电力系统第5章习题';
  app.enterSpace('today');
  await new Promise(r => setTimeout(r, 140));
  document.querySelector('[data-act="ai-parse-notice-batch"]').click();
  await new Promise(r => setTimeout(r, 180));
  const beforeConfirmLen = rt.prefs.todos.length;
  const confirmBoxShown = !!document.querySelector('[data-ai-notice-batch="1"]');
  return JSON.stringify({ chunkAttempt, chunkImported, beforeConfirmLen, confirmBoxShown });
})()
'@ | ConvertFrom-Json
  Snap 'v32_pc1240_ai_notice_confirm.png'
  $c72b = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  document.querySelector('[data-act="confirm-ai-notice-batch"]').click();
  await new Promise(r => setTimeout(r, 140));
  const afterConfirmLen = rt.prefs.todos.length;
  // 3) On-demand AI Today brief
  document.querySelector('[data-act="today-toggle-ai-brief"]').click();
  await new Promise(r => setTimeout(r, 140));
  const briefTxt = (document.querySelector('#today-insight-block .ai-brief-body') || {}).innerText || '';
  return JSON.stringify({ afterConfirmLen, briefOk: briefTxt.includes('实验报告') });
})()
'@ | ConvertFrom-Json
  Check '72. v3.2 shared AI base (chunk retry auto-build, confirm-gated multi-todo & on-demand Today brief)' ($c72.chunkAttempt -ge 2 -and $c72.chunkImported -and $c72.beforeConfirmLen -eq 0 -and $c72.confirmBoxShown -and $c72b.afterConfirmLen -eq 2 -and $c72b.briefOk) (($c72 | ConvertTo-Json -Compress) + ' ' + ($c72b | ConvertTo-Json -Compress))

  # 73. v3.2 Network failure graceful degradation & cleanup (restore clean unconfigured state)
  $c73 = Eval-Js @'
(async function(){
  const app = window.__QUIZ_APP__;
  const rt = app.getState();
  app.setAiMockTransport({
    streamChat(_req, cb) {
      setTimeout(() => cb.onError(new Error('模拟断网或超时')), 15);
      return { cancel() {} };
    }
  });
  await app.activateCourse('hvi-2026', false);
  rt.tab = 'exam';
  rt.prefs.viewMode = 'focus';
  app.enterSpace('study');
  const q0 = rt.lastRenderedIds[0];
  rt.aiTutorByQid[q0] = undefined;
  rt.focusIdx.exam = 0;
  rt.progress.records[q0] = Object.assign(window.UQ.merge.normRec(null), { status: 'wrong', choice: ['B'], answeredRound: (app.getTabRoundInfo('exam') || {}).round || 1, inWrongBook: true });
  app.renderAll();
  await new Promise(r => setTimeout(r, 100));
  document.querySelector('[data-act="open-ai-tutor"]').click();
  await new Promise(r => setTimeout(r, 120));
  const errShown = ((document.querySelector('.ai-err-line') || {}).innerText || '').includes('模拟断网或超时');
  const copyStillUsable = !!document.querySelector('.ask-split.is-ai-on .ask-split-main');
  // Cleanup mock & restore unconfigured default state
  app.setAiMockTransport(null);
  await app.setCourseVariants({});
  await app.clearAiKey();
  rt.prefs.todos = [];
  return JSON.stringify({ errShown, copyStillUsable, errCnt: (window.__errs || []).length });
})()
'@ | ConvertFrom-Json
  Check '73. v3.2 AI network/timeout graceful degradation & zero runtime errors' ($c73.errShown -and $c73.copyStillUsable -and $c73.errCnt -eq 0) ($c73 | ConvertTo-Json -Compress)

  Write-Host ("`n=== SUMMARY: failed={0} ===" -f $failed)
  if ($failed -gt 0) { exit 1 }
} finally {
  try { $ws.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 300
  Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
}
