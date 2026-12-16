# Consumer V3 resilience and debt recheck

**Status: local diagnostic; E-06 NOT ENTERED; no selection, seal, freeze, gate/state change or independent source audit.** The user's latest update says they reviewed Marico consolidated/volume co-occurrences and screened additional candidates for P/E; those claims have not been independently replayed here, and they do not change the existing pool.

## Margin resilience: actual FieldResolver replay

`iips-platform/scripts/consumer-resilience-pool-check.ts` first runs the existing pinned-pool local `auditData` and then supplies each of the 9 existing resilience histories to `FieldResolver`'s `MARGIN_RESILIENCE_INDEX`. Each resolver output matched the corresponding pool metric rounded to its six-decimal output precision. The local histories use 3 or 4 consecutive annual consolidated EBITDA margins ending in the observation period, not 3 arbitrarily selected years. EBITDA is PBT plus finance costs plus depreciation/amortisation, divided by revenue from operations. The resolver requires 3–5 consecutive years and positive mean, uses population standard deviation, then clamps `1 − SD/mean` to [0,1]. Exact margins, years and resolver notes are in `resilience-field-resolver-replay.json`.

| Issuer | FY25 (FY23–FY25) | FY26 (FY23–FY26) |
|---|---:|---:|
| HUL | 0.974985 | withheld: comparable continuing-operation history not established |
| Dabur | 0.988780 | 0.990067 |
| Asian Paints, corrected revenues | 0.893817 | 0.908170 |
| Britannia | 0.954852 | 0.959293 |
| Marico | 0.952307 | 0.927866 |

All 9 are >0.8, so none provides a crossing. Marico FY23 is the original India annual report; FY24–FY26 use the corrected replacement reports. HUL FY26 and Nestlé transition histories are withheld on comparability; DMart and Jubilant have only one active observation each in this pool. This replay does not establish that no other usable history exists anywhere in the filings; it covers the **available local, active, pinned histories** only. It does not freshly read the PDF bytes, independently verify extracted statements, establish all dates for live qualification, validate classifications or certify zero-estimates.

Reproduce from repository root **only after copying the handoff directory and script to the machine**:

```
npx --yes tsx@4.20.6 iips-platform/scripts/consumer-resilience-pool-check.ts
```

## Gross debt/EBITDA

The W07 aggregate requires same-instant short-term borrowings excluding separately represented maturities, current maturities, long-term borrowings and lease liabilities, each present or explicitly nil by disclosure; it is gross debt, not net debt. The `GROSS_DEBT_TO_EBITDA_X` resolver refuses missing aggregate components, mismatched balance-sheet instants, and nonpositive EBITDA. Figures must also have compatible scope with EBITDA. A dash or absent line is not by itself a disclosed zero.

The only 4 debt ratios already in the local pool are Asian Paints FY25/FY26 `0.360311×` / `0.528956×` and Britannia FY25/FY26 `0.368931×` / `0.369220×`: all below 1.5× and none independently audited. HUL, Dabur, Nestlé, Marico, DMart and Jubilant do not have accepted debt values in the current local inventory. That absence means **unresolved**, not zero and not proof their actual ratios are below 1.5×.

Jubilant FY25 is the relevant lead: replayed pinned sensitivity shows 2.668112–2.695042× in four scenarios. These are not admissible observations. The bank/book overdraft's classification, held-for-sale liabilities and alignment between balance-sheet debt and continuing/total EBITDA remain unresolved. The user confirmed the held-for-sale `other current liabilities` are not itemized; discontinued expense components are undisaggregated. No classification or nil can be inferred, and a total-operation proxy cannot be silently mixed with the existing continuing-operation observation. Dabur has unresolved current maturity components despite a reconciled subtotal; DMart lacks established nil borrowings. The reviewed traces do not establish valid >1.5× inputs for the remaining cohort, but this is not an exhaustive fresh search of every filing.

## Result and boundaries

Neither recheck produces an **admissible** new crossing in the current dataset. Existing local pool remains 14 observations, 43 metric values and 3/7 *provisional* family crossings; the unresolved families are debt, price contribution, resilience and P/E. `E-06` remains not entered. Source identity replays and formula checks are not an independent input audit; the ≥20% input re-derivation / 100% agreement, zero-estimate and classification checks and Consumer-specific freeze are still outstanding. No claim is made that new evidence is impossible in the archive.
