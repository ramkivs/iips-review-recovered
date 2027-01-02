# Handoff — Arena session bound to IPD (`ramkivs/iips-production-market-data`)

**Date:** 2026-12-31 · **Repo:** `ramkivs/iips-production-market-data` @ `main@5339e35ac7c4f46bbc2383355699aae7c0fd3983` · **Mode:** remote-only (`gh api` / `git ls-remote` / `gh pr list`; no local working-tree inspection of IRR or IPD)

## Status update (2027-01-02) — Task A COMPLETE ✅

The IPD-bound session landed Task A as **PR [#307](https://github.com/ramkivs/iips-production-market-data/pull/307)** — **MERGED**, merge commit `cf756b58c71be7f5f33dd4922fec14a7dad154a2`, head `4df44581b37ddbd40ed61e9aee544729ae6cece9`; IPD `main` is now `cf756b5…`. New guard 2/2, all `tests/d05_*.test.ts` 75/75 pass; `process.cwd()` root convention adopted for compiled-mode correctness. **IRR PR #1019 Phase 1 gate is now FULL PASS.** Task B below remains for Phase 2.

## Original handoff context

The IRR-bound session (`arena/d371cd19-iips-review-recovered`, PR [#1019](https://github.com/ramkivs/iips-review-recovered/pull/1019)) completed Phase 1 items 1.1, 1.3 and 1.4 with green CI, but **could not write to IPD**: `gh api POST repos/ramkivs/iips-production-market-data/git/blobs` → *"Resource not accessible by integration (HTTP 403)"* and `git push` → *"Permission to ramkivs/iips-production-market-data.git denied to ramkivs"*, even though REST `permissions.push: true`.

## Task A — Phase 1 item 1.2 (REQUIRED to close Phase 1 gate)

**Goal:** one authoritative D05 identity-master count (**2,390**); mark **2,250** superseded across navigation, Security Master surface, and a test guard.

### Exact facts (remote-verified)
- `src/identity/d05_authenticated_universe_data.ts`: `D05_AUTHENTICATED_UNIVERSE_ENTITIES` = **2,390** canonical entities, checksum `b555fd28…`, act `AUTH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-ACT-2026-11-08-001`.
- `frontend/src/features/security-master/SecurityMasterSurface.tsx:14-15,59,179`: already **2,390** (`D05 Governed Authenticated Universe (2,390 entities)`).
- `frontend/src/app/navigation.ts:99-104`: comment still says **2,250** ("governed D05 broad security master"), from superseded `src/identity/d05_broad_universe_data.ts` (checksum `7f53540b…`).
- IRR `docs/integration/W12-DEP7-IRR-RECEIPT-2026-12-08.md:72,126`: "Universe stays 2,390; population stays 65". IRR Phase-1 doc `docs/PHASE-1-TRUST-CLEANUP-2026-12-31.md` already records 2,390 authoritative / 2,250 superseded.

### Exact minimal patch (3 files, no refactoring)

**1. `frontend/src/app/navigation.ts` (lines 99–104)**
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

**2. `frontend/src/features/security-master/SecurityMasterSurface.tsx` (after line 15)**
```diff
  *  canonical entities, manifest BATCH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-2026-11-08-001).
+ *  The earlier 2,250-entity broad universe (d05_broad_universe_data.ts) is SUPERSEDED;
+ *  2,390 is the single authoritative identity-master count.
```

**3. New file `tests/d05_count_reconciliation.test.ts`** (matches IPD's `node:test` + `node:assert/strict` style; add only, do not alter existing suites)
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

### Done criteria for Task A
- New branch off IPD `main@5339e35…` (suggested name `arena/d371cd19-iips-review-recovered` or your session's branch), PR to IPD `main`.
- `npm test` executes the new test with a trustworthy non-zero `# tests` count and `# fail = 0`; `tests/d05_*.test.ts` remain green.
- Report the PR number, head SHA, and check-run conclusions back to the IRR session; IRR PR #1019 can then be merged and Phase 1 gate marked full PASS.

**Important:** IPD `main` CI is already red (see Task B). Do **not** weaken `CV-35` zero-tests-is-a-failure or `executed test count` to make your PR green; record the pre-existing failure honestly and land Task A as a minimal scoped PR.

## Task B — Phase 2 hard blockers (NEXT phase; now the active work)

1. **Restore IPD CI to green with a published executed-test count.**
   - Current: `main@cf756b5…` check-runs `typecheck · build · test` **failure** and `executed test count` **failure** (*"No trustworthy executed-test count was recorded (tests=3146, pass=3121, fail=4)"*), since 2026-12-20 (run `50649002372`). Failing steps: `Test (guarded — zero tests is a failure)` and `Publish executed test count`. Last green `1bf9799` (run `50461247093`, 2026-12-19). The 4 genuine failures (reproduced on clean base `5339e35`, unrelated to PR #307):
     1. `D-18 PowerShell 5.1 diagnostic remediation & regression tests`
     2. `DHAN raw HTTP capture — HTTP error`
     3. `cap 1000 succeeds; subsequent saves blocked; cap overflow has no effects`
     4. `REG-06 durable PIT store — durability and restart recovery`
   - Mechanism: `.github/workflows/ci.yml:61-70,85-112` → `npm test` (`node scripts/run-tests.mjs`) writes `test-output.log`; publish step parses `# tests`, `# pass`, `# fail` and creates the `executed test count` check run only when `tests > 0` and `fail === '0'`.
   - Done: latest IPD `main` head shows both check-runs **SUCCESS** with `N tests executed — N passed, 0 failed` (N > 0), guard intact, no skipped tests reinstated.
2. **Supply the live-qualified daily-close source for IRR's valuation adapter.**
   - Relevant IPD areas: `src/providers/dhan/dhan_historical_adapter.ts`, `dhan_historical_freshness.ts`, `dhan_historical_provenance.ts`, `dhan_calendar_digest.ts`, `dhan_local_daemon.ts`, `dhan_provider_state.ts`, `src/quality/trading_calendar.ts`.
   - IRR consumer side (owned by IRR session): `frontend/server/user-portfolio/closeReferenceValuation.ts` (`CloseReferenceSnapshotAdapter`, currently "no source adapter enabled"), `frontend/server/investment/portfolioValuationView.ts` (hardcoded `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED`).
3. **Evidence floors W06 / E-06.**
   - `docs/integration/IIPS-W06-AGI-QUOTE-OBSERVATION-EVIDENCE-2026-11-25.md`: W06 **IN PROGRESS — NOT COMPLETE, NOT ACCEPTED** (one operator-transcribed AGI quote; freshness `UNAVAILABLE` / not session-qualified).
   - IRR `docs/integration/W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md`: **0 of 32** accepted real-issuer observations.
   - `docs/integration/IIPS-CURRENT-PORTFOLIO-EXECUTION-ROADMAP.md` governs W03–W06 and GD-1–GD-7.

## IPD scope guardrails (from the audit)

- Strictly **long-term** investing (research, buy/sell/hold, portfolio tracking, conviction/risk). No intraday streams, intervals, or order placement (intraday interval qualification was withdrawn from W-17 scope).
- No fake LIVE / connected claims: `dhan_provider_state.ts` (8 fail-closed states), `dhan_local_daemon.ts` (loopback-only, production refused, `IIPS_MARKET_DATA_TRANSPORT_TOKEN`), SecretRef-only credentials (`dhan_config.ts`).
- IPD `frontend/src/app/navigation.ts`: only Portfolio and Security Master are `implemented`; Executive is `partial` (offline Unavailable, fail-closed). Do not claim otherwise.

## Reference artifacts in IRR workspace / preview port 8000

- `LONG-TERM-INVESTMENT-AUDIT-2026-12-31.md`, `LONG-TERM-ACTION-PLAN-2026-12-31.md`, `PHASE-1-EXECUTION-PLAN-AND-GATE-2026-12-31.md` (§2 has the identical patch), `HANDOFF-IRR-ARENA-SESSION-2026-12-31.md`.
