<#
.SYNOPSIS
  Repeatable, fail-safe Windows PowerShell refresh and verification script for the
  local IIPS investment fundamentals dataset (IIPS_INVESTMENT_FUNDAMENTALS_V5).

.DESCRIPTION
  1. Optionally fast-forwards `main` from `origin`.
  2. Reads exact constituent `inputs[]` and expected `datasetVersion` from the
     pack's `runs\candidate-manifest.json` (verifying count matches manifest).
  3. Runs `ingest.ts` into a fresh sibling staging directory (never mutates live).
  4. Verifies the built `datasetVersion` matches `candidate-manifest.json` verbatim.
  5. Moves the current live dataset to a backup directory and promotes staging.
     Restores the backup automatically if the promotion move fails.
  6. Runs read-only `verify-installed-dataset.ts` against the live directory.

.EXAMPLE
  # Refresh using the latest admitted pack:
  pwsh -File scripts\Refresh-Dataset.ps1

.EXAMPLE
  # Dry run (validates paths and manifest without writing):
  pwsh -File scripts\Refresh-Dataset.ps1 -DryRun

.EXAMPLE
  # Refresh to a specific future pack:
  .\scripts\Refresh-Dataset.ps1 `
    -PackDir "evidence\real-issuer\P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26" `
    -AuthRecord "docs\integration\IID-O3-P3B-COMBINED-53-HISTORY-BACKFILL-PA-DECISION-2026-12-26.md" `
    -AsOf "2026-12-26"
#>
[CmdletBinding()]
param(
  [string]$PackDir = "evidence\real-issuer\P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26",
  [string]$AuthRecord = "docs\integration\IID-O3-P3B-COMBINED-53-HISTORY-BACKFILL-PA-DECISION-2026-12-26.md",
  [string]$DataRoot = "H:\IIPS\runtime\iips-data",
  [string]$G3DatabasePath = "C:\iips-data\iips\user-portfolio.sqlite",
  [string]$AsOf = (Get-Date -Format "yyyy-MM-dd"),
  [switch]$SkipPull,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

if (-not $SkipPull -and -not $DryRun) {
  Write-Host ">> Pulling origin/main (ff-only)..." -ForegroundColor Cyan
  git -C $RepoRoot pull --ff-only origin main
  if ($LASTEXITCODE -ne 0) { throw "git pull --ff-only origin main failed ($LASTEXITCODE)" }
}

$ManifestPath = if ([System.IO.Path]::IsPathRooted($PackDir)) {
  Join-Path $PackDir "runs\candidate-manifest.json"
} else {
  Join-Path $RepoRoot (Join-Path $PackDir "runs\candidate-manifest.json")
}
$AuthRecPath = if ([System.IO.Path]::IsPathRooted($AuthRecord)) {
  $AuthRecord
} else {
  Join-Path $RepoRoot $AuthRecord
}

if (-not (Test-Path $ManifestPath)) { throw "Manifest not found: $ManifestPath" }
if (-not (Test-Path $AuthRecPath))  { throw "Authorization record not found: $AuthRecPath" }

$Manifest = Get-Content $ManifestPath -Raw | ConvertFrom-Json
$ExpectedVersion = $Manifest.datasetVersion
if ($ExpectedVersion -notmatch '^sha256:([0-9a-f]{64})$') {
  throw "Invalid datasetVersion in manifest: $ExpectedVersion"
}
$ShortHash = $Matches[1].Substring(0, 8)
$Schema = $Manifest.datasetSchema
$Cov = $Manifest.coverage

$InputDirs = @()
foreach ($inp in $Manifest.inputs) {
  $parts = $inp.inputDir -split 'evidence/real-issuer/'
  if ($parts.Count -lt 2) { throw "Unexpected inputDir format: $($inp.inputDir)" }
  $rel = $parts[1] -replace '/', '\'
  $full = Join-Path $RepoRoot "evidence\real-issuer\$rel"
  if (-not (Test-Path $full)) { throw "Missing input bundle directory: $full" }
  $InputDirs += $full
}
if ($InputDirs.Count -ne $Manifest.inputs.Count) {
  throw "Resolved input count mismatch: $($InputDirs.Count) vs $($Manifest.inputs.Count)"
}

$LiveDir  = Join-Path $DataRoot "investment\dataset"
$StageDir = Join-Path $DataRoot "investment\dataset.stage-$ShortHash"
$BakDir   = Join-Path $DataRoot "investment\dataset.bak-before-$ShortHash"

Write-Host ">> Pack:            $PackDir" -ForegroundColor Green
Write-Host ">> Auth record:     $AuthRecPath" -ForegroundColor Green
Write-Host ">> Schema:          $Schema" -ForegroundColor Green
Write-Host ">> ExpectedDigest:  $ExpectedVersion" -ForegroundColor Green
Write-Host ">> Inputs:          $($InputDirs.Count) | Issuers: $($Cov.issuers) | Annual: $($Cov.annualPeriods) | Quarterly: $($Cov.quarterlyPeriods)" -ForegroundColor Green
Write-Host ">> Target LiveDir:  $LiveDir" -ForegroundColor Green

if ($DryRun) {
  Write-Host ">> DRY RUN complete - no files modified." -ForegroundColor Yellow
  exit 0
}

if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }

Push-Location (Join-Path $RepoRoot "iips-platform")
try {
  $ingestArgs = @(
    'tsx', 'src/investment/cli/ingest.ts',
    '--dataset-dir', $StageDir,
    '--dataset-schema', $Schema,
    '--authorization-record', $AuthRecPath
  )
  foreach ($d in $InputDirs) { $ingestArgs += @('--input', $d) }

  Write-Host ">> Building staged dataset at $StageDir..." -ForegroundColor Cyan
  npx @ingestArgs
  if ($LASTEXITCODE -ne 0) { throw "ingest.ts failed ($LASTEXITCODE)" }

  $BuiltVersion = (Get-Content (Join-Path $StageDir "manifest.json") -Raw | ConvertFrom-Json).datasetVersion
  if ($BuiltVersion -ne $ExpectedVersion) {
    throw "Built datasetVersion mismatch! Got $BuiltVersion, expected $ExpectedVersion"
  }
  Write-Host ">> Staged digest verified: $BuiltVersion" -ForegroundColor Green

  if (Test-Path $BakDir) { Remove-Item -Recurse -Force $BakDir }
  $HadLive = Test-Path $LiveDir
  if ($HadLive) { Move-Item $LiveDir $BakDir }
  try {
    Move-Item $StageDir $LiveDir
  } catch {
    if ($HadLive -and (Test-Path $BakDir) -and -not (Test-Path $LiveDir)) {
      Move-Item $BakDir $LiveDir
    }
    throw
  }

  $env:IIPS_G3_DATABASE_PATH = $G3DatabasePath
  Write-Host ">> Running read-only verify-installed-dataset.ts..." -ForegroundColor Cyan
  npx tsx src/investment/cli/verify-installed-dataset.ts `
    --data-dir $DataRoot `
    --expect-version $ExpectedVersion `
    --expect-issuers $Cov.issuers `
    --expect-sectors 13 `
    --expect-annual-periods $Cov.annualPeriods `
    --expect-quarterly-periods $Cov.quarterlyPeriods `
    --expect-inputs $InputDirs.Count `
    --as-of $AsOf
  if ($LASTEXITCODE -ne 0) { throw "verify-installed-dataset.ts failed ($LASTEXITCODE)" }

  Write-Host ">> DONE - $ExpectedVersion installed and verified at $LiveDir" -ForegroundColor Green
  Write-Host ">> Previous backup retained at: $BakDir" -ForegroundColor DarkGray
} finally {
  Pop-Location
}
