# Windows PowerShell 5.1 / PowerShell 7. Requires Git and an authenticated GitHub connection.
# Pushes ONLY to the existing Arena session branch in a fresh clone. No force push.
# Example:
# .\push-consumer-supplemental-filings.ps1 -ExtractRoot 'G:\consumer-pdf-extracts'
# ExtractRoot must contain ONLY the intended text, table JSON, and page PNG artifacts; PDFs are skipped.
# Omit -ExtractRoot to transfer the four verified PDFs only.
[CmdletBinding()]
param(
  [string]$PdfRoot = 'G:\consumer-pdfs',
  [string]$ExtractRoot = '',
  [string]$CloneDirectory = (Join-Path $env:TEMP ('consumer-supplemental-' + [guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$repository = 'https://github.com/ramkivs/iips-review-recovered.git'
$branch = 'arena/d1a83251-iips-review-recovered'
$destRelative = 'handoff/consumer-supplemental-filings-2026-12-13'
$frozenRelative = 'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json'
$frozenHash = 'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703'
$pdfs = @(
  @{ Name='emami-ltd-q4-fy26-results.pdf'; Size=6729891; Hash='e1e0c5ba22277a57ab4b7e91e6375b826beff9a30ba4a880f8c565d71bc39885' },
  @{ Name='ITC-Financial-Result-Q2-FY2027-cfs.pdf'; Size=496832; Hash='49a01cd447bba1a5c3c19b966e18510c9433cdd5af5c3938557f161acff994aa' },
  @{ Name='GCPL_Annual_and_Integrated_Report_2023_24.pdf'; Size=8507665; Hash='7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674' },
  @{ Name='GCPL_Annual_and_Integrated_Report_2024_25_63fd0640e3.pdf'; Size=18410229; Hash='70b1e1c718091f8be4ad084c637938fe7d89356e847e55021217819b0a939dfa' }
)
function Invoke-Git {
  param([Parameter(ValueFromRemainingArguments=$true)][string[]]$GitArgs)
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) { throw "Git failed (exit $LASTEXITCODE): git $($GitArgs -join ' ')" }
}
function Sha([string]$Path) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is not available in PATH.' }
  if (Test-Path -LiteralPath $CloneDirectory) { throw "Clone directory already exists: $CloneDirectory" }
  $items = @()
  foreach ($pdf in $pdfs) {
    $source = Join-Path $PdfRoot $pdf.Name
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Missing PDF: $source" }
    $file = Get-Item -LiteralPath $source
    if ($file.Length -ne $pdf.Size) {
      $actualHash = Sha $source
      throw "PDF size mismatch: $source`nExpected bytes: $($pdf.Size); actual bytes: $($file.Length)`nExpected SHA-256: $($pdf.Hash)`nActual SHA-256:   $actualHash"
    }
    $hash = Sha $source
    if ($hash -ne $pdf.Hash) { throw "PDF SHA-256 mismatch: $source`nExpected: $($pdf.Hash)`nActual: $hash" }
    $items += [pscustomobject]@{ Source=$file.FullName; Relative=('pdfs/' + $pdf.Name); Size=$file.Length; Hash=$hash; Kind='PDF matched against user-provided size and hash; contents and provenance not independently verified' }
  }
  if ($ExtractRoot) {
    if (-not (Test-Path -LiteralPath $ExtractRoot -PathType Container)) { throw "Extract directory not found: $ExtractRoot" }
    $root = (Get-Item -LiteralPath $ExtractRoot).FullName.TrimEnd('\')
    if ((Get-Item -LiteralPath $root).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Extract root cannot be a link or junction.' }
    $entries = @(Get-ChildItem -LiteralPath $root -Force -Recurse)
    if (@($entries | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count -gt 0) { throw 'Extract directory contains a link or junction; remove it before retrying.' }
    $extracts = @($entries | Where-Object { -not $_.PSIsContainer })
    if ($extracts.Count -eq 0) { throw 'Extract directory contains no files.' }
    foreach ($file in $extracts) {
      if ($file.Extension.ToLowerInvariant() -eq '.pdf') {
        Write-Host "Skipping PDF in extract folder (only the four explicitly listed PDFs are transferred): $($file.FullName)"
        continue
      }
      if ($file.Extension.ToLowerInvariant() -notin @('.png','.txt','.json')) { throw "Unexpected extract file type: $($file.FullName). Use a folder containing only intended PNG, TXT and JSON artifacts (PDFs are skipped)." }
      $relative = $file.FullName.Substring($root.Length).TrimStart('\').Replace('\','/')
      $items += [pscustomobject]@{ Source=$file.FullName; Relative=('extracts/' + $relative); Size=$file.Length; Hash=(Sha $file.FullName); Kind='local extract, not independently verified' }
    }
  }
  $total = [long]0
  foreach ($item in $items) {
    if ($item.Size -ge 100000000) { throw "File exceeds GitHub's file limit: $($item.Source)" }
    $total += $item.Size
    Write-Host ("{0}  {1}  {2} bytes  {3}" -f $item.Hash, $item.Relative, $item.Size, $item.Kind)
  }
  Write-Host ("Total: {0} files, {1:N1} MiB. All repository readers can access these files on the branch." -f $items.Count, ($total / 1MB))
  Write-Host 'Review the complete file list above. Extract hashes identify transferred bytes, not independent validation or filing publication time.'
  if ((Read-Host "Type PUSH to commit these files to $branch") -cne 'PUSH') { Write-Host 'Cancelled; no clone or push.'; return }
  # Preserve repository LF bytes on Windows even when global core.autocrlf is true.
  Invoke-Git clone -c core.autocrlf=false --single-branch --branch $branch -- $repository $CloneDirectory
  $frozen = Join-Path $CloneDirectory ($frozenRelative -replace '/', '\')
  if ((Sha $frozen) -ne $frozenHash) { throw 'Frozen dataset SHA-256 mismatch in clone; stopped.' }
  $destRoot = Join-Path $CloneDirectory ($destRelative -replace '/', '\')
  if (Test-Path -LiteralPath $destRoot) { throw "Destination already exists; stopped to avoid overwriting: $destRoot" }
  foreach ($item in $items) {
    $destination = Join-Path $destRoot ($item.Relative -replace '/', '\')
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath $item.Source -Destination $destination
    if ((Sha $destination) -ne $item.Hash) { throw "Copy hash mismatch: $destination" }
  }
  $manifest = @{
    createdUtc = [DateTime]::UtcNow.ToString('o')
    status = 'Supplemental source material only; not admitted to frozen E-06, not adjudication. Publication timing and extract fidelity require independent verification.'
    files = @($items | ForEach-Object { @{ path=$_.Relative; sha256=$_.Hash; bytes=$_.Size; classification=$_.Kind } })
  }
  $json = ($manifest | ConvertTo-Json -Depth 5).Replace("`r`n", "`n").Replace("`r", "`n") + "`n"
  [IO.File]::WriteAllText((Join-Path $destRoot 'manifest.json'), $json, (New-Object System.Text.UTF8Encoding($false)))
  Invoke-Git -C $CloneDirectory add -- $destRelative
  Invoke-Git -C $CloneDirectory diff --cached --check
  Invoke-Git -C $CloneDirectory commit -m 'Stage Consumer supplemental filing evidence'
  if ((Sha $frozen) -ne $frozenHash) { throw 'Frozen dataset SHA-256 changed; push stopped.' }
  Invoke-Git -C $CloneDirectory push origin "refs/heads/${branch}:refs/heads/${branch}"
  Write-Host "Done. Pushed to $branch in $repository"
  Write-Host "Supplemental path: $destRelative"
  Write-Host "Clone retained: $CloneDirectory"
} catch {
  Write-Host ("Stopped: " + $_.Exception.Message) -ForegroundColor Red
  Write-Host "Any clone was retained for inspection: $CloneDirectory"
  exit 1
}
