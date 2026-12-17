# Consumer v3.0.0 — E-06 adjudication readiness

**Status: ENTERED — ADJUDICATION PENDING.** The entry gate is satisfied; exit criteria V-01–V-13 remain not adjudicated. Entry is not certification, registry eligibility or routing eligibility; all three remain false. This document is a readiness summary, not an adjudication or certification.

- Frozen dataset: `docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json`
- SHA-256: `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`
- Candidate digest: `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`
- Governance determination: `CONSUMER-E06-ADM-2026-12-16`, supplemented by the explicit timing-proxy rule.

## Eight satisfied entry criteria

| ID | Satisfied criterion |
|---|---|
| E-01 | Acceptance evidence reproduces and is clean. |
| E-02 | A13 manifest reproduces and the pins hold under the current gate executor. |
| E-03 | Consumer scoring ladder is ratified and matches emitted scores. |
| E-04 | Candidate commit and artifacts are recorded and reproduce under the gate. |
| E-05 | Version union resolves safely; unrecognised versions fail. |
| E-06 | Qualified 14-observation set is frozen under its digest. |
| E-07 | Three residual requirements carry the required dispositions or computed bounds. |
| E-08 | Gate specification, document and template are present and reproducible under the gate. |

## Record timing and provenance

The exact pinned annual-report PDFs support **3 issuer-dated exchange-cover letters** and **11 Board/auditor signing-date admission proxies**. Signing is not proof of public dissemination, and issuer letters are not independently verified exchange receipt. Other lookback/supplemental source dissemination was not independently established by this rule. All dates are before the shared 2026-12-04 cutoff; HUL FY25 also has the separate 2025-05-30 price-date boundary. PDF pages are one-indexed.

| Observation | Evidence date | Tier | PDF page | Record-level qualification |
|---|---|---|---:|---|
| HINDUSTAN_UNILEVER / 2025-03-31 | 2025-04-24 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 364 | P/E 51.835968 uses total-owner earnings, not continuing earnings; no independently complete action-universe evidence. |
| HINDUSTAN_UNILEVER / 2026-03-31 | 2026-04-30 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 181 | Price contribution uses printed 5% USG and 4% UVG; USG excludes acquisition/disposal effects, UVG includes mix, printed precision may affect score band. |
| DABUR / 2025-03-31 | 2025-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 341 | Classification admitted with determination qualifications; see frozen record metadata. |
| DABUR / 2026-03-31 | 2026-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 409 | Classification admitted with determination qualifications; see frozen record metadata. |
| ASIAN_PAINTS / 2025-03-31 | 2025-05-08 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 220 | Classification admitted with determination qualifications; see frozen record metadata. |
| ASIAN_PAINTS / 2026-03-31 | 2026-05-29 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 230 | Classification admitted with determination qualifications; see frozen record metadata. |
| NESTLE_INDIA / 2025-03-31 | 2025-04-24 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 193 | Classification admitted with determination qualifications; see frozen record metadata. |
| NESTLE_INDIA / 2026-03-31 | 2026-06-05 | PAGE1_EXCHANGE_LETTER | 1 | Classification admitted with determination qualifications; see frozen record metadata. |
| BRITANNIA / 2025-03-31 | 2025-05-08 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 130 | Classification admitted with determination qualifications; see frozen record metadata. |
| BRITANNIA / 2026-03-31 | 2026-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 130 | Classification admitted with determination qualifications; see frozen record metadata. |
| MARICO / 2025-03-31 | 2025-07-24 | PAGE1_EXCHANGE_LETTER | 1 | Classification admitted with determination qualifications; see frozen record metadata. |
| MARICO / 2026-03-31 | 2026-05-05 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 188 | Classification admitted with determination qualifications; see frozen record metadata. |
| AVENUE_SUPERMARTS / 2025-03-31 | 2025-07-19 | PAGE1_EXCHANGE_LETTER | 1 | Group-source supports segment; business model admitted with qualification. |
| JUBILANT_FOODWORKS / 2025-03-31 | 2025-05-14 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 73 | Group-source supports segment; business model admitted with qualification. Continuing/discontinued operations perimeter not silently conflated; discontinued finance and depreciation not separately established. |

## Preserved qualifications and adjudication boundaries

- HUL FY25: external materials corroborate a **2025-05-29 release/submission**, before the 2025-05-30 BSE close, but exact byte identity with the archived PDF is not established. The **51.835968× P/E uses total owner earnings**, not continuing earnings. The NSE action screen’s universe is not known complete; unchanged FY26 share count is retrospective corroboration, not a complete action history.
- HUL FY26: printed 5% sales and 4% volume growth are rounded and have scope/mix differences; the computed price contribution may be sensitive to those limitations.
- Jubilant FY25: continuing and discontinued operations must not be conflated. Note 41C shows nil discontinued revenue but does not separately break down discontinued finance and depreciation; ₹235.75m held-for-sale other current liabilities are not itemized.
- Avenue FY25 retailer and Jubilant FY25 restaurant are the **two group-source-supported segments**; segment and business-model classifications remain admitted with the determination’s record-level qualifications, not a completed independent classification audit.
- The population contains **55 missing metric slots**; none was recoded as genuine record-level `NOT_APPLICABLE`. The separate structural engine NA outputs are not evidence of record-level NA. The genuine record-level NA floor was waived, not fabricated.
- Sample and classification admission is qualified: 12/12 sampled derived metrics and 53/248 distinct raw occurrences match, but this is not a full independent audit of all three sampled records. 43/43 populated metric arithmetic matches; 30/30 archived PDF hashes were checked at freeze.
- Zero synthetic pipeline imputations is the determination’s governance disposition, not a population-wide independent certification: the underlying ledger has 42 unconditional metric findings and one HUL action-conditional metric.
- Marico India-only and consolidated disclosures are not silently equated. Asian Paints segment claims fail closed where scope is unestablished. Dabur FY25 Notes 27/30 do not identify or explicitly declare nil current maturities; FY26 ₹249.71 crore unsecured loan is not equated to ₹249.42 crore NCD reclassification.
- Britannia FY26 July submission versus September-named pinned PDF remains unproven byte-identical; no backdating. The historical admission rule is separate from live 200-day valuation freshness; eight annual-series resolver outcomes were STALE at the actual 2026-12-04 cutoff.

Detailed individual metric statuses, missing reasons, source bindings, sample and classification qualifications are preserved in the frozen dataset and `consumer-e06-admission-determination.json`; this summary does not amend them.

## Deferred change

FCF yield is deferred to v3.1.0; the existing sensitivity artifacts are non-binding only. See `CONSUMER-FCF-YIELD-V3.1-DEFERRAL.md`. No v3.0.0 FCF pillar or v1 registry change is made.
