<#
.SYNOPSIS
  Pester 5 contract tests for the STL W06 measurement script (04-w06-quote-freshness-measure.ps1).

.DESCRIPTION
  Run on the Windows host (Windows PowerShell 5.1 + Pester 5.x), next to STL-SCRIPTS.Tests.ps1:

    Invoke-Pester .\STL-SCRIPTS-W06.Tests.ps1

  Twenty-seven static W06 contract tests, all derived from the actual W06 script source. This file is
  a Pester TEST file (*.Tests.ps1): the package discovery in STL-SCRIPTS.Tests.ps1 classifies
  every *.Tests.ps1 as NON-EXECUTABLE, so this file is never scanned by the executable rules
  (R1-R11) and the 17-executable guard count is unchanged by adding it.

  Corrected W06 configuration contract (2026-11-27 directive, tracker section 16):
    - The three market-data settings IIPS_MARKET_DATA_TRANSPORT_URL / IIPS_MARKET_DATA_BASE_URL /
      IIPS_MARKET_DATA_TRANSPORT_TOKEN are supplied by the EXISTING MANAGED STARTUP ENVIRONMENT
      (the process environment of the startup-loaded operator window). The W06 script must NOT
      require duplicate entries in the IRR root .env.local: it never calls
      Get-StlEnvNamesFromEnvFile, has no EnvFilePath usage, and never reads .env.local in code.
    - The check is PRESERVED and stays fail-closed: each of the three names must be present AND
      non-empty in the process environment ([Environment]::GetEnvironmentVariable($n) guarded by
      [string]::IsNullOrWhiteSpace), otherwise check 'market-data-config-names' is not Ok and the
      result becomes BLOCKED. Genuinely missing/blank configuration still blocks measurement.
    - CREDENTIALS ARE NEVER EXPOSED: values are never written to checks, diagnostics, logs or a
      command line - only the missing NAME is reported. The transport token value is read at most
      transiently inside the IsNullOrWhiteSpace guard, never stored in a named variable and
      never interpolated into any output string.
    - Preserved unchanged: the daemon probe (Test-StlPortOpen 127.0.0.1:8791, check
      'daemon-port-8791'), IRR API health check, the quote-consumption boundary (exactly one
      POST /api/dhan/quotes + one GET /api/dhan/freshness per resolved identity, none for
      unresolved, no retry), all evidence captures, and the PASS/BLOCKED/FAIL/INCONCLUSIVE result
      vocabulary.

  Regex note (standing rule): EVERY Should -Match pattern is SINGLE-quoted so `\$` stays a
  literal regex-escaped dollar and is never interpolated (a double-quoted pattern containing
  `\$var` interpolates and breaks the regex on host Pester 5.7.1). A literal single quote
  inside a single-quoted string is written ''. Should -Match is case-insensitive; negative
  assertions here use Should -Not -Match with precise patterns.

  Null-handling contract (Pester 5.7.1 / PS 5.1): every pipeline stage filters nulls with
  `Where-Object { $null -ne $_ }` before any member access, so blank lines cannot throw.
#>

Describe 'STL W06 contract - 04-w06-quote-freshness-measure.ps1 (27 static tests)' {

  It 'W06-1: the W06 script parses with ZERO errors via the real PowerShell parser' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    Test-Path -LiteralPath $w06 | Should -Be $true
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($w06, [ref]$tokens, [ref]$errors)
    @($errors | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because (@($errors | Where-Object { $null -ne $_ } | ForEach-Object { $_.Message }) -join ' | ')
  }

  It 'W06-2: NO env-file inspection - the script never calls Get-StlEnvNamesFromEnvFile, has no EnvFilePath usage, and never reads .env.local in code' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Not -Match 'Get-StlEnvNamesFromEnvFile' -Because 'the managed startup environment, not an env file, is the configuration source'
    $text | Should -Not -Match 'EnvFilePath' -Because 'no env-file path is constructed'
    $text | Should -Not -Match 'Join-Path \$IrrRoot ''\.env\.local''' -Because 'the .env.local path is never opened'
    $text | Should -Not -Match '(Test-Path|Get-Content|Select-String).*\.env\.local' -Because 'no code reads .env.local (comment/doc mentions of the name are fine)'
  }

  It 'W06-3: the configuration check reads the MANAGED STARTUP ENVIRONMENT (process env) and stays fail-closed on missing/blank values' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match '''IIPS_MARKET_DATA_TRANSPORT_URL'', ''IIPS_MARKET_DATA_BASE_URL'', ''IIPS_MARKET_DATA_TRANSPORT_TOKEN''' -Because 'all three governed names are still validated'
    $text | Should -Match '\[Environment\]::GetEnvironmentVariable\(\$n\)' -Because 'presence is read from the process environment of the startup-loaded window'
    $text | Should -Match '\[string\]::IsNullOrWhiteSpace\(\[Environment\]::GetEnvironmentVariable\(\$n\)\)' -Because 'blank/whitespace values count as missing (fail closed)'
    $text | Should -Match 'Add-StlCheck -Id ''market-data-config-names'' -Ok \(\$mdMissing\.Count -eq 0\)' -Because 'the market-data-config-names check is preserved'
    $text | Should -Match 'MISSING/blank: ' -Because 'only the missing NAME is reported, never a value'
  }

  It 'W06-4: genuinely missing configuration still BLOCKS the measurement; daemon probe and resume requirement preserved' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'if \(-not \$daemon\.Ok -or \$mdMissing\.Count -gt 0\)' -Because 'missing/blank market-data settings or a down daemon set BLOCKED'
    $text | Should -Match '\$result = ''BLOCKED''' -Because 'BLOCKED is still assigned'
    $text | Should -Match 'Test-StlPortOpen -ComputerName ''127\.0\.0\.1'' -Port 8791' -Because 'the IPD daemon probe on 127.0.0.1:8791 is unchanged'
    $text | Should -Match 'Add-StlCheck -Id ''daemon-port-8791''' -Because 'the daemon check id is unchanged'
    $text | Should -Match 'MANAGED STARTUP environment' -Because 'the resume requirement names the managed startup environment, not .env.local'
    $text | Should -Match 'Add-StlCheck -Id ''irr-api-health''' -Because 'the IRR API health check is unchanged'
  }

  It 'W06-5: credentials are never exposed - no plaintext credential assignment, no token value in any output string, token name only inside the names array' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $lines = @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })
    $text = ($lines -join [Environment]::NewLine)
    $text | Should -Not -Match '(?i)(password|access[_-]?token|secret)\s*=\s*["''][^"'']+["'']' -Because 'R9: no plaintext credential assignment pattern'
    foreach ($l in $lines) {
      if ($l -match 'IIPS_MARKET_DATA_TRANSPORT_TOKEN' -and $l -notmatch '^\s*#') {
        $l | Should -Match '^\s*\$mdNames = @\(' -Because ('the token NAME appears in code only inside the $mdNames array line: ' + $l.Trim())
      }
    }
    $text | Should -Not -Match '\$env:IIPS_MARKET_DATA_TRANSPORT_TOKEN' -Because 'the token value is never referenced as a variable (no $env: read of the token)'
    $text | Should -Not -Match '\$env:''' -Because 'R11: no $env-quoted syntax (braces form only)'
    $text | Should -Match 'names only, values never exposed' -Because 'the check detail states the names-only rule'
  }

  It 'W06-6: the rest of the W06 measurement contract is preserved (params, checks, quote boundary, evidence, result vocabulary, terminal line)' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $lines = @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })
    $text = ($lines -join [Environment]::NewLine)
    $text | Should -Match '(?m)^\[CmdletBinding\(\)\]'
    $text | Should -Match '(?m)^param\('
    foreach ($p in @('EvidenceRoot', 'IrrRoot', 'IpdRoot', 'ApiBaseUrl', 'PortfolioId', 'AsOf', 'TimeoutSeconds')) {
      $text | Should -Match ('\$' + $p + '\b') -Because ('W06 parameter -' + $p + ' must exist')
    }
    # same-run binding parameters are OPTIONAL: every one must default to the empty string so the
    # historical standalone invocation keeps working unchanged.
    foreach ($p in @('CapturePackageDir', 'CaptureDirectory', 'CaptureSummaryPath', 'CaptureExactPath', 'OrchestrationRunId', 'W09PackageDir')) {
      # literal (regex-escaped) parameter declaration - no regex metacharacter interpretation
      $declaration = [regex]::Escape('[AllowEmptyString()][string]$' + $p + ' = ')
      $text | Should -Match $declaration -Because ('optional W06 binding parameter -' + $p + ' must exist with an empty default')
    }
    $text | Should -Match 'Import-Module \(Join-Path \$PSScriptRoot ''STL-HELPERS\.psm1''\)'
    foreach ($id in @('irr-api-health', 'daemon-port-8791', 'market-data-config-names', 'identities-route-200', 'boundary-respected', 'rows-recorded')) {
      $text | Should -Match ('Add-StlCheck -Id ''' + $id + '''') -Because ('check id ' + $id + ' must remain')
    }
    $text | Should -Match '''/api/dhan/quotes''' -Because 'exactly one POST /api/dhan/quotes per resolved identity stays'
    $text | Should -Match '/api/dhan/freshness\?domain=D01_QUOTES' -Because 'exactly one GET /api/dhan/freshness per resolved identity stays'
    $text | Should -Match 'boundary-respected.*\$callsMade -eq \(\$attemptedRows\.Count \* 2\)' -Because 'the boundary check (calls == 2 x resolved) stays'
    $text | Should -Match 'IDENTITY_UNRESOLVED' -Because 'unresolved identities still get zero data calls'
    $text | Should -Match 'w06-observation-summary\.json' -Because 'the summary evidence capture stays'
    foreach ($st in @('INCONCLUSIVE', 'BLOCKED', 'PASS', 'FAIL')) {
      $text | Should -Match ('\$result = ''' + $st + '''') -Because ('result vocabulary ' + $st + ' stays')
    }
    $lines[$lines.Count - 1] | Should -Match 'Terminal stays open \(-NoExit\)'
  }

  It 'W06-7: this test file is discoverable as a NON-EXECUTABLE *.Tests.ps1 and does not change the 17-executable guard count' {
    $me = Join-Path $PSScriptRoot 'STL-SCRIPTS-W06.Tests.ps1'
    Test-Path -LiteralPath $me | Should -Be $true
    $me | Should -Match '\.Tests\.ps1$' -Because 'the package discovery classifies *.Tests.ps1 as test files, never as executables'
    $executables = @(Get-ChildItem -LiteralPath $PSScriptRoot | Where-Object { $null -ne $_ -and $_.Extension -in @('.ps1', '.psm1') -and $_.Name -notlike '*.Tests.ps1' })
    $executables.Count | Should -Be 17 -Because 'adding this test file must not change the executable count'
  }

  It 'W06-8: the stored securityId is read strictly from item.raw flat dotted D114 keys - never from the item root or nested objects' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'PSObject\.Properties\[''securityIdentity\.securityId''\]' -Because 'the flat dotted key is read via direct property lookup'
    $text | Should -Not -Match '\$item\.PSObject\.Properties\[''securityIdentity\.securityId''\]' -Because 'the item root carries no such key (it lives under raw); this lookup produced storedSecurityId = $null for every row'
    $text | Should -Not -Match '\$item\.PSObject\.Properties\[''companyId''\]' -Because 'companyId is read from raw first (item root has none)'
    $text | Should -Match '\$rawProp = \$item\.PSObject\.Properties\[''raw''\]' -Because 'raw is obtained defensively via property lookup'
  }

  It 'W06-9: calls are made only for served-RESOLVED rows with a stored ISIN and a listingId-derived venue; exchangeSegment is never defaulted to NSE_EQ' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match '\$identityResolved = ' -Because 'the gate is explicit and named'
    $text | Should -Match '\$itemState -eq ''RESOLVED''' -Because 'served resolution state is the gate, not merely the presence of an ISIN'
    $text | Should -Match 'binding.*listingId' -Because 'the venue comes from the binding listing id'
    $text | Should -Not -Match '(?m)^\s+exchangeSegment = ''NSE_EQ'',?$' -Because 'NSE_EQ must never be a standalone default assignment (venue is derived from the listingId or stays null)'
    $text | Should -Not -Match 'if \(\$null -ne \$item.exchangeSegment\)' -Because 'exchangeSegment is never accepted from the item'
    $text | Should -Match 'lpParts\[4\] -eq ''EQUITY''' -Because 'the venue is accepted only for EQUITY listings'
    $text | Should -Match 'lpParts\[1\] -eq ''BSE''' -Because 'BSE venue is recognized'
  }

  It 'W06-10: per-row observation directories use the sanitized observation id (colons stripped) while the row id keeps the canonical form' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match '\$obsDirName = \(\$rowId -replace' -Because 'the directory name is sanitized'
    $text | Should -Match 'Join-Path \$obsDir \$obsDirName' -Because 'the observation directory uses the sanitized name'
    $text | Should -Not -Match 'Join-Path \$obsDir \$rowId' -Because 'colons in observation ids cannot be used as Windows directory names'
    $text | Should -Match 'holding:' -Because 'canonical observation ids (holding:<portfolio>:<NNNN>) flow into rowId unchanged'
  }

  It 'W06-11: the freshness verdict is read from the wrapped { data: ... } envelope (data.verdict) with defensive fallbacks; GOOD is never invented' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'Properties\[''data''\]' -Because 'the current route wraps the body in data'
    $text | Should -Match 'data\.verdict|verdict.*resolved|fverdictSrc' -Because 'the verdict is resolved from the unwrapped envelope'
    $text | Should -Not -Match 'if \(\$null -ne \$fj\.verdict\)' -Because 'top-level verdict never exists on the current envelope'
  }

  <#
    W06-12 - accepted series variants (ASKAUTOLTD D5 treatment), the 2026-12-09 regression.

    ASKAUTOLTD's broker capture stores the BSE group-B series, ISIN:INE491J01022:B, while the
    governed listing the resolver binds is the NSE EQ listing IN:NSE:ASKAUTOLTD:EQ:EQUITY, reached
    through the owner-accepted D5 treatment that declares seriesVariants: ["B"] on that listing.
    The resolver reports the accepted match in binding.seriesVariantUsed.

    This is a STATIC source contract over the IRR-side handoff adapter
    (frontend/server/market-data/w06CoverageHandoff.ts), not over the .ps1: W06 itself was sound.
    The adapter is what collapsed the row to identityResolved:false, by comparing the stored series
    to the listing series alone and by feeding listing.series into the canonical D01 coherence
    check against the stored securityId. The admission stays exactly the resolver's own: the stored
    series is accepted only when it equals the listing series or equals the reported accepted
    variant; nothing is inferred and no series is rewritten.
  #>
  It 'W06-12: a stored series is admitted only as the resolved listing series or the resolver-reported accepted variant (ASKAUTOLTD D5)' {
    $adapter = Join-Path (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))) 'frontend/server/market-data/w06CoverageHandoff.ts'
    Test-Path -LiteralPath $adapter | Should -BeTrue -Because 'the W06 handoff adapter is the site of the series admission rule'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $adapter | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }

    $text | Should -Match 'acceptedVariant' -Because 'the resolver-reported accepted variant is read explicitly'
    $text | Should -Match 'seriesVariantUsed' -Because 'the accepted variant comes from the resolver resolution record'
    $text | Should -Match 'acceptedVariant !== storedSeries' -Because 'the variant is honoured only when it EQUALS the stored series (no wildcard admission)'
    $text | Should -Not -Match 'listing\.seriesVariants' -Because 'the adapter never re-derives the listing map seriesVariants; the resolver already adjudicated'
    # The admission must stay generic: the exception is never identified by symbol or ISIN.
    $text | Should -Not -Match 'symbol === ''ASKAUTOLTD''' -Because 'the exception is not identified by symbol'
    $text | Should -Not -Match 'isin === ''INE491J01022''' -Because 'the exception is not identified by ISIN'
    $text | Should -Not -Match 'rowId === ''holding:DHAN_PORTFOLIO:0006''' -Because 'the exception is not identified by row position'

    # the canonical D01 coherence check must key on the STORED series, not the listing series
    $text | Should -Match 'storedSeriesForD01' -Because 'the D01 coherence check compares against the series inside storedSecurityId'
    $text | Should -Not -Match 'series: listing\.series,' -Because 'passing listing.series made an accepted :B variant fail the 3-tuple check'

    # fail-closed behaviour is preserved: an unexplainable series still yields an explicit reason
    $text | Should -Match 'contradicts resolved binding\.listingId series' -Because 'the rejection keeps an explicit unresolved reason'
  }

  <#
    W06-13 - identity-dataset applicability (host run RUN-20261209-205348-07fa666b).

    The 2026-12-09 host run resolved 1 of 65 identities and still reported PASS, because every W06
    check is execution-status: 'rows-recorded' is rows > 0 and 'boundary-respected' is
    calls == 2 x resolved, which 0 = 0 and 2 = 2 both satisfy. The cause was a served identity
    dataset covering one issuer, so 64 holdings fell to ISIN_NOT_IN_ROSTER before the W06 gate or
    the W13 handoff could see them.

    These static assertions pin the two facts that make that possible, so the gap cannot silently
    reopen. They are assertions about the EXISTING scripts, not a change to them.
  #>
  It 'W06-13: W06 records the served identity dataset version/counts and never treats a thin dataset as coverage' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    # the served identity-route response is retained verbatim, so its identitySources block is available for audit
    $text | Should -Match 'identities-route-response\.json' -Because 'the served route response is retained in the package'
    # the resolved count is recorded, and the call boundary is the ONLY quantity tied to it
    $text | Should -Match 'routeResolvedIdentities' -Because 'the resolved count is an explicit recorded quantity'
    $text | Should -Match 'boundary-respected' -Because 'the call boundary is checked against the resolved count'
    # document the accepted gap: existence checks alone cannot distinguish 1/65 from 65/65
    $text | Should -Match '\$rows\.Count -gt 0' -Because 'rows-recorded is an existence check, not a coverage check (the known gap)'
    $text | Should -Not -Match 'holdingsCountReported.*-eq.*\$rows\.Count' -Because 'no coverage-applicability guard is asserted into the frozen script here'
  }

  <#
    W06-14 - the corrected handoff adapter must stay downstream of resolution.

    The ASKAUTOLTD D5 series-variant correction (a8268c6c) accepts a stored series only when the
    resolver reports it as an accepted variant. It must never be able to turn a non-RESOLVED item
    into a resolved row: under a thin dataset ASKAUTOLTD is UNMATCHED/ISIN_NOT_IN_ROSTER like the
    other 63 rows, and the variant path must stay inert.
  #>
  It 'W06-14: the series-variant acceptance is gated behind resolution and cannot manufacture a resolution' {
    $adapter = Join-Path (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))) 'frontend/server/market-data/w06CoverageHandoff.ts'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $adapter | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    # the state gate is evaluated BEFORE the series comparison
    $stateGate = $text.IndexOf('resolution.state !== ' + [char]39 + 'RESOLVED' + [char]39)
    $seriesGate = $text.IndexOf('acceptedVariant')
    ($stateGate -ge 0 -and $seriesGate -ge 0 -and $stateGate -lt $seriesGate) | Should -BeTrue -Because 'resolution state is checked before any series-variant acceptance'
    $text | Should -Match 'coverage item state is ' -Because 'a non-RESOLVED item produces an explicit unresolved reason'
  }

  <#
    W06-15 - the route request is SCOPED to the portfolio under measurement.

    Unscoped, /api/investment/coverage reports every portfolio the owner's surfaces enumerate. The
    2026-12-09 run therefore served observed=66 (65 DHAN holdings + an unrelated inactive manual P0
    holding) for a 65-holding capture, and folded that holding's NO_IDENTIFIER_PROVIDED status into a
    population that was supposed to be DHAN's 65.
  #>
  It 'W06-15: W06 requests the coverage route scoped to -PortfolioId and never requests every portfolio' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'portfolioId=' -Because 'the requested scope is part of the coverage URI'
    $text | Should -Match '\$covUri' -Because 'the scoped URI is built once and used for the request'
    $text | Should -Not -Match "coverage\?asOf=' \+ \$AsOf -TimeoutSeconds" -Because 'the unscoped URI form is gone'
    $text | Should -Match 'requestedScope' -Because 'the scope that was requested is recorded in the summary'
  }

  <#
    W06-16 - execution success must not be reported as identity coverage.

    Every pre-existing W06 check is an execution check: 'rows-recorded' is rows > 0 and
    'boundary-respected' is calls == 2 x resolved, so 1/65 and 65/65 both pass. The 2026-12-09 run
    reported PASS with 1 of 65 in-scope holdings resolved. This test pins the sufficiency check, the
    metadata it records, and the BLOCKED-not-FAIL classification.
  #>
  It 'W06-16: a run whose identity coverage is short of its in-scope population is BLOCKED, never PASS, and names the served dataset' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = ''
    foreach ($l in @(Get-Content -LiteralPath $w06 | Where-Object { $null -ne $_ })) { $text = $text + $l + [Environment]::NewLine }
    $text | Should -Match 'identity-coverage-applicable' -Because 'the sufficiency check is explicit and named'
    $text | Should -Match 'identityCoverageApplicable' -Because 'the verdict is recorded in the summary document'
    $text | Should -Match 'servedIdentityDataset' -Because 'the served identity set is recorded, not inferred'
    $text | Should -Match 'rosterVersion' -Because 'the installed set is identified by its digest'
    $text | Should -Match 'issuerCount' -Because 'the served record counts are recorded alongside the digest'
    $text | Should -Match 'IDENTITY COVERAGE IS SHORT' -Because 'the shortfall is stated, not left to be discovered'
    # BLOCKED, not FAIL, and not PASS: the run was sound, the operator act is what is missing
    $text | Should -Match '\$result = ''BLOCKED''' -Because 'a coverage shortfall is a blocked state'
    # The gate must be the REACHABLE form: the original `-and $result -eq 'PASS'` could never fire,
    # because the coverage shortfall is itself one of the checks (see W06-21).
    $text | Should -Match '-not \$coverageApplicable -and \$nonCoverageFailures\.Count -eq 0' -Because 'PASS is downgraded to BLOCKED when coverage - and nothing else - is short'
    $text | Should -Not -Match "coverageApplicable -and \`$result -eq 'PASS'" -Because 'that form can never fire'
    $text | Should -Match '12-d6-install-accepted-roster' -Because 'the diagnostic names the exact remediation'
  }

  It 'W06-17: every value serialised into w06-observation-summary.json is ASSIGNED before the summary is written' {
    # 2026-12-10: STL-04-W06-20261210T111300Z published inScopeRows, identityResolvedInScope,
    # identityCoverageApplicable and servedIdentityDataset as null. The checks and the PASS verdict
    # were correct; the evidence record was not, because the applicability block that assigns those
    # four values was written AFTER the summary document had already been serialised. The script has
    # no Set-StrictMode, so reading an undefined variable yields $null instead of throwing.
    #
    # This is an ORDERING contract, not a content contract: the summary keys are pinned earlier
    # (W06-16). Here the source is split at the summary-document construction, and each value it
    # serialises must have a definition line BEFORE that split.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $lines = @(Get-Content -LiteralPath $w06)
    $writeIndex = -1
    for ($i = 0; $i -lt $lines.Count; $i++) {
      if ($lines[$i] -match 'Write-StlUtf8NoBom.*w06-observation-summary\.json') { $writeIndex = $i; break }
    }
    $writeIndex | Should -BeGreaterThan 0 -Because 'the summary is written exactly once, by name'
    $before = ($lines[0..($writeIndex - 1)]) -join [Environment]::NewLine

    foreach ($assignment in @(
      '\$inScopeRows = \$rows\.Count',
      '\$resolvedInScope = \$resolvedRows\.Count',
      '\$coverageApplicable = ',
      '\$servedIdentityDataset = \[pscustomobject\]@\{',
      '\$excludedCount = 0',
      '\$callsMade = 0',
      '\$quoteErrorCounts = \[ordered\]@\{',
      '\$outcomeCounts = \[ordered\]@\{'
    )) {
      $before | Should -Match $assignment -Because ('the summary serialises this value, so it must be assigned before the write (' + $assignment + ')')
    }

    # The dependency the moved block introduces must also precede it: $resolvedRows derives from $rows.
    $resolvedIdx = -1; $rowsIdx = -1
    for ($i = 0; $i -lt $lines.Count; $i++) {
      if ($resolvedIdx -lt 0 -and $lines[$i] -match '^\s+\$resolvedRows = @\(\$rows') { $resolvedIdx = $i }
      if ($rowsIdx -lt 0 -and $lines[$i] -match '^\s+\$rows = New-Object') { $rowsIdx = $i }
    }
    $resolvedIdx | Should -BeGreaterThan $rowsIdx -Because '$resolvedRows projects $rows and cannot be defined before it'
    $resolvedIdx | Should -BeLessThan $writeIndex -Because '$resolvedRows feeds inScopeRows, which is serialised'

    # And the definition must not be duplicated: a second copy after the write would reintroduce drift.
    ([regex]::Matches($before, '\$resolvedRows = @\(\$rows')).Count | Should -Be 1 -Because '$resolvedRows is defined exactly once, before the write'
  }

  It 'W06-19: pacing changes WHEN calls are made, not HOW MANY - the boundary is intact' {
    # 2026-12-11: 65 resolved identities = 130 requests issued back to back. The vendor rate-limits
    # inside one 60s window, and from about the 33rd identity every call returns HTTP 429. The
    # recorded body was {"error":{"code":"RATE_LIMITED","message":"Dhan rate limit exceeded",
    # "identityFailure":false,...}} which is dhan_api_client.js's mapping of a VENDOR 429.
    # BUT IPD's own limiter also guards the quote path (dhan_operational_controls.js:334), and
    # 66 requests exceeds both limits, so pacing must respect both - see W06-20.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    # pacing must exist and be parameterised
    $text | Should -Match '\$IdentitiesPerWindow' -Because 'the window size must be adjustable'
    $text | Should -Match '\$RateLimitMs' -Because 'the window length must be adjustable'
    $text | Should -Match 'Start-Sleep -Milliseconds' -Because 'pacing must actually wait'

    # ... and must be recordable in the evidence, so a package proves how it was obtained
    $text | Should -Match 'windows used=' -Because 'the run must state how many windows it consumed'
    $text | Should -Match 'DISABLED \(-IdentitiesPerWindow 0\)' -Because 'disabling pacing must be visible, never silent'

    # THE POINT: per-identity call count is unchanged. Pacing must not add a retry or a loop.
    $text | Should -Match 'boundary-respected.*\$callsMade -eq \(\$attemptedRows\.Count \* 2\)'
    $text | Should -Not -Match '\$retry' -Because 'a retry would raise the call count above 2 x resolved'
    $text | Should -Not -Match 'for \(\$attempt' -Because 'no attempt loop may be introduced around a call'
  }

  It 'W06-20: the vendor allowance this paces against is documented, not invented' {
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)
    # the 60 req / 60 s figure must be traceable to a repo record, not asserted from memory
    $text | Should -Match 'DHAN-D4-OWNER-DECISION-PROPOSAL-2026-11-23\.md:147'
    $text | Should -Match '60 requests / 60 s|60 req / 60s|60 requests per 60'
    # the default must sit BELOW the allowance, with margin
    $text | Should -Match '\[ValidateRange\(0, 1000\)\]\[int\]\$IdentitiesPerWindow = 20' -Because '20 identities = 40 vendor calls per 60s, 67% of the documented 60'
    # the parameter counts IDENTITIES (x2 calls), not calls - the units must stay stated
    $text | Should -Match 'counts RESOLVED IDENTITIES, not HTTP calls'
    # BOTH throttles must be named and located, because both sit on the quote path and either can
    # produce RATE_LIMITED. Asserting only one is how the first version of this got it wrong.
    $text | Should -Match 'Dhan rate limit exceeded' -Because 'the vendor 429 message must be named'
    $text | Should -Match 'dhan_api_client\.js:1146' -Because 'the vendor mapping must be located'
    $text | Should -Match 'dhan_operational_controls\.js:334' -Because 'IPD own limiter guards the quote path too'
    $text | Should -Match 'quote refresh failed' -Because 'IPD limiter refusal has its own message, not the vendor one'
    $text | Should -Not -Match 'does not sit on the quote path' -Because 'that claim was wrong and must not return'
  }

  It 'W06-21: a short identity population is BLOCKED, not FAIL - and the branch that says so is reachable' {
    # STL-04-W06-20261211T080941Z reported FAIL with identity-coverage-applicable the only failing
    # check, while the code comment twenty lines above it says exactly that this is BLOCKED:
    #   'Identity coverage short of the in-scope population is BLOCKED, not FAIL ... Reporting it as
    #    FAIL would blame the measurement.'
    # The gate read `if (-not $coverageApplicable -and $result -eq 'PASS')`. identity-coverage-
    # applicable is itself one of the checks, so a shortfall always made $allOk false, $result was
    # FAIL, and the condition `$result -eq 'PASS'` was never true. The downgrade was dead code.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    # the dead condition must be gone
    $text | Should -Not -Match "coverageApplicable -and \`$result -eq 'PASS'" -Because 'that form can never fire'
    # failures must be partitioned so the verdict can distinguish "only identity" from "the run broke"
    $text | Should -Match '\$nonCoverageFailures'
    $text | Should -Match "\`$c\.Id\) -ne 'identity-coverage-applicable'"
    # and the downgrade must require that nothing else failed
    $text | Should -Match "\`$nonCoverageFailures\.Count -eq 0"
    $text | Should -Match "\`$result = 'BLOCKED'"
  }

  It 'W06-22: the 1-of-65 shortfall names the actual holder and the operator step' {
    # The only unresolved holding is holding:DHAN_PORTFOLIO:0006, ASKAUTOLTD on BSE: the broker
    # reports it on NSE, BSE lists the scrip as 544022, so the symbol filter finds nothing and the
    # resolver refuses (AMBIGUOUS_LISTING / MULTIPLE_SECURITIES_SHARE_LISTING). That is a missing
    # governed declaration, not a resolver defect - recorded in
    # W06-1-OF-65-SYMBOL-VARIANT-CORRECTION-2026-12-10.md, which supplies the correction but NOT
    # the installation. The roster on the host is still the pre-correction one.
    $doc = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'docs/integration/W06-1-OF-65-SYMBOL-VARIANT-CORRECTION-2026-12-10.md'
    Test-Path -LiteralPath $doc | Should -Be $true -Because 'the diagnosis source must be in the tree'
    $text = [System.IO.File]::ReadAllText($doc)
    $text | Should -Match 'ASKAUTOLTD'
    $text | Should -Match '544022'
    $text | Should -Match 'symbolVariants'
    # the operator step must be present, because the code fix alone does not change the host
    $text | Should -Match 'w12-d6-install-accepted-roster\.ps1 -Execute'
    $text | Should -Match 'not yet corrected|not yet 65/65'
    # and the install script must carry the declaration the correction adds
    $install = [System.IO.File]::ReadAllText((Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'tools/windows/w12-d6-install-accepted-roster.ps1'))
    $install | Should -Match 'symbolVariants'
    $install | Should -Match 'ASKAUTOLTD'
  }

  It 'W06-23: the short-coverage detail names the listing map, not only the roster' {
    # The ASK BSE correction moves ONLY the listing map (composed 82e15193..., published d387bc81...).
    # On 2026-12-11 the host preflight reported all three candidate files UNCHANGED and
    # plan.wouldChange false - the corrected set was ALREADY installed with listing map
    # d387bc81..., yet W06 still resolved 64 of 65. rosterVersion was unchanged by that correction,
    # so a coverage detail that printed only rosterVersion sent the operator to re-install a roster
    # that was already correct. The listing map is the field that distinguishes the two states.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    $text | Should -Match '\$servedListingMapVersion' -Because 'the listing map version must be captured'
    $text | Should -Match "Properties\['listingMapVersion'\]" -Because 'it is read from the served identity sources'
    $text | Should -Match 'served listingMapVersion=' -Because 'it must appear in the coverage detail'
    $text | Should -Match 'listingMapVersion = \$servedListingMapVersion' -Because 'it must be serialised into the summary evidence'
    # the roster alone must no longer be the only identity fact reported
    $text | Should -Match 'listingMapVersion='
  }

  It 'W06-24: the package records which checkout SERVED identity resolution' {
    # 2026-12-11: four rounds were spent on install/restart/data hypotheses while the actual cause
    # was that port 8787 was served by server/executive-transport.ts launched from
    # C:\tmp\iips-irr-policy-pr295 - at resolver e98f5c42, one commit BEFORE the ASK symbolVariants
    # fix 5a2b254f - while the scripts and all evidence came from C:\tmp\iips-review-recovered.
    # Every identity fact and every file digest agreed; the CODE was simply not the code in hand.
    # Nothing in the packages recorded which tree was executing, so the mismatch could not be seen
    # from the evidence and had to be found by reading a process command line by hand.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    $text | Should -Match "Add-StlCheck -Id 'api-serving-tree'" -Because 'provenance must be in the package'
    $text | Should -Match 'Get-NetTCPConnection -State Listen -LocalPort \$apiProvenancePort' -Because 'the owner of the listening socket identifies the process'
    # the port must come from -ApiBaseUrl: a hardcoded 8787 inspects the wrong process as soon as
    # this step is pointed at a second API instance on another port.
    $text | Should -Match '\$apiProvenancePort = 8787' -Because 'default retained'
    $text | Should -Match "if \(\`$ApiBaseUrl -match ':\(\\\\d\+\)'\) \{ \`$apiProvenancePort" -Because 'derived from the base URL'
    $text | Should -Not -Match 'LocalPort 8787' -Because 'hardcoding the port must not return'
    $text | Should -Match 'Win32_Process' -Because 'the command line reveals the tree'
    $text | Should -Match 'frontend\\node_modules' -Because 'the loader path is what carries the checkout path'
    $text | Should -Match 'apiServingTree' -Because 'it must be serialised into w06-observation-summary.json'
    $text | Should -Match 'apiServingPid'

    # it must WARN on a mismatch with the checkout these scripts live in ...
    $text | Should -Match 'this is NOT the checkout these scripts live in'
    # ... but must never fail the run on it: reading a command line is best-effort and a permission
    # failure is not a measurement defect.
    $text | Should -Match "api-serving-tree' -Ok \`$true" -Because 'diagnostic only, never a verdict'
    $text | Should -Match 'unreadable: '
  }

  It 'W06-25: the SERVING API process is asked whether its transport is usable - the operator window is not the fact' {
    # 2026-12-10: the operator window carried all three IIPS_MARKET_DATA_* settings; the serving API
    # process was started without the token. Every quote came back NOT_CONFIGURED, every row was
    # published COVERAGE_UNKNOWN and the run returned PASS with FailedChecks {} - because the only
    # configuration check read THIS window's environment, which is a proxy for the process that
    # actually issues the calls, not the fact.
    #
    # The script now asks the serving process, once, over the documented read-only route
    # GET /api/dhan/health (credential-free, no request input, one loopback diagnostics read, no
    # quote) and blocks when that process cannot attempt or reach the transport.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    $text | Should -Match "Add-StlCheck -Id 'api-market-data-transport'" -Because 'the serving-process fact is a named check'
    $text | Should -Match "'/api/dhan/health'" -Because 'it is read from the documented credential-free route'
    $text | Should -Match 'Properties\[''connectionAttempted''\]' -Because 'attempted-vs-not distinguishes unconfigured from unreachable'
    $text | Should -Match 'Properties\[''transportReachable''\]' -Because 'reachability is IPD''s answer, not an inference'
    $text | Should -Match '\$apiMdOk = \(\$mdHealth\.Status -eq 200\) -and \$apiMdAttempted -and \$apiMdReachable' -Because 'only an attempted and reachable transport is Ok'

    # it must BLOCK rather than spend 2 calls per identity recording 65 known absences
    $text | Should -Match 'elseif \(-not \$apiMdOk\)' -Because 'the serving-process failure blocks the measurement'
    $text | Should -Match 'No quote or freshness call was issued and no observation was recorded for any row' -Because 'the blocked path states what it did not do'

    # disclosure: the health payload carries enumerations only - no credential, URL or token is read
    foreach ($forbidden in @('\$env:IIPS_MARKET_DATA_TRANSPORT_TOKEN', 'Bearer ', 'tokenValue')) {
      $text | Should -Not -Match ([regex]::Escape($forbidden)) -Because ('the health-derived detail never reads configuration material (' + $forbidden + ')')
    }
    $text | Should -Match 'api-dhan-health-response.json' -Because 'the response is captured verbatim as package evidence'

    # the pre-existing window-level check stays exactly as it was, fail-closed on names
    $text | Should -Match 'Add-StlCheck -Id ''market-data-config-names'' -Ok \(\$mdMissing\.Count -eq 0\)'
  }

  It 'W06-26: a throttled or unconfigured row records WHY, and the outcome mix is stated rather than implied' {
    # STL-04-W06-20261211T092952Z: 65/65 identities, 130/130 calls, boundary exact, PASS with
    # FailedChecks {} - and 37 of 65 rows published COVERAGE_UNKNOWN, 35 of them because the vendor
    # refused with RATE_LIMITED. Every check was materially true; what the package could not say was
    # how many positions produced data, because COVERAGE_UNKNOWN meant "throttled", "never cached"
    # and "transport not configured" at once (docs/integration/W06-RATE-LIMIT-AND-UNKNOWN-CONFLATION-2026-12-11.md).
    #
    # These assertions pin the recording fix and - just as importantly - pin that the VERDICT POLICY
    # did not move: an honest UNKNOWN still does not fail the run, and the call boundary is untouched.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    # per-row: the status and the published error code are recorded
    $text | Should -Match 'quoteStatus = -1' -Because 'every row initialises the recorded quote status'
    $text | Should -Match 'quoteErrorCode = ''''' -Because 'every row initialises the recorded error code'
    $text | Should -Match '\$entry\.quoteStatus = \$q\.Status' -Because 'the status actually returned is recorded on the row'
    $text | Should -Match "\$codeProp = \$errSrc\.PSObject\.Properties\['code'\]" -Because 'the error code is read from the response, not inferred from the status'
    $text | Should -Match "\$entry\.quoteErrorCode = \$quoteErrCode"
    $text | Should -Match ([regex]::Escape("' (' + `$quoteErrCode + ')'")) -Because 'the per-row check detail names the code, so a 429 is visible in checks.json'

    # the mix is stated in the package
    $text | Should -Match "Add-StlCheck -Id 'quote-outcome-counts'" -Because 'the outcome mix is a stated fact'
    $text | Should -Match 'coverageOutcomeCounts = \$outcomeCounts' -Because 'it is serialised into the summary'
    $text | Should -Match 'quoteOutcomeCounts = \$quoteErrorCounts'
    $text | Should -Match 'NOT a coverage ratio' -Because 'the counts must not be readable as coverage'

    # a transport that answered the pre-flight and then refused calls is a FAILURE, not an absence
    $text | Should -Match "Add-StlCheck -Id 'no-unconfigured-transport-rows'" -Because 'mid-run loss of transport configuration must fail, not publish as UNKNOWN'
    $text | Should -Match "\$notConfiguredRows = \[int\]\$quoteErrorCounts\['NOT_CONFIGURED'\]"

    # POLICY UNCHANGED: the quote boundary, the call count and the honest-UNKNOWN stance are untouched
    $text | Should -Match 'boundary-respected.*\$callsMade -eq \(\$attemptedRows\.Count \* 2\)'
    $text | Should -Not -Match '\$retry'
    $text | Should -Not -Match 'for \(\$attempt'
    # the per-row check remains a status/answer check, deliberately: changing it to a success check
    # would convert a vendor throttle into a failed measurement, which the owner's stance forbids.
    $text | Should -Match '\$q\.Status -ge 200 -and \$q\.Status -lt 600' -Because 'an answered call is still a recorded call, whatever the answer was'
  }

  It 'W06-27: a throttled run STOPS SPENDING the allowance instead of sending 37 rows to be refused' {
    # STL-04-W06-20261211T092952Z paced at 20 identities / 60000 ms - four windows, 149091 ms of
    # waiting - and the vendor STILL refused 35 of 65 rows: the first 28 contacts were served, the
    # 29th-65th were refused. So calendar-minute pacing cannot stay inside a per-run contact budget.
    # Worse, a refusal consumes the allowance it was refused on, so each refused call made the next
    # attempt harder: 130 calls spent to obtain 28 answers is 4.6 calls per answer.
    #
    # The fix is a pre-spend budget, not a retry: after -MaxRefusedQuotes consecutive refusals the
    # remaining identities are recorded with ZERO calls as NOT_ATTEMPTED_THROTTLED.
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $text = [System.IO.File]::ReadAllText($w06)

    $text | Should -Match '\[ValidateRange\(0, 1000\)\]\[int\]\$MaxRefusedQuotes = 3' -Because 'the budget is a parameter with a small default'
    $text | Should -Match '\$refusedConsecutive' -Because 'consecutive refusals are counted'
    $text | Should -Match '\$budgetSpent = \$true' -Because 'the budget must actually stop the run'
    $text | Should -Match 'NOT_ATTEMPTED_THROTTLED' -Because 'a skipped row is its own category, never COVERAGE_UNKNOWN'
    $text | Should -Match "Add-StlCheck -Id \('not-attempted-' \+ \$rowId\)" -Because 'each skipped row states zero calls were made'
    $text | Should -Match 'elseif \(\$q\.Status -eq 200\)' -Because 'a served quote resets the streak - only CONSECUTIVE refusals spend the budget'
    $text | Should -Match '\$refusedConsecutive = 0'

    # the boundary is now calls == 2 x ATTEMPTED, and the skipped rows are not attempted rows
    $text | Should -Match '\$attemptedRows = @\(\$resolvedRows \| Where-Object \{ \$_\.category -ne ''NOT_ATTEMPTED_THROTTLED'' \}\)'
    $text | Should -Match '\$callsMade -eq \(\$attemptedRows\.Count \* 2\)'
    $text | Should -Not -Match '\$callsMade -eq \(\$resolvedRows\.Count \* 2\)' -Because 'a skipped row must not be counted as two calls'

    # a refusal is never repeated and a row is never re-requested
    $text | Should -Not -Match '\$retry'
    $text | Should -Not -Match 'for \(\$attempt'
    $text | Should -Match 'No retry was performed and no row was re-requested'

    # the outcome is stated, and stating it is NOT a verdict
    $text | Should -Match "Add-StlCheck -Id 'throttle-outcome' -Ok \`$true" -Because 'a throttle is a measured outcome, not a failure'
    $text | Should -Match "Add-StlCheck -Id 'measurement-applicable' -Ok \`$true" -Because 'measurement coverage is stated, not turned into a verdict'
    $text | Should -Match 'measurementApplicable = \$measurementApplicable' -Because 'it is serialised into the summary'
    $text | Should -Match 'identitiesNotAttemptedThrottled = \$notAttemptedCount'
  }

  It 'W06-28: no hash literal in the W06 script repeats a key' {
    # 2026-12-11: the refusal-budget change added `measurementApplicable` to the summary hash a
    # second time (once in the applicability block, once beside the new counters). Windows
    # PowerShell rejects that at PARSE time - "Duplicate keys 'measurementApplicable' are not
    # allowed in hash literals" - so the run died before its first HTTP call. W06-1 would have
    # caught it on the host, but W06-1 is only run when Pester is run; the step itself is run
    # directly, so a parse-breaking edit reaches the operator. This makes the contract explicit.
    #
    # The check is structural, not textual: every `[pscustomobject]@{ ... }` body in the file is
    # isolated by brace matching, and its top-level assignment keys are compared case-insensitively
    # (PowerShell hash keys are case-insensitive, so `Foo =` and `foo =` collide too).
    $w06 = Join-Path $PSScriptRoot '04-w06-quote-freshness-measure.ps1'
    $lines = @(Get-Content -LiteralPath $w06)
    $text = $lines -join [Environment]::NewLine

    $offenders = New-Object System.Collections.Generic.List[string]
    $marker = '[pscustomobject]@{'
    $index = 0
    while ($true) {
      $at = $text.IndexOf($marker, $index, [System.StringComparison]::Ordinal)
      if ($at -lt 0) { break }
      $open = $at + $marker.Length - 1
      $depth = 0
      $end = -1
      for ($i = $open; $i -lt $text.Length; $i++) {
        if ($text[$i] -eq '{') { $depth++ }
        elseif ($text[$i] -eq '}') { $depth--; if ($depth -eq 0) { $end = $i; break } }
      }
      if ($end -lt 0) { break }
      $body = $text.Substring($open + 1, $end - $open - 1)
      $startLine = ($text.Substring(0, $at).Split([Environment]::NewLine)).Count
      # top-level keys only: an assignment whose line starts at 4+ spaces and is not nested deeper
      $keys = New-Object System.Collections.Generic.List[string]
      foreach ($bl in $body.Split([Environment]::NewLine)) {
        if ($bl -match '^\s{4,}([A-Za-z_][A-Za-z0-9_]*)\s*=') { $keys.Add($Matches[1].ToLowerInvariant()) }
      }
      foreach ($k in @($keys | Select-Object -Unique)) {
        $count = @($keys | Where-Object { $_ -eq $k }).Count
        if ($count -gt 1) { $offenders.Add('line ' + $startLine + ': ' + $k + ' x' + $count) }
      }
      $index = $end
    }

    $offenders.Count | Should -Be 0 -Because ('a repeated hash key is a PARSE error, so the script cannot run at all: ' + ($offenders -join '; '))
  }
}
