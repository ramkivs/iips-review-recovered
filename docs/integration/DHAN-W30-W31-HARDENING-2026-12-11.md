# Dhan W-30 / W-31 hardening — 2026-12-11

Synthetic implementation and review record; the market-data tests use local synthetic HTTP fixtures only. **No new live vendor requests were made as part of this implementation or verification.** This does not negate prior bounded live Dhan observations or accepted personal-use results; see [`DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md`](./DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md). W-28 remains blocked for the current measurement as recorded in `DHAN-W28-HARDENING-2026-12-11.md`; its blocker placeholder is unchanged.

## W-30 — Personal Portfolio sourced valuation

- Added an owner-scoped read-only `GET /api/user-portfolios/:portfolioId/valuation` extension to the existing user-portfolio transport. It reads the persisted portfolio once through the existing IPC `getPortfolio` boundary; it does not accept caller-supplied holdings, owner/tenant identity, credentials, prices, or revision selectors.
- The report's capture reference is the exact returned portfolio ID, revision, provenance digest, and commit timestamp. Missing/incomplete capture binding fails closed through W-13.
- The adapter first validates the captured revision reference and the W-13 row-count bound; malformed stored numeric facts or row identities fail closed before source reads. It requires a coherent stored D114 identity, an explicit resolved status, exact ISIN/series/securityId coherence, and an explicit NSE/BSE venue. Manual/unresolved identities and inactive holdings are never sent to W-29; no venue is guessed.
- Unique exact identities are read in one W-29 batch. W-13 `measurePositionValuation` is reused, so only a `GOOD` status with `eligibleForUse === true` can produce observed value. Quote/freshness timestamps must both be valid and refer to the same instant. Failed, ineligible, stale, unknown, missing, or incoherent evidence remains unvalued.
- Stored/current prices and stored market value remain distinct labelled revision facts. The browser adds a read-only sourced section and never writes a quote back into editable/manual fields. Partial totals and counts remain per currency; no cross-currency sum is fabricated.

## W-31 — existing watchlist quote path

- Kept the existing owner-scoped route, W-29 consumer, browser panel, membership, trigger, and qualification behavior; no second endpoint or market-data client was introduced.
- The browser correlates entries by the exact request tuple `(companyId, securityId, exchangeSegment)`, not array index. Duplicate identity results remain visibly unassociated rather than arbitrarily assigned. List identity/order version changes invalidate old state, and responses from superseded effects cannot overwrite the current view.
- Missing or unsupported venue no longer inherits the W-29 default. Such canonical D114 rows are represented as explicit unavailable/not-attempted without a provider request. Non-D114 identifiers remain malformed/unresolved without a provider request.

## Synthetic verification

- Focused W-28, W-30/W13, user-portfolio, and W-31 suites: **163 passed** across 12 files, including duplicate identity, missing/unsupported venue, reorder, and stale-response race fixtures.
- W-28 standalone synthetic runner: **21 passed, 0 failed**.
- `cd frontend && npm run typecheck` — passed (including broker-import pretypecheck).
- `cd frontend && npm run build` — passed; browser bundle security gate passed (4 files scanned). Vite emitted only the existing large-chunk advisory.
- `cd frontend && npm test` — passed: **3,922 passed, 1 skipped** across 265 files.
- `cd frontend && npx tsc -p tsconfig.investment-server.json --noEmit --pretty false` — remains blocked by two unrelated fixture typing errors in `g10JsFreeCoverage.test.ts` and `iidInvestmentCoverageTransport.test.ts`; no changes were made to those tests.
- The W-30 transport explicitly admits `GET` only for the valuation route; a synthetic `HEAD` request is rejected with 405 before portfolio read or quote dispatch.
- Windows-only checks remain unrun in this Linux environment.

No registry/transport defect was identified; no IPD changes are proposed.

## Amendment 2026-12-12 — W-30's read is now operator-initiated (`DUV-15`)

This record described the W-30 browser section as it was built on 2026-12-11. One behaviour has since
changed and is recorded here so the earlier description is not read as current.

**What changed.** `W30SourcedValuation` fetched the sourced valuation in a **mount effect**. The read
can dispatch vendor quote requests, so opening a portfolio spent market-data budget without the
operator asking. The owner decided on 2026-12-12 (`DUV-15`, increment plan §13.5) that the read must
be **operator-initiated**, matching the Increment 1 panel's `DUV-3` posture.

**What is unchanged.** The route (`GET /api/user-portfolios/:portfolioId/valuation`), the transport's
`GET`-only admission, the W-13 valuation itself, revision binding, the request-echo checks, the
per-observation source/timestamp/freshness reporting, and the supplied-report path used by the
Broker Import commit. The stored-vs-observed separation is untouched: nothing writes a quote back
into an editable field, and no cross-currency sum is fabricated.

**Post-import path is unaffected in substance.** `BrokerImportCommit` passes a `report` that the
parent fetched only after an independent, exact revision readback. That path never fetched from the
panel and still never does — pressed or not.

**Scope statement (`DUV-14`).** W-30 is the **post-import confirmation** surface. The daily
portfolio valuation is the Increment 1 screen at `/user-portfolios/:portfolioId`
(`POST /api/investment/valuation`). The two are kept distinct by decision; neither was retired or
merged. W-30 now states its scope on screen (`data-testid="w30-scope"`).

**Verification for this amendment.** `W30SourcedValuation.test.tsx` — 9 tests, including a
no-request-on-mount assertion, a negative control proving the harness observes a press, a
re-press-is-a-second-request assertion, a revision-change-withdraws-the-request assertion, and the
unchanged revision-binding refusals. Mutation checks: restoring the mount fetch fails 7 tests;
carrying the press across a revision change fails 1; removing the fetched-report binding check
fails 1. `BrokerImportCommit.test.tsx` and `PersonalPortfolio.test.tsx` (46 tests) pass unchanged.

**Still open.** `DUV-12`, `DUV-13`, `Q1`, `Q3`. W-30's route is still `GET` for a read that can
spend; `DUV-15` changed *when* it fires, not its verb, and that remains an open question recorded in
plan §13.7.

