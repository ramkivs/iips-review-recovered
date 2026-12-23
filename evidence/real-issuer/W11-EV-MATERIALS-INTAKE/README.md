# Materials (`IES-020`) `E-06` filing intake

**Status: proposed.** Nothing is downloaded, pushed, scored or frozen. `materials-intake-spec.json` holds the rules.

## Do these first

1. **Make the repository private.** It is public now. Your `W05` D2 decision (2026-11-17) requires private, so that third-party filing material is not publicly accessible. Do not push anything below until it is.
2. **Confirm the issuers, their subsegments and archetypes** (table below).
3. **Decide the `MM-001` percentile formula** (OD-1). No formula is declared, so `MM-001` cannot be computed yet.

## Files (22)

Annual or integrated report with audited **consolidated** statements, downloaded by hand (no scripted retrieval, `W05` D1). Name each `MAT-<symbol>-<FY>.pdf`. **Fetch the four marked ① first:** they show what issuers actually print, reserve life above all.

| Issuer | Symbol | Subsegment (proposed) | FY24 | FY25 | FY26 |
| :--- | :--- | :--- | :-: | :-: | :-: |
| Tata Steel Limited | `TATASTEEL` | steel | yes | ① | yes |
| Steel Authority of India Limited | `SAIL` | steel | yes | yes | yes |
| UltraTech Cement Limited | `ULTRACEMCO` | cement | yes | ① | yes |
| Shree Cement Limited | `SHREECEM` | cement | yes | yes | yes |
| National Aluminium Company Limited | `NATIONALUM` | aluminium | yes | ① | yes |
| Vedanta Limited | `VEDL` | diversified | yes | ① | **no** |

Vedanta FY26 is left out because its four-way demerger took effect on 2026-05-01.

| File | What it is |
| :--- | :--- |
| `MAT-PRICE-20240328.zip` | NSE capital-market bhavcopy, 28 March 2024 |
| `MAT-PRICE-20250328.zip` | NSE capital-market bhavcopy, 28 March 2025 |
| `MAT-PRICE-20260330.zip` | NSE capital-market bhavcopy, 30 March 2026 |
| `MAT-SERIES-PINKSHEET.xlsx` | World Bank Pink Sheet, monthly history (aluminium and other metals; no steel or cement) |
| `MAT-SERIES-WPI.xlsx` | India WPI, monthly, steel and cement items, April 2019 to March 2026 |

If a download is a different file type, keep its extension and say so.

## Push (only once the repository is private)

Put the files in `G:\W05_Filings\MATERIALS\raw`. In PowerShell at the repository root, run with `-WhatIf` first:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\push-utilities-intake.ps1 `
  -SourceDir 'G:\W05_Filings\MATERIALS\raw' `
  -BundleDir 'evidence\real-issuer\W11-EV-MATERIALS-INTAKE\raw' `
  -BranchName 'evidence/materials-intake-raw' `
  -CommitMessage 'Materials E-06 intake: raw filings (operator-supplied)' `
  -ExtraFiles 'MAT-PRICE-20240328.zip','MAT-PRICE-20250328.zip','MAT-PRICE-20260330.zip','MAT-SERIES-PINKSHEET.xlsx','MAT-SERIES-WPI.xlsx'
```

The script picks up every `.pdf` by itself. For the first four reports alone, leave out `-ExtraFiles`. GitHub rejects files over 100 MB: tell the agent rather than compressing, which changes the hash.

## After the push

The agent re-hashes each file from the branch, records it in `materials-intake-worksheet.json`, fills `materials-extraction.json` with two reads, and runs:

```
cd iips-platform && npx tsx scripts/w11-ev-materials-intake-check.ts
```

The check covers custody, the two reads and the count floors. It does not check band-family coverage (`V-09`); that belongs to the corpus step, which is not written yet.

## Open decisions

| ID | Question | Proposal |
| :--- | :--- | :--- |
| OD-1 | `MM-001` percentile formula | Share of the 60 monthly values ending at period end that are at or below the fiscal-year average; revenue-weighted for diversified |
| OD-2 | Subsegments, archetypes, and whether to add Hindalco | As listed; add Hindalco only for a second aluminium issuer |
| OD-3 | Reserves printed but no reserve life, or only "25+ years" | `MISSING` |
| OD-4 | `MM-006` not exercisable on both sides of a threshold | Decide after the first four reports |
| OD-5 | Who is the second reader | A separate agent session, or the PA |

What these issuers print has **not** been checked: the agent's sandbox cannot download filings.
