# Consumer v3 — supplemental provenance and V-10 source check

## Outcome: no admission; primary-byte verification blocked

**Emami: BLOCKED / UNVERIFIED. ITC: BLOCKED / UNVERIFIED. V-10 negative/zero PBT: NOT VERIFIED.** No supplemental cohort observation has been staged or admitted: the exact primary PDF bytes, publication-timing and complete corporate-action evidence required by the plan are not all available here. Parsed primary-source text is useful to locate a lead but cannot establish a PDF SHA-256 or prove the exact bytes' publication time. This note does not modify the immutable 14 records, gate, calibration, v1 registry or Hospitality state.

## Emami — unresolved owner-profit precision

The page tool rendered the issuer's [audited FY25 consolidated results](https://www.emamiltd.in/wp-content/uploads/2025/05/17003217/emami-fr-q4-2024-25.pdf), chunk 3: profit attributable to equity holders is **80,646 lakh** for the year ended 31 March 2025. The earlier staged annual-report page extract records **80,646.81 lakh**. The difference is **0.81 lakh**; absent a documented rounding/truncation rule, restatement, extraction or presentation explanation, these cannot be treated as reconciled. The primary PDF page layout and exact bytes have not been independently reviewed here. The issuer-hosted board letter shows a 16 May 2025 signature, but that is not independently verified exchange receipt or the publication timestamp of those exact bytes. The prior staged results-file hash `1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641` is historical metadata only, not a hash calculated against this rendering.

**Blockers:** obtain and hash both exact primary PDFs; verify original page layout and whether the numbers are rounded, restated, or extracted incorrectly; independently establish relevant dissemination before 30 May 2025; verify BSE price, share count and complete corporate-action coverage between the share-count date and price date. No P/E is staged and no difference is silently resolved.

## ITC — timing, primary-byte and action coverage incomplete

The issuer-hosted [consolidated financial results](https://itcportal.com/content/dam/itc-corporate/pdfs/quarterly-results-2024-2025/march-2025/ITC-Financial-Result-Q4-FY2025-cfs.pdf), as rendered in the prior triage, state FY25 profit attributable to owners **₹34,746.63 crore**, including total-operations effects, and identify board approval on 22 May 2025. The results' own approval date does not by itself establish the publication time of the exact bytes. The earlier staged result hash `e1e2a9cb6d42e0d15db78bed532f2c77a6956f12dc428da7b7db7aed1cc86d02` relates to a separately named file; byte identity with the issuer-hosted PDF is not established. No exact primary PDF hash was newly computed and no complete corporate-action coverage was established.

**Blockers:** obtain and hash the exact original results and exchange dissemination evidence, dated qualified close and shares; verify all share-changing actions through the price date, issuer classification and the discontinued-operations/demerger perimeter. ITC is not staged or counted as a V-09 crossing.

## V-10 — negative-PBT source check

The pinned frozen evidence archive at commit `b7359b0b09c171a611e42b9604bf33d41b7528a3` contains the frozen Consumer source set but not the previously staged Godrej annual report or its quarterly results. A parsed [NSE-hosted Godrej May 2025 results filing](https://nsearchives.nseindia.com/corporate/GODREJCP_06052025185209_SE_Outcome_of_BM_06052025_Final_Signed.pdf) contains comparative FY24 Q4 results; this is a **lead**, not a pinned or hashed source-byte verification. The previously indexed Q4 consolidated negative-PBT value cannot be promoted to verified evidence without the exact source bytes, same-period inputs, filing timing and actual period-policy validation. Annual FY24 PBT was positive; do not label that annual period negative.

No new actual resolver run is represented as a verified negative/zero-PBT transcript. The previous positive-PBT `INVALID / FIELD_OUT_OF_RANGE` replay used a prior text extract and simulated filing metadata; it remains provisional as documented in [the transcript](CONSUMER-V3-V10-V12-VERIFICATION-TRANSCRIPT.md). No missing field was made zero, and NIL, missing and negative PBT remain distinct. A verified source-backed negative or zero PBT transcript, as well as the separately requested unavailable and NIL examples, remain open.

## Access and next action

The repository's pinned frozen-source Git archive was checked by listing its files. It does not contain the staged Emami, ITC or Godrej source PDFs. The page tool provided parsed text but not original PDF bytes. Direct sandbox outbound access is restricted to the permitted hosts; prior requests to issuer domains failed, so no checksum is fabricated. The source-level audit is not complete.

To unblock, provide or make accessible the exact primary PDFs (Emami May 2025 consolidated results and FY25 annual report; ITC May 2025 consolidated results; Godrej FY24 audited quarterly results and necessary same-scope inputs), exchange publication/receipt records and complete corporate-action evidence. Their exact bytes can then be hashed, parsed and audited before any separate-cohort staging or V-10 resolver execution. Historical claimed source hashes can be compared with the newly obtained bytes, not substituted for them. The [existing source triage](CONSUMER-V3-SUPPLEMENTAL-COHORT-SOURCE-TRIAGE.md) contains the earlier arithmetic leads and full scope qualifications.
