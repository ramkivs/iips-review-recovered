<#
.SYNOPSIS
  Verify and push the six files listed in the supplied IHCL evidence manifest.
.DESCRIPTION
  Inspired by push-telecom-ev1-intake.ps1. Reads files from InputRoot (by default
  inferred from the manifest under handoff/consumer-e06-2026-12-13/reviews).
  Verifies the expected paths, sizes, hashes and PDF headers, then copies only
  absent files and the manifest into RepoRoot, without overwriting evidence.
  Stages only those seven files and pushes only the current Arena branch.
  A matching hash does not establish authenticity, dates, listing/action coverage,
  market-session eligibility or readiness. Nothing is promoted by this script.
  -WhatIf validates local inputs but makes no copies, commits or network calls.
.EXAMPLE
  .\scripts\push-ihcl-evidence.ps1 -Manifest 'G:\w05-filings\IHCL\handoff\consumer-e06-2026-12-13\reviews\IHCL_manifest.csv' -WhatIf
.EXAMPLE
  .\scripts\push-ihcl-evidence.ps1 -Manifest 'C:\path\IHCL_manifest.csv'
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)][string]$Manifest,
    [string]$InputRoot = '',
    [string]$RepoRoot = ''
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$expectedBranch = 'arena/d1a83251-iips-review-recovered'
$prefix = 'handoff/consumer-e06-2026-12-13/reviews/'
$manifestTarget = $prefix + 'IHCL_manifest.csv'
# Pin the exact attached manifest's path, hash, size and stated status. Item is
# deliberately not a key: the supplied manifest repeats Item 1.
$expected = @{
    ($prefix + '_sources/EQUITY_L.csv') = @('c072fceaa325bbd3e7d1bd726b3dcf7411a148dc49e2e340b56eaf6e4bfb9cce', 188103, 'ALREADY_PRESENT')
    ($prefix + '_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV') = @('5197f95457d4171433eb10af00b3c4c2dd424354aaa5971f309e5fea8e97b6a0', 871851, 'ALREADY_PRESENT')
    ($prefix + 'BhavCopy_BSE_CM_0_0_0_20261224_F_0000.CSV') = @('3b4f8da24a8e6dfd5bcac6e8147a31e4d008cf7a218794c08412f5a9d0628331', 859726, 'ALREADY_PRESENT')
    ($prefix + 'Exchange_Trading_Calendar_2026.pdf') = @('aa97e0afc0ce394097f2fc62631c68e3c2e4c7c23541ed35f21d9fc06b0dcacb', 176256, 'ALREADY_PRESENT')
    ($prefix + 'IHCL_FY2026_Periods_BVPS_Source.pdf') = @('68f8cab55f59b46b7a8d66b74e861cd6ae1068ad233bbe0eb750fbdc709d6439', 11370143, 'ALREADY_PRESENT')
    ($prefix + 'IHCL_BSE_NSE_Listing_Window_2026.csv') = @('1883257c8baf5a3afb0e168b82b9edef0b7582c805877d110eb2daa5c4cc3390', 342, 'BUILT')
}
function Get-LocalSha256([string]$Path) {
    $stream = [IO.File]::OpenRead($Path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
    finally { $stream.Dispose(); $sha.Dispose() }
}
function Assert-NoReparse([string]$Path, [string]$Root) {
    $full = [IO.Path]::GetFullPath($Path)
    $base = [IO.Path]::GetFullPath($Root).TrimEnd('\', '/')
    if (-not $full.StartsWith($base + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Path is outside RepoRoot: $full"
    }
    $relative = $full.Substring($base.Length).TrimStart('\', '/')
    $current = $base
    foreach ($component in ($relative -split '[\\/]')) {
        $current = Join-Path $current $component
        if (-not (Test-Path -LiteralPath $current)) { throw "Missing path: $current" }
        if (((Get-Item -LiteralPath $current -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Reparse point is not allowed: $current"
        }
    }
}
function Ensure-SafeDestination([string]$Path, [string]$Root, [bool]$Create) {
    $full = [IO.Path]::GetFullPath($Path)
    $base = [IO.Path]::GetFullPath($Root).TrimEnd('\', '/')
    if (-not $full.StartsWith($base + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Destination outside RepoRoot: $full"
    }
    $relative = $full.Substring($base.Length).TrimStart('\', '/')
    $current = $base
    foreach ($component in ($relative -split '[\\/]')) {
        $current = Join-Path $current $component
        if (Test-Path -LiteralPath $current) {
            $item = Get-Item -LiteralPath $current -Force
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Destination reparse point: $current" }
            if (-not $item.PSIsContainer) { throw "Destination parent is not a directory: $current" }
        } elseif ($Create) {
            New-Item -ItemType Directory -Path $current -ErrorAction Stop | Out-Null
        }
    }
}
function Copy-VerifiedNoOverwrite([string]$Source, [string]$Destination, [string]$ExpectedHash) {
    if (Test-Path -LiteralPath $Destination) {
        Assert-NoReparse $Destination $repo
        if (-not (Test-Path -LiteralPath $Destination -PathType Leaf) -or (Get-LocalSha256 $Destination) -cne $ExpectedHash) {
            throw "Destination exists with different bytes: $Destination"
        }
        return
    }
    $inputStream = [IO.File]::Open($Source, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        $outputStream = [IO.File]::Open($Destination, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
    } finally { $inputStream.Dispose() }
    if ((Get-LocalSha256 $Destination) -cne $ExpectedHash) { throw "Copied file hash mismatch: $Destination; nothing committed or pushed." }
}
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is required.' }
if (-not $RepoRoot) {
    $candidate = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
    if (Test-Path -LiteralPath (Join-Path $candidate '.git')) { $RepoRoot = $candidate }
    else {
        $inferred = @(& git rev-parse --show-toplevel 2>$null)
        if ($LASTEXITCODE -ne 0 -or $inferred.Count -ne 1) { throw 'Pass -RepoRoot for the intended Git repository.' }
        $RepoRoot = $inferred[0]
    }
}
$repo = (Resolve-Path -LiteralPath $RepoRoot).Path
if (((Get-Item -LiteralPath $repo -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'RepoRoot must not be a reparse point.' }
if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) { throw "Manifest not found: $Manifest" }
$manifestFull = (Resolve-Path -LiteralPath $Manifest).Path
if (-not $InputRoot) {
    $reviews = Split-Path -Parent $manifestFull
    $consumer = Split-Path -Parent $reviews
    $handoff = Split-Path -Parent $consumer
    if ((Split-Path -Leaf $reviews) -ine 'reviews' -or (Split-Path -Leaf $consumer) -ine 'consumer-e06-2026-12-13' -or (Split-Path -Leaf $handoff) -ine 'handoff') {
        throw 'Cannot infer InputRoot from manifest location; pass -InputRoot to the directory containing handoff.'
    }
    $InputRoot = Split-Path -Parent $handoff
}
if (-not (Test-Path -LiteralPath $InputRoot -PathType Container)) { throw "InputRoot not found: $InputRoot" }
$sourceRoot = (Resolve-Path -LiteralPath $InputRoot).Path
if (((Get-Item -LiteralPath $sourceRoot -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'InputRoot must not be a reparse point.' }
$manifestHash = Get-LocalSha256 $manifestFull
if ($manifestHash -cne '110c9d32258352a2c5ce8011d6a4c1abcce494ced036081b09500df9405fdff7') {
    throw 'Manifest bytes differ from the attached IHCL_manifest.csv; do not rewrite provenance or line endings.'
}
$rows = @(Import-Csv -LiteralPath $manifestFull)
if ($rows.Count -ne $expected.Count) { throw "Expected exactly $($expected.Count) rows; got $($rows.Count)." }
foreach ($column in @('Item','File','Status','sha256','size_bytes','SourceUrl','MarketDate','Note','RecordedAt')) {
    if ($rows[0].PSObject.Properties.Name -notcontains $column) { throw "Missing CSV column: $column" }
}
$seen = @{}
$verified = @()
foreach ($row in $rows) {
    $rel = ($row.File -replace '\\+', '/')
    if (-not $expected.ContainsKey($rel) -or $seen.ContainsKey($rel)) { throw "Unexpected or duplicate path: $rel" }
    $seen[$rel] = $true
    $pin = $expected[$rel]
    if ($row.sha256 -cne $pin[0] -or $row.size_bytes -cne [string]$pin[1] -or $row.Status -cne $pin[2]) {
        throw "Manifest claim does not match the supplied evidence list: $rel"
    }
    $file = Join-Path $sourceRoot ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
    Assert-NoReparse $file $sourceRoot
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Not a file: $file" }
    $before = Get-Item -LiteralPath $file
    if ($before.Length -ne [long]$pin[1]) { throw "Size mismatch: $rel" }
    if ($rel.EndsWith('.pdf', [StringComparison]::OrdinalIgnoreCase)) {
        $stream = [IO.File]::OpenRead($file)
        try {
            $header = New-Object byte[] 5
            if ($stream.Read($header, 0, 5) -ne 5 -or [Text.Encoding]::ASCII.GetString($header) -cne '%PDF-') { throw "Not a PDF: $rel" }
        } finally { $stream.Dispose() }
    }
    if ((Get-LocalSha256 $file) -cne $pin[0]) { throw "SHA-256 mismatch: $rel" }
    $after = Get-Item -LiteralPath $file
    if ($before.Length -ne $after.Length -or $before.LastWriteTimeUtc -ne $after.LastWriteTimeUtc) { throw "File changed while verifying: $rel" }
    $destination = Join-Path $repo ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
    Ensure-SafeDestination (Split-Path -Parent $destination) $repo $false
    if (Test-Path -LiteralPath $destination) {
        Assert-NoReparse $destination $repo
        if (-not (Test-Path -LiteralPath $destination -PathType Leaf) -or (Get-LocalSha256 $destination) -cne $pin[0]) { throw "Destination exists with different bytes: $destination" }
    }
    $verified += [pscustomobject]@{ Relative = $rel; Path = $file; Destination = $destination; Sha256 = $pin[0] }
}
if ((Get-LocalSha256 $manifestFull) -cne $manifestHash) { throw 'Input manifest changed during validation.' }
$destManifest = Join-Path $repo ($manifestTarget -replace '/', [IO.Path]::DirectorySeparatorChar)
$destParent = Split-Path -Parent $destManifest
Ensure-SafeDestination $destParent $repo $false
if (Test-Path -LiteralPath $destManifest) {
    Assert-NoReparse $destManifest $repo
    if (-not (Test-Path -LiteralPath $destManifest -PathType Leaf) -or (Get-LocalSha256 $destManifest) -cne $manifestHash) {
        throw "Manifest destination exists with different bytes: $destManifest"
    }
}
$paths = @($verified | ForEach-Object { $_.Relative }) + @($manifestTarget)
Push-Location $repo
try {
    $top = & git rev-parse --show-toplevel
    if ($LASTEXITCODE -ne 0 -or [IO.Path]::GetFullPath($top).TrimEnd('\','/') -ine [IO.Path]::GetFullPath($repo).TrimEnd('\','/')) { throw 'RepoRoot is not the intended Git root.' }
    $branch = & git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -cne $expectedBranch) { throw "Wrong branch '$branch'; required $expectedBranch. No branch was changed." }
    $origin = & git remote get-url origin
    if ($LASTEXITCODE -ne 0 -or $origin -notmatch '^(https://github\.com/|git@github\.com:)ramkivs/iips-review-recovered(\.git)?$') { throw 'Unexpected origin.' }
    & git diff --cached --quiet --exit-code
    if ($LASTEXITCODE -ne 0) { throw 'Git index is not clean; nothing staged or pushed.' }
    foreach ($rel in $paths) {
        # An untracked path normally produces no output and exit 0. Avoid
        # --error-unmatch: Windows PowerShell 5.1 can turn its expected stderr
        # into a terminating NativeCommandError under ErrorActionPreference Stop.
        $tracked = @(& git ls-files --full-name -- $rel)
        if ($LASTEXITCODE -ne 0) { throw "Cannot check tracking state for: $rel" }
        if ($tracked.Count -ne 0) { throw "Already tracked path is protected from changes: $rel" }
    }
    Write-Host "Verified six local file hashes and sizes on $branch. Evidence remains unverified and WITHHELD."
    Write-Warning '20260330 bhavcopy carries MarketDate 2026-12-24; the derived listing file does not assert coverage bounds. Validate sources, dates and action coverage separately.'
    Write-Warning 'The manifest records 2026-12-24 and 2026-12-25 dates. Check the actual operator clock and eligibility; the script does not authenticate or backdate them.'
    if (-not $PSCmdlet.ShouldProcess("$($paths.Count) exact review paths on $branch", 'Copy verified sources and manifest, commit and push')) {
        Write-Host 'Dry run: no copy, commit, push, or network call.'
        return
    }
    # Strict equality prevents this operation from pushing unrelated local commits.
    & git fetch origin $expectedBranch
    if ($LASTEXITCODE -ne 0) { throw 'Fetch failed; nothing copied or committed.' }
    $localHead = & git rev-parse HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read local HEAD.' }
    $remoteHead = & git rev-parse FETCH_HEAD
    if ($LASTEXITCODE -ne 0 -or $localHead -cne $remoteHead) { throw 'Local HEAD differs from remote session branch; reconcile safely before retrying.' }
    if ((Get-LocalSha256 $manifestFull) -cne $manifestHash) { throw 'Input manifest changed before copy.' }
    foreach ($entry in $verified) {
        Assert-NoReparse $entry.Path $sourceRoot
        if ((Get-LocalSha256 $entry.Path) -cne $entry.Sha256) { throw "Source changed before copying: $($entry.Relative)" }
    }
    foreach ($entry in $verified) {
        Ensure-SafeDestination (Split-Path -Parent $entry.Destination) $repo $true
        Copy-VerifiedNoOverwrite $entry.Path $entry.Destination $entry.Sha256
    }
    Ensure-SafeDestination $destParent $repo $true
    Copy-VerifiedNoOverwrite $manifestFull $destManifest $manifestHash
    foreach ($entry in $verified) {
        Assert-NoReparse $entry.Destination $repo
        if ((Get-LocalSha256 $entry.Destination) -cne $entry.Sha256) { throw "Destination changed before staging: $($entry.Relative)" }
    }
    Assert-NoReparse $destManifest $repo
    if ((Get-LocalSha256 $destManifest) -cne $manifestHash) { throw 'Destination manifest hash mismatch.' }
    & git -c core.autocrlf=false add -- @paths
    if ($LASTEXITCODE -ne 0) { throw 'git add failed; inspect index; nothing committed or pushed.' }
    $staged = @(& git diff --cached --name-only '--diff-filter=ACMRT')
    if ($LASTEXITCODE -ne 0 -or $staged.Count -ne $paths.Count) { throw 'Unexpected staged set; inspect index; nothing committed or pushed.' }
    foreach ($file in $staged) { if ($paths -cnotcontains $file) { throw "Unexpected staged path: $file" } }
    & git commit -m 'Add IHCL source evidence for review'
    if ($LASTEXITCODE -ne 0) { throw 'Commit failed; inspect index; nothing pushed.' }
    foreach ($rel in $paths) {
        $localBlob = & git hash-object --no-filters (Join-Path $repo ($rel -replace '/', [IO.Path]::DirectorySeparatorChar))
        if ($LASTEXITCODE -ne 0) { throw "Cannot hash $rel; nothing pushed." }
        $commitBlob = & git rev-parse --verify "HEAD:$rel"
        if ($LASTEXITCODE -ne 0 -or $commitBlob -cne $localBlob) { throw "Committed bytes differ for $rel; nothing pushed." }
    }
    & git push origin $expectedBranch
    if ($LASTEXITCODE -ne 0) { throw 'Push failed; commit remains local. Inspect before retrying.' }
    $head = & git rev-parse HEAD
    $remote = @(& git ls-remote origin "refs/heads/$expectedBranch")
    if ($LASTEXITCODE -ne 0 -or $remote.Count -ne 1 -or ($remote[0] -split '\s+')[0] -cne $head) { throw 'Cannot confirm remote HEAD; inspect before retrying.' }
    Write-Host "Pushed six source files and the original manifest at $head. Evidence remains unreviewed."
} finally { Pop-Location }
