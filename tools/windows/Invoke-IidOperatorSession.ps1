<#
.SYNOPSIS
  Establish the IID (Investment Intelligence) operator session on the Windows host, then run one
  IID command in it with every setting verified.

.DESCRIPTION
  The IID read/mint/disposition CLIs read FIVE process-scoped settings. Setting only some of them
  produces a failure that names a DIFFERENT missing thing than the one that is actually missing:
  the assessment engine resolves the Reports owner carrier (IIPS_REPORTS_OWNER_PATH) and ignores
  the owner-context carrier (IIPS_OWNER_CONTEXT_PATH), so a session that sets only the latter
  fails with OWNER_CONTEXT_UNAVAILABLE even though the carrier it needs was materialised.

  This script sets all of them, verifies each one, and only then runs the requested command.

  It reads NOTHING from an env file. .env.local is not the configuration source on this host; the
  managed startup script is authoritative for the IPC settings, and the operator's own paths are
  given below.

  Nothing here writes to the dataset, the identity directory or the carriers. The command it runs
  decides that -- pass -DryRun to the IID CLIs to keep a run read-only.

.PARAMETER Command
  The IID command to run. See the ValidateSet below.

.PARAMETER IssuerId
  Issuer id for 'mint' and 'chain'. Defaults to the Infosys issuer in the operator's dataset.

.PARAMETER PortfolioId
  Portfolio id for 'holding'. Required for that command; no portfolio id is assumed.

.PARAMETER Holding
  Holding selector for 'holding': symbol:X | isin:Y | index:N | a bare symbol or ISIN.

.PARAMETER DataRoot
  The IID data root. This is the directory that CONTAINS investment\identity and
  investment\dataset -- NOT the identity directory itself.

.PARAMETER CarrierDir
  Directory holding the two materialised carriers (reports-owner-context.json and
  owner-context.json). Must be outside a Git working tree.

.PARAMETER AssessmentStore
  Absolute path to the governed NP-04 assessment store. Outside any Git working tree, distinct from
  the Gate 3 user-portfolio store and from the data root.

.EXAMPLE
  .\Invoke-IidOperatorSession.ps1 -Command readiness

.EXAMPLE
  .\Invoke-IidOperatorSession.ps1 -Command mint -DryRun

.EXAMPLE
  .\Invoke-IidOperatorSession.ps1 -Command holding -PortfolioId '<portfolio-id>' -Holding 'isin:INE009A01021' -DryRun
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('readiness', 'mint', 'chain', 'holding')]
  [string]$Command,

  [string]$IssuerId = 'IN:CIN:L85110KA1981PLC013115',

  [string]$PortfolioId = '',

  [string]$Holding = 'index:0',

  [string]$DataRoot = 'H:\IIPS\runtime\iips-data',

  [string]$CarrierDir = 'H:\IIPS\runtime\owner',

  [string]$AssessmentStore = 'H:\IIPS\runtime\iips-iid\assessment.db',

  [string]$IpcEndpoint = '\\.\pipe\iips-user-portfolio-v1',

  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$RepoRoot = 'C:\tmp\iips-review-recovered'
$FrontendRoot = Join-Path $RepoRoot 'frontend'
$Tsx = Join-Path $FrontendRoot 'node_modules\tsx\dist\cli.mjs'

function Write-Step { param([string]$Text) Write-Host $Text -ForegroundColor Cyan }
function Write-Ok   { param([string]$Text) Write-Host $Text -ForegroundColor Green }
function Write-Bad  { param([string]$Text) Write-Host $Text -ForegroundColor Red }

# A held disposition must name the portfolio being read. Never fall back to the stale Dhan snapshot.
if ($Command -eq 'holding' -and [string]::IsNullOrWhiteSpace($PortfolioId)) {
  Write-Bad 'PortfolioId is required for -Command holding. Pass the exact id from the owner-scoped portfolio list.'
  exit 2
}

# --------------------------------------------------------------------------------------------
# 1. The settings. IIPS_REPORTS_OWNER_PATH and IIPS_OWNER_CONTEXT_PATH are DIFFERENT carriers
#    with different digests: the assessment engine reads the former, the watchlist and
#    collaboration paths read the latter. Setting one does not set the other.
# --------------------------------------------------------------------------------------------
$settings = [ordered]@{
  'IIPS_DATA_DIR'                    = $DataRoot
  'IIPS_REPORTS_OWNER_PATH'          = Join-Path $CarrierDir 'reports-owner-context.json'
  'IIPS_OWNER_CONTEXT_PATH'          = Join-Path $CarrierDir 'owner-context.json'
  'IIPS_NP04_DATABASE_PATH'          = $AssessmentStore
  'IIPS_LOCAL_PERSONAL_USE'          = '1'
  'IIPS_G2_IPC_ENDPOINT'             = $IpcEndpoint
  'IIPS_G3_IPC_BINDING_PROVISIONED' = 'true'
}

Write-Step 'Applying the operator session settings (process scope only; nothing is persisted).'
foreach ($key in $settings.Keys) {
  [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
  Write-Host ('  {0} = {1}' -f $key, $settings[$key])
}

# --------------------------------------------------------------------------------------------
# 2. Verify each one. A setting that names a file that is not there is the single most common
#    cause of a downstream refusal that names something else entirely.
# --------------------------------------------------------------------------------------------
Write-Step ''
Write-Step 'Verifying the settings.'
$problems = New-Object System.Collections.ArrayList

foreach ($key in @('IIPS_REPORTS_OWNER_PATH', 'IIPS_OWNER_CONTEXT_PATH')) {
  $path = [Environment]::GetEnvironmentVariable($key, 'Process')
  if (Test-Path -LiteralPath $path -PathType Leaf) {
    Write-Ok ('  {0} -> file present' -f $key)
  }
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    [void]$problems.Add(('{0} names a file that does not exist: {1}' -f $key, $path))
  }
}

$identityDir = Join-Path $DataRoot 'investment\identity'
foreach ($name in @('eligible-roster.json', 'listing-map.json', 'corporate-actions.json')) {
  $path = Join-Path $identityDir $name
  if (Test-Path -LiteralPath $path -PathType Leaf) {
    Write-Ok ('  identity/{0} -> present' -f $name)
  }
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    [void]$problems.Add(('identity source missing: {0}' -f $path))
  }
}

$datasetManifest = Join-Path $DataRoot 'investment\dataset\manifest.json'
if (Test-Path -LiteralPath $datasetManifest -PathType Leaf) {
  Write-Ok '  dataset manifest -> present'
}
if (-not (Test-Path -LiteralPath $datasetManifest -PathType Leaf)) {
  [void]$problems.Add(('dataset manifest missing: {0}' -f $datasetManifest))
}

# The assessment store is state-dependent: 'mint' CREATES it, the two READ commands require it to
# already exist. Saying which is which here is the difference between a clear next step and a
# PERSISTENCE_UNAVAILABLE that names only the missing setting.
$storeExists = Test-Path -LiteralPath $AssessmentStore -PathType Leaf
if ($Command -eq 'mint') {
  if ($storeExists) {
    Write-Ok ('  assessment store -> present (mint will add a version to it)')
  }
  if (-not $storeExists) {
    Write-Ok ('  assessment store -> absent (mint will create it: {0})' -f $AssessmentStore)
  }
}
if ($Command -eq 'chain' -or $Command -eq 'holding') {
  if ($storeExists) {
    Write-Ok '  assessment store -> present'
  }
  if (-not $storeExists) {
    [void]$problems.Add(('assessment store does not exist, and {0} only READS an existing store: {1}. Run -Command mint first.' -f $Command, $AssessmentStore))
  }
}

foreach ($key in @('IIPS_DATA_DIR', 'IIPS_NP04_DATABASE_PATH', 'IIPS_G2_IPC_ENDPOINT', 'IIPS_G3_IPC_BINDING_PROVISIONED', 'IIPS_LOCAL_PERSONAL_USE')) {
  $value = [Environment]::GetEnvironmentVariable($key, 'Process')
  if ([string]::IsNullOrWhiteSpace($value)) {
    [void]$problems.Add(('{0} is empty' -f $key))
  }
}

if ($problems.Count -gt 0) {
  Write-Bad ''
  Write-Bad 'The session is NOT ready. These are the actual problems:'
  foreach ($problem in $problems) { Write-Bad ('  - ' + $problem) }
  Write-Bad ''
  Write-Bad 'Nothing was run. Fix the paths above and run the command again.'
  exit 1
}

# --------------------------------------------------------------------------------------------
# 3. Run the requested command with the settings in force.
#
#    The store path and the Reports carrier are ALSO passed as command-line flags where the CLI
#    accepts them. The flags win over the environment inside these CLIs, so a command run from a
#    shell whose environment lost a variable still resolves the right store and the right owner
#    partition. The environment is still set, because the readiness diagnostic reads only the
#    environment and the IPC binding names come from the managed startup script.
# --------------------------------------------------------------------------------------------
$cli = @()
if ($Command -eq 'readiness') {
  $cli = @('server\investment\cli\iid-readiness.ts', '--json')
}
if ($Command -eq 'mint') {
  $cli = @('server\investment\cli\generate-investment-artifacts.ts',
           '--issuer', $IssuerId,
           '--data-dir', (Join-Path $DataRoot 'investment\dataset'),
           '--identity-dir', (Join-Path $DataRoot 'investment\identity'),
           '--db', $AssessmentStore,
           '--owner-carrier', (Join-Path $CarrierDir 'reports-owner-context.json'))
}
if ($Command -eq 'chain') {
  $cli = @('server\investment\cli\show-investment-chain.ts',
           '--issuer', $IssuerId,
           '--db', $AssessmentStore,
           '--owner-carrier', (Join-Path $CarrierDir 'reports-owner-context.json'))
}
if ($Command -eq 'holding') {
  $cli = @('server\investment\cli\generate-holding-disposition.ts',
           '--portfolio', $PortfolioId, '--holding', $Holding,
           '--db', $AssessmentStore,
           '--owner-carrier', (Join-Path $CarrierDir 'reports-owner-context.json'))
}

if ($DryRun -and $Command -ne 'readiness') { $cli += '--dry-run' }

Write-Step ''
Write-Step ('Running: ' + $Command + ' ' + ($cli -join ' '))

$exit = 0
Push-Location $FrontendRoot
& node $Tsx --no-cache @cli
$exit = $LASTEXITCODE
Pop-Location

Write-Step ''
if ($exit -eq 0) {
  Write-Ok ('{0} completed with exit 0.' -f $Command)
}
if ($exit -ne 0) {
  Write-Bad ('{0} completed with exit {1}. The FAILURE line above names the next thing to fix.' -f $Command, $exit)
}

exit $exit
