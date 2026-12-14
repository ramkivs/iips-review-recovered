<#
.SYNOPSIS
  W12 / A13 — SEAL a W12 evidence package with a manifest and SHA-256 digests.
  READS FILES. MAKES NO MARKET-DATA REQUEST. SPENDS NOTHING.

.DESCRIPTION
  Run from anywhere; it only reads input files and writes a sealed package.

    powershell -ExecutionPolicy Bypass -File .\31-W12-A13-SEAL-EVIDENCE.ps1 `
      -OutDir  "G:\IIPS-Evidence\W12\A13-20261214" `
      -Files   "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
      -Include "G:\IIPS-Evidence\W12\A12-20261214"

  -Include takes a DIRECTORY and pulls the W12 evidence files it recognises, or can be given
  explicit file paths separated by commas. It is a distinct name from -Files on purpose.

  WHY -Files NO LONGER EXISTS AS A PARAMETER THE CALLER MUST SPELL OUT TWICE
    The first version required `-Files a -Files b`. PowerShell rejects that outright:
      "Cannot bind parameter because parameter 'Files' is specified more than once.
       To provide multiple values ... use the array syntax."
    A parameter that cannot be used the way its own help documents it is a defect in the
    script, not in the caller. Two ways to use it is also one way too many: -Files (explicit
    list) and -Include (directory scan) now do different jobs, and neither is ambiguous.

  WHAT A13 ACTUALLY NEEDS
    "Published W12 evidence package — publication: sealed, hash-verified." The requirement is
    that the package is (a) complete, (b) reproduced anywhere from its own bytes, and (c)
    verifiable without trusting whoever built it. So this produces:

      MANIFEST.json   per-file size, SHA-256, and the package root digest
      MANIFEST.txt    the same, human-readable
      README.md       what this package is, what it does NOT claim, and how to verify it
      bagit.txt       the BagIt marker so any generic tooling recognises the layout

    The root digest is computed over the SORTED "path sha256" lines, so the package digest
    does not depend on enumeration order or on filesystem timestamps.

  WHAT IT REFUSES
    - a file listed twice (ambiguous which copy is authoritative)
    - an empty file set
    - any input path that is not a regular file
    It does NOT silently skip a missing file; a missing input is a failed seal, not a warning.

  VERIFICATION
    The script also writes VERIFY.ps1 into the package. Run it later, anywhere, to recompute
    every digest and report PASS/FAIL. A sealed package nobody can check is not sealed.

  EXIT  0 = sealed   1 = refused   2 = bad arguments
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$OutDir,

  # Explicit file paths. Accepts an array; pass commas, not a repeated parameter name.
  [string[]]$Files = @(),

  # A directory (or several) to scan for the W12 evidence files this script knows how to
  # identify. Use this instead of listing paths by hand.
  [string[]]$Include = @(),

  # Additional patterns for -Include. The defaults cover what A13 actually needs.
  # Explicit extensions. A '.*' wildcard is what made the first version refuse a valid package.
  [string[]]$IncludePattern = @(
    '*w13-report*.json',
    'A12-parameters.json',
    'A12-parameters.txt',
    '*w20-measurement*.json',
    '*w20-gate*.json'
  ),

  [ValidateNotNullOrEmpty()][string]$Title = 'W12 evidence package',
  [ValidateNotNullOrEmpty()][string]$Decision = 'A13',
  [string]$Operator = $env:USERNAME
)

$ErrorActionPreference = 'Stop'
# Explicit InvariantCulture. An explicit format string still uses the CURRENT CULTURE's
# calendar, so a host running a Buddhist or Japanese-calendar locale renders a different
# YEAR for the same instant. A timestamp that changes with the operator's locale is not a
# timestamp; this is the same defect class as the dd-mm/mm-dd ambiguity fixed in 33.
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W12 / A13 - SEAL EVIDENCE PACKAGE'
Write-Host ' Reads files. No market-data request. Nothing spent.'
Write-Host '====================================================================='

# FOLD -Include INTO -Files before anything is validated, so there is ONE list and one
# refusal path. A directory that matches nothing is refused rather than contributing zero
# files silently, because a seal over a silently-empty set is the failure mode that matters.
$Files = @($Files)

if ($Include.Count -gt 0) {
  Write-Host ''
  Write-Host '0. Resolving -Include'
  foreach ($dir in $Include) {
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
      Write-Host "REFUSING: -Include is not a directory: $dir"; exit 2
    }
    $matched = @()
    foreach ($pat in $IncludePattern) {
      $hits = @(Get-ChildItem -LiteralPath $dir -Filter $pat -File -ErrorAction SilentlyContinue |
                Sort-Object Name)
      # AMBIGUITY IS REFUSED, NOT RESOLVED.
      #
      # The evidence tree holds one report per round, all matching *w13-report*.json. Picking
      # one - by newest, by sort order, by anything - would silently seal a DIFFERENT capture
      # than the one the record cites, and the manifest would still verify perfectly. A
      # hash-verified package around the wrong evidence is the worst outcome available here,
      # so more than one hit for a single pattern is a refusal with the candidates named.
      # AMBIGUITY IS ABOUT CAPTURES, NOT FILES.
      #
      # The first version refused whenever a pattern matched more than one FILE. That fired on
      # 'A12-parameters.*' matching A12-parameters.json AND A12-parameters.txt - two
      # representations of ONE piece of evidence, which is exactly what DUV-13 requires (both
      # weights published, both labelled). Refusing that was the guard being wrong, not the
      # evidence being ambiguous.
      #
      # What actually matters is whether a pattern can select between DIFFERENT captures, so the
      # test is on distinct file-name STEMS. w13-report-<a>.json and w13-report-<b>.json are two
      # runs and must be refused; A12-parameters.json and .txt are one finding in two formats and
      # are both wanted.
      $stems = @($hits | ForEach-Object { [System.IO.Path]::GetFileNameWithoutExtension($_.Name) } | Sort-Object -Unique)
      if ($stems.Count -gt 1) {
        Write-Host "REFUSING: '$pat' selects $($stems.Count) different captures in $dir. Which is authoritative?"
        foreach ($h in $hits) { Write-Host ("   ? {0}" -f $h.Name) }
        Write-Host '  These differ in more than file extension, so one of them is not this evidence.'
        Write-Host '  Re-run with -Files and the exact paths you mean, comma-separated:'
        Write-Host ('  -Files "{0}"' -f (($hits | ForEach-Object { $_.FullName }) -join '","'))
        exit 1
      }
      $matched += $hits
    }
    $matched = @($matched | Sort-Object FullName -Unique)
    if ($matched.Count -eq 0) {
      Write-Host "REFUSING: $dir matched none of: $($IncludePattern -join ', ')"
      Write-Host '  Sealing an empty set would produce a package that verifies but contains nothing.'
      exit 1
    }
    foreach ($m in $matched) { Write-Host ("   + {0}" -f $m.Name); $Files += $m.FullName }
  }
  Write-Host ("   resolved {0} file(s)" -f $Files.Count)
}

if ($Files.Count -eq 0) {
  Write-Host 'REFUSING: no files supplied. Pass -Files <paths> or -Include <directory>.'
  exit 2
}

# --- validate EVERY input before writing anything ----------------------------------------
$missing = @()
foreach ($f in $Files) { if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { $missing += $f } }
if ($missing.Count -gt 0) {
  Write-Host 'REFUSING: these inputs do not exist. A seal over a partial set is worse than no seal:'
  foreach ($m in $missing) { Write-Host "   $m" }
  exit 1
}

$names = @($Files | ForEach-Object { Split-Path -Leaf $_ })
$dupes = @($names | Group-Object | Where-Object { $_.Count -gt 1 } | ForEach-Object { $_.Name })
if ($dupes.Count -gt 0) {
  Write-Host 'REFUSING: two inputs share a file name, so the package could not be unambiguous:'
  foreach ($d in $dupes) { Write-Host "   $d" }
  exit 1
}

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$dataDir = Join-Path $OutDir 'data'
if (-not (Test-Path -LiteralPath $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }

# --- copy payload, compute digests --------------------------------------------------------
$entries = @()
Write-Host ''
Write-Host '1. Payload'
foreach ($f in $Files) {
  $resolved = (Resolve-Path -LiteralPath $f).Path
  $name = Split-Path -Leaf $resolved
  $dest = Join-Path $dataDir $name
  Copy-Item -LiteralPath $resolved -Destination $dest -Force
  $hash = (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash.ToLowerInvariant()
  $size = (Get-Item -LiteralPath $dest).Length
  $entries += [pscustomobject]@{ path = "data/$name"; sha256 = $hash; bytes = $size; source = $resolved }
  Write-Host ("   {0,-40} {1,10} bytes  {2}" -f $name, $size, $hash.Substring(0, 16))
}

# --- root digest over sorted "path sha256" lines ------------------------------------------
$sortedLines = @($entries | ForEach-Object { "$($_.path) $($_.sha256)" } | Sort-Object)
$joined = ($sortedLines -join "`n") + "`n"
$rootInput = Join-Path $OutDir '.root-input'
# EXPLICIT no-BOM UTF-8. `Set-Content -Encoding UTF8` emits a BOM on Windows PowerShell 5.1 but
# not on PowerShell 7, which would make the SAME package produce DIFFERENT root digests on the
# two hosts. A seal that depends on the verifier's PowerShell version is not a seal.
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($rootInput, $joined, $utf8NoBom)
$rootSha = (Get-FileHash -LiteralPath $rootInput -Algorithm SHA256).Hash.ToLowerInvariant()
Remove-Item -LiteralPath $rootInput -Force

$manifest = [pscustomobject]@{
  package         = $Title
  decision        = $Decision
  sealedAtUtc     = $stamp
  operator        = $Operator
  fileCount       = $entries.Count
  totalBytes      = ($entries | Measure-Object -Property bytes -Sum).Sum
  rootDigest      = $rootSha
  rootDigestBasis = 'SHA-256 over the newline-joined, lexicographically sorted lines "<path> <sha256>", each line newline-terminated'
  files           = $entries
  claims          = @(
    'Every listed file was present at seal time and is reproduced byte-identically from data/.',
    'The root digest is independent of enumeration order and of filesystem timestamps.'
  )
  doesNotClaim    = @(
    'That the underlying measurement is correct - see the source report and doc 21 for caveats.',
    'That observations are live-qualified: they carry SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED.',
    'Acceptance. Acceptance is an owner act (DUV-9); a sealed package is not acceptance.',
    'That W20 is satisfied. W20 remains BLOCKED while unknownInE > 0.'
  )
}
$manifestJson = Join-Path $OutDir 'MANIFEST.json'
$manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestJson -Encoding UTF8

# --- bagit marker -------------------------------------------------------------------------
$bagit = @(
  'BagIt-Version: 1.0',
  'Tag-File-Character-Encoding: UTF-8',
  '',
  '# Payload-Oxum is "<bytes>.<file count>"',
  ("Payload-Oxum: {0}.{1}" -f $manifest.totalBytes, $manifest.fileCount)
)
Set-Content -LiteralPath (Join-Path $OutDir 'bagit.txt') -Value ($bagit -join "`r`n") -Encoding UTF8

# --- human-readable manifest --------------------------------------------------------------
$txt = @()
$txt += "PACKAGE : $Title"
$txt += "DECISION: $Decision"
$txt += "SEALED  : $stamp"
$txt += "OPERATOR: $Operator"
$txt += "ROOT    : $rootSha"
$txt += ''
$txt += 'FILES'
foreach ($e in $entries) { $txt += ("  {0}  {1,10}  {2}" -f $e.sha256, $e.bytes, $e.path) }
$txt += ''
$txt += 'ROOT DIGEST BASIS'
$txt += '  SHA-256 over newline-joined, lexicographically sorted "<path> <sha256>" lines.'
$txt += ''
$txt += 'DOES NOT CLAIM'
foreach ($c in $manifest.doesNotClaim) { $txt += "  - $c" }
Set-Content -LiteralPath (Join-Path $OutDir 'MANIFEST.txt') -Value ($txt -join "`r`n") -Encoding UTF8

# --- README -------------------------------------------------------------------------------
$readme = @()
$readme += "# $Title"
$readme += ''
$readme += "Sealed **$stamp** for decision **$Decision**."
$readme += ''
$readme += "Root digest: ``$rootSha``"
$readme += ''
$readme += '## What this package is'
$readme += ''
$readme += ('A sealed set of ' + $entries.Count + ' files with a manifest and SHA-256 digests. Every file')
$readme += 'appears under `data/` byte-identically to its source.'
$readme += ''
$readme += '## Verify it'
$readme += ''
$readme += '```powershell'
$readme += 'powershell -ExecutionPolicy Bypass -File .\VERIFY.ps1'
$readme += '```'
$readme += ''
$readme += 'Recomputes every digest and the root digest. Exits 0 on PASS, 1 on any mismatch.'
$readme += ''
$readme += '## What this package does NOT claim'
$readme += ''
foreach ($c in $manifest.doesNotClaim) { $readme += "- $c" }
Set-Content -LiteralPath (Join-Path $OutDir 'README.md') -Value ($readme -join "`r`n") -Encoding UTF8

# --- VERIFY.ps1 ---------------------------------------------------------------------------
$verify = @'
<#
  Recompute this package's digests. Reads only files inside the package.
  EXIT 0 = PASS   1 = MISMATCH or missing file
#>
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$mf = Join-Path $here 'MANIFEST.json'
if (-not (Test-Path -LiteralPath $mf)) { Write-Host 'FAIL: MANIFEST.json missing'; exit 1 }
$m = Get-Content -LiteralPath $mf -Raw | ConvertFrom-Json

$bad = 0
foreach ($e in $m.files) {
  $p = Join-Path $here ($e.path -replace '/', '\')
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { Write-Host "MISSING $($e.path)"; $bad++; continue }
  $h = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($h -ne $e.sha256) { Write-Host "MISMATCH $($e.path)"; Write-Host "  expected $($e.sha256)"; Write-Host "  actual   $h"; $bad++ }
  else { Write-Host "OK       $($e.path)" }
}

$lines = @($m.files | ForEach-Object { "$($_.path) $($_.sha256)" } | Sort-Object)
$joined = ($lines -join "`n") + "`n"
$tmp = Join-Path $here '.root-check'
# Must match the sealer byte-for-byte: explicit no-BOM UTF-8, independent of PS version.
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($tmp, $joined, $utf8NoBom)
$root = (Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash.ToLowerInvariant()
Remove-Item -LiteralPath $tmp -Force

if ($root -ne $m.rootDigest) {
  Write-Host "ROOT MISMATCH"
  Write-Host "  expected $($m.rootDigest)"
  Write-Host "  actual   $root"
  $bad++
} else { Write-Host "ROOT OK  $root" }

if ($bad -gt 0) { Write-Host "`nVERIFY: FAIL ($bad problem(s))"; exit 1 }
Write-Host "`nVERIFY: PASS"
exit 0
'@
Set-Content -LiteralPath (Join-Path $OutDir 'VERIFY.ps1') -Value $verify -Encoding UTF8

Write-Host ''
Write-Host '2. Seal'
Write-Host ("   files     : {0}" -f $entries.Count)
Write-Host ("   total     : {0} bytes" -f $manifest.totalBytes)
Write-Host ("   root digest: {0}" -f $rootSha)
Write-Host ''
Write-Host '====================================================================='
Write-Host ' A13 SEALED'
Write-Host ("   {0}" -f $OutDir)
Write-Host '   Verify later with: VERIFY.ps1 inside the package.'
Write-Host '   NOTE: this is a sealed package, NOT acceptance. That is an owner act.'
Write-Host '====================================================================='
exit 0
