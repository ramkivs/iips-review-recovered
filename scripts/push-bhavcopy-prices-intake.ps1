<#
.SYNOPSIS
  Push official NSE CM Bhavcopy CSVs (+ optional .csv.zip originals, manifest.csv,
  prices.csv, digests.json) for 2026-12-21 and 2026-12-24 onto a dedicated
  custody-only evidence branch.

.DESCRIPTION
  Modelled on scripts\push-operator-custody-intake.ps1. Pushes the pinned
  2026-12-21 and 2026-12-24 NSE UDiFF Bhavcopy files (plus optional ZIPs and
  metadata ledgers) to:

    evidence\real-issuer\P2-BHAVCOPY-2026-12-25\raw\
    on branch: evidence/prices-bhavcopy-2026-12-25-raw (from origin/main)

  Safety guarantees (fail-closed):
    * Pinned to exact byte counts and SHA-256 digests cross-checked across the
      attached manifest.csv, prices.csv, and digests.json (NO glob sweep).
    * CSVs must contain the NSE UDiFF header (TradDt, TckrSymb, ISIN, ClsPric).
    * Optional .csv.zip files (if present) must have PK header + exact size and
      SHA-256 match.
    * Any file present locally with a mismatched byte count, SHA-256, or header
      ABORTS before copying or switching branches.
    * Refuses `main`/`master`/`HEAD` (custody-only branch; no PR, not merged).
    * Refuses Git LFS filters (all custody files are direct git blobs).
    * Aborts on tracked modifications; only $BundleDir is ever staged.
    * Explicit refspec fetch (never FETCH_HEAD).
    * Full -WhatIf support (read-only verification, zero writes/switches).

.EXAMPLE
  # Dry run first (adjust -SourceDir to the folder holding the Bhavcopy CSVs):
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-bhavcopy-prices-intake.ps1" `
    -SourceDir "G:\W05_Filings\PRICES\2026-12-25" -RepoRoot $Repo -WhatIf

.EXAMPLE
  # Execute (add -MetaDir if manifest.csv/prices.csv/digests.json sit in a different folder):
  powershell -ExecutionPolicy Bypass -File "$env:TEMP\push-bhavcopy-prices-intake.ps1" `
    -SourceDir "G:\W05_Filings\PRICES\2026-12-25" -RepoRoot $Repo
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)]
    [string]$SourceDir,

    # Optional separate folder holding manifest.csv / prices.csv / digests.json.
    # Defaults to -SourceDir when omitted.
    [string]$MetaDir = '',

    [string]$BundleDir = 'evidence\real-issuer\P2-BHAVCOPY-2026-12-25\raw',
    [string]$BranchName = 'evidence/prices-bhavcopy-2026-12-25-raw',
    [string]$BaseBranch = 'main',
    [string]$CommitMessage = 'Prices custody intake: NSE CM Bhavcopy 2026-12-21 & 2026-12-24 (MARICO, KEC, INFY) + manifest/prices/digests',
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $MetaDir) { $MetaDir = $SourceDir }

if ($BranchName -in @('main', 'master', 'HEAD')) {
    throw "REFUSED: BranchName '$BranchName' is protected. Use a custody-only evidence/* branch."
}

# --- Pinned Bhavcopy artifacts (verified across manifest.csv, prices.csv, digests.json) ---
$DataFiles = @(
    [pscustomobject]@{
        SlotId   = 'BHAV-20261221-CSV'
        File     = 'BhavCopy_NSE_CM_0_0_0_20261221_F_0000.csv'
        Kind     = 'CSV'
        Bytes    = 646531
        Sha256   = 'da70ff81ab4047ff8738c2c18195d3e91b8da476bbb85a1889634e4798efc237'
        Required = $true
    },
    [pscustomobject]@{
        SlotId   = 'BHAV-20261224-CSV'
        File     = 'BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv'
        Kind     = 'CSV'
        Bytes    = 643788
        Sha256   = 'abc68f0f3cab901a24839d5c9532c01d7a85016669e417ec4d79969eb748079a'
        Required = $true
    },
    [pscustomobject]@{
        SlotId   = 'BHAV-20261221-ZIP'
        File     = 'BhavCopy_NSE_CM_0_0_0_20261221_F_0000.csv.zip'
        Kind     = 'ZIP'
        Bytes    = 209647
        Sha256   = '3be12fc8a4dfd2d93ea516b9eacde321d5faf8ba93a4a7663e02e63a22027278'
        Required = $false
    },
    [pscustomobject]@{
        SlotId   = 'BHAV-20261224-ZIP'
        File     = 'BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv.zip'
        Kind     = 'ZIP'
        Bytes    = 208338
        Sha256   = 'cb5b55f2e820c7fe443af3c3f79848646e390c0313200d2c43e648cb04d8ee52'
        Required = $false
    }
)

$MetaFiles = @('manifest.csv', 'prices.csv', 'digests.json')

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([string]$Path)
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

function Test-BhavcopyCsvHeader {
    param([string]$Path)
    $reader = $null
    try {
        $reader = New-Object System.IO.StreamReader($Path, [System.Text.Encoding]::UTF8, $true)
        $line = $reader.ReadLine()
        if ($null -eq $line) { return $false }
        return ($line -match 'TradDt' -and $line -match 'TckrSymb' -and $line -match 'ISIN' -and $line -match 'ClsPric')
    }
    finally {
        if ($null -ne $reader) { $reader.Close() }
    }
}

function Test-ZipHeader {
    param([string]$Path)
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($Path)
        $buf = New-Object byte[] 4
        $read = $stream.Read($buf, 0, 4)
        return ($read -eq 4 -and $buf[0] -eq 0x50 -and $buf[1] -eq 0x4B -and $buf[2] -eq 0x03 -and $buf[3] -eq 0x04)
    }
    finally {
        if ($null -ne $stream) { $stream.Close() }
    }
}

function Test-LfsAttribute {
    param([string]$RepoRelativePath)
    $gitPath = $RepoRelativePath -replace '\\', '/'
    $attrOut = git check-attr filter -- $gitPath 2>$null
    if ($LASTEXITCODE -eq 0 -and $attrOut -match ':\s*lfs\s*$') {
        return $true
    }
    return $false
}

# --- Resolve repo root -------------------------------------------------------
if (-not $RepoRoot) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..') -ErrorAction Stop).Path
}
if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot '.git'))) {
    throw "RepoRoot does not look like a git repository (no .git): $RepoRoot. Pass -RepoRoot <checkout-path>."
}

Push-Location $RepoRoot
try {
    Write-Host "Repo root : $RepoRoot"
    Write-Host "SourceDir : $SourceDir"
    Write-Host "MetaDir   : $MetaDir"
    Write-Host "BundleDir : $BundleDir (under repo root)"
    Write-Host "Branch    : $BranchName (from origin/$BaseBranch)"
    Write-Host ''

    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir"
    }

    $problems = @()
    $toCopy = @()
    $skippedOptional = @()

    foreach ($m in $DataFiles) {
        $p = Join-Path $SourceDir $m.File
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
            if ($m.Required) {
                $problems += "MISSING required file for $($m.SlotId): $p"
                Write-Host ('  {0,-20} MISS  REQUIRED  {1}' -f $m.SlotId, $m.File)
            } else {
                $skippedOptional += $m.File
                Write-Host ('  {0,-20} SKIP  OPTIONAL  {1} (absent locally)' -f $m.SlotId, $m.File)
            }
            continue
        }

        $item = Get-Item -LiteralPath $p
        $hash = Get-Sha256Hex $p
        $ok = $true
        if ($item.Length -ne $m.Bytes) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): size $($item.Length) != pinned $($m.Bytes)"
        }
        if ($hash -ne $m.Sha256.ToLowerInvariant()) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): sha256 mismatch (got $hash, expected $($m.Sha256))"
        }
        $hdrOk = if ($m.Kind -eq 'CSV') { Test-BhavcopyCsvHeader $p } else { Test-ZipHeader $p }
        if (-not $hdrOk) {
            $ok = $false
            $problems += "$($m.SlotId) ($($m.File)): invalid $($m.Kind) header"
        }
        $tag = if ($ok) { 'OK  ' } else { 'BAD ' }
        $reqLabel = if ($m.Required) { 'REQUIRED' } else { 'OPTIONAL' }
        Write-Host ('  {0,-20} {1}  {2}  {3,10:N0} bytes  sha256:{4}...  hdr:{5}  {6}' -f $m.SlotId, $tag, $reqLabel, $item.Length, $hash.Substring(0, 16), $hdrOk, $m.File)
        if ($ok) {
            $toCopy += [pscustomobject]@{
                SlotId   = $m.SlotId
                File     = $m.File
                SrcPath  = $p
                Kind     = $m.Kind
                Bytes    = $item.Length
                Sha256   = $hash
                Required = $m.Required
            }
        }
    }

    foreach ($mf in $MetaFiles) {
        $mp = Join-Path $MetaDir $mf
        if (Test-Path -LiteralPath $mp -PathType Leaf) {
            $mItem = Get-Item -LiteralPath $mp
            $mHash = Get-Sha256Hex $mp
            Write-Host ('  {0,-20} OK    METADATA  {1,10:N0} bytes  sha256:{2}...  {3}' -f ('META-' + $mf.ToUpperInvariant()), $mItem.Length, $mHash.Substring(0, 16), $mf)
            $toCopy += [pscustomobject]@{
                SlotId   = 'META-' + $mf.ToUpperInvariant()
                File     = $mf
                SrcPath  = $mp
                Kind     = 'META'
                Bytes    = $mItem.Length
                Sha256   = $mHash
                Required = $false
            }
        } else {
            $skippedOptional += $mf
            Write-Host ('  {0,-20} SKIP  METADATA  {1} (not found in MetaDir)' -f ('META-' + $mf.ToUpperInvariant()), $mf)
        }
    }

    if ($problems.Count -gt 0) {
        throw "Source verification FAILED - nothing copied:`n$($problems -join "`n")"
    }
    if ($toCopy.Count -eq 0) {
        throw 'No verified files found to push.'
    }

    Write-Host ''
    Write-Host "Source verification PASS ($($toCopy.Count) file(s) verified, $($skippedOptional.Count) optional absent)."

    # --- LFS guard -----------------------------------------------------------
    $lfsHits = @()
    foreach ($f in $toCopy) {
        $rel = Join-Path $BundleDir $f.File
        if (Test-LfsAttribute $rel) { $lfsHits += $rel }
    }
    if ($lfsHits.Count -gt 0) {
        throw "REFUSED: Git LFS filter matched custody path(s):`n$($lfsHits -join "`n")"
    }
    Write-Host 'LFS guard PASS (all files will be stored as direct git blobs).'
    Write-Host ''

    # --- Clean tracked-tree guard --------------------------------------------
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Fetch base branch (explicit refspec) --------------------------------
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
        } elseif ($remoteExists) {
            git fetch origin "+refs/heads/${BranchName}:refs/remotes/origin/${BranchName}" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git fetch of $BranchName failed." }
            git checkout -b $BranchName "origin/$BranchName" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BranchName failed." }
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "git checkout -b $BranchName origin/$BaseBranch failed." }
        }
    }

    # --- Copy verified files -------------------------------------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "Copy $($toCopy.Count) file(s) into $BundleDir" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($f in $toCopy) {
            Copy-Item -LiteralPath $f.SrcPath -Destination (Join-Path $targetDir $f.File) -Force
        }
        Write-Host "Copied $($toCopy.Count) file(s) to $BundleDir"
    }

    # --- Post-copy verification ----------------------------------------------
    Invoke-Step 'Re-verify copied files (size + SHA-256)' {
        $bad = @()
        foreach ($f in $toCopy) {
            $dst = Join-Path $targetDir $f.File
            if (-not (Test-Path -LiteralPath $dst -PathType Leaf)) { $bad += "$($f.SlotId): copy missing"; continue }
            $dItem = Get-Item -LiteralPath $dst
            $dHash = Get-Sha256Hex $dst
            if ($dItem.Length -ne $f.Bytes -or $dHash -ne $f.Sha256) {
                $bad += "$($f.SlotId): post-copy mismatch"
            }
        }
        if ($bad.Count -gt 0) { throw "Copied-file verification FAILED:`n$($bad -join "`n")" }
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

    # --- Emit custody summary ------------------------------------------------
    Invoke-Step 'Emit custody summary' {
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
        $summary = [pscustomobject]@{
            branch          = $BranchName
            commitSha       = $tip
            baseBranch      = $BaseBranch
            pushedFiles     = $entries
            skippedOptional = @($skippedOptional)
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
