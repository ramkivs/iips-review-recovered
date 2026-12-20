# NIM basis: existing contract versus Q2 issuer disclosure

**P2 remains BLOCKED; no HDFC score or production activation.**

## Reconciled boundary

The existing [W10 mapping documentation](../../docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md) defines BM-003 as net interest income over **average interest-earning assets**, with annual, consolidated, percent-unit scope under the frozen W10 policy. It passes a canonical `BM_NIM` value unchanged. The frozen scorer's BM-003 bands are `<2`, `≥2`, `≥3`, and `≥4`; the scorer only sees a number and cannot verify its basis. Existing annual W10 admission is **not** a quarterly standalone admission. The synthetic quarterly design likewise *asserts* annualized average interest-earning assets, but its label and caller flags do not establish that a source satisfies it.

The [SEC Q2 exhibit](https://www.sec.gov/Archives/edgar/data/1144967/000119312526424680/d166042dex99.htm), in the standalone news release, reports 3.16% on total assets and **3.32% on interest-earning assets**. The second is the denominator-family candidate for BM-003; the first must not be substituted into that slot merely because both are named NIM. The issuer release excerpt does **not** by itself establish the exact averaging, annualisation factor, calculation precision, or full methodology required by the synthetic label. Historical FY26 average-total-assets methodology does not establish the Q2 IEA formula. Neither number has been admitted.

## User-supplied footnote scan

The user reports scanning the Q2 earnings presentation, key-parameters document and press release. In that scan, presentation slide 3 maps `^` to total assets and `*` to interest-earning assets: 3.16% and 3.32%, respectively; slide 14 expands IEA. The press release page 1 agrees, and key parameters displays 3.2% and 3.3%. The user also reports that the scanned PDFs do not disclose the quarterly averaging frequency, day-count or annualisation multiplier, and that the 8.2% on slide 23 concerns a segment/subsidiary rather than the bank headline. This is a **user-reported scan**, not a newly authenticated scan of those exact PDF bytes in this workspace. The denominator mapping is consistent with the separately viewed SEC release and earlier visual check; the absence of a formula is limited to the materials scanned, not proof no issuer methodology exists elsewhere. No additional denominator screenshot is needed.

A reported 3.32% and a hypothetical NII-based recomputation with `4x` or `365/92` are different claims: do not infer or replace the issuer's formula with either. A named methodology owner may consider a documented **quarantined** assumption for controlled research, with its inputs, alternatives, sensitivity and limitations recorded, but the user's report does not itself approve one. It would not resolve source provenance, historical corrections, calibration or enable production. The assistant cannot approve governance or live scoring on its own.

## Focused fictional experiment

`test_banking_nim_basis_guard.ts` shows the isolated quarterly validator rejects a synthetic total-assets label and accepts a matching **asserted** IEA label. It also calls the unchanged frozen score engine with two entirely fictional numeric inputs around the NIM 3% threshold. With all other inputs held fixed, fictional 2.9 versus 3.1 gives profitability 56.5 versus 61 and composite difference 0.9. This demonstrates why basis provenance is material, not a comparison of HDFC's two reported margins. The raw scorer cannot catch mislabelling; no source or rights proof is implied by the fixture. Focused spike and basis tests: **9/9 passed**.

## Evidence still required

For the Q2 standalone IEA figure: contemporaneous issuer documentation or direct documented clarification of NII numerator and adjustments, definition and averaging frequency of interest-earning assets, quarter-to-annual scaling/day count and rounding; source-specific availability and immutable provenance; an authorized methodology decision that this basis and period are comparable to frozen calibration. Return definitions, eight-field source history, permitted use and end-to-end integration remain separate open gates. No new screenshots are needed to resolve already reconciled PAT/NIM visual checks. A user-supplied issuer methodology note, if one exists and gives these details, could help, but is not required for continued research; merely an image of the two NIM numbers would not settle the formula.
