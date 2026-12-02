<#
.SYNOPSIS
  W05 step 2 — run the census reconciliation over the captured bundle (the operator wrapper).

.DESCRIPTION
  Validates the W05 input bundle (existence plus an independent re-hash against
  input-digests.json), then invokes the repository's reconciliation driver
  (iips-platform/src/investment/cli/run-census-reconciliation.ts) with a bounded timeout and
  immediate exit-code inspection, then independently re-hashes the published outputs against
  output-digests.json. The driver refuses wrong row counts, malformed rows, digest mismatches
  and broken datasets with exit code 1, and an unreadable bundle with exit code 2; those codes
  are recorded verbatim here and never normalised away.

  Invocation of the TypeScript layer follows the established IID-STAGE3 Windows pattern:
  node node_modules/tsx/dist/cli.mjs <script>.ts.

.EXAMPLE
  $r = .\W05-STEP2-RUN-RECONCILIATION.ps1 -RepoRoot C:\iips\iips-review-recovered `
       -BundleDir C:\iips\w05\bundle -OutDir C:\iips\w05\reconciliation
  $r.Result
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$RepoRoot,
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$BundleDir,
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$OutDir,
  [AllowEmptyString()][string]$AsOf = '',
  # Legacy revision-1 bar only. For a W05-CENSUS-CAPTURE-V2 bundle the effective expectation is
  # derived from the bundle's validated current-census-expected.json (see below) — this default
  # is never imposed on a V2 bundle.
  [ValidateRange(1, 100000)][int]$ExpectCount = 64,
  [ValidateRange(1, 86400)][int]$TimeoutSeconds = 300
)

$ErrorActionPreference = 'Stop'
$checks = New-Object System.Collections.ArrayList
$OK = $false
$statusLabel = 'FAILED-EXCEPTION'
$errorText = ''
$driverExitCode = -1

try {
  Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force

  if (-not (Test-Path -LiteralPath $RepoRoot)) { throw ('RepoRoot not found: ' + $RepoRoot) }
  $repoFull = (Resolve-Path -LiteralPath $RepoRoot).Path
  if (-not (Test-Path -LiteralPath $BundleDir)) { throw ('BundleDir not found: ' + $BundleDir) }
  $bundleFull = (Resolve-Path -LiteralPath $BundleDir).Path
  if (-not (Test-Path -LiteralPath $OutDir)) {
    [void](New-Item -ItemType Directory -Path $OutDir -Force)
  }
  $outFull = (Resolve-Path -LiteralPath $OutDir).Path

  # Bundle shape: the rows and the installed identity sources are mandatory.
  $rowsPath = Join-Path $bundleFull 'census-rows.json'
  Add-W05Check -Id 'bundle-census-rows-present' -Ok (Test-Path -LiteralPath $rowsPath) `
    -Detail ('expected ' + $rowsPath) -Checks $checks
  $sourcesDir = Join-Path $bundleFull 'identity-sources'
  $sourcesPresent = $true
  foreach ($name in @('eligible-roster.json', 'listing-map.json', 'corporate-actions.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $sourcesDir $name))) { $sourcesPresent = $false }
  }
  Add-W05Check -Id 'bundle-identity-sources-present' -Ok $sourcesPresent `
    -Detail ('eligible-roster.json, listing-map.json and corporate-actions.json under ' + $sourcesDir) -Checks $checks

  # Independent re-hash of every file input-digests.json lists.
  $digestsOk = $true
  $digestsPath = Join-Path $bundleFull 'input-digests.json'
  if (Test-Path -LiteralPath $digestsPath) {
    $digests = Read-W05Json -Path $digestsPath
    foreach ($property in $digests.files.PSObject.Properties) {
      $filePath = Join-Path $bundleFull $property.Name
      if (-not (Test-Path -LiteralPath $filePath)) {
        $digestsOk = $false
        Add-W05Check -Id ('input-digest-' + $property.Name) -Ok $false -Detail 'listed in input-digests.json but absent from the bundle' -Checks $checks
      }
      if (Test-Path -LiteralPath $filePath) {
        $actual = Get-W05Sha256 -Path $filePath
        $entryOk = $actual -ceq ('{0}' -f $property.Value.sha256).ToLowerInvariant()
        if (-not $entryOk) { $digestsOk = $false }
        Add-W05Check -Id ('input-digest-' + $property.Name) -Ok $entryOk `
          -Detail ('re-hashed ' + $actual + '; bundle records ' + $property.Value.sha256) -Checks $checks
      }
    }
  }
  Add-W05Check -Id 'input-digests-verified' -Ok $digestsOk `
    -Detail 'every file listed in input-digests.json re-hashed to its recorded sha256' -Checks $checks

  # Contract-aware expectation selection (W05-CENSUS-CAPTURE-V2 correction): for a V2 bundle the
  # pass/fail bar is current-census-expected.json, required + validated here and derived as the
  # --expect-count passed to the driver. The historical w04-census-expected.json is retained and
  # independently validated (shape + declared-delta consistency) but is NEVER the bar for a V2
  # capture. Legacy revision-1 bundles keep -ExpectCount (default 64) — unchanged behaviour.
  $provenancePath = Join-Path $bundleFull 'provenance.json'
  $currentExpectedPath = Join-Path $bundleFull 'current-census-expected.json'
  $w04ExpectedPath = Join-Path $bundleFull 'w04-census-expected.json'
  $contractVersion = ''
  if (Test-Path -LiteralPath $provenancePath) {
    $provenanceDoc = Read-W05Json -Path $provenancePath
    if ($null -ne $provenanceDoc -and $null -ne $provenanceDoc.contractVersion) { $contractVersion = '{0}' -f $provenanceDoc.contractVersion }
  }
  $declaresV2 = ($contractVersion -ceq 'W05-CENSUS-CAPTURE-V2') -or (Test-Path -LiteralPath $currentExpectedPath)
  $effectiveExpectCount = $ExpectCount
  $expectSource = 'legacy -ExpectCount parameter (revision-1 default 64)'
  $v2Ok = $true
  if ($declaresV2) {
    $v2Ok = $false
    if (Test-Path -LiteralPath $currentExpectedPath) {
      $currentDoc = Read-W05Json -Path $currentExpectedPath
      $currentOk = ($null -ne $currentDoc) -and ('{0}' -f $currentDoc.contractVersion) -ceq 'W05-CENSUS-CAPTURE-V2' -and ($null -ne $currentDoc.total) -and ($null -ne $currentDoc.categories)
      Add-W05Check -Id 'v2-current-expectation-validated' -Ok $currentOk `
        -Detail ('current-census-expected.json must declare contractVersion W05-CENSUS-CAPTURE-V2 with integer total and categories') -Checks $checks
      if ($currentOk) {
        $v2Ok = $true
        $effectiveExpectCount = [int]$currentDoc.total
        $expectSource = 'derived from the validated current-census-expected.json (W05-CENSUS-CAPTURE-V2)'
        if (Test-Path -LiteralPath $w04ExpectedPath) {
          $w04Doc = Read-W05Json -Path $w04ExpectedPath
          $w04Ok = ($null -ne $w04Doc) -and ($null -ne $w04Doc.total) -and ($null -ne $w04Doc.categories)
          Add-W05Check -Id 'w04-baseline-retained-and-validated' -Ok $w04Ok `
            -Detail 'w04-census-expected.json present and structurally valid — retained as historical evidence only, never the bar for a V2 capture' -Checks $checks
          if ($w04Ok -and $null -ne $currentDoc.baselineDeltaRows) {
            $expectedDelta = ([int]$currentDoc.total) - ([int]$w04Doc.total)
            $deltaOk = ([int]$currentDoc.baselineDeltaRows) -eq $expectedDelta
            Add-W05Check -Id 'baseline-delta-consistent' -Ok $deltaOk `
              -Detail ('declared baselineDeltaRows ' + ('{0}' -f $currentDoc.baselineDeltaRows) + ' vs current total ' + ('{0}' -f $currentDoc.total) + ' minus historical total ' + ('{0}' -f $w04Doc.total) + ' = ' + $expectedDelta.ToString()) -Checks $checks
            if (-not $deltaOk) { $v2Ok = $false }
          }
        }
      }
    }
    if (-not $v2Ok) {
      Add-W05Check -Id 'v2-current-expectation-present' -Ok $false `
        -Detail 'bundle declares W05-CENSUS-CAPTURE-V2 but current-census-expected.json is missing or malformed — refused before reconciliation begins' -Checks $checks
    }
  }
  Add-W05Check -Id 'expect-count-source' -Ok $true `
    -Detail ('--expect-count ' + $effectiveExpectCount.ToString() + ' taken from ' + $expectSource) -Checks $checks

  $bundleOk = (Test-Path -LiteralPath $rowsPath) -and $sourcesPresent -and $digestsOk -and $v2Ok
  if ($bundleOk) {
    # The driver, invoked exactly as the established Windows procedure invokes the TS layer.
    $platformDir = Join-Path $repoFull 'iips-platform'
    $tsx = Join-Path $platformDir (Join-Path 'node_modules' (Join-Path 'tsx' (Join-Path 'dist' 'cli.mjs')))
    $driver = Join-Path $platformDir (Join-Path 'src' (Join-Path 'investment' (Join-Path 'cli' 'run-census-reconciliation.ts')))
    Add-W05Check -Id 'tsx-runner-present' -Ok (Test-Path -LiteralPath $tsx) -Detail $tsx -Checks $checks
    Add-W05Check -Id 'driver-present' -Ok (Test-Path -LiteralPath $driver) -Detail $driver -Checks $checks
    if ((Test-Path -LiteralPath $tsx) -and (Test-Path -LiteralPath $driver)) {
      $driverArgs = @($tsx, $driver, $bundleFull, '--out', $outFull, '--expect-count', $effectiveExpectCount.ToString())
      if ($AsOf -ne '') {
        $driverArgs += @('--as-of', $AsOf)
      }
      $native = Invoke-W05Native -FilePath 'node' -ArgumentList $driverArgs -WorkingDirectory $platformDir -TimeoutSeconds $TimeoutSeconds
      $driverExitCode = $native.ExitCode
      Add-W05Check -Id 'driver-exit-code' -Ok (-not $native.TimedOut -and $native.ExitCode -eq 0) `
        -Detail ('run-census-reconciliation exit code ' + $native.ExitCode.ToString() + '; timed out: ' + $native.TimedOut.ToString() + ' (0 ok; 1 validation failure; 2 unreadable bundle)') -Checks $checks
      if ($native.TimedOut) {
        Add-W05Check -Id 'driver-completed-in-time' -Ok $false -Detail ('driver exceeded ' + $TimeoutSeconds.ToString() + 's and was killed') -Checks $checks
      }
    }
  }

  # Independent verification of the published outputs.
  $outputsOk = $true
  $outputsPath = Join-Path $outFull 'output-digests.json'
  if (-not (Test-Path -LiteralPath $outputsPath)) {
    $outputsOk = $false
    Add-W05Check -Id 'output-digests-present' -Ok $false -Detail 'output-digests.json was not published' -Checks $checks
  }
  if (Test-Path -LiteralPath $outputsPath) {
    $outputDigests = Read-W05Json -Path $outputsPath
    $outputDigestRecords = @(Get-W05OutputDigestRecords -Manifest $outputDigests)
    $expectedOutputFiles = @('reconciliation-result.json', 'reconciliation-summary.txt', 'holding-level.tsv', 'disagreements.json')
    # The compatibility reader accepts the former algorithm/files object for historical readback,
    # but STEP2 is a producer path: new output must be the canonical published four-record array.
    $canonicalManifest = ($outputDigests -is [System.Array])
    $manifestShapeOk = $canonicalManifest -and ($outputDigestRecords.Count -eq $expectedOutputFiles.Count)
    foreach ($expectedName in $expectedOutputFiles) {
      $found = $false
      foreach ($record in $outputDigestRecords) { if ($record.File -ceq $expectedName) { $found = $true } }
      if (-not $found) { $manifestShapeOk = $false }
    }
    if (-not $manifestShapeOk) { $outputsOk = $false }
    Add-W05Check -Id 'output-digest-manifest-shape' -Ok $manifestShapeOk `
      -Detail ('canonical four-record array expected; records=' + $outputDigestRecords.Count.ToString() + '; top-level array=' + $canonicalManifest.ToString()) -Checks $checks
    foreach ($record in $outputDigestRecords) {
      $filePath = Join-Path $outFull $record.File
      $entryOk = $true
      if (-not (Test-Path -LiteralPath $filePath)) {
        $entryOk = $false
      }
      if (Test-Path -LiteralPath $filePath) {
        $actual = Get-W05Sha256 -Path $filePath
        $actualBytes = [long](Get-Item -LiteralPath $filePath).Length
        $entryOk = ($actual -ceq $record.Sha256) -and ($actualBytes -eq $record.Bytes)
      }
      if (-not $entryOk) { $outputsOk = $false }
      Add-W05Check -Id ('output-digest-' + $record.File) -Ok $entryOk `
        -Detail ('published output re-hash=' + $record.Sha256 + '; bytes=' + $record.Bytes.ToString()) -Checks $checks
    }
    Add-W05Check -Id 'output-digests-verified' -Ok $outputsOk -Detail ('verified ' + $outputDigestRecords.Count.ToString() + ' published outputs against SHA-256 and byte counts') -Checks $checks
  }

  $OK = $bundleOk -and ($driverExitCode -eq 0) -and $outputsOk
  $statusLabel = 'OK'
  if (-not $OK) { $statusLabel = 'FAILED-VALIDATION' }
}
catch {
  $statusLabel = 'FAILED-EXCEPTION'
  $errorText = $_.Exception.Message
  [void]$checks.Add([pscustomobject]@{ Id = 'unexpected-exception'; Ok = $false; Detail = $errorText })
}

$result = [pscustomobject]@{
  tool            = 'W05-STEP2-RUN-RECONCILIATION'
  result          = $statusLabel
  ok              = $OK
  bundleDir       = $BundleDir
  outDir          = $OutDir
  driverExitCode  = $driverExitCode
  checks          = @($checks)
  error           = $errorText
  note            = 'A driver exit of 1 is the driver refusing a bad input (nothing outside --out was written); exit 2 is an unreadable bundle. The bundle and terminal state are left exactly as they were.'
}
$reportPath = Join-Path $OutDir 'run-report.json'
if (Test-Path -LiteralPath $OutDir) {
  Set-Content -LiteralPath $reportPath -Value ((ConvertTo-Json -InputObject $result -Depth 6) + "`n") -Encoding UTF8
}
Write-Output $result
