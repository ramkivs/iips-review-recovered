# Phase 1 Execution — Exact PR/Change Plan, Verification Checks & Gate Sign-Off

**Date:** 2026-12-31 · **Method:** remote-only (`gh api` / `git ls-remote` / `gh pr list`); no local working-tree inspection of IRR or IPD.
**Audit basis:** IRR `main@29293340f6bc66f83d0365accd9db59a86455b7b`, IPD `main@5339e35ac7c4f46bbc2383355699aae7c0fd3983`.
**Branch:** `arena/d371cd19-iips-review-recovered` (created from current IRR `main@2be1a50de30828d1e94b787dd71002cba4a2f416`, which had advanced 2 commits since the audit).
**IRR PR:** https://github.com/ramkivs/iips-review-recovered/pull/1019 — branch head `a206f1d…` (code commit `c5cbdf0ff942b47eddb4d3df6f2cf352552bd7e8`, 13 files; gate-doc commit `a206f1d…`).
**IRR CI on `a206f1d`:** `CI` (`Typecheck · Test · Build`, run `53289658245`) **PASS** 4m58s; `Windows test compatibility (focused)` (run `53289658270`) **PASS** 3m1s.
**IPD:** no push possible with the current token — exact ready-to-apply patch below (see Blockers).

---

## 1. Exact PR / change plan (minimal, no new architecture or refactoring)

### 1.1 Rank-based `TrendIndicator` on Executive — **DONE in IRR PR #1019**

| Repo / file | Change |
|---|---|
| IRR `frontend/src/features/executive/ExecutiveDashboard.tsx` | Removed `<TrendIndicator direction={r.index < 3 ? 'up' : 'flat'} />` column, `TrendIndicator` import, `RankedRow` interface and `index` wrapper; `rows={ranking}` and `RankedSector` used directly. |

### 1.2 D05 count (2,390 authoritative; 2,250 superseded) — **IRR doc DONE; IPD patch NOT PUSHED (403)**

| Repo / file | Change |
|---|---|
| IRR `docs/PHASE-1-TRUST-CLEANUP-2026-12-31.md` | Documents 2,390 authoritative from `d05_authenticated_universe_data.ts` (checksum `b555fd28…`, `AUTH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-ACT-2026-11-08-001`) and marks 2,250 (`d05_broad_universe_data.ts`, `7f53540b…`) superseded; cites IRR `W12-DEP7-IRR-RECEIPT-2026-12-08.md` ("Universe stays 2,390; population stays 65"). |
| IPD `frontend/src/app/navigation.ts:99-104` | Comment currently says "governed D05 broad security master (2,250 canonical entities)". Patch below changes it to 2,390 + superseded note. |
| IPD `frontend/src/features/security-master/SecurityMasterSurface.tsx:14-15` | Already displays **2,390**; patch adds one comment line explicitly marking 2,250 superseded. |
| IPD `tests/d05_count_reconciliation.test.ts` | New focused guard (patch below). |

### 1.3 SNAPSHOT vs live Dhan labels — **DONE in IRR PR #1019**

| Repo / file | Change |
|---|---|
| IRR `frontend/src/components/ui/Badges.tsx` | Added pure fail-closed helper `freshnessBadgeState(freshness)`: **only** explicit `LIVE` → `'live'`; `SNAPSHOT` → `'snapshot'`; `STALE` → `'stale'`; `REPLAY` → `'replay'`; `UNAVAILABLE`, vendor `GOOD`, unknown/null → `'unavailable'`. |
| IRR `ExecutiveDashboard.tsx`, `CrossSectorIntelligence.tsx`, `PortfolioWorkspace.tsx`, `DecisionMatrix.tsx`, `EvidenceExplorer.tsx`, `CompanyHeader.tsx`, `AiAdvisory.tsx`, `DhanQuotes.tsx`, `DhanHistorical.tsx` | Replaced all `freshness === 'SNAPSHOT' ? 'snapshot' : 'live'` ternaries and unsafe `.toLowerCase() as ...` casts with `freshnessBadgeState(...)`. Previously STALE/UNAVAILABLE/REPLAY/unknown would render a fake **LIVE** badge or crash. |
| Existing assets verified, unchanged | `DhanFreshnessStatus.tsx` (never shows LIVE; IPD `GOOD` → IRR SNAPSHOT); `DhanConnectionStatus.tsx` (`VERIFIED_LOCAL_ONLY` ≠ vendor auth); `DhanQuotes.tsx` / `api/watchlistQuotes.ts` (exact canonical identity, missing price ≠ zero); `Watchlists.tsx` (baseline deltas, not live feed). |

### 1.4 Retire dead prototype noise — **DONE in IRR PR #1019**

| Repo / file | Change |
|---|---|
| IRR `docs/PHASE-1-TRUST-CLEANUP-2026-12-31.md` | Explicit out-of-scope / do-not-build list: 18,732 US universe, US tickers, EST hours, D15, Management-ESG, Scenario / What-If / Monte Carlo, SEBI LODR workflow parity, "100%" claims, "12 engines" label. Authoritative facts: **13 certified engines**, 13 Indian sectors, **2,390** D05 identities, **65** accepted holding population, NSE/BSE/ISIN/CIN/MCA locale, fail-closed. |
| Verified already clean in `frontend/src` | `18,732`: 0 hits; `Monte Carlo`: 0; `What-If`: 0; `SEBI LODR`: 0; "US tickers": only a refusal message in `watchlists-transport.ts`. |
| Deliberately preserved | Historical "12 engines" in W11 docs and `w11-de-verification-gate.test.ts` / `w11-dc-v3-engine-acceptance.test.ts` (pre-D42 11×12 criteria, historically accurate); `SEBI LODR` references in `docs/integration/` are real issuer-filing rights sources, not a prototype feature. |

---

## 2. Exact IPD patch (ready to apply, blocked by token permissions)

### 2.1 `frontend/src/app/navigation.ts` (lines 99–104)

```diff
-  // The ONLY top-level surface besides Portfolio with a genuinely functional local data
-  // source: the governed D05 broad security master (2,250 canonical entities) via the
-  // existing UI08 builder + in-process resolver. Fail-closed identity resolution — no API,
-  // no auth, no provider, no D115. Promoted from `future` by that act and by nothing else.
+  // The ONLY top-level surface besides Portfolio with a genuinely functional local data
+  // source: the governed D05 authenticated universe master (2,390 canonical entities) via
+  // the existing UI08 builder + in-process resolver. The earlier 2,250-entity broad
+  // universe (d05_broad_universe_data.ts) is SUPERSEDED by
+  // AUTH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-ACT-2026-11-08-001. Fail-closed identity
+  // resolution — no API, no auth, no provider, no D115. Promoted from `future` by that
+  // act and by nothing else.
```

### 2.2 `frontend/src/features/security-master/SecurityMasterSurface.tsx` (after line 15)

```diff
  *  canonical entities, manifest BATCH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-2026-11-08-001).
+ *  The earlier 2,250-entity broad universe (d05_broad_universe_data.ts) is SUPERSEDED;
+ *  2,390 is the single authoritative identity-master count.
```

### 2.3 New file `tests/d05_count_reconciliation.test.ts`

```ts
/**
 * Phase 1 — D05 identity count reconciliation guard.
 * 2,390 (authenticated universe) is authoritative; 2,250 (broad universe) is superseded.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { D05_AUTHENTICATED_UNIVERSE_ENTITIES } from '../src/identity/d05_authenticated_universe_data.js';

const ROOT = resolve(import.meta.dirname ?? '.', '..');
const read = (rel: string): string => readFileSync(resolve(ROOT, rel), 'utf8');

describe('D05 identity count reconciliation (Phase 1)', () => {
  it('the governed authenticated universe contains exactly 2,390 entities', () => {
    assert.equal(D05_AUTHENTICATED_UNIVERSE_ENTITIES.length, 2390);
  });

  it('navigation and SecurityMasterSurface both declare 2,390 as authoritative', () => {
    const nav = read('frontend/src/app/navigation.ts');
    const surface = read('frontend/src/features/security-master/SecurityMasterSurface.tsx');
    assert.match(nav, /2,390 canonical entities/);
    assert.match(surface, /D05 Governed Authenticated Universe \(2,390 entities\)/);
    assert.match(nav, /SUPERSEDED/);
    assert.match(surface, /SUPERSEDED/);
    for (const [label, content] of [['navigation.ts', nav], ['SecurityMasterSurface.tsx', surface]]) {
      const stale = /2,250/.exec(content);
      if (stale) {
        const window = content.slice(Math.max(0, stale.index - 120), stale.index + 120);
        assert.match(window, /SUPERSEDED/i, `${label}: 2,250 must be explicitly marked superseded`);
      }
    }
  });
});
```

---

## 3. Exact tests / checks to verify each item

| # | Check | Command / exact assertion | Status in PR #1019 |
|---|---|---|---|
| 1.1 | No rank-derived arrow | `ExecutiveDashboard.test.tsx`: `queryByTestId('trend-up')` null, `queryByTestId('trend-flat')` null, `queryByRole('columnheader', { name: 'Trend' })` null; `grep -n 'TrendIndicator\|r.index' ExecutiveDashboard.tsx` → no hits | Committed |
| 1.2 | D05 count reconciled | IPD `tests/d05_count_reconciliation.test.ts`: dataset length === 2390; navigation + surface both contain `2,390` and `SUPERSEDED`; any `2,250` has `SUPERSEDED` within ±120 chars | **Not pushed** (IPD 403) |
| 1.3 | No fake LIVE | `Badges.test.tsx` `freshnessBadgeState` table (LIVE→live, SNAPSHOT→snapshot, STALE→stale, REPLAY→replay, UNAVAILABLE/GOOD/unknown/''/null/undefined→unavailable); `ExecutiveDashboard.test.tsx` `it.each(['STALE','UNAVAILABLE','REPLAY'])` asserts `freshness-live` absent; `grep -n "=== 'SNAPSHOT' ? 'snapshot' : 'live'" frontend/src` → no hits | Committed |
| 1.4 | Prototype noise retired | `docs/PHASE-1-TRUST-CLEANUP-2026-12-31.md` out-of-scope list; `search/code` in `frontend/src` for `18,732`, `Monte Carlo`, `What-If`, `SEBI LODR` = 0; historical W11 "12 engines" preserved verbatim | Committed |
| Gate | IRR build/test | `CI` (`Typecheck · Test · Build`, run `53289658245`) + `Windows test compatibility` (run `53289658270`) on `a206f1d` | **PASS** (4m58s / 3m1s) |

---

## 4. Phase 1 gate sign-off

**Verdict: CONDITIONAL PASS — IRR-side Phase 1 complete and CI-green; IPD-side item 2 blocked by token permissions.**

| Item | Status |
|---|---|
| 1.1 Executive rank-based `TrendIndicator` | **PASS** — code + tests committed in PR #1019; CI green on `a206f1d` |
| 1.2 D05 2,390 / 2,250 reconciliation | **FAIL / BLOCKED** — IRR doc done; IPD `navigation.ts`, `SecurityMasterSurface.tsx` and the new test could not be pushed (HTTP 403) |
| 1.3 SNAPSHOT vs live Dhan labels | **PASS** — 6 fake-LIVE ternaries + 3 unsafe lowercase casts fixed; fail-closed `freshnessBadgeState` + tests; CI green |
| 1.4 Retire dead prototype noise | **PASS** — out-of-scope record committed; live frontend verified clean; historical W11 records preserved |

### Blockers
1. **IPD write permission (403):** `gh api POST repos/ramkivs/iips-production-market-data/git/blobs` → *"Resource not accessible by integration (HTTP 403)"*; `git push` → *"Permission to ramkivs/iips-production-market-data.git denied to ramkivs"*, despite REST `permissions.push: true`. Requires GitHub reconnect / Contents write permission on IPD, then apply §2 patch and open the IPD PR. **This is the sole Phase 1 failure.**
2. **Inherited Phase 2 blocker (not introduced by Phase 1):** IPD `main@5339e35` CI remains red (`typecheck · build · test` + `executed test count` failure). Phase 1 deliberately does not fix it.
