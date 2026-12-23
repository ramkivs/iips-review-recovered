<#
.SYNOPSIS
  Check the five Auto E-06 filings against their recorded SHA-256, then push them on a new evidence branch.

.DESCRIPTION
  Wraps push-utilities-intake.ps1. Stops before touching git if a file is missing or its size or hash differs.
  After the push it checks that each committed file is byte-identical to the source and that GitHub has the commit.
  Never merges. Supports -WhatIf.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-auto-intake.ps1 -WhatIf
  powershell -ExecutionPolicy Bypass -File scripts\push-auto-intake.ps1
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$SourceDir = 'G:\W05_Filings\AUTO\raw',
    [string]$BranchName = 'evidence/auto-intake-raw'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$bundle = 'evidence/real-issuer/W11-EV-AUTO-INTAKE/raw'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

# Name, bytes and SHA-256 as reported by the operator on 2026-12-23.
$expected = @(
    @{ Name = 'AUTO-HYUNDAI-FY24.pdf';     Bytes = 2309842;  Sha = '1a13d415f94f853908dd9947aaeaac552244cb5bcaf88ed2e705a6112452a3bc' }
    @{ Name = 'AUTO-HYUNDAI-RHP-2024.pdf'; Bytes = 10634769; Sha = '4403ba7da8373c0196175c885857132629b1e00583e21f53d656d62f38f988a2' }
    @{ Name = 'AUTO-MARUTI-FY25.pdf';      Bytes = 24811827; Sha = 'b4319a11bf00c1649ad26e40f6d19374a014f29ef6c464eeb747087140299ced' }
    @{ Name = 'AUTO-SML-FY25.pdf';         Bytes = 3722674;  Sha = '107defcc4f41616d43976573deaa77a98b27b8a31552acc9b6a7f3b2057f64e5' }
    @{ Name = 'AUTO-TATAMOTORS-FY23.htm';  Bytes = 13189831; Sha = '4e1b4d310b42713cfef468bb16d23e578e4337e02df6f3e5834bcf752b552236' }
)

function Get-Sha256([string]$Path) {
    # .NET, because Get-FileHash misbehaves under -WhatIf on PowerShell 5.1.
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($Path)
    try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
    finally { $stream.Close(); $sha.Dispose() }
}

# --- 1. Check every source file ----------------------------------------------
$problems = @()
foreach ($e in $expected) {
    $path = Join-Path $SourceDir $e.Name
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { $problems += "$($e.Name): not found in $SourceDir"; continue }
    $size = (Get-Item -LiteralPath $path).Length
    if ($size -ne $e.Bytes) { $problems += "$($e.Name): $size bytes, expected $($e.Bytes)"; continue }
    if ((Get-Sha256 $path) -ne $e.Sha) { $problems += "$($e.Name): SHA-256 differs"; continue }
    Write-Host "OK  $($e.Name)"
}
if ($problems.Count -gt 0) { throw "Nothing pushed. Fix these first:`n$($problems -join "`n")" }

# --- 2. Copy, commit and push --------------------------------------------------
Push-Location $repoRoot
try {
    # Keep the .htm bytes unchanged: main must already carry the .gitattributes rule.
    git fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'git fetch failed. Nothing pushed.' }
    $rule = @(git show origin/main:.gitattributes | Where-Object { $_ -like "$bundle/AUTO-TATAMOTORS-FY23.htm*-text*" })
    if ($rule.Count -eq 0) { throw 'origin/main has no .gitattributes rule for the Tata file. Nothing pushed.' }

    & (Join-Path $PSScriptRoot 'push-utilities-intake.ps1') `
        -SourceDir $SourceDir `
        -BundleDir ($bundle -replace '/', '\') `
        -BranchName $BranchName `
        -Files @($expected | ForEach-Object { $_.Name }) `
        -CommitMessage 'Auto E-06 intake: five raw filings (operator-supplied)' `
        -RepoRoot $repoRoot `
        -WhatIf:$WhatIfPreference

    if ($WhatIfPreference) {
        Write-Host ''
        Write-Host 'DRY RUN: all five files match. Nothing was copied, committed or pushed (ignore "Done" above).'
        return
    }

    # --- 3. Confirm what was committed and pushed --------------------------------
    foreach ($e in $expected) {
        $want = git hash-object --no-filters (Join-Path $SourceDir $e.Name)
        $have = git rev-parse --verify --quiet "refs/heads/${BranchName}:$bundle/$($e.Name)"
        if (-not $have -or $have -ne $want) { throw "$($e.Name): the committed copy is missing or differs from the source." }
    }
    $local = git rev-parse "refs/heads/$BranchName"
    $remote = @(git ls-remote origin "refs/heads/$BranchName")
    if ($remote.Count -eq 0 -or ($remote[0] -split '\s+')[0] -ne $local) { throw "GitHub does not have commit $local. The push failed." }

    Write-Host ''
    Write-Host "SUCCESS: five files on $BranchName, commit $local, identical to the source files."
}
finally { Pop-Location }
