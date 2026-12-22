<#
.SYNOPSIS
  Push operator-supplied raw filing PDFs into the repository on a NEW evidence branch.

.DESCRIPTION
  Copies PDF files from an operator raw-filings folder (default:
  G:\W05_Filings\UTILITIES\raw) into an evidence bundle directory in the repo
  (default: evidence\real-issuer\W11-EV-UTILITIES-INTAKE\raw), commits them on a
  new branch (default: evidence/utilities-intake-raw, created from origin/main),
  and pushes the branch. Optionally opens a pull request (never merges).

  Modelled on the operator pattern of push-healthcare-intake.ps1: copy raw PDFs
  -> new evidence branch -> commit -> push. This copy is parameterised so it can
  be reused for any intake (healthcare, next utilities leg, energy, ...): change
  -SourceDir, -BundleDir, -BranchName and -CommitMessage only.

  Safety: stages ONLY the bundle folder, and aborts only if tracked files
  are modified (those can block the branch switch). Untracked files are
  left untouched. Supports -WhatIf for a dry run.

.EXAMPLE
  # Utilities (defaults as above):
  powershell -ExecutionPolicy Bypass -File scripts\push-utilities-intake.ps1

.EXAMPLE
  # Dry run first:
  powershell -ExecutionPolicy Bypass -File scripts\push-utilities-intake.ps1 -WhatIf

.EXAMPLE
  # Reuse for a healthcare raw drop:
  powershell -ExecutionPolicy Bypass -File scripts\push-utilities-intake.ps1 `
    -SourceDir 'G:\W05_Filings\HEALTHCARE\raw' `
    -BundleDir 'evidence\real-issuer\W11-EV-HEALTHCARE-INTAKE\raw' `
    -BranchName 'evidence/healthcare-intake-raw' `
    -CommitMessage 'Healthcare intake: raw filing PDFs (operator-supplied)'

.EXAMPLE
  # ...and open a PR (prepared only, never merged) with:
  ... -CreatePR -PRTitle 'Utilities intake raw PDFs (operator-supplied)'

.NOTES
  Prerequisites: git on PATH; run from anywhere (repo root is auto-detected
  from the script location unless -RepoRoot is given); 'gh' CLI only needed
  when -CreatePR is used. PDFs are committed as-is (binary) - keep drops to
  filing PDFs only; the bundle manifest (utl-corpus-manifest.json) binds them
  by SHA-256, so do not rename files after hashing.
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Operator raw-filings folder holding the PDFs to push.
    [string]$SourceDir = 'G:\W05_Filings\UTILITIES\raw',

    # Repo evidence bundle folder (relative to repo root) receiving the copies.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-UTILITIES-INTAKE\raw',

    # New evidence branch to create from origin/<BaseBranch> and push.
    [string]$BranchName = 'evidence/utilities-intake-raw',

    # Branch the evidence branch is created from.
    [string]$BaseBranch = 'main',

    # Optional explicit file list (names inside SourceDir). Default: all *.pdf.
    [string[]]$Files = @(),

    # Optional extra files (by name, from SourceDir) to copy alongside PDFs,
    # e.g. -ExtraFiles 'utilities_manifest.json'.
    [string[]]$ExtraFiles = @(),

    # Optional exclusion list (file names) applied to the *.pdf sweep,
    # e.g. -ExcludeFiles 'UTL-L2B-TAT-FY24.pdf' for refused-archetype files.
    [string[]]$ExcludeFiles = @(),

    [string]$CommitMessage = 'Utilities intake: raw filing PDFs (operator-supplied, hash-bound in bundle corpus manifest)',

    # Repo root override. Default: parent folder of this script's folder.
    [string]$RepoRoot = '',

    # Open a pull request after pushing (prepared only - this script never merges).
    [switch]$CreatePR,
    [string]$PRTitle = 'Utilities intake raw PDFs (operator-supplied)'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

# --- Resolve repo root -------------------------------------------------------
if (-not $RepoRoot) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
}
Push-Location $RepoRoot
try {
    Write-Host "Repo root : $RepoRoot"
    Write-Host "SourceDir : $SourceDir"
    Write-Host "BundleDir : $BundleDir (under repo root)"
    Write-Host "Branch    : $BranchName (from origin/$BaseBranch)"
    Write-Host ''

    # --- Validate source -----------------------------------------------------
    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir (plug in the drive / fix the path, or pass -SourceDir)."
    }
    $sourceFiles = @()
    if ($Files.Count -gt 0) {
        foreach ($name in $Files) {
            $p = Join-Path $SourceDir $name
            if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Listed file not found: $p" }
            $sourceFiles += Get-Item -LiteralPath $p
        }
    } else {
        $sourceFiles = @(Get-ChildItem -LiteralPath $SourceDir -Filter '*.pdf' -File | Sort-Object Name)
    }
    foreach ($name in $ExtraFiles) {
        $p = Join-Path $SourceDir $name
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Extra file not found: $p" }
        $sourceFiles += Get-Item -LiteralPath $p
    }
    if ($sourceFiles.Count -eq 0) { throw "No files to copy in $SourceDir (expected *.pdf files, or pass -Files)." }
    Write-Host "Files to push ($($sourceFiles.Count)):"
    foreach ($f in $sourceFiles) {
        # .NET SHA-256 (Get-FileHash returns a property-less placeholder under -WhatIf on PS 5.1)
        $sha256 = [System.Security.Cryptography.SHA256]::Create()
        $stream = $null
        try {
            $stream = [System.IO.File]::OpenRead($f.FullName)
            $hash = ([System.BitConverter]::ToString($sha256.ComputeHash($stream)) -replace '-', '')
        }
        finally {
            if ($null -ne $stream) { $stream.Close() }
            $sha256.Dispose()
        }
        Write-Host ('  {0,-42} {1,12:N0} bytes  sha256:{2}...' -f $f.Name, $f.Length, $hash.Substring(0, 16))
    }
    Write-Host ''

    if ($ExcludeFiles.Count -gt 0) {
        $before = $sourceFiles.Count
        $sourceFiles = @($sourceFiles | Where-Object { $ExcludeFiles -notcontains $_.Name })
        if ($sourceFiles.Count -ne $before) { Write-Host "Excluded $($before - $sourceFiles.Count) file(s) via -ExcludeFiles." }
        if ($sourceFiles.Count -eq 0) { throw 'No files left after exclusions.' }
    }

    # --- Guard: tracked modifications block the branch switch ------------------
    # Untracked files are fine (they are left untouched; only $BundleDir is
    # ever staged). Tracked modifications can block `git checkout`, so stop.
    git fetch origin $BaseBranch | Out-Null
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Branch ----------------------------------------------------------------
    Invoke-Step "git checkout -B $BranchName origin/$BaseBranch" {
        $existing = git branch --list $BranchName
        if ($existing) {
            git checkout $BranchName | Out-Null
            Write-Host "Switched to existing local branch $BranchName"
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            Write-Host "Created branch $BranchName from origin/$BaseBranch"
        }
    }

    # --- Copy into bundle -------------------------------------------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "New-Item -ItemType Directory -Force $targetDir; copy $($sourceFiles.Count) file(s)" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($f in $sourceFiles) {
            Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $targetDir $f.Name) -Force
        }
        Write-Host "Copied $($sourceFiles.Count) file(s) to $BundleDir"
    }

    # --- Stage + commit ---------------------------------------------------------
    Invoke-Step "git add $BundleDir; git commit" {
        git add -- $BundleDir
        $staged = git diff --cached --name-only
        if (-not $staged) {
            Write-Host 'Nothing new to commit (bundle already up to date on this branch).'
        } else {
            git commit -m $CommitMessage | Out-Null
            Write-Host "Committed:"
            git log -1 --oneline
        }
    }

    # --- Push ---------------------------------------------------------------------
    Invoke-Step "git push -u origin $BranchName" {
        git push -u origin $BranchName
    }

    # --- Optional PR (prepared only, never merged) --------------------------------
    if ($CreatePR) {
        Invoke-Step "gh pr create --base $BaseBranch --head $BranchName" {
            $url = gh pr create --base $BaseBranch --head $BranchName --title $PRTitle `
                --body 'Operator-supplied raw filing PDFs for the evidence bundle (hash-bound in the bundle corpus manifest). Prepared per PA instruction; not for merge yet.'
            Write-Host "PR prepared (NOT merged): $url"
        }
    }

    Write-Host ''
    Write-Host 'Done. Branch pushed (not merged). Next: verify hashes against the bundle manifest on that branch.'
}
finally {
    Pop-Location
}
