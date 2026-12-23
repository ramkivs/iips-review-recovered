# Materials (`IES-020`) `E-06` filing intake

**Status: the four FY25 reports are in custody and read once (tracker §16.646). 18 files are still awaited. `OD-4` is due.** Nothing is scored or frozen. `materials-intake-spec.json` holds the rules and the rulings (§16.645).

## Custody and reads so far

The PDFs are on the branch `evidence/materials-intake-raw` (commit `a5c2accf`), not in this folder. **Keep that branch:** the check reads and re-hashes them from it.

| File | Pages | SHA-256, first 16 characters |
| :--- | ---: | :--- |
| `MAT-NATIONALUM-FY25.pdf` | 288 | `A2F688E0D2CF4625` |
| `MAT-TATASTEEL-FY25.pdf` | 550 | `40FE520D35A1B277` |
| `MAT-ULTRACEMCO-FY25.pdf` | 266 | `EE6A023DFC36B389` |
| `MAT-VEDL-FY25.pdf` | 328 | `F7832B1486831E05` |

These were computed from the pushed copies and match the operator's SHA-256 and byte counts in `materials-operator-manifest.json`. The page and date each file came from are not recorded. The manifest does not say how the files marked `OK` were downloaded (`W05` D1 allows manual download only).

`materials-extraction.json` holds one read per report, with PDF page numbers. Choices worth checking, each noted beside its value:

- National Aluminium D&A leaves out 28.52 of impairment printed under the same heading.
- UltraTech production is the group grey-cement figure, 131.64 MMT (p8). India (127.44) and standalone (124.79) are also printed; all three are in the same band.
- UltraTech's 63.51 of redeemable preference shares sits inside current borrowings, so it is not counted again as preference capital.
- Vedanta's commodity revenue is the product table (p221), not the segment rows.

## Reserve life (`MM-006`), for `OD-4`

No report prints an exact reserve-life year count, so all four are `MISSING` under `OD-3`.

| Issuer | What the report prints |
| :--- | :--- |
| Tata Steel | No reserve or mine life found |
| UltraTech | No reserve or mine life found |
| National Aluminium | No reserve life. Mining leases run to 2029 and 2032, which are lease dates |
| Vedanta | Bounds only: "25+ years mine life" (Zinc India, p9, p113), "20+ years" (Zinc International, p9), "more than 25 years" (p31) |

"Not found" means a text search of every page; figures drawn as images would be missed. The gate floor counts seven band families, `MM-006` among them, and waiving one takes an explicit PA instrument (`PA-W11-VER-01` `V-09`).

## Files (22)

Annual or integrated report with audited **consolidated** statements, downloaded by hand (no scripted retrieval, `W05` D1). Name each `MAT-<symbol>-<FY>.pdf`. **The four marked ① are in**; the rest are still to fetch.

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

## Push

The repository is public, so anything pushed can be downloaded by anyone. The PA accepted this on 2026-12-23 (`W05-D2-REVISION-PUBLIC-REPOSITORY-2026-12-23.md`).

Put the files in `G:\W05_Filings\MATERIALS\raw`. In PowerShell at the repository root, run with `-WhatIf` first.

**First tranche, the four FY25 reports (pushed).** The files were named one by one, so nothing else in the folder went with them:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\push-utilities-intake.ps1 `
  -SourceDir 'G:\W05_Filings\MATERIALS\raw' `
  -BundleDir 'evidence\real-issuer\W11-EV-MATERIALS-INTAKE\raw' `
  -BranchName 'evidence/materials-intake-raw' `
  -CommitMessage 'Materials E-06 intake: first four FY25 reports (operator-supplied)' `
  -Files 'MAT-TATASTEEL-FY25.pdf','MAT-ULTRACEMCO-FY25.pdf','MAT-NATIONALUM-FY25.pdf','MAT-VEDL-FY25.pdf'
```

Their SHA-256 and byte counts match the operator manifest (`materials-operator-manifest.json`).

**Second tranche, eleven reports (downloaded, not yet pushed).** Run in the same clone, from its root. They are named one by one because the folder also holds a `MAT-NATIONALUM-FY26.pdf` that failed (0 bytes).

```powershell
git fetch origin
git checkout evidence/materials-intake-raw
git pull --ff-only origin evidence/materials-intake-raw

Set-ExecutionPolicy -Scope Process Bypass
$push = @{
  SourceDir     = 'G:\W05_Filings\MATERIALS\raw'
  BundleDir     = 'evidence\real-issuer\W11-EV-MATERIALS-INTAKE\raw'
  BranchName    = 'evidence/materials-intake-raw'
  CommitMessage = 'Materials E-06 intake: eleven more reports (operator-supplied)'
  Files         = 'MAT-TATASTEEL-FY24.pdf',
                  'MAT-SAIL-FY24.pdf', 'MAT-SAIL-FY25.pdf', 'MAT-SAIL-FY26.pdf',
                  'MAT-ULTRACEMCO-FY24.pdf', 'MAT-ULTRACEMCO-FY26.pdf',
                  'MAT-SHREECEM-FY24.pdf', 'MAT-SHREECEM-FY25.pdf', 'MAT-SHREECEM-FY26.pdf',
                  'MAT-NATIONALUM-FY24.pdf', 'MAT-VEDL-FY24.pdf'
}
.\scripts\push-utilities-intake.ps1 @push -WhatIf    # dry run
.\scripts\push-utilities-intake.ps1 @push

git log -1 --oneline                                 # the new commit, "eleven more reports"
git ls-remote origin evidence/materials-intake-raw   # must start with the same id
git checkout main
```

The script prints `Done` even when git rejects the push, so compare the two ids.

**Still to download:** `MAT-TATASTEEL-FY26.pdf` (the saved `.html` only links to it), `MAT-NATIONALUM-FY26.pdf`, the three price files and the two series files.

GitHub rejects files over 100 MB: tell the agent rather than compressing, which changes the hash.

## After a push

The agent re-hashes each file from the branch, records it in `materials-intake-worksheet.json` with its git object, adds one read per report to `materials-extraction.json` (`OD-5`), and runs:

```
cd iips-platform && npx tsx scripts/w11-ev-materials-intake-check.ts
```

In a clone without the evidence branch, run `git fetch origin evidence/materials-intake-raw` first.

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
| `MM-006` threshold coverage (`OD-4`). The four reports are reviewed, above | corpus freeze |

Filings are retrieved by hand (`W05` D1).
