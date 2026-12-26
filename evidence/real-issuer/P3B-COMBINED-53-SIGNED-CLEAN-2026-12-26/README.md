# P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26

Zero-warning V5 refresh over `P3B-COMBINED-53-ALL-G1-2026-12-26/` (`sha256:3b3dda5d…`):

- **Schema sign-rule fix (`iips-platform/src/investment/contracts/lineItems.ts`):** reclassified 4 Ind AS line items that legitimately permit negative values from default `POSITIVE_MAGNITUDE` to `SIGNED`:
  - `TAX_EXPENSE` (deferred / net tax credit — Vodafone Idea `-4`, JSW Energy `-776.59`, Baroda BNP Paribas AMC `-302.93`)
  - `TOTAL_EQUITY` (accumulated losses / negative net worth — Vodafone Idea `-35,758` to `-1,04,166.8`)
  - `EQUITY_ATTRIBUTABLE_TO_OWNERS` (accumulated losses — Vodafone Idea `-35,758` to `-1,04,166.8`)
  - `NON_CONTROLLING_INTEREST` (negative minority interest — SAIL `-0.01`, Chalet Hotels `-6.37`, `-5.45`)
- **Zero data alteration:** all `53` constituent input bundles and all `53` `inputDigest`s are **byte-identical** to `P3B-COMBINED-53-ALL-G1-2026-12-26/`. No audited source signs were flipped.
- **Result:** **`0` errors, `0` warnings**, **`13/13` `G1_ENABLED` / `0` `G2_PARTIAL` / `0` `G3_WITHHELD`**, **`38/38` usable methods (`100.0%`)**, **`verify-installed-dataset.ts` `27/27 PASS` (`0` failed)** (and `28/28 PASS` on Windows with `read-only-attestation`).

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:6bd16b83f8a69f768e444e8c45f3bb1ae509af3b6fe4a8e7ba8c6ffdacb36cf0`
- `issuers`: `53` | `securities`: `48` | `listings`: `50` | `prices`: `178`
- `annualPeriods`: `156` | `quarterlyPeriods`: `5` | `operatingMetrics`: `300`
- `errors`: `0` | `warnings`: `0`
- `verifyInstalledDataset`: `27/27 PASS`
