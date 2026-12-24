<#
.SYNOPSIS
  Validate an EV-1 telecom subscriber PDF drop and hand it to scripts\push-telecom-intake.ps1
  for a manifest-verified push onto a raw-evidence branch.

.DESCRIPTION
  EV-1 intake wrapper (single user). Fail-closed, before anything is copied or committed:

    1. -InputDir must exist and hold the drop (the PDFs plus a manifest CSV).
    2. Two manifest shapes are understood:
         - EV-1 observation manifest (ObservationId, document_sha256, document_bytes, Status
           PRESENT/OK, ...) — each row's digest must match EXACTLY ONE file in the drop, byte
           counts must match, every file must be claimed by a row, and an E-06-format manifest
           (File, Status=OK, Bytes, SizeMB, SHA256, Source) is GENERATED from the verified
           files so scripts\push-telecom-intake.ps1 can re-verify every hash on its side.
         - E-06 intake manifest (File, Status, Bytes, SizeMB, SHA256, Source) — verified
           directly (presence, non-empty, byte count, recomputed SHA-256), then passed through.
    3. If no manifest is present, one is GENERATED from the files actually in the drop
       (presence + non-empty fail-closed; hashes computed fresh).
    4. Only then is scripts\push-telecom-intake.ps1 invoked (parameter names match it exactly:
       -SourceDir, -Manifest, -RequireManifest, -BundleDir, -BranchName, -BaseBranch,
       -CommitMessage, -RepoRoot, -CreatePR, -PRTitle, -WhatIf).

  The computed digests are printed so the owner can record them in
  docs/integration/artifacts/ev-1-telecom/collection-template.csv (columns document_sha256,
  page_text_sha256, document_bytes) per package section 6.

  POLICY NOTE — # CONFIRM before a real run: the EV-1 collection package (W05 section 6 /
  package section 7) says filing text stays on the local host and the repository receives
  locators and digests only. Pushing raw PDFs onto an evidence branch follows the E-06
  raw-intake precedent (push-telecom-intake.ps1); confirm that route is intended for EV-1.
  If not, do not run this script — fill the collection sheet only.

  # CONFIRM flags are marked inline; every one is a local-host or design assumption that this
  repository cannot verify.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\push-telecom-ev1-intake.ps1 -WhatIf
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    # Local drop folder holding the EV-1 PDFs + manifest CSV.
    # # CONFIRM — local host path, not present in this repository.
    [string]$InputDir = 'G:\W05_Filings\Telecom\EV1',

    # Manifest CSV. # CONFIRM — default: auto-detect *manifest*.csv in InputDir (ignoring
    # previously generated manifest-ev1-*.csv); otherwise one is generated from the files.
    [string]$Manifest = '',

    # EV-1 subfolder of the existing telecom intake scaffold (its parent carries
    # telecom-intake-worksheet.json, which push-telecom-intake.ps1 requires on BaseBranch).
    # # CONFIRM — no EV-1 bundle path is defined in this repository yet.
    [string]$BundleDir = 'evidence\real-issuer\W11-EV-TELECOM-INTAKE\ev1',

    # # CONFIRM — evidence-branch name for the EV-1 drop; not defined in this repository.
    [string]$BranchName = 'evidence/telecom-ev1-intake',

    # Base branch must carry evidence/real-issuer/W11-EV-TELECOM-INTAKE/telecom-intake-worksheet.json
    # (tracked at HEAD of arena/70ee3022-iips-review-recovered). # CONFIRM — the branch name on the
    # local host may differ; push-telecom-intake.ps1 aborts if the scaffold is absent there.
    [string]$BaseBranch = 'arena/70ee3022-iips-review-recovered',

    [string]$CommitMessage = 'Telecom EV-1 intake: raw filings (operator-supplied, manifest hash-verified)',

    # # CONFIRM — defaults to the parent of this script's folder (repository root).
    [string]$RepoRoot = '',

    [switch]$CreatePR,

    # # CONFIRM — only used when -CreatePR is passed through.
    [string]$PRTitle = 'Telecom EV-1 intake: raw filings (operator-supplied)'
)

$ErrorActionPreference = 'Stop'

# --- Resolve repository and the script being reused -------------------------------
if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $RepoRoot = Split-Path -Parent $PSScriptRoot
}
$pushScript = Join-Path $RepoRoot 'scripts\push-telecom-intake.ps1'
if (-not (Test-Path -LiteralPath $pushScript)) {
    throw "push-telecom-intake.ps1 not found at $pushScript (RepoRoot=$RepoRoot)."
}

Write-Host "EV-1 telecom intake wrapper"
Write-Host "  InputDir:  $InputDir"
Write-Host "  RepoRoot:  $RepoRoot"

# --- Fail-closed: the drop folder must exist ---------------------------------------
if (-not (Test-Path -LiteralPath $InputDir -PathType Container)) {
    # # CONFIRM — this is a local host path; it does not exist in this repository.
    throw "InputDir not found: $InputDir"
}

$problems = @()
$generated = $false
$generatedRows = @()

# --- Resolve the manifest (given > auto-detect > generate) -------------------------
$resolvedManifest = $Manifest
if ([string]::IsNullOrWhiteSpace($resolvedManifest)) {
    # *manifest*.csv catches both manifest*.csv (E-06) and EV1-TL002_manifest.csv (EV-1);
    # previously generated manifest-ev1-*.csv are ignored so re-runs stay stable.
    $candidates = @(Get-ChildItem -LiteralPath $InputDir -Filter '*manifest*.csv' -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notlike 'manifest-ev1-*.csv' })
    if ($candidates.Count -gt 1) {
        throw "Multiple manifest CSVs found in $InputDir; pass -Manifest explicitly."
    }
    if ($candidates.Count -eq 1) {
        $resolvedManifest = $candidates[0].FullName
    }
}

if ($resolvedManifest) {
    if (-not (Test-Path -LiteralPath $resolvedManifest -PathType Leaf)) {
        throw "Manifest not found: $resolvedManifest"
    }
    $manRows = @(Import-Csv -LiteralPath $resolvedManifest)
    if ($manRows.Count -eq 0) {
        $problems += "manifest has no rows: $resolvedManifest"
    }
    else {
        $cols = @($manRows[0].PSObject.Properties.Name)
        if ($cols -contains 'File' -and ($cols -contains 'SHA256' -or $cols -contains 'sha256')) {
            # ---------- E-06 shape: File, Status, Bytes, SHA256, Source ----------
            Write-Host "  Manifest: $resolvedManifest (E-06 shape, verifying)"
            $listed = @()
            foreach ($r in $manRows) {
                if ([string]::IsNullOrWhiteSpace([string]$r.File)) {
                    $problems += "manifest row missing File value (E-06 columns: File,Status,Bytes,SizeMB,SHA256,Source)"
                    continue
                }
                $listed += [string]$r.File
                if ([System.IO.Path]::IsPathRooted($r.File)) { $p = $r.File } else { $p = Join-Path $InputDir $r.File }
                if (-not (Test-Path -LiteralPath $p -PathType Leaf)) {
                    $problems += "listed but missing: $($r.File)"
                    continue
                }
                $fi = Get-Item -LiteralPath $p
                if ($fi.Length -le 0) {
                    $problems += "listed but empty: $($r.File)"
                    continue
                }
                if ([string]$r.Status -ne 'OK') {
                    $problems += "status not OK: $($r.File) (Status=$($r.Status))"
                }
                if ([string]$r.Bytes -ne [string]$fi.Length) {
                    $problems += "byte mismatch: $($r.File) (manifest $($r.Bytes) vs actual $($fi.Length))"
                }
                $sha = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash
                if ($sha -ine [string]$r.SHA256) {
                    $problems += "SHA-256 mismatch: $($r.File) (manifest $($r.SHA256) vs actual $sha)"
                }
                else {
                    Write-Host ("    OK  {0}  {1} bytes  {2}" -f $r.File, $fi.Length, $sha)
                }
            }
            $manifestName = Split-Path -Leaf $resolvedManifest
            foreach ($f in Get-ChildItem -LiteralPath $InputDir -File) {
                if ($f.Name -ieq $manifestName) { continue }
                if ($listed -notcontains $f.Name) {
                    $problems += "file present but not listed in manifest: $($f.Name)"
                }
            }
        }
        elseif ($cols -contains 'document_sha256') {
            # ---------- EV-1 shape: ObservationId, document_sha256, document_bytes ----------
            Write-Host "  Manifest: $resolvedManifest (EV-1 observation shape, hash-matching to files)"
            $dropFiles = @(Get-ChildItem -LiteralPath $InputDir -File | Where-Object { $_.Extension -ne '.csv' })
            if ($dropFiles.Count -eq 0) {
                $problems += "no non-CSV files in $InputDir to match against the manifest"
            }
            foreach ($f in $dropFiles) {
                if ($f.Length -le 0) { $problems += "empty file: $($f.Name)" }
            }
            $claimed = @{}
            foreach ($r in $manRows) {
                $oid = [string]$r.ObservationId
                if ([string]::IsNullOrWhiteSpace($oid)) {
                    $problems += "manifest row missing ObservationId"
                    continue
                }
                if ([string]$r.Status -notin @('PRESENT', 'OK')) {
                    $problems += "$oid : Status '$($r.Status)' is not PRESENT/OK"
                    continue
                }
                $want = ([string]$r.document_sha256).Trim().ToLowerInvariant()
                if ($want -notmatch '^[0-9a-f]{64}$') {
                    $problems += "$oid : document_sha256 missing or malformed"
                    continue
                }
                $hits = @()
                foreach ($f in $dropFiles) {
                    if ($f.Length -le 0) { continue }
                    $h = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
                    if ($h -eq $want) { $hits += $f }
                }
                if ($hits.Count -eq 0) {
                    $problems += "$oid : no file in InputDir matches document_sha256 $($want.Substring(0, 16))..."
                    continue
                }
                if ($hits.Count -gt 1) {
                    $problems += "$oid : $($hits.Count) files match its digest - one copy per filing only"
                    continue
                }
                $fi = $hits[0]
                if ([string]$r.document_bytes -ne [string]$fi.Length) {
                    $problems += "$oid ($($fi.Name)): document_bytes $($r.document_bytes) vs actual $($fi.Length)"
                    continue
                }
                if ($claimed.ContainsKey($fi.FullName)) {
                    $problems += "$($fi.Name): matched by both $($claimed[$fi.FullName]) and $oid"
                    continue
                }
                $claimed[$fi.FullName] = $oid
                Write-Host ("    OK  {0}  {1}  {2} bytes  {3}" -f $oid, $fi.Name, $fi.Length, $want)
            }
            foreach ($f in $dropFiles) {
                if ($f.Length -gt 0 -and -not $claimed.ContainsKey($f.FullName)) {
                    $problems += "file in drop not covered by any manifest row: $($f.Name)"
                }
            }
            if ($cols -contains 'page_text_sha256') {
                $blank = @($manRows | Where-Object { [string]::IsNullOrWhiteSpace([string]$_.page_text_sha256) }).Count
                if ($blank -gt 0) {
                    Write-Host "    note: $blank row(s) have blank page_text_sha256 - fill at capture (package section 6) before --mode=filled"
                }
            }
            # Build an E-06-format manifest (what push-telecom-intake.ps1 verifies) covering
            # every file in the drop - the verified PDFs plus the manifest CSV itself.
            foreach ($f in Get-ChildItem -LiteralPath $InputDir -File) {
                if ($f.Length -le 0) { continue }
                $h = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash
                $generatedRows += [pscustomobject]@{
                    File   = $f.Name
                    Status = 'OK'
                    Bytes  = $f.Length
                    SizeMB = [math]::Round($f.Length / 1MB, 2)
                    SHA256 = $h
                    Source = $f.FullName
                }
            }
            $generated = $true
        }
        else {
            $problems += "unrecognized manifest schema in $resolvedManifest (need File+SHA256 or ObservationId+document_sha256 columns)"
        }
    }
}
else {
    # No manifest present — compute one from the files actually here (fail-closed on empties).
    $files = @(Get-ChildItem -LiteralPath $InputDir -File)
    if ($files.Count -eq 0) {
        $problems += "InputDir contains no files: $InputDir"
    }
    foreach ($f in $files) {
        if ($f.Length -le 0) {
            $problems += "empty file: $($f.Name)"
            continue
        }
        $sha = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash
        $generatedRows += [pscustomobject]@{
            File   = $f.Name
            Status = 'OK'
            Bytes  = $f.Length
            SizeMB = [math]::Round($f.Length / 1MB, 2)
            SHA256 = $sha
            Source = $f.FullName
        }
        Write-Host ("    HASHED  {0}  {1} bytes  {2}" -f $f.Name, $f.Length, $sha)
    }
    $generated = $true
}

# --- Write a generated E-06-format manifest when needed ----------------------------
# Written even under -WhatIf: a local drop-folder index, never a repository change.
if ($generated -and $generatedRows.Count -gt 0) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $resolvedManifest = Join-Path $InputDir "manifest-ev1-$stamp.csv"
    $generatedRows | Export-Csv -LiteralPath $resolvedManifest -NoTypeInformation
    Write-Host "  Generated E-06-format manifest: $resolvedManifest ($($generatedRows.Count) rows, SHA-256 computed)"
}

# --- Fail-closed: report every problem before any push ------------------------------
if ($problems.Count -gt 0) {
    Write-Host "EV-1 intake validation FAILED (fail-closed):" -ForegroundColor Red
    $problems | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}
if ([string]::IsNullOrWhiteSpace($resolvedManifest)) {
    Write-Host "EV-1 intake validation FAILED (fail-closed): no manifest could be resolved" -ForegroundColor Red
    exit 1
}

# --- Nine-slot note (D7 gates ADMISSION, not staged intake) -------------------------
$pdfCount = @(Get-ChildItem -LiteralPath $InputDir -Filter '*.pdf' -File).Count
if ($pdfCount -ne 9) {
    # Staged intake is the designed flow (package section 6 suggests one issuer-year at a time).
    Write-Warning "EV-1 drop holds $pdfCount *.pdf (nine issuer-year slots required for admission, D7). Staged intake is allowed; admission needs all nine."
}

# --- Hand over to the reused intake script (parameter names match it) ---------------
$pushArgs = @{
    SourceDir       = $InputDir   # push-telecom-intake.ps1's name for our -InputDir
    Manifest        = $resolvedManifest
    RequireManifest = $true
    BundleDir       = $BundleDir
    BranchName      = $BranchName
    BaseBranch      = $BaseBranch
    CommitMessage   = $CommitMessage
    RepoRoot        = $RepoRoot
}
if ($CreatePR) {
    $pushArgs['CreatePR'] = $true
    $pushArgs['PRTitle']  = $PRTitle
}
if ($WhatIfPreference) {
    $pushArgs['WhatIf'] = $true
}

Write-Host "Invoking scripts\push-telecom-intake.ps1 -SourceDir (InputDir) -Manifest -RequireManifest ..."
& $pushScript @pushArgs
if (-not $?) {
    # push-telecom-intake.ps1 signals failure with `exit 1`; success falls through with $? true.
    exit 1
}

Write-Host ""
Write-Host "Next (admission path, no seal edits until data exists):"
Write-Host "  1. Fill collection-template.csv + manifest-template.json per package section 6 (checklists A-E)."
Write-Host "  2. cd iips-platform && npx tsx scripts/ev1-telecom-package-check.ts --mode=filled"
Write-Host "     (template mode must stay PASS until the sheet is filled)."
