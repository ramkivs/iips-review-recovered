# IIPS Dataset Refresh Runbook & Baseline Verification

Current admitted baseline (`main` post-PR #952, `73303be4`):

- **Pack:** `evidence/real-issuer/P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26/`
- **O3 record:** `docs/integration/IID-O3-P3B-COMBINED-53-SIGNED-CLEAN-PA-DECISION-2026-12-26.md` (`recordSha256: 3b6d7d4ada5e0ca143984ff188deb021a02cf2eda8f41d47bb63be8e30b501aa`)
- **Schema / digest:** `IIPS_INVESTMENT_FUNDAMENTALS_V5` / `sha256:6bd16b83f8a69f768e444e8c45f3bb1ae509af3b6fe4a8e7ba8c6ffdacb36cf0`
- **Population:** `53` issuers, `48` securities, `50` listings, `156` annual / `5` quarterly periods, `300` operating metrics, `178` prices, `2` corporate actions
- **Readiness:** **`13/13` `G1_ENABLED`**, **`0` `G2_PARTIAL`**, **`0` `G3_WITHHELD`**, **`38/38` usable methods (`100.0%`)**
- **Issues:** **`0` errors, `0` warnings**
- **Windows `verify-installed-dataset.ts`:** **`RESULT PASS — 28 passed, 0 failed`**

---

## 1. One-Line Windows Refresh

From the repo root in PowerShell:

```powershell
# Default (latest admitted pack, ff-only pull, stage -> verify -> swap -> read-only verify):
.\scripts\Refresh-Dataset.ps1

# Dry run (checks paths, manifest, and input bundle count with zero writes):
.\scripts\Refresh-Dataset.ps1 -DryRun

# Specific future pack:
.\scripts\Refresh-Dataset.ps1 `
  -PackDir "evidence\real-issuer\<PACK_DIR>" `
  -AuthRecord "docs\integration\<O3_RECORD>.md" `
  -AsOf "2026-12-26"
```

### Rollback
If you ever need to revert to the previous installed dataset, swap the retained backup directory back:

```powershell
$DataRoot = "H:\IIPS\runtime\iips-data\investment"
Move-Item "$DataRoot\dataset" "$DataRoot\dataset.rolled-back"
Move-Item "$DataRoot\dataset.bak-before-6bd16b83" "$DataRoot\dataset"
```

*(Note: `Refresh-Dataset.ps1` uses `IIPS_G3_DATABASE_PATH=C:\iips-data\iips\user-portfolio.sqlite` lexically via `verify-installed-dataset.ts` and never opens or modifies the portfolio database.)*

---

## 2. End-to-End Assessment & HTML View Smoke Test (`sha256:6bd16b83…`)

Executed via `assessCompany`, `validatePayload`, `adequacyOf`, `methodsWithOutput`, and `renderAssessmentHtml` across all `53` issuers (`asOf: 2026-12-26`, no live quote override):

- **`53/53` issuers assessed cleanly** — **`0` crashes, `0` contract violations, `708 KB` valid HTML rendered**
- **Adequacy:** `39` `SUFFICIENT`, `12` `PARTIAL`, `2` `INSUFFICIENT` (unlisted AMCs: Axis AMC & Tata AMC)
- **Live numerical method outputs:** `48/159` method invocations (`30.2%`)

| Sector | Issuers | OK | Violations | Live Outputs | Adequacy (`S / P / I`) |
|---|---:|---:|---:|---:|---|
| Auto | 2 | 2 | 0 | 1/6 | `1 / 1 / 0` |
| Banking | 4 | 4 | 0 | 12/12 | `4 / 0 / 0` |
| Capital Markets | 9 | 9 | 0 | 7/27 | `7 / 0 / 2` |
| Consumer | 1 | 1 | 0 | 2/3 | `1 / 0 / 0` |
| Energy | 3 | 3 | 0 | 3/9 | `3 / 0 / 0` |
| Healthcare | 5 | 5 | 0 | 2/15 | `1 / 4 / 0` |
| Hospitality | 6 | 6 | 0 | 2/18 | `2 / 4 / 0` |
| Industrials | 4 | 4 | 0 | 3/12 | `3 / 1 / 0` |
| Insurance | 2 | 2 | 0 | 2/4 | `1 / 1 / 0` |
| Materials | 6 | 6 | 0 | 0/18 | `5 / 1 / 0` |
| Technology | 5 | 5 | 0 | 9/20 | `5 / 0 / 0` |
| Telecom | 3 | 3 | 0 | 3/6 | `3 / 0 / 0` |
| Utilities | 3 | 3 | 0 | 2/9 | `3 / 0 / 0` |
| **Total** | **53** | **53** | **0** | **48/159** | **`39 / 12 / 2`** |

### Why Some Methods Return `applicable: false` (Not Bugs)
- **`Materials` (`0/18`):** `DCF_FCFF` excluded by policy (*circular for a commodity price taker*); `NAV_RESERVES` returns `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1`; `EV_EBITDA` requires `3` annual EBITDA observations + `netDebt` (most staged Materials issuers currently carry `2–3` periods without complete `netDebt` or `3` annuals).
- **`Capital Markets` `INSUFFICIENT` (Axis AMC, Tata AMC):** unlisted AMCs with `<3` annual EPS observations (`PE_RELATIVE` requires `3` annual EPS); `P_AUM` returns `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1`; `DCF_FCFF` excluded by policy for capital-light distributors.

---

## 3. Optional Future Enhancements
1. Implement `NAV_RESERVES` and `P_AUM` calculators in engine v2 to convert Materials and AMC coverage into live numerical outputs.
2. Add FY23/FY26 annual history + `netDebt` where missing to satisfy 3-year mid-cycle `EV_EBITDA` and `PE_RELATIVE` requirements.
3. Expand `Consumer` issuer breadth beyond `MARICO`, add `OIL`/`ONGC` lifting costs, or OCR `TP-102` (4p image-only PDF).
