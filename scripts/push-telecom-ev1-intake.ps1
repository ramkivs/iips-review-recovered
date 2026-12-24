<#
.SYNOPSIS
  Verify, copy, commit and push the Banking intake on the current session branch.
.DESCRIPTION
  Verifies every manifest row, including the 11 optional press releases reported
  present, before copying to evidence/real-issuer/W11-EV-BANKING-INTAKE/raw.
  Verifies copied hashes, stages only the listed PDFs and manifest, commits and
  pushes the current session branch. It never switches or creates branches.
  -WhatIf performs checks but makes no copies, commits, pushes or network calls.
  Hash matching does not authenticate source, issuer, content, scope or period.
  Unlike the Telecom script, this wrapper accepts this nested Banking manifest.
.EXAMPLE
  .\scripts\push-telecom-ev1-intake.ps1 -WhatIf
.EXAMPLE
  .\scripts\push-telecom-ev1-intake.ps1 -InputDir 'G:\W05_Filings\Banking\Raw'
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$InputDir = 'G:\W05_Filings\Banking\Raw',
    [string]$Manifest = '',
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Resolve defaults in the script body: $PSScriptRoot can be empty while PowerShell
# evaluates parameter defaults, and is also empty for an interactively pasted block.
if (-not $RepoRoot) {
    $scriptRootVariable = Get-Variable -Name PSScriptRoot -ErrorAction SilentlyContinue
    $scriptDirectory = if ($null -ne $scriptRootVariable) { [string]$scriptRootVariable.Value } else { '' }
    if ($scriptDirectory) {
        $scriptParent = Join-Path $scriptDirectory '..'
        if (Test-Path -LiteralPath (Join-Path $scriptParent '.git')) { $RepoRoot = $scriptParent }
    }
    if (-not $RepoRoot) {
        if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
            throw 'Cannot find Git or infer RepoRoot. Run from the repository or pass -RepoRoot explicitly.'
        }
        $inferredRoot = @(& git rev-parse --show-toplevel 2>$null)
        if ($LASTEXITCODE -ne 0 -or $inferredRoot.Count -ne 1 -or -not $inferredRoot[0]) {
            throw 'Cannot infer RepoRoot. Run from the repository or pass -RepoRoot explicitly.'
        }
        $RepoRoot = $inferredRoot[0]
    }
}
if (-not $Manifest) {
    $manifestName = 'manifest_20261224_183642.csv'
    $repoManifest = Join-Path (Join-Path $RepoRoot 'scripts\banking-intake') $manifestName
    $inputManifest = Join-Path $InputDir $manifestName
    if (Test-Path -LiteralPath $repoManifest -PathType Leaf) { $Manifest = $repoManifest }
    elseif (Test-Path -LiteralPath $inputManifest -PathType Leaf) { $Manifest = $inputManifest }
    else { throw "Manifest not found. Put $manifestName under scripts\banking-intake or InputDir, or pass -Manifest with its full path." }
}

function Get-FileSha256([string]$Path) {
    # Get-FileHash is subject to -WhatIf on Windows PowerShell 5.1; use .NET.
    $stream = [IO.File]::OpenRead($Path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '') }
    finally { $stream.Dispose(); $sha.Dispose() }
}

if (-not (Test-Path -LiteralPath $InputDir -PathType Container)) {
    throw "Input directory not found: $InputDir"
}
if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) {
    throw "Manifest not found: $Manifest"
}
$root = (Get-Item -LiteralPath $InputDir).FullName.TrimEnd('\')
if (((Get-Item -LiteralPath $root).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw "Input directory must not be a reparse point: $root"
}
$manifestHashBefore = Get-FileSha256 $Manifest
$rows = @(Import-Csv -LiteralPath $Manifest)
if ($rows.Count -eq 0) { throw 'Manifest has no rows.' }
$columns = @('Issuer', 'Period', 'QuarterEnd', 'DocType', 'Required', 'Status', 'File', 'SHA256')
foreach ($column in $columns) {
    if ($rows[0].PSObject.Properties.Name -notcontains $column) {
        throw "Manifest column missing: $column"
    }
}

$issuers = @('HDFC_Bank', 'ICICI_Bank', 'SBI', 'AU_SFB')
$periodEnds = @{
    Q3FY26 = '2025-12-31'; Q4FY26 = '2026-03-31'
    Q1FY27 = '2026-06-30'; Q2FY27 = '2026-09-30'
}
$seen = @{}
$verified = @()
foreach ($row in $rows) {
    if ($issuers -notcontains $row.Issuer -or -not $periodEnds.ContainsKey($row.Period)) {
        throw "Unexpected issuer or period: $($row.Issuer) / $($row.Period)"
    }
    if ($row.QuarterEnd -ne $periodEnds[$row.Period]) {
        throw "Quarter end mismatch: $($row.Issuer) / $($row.Period)"
    }
    if (@('Results', 'Presentation', 'PressRelease') -notcontains $row.DocType) {
        throw "Unexpected document type: $($row.DocType)"
    }
    $isRequired = $row.DocType -in @('Results', 'Presentation')
    if (($isRequired -and $row.Required -ne 'True') -or (-not $isRequired -and $row.Required -ne 'False')) {
        throw "Invalid Required flag: $($row.Issuer) / $($row.Period) / $($row.DocType)"
    }
    $key = "$($row.Issuer)|$($row.Period)|$($row.DocType)"
    if ($seen.ContainsKey($key)) { throw "Duplicate manifest entry: $key" }
    $seen[$key] = $true
    if ($row.Status -ne 'ALREADY_PRESENT') { throw "Unsupported manifest status for ${key}: $($row.Status)" }
    if ($row.SHA256 -notmatch '^[0-9a-fA-F]{64}$') { throw "Missing or invalid SHA-256 for $key" }

    # The attached CSV encodes doubled backslashes; validate its identity/path,
    # but construct the actual file path only from the closed, checked fields.
    $name = "$($row.Issuer)_$($row.Period)_$($row.DocType).pdf"
    $folder = "$($row.Period)_$($row.QuarterEnd)"
    $relative = Join-Path (Join-Path $row.Issuer $folder) $name
    $recorded = $row.File -replace '\\+', '\'
    $expectedRecorded = 'G:\W05_Filings\Banking\Raw\' + $relative
    if ($recorded -ine $expectedRecorded) { throw "Unexpected manifest file path for ${key}: $recorded" }

    $issuerDir = Join-Path $root $row.Issuer
    $periodDir = Join-Path $issuerDir $folder
    $path = Join-Path $periodDir $name
    foreach ($component in @($issuerDir, $periodDir, $path)) {
        if (-not (Test-Path -LiteralPath $component)) { throw "Missing manifest file or folder: $component" }
        if (((Get-Item -LiteralPath $component -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Reparse point is not allowed: $component"
        }
    }
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Not a file: $path" }
    $before = Get-Item -LiteralPath $path
    if ($before.Length -le 0) { throw "Empty PDF: $path" }
    $stream = [IO.File]::OpenRead($path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $header = New-Object byte[] 5
        if ($stream.Read($header, 0, 5) -ne 5 -or [Text.Encoding]::ASCII.GetString($header) -ne '%PDF-') {
            throw "Invalid PDF header: $path"
        }
        $stream.Position = 0
        $hash = ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '')
    } finally {
        $stream.Dispose()
        $sha.Dispose()
    }
    $after = Get-Item -LiteralPath $path
    if ($after.Length -ne $before.Length -or $after.LastWriteTimeUtc -ne $before.LastWriteTimeUtc) {
        throw "File changed while hashing: $path"
    }
    if ($hash -ine $row.SHA256) { throw "SHA-256 mismatch for $key" }
    $verified += [pscustomobject]@{
        Issuer = $row.Issuer; Period = $row.Period; QuarterEnd = $row.QuarterEnd
        DocType = $row.DocType; Required = $row.Required; File = $path; Relative = $relative
        Bytes = $after.Length; SHA256 = $hash; Status = 'HASH_MATCH_CONTENT_UNREVIEWED'
    }
}

foreach ($issuer in $issuers) {
    foreach ($period in @('Q3FY26', 'Q4FY26', 'Q1FY27', 'Q2FY27')) {
        foreach ($kind in @('Results', 'Presentation')) {
            $key = "$issuer|$period|$kind"
            if (-not $seen.ContainsKey($key)) { throw "Required entry absent from manifest: $key" }
        }
    }
}

$expectedBranch = 'arena/d1a83251-iips-review-recovered'
$bundle = 'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw'
$repo = (Resolve-Path -LiteralPath $RepoRoot).Path
$manifestItem = Get-Item -LiteralPath $Manifest
$manifestRelative = "$bundle/intake-manifest.csv"
$paths = @($verified | ForEach-Object { "$bundle/" + ($_.Relative -replace '\\', '/') }) + @($manifestRelative)

$manifestHash = Get-FileSha256 $manifestItem.FullName
if ($manifestHash -ine $manifestHashBefore) { throw 'Input manifest changed during validation; nothing copied.' }
function Copy-WithoutOverwrite([string]$Source, [string]$Destination, [string]$ExpectedHash) {
    if (Test-Path -LiteralPath $Destination) {
        if (-not (Test-Path -LiteralPath $Destination -PathType Leaf)) { throw "Destination is not a file: $Destination" }
        if (((Get-Item -LiteralPath $Destination -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Destination is a reparse point: $Destination" }
        if ((Get-FileSha256 $Destination) -ine $ExpectedHash) { throw "Destination already exists with different bytes: $Destination" }
        return
    }
    $inputStream = [IO.File]::Open($Source, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        $outputStream = [IO.File]::Open($Destination, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
    } finally { $inputStream.Dispose() }
    if ((Get-FileSha256 $Destination) -ine $ExpectedHash) { throw "Copied file hash mismatch: $Destination; nothing committed or pushed." }
}
function Assert-SafeDirectory([string]$Path) {
    if (Test-Path -LiteralPath $Path) {
        if (-not (Test-Path -LiteralPath $Path -PathType Container)) { throw "Not a directory: $Path" }
        if (((Get-Item -LiteralPath $Path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Directory is a reparse point: $Path" }
    } else {
        New-Item -ItemType Directory -Path $Path -ErrorAction Stop | Out-Null
    }
}

Push-Location $repo
try {
    $top = (& git rev-parse --show-toplevel)
    if ($LASTEXITCODE -ne 0 -or -not $top) { throw 'RepoRoot is not a Git working tree.' }
    if ([IO.Path]::GetFullPath($top).TrimEnd('\', '/') -ine [IO.Path]::GetFullPath($repo).TrimEnd('\', '/')) {
        throw 'RepoRoot must be the root of the intended repository.'
    }
    $branch = (& git branch --show-current)
    if ($LASTEXITCODE -ne 0 -or $branch -ne $expectedBranch) { throw "Wrong branch '$branch'; required: $expectedBranch. No branch was changed." }
    $origin = (& git remote get-url origin)
    if ($LASTEXITCODE -ne 0 -or $origin -notmatch '^(https://github\.com/|git@github\.com:)ramkivs/iips-review-recovered(\.git)?$') {
        throw 'origin does not name the expected GitHub repository; nothing copied or pushed.'
    }
    & git diff --cached --quiet --exit-code
    if ($LASTEXITCODE -ne 0) { throw 'Git index is not clean, or git diff failed; nothing copied or committed.' }
    Write-Host "Verified $($verified.Count) manifest files (32 required); branch: $branch"
    Write-Host "Target: $bundle; source content and filing bases remain unreviewed."
    if (-not $PSCmdlet.ShouldProcess("$bundle on $branch", 'Copy PDFs, commit and push to origin')) {
        Write-Host 'Dry run: no copies, commits, pushes or network calls.'
        return
    }

    # Check the remote branch is already an ancestor; never reset or force-push.
    & git fetch origin $expectedBranch
    if ($LASTEXITCODE -ne 0) { throw 'Could not fetch the session branch; nothing copied or committed.' }
    & git merge-base --is-ancestor FETCH_HEAD HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Remote session branch is not an ancestor of HEAD; reconcile without discarding work before retrying.' }

    # Create and check each directory without following pre-existing reparse points.
    $parent = $repo
    foreach ($component in @('evidence', 'real-issuer', 'W11-EV-BANKING-INTAKE', 'raw')) {
        $parent = Join-Path $parent $component
        Assert-SafeDirectory $parent
    }
    foreach ($entry in $verified) {
        $issuerDir = Join-Path $parent $entry.Issuer
        $periodDir = Join-Path $issuerDir ("$($entry.Period)_$($entry.QuarterEnd)")
        Assert-SafeDirectory $issuerDir
        Assert-SafeDirectory $periodDir
        Copy-WithoutOverwrite $entry.File (Join-Path $parent $entry.Relative) $entry.SHA256
    }
    Copy-WithoutOverwrite $manifestItem.FullName (Join-Path $parent 'intake-manifest.csv') $manifestHash
    # Recheck the entire destination set before staging, including existing files.
    foreach ($entry in $verified) {
        if ((Get-FileSha256 (Join-Path $parent $entry.Relative)) -ine $entry.SHA256) { throw "Destination changed before staging: $($entry.Relative)" }
    }
    if ((Get-FileSha256 (Join-Path $parent 'intake-manifest.csv')) -ine $manifestHash) { throw 'Destination manifest changed before staging.' }

    # Keep the operator's CRLF manifest bytes where no explicit attributes override it.
    & git -c core.autocrlf=false add -- @paths
    if ($LASTEXITCODE -ne 0) { throw 'git add failed; nothing committed or pushed.' }
    $staged = @(& git diff --cached --name-only '--diff-filter=ACMRT')
    if ($LASTEXITCODE -ne 0) { throw 'Unable to inspect staged files; nothing committed or pushed.' }
    foreach ($file in $staged) {
        if ($paths -notcontains $file) { throw "Unexpected staged file: $file; nothing committed or pushed." }
    }
    if ($staged.Count -gt 0) {
        & git commit -m 'Add Banking V3 filing intake evidence'
        if ($LASTEXITCODE -ne 0) { throw 'git commit failed; nothing pushed. Inspect the index before retrying.' }
    } else {
        Write-Host 'No new intake changes to commit; checking the existing commit before pushing.'
    }
    foreach ($entry in $verified) {
        $relativeGit = "$bundle/" + ($entry.Relative -replace '\\', '/')
        $localBlob = (& git hash-object --no-filters (Join-Path $parent $entry.Relative))
        if ($LASTEXITCODE -ne 0) { throw "Could not hash destination: $relativeGit" }
        $commitBlob = (& git rev-parse --verify "HEAD:$relativeGit")
        if ($LASTEXITCODE -ne 0 -or $commitBlob -ne $localBlob) { throw "Committed PDF differs: $relativeGit; nothing pushed." }
    }
    $manifestBlob = (& git hash-object --no-filters (Join-Path $parent 'intake-manifest.csv'))
    if ($LASTEXITCODE -ne 0) { throw 'Could not hash the intake manifest; nothing pushed.' }
    $committedManifestBlob = (& git rev-parse --verify "HEAD:$manifestRelative")
    if ($LASTEXITCODE -ne 0 -or $committedManifestBlob -ne $manifestBlob) {
        throw 'Committed manifest differs from the copied bytes; nothing pushed.'
    }
    & git push origin $expectedBranch
    if ($LASTEXITCODE -ne 0) { throw 'Push failed. The evidence may already be committed locally; resolve and rerun.' }
    $head = (& git rev-parse HEAD)
    if ($LASTEXITCODE -ne 0) { throw 'Could not read local commit after push.' }
    $remoteLine = @(& git ls-remote origin "refs/heads/$expectedBranch")
    if ($LASTEXITCODE -ne 0 -or $remoteLine.Count -ne 1 -or ($remoteLine[0] -split '\s+')[0] -ne $head) {
        throw 'Could not confirm remote branch equals local HEAD; inspect remote before retrying.'
    }
    Write-Host "SUCCESS: $($verified.Count) PDFs and the supplied manifest committed and pushed to $expectedBranch at $head."
    Write-Host 'Hashes match the supplied manifest; the PDF contents and financial bases are not verified.'
} finally {
    Pop-Location
}
