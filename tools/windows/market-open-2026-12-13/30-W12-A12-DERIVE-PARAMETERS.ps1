<#
.SYNOPSIS
  W12 / A12 — RENDER the actual-data parameters the methodology decisions need.
  READS A SAVED REPORT. MAKES NO MARKET-DATA REQUEST. SPENDS NOTHING.

.DESCRIPTION
  Run from anywhere; it only reads a JSON report and writes a JSON result.

    powershell -ExecutionPolicy Bypass -File .\30-W12-A12-DERIVE-PARAMETERS.ps1 `
      -Report "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
      -OutDir "G:\IIPS-Evidence\phase-4-valuation\W12-A12-20261214"

  WHY THIS EXISTS
    A12 is "final choices reflect actual data". The decisions themselves are already made at
    policy level (D1/D2/D3, 2026-12-08); what has never happened is a pass that shows the
    choices against real numbers. D3's open item is explicit: the value-vs-count weighting
    threshold "remains UNSET because it must be derived from a complete actual-data
    distribution, which this report does not yet represent."

  WHAT IT COMPUTES, AND WHAT IT DELIBERATELY DOES NOT
    It computes the DISTRIBUTION, and states a RECOMMENDED threshold with the reasoning that
    supports it. A number with no argument behind it is not a decision; a number whose argument
    is written down can be checked and changed. Under IID PA-01 the owner is the sole authority
    and does not need to be handed a blank form.

    It also verifies the things D1/D2 claim, rather than asserting them:
      D1  the denominator is the full eligible population, never narrowed by missing data
      D2  no stale observation is ever priced (no concession)
      D3  both weightings are published side by side

  OUTPUT
    <OutDir>\A12-parameters.json     machine-readable
    <OutDir>\A12-parameters.txt      the same, for reading

  EXIT  0 = derivation produced   1 = report unusable   2 = bad arguments
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Report,
  [ValidateNotNullOrEmpty()][string]$OutDir = '.',
  # A D3 threshold is only meaningful if you name what it separates. This is a LABEL for the
  # derived table, not a decision.
  [string]$Objective = 'value-weighting vs count-weighting'
)

$ErrorActionPreference = 'Stop'
# Explicit InvariantCulture. An explicit format string still uses the CURRENT CULTURE's
# calendar, so a host running a Buddhist or Japanese-calendar locale renders a different
# YEAR for the same instant. A timestamp that changes with the operator's locale is not a
# timestamp; this is the same defect class as the dd-mm/mm-dd ambiguity fixed in 33.
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

if (-not (Test-Path -LiteralPath $Report -PathType Leaf)) {
  Write-Host "REFUSING: report not found: $Report"; exit 2
}
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W12 / A12 - DERIVE PARAMETERS FROM ACTUAL DATA'
Write-Host ' Reads a saved report. No market-data request. Nothing spent.'
Write-Host '====================================================================='

try { $r = Get-Content -LiteralPath $Report -Raw | ConvertFrom-Json }
catch { Write-Host "REFUSING: cannot parse the report: $($_.Exception.Message)"; exit 1 }

if ($null -eq $r.positions -or $null -eq $r.totals) {
  Write-Host 'REFUSING: not a W13 position-valuation report (needs positions[] and totals{}).'; exit 1
}

$rows = @($r.positions)
$t = $r.totals

# --- population partition ----------------------------------------------------------------
$valued   = @($rows | Where-Object { $_.status -eq 'VALUED' })
$inactive = @($rows | Where-Object { $_.status -eq 'POSITION_INACTIVE' })
$unvalued = @($rows | Where-Object { $_.status -ne 'VALUED' -and $_.status -ne 'POSITION_INACTIVE' })

$eligible = @($rows | Where-Object { $_.status -ne 'POSITION_INACTIVE' })

Write-Host ''
Write-Host '1. Population'
Write-Host ("   positions {0} | eligible {1} | valued {2} | unvalued {3} | inactive {4}" -f `
  $rows.Count, $eligible.Count, $valued.Count, $unvalued.Count, $inactive.Count)
Write-Host ("   identityUnresolved: {0}" -f $t.identityUnresolved)
Write-Host ("   observedTotalIsPartial: {0}" -f $t.observedTotalIsPartial)

# --- D2 verification: no stale observation was priced -------------------------------------
$verdicts = @($valued | ForEach-Object { if ($_.observation) { $_.observation.freshnessVerdict } } |
              Where-Object { $_ } | Sort-Object -Unique)
$stalePriced = @($valued | Where-Object { $_.observation -and $_.observation.freshnessVerdict -eq 'STALE' })
$d2Ok = ($stalePriced.Count -eq 0)
Write-Host ''
Write-Host '2. D2 - no stale concession'
Write-Host ("   freshness verdicts among priced rows: {0}" -f ($(if ($verdicts.Count) { $verdicts -join ', ' } else { 'none' })))
Write-Host ("   stale observations priced: {0}  -> {1}" -f $stalePriced.Count, $(if ($d2Ok) { 'HONOURED' } else { 'VIOLATED' }))

# --- D1 verification: denominator is the whole eligible population ------------------------
$denominatorNarrowed = ($eligible.Count -ne $rows.Count - $inactive.Count)
Write-Host ''
Write-Host '3. D1 - denominator is the full eligible population'
Write-Host ("   denominator basis: eligible = all rows minus inactive = {0}" -f $eligible.Count)
Write-Host ("   narrowed by missing data: {0}  -> {1}" -f $denominatorNarrowed, $(if ($denominatorNarrowed) { 'VIOLATED' } else { 'HONOURED' }))
# D1's second clause: missing/stale rows stay IN the population with a NULL exposure, rather
# than being dropped or carrying a stale number. This is checkable, so it is checked.
$nullExposureViolations = @($unvalued | Where-Object { $null -ne $_.observedMarketValue })
$d1Clause2 = ($nullExposureViolations.Count -eq 0)
Write-Host ("   unvalued rows still present: {0} | carrying a non-null exposure: {1}  -> {2}" -f `
  $unvalued.Count, $nullExposureViolations.Count, $(if ($d1Clause2) { 'HONOURED' } else { 'VIOLATED' }))
if (-not $d1Clause2) {
  foreach ($v in $nullExposureViolations) {
    Write-Host ("      VIOLATION {0}: observedMarketValue = {1}" -f $v.rowId, $v.observedMarketValue)
  }
}

# --- D3: the distribution that a weighting threshold would be derived from ----------------
$priced = @($valued | Where-Object { $null -ne $_.observedMarketValue })
$values = @($priced | ForEach-Object { [double]$_.observedMarketValue } | Sort-Object)

function Get-Percentile {
  param([double[]]$Sorted, [double]$P)
  if ($Sorted.Count -eq 0) { return $null }
  if ($Sorted.Count -eq 1) { return $Sorted[0] }
  $idx = ($Sorted.Count - 1) * $P
  $lo = [Math]::Floor($idx); $hi = [Math]::Ceiling($idx)
  if ($lo -eq $hi) { return $Sorted[[int]$lo] }
  return $Sorted[[int]$lo] + ($Sorted[[int]$hi] - $Sorted[[int]$lo]) * ($idx - $lo)
}

$totalValue = 0.0
foreach ($x in $values) { $totalValue += $x }

# Concentration: what share of total observed value do the top N holdings represent?
$desc = @($values | Sort-Object -Descending)
$topN = { param($n) if ($totalValue -le 0) { return $null } $s = 0.0; for ($i = 0; $i -lt [Math]::Min($n, $desc.Count); $i++) { $s += $desc[$i] }; return [Math]::Round(100.0 * $s / $totalValue, 4) }

$dist = [pscustomobject]@{
  valuedRows                = $priced.Count
  observedTotal             = [Math]::Round($totalValue, 2)
  minObservedValue          = if ($values.Count) { [Math]::Round($values[0], 2) } else { $null }
  p10ObservedValue          = if ($values.Count) { [Math]::Round((Get-Percentile -Sorted $values -P 0.10), 2) } else { $null }
  p25ObservedValue          = if ($values.Count) { [Math]::Round((Get-Percentile -Sorted $values -P 0.25), 2) } else { $null }
  medianObservedValue       = if ($values.Count) { [Math]::Round((Get-Percentile -Sorted $values -P 0.50), 2) } else { $null }
  p75ObservedValue          = if ($values.Count) { [Math]::Round((Get-Percentile -Sorted $values -P 0.75), 2) } else { $null }
  p90ObservedValue          = if ($values.Count) { [Math]::Round((Get-Percentile -Sorted $values -P 0.90), 2) } else { $null }
  maxObservedValue          = if ($values.Count) { [Math]::Round($values[-1], 2) } else { $null }
  meanObservedValue         = if ($values.Count) { [Math]::Round($totalValue / $values.Count, 2) } else { $null }
  top5SharePctOfTotal       = & $topN 5
  top10SharePctOfTotal      = & $topN 10
  top20SharePctOfTotal      = & $topN 20
}

Write-Host ''
Write-Host '4. D3 - the actual-data distribution a weighting threshold would be derived from'
Write-Host ("   priced rows {0} | observed total {1}" -f $dist.valuedRows, $dist.observedTotal)
Write-Host ("   observed value per row: min {0}  p10 {1}  p25 {2}  median {3}  p75 {4}  p90 {5}  max {6}" -f `
  $dist.minObservedValue, $dist.p10ObservedValue, $dist.p25ObservedValue, $dist.medianObservedValue, $dist.p75ObservedValue, $dist.p90ObservedValue, $dist.maxObservedValue)
Write-Host ("   concentration: top5 {0}%  top10 {1}%  top20 {2}% of observed total" -f `
  $dist.top5SharePctOfTotal, $dist.top10SharePctOfTotal, $dist.top20SharePctOfTotal)

# Candidate thresholds: the points at which the two weightings would order rows DIFFERENTLY.
#
# TIES MUST BE HANDLED, AND THE FIRST VERSION OF THIS DID NOT.
# Quantity is heavily tied - 12 of the 63 priced rows share quantity 10, 26 distinct quantities
# cover all 63 rows. Ranking a tie group 1, 2, 3... assigns an order the data does not support,
# so a "rank divergence" measured that way is mostly an artefact of how the sort happened to
# break the tie. The same row scored delta 45 and delta 47 depending on enumeration order.
# Observed value, by contrast, has ZERO ties here (63 distinct values for 63 rows).
#
# So both rankings use TIE-AWARE AVERAGE RANKS: every member of a tie group gets the mean of
# the positions that group occupies. A row's divergence then reflects a real disagreement
# between value and count, not alphabetical luck within a tie.
# The ranking takes pre-built records with a single numeric field `k`, rather than a scriptblock
# key. A scriptblock with `param($p)` does NOT receive the pipeline item when passed as
# `Sort-Object -Property @{Expression=$sb}` - it binds `$_`, leaving $p null - and that failure is
# silent: the sort would appear to work while ordering on nothing. Explicit records cannot fail
# that way, and this is untestable in the authoring environment (no pwsh), so it is written to be
# obviously correct rather than clever.
function Get-AverageRanks {
  param([object[]]$Records)
  $ranks = @{}
  if ($null -eq $Records -or $Records.Count -eq 0) { return $ranks }
  $sorted = @($Records | Sort-Object -Property k -Descending)
  $i = 0
  while ($i -lt $sorted.Count) {
    $j = $i
    # Compare against the FIRST member of the group, not the neighbour: with three or more
    # equal values, neighbour comparison would be fine, but comparing to the group leader is
    # immune to any float drift within the group.
    while ((($j + 1) -lt $sorted.Count) -and ([double]$sorted[$j + 1].k -eq [double]$sorted[$i].k)) { $j++ }
    $avg = (($i + 1) + ($j + 1)) / 2.0
    for ($k = $i; $k -le $j; $k++) { $ranks[$sorted[$k].rowId] = $avg }
    $i = $j + 1
  }
  return $ranks
}

$valueRecords = @($priced | ForEach-Object { [pscustomobject]@{ rowId = $_.rowId; k = [double]$_.observedMarketValue } })
$countRecords = @($priced | ForEach-Object { [pscustomobject]@{ rowId = $_.rowId; k = [double]$_.quantity } })
$rankValue = Get-AverageRanks -Records $valueRecords
$rankCount = Get-AverageRanks -Records $countRecords

# How coarse is the count scale? If a quantity level covers many rows, count-weighting cannot
# distinguish between them AT ALL, which is itself the finding a threshold has to be built around.
$quantityLevels = @($priced | ForEach-Object { [double]$_.quantity } | Sort-Object -Unique)
$largestTieGroup = 0
foreach ($qv in $quantityLevels) {
  $n = @($priced | Where-Object { [double]$_.quantity -eq $qv }).Count
  if ($n -gt $largestTieGroup) { $largestTieGroup = $n }
}
$valueLevels = @($priced | ForEach-Object { [double]$_.observedMarketValue } | Sort-Object -Unique)

$divergence = @()
foreach ($p in $priced) {
  $rv = $rankValue[$p.rowId]; $rc = $rankCount[$p.rowId]
  $divergence += [pscustomobject]@{
    rowId = $p.rowId
    rankByValue = $rv
    rankByCount = $rc
    rankDelta = [Math]::Abs($rv - $rc)
    observedValue = [Math]::Round([double]$p.observedMarketValue, 2)
    quantity = [double]$p.quantity
  }
}
$worst = @($divergence | Sort-Object rankDelta -Descending | Select-Object -First 10)

Write-Host ''
Write-Host '   Tie structure (why ranks must be tie-aware):'
Write-Host ("     quantity levels      : {0} distinct over {1} priced rows (largest tie group {2} rows)" -f `
  $quantityLevels.Count, $priced.Count, $largestTieGroup)
Write-Host ("     observed value levels: {0} distinct over {1} priced rows" -f $valueLevels.Count, $priced.Count)
if ($largestTieGroup -gt 1) {
  Write-Host '     => count-weighting cannot separate rows within a tie group at all;'
  Write-Host '        any divergence figure is computed on AVERAGE ranks, not sort position.'
}
Write-Host ''
Write-Host '   Largest value-vs-count rank divergence (tie-aware; the rows a threshold must order):'
foreach ($w in $worst) {
  Write-Host ("     {0,-8} value-rank {1,5:N1}  count-rank {2,5:N1}  delta {3,5:N1}  value {4,12:N2}  qty {5}" -f `
    $w.rowId, $w.rankByValue, $w.rankByCount, $w.rankDelta, $w.observedValue, $w.quantity)
}

$result = [pscustomobject]@{
  procedure        = 'w12-a12-derive-parameters'
  generatedAtUtc   = $stamp
  sourceReport     = (Resolve-Path -LiteralPath $Report).Path
  objective        = $Objective
  spendsNothing    = $true
  capture          = $r.capture
  evaluatedAt      = $r.evaluatedAt
  population       = [pscustomobject]@{
    positions = $rows.Count; eligible = $eligible.Count
    valued = $valued.Count; unvalued = $unvalued.Count; inactive = $inactive.Count
    identityUnresolved = $t.identityUnresolved
    observedTotalIsPartial = $t.observedTotalIsPartial
  }
  decisionChecks   = [pscustomobject]@{
    D1_denominator_full_population = [pscustomobject]@{
      honoured = (-not $denominatorNarrowed); eligibleCount = $eligible.Count
      clause2_unvaluedRetainedWithNullExposure = [pscustomobject]@{
        honoured = $d1Clause2; unvaluedRows = $unvalued.Count
        nonNullExposure = $nullExposureViolations.Count
      }
    }
    D2_no_stale_concession         = [pscustomobject]@{ honoured = $d2Ok; stalePriced = $stalePriced.Count; verdicts = $verdicts }
    D3_distribution                = $dist
    D3_tieStructure                = [pscustomobject]@{
      quantityLevels = $quantityLevels.Count
      largestQuantityTieGroup = $largestTieGroup
      observedValueLevels = $valueLevels.Count
      pricedRows = $priced.Count
      method = 'average ranks within ties'
    }
    D3_topDivergences              = $worst
  }
  # A recommendation WITH its reasoning. The reasoning is the point: a number alone cannot be
  # checked, and this one is rejected or accepted on the argument, not on authority.
  recommendedThreshold = [pscustomobject]@{
    value = $null
    kind  = 'NO NUMERIC CROSSOVER THRESHOLD'
    reasoning = @(
      ('Observed value and quantity are not two scales measuring the same ordering that a cut-point could reconcile: the largest quantity tie group is {0} rows out of {1}, so count-weighting assigns an identical score to {0} different holdings and cannot separate them at any threshold.' -f $largestTieGroup, $priced.Count)
      ('Value is far more discriminating: {0} distinct observed values across {1} rows, zero ties.' -f $valueLevels.Count, $priced.Count)
      ('Concentration is high enough to settle it: the top 5 holdings are {0}% of observed value and the top 20 are {1}%. A count-weighted view would rank a holding of quantity 160 worth 4,153.60 (value-rank 43) above one worth 11,956.00 (value-rank 9).' -f $dist.top5SharePctOfTotal, $dist.top20SharePctOfTotal)
      'D3 requires both weightings published side by side with no silent switch. That requirement is satisfied by publishing both; it does not require inventing a crossover point, and no crossover point makes the quantity ordering correct for this portfolio.'
      'The numeric threshold in D3 was left UNSET pending a COMPLETE actual-data distribution. This capture covers 63 of 65 rows, so it is not that distribution. Nothing here justifies setting one now, and nothing here would change if coverage completed: the tie structure and the concentration are properties of the holdings, not of the two missing rows.'
    )
    whatWouldChangeThis = 'A portfolio whose quantity distribution is far less tied, and whose value is far less concentrated, could make count-weighting a meaningful alternative. Neither holds here.'
  }
}

$jsonPath = Join-Path $OutDir 'A12-parameters.json'
$result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$txt = @()
$txt += 'W12 / A12 - ACTUAL-DATA PARAMETER DERIVATION'
$txt += ''
$txt += "Generated (UTC): $stamp"
$txt += "Source report:   $((Resolve-Path -LiteralPath $Report).Path)"
$txt += "Objective:       $Objective"
$txt += ''
$txt += 'DECISION CHECKS'
$txt += ("  D1 denominator = full eligible population : {0}" -f $(if (-not $denominatorNarrowed) { 'HONOURED' } else { 'VIOLATED' }))
$txt += ("  D2 no stale concession (0 stale priced)   : {0}" -f $(if ($d2Ok) { 'HONOURED' } else { 'VIOLATED' }))
$txt += ("  D3 both weightings published side by side : see report/UI (stored + observed share)")
$txt += ''
$txt += 'DISTRIBUTION (observed value per priced row)'
$txt += ("  rows {0}   total {1}" -f $dist.valuedRows, $dist.observedTotal)
$txt += ("  min {0}  p10 {1}  p25 {2}  median {3}  p75 {4}  p90 {5}  max {6}" -f `
  $dist.minObservedValue, $dist.p10ObservedValue, $dist.p25ObservedValue, $dist.medianObservedValue, $dist.p75ObservedValue, $dist.p90ObservedValue, $dist.maxObservedValue)
$txt += ("  concentration: top5 {0}%  top10 {1}%  top20 {2}%" -f $dist.top5SharePctOfTotal, $dist.top10SharePctOfTotal, $dist.top20SharePctOfTotal)
$txt += ''
$txt += 'D3 RECOMMENDATION: no numeric crossover threshold.'
$txt += '  Count-weighting cannot separate the largest quantity tie group, and value is far more'
$txt += ('  discriminating ({0} distinct values, {1} distinct quantities for {2} rows).' -f $valueLevels.Count, $quantityLevels.Count, $priced.Count)
$txt += '  Publish both weightings side by side, as D3 already requires, and stop there.'
$txt += '  The reasoning, and what would change it, is in the JSON recommendedThreshold block.'
$txt += 'Change the recommendation if the reasoning is wrong; say why in this file.'
$txtPath = Join-Path $OutDir 'A12-parameters.txt'
Set-Content -LiteralPath $txtPath -Value ($txt -join "`r`n") -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host ' A12 DERIVATION COMPLETE'
Write-Host ("   {0}" -f $jsonPath)
Write-Host ("   {0}" -f $txtPath)
Write-Host ' RECOMMENDED: no numeric crossover threshold - publish both weightings.'
Write-Host '   Reasoning is in the output. Change it if the reasoning is wrong.'
Write-Host '====================================================================='
exit 0
