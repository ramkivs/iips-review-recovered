<#
.SYNOPSIS
  Check the operator-supplied Technology (IT services) filings and push them to an evidence branch.

.DESCRIPTION
  1. Reads the expected file list from technology-intake-worksheet.json (12 annual reports + 3 NSE price files).
  2. Checks every file against your download manifest: status, byte count and SHA-256.
     Also checks for missing files, unexpected files, the same file saved under two names,
     web pages saved as .pdf or .zip, and files over GitHub's 100 MB limit. Stops if anything is wrong.
  3. Adds one commit to evidence/technology-intake-raw on GitHub and pushes it. The branch is created
     from -BaseBranch if it does not exist. Never forces, never merges.
  4. Confirms that GitHub has the commit.

  Based on push-telecom-intake.ps1 (manifest checks) and push-auto-intake-batch2.ps1 (push method).
  Does not switch branches or touch your working files: the commit is built in a temporary index.
  Files are stored byte for byte. Safe to run again: if everything is already there it says so and stops.

  The manifest is found automatically as manifest*.csv or manifest*.json in SourceDir. It needs the columns
  File, Status, Bytes and SHA256. Status must be OK or OK_MANUAL. It is pushed next to the worksheet as
  technology-operator-manifest.csv or .json.

.EXAMPLE
  # Dry run first: every check, nothing committed or pushed.
  powershell -ExecutionPolicy Bypass -File scripts\push-technology-intake.ps1 -WhatIf

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\push-technology-intake.ps1

.EXAMPLE
  # Push what you have so far, without a manifest.
  powershell -ExecutionPolicy Bypass -File scripts\push-technology-intake.ps1 -AllowPartial -NoManifest

.EXAMPLE
  # Add files that are not in the worksheet. With several names, run this from a PowerShell prompt, not with -File.
  .\scripts\push-technology-intake.ps1 -ExtraFiles 'TECH-INFY-FY23.pdf','TECH-PRICE-20230331.zip'

.EXAMPLE
  # Download the company results releases listed in the worksheet, check them and push them.
  powershell -ExecutionPolicy Bypass -File scripts\push-technology-intake.ps1 -Releases

.NOTES
  Needs git on PATH, and 'gh' only with -CreatePR. The repository is public.
  Report a file over 100 MB instead of compressing it: compressing changes the hash.
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Folder holding the downloaded files.
    [string]$SourceDir = 'G:\W05_Filings\TECHNOLOGY\raw',

    # Download manifest, CSV or JSON. Default: the only manifest*.csv or manifest*.json in SourceDir.
    [string]$Manifest = '',

    # Push without a manifest. Hashes are then computed from the files, not compared with a download record.
    [switch]$NoManifest,

    # Push the expected files that are present, and list the missing ones.
    [switch]$AllowPartial,

    # Files to push that the worksheet does not list (reserve issuers, FY23, fact sheets).
    [string[]]$ExtraFiles = @(),

    # Work on the worksheet's releaseFiles instead of the annual reports: download any that are not in
    # SourceDir yet, then check and push them. No manifest is used. Also downloads with -WhatIf.
    [switch]$Releases,

    # Evidence branch, and the branch it is created from the first time.
    [string]$BranchName = 'evidence/technology-intake-raw',
    [string]$BaseBranch = 'main',

    # Open a pull request after pushing. This script never merges.
    [switch]$CreatePR
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$intakeDir = 'evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE'
$bundle = "$intakeDir/raw"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$maxBytes = 100MB
$okStatuses = @('OK', 'OK_MANUAL')

function Get-Sha256([string]$Path) {
    # .NET, because Get-FileHash misbehaves under -WhatIf on PowerShell 5.1.
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($Path)
    try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
    finally { $stream.Close(); $sha.Dispose() }
}

function Get-FirstBytes([string]$Path) {
    $buffer = New-Object byte[] 1024
    $stream = [System.IO.File]::OpenRead($Path)
    try { [void]$stream.Read($buffer, 0, 1024) }
    finally { $stream.Close() }
    return [System.Text.Encoding]::ASCII.GetString($buffer)
}

function Assert-Git([string]$What) {
    if ($LASTEXITCODE -ne 0) { throw "$What failed (git exit code $LASTEXITCODE)." }
}

# --- 1. Expected files, from the worksheet -----------------------------------
$worksheetPath = Join-Path $repoRoot "$intakeDir/technology-intake-worksheet.json"
if (-not (Test-Path -LiteralPath $worksheetPath -PathType Leaf)) { throw "Worksheet not found: $worksheetPath" }
$worksheet = Get-Content -LiteralPath $worksheetPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($Releases) {
    if ($Manifest) { throw 'Use -Manifest or -Releases, not both.' }
    $NoManifest = [switch]$true
    $expected = @($worksheet.releaseFiles | ForEach-Object { $_.fileName })
}
else { $expected = @($worksheet.expectedFiles | ForEach-Object { $_.fileName }) }
if ($expected.Count -eq 0) { throw 'The worksheet lists no expected files.' }

if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
    throw "SourceDir not found: $SourceDir (connect the drive, or pass -SourceDir)."
}
$SourceDir = (Resolve-Path -LiteralPath $SourceDir).ProviderPath

if ($Releases) {
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    $agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
    $failed = @()
    foreach ($file in $worksheet.releaseFiles) {
        $target = Join-Path $SourceDir $file.fileName
        if (Test-Path -LiteralPath $target -PathType Leaf) { continue }
        # Download beside the target and rename only a real PDF, so a blocked page is never kept.
        $part = "$target.part"
        try {
            Invoke-WebRequest -Uri $file.sourceUrl -OutFile $part -UseBasicParsing -UserAgent $agent -TimeoutSec 180
            if (-not (Get-FirstBytes $part).Contains('%PDF-')) { throw 'the site did not return a PDF' }
            [System.IO.File]::Move($part, $target)
            Write-Host "Downloaded: $($file.fileName)"
        }
        catch {
            $failed += "$($file.fileName)`n    $($file.sourceUrl)`n    ($($_.Exception.Message))"
            if ([System.IO.File]::Exists($part)) { [System.IO.File]::Delete($part) }
        }
    }
    if ($failed.Count -gt 0) {
        Write-Host "`nCould not download $($failed.Count). Open each link in a browser and save it in $SourceDir under the name shown:"
        $failed | ForEach-Object { Write-Host "  $_" }
        if (-not $AllowPartial) { throw 'Nothing pushed. Run this again once those files are saved, or add -AllowPartial to push the rest now.' }
    }
}

# --- 2. Manifest -------------------------------------------------------------
if ($NoManifest -and $Manifest) { throw 'Use -Manifest or -NoManifest, not both.' }
if (-not $NoManifest -and -not $Manifest) {
    $found = @(Get-ChildItem -LiteralPath $SourceDir -File | Where-Object { $_.Name -like 'manifest*.csv' -or $_.Name -like 'manifest*.json' })
    if ($found.Count -eq 0) { throw "No manifest*.csv or manifest*.json in $SourceDir. Pass -Manifest, or -NoManifest to push without one." }
    if ($found.Count -gt 1) { throw "More than one manifest in $SourceDir ($($found.Name -join ', ')). Pass -Manifest." }
    $Manifest = $found[0].FullName
}

$problems = @()
$rows = @{}
if ($Manifest) {
    if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) { throw "Manifest not found: $Manifest" }
    $Manifest = (Resolve-Path -LiteralPath $Manifest).ProviderPath
    $extension = [System.IO.Path]::GetExtension($Manifest).ToLowerInvariant()
    if ($extension -eq '.csv') { $parsed = Import-Csv -LiteralPath $Manifest }
    elseif ($extension -eq '.json') { $parsed = Get-Content -LiteralPath $Manifest -Raw -Encoding UTF8 | ConvertFrom-Json }
    else { throw "The manifest must be .csv or .json: $Manifest" }
    foreach ($row in @($parsed)) {
        foreach ($column in 'File', 'Status', 'Bytes', 'SHA256') {
            if ($row.PSObject.Properties.Name -notcontains $column) { throw "The manifest has no '$column' column: $Manifest" }
        }
        if ($rows.ContainsKey($row.File)) { $problems += "$($row.File): listed twice in the manifest" }
        $rows[$row.File] = $row
        if ($expected -notcontains $row.File -and $ExtraFiles -notcontains $row.File) {
            $problems += "$($row.File): in the manifest but not in the worksheet (add it with -ExtraFiles if intended)"
        }
    }
    Write-Host "Manifest  : $Manifest ($($rows.Count) files)"
}
else {
    Write-Host 'Manifest  : none (-NoManifest). Hashes below are of the files as found.'
}
Write-Host "Source    : $SourceDir"
Write-Host "Branch    : $BranchName"
Write-Host ''

# --- 3. Check every file -----------------------------------------------------
$files = @()
$missing = @()
$seen = @{}
foreach ($name in @($expected + $ExtraFiles | Select-Object -Unique)) {
    if ($name -match '[\\/]') { $problems += "${name}: give a file name, not a path"; continue }
    $path = Join-Path $SourceDir $name
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        # With -AllowPartial, a file the manifest calls downloaded must still be here.
        $claimed = $rows.ContainsKey($name) -and $okStatuses -contains $rows[$name].Status
        if ($AllowPartial -and $expected -contains $name -and -not $claimed) { $missing += $name }
        else { $problems += "${name}: not found in $SourceDir" }
        continue
    }
    $size = (Get-Item -LiteralPath $path).Length
    $sha = Get-Sha256 $path
    if ($size -gt $maxBytes) { $problems += "${name}: $size bytes, over GitHub's 100 MB limit" }

    $start = Get-FirstBytes $path
    if ($name -like '*.pdf' -and -not $start.Contains('%PDF-')) { $problems += "${name}: not a PDF (possibly a saved web page)" }
    if ($name -like '*.zip' -and -not $start.StartsWith('PK', [System.StringComparison]::Ordinal)) { $problems += "${name}: not a ZIP (possibly a saved web page)" }

    if ($seen.ContainsKey($sha)) { $problems += "${name}: same content as $($seen[$sha])" }
    else { $seen[$sha] = $name }

    if ($Manifest) {
        if (-not $rows.ContainsKey($name)) { $problems += "${name}: not listed in the manifest" }
        else {
            $row = $rows[$name]
            if ($okStatuses -notcontains $row.Status) { $problems += "${name}: manifest status is '$($row.Status)'" }
            if ("$($row.Bytes)" -ne "$size") { $problems += "${name}: $size bytes, manifest says $($row.Bytes)" }
            if ("$($row.SHA256)" -ne $sha) { $problems += "${name}: SHA-256 differs from the manifest" }
        }
    }
    $files += @{ Name = $name; Path = $path; Repo = "$bundle/$name" }
    Write-Host ('{0,-38} {1,12:N0} bytes  {2}' -f $name, $size, $sha)
}
if ($problems.Count -gt 0) { throw "Nothing pushed. Fix these first:`n$($problems -join "`n")" }
if ($files.Count -eq 0) { throw "Nothing to push: none of the expected files are in $SourceDir." }
if ($missing.Count -gt 0) { Write-Host "`nStill missing ($($missing.Count)): $($missing -join ', ')" }

$fileCount = $files.Count
if ($Manifest) {
    $files += @{ Name = 'manifest'; Path = $Manifest; Repo = "$intakeDir/technology-operator-manifest$extension" }
    $checked = 'Byte counts and SHA-256 checked against the operator manifest.'
}
else { $checked = 'No operator manifest was supplied.' }

$oldIndex = $env:GIT_INDEX_FILE
$tempIndex = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), 'technology-intake-' + [System.Guid]::NewGuid().ToString('N') + '.index')
Push-Location $repoRoot
try {
    # --- 4. Start from the evidence branch on GitHub, or from the base branch ---
    $existing = @(git ls-remote origin "refs/heads/$BranchName")
    Assert-Git 'git ls-remote'
    if ($existing.Count -gt 0) { $from = $BranchName } else { $from = $BaseBranch }
    git fetch origin "refs/heads/$from"
    Assert-Git "Fetching $from"
    $base = git rev-parse --verify FETCH_HEAD
    Assert-Git "Reading $from"
    Write-Host ''
    Write-Host "Starting from $from at $base"

    if ($WhatIfPreference) {
        Write-Host "DRY RUN: all $fileCount files passed. Nothing was committed or pushed."
        return
    }

    # --- 5. Build one commit in a temporary index ------------------------------
    $env:GIT_INDEX_FILE = $tempIndex
    git read-tree $base
    Assert-Git 'git read-tree'
    foreach ($f in $files) {
        $blob = git hash-object -w --no-filters -- $f.Path
        Assert-Git "Storing $($f.Name)"
        git update-index --add --cacheinfo "100644,$blob,$($f.Repo)"
        Assert-Git "Adding $($f.Repo)"
    }
    $tree = git write-tree
    Assert-Git 'git write-tree'
    $baseTree = git show -s '--format=%T' $base
    Assert-Git 'Reading the base tree'
    if ($tree -eq $baseTree) {
        Write-Host "ALREADY DONE: all $fileCount files are on $BranchName, commit $base."
    }
    else {
        $commit = git commit-tree $tree -p $base -m "Technology E-06 intake: $fileCount raw files (operator-supplied)" -m $checked
        Assert-Git 'git commit-tree'
        git diff-tree -r --no-renames --name-status $base $commit

        # --- 6. Push (fast-forward only) and confirm ----------------------------
        git push origin "${commit}:refs/heads/$BranchName"
        Assert-Git 'git push'
        $remote = @(git ls-remote origin "refs/heads/$BranchName")
        Assert-Git 'git ls-remote'
        if ($remote.Count -eq 0 -or ($remote[0] -split '\s+')[0] -ne $commit) { throw "GitHub does not show commit $commit on $BranchName." }
        Write-Host ''
        Write-Host "SUCCESS: $fileCount files on $BranchName, commit $commit."
    }

    if ($CreatePR) {
        gh pr create --base $BaseBranch --head $BranchName --title 'Technology E-06 intake: raw filings (operator-supplied)' --body "Raw Technology filings. $checked Do not merge yet."
        if ($LASTEXITCODE -ne 0) { throw 'The files are pushed, but gh could not open the pull request.' }
    }
}
finally {
    $env:GIT_INDEX_FILE = $oldIndex
    if ([System.IO.File]::Exists($tempIndex)) { [System.IO.File]::Delete($tempIndex) }
    Pop-Location
}
