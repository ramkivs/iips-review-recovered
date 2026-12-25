# PR-3A-4 — Banking Quarterly-Only Preflight Diagnostics (`2026-12-25`)

Read-only, fail-closed diagnostics executed via `iips-platform/src/investment/quarterly-banking/` against the **43 on-`main` quarterly PDFs** under `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/{AU_SFB,HDFC_Bank,ICICI_Bank,SBI}/` (`Q3FY26–Q2FY27`).

- **Base `main` commit (PR #928 merge commit):** `591311da086abcec09ef9a2083146d39268923b6` (`2026-12-25T11:03:49Z`).
- **Active V5 baseline unchanged:** `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6`.
- **Annual V5 admission:** **BLOCKED** (`BLOCKED_PENDING_AUDITED_FY24_FY26_ANNUAL_REPORTS`). No quarterly Banking rows were admitted or forced into any annual V5 dataset.
- **No mutation:** Neither `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/*`, `intake-manifest.csv`, prior O3 records, `authorizationRecords.ts`, nor `IIPS_G3_DATABASE_PATH` were modified.

## Unconditional Gate & Preflight Results

| Check | Scope | Result | Key Codes / Notes |
|---|---|---|---|
| `prepareQuarterlyBanking(...)` | Execution boundary | **`WITHHELD`** | `QUARTERLY_PATH_DISABLED` — quarterly Banking qualification & execution are unconditionally disabled. |
| `inspectQuarterlyEvidenceBytes(...)` | Whole corpus (`43` PDFs, `87.43 MiB`) | **`WITHHELD`** | `SOURCE_COUNT_LIMIT` (`43 > MAX_SOURCES=32`, `manifestCount=0`). |
| `inspectQuarterlyEvidenceBytes(...)` | `HDFCBANK` (`11` PDFs, `8.04 MiB`) | **`WITHHELD`** | `manifestCount=11`; `SNAPSHOT:SOURCE_EVIDENCE_CLAIM_MISSING`, `METHODOLOGY_AND_POLICY_UNAPPROVED`, `SOURCE_RIGHTS_UNVERIFIED`. |
| `inspectQuarterlyEvidenceBytes(...)` | `ICICIBANK` (`12` PDFs, `6.35 MiB`) | **`WITHHELD`** | `manifestCount=12`; same refusal codes. |
| `inspectQuarterlyEvidenceBytes(...)` | `SBIN` (`8` PDFs, `29.62 MiB`) | **`WITHHELD`** | **`SOURCE_SIZE_LIMIT`** (`SBI_Q1FY27_Results.pdf` = `10,761,160` B > `10 MiB` `MAX_SOURCE_BYTES`; `manifestCount=7`). |
| `inspectQuarterlyEvidenceBytes(...)` | `AUBANK` (`12` PDFs, `43.43 MiB`) | **`WITHHELD`** | **`SOURCE_TOTAL_SIZE_LIMIT`** (`43.43 MiB > 32 MiB` `MAX_TOTAL_BYTES`; `manifestCount=7`). |
| `inspectQuarterlyPreflight(...)` | All `16/16` issuer-quarter bundles (`4` banks × `Q3FY26–Q2FY27`) | **`16/16 WITHHELD`** | All carry `QUARTERLY_PATH_DISABLED`, `PREFLIGHT_NOT_ATOMIC_OR_AUTHENTICATED`, `METHODOLOGY_AND_POLICY_UNAPPROVED`, `SOURCE_RIGHTS_UNVERIFIED`, `SNAPSHOT:SOURCE_EVIDENCE_CLAIM_MISSING` (`SBIN Q1FY27` also carries `SOURCE_SIZE_LIMIT`). |

## Custody & `intake-manifest.csv` Audit

- **Rows / PDFs on disk:** `43` data rows / `43` PDFs (`0` missing, `0` extra, **`0` SHA-256 mismatches**).
- **Status / Required:** `43` `ALREADY_PRESENT`; `32` `Required=True`, `11` `Required=False`.
- **`ContentChecked` gap:** **`43/43` blank (`0` non-blank)** — no content-review attestation recorded for any PDF.
- **Total bytes:** `91,679,517` B (`87.43 MiB`).
- **Missing optional `PressRelease` slots (`Required=False`, `5` total):**
  - `SBI` (`SBIN`): `Q3FY26`, `Q4FY26`, `Q1FY27`, `Q2FY27` (all 4 quarters missing).
  - `HDFC_Bank` (`HDFCBANK`): `Q1FY27` (missing).
- **File exceeding `evidenceDiagnostics.ts` `MAX_SOURCE_BYTES` (`10 MiB`):**
  - `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q1FY27_2026-06-30/SBI_Q1FY27_Results.pdf` (`10,761,160` B).

## Identity & Derivation Boundary Findings

- **`HDFCBANK` (`IN:CIN:L65920MH1994PLC080618`, `INE040A01034`) — Q2FY27 CIN typo confirmed directly from PDFs:**
  - `Q3FY26_Results.pdf`: `L65920MH1994PLC080618`
  - `Q4FY26_Results.pdf`: `L65920MH1994PLC080618`
  - `Q1FY27_Results.pdf`: `L65920MH1994PLC080618`
  - **`Q2FY27_Results.pdf`:** **`L66920MH1994PLC080618`** (single-digit discrepancy in digit 3: `6` vs `5`). Held at canonical `L65920MH1994PLC080618` in `eligible-roster.json`.
- **`SBIN` (`IN:EQISIN:INE062A01020`, `INE062A01020`) — statutory bank:** No MCA CIN found in `SBI_Q4FY26_Results.pdf` (`CINs=[]`); statutory bank constituted under the State Bank of India Act, 1955.
- **`ICICIBANK` (`IN:CIN:L65190GJ1994PLC021012`) & `AUBANK` (`IN:CIN:L36911RJ1996PLC011381`):** Verified directly on respective `Q4FY26_Results.pdf` files.
- **`Q4FY26` vs audited `FY26` derivation boundary:** Quarterly `Q4FY26` balancing figures (explicitly noted as balancing figures in `HDFC_Bank_Q1FY27_Results.pdf` and `AU_SFB_Q4FY26_Results.pdf`) are **not** interchangeable with full-year audited `FY26` annual reports. `intake-manifest.csv` `BasisToReview` preserves:
  - `Q3FY26` (11 files): *Limited review. Take the 3-month column, not 9M.*
  - `Q4FY26` (11 files): *FY26 audited. Check how the Q4 column is derived; do not use FY26 as Q4.*
  - `Q1FY27` (10 files): *Limited review. 3 months = year to date.*
  - `Q2FY27` (11 files): *Limited review. Take the 3-month column, not H1.*

## Verification Results

- `npm run typecheck`: **PASS (0 errors)**
- `npm run lint:rosters`: **42/42 PASS, 0 failed**
- Targeted tests (`tests/investment/quarterlyBanking*.test.ts` `43/43`, `tests/regression/banking-acceptance.test.ts` `4/4`, `tests/investment/{coverage,manifest}*.test.ts` `12/12`): **59/59 PASS, 0 failed**
- Exact SHA-256 digests and full per-quarter diagnostics are recorded in `preflight-diagnostics.json` and `digests.json`.
