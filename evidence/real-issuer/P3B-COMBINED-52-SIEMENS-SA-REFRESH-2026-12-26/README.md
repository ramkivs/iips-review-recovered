# P3B-COMBINED-52-SIEMENS-SA-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-52-SUPP-REFRESH-2026-12-26/` (`sha256:7d560595…`):

- **Industrials (`siemens`, `IN:CIN:L28920MH1957PLC010839`):** added 2 PwC-audited `STANDALONE` BS/P&L/CF rows (`FY24` year ended `2024-09-30` & `FY26` 18-month period ended `2026-03-31`, continuing operations, INR M / 10 = `CRORE`) from `IND-SIEMENS-FY26.pdf` pp. 132–138 (`evidence/industrials-intake-raw@81eb71d7c897`, `sha256:abb626c4…`, UDIN `26110282JQOECO4040`). Existing `2` `CONSOLIDATED` rows are untouched.
  - **Clears all 4 `Siemens` `METRIC_PERIOD_NOT_IN_DATASET` warnings** (`warnings: 19 -> 15`, `0` errors, `0` new sign warnings).
  - **`Industrials` metric coverage jumps `18.2% -> 30.8%`** (`G1_ENABLED`, `3/3` usable).
- **Capital Markets (`axisamc`, `IN:CIN:U65991MH2009PLC189558`):** remaining `1` `METRIC_PERIOD_NOT_IN_DATASET` warning (`CM_AUM`, `2026-03-31`, `STANDALONE`) is intentionally retained — verified all `954` pages of `AXISAMC_FY26.pdf` (`sha256:72cfc102…`) contain the *Axis Mutual Fund schemes* annual report (`0` hits for Axis AMC company's own audited BS/P&L/CF).

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:e44fac49d37e74144c389c5b87e68e4ede9007fe174bb9440178aa8a48a8c24c`
- `annualPeriods`: `152` | `quarterlyPeriods`: `5` | `operatingMetrics`: `280`
- `stages`: `10` `G1_ENABLED` / `3` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `35/38`
- `errors`: `0` | `warnings`: `15` (`14` filed sign rules + `1` Axis AMC FY26)
- `verifyInstalledDataset`: `25/27 PASS`
