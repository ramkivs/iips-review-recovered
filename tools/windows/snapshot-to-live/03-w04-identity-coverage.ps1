<#
.SYNOPSIS
  STL sequence 3 - W04 evidence: reconcile ACTUAL security-identity coverage (stored
  securityIdentity per holding) against the APPROVED revision-5 census baseline (65/65/0),
  preserving the revision-1 accepted census as historical evidence.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE in an existing Windows PowerShell 5.1 window:

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\03-w04-identity-coverage.ps1

  Prerequisites: 00-preflight PASS; IRR API healthy on :8787; accepted revision-1 capture
  (d1992178-...) and accepted revision-5 capture (e2a3247e-...) locatable for cross-reconciliation.

  APPROVED 2026-12-03 (Principal = Product Owner = Program Authority, single-user IIPS;
  docs/integration/W04-REVISION5-CENSUS-REBASELINE-DECISION-2026-12-03.md): the CURRENT
  stored-identity census baseline is revision 5 - 65 in-scope rows / 65 stored
  securityIdentity.securityId present / 0 null - supplied by the IPD exchange-persistence
  correction (IPD PR #246, commit 626042b1 / merge 0a0bb190; migration 009_holding_exchange).
  The previously accepted revision-1 census (64 rows, 1 resolved = AGI Greenpac
  INE415A01038 -> ISIN:INE415A01038:EQ, 63 unresolved, tracker section 16.286) is PRESERVED
  unchanged as HISTORICAL evidence and is never the pass/fail bar.

  Activities:
    1. Invoke the existing validated W05 step-1 script (tools\windows\W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1)
       against GET /api/investment/coverage?asOf=<today> - it captures the served identities route
       verbatim and validates the five-category census (default expectation: 65 CURRENT rows;
       historical W04 revision-1 baseline forwarded as -W04Baseline* evidence only).
    2. Independently re-count stored securityIdentity from the captured route response
       (explicit nulls count as unresolved; identity is never inferred from symbol/name).
    3. FOUR SEPARATE EVIDENCE BASES, never merged:
       (1) HISTORICAL accepted census on the accepted revision-1 capture of record - identified
           DETERMINISTICALLY by capture-id prefix d1992178-... (2026-11-22 host capture,
           revision 1), not by "last summary encountered": 1/64 = AGI Greenpac
           INE415A01038 (stored ISIN:INE415A01038:EQ, holding:DHAN_PORTFOLIO:0001,
           NON_AUTHORITATIVE), 63 unresolved (tracker section 16.286) - PRESERVED historical record;
       (2) APPROVED CURRENT census on the revision-5 capture of record - identified
           DETERMINISTICALLY by capture-id e2a3247e-... (revision-5 capture, revision 5):
           65/65/0 per the 2026-12-03 decision, INFY ISIN:INE009A01021:EQ exchange NSE;
       (3) LATEST LIVE W03 portfolio evidence, identified by execution id
           STL-02-W03-20261203T122926Z (PASS, ManifestVerifyOk=true): revision 5 / 65 holdings -
           recorded separately as the latest live observation;
       (4) CURRENT live coverage-route observation GET /api/investment/coverage?asOf=<today>,
           recounted from actual stored securityIdentity.securityId values only (never inferred
           from symbol/name/registry; explicit nulls = unresolved).
    4. CARDINALITY RECONCILIATION (output\cardinality-reconciliation.json): the historical
       accepted census (64 rows at revision 1) vs the W03 latest portfolio holdings (65 at
       revision 5) vs the coverage-route total items are distinct populations - recorded
       separately, never silently equated.
    5. REVISION AVAILABILITY: compare maxRevisionInHistory from /api/user-portfolios/<id>/
       revisions against the PRESERVED HISTORICAL accepted capture-of-record revision (1) -
       never against the W03 revision. A newer revision establishes REVISION AVAILABILITY
       ONLY; it does NOT establish that any holding's identity evidence changed. Record
       output\revision-availability.json with the relationship, subsequentRevisionExists,
       the baseline transition (rev 1 -> rev 5, with provenance and reason) and the precise
       missing input for an identity diff.
    6. ENUMERATIONS + BASIS: output\unresolved-holdings.json (expected 0 on the revision-5
       census; rowId + symbol only), output\resolved-holdings.json (65 stored identities),
       output\identity-evidence-basis.json (historical vs current-accepted vs W03-latest-live
       vs current-live, with divergence flag). NOTE: INFY (holding #30/#31, INE009A01021) now
       CARRIES a stored securityIdentity on revision 5 (NSE, ISIN:INE009A01021:EQ) - it is the
       identity-supplying evidence of the re-baselining, never conflated with the historical
       AGI measurement.

  Result: PASS when route capture validates AND the revision-5 current census reconciles AND
  no unexplained drift vs the approved re-baselined expectation. BLOCKED when API/config absent.
  FAIL on any mismatch; the historical rev-1 baseline missing is recorded as its own problem -
  history is preserved, never silently rewritten.

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\03-w04-identity-coverage.ps1 -AsOf 2026-12-03 -W03ExecutionId STL-02-W03-20261203T122926Z
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$IpdRoot = 'H:\IIPS\iips-production-market-data',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateNotNullOrEmpty()][string]$PortfolioId = 'DHAN_PORTFOLIO',
  [ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$AsOf = ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')),
  # ---- current census basis (APPROVED 2026-12-03 revision-5 re-baselining; the pass/fail bar) ----
  [ValidateRange(1, 100000)][int]$CurrentRowCount = 65,
  [ValidateRange(0, 100000)][int]$CurrentStoredIdentityPresent = 65,
  [ValidateRange(0, 100000)][int]$CurrentStoredIdentityNull = 0,
  [ValidateRange(1, 100000)][int]$CurrentRevision = 5,
  [ValidateNotNullOrEmpty()][string]$CurrentAcceptedCaptureId = 'e2a3247e-064a-4733-9d00-4197bea2b47f',
  [ValidateNotNullOrEmpty()][string]$CurrentAcceptedCaptureIdPrefix = 'e2a3247e',
  # ---- historical preserved baseline (revision 1, tracker section 16.286) - recorded, NEVER the pass/fail bar ----
  [ValidateRange(1, 100000)][int]$HistoricalRowCount = 64,
  [ValidateRange(0, 100000)][int]$HistoricalStoredIdentityPresent = 1,
  [ValidateRange(0, 100000)][int]$HistoricalStoredIdentityNull = 63,
  [ValidateNotNullOrEmpty()][string]$HistoricalResolvedSecurityId = 'ISIN:INE415A01038:EQ',
  [ValidateNotNullOrEmpty()][string]$HistoricalCaptureId = 'd1992178-e6e6-4f52-b70a-046db66c446a',
  [ValidateNotNullOrEmpty()][string]$HistoricalCaptureIdPrefix = 'd1992178',
  [ValidateRange(1, 100000)][int]$HistoricalCaptureRevision = 1,
  [ValidateNotNullOrEmpty()][string]$W03ExecutionId = 'STL-02-W03-20261203T122926Z',
  [ValidateRange(30, 900)][int]$TimeoutSeconds = 300
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force

$checks = New-Object System.Collections.ArrayList
$diagnostics = New-Object System.Collections.Generic.List[string]
$result = 'INCONCLUSIVE'
$ctx = $null

try {
  $root = Test-StlPathWritable -Path $EvidenceRoot
  if (-not $root.Ok) { $result = 'BLOCKED'; $diagnostics.Add('evidence root unavailable: ' + $root.Detail) }
  if ($root.Ok) {
    $ctx = New-StlExecution -Seq '03' -Workstream 'W04' `
      -Objective 'Reconcile actual security-identity coverage (stored securityIdentity per holding) against the APPROVED revision-5 census (65/65/0, 2026-12-03 re-baselining), PRESERVING the historical revision-1 census (1 of 64, tracker section 16.286) as historical evidence, and detect revision availability.' `
      -EvidenceRoot $EvidenceRoot -IrrRoot $IrrRoot -IpdRoot $IpdRoot -ApiBaseUrl $ApiBaseUrl -PortfolioId $PortfolioId

    $api = Test-StlIrrApiHealth -ApiBaseUrl $ApiBaseUrl -TimeoutSeconds 30
    Add-StlCheck -Id 'irr-api-health' -Ok $api.Ok -Detail ('GET /api/health -> ' + $api.Status) -Checks $checks
    if (-not $api.Ok) { $result = 'BLOCKED'; $diagnostics.Add('start IRR API (cd frontend; npm run server:dev) and re-run.') }

    if ($result -ne 'BLOCKED') {
      # 1. existing validated W05 step-1 capture of the served identities route
      $step1 = Join-Path $PSScriptRoot '..\W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1'
      Add-StlCheck -Id 'w05-step1-present' -Ok (Test-Path -LiteralPath $step1) -Detail $step1 -Checks $checks
      $step1Out = Join-Path $ctx.packageDir 'output\w05-step1'
      # pass the CURRENT revision-5 row-count bar (65), never the historical baseline;
      # the preserved revision-1 baseline travels as W05-STEP1 evidence-only -W04Baseline* parameters
      # (splatted: idiomatic PowerShell and keeps the invocation free of ambiguity)
      $step1Splat = @{
        RepoRoot = $IrrRoot
        BaseUrl = $ApiBaseUrl
        AsOf = $AsOf
        OutDir = $step1Out
        PortfolioId = $PortfolioId
        ExpectedRowCount = $CurrentRowCount
        W04BaselineRowCount = $HistoricalRowCount
        W04BaselineQualified = $HistoricalStoredIdentityPresent
        W04BaselineMissingOrUnresolved = $HistoricalStoredIdentityNull
        TimeoutSeconds = $TimeoutSeconds
      }
      $step1Result = & $step1 @step1Splat
      $step1Ok = $false
      $step1State = ''
      if ($null -ne $step1Result) {
        if ($null -ne $step1Result.PSObject.Properties['captureState']) { $step1State = '' + $step1Result.captureState }
        if ($null -ne $step1Result.PSObject.Properties['Result']) {
          $step1Ok = (('' + $step1Result.Result) -eq 'OK' -or $step1State -eq 'CAPTURED' -or ([bool]$step1Result.ok))
        }
      }
      $routeCaptureAvailable = ($step1Ok -and (Test-Path -LiteralPath (Join-Path $step1Out 'identities-route-response.json')))
      Add-StlCheck -Id 'w05-step1-route-capture' -Ok $routeCaptureAvailable `
        -Detail ('W05-STEP1 result: ' + $(if ($null -ne $step1Result) { '' + $step1Result.Result } else { 'null' }) + ' captureState=' + $step1State + '; route capture usable=' + $routeCaptureAvailable + ' (FAILED-EXCEPTION/CAPTURED-UNAVAILABLE/INVALID-RESPONSE-SHAPE are never a valid census)') -Checks $checks

      # 2. deterministic evidence bases:
      #    (1) PRESERVED historical accepted revision-1 capture of record (2026-11-22 host capture
      #        d1992178-...), identified by CAPTURE-ID - not by "last summary encountered";
      #    (2) APPROVED CURRENT revision-5 capture of record (e2a3247e-..., revision 5), same
      #        deterministic discovery, current census basis;
      #    (3) latest live W03 portfolio evidence, identified by EXECUTION ID
      #        (STL-02-W03-20261203T122926Z: PASS, ManifestVerifyOk, revision 5 / 65 holdings);
      #    (4) current live coverage-route observation, recounted from stored securityIdentity.
      $searchRoots = @($EvidenceRoot, (Join-Path $env:LOCALAPPDATA 'IIPS\\w11-dep1-capture'), 'C:\\iips-evidence', 'C:\\iips-evidence\\IID-STAGE4-20261116')
      $accepted = Find-StlAcceptedCaptureOfRecord -SearchRoots $searchRoots -CaptureId $HistoricalCaptureId -CaptureIdPrefix $HistoricalCaptureIdPrefix -ExpectedRevision $HistoricalCaptureRevision
      $accDetail = IIf-StlStr $accepted.Found ($accepted.CaptureId + ' at ' + $accepted.Path + ' revision=' + $accepted.Revision) ('NOT identified - ' + $accepted.Problem)
      Add-StlCheck -Id 'accepted-capture-identified' -Ok $accepted.Found `
        -Detail ('PRESERVED historical accepted revision-1 capture of record: ' + $accDetail + ' (scanned ' + $accepted.ScannedCount + ' summaries, matched ' + $accepted.MatchCount + ' representation(s) across ' + $accepted.CaptureCount + ' capture(s))') -Checks $checks
      $current = Find-StlAcceptedCaptureOfRecord -SearchRoots $searchRoots -CaptureId $CurrentAcceptedCaptureId -CaptureIdPrefix $CurrentAcceptedCaptureIdPrefix -ExpectedRevision $CurrentRevision
      $curDetail = IIf-StlStr $current.Found ($current.CaptureId + ' at ' + $current.Path + ' revision=' + $current.Revision) ('NOT identified - ' + $current.Problem)
      Add-StlCheck -Id 'current-capture-identified' -Ok $current.Found `
        -Detail ('APPROVED CURRENT revision-5 capture of record: ' + $curDetail + ' (scanned ' + $current.ScannedCount + ' summaries, matched ' + $current.MatchCount + ' representation(s) across ' + $current.CaptureCount + ' capture(s))') -Checks $checks
      $w03 = Get-StlW03ExecutionEvidence -EvidenceRoot $EvidenceRoot -ExecutionId $W03ExecutionId
      $w03Detail = IIf-StlStr (-not $w03.Found) (' - ' + $w03.Problem) ''
      Add-StlCheck -Id 'w03-live-evidence-recorded' -Ok ($w03.Found -and $w03.Result -eq 'PASS' -and $w03.ManifestVerifyOk -and $null -ne $w03.Revision -and $null -ne $w03.HoldingsCount) `
        -Detail ('W03 execution ' + $W03ExecutionId + ': result=' + $w03.Result + ' ManifestVerifyOk=' + $w03.ManifestVerifyOk + ' revision=' + $w03.Revision + ' holdings=' + $w03.HoldingsCount + $w03Detail) -Checks $checks

      # 3. capture the live routes verbatim (coverage route via W05-STEP1 above; revisions here)
      $respPath = Join-Path $step1Out 'identities-route-response.json'
      $cov = $null
      if ($routeCaptureAvailable) { $cov = Read-StlJson -Path $respPath }
      $revs = Get-StlHttp -Uri ($ApiBaseUrl.TrimEnd('/') + '/api/user-portfolios/' + $PortfolioId + '/revisions') -TimeoutSeconds $TimeoutSeconds
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\api-revisions.json') -Text $revs.Body
      $revsObj = $null
      if ($revs.Status -eq 200) { $revsObj = Read-StlJson -Path (Join-Path $ctx.packageDir 'output\\api-revisions.json') }

      # 4. compare the evidence bases via the shared pure helper (the same code the
      #    Pester suite drives with synthetic fixtures): historical accepted census vs
      #    APPROVED CURRENT revision-5 census vs W03 latest live vs current coverage route;
      #    cardinality reconciliation; revision availability
      #    (max history vs the PRESERVED HISTORICAL ACCEPTED revision, never vs the W03 revision)
      $cmp = Compare-StlW04EvidenceBases -AcceptedSummary $accepted.Summary -AcceptedCaptureIdPrefix $HistoricalCaptureIdPrefix -AcceptedRevision $HistoricalCaptureRevision `
        -CurrentAcceptedSummary $current.Summary -CurrentAcceptedCaptureIdPrefix $CurrentAcceptedCaptureIdPrefix -CurrentRevision $CurrentRevision `
        -CurrentRowCount $CurrentRowCount -CurrentStoredIdentityPresent $CurrentStoredIdentityPresent -CurrentStoredIdentityNull $CurrentStoredIdentityNull `
        -W03Evidence $w03 -CoverageResponse $cov -RevisionsResponse $revsObj -RevisionsStatus $revs.Status -PortfolioId $PortfolioId `
        -ExpectedRowCount $HistoricalRowCount -ExpectedQualified $HistoricalStoredIdentityPresent -ExpectedMissingOrUnresolved $HistoricalStoredIdentityNull -ExpectedResolvedSecurityId $HistoricalResolvedSecurityId

      # 5. evidence outputs
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\resolved-holdings.json') -Text ([pscustomobject]@{ asOf = $AsOf; portfolioId = $PortfolioId; routeAvailable = $cmp.CoverageAvailable; resolvedCount = $cmp.ResolvedCount; expectedStoredIdentityPresent = $CurrentStoredIdentityPresent; note = $(if ($cmp.CoverageAvailable) { 'live route recount from stored securityIdentity only (revision-5 census: ' + $CurrentStoredIdentityPresent + ' expected)' } else { 'ROUTE UNAVAILABLE (W05 capture failed) - no census computed; absent counts are NOT a measurement; the current revision-5 accepted census (65/65/0) is not overwritten and the historical revision-1 (1/64) evidence is preserved' }); holdings = $cmp.ResolvedRows } | ConvertTo-Json -Depth 6)
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\unresolved-holdings.json') -Text ([pscustomobject]@{ asOf = $AsOf; portfolioId = $PortfolioId; routeAvailable = $cmp.CoverageAvailable; unresolvedCount = $cmp.UnresolvedCount; expectedUnresolved = $CurrentStoredIdentityNull; note = 'each unresolved holding is missing a stored securityIdentity.securityId on the current revision; no identity is inferred from symbol/name/registry'; routeNote = $(if ($cmp.CoverageAvailable) { '' } else { 'ROUTE UNAVAILABLE (W05 capture failed) - enumeration not produced; zeros would be a fabricated census' }); holdings = $cmp.UnresolvedRows } | ConvertTo-Json -Depth 6)
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\cardinality-reconciliation.json') -Text ($cmp.Cardinality | ConvertTo-Json -Depth 6)
      $basis = [pscustomobject]@{
        asOf = $AsOf
        historicalAcceptedEvidence = $cmp.HistoricalAcceptedEvidence
        currentAcceptedEvidence = [pscustomobject]@{
          basis = 'APPROVED CURRENT revision-5 capture of record (2026-12-03 capture ' + $CurrentAcceptedCaptureIdPrefix + '-..., captureId ' + $cmp.CurrentCaptureId + ', revision ' + $cmp.CurrentRevision + ')'
          census = '65 of 65 in-scope rows resolved/stored (2026-12-03 re-baselining): all 65 accepted holdings carry stored securityIdentity.securityId on revision 5; INFY ISIN:INE009A01021:EQ (NSE) is the identity-supplying holding; 0 null'
          nature = 'APPROVED CURRENT revision-5 re-baselined census (Principal=PO=PA decision 2026-12-03); successor to the revision-1 historical census, which is preserved unchanged'
        }
        baselineTransition = $cmp.BaselineTransition
        latestLiveW03PortfolioEvidence = [pscustomobject]@{
          basis = 'W03 execution ' + $W03ExecutionId + ' (result ' + $cmp.W03Result + ', ManifestVerifyOk=' + $cmp.W03ManifestVerifyOk + ')'
          revision = $cmp.W03Revision
          holdingsCount = $cmp.W03Holdings
          nature = 'LATEST LIVE portfolio capture evidence - a separate evidence basis from the accepted census; a newer revision establishes revision availability only, not an identity change'
        }
        currentLiveCoverageObservation = [pscustomobject]@{
          basis = 'GET /api/investment/coverage?asOf=' + $AsOf + ' (captured verbatim in w05-step1)'
          status = $(if ($cmp.CoverageAvailable) { 'available' } else { 'unavailable-w05-capture-failed' })
          routeTotalItems = $cmp.CoverageTotalItems
          inScopeRows = $cmp.CoverageInScopeRows
          excludedOtherPortfolioItems = @($cmp.CoverageExcludedItems | ForEach-Object { $_.observationId })
          spotCheckSecurityId = $cmp.CurrentSpotCheckSecurityId
          spotCheckFound = $cmp.CurrentSpotCheckFound
          resolvedCount = $cmp.ResolvedCount
          unresolvedCount = $cmp.UnresolvedCount
          nature = 'CURRENT live API observation as of ' + $AsOf + ', recounted from stored securityIdentity only'
        }
        currentCensusOk = $cmp.CurrentCensusOk
        divergentRows = @($cmp.DivergentRows)
        divergentRowsBasis = $cmp.DivergentRowsBasis
        note = 'INFY (holding #30, ISIN:INE009A01021:EQ, NSE) is identity-supplying evidence of the revision-5 re-baselining; the historical AGI Greenpac ISIN:INE415A01038:EQ measurement is the revision-1 historical census only; the two are never conflated'
        checkedAtUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
      }
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\identity-evidence-basis.json') -Text ($basis | ConvertTo-Json -Depth 6)
      $availability = [pscustomobject]@{
        asOf = $AsOf
        portfolioId = $PortfolioId
        revisionsRouteStatus = $revs.Status
        revisionHistoryEntries = $cmp.RevisionHistoryEntries
        maxRevisionInHistory = $cmp.MaxRevisionInHistory
        acceptedCaptureOfRecord = [pscustomobject]@{
          captureId = $(if ($cmp.AcceptedCaptureId -ne '') { $cmp.AcceptedCaptureId } else { $HistoricalCaptureId })
          revision = $cmp.AcceptedRevision
          status = $(if ($accepted.Found) { 'located' } else { 'not-located-baseline-unavailable' })
          note = 'PRESERVED historical accepted revision-1 capture of record (2026-11-22 host capture; PA-accepted 1/64 census, tracker section 16.286) - identified deterministically by full capture id; when not located, revision stays null and is NEVER manufactured as 0'
        }
        currentCaptureOfRecord = [pscustomobject]@{
          captureId = $(if ($cmp.CurrentCaptureId -ne '') { $cmp.CurrentCaptureId } else { $CurrentAcceptedCaptureId })
          revision = $cmp.CurrentRevision
          status = $(if ($current.Found) { 'located' } else { 'not-located-baseline-unavailable' })
          note = 'APPROVED CURRENT revision-5 capture of record (capture ' + $CurrentAcceptedCaptureId + '; 65/65/0, 2026-12-03 re-baselining) - identified deterministically by full capture id'
        }
        baselineTransition = $cmp.BaselineTransition
        latestW03Evidence = [pscustomobject]@{ executionId = $W03ExecutionId; result = $cmp.W03Result; manifestVerifyOk = $cmp.W03ManifestVerifyOk; revision = $cmp.W03Revision; holdingsCount = $cmp.W03Holdings }
        comparisonBasis = 'maxRevisionInHistory is compared against the PRESERVED HISTORICAL accepted capture-of-record revision (' + $(if ($null -ne $cmp.AcceptedRevision) { '' + $cmp.AcceptedRevision } else { 'unavailable' }) + '), never against the W03 revision (' + $cmp.W03Revision + '); when the baseline is unavailable no comparison is made and no revision-zero baseline is generated'
        relationshipToAcceptedCapture = $cmp.RelationshipToAcceptedCapture
        revisionAvailabilityOnly = $cmp.RevisionAvailabilityOnly
        identityChangeProven = $cmp.IdentityChangeProven
        subsequentRevisionExists = $cmp.SubsequentRevisionExists
        holdingsWithChangedIdentityEvidence = 'not determinable from the revisions route alone - a newer revision establishes revision availability only; a per-holding identity diff requires a fresh CONSISTENT_CAPTURE of revision ' + $cmp.MaxRevisionInHistory + ' plus a diff of stored securityIdentity per holding'
        missingInput = 'fresh CONSISTENT_CAPTURE of revision ' + $cmp.MaxRevisionInHistory + ' (IPD G3 provider bound; B02-class host access) plus a per-holding stored-securityIdentity diff; no identity-supplying revision is asserted by revision numbers alone'
        checkedAtUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
      }
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\\revision-availability.json') -Text ($availability | ConvertTo-Json -Depth 6)

      # 6. checks
      Add-StlCheck -Id 'stored-identity-recount' -Ok $cmp.CensusOk `
        -Detail ($(if ($cmp.CoverageAvailable) { 'route items=' + $cmp.CoverageTotalItems + ' in-scope rows=' + $cmp.CoverageInScopeRows + ' storedSecurityIdentity present=' + $cmp.ResolvedCount + ' (expected ' + $CurrentStoredIdentityPresent + ') null(unresolved)=' + $cmp.UnresolvedCount + ' (expected ' + $CurrentStoredIdentityNull + '; nulls never inferred from symbol/name)' } else { 'route UNAVAILABLE (W05 capture failed: ' + $step1State + ') - no census computed; zeros are not a measurement' })) -Checks $checks
      Add-StlCheck -Id 'unresolved-holdings-enumerated' -Ok ($cmp.CoverageAvailable -and $cmp.UnresolvedCount -eq $CurrentStoredIdentityNull) `
        -Detail ($(if ($cmp.CoverageAvailable) { 'output\\unresolved-holdings.json lists ' + $cmp.UnresolvedCount + ' holdings (expected ' + $CurrentStoredIdentityNull + ' on the APPROVED revision-5 census); output\\resolved-holdings.json lists ' + $cmp.ResolvedCount + ' (expected ' + $CurrentStoredIdentityPresent + ')' } else { 'route unavailable - enumerations recorded as unavailable, not as empty census outputs' })) -Checks $checks
      Add-StlCheck -Id 'current-stored-identity-reconciled' -Ok $cmp.CurrentStoredIdentityOk `
        -Detail ('live route storedSecurityId present=' + $cmp.ResolvedCount + ' (expected ' + $CurrentStoredIdentityPresent + ', revision-5 census) vs APPROVED baseline; historical AGI ' + $HistoricalResolvedSecurityId + ' (tracker section 16.286) is PRESERVED historical evidence, not compared as the current census') -Checks $checks
      Add-StlCheck -Id 'evidence-basis-recorded' -Ok (Test-Path -LiteralPath (Join-Path $ctx.packageDir 'output\\identity-evidence-basis.json')) `
        -Detail ('output\\identity-evidence-basis.json: historical accepted (rev ' + $cmp.AcceptedRevision + ', 1/' + $HistoricalRowCount + ') + current accepted (rev ' + $cmp.CurrentRevision + ', ' + $CurrentStoredIdentityPresent + '/' + $CurrentStoredIdentityPresent + ') vs W03 latest live (rev ' + $cmp.W03Revision + ', ' + $cmp.W03Holdings + ' holdings) vs current live route (asOf=' + $AsOf + ') recorded as separate bases; currentCensusOk=' + $cmp.CurrentCensusOk + '; divergentRows=' + @($cmp.DivergentRows).Count) -Checks $checks
      Add-StlCheck -Id 'cardinality-reconciliation-recorded' -Ok (Test-Path -LiteralPath (Join-Path $ctx.packageDir 'output\\cardinality-reconciliation.json')) `
        -Detail ('output\\cardinality-reconciliation.json: historical census rows=' + $HistoricalRowCount + ' vs W03 portfolio holdings=' + $cmp.W03Holdings + ' (rev ' + $cmp.W03Revision + ') vs coverage route total items=' + $cmp.CoverageTotalItems + ' (in-scope ' + $cmp.CoverageInScopeRows + ' + excluded other-portfolio ' + @($cmp.CoverageExcludedItems).Count + ') - populations distinguished, never equated') -Checks $checks
      Add-StlCheck -Id 'revision-drift-recorded' -Ok $true `
        -Detail ('max revision in history=' + $cmp.MaxRevisionInHistory + ' vs PRESERVED HISTORICAL accepted revision=' + $cmp.AcceptedRevision + '; subsequent revision exists=' + $cmp.SubsequentRevisionExists + ' (revision availability only - identity change NOT asserted or proven by revision numbers)') -Checks $checks
      Add-StlCheck -Id 'revision-availability-recorded' -Ok (Test-Path -LiteralPath (Join-Path $ctx.packageDir 'output\\revision-availability.json')) `
        -Detail ('output\\revision-availability.json: maxRevision=' + $cmp.MaxRevisionInHistory + ', historicalAcceptedRevision=' + $cmp.AcceptedRevision + ', currentBaselineTransition recorded, subsequentExists=' + $cmp.SubsequentRevisionExists + ', W03 rev=' + $cmp.W03Revision + ', missingInput recorded verbatim') -Checks $checks

      $allOk = $true
      foreach ($c in $checks) { if (-not $c.Ok) { $allOk = $false } }
      if ($allOk) { $result = 'PASS' }
      if ($result -ne 'PASS' -and $result -ne 'BLOCKED') { $result = 'FAIL' }
    }
  }
}
catch {
  $result = 'FAIL'
  $diagnostics.Add(('exception: ' + $_.Exception.GetType().FullName + ' / ' + $_.FullyQualifiedErrorId + ' / ' + $_.Exception.Message))
}

if ($null -ne $ctx) {
  $out = Complete-StlExecution -Context $ctx -Result $result -Checks $checks -Diagnostics $diagnostics `
    -DownstreamNote 'PASS reconciles the APPROVED revision-5 census (65/65/0) and unblocks W10/W11 issuer-qualification bounds under the re-baselined authority; the historical revision-1 1/64 census (tracker section 16.286) remains preserved historical evidence. Resolver/eligible-roster qualification is a separate measurement retaining its own results (section 16.327 W11; DivergentRows recorded); W06 closure roster unchanged. W11 actual execution remains prohibited until its own gates authorize it.' `
    -ResumeRequirement 'Healthy IRR API with portfolio IPC config; the census bar is revision 5 (65/65/0). If the current stored-identity recount drifts from the APPROVED revision-5 census, STOP - that contradicts the 2026-12-03 re-baselining decision and needs investigation, not re-labelling.'
  Write-Output $out
}
if ($null -eq $ctx) {
  Write-Output ([pscustomobject]@{ Result = $result; ExecutionId = $null; Diagnostics = $diagnostics })
}
Write-Output 'W04 identity-coverage reconciliation complete. Terminal stays open (-NoExit).'
