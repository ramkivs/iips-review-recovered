# Consumer V3 — E-06 freeze execution

**E-06 ENTERED — adjudication pending.** This is not certification, registry eligibility, routing eligibility, or a live-valuation freshness decision. The computed gate reports 8/8 Consumer entry criteria, with exit criteria not adjudicated. Hospitality’s existing entry and non-Consumer observation blocks remain unchanged.

Frozen dataset: `docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json`  
Frozen dataset SHA-256: `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`  
Candidate digest: `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`

## Timing evidence

The user’s timing supplement accepts signing dates as a governance proxy. **Signing does not prove public dissemination or that the final PDF was available on that date.** The exchange-letter tier indicates an issuer-dated letter within the pinned PDF, not independently established exchange receipt. PDF pages are one-indexed; complete hashes, source paths and matched excerpts are in `consumer-e06-proxy-timing.json` and the frozen dataset. HUL FY25 additionally has the separately documented May 29, 2025 release, before the May 30 price date.

| Observation | Date | Tier | PDF page | PDF SHA-256 prefix |
|---|---|---|---:|---|
| HINDUSTAN_UNILEVER / 2025-03-31 | 2025-04-24 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 364 | `2f8288b1afc9` |
| HINDUSTAN_UNILEVER / 2026-03-31 | 2026-04-30 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 181 | `98219f80b284` |
| DABUR / 2025-03-31 | 2025-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 341 | `3767d5d09cc9` |
| DABUR / 2026-03-31 | 2026-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 409 | `e2677edfd9cc` |
| ASIAN_PAINTS / 2025-03-31 | 2025-05-08 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 220 | `471b651edb68` |
| ASIAN_PAINTS / 2026-03-31 | 2026-05-29 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 230 | `7942f47f1984` |
| NESTLE_INDIA / 2025-03-31 | 2025-04-24 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 193 | `b49092b9f95b` |
| NESTLE_INDIA / 2026-03-31 | 2026-06-05 | PAGE1_EXCHANGE_LETTER | 1 | `07b4c191fe12` |
| BRITANNIA / 2025-03-31 | 2025-05-08 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 130 | `7beb4f068f51` |
| BRITANNIA / 2026-03-31 | 2026-05-07 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 130 | `5af1b6c1b651` |
| MARICO / 2025-03-31 | 2025-07-24 | PAGE1_EXCHANGE_LETTER | 1 | `c2ef1ec3e5e3` |
| MARICO / 2026-03-31 | 2026-05-05 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 188 | `7ea5e097b415` |
| AVENUE_SUPERMARTS / 2025-03-31 | 2025-07-19 | PAGE1_EXCHANGE_LETTER | 1 | `f5badec34558` |
| JUBILANT_FOODWORKS / 2025-03-31 | 2025-05-14 | IN_PDF_BOARD_AUDIT_SIGNING_DATE | 73 | `35a92f90cd4c` |

All dates meet the 2026-12-04 shared cutoff; HUL FY25 signing and the corroborated May 29 release also meet the separate 2025-05-30 boundary. Availability of additional supplemental and lookback materials was not independently established merely by this proxy.

## Checks and qualifications

- 30/30 source PDF byte hashes reverified from the pinned archive; 43/43 populated metric arithmetic matches.
- 53/248 individually mapped raw-input occurrences (21.37%) matched; agreement on the counted sample was 100%. The 12 sampled derived metric matches do not constitute a complete record audit.
- Classification and sample are admitted with the determination’s qualifications. Genuine record-level NA floor was waived; missing values were not relabelled. Zero synthetic pipeline imputation is a governance disposition, not an independent population-wide estimate certification.
- HUL action-screen coverage remains unknown; unchanged FY26 share count is retrospective corroboration, not complete action history. Printed growth precision and scope remain qualified. Live 200-day freshness is separate; eight annual-series resolver outcomes were STALE at the working cutoff.
- Marico India-only and consolidated scopes are not automatically equivalent; Asian segment scope fails closed where unestablished. Jubilant discontinued-operation components and held-for-sale liability detail and Dabur maturities remain unestablished as described in the source records.

## Tests

- Consumer Python tests: 145 passed.
- Consumer regression TypeScript tests: 28 passed; Consumer script and investment tests: 107 passed.
- Gate/state regression tests: 72 passed; platform typecheck passed.
- Full platform suite: 923 passed, 38 failed because the historical Git baseline object `5ca181c7564a063a01265efdfdc5996563888d49` is missing from this checkout.

The earlier admission/dissemination and attempted-freeze reports are historical pre-supplement diagnostics; they are not the current gate state. The locked closure and arithmetic diagnostics were not overwritten.
