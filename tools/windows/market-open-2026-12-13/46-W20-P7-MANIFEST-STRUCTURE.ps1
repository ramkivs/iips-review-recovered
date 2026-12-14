<#
.SYNOPSIS
  W20 / STEP 6 — locate the two ISINs inside the P7 manifest STRUCTURALLY, and name the array.
  READS ONE FILE. NOTHING IS SPENT. NO NETWORK.

.DESCRIPTION
    powershell -ExecutionPolicy Bypass -File .\46-W20-P7-MANIFEST-STRUCTURE.ps1 `
      -SearchRoot "H:\IIPS\iips-production-market-data"

  WHY THIS EXISTS
    Step 5 printed manifest context by TEXT WINDOW. It showed both registry keys,

      "EQ_KMSUGAR_IN|NSE_EQ|ISIN:INE157H01023:EQ"
      "EQ_SALASAR_IN|NSE_EQ|ISIN:INE170V01027:EQ"

    sitting in what LOOKS like a list of qualified keys - but a text window cannot say which
    array a string belongs to. Those keys could just as easily be in a `rejected`, `unsupported`,
    `deferred` or `skipped` array. Reporting "qualified" on the strength of a text window is
    precisely the error this workstream has made six times.

    This script PARSES the manifest and reports the full property PATH for each key, so the
    containing array is named by the file rather than guessed from layout.

  WHAT IT REPORTS
    For each registry key: every path where it appears, and the array's own name.
    For each matching object: disposition, active, dhanSecurityId, series, exchangeSegment,
    mappingProvenance, lastVerifiedAt - the fields Step 5 showed only for the BSE row.

  EXIT  0 = parsed   1 = manifest unreadable/not JSON   2 = bad arguments
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$SearchRoot,
  [string]$ManifestFile = 'evidence\dhan-p7\qualification-manifest.json',
  [string[]]$Key = @(
    'EQ_KMSUGAR_IN|NSE_EQ|ISIN:INE157H01023:EQ',
    'EQ_KMSUGAR_IN|BSE_EQ|ISIN:INE157H01023:B',
    'EQ_SALASAR_IN|NSE_EQ|ISIN:INE170V01027:EQ',
    'EQ_SALASAR_IN|BSE_EQ|ISIN:INE170V01027:B'
  ),
  [string]$OutDir = 'G:\IIPS-Evidence\W12\W20-CHECKS',
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 - STEP 6: P7 MANIFEST STRUCTURE (which array holds these keys)'
Write-Host ' Reads one file. NOTHING IS SPENT.'
Write-Host '====================================================================='

if (-not $ConfirmRun) {
  Write-Host ' Re-run with -ConfirmRun to proceed.' -ForegroundColor Yellow
  exit 2
}

$path = Join-Path $SearchRoot $ManifestFile
if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
  Write-Host (' REFUSING: manifest not found: {0}' -f $path) -ForegroundColor Red
  exit 1
}

Write-Host ''
Write-Host (' Loading {0}' -f $path)
$raw = Get-Content -LiteralPath $path -Raw
Write-Host ('   {0:N0} characters' -f $raw.Length)

$doc = $null
try { $doc = $raw | ConvertFrom-Json } catch {
  Write-Host (' NOT PARSEABLE AS JSON: {0}' -f $_.Exception.Message) -ForegroundColor Red
  Write-Host ' No conclusion drawn. A text-window reading would be the only option left and it is'
  Write-Host ' not good enough to name an array.'
  exit 1
}

Write-Host ''
Write-Host '1. ROOT STRUCTURE'
foreach ($p in $doc.PSObject.Properties) {
  $t = 'object'
  if ($null -eq $p.Value) { $t = 'null' }
  elseif ($p.Value -is [System.Array]) { $t = ('array[{0}]' -f $p.Value.Count) }
  elseif ($p.Value -is [string]) { $t = ('string[{0}]' -f $p.Value.Length) }
  elseif ($p.Value -is [ValueType]) { $t = [string]$p.Value }
  Write-Host ('   {0,-28} {1}' -f $p.Name, $t)
}

# ---- find each key structurally -------------------------------------------------------------
# Walks the parsed document. A path like "qualified[12]" is the fact we need; a text window
# could never produce it.
$results = New-Object System.Collections.ArrayList

function Walk {
  param($Node, [string]$PathName, [int]$Depth = 0)
  if ($Depth -gt 8 -or $null -eq $Node) { return }
  if ($Node -is [string]) {
    foreach ($k in $Key) {
      if ($Node -eq $k) {
        [void]$results.Add([pscustomobject]@{ key = $k; path = $PathName; kind = 'string-value' })
      }
    }
    return
  }
  if ($Node -is [System.Array]) {
    $i = 0
    foreach ($el in $Node) { Walk -Node $el -PathName ('{0}[{1}]' -f $PathName, $i) -Depth ($Depth + 1); $i++ }
    return
  }
  if ($Node -is [System.Management.Automation.PSCustomObject]) {
    foreach ($p in $Node.PSObject.Properties) {
      Walk -Node $p.Value -PathName ('{0}.{1}' -f $PathName, $p.Name) -Depth ($Depth + 1)
    }
    return
  }
}

Walk -Node $doc -PathName ('$')

Write-Host ''
Write-Host '2. WHERE EACH KEY LIVES (named by path, not by layout)'
foreach ($k in $Key) {
  $mine = @($results | Where-Object { $_.key -eq $k })
  Write-Host ''
  Write-Host ('   {0}' -f $k) -ForegroundColor Cyan
  if ($mine.Count -eq 0) {
    Write-Host '     NOT FOUND as an exact string value.'
    Write-Host '     (It may still appear only inside a serialized sub-document. That is NOT the'
    Write-Host '      same as qualified, and this script will not claim it is.)'
    continue
  }
  foreach ($m in $mine) { Write-Host ('     path: {0}' -f $m.path) }
}

# ---- the objects, with the fields Step 5 only showed for BSE --------------------------------
Write-Host ''
Write-Host '3. QUALIFICATION OBJECTS for these companyIds + segments'
$wantCompany = @('EQ_KMSUGAR_IN', 'EQ_SALASAR_IN')
$wantSeg = @('NSE_EQ', 'BSE_EQ')
$objs = New-Object System.Collections.ArrayList

function Collect {
  param($Node, [string]$PathName, [int]$Depth = 0)
  if ($Depth -gt 9 -or $null -eq $Node) { return }
  if ($Node -is [System.Array]) {
    $i = 0
    foreach ($el in $Node) { Collect -Node $el -PathName ('{0}[{1}]' -f $PathName, $i) -Depth ($Depth + 1); $i++ }
    return
  }
  if ($Node -is [System.Management.Automation.PSCustomObject]) {
    $names = @($Node.PSObject.Properties.Name)
    if (($names -contains 'companyId') -and ($names -contains 'disposition')) {
      $cid = [string]$Node.companyId
      if ($wantCompany -contains $cid) {
        $seg = $null
        if ($names -contains 'exchangeSegment') { $seg = [string]$Node.exchangeSegment }
        elseif ($names -contains 'segment') { $seg = [string]$Node.segment }
        [void]$objs.Add([pscustomobject]@{ path = $PathName; node = $Node; seg = $seg })
      }
    }
    foreach ($p in $Node.PSObject.Properties) {
      Collect -Node $p.Value -PathName ('{0}.{1}' -f $PathName, $p.Name) -Depth ($Depth + 1)
    }
    return
  }
}

Collect -Node $doc -PathName ('$')
Write-Host ('   {0} object(s) with companyId+disposition for these two companies' -f $objs.Count)

foreach ($isinLabel in @(@{ c = 'EQ_KMSUGAR_IN'; i = 'INE157H01023' }, @{ c = 'EQ_SALASAR_IN'; i = 'INE170V01027' })) {
  Write-Host ''
  Write-Host ('   --- {0} ({1}) ---' -f $isinLabel.c, $isinLabel.i) -ForegroundColor Cyan
  $mine = @($objs | Where-Object { $_.node.companyId -eq $isinLabel.c })
  if ($mine.Count -eq 0) { Write-Host '     (no qualification object found)'; continue }
  foreach ($m in $mine) {
    $n = $m.node
    $fields = @('disposition','active','dhanSecurityId','isin','series','exchange','segment',
                'exchangeSegment','lineNumber','reason','mappingProvenance','lastVerifiedAt')
    $segShown = $(if ($null -ne $m.seg) { $m.seg } else { '(none)' })
    Write-Host ('     path {0}   [segment={1}]' -f $m.path, $segShown)
    foreach ($f in $fields) {
      $has = @($n.PSObject.Properties.Name) -contains $f
      if ($has) { Write-Host ('       {0,-18} = {1}' -f $f, $n.$f) }
    }
    # mapping sub-object carries its own exchangeSegment
    if (@($n.PSObject.Properties.Name) -contains 'mapping' -and $null -ne $n.mapping) {
      $mm = $n.mapping
      foreach ($f in @('exchangeSegment','dhanSecurityId','securityId','active','mappingProvenance','lastVerifiedAt')) {
        if (@($mm.PSObject.Properties.Name) -contains $f) { Write-Host ('       mapping.{0,-10} = {1}' -f $f, $mm.$f) }
      }
    }
  }
}

Write-Host ''
Write-Host '====================================================================='
Write-Host ' This script does not conclude. It names paths and prints fields.'
Write-Host ' The containing array is whatever its PATH says it is.'
Write-Host '====================================================================='

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$out = Join-Path $OutDir ('p7-structure-' + $stamp + '.txt')

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('W20 STEP 6 - P7 MANIFEST STRUCTURE')
[void]$sb.AppendLine(('generated : {0}' -f $stamp))
[void]$sb.AppendLine(('manifest  : {0}' -f $path))
[void]$sb.AppendLine('')
[void]$sb.AppendLine('KEY PATHS:')
foreach ($k in $Key) {
  [void]$sb.AppendLine(('  {0}' -f $k))
  $mine = @($results | Where-Object { $_.key -eq $k })
  if ($mine.Count -eq 0) { [void]$sb.AppendLine('    NOT FOUND as exact string value') }
  else { foreach ($m in $mine) { [void]$sb.AppendLine(('    {0}' -f $m.path)) } }
}
[void]$sb.AppendLine('')
[void]$sb.AppendLine('QUALIFICATION OBJECTS:')
foreach ($m in $objs) {
  [void]$sb.AppendLine(('  path={0} segment={1}' -f $m.path, $m.seg))
  foreach ($p in $m.node.PSObject.Properties) {
    $v = $p.Value
    if ($v -is [System.Management.Automation.PSCustomObject]) { [void]$sb.AppendLine(('    {0} = (object)' -f $p.Name)) }
    else { [void]$sb.AppendLine(('    {0} = {1}' -f $p.Name, $v)) }
  }
}
$sb.ToString() | Set-Content -LiteralPath $out -Encoding UTF8

Write-Host ''
Write-Host (' EVIDENCE: {0}' -f $out)
exit 0
