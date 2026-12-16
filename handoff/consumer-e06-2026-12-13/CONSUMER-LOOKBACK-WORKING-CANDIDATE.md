# Consumer lookback working candidate

**Status: local working candidate, not admitted or frozen.** This supersedes the prior note's erroneous implication that the absence of FY21 annual reports blocks use of four years. The rule prefers five and accepts at least three consecutive periods. Five is not a prerequisite. The dataset is still not a complete source-admitted, audited E-06 dataset.

## Basis and execution

The working observation cutoff is **2026-12-04**, matching the existing acquisition-window reference. It is a dataset observation cutoff, not the date of every price or filing. The source publication/availability evidence has not been fully established. At that actual date the qualification resolver's 200-day P&L freshness rule returns **STALE** for all eight rebuilt records, including FY26. To check the arithmetic, the same real resolver was also run with a period-relative diagnostic date of September 1 following each fiscal year-end. The working dataset does **not** assert that diagnostic date is a verified filing time or that the values pass the runtime freshness check at the dataset cutoff. Freshness applicability for this historical research dataset requires a policy determination; it cannot be silently ignored.

For Asian Paints, Britannia, Dabur and Marico, the newest available consecutive archive-backed consolidated series are FY22–FY25 (four periods) and FY22–FY26 (five). FY21 is not included because its required terms were not established in the supplied archive; it is not claimed to be unfiled or unavailable elsewhere. The PDF-pinned extracted series, values and period-specific source locations are embedded in each reissued base artifact. Direct Decimal calculations were checked against the actual resolver to its six-place precision, and every record's score was replayed with the Consumer V3 engine.

| Issuer | FY25 resilience | FY26 resilience |
|---|---:|---:|
| Asian Paints | 0.883093 | 0.894473 |
| Britannia | 0.924066 | 0.932074 |
| Dabur | 0.984863 | 0.986435 |
| Marico | 0.929629 | 0.923478 |

The eight records and four applicable supplements were reissued and bound to a new 14-record candidate. All eight composites remained unchanged; all 14 candidate scores replayed. Records not reissued remain bound to their prior local artifacts.

## HUL and other missing histories

HUL FY25 remains at **0.974956**, on FY23–FY25, with FY23 taken from the FY24 reclassified comparative. That provides the three-year minimum on a reported comparable basis. FY22 in the FY23 filing is a continuing-operations presentation; the components needed to put it on the FY24 reclassified basis have not been established. The choice is not an assertion that five years are mandatory, that the missing components are zero, or that FY22 never existed. It is a conservative comparability decision for this working candidate, not an independent audit.

HUL FY26 remains withheld: the FY26 report presents FY25 and FY26 continuing operations after the ice-cream separation, whereas the earlier HUL records use a different perimeter; three comparable annual terms have not been established. Nestlé FY25/FY26, Avenue FY25 and Jubilant FY25 likewise retain the existing missing-history dispositions. These five are **withheld, not certified genuine NA**; their earlier disposition notes are not independent verification of every possible source.

## Recomputed prospective sample

`MINIMUM_HASH_V3` was rerun over the changed population and selected **Asian Paints FY25, Britannia FY26 and HUL FY26**. Three records satisfy this proposed selector's 20%-of-record and populated-engine-metric floors; they do not settle the independently re-derived raw-input denominator or constitute an audit. The sample is retrospective relative to earlier exploration and is not represented as blind/precommitted.

Candidate: `lookback-working-candidate/consumer_lookback_candidate.json`  
Canonical candidate digest: `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`  
Reproduce with `cd iips-platform && npx tsx scripts/consumer-lookback-reissue.ts` (requires the transient PyMuPDF dependency and the pinned evidence commit). Tests: three Python basis tests and three TypeScript replay/negative-control tests passed; platform typecheck passed. The script regenerates the eight direct-PDF histories rather than trusting the saved sensitivity JSON.

**Not claimed:** final as-of/timing admission, full lookback completeness for all 14, independent input re-derivation, zero estimates, complete audits, E-06 entry or a gate freeze. No governance/state or Hospitality files were changed.
