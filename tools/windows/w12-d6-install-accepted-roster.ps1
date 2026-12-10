<#
.SYNOPSIS
  W12 D6 — install the accepted Order-12 governed roster (replace-all), preserving the ASK Automotive BSE listing.

.DESCRIPTION
  Runs on the Windows host that holds the governed data root. Arena cannot execute this: it needs the local
  filesystem, and D6 is the owner's authorised runtime installation act.

  WHAT IT INSTALLS. The accepted W12 Order-12 roster (IPD Order-8 handoff at `d3ed592e…`, PORTFOLIO_SUBSET,
  65 issuers / 65 securities / 65 NSE listings), composed — before publication — with the separately accepted
  ASK Automotive BSE listing `IN:BSE:544022:B:EQUITY` (effective 2023-11-15). The composition is performed by the
  repository's own one-time correction script, from the ACCEPTED bytes, not from whatever is currently installed.
  The accepted source is never modified.

  WHY THE COMPOSITION IS NOT OPTIONAL. The accepted source excludes BSE by export contract
  (IPD `BSE_LISTINGS_NOT_EXPORTED`, `bse.exported = 0`), not because a BSE listing is invalid. IRR's own registry
  accepts BSE series `A`/`B`/`EQ` (W04 D4-c), and the ASK BSE listing is separately accepted evidence (IPD
  `W12-ASKAUTOLTD-BSE-LISTING-DATE-ACCEPTANCE-2026-12-07` v1.1, BSE Notice 20231113-37). A plain replace-all of the
  bare handoff would therefore SILENTLY DISCARD an accepted listing. Installing the composition keeps both
  acceptances true and changes nothing else.

  MODES.
    (default)      inspect target -> back it up -> compose -> preflight. Writes NOTHING to the governed directory.
    -Execute       the above, then publish (replace-all) with the CLI's own staged swap + rollback, then verify.
    -Rollback      restore the three files from -BackupDir and verify-only.
    -VerifyOnly    re-read the installed set and verify it; writes nothing.

  WHAT IT NEVER DOES. No git command of any kind (no fetch, pull, checkout, reset). No network. No writes outside
  the governed identity directory, the work directory and the paths printed. Nothing is repaired, defaulted or
  invented: every mismatch stops the run.

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w12-d6-install-accepted-roster.ps1
  # preflight only: inspects, backs up, composes, and reports what WOULD change

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w12-d6-install-accepted-roster.ps1 -Execute
  # performs the replace-all installation and verifies it

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w12-d6-install-accepted-roster.ps1 -Rollback -BackupDir C:\iips-data\d6-work\backup-20261207-181500
#>
[CmdletBinding()]
param(
  [string] $IrrRoot  = 'C:\iips-review-recovered',
  # The IPD checkout lives on the H: volume. This default previously read C:\iips-production-market-data,
  # a path that does not exist on this host; it could only ever STOP at step 0 with "required path missing",
  # so correcting it changes no successful behaviour. Matches the other host tools
  # (tools\windows\snapshot-to-live\00-preflight.ps1 and capture-w11-observation.ps1).
  [string] $IpdRoot  = 'H:\IIPS\iips-production-market-data',
  [string] $DataRoot = 'C:\iips-data',
  [string] $WorkRoot = 'C:\iips-data\d6-work',
  [switch] $Execute,
  [switch] $VerifyOnly,
  [switch] $Rollback,
  [string] $BackupDir = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$env:TSX_DISABLE_CACHE = '1'

# ---------------------------------------------------------------- pins (from the accepted records; do not edit)
$AcceptedPins = @{
  'eligible-roster.json'   = '2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b'
  'listing-map.json'       = '5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2'
  'corporate-actions.json' = 'd6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd'
}
# Re-pinned 2026-12-10 for the ASKAUTOLTD symbol-variant correction: the composed ASK BSE listing now
# also declares `symbolVariants: ["ASKAUTOLTD"]`, so only the listing-map pin moves. The roster and the
# corporate-action bytes are unchanged from the previous pin, which is the point — see
# docs/integration/W06-1-OF-65-SYMBOL-VARIANT-CORRECTION-2026-12-10.md.
$ComposedPins = @{
  'eligible-roster.json'   = '2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b'
  'listing-map.json'       = '82e15193e1a03581d14147629bf23adf77652761e4419e351c83f599a5bd29be'
  'corporate-actions.json' = 'd6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd'
}
# The published digests are the provisioner's own output for this source leaf and are what the preflight
# in step 4 is checked against. Only listing-map.json moves; the roster and corporate-action digests are
# identical to the pre-correction values.
$PublishedPins = @{
  'eligible-roster.json'   = 'e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310'
  'listing-map.json'       = 'd387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b'
  'corporate-actions.json' = '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
}
$Files = @('eligible-roster.json', 'listing-map.json', 'corporate-actions.json')
$ComposedLeaf = 'w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing'

$Platform    = Join-Path $IrrRoot 'iips-platform'
$Target      = Join-Path $DataRoot 'investment\identity'
$IpdBundle   = Join-Path $IpdRoot 'evidence\integration\w12-order8-identity-handoff-2026-12-06\identity'
$Stamp       = Get-Date -Format 'yyyyMMdd-HHmmss'
$Evidence    = Join-Path $WorkRoot ('d6-' + $Stamp)
$AcceptedDir = Join-Path $WorkRoot ('accepted-' + $Stamp)
$ComposedDir = Join-Path $WorkRoot $ComposedLeaf

function Stop-D6([string] $Message) {
  Write-Host ''
  Write-Host "STOP: $Message" -ForegroundColor Red
  throw $Message
}
function Write-Step([string] $Text) {
  Write-Host ''
  Write-Host ('=== ' + $Text) -ForegroundColor Cyan
}
function Get-FileSha([string] $Path) {
  if (-not (Test-Path -LiteralPath $Path)) { Stop-D6 "file missing: $Path" }
  (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLower()
}
function Assert-Sha([string] $Path, [string] $Expected, [string] $Label) {
  $actual = Get-FileSha $Path
  if ($actual -ne $Expected) {
    Stop-D6 ("$Label digest mismatch`n  file     $Path`n  expected $Expected`n  actual   $actual")
  }
  Write-Host ('  OK  ' + $Label.PadRight(22) + ' ' + $actual)
}
function Assert-DirPins([string] $Dir, $Pins, [string] $Label) {
  foreach ($name in $Files) {
    Assert-Sha (Join-Path $Dir $name) $Pins[$name] ($Label + '/' + $name)
  }
}
function Invoke-Cli([string] $ArgumentLine) {
  Write-Host ('  > npx tsx ' + $ArgumentLine)
  $code = 1
  Push-Location $Platform
  try {
    Invoke-Expression ('npx tsx ' + $ArgumentLine)
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  if ($code -ne 0) { Stop-D6 "the CLI exited with code $code; nothing further was attempted" }
}

New-Item -ItemType Directory -Force -Path $WorkRoot | Out-Null
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null

Write-Host '=============================================================='
Write-Host ' W12 D6 - governed identity installation (replace-all)'
Write-Host '=============================================================='
Write-Host ("  IRR root    {0}" -f $IrrRoot)
Write-Host ("  IPD root    {0}" -f $IpdRoot)
Write-Host ("  data root   {0}" -f $DataRoot)
Write-Host ("  target      {0}" -f $Target)
Write-Host ("  evidence    {0}" -f $Evidence)
if ($Execute)    { Write-Host '  mode        EXECUTE (publishes)' -ForegroundColor Yellow }
elseif ($Rollback){ Write-Host '  mode        ROLLBACK' -ForegroundColor Yellow }
elseif ($VerifyOnly){ Write-Host '  mode        VERIFY ONLY' }
else             { Write-Host '  mode        PREFLIGHT ONLY (writes nothing to the governed directory)' }

# ---------------------------------------------------------------- verify-only mode
if ($VerifyOnly) {
  Write-Step 'Verify only - re-read the installed set (writes nothing)'
  if (-not (Test-Path -LiteralPath $Target)) { Stop-D6 "the target does not exist: $Target" }
  $verifyArgs = 'src/investment/cli/provision-identity.ts --verify-only --data-root "' + $DataRoot + '" --report "' + (Join-Path $Evidence '05-verify-only.json') + '"'
  Invoke-Cli $verifyArgs
  $semanticArgs = 'scripts/verify-w12-d6-install.ts --identity-dir "' + $Target + '" --json "' + (Join-Path $Evidence '06-semantic-verification.json') + '"'
  Invoke-Cli $semanticArgs
  Write-Host ''
  Write-Host ('Evidence: ' + $Evidence)
  return
}

# ---------------------------------------------------------------- rollback mode
if ($Rollback) {
  Write-Step 'Rollback - restore the pre-install bytes'
  if ($BackupDir -eq '' -or -not (Test-Path -LiteralPath $BackupDir)) {
    Write-Host '  available backups:'
    Get-ChildItem -Path $WorkRoot -Directory -Filter 'backup-*' -ErrorAction SilentlyContinue | ForEach-Object { Write-Host ('    ' + $_.FullName) }
    Stop-D6 '-Rollback needs -BackupDir pointing at one of the backup directories listed above'
  }
  $sumsPath = Join-Path $BackupDir 'SHA256SUMS.txt'
  if (-not (Test-Path -LiteralPath $sumsPath)) { Stop-D6 "the backup has no SHA256SUMS.txt: $BackupDir" }
  $expected = @{}
  foreach ($line in Get-Content -LiteralPath $sumsPath) {
    if ($line.Trim() -eq '') { continue }
    $parts = $line -split '\s+', 2
    $expected[$parts[1].Trim()] = $parts[0].Trim()
  }
  if ($expected.Count -eq 0) {
    Write-Host '  the backup records that no pre-existing set existed (first installation)'
    foreach ($name in $Files) {
      $path = Join-Path $Target $name
      if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    Write-Host '  the three installed files were removed; the target is as it was before D6'
    return
  }
  foreach ($name in $Files) {
    Assert-Sha (Join-Path $BackupDir $name) $expected[$name] ('backup/' + $name)
  }
  New-Item -ItemType Directory -Force -Path $Target | Out-Null
  foreach ($name in $Files) {
    Copy-Item -LiteralPath (Join-Path $BackupDir $name) -Destination (Join-Path $Target $name) -Force
  }
  Write-Host '  restored; verifying the restored bytes'
  foreach ($name in $Files) {
    Assert-Sha (Join-Path $Target $name) $expected[$name] ('restored/' + $name)
  }
  Invoke-Cli ('src/investment/cli/provision-identity.ts --verify-only --data-root "' + $DataRoot + '" --report "' + (Join-Path $Evidence '97-rollback-verify-only.json') + '"')
  Write-Host ''
  Write-Host 'ROLLBACK COMPLETE - the target holds the pre-install bytes again.' -ForegroundColor Green
  return
}

# ---------------------------------------------------------------- 0. preconditions
Write-Step '0. Preconditions (nothing is written to the governed directory in this step)'
foreach ($p in @($IrrRoot, $IpdRoot, $DataRoot, $Platform, $IpdBundle)) {
  if (-not (Test-Path -LiteralPath $p)) { Stop-D6 "required path missing: $p" }
  Write-Host ('  OK  ' + $p)
}
foreach ($s in @('scripts\prepare-ask-bse-correction.ts', 'scripts\verify-w12-d6-install.ts', 'src\investment\cli\provision-identity.ts')) {
  $full = Join-Path $Platform $s
  if (-not (Test-Path -LiteralPath $full)) { Stop-D6 "repository script missing (is the IRR checkout at or after 6bc955df? update it yourself, outside this script): $full" }
  Write-Host ('  OK  ' + $s)
}
$nodeVersion = (& node --version)
if ($LASTEXITCODE -ne 0) { Stop-D6 'node is not on PATH' }
Write-Host ('  OK  node ' + $nodeVersion)

# The symbol-variant correction must be present in the tree this script DRIVES. Every CLI below runs from
# $Platform, so a $IrrRoot that predates the correction silently composes the OLD listing map
# (67b9c1d4...) no matter what was regenerated elsewhere. Checked here, before anything is composed, so
# the failure names the cause instead of surfacing later as an opaque pin mismatch.
$prepareScript = Join-Path $Platform 'scripts\prepare-ask-bse-correction.ts'
$prepareText = Get-Content -LiteralPath $prepareScript -Raw
if ($prepareText -notmatch 'symbolVariants') {
  Stop-D6 ("the prepare script in $Platform predates the ASKAUTOLTD symbol-variant correction " +
    '(no `symbolVariants` declaration). That tree composes the old listing map 67b9c1d4..., not ' +
    '82e15193.... Point -IrrRoot at the corrected checkout (or cherry-pick 5a2b254f3afde3a5f631fa779ee6bb27c75ac8f4 into it).')
}
Write-Host '  OK  prepare script carries the ASKAUTOLTD symbol-variant declaration'

# The composition writes into $ComposedDir but only if it is empty: the prepare script refuses when
# IN:BSE:544022:B:EQUITY is already present, so a stale leaf from an earlier run is never "updated" and is
# never silently reused. Remove the three files so the run always composes from the accepted bytes.
if (Test-Path -LiteralPath $ComposedDir) {
  foreach ($name in $Files) {
    $stale = Join-Path $ComposedDir $name
    if (Test-Path -LiteralPath $stale) {
      Write-Host ('  clearing stale composed file: ' + $stale)
      Remove-Item -LiteralPath $stale -Force
    }
  }
}
Write-Host ('  OK  composed source leaf will be built fresh: ' + $ComposedDir)

# ---------------------------------------------------------------- 1. inspect the current target
Write-Step '1. Inspect the current target (before anything is changed)'
$before = @{ target = $Target; exists = $false; files = @(); counts = @{}; askListings = @(); sha256 = @{} }
if (Test-Path -LiteralPath $Target) {
  $before.exists = $true
  foreach ($name in $Files) {
    $path = Join-Path $Target $name
    if (Test-Path -LiteralPath $path) {
      $sha = Get-FileSha $path
      $len = (Get-Item -LiteralPath $path).Length
      $before.files += [pscustomobject]@{ fileName = $name; sha256 = $sha; bytes = $len }
      $before.sha256[$name] = $sha
      Write-Host ('  ' + $name.PadRight(24) + ' ' + ([string]$len).PadLeft(7) + ' bytes  sha256:' + $sha)
    } else {
      Write-Host ('  ' + $name.PadRight(24) + ' MISSING')
    }
  }
  $rosterPath = Join-Path $Target 'eligible-roster.json'
  $mapPath    = Join-Path $Target 'listing-map.json'
  $caPath     = Join-Path $Target 'corporate-actions.json'
  if (Test-Path -LiteralPath $rosterPath) {
    $roster = Get-Content -LiteralPath $rosterPath -Raw | ConvertFrom-Json
    $before.counts.issuers = $roster.issuers.Count
    $before.counts.securities = $roster.securities.Count
    $before.counts.statuses = (($roster.issuers | Select-Object -ExpandProperty status -Unique) -join ',')
    $before.counts.rosterLabel = $roster.rosterLabel
  }
  if (Test-Path -LiteralPath $mapPath) {
    $map = Get-Content -LiteralPath $mapPath -Raw | ConvertFrom-Json
    $before.counts.listings = $map.entries.Count
    $ask = @()
    foreach ($e in $map.entries) {
      if ($e.securityId -eq 'IN:ISIN:INE491J01022') {
        $ask += [pscustomobject]@{ listingId = $e.listingId; exchange = $e.exchange; series = $e.series; effectiveFrom = $e.effectiveFrom }
      }
    }
    $before.askListings = $ask
  }
  if (Test-Path -LiteralPath $caPath) {
    $ca = Get-Content -LiteralPath $caPath -Raw | ConvertFrom-Json
    if ($null -ne $ca.actions) { $before.counts.corporateActions = $ca.actions.Count } else { $before.counts.corporateActions = 0 }
  }
  Write-Host ''
  Write-Host ('  issuers {0}; securities {1}; listings {2}; corporate actions {3}' -f $before.counts.issuers, $before.counts.securities, $before.counts.listings, $before.counts.corporateActions)
  Write-Host ('  rosterLabel: {0}' -f $before.counts.rosterLabel)
  Write-Host ('  ASK listings: {0}' -f (($before.askListings | ForEach-Object { $_.listingId + ' [' + $_.effectiveFrom + ']' }) -join '; '))
} else {
  Write-Host '  the target does not exist: this would be a first installation'
}
$before | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $Evidence '01-target-before.json') -Encoding utf8

# ---------------------------------------------------------------- 2. backup
Write-Step '2. Back up the current target (independent copy; the CLI also keeps its own swap copy)'
$Backup = Join-Path $WorkRoot ('backup-' + $Stamp)
New-Item -ItemType Directory -Force -Path $Backup | Out-Null
if ($before.exists) {
  foreach ($name in $Files) {
    $src = Join-Path $Target $name
    if (-not (Test-Path -LiteralPath $src)) { continue }
    Copy-Item -LiteralPath $src -Destination (Join-Path $Backup $name) -Force
    Assert-Sha (Join-Path $Backup $name) $before.sha256[$name] ('backup/' + $name)
  }
  $sums = @()
  foreach ($name in $Files) {
    if (-not (Test-Path -LiteralPath (Join-Path $Backup $name))) { continue }
    $sums += ((Get-FileSha (Join-Path $Backup $name)) + '  ' + $name)
  }
  $sums | Set-Content -LiteralPath (Join-Path $Backup 'SHA256SUMS.txt') -Encoding ascii
  Write-Host ('  backup written to ' + $Backup)
} else {
  'NO PRE-EXISTING SET' | Set-Content -LiteralPath (Join-Path $Backup 'SHA256SUMS.txt') -Encoding ascii
  Write-Host '  nothing to back up (no pre-existing set); a rollback would remove the three files'
}

# ---------------------------------------------------------------- 3. compose the install source
Write-Step '3. Compose the install source: ACCEPTED bytes + the accepted ASK BSE listing (nothing is installed yet)'
Write-Host '  verifying the IPD bundle is the accepted bytes'
Assert-DirPins $IpdBundle $AcceptedPins 'accepted'

New-Item -ItemType Directory -Force -Path $AcceptedDir | Out-Null
foreach ($name in $Files) {
  Copy-Item -LiteralPath (Join-Path $IpdBundle $name) -Destination (Join-Path $AcceptedDir $name) -Force
}
Assert-DirPins $AcceptedDir $AcceptedPins 'copied'

Write-Host ('  composing from the ACCEPTED bytes: ' + $AcceptedDir)
Write-Host '  running the one-time correction (appends exactly one listing entry)'
$correctionArgs = 'scripts/prepare-ask-bse-correction.ts --published "' + $AcceptedDir + '" --out "' + $ComposedDir + '"'
Invoke-Cli $correctionArgs
Assert-DirPins $ComposedDir $ComposedPins 'composed'

$composedMap = Get-Content -LiteralPath (Join-Path $ComposedDir 'listing-map.json') -Raw | ConvertFrom-Json
if ($composedMap.entries.Count -ne 66) { Stop-D6 ("the composed listing map holds " + $composedMap.entries.Count + ' listings; 66 were expected (65 NSE + ASK BSE)') }
$bse = @($composedMap.entries | Where-Object { $_.listingId -eq 'IN:BSE:544022:B:EQUITY' })
if ($bse.Count -ne 1) { Stop-D6 'the composed set does not carry exactly one IN:BSE:544022:B:EQUITY entry' }
# The W06 1-of-65 correction: the BSE scrip listing must declare the broker's NSE trading symbol as a
# symbol variant, or an observation carrying exchange BSE + symbol ASKAUTOLTD is refused on spelling.
if ($bse[0].symbol -ne '544022') { Stop-D6 ('the ASK BSE listing symbol is ' + $bse[0].symbol + '; the governed scrip code 544022 must not be rewritten') }
$askVariants = @($bse[0].symbolVariants)
if (($askVariants.Count -ne 1) -or ($askVariants[0] -ne 'ASKAUTOLTD')) {
  Stop-D6 ('the ASK BSE listing must declare exactly symbolVariants ["ASKAUTOLTD"]; found ' + ($askVariants | ConvertTo-Json -Compress))
}
Write-Host '  OK  composed set: 65 issuers / 65 securities / 66 listings, ASK BSE listing present with the ASKAUTOLTD symbol variant'

# ---------------------------------------------------------------- 4. preflight
Write-Step '4. Preflight (writes nothing to the governed directory)'
$preflightArgs = 'src/investment/cli/provision-identity.ts --preflight --source "' + $ComposedDir + '" --data-root "' + $DataRoot + '" --report "' + (Join-Path $Evidence '03-preflight.json') + '"'
Invoke-Cli $preflightArgs
$preflight = Get-Content -LiteralPath (Join-Path $Evidence '03-preflight.json') -Raw | ConvertFrom-Json
if (@($preflight.refusals).Count -ne 0) { Stop-D6 ('the preflight refused: ' + ($preflight.refusals | ConvertTo-Json -Depth 6)) }
# The counts live under merge.counts (the flat merge.issuers this once read does not exist). Reading a
# missing property under Set-StrictMode -Version Latest throws a PropertyNotFoundException, which is an
# uncaught terminating error: the run died HERE, immediately after the preflight printed PASS, with no
# "STOP:" line and no decision ever made about the candidate. Nothing was published.
$mergeCounts = $preflight.merge.counts
if ($null -eq $mergeCounts) {
  Stop-D6 ('the preflight report carries no merge.counts; cannot check the merged candidate shape: ' + ($preflight.merge | ConvertTo-Json -Depth 6))
}
if ($mergeCounts.issuers -ne 65 -or $mergeCounts.securities -ne 65 -or $mergeCounts.listings -ne 66) {
  Stop-D6 ('the merged candidate is not 65/65/66: ' + ($mergeCounts | ConvertTo-Json -Depth 6))
}
foreach ($file in @($preflight.plan.files)) {
  $expected = $PublishedPins[$file.fileName]
  if ($file.candidateSha256 -ne $expected) {
    Stop-D6 ("candidate digest for " + $file.fileName + " is " + $file.candidateSha256 + '; expected ' + $expected)
  }
  Write-Host ('  OK  candidate ' + $file.fileName.PadRight(24) + ' ' + $file.action.PadRight(9) + ' ' + $file.candidateSha256)
}
Write-Host ('  the published set would change: ' + [string]$preflight.plan.wouldChange)

if (-not $Execute) {
  Write-Host ''
  Write-Host 'PREFLIGHT ONLY - the governed directory was NOT modified.' -ForegroundColor Yellow
  Write-Host 'Review the evidence above, then re-run with -Execute to publish.'
  Write-Host ('Evidence: ' + $Evidence)
  return
}

# ---------------------------------------------------------------- 5. execute
Write-Step '5. EXECUTE - replace-all publication (staged swap; the CLI restores the previous set on any failure)'
$executeArgs = 'src/investment/cli/provision-identity.ts --execute --probe --source "' + $ComposedDir + '" --data-root "' + $DataRoot + '" --report "' + (Join-Path $Evidence '04-execute.json') + '"'
Invoke-Cli $executeArgs
$executed = Get-Content -LiteralPath (Join-Path $Evidence '04-execute.json') -Raw | ConvertFrom-Json
if ($executed.publication.published -ne $true) { Stop-D6 'the publication did not report published: true' }
if ($executed.publication.rolledBack -eq $true) { Stop-D6 'the publication rolled itself back; the target holds the previous set' }
foreach ($file in @($executed.publication.files)) {
  $expected = $PublishedPins[$file.fileName]
  if ($file.sha256 -ne $expected) { Stop-D6 ("published " + $file.fileName + " is " + $file.sha256 + '; expected ' + $expected) }
  Write-Host ('  OK  published ' + $file.fileName.PadRight(24) + ' ' + $file.sha256)
}

# ---------------------------------------------------------------- 6. verify
Write-Step '6. Post-install verification'
foreach ($name in $Files) {
  Assert-Sha (Join-Path $Target $name) $PublishedPins[$name] ('installed/' + $name)
}

# ---------------------------------------------------------------- 7. verify-only + semantics
Write-Step '7. verify-only (re-read from disk) and semantic verification'
$verifyArgs = 'src/investment/cli/provision-identity.ts --verify-only --data-root "' + $DataRoot + '" --report "' + (Join-Path $Evidence '05-verify-only.json') + '"'
Invoke-Cli $verifyArgs
$semanticArgs = 'scripts/verify-w12-d6-install.ts --identity-dir "' + $Target + '" --json "' + (Join-Path $Evidence '06-semantic-verification.json') + '"'
Invoke-Cli $semanticArgs

# ---------------------------------------------------------------- 8. evidence index
Write-Step '8. Evidence index'
$index = @()
foreach ($f in (Get-ChildItem -LiteralPath $Evidence -File | Sort-Object Name)) {
  $index += ((Get-FileSha $f.FullName) + '  ' + $f.Name)
}
$index | Set-Content -LiteralPath (Join-Path $Evidence 'SHA256SUMS.txt') -Encoding ascii
foreach ($line in $index) { Write-Host ('  ' + $line) }

Write-Host ''
Write-Host 'D6 EXECUTED AND VERIFIED ON THIS HOST.' -ForegroundColor Green
Write-Host 'This printout is not the evidence: supply the files below with the SHA256SUMS.txt.' -ForegroundColor Yellow
Write-Host ('  ' + $Evidence)
Write-Host ('  backup used for rollback: ' + $Backup)
Write-Host ''
Write-Host 'Rollback, if needed:'
Write-Host ('  powershell.exe -NoExit -ExecutionPolicy Bypass -File ' + $PSCommandPath + ' -Rollback -BackupDir "' + $Backup + '"')
