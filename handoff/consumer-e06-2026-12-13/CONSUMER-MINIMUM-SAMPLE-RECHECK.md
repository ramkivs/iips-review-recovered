# Consumer E-06 — four-record source recheck

**Status: partial, not an audit or gate entry.** This is a rerun against the existing operator-supplied source extracts and the same pinned 14-record working pool. No additional scan or upload was used. The sample was proposed after earlier exploratory reviews, and is not a precommitted final sample.

| Candidate | Populated metric | Independently recomputed from supplied extract | Outcome |
|---|---|---:|---|
| Avenue FY25 | EBITDA margin | 7.7691905310% | arithmetic matches; source/classification review open |
| Dabur FY25 | EBITDA margin | 22.8207391653% | arithmetic matches |
| Dabur FY25 | Revenue growth | 1.2824884856% | arithmetic matches |
| Dabur FY25 | Margin resilience | 0.9887804305 | arithmetic matches; full eligible lookback open |
| Dabur FY26 | EBITDA margin | 23.0035542734% | arithmetic matches |
| Dabur FY26 | Revenue growth | 5.0105507483% | arithmetic matches |
| Dabur FY26 | Margin resilience | 0.9900673993 | arithmetic matches; full eligible lookback open |
| HUL FY26 | EBITDA margin | 24.1282496743% | arithmetic matches; scope review open |
| HUL FY26 | Price contribution | 20% | **conditional**: disclosed 5% sales/4% volume arithmetic matches; basis and precision unresolved |

All nine candidate metric numbers match Decimal arithmetic using the checked source-extract rows; one is explicitly conditional on unresolved scope/precision. This is **not nine admitted inputs or 100% audit agreement**. Source PDF bytes have not been reread here; extract/page provenance, classification, reporting and publication dates, complete eligible lookback, missing/NA dispositions and zero-estimate status are not established for these records. In particular, whole-percent rounding for HUL could affect the scoring band under the hypothetical scenarios previously documented, and the method/eligibility of the disclosed underlying series must be reviewed. Do not substitute reported P&L growth for underlying sales growth.

The candidate set and proposal are byte-pinned. The proposed four records contain nine of 43 populated engine metrics. That is not proven to represent 20% of independently re-derived raw filing terms; different metrics reuse source terms and the underlying input universe has not been inventoried. No audit percentage or independent-person claim is made. The proposed methodological interpretation of independence has not been adopted as a governance change.

`python -B scripts/consumer_minimum_sample_recheck.py` re-runs `consumer_record_audit_filing_check.py`, `consumer_dabur_fy25_recheck.py`, and `consumer_hul_remaining_checks.py`, refuses changed pool/proposal digests, missing sample fields, nonmatching values and invalid numerics, and emits `consumer-minimum-sample-recheck.json`. It reuses prior extracts and checks rather than independently authenticating PDFs. The three source checks have their own pinned extract inputs. Twenty targeted Python tests passed, including six new tests for the sample recheck and refusal behavior.

## What this settles and what remains

- The proposed smaller sample is concretely checked: the nine numeric comparisons do not require another user script. It remains a proposal, not a final sample for a selected source-bound dataset.
- HUL FY26 is still the only populated price-contribution family in the current pool; unresolved eligibility cannot be hidden by passing the arithmetic. Dabur's extra FY22 comparative is a lookback sensitivity, not an admitted annual observation.
- A 14-record source-byte-bound snapshot is not yet possible from these extracts alone: original PDF bytes live outside this workspace and identity/metric citations and interpretation need completion. The existing report's hashes verify the received extract, not independently the original PDF bytes.
- The open design issues (independence definition, raw-input denominator, plan/executor NA and model requirements) and a functional Consumer verifier/writer remain. No gate or state files have been edited. E-06 remains NOT ENTERED.
