$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

$srcHtml = 'G:\我的云端硬盘\高电压绝缘技术\高电压绝缘技术_考前手机交互刷题版.html'
$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'
$patchPath = Join-Path $projRoot 'courses\hvi-2026\exp_teach_patch.json'
$outJson = Join-Path $projRoot 'courses\hvi-2026\course.json'

# Use a small helper C# JSON serializer or Chrome JS? We have custom strict JSON writer in PowerShell
# so single-element arrays stay JSON arrays, booleans stay booleans, ints stay ints!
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
        if ($code -lt 32) {
          [void]$sb.Append(('\u{0:x4}' -f $code))
        } else {
          [void]$sb.Append($ch)
        }
      }
    }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}

function ConvertTo-StrictJson($val) {
  if ($null -eq $val) { return 'null' }
  if ($val -is [bool]) { return ($val.ToString().ToLowerInvariant()) }
  if ($val -is [int] -or $val -is [long] -or ($val -is [double] -and -not [double]::IsNaN($val)) -or $val -is [decimal]) {
    return $val.ToString([System.Globalization.CultureInfo]::InvariantCulture)
  }
  if ($val -is [string]) { return (Escape-JsonStr $val) }
  if ($val -is [System.Collections.IDictionary]) {
    $parts = New-Object System.Collections.Generic.List[string]
    foreach ($k in $val.Keys) {
      $parts.Add((Escape-JsonStr ([string]$k)) + ':' + (ConvertTo-StrictJson $val[$k]))
    }
    return '{' + ($parts -join ',') + '}'
  }
  if ($val -is [System.Collections.IEnumerable]) {
    $parts = New-Object System.Collections.Generic.List[string]
    foreach ($item in $val) {
      $parts.Add((ConvertTo-StrictJson $item))
    }
    return '[' + ($parts -join ',') + ']'
  }
  return (Escape-JsonStr ([string]$val))
}

function Replace-OptionLetters([string]$html) {
  if (-not $html) { return '' }
  # First replace list forms like "A、B 项" / "B、C、D 三项" / "A 与 B 项" / "A/B 项"
  $s = $html
  # Protect HTML tags by splitting on tags
  $tokens = [regex]::Split($s, '(<[^>]+>)')
  for ($i = 0; $i -lt $tokens.Length; $i++) {
    $t = $tokens[$i]
    if ($t.StartsWith('<')) { continue }
    # List patterns: "B、C、D 三项", "A、B项", "B 与 C 项"
    $t = [regex]::Replace($t, '(?<![A-Za-z0-9_])([A-D])(?:\s*([、，,/与和及])\s*([A-D]))(?:\s*([、，,/与和及])\s*([A-D]))?(?=\s*(?:三?两?个?项|选项|均|都|错|对))', {
      param($m)
      $res = '{{opt:' + $m.Groups[1].Value + '}}'
      if ($m.Groups[2].Success) { $res += $m.Groups[2].Value + '{{opt:' + $m.Groups[3].Value + '}}' }
      if ($m.Groups[4].Success) { $res += $m.Groups[4].Value + '{{opt:' + $m.Groups[5].Value + '}}' }
      return $res
    })
    # Single option context: "A 项", "B选项", "C错", "D正确", "选A", "排除B", "答案C"
    $t = [regex]::Replace($t, '(?<![A-Za-z0-9_])([A-D])(?=\s*(?:项|选项|说法|表述|描述|正确|错误|错|对|漏掉|漏了|混淆|混了|说反|写反|颠倒|单位错|是经典|中|为))', '{{opt:$1}}')
    $t = [regex]::Replace($t, '(?<=(?:故选|应选|正确答案为|答案为|选|排除)\s*)([A-D])(?![A-Za-z0-9_])', '{{opt:$1}}')
    # Also "B、C、D" followed by nothing special after "排除" or "干扰项"
    $t = [regex]::Replace($t, '(?<=干扰项[排雷：:\s]*)([A-D])(?![A-Za-z0-9_])', '{{opt:$1}}')
    $tokens[$i] = $t
  }
  return ($tokens -join '')
}

function Has-AmbiguousOptionLetter([string]$html) {
  if (-not $html) { return $false }
  # Strip existing {{opt:X}} and HTML tags
  $clean = $html -replace '\{\{opt:[A-H]\}\}', ''
  $clean = $clean -replace '<[^>]+>', ' '
  $clean = $clean -replace '&[a-zA-Z0-9#]+;', ' '
  # Avoid matching physics units/quantities: 1 A, 20 C, f=..., C-M, etc.
  if ($clean -match '(?<![A-Za-z0-9_])([A-D])\s*(?:项|选项|错|对|正确|错误)') { return $true }
  if ($clean -match '(?:选|排除)\s*([A-D])(?![A-Za-z0-9_])') { return $true }
  return $false
}

function Extract-OptionNotes([string]$exp, [string[]]$keys) {
  $notes = @{}
  $cleanBrief = $exp
  $splitMatch = [regex]::Match($exp, '(?:<br\s*/?>)?\s*<(?:strong|b)>\s*【?\s*(?:干扰项排雷|选项排雷|排雷)\s*】?[：:]?\s*</(?:strong|b)>\s*')
  if (-not $splitMatch.Success) {
    return @{ notes = $notes; brief = (Replace-OptionLetters $exp) }
  }
  $before = $exp.Substring(0, $splitMatch.Index).Trim()
  $after = $exp.Substring($splitMatch.Index + $splitMatch.Length).Trim()
  # Replace option letters inside "after" first? Better parse raw "A 项..." segments!
  $segs = [regex]::Split($after, '\s*[；;]\s*(?=[A-D](?:\s*[、，,/与和及]\s*[A-D])*\s*(?:三?两?个?项|选项|错|对|为|是|漏|混|说|写|均|都|单位|中))')
  $leftover = New-Object System.Collections.Generic.List[string]
  foreach ($seg in $segs) {
    $segTrim = $seg.Trim()
    if (-not $segTrim) { continue }
    $m = [regex]::Match($segTrim, '^([A-D])(?:\s*[、，,/与和及]\s*([A-D]))?(?:\s*[、，,/与和及]\s*([A-D]))?\s*(?:三?两?个?项|选项)\s*[：:，,是为]?\s*(.*)$')
    if ($m.Success) {
      $body = Replace-OptionLetters $m.Groups[4].Value.Trim()
      $targetKeys = @($m.Groups[1].Value)
      if ($m.Groups[2].Success) { $targetKeys += $m.Groups[2].Value }
      if ($m.Groups[3].Success) { $targetKeys += $m.Groups[3].Value }
      if ($targetKeys.Count -eq 1 -and $body.Length -gt 0) {
        $k = $targetKeys[0]
        if ($keys -contains $k) {
          $notes[$k] = $body
          continue
        }
      }
      # Multi-letter summary note like "B、C、D 三项均..." -> assign to each if empty
      if ($targetKeys.Count -gt 1 -and $body.Length -gt 0) {
        $assignedAll = $true
        foreach ($tk in $targetKeys) {
          if ($keys -contains $tk -and -not $notes.ContainsKey($tk)) {
            $notes[$tk] = $body
          } else {
            $assignedAll = $false
          }
        }
        if ($assignedAll) { continue }
      }
    }
    $leftover.Add((Replace-OptionLetters $segTrim))
  }
  $briefFinal = Replace-OptionLetters $before
  if ($leftover.Count -gt 0) {
    $briefFinal += '<br/><strong>干扰项排雷：</strong>' + ($leftover -join '；')
  }
  return @{ notes = $notes; brief = $briefFinal }
}

function Convert-FlashcardCloze([string]$ansHtml) {
  if (-not $ansHtml) { return '' }
  # Convert <strong>...</strong> into {{...}} ONLY when it's a core scoring phrase,
  # NOT a structural heading like "泡利不相容原理：" or "【核心】" or too long.
  $result = [regex]::Replace($ansHtml, '<(strong|b)>([\s\S]*?)</\1>', {
    param($m)
    $tag = $m.Groups[1].Value
    $inner = $m.Groups[2].Value.Trim()
    $plain = ($inner -replace '<[^>]+>', '').Trim()
    if (-not $plain) { return $m.Value }
    # Skip headings ending with colon, starting with 【, numbering like ①②③, or very long (>28 chars)
    if ($plain -match '[：:]$') { return $m.Value }
    if ($plain -match '^[【（(①②③④⑤⑥⑦⑧⑨1-9]') { return $m.Value }
    if ($plain -match '^(?:注意|口诀|核心|结论|适用|定义|原因|物理意义|区别|条件|规律|特点|方法|措施|来源|勘误|工程)') { return $m.Value }
    if ($plain.Length -gt 28 -or $plain.Length -lt 2) { return $m.Value }
    # Skip if contains nested complex tags
    if ($inner -match '<(?:br|p|table|div|ul|ol|li)\b') { return $m.Value }
    return ('{{' + $inner + '}}')
  })
  # Safety fix: if a {{...}} is followed directly by ： or :, unwrap it back to <strong>...</strong>
  $result = [regex]::Replace($result, '\{\{([\s\S]*?)\}\}(\s*[：:])', '<strong>$1</strong>$2')
  return $result
}

Write-Host "Reading legacy HTML..."
$raw = [System.IO.File]::ReadAllText($srcHtml, $utf8NoBom)
$lines = $raw -split "`r?`n"
$examArr  = (($lines[904] -replace '^const\s+EXAM_QS\s*=\s*', '') -replace ';\s*$', '') | ConvertFrom-Json
$judgeArr = (($lines[905] -replace '^const\s+JUDGE_QS\s*=\s*', '') -replace ';\s*$', '') | ConvertFrom-Json
$bankArr  = (($lines[906] -replace '^const\s+BANK_QS\s*=\s*', '') -replace ';\s*$', '') | ConvertFrom-Json

$expPatchObj = [System.IO.File]::ReadAllText($patchPath, $utf8NoBom) | ConvertFrom-Json
$expPatch = @{}
foreach ($p in $expPatchObj.PSObject.Properties) {
  $expPatch[$p.Name] = [ordered]@{
    intuition  = [string]$p.Value.intuition
    derivation = [string]$p.Value.derivation
    pitfall    = [string]$p.Value.pitfall
  }
}

# Topic mapping for all 60 BANK_QS
$bankTopicMap = @{}
foreach ($id in @('BN-01','BN-02','BN-03','BN-04','BN-05','BN-06','BN-07','BD-1','BD-4','BD-6','BD-7','BD-8','BD-10','BD-30')) { $bankTopicMap[$id] = 'd1' }
foreach ($id in @('BN-08','BD-11','BD-12','BD-13','BD-14','BD-16','BD-17')) { $bankTopicMap[$id] = 'd2' }
foreach ($id in @('BN-09','BN-10','BN-11','BN-12','BN-13','BN-14','BN-15','BN-16','BN-17','BN-18','BN-19','BN-20','BN-21','BN-22','BD-18','BD-20','BD-21','BD-22','BD-23','BD-24','BD-25','BD-28','BD-29')) { $bankTopicMap[$id] = 'd3' }
foreach ($id in @('BS-06','BS-07','BS-08','BS-10','BS-11','BS-14')) { $bankTopicMap[$id] = 's1' }
foreach ($id in @('BS-01','BS-04','BS-05','BS-09','BS-12','BS-15','BS-16')) { $bankTopicMap[$id] = 's2' }
foreach ($id in @('BS-02','BS-03','BS-13')) { $bankTopicMap[$id] = 's3' }

$svgCaptions = @{
  'BS-01_0' = '油中气泡受电场挤占局部电离示意图'
  'BS-02_0' = '无限长直角波作用下变压器绕组电位分布图'
  'BS-03_0' = '高压电机定子线棒出槽口三级防晕带布置图'
}

$assets = [ordered]@{}
$questions = New-Object System.Collections.Generic.List[object]

$statsNoteExtracted = 0
$statsShuffleLocked = 0
$statsClozeCount = 0

# 1. EXAM_QS (115)
foreach ($q in $examArr) {
  $optKeys = @($q.opts.PSObject.Properties | ForEach-Object { [string]$_.Name } | Sort-Object)
  $parsed = Extract-OptionNotes ([string]$q.exp) $optKeys
  $optNotes = $parsed.notes
  if ($optNotes.Count -gt 0) { $statsNoteExtracted++ }

  $optsList = New-Object System.Collections.Generic.List[object]
  foreach ($k in $optKeys) {
    $noteVal = if ($optNotes.ContainsKey($k)) { [string]$optNotes[$k] } else { '' }
    $optObj = [ordered]@{
      key  = $k
      html = [string]$q.opts.$k
    }
    if ($noteVal) { $optObj['note'] = $noteVal }
    $optsList.Add($optObj)
  }

  $ansChars = ([string]$q.ans).ToUpperInvariant().ToCharArray() | ForEach-Object { [string]$_ } | Where-Object { $_ -match '^[A-H]$' }
  $ansList = New-Object System.Collections.Generic.List[string]
  foreach ($ac in $ansChars) { $ansList.Add($ac) }

  $allowShuffle = -not (Has-AmbiguousOptionLetter $parsed.brief)
  if (-not $allowShuffle) { $statsShuffleLocked++ }

  $item = [ordered]@{
    id                 = [string]$q.id
    kind               = if ($q.type -eq 'multi') { 'multi' } else { 'single' }
    groupId            = [string]$q.sourceGroup
    source             = [string]$q.paper
    num                = [string]$q.num
    topicId            = [string]$q.topic
    tags               = @(if ($q.type -eq 'multi') { '多选' } else { '单选' })
    stem               = [string]$q.stem
    allowOptionShuffle = [bool]$allowShuffle
    options            = $optsList
    answer             = $ansList
    expBrief           = [string]$parsed.brief
  }
  if ($expPatch.ContainsKey([string]$q.id)) {
    $item['expTeach'] = $expPatch[[string]$q.id]
  }
  $questions.Add($item)
}

# 2. JUDGE_QS (50)
foreach ($jq in $judgeArr) {
  $ansBool = ([string]$jq.ans) -eq '√'
  $expClean = ([string]$jq.exp) -replace '^\s*<strong>\s*【解析】\s*</strong>\s*', ''
  $item = [ordered]@{
    id       = [string]$jq.id
    kind     = 'judge'
    groupId  = [string]$jq.sourceGroup
    source   = [string]$jq.paper
    num      = [string]$jq.num
    topicId  = [string]$jq.topic
    tags     = @('判断排雷')
    stem     = [string]$jq.stem
    answer   = [bool]$ansBool
    expBrief = [string]$expClean
  }
  if ($expPatch.ContainsKey([string]$jq.id)) {
    $item['expTeach'] = $expPatch[[string]$jq.id]
  }
  $questions.Add($item)
}

# 3. BANK_QS (60)
foreach ($bq in $bankArr) {
  $bid = [string]$bq.id
  if (-not $bankTopicMap.ContainsKey($bid)) {
    throw "Missing topic mapping for BANK_QS item: $bid"
  }
  $tid = $bankTopicMap[$bid]
  $gid = if ($tid.StartsWith('d')) { 'diel' } else { 'struct' }
  $ansMedia = New-Object System.Collections.Generic.List[object]
  if ($bq.ansSvgs -and $bq.ansSvgs.Count -gt 0) {
    $si = 0
    foreach ($sv in $bq.ansSvgs) {
      $aid = "svg_${bid}_${si}"
      $m = [regex]::Match([string]$sv, 'aria-label="([^"]+)"')
      $cap = if ($svgCaptions.ContainsKey("${bid}_${si}")) {
        $svgCaptions["${bid}_${si}"]
      } elseif ($m.Success) {
        $m.Groups[1].Value
      } else {
        '矢量原理图'
      }
      $assets[$aid] = [ordered]@{
        type     = 'svg'
        data     = [string]$sv
        darkMode = 'paper'
        caption  = $cap
      }
      $ansMedia.Add([ordered]@{ assetId = $aid; caption = $cap })
      $si++
    }
  }

  $clozeAns = Convert-FlashcardCloze ([string]$bq.ans)
  $clozeHits = ([regex]::Matches($clozeAns, '\{\{[\s\S]*?\}\}')).Count
  if ($clozeHits -gt 0) { $statsClozeCount++ }

  $lvlTag = if ($bq.lvl -eq 'hot') { '高频必考' } else { '重点补漏' }
  $item = [ordered]@{
    id         = $bid
    kind       = 'flashcard'
    groupId    = $gid
    source     = [string]$bq.catLabel
    num        = [string]$bq.num
    topicId    = $tid
    tags       = @($lvlTag, [string]$bq.catLabel)
    stem       = [string]$bq.q
    answerHtml = $clozeAns
    expBrief   = ''
  }
  if ($ansMedia.Count -gt 0) {
    $item['answerMedia'] = $ansMedia
  }
  if ($expPatch.ContainsKey($bid)) {
    $item['expTeach'] = $expPatch[$bid]
  }
  $questions.Add($item)
}

$courseMeta = [ordered]@{
  courseId = 'hvi-2026'
  title    = '高电压绝缘技术'
  subtitle = '225 题 · 通用引擎样板课（选择+判断+抽背）'
  version  = '2026.12-v2'
  features = [ordered]@{
    math                      = 'html'
    allowOptionShuffleDefault = $true
  }
  groups = @(
    [ordered]@{ id = 'diel';   name = '电介质物理';   accent = 'navy' },
    [ordered]@{ id = 'struct'; name = '高压绝缘结构'; accent = 'teal' }
  )
  topics = @(
    [ordered]@{ id = 'd1'; name = '极化与能带'; shortName = '极化与能带'; groupId = 'diel' },
    [ordered]@{ id = 'd2'; name = '损耗介电谱'; shortName = '损耗介电谱'; groupId = 'diel' },
    [ordered]@{ id = 'd3'; name = '电导与击穿'; shortName = '电导与击穿'; groupId = 'diel' },
    [ordered]@{ id = 's1'; name = '电场与老化'; shortName = '电场与老化'; groupId = 'struct' },
    [ordered]@{ id = 's2'; name = '油气与沿面'; shortName = '油气与沿面'; groupId = 'struct' },
    [ordered]@{ id = 's3'; name = '变压与防晕'; shortName = '变压与防晕'; groupId = 'struct' }
  )
  mockPresets = @(
    [ordered]@{
      id = 'quick25'
      name = '25 题客观仿真'
      durationMin = 30
      poolGroupIds = @('diel', 'struct')
      rules = @(
        [ordered]@{ kind = 'single'; count = 16; score = 2 },
        [ordered]@{ kind = 'multi';  count = 4;  score = 2 },
        [ordered]@{ kind = 'judge';  count = 5;  score = 2 }
      )
    },
    [ordered]@{
      id = 'choice25'
      name = '25 题纯选择仿真'
      durationMin = 30
      poolGroupIds = @('diel', 'struct')
      rules = @(
        [ordered]@{ kind = 'single'; count = 20; score = 2 },
        [ordered]@{ kind = 'multi';  count = 5;  score = 2 }
      )
    },
    [ordered]@{
      id = 'diel20'
      name = '电介质物理专项测'
      durationMin = 25
      poolGroupIds = @('diel')
      rules = @(
        [ordered]@{ kind = 'single'; count = 12; score = 2 },
        [ordered]@{ kind = 'multi';  count = 3;  score = 2 },
        [ordered]@{ kind = 'judge';  count = 5;  score = 2 }
      )
    },
    [ordered]@{
      id = 'struct20'
      name = '高压绝缘结构专项测'
      durationMin = 25
      poolGroupIds = @('struct')
      rules = @(
        [ordered]@{ kind = 'single'; count = 12; score = 2 },
        [ordered]@{ kind = 'multi';  count = 3;  score = 2 },
        [ordered]@{ kind = 'judge';  count = 5;  score = 2 }
      )
    }
  )
}

$cheatSheets = @(
  [ordered]@{
    id = 'mnemonics'
    title = '考前 10 分钟保过口诀'
    defaultOpen = $true
    blocks = @(
      [ordered]@{
        type = 'list'
        heading = '高频客观 + 简答直击'
        items = @(
          '<strong>气体极性效应</strong>：针-板极不均匀场 <strong>正起高、正击低；负起低、负击高</strong>（U<sub>c+</sub> &gt; U<sub>c−</sub>，U<sub>b−</sub> &gt; U<sub>b+</sub>）。',
          '<strong>闪络排序与安装</strong>：<strong>U<sub>污闪</sub> &lt; U<sub>湿闪</sub> &lt; U<sub>干闪</sub></strong>；污闪在正常电压可发、不考六阶段默写；同规格绝缘子 <strong>水平湿闪 &gt; 垂直湿闪</strong>。',
          '<strong>油纸交直流倒挂</strong>：交流按 <strong>ε 反比</strong>（ε<sub>1</sub>E<sub>1</sub>=ε<sub>2</sub>E<sub>2</sub>，考油隙）；直流按 <strong>γ 反比</strong>（γ<sub>1</sub>E<sub>1</sub>=γ<sub>2</sub>E<sub>2</sub>，考纸板）。',
          '<strong>无限长直角波绕组</strong>：初始 t=0<sup>+</sup> 等效 <strong>纯电容链</strong>（α=√(C/K)，压降挤首端）；稳态 t→∞ 呈 <strong>线性分布</strong>；内部加静电环/纠结式，外部装避雷器+进线段保护。',
          '<strong>电机出槽口防晕</strong>：按 E=Jρ 槽口→外端 <strong>低阻 → 中阻 → 中高阻 → 高阻</strong>（反贴必烧蚀）；6 kV 起防晕、0.3~0.5 mm 气隙最危、含胶量 25%~35%、E<sub>max</sub>≤20 kV/cm、末端&lt;330 V、发热≤0.6 W/cm<sup>2</sup>。',
          '<strong>PPT 左上角双层串联公式</strong>：导体—绝缘—空气隙间距 d 不变，ε<sub>1</sub>E<sub>1</sub>=ε<sub>2</sub>E<sub>2</sub> ⇒ 插入高 ε 固体会挤占气隙距离，反而使气隙场强暴升率先击穿！'
        )
      }
    )
  },
  [ordered]@{
    id = 'errata'
    title = '20 页 PDF 勘误红黑榜（防背反丢分）'
    defaultOpen = $true
    blocks = @(
      [ordered]@{
        type = 'table'
        headers = @('原稿错印 / 常见误区', '正确物理表述')
        rows = @(
          @('“硝酸基效应”', '<strong>肖特基（Schottky）效应</strong>（外场降阴极逸出势垒）'),
          @('树枝化通道“微微米级”', '<strong>微米（μm）级</strong>充气树枝通道'),
          @('极性体电阻率高于非极性', '<strong>低于</strong>非极性（非极性达 10<sup>14</sup>~10<sup>16</sup> Ω·m）'),
          @('固体厚度↑ ⇒ U<sub>b</sub> 先升后降', '<strong>E<sub>b</sub> 单调下降</strong>，<strong>U<sub>b</sub> 缓慢上升趋于饱和</strong>'),
          @('电弧：电流小、压降高、低温', '<strong>电流密度极大、极间压降很低、通道极高温</strong>'),
          @('ρ<sub>s</sub> 单位 Ω·m 且为本征参量', '单位 <strong>Ω</strong>，受湿度污秽强影响，<strong>非本征参量</strong>'),
          @('铁电体高 ε 仅靠位移极化', '源于居里温度以下<strong>自发极化与电畴转向</strong>'),
          @('p–ω 曲线同 tanδ–ω 有峰', 'p–ω 呈 <strong>S 形单调上升趋饱和（无峰）</strong>'),
          @('电偶极矩 μ 方向正 → 负', '规定 <strong>负电荷 → 正电荷</strong>（与电力线相反）')
        )
      }
    )
  }
)

$pack = [ordered]@{
  schemaVersion = 1
  courseMeta    = $courseMeta
  assets        = $assets
  questions     = $questions
  cheatSheets   = $cheatSheets
}

$jsonStr = ConvertTo-StrictJson $pack
[System.IO.File]::WriteAllText($outJson, $jsonStr, $utf8NoBom)

# Verify output stats
$verifyObj = $jsonStr | ConvertFrom-Json
$teachCnt = ($verifyObj.questions | Where-Object { $_.expTeach }).Count
$noTopicCnt = ($verifyObj.questions | Where-Object { -not $_.topicId }).Count
Write-Host ("DONE! Output: {0} ({1:N0} bytes)" -f $outJson, $utf8NoBom.GetByteCount($jsonStr))
Write-Host ("Total questions: {0} (assets: {1}, expTeach: {2}, missing topicId: {3})" -f $verifyObj.questions.Count, $assets.Count, $teachCnt, $noTopicCnt)
Write-Host ("Option notes extracted: {0}/115 | Shuffle locked for ambiguity: {1}/115 | Flashcards with cloze: {2}/60" -f $statsNoteExtracted, $statsShuffleLocked, $statsClozeCount)
