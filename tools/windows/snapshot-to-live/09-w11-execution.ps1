<#
.SYNOPSIS
  STL sequence 9 - W11 default refusal recording and explicitly gated actual execution.

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE in an existing Windows PowerShell 5.1 window:

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\09-w11-execution.ps1

  Default mode is refusal-recording only. The latest Step-06-W09 package must be PASS with a
  verified manifest; the script selects its newest exact capture, requires the matching sanitized
  summary, and validates capture ID/revision, host eligibility,
  consistency, exact-file hash/bytes, and exactly one INFY `ISIN:INE009A01021:EQ` holding. The
  latest W10 PASS package and manifest must verify and its identity route must bind that INFY
  security to the Infosys issuer. The W10 request must have succeeded for INFY/NSE/INE009A01021
  and show authorisedInputs < requiredInputs; otherwise default mode stops BLOCKED before the
  host runner so a qualified issuer cannot execute without explicit opt-in. The exact capture is
  never copied into the W11 output package.

  Activities:
    1. Platform W11 suite on the pinned code (actual Infosys dataset refusal plus synthetic
       contract tests):
       iips-platform: npx tsx --test tests/investment/w11IssuerEngineExecution.test.ts
    2. Default refusal recording: invoke the offline host runner against the validated Step-06
       capture only after W10 proves the same Infosys issuer remains below its required input
       count. Accept only the explicit `QUALIFICATION_NOT_QUALIFIED` refusal, one matching INFY
       holding, zero `.executions`, and consistent portfolio-summary accounting. A valid refusal
       is fail-closed evidence, not successful actual engine execution or W11 acceptance.
    3. `-AttemptActualExecution` is separate and default OFF. It requires PASS, manifest-verified
       packages 02-W03, 04-W06, 05-W05, 06-W09 and 07-W10; W10 must bind the resolved Infosys
       issuer to this capture's `captureId` and `portfolioRevision` and show
       authorisedInputs >= requiredInputs. The currently available W10 summary lacks that
       revision binding and is only 53/115, so it cannot authorize actual execution.

  The wrapper validates `w11-execution-report.json` regardless of runner exit status. Missing,
  empty, null, unreadable, malformed, wrong-capture/revision, or unexpected reports FAIL even if
  the runner exits 0. Actual mode accepts only a complete execution record with matching issuer,
  holding, portfolio and revision, completed output, input lineage and digests.

  Result: PASS only when the platform suite, required evidence packages, runner and
  mode-specific report validation all pass. In default mode PASS means only that the expected
  refusal was recorded. BLOCKED on missing evidence or unmet actual-mode prerequisites. FAIL on
  missing/invalid reports, capture mismatches, suite/runner errors, or unexpected outcomes.

  -AttemptActualExecution: default OFF. It never upgrades a refusal or synthetic test into an
  actual-execution claim; W11 acceptance additionally needs W03/B02 actual data and IPD-owned
  limitations B (peer authenticity) and C (running-process binding / IPD publication).
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$IpdRoot = 'H:\IIPS\iips-production-market-data',
  [ValidateRange(60, 1800)][int]$TimeoutSeconds = 900,
  [switch]$AttemptActualExecution = $false
)

$ErrorActionPreference = 'Stop'

# Get-StlW11PackageEvidence depends on Get-StlProp from STL-HELPERS.psm1. Import the exact
# sibling module globally so its exported commands are visible from W11's function scopes, and
# evict a same-named helper imported from another checkout/package before loading this file.
$stlHelpersPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'STL-HELPERS.psm1'))
$loadedStlHelpers = @(Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ })
foreach ($loadedStlHelper in $loadedStlHelpers) {
  $loadedPath = ''
  if ($null -ne $loadedStlHelper.Path -and $loadedStlHelper.Path -ne '') { $loadedPath = [System.IO.Path]::GetFullPath($loadedStlHelper.Path) }
  if ($loadedPath -ine $stlHelpersPath) { $loadedStlHelper | Remove-Module -Force -ErrorAction SilentlyContinue }
}
$script:StlHelpersModule = Import-Module -Name $stlHelpersPath -Force -Global -PassThru -DisableNameChecking
$stlGetPropExport = $null
if ($null -ne $script:StlHelpersModule) { $stlGetPropExport = $script:StlHelpersModule.ExportedCommands['Get-StlProp'] }
$stlGetPropCommand = Get-Command -Name 'Get-StlProp' -CommandType Function -ErrorAction SilentlyContinue
if ($null -eq $stlGetPropExport -or $stlGetPropExport.Module.Path -ine $stlHelpersPath -or $null -eq $stlGetPropCommand -or $stlGetPropCommand.Module.Path -ine $stlHelpersPath) {
  throw ('STL-HELPERS.psm1 at ' + $stlHelpersPath + ' did not provide the active exported Get-StlProp helper in global scope.')
}

# script-local helpers moved BEFORE first use (PowerShell does not hoist function definitions)
function Test-StlW11Capture {
  param(
    [Parameter(Mandatory = $true)][object]$Capture,
    [Parameter(Mandatory = $true)][AllowNull()][object]$Summary,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ExactPath
  )
  $schema = '' + (Get-StlProp -Object $Capture -Name 'schema')
  $schemaOk = ($schema -ceq 'iips.w11-dep1.owner-bound-portfolio-capture.exact/v1')
  $captureId = '' + (Get-StlProp -Object $Capture -Name 'captureId')
  $captureOutcome = '' + (Get-StlProp -Object $Capture -Name 'outcome')
  $eligibility = '' + (Get-StlProp -Object $Capture -Name 'evidenceEligibility')
  $classification = '' + (Get-StlProp -Object $Capture -Name 'classification')
  $hostCaptureOk = ($captureOutcome -ceq 'CONSISTENT_CAPTURE' -and $eligibility -ceq 'HOST_CAPTURE_SUBJECT_TO_REVIEW' -and $classification -match '(?i)LOCAL-ONLY.*DO NOT PUBLISH')
  $selection = Get-StlProp -Object $Capture -Name 'selection'
  $portfolioId = '' + (Get-StlProp -Object $selection -Name 'portfolioId')
  $irrMirror = Get-StlProp -Object $Capture -Name 'irrMirror'
  $firstView = Get-StlProp -Object $irrMirror -Name 'firstView'
  $firstViewPortfolioId = '' + (Get-StlProp -Object $firstView -Name 'portfolioId')
  $revisionRaw = Get-StlProp -Object $firstView -Name 'revision'
  $revision = 0
  $revisionParsed = $false
  if ($null -ne $revisionRaw) { $revisionParsed = [int]::TryParse(('' + $revisionRaw), [ref]$revision) }
  $revisionOk = ($revisionParsed -and $revision -gt 0 -and $portfolioId -ne '' -and $firstViewPortfolioId -ceq $portfolioId)
  $digest = '' + (Get-StlProp -Object $firstView -Name 'provenanceDigest')
  $digestOk = ($digest -match '^[A-Fa-f0-9]{64}$')
  $consumerObservation = Get-StlProp -Object $Capture -Name 'consumerObservation'
  $capturedAt = '' + (Get-StlProp -Object $consumerObservation -Name 'finalReadCompletedAtUtc')
  $parsedCapturedAt = [datetime]::MinValue
  $capturedAtOk = ($capturedAt -ne '' -and [datetime]::TryParse($capturedAt, [ref]$parsedCapturedAt))

  $holdingsRaw = Get-StlProp -Object $firstView -Name 'holdings'
  # ConvertTo-StlJsonArray emits the hydrated collection as ONE pipeline item.
  # Wrapping that item in @() manufactures a 1-element outer array whose sole element is the
  # collection itself; every securityIdentity/symbol read on it collapses and the INFY census
  # finds zero (STL-09-W11-20261202T182258Z). Hydrate directly, like the rest of the file.
  $holdings = ConvertTo-StlJsonArray -Value $holdingsRaw
  $infyCount = 0
  $infyIndex = -1
  $infySymbol = ''
  foreach ($i in (0..([Math]::Max(0, $holdings.Count - 1)))) {
    if ($holdings.Count -eq 0) { continue }
    $holding = $holdings[$i]
    $identity = Get-StlProp -Object $holding -Name 'securityIdentity'
    $securityIdentity = '' + (Get-StlProp -Object $identity -Name 'securityId')
    if ($securityIdentity -ceq 'ISIN:INE009A01021:EQ') {
      $infyCount = $infyCount + 1
      $infyIndex = $i
      $symbol = Get-StlProp -Object $holding -Name 'symbol'
      if ($null -eq $symbol) {
        $raw = Get-StlProp -Object $holding -Name 'raw'
        if ($null -ne $raw) { $symbol = Get-StlProp -Object $raw -Name 'symbol' }
      }
      if ($null -ne $symbol) { $infySymbol = ('' + $symbol).Trim().ToUpperInvariant() }
    }
  }
  $infyOk = ($infyCount -eq 1 -and $infySymbol -ceq 'INFY')
  $infyIdentity = $null
  if ($infyIndex -ge 0 -and $infyIndex -lt $holdings.Count) {
    $infyIdentity = Get-StlProp -Object $holdings[$infyIndex] -Name 'securityIdentity'
  }
  $infyIsin = '' + (Get-StlProp -Object $infyIdentity -Name 'isin')
  $infySeries = '' + (Get-StlProp -Object $infyIdentity -Name 'series')
  $infyIdentityOk = ($infyOk -and $infyIsin -ceq 'INE009A01021' -and $infySeries -ceq 'EQ')

  $summarySchema = '' + (Get-StlProp -Object $Summary -Name 'schema')
  $summarySchemaOk = ($summarySchema -ceq 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1')
  $summaryClass = '' + (Get-StlProp -Object $Summary -Name 'artifactClass')
  $summaryEligibility = '' + (Get-StlProp -Object $Summary -Name 'evidenceEligibility')
  $summaryClassOk = ($summaryClass -ceq 'SANITIZED_SUMMARY' -and $summaryEligibility -ceq 'HOST_CAPTURE_SUBJECT_TO_REVIEW')
  $summaryCaptureId = '' + (Get-StlProp -Object $Summary -Name 'captureId')
  $summaryOutcome = '' + (Get-StlProp -Object $Summary -Name 'outcome')
  $summaryPortfolio = Get-StlProp -Object $Summary -Name 'portfolio'
  $summaryDigestPresent = [bool](Get-StlProp -Object $summaryPortfolio -Name 'provenanceDigestPresent')
  $summaryConsistency = Get-StlProp -Object $Summary -Name 'consistency'
  $summaryConsistent = [bool](Get-StlProp -Object $summaryConsistency -Name 'consistent')
  $summaryIntegrityOk = ($summaryDigestPresent -and $summaryConsistent)
  $summaryRevisionRaw = Get-StlProp -Object $summaryPortfolio -Name 'revision'
  $summaryRevision = 0
  $summaryRevisionParsed = $false
  if ($null -ne $summaryRevisionRaw) { $summaryRevisionParsed = [int]::TryParse(('' + $summaryRevisionRaw), [ref]$summaryRevision) }
  $summaryRevisionOk = ($summaryRevisionParsed -and $summaryRevision -eq $revision -and $summaryCaptureId -ceq $captureId -and $summaryOutcome -ceq 'CONSISTENT_CAPTURE')
  $summaryCountRaw = Get-StlProp -Object $summaryPortfolio -Name 'holdingsArrayLength'
  $summaryCount = 0
  $summaryCountParsed = $false
  if ($null -ne $summaryCountRaw) { $summaryCountParsed = [int]::TryParse(('' + $summaryCountRaw), [ref]$summaryCount) }
  $summaryCountOk = ($summaryCountParsed -and $summaryCount -eq $holdings.Count)
  $summaryExact = Get-StlProp -Object $Summary -Name 'exactCapture'
  $summaryWritten = [bool](Get-StlProp -Object $summaryExact -Name 'written')
  $summaryFileName = '' + (Get-StlProp -Object $summaryExact -Name 'fileName')
  $summaryHash = '' + (Get-StlProp -Object $summaryExact -Name 'sha256')
  $summaryBytesRaw = Get-StlProp -Object $summaryExact -Name 'bytes'
  $summaryBytes = [long]0
  $summaryBytesParsed = $false
  if ($null -ne $summaryBytesRaw) { $summaryBytesParsed = [long]::TryParse(('' + $summaryBytesRaw), [ref]$summaryBytes) }
  $exactFile = Get-Item -LiteralPath $ExactPath
  $actualHash = Get-StlSha256 -Path $ExactPath
  $summaryHashOk = ($summaryHash -match '^[A-Fa-f0-9]{64}$' -and $summaryHash -ieq $actualHash)
  $summaryBytesOk = ($summaryBytesParsed -and $summaryBytes -gt 0 -and $summaryBytes -eq [long]$exactFile.Length)
  $summaryLocation = '' + (Get-StlProp -Object $summaryExact -Name 'location')
  $summaryFileOk = ($summaryWritten -and $summaryFileName -ceq 'exact-owner-bound-portfolio-capture.json' -and $summaryLocation -ceq 'LOCAL_ONLY_NOT_PUBLISHED' -and $summarySchemaOk -and $summaryClassOk -and $summaryCountOk -and $summaryIntegrityOk)
  $summaryOk = ($summaryFileOk -and $summaryRevisionOk -and $summaryHashOk -and $summaryBytesOk)
  $ok = ($schemaOk -and $hostCaptureOk -and $revisionOk -and $digestOk -and $capturedAtOk -and $infyIdentityOk -and $summaryOk)
  Write-Output ([pscustomobject]@{
    Ok = $ok
    SchemaOk = $schemaOk
    HostCaptureOk = $hostCaptureOk
    RevisionOk = $revisionOk
    DigestOk = $digestOk
    CapturedAtOk = $capturedAtOk
    InfyOk = $infyOk
    InfyIdentityOk = $infyIdentityOk
    InfyIsin = $infyIsin
    InfySeries = $infySeries
    SummaryOk = $summaryOk
    SummaryClassOk = $summaryClassOk
    SummaryIntegrityOk = $summaryIntegrityOk
    SummaryRevisionOk = $summaryRevisionOk
    SummaryHashOk = $summaryHashOk
    SummaryBytesOk = $summaryBytesOk
    CaptureId = $captureId
    PortfolioId = $portfolioId
    Revision = $revision
    CapturedAt = $capturedAt
    InfyHoldingIndex = $infyIndex
    InfyCount = $infyCount
    InfySymbol = $infySymbol
    InfySecurityId = 'ISIN:INE009A01021:EQ'
    ExactSha256 = $actualHash
    ExactBytes = [long]$exactFile.Length
    SummaryPath = ''
  })
}

function Test-StlW11ExecutionReport {
  param(
    [Parameter(Mandatory = $true)][AllowNull()][object]$Envelope,
    [Parameter(Mandatory = $true)][object]$Capture,
    [ValidateNotNullOrEmpty()][string]$ExpectedIssuerId = 'IN:CIN:L85110KA1981PLC013115',
    [ValidateNotNullOrEmpty()][string]$ExpectedSecurityId = 'IN:ISIN:INE009A01021',
    [ValidateNotNullOrEmpty()][string]$ExpectedListingId = 'IN:NSE:INFY:EQ:EQUITY'
  )
  $report = Get-StlProp -Object $Envelope -Name 'report'
  $topSchema = '' + (Get-StlProp -Object $Envelope -Name 'schema')
  $innerSchema = '' + (Get-StlProp -Object $report -Name 'schemaVersion')
  $captureId = '' + (Get-StlProp -Object $Envelope -Name 'captureId')
  $expectedCaptureId = '' + (Get-StlProp -Object $Capture -Name 'CaptureId')
  $schemaOk = ($topSchema -ceq 'w11-issuer-engine-execution/1.0.0' -and $innerSchema -ceq 'w11-issuer-engine-execution/1.0.0')
  $captureIdOk = ($captureId -ne '' -and $captureId -ceq $expectedCaptureId)
  $identity = Get-StlProp -Object $Envelope -Name 'identityResolution'
  $identityState = '' + (Get-StlProp -Object $identity -Name 'state')
  $identityIssuer = '' + (Get-StlProp -Object $identity -Name 'issuerId')
  $identitySecurity = '' + (Get-StlProp -Object $identity -Name 'securityId')
  $identityListing = '' + (Get-StlProp -Object $identity -Name 'listingId')
  $identityOk = ($identityState -ceq 'RESOLVED' -and $identityIssuer -ceq $ExpectedIssuerId -and $identitySecurity -ceq $ExpectedSecurityId -and $identityListing -ceq $ExpectedListingId)
  $portfolioId = '' + (Get-StlProp -Object $report -Name 'portfolioId')
  $capturedPortfolioId = '' + (Get-StlProp -Object $Capture -Name 'PortfolioId')
  $portfolioRevisionRaw = Get-StlProp -Object $report -Name 'portfolioRevision'
  $expectedRevisionRaw = Get-StlProp -Object $report -Name 'expectedRevision'
  $portfolioRevision = 0
  $expectedRevision = 0
  $portfolioRevisionParsed = $false
  $expectedRevisionParsed = $false
  if ($null -ne $portfolioRevisionRaw) { $portfolioRevisionParsed = [int]::TryParse(('' + $portfolioRevisionRaw), [ref]$portfolioRevision) }
  if ($null -ne $expectedRevisionRaw) { $expectedRevisionParsed = [int]::TryParse(('' + $expectedRevisionRaw), [ref]$expectedRevision) }
  $captureRevision = [int](Get-StlProp -Object $Capture -Name 'Revision')
  $observedAt = '' + (Get-StlProp -Object $report -Name 'portfolioObservedAt')
  $capturedAt = '' + (Get-StlProp -Object $Capture -Name 'CapturedAt')
  $readSource = '' + (Get-StlProp -Object $report -Name 'portfolioReadSource')
  $revisionOk = ($portfolioId -ceq $capturedPortfolioId -and $portfolioRevisionParsed -and $expectedRevisionParsed -and $portfolioRevision -eq $captureRevision -and $expectedRevision -eq $captureRevision -and $observedAt -ceq $capturedAt -and $readSource -match '^IPD_G2_IPC:v[0-9]+')

  $refusalsRaw = Get-StlProp -Object $report -Name 'refusals'
  $executionsRaw = Get-StlProp -Object $report -Name 'executions'
  $holdingsRaw = Get-StlProp -Object $report -Name 'holdings'
  $arraysOk = ($refusalsRaw -is [System.Array] -and $executionsRaw -is [System.Array] -and $holdingsRaw -is [System.Array])
  $refusals = ConvertTo-StlJsonArray -Value $refusalsRaw
  $executions = ConvertTo-StlJsonArray -Value $executionsRaw
  $holdings = ConvertTo-StlJsonArray -Value $holdingsRaw
  $summary = Get-StlProp -Object $report -Name 'summary'
  $summaryHoldings = 0; $summaryExecuted = 0; $summaryRefused = 0
  $summaryHoldingsOk = [int]::TryParse(('' + (Get-StlProp -Object $summary -Name 'holdings')), [ref]$summaryHoldings)
  $summaryExecutedOk = [int]::TryParse(('' + (Get-StlProp -Object $summary -Name 'executed')), [ref]$summaryExecuted)
  $summaryRefusedOk = [int]::TryParse(('' + (Get-StlProp -Object $summary -Name 'refused')), [ref]$summaryRefused)
  $enginesExecutedRaw = Get-StlProp -Object $summary -Name 'enginesExecuted'
  $enginesRefusedRaw = Get-StlProp -Object $summary -Name 'enginesRefused'
  $summaryArraysOk = ($enginesExecutedRaw -is [System.Array] -and $enginesRefusedRaw -is [System.Array])
  $enginesExecuted = ConvertTo-StlJsonArray -Value $enginesExecutedRaw
  $enginesRefused = ConvertTo-StlJsonArray -Value $enginesRefusedRaw
  $summaryCountsOk = ($summaryHoldingsOk -and $summaryExecutedOk -and $summaryRefusedOk -and $summaryHoldings -eq 1 -and $summaryExecuted -ge 0 -and $summaryRefused -ge 0 -and ($summaryExecuted + $summaryRefused) -eq 1)
  $holdingOk = $false
  $holdingOutcome = ''
  $holdingEngine = ''
  $holdingCodes = @()
  $holdingCodesArrayOk = $false
  if ($arraysOk -and $holdings.Count -eq 1) {
    $resultHolding = $holdings[0]
    $holdingIndex = 0
    $indexParsed = [int]::TryParse(('' + (Get-StlProp -Object $resultHolding -Name 'holdingIndex')), [ref]$holdingIndex)
    $holdingIssuer = '' + (Get-StlProp -Object $resultHolding -Name 'issuerId')
    $holdingSecurity = '' + (Get-StlProp -Object $resultHolding -Name 'securityId')
    $holdingIsin = '' + (Get-StlProp -Object $resultHolding -Name 'isin')
    $holdingSeries = '' + (Get-StlProp -Object $resultHolding -Name 'series')
    $holdingIdentityState = '' + (Get-StlProp -Object $resultHolding -Name 'identityState')
    $holdingBasis = '' + (Get-StlProp -Object $resultHolding -Name 'resolutionBasis')
    $holdingOutcome = '' + (Get-StlProp -Object $resultHolding -Name 'outcome')
    $holdingEngine = '' + (Get-StlProp -Object $resultHolding -Name 'engineId')
    $holdingCodesRaw = Get-StlProp -Object $resultHolding -Name 'codes'
    $holdingCodes = ConvertTo-StlJsonArray -Value $holdingCodesRaw
    $holdingCodesArrayOk = ($holdingCodesRaw -is [System.Array])
    $captureHoldingIndex = [int](Get-StlProp -Object $Capture -Name 'InfyHoldingIndex')
    $holdingOk = ($indexParsed -and $holdingIndex -eq $captureHoldingIndex -and $holdingIssuer -ceq $ExpectedIssuerId -and $holdingSecurity -ceq $ExpectedSecurityId -and $holdingIsin -ceq 'INE009A01021' -and $holdingSeries -ceq 'EQ' -and $holdingIdentityState -ceq 'RESOLVED' -and $holdingBasis -ceq 'ISIN')
  }

  $outcome = 'UNEXPECTED_OR_MALFORMED'
  $outcomeOk = $false
  $expectedRefusal = $false
  $actualExecution = $false
  if ($arraysOk -and $summaryArraysOk -and $holdingOk -and $summaryCountsOk -and $refusals.Count -eq 1 -and $executions.Count -eq 0 -and $summaryExecuted -eq 0 -and $summaryRefused -eq 1) {
    $refusal = $refusals[0]
    $refusalCode = '' + (Get-StlProp -Object $refusal -Name 'code')
    $refusalIssuer = '' + (Get-StlProp -Object $refusal -Name 'issuerId')
    $refusalEngine = '' + (Get-StlProp -Object $refusal -Name 'engineId')
    $refusalQualification = '' + (Get-StlProp -Object $refusal -Name 'qualificationState')
    $refusalDetail = '' + (Get-StlProp -Object $refusal -Name 'detail')
    $refusalIndex = 0
    $refusalIndexParsed = [int]::TryParse(('' + (Get-StlProp -Object $refusal -Name 'holdingIndex')), [ref]$refusalIndex)
    $fieldRefusalsRaw = Get-StlProp -Object $refusal -Name 'fieldRefusals'
    $fieldRefusals = ConvertTo-StlJsonArray -Value $fieldRefusalsRaw
    $fieldRefusalsOk = ($fieldRefusalsRaw -is [System.Array] -and $fieldRefusals.Count -gt 0)
    foreach ($fieldRefusal in $fieldRefusals) {
      $fieldName = '' + (Get-StlProp -Object $fieldRefusal -Name 'field')
      $fieldOutcome = '' + (Get-StlProp -Object $fieldRefusal -Name 'outcome')
      $fieldCodesRaw = Get-StlProp -Object $fieldRefusal -Name 'codes'
      $fieldCodes = ConvertTo-StlJsonArray -Value $fieldCodesRaw
      if ($fieldName.Trim() -eq '' -or $fieldOutcome.Trim() -eq '' -or $fieldCodesRaw -isnot [System.Array] -or $fieldCodes.Count -eq 0) { $fieldRefusalsOk = $false }
      foreach ($fieldCode in $fieldCodes) { if (('' + $fieldCode).Trim() -eq '') { $fieldRefusalsOk = $false } }
    }
    $expectedRefusal = ($refusalCode -ceq 'QUALIFICATION_NOT_QUALIFIED' -and $refusalIssuer -ceq $ExpectedIssuerId -and $refusalEngine -ceq 'sector.technology' -and $refusalQualification -ceq 'NOT_QUALIFIED' -and $refusalDetail.Trim() -ne '' -and $refusalIndexParsed -and $refusalIndex -eq [int](Get-StlProp -Object $Capture -Name 'InfyHoldingIndex') -and $fieldRefusalsOk -and $holdingCodesArrayOk -and $holdingOutcome -ceq 'REFUSED' -and $holdingEngine -ceq 'sector.technology' -and $holdingCodes.Count -eq 1 -and ('' + $holdingCodes[0]) -ceq 'QUALIFICATION_NOT_QUALIFIED' -and $enginesExecuted.Count -eq 0 -and ($enginesRefused -contains 'sector.technology'))
    if ($expectedRefusal) { $outcome = 'REFUSAL_RECORDED'; $outcomeOk = $true }
  }
  if ($arraysOk -and $summaryArraysOk -and $holdingOk -and $summaryCountsOk -and $refusals.Count -eq 0 -and $executions.Count -eq 1 -and $summaryExecuted -eq 1 -and $summaryRefused -eq 0) {
    $execution = $executions[0]
    $executionSchema = '' + (Get-StlProp -Object $execution -Name 'schemaVersion')
    $executionIssuer = '' + (Get-StlProp -Object $execution -Name 'issuerId')
    $executionEngine = '' + (Get-StlProp -Object $execution -Name 'engineId')
    $executionPortfolioId = '' + (Get-StlProp -Object $execution -Name 'portfolioId')
    $executionReadSource = '' + (Get-StlProp -Object $execution -Name 'portfolioReadSource')
    $executionObservedAt = '' + (Get-StlProp -Object $execution -Name 'portfolioObservedAt')
    $executionSecurity = '' + (Get-StlProp -Object $execution -Name 'securityId')
    $executionListing = '' + (Get-StlProp -Object $execution -Name 'listingId')
    $executionBasis = '' + (Get-StlProp -Object $execution -Name 'resolutionBasis')
    $executionIndex = 0
    $executionIndexParsed = [int]::TryParse(('' + (Get-StlProp -Object $execution -Name 'holdingIndex')), [ref]$executionIndex)
    $executionRevision = 0
    $executionRevisionParsed = [int]::TryParse(('' + (Get-StlProp -Object $execution -Name 'portfolioRevision')), [ref]$executionRevision)
    $output = Get-StlProp -Object $execution -Name 'output'
    $outputState = '' + (Get-StlProp -Object $output -Name 'state')
    $outputVerdict = '' + (Get-StlProp -Object $output -Name 'verdict')
    $composite = 0.0
    $compositeParsed = [double]::TryParse(('' + (Get-StlProp -Object $output -Name 'composite')), [ref]$composite)
    $compositeFinite = ($compositeParsed -and -not [double]::IsNaN($composite) -and -not [double]::IsInfinity($composite))
    $outputDigest = '' + (Get-StlProp -Object $output -Name 'outputDigest')
    $provenance = Get-StlProp -Object $output -Name 'provenance'
    $deterministic = [bool](Get-StlProp -Object $provenance -Name 'deterministic')
    $recordDeterministic = [bool](Get-StlProp -Object $execution -Name 'deterministic')
    $inputDigest = '' + (Get-StlProp -Object $execution -Name 'inputDigest')
    $qualificationDigest = '' + (Get-StlProp -Object $execution -Name 'qualificationDigest')
    $contentDigest = '' + (Get-StlProp -Object $execution -Name 'contentDigest')
    $mappingDigest = '' + (Get-StlProp -Object $execution -Name 'mappingDigest')
    $requestId = '' + (Get-StlProp -Object $execution -Name 'requestId')
    $inputs = Get-StlProp -Object $execution -Name 'inputs'
    $inputLineageRaw = Get-StlProp -Object $execution -Name 'inputLineage'
    $inputLineage = ConvertTo-StlJsonArray -Value $inputLineageRaw
    $inputCount = 0
    if ($null -ne $inputs) { $inputCount = $inputs.PSObject.Properties.Count }
    $lineageOk = ($inputLineageRaw -is [System.Array] -and $inputLineage.Count -gt 0 -and $inputCount -gt 0)
    $digestsOk = ($inputDigest -match '^sha256:[A-Fa-f0-9]{64}$' -and $qualificationDigest -match '^sha256:[A-Fa-f0-9]{64}$' -and $contentDigest -match '^sha256:[A-Fa-f0-9]{64}$' -and $mappingDigest -match '^[A-Fa-f0-9]{64}$' -and $outputDigest -match '^sha256:[A-Fa-f0-9]{64}$')
    $executionOk = ($executionSchema -ceq 'w11-issuer-engine-execution/1.0.0' -and $executionIssuer -ceq $ExpectedIssuerId -and $executionEngine -ceq 'sector.technology' -and $executionPortfolioId -ceq $capturedPortfolioId -and $executionReadSource -match '^IPD_G2_IPC:v[0-9]+' -and $executionObservedAt -ceq $capturedAt -and $executionSecurity -ceq $ExpectedSecurityId -and $executionListing -ceq $ExpectedListingId -and $executionBasis -ceq 'ISIN' -and $executionIndexParsed -and $executionIndex -eq [int](Get-StlProp -Object $Capture -Name 'InfyHoldingIndex') -and $executionRevisionParsed -and $executionRevision -eq $captureRevision -and $outputState -ceq 'COMPLETED' -and $outputVerdict.Trim() -ne '' -and $compositeFinite -and $lineageOk -and $digestsOk -and $deterministic -and $recordDeterministic -and $requestId -ne '')
    $actualExecution = ($executionOk -and $holdingCodesArrayOk -and $holdingOutcome -ceq 'EXECUTED' -and $holdingEngine -ceq 'sector.technology' -and $holdingCodes.Count -eq 0 -and $enginesExecuted.Count -eq 1 -and ($enginesExecuted -contains 'sector.technology') -and $enginesRefused.Count -eq 0)
    if ($actualExecution) { $outcome = 'ACTUAL_EXECUTION_REPORT'; $outcomeOk = $true }
  }
  $ok = ($schemaOk -and $captureIdOk -and $identityOk -and $revisionOk -and $arraysOk -and $summaryArraysOk -and $holdingOk -and $summaryCountsOk -and $outcomeOk)
  Write-Output ([pscustomobject]@{
    Ok = $ok
    Outcome = $outcome
    SchemaOk = $schemaOk
    CaptureIdOk = $captureIdOk
    IdentityOk = $identityOk
    RevisionOk = $revisionOk
    ArraysOk = $arraysOk
    SummaryArraysOk = $summaryArraysOk
    HoldingOk = $holdingOk
    SummaryCountsOk = $summaryCountsOk
    ExpectedRefusal = $expectedRefusal
    ActualExecution = $actualExecution
    CaptureId = $captureId
    PortfolioId = $portfolioId
    CapturedRevision = $captureRevision
    ResolvedIssuerId = $identityIssuer
    ResolvedSecurityId = $identitySecurity
    RefusalCode = $(if ($expectedRefusal) { 'QUALIFICATION_NOT_QUALIFIED' } else { '' })
    ExecutionCount = $executions.Count
    RefusalCount = $refusals.Count
  })
}

function Get-StlW11PackageEvidence {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$EvidenceRoot,
    [Parameter(Mandatory = $true)][ValidateSet('02', '04', '05', '06', '07')][string]$Seq,
    [Parameter(Mandatory = $true)][ValidateSet('W03', 'W06', 'W05', 'W09', 'W10')][string]$Workstream
  )
  $root = Join-Path $EvidenceRoot 'snapshot-to-live'
  $pointerPath = Join-Path (Join-Path $root 'consolidated') ('latest-' + $Seq + '-' + $Workstream + '.json')
  $pointer = $null
  $packageDir = ''
  $executionId = ''
  $summary = $null
  $identityReport = $null
  $problem = ''
  $pointerOk = $false
  $resultOk = $false
  $manifestOk = $false
  if (Test-Path -LiteralPath $pointerPath) {
    try { $pointer = Read-StlJson -Path $pointerPath }
    catch { $problem = 'latest pointer is unreadable or malformed' }
  }
  if ($null -ne $pointer) {
    $executionId = '' + (Get-StlProp -Object $pointer -Name 'executionId')
    $pointerSeq = '' + (Get-StlProp -Object $pointer -Name 'seq')
    $pointerWorkstream = '' + (Get-StlProp -Object $pointer -Name 'workstream')
    $pointerResult = '' + (Get-StlProp -Object $pointer -Name 'result')
    $pointerManifestOk = [bool](Get-StlProp -Object $pointer -Name 'manifestVerifyOk')
    $executionIdOk = ($executionId -match ('^STL-' + $Seq + '-' + $Workstream + '-\d{8}T\d{6}Z$'))
    $pointerOk = ($executionIdOk -and $pointerSeq -ceq $Seq -and $pointerWorkstream -ceq $Workstream -and $pointerResult -ceq 'PASS')
    if ($executionIdOk) {
      $packageDir = Join-Path (Join-Path $root ($Seq + '-' + $Workstream)) $executionId
      if (Test-Path -LiteralPath $packageDir) {
        try {
          $resultDoc = Read-StlJson -Path (Join-Path $packageDir 'result.json')
          $manifest = Read-StlJson -Path (Join-Path $packageDir 'manifest.json')
          $manifestVerify = Read-StlJson -Path (Join-Path $packageDir 'manifest-verify.json')
          $resultIdOk = (('' + (Get-StlProp -Object $resultDoc -Name 'executionId')) -ceq $executionId)
          $resultSeqOk = (('' + (Get-StlProp -Object $resultDoc -Name 'seq')) -ceq $Seq)
          $resultWorkstreamOk = (('' + (Get-StlProp -Object $resultDoc -Name 'workstream')) -ceq $Workstream)
          $resultPassOk = (('' + (Get-StlProp -Object $resultDoc -Name 'result')) -ceq 'PASS')
          $resultOk = ($pointerOk -and $resultIdOk -and $resultSeqOk -and $resultWorkstreamOk -and $resultPassOk)
          $manifestIdOk = (('' + (Get-StlProp -Object $manifest -Name 'executionId')) -ceq $executionId)
          $manifestWorkstreamOk = (('' + (Get-StlProp -Object $manifest -Name 'workstream')) -ceq $Workstream)
          $manifestFiles = ConvertTo-StlJsonArray -Value (Get-StlProp -Object $manifest -Name 'files')
          $manifestCountRaw = Get-StlProp -Object $manifest -Name 'fileCount'
          $manifestCount = 0
          $manifestCountParsed = $false
          if ($null -ne $manifestCountRaw) { $manifestCountParsed = [int]::TryParse(('' + $manifestCountRaw), [ref]$manifestCount) }
          $verifyDocOk = [bool](Get-StlProp -Object $manifestVerify -Name 'Ok')
          $manifestRecheck = Test-StlManifestFile -ManifestPath (Join-Path $packageDir 'manifest.json')
          $manifestOk = ($pointerManifestOk -and $manifestIdOk -and $manifestWorkstreamOk -and $manifestCountParsed -and $manifestCount -eq $manifestFiles.Count -and $manifestFiles.Count -gt 0 -and $verifyDocOk -and [bool]$manifestRecheck.Ok)
          if ($Workstream -ceq 'W10') {
            $summaryPath = Join-Path (Join-Path $packageDir 'output') 'w10-qualification-summary.json'
            $identityPath = Join-Path (Join-Path $packageDir 'output') 'identities-route-response.json'
            if ((Test-Path -LiteralPath $summaryPath) -and (Test-Path -LiteralPath $identityPath)) {
              $summary = Read-StlJson -Path $summaryPath
              $identityReport = Read-StlJson -Path $identityPath
            }
          }
        }
        catch { $problem = 'package result, manifest, or W10 output is unreadable or malformed' }
      }
      if (-not (Test-Path -LiteralPath $packageDir)) { $problem = 'latest package directory is missing' }
    }
    if (-not $executionIdOk) { $problem = 'latest pointer has an invalid execution id' }
  }
  if ($null -eq $pointer -and $problem -eq '') { $problem = 'latest PASS pointer is missing' }
  $ok = ($pointerOk -and $resultOk -and $manifestOk -and ($Workstream -ne 'W10' -or ($null -ne $summary -and $null -ne $identityReport)))
  if ($problem -eq '' -and -not $ok) { $problem = 'latest package is not a verified PASS package' }
  Write-Output ([pscustomobject]@{
    Ok = $ok
    Seq = $Seq
    Workstream = $Workstream
    ExecutionId = $executionId
    PackageDir = $packageDir
    PointerOk = $pointerOk
    ResultOk = $resultOk
    ManifestOk = $manifestOk
    Summary = $summary
    IdentityReport = $identityReport
    Problem = $problem
  })
}

function Test-StlW11W10IdentityBinding {
  param(
    [Parameter(Mandatory = $true)][AllowNull()][object]$IdentityReport,
    [Parameter(Mandatory = $true)][object]$Capture,
    [ValidateNotNullOrEmpty()][string]$ExpectedIssuerId = 'IN:CIN:L85110KA1981PLC013115',
    [ValidateNotNullOrEmpty()][string]$ExpectedSecurityId = 'IN:ISIN:INE009A01021',
    [ValidateNotNullOrEmpty()][string]$ExpectedListingId = 'IN:NSE:INFY:EQ:EQUITY'
  )
  $itemsRaw = Get-StlProp -Object $IdentityReport -Name 'items'
  $items = ConvertTo-StlJsonArray -Value $itemsRaw
  $targetSecurity = '' + (Get-StlProp -Object $Capture -Name 'InfySecurityId')
  $matchCount = 0
  $issuerId = ''
  $securityId = ''
  $listingId = ''
  $isin = ''
  $symbol = ''
  $issuerKeyBasis = ''
  foreach ($item in $items) {
    $raw = Get-StlProp -Object $item -Name 'raw'
    $rawSecurity = '' + (Get-StlProp -Object $raw -Name 'securityIdentity.securityId')
    if ($rawSecurity -ceq $targetSecurity) {
      $matchCount = $matchCount + 1
      $isin = '' + (Get-StlProp -Object $raw -Name 'securityIdentity.isin')
      $symbol = ('' + (Get-StlProp -Object $raw -Name 'symbol')).Trim().ToUpperInvariant()
      $binding = Get-StlProp -Object $item -Name 'binding'
      $issuerId = '' + (Get-StlProp -Object $binding -Name 'issuerId')
      $securityId = '' + (Get-StlProp -Object $binding -Name 'securityId')
      $listingId = '' + (Get-StlProp -Object $binding -Name 'listingId')
      $issuerKeyBasis = '' + (Get-StlProp -Object $binding -Name 'issuerKeyBasis')
    }
  }
  $ok = ($matchCount -eq 1 -and $isin -ceq 'INE009A01021' -and $symbol -ceq 'INFY' -and $issuerId -ceq $ExpectedIssuerId -and $securityId -ceq $ExpectedSecurityId -and $listingId -ceq $ExpectedListingId)
  Write-Output ([pscustomobject]@{
    Ok = $ok
    MatchCount = $matchCount
    IssuerId = $issuerId
    IssuerKeyBasis = $issuerKeyBasis
    SecurityId = $securityId
    ListingId = $listingId
    Isin = $isin
    Symbol = $symbol
  })
}

function Test-StlW11W10Qualification {
  param(
    [Parameter(Mandatory = $true)][AllowNull()][object]$Summary,
    [Parameter(Mandatory = $true)][object]$IdentityBinding,
    [Parameter(Mandatory = $true)][object]$Capture,
    [ValidateNotNullOrEmpty()][string]$ExpectedIssuerId = 'IN:CIN:L85110KA1981PLC013115'
  )
  $summaryPortfolioId = '' + (Get-StlProp -Object $Summary -Name 'portfolioId')
  $resolvedSecurityId = '' + (Get-StlProp -Object $Summary -Name 'resolvedSecurityId')
  $capturePortfolioId = '' + (Get-StlProp -Object $Capture -Name 'PortfolioId')
  $captureSecurityId = '' + (Get-StlProp -Object $Capture -Name 'InfySecurityId')
  $identityOk = [bool](Get-StlProp -Object $IdentityBinding -Name 'Ok')
  $issuerOk = (('' + (Get-StlProp -Object $IdentityBinding -Name 'IssuerId')) -ceq $ExpectedIssuerId)
  $summarySubjectOk = ($summaryPortfolioId -ne '' -and $summaryPortfolioId -ceq $capturePortfolioId -and $resolvedSecurityId -ceq $captureSecurityId)
  $qualifyResponseCompanyId = '' + (Get-StlProp -Object $Summary -Name 'qualifyResponseCompanyId')
  $identitiesBindingIssuerId = '' + (Get-StlProp -Object $Summary -Name 'identitiesBindingIssuerId')
  $requestIsin = '' + (Get-StlProp -Object $Summary -Name 'qualifyRequestIsin')
  $requestExchange = '' + (Get-StlProp -Object $Summary -Name 'qualifyRequestExchange')
  $requestSymbol = '' + (Get-StlProp -Object $Summary -Name 'qualifyRequestSymbol')
  $callMade = [bool](Get-StlProp -Object $Summary -Name 'qualifyCallMade')
  $callSucceeded = [bool](Get-StlProp -Object $Summary -Name 'qualifySucceeded')
  $responseCaptured = [bool](Get-StlProp -Object $Summary -Name 'qualifyResponseCaptured')
  $status = 0
  $statusParsed = [int]::TryParse(('' + (Get-StlProp -Object $Summary -Name 'qualifyHttpStatus')), [ref]$status)
  $qualificationCallOk = ($callMade -and $callSucceeded -and $responseCaptured -and $statusParsed -and $status -ge 200 -and $status -lt 300 -and $requestIsin -ceq 'INE009A01021' -and $requestExchange -ceq 'NSE' -and $requestSymbol -ceq 'INFY')
  $subjectOk = ($identityOk -and $issuerOk -and $summarySubjectOk -and $qualificationCallOk)

  $w10CaptureId = '' + (Get-StlProp -Object $Summary -Name 'captureId')
  $w10RevisionRaw = Get-StlProp -Object $Summary -Name 'portfolioRevision'
  $w10Revision = 0
  $w10RevisionParsed = $false
  if ($null -ne $w10RevisionRaw) { $w10RevisionParsed = [int]::TryParse(('' + $w10RevisionRaw), [ref]$w10Revision) }
  $captureRevision = [int](Get-StlProp -Object $Capture -Name 'Revision')
  $revisionOk = ($w10CaptureId -ne '' -and $w10CaptureId -ceq ('' + (Get-StlProp -Object $Capture -Name 'CaptureId')) -and $w10RevisionParsed -and $w10Revision -eq $captureRevision)

  $authorised = 0; $required = 0
  $authorisedParsed = [int]::TryParse(('' + (Get-StlProp -Object $Summary -Name 'authorisedInputs')), [ref]$authorised)
  $requiredParsed = [int]::TryParse(('' + (Get-StlProp -Object $Summary -Name 'requiredInputs')), [ref]$required)
  $countsOk = ($authorisedParsed -and $requiredParsed -and $authorised -ge 0 -and $required -gt 0)
  $sufficient = ($subjectOk -and $revisionOk -and $countsOk -and $authorised -ge $required)
  $refusalPermitted = ($subjectOk -and $countsOk -and $authorised -lt $required)
  Write-Output ([pscustomobject]@{
    SubjectOk = $subjectOk
    IdentityOk = $identityOk
    IssuerOk = $issuerOk
    SummarySubjectOk = $summarySubjectOk
    QualificationCallOk = $qualificationCallOk
    RevisionOk = $revisionOk
    CountsOk = $countsOk
    Sufficient = $sufficient
    RefusalPermitted = $refusalPermitted
    PortfolioId = $summaryPortfolioId
    ResolvedSecurityId = $resolvedSecurityId
    IssuerId = '' + (Get-StlProp -Object $IdentityBinding -Name 'IssuerId')
    IssuerKeyBasis = '' + (Get-StlProp -Object $IdentityBinding -Name 'IssuerKeyBasis')
    SummaryBindingIssuerId = $identitiesBindingIssuerId
    QualifyResponseIssuerId = $qualifyResponseCompanyId
    CaptureId = $w10CaptureId
    CapturedRevision = $(if ($w10RevisionParsed) { $w10Revision } else { $null })
    AuthorisedInputs = $(if ($authorisedParsed) { $authorised } else { $null })
    RequiredInputs = $(if ($requiredParsed) { $required } else { $null })
  })
}

$checks = New-Object System.Collections.ArrayList
$diagnostics = New-Object System.Collections.Generic.List[string]
$result = 'INCONCLUSIVE'
$ctx = $null

try {
  $root = Test-StlPathWritable -Path $EvidenceRoot
  if (-not $root.Ok) { $result = 'BLOCKED'; $diagnostics.Add('evidence root unavailable: ' + $root.Detail) }
  if ($root.Ok) {
    $ctx = New-StlExecution -Seq '09' -Workstream 'W11' `
      -Objective 'Validate the Step-06 INFY capture and W10 subject, record only the expected refusal by default, and gate any actual issuer-engine execution on explicit revision-bound qualification evidence.' `
      -EvidenceRoot $EvidenceRoot -IrrRoot $IrrRoot -IpdRoot $IpdRoot -ApiBaseUrl 'http://127.0.0.1:8787'

    $step06Evidence = Get-StlW11PackageEvidence -EvidenceRoot $EvidenceRoot -Seq '06' -Workstream 'W09'
    Add-StlCheck -Id 'step06-pass-package' -Ok ($step06Evidence.PointerOk -and $step06Evidence.ResultOk) -Detail (IIf-StlStr ($step06Evidence.PointerOk -and $step06Evidence.ResultOk) ('latest W09 PASS package verified: ' + $step06Evidence.ExecutionId) ('Step-06 package is missing or not PASS: ' + $step06Evidence.Problem)) -Checks $checks
    Add-StlCheck -Id 'step06-package-manifest' -Ok $step06Evidence.ManifestOk -Detail (IIf-StlStr $step06Evidence.ManifestOk 'latest Step-06 package manifest re-verified' 'latest Step-06 package manifest is missing or invalid') -Checks $checks
    if ($step06Evidence.PointerOk -and (-not $step06Evidence.ResultOk -or -not $step06Evidence.ManifestOk)) {
      $result = 'FAIL'
      $diagnostics.Add('latest Step-06 package claims PASS but its result/manifest does not verify; no W11 runner was invoked.')
    }
    if (-not $step06Evidence.Ok -and $result -eq 'INCONCLUSIVE') {
      $result = 'BLOCKED'
      $diagnostics.Add('no verified Step-06-W09 PASS package is available; no W11 runner was invoked.')
    }
    $exact = $null
    $capture = $null
    $captureValidation = $null
    $summaryPath = ''
    $captureReadOk = $false
    $summaryReadOk = $false
    $captureError = ''
    $summaryError = ''
    $captureFiles = @()
    if ($step06Evidence.Ok) {
      $captureFiles = @(Get-ChildItem -LiteralPath $step06Evidence.PackageDir -Recurse -File -Filter 'exact-owner-bound-portfolio-capture.json' | Sort-Object -Property LastWriteTimeUtc -Descending)
    }
    if ($captureFiles.Count -gt 0) { $exact = $captureFiles[0].FullName }
    Add-StlCheck -Id 'step06-exact-capture-selected' -Ok ($null -ne $exact) -Detail (IIf-StlStr ($null -ne $exact) 'latest exact capture selected from 06-W09 (LOCAL-ONLY)' 'none under 06-W09 - run 06-w09-readpath-verify.ps1 first') -Checks $checks
    if ($null -eq $exact -and $result -eq 'INCONCLUSIVE') {
      $result = 'BLOCKED'
      $diagnostics.Add('resume: run 06-w09-readpath-verify.ps1 on the owner Windows host to create a Step-06 exact capture and sanitized summary.')
    }
    if ($null -eq $exact -and $result -eq 'FAIL') { $diagnostics.Add('Step-06 PASS package contains no exact capture; no W11 runner was invoked.') }
    if ($null -ne $exact) {
      try {
        $exactFile = Get-Item -LiteralPath $exact
        if ($exactFile.Length -gt 0) {
          $capture = Read-StlJson -Path $exact
          $captureReadOk = ($null -ne $capture)
        }
        if (-not $captureReadOk) { $captureError = 'exact capture is empty, null, or unreadable/malformed' }
      }
      catch { $captureError = 'exact capture is unreadable or malformed' }
      $localOnlyDir = Split-Path -Parent $exact
      $captureRunDir = Split-Path -Parent $localOnlyDir
      $summaryPath = Join-Path (Join-Path $captureRunDir 'SANITIZED-SUMMARY') 'w11-dep1-capture-summary.json'
      try {
        if (Test-Path -LiteralPath $summaryPath) {
          $summaryFile = Get-Item -LiteralPath $summaryPath
          if ($summaryFile.Length -gt 0) {
            $captureSummary = Read-StlJson -Path $summaryPath
            $summaryReadOk = ($null -ne $captureSummary)
          }
        }
        if (-not $summaryReadOk) { $summaryError = 'matching sanitized summary is missing, empty, null, or unreadable/malformed' }
      }
      catch { $summaryError = 'matching sanitized summary is unreadable or malformed' }
      Add-StlCheck -Id 'step06-exact-capture-json' -Ok $captureReadOk -Detail (IIf-StlStr $captureReadOk 'selected exact capture is nonempty valid JSON' $captureError) -Checks $checks
      Add-StlCheck -Id 'step06-sanitized-summary-json' -Ok $summaryReadOk -Detail (IIf-StlStr $summaryReadOk 'matching sanitized summary is nonempty valid JSON' $summaryError) -Checks $checks
      if ($captureReadOk -and $summaryReadOk) {
        try {
          $captureValidation = Test-StlW11Capture -Capture $capture -Summary $captureSummary -ExactPath $exact
          # Diagnostic extension (2026-12-02, STL-09-W11-20261202T182258Z): expose every already-returned
          # Test-StlW11Capture validation field plus the loaded helper module's identity so the next
          # refusal-only run identifies the exact failing predicate AND which Get-StlProp served the
          # nested-identity reads. Read-only: catalogs returned fields and hashes the helper file already
          # imported; no validation predicate, Ok assignment, check id, or branch is changed.
          $stlHelpersModulePath = ''
          $stlHelpersModuleSha256 = ''
          if ($null -ne $script:StlHelpersModule -and $null -ne $script:StlHelpersModule.Path -and $script:StlHelpersModule.Path -ne '') {
            $stlHelpersModulePath = [System.IO.Path]::GetFullPath($script:StlHelpersModule.Path)
            try { $stlHelpersModuleSha256 = Get-StlSha256 -Path $stlHelpersModulePath } catch { $stlHelpersModuleSha256 = 'unreadable' }
          }
          $getStlPropModulePath = 'unresolved'
          if ($null -ne $stlGetPropExport -and $null -ne $stlGetPropExport.Module -and $null -ne $stlGetPropExport.Module.Path -and $stlGetPropExport.Module.Path -ne '') { $getStlPropModulePath = $stlGetPropExport.Module.Path }
          $captureDiag = (' InfyCount=' + $captureValidation.InfyCount + ' InfySymbol=' + $captureValidation.InfySymbol + ' InfySecurityId=' + $captureValidation.InfySecurityId + ' InfyIsin=' + $captureValidation.InfyIsin + ' InfySeries=' + $captureValidation.InfySeries + ' InfyIdentityOk=' + $captureValidation.InfyIdentityOk + ' InfyOk=' + $captureValidation.InfyOk + ' InfyHoldingIndex=' + $captureValidation.InfyHoldingIndex + ' RevisionOk=' + $captureValidation.RevisionOk + ' SummaryOk=' + $captureValidation.SummaryOk + ' SummaryRevisionOk=' + $captureValidation.SummaryRevisionOk + ' SummaryHashOk=' + $captureValidation.SummaryHashOk + ' SummaryBytesOk=' + $captureValidation.SummaryBytesOk + ' SchemaOk=' + $captureValidation.SchemaOk + ' HostCaptureOk=' + $captureValidation.HostCaptureOk + ' DigestOk=' + $captureValidation.DigestOk + ' CapturedAtOk=' + $captureValidation.CapturedAtOk + ' SummaryClassOk=' + $captureValidation.SummaryClassOk + ' SummaryIntegrityOk=' + $captureValidation.SummaryIntegrityOk + ' ExactSha256=' + $captureValidation.ExactSha256 + ' ExactBytes=' + $captureValidation.ExactBytes + ' helpersModule=' + $stlHelpersModulePath + ' helpersModuleSha256=' + $stlHelpersModuleSha256 + ' Get-StlPropModule=' + $getStlPropModulePath)
          Add-StlCheck -Id 'step06-capture-host-infy-identity' -Ok ($captureValidation.SchemaOk -and $captureValidation.HostCaptureOk -and $captureValidation.InfyIdentityOk) -Detail ('schema=' + $captureValidation.SchemaOk + ' Windows-host eligibility=' + $captureValidation.HostCaptureOk + ' INFY ISIN/series/symbol=' + $captureValidation.InfyIdentityOk + ' (ISIN:INE009A01021:EQ)' + $captureDiag) -Checks $checks
          Add-StlCheck -Id 'step06-capture-revision-summary-binding' -Ok ($captureValidation.RevisionOk -and $captureValidation.SummaryOk -and $captureValidation.SummaryRevisionOk -and $captureValidation.SummaryHashOk -and $captureValidation.SummaryBytesOk) -Detail ('same captureId/revision=' + $captureValidation.SummaryRevisionOk + ' exact SHA-256/byte binding=' + $captureValidation.SummaryHashOk + '/' + $captureValidation.SummaryBytesOk + $captureDiag) -Checks $checks
          $captureFailDetail = ('capture or companion summary failed a required schema, consistency, identity, provenance, or digest check' + $captureDiag)
          Add-StlCheck -Id 'step06-capture-valid' -Ok $captureValidation.Ok -Detail (IIf-StlStr $captureValidation.Ok ('valid Step-06 capture revision=' + $captureValidation.Revision) $captureFailDetail) -Checks $checks
          if (-not $captureValidation.Ok) {
            $result = 'FAIL'
            $diagnostics.Add('selected Step-06 exact capture failed validation; no W11 runner was invoked.')
          }
        }
        catch {
          Add-StlCheck -Id 'step06-capture-valid' -Ok $false -Detail ('capture validation raised an error: ' + $_.Exception.Message) -Checks $checks
          $result = 'FAIL'
          $diagnostics.Add('selected Step-06 exact capture validation failed; no W11 runner was invoked.')
        }
      }
      if (-not $captureReadOk -or -not $summaryReadOk) {
        $result = 'FAIL'
        $diagnostics.Add('selected Step-06 exact capture or its companion sanitized summary is missing, empty, null, unreadable, or malformed; no W11 runner was invoked.')
      }
    }

    $w10Evidence = $null
    $w10Identity = $null
    $w10Qualification = $null
    if ($result -eq 'INCONCLUSIVE' -and $null -ne $captureValidation) {
      $w10Evidence = Get-StlW11PackageEvidence -EvidenceRoot $EvidenceRoot -Seq '07' -Workstream 'W10'
      Add-StlCheck -Id 'w10-pass-package-manifest' -Ok $w10Evidence.Ok -Detail (IIf-StlStr $w10Evidence.Ok ('latest W10 PASS package and manifest verified: ' + $w10Evidence.ExecutionId) ('W10 prerequisite evidence unavailable or invalid: ' + $w10Evidence.Problem)) -Checks $checks
      if (-not $w10Evidence.Ok) {
        $result = 'BLOCKED'
        $diagnostics.Add('W11 execution requires a valid latest W10 package with a verified manifest; no engine runner was invoked.')
      }
      if ($w10Evidence.Ok) {
        $w10Identity = Test-StlW11W10IdentityBinding -IdentityReport $w10Evidence.IdentityReport -Capture $captureValidation
        $w10Qualification = Test-StlW11W10Qualification -Summary $w10Evidence.Summary -IdentityBinding $w10Identity -Capture $captureValidation
        Add-StlCheck -Id 'w10-infosys-issuer-binding' -Ok $w10Identity.Ok -Detail ('W10 route binds the captured INFY identity to Infosys issuer=' + $w10Identity.IssuerId + ' (issuerBasis=' + $w10Identity.IssuerKeyBasis + '), security=' + $w10Identity.SecurityId + ', listing=' + $w10Identity.ListingId + ' (governed O1 basis: CIN expected; an EQUITY_ISIN-basis runtime roster does not satisfy this binding)') -Checks $checks
        Add-StlCheck -Id 'w10-qualification-subject' -Ok ($w10Qualification.SubjectOk -and $w10Qualification.CountsOk) -Detail ('W10 qualification request and counts are for the captured portfolio/INFY issuer; authorized=' + $w10Qualification.AuthorisedInputs + '/' + $w10Qualification.RequiredInputs + ' bindingIssuer=' + $w10Qualification.SummaryBindingIssuerId + ' qualifyResponseIssuer=' + $w10Qualification.QualifyResponseIssuerId + ' revisionBound=' + $w10Qualification.RevisionOk) -Checks $checks
        if (-not $w10Identity.Ok -or -not $w10Qualification.SubjectOk -or -not $w10Qualification.CountsOk) {
          $result = 'BLOCKED'
          $diagnostics.Add('latest W10 package does not establish a valid Infosys qualification subject and authorised-input census for the captured INFY row; no W11 runner was invoked.')
        }
      }
    }

    if ($AttemptActualExecution -and $result -eq 'INCONCLUSIVE') {
      # Actual engine execution is opt-in and requires all four PASS packages plus a W10 issuer qualification explicitly bound to this exact capture/revision.
      $prereqSpecs = @(
        [pscustomobject]@{ Seq = '02'; Workstream = 'W03' },
        [pscustomobject]@{ Seq = '04'; Workstream = 'W06' },
        [pscustomobject]@{ Seq = '05'; Workstream = 'W05' }
      )
      $missingPrereqs = New-Object System.Collections.Generic.List[string]
      foreach ($spec in $prereqSpecs) {
        $packageEvidence = Get-StlW11PackageEvidence -EvidenceRoot $EvidenceRoot -Seq $spec.Seq -Workstream $spec.Workstream
        $checkId = 'actual-prereq-' + $spec.Seq + '-' + $spec.Workstream
        Add-StlCheck -Id $checkId -Ok $packageEvidence.Ok -Detail (IIf-StlStr $packageEvidence.Ok ($spec.Workstream + ' PASS package/manifest verified') ($spec.Workstream + ' package unavailable or invalid: ' + $packageEvidence.Problem)) -Checks $checks
        if (-not $packageEvidence.Ok) { $missingPrereqs.Add($spec.Seq + '-' + $spec.Workstream) }
      }
      $w10ActualOk = ($w10Evidence.Ok -and $w10Identity.Ok -and $w10Qualification.SubjectOk -and $w10Qualification.RevisionOk -and $w10Qualification.CountsOk -and $w10Qualification.Sufficient)
      Add-StlCheck -Id 'actual-prereq-w10-infosys-revision-qualified' -Ok $w10ActualOk -Detail ('W10 issuer/revision qualification bound=' + $w10Qualification.RevisionOk + ' subject=' + $w10Qualification.SubjectOk + ' authorised=' + $w10Qualification.AuthorisedInputs + '/' + $w10Qualification.RequiredInputs + ' sufficient=' + $w10Qualification.Sufficient) -Checks $checks
      if (-not $w10ActualOk) { $missingPrereqs.Add('07-W10 Infosys qualification bound to captureId/revision with authorisedInputs >= requiredInputs') }
      Add-StlCheck -Id 'actual-execution-prerequisites' -Ok ($missingPrereqs.Count -eq 0) -Detail (IIf-StlStr ($missingPrereqs.Count -eq 0) 'all PASS packages and issuer/revision qualification prerequisites verified' ('missing: ' + ($missingPrereqs -join '; '))) -Checks $checks
      if ($missingPrereqs.Count -gt 0) {
        $result = 'BLOCKED'
        $diagnostics.Add('AttemptActualExecution blocked: valid PASS packages 02-W03, 04-W06, 05-W05 and an Infosys W10 qualification summary with explicit matching captureId/portfolioRevision and authorisedInputs >= requiredInputs are required. The current W10 summary does not carry a captured-revision binding, so it cannot authorize actual execution.')
      }
    }
    if (-not $AttemptActualExecution -and $result -eq 'INCONCLUSIVE') {
      $refusalOnlyOk = [bool]$w10Qualification.RefusalPermitted
      Add-StlCheck -Id 'refusal-only-issuer-not-qualified' -Ok $refusalOnlyOk -Detail ('default mode must remain refusal-only; W10 authorized=' + $w10Qualification.AuthorisedInputs + '/' + $w10Qualification.RequiredInputs + ' and current subject is insufficient=' + $refusalOnlyOk) -Checks $checks
      if (-not $refusalOnlyOk) {
        $result = 'BLOCKED'
        $diagnostics.Add('default refusal-recording was not run: W10 does not prove the captured Infosys issuer is currently unqualified. Do not run an actual execution without -AttemptActualExecution and its full evidence gate.')
      }
    }

    if ($result -eq 'INCONCLUSIVE') {
      # 1. platform W11 suite (actual Infosys dataset + identity files, refusal case included)
      $w11 = Invoke-StlNpx -NpxArgs @('tsx', '--test', 'tests/investment/w11IssuerEngineExecution.test.ts') -WorkingDirectory (Join-Path $IrrRoot 'iips-platform') -TimeoutSeconds $TimeoutSeconds
      $tail = '' + $w11.StdOut + $w11.StdErr
      if ($tail.Length -gt 12000) { $tail = $tail.Substring($tail.Length - 12000) }
      Write-StlUtf8NoBom -Path (Join-Path $ctx.packageDir 'output\w11-platform-suite.log') -Text ('exit=' + $w11.ExitCode + [Environment]::NewLine + $tail)
      $platformSuiteOk = ($w11.ExitCode -eq 0 -and -not $w11.TimedOut)
      Add-StlCheck -Id 'w11-platform-suite' -Ok $platformSuiteOk -Detail ('w11IssuerEngineExecution.test.ts exit=' + $w11.ExitCode + ' timedOut=' + $w11.TimedOut) -Checks $checks
      if (-not $platformSuiteOk) {
        $result = 'FAIL'
        $diagnostics.Add('targeted W11 platform suite failed or timed out; host runner was not invoked.')
      }

      if ($platformSuiteOk) {
        # 2. Host runner. Default mode reaches this call only after W10 proves this is a refusal-only case.
        $outDir = Join-Path $ctx.packageDir 'output'
        $run = Invoke-StlNpx -NpxArgs @('tsx', 'tools/windows/snapshot-to-live/stl-host-verify.ts', '--mode', 'w11', '--capture-exact', $exact, '--irr-root', $IrrRoot, '--out', $outDir) -WorkingDirectory $IrrRoot -TimeoutSeconds $TimeoutSeconds
        Write-StlUtf8NoBom -Path (Join-Path $outDir 'w11-runner.log') -Text ('exit=' + $run.ExitCode + ' timedOut=' + $run.TimedOut + [Environment]::NewLine + $run.StdOut + $run.StdErr)
        Add-StlCheck -Id 'w11-runner-exit-0' -Ok ($run.ExitCode -eq 0 -and -not $run.TimedOut) -Detail ('stl-host-verify --mode w11 exit=' + $run.ExitCode + ' timedOut=' + $run.TimedOut) -Checks $checks

        # 3. Validate the report independently of the process exit code. A zero exit without a usable report is FAIL.
        $reportPath = Join-Path $outDir 'w11-execution-report.json'
        $reportPresent = $false
        $reportReadable = $false
        $reportDoc = $null
        $reportError = ''
        $reportValidation = $null
        try {
          if (Test-Path -LiteralPath $reportPath) {
            $reportFile = Get-Item -LiteralPath $reportPath
            if (-not $reportFile.PSIsContainer -and $reportFile.Length -gt 0) {
              $reportPresent = $true
              $reportDoc = Read-StlJson -Path $reportPath
              $reportReadable = ($null -ne $reportDoc)
              if (-not $reportReadable) { $reportError = 'report JSON is null' }
            }
            if ($reportFile.Length -eq 0) { $reportError = 'report file is empty' }
            if ($reportFile.PSIsContainer) { $reportError = 'report path is not a file' }
          }
          if (-not $reportPresent -and $reportError -eq '') { $reportError = 'report file is missing' }
        }
        catch { $reportError = 'report file is unreadable or malformed JSON' }
        Add-StlCheck -Id 'w11-report-present-nonempty' -Ok $reportPresent -Detail (IIf-StlStr $reportPresent 'w11-execution-report.json exists and is nonempty' $reportError) -Checks $checks
        Add-StlCheck -Id 'w11-report-readable-json' -Ok $reportReadable -Detail (IIf-StlStr $reportReadable 'w11-execution-report.json parsed as a non-null JSON object' $reportError) -Checks $checks
        if ($reportReadable) {
          try { $reportValidation = Test-StlW11ExecutionReport -Envelope $reportDoc -Capture $captureValidation }
          catch { $reportError = 'report structure or outcome validation failed' }
        }
        $reportValid = ($null -ne $reportValidation -and [bool]$reportValidation.Ok)
        $modeOutcomeOk = $false
        $expectedMode = 'expected QUALIFICATION_NOT_QUALIFIED refusal'
        if ($AttemptActualExecution) {
          $expectedMode = 'complete actual PortfolioExecutionReport'
          if ($null -ne $reportValidation) { $modeOutcomeOk = [bool]$reportValidation.ActualExecution }
        }
        if (-not $AttemptActualExecution -and $null -ne $reportValidation) { $modeOutcomeOk = [bool]$reportValidation.ExpectedRefusal }
        $reportOutcome = 'UNREADABLE_OR_MISSING'
        $reportRevision = $captureValidation.Revision
        $reportRefusalCode = ''
        $reportExecutionCount = 0
        if ($null -ne $reportValidation) {
          $reportOutcome = $reportValidation.Outcome
          $reportRevision = $reportValidation.CapturedRevision
          $reportRefusalCode = $reportValidation.RefusalCode
          $reportExecutionCount = $reportValidation.ExecutionCount
        }
        Add-StlCheck -Id 'outcome-recorded-verbatim' -Ok $reportValid -Detail ('report outcome=' + $reportOutcome + ' capture revision=' + $reportRevision + ' refusal=' + $reportRefusalCode + ' execution count=' + $reportExecutionCount) -Checks $checks
        Add-StlCheck -Id 'w11-report-mode-outcome' -Ok $modeOutcomeOk -Detail ('mode requires ' + $expectedMode + '; accepted=' + $modeOutcomeOk) -Checks $checks
        if ($reportValid -and $reportValidation.ExpectedRefusal) {
          Add-StlCheck -Id 'w10-refusal-consistent' -Ok $true -Detail 'explicit QUALIFICATION_NOT_QUALIFIED refusal is consistent with the verified insufficient W10 issuer qualification; this is not actual execution and does not claim W11 acceptance' -Checks $checks
        }
        if ($reportValid -and $reportValidation.ActualExecution) {
          Add-StlCheck -Id 'actual-execution-demonstrated' -Ok $AttemptActualExecution -Detail (IIf-StlStr $AttemptActualExecution 'complete actual PortfolioExecutionReport produced for the captured Infosys holding/revision' 'unexpected actual execution in default refusal-only mode; result is rejected') -Checks $checks
        }
        if (-not $reportPresent -or -not $reportReadable -or -not $reportValid -or -not $modeOutcomeOk) {
          $result = 'FAIL'
          $diagnostics.Add('W11 report validation failed: missing, empty, unreadable, malformed, wrong-capture/revision, or unexpected outcome. Runner exit 0 cannot override this failure.')
        }
      }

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
    -DownstreamNote 'A recorded refusal keeps W14 (step 11 dependency) blocked on the W11 leg; a real execution report would unblock W14 portfolio/cross-sector analytics. W11 acceptance additionally needs W03/B02 and IPD-owned limitations B (peer authenticity) and C (running-process binding / IPD publication).' `
    -ResumeRequirement 'Valid Step-06 exact capture/summary and manifest-verified W10 Infosys evidence below threshold for default refusal recording; -AttemptActualExecution additionally needs PASS/manifest-verified W03/W05/W06 and W10 bound to the exact captureId/revision with authorisedInputs >= requiredInputs.'
  Write-Output $out
}
if ($null -eq $ctx) {
  Write-Output ([pscustomobject]@{ Result = $result; ExecutionId = $null; Diagnostics = $diagnostics })
}
Write-Output 'W11 execution evidence complete. Terminal stays open (-NoExit).'
