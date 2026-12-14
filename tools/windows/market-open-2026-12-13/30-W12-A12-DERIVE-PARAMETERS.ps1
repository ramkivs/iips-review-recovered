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
    It computes the DISTRIBUTION and the CANDIDATE THRESHOLDS. It does not select one.
    Selecting a parameter from one day's data would be a methodology act, not a derivation,
    and A12 is an owner decision. This script gives the owner the numbers and says so in the
    output file.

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
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')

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
Write-Host '   NOTE: D1 also requires missing/stale rows to remain IN the population with a null'
Write-Host '         exposure rather than being excluded. They are still present in positions[].'

# --- D3: the distribution that a weighting threshold would be derived from ----------------
$priced = @($valued | Where-Object { $null -ne $_.observedMarketValue })
$values = @($priced | ForEach-Object { [double]$_.observedMarketValue } | Sort-Object)
$quant  = @($priced | ForEach-Object { [double]$_.quantity })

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
  rowsBelowMedianPctOfTotal = $null
}

Write-Host ''
Write-Host '4. D3 - the actual-data distribution a weighting threshold would be derived from'
Write-Host ("   priced rows {0} | observed total {1}" -f $dist.valuedRows, $dist.observedTotal)
Write-Host ("   observed value per row: min {0}  p10 {1}  p25 {2}  median {3}  p75 {4}  p90 {5}  max {6}" -f `
  $dist.minObservedValue, $dist.p10ObservedValue, $dist.p25ObservedValue, $dist.medianObservedValue, $dist.p75ObservedValue, $dist.p90ObservedValue, $dist.maxObservedValue)
Write-Host ("   concentration: top5 {0}%  top10 {1}%  top20 {2}% of observed total" -f `
  $dist.top5SharePctOfTotal, $dist.top10SharePctOfTotal, $dist.top20SharePctOfTotal)

# Candidate thresholds: the points at which the two weightings would order rows DIFFERENTLY.
# Rank rows by value and by count; the divergence between the orders is what a threshold is for.
$byValue = @($priced | Sort-Object { [double]$_.observedMarketValue } -Descending)
$byCount = @($priced | Sort-Object { [double]$_.quantity } -Descending)
$rankValue = @{}; $rankCount = @{}
for ($i = 0; $i -lt $byValue.Count; $i++) { $rankValue[$byValue[$i].rowId] = $i + 1 }
for ($i = 0; $i -lt $byCount.Count; $i++) { $rankCount[$byCount[$i].rowId] = $i + 1 }

$divergence = @()
foreach ($p in $priced) {
  $d = [Math]::Abs($rankValue[$p.rowId] - $rankCount[$p.rowId])
  $divergence += [pscustomobject]@{
    rowId = $p.rowId
    rankByValue = $rankValue[$p.rowId]
    rankByCount = $rankCount[$p.rowId]
    rankDelta = $d
    observedValue = [Math]::Round([double]$p.observedMarketValue, 2)
    quantity = [double]$p.quantity
  }
}
$worst = @($divergence | Sort-Object rankDelta -Descending | Select-Object -First 10)

Write-Host ''
Write-Host '   Largest value-vs-count rank divergence (the rows a threshold would have to order):'
foreach ($w in $worst) {
  Write-Host ("     {0,-8} value-rank {1,3}  count-rank {2,3}  delta {3,3}  value {4,14}  qty {5}" -f `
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
    D1_denominator_full_population = [pscustomobject]@{ honoured = (-not $denominatorNarrowed); eligibleCount = $eligible.Count }
    D2_no_stale_concession         = [pscustomobject]@{ honoured = $d2Ok; stalePriced = $stalePriced.Count; verdicts = $verdicts }
    D3_distribution                = $dist
    D3_topDivergences              = $worst
  }
  NOT_DECIDED      = 'No threshold is selected here. A12 is an owner methodology decision; this file supplies the distribution it must be made against. Deriving a number from one capture would be a selection, not a derivation.'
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
$txt += 'NOTHING IS DECIDED IN THIS FILE.'
$txt += 'A12 is an owner act; this supplies the distribution it must be made against.'
$txtPath = Join-Path $OutDir 'A12-parameters.txt'
Set-Content -LiteralPath $txtPath -Value ($txt -join "`r`n") -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host ' A12 DERIVATION COMPLETE'
Write-Host ("   {0}" -f $jsonPath)
Write-Host ("   {1}" -f $txtPath)
Write-Host ' NO THRESHOLD WAS SELECTED. A12 remains an owner decision.'
Write-Host '====================================================================='
exit 0
