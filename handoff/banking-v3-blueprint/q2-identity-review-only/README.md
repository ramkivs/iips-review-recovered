# Four-bank identity subset — review only

This is a mechanical four-bank subset of `evidence/real-issuer/P3A-CUSTODY-2026-12-25`.
The issuer, security, and listing entries are copied without changing their statuses, date
anchors, or source references. It is **not a publication candidate or admission decision**:
all four issuers remain `EXCLUDED`, their securities `OUT_OF_SCOPE`, and the 2026-12-24
listing `effectiveFrom` values are staging anchors, not demonstrated historical listing dates.
The P3A source and its claims are not independent proof of identity, market data or rights.

`corporate-actions.json` is a schema-compatible empty placeholder to enable local merge
simulation. It contains **no coverage claim** and must not be read as evidence that the
banks had no corporate actions. Do not install, merge, promote, or use this subset to score.
Any eventual real identity proposal must use the actual installed identity set, independently
review source and key conflicts, establish applicable action coverage, keep the original
records, and use the governed identity preflight and publication/rollback path.

## HDFC CIN discrepancy: further review, not admission

The supplied Q2 results PDF physical page 1 text extraction reports `L66920MH1994PLC080618`,
whereas the low-resolution page image appears to read `L65920MH1994PLC080618`. The pixelated
image should not by itself resolve the extraction discrepancy. Separately, the SEC-hosted
[HDFC Q2 FY27 exhibit](https://www.sec.gov/Archives/edgar/data/1144967/000119312526424680/d166042dex99.htm)
shows `L65920MH1994PLC080618` in its HDFC Bank heading. This corroborates the proposed CIN as
a separate source; the SEC HTML was not shown to be byte-identical to the supplied PDF and does
not authenticate that PDF, establish a historical listing window, prove corporate-action
coverage, or authorize promotion. The P3A review-only source remains unchanged.
