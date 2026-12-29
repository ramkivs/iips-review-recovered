# Phase 1 — targeted Windows evidence review

The operator supplied a targeted ZIP containing three NSE-candidate PDFs and selected database observations. The three PDFs are now preserved, hash-checked and available under `evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228/review-attachments/`. Their bytes match the earlier operator receipt claims and the corresponding prior release asset digest claims. This checks byte consistency, not the authenticity of the original download, an announcement-to-attachment join, or historical possession.

## Three mismatches: actual PDF bytes now inspected

| Case | Local / candidate pages | Direct same-extractor text comparison | Decision |
|---|---:|---|---|
| HDFC Q4FY26 presentation | 38 / 1 | No offset page match | Candidate is the earnings-call **notice**, not the presentation. Keep the intake presentation separate. |
| HDFC Q2FY27 results | 17 / 24 | **17/17** local pages equal candidate pages at offset +1 after whitespace normalization | Strong document-content correspondence, not identical PDF bytes or proof of filing publication/capture. |
| ICICI Q1FY27 presentation | 59 / 60 | **59/59** local pages equal candidate pages at offset +1 after whitespace normalization | Strong document-content correspondence, not identical PDF bytes or proof of filing publication/capture. |

The earlier operator/local-extractor text-hash discrepancies on HDFC Q2 pages 2, 4, 6 and 10 remain recorded: the earlier run's local text hashes were not reproduced here. Now both actual PDFs have been extracted with the **same extractor in this environment**, and all 17 page-text pairs agree. This resolves the same-extractor comparison question, not why the prior extraction differed, visual equivalence or underlying byte identity. The separate NSE-hosted parsed texts describe the HDFC results and ICICI presentation with cover letters; an exact authenticated filing-to-bytes chain and historical timing remain open.

## Four-bank market observations

The exported database reports **52 close rows: 13 dates for each of four banks**, with 13 capture metadata records. The exported identity summaries contain 260 claims (five types × 13 rows × four banks), consistent with the same exported symbol/ISIN/instrument/venue; they originate from the same store and are **not independent continuity or corporate-action proof**. Raw capture blobs and the full database were not exported. All prices below are BSE `ClsPric` **claims**, not NSE prices or automatically admissible observations.

| BSE session | AU SFB | HDFC | ICICI | SBI | Evidence state |
|---|---:|---:|---:|---:|---|
| 2025-12-31 | 994.40 | 991.75 | 1342.90 | 982.20 | Exported row/capture claims only |
| 2026-03-30 | 842.75 | 731.80 | 1205.20 | 979.80 | Local file hash matches capture claim; eight selected row fields match for each bank |
| 2026-06-30 | 1037.30 | 798.40 | 1376.40 | 1027.10 | Exported row/capture claims only |
| 2026-09-30 | 1015.00 | 709.70 | 1322.50 | 960.70 | Exported row/capture claims only |
| 2026-12-24 | 952.00 | 861.20 | 1630.25 | 1092.00 | Local file hash matches capture claim; eight selected row fields match for each bank; future to assessment date |

The two local comparisons cover `TradDt`, `ISIN`, `FinInstrmId`, `TckrSymb`, `ClsPric`, `TtlTradgVol`, `Src` and `Sgmt`. Matching source-file hashes and selected rows corroborate local consistency, **not** official exchange origin, full-file uniqueness, raw-unadjusted methodology or same-share continuity. The March 30 candidate is the prior-session lead for March 31, not an automatic quarter-end/as-of substitution. The four quarter-reference dates are linked to the 16 market rows as context; the 24 December figure is a separate ceiling-date reference repeated for context, not 16 distinct prices. The common current-review BSE snapshot remains December 11.

All 52 exported rows claim retrieval on **26 or 27 December 2026**, after their event dates and after the **13 December assessment date**; the December 24 event is itself after that assessment date. These dates are operator/clock claims, not authenticated historical capture. They conflict with the session review date and cannot establish historical possession at the pilot or the 24 December ceiling. Preserve `retrieved_later`, do not backdate, and do not use a future-dated record as a present close. A later capture is useful evidence of content but is not silently substituted for a required historical capture.

## Status

The explorer now shows 16 quarter-date reference links plus the separate 24 December claims; their financial input values remain unpopulated and their decisions are `UNADMITTED_CLOSE_REFERENCE_ONLY`. The Windows rows are not proof that all 16 candidate values are absent; they are unadmitted evidence with identifiable outstanding date, origin, action and methodology requirements. No close, BVPS, input, score or engine has been promoted. The formal qualification, scoring, routing and Phase 2 boundary are unchanged.

> **Later HDFC Q4 clarification:** the operator supplied the notice and the 38-page earnings presentation separately. The presentation matches the intake bytes; the substantive-document gap is resolved, while admission remains blocked pending provenance and chronology. See `PHASE-1-HDFC-Q4-ARTIFACT-REVIEW.md` and its additive manifest. The 1-page notice remains a pointer, not the slides.
