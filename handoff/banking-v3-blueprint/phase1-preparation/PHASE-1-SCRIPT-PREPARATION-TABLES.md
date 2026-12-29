# Banking Phase 1 — evidence needed to prepare a collection/reconciliation script

## Read this first

**Purpose:** make the remaining work concrete by issuer, quarter, artifact and field. This is a preparation plan, **not** an instruction to reacquire everything or a change to eligibility. Reuse the PDFs, receipts, annual reports, close extracts and evidence branch already available. Request or fetch only the missing proof after checking existing sources.

**Detailed companion:** `phase1-192-row-worklist.csv` has one row for each issuer / quarter / field, including the current recorded lead, source path, claimed hash, page, reference close where available, open-gate codes and the specific issue to resolve. Empty cells mean **not established**, not zero. `candidate_eligible=false` reflects the current review, not a final determination that a value cannot qualify.

**Dates:** FY26 means FY2025–26; FY27 means FY2026–27. Quarter-end and valuation as-of are **different dates**. The historical pilot is 2026-12-13; the study ceiling is 2026-12-24. The ceiling is not automatically the valuation date. The historical-pilot review cannot use a later event or present a later capture as contemporaneous. If the actual valuation date, venue or timing policy is not established, output `NOT_PINNED` and do not infer it.

## A. Artifact inventory and outstanding proof — all 16 bank-quarters

All filenames below refer to existing intake artifacts under `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/<issuer>/<quarter>_<quarter-end>/` unless otherwise stated. “Have” means source bytes or a reported lead are available; **it does not mean authenticated or admitted**. The filing receipt/announcement join and chronology in section B remain applicable to every row. Existing results and press releases are itemized per field, with exact paths and physical pages, in the CSV.

| Issuer | Financial year | Quarter / quarter end | Primary presentation already in intake | Additional artifact / issue to prepare or reconcile |
|---|---|---|---|---|
| AU SFB | FY2025–26 | Q3 / 2025-12-31 | `AU_SFB_Q3FY26_Presentation.pdf`; results also present | Pillar III DF-2 PDF bytes/page for CET1; verify approximate CASA and missing/ambiguous advances growth. |
| AU SFB | FY2025–26 | Q4 / 2026-03-31 | `AU_SFB_Q4FY26_Presentation.pdf`; results and FY26 annual report present | Pillar III DF-2 bytes/page for CET1; use annual report FY26 ₹267 only as sourced context until scope/basis clears. |
| AU SFB | FY2026–27 | Q1 / 2026-06-30 | `AU_SFB_Q1FY27_Presentation.pdf`; results also present | Pillar III DF-2 bytes/page for CET1; distinguish advances growth from portfolio growth. |
| AU SFB | FY2026–27 | Q2 / 2026-09-30 | `AU_SFB_Q2FY27_Presentation.pdf`; results also present | Pillar III DF-2 bytes/page; ₹290 BVPS remains provisional pending standalone/share basis. |
| HDFC Bank | FY2025–26 | Q3 / 2025-12-31 | `HDFC_Bank_Q3FY26_Presentation.pdf`; press release also present | Verify standalone chart BVPS, actual shares/equity basis and quarter-specific source chronology. |
| HDFC Bank | FY2025–26 | Q4 / 2026-03-31 | `HDFC_Bank_Q4FY26_Presentation.pdf`; press release, results and FY26 annual report present | **Presentation exists**: 38-page presentation is separate from the 1-page `notice_only` pointer. Retain both; no need to request the presentation again. Reconcile ₹366 standalone / ₹381 consolidated. |
| HDFC Bank | FY2026–27 | Q1 / 2026-06-30 | `HDFC_Bank_Q1FY27_Presentation.pdf`; results also present | Resolve ambiguous CASA source and chart/balance-sheet scope; do not substitute annual ratios or consolidated values. |
| HDFC Bank | FY2026–27 | Q2 / 2026-09-30 | `HDFC_Bank_Q2FY27_Presentation.pdf`; results and press release present | Preserve conflict: draft says ₹395 standalone; chart shows ₹379 standalone / ₹395 consolidated. Reconcile rather than overwrite draft. |
| ICICI Bank | FY2025–26 | Q3 / 2025-12-31 | `ICICI_Bank_Q3FY26_Presentation.pdf`; results also present | Establish that `Book value (₹)` is the required per-ordinary-share / standalone measure; keep advances NPA ratios separate from customer-assets ratios. |
| ICICI Bank | FY2025–26 | Q4 / 2026-03-31 | `ICICI_Bank_Q4FY26_Presentation.pdf`; results and FY26 annual report present | Annual report p219 says ₹471.18 per share; p447 has BVPS definition. Tie to quarter source/scope/chronology; presentation separately displays ₹471.2. |
| ICICI Bank | FY2026–27 | Q1 / 2026-06-30 | `ICICI_Bank_Q1FY27_Presentation.pdf`; results also present | Supplied candidate presentation includes a cover page; 59/59 corresponding extracted-text pages matched at offset +1. Establish filing join and historical timing; text equality is not byte equality. |
| ICICI Bank | FY2026–27 | Q2 / 2026-09-30 | `ICICI_Bank_Q2FY27_Presentation.pdf`; results also present | Separate reported 30.0% advances growth from 24.1% excluding overseas FCNR(B)-backed loans; establish target basis and BVPS scope. |
| SBI | FY2025–26 | Q3 / 2025-12-31 | `SBI_Q3FY26_Presentation.pdf`; results also present | Find reported discrete-quarter ROE and BVPS if available; reconcile NIM 2.99 vs later comparative 2.98; preserve profit-inclusive vs other capital basis. |
| SBI | FY2025–26 | Q4 / 2026-03-31 | `SBI_Q4FY26_Presentation.pdf`; results and FY26 annual report present | Annual report p177 reports ₹512.31 BVPS at March 31; separately verify scope, numerator, denominator and chronology before admission. Discrete-quarter ROE remains unresolved. |
| SBI | FY2026–27 | Q1 / 2026-06-30 | `SBI_Q1FY27_Presentation.pdf`; results also present | Q1 ROE 17.87 is a reported lead; obtain explicit quarterly BVPS if available and confirm domestic-vs-whole-bank definitions. |
| SBI | FY2026–27 | Q2 / 2026-09-30 | `SBI_Q2FY27_Presentation.pdf`; results also present | Discrete-quarter ROE and BVPS remain unresolved; do not use half-year/annual figures or compute a substitute. |

**AU Pillar III exact URL candidates:** all four appear in the CSV on the AU `cet1` rows and in `PHASE-1-AU-PILLAR3-SOURCED.json`. They have been reviewed as issuer-hosted parsed-text leads; the outstanding artifact is the actual PDF bytes, SHA-256, physical page and chronology/provenance, not another estimate from Tier I. Q3/Q4/Q1/Q2 reported CET1 leads are 17.14 / 16.86 / 17.14 / 16.81 percent respectively; all remain withheld.

## B. Cross-cutting artifacts — collect once, associate with applicable rows

| ID | Issuer / coverage | Artifact type and expected contents | What is already available | What the script should check or produce |
|---|---|---|---|---|
| P1 | Each issuer / each quarter | **Exchange announcement record + attachment mapping**: exact announcement ID, timestamp, exchange, filing type, issuer, period and attachment URL/name. | 14 candidate NSE receipt/path claims and release metadata exist; some filing IDs/paths are correlated. Three mismatched PDF bodies were supplied; see receipt and mismatch reviews. | Reuse records, link each announcement to its specific attachment and calculate a local SHA-256. Record unresolved/mismatched joins explicitly; do not infer that all PDFs in a quarter belong to one announcement. |
| P2 | Each document used | **Publication and observation provenance**: dated issuer/exchange evidence, capture/receipt record, actual retrieval time, raw bytes and hashes where available. | Intake manifest, release metadata, user receipt claims, and some actual candidate PDFs exist. | Keep source publication, file/capture observation and retrieval time separate; compare each to the chosen as-of. Mark later acquisitions `retrieved_later`. A receipt timestamp or matching hash alone does not prove publication or past possession. |
| P3 | AU SFB / four periods | **Pillar III capital disclosures**, table DF-2 and relevant capital notes. | Four issuer-text leads/URLs; total CAR separately located in results. | Preserve each quarter, source URL, PDF SHA-256, actual page, CET1 vs Tier I, RWA and profit/dividend treatment; never substitute Tier I. |
| P4 | Four banks / FY26–FY27 | **BVPS methodology and capital/share records**: issuer definitions and relevant statutory filings, share class, paid-up share counts, numerator/reserves, exclusions and action treatment. | FY26 annual reports from `evidence/banking-ar-intake-raw`, local presentations/results and share-count leads; HDFC Q2 draft historical readback. | Link to each quarter. Keep standalone vs consolidated, exact date, ordinary-share denominator, options and minority-interest treatment explicit; never calculate missing BVPS or assume quarterly average shares are period-end BVPS denominator. |
| P5 | Four banks / relevant interval | **Security identity and corporate-action evidence**: exchange issuer/ticker/ISIN/security code, effective dates, bonus, split, merger and other applicable actions, plus explicit coverage interval and source. | Four-bank identity claims and partial issuer/exchange action leads; HDFC bonus is identified. | Check continuity and affected share basis. A single event or empty list is not comprehensive coverage. Leave `corporate_actions_coverage=not_evidenced` unless verified records establish the required interval. |
| P6 | Chosen exchange / relevant dates | **Official exchange calendar / session record** showing whether the relevant exchange was open and the appropriate prior session when necessary. | Local NSE holiday circular identifies 2026-03-31 as an NSE holiday; it is **not** a BSE open-day record. | Pin exchange and session. Obtain or verify the corresponding exchange's calendar/open-session evidence; `calendar_open_record=not_evidenced` until supported. Never infer BSE status from the NSE circular. |
| P7 | Four banks / selected EOD dates | **Original exchange daily close file**, selected row, same security identifier, trade date, price field, unadjusted/same-share basis and positive trade data. | 52 operator-exported BSE row claims; local full BSE-format files for 2026-03-30 and 2026-12-24. Their hashes and eight selected fields match the corresponding exported claims. | Verify raw exchange origin, selected row and venue, date/session, identity, adjustment, action continuity and chosen as-of. Keep BSE `ClsPric` distinct from `SttlmPric` and NSE close. Do not reuse one observation as four distinct prices. |
| P8 | Four banks / periods with ambiguous data | **Issuer field definition / corrected disclosure** for ROA, ROE, NIM, CASA, GNPA, NNPA, CET1, CAR, growth and cost-to-income. | Existing presentations, results, FY26 annual reports and field-review notes are indexed. | Capture precise field, source/page, period, scope and definition; flag discrepancies rather than use related measures or assumed annualisation. |

## C. Market-date worklist — references, not selected as-of prices

The following are **existing BSE reference-session claims** per bank. `2026-03-30` is a separate prior-session candidate for the March 31 quarter end, not an automatic BSE calendar decision. The 24 December record is a distinct ceiling-date reference and is **after the 13 December pilot**.

| Issuer | FY26 Q3 reference | FY26 Q4 reference | FY27 Q1 reference | FY27 Q2 reference | Additional BSE ceiling-date reference |
|---|---|---|---|---|---|
| AU SFB | 2025-12-31 ₹994.40 | 2026-03-30 ₹842.75 | 2026-06-30 ₹1,037.30 | 2026-09-30 ₹1,015.00 | 2026-12-24 ₹952.00 |
| HDFC Bank | 2025-12-31 ₹991.75 | 2026-03-30 ₹731.80 | 2026-06-30 ₹798.40 | 2026-09-30 ₹709.70 | 2026-12-24 ₹861.20 |
| ICICI Bank | 2025-12-31 ₹1,342.90 | 2026-03-30 ₹1,205.20 | 2026-06-30 ₹1,376.40 | 2026-09-30 ₹1,322.50 | 2026-12-24 ₹1,630.25 |
| SBI | 2025-12-31 ₹982.20 | 2026-03-30 ₹979.80 | 2026-06-30 ₹1,027.10 | 2026-09-30 ₹960.70 | 2026-12-24 ₹1,092.00 |

These are exported row claims in `PHASE-1-WINDOWS-CLOSE-CLAIMS.json`, not admitted prices. Only the March 30 and December 24 source-file hashes and selected fields were independently matched against locally present full files. Do not label the other source blobs “verified” or assume their byte files were exported. Obtain/verify only the files and session records actually needed for the selected as-of policy.

## D. Per-field definitions — what a script must keep separate

| Field | Collect / preserve | Do not silently substitute |
|---|---|---|
| ROA | Issuer-reported quarter, average-asset basis, scope and annualisation | Year-to-date/annual figure or a computed quarter |
| ROE | Issuer-reported quarter, average-equity basis and annualisation | Half-year or annual ROE where quarter is missing |
| NIM | Denominator, averaging, annualisation, on/off-book and geography | Total-assets margin for earning-assets margin; SBI domestic for whole-bank; AU off-book-adjusted guess |
| CASA | Reported numerator/denominator, date and geography | Domestic ratio as all-bank ratio; approximate value as exact |
| GNPA / NNPA | Gross/net advances denominators and comparable scope | ICICI customer-assets ratios for advances ratios |
| CET1 / CAR | Exact capital component, risk-weighted assets, scope and profit/dividend treatment | Tier I for CET1; profit-inclusive ratio for a different basis |
| Growth | Reported year-on-year gross advances basis and inclusions | Portfolio/AUM growth for advances; ICICI including and excluding overseas FCNR(B) interchangeably |
| Cost-to-income | Expense and income definitions, scope and exclusions | HDFC core cost/income as automatically equivalent to total cost/income |
| BVPS | Quarter-end issuer-reported standalone INR per ordinary share; numerator, denominator, share class and action basis | Consolidated BVPS for standalone; equity/average-share calculation; interpolated or annualised BVPS |
| Market close | Pinned exchange, as-of/session, same-share unadjusted EOD close, calendar and action continuity | Portfolio price, other exchange's close, settlement price for BSE close, or a later observation for an earlier as-of |

## E. Script output and fail-closed rules

| Output column / object | Required content or safe state |
|---|---|
| Row identity | issuer, FY, quarter, quarter end, field, required scope and unit |
| Source identity | original filename and exact path/URL, artifact type, file size, lowercase SHA-256, physical page/section and whether bytes were actually read |
| Announcement linkage | exchange, announcement ID, timestamp claim, attachment URL/name and `MATCHED` / `MISMATCH` / `NOT_ESTABLISHED` with evidence |
| Chronology | publication claim and evidence, actual observation/retrieval date, as-of date and `retrieved_later` where applicable; never manufacture a past timestamp |
| Basis | standalone/consolidated, issuer definitions, numerator/denominator, precision, share class and special treatment; preserve unresolved conflicts |
| Price/identity | exchange, symbol, ISIN/security code, session date, `ClsPric`/other exact field, source hash, adjustment, calendar and action coverage |
| Decision | `WITHHELD` and a named reason when any required evidence is absent or incompatible; missing values stay missing, not zero |
| Audit trail | input hashes, source path, validation outcome and exception list; distinguish source-byte checks from claims and parsed-text checks |

**Never:** change source files, rewrite historical manifests, overwrite the one-page HDFC notice, infer BVPS/financial values, promote an empty actions list, backdate capture, alter frozen V1/scoring/routing/calibration or trigger Phase 2. Results should be a review-only report outside the input store, with no automatic upload.

**Done means:** all 192 rows have a defensible source-backed decision, not that all must become admissible. Any genuinely missing evidence remains named and `WITHHELD`. Phase 2 still requires a separately reviewed cohort with four comparable eligible quarters per bank and at least three distinct archetypes.
