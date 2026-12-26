# P3B-COMBINED-52-SUPP-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-52-MAX25-REFRESH-2026-12-26/` (`sha256:56a80a6e…`) following verified custody push of all 3 supplemental branches (`67/67` raw blobs, `184.92 MB`, `0` LFS):

- **Energy (`oil`):** staged FY24 `EM_LIFTING_COST_USD_BOE = 40` (`USD_PER_BOE`, `STANDALONE`) from `OIL_FY25_OIL_28052025130754_REG30INVESTORPRESENTATION28052025.pdf` slide 26 / PDF p. 27 (`evidence/energy-supplemental-raw@80b64b99`, `sha256:7173c9a9…`; caveat: chart-rounded `~40 USD/bbl` crude incl. levies excl. SAED; gas `~2 USD/MMBTU`; `ONGC` lifting cost not disclosed in supplemental filings).
- **Energy (`methodMatrix.ts:89`):** PA-approved alignment of `Energy/EV_EBITDAX` required metric from legacy INR `EM_LIFTING_COST` to `EM_LIFTING_COST_USD_BOE` (matching `mapping.ts:1407`, no unverified FX conversion). **Flips `Energy` from `G2_PARTIAL` (`2/3`) to `G1_ENABLED` (`3/3`)**, `metric`: `33.3% -> 38.9%`.
- **Materials (`vedl`):** staged FY24 `MM_COST_POSITION = 1` (`INDEX`, `CONSOLIDATED`) from `VEDL_FY24_VEDL_25042024152601_SEIntimationOutcomeofBM25April2024PressReleaseAndIRPPTSigned.pdf` pp. 3, 19, 22 (`evidence/materials-supplemental-raw@fb8da6b7`, `sha256:577e6647…`; Aluminium 1st quartile, Zinc India 1st decile). **`Materials` metric coverage doubled `2.9% -> 5.9%`**; `NAV_RESERVES` stays `WITHHELD` per `OD-3` (open-ended `"25+ years"` mine life is not an exact `YEARS` figure).
- **Technology (`CR-5`):** no new metric rows (`0` `NRR` / company-wide recurring revenue % across 26 supplemental PDFs; `HCL Software` ARR is segment-only). Accepted as `G2_PARTIAL` (`3/4` methods usable) for pure IT-services issuers.

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:7d560595535872fd905ac76b40dad7a6d891462523a0d7d5d7d56a44ca8c66ad`
- `annualPeriods`: `150` | `quarterlyPeriods`: `5` | `operatingMetrics`: `280`
- `stages`: `10` `G1_ENABLED` / `3` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `35/38`
- `errors`: `0` | `warnings`: `19`
- `verifyInstalledDataset`: `25/27 PASS` (`0` errors; only pre-existing 19 warnings)
