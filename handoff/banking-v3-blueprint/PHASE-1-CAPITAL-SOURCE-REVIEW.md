# Banking Phase 1 — targeted capital source review

**Review only; all entries remain WITHHELD.** The existing inventory and triage CSVs are unchanged. Figures below were read visually from the identified physical PDF pages, are bank-reported leads, and are not calculations or admitted observations. The local SHA-256 values match their original intake-manifest claims; matching hashes identify bytes, not issuer authentication or historical availability. Dates on documents or in later-captured exchange records are claims, not independently verified publication/observation dates. The claimed 2026-12-24 intake run is later than the historical 2026-12-13 pilot and is hypothetical relative to the session-supplied current date; preserve `retrieved_later` and resolve the clock discrepancy. Scope, identity, actual provenance and as-of ordering remain open.

All paths below are relative to `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/`. Percentages are as printed. No ratio has been derived from another ratio.

## ICICI Bank — Q4 FY2025–26, period ended 31 March 2026

The inherited inventory cites the **later Q1FY27 presentation** for Q4 capital. The original Q4 presentation is already in the corpus and has the same reported numbers, offering a same-quarter source lead rather than requiring that later-period presentation:

| Field | Reported % | Source and physical page | SHA-256 |
|---|---:|---|---|
| CET1 | 16.35 | `ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_Presentation.pdf`, p31 | `0837ccc948a1b6ee40c47f5845a0ae4d510210e726224c9563796993777798aa` |
| Total capital / CAR | 17.18 | Same presentation, p31 | `0837ccc948a1b6ee40c47f5845a0ae4d510210e726224c9563796993777798aa` |

Page 31 is headed **Standalone capital adequacy**, shows the March 31, 2026 column, and separately shows risk-weighted assets. Its footnote says the March figures are **after reckoning the impact of proposed dividend**. The separate footnote excluding nine-month profits applies to the December 2025 comparative column; it must not be applied silently to March. The same March figures and proposed-dividend caveat appear in the issuer's Q4 press release, physical p1, `ICICI_Bank/Q4FY26_2026-03-31/ICICI_Bank_Q4FY26_PressRelease.pdf`, SHA-256 `6b507e6748fca41f0c15f74fe66a315ec3bf371bd94befb07440adacce274e75`; that document bears an April 18, 2026 date claim. Q4 standalone Results p1 independently displays CAR 17.18%, SHA-256 `731df7dda7663bdc832c0deb49db0aaf5bbc1c0cce7aca70dc60adfcd14ad368`. These are not three independent issuer attestations.

The later-quarter citation problem is therefore avoidable **as a source-period issue**, but neither the Q4 document's claimed date nor the later-captured NSE candidate establishes authenticated publication or possession of these exact bytes at a chosen as-of. The release's similarly named ICICI Q4 presentation and results have hashes different from the original intake PDFs; no URL-to-byte match is established. No claim of candidate eligibility follows.

## AU Small Finance Bank — reported CAR, four quarter ends

Previously the inventory left all four CAR rows ambiguous despite having results locators. Direct visual review found these more precise, reported quarterly capital adequacy figures:

| Quarter | Quarter end | CAR % | Source: `AU_SFB/…` | Physical pages | SHA-256 |
|---|---|---:|---|---|---|
| Q3 FY2025–26 | 2025-12-31 | 19.01 | `Q3FY26_2025-12-31/AU_SFB_Q3FY26_Results.pdf` | 4; note 11 on 8 | `c705812a21eb39d449b1da12adae4f11c37ba2fbdff4e31dc1803b2461ae9110` |
| Q4 FY2025–26 | 2026-03-31 | 18.68 | `Q4FY26_2026-03-31/AU_SFB_Q4FY26_Results.pdf` | 3; notes 14–15 on 9 | `9bb13c6d9701842dceb08828339bd2185256a1e965c144967e8c0fe7f66071e2` |
| Q1 FY2026–27 | 2026-06-30 | 18.93 | `Q1FY27_2026-06-30/AU_SFB_Q1FY27_Results.pdf` | 3; note 10 on 6 | `a1b3f4778e1d92c633b47e0af3e14420b2dce167caba45ea95a4c7b72105fb8e` |
| Q2 FY2026–27 | 2026-09-30 | 18.54 | `Q2FY27_2026-09-30/AU_SFB_Q2FY27_Results.pdf` | 2; note 13 on 7 | `894f3251bafa9d60781c06ddb2ced762ee61c320a0a640608af7f6a28ad67b4e` |

For Q2, 18.54% is visually read from the results table; the presentation's separately reported CRAR is 18.5% at one decimal. The Q2 text layer did not support the initial keyword search reliably, so the image was checked rather than inventing OCR digits. The Q3/Q4/Q1 results notes reference the applicable RBI capital directions; Q4 note 14 says the proposed dividend's effect was considered. Q2 note 13 says intangible assets are deducted for CAR and net-worth computation from 30 September 2026. These notes are not a complete reconciliation of capital/profit treatment across periods. Scope is the standalone-bank lead; the reviewed results state that consolidation is not applicable because there are no subsidiaries, associates or joint ventures. Source identity and as-of checks remain open.

### CET1 is still missing

AU presentations report **Tier I / CRAR**, not CET1 / CRAR. Tier I cannot be silently substituted for common equity Tier 1. A preliminary text-layer search of the eight AU quarterly Results/Presentation PDFs found no `CET1`, `CET-1`, `CET 1` or `common equity tier` string; this is not exhaustive visual/OCR evidence that the figure is absent. The results refer to bank Pillar III regulatory disclosures. If available, the useful next artifacts are AU's **Pillar III / Basel capital disclosures** for quarter ends **31 Dec 2025, 31 Mar 2026, 30 Jun 2026 and 30 Sep 2026**, including publication/capture provenance. They may or may not report CET1 on the required basis; inspect rather than assume. Their absence does not stop review of the existing corpus.

## BVPS and next steps

ICICI Q4 presentation p9 labels `Book value (₹)` and reports 471.2, but that label alone does not prove a per-ordinary-share denominator or equity components. AU presentations explicitly label BVPS, but share class and equity denominator remain unproven. Do not equate these with independently established ordinary-share BVPS or calculate P/B. Market closes, source-to-announcement joins, as-of provenance and other fields remain open. Phase 2 cohort/calibration and qualification/routing are untouched.
