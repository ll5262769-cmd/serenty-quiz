$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'
$inDir = Join-Path $projRoot 'courses\_work\in'
$outDir = Join-Path $projRoot 'courses\_work\out'

if (Test-Path $inDir) { Remove-Item -Recurse -Force $inDir }
New-Item -ItemType Directory -Force $inDir, $outDir | Out-Null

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

function Strip-Html([string]$s) {
  if (-not $s) { return '' }
  $t = $s -replace '<br\s*/?>', ' / '
  $t = $t -replace '</?(?:p|div|li|tr)>', ' '
  $t = $t -replace '<sub>(.*?)</sub>', '_($1)'
  $t = $t -replace '<sup>(.*?)</sup>', '^($1)'
  $t = $t -replace '<[^>]+>', ''
  $t = $t -replace '&nbsp;', ' '
  $t = $t -replace '&amp;', '&'
  $t = $t -replace '&lt;', '<'
  $t = $t -replace '&gt;', '>'
  $t = $t -replace '&quot;', '"'
  $t = $t -replace '&#39;', "'"
  $t = $t -replace '\s+', ' '
  return $t.Trim()
}

function Clean-Question($q) {
  $obj = [ordered]@{
    id      = [string]$q.id
    kind    = [string]$q.kind
    topicId = [string]$q.topicId
    groupId = [string]$q.groupId
  }
  if ($q.source) { $obj['source'] = [string]$q.source }
  if ($q.num) { $obj['num'] = [string]$q.num }
  if ($q.tags -and @($q.tags).Count -gt 0) { $obj['tags'] = @($q.tags | ForEach-Object { [string]$_ }) }
  $obj['stem'] = Strip-Html ([string]$q.stem)

  if ($q.kind -eq 'single' -or $q.kind -eq 'multi') {
    $opts = New-Object System.Collections.Generic.List[object]
    foreach ($o in @($q.options)) {
      $oo = [ordered]@{
        key  = [string]$o.key
        text = Strip-Html ([string]$o.html)
      }
      if ($o.note) { $oo['note'] = Strip-Html ([string]$o.note) }
      $opts.Add($oo)
    }
    $obj['options'] = $opts
    $obj['answer'] = @($q.answer | ForEach-Object { [string]$_ })
  } elseif ($q.kind -eq 'judge') {
    $obj['answer'] = [bool]$q.answer
  } elseif ($q.kind -eq 'flashcard') {
    $obj['answerHtml'] = Strip-Html ([string]$q.answerHtml)
  } elseif ($q.kind -eq 'cloze') {
    $blanks = New-Object System.Collections.Generic.List[object]
    foreach ($b in @($q.blanks)) {
      $blanks.Add([ordered]@{
        index  = [int]$b.index
        accept = @($b.accept | ForEach-Object { [string]$_ })
      })
    }
    $obj['blanks'] = $blanks
  } elseif ($q.kind -eq 'calc') {
    $steps = New-Object System.Collections.Generic.List[object]
    foreach ($st in @($q.steps)) {
      $steps.Add([ordered]@{
        title   = Strip-Html ([string]$st.title)
        content = Strip-Html ([string]$st.content)
      })
    }
    $obj['steps'] = $steps
  }

  if ($q.expBrief) { $obj['expBrief'] = Strip-Html ([string]$q.expBrief) }
  return $obj
}

$specs = @(
  @{ cid = 'hvi-2026'; prefix = 'hvi'; sizes = @(28, 28, 28, 28, 28, 28, 28) },
  @{ cid = 'ps-2026';  prefix = 'ps';  sizes = @(29, 29, 29, 28) },
  @{ cid = 'em-2026';  prefix = 'em';  sizes = @(29, 29, 29, 29, 29, 29, 29, 29, 30) }
)

$grandTotal = 0
foreach ($sp in $specs) {
  $cid = $sp.cid
  $prefix = $sp.prefix
  $sizes = $sp.sizes
  $coursePath = Join-Path $projRoot "courses\$cid\course.json"
  $pack = [System.IO.File]::ReadAllText($coursePath, $utf8NoBom) | ConvertFrom-Json
  $missing = New-Object System.Collections.Generic.List[object]
  foreach ($q in $pack.questions) {
    $hasTeach = $q.expTeach -and $q.expTeach.intuition -and ([string]$q.expTeach.intuition).Trim().Length -gt 0
    if (-not $hasTeach) {
      $missing.Add((Clean-Question $q))
    }
  }
  $expected = ($sizes | Measure-Object -Sum).Sum
  if ($missing.Count -ne $expected) {
    throw "Course $cid missing count $($missing.Count) != expected $expected"
  }
  $offset = 0
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $slice = New-Object System.Collections.Generic.List[object]
    for ($j = 0; $j -lt $sz; $j++) {
      $slice.Add($missing[$offset + $j])
    }
    $offset += $sz
    $bName = ('{0}_{1:d2}' -f $prefix, ($i + 1))
    $bObj = [ordered]@{
      courseId  = $cid
      course    = [string]$pack.courseMeta.title
      batch     = $bName
      count     = $slice.Count
      questions = $slice
    }
    $bPath = Join-Path $inDir "$bName.json"
    [System.IO.File]::WriteAllText($bPath, (ConvertTo-StrictJson $bObj 0 $true), $utf8NoBom)
    $fi = Get-Item -LiteralPath $bPath
    Write-Output ("WROTE {0}.json : count={1}, size={2:N0} bytes" -f $bName, $slice.Count, $fi.Length)
    $grandTotal += $slice.Count
  }
}

Write-Output ("=== TOTAL EXPORTED: $grandTotal ===")
if ($grandTotal -ne 573) {
  throw "Expected 573 exported questions, got $grandTotal"
}
