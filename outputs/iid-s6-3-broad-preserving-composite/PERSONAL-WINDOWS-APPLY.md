# Windows apply runbook — personal, single-laptop use

**Scope:** one user, this laptop only, non-production, no distribution. No separate approval step is required for that scope. The runbook makes no HTTP/API requests to the app and does not read the portfolio database. If the local `tsx` dependency is missing, the optional `npm ci` step contacts the npm registry to install project dependencies. The H: commands have **not** been run from this Linux workspace; H: is available only on the user's Windows laptop.

## Package and paths

Extract `outputs/iid-s6-3-broad-preserving-composite.zip` into `C:\tmp`. It creates `C:\tmp\iid-s6-3-broad-preserving-composite` containing the 67/67/69/0 identity candidate, all three source triples used for replay, the updated Stage 2 wrapper and its Pester test, and a **process-only** service-root diagnostic. It does not contain the separate S4-R3 dataset candidate.

Open 64-bit PowerShell and set:

```powershell
$ErrorActionPreference = 'Stop'
$repo = 'C:\tmp\iips-review-recovered'
$bundle = 'C:\tmp\iid-s6-3-broad-preserving-composite'
$runtime = 'H:\IIPS\runtime\iips-data'
$stage2 = Join-Path $bundle 'personal-windows\IID-STAGE2-IDENTITY-PROVISION.ps1'
$stage2Tests = Join-Path $bundle 'personal-windows\IID-STAGE2-IDENTITY-PROVISION.Tests.ps1'
$baselineSource = Join-Path $bundle 'source-inputs\arena-coding-uploads'
$maricoSource = Join-Path $bundle 'source-inputs\WI7-CONSUMER-MARICO-2026-11-07\identity'
$kecSource = Join-Path $bundle 'source-inputs\WI8-INDUSTRIALS-KEC-2026-11-07\identity'
$sourceDirs = @($baselineSource, $maricoSource, $kecSource)
$asOf = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')

# Path-only guard input. The wrapper/CLIs must not open or read this database.
$env:IIPS_G3_DATABASE_PATH = 'C:\iips-data\iips\user-portfolio.sqlite'

foreach ($path in @($repo, $stage2, $stage2Tests, $baselineSource, $maricoSource, $kecSource)) {
  if (-not (Test-Path -LiteralPath $path)) { throw "Required local path is absent: $path" }
}
```

Use the current checkout's `iips-platform` CLI and dependencies. If `iips-platform\node_modules\tsx\dist\cli.mjs` is missing, run `npm ci` in `C:\tmp\iips-review-recovered\iips-platform` before continuing. The bundled wrapper's `-RepoRoot` parameter points it at that checkout; the wrapper itself does not install dependencies or modify repository files.

Run the bundled path-guard Pester test and require **4 passed, 0 failed**:

```powershell
# -PassThru returns the result object whose counts this gate inspects.
$pester = Invoke-Pester -Path $stage2Tests -Output Detailed -PassThru
if ($pester.TotalCount -ne 4 -or $pester.PassedCount -ne 4 -or $pester.FailedCount -ne 0) {
  throw ("Expected 4 passed and 0 failed; observed total=$($pester.TotalCount), passed=$($pester.PassedCount), failed=$($pester.FailedCount).")
}
```

## 1. Read-only checks before any write

### H: identity state

The prior H: report said 65/65/66/0. Check whether H: is still at that baseline or already contains this exact candidate. The wrapper's `-VerifyOnly` mode reads the identity files through the product loader, hashes them, and probes only their declared identifiers; it does not read sources, holdings, or the database.

First try the candidate pins:

```powershell
& $stage2 -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -VerifyOnly `
  -ExpectedIssuers 67 -ExpectedSecurities 67 -ExpectedListings 69 -ExpectedActions 0 `
  -ExpectedRosterSha256 '0fc31bb0f8b47e2b6a60cea6e2bece091c310325cdf9d7c651af64f7b048681c' `
  -ExpectedListingMapSha256 '7f71bb1b14b65020b90a94682a832fef01dca72e03be5f3b2fca1aae4a9e5eae' `
  -ExpectedCorporateActionsSha256 '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
$identityAlreadyCandidate = ($global:IIDStage2Identity.Result -eq 'VERIFY-PASS' -and $global:IIDStage2Identity.Failed -eq 0)
```

If that does not pass, verify the previously reported baseline pins:

```powershell
if (-not $identityAlreadyCandidate) {
  & $stage2 -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -VerifyOnly `
    -ExpectedIssuers 65 -ExpectedSecurities 65 -ExpectedListings 66 -ExpectedActions 0 `
    -ExpectedRosterSha256 'e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310' `
    -ExpectedListingMapSha256 'd387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b' `
    -ExpectedCorporateActionsSha256 '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
  $identityIsBaseline = ($global:IIDStage2Identity.Result -eq 'VERIFY-PASS' -and $global:IIDStage2Identity.Failed -eq 0)
  if (-not $identityIsBaseline) { throw 'H: identity matches neither the reviewed baseline nor the candidate; stop and inspect the current files.' }
}
```

The latest process-only report did not recheck these H: files. If the H: identity matches neither known pin set, do not merge or replace it blindly.

### Identity candidate preflight

Run the product preflight with the packaged baseline, Marico, and KEC source sets. It writes nothing. The wrapper now checks the actual composite counts instead of assuming one issuer per source directory, and checks the candidate raw hashes exactly.

```powershell
& $stage2 -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -Source $sourceDirs `
  -ExpectedIssuers 67 -ExpectedSecurities 67 -ExpectedListings 69 -ExpectedActions 0 `
  -ExpectedRosterSha256 '0fc31bb0f8b47e2b6a60cea6e2bece091c310325cdf9d7c651af64f7b048681c' `
  -ExpectedListingMapSha256 '7f71bb1b14b65020b90a94682a832fef01dca72e03be5f3b2fca1aae4a9e5eae' `
  -ExpectedCorporateActionsSha256 '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
if ($global:IIDStage2Identity.Failed -ne 0 -or $global:IIDStage2Identity.Result -notin @('PREFLIGHT-PUBLISHABLE', 'PREFLIGHT-ALREADY-PUBLISHED')) {
  throw 'Candidate preflight did not pass with the pinned 67/67/69/0 identity set.'
}
```

### Separate S4-R3 dataset candidate

The identity ZIP does not include the dataset. The previously supplied H: report said `investment\dataset\manifest.json` was absent, and the process-only report did not check it. The earlier Windows plan identified a separate candidate root `C:\iips-candidates\S4-R3-preflight-7ef0f10` with expected digest `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b`. Verify that exact candidate before making either H: write:

```powershell
$datasetCandidate = 'C:\iips-candidates\S4-R3-preflight-7ef0f10'
$datasetCandidateDir = Join-Path $datasetCandidate 'investment\dataset'
$tsx = Join-Path $repo 'iips-platform\node_modules\tsx\dist\cli.mjs'
Set-Location (Join-Path $repo 'iips-platform')
node $tsx --no-cache src/investment/cli/verify-installed-dataset.ts `
  --data-dir $datasetCandidate `
  --dataset-dir $datasetCandidateDir `
  --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' `
  --expect-class OPERATOR_SUPPLIED --expect-issuers 3 `
  --expect-issuer 'IN:CIN:L85110KA1981PLC013115' `
  --expect-issuer 'IN:CIN:L15140MH1988PLC049208' `
  --expect-issuer 'IN:CIN:L45200MH2005PLC152061' `
  --expect-sectors 3 --expect-sector Technology --expect-sector Consumer --expect-sector Industrials `
  --expect-annual-periods 11 --expect-quarterly-periods 2 --expect-inputs 3 --json
$datasetCandidateVerifyExit = $LASTEXITCODE
if ($datasetCandidateVerifyExit -ne 0) { throw 'Separate S4-R3 dataset candidate did not verify; do not install it.' }
```

Check current H: dataset state before proceeding. If `manifest.json` exists, verify it against the expected digest and counts below; if it fails, stop rather than overwrite an unknown/corrupt dataset. If the manifest is absent, the previously reported state is a first publication from the product's perspective.

```powershell
$hDatasetDir = Join-Path $runtime 'investment\dataset'
$hDatasetManifest = Join-Path $hDatasetDir 'manifest.json'
$datasetAlreadyCandidate = $false
if (Test-Path -LiteralPath $hDatasetManifest) {
  node $tsx --no-cache src/investment/cli/verify-installed-dataset.ts `
    --data-dir $runtime --dataset-dir $hDatasetDir `
    --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' `
    --expect-class OPERATOR_SUPPLIED --expect-issuers 3 `
    --expect-issuer 'IN:CIN:L85110KA1981PLC013115' `
    --expect-issuer 'IN:CIN:L15140MH1988PLC049208' `
    --expect-issuer 'IN:CIN:L45200MH2005PLC152061' `
    --expect-sectors 3 --expect-sector Technology --expect-sector Consumer --expect-sector Industrials `
    --expect-annual-periods 11 --expect-quarterly-periods 2 --expect-inputs 3 --json
  $hDatasetVerifyExit = $LASTEXITCODE
  if ($hDatasetVerifyExit -ne 0) { throw 'Existing H: dataset is present but not the expected verified candidate; stop and inspect it.' }
  $datasetAlreadyCandidate = $true
}
```

## 2. Stop the app, back up the target directories, and check markers

If either dataset or identity needs installing, stop the app gracefully using the same console/service manager used to start it. The reported PID 19288 is historical; do not use it as a stop command. Confirm port 8787 has no listener before writing:

```powershell
$listeners = @(Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue)
if ($listeners.Count -gt 0) { throw 'Port 8787 still has a listener; stop the app gracefully before writing.' }
```

Make a new backup outside H: and outside `C:\iips-data` of only the identity and dataset directories. Do not copy or inspect the portfolio database. The dataset was reported manifest-less, so if it is still so, the product installer has no verified prior dataset for automatic rollback; this backup preserves any existing target bytes.

```powershell
$backupRoot = 'C:\iips-backup\S6-3-personal-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
if (Test-Path -LiteralPath $backupRoot) { throw "Backup path already exists: $backupRoot" }
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$backupTargets = @{
  identity = Join-Path $runtime 'investment\identity'
  dataset = Join-Path $runtime 'investment\dataset'
}
foreach ($name in @('identity', 'dataset')) {
  $source = $backupTargets[$name]
  if (Test-Path -LiteralPath $source) {
    Copy-Item -LiteralPath $source -Destination (Join-Path $backupRoot $name) -Recurse
  }
}
```

Before writing, require these four markers to be absent. If any exists, stop and do not delete it by hand:

```powershell
$markers = @(
  "$runtime\investment\identity.iips-staging",
  "$runtime\investment\identity.iips-previous",
  "$runtime\investment\dataset.iips-staging",
  "$runtime\investment\dataset.iips-previous"
)
$presentMarkers = @($markers | Where-Object { Test-Path -LiteralPath $_ })
if ($presentMarkers.Count -gt 0) { throw ('Unresolved publication marker(s): ' + ($presentMarkers -join ', ')) }

$identityDir = Join-Path $runtime 'investment\identity'
$expectedIdentityFiles = @('eligible-roster.json', 'listing-map.json', 'corporate-actions.json')
$preservedIdentityFiles = @('current-listing-evidence.enabled', 'current-listing-evidence.json')
$identitySupportHashes = @{}
if (Test-Path -LiteralPath $identityDir) {
  $identityEntryItems = @(Get-ChildItem -LiteralPath $identityDir -Force)
  $identityEntryNames = @($identityEntryItems | ForEach-Object { $_.Name })
  $allowedIdentityEntries = @($expectedIdentityFiles + $preservedIdentityFiles)
  $unexpectedIdentityEntries = @($identityEntryItems | Where-Object { $allowedIdentityEntries -notcontains $_.Name })
  $identityDirectories = @($identityEntryItems | Where-Object { $_.PSIsContainer })
  $unsafeIdentityEntries = @($unexpectedIdentityEntries) + @($identityDirectories)
  $unsafeIdentityNames = @($unsafeIdentityEntries | ForEach-Object { $_.Name })
  if ($unsafeIdentityEntries.Count -gt 0) {
    throw ('Unexpected identity entries/directories; inspect and back up before proceeding: ' + ($unsafeIdentityNames -join ', '))
  }
  $presentSupportFiles = @($identityEntryNames | Where-Object { $preservedIdentityFiles -contains $_ })
  if ($presentSupportFiles.Count -ne 0 -and $presentSupportFiles.Count -ne 2) {
    throw 'current-listing-evidence.enabled and current-listing-evidence.json must be present together; stop and preserve the target.'
  }
  foreach ($name in $preservedIdentityFiles) {
    if ($presentSupportFiles -contains $name) {
      $livePath = Join-Path $identityDir $name
      $backupPath = Join-Path (Join-Path $backupRoot 'identity') $name
      if (-not (Test-Path -LiteralPath $livePath -PathType Leaf)) { throw ('Support entry is not a regular file: ' + $livePath) }
      if (-not (Test-Path -LiteralPath $backupPath -PathType Leaf)) { throw ('Support file is missing from the verified backup: ' + $backupPath) }
      $liveHash = (Get-FileHash -LiteralPath $livePath -Algorithm SHA256).Hash.ToLowerInvariant()
      $backupHash = (Get-FileHash -LiteralPath $backupPath -Algorithm SHA256).Hash.ToLowerInvariant()
      if ($liveHash -ne $backupHash) { throw ('Support file differs from its backup: ' + $name) }
      $identitySupportHashes[$name] = $liveHash
    }
  }
}
$datasetEntriesAllowed = @(Get-ChildItem -LiteralPath $datasetCandidateDir -Force | ForEach-Object { $_.Name })
if ($datasetEntriesAllowed -notcontains 'coverage-report.json') { $datasetEntriesAllowed += 'coverage-report.json' }
if (Test-Path -LiteralPath $hDatasetDir) {
  $datasetEntries = @(Get-ChildItem -LiteralPath $hDatasetDir -Force | ForEach-Object { $_.Name })
  $unexpectedDatasetEntries = @($datasetEntries | Where-Object { $datasetEntriesAllowed -notcontains $_ })
  if ($unexpectedDatasetEntries.Count -gt 0) {
    throw ('Unexpected entries in the dataset target; inspect and back up before proceeding: ' + ($unexpectedDatasetEntries -join ', '))
  }
}
```

## 3. Install only what is not already at the expected pins

Keep the app stopped through both writes and the read-only verification below. If `$datasetAlreadyCandidate` is `$false`, publish the verified dataset through the product writer:

```powershell
if (-not $datasetAlreadyCandidate) {
  node $tsx --no-cache src/investment/cli/install-verified-dataset.ts `
    --candidate-dir $datasetCandidate --data-dir $runtime `
    --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' --json
  $datasetInstallExit = $LASTEXITCODE
  if ($datasetInstallExit -ne 0) { throw 'Dataset installation did not pass; keep the app stopped and inspect the product report.' }
}
```

If `$identityAlreadyCandidate` is `$false`, publish the composite with the product identity writer. It re-runs preflight and asks for its exact typed confirmation phrase; use the prompt, not `-ConfirmPhrase`.

```powershell
if (-not $identityAlreadyCandidate) {
  & $stage2 -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -Source $sourceDirs -Execute `
    -ExpectedIssuers 67 -ExpectedSecurities 67 -ExpectedListings 69 -ExpectedActions 0 `
    -ExpectedRosterSha256 '0fc31bb0f8b47e2b6a60cea6e2bece091c310325cdf9d7c651af64f7b048681c' `
    -ExpectedListingMapSha256 '7f71bb1b14b65020b90a94682a832fef01dca72e03be5f3b2fca1aae4a9e5eae' `
    -ExpectedCorporateActionsSha256 '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
  if ($global:IIDStage2Identity.Result -ne 'PUBLISHED' -or $global:IIDStage2Identity.Failed -ne 0) {
    throw 'Identity publication did not finish with a verified PUBLISHED result; keep the app stopped and inspect the reported state.'
  }
}
```

## 4. Verify both installed directories while the app remains stopped

Verify the dataset through the product reader:

```powershell
node $tsx --no-cache src/investment/cli/verify-installed-dataset.ts `
  --data-dir $runtime --dataset-dir $hDatasetDir `
  --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' `
  --expect-class OPERATOR_SUPPLIED --expect-issuers 3 `
  --expect-issuer 'IN:CIN:L85110KA1981PLC013115' `
  --expect-issuer 'IN:CIN:L15140MH1988PLC049208' `
  --expect-issuer 'IN:CIN:L45200MH2005PLC152061' `
  --expect-sectors 3 --expect-sector Technology --expect-sector Consumer --expect-sector Industrials `
  --expect-annual-periods 11 --expect-quarterly-periods 2 --expect-inputs 3 --json
$installedDatasetVerifyExit = $LASTEXITCODE
if ($installedDatasetVerifyExit -ne 0) { throw 'Installed H: dataset verification failed; keep the app stopped.' }
```

Verify the exact identity pins again; this reads no source directories:

```powershell
& $stage2 -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -VerifyOnly `
  -ExpectedIssuers 67 -ExpectedSecurities 67 -ExpectedListings 69 -ExpectedActions 0 `
  -ExpectedRosterSha256 '0fc31bb0f8b47e2b6a60cea6e2bece091c310325cdf9d7c651af64f7b048681c' `
  -ExpectedListingMapSha256 '7f71bb1b14b65020b90a94682a832fef01dca72e03be5f3b2fca1aae4a9e5eae' `
  -ExpectedCorporateActionsSha256 '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a'
if ($global:IIDStage2Identity.Result -ne 'VERIFY-PASS' -or $global:IIDStage2Identity.Failed -ne 0) {
  throw 'Installed H: identity verification failed; keep the app stopped.'
}
foreach ($name in $identitySupportHashes.Keys) {
  $path = Join-Path $identityDir $name
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw ('Preserved support file is missing after identity publication: ' + $name) }
  $afterHash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($afterHash -ne $identitySupportHashes[$name]) { throw ('Preserved support file changed during identity publication: ' + $name) }
}
```

The optional `current-listing-evidence.enabled` and `current-listing-evidence.json` pair is owner-local and is not in the candidate ZIP. The wrapper and product writer preserve the pair byte-for-byte when both files are already present; the runbook compares each live hash with the backup before writing and with its pre-write hash after verification. This is a preservation check only: it does not independently authenticate the owner-copied NSE excerpt or extend the evidence file's `validUntil`.

Expected loader-normalized identity versions are roster `sha256:3797ca202e670d53f58a81cebe836c93f63fdef7b368b173b3eead1e46635ee0`, listing map `sha256:76e58e5b5540ef1cf635656c8ff37ab2cbaf36d55eb7a3f2fca237ca650738daa`, and corporate actions `sha256:0b1d3cbfe52c62afbfabffe2a8ed66dd4a0812ca712f05e1ed9a58caa4b75819`. The identity self-probe should report 136/136 resolved, no unresolved identifiers, and no issuer-key conflicts. Do not use `-NoProbe`.

Both product verifications use only the investment dataset and identity paths. `IIPS_G3_DATABASE_PATH` is a path-only guard input; no portfolio database is opened. Do not add `--recover` or manually remove publication markers.

## 5. Restart and confirm process context only

After both local verifications pass, start the personal app using the same local method/configuration you normally use. Then run the **bundled** process-only diagnostic (not an older combined script):

```powershell
$rootDiagnostic = Join-Path $bundle 'personal-windows\IID-SERVICE-ROOT-DIAGNOSE.ps1'
$rootReport = & $rootDiagnostic -ApiPort 8787 | ConvertFrom-Json
```

Require the serving tree to be `C:\tmp\iips-review-recovered`, the listener's resolved data root to be `H:\IIPS\runtime\iips-data`, and `networkRequests` to be `0`. This confirms process context only; the product CLI verifications above establish the on-disk files. Do not run the older combined diagnostic that makes HTTP GETs.

## Scope boundary

This package is for the named personal laptop only. Do not publish, commit, or distribute it. No mint, assessment, persistence, real-holdings endpoint, or portfolio-store read is needed for this local setup.
