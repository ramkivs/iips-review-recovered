<#
.SYNOPSIS
  W20 CHECK 2 — dispatch the two persistent failures FIRST, alone, and record whether the
  outcome differs from the outcome at the end of a 65-identity run.
  SPENDS MARKET-DATA BUDGET. Two requests maximum. Asks before it does.

.DESCRIPTION
    powershell -ExecutionPolicy Bypass -File .\41-W20-CHECK2-ISOLATED-DISPATCH.ps1 `
      -ApiBaseUrl 'http://127.0.0.1:8787'

  WHY THIS IS THE DECISIVE CHECK

    Doc 22 establishes that g2:36 and g2:51 failed in EVERY capture, while 63 other rows went
    from served to stale. Two hypotheses survive, and they have opposite fixes:

      INSTRUMENT   the provider will never return a quote for this id to this account
      ORDERING     the row fails because of WHEN it is dispatched, not what it is

    No artefact can separate them, because the dispatch position was never recorded - there is
    no vendor-call counter in any output, only per-identity attempt counts. So position had no
    evidence either way.

    This creates the evidence. Two requests, first in a fresh process, nothing else in flight.

  THE COMPARISON TABLE, fixed in advance so the result cannot be reinterpreted after the fact

    | outcome now            | outcome at position 52/65 | reading                          |
    |------------------------|---------------------------|----------------------------------|
    | INSTRUMENT_NOT_IN_RESPONSE | INSTRUMENT_NOT_IN_RESPONSE | INSTRUMENT. Decisive.       |
    | quote returned         | RATE_LIMITED              | ORDERING. Decisive.              |
    | RATE_LIMITED           | RATE_LIMITED              | INCONCLUSIVE - budget already low|
    | RATE_LIMITED           | INSTRUMENT_NOT_IN_RESPONSE| INCONCLUSIVE - different failure |
    | anything else          | -                         | read the code, do not force a fit|

    A RATE_LIMITED result here is NOT a null result to be explained away, and it is not
    evidence for either hypothesis. It is the check failing to test what it intended, and the
    record must say so.

  HONEST LIMIT OF A POSITIVE ORDERING RESULT

    If both succeed first in sequence, that proves the instrument is serveable. It does NOT
    prove a 65-identity capture can reach 65/65: the ordering effect would still be present in
    the full run. It locates the problem. It does not remove it.

  OUTPUT  <OutDir>\check2-<stamp>.json / .txt     EXIT 0 = ran, 1 = refused, 2 = bad args
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateNotNullOrEmpty()][string]$OutDir = "G:\IIPS-Evidence\W12\W20-CHECKS",
  [int]$TimeoutSeconds = 60,
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

$targets = @(
  [pscustomobject]@{
    rowId = 'g2:36'; symbol = 'KMSUGAR'
    companyId = 'EQ_KMSUGAR_IN'; securityId = 'ISIN:INE157H01023:EQ'; exchangeSegment = 'NSE_EQ'
    atEndOfRun = 'RATE_LIMITED'
  }
  [pscustomobject]@{
    rowId = 'g2:51'; symbol = 'SALASAR'
    companyId = 'EQ_SALASAR_IN'; securityId = 'ISIN:INE170V01027:EQ'; exchangeSegment = 'NSE_EQ'
    atEndOfRun = 'RATE_LIMITED'
  }
)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 CHECK 2 - ISOLATED DISPATCH, NOTHING ELSE IN FLIGHT'
Write-Host ' THIS SPENDS MARKET-DATA BUDGET: 2 requests.'
Write-Host '====================================================================='
Write-Host ''
Write-Host ' Both rows were RATE_LIMITED at the end of a 65-identity run.'
Write-Host ' This asks what they do when they go FIRST, on an untouched budget.'
Write-Host ''
Write-Host ' EXPECTED COMPARISON (fixed before the run, not after):'
Write-Host '   INSTRUMENT_NOT_IN_RESPONSE now -> INSTRUMENT, decisive'
Write-Host '   quote returned now             -> ORDERING, decisive'
Write-Host '   RATE_LIMITED now               -> INCONCLUSIVE, not a result'
Write-Host ''
Write-Host ' Do not start other market-data work while this runs. The point is an untouched budget.'
Write-Host ''

if (-not $ConfirmRun) {
  $answer = Read-Host ' Spend 2 market-data requests now? [y/N]'
  if ($answer -notmatch '^(y|yes)$') {
    Write-Host ''
    Write-Host 'Not run. Nothing was spent.'
    exit 1
  }
}

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

$results = @()
$ordinal = 0
foreach ($t in $targets) {
  $ordinal++
  $body = @{
    companyId       = $t.companyId
    securityId      = $t.securityId
    exchangeSegment = $t.exchangeSegment
  } | ConvertTo-Json -Compress

  $status = $null; $raw = ''; $err = $null
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  # Sequential and deliberate. No parallelism: the whole point is ordering, so the two must not
  # race, and the first must be unambiguous about being first.
  #
  # The failure body is the evidence. `GetResponseStream()` is a .NET Framework API that does not
  # exist on PowerShell 7's HttpResponseMessage, so the previous form silently discarded every
  # 4xx/5xx envelope. Same defect as 40; fixed the same way.
  $psMajor = $PSVersionTable.PSVersion.Major
  try {
    $iwr = @{
      Uri = "$ApiBaseUrl/api/dhan/quotes"; Method = 'Post'
      ContentType = 'application/json'; Body = $body
      TimeoutSec = $TimeoutSeconds; ErrorAction = 'Stop'
    }
    if ($psMajor -ge 7) { $iwr['SkipHttpErrorCheck'] = $true } else { $iwr['UseBasicParsing'] = $true }
    $resp = Invoke-WebRequest @iwr
    $status = [int]$resp.StatusCode
    $raw = [string]$resp.Content
  } catch {
    $err = $_.Exception.Message
    if ($_.Exception.Response) { try { $status = [int]$_.Exception.Response.StatusCode } catch { $status = $null } }
    try { if ($_.ErrorDetails -and $_.ErrorDetails.Message) { $raw = [string]$_.ErrorDetails.Message } } catch { }
    if (-not $raw) {
      try {
        if ($_.Exception.Response -and $_.Exception.Response.Content) {
          $raw = $_.Exception.Response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        }
      } catch { }
    }
  }
  $sw.Stop()

  $code = $null; $message = $null; $identityFailure = $null
  $bodyWasAvailable = [bool]$raw
  if ($raw) {
    try {
      $j = $raw | ConvertFrom-Json
      if ($j.error) {
        $code = $j.error.code; $message = $j.error.message
        if ($null -ne $j.error.identityFailure) { $identityFailure = [bool]$j.error.identityFailure }
      } elseif ($j.data) { $code = 'QUOTE_RETURNED' }
      else { $code = 'UNRECOGNISED_ENVELOPE' }
    } catch { $code = 'UNPARSEABLE_RESPONSE' }
  } else {
    $code = switch ($status) {
      200 { 'QUOTE_RETURNED' }
      429 { 'RATE_LIMITED' }
      502 { 'GATEWAY_502_BODY_NOT_CAPTURED' }
      503 { 'TRANSPORT_NOT_CONFIGURED' }
      504 { 'TIMEOUT' }
      default { if ($null -eq $status) { 'NO_RESPONSE' } else { "HTTP_$status" } }
    }
    $code = "$code (INFERRED FROM STATUS - body not captured)"
  }

  $results += [pscustomobject]@{
    order = $ordinal
    rowId = $t.rowId; symbol = $t.symbol
    companyId = $t.companyId; securityId = $t.securityId
    atEndOfRun = $t.atEndOfRun
    httpStatus = $status; code = $code; message = $message
    identityFailure = $identityFailure; bodyWasAvailable = $bodyWasAvailable
    rawBody = $raw
    transportError = $err; elapsedMs = $sw.ElapsedMilliseconds
  }

  Write-Host ''
  Write-Host (" #{0}  {1} {2}" -f $ordinal, $t.rowId, $t.symbol)
  Write-Host ("   HTTP    : {0}" -f $status)
  Write-Host ("   code    : {0}   (at end of a 65-run it was {1})" -f $(if ($code) { $code } else { '(none)' }), $t.atEndOfRun)
  if ($message) { Write-Host ("   message : {0}" -f $message) }
  if ($err) { Write-Host ("   error   : {0}" -f $err) }
  Write-Host ("   elapsed : {0} ms" -f $sw.ElapsedMilliseconds)
}

# ---- classify against the pre-committed table -----------------------------------------
$served  = @($results | Where-Object { $_.code -eq 'QUOTE_RETURNED' })
$noQuote = @($results | Where-Object { $_.code -match 'INSTRUMENT_NOT_IN_RESPONSE' })
$noResp  = @($results | Where-Object { $null -eq $_.httpStatus })
$rate    = @($results | Where-Object { $_.code -match '^RATE_LIMITED' -or $_.httpStatus -eq 429 })
$gateway = @($results | Where-Object { $_.httpStatus -eq 502 })
$mapping = @($results | Where-Object { $_.identityFailure -eq $true })

$reading = 'INCONCLUSIVE'
$reason = ''
if ($noResp.Count -gt 0) {
  $reason = 'A request failed before any HTTP status was returned. The API did not answer; nothing about the instruments was tested.'
} elseif ($mapping.Count -gt 0) {
  $reading = 'MAPPING'
  $reason = 'At least one companyId could not be mapped (identityFailure). That is a defect in the identity/instrument source, not a vendor result.'
} elseif ($gateway.Count -gt 0) {
  $reason = 'The API answered 502 - IPD or the provider failed behind it. Read the per-row code; a 502 is not "no connection" and not a W20 result.'
} elseif ($served.Count -eq 2) {
  $reading = 'ORDERING'
  $reason = 'Both were served first in sequence. They are serveable; the failure is positional. This does NOT prove a 65-identity capture reaches 65/65 - the ordering effect is still present in a full run.'
} elseif ($noQuote.Count -eq 2) {
  $reading = 'INSTRUMENT'
  $reason = 'Both returned no quote with an untouched budget and nothing else in flight. Positional pressure is eliminated; this is a property of the instruments.'
} elseif ($rate.Count -gt 0) {
  $reason = 'At least one was rate limited even first in sequence. That is the check failing to test what it intended, NOT evidence for either hypothesis. Report it as inconclusive and re-run after the budget window resets.'
} else {
  $reason = 'Mixed or unexpected codes. Read the per-row codes; do not force them into a hypothesis.'
}

Write-Host ''
Write-Host '====================================================================='
Write-Host (" READING: {0}" -f $reading)
Write-Host '====================================================================='
Write-Host (" {0}" -f $reason)
Write-Host ''
if ($reading -eq 'INSTRUMENT') {
  Write-Host ' The instrument is not served. Record that as the finding and close the'
  Write-Host ' coverage question as a bounded labelled partial: 63 of 65, two instruments'
  Write-Host ' not served, both named, with this evidence behind them.'
} elseif ($reading -eq 'ORDERING') {
  Write-Host ' Do NOT conclude W20 is solved. A full 65-identity capture still carries the'
  Write-Host ' ordering effect. What this establishes is that pacing, not coverage, is the'
  Write-Host ' open engineering question.'
} elseif ($reading -eq 'INCONCLUSIVE') {
  Write-Host ' Nothing was established. Do not record this as a W20 result.'
}

$out = [pscustomobject]@{
  procedure = 'w20-check2-isolated-dispatch'
  stamp = $stamp
  apiBaseUrl = $ApiBaseUrl
  requestsMade = $results.Count
  dispatchOrder = 'sequential; target 1 was the FIRST market-data request of this process'
  results = $results
  reading = $reading
  reason = $reason
  precommittedTable = @(
    'INSTRUMENT_NOT_IN_RESPONSE first in sequence -> INSTRUMENT, decisive'
    'quote returned first in sequence -> ORDERING, decisive'
    'RATE_LIMITED first in sequence -> INCONCLUSIVE, not a result'
  )
  doesNotEstablish = @(
    'That a full 65-identity capture can reach 65/65 - an ORDERING result does not remove the effect.'
    'Whether the instrument trades on the venue.'
    'Whether the instrument is in scope for this account.'
  )
}
$jsonPath = Join-Path $OutDir "check2-$stamp.json"
$out | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$txt = @()
$txt += "W20 CHECK 2 - $stamp"
$txt += "requests made: $($results.Count)"
$txt += "READING: $reading"
$txt += ''
$txt += ($results | ForEach-Object { "  #{0} {1} {2,-8} HTTP {3,-4} now={4,-28} at-end-of-run={5}" -f $_.order, $_.rowId, $_.symbol, $_.httpStatus, $_.code, $_.atEndOfRun })
$txt += ''
$txt += $reason
$txt += ''
$txt += 'does not establish:'
$txt += ($out.doesNotEstablish | ForEach-Object { "  - $_" })
$txtPath = Join-Path $OutDir "check2-$stamp.txt"
Set-Content -LiteralPath $txtPath -Value ($txt -join "`r`n") -Encoding UTF8

Write-Host ''
Write-Host (" Evidence: {0}" -f $jsonPath)
Write-Host ("           {0}" -f $txtPath)
Write-Host '====================================================================='
exit 0
