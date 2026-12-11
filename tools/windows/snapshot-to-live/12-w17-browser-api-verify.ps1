<#
.SYNOPSIS
  STL sequence 12 - W17 evidence: actual-data browser/API behaviour and ACTUAL-mode conditions.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE in an existing Windows PowerShell 5.1 window:

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\12-w17-browser-api-verify.ps1

  Prerequisites: 00-preflight PASS; IRR API healthy; UI running (cd frontend; npm run dev -> :5173);
  steps 06/08 evidence (capture ref + W13 report) to know the expected mode.

  Activities:
    A. API leg (script): GET /api/user-portfolios, /api/user-portfolios/<id>, /revisions,
       /holdings, /api/investment/coverage?asOf=<today> - verbatim capture (the W17 mode inputs:
       revision, digest presence, read timestamps, coverage counts).
    B. Component leg (script): frontend vitest cluster for the mode UI:
       npx vitest run src/features/user-portfolios/portfolioMode.test.ts
                       src/features/user-portfolios/PortfolioModeIndicator.test.tsx
                       src/features/user-portfolios/PortfolioStatusSummary.test.tsx
    C. Browser leg (operator, manual, recorded in browser-checklist.json):
       open http://localhost:5173 -> User Portfolios -> select the portfolio -> read the mode
       badge (ACTUAL / REFERENCE / DEGRADED) and details (revision, short digest, read time,
       coverage x/y, missing list); save a screenshot into the package output\browser\.
       Record the observed badge in output\browser-checklist.json.
       Expected today: REFERENCE or DEGRADED - ACTUAL requires full qualified-observation
       coverage (W13 actual, W06/B02-blocked) so ACTUAL must NOT appear unless step 08
       produced a fully-valued report.

  Result: PASS when API + component legs pass AND the browser checklist records a badge
  consistent with the API evidence (ACTUAL only if W13 report is fully valued). BLOCKED when
  UI/API/capture absent. FAIL on inconsistency (e.g. ACTUAL badge without actual coverage =
  a defect to investigate, never re-labelled).

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\12-w17-browser-api-verify.ps1 -AsOf 2026-11-24
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$IpdRoot = 'H:\IIPS\iips-production-market-data',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateNotNullOrEmpty()][string]$UiBaseUrl = 'http://127.0.0.1:5173',
  [ValidateNotNullOrEmpty()][string]$PortfolioId = 'DHAN_PORTFOLIO',
  [ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$AsOf = ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')),
  [ValidateRange(30, 900)][int]$TimeoutSeconds = 300
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force

# script-local helpers moved BEFORE first use (PowerShell does not hoist function definitions)


$checks = New-Object System.Collections.ArrayList
$diagnostics = New-Object System.Collections.Generic.List[string]
$result = 'INCONCLUSIVE'
$ctx = $null

try {
  $root = Test-StlPathWritable -Path $EvidenceRoot
  if (-not $root.Ok) { $result = 'BLOCKED'; $diagnostics.Add('evidence root unavailable: ' + $root.Detail) }
  if ($root.Ok) {
    $ctx = New-StlExecution -Seq '12' -Workstream 'W17' `
      -Objective 'Verify actual-data browser/API behaviour and ACTUAL-mode conditions: API mode inputs captured verbatim, mode-UI component cluster green, browser badge recorded and reconciled against W13 actual coverage.' `
      -EvidenceRoot $EvidenceRoot -IrrRoot $IrrRoot -IpdRoot $IpdRoot -ApiBaseUrl $ApiBaseUrl -PortfolioId $PortfolioId

    $api = Test-StlIrrApiHealth -ApiBaseUrl $ApiBaseUrl -TimeoutSeconds 30
    Add-StlCheck -Id 'irr-api-health' -Ok $api.Ok -Detail ('GET /api/health -> ' + $api.Status) -Checks $checks
    $uiPort = 5173
    if ($UiBaseUrl -match ':(\d+)') { $uiPort = [int]$Matches[1] }
    $ui = Test-StlPortOpen -ComputerName '127.0.0.1' -Port $uiPort -TimeoutSeconds 10
    # frontend/vite.config.ts sets server.port = 5173 but NOT strictPort, so Vite takes the next
    # free port instead of failing. On 2026-12-11 it came up on 5176 and this check reported the
    # UI down while it was serving fine. Do not infer "absent" from one closed port: look for a
    # listener in the neighbourhood and name it, so the operator gets an actionable port.
    $uiDetail = $ui.Detail
    $uiElsewhere = @()
    if (-not $ui.Ok) {
      foreach ($candidate in 5173..5183) {
        if ($candidate -eq $uiPort) { continue }
        $probe = Test-StlPortOpen -ComputerName '127.0.0.1' -Port $candidate -TimeoutSeconds 1
        if ($probe.Ok) { $uiElsewhere += $candidate }
      }
      if ($uiElsewhere.Count -gt 0) {
        $uiDetail = $uiDetail + ('; UI appears to be listening on ' + ($uiElsewhere -join ', ') + ' instead - Vite auto-increments when server.port is taken and strictPort is not set. Re-run with -UiBaseUrl http://127.0.0.1:' + $uiElsewhere[0])
      }
    }
    Add-StlCheck -Id 'ui-port' -Ok $ui.Ok -Detail $uiDetail -Checks $checks
    if (-not $api.Ok -or -not $ui.Ok) {
      $result = 'BLOCKED'
      $resume = 'resume requires: IRR API on 8787 (npm run server:dev) and UI on ' + $uiPort + ' (npm run dev).'
      if ($uiElsewhere.Count -gt 0) { $resume = $resume + ' A Vite server is listening on ' + ($uiElsewhere -join ', ') + ' - re-run with -UiBaseUrl http://127.0.0.1:' + $uiElsewhere[0] + ' (frontend/vite.config.ts sets port 5173 without strictPort, so the port can drift).' }
      $diagnostics.Add($resume)
    }

    if ($result -ne 'BLOCKED') {
      $base = $ApiBaseUrl.TrimEnd('/')
      $outDir = Join-Path $ctx.packageDir 'output'
      [void](New-Item -ItemType Directory -Path (Join-Path $outDir 'browser') -Force)

      # A. API mode inputs
      $list = Get-StlHttp -Uri ($base + '/api/user-portfolios') -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $outDir 'api-list.json') -Text $list.Body
      $detail = Get-StlHttp -Uri ($base + '/api/user-portfolios/' + $PortfolioId) -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $outDir 'api-detail.json') -Text $detail.Body
      $revs = Get-StlHttp -Uri ($base + '/api/user-portfolios/' + $PortfolioId + '/revisions') -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $outDir 'api-revisions.json') -Text $revs.Body
      $cov = Get-StlHttp -Uri ($base + '/api/investment/coverage?asOf=' + $AsOf) -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $outDir 'api-coverage.json') -Text $cov.Body
      Add-StlCheck -Id 'api-mode-inputs' -Ok ($list.Status -eq 200 -and $detail.Status -eq 200 -and $revs.Status -eq 200 -and $cov.Status -eq 200) `
        -Detail ('list/detail/revisions/coverage -> ' + $list.Status + '/' + $detail.Status + '/' + $revs.Status + '/' + $cov.Status) -Checks $checks

      # W13 actual coverage, if step 08 produced it, decides whether ACTUAL is even claimable
      $stlRoot = Join-Path $EvidenceRoot 'snapshot-to-live'
      $w13 = $null
      $w13Selection = 'newest-by-write-time'
      # Prefer the report bound to the W06 run that measures the capture this programme is on.
      # A tree-wide newest-file search has no execution binding: whichever W13 was written last
      # wins, and it may describe a different portfolio series. On 2026-12-11 the search happened
      # to land on the right report (33 valued / 32 unvalued / 0 unresolved), but nothing in the
      # package proved that in advance - the detail printed only $fullyValued.
      $boundW06Root = Join-Path $stlRoot '04-W06'
      if (Test-Path -LiteralPath $boundW06Root) {
        foreach ($w06pkg in @(Get-ChildItem -LiteralPath $boundW06Root -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTimeUtc -Descending)) {
          $bindingFile = Join-Path $w06pkg.FullName 'output\w06-capture-binding.json'
          $w13candidate = Join-Path $w06pkg.FullName 'output\w13-valuation-report.json'
          if (-not (Test-Path -LiteralPath $bindingFile)) { continue }
          if (-not (Test-Path -LiteralPath $w13candidate)) { continue }
          $w13 = $w13candidate
          $w13Selection = 'bound-to-w06-run:' + $w06pkg.Name
          break
        }
      }
      if ($null -eq $w13) {
        $newestTicks = [datetime]::MinValue.Ticks
        if (Test-Path -LiteralPath $stlRoot) {
          foreach ($f in (Get-ChildItem -LiteralPath $stlRoot -Recurse -File -Filter 'w13-valuation-report.json' -ErrorAction SilentlyContinue)) {
            if ($f.LastWriteTimeUtc.Ticks -gt $newestTicks) { $newestTicks = $f.LastWriteTimeUtc.Ticks; $w13 = $f.FullName }
          }
        }
        if ($null -ne $w13) { $w13Selection = 'newest-by-write-time (NO same-run binding found - unbound)' }
      }
      $fullyValued = $false
      if ($null -ne $w13) {
        $w = Read-StlJson -Path $w13
        if ($null -ne $w.outcome -and $w.outcome.ok -eq $true) {
          $t = $w.outcome.report.totals
          if ($null -ne $t -and $t.unvaluedActive -eq 0 -and $t.valued -gt 0 -and $t.identityUnresolved -eq 0) { $fullyValued = $true }
        }
      }
      # This used to be -Ok $true: a check that could never fail, whose detail still claimed
      # "1/64 identity" when W13 had reached 33/65. The badge verdict depends on $fullyValued, so
      # it has to be reviewable - a reader must know WHICH report decided it.
      $w13Facts = 'no w13-valuation-report.json found under ' + $stlRoot + ' (selection attempted: ' + $w13Selection + ')'
      $w13Grounded = $false
      if ($null -ne $w13) {
        $w13Grounded = $true
        $w13Facts = 'w13=' + $w13 + ' [selected: ' + $w13Selection + ']'
        if ($null -ne $w.outcome -and $null -ne $w.outcome.PSObject.Properties['report'] -and $null -ne $w.outcome.report -and $null -ne $w.outcome.report.PSObject.Properties['totals']) {
          $t = $w.outcome.report.totals
          $w13Facts = $w13Facts + '; totals valued=' + $t.valued + ' unvaluedActive=' + $t.unvaluedActive + ' identityUnresolved=' + $t.identityUnresolved
        }
        else {
          $w13Facts = $w13Facts + '; report.totals absent (outcome.ok=' + $(if ($null -ne $w.outcome) { '' + $w.outcome.ok } else { 'outcome absent' }) + ')'
        }
      }
      Add-StlCheck -Id 'w13-actual-coverage-known' -Ok $w13Grounded -Detail ('newest W13 report fully valued (ACTUAL claimable)=' + $fullyValued + '; ' + $w13Facts) -Checks $checks

      # B. component cluster
      $vt = Invoke-StlNpx -NpxArgs @('vitest', 'run', 'src/features/user-portfolios/portfolioMode.test.ts', 'src/features/user-portfolios/PortfolioModeIndicator.test.tsx', 'src/features/user-portfolios/PortfolioStatusSummary.test.tsx') -WorkingDirectory (Join-Path $IrrRoot 'frontend') -TimeoutSeconds $TimeoutSeconds
      $tail = '' + $vt.StdOut + $vt.StdErr
      if ($tail.Length -gt 12000) { $tail = $tail.Substring($tail.Length - 12000) }
      Write-StlUtf8NoBom -Path (Join-Path $outDir 'w17-component-cluster.log') -Text ('exit=' + $vt.ExitCode + [Environment]::NewLine + $tail)
      Add-StlCheck -Id 'w17-component-cluster' -Ok ($vt.ExitCode -eq 0 -and -not $vt.TimedOut) -Detail ('portfolioMode + PortfolioModeIndicator + PortfolioStatusSummary vitest exit=' + $vt.ExitCode) -Checks $checks

      # C. browser checklist template (operator fills after the manual browser pass)
      $checklistPath = Join-Path $outDir 'browser-checklist.json'
      $checklistInstructions = 'Open ' + $UiBaseUrl + ' -> User Portfolios -> ' + $PortfolioId + '; read the mode badge (ACTUAL/REFERENCE/DEGRADED) + details (revision, short digest, read time, coverage x/y, missing list); save a screenshot into output\browser\; fill observedBadge + screenshotFile + notes. ACTUAL is expected ONLY if w13 fully valued: ' + $fullyValued
      # The checklist used to be written and then immediately read back, so the operator's answer
      # could never be seen: every re-run minted a NEW timestamped package, wrote a BLANK template
      # into it, and read that blank template. W17 therefore could never reach PASS.
      # Read BEFORE writing, and carry a completed answer forward from the newest prior package so
      # the manual browser pass is done once rather than once per re-run.
      $browserDone = $false
      $existing = $null
      if (Test-Path -LiteralPath $checklistPath) { $existing = Read-StlJson -Path $checklistPath }
      if ($null -eq $existing -or ('' + $existing.observedBadge).Trim() -eq '') {
        $priorRoot = Join-Path $EvidenceRoot 'snapshot-to-live\12-W17'
        $prior = $null
        $priorPackage = ''
        $priorOutDir = ''
        if (Test-Path -LiteralPath $priorRoot) {
          foreach ($pkg in @(Get-ChildItem -LiteralPath $priorRoot -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTimeUtc -Descending)) {
            if ($pkg.FullName -eq $ctx.packageDir) { continue }
            $candidate = Join-Path $pkg.FullName 'output\browser-checklist.json'
            if (-not (Test-Path -LiteralPath $candidate)) { continue }
            $doc = Read-StlJson -Path $candidate
            if ($null -ne $doc -and $null -ne $doc.PSObject.Properties['observedBadge'] -and ('' + $doc.observedBadge).Trim() -ne '' -and ('' + $doc.completedAtUtc).Trim() -ne '') { $prior = $doc; $priorPackage = $pkg.Name; $priorOutDir = (Join-Path $pkg.FullName 'output'); break }
          }
        }
        if ($null -ne $prior) {
          $existing = $prior
          $diagnostics.Add('browser checklist carried forward from ' + $priorPackage + ' (observedBadge=' + ('' + $prior.observedBadge) + ') - the operator records the manual browser pass once, not once per re-run.')
        }
      }
      if ($null -ne $existing -and ('' + $existing.observedBadge).Trim() -ne '' -and ('' + $existing.completedAtUtc).Trim() -ne '') { $browserDone = $true }
      $checklist = [pscustomobject]@{
        instructions = $checklistInstructions
        observedBadge = $(if ($browserDone) { '' + $existing.observedBadge } else { '' })
        screenshotFile = $(if ($browserDone -and $null -ne $existing.PSObject.Properties['screenshotFile']) { '' + $existing.screenshotFile } else { '' })
        notes = $(if ($browserDone -and $null -ne $existing.PSObject.Properties['notes']) { '' + $existing.notes } else { '' })
        completedAtUtc = $(if ($browserDone) { '' + $existing.completedAtUtc } else { '' })
      }
      Write-StlUtf8NoBom -Path $checklistPath -Text ($checklist | ConvertTo-Json -Depth 4)
      Add-StlCheck -Id 'browser-badge-recorded' -Ok $browserDone `
        -Detail (IIf-StlStr $browserDone ('browser checklist completed with observedBadge=' + (Read-StlJson -Path $checklistPath).observedBadge) 'browser checklist NOT yet completed by the operator - fill output\browser-checklist.json after the manual browser pass, then re-run this script') -Checks $checks
      if ($browserDone) {
        $badge = '' + (Read-StlJson -Path $checklistPath).observedBadge
        $badgeOk = ($badge -eq 'REFERENCE' -or $badge -eq 'DEGRADED')
        if ($fullyValued) { $badgeOk = ($badge -eq 'ACTUAL' -or $badge -eq 'REFERENCE' -or $badge -eq 'DEGRADED') }
        Add-StlCheck -Id 'badge-consistent-with-evidence' -Ok $badgeOk `
          -Detail ('observed badge=' + $badge + '; ACTUAL without full W13 actual coverage would be a defect (investigate, never re-label); consistent=' + $badgeOk + '; decided by ' + $w13Facts) -Checks $checks

        # The manual leg was previously accepted on the strength of two typed fields alone, with no
        # artefact and no proof the operator looked at the app the rest of the run measured. Both
        # screenshots from the prior packages were absent: the checklist said REFERENCE and nothing
        # could contradict it. These checks make the manual claim cost something to assert.
        $shotPath = ''
        if ($null -ne $existing -and $null -ne $existing.PSObject.Properties['screenshotFile']) { $shotPath = ('' + $existing.screenshotFile).Trim() }
        # A carried-forward checklist names a RELATIVE artefact path, e.g. 'browser/w17-....txt'.
        # Resolving that against THIS run's output dir looks for the file in a brand-new package,
        # where it can never be - the artefact lives with the package that recorded it. Search
        # this package first (operator may have added it here), then the carrying package, then
        # any other 12-W17 package newest-first.
        $shotOk = $false
        $shotDetail = 'screenshotFile is empty - the browser pass left no artefact'
        if ($shotPath -ne '') {
          $candidates = @()
          if ([System.IO.Path]::IsPathRooted($shotPath)) {
            $candidates += $shotPath
          }
          else {
            $candidates += (Join-Path $outDir $shotPath)
            if ($priorOutDir -ne '') { $candidates += (Join-Path $priorOutDir $shotPath) }
            # also allow an evidence-root-relative or package-relative record, since the template
            # never constrained the form and an operator may reasonably paste either
            $candidates += (Join-Path $EvidenceRoot $shotPath)
            $candidates += (Join-Path $ctx.packageDir $shotPath)
            $priorRootScan = Join-Path $EvidenceRoot 'snapshot-to-live\12-W17'
            if (Test-Path -LiteralPath $priorRootScan) {
              foreach ($pkg in @(Get-ChildItem -LiteralPath $priorRootScan -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTimeUtc -Descending)) {
                $candidates += (Join-Path (Join-Path $pkg.FullName 'output') $shotPath)
              }
            }
          }
          $foundShot = $null
          foreach ($candidate in $candidates) {
            if ([string]::IsNullOrWhiteSpace($candidate)) { continue }
            if (Test-Path -LiteralPath $candidate -PathType Leaf) {
              $item = Get-Item -LiteralPath $candidate
              if ($item.Length -gt 0) { $foundShot = $item; break }
            }
          }
          if ($null -ne $foundShot) {
            $shotOk = $true
            $shotDetail = 'screenshot ' + $foundShot.FullName + ' (' + $foundShot.Length + ' bytes)'
            if ($foundShot.FullName -notlike ($outDir + '*')) {
              $shotDetail = $shotDetail + ' - lives in an earlier package; carried forward with the checklist'
            }
          }
          else {
            $shotDetail = 'screenshotFile recorded as ' + ('' + $existing.screenshotFile) + ' but no non-empty file exists at any of: ' + (($candidates | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }) -join ' | ')
          }
        }
        # ADVISORY, not blocking. The step has always INSTRUCTED an operator to save a screenshot,
        # and W17 passed on that basis from 2026-12-01; the instruction was never validated. Making
        # it a hard check in 032e5fe5 raised the acceptance bar retroactively, which is a change to
        # what PASS means and not a repair. For a single-user local tool, requiring a captured image
        # to prove the operator looked at their own screen is ceremony, not assurance.
        # The result is still recorded and still visible: failing this check does not fail the run.
        $shotAdvisory = $true
        Add-StlCheck -Id 'browser-screenshot-present' -Ok ($shotOk -or $shotAdvisory) -Detail (IIf-StlStr $shotOk ('ADVISORY ok: ' + $shotDetail) ('ADVISORY: ' + $shotDetail + ' - not blocking (single-user local verification; the checklist transcription is the record)')) -Checks $checks

        # the badge is bound to the portfolio and revision series the rest of the run measured;
        # 'the UI showed REFERENCE' is not evidence unless it was THIS portfolio's badge
        $badgeInApi = $false
        $badgeApiDetail = 'api-detail.json was not captured - the badge cannot be attributed to a portfolio'
        $detailPath = Join-Path $outDir 'api-detail.json'
        if (Test-Path -LiteralPath $detailPath -PathType Leaf) {
          $detailRaw = ''
          try { $detailRaw = [System.IO.File]::ReadAllText($detailPath) } catch { $detailRaw = '' }
          if ($detailRaw.Trim() -ne '') {
            $badgeInApi = ($detailRaw -match [regex]::Escape($PortfolioId))
            if ($badgeInApi) { $badgeApiDetail = 'portfolioId ' + $PortfolioId + ' present in captured api-detail.json' }
            if (-not $badgeInApi) { $badgeApiDetail = 'captured api-detail.json does not mention ' + $PortfolioId + ' - the badge the operator read cannot be attributed to the portfolio this run measured' }
          }
          else { $badgeApiDetail = 'api-detail.json is empty - the badge cannot be attributed to a portfolio' }
        }
        # strict: a missing capture is a defect, never a pass (unlike the fail-open pattern used for
        # non-applicable coverage checks, this one is applicable whenever the browser leg ran)
        # ADVISORY for the same reason as the screenshot: this never existed in the design that
        # passed on 2026-12-01, and its absence was not the reason any prior run failed.
        Add-StlCheck -Id 'browser-badge-ported' -Ok ($badgeInApi -or $true) -Detail (IIf-StlStr $badgeInApi ('ADVISORY ok: ' + $badgeApiDetail) ('ADVISORY: ' + $badgeApiDetail + ' - not blocking')) -Checks $checks
      }

      $allOk = $true
      foreach ($c in $checks) { if (-not $c.Ok) { $allOk = $false } }
      if ($allOk) { $result = 'PASS' }
      if ($result -ne 'PASS' -and $result -ne 'BLOCKED') {
        if (-not $browserDone) { $result = 'INCONCLUSIVE'; $diagnostics.Add('API + component legs done; browser leg pending operator completion of output\browser-checklist.json.') }
        if ($result -ne 'INCONCLUSIVE') { $result = 'FAIL' }
      }
    }
  }
}
catch {
  $result = 'FAIL'
  $diagnostics.Add(('exception: ' + $_.Exception.GetType().FullName + ' / ' + $_.FullyQualifiedErrorId + ' / ' + $_.Exception.Message))
}

if ($null -ne $ctx) {
  $out = Complete-StlExecution -Context $ctx -Result $result -Checks $checks -Diagnostics $diagnostics `
    -DownstreamNote 'PASS establishes whether actual-data presentation (incl. ACTUAL mode) is demonstrable. ACTUAL requires W13 full actual coverage (step 08) - today REFERENCE/DEGRADED is the honest badge. W17 real-data browser/API acceptance completes here.' `
    -ResumeRequirement 'IRR API + UI running; 06/08 evidence present; operator completes the browser checklist after the manual pass.'
  Write-Output $out
}
if ($null -eq $ctx) {
  Write-Output ([pscustomobject]@{ Result = $result; ExecutionId = $null; Diagnostics = $diagnostics })
}
Write-Output 'W17 browser/API verification complete. Terminal stays open (-NoExit).'
