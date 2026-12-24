# Banking V3 Phase 2 — filing-content inventory

**Inventory only; no calibration or V3 seal.** Evidence is read from Git commit `abec96933a66b2c4733e9710a98313e8393620ca`. PDF paths below are paths **inside that commit**; this checkout has not been moved to the commit, so use `git show abec9693:<path>` or check out the evidence safely before opening a path. PDF page numbers are 1-based physical PDF pages, not necessarily the printed slide number.

All 43 blobs were checked against the supplied manifest SHA-256 and PDF headers. Hash match is byte identity to the supplied manifest, not proof of origin or content. All `SourceUrl` and `ContentChecked` manifest entries are blank. The file inventory and text extraction used only commit blobs; no online sources.

**Baseline limitation:** `PHASE-1-SPEC.md` is not present in this checkout or in `abec9693`. The field list and basis requirements below use the Phase 1 specification read earlier in this session; its file and the later Phase 1 implementation must be reconciled before this inventory can be treated as a fully reproducible check against the spec.

## PDF inventory (43)

| Bank | Period | Filing type | Scope actually established from extracted text | PDF pages / low-text pages | Exact path in commit |
|---|---|---|---|---:|---|
| HDFC_Bank | Q3FY26 | Results | Standalone and consolidated sections | 23 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q3FY26_2025-12-31/HDFC_Bank_Q3FY26_Results.pdf` |
| HDFC_Bank | Q3FY26 | Presentation | Standalone section p3; group sections also present | 37 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q3FY26_2025-12-31/HDFC_Bank_Q3FY26_Presentation.pdf` |
| HDFC_Bank | Q3FY26 | PressRelease | Standalone p1; consolidated section p5 | 6 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q3FY26_2025-12-31/HDFC_Bank_Q3FY26_PressRelease.pdf` |
| HDFC_Bank | Q4FY26 | Results | AMBIGUOUS: cover p1 mentions both; results pages image-only | 32 / 29 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_Results.pdf` |
| HDFC_Bank | Q4FY26 | Presentation | Standalone section p3; group sections also present | 38 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_Presentation.pdf` |
| HDFC_Bank | Q4FY26 | PressRelease | Standalone p1; consolidated section p5 | 6 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_PressRelease.pdf` |
| HDFC_Bank | Q1FY27 | Results | AMBIGUOUS: image-only, no extractable text | 16 / 16 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q1FY27_2026-06-30/HDFC_Bank_Q1FY27_Results.pdf` |
| HDFC_Bank | Q1FY27 | Presentation | Standalone section p3; group sections also present | 36 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q1FY27_2026-06-30/HDFC_Bank_Q1FY27_Presentation.pdf` |
| HDFC_Bank | Q2FY27 | Results | Standalone and consolidated sections | 17 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q2FY27_2026-09-30/HDFC_Bank_Q2FY27_Results.pdf` |
| HDFC_Bank | Q2FY27 | Presentation | Standalone section p3; group sections also present | 45 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q2FY27_2026-09-30/HDFC_Bank_Q2FY27_Presentation.pdf` |
| HDFC_Bank | Q2FY27 | PressRelease | Standalone p1; consolidated section p5 | 6 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q2FY27_2026-09-30/HDFC_Bank_Q2FY27_PressRelease.pdf` |
| ICICI_Bank | Q3FY26 | Results | Standalone and consolidated sections | 12 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q3FY26_2025-12-31/ICICI_Bank_Q3FY26_Results.pdf` |
| ICICI_Bank | Q3FY26 | Presentation | Standalone ROE row; consolidated sections referenced; other fields require review | 60 / 1 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q3FY26_2025-12-31/ICICI_Bank_Q3FY26_Presentation.pdf` |
| ICICI_Bank | Q3FY26 | PressRelease | Standalone and consolidated sections | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q3FY26_2025-12-31/ICICI_Bank_Q3FY26_PressRelease.pdf` |
| ICICI_Bank | Q4FY26 | Results | Standalone and consolidated sections | 16 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_Results.pdf` |
| ICICI_Bank | Q4FY26 | Presentation | Standalone ROE row; consolidated sections referenced; other fields require review | 59 / 1 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_Presentation.pdf` |
| ICICI_Bank | Q4FY26 | PressRelease | Standalone and consolidated sections | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_PressRelease.pdf` |
| ICICI_Bank | Q1FY27 | Results | Standalone and consolidated sections | 13 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q1FY27_2026-06-30/ICICI_Bank_Q1FY27_Results.pdf` |
| ICICI_Bank | Q1FY27 | Presentation | Standalone ROE row; consolidated sections referenced; other fields require review | 59 / 1 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q1FY27_2026-06-30/ICICI_Bank_Q1FY27_Presentation.pdf` |
| ICICI_Bank | Q1FY27 | PressRelease | Standalone and consolidated sections | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q1FY27_2026-06-30/ICICI_Bank_Q1FY27_PressRelease.pdf` |
| ICICI_Bank | Q2FY27 | Results | Standalone and consolidated sections | 16 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q2FY27_2026-09-30/ICICI_Bank_Q2FY27_Results.pdf` |
| ICICI_Bank | Q2FY27 | Presentation | Standalone ROE row; consolidated sections referenced; other fields require review | 65 / 1 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q2FY27_2026-09-30/ICICI_Bank_Q2FY27_Presentation.pdf` |
| ICICI_Bank | Q2FY27 | PressRelease | Standalone and consolidated sections | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q2FY27_2026-09-30/ICICI_Bank_Q2FY27_PressRelease.pdf` |
| SBI | Q3FY26 | Results | Standalone and consolidated sections | 12 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q3FY26_2025-12-31/SBI_Q3FY26_Results.pdf` |
| SBI | Q3FY26 | Presentation | AMBIGUOUS: presentation metric scope not explicitly identified | 56 / 8 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q3FY26_2025-12-31/SBI_Q3FY26_Presentation.pdf` |
| SBI | Q4FY26 | Results | Standalone and consolidated sections | 36 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q4FY26_2026-03-31/SBI_Q4FY26_Results.pdf` |
| SBI | Q4FY26 | Presentation | AMBIGUOUS: presentation metric scope not explicitly identified | 57 / 8 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q4FY26_2026-03-31/SBI_Q4FY26_Presentation.pdf` |
| SBI | Q1FY27 | Results | Standalone and consolidated sections | 29 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q1FY27_2026-06-30/SBI_Q1FY27_Results.pdf` |
| SBI | Q1FY27 | Presentation | AMBIGUOUS: presentation metric scope not explicitly identified | 48 / 8 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q1FY27_2026-06-30/SBI_Q1FY27_Presentation.pdf` |
| SBI | Q2FY27 | Results | Standalone and consolidated sections | 32 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q2FY27_2026-09-30/SBI_Q2FY27_Results.pdf` |
| SBI | Q2FY27 | Presentation | AMBIGUOUS: presentation metric scope not explicitly identified | 47 / 8 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q2FY27_2026-09-30/SBI_Q2FY27_Presentation.pdf` |
| AU_SFB | Q3FY26 | Results | AMBIGUOUS: document-wide metric scope not established from extracted text | 16 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_Results.pdf` |
| AU_SFB | Q3FY26 | Presentation | AMBIGUOUS: document-wide metric scope not established from extracted text | 56 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_Presentation.pdf` |
| AU_SFB | Q3FY26 | PressRelease | AMBIGUOUS: document-wide metric scope not established from extracted text | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf` |
| AU_SFB | Q4FY26 | Results | AMBIGUOUS: document-wide metric scope not established from extracted text | 13 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q4FY26_2026-03-31/AU_SFB_Q4FY26_Results.pdf` |
| AU_SFB | Q4FY26 | Presentation | AMBIGUOUS: document-wide metric scope not established from extracted text | 61 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q4FY26_2026-03-31/AU_SFB_Q4FY26_Presentation.pdf` |
| AU_SFB | Q4FY26 | PressRelease | AMBIGUOUS: document-wide metric scope not established from extracted text | 9 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q4FY26_2026-03-31/AU_SFB_Q4FY26_PressRelease.pdf` |
| AU_SFB | Q1FY27 | Results | AMBIGUOUS: document-wide metric scope not established from extracted text | 11 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q1FY27_2026-06-30/AU_SFB_Q1FY27_Results.pdf` |
| AU_SFB | Q1FY27 | Presentation | AMBIGUOUS: document-wide metric scope not established from extracted text | 48 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q1FY27_2026-06-30/AU_SFB_Q1FY27_Presentation.pdf` |
| AU_SFB | Q1FY27 | PressRelease | AMBIGUOUS: document-wide metric scope not established from extracted text | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q1FY27_2026-06-30/AU_SFB_Q1FY27_PressRelease.pdf` |
| AU_SFB | Q2FY27 | Results | AMBIGUOUS: document-wide metric scope not established from extracted text | 9 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_Results.pdf` |
| AU_SFB | Q2FY27 | Presentation | AMBIGUOUS: document-wide metric scope not established from extracted text | 48 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_Presentation.pdf` |
| AU_SFB | Q2FY27 | PressRelease | AMBIGUOUS: document-wide metric scope not established from extracted text | 7 / 0 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_PressRelease.pdf` |

Low-text means fewer than 30 extracted characters on a page; it is not proof the page is blank. In particular, HDFC Q1 results have 16/16 low-text pages and HDFC Q4 results have 29/32. Their images were not OCR-reviewed; scope or financial details on those pages are **AMBIGUOUS**, not absent. Layout extraction can also scramble charts, so a keyword occurrence is not an identified value.

No two files have identical SHA-256 in the manifest. This does **not** establish that none is a duplicate in content, corrected, superseded or restated. Q4/FY-transition and Q3/Q2 cumulative periods must be read by column, not as single-quarter figures by default. HDFC Q4 cover says annual audited and quarterly results, but the body was not text-readable. SBI Q4 presentation PDF p9 explicitly uses a **year-ended FY25/FY26** heading; its annual P&L is not Q4. See the SBI Q4 Results PDF for quarterly columns before any Q4 extraction.

## Field coverage

`PHASE-2-FIELD-COVERAGE.csv` has one row for every bank × quarter × Phase 1 field (192 rows), an exact path and physical page for each reviewed value, and optional keyword leads for unresolved rows. `AVAILABLE` means the reported figure, period, stated scope and indicated basis were actually identified in the referenced PDF; it does **not** mean source/authenticity, freshness, point-in-time selection, calibration, or execution is approved. `AMBIGUOUS` means a candidate, basis, scope, visual extraction or review is unresolved; a keyword hit is not an established value. `MISSING` means no eligible date-aligned market close was identified in this intake, not that the issuer never published a price. No zeros or values were inferred.

| Bank | Quarter | ROA | ROE | NIM | CASA | GNPA | NNPA | CET1 | CAR | Advances growth | Cost/income | Book/share | Market close |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| HDFC_Bank | Q3FY26 | ? | ? | ? | A | A | A | ? | ? | ? | ? | ? | M |
| HDFC_Bank | Q4FY26 | ? | ? | ? | A | A | A | ? | ? | ? | ? | ? | M |
| HDFC_Bank | Q1FY27 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| HDFC_Bank | Q2FY27 | ? | ? | ? | A | A | A | ? | ? | ? | ? | ? | M |
| ICICI_Bank | Q3FY26 | ? | ? | ? | ? | A | A | ? | ? | ? | ? | ? | M |
| ICICI_Bank | Q4FY26 | ? | ? | ? | ? | A | A | ? | ? | ? | ? | ? | M |
| ICICI_Bank | Q1FY27 | ? | ? | ? | ? | A | A | ? | ? | ? | ? | ? | M |
| ICICI_Bank | Q2FY27 | ? | ? | ? | ? | A | A | ? | ? | ? | ? | ? | M |
| SBI | Q3FY26 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| SBI | Q4FY26 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| SBI | Q1FY27 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| SBI | Q2FY27 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| AU_SFB | Q3FY26 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| AU_SFB | Q4FY26 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| AU_SFB | Q1FY27 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |
| AU_SFB | Q2FY27 | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | ? | M |

**Legend:** A = specifically reviewed filing disclosure with indicated basis; ? = ambiguous or review not completed, including keyword-only leads; M = qualifying market input not identified. This is deliberately conservative: `?` is **not** a claim the value is absent. It also makes the remaining manual review explicit rather than promoting machine-search hits to sourced facts.

## Directly reviewed disclosure observations

All rows below are standalone as stated by their source section. Values are percentages. The same values, exact PDF paths and physical pages are recorded individually in the coverage CSV.

| Bank | Quarter | CASA | GNPA | NNPA | PDF / pages |
|---|---|---:|---:|---:|---|
| HDFC Bank | Q3FY26 | 33.6 | 1.24 | 0.42 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q3FY26_2025-12-31/HDFC_Bank_Q3FY26_PressRelease.pdf` pp1–3: standalone heading p1, deposits p2, asset quality p3 |
| HDFC Bank | Q4FY26 | 34.1 | 1.15 | 0.38 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_PressRelease.pdf` pp1–3: standalone heading p1, deposits p2, asset quality p3 |
| HDFC Bank | Q2FY27 | 31.6 | 1.11 | 0.37 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q2FY27_2026-09-30/HDFC_Bank_Q2FY27_PressRelease.pdf` pp1–3: standalone heading p1, deposits p2, asset quality p3 |
| ICICI Bank | Q3FY26 | ? | 1.57 | 0.39 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q3FY26_2025-12-31/ICICI_Bank_Q3FY26_Results.pdf` pp1–2: standalone heading p1, advances-based figures in note 1 p2 |
| ICICI Bank | Q4FY26 | ? | 1.44 | 0.35 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_Results.pdf` pp1–2: standalone heading p1, advances-based figures in note 1 p2 |
| ICICI Bank | Q1FY27 | ? | 1.42 | 0.36 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q1FY27_2026-06-30/ICICI_Bank_Q1FY27_Results.pdf` pp1–2: standalone heading p1, advances-based figures in note 1 p2 |
| ICICI Bank | Q2FY27 | ? | 1.23 | 0.31 | `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/ICICI_Bank/Q2FY27_2026-09-30/ICICI_Bank_Q2FY27_Results.pdf` pp1–2: standalone heading p1, advances-based figures in note 1 p2 |

HDFC GNPA/NNPA above use gross and net **advances**, respectively. ICICI results p2 note 1 separately discloses advances-based values; its headline ratios use customer assets including credit substitutes. In Q2 FY27 the advance-basis figures above differ from the historical pilot’s customer-assets figures; the pilot remains unchanged. The CSV also records selected presentation values as **AMBIGUOUS**, including ICICI NIM / ROA / ROE / cost-to-income and book value, AU BVPS, and HDFC/SBI advances growth. Those rows specify their own exact PDF/page, unit, observed or unresolved scope, and reason.

## Basis and review limitations

- ICICI Q1 FY27 Results p2 note 1 distinguishes advances from customer assets; the same note is present in each ICICI quarter. Do not pool the two NPA bases. ICICI presentation “Book value (₹)” does not itself say per share; AU presentations explicitly say BVPS but their selected pages do not clearly establish document-wide scope. Neither is automatically accepted for valuation.
- HDFC Q3/FY26 presentation PDF p3 calls its cost/income **core** and excludes estimated employee-benefit impact; ICICI tables say cost-to-income without the same core definition. AU Q4 presentation `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q4FY26_2026-03-31/AU_SFB_Q4FY26_Presentation.pdf` p20 reports Q4 cost/income 59.2%, scope ambiguous; AU Q1 FY27 presentation `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q1FY27_2026-06-30/AU_SFB_Q1FY27_Presentation.pdf` p14 gives Q4 58.6% excluding CGFMU, scope ambiguous. Both are percentages; these are distinct definitions, not conflicting values to silently reconcile.
- HDFC Q3, Q4 and Q2 press releases PDF p1 identify IEA NIM, but precise averaging and annualisation must still be established. AU Q1/Q2 presentations PDF p10 explicitly describe NIM using daily average IEA **including off-book**. ICICI NIM table does not itself establish the IEA denominator, and the tax-refund impacts differ. Never silently annualise.
- SBI presentation metric pages searched do not explicitly establish standalone versus consolidated scope; SBI Results PDFs contain explicitly labelled sections. AU results and selected presentations did not establish scope in extracted text. A bank name on a page alone is not a scope declaration.
- As-of timing, corporate actions, exact market-close dates, issuer/scope of price, share counts and book-equity definitions still require review. No PDF price has been represented as a sourced date-aligned close. A raw keyword scan alone cannot establish non-disclosure, and source dates cannot substitute for leaf-level as-of checks.

## Exit gate and holdout

**Not demonstrated.** The filenames cover four issuers and four quarters, with proposed archetypes large private-sector, public-sector and small-finance; the PDFs themselves have not established four complete, comparable Phase 1 observations for each of three distinct archetypes. The local review has 16 `MISSING` market-close fields and many `AMBIGUOUS` basis/scope fields, plus scanned HDFC results. Four filed quarters are not the same as four comparable quarters.

Tentative design only: once coverage and archetypes are reviewed, reserve Q2 FY27 for each bank from threshold fitting and use prior quarters for development; the remaining third bank could also be reserved by issuer. This Q2 has already been inspected in this inventory and therefore would be an **exposed**, not blind, holdout. A genuinely untouched subsequent sample is needed for a blind check. Do not freeze or use a split as evidence until the corpus is adjudicated.

No scoring thresholds, weights, calibration assets, engine, registry, routing, frontend or pilot files were modified by this inventory.
