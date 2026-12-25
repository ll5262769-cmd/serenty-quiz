$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$projRoot = 'C:\Users\LI\.gemini\antigravity\scratch\universal-quiz'

# ===== Strict JSON Serializer (protects single-element arrays, booleans, numbers) =====
function Escape-JsonStr([string]$s) {
  if ($null -eq $s) { return 'null' }
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  for ($i = 0; $i -lt $s.Length; $i++) {
    $code = [int][char]$s[$i]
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
        else { [void]$sb.Append($s[$i]) }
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
  $tokens = [regex]::Split($html, '(<[^>]+>)')
  for ($i = 0; $i -lt $tokens.Length; $i++) {
    $t = $tokens[$i]
    if ($t.StartsWith('<')) { continue }
    $t = [regex]::Replace($t, '(?<![A-Za-z0-9_])([A-D])(?:\s*([、，,/与和及])\s*([A-D]))(?:\s*([、，,/与和及])\s*([A-D]))?(?=\s*(?:三?两?个?项|选项|均|都|错|对|为|输电|变电|发电|用电))', {
      param($m)
      $res = '{{opt:' + $m.Groups[1].Value + '}}'
      if ($m.Groups[2].Success) { $res += $m.Groups[2].Value + '{{opt:' + $m.Groups[3].Value + '}}' }
      if ($m.Groups[4].Success) { $res += $m.Groups[4].Value + '{{opt:' + $m.Groups[5].Value + '}}' }
      return $res
    })
    $t = [regex]::Replace($t, '(?<![A-Za-z0-9_])([A-D])(?=\s*(?:项|选项|说法|表述|描述|正确|错误|错|对|漏掉|漏了|混淆|混了|说反|写反|颠倒|单位错|是经典|中|为|输电|变电|发电|用电))', '{{opt:$1}}')
    $t = [regex]::Replace($t, '(?<=(?:故选|应选|正确答案为|答案为|选|排除|给)\s*)([A-D])(?![A-Za-z0-9_])', '{{opt:$1}}')
    $t = [regex]::Replace($t, '(?<=正确的?是?\s*)([A-D])(?![A-Za-z0-9_])', '{{opt:$1}}')
    $tokens[$i] = $t
  }
  return ($tokens -join '')
}

function Has-AmbiguousOptionLetter([string]$html) {
  if (-not $html) { return $false }
  $clean = $html -replace '\{\{opt:[A-H]\}\}', ''
  $clean = $clean -replace '<[^>]+>', ' '
  $clean = $clean -replace '&[a-zA-Z0-9#]+;', ' '
  if ($clean -match '(?<![A-Za-z0-9_])([A-D])\s*(?:项|选项|错|对|正确|错误)') { return $true }
  if ($clean -match '(?:故选|应选|选|排除)\s*([A-D])(?![A-Za-z0-9_])') { return $true }
  return $false
}

function Extract-JsonViaChrome([string]$htmlPath, [string]$jsExpr) {
  $chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  $port = 9241
  $userData = Join-Path $env:TEMP ("uq_ext_" + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force $userData | Out-Null
  $url = 'file:///' + ($htmlPath -replace '\\', '/')
  $proc = Start-Process -FilePath $chrome -ArgumentList @(
    '--headless=new', '--disable-gpu', "--remote-debugging-port=$port",
    "--user-data-dir=$userData", '--no-first-run', '--no-default-browser-check', $url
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
    throw "Failed to connect Chrome CDP for $htmlPath"
  }
  $ws = New-Object System.Net.WebSockets.ClientWebSocket
  $ct = [System.Threading.CancellationToken]::None
  $null = $ws.ConnectAsync([Uri]$wsUrl, $ct).GetAwaiter().GetResult()
  try {
    $payload = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $jsExpr; returnByValue = $true } } | ConvertTo-Json -Depth 6 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
    $null = $ws.SendAsync((New-Object System.ArraySegment[byte]($bytes, 0, $bytes.Length)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).GetAwaiter().GetResult()
    $buf = New-Object byte[] 65536
    $ms = New-Object System.IO.MemoryStream
    while ($true) {
      $res = $ws.ReceiveAsync((New-Object System.ArraySegment[byte]($buf, 0, $buf.Length)), $ct).GetAwaiter().GetResult()
      $ms.Write($buf, 0, $res.Count)
      if ($res.EndOfMessage) { break }
    }
    $resp = [System.Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
    if ($resp.result.exceptionDetails) {
      throw "JS eval error: $($resp.result.exceptionDetails.text)"
    }
    return [string]$resp.result.result.value
  } finally {
    try { $ws.Dispose() } catch {}
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 250
    Remove-Item -Recurse -Force $userData -ErrorAction SilentlyContinue
  }
}

function Load-ExpPatch([string]$path) {
  $obj = [System.IO.File]::ReadAllText($path, $utf8NoBom) | ConvertFrom-Json
  $ht = @{}
  foreach ($p in $obj.PSObject.Properties) {
    $ht[$p.Name] = [ordered]@{
      intuition  = [string]$p.Value.intuition
      derivation = [string]$p.Value.derivation
      pitfall    = [string]$p.Value.pitfall
    }
  }
  return $ht
}

function Convert-ClozeFromTags([string]$ansHtml, [string]$btype) {
  if (-not $ansHtml) { return '' }
  if ($btype -eq 'fill') {
    $res = [regex]::Replace($ansHtml, '<code>([\s\S]*?)</code>', '{{$1}}')
    if ($res -notmatch '\{\{') {
      $res = [regex]::Replace($res, '<(strong|b)>([\s\S]*?)</\1>', {
        param($m)
        $inner = $m.Groups[2].Value.Trim()
        $plain = ($inner -replace '<[^>]+>', '').Trim()
        if ($plain -match '[：:]$' -or $plain -match '^(?:答案|解析|注|说明)' -or $plain.Length -gt 28 -or $plain.Length -lt 2) { return $m.Value }
        return ('{{' + $inner + '}}')
      })
    }
    return $res
  }
  # Term definitions: convert non-heading <b>/<strong>
  $res = [regex]::Replace($ansHtml, '<(strong|b)>([\s\S]*?)</\1>', {
    param($m)
    $inner = $m.Groups[2].Value.Trim()
    $plain = ($inner -replace '<[^>]+>', '').Trim()
    if (-not $plain -or $plain -match '[：:]$' -or $plain -match '^[【（(①②③④⑤1-9]') { return $m.Value }
    if ($plain -match '^(?:定义|作用|特征|条件|应用|区别|注意|原理|分类|公式|例子|注|说明|核心)') { return $m.Value }
    if ($plain.Length -gt 28 -or $plain.Length -lt 2 -or $inner -match '<(?:br|p|div|table|ul|ol|li)\b') { return $m.Value }
    return ('{{' + $inner + '}}')
  })
  $res = [regex]::Replace($res, '\{\{([\s\S]*?)\}\}(\s*[：:])', '<strong>$1</strong>$2')
  return $res
}

function Guess-EmTopic([string]$text) {
  $t = ($text -replace '<[^>]+>', ' ')
  if ($t -match '锂|储能|电容|超级电容|燃料电池|燃电|SOFC|PEMFC|PAFC|MCFC|AFC|磷酸铁锂|钴酸锂|石墨负极|BOPP|电解液|正极|负极|电池|光伏') { return 'm6' }
  if ($t -match '磁|铁磁|亚铁磁|反铁磁|顺磁|抗磁|居里|奈耳|硅钢|永磁|软磁|硬磁|矫顽力|磁畴|磁矩|磁偶极|磁导率|磁滞|剩磁|铁氧体|钕铁硼|钐钴') { return 'm5' }
  if ($t -match '超导|BCS|库珀|迈斯纳|触头|电导率|IACS|镉铜|铜|铝导线|电阻合金|载流子迁移|热电|良导体|不良导体|截流|熔焊|电刷|导电') { return 'm4' }
  if ($t -match '半导体|禁带|价带|导带|pn\s*结|PN\s*结|霍尔|施主|受主|p\s*型|n\s*型|热敏|压敏|PTC|NTC|CTR|ZnO|SiC|GaAs|Ge|硅|掺杂|肖特基|本征激发|空穴|光电导|传感器') { return 'm3' }
  if ($t -match '电介质|绝缘|极化|击穿|巴申|SF6|SF₆|损耗|tan|耐热|热固|热塑|老化|油纸|电缆|聚乙烯|聚氯乙烯|环氧|氟塑料|橡胶|硅橡胶|绝缘子|沿面|树枝|电负性|介电|套管|纳米|变压器油|气体放电|沸石|瓷') { return 'm2' }
  return 'm1'
}

function Split-MajorSteps([string]$ansHtml) {
  $steps = New-Object System.Collections.Generic.List[object]
  if (-not $ansHtml) { return $steps }
  $parts = [regex]::Split($ansHtml, '<div class="ans-sec-title">([\s\S]*?)</div>')
  if ($parts.Count -ge 3) {
    $lead = $parts[0].Trim()
    if ($lead) {
      $steps.Add([ordered]@{ title = '要点总览'; content = $lead })
    }
    for ($i = 1; $i -lt $parts.Count; $i += 2) {
      $title = ($parts[$i] -replace '<[^>]+>', '').Trim()
      $body = if ($i + 1 -lt $parts.Count) { $parts[$i + 1].Trim() } else { '' }
      if (-not $title) { $title = "步骤 $([math]::Ceiling($i / 2))" }
      $steps.Add([ordered]@{ title = $title; content = $body })
    }
    return $steps
  }
  # Fallback split by <br> or <b>①
  $brParts = [regex]::Split($ansHtml, '(?=<(?:b|strong)>\s*[①②③④⑤⑥1-9][\.\、）)])')
  if ($brParts.Count -ge 2) {
    $idx = 1
    foreach ($bp in $brParts) {
      $bt = $bp.Trim()
      if (-not $bt) { continue }
      $steps.Add([ordered]@{ title = "要点 $idx"; content = $bt })
      $idx++
    }
    return $steps
  }
  $steps.Add([ordered]@{ title = '完整解答'; content = $ansHtml.Trim() })
  return $steps
}

# =====================================================================
# 1. Update HVI-2026 course.json with accent + tabs (keep all 225 questions intact)
# =====================================================================
Write-Host "1) Updating courses/hvi-2026/course.json metadata (accent + tabs)..."
$hviPath = Join-Path $projRoot 'courses\hvi-2026\course.json'
$hviObj = [System.IO.File]::ReadAllText($hviPath, $utf8NoBom) | ConvertFrom-Json
# Re-run strict patch via simple string replacement? Better construct ordered hashtable carefully.
$hviText = [System.IO.File]::ReadAllText($hviPath, $utf8NoBom)
$metaInject = '"accent":"navy","tabs":[{"id":"exam","label":"选择题","kinds":["single","multi"]},{"id":"judge","label":"判断题","kinds":["judge"]},{"id":"bank","label":"抽背库","kinds":["flashcard"]}],'
if ($hviText -notmatch '"tabs":') {
  $hviText = [regex]::Replace($hviText, '"courseId":"hvi-2026",', '"courseId":"hvi-2026",' + $metaInject, 1)
  [System.IO.File]::WriteAllText($hviPath, $hviText, $utf8NoBom)
}
Write-Host "   HVI-2026 updated."

# =====================================================================
# 2. Extract & migrate 电力工程 (ps-2026) via Chrome Headless CDP
# =====================================================================
Write-Host "2) Extracting 电力工程 (ps-2026) via Chrome CDP..."
$psSrc = 'G:\我的云端硬盘\电力系统\电力工程_考前手机交互刷题版.html'
$psRawJson = Extract-JsonViaChrome $psSrc 'JSON.stringify({choice:CHOICE_QS,judge:JUDGE_QS,fill:FILL_QS})'
$psData = $psRawJson | ConvertFrom-Json
$psPatch = Load-ExpPatch (Join-Path $projRoot 'courses\ps-2026\exp_teach_patch.json')

$psQuestions = New-Object System.Collections.Generic.List[object]
foreach ($q in $psData.choice) {
  $optsList = New-Object System.Collections.Generic.List[object]
  foreach ($k in (@($q.opts.PSObject.Properties | ForEach-Object { [string]$_.Name } | Sort-Object))) {
    $optsList.Add([ordered]@{ key = $k; html = [string]$q.opts.$k })
  }
  $expFixed = Replace-OptionLetters ([string]$q.exp)
  if ($q.src) { $expFixed += '<br/><small style="color:#64748B;">出处：' + [string]$q.src + '</small>' }
  $ansList = New-Object System.Collections.Generic.List[string]
  $ansList.Add(([string]$q.ans).ToUpperInvariant())
  $item = [ordered]@{
    id                 = [string]$q.id
    kind               = 'single'
    groupId            = [string]$q.sourceGroup
    source             = [string]$q.paper
    num                = [string]$q.num
    topicId            = [string]$q.topic
    tags               = @('单选')
    stem               = [string]$q.stem
    allowOptionShuffle = (-not (Has-AmbiguousOptionLetter $expFixed))
    options            = $optsList
    answer             = $ansList
    expBrief           = $expFixed
  }
  if ($psPatch.ContainsKey([string]$q.id)) { $item['expTeach'] = $psPatch[[string]$q.id] }
  $psQuestions.Add($item)
}

foreach ($jq in $psData.judge) {
  $expFixed = [string]$jq.exp
  if ($jq.src) { $expFixed += '<br/><small style="color:#64748B;">出处：' + [string]$jq.src + '</small>' }
  $item = [ordered]@{
    id       = [string]$jq.id
    kind     = 'judge'
    groupId  = [string]$jq.sourceGroup
    source   = [string]$jq.paper
    num      = [string]$jq.num
    topicId  = [string]$jq.topic
    tags     = @('判断')
    stem     = [string]$jq.stem
    answer   = ([string]$jq.ans -eq 'T')
    expBrief = $expFixed
  }
  if ($psPatch.ContainsKey([string]$jq.id)) { $item['expTeach'] = $psPatch[[string]$jq.id] }
  $psQuestions.Add($item)
}

foreach ($fq in $psData.fill) {
  $blanksList = New-Object System.Collections.Generic.List[object]
  $bi = 0
  foreach ($bv in $fq.blanks) {
    $acc = New-Object System.Collections.Generic.List[string]
    $acc.Add([string]$bv)
    $blanksList.Add([ordered]@{ index = $bi; accept = $acc })
    $bi++
  }
  $expFixed = [string]$fq.exp
  if ($fq.src) { $expFixed += '<br/><small style="color:#64748B;">出处：' + [string]$fq.src + '</small>' }
  $item = [ordered]@{
    id       = [string]$fq.id
    kind     = 'cloze'
    groupId  = [string]$fq.sourceGroup
    source   = [string]$fq.paper
    num      = [string]$fq.num
    topicId  = [string]$fq.topic
    tags     = @('填空', "$bi 空")
    stem     = [string]$fq.stem
    blanks   = $blanksList
    expBrief = $expFixed
  }
  if ($psPatch.ContainsKey([string]$fq.id)) { $item['expTeach'] = $psPatch[[string]$fq.id] }
  $psQuestions.Add($item)
}

$psPack = [ordered]@{
  schemaVersion = 1
  courseMeta = [ordered]@{
    courseId = 'ps-2026'
    title    = '电力工程'
    subtitle = '125 题 · 真题 + 模拟 A~D 客观题全集'
    version  = '2026.12-v1'
    accent   = 'teal'
    features = [ordered]@{ math = 'html'; allowOptionShuffleDefault = $true }
    tabs     = @(
      [ordered]@{ id = 'exam';  label = '选择题'; kinds = @('single', 'multi') },
      [ordered]@{ id = 'judge'; label = '判断题'; kinds = @('judge') },
      [ordered]@{ id = 'cloze'; label = '填空题'; kinds = @('cloze') }
    )
    groups = @(
      [ordered]@{ id = 'real'; name = '真题精选'; accent = 'navy' },
      [ordered]@{ id = 'mock'; name = '模拟A~D卷'; accent = 'teal' }
    )
    topics = @(
      [ordered]@{ id = 'm1'; name = '基本概念与一次系统(1–2章)'; shortName = '基础与接线'; groupId = 'real' },
      [ordered]@{ id = 'm2'; name = '元件参数与稳态潮流(3–4章)'; shortName = '参数与潮流'; groupId = 'real' },
      [ordered]@{ id = 'm3'; name = '无功平衡与电压调整(5章)';   shortName = '无功与调压'; groupId = 'real' },
      [ordered]@{ id = 'm4'; name = '有功调频与运行经济(6–7章)'; shortName = '调频与经济'; groupId = 'real' }
    )
    mockPresets = @(
      [ordered]@{
        id = 'ps15'; name = '15 题综合小测'; durationMin = 20; poolGroupIds = @('real','mock')
        rules = @(
          [ordered]@{ kind = 'single'; count = 10; score = 2 },
          [ordered]@{ kind = 'judge';  count = 5;  score = 2 }
        )
      },
      [ordered]@{
        id = 'ps25'; name = '25 题客观模考'; durationMin = 30; poolGroupIds = @('real','mock')
        rules = @(
          [ordered]@{ kind = 'single'; count = 15; score = 2 },
          [ordered]@{ kind = 'judge';  count = 10; score = 2 }
        )
      }
    )
  }
  assets = [ordered]@{}
  questions = $psQuestions
  cheatSheets = @(
    [ordered]@{
      id = 'ps_voltage'; title = '① 电压等级与变比铁律（年年必考）'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '电能质量三要素：<strong>电压、频率、波形</strong>（不含功率因数）。',
        '发电机 = <strong>1.05 U<sub>N</sub></strong>（6.3 / 10.5 kV）；平均额定电压：<strong>115 / 37 / 10.5 / 6.3 / 230 kV</strong>。',
        '升压变：<strong>10.5 / 242 kV</strong>（1.05→1.1）；降压变：<strong>110 / 11 kV</strong>、<strong>110 / 38.5 kV</strong>、<strong>220 / 121 kV</strong>（受电取 1.0，送电取 1.1）。',
        '三绕组升压变外→内：<strong>高—低—中</strong>；分接头总设在<strong>高压侧</strong>；调大高压抽头 U<sub>1t</sub> ⇒ 低压输出 U<sub>2</sub> <strong>变低</strong>！'
      )})
    },
    [ordered]@{
      id = 'ps_ground'; title = '② 接地、互感器与倒闸操作'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '消弧线圈普遍用<strong>过补偿</strong>（防切除线路误入谐振区）；<strong>不能</strong>防止非故障相工频过电压（仍升至 √3 倍相电压）。',
        '<strong>TV 禁短路，TA 禁开路</strong>，二次侧均须可靠一点接地。',
        '停电：<strong>断断路器 → 拉线路隔离开关 → 拉母线隔离开关</strong>；送电完全反向。',
        '外桥（线短变常切、穿越功率大）vs 内桥（线长变稳）；3/2 接线双母同时故障不停电。'
      )})
    },
    [ordered]@{
      id = 'ps_flow'; title = '③ 线路参数、潮流与雅可比矩阵'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '分裂导线：等值半径增大 ⇒ <strong>电抗 x 减小、对地电纳 b 增大、抑制电晕</strong>。',
        '变压器试验：<strong>短路求阻抗</strong>（ΔP<sub>k</sub>→R<sub>T</sub>, U<sub>k</sub>%→X<sub>T</sub>）；<strong>空载求导纳</strong>（ΔP<sub>0</sub>→G<sub>T</sub>, I<sub>0</sub>%→B<sub>T</sub>）。',
        '高压网 X ≫ R：<strong>无功管电压幅值</strong>（ΔU≈QX/U），<strong>有功管相角差</strong>（δU≈PX/U）；空载长线末端电压高于首端。',
        '导纳阵：<strong>稀疏对称</strong>；N-R 雅可比阵：<strong>稀疏不对称、每轮重算</strong>；PQ 分解 B′/B″：<strong>常数对称、只分解一次</strong>（高 r/x 配网不适用）。',
        '节点方程阶数（1 平衡 + m 个 PV）：极坐标 <strong>2(n−1)−m</strong> 阶；直角坐标 <strong>2(n−1)</strong> 阶（极坐标少 m 个）。'
      )})
    },
    [ordered]@{
      id = 'ps_ctrl'; title = '④ 调压、调频与经济运行'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '闭式单电源环网：先在<strong>电源点</strong>拆成双端网，再在<strong>功率分点</strong>（▼≠▽ 时取<strong>无功分点</strong>）解列。',
        '逆调压 <strong>105%/100%</strong>（0～+5%）；顺调压 <strong>≥102.5%/≤107.5%</strong>；常调压 <strong>102%～105%</strong>。',
        '一次调频（调速器）<strong>有差</strong>；二次调频（调频器）<strong>无差</strong>；三次调频 = <strong>经济调度</strong>。',
        'K<sub>G</sub> = P<sub>GN</sub> / (δ · f<sub>N</sub>)，δ 越小 K<sub>G</sub> 越大；多火电厂最优准则：<strong>等耗量微增率 λ = dF/dP</strong>（非比耗量！计网损为 λ<sub>i</sub>/(1−σ<sub>i</sub>) = const）。',
        '双变并联 vs 单变：总空载损耗<strong>变大</strong>，总负载损耗<strong>变小</strong>。'
      )})
    }
  )
}
$psOut = Join-Path $projRoot 'courses\ps-2026\course.json'
$psJsonStr = ConvertTo-StrictJson $psPack
[System.IO.File]::WriteAllText($psOut, $psJsonStr, $utf8NoBom)
Write-Host ("   PS-2026 DONE: {0} questions ({1:N0} bytes)" -f $psQuestions.Count, $utf8NoBom.GetByteCount($psJsonStr))

# =====================================================================
# 3. Extract & migrate 电工材料基础 (em-2026) via Chrome Headless CDP
# =====================================================================
Write-Host "3) Extracting 电工材料基础 (em-2026) via Chrome CDP..."
$emSrc = 'G:\我的云端硬盘\电工材料\电工材料基础_考前手机交互刷题版.html'
$emJs = @'
(function(){
  const rev = {};
  Object.keys(IMGS).forEach(k => { rev[IMGS[k]] = k; });
  function mapImgs(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(im => ({ key: rev[im.src] || '', cap: im.cap || '' })).filter(x => x.key);
  }
  return JSON.stringify({
    imgs: IMGS,
    exam: EXAM_QS,
    bank: BANK_QS.map(b => Object.assign({}, b, { qImgs: mapImgs(b.qImgs), ansImgs: mapImgs(b.ansImgs) })),
    major: MAJOR_QS.map(m => Object.assign({}, m, { qImgs: mapImgs(m.qImgs), ansImgs: mapImgs(m.ansImgs) }))
  });
})()
'@
$emRawJson = Extract-JsonViaChrome $emSrc $emJs
$emData = $emRawJson | ConvertFrom-Json
$emPatch = Load-ExpPatch (Join-Path $projRoot 'courses\em-2026\exp_teach_patch.json')

$emImgCaps = @{
  'cable66'       = '66 kV 电力电缆绝缘结构示意图'
  'energy_area'   = '电容器储能面积与电滞损耗原图'
  'stress_strain' = '低碳钢拉伸应力-应变曲线'
  'polymer_temp'  = '非晶态线型高聚物温度形变曲线'
  'paschen'       = '气体电介质巴申定律 U 形曲线'
}
$emAssets = [ordered]@{}
foreach ($p in $emData.imgs.PSObject.Properties) {
  $emAssets[$p.Name] = [ordered]@{
    type     = 'image/jpeg'
    data     = [string]$p.Value
    darkMode = 'paper'
    caption  = if ($emImgCaps.ContainsKey($p.Name)) { $emImgCaps[$p.Name] } else { $p.Name }
  }
}

$emQuestions = New-Object System.Collections.Generic.List[object]

foreach ($q in $emData.exam) {
  $optsList = New-Object System.Collections.Generic.List[object]
  foreach ($k in (@($q.opts.PSObject.Properties | ForEach-Object { [string]$_.Name } | Sort-Object))) {
    $optsList.Add([ordered]@{ key = $k; html = [string]$q.opts.$k })
  }
  $expFixed = Replace-OptionLetters ([string]$q.exp)
  $tags = New-Object System.Collections.Generic.List[string]
  $tags.Add('单选')
  if ($q.err) { $tags.Add([string]$q.err) }
  if ($q.blur) { $tags.Add([string]$q.blur) }
  $ansList = New-Object System.Collections.Generic.List[string]
  $ansList.Add(([string]$q.ans).ToUpperInvariant())
  $item = [ordered]@{
    id                 = [string]$q.id
    kind               = 'single'
    groupId            = [string]$q.sourceGroup
    source             = [string]$q.paper
    num                = [string]$q.num
    topicId            = [string]$q.topic
    tags               = $tags
    stem               = [string]$q.stem
    allowOptionShuffle = (-not (Has-AmbiguousOptionLetter $expFixed))
    options            = $optsList
    answer             = $ansList
    expBrief           = $expFixed
  }
  if ($emPatch.ContainsKey([string]$q.id)) { $item['expTeach'] = $emPatch[[string]$q.id] }
  $emQuestions.Add($item)
}

foreach ($b in $emData.bank) {
  $tid = Guess-EmTopic ([string]$b.q + ' ' + [string]$b.a)
  $tags = New-Object System.Collections.Generic.List[string]
  $tags.Add($(if ($b.btype -eq 'term') { '名词解释' } else { '填空' }))
  $stemMedia = New-Object System.Collections.Generic.List[object]
  foreach ($im in $b.qImgs) { $stemMedia.Add([ordered]@{ assetId = [string]$im.key; caption = [string]$im.cap }) }
  $ansMedia = New-Object System.Collections.Generic.List[object]
  foreach ($im in $b.ansImgs) { $ansMedia.Add([ordered]@{ assetId = [string]$im.key; caption = [string]$im.cap }) }

  $item = [ordered]@{
    id         = [string]$b.id
    kind       = 'flashcard'
    groupId    = [string]$b.sourceGroup
    source     = [string]$b.paper
    num        = [string]$b.num
    topicId    = $tid
    tags       = $tags
    stem       = [string]$b.q
    answerHtml = (Convert-ClozeFromTags ([string]$b.a) ([string]$b.btype))
    expBrief   = ''
  }
  if ($stemMedia.Count -gt 0) { $item['stemMedia'] = $stemMedia }
  if ($ansMedia.Count -gt 0) { $item['answerMedia'] = $ansMedia }
  if ($emPatch.ContainsKey([string]$b.id)) { $item['expTeach'] = $emPatch[[string]$b.id] }
  $emQuestions.Add($item)
}

foreach ($m in $emData.major) {
  $tid = Guess-EmTopic ([string]$m.q + ' ' + [string]$m.ans)
  $tags = New-Object System.Collections.Generic.List[string]
  $tags.Add($(if ($m.kind -eq 'calc') { '计算大题' } else { '简答题' }))
  if ($m.tag) { $tags.Add([string]$m.tag) }
  $stemMedia = New-Object System.Collections.Generic.List[object]
  foreach ($im in $m.qImgs) { $stemMedia.Add([ordered]@{ assetId = [string]$im.key; caption = [string]$im.cap }) }
  $ansMedia = New-Object System.Collections.Generic.List[object]
  foreach ($im in $m.ansImgs) { $ansMedia.Add([ordered]@{ assetId = [string]$im.key; caption = [string]$im.cap }) }
  $steps = @(Split-MajorSteps ([string]$m.ans))

  $item = [ordered]@{
    id      = [string]$m.id
    kind    = 'calc'
    groupId = [string]$m.sourceGroup
    source  = [string]$m.paper
    num     = if ($m.tag) { ([string]$m.tag -split '·')[1].Trim() } else { [string]$m.id }
    topicId = $tid
    tags    = $tags
    stem    = [string]$m.q
    steps   = $steps
  }
  if ($stemMedia.Count -gt 0) { $item['stemMedia'] = $stemMedia }
  if ($ansMedia.Count -gt 0) { $item['answerMedia'] = $ansMedia }
  if ($emPatch.ContainsKey([string]$m.id)) { $item['expTeach'] = $emPatch[[string]$m.id] }
  $emQuestions.Add($item)
}

$emPack = [ordered]@{
  schemaVersion = 1
  courseMeta = [ordered]@{
    courseId = 'em-2026'
    title    = '电工材料基础'
    subtitle = '272 题 · 真题 + 模拟全题型（含计算大题与原图）'
    version  = '2026.12-v1'
    accent   = 'amber'
    features = [ordered]@{ math = 'html'; allowOptionShuffleDefault = $true }
    tabs     = @(
      [ordered]@{ id = 'exam';  label = '选择题';   kinds = @('single', 'multi') },
      [ordered]@{ id = 'bank';  label = '名解·填空'; kinds = @('flashcard') },
      [ordered]@{ id = 'major'; label = '简答计算'; kinds = @('calc') }
    )
    groups = @(
      [ordered]@{ id = 'real'; name = '历年真题'; accent = 'navy' },
      [ordered]@{ id = 'mock'; name = '模拟A~D卷'; accent = 'teal' }
    )
    topics = @(
      [ordered]@{ id = 'm1'; name = '绪论·结构·导热·力学 (1-2章)'; shortName = '结构力学';   groupId = 'real' },
      [ordered]@{ id = 'm2'; name = '电介质·气液固纳米绝缘 (3章)'; shortName = '电介质绝缘'; groupId = 'real' },
      [ordered]@{ id = 'm3'; name = '半导体与功能器件 (4章)';      shortName = '半导体';     groupId = 'real' },
      [ordered]@{ id = 'm4'; name = '导电·触头·超导 (5章)';        shortName = '导电超导';   groupId = 'real' },
      [ordered]@{ id = 'm5'; name = '磁性与磁性材料 (6章)';        shortName = '磁性材料';   groupId = 'real' },
      [ordered]@{ id = 'm6'; name = '电容·锂电·超容·燃电 (7章)';   shortName = '电能存储';   groupId = 'real' }
    )
    mockPresets = @(
      [ordered]@{
        id = 'em20'; name = '20 题真题仿真'; durationMin = 25; poolGroupIds = @('real')
        rules = @([ordered]@{ kind = 'single'; count = 20; score = 2 })
      },
      [ordered]@{
        id = 'em25'; name = '25 题强化模考'; durationMin = 30; poolGroupIds = @('real','mock')
        rules = @([ordered]@{ kind = 'single'; count = 25; score = 2 })
      }
    )
  }
  assets = $emAssets
  questions = $emQuestions
  cheatSheets = @(
    [ordered]@{
      id = 'em_errata'; title = '① 2024–2025 民间流出答案 5 处致命错题（已排雷）'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '选 9（气体优于固液）：民间 A → 正确 <strong>B（损耗角正切）</strong>',
        '选 17（磁化率排序）：民间 A → 正确 <strong>B（亚铁磁 &gt; 反铁磁 &gt; 顺磁）</strong>',
        '选 18（磁矩单位）：民间 B → 正确 <strong>C（A·m<sup>2</sup>）</strong>（Wb·m 是磁偶极矩）',
        '填 8（半导体电阻率）：民间 10<sup>−5</sup>～10<sup>−7</sup> → 正确 <strong>10<sup>−6</sup>～10<sup>8</sup> Ω·m</strong>',
        '填 12（氢原子磁矩）：民间“原子核” → 精准填 <strong>质子自旋</strong>（电子自旋、电子轨道、质子自旋）'
      )})
    },
    [ordered]@{
      id = 'em_heat'; title = '② 耐热等级口诀（Y-A-E-B-F-H-C，“鸭鹅不肥坏肠胃”）'; defaultOpen = $true
      blocks = @([ordered]@{
        type = 'table'
        headers = @('Y','A','E','B','F','H','C')
        rows = @(@('<strong>90℃</strong>','<strong>105℃</strong>','<strong>120℃</strong>','<strong>130℃</strong>','<strong>155℃</strong>','<strong>180℃</strong>','<strong>≥200℃</strong>'))
      })
    },
    [ordered]@{
      id = 'em_mag'; title = '③ 磁学 5 物理量易混单位避坑表'; defaultOpen = $true
      blocks = @([ordered]@{
        type = 'table'
        headers = @('物理量','定义式','单位','速记')
        rows = @(
          @('磁矩 μ<sub>m</sub>','iA','<strong>A·m<sup>2</sup></strong>','电流×面积'),
          @('磁偶极矩 j<sub>m</sub>','pl = μ<sub>0</sub>μ<sub>m</sub>','<strong>Wb·m</strong>','带“偶”多 μ<sub>0</sub>'),
          @('磁化强度 M','∑μ<sub>m</sub>/V','<strong>A/m</strong>','同 H'),
          @('磁极化强度 J','μ<sub>0</sub>M','<strong>Wb/m<sup>2</sup> (T)</strong>','同 B'),
          @('磁导率 μ / μ<sub>r</sub>','B/H；1+χ','<strong>H/m</strong> / 无量纲','相对无单位')
        )
      })
    },
    [ordered]@{
      id = 'em_nums'; title = '④ 三类固体电阻率与必背硬数字'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '<strong>导体</strong> 10<sup>−8</sup>～10<sup>−6</sup> Ω·m（正温度系数，升温 ρ↑）｜<strong>半导体</strong> 10<sup>−6</sup>～10<sup>8</sup> Ω·m（负，升温 ρ↓）｜<strong>绝缘体</strong> 10<sup>8</sup>～10<sup>20</sup> Ω·m（负，升温 ρ↓；纠偏第1章P28误写）',
        '<strong>禁带宽度 E<sub>g</sub>：</strong>Ge <strong>0.67</strong> ＜ Si <strong>1.14</strong>（真题口径）＜ GaAs 1.52 ＜ SiC 2.8 ＜ ZnO <strong>3.37 eV</strong>（真题口径）',
        '<strong>IACS 标准（1913）：</strong>20℃ 下 ρ = 0.017241 Ω·mm<sup>2</sup>/m、<strong>σ = 58.0 MS/m = 100% IACS</strong>；纯铝 61% IACS',
        '<strong>SF<sub>6</sub> 硬数字：</strong>均匀场击穿空气 <strong>2.5～3 倍</strong>；灭弧能力空气 <strong>100 倍</strong>；温室效应 CO<sub>2</sub> 23900 倍；大气寿命 3200 年',
        '<strong>燃电工作温度：</strong>PEMFC 60～80℃ ＜ AFC 50～200℃ ＜ PAFC 150～220℃ ＜ MCFC ~650℃ ＜ SOFC 900～1050℃'
      )})
    },
    [ordered]@{
      id = 'em_formula'; title = '⑤ 必会计算公式速算'; defaultOpen = $true
      blocks = @([ordered]@{ type = 'list'; items = @(
        '<strong>维德曼-弗朗茨定律：</strong>κ = L<sub>0</sub> σ T（<strong>L<sub>0</sub> = 2.44×10<sup>−8</sup> W·Ω/K<sup>2</sup></strong>）；热阻 <strong>θ = L/(κA)</strong>；温降 <strong>ΔT = Q′·θ</strong>',
        '<strong>多孔材料有效热导率：</strong>线性折减 κ = κ<sub>0</sub>(1−P)；Maxwell 球孔 <strong>κ = κ<sub>0</sub>(1−P)/(1+0.5P)</strong>',
        '<strong>霍尔效应判型与计算：</strong>V<sub>H</sub> &gt; 0 → <strong>p 型</strong>，V<sub>H</sub> &lt; 0 → <strong>n 型</strong>；<strong>n = I<sub>x</sub>B<sub>z</sub> / (q d |V<sub>H</sub>|)</strong>，<strong>μ = σ / (n q)</strong>',
        '<strong>电容器储能密度：</strong>线性 <strong>W = (1/2)ε<sub>0</sub>ε<sub>r</sub>E<sup>2</sup></strong>；非线性 ∫<sub>Pr</sub><sup>Pm</sup> E dP；效率 <strong>η = W<sub>rev</sub> / W<sub>charge</sub></strong>'
      )})
    }
  )
}
$emOut = Join-Path $projRoot 'courses\em-2026\course.json'
$emJsonStr = ConvertTo-StrictJson $emPack
[System.IO.File]::WriteAllText($emOut, $emJsonStr, $utf8NoBom)
Write-Host ("   EM-2026 DONE: {0} questions, {1} JPEG assets ({2:N0} bytes)" -f $emQuestions.Count, $emAssets.Count, $utf8NoBom.GetByteCount($emJsonStr))
