# Consumer population provenance and input inventory

**Working candidate only; not a gate entry, completed audit or freeze.** Candidate canonical digest: `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`.

## Population-wide mechanical review

- All **14** records' bound local base artifacts and, where present, supplements reproduce their SHA-256 seals and links. All 14 active inputs and scores match the candidate to `1e-10` numeric tolerance. There are **43 populated** and **55 withheld** engine values; each withheld value has a recorded explanation. An explanation is not a certified genuine NA.
- The **30 archived PDFs** were reread from the evidence commit and all match their pinned SHA-256 hashes (645,065,801 bytes). This establishes byte identity, **not** filing release timing, source interpretation or complete market/corporate-action coverage.
- Twelve records retain pilot classification assumptions; Avenue and Jubilant have provisional page signals. Issuer activity descriptions were source-checked for the three sampled records, but these classifications are not fully certified.
- The population-level zero-estimate status remains **unknown**. A matching file seal, a row calculation, or an absence of an `estimated` flag does not establish it. In particular, HUL's contribution is computed from disclosed rounded rates; it is not an undisclosed precise contribution, and its scope/rounding qualification is recorded. The HUL FY25 P/E source timing and share-action coverage remain unverified. Jubilant discontinued-operation scope remains conditional. These should be assessed on their facts, not converted automatically into estimates or zeros.

`consumer-population-provenance.json` lists each record's active artifacts, mapper, fields, missing explanations and score check. `consumer-population-source-integrity.json` lists the PDF hashes and byte counts.

## Input denominator and sampled comparisons

The candidate has 43 populated **engine metrics**, but a metric is not the same as its source inputs. `consumer-formula-input-inventory.json` builds an explicit **proposed**, not universally mandated, denominator: one numeric source-term occurrence per target record and period, counted once when multiple metrics in that record reuse it. Revenue components and borrowing-note components are split. It excludes nonnumeric classification, publication dates, missing reasons and policy inputs.

| Measure | Count |
|---|---:|
| Population, per-record numeric input-term occurrences | 248 |
| Occurrences used in the independently rederived sample metrics | 75 (30.24%) |
| Sensitivity: distinct issuer/period/named-term keys | 171 population; 75 sample (43.86%) |

The second count is a deduplication sensitivity, not a count of physical filing rows. Crucially, **75 is coverage of modeled terms used by independently recalculated metrics, not 75 separately matched candidate raw terms**. The method and deduplication rule must remain explicit: the published 20%-of-inputs language does not specify this exact denominator. It is not a 100% complete-audit agreement claim.

To move beyond metric-level matches, the sample check now compares **57 normalized recorded terms or components individually** with independent PDF extraction: **57/57 match**. These include annual normalized revenue/PBT/finance/depreciation, capital components and HUL's printed rates. Some compared values are subtotals or derived components, not separate raw filing rows; thus 57 cannot simply be divided by 248 to claim the formal raw-input floor. The sample's **12/12 derived engine metrics** also match. `consumer-lookback-sample-independent-check.json` contains both comparisons and source pages. The same source material and earlier exploratory work were used; no blind or second-human audit is claimed.

## Remaining substantive work

Complete the full-record and population source/estimate review, including timing and HUL's P/E action coverage; establish how the historical research observation cutoff relates to the runtime's 200-day freshness rule without silently changing either; and reconcile the audit-input counting basis and Consumer plan/executor differences. Only then can a real Consumer admission/freeze verifier be applied. A working candidate, 12/12 metric arithmetic or a 30.24% modeled coverage calculation does not itself enter E-06.

Reproduction: `cd iips-platform && npx tsx scripts/consumer-population-provenance.ts`; `python -B scripts/consumer_population_source_integrity.py`; `python -B scripts/consumer_formula_input_inventory.py`; and the direct PDF command documented in `CONSUMER-LOOKBACK-SAMPLE-INDEPENDENT-CHECK.md`. Three denominator negative-control tests and three source-check tests passed; platform typecheck passed. No gate/state or Hospitality files were changed.
