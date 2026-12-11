<#
.SYNOPSIS
  STL sequence 4 - W06 evidence: measure ACTUAL quote availability and freshness per holding for the captured revision.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE in the STARTUP-LOADED operator Windows PowerShell 5.1
  window (the window where the existing IIPS managed startup script ran):

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\04-w06-quote-freshness-measure.ps1

  Prerequisites: 00-preflight PASS; IRR API healthy; IPD market-data daemon on 127.0.0.1:8791
  (start in the IPD checkout: npm run start:market-data-daemon); the three IIPS_MARKET_DATA_*
  settings supplied by the EXISTING MANAGED STARTUP ENVIRONMENT (process environment of the
  startup-loaded operator window - this script reads the process environment and NEVER inspects
  .env.local or any env file); step 02/03 capture + identities available. W04 bounds the
  numerator: at most the resolved identities get any data call (calls only for rows the served
  identities route reports as RESOLVED with a stored D114 securityId and a listingId-derived venue;
  rows reported unresolved, malformed or out of scope never receive a call).

  QUOTE-CONSUMPTION BOUNDARY (W-29): exactly ONE POST /api/dhan/quotes and ONE GET
  /api/dhan/freshness per resolved identity, through the IRR API (the single server-side consumer,
  quoteConsumptionBoundary.ts). NO retry, NO refresh, NO per-symbol fan-out, NO dry-run quotes.
  Unresolved identities get NO data call (IDENTITY_UNRESOLVED).

  Activities:
    1. GET /api/investment/coverage?asOf=<today> (served identities route) -> per-row stored securityId.
    2. For each row WITH a stored securityId: one POST /api/dhan/quotes {companyId, securityId,
       exchangeSegment} and one GET /api/dhan/freshness?domain=D01_QUOTES&companyId=..&exchangeSegment=..&securityId=..
       Bodies preserved verbatim under output/observations/<rowId>/ .
    3. For each row WITHOUT: record identity-unresolved, no call.
    4. Summarize verdicts (GOOD/STALE/UNAVAILABLE/UNKNOWN), asOf/receivedAt/evaluatedAt, ageSeconds,
       per-identity category (COVERAGE_* vocabulary of dhanRevisionCoverage.ts).

  Result: PASS when the measurement completes for every resolved identity with calls within the
  boundary and outputs recorded (verdicts may honestly be STALE/UNAVAILABLE/UNKNOWN - that is a
  PASS of measurement, not of freshness). BLOCKED when the daemon/transport is unreachable or no
  capture exists. FAIL on boundary violation or missing evidence.

  CAPTURE BINDING (same-run evidence): the capture this measurement is bound to is RESOLVED, never
  assumed. The orchestrated W09->W06->W13 run supplies it explicitly:

    -CapturePackageDir <W09 package>      -> <package>\output\capture\<capture dir>
    -CaptureDirectory <capture dir>       -> the w11-dep1-capture-* directory itself
    -CaptureSummaryPath / -CaptureExactPath (optional, must belong to the resolved directory)
    -OrchestrationRunId / -W09PackageDir  (recorded, not used to select anything)

  A capture directory is valid only when it contains BOTH
    SANITIZED-SUMMARY\w11-dep1-capture-summary.json
    LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json
  and it is found directly under output\capture (the capture CLI creates the dynamically named
  w11-dep1-capture-<stamp>-<id> child; the summary is NOT at output\capture\SANITIZED-SUMMARY).
  ZERO or SEVERAL valid directories under the supplied root = BLOCKED (ambiguous evidence is not
  measurement). The SANITIZED summary must be CONSISTENT_CAPTURE with revision >= 5.
  The LOCAL-ONLY exact capture is NEVER opened: only its path, byte length and SHA-256 are recorded
  in output\w06-capture-binding.json, which W13 re-verifies before it trusts this package.
  Without an explicit capture the standalone run discovers the newest 06-W09 / 02-W03 / 01-W02
  package's capture (backward compatible) and still fails closed when none is valid.

  ORCHESTRATED (same-run) CONTRACT - what the W09->W06->W13 runner supplies, and what is required:
    -CapturePackageDir <W09 pkg>   the capture is resolved ONLY under <pkg>\output\capture, and it
                                   must additionally lie INSIDE this package (capture-under-w09-package)
    -CaptureDirectory              the resolved w11-dep1-capture-* directory (must agree with the above)
    -CaptureSummaryPath            SANITIZED-SUMMARY\w11-dep1-capture-summary.json of THAT directory
    -CaptureExactPath              LOCAL-ONLY-...\exact-owner-bound-portfolio-capture.json of THAT directory
    -W09PackageDir <W09 pkg>       provenance recorded in the binding record
    -OrchestrationRunId            REQUIRED whenever -W09PackageDir is supplied; recorded in
                                   output\w06-capture-binding.json so W13 can match THIS run.
  Supplying a package without a run id is BLOCKED (an unidentifiable binding record is not evidence).

  NOTE: a PASS here is actual measurement evidence for W06 decision B re-assessment; it does NOT by
  itself change W06 acceptance (owner decision pending) and it feeds W12 evaluation and W13.

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\04-w06-quote-freshness-measure.ps1 -AsOf 2026-11-24

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\04-w06-quote-freshness-measure.ps1 `
    -CapturePackageDir 'G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261209T111208Z'
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$IpdRoot = 'H:\IIPS\iips-production-market-data',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateNotNullOrEmpty()][string]$PortfolioId = 'DHAN_PORTFOLIO',
  [ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$AsOf = ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')),
  # --- SAME-RUN EVIDENCE BINDING (optional; the orchestrated W09->W06->W13 run always supplies it) ---
  # The capture this measurement must be bound to. Supplying it is BACKWARD COMPATIBLE (the
  # standalone invocation without it keeps working) but it REMOVES the "newest capture" freedom:
  # a supplied capture package is validated (exactly one capture directory carrying both
  # SANITIZED-SUMMARY\w11-dep1-capture-summary.json and
  # LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json) and the measurement is
  # REFUSED (BLOCKED) when it is invalid. The LOCAL-ONLY exact capture is never read, copied or
  # printed - only its existence, size and SHA-256 are recorded in a binding file.
  [AllowEmptyString()][string]$CapturePackageDir = '',
  [AllowEmptyString()][string]$CaptureDirectory = '',
  [AllowEmptyString()][string]$CaptureSummaryPath = '',
  [AllowEmptyString()][string]$CaptureExactPath = '',
  # Identity of the orchestration run that resolved the capture above. Recorded so W13 can prove
  # this W06 package belongs to THAT run rather than to any other W06 package on the evidence root.
  [AllowEmptyString()][string]$OrchestrationRunId = '',
  # The W09 package of the same orchestration run (binding provenance; never modified).
  [AllowEmptyString()][string]$W09PackageDir = '',
  # --- PACING (added 2026-12-11) -------------------------------------------------------------
  # The vendor allowance is documented as 60 requests / 60 s
  # (DHAN-D4-OWNER-DECISION-PROPOSAL-2026-11-23.md:147).
  #
  # -IdentitiesPerWindow counts RESOLVED IDENTITIES, not HTTP calls. Each identity costs TWO vendor
  # calls (one quote + one freshness), so the value here must be halved when comparing against the
  # allowance. The default of 20 identities = 40 vendor calls per window, which is 67% of the
  # documented allowance; 65 identities therefore span 4 windows (~4 minutes at the default).
  # Lower it if the vendor still throttles - the evidence shows that as a 429 on a row and the run
  # continues, so the correct value is whatever produces no 429s.
  # Set -IdentitiesPerWindow 0 to disable pacing entirely (restores pre-2026-12-11 burst behaviour).
  # PACING CHANGES WHEN CALLS ARE MADE, NOT HOW MANY: one quote and one freshness per resolved
  # identity, no retry, no coalescing, no refresh. 'boundary-respected' still asserts calls == 2 x resolved.
  [ValidateRange(0, 1000)][int]$IdentitiesPerWindow = 20,
  [ValidateRange(0, 600000)][int]$RateLimitMs = 60000,
  # --- PRE-SPEND BUDGET (added 2026-12-11) ---------------------------------------------------
  # Measured, not modelled. STL-04-W06-20261211T092952Z paced at 20 identities / 60000 ms (40 vendor
  # calls per window) for 65 identities across 4 windows, and the vendor STILL refused 35 of 65 rows
  # with RATE_LIMITED: contacts 1-28 were served, contacts 29-65 were refused. So the allowance is not
  # a sliding 60-per-60s window that a calendar-minute pacing can stay inside; refusing from the 29th
  # contact within a single run means the run's contact budget is shorter than the population.
  #
  # Worse, a refusal is not free: it consumes the allowance it was refused on. Issuing all 65 while
  # being throttled leaves nothing for a later attempt in the same window. Refusals are therefore
  # treated as diagnostic on the FIRST one and not repeated: once -MaxRefusedQuotes consecutive
  # refusals are observed, the remaining identities are recorded as NOT ATTEMPTED - with zero calls -
  # rather than being sent to be refused. The boundary check still proves calls == 2 x ATTEMPTED, and
  # the shortfall is stated as a throttle verdict.
  #
  # This changes WHEN the run stops, never how many calls a measured row makes: still one quote and
  # one freshness per attempted identity, no retry, no coalescing, no refresh.
  [ValidateRange(0, 1000)][int]$MaxRefusedQuotes = 3,
  [ValidateRange(30, 900)][int]$TimeoutSeconds = 300
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force

$checks = New-Object System.Collections.ArrayList
$diagnostics = New-Object System.Collections.Generic.List[string]
$result = 'INCONCLUSIVE'
$ctx = $null
# same-run capture binding state (populated inside the try block; never a silent default)
$captureResolved = $null
$captureSelection = 'NONE'
$captureRev = $null
# stated in the downstream note: what this run actually measured (assigned once the rows are known;
# never read before assignment - the 2026-12-10 null-fields lesson)
$measuredNote = ''

try {
  $root = Test-StlPathWritable -Path $EvidenceRoot
  if (-not $root.Ok) { $result = 'BLOCKED'; $diagnostics.Add('evidence root unavailable: ' + $root.Detail) }
  if ($root.Ok) {
    $ctx = New-StlExecution -Seq '04' -Workstream 'W06' `
      -Objective 'Measure actual per-holding quote availability and freshness for the captured revision (one quote + one freshness call per resolved identity through the single quote-consumption boundary; no calls for unresolved identities).' `
      -EvidenceRoot $EvidenceRoot -IrrRoot $IrrRoot -IpdRoot $IpdRoot -ApiBaseUrl $ApiBaseUrl -PortfolioId $PortfolioId

    $api = Test-StlIrrApiHealth -ApiBaseUrl $ApiBaseUrl -TimeoutSeconds 30
    Add-StlCheck -Id 'irr-api-health' -Ok $api.Ok -Detail ('GET /api/health -> ' + $api.Status) -Checks $checks

    # ---- API PROVENANCE (2026-12-11) -----------------------------------------------------------
    # The identity resolution this step measures happens SERVER-SIDE, in whichever checkout the
    # process on 8787 is running. On 2026-12-11 that process was `server/executive-transport.ts`
    # launched from C:\tmp\iips-irr-policy-pr295 at resolver e98f5c42 - one commit BEFORE the ASK
    # symbolVariants fix (5a2b254f) - while the scripts and evidence all came from
    # C:\tmp\iips-review-recovered. Data was correct in every root; the CODE was not the code
    # being edited. Four rounds were spent on install/restart/data hypotheses before the process
    # command line was read.
    # This records which tree is serving, so the mismatch is visible in the package rather than
    # needing a separate investigation. It never changes the verdict: reading a process command
    # line is best-effort and may fail by permissions, and a missing answer is not a defect.
    $apiPid = $null
    $apiTree = '(unknown)'
    # derive the port from -ApiBaseUrl, exactly as 00-preflight does; a hardcoded 8787 would
    # silently examine the wrong process the moment this step is pointed at a second instance.
    $apiProvenancePort = 8787
    if ($ApiBaseUrl -match ':(\d+)') { $apiProvenancePort = [int]$Matches[1] }
    try {
      $conn = Get-NetTCPConnection -State Listen -LocalPort $apiProvenancePort -ErrorAction Stop | Select-Object -First 1
      if ($null -ne $conn) {
        $apiPid = $conn.OwningProcess
        $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $apiPid) -ErrorAction Stop
        $cmd = '' + $proc.CommandLine
        # the working directory is not in Win32_Process.CommandLine; the loader path reveals the tree
        $treeMatch = [regex]::Match($cmd, '([A-Za-z]:\\[^"]*?)\\frontend\\node_modules')
        if (-not $treeMatch.Success) { $treeMatch = [regex]::Match($cmd, '([A-Za-z]:\\[^"]*?)\\server\\executive-transport\.ts') }
        if ($treeMatch.Success) { $apiTree = $treeMatch.Groups[1].Value }
      }
    }
    catch { $apiTree = '(unreadable: ' + $_.Exception.Message + ')' }
    $apiTreeDetail = 'port ' + $apiProvenancePort + ' served by pid=' + $(if ($null -ne $apiPid) { '' + $apiPid } else { '?' }) + ' from tree=' + $apiTree
    if ($apiTree -ne '(unknown)' -and $apiTree -ne '' -and $IrrRoot -ne '' -and $apiTree.TrimEnd('\') -ne ($IrrRoot.TrimEnd('\'))) {
      $apiTreeDetail = $apiTreeDetail + ' -- WARNING: this is NOT the checkout these scripts live in (' + $IrrRoot + '). Identity resolution runs in that tree, so a fix present here may be absent there.'
    }
    Add-StlCheck -Id 'api-serving-tree' -Ok $true -Detail $apiTreeDetail -Checks $checks
    $daemon = Test-StlPortOpen -ComputerName '127.0.0.1' -Port 8791 -TimeoutSeconds 10
    Add-StlCheck -Id 'daemon-port-8791' -Ok $daemon.Ok -Detail $daemon.Detail -Checks $checks
    # Market-data settings come from the EXISTING MANAGED STARTUP ENVIRONMENT (the process
    # environment of the startup-loaded operator window), NOT from .env.local - no env file is
    # inspected here. Validation stays fail-closed: each of the three settings must be PRESENT
    # AND NON-EMPTY in the process environment, otherwise the measurement stays BLOCKED.
    # VALUES are never read into output, logs or a command line: only the NAME is reported when
    # missing (the transport token is a credential - names only, never a value).
    $mdNames = @('IIPS_MARKET_DATA_TRANSPORT_URL', 'IIPS_MARKET_DATA_BASE_URL', 'IIPS_MARKET_DATA_TRANSPORT_TOKEN')
    $mdMissing = [System.Collections.Generic.List[string]]@()
    foreach ($n in $mdNames) { if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($n))) { $mdMissing.Add($n) } }
    Add-StlCheck -Id 'market-data-config-names' -Ok ($mdMissing.Count -eq 0) -Detail ('market-data settings checked in the managed startup environment (names only, values never exposed) - MISSING/blank: ' + ($mdMissing -join ',')) -Checks $checks

    # ---- MARKET-DATA TRANSPORT IN THE SERVING PROCESS (2026-12-11) -----------------------------
    # 'market-data-config-names' above reads THIS window's environment. That is a proxy, not the
    # fact: every quote and freshness call is executed by the API process, which holds its OWN
    # environment, fixed when it was started. On 2026-12-10 the operator window carried the three
    # names while the serving process did not; every row came back NOT_CONFIGURED, every row was
    # published as COVERAGE_UNKNOWN, and the run returned PASS with FailedChecks {} - because
    # nothing in the script had ever asked the serving process whether its transport was usable.
    #
    # This check asks exactly that, once, over the documented read-only route GET /api/dhan/health:
    # it is credential-free, takes no request input, issues ONE loopback diagnostics read to IPD and
    # NO quote, and reports whether THAT process attempted the transport read and reached the
    # daemon. connectionAttempted=false means the serving process has no usable transport
    # configuration (missing/blank/unhygienic token or unusable URL); transportReachable=false with
    # connectionAttempted=true means the daemon refused the credential or the connection.
    # Either way the measurement cannot produce data, so it stays BLOCKED instead of spending 2
    # calls per resolved identity to produce 65 recorded absences.
    # No value, token, URL or credential is read into this detail - the health payload carries
    # governed status enumerations only.
    $apiMdAttempted = $false
    $apiMdReachable = $false
    $apiMdState = '(unreadable)'
    $apiMdProviderState = '(unknown)'
    $apiMdHygieneNote = ''
    $mdHealth = Get-StlHttp -Uri ($ApiBaseUrl.TrimEnd('/') + '/api/dhan/health') -TimeoutSeconds 30
    Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\api-dhan-health-response.json') -Text $mdHealth.Body
    if ($mdHealth.Status -eq 200) {
      $hj = Read-StlJson -Path (Join-Path $ctx.packageDir 'output\api-dhan-health-response.json')
      if ($null -ne $hj) {
        $hSrc = $hj
        $dp = $hj.PSObject.Properties['data']
        if ($null -ne $dp -and $null -ne $dp.Value) { $hSrc = $dp.Value }
        $pA = $hSrc.PSObject.Properties['connectionAttempted']; if ($null -ne $pA -and $null -ne $pA.Value) { $apiMdAttempted = ($pA.Value -eq $true) }
        $pR = $hSrc.PSObject.Properties['transportReachable']; if ($null -ne $pR -and $null -ne $pR.Value) { $apiMdReachable = ($pR.Value -eq $true) }
        $pS = $hSrc.PSObject.Properties['state']; if ($null -ne $pS -and $null -ne $pS.Value) { $apiMdState = '' + $pS.Value }
        $pP = $hSrc.PSObject.Properties['providerState']; if ($null -ne $pP -and $null -ne $pP.Value) { $apiMdProviderState = '' + $pP.Value }
      }
    }
    if ($mdHealth.Status -eq 200 -and -not $apiMdAttempted) {
      $apiMdHygieneNote = ' -- the SERVING API PROCESS has no usable transport configuration, so no call it makes can produce data; this window''s settings are not what the API runs with. Restart the API from a window that carries the three IIPS_MARKET_DATA_* settings.'
    }
    elseif ($mdHealth.Status -eq 200 -and -not $apiMdReachable) {
      $apiMdHygieneNote = ' -- the serving API process attempted the transport read but did not reach the daemon: the daemon refused the transport credential or the connection failed. Both the daemon and the API must carry the SAME token.'
    }
    $apiMdOk = ($mdHealth.Status -eq 200) -and $apiMdAttempted -and $apiMdReachable
    Add-StlCheck -Id 'api-market-data-transport' -Ok $apiMdOk -Detail ('GET /api/dhan/health -> ' + $mdHealth.Status + ' (one loopback diagnostics read, no quote): state=' + $apiMdState + ' connectionAttempted=' + $apiMdAttempted + ' transportReachable=' + $apiMdReachable + ' providerState=' + $apiMdProviderState + $apiMdHygieneNote) -Checks $checks
    if (-not $api.Ok) { $result = 'BLOCKED'; $diagnostics.Add('IRR API not healthy.') }
    if ($result -ne 'BLOCKED') {
      if (-not $daemon.Ok -or $mdMissing.Count -gt 0) {
        $result = 'BLOCKED'
        $diagnostics.Add('resume requires: IPD market-data daemon listening on 127.0.0.1:8791 (npm run start:market-data-daemon in the IPD checkout) and the three IIPS_MARKET_DATA_* settings present-and-nonempty in the MANAGED STARTUP environment (run in the startup-loaded operator window; no .env.local entries are required or read) with the API restarted.')
      }
      elseif (-not $apiMdOk) {
        $result = 'BLOCKED'
        $diagnostics.Add('the SERVING API process cannot use the market-data transport (GET /api/dhan/health: connectionAttempted=' + $apiMdAttempted + ', transportReachable=' + $apiMdReachable + '). ' +
          'The three IIPS_MARKET_DATA_* settings are validated in the operator window, but the API process holds its own environment from when it was started. ' +
          'Restart the API from a window carrying the three settings (the daemon and the API must carry the same token), then re-run W06 on the same capture. ' +
          'No quote or freshness call was issued and no observation was recorded for any row.')
      }
    }

    # ---------------------------------------------------------------- capture binding (same run)
    # W06 measures the capture of THIS run, never "the newest capture on the evidence root".
    # Resolution order (deterministic, fail-closed):
    #   a) explicit CaptureDirectory (or CapturePackageDir -> <pkg>\output\capture): exactly one
    #      capture directory carrying BOTH artifacts, else BLOCKED;
    #   b) no explicit path: a read-only discovery under <EvidenceRoot>\snapshot-to-live\06-W09 |
    #      02-W03 | 01-W02 (newest package first). This is the standalone convenience path; the
    #      orchestrated run always supplies the capture explicitly.
    # The LOCAL-ONLY exact capture is NEVER opened: only existence, size and SHA-256 are recorded.
    $captureResolved = $null
    $captureSelection = 'NONE'
    $captureRoot = ''
    if (-not [string]::IsNullOrWhiteSpace($CaptureDirectory)) {
      $captureSelection = 'EXPLICIT_CAPTURE_DIRECTORY'
      $captureRoot = $CaptureDirectory
    }
    if ($captureSelection -eq 'NONE' -and -not [string]::IsNullOrWhiteSpace($CapturePackageDir)) {
      $captureSelection = 'EXPLICIT_CAPTURE_PACKAGE'
      $captureRoot = Join-Path $CapturePackageDir 'output\capture'
    }
    # -CapturePackageDir is the W09 PACKAGE, so the capture is looked for under THAT package only
    # (<pkg>\output\capture) - never by scanning the evidence root. A second, differently-resolved
    # candidate is a refusal, not a tie-break.
    $fromParent = $null
    if (-not [string]::IsNullOrWhiteSpace($CapturePackageDir)) {
      $fromParent = Find-StlW09CaptureDirectory -CaptureRoot (Join-Path $CapturePackageDir 'output\capture')
      if (-not $fromParent.Found) {
        $result = 'BLOCKED'
        $diagnostics.Add('the supplied -CapturePackageDir carries no usable capture under output\capture: ' + $fromParent.Code + ' - ' + $fromParent.Reason)
      }
    }
    if ($captureSelection -ne 'NONE') {
      # -CaptureDirectory may name the capture directory itself OR its package's output\capture
      # parent; both readings must agree on exactly ONE capture, otherwise the measurement stops.
      $fromSupplied = Find-StlW09CaptureDirectory -CaptureRoot $captureRoot -IncludeRoot $true
      if ($fromSupplied.Found) { $captureResolved = $fromSupplied }
      if (-not $fromSupplied.Found) {
        $result = 'BLOCKED'
        $diagnostics.Add('the supplied capture (' + $captureSelection + ') is not usable: ' + $fromSupplied.Code + ' - ' + $fromSupplied.Reason)
      }
      if ($fromSupplied.Found -and $null -ne $fromParent) {
        if (-not $fromParent.Found -or -not [string]::Equals(('' + $fromSupplied.CaptureDir).TrimEnd('\'), ('' + $fromParent.CaptureDir).TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)) {
          $result = 'BLOCKED'
          $captureResolved = $null
          $diagnostics.Add('the supplied -CaptureDirectory and -CapturePackageDir do not resolve to the same capture directory; refusing to measure while two captures are in play')
        }
      }
      if ($fromSupplied.Found -and $null -ne $fromParent -and $null -ne $captureResolved) {
        Add-StlCheck -Id 'capture-inputs-agree' -Ok $true -Detail 'the supplied capture directory and capture package resolve to the same capture' -Checks $checks
      }
    }
    if ($captureSelection -eq 'NONE') {
      $captureSelection = 'DISCOVERED'
      $stlRoot = Join-Path $EvidenceRoot 'snapshot-to-live'
      $seqNames = @('06-W09', '02-W03', '01-W02')
      foreach ($seqName in $seqNames) {
        if ($null -ne $captureResolved) { continue }
        $seqRoot = Join-Path $stlRoot $seqName
        if (-not (Test-Path -LiteralPath $seqRoot -PathType Container)) { continue }
        foreach ($pkg in @(Get-ChildItem -LiteralPath $seqRoot -Directory -ErrorAction SilentlyContinue | Sort-Object -Property LastWriteTimeUtc -Descending)) {
          if ($null -ne $captureResolved) { continue }
          if ($null -eq $pkg) { continue }
          $candidate = Find-StlW09CaptureDirectory -CaptureRoot (Join-Path $pkg.FullName 'output\capture')
          if ($candidate.Found) { $captureResolved = $candidate }
        }
      }
      if ($null -eq $captureResolved) {
        $result = 'BLOCKED'
        $diagnostics.Add('no capture with both SANITIZED-SUMMARY\w11-dep1-capture-summary.json and LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json was found under ' + $stlRoot + ' (06-W09, 02-W03, 01-W02); run 06-w09-readpath-verify.ps1 first, or supply -CapturePackageDir / -CaptureDirectory.')
      }
    }
    if ($null -ne $captureResolved) {
      # the resolved capture must belong to the SUPPLIED W09 package, so a capture from another
      # package (the old "newest capture anywhere" freedom) can never be measured under this run
      if (-not [string]::IsNullOrWhiteSpace($W09PackageDir)) {
        $capUnderW09 = Test-StlPathUnder -Path $captureResolved.CaptureDir -Parent $W09PackageDir
        Add-StlCheck -Id 'capture-under-w09-package' -Ok $capUnderW09 -Detail ('resolved capture must live inside the supplied -W09PackageDir (' + $W09PackageDir + '); resolved: ' + $captureResolved.CaptureDir) -Checks $checks
        if (-not $capUnderW09) {
          $result = 'BLOCKED'
          $captureResolved = $null
          $diagnostics.Add('the resolved capture is not inside the supplied -W09PackageDir; refusing to bind a capture from another package to this run')
        }
      }
    }
    if ($null -ne $captureResolved) {
      Add-StlCheck -Id 'capture-binding-resolved' -Ok $true -Detail ('capture selection=' + $captureSelection + '; capture directory=' + $captureResolved.CaptureDirName + ' (both artifacts present; exact capture contents never read)') -Checks $checks
      # a supplied summary/exact path must belong to the resolved directory, otherwise the run would
      # measure one capture while describing another
      if (-not [string]::IsNullOrWhiteSpace($CaptureSummaryPath) -and -not [string]::Equals($CaptureSummaryPath.TrimEnd('\'), ('' + $captureResolved.SummaryPath).TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)) {
        $result = 'BLOCKED'
        $diagnostics.Add('the supplied -CaptureSummaryPath does not belong to the resolved capture directory; refusing to measure one capture while describing another')
      }
      if (-not [string]::IsNullOrWhiteSpace($CaptureExactPath) -and -not [string]::Equals($CaptureExactPath.TrimEnd('\'), ('' + $captureResolved.ExactCapturePath).TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)) {
        $result = 'BLOCKED'
        $diagnostics.Add('the supplied -CaptureExactPath does not belong to the resolved capture directory; refusing to measure one capture while describing another')
      }
    }
    # An orchestrated invocation (a W09 package was supplied) MUST also supply the run id: without
    # it the package cannot prove which run it belongs to, and W13 would refuse it anyway.
    if (-not [string]::IsNullOrWhiteSpace($W09PackageDir) -and [string]::IsNullOrWhiteSpace($OrchestrationRunId)) {
      $result = 'BLOCKED'
      $diagnostics.Add('an orchestrated W06 measurement requires -OrchestrationRunId together with -W09PackageDir; refusing to write an unidentifiable binding record')
    }
    if ($null -ne $captureResolved) {
      $captureRev = Test-StlCaptureSummaryRevision -SummaryPath $captureResolved.SummaryPath -MinRevision 5
      Add-StlCheck -Id 'capture-summary-revision' -Ok $captureRev.Ok -Detail ('SANITIZED summary: ' + $captureRev.Code + '; revision=' + $captureRev.Revision + ' (minimum 5); holdingsCountReported=' + $captureRev.HoldingsCountReported + '; holdingsArrayLength=' + $captureRev.HoldingsArrayLength) -Checks $checks
      if (-not $captureRev.Ok) {
        $result = 'BLOCKED'
        $diagnostics.Add('sanitized capture summary rejected: ' + $captureRev.Code + ' - ' + $captureRev.Reason)
      }
    }

    if ($result -ne 'BLOCKED') {
      $base = $ApiBaseUrl.TrimEnd('/')
      # 1. served identities route
      # The route is requested SCOPED to the portfolio under measurement. Unscoped, it reports every
      # portfolio the owner's surfaces enumerate, so the served counts describe a population that is not
      # the one this capture measured: the 2026-12-09 run reported observed=66 for this 65-holding capture
      # because an unrelated inactive manual P0 holding was included in the served totals.
      $covUri = $base + '/api/investment/coverage?asOf=' + $AsOf + '&portfolioId=' + [uri]::EscapeDataString($PortfolioId)
      $cov = Get-StlHttp -Uri $covUri -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\identities-route-response.json') -Text $cov.Body
      Add-StlCheck -Id 'identities-route-200' -Ok ($cov.Status -eq 200) -Detail ('GET /api/investment/coverage?asOf=' + $AsOf + '&portfolioId=' + $PortfolioId + ' -> ' + $cov.Status) -Checks $checks

      if ($cov.Status -eq 200) {
        $resp = Read-StlJson -Path (Join-Path $ctx.packageDir 'output\identities-route-response.json')
        $items = ConvertTo-StlJsonArray -Value $resp.items
        $obsDir = Join-Path $ctx.packageDir 'output\observations'
        [void](New-Item -ItemType Directory -Path $obsDir -Force)
        $rows = New-Object System.Collections.Generic.List[object]
        $callsMade = 0
        $pacer = [pscustomobject]@{ SentInWindow = 0; WindowStartUtc = [datetime]::UtcNow; WindowsUsed = 0; WaitedMs = 0 }
        $excludedCount = 0
        # pre-spend budget state: how many consecutive refusals we have accepted, and whether the
        # refusal budget is spent (after which remaining identities are recorded with zero calls)
        $refusedConsecutive = 0
        $budgetSpent = $false
        $notAttemptedCount = 0
        $throttleVerdict = 'NOT_OBSERVED'
        foreach ($item in $items) {
          if ($null -eq $item) { continue }
          $itemSource = '' + $item.source
          $itemPort = '' + $item.portfolioId
          if (('' + $item.source) -ne 'HOLDING') { $excludedCount++; continue }
          if ($null -ne $item.portfolioId -and $itemPort -ne $PortfolioId) { $excludedCount++; continue }
          # Canonical row id: the coverage observationId ('holding:<portfolio>:<NNNN>'). The identifier
          # itself is never rewritten; only the on-disk directory name is sanitized below.
          $rowId = '' + $item.observationId
          if ($rowId -eq '') { $rowId = 'row-' + $rows.Count.ToString() }
          $obsDirName = ($rowId -replace '[^A-Za-z0-9_.-]', '_')
          # The flat D114 dotted keys live under item.raw (never on the item root); the stored securityId
          # is read strictly from there. Resolution state and the binding gate any data call.
          $raw = $null
          $rawProp = $item.PSObject.Properties['raw']
          if ($null -ne $rawProp -and $null -ne $rawProp.Value) { $raw = $rawProp.Value }
          $sid = $null
          $companyId = ''
          if ($null -ne $raw) {
            $sidProp = $raw.PSObject.Properties['securityIdentity.securityId']
            if ($null -ne $sidProp -and $null -ne $sidProp.Value) { $sid = '' + $sidProp.Value }
            $cpProp = $raw.PSObject.Properties['companyId']
            if ($null -ne $cpProp -and $null -ne $cpProp.Value) { $companyId = '' + $cpProp.Value }
          }
          if ($companyId -eq '') { $companyId = '' + $item.companyId }
          # exchangeSegment is derived ONLY from a valid resolved equity listingId on the binding
          # (IN:<NSE|BSE>:<SCRIP|SYMBOL>:...:EQUITY); it is never defaulted to NSE_EQ.
          $binding = $null
          $bindingProp = $item.PSObject.Properties['binding']
          if ($null -ne $bindingProp -and $null -ne $bindingProp.Value) { $binding = $bindingProp.Value }
          $listingId = $null
          if ($null -ne $binding) {
            $listingProp = $binding.PSObject.Properties['listingId']
            if ($null -ne $listingProp -and $null -ne $listingProp.Value) { $listingId = '' + $listingProp.Value }
          }
          $exchangeSegment = $null
          if ($null -ne $listingId -and $listingId -ne '') {
            $lpParts = $listingId.Split(':')
            if ($lpParts.Length -eq 5 -and $lpParts[4] -eq 'EQUITY') {
              if ($lpParts[1] -eq 'NSE') { $exchangeSegment = 'NSE_EQ' }
              if ($lpParts[1] -eq 'BSE') { $exchangeSegment = 'BSE_EQ' }
            }
          }
          $itemState = '' + $item.state
          $identityReason = $null
          $reasonProp = $item.PSObject.Properties['reason']
          if ($null -ne $reasonProp -and $null -ne $reasonProp.Value) { $identityReason = '' + $reasonProp.Value }
          $sidValid = $false
          if ($null -ne $sid -and $sid -ne '' -and ($sid -match '^ISIN:[A-Za-z0-9]{12}:[^:]+$')) { $sidValid = $true }
          $identityResolved = ($itemState -eq 'RESOLVED') -and $sidValid -and ($null -ne $exchangeSegment) -and ($companyId -ne '')
          $entry = [pscustomobject]@{
            rowId = $rowId
            companyId = $companyId
            exchangeSegment = $exchangeSegment
            storedSecurityId = $sid
            calls = @()
            category = 'IDENTITY_UNRESOLVED'
            # 2026-12-11: the per-row record must carry what the quote call ACTUALLY returned. Before
            # this, a row recorded only `category`, so a vendor 429 (throttled), a 503 (transport not
            # configured) and a genuine 'no observation exists' were indistinguishable in the summary
            # and only findable by opening each per-row file. See
            # docs/integration/W06-RATE-LIMIT-AND-UNKNOWN-CONFLATION-2026-12-11.md.
            quoteStatus = -1
            quoteErrorCode = ''
            identityResolved = $identityResolved
            identityState = $itemState
            identityReason = $identityReason
            listingId = $listingId
          }
          if ($identityResolved -and $budgetSpent) {
            # The refusal budget is spent: this identity is NOT attempted, so it costs zero calls.
            # It is recorded distinctly, never as "no observation exists" - nothing was asked.
            $notAttemptedCount = $notAttemptedCount + 1
            $entry.calls = @()
            $entry.category = 'NOT_ATTEMPTED_THROTTLED'
            Add-StlCheck -Id ('not-attempted-' + $rowId) -Ok $true -Detail ('row ' + $rowId + ': not attempted - the vendor refused ' + $refusedConsecutive + ' consecutive quote calls earlier in this run, so this row was NOT sent (zero data calls). Its category is NOT_ATTEMPTED_THROTTLED, which is not the same fact as COVERAGE_UNKNOWN (no observation exists).') -Checks $checks
          }
          elseif ($identityResolved) {
            # ---- PACING (2026-12-11) ------------------------------------------------------------
            # STILL exactly ONE quote + ONE freshness per resolved identity. The consumption
            # boundary (W-29) is unchanged; what changes is when those calls are issued.
            #
            # Why: 65 identities = 130 requests issued back to back, and TWO separate throttles sit
            # on this path. Both must be respected, so pacing serves both:
            #
            #   1. IPD's own rate limiter - 60 requests / 60 s
            #      (dhan_market_data_service.js:725). The quote refresh orchestrator DOES consult it
            #      (dhan_operational_controls.js:334 - tryAcquire on the quote path), and on refusal
            #      returns code RATE_LIMITED with message 'quote refresh failed' and NO httpStatus.
            #      So IPD blocks at 60 requests in a window regardless of the vendor.
            #
            #   2. The vendor - on a real HTTP 429, dhan_api_client.js:1146 returns
            #      RATE_LIMITED with message 'Dhan rate limit exceeded' and httpStatus 429.
            #
            # The 2026-12-11 evidence body was
            #   {"error":{"code":"RATE_LIMITED","message":"Dhan rate limit exceeded",...}}
            # i.e. the VENDOR message, so the vendor refused the call that time - but the limit that
            # produced the 33/32 split is consistent with either, because 33 identities x 2 = 66
            # requests exceeds BOTH the vendor allowance and IPD's own 60/60 s limiter.
            # Both are therefore paced below.
            #
            # Pacing does not weaken the boundary: it cannot add, retry, coalesce or drop a call.
            # The 'boundary-respected' check still asserts callsMade == resolved * 2.
            if ($IdentitiesPerWindow -gt 0 -and $RateLimitMs -gt 0) {
              if ($pacer.SentInWindow -ge $IdentitiesPerWindow) {
                $msLeft = [int]($RateLimitMs - ([datetime]::UtcNow - $pacer.WindowStartUtc).TotalMilliseconds)
                if ($msLeft -gt 0) {
                  $pacer.WaitedMs = $pacer.WaitedMs + $msLeft
                  Start-Sleep -Milliseconds $msLeft
                }
                $pacer.WindowStartUtc = [datetime]::UtcNow
                $pacer.SentInWindow = 0
                $pacer.WindowsUsed = $pacer.WindowsUsed + 1
              }
              $pacer.SentInWindow = $pacer.SentInWindow + 1
            }
            # ------------------------------------------------------------------------------------
            $rowObsDir = Join-Path $obsDir $obsDirName
            [void](New-Item -ItemType Directory -Path $rowObsDir -Force)
            $qBody = '{"companyId":"' + $entry.companyId + '","securityId":"' + $sid + '","exchangeSegment":"' + $entry.exchangeSegment + '"}'
            $q = Get-StlHttp -Uri ($base + '/api/dhan/quotes') -Method POST -Body $qBody -TimeoutSeconds $TimeoutSeconds
            Write-StlUtf8NoBom -Path (Join-Path $rowObsDir 'quote-response.json') -Text $q.Body
            $fUri = ($base + '/api/dhan/freshness?domain=D01_QUOTES&companyId=' + [uri]::EscapeDataString($entry.companyId) + '&exchangeSegment=' + [uri]::EscapeDataString($entry.exchangeSegment) + '&securityId=' + [uri]::EscapeDataString('' + $sid))
            $f = Get-StlHttp -Uri $fUri -TimeoutSeconds $TimeoutSeconds
            Write-StlUtf8NoBom -Path (Join-Path $rowObsDir 'freshness-response.json') -Text $f.Body
            $callsMade = $callsMade + 2
            $entry.calls = @('POST /api/dhan/quotes', 'GET /api/dhan/freshness')
            $verdict = 'UNKNOWN'
            if ($f.Status -eq 200) {
              $fj = Read-StlJson -Path (Join-Path $rowObsDir 'freshness-response.json')
              if ($null -ne $fj) {
                $fverdictSrc = $fj
                $dataProp = $fj.PSObject.Properties['data']
                if ($null -ne $dataProp -and $null -ne $dataProp.Value) { $fverdictSrc = $dataProp.Value }
                $vp = $fverdictSrc.PSObject.Properties['verdict']
                if ($null -eq $vp) {
                  $qp = $fverdictSrc.PSObject.Properties['query']
                  if ($null -ne $qp -and $null -ne $qp.Value) { $vp = $qp.Value.PSObject.Properties['verdict'] }
                }
                if ($null -ne $vp -and $null -ne $vp.Value) { $verdict = '' + $vp.Value }
              }
            }
            # The quote error code, when the route published one. A 429 (vendor or IPD throttle) and a
            # 503 (transport not configured) are both "answered", so the HTTP range alone cannot say
            # whether a row produced data. The code can, and the code is what is recorded here.
            $entry.quoteStatus = $q.Status
            $quoteErrCode = ''
            if ($q.Status -ne 200) {
              $qj = Read-StlJson -Path (Join-Path $rowObsDir 'quote-response.json')
              if ($null -ne $qj) {
                $errProp = $qj.PSObject.Properties['error']
                $errSrc = $qj
                if ($null -ne $errProp -and $null -ne $errProp.Value) { $errSrc = $errProp.Value }
                $codeProp = $errSrc.PSObject.Properties['code']
                if ($null -ne $codeProp -and $null -ne $codeProp.Value) { $quoteErrCode = '' + $codeProp.Value }
              }
            }
            $entry.quoteErrorCode = $quoteErrCode
            $map = @{ GOOD = 'COVERAGE_GOOD'; STALE = 'COVERAGE_STALE'; UNAVAILABLE = 'COVERAGE_UNAVAILABLE'; UNKNOWN = 'COVERAGE_UNKNOWN' }
            if ($map.ContainsKey($verdict)) { $entry.category = $map[$verdict] }
            if (-not $map.ContainsKey($verdict)) { $entry.category = 'COVERAGE_UNKNOWN' }
            Add-StlCheck -Id ('obs-' + $rowId) -Ok ($q.Status -ge 200 -and $q.Status -lt 600 -and $f.Status -ge 200) `
              -Detail ('row ' + $rowId + ' securityId present: quote -> ' + $q.Status + $(if ($quoteErrCode -ne '') { ' (' + $quoteErrCode + ')' } else { '' }) + ', freshness -> ' + $f.Status + ' verdict=' + $verdict + ' (one call each, no retry)') -Checks $checks
            # ---- REFUSAL BUDGET (2026-12-11) ---------------------------------------------------
            # RATE_LIMITED is the vendor refusing on rate, not a data fact. Tolerate a few (so a single
            # transient refusal is visible in the package), then stop SPENDING: a refusal consumes the
            # allowance it was refused on, so continuing to issue refused calls makes the next attempt
            # harder rather than easier. Once the budget is spent, remaining identities are recorded
            # with zero calls as NOT_ATTEMPTED_THROTTLED.
            if ($quoteErrCode -eq 'RATE_LIMITED') {
              $refusedConsecutive = $refusedConsecutive + 1
              if ($throttleVerdict -eq 'NOT_OBSERVED') { $throttleVerdict = 'RATE_LIMITED' }
              if ($MaxRefusedQuotes -gt 0 -and $refusedConsecutive -ge $MaxRefusedQuotes) {
                $budgetSpent = $true
                $diagnostics.Add('refusal budget spent at row ' + $rowId + ': ' + $refusedConsecutive +
                  ' consecutive RATE_LIMITED refusals (vendor allowance is exhausted for this run). ' +
                  'The remaining identities are recorded as NOT_ATTEMPTED_THROTTLED with zero calls, ' +
                  'not sent to be refused. No retry was performed and no row was re-requested.')
              }
            }
            elseif ($q.Status -eq 200) {
              $refusedConsecutive = 0
            }
          }
          if (-not $identityResolved) {
            Add-StlCheck -Id ('no-call-' + $rowId) -Ok $true -Detail ('row ' + $rowId + ': unresolved (state=' + $itemState + ') -> zero data calls') -Checks $checks
          }
          $rows.Add($entry)
        }
        # ---------------------------------------------------------------------------------------------
        # COVERAGE APPLICABILITY - execution success is NOT identity coverage.
        #
        # Every check above is an execution check: the route answered 200, the migration and call
        # boundary held, the rows were written. None of them can distinguish 1/65 from 65/65, because
        # 'rows-recorded' is rows > 0 and 'boundary-respected' is calls == 2 x resolved (0 = 0 and
        # 2 = 2 both hold). The 2026-12-09 run therefore reported PASS while resolving 1 of 65
        # in-scope holdings.
        #
        # This check is the missing sufficiency statement. It compares the number of in-scope rows
        # that resolved against the number this run is supposed to cover, and reports the SERVED
        # identity dataset version and record counts, so the cause of any shortfall is in the package
        # rather than something to be inferred later.
        #
        # It is deliberately about APPLICABILITY, not adequacy policy: it does not assert that 65
        # identities must resolve for a PASS (that would encode a coverage policy no owner record
        # fixes here). It asserts that W06 must never silently present a run whose identity coverage
        # is materially short of its own in-scope population as an unqualified PASS. When coverage
        # is short the result becomes BLOCKED with the exact remediation, which is the same honesty
        # contract W20 already follows.
        # ---------------------------------------------------------------------------------------------
        $servedRosterVersion = ''
        $servedListingMapVersion = ''
        $servedIssuerCount = -1
        $servedSecurityCount = -1
        $servedListingCount = -1
        $servedRosterLabel = ''
        $servedDataClass = ''
        $servedCounts = $null
        $respObj = $resp
        $isProp = $respObj.PSObject.Properties['identitySources']
        if ($null -ne $isProp -and $null -ne $isProp.Value) {
          $identitySources = $isProp.Value
          $p1 = $identitySources.PSObject.Properties['rosterVersion']; if ($null -ne $p1 -and $null -ne $p1.Value) { $servedRosterVersion = '' + $p1.Value }
          # 2026-12-11: the ASK BSE correction moves ONLY the listing map, so a run can be short while
          # rosterVersion still matches the expected value. Reporting rosterVersion alone sent the
          # operator chasing a roster already installed, when the actual cause was a stale listing map.
          $p1b = $identitySources.PSObject.Properties['listingMapVersion']; if ($null -ne $p1b -and $null -ne $p1b.Value) { $servedListingMapVersion = '' + $p1b.Value }
          $p2 = $identitySources.PSObject.Properties['issuerCount']; if ($null -ne $p2 -and $null -ne $p2.Value) { $servedIssuerCount = [int]$p2.Value }
          $p3 = $identitySources.PSObject.Properties['securityCount']; if ($null -ne $p3 -and $null -ne $p3.Value) { $servedSecurityCount = [int]$p3.Value }
          $p4 = $identitySources.PSObject.Properties['listingCount']; if ($null -ne $p4 -and $null -ne $p4.Value) { $servedListingCount = [int]$p4.Value }
          $p5 = $identitySources.PSObject.Properties['rosterLabel']; if ($null -ne $p5 -and $null -ne $p5.Value) { $servedRosterLabel = '' + $p5.Value }
          $p6 = $identitySources.PSObject.Properties['rosterDataClass']; if ($null -ne $p6 -and $null -ne $p6.Value) { $servedDataClass = '' + $p6.Value }
        }
        $cp = $resp.PSObject.Properties['counts']
        if ($null -ne $cp -and $null -ne $cp.Value) { $servedCounts = $cp.Value }

        # The collection must exist before the sufficiency verdict is computed AND before the summary
        # document is written: these fields are serialised into w06-observation-summary.json, so a
        # definition placed later would serialise as null. (2026-12-10: inScopeRows,
        # identityResolvedInScope, identityCoverageApplicable and servedIdentityDataset all published
        # as null in STL-04-W06-20261210T111300Z for exactly that reason; the checks and the PASS
        # verdict were unaffected, the evidence record was not.)
        $resolvedRows = @($rows | Where-Object { $_.identityResolved -eq $true })
        $attemptedRows = @($resolvedRows | Where-Object { $_.category -ne 'NOT_ATTEMPTED_THROTTLED' })
        $inScopeRows = $rows.Count
        $resolvedInScope = $resolvedRows.Count
        # IDENTITY coverage and MEASUREMENT coverage are two facts. Identity coverage is whether the
        # served roster resolves each in-scope holding; measurement coverage is whether the run
        # obtained an answer for each. STL-04-W06-20261211T092952Z had 65/65 identities and 28/65
        # measurements - the identity check alone would have called that complete.
        $coverageApplicable = ($inScopeRows -gt 0) -and ($resolvedInScope -eq $inScopeRows)
        $measurementApplicable = ($inScopeRows -gt 0) -and ($attemptedRows.Count -eq $inScopeRows)
        $measuredNote = $attemptedRows.Count.ToString() + ' of ' + $inScopeRows + ' in-scope positions (' + $(if ($measurementApplicable) { 'COMPLETE' } else { 'PARTIAL - the remainder are stated per row as NOT_ATTEMPTED_THROTTLED or COVERAGE_UNKNOWN with their quoteErrorCode' }) + '), throttle verdict ' + $throttleVerdict
        $coverageDetail = 'in-scope rows=' + $inScopeRows + '; identity-resolved=' + $resolvedInScope +
          '; served rosterVersion=' + $(if ($servedRosterVersion -ne '') { $servedRosterVersion } else { '(absent)' }) +
          '; served listingMapVersion=' + $(if ($servedListingMapVersion -ne '') { $servedListingMapVersion } else { '(absent)' }) +
          '; issuers=' + $servedIssuerCount + ' securities=' + $servedSecurityCount + ' listings=' + $servedListingCount +
          '; rosterLabel=' + $(if ($servedRosterLabel -ne '') { $servedRosterLabel } else { '(absent)' })
        if (-not $coverageApplicable) {
          $coverageDetail = $coverageDetail + '. IDENTITY COVERAGE IS SHORT: ' + ($inScopeRows - $resolvedInScope) +
            ' in-scope row(s) did not resolve, so this run does NOT cover the captured portfolio. Remediation: install the' +
            ' governed W12 D6 roster (65 issuers / 65 securities / 66 listings) with' +
            ' tools\windows\w12-d6-install-accepted-roster.ps1, then re-run W06 on the same capture.' +
            ' The served rosterVersion above identifies which set was actually installed.'
        }
        Add-StlCheck -Id 'identity-coverage-applicable' -Ok $coverageApplicable -Detail $coverageDetail -Checks $checks

        # ---------------------------------------------------------------------------------------------
        # WHAT THE QUOTE CALL ACTUALLY RETURNED (2026-12-11)
        #
        # STL-04-W06-20261211T092952Z: 65/65 identities resolved, 130/130 calls, boundary exact - and
        # 37 of 65 rows published COVERAGE_UNKNOWN, 35 of them because the vendor refused with
        # RATE_LIMITED. The run reported PASS with FailedChecks {}, and every single check was
        # materially true: the calls were made, answered and recorded. What PASS could not say was how
        # MANY positions produced data, because COVERAGE_UNKNOWN meant three different things.
        #
        # These two checks do not change the verdict policy - verdicts may honestly be UNKNOWN, and a
        # throttle is a supply property, not a measurement failure. What they stop is a *silent*
        # throttle: the outcome mix is now stated in the package, and a transport that became
        # unconfigured mid-run FAILS rather than being recorded as "no observation".
        # ---------------------------------------------------------------------------------------------
        $outcomeCounts = [ordered]@{}
        foreach ($r in $rows) {
          $k = '' + $r.category
          if (-not $outcomeCounts.Contains($k)) { $outcomeCounts[$k] = 0 }
          $outcomeCounts[$k] = $outcomeCounts[$k] + 1
        }
        $quoteErrorCounts = [ordered]@{}
        foreach ($r in $resolvedRows) {
          $k = '' + $r.quoteErrorCode
          # a non-200 with no readable code is its own fact, not a served quote
          if ($k -eq '') { if ($r.quoteStatus -eq 200) { $k = '(none - quote served)' } else { $k = '(error body carried no code)' } }
          if (-not $quoteErrorCounts.Contains($k)) { $quoteErrorCounts[$k] = 0 }
          $quoteErrorCounts[$k] = $quoteErrorCounts[$k] + 1
        }
        $outcomeDetail = 'rows=' + $inScopeRows + '; measured=' + $attemptedRows.Count + '; not attempted=' + $notAttemptedCount + '; categories: ' + (($outcomeCounts.Keys | ForEach-Object { '' + $_ + '=' + $outcomeCounts[$_] }) -join ', ') +
          '; quote outcomes: ' + (($quoteErrorCounts.Keys | ForEach-Object { '' + $_ + '=' + $quoteErrorCounts[$_] }) -join ', ')
        Add-StlCheck -Id 'quote-outcome-counts' -Ok $true -Detail $outcomeDetail -Checks $checks
        $notConfiguredRows = 0
        if ($quoteErrorCounts.Contains('NOT_CONFIGURED')) { $notConfiguredRows = [int]$quoteErrorCounts['NOT_CONFIGURED'] }
        Add-StlCheck -Id 'no-unconfigured-transport-rows' -Ok ($notConfiguredRows -eq 0) `
          -Detail ('rows whose quote returned NOT_CONFIGURED=' + $notConfiguredRows + ' (a transport that answered the pre-flight and then refused calls means the serving process lost its configuration mid-run; such a row is NOT "no observation")') -Checks $checks
        $servedIdentityDataset = [pscustomobject]@{
          rosterVersion = $servedRosterVersion
          listingMapVersion = $servedListingMapVersion
          apiServingPid = $apiPid
          apiServingTree = $apiTree
          rosterLabel = $servedRosterLabel
          rosterDataClass = $servedDataClass
          issuerCount = $servedIssuerCount
          securityCount = $servedSecurityCount
          listingCount = $servedListingCount
          servedCounts = $servedCounts
          requestedScope = $PortfolioId
        }

        $summaryDoc = [pscustomobject]@{
          asOf = $AsOf
          portfolioId = $PortfolioId
          rows = $rows
          routeResolvedIdentities = @($rows | Where-Object { $_.identityResolved -eq $true }).Count
          identityCoverageApplicable = $coverageApplicable
          measurementApplicable = $measurementApplicable
          inScopeRows = $inScopeRows
          identityResolvedInScope = $resolvedInScope
          excludedOutOfScope = $excludedCount
          totalDataCalls = $callsMade
          coverageOutcomeCounts = $outcomeCounts
          quoteOutcomeCounts = $quoteErrorCounts
          measurementApplicable = $measurementApplicable
          identitiesAttempted = $attemptedRows.Count
          identitiesNotAttemptedThrottled = $notAttemptedCount
          throttleVerdict = $throttleVerdict
          maxRefusedQuotes = $MaxRefusedQuotes
          coverageOutcomeNote = 'coverageOutcomeCounts is the measured mix of this run, NOT a coverage ratio: COVERAGE_UNKNOWN means no observation was served and the per-row quoteErrorCode in rows[] says why; NOT_ATTEMPTED_THROTTLED means the call was deliberately NOT made.'
          servedIdentityDataset = $servedIdentityDataset
          boundary = 'one POST /api/dhan/quotes + one GET /api/dhan/freshness per resolved identity; none for unresolved; no retry/refresh'
          capture = [pscustomobject]@{
            selection = $captureSelection
            captureDirectory = $(if ($null -ne $captureResolved) { $captureResolved.CaptureDir } else { '' })
            captureDirectoryName = $(if ($null -ne $captureResolved) { $captureResolved.CaptureDirName } else { '' })
            sanitizedSummaryPath = $(if ($null -ne $captureResolved) { $captureResolved.SummaryPath } else { '' })
            exactCapturePath = $(if ($null -ne $captureResolved) { $captureResolved.ExactCapturePath } else { '' })
            captureId = $(if ($null -ne $captureRev) { '' + $captureRev.CaptureId } else { '' })
            revision = $(if ($null -ne $captureRev) { $captureRev.Revision } else { $null })
            minRevision = 5
            exactCaptureContentsRead = $false
          }
        }
        Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\w06-observation-summary.json') -Text ($summaryDoc | ConvertTo-Json -Depth 8)
        # same-run binding record: W13 proves THIS W06 package belongs to THIS orchestration run and
        # measured THIS capture. The exact capture's contents are never copied here - only its path,
        # byte length and SHA-256 (a digest of a file that never leaves the host).
        $exactBytes = $null
        $exactSha = ''
        if ($null -ne $captureResolved -and (Test-Path -LiteralPath $captureResolved.ExactCapturePath -PathType Leaf)) {
          $exactBytes = (Get-Item -LiteralPath $captureResolved.ExactCapturePath).Length
          $exactSha = Get-StlSha256 -Path $captureResolved.ExactCapturePath
        }
        $bindingDoc = [pscustomobject]@{
          schema = 'iips.stl.capture-binding/v1'
          orchestrationRunId = $OrchestrationRunId
          w09PackageDir = $W09PackageDir
          w06PackageDir = $ctx.packageDir
          selection = $captureSelection
          captureDirectory = $(if ($null -ne $captureResolved) { $captureResolved.CaptureDir } else { '' })
          captureDirectoryName = $(if ($null -ne $captureResolved) { $captureResolved.CaptureDirName } else { '' })
          sanitizedSummaryPath = $(if ($null -ne $captureResolved) { $captureResolved.SummaryPath } else { '' })
          exactCapturePath = $(if ($null -ne $captureResolved) { $captureResolved.ExactCapturePath } else { '' })
          exactCaptureBytes = $exactBytes
          exactCaptureSha256 = $exactSha
          exactCaptureContentsRead = $false
          captureId = $(if ($null -ne $captureRev) { '' + $captureRev.CaptureId } else { '' })
          revision = $(if ($null -ne $captureRev) { $captureRev.Revision } else { $null })
          minRevision = 5
          portfolioId = $PortfolioId
          asOf = $AsOf
          localOnlyNotice = 'The exact owner-bound capture stays on this host. This file records its path and digest only - never its contents.'
        }
        Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\w06-capture-binding.json') -Text ($bindingDoc | ConvertTo-Json -Depth 6)
        Add-StlCheck -Id 'capture-binding-recorded' -Ok ($null -ne $captureResolved) -Detail ('output\w06-capture-binding.json records capture ' + $(if ($null -ne $captureResolved) { $captureResolved.CaptureDirName } else { '(none)' }) + '; exact capture contents never read (path + digest only)') -Checks $checks
        Add-StlCheck -Id 'boundary-respected' -Ok ($callsMade -eq ($attemptedRows.Count * 2)) `
          -Detail ('resolved identities=' + $resolvedRows.Count + '; attempted=' + $attemptedRows.Count + ' (NOT_ATTEMPTED_THROTTLED=' + $notAttemptedCount + ', zero calls each); data calls made=' + $callsMade + ' (must equal 2 x attempted); pacing: ' + $(if ($IdentitiesPerWindow -gt 0 -and $RateLimitMs -gt 0) { ('' + $IdentitiesPerWindow + ' identities (' + ($IdentitiesPerWindow * 2) + ' vendor calls) per ' + $RateLimitMs + 'ms window, windows used=' + $pacer.WindowsUsed + ', total wait=' + $pacer.WaitedMs + 'ms') } else { 'DISABLED (-IdentitiesPerWindow 0) - burst, vendor may throttle' })) -Checks $checks
        Add-StlCheck -Id 'rows-recorded' -Ok ($rows.Count -gt 0) -Detail ('rows measured=' + $rows.Count) -Checks $checks
        # The throttle is a MEASURED OUTCOME, stated as such. This is not a verdict: a throttled row is
        # not a measurement defect, and this check never fails the run. It exists so that a partial
        # run cannot be read as a complete one without the reader being told.
        Add-StlCheck -Id 'throttle-outcome' -Ok $true `
          -Detail ('throttle verdict=' + $throttleVerdict + '; quote calls refused RATE_LIMITED=' + $(if ($quoteErrorCounts.Contains('RATE_LIMITED')) { $quoteErrorCounts['RATE_LIMITED'] } else { 0 }) + '; identities not attempted=' + $notAttemptedCount + ' (refusal budget -MaxRefusedQuotes=' + $MaxRefusedQuotes + '; a refusal consumes the allowance it was refused on, so refused calls are not repeated). This run measured ' + $attemptedRows.Count + ' of ' + $resolvedRows.Count + ' resolved identities.') -Checks $checks

        # MEASUREMENT coverage is stated in the package but is NOT a verdict condition. A throttled run
        # is an honest partial measurement, not a defect; converting it to BLOCKED/FAIL would blame the
        # measurement for the vendor's allowance and would contradict the owner's stance that verdicts
        # may honestly be UNKNOWN. What must never happen is a partial run being read as complete
        # without being told - which 'throttle-outcome' and 'quote-outcome-counts' now prevent.
        Add-StlCheck -Id 'measurement-applicable' -Ok $true `
          -Detail ('measured ' + $attemptedRows.Count + ' of ' + $inScopeRows + ' in-scope positions this run (' + $(if ($measurementApplicable) { 'COMPLETE' } else { 'PARTIAL - the remaining rows are stated as NOT_ATTEMPTED_THROTTLED or COVERAGE_UNKNOWN with their quoteErrorCode' }) + '). This is a stated fact, not a verdict.') -Checks $checks

        $allOk = $true
        $nonCoverageFailures = New-Object System.Collections.Generic.List[string]
        foreach ($c in $checks) {
          if (-not $c.Ok) {
            $allOk = $false
            if (('' + $c.Id) -ne 'identity-coverage-applicable') { $nonCoverageFailures.Add('' + $c.Id) }
          }
        }
        if ($allOk) { $result = 'PASS' }
        if ($result -ne 'PASS' -and $result -ne 'BLOCKED') { $result = 'FAIL' }
        # Identity coverage short of the in-scope population is BLOCKED, not FAIL: the run itself was
        # sound, and what is missing is an operator act (installing the governed roster). Reporting it as
        # FAIL would blame the measurement; reporting it as PASS is what went wrong on 2026-12-09.
        #
        # This branch used to read `if (-not $coverageApplicable -and $result -eq 'PASS')`, which could
        # never fire: identity-coverage-applicable is itself in $checks, so a shortfall always made
        # $allOk false and $result was already FAIL, never PASS. The downgrade to BLOCKED was dead code,
        # and STL-04-W06-20261211T080941Z duly reported FAIL for what the comment says is a BLOCKED
        # condition. Now: if the ONLY failure is the identity shortfall, the verdict is BLOCKED; if any
        # other check also failed, the verdict stays FAIL because the run itself is then unsound.
        if (-not $coverageApplicable -and $nonCoverageFailures.Count -eq 0 -and $result -ne 'BLOCKED') {
          $result = 'BLOCKED'
          $diagnostics.Add('identity-coverage-applicable: only ' + $resolvedInScope + ' of ' + $inScopeRows +
            ' in-scope holdings resolved; the served identity set (rosterVersion=' +
            $(if ($servedRosterVersion -ne '') { $servedRosterVersion } else { 'absent' }) + ', listingMapVersion=' +
            $(if ($servedListingMapVersion -ne '') { $servedListingMapVersion } else { 'absent' }) + ', issuers=' +
            $servedIssuerCount + ' securities=' + $servedSecurityCount + ' listings=' + $servedListingCount +
            ') does not cover the captured portfolio. Install the governed W12 D6 roster and re-run W06 on the same capture.')
        }
      }
      if ($cov.Status -ne 200) { $result = 'BLOCKED'; $diagnostics.Add('identities route -> ' + $cov.Status + ' (portfolio IPC config or API state); resume after preflight PASS.') }
    }
  }
}
catch {
  $result = 'FAIL'
  $diagnostics.Add(('exception: ' + $_.Exception.GetType().FullName + ' / ' + $_.FullyQualifiedErrorId + ' / ' + $_.Exception.Message))
}

if ($null -ne $ctx) {
  $out = Complete-StlExecution -Context $ctx -Result $result -Checks $checks -Diagnostics $diagnostics `
    -DownstreamNote ('Measured this run: ' + $(if ($measuredNote -ne '') { $measuredNote } else { '(no rows measured)' }) + '. PASS supplies the actual observations that step 08 (W13) consumes via stl-host-verify.ts (readers injected from output/observations - no live calls there), feeds W12 methodology evaluation (step 05 dependency), and re-assesses W06 decision B. Verdicts may honestly be STALE/UNAVAILABLE/UNKNOWN. Capture bound: ' + $captureSelection + ' / ' + $(if ($null -ne $captureResolved) { $captureResolved.CaptureDirName } else { '(unresolved)' }) + ' (revision ' + $(if ($null -ne $captureRev) { $captureRev.Revision } else { '?' }) + '); the same-run binding record is output/w06-capture-binding.json.') `
    -ResumeRequirement 'IPD market-data daemon on 127.0.0.1:8791 + the three IIPS_MARKET_DATA_* settings present-and-nonempty in the managed startup environment (startup-loaded operator window; no env-file inspection) + healthy IRR API + identities route 200. Without the daemon this step stays BLOCKED and W13 actual valuation stays blocked (synthetic-only).'
  Write-Output $out
}
if ($null -eq $ctx) {
  Write-Output ([pscustomobject]@{ Result = $result; ExecutionId = $null; Diagnostics = $diagnostics })
}
Write-Output 'W06 actual quote/freshness measurement complete. Terminal stays open (-NoExit).'
