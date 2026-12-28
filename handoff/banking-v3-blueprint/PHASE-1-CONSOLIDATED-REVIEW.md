# Banking Phase 1 — consolidated review and remaining gaps

`PHASE-1-REVIEWED-INPUT-SET.json` brings the original 192-row overlay and both continuation reviews into one review-only view, with source paths, one-based physical PDF pages, local byte hashes and basis caveats. It preserves inherited inventory values separately from reviewed leads; source-document hashes identify the review inputs. It does not replace the source documents, authenticate a filing, change a qualification decision, or make a value usable for scoring.

| Review state | Rows | Meaning |
|---|---:|---|
| Reported lead, withheld | 160 | A reported figure or lead was located; target basis, issuer scope, provenance and dates remain open. |
| Ambiguous, withheld | 16 | Insufficient or conflicting source/period/basis, including approximate values. A few records retain an explicitly approximate source lead. |
| Missing | 16 | Market closes, not invented or selected from unrelated portfolio prices. |

All 192 remain ineligible. Four AU CET1 rows now have issuer-hosted Pillar 3 parsed-text leads, but no downloaded PDF-byte hash or visually verified page; Tier I was not substituted. SBI BVPS remains unresolved, and the four SBI CASA leads are **domestic-deposit** ratios, not necessarily the required total-deposit ratio. No arithmetic was used to manufacture a financial observation. NIM, growth, capital profit/dividend treatment, expense adjustments, share class and period/scope comparability remain open as described in the row notes and earlier methodology reviews.

## Correction and source confidence

The prior 93-row review misread the SBI Q1FY27 ROE table. Physical p25 of `SBI_Q1FY27_Presentation.pdf` puts **17.87% under Q1FY27**, with Q4FY26 blank. Q1 p6 and Q2 presentation p25 agree on the Q1 label. The Q2FY27 quarterly cell is blank, while 20.21% belongs to H1FY26. The corrected lead remains withheld because this does not establish issuer authenticity, equity denominator or historical capture. The 93-row review has been corrected; the correction is also recorded in the continuation addendum. No value is inferred for Q2, Q3 or Q4.

`PHASE-1-FILING-PATH-RECONCILIATION.md` lists 14 same-path, different-host candidate links; none establishes a local PDF's exact announcement-to-attachment chain. Earlier release comparison found 15 matching and 17 differing local/exchange-named PDF digests, but filenames and matching hashes do not link a PDF to a particular filing. NSE records and the release were captured later according to their claims, not proof of possession on the historical pilot date. The available annual-report release assets and differing exchange PDF copies could not be inspected in this sandbox; their existence is not disputed and no re-upload is requested.

The session-supplied date and host clock differ. Preserve the claimed dates and `retrieved_later`, do not backdate, and do not infer publication, observation or exact as-of ordering from filenames or retrieval metadata. The original overlay remains historical; use this consolidated view and the underlying sources together.

## Next work when evidence is accessible

- Establish exact filing-to-attachment-to-local-byte identity, publication/observation dates, quarter-end and as-of ordering; validate historical capture separately from publication.
- Inspect the already supplied annual-report bytes for AU CET1 and the relevant bank BVPS, NIM and equity/share definitions; do not treat inability to fetch the release as evidence of absence.
- Supply or locate independently verifiable, date-aligned same-share raw EOD closes, identity, market calendar and corporate-action coverage; keep all 16 missing until established.
- Establish three distinct comparable archetypes and four comparable quarters per bank before any separately reviewed Phase 2 calibration or routing. No V1, scoring, routing, qualification, manifests or baseline CSVs were changed.

## Subsequent direct sources

`PHASE-1-AU-PILLAR3-SOURCED.json` records issuer-hosted parsed-text leads for AU CET I across all four quarters; the input set incorporates these as withheld leads. Raw PDF bytes and the original release PDF bytes are not available in this environment. See `PHASE-1-DIRECT-SOURCE-REVIEW.md` for sources and limitations.
