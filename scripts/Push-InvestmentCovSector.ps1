<#
.SYNOPSIS
    Reusable raw-filing custody pusher for G:\W05_Filings\Investmentcov\<Sector>.

.DESCRIPTION
    Pushes a sector subfolder's raw PDF/ZIP/filing artifacts to an isolated orphan
    branch on GitHub (matching the repository's evidence/*-intake-raw convention),
    without ever merging raw binaries into main or touching your current working branch.

    Features:
      - Windows PowerShell 5.1 and PowerShell 7+ compatible.
      - Single sector (-Sector Healthcare) or all subfolders (-All).
      - Auto-discovers and verifies SHA-256 / byte size against <Sector>_manifest.csv
        (looks inside the sector folder AND directly under -RootDir).
      - Deduplicates identical SHA-256 files (override with -IncludeDuplicates).
      - Skips manifest rows with NOT_FOUND / MANUAL status and OS junk files.
      - Blocks files over -MaxFileMB (default 95 MB; GitHub non-LFS limit is 100 MB).
      - Forces raw git blobs (no accidental Git LFS pointers, no CRLF rewriting).
      - Works in an isolated temporary git worktree (never modifies your checkout).
      - Emits raw-push-receipt.json with blob SHAs, SHA-256 digests, and magic headers,
        re-verified directly from committed git blobs via binary stream copy.
      - Refuses to overwrite an existing remote branch unless -AllowForcePush is set.

.EXAMPLE
    # Preview Healthcare without creating branches or pushing
    .\scripts\Push-InvestmentCovSector.ps1 -Sector Healthcare -DryRun

.EXAMPLE
    # Push Healthcare raw filings to evidence/healthcare-invcov-raw
    .\scripts\Push-InvestmentCovSector.ps1 -Sector Healthcare

.EXAMPLE
    # Push multiple specific sectors one by one
    .\scripts\Push-InvestmentCovSector.ps1 -Sector Consumer,Healthcare,Technology,Utilities

.EXAMPLE
    # Sweep every sector subfolder under G:\W05_Filings\Investmentcov
    .\scripts\Push-InvestmentCovSector.ps1 -All

.EXAMPLE
    # Override branch name and target subpath inside the orphan branch
    .\scripts\Push-InvestmentCovSector.ps1 -Sector Utilities `
        -BranchName evidence/utilities-invcov-2026-12-26-raw `
        -TargetSubpath evidence/real-issuer/W11-EV-UTILITIES-INVCOV-INTAKE/raw
#>

[CmdletBinding(DefaultParameterSetName = 'BySector')]
param(
    [string]$RootDir = 'G:\W05_Filings\Investmentcov',

    [string]$RepoDir = (Get-Location).Path,

    [Parameter(ParameterSetName = 'BySector', Mandatory = $true)]
    [string[]]$Sector,

    [Parameter(ParameterSetName = 'AllSectors', Mandatory = $true)]
    [switch]$All,

    [string]$Remote = 'origin',

    [string]$Subdir = '',

    [string]$BranchPrefix = 'evidence/',

    [string]$BranchSuffix = '-invcov-raw',

    [string]$BranchName = '',

    [string]$TargetSubpath = '',

    [int]$MaxFileMB = 95,

    [switch]$IncludeDuplicates,

    [switch]$FailOnManifestMismatch,

    [switch]$AllowForcePush,

    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

trap {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.InvocationInfo -and $_.InvocationInfo.PositionMessage) {
        Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor DarkYellow
    }
    if ($_.ScriptStackTrace) {
        Write-Host $_.ScriptStackTrace -ForegroundColor DarkGray
    }
    exit 1
}

# Disable Git LFS smudge/clean filters inside this process so raw files stay raw blobs.
$env:GIT_LFS_SKIP_SMUDGE = '1'

$GitRawFlags = @(
    '-c', 'core.autocrlf=false',
    '-c', 'core.safecrlf=false',
    '-c', 'core.longpaths=true',
    '-c', 'filter.lfs.process=',
    '-c', 'filter.lfs.required=false',
    '-c', 'filter.lfs.clean=',
    '-c', 'filter.lfs.smudge='
)

$IgnoredNames = @(
    'thumbs.db', 'desktop.ini', '.ds_store', 'raw-push-receipt.json'
)

function Invoke-Git {
    param(
        [Parameter(Mandatory = $true)][string]$WorkingDir,
        [Parameter(Mandatory = $true)][string[]]$GitArgs,
        [switch]$RawFlags,
        [switch]$AllowFailure
    )
    $fullArgs = New-Object System.Collections.Generic.List[string]
    $fullArgs.Add('-C')
    $fullArgs.Add($WorkingDir)
    if ($RawFlags) {
        foreach ($f in $GitRawFlags) { $fullArgs.Add($f) }
    }
    foreach ($a in $GitArgs) { $fullArgs.Add($a) }

    # PS 5.1 turns stderr progress lines into terminating errors under EAP=Stop; check LASTEXITCODE instead.
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $output = & git @fullArgs 2>&1
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevEap
    }
    if ($code -ne 0 -and -not $AllowFailure) {
        $msg = ($output | Out-String).Trim()
        throw "git $($GitArgs -join ' ') failed (exit $code): $msg"
    }
    return [pscustomobject]@{
        ExitCode = $code
        Output   = $output
        Text     = ($output | Out-String).Trim()
    }
}

function ConvertTo-Slug {
    param([string]$Name)
    $s = $Name.ToLowerInvariant() -replace '[^a-z0-9]+', '-'
    $s = $s.Trim('-')
    if ([string]::IsNullOrWhiteSpace($s)) {
        throw "Cannot derive branch slug from sector name '$Name'."
    }
    return $s
}

function Get-FileHeaderPreview {
    param([string]$Path)
    $fs = [System.IO.File]::OpenRead($Path)
    try {
        $buf = New-Object byte[] 64
        $read = $fs.Read($buf, 0, $buf.Length)
    } finally {
        $fs.Dispose()
    }
    if ($read -le 0) { return '' }
    $ascii = [System.Text.Encoding]::ASCII.GetString($buf, 0, $read)
    if ($ascii.StartsWith('version https://git-lfs.github.com/spec/v1')) {
        return 'LFS_POINTER'
    }
    if ($read -ge 8 -and $ascii.StartsWith('%PDF-')) {
        return $ascii.Substring(0, 8)
    }
    if ($read -ge 2 -and $buf[0] -eq 0x50 -and $buf[1] -eq 0x4B) {
        return 'ZIP(PK)'
    }
    $clean = ($ascii -replace '[^\x20-\x7E]', '.')
    if ($clean.Length -gt 16) { $clean = $clean.Substring(0, 16) }
    return $clean
}

function Get-BlobVerification {
    param(
        [string]$WorkingDir,
        [string]$BlobSha
    )
    # Write blob bytes directly to a temp file (avoids PS 5.1 text-piping corruption
    # AND avoids HashAlgorithm.TransformBlock($null) ArgumentException under PS 5.1).
    $tmpBlob = [System.IO.Path]::GetTempFileName()
    try {
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = 'git'
        $psi.Arguments = "-C `"$WorkingDir`" cat-file blob $BlobSha"
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.CreateNoWindow = $true

        $proc = New-Object System.Diagnostics.Process
        $proc.StartInfo = $psi
        try {
            [void]$proc.Start()
            $outFs = [System.IO.File]::OpenWrite($tmpBlob)
            try {
                $proc.StandardOutput.BaseStream.CopyTo($outFs)
            } finally {
                $outFs.Dispose()
            }
            $stderr = $proc.StandardError.ReadToEnd()
            $proc.WaitForExit()
            if ($proc.ExitCode -ne 0) {
                throw "git cat-file blob $BlobSha failed: $stderr"
            }
        } finally {
            $proc.Dispose()
        }

        $len = (Get-Item -LiteralPath $tmpBlob).Length
        $hex = (Get-FileHash -LiteralPath $tmpBlob -Algorithm SHA256).Hash.ToLowerInvariant()
        $hdr = Get-FileHeaderPreview -Path $tmpBlob
        return [pscustomobject]@{
            Bytes        = $len
            Sha256       = $hex
            IsLfsPointer = ($hdr -eq 'LFS_POINTER')
        }
    } finally {
        if (Test-Path -LiteralPath $tmpBlob) {
            Remove-Item -LiteralPath $tmpBlob -Force -ErrorAction SilentlyContinue
        }
    }
}

function Find-SectorManifest {
    param(
        [string]$SectorDir,
        [string]$SectorBaseDir,
        [string]$RootPath,
        [string]$SectorName,
        [string]$SubdirName = ''
    )
    $candidates = New-Object System.Collections.Generic.List[string]
    if (-not [string]::IsNullOrWhiteSpace($SubdirName)) {
        $searchDirs = @($SectorDir, $SectorBaseDir, $RootPath) | Select-Object -Unique
        foreach ($d in $searchDirs) {
            $candidates.Add((Join-Path $d "${SubdirName}_${SectorName}_All_manifest.csv"))
            $candidates.Add((Join-Path $d "${SubdirName}_${SectorName}_manifest.csv"))
            $candidates.Add((Join-Path $d "${SectorName}_${SubdirName}_manifest.csv"))
        }
    }
    $candidates.Add((Join-Path $SectorDir "${SectorName}_manifest.csv"))
    $candidates.Add((Join-Path $SectorDir 'manifest.csv'))
    $candidates.Add((Join-Path $RootPath "${SectorName}_manifest.csv"))
    foreach ($c in $candidates.ToArray()) {
        if (Test-Path -LiteralPath $c -PathType Leaf) {
            return (Get-Item -LiteralPath $c).FullName
        }
    }
    if (-not [string]::IsNullOrWhiteSpace($SubdirName)) {
        foreach ($d in @($SectorDir, $SectorBaseDir, $RootPath)) {
            $pat = Get-ChildItem -LiteralPath $d -File -Filter "*${SectorName}*manifest.csv" -ErrorAction SilentlyContinue |
                Where-Object { $_.Name -like "*${SubdirName}*" } |
                Sort-Object Name |
                Select-Object -First 1
            if ($null -ne $pat) {
                return $pat.FullName
            }
        }
    }
    $anyManifest = Get-ChildItem -LiteralPath $SectorDir -File -Filter '*_manifest.csv' -ErrorAction SilentlyContinue |
        Sort-Object Name |
        Select-Object -First 1
    if ($null -ne $anyManifest) {
        return $anyManifest.FullName
    }
    return $null
}

function Write-Utf8NoBomFile {
    param(
        [string]$Path,
        [string]$Content
    )
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Content, $enc)
}

function Get-RelativePathCompat {
    param(
        [string]$BaseDir,
        [string]$FullPath
    )
    $baseClean = $BaseDir.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
    $baseUri = New-Object System.Uri($baseClean)
    $fileUri = New-Object System.Uri($FullPath)
    $rel = [System.Uri]::UnescapeDataString($baseUri.MakeRelativeUri($fileUri).ToString())
    return ($rel -replace '\\', '/')
}

function Push-OneSector {
    param(
        [string]$SectorName,
        [string]$ResolvedRoot,
        [string]$ResolvedRepo,
        [string]$BaseMainCommit
    )

    $sectorBaseDir = Join-Path $ResolvedRoot $SectorName
    if (-not (Test-Path -LiteralPath $sectorBaseDir -PathType Container)) {
        throw "Sector folder not found: $sectorBaseDir"
    }
    $sectorBaseDir = (Get-Item -LiteralPath $sectorBaseDir).FullName
    $hasSubdir = -not [string]::IsNullOrWhiteSpace($Subdir)
    $sectorDir = if ($hasSubdir) { Join-Path $sectorBaseDir $Subdir } else { $sectorBaseDir }
    if (-not (Test-Path -LiteralPath $sectorDir -PathType Container)) {
        throw "Folder not found: $sectorDir"
    }
    $sectorDir = (Get-Item -LiteralPath $sectorDir).FullName

    $slug = ConvertTo-Slug -Name $SectorName
    $upperTag = ($SectorName.ToUpperInvariant() -replace '[^A-Z0-9]+', '_').Trim('_')
    $subSlug = if ($hasSubdir) { ConvertTo-Slug -Name $Subdir } else { '' }
    $subUpper = if ($hasSubdir) { ($Subdir.ToUpperInvariant() -replace '[^A-Z0-9]+', '_').Trim('_') } else { '' }
    $effectiveSuffix = if ($hasSubdir -and $BranchSuffix -eq '-invcov-raw') { "-${subSlug}-raw" } else { $BranchSuffix }
    $targetBranch = if (-not [string]::IsNullOrWhiteSpace($BranchName)) {
        $BranchName
    } else {
        "${BranchPrefix}${slug}${effectiveSuffix}"
    }
    $rawSubpath = if (-not [string]::IsNullOrWhiteSpace($TargetSubpath)) {
        ($TargetSubpath -replace '\\', '/').Trim('/')
    } elseif ($hasSubdir) {
        "evidence/real-issuer/W11-EV-${upperTag}-${subUpper}-INTAKE/raw"
    } else {
        "evidence/real-issuer/W11-EV-${upperTag}-INVCOV-INTAKE/raw"
    }
    $intakeRootSubpath = $rawSubpath
    if ($intakeRootSubpath.EndsWith('/raw')) {
        $intakeRootSubpath = $intakeRootSubpath.Substring(0, $intakeRootSubpath.Length - 4)
    }

    Write-Host ""
    Write-Host "=================================================================" -ForegroundColor Cyan
    Write-Host "Sector       : $(if ($hasSubdir) { "$SectorName\$Subdir" } else { $SectorName })"
    Write-Host "Folder       : $sectorDir"
    Write-Host "Branch       : $targetBranch  (orphan, remote: $Remote)"
    Write-Host "Target path  : $rawSubpath/"
    Write-Host "Mode         : $(if ($DryRun) { 'DRY RUN' } else { 'PUSH' })"
    Write-Host "=================================================================" -ForegroundColor Cyan

    # Refuse to overwrite an existing remote branch unless explicitly requested.
    $lsRemote = Invoke-Git -WorkingDir $ResolvedRepo -GitArgs @('ls-remote', '--heads', $Remote, "refs/heads/$targetBranch")
    $remoteBranchOid = ''
    if ($lsRemote.Text -match '^([0-9a-f]{40})\s+') {
        $remoteBranchOid = $Matches[1]
    }
    if (-not [string]::IsNullOrWhiteSpace($remoteBranchOid) -and -not $AllowForcePush) {
        throw "Remote branch '$Remote/$targetBranch' already exists ($remoteBranchOid). Pass a unique -BranchName/-BranchSuffix or -AllowForcePush."
    }

    # Load manifest CSV if available (handles BOM + CRLF seamlessly in PowerShell).
    $manifestPath = Find-SectorManifest -SectorDir $sectorDir -SectorBaseDir $sectorBaseDir -RootPath $ResolvedRoot -SectorName $SectorName -SubdirName $Subdir
    $manifestByFile = @{}
    $skippedManifestEntries = New-Object System.Collections.Generic.List[object]
    $manifestMissingDownloaded = New-Object System.Collections.Generic.List[string]
    if ($null -ne $manifestPath) {
        Write-Host "Manifest     : $manifestPath"
        $rows = @(Import-Csv -LiteralPath $manifestPath)
        foreach ($row in $rows) {
            $status = if ($row.PSObject.Properties['Status']) { [string]$row.Status } else { '' }
            $fileCol = if ($row.PSObject.Properties['File']) { [string]$row.File } else { '' }
            $shaCol = if ($row.PSObject.Properties['SHA256']) { ([string]$row.SHA256).Trim().ToLowerInvariant() } else { '' }
            $bytesCol = if ($row.PSObject.Properties['Bytes']) { [string]$row.Bytes } else { '' }
            $issuerCol = if ($row.PSObject.Properties['Issuer']) { [string]$row.Issuer } else { '' }
            $periodCol = if ($row.PSObject.Properties['Period']) { [string]$row.Period } else { '' }
            $noteCol = if ($row.PSObject.Properties['Note']) { [string]$row.Note } else { '' }

            if ([string]::IsNullOrWhiteSpace($fileCol) -or $status -in @('NOT_FOUND', 'MANUAL', 'SKIPPED', 'FAILED')) {
                $skippedManifestEntries.Add([pscustomobject]@{
                    status = $status
                    issuer = $issuerCol
                    period = $periodCol
                    file   = $fileCol
                    note   = $noteCol
                })
                continue
            }
            $leaf = [System.IO.Path]::GetFileName($fileCol)
            if (-not $manifestByFile.ContainsKey($leaf.ToLowerInvariant())) {
                $manifestByFile[$leaf.ToLowerInvariant()] = [pscustomobject]@{
                    File   = $leaf
                    Sha256 = $shaCol
                    Bytes  = $bytesCol
                    Status = $status
                    Issuer = $issuerCol
                    Period = $periodCol
                }
            }
        }
    } else {
        Write-Warning "No manifest CSV found for '$SectorName'; pushing all non-ignored files in $sectorDir."
    }

    # Enumerate candidate files in sector folder.
    $allFiles = @(Get-ChildItem -LiteralPath $sectorDir -File -Recurse | Sort-Object FullName)
    $selected = New-Object System.Collections.Generic.List[object]
    $skippedDuplicates = New-Object System.Collections.Generic.List[object]
    $manifestMismatches = New-Object System.Collections.Generic.List[string]
    $seenHashes = @{}
    $maxBytes = [long]$MaxFileMB * 1024L * 1024L
    $totalBytes = [long]0
    $lfsCount = 0

    foreach ($fi in $allFiles) {
        $lowerName = $fi.Name.ToLowerInvariant()
        if ($IgnoredNames -contains $lowerName -or $lowerName.EndsWith('.tmp') -or $lowerName.EndsWith('.part')) {
            continue
        }
        # Manifest CSV itself is copied to the intake root rather than raw/.
        if ($null -ne $manifestPath -and $fi.FullName.Equals($manifestPath, [System.StringComparison]::OrdinalIgnoreCase)) {
            continue
        }
        if ($fi.Length -le 0) {
            Write-Warning "Skipping zero-byte file: $($fi.FullName)"
            continue
        }
        if ($fi.Length -gt $maxBytes) {
            throw "File exceeds ${MaxFileMB} MB non-LFS limit ($([math]::Round($fi.Length / 1MB, 2)) MB): $($fi.FullName)"
        }

        $header = Get-FileHeaderPreview -Path $fi.FullName
        if ($header -eq 'LFS_POINTER') {
            $lfsCount++
            throw "Refusing to push Git LFS pointer file: $($fi.FullName)"
        }

        $hash = (Get-FileHash -LiteralPath $fi.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        $rel = Get-RelativePathCompat -BaseDir $sectorDir -FullPath $fi.FullName

        # Verify against manifest if present.
        $manifestMatch = 'UNLISTED'
        if ($manifestByFile.ContainsKey($lowerName)) {
            $entry = $manifestByFile[$lowerName]
            if (-not [string]::IsNullOrWhiteSpace($entry.Sha256)) {
                if ($entry.Sha256 -eq $hash) {
                    $manifestMatch = 'MATCH'
                } else {
                    $manifestMatch = "MISMATCH(expected:$($entry.Sha256))"
                    $msg = "SHA256 mismatch for '$rel': disk=$hash manifest=$($entry.Sha256)"
                    $manifestMismatches.Add($msg)
                    Write-Warning $msg
                }
            } else {
                $manifestMatch = 'NO_MANIFEST_SHA256'
            }
            if (-not [string]::IsNullOrWhiteSpace($entry.Bytes)) {
                $expBytes = [long]0
                if ([long]::TryParse($entry.Bytes, [ref]$expBytes) -and $expBytes -ne $fi.Length) {
                    $msg = "Size mismatch for '$rel': disk=$($fi.Length) manifest=$expBytes"
                    $manifestMismatches.Add($msg)
                    Write-Warning $msg
                }
            }
        }

        if (-not $IncludeDuplicates -and $seenHashes.ContainsKey($hash)) {
            $skippedDuplicates.Add([pscustomobject]@{
                file        = $rel
                duplicateOf = $seenHashes[$hash]
                sha256      = $hash
                bytes       = $fi.Length
            })
            continue
        }
        if (-not $seenHashes.ContainsKey($hash)) {
            $seenHashes[$hash] = $rel
        }

        $selected.Add([pscustomobject]@{
            SourcePath    = $fi.FullName
            RelPath       = $rel
            FileName      = $fi.Name
            RepoPath      = "$rawSubpath/$rel"
            Bytes         = $fi.Length
            Sha256        = $hash
            Header        = $header
            ManifestMatch = $manifestMatch
        })
        $totalBytes += $fi.Length
    }

    # Check if any DOWNLOADED manifest entry is missing from disk.
    if ($manifestByFile.Count -gt 0) {
        $diskNames = @{}
        foreach ($s in $selected) { $diskNames[$s.FileName.ToLowerInvariant()] = $true }
        foreach ($d in $skippedDuplicates) {
            $diskNames[[System.IO.Path]::GetFileName($d.file).ToLowerInvariant()] = $true
        }
        foreach ($k in ($manifestByFile.Keys | Sort-Object)) {
            if (-not $diskNames.ContainsKey($k)) {
                $manifestMissingDownloaded.Add($manifestByFile[$k].File)
            }
        }
    }

    Write-Host ("Files staged : {0} unique ({1:N2} MB)" -f $selected.Count, ($totalBytes / 1MB))
    Write-Host ("Duplicates   : {0} skipped" -f $skippedDuplicates.Count)
    Write-Host ("Manifest skip: {0} NOT_FOUND/MANUAL/FAILED/SKIPPED/blank" -f $skippedManifestEntries.Count)
    if ($manifestMissingDownloaded.Count -gt 0) {
        Write-Warning "Manifest lists $($manifestMissingDownloaded.Count) downloaded file(s) not found on disk:"
        foreach ($m in ($manifestMissingDownloaded | Select-Object -First 10)) {
            Write-Warning "  MISSING: $m"
        }
    }
    if ($manifestMismatches.Count -gt 0 -and $FailOnManifestMismatch) {
        throw "Aborting due to $($manifestMismatches.Count) manifest mismatch(es) (-FailOnManifestMismatch)."
    }
    if ($selected.Count -eq 0) {
        throw "No eligible files found to push in $sectorDir."
    }

    if ($DryRun) {
        Write-Host ""
        Write-Host "DRY RUN preview (first 15 files):" -ForegroundColor Yellow
        foreach ($item in ($selected | Select-Object -First 15)) {
            Write-Host ("  [{0,-8}] {1,8:N2} MB  {2}  ({3})" -f $item.ManifestMatch, ($item.Bytes / 1MB), $item.RelPath, $item.Header)
        }
        if ($selected.Count -gt 15) {
            Write-Host "  ... and $($selected.Count - 15) more file(s)."
        }
        return
    }

    # Create isolated temp worktree on an orphan branch (never touches active checkout).
    $guid = [System.Guid]::NewGuid().ToString('N').Substring(0, 8)
    $tmpWt = Join-Path ([System.IO.Path]::GetTempPath()) "invcov-wt-$slug-$guid"
    $localTempBranch = "tmp-invcov-$slug-$guid"

    try {
        # Use local HEAD with --no-checkout + symbolic-ref (0.2s, zero checkout of main, true orphan root-commit).
        # Avoids invalid reference if origin/main is unfetched; BaseMainCommit stays as receipt metadata.
        [void](Invoke-Git -WorkingDir $ResolvedRepo -GitArgs @('worktree', 'add', '--no-checkout', '--detach', $tmpWt, 'HEAD'))
        [void](Invoke-Git -WorkingDir $tmpWt -GitArgs @('symbolic-ref', 'HEAD', "refs/heads/$localTempBranch"))
        [void](Invoke-Git -WorkingDir $tmpWt -GitArgs @('read-tree', '--empty'))

        # Clean any leftover untracked entries inside the temp worktree only.
        Get-ChildItem -LiteralPath $tmpWt -Force | Where-Object { $_.Name -ne '.git' } | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force
        }

        # Copy verified files into raw subpath.
        foreach ($item in $selected) {
            $dest = Join-Path $tmpWt ($item.RepoPath -replace '/', '\')
            $destDir = Split-Path -Parent $dest
            if (-not (Test-Path -LiteralPath $destDir)) {
                [void](New-Item -ItemType Directory -Path $destDir -Force)
            }
            Copy-Item -LiteralPath $item.SourcePath -Destination $dest -Force
        }

        # Copy manifest CSV (byte-exact) to intake root alongside raw/.
        $manifestRepoPath = $null
        if ($null -ne $manifestPath) {
            $manifestLeaf = [System.IO.Path]::GetFileName($manifestPath)
            $manifestRepoPath = "$intakeRootSubpath/$manifestLeaf"
            $mDest = Join-Path $tmpWt ($manifestRepoPath -replace '/', '\')
            $mDir = Split-Path -Parent $mDest
            if (-not (Test-Path -LiteralPath $mDir)) {
                [void](New-Item -ItemType Directory -Path $mDir -Force)
            }
            Copy-Item -LiteralPath $manifestPath -Destination $mDest -Force
        }

        # Stage all raw files first so we can capture exact git blob SHAs for the receipt.
        [void](Invoke-Git -WorkingDir $tmpWt -RawFlags -GitArgs @('add', '--all', '--', $intakeRootSubpath))

        # Verify every staged blob directly from git object store (byte-exact SHA-256 + non-LFS).
        $lsFiles = Invoke-Git -WorkingDir $tmpWt -GitArgs @('-c', 'core.quotepath=false', 'ls-files', '--stage', '--', $rawSubpath)
        $blobByPath = @{}
        foreach ($line in $lsFiles.Output) {
            if ([string]::IsNullOrWhiteSpace($line)) { continue }
            if ($line -match '^(\d+)\s+([0-9a-f]{40})\s+\d+\t(.+)$') {
                $blobByPath[$Matches[3]] = [pscustomobject]@{
                    Mode = $Matches[1]
                    Blob = $Matches[2]
                }
            }
        }

        $receiptFiles = New-Object System.Collections.Generic.List[object]
        $verifiedLfsCount = 0
        Write-Host "Verifying $($selected.Count) staged git blob(s) byte-for-byte..."
        foreach ($item in $selected) {
            if (-not $blobByPath.ContainsKey($item.RepoPath)) {
                throw "Staged blob missing for '$($item.RepoPath)'."
            }
            $entry = $blobByPath[$item.RepoPath]
            $v = Get-BlobVerification -WorkingDir $tmpWt -BlobSha $entry.Blob
            if ($v.IsLfsPointer) {
                $verifiedLfsCount++
                throw "Committed blob is an LFS pointer: $($item.RepoPath)"
            }
            if ($v.Sha256 -ne $item.Sha256 -or $v.Bytes -ne $item.Bytes) {
                throw "Blob integrity check failed for '$($item.RepoPath)': disk=$($item.Sha256)/$($item.Bytes) blob=$($v.Sha256)/$($v.Bytes)"
            }
            $receiptFiles.Add([pscustomobject]@{
                file          = $item.RelPath
                path          = $item.RepoPath
                bytes         = $item.Bytes
                sha256        = $item.Sha256
                gitBlob       = $entry.Blob
                mode          = $entry.Mode
                isLfsPointer  = $false
                header        = $item.Header
                manifestMatch = $item.ManifestMatch
            })
        }

        # Write raw-push-receipt.json (UTF-8 no BOM, LF newlines).
        # Use .ToArray() + [pscustomobject] (avoids PS 5.1 [ordered]@{} ArgumentException on empty generic Lists).
        $receiptRepoPath = "$intakeRootSubpath/raw-push-receipt.json"
        $receiptObj = [pscustomobject]@{
            addendum                  = 'RAW-PUSH CUSTODY RECEIPT (orphan branch; never merge raw binaries into main)'
            recordedAt                = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
            sector                    = $SectorName
            branch                    = $targetBranch
            remote                    = $Remote
            baseMainCommit            = $BaseMainCommit
            sourceDir                 = $sectorDir
            manifestFile              = $manifestRepoPath
            objectCount               = $receiptFiles.Count
            totalBytes                = $totalBytes
            lfsPointerCount           = $verifiedLfsCount
            skippedDuplicateCount     = $skippedDuplicates.Count
            skippedManifestCount      = $skippedManifestEntries.Count
            manifestMissingDownloaded = $manifestMissingDownloaded.ToArray()
            manifestMismatches        = $manifestMismatches.ToArray()
            skippedDuplicates         = $skippedDuplicates.ToArray()
            skippedManifestEntries    = $skippedManifestEntries.ToArray()
            files                     = $receiptFiles.ToArray()
        }
        $receiptJson = ($receiptObj | ConvertTo-Json -Depth 6) -replace "`r`n", "`n"
        Write-Utf8NoBomFile -Path (Join-Path $tmpWt ($receiptRepoPath -replace '/', '\')) -Content ($receiptJson + "`n")
        [void](Invoke-Git -WorkingDir $tmpWt -RawFlags -GitArgs @('add', '--', $receiptRepoPath))

        # Commit orphan snapshot.
        $commitMsg = "evidence($slug): push $($receiptFiles.Count) raw filing artifact(s) from Investmentcov"
        [void](Invoke-Git -WorkingDir $tmpWt -RawFlags -GitArgs @('commit', '-m', $commitMsg))
        $commitSha = (Invoke-Git -WorkingDir $tmpWt -GitArgs @('rev-parse', 'HEAD')).Text

        # Push orphan branch directly to remote ref.
        $pushArgs = New-Object System.Collections.Generic.List[string]
        $pushArgs.Add('push')
        if ($AllowForcePush -and -not [string]::IsNullOrWhiteSpace($remoteBranchOid)) {
            $pushArgs.Add("--force-with-lease=refs/heads/${targetBranch}:${remoteBranchOid}")
        }
        $pushArgs.Add($Remote)
        $pushArgs.Add("HEAD:refs/heads/$targetBranch")
        [void](Invoke-Git -WorkingDir $tmpWt -GitArgs $pushArgs.ToArray())

        Write-Host ""
        Write-Host "PUSHED OK" -ForegroundColor Green
        Write-Host "  Sector  : $SectorName"
        Write-Host "  Branch  : $targetBranch"
        Write-Host "  Commit  : $commitSha"
        Write-Host "  Objects : $($receiptFiles.Count) raw blob(s), $([math]::Round($totalBytes / 1MB, 2)) MB, lfsPointerCount=$verifiedLfsCount"
        Write-Host "  Receipt : $receiptRepoPath"
    } finally {
        # Always detach/remove the temporary worktree and local temp branch.
        if (Test-Path -LiteralPath $tmpWt) {
            [void](Invoke-Git -WorkingDir $ResolvedRepo -GitArgs @('worktree', 'remove', '--force', $tmpWt) -AllowFailure)
            if (Test-Path -LiteralPath $tmpWt) {
                Remove-Item -LiteralPath $tmpWt -Recurse -Force -ErrorAction SilentlyContinue
            }
        }
        [void](Invoke-Git -WorkingDir $ResolvedRepo -GitArgs @('branch', '-D', $localTempBranch) -AllowFailure)
    }
}

# --- Entrypoint ---
if (-not (Test-Path -LiteralPath $RootDir -PathType Container)) {
    throw "Root folder not found: $RootDir"
}
$resolvedRoot = (Get-Item -LiteralPath $RootDir).FullName

$repoCheck = Invoke-Git -WorkingDir $RepoDir -GitArgs @('rev-parse', '--show-toplevel')
$resolvedRepo = (Get-Item -LiteralPath ($repoCheck.Text -replace '/', '\')).FullName

# Confirm base main commit SHA for receipt provenance (fetches nothing heavy).
$baseMain = (Invoke-Git -WorkingDir $resolvedRepo -GitArgs @('rev-parse', 'HEAD')).Text
$originMain = Invoke-Git -WorkingDir $resolvedRepo -GitArgs @('ls-remote', '--heads', $Remote, 'refs/heads/main') -AllowFailure
if ($originMain.ExitCode -eq 0 -and $originMain.Text -match '^([0-9a-f]{40})\s+') {
    $baseMain = $Matches[1]
}

if ($All) {
    if (-not [string]::IsNullOrWhiteSpace($BranchName) -or -not [string]::IsNullOrWhiteSpace($TargetSubpath)) {
        throw "Cannot use -BranchName or -TargetSubpath together with -All."
    }
    $sectorsToRun = @(Get-ChildItem -LiteralPath $resolvedRoot -Directory | Sort-Object Name | ForEach-Object { $_.Name })
    if ($sectorsToRun.Count -eq 0) {
        throw "No sector subfolders found under $resolvedRoot"
    }
} else {
    $sectorsToRun = @($Sector)
    if ($sectorsToRun.Count -gt 1 -and (-not [string]::IsNullOrWhiteSpace($BranchName) -or -not [string]::IsNullOrWhiteSpace($TargetSubpath))) {
        throw "Cannot use -BranchName or -TargetSubpath with multiple sectors."
    }
}

Write-Host "Repo       : $resolvedRepo"
Write-Host "Root       : $resolvedRoot"
Write-Host "Base main  : $baseMain"
Write-Host "Sectors    : $($sectorsToRun -join ', ')"

foreach ($s in $sectorsToRun) {
    Push-OneSector -SectorName $s -ResolvedRoot $resolvedRoot -ResolvedRepo $resolvedRepo -BaseMainCommit $baseMain
}

Write-Host ""
Write-Host "All requested sector(s) completed." -ForegroundColor Cyan
