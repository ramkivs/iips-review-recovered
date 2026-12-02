<#
.SYNOPSIS
  W05 — Pester tests for the W05 Windows operator scripts.

.DESCRIPTION
  Runs on the Windows host (Pester 5). Covers: parameter contracts (mandatory named parameters
  with validation), input-validation refusals before any work, the $OK success gate and result
  objects, bounded timeouts with immediate native exit-code inspection, and the mandatory
  PowerShell coding rules (checked by source scan, comment- and string-aware).

  These tests exercise refusals and small native commands only; they never call a live transport
  host and never touch real evidence directories. The JSON root-shape cases use Windows PowerShell
  5.1-compatible syntax and should be run unchanged under Windows PowerShell 5.1 and PowerShell 7
  wherever both engines are available. Run:

    Invoke-Pester -Path tools\windows\W05-SCRIPTS.Tests.ps1 -Output Detailed
#>

# Fixture builders live in W05-SCRIPTS.Fixtures.ps1 and are DOT-SOURCED inside each BeforeAll
# that uses them, at execution time. Top-level function definitions in this file are
# discovery-scope only on Pester 5 and are not visible at run time (host run 2026-11-28).
Describe 'W05 scripts — parameter contracts' {
  It 'every script exposes mandatory named parameters with validation' {
    $scriptDir = $PSScriptRoot
    $names = @(
      'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1',
      'W05-STEP2-RUN-RECONCILIATION.ps1',
      'W05-STEP3-VERIFY-RECONCILIATION-EVIDENCE.ps1',
      'W05-STEP4-CAPTURE-HOST-COVERAGE.ps1',
      'W05-STEP4-D1-EVIDENCE-CHECK.ps1'
    )
    foreach ($name in $names) {
      $path = Join-Path $scriptDir $name
      Test-Path -LiteralPath $path | Should -BeTrue
      $command = Get-Command -Name $path
      $mandatory = @()
      foreach ($parameter in $command.Parameters.Values) {
        foreach ($attribute in $parameter.Attributes) {
          if ($attribute -is [System.Management.Automation.ParameterAttribute] -and $attribute.Mandatory) {
            $mandatory += $parameter.Name
          }
        }
      }
      $mandatory.Count | Should -BeGreaterThan 0
    }
  }

  It 'the AsOf parameter refuses anything that is not a YYYY-MM-DD date' {
    $path = Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1'
    { & $path -RepoRoot 'C:\nowhere' -BaseUrl 'http://127.0.0.1:1' -AsOf 'yesterday' -OutDir 'C:\nowhere\out' } | Should -Throw
    { & $path -RepoRoot 'C:\nowhere' -BaseUrl 'http://127.0.0.1:1' -AsOf '2026-99-99X' -OutDir 'C:\nowhere\out' } | Should -Throw
  }
}

Describe 'W05 scripts — input validation refuses before any work' {
  It 'STEP1 refuses a missing RepoRoot with a structured FAILED result' {
    $path = Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1'
    $result = & $path -RepoRoot (Join-Path $TestDrive 'missing-repo') -BaseUrl 'http://127.0.0.1:1' -AsOf '2026-09-15' -OutDir (Join-Path $TestDrive 'out')
    $result.result | Should -Be 'FAILED-EXCEPTION'
    $result.ok | Should -BeFalse
    $result.error | Should -Match 'RepoRoot not found'
  }

  It 'STEP2 refuses a missing bundle with a structured FAILED result' {
    $path = Join-Path $PSScriptRoot 'W05-STEP2-RUN-RECONCILIATION.ps1'
    $result = & $path -RepoRoot $TestDrive -BundleDir (Join-Path $TestDrive 'missing-bundle') -OutDir (Join-Path $TestDrive 'out')
    $result.result | Should -Be 'FAILED-EXCEPTION'
    $result.error | Should -Match 'BundleDir not found'
  }

  It 'STEP3 refuses a missing output directory without mutating anything' {
    $path = Join-Path $PSScriptRoot 'W05-STEP3-VERIFY-RECONCILIATION-EVIDENCE.ps1'
    $result = & $path -RepoRoot $TestDrive -OutDir (Join-Path $TestDrive 'missing-out')
    $result.result | Should -Be 'FAILED-EXCEPTION'
    $result.error | Should -Match 'OutDir not found'
  }
}

Describe 'W05 helpers — bounded timeouts and immediate exit-code inspection' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
  }

  It 'Read-W05Json preserves a JSON object with count zero and an empty entries array' {
    $path = Join-Path $TestDrive 'zero-count-empty-entries.json'
    Write-W05Utf8NoBom -Path $path -Text '{"count":0,"entries":[]}'
    $direct = ConvertFrom-Json -InputObject (Get-Content -LiteralPath $path -Raw)
    $read = Read-W05Json -Path $path
    ($direct -is [System.Management.Automation.PSCustomObject]) | Should -BeTrue
    ($read -is [System.Management.Automation.PSCustomObject]) | Should -BeTrue
    $read.count | Should -Be 0
    ($read.PSObject.Properties['entries'] -ne $null) | Should -BeTrue
    ($read.entries -is [System.Array]) | Should -BeTrue
    @($read.entries).Count | Should -Be 0
  }

  It 'Read-W05Json preserves populated arrays nested in JSON objects' {
    $path = Join-Path $TestDrive 'populated-entries.json'
    Write-W05Utf8NoBom -Path $path -Text '{"count":2,"entries":[{"id":"a"},{"id":"b"}]}'
    $read = Read-W05Json -Path $path
    ($read -is [System.Management.Automation.PSCustomObject]) | Should -BeTrue
    $read.count | Should -Be 2
    ($read.entries -is [System.Array]) | Should -BeTrue
    @($read.entries).Count | Should -Be 2
    $read.entries[0].id | Should -Be 'a'
    $read.entries[1].id | Should -Be 'b'
  }

  It 'Read-W05Json preserves top-level empty, single-item and populated JSON arrays' {
    $path = Join-Path $TestDrive 'top-level-array.json'
    Write-W05Utf8NoBom -Path $path -Text '[]'
    $empty = Read-W05Json -Path $path
    ($empty -is [System.Array]) | Should -BeTrue
    $empty.Length | Should -Be 0
    @(ConvertTo-W05JsonArray -Value $empty).Count | Should -Be 0
    $emptyText = ConvertFrom-W05JsonText -Text '[]'
    ($emptyText -is [System.Array]) | Should -BeTrue
    $emptyText.Length | Should -Be 0

    Write-W05Utf8NoBom -Path $path -Text '[{"id":"only"}]'
    $single = Read-W05Json -Path $path
    ($single -is [System.Array]) | Should -BeTrue
    $single.Length | Should -Be 1
    $single[0].id | Should -Be 'only'

    Write-W05Utf8NoBom -Path $path -Text '[1,2,3]'
    $populated = Read-W05Json -Path $path
    ($populated -is [System.Array]) | Should -BeTrue
    $populated.Length | Should -Be 3
    @(ConvertTo-W05JsonArray -Value $populated).Count | Should -Be 3
  }

  It 'canonical published array and former producer object digest manifests normalize to the same four records' {
    $canonical = @(
      [pscustomobject]@{ file = 'reconciliation-result.json'; sha256 = 'eb7883cc0fc77629eaeacf3c82b5eff737c9350227e8ccdf32672e3169531af4'; bytes = 66126 },
      [pscustomobject]@{ file = 'reconciliation-summary.txt'; sha256 = '352afa508cf09f68b03c463047c0a6855f44ffd7052003ccee6f2263d11cb8bb'; bytes = 8667 },
      [pscustomobject]@{ file = 'holding-level.tsv'; sha256 = 'bfbae3d356065968f3a50d9d116693614c4fa219e91ce5a0fe823401e2edc3b8'; bytes = 8265 },
      [pscustomobject]@{ file = 'disagreements.json'; sha256 = 'b7e84cd15619500946bb458c3a138a35038789dcd0848cdd1007b4adab598cd9'; bytes = 34 }
    )
    $files = [pscustomobject]@{}
    foreach ($record in $canonical) {
      $files | Add-Member -MemberType NoteProperty -Name $record.file -Value ([pscustomobject]@{ sha256 = $record.sha256; bytes = $record.bytes })
    }
    $legacy = [pscustomobject]@{ algorithm = 'SHA-256'; files = $files }
    $canonicalRecords = @(Get-W05OutputDigestRecords -Manifest $canonical)
    $legacyRecords = @(Get-W05OutputDigestRecords -Manifest $legacy)
    $canonicalRecords.Count | Should -Be 4
    $legacyRecords.Count | Should -Be 4
    foreach ($record in $canonical) {
      $legacyRecord = $legacyRecords | Where-Object { $_.File -ceq $record.file } | Select-Object -First 1
      $legacyRecord | Should -Not -BeNullOrEmpty
      $legacyRecord.Sha256 | Should -Be $record.sha256
      $legacyRecord.Bytes | Should -Be $record.bytes
    }
    @($canonicalRecords | Where-Object { $_.File -ceq 'disagreements-reviewed.json' }).Count | Should -Be 0
  }

  It 'Invoke-W05Native inspects the native exit code immediately' {
    # node, not cmd: PS 5.1 Start-Process argument joining can mangle 'cmd /c exit 3' so the
    # child exits 0 (host runs 2026-11-28: Expected 3, but got 0). node's own argv parsing is
    # immune to quoting, and node is already proven on this host by the BOM probe below.
    $native = Invoke-W05Native -FilePath 'node' -ArgumentList @('-e', 'process.exit(3)') -WorkingDirectory $TestDrive -TimeoutSeconds 30
    $native.TimedOut | Should -BeFalse
    $native.ExitCode | Should -Be 3 -Because ('ProcessHasExited=' + $native.ProcessHasExited + ' TimedOut=' + $native.TimedOut)
  }

  It 'Invoke-W05Native kills a process that exceeds the bounded timeout' {
    $native = Invoke-W05Native -FilePath 'cmd.exe' -ArgumentList @('/c', 'ping -n 60 127.0.0.1') -WorkingDirectory $TestDrive -TimeoutSeconds 2
    $native.TimedOut | Should -BeTrue
  }

  It 'ConvertTo-W05JsonArray counts elements and empty arrays correctly' {
    $items = @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[1,2,3]'))
    $items.Count | Should -Be 3
    $empty = @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[]'))
    $empty.Count | Should -Be 0
    $single = @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[{"a":1}]'))
    $single.Count | Should -Be 1
    $single[0].a | Should -Be 1
  }

  It 'ConvertTo-W05JsonArray names a wrapped collection instead of mis-counting it' {
    { ConvertTo-W05JsonArray -Value @(, @(1, 2)) } | Should -Throw -ExpectedMessage '*wrapped collection*'
  }
}

Describe 'W05 scripts — mandatory coding rules (source scan)' {
  BeforeAll {
    $script:Sources = @{}
    $names = @(
      'W05-SCRIPT-HELPERS.psm1',
      'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1',
      'W05-STEP2-RUN-RECONCILIATION.ps1',
      'W05-STEP3-VERIFY-RECONCILIATION-EVIDENCE.ps1',
      'W05-STEP4-CAPTURE-HOST-COVERAGE.ps1',
      'W05-STEP4-D1-EVIDENCE-CHECK.ps1',
      'W05-SCRIPTS.Tests.ps1'
    )
    foreach ($name in $names) {
      $script:Sources[$name] = Get-Content -LiteralPath (Join-Path $PSScriptRoot $name) -Raw
    }
  }

  It 'the rule detectors are not vacuous: each regex matches the construct it forbids' {
    # Same shapes as the in-repo static scan; a scanner that cannot see these is no scanner.
    'if ($x) { } else { }' | Should -Match '\belse(?:if)?\b'
    'elseif ($x) { }' | Should -Match '\belse(?:if)?\b'
    'switch ($x) { }' | Should -Match '\bswitch\b'
    'exit 1' | Should -Match '\bexit\b'
    'return 2' | Should -Match '\breturn\b'
    'try { } finally { }' | Should -Match '\bfinally\b'
    'Invoke-Expression $cmd' | Should -Match '\bInvoke-Expression\b'
    'Write-Host "hello"' | Should -Match '\bWrite-Host\b'
    'Get-ChildItem | % { $_ }' | Should -Match '(^|\s)[%?](\s|$)'
    'gc file.txt' | Should -Match '(?<![\w.-])(gc|sc|gci|sal|saps|sleep|iex|iwr|irm|fl|ft|cat|type|man|rvpa|epcsv|ni|ri|mi|cpi|sort|select|where|kill|ps)(?![\w-])'
    # ...and the same alias regex must NOT fire on method calls or Verb-Noun cmdlets.
    '$process.Kill()' | Should -Not -Match '(?<![\w.-])(gc|sc|gci|sal|saps|sleep|iex|iwr|irm|fl|ft|cat|type|man|rvpa|epcsv|ni|ri|mi|cpi|sort|select|where|kill|ps)(?![\w-])'
    'Where-Object { $_.Ok }' | Should -Not -Match '(?<![\w.-])(gc|sc|gci|sal|saps|sleep|iex|iwr|irm|fl|ft|cat|type|man|rvpa|epcsv|ni|ri|mi|cpi|sort|select|where|kill|ps)(?![\w-])'
  }

  It 'no source contains else, elseif, switch, exit, return, finally, Invoke-Expression, Write-Host or aliases' {
    foreach ($name in $script:Sources.Keys) {
      $code = $script:Sources[$name]
      # Comment-aware: prose in comments and strings must not be mistaken for code.
      $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)|''(?:[^'']|'''')*''|"(?:[^"]|"")*"', ' ')
      $code | Should -Not -Match '\belse(?:if)?\b' -Because $name
      $code | Should -Not -Match '\bswitch\b' -Because $name
      $code | Should -Not -Match '\bexit\b' -Because $name
      $code | Should -Not -Match '\breturn\b' -Because $name
      $code | Should -Not -Match '\bfinally\b' -Because $name
      $code | Should -Not -Match '\bInvoke-Expression\b' -Because $name
      $code | Should -Not -Match '\bWrite-Host\b' -Because $name
      # Aliases: whole-word only, and never a method call (.Kill) or a Verb-Noun cmdlet (Where-Object).
      $code | Should -Not -Match '(?<![\w.-])(gc|sc|gci|sal|saps|sleep|iex|iwr|irm|fl|ft|cat|type|man|rvpa|epcsv|ni|ri|mi|cpi|sort|select|where|kill|ps)(?![\w-])' -Because $name
      $code | Should -Not -Match '(^|\s)[%?](\s|$)' -Because $name
    }
  }

  It 'every script uses the $OK explicit success gate and a param block' {
    foreach ($name in $script:Sources.Keys) {
      if ($name -like '*.psm1' -or $name -like '*.Tests.ps1') { Continue }
      $code = $script:Sources[$name]
      $code | Should -Match '\$OK' -Because $name
      $code | Should -Match '\bparam\s*\(' -Because $name
    }
  }
}

Describe 'W05 STEP1 — census extraction honours the served evidence (2026-11-19 corrections)' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $script:FixtureItems = New-W05Step1FixtureItems
    $script:FixtureMap = New-W05Step1FixtureMap
    $script:Extraction = ConvertTo-W05CensusRows -Items $script:FixtureItems -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap $script:FixtureMap
  }

  It 'captures the 64 DHAN_PORTFOLIO items as exactly 64 census rows' {
    $rowCount = 0
    foreach ($row in $script:Extraction.Rows) { $rowCount = $rowCount + 1 }
    $rowCount | Should -Be 64
  }

  It 'excludes the AIIL default-portfolio item from the W05 scope and records the exclusion' {
    $excludedCount = 0
    foreach ($excludedItem in $script:Extraction.Excluded) { $excludedCount = $excludedCount + 1 }
    $excludedCount | Should -Be 1
    $script:Extraction.Excluded[0].observationId | Should -Be 'holding:PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2:0001'
    $script:Extraction.Excluded[0].portfolioId | Should -Be 'PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2'
    foreach ($row in $script:Extraction.Rows) {
      $row.portfolioId | Should -Be 'DHAN_PORTFOLIO'
    }
  }

  It 'maps the populated securityIdentity.securityId into the stored identity: QUALIFIED 1' {
    $first = $script:Extraction.Rows[0]
    $first.holdingId | Should -Be 'holding:DHAN_PORTFOLIO:0001'
    $first.storedSecurityIdentity | Should -Be 'ISIN:INE415A01038:EQ'
    $first.category | Should -Be 'QUALIFIED'
    $script:Extraction.CategoryCounts['QUALIFIED'] | Should -Be 1
    $script:Extraction.CategoryCounts['AMBIGUOUS'] | Should -Be 0
    $script:Extraction.CategoryCounts['EXPIRED_OR_INELIGIBLE'] | Should -Be 0
    $script:Extraction.CategoryCounts['UNAVAILABLE'] | Should -Be 0
  }

  It 'preserves the 63 explicit null identities as unresolved: MISSING_OR_UNRESOLVED 63' {
    $second = $script:Extraction.Rows[1]
    $second.storedSecurityIdentity | Should -BeNullOrEmpty
    $second.category | Should -Be 'MISSING_OR_UNRESOLVED'
    $script:Extraction.CategoryCounts['MISSING_OR_UNRESOLVED'] | Should -Be 63
    $nullIdentityCount = 0
    foreach ($row in $script:Extraction.Rows) {
      if ($null -eq $row.storedSecurityIdentity) { $nullIdentityCount = $nullIdentityCount + 1 }
    }
    $nullIdentityCount | Should -Be 63
  }

  It 'never infers identity from resolver outputs, identityStatus, resolutionDisposition or descriptive fields' {
    $decoyRaw = [pscustomobject]@{
      symbol                = 'FIXTURE-DECOY-SYM'
      isin                  = 'FIXTURE-DECOY-ISIN'
      exchange              = 'NSE'
      quantity              = 3.0
      identityStatus        = 'RESOLVED'
      resolutionDisposition = 'CANONICAL_P04'
      securityIdentity      = $null
      portfolioRevision     = 1
    }
    $decoy = [pscustomobject]@{
      observationId = 'holding:DHAN_PORTFOLIO:9001'
      portfolioId   = 'DHAN_PORTFOLIO'
      binding       = [pscustomobject]@{ issuerId = 'FIXTURE-ISSUER'; securityId = 'ISIN:FIXTURE:EQ'; listingId = 'FIXTURE-LISTING' }
      resolution    = [pscustomobject]@{ state = 'RESOLVED' }
      raw           = $decoyRaw
    }
    $decoyExtraction = ConvertTo-W05CensusRows -Items @($decoy) -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap @{}
    $decoyExtraction.Rows[0].storedSecurityIdentity | Should -BeNullOrEmpty
    $uncategorizedCount = 0
    foreach ($holdingId in $decoyExtraction.Uncategorized) { $uncategorizedCount = $uncategorizedCount + 1 }
    $uncategorizedCount | Should -Be 1
    $decoyUncategorized = @($decoyExtraction.Uncategorized)
    $decoyUncategorized[0] | Should -Be 'holding:DHAN_PORTFOLIO:9001'
  }

  It 'records the served portfolio revision exactly and never fabricates or substitutes one' {
    $script:Extraction.Rows[0].portfolioRevision | Should -Be '1'
    $script:Extraction.Rows[63].portfolioRevision | Should -Be '1'
    $missingRaw = [pscustomobject]@{
      symbol           = 'FIXTURE-NOREV-SYM'
      isin             = $null
      exchange         = $null
      quantity         = 1.0
      securityIdentity = $null
    }
    $missingItem = [pscustomobject]@{
      observationId = 'holding:DHAN_PORTFOLIO:9002'
      portfolioId   = 'DHAN_PORTFOLIO'
      raw           = $missingRaw
    }
    $missingExtraction = ConvertTo-W05CensusRows -Items @($missingItem) -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap @{}
    $missingExtraction.Rows[0].portfolioRevision | Should -BeNullOrEmpty
    $missingCount = 0
    foreach ($holdingId in $missingExtraction.MissingRevisionRows) { $missingCount = $missingCount + 1 }
    $missingCount | Should -Be 1
    $missingExtraction.MissingRevisionRows[0] | Should -Be 'holding:DHAN_PORTFOLIO:9002'
  }
}

Describe 'W05 STEP1 — JSON output is UTF-8 without BOM, parseable by the Step 2 reader' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
  }

  It 'Write-W05Utf8NoBom writes BOM-free text that the Step 2 JSON reader parses' {
    $probePath = Join-Path $TestDrive 'probe.json'
    $probeText = '{"portfolioId":"DHAN_PORTFOLIO","rows":[]}'
    Write-W05Utf8NoBom -Path $probePath -Text $probeText
    $bytes = [System.IO.File]::ReadAllBytes($probePath)
    $hasBom = $false
    if ($bytes.Length -ge 3) {
      if ($bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { $hasBom = $true }
    }
    $hasBom | Should -BeFalse
    [System.IO.File]::ReadAllText($probePath) | Should -Be $probeText
    # The Step 2 reader is Node JSON.parse over the utf8 file text (run-census-reconciliation.ts).
    $readerPath = Join-Path $TestDrive 'step2-reader-probe.js'
    Write-W05Utf8NoBom -Path $readerPath -Text 'JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"))'
    $native = Invoke-W05Native -FilePath 'node' -ArgumentList @($readerPath, $probePath) -WorkingDirectory $TestDrive -TimeoutSeconds 30
    $native.TimedOut | Should -BeFalse
    $native.ExitCode | Should -Be 0
  }

  It 'every JSON file Step 1 writes goes through Write-W05Utf8NoBom, never Set-Content' {
    $source = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1') -Raw
    $code = [regex]::Replace($source, '(?s:<#.*?#>)|(?m:#.*$)|''(?:[^'']|'''')*''|"(?:[^"]|"")*"', ' ')
    $code | Should -Not -Match 'Set-Content' -Because 'PS 5.1 Set-Content -Encoding UTF8 emits a BOM the Step 2 reader rejects'
    $writeSites = [regex]::Matches($code, 'Write-W05Utf8NoBom')
    $writeSites.Count | Should -BeGreaterThan 5
  }
}

Describe 'W05 STEP4 — capture shape classification honours each route contract' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $script:InvestmentKeys = @('reportVersion', 'dataset', 'issuers', 'identitySourcesAvailable')
    $script:IdentityKeys = @('identitySources', 'items')
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'investment-report.json') -Text (ConvertTo-Json -InputObject (New-W05Step4InvestmentReport) -Depth 8)
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'identity-report.json') -Text (ConvertTo-Json -InputObject (New-W05Step4IdentityReport) -Depth 8)
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'error-payload.json') -Text (ConvertTo-Json -InputObject (New-W05Step4ErrorPayload) -Depth 8)
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'shapeless.json') -Text '{"hello":"world"}'
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'top-level-array.json') -Text '[{"error":"x"}]'
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'not-json.txt') -Text '{ this is not json'
    $falseReport = New-W05Step4InvestmentReport
    $falseReport.identitySourcesAvailable = $false
    Write-W05Utf8NoBom -Path (Join-Path $TestDrive 'investment-report-false.json') -Text (ConvertTo-Json -InputObject $falseReport -Depth 8)
  }

  It 'a valid investment report is a report on the investment route contract (HTTP 200)' {
    $r = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'investment-report.json') -ReportKeys $script:InvestmentKeys -Status 200
    $r.Shape | Should -Be 'report'
    $r.StructuralOk | Should -BeTrue
    $r.ReportMatched | Should -BeTrue
    $r.ErrorPresent | Should -BeFalse
  }

  It 'a valid identity report is a report on the identity route contract (HTTP 200)' {
    $r = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'identity-report.json') -ReportKeys $script:IdentityKeys -Status 200
    $r.Shape | Should -Be 'report'
    $r.StructuralOk | Should -BeTrue
    $r.ReportMatched | Should -BeTrue
    $r.ErrorPresent | Should -BeFalse
  }

  It 'route-contract separation: an identity report body is unknown on the investment contract' {
    $r = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'identity-report.json') -ReportKeys $script:InvestmentKeys -Status 200
    $r.Shape | Should -Be 'unknown-json-shape'
    $r.StructuralOk | Should -BeFalse
    $r.ReportMatched | Should -BeFalse
  }

  It 'route-contract separation: an investment report body is unknown on the identity contract' {
    $r = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'investment-report.json') -ReportKeys $script:IdentityKeys -Status 200
    $r.Shape | Should -Be 'unknown-json-shape'
    $r.StructuralOk | Should -BeFalse
    $r.ReportMatched | Should -BeFalse
  }

  It 'documented error payloads are recognised on either contract (503 and 400)' {
    $r1 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'error-payload.json') -ReportKeys $script:InvestmentKeys -Status 503
    $r1.Shape | Should -Be 'documented-error-payload'
    $r1.StructuralOk | Should -BeTrue
    $r1.ErrorPresent | Should -BeTrue
    $r2 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'error-payload.json') -ReportKeys $script:IdentityKeys -Status 400
    $r2.Shape | Should -Be 'documented-error-payload'
    $r2.StructuralOk | Should -BeTrue
  }

  It 'malformed responses are classified and never accepted' {
    $r1 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'not-json.txt') -ReportKeys $script:InvestmentKeys -Status 200
    $r1.Shape | Should -Be 'not-json'
    $r1.StructuralOk | Should -BeFalse
    $r2 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'shapeless.json') -ReportKeys $script:InvestmentKeys -Status 200
    $r2.Shape | Should -Be 'unknown-json-shape'
    $r2.StructuralOk | Should -BeFalse
    $r3 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'top-level-array.json') -ReportKeys $script:IdentityKeys -Status 200
    $r3.Shape | Should -Be 'unknown-json-shape'
    $r3.StructuralOk | Should -BeFalse
  }

  It 'HTTP 503 is never treated as a successful report capture' {
    $r1 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'investment-report.json') -ReportKeys $script:InvestmentKeys -Status 503
    $r1.Shape | Should -Not -Be 'report'
    $r1.Shape | Should -Be 'unknown-json-shape'
    $r1.StructuralOk | Should -BeFalse
    $r2 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'error-payload.json') -ReportKeys $script:IdentityKeys -Status 503
    $r2.Shape | Should -Not -Be 'report'
    $r2.Shape | Should -Be 'documented-error-payload'
    $r3 = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'investment-report.json') -ReportKeys $script:InvestmentKeys -Status 200
    $r3.Shape | Should -Be 'report'
  }

  It 'identitySourcesAvailable false is still a valid report marker value' {
    $r = Get-W05ResponseShape -BodyPath (Join-Path $TestDrive 'investment-report-false.json') -ReportKeys $script:InvestmentKeys -Status 200
    $r.Shape | Should -Be 'report'
    $r.ReportMatched | Should -BeTrue
  }

  It 'the capture script fails closed on an unreachable host and preserves the artifact schema' {
    $path = Join-Path $PSScriptRoot 'W05-STEP4-CAPTURE-HOST-COVERAGE.ps1'
    $result = & $path -BaseUrl 'http://127.0.0.1:1' -AsOf '2026-09-15' -OutDir (Join-Path $TestDrive 'step4-out') -TimeoutSeconds 5
    if ($result.result -ne 'FAILED-VALIDATION') {
      $detail = ''
      foreach ($chk in @($result.checks)) { $detail = $detail + $chk.Id + '=' + $chk.Ok + ' [' + $chk.Detail + '] ' }
      throw ('STEP4 fail-closed probe got result=' + $result.result + ' errorType=' + $result.errorType + ' error=' + $result.error + ' line=' + $result.errorScriptLine + ' checks: ' + $detail)
    }
    $result.result | Should -Be 'FAILED-VALIDATION'
    $result.ok | Should -BeFalse
    $outDir = Join-Path $TestDrive 'step4-out'
    Test-Path -LiteralPath (Join-Path $outDir 'capture-investment.body.json') | Should -BeTrue
    $rec = Get-Content -LiteralPath (Join-Path $outDir 'capture-investment.json') -Raw | ConvertFrom-Json
    $rec.status | Should -Be 0
    $rec.shape | Should -Be 'unreadable'
    $names = @()
    foreach ($property in $rec.PSObject.Properties) { $names += $property.Name }
    foreach ($expected in @('route', 'requestUri', 'status', 'bodyFile', 'bodySha256', 'shape', 'capturedAt', 'errorText')) {
      $names | Should -Contain $expected
    }
    Test-Path -LiteralPath (Join-Path $outDir 'capture-identity.json') | Should -BeTrue
    Test-Path -LiteralPath (Join-Path $outDir 'capture-identity.body.json') | Should -BeTrue
  }
}


Describe 'W05 regression guards - 2026-11-27 repairs (tracker section 16.364)' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $script:TestSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPTS.Tests.ps1') -Raw
    $script:HelperSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Raw
    $script:Step1Src = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1') -Raw
    $script:Step2Src = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-STEP2-RUN-RECONCILIATION.ps1') -Raw
    $script:FixturesSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1') -Raw
  }

  It 'R-1: the \$OK/param source scan skips test files (*.Tests.ps1), not only modules' {
    $script:TestSrc | Should -Match 'if \(\$name -like ''\*\.psm1'' -or \$name -like ''\*\.Tests\.ps1''\) \{ Continue \}'
  }

  It 'R-2: STEP1 has no else construct in code (the response-captured detail uses an if-only suffix variable)' {
    $code = [regex]::Replace($script:Step1Src, '<#.*?#>', '', 'Singleline')
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)|''(?:[^'']|'''')*''|"(?:[^"]|"")*"', ' ')
    $code | Should -Not -Match '\belse(?:if)?\b'
    $script:Step1Src | Should -Match '\$httpErrorSuffix'
  }

  It 'R-3a: a wrapped collection is detected BEFORE unrolling and throws' {
    { ConvertTo-W05JsonArray -Value @(, @(1, 2)) } | Should -Throw -ExpectedMessage '*wrapped collection*'
  }
  It 'R-3b: null Value still unrolls to an empty array without throwing (AllowNull preserved)' {
    @(ConvertTo-W05JsonArray -Value $null).Count | Should -Be 0
  }
  It 'R-3c: ordinary arrays still count correctly after the guard moved before the unroll' {
    @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[1,2,3]')).Count | Should -Be 3
    @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[]')).Count | Should -Be 0
    @(ConvertTo-W05JsonArray -Value (ConvertFrom-Json -InputObject '[{"a":1}]')).Count | Should -Be 1
  }

  It 'R-4a: exit code is captured reliably for a normal native exit' {
    # node, not cmd: PS 5.1 Start-Process argument joining can mangle 'cmd /c exit 3' so the
    # child exits 0 (host runs 2026-11-28: Expected 3, but got 0). node's own argv parsing is
    # immune to quoting, and node is already proven on this host by the BOM probe below.
    $native = Invoke-W05Native -FilePath 'node' -ArgumentList @('-e', 'process.exit(3)') -WorkingDirectory $TestDrive -TimeoutSeconds 30
    $native.TimedOut | Should -BeFalse
    $native.ExitCode | Should -Be 3 -Because ('ProcessHasExited=' + $native.ProcessHasExited + ' TimedOut=' + $native.TimedOut)
  }
  It 'R-4b: the timeout-kill path completes without throwing and still captures an int exit code' {
    $native = Invoke-W05Native -FilePath 'cmd.exe' -ArgumentList @('/c', 'ping -n 60 127.0.0.1') -WorkingDirectory $TestDrive -TimeoutSeconds 2
    $native.TimedOut | Should -BeTrue
    $native.ExitCode | Should -BeOfType ([int])
  }
  It 'R-4c: helper source launches a raw Process (Start-Process loses its handle on the W04 host), drains the redirected streams async, waits unboundedly after the kill, and reads the exit code raw with fallbacks' {
    $script:HelperSrc | Should -Match 'New-Object System\.Diagnostics\.Process'
    $script:HelperSrc | Should -Match 'UseShellExecute = \$false'
    $script:HelperSrc | Should -Match 'ReadToEndAsync'
    $script:HelperSrc | Should -Match '\[void\]\$process\.WaitForExit\(\)'
    $script:HelperSrc | Should -Match 'GetProcessById'
    $script:HelperSrc | Should -Match '\$rawExit = \$process\.ExitCode'
  }
  It 'R-4d: the timeout path kills the whole process tree (taskkill /T /F) so no orphaned child keeps the working directory or redirected handles locked' {
    $script:HelperSrc | Should -Match 'taskkill'
    $script:HelperSrc | Should -Match '/T'
    $script:HelperSrc | Should -Match '/F'
  }

  It 'R-5a: every fixture function is defined in the dot-sourced fixtures file, and each BeforeAll that uses fixtures dot-sources it at run time' {
    foreach ($fn in @('New-W05Step1FixtureItems', 'New-W05Step1FixtureMap', 'New-W05Step4InvestmentReport', 'New-W05Step4IdentityReport', 'New-W05Step4ErrorPayload')) {
      $script:FixturesSrc | Should -Match ('function ' + $fn) -Because ($fn + ' must be defined in W05-SCRIPTS.Fixtures.ps1')
    }
    $script:TestSrc | Should -Match '\(Join-Path \$PSScriptRoot .*W05-SCRIPTS\.Fixtures\.ps1' -Because 'BeforeAll blocks must dot-source the fixtures file at execution time (Pester 5 run-phase scope)'
  }
  It 'R-5b: every fixture function is resolvable at run time' {
    foreach ($fn in @('New-W05Step1FixtureItems', 'New-W05Step1FixtureMap', 'New-W05Step4InvestmentReport', 'New-W05Step4IdentityReport', 'New-W05Step4ErrorPayload')) {
      Get-Command $fn -ErrorAction SilentlyContinue | Should -Not -BeNullOrEmpty -Because ($fn + ' must be visible inside the test run')
    }
  }

  It 'R-5c: the dot-sourced STEP1 fixture exposes the flat stored-identity key, served revision and matching category-map entry' {
    $items = New-W05Step1FixtureItems
    $items.Count | Should -Be 65
    $first = $items[0]
    $raw = Get-W05Prop -Object $first -Name 'raw'
    $raw | Should -Not -BeNullOrEmpty
    $identityProperty = $raw.PSObject.Properties['securityIdentity.securityId']
    $identityProperty | Should -Not -BeNullOrEmpty
    $identityProperty.Value | Should -Be 'ISIN:INE415A01038:EQ'
    $revisionProperty = $raw.PSObject.Properties['portfolioRevision']
    $revisionProperty | Should -Not -BeNullOrEmpty
    $revisionProperty.Value | Should -Be 1
    $map = New-W05Step1FixtureMap
    $map.Count | Should -Be 64
    $map.ContainsKey($first.observationId) | Should -BeTrue
    $map[$first.observationId] | Should -Be 'QUALIFIED'
  }

  It 'R-7: STEP2 rejects legacy object-shaped output manifests while preserving the readback compatibility helper' {
    $step2 = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'W05-STEP2-RUN-RECONCILIATION.ps1'))
    $step2 | Should -Match '\$canonicalManifest\s*=\s*\(\$outputDigests\s+-is\s+\[System\.Array\]\)'
    $step2 | Should -Match '\$manifestShapeOk\s*=\s*\$canonicalManifest\s+-and'
    $script:HelperSrc | Should -Match 'function Get-W05OutputDigestRecords'
  }

  It 'R-6: STEP2 derives --expect-count from the validated V2 current-census-expected.json and never hardcodes 64 for V2 bundles' {
    $code = $script:Step2Src
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)', ' ')
    $code | Should -Match ('current-census-expected' + [char]46 + 'json')
    $code | Should -Match 'W05-CENSUS-CAPTURE-V2'
    $code | Should -Match ('\$effectiveExpectCount' + ' = ' + '\[int\]\$currentDoc' + [char]46 + 'total')
    $code | Should -Match ('--expect-count' + [char]39 + ', ' + '\$effectiveExpectCount' + [char]46 + 'ToString')
    $code | Should -Not -Match ('--expect-count' + [char]39 + ', ' + [char]39 + '64' + [char]39)
  }
}

Describe 'W05 STEP1 — contract v2 (2026-11-28): baseline vs current census, resolver-state carriage, provenance' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $script:FixtureItems = New-W05Step1FixtureItems
    $script:FixtureMap = New-W05Step1FixtureMap
    $script:Extraction = ConvertTo-W05CensusRows -Items $script:FixtureItems -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap $script:FixtureMap
    $script:Step1Src = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1') -Raw
    $script:FixturesSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1') -Raw
    $script:HelpersSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Raw
  }

  It 'V2-1: every census row carries the served resolver state/reason verbatim beside the stored identity' {
    $script:Extraction.Rows[0].resolverState | Should -Be 'UNMATCHED'
    $script:Extraction.Rows[0].resolverReason | Should -Be 'ISIN_NOT_IN_ROSTER'
    $script:Extraction.Rows[0].upstreamStatus | Should -Be 'RESOLVED'
    $script:Extraction.Rows[0].storedSecurityIdentity | Should -Be 'ISIN:INE415A01038:EQ'
    $script:Extraction.Rows[1].resolverState | Should -Be 'UNMATCHED'
    $script:Extraction.Rows[1].resolverReason | Should -Be 'NO_IDENTIFIER_PROVIDED'
  }

  It 'V2-2: rows whose stored identity coexists with a non-RESOLVED resolver state are recorded in DivergentRows, never conflated' {
    $divergentCount = 0
    foreach ($holdingId in $script:Extraction.DivergentRows) { $divergentCount = $divergentCount + 1 }
    # the populated fixture row is stored-identified but UNMATCHED -> exactly 1 divergent row
    $divergentCount | Should -Be 1
    $script:Extraction.DivergentRows[0] | Should -Be 'holding:DHAN_PORTFOLIO:0001'
  }

  It 'V2-3: the category is still never derived from the resolver state or reason' {
    $code = $script:HelpersSrc
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)|''(?:[^'']|'''')*''|"(?:[^"]|"")*"', ' ')
    $code | Should -Not -Match 'category\s*=\s*\$item\.state'
    $code | Should -Not -Match 'category\s*=\s*\$item\.reason'
    $code | Should -Not -Match 'category\s*=\s*\$resolverState'
  }

  It 'V2-4: STEP1 separates the current-census expectation (default 65) from the historical W04 baseline (default 64/1/0/63/0/0)' {
    $code = $script:Step1Src
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)', ' ')
    $code | Should -Match 'ExpectedRowCount = 65'
    $code | Should -Match 'W04BaselineRowCount = 64'
    $code | Should -Match 'W04BaselineMissingOrUnresolved = 63'
    $code | Should -Match 'AssertCategoryCounts'
    $code | Should -Match 'row-count-matches-current-census'
    $code | Should -Match 'w04-baseline-recorded'
    $code | Should -Not -Match 'row-count-matches-w04'
    $code | Should -Match 'W05-CENSUS-CAPTURE-V2'
    $code | Should -Match 'current-census-expected\.json'
  }

  It 'V2-5: category counts are asserted only with an explicit flag and a category source for the current census' {
    $code = $script:Step1Src
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)', ' ')
    $code | Should -Match 'category-source-recorded'
    $code | Should -Match 'if \(\$AssertCategoryCounts\)'
    $code | Should -Match '\$categorySource -ne ''none'''
  }

  It 'V2-6: the served per-row revision is cross-checked against the authoritative portfolio route' {
    $code = $script:Step1Src
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)', ' ')
    $code | Should -Match 'portfolio-revision-matches-portfolio-route'
    $code | Should -Match '/api/user-portfolios/'
    $code | Should -Match 'portfolioRouteRevision'
  }

  It 'V2-7: transport provenance runs git with safe.directory and records exit code, stderr and tree state' {
    # Comments are stripped but STRING LITERALS are kept: 'safe.directory=' lives inside a
    # quoted argument, so stripping strings would make this assertion vacuous (host run
    # 2026-11-28: safe\.directory= did not match the string-stripped source).
    $code = $script:Step1Src
    $code = [regex]::Replace($code, '(?s:<#.*?#>)|(?m:#.*$)', ' ')
    $code | Should -Match 'safe\.directory='
    $code | Should -Match 'transportCommitExitCode'
    $code | Should -Match 'transportCommitGitError'
    $code | Should -Match 'repoTreeState'
  }
}
Describe 'W05 STEP1 - strict-mode-safe reads (2026-11-29 W04-embedded root cause: STL-03-W04-20261129T121416Z PropertyNotFoundException on absent raw.category)' {
  BeforeAll {
    Import-Module (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Force
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $script:Step1Src = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1') -Raw
    $script:HelperSrc = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'W05-SCRIPT-HELPERS.psm1') -Raw
  }

  It 'SM-1: Get-W05Prop returns $null for an absent key under Set-StrictMode -Version Latest instead of throwing' {
    $obj = [pscustomobject]@{ present = 'x' }
    $probe = {
      Set-StrictMode -Version Latest
      $v = Get-W05Prop -Object $obj -Name 'absentKey'
      $p = Get-W05Prop -Object $obj -Name 'present'
      [pscustomobject]@{ Absent = $v; Present = $p }
    }
    { $r = & $probe } | Should -Not -Throw
    $r = & $probe
    $r.Absent | Should -BeNullOrEmpty
    $r.Present | Should -Be 'x'
  }

  It 'SM-2: ConvertTo-W05CensusRows completes under Set-StrictMode -Version Latest on the served envelope shape (fixture raw objects carry NO category key) - 64 rows, 1 stored identity, 63 explicit-null unresolved' {
    . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
    $items = New-W05Step1FixtureItems
    $run = {
      Set-StrictMode -Version Latest
      ConvertTo-W05CensusRows -Items $items -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap @{}
    }
    { $ext = & $run } | Should -Not -Throw -Because 'the old direct raw.category read threw PropertyNotFoundException here (host line 259/386)'
    $ext = & $run
    @($ext.Rows).Count | Should -Be 64
    @($ext.Excluded).Count | Should -Be 1
    @($ext.Rows | Where-Object { $null -ne $_.storedSecurityIdentity }).Count | Should -Be 1
    @($ext.Rows)[0].storedSecurityIdentity | Should -Be 'ISIN:INE415A01038:EQ'
    @($ext.Uncategorized).Count | Should -Be 64 -Because 'no served raw.category and no category map: every row is uncategorized, never fabricated'
  }

  It 'SM-3: with a category map, strict-mode extraction still maps categories and counts them (QUALIFIED 1 / MISSING_OR_UNRESOLVED 63)' {
    $items = New-W05Step1FixtureItems
    $map = New-W05Step1FixtureMap
    $run = {
      param($fixtureItems, $fixtureMap)
      Set-StrictMode -Version Latest
      ConvertTo-W05CensusRows -Items $fixtureItems -PortfolioId 'DHAN_PORTFOLIO' -CategoryMap $fixtureMap
    }
    $ext = & $run $items $map
    @($ext.Uncategorized).Count | Should -Be 0 -Because ('uncategorized holding ids: ' + ($ext.Uncategorized -join ', '))
    $ext.CategoryCounts['QUALIFIED'] | Should -Be 1
    $ext.CategoryCounts['MISSING_OR_UNRESOLVED'] | Should -Be 63
  }

  It 'SM-4: source guard - the STEP1 capture path and the census helper contain no direct optional-key reads (Get-W05Prop used; old patterns absent)' {
    $strip = '(?s:<#.*?#>)|(?m:#.*$)|' + [char]39 + '(?:[^' + [char]39 + '|' + [char]39 + [char]39 + '])*' + [char]39 + '|"(?:[^"]|"")*"'
    $step1 = [regex]::Replace($script:Step1Src, $strip, ' ')
    $helper = [regex]::Replace($script:HelperSrc, $strip, ' ')
    $step1 | Should -Not -Match '\$itemRaw\.category'
    $step1 | Should -Not -Match '\$report\.generatedAt|\$report\.asOf|\$report\.identitySources|\$report\.items\b'
    # positive assertions run against the RAW source: the stripped copy has string literals
    # blanked, so a pattern expecting the 'category' literal can never match there
    # (host run 2026-11-29: SM-4 failed exactly here with 51/52 passing)
    $script:Step1Src | Should -Match 'Get-W05Prop -Object \$itemRaw -Name .category.'
    $script:Step1Src | Should -Match 'Get-W05Prop -Object \$report -Name .items.'
    $helper | Should -Not -Match '\$raw\.category|\$item\.observationId|\$item\.portfolioId|\$item\.state|\$item\.reason|\$item\.upstreamStatus|\$raw\.symbol|\$raw\.isin|\$raw\.exchange|\$raw\.quantity'
    $helper | Should -Match 'function Get-W05Prop'
    $script:HelperSrc | Should -Match 'Get-W05Prop -Object \$raw -Name .category.'
  }
}
