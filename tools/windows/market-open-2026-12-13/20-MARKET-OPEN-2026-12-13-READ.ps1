<#
.SYNOPSIS
  MARKET-OPEN 2026-12-13 - the Phase 4 valuation read (U7). THIS SCRIPT SPENDS MARKET-DATA BUDGET.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE, after a PASSING preflight.

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\20-MARKET-OPEN-2026-12-13-READ.ps1

  WHAT IT COSTS
    One quote dispatch per identity read outside IPD's 900 s D01 freshness window, i.e. up to
    ONE VENDOR BUDGET TOKEN PER IDENTITY. At 65 identities a full-price read is 65 tokens and
    130 IPD HTTP calls. A read inside 900 s costs zero tokens AND is not new evidence.

  WHY IT ASKS FOR CONFIRMATION TWICE
    Because the spend is real, irreversible within the window, and easy to repeat by accident.
    The first gate is a typed acknowledgement of the spend. The second is a countdown you can
    abandon with Ctrl+C. Neither is ceremony: a re-run is the pattern most likely to make the
    next measurement worse, so the cost of a mistyped Enter must be higher than the cost of
    reading the prompt.

  WHAT IT DOES NOT DO
    - no portfolio mutation: the read is bound to a captured revision and writes nothing;
    - no retry, no refresh, no per-symbol fan-out (the W-29 quote-consumption boundary);
    - no interpretation of the result: it records what came back, including refusals.

  A PARTIAL RESULT IS A VALID RESULT. Throttled identities are recorded as refused, not discarded.
  Do not re-run to "get a cleaner one" - record the mix. That mix is the evidence Q1 needs.

  Evidence package: <EvidenceRoot>\phase-4-valuation\READ-<utc>\
    response.json   the raw body, verbatim (no-store; cannot be reconstructed later)
    result.json     status, counters, verdict
    RUN-NOTE.md     the filled results template for the owner to complete and file

.EXAMPLE
  ... -READ.ps1 -PortfolioId 'DHAN_PORTFOLIO' -VendorTokensBefore 500 -WindowResetUtc '2026-12-13T10:00Z'
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  # Omit to let the server pick (most recently updated) and report its choice.
  [string]$PortfolioId = '',
  [ValidateRange(1, 120)][int]$TimeoutSeconds = 120,
  # Spend accounting, recorded verbatim in the note. UNKNOWN is a valid, honest answer.
  [string]$VendorTokensBefore = 'UNKNOWN',
  [string]$WindowResetUtc = 'UNKNOWN',
  [ValidateSet('yes', 'no', 'UNKNOWN')][string]$Recent900sRead = 'UNKNOWN',
  [string]$Operator = $env:USERNAME,
  # Forces non-interactive execution; intended for tests only, never for a real read.
  [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')

# ---------------------------------------------------------------------------------------------
# Merge-integrity check: TRACKED changes only.
#
# `git status --porcelain` ALSO reports untracked files (`?? ...`). Those cannot make the code
# differ from merged main: an untracked file is not part of the build, is not in the bundle, and
# is not what the engine imports. Treating them as "dirty" blocks a run for a reason unrelated to
# what is being measured, which at market open is a false stop.
#
# What DOES matter is a modified, staged, deleted or renamed TRACKED file, because then the
# measured code is not the merged code. `--untracked-files=no` checks exactly that.
#
# Untracked files are not silently ignored: they are counted and NAMED, so a stray copy of a
# module cannot hide. If one of them ever needs to be part of a run, commit it - do not relax this.
# ---------------------------------------------------------------------------------------------
function Get-TrackedDirty {
  param([Parameter(Mandatory)][string]$RepoRoot)
  Push-Location $RepoRoot
  try {
    # Kept as ARRAYS of lines, never an Out-String blob. On Windows, git emits CRLF; string
    # replacement on "`n" leaves the CR behind and mangles the rendered detail. Joining arrays
    # cannot do that.
    $dirty = @(& git status --porcelain '--untracked-files=no' 2>$null |
               Where-Object { -not [string]::IsNullOrWhiteSpace($_) } |
               ForEach-Object { $_ -replace "`r", '' })
    $untracked = @(& git status --porcelain '--untracked-files=all' 2>$null |
                   Where-Object { $_ -match '^\?\? ' } |
                   ForEach-Object { ($_ -replace "`r", '').Substring(3).Trim() })
  }
  finally { Pop-Location }
  return [pscustomobject]@{ Dirty = $dirty; Untracked = $untracked }
}

function Format-DirtyNote {
  param([string[]]$Lines)
  if (@($Lines).Count -eq 0) { return '' }
  return (@($Lines) -join '; ')
}

function Format-UntrackedNote {
  param([string[]]$Untracked)
  $n = @($Untracked).Count
  if ($n -eq 0) { return 'no untracked files' }
  return ("{0} untracked file(s) ignored (not part of the build): {1}" -f $n, (@($Untracked) -join ', '))
}

Write-Host ''
Write-Host '====================================================================='
Write-Host ' MARKET-OPEN 2026-12-13 - PHASE 4 VALUATION READ'
Write-Host ' *** THIS CALL CAN SPEND MARKET-DATA BUDGET: 1 TOKEN PER IDENTITY ***'
Write-Host '====================================================================='

# ---------------------------------------------------------------------------------------------
# Gate 0: refuse to run against a tree that is not the merged main.
# ---------------------------------------------------------------------------------------------
Push-Location $IrrRoot
try {
  $branch = (& git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
  $tree = Get-TrackedDirty -RepoRoot $IrrRoot
  $head = (& git rev-parse HEAD 2>$null | Out-String).Trim()
}
finally { Pop-Location }

if ($branch -ne 'main') {
  Write-Host "REFUSING: branch is '$branch', not 'main'. The merged code is what must be measured."
  Write-Host 'Nothing was spent.'
  exit 1
}
if (-not (@($tree.Dirty).Count -eq 0)) {
  Write-Host 'REFUSING: TRACKED files are modified. The measured code would not be the merged code.'
  Write-Host $tree.Dirty
  Write-Host 'Nothing was spent.'
  exit 1
}
Write-Host (" Untracked: {0}" -f (Format-UntrackedNote $tree.Untracked))

Write-Host " Tree: main @ $head (clean)"

# ---------------------------------------------------------------------------------------------
# Gate 1: typed acknowledgement of the spend.
# ---------------------------------------------------------------------------------------------
$target = if ($PortfolioId -eq '') { '<server default: most recently updated>' } else { $PortfolioId }
Write-Host ''
Write-Host ' About to issue ONE POST /api/investment/valuation'
Write-Host "   Portfolio:        $target"
Write-Host "   Vendor tokens before: $VendorTokensBefore   reset: $WindowResetUtc"
Write-Host "   Read in last 900 s:   $Recent900sRead  (if yes, this read costs ~0 tokens and is NOT new evidence)"
Write-Host ''
Write-Host ' This may dispatch up to one vendor quote request per identity.'

if (-not $NonInteractive) {
  $ack = Read-Host ' Type SPEND to acknowledge the cost, or anything else to abort'
  if ($ack -ne 'SPEND') {
    Write-Host ' Aborted. Nothing was spent.'
    exit 3
  }
  for ($i = 3; $i -gt 0; $i--) {
    Write-Host ("   issuing in {0}... (Ctrl+C to abort)" -f $i)
    Start-Sleep -Seconds 1
  }
}

# ---------------------------------------------------------------------------------------------
# The read.
# ---------------------------------------------------------------------------------------------
$pkgRoot = Join-Path $EvidenceRoot 'phase-4-valuation'
$pkgDir  = Join-Path $pkgRoot "READ-$stamp"
if (-not (Test-Path $pkgDir)) { New-Item -ItemType Directory -Path $pkgDir -Force | Out-Null }

$body = if ($PortfolioId -eq '') { '{}' } else { (@{ portfolioId = $PortfolioId } | ConvertTo-Json -Compress) }
$startedAt = (Get-Date).ToUniversalTime().ToString('o')

$status = $null
$rawBody = ''
$requestError = $null
try {
  $resp = Invoke-WebRequest -Uri "$ApiBaseUrl/api/investment/valuation" -Method Post `
    -ContentType 'application/json' -Body $body -TimeoutSec $TimeoutSeconds `
    -ErrorAction Stop -UseBasicParsing
  $status = [int]$resp.StatusCode
  $rawBody = $resp.Content
}
catch {
  if ($_.Exception.Response) {
    $status = [int]$_.Exception.Response.StatusCode
    try {
      $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
      $rawBody = $reader.ReadToEnd()
      $reader.Close()
    }
    catch { $rawBody = '' }
  }
  else {
    $requestError = $_.Exception.Message
  }
}

$finishedAt = (Get-Date).ToUniversalTime().ToString('o')

# The raw body is preserved verbatim - the counters cannot be reconstructed afterwards.
Set-Content -Path (Join-Path $pkgDir 'response.json') -Value $rawBody -Encoding UTF8

# ---------------------------------------------------------------------------------------------
# Interpret WITHOUT overstating. Each status maps to a different evidence rule (procedure 19 s2.1).
# ---------------------------------------------------------------------------------------------
$parsed = $null
$isEvidence = $false
$errorCode = ''
$meaning = ''
try { if ($rawBody -ne '') { $parsed = $rawBody | ConvertFrom-Json } } catch { }
if ($parsed -and $parsed.PSObject.Properties['error']) { $errorCode = '' + $parsed.error.code }

switch ($status) {
  200 {
    $isEvidence = $true
    $meaning = 'OK - record with counters. This IS evidence.'
  }
  405 { $meaning = 'METHOD_NOT_ALLOWED - wrong verb, nothing read. Retry with POST.' }
  400 { $meaning = 'MALFORMED_REQUEST - nothing read. Fix the body.' }
  409 {
    if ($errorCode -eq 'NO_PORTFOLIOS') {
      $meaning = 'NO_PORTFOLIOS - a DISCLOSURE, not a failure. No portfolio exists. Do NOT record a zero.'
    } else {
      $meaning = "CONFLICT ($errorCode) - nothing read."
    }
  }
  422 { $meaning = 'ENGINE_REFUSAL - the engine refused the portfolio as a whole. Record the code and stop.' }
  503 { $meaning = "UNAVAILABLE ($errorCode) - precondition/source failure. Nothing read; NO market data was requested." }
  default {
    if ($null -eq $status) { $meaning = "TRANSPORT_ERROR - $requestError" }
    else { $meaning = "UNEXPECTED STATUS $status" }
  }
}

# ---------------------------------------------------------------------------------------------
# Extract the counters and shape, without recomputing anything.
# ---------------------------------------------------------------------------------------------
$counters = $null
$totals = $null
$buckets = $null
$capture = $null
$selection = $null
$weightSummary = $null
if ($isEvidence -and $parsed -and $parsed.PSObject.Properties['view']) {
  $counters  = $parsed.read
  $totals    = $parsed.view.totals
  $buckets   = $parsed.view.rowsByExchangeSource
  $capture   = $parsed.view.capture
  $selection = $parsed.selection
  if ($parsed.view.PSObject.Properties['weights']) {
    $w = $parsed.view.weights
    $weightSummary = [pscustomobject]@{
      basis                  = $w.basis
      observedValuedSubtotal = $w.observedValuedSubtotal
      currency               = $w.currency
      mixedCurrencies        = $w.mixedCurrencies
      displayPrecisionPct    = $w.displayPrecisionPct
      displayedShareSumPct   = $w.displayedShareSumPct
      roundingResidualPct    = $w.roundingResidualPct
    }
  }
}

$verdict = if ($isEvidence) { 'PASS' }
           elseif ($status -eq 409 -and $errorCode -eq 'NO_PORTFOLIOS') { 'DISCLOSURE' }
           else { 'FAIL' }

# ---------------------------------------------------------------------------------------------
# The run note. Every field filled or explicitly UNKNOWN - a blank reads as zero.
# ---------------------------------------------------------------------------------------------
function Or-Unknown($v) { if ($null -eq $v -or "$v" -eq '') { 'UNKNOWN' } else { "$v" } }

$note = @()
$note += 'PHASE 4 VALUATION READ - RUN NOTE'
$note += ''
$note += "Date/time (UTC):   $startedAt"
$note += "Operator:          $(Or-Unknown $Operator)"
$note += 'Route:             POST /api/investment/valuation'
$note += "HTTP status:       $(Or-Unknown $status)"
if ($errorCode -ne '') { $note += "Error code:        $errorCode" }
$note += "Meaning:           $meaning"
$note += ''
$note += 'SELECTION'
$note += "Portfolio:         $(Or-Unknown $selection.portfolioId)"
$note += "Selection reason:  $(Or-Unknown $selection.reason); candidates: $(Or-Unknown $selection.candidates)"
$note += ''
$note += 'BINDING'
$note += "Revision:          $(Or-Unknown $capture.revision)"
$note += "Provenance digest: $(Or-Unknown $capture.provenanceDigest)"
$note += "Captured at:       $(Or-Unknown $capture.capturedAt)"
$note += ''
$note += 'A16 COUNTERS (copied from the response read block - not recomputed)'
$note += "identitiesAttempted:    $(Or-Unknown $counters.identitiesAttempted)"
$note += "identitiesServed:       $(Or-Unknown $counters.identitiesServed)"
$note += "identitiesRefused:      $(Or-Unknown $counters.identitiesRefused)"
$note += "identitiesNotAttempted: $(Or-Unknown $counters.identitiesNotAttempted)"
$note += "quoteDispatches:        $(Or-Unknown $counters.quoteDispatches)"
$note += "transportConfigured:    $(Or-Unknown $counters.transportConfigured)"
$note += "rateLimited:            $(Or-Unknown $counters.rateLimited)"
$note += ''
$note += 'SPEND ACCOUNTING'
$note += "Vendor tokens remaining before: $(Or-Unknown $VendorTokensBefore)"
$note += 'Vendor tokens remaining after:  ______   <-- FILL IN by hand'
$note += "Window reset (UTC):             $(Or-Unknown $WindowResetUtc)"
$note += "Read within 900 s already?      $(Or-Unknown $Recent900sRead)"
$note += 'IPD freshness requests observed: ______   <-- from IPD own counters; do not infer'
$note += ''
$note += 'OUTCOME'
$note += "Positions:         $(Or-Unknown $totals.positions) total, $(Or-Unknown $totals.active) active, $(Or-Unknown $totals.valued) valued, $(Or-Unknown $totals.unvaluedActive) unvalued-active"
$note += "Identity unresolved: $(Or-Unknown $totals.identityUnresolved)"
$note += "Observed total:    $(Or-Unknown $totals.observedMarketValue)  partial: $(Or-Unknown $totals.observedTotalIsPartial)"
$note += "Mixed currencies:  $(Or-Unknown $totals.mixedCurrencies)"
$note += ''
$note += 'EXCHANGE LADDER (state STORED_HOLDING_ROW explicitly if non-zero - it is non-authoritative)'
if ($buckets) {
  foreach ($b in $buckets) {
    $note += ("  {0,-20} rows={1} valued={2} authoritative={3}" -f $b.exchangeSource, $b.rows, $b.valued, $b.authoritative)
  }
} else { $note += '  UNKNOWN' }
$note += ''
$note += 'WEIGHTS (DUV-12/DUV-6/DUV-13 - present on this merged build)'
if ($weightSummary) {
  $note += "  basis:                    $($weightSummary.basis)"
  $note += "  observedValuedSubtotal:   $(Or-Unknown $weightSummary.observedValuedSubtotal) $(Or-Unknown $weightSummary.currency)"
  $note += "  mixedCurrencies:          $($weightSummary.mixedCurrencies)"
  $note += "  displayPrecisionPct:      $($weightSummary.displayPrecisionPct)"
  $note += "  displayedShareSumPct:     $($weightSummary.displayedShareSumPct)"
  $note += "  roundingResidualPct:      $($weightSummary.roundingResidualPct)"
  $note += '  NOTE: shares are of the VALUED SUBTOTAL, not the whole portfolio. They do not'
  $note += '        sum to 100% while any active holding is unvalued. That is expected.'
} else { $note += '  UNKNOWN / absent from this response' }
$note += ''
$note += 'QUALIFIERS (state these verbatim when filing)'
$note += '- Portfolio state was not mutated; market data may have been consumed.'
$note += '- This is a screen read, NOT acceptance evidence (DUV-9).'
$note += '- The last W13 result is unchanged by this run and is not what this run measures.'
$note += '- Q3 remains OPEN until this note is filed by the owner.'
$note += '- Weights are measured on this build (DUV-12); they are a revision-bound read, not acceptance.'
$note += ''
$note += 'RAW RESPONSE: response.json in this package (no-store; cannot be reconstructed).'

$noteText = $note -join "`r`n"
Set-Content -Path (Join-Path $pkgDir 'RUN-NOTE.md') -Value $noteText -Encoding UTF8

$result = [pscustomobject]@{
  procedure        = 'market-open-2026-12-13-read'
  startedAtUtc     = $startedAt
  finishedAtUtc    = $finishedAt
  irrHead          = $head
  branch           = $branch
  httpStatus       = $status
  errorCode        = $errorCode
  meaning          = $meaning
  isEvidence       = $isEvidence
  verdict          = $verdict
  selection        = $selection
  capture          = $capture
  read             = $counters
  totals           = $totals
  weights          = $weightSummary
  spendAck         = @{ tokensBefore = $VendorTokensBefore; windowResetUtc = $WindowResetUtc; recent900sRead = $Recent900sRead }
  evidencePackage  = $pkgDir
}
$result | ConvertTo-Json -Depth 8 | Set-Content -Path (Join-Path $pkgDir 'result.json') -Encoding UTF8

# ---------------------------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '====================================================================='
Write-Host (" RESULT: HTTP {0}  ({1})" -f (Or-Unknown $status), $verdict)
Write-Host (" {0}" -f $meaning)
Write-Host ''
Write-Host $noteText
Write-Host ''
Write-Host (" Evidence: {0}" -f $pkgDir)
Write-Host '====================================================================='

if ($verdict -eq 'PASS') {
  Write-Host ' Next: complete RUN-NOTE.md by hand (tokens after, IPD freshness count), then file it.'
  Write-Host ' Filing the note is what makes Q3 closable. The run alone does not.'
  exit 0
}
Write-Host ' This run is NOT evidence. Do not re-run to obtain a different answer - read the meaning above.'
exit 1
