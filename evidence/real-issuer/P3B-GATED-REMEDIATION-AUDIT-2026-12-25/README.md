# PR-3B — Hard-Gated Sector Remediation Audit (`Telecom`, `Energy`, Annual `Banking`) — `2026-12-25`

Strictly additive verification and defect-remediation audit executed against the **three remaining hard-gated sectors** after `P3B-COMBINED-42` O3 admission (**PR #937**, merge `ef3313c8f042f7dec3a076859265ff17630054f2`, `datasetVersion: sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0`).

## Non-Mutation Guardrails

- **No edits** to sealed `evidence/real-issuer/W11-EV-{TELECOM,ENERGY,BANKING}-INTAKE/`, prior O3 records, `authorizationRecords.ts`, `PA-W11-VER-01`, `IIPS_G3_DATABASE_PATH`, or `evidence/real-issuer/P3B-GATED-REMEDIATION-2026-12-25/`.
- **Zero raw PDFs/ZIPs committed to `main`.** All remote PDF/ZIP checks ran in-memory / `/tmp`.

## Executive Status Table

| Sector | Updated Gate | Verified Right Now | Exact Remaining Blockers |
|---|---|---|---|
| **`Telecom`** (`IES-016`) | `GATED_FAIL_CLOSED_UNIT_DEFECT_FOUND_AND_SHADOW_CORRECTED` | **`18/18` raw custody files SHA-256 verified** (`origin/evidence/telecom-intake-raw@fb5afa5a066b`); **`5/5` historical + `2026-12-24` Bhavcopy closes verified**; **`0` dual-read diffs**; **`0` `NOT_APPLICABLE`**; **`TL-005` `51-A` dual-side split verified** (`BHARTIARTL` `<5.5x`, `IDEA` `>=5.5x`); **critical `10x` unit-mislabel defect caught & shadow-corrected** (`5` slots) | PA sign-off on additive `10x` unit correction addendum; full BS/IS/CF extraction (`totalEquity`, `pat`, `cash`, `totalAssets`, `depreciation`) for V5 `periods.csv`; versioned `TL-005` (`v2.0.0`/`v3.0.0`) pin; `TATACOMM` consolidated `ebitda` policy |
| **`Energy`** | `GATED_FAIL_CLOSED_PENDING_CUSTODY_AND_PA_RULINGS` | **`9/9` FY24–FY26 annual-report PDFs SHA-256 verified** (`origin/evidence/energy-intake-raw@21ef05dd`); **`w11-ev-energy-corpus.ts` deterministic** (`13` obs, `2d002fc2…`, `READY_FOR_REV9_FREEZE_PENDING_PA_RATIFICATION`); **`3/3` `2026-12-24` Bhavcopy closes verified**; **`2` LFS stubs + `3` missing remote sidecars + `4` zero-byte OCR blobs enumerated** | Hydrate/retire `2` LFS stubs (`67184500312.pdf`, `NRG-L1-ONG-FY21.pdf`) & `3` missing remote sidecars (`NRG-BRSR-ONG-FY25`, `NRG-AGM-ONG-FY25/26`); PA rulings on `VOGL`/HOEC, `COALINDIA`, `RELIANCE`, `GAIL`, `D01` vs `PA 037` ROCE scope, `OIL-FY25` RRR (`0.94`), `productionGrowth`; retain `liftingCost` `MISSING` ×6 |
| **`Banking` (Annual V5)** | `BLOCKED_PENDING_AUDITED_FY24_FY26_ANNUAL_REPORTS` | Carry-forward `P3A-BANKING-PREFLIGHT-2026-12-25` unchanged (`43` quarterly PDFs verified, `0` annual reports on `main` or remotes) | Upload **`12` audited annual reports** (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK` × `FY24–FY26`); complete `ContentChecked`; keep `HDFCBANK` at `L65920MH1994PLC080618` and `SBIN` at `IN:EQISIN:INE062A01020` |

## 1. Critical New Finding — `Telecom` `10x` Unit-Mislabel Defect (`5` of `13` Slots)

Direct PDF verification against `origin/evidence/telecom-intake-raw@fb5afa5a066b` proved that `W11-EV-TELECOM-INTAKE/telecom-extraction.json` recorded **INR lakhs (`INR crore × 100`)** labelled as **`"INR million"`** (`10x` too large) on **5 slots**:

- **`TL-IDEA-FY26`:** `TL-IDEA-FY26.pdf` prints Revenue `44,873`, EBITDA `19,544`, OCF `19,411` in **INR crore** (FY25 comparatives: `43,572`, `19,146`, `9,290`). Extracted values (`4,487,300`, `1,954,400`, `1,941,100`) are **exactly `10x` too large** for `INR million` (true: `448,730`, `195,440`, `194,110` INR million).
- **`TL-TATACOMM-FY23..FY26` (`4` slots):** `TL-TATACOMM-FY23/24/26.pdf` print Revenue `17,838.26`, `20,968.82`, `23,108.59`, `24,802.72` in **INR crore** (FY26 borrowings `4,412.04` / `6,169.64`, FY25 `3,883.34` / `6,996.71`, OCF `4,479.10` / `2,910.81`). Extracted values (`1,783,826..2,480,272`) are **exactly `10x` too large** for `INR million`.
- **Verified clean (`1.0x`, genuine `INR million`):** `TL-BHARTIARTL-FY22..FY26` (`2,109,728` = `₹210,972.8 Cr`, *"All amounts are in millions of Indian Rupee"*) and `TL-IDEA-FY23..FY25` (`435,713` = `₹43,571.3 Cr`, `EBITDA 191,472 Mn`).
- **`TL-BHARTIARTL` `sharesOutstanding`:** accurately tagged `'thousands of shares'` (downstream `TL-006` must multiply by `1,000`).

### Shadow-Corrected `Telecom` Summary (`telecom-unit-corrected-staging.json`)

| Slot | Unit Fix | Revenue | EBITDA | Gross Debt (4-comp) | `TL-005` | `51-A` Side |
|---|---|---|---|---|---|---|
| `TL-BHARTIARTL-FY22` | OK (1.0x) | ₹116,546.9 Cr | ₹58,110.3 Cr | ₹169,677.9 Cr | 2.92x | `BELOW_5_5` |
| `TL-BHARTIARTL-FY23` | OK (1.0x) | ₹139,144.8 Cr | ₹71,733.0 Cr | ₹226,020.3 Cr | 3.15x | `BELOW_5_5` |
| `TL-BHARTIARTL-FY24` | OK (1.0x) | ₹149,982.4 Cr | ₹79,045.8 Cr | ₹215,592.3 Cr | 2.73x | `BELOW_5_5` |
| `TL-BHARTIARTL-FY25` | OK (1.0x) | ₹172,985.2 Cr | ₹94,248.9 Cr | ₹213,642.1 Cr | 2.27x | `BELOW_5_5` |
| `TL-BHARTIARTL-FY26` | OK (1.0x) | ₹210,972.8 Cr | ₹107,946.0 Cr | ₹195,411.7 Cr | 1.81x | `BELOW_5_5` |
| `TL-IDEA-FY25` | OK (1.0x) | ₹43,571.3 Cr | ₹19,147.2 Cr | ₹233,228.7 Cr | 12.18x | `ABOVE_OR_EQ_5_5` |
| `TL-TATACOMM-FY25` | **YES (0.1x)** | ₹23,108.6 Cr | MISSING | MISSING | MISSING | `MISSING_CONSOLIDATED_EBITDA` |
| `TL-IDEA-FY26` | **YES (0.1x)** | ₹44,873.0 Cr | ₹19,544.0 Cr | ₹192,528.0 Cr | 9.85x | `ABOVE_OR_EQ_5_5` |
| `TL-TATACOMM-FY26` | **YES (0.1x)** | ₹24,802.7 Cr | MISSING | MISSING | MISSING | `MISSING_CONSOLIDATED_EBITDA` |
| `TL-IDEA-FY23` | OK (1.0x) | ₹42,177.2 Cr | ₹17,128.3 Cr | ₹237,766.0 Cr | 13.88x | `ABOVE_OR_EQ_5_5` |
| `TL-TATACOMM-FY23` | **YES (0.1x)** | ₹17,838.3 Cr | MISSING | MISSING | MISSING | `MISSING_CONSOLIDATED_EBITDA` |
| `TL-IDEA-FY24` | OK (1.0x) | ₹42,651.7 Cr | ₹17,239.2 Cr | ₹243,809.0 Cr | 14.14x | `ABOVE_OR_EQ_5_5` |
| `TL-TATACOMM-FY24` | **YES (0.1x)** | ₹20,968.8 Cr | MISSING | MISSING | MISSING | `MISSING_CONSOLIDATED_EBITDA` |

## 2. `Energy` Remote Custody Verification (`origin/evidence/energy-intake-raw@21ef05dd`)

- **Verified (`9/12` in `documentBindingAttachedVerified`):** `NRG-L1-ONG-FY24/25/26.pdf`, `NRG-L1B-OIL-FY24/25/26.pdf`, `NRG-L2A-IOC-FY24/25/26.pdf` (`0` SHA-256 or byte-length mismatches).
- **Absent from remote branch (`3/12` `MISSING_REMOTE`):** `NRG-BRSR-ONG-FY25.pdf`, `NRG-AGM-ONG-FY25.pdf`, `NRG-AGM-ONG-FY26.pdf` (text extracts remain on `main`).
- **LFS pointer stubs on `main` (`2`):** `raw/67184500312.pdf` (`17,337,753 B`, `oid sha256:483b0fc9…`) and `raw/NRG-L1-ONG-FY21.pdf` (`256,637,068 B`, `oid sha256:de63e1d3…`).
- **Zero-byte OCR `.txt` files (`4`, `e3b0c442…`):** `OIL-FY21/pages/p376.txt`, `p377.txt`, `ONG-FY21_probe/p029.txt`, `p038.txt`.
- **Quarantined / PA-held:** `COALINDIA` (`REFUSED_FAIL_CLOSED`), `RELIANCE` (`PENDING_PA_DECISION`), `GAIL` (`PENDING_PA_DECISION`).

## 3. Verified `2026-12-24` NSE Bhavcopy Closes (`origin/evidence/prices-bhavcopy-2026-12-25-raw`)

| Symbol | Sector | ISIN | `2026-12-24` Close (INR) |
|---|---|---|---|
| `BHARTIARTL` | Telecom | `INE397D01024` | `1940.00` |
| `IDEA` | Telecom | `INE669E01016` | `10.83` |
| `TATACOMM` | Telecom | `INE151A01013` | `1715.20` |
| `ONGC` | Energy | `INE213A01029` | `216.54` |
| `OIL` | Energy | `INE274J01014` | `416.30` |
| `IOC` | Energy | `INE242A01010` | `146.69` |

## Files & Digests

See `digests.json` for SHA-256 pins of `README.md`, `audit.json`, and `telecom-unit-corrected-staging.json`.
