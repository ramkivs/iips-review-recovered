# Consumer FCF yield — defer to v3.1.0

## Decision

Consumer v3.0.0 remains frozen as entered for E-06 under `CONSUMER-E06-ADM-2026-12-16`. Defer a Consumer FCF-yield scoring proposal to v3.1.0; do not add an FCF-yield pillar or family to v3.0.0, or flip the Consumer v1 registry row. No change to Hospitality follows from this decision.

`consumer-fcf-sensitivity.json`, `consumer-hul-fcf-sensitivity.json` and `CONSUMER-FCF-YIELD-PROPOSAL.md` are retained **only as non-binding diagnostic references**. Their Energy-derived 0%/3%/6% illustrative ladder is not a Consumer calibration, a decision to implement it, or a change to any frozen score. The example uses a specified capex assumption; it does not establish a universal capex definition or qualify the FCF yield for entry.

## Requirements for a future v3.1.0 proposal

1. Specify Consumer-calibrated yield bands and scores, not Energy's 0%/3%/6% ladder, with a reproducible rationale and boundary behavior including negative yield.
2. Specify capex perimeter explicitly: PPE plus intangibles versus PPE-only; treatment of disposals, acquisitions and other components; and continuing-only versus consolidated operating and capital cash flows. Do not silently mix perimeters.
3. Specify minimum populated-pillar coverage guardrails to prevent distortion from thin-pillar renormalisation; identify behavior when the minimum or individual inputs are missing.
4. Preserve the approved derivation's closing-share, R-6 price, currency, timing and corporate-action safeguards; do not treat missing values as zero or use diluted shares as a substitute.
5. Use a version-specific contract and assessment. Measure score and qualification effects and explicitly reassess any affected E-06 evidence; neither the v3.0.0 freeze nor prior entry automatically carries forward to a changed scoring version.

The adjudication readiness summary for the unchanged v3.0.0 dataset is `CONSUMER-V3-E06-ADJUDICATION-READINESS.md`.
