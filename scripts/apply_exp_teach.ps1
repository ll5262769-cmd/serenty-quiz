$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'
$workOut = Join-Path $projRoot 'courses\_work\out'

function Escape-JsonStr([string]$s) {
  if ($null -eq $s) { return 'null' }
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  for ($i = 0; $i -lt $s.Length; $i++) {
    $ch = $s[$i]
    $code = [int][char]$ch
    switch ($code) {
      34 { [void]$sb.Append('\"') }
      92 { [void]$sb.Append('\\') }
      8  { [void]$sb.Append('\b') }
      12 { [void]$sb.Append('\f') }
      10 { [void]$sb.Append('\n') }
      13 { [void]$sb.Append('\r') }
      9  { [void]$sb.Append('\t') }
      default {
        if ($code -lt 32) { [void]$sb.Append(('\u{0:x4}' -f $code)) }
        else { [void]$sb.Append($ch) }
      }
    }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}

function ConvertTo-StrictJson($val, [int]$depth = 0, [bool]$pretty = $false) {
  if ($null -eq $val) { return 'null' }
  if ($val -is [bool]) { return $val.ToString().ToLowerInvariant() }
  if ($val -is [int] -or $val -is [long] -or $val -is [double] -or $val -is [decimal] -or $val -is [single]) {
    if ($val -is [double] -and ([double]::IsNaN($val) -or [double]::IsInfinity($val))) { return 'null' }
    return ([System.Convert]::ToString($val, [System.Globalization.CultureInfo]::InvariantCulture))
  }
  if ($val -is [string]) { return (Escape-JsonStr $val) }
  if ($val -is [System.Collections.IDictionary]) {
    if ($val.Count -eq 0) { return '{}' }
    $parts = New-Object System.Collections.Generic.List[string]
    $indent = if ($pretty) { '  ' * ($depth + 1) } else { '' }
    $closeIndent = if ($pretty) { '  ' * $depth } else { '' }
    foreach ($k in $val.Keys) {
      $vJson = ConvertTo-StrictJson $val[$k] ($depth + 1) $pretty
      if ($pretty) { $parts.Add($indent + (Escape-JsonStr ([string]$k)) + ': ' + $vJson) }
      else { $parts.Add((Escape-JsonStr ([string]$k)) + ':' + $vJson) }
    }
    if ($pretty) { return "{`n" + ($parts -join ",`n") + "`n$closeIndent}" }
    return '{' + ($parts -join ',') + '}'
  }
  if ($val -is [System.Management.Automation.PSCustomObject]) {
    $props = @($val.PSObject.Properties)
    if ($props.Count -eq 0) { return '{}' }
    $parts = New-Object System.Collections.Generic.List[string]
    $indent = if ($pretty) { '  ' * ($depth + 1) } else { '' }
    $closeIndent = if ($pretty) { '  ' * $depth } else { '' }
    foreach ($p in $props) {
      $vJson = ConvertTo-StrictJson $p.Value ($depth + 1) $pretty
      if ($pretty) { $parts.Add($indent + (Escape-JsonStr ([string]$p.Name)) + ': ' + $vJson) }
      else { $parts.Add((Escape-JsonStr ([string]$p.Name)) + ':' + $vJson) }
    }
    if ($pretty) { return "{`n" + ($parts -join ",`n") + "`n$closeIndent}" }
    return '{' + ($parts -join ',') + '}'
  }
  if ($val -is [System.Collections.IEnumerable]) {
    $parts = New-Object System.Collections.Generic.List[string]
    foreach ($item in $val) {
      $parts.Add((ConvertTo-StrictJson $item ($depth + 1) $pretty))
    }
    return '[' + ($parts -join ',') + ']'
  }
  return (Escape-JsonStr ([string]$val))
}

function Has-HardcodedLetter([string]$text) {
  if (-not $text) { return $false }
  $stripped = $text -replace '\{\{opt:[A-H]\}\}', '' -replace '<[^>]+>', ' ' -replace '&[a-zA-Z0-9#]+;', ' '
  if ($stripped -match '(?<![A-Za-z0-9_])[A-D]\s*(?:项|选项|错|对|正确|错误)') { return $true }
  if ($stripped -match '(?:故选|应选|正确答案为|答案为|选|排除)\s*[A-D](?![A-Za-z0-9_·\.\u00B7\-])') { return $true }
  return $false
}

function Has-UnclosedDollar([string]$text) {
  if (-not $text) { return $false }
  $stripped = $text.Replace('\$', '').Replace('$$', '')
  $cnt = ([regex]::Matches($stripped, '\$')).Count
  return (($cnt % 2) -eq 1)
}

$courses = @(
  @{ cid = 'hvi-2026'; prefix = 'hvi'; batchCount = 7 },
  @{ cid = 'ps-2026';  prefix = 'ps';  batchCount = 4 },
  @{ cid = 'em-2026';  prefix = 'em';  batchCount = 9 }
)

$violations = New-Object System.Collections.Generic.List[string]
$staged = @{}

foreach ($cSpec in $courses) {
  $cid = $cSpec.cid
  $coursePath = Join-Path $projRoot "courses\$cid\course.json"
  $patchPath  = Join-Path $projRoot "courses\$cid\exp_teach_patch.json"
  $pack = [System.IO.File]::ReadAllText($coursePath, $utf8NoBom) | ConvertFrom-Json
  $origPatch = [System.IO.File]::ReadAllText($patchPath, $utf8NoBom) | ConvertFrom-Json

  $qMap = @{}
  foreach ($q in $pack.questions) { $qMap[[string]$q.id] = $q }

  $merged = @{}
  $origCount = 0
  foreach ($p in $origPatch.PSObject.Properties) {
    $qid = [string]$p.Name
    $merged[$qid] = [ordered]@{
      intuition  = ([string]$p.Value.intuition).Trim()
      derivation = ([string]$p.Value.derivation).Trim()
      pitfall    = ([string]$p.Value.pitfall).Trim()
    }
    $origCount++
  }

  $newCount = 0
  for ($i = 1; $i -le $cSpec.batchCount; $i++) {
    $bName = ('{0}_{1:d2}.json' -f $cSpec.prefix, $i)
    $bPath = Join-Path $workOut $bName
    if (-not (Test-Path -LiteralPath $bPath)) {
      $violations.Add("$cid / $bName : 缺少批次输出文件")
      continue
    }
    $bObj = [System.IO.File]::ReadAllText($bPath, $utf8NoBom) | ConvertFrom-Json
    foreach ($p in $bObj.PSObject.Properties) {
      $qid = [string]$p.Name
      if (-not $qMap.ContainsKey($qid)) {
        $violations.Add("$cid / $qid ($bName) : 无效或不存在的题号")
        continue
      }
      if ($merged.ContainsKey($qid)) {
        $violations.Add("$cid / $qid ($bName) : 重复或试图覆盖已有键")
        continue
      }
      $merged[$qid] = [ordered]@{
        intuition  = ([string]$p.Value.intuition).Trim()
        derivation = ([string]$p.Value.derivation).Trim()
        pitfall    = ([string]$p.Value.pitfall).Trim()
      }
      $newCount++
    }
  }

  # Coverage & quality audit across ALL questions in this course
  $seenIntuitions = @{}
  $missCount = 0
  foreach ($q in $pack.questions) {
    $qid = [string]$q.id
    if (-not $merged.ContainsKey($qid)) {
      $violations.Add("$cid / $qid : 缺失 expTeach")
      $missCount++
      continue
    }
    $et = $merged[$qid]
    foreach ($f in @('intuition', 'derivation', 'pitfall')) {
      $val = [string]$et[$f]
      if (-not $val -or $val.Length -lt 15 -or $val.Length -gt 360) {
        $violations.Add("$cid / $qid.$f : 长度越界 len=$($val.Length)")
      }
      if ($val -match '<[A-Za-z]') {
        $violations.Add("$cid / $qid.$f : 含 <字母 风险 -> $($val -replace '[\r\n]',' ')")
      }
      if (Has-UnclosedDollar $val) {
        $violations.Add("$cid / $qid.$f : 含奇数个 `$ 符号")
      }
      if ($val -match '\{\{opt:') {
        $violations.Add("$cid / $qid.$f : 残留 {{opt: 占位符")
      }
      if ($val -match '(?i)\b(?:claude|anthropic)\b') {
        $violations.Add("$cid / $qid.$f : 含禁用品牌词")
      }
      if (($q.kind -eq 'single' -or $q.kind -eq 'multi') -and (Has-HardcodedLetter $val)) {
        $violations.Add("$cid / $qid.$f : 选择题疑似硬编码选项字母 (W01)")
      } elseif (Has-HardcodedLetter $val) {
        $violations.Add("$cid / $qid.$f : 疑似硬编码选项字母 (W01)")
      }
    }
    $intKey = [string]$et['intuition']
    if ($seenIntuitions.ContainsKey($intKey)) {
      $violations.Add("$cid / $qid.intuition : 与 $($seenIntuitions[$intKey]) 完全重复")
    } else {
      $seenIntuitions[$intKey] = $qid
    }
  }

  Write-Output ("AUDIT $cid : total=$($pack.questions.Count), orig=$origCount, new=$newCount, merged=$($merged.Count), missing=$missCount")
  $staged[$cid] = @{
    pack       = $pack
    merged     = $merged
    coursePath = $coursePath
    patchPath  = $patchPath
    origQCount = $pack.questions.Count
    origAssets = @($pack.assets.PSObject.Properties).Count
  }
}

if ($violations.Count -gt 0) {
  Write-Output ("`n=== VIOLATIONS ($($violations.Count)) ===")
  $violations | ForEach-Object { Write-Output "  [ERR] $_" }
  exit 1
}

# All clean -> write formatted exp_teach_patch.json and strict course.json
foreach ($cSpec in $courses) {
  $cid = $cSpec.cid
  $info = $staged[$cid]
  $pack = $info.pack
  $merged = $info.merged

  $orderedPatch = [ordered]@{}
  foreach ($q in $pack.questions) {
    $qid = [string]$q.id
    $orderedPatch[$qid] = $merged[$qid]
    if ($q.PSObject.Properties['expTeach']) {
      $q.expTeach = [pscustomobject]$merged[$qid]
    } else {
      $q | Add-Member -MemberType NoteProperty -Name 'expTeach' -Value ([pscustomobject]$merged[$qid])
    }
  }

  $patchJson = ConvertTo-StrictJson $orderedPatch 0 $true
  [System.IO.File]::WriteAllText($info.patchPath, $patchJson, $utf8NoBom)

  $courseJson = ConvertTo-StrictJson $pack 0 $false
  [System.IO.File]::WriteAllText($info.coursePath, $courseJson, $utf8NoBom)

  # Re-read sanity check
  $recheck = [System.IO.File]::ReadAllText($info.coursePath, $utf8NoBom) | ConvertFrom-Json
  $newQCount = $recheck.questions.Count
  $newAssets = @($recheck.assets.PSObject.Properties).Count
  $newTeachCount = @($recheck.questions | Where-Object { $_.expTeach -and $_.expTeach.intuition }).Count
  $badArr = 0
  foreach ($rq in $recheck.questions) {
    if ($rq.kind -eq 'single' -or $rq.kind -eq 'multi') {
      if (-not ($rq.answer -is [System.Array])) { $badArr++ }
    } elseif ($rq.kind -eq 'calc') {
      if (-not ($rq.steps -is [System.Array])) { $badArr++ }
    } elseif ($rq.kind -eq 'cloze') {
      if (-not ($rq.blanks -is [System.Array])) { $badArr++ }
    }
  }
  if ($newQCount -ne $info.origQCount -or $newAssets -ne $info.origAssets -or $newTeachCount -ne $info.origQCount -or $badArr -gt 0) {
    throw "Sanity check failed for $cid : q=$newQCount/$($info.origQCount), assets=$newAssets/$($info.origAssets), teach=$newTeachCount, badArr=$badArr"
  }
  $fi = Get-Item -LiteralPath $info.coursePath
  Write-Output ("WROTE $cid : q=$newQCount, teach=$newTeachCount/$newQCount, assets=$newAssets, badArr=$badArr, size={0:N0} bytes" -f $fi.Length)
}

Write-Output "=== APPLY OK: 622/622 expTeach MERGED WITH 0 VIOLATIONS ==="
