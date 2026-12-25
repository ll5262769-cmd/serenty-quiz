$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$htmlPath = 'G:\我的云端硬盘\Serenty_三合一专业课刷题.html'
$outDir = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz\shots'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 9247
$userData = Join-Path $env:TEMP ("uq_cdp_" + [guid]::NewGuid().ToString('N'))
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

  # 3. Anti-fake cooldown streak + shuffle option placeholder immune + no-expTeach hides toggle
  $streakTest = Eval-Js @'
(function(){
  const rt = window.__QUIZ_APP__.getState();
  // Immediate redo DP-Q2 correctly -> MUST NOT increment streak (cooldown 600s)
  document.querySelector('[data-act="redo-q"]').click();
  const optOrderAfterRedo = (rt.progress.optOrder['DP-Q2'] || []).join('');
  const expNoTokenBefore = (document.body.innerText.indexOf('{{opt:') === -1);
  document.querySelector('.opt-btn[data-key="B"]').click();
  const r1 = rt.progress.records['DP-Q2'];
  const blocked = (r1.inWrongBook === true && r1.streak === 0 && !!(rt.feedbackById['DP-Q2'] && rt.feedbackById['DP-Q2'].antiFakeBlocked));
  const expNoTokenAfter = (document.body.innerText.indexOf('{{opt:') === -1);
  // Now start Retest Round 1 -> answer B -> streak should become 1
  if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  document.querySelector('[data-act="switch-tab"][data-val="wrong"]').click();
  document.querySelector('[data-act="start-retest"]').click();
  document.querySelector('.opt-btn[data-key="B"]').click();
  if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  const r2 = rt.progress.records['DP-Q2'];
  // Start Retest Round 2 (exit Round 1 first, then restart) -> answer B -> streak should become 2 & move out + pinnedKeepIds keeps it visible
  document.querySelector('[data-act="exit-retest"]').click();
  document.querySelector('[data-act="start-retest"]').click();
  document.querySelector('.opt-btn[data-key="B"]').click();
  if (rt.autoNextTimer) { clearTimeout(rt.autoNextTimer); rt.autoNextTimer = null; }
  const r3 = rt.progress.records['DP-Q2'];
  const keptOnScreen = !!document.querySelector('.q-card[data-id="DP-Q2"]');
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
  return JSON.stringify({ optOrderAfterRedo, blocked, s1: r1.streak, s2: r2.streak, s3: r3.streak, inWb3: r3.inWrongBook, keptOnScreen, expNoTokenBefore, expNoTokenAfter, hasTierOnDPQ3, dpq3TeachBlocks });
})()
'@ | ConvertFrom-Json
  Check '7. Anti-fake cooldown streak + pinnedKeep + shuffle immune + DP-Q3 teach' ($streakTest.blocked -and $streakTest.s2 -eq 1 -and $streakTest.s3 -eq 2 -and (-not $streakTest.inWb3) -and $streakTest.keptOnScreen -and $streakTest.expNoTokenAfter -and $streakTest.hasTierOnDPQ3 -and $streakTest.dpq3TeachBlocks -eq 3) ($streakTest | ConvertTo-Json -Compress)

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
  const motorNoTier = !document.querySelector('.tier-seg');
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

  # 14. Zero forbidden brand mentions across entire HTML output
  $rawHtml = [System.IO.File]::ReadAllText($htmlPath, [System.Text.UTF8Encoding]::new($false))
  $brandHits = ([regex]::Matches($rawHtml, '(?i)\b(?:claude|anthropic)\b')).Count
  Check '14. Zero brand identifiers in output HTML' ($brandHits -eq 0) ("hits=$brandHits")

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
  const hasReplayBtn = !!document.querySelector('[data-act="replay-easter-egg"]');
  window.__QUIZ_APP__.closeAllModals();
  return JSON.stringify({ retriggered, hasReplayBtn });
})()
'@ | ConvertFrom-Json
  Check '22. All-choices-done unlocks Easter egg once + replay btn' ($eggCheck.totalChoice -eq 65 -and $eggCheck.unlockedTs -and $eggCheck.eggVisible -and $eggCheck.hasAcc -and (-not $eggCheck2.retriggered) -and $eggCheck2.hasReplayBtn) (($eggCheck | ConvertTo-Json -Compress) + ' ' + ($eggCheck2 | ConvertTo-Json -Compress))

  Write-Host ("`n=== SUMMARY: failed={0} ===" -f $failed)
  if ($failed -gt 0) { exit 1 }
} finally {
  try { $ws.Dispose() } catch {}
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 300
  Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
}
