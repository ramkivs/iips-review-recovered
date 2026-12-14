<#
.SYNOPSIS
  W20 — ask the identity service whether a mapping exists for the two absent instruments.
  A RESOLUTION call, not a quote call. Does not consume the market-data quote budget.

.DESCRIPTION
    powershell -ExecutionPolicy Bypass -File .\42-W20-IDENTITY-RESOLVE-PROBE.ps1 `
      -ApiBaseUrl 'http://127.0.0.1:8787'

  WHY THIS ROUTE AND NOT /api/dhan/quotes

    A quote for these two instruments cannot come back, so a quote call cannot distinguish
    "no mapping" from "mapped but the response omitted it". Both look like
    INSTRUMENT_NOT_IN_RESPONSE.

    POST /api/dhan/identity/resolve asks a DIFFERENT question: does the identity service
    produce a qualified security identity for this (companyId, exchange, securityId)? It
    forwards to IPD's /v1/identity/resolve (dhanIdentityTransport.ts:21-28) and does not depend
    on the instrument being quotable. That is exactly the gap the quote route leaves.

  THE TWO OUTCOMES, FIXED BEFORE THE CALL SO THEY CANNOT BE REINTERPRETED

    UNRESOLVED  The identity chain breaks here too. Consistent with, and a second independent
                confirmation of, absence from the master corpus. The residual belongs to the
                provider corpus, not to identity resolution.

    QUALIFIED   A mapping EXISTS and the quote response still omits it. That is a different and
                worse defect: it would move the question from "the provider does not have this
                instrument" to "something is dropping it between mapping and response".

  THE THIRD POSSIBLE RESULT, which must not be read as either

    A 502/503/401 or a timeout means the PROBE failed, not that the mapping does. That is a
    property of the connection, and the script says so instead of guessing.

  WHAT THIS STILL WILL NOT TELL YOU

    Whether the scrip is suspended, delisted, renamed to a new ISIN, trading in a series other
    than EQ, or outside the subscribed feed. All of those produce the same absence. This probe
    decides WHICH SYSTEM owns the residual, not why the instrument is missing from the venue.

  OUTPUT  <OutDir>\resolve-<stamp>.json / .txt
  EXIT    0 = ran   1 = refused   2 = bad arguments
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$ApiBaseUrl = 'http://127.0.0.1:8787',
  [ValidateNotNullOrEmpty()][string]$OutDir = "G:\IIPS-Evidence\W12\W20-CHECKS",
  [int]$TimeoutSeconds = 30,
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

# exchange is 'NSE' | 'BSE' here, not the 'NSE_EQ' segment used by the quote route.
# Verified against isExchange() in dhanIdentityTransport.ts:76-78.
$targets = @(
  [pscustomobject]@{
    rowId = 'g2:36'; symbol = 'KMSUGAR'
    companyId = 'EQ_KMSUGAR_IN'; securityId = 'ISIN:INE157H01023:EQ'; exchange = 'NSE'
    corpusRecordCount = 0
  }
  [pscustomobject]@{
    rowId = 'g2:51'; symbol = 'SALASAR'
    companyId = 'EQ_SALASAR_IN'; securityId = 'ISIN:INE170V01027:EQ'; exchange = 'NSE'
    corpusRecordCount = 0
  }
)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 - IDENTITY RESOLVE PROBE'
Write-Host ' Resolution call. Not a quote call. 2 requests.'
Write-Host '====================================================================='
Write-Host ''
Write-Host ' Both ISINs have exactISINRecordCount = 0 in the 2,250-record provider corpus'
Write-Host ' (B06, 2026-11-06). This asks whether the identity service maps them anyway.'
Write-Host ''
Write-Host ' EXPECTED READINGS (fixed before the call):'
Write-Host '   UNRESOLVED -> chain breaks here too; confirms absence from the master'
Write-Host '   QUALIFIED  -> a mapping EXISTS and the quote response drops it; worse defect'
Write-Host '   5xx / auth -> the PROBE failed; says nothing about the mapping'
Write-Host ''

if (-not $ConfirmRun) {
  $answer = Read-Host ' Issue 2 identity-resolve requests now? [y/N]'
  if ($answer -notmatch '^(y|yes)$') { Write-Host 'Not run.'; exit 1 }
}

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

# Body sent to the API. { companyId, exchange, securityId } only - the route rejects anything else
# ("Resolve accepts companyId, exchange, and securityId only."), so no extra field is added later.
$results = @()
foreach ($t in $targets) {
  $body = @{ companyId = $t.companyId; exchange = $t.exchange; securityId = $t.securityId } | ConvertTo-Json -Compress

  $status = $null; $raw = ''; $err = $null
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $psMajor = $PSVersionTable.PSVersion.Major
  try {
    $iwr = @{
      Uri = "$ApiBaseUrl/api/dhan/identity/resolve"; Method = 'Post'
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

  # THE VERDICT LIVES ONE LEVEL DOWN. The route answers 200 with
  #   { data: <IPD outcome>, provenance: { authority:'IPD', mode:'SNAPSHOT', ... } }
  # (dhanIdentityTransport.ts:306). The first version read $j.status at the TOP level, found
  # nothing there, and reported UNRECOGNISED_ENVELOPE on a completely successful call. The
  # request was fine; the parser was looking at the wrapper instead of the payload.
  #
  # The outcome may also arrive unwrapped from other callers, so both shapes are accepted rather
  # than assuming one.
  $verdict = $null; $reason = $null; $details = $null; $identity = $null; $apiCode = $null
  $provenance = $null; $envelopeKeys = $null
  if ($raw) {
    try {
      $j = $raw | ConvertFrom-Json
      $envelopeKeys = @($j.PSObject.Properties.Name) -join ','
      if ($j.error) { $apiCode = $j.error.code; $reason = $j.error.message }

      # Unwrap: prefer data when present, else use the object itself.
      $payload = if ($null -ne $j.data) { $j.data } else { $j }
      if ($null -ne $j.provenance) { $provenance = (@($j.provenance.PSObject.Properties | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join ' ') }

      if ($null -ne $payload.status) {
        $verdict = [string]$payload.status
        $reason = $payload.reason
        $details = $payload.details
        if ($null -ne $payload.securityIdentity) {
          $identity = ('isin={0} series={1} securityId={2}' -f $payload.securityIdentity.isin, $payload.securityIdentity.series, $payload.securityIdentity.securityId)
        }
        if ($null -ne $payload.companyId) { $identity = "$identity companyId=$($payload.companyId) exchange=$($payload.exchange)" }
      } elseif (-not $apiCode) {
        # 200 with a body we do not recognise. Say what we actually saw rather than guessing.
        $verdict = 'UNRECOGNISED_ENVELOPE'
        $details = "envelope keys: $envelopeKeys"
      }
    } catch {
      $verdict = 'UNPARSEABLE_RESPONSE'
      $details = $_.Exception.Message
    }
  } else {
    $verdict = switch ($status) {
      200 { 'EMPTY_200' }
      401 { 'PROBE_FAILED_AUTH' }
      403 { 'PROBE_FAILED_AUTH' }
      404 { 'PROBE_FAILED_ROUTE' }
      502 { 'PROBE_FAILED_IPD' }
      503 { 'PROBE_FAILED_TRANSPORT_NOT_CONFIGURED' }
      504 { 'PROBE_FAILED_TIMEOUT' }
      default { if ($null -eq $status) { 'PROBE_FAILED_NO_RESPONSE' } else { "PROBE_FAILED_HTTP_$status" } }
    }
  }

  $results += [pscustomobject]@{
    rowId = $t.rowId; symbol = $t.symbol; companyId = $t.companyId; securityId = $t.securityId
    corpusRecordCount = $t.corpusRecordCount
    httpStatus = $status; verdict = $verdict; reason = $reason; details = $details
    securityIdentity = $identity; apiCode = $apiCode
    provenance = $provenance; envelopeKeys = $envelopeKeys
    rawBody = $raw; transportError = $err; elapsedMs = $sw.ElapsedMilliseconds
  }

  Write-Host ''
  Write-Host (" {0} {1}" -f $t.rowId, $t.symbol)
  Write-Host ("   HTTP     : {0}   ({1} ms)" -f $status, $sw.ElapsedMilliseconds)
  Write-Host ("   verdict  : {0}" -f $(if ($verdict) { $verdict } else { '(none)' }))
  if ($reason) { Write-Host ("   reason   : {0}" -f $reason) }
  if ($details) { Write-Host ("   details  : {0}" -f $details) }
  if ($identity) { Write-Host ("   identity : {0}" -f $identity) }
  if ($apiCode) { Write-Host ("   api code : {0}" -f $apiCode) }
  if ($provenance) { Write-Host ("   provenance: {0}" -f $provenance) }
  if ($verdict -eq 'UNRECOGNISED_ENVELOPE' -and $details) { Write-Host ("   saw      : {0}" -f $details) }
}

# ---- classify ------------------------------------------------------------------------
$qualified  = @($results | Where-Object { $_.verdict -eq 'QUALIFIED' })
$unresolved = @($results | Where-Object { $_.verdict -eq 'UNRESOLVED' -or $_.verdict -eq 'AMBIGUOUS' })
$probeFail  = @($results | Where-Object { $_.verdict -like 'PROBE_FAILED_*' -or $_.verdict -eq 'UNRECOGNISED_ENVELOPE' -or $_.verdict -eq 'UNPARSEABLE_RESPONSE' -or $_.verdict -eq 'EMPTY_200' })

Write-Host ''
Write-Host '====================================================================='
Write-Host ' READING'
Write-Host '====================================================================='
if ($probeFail.Count -gt 0) {
  Write-Host ' INCONCLUSIVE - at least one probe did not produce an identity verdict.'
  Write-Host ' That is the PROBE failing, not the mapping. Read the HTTP status above:'
  Write-Host ' 401/403 auth, 502 IPD behind the API, 503 transport not configured, 504 timeout.'
  Write-Host ' Nothing about these instruments was established.'
} elseif ($qualified.Count -gt 0 -and $unresolved.Count -eq 0) {
  Write-Host ' QUALIFIED ON EVERY PROBE - this is the worse outcome, and it is informative.'
  Write-Host ''
  Write-Host ' A mapping EXISTS for an instrument that has zero records in the quote corpus and'
  Write-Host ' returns no quote. The question therefore moves from "the provider does not have'
  Write-Host ' this instrument" to "something drops it between mapping and response".'
  Write-Host ''
  Write-Host ' Do NOT record this as confirmation of the corpus explanation. Doc 25 predicted'
  Write-Host ' UNRESOLVED. If it is QUALIFIED, that prediction was wrong and the record must say so.'
} elseif ($unresolved.Count -eq $results.Count) {
  Write-Host ' UNRESOLVED ON EVERY PROBE - confirms the absence, as predicted in doc 25.'
  Write-Host ''
  Write-Host ' Two independent observations now agree: zero records in the quote corpus, and no'
  Write-Host ' qualified identity. The residual belongs to the provider corpus, not to IRR or IPD.'
} else {
  Write-Host ' MIXED - read the per-row verdicts. Do not average them into one conclusion.'
}

$out = [pscustomobject]@{
  procedure = 'w20-identity-resolve-probe'
  stamp = $stamp
  apiBaseUrl = $ApiBaseUrl
  requestsMade = $results.Count
  route = 'POST /api/dhan/identity/resolve'
  results = $results
  precommittedReadings = @(
    'UNRESOLVED -> chain breaks here too; confirms absence from the master'
    'QUALIFIED -> a mapping exists and the quote response drops it; a different, worse defect'
    '5xx/auth -> the PROBE failed; says nothing about the mapping'
  )
  doesNotEstablish = @(
    'Whether the scrip is suspended, delisted, renamed to a new ISIN, in another series, or outside the feed. All produce the same absence.'
    'Which system owns the residual - this narrows it, it does not assign it.'
  )
}
$jsonPath = Join-Path $OutDir "resolve-$stamp.json"
$out | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$txt = @()
$txt += "W20 IDENTITY RESOLVE PROBE - $stamp"
$txt += "requests: $($results.Count)"
$txt += ''
$txt += ($results | ForEach-Object {
  $r = if ($null -eq $_.reason) { '' } else { [string]$_.reason }
  "  {0} {1,-8} HTTP {2,-4} {3,-28} {4}" -f $_.rowId, $_.symbol, $_.httpStatus, $_.verdict, $r
})
$txt += ''
$txt += 'predicted before the call: UNRESOLVED'
$txt += 'does not establish:'
$txt += ($out.doesNotEstablish | ForEach-Object { "  - $_" })
$txtPath = Join-Path $OutDir "resolve-$stamp.txt"
Set-Content -LiteralPath $txtPath -Value ($txt -join "`r`n") -Encoding UTF8

Write-Host ''
Write-Host (" Evidence: {0}" -f $jsonPath)
Write-Host ("           {0}" -f $txtPath)
Write-Host '====================================================================='
exit 0
