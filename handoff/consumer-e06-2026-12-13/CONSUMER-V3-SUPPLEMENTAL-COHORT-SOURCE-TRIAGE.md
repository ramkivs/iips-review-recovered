# Consumer v3 — supplemental cohort source triage

## Status

See the subsequent [primary provenance and V-10 check](CONSUMER-V3-SUPPLEMENTAL-PROVENANCE-V10-CHECK.md): Emami and ITC remain blocked, and no pinned negative-PBT transcript has been established.

**Lead review only: no supplemental observation admitted and no exit coverage claimed.** A targeted review of issuer-hosted, parsed financial results has advanced the Emami and ITC P/E leads beyond their previously incomplete first-eight-page extraction. Neither source PDF was obtained as bytes or freshly hashed in this pass, and market-action completeness, publication timing, source identity and audit remain open. The immutable frozen 14 and E-06 gate are unchanged. The [cohort plan](CONSUMER-V3-SUPPLEMENTAL-VERIFICATION-COHORT-PLAN.md) remains the admission rule.

## Emami FY25: consolidated owner profit located in results

The issuer-hosted [16 May 2025 board outcome and FY25 audited results](https://www.emamiltd.in/wp-content/uploads/2025/05/17003217/emami-fr-q4-2024-25.pdf), retrieved via the page tool as parsed PDF text (chunk 3), presents the **consolidated** year ended 31 March 2025, in INR lakh:

- Profit after tax: **80,274**; profit attributable to equity holders of parent: **80,646**; non-controlling interest **(372)**. Do not use total PAT as owner earnings.
- Paid-up equity capital **4,365 lakh**, face value **₹1**. The board letter in chunk 0 states a dividend on **436,500,000** shares and is digitally signed 16 May 2025. The page-tool text is not verification of exchange receipt or exact publication time.
- The previous staged review records a 30 May 2025 BSE close of **₹584.15** and annual-report owner profit **80,646.81 lakh**. At 436,500,000 shares, arithmetic gives **31.617374×** using the rounded 80,646 lakh result and **31.617057×** using the annual-report figure. These are leads, **not qualified P/E observations**.

**Discrepancy requiring review:** the result text says 80,646 lakh, while the later annual-report extract says 80,646.81 lakh. A difference of 0.81 lakh is greater than a half-lakh rounding interval under ordinary nearest-integer rounding. Do not silently round, assume truncation, or combine a later higher-precision annual value with a pre-publication price. Inspect the original PDF pages and applicable presentation/restatement notes; confirm OCR/layout, both source versions, and public availability by the price date. Independent corporate-action coverage from fiscal year end through the price date and qualified market data remain required. The screen used for the initial assessment has unknown action-universe completeness.

The old staged source metadata records results-file SHA `1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641` and annual-report SHA `9ba41e520ac25576a572b39d6dc635c6ed0efec8108c5aea1a09bbcf4c05473f`; these are **historical reported hashes, not freshly verified source bytes**. Exact-byte identity between the currently rendered issuer URL and those staged files has not been demonstrated.

## ITC FY25: consolidated result and share capital located

The issuer-hosted [consolidated Q4/FY25 financial results](https://itcportal.com/content/dam/itc-corporate/pdfs/quarterly-results-2024-2025/march-2025/ITC-Financial-Result-Q4-FY2025-cfs.pdf), parsed chunk 0, states FY25 total profit attributable to **owners of parent ₹34,746.63 crore**, continuing profit ₹20,036.47 crore and discontinued profit ₹15,016.01 crore; the latter is a **total group** amount, not automatically the owners-only discontinued figure. It states results were approved on **22 May 2025** and the issued and paid-up share capital was **₹12,514,119,781** at 31 March, with ordinary shares of ₹1 each: **12,514,119,781 shares**. The historical review's 30 May BSE close of **₹417.90** implies an arithmetic **15.050814×** using total owner profit and that share count.

These inputs are consistent with the earlier annual-report lead at the printed values, but the parsed results' May 22 approval statement is not independent proof of exact-byte public dissemination before the price. Inspect source PDF bytes and clarify the parsed paid-up-capital formatting against the original page. Verify corporate actions and share basis through the price date, classify ITC under the approved Consumer scope, assess the January hotel demerger, and make explicit that the owner earnings denominator is total operations with discontinued effects—not continuing-only. The prior staged results SHA `e1e2a9cb6d42e0d15db78bed532f2c77a6956f12dc428da7b7db7aed1cc86d02` pertains to a separately named source and is not a fresh hash or proof of exact identity with this issuer-hosted PDF. No observation or V-09 crossing is admitted.

## V-10 and other coverage remain unresolved

The Godrej FY24 annual primary PDF was not found in the pinned frozen-source archive; the prior extracted-page artifact and reported SHA remain available but are not a fresh PDF-byte verification. The Q4 negative-PBT search lead has not been pinned and reverified, and the resolver's period rules and required same-scope inputs remain unconfirmed. The FY24 positive-PBT out-of-range replay remains provisional as documented in the [V-10/V-12 transcript](CONSUMER-V3-V10-V12-VERIFICATION-TRANSCRIPT.md). No real zero-PBT, unavailable or NIL case is admitted by this note.

The leverage >2.5–3.5× and >3.5×, price contribution >30% and resilience <0.8 coverage targets also remain open. Godrej's leverage estimate excludes unresolved debt components and cannot treat dashes as zero; Emami resilience sensitivities exceed 0.8 and remain unadmitted. No v1 brand-loyalty or FCF-yield number was supplied.

## Reproduction and next source work

The page tool returned parsed text for the cited issuer-hosted PDFs; it did not expose exact PDF bytes for SHA-256. Decimal arithmetic above can be checked from repository root:

```sh
python3 - <<'PY'
from decimal import Decimal as D
for p,s,e in [('584.15','436500000','8064600000'),('584.15','436500000','8064681000'),('417.90','12514119781','347466300000')]:
 print(D(p)*D(s)/D(e))
PY
```

Next obtain the original files through an authorized available source, hash and compare against the historical manifest, read relevant original table layouts and filing notices, resolve the Emami profit discrepancy, and verify exchange price/share actions and publication timing. Record failed leads and independent source-level audit before any supplemental admission. This work does not change V-08/V-09, V-10 or V-13 formal statuses.
