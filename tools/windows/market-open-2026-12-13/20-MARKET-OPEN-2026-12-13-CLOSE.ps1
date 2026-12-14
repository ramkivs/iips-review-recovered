<#
.SYNOPSIS
  MARKET-OPEN 2026-12-13 - post-run verification. SPENDS NOTHING.

.DESCRIPTION
  Run immediately after the spending read.

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\20-MARKET-OPEN-2026-12-13-CLOSE.ps1

  WHAT THIS IS FOR
    A read is only usable as evidence if the state around it is checkable afterwards. This script
    answers three questions an auditor will ask and that the read itself cannot answer:

      1. Did anything write? (portfolio state must be untouched; git tree must be untouched)
      2. Is the evidence package complete and internally coherent?
      3. Was the response's binding self-consistent - one revision, one instant, weights whose
         stated denominator actually matches a visible figure?

  It makes NO vendor request and issues NO POST. It reads only local files and GET /api/health.

  It does NOT accept the result. Acceptance is an owner act (procedure 19 section 5, DUV-9).

  Evidence: <EvidenceRoot>\phase-4-valuation\CLOSE-<utc>\
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateRange(1, 120)][int]$TimeoutSeconds = 30
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$checks = New-Object System.Collections.ArrayList

function Add-Check {
  param([string]$Id, [bool]$Ok, [string]$Detail, [bool]$Mandatory = $true)
  [void]$checks.Add([pscustomobject]@{ id = $Id; ok = $Ok; mandatory = $Mandatory; detail = $Detail })
  $mark = if ($Ok) { 'PASS' } else { if ($Mandatory) { 'FAIL' } else { 'WARN' } }
  Write-Host ("  [{0}] {1}: {2}" -f $mark, $Id, $Detail)
}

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
Write-Host ' MARKET-OPEN 2026-12-13 - POST-RUN VERIFICATION'
Write-Host ' This script spends nothing and issues no POST.'
Write-Host '====================================================================='

# ---------------------------------------------------------------------------------------------
# 1. Nothing wrote
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '1. State is unchanged (the read must not have written anything)'

Push-Location $IrrRoot
try {
  $branch = (& git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
  $tree = Get-TrackedDirty -RepoRoot $IrrRoot
  $head = (& git rev-parse HEAD 2>$null | Out-String).Trim()
}
finally { Pop-Location }

Add-Check -Id 'repo-still-main' -Ok ($branch -eq 'main') -Detail "branch=$branch"
Add-Check -Id 'repo-still-clean' -Ok ((@($tree.Dirty).Count -eq 0)) `
  -Detail $(if ((@($tree.Dirty).Count -eq 0)) { "no tracked changes since the run began ($head)" } else { "TRACKED FILES CHANGED DURING THE RUN: $(Format-DirtyNote $tree.Dirty)" })

# API must still be healthy - a crash mid-read would invalidate the counters.
try {
  Invoke-RestMethod -Uri "$ApiBaseUrl/api/health" -Method Get -TimeoutSec $TimeoutSeconds -ErrorAction Stop | Out-Null
  Add-Check -Id 'api-still-healthy' -Ok $true -Detail 'GET /api/health -> 200 (service survived the run)'
}
catch {
  Add-Check -Id 'api-still-healthy' -Ok $false -Detail "GET /api/health failed after the run: $($_.Exception.Message)"
}

# ---------------------------------------------------------------------------------------------
# 2. The evidence package is complete
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '2. Evidence package completeness'

$pkgRoot = Join-Path $EvidenceRoot 'phase-4-valuation'
# Newest READ-* package is the one under verification.
$readDir = $null
if (Test-Path $pkgRoot) {
  $readDir = Get-ChildItem -Path $pkgRoot -Directory -Filter 'READ-*' -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | Select-Object -First 1
}

if (-not $readDir) {
  Add-Check -Id 'read-package-found' -Ok $false -Detail "no READ-* package under $pkgRoot - was the read run?"
}
else {
  Add-Check -Id 'read-package-found' -Ok $true -Detail $readDir.FullName
  foreach ($f in @('response.json', 'result.json', 'RUN-NOTE.md')) {
    $p = Join-Path $readDir.FullName $f
    $exists = Test-Path $p
    $size = if ($exists) { (Get-Item $p).Length } else { 0 }
    Add-Check -Id "package-file-$f" -Ok $exists -Detail $(if ($exists) { "$f present ($size bytes)" } else { "$f MISSING" })
  }

  # The note must not still contain unfilled hand-edit placeholders when filed. This is a WARNING:
  # the operator may legitimately complete the note later, but an unfiled blank reads as a zero.
  $notePath = Join-Path $readDir.FullName 'RUN-NOTE.md'
  if (Test-Path $notePath) {
    $noteHasBlanks = (Get-Content $notePath -Raw) -match '______'
    Add-Check -Id 'run-note-hand-fields-filled' -Ok (-not $noteHasBlanks) -Mandatory $false `
      -Detail $(if ($noteHasBlanks) { 'RUN-NOTE.md still has blank hand-fill fields (tokens after / IPD freshness). Fill before filing.' } else { 'no blank hand-fill fields remain' })
  }

  # -------------------------------------------------------------------------------------------
  # 3. Internal coherence of the response
  # -------------------------------------------------------------------------------------------
  Write-Host ''
  Write-Host '3. Response coherence'

  $resultPath = Join-Path $readDir.FullName 'result.json'
  if (Test-Path $resultPath) {
    $r = Get-Content $resultPath -Raw | ConvertFrom-Json
    Add-Check -Id 'read-was-200' -Ok ($r.httpStatus -eq 200) `
      -Detail "httpStatus=$($r.httpStatus); verdict=$($r.verdict) $(if ($r.errorCode) { "; code=$($r.errorCode)" })"

    if ($r.httpStatus -eq 200) {
      # Binding: exactly one revision and one digest, both present.
      $hasRev = $null -ne $r.capture -and "$($r.capture.revision)" -ne ''
      $hasDigest = $null -ne $r.capture -and "$($r.capture.provenanceDigest)" -ne ''
      Add-Check -Id 'binding-complete' -Ok ($hasRev -and $hasDigest) `
        -Detail "revision=$(if ($r.capture) { $r.capture.revision } else { 'UNKNOWN' }); digest=$(if ($r.capture) { "$($r.capture.provenanceDigest)".Substring(0, [Math]::Min(12, "$($r.capture.provenanceDigest)".Length)) } else { 'UNKNOWN' })..."

      # Counters. NOTE (important, and the reason this is NOT a hard assertion):
      #
      #   identitiesAttempted = quoteDispatches (total dispatches)
      #   served  = entries with outcome CURRENT or STALE
      #   refused = entries whose unavailable code is exactly RATE_LIMITED
      #   notAttempted = entries flagged notAttempted
      #
      # Those three buckets cover only THREE outcome classes. An identity that failed another way
      # (for example NOT_CONFIGURED, or a non-rate quote error) is counted in NONE of them, so
      #   served + refused + notAttempted  may be LESS than attempted.
      #
      # That is the same shape as the W06 35-vs-37 defect (three facts collapsing into one figure),
      # so this script REPORTS the remainder rather than failing the run over it. A shortfall is a
      # real observation to record, not a malformed response.
      $c = $r.read
      if ($c) {
        $servedN = [int]$c.identitiesServed
        $refusedN = [int]$c.identitiesRefused
        $notAttN = [int]$c.identitiesNotAttempted
        $attN = [int]$c.identitiesAttempted
        $sum = $servedN + $refusedN + $notAttN
        $unattributed = $attN - $sum

        Add-Check -Id 'a16-counters-partition' -Ok ($unattributed -eq 0) -Mandatory $false `
          -Detail $(if ($unattributed -eq 0) {
              "attempted=$attN = served($servedN) + refused($refusedN) + notAttempted($notAttN)"
            } else {
              "attempted=$attN but served($servedN)+refused($refusedN)+notAttempted($notAttN)=$sum -> $unattributed identity/identities fall in an outcome class the counters do NOT attribute. RECORD THIS as a disclosed remainder; do not report the run as fully partitioned. This is the same class as Q1."
            })

        # A refused identity did not get a valuation. Refusals are expected, not an error.
        Add-Check -Id 'refusal-mix-recorded' -Ok $true -Mandatory $false `
          -Detail $(if ($refusedN -gt 0) { "$refusedN identity/identities refused (RATE_LIMITED) - a valid partial result, not a failed run. Record the mix; do not re-run." } else { 'no RATE_LIMITED refusals this run' })
      }

      # Weights: the DUV-12/13 contract. The residual must be at DISPLAY precision.
      $w = $r.weights
      if ($w) {
        Add-Check -Id 'weights-basis-stated' -Ok ($w.basis -eq 'OF_VALUED_SUBTOTAL') -Detail "basis=$($w.basis)"
        Add-Check -Id 'weights-display-precision-2dp' -Ok ($w.displayPrecisionPct -eq 2) -Detail "displayPrecisionPct=$($w.displayPrecisionPct)"

        # Mixed-currency suppression: when mixed, EVERY observed share must be null and the
        # denominator null. If the response carries a denominator while mixed, that is a contract
        # violation the client would also refuse.
        if ($w.mixedCurrencies -eq $true) {
          Add-Check -Id 'mixed-currency-suppressed' -Ok ($null -eq $w.observedValuedSubtotal) `
            -Detail "mixedCurrencies=true; observedValuedSubtotal=$(if ($null -eq $w.observedValuedSubtotal) { 'null (correct)' } else { "$($w.observedValuedSubtotal) - VIOLATION" })"
        } else {
          # Single currency: the displayed sum must be arithmetically consistent with the residual.
          $residualOk = $true
          if ($null -ne $w.displayedShareSumPct -and $null -ne $w.roundingResidualPct) {
            $expected = [Math]::Round([double]$w.displayedShareSumPct - 100, 2)
            $residualOk = ([Math]::Abs($expected - [double]$w.roundingResidualPct) -lt 0.005)
          }
          Add-Check -Id 'weights-residual-coherent' -Ok $residualOk `
            -Detail "displayedShareSum=$($w.displayedShareSumPct); residual=$($w.roundingResidualPct) (residual must equal sum-100 at 2 dp)"

          # Shares are of the VALUED subtotal. If anything is unvalued, they legitimately cannot
          # sum to 100 - so this is a disclosure, never a failure.
          $unvalued = if ($r.totals) { [int]$r.totals.unvaluedActive } else { 0 }
          Add-Check -Id 'weights-coverage-disclosed' -Ok $true -Mandatory $false `
            -Detail $(if ($unvalued -gt 0) { "unvaluedActive=$unvalued, so weights do NOT sum to 100% by design (valued-subtotal basis). State this in the note." } else { 'all active holdings valued; weights may sum to ~100%' })
        }
      }
      else {
        Add-Check -Id 'weights-present' -Ok $false -Detail 'no weights block on a 200 response - the merged build should emit one'
      }
    }
  }
}

# ---------------------------------------------------------------------------------------------
# Verdict
# ---------------------------------------------------------------------------------------------
$failed = @($checks | Where-Object { $_.mandatory -and -not $_.ok })
$warned = @($checks | Where-Object { -not $_.mandatory -and -not $_.ok })
$verdict = if ($failed.Count -gt 0) { 'FAIL' } elseif ($warned.Count -gt 0) { 'PASS WITH WARNINGS' } else { 'PASS' }

$closeDir = Join-Path $pkgRoot "CLOSE-$stamp"
if (Test-Path $pkgRoot) {
  if (-not (Test-Path $closeDir)) { New-Item -ItemType Directory -Path $closeDir -Force | Out-Null }
  ([pscustomobject]@{
    procedure = 'market-open-2026-12-13-close'
    executedAtUtc = $stamp
    spendsNothing = $true
    vendorRequestsMade = 0
    verifiedPackage = if ($readDir) { $readDir.FullName } else { $null }
    verdict = $verdict
    checks = $checks
  } | ConvertTo-Json -Depth 6) | Set-Content -Path (Join-Path $closeDir 'result.json') -Encoding UTF8
}

Write-Host ''
Write-Host '====================================================================='
Write-Host (" POST-RUN VERIFICATION: {0}" -f $verdict)
if ($failed.Count -gt 0) {
  foreach ($f in $failed) { Write-Host ("   FAIL {0}: {1}" -f $f.id, $f.detail) }
}
if ($warned.Count -gt 0) {
  Write-Host ' Warnings (complete these before filing):'
  foreach ($w in $warned) { Write-Host ("   - {0}: {1}" -f $w.id, $w.detail) }
}
Write-Host ''
Write-Host ' REMINDER: this verification is NOT acceptance. To close Q3 you must file RUN-NOTE.md.'
Write-Host ' A passing verification of a throttled run is still a valid, partial, recordable result.'
Write-Host '====================================================================='

switch ($verdict) {
  'PASS'               { exit 0 }
  'PASS WITH WARNINGS' { exit 0 }
  default              { exit 1 }
}
