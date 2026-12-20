# W11 EOD prefilter: controlled fixture experiment

## What changed

`w11_eod_prefilter_fixture.ts` is an isolated test helper in handoff, not a production import. It exercises the **actual W11 execution function** on the existing fictional annual Banking dataset, after prefiltering period records and operating-metric records by separately supplied calendar-date evidence. It does not reuse `filedAt` or `observedAt` as proof of publication. At the fictional earlier as-of date it excludes a later restatement before W11 can select it. Multiple public period or metric versions, missing/ambiguous date evidence, bad chronology and unasserted permissions withhold before execution. If a required metric is not yet public, W11's existing qualification refuses rather than scoring a missing metric. Dates are end-of-day only.

The test-only bridge enables W10's **existing annual closing-balance deviation** to exercise current W11. This is NOT the proposed standalone quarterly methodology, not approval of that deviation for HDFC, and not a production fix. The synthetic input is the W10 test issuer and existing consolidated annual fixture. The existing lookahead in unmodified W10/W11 remains real for the controlled scenario in [P5 trace](P5-INGESTION-AND-RESTATEMENT-TRACE.md). No company data is ingested or scored.

## Proven and unproven

The fixture's future revision changes the profit in the existing regression probe; this experiment returns the original fictional ROA 1 and composite 65.1 at the earlier as-of. On the day the revision becomes public it conservatively refuses both versions instead of pretending to know which wins. Duplicate public metric versions refuse. Five automated tests pass.

Caller-supplied source IDs, dates and rights flags are only assertions. The helper cannot independently authenticate source identities, dates or rights; detect omitted revisions; validate individual normalized leaves or `derived` dependencies; prevent already-corrected values from being mislabeled as originals; authenticate holding ownership; enforce all source lineage or protect unrelated issuers. It ignores other possible date-sensitive price/corporate-action data and does not establish completeness of a dataset or work safely as a general-purpose prefilter. The fixture-issuer label is not a security boundary. Production integration requires a governed, version-aware mapping for **every used input and derived leaf**, authenticated evidence and regression/security review; copying this helper into W11 is unsafe. It uses no external data and stores no PDF.

## Verification

From `iips-platform`: `./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_w11_eod_prefilter_fixture.ts` — **5/5 passed**. This adds end-to-end W11 fixture evidence to the separate synthetic quarterly score/selection spike, but they remain separate experiments and no qualified quarterly W11 path is established.
