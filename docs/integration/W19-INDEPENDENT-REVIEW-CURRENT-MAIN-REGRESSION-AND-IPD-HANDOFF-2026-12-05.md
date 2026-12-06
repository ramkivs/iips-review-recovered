# W19 — Preservation and Regression: Independent Technical Review, Current-Main Regression, Qualification Re-check and IPD Handoff (2026-12-05)

> **Document ID:** `W19-INDEPENDENT-REVIEW-CURRENT-MAIN-REGRESSION-AND-IPD-HANDOFF-2026-12-05`
> **Workstream:** IIPS current-portfolio roadmap **W19** (P2, *test / technical verification*) — "Preservation and regression"
> **Record type:** W19 execution record, **IRR side**. Independent technical review of the merged W19 evidence handoff (IRR PR #609), regression executed at current `main`, qualification re-check, and the **prepared request** for the IPD-owned execution record. **Not a W19 acceptance. W19 remains OPEN — NOT ACCEPTED.**
> **Date:** 2026-12-05
> **IRR baseline:** `origin/main` @ `c57fc3f9091e7a299726f06a1e2fdb6277d2667a`
> **IPD baseline (read-only):** `ramkivs/iips-production-market-data` `main` @ `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`; the IPD commit IRR currently consumes is the dependency pin `iips-production-market-data#0071980f8d35406ea6388edd413bde597fd65dde` (IPD PR #203 merge, 2026-11-26).
> **Predecessor assessment:** `IIPS-STL-W14-W18-W19-COMMENCEMENT-READINESS-ASSESSMENT-2026-12-05.md` (W19: READY TO BEGIN — PARTIAL SCOPE).
> **Evidence bundle:** `evidence/integration/w19-current-main-regression-2026-12-05/` (this pass) and `evidence/integration/w19-preservation-regression-2026-11-21/` (reviewed; PR #609).
> **Publication:** IRR PR [#703](https://github.com/ramkivs/iips-review-recovered/pull/703) **MERGED** into `main` as `c902e35365e1886252bfcf2c1ecb4d2f9dd6c8f9` (2026-12-06T06:16:57Z, by `ramkivs`); merge tree identical to PR head `5e6d4219`. Post-merge verification: tracker **§16.392**. Status statements in this record are unchanged by publication.

---

## 1. Scope and attribution

Roadmap W19: *"historic certification and existing owner/artifact boundaries are established; preservation after new changes remains to be verified … Deliverable: baseline digest inventory and relevant post-change tests. Acceptance/evidence: frozen 13-engine/golden output, owner isolation, IID/NP-04/NP-06 persistence/readback, honest reference/alias and IPD cache/orchestrator/freshness regression, exact commits and hashes. Ready: read-only baseline planning now; final verification follows affected changes."*

| Activity (initiation list) | Done in this pass? | Attribution |
|---|---|---|
| 1. Independent technical review | **Yes** — §2 | IRR (review of the IRR-owned bundle); IPD-reported rows remain IPD-attributed and unverified |
| 2. Current-`main` regression execution and recording | **Partly** — platform suites executed and recorded (§3, bundle); frontend suite by CI (§3.3) | IRR |
| 3. Existing qualification re-check | **Yes** — §4 | IRR (IRR-held qualifications); Windows-host observations remain operator-attributed |
| 4. IPD-owned execution record preparation | **Prepared, not produced** — §5 (the record itself is IPD-owned and outstanding) | IPD (to supply) |
| 5. Four protected-file before/after hash pairs | **Identified as unknown on the IRR side; candidate set derived from IPD git objects** — §6 | IPD (to supply the IPD run's own pairs) |
| 6. W19 tracker entry with evidence references | **Yes** — tracker §16.390 | IRR |

**No implementation change was made under W19.** One failing test was found (§3.2); recording it is W19's job, fixing it belongs to the W05 line.

---

## 2. Independent technical review of the W19 evidence handoff (IRR PR #609 → `3cd65647`, 2026-11-21)

**Reviewer position.** This review was performed independently of the bundle's author by re-deriving every checkable claim from the committed bytes and from git, with no reliance on the README's narrative. It is an independent re-verification of the bundle's claims; it is **not** a human third-party sign-off, and it does not upgrade any qualification.

### 2.1 Claims re-derived and confirmed

| README claim | Independent check (this pass) | Result |
|---|---|---|
| `SHA256SUMS` covers every supporting file | `sha256sum -c SHA256SUMS` over the bundle | **19/19 OK, 0 mismatches** |
| Focused log hashes (`frontend-vitest.log bc5fc4dc…`, `frontend-vitest.json 768c8fa4…`, `s4-r3-rerun.tap 1a577542…`) and D-5 TAP `95eeb8b1…` | recomputed SHA-256 of the four files | **4/4 MATCH** (full digests) |
| `frontend/package.json` `8041df1f…`, `frontend/package-lock.json` `12088a54…` "byte-identical to main" | `git show 5cbfb036:…` recomputed | **2/2 MATCH** |
| Three IPD pins `12a3d625` / `2e11fa3b` / `1ce6a829` | parsed from `5cbfb036:frontend/package.json` | **3/3 MATCH** |
| Frontend full: 3,315 passed / 1 skipped / 0 failed; guard PASS | `frontend-full.json`: total 3,316, passed 3,315, failed 0, pending 1, `success: true` | **CONFIRMED**; the one skip is `ReportsRealData.test.tsx` › *"NP-06 Reports — live persisted data…"* |
| First full run failed 18 (environment: unmapped UID) | `frontend-full-first.json`: 3,297 pass / **18 failed** / 1 skip, `success: false`; all 18 in `ownerEvidenceReset.test.ts` | **CONFIRMED** |
| Focused 13-file Vitest 134/134 | `focused/frontend-vitest.json` | **134/134, success** |
| S4-R3 rerun 10/10 | `focused/s4-r3-rerun.tap` | **10 pass / 0 fail** |
| D-5 earlier off-canonical run 1,728/1,729 (manifest path failure) | `d5/platform-tests.tap` | **1,729 tests, 1,728 pass, 1 fail** |
| Platform regression 678/0/0; platform IID 1,685/0/0 | TAP summaries | **CONFIRMED** |
| D-5 `4c421b8b` and focused `9d7b4a49` are ancestors of baseline `5cbfb036`; the range is one commit + merge, 4 documents, no frontend/platform/test/pin/CI change | `git merge-base --is-ancestor` ×2; `git rev-list --count` = **2**; `git diff --name-only` = the 4 named documents; filtered diff over `frontend iips-platform tools .github` = **0** | **CONFIRMED** |

### 2.2 Review findings

1. **The bundle is internally consistent and commit-bounded.** Every hash, count, pin and ancestry claim in the README is reproducible from the committed bytes and git. No discrepancy was found.
2. **The qualifications are stated honestly and must stay as stated** (README §5): frozen 13-engine comparison is **QUALIFIED** (no archived original API bytes); RA-14 `ev_`/`snap_` aliases are **not** durable replay; Windows-host observations are **operator-reported**; the one frontend skip is the NP-06 live persisted-data test, preserved by design.
3. **IPD-attributed rows are reported, not evidenced** (README §2 "IPD evidence boundary"): preservation PASS, RA-15 52/52, owner isolation 14/14, PIT readback 34/34, full guarded 2,088 (2,084/0/4) — no date, commands, logs, or the four protected-file names/hashes exist in **either** repository as of the baselines above (IPD `main@9f69e7b9` searched: PR titles, `docs/`, `evidence/`). These rows remain **IPD-reported**; nothing in this review verifies them.
4. **The bundle cannot serve as the final W19 record.** It is bounded to `5cbfb036`; affected implementation has changed since (§3.1), and the roadmap requires final verification to follow affected changes.
5. **Minor (non-blocking):** the README's "D-5 TAP was `95eeb8b1a7fd276ac1c28163c0c8996593033cca5b5a27…`" is correct in full; no correction needed.

**Review conclusion:** the IRR half of the 2026-11-21 handoff is **technically sound as evidence of what it claims**; the IPD half is **absent as evidence**. W19 is not acceptable on this bundle alone.

---

## 3. Current-`main` regression execution (IRR side)

### 3.1 Why a re-run was required

Since the baseline `5cbfb036`: **232 commits**, **122 source/test files changed** (80 `frontend/server`, 28 `frontend/src`, 14 `iips-platform`), including **15 files in W19-protected areas** (`frontend/server/reports/artifact.ts`, `historicalEvidence.ts`, `index.ts`, the W03 reports-inventory collector and its tests, `reports-persistence-integration.test.ts`, `broker-import/brokerImportPackageConsumer.test.ts`, `user-portfolio/userPortfolioDirectP1Integration.test.ts`). The IPD market-data dependency pin advanced **four times** on the IRR side: `1ce6a829` (baseline) → `26855625` (PR #627/#632, 2026-11-23) → `02786a77` (PR #652/#653, 2026-11-25/26) → **`0071980f`** (PR #656, 2026-11-26 onward; current). `iips-broker-import#12a3d625` and `iips-np04-governed-persistence#2e11fa3b` are unchanged.

### 3.2 Platform suites — executed at `main@c57fc3f9` (bundle §2)

| Suite | Baseline | **Current** | Exit |
|---|---|---|---|
| `iips-platform` `npm test` | 678/678 | **678/678 pass, 0 fail** | 0 |
| `iips-platform` `npm run test:iid` | 1,685/1,685 | **1,727 tests · 1,726 pass · 1 FAIL** | 1 |

**Finding F-1 (new): `tests/investment/w05Step1Capture.test.ts` test G fails at `main`.** The 2026-11-28 contract-v2 text assertion `resolverState\s*=\s*\$item\.state` no longer matches `tools/windows/W05-SCRIPT-HELPERS.psm1`, which since `9171073b` (PR #667, merged 2026-12-02) reads `$resolverState = Get-W05Prop -Object $item -Name 'state'` (strict-mode-safe access). **Classification: test-contract drift, not a product regression** — the guarded behaviour (served resolver state/reason carried on the row, `DivergentRows`, STEP1 `stored-identity-vs-resolver-state` check) is intact at L557–584 of the helper and in STEP1. **Exposure gap:** `ci.yml` does not run the `iips-platform` suites, so the drift was invisible to CI from 2026-12-02 until this run. **Disposition:** recorded; the fix (update the two literal regexes in test G) is a **W05-owned test change**, to be made and recorded by the W05 line; W19 then re-runs `test:iid`. Not fixed here.

S4-R3 (the canonical-path manifest suite that failed once at D-5) **passes** in the current `test:iid` run.

### 3.3 Frontend suite — by CI, not in the sandbox

The frontend suite needs the three private IPD git packages and cannot be installed in the preparing sandbox. Evidence: (a) `main` CI run `47117344872` at `4747bdcb` (2026-12-03) — `Typecheck · Test · Build` **success**, with **0** source/test/pin changes on `main` since; (b) PR #703's CI run [`47616033577`](https://github.com/ramkivs/iips-review-recovered/actions/runs/47616033577) at head `40c3e164` — `Typecheck · Test · Build` success, i.e. `npm run test:ci` + non-zero/fully-passing guard green at a tree whose frontend source differs from `main@c57fc3f9` only by the two W18 inventory files (one data module, one test); the platform TAPs in the bundle were produced against `c57fc3f9` itself (§3.2). CI does **not** run `npm test` / `test:iid` for `iips-platform` — recorded as a W19 recommendation (§8).

---

## 4. Existing qualification re-check at `main@c57fc3f9`

| Qualification (W19 README §5) | Re-check | Result |
|---|---|---|
| IRR live persisted-data browser test skipped | `frontend/src/features/reports/ReportsRealData.test.tsx` → `describe.skipIf(API_BASE === undefined)` | **PRESERVED** (still skipped when `IIPS_REPORTS_API_URL` is unset) |
| Frozen 13 engines (CSIP) | `git diff --name-only 5cbfb036..HEAD -- iips-platform/src/sector-engines iips-platform/src/integration/EngineRegistry.ts` | **0 files changed** |
| IID / REL-1 (37 entries) | `evidence/real-issuer/REL-1-INFOSYS-2026-11-06/digests.json` re-verified now; directory unchanged since baseline | **37/37 digests match**; no change since baseline |
| NP-06 baseline (10 files) | `evidence/integration/np06-reports-baseline-revalidation-2026-10-29/SHA256SUMS.txt` re-verified now; unchanged since baseline | **10/10 match** |
| Frozen-engine comparison | unchanged evidence; still no archived original API bytes | **Remains QUALIFIED** — not upgraded |
| RA-14 aliases | W16 contract §16.336/§16.337 kept `ev_`/`snap_` as reference-only | **Still not durable replay** |
| Dependency pins | `frontend/package.json` L36–38 | broker-import `12a3d625` **unchanged**; NP-04 `2e11fa3b` **unchanged**; market-data **advanced to `0071980f`** (see §3.1) — IPD-side preservation must therefore be re-evidenced at the consumed IPD commit |
| Windows-host observations | none re-read (no host access) | **Remain operator-reported** |

---

## 5. IPD-owned execution record — preparation (IPD to supply)

**What exists on the IPD side today:** nothing W19-specific. IPD `main@9f69e7b9` holds the roadmap, the D-5 decision record (PR #183, `e46b56b0` — the implementation W19 was reported against, not a W19 record), and the separate Dhan `W19` D02 cache-freshness line (`DHAN-W19-D02-CACHE-FOUR-TIMESTAMP-FRESHNESS-2026-11-20.md`, `tests/dhan_w19_d02_freshness_cache.test.ts`) which is a different workstream. No PR, document or evidence directory records the IPD W19 preservation run.

**Requested IPD-owned record (exact fields):**

| Field | Required content |
|---|---|
| Execution date (UTC) and executor | the date the IPD W19 preservation/regression run was executed; who ran it (operator / agent) |
| IPD commit under test | the exact SHA; expected to be the commit IRR consumes (`0071980f`) or a later `main` with the IRR re-pin recorded |
| Commands and logs | the exact commands for: preservation regression, RA-15 (7 suites), owner isolation, PIT durable readback, full guarded regression (reported 2,088 / 2,084 pass / 0 fail / 4 skip) — with raw logs or TAP attached |
| **Four protected files** | the four file paths, the **before** and **after** commit SHAs compared, and the **before/after SHA-256 pair** for each (8 digests) |
| Frozen/certified assets | confirmation that the 13-engine / golden set and `providerQualification = SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` are unchanged, with digests |
| Cache / orchestrator / freshness | RA-15 regression result (reported 52/52) with log |
| Attribution | IPD-owned; published in the IPD repository; IRR links to it and does not host it |

Until this record exists in IPD, the IPD-attributed W19 rows are **reported, unverified**, exactly as the 2026-11-21 handoff stated.

---

## 6. The four protected-file before/after hash pairs — identification status

**IRR holds no identity for the four files** (the 2026-11-21 README: *"cannot independently verify … the four file names, comparison endpoints or hash values"*). What can be established from the IPD repository's own records is the **set of protected invariants** the D-5 change was bound by (D-5 decision record §7–§8: `buildQuoteRequestBody` unchanged; `topOfBook()` unchanged; shared envelope `1.0.0` unchanged; `providerQualification` unchanged; `evidence/dhan-d18/` unmodified). The table below is a **candidate set derived from IPD git objects by IRR** — it is *not* the IPD-owned record and must not be cited as such.

| IPD file (protected-invariant candidate) | D-5 invariant it carries | before D-5 merge (`4716d0bc`) | after D-5 merge (`e46b56b0`) | at IRR pin `0071980f` | at IPD `main@9f69e7b9` |
|---|---|---|---|---|---|
| `src/providers/dhan/dhan_api_client.ts` | `DhanApiClient.buildQuoteRequestBody` must remain unchanged (§7 line 88) | `3e43ac9bd437…` | `3e43ac9bd437…` (identical) | `cfb26332f354…` | `467287769b76…` |
| `src/providers/dhan/dhan_market_data_service.ts` | `providerQualification` unchanged — `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` | `ce39a457005b…` | `ce39a457005b…` (identical) | `abcb553d78fe…` | `0a15aee4e4f2…` |
| `src/providers/dhan/dhan_local_daemon.ts` | `providerQualification` unchanged (daemon) | `a5c63b4855af…` | `a5c63b4855af…` (identical) | `49d3a3b2d28c…` | `979106c07f98…` |
| `src/server/market-data/dhanMarketDataRoute.ts` | `providerQualification` unchanged (route); RA-15 freshness attribution | `5400b044b660…` | `5400b044b660…` (identical) | `5400b044b660…` | `5400b044b660…` |
| `src/providers/dhan/dhan_freshness_status.ts` | IPD freshness status (RA-15: IPD retains freshness) | `f1ce73cd65ad…` | `f1ce73cd65ad…` (identical) | `ae32c65c28fa…` | `ae32c65c28fa…` |
| `src/quality/freshness_evaluator.ts` | IPD cache/orchestrator freshness evaluation (RA-15) | `7bce8e41f3f8…` | `7bce8e41f3f8…` (identical) | `4d4b65ecedde…` | `4d4b65ecedde…` |
| `src/contracts/d02_ohlcv.ts` | D02 OHLCV contract (shared envelope default `1.0.0` unchanged) | `fa869b799ece…` | `fa869b799ece…` (identical) | `fa869b799ece…` | `fa869b799ece…` |


**What the derivation shows:** (1) the D-5 merge `e46b56b0` changed exactly nine files (listed in the IPD record) and left every candidate protected file **byte-identical** before/after — so whichever four were compared, "unchanged" is consistent with git; (2) **five of the seven candidates have changed since** (`dhan_api_client.ts`, `dhan_market_data_service.ts`, `dhan_local_daemon.ts`, `dhan_freshness_status.ts`, `freshness_evaluator.ts`) between `e46b56b0` and the IRR pin `0071980f`, and again between `0071980f` and IPD `main@9f69e7b9` for three of them. **Therefore the IPD preservation evidence must be taken at the consumed pin `0071980f` (or a later commit IRR re-pins to), not at `e46b56b0`.** Only `dhanMarketDataRoute.ts` and `d02_ohlcv.ts` are byte-identical across all four points.

**Outstanding (IPD):** name the four files, state the two comparison commits, and supply the eight SHA-256 digests from the IPD run — plus the invariant each file protects, so IRR can check the pairs against the D-5 record.

---

## 7. Tracker entry

Recorded as tracker **§16.390** (next free line after this entry: §16.392 — §16.391 is the W18 entry published in the same change).

---

## 8. Status and next actions

**W19 status (updated):** *IRR side — independent review COMPLETE; current-`main` platform regression EXECUTED and RECORDED (678/678; `test:iid` 1,726/1,727 with F-1 drift recorded); frontend suite evidenced by CI; qualification re-check COMPLETE (all preserved; pins recorded). IPD side — execution record and four protected-file hash pairs OUTSTANDING. Final gate NOT declared. W19 remains OPEN — NOT ACCEPTED.*

**Attribution:** all §2–§4 evidence is IRR-owned and IRR-executed. All IPD results are IPD-attributed, reported-only, and unverified by IRR. Nothing in this record was produced on or read from the Windows host.

**Next executable actions:**
1. **IPD (owner/IPD team):** produce the §5 record at `0071980f` (or re-pin IRR and record at the new pin) — including the four protected-file pairs.
2. **W05 line (IRR):** correct `w05Step1Capture.test.ts` test G for the strict-mode helper form; then W19 re-runs `test:iid` to 0 failures.
3. **IRR CI (recommendation, not performed):** add `iips-platform` `npm test` and `npm run test:iid` to `ci.yml` so platform drift is caught at PR time — the gap that hid F-1 for three days.
4. **W19 final gate:** only after 1 and 2 are recorded at a named commit; any later source change re-triggers it.
