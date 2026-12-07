# W05 Principal Acceptance Record — bounded personal non-production scope

**Record date:** 2026-11-23 (this review session; source timestamps are preserved as supplied below)
**Authoritative status:** **W05 COMPLETE — ACCEPTED** — re-affirmed **ACCEPTED / COMPLETE** on 2026-12-06 by explicit owner direction on the published verification (PR #705 merged `8024b0d3`); see "Status update — 2026-12-06" at the end of this record. The 2026-11-23 decision, scope, waivers and limitations below are preserved verbatim.
**Scope:** strictly single-user, locally hosted, non-production application for the Principal's personal use.

## Principal decision

The user explicitly states that they are the sole user and hold Product Owner, Product Authority, and Principal authority. On that stated authority, the Principal accepts W05 as **COMPLETE — ACCEPTED**, including the STEP2 reconciliation and STEP3 verification, acknowledges the W05 publication and the merged manifest-repair PR #670, and waives the outstanding manual-review, remaining D1/D2 evidence, and formal governance-paperwork requirements as disproportionate to the application's declared scope. No separate F1/F2 paperwork or additional evidence artifact is invented by this record.

This is an explicit acceptance/waiver decision. It is **not** evidence that the waived activities occurred, that remaining source-rights or coverage evidence exists, or that financial coverage is complete. No further operational evidence collection or repeated qualification exercise is required for this W05 closure.

## Accepted results and publication

- **STEP2 reconciliation — accepted.** The published W05 revision-1 package records an `OK` result and driver exit code 0. Its 64-row population is recorded as 1 resolved row (AGI, not an O3-admitted issuer), 63 `BOTH_UNIDENTIFIED`, zero disagreements, numerator 0, and eligible set `NOT_DESIGNATED`. Acceptance is of the reconciliation result and procedure, not a financial-coverage claim.
- **STEP3 verification — accepted.** The Principal reports **17/17 checks passed**. This count is recorded as operator-reported; it is distinct from the publication's separate 17-file count. No new verification run or evidence collection was performed for this record; no rerun is requested or required.
- **W05 publication — acknowledged.** The remote evidence publication branch contains W05 publication commit `4640518c8f521680a3cbfcdd83d03d094449748e`. The index declares 17 W05 files; this review independently verified that all 17 are present and match indexed byte lengths and SHA-256 values.
- **Manifest repair PR #670 — merged.** GitHub reports PR #670 merged as `c01877338f4b00690040113a0000358f9bb43e15` (`fix(w05): enforce canonical output manifest`). The returned check rollup was empty; this record claims the merge, not unreported CI results.

## Waived items and evidence limitations retained

1. **Manual review:** the reconciliation reports zero disagreements and `disagreements-reviewed.json` has an empty `reviewed` array. That is not a review of the 63 unresolved rows. The Principal waives manual review of those rows for this scope; it is recorded as not performed.
2. **D1/source rights:** the dossier records rights verification for four Infosys sources only. Other source-rights cells remain `NOT VERIFIED`/unknown, including Marico, KEC, bhavcopy, MCA-derived, and taxonomy material. The waiver does not create entitlement, retention rights, or redistribution permission.
3. **D2/coverage:** host-side route captures are recorded as successful HTTP 200 captures, but the investment route reports dataset `NONE`, 0% completeness, no source rights, and 13 sectors `UNMEASURED`. The identity route records 1 resolved and 65 unmatched items in its separate 66-item population. Raw D2 bodies remained host-side; their limitations are not represented as independently re-read here. The remaining D2 evidence is waived, not completed.
4. **Formal governance paperwork:** the earlier evidence-completeness checker recorded F1/F2 decisions, remaining dossier cells, and W05 acceptance as pending at that time. This Principal decision supplies the W05 acceptance disposition and waives the outstanding F1/F2/formal-paperwork requirements for the declared personal non-production scope. It does not claim the F1/F2 records were produced or that the historical checker passed.
5. **Coverage boundary:** the STEP2 result has numerator 0 and no eligible-set designation; no revision-1 financial-coverage figure is established. The accepted W05 status does not assert complete financial data, complete source qualification, or production readiness.

The 2026-11-29 dossier/checker records remain as historical evidence and are not rewritten. The checker’s prior `exit 1`/`NOT ALL CONDITIONS SATISFIED` output is a point-in-time result before this acceptance; it is not relabelled as a passing checker run.

## Time and scope qualification

The repository records the W05 publication as dated 2026-11-29 and PR #670 as merged 2026-12-02. Those timestamps are later than the 2026-11-23 session date used for this acceptance record. They are retained verbatim and were not independently time-reconciled; the remote refs and publication contents are present. This chronology qualification does not change the Principal's stated acceptance, and no date has been fabricated or edited to reconcile it.

This W05 disposition changes no other work-item status. W06, W13, W15, and W17 remain unchanged. The acceptance is limited to the stated single-user personal non-production scope; no redistribution or live-market qualification is granted.

## Status update — 2026-12-06: ACCEPTED / COMPLETE re-affirmed on the published verification

By explicit owner direction given on 2026-12-06, W05 is recorded as **ACCEPTED / COMPLETE**. The acceptance stands on the 2026-11-23 Principal decision above and on the verification completed and published since that date; **no new evidence package was created, no further testing was requested or run, and no completed W05 activity was reopened for this update.** The bounded single-user personal non-production scope, the explicit waivers and every limitation recorded above remain in force unchanged.

**Publication confirmed.** IRR PR [#705](https://github.com/ramkivs/iips-review-recovered/pull/705) **MERGED** into `main` by `ramkivs` at `2026-12-06T06:45:44Z`, merge commit `8024b0d324e0`; its two commits — `bd46f7f6` (test-G correction, `iips-platform/tests/investment/w05Step1Capture.test.ts` only) and `d8a22c12` (correction record, evidence bundle, tracker §16.393) — are both ancestors of `main` (`git merge-base --is-ancestor`, 2026-12-06). No production code was changed by the correction (`tools/windows/W05-SCRIPT-HELPERS.psm1` blob `451dd93b` unchanged).

| Verification item | Result | Published source |
|---|---|---|
| Windows Pester verification (`tools/windows/W05-SCRIPTS.Tests.ps1`) | **52/52 PASS — owner-reported** (2026-12-06). No Pester transcript is published in the repository; the committed file at `8024b0d3` statically contains 58 `It` blocks in 10 `Describe` blocks (no tags, no skips) and no committed revision contains exactly 52 — the figure is recorded as reported and is not reconciled against a committed artifact | owner statement, this session |
| Step 1 capture test-G correction | merged through PR #705 (`8024b0d3`); commits `bd46f7f6`, `d8a22c12` on `main` | `gh pr view 705`; `main` ancestry |
| W05 test file — `npx tsx --test tests/investment/w05Step1Capture.test.ts` | **11/11 PASS**, exit 0 (was 11 · 10 · 1 fail) | `evidence/integration/w05-step1-capture-test-g-correction-2026-12-06/platform-iid-w05Step1Capture-single.tap` |
| Complete IID suite — `npm run test:iid` | **1,727/1,727 PASS**, 0 fail, exit 0 (was 1,726/1,727) | `…/platform-iid.tap` |
| Platform regression suite — `npm test` | **678/678 PASS**, 0 fail, exit 0 | `…/platform-regression.tap` |
| Mutation checks | **5/5** single-defect mutations of the helpers module detected by test G alone (direct read; wrong property name; carriage dropped; non-strict accessor; reason reverted); module restored to blob `451dd93b` after each | `…/test-g-mutation-proof.txt` |
| Evidence bundle integrity | `SHA256SUMS` **6/6 OK** | `evidence/integration/w05-step1-capture-test-g-correction-2026-12-06/SHA256SUMS` |
| Correction record / tracker | `docs/integration/W05-STEP1-CAPTURE-TEST-G-STRICT-MODE-ASSERTION-CORRECTION-2026-12-06.md`; tracker §16.393 (correction) and §16.394 (this acceptance update) | repository |

**What this update does and does not change.** It discharges the single outstanding platform test failure (W19 §16.392 item (5)) and records the resulting W05 status. It does not establish a financial-coverage figure, verify additional source rights, or perform the manual review waived above; those limitations stand as written. No other work-item status changes — W12, W13, W14, W18 and W19 are unchanged, and W19 remains OPEN / NOT ACCEPTED on its own IPD-owned items.
