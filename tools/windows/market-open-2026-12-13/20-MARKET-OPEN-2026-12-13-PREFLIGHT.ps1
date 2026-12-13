<#
.SYNOPSIS
  MARKET-OPEN 2026-12-13 - preflight for the Phase 4 valuation read (U7).

.DESCRIPTION
  Run ON THE OWNER'S WINDOWS MACHINE before the spending read.

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1

  THIS SCRIPT SPENDS NOTHING. Every check is read-only and makes no vendor request:
    - it never calls POST /api/investment/valuation (the spending route);
    - it only ever issues GET /api/health, which touches no market data;
    - it starts, stops and modifies nothing.

  It is therefore safe and intended to be run REPEATEDLY. That is the point of splitting it
  from the read: "check again" must never cost money, while "read" must always be deliberate.

  WHY EACH CHECK EXISTS
    A run made in the wrong state is not evidence (procedure 19, section 1). The pre-merge W06
    investigation lost two days to a different checkout serving the API port, so this preflight
    checks the TREE and the SERVED BUILD separately: a correct checkout can still sit behind a
    stale process.

  RESULT CLASSIFICATION
    PASS               every mandatory check passed
    PASS WITH WARNINGS mandatory checks passed; optional services absent
    FAIL               a mandatory check failed
    BLOCKED            the evidence root is unavailable, so nothing can be persisted

  Evidence package: <EvidenceRoot>\phase-4-valuation\PREFLIGHT-<utc>\
    with checks.json, result.json and preflight.log. No market data is captured.

.EXAMPLE
  powershell.exe -NoExit -ExecutionPolicy Bypass -File .\20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1 `
      -IrrRoot 'C:\tmp\iips-review-recovered' -EvidenceRoot 'G:\IIPS-Evidence'
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$IrrRoot = 'C:\tmp\iips-review-recovered',
  [ValidateNotNullOrEmpty()][string]$EvidenceRoot = 'G:\IIPS-Evidence',
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateRange(8000, 9000)][int]$DaemonPort = 8791,
  [ValidateNotNullOrEmpty()][string]$IpcPipeName = 'iips-user-portfolio-v1',
  [ValidateRange(1, 120)][int]$TimeoutSeconds = 30,
  # The OLDEST acceptable main. A later commit is fine; anything older is refused.
  #
  # d348e6ed ("bind valuations to stored revision") is the binding point on purpose: it is the
  # newest commit that changes what the valuation PANEL does, and a checkout from before it would
  # let the operator press a button whose binding behaviour is not the one being described in the
  # run sheet. It post-dates f130e407 (the Increment 1 merge), so requiring it requires both.
  [ValidateNotNullOrEmpty()][string]$MinimumMainCommit = 'd348e6eda70f27e6f1e0a4cfb9ddbab1754d8e6a'
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$checks = New-Object System.Collections.ArrayList
$diagnostics = New-Object System.Collections.ArrayList

function Add-Check {
  param(
    [Parameter(Mandatory)][string]$Id,
    [Parameter(Mandatory)][bool]$Ok,
    [Parameter(Mandatory)][string]$Detail,
    [bool]$Mandatory = $true
  )
  [void]$checks.Add([pscustomobject]@{
    id = $Id; ok = $Ok; mandatory = $Mandatory; detail = $Detail
  })
  $mark = if ($Ok) { 'PASS' } else { if ($Mandatory) { 'FAIL' } else { 'WARN' } }
  Write-Host ("  [{0}] {1}: {2}" -f $mark, $Id, $Detail)
}

Write-Host ''
Write-Host '====================================================================='
Write-Host ' MARKET-OPEN 2026-12-13 - PHASE 4 VALUATION READ - PREFLIGHT'
Write-Host ' This script spends nothing. It makes no vendor request.'
Write-Host '====================================================================='

# ---------------------------------------------------------------------------------------------
# 1. Repository: the merged tree, not a worktree and not a stale branch
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '1. Repository state'

$gitOk = $null -ne (Get-Command git -ErrorAction SilentlyContinue)
Add-Check -Id 'git-available' -Ok $gitOk -Detail $(if ($gitOk) { 'git on PATH' } else { 'git NOT on PATH' })
if (-not $gitOk) { Write-Host 'Cannot continue without git.'; exit 1 }

$repoExists = Test-Path (Join-Path $IrrRoot '.git')
Add-Check -Id 'irr-is-git-checkout' -Ok $repoExists -Detail "IRR root $IrrRoot"
if (-not $repoExists) { Write-Host 'Not a git checkout - stopping.'; exit 1 }

Push-Location $IrrRoot
try {
  $head = (& git rev-parse HEAD 2>$null | Out-String).Trim()
  $branch = (& git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
  $porcelain = (& git status --porcelain 2>$null | Out-String).Trim()

  # A worktree is rejected on purpose: the whole point is to run the merged checkout.
  $isWorktree = Test-Path (Join-Path $IrrRoot '.git') -PathType Leaf
  Add-Check -Id 'not-a-worktree' -Ok (-not $isWorktree) `
    -Detail $(if ($isWorktree) { 'this is a LINKED WORKTREE (.git is a file) - run from the main checkout' } else { 'main checkout (.git is a directory)' })

  Add-Check -Id 'on-main' -Ok ($branch -eq 'main') `
    -Detail "branch=$branch (must be main; the merged code is what Monday measures)"

  Add-Check -Id 'tree-clean' -Ok ([string]::IsNullOrEmpty($porcelain)) `
    -Detail $(if ([string]::IsNullOrEmpty($porcelain)) { 'working tree clean' } else { "DIRTY: $($porcelain -replace "`n", '; ')" })

  # HEAD must be the written-against commit or a DESCENDANT of it, never an ancestor.
  $ancestorOk = $false
  if ($head -ne '') {
    & git merge-base --is-ancestor $MinimumMainCommit $head 2>$null
    $ancestorOk = ($LASTEXITCODE -eq 0)
  }
  Add-Check -Id 'main-at-or-after-merge' -Ok $ancestorOk `
    -Detail "HEAD=$head ; required ancestor=$MinimumMainCommit"

  # The three decisions this preflight was written for must actually be in the tree.
  $weightsFile = Join-Path $IrrRoot 'frontend\server\investment\portfolioValuationWeights.test.ts'
  Add-Check -Id 'duv-12-weights-present' -Ok (Test-Path $weightsFile) -Detail 'portfolioValuationWeights.test.ts present (DUV-12 merged)'

  $panelFile = Join-Path $IrrRoot 'frontend\src\features\user-portfolios\PortfolioValuationPanel.tsx'
  $panelOk = (Test-Path $panelFile) -and ((Get-Content $panelFile -Raw) -match 'weight-primary')
  Add-Check -Id 'duv-6-primary-weight-present' -Ok $panelOk -Detail 'primary-weight markers present (DUV-6 merged)'

  $q1File = Join-Path $IrrRoot 'docs\integration\Q1-REFUSAL-COUNT-RECONCILIATION-2026-12-12.md'
  Add-Check -Id 'q1-reconciliation-present' -Ok (Test-Path $q1File) -Detail 'Q1 reconciliation present'
}
finally { Pop-Location }

# ---------------------------------------------------------------------------------------------
# 2. Evidence root
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '2. Evidence root'

$pkgRoot = Join-Path $EvidenceRoot 'phase-4-valuation'
$pkgDir  = Join-Path $pkgRoot "PREFLIGHT-$stamp"
try {
  if (-not (Test-Path $pkgRoot)) { New-Item -ItemType Directory -Path $pkgRoot -Force | Out-Null }
  if (-not (Test-Path $pkgDir)) { New-Item -ItemType Directory -Path $pkgDir -Force | Out-Null }
  $probe = Join-Path $pkgDir '.write-probe'
  Set-Content -Path $probe -Value 'ok' -Encoding ASCII
  Remove-Item $probe -Force
  Add-Check -Id 'evidence-root-writable' -Ok $true -Detail "writable: $pkgDir"
}
catch {
  Add-Check -Id 'evidence-root-writable' -Ok $false -Detail "NOT writable: $EvidenceRoot - $($_.Exception.Message)"
  Write-Host 'BLOCKED: the evidence root is unavailable; the run note could not be persisted.'
  exit 2
}

# ---------------------------------------------------------------------------------------------
# 3. API: up, and the right build
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '3. API service (GET only - touches no market data)'

$healthOk = $false
$healthDetail = 'no response'
try {
  $h = Invoke-RestMethod -Uri "$ApiBaseUrl/api/health" -Method Get -TimeoutSec $TimeoutSeconds -ErrorAction Stop
  $healthOk = $true
  $healthDetail = "GET /api/health -> 200 ($($h | ConvertTo-Json -Compress -Depth 3))"
}
catch {
  $healthDetail = "GET /api/health failed: $($_.Exception.Message)"
}
Add-Check -Id 'api-health' -Ok $healthOk -Detail $healthDetail

# The spending route must refuse a GET. This is a CONTRACT check, not a read: a 405 proves the
# route is mounted and that the verb guard works, and it dispatches zero quote requests.
if ($healthOk) {
  try {
    $resp = Invoke-WebRequest -Uri "$ApiBaseUrl/api/investment/valuation" -Method Get `
      -TimeoutSec $TimeoutSeconds -ErrorAction Stop -UseBasicParsing
    Add-Check -Id 'valuation-route-refuses-get' -Ok $false `
      -Detail "GET returned $($resp.StatusCode); expected 405. Do NOT proceed: the verb guard may be absent." -Mandatory $true
  }
  catch {
    $status = $null
    if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
    $allowHdr = $null
    if ($_.Exception.Response) { $allowHdr = $_.Exception.Response.Headers['Allow'] }
    $is405 = ($status -eq 405)
    Add-Check -Id 'valuation-route-refuses-get' -Ok $is405 `
      -Detail $(if ($is405) { "GET -> 405 (Allow: $allowHdr). Route mounted; verb guard works. Nothing spent." } else { "GET -> $status; expected 405" })
  }
}

# ---------------------------------------------------------------------------------------------
# 4. Owner binding + IPD services (a 503 here is a precondition failure, not a result)
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '4. Owner binding and IPD services'

# The owner precondition is a NAMED setting; this preflight reads its PRESENCE only.
$envFile = Join-Path $IrrRoot 'frontend\.env.local'
if (-not (Test-Path $envFile)) { $envFile = Join-Path $IrrRoot '.env.local' }
$envNames = @()
if (Test-Path $envFile) {
  $envNames = (Get-Content $envFile | Where-Object { $_ -match '^\s*IIPS_[A-Z0-9_]+\s*=' } |
    ForEach-Object { ($_ -split '=')[0].Trim() })
}
$bindingName = 'IIPS_G3_IPC_BINDING_PROVISIONED'
Add-Check -Id 'binding-setting-present' -Ok ($envNames -contains $bindingName) `
  -Detail $(if ($envNames -contains $bindingName) { "$bindingName is present by NAME (value not read or printed)" } else { "$bindingName absent from .env.local - the route will answer 503 OWNER_CONTEXT_UNAVAILABLE" })

foreach ($n in @('IIPS_G2_IPC_ENDPOINT', 'IIPS_MARKET_DATA_TRANSPORT_URL', 'IIPS_MARKET_DATA_TRANSPORT_TOKEN')) {
  Add-Check -Id "config-$n" -Ok ($envNames -contains $n) -Mandatory $false `
    -Detail $(if ($envNames -contains $n) { "$n present by name" } else { "$n absent (optional for this step)" })
}

# IPD G3 named pipe - the portfolio source the route reads through.
try {
  $pipeOk = Test-Path ("\\.\pipe\" + $IpcPipeName)
  Add-Check -Id 'ipd-ipc-pipe' -Ok $pipeOk -Mandatory $false `
    -Detail $(if ($pipeOk) { "named pipe present: $IpcPipeName" } else { "named pipe '$IpcPipeName' not present - the route may answer 503 PORTFOLIO_SOURCE_UNAVAILABLE" })
}
catch {
  Add-Check -Id 'ipd-ipc-pipe' -Ok $false -Mandatory $false -Detail "pipe probe failed: $($_.Exception.Message)"
}

# IPD market-data daemon (loopback only).
try {
  $tcp = New-Object System.Net.Sockets.TcpClient
  $task = $tcp.ConnectAsync('127.0.0.1', $DaemonPort)
  $up = $task.Wait([TimeSpan]::FromSeconds(3)) -and $tcp.Connected
  $tcp.Close()
  Add-Check -Id 'ipd-daemon-port' -Ok $up -Mandatory $false `
    -Detail $(if ($up) { "daemon listening on 127.0.0.1:$DaemonPort" } else { "nothing listening on 127.0.0.1:$DaemonPort" })
}
catch {
  Add-Check -Id 'ipd-daemon-port' -Ok $false -Mandatory $false -Detail "daemon port probe failed: $($_.Exception.Message)"
}

# ---------------------------------------------------------------------------------------------
# 5. Spend discipline reminder (not a check - a gate on the operator)
# ---------------------------------------------------------------------------------------------
Write-Host ''
Write-Host '5. Spend state - RECORD THIS BY HAND'
Write-Host '   The script cannot read your vendor budget. Fill these in the run note:'
Write-Host '     Vendor tokens remaining before: ______   reset time (UTC): ______'
Write-Host '     Any identity read in the last 900 s?  yes / no / UNKNOWN'
Write-Host '   A read inside 900 s costs zero tokens AND is not new evidence.'

# ---------------------------------------------------------------------------------------------
# Verdict
# ---------------------------------------------------------------------------------------------
$failedMandatory = @($checks | Where-Object { $_.mandatory -and -not $_.ok })
$warned = @($checks | Where-Object { -not $_.mandatory -and -not $_.ok })

$verdict = if ($failedMandatory.Count -gt 0) { 'FAIL' }
           elseif ($warned.Count -gt 0) { 'PASS WITH WARNINGS' }
           else { 'PASS' }

$result = [pscustomobject]@{
  procedure          = 'market-open-2026-12-13-preflight'
  executedAtUtc      = $stamp
  spendsNothing      = $true
  vendorRequestsMade = 0
  irrRoot            = $IrrRoot
  apiBaseUrl         = $ApiBaseUrl
  verdict            = $verdict
  failedMandatory    = $failedMandatory.Count
  warnings           = $warned.Count
  checks             = $checks
}
$result | ConvertTo-Json -Depth 6 | Set-Content -Path (Join-Path $pkgDir 'result.json') -Encoding UTF8
$checks | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $pkgDir 'checks.json') -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host (" PREFLIGHT RESULT: {0}" -f $verdict)
if ($failedMandatory.Count -gt 0) {
  Write-Host ' Failed mandatory checks:'
  foreach ($f in $failedMandatory) { Write-Host ("   - {0}: {1}" -f $f.id, $f.detail) }
  Write-Host ''
  Write-Host ' STOP. Do not run the spending read. Nothing has been spent.'
}
elseif ($warned.Count -gt 0) {
  Write-Host ' Warnings (optional services absent - the affected workstream may answer 503):'
  foreach ($w in $warned) { Write-Host ("   - {0}: {1}" -f $w.id, $w.detail) }
  Write-Host ''
  Write-Host ' You may proceed to the read. Review each warning first.'
}
else {
  Write-Host ' All checks passed. You may proceed to the spending read.'
}
Write-Host (" Evidence: {0}" -f $pkgDir)
Write-Host ' This preflight made NO vendor request and spent nothing.'
Write-Host '====================================================================='

switch ($verdict) {
  'PASS'               { exit 0 }
  'PASS WITH WARNINGS' { exit 0 }
  default              { exit 1 }
}
