# Materials (`IES-020`) `E-06` filing intake

**Status: verified with limitations (tracker §16.662).** Frozen and entered at `E-06` (§16.660). 17 company-years are built from 22 files in custody: 17 annual reports (read once), three price files, the Pink Sheet and the WPI series. `materials-intake-spec.json` holds the rules and the rulings (§16.652, §16.656, §16.658–§16.660).

## Verification (2026-12-23)

Record: `docs/integration/artifacts/w11-de-2026-12-04/verification-record-materials-2026-12-23.json`. The registry shows `sector.materials` `v3.0.0` as `VERIFIED`, with limitations. Live qualification and routing stay off, and nothing is CERTIFIED.

**Every input except reserve life (`MM-006`) is required** (PA ruling 2026-12-23; `W11-EW` §7; tracker §16.661). A `diversified` issuer declares `MM-002` `NOT_APPLICABLE` instead of giving a volume. Before this change a missing input was skipped and its weight shared out, so leaving out a weak figure raised the score, by up to 9.4 points on these records. The 17 frozen scores did not change: each already used every figure the reports give.

Limitations:

- Reserve life is optional, and none of these records has it. Supplying it could move a score by up to 5.8 points (Vedanta FY25: 84.5 Strong Buy to 78.7 Buy).
- The same agent read the figures and checked them again. There has been no independent check.
- Exceptional items are included (up to 7.7 points).
- The price series are stand-ins for each company's own prices (`OD-1`, `OD-7`–`OD-9`).
- Shree Cement volume is India only (`OD-6`), Vedanta's FY24 share count is rounded to the crore, and March 2026 WPI may still be provisional.
- Every record is `integrated` (`OD-10`), so the `producer` risk weighting was not observed on real filings.
- The engine takes the sub-segment and archetype as stated. Another label can give a higher score, by up to 4.4 points on these records.

## Frozen dataset

`docs/integration/artifacts/w11-de-2026-12-04/materials-e06-frozen-dataset.json`. Every issuer is scored as `integrated` (`OD-10`), without capital efficiency (`OD-4`).

| Issuer | FY24 | FY25 | FY26 |
| :--- | :--- | :--- | :--- |
| Tata Steel | 53.2 Hold | 61.6 Accumulate | 70.6 Buy |
| SAIL | 68.6 Accumulate | 63.9 Accumulate | 67.5 Accumulate |
| UltraTech | 81.8 Strong Buy | 71.4 Buy | 71.4 Buy |
| Shree Cement | 81.0 Strong Buy | 67.8 Accumulate | 72.8 Buy |
| National Aluminium | 75.3 Buy | 84.1 Strong Buy | 83.6 Strong Buy |
| Vedanta | 82.4 Strong Buy | 84.5 Strong Buy | |

**Exceptional items are included**, because EBIT and EBITDA start from reported profit before tax. Without them only two scores change, and both change verdict: Tata Steel FY24 becomes 60.9 (Accumulate) and SAIL FY24 72.2 (Buy). No ruling has been made. `materials-exceptional-items.json` holds the printed items, and each record carries the figure without them.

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

`materials-extraction.json` holds one read per report (`OD-5`), with PDF page numbers. `materials-price-reads.json` holds the closing prices read from the three price files. Choices worth checking, most also noted beside the value:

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

The PA waived it on 2026-12-23 for twelve months, to 2027-12-23.

- **`E-06` gate.** A materials set declares `waivedBandFamilies: ['MM-006']` and its `sealedAt` date, and needs the other six band families (`MATERIALS_MM006_WAIVER` in `iips-platform/scripts/lib/w11deGate.ts`).
- **Score.** `MM-006` is the whole capital-efficiency pillar (weight: steel 0.15, diversified 0.13, cement and aluminium 0.10). Without it the composite is renormalised over the other five. The scorer reports the pillar as 0 and lists it in `notApplicablePillars`; the 3.0 API returns it as `null` and lists it in `omittedPillars`.
- No `waivers.ts` entry is needed: `v3.0.0` has no qualification profile, so nothing would read one.

## Check

```
cd iips-platform
npx tsx scripts/w11-ev-materials-intake-check.ts
npx tsx scripts/w11-ev-materials-mm001.ts
npx tsx scripts/w11-ev-materials-corpus.ts
npx tsx scripts/w11-ev-materials-probes.ts
cd ..
python3 iips-platform/scripts/w11-ev-materials-second-read.py
```

In a clone without the evidence branch, run `git fetch origin evidence/materials-intake-raw` first.

The first covers custody, the reads and the count floors. The second re-derives `MM-001` from the recorded series values. It does not re-read the two spreadsheets, because the platform has no spreadsheet reader: they were read with `openpyxl` and `xlrd`, the Pink Sheet values were matched against the file's raw XML, and the steel and cement groups against the earlier extract.

The third rebuilds the frozen dataset and checks that each band family is exercised on both sides of a threshold. The gate test fails if the rebuild differs from the committed file.

The fourth runs the engine checks behind the verification record. The fifth is the second read; it needs `pypdf`, `xlrd` and `openpyxl`.

## Audit of the read

The agent re-checked its own read, so this is not an independent audit. Every printed figure (285) was looked up again on its cited page, next to its label, and all 100 inputs were rebuilt from the pinned files by code shared with neither the engine nor the derivation (`materials-second-read-2026-12-23.json` under `docs/integration/artifacts/w11-ev-materials-e06-2026-12-23/`). The script stops at the first disagreement, so its 100 % means the run finished. It checks each value and its label, not which column the value is in, except for Vedanta's revenue lines. It reads only the pages the first read cited, so it could also miss a wrong choice of page.

An earlier spot check of six records found one wrong page citation, since corrected (National Aluminium FY25 preference capital, p251 to p252).

## PA rulings (2026-12-23)

| ID | Ruling |
| :--- | :--- |
| OD-1 | `MM-001` is the share of the 60 monthly values ending at period end that are at or below the fiscal-year average; revenue-weighted for diversified |
| OD-2 | Issuers, subsegments and years as listed; no Hindalco for now |
| OD-3 | No exact reserve-life year count, or wording such as "25+ years": `MISSING` |
| OD-4 | Reserve life (`MM-006`) **waived** to 2027-12-23 |
| OD-5 | Second reader **waived** (single-user, local, non-production), for this intake only. One read is recorded as one read |
| OD-6 | Shree Cement volume (`MM-002`) uses India production only |
| OD-7 | Steel series: the WPI long and flat mild-steel groups together, by their index weights |
| OD-8 | Cement series: the WPI cement, lime and plaster group |
| OD-9 | Vedanta basket: every priced revenue line except power |
| OD-10 | Archetype `integrated` for all six issuers |

## Still open

| Question | Where it stands |
| :--- | :--- |
| Whether exceptional items belong in EBIT and EBITDA. Two verdicts depend on it | carried as a limitation of the verification |
