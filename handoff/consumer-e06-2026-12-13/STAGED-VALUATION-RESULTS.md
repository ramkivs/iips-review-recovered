# Staged valuation — consolidated results replay

**Status: two promising local diagnostic candidates; no new admitted observation or supplement. E-06 NOT ENTERED.** The prior omission of the consolidated result pages is now corrected. Windows uploaded `reviews/consumer_valuation_results.review.json` (raw SHA-256 `f28b27c1d721138a6f9a34ca9f078ee3a1337285e89157f0379bc8041be84c19`), containing Emami and ITC results-release PDF pp9–25 / pp9–26 respectively. The embedded source pins and pages match the extraction plan. Text/coordinates were extracted from Windows-rehashed PDFs; Arena did not independently rehash those PDF bytes or conduct an independent input audit.

## Source findings and live resolver exercise

| Field | Emami | ITC |
|---|---|---|
| Consolidated FY25 results disclosed | **16 May 2025**, release p1, consolidated financial results p13 | **22 May 2025**, release p1, consolidated results pp10–11 |
| Annual consolidated owners' earnings | **₹80,646 lakh** = ₹806.46 crore, printed to integer lakh | **₹34,746.63 crore**, total operations |
| Closing ordinary shares | **436,500,000**, p1 dividend disclosure and p13 ₹4,365 lakh paid-up equity at ₹1 | **12,514,119,781**, p11 explicitly states issued paid-up ₹1 share capital |
| 30 May BSE close | ₹584.15, `EMAMILTD`, BSE 531162, ISIN `INE548C01032`, CSV line 1776 | ₹417.90, `ITC`, BSE 500875, ISIN `INE154A01025`, CSV line 263 |
| Market capitalization | ₹25,498.1475 crore | ₹522,965.065648 crore |
| `FieldResolver` PE_RATIO_X | **31.617374×** | **15.050814×** |

The BSE BhavCopy was locally rehashed against `137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99`; rows matched exact date, BSE cash/STK, scrip, symbol and ISIN. `iips-platform/scripts/consumer-staged-pe-diagnostic.ts` replays the actual Consumer `PE_RATIO_X` with a same-period share count and owners' earnings, and 30 May as both price and assessment date, 16/22 May filing dates and **an empty corporate-action list as a test assumption**. It asserts the two output values. It is a diagnostic computation, not a complete qualification, independent validation, evidence seal or proof that no action occurred.

- **Emami precision:** The earlier annual-report extract printed ₹80,646.81 lakh, while the timely results release prints **₹80,646 lakh**, not an exact byte-level agreement and not the nearest-integer rounding of 80,646.81. Do not backdate the more precise figure or invent an explanation for the ₹0.81 lakh difference. The result above uses the timely number as disclosed, not the post-date annual report. This and the six-decimal P/E are calculation precision, not a statement that the issuer supplied unrounded earnings. Determine the zero-estimates/disclosed-rounding policy before admission. The earlier ₹31.617057× calculation with the later AR figure is a counterfactual, not the timely result. The current figures contradict the user's earlier preliminary screen; the cause of that difference is unconfirmed.
- **ITC demerger:** 22 May results pp10–11 disclose total owners' profit ₹34,746.63 crore including discontinued operations. Notes disclose ₹15,128.81 crore net exceptional gain from the hotel demerger effective **1 January 2025**, and ₹15,016.01 crore total discontinued-operation profit. Do not silently normalize it away or present this multiple as representative of continuing earnings. `PE_RATIO_X` divides the supplied owners' profit into market cap; this replay checks arithmetic, not whether mixing that metric with other Consumer observation scopes is appropriate. Classification of diversified ITC and assessment suitability must be supported.
- **Corporate action coverage:** the previously pinned 339-row NSE ex-date CSV `0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69` contains only the 22 May Emami cash dividend and 28 May ITC cash dividend for these symbols. Its row dates run March–June, but this ex-date screen is not by itself a complete issuer- and security-level effective-date/action-history assertion. Confirm the entire 31 March–30 May window before relying on an empty adjusting-action list; do not turn a dividend into a share adjustment. ITC's January demerger preceded the FY25 balance-sheet date, but its resulting profit/perimeter issue is separate.

## Gate and audit implications

Withheld candidates are **not** part of the 14-observation inventory; no local observation has been created for Emami or ITC and no threshold crossing has been admitted. If either candidate passes source, precision, identity/classification, action coverage, observation creation and evaluation, an above-32× HUL observation paired with it *could* give the full set a fourth provisional crossing family. It would not close the remaining debt, price-contribution and resilience gaps or independently complete V-09. Exact action coverage, zero-estimates review, source-anchored independent ≥20% input audit with 100% agreement, and a Consumer-specific selection/freeze/evaluation remain required. No PDFs, corporate-action records or gate/state artifacts were changed.

## Reproduce the local diagnostic

After the handoff and code have been copied to the machine, run from the repository root:

```
npx --yes tsx@4.20.6 iips-platform/scripts/consumer-staged-pe-diagnostic.ts
```

Expected: `31.617374` and `15.050814`, under the stated corporate-action test assumption. The script first pins the review and both CSVs; it checks the Emami 80,646 lakh / ITC 34,746.63 crore P&L strings, ITC share-count disclosure and BSE rows, but does not automatically prove that source documents or their extract text are authentic or complete. Earlier focused extract records the Emami May 16 share count. As with the initial arithmetic, the first local resolver attempt contained a 100× lakh conversion error (yielded `3161.737408`); it was corrected to `1 lakh = 100,000 INR`, and an explicit expected-value assertion now catches that error. No erroneous output was admitted or stored as evidence.
