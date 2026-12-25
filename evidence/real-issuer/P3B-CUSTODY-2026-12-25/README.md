# PR-3B — Wave 3B Read-Only Custody Audit (`2026-12-25`)

Additive, SHA-256-pinned custody inventory across all **6 unmeasured Wave 3B sectors** (`Capital Markets`, `Energy`, `Insurance`, `Materials`, `Telecom`, `Utilities`) plus deeper `Technology`/`Industrials` holdings beyond `INFY`/`KEC`.

- **Base commit:** `21f6933e78355cee8ba4509fdfbba31ceeae03a0` (branch `arena/1ade3677-iips-review-recovered`, PR #929 remains OPEN / unmerged).
- **Read-only audit:** No V5 candidate built, no raw PDFs/CSVs/ZIPs copied to `main`, no changes to `authorizationRecords.ts`, prior O3 records, `main`, or `IIPS_G3_DATABASE_PATH`.

## Sector Custody Matrix (Wave 3B + Deeper Holdings)

| Sector | Remote Custody Branch & Tip SHA | Raw Files (PDF/ZIP/HTML) | Size (MiB) | On-`main` Files | Top Custody / Schema Blockers |
|---|---|---|---:|---:|---|
| `Capital Markets` (AMC) | `evidence/capital-markets-amc-raw` (`c30f7475e3e1`) | `3` (`2` PDF) | `36.48` | `14` (`0.17 MiB`) | `HDFCAMC` awaiting PA final sign-off |
| `Capital Markets` (Brokerage) | `evidence/capital-markets-e06-raw` (`f9448fac5b3e`) | `9` (`9` PDF) | `112.03` | `18` (`0.23 MiB`) | Unnormalized names (`SEAnnualReport.pdf`, `Nuvama-Annual-Report-FY-24-25-1.pdf`); `CM-001/002` N/A; `360ONE` quarantined |
| `Capital Markets` (EV3 AMCs) | `evidence/capital-markets-ev3-raw` (`771f14e85c78`) | `16` (`16` PDF) | `144.70` | `25` (`0.14 MiB`) | **Extra Kotak FY26 PDF:** both `KOTAKAMC_FY 2025-26.pdf` (`993 KB`) and `KOTAKAMC_FY26.pdf` (`11.7 MB`) present |
| `Energy` | `evidence/energy-intake-raw` (`21ef05ddbbe5`) | `9` (`9` PDF) | `168.90` | **`620` (`206.55 MiB`)** | **2 LFS pointer stubs on `main`** (`67184500312.pdf`, `NRG-L1-ONG-FY21.pdf`); **`NRG-L1C-VOGL-FY26` `FAIL_CUSTODY_HOLD`**; `COALINDIA` refused; `RELIANCE` pending; `556` OCR `.txt` blobs (`4` 0-byte dupes); `liftingCost` missing ×6 |
| `Insurance` (Life) | `evidence/insurance-life-intake-raw` (`9b5775592851`) | `4` (`3` PDF) | `29.59` | `9` (`0.47 MiB`) | `FY26_dhan_lodr_candidate.pdf` candidate naming; awaiting PA freeze |
| `Insurance` (Non-Life) | `evidence/insurance-nonlife-intake-raw` (`99b26c2c8abb`) | `3` (`3` PDF) | `49.62` | `10` (`0.14 MiB`) | `NL-30` standalone return absent/not pushed; `NIACL` inactive backup |
| `Materials` | `evidence/materials-intake-raw` (`bbb402215db2`) | `23` (`17` PDF, `3` ZIP, `3` XLS/XLSX) | `308.43` | `9` (`0.16 MiB`) | **Manifest-vs-PDF mismatch** (UTF-8 BOM `materials-operator-manifest.json` lists `.html`/`FAILED` for `TATASTEEL`/`NATIONALUM` FY26 vs patched PDFs on remote; `8` remote files unlisted incl. duplicate `WPI.xls`+`WPI.xlsx`); `VEDL` FY26 demerger exclusion; `MM-006` missing ×17; `v3.0.0` vs `v1.0.0` app drift |
| `Telecom` | `evidence/telecom-intake-raw` (`fb5afa5a066b`) + `evidence/telecom-ev1-intake` (`65e1b973ad5e`) | `18` (`13` PDF, `5` ZIP) | `158.12` | `4` (`0.10 MiB`) | **`TL-005` (`51-A` `>=5.5×`) opt-in `v2.0.0`/`v3.0.0` only** (`v1.0.0` `CONFLICT`, `IDEA` load-bearing); zero-NA guard; *(doc-hygiene cleared `2026-12-25`: `telecom-acceptance.test.ts` passes `26/26` and `W11-EV-TELECOM-INTAKE/README.md` addendum links `fb5afa5a066b`)* |
| `Utilities` | `evidence/utilities-intake-raw` (`24e2d4504421`) | `10` (`10` PDF) | `119.46` | `16` (`2.49 MiB`) | `UTL-BRSR-TOR-FY25.pdf` is a **BRSR** report (no financial statements); `UT-001` SAIDI absent (GERC slots `404_NOT_FOUND`) |
| `Technology` *(deeper)* | `evidence/technology-intake-raw` (`d4a6f5d386fb`) | `32` (`26` PDF, `3` ZIP, `3` HTML) | `200.74` | `2` (`0.13 MiB`) | `3` **HTML** press releases (`TechM_Q4_FY{24,25,26}_Press_Release.html`); `HCLTECH`/`PERSISTENT`/`TECHM` ready to extend `INFY` |
| `Industrials` *(deeper)* | `evidence/industrials-intake-raw` (`81eb71d7c897`) | `26` (`12` PDF, `14` CSV/ZIP) | `152.88` | `10` (`0.12 MiB`) | Raw `.csv` + `.csv.zip` pairs stored side-by-side; `CUMMINS`/`SIEMENS`/`TCI` ready to extend `KEC` |

## Cross-Branch Duplicate Bhavcopy ZIPs

Identical git blob SHAs verified across multiple raw branches (deduplicate before staging):
- `20240328` (`5794b463895c`, `102,751` B): `Materials`, `Telecom`, `Technology`, `Industrials`
- `20250328` (`b1521871886f`, `170,152` B): `Materials`, `Telecom`, `Technology`, `Industrials`
- `20260330` (`cb288b5cf041`, `192,223` B): `Materials`, `Telecom`, `Technology`, `Industrials`
- `20230331` (`199cd202c681`, `89,736` B): `Telecom`, `Industrials`

## Key Artifacts & Per-Sector Addenda

All machine-readable inventories, git blob SHAs, LFS pointer texts, duplicate SHA groups, and manifest discrepancies live in:
- `capital-markets-inventory-addendum.json`
- `energy-inventory-addendum.json`
- `insurance-inventory-addendum.json`
- `materials-inventory-addendum.json`
- `telecom-inventory-addendum.json`
- `utilities-inventory-addendum.json`
- `deeper-holdings-addendum.json`
- `digests.json` (SHA-256 digests of every addendum + `README.md`)
