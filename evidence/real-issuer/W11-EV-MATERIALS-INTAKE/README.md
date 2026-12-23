# Materials (`IES-020`) `E-06` filing intake

**Status: PA rulings `OD-1`–`OD-5` recorded (tracker §16.643).** Nothing is downloaded, pushed, scored or frozen. `materials-intake-spec.json` holds the rules and the rulings.

## Before you push anything

**Make the repository private.** It is public now, and in a public repository every branch is public, the evidence branch included. Your `W05` D2 decision (2026-11-17) requires private, so that third-party filing material is not publicly accessible. Nothing stops a push to a public repository; the intake check only reports it afterwards.

## Files (22)

Annual or integrated report with audited **consolidated** statements, downloaded by hand (no scripted retrieval, `W05` D1). Name each `MAT-<symbol>-<FY>.pdf`. **Fetch the four marked ① first:** they show what issuers actually print, reserve life above all.

| Issuer | Symbol | Subsegment | FY24 | FY25 | FY26 |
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
| `MAT-SERIES-PINKSHEET.xlsx` | World Bank Pink Sheet, monthly history (aluminium, other metals, crude) |
| `MAT-SERIES-WPI.xlsx` | India WPI, monthly, steel and cement items, April 2019 to March 2026 |

If a download is a different file type, keep its extension and say so.

## Push (only once the repository is private)

Put the files in `G:\W05_Filings\MATERIALS\raw`. In PowerShell at the repository root, run with `-WhatIf` first.

**First tranche, the four FY25 reports.** The files are named one by one, so nothing else in the folder goes with them:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\push-utilities-intake.ps1 `
  -SourceDir 'G:\W05_Filings\MATERIALS\raw' `
  -BundleDir 'evidence\real-issuer\W11-EV-MATERIALS-INTAKE\raw' `
  -BranchName 'evidence/materials-intake-raw' `
  -CommitMessage 'Materials E-06 intake: first four FY25 reports (operator-supplied)' `
  -Files 'MAT-TATASTEEL-FY25.pdf','MAT-ULTRACEMCO-FY25.pdf','MAT-NATIONALUM-FY25.pdf','MAT-VEDL-FY25.pdf'
```

Keep the hash lines the script prints and send them to the agent, to compare with the pushed copies.

**The rest, later:** the same command without `-Files`, which picks up every `.pdf`, plus `-ExtraFiles 'MAT-PRICE-20240328.zip','MAT-PRICE-20250328.zip','MAT-PRICE-20260330.zip','MAT-SERIES-PINKSHEET.xlsx','MAT-SERIES-WPI.xlsx'`.

GitHub rejects files over 100 MB: tell the agent rather than compressing, which changes the hash.

## After the push

The agent re-hashes each file from the branch, records it in `materials-intake-worksheet.json`, fills `materials-extraction.json` with one read per report (`OD-5`), and runs:

```
cd iips-platform && npx tsx scripts/w11-ev-materials-intake-check.ts
```

The check covers custody, the reads and the count floors. It does not check band-family coverage (`V-09`); that belongs to the corpus step, which is not written yet.

## PA rulings (2026-12-23)

| ID | Ruling |
| :--- | :--- |
| OD-1 | `MM-001` is the share of the 60 monthly values ending at period end that are at or below the fiscal-year average; revenue-weighted for diversified |
| OD-2 | Issuers, subsegments and years as listed; no Hindalco for now |
| OD-3 | No exact reserve-life year count, or wording such as "25+ years": `MISSING` |
| OD-4 | `MM-006` threshold coverage: **deferred** until the four FY25 reports are reviewed |
| OD-5 | Second reader **waived** (single-user, local, non-production), for this intake only. One read is recorded as one read |

## Still open

| Question | Needed by |
| :--- | :--- |
| Each issuer's archetype. None was proposed. `v3.0.0` requires one; `producer` multiplies the risk weight by 1.1, the other three leave it alone | scoring |
| Vedanta segments with no price series, such as power. As it stands, `MM-001` is refused if the basket is not defensible (PA record 058) | Vedanta `MM-001` |
| The gate `V-09` audit (at least 20 % of inputs re-derived, 100 % agreement) is not covered by `OD-5`. For utilities you examined the observations yourself | verification record |
| `MM-006` threshold coverage (`OD-4`) | corpus freeze |

No filing has been opened (filings are retrieved by hand, `W05` D1), so what these issuers print is not known yet.
