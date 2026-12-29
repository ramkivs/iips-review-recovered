# Banking Phase 1 — input review closeout

## Outcome

The deliverable is [`PHASE-1-INPUT-OVERLAY.json`](PHASE-1-INPUT-OVERLAY.json): one explicit record for every **4 issuers × 4 quarters × 12 inputs = 192 rows**. Read `review_effective`, not the preserved `inherited_inventory_view`: the latter is historical and may contain wrong values or locators. The overlay is **research-only**, not a qualified or admitted input set, and does not score, value, calibrate, or route. Every row is withheld or missing, and every `candidate_eligible` is false.

| Effective review state | Rows | Meaning |
|---|---:|---|
| REPORTED_LEAD_WITHHELD | 52 | Visually reviewed reported lead, but still not admitted. |
| AMBIGUOUS_WITHHELD | 9 | Visually reviewed but ambiguous, conflicting, approximate, or the cited quarterly cell is blank. |
| INVENTORY_ONLY_WITHHELD | 92 | Inherited available lead only; this pass did **not** independently inspect that row. This state is not a source validation. |
| INVENTORY_AMBIGUOUS_WITHHELD | 23 | Inherited ambiguity or blank; not resolved or independently inspected in this pass. |
| MISSING | 16 | All market-close rows; no sourced close was supplied in this run. |

The 61 manually reviewed records include direct findings from the earlier NIM/capital reviews and the additional physical pages reviewed in this pass. Each such record carries a file path, physical page, actual SHA-256 and reported-basis limitations. All 61 source hashes were verified against the intake-manifest claims. For the other 115 inventory-only or inventory-ambiguous rows the inherited inventory and its explicit exceptions are preserved, not silently promoted. The `MISSING` count does not mean every other field is usable: missing or unproven CET1, BVPS, denominators, scope, chronology and security identity remain withheld inside the other states.

## Important corrections and newly visible leads

1. **SBI Q2 FY2026–27 ROE:** `SBI_Q2FY27_Presentation.pdf` physical p25 leaves the Q2 quarterly ROE cell blank. The inherited 20.21% is in the **H1 FY2025–26** column, not Q2 FY2026–27. The overlay sets the reviewed value to null and withholds it. No quarterly figure is inferred from half-year data. Q3 and Q4 FY2025–26 presentations likewise leave their quarterly ROE cells blank on physical p28/p29; annual or nine-month values cannot be relabelled as quarters.
2. **HDFC standalone versus consolidated BVPS:** visually inspected presentation charts report standalone BVPS ₹353, ₹366, ₹379 and ₹379 for Q3 FY2025–26 through Q2 FY2026–27, respectively, as whole-number chart labels. Q2 FY2026–27 chart also reports **₹395 consolidated**, not standalone. This provides a possible explanation for a number resembling the separately preserved Phase 0 operator claim; it does **not** establish that claim's date, scope, provenance or denominator. The operator claim remains unchanged. Share class, equity composition, source chronology and precision still require proof. Prior-to-Q2 September 2025 chart values are noted as adjusted for bonus issuance; do not infer corporate-action coverage for other dates.
3. **SBI capital:** the four presentation charts separately identify CET1 and total capital. For Q3 FY2025–26 they also state alternative profit-inclusive ratios, so profit treatment is unresolved; Q2 FY2026–27 notes profit plough-back in the June and September quarters. The overlay preserves alternatives and withholds comparability. SBI Q3 NIM has an unresolved 2.99% versus 2.98% cross-presentation discrepancy.
4. **ICICI capital and NPA:** Q4 FY2025–26 capital has a same-quarter source, not just the later Q1 presentation. The results' footnotes explicitly distinguish advances-based NPA ratios from the customer-assets table. The four-quarter overlay uses the reported advances footnote values as withheld leads, never the different customer-assets percentages.
5. **AU capital and CASA:** the four results PDFs report CAR; Tier I is not CET1. Q3 FY2025–26 presentation reports CASA approximately 29%, not an exact value. AU Q3 gross-loan-portfolio growth is not gross-advances growth. Existing AU BVPS labels remain leads, not denominator proof.
6. **HDFC Q1 FY2026–27 CASA:** the standalone presentation's balance-sheet mix shows 32% at integer display precision; this is a lead, not an invented decimal or a verified denominator.

The detailed source reviews are `PHASE-1-NIM-SOURCE-REVIEW.md`, `PHASE-1-CAPITAL-SOURCE-REVIEW.md`, and `PHASE-1-EVIDENCE-RUN-REVIEW.md`. Overlay records include exact PDF page and source hash for each reviewed row. SBI chart labels, HDFC chart precision, and alternative bases are retained rather than converted by arithmetic.

## Defined input contracts and unresolved methodology

These are existing Phase 1 research definitions, not new qualification policy:

| Input | Required reported basis | Current boundary |
|---|---|---|
| ROA | Discrete quarter, average assets and annualisation understood | Some inherited values have not been visually checked; annual versus quarter matters. |
| ROE | Discrete quarter, equity denominator, annualisation and scope understood | SBI Q2 FY27 inherited value is the wrong period; other blank quarterly cells cannot be filled from annual or half-year figures. |
| NIM | Quarterly net interest margin on average interest-earning assets | HDFC also has total-assets NIM; AU includes off-book assets; ICICI/SBI denominator or annualisation needs proof. |
| CASA | Period-end CASA deposits / total deposits, same scope | AU Q3 is approximate; HDFC Q1 is displayed as an integer; SBI domestic versus whole-bank is unresolved. |
| GNPA | Gross non-performing advances / gross advances | Preserve scope, write-off and denominator details; SBI denominator still needs proof. |
| NNPA | Net non-performing advances / net advances | Do not mix ICICI customer-assets and advances ratios; same-scope NNPA ≤ GNPA check remains an admission gate. |
| CET1 | Reported common equity Tier 1 / risk-weighted assets | AU Tier I is not CET1; profit inclusion and regulatory treatment vary. CET1 ≤ CAR is a same-scope/basis gate. |
| CAR | Total capital / risk-weighted assets | Profit/dividend treatment and capital definition require period and issuer alignment. |
| Growth | Year-on-year period-end gross advances growth | Loan portfolio, off-book balances, AUM and average advances are not substitutes. |
| Efficiency | Quarterly operating expense / operating income | Core versus reported and exceptional adjustments require alignment, not silent normalisation. |
| BVPS | Common equity per ordinary share, with equity components and share count established | HDFC standalone vs consolidated, ICICI `Book value (₹)` label, AU ordinary-share proof and SBI unresolved. No P/B calculated. |
| Market close | Unique positive same-share raw unadjusted EOD close with identity, calendar, actions and provenance | All 16 are missing. The request template leaves market dates, as-of, feed and joins null; a price cannot be manufactured from the Phase 0 portfolio. |

## Provenance and what remains

The user supplied all 67 listed Phase 1 artifacts. Their CSV/JSON copies and server-reported release digests were checked; do not mistake a download-host limitation for a missing user upload. This sandbox cannot currently retrieve release PDFs from the separate GitHub asset host, so it has not inspected the annual-report PDFs or the 17 exchange copies whose hashes differ from the intake PDFs. The 15 matching exchange-copy hashes prove byte equality with local intake files, not automatic filing-URL identity. Their later-captured NSE rows supply candidate announcement timestamps, not proof of exact linked bytes or contemporaneous possession.

Publication date, observation date, precise as-of ordering, issuer/security joins and restatement/corporate-action coverage remain unverified. The historical pilot date is 2026-12-13; the intake/run claims 2026-12-24 and 2026-12-28 are later, and those later dates are hypothetical relative to the session-supplied current date. Keep `retrieved_later`, investigate the clock discrepancy, and do not backdate. Results can be displayed with caveats, but the existing formal qualification gates remain unchanged.

The 192-row crosswalk is a **Phase 1 review closeout with explicit open states**, not a claim that the banking input set or the 115 inventory-only or inventory-ambiguous rows are verified. Phase 2 comparable-cohort/calibration work remains stopped: three distinct archetypes and four comparable quarters per bank have not been established and reviewed. No V1 engine, pilot score, baseline CSV, registry, manifest, routing or scoring behavior was changed.

## Verification

- Regenerated the inherited report with `phase1_input_review.py --repo . --as-of 2026-12-13`; its SHA-256 matched the input used for this overlay: `058ab0bfc7aca70586cfc7b4777d1879b15d39038f0f7239e88c3789fc59db25`.
- Checked 192 unique issuer/quarter/field keys, 61 reviewed source-file hashes against the intake claims, 16 missing closes and zero eligible rows. The original CSV and manifest remain unchanged.

## Subsequent source review

The original 115 inventory-only/ambiguous rows received subsequent review: 22 in `PHASE-1-CONTINUATION-SOURCE-REVIEW.md` and the other 93 in `PHASE-1-REMAINING-REVIEW.json`. The latter records 82 reported leads and 11 ambiguities, all withheld; review does not establish qualification or fix open chronology, definition and source-authentication gaps. The unchanged original overlay is historical and must be read with both addenda. For candidate URL path-level reconciliation, not exact-byte filing matches, see `PHASE-1-FILING-PATH-RECONCILIATION.md`.

The consolidated read-only view and later SBI Q1FY27 ROE column correction are in `PHASE-1-CONSOLIDATED-REVIEW.md` and `PHASE-1-REVIEWED-INPUT-SET.json`. They supersede the erroneous Q1 ROE conflict described in the earlier version of the 93-row review; no eligibility was conferred.
