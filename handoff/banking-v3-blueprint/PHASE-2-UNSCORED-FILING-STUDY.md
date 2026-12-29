# Phase 2 unscored Banking filing-metrics study

Baseline: commit `e357b01`, `PHASE-2-FIELD-COVERAGE.csv` SHA-256 `4e643d79af28bdaaa020a5747d3c7f2306e92664ce76437eab94327379b354f2`; checked byte-for-byte against the committed blob. The reapplication recreated the 123/53/16 counts but did not prove byte identity to the earlier lost artifact. This is an inventory-presence study, not a Phase 1 candidate-readiness determination or basis approval. Valuation is **withheld** and no composite, renormalisation, zero substitution, neutral 50, threshold or weight is produced.

## Pillar-level triage

| Pillar / bucket | AVAILABLE | AMBIGUOUS | MISSING | Primary reason or caveat |
|---|---:|---:|---:|---|
| Profitability | 46 | 2 | 0 | Unverified SBI discrete ROE; reported NIM bases differ. |
| Funding | 10 | 6 | 0 | Quarter-end / average and denominator / source review. |
| Asset quality | 24 | 8 | 0 | SBI source/advances denominators unverified. |
| Capital | 8 | 24 | 0 | RWA and profit-inclusion treatment / source review. |
| Growth | 15 | 1 | 0 | AU Q3 gross advances vs gross-loan-portfolio basis. |
| Efficiency | 16 | 0 | 0 | Reported values available; core and adjustment bases differ. |
| Valuation — BVPS | 4 | 12 | 0 | Per-ordinary-share basis and source review. |
| Valuation — close | 0 | 0 | 16 | All closes withheld; no sourced price records. |

AVAILABLE means an issuer-reported value was identified under the offline inventory policy, not that it satisfies the stricter Phase 1 formula, structural or provenance checks. Valuation remains withheld even though four AU BVPS values are inventory AVAILABLE; their share-class, capital composition and matching price still need evidence.

## Ambiguity by bank and quarter

Cells are the number of ambiguous financial fields. The separate `PHASE-2-UNSCORED-STUDY-TRIAGE.csv` has one row per ambiguous bank/quarter/field with the primary review group, source and exact prior inventory reason. Each bank-quarter also has one MISSING market close.

| Bank | Q3 FY26 | Q4 FY26 | Q1 FY27 | Q2 FY27 |
|---|---:|---:|---:|---:|
| HDFC_Bank | 3 | 3 | 4 | 3 |
| ICICI_Bank | 1 | 1 | 1 | 1 |
| SBI | 7 | 7 | 6 | 6 |
| AU_SFB | 4 | 2 | 2 | 2 |

| Primary reason group | Rows | Interpretation |
|---|---:|---|
| MACHINE_REFERENCE_UNVERIFIED | 41 | Potential disclosure-map/source-review candidate, not proof the value exists or that wording alone resolves it. |
| CAPITAL_PROFIT_TREATMENT_OR_RWA_UNVERIFIED | 8 | Reported HDFC capital figures; RWA and profit treatment remain unverified. |
| BVPS_PER_SHARE_OR_SHARE_CLASS_UNPROVEN | 4 | ICICI book-value labels are not established as per ordinary share; do not presume a mismatch or a valid BVPS. |

**HDFC Q4 FY26 dividend evidence:** `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_Results.pdf`, physical page 7, note 8, states that the proposed final dividend's effect was reckoned in determining capital funds for the capital adequacy ratio. This answers that specific dividend-treatment question, but does not independently establish the full profit-inclusion or CET1 numerator basis. Both Q4 capital rows remain AMBIGUOUS; no inventory state changes.

## Basis and comparability limitations

- HDFC reported NIM on **total assets** is a known mismatch with the Phase 1 IEA candidate basis; do not use inventory AVAILABLE as permission to substitute. ICICI NIM denominator remains unestablished. AU IEA includes off-book assets, and SBI whole-bank NIM is not its domestic NIM. These are not automatically cross-bank comparable.
- ICICI advances-based GNPA/NNPA and customer-assets ratios use different denominators. HDFC and AU available NPA rows have advances-based labels; SBI NPA values remain unverified. Similar labels do not establish as-of eligibility or full comparability.
- HDFC core cost-to-income, AU labour-code / CGFMU / guarantee-premium adjustments, and SBI or ICICI cost-to-income are not automatically interchangeable. AU Q4 59.2% and 58.6% refer to different adjustment bases. Verify quarterly rather than FY/YTD values.
- ICICI total-advances growth has not established candidate gross-advances equivalence; AU gross-loan-portfolio growth is distinct from gross advances. Capital profit and dividend treatments vary. End-period CASA is distinct from average CASA.
- The original 25-row date backfill contains tagged board-approval or presentation-cover date **claims**, not authenticated publication. ICICI Q4 capital cites a later Q1 presentation and must be blocked for any earlier as-of. The 2026-12-24 evaluation cutoff is hypothetical relative to the session-supplied current date; source/observation chronology remains unverified.

## Remaining blockers before Phase 2 calibration

1. Resolve or explicitly adjudicate the 53 ambiguous fields, including source, period, issuer/scope, RWA/profit treatment and per-ordinary-share BVPS; a disclosure map cannot repair a real basis difference.
2. Establish candidate-compatible definitions and comparability for AVAILABLE observations, with reported quarter versus FY/YTD and NIM, NPA, growth and efficiency bases kept separate. Demonstrate the required four comparable quarters per bank across at least three distinct archetypes, and obtain review before applying the Phase 2 exit gate.
3. Establish trustworthy source provenance, hash claims, pinned as-of, publication/observation ordering, scope, identity and restatement/corporate-action coverage. Resolve the clock/timestamp inconsistency and the later ICICI Q4 citation before relying on those observations.
4. **Valuation/full-gate blocker:** all 16 date-aligned market closes remain missing. Obtain separate sourced closes, security/share-class joins and corporate-action evidence. This does not prevent the present unscored filing study; it prevents a complete valuation input and full candidate observation.

Manifest newline mismatch is a **non-blocking hygiene item** for this study: both existing manifests parse to the same 43 records, but one has a final CRLF and their bytes differ. It does not authenticate the evidence or replace the provenance checks above. No manifest or history was rewritten.
