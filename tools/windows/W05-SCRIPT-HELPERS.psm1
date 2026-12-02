<#
.SYNOPSIS
  W05 — shared helpers for the W05 Windows operator scripts (rules-compliant).

.DESCRIPTION
  Every helper obeys the mandatory PowerShell coding rules used across the W05 scripts:
  no else/elseif/switch/exit/return/finally, no aliases, no Invoke-Expression, no Write-Host;
  named parameters with input validation; bounded timeouts with immediate native-command
  exit-code inspection; structured output through the output stream only.

  JSON roots are parsed inside a one-property wrapper and emitted without enumeration. This
  preserves PSCustomObject roots, object properties containing empty arrays, and top-level
  empty/singleton arrays across Windows PowerShell 5.1 and PowerShell 7. ConvertTo-W05JsonArray
  then counts collection elements with a foreach loop and names wrapped collections instead of
  mis-counting them.
#>

function Add-W05Check {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Id,
    [Parameter(Mandatory = $true)][bool]$Ok,
    [Parameter(Mandatory = $true)][AllowEmptyString()][string]$Detail,
    [Parameter(Mandatory = $true)][System.Collections.ArrayList]$Checks
  )
  [void]$Checks.Add([pscustomobject]@{ Id = $Id; Ok = $Ok; Detail = $Detail })
  $mark = 'FAIL'
  if ($Ok) { $mark = 'PASS' }
  Write-Verbose ('[{0}] {1} - {2}' -f $mark, $Id, $Detail)
}

function Get-W05Sha256 {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path)
  $hash = Get-FileHash -LiteralPath $Path -Algorithm SHA256
  Write-Output $hash.Hash.ToLowerInvariant()
}

function ConvertFrom-W05JsonText {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][AllowEmptyString()][string]$Text)
  # Parse the root as a property of a wrapper object. ConvertFrom-Json otherwise emits a
  # top-level array through the pipeline: [] becomes no output, a singleton array becomes a
  # scalar, and an object with an empty collection can be re-wrapped as List[object] on PS 7.7.
  # The wrapper keeps every JSON root as one property value on both Windows PowerShell 5.1 and
  # PowerShell 7; WriteObject(..., $false) then emits that value without collection enumeration.
  $jsonText = $Text.TrimStart([char[]]@([char]0xFEFF))
  $wrapperText = '{"__w05_json_root__":' + $jsonText + '}'
  $wrapper = ConvertFrom-Json -InputObject $wrapperText
  $rootProperty = $wrapper.PSObject.Properties['__w05_json_root__']
  if ($null -eq $rootProperty) { throw 'ConvertFrom-W05JsonText: parser wrapper did not contain the JSON root value' }
  $PSCmdlet.WriteObject($rootProperty.Value, $false)
}


function Read-W05Json {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path)
  $text = Get-Content -LiteralPath $Path -Raw
  $jsonText = $text.TrimStart([char[]]@([char]0xFEFF))
  $wrapperText = '{"__w05_json_root__":' + $jsonText + '}'
  $wrapper = ConvertFrom-Json -InputObject $wrapperText
  $rootProperty = $wrapper.PSObject.Properties['__w05_json_root__']
  if ($null -eq $rootProperty) { throw ('Read-W05Json: parser wrapper did not contain a JSON value from ' + $Path) }
  # Do not send the decoded value through Write-Output: its normal output handling can change
  # the shape of an object containing empty arrays. PSCmdlet.WriteObject with enumeration off
  # preserves the PSCustomObject and root-array identity on PS 5.1 and PS 7.
  $PSCmdlet.WriteObject($rootProperty.Value, $false)
}

function Get-W05ResponseShape {
  <#
  .SYNOPSIS
    Classify one captured response body against the report contract of the route it came from.

  .DESCRIPTION
    W05 STEP4 structural validation, per route contract (the 2026-11-21 correction of the
    capture validator - before it, both routes were checked against the identity report shape
    (identitySources, items) and a valid investment report was misclassified as
    unknown-json-shape):
      /api/investment/coverage/investment -> InvestmentCoverageReport markers
      /api/investment/coverage           -> IdentityCoverageReport markers
    A documented error payload (error, asOf, issues) is recognised on any route. A report
    shape is recognised only on HTTP 200: a 503 body is never a successful report capture,
    whatever keys it carries.

    Shapes: 'report', 'documented-error-payload', 'not-json', 'unknown-json-shape'.
    Structural validation only; content expectations stay with the IRR-side review.
  #>
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$BodyPath,
    [Parameter(Mandatory = $true)][AllowEmptyCollection()][string[]]$ReportKeys,
    [Parameter(Mandatory = $true)][ValidateRange(0, 599)][int]$Status
  )
  $shape = 'not-json'
  $structuralOk = $false
  $reportMatched = $false
  $errorPresent = $false
  $parsed = $false
  $bodyValue = $null
  try {
    $bodyValue = Read-W05Json -Path $BodyPath
    $parsed = $true
  }
  catch {
    $parsed = $false
  }
  if ($parsed) {
    $isReport = $false
    if ($null -ne $bodyValue) {
      $reportMatched = $true
      foreach ($key in $ReportKeys) {
        $property = $bodyValue.PSObject.Properties[$key]
        $present = $false
        if ($null -ne $property) {
          if ($null -ne $property.Value) { $present = $true }
        }
        if (-not $present) { $reportMatched = $false }
      }
      $errorProperty = $bodyValue.PSObject.Properties['error']
      if ($null -ne $errorProperty) {
        if ($null -ne $errorProperty.Value) { $errorPresent = $true }
      }
      if ($reportMatched) {
        if ($Status -eq 200) { $isReport = $true }
      }
    }
    $shape = 'unknown-json-shape'
    if ($errorPresent) { $shape = 'documented-error-payload' }
    if ($isReport) { $shape = 'report' }
    $structuralOk = $errorPresent
    if ($isReport) { $structuralOk = $true }
  }
  Write-Output ([pscustomobject]@{
    Shape         = $shape
    StructuralOk  = $structuralOk
    ReportMatched = $reportMatched
    ErrorPresent  = $errorPresent
  })
}

function ConvertTo-W05JsonArray {
  param([Parameter(Mandatory = $true)][AllowNull()][AllowEmptyCollection()]$Value)
  # The corrected pattern: a foreach collection loop counts every element - and zero elements -
  # correctly under both Windows PowerShell 5.1 and PowerShell 7. The shape guard names a
  # wrapped collection (the pinned incident) instead of mis-counting it. Detection must inspect
  # the ELEMENTS OF $Value BEFORE any += unrolling: += flattens a nested array, which made the
  # old post-loop guard dead code (2026-11-27 fix, tracker section 16).
  $wrapped = 0
  foreach ($element in $Value) { if ($element -is [System.Array]) { $wrapped += 1 } }
  if ($wrapped -gt 0) {
    throw ('ConvertTo-W05JsonArray: wrapped collection detected (' + $wrapped.ToString() + ' element(s) are arrays themselves) - refusing to report a count')
  }
  $items = @()
  foreach ($element in $Value) { $items += $element }
  Write-Output $items
}


function Get-W05OutputDigestRecords {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][AllowNull()][AllowEmptyCollection()][object]$Manifest)
  # The canonical W05 contract is the published four-record array [{ file, sha256, bytes }].
  # The former producer shape { algorithm: 'SHA-256', files: { name: { sha256, bytes } } } is
  # accepted as readback-only compatibility; new output uses the array to preserve exact blob identity.
  $records = New-Object System.Collections.ArrayList
  $isRecordArray = $false
  if ($null -ne $Manifest) {
    if (($Manifest -is [System.Array]) -or ($Manifest -is [System.Collections.IList])) { $isRecordArray = $true }
  }
  if ($isRecordArray) {
    foreach ($item in $Manifest) {
      if ($null -eq $item) { throw 'Get-W05OutputDigestRecords: null record in published manifest array' }
      $fileProperty = $item.PSObject.Properties['file']
      $shaProperty = $item.PSObject.Properties['sha256']
      $bytesProperty = $item.PSObject.Properties['bytes']
      if (($null -eq $fileProperty) -or ($null -eq $shaProperty) -or ($null -eq $bytesProperty)) {
        throw 'Get-W05OutputDigestRecords: array records require file, sha256 and bytes fields'
      }
      $bytesValue = $bytesProperty.Value
      if (($bytesValue -isnot [System.Int32]) -and ($bytesValue -isnot [System.Int64]) -and ($bytesValue -isnot [System.UInt32]) -and ($bytesValue -isnot [System.UInt64])) {
        throw ('Get-W05OutputDigestRecords: bytes must be an integer for ' + ('{0}' -f $fileProperty.Value))
      }
      [void]$records.Add([pscustomobject]@{
        File   = '{0}' -f $fileProperty.Value
        Sha256 = ('{0}' -f $shaProperty.Value).ToLowerInvariant()
        Bytes  = [long]$bytesValue
      })
    }
  }
  if (-not $isRecordArray) {
    if ($null -eq $Manifest) { throw 'Get-W05OutputDigestRecords: manifest is null' }
    $algorithmProperty = $Manifest.PSObject.Properties['algorithm']
    $filesProperty = $Manifest.PSObject.Properties['files']
    if (($null -eq $algorithmProperty) -or (('' + $algorithmProperty.Value) -cne 'SHA-256')) {
      throw "Get-W05OutputDigestRecords: object-form manifest must declare algorithm 'SHA-256'"
    }
    if (($null -eq $filesProperty) -or ($null -eq $filesProperty.Value)) {
      throw 'Get-W05OutputDigestRecords: object-form manifest requires a files map'
    }
    foreach ($property in $filesProperty.Value.PSObject.Properties) {
      $entry = $property.Value
      if ($null -eq $entry) { throw ('Get-W05OutputDigestRecords: null entry for ' + $property.Name) }
      $shaProperty = $entry.PSObject.Properties['sha256']
      $bytesProperty = $entry.PSObject.Properties['bytes']
      if (($null -eq $shaProperty) -or ($null -eq $bytesProperty)) {
        throw ('Get-W05OutputDigestRecords: entries require sha256 and bytes fields for ' + $property.Name)
      }
      $bytesValue = $bytesProperty.Value
      if (($bytesValue -isnot [System.Int32]) -and ($bytesValue -isnot [System.Int64]) -and ($bytesValue -isnot [System.UInt32]) -and ($bytesValue -isnot [System.UInt64])) {
        throw ('Get-W05OutputDigestRecords: bytes must be an integer for ' + $property.Name)
      }
      [void]$records.Add([pscustomobject]@{
        File   = $property.Name
        Sha256 = ('{0}' -f $shaProperty.Value).ToLowerInvariant()
        Bytes  = [long]$bytesValue
      })
    }
  }
  if ($records.Count -eq 0) { throw 'Get-W05OutputDigestRecords: no digest records found' }
  $seen = @{}
  foreach ($record in $records) {
    if ([string]::IsNullOrWhiteSpace($record.File)) { throw 'Get-W05OutputDigestRecords: file name is empty' }
    if ($seen.ContainsKey($record.File)) { throw ('Get-W05OutputDigestRecords: duplicate file record ' + $record.File) }
    $seen[$record.File] = $true
    if ($record.Sha256 -notmatch '^[0-9a-f]{64}$') { throw ('Get-W05OutputDigestRecords: invalid SHA-256 for ' + $record.File) }
    if ($record.Bytes -lt 0) { throw ('Get-W05OutputDigestRecords: negative byte count for ' + $record.File) }
  }
  Write-Output $records.ToArray()
}
function Invoke-W05Native {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$FilePath,
    [Parameter(Mandatory = $true)][AllowEmptyCollection()][string[]]$ArgumentList,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$WorkingDirectory,
    [Parameter(Mandatory = $true)][ValidateRange(1, 86400)][int]$TimeoutSeconds
  )
  # Bounded timeout + immediate exit-code inspection. A timeout is reported as a distinct
  # outcome and the process is killed - it is never assumed to have finished.
  $stdoutFile = [System.IO.Path]::GetTempFileName()
  $stderrFile = [System.IO.Path]::GetTempFileName()
  $process = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList `
    -WorkingDirectory $WorkingDirectory -RedirectStandardOutput $stdoutFile `
    -RedirectStandardError $stderrFile -PassThru -NoNewWindow
  $completed = $process.WaitForExit($TimeoutSeconds * 1000)
  $timedOut = $false
  if (-not $completed) {
    $timedOut = $true
    try { $process.Kill() } catch { }
    # Unbounded wait after Kill: a killed process may need a moment to release its
    # redirected-output handles. A bounded wait here races the OS, which can leave
    # HasExited false (ExitCode unreadable) and the temp files locked (2026-11-27 fix).
    [void]$process.WaitForExit()
  }
  # Reliable exit-code capture: read ExitCode only when HasExited; -1 otherwise - the
  # timeout path must never return a $null exit code or throw from this function.
  $exitCode = -1
  if ($process.HasExited) {
    try { $exitCode = $process.ExitCode } catch { $exitCode = -1 }
  }
  # Read and delete the per-call temp files (GetTempFileName = unique per call) with a short
  # retry: a just-killed process can hold the handle briefly. Cleanup must never discard the
  # captured output or the exit code.
  $stdout = ''
  $stderr = ''
  foreach ($attempt in @(1, 2, 3, 4, 5)) {
    try {
      $stdout = Get-Content -LiteralPath $stdoutFile -Raw -ErrorAction Stop
      $stderr = Get-Content -LiteralPath $stderrFile -Raw -ErrorAction Stop
      Remove-Item -LiteralPath $stdoutFile -Force -ErrorAction Stop
      Remove-Item -LiteralPath $stderrFile -Force -ErrorAction Stop
      break
    }
    catch {
      if ($attempt -eq 5) {
        try { $stdout = Get-Content -LiteralPath $stdoutFile -Raw -ErrorAction SilentlyContinue } catch { }
        try { $stderr = Get-Content -LiteralPath $stderrFile -Raw -ErrorAction SilentlyContinue } catch { }
      }
      if ($attempt -lt 5) { Start-Sleep -Milliseconds 200 }
    }
  }
  [pscustomobject]@{
    ExitCode = $exitCode
    TimedOut = $timedOut
    StdOut   = ('{0}' -f $stdout)
    StdErr   = ('{0}' -f $stderr)
  }
}

function Get-W05Http {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Uri,
    [Parameter(Mandatory = $true)][ValidateRange(1, 86400)][int]$TimeoutSeconds
  )
  # One bounded GET. A non-success status is captured as evidence (the documented 503
  # payloads carry their own evidence: error, asOf, issues) - never swallowed.
  $status = 0
  $body = ''
  $errorText = ''
  try {
    $response = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec $TimeoutSeconds
    $status = [int]$response.StatusCode
    $body = '{0}' -f $response.Content
  }
  catch {
    $errorText = $_.Exception.Message
    $webResponse = $_.Exception.Response
    if ($null -ne $webResponse) {
      $status = [int]$webResponse.StatusCode
      $stream = $null
      try { $stream = $webResponse.GetResponseStream() } catch { $stream = $null }
      if ($null -ne $stream) {
        $reader = New-Object System.IO.StreamReader($stream)
        $body = '{0}' -f $reader.ReadToEnd()
        $reader.Dispose()
      }
      if ($body -eq '') { $body = '{0}' -f $webResponse.GetResponseStream() }
    }
  }
  [pscustomobject]@{
    Uri       = $Uri
    Status    = $status
    Body      = $body
    ErrorText = $errorText
  }
}

function Write-W05Utf8NoBom {
  <#
  .SYNOPSIS
    Write text as UTF-8 WITHOUT a byte-order mark.

  .DESCRIPTION
    Windows PowerShell 5.1 `Set-Content -Encoding UTF8` emits a BOM, and the Step 2
    JSON reader is Node's `JSON.parse`, which rejects a BOM-prefixed document (the
    driver exits 2 with UnreadableBundle - the pinned 2026-11-19 capture incident).
    Every JSON file a W05 Windows script writes goes through this helper so the
    document is BOM-free and parseable by the Step 2 reader on the first attempt.
  #>
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path,
    [Parameter(Mandatory = $true)][AllowEmptyString()][AllowNull()][string]$Text
  )
  $directory = Split-Path -Parent $Path
  if ($directory -ne '') {
    if (-not (Test-Path -LiteralPath $directory)) {
      New-Item -ItemType Directory -Path $directory -Force | Out-Null
    }
  }
  [System.IO.File]::WriteAllText($Path, $Text, [System.Text.UTF8Encoding]::new($false))
}

function ConvertTo-W05CensusRows {
  <#
  .SYNOPSIS
    Project served coverage items into W05-W04 section 4 census rows, scoped to the target portfolio.

  .DESCRIPTION
    Census extraction rules (the 2026-11-19 evidence-driven correction of the capture):
    - Scope: only items whose portfolioId is exactly the target portfolio (case-sensitive)
      become rows. Items of any other portfolio (the AIIL default-portfolio item served
      alongside the census portfolio) are recorded in Excluded and never counted as rows.
    - Stored identity: the served populated shape carries the flat dotted key
      'securityIdentity.securityId' on item.raw. An explicit `securityIdentity: null` or an
      absent key means no stored identity and is preserved as an unresolved null. Identity
      is NEVER inferred from symbols, company names, registry membership, identityStatus,
      resolutionDisposition, resolver outputs or row position.
    - Revision: item.raw carries 'portfolioRevision' when the source projection supplies the
      portfolio's real revision. It is recorded exactly as stored and never invented; an item
      without it is listed in MissingRevisionRows so the capture fails closed instead of
      fabricating a revision.
    - Category: raw.category when it is one of the five governance categories, else the
      per-holding entry of the operator-built category map, else null (listed in
      Uncategorized; the capture refuses to pass validation). Categories are governance-side
      (a separately versioned classification contract) and are NEVER derived from resolver
      state, identityStatus, resolutionDisposition or any other served field.
    - Resolver state: the served item's state/reason/upstreamStatus are carried through
      verbatim as resolverState/resolverReason/upstreamStatus on the row. Stored identity
      (IPD's stored securityIdentity) and resolver eligibility (roster lookup) are TWO
      DIFFERENT FACTS: a row can carry a stored identity while the resolver reports
      UNMATCHED (for example ISIN_NOT_IN_ROSTER). DivergentRows lists exactly those rows so
      the bundle records both facts side by side instead of conflating them.
    Items are `ConvertFrom-Json` shaped (PSCustomObject), as served by the identities route.
  #>
  param(
    [Parameter(Mandatory = $true)][AllowEmptyCollection()]$Items,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$PortfolioId,
    [Parameter(Mandatory = $true)][hashtable]$CategoryMap
  )
  $rows = @()
  $excluded = @()
  $uncategorized = @()
  $missingRevision = @()
  $divergent = @()
  $categoryCounts = [ordered]@{
    QUALIFIED             = 0
    AMBIGUOUS             = 0
    MISSING_OR_UNRESOLVED = 0
    EXPIRED_OR_INELIGIBLE = 0
    UNAVAILABLE           = 0
  }
  $vocabulary = @('QUALIFIED', 'AMBIGUOUS', 'MISSING_OR_UNRESOLVED', 'EXPIRED_OR_INELIGIBLE', 'UNAVAILABLE')
  foreach ($item in $Items) {
    # root-cause guard (2026-11-25 W04 failure STL-03-W04-20261125T121636Z): a null element
    # inside items previously surfaced as an opaque 'method on a null-valued expression';
    # it is an INVALID response shape and fails closed here with a named location instead
    if ($null -eq $item) { throw ('ConvertTo-W05CensusRows: null element in the items collection - invalid response shape, refusing to build a census row from it') }
    $holdingId = '{0}' -f $item.observationId
    $itemPortfolio = '{0}' -f $item.portfolioId
    $inScope = $itemPortfolio -ceq $PortfolioId
    if (-not $inScope) {
      $excluded += [pscustomobject]@{
        observationId = $holdingId
        portfolioId   = $itemPortfolio
      }
    }
    if ($inScope) {
      $raw = $item.raw
      if ($null -eq $raw) {
        $raw = [pscustomobject]@{}
      }
      $category = $null
      $rawCategory = '{0}' -f $raw.category
      if ($vocabulary -ccontains $rawCategory) {
        $category = $rawCategory
      }
      if ($null -eq $category -and $CategoryMap.ContainsKey($holdingId)) {
        $mapped = '{0}' -f $CategoryMap[$holdingId]
        if ($vocabulary -ccontains $mapped) {
          $category = $mapped
        }
      }
      if ($null -eq $category) {
        $uncategorized += $holdingId
      }
      if ($null -ne $category) {
        $categoryCounts[$category] = $categoryCounts[$category] + 1
      }
      $storedIdentity = $null
      $identityProperty = $raw.PSObject.Properties['securityIdentity.securityId']
      if ($null -ne $identityProperty) {
        $identityValue = '{0}' -f $identityProperty.Value
        if ($identityValue -ne '') {
          $storedIdentity = $identityValue
        }
      }
      $revision = $null
      $revisionProperty = $raw.PSObject.Properties['portfolioRevision']
      if ($null -ne $revisionProperty) {
        $revision = '{0}' -f $revisionProperty.Value
      }
      if ($null -eq $revision -or $revision -eq '') {
        $missingRevision += $holdingId
      }
      # contract v2 (2026-11-28): the served resolver state travels with the row, verbatim.
      # Stored identity availability and resolver eligibility are separate facts; a stored
      # identity on a row the resolver does not resolve is recorded in DivergentRows, never
      # treated as a contradiction to hide or a resolution to claim.
      $resolverState = $item.state
      $resolverReason = $item.reason
      if ($null -ne $storedIdentity -and ('{0}' -f $resolverState) -cne 'RESOLVED') {
        $divergent += $holdingId
      }
      $row = [ordered]@{
        holdingId              = $holdingId
        portfolioId            = $itemPortfolio
        portfolioRevision      = $revision
        symbol                 = $raw.symbol
        isin                   = $raw.isin
        exchange               = $raw.exchange
        quantity               = $raw.quantity
        storedSecurityIdentity = $storedIdentity
        category               = $category
        resolverState          = $resolverState
        resolverReason         = $resolverReason
        upstreamStatus         = $item.upstreamStatus
      }
      $rows += [pscustomobject]$row
    }
  }
  Write-Output -NoEnumerate ([pscustomobject]@{
    Rows                = $rows
    Excluded            = $excluded
    Uncategorized       = $uncategorized
    MissingRevisionRows = $missingRevision
    DivergentRows       = $divergent
    CategoryCounts      = $categoryCounts
  })
}
