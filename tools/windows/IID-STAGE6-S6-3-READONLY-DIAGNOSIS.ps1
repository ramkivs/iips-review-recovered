<#
.SYNOPSIS
  Read-only local diagnosis of the admitted S6-3 dataset and the matching identity set.

.DESCRIPTION
  Inspects explicit data-root candidates with the product's own read-only CLIs:
    1. verify-installed-dataset.ts, pinned to the admitted S4-R3 digest and the exact three issuer IDs;
    2. provision-identity.ts --verify-only --probe, with no source, report, or execute mode.

  The identity summary checks the target ISIN and NSE symbol observations individually. A probe PASS over
  identifiers declared by some other identity set is not treated as a match for Infosys, Marico, or KEC.
  A co-located pair is only a local preflight result; this script cannot inspect the environment of a
  separately running service or authorize an S6-3 mint.

  The default roots are the paths discussed in the current investigation. They are inspection candidates,
  NOT assumptions about which root is active. Supply -DataRoot for other candidates. -RuntimeDataRoot is an
  operator-provided value from the managed service configuration; it is reported as a claim, not independently
  verified as the environment of a running service. The process/user/machine IIPS_DATA_DIR values are also
  reported read-only and are never set or changed.

  This script writes no report file, performs no install or repair, calls no network endpoint, runs no generator,
  and never opens NP-04 or any database. All results are returned in the PowerShell session and printed as JSON.

.EXAMPLE
  .\tools\windows\IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1

.EXAMPLE
  .\tools\windows\IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1 `
    -RepoRoot 'C:\tmp\iips-review-recovered' `
    -DataRoot 'C:\iips-data','H:\IIPS\runtime\iips-data','C:\iips-candidates\S4-R3-preflight-7ef0f10' `
    -RuntimeDataRoot 'H:\IIPS\runtime\iips-data' -Verbose
#>
[CmdletBinding()]
param(
  [string]$RepoRoot = '',
  [string[]]$DataRoot = @(
    'C:\iips-data',
    'H:\IIPS\runtime\iips-data',
    'C:\iips-candidates\S4-R3-preflight-7ef0f10'
  ),
  [string]$RuntimeDataRoot = '',
  [string]$AsOf = '',
  [string]$TsxPath = ''
)

try {
  $script:ToolName = 'IID-STAGE6-S6-3-READONLY-DIAGNOSIS'
  $script:ExpectedDatasetVersion = 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b'
  $script:ExpectedIssuerIds = @(
    'IN:CIN:L85110KA1981PLC013115',
    'IN:CIN:L15140MH1988PLC049208',
    'IN:CIN:L45200MH2005PLC152061'
  )
  $script:ExpectedSectors = @('Technology', 'Consumer', 'Industrials')
  $script:IdentityTargets = @(
    [pscustomobject]@{
      Name = 'Infosys'
      Isin = 'INE009A01021'
      NseSymbol = 'INFY'
      IssuerId = 'IN:CIN:L85110KA1981PLC013115'
    },
    [pscustomobject]@{
      Name = 'Marico'
      Isin = 'INE196A01026'
      NseSymbol = 'MARICO'
      IssuerId = 'IN:CIN:L15140MH1988PLC049208'
    },
    [pscustomobject]@{
      Name = 'KEC International'
      Isin = 'INE389H01022'
      NseSymbol = 'KEC'
      IssuerId = 'IN:CIN:L45200MH2005PLC152061'
    }
  )
  $script:RootCandidates = New-Object System.Collections.ArrayList
  $script:RootResults = New-Object System.Collections.ArrayList

  function Normalize-RootForComparison {
    param([string]$Path)
    if ([string]::IsNullOrWhiteSpace($Path)) { return '' }
    $normalised = $Path.Trim().Replace('/', '\')
    while (($normalised.Length -gt 3) -and $normalised.EndsWith('\')) {
      $normalised = $normalised.Substring(0, $normalised.Length - 1)
    }
    return $normalised.ToUpperInvariant()
  }

  function Add-RootCandidate {
    param([string]$Path, [string]$Source)
    if ([string]::IsNullOrWhiteSpace($Path)) { return }
    $cleanPath = $Path.Trim().Replace('/', '\')
    if (-not [System.IO.Path]::IsPathRooted($cleanPath)) {
      throw ('Data-root candidates must be absolute paths: ' + $cleanPath)
    }
    $key = Normalize-RootForComparison -Path $cleanPath
    $existing = @($script:RootCandidates | Where-Object { $_.Key -ceq $key })
    if ($existing.Count -gt 0) {
      $existing[0].Sources = @($existing[0].Sources) + @($Source)
    }
    if ($existing.Count -eq 0) {
      [void]$script:RootCandidates.Add([pscustomobject]@{
        DataRoot = $cleanPath
        Key = $key
        Sources = @($Source)
      })
    }
  }

  function Invoke-TsxCli {
    param([string]$EntryPoint, [string[]]$CliArguments)
    $captured = @()
    $exitCode = 2
    $invocationError = $null
    try {
      $captured = @(& $script:TsxPath $EntryPoint @CliArguments 2>&1)
      $exitCode = $LASTEXITCODE
    }
    catch {
      $invocationError = $_.Exception.Message
      $captured = @($invocationError)
      $exitCode = 2
    }
    $textLines = @()
    foreach ($line in $captured) { $textLines += [string]$line }
    $text = $textLines -join [Environment]::NewLine
    if ($VerbosePreference -ne 'SilentlyContinue') { Write-Verbose $text }
    return [pscustomobject]@{
      ExitCode = $exitCode
      Text = $text
      InvocationError = $invocationError
    }
  }

  function ConvertFrom-DatasetCliJson {
    param([string]$Text)
    $lines = @($Text -split "`r?`n")
    $start = -1
    for ($index = 0; $index -lt $lines.Count; $index += 1) {
      if (($lines[$index].Trim() -ceq '{') -and ($index + 1 -lt $lines.Count) -and ($lines[$index + 1] -match '^\s*"schemaVersion"\s*:')) {
        $start = $index
        break
      }
    }
    if ($start -lt 0) { throw 'the dataset verifier did not emit its JSON report' }
    $end = -1
    for ($index = $lines.Count - 1; $index -ge $start; $index -= 1) {
      if ($lines[$index].Trim() -ceq '}') {
        $end = $index
        break
      }
    }
    if ($end -lt $start) { throw 'the dataset verifier JSON report was incomplete' }
    $jsonText = ($lines[$start..$end] -join [Environment]::NewLine)
    return (ConvertFrom-Json -InputObject $jsonText)
  }

  function Get-DatasetCheck {
    param([object]$Report, [string]$Id)
    if ($null -eq $Report) { return $null }
    $found = @($Report.checks | Where-Object { $_.id -ceq $Id })
    if ($found.Count -eq 0) { return $null }
    return $found[0]
  }

  function Invoke-DatasetVerification {
    param([string]$Root, [string]$AsOfValue)
    $arguments = @(
      '--data-dir', $Root,
      '--expect-version', $script:ExpectedDatasetVersion,
      '--expect-class', 'OPERATOR_SUPPLIED',
      '--expect-issuers', '3'
    )
    foreach ($issuerId in $script:ExpectedIssuerIds) { $arguments += @('--expect-issuer', $issuerId) }
    $arguments += @('--expect-sectors', '3')
    foreach ($sector in $script:ExpectedSectors) { $arguments += @('--expect-sector', $sector) }
    $arguments += @(
      '--expect-annual-periods', '11',
      '--expect-quarterly-periods', '2',
      '--expect-inputs', '3',
      '--as-of', $AsOfValue,
      '--json'
    )

    $invocation = Invoke-TsxCli `
      -EntryPoint $script:DatasetCli `
      -CliArguments $arguments
    $report = $null
    $parseError = $null
    try { $report = ConvertFrom-DatasetCliJson -Text $invocation.Text }
    catch { $parseError = $_.Exception.Message }

    $failedChecks = @()
    $passedChecks = 0
    $reportedResult = 'UNPARSED'
    $targetGuardRefusal = $null
    $readOnlyAttestation = $false
    $actualVersion = $null
    $identityDisclosure = $null
    if (($null -eq $report) -and ($invocation.Text -match 'refusing a target inside the portfolio store domain: ([^\r\n]+)')) {
      $reportedResult = 'REFUSED_BY_TARGET_GUARD'
      $targetGuardRefusal = $Matches[0]
      $parseError = $null
    }
    if ($null -ne $report) {
      $reportedResult = [string]$report.result
      $passedChecks = [int]$report.passed
      $failedChecks = @($report.checks | Where-Object { -not $_.ok } | ForEach-Object {
        [pscustomobject]@{ Id = $_.id; Detail = $_.detail }
      })
      $attestation = Get-DatasetCheck -Report $report -Id 'read-only-attestation'
      if ($null -ne $attestation) { $readOnlyAttestation = [bool]$attestation.ok }
      $manifestCheck = Get-DatasetCheck -Report $report -Id 'manifest-identity'
      if (($null -ne $manifestCheck) -and ($manifestCheck.detail -match '(sha256:[0-9a-f]{64})')) {
        $actualVersion = $Matches[1]
      }
      $disclosure = Get-DatasetCheck -Report $report -Id 'coverage-identity-disclosure'
      if ($null -ne $disclosure) { $identityDisclosure = [string]$disclosure.detail }
    }
    $passed = ($invocation.ExitCode -eq 0) -and ($reportedResult -ceq 'PASS') -and $readOnlyAttestation
    return [pscustomobject]@{
      ExitCode = $invocation.ExitCode
      Result = $reportedResult
      Passed = $passed
      DatasetDir = if ($null -ne $report) { [string]$report.datasetDir } else { Join-Path (Join-Path $Root 'investment') 'dataset' }
      ExpectedVersion = $script:ExpectedDatasetVersion
      ActualVersion = $actualVersion
      PassedChecks = $passedChecks
      FailedChecks = $failedChecks
      ReadOnlyAttestation = $readOnlyAttestation
      IdentityAvailabilityDisclosure = $identityDisclosure
      TargetGuardRefusal = $targetGuardRefusal
      ParseError = $parseError
      OutputTail = if ($null -ne $parseError) { (@($invocation.Text -split "`r?`n" | Select-Object -Last 20) -join [Environment]::NewLine) } else { $null }
    }
  }

  function ConvertFrom-IdentityMachineBlock {
    param([string]$Text)
    $marker = '--- machine-readable ---'
    $markerIndex = $Text.LastIndexOf($marker)
    if ($markerIndex -lt 0) { throw 'the identity verifier did not emit its machine-readable block' }
    $trailer = $Text.Substring($markerIndex + $marker.Length)
    $facts = @{}
    $items = New-Object System.Collections.ArrayList
    foreach ($line in @($trailer -split "`r?`n")) {
      $trimmed = $line.Trim()
      if ($trimmed -match '^probe\.item\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)$') {
        [void]$items.Add([pscustomobject]@{
          State = $Matches[1]
          Kind = $Matches[2]
          Basis = $Matches[3]
          IssuerId = $Matches[4]
          ObservationId = $Matches[5]
        })
      }
      if ($trimmed -match '^(\S+)\s+(.*)$') { $facts[$Matches[1]] = $Matches[2] }
    }
    return [pscustomobject]@{ Facts = $facts; Items = @($items.ToArray()) }
  }

  function Get-IdentityTargetResult {
    param([object[]]$Items, [object]$Target)
    $expectedIsinObservation = 'probe-isin:IN:ISIN:' + $Target.Isin
    $isinRows = @($Items | Where-Object {
      ($_.Kind -ceq 'DECLARED_ISIN') -and ($_.ObservationId -ceq $expectedIsinObservation)
    })
    $isinState = 'MISSING'
    $isinIssuer = $null
    $isinOk = $false
    if ($isinRows.Count -gt 0) {
      $isinState = [string]$isinRows[0].State
      $isinIssuer = [string]$isinRows[0].IssuerId
      $isinOk = ($isinRows.Count -eq 1) -and ($isinState -ceq 'RESOLVED') -and ($isinIssuer -ceq $Target.IssuerId)
    }

    $listingPrefix = 'probe-listing:IN:NSE:' + $Target.NseSymbol + ':'
    $listingRows = @($Items | Where-Object {
      ($_.Kind -ceq 'DECLARED_LISTING') -and $_.ObservationId.StartsWith($listingPrefix, [System.StringComparison]::OrdinalIgnoreCase)
    })
    $listingSummaries = @($listingRows | ForEach-Object {
      [pscustomobject]@{ State = $_.State; IssuerId = $_.IssuerId; ObservationId = $_.ObservationId }
    })
    $listingOk = $listingRows.Count -gt 0
    foreach ($row in $listingRows) {
      if (($row.State -cne 'RESOLVED') -or ($row.IssuerId -cne $Target.IssuerId)) { $listingOk = $false }
    }

    return [pscustomobject]@{
      Name = $Target.Name
      Isin = $Target.Isin
      NseSymbol = $Target.NseSymbol
      ExpectedIssuerId = $Target.IssuerId
      IsinProbeFound = ($isinRows.Count -gt 0)
      IsinProbeState = $isinState
      IsinProbeIssuerId = $isinIssuer
      IsinResolvesAsExpected = $isinOk
      NseListingProbeCount = $listingRows.Count
      NseListingProbes = $listingSummaries
      NseListingResolvesAsExpected = $listingOk
      Passed = ($isinOk -and $listingOk)
    }
  }

  function Invoke-IdentityVerification {
    param([string]$Root, [string]$AsOfValue)
    $arguments = @(
      '--verify-only',
      '--probe',
      '--data-root', $Root,
      '--as-of', $AsOfValue
    )
    $invocation = Invoke-TsxCli `
      -EntryPoint $script:IdentityCli `
      -CliArguments $arguments
    $machine = $null
    $parseError = $null
    try { $machine = ConvertFrom-IdentityMachineBlock -Text $invocation.Text }
    catch { $parseError = $_.Exception.Message }

    $verificationAvailable = $false
    $probeAvailable = $false
    $observed = 0
    $resolved = 0
    $unresolved = 0
    $issuerKeyConflicts = 0
    $attestation = $null
    $rosterVersion = $null
    $listingMapVersion = $null
    $corporateActionTableVersion = $null
    $identityDataClass = $null
    $issuerCount = 0
    $securityCount = 0
    $listingCount = 0
    $actionsCount = 0
    $targets = @()
    $refusalCount = $null
    $failureLines = @($invocation.Text -split "`r?`n" | Where-Object {
      $_ -match 'IDENTITY_SOURCE_MISSING|POST_PUBLISH_VERIFICATION_FAILED|ISSUER_KEY_CONFLICT'
    })

    if ($null -ne $machine) {
      $facts = $machine.Facts
      $items = @($machine.Items)
      $verificationAvailable = ($facts['verification.available'] -ceq 'true')
      $probeAvailable = ($facts['probe.sourcesAvailable'] -ceq 'true')
      $attestation = [string]$facts['attestation']
      $identityDataClass = [string]$facts['verification.dataClass']
      $rosterVersion = [string]$facts['verification.rosterVersion']
      $listingMapVersion = [string]$facts['verification.listingMapVersion']
      $corporateActionTableVersion = [string]$facts['verification.corporateActionTableVersion']
      $refusalCount = $facts['refusal.count']
      if ($facts['verification.issuers'] -match '^\d+$') { $issuerCount = [int]$facts['verification.issuers'] }
      if ($facts['verification.securities'] -match '^\d+$') { $securityCount = [int]$facts['verification.securities'] }
      if ($facts['verification.listings'] -match '^\d+$') { $listingCount = [int]$facts['verification.listings'] }
      if ($facts['verification.actions'] -match '^\d+$') { $actionsCount = [int]$facts['verification.actions'] }
      if ($facts['probe.observed'] -match '^\d+$') { $observed = [int]$facts['probe.observed'] }
      if ($facts['probe.resolved'] -match '^\d+$') { $resolved = [int]$facts['probe.resolved'] }
      if ($facts['probe.unresolved'] -match '^\d+$') { $unresolved = [int]$facts['probe.unresolved'] }
      if ($facts['probe.issuerKeyConflicts'] -match '^\d+$') { $issuerKeyConflicts = [int]$facts['probe.issuerKeyConflicts'] }
      foreach ($target in $script:IdentityTargets) {
        $targets += Get-IdentityTargetResult -Items $items -Target $target
      }
    }

    $targetsPass = ($targets.Count -eq $script:IdentityTargets.Count) -and (@($targets | Where-Object { -not $_.Passed }).Count -eq 0)
    $probeFullyResolved = $probeAvailable -and ($observed -gt 0) -and ($resolved -eq $observed) -and ($unresolved -eq 0) -and ($issuerKeyConflicts -eq 0)
    $readOnlyAttestation = ($attestation -ceq 'READ_ONLY')
    $passed = ($invocation.ExitCode -eq 0) -and $verificationAvailable -and ($identityDataClass -ceq 'OPERATOR_SUPPLIED') -and $probeFullyResolved -and $targetsPass -and $readOnlyAttestation

    return [pscustomobject]@{
      ExitCode = $invocation.ExitCode
      Passed = $passed
      VerificationAvailable = $verificationAvailable
      DataClass = $identityDataClass
      Issuers = $issuerCount
      Securities = $securityCount
      Listings = $listingCount
      CorporateActions = $actionsCount
      RosterVersion = $rosterVersion
      ListingMapVersion = $listingMapVersion
      CorporateActionTableVersion = $corporateActionTableVersion
      ProbeSourcesAvailable = $probeAvailable
      ProbeObserved = $observed
      ProbeResolved = $resolved
      ProbeUnresolved = $unresolved
      IssuerKeyConflicts = $issuerKeyConflicts
      TargetMappings = $targets
      RefusalCount = $refusalCount
      FailureLines = $failureLines
      ReadOnlyAttestation = $readOnlyAttestation
      ParseError = $parseError
      OutputTail = if ($null -ne $parseError) { (@($invocation.Text -split "`r?`n" | Select-Object -Last 20) -join [Environment]::NewLine) } else { $null }
    }
  }

  if ([string]::IsNullOrWhiteSpace($AsOf)) { $AsOf = Get-Date -Format 'yyyy-MM-dd' }
  if ($AsOf -notmatch '^\d{4}-\d{2}-\d{2}$') { throw ('AsOf must be YYYY-MM-DD: ' + $AsOf) }
  [void][datetime]::ParseExact($AsOf, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)

  if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $script:Repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
  }
  if (-not [string]::IsNullOrWhiteSpace($RepoRoot)) {
    if (-not (Test-Path -LiteralPath $RepoRoot -PathType Container)) { throw ('RepoRoot not found: ' + $RepoRoot) }
    $script:Repo = (Resolve-Path -LiteralPath $RepoRoot).Path
  }
  if (-not (Test-Path -LiteralPath $script:Repo -PathType Container)) { throw ('Repository root not found: ' + $script:Repo) }

  $tsxCandidates = @()
  if (-not [string]::IsNullOrWhiteSpace($TsxPath)) { $tsxCandidates += $TsxPath }
  if ([string]::IsNullOrWhiteSpace($TsxPath)) {
    $tsxCandidates += (Join-Path $script:Repo 'frontend\node_modules\.bin\tsx.cmd')
    $tsxCandidates += (Join-Path $script:Repo 'iips-platform\node_modules\.bin\tsx.cmd')
  }
  $script:TsxPath = ''
  foreach ($candidate in $tsxCandidates) {
    if ((Test-Path -LiteralPath $candidate -PathType Leaf) -and ($script:TsxPath -eq '')) {
      $script:TsxPath = (Resolve-Path -LiteralPath $candidate).Path
    }
  }
  if ($script:TsxPath -eq '') { throw 'tsx.cmd not found; install/use the repository checkout dependencies before running this local read-only diagnostic' }

  $script:DatasetCli = Join-Path $script:Repo 'iips-platform\src\investment\cli\verify-installed-dataset.ts'
  $script:IdentityCli = Join-Path $script:Repo 'iips-platform\src\investment\cli\provision-identity.ts'
  if (-not (Test-Path -LiteralPath $script:DatasetCli -PathType Leaf)) { throw ('Dataset verifier not found: ' + $script:DatasetCli) }
  if (-not (Test-Path -LiteralPath $script:IdentityCli -PathType Leaf)) { throw ('Identity verifier not found: ' + $script:IdentityCli) }

  $script:Environment = [pscustomobject]@{
    Process = [Environment]::GetEnvironmentVariable('IIPS_DATA_DIR', 'Process')
    User = [Environment]::GetEnvironmentVariable('IIPS_DATA_DIR', 'User')
    Machine = [Environment]::GetEnvironmentVariable('IIPS_DATA_DIR', 'Machine')
  }
  foreach ($root in @($DataRoot)) { Add-RootCandidate -Path $root -Source 'explicit-candidate' }
  Add-RootCandidate -Path $script:Environment.Process -Source 'IIPS_DATA_DIR-process-of-this-PowerShell'
  Add-RootCandidate -Path $script:Environment.User -Source 'IIPS_DATA_DIR-user-scope'
  Add-RootCandidate -Path $script:Environment.Machine -Source 'IIPS_DATA_DIR-machine-scope'
  if (-not [string]::IsNullOrWhiteSpace($RuntimeDataRoot)) {
    Add-RootCandidate -Path $RuntimeDataRoot -Source 'operator-supplied-managed-runtime-root-claim'
  }
  if ($script:RootCandidates.Count -eq 0) { throw 'No absolute data-root candidates were supplied or found in the IIPS_DATA_DIR environment scopes' }

  foreach ($candidate in @($script:RootCandidates.ToArray())) {
    Write-Verbose ('Inspecting candidate root (not assumed active): ' + $candidate.DataRoot)
    $dataset = Invoke-DatasetVerification -Root $candidate.DataRoot -AsOfValue $AsOf
    $identity = Invoke-IdentityVerification -Root $candidate.DataRoot -AsOfValue $AsOf
    $runtimeClaimMatches = $false
    if (-not [string]::IsNullOrWhiteSpace($RuntimeDataRoot)) {
      $runtimeClaimMatches = (Normalize-RootForComparison -Path $RuntimeDataRoot) -ceq $candidate.Key
    }
    [void]$script:RootResults.Add([pscustomobject]@{
      DataRoot = $candidate.DataRoot
      CandidateSources = @($candidate.Sources)
      RuntimeRootClaimMatches = $runtimeClaimMatches
      Dataset = $dataset
      Identity = $identity
      CoLocatedDatasetAndTargetIdentityPass = ($dataset.Passed -and $identity.Passed)
    })
  }

  $results = @($script:RootResults.ToArray())
  $pairPasses = @($results | Where-Object { $_.CoLocatedDatasetAndTargetIdentityPass })
  $runtimeRootClaimMatchesPair = $false
  if (-not [string]::IsNullOrWhiteSpace($RuntimeDataRoot)) {
    $runtimePairs = @($results | Where-Object { $_.RuntimeRootClaimMatches -and $_.CoLocatedDatasetAndTargetIdentityPass })
    $runtimeRootClaimMatchesPair = ($runtimePairs.Count -gt 0)
  }
  $status = 'NO_COLOCATED_BDFB_AND_TARGET_IDENTITY_PAIR'
  if ($pairPasses.Count -gt 0) { $status = 'LOCAL_PAIR_FOUND_RUNTIME_NOT_VERIFIED' }
  if ($runtimeRootClaimMatchesPair) { $status = 'PAIR_AT_OPERATOR_CLAIMED_RUNTIME_ROOT_LIVE_SERVICE_NOT_VERIFIED' }

  $report = [pscustomobject]@{
    Schema = 'iips.iid.s6-3.readonly-diagnosis/v1'
    Tool = $script:ToolName
    GeneratedAt = (Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK')
    AsOf = $AsOf
    RepoRoot = $script:Repo
    ExpectedDatasetVersion = $script:ExpectedDatasetVersion
    ExpectedIssuerIds = $script:ExpectedIssuerIds
    IdentityTargets = $script:IdentityTargets
    RuntimeEnvironmentScopes = $script:Environment
    OperatorSuppliedRuntimeDataRoot = if ([string]::IsNullOrWhiteSpace($RuntimeDataRoot)) { $null } else { $RuntimeDataRoot }
    Roots = $results
    Summary = [pscustomobject]@{
      Status = $status
      CandidateRootCount = $results.Count
      DatasetPassRootCount = @($results | Where-Object { $_.Dataset.Passed }).Count
      IdentityTargetPassRootCount = @($results | Where-Object { $_.Identity.Passed }).Count
      CoLocatedPairPassRootCount = $pairPasses.Count
      OperatorRuntimeRootClaimMatchesPassingPair = $runtimeRootClaimMatchesPair
      RunningServiceRootVerified = $false
      MintOrPersistenceAuthorized = $false
      Note = 'Read-only local diagnosis only. A PowerShell environment value or operator-supplied root claim does not prove what a separately running service uses. Confirm the managed service configuration/live read separately; no mint authorization is assessed.'
    }
  }
  $global:IIDStage6S63ReadOnlyDiagnosis = $report
  Write-Host ('IID Stage 6 S6-3 local diagnosis: ' + $status)
  Write-Host 'No report file was written; inspect $global:IIDStage6S63ReadOnlyDiagnosis or copy the JSON below.'
  Write-Output ($report | ConvertTo-Json -Depth 12)
}
catch {
  $errorReport = [pscustomobject]@{
    Schema = 'iips.iid.s6-3.readonly-diagnosis/v1'
    Tool = 'IID-STAGE6-S6-3-READONLY-DIAGNOSIS'
    GeneratedAt = (Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK')
    Result = 'FAILED-EXCEPTION'
    Error = $_.Exception.Message
    ReadOnly = $true
    MintOrPersistenceAuthorized = $false
  }
  $global:IIDStage6S63ReadOnlyDiagnosis = $errorReport
  Write-Host ('IID Stage 6 S6-3 local diagnosis failed: ' + $_.Exception.Message)
  Write-Output ($errorReport | ConvertTo-Json -Depth 6)
}
