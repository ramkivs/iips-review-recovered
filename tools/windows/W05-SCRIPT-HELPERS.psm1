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
    [Parameter(Mandatory = $true)][AllowEmptyCollection()][System.Collections.ArrayList]$Checks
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

function Get-W05Prop {
  <#
  .SYNOPSIS
    Strict-mode-safe optional property read on a parsed-JSON object.

  .DESCRIPTION
    Root-cause fix for the 2026-11-29 W04-embedded STEP1 failure
    (STL-03-W04-20261129T121416Z, PropertyNotFoundException at
    W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1:259): when the operator window runs under
    `Set-StrictMode -Version Latest` (the CAP03 corrected-execution wrapper pattern), a direct
    `$obj.someKey` on a ConvertFrom-Json PSCustomObject that does NOT carry `someKey` THROWS
    PropertyNotFoundException instead of returning $null. The served route `raw` object no
    longer carries `category` (the D114 envelope projection serves the dotted
    'securityIdentity.securityId' keys instead), so the direct read threw on the very first
    in-scope item and the whole capture degraded to FAILED-EXCEPTION. Get-W05Prop reads via
    PSObject.Properties and returns $null for an absent key under ANY strict-mode setting, so
    the behaviour is identical in strict and non-strict windows (standalone W05 runs were
    unaffected only because they ran non-strict).
  #>
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][AllowNull()][object]$Object,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Name
  )
  $value = $null
  if ($null -ne $Object) {
    $property = $Object.PSObject.Properties[$Name]
    if ($null -ne $property) { $value = $property.Value }
  }
  # Use the cmdlet output API so arrays and nested PSCustomObjects retain their exact shape
  # on both Windows PowerShell 5.1 and PowerShell 7, without relying on pipeline enumeration.
  $PSCmdlet.WriteObject($value, $false)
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
  #
  # The process is launched with a RAW System.Diagnostics.Process (UseShellExecute=$false),
  # NOT Start-Process: on the W04 host the Start-Process -PassThru object loses its handle
  # once the child exits, so its ExitCode getter yields $null / throws afterwards (host
  # probe 2026-11-28: HasExited=True, direct ExitCode empty, GetProcessById "not running").
  # A raw Process keeps its own handle, so ExitCode is readable after WaitForExit().
  # Arguments are joined manually, quoting any element that contains whitespace (PS 5.1
  # Start-Process joins without quoting, which mangles e.g. 'cmd /c exit 3').
  $startInfo = New-Object System.Diagnostics.ProcessStartInfo
  $startInfo.FileName = $FilePath
  $quotedArgs = @()
  foreach ($arg in $ArgumentList) {
    if ($arg -match '\s') { $quotedArgs += ('"' + $arg + '"') }
    if ($arg -notmatch '\s') { $quotedArgs += $arg }
  }
  $startInfo.Arguments = ($quotedArgs -join ' ')
  $startInfo.WorkingDirectory = $WorkingDirectory
  $startInfo.UseShellExecute = $false
  $startInfo.RedirectStandardOutput = $true
  $startInfo.RedirectStandardError = $true
  $startInfo.CreateNoWindow = $true
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $startInfo
  [void]$process.Start()
  # Drain the redirected streams concurrently (ReadToEndAsync) so a chatty child cannot
  # deadlock on the pipe buffer; the tasks complete when the streams close at exit/kill.
  $stdoutTask = $process.StandardOutput.ReadToEndAsync()
  $stderrTask = $process.StandardError.ReadToEndAsync()
  $completed = $process.WaitForExit($TimeoutSeconds * 1000)
  $timedOut = $false
  if (-not $completed) {
    $timedOut = $true
    # Kill the WHOLE tree: PS 5.1 Process.Kill() spares child processes, and an orphaned
    # child keeps its working directory (the caller's TestDrive) and the redirected output
    # handles locked - Pester's Remove-TestDrive then fails (host run 2026-11-28). taskkill
    # /T /F kills the tree; Kill() is the fallback.
    $treeKilled = $false
    try {
      $killer = Start-Process -FilePath 'taskkill.exe' -ArgumentList @('/PID', ('{0}' -f $process.Id), '/T', '/F') -NoNewWindow -Wait -PassThru
      if ($null -ne $killer) {
        if ($killer.HasExited) {
          try { if ($killer.ExitCode -eq 0) { $treeKilled = $true } } catch { $treeKilled = $false }
        }
      }
    } catch { $treeKilled = $false }
    if (-not $treeKilled) {
      try { $process.Kill() } catch { }
    }
    # Unbounded wait after the kill: a killed process may need a moment to release its
    # handles. A bounded wait here races the OS (2026-11-27 fix).
    [void]$process.WaitForExit()
  }
  # Unbounded wait (also drains the async readers via the tasks below) before reading the
  # exit code: WaitForExit(ms) can report completion a moment before HasExited latches.
  [void]$process.WaitForExit()
  $stdout = ''
  $stderr = ''
  $previousEap = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Stop'
    $stdout = '{0}' -f $stdoutTask.Result
    $stderr = '{0}' -f $stderrTask.Result
  } catch {
    try { $stdout = '{0}' -f $stdoutTask.Result } catch { }
    try { $stderr = '{0}' -f $stderrTask.Result } catch { }
  }
  # Reliable exit-code capture from the raw Process object (handle intact). Read RAW - never
  # cast a possibly-$null getter result ([int]$null silently becomes 0) - null-guard, cast
  # only a non-null value, and keep GetProcessById/WMI fallbacks for exotic sessions.
  $exitCode = -1
  $rawExit = $null
  try {
    $ErrorActionPreference = 'Stop'
    if ($process.HasExited) { $rawExit = $process.ExitCode }
  } catch {
    $rawExit = $null
  }
  if ($null -eq $rawExit) {
    try {
      $byId = [System.Diagnostics.Process]::GetProcessById($process.Id)
      try {
        if ($byId.HasExited) { $rawExit = $byId.ExitCode }
      } catch {
        $rawExit = $null
      }
      $byId.Dispose()
    } catch {
      $rawExit = $null
    }
  }
  if ($null -eq $rawExit) {
    try {
      $wmiProc = Get-WmiObject -Class Win32_Process -Filter ('ProcessId = ' + $process.Id) -ErrorAction Stop
      if ($null -ne $wmiProc -and $null -ne $wmiProc.ExitCode) { $rawExit = [int]$wmiProc.ExitCode }
    } catch {
      $rawExit = $null
    }
  }
  $ErrorActionPreference = $previousEap
  if ($null -ne $rawExit) { $exitCode = [int]$rawExit }
  if ($null -eq $exitCode) { $exitCode = -1 }
  $processHasExited = $false
  try { $processHasExited = [bool]$process.HasExited } catch { $processHasExited = $false }
  try { $process.Dispose() } catch { }
  [pscustomobject]@{
    ExitCode         = $exitCode
    TimedOut         = $timedOut
    ProcessHasExited = $processHasExited
    StdOut           = $stdout
    StdErr           = $stderr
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
  [CmdletBinding()]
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
    # strict-mode-safe reads (2026-11-29 W04-embedded failure): served items may omit any
    # optional key (raw.category is NOT served on the current envelope-projected route), and a
    # direct property read throws PropertyNotFoundException under Set-StrictMode -Version Latest
    $holdingId = '{0}' -f (Get-W05Prop -Object $item -Name 'observationId')
    $itemPortfolio = '{0}' -f (Get-W05Prop -Object $item -Name 'portfolioId')
    $inScope = $itemPortfolio -ceq $PortfolioId
    if (-not $inScope) {
      $excluded += [pscustomobject]@{
        observationId = $holdingId
        portfolioId   = $itemPortfolio
      }
    }
    if ($inScope) {
      $raw = Get-W05Prop -Object $item -Name 'raw'
      if ($null -eq $raw) {
        $raw = [pscustomobject]@{}
      }
      $category = $null
      $rawCategory = '{0}' -f (Get-W05Prop -Object $raw -Name 'category')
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
      $resolverState = Get-W05Prop -Object $item -Name 'state'
      $resolverReason = Get-W05Prop -Object $item -Name 'reason'
      if ($null -ne $storedIdentity -and ('{0}' -f $resolverState) -cne 'RESOLVED') {
        $divergent += $holdingId
      }
      $row = [ordered]@{
        holdingId              = $holdingId
        portfolioId            = $itemPortfolio
        portfolioRevision      = $revision
        symbol                 = Get-W05Prop -Object $raw -Name 'symbol'
        isin                   = Get-W05Prop -Object $raw -Name 'isin'
        exchange               = Get-W05Prop -Object $raw -Name 'exchange'
        quantity               = Get-W05Prop -Object $raw -Name 'quantity'
        storedSecurityIdentity = $storedIdentity
        category               = $category
        resolverState          = $resolverState
        resolverReason         = $resolverReason
        upstreamStatus         = Get-W05Prop -Object $item -Name 'upstreamStatus'
      }
      $rows += [pscustomobject]$row
    }
  }
  $result = [pscustomobject]@{
    Rows                = [object[]]$rows
    Excluded            = [object[]]$excluded
    Uncategorized       = [string[]]$uncategorized
    MissingRevisionRows = [string[]]$missingRevision
    DivergentRows       = [string[]]$divergent
    CategoryCounts      = $categoryCounts
  }
  $PSCmdlet.WriteObject($result, $false)
}
