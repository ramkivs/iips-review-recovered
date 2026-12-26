<#
.SYNOPSIS
  Archive the 6 local HDFC Life & SBI Life FY24-FY26 annual-report PDFs into
  the custody-only evidence branch `evidence/insurance-life-intake-raw`.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-insurance-life-local-pdfs.ps1 -DryRun
  powershell -ExecutionPolicy Bypass -File scripts\push-insurance-life-local-pdfs.ps1
#>
param(
    [string]$SourceDir = 'G:\W05_Filings\INSURANCE\LIFE\raw',
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-INSURANCE-INTAKE\raw',
    [string]$BranchName = 'evidence/insurance-life-intake-raw',
    [string]$RepoRoot = '',
    [string]$CommitMessage = 'evidence(insurance-life): archive HDFC Life & SBI Life FY24-FY26 AR PDFs',
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$Manifest = @(
    @{ SlotId = 'INS-HDFCLIFE-FY24'; File = 'INS-HDFCLIFE-FY24.pdf'; Bytes = 11432804 },
    @{ SlotId = 'INS-HDFCLIFE-FY25'; File = 'INS-HDFCLIFE-FY25.pdf'; Bytes = 11869180 },
    @{ SlotId = 'INS-HDFCLIFE-FY26'; File = 'INS-HDFCLIFE-FY26.pdf'; Bytes = 9888379  },
    @{ SlotId = 'INS-SBILIFE-FY24';  File = 'INS-SBILIFE-FY24.pdf';  Bytes = 10793330 },
    @{ SlotId = 'INS-SBILIFE-FY25';  File = 'INS-SBILIFE-FY25.pdf';  Bytes = 10874935 },
    @{ SlotId = 'INS-SBILIFE-FY26';  File = 'INS-SBILIFE-FY26.pdf';  Bytes = 12296748 }
)

if (-not $RepoRoot) {
    $RepoRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($PSScriptRoot, '..'))
}

function Get-Sha256Hex([string]$Path) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $fs = [System.IO.File]::OpenRead($Path)
    try {
        $bytes = $sha.ComputeHash($fs)
        return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
    } finally {
        $fs.Dispose()
        $sha.Dispose()
    }
}

function Test-PdfHeader([string]$Path) {
    $fs = [System.IO.File]::OpenRead($Path)
    try {
        $buf = New-Object byte[] 4
        $read = $fs.Read($buf, 0, 4)
        if ($read -lt 4) { return $false }
        return ([System.Text.Encoding]::ASCII.GetString($buf) -eq '%PDF')
    } finally {
        $fs.Dispose()
    }
}

Write-Host "=== Verify 6 local PDFs in $SourceDir ==="
$verified = @()
$errors = @()
foreach ($m in $Manifest) {
    $src = [System.IO.Path]::Combine($SourceDir, $m.File)
    if (-not [System.IO.File]::Exists($src)) {
        $errors += "$($m.SlotId): missing file $src"
        continue
    }
    $len = (New-Object System.IO.FileInfo($src)).Length
    if ($len -ne $m.Bytes) {
        $errors += "$($m.SlotId): byte length $len != expected $($m.Bytes)"
        continue
    }
    if (-not (Test-PdfHeader $src)) {
        $errors += "$($m.SlotId): invalid PDF header (does not start with %PDF)"
        continue
    }
    $sha = Get-Sha256Hex $src
    $verified += [pscustomobject]@{
        SlotId = $m.SlotId
        File   = $m.File
        Bytes  = $len
        Sha256 = $sha
    }
    Write-Host "  OK  $($m.File)  $len bytes  sha256:$sha"
}
if ($errors.Count -gt 0) {
    throw "Source verification FAILED:`n$($errors -join "`n")"
}

if ($DryRun) {
    Write-Host "Dry run complete (6/6 verified, nothing copied or pushed)."
    return
}

Push-Location $RepoRoot
try {
    $dirty = (git status --porcelain --untracked-files=no | Out-String).Trim()
    if ($dirty) {
        throw "Tracked modifications detected; commit or stash first:`n$dirty"
    }

    $origBranch = (git rev-parse --abbrev-ref HEAD | Out-String).Trim()
    git fetch origin "refs/heads/${BranchName}:refs/remotes/origin/${BranchName}"
    $localBranchOut = (git branch --list $BranchName | Out-String).Trim()
    if ($localBranchOut) {
        git checkout $BranchName | Out-Null
        git merge --ff-only "origin/$BranchName" | Out-Null
    } else {
        git checkout -b $BranchName "origin/$BranchName" | Out-Null
    }

    try {
        $targetDir = [System.IO.Path]::Combine($RepoRoot, $BundleDir)
        [void][System.IO.Directory]::CreateDirectory($targetDir)
        foreach ($v in $verified) {
            $src = [System.IO.Path]::Combine($SourceDir, $v.File)
            $dst = [System.IO.Path]::Combine($targetDir, $v.File)
            [System.IO.File]::Copy($src, $dst, $true)
            $dstSha = Get-Sha256Hex $dst
            if ($dstSha -ne $v.Sha256) {
                throw "$($v.SlotId): post-copy SHA-256 mismatch ($dstSha != $($v.Sha256))"
            }
        }

        git add -- $BundleDir
        $staged = (git diff --cached --name-only | Out-String).Trim()
        if (-not $staged) {
            Write-Host "Nothing new to commit (all 6 PDFs already archived on $BranchName)."
        } else {
            git commit -m $CommitMessage | Out-Null
            Write-Host "Committed:"
            git log -1 --oneline
        }

        git push -u origin $BranchName
        Write-Host ""
        Write-Host "Done. Report back branch tip + SHA-256 table above for extraction."
    } finally {
        if ($origBranch -and $origBranch -ne 'HEAD') {
            git checkout $origBranch | Out-Null
        }
    }
} finally {
    Pop-Location
}
