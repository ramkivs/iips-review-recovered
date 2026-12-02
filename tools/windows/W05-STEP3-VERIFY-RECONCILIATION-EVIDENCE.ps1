<#
.SYNOPSIS
  W05 step 3 — verify the reconciliation evidence, independently, and against the published remote artifacts.

.DESCRIPTION
  Independently re-hashes the four primary reconciliation outputs, including their byte counts,
  against output-digests.json and cross-checks the holding-level and disagreement counts against
  the result envelope. The canonical digest manifest is the published four-record array; the
  former algorithm/files object is accepted as readback-only compatibility. All five producer
  outputs (four payloads plus the manifest) must be Git-blob identical to the published ref/path,
  which default to immutable commit 4640518c8f521680a3cbfcdd83d03d094449748e and
  docs/evidence/snapshot-to-live/W05/reconciliation. A semantic match cannot substitute for a
  raw-blob match, and the historical commit is never rewritten.

  Verification is read-only: nothing is modified, deleted or moved. Every native command runs
  with a bounded timeout and its exit code is inspected immediately.

.EXAMPLE
  # Defaults target the immutable publication specified by the W05 remediation.
  $r = .\W05-STEP3-VERIFY-RECONCILIATION-EVIDENCE.ps1 -RepoRoot C:\tmp\iips-review-recovered `
       -OutDir G:\IIPS-Evidence\snapshot-to-live\W05-STEP2-RECONCILIATION\W05-REV1-20261129 `
       -ExpectedRows 64
  $r.Result

  # The default PublishedRef and PublishedPath are respectively:
  # 4640518c8f521680a3cbfcdd83d03d094449748e
  # docs/evidence/snapshot-to-live/W05/reconciliation
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$RepoRoot,
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$OutDir,
  [ValidateRange(1, 100000)][int]$ExpectedRows = 64,
  [ValidateNotNullOrEmpty()][string]$PublishedRef = '4640518c8f521680a3cbfcdd83d03d094449748e',
  [ValidateNotNullOrEmpty()][string]$PublishedPath = 'docs/evidence/snapshot-to-live/W05/reconciliation',
  [ValidateRange(1, 86400)][int]$TimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'
$checks = New-Object System.Collections.ArrayList
$OK = $false
$statusLabel = 'FAILED-EXCEPTION'
$errorText = ''

try {
  Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force

  if (-not (Test-Path -LiteralPath $RepoRoot)) { throw ('RepoRoot not found: ' + $RepoRoot) }
  $repoFull = (Resolve-Path -LiteralPath $RepoRoot).Path
  if (-not (Test-Path -LiteralPath $OutDir)) { throw ('OutDir not found: ' + $OutDir) }
  $outFull = (Resolve-Path -LiteralPath $OutDir).Path

  # 1. Every primary output re-hashes to its canonical digest record, including byte count.
  #    The canonical producer writes the published four-record array; the reader also accepts the
  #    former algorithm/files object as readback-only compatibility.
  $outputsPath = Join-Path $outFull 'output-digests.json'
  if (-not (Test-Path -LiteralPath $outputsPath)) { throw ('output-digests.json not found in ' + $outFull) }
  $digestsOk = $true
  $outputDigests = Read-W05Json -Path $outputsPath
  $outputDigestRecords = @(Get-W05OutputDigestRecords -Manifest $outputDigests)
  $expectedOutputFiles = @('reconciliation-result.json', 'reconciliation-summary.txt', 'holding-level.tsv', 'disagreements.json')
  $manifestShapeOk = $outputDigestRecords.Count -eq $expectedOutputFiles.Count
  foreach ($expectedName in $expectedOutputFiles) {
    $found = $false
    foreach ($record in $outputDigestRecords) { if ($record.File -ceq $expectedName) { $found = $true } }
    if (-not $found) { $manifestShapeOk = $false }
  }
  if (-not $manifestShapeOk) { $digestsOk = $false }
  Add-W05Check -Id 'output-digest-manifest-shape' -Ok $manifestShapeOk `
    -Detail ('four primary outputs expected; records=' + $outputDigestRecords.Count.ToString()) -Checks $checks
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
    if (-not $entryOk) { $digestsOk = $false }
    Add-W05Check -Id ('output-digest-' + $record.File) -Ok $entryOk `
      -Detail ('actual SHA-256 and bytes independently verified; manifest SHA-256=' + $record.Sha256 + '; bytes=' + $record.Bytes.ToString()) -Checks $checks
  }

  # 2. Internal consistency: the holding-level table, the disagreement list and the summary all
  #    describe the same run.
  $resultPath = Join-Path $outFull 'reconciliation-result.json'
  if (-not (Test-Path -LiteralPath $resultPath)) { throw ('reconciliation-result.json not found in ' + $outFull) }
  $envelope = Read-W05Json -Path $resultPath
  $summaryValue = $envelope.result.summary
  $rowsSupplied = [int]$summaryValue.rowsSupplied
  Add-W05Check -Id 'rows-supplied-matches' -Ok ($rowsSupplied -eq $ExpectedRows) `
    -Detail ('the run covers ' + $rowsSupplied.ToString() + ' row(s); this verification expects ' + $ExpectedRows.ToString() + ' (the revision-1 census)') -Checks $checks

  $entriesValue = $envelope.result.entries
  $entryCount = 0
  foreach ($entry in $entriesValue) { $entryCount = $entryCount + 1 }
  Add-W05Check -Id 'entry-count-matches-rows' -Ok ($entryCount -eq $rowsSupplied) `
    -Detail ($entryCount.ToString() + ' holding-level entries for ' + $rowsSupplied.ToString() + ' supplied row(s)') -Checks $checks

  $tsvPath = Join-Path $outFull 'holding-level.tsv'
  $tsvLines = @(Get-Content -LiteralPath $tsvPath)
  Add-W05Check -Id 'tsv-row-count' -Ok (($tsvLines.Count - 1) -eq $rowsSupplied) `
    -Detail (($tsvLines.Count - 1).ToString() + ' data line(s) in holding-level.tsv (plus header)') -Checks $checks

  $disagreementsPath = Join-Path $outFull 'disagreements.json'
  $disagreements = Read-W05Json -Path $disagreementsPath
  $disagreementEntries = @(ConvertTo-W05JsonArray -Value $disagreements.entries)
  $declaredCount = [int]$disagreements.count
  Add-W05Check -Id 'disagreement-count-consistent' -Ok ($declaredCount -eq $disagreementEntries.Count) `
    -Detail ($declaredCount.ToString() + ' declared vs ' + $disagreementEntries.Count.ToString() + ' itemised disagreement(s)') -Checks $checks
  $zeroDisagreementsOk = ($declaredCount -eq 0) -and ($disagreementEntries.Count -eq 0)
  Add-W05Check -Id 'zero-disagreements' -Ok $zeroDisagreementsOk `
    -Detail ('expected zero; declared=' + $declaredCount.ToString() + '; itemised=' + $disagreementEntries.Count.ToString()) -Checks $checks
  foreach ($entry in $disagreementEntries) {
    Add-W05Check -Id ('disagreement-' + ('{0}' -f $entry.holdingId)) -Ok $true `
      -Detail ('disclosed: ' + ('{0}' -f $entry.holdingId) + ' ' + ('{0}' -f $entry.identityAgreement.state)) -Checks $checks
  }

  # 3. Published remote artifacts: fetch the immutable ref and require exact Git-blob identity
  #    for the four payloads and canonical output-digests.json manifest. Semantic equality is not
  #    promoted to a blob match. disagreements-reviewed.json is a separate review artifact and is
  #    deliberately not included in this five-file producer-output comparison.
  $remoteOk = $true
  if ($PublishedRef -ne '' -and $PublishedPath -ne '') {
    $fetch = Invoke-W05Native -FilePath 'git' -ArgumentList @('-C', $repoFull, 'fetch', 'origin') -WorkingDirectory $repoFull -TimeoutSeconds $TimeoutSeconds
    Add-W05Check -Id 'git-fetch-exit-code' -Ok (-not $fetch.TimedOut -and $fetch.ExitCode -eq 0) `
      -Detail ('git fetch origin exit code ' + $fetch.ExitCode.ToString()) -Checks $checks
    if ($fetch.TimedOut -or $fetch.ExitCode -ne 0) { $remoteOk = $false }
    foreach ($name in @('reconciliation-result.json', 'reconciliation-summary.txt', 'holding-level.tsv', 'disagreements.json', 'output-digests.json')) {
      $localPath = Join-Path $outFull $name
      $remoteSpec = $PublishedRef + ':' + $PublishedPath + '/' + $name
      $remoteBlob = Invoke-W05Native -FilePath 'git' -ArgumentList @('-C', $repoFull, 'rev-parse', $remoteSpec) -WorkingDirectory $repoFull -TimeoutSeconds $TimeoutSeconds
      $remoteHash = ''
      if (-not $remoteBlob.TimedOut -and $remoteBlob.ExitCode -eq 0) {
        $remoteHash = ('{0}' -f $remoteBlob.StdOut).Trim()
      }
      $localHash = ''
      if (Test-Path -LiteralPath $localPath) {
        $localBlob = Invoke-W05Native -FilePath 'git' -ArgumentList @('-C', $repoFull, 'hash-object', $localPath) -WorkingDirectory $repoFull -TimeoutSeconds $TimeoutSeconds
        if (-not $localBlob.TimedOut -and $localBlob.ExitCode -eq 0) {
          $localHash = ('{0}' -f $localBlob.StdOut).Trim()
        }
      }
      $entryOk = ($remoteHash -ne '') -and ($remoteHash -ceq $localHash)
      $detail = 'remote ' + $remoteSpec + ' blob ' + $remoteHash + '; local evidence blob ' + $localHash
      if (-not $entryOk) { $remoteOk = $false }
      Add-W05Check -Id ('published-' + $name) -Ok $entryOk -Detail $detail -Checks $checks
    }
    Add-W05Check -Id 'published-artifacts-verified' -Ok $remoteOk `
      -Detail 'all five producer outputs (four payloads and output-digests.json) are Git-blob identical' -Checks $checks
  }

  $OK = $digestsOk -and ($rowsSupplied -eq $ExpectedRows) -and ($entryCount -eq $rowsSupplied) -and (($tsvLines.Count - 1) -eq $rowsSupplied) -and ($declaredCount -eq $disagreementEntries.Count) -and $zeroDisagreementsOk -and $remoteOk
  $statusLabel = 'OK'
  if (-not $OK) { $statusLabel = 'FAILED-VALIDATION' }
}
catch {
  $statusLabel = 'FAILED-EXCEPTION'
  $errorText = $_.Exception.Message
  [void]$checks.Add([pscustomobject]@{ Id = 'unexpected-exception'; Ok = $false; Detail = $errorText })
}

$result = [pscustomobject]@{
  tool         = 'W05-STEP3-VERIFY-RECONCILIATION-EVIDENCE'
  result       = $statusLabel
  ok           = $OK
  outDir       = $OutDir
  publishedRef = $PublishedRef
  checks       = @($checks)
  error        = $errorText
  note         = 'Read-only verification. Four primary output files and the canonical four-record output-digests.json manifest require exact Git-blob equality. The prior algorithm/files object is readback-only compatibility. disagreements-reviewed.json remains separate operator evidence; this five-output check does not treat a historical file or stub as a completed manual review.'
}
Write-Output $result
