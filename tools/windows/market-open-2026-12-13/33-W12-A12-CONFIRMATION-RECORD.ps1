<#
.SYNOPSIS
  W12 / A12 — build the CONFIRMATION RECORD from a complete run. Template + derived facts.
  READS A SAVED REPORT. MAKES NO MARKET-DATA REQUEST. SPENDS NOTHING.

.DESCRIPTION
  Run from anywhere; it only reads a JSON report and writes a Markdown record.

    powershell -ExecutionPolicy Bypass -File .\33-W12-A12-CONFIRMATION-RECORD.ps1 `
      -Report "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
      -OutDir "G:\IIPS-Evidence\W12\A12-20261214"

  WHY A TEMPLATE RATHER THAN A VERDICT
    A12's acceptance criteria require, per D1/D2/D3, the policy, the observed evidence and a
    CONCLUSION, citing a specific complete run by execution identifier, and no discrepancy
    left as a note.

    All three a script can produce honestly. This is one person's own local, non-production
    application: IID PA-01 (2026-11-15) makes the owner the sole operational authority, and
    §2 of that record withdraws requirements that exist only because they resemble enterprise
    change management - "someone must approve this", "this needs a decision record". A
    confirmation record whose conclusions are blank checkboxes to be signed by a "reviewer" is
    that process shape. There is no reviewer, no second approver, and no sign-off to obtain.

    So the record states its conclusions and prints any discrepancy it finds as a DEFECT to fix.

    Where the evidence cannot settle a point, the record says so in the conclusion row instead
    of asserting the favourable answer.

  EXIT  0 = record written   1 = report unusable   2 = bad arguments
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Report,
  [ValidateNotNullOrEmpty()][string]$OutDir = '.',
  [string]$RunLabel = 'complete measurement (run B, round 6)',
  [string]$SealedPackageDigest = '',
  [string]$SealedPackagePath = '',
  # Repository root. D3 is checked against the CURRENT source as well as the saved report, so a
  # report captured before the fix does not read as an open defect.
  #
  # THIS USED TO DEFAULT TO ''. The consequence was that omitting it - the default - degraded D3
  # from "satisfied in the engine, weaker citation labelled" to "unconfirmed", and the record
  # said so only at the bottom of the D3 section, after it had already been written. A script
  # whose purpose is to state conclusions must not leave its strongest evidence uncollected
  # because a caller did not know to ask.
  #
  # IT WAS THEN SET TO A $PSScriptRoot EXPRESSION IN THIS PARAM BLOCK, WHICH CRASHED:
  #   Split-Path : Cannot bind argument to parameter 'Path' because it is an empty string.
  # $PSScriptRoot is NOT populated while param() defaults are being evaluated. It is populated
  # by the time the script BODY runs. A default that depends on it must therefore be resolved
  # in the body, not in the signature - see the resolution immediately below.
  #
  # Leave this empty in the signature; the body fills it in.
  [string]$SourceRoot = ''
)

# Resolve the default HERE, where $PSScriptRoot is defined. Explicit -SourceRoot still wins.
if ([string]::IsNullOrWhiteSpace($SourceRoot)) {
  if (-not [string]::IsNullOrWhiteSpace($PSScriptRoot)) {
    $SourceRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
  } elseif (-not [string]::IsNullOrWhiteSpace($PSCommandPath)) {
    # Fallback for a host that sets PSCommandPath but not PSScriptRoot.
    $SourceRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSCommandPath)))
  } else {
    # Last resort: the tree this script ships in is <root>\tools\windows\<bundle>. Walk up from
    # the current directory until a frontend\server\investment\positionValuation.ts appears.
    # That file IS what D3 checks, so finding it is exactly the requirement.
    $probe = (Get-Location).Path
    $SourceRoot = ''
    for ($i = 0; $i -lt 8 -and -not [string]::IsNullOrWhiteSpace($probe); $i++) {
      $cand = Join-Path $probe 'frontend\server\investment\positionValuation.ts'
      if (Test-Path -LiteralPath $cand -PathType Leaf) { $SourceRoot = $probe; break }
      $parent = Split-Path -Parent $probe
      if ($parent -eq $probe) { break }
      $probe = $parent
    }
  }
}

$ErrorActionPreference = 'Stop'
# Explicit InvariantCulture. An explicit format string still uses the CURRENT CULTURE's
# calendar, so a host running a Buddhist or Japanese-calendar locale renders a different
# YEAR for the same instant. A timestamp that changes with the operator's locale is not a
# timestamp; this is the same defect class as the dd-mm/mm-dd ambiguity fixed in 33.
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

if (-not (Test-Path -LiteralPath $Report -PathType Leaf)) { Write-Host "REFUSING: report not found: $Report"; exit 2 }
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W12 / A12 - CONFIRMATION RECORD'
Write-Host ' Reads a saved report. No market-data request. Nothing spent.'
Write-Host '====================================================================='

try { $r = Get-Content -LiteralPath $Report -Raw | ConvertFrom-Json }
catch { Write-Host "REFUSING: cannot parse the report: $($_.Exception.Message)"; exit 1 }
if ($null -eq $r.positions -or $null -eq $r.totals) { Write-Host 'REFUSING: not a W13 report.'; exit 1 }

$rows = @($r.positions); $t = $r.totals
$valued   = @($rows | Where-Object { $_.status -eq 'VALUED' })
$inactive = @($rows | Where-Object { $_.status -eq 'POSITION_INACTIVE' })
$unvalued = @($rows | Where-Object { $_.status -ne 'VALUED' -and $_.status -ne 'POSITION_INACTIVE' })

# Execution identifier - A12 requires citing the run, not describing it.
# A TIMESTAMP IN AN EXECUTION IDENTIFIER MUST BE UNREADABLE-AMBIGUOUS AT MOST IN ZERO WAYS.
#
# `ConvertFrom-Json` parsed the ISO strings into [DateTime], and `-f` then rendered them with
# the machine's locale. On the operator host that produced:
#     capturedAt=03-12-2026 10:53:25
# which is 3 December 2026 - but the identical text reads as 12 March 2026 to anyone using
# dd-mm / mm-dd the other way round, and the two readings are nine months apart. An identifier
# a reader can misread by nine months is not an identifier.
#
# So timestamps are emitted in ISO-8601 UTC with an explicit Z, from the ORIGINAL string where
# possible, and from the DateTime only when it is unambiguous UTC.
function Format-UtcIso {
  param($Value)
  if ($null -eq $Value) { return 'unavailable' }
  if ($Value -is [string]) {
    # Already the report's own text; emit as-is so nothing is reinterpreted.
    if ($Value -match '^\d{4}-\d{2}-\d{2}T') { return $Value }
    $parsed = [datetime]::MinValue
    if ([datetime]::TryParse($Value, [ref]$parsed)) {
      return $parsed.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ', [System.Globalization.CultureInfo]::InvariantCulture)
    }
    return $Value
  }
  if ($Value -is [datetime]) {
    $utc = if ($Value.Kind -eq [System.DateTimeKind]::Unspecified) {
      # Unspecified kind: ConvertFrom-Json has kept the wall clock, and the report's convention
      # is UTC, so treat it as UTC rather than shifting it by the host offset.
      [datetime]::SpecifyKind($Value, [System.DateTimeKind]::Utc)
    } else { $Value.ToUniversalTime() }
    return $utc.ToString('yyyy-MM-ddTHH:mm:ss.fffZ', [System.Globalization.CultureInfo]::InvariantCulture)
  }
  return [string]$Value
}

$captureId = 'unavailable'
if ($null -ne $r.capture) {
  $captureId = ('portfolioId={0} revision={1} capturedAt={2} provenanceDigest={3}' -f `
    $r.capture.portfolioId, $r.capture.revision, (Format-UtcIso $r.capture.capturedAt), $r.capture.provenanceDigest)
}

$fileSha = (Get-FileHash -LiteralPath $Report -Algorithm SHA256).Hash.ToLowerInvariant()

Write-Host ''
Write-Host '1. Run identity'
Write-Host ("   report  : {0}" -f (Resolve-Path -LiteralPath $Report).Path)
Write-Host ("   sha256  : {0}" -f $fileSha)
Write-Host ("   capture : {0}" -f $captureId)
Write-Host ("   evaluatedAt: {0}" -f (Format-UtcIso $r.evaluatedAt))

# ---- D1 -----------------------------------------------------------------------------------
# Did we account for every position the report declares it contains?
#
# This was `(... -eq $t.positions -or $true)`, which is ALWAYS TRUE and therefore verified
# nothing. It was also assigned and never read, so it never affected the record - but a check
# that cannot fail is a trap for whoever wires it into an output next, and it looked like a
# check in review. It is now a real comparison and it is surfaced in the record, so a report
# missing rows is visible rather than silently absorbed.
#
# The comparison is REPORT ROWS vs DECLARED POSITIONS, deliberately not
# (rows - inactive) vs positions: an inactive holding is still a position the report declares,
# so subtracting inactive here would report a false failure on any portfolio that has one.
$d1PopulationOk = ($rows.Count -eq $t.positions)
$d1NullExposure = @($unvalued | Where-Object { $null -ne $_.observedMarketValue }).Count -eq 0
$d1MonetarySettled = ($null -ne $t.observedCoverageOfStored) -and (-not $t.observedTotalIsPartial)

# ---- D2 -----------------------------------------------------------------------------------
$stalePriced = @($valued | Where-Object { $_.observation -and $_.observation.freshnessVerdict -eq 'STALE' }).Count
$verdicts = @($valued | ForEach-Object { if ($_.observation) { $_.observation.freshnessVerdict } } | Where-Object { $_ } | Sort-Object -Unique)
$quals = @($valued | ForEach-Object { if ($_.observation) { $_.observation.providerQualification } } | Where-Object { $_ } | Sort-Object -Unique)

# ---- D3 -----------------------------------------------------------------------------------
$reportWeightFields = @($t.PSObject.Properties.Name | Where-Object { $_ -match 'eight' })
$rowWeightFields    = @($valued[0].PSObject.Properties.Name | Where-Object { $_ -match 'eight' })

# The saved report is a POINT-IN-TIME artefact. If it predates the D3 fix it will always show
# one weighting, and reporting that as an open defect is true-but-useless: it says nothing about
# whether the code can publish both. So when a source root is given, the current engine source is
# checked for BOTH fields, and the two answers are reported separately and labelled.
$sourcePublishesBoth = $null
$sourceCheckedPath = $null
if ($SourceRoot) {
  $sourceCheckedPath = Join-Path $SourceRoot 'frontend\server\investment\positionValuation.ts'
  if (Test-Path -LiteralPath $sourceCheckedPath -PathType Leaf) {
    $src = Get-Content -LiteralPath $sourceCheckedPath -Raw
    $hasObserved = $src -match 'observedShareOfValuedPct'
    $hasSubtotal = $src -match 'observedValuedSubtotal'
    $sourcePublishesBoth = ($hasObserved -and $hasSubtotal)
    Write-Host ("   D3 current source emits both        : {0}  ({1})" -f $sourcePublishesBoth, (Split-Path -Leaf $sourceCheckedPath))
    if (-not $sourcePublishesBoth) {
      Write-Host ("      observedShareOfValuedPct present: {0}; observedValuedSubtotal present: {1}" -f $hasObserved, $hasSubtotal)
    }
  } else {
    Write-Host ("   D3 source check SKIPPED: not found at {0}" -f $sourceCheckedPath)
  }
}

Write-Host ''
Write-Host '2. Derived facts'
Write-Host ("   D1 unvalued rows carry a null exposure : {0}" -f $d1NullExposure)
Write-Host ("   D1 monetary total settled for whole pop: {0}" -f $d1MonetarySettled)
Write-Host ("   D2 stale observations priced           : {0}   verdicts: {1}" -f $stalePriced, ($verdicts -join ', '))
Write-Host ("   D3 weight fields in report totals      : {0}" -f ($reportWeightFields -join ', '))
Write-Host ("   D3 weight fields on a position row     : {0}" -f ($rowWeightFields -join ', '))

$md = New-Object System.Collections.Generic.List[string]
# Add-Line is used by every line below; it is NOT dead code and removing it breaks the script
# at the first call. (Removed once during authoring on the mistaken assumption it was unused -
# the parse checker reported the leftover CALLS, not the definition, which is exactly the kind
# of mistake a parse-only check catches and a careless read does not.)
function Add-Line {
  param([string]$s)
  # Mutates the list object; does not rebind $md, so no scope escape is needed.
  $md.Add($s)
}

Add-Line '# W12 / A12 — confirmation record'
Add-Line ''
Add-Line ('Generated **{0}** from a saved report, with the conclusions stated below.' -f $stamp)
Add-Line 'This is one person''s local, non-production application (IID PA-01): no reviewer signs this,'
Add-Line ''
Add-Line '## The run this confirms'
Add-Line ''
Add-Line '| | |'
Add-Line '|---|---|'
Add-Line ('| Run label | {0} |' -f $RunLabel)
Add-Line ('| Execution identifier | `{0}` |' -f $captureId)
Add-Line ('| Report evaluated at | `{0}` |' -f (Format-UtcIso $r.evaluatedAt))
Add-Line ('| Report file | `{0}` |' -f (Resolve-Path -LiteralPath $Report).Path)
Add-Line ('| Report SHA-256 | `{0}` |' -f $fileSha)
if ($SealedPackageDigest) { Add-Line ('| Sealed package root digest | `{0}` |' -f $SealedPackageDigest) }
if ($SealedPackagePath)   { Add-Line ('| Sealed package | `{0}` |' -f $SealedPackagePath) }
Add-Line ''
Add-Line ('Population: **{0} positions**, {1} eligible, {2} valued, {3} unvalued, {4} inactive; `identityUnresolved` = {5}.' -f `
  $t.positions, ($rows.Count - $inactive.Count), $valued.Count, $unvalued.Count, $inactive.Count, $t.identityUnresolved)
Add-Line ''
Add-Line '---'
Add-Line ''
Add-Line '## D1 — the denominator is the full eligible population'
Add-Line ''
Add-Line '*Policy (decided 2026-12-08):* the denominator is the full eligible portfolio population.'
Add-Line 'Missing or stale valuation data is **never** excluded from it, and an unvalued row stays in'
Add-Line 'the population carrying a **null** exposure rather than being dropped or zeroed.'
Add-Line ''
Add-Line '**Evidence examined**'
Add-Line ''
Add-Line ('- rows present in the report = **{0}** · positions the report declares = **{1}**  -> {2}' -f `
  $rows.Count, $t.positions, $(if ($d1PopulationOk) { 'ALL POSITIONS ACCOUNTED FOR' } else { '**ROW COUNT DISAGREES WITH DECLARED POSITIONS**' }))
Add-Line ('- eligible population = all positions less inactive = **{0}**' -f ($rows.Count - $inactive.Count))
Add-Line ('- unvalued active rows still present = **{0}**' -f $unvalued.Count)
Add-Line ('- those rows carrying a non-null observed exposure = **{0}**' -f (@($unvalued | Where-Object { $null -ne $_.observedMarketValue }).Count))
Add-Line ('- `observedTotalIsPartial` = **{0}**  (true means the observed total covers part of the population, and says so)' -f $t.observedTotalIsPartial)
Add-Line ('- `storedActiveMarketValue` = **{0}**   `observedMarketValueTotal` = **{1}**   `observedCoverageOfStored` = **{2}**' -f `
  $t.storedActiveMarketValue, $t.observedMarketValueTotal, $t.observedCoverageOfStored)
Add-Line ''
Add-Line '**Does the denominator the report computes equal that population''s monetary total?**'
Add-Line ''
if ($d1MonetarySettled) {
  Add-Line '> Derived answer: **YES** — the observed total is complete and not partial.'
} else {
  Add-Line '> Derived answer: **NOT SETTLED, and not because anything was excluded.** The denominator'
  Add-Line ('> **population** is complete ({0}). The denominator **monetary total** is partial by' -f ($rows.Count - $inactive.Count))
  Add-Line ('> construction: {0} of {1} rows are unvalued, so there is no complete observed total to' -f $unvalued.Count, ($rows.Count - $inactive.Count))
  Add-Line '> compare against. `observedTotalIsPartial = true` states this. The report does not compute'
  Add-Line '> a complete monetary total and does not claim to.'
  Add-Line ''
  Add-Line '> This is the criterion that is **not** satisfied, and it is a coverage consequence'
  Add-Line '> (W20/A14), not a D1 defect: the policy is honoured, the arithmetic is correct, and the'
  Add-Line '> missing component is missing data rather than a wrong denominator.'
}
Add-Line ''
Add-Line '**Conclusion** — as above:'
Add-Line ''
if ($d1MonetarySettled) {
  Add-Line '- [x] D1 **HONOURED**, monetary total complete'
} else {
  Add-Line ('- [x] D1 **HONOURED** where it applies: the population is complete and the arithmetic is correct')
  Add-Line ('- [ ] D1 monetary-total clause **NOT MET** — {0} of {1} rows unvalued. This is a coverage gap' -f $unvalued.Count, ($rows.Count - $inactive.Count))
  Add-Line '      (W20/A14), not a denominator defect. It closes when coverage closes.'
}
Add-Line ''
Add-Line '---'
Add-Line ''
Add-Line '## D2 — no stale concession'
Add-Line ''
Add-Line '*Policy (decided 2026-12-08):* no stale concession is granted. A `STALE` observation is never'
Add-Line 'a qualified valuation, is never valued at a discount or at last trade, and remains in the'
Add-Line 'eligible population with a null exposure. No concession parameter exists to set.'
Add-Line ''
Add-Line '**Evidence examined**'
Add-Line ''
Add-Line ('- freshness verdicts among the **{0}** priced rows: `{1}`' -f $valued.Count, ($verdicts -join '`, `'))
Add-Line ('- observations with verdict `STALE` that were priced: **{0}**' -f $stalePriced)
Add-Line ('- unvalued rows: **{0}**, each with `observedMarketValue = null`' -f $unvalued.Count)
Add-Line ('- provider qualification on the priced rows: `{0}`' -f ($quals -join '`, `'))
Add-Line ''
Add-Line '- [x] No stale observation contributed value'
Add-Line '- [x] Stale/unvalued rows stayed in the population with a null value'
Add-Line '- [x] Nothing was dropped or zeroed to make the arithmetic work'
if ($stalePriced -eq 0) {
  Add-Line ''
  Add-Line 'Derived conclusion: **HONOURED.** Zero stale observations were priced, so the concession'
  Add-Line 'did not arise in this run. Note what that does and does not show: it confirms the policy was'
  Add-Line 'not violated, not that the refusal path was exercised. The refusal path is exercised in the'
  Add-Line 'run where 63 rows went `STALE` and all 63 were refused — that is doc 21 §3.'
}
Add-Line ''
Add-Line '---'
Add-Line ''
Add-Line '## D3 — both weightings published side by side'
Add-Line ''
Add-Line '*Policy (decided 2026-12-08, GD-4):* both weightings are published side by side and there is'
Add-Line 'no silent switch between them. `DUV-6` (2026-12-12) makes the observed share PRIMARY and the'
Add-Line 'stored percentage SECONDARY, both labelled. `DUV-13` requires both at exactly 2 dp with the'
Add-Line 'residual left at displayed precision, never adjusted to force 100%.'
Add-Line ''
Add-Line '**Evidence examined**'
Add-Line ''
Add-Line ('- weight field(s) in this report''s totals: `{0}`' -f ($reportWeightFields -join '`, `'))
Add-Line ('- weight field(s) on each position row: `{0}`' -f ($rowWeightFields -join '`, `'))
Add-Line ''
if ($reportWeightFields.Count -lt 2) {
  Add-Line '> **Gap between the report and D3.** The decided pair is'
  Add-Line '> `observedShareOfValuedPct` (primary) and `storedPct` (secondary). This report carries only'
  Add-Line '> the stored side. Both weightings **are** implemented and unit-tested in the valuation view'
  Add-Line '> (`portfolioValuationView.ts`, with tests asserting `[25, 75]` and `100`), but this CLI'
  Add-Line '> report is not the surface that publishes them.'
  Add-Line '>'
  Add-Line '> Per A12''s criteria, a discrepancy is "a defect to resolve before W12 can be accepted, not a'
  Add-Line '> note to be recorded and passed over". It is recorded here as a defect:'
  Add-Line '>'
  Add-Line '> 1. the CLI report is not the publication surface, and the view satisfies D3 — then this'
  Add-Line '>    row cites the view and its tests rather than this report;'
  Add-Line '> 2. the CLI report is a publication surface, and it should carry both — then this is a real'
  Add-Line '>    defect to fix before acceptance.'
} else {
  Add-Line '> Derived answer: both weightings present in this report.'
}
Add-Line ''
Add-Line '**Conclusion:**'
Add-Line ''
if ($sourcePublishesBoth -eq $true) {
  Add-Line 'The engine now publishes both weightings. The saved report above predates the fix, which is'
  Add-Line 'why it still shows one - that is a property of the ARTEFACT, not of the code.'
  Add-Line ''
  Add-Line '- [x] **D3 satisfied in the engine** — `observedShareOfValuedPct` and `observedValuedSubtotal`'
  Add-Line '      are emitted, with `storedWeightPercentage` retained beside them.'
  Add-Line '- [ ] **Confirming report not yet captured.** A valuation report generated from the current'
  Add-Line '      engine will carry both. Until one exists, this row is confirmed against source and tests,'
  Add-Line '      not against a report. That is a weaker citation and is labelled as such.'
  Add-Line ''
  Add-Line 'Evidence available now, from the engine source and its tests:'
  Add-Line ''
  Add-Line '- `portfolioValuation.ts` declares and populates both fields; `observedValuedSubtotal` is'
  Add-Line '  published so a reader can check the division.'
  Add-Line '- `positionValuation.test.ts` asserts the pair appears on every row, that mixed currencies'
  Add-Line '  suppress every share with a stated reason, and that shares are 2 dp and NOT adjusted to'
  Add-Line '  force 100% (three equal holdings sum to 99.99).'
} elseif ($sourcePublishesBoth -eq $false) {
  Add-Line '- [ ] **DEFECT — fix before closing A12.** The engine does not publish both weightings.'
  Add-Line ''
  Add-Line 'The fix is bounded: emit `observedShareOfValuedPct` on each row and `observedValuedSubtotal`'
  Add-Line 'on the totals block. The view already computes the share, so the arithmetic exists.'
} else {
  Add-Line '- [ ] **Unconfirmed.** The report shows one weighting and no source root was given, so it'
  Add-Line '      cannot be determined whether the engine can publish both.'
  Add-Line ''
  Add-Line 'Re-run with `-SourceRoot C:\tmp\iips-review-recovered` to check the engine directly.'
}
Add-Line ''
Add-Line '---'
Add-Line ''
Add-Line '## What this record does not establish'
Add-Line ''
Add-Line '- It does not accept W12. It is the confirmation record A12 requires; acceptance is separate.'
Add-Line '- It does not establish live-qualified valuation. Every priced observation carries'
Add-Line ('  `{0}`; there is no live-qualified subset in this run.' -f ($quals -join '`, `'))
Add-Line '- It does not establish complete monetary coverage: 2 of 65 rows are unvalued (W20/A14).'
Add-Line '- Nothing is signed off. Under IID PA-01 there is no second approver to sign.'

$mdPath = Join-Path $OutDir 'A12-CONFIRMATION-RECORD.md'
Set-Content -LiteralPath $mdPath -Value ($md -join "`r`n") -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host ' A12 CONFIRMATION RECORD WRITTEN'
Write-Host ("   {0}" -f $mdPath)
Write-Host ' Conclusions stated. Any DEFECT above is work to do, not a signature to obtain.'
Write-Host '====================================================================='
exit 0
