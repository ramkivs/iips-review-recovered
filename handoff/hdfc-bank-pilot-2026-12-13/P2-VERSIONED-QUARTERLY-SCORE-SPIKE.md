# Versioned quarterly scoring experiment — fictional only

## Progress

`banking_versioned_score_spike.ts` connects a date-only snapshot selector to `banking_quarterly_score_spike.ts`, which performs the required eight-field checks before invoking the unchanged Banking score engine. For a fictional issuer, it selects the most recent public standalone quarter, or the requested pinned quarter, **before** values are passed to the engine. A future restatement is excluded for the earlier as-of date. Multiple already-public versions, unknown publication dates, invalid chronology, reused version IDs, incomplete latest inputs or stale quarters withhold instead of guessing or falling back. The score remains explicitly synthetic, with neutral pillars disclosed.

The accompanying `test_banking_versioned_score_spike.ts` exercises those cases, including a changed fictional ROA in a future version; the earlier as-of score remains unchanged. It checks field dates independently of snapshot dates, input scope/issuer and permission assertions. Combined with six quarterly adapter tests, **16/16 pass**. The guard only checks the issuer label; it cannot authenticate inputs as fictional, or form a security boundary.

## Boundaries

This is a handoff experiment, **not** an integration with production W10/W11, not a fix to their restatement lookahead, not qualification, admission or an HDFC score. It cannot prove supplied source dates, provenance, rights, completeness of the source history, or that the latest version has not been omitted. Metrics can be copied into a snapshot by the caller; their actual extraction/version linkage has not been verified. A same-day snapshot and metric are eligible for the end-of-day design, not earlier trading. The separate Python evidence-linkage experiment tests local manifests but has not been integrated here. Assertions or basis labels cannot establish actual source definitions. The prior user-supplied manual review remains valid for the specific observed image cells; it is not discarded.

## Actual next steps

- Confirm primary-source quarterly ROA/ROE/NIM definitions; current issuer results and presentation distinguish reported values but retrieved material does not demonstrate the precise averaging or annualisation convention. Search for FY26 annual definitions does not establish FY27 quarterly methods. Related HDFC Limited/HDFC AMC disclosures concern different entities and cannot substitute for HDFC Bank.
- Design a separately versioned production path that retains immutable original/revised source records, validates EOD dates and selects issuer/scope/period/version before both normalized values and operating metrics reach W10/W11; integrate owner identity and actual source/evidence rights. Preserve existing sector behavior and frozen Banking engine.
- Independently validate suitability of the frozen thresholds for the chosen quarterly basis. Calibrate only with a properly sourced, representative multi-bank sample, not HDFC alone. Source rights, reproducibility and identity remain separate gates.

Run from `iips-platform`:

```
./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_banking_versioned_score_spike.ts ../handoff/hdfc-bank-pilot-2026-12-13/test_banking_quarterly_score_spike.ts
```
