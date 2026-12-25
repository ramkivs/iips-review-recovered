# Telecom (`IES-016`) `E-06` filing intake

**Status: proposed, 2026-12-23.** Nothing is downloaded, scored or frozen. Issuer slate confirmed by the
user (Indian listed only). `telecom-intake-spec.json` holds the rules; the gate stays `NOT ENTERED`
(blocked by `E-06` alone) until a corpus is frozen.

> **Custody & Test-Suite Addendum (2026-12-25 — additive note; sealed spec text below unchanged):**
> - **Raw `E-06` filings ARE in remote custody** on `origin/evidence/telecom-intake-raw` at tip **`fb5afa5a066bd4c88d89fbe332da46a6c9cc7503`**: **`18` raw blobs** (`13` annual-report PDFs + `5` NSE Bhavcopy ZIPs, `158.12 MiB`) for `BHARTIARTL` (`FY22–FY26`), `IDEA` (`FY23–FY26`), and `TATACOMM` (`FY23–FY26`). File-level inventory and git blob SHAs are pinned in `evidence/real-issuer/P3B-CUSTODY-2026-12-25/telecom-inventory-addendum.json`.
> - **Custody boundary:** `origin/evidence/telecom-ev1-intake` (`65e1b973ad5e09b53322bee860380d3c9d32c9af`) is **docs/artifacts only** (`0` raw PDFs). Extraction provenance must point exclusively to `evidence/telecom-intake-raw` (`fb5afa5a066b`).
> - **Acceptance suite:** `iips-platform/tests/regression/telecom-acceptance.test.ts` exists on `main` and passes **`26/26` (`7` suites + `1` top-level test, `0` failed)**.
> - **Admission remains fail-closed** pending `TL-005` (`51-A`) version selection (`v2.0.0`/`v3.0.0` only), `IDEA` FY23–FY26 four-component W07 gross-debt extraction, zero-`NOT_APPLICABLE` validation, and V5 dataset grammar confirmation (see `evidence/real-issuer/P3B-GATED-REMEDIATION-2026-12-25/ledger.json`).

## What this gives

13 company-years from 13 files, against a floor of 12, across five fiscal years (FY22 to FY26).
One spare: `BHARTIARTL FY22`. Plus five NSE bhavcopy price files, one per period end (for `TL-006`).

| Issuer | Symbol | Years | Role in the set |
| :--- | :--- | :--- | :--- |
| Bharti Airtel Limited | `BHARTIARTL` | FY22, FY23, FY24, FY25, FY26 | Large base, high ARPU, high EBITDA margin, positive FCF yield; TL-005 below 5.5x in recent years |
| Vodafone Idea Limited | `IDEA` | FY23, FY24, FY25, FY26 | TL-005 at or above 5.5x (high leverage); low ARPU; negative FCF yield expected |
| Tata Communications Limited | `TATACOMM` | FY23, FY24, FY25, FY26 | TL-002 below 100m (small base); mid EBITDA margin |

The three roles are planning expectations only — nothing has been read from a filing yet. If the
tranche-1 files do not confirm them, the slate is re-decided before tranche 2 is read.

**Why `IDEA` is load-bearing.** The `TL-005` 51-A ladder needs values on both sides of the 5.5x
leverage alert (`telecom-tl-005-51a-ladder`). Airtel and Tata Communications are expected below it;
only `IDEA` is expected above it. If `IDEA`'s filings do not print all four W07 gross-debt
components, the set may lose its above-5.5 side (OD-3).

**Why no `NOT_APPLICABLE` is ever recorded.** The v3.0.0 engine's zero-NA guard refuses every
`NOT_APPLICABLE` declaration (`unauthorized-na-field`). A field the filing does not print is
`MISSING` with a reason — never `NOT_APPLICABLE`.

## Files

Annual or integrated report with audited **consolidated** statements, downloaded by hand from the
company or exchange (`W05` D1). Name each `TL-<symbol>-<FY>.pdf`. **Fetch the three marked ① first:**
they settle the print conventions (ARPU basis, subscriber scope, EBITDA definition, gross-debt split).

| File | What it is |
| :--- | :--- |
| `TL-BHARTIARTL-FY22.pdf` | Annual report 2021-22 |
| `TL-BHARTIARTL-FY23.pdf` | Annual report 2022-23 |
| `TL-BHARTIARTL-FY24.pdf` | Annual report 2023-24 |
| `TL-BHARTIARTL-FY25.pdf` | Annual report 2024-25 |
| ① `TL-BHARTIARTL-FY26.pdf` | Annual report 2025-26 |
| `TL-IDEA-FY23.pdf` | Annual report 2022-23 |
| `TL-IDEA-FY24.pdf` | Annual report 2023-24 |
| ① `TL-IDEA-FY25.pdf` | Annual report 2024-25 |
| `TL-IDEA-FY26.pdf` | Annual report 2025-26 |
| `TL-TATACOMM-FY23.pdf` | Annual report 2022-23 |
| `TL-TATACOMM-FY24.pdf` | Annual report 2023-24 |
| ① `TL-TATACOMM-FY25.pdf` | Annual report 2024-25 |
| `TL-TATACOMM-FY26.pdf` | Annual report 2025-26 |
| `TL-PRICE-20220331.zip` | NSE capital-market bhavcopy, 31 March 2022 |
| `TL-PRICE-20230331.zip` | NSE capital-market bhavcopy, 31 March 2023 |
| `TL-PRICE-20240328.zip` | NSE capital-market bhavcopy, 28 March 2024 (29 March was Good Friday) |
| `TL-PRICE-20250328.zip` | NSE capital-market bhavcopy, 28 March 2025 |
| `TL-PRICE-20260330.zip` | NSE capital-market bhavcopy, 30 March 2026 |

If a download is a different file type, keep its extension and say so. `TL-007` is never extracted:
it was removed from the v3.0.0 scored path (user decision, 2026-12-23).

## Expected `V-09` coverage

Planning expectations only — not read from filings. Confirm or refute in the tranche-1 files.

| Field | One side | Other side |
| :--- | :--- | :--- |
| `TL-001` ARPU | one below 80, if any issuer prints it | `BHARTIARTL` / `TATACOMM`, expected ≥ 80 |
| `TL-002` subscribers (m) | `TATACOMM`, expected < 100 | `BHARTIARTL`, expected ≥ 350 |
| `TL-003` revenue growth | a flat year, expected | a growth year, expected |
| `TL-004` EBITDA margin | `IDEA`, expected 15–25 | `BHARTIARTL`, expected ≥ 40 |
| `TL-005` debt / EBITDA | `BHARTIARTL`, expected < 5.5 | `IDEA`, expected ≥ 5.5 |
| `TL-006` FCF yield | `IDEA`, expected negative | `BHARTIARTL`, expected positive |
| `TL-008` capex intensity | `TATACOMM`, expected 4–10 | `BHARTIARTL`, expected ≥ 10 |

`TL-001` is the open risk: every Indian carrier's printed ARPU may sit in the ≥ 80 band, leaving
no below-80 side. Decide after the tranche-1 files (OD-2).

## Left out

- **Indus Towers:** tower company, no subscriber base to file.
- **Reliance Industries:** Jio is a segment; no standalone carrier ARPU or subscriber base.
- **BSNL, MTNL:** unlisted; no primary filing route.
- **Airtel Africa:** separate (LSE) listing; Indian listed only, per the user.

## Push

The repository is public, and the PA accepted that on 2026-12-23 (`W05-D2-REVISION-PUBLIC-REPOSITORY-2026-12-23.md`).
Put the files in `G:\W05_Filings\TELECOM\raw`. At the repository root, run with `-WhatIf` first:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\push-utilities-intake.ps1 `
  -SourceDir 'G:\W05_Filings\TELECOM\raw' `
  -BundleDir 'evidence\real-issuer\W11-EV-TELECOM-INTAKE\raw' `
  -BranchName 'evidence/telecom-intake-raw' `
  -CommitMessage 'Telecom E-06 intake: raw filings (operator-supplied)' `
  -ExtraFiles 'TL-PRICE-20220331.zip','TL-PRICE-20230331.zip','TL-PRICE-20240328.zip','TL-PRICE-20250328.zip','TL-PRICE-20260330.zip'
```

The script picks up every `.pdf` by itself. GitHub rejects files over 100 MB: report it rather than
compressing, which changes the hash.

## After the push

The agent re-hashes each file from the branch, records it in `telecom-intake-worksheet.json`, fills
`telecom-extraction.json` with two reads, and runs:

```
cd iips-platform && npx tsx scripts/w11-ev-telecom-intake-check.ts
```

The check covers custody, the two reads, the zero-`NOT_APPLICABLE` rule and the count floors. It does
not score, freeze or write `verification-state.json`; the corpus step comes after it.

## Open decisions

| ID | Question | Proposal |
| :--- | :--- | :--- |
| OD-1 | Price-date rule for `TL-006` | Last NSE trading day on or before periodEnd, recorded at download |
| OD-2 | ARPU basis and subscriber scope as filed | As filed, blended where printed; confirm in tranche 1 |
| OD-3 | `IDEA` gross-debt print | `MISSING`, never zero, if a W07 component is not printed |
| OD-4 | `TATACOMM` subscriber scope | As filed; confirm in `TATACOMM` FY25 |
| OD-5 | Who is the second reader | A separate agent session, or the user |

What these issuers print has **not** been checked: the agent's sandbox cannot download filings.
