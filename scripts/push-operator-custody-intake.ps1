<#
.SYNOPSIS
  Push operator-supplied LICI (Insurance life) or HDFC AMC (Capital Markets)
  raw filing PDFs + local manifest onto dedicated custody-only evidence branches.

.DESCRIPTION
  Modelled on scripts\push-insnl-intake.ps1 (itself modelled on utilities and
  healthcare custody scripts), generalised to support both operator-held raw
  folders that currently lack GitHub PDF custody branches:

    -Target LICI     G:\W05_Filings\LICI\raw
                     -> evidence\real-issuer\W11-EV-INSURANCE-INTAKE\raw
                     -> branch evidence/insurance-life-intake-raw

    -Target HDFCAMC  G:\W05_Filings\AMC\HDFCAMC
                     -> evidence\real-issuer\W11-EV-CAPITAL-MARKETS-INTAKE\raw
                     -> branch evidence/capital-markets-amc-raw

  Safety guarantees (fail-closed):
    * File list is PINNED to exact byte counts, SHA-256 digests, and %PDF
      headers derived from the attached manifests + sealed repo manifests
      (NO glob sweep, NO stray files pulled in).
    * Optional PDFs bound in repo manifests but absent from the attached local
      manifests (LIC FY25, HDFCAMC FY25) are skipped cleanly if absent, OR
      strictly verified (size + SHA-256 + %PDF) if present.
    * Any file present locally with a mismatched byte count, SHA-256, or
      non-%PDF header ABORTS before copying or switching branches.
    * Refuses to push to `main` (custody-only branches; no PR, not merged).
    * Verifies NO Git LFS filter applies to staged PDFs (all custody PDFs on
      evidence/* branches are real binary git blobs, never LFS pointer stubs).
    * Guard: tracked modifications abort (untracked files are left untouched;
      only $BundleDir is ever staged).
    * Fetch uses an explicit refspec (never FETCH_HEAD).
    * Full -WhatIf support: verifies hashes and prints planned steps without
      switching branches, copying files, committing, or pushing.

  NOTE on pulling this script alone:
    If you save it outside the repo (e.g. $env:TEMP\push-operator-custody-intake.ps1),
    pass -RepoRoot <path-to-your-repo-checkout>. Using `git show` avoids staging
    a tracked modification that would trip the branch-switch guard.

.EXAMPLE
  # LICI dry run (verifies hashes, changes nothing):
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-operator-custody-intake.ps1" `
    -Target LICI -RepoRoot "C:\path\to\iips-review-recovered" -WhatIf

.EXAMPLE
  # LICI execution:
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-operator-custody-intake.ps1" `
    -Target LICI -RepoRoot "C:\path\to\iips-review-recovered"

.EXAMPLE
  # HDFCAMC dry run, then execution:
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-operator-custody-intake.ps1" `
    -Target HDFCAMC -RepoRoot "C:\path\to\iips-review-recovered" -WhatIf
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-operator-custody-intake.ps1" `
    -Target HDFCAMC -RepoRoot "C:\path\to\iips-review-recovered"
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('LICI', 'HDFCAMC')]
    [string]$Target,

    # Optional overrides (defaults are selected per -Target below).
    [string]$SourceDir = '',
    [string]$BundleDir = '',
    [string]$BranchName = '',
    [string]$BaseBranch = 'main',
    [string]$CommitMessage = '',

    # Repo root override. Required if running the script from outside the repo (e.g. $env:TEMP).
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# --- Target presets (pinned from attached manifests + repo sealed manifests) ---
$TargetConfigs = @{
    'LICI' = [pscustomobject]@{
        DefaultSourceDir     = 'G:\W05_Filings\LICI\raw'
        DefaultBundleDir     = 'evidence\real-issuer\W11-EV-INSURANCE-INTAKE\raw'
        DefaultBranchName    = 'evidence/insurance-life-intake-raw'
        DefaultCommitMessage = 'Insurance life intake: raw filing PDFs pushed (operator-supplied) - LICI FY24/FY26 (plus FY25 if present), hash-bound to lici-corpus-manifest.json'
        MetadataFile         = 'download_manifest.json'
        Files                = @(
            [pscustomobject]@{
                SlotId     = 'INSL-L1-LICI-FY24'
                File       = 'LICI_FY24_NSE.pdf'
                Bytes      = 10640975
                Sha256     = 'a5f8cfa836723cf1c89b1c0b19af9f9ef1324dc5a877d3aa30cde77c5de9b5fd'
                Required   = $true
                SourceNote = 'download_manifest.json FY24 + lici-corpus-manifest.json (NSE annual report)'
            },
            [pscustomobject]@{
                SlotId     = 'INSL-L1-LICI-FY25'
                File       = 'Annual Report of the Corporation for FY 2024-25.pdf'
                Bytes      = 8835857
                Sha256     = '445e21f81223a3060db781df09fe0435abb1fd082a1e852ab24c18df01800e8f'
                Required   = $false
                SourceNote = 'OPTIONAL: absent from download_manifest.json (AGM link only); bound in lici-corpus-manifest.json (804pp)'
            },
            [pscustomobject]@{
                SlotId     = 'INSL-L1-LICI-FY26'
                File       = 'FY26_dhan_lodr_candidate.pdf'
                Bytes      = 11549718
                Sha256     = '73502dca6af887cf9d97beda68381c230177f959462090e8f2de2e6daec2e058'
                Required   = $true
                SourceNote = 'download_manifest.json FY26 + lici-corpus-manifest.json (974pp LODR wrapper; AR body from PDF p.39)'
            }
        )
    }
    'HDFCAMC' = [pscustomobject]@{
        DefaultSourceDir     = 'G:\W05_Filings\AMC\HDFCAMC'
        DefaultBundleDir     = 'evidence\real-issuer\W11-EV-CAPITAL-MARKETS-INTAKE\raw'
        DefaultBranchName    = 'evidence/capital-markets-amc-raw'
        DefaultCommitMessage = 'Capital Markets AMC intake: raw filing PDFs pushed (operator-supplied) - HDFC AMC FY26 (plus FY25 if present), hash-bound to hdfcamc-freeze-manifest.json'
        MetadataFile         = 'manifest.json'
        Files                = @(
            [pscustomobject]@{
                SlotId     = 'CM-AMC-HDFCAMC-FY25'
                File       = 'HDFCAMC_AR_2024_2025.pdf'
                Bytes      = 6541417
                Sha256     = 'a2842968c9fe4f00d5e9b330ce3591581c848f089facc4e66ddd7c0338314d5f'
                Required   = $false
                SourceNote = 'OPTIONAL: absent from attached manifest.json (pdfCount=1); bound in hdfcamc-freeze-manifest.json (324pp)'
            },
            [pscustomobject]@{
                SlotId     = 'CM-AMC-HDFCAMC-FY26'
                File       = 'HDFCAMC_AR_2025_2026.pdf'
                Bytes      = 31712136
                Sha256     = '96be0cd9d14364954a340766aee4bc919a2db8e3374165fedec742fa250e9148'
                Required   = $true
                SourceNote = 'manifest.json + hdfcamc-freeze-manifest.json (FY26 annual report)'
            }
        )
    }
}

$cfg = $TargetConfigs[$Target]
if (-not $SourceDir)     { $SourceDir = $cfg.DefaultSourceDir }
if (-not $BundleDir)     { $BundleDir = $cfg.DefaultBundleDir }
if (-not $BranchName)    { $BranchName = $cfg.DefaultBranchName }
if (-not $CommitMessage) { $CommitMessage = $cfg.DefaultCommitMessage }

# Guard: never allow pushing raw PDFs directly onto main or master.
if ($BranchName -in @('main', 'master', 'HEAD')) {
    throw "REFUSED: BranchName '$BranchName' is protected. Use a custody-only evidence/* branch."
}

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([string]$Path)
    # Use .NET SHA-256 directly (Get-FileHash returns a placeholder under -WhatIf in PS 5.1).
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
        $read = $stream.Read($buf, 0, 4)
        return ($read -eq 4 -and [System.Text.Encoding]::ASCII.GetString($buf) -eq '%PDF')
    }
    finally {
        if ($null -ne $stream) { $stream.Close() }
    }
}

function Test-LfsAttribute {
    param([string]$RepoRelativePath)
    # Normalize slashes for git check-attr.
    $gitPath = $RepoRelativePath -replace '\\', '/'
    $attrOut = git check-attr filter -- $gitPath 2>$null
    if ($LASTEXITCODE -eq 0 -and $attrOut -match ':\s*lfs\s*$') {
        return $true
    }
    return $false
}

# --- Resolve repo root -------------------------------------------------------
if (-not $RepoRoot) {
    $parent = Resolve-Path (Join-Path $PSScriptRoot '..') -ErrorAction Stop
    $RepoRoot = $parent.Path
}
if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot '.git'))) {
    throw "RepoRoot does not look like a git repository (no .git): $RepoRoot. Pass -RepoRoot <checkout-path>."
}

Push-Location $RepoRoot
try {
    Write-Host "Target    : $Target"
    Write-Host "Repo root : $RepoRoot"
    Write-Host "SourceDir : $SourceDir"
    Write-Host "BundleDir : $BundleDir (under repo root)"
    Write-Host "Branch    : $BranchName (from origin/$BaseBranch)"
    Write-Host ''

    # --- Verify source files against pinned manifest -------------------------
    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir (mount drive / verify path, or pass -SourceDir)."
    }

    $problems = @()
    $toCopy = @()
    $skippedOptional = @()

    foreach ($m in $cfg.Files) {
        $p = Join-Path $SourceDir $m.File
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
            if ($m.Required) {
                $problems += "MISSING required file for $($m.SlotId): $p"
                Write-Host ('  {0,-20} MISS  REQUIRED  {1}' -f $m.SlotId, $m.File)
            } else {
                $skippedOptional += $m
                Write-Host ('  {0,-20} SKIP  OPTIONAL  {1} (absent locally - not in attached manifest)' -f $m.SlotId, $m.File)
            }
            continue
        }

        $item = Get-Item -LiteralPath $p
        $hash = Get-Sha256Hex $p
        $expectedHash = $m.Sha256.ToLowerInvariant()
        $isPdf = Test-PdfHeader $p
        $ok = $true
        if ($item.Length -ne $m.Bytes) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): size $($item.Length) != pinned $($m.Bytes)"
        }
        if ($hash -ne $expectedHash) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): sha256 mismatch (got $hash, expected $expectedHash)"
        }
        if (-not $isPdf) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): file header is not %PDF"
        }
        $tag = if ($ok) { 'OK  ' } else { 'BAD ' }
        $reqLabel = if ($m.Required) { 'REQUIRED' } else { 'OPTIONAL' }
        Write-Host ('  {0,-20} {1}  {2}  {3,12:N0} bytes  sha256:{4}...  pdf:{5}  {6}' -f $m.SlotId, $tag, $reqLabel, $item.Length, $hash.Substring(0, 16), $isPdf, $m.File)
        if ($ok) {
            $toCopy += [pscustomobject]@{
                SlotId   = $m.SlotId
                File     = $m.File
                Bytes    = $item.Length
                Sha256   = $hash
                Required = $m.Required
                IsPdf    = $true
            }
        }
    }

    if ($problems.Count -gt 0) {
        throw "Source verification FAILED - nothing copied:`n$($problems -join "`n")"
    }
    if ($toCopy.Count -eq 0) {
        throw "No verified PDFs found to push for target $Target."
    }

    # Optional local metadata manifest JSON (copied verbatim if present).
    $metaPath = Join-Path $SourceDir $cfg.MetadataFile
    $copyMeta = Test-Path -LiteralPath $metaPath -PathType Leaf
    $metaHash = $null
    $metaBytes = 0
    if ($copyMeta) {
        $metaItem = Get-Item -LiteralPath $metaPath
        $metaBytes = $metaItem.Length
        $metaHash = Get-Sha256Hex $metaPath
        Write-Host ('  {0,-20} OK    METADATA  {1,12:N0} bytes  sha256:{2}...  {3}' -f 'LOCAL-MANIFEST', $metaBytes, $metaHash.Substring(0, 16), $cfg.MetadataFile)
    } else {
        Write-Host ('  {0,-20} SKIP  METADATA  {1} (not present in SourceDir)' -f 'LOCAL-MANIFEST', $cfg.MetadataFile)
    }

    Write-Host ''
    Write-Host "Source verification PASS ($($toCopy.Count) PDF(s) verified, $($skippedOptional.Count) optional absent, metadata=$(if ($copyMeta) { 'included' } else { 'absent' }))."

    # --- Guard: verify no Git LFS filter applies to target PDF paths ---------
    $lfsHits = @()
    foreach ($f in $toCopy) {
        $rel = Join-Path $BundleDir $f.File
        if (Test-LfsAttribute $rel) {
            $lfsHits += $rel
        }
    }
    if ($lfsHits.Count -gt 0) {
        throw "REFUSED: Git LFS filter matched custody PDF path(s) (must be real git blobs):`n$($lfsHits -join "`n")"
    }
    Write-Host 'LFS guard PASS (all target PDFs will be stored as direct git blobs).'
    Write-Host ''

    # --- Guard: tracked modifications block branch switch --------------------
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Fetch base branch (explicit refspec; never FETCH_HEAD) --------------
    Invoke-Step "git fetch origin +refs/heads/${BaseBranch}:refs/remotes/origin/${BaseBranch}" {
        git fetch origin "+refs/heads/${BaseBranch}:refs/remotes/origin/${BaseBranch}" | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "git fetch of $BaseBranch failed." }
    }

    # --- Checkout / create custody branch ------------------------------------
    Invoke-Step "git checkout $BranchName (from origin/$BaseBranch if new)" {
        $local = git branch --list $BranchName
        $remoteExists = git ls-remote --heads origin $BranchName
        if ($local) {
            git checkout $BranchName | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout $BranchName failed." }
            Write-Host "Switched to existing local branch $BranchName"
        } elseif ($remoteExists) {
            git fetch origin "+refs/heads/${BranchName}:refs/remotes/origin/${BranchName}" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git fetch of $BranchName failed." }
            git checkout -b $BranchName "origin/$BranchName" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BranchName failed." }
            Write-Host "Created local $BranchName tracking existing origin/$BranchName"
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BaseBranch failed." }
            Write-Host "Created branch $BranchName from origin/$BaseBranch"
        }
    }

    # --- Copy verified files into bundle dir ---------------------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "Copy $($toCopy.Count) PDF(s)$(if ($copyMeta) { ' + metadata manifest' } else { '' }) into $BundleDir" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($f in $toCopy) {
            Copy-Item -LiteralPath (Join-Path $SourceDir $f.File) -Destination (Join-Path $targetDir $f.File) -Force
        }
        if ($copyMeta) {
            Copy-Item -LiteralPath $metaPath -Destination (Join-Path $targetDir $cfg.MetadataFile) -Force
        }
        Write-Host "Copied to $BundleDir"
    }

    # --- Re-verify copies after copy -----------------------------------------
    Invoke-Step "Re-verify copied files (size + SHA-256 + %PDF)" {
        $bad = @()
        foreach ($f in $toCopy) {
            $dst = Join-Path $targetDir $f.File
            if (-not (Test-Path -LiteralPath $dst -PathType Leaf)) { $bad += "$($f.SlotId): copy missing"; continue }
            $dItem = Get-Item -LiteralPath $dst
            $dHash = Get-Sha256Hex $dst
            if ($dItem.Length -ne $f.Bytes -or $dHash -ne $f.Sha256 -or -not (Test-PdfHeader $dst)) {
                $bad += "$($f.SlotId): post-copy verification mismatch"
            }
        }
        if ($copyMeta) {
            $dstMeta = Join-Path $targetDir $cfg.MetadataFile
            if (-not (Test-Path -LiteralPath $dstMeta -PathType Leaf) -or (Get-Sha256Hex $dstMeta) -ne $metaHash) {
                $bad += "LOCAL-MANIFEST: post-copy hash mismatch"
            }
        }
        if ($bad.Count -gt 0) {
            throw "Copied-file verification FAILED:`n$($bad -join "`n")"
        }
        Write-Host 'Copied-file verification PASS.'
    }

    # --- Stage + commit ------------------------------------------------------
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

    # --- Push custody branch -------------------------------------------------
    Invoke-Step "git push -u origin $BranchName" {
        git push -u origin $BranchName
        if ($LASTEXITCODE -ne 0) { throw "git push failed for $BranchName." }
    }

    # --- Print custody summary for raw-push-addendum.json --------------------
    Invoke-Step "Emit custody summary" {
        $tip = (git rev-parse HEAD).Trim()
        $entries = @()
        foreach ($f in $toCopy) {
            $relPosix = ($BundleDir -replace '\\', '/') + '/' + $f.File
            $blob = (git rev-parse "HEAD:$relPosix").Trim()
            $entries += [pscustomobject]@{
                slotId   = $f.SlotId
                path     = $relPosix
                bytes    = $f.Bytes
                sha256   = $f.Sha256
                gitBlob  = $blob
                required = $f.Required
            }
        }
        if ($copyMeta) {
            $metaRelPosix = ($BundleDir -replace '\\', '/') + '/' + $cfg.MetadataFile
            $metaBlob = (git rev-parse "HEAD:$metaRelPosix").Trim()
            $entries += [pscustomobject]@{
                slotId   = 'LOCAL-MANIFEST'
                path     = $metaRelPosix
                bytes    = $metaBytes
                sha256   = $metaHash
                gitBlob  = $metaBlob
                required = $false
            }
        }
        $summary = [pscustomobject]@{
            target          = $Target
            branch          = $BranchName
            commitSha       = $tip
            baseBranch      = $BaseBranch
            pushedFiles     = $entries
            skippedOptional = @($skippedOptional | ForEach-Object { $_.File })
        }
        Write-Host ''
        Write-Host '=== CUSTODY SUMMARY (paste back after push) ==='
        $summary | ConvertTo-Json -Depth 5
    }

    Write-Host ''
    Write-Host 'Done (custody-only branch; no PR, not merged into main).'
}
finally {
    Pop-Location
}
