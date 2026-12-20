# W11 standalone scope experiment — fictional annual data

## Current limitation and controlled result

`test_w11_standalone_scope_fixture.ts` extends the earlier W10 scope investigation through the actual `executePortfolioEngines` entry point. A fictional dataset contains standalone and consolidated annual statements with the same end date, but intentionally different profit. With a standalone request, current W11/W10 refuses the mixed dataset rather than selecting a standalone result. A **test-only** scoped copy selects the fictional standalone period, resolves ROA 1.5 and ROE 18, and reports all input lineage as standalone. The original dataset remains unchanged. Removing the standalone period refuses; removing standalone NIM also refuses rather than borrowing the consolidated metric. Four focused tests pass.

This is an **annual** fixture with the existing closing-balance test opt-in: it is not HDFC data, not the proposed quarterly method, not a source admission or production integration. The test prefilter does not establish as-of source dates, original-vs-restated versions, complete leaf lineage, actual identity or rights, and it is not safe to copy into production. It demonstrates how to test scope binding all the way through W11; the separate end-of-day fixture and provenance experiments are not integrated with this scope test.

## Engineering consequence

A governed quarterly implementation must select by issuer, statement scope, period type/end and as-of version before resolving both periods and metrics. Fix both the series selection **and** `QualificationContext.period`/`prior` lookups; the latter currently use issuer and end date without a scope/filing match. Add regression cases for same-end mixed scopes, pinned periods, missing required metrics, other issuers/sectors and same-scope revisions. Do not alter the frozen Banking engine or shared series selector merely to pass this fixture, and do not rely on source IDs or filing dates as proof of publication.

Run from `iips-platform`: `./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_w11_standalone_scope_fixture.ts` — **4/4** passed.
