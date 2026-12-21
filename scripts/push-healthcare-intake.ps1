<#
.SYNOPSIS
  Verify and push the W11 healthcare E-06 intake artifacts into
  evidence/real-issuer/W11-EV-HEALTHCARE-INTAKE/ on branch
  arena/4910da8d-iips-review-recovered (ramkivs/iips-review-recovered).

.DESCRIPTION
  Reads the sealed intake manifest, verifies every staged file against the
  recorded byte count and SHA-256, prints an annual-report coverage report,
  then (after you type PUSH) makes a fresh clone of the session branch,
  re-verifies, copies the files, commits them under the exact destination
  path, and pushes to the SAME branch (never force-pushes).

  This script never stages anything outside
  evidence/real-issuer/W11-EV-HEALTHCARE-INTAKE/.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\push-healthcare-intake.ps1 `
    -ManifestPath "G:\W05_Filings\manifest.sealed.json"

  Optional parameters:
    -StageRoot      defaults to destination_folder from the manifest
    -CloneDirectory defaults to a fresh temp directory
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$ManifestPath,

  [string]$StageRoot,

  [string]$CloneDirectory
)

$ErrorActionPreference = 'Stop'

$repoUrl    = 'https://github.com/ramkivs/iips-review-recovered.git'
$branch     = 'arena/4910da8d-iips-review-recovered'
$destRel    = 'evidence/real-issuer/W11-EV-HEALTHCARE-INTAKE'
$trackerRel = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md'
# Content guard: the clone must include the Wave-2 healthcare wrap era tracker
# (append-only file, so this stays valid for later runs on newer tips).
$trackerGuard = '16.562 Wave 2 (Batch 5 finish)'
$githubHardLimit = 100MB

function Invoke-Git {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$GitArgs)
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "git $($GitArgs -join ' ') failed with exit code $LASTEXITCODE"
  }
}

function Get-Sha256Hex {
  param([Parameter(Mandatory = $true)][string]$File)
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Write-NormalisedJson {
  param([Parameter(Mandatory = $true)]$Object, [Parameter(Mandatory = $true)][string]$Path)
  $json = $Object | ConvertTo-Json -Depth 8
  $json = $json -replace "`r`n", "`n"
  $enc = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($Path, $json + "`n", $enc)
}

# --- 0. Toolchain -----------------------------------------------------------
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host 'ERROR: git not found on PATH.' -ForegroundColor Red
  exit 1
}
if (-not (Test-Path -LiteralPath $ManifestPath)) {
  Write-Host "ERROR: manifest not found: $ManifestPath" -ForegroundColor Red
  Write-Host 'Pass -ManifestPath with the location of manifest.sealed.json (the file you attached / sealed locally).' -ForegroundColor Yellow
  exit 1
}

# --- 1. Read and validate the sealed manifest -------------------------------
$manifestRaw  = Get-Content -LiteralPath $ManifestPath -Raw
$manifest     = $manifestRaw | ConvertFrom-Json
$records      = @($manifest.records)
$manifestHash = Get-Sha256Hex -File $ManifestPath

# The sealed manifest keeps its counts at the top level.
foreach ($countKey in 'record_count', 'pdf_count', 'patch_record_count', 'unique_pdf_sha256_count') {
  if ($manifest.PSObject.Properties.Name -notcontains $countKey) {
    throw "Manifest is missing required field '$countKey' - wrong file? Expected the sealed intake manifest.sealed.json."
  }
}
if ($records.Count -ne [int]$manifest.record_count) {
  throw "Manifest count mismatch: records=$($records.Count) vs record_count=$($manifest.record_count)"
}
$pdfRecords = @($records | Where-Object { $_.is_pdf -eq $true })
if ($pdfRecords.Count -ne [int]$manifest.pdf_count) {
  throw "Manifest count mismatch: pdfs=$($pdfRecords.Count) vs pdf_count=$($manifest.pdf_count)"
}
$patchRecords = @($records | Where-Object { $_.role -eq 'annual_report_patch' })
if ($patchRecords.Count -ne [int]$manifest.patch_record_count) {
  throw "Manifest count mismatch: patches=$($patchRecords.Count) vs patch_record_count=$($manifest.patch_record_count)"
}
$uniquePdfHashes = @($pdfRecords | ForEach-Object { $_.sha256 } | Sort-Object -Unique)
if ($uniquePdfHashes.Count -ne [int]$manifest.unique_pdf_sha256_count) {
  throw "Manifest count mismatch: unique pdf hashes=$($uniquePdfHashes.Count) vs unique_pdf_sha256_count=$($manifest.unique_pdf_sha256_count)"
}

# --- 2. Resolve the stage root ----------------------------------------------
if (-not $StageRoot) {
  if ($manifest.PSObject.Properties.Name -contains 'destination_folder') {
    $StageRoot = [string]$manifest.destination_folder
  }
}
if (-not $StageRoot -or -not (Test-Path -LiteralPath $StageRoot)) {
  throw "Stage root not found: '$StageRoot'. Pass -StageRoot pointing at the folder that contains annual_reports_pdf/, supporting_filings/ and landing_pages_html/."
}
$stageItem = Get-Item -LiteralPath $StageRoot
if ($stageItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
  throw "Stage root is a reparse point (symlink/junction): $StageRoot"
}

# --- 3. Verify every record against the manifest -----------------------------
$verified = New-Object System.Collections.ArrayList
$skipped  = New-Object System.Collections.ArrayList
$errors   = New-Object System.Collections.ArrayList

foreach ($r in $records) {
  $rel = ([string]$r.relative_path) -replace '\\', '/'
  if ($r.download_ok -ne $true) {
    [void]$skipped.Add([ordered]@{
      recordId  = [string]$r.id
      reason    = [string]$r.error
      sourceUrl = [string]$r.source_url
    })
    continue
  }

  $src = Join-Path $StageRoot (([string]$r.relative_path) -replace '/', '\')
  if (-not (Test-Path -LiteralPath $src)) {
    # Fall back to the absolute staged_path recorded in the manifest.
    if (($r.PSObject.Properties.Name -contains 'staged_path') -and (Test-Path -LiteralPath ([string]$r.staged_path))) {
      $src = [string]$r.staged_path
    } else {
      [void]$errors.Add("MISSING FILE: $rel (expected under $StageRoot)")
      continue
    }
  }

  $size = (Get-Item -LiteralPath $src).Length
  if ($size -ne [long]$r.bytes) {
    [void]$errors.Add("SIZE MISMATCH: $rel expected=$($r.bytes) actual=$size")
    continue
  }
  if ($size -ge $githubHardLimit) {
    [void]$errors.Add("OVER GITHUB 100MB LIMIT: $rel ($size bytes)")
    continue
  }
  $hash = Get-Sha256Hex -File $src
  if ($hash -ne ([string]$r.sha256).ToLowerInvariant()) {
    [void]$errors.Add("SHA-256 MISMATCH: $rel expected=$($r.sha256) actual=$hash")
    continue
  }

  [void]$verified.Add([pscustomobject]@{
    recordId = [string]$r.id
    rel      = $rel
    src      = $src
    role     = [string]$r.role
    issuer   = [string]$r.issuer
    bytes    = [long]$r.bytes
    sha256   = $hash
    isPdf    = [bool]$r.is_pdf
    fy       = [string]$r.fy
  })
}

if ($errors.Count -gt 0) {
  Write-Host 'SOURCE VERIFICATION FAILED:' -ForegroundColor Red
  $errors | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
  exit 1
}

# --- 4. Annual-report coverage report ---------------------------------------
Write-Host ''
Write-Host '===== ANNUAL REPORT PDF COVERAGE (issuer x fiscal year) =====' -ForegroundColor Cyan
$issuerOrder = [System.Collections.Generic.List[string]]::new()
$coverage = @{}
foreach ($v in $verified) {
  $key = $v.recordId -replace '_fy\d{4}.*$', ''
  if (-not $coverage.ContainsKey($key)) {
    $coverage[$key] = @{}
    $issuerOrder.Add($key)
  }
  $fyLabel = $v.fy
  if (-not $coverage[$key].ContainsKey($fyLabel)) { $coverage[$key][$fyLabel] = @() }
  $coverage[$key][$fyLabel] += $v
}
$fys = @('FY2024-25', 'FY2025-26')
foreach ($iss in $issuerOrder) {
  foreach ($fy in $fys) {
    $entries = @()
    if ($coverage[$iss].ContainsKey($fy)) { $entries = @($coverage[$iss][$fy]) }
    $arPdfs = @($entries | Where-Object { $_.isPdf -and ($_.role -eq 'annual_report' -or $_.role -eq 'annual_report_patch') })
    if ($arPdfs.Count -gt 0) {
      $names = ($arPdfs | ForEach-Object { Split-Path $_.rel -Leaf }) -join ', '
      Write-Host ('  [AR PDF OK]    {0} {1}: {2}' -f $iss, $fy, $names) -ForegroundColor Green
    } elseif ($entries.Count -gt 0) {
      $roles = ($entries | ForEach-Object { $_.role }) -join ', '
      Write-Host ('  [NO AR PDF]    {0} {1}: only {2}' -f $iss, $fy, $roles) -ForegroundColor Yellow
    } else {
      Write-Host ('  [NO RECORD]    {0} {1}' -f $iss, $fy) -ForegroundColor Yellow
    }
  }
}

$flagged = @($records | Where-Object { $_.clinical_quality -and $_.clinical_quality -ne 'UNVERIFIED' })
Write-Host ''
Write-Host ('clinical_quality flags set: {0}/{1} - PASS/FAIL quality lines are still owed per issuer.' -f $flagged.Count, $records.Count) -ForegroundColor Yellow

# --- 5. Summary + confirmation ----------------------------------------------
$failedDl = $skipped.Count
$totalMb  = [math]::Round((($verified | Measure-Object -Property bytes -Sum).Sum / 1MB), 1)
Write-Host ''
Write-Host '===== HEALTHCARE INTAKE TRANSFER SUMMARY =====' -ForegroundColor Cyan
Write-Host "sealed manifest : $ManifestPath"
Write-Host "manifest SHA-256: $manifestHash"
Write-Host "stage root      : $StageRoot"
Write-Host "files verified  : $($verified.Count) / $($records.Count) ($totalMb MB)"
Write-Host "failed downloads: $failedDl (recorded in manifest; nothing to copy)"
Write-Host "destination     : $destRel/"
Write-Host "target branch   : $branch (push, never force)"
Write-Host ''
foreach ($v in $verified) {
  Write-Host ('  {0}  {1}  {2}' -f $v.sha256.Substring(0, 16), $v.bytes, $v.rel)
}
if ($failedDl -gt 0) {
  Write-Host ''
  Write-Host 'Skipped (download failed at capture time):' -ForegroundColor Yellow
  $skipped | ForEach-Object { Write-Host ('  {0}: {1}' -f $_.recordId, $_.reason) -ForegroundColor Yellow }
}

$answer = Read-Host "`nType PUSH to push these files to GitHub (anything else aborts)"
if ($answer -cne 'PUSH') {
  Write-Host 'ABORTED - nothing was copied, committed, or pushed.' -ForegroundColor Yellow
  exit 1
}

# --- 6. Fresh clone ----------------------------------------------------------
if (-not $CloneDirectory) {
  $CloneDirectory = Join-Path ([IO.Path]::GetTempPath()) ('hc-intake-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
}
if (Test-Path -LiteralPath $CloneDirectory) {
  Write-Host "ERROR: clone directory already exists: $CloneDirectory" -ForegroundColor Red
  Write-Host 'Choose a fresh -CloneDirectory or delete it before retrying.' -ForegroundColor Yellow
  exit 1
}

Write-Host "`nCloning $repoUrl (branch $branch) into $CloneDirectory ..." -ForegroundColor Cyan
Invoke-Git clone --quiet --single-branch --branch $Branch -c core.autocrlf=false $repoUrl $CloneDirectory

$destRoot = Join-Path $CloneDirectory ($destRel -replace '/', '\')
$trackerPath = Join-Path $CloneDirectory ($trackerRel -replace '/', '\')
if (-not (Test-Path -LiteralPath $trackerPath)) {
  throw "Tracker not found in clone: $trackerPath"
}
$trackerText = Get-Content -LiteralPath $trackerPath -Raw
if ($trackerText -notlike "*$trackerGuard*") {
  throw "Clone guard failed: tracker does not contain '$trackerGuard'. Wrong repository or branch state - aborting."
}
if (Test-Path -LiteralPath $destRoot) {
  throw "Destination already exists in the clone: $destRoot - aborting to avoid a mixed state."
}

# --- 7. Copy + re-verify inside the clone ------------------------------------
foreach ($v in $verified) {
  $destFile = Join-Path $destRoot ($v.rel -replace '/', '\')
  $destDir = Split-Path -Parent $destFile
  if (-not (Test-Path -LiteralPath $destDir)) {
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
  }
  Copy-Item -LiteralPath $v.src -Destination $destFile
  $copiedHash = Get-Sha256Hex -File $destFile
  if ($copiedHash -ne $v.sha256) {
    throw "Copy hash mismatch for $($v.rel): expected $($v.sha256) got $copiedHash"
  }
  Write-Host ('  copied {0}  {1}' -f $copiedHash.Substring(0, 16), $v.rel)
}

# Sealed manifest, byte-for-byte.
$manifestDest = Join-Path $destRoot 'manifest.sealed.json'
Copy-Item -LiteralPath $ManifestPath -Destination $manifestDest
$manifestCopyHash = Get-Sha256Hex -File $manifestDest
if ($manifestCopyHash -ne $manifestHash) {
  throw "Sealed manifest copy hash mismatch: expected $manifestHash got $manifestCopyHash"
}
Write-Host ('  copied {0}  manifest.sealed.json' -f $manifestCopyHash.Substring(0, 16))

# --- 8. Transfer receipt ------------------------------------------------------
$receipt = [ordered]@{
  schema             = 'w11-healthcare-intake-transfer/1'
  generatedAtUtc     = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
  repository         = $repoUrl
  branch             = $Branch
  destination        = $destRel
  sealedManifest     = [ordered]@{
    sourcePath = $ManifestPath
    sha256     = $manifestHash
  }
  sourceStageRoot    = $StageRoot
  counts             = [ordered]@{
    manifestRecords   = $records.Count
    transferredFiles  = $verified.Count
    failedDownloads   = $skipped.Count
  }
  files              = @($verified | ForEach-Object {
    [ordered]@{
      recordId     = $_.recordId
      relativePath = $_.rel
      role         = $_.role
      bytes        = $_.bytes
      sha256       = $_.sha256
    }
  })
  failedDownloads    = @($skipped)
}
$receiptPath = Join-Path $destRoot 'transfer-receipt.json'
Write-NormalisedJson -Object $receipt -Path $receiptPath
Write-Host ('  wrote transfer-receipt.json ({0} bytes)' -f (Get-Item -LiteralPath $receiptPath).Length)

# --- 9. Stage exactly the destination path, commit, push ----------------------
Push-Location $CloneDirectory
try {
  Invoke-Git add -- $destRel
  Invoke-Git diff --cached --check
  Invoke-Git commit --quiet -m 'Stage W11 healthcare E-06 intake source material (W11-EV-HEALTHCARE-INTAKE)'
  $headSha = (& git rev-parse HEAD).Trim()
  Write-Host "`nCommitted $headSha" -ForegroundColor Green

  Invoke-Git push origin ("refs/heads/{0}:refs/heads/{0}" -f $Branch)
  Write-Host "Pushed to $Branch - done." -ForegroundColor Green
}
finally {
  Pop-Location
}

Write-Host ''
Write-Host 'NEXT STEPS:' -ForegroundColor Cyan
Write-Host '  1. The push will appear as new commits on the session branch; the PR will be opened after corpus admission.'
Write-Host '  2. Re-download any [NO AR PDF] gaps listed above (Apollo FY2024-25, Max FY2024-25 are the known ones).'
Write-Host '  3. Clinical quality PASS/FAIL lines per issuer are still required before corpus sealing.'
Write-Host "Clone kept for inspection: $CloneDirectory"
