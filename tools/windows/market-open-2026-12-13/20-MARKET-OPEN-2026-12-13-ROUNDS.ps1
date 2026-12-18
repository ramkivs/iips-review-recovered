<#
.SYNOPSIS
  MARKET-OPEN 2026-12-13 - multi-round cache-warming driver.
  THIS SCRIPT CONSUMES MARKET-DATA BUDGET ACROSS SEVERAL ROUNDS.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE, after a PASSING preflight.

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\20-MARKET-OPEN-2026-12-13-ROUNDS.ps1

  WHY ROUNDS AT ALL
    The vendor refuses from roughly contact 29, so ONE read cannot serve 65 identities and the W20
    gate cannot open - it requires unknownInE === 0, i.e. every eligible holding valued on ONE
    capture. IPD caches observations for 900 s. So the identity set is warmed across rounds inside a
    single 900 s window, and a later round reads a warm cache.

    This is not a retry storm: no identity is re-requested within a round, and the W-29 boundary is
    untouched. Each round is one ordinary measurement.

    IT IS AN ASSUMPTION THAT THIS WORKS. Nobody has verified that a warm identity costs zero
    dispatches rather than merely answering from cache. Round 1 tells you: compare its
    quoteDispatches against served + refused. If dispatches stay at ~65 every round, warming is not
    reducing cost and you should stop after round 2 rather than pay for a third.

  WHY IT CALLS THE RUNNER AND NOT THE HTTP ROUTE
    The route returns a projected view. The W20 gate needs the PositionValuationReport, which the
    route never exposes - so an HTTP-driven script could save a response that `replay` cannot read.
    `w20-gate.ts run` measures via the SAME engine and readers as the route, persists the report
    verbatim, evaluates the gate, and writes both. Each round here is exactly one `run`. The script
    aggregates; it does not re-implement measurement.

  THE CUMULATIVE SPEND GUARD
    The real risk with rounds is silent overrun: each round looks affordable, the total does not.
    -MaxTotalTokens is checked before and after each round, but is NOT an in-flight hard cap.
    The first round has no cost estimate and can exceed the configured value before it stops.

  WHAT IT DOES NOT DO
    - no retry inside a round, no refresh, no batching; the W-29 boundary is untouched;
    - no portfolio mutation;
    - no interpretation of the result as acceptance (DUV-9).

  OUTPUT
    <EvidenceRoot>\phase-4-valuation\ROUNDS-<utc>\
      round-<n>\                       everything the runner wrote for that round
        w13-report-<rev>-<readId>.json   THE durable artifact (feed this to replay)
        w20-measurement-<readId>.json    counters + spend accounting
        w20-gate-<readId>.json           the gate evaluation
        w20-target-diagnostic-<readId>.json   sanitized target summary (best-effort)
      best-report.json                 the report from the most-covered round
      w20-final-<thetaM>.json          gate re-evaluated over best-report (free)
      RUN-NOTE.md                      the note to complete and file

.EXAMPLE
  ... -ROUNDS.ps1 -Rounds 3 -WaitSeconds 120 -MaxTotalTokens 150 -ThetaM 1
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  # Explicit data domain for the current-listing evidence; inherited by each W20 round.
  [string]$DataRoot = '',
  [string]$PortfolioId = '',
  # Bounded by the CEILING, not by an arbitrary constant. The earlier (1,5) was a number I
  # picked when a run was expected to be 3 rounds; it refused a legitimate 8-round run with a
  # parameter-validation error before doing anything. Spend is already governed by
  # -MaxTotalTokens, so the round count needs only a sanity upper bound.
  [ValidateRange(1, 50)][int]$Rounds = 3,
  [ValidateRange(30, 600)][int]$WaitSeconds = 120,
  # Cumulative dispatch budget checked before and after rounds, NOT an in-flight hard cap.
  [ValidateRange(1, 20000)][int]$MaxTotalTokens = 150,
  # Omit to keep theta-M UNESTABLISHED (honest, and free to change later via replay).
  [string]$ThetaM = '',
  [ValidateRange(60, 600)][int]$RunnerTimeoutSeconds = 300,
  # DPAPI-protected transport token. Decrypted into THIS process only when the variable is
  # absent, because `run` inherits this environment and refuses to measure without it.
  [string]$TransportTokenSecretPath = 'H:\IIPS\runtime\secrets\market-data-transport-token.dpapi',
  [switch]$SkipTransportTokenResolution,
  # Owner binding. `createPortfolioValuationSources` and the IPC port read these DIRECTLY from
  # process.env (`readBindingPrecondition(process.env)`, `resolveIpcEndpoint(... process.env)`),
  # so they must exist in THIS process - a healthy API does not imply they exist in a shell.
  [string]$IpcEndpoint = '\\.\pipe\iips-user-portfolio-v1',
  [switch]$SkipOwnerBindingResolution,
  # Consecutive zero-gain rounds before stopping. 2 means: one round of no progress is tolerated
  # (could be a transient refusal mix), two is treated as saturation.
  [ValidateRange(1, 10)][int]$SaturationRounds = 2,
  [string]$VendorTokensBefore = '',
  [string]$VendorResetUtc = '',
  [string]$Operator = $env:USERNAME
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')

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
Write-Host ' MARKET-OPEN 2026-12-13 - MULTI-ROUND WARMING READ'
Write-Host (" *** SPENDS: target budget {0} quote dispatches across {1} rounds; can exceed during a round ***" -f $MaxTotalTokens, $Rounds)
Write-Host '====================================================================='

# `$frontend` must exist before Gate -1 probes the resolver, which runs in the frontend tree.
$frontend = Join-Path $IrrRoot 'frontend'

# This runner is a separate process from the app. Require an explicit data domain rather
# than falling back to the frontend cwd and silently ignoring the listing control.
if (-not [string]::IsNullOrWhiteSpace($DataRoot)) {
  $env:IIPS_DATA_DIR = $DataRoot
}
if ([string]::IsNullOrWhiteSpace($env:IIPS_DATA_DIR)) {
  Write-Host '[FAIL] Supply -DataRoot or set IIPS_DATA_DIR for current-listing evidence. No market data requested.'
  exit 1
}


# ---------------------------------------------------------------------------------------------
# Gate -1: the transport credential, WITHOUT EVER PRINTING IT.
#
# `run` calls measurePositionValuation in THIS process, so it inherits THIS environment. If
# IIPS_MARKET_DATA_TRANSPORT_TOKEN is absent, every identity resolves to NOT_CONFIGURED and the
# read produces worthless empty coverage. connectionAttempted stays false, so it costs no vendor
# token - it costs the WINDOW, which at market open is the scarce thing.
#
# The server is not a proxy for this: the API loads .env.local and reads the secret itself, so a
# healthy API says nothing about whether this shell can measure. That divergence is exactly what
# produced a NOT_CONFIGURED result after a passing preflight.
#
# WHY THIS IS A SEPARATE, CAREFUL FUNCTION
#   An earlier probe printed the whole config object, and MarketDataTransportConfiguration.token
#   is the plaintext credential by design - so it wrote a live bearer token to the terminal and
#   into a transcript. This code therefore NEVER stringifies the config. It reports a boolean and
#   an error code only. There is no path here that can render the secret.
# ---------------------------------------------------------------------------------------------
function Test-TransportConfiguration {
  # Returns $true only when the resolver reports ok. Never returns or prints the credential.
  Push-Location $frontend
  try {
    # Single-quoted JavaScript literals survive Windows PowerShell 5.1 native argument parsing.
    $js = "const {resolveIpdMarketDataTransportConfig:r}=require('./server/market-data/dhanMarketDataTransport.ts');const c=r(process.env);console.log('OK='+(c.ok?'true':'false')+' CODE='+(c.ok?'-':c.code));"
    $out = (& npx tsx -e $js 2>&1 | Out-String)
    if ($out -match 'OK=true') { return $true }
    $reason = 'resolver refused'
    $m = [regex]::Match($out, 'CODE=(\S+)')
    if ($m.Success) { $reason = $m.Groups[1].Value }
    Write-Host ("  transport resolver: NOT CONFIGURED ({0})" -f $reason)
    return $false
  }
  catch {
    Write-Host ("  transport probe failed: {0}" -f $_.Exception.Message)
    return $false
  }
  finally { Pop-Location }
}

Write-Host ''
Write-Host '0. Transport credential (no spend, no vendor request)'
$tokenPresent = -not [string]::IsNullOrWhiteSpace(
  [Environment]::GetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_TOKEN', 'Process'))

if ($tokenPresent) {
  Write-Host '  [PASS] IIPS_MARKET_DATA_TRANSPORT_TOKEN already present in this process (value not read or printed)'
}
elseif ($SkipTransportTokenResolution) {
  Write-Host '  [WARN] token absent and -SkipTransportTokenResolution was passed; the read will produce NOT_CONFIGURED'
}
elseif (-not (Test-Path -LiteralPath $TransportTokenSecretPath -PathType Leaf)) {
  Write-Host ("  [FAIL] token absent AND no DPAPI file at {0}" -f $TransportTokenSecretPath)
  Write-Host '         The read would measure nothing. Nothing spent.'
  Write-Host '         Start the API from the managed startup script (which provisions this), or pass'
  Write-Host '         -TransportTokenSecretPath pointing at the encrypted token.'
  exit 1
}
else {
  # Decrypt into THIS process only. Mirrors the operator's own snippet: BSTR is zeroed and the
  # SecureString disposed in finally, and the plaintext is never written to a host stream.
  $secure = $null
  $pointer = [IntPtr]::Zero
  $plain = $null
  try {
    $encrypted = (Get-Content -LiteralPath $TransportTokenSecretPath -Raw -ErrorAction Stop).Trim()
    $secure = ConvertTo-SecureString -String $encrypted -ErrorAction Stop
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)

    if ([string]::IsNullOrWhiteSpace($plain) -or $plain -match '[^\x21-\x7e]') {
      throw 'the decrypted transport token is empty or contains invalid characters'
    }
    [Environment]::SetEnvironmentVariable('IIPS_MARKET_DATA_TRANSPORT_TOKEN', $plain, 'Process')
    Write-Host '  [PASS] token decrypted into this process from the DPAPI file (value never printed)'
  }
  catch {
    Write-Host ("  [FAIL] could not obtain the transport token: {0}" -f $_.Exception.Message)
    Write-Host '         Nothing spent.'
    exit 1
  }
  finally {
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    if ($null -ne $secure) { $secure.Dispose() }
    $plain = $null
    $encrypted = $null
  }
}

# Assert the RESOLVER agrees, not just that a variable exists. A present-but-invalid token (blank,
# whitespace, wrong charset) still fails closed here rather than after the spend.
if (-not (Test-TransportConfiguration)) {
  Write-Host '  [FAIL] the transport is not usable from this process. Nothing spent.'
  Write-Host '         Do NOT proceed: the read would report NOT_CONFIGURED for every identity.'
  exit 1
}
Write-Host '  [PASS] transport resolver: configured and usable'

Write-Host ''
Write-Host '0b. Owner binding (no spend, no IPC read)'
$bindingName = 'IIPS_G3_IPC_BINDING_PROVISIONED'
$endpointName = 'IIPS_G2_IPC_ENDPOINT'

if ($SkipOwnerBindingResolution) {
  Write-Host '  [WARN] -SkipOwnerBindingResolution: the run will likely fail OWNER CONTEXT UNAVAILABLE'
}
else {
  # The binding precondition must be AFFIRMATIVELY set: exactly true/1/yes. A value of 'false' is
  # not "present" for this purpose, and treating it as present would be the same class of mistake
  # as reading a file for a value the process does not have.
  $bindingRaw = [Environment]::GetEnvironmentVariable($bindingName, 'Process')
  if ([string]::IsNullOrWhiteSpace($bindingRaw)) {
    [Environment]::SetEnvironmentVariable($bindingName, 'true', 'Process')
    Write-Host '  [SET ] IIPS_G3_IPC_BINDING_PROVISIONED=true for this process'
  }
  elseif (@('true', '1', 'yes') -notcontains $bindingRaw.Trim().ToLowerInvariant()) {
    Write-Host ("  [FAIL] {0} is present but is not affirmative ('{1}')." -f $bindingName, $bindingRaw)
    Write-Host '         The route fails closed on anything but true/1/yes. Nothing spent.'
    Write-Host '         This looks like a deliberately narrowed environment, not a misconfiguration,'
    Write-Host '         so it is NOT overridden here.'
    exit 1
  }
  else {
    Write-Host '  [PASS] IIPS_G3_IPC_BINDING_PROVISIONED already affirmative'
  }

  $endpointRaw = [Environment]::GetEnvironmentVariable($endpointName, 'Process')
  if ([string]::IsNullOrWhiteSpace($endpointRaw)) {
    [Environment]::SetEnvironmentVariable($endpointName, $IpcEndpoint, 'Process')
    $endpointRaw = $IpcEndpoint
    Write-Host ("  [SET ] IIPS_G2_IPC_ENDPOINT={0}" -f $IpcEndpoint)
  }
  else {
    Write-Host ("  [PASS] IIPS_G2_IPC_ENDPOINT already set ({0})" -f $endpointRaw)
  }

  # Shape check, not a connection. The IPC client throws ENDPOINT_NOT_CONFIGURED for a URL or a
  # host:port, so catching that here turns a runtime throw into a readable precondition failure.
  if ($endpointRaw -match '://' -or $endpointRaw -match '^[^/\\]+:\d+$') {
    Write-Host ("  [FAIL] IIPS_G2_IPC_ENDPOINT must be a pipe path, not '{0}'" -f $endpointRaw)
    Write-Host '         Nothing spent.'; exit 1
  }
  if (-not $endpointRaw.StartsWith('\\.\pipe\')) {
    Write-Host ("  [FAIL] IIPS_G2_IPC_ENDPOINT must start with \\.\pipe\ (got '{0}')" -f $endpointRaw)
    Write-Host '         Nothing spent.'; exit 1
  }
  Write-Host '  [PASS] endpoint shape is a named pipe'
}

# Assert through the SAME function the sources call, so this cannot drift from the real check.
# It returns only a boolean - no secret is involved or printed.
Push-Location $frontend
try {
  $bjs = "const {readBindingPrecondition:b}=require('./server/user-portfolio/ownerContextFromBinding.ts');const p=b(process.env);console.log('BINDING='+(p.bindingProvisioned?'true':'false'));"
  $bout = (& npx tsx -e $bjs 2>&1 | Out-String)
  if ($bout -notmatch 'BINDING=true') {
    Write-Host '  [FAIL] readBindingPrecondition(process.env) does not report the binding as provisioned.'
    Write-Host '         The runner would stop with OWNER CONTEXT UNAVAILABLE. Nothing spent.'
    Write-Host '         --- probe output ---'
    Write-Host $bout.Trim()
    exit 1
  }
  Write-Host '  [PASS] readBindingPrecondition(process.env) -> provisioned'
}
catch {
  Write-Host ("  [FAIL] owner-binding probe failed: {0}" -f $_.Exception.Message); exit 1
}
finally { Pop-Location }

# ---------------------------------------------------------------------------------------------
# Gate 0: merged main, clean
# ---------------------------------------------------------------------------------------------
Push-Location $IrrRoot
try {
  $branch = (& git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
  $tree = Get-TrackedDirty -RepoRoot $IrrRoot
  $head = (& git rev-parse HEAD 2>$null | Out-String).Trim()
}
finally { Pop-Location }

if ($branch -ne 'main') { Write-Host "REFUSING: branch '$branch', not main. Nothing spent."; exit 1 }
if (-not (@($tree.Dirty).Count -eq 0)) {
  Write-Host 'REFUSING: TRACKED files modified. Nothing spent.'; Write-Host $tree.Dirty; exit 1
}
Write-Host (" Untracked: {0}" -f (Format-UntrackedNote $tree.Untracked))
Write-Host " Tree: main @ $head (clean)"

$runner = Join-Path $frontend 'server\investment\cli\w20-gate.ts'
if (-not (Test-Path $runner)) {
  Write-Host " REFUSING: W20 runner not found at $runner. Nothing spent."
  Write-Host ' Pull main first: this script drives the runner, it does not re-implement it.'
  exit 1
}

$pkgDir = Join-Path (Join-Path $EvidenceRoot 'phase-4-valuation') "ROUNDS-$stamp"
if (-not (Test-Path $pkgDir)) { New-Item -ItemType Directory -Path $pkgDir -Force | Out-Null }

# ---------------------------------------------------------------------------------------------
# Spend acknowledgement
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host (" Plan:      {0} rounds, {1}s apart (inside the 900s cache window)" -f $Rounds, $WaitSeconds)
Write-Host (" Budget:    {0} quote dispatches total; NOT an in-flight hard cap" -f $MaxTotalTokens)
Write-Host (" Portfolio: {0}" -f $(if ($PortfolioId -eq '') { '<server default>' } else { $PortfolioId }))
Write-Host (" theta-M:   {0}" -f $(if ($ThetaM -eq '') { 'UNESTABLISHED (apply later for free via replay)' } else { $ThetaM }))
Write-Host ''
# ---------------------------------------------------------------------------------------------
# VENDOR BUDGET - recorded from a PARAMETER, not prompted for.
#
# An earlier version asked for it interactively. That was wrong twice over: the operator cannot
# read the vendor budget by hand, and the question it was meant to answer - whether run C's
# collapse was an exhausted quota - was settled instead by the failure codes (they were
# freshness rejections, not refusals). Asking for an unobtainable number just blocks the run.
#
# Pass -VendorTokensBefore / -VendorResetUtc if you have them; otherwise the note says UNKNOWN,
# which is honest and costs nothing.
# ---------------------------------------------------------------------------------------------
$ack = Read-Host ' Type SPEND to acknowledge the cumulative cost, or anything else to abort'
if ($ack -ne 'SPEND') { Write-Host ' Aborted. Nothing was spent.'; exit 3 }

# ---------------------------------------------------------------------------------------------
# Rounds
# ---------------------------------------------------------------------------------------------
$cumulativeDispatches = 0
$roundsRun = 0
$history = New-Object System.Collections.ArrayList
$stopReason = ''
$best = $null
$lastDispatches = $null
$prevValued = $null
$prevGain = $null
$zeroGainRounds = 0

for ($round = 1; $round -le $Rounds; $round++) {

  # ESTIMATE BEFORE SPENDING.
  #
  # The first version only refused when the ceiling was ALREADY spent ($remaining -le 0), so a
  # round could overshoot by a full round's cost - a 150 ceiling reached 195. That is not a hard
  # ceiling and the docstring claimed it was.
  #
  # Cost is now estimated from the previous round's ACTUAL dispatches. Round 1 has no estimate,
  # so it is always allowed; from round 2 on, a round that cannot be afforded is refused BEFORE
  # it spends. An estimate is not a measurement - the post-round check still enforces the real
  # total - but it prevents the common case of paying for a round the ceiling cannot cover.
  $estimatedCost = if ($null -ne $lastDispatches) { $lastDispatches } else { 0 }
  $remaining = $MaxTotalTokens - $cumulativeDispatches
  if ($estimatedCost -gt 0 -and $estimatedCost -gt $remaining) {
    $stopReason = ("round {0} would cost about {1} dispatches but only {2} remain of the {3} ceiling - refused BEFORE spending" -f $round, $estimatedCost, $remaining, $MaxTotalTokens)
    Write-Host ''
    Write-Host " STOP: $stopReason"
    Write-Host ' Raise -MaxTotalTokens if you want this round to run.'
    break
  }
  if ($remaining -le 0) {
    $stopReason = "cumulative ceiling reached before round $round ($cumulativeDispatches/$MaxTotalTokens)"
    Write-Host ''
    Write-Host " STOP: $stopReason"
    break
  }

  Write-Host ''
  Write-Host ("--- round {0} of {1}   (spent so far: {2}/{3}) ---" -f $round, $Rounds, $cumulativeDispatches, $MaxTotalTokens)

  $roundDir = Join-Path $pkgDir "round-$round"
  if (-not (Test-Path $roundDir)) { New-Item -ItemType Directory -Path $roundDir -Force | Out-Null }

  $runArgs = @('tsx', $runner, 'run', '--out', $roundDir, '--round', [string]$round)
  if ($PortfolioId -ne '') { $runArgs += @('--portfolio', $PortfolioId) }
  if ($ThetaM -ne '') { $runArgs += @('--thetaM', $ThetaM) }

  $runnerOut = ''
  $runnerExit = $null
  Push-Location $frontend
  try {
    $runnerOut = (& npx @runArgs 2>&1 | Out-String)
    $runnerExit = $LASTEXITCODE
  }
  catch {
    $runnerOut = "runner threw: $($_.Exception.Message)"
    $runnerExit = 2
  }
  finally { Pop-Location }

  Write-Host $runnerOut
  Set-Content -Path (Join-Path $roundDir 'runner-output.txt') -Value $runnerOut -Encoding UTF8
  $roundsRun = $round

  # --- read what the runner persisted, rather than parsing its console text ---------------------
  $summaryFile = Get-ChildItem -Path $roundDir -Filter 'w20-measurement-*.json' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  $gateFile = Get-ChildItem -Path $roundDir -Filter 'w20-gate-*.json' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  $reportFile = Get-ChildItem -Path $roundDir -Filter 'w13-report-*.json' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1

  if (-not $summaryFile) {
    # exit 2 with nothing written = a precondition failed. Nothing was spent - but SAY WHY.
    # The first version of this stopped with a bare exit code, which at market open is the least
    # useful possible message: it forces a guessing round-trip. The runner writes its reason to
    # stderr; echo it, and point at the file that holds the full text.
    $stopReason = "round $round produced no measurement (runner exit $runnerExit) - nothing was spent"
    Write-Host ''
    Write-Host " STOP: $stopReason"
    Write-Host ' A precondition failed. This round is NOT evidence and NOT a W20 result.'
    Write-Host ''
    Write-Host ' --- runner output (verbatim) ---'
    if ([string]::IsNullOrWhiteSpace($runnerOut)) {
      Write-Host ' (the runner produced NO output at all - that itself is the finding)'
    }
    else {
      Write-Host $runnerOut.Trim()
    }
    Write-Host ' --- end runner output ---'
    Write-Host (" Full text: {0}" -f (Join-Path $roundDir 'runner-output.txt'))
    break
  }

  $summary = Get-Content $summaryFile.FullName -Raw | ConvertFrom-Json
  $gate = $null
  if ($gateFile) { $gate = Get-Content $gateFile.FullName -Raw | ConvertFrom-Json }

  $dispatches = [int]$summary.quoteDispatches
  $cumulativeDispatches += $dispatches
  $lastDispatches = $dispatches

  $valued = 0; $unvalued = 0; $positions = 0
  if ($summary.totals) {
    $valued = [int]$summary.totals.valued
    $unvalued = [int]$summary.totals.unvaluedActive
    $positions = [int]$summary.totals.positions
  }

  Write-Host ("  dispatches this round: {0}   CUMULATIVE: {1}/{2}" -f $dispatches, $cumulativeDispatches, $MaxTotalTokens)
  Write-Host ("  positions: {0}   valued: {1}   unvaluedActive: {2}" -f $positions, $valued, $unvalued)
  if ($gate) { Write-Host ("  gate: {0} {1}" -f $gate.result, (@($gate.reasonCodes) -join ',')) }

  $roundRecord = [pscustomobject]@{
    round                 = $round
    dispatchesThisRound   = $dispatches
    cumulativeDispatches  = $cumulativeDispatches
    positions             = $positions
    valued                = $valued
    unvaluedActive        = $unvalued
    gateResult            = $(if ($gate) { $gate.result } else { 'NOT_EVALUATED' })
    gateReasonCodes       = $(if ($gate) { (@($gate.reasonCodes) -join ',') } else { '' })
    reportPath            = $(if ($reportFile) { $reportFile.FullName } else { '' })
    runnerExit            = $runnerExit
  }
  [void]$history.Add($roundRecord)

  # WHICH holdings refuse, and why. Without this the run note says "2 unvalued" and nothing more,
  # which is not enough to decide whether a retry could ever work. The codes come from the report
  # the runner already persisted - no extra call.
  if ($reportFile) {
    try {
      $rep = Get-Content $reportFile.FullName -Raw | ConvertFrom-Json
      $stuck = @($rep.positions | Where-Object {
        $_.status -ne 'VALUED' -and $_.status -ne 'POSITION_INACTIVE'
      } | ForEach-Object {
        $code = ''
        if ($_.unavailable -and $_.unavailable.code) { $code = $_.unavailable.code }
        elseif ($_.failureCode) { $code = $_.failureCode }
        if ([string]::IsNullOrEmpty($code)) { $code = $_.status }
        $code
      })
      if ($stuck.Count -gt 0) {
        $stuck | Group-Object | ForEach-Object {
          Write-Host ("  unvalued: {0} x {1}" -f $_.Count, $_.Name)
        }
      }
    }
    catch { }
  }

  # Keep the round that valued the most holdings; ties go to the earlier (cheaper) round.
  if ($null -eq $best -or $valued -gt $best.valued) { $best = $roundRecord }

  # --- stop conditions -------------------------------------------------------------------------
  if ($cumulativeDispatches -gt $MaxTotalTokens) {
    $stopReason = "cumulative dispatches $cumulativeDispatches exceeded the ceiling $MaxTotalTokens"
    Write-Host ''
    Write-Host " STOP: $stopReason"
    break
  }

  if ($positions -gt 0 -and $unvalued -eq 0 -and $valued -gt 0) {
    $stopReason = "round $round valued every eligible holding - the W20 precondition is met, no further rounds needed"
    Write-Host ''
    Write-Host " SUCCESS: $stopReason"
    break
  }

  # WHAT ACTUALLY INDICATES PROGRESS.
  #
  # An earlier version warned when `dispatches >= positions`. That was wrong: `quoteDispatches`
  # is `calls.length` - a count of ATTEMPTS, one per eligible identity per capture - so it is
  # pinned at 65 and can never show a cache saving. It told the operator to stop while warming
  # was visibly working (27 -> 45 -> 54 across three rounds).
  #
  # The signal that moves is how many holdings get VALUED, and the per-round GAIN in that number.
  # If the gain does not shrink, more rounds are worth buying. If it shrinks toward zero, the
  # limit is structural and further rounds are a rising cost for a shrinking return.
  if ($null -ne $prevValued -and $positions -gt 0) {
    $gain = $valued - $prevValued
    Write-Host ("  valued gain this round: {0}{1}" -f $(if ($gain -ge 0) { '+' } else { '' }), $gain)
    # SATURATION IS THE STOP SIGNAL, and it was missing.
    #
    # The previous version only compared gains when BOTH were positive (`$gain -gt 0`), so a gain
    # of exactly 0 - the thing that actually happened on rounds 7 and 8 at 63/65 - produced no
    # observation at all. The run continued to the full round budget, spending 65 dispatches per
    # round for nothing, which is the opposite of what this diagnostic exists to prevent.
    #
    # Zero gain on consecutive rounds means round N+1 attempts the same identities in the same
    # conditions and gets the same answer. Continuing is pure cost.
    if ($gain -eq 0) {
      $zeroGainRounds += 1
      Write-Host ("  OBSERVATION: no new holdings valued this round ({0} in a row at {1}/{2})." -f $zeroGainRounds, $valued, $positions)
      if ($zeroGainRounds -ge $SaturationRounds) {
        $stopReason = ("saturated: {0} consecutive rounds valued nothing new ({1}/{2} holdings); further rounds retry the same identities in the same conditions" -f $zeroGainRounds, $valued, $positions)
        Write-Host ''
        Write-Host " STOP: $stopReason"
        break
      }
    }
    else {
      $zeroGainRounds = 0
      if ($round -ge 3 -and $null -ne $prevGain -and $prevGain -gt 0) {
        if ($gain -lt $prevGain) {
          Write-Host ("  OBSERVATION: gain is shrinking ({0} then {1}) - each round buys less than the last." -f $prevGain, $gain)
        }
        elseif ($gain -gt $prevGain) {
          Write-Host ("  OBSERVATION: gain is growing ({0} then {1}) - warming is still paying off." -f $prevGain, $gain)
        }
      }
    }
    $prevGain = $gain
  }
  $prevValued = $valued

  if ($round -lt $Rounds) {
    Write-Host ("  waiting {0}s before the next round (inside the 900s window)..." -f $WaitSeconds)
    Start-Sleep -Seconds $WaitSeconds
  }
}

# ---------------------------------------------------------------------------------------------
# Best report + final gate (free)
# ---------------------------------------------------------------------------------------------
$finalGateText = ''
if ($best -and $best.reportPath -ne '') {
  $bestCopy = Join-Path $pkgDir 'best-report.json'
  Copy-Item -Path $best.reportPath -Destination $bestCopy -Force

  Write-Host ''
  Write-Host '--- final W20 gate over the best round (replay: spends nothing) ---'
  $replayArgs = @('tsx', $runner, 'replay', '--report', $bestCopy, '--out', $pkgDir)
  if ($ThetaM -ne '') { $replayArgs += @('--thetaM', $ThetaM) }
  Push-Location $frontend
  try { $finalGateText = (& npx @replayArgs 2>&1 | Out-String) | Out-String }
  catch { $finalGateText = "replay failed: $($_.Exception.Message)" }
  finally { Pop-Location }
  Write-Host $finalGateText
  Set-Content -Path (Join-Path $pkgDir 'w20-final-output.txt') -Value $finalGateText -Encoding UTF8
}

# ---------------------------------------------------------------------------------------------
# Run note
# ---------------------------------------------------------------------------------------------
$note = New-Object System.Collections.ArrayList
[void]$note.Add('PHASE 4 / W20 - MULTI-ROUND WARMING RUN NOTE')
[void]$note.Add('')
[void]$note.Add("Date/time (UTC):      $stamp")
[void]$note.Add("Operator:             $Operator")
[void]$note.Add("Rounds planned:       $Rounds")
[void]$note.Add("Rounds run:           $roundsRun")
[void]$note.Add("Stop reason:          $(if ($stopReason -eq '') { 'completed all planned rounds' } else { $stopReason })")
[void]$note.Add("Cumulative budget:    $MaxTotalTokens dispatches (not an in-flight cap)")
[void]$note.Add("Vendor tokens before: $(if ($VendorTokensBefore -eq '') { 'UNKNOWN (not readable by this system)' } else { $VendorTokensBefore })")
[void]$note.Add("Vendor reset (UTC):   $(if ($VendorResetUtc -eq '') { 'UNKNOWN' } else { $VendorResetUtc })")
[void]$note.Add("Cumulative ACTUAL:    $cumulativeDispatches dispatches")
[void]$note.Add('')
[void]$note.Add('PER ROUND')
foreach ($h in $history) {
  [void]$note.Add(("  round {0}: dispatches {1} (cum {2}), positions {3}, valued {4}, unvaluedActive {5}, gate {6} [{7}]" -f `
    $h.round, $h.dispatchesThisRound, $h.cumulativeDispatches, $h.positions, $h.valued, $h.unvaluedActive, $h.gateResult, $h.gateReasonCodes))
}
[void]$note.Add('')
[void]$note.Add('BINDING (best round)')
if ($best) {
  [void]$note.Add("  Report:     $($best.reportPath)")
  [void]$note.Add("  positions $($best.positions), valued $($best.valued), unvaluedActive $($best.unvaluedActive)")
}
[void]$note.Add('')
[void]$note.Add('QUALIFIERS (state these verbatim when filing)')
if ($cumulativeDispatches -gt 0) {
  [void]$note.Add('- Portfolio state was not mutated; market data WAS consumed.')
}
else {
  # A note that says market data was consumed when nothing was dispatched is simply false, and a
  # false qualifier is worse than a missing one - it misdescribes the spend state to whoever reads
  # the filed note afterwards.
  [void]$note.Add('- Portfolio state was not mutated; NO market data was consumed (0 quote dispatches).')
}
[void]$note.Add('- A read is NOT acceptance evidence (DUV-9).')
[void]$note.Add('- theta-M is a policy value; changing it later via replay spends nothing.')
[void]$note.Add('- If the gate is BLOCKED on coverage, the run did not reach unknownInE === 0.')
[void]$note.Add('- BLOCKED on coverage never yields a partial ratio - the ratio is 1.0 by construction')
[void]$note.Add('  when the denominator exists, and absent otherwise.')
[void]$note.Add('')
if ($best -and $best.reportPath -ne '' -and (Test-Path (Join-Path $pkgDir 'best-report.json'))) {
  [void]$note.Add('NEXT (free, no spend)')
  [void]$note.Add('  cd ' + $frontend)
  [void]$note.Add('  npx tsx server\investment\cli\w20-gate.ts replay --report "' + (Join-Path $pkgDir 'best-report.json') + '" --thetaM <value>')
}
else {
  # Printing a replay command for a file that does not exist sends the operator to a dead end.
  [void]$note.Add('NEXT')
  [void]$note.Add('  No report was produced, so there is nothing to replay. Fix the precondition above and re-run.')
  [void]$note.Add('  Nothing was spent, so a re-run costs nothing extra.')
}
$noteText = $note -join "`r`n"
Set-Content -Path (Join-Path $pkgDir 'RUN-NOTE.md') -Value $noteText -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host (" ROUNDS COMPLETE: {0} round(s), {1}/{2} dispatches" -f $roundsRun, $cumulativeDispatches, $MaxTotalTokens)
if ($stopReason -ne '') { Write-Host " Stop: $stopReason" }
Write-Host ''
Write-Host $noteText
Write-Host ''
Write-Host (" Evidence: {0}" -f $pkgDir)
Write-Host '====================================================================='

exit 0
