<#
.SYNOPSIS
  W05 - fixture builders for W05-SCRIPTS.Tests.ps1.

.DESCRIPTION
  Dot-sourced by each BeforeAll that needs fixtures:
      . (Join-Path $PSScriptRoot 'W05-SCRIPTS.Fixtures.ps1')
  Pester 5 runs the test blocks outside the discovery scope, so functions defined at the
  top level of the .Tests.ps1 file are NOT visible at run time (host Pester 5.7.1 run
  2026-11-28: CommandNotFoundException in BeforeAll, R-5b Get-Command returned $null).
  Defining them here and dot-sourcing at execution time puts them in the run-phase scope -
  the same execution-time pattern the STL suite uses ("populated in BeforeAll").
  Synthetic stand-in values only; these tests never call a live transport host.
#>

# Fixture builders. Dot-sourced at execution time by each BeforeAll that uses them, so they
# resolve during the Pester run phase (host Pester 5.7.1 run 2026-11-28 repair).

function New-W05Step1FixtureItems {
  # The served 65-item shape (operator evidence 2026-11-19): 64 DHAN_PORTFOLIO items -
  # one populated flat 'securityIdentity.securityId' and 63 explicit `securityIdentity: null` -
  # plus one AIIL default-portfolio item. Synthetic stand-in values only.
  $items = @()
  $populatedRaw = [pscustomobject]@{
    symbol                           = 'FIXTURE-SYM-1'
    isin                             = 'FIXTURE-ISIN-1'
    exchange                         = 'NSE'
    quantity                         = 2.0
    'securityIdentity.securityId'    = 'ISIN:INE415A01038:EQ'
    'securityIdentity.isin'          = 'INE415A01038'
    'securityIdentity.series'        = 'EQ'
    'securityIdentity.isinAuthority' = 'NON_AUTHORITATIVE'
    portfolioRevision                = 1
  }
  $items += [pscustomobject]@{
    observationId  = 'holding:DHAN_PORTFOLIO:0001'
    portfolioId    = 'DHAN_PORTFOLIO'
    state          = 'UNMATCHED'
    reason         = 'ISIN_NOT_IN_ROSTER'
    upstreamStatus = 'RESOLVED'
    raw            = $populatedRaw
  }
  $index = 2
  while ($index -le 64) {
    $nullRaw = [pscustomobject]@{
    symbol            = ('FIXTURE-SYM-' + $index.ToString())
      isin              = $null
      exchange          = $null
      quantity          = 1.0
      securityIdentity  = $null
      portfolioRevision = 1
    }
    $items += [pscustomobject]@{
      observationId  = ('holding:DHAN_PORTFOLIO:' + $index.ToString().PadLeft(4, '0'))
      portfolioId    = 'DHAN_PORTFOLIO'
      state          = 'UNMATCHED'
      reason         = 'NO_IDENTIFIER_PROVIDED'
      upstreamStatus = $null
      raw            = $nullRaw
    }
    $index = $index + 1
  }
  $aiilRaw = [pscustomobject]@{
    symbol            = 'FIXTURE-AIIL-SYM'
    isin              = $null
    exchange          = $null
    quantity          = 1.0
    securityIdentity  = $null
    portfolioRevision = 1
  }
  $items += [pscustomobject]@{
    observationId  = 'holding:PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2:0001'
    portfolioId    = 'PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2'
    state          = 'UNMATCHED'
    reason         = 'NO_IDENTIFIER_PROVIDED'
    upstreamStatus = $null
    raw            = $aiilRaw
  }
  Write-Output -NoEnumerate $items
}

function New-W05Step1FixtureMap {
  # The operator-built category map: QUALIFIED for the one populated row (from the served
  # stored identity), MISSING_OR_UNRESOLVED for the 63 explicit-null rows. Never inferred.
  $map = @{}
  $map['holding:DHAN_PORTFOLIO:0001'] = 'QUALIFIED'
  $index = 2
  while ($index -le 64) {
    $map[('holding:DHAN_PORTFOLIO:' + $index.ToString().PadLeft(4, '0'))] = 'MISSING_OR_UNRESOLVED'
    $index = $index + 1
  }
  Write-Output $map
}

function New-W05Step4InvestmentReport {
  # InvestmentCoverageReport shape (coverage/investmentCoverage.ts): the investment route
  # contract, including the identity disclosure fields exactly as the report carries them.
  Write-Output ([pscustomobject]@{
    reportVersion            = 1
    asOf                     = '2026-09-15'
    generatedAt              = '2026-09-15T00:00:00.000Z'
    dataset                  = [pscustomobject]@{ datasetVersion = 'FIXTURE-DATASET'; datasetClass = 'OPERATOR_SUPPLIED'; issuers = 3 }
    availabilitySemantics    = 'EXISTENTIAL_ANNUAL_PERIOD'
    sectors                  = @()
    measuredSectors          = 0
    totalSectors             = 0
    outstandingSectors       = @()
    offVocabularyIssuers     = @()
    issuers                  = @([pscustomobject]@{ issuerId = 'FIXTURE-ISSUER-1'; state = 'COVERED'; identityDependency = $null; identityDependencyDetail = 'FIXTURE detail' })
    counts                   = [pscustomobject]@{ observed = 1; COVERED = 1; NO_FINANCIALS = 0; SECTOR_NOT_MEASURED = 0; ISSUED_DATA = 0 }
    issues                   = @()
    financialCoverage        = [pscustomobject]@{ datasetClass = 'OPERATOR_SUPPLIED'; measuredSectors = 0 }
    statusLine               = 'FIXTURE'
    notes                    = @()
    identitySourcesAvailable = $true
    identitySourceDetail     = $null
  })
}

function New-W05Step4IdentityReport {
  # IdentityCoverageReport shape (identity/coverage.ts): the identity route contract.
  Write-Output ([pscustomobject]@{
    reportVersion           = 1
    asOf                    = '2026-09-15'
    generatedAt             = '2026-09-15T00:00:00.000Z'
    identitySources         = [pscustomobject]@{ rosterVersion = 'FIXTURE-ROSTER'; listingMapVersion = 'FIXTURE-LISTING'; corporateActionTableVersion = 'FIXTURE-CA' }
    counts                  = [pscustomobject]@{ observed = 1; resolved = 1; unresolved = 0 }
    bySource                = [pscustomobject]@{ HOLDING = 1 }
    items                   = @([pscustomobject]@{ observationId = 'FIXTURE-OBS-1'; state = 'RESOLVED' })
    unresolved              = @()
    successorReconciliations = @()
    financialCoverage       = [pscustomobject]@{ datasetClass = 'OPERATOR_SUPPLIED'; measuredSectors = 0 }
    statusLine              = 'FIXTURE'
    notes                   = @()
  })
}

function New-W05Step4ErrorPayload {
  # The documented error shape (error, asOf, issues) shared by both endpoints.
  Write-Output ([pscustomobject]@{
    error = 'observation-sources-unavailable'
    asOf  = '2026-09-15'
    issues = @([pscustomobject]@{ code = 'OBSERVATION_SOURCE_UNAVAILABLE'; subject = 'holdings/broker-preview/watchlist'; detail = 'FIXTURE' })
  })
}
