# HDFC Bank — share-capital and equity-component source review

The local intake already contains stronger **reported component leads** for HDFC than the generic “denominator unknown” status suggested. The following are visually transcribed from the bank's **standalone** financial-results tables. These tables report paid-up **equity share capital**, face value ₹1 each, and a separate “net worth” line; they do not define the BVPS chart's numerator or exact share-count denominator.

| Period end | Paid-up equity share capital (₹ crore) | Reported net worth (₹ crore) | Results source, physical PDF page | Standalone BVPS chart (₹/share) | Consolidated BVPS chart (₹/share) |
|---|---:|---:|---|---:|---:|
| 31 Dec 2025 | 1,538.46 | 5,26,944.57 | Q3FY26 Results p3 | 353 | 367 |
| 31 Mar 2026 | 1,539.34 | 5,46,325.46 | Q1FY27 Results p1, prior year comparative | 366 | 381 |
| 30 Jun 2026 | 1,540.13 | 5,66,201.13 | Q1FY27 Results p1 | 379 | 394 |
| 30 Sep 2026 | 1,541.86 | 5,66,722.23 | Q2FY27 Results p1 | 379 | 395 |

Both BVPS chart series above are directly labelled in the local Q2FY27 presentation, physical page 31. The March figure is independently repeated in the Q4FY26 presentation p30. The Q1 and Q2 charts' equal standalone BVPS values **do not** establish that net worth, shares or basis stayed unchanged. The ₹395 figure is the consolidated chart value, not proof of the operator's original ₹395 claim or of a standalone value.

The Q2FY27 results p3 standalone balance sheet separately reports, as at 30 Sep 2026, capital ₹1,541.86 crore, employees stock options / units outstanding ₹5,107.81 crore, and reserves and surplus ₹5,77,604.60 crore. Its consolidated balance sheet p10 separately reports capital ₹1,541.86 crore, employees stock options / units outstanding ₹5,107.81 crore, reserves and surplus ₹6,01,927.19 crore, and minority interest ₹23,584.23 crore. These are **separate statement lines**, not a demonstrated BVPS formula; in particular the options line is currency, not a share count.

**Ambiguous header:** in the local p3 standalone balance sheet the first two column headers both visually read “As at 30.09.2026”; the second date is not inferred. The September 2026 values above are taken from its first column and the unambiguous September 2026 results p1. The consolidated p10 comparative header reads 30.09.2025. The year-end financials are comparative in a later Q1 document, not proof that the later document existed at the year end.

The machine-readable `PHASE-1-HDFC-EQUITY-COMPONENT-LEADS.json` records exact local paths, SHA-256 hashes and physical pages. Local hash equality proves byte consistency only, not issuer-to-filing download provenance, publication date or historical possession. **No per-share amount has been computed**, no financial line was promoted to the chart numerator or share denominator, and all four BVPS observations remain withheld. Clarify net-worth definition, exclusions, options, ordinary shares outstanding and the chart methodology against authenticated contemporaneous filings before any admission. No price-to-book is calculated.
