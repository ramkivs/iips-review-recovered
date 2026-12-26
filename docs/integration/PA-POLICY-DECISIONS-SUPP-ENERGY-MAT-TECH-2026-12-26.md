# PA Policy Decisions — Supplemental Intake (`Energy`, `Materials`, `Technology`) — 2026-12-26

- **Status:** PA-approved (implemented in PR #945 on `arena/1ade3677-iips-review-recovered`)
- **Custody Evidence Verified (`67/67` raw blobs, `184.92 MB`, `0` bad, `0` LFS):**
  - `evidence/energy-supplemental-raw` @ `80b64b99999e46b18e3e22196229bb959b57137f` (`10/10 OK`, `27.31 MB`)
  - `evidence/materials-supplemental-raw` @ `fb8da6b7cdeef18a6ab6d3aa9a1d04a482d356a6` (`31/31 OK`, `91.37 MB`)
  - `evidence/technology-supplemental-raw` @ `5dce7e61d28e03fca12c8870d2912d9d5a08d5e9` (`26/26 OK`, `66.24 MB`)

## Decision 1 — Energy (`EV_EBITDAX` Method Matrix Alignment)
- **Change:** `iips-platform/src/investment/coverage/methodMatrix.ts:89` updated from `['EM_LIFTING_COST']` (`INR`) to `['EM_LIFTING_COST_USD_BOE']` (`USD_PER_BOE`), matching `iips-platform/src/investment/qualification/mapping.ts:1407` and `w10IssuerEngineQualification.test.ts:1364` (no unverified INR→USD FX conversion).
- **Test Update:** `iips-platform/tests/investment/s4r6-operating-metric-gating.test.ts:164` swapped `'EM_LIFTING_COST_USD_BOE'` → `'EM_LIFTING_COST'` in the unrequired-by-method set (`61` canonical metrics, `24` declared by methods, `37` unrequired — invariant preserved).
- **Staged Observation:** `OIL` (`IN:CIN:L11101AS1959GOI001148`) FY24 `EM_LIFTING_COST_USD_BOE = 40` (`USD_PER_BOE`, `STANDALONE`) from `OIL_FY25_OIL_28052025130754_REG30INVESTORPRESENTATION28052025.pdf` slide 26 / PDF p. 27 (`sha256:7173c9a9b06ba74440c8ea5f08f17530a68cb4caab35a5008dbc7a7255c58cd9`).
- **Disclosed Caveats:** Source displays chart-rounded `~40 USD/bbl` crude lifting cost (`incl. levies, excl. SAED`; gas `~2 USD/MMBTU`), not a blended boe or exact decimal. `ONGC` still lacks lifting cost (all 3 supplemental transcripts are 1-page SE intimations; `Q3FY25 PPT` has `0` hits). Follow-up extraction recommended whenever exact `OIL`/`ONGC` blended USD/boe figures are published.
- **Outcome:** `Energy` moves from `G2_PARTIAL` (`2/3` methods, `33.3%` metric coverage) to **`G1_ENABLED` (`3/3` methods usable, `38.9%` metric coverage)**.

## Decision 2 — Materials (`OD-3`: Retain `NAV_RESERVES` Withheld)
- **Ruling:** Keep `MM_RESERVE_LIFE` as `MISSING` and `NAV_RESERVES` as `WITHHELD`. Open-ended text (`"25+ years mine life"` in `HINDZINC_AnnualDeck_FY25.pdf` pp. 6/11/24/27 and `VEDL_FY25` IR PPT p. 19; `0` hits across `TATASTEEL`, `SAIL`, `NATIONALUM`, `ULTRACEMCO`, `SHREECEM`) is **not** converted into an artificial numeric lower bound.
- **Staged Observation:** `VEDL` (`IN:CIN:L13209MH1965PLC291394`) FY24 `MM_COST_POSITION = 1` (`INDEX`, `CONSOLIDATED`) from `VEDL_FY24_VEDL_25042024152601_SEIntimationOutcomeofBM25April2024PressReleaseAndIRPPTSigned.pdf` pp. 3, 19, 22 (`sha256:577e6647b9cc12f06b23da8e44193289265db009f52e7d4aa53d7dcc4fa45a4f`; Aluminium 1st quartile, Zinc India 1st decile).
- **Outcome:** `Materials` metric coverage doubles from `2.9%` to **`5.9%`** (`G2_PARTIAL`, `2/3` usable methods).

## Decision 3 — Technology (`CR-5`: Accept `3/4` Methods for Pure IT-Services Issuers)
- **Ruling:** Retain `TM_NRR` and `TM_RECURRING_REVENUE_PCT` as `MISSING` (`EV_REVENUE` remains `WITHHELD`) for pure IT-services issuers (`INFY`, `HCLTECH`, `TECHM`, `PERSISTENT`). All 26 supplemental PDFs have `0` `NRR` hits and no company-wide recurring revenue percentage (`HCLTECH` transcripts report `HCL Software` segment ARR only: `$1.02B` FY24 / `$1.03B` FY25 / `$1.05B` FY26).
- **Outcome:** `Technology` remains **`G2_PARTIAL` (`3/4` usable methods: `DCF_FCFF`, `PE_RELATIVE`, `EV_EBITDA`)** as accepted scope for IT services.

## Verification
- `ingest.ts` (`IIPS_INVESTMENT_FUNDAMENTALS_V5`): `EXIT=0`, `datasetVersion = sha256:7d560595535872fd905ac76b40dad7a6d891462523a0d7d5d7d56a44ca8c66ad`, `52` issuers, `150` annual / `5` quarterly, `280` operating metrics, `0` errors, `19` warnings, **`10 G1_ENABLED / 3 G2_PARTIAL / 0 G3_WITHHELD`**, **`35/38` usable methods**.
- `verify-installed-dataset.ts`: **`25/27 PASS`** (only non-PASS items are the 19 pre-existing warnings).
- Investment tests (`10` suites, `314` tests): **`314/314 PASS`, `0` fail**.
- TypeScript check (`npx tsc --noEmit`): **`EXIT=0`**.
