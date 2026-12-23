# Materials (`IES-020`) `E-06` filing intake

**Status: all 22 files are in custody: the 17 annual reports (read once), the three price files, the Pink Sheet and the WPI series (tracker §16.654). `MM-001` is derived for all 17 company-years (§16.655). Reserve life is waived (`OD-4`), but the waiver is not built yet (§16.653).** Nothing is scored or frozen. `materials-intake-spec.json` holds the rules and the rulings (§16.649, §16.653, §16.655).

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

The files are on the branch `evidence/materials-intake-raw`, not in this folder. **Keep that branch:** the check reads and re-hashes them from it. The repository is public, so anyone can download them; the PA accepted this on 2026-12-23 (`W05-D2-REVISION-PUBLIC-REPOSITORY-2026-12-23.md`).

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
| `MAT-SERIES-WPI.xls` | | `3265D404B82F5911` | `bbb40221` |

The hashes were computed from the pushed copies. Fifteen match the operator's SHA-256 and byte counts in `materials-operator-manifest.json`. The manifest has no hash for the FY26 files of Tata Steel and National Aluminium (it lists a saved HTML page for one and a failed download for the other). Those two match the byte counts and the first 16 SHA-256 characters that the push script printed from the operator's folder for commit `98a23e8f`. `MAT-VEDL-FY24.pdf` holds the financial statements only. The manifest does not cover the price and series files.

**Download method and source (`W05` D1).** D1 requires download by hand, with the source and date recorded. The manifest says "Manually downloaded" for `MAT-TATASTEEL-FY25`, `MAT-NATIONALUM-FY24` and `MAT-NATIONALUM-FY25`. On 2026-12-23 the operator stated that the reports, price files and Pink Sheet were all downloaded by hand, in a browser, from the exchange, company or publisher page; the worksheet records `acquisitionMethod: MANUAL_PERSONAL_LOCAL` for those 21 files. The WPI file was pushed afterwards; the operator stated separately that it was saved by hand in a browser from `eaindustry.nic.in`, and it is recorded the same way. No exact source page or download date is recorded for any file.

## Price and series files

- **Prices.** The NSE capital-market bhavcopies of 28 March 2024, 28 March 2025 and 30 March 2026. Each has all six issuers in series `EQ`, and the ISINs match the reports wherever one prints it.
- **Pink Sheet.** Updated 2 December 2026. April 2019 to March 2026 is complete for aluminium, iron ore, coal, crude oil, natural gas, copper, lead, tin, nickel, zinc, gold, platinum and silver. It has a hidden "Mismatch Details" tab comparing a "current" and an "uploaded" copy of the data. The file was last saved by a World Bank analyst who co-writes the Bank's Pink Sheet blog, so it is taken as published. Licensed CC BY 4.0; source: World Bank, Commodity Price Data (The Pink Sheet).
- **WPI.** `MAT-SERIES-WPI.xls` is the Office of the Economic Adviser's monthly index, 2011-12 series: 869 item and group rows, April 2012 to April 2026, no blank cells. It is an Excel workbook authored `nic` and last saved on 15 July 2026. April 2019 to March 2026 is complete.
  - The base year is not printed in the file. The publisher offers its 2011-12 index from April 2012, and February 2026 All Commodities (158.4) matches its April 2026 press release.
  - The 2022-23 series that replaced it starts in April 2023, so it cannot cover the window.
  - March 2026 may still be provisional: the publisher marks its latest two months so, and the file stops at April 2026. Only the FY26 steel and cement values use it, and a revision of up to 10 % either way would leave both in the same band.
  - No licence is printed in the file, and no terms page was found on `eaindustry.nic.in`.
  - The earlier extract, `MAT-SERIES-WPI.xlsx` (`dac2accb`), stays on the branch unused. All 3,444 of its values match this file.

## `MM-001` (commodity price trend): derived

For each fiscal year, the share of the 60 monthly prices ending in March that are at or below that April–March average (`OD-1`). `materials-series-reads.json` holds the monthly values and their cells; `materials-mm001.json` holds the results, with the Vedanta basket line by line. It is an input to scoring, not a score.

| Issuer | Series | FY24 | FY25 | FY26 |
| :--- | :--- | ---: | ---: | ---: |
| Tata Steel, SAIL | WPI mild steel, long and flat (`OD-7`) | 55.00 | 33.33 | 16.67 |
| UltraTech, Shree Cement | WPI cement, lime and plaster (`OD-8`) | 76.67 | 53.33 | 45.00 |
| National Aluminium | Pink Sheet aluminium | 55.00 | 70.00 | 78.33 |
| Vedanta | Revenue-weighted basket (`OD-9`) | 54.95 | 61.60 | |

- The value measures the commodity, not the company, so issuers in one subsegment share it.
- Vedanta's basket covers 93.1 % (FY24) and 92.4 % (FY25) of the product table, rescaled to 100 %. Power, Others and metallurgical coke are left out.
- The oil and gas series are the agent's choice under `OD-9`: Brent because the reports price Rajasthan crude off it, Japan LNG because it is the Asian hub they name. The Pink Sheet's average crude, its gas index, or US or European gas would move a Vedanta value by 0.6 points at most.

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

## Check

```
cd iips-platform
npx tsx scripts/w11-ev-materials-intake-check.ts
npx tsx scripts/w11-ev-materials-mm001.ts
```

In a clone without the evidence branch, run `git fetch origin evidence/materials-intake-raw` first.

The first covers custody, the reads and the count floors. It does not check band-family coverage (`V-09`); that belongs to the corpus step, which is not written yet. The second re-derives `MM-001` from the recorded series values. It does not re-read the two spreadsheets, because the platform has no spreadsheet reader: they were read with `openpyxl` and `xlrd`, the Pink Sheet values were matched against the file's raw XML, and the steel and cement groups against the earlier extract.

## PA rulings (2026-12-23)

| ID | Ruling |
| :--- | :--- |
| OD-1 | `MM-001` is the share of the 60 monthly values ending at period end that are at or below the fiscal-year average; revenue-weighted for diversified |
| OD-2 | Issuers, subsegments and years as listed; no Hindalco for now |
| OD-3 | No exact reserve-life year count, or wording such as "25+ years": `MISSING` |
| OD-4 | Reserve life (`MM-006`) **waived**; the waiver is not built yet |
| OD-5 | Second reader **waived** (single-user, local, non-production), for this intake only. One read is recorded as one read |
| OD-6 | Shree Cement volume (`MM-002`) uses India production only |
| OD-7 | Steel series: the WPI long and flat mild-steel groups together, by their index weights |
| OD-8 | Cement series: the WPI cement, lime and plaster group |
| OD-9 | Vedanta basket: every priced revenue line except power |

## Still open

| Question | Needed by |
| :--- | :--- |
| Build the `MM-006` waiver (`OD-4`): the `waivers.ts` entries and the gate instrument | corpus freeze |
| The source page and download date of each file | custody record (`W05` D1) |
| Each issuer's archetype. None was proposed. `v3.0.0` requires one; `producer` multiplies the risk weight by 1.1, the other three leave it alone | scoring |
| The gate `V-09` audit (at least 20 % of inputs re-derived, 100 % agreement) is not covered by `OD-5`. For utilities you examined the observations yourself | verification record |
