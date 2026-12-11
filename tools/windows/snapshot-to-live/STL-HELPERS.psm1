<#
.SYNOPSIS
  Shared helpers for the Snapshot-to-Live (STL) evidence and verification scripts.

.DESCRIPTION
  Every helper obeys the mandatory PowerShell coding rules used across tools/windows:
  no else/elseif/switch/finally, no exit, no return, no aliases, no dynamic invocation,
  no host-direct writes. Named parameters with input validation; bounded native commands with
  immediate exit-code inspection; structured output through the output stream only
  (Write-Output / Write-Verbose). One top-level try/catch lives in each script, never
  in these helpers.

  Environment (single-user personal application on the owner's Windows laptop):
    IRR repo   C:\tmp\iips-review-recovered
    IPD repo   H:\IIPS\iips-production-market-data
    Evidence   G:\IIPS-Evidence
    IRR API    http://127.0.0.1:8787   (npm run server:dev, EXEC_TRANSPORT_PORT)
    IRR UI     http://127.0.0.1:5173   (npm run dev, Vite, proxies /api -> 8787)
    IPD G3 IPC provider  \\.\pipe\iips-user-portfolio-v1  (IPD process, Node >= 22.13)
    IPD market-data daemon  127.0.0.1:8791 (loopback only, shared transport token)

  Result vocabulary for every script and evidence package:
    PASS          the required evidence/verification was captured AND passed validation
    FAIL          execution ran but a check failed or an error occurred
    BLOCKED       a required input, service, access or prerequisite is unavailable
    INCONCLUSIVE  execution incomplete; neither pass nor fail can be established
#>

function Add-StlCheck {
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

function IIf-StlStr {
  # shared two-branch string selector (replaces per-script IIf/IIfStr/IIf-None duplicates,
  # which previously sat below their first call site and were not yet defined at call time)
  param(
    [Parameter(Mandatory = $true)][bool]$Cond,
    [AllowEmptyString()][string]$WhenTrue,
    [AllowEmptyString()][string]$WhenFalse = ''
  )
  if ($Cond) { Write-Output $WhenTrue }
  if (-not $Cond) { Write-Output $WhenFalse }
}

function Get-StlSha256 {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path)
  $hash = Get-FileHash -LiteralPath $Path -Algorithm SHA256
  Write-Output $hash.Hash.ToLowerInvariant()
}

function Get-StlProp {
  <#
  .SYNOPSIS
    Strict-mode-safe optional property read on a parsed-JSON object.

  .DESCRIPTION
    Root-cause fix for the 2026-11-29 W04 failures (STL-03-W04-20261129T121416Z): the operator
    runs STL through a Set-StrictMode -Version Latest wrapper (CAP03 corrected-execution
    pattern), and strict mode propagates into child scopes such as the embedded W05-STEP1
    invocation. A direct `$obj.someKey` on a ConvertFrom-Json PSCustomObject lacking `someKey`
    then THROWS PropertyNotFoundException instead of returning $null. Get-StlProp reads via
    PSObject.Properties and returns $null for an absent key under ANY strict-mode setting.

    Windows PowerShell 5.1 scalar-output fix (W11 nested identity validation): Write-Output
    -NoEnumerate binds InputObject as PSObject[] on Windows PowerShell 5.1 and passes that
    wrapper through unchanged, so a scalar or PSCustomObject value came out of this helper as
    a ONE-ELEMENT PSObject[] instead of the value itself. Member access on the wrapper still
    resolved (member enumeration), while every nested PSObject.Properties['name'] guard read
    as absent - which is why nested capture objects (e.g. holdings[].securityIdentity under a
    parsed capture summary) silently read as null and the W11 nested identity validation
    could not observe the identity it was checking. Output is now type-aware:
      array value         -> emitted as ONE array pipeline item (cardinality preserved)
      scalar/PSCustomObject -> emitted plainly, never wrapped in a collection
      null / absent key   -> nothing emitted; the caller binds $null (StrictMode-safe)
    Upstream reference: Write-Output -NoEnumerate only passes through unenumerated input on
    PowerShell 6.2+ (issues #5122/#5955/#9069; the PSObject[] typing was inherited from
    Windows PowerShell itself, which 5.1 shipped). See
    docs/snapshot-to-live-runbooks/00-MASTER-RUNBOOK.md section 6x for the full evidence trail.
  #>
  param(
    [Parameter(Mandatory = $true)][AllowNull()][object]$Object,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Name
  )
  $value = $null
  if ($null -ne $Object) {
    $property = $Object.PSObject.Properties[$Name]
    if ($null -ne $property) { $value = $property.Value }
  }
  if ($null -eq $value) { return }
  # genuine array values stay ONE array pipeline item (empty arrays included)
  if ($value -is [System.Array]) { Write-Output -NoEnumerate $value; return }
  # scalars and PSCustomObjects keep their own type - never wrapped (PS 5.1 fix)
  Write-Output $value
}

function Read-StlJson {
  # Parse a JSON document and return its value as ONE pipeline item of its own type:
  #   object root        -> the object itself
  #   JSON array root    -> the array itself as ONE item (empty and singleton arrays included)
  #   JSON literal null  -> nothing (caller sees $null)
  #   empty file         -> nothing (caller sees $null)
  #
  # Windows PowerShell 5.1 regression note (host failure: manifest-verify.json Ok=true read back
  # as ManifestVerifyOk=$false; accepted-capture discovery "not found"; coverage route
  # "ROUTE_UNAVAILABLE"): 5.1's Write-Output binds InputObject as PSObject[] and passes it
  # through under -NoEnumerate, so a scalar (non-collection) argument comes out as a
  # ONE-ELEMENT ARRAY. Member access still works via member enumeration (so Result/Revision
  # looked fine) while every $x.PSObject.Properties['name'] existence guard reads as absent.
  # Upstream fixed this only in PowerShell 6.2 (issues #5122/#5955/#9069; the PSObject[]
  # typing was inherited from Windows PowerShell itself); 5.1 needs scalars emitted with a
  # plain write. Keep -NoEnumerate exclusively for genuine collections.
  # See docs/snapshot-to-live-runbooks/00-MASTER-RUNBOOK.md section 6x for the evidence trail.
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path)
  $text = Get-Content -LiteralPath $Path -Raw
  if ($null -eq $text) { return }
  $trimmed = $text.TrimStart([char]0xFEFF, ' ', "`t", "`r", "`n")
  if ($trimmed -eq '') { return }
  if ($trimmed.StartsWith('[')) {
    # JSON array root: ConvertFrom-Json may unroll the elements into the pipeline
    # (assignment collects them back into an array) or emit the array itself as ONE
    # pipeline item - observed on Windows PowerShell 5.1: '[]' produced a one-item wrapper
    # through @(ConvertFrom-Json) and the empty root read back as Count 1 (host STL-SCRIPTS-W03
    # W03-4). Variable assignment collects either shape correctly; the array subexpression
    # then unrolls the collection itself, and the empty case is emitted with the unary comma
    # (edition-proof; 5.1 -NoEnumerate is not reliable for empty collections).
    $parsed = ConvertFrom-Json -InputObject $text
    if ($null -eq $parsed) { $parsed = @() }
    if ($parsed -isnot [System.Array]) { $parsed = @($parsed) }
    $items = @($parsed)
    if ($items.Count -eq 0) {
      ,$items
      return
    }
    Write-Output -NoEnumerate $items
    return
  }
  if ($trimmed.TrimEnd(' ', "`t", "`r", "`n") -ceq 'null') { return }
  $value = ConvertFrom-Json -InputObject $text
  if ($null -eq $value) { return }
  Write-Output $value
}

function Write-StlUtf8NoBom {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path,
    [Parameter(Mandatory = $true)][AllowEmptyString()][string]$Text
  )
  $parent = Split-Path -Parent $Path
  if (-not (Test-Path -LiteralPath $parent)) { [void](New-Item -ItemType Directory -Path $parent -Force) }
  [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}

function ConvertTo-StlJsonArray {
  # Return a REAL array as ONE pipeline item. Write-Output without -NoEnumerate unrolls the
  # array into the pipeline, so 0-item results became $null and singleton results became a
  # bare scalar in Windows PowerShell 5.1 (callers read .Count -> $null). -NoEnumerate fixes
  # empty, singleton and multi-item cases uniformly.
  param([Parameter(Mandatory = $true)][AllowNull()][AllowEmptyCollection()][object]$Value)
  if ($null -eq $Value) { Write-Output -NoEnumerate @(); return }
  if ($Value -is [System.Array]) { Write-Output -NoEnumerate $Value; return }
  Write-Output -NoEnumerate @($Value)
}

function ConvertTo-StlProcessArg {
  # quote a single process argument when it contains whitespace (Windows argv rules);
  # already-quoted args pass through unchanged
  param([AllowEmptyString()][string]$Arg)
  if ($Arg -match '^\s*".*"\s*$') { Write-Output $Arg; return }
  if ($Arg -match '\s') { Write-Output ('"' + ($Arg -replace '"', '\"') + '"'); return }
  Write-Output $Arg
}

function Resolve-StlExecutablePath {
  # resolve a bare command name to a REAL executable, preferring .exe over .ps1/.cmd/.bat
  # wrappers (launching an npx.ps1-style wrapper via Process.Start fails with
  # "The system cannot find the file specified"); paths (separator or extension) pass through
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$NameOrPath)
  if ($NameOrPath -match '[\\/]' -or $NameOrPath -match '\.[A-Za-z0-9]+$') { Write-Output $NameOrPath; return }
  $candidates = @(Get-Command -Name $NameOrPath -ErrorAction SilentlyContinue)
  $exes = @($candidates | Where-Object { $_.Source -match '\.exe$' })
  if ($exes.Count -gt 0) { Write-Output $exes[0].Source; return }
  if ($candidates.Count -gt 0) { Write-Output $candidates[0].Source; return }
  Write-Output $NameOrPath
}

function Invoke-StlNative {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$FilePath,
    [string[]]$ArgumentList = @(),
    [AllowEmptyString()][string]$WorkingDirectory = '',
    [ValidateRange(1, 3600)][int]$TimeoutSeconds = 120
  )
  $resolved = Resolve-StlExecutablePath -NameOrPath $FilePath
  $quoted = @($ArgumentList | ForEach-Object { ConvertTo-StlProcessArg -Arg ('' + $_) })
  $argString = [string]::Join(' ', $quoted)
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $resolved
  $psi.Arguments = $argString
  if ($WorkingDirectory -ne '') { $psi.WorkingDirectory = $WorkingDirectory }
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  [void]$proc.Start()
  $stdout = $proc.StandardOutput.ReadToEnd()
  $stderr = $proc.StandardError.ReadToEnd()
  $exited = $proc.WaitForExit($TimeoutSeconds * 1000)
  $timedOut = $false
  $exitCode = -1
  if ($exited) {
    $exitCode = $proc.ExitCode
  }
  if (-not $exited) {
    $timedOut = $true
    try { $proc.Kill() } catch { $diagnostics = $_.Exception.Message }
  }
  Write-Output ([pscustomobject]@{
    ExitCode  = $exitCode
    StdOut    = $stdout
    StdErr    = $stderr
    TimedOut  = $timedOut
    FilePath  = $resolved
    Arguments = $argString
  })
}

function Start-StlNativeProcess {
  # start a native process WITHOUT waiting (for concurrent launches); the caller waits,
  # reads streams and inspects ExitCode. Same executable resolution + quoting as Invoke-StlNative.
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$FilePath,
    [string[]]$ArgumentList = @(),
    [AllowEmptyString()][string]$WorkingDirectory = ''
  )
  $resolved = Resolve-StlExecutablePath -NameOrPath $FilePath
  $quoted = @($ArgumentList | ForEach-Object { ConvertTo-StlProcessArg -Arg ('' + $_) })
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $resolved
  $psi.Arguments = [string]::Join(' ', $quoted)
  if ($WorkingDirectory -ne '') { $psi.WorkingDirectory = $WorkingDirectory }
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  [void]$proc.Start()
  Write-Output ([pscustomobject]@{ Process = $proc; FilePath = $resolved; Arguments = $psi.Arguments })
}

function Get-StlNodeExe {
  # discover a VERIFIED node.exe: Program Files installs first, then PATH .exe entries
  # (never a .ps1/.cmd wrapper); each candidate is verified by actually running --version
  param([ValidateRange(1, 120)][int]$TimeoutSeconds = 30)
  $candidates = New-Object System.Collections.Generic.List[string]
  if ($null -ne $env:ProgramFiles) { $candidates.Add((Join-Path $env:ProgramFiles 'nodejs\node.exe')) }
  if ($null -ne ${env:ProgramFiles(x86)}) { $candidates.Add((Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')) }
  $pathNode = Resolve-StlExecutablePath -NameOrPath 'node'
  if ($pathNode -match '\.exe$') { $candidates.Add($pathNode) }
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) {
      $v = Invoke-StlNative -FilePath $c -ArgumentList @('--version') -TimeoutSeconds $TimeoutSeconds
      if ($v.ExitCode -eq 0 -and -not $v.TimedOut -and ('' + $v.StdOut) -match 'v\d+') {
        Write-Output ([pscustomobject]@{ Ok = $true; Path = $c; Version = (('' + $v.StdOut).Trim()) })
        return
      }
    }
  }
  Write-Output ([pscustomobject]@{ Ok = $false; Path = ''; Version = '' })
}

function Get-StlNpxCliJs {
  # locate the npm npx CLI entry point (npx-cli.js) next to a node installation or npm.cmd,
  # so npx is invoked as: node.exe "<...>\npx-cli.js" <args> - never via the npx.ps1 wrapper
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$NodeExe)
  $candidates = New-Object System.Collections.Generic.List[string]
  $candidates.Add((Join-Path (Split-Path -Parent $NodeExe) 'node_modules\npm\bin\npx-cli.js'))
  $npmCmds = @(Get-Command -Name 'npm' -ErrorAction SilentlyContinue | Where-Object { $_.Source -match '\.cmd$' })
  foreach ($n in $npmCmds) { $candidates.Add((Join-Path (Split-Path -Parent $n.Source) 'node_modules\npm\bin\npx-cli.js')) }
  foreach ($c in $candidates) { if (Test-Path -LiteralPath $c) { Write-Output $c; return } }
  Write-Output ''
}

function Invoke-StlNpx {
  # npx replacement for Windows: node.exe + npx-cli.js + args, same timeout/exit-code
  # contract as Invoke-StlNative. Use this for every tsx/vitest/run-script invocation.
  param(
    [Parameter(Mandatory = $true)][string[]]$NpxArgs,
    [AllowEmptyString()][string]$WorkingDirectory = '',
    [ValidateRange(1, 3600)][int]$TimeoutSeconds = 300
  )
  $node = Get-StlNodeExe -TimeoutSeconds 30
  if (-not $node.Ok) {
    Write-Output ([pscustomobject]@{ ExitCode = -1; StdOut = ''; StdErr = 'Get-StlNodeExe: no verified node.exe found on this machine'; TimedOut = $false; FilePath = ''; Arguments = '' })
    return
  }
  $cli = Get-StlNpxCliJs -NodeExe $node.Path
  if ($cli -eq '') {
    Write-Output ([pscustomobject]@{ ExitCode = -1; StdOut = ''; StdErr = 'Get-StlNpxCliJs: npx-cli.js not found next to node.exe at ' + $node.Path; TimedOut = $false; FilePath = $node.Path; Arguments = '' })
    return
  }
  $argList = @($cli) + @($NpxArgs)
  Invoke-StlNative -FilePath $node.Path -ArgumentList $argList -WorkingDirectory $WorkingDirectory -TimeoutSeconds $TimeoutSeconds
}

function Get-StlPythonExe {
  # discover a VERIFIED python interpreter: registry PythonCore InstallPath entries, PATH
  # .exe entries (Microsoft Store aliases under WindowsApps are EXCLUDED), and common
  # <SystemDrive>\Python* install roots; each candidate must actually execute --version and
  # report "Python <n>" - merely finding a command is not enough
  param([ValidateRange(1, 120)][int]$TimeoutSeconds = 30)
  $candidates = New-Object System.Collections.Generic.List[string]
  foreach ($hive in @('HKLM:\SOFTWARE\Python\PythonCore', 'HKLM:\SOFTWARE\WOW6432Node\Python\PythonCore', 'HKCU:\SOFTWARE\Python\PythonCore')) {
    if (Test-Path -LiteralPath $hive) {
      foreach ($ver in (Get-ChildItem -LiteralPath $hive -ErrorAction SilentlyContinue)) {
        $ip = Join-Path $ver.PSPath 'InstallPath'
        if (Test-Path -LiteralPath $ip) {
          $exeProp = Get-ItemProperty -LiteralPath $ip -Name 'ExecutablePath' -ErrorAction SilentlyContinue
          if ($null -ne $exeProp -and $null -ne $exeProp.ExecutablePath) { $candidates.Add('' + $exeProp.ExecutablePath) }
        }
      }
    }
  }
  foreach ($name in @('python', 'python3')) {
    foreach ($c in (Get-Command -Name $name -ErrorAction SilentlyContinue)) {
      if ($c.Source -match '\.exe$' -and $c.Source -notmatch 'WindowsApps') { $candidates.Add($c.Source) }
    }
  }
  if ($null -ne $env:SystemDrive) {
    foreach ($d in (Get-ChildItem -LiteralPath ($env:SystemDrive + '\') -Directory -Filter 'Python*' -ErrorAction SilentlyContinue)) {
      $candidates.Add((Join-Path $d.FullName 'python.exe'))
    }
  }
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) {
      $v = Invoke-StlNative -FilePath $c -ArgumentList @('--version') -TimeoutSeconds $TimeoutSeconds
      if ($v.ExitCode -eq 0 -and -not $v.TimedOut -and (('' + $v.StdOut + $v.StdErr) -match 'Python\s+\d')) {
        Write-Output ([pscustomobject]@{ Ok = $true; Path = $c; Version = (('' + $v.StdOut + $v.StdErr).Trim()) })
        return
      }
    }
  }
  Write-Output ([pscustomobject]@{ Ok = $false; Path = ''; Version = '' })
}

function Get-StlHttp {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Uri,
    [ValidateSet('GET', 'POST', 'HEAD')][string]$Method = 'GET',
    [AllowEmptyString()][string]$Body = '',
    [AllowEmptyString()][string]$ContentType = 'application/json',
    [ValidateRange(1, 600)][int]$TimeoutSeconds = 60
  )
  $status = 0
  $responseBody = ''
  $errorText = ''
  $req = $null
  try {
    $req = [System.Net.HttpWebRequest]::Create($Uri)
    $req.Method = $Method
    $req.Timeout = $TimeoutSeconds * 1000
    $req.ReadWriteTimeout = $TimeoutSeconds * 1000
    $req.AllowAutoRedirect = $false
    if ($Body -ne '') {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
      $req.ContentType = $ContentType
      $req.ContentLength = $bytes.Length
      $stream = $req.GetRequestStream()
      $stream.Write($bytes, 0, $bytes.Length)
      $stream.Close()
    }
    $resp = $req.GetResponse()
    $status = [int]$resp.StatusCode
    $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
    $responseBody = $reader.ReadToEnd()
    $reader.Close()
    $resp.Close()
  }
  catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    if ($null -ne $resp) {
      $status = [int]$resp.StatusCode
      $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
      $responseBody = $reader.ReadToEnd()
      $reader.Close()
      $resp.Close()
    }
    if ($status -eq 0) { $errorText = $_.Exception.Message }
  }
  catch {
    $errorText = $_.Exception.Message
  }
  Write-Output ([pscustomobject]@{
    Uri    = $Uri
    Method = $Method
    Status = $status
    Body   = $responseBody
    Error  = $errorText
  })
}

function Get-StlGitRevision {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$RepoRoot,
    [ValidateRange(1, 120)][int]$TimeoutSeconds = 60
  )
  $commit = ''
  $dirty = $false
  $ok = $false
  $head = Invoke-StlNative -FilePath 'git' -ArgumentList @('-C', $RepoRoot, 'rev-parse', 'HEAD') -WorkingDirectory $RepoRoot -TimeoutSeconds $TimeoutSeconds
  if (-not $head.TimedOut -and $head.ExitCode -eq 0) {
    $commit = ('{0}' -f $head.StdOut).Trim()
    $status = Invoke-StlNative -FilePath 'git' -ArgumentList @('-C', $RepoRoot, 'status', '--porcelain') -WorkingDirectory $RepoRoot -TimeoutSeconds $TimeoutSeconds
    if (-not $status.TimedOut -and $status.ExitCode -eq 0) {
      $dirty = (('' + $status.StdOut).Trim() -ne '')
      $ok = $true
    }
  }
  Write-Output ([pscustomobject]@{ Ok = $ok; Commit = $commit; Dirty = $dirty; Root = $RepoRoot })
}

function Test-StlPathWritable {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Path)
  $ok = $false
  $detail = ''
  $freeBytes = 0
  if (Test-Path -LiteralPath $Path) {
    $drive = Get-PSDrive -Name ($Path.Substring(0, 1)) -ErrorAction SilentlyContinue
    if ($null -ne $drive) { $freeBytes = [int64]$drive.Free }
    $probe = Join-Path $Path ('.stl-write-probe-' + [guid]::NewGuid().ToString('N') + '.tmp')
    try {
      [System.IO.File]::WriteAllText($probe, 'stl-write-probe')
      Remove-Item -LiteralPath $probe -Force
      $ok = $true
      $detail = ('writable; free bytes on drive: ' + $freeBytes.ToString())
    }
    catch {
      $detail = ('exists but not writable: ' + $_.Exception.Message)
    }
  }
  if (-not (Test-Path -LiteralPath $Path)) {
    try {
      [void](New-Item -ItemType Directory -Path $Path -Force)
      $drive = Get-PSDrive -Name ($Path.Substring(0, 1)) -ErrorAction SilentlyContinue
      if ($null -ne $drive) { $freeBytes = [int64]$drive.Free }
      $probe = Join-Path $Path ('.stl-write-probe-' + [guid]::NewGuid().ToString('N') + '.tmp')
      [System.IO.File]::WriteAllText($probe, 'stl-write-probe')
      Remove-Item -LiteralPath $probe -Force
      $ok = $true
      $detail = ('created and writable; free bytes on drive: ' + $freeBytes.ToString())
    }
    catch {
      $detail = ('not creatable/writable: ' + $_.Exception.Message)
    }
  }
  Write-Output ([pscustomobject]@{ Ok = $ok; Detail = $detail; FreeBytes = $freeBytes; Path = $Path })
}

function Test-StlIrrApiHealth {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ApiBaseUrl,
    [ValidateRange(1, 120)][int]$TimeoutSeconds = 30
  )
  $http = Get-StlHttp -Uri ($ApiBaseUrl.TrimEnd('/') + '/api/health') -TimeoutSeconds $TimeoutSeconds
  $ok = ($http.Status -eq 200 -and $http.Body -match '"status"\s*:\s*"ok"')
  Write-Output ([pscustomobject]@{ Ok = $ok; Status = $http.Status; Body = $http.Body; Uri = $http.Uri; Error = $http.Error })
}

function Test-StlPortOpen {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ComputerName,
    [Parameter(Mandatory = $true)][ValidateRange(1, 65535)][int]$Port,
    [ValidateRange(1, 60)][int]$TimeoutSeconds = 10
  )
  $ok = $false
  $detail = ''
  try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $async = $tcp.BeginConnect($ComputerName, $Port, $null, $null)
    $waited = $async.AsyncWaitHandle.WaitOne($TimeoutSeconds * 1000, $false)
    if ($waited -and $tcp.Connected) { $ok = $true; $detail = ('TCP connect to {0}:{1} succeeded' -f $ComputerName, $Port) }
    if (-not $waited) { $detail = ('TCP connect to {0}:{1} timed out' -f $ComputerName, $Port) }
    # a refused connect completes immediately: $waited is true but Connected is false, and neither
    # branch above assigned a detail - the check published Ok=False with Detail='' (seen on
    # STL-12-W17-20261211T053729Z ui-port). Always name the outcome.
    if ($waited -and -not $tcp.Connected) { $detail = ('TCP connect to {0}:{1} refused (nothing listening)' -f $ComputerName, $Port) }
    $tcp.Close()
  }
  catch {
    $detail = ('TCP connect to {0}:{1} failed: {2}' -f $ComputerName, $Port, $_.Exception.Message)
  }
  Write-Output ([pscustomobject]@{ Ok = $ok; Detail = $detail; Port = $Port })
}

function Test-StlNamedPipePresent {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$PipeName)
  $present = $false
  $detail = ''
  try {
    $pipes = [System.IO.Directory]::GetFiles('\\.\pipe\')
    $target = ('\\.\pipe\' + $PipeName)
    foreach ($p in $pipes) { if ($p -eq $target) { $present = $true } }
    if ($present) { $detail = ('named pipe present: ' + $target) }
    if (-not $present) { $detail = ('named pipe NOT present: ' + $target + ' (start the IPD G3 IPC provider first)') }
  }
  catch {
    $detail = ('pipe enumeration failed: ' + $_.Exception.Message)
  }
  Write-Output ([pscustomobject]@{ Ok = $present; Detail = $detail; Pipe = $target })
}

function Get-StlProcessCountByCommandLine {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$CommandLineSubstring)
  $count = 0
  $detail = ''
  try {
    $procs = Get-CimInstance -ClassName Win32_Process -ErrorAction SilentlyContinue
    foreach ($p in $procs) {
      if ($null -ne $p.CommandLine -and $p.CommandLine.Contains($CommandLineSubstring)) { $count = $count + 1 }
    }
    $detail = ('processes whose command line contains "' + $CommandLineSubstring + '": ' + $count.ToString())
  }
  catch {
    $detail = ('process enumeration failed: ' + $_.Exception.Message)
  }
  Write-Output ([pscustomobject]@{ Count = $count; Detail = $detail })
}

function Get-StlEnvNamesFromEnvFile {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$EnvFilePath)
  $names = New-Object System.Collections.Generic.List[string]
  $exists = Test-Path -LiteralPath $EnvFilePath
  if ($exists) {
    foreach ($line in (Get-Content -LiteralPath $EnvFilePath)) {
      $trimmed = $line.Trim()
      if ($trimmed -match '^[A-Za-z_][A-Za-z0-9_]*=') {
        $names.Add($trimmed.Substring(0, $trimmed.IndexOf('=')))
      }
    }
  }
  Write-Output ([pscustomobject]@{ Exists = $exists; Names = $names })
}

function New-StlExecution {
  param(
    [Parameter(Mandatory = $true)][ValidatePattern('^\d{2}$')][string]$Seq,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Workstream,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Objective,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$EvidenceRoot,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$IrrRoot,
    [AllowEmptyString()][string]$IpdRoot = '',
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ApiBaseUrl,
    [AllowEmptyString()][string]$PortfolioId = ''
  )
  $startedAtUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
  $stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
  $executionId = ('STL-' + $Seq + '-' + $Workstream + '-' + $stamp)
  $packageDir = Join-Path (Join-Path (Join-Path $EvidenceRoot 'snapshot-to-live') ($Seq + '-' + $Workstream)) $executionId
  [void](New-Item -ItemType Directory -Path $packageDir -Force)
  [void](New-Item -ItemType Directory -Path (Join-Path $packageDir 'output') -Force)
  $irr = Get-StlGitRevision -RepoRoot $IrrRoot
  $ipdCommit = ''
  $ipdDirty = $false
  $ipdOk = $false
  if ($IpdRoot -ne '') {
    if (Test-Path -LiteralPath $IpdRoot) {
      $ipd = Get-StlGitRevision -RepoRoot $IpdRoot
      $ipdCommit = $ipd.Commit
      $ipdDirty = $ipd.Dirty
      $ipdOk = $ipd.Ok
    }
  }
  $execution = [pscustomobject]@{
    executionId      = $executionId
    seq              = $Seq
    workstream       = $Workstream
    objective        = $Objective
    startedAtUtc     = $startedAtUtc
    evidenceRoot     = $EvidenceRoot
    packageDir       = $packageDir
    irrRoot          = $IrrRoot
    irrCommit        = $irr.Commit
    irrDirty         = $irr.Dirty
    ipdRoot          = $IpdRoot
    ipdCommit        = $ipdCommit
    ipdDirty         = $ipdDirty
    ipdRevisionOk    = $ipdOk
    apiBaseUrl       = $ApiBaseUrl
    portfolioId      = $PortfolioId
    machine          = $env:COMPUTERNAME
    userName         = $env:USERNAME
  }
  $executionJson = $execution | ConvertTo-Json -Depth 6
  Write-StlUtf8NoBom -Path (Join-Path $packageDir 'execution.json') -Text $executionJson
  Write-Output $execution
}

function New-StlManifestForDir {
  param(
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$PackageDir,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ExecutionId,
    [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Workstream,
    [AllowEmptyString()][string]$Note = ''
  )
  $manifestPath = Join-Path $PackageDir 'manifest.json'
  $files = Get-ChildItem -LiteralPath $PackageDir -Recurse -File
  $entries = New-Object System.Collections.Generic.List[object]
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($PackageDir.Length).TrimStart('\', '/')
    if ($rel -eq 'manifest.json' -or $rel -eq 'manifest-verify.json') { continue }
    $entries.Add([pscustomobject]@{ path = $rel; bytes = $f.Length; sha256 = (Get-StlSha256 -Path $f.FullName) })
  }
  $manifest = [pscustomobject]@{
    executionId   = $ExecutionId
    workstream    = $Workstream
    createdAtUtc  = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
    algorithm     = 'SHA-256'
    note          = $Note
    fileCount     = $entries.Count
    files         = $entries
  }
  Write-StlUtf8NoBom -Path $manifestPath -Text ($manifest | ConvertTo-Json -Depth 6)
  Write-Output $manifestPath
}

function Test-StlManifestFile {
  param([Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ManifestPath)
  $manifest = Read-StlJson -Path $ManifestPath
  $packageDir = Split-Path -Parent $ManifestPath
  $mismatches = New-Object System.Collections.Generic.List[string]
  $missing = New-Object System.Collections.Generic.List[string]
  $verified = 0
  # ConvertFrom-Json in Windows PowerShell 5.1 can preserve nested arrays from the manifest.
  # Walk collection layers explicitly so every iteration receives one entry object; keep the
  # result in an array so zero, one, and many entries retain their exact cardinality.
  $rawEntries = Get-StlProp -Object $manifest -Name 'files'
  $pendingEntries = New-Object System.Collections.Stack
  if ($null -ne $rawEntries) { $pendingEntries.Push([pscustomobject]@{ Value = $rawEntries }) }
  $entryList = New-Object System.Collections.Generic.List[object]
  while ($pendingEntries.Count -gt 0) {
    $entryWrapper = $pendingEntries.Pop()
    $candidate = $entryWrapper.Value
    if ($null -eq $candidate) { continue }
    if ($candidate -is [System.Collections.IEnumerable] -and $candidate -isnot [string] -and $candidate -isnot [System.Collections.IDictionary]) {
      $children = New-Object System.Collections.Generic.List[object]
      foreach ($child in $candidate) { $children.Add($child) }
      for ($i = $children.Count - 1; $i -ge 0; $i--) {
        $pendingEntries.Push([pscustomobject]@{ Value = $children[$i] })
      }
      continue
    }
    $entryList.Add($candidate)
  }
  $entries = @($entryList.ToArray())
  $entryIndex = 0
  foreach ($entry in $entries) {
    # A nested one-item path array is also collapsed to its scalar string. Ambiguous arrays are
    # rejected before Join-Path rather than being implicitly converted or silently truncated.
    $pathValue = Get-StlProp -Object $entry -Name 'path'
    while ($null -ne $pathValue -and $pathValue -is [System.Collections.IEnumerable] -and $pathValue -isnot [string] -and $pathValue -isnot [System.Collections.IDictionary]) {
      $pathParts = New-Object System.Collections.Generic.List[object]
      foreach ($part in $pathValue) { $pathParts.Add($part) }
      if ($pathParts.Count -ne 1) { $pathValue = $null; break }
      $pathValue = $pathParts[0]
    }
    if ($pathValue -isnot [string]) {
      $mismatches.Add(('entry[' + $entryIndex + '] path is not a scalar string'))
      $entryIndex = $entryIndex + 1
      continue
    }
    if ([string]::IsNullOrWhiteSpace($pathValue)) {
      $mismatches.Add(('entry[' + $entryIndex + '] path is not a scalar string'))
      $entryIndex = $entryIndex + 1
      continue
    }
    $relativePath = $pathValue
    $expectedHash = Get-StlProp -Object $entry -Name 'sha256'
    if ($expectedHash -isnot [string]) {
      $mismatches.Add($relativePath)
      $entryIndex = $entryIndex + 1
      continue
    }
    if ($expectedHash -eq '') {
      $mismatches.Add($relativePath)
      $entryIndex = $entryIndex + 1
      continue
    }
    $full = Join-Path -Path $packageDir -ChildPath $relativePath
    if (-not (Test-Path -LiteralPath $full)) { $missing.Add($relativePath); $entryIndex = $entryIndex + 1; continue }
    $actual = Get-StlSha256 -Path $full
    if ($actual -ne $expectedHash) { $mismatches.Add($relativePath) }
    if ($actual -eq $expectedHash) { $verified = $verified + 1 }
    $entryIndex = $entryIndex + 1
  }
  $ok = ($mismatches.Count -eq 0 -and $missing.Count -eq 0 -and $verified -eq $entries.Count)
  Write-Output ([pscustomobject]@{
    Ok         = $ok
    Manifest   = $ManifestPath
    FileCount  = $entries.Count
    Verified   = $verified
    Mismatches = $mismatches
    Missing    = $missing
    CheckedAtUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
  })
}

function Complete-StlExecution {
  param(
    [Parameter(Mandatory = $true)][pscustomobject]$Context,
    [Parameter(Mandatory = $true)][ValidateSet('PASS', 'FAIL', 'BLOCKED', 'INCONCLUSIVE')][string]$Result,
    [Parameter(Mandatory = $true)][AllowEmptyCollection()][System.Collections.ArrayList]$Checks,
    [Parameter(Mandatory = $true)][AllowEmptyCollection()][System.Collections.Generic.List[string]]$Diagnostics,
    [AllowEmptyString()][string]$DownstreamNote = '',
    [AllowEmptyString()][string]$ResumeRequirement = ''
  )
  $finishedAtUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
  $failedChecks = @($Checks | Where-Object { -not $_.Ok })
  $resultDoc = [pscustomobject]@{
    executionId       = $Context.executionId
    seq               = $Context.seq
    workstream        = $Context.workstream
    objective         = $Context.objective
    result            = $Result
    startedAtUtc      = $Context.startedAtUtc
    finishedAtUtc     = $finishedAtUtc
    irrCommit         = $Context.irrCommit
    irrDirty          = $Context.irrDirty
    ipdCommit         = $Context.ipdCommit
    ipdDirty          = $Context.ipdDirty
    checks            = $Checks
    failedCheckCount  = $failedChecks.Count
    diagnostics       = $Diagnostics
    downstreamNote    = $DownstreamNote
    resumeRequirement = $ResumeRequirement
  }
  Write-StlUtf8NoBom -Path (Join-Path $Context.packageDir 'checks.json') -Text ($Checks | ConvertTo-Json -Depth 6)
  Write-StlUtf8NoBom -Path (Join-Path $Context.packageDir 'result.json') -Text ($resultDoc | ConvertTo-Json -Depth 8)
  $manifestPath = New-StlManifestForDir -PackageDir $Context.packageDir -ExecutionId $Context.executionId -Workstream $Context.workstream -Note 'auto-sealed at completion'
  $verify = Test-StlManifestFile -ManifestPath $manifestPath
  Write-StlUtf8NoBom -Path (Join-Path $Context.packageDir 'manifest-verify.json') -Text ($verify | ConvertTo-Json -Depth 6)
  $consolidatedDir = Join-Path (Join-Path $Context.evidenceRoot 'snapshot-to-live') 'consolidated'
  [void](New-Item -ItemType Directory -Path $consolidatedDir -Force)
  $pointer = [pscustomobject]@{
    executionId = $Context.executionId
    seq = $Context.seq
    workstream = $Context.workstream
    result = $Result
    finishedAtUtc = $finishedAtUtc
    packageDir = $Context.packageDir
    manifest = $manifestPath
    manifestVerifyOk = $verify.Ok
  }
  Write-StlUtf8NoBom -Path (Join-Path $consolidatedDir ('latest-' + $Context.seq + '-' + $Context.workstream + '.json')) -Text ($pointer | ConvertTo-Json -Depth 6)
  Write-Output ('RESULT [{0}] {1} seq={2} {3} -> {4}' -f $Result, $Context.executionId, $Context.seq, $Context.workstream, $Context.packageDir)
  Write-Output ([pscustomobject]@{
    Result = $Result
    ExecutionId = $Context.executionId
    Workstream = $Context.workstream
    PackageDir = $Context.packageDir
    ManifestVerifyOk = $verify.Ok
    FailedChecks = $failedChecks
    Diagnostics = $Diagnostics
  })
}

# W03 inventory reconciliation, factored as a pure function so the Pester suite can drive it
# with the supplied host response shapes. PS 5.1 compatible; null-safe (no member access on a
# possibly-null value: every read goes through a null guard first).
# Shape contract (from the authoritative transport + capture code):
#   capture summary (SANITIZED): portfolio.revision, portfolio.holdingsCountReported,
#     portfolio.holdingsArrayLength, portfolio.provenanceDigestPresent/Length,
#     portfolio.matchingHistoryEntry{revision,operation,holdingsCount}.
#     It NEVER contains portfolio.holdingsCount and NEVER carries the digest VALUE.
#   API detail: nested under `portfolio`: portfolio.revision, portfolio.holdings,
#     portfolio.totalHoldingsCount, portfolio.provenanceDigest.
#   API revisions: { revisions: [ { revision, operation, holdingsCount, provenanceDigest, ... } ] }.
#   API holdings GET: 405 (write-only endpoint, Allow: PUT) - unsupported, NOT zero holdings.
#   Local exact capture (LOCAL-ONLY-DO-NOT-PUBLISH/exact-owner-bound-portfolio-capture.json):
#     irrMirror.firstView.provenanceDigest carries the actual digest string.
function Compare-StlW03Inventory {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)]$CaptureSummary,
    [Parameter(Mandatory = $true)]$Detail,
    [Parameter(Mandatory = $true)]$Revisions,
    [Parameter(Mandatory = $true)][int]$HoldingsEndpointStatus,
    $ExactCapture = $null
  )
  $problems = [System.Collections.Generic.List[string]]@()

  # capture summary (sanitized): revision + reported/array holdings count; digest VALUE is not here
  $capRevision = $null
  $capHoldings = $null
  $capDigestPresent = $false
  $capDigestLength = 0
  if ($null -ne $CaptureSummary -and $null -ne $CaptureSummary.portfolio) {
    $capPortfolio = $CaptureSummary.portfolio
    $capRevision = $capPortfolio.revision
    if ($null -ne $capPortfolio.holdingsCountReported) { $capHoldings = $capPortfolio.holdingsCountReported }
    if ($null -eq $capHoldings -and $null -ne $capPortfolio.holdingsArrayLength) { $capHoldings = $capPortfolio.holdingsArrayLength }
    if ($null -ne $capPortfolio.provenanceDigestPresent) { $capDigestPresent = [bool]$capPortfolio.provenanceDigestPresent }
    if ($null -ne $capPortfolio.provenanceDigestLength) { $capDigestLength = $capPortfolio.provenanceDigestLength }
  }
  if ($null -eq $capRevision) { $problems.Add('capture summary: portfolio.revision missing') }
  if ($null -eq $capHoldings) { $problems.Add('capture summary: neither holdingsCountReported nor holdingsArrayLength present (holdingsCount is not expected in the sanitized summary)') }

  # API detail: nested under `portfolio`
  $detailRevision = $null
  $detailTotal = $null
  $detailArrayCount = $null
  $detailDigest = $null
  if ($null -ne $Detail -and $null -ne $Detail.portfolio) {
    $dp = $Detail.portfolio
    $detailRevision = $dp.revision
    $detailTotal = $dp.totalHoldingsCount
    if ($null -ne $dp.holdings) { $detailArrayCount = (ConvertTo-StlJsonArray -Value $dp.holdings).Count }
    $detailDigest = $dp.provenanceDigest
  }
  if ($null -eq $Detail -or $null -eq $Detail.portfolio) { $problems.Add('detail response: not nested under portfolio (expected { portfolio: {...} })') }

  # holdings endpoint: 405 = unsupported (write-only), 503 = unavailable; never zero holdings
  $holdingsClassification = 'unknown'
  if ($HoldingsEndpointStatus -eq 405) { $holdingsClassification = 'unsupported-405-write-only' }
  if ($HoldingsEndpointStatus -eq 503) { $holdingsClassification = 'unavailable-503' }
  if ($HoldingsEndpointStatus -eq 200) { $holdingsClassification = 'supported-200' }
  if ($HoldingsEndpointStatus -ne 405 -and $HoldingsEndpointStatus -ne 503 -and $HoldingsEndpointStatus -ne 200) { $problems.Add('holdings endpoint: unexpected status ' + $HoldingsEndpointStatus) }

  # revisions history: exactly one entry at the captured revision, with matching count + digest
  $entries = @()
  if ($null -ne $Revisions -and $null -ne $Revisions.revisions) { $entries = ConvertTo-StlJsonArray -Value $Revisions.revisions }
  $matching = @($entries | Where-Object { $null -ne $_ -and $null -ne $_.revision -and ('' + $_.revision) -eq ('' + $capRevision) })
  $matchCount = $matching.Count
  $matchOperation = $null
  $matchHoldingsCount = $null
  $matchDigest = $null
  if ($matchCount -ge 1) {
    $m = $matching[0]
    $matchOperation = $m.operation
    $matchHoldingsCount = $m.holdingsCount
    $matchDigest = $m.provenanceDigest
  }
  if ($matchCount -ne 1) { $problems.Add('revisions history: expected exactly 1 entry at revision ' + $capRevision + ', found ' + $matchCount) }

  # digest comparison: actual strings only - detail vs revisions entry vs local exact capture.
  # The sanitized summary is NEVER a digest source (it carries only present/length).
  $exactDigest = $null
  if ($null -ne $ExactCapture -and $null -ne $ExactCapture.irrMirror -and $null -ne $ExactCapture.irrMirror.firstView) {
    $exactDigest = $ExactCapture.irrMirror.firstView.provenanceDigest
  }
  $digestDetailVsHistory = $false
  if ($null -ne $detailDigest -and ('' + $detailDigest).Length -gt 0 -and $null -ne $matchDigest) {
    $digestDetailVsHistory = (([string]$detailDigest) -eq ([string]$matchDigest))
  }
  if (-not $digestDetailVsHistory) { $problems.Add('provenanceDigest mismatch: detail vs revisions history entry (compared by exact string equality)') }
  $digestDetailVsExact = $null
  if ($null -ne $exactDigest -and ('' + $exactDigest).Length -gt 0) {
    $digestDetailVsExact = (([string]$detailDigest) -eq ([string]$exactDigest))
    if (-not $digestDetailVsExact) { $problems.Add('provenanceDigest mismatch: detail vs local exact capture') }
  }

  $revisionOk = ($null -ne $capRevision -and $null -ne $detailRevision -and ('' + $detailRevision) -eq ('' + $capRevision))
  $holdingsOk = ($null -ne $capHoldings -and $null -ne $detailTotal -and $null -ne $detailArrayCount -and [int]$detailTotal -eq [int]$capHoldings -and [int]$detailArrayCount -eq [int]$capHoldings)
  $historyOk = ($matchCount -eq 1 -and $null -ne $matchHoldingsCount -and [int]$matchHoldingsCount -eq [int]$capHoldings)
  if (-not $revisionOk) { $problems.Add('revision mismatch: detail ' + $detailRevision + ' vs capture ' + $capRevision) }
  if (-not $holdingsOk) { $problems.Add('holdings count mismatch: capture ' + $capHoldings + ' vs detail totalHoldingsCount ' + $detailTotal + ' / holdings array ' + $detailArrayCount) }
  if ($matchCount -eq 1 -and -not $historyOk) { $problems.Add('revisions entry holdingsCount ' + $matchHoldingsCount + ' != capture ' + $capHoldings) }

  $ok = ($revisionOk -and $holdingsOk -and $historyOk -and $digestDetailVsHistory -and $problems.Count -eq 0)
  Write-Output ([pscustomobject]@{
    Ok = $ok
    Problems = $problems
    CaptureRevision = $capRevision
    CaptureHoldingsCount = $capHoldings
    CaptureDigestPresent = $capDigestPresent
    CaptureDigestLength = $capDigestLength
    DetailRevision = $detailRevision
    DetailTotalHoldingsCount = $detailTotal
    DetailHoldingsArrayCount = $detailArrayCount
    DetailProvenanceDigest = $detailDigest
    HoldingsEndpointStatus = $HoldingsEndpointStatus
    HoldingsEndpointClassification = $holdingsClassification
    RevisionsEntries = $entries.Count
    MatchingRevisionEntries = $matchCount
    MatchingOperation = $matchOperation
    MatchingHoldingsCount = $matchHoldingsCount
    DigestDetailVsHistory = $digestDetailVsHistory
    DigestDetailVsExact = $digestDetailVsExact
    ExactDigestAvailable = ($null -ne $exactDigest -and ('' + $exactDigest).Length -gt 0)
    RevisionOk = $revisionOk
    HoldingsOk = $holdingsOk
    HistoryOk = $historyOk
  })
}

# --- W04 evidence-basis helpers (pure, Pester-testable, PS 5.1, null-safe) ---------------

# Deterministically identify the ACCEPTED revision-1 capture of record by its capture id
# prefix (2026-11-22 host capture d1992178-...), instead of "last summary encountered".
function Find-StlAcceptedCaptureOfRecord {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string[]]$SearchRoots,
    # full accepted capture id of record (2026-11-22 host capture); prefix matching is kept as fallback
    [ValidateNotNullOrEmpty()][string]$CaptureId = 'd1992178-e6e6-4f52-b70a-046db66c446a',
    [ValidateNotNullOrEmpty()][string]$CaptureIdPrefix = 'd1992178',
    [int]$ExpectedRevision = 1
  )
  # --- normalize & de-duplicate the SEARCH ROOTS. An evidential root pair like
  # <root> + <root>\<child> enumerates the same files twice (host 2026-12-03: the
  # historical capture d1992178 was listed TWICE because C:\iips-evidence contains
  # C:\iips-evidence\IID-STAGE4-20261116 and BOTH were enumerated). Roots are normalized
  # with GetFullPath, sorted shortest-first (parents before children) and any root nested
  # under an already-selected root is dropped. The parent enumerates every child file,
  # so dropping the nested root loses no evidence.
  $rootsNorm = @()
  foreach ($root in @($SearchRoots | Where-Object { $null -ne $_ -and ('' + $_) -ne '' })) {
    $rp = '' + $root
    try { $rp = [System.IO.Path]::GetFullPath($rp) } catch { }
    $rp = $rp.TrimEnd('\', '/')
    $rootsNorm += $rp
  }
  $rootsPicked = [System.Collections.Generic.List[string]]@()
  foreach ($rp in ($rootsNorm | Sort-Object -Property { $_.Length }, { $_.ToLowerInvariant() })) {
    $nested = $false
    foreach ($picked in $rootsPicked) {
      if ([string]::Equals($rp, $picked, [System.StringComparison]::OrdinalIgnoreCase)) { $nested = $true; break }
      if ($rp.StartsWith($picked + '\', [System.StringComparison]::OrdinalIgnoreCase)) { $nested = $true; break }
    }
    if (-not $nested) { [void]$rootsPicked.Add($rp) }
  }
  $rootsSeen = [System.Collections.Generic.List[string]]@()
  $candidates = [System.Collections.Generic.List[string]]@()
  $seenFiles = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
  foreach ($root in $rootsPicked) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    [void]$rootsSeen.Add($root)
    # match the capture id in FILE and DIRECTORY names too (the accepted capture dir is
    # e.g. w11-dep1-capture-20261122T101640Z-d1992178\SANITIZED-SUMMARY\...)
    foreach ($f in (Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue)) {
      if ($null -eq $f) { continue }
      $nameHit = ($f.Name.IndexOf($CaptureId, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -or
                 ($f.DirectoryName.IndexOf($CaptureId, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -or
                 ($f.FullName.IndexOf($CaptureIdPrefix, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
      if ($nameHit -or $f.Name -eq 'w11-dep1-capture-summary.json' -or $f.Name -eq 'capture-summary.json') {
        # identical files reached via overlapping roots are enumerated ONCE
        if ($seenFiles.Add($f.FullName)) { $candidates.Add($f.FullName) }
      }
    }
  }
  $matches = [System.Collections.Generic.List[object]]@()
  $problem = ''
  foreach ($c in $candidates) {
    $s = $null
    try { $s = Read-StlJson -Path $c } catch { $s = $null }
    if ($null -eq $s) { continue }
    $cid = ''
    if ($null -ne $s.PSObject.Properties['captureId']) { $cid = '' + $s.captureId }
    $fullHit = ($cid -eq $CaptureId)
    $prefixHit = ($cid.StartsWith($CaptureIdPrefix, [System.StringComparison]::OrdinalIgnoreCase))
    $nameHit = ($c.IndexOf($CaptureId, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
    if ($fullHit -or $prefixHit -or $nameHit) {
      $rev = $null
      if ($null -ne $s.portfolio) { $rev = $s.portfolio.revision }
      $pdl = $null
      if ($null -ne $s.portfolio -and $null -ne $s.portfolio.provenanceDigestLength) { $pdl = '' + $s.portfolio.provenanceDigestLength }
      $matches.Add([pscustomobject]@{ Path = $c; CaptureId = $cid; Revision = $rev; ProvenanceDigestLength = $pdl; Summary = $s })
    }
  }
  # --- group the matched summaries by FULL capture id. Distinct REPRESENTATIONS of the SAME
  # capture (LOCAL-ONLY exact-owner-bound-portfolio-capture.json, SANITIZED-SUMMARY
  # w11-dep1-capture-summary.json, the W03 output capture-summary.json) are ONE capture of
  # record, not "ambiguous" evidence. Genuine ambiguity - DISTINCT capture ids sharing the
  # prefix - and provenance/revision CONFLICTS inside one capture id are still failures.
  $groups = @{}
  foreach ($m in $matches) {
    $cid = '' + $m.CaptureId
    $groupKey = 'id:' + $cid.ToLowerInvariant()
    if ($cid.Length -eq 0) { $groupKey = 'unknown:' + ('' + $m.Path).ToLowerInvariant() }
    if (-not $groups.ContainsKey($groupKey)) { $groups[$groupKey] = New-Object 'System.Collections.Generic.List[object]' }
    [void]$groups[$groupKey].Add($m)
  }
  $selected = $null
  $groupRevision = $null
  $distinctCaptures = @($groups.Keys | Where-Object { $_.StartsWith('id:') }).Count
  if ($groups.Count -eq 1) {
    $members = @($groups.Values)[0]
    $revVals = @($members | ForEach-Object { if ($null -ne $_.Revision) { '' + $_.Revision } } | Sort-Object -Unique)
    $pdlVals = @($members | ForEach-Object { if ($null -ne $_.ProvenanceDigestLength -and ('' + $_.ProvenanceDigestLength) -ne '') { '' + $_.ProvenanceDigestLength } } | Sort-Object -Unique)
    $captureDisp = '' + $members[0].CaptureId
    if ($revVals.Count -gt 1) {
      $problem = ('conflicting revisions for capture ' + $captureDisp + ' across representations (' + (($members | ForEach-Object { '' + $_.Path + ' revision=' + $_.Revision }) -join '; ') + ')')
    } elseif ($pdlVals.Count -gt 1) {
      $problem = ('conflicting provenance digest lengths for capture ' + $captureDisp + ' across representations (' + ($pdlVals -join ' vs ') + ') - representations of the same capture must agree on the digest length')
    } else {
      if ($revVals.Count -eq 1) { $groupRevision = $revVals[0] }
      # canonical representation: SANITIZED-SUMMARY w11-dep1-capture-summary.json preferred;
      # then the W03 output capture-summary.json; then any other representation (LOCAL-ONLY
      # exact). Tie-break by ordinal path for full determinism.
      $ranked = @()
      foreach ($m in $members) {
        $n = [System.IO.Path]::GetFileName('' + $m.Path).ToLowerInvariant()
        $rank = 2
        if ($n -eq 'w11-dep1-capture-summary.json') { $rank = 0 } elseif ($n -eq 'capture-summary.json') { $rank = 1 }
        $ranked += [pscustomobject]@{ Rank = $rank; PathKey = ('' + $m.Path).ToLowerInvariant(); Member = $m }
      }
      $ranked = @($ranked | Sort-Object -Property { $_.Rank }, { $_.PathKey })
      $selected = $ranked[0].Member
    }
  } elseif ($groups.Count -gt 1) {
    $distinctIds = @($groups.Keys | ForEach-Object {
      if ($_.StartsWith('id:')) { $_.Substring(3) } else { '(captureId absent in one matched summary)' }
    } | Sort-Object)
    $rawPaths = ($matches | ForEach-Object { $_.Path }) -join '; '
    $problem = ('ambiguous accepted-capture evidence: ' + $matches.Count + ' summaries across ' + $distinctCaptures + ' distinct capture(s) match capture-id prefix ' + $CaptureIdPrefix + ' (captures: ' + ($distinctIds -join ', ') + ') (' + $rawPaths + ')')
  } else {
    $problem = ('no capture evidence matching accepted capture id ' + $CaptureId + ' (prefix ' + $CaptureIdPrefix + ') found under the search roots: ' + ($rootsSeen -join '; '))
  }
  if ($null -ne $selected) {
    if ($null -eq $groupRevision -or [int]$groupRevision -ne $ExpectedRevision) {
      $problem = ('accepted capture ' + $selected.CaptureId + ' found at ' + $selected.Path + ' but its revision is ' + $groupRevision + ', expected ' + $ExpectedRevision)
      $selected = $null
    }
  }
  Write-Output ([pscustomobject]@{
    Found     = ($null -ne $selected)
    Problem   = $problem
    Path      = $(if ($null -ne $selected) { $selected.Path } else { '' })
    CaptureId = $(if ($null -ne $selected) { $selected.CaptureId } else { '' })
    # NEVER manufacture a baseline: revision stays $null when not located (no revision zero)
    Revision  = $(if ($null -ne $selected) { if ($null -ne $groupRevision) { [int]$groupRevision } else { $selected.Revision } } else { $null })
    Status    = $(if ($null -ne $selected) { 'located' } else { 'not-located-baseline-unavailable' })
    Summary   = $(if ($null -ne $selected) { $selected.Summary } else { $null })
    ScannedCount = $candidates.Count
    MatchCount   = $matches.Count
    CaptureCount = $groups.Count
    EvidencePaths = @($matches | ForEach-Object { '' + $_.Path } | Sort-Object)
    RootsSearched = $rootsSeen
  })
}

# --- W09 capture discovery + same-run evidence binding (pure, Pester-testable, PS 5.1) ------
#
# A W09 package writes its capture ONE level deeper than a naive reading of the package layout
# suggests: the capture CLI creates a per-run directory named w11-dep1-capture-<UTC stamp>-<id>
# and writes the two artifacts INSIDE it:
#
#   <W09 package>\output\capture\w11-dep1-capture-20261209T111212Z-0956c6b6\
#       SANITIZED-SUMMARY\w11-dep1-capture-summary.json                       (publishable)
#       LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json    (host-only)
#
# So a search for <package>\output\capture\SANITIZED-SUMMARY\... finds NOTHING. This helper is
# the deterministic resolver: it searches ONLY the given capture root (the current package's
# output\capture), requires EXACTLY ONE capture directory that carries both artifacts, and
# fails closed with a specific diagnostic on zero or on several. It never reads the contents of
# the LOCAL-ONLY exact capture - existence and path only.
function Find-StlW09CaptureDirectory {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string]$CaptureRoot,
    [AllowEmptyString()][string]$SummaryFileName = 'w11-dep1-capture-summary.json',
    [AllowEmptyString()][string]$ExactFileName = 'exact-owner-bound-portfolio-capture.json',
    # DEFAULT FALSE: only the freshly created w11-dep1-capture-* CHILD directories count, so a
    # package whose artifacts sit directly under output\capture (the layout the runner used to
    # ASSUME) is NOT accepted as a capture and the discovery stays deterministic.
    # TRUE is for callers that validate a directory they were given (W06 -CaptureDirectory,
    # W13 -CaptureDirectory): the root itself may then be the capture directory, and if it is,
    # its children are not searched - so "root + one child both valid" can never pick one.
    [bool]$IncludeRoot = $false
  )
  $sep = [System.IO.Path]::DirectorySeparatorChar
  $summaryRel = 'SANITIZED-SUMMARY' + $sep + $SummaryFileName
  $exactRel = 'LOCAL-ONLY-DO-NOT-PUBLISH' + $sep + $ExactFileName
  $rootSeen = $false
  $candidates = [System.Collections.Generic.List[object]]@()
  $rejected = [System.Collections.Generic.List[string]]@()
  if (-not [string]::IsNullOrWhiteSpace($CaptureRoot) -and (Test-Path -LiteralPath $CaptureRoot -PathType Container)) {
    $rootSeen = $true
    $rootSelf = $null
    if ($IncludeRoot) {
      $rootSummary = Join-Path $CaptureRoot $summaryRel
      $rootExact = Join-Path $CaptureRoot $exactRel
      if ((Test-Path -LiteralPath $rootSummary -PathType Leaf) -and (Test-Path -LiteralPath $rootExact -PathType Leaf)) {
        $rootSelf = [pscustomobject]@{
          DirectoryPath    = $CaptureRoot
          DirectoryName    = (Split-Path -Leaf ($CaptureRoot.TrimEnd('\', '/')))
          SummaryPath      = $rootSummary
          ExactCapturePath = $rootExact
        }
      }
    }
    if ($null -ne $rootSelf) {
      $candidates.Add($rootSelf)
      $rootSeen = $true
    }
    # DIRECT children only (when the root itself is not a capture): the capture directory is
    # created by the capture CLI directly under output\capture. Nothing else is consulted.
    foreach ($d in $(if ($null -ne $rootSelf) { @() } else { @(Get-ChildItem -LiteralPath $CaptureRoot -Directory -ErrorAction SilentlyContinue) })) {
      if ($null -eq $d) { continue }
      $summaryPath = Join-Path $d.FullName $summaryRel
      $exactPath = Join-Path $d.FullName $exactRel
      $hasSummary = Test-Path -LiteralPath $summaryPath -PathType Leaf
      $hasExact = Test-Path -LiteralPath $exactPath -PathType Leaf
      if ($hasSummary -and $hasExact) {
        $candidates.Add([pscustomobject]@{
          DirectoryPath    = $d.FullName
          DirectoryName    = $d.Name
          SummaryPath      = $summaryPath
          ExactCapturePath = $exactPath
        })
        continue
      }
      if ($hasSummary -or $hasExact) {
        $why = 'summary and exact capture are not both present inside ' + $d.Name
        if ($hasSummary -and -not $hasExact) { $why = 'SANITIZED-SUMMARY summary present but LOCAL-ONLY exact capture missing inside ' + $d.Name }
        if ($hasExact -and -not $hasSummary) { $why = 'LOCAL-ONLY exact capture present but SANITIZED-SUMMARY summary missing inside ' + $d.Name }
        $rejected.Add($why)
      }
    }
  }
  $code = 'OK'
  $reason = ''
  $selected = $null
  if (-not $rootSeen) {
    $code = 'CAPTURE_ROOT_MISSING'
    $reason = 'the W09 capture root does not exist or is not a directory: ' + $CaptureRoot
  }
  if ($rootSeen -and $candidates.Count -eq 0) {
    $code = 'NO_CAPTURE_CANDIDATE'
    $reason = 'no capture directory under ' + $CaptureRoot + ' contains BOTH SANITIZED-SUMMARY\' + $SummaryFileName + ' and LOCAL-ONLY-DO-NOT-PUBLISH\' + $ExactFileName
    if ($rejected.Count -gt 0) { $reason = $reason + ' (incomplete candidates: ' + ($rejected -join '; ') + ')' }
  }
  if ($rootSeen -and $candidates.Count -gt 1) {
    $code = 'AMBIGUOUS_CAPTURE'
    $reason = 'ambiguous evidence: ' + $candidates.Count + ' capture directories under ' + $CaptureRoot + ' each contain both artifacts (' + (($candidates | ForEach-Object { $_.DirectoryName }) -join ', ') + ') - exactly one is required'
  }
  if ($candidates.Count -eq 1) { $selected = $candidates[0] }
  Write-Output ([pscustomobject]@{
    Found            = ($null -ne $selected)
    Code             = $code
    Reason           = $reason
    CaptureRoot      = $CaptureRoot
    CaptureDir       = $(if ($null -ne $selected) { $selected.DirectoryPath } else { '' })
    CaptureDirName   = $(if ($null -ne $selected) { $selected.DirectoryName } else { '' })
    SummaryPath      = $(if ($null -ne $selected) { $selected.SummaryPath } else { '' })
    ExactCapturePath = $(if ($null -ne $selected) { $selected.ExactCapturePath } else { '' })
    CandidateCount   = $candidates.Count
    CandidateNames   = @($candidates | ForEach-Object { $_.DirectoryName })
    Rejected         = @($rejected)
  })
}

# Read ONLY the sanitized W09 capture summary and enforce the minimum revision. The LOCAL-ONLY
# exact capture is never opened. Nothing is echoed except values the summary already declares
# publishable: the capture id, the outcome, the revision and the holdings counts.
function Test-StlCaptureSummaryRevision {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string]$SummaryPath,
    [Parameter(Mandatory = $true)][int]$MinRevision
  )
  $ok = $false
  $code = 'OK'
  $reason = ''
  $revision = $null
  $holdingsCountReported = $null
  $holdingsArrayLength = $null
  $captureId = ''
  $outcome = ''
  $summary = $null
  if (-not (Test-Path -LiteralPath $SummaryPath -PathType Leaf)) {
    $code = 'SUMMARY_MISSING'
    $reason = 'sanitized capture summary not found: ' + $SummaryPath
  }
  if ($code -eq 'OK') {
    try { $summary = Read-StlJson -Path $SummaryPath } catch { $summary = $null; $code = 'SUMMARY_UNREADABLE'; $reason = 'sanitized capture summary is not readable JSON: ' + $_.Exception.Message }
  }
  if ($code -eq 'OK' -and $null -eq $summary) {
    $code = 'SUMMARY_UNREADABLE'
    $reason = 'sanitized capture summary parsed to nothing: ' + $SummaryPath
  }
  if ($code -eq 'OK') {
    $captureId = '' + (Get-StlProp -Object $summary -Name 'captureId')
    $outcome = '' + (Get-StlProp -Object $summary -Name 'outcome')
    $portfolio = Get-StlProp -Object $summary -Name 'portfolio'
    $revision = Get-StlProp -Object $portfolio -Name 'revision'
    $holdingsCountReported = Get-StlProp -Object $portfolio -Name 'holdingsCountReported'
    $holdingsArrayLength = Get-StlProp -Object $portfolio -Name 'holdingsArrayLength'
    if ($outcome -ne 'CONSISTENT_CAPTURE') {
      $code = 'SUMMARY_NOT_CONSISTENT'
      $reason = 'sanitized capture summary outcome is not CONSISTENT_CAPTURE (read: ' + $outcome + ')'
    }
    if ($outcome -eq 'CONSISTENT_CAPTURE' -and $null -eq $revision) {
      $code = 'SUMMARY_REVISION_MISSING'
      $reason = 'sanitized capture summary carries no portfolio.revision; the revision cannot be verified'
    }
  }
  if ($code -eq 'OK') {
    $revisionNumber = $null
    try { $revisionNumber = [int]$revision } catch { $revisionNumber = $null }
    if ($null -eq $revisionNumber) {
      $code = 'SUMMARY_REVISION_UNREADABLE'
      $reason = 'sanitized capture summary revision is not an integer'
    }
    if ($null -ne $revisionNumber -and $revisionNumber -lt $MinRevision) {
      $code = 'REVISION_BELOW_MINIMUM'
      $reason = 'capture revision ' + $revisionNumber + ' is below the required minimum ' + $MinRevision
    }
    if ($null -ne $revisionNumber -and $revisionNumber -ge $MinRevision) { $ok = $true; $revision = $revisionNumber }
  }
  Write-Output ([pscustomobject]@{
    Ok                    = $ok
    Code                  = $code
    Reason                = $reason
    SummaryPath           = $SummaryPath
    MinRevision           = $MinRevision
    Revision              = $revision
    CaptureId             = $captureId
    HoldingsCountReported = $holdingsCountReported
    HoldingsArrayLength   = $holdingsArrayLength
    Summary               = $(if ($ok) { $summary } else { $null })
  })
}

# A W06 package is bound to a capture only when it carries a same-run binding file naming the
# EXACT capture directory, the exact summary and the exact LOCAL-ONLY capture of THIS run. The
# comparison is ordinal-ignore-case (Windows paths), never a "newest package" heuristic.
function Test-StlSameRunCaptureBinding {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string]$BindingPath,
    [Parameter(Mandatory = $true)][AllowEmptyString()][string]$CaptureDir,
    [Parameter(Mandatory = $true)][AllowEmptyString()][string]$ExactCapturePath,
    [Parameter(Mandatory = $true)][AllowEmptyString()][string]$SummaryPath
  )
  $ok = $false
  $code = 'OK'
  $reason = ''
  $binding = $null
  $boundCaptureDir = ''
  $boundExact = ''
  $boundSummary = ''
  if (-not (Test-Path -LiteralPath $BindingPath -PathType Leaf)) {
    $code = 'BINDING_MISSING'
    $reason = 'same-run binding file not found: ' + $BindingPath
  }
  if ($code -eq 'OK') {
    try { $binding = Read-StlJson -Path $BindingPath } catch { $binding = $null; $code = 'BINDING_UNREADABLE'; $reason = 'same-run binding file is not readable JSON: ' + $_.Exception.Message }
  }
  if ($code -eq 'OK' -and $null -eq $binding) {
    $code = 'BINDING_UNREADABLE'
    $reason = 'same-run binding file parsed to nothing: ' + $BindingPath
  }
  if ($code -eq 'OK') {
    $boundCaptureDir = '' + (Get-StlProp -Object $binding -Name 'captureDirectory')
    $boundExact = '' + (Get-StlProp -Object $binding -Name 'exactCapturePath')
    $boundSummary = '' + (Get-StlProp -Object $binding -Name 'sanitizedSummaryPath')
    $boundHash = '' + (Get-StlProp -Object $binding -Name 'exactCaptureSha256')
    $dirMatch = [string]::Equals($boundCaptureDir.TrimEnd('\'), $CaptureDir.TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)
    $exactMatch = [string]::Equals($boundExact.TrimEnd('\'), $ExactCapturePath.TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)
    $summaryMatch = [string]::Equals($boundSummary.TrimEnd('\'), $SummaryPath.TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)
    if (-not $dirMatch) { $code = 'BINDING_CAPTURE_DIR_MISMATCH'; $reason = 'the W06 binding names a different capture directory than the one this run resolved' }
    if ($dirMatch -and -not $exactMatch) { $code = 'BINDING_EXACT_MISMATCH'; $reason = 'the W06 binding names a different LOCAL-ONLY exact capture than the one this run resolved' }
    if ($dirMatch -and $exactMatch -and -not $summaryMatch) { $code = 'BINDING_SUMMARY_MISMATCH'; $reason = 'the W06 binding names a different sanitized summary than the one this run resolved' }
    if ($dirMatch -and $exactMatch -and $summaryMatch) {
      $ok = $true
      # the recorded digest is compared with the file on disk WITHOUT reading its contents into
      # output: only the equality of two hashes is reported.
      if ($boundHash -ne '' -and (Test-Path -LiteralPath $ExactCapturePath -PathType Leaf)) {
        $actualHash = Get-StlSha256 -Path $ExactCapturePath
        if (-not [string]::Equals($boundHash, $actualHash, [System.StringComparison]::OrdinalIgnoreCase)) {
          $ok = $false
          $code = 'BINDING_EXACT_HASH_MISMATCH'
          $reason = 'the LOCAL-ONLY exact capture digest no longer matches the digest recorded by the W06 measurement (the file changed since then)'
        }
      }
    }
  }
  Write-Output ([pscustomobject]@{
    Ok                   = $ok
    Code                 = $code
    Reason               = $reason
    BindingPath          = $BindingPath
    CaptureDirectory     = $boundCaptureDir
    ExactCapturePath     = $boundExact
    SanitizedSummaryPath = $boundSummary
  })
}

# Resolve the single capture directory of a package output tree:
# <package>\output\capture\<capture dir> - used to validate a capture supplied explicitly and to
# fail closed when a standalone package tree does not carry exactly one.
# True when Path is the same directory as Parent or lies beneath it (case-insensitive, normalised).
# Used by the orchestration runner to prove every script path it invokes belongs to the repository
# root it resolved, and by the staged scripts to prove a supplied package path belongs to the run.
function Test-StlPathUnder {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Parent
  )
  $p = [System.IO.Path]::GetFullPath($Path).TrimEnd('\')
  $q = [System.IO.Path]::GetFullPath($Parent).TrimEnd('\')
  if ([string]::Equals($p, $q, [System.StringComparison]::OrdinalIgnoreCase)) { Write-Output $true; return }
  $prefix = $q + '\'
  Write-Output ([bool]$p.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase))
}

function Find-StlBoundCaptureUnderPackage {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][string]$PackageOutputRoot)
  $captureRoot = Join-Path $PackageOutputRoot 'capture'
  Write-Output (Find-StlW09CaptureDirectory -CaptureRoot $captureRoot)
}

# Read the W03 latest-live evidence deterministically by execution id:
#   <EvidenceRoot>\snapshot-to-live\02-W03\<executionId>\result.json (+ output\capture-summary.json)
function Get-StlW03ExecutionEvidence {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)][string]$EvidenceRoot,
    [ValidateNotNullOrEmpty()][string]$ExecutionId = 'STL-02-W03-20261125T100309Z'
  )
  $packageDir = Join-Path (Join-Path (Join-Path $EvidenceRoot 'snapshot-to-live') '02-W03') $ExecutionId
  $resultDoc = $null
  $captureSummary = $null
  $manifestVerify = $null
  $problem = ''
  if (Test-Path -LiteralPath (Join-Path $packageDir 'result.json')) {
    $resultDoc = Read-StlJson -Path (Join-Path $packageDir 'result.json')
    if ($null -ne $resultDoc.executionId -and ('' + $resultDoc.executionId) -ne $ExecutionId) {
      $problem = ('execution id mismatch: dir ' + $packageDir + ' holds result.json for ' + $resultDoc.executionId)
      $resultDoc = $null
    }
  }
  if ($null -eq $resultDoc) { $problem = ('W03 execution ' + $ExecutionId + ' result.json not found under ' + $packageDir) }
  # The manifest verification is its own file (manifest-verify.json, written by
  # Complete-StlExecution) - read THAT; never infer it from a missing summary property.
  if (Test-Path -LiteralPath (Join-Path $packageDir 'manifest-verify.json')) {
    $manifestVerify = Read-StlJson -Path (Join-Path $packageDir 'manifest-verify.json')
  }
  if (Test-Path -LiteralPath (Join-Path $packageDir 'output\capture-summary.json')) {
    $captureSummary = Read-StlJson -Path (Join-Path $packageDir 'output\capture-summary.json')
  }
  $revision = $null
  $holdings = $null
  if ($null -ne $captureSummary -and $null -ne $captureSummary.portfolio) {
    $revision = $captureSummary.portfolio.revision
    if ($null -ne $captureSummary.portfolio.holdingsCountReported) { $holdings = $captureSummary.portfolio.holdingsCountReported }
    if ($null -eq $holdings -and $null -ne $captureSummary.portfolio.holdingsArrayLength) { $holdings = $captureSummary.portfolio.holdingsArrayLength }
  }
  Write-Output ([pscustomobject]@{
    Found            = ($null -ne $resultDoc)
    Problem          = $problem
    ExecutionId      = $ExecutionId
    PackageDir       = $packageDir
    Result           = $(if ($null -ne $resultDoc) { '' + $resultDoc.result } else { '' })
    # the exact execution's manifest-verify.json file is AUTHORITATIVE for ManifestVerifyOk:
    # when the file is absent the value is $false (explicitly unverified), never inferred from
    # result.json - the result.json property is exposed separately as ManifestVerifyResultJsonOk
    ManifestVerifyOk = $(if ($null -ne $manifestVerify -and $null -ne $manifestVerify.PSObject.Properties['Ok']) { [bool]$manifestVerify.Ok } else { $false })
    ManifestVerifySource = $(if ($null -ne $manifestVerify) { 'manifest-verify.json' } else { 'absent' })
    ManifestVerifyResultJsonOk = $(if ($null -ne $resultDoc -and $null -ne $resultDoc.PSObject.Properties['manifestVerifyOk']) { [bool]$resultDoc.manifestVerifyOk } else { $null })
    ManifestVerifyFile = $(if ($null -ne $manifestVerify) { (Join-Path $packageDir 'manifest-verify.json') } else { '' })
    ManifestVerifyFileCount = $(if ($null -ne $manifestVerify -and $null -ne $manifestVerify.PSObject.Properties['FileCount']) { $manifestVerify.FileCount } else { $null })
    ManifestVerifyVerified = $(if ($null -ne $manifestVerify -and $null -ne $manifestVerify.PSObject.Properties['Verified']) { $manifestVerify.Verified } else { $null })
    FailedCheckCount = $(if ($null -ne $resultDoc -and $null -ne $resultDoc.PSObject.Properties['failedCheckCount']) { [int]$resultDoc.failedCheckCount } else { $null })
    Revision         = $revision
    HoldingsCount    = $holdings
    CaptureSummary   = $captureSummary
  })
}

# Compare the evidence bases WITHOUT merging them.
#
# RE-BASELINED 2026-12-03 (Principal/Product Owner/Program Authority single-user decision,
# docs/integration/W04-REVISION5-CENSUS-REBASELINE-DECISION-2026-12-03.md): the CURRENT census
# basis is revision 5 - 65 in-scope DHAN_PORTFOLIO rows, 65 stored securityIdentity.securityId
# present, 0 null - supplied by the IPD exchange-persistence correction (IPD PR #246, migration
# 009_holding_exchange, merged as 0a0bb19). The historical revision-1 accepted census
# (64/1/63, AGI Greenpac ISIN:INE415A01038 -> ISIN:INE415A01038:EQ, tracker section 16.286) is
# PRESERVED as historical evidence and is never the pass/fail bar. Four bases, never merged:
#   (0) CURRENT accepted census on the revision-5 capture (e2a3247e-..., revision 5) - the pass/fail bar
#   (1) historical accepted census on the revision-1 capture (d1992178-..., revision 1) - recorded
#   (2) latest live portfolio evidence from W03 (revision 5 / 65 holdings, PASS, manifest ok)
#   (3) current live coverage-route observation (items incl. other portfolios; in-scope recount
#       from stored securityIdentity only - never inferred from symbol/name/registry)
# REVISION AVAILABILITY compares maxRevisionInHistory against the preserved HISTORICAL accepted
# revision (1) as before (tracker section 16.286 semantics retained), and the APPROVED baseline transition
# rev 1 -> rev 5 is recorded explicitly alongside it.
function Compare-StlW04EvidenceBases {
  [CmdletBinding()]
  param(
    $AcceptedSummary = $null,
    [string]$AcceptedCaptureIdPrefix = 'd1992178',
    [int]$AcceptedRevision = 1,
    # ---- current census basis (APPROVED 2026-12-03 revision-5 re-baselining) ----
    $CurrentAcceptedSummary = $null,
    [string]$CurrentAcceptedCaptureIdPrefix = 'e2a3247e',
    [int]$CurrentRevision = 5,
    [int]$CurrentRowCount = 65,
    [int]$CurrentStoredIdentityPresent = 65,
    [int]$CurrentStoredIdentityNull = 0,
    # optional INFY spot-check (identity-supplying evidence, NOT a single resolved identity
    # gate): required present among stored identities unless empty string is passed
    [string]$CurrentSpotCheckSecurityId = 'ISIN:INE009A01021:EQ',
    $W03Evidence = $null,
    $CoverageResponse = $null,
    $RevisionsResponse = $null,
    [int]$RevisionsStatus = 0,
    [ValidateNotNullOrEmpty()][string]$PortfolioId = 'DHAN_PORTFOLIO',
    # ---- historical census expectation (64/1/63 AGI, tracker section 16.286) - recorded, never the bar ----
    [int]$ExpectedRowCount = 64,
    [int]$ExpectedQualified = 1,
    [int]$ExpectedMissingOrUnresolved = 63,
    [ValidateNotNullOrEmpty()][string]$ExpectedResolvedSecurityId = 'ISIN:INE415A01038:EQ'
  )
  $problems = [System.Collections.Generic.List[string]]@()

  # (0) current accepted baseline of record: the revision-5 capture e2a3247e-064a-4733-9d00-4197bea2b47f
  # (deterministically located by the caller via Find-StlAcceptedCaptureOfRecord; 0/ambiguous
  # matches are recorded as problems, never silently picked). Required for Ok.
  $currentRev = $null
  $currentCaptureId = ''
  if ($null -ne $CurrentAcceptedSummary) {
    if ($null -ne $CurrentAcceptedSummary.PSObject.Properties['captureId']) { $currentCaptureId = '' + $CurrentAcceptedSummary.captureId }
    if ($null -ne $CurrentAcceptedSummary.portfolio) { $currentRev = $CurrentAcceptedSummary.portfolio.revision }
  }
  $currentCaptureIdOk = ($currentCaptureId.Length -gt 0 -and $currentCaptureId.StartsWith($CurrentAcceptedCaptureIdPrefix, [System.StringComparison]::OrdinalIgnoreCase))
  $currentBaselinePresent = ($null -ne $currentRev -and $currentCaptureIdOk)
  if (-not $currentBaselinePresent) { $problems.Add('MISSING_CURRENT_BASELINE: current revision-5 capture of record (prefix ' + $CurrentAcceptedCaptureIdPrefix + ') not identified - the current census basis is incomplete; never manufactured') }
  if ($null -ne $currentRev -and [int]$currentRev -ne $CurrentRevision) { $problems.Add('CURRENT_BASELINE_REVISION_MISMATCH: current capture revision ' + $currentRev + ' != expected ' + $CurrentRevision) }

  # (1) historical accepted baseline (preserved tracker section 16.286 evidence; recorded, never the pass/fail bar)
  # NOTE: the local must NOT share a name (case-insensitively) with the [int]$AcceptedRevision
  # parameter: in PowerShell variables are case-insensitive, and assigning $null to an
  # [int]-typed variable coerces to 0 - which previously surfaced as a manufactured
  # "revision 0" baseline (host Pester failure: AcceptedRevision expected $null, got 0).
  $acceptedRev = $null
  $acceptedCaptureId = ''
  if ($null -ne $AcceptedSummary) {
    if ($null -ne $AcceptedSummary.PSObject.Properties['captureId']) { $acceptedCaptureId = '' + $AcceptedSummary.captureId }
    if ($null -ne $AcceptedSummary.portfolio) { $acceptedRev = $AcceptedSummary.portfolio.revision }
  }
  $acceptedCaptureIdOk = ($acceptedCaptureId.Length -gt 0 -and $acceptedCaptureId.StartsWith($AcceptedCaptureIdPrefix, [System.StringComparison]::OrdinalIgnoreCase))
  $acceptedBaselinePresent = ($null -ne $acceptedRev -and $acceptedCaptureIdOk)
  if (-not $acceptedBaselinePresent) { $problems.Add('MISSING_ACCEPTED_BASELINE: accepted revision-1 capture of record not identified (capture-id prefix ' + $AcceptedCaptureIdPrefix + ') - reconciliation is INCOMPLETE without the preserved historical baseline') }
  if ($null -ne $acceptedRev -and [int]$acceptedRev -ne $AcceptedRevision) { $problems.Add('ACCEPTED_BASELINE_REVISION_MISMATCH: accepted capture revision ' + $acceptedRev + ' != expected ' + $AcceptedRevision) }

  # (2) latest live W03 portfolio evidence
  $w03Revision = $null; $w03Holdings = $null; $w03Result = ''; $w03ManifestOk = $false
  if ($null -ne $W03Evidence) {
    $w03Revision = $W03Evidence.Revision
    $w03Holdings = $W03Evidence.HoldingsCount
    $w03Result = '' + $W03Evidence.Result
    $w03ManifestOk = [bool]$W03Evidence.ManifestVerifyOk
  }
  if ($null -eq $w03Revision -or $null -eq $w03Holdings) { $problems.Add('W03 latest live evidence missing (revision/holdings not readable)') }

  # (3) current live coverage route: recount stored identity for in-scope rows only.
  # A NULL/missing route response means the capture was UNAVAILABLE - never a zero census.
  $coverageAvailable = ($null -ne $CoverageResponse -and $null -ne $CoverageResponse.PSObject.Properties['items'] -and $null -ne $CoverageResponse.items)
  $items = @()
  if ($coverageAvailable) { $items = ConvertTo-StlJsonArray -Value $CoverageResponse.items }
  $totalItems = $(if ($coverageAvailable) { $items.Count } else { $null })
  $rowCount = $null; $resolvedCount = $null; $unresolvedCount = $null
  $resolvedRows = [System.Collections.Generic.List[object]]@()
  $unresolvedRows = [System.Collections.Generic.List[object]]@()
  $excluded = [System.Collections.Generic.List[object]]@()
  $divergent = [System.Collections.Generic.List[string]]@()
  $resolverStateSeen = $false
  if ($coverageAvailable) {
  # counters start at ZERO only when the route is actually available - an unavailable route
  # keeps them $null so an unavailable capture is never reported as a zero census, while an
  # available route with zero unresolved rows correctly reports 0 (not $null)
  $rowCount = 0; $resolvedCount = 0; $unresolvedCount = 0
  foreach ($item in @($items | Where-Object { $null -ne $_ })) {
    # NOT $pid: PowerShell automatic variables are case-INSENSITIVE, so '$pid' IS '$PID', which is
    # read-only. Assigning to it throws SessionStateUnauthorizedAccessException / VariableNotWritable
    # and aborts the whole census. (Found 2026-12-11 alongside the same defect in
    # 11-w16-lineage-readback.ps1:114, which failed a real run.)
    $itemPortfolioId = ''
    if ($null -ne $item.PSObject.Properties['portfolioId'] -and $null -ne $item.portfolioId) { $itemPortfolioId = '' + $item.portfolioId }
    if ($itemPortfolioId -ne $PortfolioId) {
      $obs = ''
      if ($null -ne $item.PSObject.Properties['observationId'] -and $null -ne $item.observationId) { $obs = '' + $item.observationId }
      $excluded.Add([pscustomobject]@{ observationId = $obs; portfolioId = $itemPortfolioId; reason = 'different portfolio population - the coverage route intentionally spans all portfolios; excluded from the census, recorded not dropped' })
      continue
    }
    $rowCount = $rowCount + 1
    # stored identity ONLY: flat 'securityIdentity.securityId' on the item, else on raw, else the
    # raw.securityIdentity object's securityId. Explicit null/absent = unresolved. Never inferred.
    $sid = $null
    if ($null -ne $item.PSObject.Properties['securityIdentity.securityId']) { $sid = $item.'securityIdentity.securityId' }
    if ($null -eq $sid -and $null -ne $item.raw) {
      if ($null -ne $item.raw.PSObject.Properties['securityIdentity.securityId']) { $sid = $item.raw.'securityIdentity.securityId' }
      if ($null -eq $sid -and $null -ne $item.raw.PSObject.Properties['securityIdentity'] -and $null -ne $item.raw.securityIdentity) {
        if ($null -ne $item.raw.securityIdentity.PSObject.Properties['securityId']) { $sid = $item.raw.securityIdentity.securityId }
      }
    }
    # symbol: item level first, then raw.symbol (the served shape nests it under raw) - init to
    # $null so the fallback actually fires; only afterwards default to ''
    $symbol = $null
    if ($null -ne $item.PSObject.Properties['symbol'] -and $null -ne $item.symbol) { $symbol = '' + $item.symbol }
    if ($null -eq $symbol -and $null -ne $item.raw -and $null -ne $item.raw.PSObject.Properties['symbol'] -and $null -ne $item.raw.symbol) { $symbol = '' + $item.raw.symbol }
    if ($null -eq $symbol) { $symbol = '' }
    $rowId = ''
    if ($null -ne $item.PSObject.Properties['observationId']) { $rowId = '' + $item.observationId }
    # resolver state, when the served row carries it, is carried verbatim - stored identity and
    # resolver eligibility are TWO DIFFERENT FACTS; a stored identity on a non-RESOLVED row is
    # recorded in DivergentRows, never hidden and never treated as a contradiction to resolve.
    $rstate = $null
    if ($null -ne $item.PSObject.Properties['state']) { $rstate = $item.state; $resolverStateSeen = $true }
    if ($null -ne $sid -and ('' + $sid) -ne '') {
      $resolvedCount = $resolvedCount + 1
      $resolvedRows.Add([pscustomobject]@{ rowId = $rowId; symbol = $symbol; storedSecurityId = '' + $sid })
      if ($null -ne $rstate -and ('' + $rstate) -cne 'RESOLVED') { $divergent.Add($rowId) }
    }
    if ($null -eq $sid -or ('' + $sid) -eq '') {
      $unresolvedCount = $unresolvedCount + 1
      $unresolvedRows.Add([pscustomobject]@{ rowId = $rowId; symbol = $symbol; storedSecurityId = $null; missingInput = 'stored securityIdentity.securityId on the current portfolio revision (identity never inferred from symbol/name)' })
    }
  }
  }
  $liveResolvedId = $null
  foreach ($rr in $resolvedRows) { if ($null -eq $liveResolvedId) { $liveResolvedId = '' + $rr.storedSecurityId } }
  # current census = the APPROVED revision-5 pass/fail bar (65 / 65 / 0)
  $censusOk = ($coverageAvailable -and $rowCount -eq $CurrentRowCount -and $resolvedCount -eq $CurrentStoredIdentityPresent -and $unresolvedCount -eq $CurrentStoredIdentityNull)
  # stored-identity reconciliation against the CURRENT census: all expected rows carry a stored
  # identity; the AGI historical identity is NOT compared as the current single resolved identity.
  # Optional INFY spot-check recorded as identity-supplying evidence only.
  $spotCheckFound = $null
  if ($CurrentSpotCheckSecurityId -ne '') {
    $spotCheckFound = $false
    foreach ($rr in $resolvedRows) { if ($null -ne $rr.storedSecurityId -and ('' + $rr.storedSecurityId) -ceq $CurrentSpotCheckSecurityId) { $spotCheckFound = $true } }
  }
  $currentStoredIdentityOk = ($coverageAvailable -and $resolvedCount -eq $CurrentStoredIdentityPresent -and ($null -eq $spotCheckFound -or $spotCheckFound))
  if (-not $coverageAvailable) { $problems.Add('ROUTE_UNAVAILABLE: current coverage-route capture failed or is absent - no census computed; zeros are NOT a measurement') }
  if ($coverageAvailable -and -not $censusOk) { $problems.Add('CURRENT_CENSUS_MISMATCH: rows=' + $rowCount + ' resolved=' + $resolvedCount + ' unresolved=' + $unresolvedCount + ' expected ' + $CurrentRowCount + '/' + $CurrentStoredIdentityPresent + '/' + $CurrentStoredIdentityNull) }
  if ($coverageAvailable -and $CurrentSpotCheckSecurityId -ne '' -and -not $spotCheckFound) { $problems.Add('CURRENT_SPOT_CHECK_MISSING: ' + $CurrentSpotCheckSecurityId + ' is not among the stored identities on the served rows (identity-supplying evidence expected from revision 5)') }

  # cardinality reconciliation: the distinct populations are never silently equated
  $excludedCount = $excluded.Count
  if ($coverageAvailable) {
    $coverageBasis = ('current live GET /api/investment/coverage?asOf=... serves ALL portfolios (' + $totalItems + ' items = ' + $rowCount + ' ' + $PortfolioId + ' rows + ' + $excludedCount + ' other-portfolio item(s) recorded as excluded); the census scopes to ' + $PortfolioId + ' only')
    $finding = ('the ' + $ExpectedRowCount + ' historical-vs-' + $w03Holdings + ' current difference is a POPULATION difference established by the revisions route: the accepted historical census has ' + $ExpectedRowCount + ' rows at revision ' + $AcceptedRevision + ' while the W03 portfolio capture has ' + $w03Holdings + ' holdings at revision ' + $w03Revision + '; the route total ' + $totalItems + ' additionally spans other portfolios (' + $excludedCount + ' excluded item(s) actually observed). Counts are recorded separately and never equated; the revision-5 per-holding stored-identity diff (all ' + $CurrentStoredIdentityPresent + ' present) is established by the current route recount and the revision-5 capture, not by revision numbers alone.')
  }
  if (-not $coverageAvailable) {
    $coverageBasis = 'current live GET /api/investment/coverage?asOf=... is UNAVAILABLE (W05 route capture failed or absent) - recorded as unavailable, never as zero items'
    $finding = ('the ' + $ExpectedRowCount + ' historical-vs-' + $w03Holdings + ' current difference is an UNRESOLVED population difference on current evidence: the accepted historical census has ' + $ExpectedRowCount + ' rows (revision ' + $AcceptedRevision + ') and the W03 portfolio capture has ' + $w03Holdings + ' holdings (revision ' + $w03Revision + '), but the current coverage route could not be captured, so NO other-portfolio claim is made without route evidence. Required evidence: a successful W05 route capture, then the revision-5 per-holding stored-securityIdentity recount.')
  }
  $cardinality = [pscustomobject]@{
    acceptedCensusRows        = $ExpectedRowCount
    acceptedCensusBasis       = 'historical accepted census on the accepted revision-1 capture (capture ' + $AcceptedCaptureIdPrefix + '-..., 2026-11-22): 1 of ' + $ExpectedRowCount + ' resolved (AGI INE415A01038), ' + $ExpectedMissingOrUnresolved + ' unresolved - PRESERVED historical evidence (tracker section 16.286), never the pass/fail bar'
    w03LatestPortfolioHoldings = $w03Holdings
    w03LatestRevision         = $w03Revision
    w03Basis                  = 'latest live portfolio evidence from W03 execution (revision ' + $w03Revision + ', ' + $w03Holdings + ' holdings, result ' + $w03Result + ', ManifestVerifyOk=' + $w03ManifestOk + ')'
    coverageRouteAvailable    = $coverageAvailable
    coverageRouteTotalItems   = $totalItems
    coverageInScopeRows       = $rowCount
    coverageExcludedItems     = $excludedCount
    coverageBasis             = $coverageBasis
    finding                   = $finding
  }

  # revision availability: max history vs the preserved HISTORICAL accepted revision (1) - the
  # comparison basis is unchanged; the APPROVED baseline transition rev 1 -> rev 5 is recorded
  $entries = @()
  if ($null -ne $RevisionsResponse -and $null -ne $RevisionsResponse.revisions) { $entries = ConvertTo-StlJsonArray -Value $RevisionsResponse.revisions }
  $maxRev = $null
  foreach ($e in @($entries | Where-Object { $null -ne $_ })) {
    if ($null -ne $e.revision) {
      $rv = 0
      if ([int]::TryParse(('' + $e.revision), [ref]$rv)) { if ($null -eq $maxRev -or $rv -gt [int]$maxRev) { $maxRev = $rv } }
    }
  }
  $subsequent = $null
  $identityChangeProven = $false
  $relationship = 'not determinable (max revision or accepted revision unknown)'
  $revisionComparisonStatus = 'unavailable-route-not-200'
  if ($RevisionsStatus -eq 200 -and $null -eq $maxRev) { $revisionComparisonStatus = 'unavailable-no-usable-revision-entries' }
  if ($RevisionsStatus -eq 200 -and $null -ne $maxRev -and -not $acceptedBaselinePresent) { $revisionComparisonStatus = 'unavailable-accepted-baseline-missing' }
  if ($RevisionsStatus -eq 200 -and $null -ne $maxRev -and $acceptedBaselinePresent) { $revisionComparisonStatus = 'compared-vs-accepted-revision' }
  if ($null -ne $maxRev -and $null -ne $acceptedRev) {
    if ($maxRev -gt [int]$acceptedRev) {
      $subsequent = $true
      $relationship = ('max revision in history ' + $maxRev + ' is NEWER than the accepted capture-of-record revision ' + $acceptedRev + ' (W03 evidence: revision ' + $w03Revision + ') - a subsequent portfolio revision EXISTS; this establishes REVISION AVAILABILITY ONLY - it does NOT establish that any holding''s identity evidence changed')
    }
    if ($maxRev -le [int]$acceptedRev) {
      $subsequent = $false
      $relationship = ('max revision in history ' + $maxRev + ' is not newer than the accepted capture-of-record revision ' + $acceptedRev + ' - no subsequent revision exists')
    }
  }
  if ($null -eq $acceptedRev) {
    # baseline unavailable: NEVER compare against a manufactured revision 0
    $subsequent = $null
    $relationship = 'not determinable - accepted baseline evidence UNAVAILABLE (capture of record not located); the max revision in history is never compared against a manufactured revision 0'
  }
  if ($null -eq $maxRev -and $RevisionsStatus -eq 200) { $problems.Add('revisions route returned 200 but no usable revision entries') }

  $baselineTransition = [pscustomobject]@{
    fromRevision = $acceptedRev
    fromCapturePrefix = $AcceptedCaptureIdPrefix
    toRevision = $CurrentRevision
    toCapturePrefix = $CurrentAcceptedCaptureIdPrefix
    toCaptureId = $currentCaptureId
    currentCensus = ('revision ' + $CurrentRevision + ': ' + $CurrentRowCount + ' in-scope rows / ' + $CurrentStoredIdentityPresent + ' stored securityIdentity present / ' + $CurrentStoredIdentityNull + ' null')
    reason = 'IPD exchange-persistence correction (IPD PR #246, commit 626042b1394cd8b4205a54d9cec7c9c4ef4c2756, merge 0a0bb19001357cdd5c9d6a9fb704e1b19b89e8bf; migration 009_holding_exchange checksum 2f7efce6f2676f394f9abe6a3fbe74488fa5d1935c98099ce73961805538a884) is the identity-supplying revision; revision 5 carries a stored canonical securityIdentity on all 65 accepted holdings'
    authority = 'Principal = Product Owner = Program Authority (single-user IIPS), decision 2026-12-03; docs/integration/W04-REVISION5-CENSUS-REBASELINE-DECISION-2026-12-03.md'
    nature = 'APPROVED re-baselining: revision 5 is the SUCCESSOR current census; the revision-1 64/1/63 (AGI) census is preserved as historical evidence and is never overwritten'
  }
  $historicalAcceptedEvidence = [pscustomobject]@{
    basis = 'accepted revision-1 capture of record (2026-11-22 host capture ' + $AcceptedCaptureIdPrefix + '-..., captureId ' + $acceptedCaptureId + ', revision ' + $acceptedRev + ')'
    census = '1 of ' + $ExpectedRowCount + ' resolved (tracker section 16.286): AGI Greenpac, ISIN INE415A01038, stored securityId ' + $ExpectedResolvedSecurityId + ', holding:DHAN_PORTFOLIO:0001, NON_AUTHORITATIVE; ' + $ExpectedMissingOrUnresolved + ' unresolved'
    nature = 'HISTORICAL revision evidence - the accepted measured outcome; preserved unchanged as historical evidence; never the pass/fail bar for the current census'
  }

  $ok = ($acceptedBaselinePresent -and $currentBaselinePresent -and $null -ne $w03Revision -and $null -ne $w03Holdings -and $censusOk -and $currentStoredIdentityOk -and $revisionComparisonStatus -eq 'compared-vs-accepted-revision' -and $problems.Count -eq 0)
  Write-Output ([pscustomobject]@{
    Ok = $ok
    HelperVersion = '3.1-current-census'
    Problems = $problems
    ProblemCodes = @($problems | Where-Object { $null -ne $_ } | ForEach-Object { ('' + $_).Split(':')[0] })
    # historical (preserved) baseline facts
    AcceptedBaselinePresent = $acceptedBaselinePresent
    AcceptedCaptureId = $acceptedCaptureId
    AcceptedRevision = $acceptedRev
    HistoricalAcceptedEvidence = $historicalAcceptedEvidence
    # current (APPROVED revision-5) census facts
    CurrentBaselinePresent = $currentBaselinePresent
    CurrentCaptureId = $currentCaptureId
    CurrentRevision = $currentRev
    CurrentCensusOk = $censusOk
    CurrentStoredIdentityOk = $currentStoredIdentityOk
    CurrentSpotCheckSecurityId = $CurrentSpotCheckSecurityId
    CurrentSpotCheckFound = $spotCheckFound
    BaselineTransition = $baselineTransition
    W03Revision = $w03Revision
    W03Holdings = $w03Holdings
    W03Result = $w03Result
    W03ManifestVerifyOk = $w03ManifestOk
    CoverageAvailable = $coverageAvailable
    CoverageTotalItems = $totalItems
    CoverageInScopeRows = $rowCount
    CoverageExcludedItems = $excluded
    ResolvedCount = $resolvedCount
    UnresolvedCount = $unresolvedCount
    ResolvedRows = $resolvedRows
    UnresolvedRows = $unresolvedRows
    LiveResolvedSecurityId = $liveResolvedId
    CensusOk = $censusOk
    Cardinality = $cardinality
    RevisionsStatus = $RevisionsStatus
    RevisionHistoryEntries = $entries.Count
    MaxRevisionInHistory = $maxRev
    SubsequentRevisionExists = $subsequent
    RelationshipToAcceptedCapture = $relationship
    # stored-vs-resolver distinction: rows with a stored identity the served resolver does NOT
    # resolve are recorded here, never hidden; upstreamStatus/resolver state are carried
    # verbatim and are never treated as eligible-roster qualification
    DivergentRows = $divergent
    DivergentRowsBasis = $(if ($resolverStateSeen) { 'served rows carried resolver state; divergent = stored identity present with state != RESOLVED (recorded, never conflated)' } else { 'served rows carried no resolver state - divergence NOT measurable on this response; not inferred' })
    # structured semantic fields (tests assert these, not prose): a newer revision number
    # establishes revision availability ONLY and NEVER proves an identity change by itself
    RevisionComparisonStatus = $revisionComparisonStatus
    RevisionAvailabilityOnly = $true
    IdentityChangeProven = $identityChangeProven
  })
}

# --- W16 report content validation (pure, Pester-testable, PS 5.1, null-safe) -------------
#
# Validates that a parsed `stl-host-verify.ts --mode w16` report is CONSISTENT with the
# comparison facts the runner recorded in it. It never re-reads source files and never
# upgrades a verdict: it asserts internal consistency only, fail-closed:
#   pairs       - the recorded classification must reflect the recorded comparison result
#                 (contentDigestsEqual / digest presence). Identical valid digests must be
#                 UNCHANGED; a missing/invalid digest on either side must remain INCOMPARABLE.
#   staleness   - the producer's recorded verdict, asOf, age and threshold are preserved
#                 verbatim (assessment.recordedVerdict equals the recorded block); the read-time
#                 status is FRESH/STALE only when the recorded evidence can support it
#                 (timestampEvidence VALID + parseable asOf + finite non-negative threshold),
#                 otherwise UNKNOWN; the classification echoes the recorded verdict and a
#                 recorded UNKNOWN is never rendered STALE.
#   attribution - the report names the W16 evaluation time, the runner source (64-hex SHA-256),
#                 the calling PowerShell version, and every selected input (path, 64-hex
#                 SHA-256, originating execution package/id); required roles are present and
#                 every consumed freshness file is attributed.
# Output: exactly one pscustomobject via Write-Output (booleans + detail strings + problem lists).
function Test-StlW16LineageReport {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory = $true)]$Report,
    [Parameter(Mandatory = $false)][bool]$CyclePairSupplied = $false,
    [Parameter(Mandatory = $false)][bool]$PowerShellExpected = $true
  )
  $pairProblems = [System.Collections.Generic.List[string]]@()
  $stalenessProblems = [System.Collections.Generic.List[string]]@()
  $attributionProblems = [System.Collections.Generic.List[string]]@()

  $knownPairClasses = @('UNCHANGED', 'INCOMPARABLE', 'SUCCESSIVE_REVISION', 'SAME_REVISION_CONTENT_CHANGED', 'PRODUCER_OR_SOURCE_CHANGED', 'OUTPUT_CHANGED', 'OBSERVATION_CHANGED', 'POSITIONS_ADDED_REMOVED', 'RECONSTRUCTED')
  $knownReadTimeStatuses = @('FRESH', 'STALE', 'UNKNOWN')
  $knownClassifications = @('LIVE', 'SNAPSHOT', 'STALE', 'UNAVAILABLE', 'REPLAY', 'UNKNOWN')
  $sha256Pattern = '^[0-9a-f]{64}$'

  # ---------- pair classification must reflect the actual comparison result
  $pairs = @()
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['pairs']) {
    $pairs = ConvertTo-StlJsonArray -Value $Report.pairs
  }
  if ($null -eq $Report -or $null -eq $Report.PSObject.Properties['pairs']) { $pairProblems.Add('report has no pairs array') }
  if ($CyclePairSupplied -and $pairs.Count -lt 1) { $pairProblems.Add('capture cycles were supplied but the report contains no classified pair') }
  $pairClassifications = [System.Collections.Generic.List[string]]@()
  foreach ($p in @($pairs | Where-Object { $null -ne $_ })) {
    $classification = '(missing)'
    if ($null -ne $p.PSObject.Properties['assessment'] -and $null -ne $p.assessment -and $null -ne $p.assessment.PSObject.Properties['classification']) { $classification = '' + $p.assessment.classification }
    $pairClassifications.Add($classification)
    if ($knownPairClasses -notcontains $classification) { $pairProblems.Add('pair classification not in the adopted vocabulary: ' + $classification) }
    $inputs = $null
    if ($null -ne $p.PSObject.Properties['inputs']) { $inputs = $p.inputs }
    if ($null -eq $inputs) { $pairProblems.Add('pair lacks the comparison inputs block (digest presence/equality)'); continue }
    $digA = $false
    $digB = $false
    $equal = $false
    if ($null -ne $inputs.PSObject.Properties['digestAPresent']) { $digA = [bool]$inputs.digestAPresent }
    if ($null -ne $inputs.PSObject.Properties['digestBPresent']) { $digB = [bool]$inputs.digestBPresent }
    if ($null -ne $inputs.PSObject.Properties['contentDigestsEqual']) { $equal = [bool]$inputs.contentDigestsEqual }
    if ($equal -and $classification -ne 'UNCHANGED') { $pairProblems.Add('contentDigestsEqual=true but classification is ' + $classification + ' (identical valid digests must classify UNCHANGED)') }
    if ($equal -and (-not $digA -or -not $digB)) { $pairProblems.Add('contentDigestsEqual=true but a digest is reported missing (contradictory comparison inputs)') }
    if ((-not $digA -or -not $digB) -and $classification -ne 'INCOMPARABLE') { $pairProblems.Add('a digest is missing/invalid but classification is ' + $classification + ' (must remain INCOMPARABLE)') }
    if (-not $equal -and $digA -and $digB -and $classification -eq 'UNCHANGED') { $pairProblems.Add('both digests present and not equal but classification is UNCHANGED') }
  }
  $pairOk = ($pairProblems.Count -eq 0)
  $pairDetail = 'pairs=' + $pairs.Count + ' classifications=' + (($pairClassifications | Where-Object { $null -ne $_ }) -join ',')
  if ($pairProblems.Count -gt 0) { $pairDetail = $pairDetail + '; problems: ' + ($pairProblems -join ' | ') }
  if ($pairProblems.Count -eq 0) { $pairDetail = $pairDetail + '; classification consistent with the recorded comparison result' }

  # ---------- staleness must preserve the recorded verdict and stay distinct from read-time status
  $staleness = @()
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['staleness']) {
    $staleness = ConvertTo-StlJsonArray -Value $Report.staleness
  }
  if ($null -eq $Report -or $null -eq $Report.PSObject.Properties['staleness']) { $stalenessProblems.Add('report has no staleness array') }
  $readTimeStatuses = [System.Collections.Generic.List[string]]@()
  $recordedVerdicts = [System.Collections.Generic.List[string]]@()
  foreach ($s in @($staleness | Where-Object { $null -ne $_ })) {
    $kind = 'ok'
    if ($null -ne $s.PSObject.Properties['kind']) { $kind = '' + $s.kind }
    $a = $null
    if ($null -ne $s.PSObject.Properties['assessment']) { $a = $s.assessment }
    if ($null -eq $a) { $stalenessProblems.Add('staleness entry without an assessment block (kind=' + $kind + ')'); continue }
    $recordedVerdictText = '(null)'
    if ($null -ne $a.PSObject.Properties['recordedVerdict'] -and $null -ne $a.recordedVerdict) { $recordedVerdictText = '' + $a.recordedVerdict }
    $readTimeStatus = '(missing)'
    if ($null -ne $a.PSObject.Properties['readTimeStatus']) { $readTimeStatus = '' + $a.readTimeStatus }
    $classification = '(missing)'
    if ($null -ne $a.PSObject.Properties['classification']) { $classification = '' + $a.classification }
    $recordedVerdicts.Add($recordedVerdictText)
    $readTimeStatuses.Add($readTimeStatus)
    if ($knownReadTimeStatuses -notcontains $readTimeStatus) { $stalenessProblems.Add('readTimeStatus not FRESH/STALE/UNKNOWN: ' + $readTimeStatus) }
    if ($knownClassifications -notcontains $classification) { $stalenessProblems.Add('classification not in the adopted vocabulary: ' + $classification) }
    if ($kind -ne 'ok') {
      if ($recordedVerdictText -ne '(null)') { $stalenessProblems.Add('non-ok freshness observation (' + $kind + ') carries recordedVerdict ' + $recordedVerdictText + ' (must be null)') }
      if (-not [string]::Equals($classification, 'UNKNOWN', [System.StringComparison]::Ordinal)) { $stalenessProblems.Add('non-ok freshness observation (' + $kind + ') classification is ' + $classification + ' (must be UNKNOWN)') }
      if (-not [string]::Equals($readTimeStatus, 'UNKNOWN', [System.StringComparison]::Ordinal)) { $stalenessProblems.Add('non-ok freshness observation (' + $kind + ') readTimeStatus is ' + $readTimeStatus + ' (must be UNKNOWN)') }
      continue
    }
    $recorded = $null
    if ($null -ne $s.PSObject.Properties['recorded']) { $recorded = $s.recorded }
    if ($null -eq $recorded) {
      $stalenessProblems.Add('kind=ok staleness entry without the recorded producer block (verdict/asOf/age/threshold must be preserved verbatim)')
      continue
    }
    $producerVerdict = '(null)'
    if ($null -ne $recorded.PSObject.Properties['verdict'] -and $null -ne $recorded.verdict) { $producerVerdict = '' + $recorded.verdict }
    if (-not [string]::Equals($producerVerdict, $recordedVerdictText, [System.StringComparison]::Ordinal)) { $stalenessProblems.Add('recorded verdict not preserved verbatim: producer=' + $producerVerdict + ' assessment=' + $recordedVerdictText) }
    $evidenceValid = ($null -ne $recorded.PSObject.Properties['timestampEvidence'] -and $null -ne $recorded.timestampEvidence -and ('' + $recorded.timestampEvidence) -ceq 'VALID')
    $asOfOk = ($null -ne $recorded.PSObject.Properties['asOf'] -and $null -ne $recorded.asOf -and ('' + $recorded.asOf).Trim() -ne '')
    $thresholdOk = $false
    if ($null -ne $recorded.PSObject.Properties['thresholdSeconds'] -and $null -ne $recorded.thresholdSeconds) {
      $tv = 0.0
      $parsedThreshold = [double]::TryParse([string]$recorded.thresholdSeconds, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$tv)
      if ($parsedThreshold -and $tv -ge 0) { $thresholdOk = $true }
    }
    $canDetermine = ($evidenceValid -and $asOfOk -and $thresholdOk)
    if (-not $canDetermine -and $readTimeStatus -ne 'UNKNOWN') { $stalenessProblems.Add('readTimeStatus ' + $readTimeStatus + ' despite insufficient validated timestamp evidence (must stay UNKNOWN)') }
    $expectedClassification = 'UNKNOWN'
    if ($recordedVerdictText -ceq 'GOOD') { $expectedClassification = 'LIVE' }
    if ($recordedVerdictText -ceq 'STALE') { $expectedClassification = 'STALE' }
    if ($recordedVerdictText -ceq 'UNAVAILABLE') { $expectedClassification = 'UNAVAILABLE' }
    if (-not [string]::Equals($classification, $expectedClassification, [System.StringComparison]::Ordinal)) { $stalenessProblems.Add('classification ' + $classification + ' does not echo the recorded verdict ' + $recordedVerdictText + ' (expected ' + $expectedClassification + ')') }
    if ($recordedVerdictText -ceq 'UNKNOWN' -and $classification -ceq 'STALE') { $stalenessProblems.Add('recorded UNKNOWN rendered as STALE') }
    if ($readTimeStatus -ne 'UNKNOWN') {
      $evaluationTimePresent = $false
      if ($null -ne $s.PSObject.Properties['readTime'] -and $null -ne $s.readTime -and $null -ne $s.readTime.PSObject.Properties['evaluationTimeUtc'] -and $null -ne $s.readTime.evaluationTimeUtc -and ('' + $s.readTime.evaluationTimeUtc).Trim() -ne '') { $evaluationTimePresent = $true }
      if (-not $evaluationTimePresent) { $stalenessProblems.Add('read-time status computed but readTime.evaluationTimeUtc is missing') }
    }
  }
  $stalenessOk = ($stalenessProblems.Count -eq 0)
  $stalenessDetail = 'staleness entries=' + $staleness.Count + ' recordedVerdicts=' + (($recordedVerdicts | Where-Object { $null -ne $_ }) -join ',') + ' readTimeStatuses=' + (($readTimeStatuses | Where-Object { $null -ne $_ }) -join ',')
  if ($stalenessProblems.Count -gt 0) { $stalenessDetail = $stalenessDetail + '; problems: ' + ($stalenessProblems -join ' | ') }
  if ($stalenessProblems.Count -eq 0) { $stalenessDetail = $stalenessDetail + '; recorded verdict preserved verbatim and distinct from read-time status' }

  # ---------- attribution: selected inputs, runner source, PowerShell version
  $evalOk = $false
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['evaluationTimeUtc'] -and $null -ne $Report.evaluationTimeUtc) {
    $evalUtc = '' + $Report.evaluationTimeUtc
    $dto = [datetimeoffset]::MinValue
    if ([datetimeoffset]::TryParse($evalUtc, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::AssumeUniversal, [ref]$dto)) { $evalOk = $true }
  }
  if (-not $evalOk) { $attributionProblems.Add('evaluationTimeUtc missing or unparseable') }
  $runnerOk = $false
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['runner'] -and $null -ne $Report.runner) {
    $runnerPath = ''
    $runnerSha = ''
    if ($null -ne $Report.runner.PSObject.Properties['path']) { $runnerPath = '' + $Report.runner.path }
    if ($null -ne $Report.runner.PSObject.Properties['sha256'] -and $null -ne $Report.runner.sha256) { $runnerSha = '' + $Report.runner.sha256 }
    if ($runnerPath.Trim() -ne '' -and $runnerSha -match $sha256Pattern) { $runnerOk = $true }
  }
  if (-not $runnerOk) { $attributionProblems.Add('runner source identity missing (runner.path and 64-hex runner.sha256 required)') }
  if ($PowerShellExpected) {
    $psOk = $false
    if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['powershell'] -and $null -ne $Report.powershell) {
      if ($null -ne $Report.powershell.PSObject.Properties['version'] -and $null -ne $Report.powershell.version -and ('' + $Report.powershell.version).Trim() -ne '') { $psOk = $true }
    }
    if (-not $psOk) { $attributionProblems.Add('PowerShell version not recorded in the W16 execution evidence') }
  }
  $inputs = @()
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['inputs']) {
    $inputs = ConvertTo-StlJsonArray -Value $Report.inputs
  }
  if ($null -eq $Report -or $null -eq $Report.PSObject.Properties['inputs']) { $attributionProblems.Add('report has no inputs attribution array') }
  $roles = [System.Collections.Generic.List[string]]@()
  $w06Count = 0
  foreach ($in in @($inputs | Where-Object { $null -ne $_ })) {
    $role = ''
    if ($null -ne $in.PSObject.Properties['role']) { $role = '' + $in.role }
    $roles.Add($role)
    if ($role.StartsWith('w06-freshness:')) { $w06Count = $w06Count + 1 }
    $p = ''
    if ($null -ne $in.PSObject.Properties['path']) { $p = '' + $in.path }
    if ($p.Trim() -eq '') { $attributionProblems.Add('input ' + $role + ' has an empty path') }
    $existsInput = $false
    if ($null -ne $in.PSObject.Properties['exists']) { $existsInput = [bool]$in.exists }
    $sha = ''
    if ($null -ne $in.PSObject.Properties['sha256'] -and $null -ne $in.sha256) { $sha = '' + $in.sha256 }
    if ($existsInput -and $sha -notmatch $sha256Pattern) { $attributionProblems.Add('input ' + $role + ' exists but sha256 is missing/invalid') }
    if (-not $existsInput) { $attributionProblems.Add('input ' + $role + ' was selected but is not readable (exists=false)') }
    $ep = $null
    $ei = $null
    if ($null -ne $in.PSObject.Properties['executionPackage']) { $ep = $in.executionPackage }
    if ($null -ne $in.PSObject.Properties['executionId']) { $ei = $in.executionId }
    if (($null -eq $ep) -ne ($null -eq $ei)) { $attributionProblems.Add('input ' + $role + ' has only one of executionPackage/executionId (both or neither, never one)') }
    if ($p.Replace('\', '/') -match 'snapshot-to-live/[^/]+/[^/]+/' -and $null -eq $ei) { $attributionProblems.Add('input ' + $role + ' lives under snapshot-to-live/<seq>/<executionId>/ but executionId is null (untraceable to its execution package)') }
  }
  if ($roles -notcontains 'capture-exact') { $attributionProblems.Add('required input role capture-exact is not attributed') }
  if ($roles -notcontains 'w13-report') { $attributionProblems.Add('required input role w13-report is not attributed') }
  if ($CyclePairSupplied) {
    foreach ($req in @('w09-cycle-a', 'w09-cycle-b')) {
      if ($roles -notcontains $req) { $attributionProblems.Add('supplied read cycle is not attributed: ' + $req) }
    }
  }
  if ($staleness.Count -gt 0 -and $w06Count -ne $staleness.Count) { $attributionProblems.Add('staleness entries=' + $staleness.Count + ' but w06-freshness inputs attributed=' + $w06Count + ' (every consumed freshness file must be attributed)') }
  $attributionOk = ($attributionProblems.Count -eq 0)
  $attributionDetail = 'inputs attributed=' + $inputs.Count + ' roles=' + (($roles | Where-Object { $null -ne $_ }) -join ',')
  if ($attributionProblems.Count -gt 0) { $attributionDetail = $attributionDetail + '; problems: ' + ($attributionProblems -join ' | ') }
  if ($attributionProblems.Count -eq 0) { $attributionDetail = $attributionDetail + '; selected inputs traceable to originating execution packages' }

  # ---------- input integrity: a selected input that could not be USED must not pass silently
  # The runner already records this honestly in missingRequired / unreadableInputs, but neither list
  # was ever inspected by this validator (or by 11-w16), so the two facts never met:
  #   STL-11-W16-20261211T052729Z reported PASS with unreadableInputs=1 and no W11_EXECUTION
  #   envelope. 'inputs-present' said w11=True because a file was found; 'envelopes-present' only
  #   required >=2 envelopes, which W09_CAPTURE + W13_VALUATION already satisfied.
  # A leg that was never looked for is legitimate and belongs in absentOptionals. A leg that WAS
  # selected and could not be read is a different thing and must fail: it means the input the step
  # chose was wrong, not that the producer was absent.
  $integrityProblems = [System.Collections.Generic.List[string]]@()
  $missingRequiredList = @()
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['missingRequired']) {
    $missingRequiredList = ConvertTo-StlJsonArray -Value $Report.missingRequired
  }
  foreach ($m in @($missingRequiredList | Where-Object { $null -ne $_ })) {
    $integrityProblems.Add('required input missing: ' + ('' + $m))
  }
  $unreadableList = @()
  if ($null -ne $Report -and $null -ne $Report.PSObject.Properties['unreadableInputs']) {
    $unreadableList = ConvertTo-StlJsonArray -Value $Report.unreadableInputs
  }
  foreach ($u in @($unreadableList | Where-Object { $null -ne $_ })) {
    $uRole = '(role missing)'
    $uReason = '(reason missing)'
    if ($null -ne $u.PSObject.Properties['role'] -and $null -ne $u.role -and ('' + $u.role).Trim() -ne '') { $uRole = '' + $u.role }
    if ($null -ne $u.PSObject.Properties['reason'] -and $null -ne $u.reason -and ('' + $u.reason).Trim() -ne '') { $uReason = '' + $u.reason }
    $integrityProblems.Add('input ' + $uRole + ' was selected but could not be used: ' + $uReason)
  }
  $integrityOk = ($integrityProblems.Count -eq 0)
  $integrityDetail = 'missingRequired=' + $missingRequiredList.Count + ' unreadableInputs=' + $unreadableList.Count
  if ($integrityOk) { $integrityDetail = $integrityDetail + '; every selected input was read and used' }
  if (-not $integrityOk) { $integrityDetail = $integrityDetail + '; problems: ' + ($integrityProblems -join ' | ') }

  Write-Output ([pscustomobject]@{
    PairOk = $pairOk
    PairDetail = $pairDetail
    StalenessOk = $stalenessOk
    StalenessDetail = $stalenessDetail
    AttributionOk = $attributionOk
    AttributionDetail = $attributionDetail
    InputIntegrityOk = $integrityOk
    InputIntegrityDetail = $integrityDetail
    InputIntegrityProblems = $integrityProblems
    PairProblems = $pairProblems
    StalenessProblems = $stalenessProblems
    AttributionProblems = $attributionProblems
  })
}
