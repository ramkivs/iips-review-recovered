<#
.SYNOPSIS
  Push the 12 operator-supplied Banking FY24-FY26 audited Annual Report PDFs
  (HDFCBANK, ICICIBANK, SBIN, AUBANK) + manifest CSV onto a dedicated
  custody-only evidence branch (evidence/banking-ar-intake-raw).

.DESCRIPTION
  Note: push-banking-ev1-intake.ps1 is not present in the repository; this
  script reuses the fail-closed custody pattern from
  scripts\push-operator-custody-intake.ps1 and scripts\push-telecom-intake.ps1,
  pinned to all 12 rows of the operator-attached manifest-2.csv (total
  214,985,261 bytes / 205.03 MiB; largest file 28.89 MiB < 100 MiB GitHub limit).

  Destination on custody branch (NEVER touches sealed quarterly W11-EV-BANKING-INTAKE):
    Branch    : evidence/banking-ar-intake-raw
    BundleDir : evidence\real-issuer\W11-EV-BANKING-AR-INTAKE\raw

  Safety guarantees (fail-closed):
    * Exact pinned allow-list of 12 PDFs (exact byte count + SHA-256 + %PDF header).
      No glob sweep; stray files are never staged.
    * Resolves each PDF either directly in -SourceDir or under a ticker subfolder
      (e.g. -SourceDir\HDFCBANK\HDFCBANK_FY24_Annual_Report.pdf); refuses ambiguous
      duplicates.
    * Refuses any file >= 100 MiB (GitHub hard limit).
    * Refuses to push to `main` (custody-only branch; no PR, not merged).
    * Verifies NO Git LFS filter applies to staged PDFs (real binary git blobs only).
    * Guard: tracked modifications abort (untracked files are left untouched;
      only -BundleDir is staged).
    * Fetch uses an explicit refspec (never FETCH_HEAD).
    * Full -WhatIf support: verifies all 12 PDFs (size + SHA-256 + %PDF) without
      switching branches, copying files, committing, or pushing.

  NOTE on running this script standalone (fetched alone via git show / curl):
    Save to $env:TEMP\push-banking-ar-intake.ps1 and pass -RepoRoot <repo-path>.

.EXAMPLE
  # Dry run (verifies all 12 PDFs, modifies nothing):
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-banking-ar-intake.ps1" `
    -SourceDir "G:\W05_Filings\Banking\AnnualReports" `
    -RepoRoot  "C:\path\to\iips-review-recovered" `
    -WhatIf

.EXAMPLE
  # Live push to evidence/banking-ar-intake-raw:
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-banking-ar-intake.ps1" `
    -SourceDir "G:\W05_Filings\Banking\AnnualReports" `
    -RepoRoot  "C:\path\to\iips-review-recovered"
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Folder containing the 12 downloaded Banking FY24-FY26 Annual Report PDFs
    # (flat or nested under per-ticker subfolders such as HDFCBANK\...).
    [string]$SourceDir = 'G:\W05_Filings\Banking\AnnualReports',

    # Optional path to manifest-2.csv (or any copy in SourceDir). If omitted,
    # auto-detects manifest-2.csv / manifest*.csv inside SourceDir.
    [string]$Manifest = '',

    # Repo custody bundle path (relative to repo root). Kept SEPARATE from the
    # sealed quarterly W11-EV-BANKING-INTAKE directory.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-BANKING-AR-INTAKE\raw',

    # Dedicated custody-only branch (never 'main').
    [string]$BranchName = 'evidence/banking-ar-intake-raw',

    # Base branch to create the custody branch from if it does not yet exist.
    [string]$BaseBranch = 'main',

    [string]$CommitMessage = 'Banking FY24-FY26 AR intake: 12 audited annual report PDFs (operator-supplied, manifest hash-verified)',

    # Repo root override. Required when executing the script from outside the repo (e.g. $env:TEMP).
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([string]$Path)
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($Path)
        return ([System.BitConverter]::ToString($sha256.ComputeHash($stream)) -replace '-', '').ToLowerInvariant()
    } finally {
        if ($null -ne $stream) { $stream.Close() }
        $sha256.Dispose()
    }
}

function Test-PdfHeader {
    param([string]$Path)
    $stream = [System.IO.File]::OpenRead($Path)
    try {
        $buf = New-Object byte[] 4
        $read = $stream.Read($buf, 0, 4)
        return ($read -eq 4 -and [System.Text.Encoding]::ASCII.GetString($buf) -eq '%PDF')
    } finally {
        $stream.Close()
    }
}

# --- Pinned allow-list from operator-attached manifest-2.csv (12 PDFs) -------
$PinnedFiles = @(
    [pscustomobject]@{
        SlotId    = 'BNK-AR-HDFCBANK-FY24'
        Ticker    = 'HDFCBANK'
        FiscalYr  = 'FY24'
        File      = 'HDFCBANK_FY24_Annual_Report.pdf'
        Bytes     = [int64]17350949
        Sha256    = 'fcd7ef37de26997fed3bcf2b7cfb9eb90f08d4e2617f5f3f967a1ac621c2a73e'
        SourceUrl = 'https://nsearchives.nseindia.com/annual_reports/AR_24576_HDFCBANK_2023_2024_18072024183453.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-HDFCBANK-FY25'
        Ticker    = 'HDFCBANK'
        FiscalYr  = 'FY25'
        File      = 'HDFCBANK_FY25_Annual_Report.pdf'
        Bytes     = [int64]11762184
        Sha256    = '875360e8667a46c33d0e33859b4cf363a6cdf68754e3220db9ce77b62fae434a'
        SourceUrl = 'https://nsearchives.nseindia.com/annual_reports/AR_27115_HDFCBANK_2024_2025_U_25072025220054.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-HDFCBANK-FY26'
        Ticker    = 'HDFCBANK'
        FiscalYr  = 'FY26'
        File      = 'HDFCBANK_FY26_Annual_Report.pdf'
        Bytes     = [int64]18608098
        Sha256    = 'ec2d162371db0a5b4af04fe1ed78b77bd50e097259e1b940b4155139b20b4848'
        SourceUrl = 'https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/annual-reports/2025-26/reports/HDFC_Bank_IR26.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-ICICIBANK-FY24'
        Ticker    = 'ICICIBANK'
        FiscalYr  = 'FY24'
        File      = 'ICICIBANK_FY24_Annual_Report.pdf'
        Bytes     = [int64]11777065
        Sha256    = '4a62858135454fc5f6e09b018102cba98813928d2b2e72023e86194c0087cd09'
        SourceUrl = 'https://nsearchives.nseindia.com/annual_reports/AR_26260_ICICIBANK_2023_2024_26092024174020.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-ICICIBANK-FY25'
        Ticker    = 'ICICIBANK'
        FiscalYr  = 'FY25'
        File      = 'ICICIBANK_FY25_Annual_Report.pdf'
        Bytes     = [int64]16101312
        Sha256    = '5694093de1bf733f104c46db909ad8a8828af97dab9a1da201e844235ae043ec'
        SourceUrl = 'https://www.icici.bank.in/content/dam/icicibank/managed-assets/docs/investor/annual-reports/2025/icici-bank-ar-2025.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-ICICIBANK-FY26'
        Ticker    = 'ICICIBANK'
        FiscalYr  = 'FY26'
        File      = 'ICICIBANK_FY26_Annual_Report.pdf'
        Bytes     = [int64]23776312
        Sha256    = '01dda1c4d4031f4ed2c2032aabdcf8398e6c6a2a85525ac1f1fe29ad394b56b4'
        SourceUrl = 'https://nsearchives.nseindia.in/annual_reports/AR_29895_ICICIBANK_2025_2026_A_23776312_18072026185534.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-SBIN-FY24'
        Ticker    = 'SBIN'
        FiscalYr  = 'FY24'
        File      = 'SBIN_FY24_Annual_Report.pdf'
        Bytes     = [int64]10612076
        Sha256    = 'd2691a82ace45b64eaf0f017b977421052d7aea3c513fd1bfa7305e319310e4b'
        SourceUrl = 'https://sbi.bank.in/documents/17836/39646794/Annual_Report_2024.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-SBIN-FY25'
        Ticker    = 'SBIN'
        FiscalYr  = 'FY25'
        File      = 'SBIN_FY25_Annual_Report.pdf'
        Bytes     = [int64]16034561
        Sha256    = 'a096ad285fef718364b005feff39c38c75e9da3f81c42f800eecbf189a9d9330'
        SourceUrl = 'https://sbi.bank.in/documents/17826/35696/Annual+Report+FY2025.pdf/1b6a1b79-a16d-b9d1-d28f-be8d7edf60d5?t=1745556744202'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-SBIN-FY26'
        Ticker    = 'SBIN'
        FiscalYr  = 'FY26'
        File      = 'SBIN_FY26_Annual_Report.pdf'
        Bytes     = [int64]19078288
        Sha256    = '3675260e80fd4074f8be5b7fd51b1f0d1e1f3cfdbc5dc78b613a09b2ce2bd069'
        SourceUrl = 'https://sbi.bank.in/documents/17836/58092042/Annual+Report+FY2026.pdf/0f165880-8752-4d67-6d87-422984f5cc3f?t=1778164340579'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-AUBANK-FY24'
        Ticker    = 'AUBANK'
        FiscalYr  = 'FY24'
        File      = 'AUBANK_FY24_Annual_Report.pdf'
        Bytes     = [int64]22643642
        Sha256    = '5b5c6d12e3d20d1a7fd5d0c16b679d7fd3b3e69f80b6a9c5eae8f8079ed1fd78'
        SourceUrl = 'https://www.au.bank.in/content-fragmnets/pdf/reports-presentation/annual-report-fy24-updated.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-AUBANK-FY25'
        Ticker    = 'AUBANK'
        FiscalYr  = 'FY25'
        File      = 'AUBANK_FY25_Annual_Report.pdf'
        Bytes     = [int64]16944473
        Sha256    = '818f72b01521fe3f1f6037fe6750aef241fcb8909d767bd01b6be4964b794879'
        SourceUrl = 'https://www.au.bank.in/content-fragmnets/pdf/reports-presentation/annual-report-fy25.pdf'
    },
    [pscustomobject]@{
        SlotId    = 'BNK-AR-AUBANK-FY26'
        Ticker    = 'AUBANK'
        FiscalYr  = 'FY26'
        File      = 'AUBANK_FY26_Annual_Report.pdf'
        Bytes     = [int64]30296301
        Sha256    = '1dd40214d09eacff741247e4b179b76f83f3cda44bb64d1b69ba6113a8e1608b'
        SourceUrl = 'https://www.au.bank.in/content-fragmnets/pdf/reports-presentation/annual-report-2026.pdf'
    }
)

$GitHubMaxBytes = [int64]100 * 1024 * 1024

# --- Resolve RepoRoot & hard safety checks -----------------------------------
if (-not $RepoRoot) {
    $candidate = Join-Path $PSScriptRoot '..'
    if (Test-Path -LiteralPath (Join-Path $candidate '.git')) {
        $RepoRoot = (Resolve-Path $candidate).Path
    } else {
        throw "Could not infer RepoRoot from $PSScriptRoot - pass -RepoRoot <path-to-iips-review-recovered>."
    }
}
$RepoRoot = (Resolve-Path -LiteralPath $RepoRoot).Path
if ($BranchName -eq 'main' -or $BranchName -eq 'master' -or $BranchName -notmatch '^evidence/') {
    throw "Refusing to push to non-evidence branch '$BranchName'. Custody scripts only push to evidence/* branches."
}
if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
    throw "SourceDir not found: $SourceDir (pass -SourceDir <folder-with-the-12-PDFs>)."
}

# --- Locate and verify every pinned PDF before touching git ------------------
Write-Host "Repo root : $RepoRoot"
Write-Host "SourceDir : $SourceDir"
Write-Host "BundleDir : $BundleDir (separate from sealed W11-EV-BANKING-INTAKE)"
Write-Host "Branch    : $BranchName (base: origin/$BaseBranch)"
Write-Host ''

$resolved = @()
$problems = @()
foreach ($entry in $PinnedFiles) {
    $flat = Join-Path $SourceDir $entry.File
    $sub  = Join-Path (Join-Path $SourceDir $entry.Ticker) $entry.File
    $hits = @()
    if (Test-Path -LiteralPath $flat -PathType Leaf) { $hits += (Resolve-Path -LiteralPath $flat).Path }
    if (Test-Path -LiteralPath $sub  -PathType Leaf) { $hits += (Resolve-Path -LiteralPath $sub).Path }
    if ($hits.Count -eq 0) {
        $rec = @(Get-ChildItem -LiteralPath $SourceDir -Filter $entry.File -File -Recurse -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
        $hits = $rec
    }
    $hits = @($hits | Select-Object -Unique)
    if ($hits.Count -eq 0) {
        $problems += "$($entry.SlotId): missing '$($entry.File)' under $SourceDir"
        continue
    }
    if ($hits.Count -gt 1) {
        $problems += "$($entry.SlotId): ambiguous duplicate copies of '$($entry.File)': $($hits -join ', ')"
        continue
    }
    $srcPath = $hits[0]
    $item = Get-Item -LiteralPath $srcPath
    if ($item.Length -ge $GitHubMaxBytes) {
        $problems += "$($entry.SlotId): size $($item.Length) >= 100 MiB GitHub limit"
        continue
    }
    if ($item.Length -ne $entry.Bytes) {
        $problems += "$($entry.SlotId): byte count mismatch (manifest $($entry.Bytes), actual $($item.Length))"
        continue
    }
    if (-not (Test-PdfHeader $srcPath)) {
        $problems += "$($entry.SlotId): file does not start with %PDF header"
        continue
    }
    $actualSha = Get-Sha256Hex $srcPath
    if ($actualSha -ne $entry.Sha256) {
        $problems += "$($entry.SlotId): SHA-256 mismatch (manifest $($entry.Sha256.Substring(0,16))..., actual $($actualSha.Substring(0,16))...)"
        continue
    }
    $resolved += [pscustomobject]@{ Entry = $entry; SourcePath = $srcPath }
    Write-Host ('  OK  {0,-18} {1,-34} {2,12:N0} B  {3}...' -f $entry.SlotId, $entry.File, $item.Length, $actualSha.Substring(0, 12))
}

if ($problems.Count -gt 0) {
    throw "Pre-copy verification FAILED - nothing copied or pushed:`n$($problems -join "`n")"
}

# --- Optional manifest CSV copy ----------------------------------------------
$manifestPath = ''
$manifestHash = ''
$manifestBytes = [int64]0
if ($Manifest) {
    if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) { throw "Manifest not found: $Manifest" }
    $manifestPath = (Resolve-Path -LiteralPath $Manifest).Path
} else {
    $cand2 = Join-Path $SourceDir 'manifest-2.csv'
    if (Test-Path -LiteralPath $cand2 -PathType Leaf) {
        $manifestPath = (Resolve-Path -LiteralPath $cand2).Path
    } else {
        $foundCsv = @(Get-ChildItem -LiteralPath $SourceDir -Filter 'manifest*.csv' -File -ErrorAction SilentlyContinue)
        if ($foundCsv.Count -eq 1) { $manifestPath = $foundCsv[0].FullName }
    }
}
if ($manifestPath) {
    $mItem = Get-Item -LiteralPath $manifestPath
    $manifestBytes = $mItem.Length
    $manifestHash = Get-Sha256Hex $manifestPath
    Write-Host "Manifest  : $manifestPath ($manifestBytes B, sha256=$($manifestHash.Substring(0,12))...)"
} else {
    Write-Host "Manifest  : (not found in SourceDir - pushing the 12 verified PDFs only)"
}
Write-Host ''

Push-Location $RepoRoot
try {
    # --- Guard: tracked modifications block branch switch --------------------
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Ensure no Git LFS filter hijacks *.pdf ------------------------------
    $lfsAttr = git check-attr filter -- "$($BundleDir -replace '\\', '/')/HDFCBANK_FY24_Annual_Report.pdf" 2>$null
    if ($lfsAttr -match 'lfs') {
        throw "Git LFS filter is active for PDFs ($lfsAttr). Custody PDFs must be real binary git blobs."
    }

    # --- Fetch base + custody branch using explicit refspecs -----------------
    Invoke-Step "git fetch origin $BaseBranch (explicit refspec)" {
        git fetch origin "+refs/heads/${BaseBranch}:refs/remotes/origin/${BaseBranch}"
        if ($LASTEXITCODE -ne 0) { throw "git fetch origin $BaseBranch failed." }
    }

    $remoteExists = $false
    $lsRemote = git ls-remote --heads origin $BranchName 2>$null
    if ($lsRemote) { $remoteExists = $true }

    Invoke-Step "Checkout custody branch $BranchName" {
        $localExists = git branch --list $BranchName
        if ($localExists) {
            git checkout $BranchName | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout $BranchName failed." }
            Write-Host "Switched to existing local branch $BranchName"
        } elseif ($remoteExists) {
            git fetch origin "+refs/heads/${BranchName}:refs/remotes/origin/${BranchName}"
            if ($LASTEXITCODE -ne 0) { throw "git fetch origin $BranchName failed." }
            git checkout -b $BranchName "origin/$BranchName" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BranchName failed." }
            Write-Host "Created local tracking branch $BranchName from origin/$BranchName"
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BaseBranch failed." }
            Write-Host "Created new custody branch $BranchName from origin/$BaseBranch"
        }
    }

    # --- Copy verified PDFs (+ manifest CSV) into BundleDir ------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "Copy 12 verified PDFs$(if ($manifestPath) { ' + manifest-2.csv' } else { '' }) into $BundleDir" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($r in $resolved) {
            Copy-Item -LiteralPath $r.SourcePath -Destination (Join-Path $targetDir $r.Entry.File) -Force
        }
        if ($manifestPath) {
            Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $targetDir 'manifest-2.csv') -Force
        }
        Write-Host "Copied to $BundleDir"
    }

    # --- Post-copy re-verification -------------------------------------------
    Invoke-Step "Re-verify copied files (size + SHA-256 + %PDF)" {
        $bad = @()
        foreach ($r in $resolved) {
            $dst = Join-Path $targetDir $r.Entry.File
            if (-not (Test-Path -LiteralPath $dst -PathType Leaf)) { $bad += "$($r.Entry.SlotId): copy missing"; continue }
            $dItem = Get-Item -LiteralPath $dst
            if ($dItem.Length -ne $r.Entry.Bytes -or (Get-Sha256Hex $dst) -ne $r.Entry.Sha256 -or -not (Test-PdfHeader $dst)) {
                $bad += "$($r.Entry.SlotId): post-copy verification mismatch"
            }
        }
        if ($manifestPath) {
            $dstM = Join-Path $targetDir 'manifest-2.csv'
            if (-not (Test-Path -LiteralPath $dstM -PathType Leaf) -or (Get-Sha256Hex $dstM) -ne $manifestHash) {
                $bad += "LOCAL-MANIFEST: post-copy hash mismatch"
            }
        }
        if ($bad.Count -gt 0) { throw "Post-copy verification FAILED:`n$($bad -join "`n")" }
        Write-Host 'Post-copy verification PASS (12/12 PDFs).'
    }

    # --- Stage + commit ONLY BundleDir ---------------------------------------
    Invoke-Step "git add -- $BundleDir; git commit" {
        git add -- $BundleDir
        if ($LASTEXITCODE -ne 0) { throw "git add failed for $BundleDir." }
        $staged = git diff --cached --name-only
        if (-not $staged) {
            Write-Host 'Nothing new to commit (bundle already up to date on this branch).'
        } else {
            git commit -m $CommitMessage | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'git commit failed.' }
            Write-Host 'Committed:'
            git log -1 --oneline
        }
    }

    # --- Push custody branch (never main) ------------------------------------
    Invoke-Step "git push -u origin $BranchName" {
        git push -u origin $BranchName
        if ($LASTEXITCODE -ne 0) { throw "git push failed for $BranchName." }
    }

    # --- Emit JSON custody summary -------------------------------------------
    Invoke-Step "Emit custody summary" {
        $tip = (git rev-parse HEAD).Trim()
        $entries = @()
        foreach ($r in $resolved) {
            $relPosix = ($BundleDir -replace '\\', '/') + '/' + $r.Entry.File
            $blob = (git rev-parse "HEAD:$relPosix").Trim()
            $entries += [pscustomobject]@{
                slotId  = $r.Entry.SlotId
                ticker  = $r.Entry.Ticker
                fy      = $r.Entry.FiscalYr
                path    = $relPosix
                bytes   = $r.Entry.Bytes
                sha256  = $r.Entry.Sha256
                gitBlob = $blob
            }
        }
        if ($manifestPath) {
            $mRelPosix = ($BundleDir -replace '\\', '/') + '/manifest-2.csv'
            $mBlob = (git rev-parse "HEAD:$mRelPosix").Trim()
            $entries += [pscustomobject]@{
                slotId  = 'LOCAL-MANIFEST'
                ticker  = 'ALL'
                fy      = 'FY24-FY26'
                path    = $mRelPosix
                bytes   = $manifestBytes
                sha256  = $manifestHash
                gitBlob = $mBlob
            }
        }
        $summary = [pscustomobject]@{
            branch      = $BranchName
            commitSha   = $tip
            baseBranch  = $BaseBranch
            pushedFiles = $entries
        }
        Write-Host ''
        Write-Host '=== CUSTODY SUMMARY (paste back after push) ==='
        $summary | ConvertTo-Json -Depth 5
    }

    Write-Host ''
    Write-Host 'Done (custody-only branch; no PR, not merged into main).'
} finally {
    Pop-Location
}
