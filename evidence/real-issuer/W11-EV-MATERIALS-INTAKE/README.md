# Materials (`IES-020`) `E-06` filing intake

**Status: 21 of the 22 files are in custody: the 17 annual reports (read once), the three price files and the Pink Sheet. The WPI series is still awaited, because the file pushed is an extract (tracker §16.649). Reserve life is waived (`OD-4`), but the waiver is not built yet (§16.650).** Nothing is scored or frozen. `materials-intake-spec.json` holds the rules and the rulings (§16.646, §16.650).

## Issuers

| Issuer | Symbol | Subsegment | Years |
| :--- | :--- | :--- | :--- |
| Tata Steel Limited | `TATASTEEL` | steel | FY24–FY26 |
| Steel Authority of India Limited | `SAIL` | steel | FY24–FY26 |
| UltraTech Cement Limited | `ULTRACEMCO` | cement | FY24–FY26 |
| Shree Cement Limited | `SHREECEM` | cement | FY24–FY26 |
| National Aluminium Company Limited | `NATIONALUM` | aluminium | FY24–FY26 |
| Vedanta Limited | `VEDL` | diversified | FY24–FY25 |

Vedanta FY26 is left out because its four-way demerger took effect on 2026-05-01.

## Files in custody

The files are on the branch `evidence/materials-intake-raw`, not in this folder. **Keep that branch:** the check reads and re-hashes them from it.

| File | Pages | SHA-256, first 16 characters | Pushed in |
| :--- | ---: | :--- | :--- |
| `MAT-TATASTEEL-FY24.pdf` | 581 | `128706186E05B5FE` | `893e8dd3` |
| `MAT-TATASTEEL-FY25.pdf` | 550 | `40FE520D35A1B277` | `a5c2accf` |
| `MAT-TATASTEEL-FY26.pdf` | 582 | `6CC3E65AC9D045E2` | `98a23e8f` |
| `MAT-SAIL-FY24.pdf` | 364 | `B9476EF399F20690` | `893e8dd3` |
| `MAT-SAIL-FY25.pdf` | 420 | `EE91ED384A8B4E2C` | `893e8dd3` |
| `MAT-SAIL-FY26.pdf` | 424 | `C71A6FEF0C077B52` | `893e8dd3` |
| `MAT-ULTRACEMCO-FY24.pdf` | 241 | `BA44A17149B78D48` | `893e8dd3` |
| `MAT-ULTRACEMCO-FY25.pdf` | 266 | `EE6A023DFC36B389` | `a5c2accf` |
| `MAT-ULTRACEMCO-FY26.pdf` | 327 | `45A82EB845121871` | `893e8dd3` |
| `MAT-SHREECEM-FY24.pdf` | 199 | `8848925B82A2B407` | `893e8dd3` |
| `MAT-SHREECEM-FY25.pdf` | 243 | `59932C87B3CB2648` | `893e8dd3` |
| `MAT-SHREECEM-FY26.pdf` | 239 | `793854E96F0E4AE7` | `893e8dd3` |
| `MAT-NATIONALUM-FY24.pdf` | 284 | `40CBC9BD7A951479` | `893e8dd3` |
| `MAT-NATIONALUM-FY25.pdf` | 288 | `A2F688E0D2CF4625` | `a5c2accf` |
| `MAT-NATIONALUM-FY26.pdf` | 320 | `4C9B97844771CA23` | `98a23e8f` |
| `MAT-VEDL-FY24.pdf` | 126 | `693064379D8F6B5F` | `893e8dd3` |
| `MAT-VEDL-FY25.pdf` | 328 | `F7832B1486831E05` | `a5c2accf` |
| `MAT-PRICE-20240328.zip` | | `DBE875A7A1667B44` | `dac2accb` |
| `MAT-PRICE-20250328.zip` | | `410D265F4A8DEAF4` | `dac2accb` |
| `MAT-PRICE-20260330.zip` | | `8DC55F1FF96817C4` | `dac2accb` |
| `MAT-SERIES-PINKSHEET.xlsx` | | `D7A0549513BEC7DC` | `dac2accb` |

The hashes were computed from the pushed copies. Fifteen match the operator's SHA-256 and byte counts in `materials-operator-manifest.json`. The manifest has no hash for the FY26 files of Tata Steel and National Aluminium (it lists a saved HTML page for one and a failed download for the other). Those two match the byte counts and the first 16 SHA-256 characters that the push script printed from the operator's folder for commit `98a23e8f`. `MAT-VEDL-FY24.pdf` holds the financial statements only. The manifest does not cover the price and series files.

**Download method and source (`W05` D1).** D1 requires download by hand, with the source and date recorded. The manifest says "Manually downloaded" for `MAT-TATASTEEL-FY25`, `MAT-NATIONALUM-FY24` and `MAT-NATIONALUM-FY25`. On 2026-12-23 the operator stated that the reports, price files and Pink Sheet were all downloaded by hand, in a browser, from the exchange, company or publisher page; the worksheet records `acquisitionMethod: MANUAL_PERSONAL_LOCAL` for the 21 pinned files. No source page or download date is recorded for any file.

## Price and series files

- **Prices.** The NSE capital-market bhavcopies of 28 March 2024, 28 March 2025 and 30 March 2026. Each has all six issuers in series `EQ`, and the ISINs match the reports wherever one prints it.
- **Pink Sheet.** Updated 2 December 2026. April 2019 to March 2026 is complete for aluminium, iron ore, coal, crude oil, natural gas, copper, lead, tin, nickel, zinc, gold, platinum and silver. It has a hidden "Mismatch Details" tab comparing a "current" and an "uploaded" copy of the data. The file was last saved by a World Bank analyst who co-writes the Bank's Pink Sheet blog, so it is taken as published.
- **WPI: not counted.** `MAT-SERIES-WPI.xlsx` in `dac2accb` is an extract: it was written by `openpyxl`, a Python library, on 23 December, and holds only 41 items, all with "cement" or "steel" in the name, for April 2019 to March 2026. The spec bars re-saved files. It has no hot-rolled or cold-rolled coil, no mild-steel wire rods or bars, no pig iron, sponge iron or ferro alloys, and no electricity.

## Reads

`materials-extraction.json` holds one read per report (`OD-5`), with PDF page numbers. Choices worth checking, most also noted beside the value:

- **Shree Cement production is India only** (33,976, 33,520 and 33,380 kt), by PA ruling `OD-6`. The output of its UAE subsidiary is not printed. The `MM-002` cement bands change at 35,000 kt: India alone scores 75, and a total of 35,000 or more would score 90.
- UltraTech production is the group grey-cement figure (115.84, 131.64 and 148.85 MMT). The narrower India and standalone figures printed alongside fall in the same band.
- National Aluminium D&A leaves out the impairment printed under the same heading.
- UltraTech's 63.51 of redeemable preference shares (FY25) sits inside current borrowings, so it is not counted again as preference capital.
- Vedanta's commodity revenue is the product table (FY24 p23, FY25 p221), not the segment rows.
- Vedanta's FY24 share count is printed only in crore (372), so it is recorded rounded.
- **Each year is recorded as first filed.** Later reports show FY24 differently in places: Shree revenue (20,520.98, later 20,403.80), Vedanta profit before tax (20,363, later 20,365), and two small Tata Steel balance-sheet figures.

## Reserve life (`MM-006`): waived (`OD-4`)

No report prints an exact reserve-life year count, so all 17 records are `MISSING` under `OD-3`. It is the only missing field.

| Issuer | What the reports print |
| :--- | :--- |
| Tata Steel | No reserve or mine life found |
| SAIL | No reserve life. A mining restriction puts "approximately 35%" (FY25, p65) or "about 40%" (FY26, p59) of iron ore reserves out of reach |
| UltraTech | No reserve or mine life found |
| Shree Cement | No reserve life. FY24 prints "approximate 2,800 Million Tonnes of limestone reserves" (p33) |
| National Aluminium | No reserve life. Lease end dates (2029, 2032) and a 75 million MT mineable reserve (FY24, p21) |
| Vedanta | FY25 gives bounds only: "25+ years mine life" (Zinc India, p9, p113), "20+ years" (Zinc International, p9), "more than 25 years" (p31). The FY24 file has no business review |

"Not found" means a text search of every page; figures drawn as images would be missed.

The PA waived it on 2026-12-23. The waiver is still to be built, before the corpus is frozen:

- **Qualification.** `MM-006` is `REQUIRED`, so each materials issuer stays `NOT_QUALIFIED` until the waiver registry (`iips-platform/src/investment/qualification/waivers.ts`) has an entry for it.
- **`E-06` gate.** The floor counts seven band families, `MM-006` among them. It needs a numbered waiver instrument like the hospitality `HM-008` one (gate Revision 2), and the code to apply it.
- **Score.** `MM-006` is the whole capital-efficiency pillar (weight: steel 0.15, diversified 0.13, cement and aluminium 0.10). Without it the composite is renormalised over the other five. The engine still reports the pillar as 0 and lists it in `notApplicablePillars`.

## File still to come (1)

`MAT-SERIES-WPI.xlsx`: the **full** monthly index file of the 2011-12 series (all items) from the Office of the Economic Adviser, `eaindustry.nic.in`. Download it by hand, save it exactly as downloaded (no filtering, no re-saving), and note the page and date. If it is a different file type, keep its extension and say so.

## Push

The repository is public, so anything pushed can be downloaded by anyone. The PA accepted this on 2026-12-23 (`W05-D2-REVISION-PUBLIC-REPOSITORY-2026-12-23.md`).

Put the new download in `SourceDir`, then run this in PowerShell at the root of the clone. The push replaces the extract on the branch:

```powershell
git fetch origin
git checkout evidence/materials-intake-raw
git pull --ff-only origin evidence/materials-intake-raw

Set-ExecutionPolicy -Scope Process Bypass
$push = @{
  SourceDir     = 'G:\W05_Filings\MATERIALS\bhavcopy'
  BundleDir     = 'evidence\real-issuer\W11-EV-MATERIALS-INTAKE\raw'
  BranchName    = 'evidence/materials-intake-raw'
  CommitMessage = 'Materials E-06 intake: full WPI file as downloaded (operator-supplied)'
  Files         = 'MAT-SERIES-WPI.xlsx'
}
.\scripts\push-utilities-intake.ps1 @push -WhatIf    # dry run
.\scripts\push-utilities-intake.ps1 @push

git log -1 --oneline                                 # the new commit
git ls-remote origin evidence/materials-intake-raw   # must start with the same id
git checkout main
```

The script prints `Done` even when git rejects the push, so compare the two ids.

## After a push

The agent re-hashes each file from the branch, records it in `materials-intake-worksheet.json` with its git object, and runs:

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
| OD-4 | Reserve life (`MM-006`) **waived**; the waiver is not built yet |
| OD-5 | Second reader **waived** (single-user, local, non-production), for this intake only. One read is recorded as one read |
| OD-6 | Shree Cement volume (`MM-002`) uses India production only |

## Still open

| Question | Needed by |
| :--- | :--- |
| Build the `MM-006` waiver (`OD-4`): the `waivers.ts` entries and the gate instrument | corpus freeze |
| The source page and download date of each file | custody record (`W05` D1) |
| Each issuer's archetype. None was proposed. `v3.0.0` requires one; `producer` multiplies the risk weight by 1.1, the other three leave it alone | scoring |
| Vedanta segments with no Pink Sheet series, such as power. The full WPI file should give electricity, pig iron and ferro alloys; whether that basket is defensible is open (PA record 058) | Vedanta `MM-001` |
| Steel and cement series: item names, codes and base year, to be recorded from the full WPI file | `MM-001` |
| The gate `V-09` audit (at least 20 % of inputs re-derived, 100 % agreement) is not covered by `OD-5`. For utilities you examined the observations yourself | verification record |
