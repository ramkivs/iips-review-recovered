<#
.SYNOPSIS
  Push operator-supplied Capital-Markets E-06 brokerage/wealth PDFs (Angel One,
  Nuvama, Motilal Oswal FY24-FY26) onto a NEW evidence branch.

.DESCRIPTION
  Copies the seven VERIFIED_LOCAL PDFs pinned in the embedded operator manifest
  from -SourceDir into evidence\real-issuer\W11-EV-CAPITAL-MARKETS-BROKERAGE-INTAKE\raw
  on evidence/capital-markets-e06-raw (from origin/arena/47606b7c-iips-review-recovered),
  verifying size + SHA-256 + %PDF header before and after copy. The two Nuvama
  FY25/FY26 slots (IR 403, DOWNLOAD_ERROR_FAIL_CLOSED) are NOT in the push list:
  capture them via browser or BSE/NSE exchange archive, add to -SourceDir, and
  re-run (extend $Manifest) -- they stay fail-closed until attached.
  Modelled on scripts\push-insnl-intake.ps1. No PR; custody-only branch.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-cm-e06-intake.ps1 -WhatIf
  powershell -ExecutionPolicy Bypass -File scripts\push-cm-e06-intake.ps1 -SourceDir 'G:\W05_Filings\CAPITAL-MARKETS\E06\raw'
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$SourceDir = 'G:\W05_Filings\CAPITAL-MARKETS\E06\raw',
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-CAPITAL-MARKETS-BROKERAGE-INTAKE\raw',
    [string]$BranchName = 'evidence/capital-markets-e06-raw',
    [string]$BaseBranch = 'arena/47606b7c-iips-review-recovered',
    [string]$CommitMessage = 'Capital-Markets E-06 intake: raw filing PDFs pushed (operator-supplied) - Angel One/Nuvama/Motilal Oswal FY24-FY26 (9 of 9 complete SS16.588)',
    [string]$RepoRoot = ''
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Manifest = @(
    [pscustomobject]@{
        SlotId     = 'CME06-L1-ANGEL-FY24'
        File       = 'ANGELONE_FY24.pdf'
        Bytes      = 9279535
        Sha256     = '61f9da1cbb46e19935dd6a6295c3bb239bf7dafb244f2440add5be0a40cb99ff'
        SourceMode = 'CANDIDATE_EXCHANGE_BSE'
        SourceUrl  = 'https://bseindia.com/xml-data/corpfiling/AttachHis/b04f1756-3d4e-4b07-9917-54a6664500be.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L1-ANGEL-FY25'
        File       = 'ANGELONE_FY25.pdf'
        Bytes      = 21507927
        Sha256     = 'bbf4b5122ab378e5b1bb0ce587684f37c217440278c2e597fda13ae3f51be16d'
        SourceMode = 'CANDIDATE_ARCHIVE_NSE'
        SourceUrl  = 'https://nsearchives.nseindia.com/annual_reports/AR_26437_ANGELONE_2024_2025_A_16052025212345.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L1-ANGEL-FY26'
        File       = 'ANGELONE_FY26.pdf'
        Bytes      = 9386010
        Sha256     = '0848c861ee643d31a50c1258487583cca1f148a2fcadc0c9477be53754f7f0b7'
        SourceMode = 'CANDIDATE_EXCHANGE_BSE'
        SourceUrl  = 'https://www.bseindia.com/xml-data/corpfiling/AttachHis/8a3dd74f-4f43-40ac-8ba2-f5f1c1dd6128.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-NUVAMA-FY24'
        File       = 'NUVAMA_FY24.pdf'
        Bytes      = 14121215
        Sha256     = '4b4b6b1d79ddffdb010a6c70008a3839bc91de82240688e8b3fa47b93fc290d9'
        SourceMode = 'CANDIDATE_EXCHANGE_BSE'
        SourceUrl  = 'https://bseindia.com/xml-data/corpfiling/AttachHis/c2b03f50-a4cf-440a-a1e1-6c7f9f2bcca3.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-MOTILAL-FY24'
        File       = 'MOTILALOFS_FY24.pdf'
        Bytes      = 17504678
        Sha256     = '07f159f5cb3097595a9f82a048bef62201b1fbebb64da099a03dae21f182572b'
        SourceMode = 'CANDIDATE_IR'
        SourceUrl  = 'https://www.motilaloswal.com/content/dam/mofsl-website-adobe/investor-relations/annual-reports/annual-report-2023-24.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-MOTILAL-FY25'
        File       = 'MOTILALOFS_FY25.pdf'
        Bytes      = 19266091
        Sha256     = 'a5c397c5d8195ea47530d432c86024176c4e89b76424da4ecbcd603ed0a89609'
        SourceMode = 'CANDIDATE_IR'
        SourceUrl  = 'https://www.motilaloswal.com/content/dam/mofsl-website-adobe/investor-relations/annual-reports/annual-report-2024-25.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-NUVAMA-FY25'
        File       = 'Nuvama-Annual-Report-FY-24-25-1.pdf'
        Bytes      = 7989852
        Sha256     = '8f14cdbbdbc259319233fd8a96b4b5153c2265a780df1b3909d7d872cacca046'
        SourceMode = 'MANUAL_BROWSER_IR'
        SourceUrl  = 'https://www.nuvama.com/wp-content/uploads/2025/08/Nuvama-Annual-Report-FY-24-25-1.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-NUVAMA-FY26'
        File       = 'SEAnnualReport.pdf'
        Bytes      = 10223359
        Sha256     = 'fdbc00cb3a540b94534977318e986c5776593e5d3bbed49ca0c6edef1a317135'
        SourceMode = 'MANUAL_BROWSER_IR'
        SourceUrl  = 'https://www.nuvama.com/wp-content/uploads/2026/09/SEAnnualReport.pdf'
    },
    [pscustomobject]@{
        SlotId     = 'CME06-L2-MOTILAL-FY26'
        File       = 'MOTILALOFS_FY26.pdf'
        Bytes      = 8195250
        Sha256     = '1d8d6d4e456486916314d543f8a6e00299f5558dffa763007c7382867134c0b0'
        SourceMode = 'CANDIDATE_IR'
        SourceUrl  = 'https://www.motilaloswal.com/content/dam/mofsl-website-adobe/investor-relations/annual-reports/annual-report-2025-2026.pdf'
    }
)
$MissingFailClosed = @()  # complete 9/9 since SS16.588 (Nuvama attachments hash-pinned above)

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

if (-not $RepoRoot) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
}
Push-Location $RepoRoot
try {
    Write-Host "Repo root : $RepoRoot"
    Write-Host "SourceDir : $SourceDir"
    Write-Host "Branch    : $BranchName (from origin/$BaseBranch)"
    Write-Host "Fail-closed missing (skipped, capture separately): $($MissingFailClosed -join '; ')"
    Write-Host ''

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
        Write-Host ('  {0,-22} {1}  {2,12:N0} bytes  sha256:{3}...  pdf:{4}' -f $m.SlotId, $(if ($ok) { 'OK ' } else { 'BAD' }), $item.Length, $hash.Substring(0, 16), $isPdf)
    }
    if ($problems.Count -gt 0) {
        throw "Source verification FAILED - nothing copied:`n$($problems -join "`n")"
    }
    Write-Host "Source verification PASS ($($Manifest.Count)/$($Manifest.Count) size + SHA-256 + %PDF)."
    Write-Host ''

    git fetch origin "+refs/heads/${BaseBranch}:refs/remotes/origin/${BaseBranch}" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git fetch of $BaseBranch failed." }

    $statusLines = @(git status --porcelain)
    # Ignore this script itself: a just-pulled fix shows as ' M' vs HEAD and must not self-block.
    $scriptRel = (Resolve-Path -Relative $PSCommandPath) -replace '^\.\\', '' -replace '\\', '/'
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' -and ($_.Substring(3).Trim('"') -ne $scriptRel) })
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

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

    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "New-Item -ItemType Directory -Force $targetDir; copy $($Manifest.Count) file(s)" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        foreach ($m in $Manifest) {
            Copy-Item -LiteralPath (Join-Path $SourceDir $m.File) -Destination (Join-Path $targetDir $m.File) -Force
        }
        Write-Host "Copied $($Manifest.Count) file(s) to $BundleDir"
    }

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
        Write-Host "Copied-file verification PASS ($($Manifest.Count)/$($Manifest.Count))."
    }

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

    Invoke-Step "git push -u origin $BranchName" {
        git push -u origin $BranchName
    }

    Write-Host ''
    Write-Host 'Done. Evidence branch pushed (custody-only; no PR, not merged).'
    Write-Host 'Still fail-closed (capture via browser/exchange, then re-run extended):'
    foreach ($s in $MissingFailClosed) { Write-Host "  $s" }
    Write-Host "Report back the branch tip:  git log -1 --oneline (on $BranchName)"
}
finally {
    Pop-Location
}
