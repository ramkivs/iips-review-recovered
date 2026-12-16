# Consumer E-06 — integrated audit ledger and EBITDA perimeter check

**E-06 remains NOT ENTERED.** No local observation/seal, gate/state, or Hospitality artifact was changed; no new input or independent-audit pass is claimed.

## One record-level ledger for the work already done

`consumer-record-audit-ledger.json` brings the fixed proposed 9-of-14 sample and its **27 populated metrics** together, pinned to the original pool and sample plan. It executes each source calculation/check again; it does not rely on manually transcribed summaries. The ledger records for every sampled record which metrics were checked, the method, unresolved conditions, separately recomputed outputs, and the still-missing record-level checks.

| Status of metric comparison | Count | Meaning |
|---|---:|---|
| Labelled P&L row and arithmetic match | 20 | Partial input checks only; timing, classification, sources and record completeness remain to be checked. |
| Asian Paints capital subtotal arithmetic matches | 4 | W07 current-maturity decomposition and note interpretation are not independently complete. |
| HUL arithmetic matches, subject to evidence/precision | 2 | P/E requires timely profit and complete action coverage; 20% contribution requires basis and precision treatment. |
| HUL resilience: scope review required | 1 | FY23 continuing/total operation discrepancy must be resolved without assuming missing component values. |

All nine sampled records' outputs match in the separately implemented Python/Decimal scoring evaluator. That evaluator consumes the **same candidate inputs and calibration**, so it does not validate the source inputs or make a full record audit. **Completed independent record audits: 0. Agreement percentage: not measurable.** The 26 numerical comparisons are not 26 passing observations. Original PDF bytes were not available in Arena; the Windows script reported their hashes and supplied the page text.

## A real plan/code wording conflict — do not hide it

The historical `W11-DW-CONSUMER-E06-EVIDENCE-PLAN-2026-12-04.md` table describes EBITDA margin as `EBITDA / total income`. In contrast, the live `EBITDA_MARGIN_PCT` contract in `mapping.ts` and `FieldResolver` in `resolve.ts` explicitly use **`100 × EBITDA / REVENUE_FROM_OPERATIONS`**. These are not interchangeable when other income is present. The existing 14-candidate calculations use the latter. This note records the inconsistency; it does not rewrite the historical plan, change a calibration, claim an approval or silently change any result.

`consumer-ebitda-perimeter-check.json` executes the actual Consumer `FieldResolver` using three source-derived, diagnostic input sets:

| FY25 case | Resolver: operating-revenue denominator | Total-income sensitivity, not contract output |
|---|---:|---:|
| Avenue Supermarts | 7.769191% | 7.752954% |
| HUL | 25.609544% | 25.203468% |
| Asian Paints | 18.747423% | 18.436068% |

The values on the left agree with the current mapping/resolver to six decimals. The totals and source values were previously read from the supplied extracts. The resolver's diagnostic filing timestamp is **hypothetical**, solely to run the code; it does not prove publication time or source admissibility. The final Consumer audit and any freeze must bind the actual metric contract and make this discrepancy explicit; a score or gate change cannot be inferred from the table.

## Next technical work

Complete source interpretation and independent audit for the selected records, including 7 distinct statuses above, source timing, classification, zero estimates and genuine NA; use `consumerAuditAdapter.ts` for transcript consistency but do not equate matching claims with a passed audit. Implement the actual Consumer freeze/gate-evidence path; the current source-bound snapshot remains `NOT_A_GATE_FREEZE`. Independently resolve the three HUL issues using the existing archive where possible. If HUL P/E or price contribution is not admissible, the active pool loses a populated family until a valid replacement is admitted. V-09 threshold crossings remain a separate exit requirement.

## Verification

- `PYTHONPATH=scripts python -B -m unittest scripts/test_consumer_record_filing_checks.py -v`: **8/8 passed**, including ledger coverage, refusal to count partial comparisons as record audits, independent output evaluation and the HUL scope discrepancy.
- `tsx iips-platform/scripts/consumer-ebitda-perimeter-check.ts`: three actual `FieldResolver` outputs match the operating-revenue basis.
- Candidate/transcript/sampler tests previously passed **11/11** and platform typecheck passed. None of the tests enters a gate or proves real-source admissibility.
