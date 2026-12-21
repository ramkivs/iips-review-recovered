<#
.SYNOPSIS
  Push operator-supplied ICICI Lombard annual-report PDFs (Insurance non-life
  leg, EV-2 NL-30 + E-06) into the repository on a NEW evidence branch.

.DESCRIPTION
  Copies exactly the three manifest-pinned PDFs (ICICI Lombard FY24/FY25/FY26
  annual reports, PA-confirmed slate SS16.580) from an operator raw-filings
  folder into evidence\\real-issuer\\W11-EV-INSURANCE-NONLIFE-INTAKE\\raw on a
  new evidence branch (evidence/insurance-nonlife-intake-raw, created from
  origin/arena/47606b7c-iips-review-recovered), commits them, and pushes.

  Modelled on scripts\\push-utilities-intake.ps1 (itself modelled on the
  healthcare pattern), specialised for this leg:
    * File list is PINNED to the embedded operator manifest (3 files) - no
      glob sweep, so backup/quarantined issuers' files can never be swept in.
    * Each source file is verified BEFORE copy (size + SHA-256 + %PDF header
      must equal the manifest values; any mismatch aborts) and re-verified
      AFTER copy into the bundle.
    * Guard: tracked modifications abort (untracked files left untouched;
      only the bundle dir is ever staged).
    * Fetch uses an explicit refspec (never FETCH_HEAD) per custody lessons.
    * No pull request is created; evidence branches are custody-only.

  After the push, report back: branch name + tip commit. The agent then
  re-hashes from origin objects and writes raw-push-addendum.json
  (SS16.576 pattern) before any extraction.

.EXAMPLE
  # Dry run first (verifies hashes, copies nothing):
  powershell -ExecutionPolicy Bypass -File scripts\\push-insnl-intake.ps1 -WhatIf

.EXAMPLE
  # Push (adjust -SourceDir to where the three PDFs actually are):
  powershell -ExecutionPolicy Bypass -File scripts\\push-insnl-intake.ps1 `
    -SourceDir 'G:\\W05_Filings\\INSURANCE\\NONLIFE\\raw'

.NOTES
  Prerequisites: git on PATH; run from anywhere (repo root auto-detected from
  script location unless -RepoRoot given). PDFs committed as-is (binary);
  they are bound by SHA-256 in insnl-operator-manifest.json - do not rename
  files after hashing. Operator slot ids INSNL-L1-ICICI-* map to worksheet
  slot ids INSNL-L1-ICICIGI-* (recorded in the operator manifest).
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Operator raw-filings folder holding the three PDFs.
    [string]$SourceDir = 'G:\W05_Filings\INSURANCE\NONLIFE\raw',

    # Repo bundle folder (relative to repo root) receiving the copies.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-INSURANCE-NONLIFE-INTAKE\raw',

    # New evidence branch to create and push.
    [string]$BranchName = 'evidence/insurance-nonlife-intake-raw',

    # Branch the evidence branch is created from.
    [string]$BaseBranch = 'arena/47606b7c-iips-review-recovered',

    [string]$CommitMessage = 'Insurance non-life intake: raw filing PDFs pushed (operator-supplied) - ICICI Lombard FY24-FY26 annual reports, hash-bound in insnl-operator-manifest.json',

    # Repo root override. Default: parent folder of this script's folder.
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# --- Operator manifest (VERIFIED_LOCAL, SS16.580 PA confirmation) ----------
$Manifest = @(
    [pscustomobject]@{
        SlotId     = 'INSNL-L1-ICICI-FY24'
        File       = 'AR_24071_ICICIGI_2023_2024_0106202423499.pdf'
        Bytes      = 12384288
        Sha256     = 'cbbe69000e84150ab17b1c6e6f9e81141c9aeafc18bc3b51b2a270460aca5866'
        SourceMode = 'MANUAL_BROWSER_NSE'
        SourceUrl  = 'https://nsearchives.nseindia.com/annual_reports/AR_24071_ICICIGI_2023_2024_0106202423499.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'INSNL-L1-ICICI-FY25'
        File       = 'annual-report-fy2025.pdf'
        Bytes      = 12030687
        Sha256     = '1717da0ca60e4eecc6f3946ec7cfac815718e31e79bc03f27da2ff9672568757'
        SourceMode = 'MANUAL_BROWSER_IR'
        SourceUrl  = 'https://www.icicilombard.com/docs/default-source/financial-information/annual-report-fy2025.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'INSNL-L1-ICICI-FY26'
        File       = 'ICICIGI_27052026025216_Annual_Report_FY2026.pdf'
        Bytes      = 27611504
        Sha256     = '17696b4cc398ea210cbf2c11dcb3d20cff3faae5b9b5bcdbf3e10a55f0657255'
        SourceMode = 'MANUAL_BROWSER_NSE'
        SourceUrl  = 'https://nsearchives.nseindia.com/corporate/ICICIGI_27052026025216_Annual_Report_FY2026.pdf'
    }
)

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([string]$Path)
    # .NET SHA-256 (Get-FileHash returns a placeholder under -WhatIf on PS 5.1)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($Path)
        return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant()
    }
    finally {
        if ($null -ne $stream) { $stream.Close() }
        $sha.Dispose()
    }
}

function Test-PdfHeader {
    param([string]$Path)
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($Path)
        $buf = New-Object byte[] 4
        $null = $stream.Read($buf, 0, 4)
        return ([System.Text.Encoding]::ASCII.GetString($buf) -eq '%PDF')
    }
    finally {
        if ($null -ne $stream) { $stream.Close() }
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

    # --- Verify source files against the pinned manifest --------------------
    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir (plug in the drive / fix the path, or pass -SourceDir)."
    }
    $problems = @()
    foreach ($m in $Manifest) {
        $p = Join-Path $SourceDir $m.File
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
            $problems += "MISSING file for $($m.SlotId): $p"
            continue
        }
        $item = Get-Item -LiteralPath $p
        $hash = Get-Sha256Hex $p
        $isPdf = Test-PdfHeader $p
        $ok = $true
        if ($item.Length -ne $m.Bytes) { $ok = $false; $problems += "$($m.SlotId): size $($item.Length) != manifest $($m.Bytes)" }
        if ($hash -ne $m.Sha256)        { $ok = $false; $problems += "$($m.SlotId): sha256 mismatch (got $hash...)" }
        if (-not $isPdf)                { $ok = $false; $problems += "$($m.SlotId): not a %PDF file" }
        Write-Host ('  {0,-18} {1}  {2,12:N0} bytes  sha256:{3}...  pdf:{4}' -f $m.SlotId, $(if ($ok) { 'OK ' } else { 'BAD' }), $item.Length, $hash.Substring(0, 16), $isPdf)
    }
    if ($problems.Count -gt 0) {
        throw "Source verification FAILED - nothing copied:`n$($problems -join "`n")"
    }
    Write-Host "Source verification PASS (3/3 size + SHA-256 + %PDF)."
    Write-Host ''

    # --- Fetch base (explicit refspec; never FETCH_HEAD) ---------------------
    git fetch origin "+refs/heads/${BaseBranch}:refs/remotes/origin/${BaseBranch}" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git fetch of $BaseBranch failed." }

    # --- Guard: tracked modifications block the branch switch ----------------
    # Untracked files are fine (left untouched; only $BundleDir is staged).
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
    Invoke-Step "git checkout $BranchName (create from origin/$BaseBranch if needed)" {
        $local = git branch --list $BranchName
        $remoteExists = git ls-remote --heads origin $BranchName
        if ($local) {
            git checkout $BranchName | Out-Null
            Write-Host "Switched to existing local branch $BranchName"
        } elseif ($remoteExists) {
            git checkout -b $BranchName "origin/$BranchName" | Out-Null
            Write-Host "Created local $BranchName tracking existing origin/$BranchName"
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            Write-Host "Created branch $BranchName from origin/$BaseBranch"
        }
    }

    # --- Copy into bundle -------------------------------------------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "New-Item -ItemType Directory -Force $targetDir; copy $($Manifest.Count) file(s)" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($m in $Manifest) {
            Copy-Item -LiteralPath (Join-Path $SourceDir $m.File) -Destination (Join-Path $targetDir $m.File) -Force
        }
        Write-Host "Copied $($Manifest.Count) file(s) to $BundleDir"
    }

    # --- Re-verify copies --------------------------------------------------------
    Invoke-Step "Verify copied files (size + SHA-256)" {
        $bad = @()
        foreach ($m in $Manifest) {
            $p = Join-Path $targetDir $m.File
            if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { $bad += "$($m.SlotId): copy missing"; continue }
            $item = Get-Item -LiteralPath $p
            $hash = Get-Sha256Hex $p
            if ($item.Length -ne $m.Bytes -or $hash -ne $m.Sha256) { $bad += "$($m.SlotId): copy mismatch" }
        }
        if ($bad.Count -gt 0) { throw "Copied-file verification FAILED:`n$($bad -join "`n")" }
        Write-Host "Copied-file verification PASS (3/3)."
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

    Write-Host ''
    Write-Host 'Done. Evidence branch pushed (custody-only; no PR, not merged).'
    Write-Host "Report back the branch tip:  git log -1 --oneline (on $BranchName)"
    Write-Host 'Next: agent custody re-hash from origin objects, then extraction.'
}
finally {
    Pop-Location
}
