<#
.SYNOPSIS
  Pester 5 contract + functional tests for the same-run W09 -> W06 -> W13 evidence binding.

.DESCRIPTION
  Run on the Windows host (Windows PowerShell 5.1 + Pester 5.x), next to the other STL tests:

    Invoke-Pester .\STL-CAPTURE-BINDING.Tests.ps1

  WHAT THESE TESTS PROVE (automated tests - NOT host acceptance)
    - the DYNAMICALLY NAMED W09 capture directory
        <pkg>\output\capture\w11-dep1-capture-<stamp>-<id>\
      is discovered, and the artifacts under it are resolved;
    - the OLD, wrong layout (<pkg>\output\capture\SANITIZED-SUMMARY\...) is NOT accepted;
    - a missing summary, a missing exact capture, zero candidates and several candidates are all
      REJECTED (fail closed, with distinct diagnostic codes);
    - the sanitized summary revision is checked against MinRevision;
    - the same-run binding record is accepted only when it names the same capture directory, the
      same exact capture and the same sanitized summary, and when the recorded digest still
      matches the file on disk;
    - the orchestration runner passes the capture to W06 and the same capture + W06 package paths
      to W13 EXPLICITLY (static contract);
    - W13 cannot fall back to the newest-capture / newest-observations discovery when explicit
      paths are supplied (static contract), while the standalone default is preserved;
    - no diagnostic exposes the contents of the LOCAL-ONLY exact capture or any credential.

  FIXTURES: written under the test-drive or under $env:TEMP and removed in AfterAll. The synthetic
  "exact capture" contains a marker string; several tests assert that the marker never appears in
  any helper diagnostic, which is the machine-checkable form of "contents are never exposed".
#>

BeforeAll {
  $script:StlModule = Import-Module (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force -PassThru
  $script:Root = $PSScriptRoot
  $script:Runner = Join-Path (Join-Path (Join-Path $PSScriptRoot '..') '..') 'w06-w13-host-rerun.ps1'
  $script:Runner = [System.IO.Path]::GetFullPath($script:Runner)
  $script:Marker = 'EXACT-CAPTURE-CONTENT-MARKER-DO-NOT-LEAK'

  function New-CaptureFixture {
    param(
      [Parameter(Mandatory = $true)][string]$CaptureRoot,
      [Parameter(Mandatory = $true)][string]$CaptureDirName,
      [string]$FileName = 'w11-dep1-capture-summary.json',
      [int]$Revision = 5,
      [string]$Outcome = 'CONSISTENT_CAPTURE',
      [bool]$WriteSummary = $true,
      [bool]$WriteExact = $true,
      [string]$ExactFileName = 'exact-owner-bound-portfolio-capture.json'
    )
    $dir = Join-Path $CaptureRoot $CaptureDirName
    $summaryDir = Join-Path $dir 'SANITIZED-SUMMARY'
    $exactDir = Join-Path $dir 'LOCAL-ONLY-DO-NOT-PUBLISH'
    [void](New-Item -ItemType Directory -Path $summaryDir -Force)
    [void](New-Item -ItemType Directory -Path $exactDir -Force)
    if ($WriteSummary) {
      $summary = [pscustomobject]@{
        schema = 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1'
        captureId = 'c0ffee00-1111-2222-3333-444455556666'
        outcome = $Outcome
        portfolio = [pscustomobject]@{
          revision = $Revision
          holdingsCountReported = 65
          holdingsArrayLength = 65
          provenanceDigestPresent = $true
        }
      }
      [System.IO.File]::WriteAllText((Join-Path $summaryDir $FileName), ($summary | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding($false)))
    }
    if ($WriteExact) {
      [System.IO.File]::WriteAllText((Join-Path $exactDir $ExactFileName), ('{"note":"' + $script:Marker + '"}'), (New-Object System.Text.UTF8Encoding($false)))
    }
    Write-Output $dir
  }
}

AfterAll {
  if (-not [string]::IsNullOrWhiteSpace($env:STL_BINDING_TEST_ROOT) -and (Test-Path -LiteralPath $env:STL_BINDING_TEST_ROOT)) {
    Remove-Item -LiteralPath $env:STL_BINDING_TEST_ROOT -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Describe 'W09 capture discovery (Find-StlW09CaptureDirectory)' {

  BeforeAll {
    $script:Work = Join-Path $env:TEMP ('stl-binding-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    $env:STL_BINDING_TEST_ROOT = $script:Work
    [void](New-Item -ItemType Directory -Path $script:Work -Force)
  }

  It 'BIND-1: a capture nested under the dynamically named w11-dep1-capture-* directory is discovered' {
    $root = Join-Path $script:Work 'b1\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T111212Z-0956c6b6'
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeTrue -Because 'both artifacts are present under the dynamic directory'
    $r.Code | Should -Be 'OK'
    $r.CandidateCount | Should -Be 1
    $r.CaptureDir | Should -Be $dir
    $r.CaptureDirName | Should -Be 'w11-dep1-capture-20261209T111212Z-0956c6b6'
    $r.SummaryPath | Should -Be (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json')
    $r.ExactCapturePath | Should -Be (Join-Path $dir 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json')
  }

  It 'BIND-2: the OLD flat layout (summary directly under output\capture) is NOT accepted' {
    $root = Join-Path $script:Work 'b2\output\capture'
    [void](New-Item -ItemType Directory -Path (Join-Path $root 'SANITIZED-SUMMARY') -Force)
    [void](New-Item -ItemType Directory -Path (Join-Path $root 'LOCAL-ONLY-DO-NOT-PUBLISH') -Force)
    [System.IO.File]::WriteAllText((Join-Path $root 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json'), '{"outcome":"CONSISTENT_CAPTURE","portfolio":{"revision":5}}')
    [System.IO.File]::WriteAllText((Join-Path $root 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'), '{"x":1}')
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse -Because 'the artifacts must be inside ONE dynamically named capture directory, not directly under output\capture'
    $r.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
  }

  It 'BIND-3: a capture directory WITHOUT the sanitized summary is rejected' {
    $root = Join-Path $script:Work 'b3\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    [void](New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-a' -WriteSummary $false)
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
    (@($r.Rejected) -join ' ') | Should -Match 'summary missing'
  }

  It 'BIND-4: a capture directory WITHOUT the LOCAL-ONLY exact capture is rejected' {
    $root = Join-Path $script:Work 'b4\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    [void](New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-b' -WriteExact $false)
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
    (@($r.Rejected) -join ' ') | Should -Match 'exact capture missing'
  }

  It 'BIND-5: zero valid candidates is a specific fail-closed diagnostic' {
    $root = Join-Path $script:Work 'b5\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
    $r.Reason | Should -Match 'contains BOTH'
    $r.ExactCapturePath | Should -Be ''
  }

  It 'BIND-6: a missing capture root is reported as CAPTURE_ROOT_MISSING (never as an empty success)' {
    $r = Find-StlW09CaptureDirectory -CaptureRoot (Join-Path $script:Work 'b6\does-not-exist')
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'CAPTURE_ROOT_MISSING'
  }

  It 'BIND-7: several complete candidates are rejected as ambiguous (no newest-wins guessing)' {
    $root = Join-Path $script:Work 'b7\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    [void](New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T111212Z-aaaa1111')
    [void](New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T113000Z-bbbb2222')
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'AMBIGUOUS_CAPTURE'
    $r.CandidateCount | Should -Be 2
    $r.CaptureDir | Should -Be ''
  }

  It 'BIND-8a: a directory that IS the capture is only accepted when IncludeRoot is requested (discovery stays children-only)' {
    $root = Join-Path $script:Work 'b8a\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-rootcase'
    # default: children of $dir are inspected, not $dir itself -> no candidate
    $default = Find-StlW09CaptureDirectory -CaptureRoot $dir
    $default.Found | Should -BeFalse -Because 'the default must only accept the dynamically named CHILD directory, never the given root'
    $default.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
    # explicit validation of a directory a caller already resolved (W06/W13 -CaptureDirectory)
    $explicit = Find-StlW09CaptureDirectory -CaptureRoot $dir -IncludeRoot $true
    $explicit.Found | Should -BeTrue
    $explicit.CandidateCount | Should -Be 1
    $explicit.CaptureDir | Should -Be $dir
  }

  It 'BIND-8: the exact capture CONTENTS never appear in the discovery diagnostic' {
    $root = Join-Path $script:Work 'b8\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    [void](New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-c')
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    ($r | ConvertTo-Json -Depth 6) | Should -Not -Match $script:Marker
    ($r.Reason + ' ' + (@($r.Rejected) -join ' ')) | Should -Not -Match $script:Marker
  }
}

Describe 'Sanitized summary revision gate (Test-StlCaptureSummaryRevision)' {

  BeforeAll {
    $script:Work2 = Join-Path $env:TEMP ('stl-binding-rev-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    [void](New-Item -ItemType Directory -Path $script:Work2 -Force)
  }

  AfterAll {
    Remove-Item -LiteralPath $script:Work2 -Recurse -Force -ErrorAction SilentlyContinue
  }

  It 'BIND-9: revision 5 with CONSISTENT_CAPTURE at MinRevision 5 passes and reports the counts' {
    $root = Join-Path $script:Work2 'r1\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r1' -Revision 5
    $r = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -MinRevision 5
    $r.Ok | Should -BeTrue
    $r.Revision | Should -Be 5
    $r.CaptureId | Should -Be 'c0ffee00-1111-2222-3333-444455556666'
    $r.HoldingsCountReported | Should -Be 65
  }

  It 'BIND-10: revision 4 at MinRevision 5 is REVISION_BELOW_MINIMUM' {
    $root = Join-Path $script:Work2 'r2\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r2' -Revision 4
    $r = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -MinRevision 5
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'REVISION_BELOW_MINIMUM'
  }

  It 'BIND-11: a non-CONSISTENT_CAPTURE summary is rejected even at a high revision' {
    $root = Join-Path $script:Work2 'r3\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = New-CaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r3' -Revision 9 -Outcome 'INCONSISTENT_READ'
    $r = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -MinRevision 5
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'SUMMARY_NOT_CONSISTENT'
  }

  It 'BIND-12: a missing or unreadable summary is rejected, never defaulted' {
    $missing = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $script:Work2 'nope\w11-dep1-capture-summary.json') -MinRevision 5
    $missing.Ok | Should -BeFalse
    $missing.Code | Should -Be 'SUMMARY_MISSING'
    $badPath = Join-Path $script:Work2 'r4\SANITIZED-SUMMARY\w11-dep1-capture-summary.json'
    [void](New-Item -ItemType Directory -Path (Split-Path -Parent $badPath) -Force)
    [System.IO.File]::WriteAllText($badPath, '{not json')
    $bad = Test-StlCaptureSummaryRevision -SummaryPath $badPath -MinRevision 5
    $bad.Ok | Should -BeFalse
    ($bad.Code -eq 'SUMMARY_UNREADABLE') | Should -BeTrue
  }
}

Describe 'Same-run binding record (Test-StlSameRunCaptureBinding)' {

  BeforeAll {
    $script:Work3 = Join-Path $env:TEMP ('stl-binding-rec-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    $script:CapRoot3 = Join-Path $script:Work3 'output\capture'
    [void](New-Item -ItemType Directory -Path $script:CapRoot3 -Force)
    $script:Cap3 = New-CaptureFixture -CaptureRoot $script:CapRoot3 -CaptureDirName 'w11-dep1-capture-run1'
    $script:Sum3 = Join-Path $script:Cap3 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json'
    $script:Exe3 = Join-Path $script:Cap3 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'
    $script:W06Out3 = Join-Path $script:Work3 'w06\output'
    [void](New-Item -ItemType Directory -Path $script:W06Out3 -Force)
  }

  AfterAll {
    Remove-Item -LiteralPath $script:Work3 -Recurse -Force -ErrorAction SilentlyContinue
  }

  It 'BIND-13: a binding record naming THIS capture directory, exact capture and summary is accepted (digest re-checked)' {
    $bindPath = Join-Path $script:W06Out3 'w06-capture-binding.json'
    $doc = [pscustomobject]@{
      schema = 'iips.stl.capture-binding/v1'
      orchestrationRunId = 'RUN-20261209-0956c6b6'
      captureDirectory = $script:Cap3
      exactCapturePath = $script:Exe3
      sanitizedSummaryPath = $script:Sum3
      exactCaptureSha256 = (Get-FileHash -LiteralPath $script:Exe3 -Algorithm SHA256).Hash.ToLowerInvariant()
    }
    [System.IO.File]::WriteAllText($bindPath, ($doc | ConvertTo-Json -Depth 6))
    $r = Test-StlSameRunCaptureBinding -BindingPath $bindPath -CaptureDir $script:Cap3 -ExactCapturePath $script:Exe3 -SummaryPath $script:Sum3
    $r.Ok | Should -BeTrue -Because $r.Reason
    $r.Code | Should -Be 'OK'
  }

  It 'BIND-14: a binding record from ANOTHER capture directory is refused' {
    $bindPath = Join-Path $script:W06Out3 'other-capture.json'
    $doc = [pscustomobject]@{
      captureDirectory = (Join-Path $script:CapRoot3 'w11-dep1-capture-some-other-run')
      exactCapturePath = $script:Exe3
      sanitizedSummaryPath = $script:Sum3
    }
    [System.IO.File]::WriteAllText($bindPath, ($doc | ConvertTo-Json -Depth 6))
    $r = Test-StlSameRunCaptureBinding -BindingPath $bindPath -CaptureDir $script:Cap3 -ExactCapturePath $script:Exe3 -SummaryPath $script:Sum3
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'BINDING_CAPTURE_DIR_MISMATCH'
  }

  It 'BIND-15: a binding record whose digest no longer matches the exact capture on disk is refused' {
    $bindPath = Join-Path $script:W06Out3 'stale-digest.json'
    $doc = [pscustomobject]@{
      captureDirectory = $script:Cap3
      exactCapturePath = $script:Exe3
      sanitizedSummaryPath = $script:Sum3
      exactCaptureSha256 = ('0' * 64)
    }
    [System.IO.File]::WriteAllText($bindPath, ($doc | ConvertTo-Json -Depth 6))
    $r = Test-StlSameRunCaptureBinding -BindingPath $bindPath -CaptureDir $script:Cap3 -ExactCapturePath $script:Exe3 -SummaryPath $script:Sum3
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'BINDING_EXACT_HASH_MISMATCH'
  }

  It 'BIND-16: a missing binding record is refused (absence is not evidence)' {
    $r = Test-StlSameRunCaptureBinding -BindingPath (Join-Path $script:W06Out3 'absent.json') -CaptureDir $script:Cap3 -ExactCapturePath $script:Exe3 -SummaryPath $script:Sum3
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'BINDING_MISSING'
  }

  It 'BIND-17: binding diagnostics never reproduce the exact capture contents' {
    $r = Test-StlSameRunCaptureBinding -BindingPath (Join-Path $script:W06Out3 'absent.json') -CaptureDir $script:Cap3 -ExactCapturePath $script:Exe3 -SummaryPath $script:Sum3
    ($r | ConvertTo-Json -Depth 6) | Should -Not -Match $script:Marker
  }
}

Describe 'Orchestration runner static contract (w06-w13-host-rerun.ps1)' {

  BeforeAll {
    $script:RunnerText = ''
    $lines = @(Get-Content -LiteralPath $script:Runner -ErrorAction SilentlyContinue | Where-Object { $null -ne $_ })
    foreach ($l in $lines) { $script:RunnerText = $script:RunnerText + $l + [Environment]::NewLine }
    $tokens = $null
    $errors = $null
    if (Test-Path -LiteralPath $script:Runner) { [void][System.Management.Automation.Language.Parser]::ParseFile($script:Runner, [ref]$tokens, [ref]$errors) }
    $script:RunnerErrors = @($errors | Where-Object { $null -ne $_ })
  }

  It 'BIND-18: the runner exists and parses with ZERO errors (real PowerShell parser)' {
    Test-Path -LiteralPath $script:Runner | Should -BeTrue
    $script:RunnerErrors.Count | Should -Be 0 -Because (($script:RunnerErrors | ForEach-Object { 'line ' + $_.Extent.StartLineNumber + ': ' + $_.Message }) -join ' | ')
  }

  It 'BIND-19: capture discovery is delegated to the deterministic helper, scoped to THIS package output\capture' {
    $script:RunnerText | Should -Match 'Find-StlW09CaptureDirectory -CaptureRoot \$captureRoot'
    $script:RunnerText | Should -Match '\$captureRoot = Join-Path \$pkgW09 ''output\\capture'''
    $script:RunnerText | Should -Not -Match 'Get-ChildItem[^\n]*-Recurse[^\n]*exact-owner-bound-portfolio-capture'
  }

  It 'BIND-20: zero / ambiguous candidates stop the run with distinct diagnostics and no fallback' {
    $script:RunnerText | Should -Match 'CAPTURE DISCOVERY FAILED'
    $script:RunnerText | Should -Match "CAPTURE_ROOT_MISSING"
    $script:RunnerText | Should -Match "'NO_CAPTURE_CANDIDATE'"
    $script:RunnerText | Should -Match "'AMBIGUOUS_CAPTURE'"
    $script:RunnerText | Should -Match 'refusing to guess which one this run produced'
  }

  It 'BIND-21: the sanitized summary revision gate uses MinRevision (5) before W06 runs' {
    $script:RunnerText | Should -Match 'Test-StlCaptureSummaryRevision -SummaryPath \$cap\.SummaryPath -MinRevision \$MinRevision'
    $script:RunnerText | Should -Match '\[int\]\$MinRevision\s+= 5'
  }

  It 'BIND-22: W06 is invoked with the resolved capture, the run id and the W09 package (explicit binding)' {
    $script:RunnerText | Should -Match 'CaptureDirectory = \$script:captureDir'
    $script:RunnerText | Should -Match 'CaptureSummaryPath = \$script:captureSummary'
    $script:RunnerText | Should -Match 'CaptureExactPath = \$script:captureExact'
    $script:RunnerText | Should -Match 'OrchestrationRunId = \$RunId'
    $script:RunnerText | Should -Match 'W09PackageDir = \$script:w09Package'
    $script:RunnerText | Should -Match '& \$scriptW06 @w06Args'
  }

  It 'BIND-23: the runner re-verifies the W06 same-run binding before W13 may run' {
    $script:RunnerText | Should -Match 'Test-StlSameRunCaptureBinding -BindingPath \$bindPath'
    $script:RunnerText | Should -Match 'w06-capture-binding\.json'
    $script:RunnerText | Should -Match 'a W06 measurement of a different capture is not same-run evidence'
  }

  It 'BIND-24: W13 is invoked with the same capture AND the W06 observations, identity route and binding (explicit)' {
    $script:RunnerText | Should -Match 'CaptureDirectory = \$script:captureDir'
    $script:RunnerText | Should -Match 'ObservationsDir = \$script:obsDir'
    $script:RunnerText | Should -Match 'W06CoverageReportPath = \$script:covPath'
    $script:RunnerText | Should -Match 'W06BindingPath = \(Join-Path \$script:w06Package'
    $script:RunnerText | Should -Match '& \$scriptW13 @w13Args'
    $script:RunnerText | Should -Match 'binding passed to W13 : capture directory, exact capture, observations, W06 identity route, W06 binding \(same run; no discovery\)'
  }

  It 'BIND-24a: the run report and the console output never carry a capture content or a token value' {
    # the exact capture is only ever stat-ed / hashed / named
    $script:RunnerText | Should -Match ([regex]::Escape("LOCAL-ONLY, present on this host (contents never read by this script)"))
    $script:RunnerText | Should -Not -Match 'Get-Item[^\n]*exact-owner-bound[^\n]*\.Length[^\n]*ConvertFrom-Json'
    $script:RunnerText | Should -Not -Match 'OUTPUT-TOKEN'
    $script:RunnerText | Should -Not -Match 'Say[^\n]*\$plainToken'
    # the exact capture's BYTE LENGTH is the only numeric fact taken from the file
    $script:RunnerText | Should -Match ([regex]::Escape('(Get-Item -LiteralPath $cap.ExactCapturePath).Length'))
  }

  It 'BIND-25: the sequence stays W09 -> W06 -> W13 with -ThetaM never passed' {
    $iW09 = $script:RunnerText.IndexOf('& $scriptW09')
    $iW06 = $script:RunnerText.IndexOf('& $scriptW06 @w06Args')
    $iW13 = $script:RunnerText.IndexOf('& $scriptW13 @w13Args')
    ($iW09 -ge 0 -and $iW06 -gt $iW09 -and $iW13 -gt $iW06) | Should -BeTrue -Because 'W09 must precede W06 which must precede W13'
    $script:RunnerText | Should -Not -Match 'scriptW13[^\n]*-ThetaM'
    $script:RunnerText | Should -Match '\$PortfolioId = ''DHAN_PORTFOLIO'''
  }

  It 'BIND-26: the runner never reads the exact capture contents and never parses a secret' {
    $script:RunnerText | Should -Match 'contents NOT read by this script'
    $script:RunnerText | Should -Not -Match 'Get-Content[^\n]*exact-owner-bound-portfolio-capture'
    $script:RunnerText | Should -Not -Match 'ConvertFrom-Json[^\n]*ExactCapture'
  }
}

Describe 'W06 / W13 static contract (explicit inputs, discovery only as standalone fallback)' {

  BeforeAll {
    function Get-Text([string]$relative) {
      $p = Join-Path $script:Root $relative
      $text = ''
      foreach ($l in @(Get-Content -LiteralPath $p | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
      Write-Output $text
    }
    $script:W06Text = Get-Text '04-w06-quote-freshness-measure.ps1'
    $script:W13Text = Get-Text '08-w13-valuation-verify.ps1'
  }

  It 'BIND-27: W06 exposes the optional binding parameters and resolves the capture deterministically' {
    foreach ($p in @('CapturePackageDir', 'CaptureDirectory', 'CaptureSummaryPath', 'CaptureExactPath', 'OrchestrationRunId', 'W09PackageDir')) {
      $script:W06Text | Should -Match ('\[string\]\$' + $p + ' =')
    }
    $script:W06Text | Should -Match 'Find-StlW09CaptureDirectory -CaptureRoot \$captureRoot'
    $script:W06Text | Should -Match 'capture-binding-resolved'
    $script:W06Text | Should -Match 'capture-summary-revision'
  }

  It 'BIND-28: W06 fails closed when the supplied capture is invalid, ambiguous or unbound' {
    $script:W06Text | Should -Match 'is not usable: '
    $script:W06Text | Should -Match 'do not resolve to the same capture directory'
    $script:W06Text | Should -Match 'refusing to measure one capture while describing another'
  }

  It 'BIND-29: W06 writes the same-run binding record with a digest and WITHOUT contents' {
    $script:W06Text | Should -Match 'iips\.stl\.capture-binding/v1'
    $script:W06Text | Should -Match 'w06-capture-binding\.json'
    $script:W06Text | Should -Match 'exactCaptureSha256'
    $script:W06Text | Should -Match 'exactCaptureContentsRead = \$false'
    $script:W06Text | Should -Match 'never its contents'
  }

  It 'BIND-30: the W06 quote-consumption boundary and measurement semantics are untouched' {
    $script:W06Text | Should -Match '\$callsMade -eq \(\$resolvedRows\.Count \* 2\)'
    $script:W06Text | Should -Match "boundary-respected"
    $script:W06Text | Should -Match 'IDENTITY_UNRESOLVED'
    $script:W06Text | Should -Match 'no retry/refresh'
    $script:W06Text | Should -Match '/api/dhan/freshness\?domain=D01_QUOTES'
  }

  It 'BIND-31: W13 accepts the explicit same-run inputs and refuses partial input sets' {
    foreach ($p in @('CaptureExactPath', 'CaptureDirectory', 'ObservationsDir', 'W06CoverageReportPath', 'W06BindingPath', 'OrchestrationRunId')) {
      $script:W13Text | Should -Match ('\[string\]\$' + $p + ' =')
    }
    $script:W13Text | Should -Match 'EXPLICIT_SAME_RUN_BINDING'
    $script:W13Text | Should -Match 'explicit same-run inputs missing'
    $script:W13Text | Should -Match 'orchestrated evidence binding refused'
  }

  It 'BIND-31a: an explicit observations path that is not a directory is BLOCKED, never replaced by discovery' {
    $script:W13Text | Should -Match "observations-dir-exists"
    $script:W13Text | Should -Match 'nothing is substituted for it'
    # the emptiness guard must exist before any Get-ChildItem on the observations path
    $iGuard = $script:W13Text.IndexOf("if ([string]::IsNullOrWhiteSpace($obs)) { $obs = '' }")
    $iScan = $script:W13Text.IndexOf("Get-ChildItem -LiteralPath $obs -Recurse -File -Filter 'quote-response.json'")
    ($iGuard -ge 0 -and $iScan -gt $iGuard) | Should -BeTrue -Because 'an empty observations path must never reach Get-ChildItem'
  }

  It 'BIND-32: W13 keeps the newest-capture / newest-observations discovery ONLY for standalone runs' {
    $script:W13Text | Should -Match 'STANDALONE_DISCOVERY'
    $script:W13Text | Should -Match "if \(\$bindingMode -eq 'STANDALONE_DISCOVERY'\) \{\s*\r?\n\s*\$exact = Find-NewestFile"
    $script:W13Text | Should -Match '\$obs = Find-NewestDir -Root \$stlRoot -LeafName ''observations'''
    # the discovery calls must sit INSIDE the standalone branch, never in the explicit branch
    $explicitIndex = $script:W13Text.IndexOf("if ($bindingMode -eq 'EXPLICIT_SAME_RUN_BINDING') {")
    $standaloneIndex = $script:W13Text.IndexOf("if ($bindingMode -eq 'STANDALONE_DISCOVERY') {")
    $discoveryIndex = $script:W13Text.IndexOf('$exact = Find-NewestFile')
    ($explicitIndex -ge 0 -and $standaloneIndex -gt $explicitIndex -and $discoveryIndex -gt $standaloneIndex) | Should -BeTrue -Because 'discovery must only run in the standalone branch'
  }

  It 'BIND-33: W13 re-verifies the binding and keeps the captured-identity association checks' {
    $script:W13Text | Should -Match 'Test-StlSameRunCaptureBinding -BindingPath \$W06BindingPath'
    $script:W13Text | Should -Match 'observations-bound-to-capture'
    $script:W13Text | Should -Match 'CAPTURED_IDENTITY_MISMATCH'
    $script:W13Text | Should -Match 'A successful npx exit is never treated as binding' -Because 'the binding must never be inferred from a process exit code'
  }

  It 'BIND-34: W13 records its evidence mode and never passes -ThetaM from the orchestrated path' {
    $script:W13Text | Should -Match 'w13-evidence-binding\.json'
    $script:W13Text | Should -Match 'selectedNewestByDiscovery'
    $script:W13Text | Should -Match ([regex]::Escape('--thetaM')) -Because 'the flag still exists for standalone TEST use'
  }

  It 'BIND-35: neither stage reproduces the exact capture contents in a diagnostic' {
    $script:W06Text | Should -Not -Match 'Marker'
    ($script:W06Text + $script:W13Text) | Should -Not -Match 'ReadAllText\([^\n]*exact-owner-bound-portfolio-capture'
    ($script:W06Text + $script:W13Text) | Should -Not -Match 'Get-Content -LiteralPath \$CaptureExactPath'
  }
}
