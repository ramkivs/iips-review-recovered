# Phase 1 — directly sourced issuer disclosures

## AU Small Finance Bank CET I

The issuer hosts Pillar 3 disclosures with an explicitly labelled **CET I Ratio** for each required quarter. These values are reported directly, not inferred from Tier I:

| Quarter end | CET I | Total CAR in same table | Issuer source |
|---|---:|---:|---|
| 31 Dec 2025 | 17.14% | 19.01% | [Pillar 3 disclosure](https://www.au.bank.in/pdfs/regulatory-disclosures/2025-2026/pillar-iii-disclosures-31st-december-2025.pdf) |
| 31 Mar 2026 | 16.86% | 18.68% | [Pillar 3 disclosure](https://www.au.bank.in/pdfs/regulatory-disclosures/2025-2026/PILLAR-3-Disclosures-at_March-31-2026.pdf) |
| 30 Jun 2026 | 17.14% | 18.93% | [Pillar 3 disclosure](https://www.au.bank.in/pdfs/regulatory-disclosures/2026-2027/PILLAR-3-DISCLOSURES-AT-June-30-2026.pdf) |
| 30 Sep 2026 | 16.81% | 18.54% | [Pillar 3 disclosure](https://www.au.bank.in/pdfs/regulatory-disclosures/2026-2027/PILLAR-3-Disclosures-at_Sep-30-2026.pdf) |

Each appears in the document's **Table DF-2, Capital Adequacy, Total and Tier I Capital Ratio**. The March and September text says the bank has no subsidiary, associate or joint venture for consolidation. December's document describes a changed regulatory treatment of deferred tax assets and first-loss credit enhancement relative to prior periods; profit/dividend treatment still needs review.

**Evidence boundary:** the web fetch returned parsed PDF text, not the original PDF bytes. Thus no PDF hash, verified physical-page locator, contemporaneous publication date or historical capture is claimed. `PHASE-1-AU-PILLAR3-SOURCED.json` records the transcription and URLs; its hash identifies that record, **not** the issuer PDF. These four observations are now source leads rather than unlocated ambiguities, but remain ineligible until the original-byte, date, scope and basis gates are satisfied. The original review is retained as history.

## Annual reports located directly

- [AU FY2025–26 annual report](https://www.au.bank.in/hi/pdf/annual-report-fy26.pdf): web-rendered opening pages contain the FY26 BVPS figure ₹267 and CASA mix of deposits 28%. These corroborate existing *reported leads*; they do not prove share-denominator components. The PDF fetch tool only returns the first 30 pages and parsed text.
- [HDFC Bank FY2025–26 annual report](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/annual-reports/2025-26/reports/HDFC_Bank_IR26.pdf): an issuer annual-reports page links this PDF. Parsed opening pages are accessible, but no complete annual-report methodology or byte-level equivalence to the supplied release asset is asserted.
- [SBI FY2025–26 annual report](https://sbi.bank.in/documents/17836/58092042/Annual+Report+FY2026.pdf/0f165880-8752-4d67-6d87-422984f5cc3f?t=1778164340579): issuer-hosted opening pages are accessible as parsed text; standalone financial statements are listed later than the tool's first-30-page limit. SBI quarterly BVPS is not established by this discovery.

The above sources are issuer-hosted links, not proof of exact identity with the PDFs already supplied in the public release. The release asset host remains inaccessible to raw-byte download in this sandbox. There is a host-clock/session-date discrepancy; do not infer observation or publication dates from the web page, filename or report period, or backdate later-captured evidence.

## Market closes and remaining work

NSE's [All Reports](https://www.nseindia.com/all-reports) identifies the current CM-UDiFF common bhavcopy report, and historical reports are available there. However, the 16 requests still have no pinned as-of, market date, security/listing IDs or action coverage. A general web quote, unrelated trading day or guessed date is not a valid substitute; all 16 remain missing. Continue exact exchange-to-byte provenance, source hashing, BVPS denominator and issuer/market identity work. No scoring or routing changes.
