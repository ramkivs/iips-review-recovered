# Phase 1 — Quick Wins & Trust Cleanup (2026-12-31)

**Scope:** day-to-day long-term investing only; no intraday functionality. **No new architecture, no refactoring.**

## 1. Executive trend arrow retired

`frontend/src/features/executive/ExecutiveDashboard.tsx` previously rendered
`<TrendIndicator direction={r.index < 3 ? 'up' : 'flat'} />`, deriving an "up" arrow from
ranking position instead of stored history. The `Trend` column and its `RankedRow` wrapper
are removed. No up/down/flat trend arrow is emitted from ranking position anywhere.

## 2. D05 identity count — 2,390 authoritative, 2,250 superseded

| Surface | Authoritative value | Note |
|---|---:|---|
| IPD `src/identity/d05_authenticated_universe_data.ts` | **2,390** | `D05_AUTHENTICATED_UNIVERSE_ENTITIES`, checksum `b555fd28…`, `AUTH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-ACT-2026-11-08-001` |
| IPD `frontend/src/features/security-master/SecurityMasterSurface.tsx` | **2,390** | rendered as "D05 Governed Authenticated Universe (2,390 entities)" |
| IPD `frontend/src/app/navigation.ts` | **2,390** | comment reconciled in Phase 1 |
| IRR `docs/integration/W12-DEP7-IRR-RECEIPT-2026-12-08.md` | **2,390** | "Universe stays 2,390; population stays 65" |

The earlier **2,250**-entity `d05_broad_universe_data.ts` (checksum `7f53540b…`) is
**SUPERSEDED** by the 2026-11-08 one-time replacement act. It is not a second active master.

**Do not conflate:** 2,390 identity-master entities ≠ certified engines (13) ≠ accepted holding
population (65) ≠ scored buy candidates.

## 3. SNAPSHOT vs live Dhan — no fake LIVE or connected claims

`frontend/src/components/ui/Badges.tsx` now exports `freshnessBadgeState(freshness)`, a
fail-closed mapper: **only** an explicit `LIVE` token produces a `LIVE` badge; `SNAPSHOT`,
`STALE`, `REPLAY`, `UNAVAILABLE`, vendor verdicts such as `GOOD`, and unknown/missing values
map to their own state or `UNAVAILABLE`. It replaces the
`freshness === 'SNAPSHOT' ? 'snapshot' : 'live'` ternary on Executive, Cross-Sector,
Portfolio, Decision Matrix, Evidence Explorer, CompanyHeader, AI Explanation, Dhan Quotes
and Dhan Historical.

- Executive / Cross-Sector / Portfolio / Decision Matrix / Evidence / Screener / Replay /
  Engine Registry / Sector Intelligence: certified **SNAPSHOT** over the frozen v1.1
  replay baseline and CSIP — never a live market feed.
- Dhan (`DhanFreshnessStatus.tsx`): IPD is the freshness authority; its `GOOD` maps to IRR
  `SNAPSHOT`; **this surface never shows `LIVE`**. D01/D02 cache/refresh evidence absent is
  disclosed as such.
- `DhanConnectionStatus.tsx`: operator-initiated verify; `VERIFIED_LOCAL_ONLY` is local
  vault readiness, **not** authenticated vendor connectivity.
- `Watchlists.tsx`: score-change deltas compare against persisted baseline, not a live feed;
  frozen-baseline deltas are legitimately zero and disclosed.
- `DhanQuotes.tsx` / `api/watchlistQuotes.ts`: exact canonical identity required, missing
  price is `UNAVAILABLE`, never zero.

## 4. Retired prototype-parity noise

The following mockup/prototype items are **out of scope, not implemented, do not build**:
18,732-company US universe, US tickers, EST market hours, D15, Management-ESG,
Scenario / What-If / Monte Carlo, SEBI LODR workflow parity, "100%" claims, and the
"12 engines" label for the current registry. Current authoritative facts: **13 certified
sector engines** (`iips-platform/src/integration/EngineRegistry.ts`), **13 canonical Indian
sectors**, **2,390 D05 authenticated identities**, **NSE/BSE cash equity + ISIN/CIN/MCA
locale**, fail-closed on missing evidence. Historical "12 engines" wording in W11 records
and Gate Rev 21 regression tests refers to the pre-D42 deferred cohort and is preserved
verbatim — it is not a current product claim.

`SEBI LODR` occurrences in `docs/integration/` are regulatory source/rights references for
real issuer filings, not a prototype feature, and stay intact.

## Verification (Phase 1 gate checks)

- IRR `npm test` / `iips-platform` CI green on this branch with existing floors
  (40/40 unit, 37/37 integration, 2500/2499 investment, 934/934 regression).
- `ExecutiveDashboard.test.tsx`: no rank-derived `Trend` column; STALE/UNAVAILABLE/REPLAY
  provenance never renders `freshness-live`.
- `Badges.test.tsx`: `freshnessBadgeState` fail-closed table.
- IPD `tests/d05_count_reconciliation.test.ts`: dataset 2,390, navigation and
  SecurityMasterSurface both 2,390, earlier 2,250 marked superseded.
