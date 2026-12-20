# Bounded HDFC Q2 FY27 pilot — quarantined, not scored

**Owner/contact:** Ramakrishnan, pilot/repo owner, provisionally for a *documented non-production pilot policy*. Naming an owner is not approval of any formula, scoring admission, calibration, production use or independent review. **Status: `PILOT_QUARANTINED` / `PILOT_UNAPPROVED_METHODOLOGY`.** Fixed test EOD is **2026-12-13** (India calendar-date EOD only); it is not a historical backtest or intraday/tradability assertion. Q2 is 74 days old, within the provisional 135-day test window; neither is an approved rollout rule.

## Source and revision receipt

No licensed bulk/fundamentals vendor contract is in scope. `provenance_receipts.json` records user-reported BSE document/digest, the separately hashed uploaded IR PDF, prior announcement-date observation and bounded SEC research. BSE/IR artifacts remain **manual-verification-only**, and no PDF is committed, served or collected by the harness. The BSE PDF SHA was provided by the user but its bytes were not available to independently verify here. The IR upload's bytes were hashed and its page 2 visually reviewed; a hash does not establish origin, historical publication or rights.

An SEC 6-K is ADR-side coverage, not automatically equivalent to the native Indian exchange filing. The reviewed exhibit *does separately label standalone Indian results and release*, but jurisdiction, accounting/perimeter parity, intended-use rights and original dissemination still require explicit review before substitution. SEC accession and file date are recorded in the receipt, not treated as proof of the exact public time.

**Revision check update — user-reported BSE-only observation.** Ramakrishnan reports reviewing HDFC Bank BSE announcements for 17 October–17 December 2026, one page with 31 entries, and observing no Q2 superseding filing or corrigendum through 13 December EOD or 17 December. The user confirms that 17 December is the intended manual check date, after the pilot's 13 December EOD cutoff. The last announcement on or before that cutoff was reported as the 9 December 16:00:16 IST postal ballot notice; five later, routine corporate updates are excluded from the EOD observation. The reported initial results announcement is 17 October 13:56:35 IST, with subsequent presentation, audio and transcript times recorded in `provenance_receipts.json`. This is a user report, not an independently inspected listing or verified BSE PDF; the reported review date is later than the session date available to the assistant. The user additionally attests a retrospective issuer IR index check at 19 December 10:30 IST, identifying five active Q2 documents and no revised/superseding files or post-cutoff additions. Five user-reported file hashes and sizes, 43 parked manifest entries, and the UTC/IST cutoff are recorded in `provenance_receipts.json`. Except for the prior local ir_doc_3 hash, the listing and file hashes were not independently verified here. A later index snapshot may not reveal overwritten, removed or unindexed material and does not alone prove historical availability or complete revision history. The reported check date is later than the session date available to the assistant. Earlier bounded SEC research also found no superseding Q2 filing in the examined items, without proving completeness. Rights and methodology remain separate gates; no scoring admission is implied.

## Field-to-engine mapping for review

All numbers below are percent except PAT, are standalone Q2 unless stated, and are manually transcribed/researched, not authenticated production inputs. The IR PDF has rounded 3.3% IEA NIM; the 3.32% figure is the separately sourced release/presentation figure. `BM-003` requires IEA basis, not 3.16% total-assets NIM.

| Reported field | Candidate W10/Banking target | Pilot value and basis | Admission status |
|---|---|---|---|
| ROA | BM-001 | Presentation 1.78%; filing 0.45% nonannualized | Reported figures distinct; averaging and annualisation not documented, no quarterly W10 field. Not passed to W10. |
| ROE | BM-002 | Presentation 13.5% | Basis/annualisation unapproved; no quarterly W10 field. Not passed to W10. |
| NIM | BM-003 | 3.32% IEA; not 3.16% total assets | Denominator and averaging/annualisation not fully governed. |
| CASA | BM-004 | 31.6% period-end deposits | Not average CASA. |
| GNPA | BM-005 | 1.11% gross advances | All-advances ratio, not 0.87% excluding agriculture. |
| NNPA | BM-006 | 0.37% net advances | Different denominator from GNPA. |
| CET1 | BM-014 | 17.1%, Basel III, reported one decimal | Basis and precision need review. |
| CAR | BM-015 | 18.87% total CAR; release 18.9% | Not Tier 1 17.2%; precision differs. |
| PAT | supporting statement evidence, not an eighth ratio | ₹19,509.96 crore | PBT less tax reconciled from user image; not used to derive returns. |

The frozen Banking engine uses these BM IDs as its input keys; these descriptions do not constitute a qualification artifact. See `P2-SEC-EIGHT-FIELD-MAPPING.md` and `P2-NIM-BASIS-AND-SCORER-BOUNDARY.md` for source/perimeter detail.

## Executed current-only harness

`hdfc_q2_pilot_w11_harness.ts` passes six manually transcribed candidate metrics as **UNVALIDATED** under a real quarterly period to the actual existing W10 and W11 APIs. The issuer ID, identity, portfolio, metadata dates and other scaffolding come from synthetic test fixtures: they are explicitly not HDFC holding, source, permission or disclosure evidence. No real filing bytes are read, persisted or served. The harness leaves ROA/ROE out rather than assigning an unapproved annualisation and does not turn a quarter into an annual period. It supplies a throwing test executor: a counter proves it was not called. W10 currently selects annual periods only; consequently it identifies no annual period, returns `NOT_QUALIFIED`, and W11 returns `QUALIFICATION_NOT_QUALIFIED` with zero executions. **This is a useful integrated refusal test, not a quarterly W10/W11 implementation, not a real-source qualification, and not a score.**

Run from `iips-platform`:

```
./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_hdfc_q2_pilot_w11_harness.ts
```

The test passed 1/1; independent strict TypeScript checking of the harness and test passed. The 135-day rule is documented for the candidate design; actual annual W10 is not claimed to enforce it for quarters.

## Decision proposed — NOT approved

For the owner and independent reviewer to consider: use issuer-reported presentation ROA and ROE and IEA NIM at displayed precision, without recomputing/annualising them, explicitly document that their averaging/day-count details are unknown, and use the existing ratio definitions for period-end measures. Determine whether frozen annual Banking thresholds can be applied to these reported quarterly ratios and whether neutral missing pillars are acceptable. This is a proposed pilot assumption only, not a statement that the issuer uses any specific formula or that the methodology/calibration is suitable. Reject/modify/approve explicitly; without approval maintain `PILOT_UNAPPROVED_METHODOLOGY`.

## Engineering gap and next work

The essential blocker is now concrete: W10 has no direct reported quarterly ROA/ROE contract or quarter qualification, and W11 requires its annual qualification. Implement a separately versioned **non-production** quarterly mapper/qualification and an isolated W11-compatible execution bridge with exact EOD/source/holding bindings, without feeding quarterly amounts to annual derivations. Only after the owner has made a policy decision, sources and identity are checked for the bounded EOD, and independent review is recorded may a policy-approved *quarantined* score be contemplated. No production route or live/non-production scoring admission is enabled by this report.

## Later owner-directed policy and shadow implementation

The proposed **reported-ratio-only provisional pilot policy** above has now been adopted by the pilot owner, with silent annualisation explicitly prohibited and frozen thresholds flagged `UNVALIDATED_FOR_INTERIM`. This supersedes the earlier statement that no pilot policy decision existed; it does not approve a formula, threshold calibration, score, production routing or independent review. An isolated `quarterly-qualification-v1` → W11-shaped `w11-quarterly-bridge-v1` now emits `SHADOW_QUARANTINED` records for consistent caller assertions, without invoking certified W10/W11 or a scorer. See `P2-SHADOW-QUARTERLY-PILOT-V1.md` for precise limits, test evidence, and independent-review scope.
