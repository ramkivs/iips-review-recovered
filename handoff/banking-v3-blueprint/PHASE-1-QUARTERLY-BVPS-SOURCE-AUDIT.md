# Banking BVPS — one-pass 16-row source audit

This pass joins the existing four-quarter lead inventory to its exact local PDFs, validates each PDF SHA-256 against its recorded claim and checks the cited physical page for the reported value and a BVPS/book-value label. The check is **token-level**, not automated proof of row/column alignment, standalone scope, issuer origin, as-of chronology or an admissible denominator. Each row remains **WITHHELD**. No source value was changed or substituted.

| Issuer | Q3 FY26 | Q4 FY26 | Q1 FY27 | Q2 FY27 | Scope and remaining work |
|---|---:|---:|---:|---:|---|
| AU SFB | 255 | 267 | 279 | 290 | Presentation-labelled BVPS leads; exact standalone scope, numerator, denominator and chronology remain open. FY26 annual report separately describes ₹267 per fully paid-up equity share. |
| HDFC Bank | 353 | 366 | 379 | 379 | Source charts label separate standalone/consolidated series. The visually checked Q2 chart has **379 standalone / 395 consolidated**; the draft's 395-as-standalone claim conflicts. Bonus-adjustment note does not establish complete actions coverage. |
| ICICI Bank | 451.9 | 471.2 | 492.8 | 502.3 | Quarterly tables say `Book value (₹)`; do not silently assume per-share or equate scopes. FY26 annual report separately identifies per-share ₹471.18 and a BVPS glossary definition. Tie that methodology to each quarter and resolve scope, historical availability and exact components. |
| SBI | — | — | — | — | No quarter value was established in the joined review. The FY26 annual report separately reports ₹512.31 at 31 March 2026; this is visible as context, not substituted for the withheld Q4 row or any other quarter. |

The row evidence is linked inline in `phase1-row-assessment/index.html` with original source path, SHA-256, physical page and page-text hash for the 12 source leads; SBI's four joined values stay missing. Source text checks and source hashes do not prove source authenticity or contemporaneous capture. The `annual_fy26_bvps_context_not_admitted` block separately links the four FY26 annual-report excerpts. `corporate_actions_coverage` and `calendar_open_record` remain `not_evidenced`.

No BVPS value was inferred from equity, capital, PAT or average shares. No formal gate, engine, scoring, routing, calibration, frozen V1 or Phase 2 input changed.
