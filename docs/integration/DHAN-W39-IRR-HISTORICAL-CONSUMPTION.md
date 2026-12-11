# DHAN W-39 — IRR historical-consumption implementation record

**Date:** 2026-12-11
**Scope:** IRR-side implementation and offline verification only, on the active Arena branch. No IPD runtime or dependency-pin change.

## Changes

- Both `POST /api/dhan/historical` and source-selected `POST /api/historical` now use the same validated historical projection. Required OHLCV values must be finite numeric values; missing values are not zero-filled. Empty results and zero volume remain valid. Candle timestamps, count consistency, requested inclusive range, and any returned range echoes are checked. Contradictory/malformed identity echoes fail closed; absent optional identity echoes are marked `UNKNOWN`, separate from the canonical identity supplied in the request.
- The projections retain the IPD daily freshness array, requested-window completeness, latest completed session, and publication assessment in a status/value wrapper. Missing or malformed fields are explicit `UNKNOWN`/`MALFORMED`. The separate D02 domain-freshness lookup remains separately represented, including lookup failure. `SNAPSHOT` is explicitly a historical display label, not evidence of quality, completeness, or execution/valuation eligibility. Recorded suppression is retained unchanged.
- Dhan adjustment is surfaced as `UNKNOWN_UNVERIFIED`; true, false, and missing per-candle adapter flags are not treated as a raw/adjusted-basis claim. The existing evidence schema remains v1 and its persisted-artifact validation remains unchanged. `buildHistoricalPriceEvidenceFromConsumption` and the new-record embedding helper fail closed for Dhan rather than creating a v1 RAW/ADJUSTED assertion. EquiCore’s supported RAW_UNADJUSTED evidence path remains intact.
- The Dhan API/UI offers daily (`1D`) history only and states that intraday is not implemented by the pinned adapter. The screen names the requested identity separately from whether IPD echoed it, displays assessment values, and discloses unknown adjustment basis.
- Source selection remains explicit. No source fallback or blending was added.

## Offline evidence and replay boundary

The tests use explicitly synthetic fixtures, including synthetic candle values and synthetic freshness/completeness/publication assessments. No owner-local Windows response bytes were present in this checkout or made available to this run. **Offline replay of the retained owner-local response through a running stack was not performed.** No Dhan request, credential, capture upload, restart, or authorization procedure was performed.

The synthetic fixtures are not the accepted INFY capture and do not reproduce its OHLCV bytes. The previously accepted personal checks (R1, short Thyrocare R2-V, and INFY three-day C10) were not reopened. The separate live-quote `RISK_TIME` check remains separate. This implementation does not establish completion of W-39, W-12, M3/M4, or provider-wide qualification.

## Verification

- Focused Vitest set: **9 files, 196 tests passed, 0 failed, 0 skipped**. It included the shared projection, both Dhan projection/boundary suites, Dhan transport, historical evidence, API, route registration, Dhan UI, and EquiCore historical UI.
- Frontend `npx tsc --noEmit`: **passed**.
- Focused strict server TypeScript check for the changed boundary, route, projection, and historical-evidence files/tests: **passed**.
- `npm run build`: **passed**, including TypeScript build, Vite production build, and browser-bundle security gate (4 files scanned). Vite emitted the existing large-chunk advisory.
- Broader `npx tsc -p tsconfig.investment-server.json --noEmit`: **not clean due to two unrelated existing investment coverage test typing errors** (`g10JsFreeCoverage.test.ts` missing `methodAvailability`; `iidInvestmentCoverageTransport.test.ts` missing required `availabilitySemantics`).
- Full `npm test -- --reporter=dot`: **timed out at the 300-second command limit before Vitest printed a summary**. Its output showed many individual tests passing and no reported failure before termination, but a full-suite pass/count is not claimed. Two tracked AC-X2 evidence JSON files were modified as test side effects and restored to their original contents.
- Dependency installation initially hit the sandbox’s codeload certificate verification error. `npm_config_strict_ssl=false npm install --ignore-scripts --no-audit --no-fund` succeeded for local verification; no dependency pin or lockfile change was retained.
