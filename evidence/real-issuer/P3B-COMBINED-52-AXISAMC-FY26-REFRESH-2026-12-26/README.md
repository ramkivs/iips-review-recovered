# P3B-COMBINED-52-AXISAMC-FY26-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-52-SIEMENS-SA-REFRESH-2026-12-26/` (`sha256:e44fac49…`):

- **Capital Markets (`axisamc`, `IN:CIN:U65991MH2009PLC189558`):** added the FY26 (`2025-04-01` → `2026-03-31`) audited `STANDALONE` BS/P&L/CF row + `CM_COST_TO_INCOME = 41.0359%` & `CM_RECURRING_REVENUE_PCT = 90.747%` from the corporate standalone `AXISAMC_FY26_AR.pdf` (17th Annual Report 2025-26, 100p, `2,136,193` bytes, `sha256:b456a150d72db20d7b93937fd410f1e1f982dac84c9f7deb0b21efad163849bd`, pp. 25–33 & Note 31 p. 51; B. K. Khare & Co., FRN `105102W`, `UDIN: 26111212DIBRIC8362`; exact match to `FinalArtifacts_manifest.csv`). All `16/16` arithmetic identities and FY25 comparative checks match `0.0000`.
- **Clears the FINAL `METRIC_PERIOD_NOT_IN_DATASET` warning** (`5 → 1 → 0` across all 52 issuers; total warnings `15 → 14`, all `14` remaining warnings are genuine filed `SIGN_RULE_VIOLATION` entries).
- **`Capital Markets` coverage:** statement **`89.3% → 89.7%`**, operating metrics **`79.2% → 80.0%`** (`G1_ENABLED`, `3/3` usable).

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:d205cd8157513900e7d1577cbdf47ceaf855e640c0c9ad681069e732c562509e`
- `annualPeriods`: `153` | `quarterlyPeriods`: `5` | `operatingMetrics`: `282`
- `stages`: `10` `G1_ENABLED` / `3` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `35/38`
- `errors`: `0` | `warnings`: `14` (`0` `METRIC_PERIOD_NOT_IN_DATASET`, `14` `SIGN_RULE_VIOLATION`)
- `verifyInstalledDataset`: `25/27 PASS`
