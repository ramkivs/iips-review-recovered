# HDFC Bank Q2 FY27 — local provisional score

**69.6 / 100**, standalone quarter ended 30 September 2026, evaluated for 13 December 2026 India EOD. This is a **personal, local-only provisional calculation**, not a certified score, recommendation, W10 qualification, W11 execution or production result. The pilot owner explicitly authorized this local calculation, without enabling live/shared/automated/distributed routes. Frozen Banking thresholds have **not been validated for quarterly use**.

| Reported ratio | Input |
|---|---:|
| ROA | 1.78% |
| ROE | 13.5% |
| NIM, interest-earning assets | 3.32% |
| CASA, period-end | 31.6% |
| GNPA | 1.11% |
| NNPA | 0.37% |
| CET1 | 17.1% |
| Total CAR | 18.87% |

The frozen Banking scorer produces asset quality **82.5**, profitability **73.5**, funding quality **60**, and capital strength **85**. Growth, operating efficiency and valuation are **fixed neutral 50** in that scorer; they are not actual measurements in this calculation. No decision override or market valuation is calculated.

Ratios are used **as reported**, with no 4×, 365/92 or other annualisation. The precise issuer averaging and annualisation conventions for ROA, ROE and IEA NIM remain unknown. The user manually reviewed the figures and revision checks; BSE and IR checks are retrospective and user-attested, not independent authentication or proof of complete revision history. BSE publication times are user-reported. SEC 6-K filing acceptance on 19 October is **not proof of dissemination**; the exact availability date of the source used to corroborate CASA was not independently established. Date checks therefore exclude asserted dates after 13 December but do not prove every input was publicly available by that EOD. This is an important limitation on the historical-as-of label, not a certified backtest. The user has not authorized automated source handling or distribution, and rights remain manual-verification-only.

## Run locally

From the repository root:

```sh
cd iips-platform
./node_modules/.bin/tsx ../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score.ts
```

The command takes no arguments, makes no network request, saves no filing or score, and has no web/API route. It checks the fixed HDFC issuer, standalone scope, Q2 period, EOD, eight input IDs/bases, value ranges and asserted dates; it refuses out-of-scope, duplicate, missing and post-cutoff claims. It directly calls the existing Banking score engine, leaving the frozen engine and disabled quarterly production boundary unchanged. This is a command-line result, not yet integrated into a desktop UI.

Tests: local scorer and shadow regression **9/9 passed**; strict typecheck for the local scorer and test passed; platform typecheck passed. Do not treat this as methodology validation or a general historical scoring implementation.
