# Marico India price-contribution candidates — contract-boundary review

**Status: USER-SUBMITTED CANDIDATES ONLY; withheld from the existing consolidated pool; not gate-counted, selected, sealed, audited or frozen. E-06 NOT ENTERED.** This addendum does not change any gate/state, evidence seal or V-09 result.

## Submission and limited checks

The user supplied a new source-specific account that the FY25 14% turnover growth and 5% underlying volume growth are **both India Business / domestic annual figures**, with the annual report locations PDF pp. 101 and 136. They also submitted FY26 India Business turnover growth 28% and volume growth 8%, pp. 117 and 152. This new, more specific evidence supersedes the earlier unresolved assertion that the 14% and 5% figures had different or unclear scopes; it does **not** make India-only data consolidated. The citations are user-supplied and have not been independently reread in this session. In particular, the underlying volume growth basis versus turnover growth basis and their exact periods still need document-level confirmation.

The two submitted SHA-256s, byte counts, page counts and relative paths match the prior Windows-produced `reviews/consumer_marico.review.json` for the corrected annual reports:

| Fiscal year | PDF | Reported source SHA-256 | User-submitted figures |
|---|---|---|---|
| FY2024–25 | `corrections/MARICO/FY2024-25/ANNUAL_REPORT/AR_27099_MARICO_2024_2025_U_24072025194510.pdf` | `c2ef1ec3e5e3bdcd165e064bdb31cc7210d35efc310b0f651a19ced87d26a4fb` | India turnover ₹8,110 cr, +14% growth, +5% volume; user cites PDF pp. 101 and 136. |
| FY2025–26 | `corrections/MARICO/FY2025-26/ANNUAL_REPORT/Marico_Annual_Report_FY26.pdf` | `7ea5e097b415f4fa226d32cad95cdc6435a88c58e43c2db10d4de7b31103ec4f` | India turnover ₹10,348 cr, +28% growth, +8% volume; user cites PDF pp. 117 and 152. |

Matching the stored report metadata is not a fresh file rehash, a validation of every quoted line, or proof of an independent interpretation audit. User states the reports are primary exchange filings; this review did not independently verify exchange provenance. The submitted consolidated revenue figures ₹10,831 cr and ₹13,611 cr explain the stated approximately 75% and 76% India share; they do not make domestic growth or volume consolidated.

## Formula, scope, and precision

The canonical `CM_PRICE_CONTRIBUTION_PCT` definition in `iips-platform/src/investment/contracts/operatingMetrics.ts` and `docs/integration/W11-DA-B5-BATCH5-METHODOLOGY-DECISION-REPORT-2026-12-04.md` specifies `100 × (revenue growth − volume growth) / revenue growth`; both legs must have the **same consolidated period and scope**, positive revenue growth, issuer disclosure and a result in the allowed range. The methodology specifically says to **refuse India-only disclosures when the mapping demands consolidated**. The residual includes mix, not pure price. `mapping.ts` consumes a validated operator-entered metric; the engine bands it, rather than calculating the split itself.

| Year | Claimed India inputs | Arithmetic only | Result |
|---|---|---|---|
| FY25 | 14%, 5% | 64.285714% | Above 30% as a domestic-scope diagnostic; **not admissible to the existing consolidated observation**. |
| FY26 | 28%, 8% | 71.428571% | Above 30% as a domestic-scope diagnostic; **not admissible to the existing consolidated observation**. |

Both inputs are integer-disclosed, not user-invented values, but derived residuals retain their disclosure precision. We found no explicit Consumer E-06 rule conclusively resolving whether ratios of rounded published percentages satisfy the zero-estimates requirement. The existing local HUL supplement applies this formula to rounded rates, but it is provisional local evidence, not a precedent that settles V-09 precision or audit. A numerical contract range check alone does not settle source precision or scope.

For sensitivity **only**, if each input was rounded to the nearest percentage point (the issuer's rounding method is not established), letting each vary by ±0.5 percentage point gives FY25 approximately 59.26–68.97% and FY26 approximately 69.09–73.68%. Both stay above 30% under that assumption; FY26 can fall on either side of the **70%** score boundary. This is a hypothetical interval, not a verified underlying value, and does not cure the consolidated-scope refusal.

## Gate consequence

Neither candidate enters the existing pool. The user requested recording them against the price gap, which this addendum does as **withheld leads**, not a confirmed V-09 crossing. Current diagnostic remains **3/7 threshold families**, and the four gaps remain price contribution >30%, Debt/EBITDA >1.5×, margin resilience <0.8, and P/E <32×. The other three must not be marked closed. A valid same-scope consolidated price/volume pair, or a separately scoped and tested change to the contract and its calibration assumptions, would be needed before a domestic-only metric could be considered for the consolidated pool. Independently verify source statements and precision; do not silently extrapolate the India business's approximately 75–76% revenue share to the full group. An independent input audit, no-estimates checks, classification, freeze and applicable verification remain open. No additional approval ceremony is implied.
