<#
.SYNOPSIS
  W20 / LOOKUP 1 — read the Dhan INSTRUMENT REGISTRY size from IPD diagnostics.
  READ-ONLY. MAKES NO QUOTE REQUEST. SPENDS NOTHING AT THE VENDOR.

.DESCRIPTION
  Run from anywhere. One local HTTP call to IRR's /api/dhan/health, which forwards exactly one
  GET /v1/diagnostics to IPD over loopback. No vendor request is issued by this route - IPD's
  ordinary diagnostics read never triggers a vendor probe.

    powershell -ExecutionPolicy Bypass -File .\43-W20-INSTRUMENT-REGISTRY-READ.ps1

  WHY THIS IS THE CHEAPEST OF THE THREE LOOKUPS
    The three lookups that would settle W20 are:
      1. the Dhan instrument master as IPD holds it   <- THIS SCRIPT
      2. IPD's outbound request bytes for the two companyIds
      3. the vendor's instrument listing

    Lookup 2 needs a wire capture inside IPD. Lookup 3 needs vendor portal access.
    Lookup 1 is already exposed: IPD's ServiceDiagnostics carries `qualifiedMappingsLoaded`,
    which is the size of the DhanInstrumentRegistry the quote path resolves through. IRR has
    surfaced it at /api/dhan/health since W-10.

  WHAT `qualifiedMappingsLoaded` IS, AND IS NOT
    It is `this.instrumentRegistry.list().length` read from the SAME registry instance the quote
    path calls `resolveExactIdentity` on. So it is the authoritative provider-side mapping count,
    not a proxy.

    It is a COUNT, never the rows. IPD enforces a leakage rule: Dhan security identifiers do not
    cross the boundary outward. So this can tell you whether the mapping table is EMPTY or
    POPULATED, and cannot tell you whether either ISIN is in it. That distinction matters and is
    why the reading table below is written the way it is.

  WHAT IT CAN AND CANNOT SETTLE - READ THIS BEFORE INTERPRETING
    0     -> the registry is EMPTY. The quote path calls resolveExactIdentity against an empty
             registry, which fails before any vendor call. That would be lookup-1 conclusive:
             IPD holds NO provider mapping, and the defect is a provider-side gap, not a vendor
             absence. It would also mean NO instrument can ever be quoted through this path -
             which contradicts 63 of 65 rows having valued successfully, so 0 is not expected.
             If it IS 0, that contradiction is the finding.
    >0    -> the registry is populated, but a count cannot say whether these two ISINs are in it.
             Lookup 1 is then INCONCLUSIVE on its own and needs lookup 2 or 3.

    null  -> diagnostics was not readable. Says nothing. Not a result.

  EXIT  0 = read ok   1 = diagnostics unreadable   2 = bad arguments

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\43-W20-INSTRUMENT-REGISTRY-READ.ps1 `
    -OutDir "G:\IIPS-Evidence\W12\W20-CHECKS"
#>
[CmdletBinding()]
param(
  # IRR's own API. The route is a GET, so no token is needed by this script.
  [string]$ApiBaseUrl = 'http://127.0.0.1:8787',

  # Where to write the evidence pair. Defaults to the same tree the earlier probes wrote to.
  [string]$OutDir = 'G:\IIPS-Evidence\W12\W20-CHECKS',

  # This script spends nothing, so it does not require -ConfirmRun. It asks once anyway, because
  # every other script in this family does and a family that behaves inconsistently is its own
  # defect.
  [switch]$ConfirmRun
)

$ErrorActionPreference = 'Stop'

# Explicit InvariantCulture: an explicit format string still uses the CURRENT CULTURE's calendar,
# so a host on a Buddhist or Japanese-calendar locale renders a different YEAR for the same
# instant. Same defect class as the dd-mm/mm-dd ambiguity fixed elsewhere in this family.
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W20 - LOOKUP 1: DHAN INSTRUMENT REGISTRY SIZE'
Write-Host ' Read-only. One loopback diagnostics read. NOTHING IS SPENT.'
Write-Host '====================================================================='
Write-Host ''
Write-Host ' This asks how many provider instrument mappings IPD holds.'
Write-Host ' It is a COUNT. IPD never exposes the rows, by policy.'
Write-Host ''
Write-Host ' EXPECTED READINGS (fixed before the call):'
Write-Host '   0     -> registry EMPTY. Quote path fails before any vendor call. Conclusive:'
Write-Host '            IPD holds no provider mapping. Contradicts 63/65 valuing - investigate.'
Write-Host '   >0    -> registry populated. Count cannot say whether THESE two ISINs are in it.'
Write-Host '            INCONCLUSIVE on its own; needs lookup 2 or 3.'
Write-Host '   error -> diagnostics unreadable. Says nothing. Not a result.'
Write-Host ''

if (-not $ConfirmRun) {
  Write-Host ' This costs nothing, but the family asks once. Re-run with -ConfirmRun to proceed.' -ForegroundColor Yellow
  Write-Host '   -ConfirmRun skips this prompt.'
  exit 2
}

if (-not (Test-Path -LiteralPath $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

$url = ($ApiBaseUrl.TrimEnd('/')) + '/api/dhan/health'
Write-Host (' Reading {0}' -f $url)

$raw = ''
$status = 0
$elapsed = 0
$sw = [System.Diagnostics.Stopwatch]::StartNew()
try {
  $req = [System.Net.WebRequest]::Create($url)
  $req.Method = 'GET'
  $req.Timeout = 15000
  $resp = $req.GetResponse()
  $status = [int]$resp.StatusCode
  # GetResponseStream throws on PS7 for some failures and returns '' only if the body is empty.
  # Read it in a way that preserves the bytes; never wrap this in a catch that yields ''.
  $rs = $resp.GetResponseStream()
  if ($null -ne $rs) {
    $sr = New-Object System.IO.StreamReader($rs)
    $raw = $sr.ReadToEnd()
    $sr.Close(); $rs.Close()
  }
  $resp.Close()
} catch [System.Net.WebException] {
  $elapsed = $sw.ElapsedMilliseconds
  $we = $_.Exception
  if ($null -ne $we.Response) {
    $status = [int]$we.Response.StatusCode
    try {
      $es = $we.Response.GetResponseStream()
      if ($null -ne $es) {
        $er = New-Object System.IO.StreamReader($es)
        $raw = $er.ReadToEnd()
        $er.Close(); $es.Close()
      }
    } catch {
      # Deliberately narrow: this only catches a failure to READ an already-received error body.
      # It must not swallow the transport result itself, which is why $status is set above first.
      $raw = ''
    }
    $we.Response.Close()
  } else {
    Write-Host (' TRANSPORT FAILURE: {0}' -f $we.Message) -ForegroundColor Red
    Write-Host ' IRR did not answer. Start it, then re-run. Nothing was spent.'
    exit 1
  }
} finally {
  $sw.Stop()
  if ($elapsed -eq 0) { $elapsed = $sw.ElapsedMilliseconds }
}

Write-Host (' HTTP {0} in {1} ms, {2} bytes' -f $status, $elapsed, $raw.Length)
Write-Host ''

$j = $null
try { $j = $raw | ConvertFrom-Json } catch { $j = $null }

if ($null -eq $j) {
  Write-Host ' The body is not JSON. Printing it verbatim rather than guessing at its shape:' -ForegroundColor Yellow
  Write-Host $raw
  Write-Host ''
  Write-Host ' VERDICT: UNREADABLE. No conclusion drawn.'
  exit 1
}

# ---- extract, without assuming the field sits at the top level ----------------------------
# The health response is a projection, not IPD's raw diagnostics. Search the whole object for the
# field rather than hard-coding a path - assuming a response shape is the defect this family has
# produced five times already.
$mappings = $null
$found = $false

# A recursive finder that RETURNS an array is a trap in PowerShell: `$hits += ,@($value)` builds
# nested arrays, and the caller then has to know how deep the nesting went before it can read a
# scalar back out. Collectors side-step array-return semantics entirely - the function writes into
# a caller-visible variable and returns nothing.
$script:fieldHits = New-Object System.Collections.ArrayList

function Add-FieldHits {
  param($Node, [string]$Name, [int]$Depth = 0)
  if ($Depth -gt 6 -or $null -eq $Node) { return }
  if ($Node -is [System.Management.Automation.PSCustomObject]) {
    foreach ($p in $Node.PSObject.Properties) {
      if ($p.Name -eq $Name) {
        [void]$script:fieldHits.Add([pscustomobject]@{ Name = $Name; Value = $p.Value; Depth = $Depth })
      } else {
        Add-FieldHits -Node $p.Value -Name $Name -Depth ($Depth + 1)
      }
    }
  } elseif ($Node -is [System.Array]) {
    foreach ($el in $Node) { Add-FieldHits -Node $el -Name $Name -Depth ($Depth + 1) }
  }
}

[void]$script:fieldHits.Clear()
Add-FieldHits -Node $j -Name 'qualifiedMappingsLoaded'
if ($script:fieldHits.Count -gt 0) {
  $found = $true
  # Shallowest hit wins: the projection's own value, not one buried inside a forwarded block.
  $best = $script:fieldHits | Sort-Object Depth | Select-Object -First 1
  $mappings = $best.Value
  if ($script:fieldHits.Count -gt 1) {
    Write-Host ('   note: qualifiedMappingsLoaded appears {0} times; using the shallowest (depth {1}).' -f $script:fieldHits.Count, $best.Depth)
  }
}

Write-Host '1. Instrument registry'
if (-not $found) {
  Write-Host '   qualifiedMappingsLoaded : FIELD NOT PRESENT' -ForegroundColor Yellow
  Write-Host ''
  Write-Host '   The health projection did not carry the field. Top-level keys present:'
  foreach ($p in $j.PSObject.Properties) { Write-Host ('     - {0}' -f $p.Name) }
  Write-Host ''
  Write-Host '   That is a projection gap to fix, not a result. No conclusion drawn.'
} elseif ($null -eq $mappings) {
  Write-Host '   qualifiedMappingsLoaded : null (diagnostics not readable) -> NO RESULT'
} else {
  Write-Host ('   qualifiedMappingsLoaded : {0}' -f $mappings)
}

# Context fields, printed when present. Absent ones are simply omitted, never invented.
Write-Host ''
Write-Host '2. Provider context (as reported)'
$anyContext = $false
foreach ($name in @('providerState','providerQualification','providerReadiness','vendorEgressMode','liveProviderConnectivity')) {
  [void]$script:fieldHits.Clear()
  Add-FieldHits -Node $j -Name $name
  if ($script:fieldHits.Count -gt 0) {
    $best = $script:fieldHits | Sort-Object Depth | Select-Object -First 1
    $shown = $best.Value
    if ($null -eq $shown) { $shown = 'null' }
    elseif ($shown -is [System.Management.Automation.PSCustomObject]) { $shown = 'object; see raw body' }
    Write-Host ('   {0,-24}: {1}' -f $name, $shown)
    $anyContext = $true
  }
}
if (-not $anyContext) { Write-Host '   (no provider-context fields present in this projection)' }

Write-Host ''
Write-Host '====================================================================='
Write-Host ' READING'
Write-Host '====================================================================='

$verdict = 'UNREADABLE'
if ($found -and $null -ne $mappings) {
  $n = 0
  $isNum = [int]::TryParse([string]$mappings, [ref]$n)
  if (-not $isNum) {
    $verdict = 'UNPARSED'
    Write-Host (' qualifiedMappingsLoaded was present but not an integer: {0}' -f $mappings)
  } elseif ($n -eq 0) {
    $verdict = 'EMPTY_REGISTRY'
    Write-Host ' ZERO provider mappings are loaded.'
    Write-Host ''
    Write-Host ' The quote path resolves through this registry before any vendor call, so an empty'
    Write-Host ' registry means no instrument can be quoted through it at all. That CONTRADICTS 63 of'
    Write-Host ' 65 rows having valued successfully on this same system.'
    Write-Host ''
    Write-Host ' Do not resolve that contradiction by assumption. One of these is true and the evidence'
    Write-Host ' in hand does not say which:'
    Write-Host '   (a) quotes are served by a different registry instance than diagnostics reports;'
    Write-Host '   (b) the routes read different processes;'
    Write-Host '   (c) the count is of a subset, not the resolution table.'
    Write-Host ' Verify where the counter is read from before drawing any conclusion.'
  } else {
    $verdict = 'POPULATED_INCONCLUSIVE'
    Write-Host (' {0} provider mappings are loaded. The registry is NOT empty.' -f $n)
    Write-Host ''
    Write-Host ' That is as far as a COUNT can go. IPD deliberately never exposes the mapping rows,'
    Write-Host ' so this cannot say whether g2:36 or g2:51 are among them.'
    Write-Host ''
    Write-Host ' This lookup is INCONCLUSIVE on its own. It rules out the empty-registry explanation'
    Write-Host ' and leaves lookup 2 (IPD outbound request bytes) or lookup 3 (vendor listing) as the'
    Write-Host ' only ways to attribute the two missing quotes.'
  }
} else {
  Write-Host ' No usable value. Nothing is concluded about the registry.'
}

Write-Host ''
Write-Host (' VERDICT: {0}' -f $verdict)

# ---- evidence, with the raw body kept unconditionally -------------------------------------
$evidence = [pscustomobject]@{
  script          = '43-W20-INSTRUMENT-REGISTRY-READ.ps1'
  generatedAt     = $stamp
  url             = $url
  httpStatus      = $status
  elapsedMs       = $elapsed
  bodyWasAvailable = ($raw.Length -gt 0)
  qualifiedMappingsLoaded = $(if ($found) { $mappings } else { $null })
  fieldPresent    = $found
  verdict         = $verdict
  rawBody         = $raw
}

$jsonPath = Join-Path $OutDir ('registry-' + $stamp + '.json')
$txtPath  = Join-Path $OutDir ('registry-' + $stamp + '.txt')
$evidence | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

$lines = @()
$lines += 'W20 LOOKUP 1 - DHAN INSTRUMENT REGISTRY SIZE'
$lines += ('generated : {0}' -f $stamp)
$lines += ('url       : {0}' -f $url)
$lines += ('http      : {0} in {1} ms' -f $status, $elapsed)
$lines += ('field     : qualifiedMappingsLoaded = {0}' -f $(if ($found) { [string]$mappings } else { 'ABSENT' }))
$lines += ('verdict   : {0}' -f $verdict)
$lines += ''
$lines += 'Purpose: determine whether IPD holds provider instrument mappings at all.'
$lines += 'LIMIT: this is a COUNT. IPD never exposes rows, so it cannot name the two ISINs.'
$txtPath | Out-Null
$lines | Set-Content -LiteralPath $txtPath -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host ' EVIDENCE'
Write-Host ('   {0}' -f $jsonPath)
Write-Host ('   {0}' -f $txtPath)
Write-Host '====================================================================='

if ($verdict -eq 'UNREADABLE') { exit 1 }
exit 0
