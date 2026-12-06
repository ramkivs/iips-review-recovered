# Windows PowerShell 5.1; run only on the owner's Windows host. See the accompanying runbook.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$EquiCoreRoot,
  [Parameter(Mandatory=$true)][string]$M2Package,
  [Parameter(Mandatory=$true)][string]$M2State,
  [Parameter(Mandatory=$true)][string]$CompanyId,
  [Parameter(Mandatory=$true)][ValidatePattern('^IN[A-Z0-9]{9}[0-9]$')][string]$Isin,
  [Parameter(Mandatory=$true)][ValidatePattern('^[A-Z0-9]{1,12}$')][string]$Series,
  [Parameter(Mandatory=$true)][ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$FromDate,
  [Parameter(Mandatory=$true)][ValidatePattern('^\d{4}-\d{2}-\d{2}$')][string]$ToDate,
  [int]$IrrPort = 8787
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows execution required.' }
$irr = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$ec = (Resolve-Path $EquiCoreRoot).Path
$null = Resolve-Path $M2Package; $null = Resolve-Path $M2State
if ([string]::IsNullOrWhiteSpace($env:IIPS_EQUICORE_TRANSPORT_TOKEN)) { throw 'Transport token is absent in this managed window; do not print it.' }
$token = $env:IIPS_EQUICORE_TRANSPORT_TOKEN
$root = Join-Path $env:LOCALAPPDATA 'IIPS\IRR-AC-05\LOCAL-ONLY-DO-NOT-PUBLISH'
$dir = Join-Path $root ((Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $dir -ErrorAction Stop | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Safe([string]$name, [string]$text) {
  if ($text.Contains($token)) { throw 'Refusing to save content containing the transport token.' }
  [IO.File]::WriteAllText((Join-Path $dir $name), $text, $utf8)
}
function Json($x) { return ($x | ConvertTo-Json -Depth 40) }
function Check($condition, [string]$message) { if (-not $condition) { $script:checkFailure = $message; throw 'Check failed' } }
$started = [DateTime]::UtcNow.ToString('o')
$result = 'BLOCKED'; $reason = 'Incomplete'; $stage = 'preflight'; $operation = 'none'; $phase = 'none'; $client = $null
try {
  Check (Test-Path (Join-Path $ec 'src/serving/iips_serve.py')) 'EquiCore serving source missing.'
  Check (Test-Path (Join-Path $irr 'frontend/node_modules/.bin/tsx.cmd')) 'Frontend dependencies not installed.'
  $irrHead = (& git -C $irr rev-parse HEAD); Check ($LASTEXITCODE -eq 0) 'IRR Git revision unavailable.'
  $ecHead = (& git -C $ec rev-parse HEAD); Check ($LASTEXITCODE -eq 0) 'EquiCore Git revision unavailable.'
  $irrStatus = (& git -C $irr status --porcelain); $ecStatus = (& git -C $ec status --porcelain)
  Save-Safe 'revisions.json' (Json @{ irrHead=$irrHead; equicoreHead=$ecHead; irrDirty=(-not [string]::IsNullOrWhiteSpace(($irrStatus -join ''))); equicoreDirty=(-not [string]::IsNullOrWhiteSpace(($ecStatus -join ''))); windows=[Environment]::OSVersion.VersionString; startedUtc=$started })
  $files = @('frontend/server/executive-transport.ts','frontend/server/market-data/equicoreTransport.ts','frontend/server/market-data/equicoreRoutes.ts','frontend/server/market-data/historicalConsumptionBoundary.ts','frontend/package-lock.json','tools/windows/irr-ac-05/Capture-IRR-AC-05.ps1')
  $hashes = @(); foreach ($f in $files) { $p = Join-Path $irr $f; if (Test-Path $p) { $hashes += @{ repository='IRR'; path=$f; sha256=(Get-FileHash -Algorithm SHA256 $p).Hash.ToLowerInvariant() } } }
  $hashes += @{ repository='EquiCore'; path='src/serving/iips_serve.py'; sha256=(Get-FileHash -Algorithm SHA256 (Join-Path $ec 'src/serving/iips_serve.py')).Hash.ToLowerInvariant() }
  Save-Safe 'source-hashes.json' (Json $hashes)
  $stage = 'listeners'
  $processes = @(); foreach ($port in @(8614,$IrrPort)) {
    $connections = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -eq '127.0.0.1' })
    Check ($connections.Count -eq 1) "Expected one IPv4 loopback listener on port $port."
    $proc = Get-CimInstance Win32_Process -Filter ("ProcessId = " + $connections[0].OwningProcess)
    $processes += @{ port=$port; pid=$proc.ProcessId; name=$proc.Name; executablePath=$proc.ExecutablePath; started=$proc.CreationDate.ToString('o') }
  }
  Save-Safe 'listeners.json' (Json $processes)
  $stage = 'M2 verification'
  $oldPath = $env:PYTHONPATH
  try {
    $env:PYTHONPATH = Join-Path $ec 'src'
    $verification = & python -m serving verify --package $M2Package --m2 2>&1 | Out-String
    $verifyExit = $LASTEXITCODE
  } finally { $env:PYTHONPATH = $oldPath }
  Save-Safe 'm2-verify.txt' ($verification + "`nexit=$verifyExit`n")
  Check ($verifyExit -eq 0) 'M2 full verification failed.'
  $v = $verification | ConvertFrom-Json
  Check ($v.result -eq 'pass' -and $v.verification -eq 'full' -and $v.manifest_sha256 -eq 'e7c7e4c8271f3a1c8ef42d76b926fe048a8997a342c92d89819eecd79e73b9dc') 'M2 verification identity mismatch.'
  $stage = 'HTTP capture'
  Add-Type -AssemblyName System.Net.Http
  $handler = New-Object System.Net.Http.HttpClientHandler; $handler.UseProxy = $false
  $client = New-Object System.Net.Http.HttpClient($handler); $client.Timeout = [TimeSpan]::FromMinutes(5)
  function Exchange([string]$name,[string]$url,[string]$body,[bool]$auth) {
    $script:operation = $name; $script:phase = 'request-construction'
    $method = if ($body) { [Net.Http.HttpMethod]::Post } else { [Net.Http.HttpMethod]::Get }
    # Record intent before network I/O. The request record contains no bearer value.
    $t = [DateTime]::UtcNow.ToString('o')
    Save-Safe ($name + '-request.json') (Json @{ utc=$t; method=$method.Method; url=$url; body=$(if ($body) { $body | ConvertFrom-Json } else { $null }); authorization=$(if ($auth) {'Bearer [REDACTED]'} else {'none'}) })
    $req = $null; $resp = $null
    try {
      $req = New-Object System.Net.Http.HttpRequestMessage($method,$url)
      if ($auth) { $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer',$token) }
      if ($body) { $req.Content = New-Object System.Net.Http.StringContent($body,$utf8,'application/json') }
      $script:phase = 'send-and-buffer-response'
      $resp = $client.SendAsync($req).GetAwaiter().GetResult()
      $script:phase = 'read-response'
      $bytes = $resp.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult(); $text = [Text.Encoding]::UTF8.GetString($bytes)
      if ($text.Contains($token)) { throw 'Response contains token; suppressed.' }
      $digest = if ($resp.Headers.Contains('X-Response-Digest')) { @($resp.Headers.GetValues('X-Response-Digest'))[0] } else { $null }
      $script:phase = 'save-response'
      Save-Safe ($name + '-response.json') $text
      Save-Safe ($name + '-http.json') (Json @{ receivedUtc=[DateTime]::UtcNow.ToString('o'); status=[int]$resp.StatusCode; responseDigestHeader=$digest })
      $script:phase = 'parse-response'
      return @{ status=[int]$resp.StatusCode; digest=$digest; json=($text | ConvertFrom-Json) }
    } finally { if ($req) { $req.Dispose() }; if ($resp) { $resp.Dispose() } }
  }
  $upHealth = Exchange 'equicore-health' 'http://127.0.0.1:8614/v1/health' '' $true
  $irHealth = Exchange 'irr-health' "http://127.0.0.1:$IrrPort/api/equicore/health" '' $false
  $operation = 'prepare-bars-bodies'; $phase = 'serialization'
  $upBody = Json @{ exchange='NSE_EQ'; frequency='1D'; adjustmentMode='RAW_UNADJUSTED'; isin=$Isin; series=$Series; from=$FromDate; to=$ToDate; limit=100; offset=0 }
  $irBody = Json @{ source='EQUICORE_NSE_EOD'; companyId=$CompanyId; securityId="ISIN:${Isin}:${Series}"; exchangeSegment='NSE_EQ'; interval='1D'; fromDate=$FromDate; toDate=$ToDate; limit=100; offset=0 }
  $up = Exchange 'equicore-bars' 'http://127.0.0.1:8614/v1/historical/bars' $upBody $true
  $ir = Exchange 'irr-bars' "http://127.0.0.1:$IrrPort/api/historical" $irBody $false
  $stage = 'response evaluation'
  Check ($upHealth.status -eq 200 -and $irHealth.status -eq 200 -and $up.status -eq 200 -and $ir.status -eq 200) 'HTTP exchange failed; inspect captured responses.'
  Check ($irHealth.json.data.status -eq 'READY' -and $irHealth.json.data.digestVerified -eq $true) 'IRR health not ready/digest-verified.'
  Check ($upHealth.json.package.manifest_sha256 -eq $v.manifest_sha256 -and $irHealth.json.data.package.manifest_sha256 -eq $v.manifest_sha256) 'Running service is not reporting verified M2 identity.'
  Check ($up.digest -and $up.digest -eq $up.json.responseDigest -and $up.digest -eq $ir.json.data.integrity.responseDigest -and $ir.json.data.integrity.digestVerified -eq $true) 'Digest header/body/IRR verification mismatch.'
  Check ($ir.json.data.source -eq 'EQUICORE_NSE_EOD' -and $ir.json.data.provenance.baselineManifestSha256 -eq $v.manifest_sha256 -and $ir.json.data.adjustment.isAdjusted -eq $false -and $ir.json.data.blended -eq $false -and $ir.json.data.fallbackAttempted -eq $false) 'IRR source or provenance mismatch.'
  Check ($up.json.returnedBarCount -gt 0 -and $ir.json.data.returnedBarCount -eq $up.json.returnedBarCount -and $ir.json.data.bars.Count -eq $up.json.rows.Count) 'No real bars or differing row count; choose a known M2 identity/date.'
  for ($i=0; $i -lt $up.json.rows.Count; $i++) {
    Check ($up.json.rows[$i].business_date -eq $ir.json.data.bars[$i].businessDate -and $up.json.rows[$i].source_file -eq $ir.json.data.bars[$i].sourceFile -and $up.json.rows[$i].source_line_number -eq $ir.json.data.bars[$i].sourceLineNumber -and $up.json.rows[$i].source_values.price_close -eq $ir.json.data.bars[$i].sourceValues.price_close) 'IRR bars differ from EquiCore row provenance or close.'
  }
  $result = 'LIVE_EXCHANGES_PASSED_REVIEW_REQUIRED'; $reason = 'CI, CAP-03, Windows checks and process/package provenance require independent review.'
} catch {
  # Only an allowlisted category is recorded; exception messages may contain secrets.
  $category = 'other'; $ex = $_.Exception
  while ($ex) {
    if ($ex -is [System.OperationCanceledException] -or $ex -is [System.TimeoutException]) { $category = 'timeout-or-cancellation'; break }
    if ($ex.GetType().FullName -eq 'System.Net.Http.HttpRequestException') { $category = 'http-request-error' }
    $ex = $ex.InnerException
  }
  $reason = 'Capture blocked or failed at ' + $stage + '.'
  if ($script:checkFailure) { $reason += ' ' + $script:checkFailure }
  Save-Safe 'failure.json' (Json @{ utc=[DateTime]::UtcNow.ToString('o'); stage=$stage; operation=$operation; phase=$phase; category=$category; timeoutSeconds=300 })
  Write-Warning $reason
}
finally {
  if ($client) { $client.Dispose() }
  Save-Safe 'result.json' (Json @{ result=$result; note=$reason; startedUtc=$started; finishedUtc=[DateTime]::UtcNow.ToString('o'); acceptance='NOT SATISFIED pending owner execution and evidence review' })
  $lines = @(Get-ChildItem -LiteralPath $dir -File | Sort-Object Name | ForEach-Object { (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() + '  ' + $_.Name })
  Save-Safe 'SHA256SUMS.txt' (($lines -join "`n") + "`n")
  Write-Host "Private evidence directory: $dir"
  Write-Host "Result: $result"
}
if ($result -ne 'LIVE_EXCHANGES_PASSED_REVIEW_REQUIRED') { exit 1 }
