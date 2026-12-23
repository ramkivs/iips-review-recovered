<#
.SYNOPSIS
  Push operator-supplied Industrials (IES-014) Issuer-2 E-06 raw filings into the repository
  on a NEW evidence branch, after manifest verification. Check/report only under -WhatIf.

.DESCRIPTION
  Modeled on scripts\push-telecom-intake.ps1, hardened for the Industrials intake
  (evidence\real-issuer\W11-EV-INDUSTRIALS-INTAKE\INTAKE-PLAN-ISSUER2-2026-12-23.md):

  * The download manifest is MANDATORY (default mode). There is no *.pdf fallback and no
    silent default of any kind: every manifest row must read Status OK (or PRESENT,
    the operator download-tool convention), match its byte
    count and SHA-256 (case-insensitive), and carry a non-empty Source (the primary-source
    URL or filing reference). Any missing file, mismatch, empty Source or >100 MB file is
    listed as an explicit problem and aborts the run BEFORE anything is copied.
  * -GenerateManifest builds a manifest from the files actually present in -SourceDir
    (SHA-256 computed here), taking each file's Source from a -SourceMapPath CSV
    (columns: File, Source). A file with no SourceMap entry aborts generation - no Source
    is invented, and no synthetic or estimated data is ever written. Generation refuses to
    overwrite an existing manifest file.
  * The worksheet expected set (industrials-intake-worksheet.json on the scaffold branch)
    is cross-checked against the manifest: expected files absent from the manifest are
    reported by name (never silently dropped). Pass -RequireWorksheetSet to abort on gaps.
  * Non-destructive reporting: -WhatIf prints the full check result and copies/commits/
    pushes nothing. -ReportPath additionally writes a JSON check report (per-file name,
    bytes, SHA-256, source, status; problems; worksheet gaps) - including on abort, when
    -ReportPath was given. Without -ReportPath the script writes no report file.

  The evidence branch is created from -BaseBranch (default: the scaffold branch carrying
  W11-EV-INDUSTRIALS-INTAKE). The script aborts if that branch has no scaffold worksheet,
  because raw files are meaningless without the expected set they are checked against.

  Safety: stages ONLY the bundle folder, aborts if tracked files are modified (those can
  block the branch switch), leaves untracked files untouched, never merges. Supports -WhatIf.

.EXAMPLE
  # Dry run first - verifies the manifest, reports worksheet gaps, pushes nothing:
  powershell -ExecutionPolicy Bypass -File scripts\push-industrials-intake.ps1 -WhatIf

.EXAMPLE
  # Real run (manifest auto-detected as manifest*.csv in SourceDir):
  powershell -ExecutionPolicy Bypass -File scripts\push-industrials-intake.ps1

.EXAMPLE
  # Generate the manifest from the files present (Source per file from a source map),
  # then verify against it in the same run; write a JSON check report:
  powershell -ExecutionPolicy Bypass -File scripts\push-industrials-intake.ps1 `
    -GenerateManifest -SourceMapPath 'G:\W05_Filings\INDUSTRIALS\raw\source-map.csv' `
    -ReportPath 'evidence\real-issuer\W11-EV-INDUSTRIALS-INTAKE\intake-check-report.json'

.NOTES
  Prerequisites: git on PATH; run from anywhere (repo root auto-detected from script
  location unless -RepoRoot given); 'gh' CLI only needed with -CreatePR. Files are
  committed as-is (binary) - keep the drop to the manifest files only; do not rename
  files after hashing. GitHub rejects files over 100 MB: the script reports and aborts
  rather than compressing, which would change the hash. Nothing downloaded by this
  script: downloads are operator-manual per W05 (primary sources only).
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Operator raw-filings folder holding the downloaded files.
    [string]$SourceDir = 'G:\W05_Filings\INDUSTRIALS\raw',

    # Repo evidence bundle folder (relative to repo root) receiving the copies.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-INDUSTRIALS-INTAKE\raw',

    # New evidence branch to create from origin/<BaseBranch> and push.
    [string]$BranchName = 'evidence/industrials-intake-raw',

    # Branch the evidence branch is created from. Must already contain the
    # W11-EV-INDUSTRIALS-INTAKE scaffold (plan + worksheet).
    [string]$BaseBranch = 'arena/25134a6d-iips-review-recovered',

    # Download manifest CSV (columns: File, Status, Bytes, SizeMB, SHA256, Source).
    # Default: auto-detect a manifest*.csv in SourceDir. REQUIRED in verify mode.
    [string]$Manifest = '',

    # Generate the manifest from SourceDir instead of reading one (see -SourceMapPath).
    [switch]$GenerateManifest,

    # Where the generated manifest is written (default: manifest-industrials-<stamp>.csv
    # in SourceDir). Refuses to overwrite an existing file.
    [string]$GeneratedManifestPath = '',

    # CSV (columns: File, Source) giving the primary source of each file in SourceDir.
    # Required with -GenerateManifest; a scanned file missing here aborts generation.
    [string]$SourceMapPath = '',

    # File extensions scanned by -GenerateManifest.
    [string[]]$GenerateExtensions = @('.pdf', '.csv', '.zip', '.htm', '.html', '.xlsx'),

    # Abort if any worksheet-expected file is absent from the manifest.
    [switch]$RequireWorksheetSet,

    # Optional extra files (by name, from SourceDir) to copy alongside the manifest set.
    # Extras are NOT manifest-verified; they are flagged as such in the report.
    [string[]]$ExtraFiles = @(),

    [string]$CommitMessage = 'Industrials E-06 issuer-2 intake: raw filings (operator-supplied, manifest hash-verified)',

    # JSON check report output path (repo-relative or absolute). Written only when given.
    [string]$ReportPath = '',

    # Repo root override. Default: parent folder of this script's folder.
    [string]$RepoRoot = '',

    # Open a pull request after pushing (prepared only - this script never merges).
    [switch]$CreatePR,
    [string]$PRTitle = 'Industrials E-06 issuer-2 intake: raw filings (operator-supplied)'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-Step {
    param([string]$What, [scriptblock]$Body)
    if ($PSCmdlet.ShouldProcess($What, 'Execute')) { & $Body }
}

function Get-Sha256Hex {
    param([System.IO.FileInfo]$File)
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    $stream = $null
    try {
        $stream = [System.IO.File]::OpenRead($File.FullName)
        return ([System.BitConverter]::ToString($sha256.ComputeHash($stream)) -replace '-', '')
    } finally {
        if ($null -ne $stream) { $stream.Close() }
        $sha256.Dispose()
    }
}

# --- Check-report state (built throughout; written only if -ReportPath given) -----
$report = [ordered]@{
    workItem       = 'W11-EV-INDUSTRIALS-INTAKE'
    generatedAt    = (Get-Date -Format 'yyyy-MM-ddTHH:mm:sszzz')
    mode           = if ($GenerateManifest) { 'generate+verify' } else { 'verify' }
    dryRun         = [bool]$WhatIfPreference
    sourceDir      = $SourceDir
    bundleDir      = $BundleDir
    branch         = $BranchName
    baseBranch     = $BaseBranch
    manifest       = ''
    files          = @()
    problems       = @()
    worksheetGaps  = @()
    outcome        = 'IN_PROGRESS'
}

function Write-Report {
    if (-not $ReportPath) { return }
    $path = $ReportPath
    if (-not [System.IO.Path]::IsPathRooted($path)) { $path = Join-Path $RepoRoot $path }
    $parent = Split-Path $path -Parent
    if ($parent -and -not (Test-Path -LiteralPath $parent)) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }
    try {
        ($report | ConvertTo-Json -Depth 6) | Set-Content -LiteralPath $path -Encoding UTF8
        Write-Host "Check report written: $path"
    } catch {
        Write-Warning "Could not write check report to ${path}: $($_.Exception.Message)"
    }
}

# --- Resolve repo root -------------------------------------------------------
if (-not $RepoRoot) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
}
Push-Location $RepoRoot
try {
    Write-Host "Repo root : $RepoRoot"
    Write-Host "SourceDir : $SourceDir"
    Write-Host "BundleDir : $BundleDir (under repo root)"
    Write-Host "Branch    : $BranchName (from origin/$BaseBranch)"
    Write-Host "Mode      : $($report.mode)$(if ($WhatIfPreference) { ' (dry run - nothing will be copied, committed or pushed)' })"
    Write-Host ''

    if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
        throw "SourceDir not found: $SourceDir (plug in the drive / fix the path, or pass -SourceDir)."
    }

    $manifestRows = $null

    # --- Generate manifest -----------------------------------------------------
    if ($GenerateManifest) {
        if (-not $SourceMapPath) { throw "-SourceMapPath is required with -GenerateManifest (columns: File, Source)." }
        if (-not (Test-Path -LiteralPath $SourceMapPath -PathType Leaf)) { throw "SourceMap not found: $SourceMapPath" }
        $sourceByFile = @{}
        foreach ($r in @(Import-Csv -LiteralPath $SourceMapPath)) {
            if ([string]::IsNullOrWhiteSpace([string]$r.Source)) {
                $report.problems += "$($r.File): SourceMap row has an empty Source - no source is invented; fix the map."
                continue
            }
            $sourceByFile[[string]$r.File] = ([string]$r.Source).Trim()
        }

        if (-not $GeneratedManifestPath) {
            $GeneratedManifestPath = Join-Path $SourceDir ("manifest-industrials-{0}.csv" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
        }
        $generatedFull = $GeneratedManifestPath
        if (-not [System.IO.Path]::IsPathRooted($generatedFull)) { $generatedFull = Join-Path $RepoRoot $generatedFull }
        if (Test-Path -LiteralPath $generatedFull -PathType Leaf) {
            throw "Refusing to overwrite existing manifest: $generatedFull (pass -GeneratedManifestPath for a new path)."
        }
        $report.manifest = $generatedFull

        $scanNames = @(@(Get-ChildItem -LiteralPath $SourceDir -File) |
            Where-Object { $GenerateExtensions -contains $_.Extension.ToLowerInvariant() } |
            Where-Object { $_.Name -notlike 'manifest*.csv' -and $_.Name -notlike '*sourcemap*.csv' -and $_.FullName -ne $generatedFull } |
            Sort-Object Name)

        $generatedRows = @()
        foreach ($f in $scanNames) {
            if (-not $sourceByFile.ContainsKey($f.Name)) {
                $report.problems += "$($f.Name): file present in SourceDir but missing from SourceMap - generation aborted, nothing written."
                continue
            }
            $sha = Get-Sha256Hex $f
            $generatedRows += [PSCustomObject][ordered]@{
                File   = $f.Name
                Status = 'OK'
                Bytes  = $f.Length
                SizeMB = [math]::Round($f.Length / 1MB, 3)
                SHA256 = $sha
                Source = $sourceByFile[$f.Name]
            }
        }
        if ($report.problems.Count -gt 0) {
            throw "Manifest generation FAILED - nothing written:`n$($report.problems -join "`n")"
        }
        if ($generatedRows.Count -eq 0) { throw "No files matching extensions [$($GenerateExtensions -join ', ')] found in $SourceDir - nothing generated." }

        Invoke-Step "Write generated manifest $generatedFull ($($generatedRows.Count) rows)" {
            $generatedRows | Export-Csv -LiteralPath $generatedFull -NoTypeInformation -Encoding UTF8
            Write-Host "Manifest generated: $generatedFull ($($generatedRows.Count) rows)"
        }
        $manifestRows = @($generatedRows)
        Write-Host "Manifest  : (generated, $($manifestRows.Count) rows) $generatedFull"
    }

    # --- Locate manifest (verify mode) ------------------------------------------
    if (-not $GenerateManifest) {
        if (-not $Manifest) {
            $found = @(Get-ChildItem -LiteralPath $SourceDir -Filter 'manifest*.csv' -File -ErrorAction SilentlyContinue)
            if ($found.Count -eq 1) { $Manifest = $found[0].FullName }
            elseif ($found.Count -gt 1) { throw "Multiple manifest*.csv files in $SourceDir - pass -Manifest explicitly." }
        }
        if (-not $Manifest) {
            throw "No manifest found in $SourceDir and -Manifest was not given. The manifest is mandatory for Industrials intake (no *.pdf fallback) - download with a manifest CSV, or generate one with -GenerateManifest + -SourceMapPath."
        }
        if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) { throw "Manifest not found: $Manifest" }
        $manifestRows = @(Import-Csv -LiteralPath $Manifest)
        $report.manifest = $Manifest
        Write-Host "Manifest  : $Manifest ($($manifestRows.Count) rows)"
    }
    Write-Host ''

    # --- Verify every manifest row BEFORE copying ---------------------------------
    $sourceFiles = @()
    $seenNames = @{}
    foreach ($row in $manifestRows) {
        $name = [string]$row.File
        $entry = [ordered]@{ name = $name; bytes = $null; sha256 = $null; source = [string]$row.Source; status = 'OK'; manifestRow = $true }
        $report.files += $entry

        if ([string]::IsNullOrWhiteSpace($name)) { $report.problems += "Manifest row with empty File column."; $entry.status = 'FAIL'; continue }
        if ($seenNames.ContainsKey($name)) { $report.problems += "${name}: duplicate manifest row."; $entry.status = 'FAIL'; continue }
        $seenNames[$name] = $true

        if ([string]$row.Status -notin @('OK', 'PRESENT')) { $report.problems += "${name}: Status is '$($row.Status)', not OK/PRESENT"; $entry.status = 'FAIL' }
        if ([string]::IsNullOrWhiteSpace([string]$row.Source)) {
            $report.problems += "${name}: Source is empty - primary-source provenance is required per file."
            $entry.status = 'FAIL'
        }

        $p = Join-Path $SourceDir $name
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
            $report.problems += "${name}: not found in $SourceDir (missing - downloaded file absent; nothing substituted)."
            $entry.status = 'FAIL'
            continue
        }
        $item = Get-Item -LiteralPath $p
        $entry.bytes = $item.Length
        $entry.sha256 = (Get-Sha256Hex $item).ToLowerInvariant()

        $rowBytes = $null
        try { $rowBytes = [int64]$row.Bytes } catch { $report.problems += "${name}: manifest Bytes '$($row.Bytes)' is not a number" }
        if ($null -ne $rowBytes -and $rowBytes -ne $item.Length) {
            $report.problems += "${name}: manifest says $rowBytes bytes, file has $($item.Length)"
            $entry.status = 'FAIL'
        }
        if ($entry.sha256 -ne ([string]$row.SHA256).ToLowerInvariant()) {
            $report.problems += "${name}: SHA-256 mismatch (manifest $([string]$row.SHA256), actual $($entry.sha256))"
            $entry.status = 'FAIL'
        }
        if ($item.Length -gt 104857600) {
            $report.problems += "${name}: $($item.Length) bytes exceeds GitHub's 100 MB limit - reported, never compressed (would change the hash)."
            $entry.status = 'FAIL'
        }
        $sourceFiles += $item
    }

    foreach ($name in $ExtraFiles) {
        $p = Join-Path $SourceDir $name
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
            $report.problems += "$name : passed via -ExtraFiles but not found in $SourceDir"
            continue
        }
        $item = Get-Item -LiteralPath $p
        $report.files += [ordered]@{ name = $name; bytes = $item.Length; sha256 = (Get-Sha256Hex $item).ToLowerInvariant(); source = ''; status = 'EXTRA_UNMANIFESTED'; manifestRow = $false }
        Write-Warning "${name}: copied via -ExtraFiles WITHOUT manifest verification (flagged in report)."
        $sourceFiles += $item
    }

    if ($report.problems.Count -gt 0) {
        throw "Manifest verification FAILED - nothing copied:`n$($report.problems -join "`n")"
    }
    Write-Host "Manifest verified: $($manifestRows.Count) row(s), byte counts, SHA-256 and Source all match."
    Write-Host "Files to push ($($sourceFiles.Count)):"
    foreach ($f in $sourceFiles) {
        Write-Host ('  {0,-32} {1,12:N0} bytes' -f $f.Name, $f.Length)
    }
    Write-Host ''

    # --- Guard: tracked modifications block the branch switch ----------------------
    git fetch origin $BaseBranch | Out-Null
    $statusLines = @(git status --porcelain)
    $trackedMods = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
    if ($trackedMods.Count -gt 0) {
        throw "Tracked files are modified - commit or stash those first:`n$($trackedMods -join "`n")"
    }
    $untracked = @($statusLines | Where-Object { $_ -match '^\?\?' })
    if ($untracked.Count -gt 0) {
        Write-Host "Note: $($untracked.Count) untracked item(s) present - left untouched (only $BundleDir is staged)."
    }

    # --- Branch (must carry the scaffold) --------------------------------------------
    Invoke-Step "git checkout -B $BranchName origin/$BaseBranch" {
        $existing = git branch --list $BranchName
        if ($existing) {
            git checkout $BranchName | Out-Null
            Write-Host "Switched to existing local branch $BranchName"
        } else {
            git checkout -b $BranchName "origin/$BaseBranch" | Out-Null
            Write-Host "Created branch $BranchName from origin/$BaseBranch"
        }
    }
    $worksheetRelative = Join-Path (Split-Path $BundleDir -Parent) 'industrials-intake-worksheet.json'
    $worksheetPath = Join-Path $RepoRoot $worksheetRelative
    if (-not (Test-Path -LiteralPath $worksheetPath -PathType Leaf)) {
        throw "Scaffold missing on this branch: $worksheetRelative - the raw files are meaningless without the worksheet expected set. Merge the scaffold into $BaseBranch first, or pass -BaseBranch with the scaffold branch."
    }

    # --- Worksheet expected-set cross-check (explicit gaps, never silent) -------------
    $worksheet = Get-Content -LiteralPath $worksheetPath -Raw | ConvertFrom-Json
    $expectedNames = @($worksheet.expectedFiles | ForEach-Object { [string]$_.name } | Where-Object { $_ })
    $manifestNames = @($manifestRows | ForEach-Object { [string]$_.File })
    foreach ($expectedName in $expectedNames) {
        if ($expectedName -notin $manifestNames) { $report.worksheetGaps += $expectedName }
    }
    if ($report.worksheetGaps.Count -gt 0) {
        Write-Warning "Worksheet-expected files absent from the manifest ($($report.worksheetGaps.Count)):"
        foreach ($g in $report.worksheetGaps) { Write-Warning "  MISSING EXPECTED: $g" }
        if ($RequireWorksheetSet) {
            throw "Worksheet set incomplete - aborting under -RequireWorksheetSet. Nothing copied:`n$($report.worksheetGaps -join "`n")"
        }
    } else {
        Write-Host "Worksheet cross-check: all $($expectedNames.Count) expected files are present in the manifest."
    }

    # --- Copy into bundle ---------------------------------------------------------------
    $targetDir = Join-Path $RepoRoot $BundleDir
    Invoke-Step "New-Item -ItemType Directory -Force $targetDir; copy $($sourceFiles.Count) file(s)" {
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        $sourceRoot = ((Resolve-Path -LiteralPath $SourceDir).Path -replace '[\\/]+$', '')
        foreach ($f in $sourceFiles) {
            $relative = $f.FullName.Substring($sourceRoot.Length).TrimStart('\', '/')
            $dest = Join-Path $targetDir $relative
            $destDir = Split-Path $dest -Parent
            if (-not (Test-Path -LiteralPath $destDir)) { New-Item -ItemType Directory -Force -Path $destDir | Out-Null }
            Copy-Item -LiteralPath $f.FullName -Destination $dest -Force
        }
        Write-Host "Copied $($sourceFiles.Count) file(s) to $BundleDir"
    }

    # --- Stage + commit ---------------------------------------------------------------------
    Invoke-Step "git add $BundleDir; git commit" {
        git add -- $BundleDir
        $staged = git diff --cached --name-only
        if (-not $staged) {
            Write-Host 'Nothing new to commit (bundle already up to date on this branch).'
        } else {
            git commit -m $CommitMessage | Out-Null
            Write-Host 'Committed:'
            git log -1 --oneline
        }
    }

    # --- Push -----------------------------------------------------------------------------------
    Invoke-Step "git push -u origin $BranchName" {
        git push -u origin $BranchName
    }

    # --- Optional PR (prepared only, never merged) ------------------------------------------------
    if ($CreatePR) {
        Invoke-Step "gh pr create --base $BaseBranch --head $BranchName" {
            $url = gh pr create --base $BaseBranch --head $BranchName --title $PRTitle `
                --body 'Operator-supplied raw filings for the Industrials Issuer-2 E-06 intake (manifest hash-verified). Prepared per user instruction; not for merge yet.'
            Write-Host "PR prepared (NOT merged): $url"
        }
    }

    $report.outcome = if ($WhatIfPreference) { 'DRY_RUN_OK' } else { 'PUSHED' }
    Write-Report

    Write-Host ''
    if ($WhatIfPreference) {
        Write-Host 'DRY RUN: manifest verified, worksheet cross-checked. Nothing was copied, committed or pushed.'
    } else {
        Write-Host 'Done. Branch pushed (not merged).'
    }
    if ($report.worksheetGaps.Count -gt 0) {
        Write-Host "NOTE: $($report.worksheetGaps.Count) worksheet-expected file(s) still absent from the manifest (listed above) - the corpus is incomplete until they arrive."
    }
    Write-Host 'Next: the fail-closed intake checker (lands with the freeze step) binds this report to the worksheet; until then this report is the custody record.'
}
catch {
    $report.outcome = 'ABORTED'
    $report.problems += "ABORT: $($_.Exception.Message)"
    Write-Report
    throw
}
finally {
    Pop-Location
}
