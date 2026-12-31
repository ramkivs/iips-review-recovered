[CmdletBinding()]
param(
  [switch]$DryRun,
  [switch]$Execute,
  [string]$Dataset = 'H:\IIPS\runtime\iips-data\investment\dataset',
  [string]$ReviewCheckout = 'C:\Users\USER\iips-pr988-review'
)
$ErrorActionPreference = 'Stop'
if ($DryRun -and $Execute) { throw 'Choose -DryRun or -Execute.' }
$package = $PSScriptRoot
$repo = $ReviewCheckout
$bundle = Join-Path $package 'publish-banking-v3-q2.cjs'
$delta = Join-Path $package 'banking-v3-q2fy27-delta.json'
$decision = Join-Path $package 'IID-O3-BANKING-V3-Q2-LOCAL-DECISION-2026-12-13.md'
$resultPath = Join-Path $package 'banking-v3-q2-result.json'
$commit = (Get-Content -LiteralPath (Join-Path $package 'commit.txt') -Raw).Trim()
if ($commit -notmatch '^[0-9a-f]{40}$') { throw 'Invalid package commit.' }
if ($Execute -and (Test-Path -LiteralPath $resultPath)) { throw 'A result already exists; it will not be overwritten.' }
# Fetch and verify exact Git blobs without switching branch or modifying the checkout.
Push-Location $repo
try {
  $previous = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    & git fetch origin arena/d1a83251-iips-review-recovered
    if ($LASTEXITCODE -ne 0) { throw 'Git fetch failed.' }
    & git merge-base --is-ancestor $commit FETCH_HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Package commit is not included in the fetched session branch.' }
    $files = @(
      @{ Path=$bundle; GitPath='iips-platform/operator-tools/publish-banking-v3-q2.cjs' },
      @{ Path=$decision; GitPath='docs/integration/IID-O3-BANKING-V3-Q2-LOCAL-DECISION-2026-12-13.md' },
      @{ Path=$MyInvocation.MyCommand.Path; GitPath='scripts/run-banking-v3-local-test.ps1' },
      @{ Path=(Join-Path $package 'restore-banking-v3-local-test.ps1'); GitPath='scripts/restore-banking-v3-local-test.ps1' }
    )
    foreach ($file in $files) {
      $expected = (& git rev-parse "$($commit):$($file.GitPath)").Trim()
      if ($LASTEXITCODE -ne 0) { throw 'Could not resolve package blob.' }
      $actual = (& git hash-object --no-filters -- $file.Path).Trim()
      if ($LASTEXITCODE -ne 0 -or $actual -ne $expected) { throw "Package file differs from Git: $($file.GitPath)" }
    }
  } finally { $ErrorActionPreference = $previous }
} finally { Pop-Location }
$argsList = @($bundle,'--dataset-dir',$Dataset,'--delta',$delta,'--authorization-record',$decision,'--as-of','2026-12-13','--allow-masked-sbi-npa')
function Invoke-Publisher([string]$Mode) {
  $previous = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $output = (& node @argsList $Mode | Out-String)
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $previous }
  if ($code -ne 0) { throw "Banking V3 $Mode failed (exit $code); no further step was run." }
  return $output
}
$dry = Invoke-Publisher '--dry-run'
$preview = $dry | ConvertFrom-Json
if ($preview.state -ne 'DRY_RUN') { throw 'Unexpected dry-run result; no write attempted.' }
if (-not $Execute) {
  Write-Output $dry
  return
}
# Caller must stop all application readers and writers before this point. The publisher
# itself creates and verifies a timestamped dataset+identity backup immediately before writing.
$output = Invoke-Publisher '--execute'
$result = $output | ConvertFrom-Json
if ($result.state -ne 'PUBLISHED') { throw 'Unexpected write result; inspect output before restarting.' }
Write-Output $output
$bytes = [Text.UTF8Encoding]::new($false).GetBytes($output)
$stream = [IO.File]::Open($resultPath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try { $stream.Write($bytes,0,$bytes.Length) } finally { $stream.Dispose() }
Write-Host "Saved full result: $resultPath"
