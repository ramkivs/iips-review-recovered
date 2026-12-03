<#
.SYNOPSIS
  Pester 5 regression suite for the W03/W04 evidence-readback helpers in STL-HELPERS.psm1:
  Read-StlJson pipeline-shape contract, W03 execution evidence readback, accepted-capture
  discovery, and the W04 evidence-bases comparison over the committed fixtures.

.DESCRIPTION
  Run on the Windows host (Windows PowerShell 5.1 + Pester 5.x):

    Invoke-Pester .\STL-SCRIPTS-W03.Tests.ps1

  Regression context (host failure, 26 passed / 7 failed in STL-SCRIPTS.Tests.ps1):
  Read-StlJson emitted the parsed value with `Write-Output -NoEnumerate $value`.
  Windows PowerShell 5.1 binds Write-Output's InputObject parameter as PSObject[] and
  passes it through under -NoEnumerate (upstream fixed this only in PowerShell 6.2,
  issues #5955/#9069), so an OBJECT-ROOT JSON came out as a ONE-ELEMENT ARRAY.
  Member access kept working via member enumeration (Result='PASS', Revision=4 looked
  fine) while every `$x.PSObject.Properties['name']` existence guard read as absent:
  ManifestVerifyOk=$false although manifest-verify.json validates Ok=true (9/9), and
  Find-StlAcceptedCaptureOfRecord could not see captureId, so the accepted revision-1
  capture "did not exist" (failures at the W04 fixture Its and targeted 11/13/15).
  These tests pin the corrected contract: object roots return the object itself;
  array roots (empty/singleton/multi-item) return the array as ONE item; literal null
  and empty files yield nothing.

  This file is a Pester TEST file (*.Tests.ps1): package discovery in STL-SCRIPTS.Tests.ps1
  classifies every *.Tests.ps1 as NON-EXECUTABLE. Fixtures under tests\fixtures\w04 are
  committed synthetic test vectors ("SYNTHETIC TEST VECTOR - not live owner data");
  no network, no host paths, no live data are touched.

  Null-handling contract (Pester 5.7.1 / PS 5.1): every pipeline stage filters nulls with
  `Where-Object { $null -ne $_ }` before any member access, so blank lines cannot throw.
#>

Describe 'STL W03 - Read-StlJson pipeline-shape contract + W04 evidence readback (regression)' {

  BeforeAll {
    Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ } | Remove-Module -Force -ErrorAction SilentlyContinue
    $script:StlModule = Import-Module -Name (Join-Path $PSScriptRoot 'STL-HELPERS.psm1') -Force -PassThru -DisableNameChecking
    $script:ModPath = Join-Path $PSScriptRoot 'STL-HELPERS.psm1'
    $script:Fx = Join-Path $PSScriptRoot 'tests\fixtures\w04'
    $script:ManifestVerify = Join-Path $script:Fx 'evidence\snapshot-to-live\02-W03\STL-02-W03-20261125T100309Z\manifest-verify.json'
    $script:CaptureSummary = Join-Path $script:Fx 'evidence\snapshot-to-live\02-W03\STL-02-W03-20261125T100309Z\output\capture-summary.json'
    $script:W03EvidenceRoot = Join-Path $script:Fx 'evidence'
  }

  It 'W03-1: STL-HELPERS.psm1 parses with ZERO errors via the real PowerShell parser' {
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($script:ModPath, [ref]$tokens, [ref]$errors)
    @($errors | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because (@($errors | Where-Object { $null -ne $_ } | ForEach-Object { $_.Message }) -join ' | ')
  }

  It 'W03-2: object-root JSON returns the object itself - not a one-element collection (the 5.1 -NoEnumerate regression)' {
    $v = Read-StlJson -Path $script:ManifestVerify
    $null -ne $v | Should -Be $true
    ($v -is [System.Array]) | Should -Be $false -Because 'an object-root document must never arrive as a collection'
    $null -ne $v.PSObject.Properties['Ok'] | Should -Be $true -Because 'property-existence guards are how the helpers read JSON; member enumeration must not be required'
    $v.Ok | Should -Be $true
    $v.FileCount | Should -Be 9
    $v.Verified | Should -Be 9
    @($v.PSObject.Properties.Name) | Should -Contain 'CheckedAtUtc'
  }

  It 'W03-3: nested object reads through the guards the helpers use (portfolio.revision / holdingsCountReported)' {
    $v = Read-StlJson -Path $script:CaptureSummary
    ($v -is [System.Array]) | Should -Be $false
    $null -ne $v.PSObject.Properties['portfolio'] | Should -Be $true
    $v.portfolio.revision | Should -Be 4
    $v.portfolio.holdingsCountReported | Should -Be 65
    $v.portfolio.holdingsArrayLength | Should -Be 65
  }

  It 'W03-4: array roots return the ARRAY as one item - empty, singleton and multi-item (singleton must not collapse to the bare element)' {
    $empty = Join-Path $TestDrive 'empty.json'
    $one = Join-Path $TestDrive 'one.json'
    $three = Join-Path $TestDrive 'three.json'
    [System.IO.File]::WriteAllText($empty, '[]', (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($one, '[{"n": 1}]', (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($three, '[{"n": 1}, {"n": 2}, {"n": 3}]', (New-Object System.Text.UTF8Encoding($false)))

    $v0 = Read-StlJson -Path $empty
    $null -ne $v0 | Should -Be $true
    ($v0 -is [System.Array]) | Should -Be $true
    $v0.Count | Should -Be 0

    $v1 = Read-StlJson -Path $one
    $null -ne $v1 | Should -Be $true
    ($v1 -is [System.Array]) | Should -Be $true -Because 'a singleton JSON array must stay an array, not collapse to the element'
    $v1.Count | Should -Be 1
    $v1[0].n | Should -Be 1

    $v2 = Read-StlJson -Path $three
    ($v2 -is [System.Array]) | Should -Be $true
    $v2.Count | Should -Be 3
    $v2[2].n | Should -Be 3
  }

  It 'W03-5: literal null and empty/whitespace files yield NOTHING (caller sees $null, never a wrapper)' {
    $nullFile = Join-Path $TestDrive 'null.json'
    $emptyFile = Join-Path $TestDrive 'zero.json'
    $wsFile = Join-Path $TestDrive 'ws.json'
    [System.IO.File]::WriteAllText($nullFile, "null`n", (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($emptyFile, '', (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($wsFile, "  `t`r`n  ", (New-Object System.Text.UTF8Encoding($false)))

    $n = Read-StlJson -Path $nullFile
    $null -eq $n | Should -Be $true
    $e = Read-StlJson -Path $emptyFile
    $null -eq $e | Should -Be $true
    $w = Read-StlJson -Path $wsFile
    $null -eq $w | Should -Be $true
  }

  It 'W03-6: scalar roots come through as scalars (string / number / boolean)' {
    $s = Join-Path $TestDrive 'str.json'
    $n = Join-Path $TestDrive 'num.json'
    $b = Join-Path $TestDrive 'bool.json'
    [System.IO.File]::WriteAllText($s, '"hello"', (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($n, '5', (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($b, 'true', (New-Object System.Text.UTF8Encoding($false)))

    (Read-StlJson -Path $s) | Should -Be 'hello'
    (Read-StlJson -Path $n) | Should -Be 5
    (Read-StlJson -Path $b) | Should -Be $true
  }

  It 'W03-7: Get-StlW03ExecutionEvidence over the committed fixture - manifest-verify.json is read back exactly (Ok=true => ManifestVerifyOk=$true)' {
    $w03 = Get-StlW03ExecutionEvidence -EvidenceRoot $script:W03EvidenceRoot -ExecutionId 'STL-02-W03-20261125T100309Z'
    $w03.Found | Should -Be $true
    $w03.Result | Should -Be 'PASS'
    $w03.ManifestVerifyOk | Should -Be $true -Because 'the exact execution manifest-verify.json (Ok=true, FileCount=9, Verified=9) is read, not a wrapper of it'
    $w03.ManifestVerifyFileCount | Should -Be 9
    $w03.ManifestVerifyVerified | Should -Be 9
    $w03.ManifestVerifySource | Should -Be 'manifest-verify.json'
    $w03.ManifestVerifyResultJsonOk | Should -Be $true
    $w03.FailedCheckCount | Should -Be 0
    $w03.Revision | Should -Be 4
    $w03.HoldingsCount | Should -Be 65
    ($w03.ManifestVerifyFile -ne '') | Should -Be $true
  }

  It 'W03-8: Find-StlAcceptedCaptureOfRecord over the committed fixture - accepted revision-1 capture located by full id and by prefix (the not-found regression)' {
    $byFullId = Find-StlAcceptedCaptureOfRecord -SearchRoots @((Join-Path $script:Fx 'captures')) -CaptureId 'd1992178-e6e6-4f52-b70a-046db66c446a' -CaptureIdPrefix 'd1992178' -ExpectedRevision 1
    $byFullId.Found | Should -Be $true
    $byFullId.CaptureId | Should -Be 'd1992178-e6e6-4f52-b70a-046db66c446a'
    $byFullId.Revision | Should -Be 1
    $byFullId.Status | Should -Be 'located'
    $null -ne $byFullId.Summary.PSObject.Properties['captureId'] | Should -Be $true
    $byFullId.Summary.captureId | Should -Be 'd1992178-e6e6-4f52-b70a-046db66c446a'
    $byFullId.Summary.portfolio.holdingsCountReported | Should -Be 64
    $byFullId.Summary.portfolio.holdingsArrayLength | Should -Be 64

    $byPrefix = Find-StlAcceptedCaptureOfRecord -SearchRoots @((Join-Path $script:Fx 'captures')) -CaptureIdPrefix 'd1992178' -ExpectedRevision 1
    $byPrefix.Found | Should -Be $true
    $byPrefix.Revision | Should -Be 1
  }

  It 'W03-9: Compare-StlW04EvidenceBases over the committed fixtures - census 64/1/63 PRESERVED as historical evidence; the rev-1 census cannot satisfy the APPROVED revision-5 bar (the cardinality regression)' {
    $acc = Find-StlAcceptedCaptureOfRecord -SearchRoots @((Join-Path $script:Fx 'captures')) -CaptureIdPrefix 'd1992178' -ExpectedRevision 1
    # the APPROVED current revision-5 capture of record (2026-12-03 re-baselining) - supplied so the
    # CURRENT basis is located; the rev-1 census still fails the CURRENT bar (recorded, never relabeled)
    $cur = Find-StlAcceptedCaptureOfRecord -SearchRoots @((Join-Path $script:Fx 'captures-rev5')) -CaptureId 'e2a3247e-064a-4733-9d00-4197bea2b47f' -CaptureIdPrefix 'e2a3247e' -ExpectedRevision 5
    $cur.Found | Should -Be $true
    $w03 = Get-StlW03ExecutionEvidence -EvidenceRoot $script:W03EvidenceRoot -ExecutionId 'STL-02-W03-20261125T100309Z'
    $cov = Read-StlJson -Path (Join-Path $script:Fx 'coverage-route-response.json')
    $revs = Read-StlJson -Path (Join-Path $script:Fx 'api-revisions.json')
    $cmp = Compare-StlW04EvidenceBases -AcceptedSummary $acc.Summary -CurrentAcceptedSummary $cur.Summary -W03Evidence $w03 -CoverageResponse $cov -RevisionsResponse $revs -RevisionsStatus 200 -PortfolioId 'DHAN_PORTFOLIO'
    $cmp.Ok | Should -Be $false -Because 'the preserved revision-1 census (1/64) does not satisfy the APPROVED revision-5 current bar (65/65/0) - the 2026-12-03 re-baselining; historical facts preserved, never relabeled'
    $cmp.HelperVersion | Should -Be '3.1-current-census'
    $cmp.AcceptedBaselinePresent | Should -Be $true
    $cmp.CurrentBaselinePresent | Should -Be $true
    $cmp.CoverageAvailable | Should -Be $true
    $cmp.CoverageTotalItems | Should -Be 65
    $cmp.CoverageInScopeRows | Should -Be 64
    $cmp.CensusOk | Should -Be $false -Because 'rev-1 recount = 1 resolved / 63 unresolved vs the rev-5 bar of 65/0'
    @($cmp.ProblemCodes | Where-Object { $_ -eq 'CURRENT_CENSUS_MISMATCH' }).Count | Should -Be 1
    $cmp.ResolvedCount | Should -Be 1
    $cmp.UnresolvedCount | Should -Be 63
    $cmp.LiveResolvedSecurityId | Should -Be 'ISIN:INE415A01038:EQ'
    $cmp.AcceptedRevision | Should -Be 1
    $cmp.MaxRevisionInHistory | Should -Be 4
  }

  It 'W03-10: regression pin - STL-HELPERS.psm1 Read-StlJson emits objects with a plain write and -NoEnumerate only for collections' {
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $script:ModPath | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'Write-Output \$value' -Because 'scalar/object roots must be emitted with a plain write (the Windows PowerShell 5.1 wrap regression)'
    $text | Should -Match 'Write-Output -NoEnumerate \$items' -Because '-NoEnumerate is valid only for collections, and only for them'
    $body = [regex]::Match($text, '(?s)function Read-StlJson \{.*?\n\}').Value
    $body | Should -Not -Match 'Write-Output -NoEnumerate \$value\b' -Because 'the exact historical failure mode'
  }
}
