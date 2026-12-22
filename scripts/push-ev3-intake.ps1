<#
.SYNOPSIS
  Push operator-supplied Capital-Markets EV-3 boundary-AMC PDFs (Kotak, Axis,
  Tata, Sundaram, Baroda BNP AMCs FY24-FY26) onto a NEW evidence branch.

.DESCRIPTION
  Copies the fifteen VERIFIED_LOCAL PDFs pinned in the embedded operator manifest
  from -SourceDir into evidence\real-issuer\W11-EV-CAPITAL-MARKETS-EV3-INTAKE\raw
  on evidence/capital-markets-ev3-raw (from origin/arena/47606b7c-iips-review-recovered),
  verifying size + SHA-256 + %PDF header before and after copy. Slots pinned SS16.593
  from capital_markets_ev3_arena_manifest.json (15 of 15; docClass per entry).
  Modelled on scripts\push-insnl-intake.ps1. No PR; custody-only branch.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-ev3-intake.ps1 -WhatIf
  powershell -ExecutionPolicy Bypass -File scripts\push-ev3-intake.ps1 -SourceDir 'G:\W05_Filings\CAPITAL_MARKETS_EV3\raw'
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$SourceDir = 'G:\W05_Filings\CAPITAL_MARKETS_EV3\raw',
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-CAPITAL-MARKETS-EV3-INTAKE\raw',
    [string]$BranchName = 'evidence/capital-markets-ev3-raw',
    [string]$BaseBranch = 'arena/47606b7c-iips-review-recovered',
    [string]$CommitMessage = 'Capital-Markets EV-3 intake: raw filing PDFs pushed (operator-supplied) - Kotak/Axis/Tata/Sundaram/Baroda BNP AMCs FY24-FY26 (16 entries SS16.596: 15 canonical + Kotak FY26 MF alternate)',
    [string]$RepoRoot = ''
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Manifest = @(
    [pscustomobject]@{
        SlotId     = 'EV3-AXISAMC-FY24'
        File       = 'AXISAMC_FY24.pdf'
        Bytes      = 2145467
        Sha256     = '62d1452675a616f403ff9d6c5e92d0675a528d91cf92c041ef2f061282aee7d5'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://transact.axismf.com/about-us#financials'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-AXISAMC-FY25'
        File       = 'AXISAMC_FY25.pdf'
        Bytes      = 5538498
        Sha256     = '2707a5d16490f2f63864f13e6bdc97f04f5a73ca167f979845a52044dea2c2a6'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.axisbank.com/docs/default-source/annual-reports/for-subsidiaries/axis-asset-management-company-limited-for-the-year-ended-24-25.pdf'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-AXISAMC-FY26'
        File       = 'AXISAMC_FY26.pdf'
        Bytes      = 18149793
        Sha256     = '72cfc102d689496e7ab52e441c410dd1b921aed804b2951b6c6ac3c99a37e1fb'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.axismf.com/1/5/700/702/706/Axis_Mutual_Fund_Annual_Report_FY_2025_26_4.pdf'
        DocClass   = 'MF_FULL_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-BARODABNP-FY24'
        File       = 'BARODABNP_FY24.pdf'
        Bytes      = 4310917
        Sha256     = '56f260c5eea65b92e76656cf0dcfdc4d57182b89d46bfd42d37452886f27bc8b'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.barodabnpparibasmf.in/downloads/financial-reports'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-BARODABNP-FY25'
        File       = 'BARODABNP_FY25.pdf'
        Bytes      = 19872522
        Sha256     = '5de9ef0333a8df8daa3741f72bd4e381a8f5a41aa3127010990df78b0a4e119f'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.barodabnpparibasmf.in/downloads/financial-reports'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-BARODABNP-FY26'
        File       = 'BARODABNP_FY26.pdf'
        Bytes      = 22315850
        Sha256     = 'fe2de0e2ad6a8f2aec2132b2a16454b0fc28bcbcbe1f37631b6817d5afbfde7f'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.barodabnpparibasmf.in/downloads/financial-reports'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-KOTAKAMC-FY24'
        File       = 'KOTAKAMC_FY24.pdf'
        Bytes      = 713298
        Sha256     = '305cacdd7e1d1eb1ac9079bbbc4a426d99efae8e894444ed413dc3c0c69829b2'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.kotakmf.com/Information/forms-and-downloads'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-KOTAKAMC-FY25'
        File       = 'KOTAKAMC_FY25.pdf'
        Bytes      = 740862
        Sha256     = '7ce0a08ec5883ddbe046b0e8ce063f6c95dd97dd1dc7e2655cb204ff206940a7'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.kotak.bank.in/content/dam/Kotak/investor-relation/Financial-Result/Annual-Reports/FY-2025/subsidiaries/Kotak-Mahindra-Asset-Management-Company-Limited_FY2024-25.pdf'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-KOTAKAMC-FY26'
        File       = 'KOTAKAMC_FY 2025-26.pdf'
        Bytes      = 992866
        Sha256     = 'c4fb1fc6ae6750a3fddb12dd9fd5a3d331e2dcb58083a2ac1a2b75c204b9f4a2'
        SourceMode = 'MANUAL_BROWSER_AMC_IR_ATTACHMENT'
        SourceUrl  = 'attachment-provided-2026-12-22'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-SUNDARAMAMC-FY24'
        File       = 'SUNDARAMAMC_FY24.pdf'
        Bytes      = 776899
        Sha256     = '33e91cf150ea4b4e99066481fe6f2d4a0249b9465bc6a05ea7e56993258a1658'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.sundarammutual.com/financials'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-SUNDARAMAMC-FY25'
        File       = 'SUNDARAMAMC_FY25.pdf'
        Bytes      = 776025
        Sha256     = '15c70162b28aa7dd069eed42d5bec350b2cbbf49276e3900e971ea7fcb8d0e95'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.sundarammutual.com/auditreports_pdf/2024-2025/SAMCL_Annual_Report_2024_25.pdf'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-SUNDARAMAMC-FY26'
        File       = 'SUNDARAMAMC_FY26.pdf'
        Bytes      = 944460
        Sha256     = 'e3fce46c6dc3b18d10c2b46209b3ed8f91f320ef2d4a5695bd87440f254e2500'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.sundarammutual.com/extract-annual-report'
        DocClass   = 'AMC_ENTITY_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-TATAAMC-FY24'
        File       = 'TATAAMC_FY24.pdf'
        Bytes      = 5142361
        Sha256     = 'ac9aaed99ff0b273582c4c260c8b015fe6aa8c9632816b2a568b49cc9020c402'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.tatamutualfund.com'
        DocClass   = 'MF_FULL_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-TATAAMC-FY25'
        File       = 'TATAAMC_FY25.pdf'
        Bytes      = 4694812
        Sha256     = '031f53ab0e080dfba8b8bc8df4fdcfe86af0afb17f41bdd2efc4d19fc2a4eae9'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.tatamutualfund.com'
        DocClass   = 'MF_FULL_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-TATAAMC-FY26'
        File       = 'TATAAMC_FY26.pdf'
        Bytes      = 52887894
        Sha256     = 'd966ae5e206b4adb7302ab4543dde0ae27f6380225059eddce4cc2ffa19985ad'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://www.tatamutualfund.com'
        DocClass   = 'MF_FULL_AR'
    },
    [pscustomobject]@{
        SlotId     = 'EV3-KOTAKAMC-FY26-ALT'
        File       = 'KOTAKAMC_FY26.pdf'
        Bytes      = 11729303
        Sha256     = 'b2255be191359546b9ce993c74b807813e6baab26e2e8bc19a7706cd3fcd4d24'
        SourceMode = 'MANUAL_BROWSER_AMC_IR'
        SourceUrl  = 'https://vatseelabs-s3.kotakmf.com/FAD/Annual-Report/Abridged-Annual-Report-for-FY-2025-26/AbridgedAnnualReportFY202526.pdf'
        DocClass   = 'MF_ABRIDGED_AR'
    }
)
$MissingFailClosed = @()  # complete SS16.596 (Kotak AMC AR attachment pinned; MF abridged retained as ALT entry)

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
