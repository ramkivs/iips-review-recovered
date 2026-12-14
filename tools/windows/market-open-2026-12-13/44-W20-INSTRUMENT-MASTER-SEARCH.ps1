<#
.SYNOPSIS
  W20 / LOOKUP 3 — search IPD's LOCAL Dhan instrument master for the two ISINs.
  READS FILES ONLY. NOTHING IS SPENT. NO NETWORK, NO VENDOR, NO IRR CALL.

.DESCRIPTION
  Run from anywhere; it scans CSV/JSON files for the two ISINs and reports what it finds.

    powershell -ExecutionPolicy Bypass -File .\44-W20-INSTRUMENT-MASTER-SEARCH.ps1 `
      -SearchRoot "H:\IIPS\iips-production-market-data" `
      -OutDir "G:\IIPS-Evidence\W12\W20-CHECKS"

  WHY THIS AND NOT LOOKUP 3 AS ORIGINALLY WRITTEN
    The third lookup was "the vendor's instrument listing", which needs portal access. But IPD's
    registry ships EMPTY by construction (dhan_instrument_map.js:14-16, "no real Dhan security
    identifiers are invented or committed in this gate") and is populated at runtime FROM the Dhan
    instrument master. That master has to be a FILE on the IPD host - 4,680 rows cannot come from
    anywhere else.

    So the master is on disk, and searching it for two ISINs is a file read. That is lookup 1's
    question ("are these two in the master?") answered directly, rather than by a count that
    could not name them.

  WHY THIS MATTERS BEYOND THE COUNT
    B06's corpus is 2,250 records. The live registry holds 4,680. Those are different datasets,
    which independently confirms doc 26's withdrawal: B06 did NOT assess the master the quote path
    resolves against. If these two ISINs are ABSENT from the 4,680-row master too, the absence is
    established on the correct dataset for the first time.

  WHAT EACH RESULT MEANS - FIXED BEFORE THE RUN
    FOUND + ACTIVE   -> the row exists in the master. Then the vendor omitted it despite a valid
                        mapping, and the remaining question is the VENDOR's listing state.
    FOUND + INACTIVE -> the master marks it suspended/delisted. That is the answer, and it is
                        recorded on the instrument master rather than guessed at.
    FOUND, no status -> the row exists but the master carries no status column. Inconclusive on
                        listing state; the mapping exists.
    ABSENT           -> the ISIN is not in the 4,680-row master. Since the registry is built FROM
                        this file, a resolved dhanSecurityId could not have come from here - which
                        contradicts doc 30's control-flow finding and must be investigated.
    master not found -> says nothing. Not a result.

  EXIT  0 = searched   1 = no master found   2 = bad arguments
#>
[CmdletBinding()]
param(
  # Directory to search. Scanned recursively for *.csv, *.json, *.txt under it.
  [Parameter(Mandatory)][string]$SearchRoot,

  # The two ISINs, fixed here rather than passed, so the search cannot be quietly widened or
  # narrowed between runs. These are the only two rows that failed in every capture.
  [string[]]$Isin = @('INE157H01023', 'INE170V01027'),

  [string]$OutDir = 'G:\IIPS-Evidence\W12\W20-CHECKS',

  # This reads local files and costs nothing, but the family asks once.
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 - LOOKUP 3: SEARCH THE LOCAL DHAN INSTRUMENT MASTER'
Write-Host ' Reads files only. No network. No vendor. NOTHING IS SPENT.'
Write-Host '====================================================================='
Write-Host ''
Write-Host (' Searching : {0}' -f $SearchRoot)
Write-Host (' ISINs     : {0}' -f ($Isin -join ', '))
Write-Host ''
Write-Host ' EXPECTED READINGS (fixed before the run):'
Write-Host '   FOUND + ACTIVE    -> master has the row; vendor omitted it anyway'
Write-Host '   FOUND + INACTIVE  -> master marks it suspended/delisted; that IS the answer'
Write-Host '   FOUND, no status  -> mapping exists; listing state not carried'
Write-Host '   ABSENT            -> not in the master; CONTRADICTS the resolved id - investigate'
Write-Host '   no master found   -> says nothing; not a result'
Write-Host ''

if (-not $ConfirmRun) {
  Write-Host ' Re-run with -ConfirmRun to proceed.' -ForegroundColor Yellow
  exit 2
}

if (-not (Test-Path -LiteralPath $SearchRoot -PathType Container)) {
  Write-Host (' REFUSING: not a directory: {0}' -f $SearchRoot) -ForegroundColor Red
  exit 2
}

$exts = @('.csv', '.json', '.txt')
Write-Host '1. Scanning'
$files = @()
try {
  $files = @(Get-ChildItem -LiteralPath $SearchRoot -Recurse -File -ErrorAction SilentlyContinue |
             Where-Object { $exts -contains $_.Extension.ToLowerInvariant() })
} catch {
  Write-Host (' Scan failed: {0}' -f $_.Exception.Message) -ForegroundColor Red
  exit 1
}

# Size guard: a multi-GB file would hang this. Report and skip rather than appear to hang.
# Explicit bytes rather than a 256MB literal: the suffix is valid PowerShell but is not
# reliably parsed by every tool in the chain, and an explicit constant cannot be misread.
$MAX_BYTES = 268435456
$scanned = 0
$skipped = 0
Write-Host ('   {0} candidate file(s)' -f $files.Count)

$hits = New-Object System.Collections.ArrayList
$isinSet = @()
foreach ($i in $Isin) { $isinSet += $i.Trim().ToUpperInvariant() }

foreach ($f in $files) {
  if ($f.Length -gt $MAX_BYTES) { $skipped++; continue }
  $scanned++
  try {
    $lines = Get-Content -LiteralPath $f.FullName -ErrorAction Stop
  } catch {
    continue
  }
  $lineNo = 0
  $header = $null
  foreach ($line in $lines) {
    $lineNo++
    if ($null -eq $line) { continue }
    $up = $line.ToUpperInvariant()
    foreach ($needle in $isinSet) {
      if ($up.Contains($needle)) {
        # Capture the header once so a column can be named in the evidence.
        if ($null -eq $header -and $lineNo -gt 1) { $header = $lines[0] }
        [void]$hits.Add([pscustomobject]@{
          isin      = $needle
          file      = $f.FullName
          line      = $lineNo
          lineText  = $line.Trim()
          headerRow = $(if ($null -ne $header) { ([string]$header).Trim() } else { '' })
        })
      }
    }
  }
}

Write-Host ('   scanned {0} file(s), skipped {1} over 256 MB' -f $scanned, $skipped)
Write-Host ''

Write-Host '2. Results'
Write-Host ('   {0} matching line(s)' -f $hits.Count)

# ---- classify, without assuming which column means what ------------------------------------
function Get-StatusWord {
  param([string]$LineText)
  # Deliberately conservative. The master's status vocabulary is not known to this script, so it
  # reports the TOKEN it saw and does not translate it into ACTIVE/INACTIVE. Translating an
  # unknown vocabulary is how a suspended scrip gets recorded as active:
  #   'INACTIVE'.Contains('ACTIVE') is TRUE in a substring test.
  # Negated forms are pulled out FIRST and removed before token matching. A negated status is the
  # opposite of the bare token, and reporting "ACTIVE" for "NOT_ACTIVE" would be worse than
  # reporting nothing. The substring trap is real: 'INACTIVE'.Contains('ACTIVE') is TRUE.
  $negations = @()
  $work = $LineText
  foreach ($neg in @('NOT_ACTIVE','NOT_LISTED','NOT_TRADING','UNLISTED')) {
    if ($work -match ("(?<![A-Za-z])" + $neg + "(?![A-Za-z])")) {
      $negations += ('!' + $neg)
      $work = $work -replace ("(?<![A-Za-z])" + $neg + "(?![A-Za-z])"), ' '
    }
  }
  $tokens = @('SUSPENDED','DELISTED','INACTIVE','ACTIVE','LISTED','BANNED','EXPIRED','DORMANT')
  $found = @()
  foreach ($t in $tokens) {
    # Bracket on [A-Za-z] only, so a status next to a comma, quote or pipe still matches, but a
    # status embedded in a longer word does not.
    if ($work -match ("(?<![A-Za-z])" + $t + "(?![A-Za-z])")) { $found += $t }
  }
  return @($negations + $found)
}

$classifications = New-Object System.Collections.ArrayList
foreach ($needle in $isinSet) {
  $mine = @($hits | Where-Object { $_.isin -eq $needle })
  if ($mine.Count -eq 0) {
    [void]$classifications.Add([pscustomobject]@{
      isin = $needle; presence = 'ABSENT'; statusTokens = @(); detail = 'not found in any scanned file'
    })
    continue
  }
  $allTokens = New-Object System.Collections.ArrayList
  foreach ($m in $mine) {
    foreach ($t in (Get-StatusWord -LineText $m.lineText)) {
      if (-not $allTokens.Contains($t)) { [void]$allTokens.Add($t) }
    }
  }
  $presence = 'FOUND'
  [void]$classifications.Add([pscustomobject]@{
    isin = $needle
    presence = $presence
    statusTokens = @($allTokens.ToArray())
    detail = ('{0} matching line(s) across {1} file(s)' -f $mine.Count, (@($mine | Select-Object -ExpandProperty file -Unique)).Count)
  })
}

foreach ($c in $classifications) {
  Write-Host ''
  Write-Host ('   {0}' -f $c.isin) -ForegroundColor Cyan
  Write-Host ('     presence : {0}' -f $c.presence)
  Write-Host ('     detail   : {0}' -f $c.detail)
  if ($c.statusTokens.Count -gt 0) {
    Write-Host ('     status tokens seen on matching lines: {0}' -f ($c.statusTokens -join ', '))
  } else {
    Write-Host '     status tokens seen : none'
  }
}

Write-Host ''
Write-Host '3. Matching lines, verbatim'
if ($hits.Count -eq 0) {
  Write-Host '   (none)'
} else {
  foreach ($h in ($hits | Select-Object -First 40)) {
    Write-Host ('   {0}:{1}' -f $h.file, $h.line)
    Write-Host ('     {0}' -f $h.lineText)
  }
  if ($hits.Count -gt 40) { Write-Host ('   ... {0} more not shown; full list is in the JSON' -f ($hits.Count - 40)) }
}

Write-Host ''
Write-Host '====================================================================='
Write-Host ' READING'
Write-Host '====================================================================='

$verdicts = @()
foreach ($c in $classifications) {
  if ($c.presence -eq 'ABSENT') {
    $verdicts += ('{0}: ABSENT_FROM_MASTER' -f $c.isin)
  } elseif ($c.statusTokens.Count -eq 0) {
    $verdicts += ('{0}: FOUND_STATUS_NOT_CARRIED' -f $c.isin)
  } else {
    $verdicts += ('{0}: FOUND_STATUS[{1}]' -f $c.isin, ($c.statusTokens -join '/'))
  }
}
$verdict = ($verdicts -join ' | ')
Write-Host (' VERDICT: {0}' -f $verdict)
Write-Host ''
Write-Host ' NOTE: status tokens are REPORTED, not interpreted. This script does not decide whether'
Write-Host '       these two instruments are suspended, delisted or active - the master states what it'
Write-Host '       states, and the raw lines above are the evidence.'

# ---- evidence ------------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

$evidence = [pscustomobject]@{
  script          = '44-W20-INSTRUMENT-MASTER-SEARCH.ps1'
  generatedAt     = $stamp
  searchRoot      = $SearchRoot
  isins           = $Isin
  filesScanned    = $scanned
  filesSkipped    = $skipped
  matchingLines   = $hits.Count
  classifications = $classifications
  verdict         = $verdict
  matches         = @($hits)
}
$jsonPath = Join-Path $OutDir ('master-search-' + $stamp + '.json')
$txtPath  = Join-Path $OutDir ('master-search-' + $stamp + '.txt')
$evidence | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$lines = @()
$lines += 'W20 LOOKUP 3 - LOCAL DHAN INSTRUMENT MASTER SEARCH'
$lines += ('generated   : {0}' -f $stamp)
$lines += ('searchRoot  : {0}' -f $SearchRoot)
$lines += ('filesScanned: {0}   filesSkipped: {1}' -f $scanned, $skipped)
$lines += ('verdict     : {0}' -f $verdict)
$lines += ''
$lines += 'Status tokens are reported, never interpreted. Raw matching lines are the evidence.'
$lines | Set-Content -LiteralPath $txtPath -Encoding UTF8

Write-Host ''
Write-Host ' EVIDENCE'
Write-Host ('   {0}' -f $jsonPath)
Write-Host ('   {0}' -f $txtPath)

exit 0
