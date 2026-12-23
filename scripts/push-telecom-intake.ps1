<#
.SYNOPSIS
  Push operator-supplied Telecom E-06 raw filings into the repository on a NEW evidence branch.

.DESCRIPTION
  Copies the 18 files listed in the download manifest (13 annual reports + 5 NSE bhavcopy
  price files) from an operator raw-filings folder (default: G:\W05_Filings\TELECOM\raw) into
  the evidence bundle (default: evidence\real-issuer\W11-EV-TELECOM-INTAKE\raw), commits them
  on a new branch (default: evidence/telecom-intake-raw), and pushes the branch. Optionally
  opens a pull request (never merges).

  Telecom-specific addition over push-utilities-intake.ps1: when a download manifest CSV is
  found (or -Manifest is given), every row is verified against the source folder BEFORE
  anything is copied - Status must be OK, the byte count must match, and the SHA-256 must
  match (case-insensitive). Any mismatch aborts the run. The manifest is the ground truth of
  what was downloaded; the worksheet (telecom-intake-worksheet.json) carries the same hashes.

  The evidence branch is created from -BaseBranch (default: the scaffold branch, which holds
  W11-EV-TELECOM-INTAKE). The script aborts if that branch has no scaffold, because the raw
  files are meaningless without the worksheet the checker binds them to.

  Safety: stages ONLY the bundle folder, and aborts if tracked files are modified (those can
  block the branch switch). Untracked files are left untouched. Supports -WhatIf.

.EXAMPLE
  # Dry run first - verifies the manifest, then prints what would be pushed:
  powershell -ExecutionPolicy Bypass -File scripts\push-telecom-intake.ps1 -WhatIf

.EXAMPLE
  # Real run (manifest auto-detected as manifest*.csv in SourceDir):
  powershell -ExecutionPolicy Bypass -File scripts\push-telecom-intake.ps1

.EXAMPLE
  # Explicit manifest path, plus open a PR (prepared only, never merged):
  powershell -ExecutionPolicy Bypass -File scripts\push-telecom-intake.ps1 `
    -Manifest 'G:\W05_Filings\TELECOM\raw\manifest-TL-20261223-163324.csv' -CreatePR

.NOTES
  Prerequisites: git on PATH; run from anywhere (repo root is auto-detected from the script
  location unless -RepoRoot is given); 'gh' CLI only needed when -CreatePR is used. Files are
  committed as-is (binary) - keep the drop to the manifest files only; do not rename files
  after hashing. GitHub rejects files over 100 MB: report it rather than compressing, which
  changes the hash.
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Operator raw-filings folder holding the downloaded files.
    [string]$SourceDir = 'G:\W05_Filings\TELECOM\raw',

    # Repo evidence bundle folder (relative to repo root) receiving the copies.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-TELECOM-INTAKE\raw',

    # New evidence branch to create from origin/<BaseBranch> and push.
    [string]$BranchName = 'evidence/telecom-intake-raw',

    # Branch the evidence branch is created from. Must already contain the
    # W11-EV-TELECOM-INTAKE scaffold (spec + worksheet).
    [string]$BaseBranch = 'arena/14a06eb7-iips-review-recovered',

    # Download manifest CSV (columns: File, Status, Bytes, SizeMB, SHA256, Source).
    # Default: auto-detect a manifest*.csv in SourceDir. When found, it is the authoritative
    # file list and every row is hash/byte-verified before copying.
    [string]$Manifest = '',

    # Fail if no manifest is found or given, instead of falling back to *.pdf + -ExtraFiles.
    [switch]$RequireManifest,

    # Optional extra files (by name, from SourceDir) to copy alongside the manifest set.
    [string[]]$ExtraFiles = @(),

    [string]$CommitMessage = 'Telecom E-06 intake: raw filings (operator-supplied, manifest hash-verified)',

    # Repo root override. Default: parent folder of this script's folder.
    [string]$RepoRoot = '',

    # Open a pull request after pushing (prepared only - this script never merges).
    [switch]$CreatePR,
    [string]$PRTitle = 'Telecom E-06 intake: raw filings (operator-supplied)'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([System.IO.FileInfo]$File)
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($File.FullName)
        return ([System.BitConverter]::ToString($sha256.ComputeHash($stream)) -replace '-', '')
    } finally {
        if ($null -ne $stream) { $stream.Close() }
        $sha256.Dispose()
    }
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

    # --- Locate the manifest -------------------------------------------------
    if (-not $Manifest) {
        $found = @(Get-ChildItem -LiteralPath $SourceDir -Filter 'manifest*.csv' -File -ErrorAction SilentlyContinue)
        if ($found.Count -eq 1) { $Manifest = $found[0].FullName }
        elseif ($found.Count -gt 1) { throw "Multiple manifest*.csv files in $SourceDir - pass -Manifest explicitly." }
    }
    $manifestRows = $null
    if ($Manifest) {
        if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) { throw "Manifest not found: $Manifest" }
        $manifestRows = @(Import-Csv -LiteralPath $Manifest)
        Write-Host "Manifest  : $Manifest ($($manifestRows.Count) rows)"
    } elseif ($RequireManifest) {
        throw "No manifest found in $SourceDir and -Manifest was not given."
    } else {
        Write-Host 'Manifest  : (none found - falling back to *.pdf + -ExtraFiles)'
    }
    Write-Host ''

    # --- Validate source -----------------------------------------------------
    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir (plug in the drive / fix the path, or pass -SourceDir)."
    }
    $sourceFiles = @()
    if ($manifestRows) {
        $problems = @()
        foreach ($row in $manifestRows) {
            $name = $row.File
            if ($row.Status -ne 'OK') { $problems += "${name}: Status is '$($row.Status)', not OK" }
            $p = Join-Path $SourceDir $name
            if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { $problems += "${name}: not found in $SourceDir"; continue }
            $item = Get-Item -LiteralPath $p
            if ([int64]$row.Bytes -ne $item.Length) { $problems += "${name}: manifest says $($row.Bytes) bytes, file has $($item.Length)" }
            $actual = Get-Sha256Hex $item
            if ($actual -ne $row.SHA256.ToUpperInvariant()) { $problems += "${name}: SHA-256 mismatch (manifest $($row.SHA256.Substring(0, 16))..., actual $($actual.Substring(0, 16))...)" }
            $sourceFiles += $item
        }
        if ($problems.Count -gt 0) {
            throw "Manifest verification FAILED - nothing copied:`n$($problems -join "`n")"
        }
        Write-Host "Manifest verified: $($sourceFiles.Count) file(s), byte counts and SHA-256 all match."
    } else {
        $sourceFiles = @(Get-ChildItem -LiteralPath $SourceDir -Filter '*.pdf' -File | Sort-Object Name)
    }
    foreach ($name in $ExtraFiles) {
        $p = Join-Path $SourceDir $name
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Extra file not found: $p" }
        $sourceFiles += Get-Item -LiteralPath $p
    }
    if ($sourceFiles.Count -eq 0) { throw "No files to copy in $SourceDir (expected manifest files or *.pdf files)." }
    Write-Host "Files to push ($($sourceFiles.Count)):"
    foreach ($f in $sourceFiles) {
        Write-Host ('  {0,-32} {1,12:N0} bytes' -f $f.Name, $f.Length)
    }
    Write-Host ''

    # --- Guard: tracked modifications block the branch switch ------------------
    git fetch origin $BaseBranch | Out-Null
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Branch (must carry the scaffold) --------------------------------------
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
    $scaffoldCheck = Join-Path (Split-Path $BundleDir -Parent) 'telecom-intake-worksheet.json'
    if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot $scaffoldCheck) -PathType Leaf)) {
        throw "Scaffold missing on this branch: $scaffoldCheck - the raw files are meaningless without the worksheet. Merge the scaffold into $BaseBranch first, or pass -BaseBranch with the scaffold branch."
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
            Write-Host 'Committed:'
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
                --body 'Operator-supplied raw filings for the Telecom E-06 intake (manifest hash-verified). Prepared per user instruction; not for merge yet.'
            Write-Host "PR prepared (NOT merged): $url"
        }
    }

    Write-Host ''
    Write-Host 'Done. Branch pushed (not merged). Next: verify with:'
    Write-Host '  cd iips-platform; npx tsx scripts/w11-ev-telecom-intake-check.ts'
} finally {
    Pop-Location
}
