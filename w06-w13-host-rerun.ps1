<#
.SYNOPSIS
  W09 (Sequence 6) fresh capture -> W06 (Sequence 4) re-measure -> W13 (Sequence 8) verify,
  ONE run, ONE window, ONE qualifying capture. Windows PowerShell 5.1.

.DESCRIPTION
  Run on the owner's host. The required environment is obtained through the EXISTING IIPS
  managed startup mechanism, not assumed to exist in the operator's interactive window: this
  script carries an INLINE bridge that applies the same effective environment the managed
  startup establishes for its detached children (03-Start-IipsServers.ps1 builds $ipcEnv /
  $transportEnv and Invoke-IipsService / Invoke-IipsCommand apply the keys to Env: of the
  calling process; detached children inherit). The bridge is self-contained - no extra files.
  No env file is read, no value is printed, and no sequence launches until the bridge has
  verified every required name:

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w06-w13-host-rerun.ps1

  WHAT THIS PROCEDURE DOES (in order; every leg is validated BEFORE it runs):
    0. Prerequisite and path validation (fail closed; no file is written by this section)
    1. STL-06 W09  - fresh read-only capture + two read cycles (must PASS; capture revision >= 5)
    2. STL-04 W06  - actual quote/freshness measurement, fresh package (must PASS; boundary 2x)
    3. STL-08 W13  - actual valuation over the SAME capture (must PASS; -ThetaM is NEVER passed)
    4. W20/thetaM  - report only: what evidence is required to unblock W20 and establish thetaM

  WHAT THIS PROCEDURE NEVER DOES: no git write of any kind; no service start/stop; no IPD
  modification (IPD is inspected as a path only); no env file (.env.local or any other) is read
  or loaded; the process environment is BRIDGED to the managed-startup values and restored to
  its pre-run state when this script ends (nothing is persisted); no secret value is printed,
  logged or accepted on a command line - a missing NAME is the only thing ever reported;
  no publish; no -ThetaM; no host acceptance is claimed by this script; the two clean W06
  target files are read-checked (read-only) and never modified.

  IF A PRECONDITION IS ABSENT, THE AFFECTED LEG AND EVERYTHING AFTER IT IS SKIPPED AND THE
  EXACT RESUME STEPS ARE PRINTED. Nothing is retried, repaired or re-labelled.

  INTERVENING OPERATOR STEPS (do these before running, in each service's own window):
    1) IPD G3 IPC provider (H:\IIPS\iips-production-market-data, Node >= 22.13), per the IPD
       operator instructions, with the process env names IIPS_G3_DATABASE_PATH and
       IIPS_G2_IPC_ENDPOINT set (\\.\pipe\iips-user-portfolio-v1). IPD itself is NOT modified (read-only path checks only).
    2) IPD market-data daemon:  npm run start:market-data-daemon   (loopback 127.0.0.1:8791)
    3) IRR API:                 cd C:\tmp\iips-review-recovered\frontend; npm run server:dev   (:8787)
    4) NOTHING to paste. The runner bridges the managed-startup environment itself: an inline
       bridge (part of this script, no extra files) applies the managed-startup literals (IIPS_G2_IPC_ENDPOINT = \.\pipe\iips-user-portfolio-v1;
       IIPS_G3_DATABASE_PATH = C:\iips-data\iips\user-portfolio.sqlite;
       IIPS_G3_IPC_BINDING_PROVISIONED = 'true'; IIPS_MARKET_DATA_TRANSPORT_URL and
       IIPS_MARKET_DATA_BASE_URL = http://127.0.0.1:8791) to this process's environment, exactly
       as Invoke-IipsService does for managed children. For IIPS_MARKET_DATA_TRANSPORT_TOKEN it
       uses the session value when present; otherwise it decrypts READ-ONLY the existing
       DPAPI-protected credential (H:\IIPS\runtime\secrets\market-data-transport-token.dpapi - the
       same file the managed W06 workflow decrypts) with Windows DPAPI, in memory. The value is
       never printed, never written to disk by this procedure; the prior environment is restored
       at the end of the run. If neither source can supply the token, the run fails CLOSED in
       Phase 0 before any sequence starts. Names are verified present and non-empty; values are
       never read into output.

.NOTES
  Result of the W06/W13 legs is read from each package's result.json (the STL scripts' own
  verdict), never inferred. Evidence packages are created by the STL scripts under
  G:\IIPS-Evidence\snapshot-to-live\<seq>-<WS>\<EXEC-ID>\ ; the exact capture never leaves the host.
  A run report (names and counts only, no values) is written to %LOCALAPPDATA%\IIPS\.
#>
[CmdletBinding()]
param(
  [string]$RepoRoot    = 'C:\tmp\iips-review-recovered',
  [string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [string]$IpdRoot     = 'H:\IIPS\iips-production-market-data',
  [string]$PortfolioId = 'DHAN_PORTFOLIO',
  [ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$AsOf = ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')),
  [int]$MinRevision    = 5,
  [switch]$BridgeSelfTest
)
$ErrorActionPreference = 'Stop'
$ProgressPreference    = 'SilentlyContinue'
$stamp     = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$started   = (Get-Date).ToUniversalTime()
$report    = New-Object System.Collections.Generic.List[string]
$preFails  = New-Object System.Collections.Generic.List[string]
$script:abort      = $false
$script:chainBroken = $false

function Say([string]$t) { Write-Output $t; $report.Add($t) }
function Check([string]$name, [bool]$ok, [string]$detail, [bool]$fatal) {
  if ($ok) { Say ('  CHECK PASS  ' + $name + ' - ' + $detail) }
  if (-not $ok) {
    Say ('  CHECK FAIL  ' + $name + ' - ' + $detail)
    if ($fatal) { $preFails.Add($name + ' - ' + $detail) }
  }
}

# ---------------- managed-startup environment bridge (inline; no extra files) ----------------
# Mirrors the EXISTING managed startup mechanism exactly (read-only reuse of its semantics):
#   windows-setup\03-Start-IipsServers.ps1  builds $ipcEnv / $transportEnv / $daemonEnv; the literals
#     below are its effective values (PipeName 'iips-user-portfolio-v1' from the param default;
#     BindAddress 127.0.0.1; MarketDataPort 8791; DatabasePath = Iips-Common.ps1
#     $script:IipsDirectP1DatabasePath = 'C:\iips-data\iips\user-portfolio.sqlite').
#   windows-setup\Iips-Common.ps1           Invoke-IipsCommand / Start-IipsService do
#     foreach ($k in $Environment.Keys) { Set-Item -Path Env:\$k ... } then launch children that
#     INHERIT the applied keys; this bridge does the same to THIS process.
#   operator-scripts\Invoke-IipsDhanW06-AGI-DPAPI-Corrected.ps1 decrypts the existing
#     DPAPI-protected transport credential READ-ONLY when the session does not already hold it;
#     this bridge mirrors that single read-only decrypt. The credential file is never created,
#     rotated, rewritten or replaced here.
$script:ManagedNames = @('IIPS_G2_IPC_ENDPOINT', 'IIPS_G3_DATABASE_PATH', 'IIPS_G3_IPC_BINDING_PROVISIONED', 'IIPS_MARKET_DATA_TRANSPORT_URL', 'IIPS_MARKET_DATA_BASE_URL', 'IIPS_MARKET_DATA_TRANSPORT_TOKEN')

function Get-IipsManagedEnvironmentLiteral {
  [CmdletBinding()]
  param([hashtable]$Overrides)
  $values = @{
    'IIPS_G2_IPC_ENDPOINT'            = '\\.\pipe\iips-user-portfolio-v1'
    'IIPS_G3_DATABASE_PATH'           = 'C:\iips-data\iips\user-portfolio.sqlite'
    'IIPS_G3_IPC_BINDING_PROVISIONED' = 'true'
    'IIPS_MARKET_DATA_TRANSPORT_URL'  = 'http://127.0.0.1:8791'
    'IIPS_MARKET_DATA_BASE_URL'       = 'http://127.0.0.1:8791'
  }
  if ($null -ne $Overrides) {
    foreach ($key in @($Overrides.Keys)) {
      if (@('IIPS_G2_IPC_ENDPOINT', 'IIPS_G3_DATABASE_PATH', 'IIPS_G3_IPC_BINDING_PROVISIONED', 'IIPS_MARKET_DATA_TRANSPORT_URL', 'IIPS_MARKET_DATA_BASE_URL') -notcontains $key) { throw ('Unknown managed-environment override ''' + $key + '''. The transport token is never an override.') }
      $v = [string]$Overrides[$key]
      if ([string]::IsNullOrWhiteSpace($v)) { throw ('Override for ' + $key + ' is empty.') }
      $values[$key] = $v
    }
  }
  Write-Output -InputObject $values -NoEnumerate
}

function Test-IipsManagedEnvironmentPresent {
  [CmdletBinding()]
  param([string[]]$Names = $script:ManagedNames)
  foreach ($n in $Names) {
    $v = [Environment]::GetEnvironmentVariable($n, 'Process')
    if ([string]::IsNullOrWhiteSpace($v)) { Write-Output $n }
  }
}

function Read-IipsManagedDpapiToken {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][string]$SecretFile)
  if ($env:OS -ne 'Windows_NT') { throw 'Reading the existing market-data transport credential requires Windows DPAPI.' }
  if (-not (Test-Path -LiteralPath $SecretFile -PathType Leaf)) { throw ('DPAPI-protected market-data transport credential not found at ''' + $SecretFile + '''. The managed startup itself requires it (the managed W06 workflow decrypts it). Provision it via the managed startup procedure; never create, regenerate or replace it here.') }
  $secureToken = $null
  $tokenPointer = [IntPtr]::Zero
  $plainToken = $null
  try {
    $protectedText = (Get-Content -LiteralPath $SecretFile -Raw -ErrorAction Stop).Trim()
    if ([string]::IsNullOrWhiteSpace($protectedText)) { throw 'The existing DPAPI-protected credential is empty.' }
    $secureToken = ConvertTo-SecureString -String $protectedText -ErrorAction Stop
    $tokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $plainToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPointer)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer)
    $tokenPointer = [IntPtr]::Zero
    $secureToken.Dispose()
    $secureToken = $null
    if ([string]::IsNullOrWhiteSpace($plainToken)) { throw 'The existing DPAPI-protected credential decrypted to an empty value.' }
    Write-Output -InputObject $plainToken -NoEnumerate
  }
  catch {
    if ($tokenPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer) }
    if ($null -ne $secureToken) { $secureToken.Dispose() }
    throw ('Unable to read the existing DPAPI-protected market-data transport credential at ''' + $SecretFile + '''. No replacement or regeneration was attempted. Details: ' + $_.Exception.Message)
  }
}

function Get-IipsManagedTransportToken {
  [CmdletBinding()]
  param(
    [string]$SecretFile = 'H:\IIPS\runtime\secrets\market-data-transport-token.dpapi',
    [scriptblock]$ProtectedReader
  )
  $sessionValue = [Environment]::GetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_TOKEN', 'Process')
  $value = $null
  $source = ''
  if (-not [string]::IsNullOrWhiteSpace($sessionValue)) { $value = $sessionValue; $source = 'session' }
  if ($null -eq $value) {
    if ($null -ne $ProtectedReader) { $value = [string](& $ProtectedReader $SecretFile); $source = 'dpapi' }
    if ($null -eq $value) { $value = Read-IipsManagedDpapiToken -SecretFile $SecretFile; $source = 'dpapi' }
  }
  if ([string]::IsNullOrWhiteSpace($value)) { throw 'IIPS_MARKET_DATA_TRANSPORT_TOKEN is unavailable: not present in this session and not readable from the existing DPAPI store. The managed startup itself requires it in the startup session (Set it in this window and re-run). Set it in this window or restore the existing DPAPI credential via the managed startup procedure. Never paste it into a command line, chat or log.' }
  Write-Output -InputObject ([pscustomobject]@{ Value = $value; Source = $source }) -NoEnumerate
}

function Set-IipsManagedEnvironment {
  [CmdletBinding()]
  param(
    [hashtable]$Overrides,
    [string]$SecretFile = 'H:\IIPS\runtime\secrets\market-data-transport-token.dpapi',
    [scriptblock]$ProtectedReader
  )
  $snapshot = @{}
  foreach ($n in $script:ManagedNames) { $snapshot[$n] = [Environment]::GetEnvironmentVariable($n, 'Process') }
  try {
    $literals = Get-IipsManagedEnvironmentLiteral -Overrides $Overrides
    foreach ($k in $literals.Keys) { [Environment]::SetEnvironmentVariable($k, [string]$literals[$k], 'Process') }
    $token = Get-IipsManagedTransportToken -SecretFile $SecretFile -ProtectedReader $ProtectedReader
    [Environment]::SetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_TOKEN', [string]$token.Value, 'Process')
    $missing = @(Test-IipsManagedEnvironmentPresent)
    if ($missing.Count -gt 0) { throw ('managed environment incomplete after construction; missing: ' + ($missing -join ', ')) }
    $result = [pscustomobject]@{ Snapshot = $snapshot; TokenSource = $token.Source; Names = [string[]]$script:ManagedNames }
    Write-Output -InputObject $result -NoEnumerate
  }
  catch {
    foreach ($n in $script:ManagedNames) {
      if ($snapshot.ContainsKey($n)) {
        if ($null -ne $snapshot[$n]) { [Environment]::SetEnvironmentVariable($n, [string]$snapshot[$n], 'Process') }
        if ($null -eq $snapshot[$n]) { [Environment]::SetEnvironmentVariable($n, $null, 'Process') }
      }
    }
    throw
  }
}

function Restore-IipsManagedEnvironment {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][hashtable]$Snapshot)
  $restored = @()
  foreach ($n in $script:ManagedNames) {
    if ($Snapshot.ContainsKey($n)) {
      if ($null -ne $Snapshot[$n]) { [Environment]::SetEnvironmentVariable($n, [string]$Snapshot[$n], 'Process') }
      if ($null -eq $Snapshot[$n]) { [Environment]::SetEnvironmentVariable($n, $null, 'Process') }
      $restored += $n
    }
  }
  Write-Output -InputObject $restored -NoEnumerate
}

# Optional synthetic self-test of the bridge: verifies the mechanics WITHOUT the real credential,
# WITHOUT printing values, and WITHOUT running any sequence. The synthetic token never leaves memory.
$script:bridgeSelfTest = $false
$script:bridgeSelfTestOk = $false
$script:managedSnapshot = $null
if ($BridgeSelfTest) {
  $script:bridgeSelfTest = $true
  $savedSix = @{}
  foreach ($n in $script:ManagedNames) { $savedSix[$n] = [Environment]::GetEnvironmentVariable($n, 'Process'); [Environment]::SetEnvironmentVariable($n, $null, 'Process') }
  $syntheticToken = 'SYNTHETIC-TOKEN-VALUE-NOT-REAL-0000000000'
  $syntheticReader = { param($p) $syntheticToken }.GetNewClosure()
  $selfErr = ''
  try {
    $selfBridge = Set-IipsManagedEnvironment -ProtectedReader $syntheticReader -SecretFile 'synthetic-unused-selftest.dpapi'
    $literalsOk = $true
    if ([Environment]::GetEnvironmentVariable('IIPS_G2_IPC_ENDPOINT', 'Process') -ne '\\.\pipe\iips-user-portfolio-v1') { $literalsOk = $false }
    if ([Environment]::GetEnvironmentVariable('IIPS_G3_DATABASE_PATH', 'Process') -ne 'C:\iips-data\iips\user-portfolio.sqlite') { $literalsOk = $false }
    if ([Environment]::GetEnvironmentVariable('IIPS_G3_IPC_BINDING_PROVISIONED', 'Process') -ne 'true') { $literalsOk = $false }
    if ([Environment]::GetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_URL', 'Process') -ne 'http://127.0.0.1:8791') { $literalsOk = $false }
    if ([Environment]::GetEnvironmentVariable('IIPS_MARKET_DATA_BASE_URL', 'Process') -ne 'http://127.0.0.1:8791') { $literalsOk = $false }
    $tokenMatches = $false
    if (([Environment]::GetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_TOKEN', 'Process')) -eq $syntheticToken) { $tokenMatches = $true }
    [void](Restore-IipsManagedEnvironment -Snapshot $selfBridge.Snapshot)
    $allAbsent = $true
    foreach ($n in $script:ManagedNames) { if ($null -ne [Environment]::GetEnvironmentVariable($n, 'Process')) { $allAbsent = $false } }
    if ($literalsOk -and $tokenMatches -and $allAbsent -and ($selfBridge.TokenSource -eq 'dpapi')) { $script:bridgeSelfTestOk = $true }
    if (-not ($literalsOk -and $tokenMatches -and $allAbsent -and ($selfBridge.TokenSource -eq 'dpapi'))) { $selfErr = 'bridge applied but the synthetic post-conditions failed' }
  }
  catch { $selfErr = $_.Exception.Message }
  foreach ($n in $script:ManagedNames) { [Environment]::SetEnvironmentVariable($n, $savedSix[$n], 'Process') }
}

Say '=== W09 (Sequence 6) -> W06 (Sequence 4) -> W13 (Sequence 8): same qualifying capture, one run ==='
Say ('UTC start           : ' + $started.ToString('yyyy-MM-ddTHH:mm:ssZ'))
Say ('PowerShell          : ' + $PSVersionTable.PSVersion.ToString() + ' (Windows PowerShell 5.1 required)')
Say ('RepoRoot            : ' + $RepoRoot)
Say ('EvidenceRoot        : ' + $EvidenceRoot)
Say ('AsOf                : ' + $AsOf + '   PortfolioId: ' + $PortfolioId + '   MinRevision: ' + $MinRevision)
Say 'This procedure: no git write; no service start/stop; no IPD modification; NO env file read or loaded;'
Say 'managed-startup environment bridged in-memory and restored at exit; no secret value printed/logged;'
Say 'no publish; no -ThetaM; no acceptance claim. The two W06'
Say 'target files are never written by this procedure.'
Say ''
if ($script:bridgeSelfTest) {
  if ($script:bridgeSelfTestOk) { Say 'BRIDGE-SELFTEST PASS - the five required names were bridged in-process through the managed-startup mechanism (synthetic DPAPI reader; token value matched without being printed), and the process environment was restored. NO sequence was run.' }
  if (-not $script:bridgeSelfTestOk) { Say ('BRIDGE-SELFTEST FAIL - ' + $selfErr + '. No sequence was run.') }
  $script:abort = $true
}

# ---------------------------------------------------------------- Phase 0: prerequisites
Say '--- Phase 0: prerequisites and paths (fail closed) ---'
$captureNames  = @('IIPS_G2_IPC_ENDPOINT', 'IIPS_G3_IPC_BINDING_PROVISIONED')
$marketNames   = @('IIPS_MARKET_DATA_TRANSPORT_URL', 'IIPS_MARKET_DATA_BASE_URL', 'IIPS_MARKET_DATA_TRANSPORT_TOKEN')
$missingCaptureMd = @($captureNames)
$missingMarketMd  = @($marketNames)
if ($null -eq $script:managedSnapshot) { $script:managedSnapshot = $null }
if ($script:bridgeSelfTest) { Say '  (self-test mode - prerequisites not evaluated; no sequence will run)' }
if (-not $script:bridgeSelfTest) {
$snapshot  = Join-Path $RepoRoot 'tools\windows\snapshot-to-live'
$scriptW09 = Join-Path $snapshot '06-w09-readpath-verify.ps1'
$scriptW06 = Join-Path $snapshot '04-w06-quote-freshness-measure.ps1'
$scriptW13 = Join-Path $snapshot '08-w13-valuation-verify.ps1'
$helpers   = Join-Path $snapshot 'STL-HELPERS.psm1'
$runner    = Join-Path $snapshot 'stl-host-verify.ts'
$testsW06  = Join-Path $snapshot 'STL-SCRIPTS-W06.Tests.ps1'
Check 'powershell-5.1'    ($PSVersionTable.PSVersion.Major -eq 5) 'Windows PowerShell 5.1 host' $true
Check 'repo-root'         (Test-Path -LiteralPath $RepoRoot -PathType Container) $RepoRoot $true
Check 'snapshot-dir'      (Test-Path -LiteralPath $snapshot -PathType Container) $snapshot $true
Check 'w09-script'        (Test-Path -LiteralPath $scriptW09 -PathType Leaf) $scriptW09 $true
Check 'w06-script'        (Test-Path -LiteralPath $scriptW06 -PathType Leaf) $scriptW06 $true
Check 'w13-script'        (Test-Path -LiteralPath $scriptW13 -PathType Leaf) $scriptW13 $true
Check 'helpers-module'    (Test-Path -LiteralPath $helpers -PathType Leaf) $helpers $true
Check 'w13-runner'        (Test-Path -LiteralPath $runner -PathType Leaf) $runner $true
Check 'w06-target-runner' (Test-Path -LiteralPath $scriptW06 -PathType Leaf) 'W06 runner present (never modified)' $true
Check 'w06-target-tests'  (Test-Path -LiteralPath $testsW06 -PathType Leaf) 'W06 contract tests present (never modified)' $true
Check 'evidence-root'     (Test-Path -LiteralPath $EvidenceRoot -PathType Container) ('G: evidence root (attach G: if missing)') $true
if (Test-Path -LiteralPath $IpdRoot -PathType Container) { Say '  CHECK PASS  ipd-root - present (read-only path checks only; IPD is NOT modified)' }
if (-not (Test-Path -LiteralPath $IpdRoot -PathType Container)) { Say '  CHECK WARN  ipd-root - not found at default path; IPD is only read as a path, nothing is written' }

# read-only dirtiness check of the two W06 target files (git writes: none)
$twoDirty = @()
try {
  $porcelain = & git -C $RepoRoot status --porcelain -- tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1 tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1 2>&1 | Out-String
  foreach ($line in ($porcelain -split "`n")) { if ($line.Trim() -ne '') { $twoDirty += $line.Trim() } }
} catch { Say ('  CHECK WARN  git-status - could not run (' + $_.Exception.Message + '); two-file preservation check skipped; no other leg depends on it') }
if ($twoDirty.Count -gt 0) { $preFails.Add('w06-target-files-dirty - ' + ($twoDirty -join ' | ') + ' - refusing to run against a modified W06 correction; restore the committed versions first'); Say '  CHECK FAIL  w06-target-files-dirty - see above; NOT modified by this procedure' }
if ($twoDirty.Count -eq 0) { Say '  CHECK PASS  w06-target-files-clean - the two W06 target files match HEAD (read-only check)' }

# environment: obtained through the EXISTING managed startup mechanism (never from an env file, never
# from an unrelated source). Names are verified present and non-empty; values are never read into output.
function Get-MissingNames([string[]]$names) {
  foreach ($n in $names) { if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($n, 'Process'))) { Write-Output $n } }
}
try {
  $bridge = Set-IipsManagedEnvironment
  $script:managedSnapshot = $bridge.Snapshot
  $missingCaptureMd = @(Get-MissingNames $captureNames)
  $missingMarketMd  = @(Get-MissingNames $marketNames)
  Say ('  ENV-MANAGED-OK    (managed bridge; token source: ' + $bridge.TokenSource + '): the five required names present and non-empty (names only)')
  if ($missingCaptureMd.Count -gt 0 -or $missingMarketMd.Count -gt 0) { throw 'managed bridge verification failed after construction; a required name is missing or empty' }
} catch {
  $preFails.Add('managed-environment-bridge - ' + $_.Exception.Message)
  Say ('  ENV-NAMES-MISSING (managed bridge): ' + $_.Exception.Message)
  Say '  The required configuration is NOT available through the existing managed startup mechanism, so Phase 1 W09, Phase 2 W06 and Phase 3 W13 are all skipped.'
  Say '  Fix: re-run the IIPS managed startup procedure (or launch this script from a session that already carries the token), then re-run this script. Do NOT read or load any env file; do NOT paste secrets into a command line.'
  $missingCaptureMd = @($captureNames)
  $missingMarketMd  = @($marketNames)
}
}

if ($preFails.Count -gt 0) {
  $script:abort = $true
  Say ''
  Say 'PHASE 0 FAILED - refusing to proceed. Fix the items above and re-run. Nothing was executed,'
  Say 'nothing was written. The two W06 target files were not touched.'
}
Say ''
function Find-NewPackage([string]$seqWsDir, [datetime]$since) {
  $root = Join-Path (Join-Path $EvidenceRoot 'snapshot-to-live') $seqWsDir
  $cands = @()
  if (Test-Path -LiteralPath $root) {
    $cands = @(Get-ChildItem -LiteralPath $root -Directory | Where-Object { $_.CreationTimeUtc -ge $since } | Sort-Object -Property CreationTimeUtc -Descending)
  }
  if ($cands.Count -gt 0) { Write-Output $cands[0].FullName }
  if ($cands.Count -eq 0) { Write-Output '' }
}

# ---------------------------------------------------------------- Phase 1: W09 (fresh capture)
Say '--- Phase 1: STL-06 W09 - fresh read-only capture + two read cycles (must PASS; revision >= 5) ---'
if ($script:abort -or $script:chainBroken) { Say '  SKIPPED - blocked upstream (see Phase 0)' }
if (-not $script:abort -and -not $script:chainBroken) {
  if ($missingCaptureMd.Count -gt 0) {
    $script:chainBroken = $true
    Say ('  SKIPPED - capture-leg env names missing: ' + ($missingCaptureMd -join ', ') + ' (names only)')
    Say '  Resume: re-open THIS window via the managed startup procedure (with the G3 provider running and bound), then re-run this script. Do NOT read or load any env file.'
  }
}
if (-not $script:abort -and -not $script:chainBroken) {
  $pkgW09 = ''
  try { & $scriptW09 -EvidenceRoot $EvidenceRoot -IrrRoot $RepoRoot -IpdRoot $IpdRoot -PortfolioId $PortfolioId 2>&1 | Out-Host } catch { Say ('  W09 script ended with an error: ' + $_.Exception.Message) }
  $pkgW09 = Find-NewPackage '06-W09' $started
  if ($pkgW09 -eq '') { $script:chainBroken = $true; Say '  W09 package not found after the run - W06/W13 will NOT run.' }
  if ($pkgW09 -ne '') {
    $rjResult = 'UNKNOWN'
    $rjPath = Join-Path $pkgW09 'result.json'
    if (Test-Path -LiteralPath $rjPath) {
      try {
        $rj = Get-Content -LiteralPath $rjPath -Raw | ConvertFrom-Json
        $rjResult = '' + $rj.result
      } catch { $rjResult = 'UNREADABLE'; Say ('  result.json unreadable: ' + $_.Exception.Message) }
      Say ('  W09 result.json      : ' + $rjResult + '  (package: ' + $pkgW09 + ')')
    }
    if (-not (Test-Path -LiteralPath $rjPath)) { $script:chainBroken = $true; Say ('  result.json missing in ' + $pkgW09) }
    if ($rjResult -eq 'PASS') {
      $sumPath = Join-Path $pkgW09 'output\capture\SANITIZED-SUMMARY\w11-dep1-capture-summary.json'
      if (Test-Path -LiteralPath $sumPath) {
        try {
          $s = Get-Content -LiteralPath $sumPath -Raw | ConvertFrom-Json
          $rev = '' + $s.portfolio.revision
          $revNum = [int]$rev
          Say ('  capture revision     : ' + $rev + '   holdingsCount: ' + $s.portfolio.holdingsCount)
          if ($revNum -lt $MinRevision) { $script:chainBroken = $true; Say ('  FAIL - capture revision ' + $rev + ' is below the required ' + $MinRevision + '. STOP - do not run W06/W13 on it.') }
          if ($revNum -ge $MinRevision) { Say ('  PASS - qualifying capture (revision >= ' + $MinRevision + '); THIS EXACT capture feeds W06 and W13') }
        } catch { $script:chainBroken = $true; Say ('  could not parse the SANITIZED capture summary: ' + $_.Exception.Message) }
      }
      if (-not (Test-Path -LiteralPath $sumPath)) { $script:chainBroken = $true; Say ('  SANITIZED capture summary missing: ' + $sumPath) }
      $exactPath = Join-Path $pkgW09 'output\capture\LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'
      if (Test-Path -LiteralPath $exactPath) { Say ('  exact capture (LOCAL-ONLY, never leaves this host): ' + $exactPath + ' (' + (Get-Item -LiteralPath $exactPath).Length + ' bytes; contents NOT read by this script)') }
      if (-not (Test-Path -LiteralPath $exactPath)) { $script:chainBroken = $true; Say ('  exact capture missing: ' + $exactPath) }
    }
    if ($rjResult -ne 'PASS') { $script:chainBroken = $true; Say '  W09 did not PASS - W06/W13 will NOT run. Resume per the diagnostics printed above (G3 provider running + bound; API healthy on 127.0.0.1:8787; G: writable).' }
  }
}
Say ''

# ---------------------------------------------------------------- Phase 2: W06 (fresh measurement)
Say '--- Phase 2: STL-04 W06 - actual quote/freshness over the SAME capture (must PASS; boundary 2x resolved) ---'
if ($script:abort -or $script:chainBroken) { Say '  SKIPPED - blocked upstream (W09 must PASS first)' }
if (-not $script:abort -and -not $script:chainBroken) {
  if ($missingMarketMd.Count -gt 0) {
    $script:chainBroken = $true
    Say ('  SKIPPED - W06 managed-startup env names missing: ' + ($missingMarketMd -join ', ') + ' (names only; values never checked beyond non-empty)')
    Say '  Resume (the licensed operator step): launch this script from a session where the existing IIPS managed startup'
    Say '  mechanism is available - the session/window opened by the existing managed startup procedure (token in the session'
    Say '  or readable from the existing DPAPI credential) with the IPD market-data daemon listening on 127.0.0.1:8791'
    Say '  (npm run start:market-data-daemon in H:\IIPS\iips-production-market-data) and the IRR API healthy. Do NOT set anything on a command line; do NOT print values.'
  }
}
if (-not $script:abort -and -not $script:chainBroken) {
  $pkgW06 = ''
  try { & $scriptW06 -EvidenceRoot $EvidenceRoot -IrrRoot $RepoRoot -IpdRoot $IpdRoot -AsOf $AsOf -PortfolioId $PortfolioId 2>&1 | Out-Host } catch { Say ('  W06 script ended with an error: ' + $_.Exception.Message) }
  $pkgW06 = Find-NewPackage '04-W06' $started
  if ($pkgW06 -eq '') { $script:chainBroken = $true; Say '  W06 package not found after the run - W13 will NOT run.' }
  if ($pkgW06 -ne '') {
    $rjResult = 'UNKNOWN'
    $rjPath = Join-Path $pkgW06 'result.json'
    if (Test-Path -LiteralPath $rjPath) {
      try {
        $rj = Get-Content -LiteralPath $rjPath -Raw | ConvertFrom-Json
        $rjResult = '' + $rj.result
      } catch { $rjResult = 'UNREADABLE'; Say ('  result.json unreadable: ' + $_.Exception.Message) }
      Say ('  W06 result.json      : ' + $rjResult + '  (package: ' + $pkgW06 + ')')
    }
    if (-not (Test-Path -LiteralPath $rjPath)) { $script:chainBroken = $true; Say ('  result.json missing in ' + $pkgW06) }
    if ($rjResult -eq 'PASS') {
      $obsDir = Join-Path $pkgW06 'output\observations'
      $sumPath = Join-Path $pkgW06 'output\w06-observation-summary.json'
      if (Test-Path -LiteralPath $sumPath) {
        $summary = $null
        try { $summary = Get-Content -LiteralPath $sumPath -Raw | ConvertFrom-Json } catch { Say ('  could not parse w06-observation-summary.json: ' + $_.Exception.Message) }
        if ($null -eq $summary) { $script:chainBroken = $true }
        if ($null -ne $summary) {
          $resolved = -1
          $calls = -1
          try { $resolved = [int]$summary.routeResolvedIdentities } catch { $resolved = -1 }
          try { $calls    = [int]$summary.totalDataCalls } catch { $calls = -1 }
          Say ('  resolved identities : ' + $resolved + '   excluded out of scope: ' + $summary.excludedOutOfScope)
          if ($resolved -ge 0) { Say ('  data calls made     : ' + $calls + '   (must equal 2 x resolved = ' + ($resolved * 2) + ')') }
          if ($calls -lt 0) { Say '  data calls made     : unreadable' }
          if ($resolved -lt 0 -or $calls -lt 0) { $script:chainBroken = $true; Say '  FAIL - summary numbers unreadable. STOP.' }
          if ($resolved -ge 0 -and ($calls -ne $resolved * 2)) { $script:chainBroken = $true; Say '  FAIL - boundary violated (calls != 2 x resolved). STOP.' }
          if ($resolved -ge 0 -and $calls -eq $resolved * 2 -and $resolved -gt 0) { Say '  PASS - boundary respected; resolved identities received exactly one quote + one freshness each' }
          if ($resolved -eq 0) { $script:chainBroken = $true; Say '  FAIL - zero identities resolved; refusing to bind this to W13 (an empty measurement is not evidence of coverage)' }
        }
      }
      if (-not (Test-Path -LiteralPath $sumPath)) { $script:chainBroken = $true; Say ('  w06-observation-summary.json missing in ' + $pkgW06) }
      $pairCount = 0
      if (Test-Path -LiteralPath $obsDir) {
        foreach ($d in (Get-ChildItem -LiteralPath $obsDir -Directory)) {
          if ((Test-Path -LiteralPath (Join-Path $d.FullName 'quote-response.json')) -and (Test-Path -LiteralPath (Join-Path $d.FullName 'freshness-response.json'))) { $pairCount = $pairCount + 1 }
        }
      }
      Say ('  fresh paired observations (quote+freshness): ' + $pairCount)
      if ($pairCount -lt 1) { $script:chainBroken = $true; Say '  FAIL - no quote/freshness pair in the fresh package; W13 will NOT run.' }
      Say ('  observations dir     : ' + $obsDir)
      Say '  W13 (Phase 3) will locate THIS newest observations directory automatically - do not rename or move it.'
    }
    if ($rjResult -ne 'PASS') { $script:chainBroken = $true; Say '  W06 did not PASS - W13 will NOT run. Resume per the diagnostics above (04-w06 contract; daemon 8791; managed startup env; identities route 200; committed W06 files clean).' }
  }
}
Say ''
# ---------------------------------------------------------------- Phase 3: W13 (same capture)
Say '--- Phase 3: STL-08 W13 - actual valuation over the SAME capture (NO -ThetaM; production default stays UNESTABLISHED) ---'
if ($script:abort -or $script:chainBroken) { Say '  SKIPPED - blocked upstream (W09 and W06 must PASS first)' }
if (-not $script:abort -and -not $script:chainBroken) {
  $pkgW13 = ''
  try { & $scriptW13 -EvidenceRoot $EvidenceRoot -IrrRoot $RepoRoot -IpdRoot $IpdRoot 2>&1 | Out-Host } catch { Say ('  W13 script ended with an error: ' + $_.Exception.Message) }
  $pkgW13 = Find-NewPackage '08-W13' $started
  if ($pkgW13 -eq '') { Say '  W13 package not found after the run - inspect G:\IIPS-Evidence\snapshot-to-live\08-W13 manually.' }
  if ($pkgW13 -ne '') {
    $rjResult = 'UNKNOWN'
    $rjPath = Join-Path $pkgW13 'result.json'
    if (Test-Path -LiteralPath $rjPath) {
      try {
        $rj = Get-Content -LiteralPath $rjPath -Raw | ConvertFrom-Json
        $rjResult = '' + $rj.result
      } catch { $rjResult = 'UNREADABLE'; Say ('  result.json unreadable: ' + $_.Exception.Message) }
      Say ('  W13 result.json      : ' + $rjResult + '  (package: ' + $pkgW13 + ')')
    }
    $w13Path = Join-Path $pkgW13 'output\w13-valuation-report.json'
    $gatePath = Join-Path $pkgW13 'output\w20-gate-output.json'
    if (Test-Path -LiteralPath $w13Path) {
      $w13 = $null
      try { $w13 = Get-Content -LiteralPath $w13Path -Raw | ConvertFrom-Json } catch { Say ('  could not parse w13-valuation-report.json: ' + $_.Exception.Message) }
      if ($null -ne $w13) {
        $ok = '' + $w13.outcome.ok
        $positions = @()
        if ($null -ne $w13.outcome -and $null -ne $w13.outcome.report -and $null -ne $w13.outcome.report.positions) { $positions = @($w13.outcome.report.positions) }
        $valued = @($positions | Where-Object { '' + $_.status -eq 'VALUED' }).Count
        $unres  = @($positions | Where-Object { '' + $_.status -eq 'IDENTITY_UNRESOLVED' }).Count
        Say ('  W13 report ok        : ' + $ok + '   positions: ' + $positions.Count + '   VALUED: ' + $valued + '   IDENTITY_UNRESOLVED: ' + $unres)
        Say '  VALUED requires a non-null observed quote AND paired GOOD eligible freshness; stored prices are never substitutes. Read the report; do not assume the counts.'
      }
    }
    if (Test-Path -LiteralPath $gatePath) {
      $gate = $null
      try { $gate = Get-Content -LiteralPath $gatePath -Raw | ConvertFrom-Json } catch { Say ('  could not parse w20-gate-output.json: ' + $_.Exception.Message) }
      if ($null -ne $gate) {
      $thetaStatus = '' + $gate.gate.thetaM.status
      $gateResult  = '' + $gate.gate.result
      Say ('  W20 gate result      : ' + $gateResult)
      Say ('  W20 gate thetaM      : ' + $thetaStatus)
      if ($thetaStatus -eq 'UNESTABLISHED' -and $gateResult -eq 'BLOCKED') { Say '  PASS (honesty) - production W20 remains BLOCKED / THETA_M_UNESTABLISHED; no acceptance is claimed' }
      if (-not ($thetaStatus -eq 'UNESTABLISHED' -and $gateResult -eq 'BLOCKED')) { Say '  WARN - gate state is not the expected production UNESTABLISHED/BLOCKED; inspect w20-gate-output.json; no acceptance may be claimed either way' }
      }
    }
    if (-not (Test-Path -LiteralPath $w13Path)) { Say '  WARN - w13-valuation-report.json not found; the run produced no validated report' }
  }
}
Say ''

# ---------------------------------------------------------------- Phase 4: W20 / thetaM (report only)
Say '--- Phase 4: W20 / thetaM - what evidence is required to unblock W20 (NO action taken here) ---'
Say '  W20 stays BLOCKED / THETA_M_UNESTABLISHED today. Every threshold (thetaM, thetaF, thetaA,'
Say '  max observation age) is UNSET; the D3 switch is UNSET; the instrument unit multiplier source'
Say '  is OPEN (NOT_ESTABLISHED); t choice is OPEN; maximum observation age is UNSET [E].'
Say ''
Say '  Required, in order - each item is evidence, not an assertion:'
Say '  1. A fresh W06 measurement at the current revision (Phase 2 above) with every in-scope'
Say '     identity RESOLVED and boundary 2x respected; plus the W04 revision-5 census must remain'
Say '     consistent (65/65/0 - re-run 03-w04 if the capture revision changed).'
Say '  2. A W13 run against the SAME capture (Phase 3 above): VALUED positions carry observed'
Say '     quote + GOOD eligible freshness; all unvalued positions stay null-never-zero, verbatim.'
Say '  3. Coverage re-measurement with n >= multiple qualified observations - recommended step (c)'
Say '     of docs/integration/W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md. No threshold is'
Say '     proposable at n=1 (the qualified observation) / n=0 (financial, engine output) today.'
Say '  4. W05 actual completion: financial dataset QUALIFICATION with source rights evidence'
Say '     (13/13 sectors measured; today 0/65, sector 13/13 UNMEASURED; W05-SCRIPTED-EXECUTION-RUNBOOK-2026-11-18.md).'
Say '     Production valuation relevance additionally needs engine outputs - W10 is NOT SUFFICIENT'
Say '     (53/115 authorized; 62 blocked) and W11 is refusal-only; no actual sector-engine output exists.'
Say '  5. Threshold PROPOSALS from actual-data evidence ONLY (thetaM, thetaF/thetaA, max age, D3'
Say '     switch), presented to the owner and EXPLICITLY approved and recorded - rule fixed in'
Say '     docs/integration/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md (thresholds only from'
Say '     actual-data evidence, owner approval before adoption; conservative-bound route unavailable).'
Say '     D1 (denominator = full eligible population, missing/stale included, never zero) and D2'
Say '     (no stale concession) are FIXED by that record; D3 side-by-side publication is FIXED;'
Say '     the D3 switch SYMBOL is UNSET and stays unset until evidence + owner decision.'
Say '  6. Unit multiplier source must be established or the specification stays as-is'
Say '     (no multiplier applied; unit <> 1 => exposure null, stays in population E, exact D blocked).'
Say '  7. W13 PASS does NOT establish thetaM. -ThetaM on 08-w13 is an injected TEST parameter and'
Say '     is NEVER an acceptance basis. The production gate'
Say '     (frontend/server/investment/w20MonetaryCoverageGate.ts) defaults thetaM to UNESTABLISHED,'
Say '     which yields BLOCKED - that is the honest result until step 5 is done.'
Say '  8. After step 5: a governed change sets the approved thetaM (with tests), the W20 gate is'
Say '     re-run on the SAME capture, the outcome is published (evidence branch), recorded in the'
Say '     master tracker (next free section), and accepted by explicit owner act. Until then:'
Say '     W20 = BLOCKED. W14 stays blocked; W11/W17 are independent tracks; W18 disposition is'
Say '     available (tracker section 16.392, PR #703).'
Say ''
Say '  NOT unblocked by this procedure: W20, thetaM, W12 numeric thresholds, W14, W11, or any'
Say '  publication. The W06 PASS here is measurement evidence, not policy; the W13 PASS is a'
Say '  verification result (PASS only if the script says so), not coverage acceptance.'
Say ''

# ---------------------------------------------------------------- Phase 5: local report
Say '--- Phase 5: run report ---'
if ($null -ne $script:managedSnapshot) {
  try {
    [void](Restore-IipsManagedEnvironment -Snapshot $script:managedSnapshot)
    $script:managedSnapshot = $null
    Say '  managed environment restored to the pre-run state (absent names removed; prior values restored)'
  } catch {
    Say ('  managed environment NOT restored: ' + $_.Exception.Message + ' - close this window and re-open it via the managed startup procedure')
  }
}
$reportDir = Join-Path $env:LOCALAPPDATA 'IIPS'
$reportPath = $null
try {
  if (-not (Test-Path -LiteralPath $reportDir)) { New-Item -ItemType Directory -Force -Path $reportDir | Out-Null }
  $reportPath = Join-Path $reportDir ('w09-w06-w13-rerun-' + $stamp + '.txt')
  [System.IO.File]::WriteAllText($reportPath, ($report -join [Environment]::NewLine), (New-Object System.Text.UTF8Encoding($false)))
  Say ('Report written      : ' + $reportPath)
} catch {
  Say ('Report NOT written  : ' + $_.Exception.Message + ' (the console log above is the record)')
}
Say ''
Say 'NOT done by this procedure (deliberately): git add/commit/push; any service start/stop; IPD'
Say 'write; .env.local or any env file read or loaded; any secret value printed/logged; publish; manifest seal of any'
Say 'kind beyond what the STL scripts themselves produce; -ThetaM; host acceptance claim.'
Say ''
Say 'After this run, to seal each new package independently (optional, read-only):'
Say '  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\snapshot-to-live\Verify-StlEvidenceManifest.ps1 -PackageDir <new package path>'
Say ''
Say 'Terminal stays open - do not close this window.'
