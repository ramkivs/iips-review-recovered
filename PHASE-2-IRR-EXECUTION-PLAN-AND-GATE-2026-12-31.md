# Phase 2 — IRR execution plan and gate (2026-12-31; remotely verified 2027-01-02)

**Scope: IRR only** (`ramkivs/iips-review-recovered`). No IPD writes are proposed here; IPD
preconditions are named as gates, owned by the IPD session's Task B. Minimal changes only:
no new architecture, no unrequested refactoring, no policy changes.

**Companion records:** `PHASE-1-EXECUTION-PLAN-AND-GATE-2026-12-31.md` (Phase 1 FULL PASS,
functional items),
`docs/design/AFTER-HOURS-CLOSE-REFERENCE-DECISION.md` (close-reference source decision),
`docs/integration/W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md` (E-06 floors).

---

## 0. Verified remote baseline (2027-01-02, `gh api` / compare / check-runs)

| Reference | Value |
|---|---|
| IRR `main` | `208ee310ba7595cbe5bf711e87ff897b7a05afeb` (merge of PR #1018, "Variant B"; parents `2be1a50…` + `4a2c57d…`; Variant B commit `03c9039`, 2027-01-02T11:08:01Z) |
| IRR PR #1019 (Phase 1) | OPEN, MERGEABLE, head `a93a7d7…` on `arena/d371cd19-iips-review-recovered`; both checks FAILURE on the synced tree (runs `53296645955` CI, `53296645950` Windows focused) — see Item 1 |
| IPD `main` | `cf756b58c71be7f5f33dd4922fec14a7dad154a2` (PR #307 merged 2027-01-02T11:44:46Z); CI **RED**: `executed test count` failure ("no trustworthy test count", `tests=3146, pass=3121, fail=4`) and `typecheck · build · test` failure — see Item 3 precondition |
| IRR IPD pins today (`frontend/package.json:43-45`) | `iips-broker-import` `12a3d625…` (2026-11-19), `iips-np04-governed-persistence` `2e11fa3…` (2026-10-02), `iips-production-market-data` `af45c8d…` (2026-12-16, PR #302) |
| Pin lag `af45c8d…` → IPD `main@cf756b5…` | 10 commits, 27 files — **not** contract-neutral (touches `src/persistence/*`, `src/ipc/entrypoint.ts`, migration `010_holding_isin.ts`, `dhan_local_daemon.ts`); unlike the docs-only DEP-8 advance |
| E-06 | **0 of 32 accepted**, gate `PA-W11-VER-01` NOT ENTERED (see Item 3b) |

Baseline discipline for every Phase 2 PR: branch from then-current `main` (≥ `208ee31…`).
No work is based on the stale `41b7775…` Phase 1 branch point.

---

## Item 1 — Isolate the `iidStage4S4R1Scenarios.test.ts:658` failure (2/106)

### 1.1 Root cause (proved remotely; supersedes the earlier "date-sensitive" shorthand)

The failure is **deterministic fixture-vs-policy mismatch**, not wall-clock sensitivity.
The Phase 1 gate note's "date-sensitive test" label is imprecise and is corrected by this
record (and a PR #1019 comment); nothing is waived silently.

1. The test pins its own clock: `AS_OF = '2026-11-14'`, `NOW = AS_OF + T00:00:00.000Z`
   (`frontend/server/investment/iidStage4S4R1Scenarios.test.ts:65-66`), passed as
   `generatedAt`/`knownAsOf` in `assessAdmitted()` (ibid. `:262-280`). The engine is
   explicitly wall-clock-free: freshness measures against `generatedAt`
   (`iips-platform/src/investment/assessment/engine.ts:316-324`;
   `assessment/freshness.ts` — "never the wall clock").
2. KEC's admitted latest annual period ends **2026-03-31**, filed **2026-05-16**
   (`evidence/real-issuer/WI8-INDUSTRIALS-KEC-2026-11-07/ingest-input/periods.csv`).
   At `AS_OF`: period-end age = **228 days**, filing age = **182 days**.
3. **Pre-Variant-B rule** (the rule the test was written against, last edited 2027-01-01,
   `131695f…`): fresh iff period-end age ≤ `pnlDays = 200`
   (`assessment/policy.ts:243-249`, `freshness-policy/1.0.0`). 228 > 200 ⇒
   `staleBeyondPolicy = true` (`engine.ts:324`) ⇒ `STALE_STATEMENTS` flag
   (`assessment/adequacy.ts:175-177`) + `STALE_DATA` confidence cap.
4. **Variant B** (PR #1018 → `main@208ee31…`, owner ruling 2027-01-02): annual
   supersession — the latest annual is within window iff its **filing** age ≤
   `annualCapDays = 460` (`freshness.ts`, `assessFreshness`; mirrored in
   `lifecycle/qualification.ts`). 182 ≤ 460 ⇒ **FRESH** ⇒ no `STALE_STATEMENTS`, no
   `STALE_DATA` cap. Period-end age (228d) is still published (`asOf.stalenessDays`,
   `dataAsOf`), only the withholding trigger changed.
5. Scenario 9 (R, KEC) still asserts the old outcome in two tests, which are exactly the
   two Windows failures (check-run `165052874385`, group `files=34 total=106 passed=104
   failed=2`):
   - *"shows every withholding §23 asked for does occur…"* — expects confidence caps to
     contain `STALE_DATA` (and `STALE_STATEMENTS` flag);
   - *"is not an artifact of staleness…"* (`:650-660`) — `expect(stale, 'the statements
     are stale at this asOf').toBeDefined()` at `:658`.
   The substantive withholdings (net debt `MISSING` ⇒ EV/EBITDA withheld
   `CAPITAL_STRUCTURE_INCOMPLETE`, DCF bridge `NOT_COMPUTABLE`, intrinsic `null`) are
   unaffected and still hold. This file is the **only** frontend referrer of
   `STALE_STATEMENTS` (code search `total_count = 1`), which is why the Linux full-suite
   exit-1 (run `53296645955`; log retrieval returns Azure `EOF`, annotations are the
   evidence of record) is the same file.
6. **Why `main@208ee31` is green while PR #1019 is red:** PR #1018 touched only
   `iips-platform/**` (18 files). `ci.yml` triggers on `frontend/**` paths only, so it did
   not run on that merge; `iips-platform.yml` suites do not include this frontend test;
   `windows-test-compatibility.yml` (which does include it, sqlite group) is likewise
   `frontend/**`-path-filtered. PR #1018 updated the platform-side freshness tests
   (`tests/investment/s4r3Freshness.test.ts`, `iidStage4ScenarioMatrix.test.ts`, …) but
   missed frontend scenario 9. The defect is therefore **latent on `main` today** and will
   surface on the next `frontend/**` PR/push if not fixed at the root.

### 1.2 Minimal change (test-only, one file; no engine/policy/fixture edits)

File: `frontend/server/investment/iidStage4S4R1Scenarios.test.ts` only.

1. Thread an optional clock through the helper:
   `assessAdmitted(issuerId, clockAsOf: string = AS_OF)` → `generatedAt: ${clockAsOf}T00:00:00.000Z`,
   `knownAsOf: clockAsOf`. Default preserves every existing call site.
2. In the withholding test, replace the two stale expects with Variant-B expects at
   `AS_OF`, keeping every net-debt withholding assertion verbatim, and pin the new
   semantics explicitly:
   - `result.payload.asOf.staleBeyondPolicy === false` (filing-age 182d ≤ 460d cap);
   - `result.payload.asOf.stalenessDays === 228` (period-end age still disclosed);
   - no `STALE_STATEMENTS` flag; caps do **not** contain `STALE_DATA`;
   - `confidence.combined < 1` retained (verify against the run; do not pre-claim the
     verdict — remaining HIGH flags such as `CASH_FLOW_EARNINGS_DIVERGENCE` may still
     yield `MATERIAL_CONCERNS`; assert the actual governed outcome, recorded in the PR).
3. Rewrite the control test to prove independence **both ways** (this replaces, not
   deletes, staleness coverage):
   - at `AS_OF` (2026-11-14): no `STALE_STATEMENTS`, adequacy `SUFFICIENT`;
   - at a stale clock `generatedAt = 2027-09-01` (filing age 473d > 460d cap; KEC goes
     stale-by-filing after 2027-08-20): `STALE_STATEMENTS` **is** defined, adequacy
     still `SUFFICIENT` — staleness and adequacy remain independent axes, now under the
     filing-based rule.
4. Explicitly forbiddenworkarounds: changing `AS_OF` to dodge the window, editing
   `pnlDays`/`annualCapDays`, reverting Variant B, `.skip`/waiving the two tests,
   weakening the net-debt withholding assertions.

### 1.3 Placement and PR sequence

- **Preferred:** small test-only PR branched from `main@208ee31…` (Variant-B follow-up in
  the PR #1018 lineage), merged to `main`, then PR #1019 syncs `main` and its two checks
  rerun green before merge. This also removes the latent `main` defect for the next
  frontend PR.
- **Acceptable fallback:** same commit directly on the PR #1019 branch. Either way, post
  the root-cause correction on PR #1019 (superseding the "time-sensitive" wording in
  `PHASE-1-EXECUTION-PLAN-AND-GATE` §4 and `HANDOFF-IRR-ARENA-SESSION`) — documented, not
  waived.

### 1.4 Item 1 verification (exact)

| Check | Command / evidence | Pass criterion |
|---|---|---|
| Target file | `cd frontend && npx vitest run server/investment/iidStage4S4R1Scenarios.test.ts` | **106/106 pass** (was 104/106) |
| Full frontend suite + zero-test guard | `npm run test:ci` then `node .ci/assert-tests.js .vitest-report.json` (as in `ci.yml`) | 0 failed; guard publishes count > 0 |
| Windows focused group | `windows-test-compatibility.yml` sqlite group (includes this file) on the PR | group `success=true` |
| Negative control | new stale-clock arm of the control test (2027-09-01) | `STALE_STATEMENTS` present ⇒ staleness coverage provably not deleted |
| Regression guard | `iips-platform`: `npm run test:iid` (freshness suites from PR #1018) | PASS, unchanged |
| Diff audit | PR diff | 1 test file only; no `skip`, no policy/fixture edits |

---

## Item 2 — Wire one governed `CloseReferenceSnapshotAdapter` (dated daily-close reference)

### 2.1 Current state (verified on `main@208ee31…`)

- The projector is complete and tested but **has no production caller**:
  `frontend/server/user-portfolio/closeReferenceValuation.ts` (550 lines) —
  `CloseReferenceSnapshotAdapter` is deliberately `LOCAL_SNAPSHOT_ONLY` (`:80-84`),
  `readCloseReferenceSnapshot()` refuses anything else (`:546-550`),
  `buildCloseReferenceValuation()` is referenced only by the module and its test
  (15 tests in `closeReferenceValuation.test.ts`).
- The UI shell is inert by design: `PersonalPortfolio.tsx:960` renders
  `<AfterHoursCloseReference />` with **no report prop**, so production always shows
  "No qualified close source is enabled in this build". The component
  (`frontend/src/features/personal-portfolio/AfterHoursCloseReference.tsx`) already
  renders a full report (per-row status/reason, groups, partial totals) when given one.
- No close-reference route exists in `frontend/server/user-portfolio-transport.ts`
  (route table `:54-60`).
- Governing decision: `docs/design/AFTER-HOURS-CLOSE-REFERENCE-DECISION.md` — source
  selection is a separate operator decision after evidence review; no default, fallback,
  or mixed-source policy; opening the panel must make no network request.
- Listing binding is available today: identity resolution exposes `listingId`
  (`iips-platform/src/investment/identity/resolver.ts`, consumed at
  `frontend/server/investment/holding-identity-transport.ts:143`) and the loader exposes
  listing-map version/digest (`identity/sources.ts`) — the exact
  `CloseReferenceListingSelection` the projector requires. No new resolver is needed.

### 2.2 Source selection: `EQUICORE_NSE_DAILY`, retained-snapshot form (one source only)

Recommended because it is the only candidate with an existing governed, digest-verified
IRR transport: `frontend/server/market-data/equicoreTransport.ts` (canonical
`responseDigest` verification, `PINNED_GENERATION_EOD_SNAPSHOT`, `RAW_UNADJUSTED`,
fail-closed `INTEGRITY_MISMATCH`), existing routes
(`frontend/server/market-data/equicoreRoutes.ts`: `/api/equicore/eod-observation`,
`/api/equicore/calendar`, `/api/equicore/historical`), existing server-side config
(`IIPS_EQUICORE_BASE_URL`, `IIPS_EQUICORE_TRANSPORT_TOKEN` in
`equicoreTransportConfig.ts`), and the IPD-side operator setup
(`operator-scripts/EquiCore-historical-setup.md` at IPD `main@cf756b5…`, launcher on
127.0.0.1:8614, token never saved to source/evidence).

Rejected for Phase 2 (recorded, not pursued): `DHAN_DAILY_HISTORY` — IPD's
`src/providers/dhan/dhan_historical_adapter.ts` is `PRE_ACCESS / SYNTHETIC / OFFLINE`,
`coverageClaim: 'ACCESS_PENDING_UNVERIFIED'`, "no live request is performed"; enabling it
would need provider consent/budget/qualification that does not exist.
`LOCAL_VERIFIED_SNAPSHOT` generic — no verified artifact exists in the checkout
(decision doc), so there would be nothing real to wire to.

Scope honesty: EquiCore is **NSE-only**. BSE rows return `UNSUPPORTED_VENUE` from the
existing projector — explicit, never silently covered.

### 2.3 Minimal change set (projector and EquiCore transport untouched)

| # | Path | Change |
|---|---|---|
| 1 | `frontend/server/user-portfolio/closeReferenceSnapshotAdapter.ts` (**new**) | Implements `CloseReferenceSnapshotAdapter` as `{ source: 'EQUICORE_NSE_DAILY', access: 'LOCAL_SNAPSHOT_ONLY' }`. `readSnapshot()` reads **one operator-exported JSON envelope** `{ snapshot, calendar }` from the server-side path in env `IIPS_CLOSE_REFERENCE_SNAPSHOT_PATH` (new name; diagnostics name-only, in the established `user-portfolio-transport.ts` style — no path/token ever echoed). Strict runtime validation before returning: exact source pin, hex-64 digests, valid dates, `coveredFrom ≤ coveredThrough`, `supportedExchanges ⊆ {NSE}`, observation/calendar arrays well-formed. Missing file / unreadable / malformed / wrong source ⇒ `null`. **No fetch, no provider client, no token handling in this module.** |
| 2 | `frontend/server/user-portfolio-transport.ts` | Add read-only route `GET /api/user-portfolios/:portfolioId/close-reference` (operation `close-reference`). Handler: (a) capture the exact persisted revision via the existing owner-bound capture (`user-portfolio/capture/ownerBoundPortfolioCapture.ts`); (b) load identity sources + resolve each holding → `listingSelections` (`positionIndex`, `listingId`, listing-map version/digest; unresolved rows omitted ⇒ projector emits `LISTING_ID_UNAVAILABLE`); (c) `readCloseReferenceSnapshot(adapter)`; (d) `buildCloseReferenceValuation({ source: 'EQUICORE_NSE_DAILY', requestedThroughDate: <current Asia/Kolkata date>, evaluatedAt: <now instant>, snapshot, calendar, listingSelections })`; (e) errors in the existing closed-vocabulary form. Read-only; no holdings writes; no network egress. |
| 3 | `frontend/src/features/personal-portfolio/AfterHoursCloseReference.tsx` + `PersonalPortfolio.tsx:960` | Panel stays inert on open/expand (existing invariant). Add an explicit **"Load completed-close reference"** button (the `W30SourcedValuation` pattern) that fetches the new route for the currently captured revision and passes the report in. Failure/unavailable ⇒ existing honest null-report copy. No LIVE wording anywhere; classification string unchanged. |
| 4 | Operator export + receipt (**outside the PR code**, gated enablement) | On the Windows host (EquiCore listening, token supplied via secure prompt per IPD setup doc), an operator explicitly exports the pinned-generation EOD observations for the portfolio's securities + NSE calendar via the existing EquiCore routes into the envelope file at `IIPS_CLOSE_REFERENCE_SNAPSHOT_PATH`. A dated receipt (`docs/integration/PHASE2-CLOSE-REFERENCE-SNAPSHOT-RECEIPT-<date>.md`) records: source, dataset version, content digest, `coveredFrom/Through`, `capturedAt`, exchanges, and the exported publication/adjustment/corporate-action fields **as exported** (unknowns stay unknown ⇒ projector withholds those rows). Until this receipt exists, the env var stays unset in production config ⇒ adapter returns `null` ⇒ `SOURCE_UNAVAILABLE` per row — the current honest empty state, unchanged. |

Explicit non-change: the W13 sourced-valuation view's
`providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED'`
(`frontend/server/investment/portfolioValuationView.ts:386`, set at `:868`) is **not**
flipped by Item 2. That marker describes provider qualification of the live-quote path
(IPD Task B territory). Item 2 replaces the close-reference panel's "no qualified
source" state with dated `REFERENCE_VALUED` rows **only when** a qualified snapshot
exists — fail-closed rules carry over verbatim: no zero-fill, no older-bar substitution,
no source fallback/mixing, `FINAL` + `CURRENT` + known adjustment + complete
corporate-action coverage/version required, conflicting/corrected duplicates withheld,
totals withheld when mixed/partial per existing projector rules.

### 2.4 Item 2 verification (exact)

| Check | Command / evidence | Pass criterion |
|---|---|---|
| Projector unchanged | `npx vitest run server/user-portfolio/closeReferenceValuation.test.ts` | **15/15 pass**, file diff empty |
| New adapter tests (`closeReferenceSnapshotAdapter.test.ts`) | missing file ⇒ `null`; malformed JSON/digest/coverage/wrong-source ⇒ `null`; valid envelope ⇒ snapshot+calendar returned; assert no `fetch`/transport import in module | all pass |
| Route integration (`user-portfolio-transport.test.ts` additions) | env unset ⇒ 200 report with every active row `SOURCE_UNAVAILABLE` (not 500); wrong-revision capture ⇒ closed-vocabulary error; response contains no path/token | all pass |
| UI tests (`AfterHoursCloseReference.test.tsx`, `PersonalPortfolio.test.tsx`) | no fetch on mount/expand; fetch only on explicit button; unavailable copy when route reports no source; partial/mixed totals rendering | all pass |
| Server-only boundary | existing browser-bundle guard (`verify-browser-bundle.mjs` pattern used by EquiCore transport) | adapter symbol absent from `frontend/src/**` bundle |
| Full gates | `npm run typecheck`, `npm run test:ci` + assert-tests guard, `npm run build` | 0 failed |
| Enablement receipt | dated receipt doc with digest-bound snapshot metadata; spot-check ≥1 captured revision yields `REFERENCE_VALUED` rows with session date = latest completed NSE session | receipt committed; rows dated, never labelled LIVE |

---

## Item 3 — Align pinned IPD dependency/receipts; record E-06 disposition

### 3.1 Hard precondition (currently NOT met — do not pin a red SHA)

IPD `main@cf756b5…` CI is red (`executed test count` failure, 4 reproduced failures;
`typecheck · build · test` failure). The pin target is therefore **the first later IPD
`main` SHA at which both `typecheck · build · test` and `executed test count` are
success with a published count > 0** (CV-35 zero-tests guard intact). Pinning
`cf756b5…` while red is explicitly out of bounds. This precondition is owned by the IPD
session (Task B); IRR records the resulting SHA when it exists.

### 3.2 Compatibility audit before any pin move (DEP-8 pattern)

Precedent: `docs/integration/W12-DEP8-IPD-PIN-UPGRADE-2026-12-08.md` (198 commits,
docs/evidence-only ⇒ contract-neutral). The current lag is **not** contract-neutral, so
the audit is mandatory and recorded in the receipt:

1. `gh api compare <current-pin>...<target>` — commit list + file classification
   (`src/` vs `tests/` vs `docs/`/`evidence/`), as DEP-8 §1 did machine-checked.
2. For every changed `src/` file, confirm each export IRR consumes
   (`./dhan-server` surface, broker-import, NP-04 persistence) is still published with
   unchanged shape; call out behaviour changes (e.g. in the current lag:
   `src/persistence/*`, migration `010_holding_isin.ts`, `src/ipc/entrypoint.ts`,
   `dhan_local_daemon.ts`) and name the IRR consumer tests that cover them.
3. If the audit finds a breaking surface change, stop: pin advance becomes a consumer
   adaptation PR with its own scope — not a silent bump.

### 3.3 Minimal change set (mirrors DEP-8 exactly)

| Path | Change |
|---|---|
| `frontend/package.json` | `iips-production-market-data` pin → target SHA. Sibling pins (`iips-broker-import` `12a3d62…`, `iips-np04-governed-persistence` `2e11fa3…`) advance **only** on deliberate, separately recorded acts; default unchanged (DEP-8 precedent). |
| `frontend/package-lock.json` | regenerated by npm itself (`npm install --package-lock-only`, runbook CA workaround `NODE_EXTRA_CA_CERTS` where the proxy requires it; `strict-ssl` untouched). Diff must be pin rows only. |
| `.ci/verify-ipd-pins.mjs` | expected commit map updated to the same three values. |
| Pin-literal files (9 today) | `frontend/server/broker-import/brokerImportPackageConsumer.test.ts`, `frontend/server/reports/reports-persistence-integration.test.ts`, `frontend/server/user-portfolio/userPortfolioDirectP1Integration.test.ts`, `frontend/server/market-data/dhanMarketDataTransport.ts` (authority comment), `frontend/src/features/user-portfolios/valuation/valuationReadErrorReason.ts`, `docs/OPERATOR_RUNBOOK.md` — literals/comments updated with provenance note; no behaviour change. |
| `docs/integration/PHASE2-IPD-PIN-ADVANCE-<date>.md` (**new**) | dated receipt: audit table, target SHA + IPD check-run URLs, verification results (below), rollback note. Master tracker dated entry (established convention). Dated historical records mentioning old pins are **not** rewritten. |

Rollback: revert the pin rows (package.json/lockfile/verify map/literals) — no data
migration is performed by a pin move.

### 3.4 Item 3 verification (exact)

| Check | Command / evidence | Pass criterion |
|---|---|---|
| IPD target green | check-runs API on target SHA | both `typecheck · build · test` and `executed test count` **success**, count > 0 |
| Clean install | `npm ci` from committed lockfile | PASS |
| Pin consistency | `node .ci/verify-ipd-pins.mjs` | all three pins verified at expected SHAs |
| Broker-import materialisation | `npm run build:broker-import` | PASS (file count recorded) |
| Pin-consumer suites | `brokerImportPackageConsumer.test.ts`, `reports-persistence-integration.test.ts`, `userPortfolioDirectP1Integration.test.ts` (+ any pin assertion in `valuationReadErrorReason` consumers) | all PASS |
| Full frontend suite | `npm run test:ci` + zero-test guard; `npm run build` | 0 failed |
| Diff audit | PR diff | pin rows + literals + receipt only; zero `src/` behaviour edits in IRR |

### 3.5 E-06 disposition (sub-item; record, do not fabricate)

Facts of record: gate `PA-W11-VER-01`, criterion `E-06` floors **32** real-issuer
`operatingMetricRecords` (12 hospitality / 12 consumer / 8 healthcare), accepted
**0/32** (`W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md`). Hospitality audit
(`W11-EV-E06-AUDIT-AND-GAP-ANALYSIS-2026-12-12.md`): 11 records re-seal byte-identical
but only **9 distinct issuer-periods**, 7/8 band families, **0 genuine
`NOT_APPLICABLE`** ⇒ gate NOT ENTERED. Independent blockers: primary documents
unreachable from the sandbox (exchange/issuer hosts return HTTP 000), installed
`operatingMetricRecords = 0`, no consumer/healthcare candidate rosters. §5.1 voids
estimated/interpolated/synthetic/vendor-without-primary-document values — a fabricated
set would have to be withdrawn and re-audited.

Phase 2 IRR deliverable is **one owner-signed disposition record**
(`docs/integration/PHASE2-E06-DISPOSITION-<date>.md` + master-tracker dated entry)
choosing exactly one path:

- **(A) Deferral (recommended default).** E-06 remains NOT SATISFIED, gate remains NOT
  ENTERED. Record states the completion criteria and owner/host-side next steps:
  primary-document acquisition on the operator host, consumer/healthcare roster
  creation with verified identities, hospitality completion (dedupe to distinct
  issuer-periods, `HM-008`, ≥1 genuine NA observation, ≥2 fiscal years/business models),
  frozen dataset digest, independent `V-09` re-derivation ≥20% at 100% agreement.
- **(B) Scope reduction.** Owner amends the `PA-W11-VER-01` floors/spec in a signed
  record (restated floors per sector); the readiness checker is updated to read the
  amended spec (it already reads floors from the gate, so no silent drift). Until
  signed, (B) does not exist.
- **(C) Real evidence completion.** The only path to "E-06 satisfied": sealed records
  meeting floors + band coverage both sides of every threshold + frozen digest + V-09.
  Explicitly **not producible** in a sandbox PR; requires operator-host primary
  documents. No partial credit is claimed en route.

Forbidden in all paths: filling/duplicating observations, counting the 9 distinct
hospitality periods as 11, touching `verification-state.json` without (C).

**E-06 verification:** `cd iips-platform && npx tsx scripts/w11-wr4-readiness-check.ts`
⇒ PASS (18 checks at current spec; count restated if (B) amends floors), including the
existing negative control (inflated accepted-count claim fails on digest + count).

---

## Sequencing

1. **Item 1 first** (independent, unblocks PR #1019 merge, fixes latent `main` defect).
2. **Item 2 code PR** may proceed in parallel (default-off wiring is safe with no
   snapshot); *enablement* is gated on the operator export + receipt (§2.3 #4).
3. **Item 3** starts only when the IPD precondition (§3.1) holds; E-06 disposition
   record is independent and can land with either PR.
4. PR #1019 merges once Item 1 is on `main` (or on its branch) and both checks are green.

## Phase 2 IRR gate — sign-off criteria (ALL required)

| Gate | Criterion |
|---|---|
| **G1 (Item 1)** | Fix merged (1 test file); PR #1019 checks **SUCCESS** (both); scenario file 106/106; root-cause correction recorded on PR #1019 + gate doc; no skip/waiver/policy edit anywhere in the diff. |
| **G2 (Item 2)** | Adapter+route+UI merged default-off (`LOCAL_SNAPSHOT_ONLY`, no fetch in adapter). With the receipt-bound qualified snapshot: ≥1 real captured revision shows dated `REFERENCE_VALUED` rows (session date, source, version, digest in receipt). Without snapshot: `SOURCE_UNAVAILABLE` honest empty state. Projector diff empty, its 15 tests pass. W13 `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` marker unchanged. Zero LIVE claims introduced (grep-audited in PR). |
| **G3 (Item 3)** | Pin equals an IPD SHA with both CI checks success + published count > 0 (URLs in receipt); `verify-ipd-pins.mjs` PASS; `npm ci` PASS; pin-consumer suites PASS; full frontend suite 0 failed. E-06 disposition record owner-signed and checked in; readiness checker PASS; accepted count stated honestly (0/32 unless path (C) completes with seals). |
| **G4 (discipline)** | Every Phase 2 PR branched from then-current `main` (≥ `208ee31…`); PR #1019 merged or explicitly dispositioned; no IPD writes from IRR sessions; no silent waivers. |

**Non-goals (explicitly out of Phase 2 IRR):** IPD CI fixes and live Dhan qualification
(IPD Task B), new sources beyond the one named in §2.2, BSE close coverage, any LIVE/
connected claim, Phase 3 features (server-computed returns/P&L, decision authoring).

*Evidence note: GitHub Actions log downloads returned Azure `EOF` throughout this
investigation; check-run annotations, `compare`, `contents`, and workflow files are the
evidence of record, per the Phase 1 lessons.*
