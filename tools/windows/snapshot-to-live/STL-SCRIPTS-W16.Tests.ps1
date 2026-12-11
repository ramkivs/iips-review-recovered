<#
.SYNOPSIS
  Pester 5 contract + functional tests for the STL W16 workstream script (11-w16-lineage-readback.ps1)
  and the STL-HELPERS.psm1 W16 report validator (Test-StlW16LineageReport).

.DESCRIPTION
  Run on the Windows host (Windows PowerShell 5.1 + Pester 5.x), next to STL-SCRIPTS.Tests.ps1:

    Invoke-Pester .\STL-SCRIPTS-W16.Tests.ps1

  Static contract tests are derived from the actual 11-w16-lineage-readback.ps1 source; the
  functional tests dot-source the sibling STL-HELPERS.psm1 (Remove-Module then full-path import,
  same discipline as STL-SCRIPTS.Tests.ps1) and exercise:
    - ConvertTo-StlJsonArray under empty / singleton / multi-item inputs (PS 5.1 pipeline-unroll regression)
    - Test-StlW16LineageReport pair consistency (identical digests -> UNCHANGED; missing/invalid -> INCOMPARABLE)
    - Test-StlW16LineageReport staleness semantics (recorded verdict verbatim and distinct from read-time status; UNKNOWN preserved)
    - Test-StlW16LineageReport attribution semantics (evaluation time, runner SHA-256, PowerShell version, per-input hash, execution-package traceability)

  This file is a Pester TEST file (*.Tests.ps1): package discovery in STL-SCRIPTS.Tests.ps1 classifies
  every *.Tests.ps1 as NON-EXECUTABLE. The fixtures under test are constructed in-memory via
  ConvertFrom-Json/[pscustomobject]; no network, no live API, no host paths are touched.

  Null-handling contract (Pester 5.7.1 / PS 5.1): every pipeline stage filters nulls with
  `Where-Object { $null -ne $_ }` before any member access, so blank lines cannot throw.
#>

Describe 'STL W16 - 11-w16-lineage-readback.ps1 + Test-StlW16LineageReport (static + functional)' {

  BeforeAll {
    Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ } | Remove-Module -Force -ErrorAction SilentlyContinue
    $script:StlModule = Import-Module -Name (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force -PassThru -DisableNameChecking
    $script:W16 = Join-Path $PSScriptRoot '11-w16-lineage-readback.ps1'
    $script:HelpersPath = Join-Path $PSScriptRoot 'STL-HELPERS.psm1'
    $script:ShaA = ('a' * 64)
    $script:ShaB = ('b' * 64)
    $script:ShaC = ('c' * 64)

    $script:NewAttributionInputs = {
      param([int]$W06Count)
      $list = New-Object System.Collections.Generic.List[object]
      $list.Add([pscustomobject]@{ role = 'capture-exact'; path = 'G:\IIPS-Evidence\snapshot-to-live\02-W03\STL-02-W03-20261202T090000Z\output\exact-owner-bound-portfolio-capture.json'; sha256 = $script:ShaA; bytes = 111; exists = $true; executionPackage = 'G:/IIPS-Evidence/snapshot-to-live/02-W03/STL-02-W03-20261202T090000Z'; executionId = 'STL-02-W03-20261202T090000Z' })
      $list.Add([pscustomobject]@{ role = 'w13-report'; path = 'G:\IIPS-Evidence\snapshot-to-live\08-W13\STL-08-W13-20261202T093000Z\output\w13-valuation-report.json'; sha256 = $script:ShaB; bytes = 222; exists = $true; executionPackage = 'G:/IIPS-Evidence/snapshot-to-live/08-W13/STL-08-W13-20261202T093000Z'; executionId = 'STL-08-W13-20261202T093000Z' })
      for ($i = 1; $i -le $W06Count; $i++) {
        $list.Add([pscustomobject]@{ role = ('w06-freshness:holding-' + $i); path = ('G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261202T091000Z\output\observations\holding-' + $i + '\freshness-response.json'); sha256 = $script:ShaC; bytes = 333; exists = $true; executionPackage = 'G:/IIPS-Evidence/snapshot-to-live/04-W06/STL-04-W06-20261202T091000Z'; executionId = 'STL-04-W06-20261202T091000Z' })
      }
      Write-Output $list
    }

    $script:NewReport = {
      param($Pairs, $Staleness, [int]$W06Count = 0, [string]$RunnerSha256 = $script:ShaA, [string]$EvaluationTimeUtc = '2026-12-02T12:00:00.000Z', [bool]$IncludePowerShell = $true, [bool]$IncludeRunner = $true, [object[]]$Inputs = $null, [object[]]$UnreadableInputs = @(), [object[]]$MissingRequired = @())
      $inputList = $Inputs
      if ($null -eq $inputList) { $inputList = & $script:NewAttributionInputs $W06Count }
      $runner = $null
      if ($IncludeRunner) { $runner = [pscustomobject]@{ path = 'C:\tmp\iips-review-recovered\tools\windows\snapshot-to-live\stl-host-verify.ts'; sha256 = $RunnerSha256; bytes = 12345; exists = $true } }
      $powershell = $null
      if ($IncludePowerShell) { $powershell = [pscustomobject]@{ version = '5.1.19041.3803'; edition = 'Desktop' } }
      Write-Output ([pscustomobject]@{
        schema = 'iips.w16.provenance-envelope/v1'
        evaluationTimeUtc = $EvaluationTimeUtc
        runner = $runner
        powershell = $powershell
        inputs = @($inputList)
        missingRequired = @($MissingRequired)
        absentOptionals = @('w11-report', 'reports-artifacts', 'w09-cycle-pair')
        unreadableInputs = @($UnreadableInputs)
        envelopes = [pscustomobject]@{ W09_CAPTURE = [pscustomobject]@{ producer = 'W09_CAPTURE' }; W13_VALUATION = [pscustomobject]@{ producer = 'W13_VALUATION' } }
        pairs = @($Pairs)
        staleness = @($Staleness)
      })
    }

    $script:NewPair = {
      param([string]$Classification, [bool]$DigestAPresent = $true, [bool]$DigestBPresent = $true, [bool]$ContentDigestsEqual = $true)
      Write-Output ([pscustomobject]@{
        pair = 'W09 capture cycle A vs cycle B'
        sourceFiles = [pscustomobject]@{ a = 'G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261202T092000Z\output\read-cycles\cycle-0\detail.json'; b = 'G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261202T092000Z\output\read-cycles\cycle-1\detail.json' }
        inputs = [pscustomobject]@{ digestAPresent = $DigestAPresent; digestBPresent = $DigestBPresent; contentDigestsEqual = $ContentDigestsEqual; positionDelta = 0; revisionA = 4; revisionB = 4; holdingsA = 2; holdingsB = 2; portfolioIdsConsistent = $true; createdAtBasis = 'portfolio.lastUpdated' }
        assessment = [pscustomobject]@{ classification = $Classification; reasons = @('test vector'); delta = 'NONE' }
      })
    }

    $script:NewStalenessOk = {
      param([string]$RecordedVerdict, [string]$Classification, [string]$ReadTimeStatus, [string]$TimestampEvidence = 'VALID', $AsOf = '2026-12-02T11:58:00.000Z', $ThresholdSeconds = 900)
      $readTime = $null
      if ($ReadTimeStatus -ne 'UNKNOWN') { $readTime = [pscustomobject]@{ evaluationTimeUtc = '2026-12-02T12:00:00.000Z'; basis = 'test vector'; validatedTimestamp = $AsOf; ageSecondsAtRead = 120; insufficientEvidenceReason = $null } }
      if ($ReadTimeStatus -eq 'UNKNOWN') { $readTime = [pscustomobject]@{ evaluationTimeUtc = '2026-12-02T12:00:00.000Z'; basis = 'insufficient validated timestamp evidence - read-time status stays UNKNOWN'; validatedTimestamp = $null; ageSecondsAtRead = $null; insufficientEvidenceReason = 'TIMESTAMP_EVIDENCE_NOT_VALID' } }
      Write-Output ([pscustomobject]@{
        rowDir = 'holding-1'
        sourceFile = 'G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261202T091000Z\output\observations\holding-1\freshness-response.json'
        kind = 'ok'
        recorded = [pscustomobject]@{ verdict = $RecordedVerdict; asOf = $AsOf; receivedAt = $AsOf; evaluatedAt = '2026-12-02T11:58:02.000Z'; observationEvaluatedAt = $null; ageSeconds = 120; thresholdSeconds = $ThresholdSeconds; timestampEvidence = $TimestampEvidence; cacheState = 'CURRENT'; domain = 'D01_QUOTES'; eligibleForUse = $true }
        readTime = $readTime
        assessment = [pscustomobject]@{ recordedVerdict = $RecordedVerdict; readTimeStatus = $ReadTimeStatus; ageSeconds = $(if ($ReadTimeStatus -eq 'UNKNOWN') { $null } else { 120 }); thresholdSeconds = $ThresholdSeconds; classification = $Classification }
        error = $null
      })
    }
  }

  It 'W16-1: the W16 script parses with ZERO errors via the real PowerShell parser' {
    Test-Path -LiteralPath $script:W16 | Should -Be $true
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($script:W16, [ref]$tokens, [ref]$errors)
    @($errors | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because (@($errors | Where-Object { $null -ne $_ } | ForEach-Object { $_.Message }) -join ' | ')
  }

  It 'W16-2: parameter contract - [CmdletBinding()] plus EvidenceRoot/IrrRoot/IpdRoot/TimeoutSeconds with the established defaults' {
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W16 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match '(?m)^\[CmdletBinding\(\)\]'
    foreach ($p in @('EvidenceRoot', 'IrrRoot', 'IpdRoot', 'TimeoutSeconds')) {
      $text | Should -Match ('\$' + $p + '\b') -Because ('W16 parameter -' + $p + ' must exist')
    }
    $text | Should -Match 'EvidenceRoot = ''G:\\IIPS-Evidence'''
    $text | Should -Match 'IrrRoot = ''C:\\tmp\\iips-review-recovered'''
    $text | Should -Match 'IpdRoot = ''H:\\IIPS\\iips-production-market-data'''
    $text | Should -Match 'TimeoutSeconds = 600'
  }

  It 'W16-3: imports STL-HELPERS.psm1 via a literal $PSScriptRoot reference; STL-HELPERS exports Test-StlW16LineageReport' {
    $lines = @(Get-Content -LiteralPath $script:W16 | Where-Object { $null -ne $_ })
    $text = ($lines -join [Environment]::NewLine)
    $text | Should -Match 'Import-Module \(Join-Path \$PSScriptRoot ''STL-HELPERS\.psm1''\)'
    $lines[$lines.Count - 1] | Should -Match 'Terminal stays open \(-NoExit\)'
    $script:StlModule.ExportedCommands.Keys | Should -Contain 'Test-StlW16LineageReport'
  }

  It 'W16-4: runner invocation contract - --mode w16 with powershell version/edition forwarded; New-StlExecution/Complete-StlExecution envelope' {
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W16 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'tools/windows/snapshot-to-live/stl-host-verify\.ts'
    $text | Should -Match "'--mode', 'w16'"
    foreach ($flag in @('--capture-exact', '--observations-dir', '--w13-report', '--out', '--powershell-version', '--powershell-edition', '--cycle-a', '--cycle-b', '--w11-report', '--reports-artifacts')) {
      $text | Should -Match ([regex]::Escape($flag)) -Because ('runner flag ' + $flag + ' must be forwarded')
    }
    $text | Should -Match 'New-StlExecution -Seq ''11'' -Workstream ''W16'''
    $text | Should -Match 'Complete-StlExecution -Context \$ctx -Result \$result'
    $text | Should -Match '\$PSVersionTable\.PSVersion'
  }

  It 'W16-5: the script emits the strengthened check ids (envelopes-present, pair-classified, staleness-verbatim, inputs-attribution)' {
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W16 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $ids = @([regex]::Matches($text, 'Add-StlCheck -Id ''([^'']+)''') | Where-Object { $null -ne $_ } | ForEach-Object { $_.Groups[1].Value })
    foreach ($id in @('inputs-present', 'w16-runner-exit-0', 'envelopes-present', 'pair-classified', 'staleness-verbatim', 'inputs-attribution')) {
      $ids | Should -Contain $id -Because ('W16 check id ' + $id + ' must be emitted by the script')
    }
    $text | Should -Match 'Test-StlW16LineageReport -Report \$rep -CyclePairSupplied'
  }

  It 'W16-6: RESULT vocabulary - literal $result assignments are only PASS/FAIL/BLOCKED/INCONCLUSIVE; never SKIPPED-BLOCKED-UPSTREAM' {
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W16 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Not -Match 'SKIPPED-BLOCKED-UPSTREAM'
    $assigned = @([regex]::Matches($text, '\$result = ''([A-Z-]+)''') | Where-Object { $null -ne $_ } | ForEach-Object { $_.Groups[1].Value })
    @($assigned | Where-Object { $null -ne $_ }).Count | Should -BeGreaterThan 0
    foreach ($v in @($assigned | Where-Object { $null -ne $_ })) {
      @('PASS', 'FAIL', 'BLOCKED', 'INCONCLUSIVE') | Should -Contain $v
    }
    $text | Should -Match 'Test-StlW16LineageReport'
  }

  It 'W16-7: ConvertTo-StlJsonArray returns a REAL array for null, empty JSON array, singleton and multi-item inputs (PS 5.1 pipeline-unroll regression)' {
    $nullResult = ConvertTo-StlJsonArray -Value $null
    $nullResult -is [System.Array] | Should -Be $true
    $nullResult.Count | Should -Be 0

    $emptyJson = ConvertFrom-Json -InputObject '[]'
    $emptyResult = ConvertTo-StlJsonArray -Value $emptyJson
    $emptyResult -is [System.Array] | Should -Be $true
    $emptyResult.Count | Should -Be 0

    $singletonObject = ConvertTo-StlJsonArray -Value ([pscustomobject]@{ a = 1 })
    $singletonObject -is [System.Array] | Should -Be $true
    $singletonObject.Count | Should -Be 1
    $singletonObject[0].a | Should -Be 1

    $singletonJson = ConvertFrom-Json -InputObject '[{"a":1}]'
    $singletonJsonResult = ConvertTo-StlJsonArray -Value $singletonJson
    $singletonJsonResult -is [System.Array] | Should -Be $true
    $singletonJsonResult.Count | Should -Be 1
    $singletonJsonResult[0].a | Should -Be 1

    $multiJson = ConvertFrom-Json -InputObject '[{"a":1},{"a":2},{"a":3}]'
    $multiResult = ConvertTo-StlJsonArray -Value $multiJson
    $multiResult -is [System.Array] | Should -Be $true
    $multiResult.Count | Should -Be 3
    $seen = 0
    foreach ($item in $multiResult) { $seen = $seen + 1 }
    $seen | Should -Be 3
  }

  It 'W16-8: pair classification must reflect the actual comparison result (singleton, empty, multi-item arrays)' {
    $pair = & $script:NewPair 'UNCHANGED' -DigestAPresent $true -DigestBPresent $true -ContentDigestsEqual $true
    $singleton = & $script:NewReport -Pairs @($pair) -Staleness @() -W06Count 0
    $r = Test-StlW16LineageReport -Report $singleton -CyclePairSupplied $true
    $r.PairOk | Should -Be $true -Because ($r.PairDetail)

    $noPairsCycleSupplied = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0
    $r = Test-StlW16LineageReport -Report $noPairsCycleSupplied -CyclePairSupplied $true
    $r.PairOk | Should -Be $false

    $noPairsNoCycle = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0
    $r = Test-StlW16LineageReport -Report $noPairsNoCycle -CyclePairSupplied $false
    $r.PairOk | Should -Be $true

    $contradictory = & $script:NewPair 'INCOMPARABLE' -DigestAPresent $true -DigestBPresent $true -ContentDigestsEqual $true
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($contradictory) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $false

    $missingVsUnchanged = & $script:NewPair 'UNCHANGED' -DigestAPresent $false -DigestBPresent $true -ContentDigestsEqual $false
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($missingVsUnchanged) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $false

    $missingIncomparable = & $script:NewPair 'INCOMPARABLE' -DigestAPresent $false -DigestBPresent $false -ContentDigestsEqual $false
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($missingIncomparable) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $true -Because ($r.PairDetail)

    $p1 = & $script:NewPair 'UNCHANGED' $true $true $true
    $p2 = & $script:NewPair 'SAME_REVISION_CONTENT_CHANGED' $true $true $false
    $p3 = & $script:NewPair 'SUCCESSIVE_REVISION' $true $true $false
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($p1, $p2, $p3) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $true -Because ($r.PairDetail)

    $pBad = & $script:NewPair 'OUTPUT_CHANGED' $true $true $true
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($p1, $p2, $pBad) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $false

    $pUnknown = & $script:NewPair 'NOT_A_CLASSIFICATION' $true $true $true
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @($pUnknown) -Staleness @()) -CyclePairSupplied $true
    $r.PairOk | Should -Be $false

    # singleton pair carried as a real single object (not wrapped in an array) must also work
    $singleReport = [pscustomobject]@{
      schema = 'iips.w16.provenance-envelope/v1'
      evaluationTimeUtc = '2026-12-02T12:00:00.000Z'
      runner = [pscustomobject]@{ path = 'C:\tmp\iips-review-recovered\tools\windows\snapshot-to-live\stl-host-verify.ts'; sha256 = $script:ShaA; bytes = 1; exists = $true }
      powershell = [pscustomobject]@{ version = '5.1.19041.3803'; edition = 'Desktop' }
      inputs = & $script:NewAttributionInputs 0
      missingRequired = @()
      absentOptionals = @()
      unreadableInputs = @()
      envelopes = [pscustomobject]@{}
      pairs = $pair
      staleness = @()
    }
    $r = Test-StlW16LineageReport -Report $singleReport -CyclePairSupplied $true
    $r.PairOk | Should -Be $true -Because ($r.PairDetail)
  }

  It 'W16-9: staleness preserves the producer verdict verbatim and distinguishes it from read-time status' {
    $unknownRecorded = & $script:NewStalenessOk 'UNKNOWN' 'UNKNOWN' 'UNKNOWN' 'NOT_AVAILABLE' $null 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($unknownRecorded) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $unknownAsStale = & $script:NewStalenessOk 'UNKNOWN' 'STALE' 'UNKNOWN' 'NOT_AVAILABLE' $null 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($unknownAsStale) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $false

    $goodFresh = & $script:NewStalenessOk 'GOOD' 'LIVE' 'FRESH' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($goodFresh) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $goodUnvalidatedButFresh = & $script:NewStalenessOk 'GOOD' 'LIVE' 'FRESH' 'INVALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($goodUnvalidatedButFresh) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $false

    $goodValidButUnknown = & $script:NewStalenessOk 'GOOD' 'LIVE' 'UNKNOWN' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($goodValidButUnknown) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $staleVerdictFreshRead = & $script:NewStalenessOk 'STALE' 'STALE' 'FRESH' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($staleVerdictFreshRead) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $goodVerdictStaleRead = & $script:NewStalenessOk 'GOOD' 'LIVE' 'STALE' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($goodVerdictStaleRead) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $errorEntry = [pscustomobject]@{
      rowDir = 'holding-2'
      sourceFile = 'G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261202T091000Z\output\observations\holding-2\freshness-response.json'
      kind = 'error'
      recorded = $null
      readTime = $null
      assessment = [pscustomobject]@{ recordedVerdict = $null; readTimeStatus = 'UNKNOWN'; ageSeconds = $null; thresholdSeconds = $null; classification = 'UNKNOWN' }
      error = [pscustomobject]@{ code = 'CAPTURED_FRESHNESS_ERROR'; message = 'probe' }
    }
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($errorEntry) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $errorAsStale = [pscustomobject]@{
      rowDir = 'holding-2'
      sourceFile = 'G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261202T091000Z\output\observations\holding-2\freshness-response.json'
      kind = 'error'
      recorded = $null
      readTime = $null
      assessment = [pscustomobject]@{ recordedVerdict = $null; readTimeStatus = 'UNKNOWN'; ageSeconds = $null; thresholdSeconds = $null; classification = 'STALE' }
      error = [pscustomobject]@{ code = 'CAPTURED_FRESHNESS_ERROR'; message = 'probe' }
    }
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($errorAsStale) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $false

    $missingTimingUnknown = & $script:NewStalenessOk 'GOOD' 'LIVE' 'UNKNOWN' 'VALID' $null 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($missingTimingUnknown) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $true -Because ($r.StalenessDetail)

    $computedWithoutEvaluationTime = [pscustomobject]@{
      rowDir = 'holding-3'
      sourceFile = 'G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261202T091000Z\output\observations\holding-3\freshness-response.json'
      kind = 'ok'
      recorded = [pscustomobject]@{ verdict = 'GOOD'; asOf = '2026-12-02T11:58:00.000Z'; receivedAt = '2026-12-02T11:58:01.000Z'; evaluatedAt = '2026-12-02T11:58:02.000Z'; observationEvaluatedAt = $null; ageSeconds = 120; thresholdSeconds = 900; timestampEvidence = 'VALID'; cacheState = 'CURRENT'; domain = 'D01_QUOTES'; eligibleForUse = $true }
      readTime = $null
      assessment = [pscustomobject]@{ recordedVerdict = 'GOOD'; readTimeStatus = 'FRESH'; ageSeconds = 120; thresholdSeconds = 900; classification = 'LIVE' }
      error = $null
    }
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($computedWithoutEvaluationTime) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $false

    $mismatchedVerdict = & $script:NewStalenessOk 'STALE' 'LIVE' 'FRESH' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @($mismatchedVerdict) -W06Count 1) -CyclePairSupplied $false
    $r.StalenessOk | Should -Be $false
  }

  It 'W16-10: attribution - evaluation time, runner SHA-256, PowerShell version and per-input hashes are required' {
    $good = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0
    $r = Test-StlW16LineageReport -Report $good -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $true -Because ($r.AttributionDetail)

    $noEvalTime = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0 -EvaluationTimeUtc ''
    $r = Test-StlW16LineageReport -Report $noEvalTime -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false

    $badRunner = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0 -RunnerSha256 'd34dbeef'
    $r = Test-StlW16LineageReport -Report $badRunner -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false

    $noPowerShell = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0 -IncludePowerShell $false
    $r = Test-StlW16LineageReport -Report $noPowerShell -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false

    $noRunner = & $script:NewReport -Pairs @() -Staleness @() -W06Count 0 -IncludeRunner $false
    $r = Test-StlW16LineageReport -Report $noRunner -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false

    $wrongRole = & $script:NewAttributionInputs 0 | Where-Object { $_.role -ne 'capture-exact' }
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @() -Inputs @($wrongRole)) -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false
  }

  It 'W16-11: attribution - every consumed freshness file must be attributed; cycle roles required when cycles are supplied' {
    $oneStale = & $script:NewStalenessOk 'GOOD' 'LIVE' 'FRESH' 'VALID' '2026-12-02T11:58:00.000Z' 900
    $matching = & $script:NewReport -Pairs @() -Staleness @($oneStale) -W06Count 1
    $r = Test-StlW16LineageReport -Report $matching -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $true -Because ($r.AttributionDetail)

    $short = & $script:NewReport -Pairs @() -Staleness @($oneStale) -W06Count 2
    $r = Test-StlW16LineageReport -Report $short -CyclePairSupplied $false
    # 2 w06-freshness inputs attributed but only 1 staleness entry recorded: mismatch fails (1 staleness entry vs 2 attributed inputs)
    $r.AttributionOk | Should -Be $false

    $cyclePair = & $script:NewPair 'UNCHANGED' $true $true $true
    $cycleInputs = @(& $script:NewAttributionInputs 0)
    $cycleInputs += [pscustomobject]@{ role = 'w09-cycle-a'; path = 'G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261202T092000Z\output\read-cycles\cycle-0\detail.json'; sha256 = $script:ShaA; bytes = 10; exists = $true; executionPackage = 'G:/IIPS-Evidence/snapshot-to-live/06-W09/STL-06-W09-20261202T092000Z'; executionId = 'STL-06-W09-20261202T092000Z' }
    $missingB = & $script:NewReport -Pairs @($cyclePair) -Staleness @() -W06Count 0 -Inputs $cycleInputs
    $r = Test-StlW16LineageReport -Report $missingB -CyclePairSupplied $true
    $r.AttributionOk | Should -Be $false

    $cycleInputs += [pscustomobject]@{ role = 'w09-cycle-b'; path = 'G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261202T092000Z\output\read-cycles\cycle-1\detail.json'; sha256 = $script:ShaA; bytes = 10; exists = $true; executionPackage = 'G:/IIPS-Evidence/snapshot-to-live/06-W09/STL-06-W09-20261202T092000Z'; executionId = 'STL-06-W09-20261202T092000Z' }
    $both = & $script:NewReport -Pairs @($cyclePair) -Staleness @() -W06Count 0 -Inputs $cycleInputs
    $r = Test-StlW16LineageReport -Report $both -CyclePairSupplied $true
    $r.AttributionOk | Should -Be $true -Because ($r.AttributionDetail)

    $untraceable = @(& $script:NewAttributionInputs 0)
    $untraceable[0] = [pscustomobject]@{ role = 'capture-exact'; path = 'G:\IIPS-Evidence\snapshot-to-live\02-W03\STL-02-W03-20261202T090000Z\output\exact.json'; sha256 = $script:ShaA; bytes = 111; exists = $true; executionPackage = $null; executionId = $null }
    $r = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @() -Inputs $untraceable) -CyclePairSupplied $false
    $r.AttributionOk | Should -Be $false
  }

  It 'W16-12: STL-HELPERS.psm1 regression guard - ConvertTo-StlJsonArray uses -NoEnumerate; W16 helper present; no forbidden line starts' {
    $helperText = ''
    foreach ($l in @(Get-Content -LiteralPath $script:HelpersPath | Where-Object { $null -ne $_ })) { $helperText = $helperText + $l + [Environment]::NewLine }
    $helperText | Should -Match 'Write-Output -NoEnumerate'
    $helperText | Should -Match 'function Test-StlW16LineageReport'
    $bad = @((Get-Content -LiteralPath $script:HelpersPath | Where-Object { $null -ne $_ }) | Where-Object { ([string]$_).TrimStart() -match '^(else|elseif|finally|switch|exit)\b' })
    @($bad | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because ($bad -join ' | ')
  }

  It 'W16-13: safety - the W16 SCRIPT has zero Stop-Process command invocations (AST); this file is *.Tests.ps1 and excluded from executable scans' {
    $tokens = $null
    $errors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($script:W16, [ref]$tokens, [ref]$errors)
    $stops = @($ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.CommandAst] -and $node.GetCommandName() -eq 'Stop-Process' }, $true))
    @($stops | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because 'the executable W16 script must never stop foreign processes'
    $PSCommandPath | Should -Match 'STL-SCRIPTS-W16\.Tests\.ps1$'
    $PSCommandPath | Should -Match '\.Tests\.ps1$'
  }

  It 'W16-14: no script assigns a READ-ONLY PowerShell automatic variable (case-insensitive)' {
    # 2026-12-11: STL-11-W16-20261211T051805Z FAILed with
    #   SessionStateUnauthorizedAccessException / VariableNotWritable / "Cannot overwrite variable PSEdition"
    # The script did '$psEdition = ... $PSVersionTable.PSEdition'. PowerShell automatic variables are
    # case-INSENSITIVE, so '$psEdition' IS the read-only '$PSEdition'. The exception landed in the catch
    # block BEFORE any check was added, so the package recorded FailedChecks {} and Result FAIL - the
    # failure named itself only in diagnostics.
    #
    # Two siblings of the same class were found by the same scan and fixed in the same change:
    #   STL-HELPERS.psm1 census: '$pid' (read-only $PID) - would have aborted any caller of the helper
    #   06-w09-readpath-verify.ps1: '$matches' - assignable, so it did NOT throw; the -match in the loop
    #     silently overwrote the counter and the revision check drifted. Silent is worse than loud.
    #
    # $ErrorActionPreference / $ProgressPreference / $OutputEncoding / $Matches are deliberately NOT
    # listed: they are assignable by design and are used correctly across the repository.
    $readOnly = @(
      'PID', 'PSEdition', 'HOME', 'PWD', 'Host', 'Input', 'This', 'Args', 'Error',
      'MyInvocation', 'StackTrace', 'ShellId', 'ExecutionContext', 'PSHOME',
      'PSUICulture', 'PSVersionTable', 'PSCommandPath', 'PSScriptRoot', 'LASTEXITCODE'
    )
    $offenders = New-Object System.Collections.Generic.List[string]
    $scanned = 0
    foreach ($f in @(Get-ChildItem -LiteralPath $PSScriptRoot -File | Where-Object { $null -ne $_ -and ($_.Extension -eq '.ps1' -or $_.Extension -eq '.psm1') })) {
      $scanned = $scanned + 1
      $lineNo = 0
      foreach ($line in @(Get-Content -LiteralPath $f.FullName)) {
        $lineNo = $lineNo + 1
        if ($null -eq $line) { continue }
        if ($line.TrimStart().StartsWith('#')) { continue }
        foreach ($auto in $readOnly) {
          # assignment only: $name = / $name += / $name -=  (never ==, never a comparison)
          $pattern = '(?<![\w$])\$' + [regex]::Escape($auto) + '\s*(\+|-|\*)?=(?!=)'
          if ($line -match $pattern) {
            $offenders.Add(($f.Name + ':' + $lineNo + ' assigns $' + $auto + ' (read-only automatic variable)'))
          }
        }
      }
    }
    $scanned | Should -BeGreaterThan 0 -Because 'the scan must actually read the script set'
    ($offenders -join [Environment]::NewLine) | Should -Be '' -Because 'assigning a read-only automatic variable throws before any check can record it'
  }

  It 'W16-15: a selected-but-UNUSABLE input fails the report even when every other leg is green' {
    # STL-11-W16-20261211T052729Z reported PASS with unreadableInputs=1 and envelopes
    # W09_CAPTURE, W13_VALUATION, W15_REPORTS - no W11_EXECUTION even though 'inputs-present'
    # recorded w11=True. The runner had honestly written the W11 leg into unreadableInputs as
    # "no execution report object with a schema"; Test-StlW16LineageReport never read the field,
    # and 'envelopes-present' only required two envelopes. Nothing connected the two facts.
    $clean = & $script:NewReport -Pairs @() -Staleness @()
    $rClean = Test-StlW16LineageReport -Report $clean -CyclePairSupplied $false
    $rClean.InputIntegrityOk | Should -Be $true -Because ('a report with nothing unreadable must pass: ' + $rClean.InputIntegrityDetail)

    $unreadable = [pscustomobject]@{ role = 'w11-report'; path = 'G:\IIPS-Evidence\snapshot-to-live\09-W11\STL-09-W11-20261211T051500Z\output\w11-execution-report.json'; reason = 'no execution report object with a schema (recorded absent, never fabricated)' }
    $rBad = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @() -UnreadableInputs @($unreadable)) -CyclePairSupplied $false
    $rBad.InputIntegrityOk | Should -Be $false -Because 'the input the step selected could not be used; the producer being present is not the same as the report being readable'
    ($rBad.InputIntegrityProblems -join ' ') | Should -Match 'w11-report'
    ($rBad.InputIntegrityProblems -join ' ') | Should -Match 'could not be used'

    $missing = & $script:NewReport -Pairs @() -Staleness @() -MissingRequired @('w13-report')
    $rMissing = Test-StlW16LineageReport -Report $missing -CyclePairSupplied $false
    $rMissing.InputIntegrityOk | Should -Be $false -Because 'a required input the runner could not obtain must fail'
    ($rMissing.InputIntegrityProblems -join ' ') | Should -Match 'required input missing: w13-report'

    # an entry with no role/reason must still fail, never render as a blank pass
    $rBlank = Test-StlW16LineageReport -Report (& $script:NewReport -Pairs @() -Staleness @() -UnreadableInputs @([pscustomobject]@{})) -CyclePairSupplied $false
    $rBlank.InputIntegrityOk | Should -Be $false -Because 'an unattributed unreadable entry is still an unreadable input'
  }

  It 'W16-16: 11-w16 records inputs-usable and requires the envelope of every SUPPLIED leg' {
    $text = [System.IO.File]::ReadAllText($script:W16)
    # the new check must be wired, not merely computed
    $text | Should -Match "Add-StlCheck -Id 'inputs-usable' -Ok \`$w16\.InputIntegrityOk"
    $text | Should -Match 'InputIntegrityDetail'
    # a supplied leg with no envelope must fail even when the count passes
    $text | Should -Match '\$suppliedLegs'
    $text | Should -Match "'W11_EXECUTION'"
    $text | Should -Match "'W15_REPORTS'"
    $text | Should -Match '\$missingEnvelopes'
    # ... and it must not have regressed to the count-only form
    $text | Should -Not -Match "envelopes-present' -Ok \(\`$envKeys\.Count -ge 2\)"
  }
}
