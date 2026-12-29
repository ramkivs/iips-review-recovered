<#
.SYNOPSIS
  Read one portfolio and mint missing assessments, then record its held dispositions.

.DESCRIPTION
  Windows entry point for frontend/server/investment/cli/generate-portfolio-dispositions.ts.
  The portfolio is read through the already-running IPD IPC service. The script sets process-scoped
  settings only; it does not change the managed startup configuration or start IPD. Use -Rebuild to
  explicitly reprocess existing assessments; normal artifact idempotency and store checks still apply.

  ReportsOwnerCarrier and OwnerContextCarrier are DIFFERENT files. The first authorises the NP-04
  artifact store; the second authorises the server-owned IPC binding read. Pass both explicitly when
  they are not in the default managed-startup locations.

.EXAMPLE
  # Use the exact portfolio id returned by the owner-scoped portfolio list; do not assume a Dhan id.
  .\tools\windows\Invoke-IidPortfolioBatch.ps1 -PortfolioId '<portfolio-id>' -DryRun

.EXAMPLE
  .\tools\windows\Invoke-IidPortfolioBatch.ps1 -PortfolioId OTHER_PORTFOLIO -Rebuild `
    -DataRoot 'H:\IIPS\runtime\iips-data' `
    -AssessmentStore 'H:\IIPS\runtime\np04\reports.sqlite' `
    -ReportsOwnerCarrier 'H:\IIPS\runtime\reports-owner\reports-owner-context.json' `
    -OwnerContextCarrier 'H:\IIPS\runtime\owner-context\owner-context.json'
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$PortfolioId,

  [string]$DataRoot = 'H:\IIPS\runtime\iips-data',
  [string]$AssessmentStore = 'H:\IIPS\runtime\np04\reports.sqlite',
  [string]$ReportsOwnerCarrier = 'H:\IIPS\runtime\reports-owner\reports-owner-context.json',
  [string]$OwnerContextCarrier = 'H:\IIPS\runtime\owner-context\owner-context.json',
  [string]$IpcEndpoint = '\\.\pipe\iips-user-portfolio-v1',
  [string]$RepoRoot = '',
  [string]$Out = '',
  [switch]$DryRun,
  [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'

function Write-Step { param([string]$Text) Write-Host $Text -ForegroundColor Cyan }
function Write-Bad  { param([string]$Text) Write-Host $Text -ForegroundColor Red }

$repo = $RepoRoot
if (-not $repo) {
  $repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
}
if (-not (Test-Path -LiteralPath (Join-Path $repo 'frontend\package.json'))) {
  Write-Bad 'Repository not found. Pass -RepoRoot <path to iips-review-recovered>.'
  exit 2
}
$repo = (Resolve-Path -LiteralPath $repo).Path
$frontend = Join-Path $repo 'frontend'
$cli = Join-Path $frontend 'server\investment\cli\generate-portfolio-dispositions.ts'
$tsx = Join-Path $frontend 'node_modules\tsx\dist\cli.mjs'

if (-not (Test-Path -LiteralPath $cli)) {
  Write-Bad 'The portfolio batch CLI is missing from this checkout.'
  exit 2
}
if (-not (Test-Path -LiteralPath $tsx)) {
  Write-Bad 'Frontend dependencies are missing. Run npm ci in frontend first.'
  exit 2
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Bad 'node is not on PATH.'
  exit 2
}

$requiredFiles = @(
  $ReportsOwnerCarrier,
  $OwnerContextCarrier,
  (Join-Path $DataRoot 'investment\identity\eligible-roster.json'),
  (Join-Path $DataRoot 'investment\identity\listing-map.json'),
  (Join-Path $DataRoot 'investment\identity\corporate-actions.json'),
  (Join-Path $DataRoot 'investment\dataset\manifest.json')
)
$problems = New-Object System.Collections.ArrayList
foreach ($path in $requiredFiles) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    [void]$problems.Add($path)
  }
}
if ($problems.Count -gt 0) {
  Write-Bad 'Required input files are missing:'
  foreach ($path in $problems) { Write-Bad ('  ' + $path) }
  Write-Bad 'Nothing was run.'
  exit 2
}

$settings = [ordered]@{
  'IIPS_DATA_DIR'                    = $DataRoot
  'IIPS_REPORTS_OWNER_PATH'          = $ReportsOwnerCarrier
  'IIPS_OWNER_CONTEXT_PATH'          = $OwnerContextCarrier
  'IIPS_NP04_DATABASE_PATH'          = $AssessmentStore
  'IIPS_LOCAL_PERSONAL_USE'          = '1'
  'IIPS_G2_IPC_ENDPOINT'             = $IpcEndpoint
  'IIPS_G3_IPC_BINDING_PROVISIONED' = 'true'
}
foreach ($key in $settings.Keys) {
  [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
}

$cliArgs = @(
  'server\investment\cli\generate-portfolio-dispositions.ts',
  '--portfolio', $PortfolioId,
  '--data-root', $DataRoot,
  '--db', $AssessmentStore,
  '--owner-carrier', $ReportsOwnerCarrier
)
if ($DryRun) { $cliArgs += '--dry-run' }
if ($Rebuild) { $cliArgs += '--rebuild' }
if ($Out) { $cliArgs += @('--out', $Out) }

Write-Step ('Reading portfolio {0}; missing assessments will be minted before dispositions.' -f $PortfolioId)
Push-Location $frontend
& node $Tsx --no-cache @cliArgs
$exit = $LASTEXITCODE
Pop-Location

exit $exit
