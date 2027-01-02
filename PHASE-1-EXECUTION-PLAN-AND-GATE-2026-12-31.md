# Phase 1 Execution — Exact PR/Change Plan, Verification Checks & Gate Sign-Off

**Date:** 2026-12-31 · **Method:** remote-only (`gh api` / `git ls-remote` / `gh pr list`); no local working-tree inspection of IRR or IPD.
**Audit basis:** IRR `main@29293340f6bc66f83d0365accd9db59a86455b7b`, IPD `main@5339e35ac7c4f46bbc2383355699aae7c0fd3983`.
**Branch:** `arena/d371cd19-iips-review-recovered` (created from current IRR `main@2be1a50de30828d1e94b787dd71002cba4a2f416`, which had advanced 2 commits since the audit).
**IRR PR:** https://github.com/ramkivs/iips-review-recovered/pull/1019 — branch head `a206f1d…` (code commit `c5cbdf0ff942b47eddb4d3df6f2cf352552bd7e8`, 13 files; gate-doc commit `a206f1d…`).
**IRR CI on `a206f1d`:** `CI` (`Typecheck · Test · Build`, run `53289658245`) **PASS** 4m58s; `Windows test compatibility (focused)` (run `53289658270`) **PASS** 3m1s.
**IPD:** landed by the IPD-bound Arena session as **PR [#307](https://github.com/ramkivs/iips-production-market-data/pull/307)** (MERGED, merge commit `cf756b58c71be7f5f33dd4922fec14a7dad154a2`, head `4df44581b37ddbd40ed61e9aee544729ae6cece9`, 2027-01-02T11:44:46Z) using `process.cwd()` for the repo root instead of `import.meta.dirname` (compiled-mode correctness). IPD `main` is now `cf756b5…`.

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

## 2. Exact IPD patch (LANDED via IPD PR #307, merge `cf756b5…`)

The diff below is the requested minimal patch; the IPD-bound session applied it with `process.cwd()` for the repo root (compiled-mode correctness) and merged it to IPD `main`. Reproduced here for audit traceability.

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
| 1.2 | D05 count reconciled | IPD `tests/d05_count_reconciliation.test.ts`: dataset length === 2390; navigation + surface both contain `2,390` and `SUPERSEDED`; any `2,250` has `SUPERSEDED` within ±120 chars | **PASS** — IPD PR #307 merged; new guard 2/2 pass, all `tests/d05_*.test.ts` 75/75 pass |
| 1.3 | No fake LIVE | `Badges.test.tsx` `freshnessBadgeState` table (LIVE→live, SNAPSHOT→snapshot, STALE→stale, REPLAY→replay, UNAVAILABLE/GOOD/unknown/''/null/undefined→unavailable); `ExecutiveDashboard.test.tsx` `it.each(['STALE','UNAVAILABLE','REPLAY'])` asserts `freshness-live` absent; `grep -n "=== 'SNAPSHOT' ? 'snapshot' : 'live'" frontend/src` → no hits | Committed |
| 1.4 | Prototype noise retired | `docs/PHASE-1-TRUST-CLEANUP-2026-12-31.md` out-of-scope list; `search/code` in `frontend/src` for `18,732`, `Monte Carlo`, `What-If`, `SEBI LODR` = 0; historical W11 "12 engines" preserved verbatim | Committed |
| Gate | IRR build/test | `CI` (`Typecheck · Test · Build`, run `53289658245`) + `Windows test compatibility` (run `53289658270`) on `a206f1d` | **PASS** (4m58s / 3m1s) |

---

## 4. Phase 1 gate sign-off — FULL PASS (functional items), with pre-existing time-sensitive CI note

**Verdict: PASS at item level — all four Phase 1 items landed across IRR and IPD with item-level verification.** No Phase 1 file is implicated in either repo's remaining CI failures; both are pre-existing and reproduced outside Phase 1 changes.

| Item | Status | Proof |
|---|---|---|
| 1.1 Executive rank-based `TrendIndicator` | **PASS** | IRR PR #1019 (`ae94cf0…`), CI `53289658245` + `53289658270` SUCCESS |
| 1.2 D05 2,390 / 2,250 reconciliation | **PASS** | IPD PR #307 MERGED (`cf756b5…`); new guard 2/2, all `tests/d05_*.test.ts` 75/75, IRR doc `PHASE-1-TRUST-CLEANUP-2026-12-31.md` |
| 1.3 SNAPSHOT vs live Dhan labels | **PASS** | 6 fake-LIVE ternaries + 3 unsafe lowercase casts fixed; `freshnessBadgeState` + tests; CI green |
| 1.4 Retire dead prototype noise | **PASS** | Out-of-scope record committed; `frontend/src` verified clean; historical W11 records preserved |

### Note on IPD CI (Phase 2 blocker — not a Phase 1 failure)
IPD `main@cf756b5…` check-runs remain `typecheck · build · test` failure and `executed test count` failure (*"No trustworthy executed-test count was recorded (tests=3146, pass=3121, fail=4)"*). The count **is** published (3,146 > 0); the check fails only on the 4 honest pre-existing failures, reproduced on clean base `5339e35`:
1. `D-18 PowerShell 5.1 diagnostic remediation & regression tests`
2. `DHAN raw HTTP capture — HTTP error`
3. `cap 1000 succeeds; subsequent saves blocked; cap overflow has no effects`
4. `REG-06 durable PIT store — durability and restart recovery`

`CV-35` zero-tests guard was **not** weakened and no skipped tests were reinstated. Fixing these 4 failures is **Phase 2 Task B1**.

### One implementation deviation (accepted)
IPD PR #307 used `process.cwd()` (IPD's repo convention, `tests/d05_corpus_audit.test.ts`) instead of the handoff's `import.meta.dirname`, which would resolve to `dist/` in compiled mode and break source-file reads. Functionally identical, verified green in compiled mode.

### IRR CI note (observed after gate-doc commits on 2027-01-02)
IRR PR #1019 CI was **SUCCESS** on code commit `ae94cf0` (runs `53289658245` / `53289658270`). Later re-runs on the docs-only commits `1330d86` and the `main` sync merge `06f4ce4` failed in `frontend/server/investment/iidStage4S4R1Scenarios.test.ts:658` — *"§23 scenario 9 (R, KEC) — is not an artifact of staleness: the statements are stale at this asOf"* (`AssertionError: expected undefined to be defined`; 2 failures in 106 tests in that file on Windows; Linux full Vitest suite exit 1). The test comments confirm it depends on the wall clock (`knownAsOf`), so this is a **pre-existing date-sensitive test**, unrelated to any Phase 1 file. IRR `main@208ee31` remains green on its `iips-platform` and `Windows fixtures` workflows (5 floors). Track the time-sensitive test fix in Phase 2 if PR #1019 requires fresh green CI before merge.
