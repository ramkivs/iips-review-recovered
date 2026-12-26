# P3B-COMBINED-52-INVCOV-REFRESH-2026-12-26

Refreshed V5 52-issuer candidate evidence pack incorporating newly pushed operator custody branches (`evidence/{consumer,healthcare,technology,utilities}-invcov-raw`, 122/122 blobs re-hashed from `origin`, 0 LFS):

- **Healthcare (`apollohosp`, `maxhealth`):**
  - `apollohosp/periods.csv`: added FY24 & FY25 consolidated audited rows (`APOLLOHOSP_FY25_AR pp.186–188`, `MILLION`).
  - `apollohosp/operating-metrics.csv`: added FY24 `HC_OCCUPANCY=65`, `HC_ARPOB=57488` and FY25 `HC_OCCUPANCY=68`, `HC_ARPOB=60588` (`APOLLOHOSP_FY{24,25}_PPT`). FY26 PPT switched from ARPOB/day to ARPP/IP, so FY26 `HC_ARPOB` left blank.
  - `maxhealth/periods.csv`: added FY24 consolidated audited row (`MAXHEALTH_FY24_AR pp.211–213`, `LAKH`). (`MAXHEALTH_FY25_AR` PDF has a corrupted xref table, so FY25 corporate row was not fabricated.)
  - `maxhealth/operating-metrics.csv`: added FY24 `HC_OCCUPANCY=75`, `HC_ARPOB=75800` and FY25 `HC_OCCUPANCY=74`, `HC_ARPOB=73900` (`MAXHEALTH_FY25_PPT p.28`).
  - Result: **Healthcare `stmt` `85.7% -> 90.0%`, `metric` `21.4% -> 45.0%`**, cleared 6 of 8 new `METRIC_PERIOD_NOT_IN_DATASET` warnings.
- **Technology (`techm`):**
  - `techm/operating-metrics.csv`: added FY25 `TM_TOP10_CUSTOMER_PCT=24.5` (`TECHM_FY25_PPT p.61`) and FY26 `TM_TOP10_CUSTOMER_PCT=24.3` (`TECHM_FY26_SEOutcome p.43`, Q4 FY26 LTM).
- **Consumer (`consumer-bhavcopy-fy24-fy26-closes.csv`):**
  - Extracted 9 FY24–26 NSE BhavCopy close prices (`HINDUNILVR`, `DABUR`, `NESTLEIND` × `2024-03-28`, `2025-03-28`, `2026-03-30`) — not yet in 52-issuer staging inputs, saved ready for staging.
  - Cross-checked `MARICO` (`497.20`, `651.65`, `735.95`) — **3/3 exact match** to existing `marico/prices.json`.
- **Utilities / Technology gating note:**
  - `TORNTPOWER` FY25–26 PPTs (`p.15`) confirm CERC transmission post-tax RoE `15.50%` / `15.0%`; existing `torntpower/operating-metrics.csv` keeps GERC distribution `14%` (`STANDALONE`). No explicit ₹ Cr `UM_RAB` is disclosed in the 6 Utilities PPTs.
  - `PERSISTENT` FY24–26 FactSheets (`p.48/51/50`) disclose attrition (`11.5%/12.9%/13.0%`) and utilization (`80.0%/88.1%/88.0%`) — not in canonical `MetricId` enum; no `TM_NRR` or company-wide `TM_RECURRING_REVENUE_PCT` disclosed.

Prior packs `P3B-COMBINED-52-2026-12-25/` and `P3B-COMBINED-52-P1P2-REFRESH-2026-12-26/` are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:f19c340da2a643457670d8f82764f619df411377877350f34a66a40adea21921`
- `annualPeriods`: `149` | `quarterlyPeriods`: `5` | `operatingMetrics`: `277`
- `stages`: `9` `G1_ENABLED` / `4` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `34/38`
- `errors`: `0` | `warnings`: `21`
- `verifyInstalledDataset`: `21/23 PASS`
