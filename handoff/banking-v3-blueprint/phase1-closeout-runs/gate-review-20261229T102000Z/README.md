# Phase 1 — further gate reconciliation

This is an additive offline review; original snapshots, frozen worklist and decisions are unchanged.

## Mismatch evidence

- All 16 intake PDFs match their original claimed SHA-256; all 16 differ from the candidate hashes recorded in the mismatch template. The 16 candidate hashes each match one entry in the public release inventory. These are inventory joins, not proof of exchange origin.
- 4/16 candidate byte sets are locally available and hash-matched; their extractable page-text comparisons and affected row numbers are in `mismatch-review.json`. Empty scanned pages cannot establish agreement; matching text cannot establish identical graphics, provenance or timing.
- The three available HDFC Q2 FY27, Q3 FY26 and Q4 FY26 presentation candidates are one-page letters pointing to the bank's investor-relations site, not the intake slide decks (45, 37 and 38 pages respectively). This explains their document-type mismatch; it does not authenticate or replace the decks. The available ICICI Q1 FY27 candidate has 59/59 nonempty intake pages matching at offset +1 in normalized extracted text; that is content correspondence, not byte or visual identity. Together these four cases cover 33 of the 92 quarantined rows; none is admitted.
- The other 12 candidate PDF bodies could not be retrieved from GitHub release assets in this environment because the asset host connection failed. Their hashes remain inventory claims, not independently read candidate bytes in this review.
- The source summary's RESTAMPED_NSE_SAME_FILING assertion conflicts with all 16 template entries PENDING_MANUAL_CHECK. We did not adjudicate the 16 document-level verdicts; all 92 associated rows remain WITHHELD. HDFC Q4's available candidate is a notice, not the separate presentation; do not equate them.

## Market evidence

- All 16 market-gate rows join to a captured sidecar claim by issuer, quarter, quarter end, ticker and BSE code. This corrects a stale **MISSING** attachment description: there are now 16 candidate close claims, not 16 admitted prices.
- Four 2026-03-30 claims match a local full-file SHA-256 and the identity/date/close rows in that file. It is a prior-session lead for 2026-03-31, not an automatic quarter-end substitute. For the other 12, the claimed source CSV bytes are not present in this snapshot and were not independently verified in this review.
- Recorded-at dates and file paths are operator claims. The source says 2026-12-29; the session assessment date is 2026-12-13. Preserve the date discrepancy and retrieved-later status; do not backdate or treat these as authenticated historical captures.
- Corporate-actions coverage and BSE calendar-open evidence remain NOT_EVIDENCED, as do exchange-origin, security-continuity, as-of selection and applicable chronology gates. All 16 rows remain WITHHELD; Phase 1 admission remains false.

Candidate page text, file hashes and claimed URLs do not authenticate exchange publication. No score, calibration, route or Phase 2 setting was changed.
