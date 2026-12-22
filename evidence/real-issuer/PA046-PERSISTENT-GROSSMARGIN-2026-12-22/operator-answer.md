# PA 046 operator answer — Persistent Systems gross-margin proof (received 2026-12-22)

**Verdict: NEITHER — absence path.** The operator's inspection of the issuer's own audited Ind AS
consolidated statement of profit and loss found **no cost of revenue/services line and no gross profit
line**: expenses are classified by nature. Per the extraction contract (`intake-request.json`,
`acceptableOutcomes`), this is the explicit **ABSENT** verdict — `TM_GROSS_MARGIN_PCT` stays
`MISSING` (`FIELD_METRIC_ABSENT`) for this issuer. **No number, ratio or Schedule III inference is
staged anywhere in this bundle.**

## The extract as supplied by the operator (2026-12-22)

- gross_margin_pct: **NOT REPORTED (null)**
- Basis: consolidated, Ind AS, year ended 31 March 2026, ₹ million
- File: https://www.persistent.com/wp-content/uploads/2026/04/Consolidated-Financial-Statements-FY2025-26.pdf
- Page: "Consolidated Statement of Profit and Loss" (about PDF p.13; **counted, not confirmed: verify**)
- Copy read: retrieved 2026-12-21 13:24 UTC (stored copy)
- sourceDigest: not supplied (operator read a stored copy; URL + page cited above)

| Line | FY26 | FY25 |
|---|---|---|
| Revenue from operations | 147,484.49 | 119,387.17 |
| Employee benefits expense | 79,495.42 | 68,737.17 |
| Subcontracting costs | 21,986.14 | 17,491.65 |
| Finance costs | 726.82 | 671.29 |
| Depreciation and amortisation | 4,029.50 | 3,069.10 |
| Other expenses | 18,048.50 | 12,576.42 |
| Total expenses | 124,286.38 | 102,545.63 |

No derived figure is staged: any gross margin here would require allocating expenses, which is a
guess — exactly what `explicitlyForbidden` rules out.

## Backup nomination

HCL Technologies' Ind AS statement is **also by nature** (employee benefits, outsourcing costs, …),
so it does not supply a reported gross margin either. The backup path is therefore closed on the
same verdict; no second extract is owed.

## Consequences (recorded, not ruled here)

1. The PA 046 **value path cannot be proven from a by-nature Ind AS presentation** — for Persistent
   (and HCL) the only correct posture is the absence path the mapping already encodes
   ("undisclosed issuers remain `MISSING` (`FIELD_METRIC_ABSENT`) rather than approximated").
2. Whether `grossMargin` should gain an explicit **by-nature → NOT_REPORTED/NA applicability rule**
   (rather than staying a permanent `MISSING` blocker for such issuers) is a **PA decision**, not
   executed in this bundle.
3. The Infosys side is unchanged: its Ind AS presentation is by nature too; the IFRS gross-profit
   figure it does report is staged only in the D1 refresh inputs at its own true period
   (Q2 FY27, `TM_GROSS_MARGIN_PCT` 31.07 @ 2026-09-30) and never substitutes for an FY26 Ind AS
   figure — see `A1-INFOSYS-SUBSEGMENT-2026-12-22/`.

## Boundaries

No Schedule III grouping, no functional-cost reclassification, no derived substitute, no number
staged before the operator's answer, no filing ingested (an ABSENT verdict needs no ingest —
`onArrival`'s new-bundle + re-run step applies to a value-path extract, which did not arrive).
`technology-calibration-*` untouched; REL-1 / S4-R2 / S4-R3 untouched.
