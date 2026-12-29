# Phase 1 — cash-market reference leads, not admissible closes

A previously missing market-data lead is now available: a [public third-party research repository](https://github.com/sayaliwangane/-nifty-agents-cost-study/tree/d70cac45cdb93625a918b629ee7dad5a03dcd8a3) says its compressed 12-month CSV was compiled from NSE cash-market bhavcopies. We obtained the 46,075,790-byte gzip through GitHub's content API. The immutable revision, blob SHA-1, observed gzip SHA-256, selected original column values and reproducible extraction procedure are recorded in `PHASE-1-THIRD-PARTY-MARKET-LEADS.json` and `local-sidecar/phase1_market_mirror.py`. The full third-party dataset is not redistributed in this repository.

| Reference trading date | AU | HDFC | ICICI | SBI |
|---|---:|---:|---:|---:|
| 31 Dec 2025 | 994.50 | 991.20 | 1342.90 | 982.20 |
| 30 Mar 2026 | 842.70 | 731.55 | 1205.90 | 979.40 |
| 30 Jun 2026 | 1037.05 | 797.95 | 1375.20 | 1026.90 |
| 30 Sep 2026 | 1010.30 | 708.70 | 1321.70 | 959.50 |

These are `ClsPric` values from rows labelled `CM`, `NSE`, `STK` and `EQ` **in the third-party file**. We checked one selected row per date/symbol, matching business/trade dates, positive volume and close within the reported high/low. This does not authenticate the rows as exchange bytes, prove they are unadjusted, or establish correct security identity. It is not a completed independent exchange verification.

**Date discipline:** the selection uses quarter-end reference dates only; it does not claim they are the intended as-of dates or that results were public then. NSE's [capital-market holiday circular](https://nsearchives.nseindia.com/content/circulars/CMTR71775.pdf), ref. NSE/CMTR/71775, lists 31 March 2026 as a trading holiday. March 30 is a prior-session reference, **not** an automatic substitute for the unknown as-of. SBI's issuer-hosted [FY26 annual report](https://sbi.bank.in/documents/17836/58092042/Annual+Report+FY2026.pdf/0f165880-8752-4d67-6d87-422984f5cc3f?t=1778164340579) opening financial-legacy table also labels FY26 share price on NSE ₹979.40; that corroborates one number only, not the exchange file, share identity, the applicable as-of or capture date.

The study's 16 `marketClose` entries therefore remain **MISSING**, not upgraded to eligible or silently replaced. Obtain the exact exchange original for the actual as-of and verify its bytes, issuer/security mapping, unadjusted price and corporate-action/calendar coverage. GitHub revision date does not prove possession at the historical pilot date. Clock discrepancy remains explicit; no asserted capture timestamp.
