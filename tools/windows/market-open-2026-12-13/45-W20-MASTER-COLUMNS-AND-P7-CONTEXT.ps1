<#
.SYNOPSIS
  W20 / STEP 5 — read the master's HEADER, the two full rows, and what P7 qualification recorded.
  READS FILES ONLY. NOTHING IS SPENT. NO NETWORK.

.DESCRIPTION
    powershell -ExecutionPolicy Bypass -File .\45-W20-MASTER-COLUMNS-AND-P7-CONTEXT.ps1 `
      -SearchRoot "H:\IIPS\iips-production-market-data"

  WHY THIS EXISTS
    Script 44 proved both ISINs are in the official Dhan master on NSE series EQ, with numeric
    security ids 14667 and 21362. That overturned three conclusions. Two questions remain, and
    BOTH can be answered from local files before spending anything:

    Q1. What does column 21 mean? It reads 'A' on both rows. Script 44 reported the token and
        refused to interpret it, correctly - no header row was in scope and 'ACTIVE'/'LISTED'
        came from adjacent files. This script prints the ACTUAL HEADER ROW with column indices,
        so the name of column 21 is read, not guessed.

    Q2. What did IPD's own P7 qualification record about these two? The earlier search found
        evidence/dhan-p7/qualification-manifest.json carrying BOTH registry-key form
        ("EQ_KMSUGAR_IN|NSE_EQ|ISIN:INE157H01023:EQ") AND per-security objects. If P7 already
        recorded these two as rejected or unresolvable, the answer is sitting in that file and
        no quote request is needed at all.

  WHY Q2 MATTERS MORE THAN IT SOUNDS
    P7 is the gate that qualified the instrument master. If it qualified 4,680 mappings and these
    two are among them, the mapping is sound and the gap is downstream. If P7 recorded them as
    failures, then the 4,680 count is the number that loaded and these two never did - which
    would explain the empty quote response without any vendor involvement.

  EXIT  0 = read ok   1 = master header not found   2 = bad arguments
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$SearchRoot,
  [string[]]$Isin = @('INE157H01023', 'INE170V01027'),
  [string]$OutDir = 'G:\IIPS-Evidence\W12\W20-CHECKS',
  # The exact file 44 found. Named rather than discovered, so this cannot silently read a
  # different CSV than the one the finding came from.
  [string]$MasterFile = 'evidence\dhan-p7\source\api-scrip-master-detailed.csv',
  [string]$ManifestFile = 'evidence\dhan-p7\qualification-manifest.json',
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 - STEP 5: MASTER COLUMN NAMES + P7 QUALIFICATION CONTEXT'
Write-Host ' Reads files only. No network. NOTHING IS SPENT.'
Write-Host '====================================================================='

if (-not $ConfirmRun) {
  Write-Host ' Re-run with -ConfirmRun to proceed.' -ForegroundColor Yellow
  exit 2
}

$masterPath = Join-Path $SearchRoot $MasterFile
$manifestPath = Join-Path $SearchRoot $ManifestFile

if (-not (Test-Path -LiteralPath $masterPath -PathType Leaf)) {
  Write-Host (' REFUSING: master not found: {0}' -f $masterPath) -ForegroundColor Red
  exit 1
}

# ---- 1. the header row, which is the whole point of Q1 --------------------------------------
Write-Host ''
Write-Host '1. MASTER HEADER (read, not assumed)'
$headerLine = $null
$reader = New-Object System.IO.StreamReader($masterPath)
try {
  $headerLine = $reader.ReadLine()
} finally {
  $reader.Close()
}
if ($null -eq $headerLine) {
  Write-Host ' REFUSING: master file is empty.' -ForegroundColor Red
  exit 1
}
# Strip a UTF-8 BOM if present.
if ($headerLine.Length -gt 0 -and [int][char]$headerLine[0] -eq 0xFEFF) { $headerLine = $headerLine.Substring(1) }

# RFC-4180-style split. A naive .Split(',') misaligns every column after any field that contains a
# quoted comma, and the misalignment is silent - field [21] would simply be the wrong column and
# this script's whole purpose is naming column 21 correctly. Mirrors splitCsv in
# dhan_instrument_master_parser.js, including the doubled-quote escape.
function Split-CsvLine {
  param([string]$Line)
  $out = New-Object System.Collections.ArrayList
  $field = New-Object System.Text.StringBuilder
  $inQuotes = $false
  for ($i = 0; $i -lt $Line.Length; $i++) {
    $ch = $Line[$i]
    if ($inQuotes) {
      if ($ch -eq '"') {
        if ($i + 1 -lt $Line.Length -and $Line[$i + 1] -eq '"') { [void]$field.Append('"'); $i++ }
        else { $inQuotes = $false }
      } else { [void]$field.Append($ch) }
    }
    elseif ($ch -eq '"') { $inQuotes = $true }
    elseif ($ch -eq ',') { [void]$out.Add($field.ToString()); [void]$field.Clear() }
    else { [void]$field.Append($ch) }
  }
  [void]$out.Add($field.ToString())
  return @($out.ToArray())
}

$headers = @(Split-CsvLine -Line $headerLine)
Write-Host ('   {0} columns' -f $headers.Count)
Write-Host ''
$colMap = @{}
for ($i = 0; $i -lt $headers.Count; $i++) {
  $name = $headers[$i].Trim()
  $colMap[$i] = $name
  Write-Host ('   [{0,3}] {1}' -f $i, $name)
}

# ---- 2. the two rows, now with names -------------------------------------------------------
Write-Host ''
Write-Host '2. THE TWO ROWS, field by field, against those names'
$isinSet = @()
foreach ($i in $Isin) { $isinSet += $i.Trim().ToUpperInvariant() }

$foundRows = @{}
$reader = New-Object System.IO.StreamReader($masterPath)
try {
  [void]$reader.ReadLine()   # skip header
  $lineNo = 1
  while ($null -ne ($line = $reader.ReadLine())) {
    $lineNo++
    $up = $line.ToUpperInvariant()
    foreach ($needle in $isinSet) {
      if ($up.Contains($needle)) {
        if (-not $foundRows.ContainsKey($needle)) { $foundRows[$needle] = New-Object System.Collections.ArrayList }
        [void]$foundRows[$needle].Add([pscustomobject]@{ line = $lineNo; text = $line })
      }
    }
  }
} finally {
  $reader.Close()
}

$rowReport = New-Object System.Collections.ArrayList
foreach ($needle in $isinSet) {
  Write-Host ''
  Write-Host ('   --- {0} ---' -f $needle) -ForegroundColor Cyan
  if (-not $foundRows.ContainsKey($needle)) {
    Write-Host '   ABSENT from this file'
    [void]$rowReport.Add([pscustomobject]@{ isin = $needle; present = $false; rows = @() })
    continue
  }
  foreach ($r in $foundRows[$needle]) {
    $fields = @(Split-CsvLine -Line $r.text)
    Write-Host ('   line {0}  ({1} fields, header has {2})' -f $r.line, $fields.Count, $headers.Count)
    $pairs = New-Object System.Collections.ArrayList
    for ($i = 0; $i -lt $fields.Count; $i++) {
      $nm = $(if ($colMap.ContainsKey($i)) { $colMap[$i] } else { ('[col{0}]' -f $i) })
      $val = $fields[$i].Trim()
      if ($val -ne '') {
        Write-Host ('     {0,-28} = {1}' -f $nm, $val)
        [void]$pairs.Add([pscustomobject]@{ column = $nm; index = $i; value = $val })
      }
    }
    [void]$rowReport.Add([pscustomobject]@{ isin = $needle; present = $true; line = $r.line; fields = $pairs })
  }
}

# ---- 3. what values does the status-ish column actually take? -------------------------------
Write-Host ''
Write-Host '3. COLUMN VALUE DISTRIBUTION (is there really a status column?)'
# Any header containing STATUS or ACTIVE, plus every column whose values are short tokens.
$statusCols = @()
for ($i = 0; $i -lt $headers.Count; $i++) {
  $n = $headers[$i].Trim().ToUpperInvariant()
  if ($n -match 'STATUS|ACTIVE|SUSPEND|LISTING') { $statusCols += $i }
}
if ($statusCols.Count -eq 0) {
  Write-Host '   NO COLUMN IS NAMED FOR STATUS / ACTIVE / SUSPENDED / LISTING.'
  Write-Host '   That is the answer to Q1: this master carries no status column, so column 21 is'
  Write-Host '   something else and the earlier ACTIVE/LISTED tokens were never from these rows.'
} else {
  foreach ($ci in $statusCols) {
    Write-Host ('   column [{0}] {1}:' -f $ci, $colMap[$ci])
    $counts = @{}
    $reader = New-Object System.IO.StreamReader($masterPath)
    try {
      [void]$reader.ReadLine()
      $seen = 0
      while ($null -ne ($line = $reader.ReadLine()) -and $seen -lt 60000) {
        $seen++
        $f = @(Split-CsvLine -Line $line)
        if ($f.Count -gt $ci) {
          $v = $f[$ci].Trim()
          if ($counts.ContainsKey($v)) { $counts[$v]++ } else { $counts[$v] = 1 }
        }
      }
    } finally { $reader.Close() }
    $top = @($counts.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 10)
    foreach ($t in $top) { Write-Host ('     {0,-16} {1}' -f $t.Key, $t.Value) }
  }
}

# ---- 4. what P7 qualification recorded -----------------------------------------------------
Write-Host ''
Write-Host '4. P7 QUALIFICATION MANIFEST CONTEXT'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
  Write-Host ('   not found: {0}  -> Q2 unanswered, not a result' -f $manifestPath) -ForegroundColor Yellow
} else {
  $raw = Get-Content -LiteralPath $manifestPath -Raw
  foreach ($needle in $isinSet) {
    Write-Host ''
    Write-Host ('   --- {0} ---' -f $needle) -ForegroundColor Cyan
    $idx = 0
    $hits = 0
    # Print a bounded window around each occurrence. Widowed windows are better than whole-file
    # dumps: the manifest is ~100k lines and the surrounding object is what carries the verdict.
    while ($hits -lt 4) {
      $idx = $raw.IndexOf($needle, $idx, [System.StringComparison]::Ordinal)
      if ($idx -lt 0) { break }
      $hits++
      $start = [Math]::Max(0, $idx - 420)
      $len = [Math]::Min(900, $raw.Length - $start)
      $window = $raw.Substring($start, $len)
      Write-Host ('   [hit {0} at offset {1}]' -f $hits, $idx)
      Write-Host ('   {0}' -f ($window -replace '\s+', ' '))
      Write-Host ''
      $idx += $needle.Length
    }
    if ($hits -eq 0) { Write-Host '   (no occurrence)' }
  }
}

Write-Host ''
Write-Host '====================================================================='
Write-Host ' NOTE: this script interprets nothing. Column names are printed because they'
Write-Host ' are IN THE FILE. Column 21 is whatever the header says it is.'
Write-Host '====================================================================='

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$outPath = Join-Path $OutDir ('master-columns-' + $stamp + '.txt')

$cap = New-Object System.Text.StringBuilder
[void]$cap.AppendLine('W20 STEP 5 - MASTER COLUMNS + P7 CONTEXT')
[void]$cap.AppendLine(('generated : {0}' -f $stamp))
[void]$cap.AppendLine(('master    : {0}' -f $masterPath))
[void]$cap.AppendLine(('manifest  : {0}' -f $manifestPath))
[void]$cap.AppendLine('')
[void]$cap.AppendLine('HEADER:')
for ($i = 0; $i -lt $headers.Count; $i++) { [void]$cap.AppendLine(('  [{0,3}] {1}' -f $i, $headers[$i].Trim())) }
[void]$cap.AppendLine('')
[void]$cap.AppendLine('ROWS:')
foreach ($rp in $rowReport) {
  [void]$cap.AppendLine(('  {0} present={1} line={2}' -f $rp.isin, $rp.present, $rp.line))
  if ($rp.present) {
    foreach ($p in $rp.fields) { [void]$cap.AppendLine(('    {0} = {1}' -f $p.column, $p.value)) }
  }
}
$cap.ToString() | Set-Content -LiteralPath $outPath -Encoding UTF8

Write-Host ''
Write-Host (' EVIDENCE: {0}' -f $outPath)
exit 0
