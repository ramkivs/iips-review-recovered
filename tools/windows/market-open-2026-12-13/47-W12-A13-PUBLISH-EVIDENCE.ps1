<#
.SYNOPSIS
  W12 / A13 — publish the W12 evidence package to the evidence branch. SPENDS NOTHING.

.DESCRIPTION
  This is the command for doc 35 §5 ("what the operator runs, on the host"). It performs the whole
  A13 publication in one run, from a Windows PowerShell window, reading saved files only:

    1. checks the inputs exist (the accepted 63/65 report, the A12 confirmation record, the A12
       parameters, a checkout of the evidence branch);
    2. FREE gate replay at thetaM = 1 over the accepted report — no market-data request;
    3. FREE synthetic-vector suite — w12ValuationDesignVectors.test.ts, 18 tests, JSON out;
    4. runs tools\windows\w12-a13-publish-evidence.mjs, which verifies the face facts from the
       report bytes and refuses anything that is not the accepted labelled-partial run, seals the
       package (manifest.json + manifest-verify.json), copies it under
       docs\evidence\snapshot-to-live\W12\ and appends the W12 entry (LABELLED_PARTIAL) to
       docs\evidence\snapshot-to-live\publication-index.json in the evidence checkout;
    5. commits on the evidence branch with the message "Publish STL evidence: W12" and pushes —
       UNLESS -NoPush was given.

  WHY IT ASKS FIRST EVEN THOUGH IT SPENDS NOTHING
    Every step reads saved files. The prompt exists because step 5 pushes to a shared evidence
    branch — the publication is the durable act, and a push is not undone by a re-run. One line,
    and -ConfirmRun skips it for unattended re-runs.

  EXIT  0 = published (or staged, with -NoPush)   1 = not run, nothing done   2 = refused / failed

.EXAMPLE
  cd C:\tmp\iips-review-recovered
  git pull --ff-only origin main
  powershell -ExecutionPolicy Bypass -File .\tools\windows\market-open-2026-12-13\47-W12-A13-PUBLISH-EVIDENCE.ps1
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$EvidenceBranch = 'evidence/stl-w02-w12-publication',
  # Clone or existing checkout of the evidence branch. If it does not exist it is cloned from
  # origin, without checking anything else out, into this directory.
  [ValidateNotNullOrEmpty()][string]$EvidenceTree = '',
  # The accepted run B round 6 report (doc 28/29). Default is the host path recorded there.
  [ValidateNotNullOrEmpty()][string]$Report = '',
  # Directory holding A12-CONFIRMATION-RECORD.md and A12-parameters.json/.txt (script 33/30 output).
  [ValidateNotNullOrEmpty()][string]$A12Dir = '',
  # Free-replay and vector-test JSON land here, with the assembled package under package\.
  [ValidateNotNullOrEmpty()][string]$WorkDir = '',
  [ValidateRange(0, 1)][double]$ThetaM = 1,
  [switch]$NoPush,
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

$Report    = if ($Report    -ne '') { $Report }    else { Join-Path $EvidenceRoot 'phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json' }
$A12Dir    = if ($A12Dir    -ne '') { $A12Dir }    else { Join-Path $EvidenceRoot 'W12\A12-20261214' }
$WorkDir   = if ($WorkDir   -ne '') { $WorkDir }   else { Join-Path $EvidenceRoot 'W12\A13-20261214' }
$EvidenceTree = if ($EvidenceTree -ne '') { $EvidenceTree } else { Join-Path $WorkDir 'evidence-checkout' }
$ExecutionId = "STL-W12-A13-$stamp"

$Confirmation = Join-Path $A12Dir 'A12-CONFIRMATION-RECORD.md'
$ParamJson    = Join-Path $A12Dir 'A12-parameters.json'
$ParamTxt     = Join-Path $A12Dir 'A12-parameters.txt'
$GateOutDir   = Join-Path $WorkDir 'gate'
$VectorJson   = Join-Path $WorkDir 'w12-synthetic-vectors-vitest.json'
$PackageOut   = Join-Path $WorkDir 'package'
$Publisher    = Join-Path $IrrRoot 'tools\windows\w12-a13-publish-evidence.mjs'
$Frontend     = Join-Path $IrrRoot 'frontend'

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W12 / A13 - PUBLISH THE W12 EVIDENCE PACKAGE'
Write-Host ' Reads saved files only. No market-data request. SPENDS NOTHING.'
Write-Host '====================================================================='
Write-Host ''
Write-Host ("  report       {0}" -f $Report)
Write-Host ("  confirmation {0}" -f $Confirmation)
Write-Host ("  parameters   {0}" -f $A12Dir)
Write-Host ("  gate replay  BLOCKED / DENOMINATOR_INDETERMINATE at thetaM {0} (free)" -f $ThetaM)
Write-Host ("  evidence     branch {0} @ {1}" -f $EvidenceBranch, $EvidenceTree)
Write-Host ("  execution id {0}" -f $ExecutionId)
Write-Host ("  push         {0}" -f $(if ($NoPush) { 'NO (-NoPush: commit only)' } else { 'YES - commits and pushes the evidence branch' }))
Write-Host ''

if (-not $ConfirmRun) {
  $answer = Read-Host ' Publish the W12 evidence package (free; pushes the evidence branch unless -NoPush)? [y/N]'
  if ($answer -notmatch '^(y|yes)$') {
    Write-Host ''
    Write-Host 'Not run. Nothing was read and nothing was pushed.'
    Write-Host 'Re-run with -ConfirmRun to skip this prompt.'
    exit 1
  }
}

# ---- inputs present (refuse before doing anything) ------------------------------------------
$missing = @()
foreach ($f in @($Report, $Confirmation, $ParamJson, $ParamTxt, $Publisher)) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { $missing += $f }
}
if (-not (Test-Path -LiteralPath $Frontend -PathType Container)) { $missing += $Frontend }
if ($missing.Count -gt 0) {
  Write-Host ''
  Write-Host 'REFUSING: these inputs are missing. Nothing was read, nothing was written, nothing pushed:'
  foreach ($m in $missing) { Write-Host ("   {0}" -f $m) }
  exit 2
}

if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
if (-not (Test-Path -LiteralPath $GateOutDir)) { New-Item -ItemType Directory -Path $GateOutDir -Force | Out-Null }

# ---- evidence checkout checkout -----------------------------------------------------------------
if (-not (Test-Path -LiteralPath (Join-Path $EvidenceTree '.git'))) {
  Write-Host ''
  Write-Host ("0. Cloning the evidence branch into {0} (no other branch is touched)" -f $EvidenceTree)
  $parent = Split-Path -Parent $EvidenceTree
  if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
  # Derive the remote from $IrrRoot's own origin, so the repository URL is not hard-coded here.
  $originUrl = (& git -C $IrrRoot remote get-url origin 2>&1 | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($originUrl)) {
    Write-Host ("REFUSING: cannot read the origin URL of {0}. Pass -EvidenceTree pointing at a checkout of {1}." -f $IrrRoot, $EvidenceBranch)
    exit 2
  }
  $cloneOut = (& git clone --branch $EvidenceBranch --single-branch --no-tags $originUrl $EvidenceTree 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'REFUSING: could not clone the evidence branch:'
    Write-Host $cloneOut.Trim()
    exit 2
  }
  Write-Host ("   cloned {0} from {1}" -f $EvidenceBranch, $originUrl)
} else {
  Write-Host ''
  Write-Host ("0. Refreshing the evidence checkout {0}" -f $EvidenceTree)
  Push-Location $EvidenceTree
  try {
    $check = (& git rev-parse --abbrev-ref HEAD 2>&1 | Out-String).Trim()
    if ($check -ne $EvidenceBranch) {
      Write-Host ("REFUSING: the checkout is on '{0}', not '{1}'" -f $check, $EvidenceBranch)
      exit 2
    }
    $dirty = (& git status --porcelain 2>&1 | Out-String)
    if (-not [string]::IsNullOrWhiteSpace($dirty)) {
      Write-Host 'REFUSING: the evidence checkout has uncommitted changes:'
      Write-Host $dirty.Trim()
      exit 2
    }
    $fetchOut = (& git fetch origin $EvidenceBranch 2>&1 | Out-String)
    if ($LASTEXITCODE -ne 0) {
      Write-Host 'REFUSING: git fetch of the evidence branch failed:'
      Write-Host $fetchOut.Trim()
      exit 2
    }
    $mergeOut = (& git merge --ff-only "origin/$EvidenceBranch" 2>&1 | Out-String)
    if ($LASTEXITCODE -ne 0) {
      Write-Host 'REFUSING: the evidence checkout cannot fast-forward to origin:'
      Write-Host $mergeOut.Trim()
      exit 2
    }
  }
  finally { Pop-Location }
}
$indexPath = Join-Path $EvidenceTree 'docs\evidence\snapshot-to-live\publication-index.json'
if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
  Write-Host ("REFUSING: the publication index is absent at {0}" -f $indexPath)
  exit 2
}

# ---- 1. free gate replay at thetaM -----------------------------------------------------------
Write-Host ''
Write-Host ("1. W20 gate replay over the accepted report at thetaM {0} (free; reads two saved files)" -f $ThetaM)
# Clear any replay file from an earlier run, so the file picked below is this run's output.
Get-ChildItem -LiteralPath $GateOutDir -Filter 'w20-gate-replay-*.json' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
$gateText = ''
Push-Location $Frontend
try {
  $gateText = (& npx tsx server\investment\cli\w20-gate.ts replay --report $Report --thetaM $ThetaM --out $GateOutDir 2>&1 | Out-String)
  $replayExit = $LASTEXITCODE
}
finally { Pop-Location }
Write-Host $gateText.Trim()
if ($replayExit -ne 0 -and $replayExit -ne 1) {
  Write-Host ("REFUSING: the gate replay failed (exit {0}); see the output above. Nothing was sealed." -f $replayExit)
  exit 2
}
$gateFile = Get-ChildItem -LiteralPath $GateOutDir -Filter 'w20-gate-replay-*.json' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $gateFile) {
  Write-Host 'REFUSING: the gate replay wrote no w20-gate-replay-*.json. Nothing was sealed.'
  exit 2
}
Write-Host ("   gate output: {0}" -f $gateFile.FullName)

# ---- 2. free synthetic-vector evidence -------------------------------------------------------
Write-Host ''
Write-Host '2. Synthetic-vector test evidence (free; vitest, no network)'
$vectorText = ''
Push-Location $Frontend
try {
  $vectorText = (& npx vitest run server/investment/w12ValuationDesignVectors.test.ts --reporter=json "--outputFile=$VectorJson" 2>&1 | Out-String)
  $vectorExit = $LASTEXITCODE
}
finally { Pop-Location }
Write-Host $vectorText.Trim()
if ($vectorExit -ne 0 -or -not (Test-Path -LiteralPath $VectorJson -PathType Leaf)) {
  Write-Host ("REFUSING: the vector suite failed (exit {0}). Nothing was sealed." -f $vectorExit)
  exit 2
}

# ---- 3. assemble, verify, seal, publish, commit, push ----------------------------------------
Write-Host ''
Write-Host '3. Assemble, verify, seal and publish (the publisher refuses any mismatch)'
$pubArgs = @(
  $Publisher,
  '--report', $Report,
  '--gate', $gateFile.FullName,
  '--confirmation', $Confirmation,
  '--parameters', $A12Dir,
  '--vector-test-json', $VectorJson,
  '--out', $PackageOut,
  '--evidence-tree', $EvidenceTree,
  '--publish-to', 'docs/evidence/snapshot-to-live/W12',
  '--docs-root', $IrrRoot,
  '--source-directory', $WorkDir,
  '--execution-id', $ExecutionId
)
$pubOut = (& node @pubArgs 2>&1 | Out-String)
$pubExit = $LASTEXITCODE
Write-Host $pubOut.Trim()
if ($pubExit -ne 0) {
  Write-Host ("REFUSING: the publisher exited {0}. Nothing was committed or pushed." -f $pubExit)
  exit 2
}

Write-Host ''
Write-Host '4. Commit and push on the evidence branch'
Push-Location $EvidenceTree
try {
  $addOut = (& git add "docs/evidence/snapshot-to-live/W12" "docs/evidence/snapshot-to-live/publication-index.json" 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'FAILED: git add:'
    Write-Host $addOut.Trim()
    exit 2
  }
  $statusOut = (& git status --porcelain 2>&1 | Out-String).Trim()
  if ([string]::IsNullOrWhiteSpace($statusOut)) {
    Write-Host 'Nothing staged - the package or index did not change. Not committed.'
    exit 2
  }
  $msg = "Publish STL evidence: W12"
  $commitOut = (& git commit -m $msg 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'FAILED: git commit:'
    Write-Host $commitOut.Trim()
    exit 2
  }
  $commitSha = (& git rev-parse HEAD 2>&1 | Out-String).Trim()
  Write-Host ("   commit {0}  '{1}'" -f $commitSha, $msg)
  if ($NoPush) {
    Write-Host ''
    Write-Host ' -NoPush: committed locally, NOT pushed. Push when ready:'
    Write-Host ("   cd {0}; git push origin {1}" -f $EvidenceTree, $EvidenceBranch)
    exit 0
  }
  $pushOut = (& git push origin $EvidenceBranch 2>&1 | Out-String)
  $pushExit = $LASTEXITCODE
  Write-Host $pushOut.Trim()
  if ($pushExit -ne 0) {
    Write-Host 'FAILED: git push. The commit is local; fix the push and re-run the push only:'
    Write-Host ("   cd {0}; git push origin {1}" -f $EvidenceTree, $EvidenceBranch)
    exit 2
  }
  $remoteSha = (& git ls-remote origin "refs/heads/$EvidenceBranch" 2>&1 | Out-String).Trim()
  Write-Host ''
  Write-Host ("   pushed. origin/{0} is now {1}" -f $EvidenceBranch, ($remoteSha -split '\s+')[0])
}
finally { Pop-Location }

Write-Host ''
Write-Host '====================================================================='
Write-Host ' A13 PUBLISHED - LABELLED PARTIAL: 63 of 65, D1 monetary NOT MET'
Write-Host ' W20 remains BLOCKED / DENOMINATOR_INDETERMINATE. thetaM = 1.'
Write-Host ("   package  {0}" -f (Join-Path $EvidenceTree "docs\evidence\snapshot-to-live\W12\$ExecutionId"))
Write-Host '====================================================================='
exit 0
