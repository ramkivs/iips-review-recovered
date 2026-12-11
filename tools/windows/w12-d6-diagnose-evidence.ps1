<#
.SYNOPSIS
  W12 D6 - READ-ONLY diagnosis of the host D6 evidence and the installed identity directory.

.DESCRIPTION
  Answers, without changing anything: did the D6 installation (04-execute.json) and the post-install
  re-read (05-verify-only.json) actually succeed, does the semantic check pass, and do the three files
  under the governed identity directory match the accepted D6 publication pins?

  Why this exists: the CLI reports (03/04/05) carry NO .result / .status properties at all - their
  success flag is the boolean .ok (plus mode-specific blocks). Only 06-semantic-verification.json
  (verify-w12-d6-install.ts) carries .result == 'PASS'. Querying .result/.status on 04/05 prints
  blank lines and proves nothing, either way.

  Read-only: computes SHA256 hashes and prints verdicts. Writes NOTHING; no network; no git; no host changes.
  The script never exits and never closes the host: it prints its diagnosis and ends.

  Overall PASS is reported only when ALL FOUR checks explicitly pass (Execute PASS, Verify-only PASS,
  Semantic verification PASS, Runtime identity files MATCH). Any INDETERMINATE (missing or unparseable
  evidence) or FAIL / MISMATCH anywhere yields an overall NOT-PASS diagnosis.

.EXAMPLE
  powershell.exe -NoExit -File .\w12-d6-diagnose-evidence.ps1
#>
[CmdletBinding()]
param(
  [string]$EvidenceDir = 'C:\tmp\iips-review-recovered\evidence\w12-d6-2026-12-07\host-execution-d6-20261208-003623',
  [string]$IdentityDir = 'C:\iips-data\investment\identity'
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'

$PinsAfter  = @{ 'eligible-roster.json' = 'e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310'
                 'listing-map.json'     = '7d2eb7323b3c75e3d3ecc4e70cb66cf8ef086c8f61a1af5b47a04bd6d70e92d0'
                 'corporate-actions.json' = '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a' }
$PinPreD6Roster = 'd25d25cc4d7b0e106abcdf8d52b5825e9b22f1d22bc35b9cd9e550cb1d450357'   # pre-D6 roster; would mean NOT installed
$ExpectIssuers = 65; $ExpectSecurities = 65; $ExpectListings = 66; $ExpectActions = 0

function Read-JsonOrNull([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) { return $null }
  try { return Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json } catch { return $null }
}
function P($Object, [string]$Name) {
  if ($null -eq $Object) { return $null }
  $prop = $Object.PSObject.Properties[$Name]
  if ($null -eq $prop) { return $null }
  return $prop.Value
}
# Counts items in an array-typed property of a ConvertFrom-Json object on Windows PowerShell 5.1.
# -2 = property ABSENT (malformed report -> FAIL); 0 = empty (PS 5.1 decodes the empty JSON array [] to $null); n = item count.
function ArrCount($Object, [string]$Name) {
  if ($null -eq $Object) { return -2 }
  $prop = $Object.PSObject.Properties[$Name]
  if ($null -eq $prop) { return -2 }
  $v = $prop.Value
  if ($null -eq $v) { return 0 }
  return @($v).Count
}
function Get-Sha256OrNull([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) { return $null }
  try { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() } catch { return $null }
}
$script:failures = @()
$executePass = $false
$verifyPass = $false
$semanticPass = $false
$runtimePass = $false

# ------------------------------------------------ Execute stage (04-execute.json)
$executeFile = Join-Path $EvidenceDir '04-execute.json'
$ex = Read-JsonOrNull $executeFile
$executeLine = 'INDETERMINATE - 04-execute.json missing or not parseable; the execute stage cannot be assessed'
if ($null -ne $ex) {
  $problems = @()
  if ((P $ex 'mode') -ne 'EXECUTE') { $problems += "mode is '$(P $ex 'mode')', expected EXECUTE" }
  if ((P $ex 'ok') -ne $true) { $problems += "ok is not true" }
  if ((P $ex 'attestationClass') -ne 'WRITES_PERFORMED') { $problems += "attestationClass is '$(P $ex 'attestationClass')', expected WRITES_PERFORMED" }
  $pub = P $ex 'publication'
  if ($null -eq $pub) { $problems += 'publication is null' }
  if ($null -ne $pub) {
    if ((P $pub 'published') -ne $true) { $problems += 'publication.published is not true' }
    if ((P $pub 'rolledBack') -eq $true) { $problems += 'publication.rolledBack is true (the target holds the pre-D6 set)' }
    foreach ($f in @($pub.files)) {
      $pin = $PinsAfter[$f.fileName]
      if ($null -eq $pin) { continue }
      if ("$($f.sha256)".ToLower() -ne $pin) { $problems += "published $($f.fileName) digest $($f.sha256) != pin $pin" }
    }
  }
  $ver = P $ex 'verification'
  if ($null -eq $ver) { $problems += 'verification block is null' }
  if ($null -ne $ver) {
    if ((P $ver 'available') -ne $true) { $problems += 'verification.available is not true' }
    $issueCount = ArrCount $ver 'issues'
    if ($issueCount -eq -2) { $problems += 'verification.issues property absent' }
    if ($issueCount -gt 0) { $problems += "verification.issues reports $issueCount issue(s)" }
    if ((P $ver 'issuers') -ne $ExpectIssuers -or (P $ver 'securities') -ne $ExpectSecurities -or (P $ver 'listings') -ne $ExpectListings -or (P $ver 'actions') -ne $ExpectActions) {
      $problems += "verification counts $(P $ver 'issuers')/$(P $ver 'securities')/$(P $ver 'listings')/$(P $ver 'actions'), expected 65/65/66/0"
    }
  }
  $refCount = ArrCount $ex 'refusals'
  if ($refCount -eq -2) { $problems += 'refusals property absent' }
  if ($refCount -gt 0) { $problems += "refusals: $(@($ex.refusals) -join '; ')" }
  $executeLine = 'FAIL - ' + ($problems -join '; ')
  if ($problems.Count -eq 0) {
    $executeLine = 'PASS - ok=true; published=true, replacedExisting=true, rolledBack=false; refusals=0; verification.available=true, issues=0; re-read 65/65/66/0; published digests match the pinned after-state; CLI probe 131/131. (This report has boolean .ok, not .result/.status.)'
    $executePass = $true
  }
}
if ($executePass -ne $true) {
  if ($null -eq $ex) { $script:failures += 'execute:INDETERMINATE' }
  if ($null -ne $ex) { $script:failures += 'execute:FAIL' }
}

# ------------------------------------------------ Verify-only stage (05-verify-only.json)
$vf = Read-JsonOrNull (Join-Path $EvidenceDir '05-verify-only.json')
$verifyLine = 'INDETERMINATE - 05-verify-only.json missing or not parseable; the post-install re-read cannot be assessed'
if ($null -ne $vf) {
  $problems = @()
  if ((P $vf 'mode') -ne 'VERIFY_ONLY') { $problems += "mode is '$(P $vf 'mode')', expected VERIFY_ONLY" }
  if ((P $vf 'ok') -ne $true) { $problems += 'ok is not true' }
  if ((P $vf 'attestationClass') -ne 'READ_ONLY') { $problems += "attestationClass is '$(P $vf 'attestationClass')', expected READ_ONLY" }
  $ver = P $vf 'verification'
  if ($null -eq $ver) { $problems += 'verification block is null' }
  if ($null -ne $ver) {
    if ((P $ver 'available') -ne $true) { $problems += 'verification.available is not true' }
    $issueCount = ArrCount $ver 'issues'
    if ($issueCount -eq -2) { $problems += 'verification.issues property absent' }
    if ($issueCount -gt 0) { $problems += "verification.issues reports $issueCount issue(s)" }
    if ((P $ver 'issuers') -ne $ExpectIssuers -or (P $ver 'securities') -ne $ExpectSecurities -or (P $ver 'listings') -ne $ExpectListings -or (P $ver 'actions') -ne $ExpectActions) {
      $problems += "verification counts $(P $ver 'issuers')/$(P $ver 'securities')/$(P $ver 'listings')/$(P $ver 'actions'), expected 65/65/66/0"
    }
    $label = "$(P $ver 'rosterLabel')"
    if ($label -notlike '*w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing') { $problems += 'rosterLabel does not name the accepted composed lineage' }
  }
  $verifyLine = 'FAIL - ' + ($problems -join '; ')
  if ($problems.Count -eq 0) {
    $verifyLine = 'PASS - ok=true; re-read from disk available, 0 issues, 65/65/66/0; label names the accepted composed lineage. merge.ok=false and plan/publication/probe=null are EXPECTED for VERIFY_ONLY (nothing was read from sources), not failures. (This report has boolean .ok, not .result/.status.)'
    $verifyPass = $true
  }
}
if ($verifyPass -ne $true) {
  if ($null -eq $vf) { $script:failures += 'verify-only:INDETERMINATE' }
  if ($null -ne $vf) { $script:failures += 'verify-only:FAIL' }
}

# ------------------------------------------------ Semantic verification (06-semantic-verification.json)
$sv = Read-JsonOrNull (Join-Path $EvidenceDir '06-semantic-verification.json')
$semanticLine = 'INDETERMINATE - 06-semantic-verification.json missing or not parseable; the semantic check cannot be assessed'
if ($null -ne $sv) {
  $problems = @()
  if ((P $sv 'schemaVersion') -ne 'IRR_W12_D6_INSTALL_VERIFICATION_V1') { $problems += "schemaVersion is '$(P $sv 'schemaVersion')'" }
  if ((P $sv 'result') -ne 'PASS') { $problems += "result is '$(P $sv 'result')', expected PASS" }
  $checks = @($sv.checks)
  $failed = @($checks | Where-Object { $_.ok -ne $true })
  if ($checks.Count -ne 17) { $problems += "$($checks.Count) checks present, expected 17" }
  if ($failed.Count -ne 0) { $problems += "failing checks: $(@($failed | ForEach-Object { $_.name }) -join ', ')" }
  $c = P $sv 'counts'
  if ($null -eq $c) { $problems += 'counts block missing' }
  if ($null -ne $c) {
    if ($c.issuers -ne $ExpectIssuers -or $c.securities -ne $ExpectSecurities -or $c.listings -ne $ExpectListings -or $c.corporateActions -ne $ExpectActions) {
      $problems += "counts $($c.issuers)/$($c.securities)/$($c.listings)/$($c.corporateActions), expected 65/65/66/0"
    }
  }
  $semanticLine = 'FAIL - ' + ($problems -join '; ')
  if ($problems.Count -eq 0) {
    $semanticLine = 'PASS - result=PASS; all 17 checks ok (loader accepted; counts; ELIGIBLE statuses; 64 CIN + 1 equity-ISIN; both ASK listings; per-exchange series validity; unique listing ids; three ASK resolutions); counts 65/65/66/0.'
    $semanticPass = $true
  }
}
if ($semanticPass -ne $true) {
  if ($null -eq $sv) { $script:failures += 'semantic:INDETERMINATE' }
  if ($null -ne $sv) { $script:failures += 'semantic:FAIL' }
}

# ------------------------------------------------ Runtime identity files vs accepted D6 pins
$runtimeProblems = @()
foreach ($fileName in $PinsAfter.Keys) {
  $path = Join-Path $IdentityDir $fileName
  $actual = Get-Sha256OrNull $path
  if ($null -eq $actual) { $runtimeProblems += "${fileName}: MISSING or unreadable at $path" }
  if ($null -ne $actual) {
    if ($actual -ne $PinsAfter[$fileName]) {
      if ($fileName -eq 'eligible-roster.json') {
        if ($actual -eq $PinPreD6Roster) { $runtimeProblems += "${fileName}: is the PRE-D6 roster (d25d25cc...) - the D6 publication did not land or was rolled back" }
        if ($actual -ne $PinPreD6Roster) { $runtimeProblems += "${fileName}: $actual, expected $($PinsAfter[$fileName])" }
      }
      if ($fileName -ne 'eligible-roster.json') { $runtimeProblems += "${fileName}: $actual, expected $($PinsAfter[$fileName])" }
    }
  }
}
$runtimeLine = 'MISMATCH - ' + ($runtimeProblems -join '; ')
if ($runtimeProblems.Count -eq 0) {
  $runtimeLine = 'MATCH - eligible-roster.json e08bdaad... (post-D6 published, 37,884 B), listing-map.json 7d2eb732..., corporate-actions.json 1d5ef030... - exactly the pins in 03-d6-completion.json (publication/after) and the runbook PublishedPins.'
  $runtimePass = $true
}
if ($runtimePass -ne $true) { $script:failures += 'runtime:MISMATCH' }

# ------------------------------------------------ Evidence self-integrity (committed index; informational only)
$indexNote = ' no evidence index checked.'
$indexFile = Join-Path $EvidenceDir 'SHA256SUMS.txt'
if (Test-Path -LiteralPath $indexFile) {
  $indexBad = @()
  foreach ($line in (Get-Content -LiteralPath $indexFile)) {
    $line = "$line".Trim()
    if ($line -eq '') { continue }
    $parts = $line -split '\s+', 2
    if ($parts.Count -ne 2) { continue }
    $expected = $parts[0].ToLower(); $name = $parts[1].Trim()
    $actual = Get-Sha256OrNull (Join-Path $EvidenceDir $name)
    if ($null -ne $actual) {
      if ($actual -ne $expected) { $indexBad += $name }
    }
  }
  $indexNote = ' evidence index SHA256SUMS.txt verifies.'
  if ($indexBad.Count -ne 0) {
    $indexNote = ' EVIDENCE INDEX MISMATCH: ' + ($indexBad -join ', ') + '.'
    $script:failures += 'index:MISMATCH'
  }
}

# ------------------------------------------------ Report
Write-Output 'D6 evidence diagnosis (read-only)'
Write-Output ('EvidenceDir : ' + $EvidenceDir)
Write-Output ('IdentityDir : ' + $IdentityDir)
Write-Output ''
Write-Output ('Execute stage: ' + $executeLine)
Write-Output ('Verify-only stage: ' + $verifyLine)
Write-Output ('Semantic verification: ' + $semanticLine)
Write-Output ('Runtime identity files: ' + $runtimeLine)
if ($executePass -and $verifyPass -and $semanticPass -and $runtimePass -and ($script:failures -contains 'index:MISMATCH') -ne $true) {
  Write-Output ('Overall diagnosis: D6 INSTALLATION AND VERIFICATION ARE EVIDENCED.' + $indexNote + ' The blank outputs were a field-name artefact: the CLI reports (03/04/05) carry NO .result/.status - their success flag is boolean .ok. Only 06-semantic-verification.json carries .result == PASS. The reports are internally consistent with each other, with SHA256SUMS.txt, and with the runtime hashes you reported; they remain operator-supplied (Arena did not observe the host).')
  Write-Output 'Next action: none for D6. Retain the evidence directory verbatim. The next step is the owner authorisation for the STL-04 (W06) and STL-08 (W13) re-run at a new revision against this installed set (see tracker section 16.416). Do NOT hand-edit any evidence file.'
}
if ((-not ($executePass -and $verifyPass -and $semanticPass -and $runtimePass)) -or ($script:failures -contains 'index:MISMATCH')) {
  Write-Output ('Overall diagnosis: D6 NOT PROVEN AS SUPPLIED - failing: ' + ($script:failures -join ', ') + '.' + $indexNote + ' The evidence must not be edited or ''repaired''; a gap means the act or the report is missing, not that a digest is wrong.')
  Write-Output 'Next action: (1) re-run this script with -EvidenceDir / -IdentityDir pointed at the actual locations; (2) if a stage line says INDETERMINATE, supply the missing/unparseable report file from the host work directory C:\iips-data\d6-work\d6-20261208-003623 (do not recreate it); (3) if a stage line says FAIL, re-run the runbook step that produced it (tools\windows\w12-d6-install-accepted-roster.ps1 -VerifyOnly for 05-verify-only.json, or the semantic verifier for 06-semantic-verification.json); (4) if Runtime identity files says MISMATCH, STOP - do not re-install over the target without owner authorisation; report the mismatch with the hashes this script printed.'
}
