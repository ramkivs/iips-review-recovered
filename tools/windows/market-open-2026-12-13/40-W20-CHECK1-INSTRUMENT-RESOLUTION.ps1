<#
.SYNOPSIS
  W20 CHECK 1 — do the two stubborn identities resolve to a usable Dhan instrument?
  SPENDS MARKET-DATA BUDGET. Two requests maximum. Asks before it does.

.DESCRIPTION
  Run from anywhere.

    powershell -ExecutionPolicy Bypass -File .\40-W20-CHECK1-INSTRUMENT-RESOLUTION.ps1 `
      -ApiBaseUrl 'http://127.0.0.1:8787'

  Answer given, then it proceeds:
    powershell -ExecutionPolicy Bypass -File .\40-W20-CHECK1-INSTRUMENT-RESOLUTION.ps1 `
      -ApiBaseUrl 'http://127.0.0.1:8787' -ConfirmRun

  WHAT THIS ACTUALLY CHECKS, AND AN IMPORTANT CORRECTION TO DOC 23

    Doc 23 said to look up the numeric `dhanSecurityId` for these two companyIds. That lookup
    is NOT where the answer lives, and this script does not attempt it.

    Verified: IRR never handles a numeric Dhan security id at all - `dhanSecurityId` appears
    nowhere in the IRR server outside a synthetic test fixture. The identity IRR sends is the
    canonical `ISIN:<isin>:<series>`. The numeric id is resolved by IPD, which holds the Dhan
    instrument master. So the map cannot be read out of IRR or out of Git, and asking for it
    would produce nothing.

    What is checkable is the thing that matters: whether IPD can resolve BOTH of these
    companyIds and return a quote for each. That is exactly the question the W20 residual
    raises, and it is answerable with two requests.

  WHAT EACH OUTCOME MEANS

    both 200                      IPD resolves both. The instrument mapping is NOT the blocker.
                                  The W20 residual is about the vendor response or the dispatch
                                  sequence -> proceed to Check 2.
    either INSTRUMENT_NOT_IN_RESPONSE
                                  IPD has a mapping but the provider returned no quote block for
                                  it. The instrument is not served. This is a complete finding.
    either UNRESOLVED / mapping code
                                  IPD cannot map the companyId at all. The blocker is IPD's
                                  instrument master, and the fix is there, not in IRR.
    either RATE_LIMITED           proves nothing about the instrument - say so, do not interpret.
    connection refused / 503      IPD daemon or transport not configured. Not a W20 result.

  WHY IT ASKS FIRST. This spends provider budget. The prompt exists because the cost is real,
  not as a ceremony - one line, and -ConfirmRun skips it for unattended re-runs.

  OUTPUT  <OutDir>\check1-<stamp>.json  and  .txt      EXIT 0 = ran, 1 = refused, 2 = bad args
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

# The two identities that failed in EVERY capture. companyId values are from the
# W12 identity-roster resolution record (rows 36 and 51), not invented here.
$targets = @(
  [pscustomobject]@{
    rowId = 'g2:36'; rosterRow = '36:KMSUGAR'; symbol = 'KMSUGAR'
    companyId = 'EQ_KMSUGAR_IN'; securityId = 'ISIN:INE157H01023:EQ'; exchangeSegment = 'NSE_EQ'
    observedCodes = 'RATE_LIMITED (run B r6) / INSTRUMENT_NOT_IN_RESPONSE (run C r2)'
  }
  [pscustomobject]@{
    rowId = 'g2:51'; rosterRow = '51:SALASAR'; symbol = 'SALASAR'
    companyId = 'EQ_SALASAR_IN'; securityId = 'ISIN:INE170V01027:EQ'; exchangeSegment = 'NSE_EQ'
    observedCodes = 'RATE_LIMITED (run B r6 and run C r2)'
  }
)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 CHECK 1 - INSTRUMENT RESOLUTION FOR THE TWO PERSISTENT FAILURES'
Write-Host ' THIS SPENDS MARKET-DATA BUDGET: 2 requests.'
Write-Host '====================================================================='
Write-Host ''
foreach ($t in $targets) {
  Write-Host ("   {0}  {1,-8}  {2}" -f $t.rowId, $t.symbol, $t.securityId)
  Write-Host ("           companyId {0}  segment {1}" -f $t.companyId, $t.exchangeSegment)
  Write-Host ("           observed previously: {0}" -f $t.observedCodes)
}
Write-Host ''
Write-Host ' Route: POST /api/dhan/quotes  { companyId, securityId, exchangeSegment }'
Write-Host (" API  : {0}" -f $ApiBaseUrl)
Write-Host ''
Write-Host ' WHAT THIS ANSWERS: can IPD resolve each companyId and return a quote?'
Write-Host ' What it does NOT answer: whether the instrument trades, or is in scope for the account.'
Write-Host ''

if (-not $ConfirmRun) {
  $answer = Read-Host ' Spend 2 market-data requests now? [y/N]'
  if ($answer -notmatch '^(y|yes)$') {
    Write-Host ''
    Write-Host 'Not run. Nothing was spent.'
    Write-Host 'Re-run with -ConfirmRun to skip this prompt.'
    exit 1
  }
}

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

$results = @()
foreach ($t in $targets) {
  $body = @{
    companyId       = $t.companyId
    securityId      = $t.securityId
    exchangeSegment = $t.exchangeSegment
  } | ConvertTo-Json -Compress

  $status = $null; $raw = ''; $err = $null
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    $resp = Invoke-WebRequest -Uri "$ApiBaseUrl/api/dhan/quotes" -Method Post `
      -ContentType 'application/json' -Body $body -TimeoutSec $TimeoutSeconds `
      -ErrorAction Stop -UseBasicParsing
    $status = [int]$resp.StatusCode
    $raw = $resp.Content
  } catch {
    $err = $_.Exception.Message
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      try {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $raw = $reader.ReadToEnd(); $reader.Close()
      } catch { $raw = '' }
    }
  }
  $sw.Stop()

  # Pull a code out of the envelope without assuming one shape.
  $code = $null; $message = $null
  if ($raw) {
    try {
      $j = $raw | ConvertFrom-Json
      if ($j.error) { $code = $j.error.code; $message = $j.error.message }
      elseif ($j.data) { $code = 'QUOTE_RETURNED' }
    } catch { $code = 'UNPARSEABLE_RESPONSE' }
  }
  if (-not $code -and $err) { $code = 'NO_RESPONSE' }

  $results += [pscustomobject]@{
    rowId = $t.rowId; symbol = $t.symbol; companyId = $t.companyId
    securityId = $t.securityId; exchangeSegment = $t.exchangeSegment
    httpStatus = $status; code = $code; message = $message
    transportError = $err; elapsedMs = $sw.ElapsedMilliseconds
  }

  Write-Host ''
  Write-Host (" {0} {1}" -f $t.rowId, $t.symbol)
  Write-Host ("   HTTP    : {0}" -f $status)
  Write-Host ("   code    : {0}" -f $(if ($code) { $code } else { '(none)' }))
  if ($message) { Write-Host ("   message : {0}" -f $message) }
  if ($err) { Write-Host ("   error   : {0}" -f $err) }
  Write-Host ("   elapsed : {0} ms" -f $sw.ElapsedMilliseconds)
}

# ---- verdict, with the two things this cannot conclude --------------------------------
$bothServed = @($results | Where-Object { $_.code -eq 'QUOTE_RETURNED' }).Count -eq 2
$anyMapping = @($results | Where-Object { $_.code -match 'UNRESOLVED_INSTRUMENT|MALFORMED_INSTRUMENT_MAPPING|CONFLICTING' }).Count -gt 0
$anyRate = @($results | Where-Object { $_.code -eq 'RATE_LIMITED' }).Count -gt 0
$anyNoQuote = @($results | Where-Object { $_.code -eq 'INSTRUMENT_NOT_IN_RESPONSE' }).Count -gt 0
$transportDown = @($results | Where-Object { $_.code -eq 'NO_RESPONSE' }).Count -gt 0

Write-Host ''
Write-Host '====================================================================='
Write-Host ' VERDICT'
Write-Host '====================================================================='
if ($transportDown) {
  Write-Host ' INCONCLUSIVE - a request got no response at all.'
  Write-Host ' The API or IPD daemon is not answering. This is not a W20 result; fix the'
  Write-Host ' connection and re-run. Nothing about the instruments was tested.'
} elseif ($bothServed) {
  Write-Host ' IPD RESOLVED BOTH AND RETURNED A QUOTE FOR EACH.'
  Write-Host ''
  Write-Host ' The instrument mapping is NOT the blocker. Combined with doc 22 (these two'
  Write-Host ' failed in every capture while 63 others were served), the remaining'
  Write-Host ' explanation is the provider response or the dispatch sequence.'
  Write-Host ' NEXT: Check 2 - run 41-W20-CHECK2-ISOLATED-DISPATCH.ps1.'
} elseif ($anyMapping) {
  Write-Host ' IPD COULD NOT MAP AT LEAST ONE COMPANY.'
  Write-Host ' The blocker is IPD''s instrument master, not IRR and not the vendor.'
  Write-Host ' Record it as a mapping defect and stop - do not retry.'
} elseif ($anyNoQuote) {
  Write-Host ' MAPPED, BUT THE PROVIDER RETURNED NO QUOTE FOR IT.'
  Write-Host ' This is the complete finding: the instrument is not served by the provider.'
  Write-Host ' It does not establish WHY (suspension, illiquidity, account scope).'
} elseif ($anyRate) {
  Write-Host ' INCONCLUSIVE - at least one request was rate limited.'
  Write-Host ' A rate limit says nothing about the instrument. Do not read this as a result;'
  Write-Host ' re-run later, or proceed straight to Check 2 which is designed for this.'
} else {
  Write-Host ' INCONCLUSIVE - see the per-row codes above.'
}

$out = [pscustomobject]@{
  procedure = 'w20-check1-instrument-resolution'
  stamp = $stamp
  apiBaseUrl = $ApiBaseUrl
  requestsMade = $results.Count
  targets = $results
  verdict = [pscustomobject]@{
    bothServed = $bothServed
    anyMappingFailure = $anyMapping
    anyRateLimited = $anyRate
    anyNoQuote = $anyNoQuote
    transportDown = $transportDown
  }
  doesNotEstablish = @(
    'Whether the instrument trades on the venue - that is the exchange listing, not this.'
    'Whether the instrument is in scope for this account - a permission restriction and a venue absence produce the same code.'
    'Anything about the 63 rows that were served.'
  )
}
$jsonPath = Join-Path $OutDir "check1-$stamp.json"
$out | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8
$txtPath = Join-Path $OutDir "check1-$stamp.txt"
@(
  "W20 CHECK 1 - $stamp"
  "requests made: $($results.Count)"
  ''
  ($results | ForEach-Object { "{0} {1,-8} HTTP {2,-4} {3}" -f $_.rowId, $_.symbol, $_.httpStatus, $_.code })
  ''
  'does not establish:'
  $out.doesNotEstablish | ForEach-Object { "  - $_" }
) -join "`r`n" | Set-Content -LiteralPath $txtPath -Encoding UTF8

Write-Host ''
Write-Host (" Evidence: {0}" -f $jsonPath)
Write-Host ("           {0}" -f $txtPath)
Write-Host (" Requests spent: {0} of a 65-per-capture budget." -f $results.Count)
Write-Host '====================================================================='
exit 0
