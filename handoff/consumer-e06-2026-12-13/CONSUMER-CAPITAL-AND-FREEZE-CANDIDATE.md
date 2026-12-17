# Consumer — capital checks and source-bound candidate builder

**E-06 NOT ENTERED.** No local pilot record, Hospitality code/evidence, verification gate or state was edited. No Consumer gate freeze or independent audit pass is claimed.

## Asian Paints capital re-derivation

The uploaded consolidated balance sheets and P&Ls were re-read by printed labels. Using the disclosed current and non-current borrowing subtotals, current and non-current lease liabilities, total equity (owners plus non-controlling interests), cash, PBT, finance, D&A and total tax, independent Decimal arithmetic reproduces all four candidate values:

| Record | Debt/EBITDA | ROIC |
|---|---:|---:|
| Asian Paints FY25 | 0.3603107405× | 17.6896140204% |
| Asian Paints FY26 | 0.5289564737× | 17.9562397647% |

`consumer-asian-capital-statement-check.json` records all terms and printed source lines. For these layouts, the **right/current section appears before the left/non-current section** in the extracted text; both rows and each comparative are shown for review. The subtotals produce a matching result but do not independently establish W07's **separate** short-term/current-maturity classification or all notes. No printed dash is treated as zero. Original PDF bytes are not in Arena, and source eligibility, interpretations, period timing and estimates are not automatically validated by a subtotal match.

Combining the earlier 20 and these 4 produces **24/27 partial input arithmetic comparisons** on the nine proposed sample records. This is not a 24/27 audit result: the remaining three metrics are HUL FY25 resilience (reviewed and flagged for FY23 continuing/total perimeter), HUL FY25 P/E (date and action coverage) and HUL FY26 price contribution (rounded growth/mix scope). All nine records still need a complete source, classification, NA, output and independent-record audit. **No fully audited record is claimed.**

## New Consumer source-bound snapshot machinery

`iips-platform/scripts/lib/consumerFreezeCandidate.ts` adds a **tested, read-only Consumer-specific candidate snapshot builder**. It does not invoke the Hospitality-only builder, write any files, update gate/state, certify, or enable routing. Given explicitly supplied record objects and an archive root, it:

- requires ≥12 distinct issuer/period record IDs, ≥2 fiscal years, ≥4 valid Consumer segments, ≥2 business models, all 7 scored metric families and a resilience input;
- resolves each cited file under the real archive root, rejecting path traversal/symlink escapes, and hashes the **actual bytes** against supplied SHA-256 pins;
- requires a source-bound classification citation and at least one source-bound PDF-page or CSV-line citation for **every** supplied metric;
- recomputes the recorded composite and engine `notApplicable` outputs, rejecting mismatches;
- proposes the deterministic record-level sample; produces an order-stable digest that binds records, citations, source pins, scoring outputs, sample and the **calibration digest**.

The returned status is **`NOT_A_GATE_FREEZE`**, not a gate-ready artifact. This is deliberate: byte identity/citation shape does not establish correct source interpretation, source timing, identity, true NA, zero estimates, or an independent record audit. The Consumer audit adapter and actual gate freeze implementation still need to bind and enforce those requirements. The builder does not read PDF text or prove that a particular page/line contains the claimed data. It has only been exercised with synthetic test files; **it has not been run against the Windows archive or the provisional 14 records**, which do not yet have the required complete citation and audit structures. Therefore no gate readiness or successful freeze is inferred.

## Tests

- `PYTHONPATH=scripts python -B -m unittest scripts/test_consumer_record_filing_checks.py -v`: **5/5 passed**, including the four capital statement comparisons and explicit HUL scope discrepancy.
- `npx --yes tsx@4.20.6 --test iips-platform/scripts/consumer-record-audit.test.ts iips-platform/scripts/consumer-freeze-candidate.test.ts`: **7/7 passed**, including stable candidate digests and rejection of duplicate IDs, altered source bytes, missing citations, wrong scores, traversal and escaping symlinks.

## Remaining next work

Resolve the three HUL metric issues using the existing staged evidence where possible; complete the Asian W07 component audit. Implement an actual Consumer-specific source interpretation/independent audit adapter and gate freeze only after the contract and evidence requirements can be represented and enforced without converting unknowns into values. Reconcile Consumer model/genuine-NA plan vs existing executors. V-09 threshold coverage remains a separate exit requirement, currently 3/7 provisional family crossings.
