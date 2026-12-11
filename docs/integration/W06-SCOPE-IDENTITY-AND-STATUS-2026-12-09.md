# W06 1/65 → scope, identity provenance, and status — host run of 2026-12-09

**Investigation and targeted correction. No host run, no capture, no identity-file write, no publish, no `-ThetaM`, no acceptance claim.**

| | |
|---|---|
| Run | `RUN-20261209-205348-07fa666b` |
| Host execution | `2026-12-09T20:53:48Z` |
| Executed checkout HEAD | `cdc00925e60f18fe8e151a9dc46291bef9e3fb0f` |
| Correction incorporated | `a8268c6c` (+ `edf79398` evidence) |
| W09 capture | revision 5, 65 holdings, `DHAN_PORTFOLIO` |
| W06 | PASS, **1 resolved / 65 in scope**, 2 data calls |
| W13 | PASS, 65 positions, **0 VALUED, 64 IDENTITY_UNRESOLVED** |
| W20 | BLOCKED / `THETA_M_UNESTABLISHED` |
| Route response supplied | `identities-route-response.json` (378,649 bytes, 66 items) |

---

## 1. Scope defect — why the response contained a 66th observation

**Cause.** `createHoldingsProvider` (`frontend/server/investment/sources.ts`) enumerates **every** portfolio:

```ts
const summaries = await port.listPortfolios({ scope });   // scope = {} → all portfolios
for (const summary of summaries) { …getPortfolio… }       // concatenates them all
```

The coverage route had **no portfolio parameter at all**: `handleCoverageRequest` parsed only `asOf`, and
`CoverageDependencies.observations` took a single `asOf` argument. W06 therefore requested
`GET /api/investment/coverage?asOf=2026-12-09` and was served the whole owner population.

**Observed consequence.** `counts.observed = 66` for a 65-holding capture:

| portfolioId | items |
|---|---|
| `DHAN_PORTFOLIO` | 65 (1 RESOLVED INFY + 64 `ISIN_NOT_IN_ROSTER`) |
| `PERSONAL-fa8ad7bc-…` | **1** (AIIL, `NO_IDENTIFIER_PROVIDED`, `active: false`, revision 2) |

W06 *did* filter client-side (`if ($itemPort -ne $PortfolioId) { $excludedCount++; continue }`), so its 65 rows
were correct — but the **served report said 66**, and `bySource.HOLDING.observed` described a population that was
not the one measured. Any consumer reading the served totals (W13 reads this same file) inherited the wrong
denominator.

**Fix.** An optional `portfolioId` query parameter, applied **at enumeration** rather than by post-filtering:

- `coverageEndpoint.ts` parses and validates `?portfolioId=`. Absent ⇒ all portfolios (unchanged default).
  Present-but-blank ⇒ **400 `invalid-portfolioId`** (a caller that tried to scope and silently got everything
  back has been given the wrong population). The scope is passed through to the source adapter.
- `sources.ts` `createHoldingsProvider(portfolioId?)` filters the summary list **before** reading any portfolio,
  so a scoped request never loads rows it discards. A requested portfolio the owner does not hold **throws**
  (→ bounded 503) instead of reporting a confident empty total for a typo.
- `coverage-transport.ts` passes the scope to holdings only; a watchlist entry belongs to no portfolio and stays
  its own source.
- `04-w06-quote-freshness-measure.ps1` now requests
  `…?asOf=<AsOf>&portfolioId=<PortfolioId>` and records `requestedScope` in the summary.

**Result:** a DHAN-scoped request returns 65 items, all `DHAN_PORTFOLIO`.

---

## 2. Identity dataset — the 3-issuer roster is not the authorised set

The route reported `issuerCount: 3`, `securityCount: 3`, `listingCount: 5`, `rosterLabel` "Merged from 3
operator-supplied identity source set(s): REL-1-INFOSYS-2026-11-06, WI7-CONSUMER-MARICO-2026-11-07,
WI8-INDUSTRIALS-KEC-2026-11-07". Those three evidence sets contain exactly:

| source set | issuers | listings |
|---|---|---|
| `REL-1-INFOSYS-2026-11-06` | 1 (`L85110KA1981PLC013115`) | 2 (`INFY` NSE, `500209` BSE) |
| `WI7-CONSUMER-MARICO-2026-11-07` | 1 (`L15140MH1988PLC049208`) | 2 (`MARICO` NSE, `531642` BSE) |
| `WI8-INDUSTRIALS-KEC-2026-11-07` | 1 (`L45200MH2005PLC152061`) | 1 (`KEC` NSE) |
| **total** | **3** | **5** |

Exactly the served counts. These are **single-issuer per-issue evidence fixtures**, merged with
`provision-identity.ts`. The 65 holdings largely do not correspond to them, hence 64 `ISIN_NOT_IN_ROSTER`.

### The authorised dataset is a different set — and it was not installed

`iips-platform/scripts/verify-w12-d6-install.ts` pins the accepted D6 installation:

```
issuers: 65   securities: 65   listings: 66   corporateActions: 0
cinKeyed: 64  equityIsinKeyed: 1
ASK: NSE IN:NSE:ASKAUTOLTD:EQ:EQUITY (seriesVariants ["B"]) + BSE IN:BSE:544022:B:EQUITY (2023-11-15)
```

Digest comparison, host-served vs the accepted D6 publication pins:

| file | served `…Version` | accepted D6 pin | match |
|---|---|---|---|
| `eligible-roster.json` | `sha256:e910728a1bfa1593880d0880c1cb27952cfd155efd61d3d365bbb6e750a60fa3` | `e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310` | **NO** |
| `listing-map.json` | `sha256:9635ecd1bef7638589cc188ae9aabcf9a3d40ffaaa0891da03b7049a71c4ae7c` | `7d2eb7323b3c75e3d3ecc4e70cb66cf8ef086c8f61a1af5b47a04bd6d70e92d0` | **NO** |
| `corporate-actions.json` | `sha256:0b1d3cbf…` | `1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a` | **NO** |

**All three differ.** The governed 65-issuer set required by the W12 record was not the installed set at the
time of this run. The provisioning path is:

```
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\w12-d6-install-accepted-roster.ps1
#   (default = preflight, writes nothing;  -Execute = publish;  -VerifyOnly = re-read and verify)
tsx iips-platform/scripts/verify-w12-d6-install.ts --identity-dir <dir> --expect-listing-count 66
```

with `w12-d6-diagnose-evidence.ps1` available to re-read the host evidence and compare the three files against
these pins. **None of this was run by Arena.**

---

## 3. Why W06 said PASS — and the correction

All pre-existing W06 checks are **execution** checks. `rows-recorded` is `rows > 0`; `boundary-respected` is
`calls == 2 × resolved`, which `0 = 0` and `2 = 2` both satisfy. Nothing compared resolved-in-scope against the
in-scope population, so 1/65 and 65/65 were indistinguishable at stage level.

**Added:** check `identity-coverage-applicable`

```
$coverageApplicable = ($inScopeRows -gt 0) -and ($resolvedInScope -eq $inScopeRows)
```

plus a `servedIdentityDataset` block in `w06-observation-summary.json` recording the served `rosterVersion`,
`rosterLabel`, `rosterDataClass`, `issuerCount`/`securityCount`/`listingCount`, the served `counts`, and
`requestedScope` — so the cause of a shortfall is **in the package**, not something to infer later.

A shortfall is **BLOCKED**, never PASS and not FAIL: the run itself was sound; the missing thing is an operator
act. The diagnostic names the served digest and the remediation.

**Simulated over the actual host response** (the real 66-item file, W06's row loop and metadata extraction
re-implemented exactly):

```
rows=65  resolved=1  excludedOutOfScope=1  dataCalls=2
served: rosterVersion=sha256:e910728a… issuers=3 securities=3 listings=5
identity-coverage-applicable = False  ->  result BLOCKED
shortfall: 64 in-scope rows did not resolve
```

The same run would now report **BLOCKED**, naming the 3-issuer set and the D6 remediation.

---

## 4. Changed files

| file | change |
|---|---|
| `iips-platform/src/investment/identity/coverageEndpoint.ts` | optional `?portfolioId=`; validated (blank ⇒ 400); passed to the observations provider |
| `frontend/server/investment/sources.ts` | `createHoldingsProvider(portfolioId?)` scopes at enumeration; unknown portfolio throws (503) |
| `frontend/server/investment/coverage-transport.ts` | threads the scope to holdings (not watchlist) |
| `tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1` | scoped request; `identity-coverage-applicable` check; `servedIdentityDataset`; shortfall ⇒ BLOCKED |
| `iips-platform/tests/investment/identity-endpoint.test.ts` | +5 portfolio-scope tests |
| `tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1` | +`W06-15` (scoped request), +`W06-16` (BLOCKED-not-PASS + served dataset) |

## 5. Test results

| suite | result |
|---|---|
| `iips-platform/tests/investment/identity-endpoint.test.ts` | **24/24** (19 pre-existing + 5 new) |
| `identity-endpoint` + `identity-sources` | **48/48** |
| `iips-platform/tests/investment/*` (2010 tests) | 1998 pass, **11 fail — all pre-existing** (verified identical with the change stashed: 11/2005) |
| `frontend/ server/investment/ + market-data/w06CoverageHandoff` | **682/682**, 49 files |
| `tsc -p tsconfig.investment-server.json` | clean for every touched file |
| Pester (`STL-SCRIPTS-W06.Tests.ps1`) | **NOT EXECUTED** — no PowerShell available. Patterns verified against source by .NET-regex simulation; both `.ps1` files verified brace/paren balanced and free of PS7-only syntax |

## 6. Remaining work and blockers

1. **Install the governed roster (owner act, on the host).** Run
   `w12-d6-install-accepted-roster.ps1 -Execute`, then `verify-w12-d6-install.ts` (expect 65/65/66/0), then
   `w12-d6-diagnose-evidence.ps1` to confirm the three files match the D6 pins.
2. **Re-run W06 → W13 on the existing revision-5 capture.** Expect `observed = 65`, `RESOLVED = 65`, 130 data
   calls, W06 PASS, ASK binding via `seriesVariantUsed: "B"`.
3. **Pester has not been run** on the two new tests; that is a host-only step.

**W20 remains BLOCKED / `THETA_M_UNESTABLISHED`.** This run's verified W13 outcome is 0 VALUED / 64
IDENTITY_UNRESOLVED. Even after the roster install, W20 needs threshold proposals from actual-data evidence with
explicit owner approval — nothing here advances that.

## 7. Appendix — not done

No host run; no capture; no identity-file write or `provision-identity`/D6 execution; no IPD modification; no
publish; no `-ThetaM`; no acceptance claim. The owner-bound exact capture was not read, requested or reproduced.
