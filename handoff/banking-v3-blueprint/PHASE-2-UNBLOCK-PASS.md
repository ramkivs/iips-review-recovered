# Phase 2 smallest unblock pass

This is a source-review and inventory pass, not calibration, qualification or routing. It uses only the Phase 1 text supplied in conversation, the existing inventory/review notes, and intake PDFs and manifest at `abec96933a66b2c4733e9710a98313e8393620ca`. PDF paths below refer to that commit, not necessarily this checkout. Pages are physical, one-based. The previous structural audit and ambiguous-triage CSVs are historical snapshots; the backfill CSV and current field-coverage CSV supersede them for this pass.

## Original 25 AVAILABLE: provenance and structural readiness

**0 pass; 25 remain blocked / not evaluated end-to-end.** This is not an assertion that the filings are wrong or that a candidate engine actually rejected the rows. No pinned as-of EOD was recorded or supplied, and no observation-date claim or complete candidate observation exists for any of the 25. Therefore the required period-end ≤ publication ≤ observation ≤ as-of ordering cannot be tested. `PHASE-2-ORIGINAL-25-PROVENANCE-BACKFILL.csv` preserves each original row, its source locator and verified blob hash, and records source-date evidence and exact blockers. Hash matching establishes byte identity, not publication or source authenticity.

Eight ICICI capital rows reference presentations whose cover has a performance-review date: Q3 FY26 presentation p1 **2026-01-17** (two rows); Q1 FY27 presentation p1 **2026-07-18** (four rows, including Q4 FY26); and Q2 FY27 presentation p1 **2026-10-17** (two rows). The backfill records these as *document-date/publication claims*, not independently verified publication timestamps. In particular, the Q4 FY26 CET1/CAR rows cite the Q1 FY27 presentation p31: its p1 date is July 18, 2026, so do not treat that citation as available at an earlier as-of. No as-of was invented.

For the other 17 rows, the reviewed sources record board-approval dates, **not explicit publication dates**: HDFC press releases p1 Q3 **2026-01-17**, Q4 **2026-04-18**, Q2 FY27 **2026-10-17**; ICICI Results Q3 p4 **2026-01-17**, Q4 p5 **2026-04-18**, Q1 FY27 p4 **2026-07-18**, Q2 FY27 p5 **2026-10-17**. These have been recorded separately; approval is not substituted for publication. The audit has no claim that these dates prove the source was published that day.

The present session's supplied current date is **2026-12-13**, recorded as a review-date label, not as a source-observation claim. The manifest's `RunAt` fields and the Git commit timestamp record **2026-12-24**, later than that current date. This clock/date inconsistency must be resolved before treating either timestamp as historical provenance. The manifest timestamp is not a publication or observation date, and PDF creation metadata is not treated as one. The manifest's `SourceUrl` and `ContentChecked` fields are blank. The original structural audit's source references and hashes remain useful, but do not fulfill the missing as-of and timing requirements.

## ICICI Q3 FY26 seven-field review

Source prefix: `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q3FY26_2025-12-31/`. `Presentation` below is `ICICI_Bank_Q3FY26_Presentation.pdf`; `Results` is `ICICI_Bank_Q3FY26_Results.pdf`; `PressRelease` is `ICICI_Bank_Q3FY26_PressRelease.pdf`. Each value refers to the quarter ended December 31, 2025, and the standalone bank, except that the BVPS share-class definition remains unproven. Financial ratios are percentages; the book-value table says ₹ without explicitly saying per share.

| Field | Result and exact evidence | Inventory state / blocker |
|---|---|---|
| `roa` | 2.11%, Presentation p10 key ratios; column footnote 1 states annualisation by number of months. Results p2 calls it annualised. | AMBIGUOUS: exact average total-assets convention and explicit net-profit numerator were not established in reviewed pages. |
| `roe` | 14.3%, Presentation p10 standalone return on equity; column footnote 1 states annualisation by number of months. | AMBIGUOUS: net profit / average equity and averaging convention not explicitly established in reviewed pages. |
| `nim` | 4.30%, Presentation p10; p41 yield/cost/margin; annualised by number of months, 1 bp tax-refund interest impact. | AMBIGUOUS: p41 separately labels yield on total interest-earning assets but does not explicitly define NIM as NII / average IEA or give averaging convention. No implied denominator. |
| `casa` | 40.2%, Presentation p13: period-end CASA share of deposits; p45 liability balances match Results p3 standalone balance sheet. p14 average CASA is 39.0%, a different metric. | **AVAILABLE in inventory**, promoted from AMBIGUOUS. This is not a candidate provenance pass. |
| `growth` | 11.5%, Presentation p15 total advances YoY, also PressRelease p3. p15 distinguishes domestic gross/net BRDS/IBPC. | AMBIGUOUS: the reviewed disclosure does not explicitly establish that reported total-advances growth is the required gross-advances basis. No recomputation. |
| `efficiency` | 40.8%, Presentation p10 Q3 cost-to-income; p8 shows operating expenses and core operating income, p9 treasury. | AMBIGUOUS: ratio's exact operating-expense numerator and operating-income denominator composition are not explicitly linked. Do not infer from nearby figures. |
| `bookValuePerShare` | Presentation p10 labels 451.9 as “Book value (₹)”; the consolidated table is separately identified on p44. | AMBIGUOUS: p10 does not explicitly say per ordinary share or specify capital composition/share class. Do not infer INR/share. |

The source references in the field-coverage CSV now record these bases and remaining questions. The separately listed ICICI advances-based GNPA and NNPA values are not substituted with customer-assets-based headline ratios.

After the single CASA promotion, the 192-row inventory contains **26 AVAILABLE, 150 AMBIGUOUS, 16 MISSING**. These inventory states say nothing by themselves about candidate readiness. The promoted CASA is not included in the original-25 readiness count; it too has no selected as-of or completed candidate provenance.

## Market-close handoff — all 16 still MISSING

For each bank-quarter, supply a **separate sourced market record**, not a manual portfolio value, containing:

- Issuer name and exact exchange ticker and/or ISIN, exchange/market, ordinary-share class and matching issuer identity.
- Pinned calendar-date EOD as-of and actual trading/market date (equal to the as-of for the candidate), with a source locator and dated publication claim for that close; confirm market/trading-calendar validity separately.
- Positive **unadjusted official EOD close** as a decimal string and currency (INR per matching ordinary share); explicitly describe raw/unadjusted versus adjusted basis and any splits, bonus issues, dividends or other relevant corporate-action handling.
- Source/provider and record kind establishing a claimed sourced-market-close, source reference and locator, 64-lowercase-hex SHA-256 claim of the relevant record, publication date equal to as-of, observation date, and a corporate-action check reference. Claims are not independently authenticated by the candidate.
- Link the same issuer, scope/period context and ordinary share class to a separately evidenced quarter-end BVPS. Do not use a price to fill or guess BVPS, and do not infer a market close from these filing PDFs.

Selecting a price date also selects an as-of against which every financial source and observation must be eligible; the candidate does not itself provide a complete trading-calendar, restatement or W11 provenance check. External records are outside this pass.

No threshold, weight, calibration, engine, registry, route, qualification flag, frontend, Banking V1 or pilot snapshot was modified.

## Intake manifest byte note

The local `scripts/banking-intake/manifest_20261224_183642.csv` and the intake commit's `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv` parse to the same 43 records, but are not byte-identical: the former has a final CRLF and the latter ends immediately after the final quote. Their respective SHA-256 digests are `518aef09f1f6b31ae03f62f658ae125a9d6cb51bd114d400b8e9114611751012` and `4a26e2b4cc91f80c121f8e5c084487eafd37b7226db8ae62967f63a51674e54a`. Retain the distinction: the intake wrapper's byte-level existing-destination check can reject a manifest with differing final newline even when parsed records match.
