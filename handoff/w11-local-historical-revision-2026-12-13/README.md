# W11 local historical revision experiment

## Result

The shared W10/W11 path remains unchanged and **is not safe to claim as point-in-time correct**. In the existing W10 path, `qualifyIssuerToEngines` calls `selectSeries` without an as-of filter; `preferRestated` selects a restatement before W11 execution even when its filed date is after the requested date. A fictional reproduction yields ROA 2 and composite 69.7 on 2026-09-30 when a 2026-10-01 revision is supplied, versus ROA 1 and composite 65.1 without it.

This folder adds a **separate fictional-only local bridge**, not a patch to shared W10/W11, not a route and not an authorized real-data backtest. It selects from asserted publication dates before calling a separate local fictional leaf guard and the real W11 implementation. The guard rejects future/unverified leaf sources, ambiguous operating metrics and unsupported derived lineage; the bridge rejects missing/duplicate source-date claims, ambiguous roots, forks, broken links and same-day revision ordering. An explicitly linked revision with a later asserted public calendar date becomes eligible at that date's EOD. The local selector does not mutate input snapshots.

The tests exercise fictional annual data: the 2026-09-30 original is selected despite a future restatement, and the linked restatement is selected on its claimed 2026-10-01 EOD. Exact outputs above reproduce fixture behavior only. The tests also cover reversed input order, delayed publication, missing/duplicate evidence, ambiguous revisions and future leaf provenance.

A second fictional probe found that direct W11 accepts a portfolio revision whose `observedAt` is after the requested EOD. The local guard now requires a valid **date-only** portfolio observation no later than EOD; timestamps are refused rather than silently converted to an India date. A matching or earlier observation date is necessary but does not establish what the holdings actually were at EOD. This check does not modify shared W11.

A third fictional probe confirms direct W11 can execute with a malformed operating-metric `observedAt`. For admitted operating metrics the local guard now requires a valid date-only observation on or before EOD, and rejects timestamps rather than guessing their India calendar date. This is separate from the caller-asserted publication-date check: an observation date alone does not establish publication, and a public date alone does not resolve a conflicting later or malformed observation date. The direct W11 behavior remains unchanged.

## Limits

- A `filedAt` value or a caller-supplied public date is not proof of historical publication timing. This experiment cannot discover omitted versions. Same-day eligibility is an EOD calendar-date convention, not intraday evidence.
- Checking a leaf's source reference and date does not prove the cell value was taken from that source. Derived lineage is refused, not verified. The broader W10/W11 inputs include other evidence types that this fixture does not establish as point-in-time safe.
- Shared W10/W11 were deliberately not altered: doing so would affect shared scoring beyond the user's local offline scope. No UI, API, live or automated/shared route is enabled. Real source handling, identity, price and corporate-action timing require their own appropriate checks before any historical real-data use.
- Existing fixed HDFC and ICICI snapshots do not use W10/W11 and are unchanged. Quarterly thresholds remain unvalidated; neutral 50 pillars remain unmeasured.

## Verification

Initial focused W10/W11, fictional-bridge and fixed-snapshot tests: **111 passed**; platform `npm run typecheck` passed. The first strict handoff check exposed errors in older HDFC fixture dependencies. The local bridge now uses its own fictional leaf guard and date parser, leaving HDFC files unchanged; the strict TypeScript check of the new bridge, guard and tests **passes**. The revised bridge, existing synthetic guards and fixed-snapshot checks pass **21/21**, including regressions for future portfolio observations and malformed/future metric observation dates. No full suite was run.

Run the focused experiment:

```sh
iips-platform/node_modules/.bin/tsx --test handoff/w11-local-historical-revision-2026-12-13/test_fictional_revision_bridge.ts
```
