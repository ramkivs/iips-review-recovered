> **Update:** The Asian FY25 maturity decomposition has since been resolved against the original notes and actual W07/resolver. HUL FY26 disclosed-growth basis has an issue-level determination. See [capital and contribution determinations](CONSUMER-CAPITAL-AND-CONTRIBUTION-DETERMINATIONS.md). Full-record and dataset audit remain open.

# Consumer E-06: corrected HUL candidate and source audit progress

## HUL correction applied to a separate local candidate

The FY23 comparative in HUL's FY24 consolidated statement is explicitly reclassified and reports PBT **₹13,344 crore**. The old FY25 local base used ₹13,345 crore. The new separate local base uses the complete reclassified FY23 comparative from FY24 PDF p179 and resilience **0.9749557776230517**. It records the superseded source rather than deleting the trail.

The dependent FY25 P/E supplement has been **reissued and rebound to the new base**, and its earnings citation is corrected from PDF p370 to p371. Neither the P/E value (51.835968×) nor the V3 composite (76.7) changes. Both original files remain intact. The 14-record working candidate at `hul-fy25-corrected-local/consumer_corrected_pool_candidate.json` uses the reissued digests; it is **not an admitted or frozen dataset**.

- Corrected local base digest: `2ff944899e0b636075a915dd79f285f5cd8eb7a7f341494ae55386dd7e5315f4`
- Rebound local P/E supplement digest: `7e322113c66f39280f5ce8987fc0e1f21a3f537652b775d03d7d46ae7c97944d`
- Corrected working candidate digest: `af1bd0478c880688b18e2ed3eb3bf360db19fea1e9354d850e7ae6b0d9307616`

## Recomputed audit sample and original-source checks

Because changing a record changes the deterministic ranking, the previous Avenue/Dabur/HUL FY26 proposal is **not** carried forward as the sample for this candidate. `MINIMUM_HASH_V3` now selects four FY25 records: **Asian Paints, HUL, Marico and Nestlé India**. They contain **13 of 43 populated engine metric values** and 4 of 14 records. This is a deterministic working proposal selected after prior exploratory work, not a blinded or completed audit; 13 engine values are not automatically 20% of the underlying source-input universe.

A separate Python/Decimal pass reads original hash-verified PDFs from the evidence commit and re-derives all 13 sampled values:

- **10 P&L values match** the corrected candidate: three each for Asian Paints, HUL and Marico, plus Nestlé's EBITDA margin. Asian operating revenue includes product sales, service sales and other operating revenue. HUL's FY23 term comes from the FY24 reclassified comparative.
- **Three additional arithmetic values match conditionally:** Asian debt/EBITDA and ROIC against the balance sheet, tax and borrowing maturity note; HUL P/E against the original owner-profit and share-capital pages and the existing BSE CSV. Full W07 borrowing interpretation remains a review issue. For HUL P/E, independent public availability by the 30 May 2025 price and complete intervening share-action coverage remain unresolved; the arithmetic match does not establish either.

These source-row results are recorded in `consumer-corrected-sample-pdf-audit.json`. The separate 2022 Dabur comparative and similar lookback-completeness questions have not been converted into an assumed final window. All sampled checks and classifications must be considered with full source timing, missing dispositions and estimates; **zero completed full independent record audits** and no agreement percentage are claimed. Other population-level source and zero-estimate reviews remain open. The genuine-NA wording in the Consumer plan is not silently equated with the current executor's sector-specific rules.

No verification-state, gate, Hospitality or original source seal was modified. **E-06 remains NOT ENTERED; no final freeze exists.** No more source uploads are requested at this stage.

## Reproducibility and tests

- `iips-platform/scripts/consumer-hul-reissue-local.ts` checks the original seals, direct PDF finding and actual scoring engine before creating three new files with exclusive writes; it refuses overwriting existing outputs.
- `scripts/consumer_corrected_sample_pdf_audit.py` checks the candidate/file pins, reads source pages from evidence commit `b7359b0b09c171a611e42b9604bf33d41b7528a3`, calculates metrics separately using Decimal, and records the conditional classifications above.
- Six relevant TypeScript tests, three Python audit tests and platform typecheck passed; the source-byte modification and missing-row negative controls are covered.
