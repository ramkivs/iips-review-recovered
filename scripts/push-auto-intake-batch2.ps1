<#
.SYNOPSIS
  Check the second batch of Auto E-06 filings (11 files) and add them to the existing evidence branch.

.DESCRIPTION
  1. Checks every file's size and SHA-256 against the operator manifest of 2026-12-23. Stops if any differ.
  2. Adds one commit on top of evidence/auto-intake-raw on GitHub and pushes it. Never forces, never merges.
  3. Confirms that GitHub has the commit.

  Does not switch branches or touch your working files: the commit is built in a temporary index.
  Files are stored byte for byte, with no line-ending conversion.
  Safe to run again: if the files are already on the branch it says so and stops.

  The Tata files are saved in the repository as AUTO-TATAMOTORS-FYxx.htm, to match the FY23 file and .gitattributes.
  AUTO-MARUTI-FY25.pdf replaces the 2025-26 report that was pushed under that name; that report is added as FY26.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-auto-intake-batch2.ps1 -WhatIf
  powershell -ExecutionPolicy Bypass -File scripts\push-auto-intake-batch2.ps1
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$SourceDir = 'G:\W05_Filings\AUTO\raw'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$branch = 'evidence/auto-intake-raw'
$bundle = 'evidence/real-issuer/W11-EV-AUTO-INTAKE/raw'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

# Name = file on your PC. Repo = name in the repository.
$expected = @(
    @{ Name = 'AUTO-MARUTI-FY24.pdf';  Repo = 'AUTO-MARUTI-FY24.pdf';     Bytes = 23866549; Sha = '14e4f2389010712f34e2a58e1d0b6e11d13c57ba77bab6f194703223fa6e8fee' }
    @{ Name = 'AUTO-MARUTI-FY25.pdf';  Repo = 'AUTO-MARUTI-FY25.pdf';     Bytes = 27401270; Sha = '441376e2bc74f9ab239b3d40f4070796096f2d5f3a35a7ff3068634cdcc4988a' }
    @{ Name = 'AUTO-MARUTI-FY26.pdf';  Repo = 'AUTO-MARUTI-FY26.pdf';     Bytes = 24811827; Sha = 'b4319a11bf00c1649ad26e40f6d19374a014f29ef6c464eeb747087140299ced' }
    @{ Name = 'AUTO-TATA-FY20.htm';    Repo = 'AUTO-TATAMOTORS-FY20.htm'; Bytes = 5283122;  Sha = 'b282a39bc74264d19ebcc6d8b0171211469829c2807db042fa708a3d14bd217b' }
    @{ Name = 'AUTO-TATA-FY21.htm';    Repo = 'AUTO-TATAMOTORS-FY21.htm'; Bytes = 5802011;  Sha = 'ae951ed3e3b63d5220c1ec2d4ce674e6b8e88c84d8bebc5a857cbfab12e578af' }
    @{ Name = 'AUTO-TATA-FY22.htm';    Repo = 'AUTO-TATAMOTORS-FY22.htm'; Bytes = 14833553; Sha = '5f8f7e579f1c1f8625d644264267521f51ce9d9eab96a7140b03162a1895c4f4' }
    @{ Name = 'AUTO-HYUNDAI-FY25.pdf'; Repo = 'AUTO-HYUNDAI-FY25.pdf';    Bytes = 16820874; Sha = '09af1b12b10900a1bf74f673d3af5e8d6a10a7705392011aed60929c5ffab2b8' }
    @{ Name = 'AUTO-HYUNDAI-FY26.pdf'; Repo = 'AUTO-HYUNDAI-FY26.pdf';    Bytes = 15929098; Sha = '9634573771f7539c6bda9c86750faf227eadd335f7c37ad8b95029cb29ca86c4' }
    @{ Name = 'AUTO-ATUL-FY18.pdf';    Repo = 'AUTO-ATUL-FY18.pdf';       Bytes = 5111437;  Sha = 'aff500010876756ae8ef70e4c45fce4672c24f9ef419bbe5c15999fe36c6694e' }
    @{ Name = 'AUTO-ATUL-FY19.pdf';    Repo = 'AUTO-ATUL-FY19.pdf';       Bytes = 10003022; Sha = '92b10ec5bf786804cd2c98a960a2dfd23004ce52fe712716050905ec64395c51' }
    @{ Name = 'AUTO-ATUL-FY20.pdf';    Repo = 'AUTO-ATUL-FY20.pdf';       Bytes = 12676671; Sha = 'b2bff255f3c6ff079dd20e63b4e15c208838eb47076b73639f9e0763071254f7' }
)

function Get-Sha256([string]$Path) {
    # .NET, because Get-FileHash misbehaves under -WhatIf on PowerShell 5.1.
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($Path)
    try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
    finally { $stream.Close(); $sha.Dispose() }
}

function Assert-Git([string]$What) {
    if ($LASTEXITCODE -ne 0) { throw "$What failed (git exit code $LASTEXITCODE)." }
}

# --- 1. Check every source file ----------------------------------------------
$problems = @()
foreach ($e in $expected) {
    $path = Join-Path $SourceDir $e.Name
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { $problems += "$($e.Name): not found in $SourceDir"; continue }
    $size = (Get-Item -LiteralPath $path).Length
    if ($size -ne $e.Bytes) { $problems += "$($e.Name): $size bytes, expected $($e.Bytes)"; continue }
    if ((Get-Sha256 $path) -ne $e.Sha) { $problems += "$($e.Name): SHA-256 differs"; continue }
    Write-Host "OK  $($e.Name) -> $($e.Repo)"
}
if ($problems.Count -gt 0) { throw "Nothing pushed. Fix these first:`n$($problems -join "`n")" }

$oldIndex = $env:GIT_INDEX_FILE
$tempIndex = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), 'auto-intake-' + [System.Guid]::NewGuid().ToString('N') + '.index')
Push-Location $repoRoot
try {
    # --- 2. Start from the branch as it is on GitHub ---------------------------
    git fetch origin "refs/heads/$branch"
    Assert-Git 'git fetch'
    $base = git rev-parse --verify FETCH_HEAD
    Assert-Git 'Reading the evidence branch'
    Write-Host "Branch $branch is at $base"

    if ($WhatIfPreference) {
        Write-Host ''
        Write-Host "DRY RUN: all $($expected.Count) files match. Nothing was committed or pushed."
        return
    }

    # --- 3. Build one commit in a temporary index ------------------------------
    $env:GIT_INDEX_FILE = $tempIndex
    git read-tree $base
    Assert-Git 'git read-tree'
    foreach ($e in $expected) {
        $blob = git hash-object -w --no-filters -- (Join-Path $SourceDir $e.Name)
        Assert-Git "Storing $($e.Name)"
        git update-index --add --cacheinfo "100644,$blob,$bundle/$($e.Repo)"
        Assert-Git "Adding $($e.Repo)"
    }
    $tree = git write-tree
    Assert-Git 'git write-tree'
    $baseTree = git show -s '--format=%T' $base
    Assert-Git 'Reading the base tree'
    if ($tree -eq $baseTree) {
        Write-Host ''
        Write-Host "ALREADY DONE: all $($expected.Count) files are on $branch, commit $base."
        return
    }
    $commit = git commit-tree $tree -p $base -m 'Auto E-06 intake: second batch, 11 raw filings (operator-supplied)' -m 'AUTO-MARUTI-FY25.pdf is now the 2024-25 report. The 2025-26 report pushed earlier under that name is AUTO-MARUTI-FY26.pdf.'
    Assert-Git 'git commit-tree'
    git diff-tree -r --no-renames --name-status $base $commit

    # --- 4. Push (fast-forward only) and confirm --------------------------------
    git push origin "${commit}:refs/heads/$branch"
    Assert-Git 'git push'
    $remote = @(git ls-remote origin "refs/heads/$branch")
    Assert-Git 'git ls-remote'
    if ($remote.Count -eq 0 -or ($remote[0] -split '\s+')[0] -ne $commit) { throw "GitHub does not show commit $commit on $branch." }

    Write-Host ''
    Write-Host "SUCCESS: $($expected.Count) files on $branch, commit $commit."
}
finally {
    $env:GIT_INDEX_FILE = $oldIndex
    if ([System.IO.File]::Exists($tempIndex)) { [System.IO.File]::Delete($tempIndex) }
    Pop-Location
}
