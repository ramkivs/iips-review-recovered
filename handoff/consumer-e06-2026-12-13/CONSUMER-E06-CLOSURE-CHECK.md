# Consumer E-06 closure check — 13 December 2026

**Result: NOT ENTERED, not frozen.** This is a technical evidence result, not a request for approval or a separate governance ceremony. No E-06 or Hospitality state was written.

## Audit-unit reconciliation

The 57 independently compared values all match, but the suggested `57/248` calculation mixes units. The denominator counts **individual** per-record source-term occurrences: for example Asian Paints sales of products, services and other operating revenue are three occurrences. The 57 comparisons include a comparison of their **sum**, not three individually compared assertions. Britannia revenue, leases and equity/debt groupings also contain subtotals; some comparisons overlap other totals. A matching subtotal cannot prove each component matched.

`consumer-e06-closure-check.json` logs **every one of the 57** comparisons and its mapping to the 248-term universe. The conservative one-to-one mapping identifies **42 distinct individually matched occurrences / 248 = 16.94%**; 15 comparisons are retained and shown, but not misrepresented as individually matched occurrences. This is not a claim that the other components are wrong, or that a different *consistent* counting method cannot pass. It is also not a claim that 20% of the 57 normalized totals is the requested denominator. The 12/12 derived values remain matches, and the sample is 3/14 records; neither establishes a full record audit.

## Source, timing and HUL

All 30 archived PDFs (including the record sources) were re-read from the pinned evidence commit and their SHA-256 hashes verified. This checks identity, not dissemination or semantic scope. The 43/43 arithmetic ledger was consumed read-only and checked against the candidate, not rerun.

The staged BSE 30 May bhavcopy and NSE action CSV exist and match their pinned hashes. The action screen shows **no HUL ex-date in (31 March, 30 May 2025]**; its documented query/action universe remains unknown. The pinned FY26 HUL annual report says the equity share count did not change throughout FY26, retrospectively corroborating **2,349,591,262** on the 30 May date. The HUL FY25 report's 29 May dissemination is separately corroborated. The price is **₹2,349.35**, and total-owner-earnings P/E is **51.835968×**. The FY26 report is not represented as information available in May 2025 and share-count continuity is not treated as an exhaustive action register.

The diagnostic states the requested historical observation-specific policy separately from the 200-day live valuation rule: use a 48-month acquisition window with source dissemination no later than each actual observation as-of. It **does not change the runtime resolver**, backdate September diagnostic dates, or assert that all 14 historical as-of values and their source dissemination have been verified. July and September Britannia files have not been proved byte-identical.

## Remaining implementation and evidence

The closure checker is deliberately read-only, exits 1 for the present blockers and exits 2 with the exact path on a missing pinned input or hash failure. It is **not a freeze writer**. The specific limitations are recorded in the JSON: consistent raw-input coverage, source timing per observation, sample record and population classification dispositions, a genuine record-level NA, complete action coverage and a population zero-estimate conclusion. The evidence plan's genuine-NA/model-diversity language has not been silently removed just because the Consumer executor enforces a different set. Consumer-specific validated freeze/state integration is not implemented. In particular, no absence of an external file has been asserted: the existing screen is physically present but its completeness is not established.

Reproduce: `python -B scripts/consumer_e06_closure_check.py`. Its nonzero exit is intentional until these conditions are resolved. The supplied audit data are read-only inputs. Verification in this pass: **21 Python tests, 9 TypeScript tests, platform typecheck passed**. This is a targeted set, not a claim that every repository test was run.
