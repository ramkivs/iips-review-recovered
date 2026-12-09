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

  EVIDENCE BINDING (all three stages, ONE capture, ONE run):
    - W09 writes its capture ONE level deeper than the package layout suggests: the capture CLI
      creates the dynamically named child directory
        <W09 pkg>\output\capture\w11-dep1-capture-<UTC stamp>-<id>\
      and puts SANITIZED-SUMMARY\w11-dep1-capture-summary.json and
      LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json INSIDE it.
    - After W09, this script searches ONLY that package's output\capture for the ONE directory
      carrying BOTH artifacts (Find-StlW09CaptureDirectory). Zero candidates, an incomplete
      candidate, or several candidates STOP the run with a specific diagnostic - no guessing, no
      whole-evidence-root search, no "newest" tie-break.
    - The sanitized summary must say CONSISTENT_CAPTURE and revision >= MinRevision (5). The
      LOCAL-ONLY exact capture is never opened: only its path, byte length and SHA-256 are used.
    - W06 is invoked with -CaptureDirectory/-CaptureSummaryPath/-CaptureExactPath (the resolved
      capture), -OrchestrationRunId and -W09PackageDir, and writes output\w06-capture-binding.json.
      This script then re-verifies that binding (directory + exact capture + summary + digest) and
      stops if the W06 package measured anything else.
    - W13 is invoked with -CaptureDirectory, -CaptureExactPath, -ObservationsDir,
      -W06CoverageReportPath, -W06BindingPath and -OrchestrationRunId, so it performs NO
      newest-capture / newest-observations discovery and cannot pair evidence from two runs.

  WHAT THIS PROCEDURE NEVER DOES: no git write of any kind; no service start/stop; no IPD
  modification (IPD is inspected as a path only); no env file (.env.local or any other) is read
  or loaded; the process environment is BRIDGED to the managed-startup values and restored to
  its pre-run state when this script ends (nothing is persisted); no secret value is printed,
  logged or accepted on a command line - a missing NAME is the only thing ever reported;
  no publish; no -ThetaM; no host acceptance is claimed by this script; the two clean W06
  target files are read-checked (read-only) and never modified.

  IF A PRECONDITION IS ABSENT, THE AFFECTED LEG AND EVERYTHING AFTER IT IS SKIPPED AND THE
  EXACT RESUME STEPS ARE PRINTED. Nothing is retried, repaired or re-labelled.

  EXECUTION PROVENANCE (2026-12-09, second correction):
    The first provenance attempt still ascended a FIXED number of levels, so a runner sitting
    directly in the repository root resolved its root to C:\tmp - one level too far - and it called
    Test-StlPathUnder without importing STL-HELPERS.psm1 at all (that run only 'worked' in earlier
    sessions because an ambient module from an older checkout happened to be loaded, which is also
    how a pre-correction W06 was executed). Now:
      - the root is found by ASCENDING from the runner's own directory to the first directory that
        contains tools\windows\snapshot-to-live\STL-HELPERS.psm1 - no fixed depth, no literal path;
      - the resolved root must be a git worktree with a full 40-char HEAD, and must carry the IRR
        project structure (tools\windows\snapshot-to-live, package.json, frontend\package.json);
      - STL-HELPERS.psm1 is imported from the RESOLVED root after the root is known and before the
        first helper call, after removing any ambient STL-HELPERS module, and the import is verified
        by path and by Get-Command for every helper the runner uses;
      - the runner prints runner path, runner directory, resolved root + source, branch, full HEAD,
        and the SHA-256 of every stage script;
      - ANY provenance failure sets $script:abort and Phase 0 refuses to proceed to W09.

  EXECUTION PROVENANCE (2026-12-09, first correction):
    The runner used to default -RepoRoot to a hard-coded 'C:\tmp\iips-review-recovered'. A window
    opened in the isolated verification worktree therefore EXECUTED THE ORIGINAL CHECKOUT, and W06
    failed with "A parameter cannot be found that matches parameter name 'CaptureDirectory'" because
    an OLDER 04-w06 (without the same-run binding parameters) was the file that actually ran.
    Now:
      - -RepoRoot is EMPTY by default; the runner uses ITS OWN directory ($PSCommandPath), so it
        always executes the checkout it lives in;
      - an explicit -RepoRoot that differs from the runner's own checkout is refused outright
        (repo-root-worktree-mismatch) - it never silently executes another tree;
      - the runner prints its own path, the resolved repository root, the checkout HEAD, the
        SHA-256 of each stage script, and each stage's path BEFORE any stage runs;
      - every stage script must resolve INSIDE the resolved root (stage-contained:<file>), and each
        stage's DECLARED parameters are read from its own param block
        (w06-declares:<param> / w13-declares:<param>) before it is invoked. The
        'CaptureDirectory' failure mode - invoking an older stage - is therefore a Phase 0 FAIL,
        not a W06 runtime error halfway through the run.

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
  # OPTIONAL in the parameter sense only: when omitted the runner uses ITS OWN directory
  # ($PSScriptRoot), i.e. the checkout it actually lives in. The previous hard-coded default
  # ('C:\tmp\iips-review-recovered') is what made a run inside the isolated verification worktree
  # silently execute the ORIGINAL checkout's scripts. Supply it explicitly when you launch the
  # runner from elsewhere; it is then validated against the runner's own location (Phase 0).
  [string]$RepoRoot    = '',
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
$script:exitCode    = 0
# identity of THIS orchestration run: both stages are passed it, and the W06 package records it so
# W13 can prove the two stages belong to the same run (never a cross-run pairing).
$RunId = ('RUN-' + $stamp + '-' + ([guid]::NewGuid().ToString('N').Substring(0, 8)))
# ---- execution provenance (resolved BEFORE anything runs; fail closed when inconsistent) -------
# The runner must execute the checkout it lives in unless the operator requested another one, and
# must never fall back to a hard-coded path.
#
# ROOT RESOLUTION walks UP from the runner's own directory and stops at the first directory that
# looks like this project (tools\windows\snapshot-to-live\STL-HELPERS.psm1 present). It does not
# assume a fixed depth: this runner lives directly in the repository root today, and a future copy
# under tools\ or scripts\ still resolves correctly. Ascending a fixed number of levels is what
# produced 'repository root: C:\tmp' (one level too far) on the 2026-12-09 run.
$script:runnerPath = [System.IO.Path]::GetFullPath($PSCommandPath)
$script:runnerDir  = [System.IO.Path]::GetFullPath((Split-Path -Parent $script:runnerPath))
$script:repoMarkerRel = 'tools\windows\snapshot-to-live\STL-HELPERS.psm1'
function Find-RepoRootAbove {
  param([Parameter(Mandatory = $true)][string]$StartDir)
  $d = [System.IO.Path]::GetFullPath($StartDir)
  while (-not [string]::IsNullOrWhiteSpace($d)) {
    if (Test-Path -LiteralPath (Join-Path $d $script:repoMarkerRel) -PathType Leaf) { Write-Output $d; return }
    $parent = Split-Path -Parent $d
    if ([string]::IsNullOrWhiteSpace($parent) -or [string]::Equals($parent, $d, [System.StringComparison]::OrdinalIgnoreCase)) { break }
    $d = $parent
  }
  Write-Output ''
}
$script:repoFromRunner = Find-RepoRootAbove -StartDir $script:runnerDir
$script:repoRootRequested = ''
$script:repoRootResolution = ''
if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
  $RepoRoot = $script:repoFromRunner
  $script:repoRootResolution = 'runner-location'
}
if (-not [string]::IsNullOrWhiteSpace($RepoRoot)) { $script:repoRootRequested = [System.IO.Path]::GetFullPath($RepoRoot) }
$RepoRoot = $script:repoRootRequested
if ($script:repoRootResolution -eq '') { $script:repoRootResolution = 'explicit-argument' }
$script:repoHead = ''
$script:repoBranch = ''
$script:captureDir     = ''
$script:captureSummary = ''
$script:captureExact   = ''
$script:w09Package     = ''
$script:obsDir         = ''
$script:covPath        = ''
$script:w06Package     = ''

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
Say ('runner path         : ' + $script:runnerPath)
Say ('RepoRoot            : ' + $RepoRoot + '   (resolved from: ' + $script:repoRootResolution + ')')
Say ('checkout HEAD       : ' + $script:repoHead)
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

# ---- provenance: the tree that is about to run must be the tree the runner lives in -------------
# ---- provenance 1/3: ROOT RESOLUTION (no helper is used here - the module is not imported yet) ---
Say ('  runner path         : ' + $script:runnerPath)
Say ('  runner directory    : ' + $script:runnerDir)
if ($script:repoFromRunner -eq '') {
  $preFails.Add('repo-root-not-found - no ' + $script:repoMarkerRel + ' in ' + $script:runnerDir + ' or any parent')
  Say ('  CHECK FAIL  repo-root-not-found - this runner cannot locate the project it belongs to')
  Say ('              looked for ' + $script:repoMarkerRel + ' upwards from ' + $script:runnerDir)
  $script:abort = $true
}
Say ('  repository root     : ' + $RepoRoot + '   (resolved from: ' + $script:repoRootResolution + ')')
Say ('  root marker found   : ' + (Join-Path $RepoRoot $script:repoMarkerRel))
# FAIL CLOSED on a worktree/checkout mismatch. If -RepoRoot was supplied and it is not the checkout
# this runner file lives in, the run would execute one tree's scripts while the operator was told
# about another (the 2026-12-09 failure: the isolated worktree's window ran the ORIGINAL checkout's
# W06). Refuse, and name both paths so the operator can correct the invocation.
if (-not [string]::IsNullOrWhiteSpace($script:repoRootRequested) -and -not [string]::Equals(($script:repoRootRequested.TrimEnd('\')), $script:repoFromRunner, [System.StringComparison]::OrdinalIgnoreCase)) {
  $preFails.Add('repo-root-worktree-mismatch - requested ' + $script:repoRootRequested + ' but this runner lives in ' + $script:repoFromRunner)
  Say ('  CHECK FAIL  repo-root-worktree-mismatch - -RepoRoot is ' + $script:repoRootRequested)
  Say ('              but this runner file lives in ' + $script:repoFromRunner)
  Say '  Refusing to run: that would execute one checkout''s scripts from another checkout''s window.'
  Say '  Fix: either omit -RepoRoot (the runner then uses the repository it lives in), or launch the runner'
  Say '  that lives in the tree you mean to validate.'
  $script:abort = $true
}

# ---- provenance 2/3: GIT IDENTITY of the resolved root (branch + full HEAD; never UNKNOWN) ------
# Run against the RESOLVED root, not the caller's working directory.
$gitHeadOk = $false
try {
  $headOut = @(& git -C $RepoRoot rev-parse HEAD 2>&1)
  $script:repoHead = ('' + ($headOut -join ' ')).Trim()
  $branchOut = @(& git -C $RepoRoot rev-parse --abbrev-ref HEAD 2>&1)
  $script:repoBranch = ('' + ($branchOut -join ' ')).Trim()
  $insideOut = @(& git -C $RepoRoot rev-parse --is-inside-work-tree 2>&1)
  $insideWorkTree = ('' + ($insideOut -join ' ')).Trim()
} catch {
  $script:repoHead = ''; $script:repoBranch = ''; $insideWorkTree = ''
  Say ('  CHECK FAIL  git-identity - git could not be run against ' + $RepoRoot + ': ' + $_.Exception.Message)
}
$gitHeadOk = ($script:repoHead -match '^[0-9a-f]{40}$')
Check 'git-worktree'   ($insideWorkTree -eq 'true') ('the resolved root is a git worktree (' + $RepoRoot + ')') $false
$headShown = $script:repoHead
if ($headShown -eq '') { $headShown = '(empty - git produced no output)' }
Check 'checkout-head'  $gitHeadOk ('full HEAD of the executed checkout: ' + $headShown) $true
if (-not $gitHeadOk) {
  Say '  CHECK FAIL  checkout-head - the resolved root did not yield a full 40-character HEAD.'
  Say '              A run whose provenance cannot be stated is not allowed to start.'
  $script:abort = $true
}
Say ('  checkout branch     : ' + $script:repoBranch)
Say ('  checkout HEAD       : ' + $script:repoHead)

# ---- provenance 3/3: IMPORT THE HELPERS, THEN PROVE THE HELPER IS AVAILABLE ---------------------
# The runner calls Test-StlPathUnder below and Find-StlW09CaptureDirectory / Test-StlCaptureSummaryRevision
# / Test-StlSameRunCaptureBinding later. STL-HELPERS.psm1 must therefore be imported BEFORE the first
# helper call. It previously relied on whatever module happened to be ambient in the operator's
# session, so a session holding an older checkout's module made Test-StlPathUnder unresolvable.
# Deliberately NOT a CmdletBinding RequiredModules attribute: that would abort before this
# provenance report could name the real cause. The import above is the single, explicit, checked one.
$script:helpersImported = $false
$script:helpersSource = ''
if ((Test-Path -LiteralPath $helpers -PathType Leaf) -and -not $script:abort) {
  try {
    Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ } | Remove-Module -Force -ErrorAction SilentlyContinue
    $loaded = Import-Module -Name $helpers -Force -PassThru -DisableNameChecking -ErrorAction Stop
    $script:helpersSource = '' + $loaded.Path
    $script:helpersImported = $true
  } catch {
    Say ('  CHECK FAIL  helpers-import - Import-Module failed: ' + $_.Exception.Message)
    $preFails.Add('helpers-import - ' + $_.Exception.Message)
  }
}
Check 'helpers-import' $script:helpersImported ('STL-HELPERS imported from ' + $helpers) $true
if ($script:helpersImported) {
  $moduleOk = [string]::Equals([System.IO.Path]::GetFullPath($script:helpersSource), [System.IO.Path]::GetFullPath($helpers), [System.StringComparison]::OrdinalIgnoreCase)
  Check 'helpers-source' $moduleOk ('the imported module is THIS checkout''s file: ' + $script:helpersSource) $true
  $helperNames = @('Test-StlPathUnder', 'Find-StlW09CaptureDirectory', 'Test-StlCaptureSummaryRevision', 'Test-StlSameRunCaptureBinding')
  foreach ($hn in $helperNames) {
    $cmd = Get-Command -Name $hn -ErrorAction SilentlyContinue
    Check ('helper-available:' + $hn) ($null -ne $cmd) ('exported by ' + $script:helpersSource) $true
  }
  if (@($helperNames | Where-Object { $null -eq (Get-Command -Name $_ -ErrorAction SilentlyContinue) }).Count -gt 0) {
    Say '  CHECK FAIL  helper-available - a required helper is missing from the imported module; nothing will run.'
    $script:abort = $true
  }
}
if (-not $script:helpersImported) { $script:abort = $true }

# ---- provenance 4/4: the runner and every stage must live INSIDE the resolved root, and the root
# must actually be an IRR checkout (not merely a directory that happens to contain the marker path).
if ($script:helpersImported -and -not $script:abort) {
  # A MANDATORY project-structure contract. The previous list required a ROOT package.json, which this
  # repository does not have and never had - the IRR application manifest is frontend/package.json
  # (the root carries documentation, not a Node project). The check therefore failed on every run and
  # was registered as a WARN, so the run continued. Both faults are fixed here: the list is the real
  # structure, and every entry is FATAL. If any mandatory entry is absent, Phase 0 aborts before W09.
  $script:projectChecks = @(
    # identity of THIS repository, not merely "a directory that contains the marker path"
    @{ Name = 'tools-windows-snapshot-to-live'; Rel = 'tools\windows\snapshot-to-live'; Kind = 'Container' },
    # the IRR application manifest + its lockfile (this is the project manifest; there is no root one)
    @{ Name = 'frontend-package-json'; Rel = 'frontend\package.json'; Kind = 'Leaf' },
    @{ Name = 'frontend-package-lock'; Rel = 'frontend\package-lock.json'; Kind = 'Leaf' },
    # the W13 runtime manifest the host runner executes through tsx
    @{ Name = 'w13-host-runner'; Rel = 'tools\windows\snapshot-to-live\stl-host-verify.ts'; Kind = 'Leaf' },
    # IPD is consumed as a PINNED PACKAGE, never as a local checkout path: this file must be present
    @{ Name = 'dependency-preflight'; Rel = 'tools\windows\snapshot-to-live\stl-runtime-dependency-check.mjs'; Kind = 'Leaf' }
  )
  foreach ($pc in $script:projectChecks) {
    $pcPath = Join-Path $RepoRoot $pc.Rel
    $pcOk = $false
    if ($pc.Kind -eq 'Container') { $pcOk = (Test-Path -LiteralPath $pcPath -PathType Container) }
    if ($pc.Kind -eq 'Leaf') { $pcOk = (Test-Path -LiteralPath $pcPath -PathType Leaf) }
    Check ('irr-project:' + $pc.Name) $pcOk ($pc.Rel + ' under ' + $RepoRoot) $true
  }
  $script:expectedSnapshotDir = [System.IO.Path]::GetFullPath((Join-Path $RepoRoot 'tools\windows\snapshot-to-live'))
  Check 'snapshot-dir-resolved' ([string]::Equals($script:expectedSnapshotDir, [System.IO.Path]::GetFullPath($snapshot), [System.StringComparison]::OrdinalIgnoreCase)) $script:expectedSnapshotDir $true
  foreach ($p in @(@('runner', $script:runnerPath), @('stage', $scriptW09), @('stage', $scriptW06), @('stage', $scriptW13), @('helpers', $helpers))) {
    Check ('inside-root:' + $p[0] + ':' + (Split-Path -Leaf $p[1])) (Test-StlPathUnder -Path $p[1] -Parent $RepoRoot) ($p[1] + ' must resolve inside ' + $RepoRoot) $true
  }
}
Say ('  stage script W09    : ' + $scriptW09)
Say ('  stage script W06    : ' + $scriptW06)
Say ('  stage script W13    : ' + $scriptW13)
Say ('  helpers module      : ' + $helpers)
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
  $twoRel = @('tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1', 'tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1')
  $porcelain = & git -C $RepoRoot status --porcelain @twoRel 2>&1 | Out-String
  foreach ($line in ($porcelain -split "`n")) { if ($line.Trim() -ne '') { $twoDirty += $line.Trim() } }
} catch { Say ('  CHECK WARN  git-status - could not run (' + $_.Exception.Message + '); two-file preservation check skipped; no other leg depends on it') }
if ($twoDirty.Count -gt 0) { $preFails.Add('w06-target-files-dirty - ' + ($twoDirty -join ' | ') + ' - refusing to run against a modified W06 correction; restore the committed versions first'); Say '  CHECK FAIL  w06-target-files-dirty - see above; NOT modified by this procedure' }
if ($twoDirty.Count -eq 0) { Say '  CHECK PASS  w06-target-files-clean - the two W06 target files match HEAD (read-only check)' }

# ---- stage parameter preflight -----------------------------------------------------------------
# The 2026-12-09 failure was "A parameter cannot be found that matches parameter name
# 'CaptureDirectory'" from W06 - i.e. an OLDER 04-w06 script was executed while the runner believed
# it was the bound one. Provenance is now printed, and this preflight verifies the DECLARED
# parameters of each stage script by reading that file's own param block, so an out-of-date or
# foreign stage is caught before any stage runs.
function Get-DeclaredParameterNames([string]$path) {
  $names = New-Object System.Collections.Generic.List[string]
  $tokens = $null
  $errors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$tokens, [ref]$errors)
  foreach ($p in @($ast.ParamBlock.Parameters)) { $names.Add('' + $p.Name.VariablePath.UserPath) }
  Write-Output $names
}
$w06Required = @('EvidenceRoot', 'IrrRoot', 'IpdRoot', 'AsOf', 'PortfolioId', 'CaptureDirectory', 'CaptureSummaryPath', 'CaptureExactPath', 'OrchestrationRunId', 'W09PackageDir')
$w13Required = @('EvidenceRoot', 'IrrRoot', 'IpdRoot', 'CaptureDirectory', 'CaptureExactPath', 'ObservationsDir', 'W06CoverageReportPath', 'W06BindingPath', 'OrchestrationRunId')
$w06Declared = @(Get-DeclaredParameterNames $scriptW06)
$w13Declared = @(Get-DeclaredParameterNames $scriptW13)
foreach ($p in $w06Required) {
  Check ('w06-declares:' + $p) ($w06Declared -contains $p) ('04-w06 must declare -' + $p + ' (the same-run binding contract)') $true
}
foreach ($p in $w13Required) {
  Check ('w13-declares:' + $p) ($w13Declared -contains $p) ('08-w13 must declare -' + $p + ' (the same-run binding contract)') $true
}
# -ThetaM must never be supplied; it must still be DECLARED (it is an injected test parameter only)
Check 'w13-declares:ThetaM' ($w13Declared -contains 'ThetaM') '08-w13 keeps -ThetaM as a declared (never supplied) test parameter' $false
foreach ($pair in @(@('W09', $scriptW09), @('W06', $scriptW06), @('W13', $scriptW13), @('HELPERS', $helpers))) {
  try {
    $sha = (Get-FileHash -LiteralPath $pair[1] -Algorithm SHA256).Hash.ToLowerInvariant()
    Say ('  sha256 ' + $pair[0] + '             : ' + $sha)
  } catch { Say ('  CHECK WARN  sha256-' + $pair[0] + ' - could not hash ' + $pair[1]) }
}

# ---- dependency preflight: the W13 runtime must be able to RESOLVE its pinned dependencies ------
# The 2026-12-09 W13 failure was "Cannot find module 'iips-production-market-data/dhan-server'" in an
# isolated worktree that had never run `npm ci`: frontend/node_modules did not exist, so tsx could
# not resolve the pinned package subpath that IRR's server code imports. That is a PROVISIONING
# condition, not a code defect, and it is deterministic and local-only: `npm ci` in frontend/
# installs the pinned tarballs from GitHub and never touches an IPD checkout. This preflight fails
# closed BEFORE W09, so the run stops in Phase 0 instead of half way through W13.
$script:dependencyPreflight = Join-Path $snapshot 'stl-runtime-dependency-check.mjs'
$script:dependencyOk = $false
if (Test-Path -LiteralPath $script:dependencyPreflight -PathType Leaf) {
  try {
    $nodeForCheck = Get-StlNodeExe -TimeoutSeconds 30
    if (-not $nodeForCheck.Ok) {
      Say '  CHECK FAIL  dependency-preflight - no verified node.exe found; cannot evaluate the W13 runtime'
      $preFails.Add('dependency-preflight - Get-StlNodeExe found no verified node.exe')
    }
    if ($nodeForCheck.Ok) {
      Say ('  node for preflight  : ' + $nodeForCheck.Version + ' at ' + $nodeForCheck.Path)
      $depOut = Invoke-StlNative -FilePath $nodeForCheck.Path -ArgumentList @($script:dependencyPreflight, '--check', '--root', $RepoRoot) -TimeoutSeconds 120
      foreach ($depLine in @(('' + $depOut.StdOut) -split "`r?`n")) {
        if ($depLine.Trim() -ne '') { Say ('    ' + $depLine.TrimEnd()) }
      }
      $script:dependencyOk = ($depOut.ExitCode -eq 0)
      Check 'dependency-preflight' $script:dependencyOk 'W13 runtime dependencies resolve from the pinned package (npm ci provisioned)' $true
      if (-not $script:dependencyOk) {
        foreach ($errLine in @(('' + $depOut.StdErr) -split "`r`n")) {
          if ($errLine.Trim() -ne '') { Say ('    ' + $errLine.TrimEnd()) }
        }
      }
    }
  } catch {
    Say ('  CHECK FAIL  dependency-preflight - ' + $_.Exception.Message)
    $preFails.Add('dependency-preflight - ' + $_.Exception.Message)
  }
}
if (-not (Test-Path -LiteralPath $script:dependencyPreflight -PathType Leaf)) {
  Say ('  CHECK FAIL  dependency-preflight - missing ' + $script:dependencyPreflight)
  $preFails.Add('dependency-preflight - script missing')
}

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

# Every mandatory Phase 0 prerequisite is aggregated HERE, before any stage.
# The 2026-12-09 run printed "CHECK FAIL irr-project:package.json" and then ran W09 and W06 anyway.
# The reason was registration, not evaluation: that check was declared with $fatal = $false, so it
# was printed as a FAIL but never added to $preFails, and this gate therefore saw zero failures.
# A FAIL line that does not stop the run is worse than no check at all. Corrections:
#   1. the project-structure contract is the REAL structure and every entry is fatal;
#   2. this gate is the single place that turns collected failures into an abort;
#   3. the run now carries a non-zero exit code when Phase 0 failed (see the end of the script),
#      so a wrapper or operator can never mistake a refused run for a successful one.
if ($preFails.Count -gt 0) {
  $script:abort = $true
  Say ''
  Say ('PHASE 0 FAILED - ' + $preFails.Count + ' mandatory prerequisite(s) failed:')
  foreach ($pf in $preFails) { Say ('  - ' + $pf) }
  Say 'Refusing to proceed. Nothing was executed and nothing was written; the two W06 target files'
  Say 'were not touched. Fix the items above and re-run.'
}
if ($script:abort) { Say '  Phase 1 W09, Phase 2 W06 and Phase 3 W13 are SKIPPED (Phase 0 did not pass).' }
Say ''
function Find-NewPackage([string]$seqWsDir, [datetime]$since) {
  # The package created by THIS run: its directory modification time is not later than now and the
  # directory name carries the UTC execution stamp. Newest-first, and only packages created at or
  # after $since are eligible, so a previous run's package can never be picked up.
  $root = Join-Path (Join-Path $EvidenceRoot 'snapshot-to-live') $seqWsDir
  $cands = @()
  if (Test-Path -LiteralPath $root) {
    $cands = @(Get-ChildItem -LiteralPath $root -Directory | Where-Object { $null -ne $_ -and $_.CreationTimeUtc -ge $since } | Sort-Object -Property CreationTimeUtc -Descending)
  }
  if ($cands.Count -gt 0) { Write-Output $cands[0].FullName }
  if ($cands.Count -eq 0) { Write-Output '' }
}

# ---------------------------------------------------------------- Phase 1: W09 (fresh capture)
Say '--- Phase 1: STL-06 W09 - fresh read-only capture + two read cycles (must PASS; revision >= 5) ---'
Say ('  orchestration run id : ' + $RunId + '  (W06 records it; W13 must see the same id)')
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
  # the package directory, not the package's own creation stamp: the capture pass of the same
  # orchestration run must be observable as the NEWEST 06-W09 package (read-only sort, no writes).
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
      # ---- deterministic capture discovery (THIS package only; never the whole evidence root)
      # The capture CLI writes ONE dynamically named child directory under output\capture:
      #   output\capture\w11-dep1-capture-<stamp>-<id>\SANITIZED-SUMMARY\... + LOCAL-ONLY-...\
      # so a fixed path under output\capture finds nothing. Exactly one such directory must
      # carry BOTH artifacts; zero or several is a fail-closed stop.
      $captureRoot = Join-Path $pkgW09 'output\capture'
      $cap = Find-StlW09CaptureDirectory -CaptureRoot $captureRoot
      if (-not $cap.Found) {
        $script:chainBroken = $true
        Say ('  CAPTURE DISCOVERY FAILED - ' + $cap.Code)
        Say ('  ' + $cap.Reason)
        if ($cap.Code -eq 'NO_CAPTURE_CANDIDATE') {
          Say '  Expected exactly one directory under ' + $captureRoot + ' containing BOTH'
          Say '    SANITIZED-SUMMARY\w11-dep1-capture-summary.json'
          Say '    LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'
          Say '  W06 and W13 will NOT run. Inspect the W09 package capture-run.log; do not manufacture a capture.'
        }
        if ($cap.Code -eq 'AMBIGUOUS_CAPTURE') {
          Say '  Several capture directories carry both artifacts; refusing to guess which one this run produced.'
          Say '  W06 and W13 will NOT run. Keep exactly one capture per W09 package (re-run W09 into a fresh package).'
        }
        if ($cap.Code -eq 'CAPTURE_ROOT_MISSING') { Say '  The W09 package carries no output\capture directory at all; W06/W13 will NOT run.' }
      }
      if ($cap.Found) {
        $script:captureDir = $cap.CaptureDir
        $script:captureSummary = $cap.SummaryPath
        $script:captureExact = $cap.ExactCapturePath
        $script:w09Package = $pkgW09
        Say ('  capture directory    : ' + $cap.CaptureDirName + '  (only candidate under output\capture)')
        $revCheck = Test-StlCaptureSummaryRevision -SummaryPath $cap.SummaryPath -MinRevision $MinRevision
        Say ('  capture revision     : ' + $revCheck.Revision + '   (minimum ' + $MinRevision + ')   holdingsCountReported: ' + $revCheck.HoldingsCountReported + '   holdingsArrayLength: ' + $revCheck.HoldingsArrayLength)
        if (-not $revCheck.Ok) {
          $script:chainBroken = $true
          Say ('  FAIL - ' + $revCheck.Code + ': ' + $revCheck.Reason)
          Say '  STOP - W06/W13 will not run on a capture that fails the sanitized-summary gate.'
        }
        if ($revCheck.Ok) {
          Say ('  PASS - qualifying capture (CONSISTENT_CAPTURE, revision >= ' + $MinRevision + '); THIS EXACT capture feeds W06 and W13')
        }
        # LOCAL-ONLY: existence, size and digest only. The contents are never read, parsed,
        # printed, copied or published by this procedure.
        $exactBytes = (Get-Item -LiteralPath $cap.ExactCapturePath).Length
        Say ('  exact capture (LOCAL-ONLY, never leaves this host): ' + $cap.CaptureDirName + '\LOCAL-ONLY-DO-NOT-PUBLISH\' + (Split-Path -Leaf $cap.ExactCapturePath) + '  (' + $exactBytes + ' bytes; contents NOT read by this script)')
      }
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
  # the capture resolved in Phase 1 is passed EXPLICITLY: W06 is never allowed to pick another one
  $w06Args = @{
    EvidenceRoot = $EvidenceRoot
    IrrRoot = $RepoRoot
    IpdRoot = $IpdRoot
    AsOf = $AsOf
    PortfolioId = $PortfolioId
    CaptureDirectory = $script:captureDir
    CaptureSummaryPath = $script:captureSummary
    CaptureExactPath = $script:captureExact
    OrchestrationRunId = $RunId
    W09PackageDir = $script:w09Package
  }
  if ($script:captureDir -eq '') { $script:chainBroken = $true; Say '  FAIL - no capture was resolved in Phase 1; W06 refuses to discover one on its own. STOP.' }
  if ($script:captureDir -ne '') {
    try { & $scriptW06 @w06Args 2>&1 | Out-Host } catch { Say ('  W06 script ended with an error: ' + $_.Exception.Message) }
  }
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
      $script:obsDir = $obsDir
      $script:w06Package = $pkgW06
      $covPath = Join-Path $pkgW06 'output\identities-route-response.json'
      $bindPath = Join-Path $pkgW06 'output\w06-capture-binding.json'
      Say ('  observations dir     : ' + $obsDir)
      $bindCheck = Test-StlSameRunCaptureBinding -BindingPath $bindPath -CaptureDir $script:captureDir -ExactCapturePath $script:captureExact -SummaryPath $script:captureSummary
      if (-not $bindCheck.Ok) {
        $script:chainBroken = $true
        Say ('  FAIL - this W06 package is not bound to the Phase-1 capture: ' + $bindCheck.Code + ' - ' + $bindCheck.Reason)
        Say '  W13 will NOT run: a W06 measurement of a different capture is not same-run evidence.'
      }
      if ($bindCheck.Ok) { Say '  PASS - same-run binding verified: this W06 package names the Phase-1 capture directory, exact capture and sanitized summary (digest re-checked)' }
      if ($bindCheck.Ok) {
        # the binding must also carry THIS run's id and the Phase-1 W09 package; a W06 package that
        # measured the right capture under another run id is not same-run evidence either
        $boundRun = ''
        $boundW09 = ''
        try {
          $bindDoc = Get-Content -LiteralPath $bindPath -Raw | ConvertFrom-Json
          $boundRun = '' + $bindDoc.orchestrationRunId
          $boundW09 = '' + $bindDoc.w09PackageDir
        } catch { $boundRun = ''; $boundW09 = '' }
        if ($boundRun -ne $RunId) {
          $script:chainBroken = $true
          Say ('  FAIL - the W06 binding records run id "' + $boundRun + '", not this run "' + $RunId + '". W13 will NOT run.')
        }
        if ($boundRun -eq $RunId) { Say ('  PASS - the W06 binding records THIS run id (' + $RunId + ')') }
        if ($boundW09 -ne '' -and -not [string]::Equals(($boundW09.TrimEnd('\')), ('' + $script:w09Package).TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)) {
          $script:chainBroken = $true
          Say ('  FAIL - the W06 binding names W09 package "' + $boundW09 + '", not the Phase-1 package "' + $script:w09Package + '". W13 will NOT run.')
        }
      }
      if (-not (Test-Path -LiteralPath $covPath)) { $script:chainBroken = $true; Say ('  FAIL - the W06 identity-route response is missing: ' + $covPath) }
      if (Test-Path -LiteralPath $covPath) { $script:covPath = $covPath }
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
  # every W13 input is the EXPLICIT same-run path: no newest-capture / newest-observations discovery
  $w13Args = @{
    EvidenceRoot = $EvidenceRoot
    IrrRoot = $RepoRoot
    IpdRoot = $IpdRoot
    CaptureDirectory = $script:captureDir
    CaptureExactPath = $script:captureExact
    ObservationsDir = $script:obsDir
    W06CoverageReportPath = $script:covPath
    W06BindingPath = (Join-Path $script:w06Package 'output\w06-capture-binding.json')
    OrchestrationRunId = $RunId
  }
  Say '  binding passed to W13 : capture directory, exact capture, observations, W06 identity route, W06 binding (same run; no discovery)'
  try { & $scriptW13 @w13Args 2>&1 | Out-Host } catch { Say ('  W13 script ended with an error: ' + $_.Exception.Message) }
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

# ---------------------------------------------------------------- same-run evidence summary
Say '--- evidence binding summary (same run) ---'
Say ('  orchestration run id : ' + $RunId)
Say ('  W09 package          : ' + $(if ($script:w09Package -ne '') { $script:w09Package } else { '(none)' }))
Say ('  capture directory    : ' + $(if ($script:captureDir -ne '') { $script:captureDir } else { '(none resolved)' }))
Say ('  exact capture        : ' + $(if ($script:captureExact -ne '') { 'LOCAL-ONLY, present on this host (contents never read by this script)' } else { '(none)' }))
Say ('  W06 package          : ' + $(if ($script:w06Package -ne '') { $script:w06Package } else { '(none)' }))
Say ('  W13 inputs           : ' + $(if ($script:obsDir -ne '') { 'observations + identity route + binding of the W06 package above (explicit; no discovery)' } else { '(not reached)' }))
Say '  The three stages above share ONE capture; no stage selected its own newest evidence.'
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
Say ''
# Non-zero exit when the run was refused or broken, so a wrapper (or the operator's shell) can never
# mistake a Phase 0 refusal for a successful run. -NoExit keeps the window open either way.
if ($script:abort -or $script:chainBroken) {
  Say ('RESULT: NOT SUCCESSFUL (abort=' + $script:abort + ', chainBroken=' + $script:chainBroken + ') - exit code 1')
  $script:exitCode = 1
}
if (-not $script:abort -and -not $script:chainBroken) { $script:exitCode = 0 }
exit $script:exitCode
