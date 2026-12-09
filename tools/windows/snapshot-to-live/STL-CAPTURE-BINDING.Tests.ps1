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

  HARNESS: every fixture root is created under $env:TEMP by the Describe that uses it and removed by
  that same Describe's AfterAll (guarded by Test-Path). Nothing outside a synthetic
  stl-binding-* directory is ever removed.

  FIXTURES: written under $env:TEMP and removed in the owning AfterAll. The synthetic
  "exact capture" contains a marker string; several tests assert that the marker never appears in
  any helper diagnostic, which is the machine-checkable form of "contents are never exposed".
#>

BeforeAll {
  # -Force reimports from THIS file's directory, and DisableNameChecking keeps a stale copy from
  # PSModulePath out of the way. $script:HelpersPath is captured here because $PSScriptRoot is not
  # reliably populated inside an It block under Pester 5.
  $script:Root = $PSScriptRoot
  $script:HelpersPath = [System.IO.Path]::GetFullPath((Join-Path $script:Root 'STL-HELPERS.psm1'))
  $script:StlModule = Import-Module -Name $script:HelpersPath -Force -PassThru -DisableNameChecking
  # Path resolution - the FIRST thing that runs, and independent of every fixture below.
  # <repo>\tools\windows\snapshot-to-live\<this file>  ->  <repo>\w06-w13-host-rerun.ps1
  # requires THREE '..' hops (snapshot-to-live -> windows -> tools -> <repo>). An earlier revision
  # used two hops and resolved to <repo>\tools\w06-w13-host-rerun.ps1, which does not exist; the
  # -ErrorAction SilentlyContinue read then produced an empty $script:RunnerText and every static
  # assertion below failed for that one reason (it was NOT a Pester scoping problem: $script: holds
  # at Describe level and inside It). The resolved path is now validated loudly (throw) and the text
  # is read inline, so an empty read can never masquerade as a passing contract.
  if ([string]::IsNullOrWhiteSpace($script:Root)) { throw 'PSScriptRoot is empty: this suite must be run from a file (Invoke-Pester .\STL-CAPTURE-BINDING.Tests.ps1), not pasted into a session.' }
  $script:Runner = [System.IO.Path]::GetFullPath((Join-Path (Join-Path (Join-Path (Join-Path $script:Root '..') '..') '..') 'w06-w13-host-rerun.ps1'))
  if (-not (Test-Path -LiteralPath $script:Runner -PathType Leaf)) { throw ('the orchestration runner is not at the resolved path: ' + $script:Runner + ' (expected <repo>\w06-w13-host-rerun.ps1; PSScriptRoot=' + $script:Root + ')') }
  # Read inlined (no helper function): Pester 5 executes BeforeAll in a child scope, so a function
  # defined there is not reliably callable from an It block. The read THROWS instead of returning ''
  # so an empty contract text can never silently satisfy a -Not -Match assertion or vacuously fail
  # a -Match one (which is exactly how the two-hop path defect below went unnoticed on the first try).
  $script:RunnerText = ''
  foreach ($runnerLine in @(Get-Content -LiteralPath $script:Runner | Where-Object { $null -ne $_ })) { $script:RunnerText = $script:RunnerText + $runnerLine + [Environment]::NewLine }
  if ($script:RunnerText.Trim().Length -eq 0) { throw ('the orchestration runner read back empty: ' + $script:Runner) }
  $script:Marker = 'EXACT-CAPTURE-CONTENT-MARKER-DO-NOT-LEAK'

  # Fixture factory. Assigned HERE, inside BeforeAll (Run phase) - NOT at file scope. A file-scope
  # assignment is evaluated during Discovery, and $script: state from Discovery is not the Run-phase
  # script scope that It blocks see, so '& $script:NewCaptureFixture' received $null and every
  # fixture-using It died with "The expression after '&' ... was not valid". This mirrors the
  # host-proven STL-SCRIPTS-W16.Tests.ps1, which also builds $script:NewReport inside BeforeAll.
  # Invoked as:  & $script:NewCaptureFixture -CaptureRoot <dir> -CaptureDirName <name> [...]
  $script:NewCaptureFixture = {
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
      $summaryName = $FileName
      if ([string]::IsNullOrWhiteSpace($summaryName)) { $summaryName = 'w11-dep1-capture-summary.json' }
      [System.IO.File]::WriteAllText((Join-Path $summaryDir $summaryName), ($summary | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding($false)))
    }
    if ($WriteExact) {
      $exactName = $ExactFileName
      if ([string]::IsNullOrWhiteSpace($exactName)) { $exactName = 'exact-owner-bound-portfolio-capture.json' }
      # Real JSON, built with ConvertTo-Json: PowerShell has no backslash escapes, so a hard-coded
      # '{backslash-quote note...}' string would write literal backslashes and produce an invalid document.
      $exactDoc = [pscustomobject]@{ note = $script:Marker }
      [System.IO.File]::WriteAllText((Join-Path $exactDir $exactName), ($exactDoc | ConvertTo-Json -Compress -Depth 4), (New-Object System.Text.UTF8Encoding($false)))
    }
    Write-Output $dir
  }
  if ($script:NewCaptureFixture -isnot [scriptblock]) {
    throw ('the capture fixture factory was not created in the Run phase (got: ' + ($script:NewCaptureFixture -as [string]) + ')')
  }
  # PROBE, not an assertion: prove the factory is callable from the Run phase and leave a value that
  # later Describes can check. Each Describe owns its own temp root, so this root is created and
  # removed here. If a future edit moves the factory back to Discovery this probe fails first and
  # says so, instead of 10 tests dying on a null '&' operand.
  $script:FixturesUsable = $false
  $probeRoot = Join-Path $env:TEMP ('stl-binding-probe-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
  try {
    [void](New-Item -ItemType Directory -Path $probeRoot -Force)
    $probeDir = & $script:NewCaptureFixture -CaptureRoot $probeRoot -CaptureDirName 'w11-dep1-capture-probe'
    $script:FixturesUsable = ((-not [string]::IsNullOrWhiteSpace($probeDir)) -and (Test-Path -LiteralPath (Join-Path $probeDir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -PathType Leaf))
  } finally {
    if (Test-Path -LiteralPath $probeRoot) { Remove-Item -LiteralPath $probeRoot -Recurse -Force -ErrorAction SilentlyContinue }
  }
  if (-not $script:FixturesUsable) { throw 'the capture fixture factory did not create a valid fixture from the Run phase' }
}

# Cleanup is per-Describe: every Describe that creates a temp root removes exactly that root in its
# own AfterAll, guarded by Test-Path and by a check that the path is a synthetic stl-binding-* root
# under $env:TEMP. Pester 5 still runs AfterAll when BeforeAll threw, so the guard matters.

Describe 'W09 capture discovery (Find-StlW09CaptureDirectory)' {

  BeforeAll {
    $script:Work = Join-Path $env:TEMP ('stl-binding-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    [void](New-Item -ItemType Directory -Path $script:Work -Force)
  }

  AfterAll {
    if (-not [string]::IsNullOrWhiteSpace($script:Work) -and (Test-Path -LiteralPath $script:Work)) {
      Remove-Item -LiteralPath $script:Work -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  It 'BIND-1: a capture nested under the dynamically named w11-dep1-capture-* directory is discovered' {
    # Harness preconditions, asserted here (not in a separate It) so the suite total stays 103: a
    # null factory is what produced "The expression after '&' ... was not valid", and a stale
    # STL-HELPERS module elsewhere on the machine would silently test the wrong code.
    $script:NewCaptureFixture | Should -Not -BeNullOrEmpty -Because 'a null factory makes every & call fail with a RuntimeException'
    ($script:NewCaptureFixture -is [scriptblock]) | Should -BeTrue -Because 'it must be a scriptblock for & to invoke it'
    $script:FixturesUsable | Should -BeTrue -Because 'the top-level BeforeAll must have proven the factory creates a valid fixture'
    $script:StlModule | Should -Not -BeNullOrEmpty
    ([System.IO.Path]::GetFullPath($script:StlModule.Path)) | Should -Be $script:HelpersPath -Because 'the module under test must be this repository copy, not a stale one from PSModulePath'
    $root = Join-Path $script:Work 'b1\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T111212Z-0956c6b6'
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeTrue -Because 'both artifacts are present under the dynamic directory'
    $r.Code | Should -Be 'OK'
    $r.CandidateCount | Should -Be 1
    $r.CaptureDir | Should -Be $dir
    $r.CaptureDirName | Should -Be 'w11-dep1-capture-20261209T111212Z-0956c6b6'
    $r.SummaryPath | Should -Be (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json')
    $r.ExactCapturePath | Should -Be (Join-Path $dir 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json')
  }

  It 'BIND-1a: the 2026-12-09 host layout is discovered by capture id and the run id round-trips' {
    # regression for the real nested structure: <W09 pkg>\output\capture\w11-dep1-capture-<stamp>-<id>
    # with SANITIZED-SUMMARY and LOCAL-ONLY-DO-NOT-PUBLISH as its children.
    $root = Join-Path $script:Work 'b1a\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $name = 'w11-dep1-capture-20261209T130302Z-8cd9b797'
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName $name
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeTrue
    $r.CaptureDirName | Should -Be $name
    $r.CaptureDir | Should -Be $dir
    # the identity the runner binds W06/W13 to is exactly this directory name
    $r.CaptureDirName | Should -Match '^w11-dep1-capture-\d{8}T\d{6}Z-[0-9a-f]{8}$'
    # and the binding helper agrees when the search root is the PACKAGE output, not the capture itself
    $pkgOut = Join-Path $script:Work 'b1a\output'
    (Find-StlBoundCaptureUnderPackage -PackageOutputRoot $pkgOut).CaptureDir | Should -Be $dir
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
    [void](& $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-a' -WriteSummary $false)
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'NO_CAPTURE_CANDIDATE'
    (@($r.Rejected) -join ' ') | Should -Match 'summary missing'
  }

  It 'BIND-4: a capture directory WITHOUT the LOCAL-ONLY exact capture is rejected' {
    $root = Join-Path $script:Work 'b4\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    [void](& $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-b' -WriteExact $false)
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
    [void](& $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T111212Z-aaaa1111')
    [void](& $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-20261209T113000Z-bbbb2222')
    $r = Find-StlW09CaptureDirectory -CaptureRoot $root
    $r.Found | Should -BeFalse
    $r.Code | Should -Be 'AMBIGUOUS_CAPTURE'
    $r.CandidateCount | Should -Be 2
    $r.CaptureDir | Should -Be ''
  }

  It 'BIND-8a: a directory that IS the capture is only accepted when IncludeRoot is requested (discovery stays children-only)' {
    $root = Join-Path $script:Work 'b8a\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-rootcase'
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
    [void](& $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-c')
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
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r1' -Revision 5
    $r = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -MinRevision 5
    $r.Ok | Should -BeTrue
    $r.Revision | Should -Be 5
    $r.CaptureId | Should -Be 'c0ffee00-1111-2222-3333-444455556666'
    $r.HoldingsCountReported | Should -Be 65
  }

  It 'BIND-10: revision 4 at MinRevision 5 is REVISION_BELOW_MINIMUM' {
    $root = Join-Path $script:Work2 'r2\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r2' -Revision 4
    $r = Test-StlCaptureSummaryRevision -SummaryPath (Join-Path $dir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -MinRevision 5
    $r.Ok | Should -BeFalse
    $r.Code | Should -Be 'REVISION_BELOW_MINIMUM'
  }

  It 'BIND-11: a non-CONSISTENT_CAPTURE summary is rejected even at a high revision' {
    $root = Join-Path $script:Work2 'r3\output\capture'
    [void](New-Item -ItemType Directory -Path $root -Force)
    $dir = & $script:NewCaptureFixture -CaptureRoot $root -CaptureDirName 'w11-dep1-capture-r3' -Revision 9 -Outcome 'INCONSISTENT_READ'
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
    $script:Cap3 = & $script:NewCaptureFixture -CaptureRoot $script:CapRoot3 -CaptureDirName 'w11-dep1-capture-run1'
    $script:Sum3 = Join-Path $script:Cap3 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json'
    $script:Exe3 = Join-Path $script:Cap3 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'
    $script:W06Out3 = Join-Path $script:Work3 'w06\output'
    [void](New-Item -ItemType Directory -Path $script:W06Out3 -Force)
  }

  AfterAll {
    if (-not [string]::IsNullOrWhiteSpace($script:Work3) -and (Test-Path -LiteralPath $script:Work3)) {
      Remove-Item -LiteralPath $script:Work3 -Recurse -Force -ErrorAction SilentlyContinue
    }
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
    # re-read here as well (inlined, no cross-scope helper): the top-level BeforeAll already
    # validated the path, and this keeps the Describe self-sufficient and loud if the file vanishes.
    $script:RunnerText = ''
    foreach ($runnerLine in @(Get-Content -LiteralPath $script:Runner | Where-Object { $null -ne $_ })) { $script:RunnerText = $script:RunnerText + $runnerLine + [Environment]::NewLine }
    $script:RunnerText | Should -Not -BeNullOrEmpty -Because ('the runner text must be read from ' + $script:Runner)
    $tokens = $null
    $errors = $null
    Test-Path -LiteralPath $script:Runner -PathType Leaf | Should -BeTrue
    [void][System.Management.Automation.Language.Parser]::ParseFile($script:Runner, [ref]$tokens, [ref]$errors)
    $script:RunnerErrors = @($errors | Where-Object { $null -ne $_ })
  }

  It 'BIND-18: the runner exists and parses with ZERO errors (real PowerShell parser)' {
    Test-Path -LiteralPath $script:Runner | Should -BeTrue
    $script:RunnerErrors.Count | Should -Be 0 -Because (($script:RunnerErrors | ForEach-Object { 'line ' + $_.Extent.StartLineNumber + ': ' + $_.Message }) -join ' | ')
  }

  It 'BIND-18a: the runner resolves its repository root from its OWN location and fails closed on a worktree mismatch' {
    # the 2026-12-09 failure: a window in the isolated worktree silently executed the ORIGINAL
    # checkout because -RepoRoot defaulted to a hard-coded path.
    $script:RunnerText | Should -Not -Match '\[string\]\$RepoRoot\s+= ''C:'
    $script:RunnerText | Should -Match '\[string\]\$RepoRoot\s+= '''''
    $script:RunnerText | Should -Match '\$PSCommandPath'
    $script:RunnerText | Should -Match '\$script:repoFromRunner'
    # resolution ASCENDS to the project marker instead of assuming a fixed depth: this runner lives
    # directly in the repository root, and an earlier version ascended one level too far (C:\tmp).
    $script:RunnerText | Should -Match 'function Find-RepoRootAbove'
    $script:RunnerText | Should -Match 'Find-RepoRootAbove -StartDir \$script:runnerDir'
    $script:RunnerText | Should -Match '\$script:repoMarkerRel = ''tools\\windows\\snapshot-to-live\\STL-HELPERS\.psm1'''
    $script:RunnerText | Should -Not -Match 'Split-Path -Parent \$script:runnerDir\)\s*$'
    # ... and the root is proven to be this project, not just any directory above the runner.
    # The contract names the REAL structure: this repository has NO root package.json (the IRR
    # application manifest is frontend/package.json), so requiring one failed every run.
    $script:RunnerText | Should -Match 'irr-project:'
    $script:RunnerText | Should -Match '''frontend\\package\.json'''
    $script:RunnerText | Should -Match '''frontend\\package-lock\.json'''
    $script:RunnerText | Should -Not -Match "Rel = 'package\.json'"
    # every project-structure check is FATAL, so a FAIL can actually stop the run
    $script:RunnerText | Should -Match 'Check \(''irr-project:'' \+ \$pc\.Name\) \$pcOk [^\n]*\$true'
    # and the aggregate gate sets the abort flag
    $script:RunnerText | Should -Match 'if \(\$preFails\.Count -gt 0\) \{\s*\r?\n\s*\$script:abort = \$true'
    # a refused run exits non-zero instead of looking successful
    $script:RunnerText | Should -Match 'exit \$script:exitCode'
    $script:RunnerText | Should -Match 'RESULT: NOT SUCCESSFUL'
    # mismatch is a FAIL that aborts, not a warning
    $script:RunnerText | Should -Match 'repo-root-worktree-mismatch'
    $script:RunnerText | Should -Match '\$script:abort = \$true'
    # every invoked stage must be proven to live inside the resolved root
    $script:RunnerText | Should -Match 'inside-root:'
    $script:RunnerText | Should -Match 'Test-StlPathUnder -Path \$p\[1\] -Parent \$RepoRoot'
  }

  It 'BIND-18c: the runner imports STL-HELPERS before its FIRST helper call, from the resolved root' {
    # The 2026-12-09 run died on "The term 'Test-StlPathUnder' is not recognized": the runner had no
    # import at all and relied on an ambient module from an OLDER checkout. Ordering is the contract.
    $script:RunnerText | Should -Match 'Import-Module -Name \$helpers -Force -PassThru'
    $script:RunnerText | Should -Match 'Remove-Module'
    # the imported module must be THIS checkout's file ...
    $script:RunnerText | Should -Match 'helpers-source'
    $script:RunnerText | Should -Match 'the imported module is THIS checkout'
    # ... and every helper the runner calls must be proven available AFTER the import
    $script:RunnerText | Should -Match 'helper-available:'
    $script:RunnerText | Should -Match 'a required helper is missing from the imported module; nothing will run'

    # ORDERING, checked mechanically: the import position must precede the first call of each helper
    $iImport = $script:RunnerText.IndexOf('Import-Module -Name $helpers -Force -PassThru')
    ($iImport -gt 0) | Should -BeTrue -Because 'the import must exist'
    $helperNames = @('Test-StlPathUnder', 'Find-StlW09CaptureDirectory', 'Test-StlCaptureSummaryRevision', 'Test-StlSameRunCaptureBinding')
    foreach ($hn in $helperNames) {
      # a call is the name followed by a space and a dash (its first parameter); the doc comment
      # mentions the names without that shape, and is above the import anyway
      $iUse = $script:RunnerText.IndexOf($hn + ' -', $iImport)
      ($iUse -gt $iImport) | Should -BeTrue -Because ($hn + ' must only be called after the module is imported')
      # and there must be NO call shape at all before the import
      $iEarly = $script:RunnerText.IndexOf($hn + ' -')
      ($iEarly -ge $iImport) | Should -BeTrue -Because ($hn + ' must not be invoked before the import')
    }
  }

  It 'BIND-18d: provenance requires a real git worktree and a full HEAD, and never reports UNKNOWN' {
    $script:RunnerText | Should -Match 'git -C \$RepoRoot rev-parse HEAD'
    $script:RunnerText | Should -Match 'git -C \$RepoRoot rev-parse --abbrev-ref HEAD'
    $script:RunnerText | Should -Match 'git -C \$RepoRoot rev-parse --is-inside-work-tree'
    $script:RunnerText | Should -Match 'checkout-head'
    $script:RunnerText | Should -Match 'git-worktree'
    $script:RunnerText | Should -Match 'checkout branch'
    $script:RunnerText | Should -Match 'A run whose provenance cannot be stated is not allowed to start'
    # UNKNOWN is gone as a silent fallback; absence of a HEAD is a hard abort, not a WARN
    $script:RunnerText | Should -Not -Match 'script:repoHead = .UNKNOWN.'
    $script:RunnerText | Should -Not -Match 'CHECK WARN  repo-head'
    # a 40-character SHA-1 is required, not a short prefix
    $script:RunnerText | Should -Match '0-9a-f'
    $script:RunnerText | Should -Match '40'
  }

  It 'BIND-18b: the runner preflights each stage''s DECLARED parameters (an older stage cannot be invoked)' {
    # "A parameter cannot be found that matches parameter name 'CaptureDirectory'" is a wrong-file
    # symptom; the runner now reads each stage''s own param block before invoking it.
    $script:RunnerText | Should -Match 'function Get-DeclaredParameterNames'
    $script:RunnerText | Should -Match 'ParamBlock\.Parameters'
    $script:RunnerText | Should -Match '\$w06Required = @\(''EvidenceRoot'', ''IrrRoot'''
    $script:RunnerText | Should -Match '''CaptureDirectory'', ''CaptureSummaryPath'', ''CaptureExactPath'', ''OrchestrationRunId'', ''W09PackageDir'''
    $script:RunnerText | Should -Match 'w06-declares:'
    $script:RunnerText | Should -Match 'w13-declares:'
    # and it prints the identity of every file it will execute
    $script:RunnerText | Should -Match 'sha256 '
    # the W13 runtime dependency preflight runs in Phase 0 and is fatal: an un-provisioned checkout
    # (the 2026-12-09 "Cannot find module 'iips-production-market-data/dhan-server'") stops the run
    # before W09 instead of half way through W13.
    $script:RunnerText | Should -Match 'stl-runtime-dependency-check\.mjs'
    $script:RunnerText | Should -Match 'Check ''dependency-preflight'' \$script:dependencyOk [^\n]*\$true'
    ($script:RunnerText.IndexOf('dependency-preflight') -lt $script:RunnerText.IndexOf('& $scriptW09')) | Should -BeTrue -Because 'the dependency preflight must precede the W09 stage'
    $script:RunnerText | Should -Match 'checkout HEAD       : '
  }

  It 'BIND-19: capture discovery is delegated to the deterministic helper, scoped to THIS package output\capture' {
    $script:RunnerText | Should -Match 'Find-StlW09CaptureDirectory -CaptureRoot \$captureRoot'
    $script:RunnerText | Should -Match '\$captureRoot = Join-Path \$pkgW09 ''output\\capture'''
    $script:RunnerText | Should -Not -Match 'Get-ChildItem[^\n]*-Recurse[^\n]*exact-owner-bound-portfolio-capture'
  }

  It 'BIND-20: zero / ambiguous candidates stop the run with distinct diagnostics and no fallback' {
    $script:RunnerText | Should -Match 'CAPTURE DISCOVERY FAILED'
    $script:RunnerText | Should -Match 'CAPTURE_ROOT_MISSING'
    $script:RunnerText | Should -Match '''NO_CAPTURE_CANDIDATE'''
    $script:RunnerText | Should -Match '''AMBIGUOUS_CAPTURE'''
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

  It 'BIND-23: the runner re-verifies the W06 same-run binding (capture, digest, run id, W09 package) before W13 may run' {
    $script:RunnerText | Should -Match 'Test-StlSameRunCaptureBinding -BindingPath \$bindPath'
    $script:RunnerText | Should -Match 'w06-capture-binding\.json'
    $script:RunnerText | Should -Match 'a W06 measurement of a different capture is not same-run evidence'
    # the recorded run id must be THIS run's id, and the recorded W09 package must be THIS run's package
    $script:RunnerText | Should -Match 'if \(\$boundRun -ne \$RunId\)'
    $script:RunnerText | Should -Match 'records run id'
    $script:RunnerText | Should -Match 'if \(\$boundW09 -ne '''' -and -not \[string\]::Equals'
  }

  It 'BIND-24: W13 is invoked with the same capture AND the W06 observations, identity route and binding (explicit)' {
    $script:RunnerText | Should -Match 'CaptureDirectory = \$script:captureDir'
    $script:RunnerText | Should -Match 'ObservationsDir = \$script:obsDir'
    $script:RunnerText | Should -Match 'W06CoverageReportPath = \$script:covPath'
    $script:RunnerText | Should -Match 'W06BindingPath = \(Join-Path \$script:w06Package'
    $script:RunnerText | Should -Match '& \$scriptW13 @w13Args'
    $script:RunnerText | Should -Match 'binding passed to W13 : capture directory, exact capture, observations, W06 identity route, W06 binding \(same run; no discovery\)'
    # the SAME run id is handed to W13, never a second identity chosen by the runner
    $script:RunnerText | Should -Match 'OrchestrationRunId = \$RunId'
    $script:RunnerText | Should -Not -Match 'OrchestrationRunId = ''RUN-'
  }

  It 'BIND-24a: the run report and the console output never carry a capture content or a token value' {
    # the exact capture is only ever stat-ed / hashed / named
    $script:RunnerText | Should -Match ([regex]::Escape('LOCAL-ONLY, present on this host (contents never read by this script)'))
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
    # read + validate, inlined for each file (no cross-block helper). Both reads THROW on a missing
    # or empty file: a silently empty contract text is what made the earlier two-hop path defect
    # look like 11 unrelated assertion failures instead of one broken path.
    $script:W06 = Join-Path $script:Root '04-w06-quote-freshness-measure.ps1'
    $script:W13 = Join-Path $script:Root '08-w13-valuation-verify.ps1'
    foreach ($contract in @($script:W06, $script:W13)) {
      if (-not (Test-Path -LiteralPath $contract -PathType Leaf)) { throw ('contract script not found: ' + $contract) }
    }
    $script:W06Text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W06 | Where-Object { $null -ne $_ })) { $script:W06Text = $script:W06Text + $l + [Environment]::NewLine }
    $script:W13Text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:W13 | Where-Object { $null -ne $_ })) { $script:W13Text = $script:W13Text + $l + [Environment]::NewLine }
    if ($script:W06Text.Trim().Length -eq 0) { throw ('W06 contract script read back empty: ' + $script:W06) }
    if ($script:W13Text.Trim().Length -eq 0) { throw ('W13 contract script read back empty: ' + $script:W13) }
  }

  It 'BIND-27: W06 exposes the optional binding parameters and resolves the capture deterministically' {
    foreach ($p in @('CapturePackageDir', 'CaptureDirectory', 'CaptureSummaryPath', 'CaptureExactPath', 'OrchestrationRunId', 'W09PackageDir')) {
      $script:W06Text | Should -Match ('\[string\]\$' + $p + ' =')
    }
    $script:W06Text | Should -Match 'Find-StlW09CaptureDirectory -CaptureRoot \$captureRoot'
    $script:W06Text | Should -Match 'capture-binding-resolved'
    $script:W06Text | Should -Match 'capture-summary-revision'
  }

  It 'BIND-27a: W06 resolves the capture ONLY under the supplied W09 package and requires the run id' {
    # -CapturePackageDir is a W09 PACKAGE: resolution is scoped to <pkg>\output\capture
    $script:W06Text | Should -Match 'Find-StlW09CaptureDirectory -CaptureRoot \(Join-Path \$CapturePackageDir ''output\\capture''\)'
    $script:W06Text | Should -Match 'the supplied -CapturePackageDir carries no usable capture under output\\capture'
    # the resolved capture must live inside that package (a capture from another package is refused)
    $script:W06Text | Should -Match 'capture-under-w09-package'
    $script:W06Text | Should -Match 'Test-StlPathUnder -Path \$captureResolved\.CaptureDir -Parent \$W09PackageDir'
    $script:W06Text | Should -Match 'not inside the supplied -W09PackageDir'
    # an orchestrated measurement without a run id would write an unidentifiable binding: refuse
    $script:W06Text | Should -Match 'requires -OrchestrationRunId together with -W09PackageDir'
    $script:W06Text | Should -Match 'unidentifiable binding record'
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
    $script:W06Text | Should -Match 'boundary-respected'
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
    $script:W13Text | Should -Match 'observations-dir-exists'
    $script:W13Text | Should -Match 'nothing is substituted for it'
    # the guard must record FAIL *and* set the script result to BLOCKED (a FAIL-with-continue would
    # let W13 run against a path that does not exist)
    $script:W13Text | Should -Match ([regex]::Escape('Add-StlCheck -Id ''observations-dir-exists'' -Ok $false'))
    $iGuardFail = $script:W13Text.IndexOf('observations-dir-exists')
    $iGuardBlocked = $script:W13Text.IndexOf('nothing is substituted for it')
    $iGuardReset = $script:W13Text.IndexOf('$obs = ' + [char]39 + [char]39)
    ($iGuardFail -ge 0 -and $iGuardBlocked -gt $iGuardFail) | Should -BeTrue -Because 'the guard must set BLOCKED immediately after recording the failed check'
    ($iGuardReset -ge 0) | Should -BeTrue -Because 'the rejected path must be cleared so no later read can use it'
    # the emptiness guard must exist before any Get-ChildItem on the observations path
    # literal needles: single quotes, so $obs / $path are NOT interpolated away by PowerShell
    $iGuard = $script:W13Text.IndexOf('if ([string]::IsNullOrWhiteSpace($obs)) { $obs = '''' }')
    $iScan = $script:W13Text.IndexOf('Get-ChildItem -LiteralPath $obs -Recurse -File -Filter ''quote-response.json''')
    ($iGuard -ge 0 -and $iScan -gt $iGuard) | Should -BeTrue -Because 'an empty observations path must never reach Get-ChildItem'
    # and the scan itself must be inside an emptiness guard, not merely later in the file
    $script:W13Text | Should -Match ([regex]::Escape('if ($obs -ne ' + [char]39 + [char]39 + ') {')) -Because 'the observations scan must be skipped entirely for an empty/absent path'
  }

  It 'BIND-32: W13 keeps the newest-capture / newest-observations discovery ONLY for standalone runs' {
    $script:W13Text | Should -Match 'STANDALONE_DISCOVERY'
    # LITERAL regex: single quotes keep $bindingMode / $exact as regex-escaped dollars. Inside double
    # quotes PowerShell expanded both to '' and the pattern became "if ( -eq 'STANDALONE_DISCOVERY')..."
    $script:W13Text | Should -Match 'if \(\$bindingMode -eq ''STANDALONE_DISCOVERY''\) \{\s*\r?\n\s*\$exact = Find-NewestFile'
    $script:W13Text | Should -Match '\$obs = Find-NewestDir -Root \$stlRoot -LeafName ''observations'''
    # the discovery calls must sit INSIDE the standalone branch, never in the explicit branch
    # single-quoted needles again: a double-quoted needle would expand $bindingMode to '' and search
    # for "if ( -eq 'EXPLICIT_SAME_RUN_BINDING') {", which never matches.
    $explicitIndex = $script:W13Text.IndexOf('if ($bindingMode -eq ''EXPLICIT_SAME_RUN_BINDING'') {')
    $standaloneIndex = $script:W13Text.IndexOf('if ($bindingMode -eq ''STANDALONE_DISCOVERY'') {')
    $discoveryIndex = $script:W13Text.IndexOf('$exact = Find-NewestFile')
    ($explicitIndex -ge 0 -and $standaloneIndex -gt $explicitIndex -and $discoveryIndex -gt $standaloneIndex) | Should -BeTrue -Because 'discovery must only run in the standalone branch'
  }

  It 'BIND-33: W13 re-verifies the binding and keeps the captured-identity association checks' {
    $script:W13Text | Should -Match 'Test-StlSameRunCaptureBinding -BindingPath \$W06BindingPath'
    $script:W13Text | Should -Match 'observations-bound-to-capture'
    $script:W13Text | Should -Match 'CAPTURED_IDENTITY_MISMATCH'
    $script:W13Text | Should -Match 'A successful npx exit is never treated as binding' -Because 'the binding must never be inferred from a process exit code'
  }

  It 'BIND-33a: W13 refuses a different run id, a missing run id, and a separately discovered capture' {
    # -OrchestrationRunId and -W06BindingPath are REQUIRED in explicit mode (they can no longer be
    # omitted, which used to degrade the same-run claim to capture identity alone)
    $script:W13Text | Should -Match '''-OrchestrationRunId'''
    $script:W13Text | Should -Match '''-W06BindingPath'''
    $script:W13Text | Should -Match 'if \(\[string\]::IsNullOrWhiteSpace\(\$OrchestrationRunId\)\) \{ \$missingInputs\.Add'
    # a different run id is a refusal ...
    $script:W13Text | Should -Match 'not to this run'
    # ... and so is an EMPTY one (it used to pass the binding check by capture identity alone)
    $script:W13Text | Should -Match 'carries no orchestration run id'
    $script:W13Text | Should -Match 'if \(\$boundRun -ne \$OrchestrationRunId\)'
    # the discovery branch stays unreachable while explicit binding is active
    $iExplicit = $script:W13Text.IndexOf('if ($bindingMode -eq ''EXPLICIT_SAME_RUN_BINDING'') {')
    $iStandalone = $script:W13Text.IndexOf('if ($bindingMode -eq ''STANDALONE_DISCOVERY'') {')
    ($iExplicit -ge 0 -and $iStandalone -gt $iExplicit) | Should -BeTrue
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
