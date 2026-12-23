# Auto `E-06`: first read of the filings

**Status: read once and scored for personal use, 2026-12-23. No second read is planned (user decision).** To see the scores, run
`npx tsx scripts/auto-scores.ts` from `iips-platform`. The inputs are in `auto-inputs.json`.
Source: branch `evidence/auto-intake-raw`, commit `4fcd5e27578272eee65a8f19b2c6a64f861d2421`, 16 files. Every file was
re-hashed from GitHub and matches the operator's SHA-256.

**Result: 12 company-years, which is exactly the floor, with no spare.** All have seven fields; Hyundai FY23
rests on decision 1 below. Every field falls on both sides of at least one score threshold (`V-09`).

| Company-year | Made | Capacity use | Growth | EBITDA margin | Market share | R&D | Debt / EBITDA |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hyundai Motor India FY23 | 727,300 | 94.45% | 27.29% | 14.39% | 14.6% | 0.05% | 0.14 |
| Hyundai Motor India FY24 | 787,500 | 95.57% | 15.79% | 15.19% | 14.6% | 0.08% | 0.08 |
| Hyundai Motor India FY25 | 762,900 | 92.58% | -0.91% | 14.2% | 13.92% † | 0.09% | 0.09 |
| Hyundai Motor India FY26 | 769,280 | 77.39% | 2.27% | 13.49% | 12.6% † | 0.1% | 0.11 |
| Maruti Suzuki FY24 | 1,984,579 | 96.81% | 19.8% | 16.12% | 41.72% † | 0.64% | 0.01 |
| Tata Motors FY20 | 980,298 | 40.44% | -13.34% | 6.59% | 42.97% † | 7.71% | 7.3 |
| Tata Motors FY21 | 866,620 | 35.95% | -4.34% | 7.81% | 42.45% † | 5.28% | 7.34 |
| Tata Motors FY22 | 1,089,899 | 43.4% | 11.45% | 9.49% | 12.51% † | 5.41% | 5.58 |
| Tata Motors FY23 | 1,435,020 | 56.82% | 24.46% | 11.0% | 14.33% † | 5.63% | 3.54 |
| Atul Auto FY18 | 42,660 | 71.1% | 16.97% ‡ | 13.19% | 6.19% † | 0.57% | 0.0 |
| Atul Auto FY19 | 50,153 | 83.59% | 19.92% ‡ | 13.25% | 6.35% † | 0.31% | 0.0 |
| Atul Auto FY20 | 43,408 | 72.35% | -6.21% | 11.91% | 6.4% † | 0.71% | 0.01 |

† Calculated from two numbers in one filing (`DERIVED_SAME_FILING`): 100 × domestic units ÷ industry domestic units.

‡ Excise duty left out of both years (decision 2).

EBITDA is the repository formula: profit before tax + finance costs + depreciation. It includes other income. Debt includes leases.
All years use consolidated accounts, except Atul (standalone) and the Maruti R&D amount (standalone, the only one printed).

## Decisions (settled by the PA, 2026-12-23)

1. **Hyundai FY23 R&D is the expensed part only, 0.05%.** The capital part is not printed. Upper-bound check: even if all plant
   and intangible spending that year were R&D, the figure would be 3.8%, still under the 5% line, so the score cannot change.
2. **Atul revenue growth leaves out excise duty,** so all years are on the same basis: 17.0% (FY18) and 19.9% (FY19). As filed,
   the figures were 7.0% and 17.1%. This applies to growth only. Leaving excise out of FY18 revenue would also move the EBITDA
   margin from 13.2% to 13.5% and R&D from 0.57% to 0.58%; neither score changes.
3. **Maruti FY24 capacity is 2,050,000,** giving 96.8% use (scores 90): 1,300,000 in the accounts plus 750,000 for the Gujarat plant,
   the basis used for FY25 and FY26. **Disclosed and not used:** the same report (PDF p. 8) says overall capability is
   "about 2.35 million", which would give 84.5% (scores 75).

## Close calls worth knowing

- **Tata R&D** is calculated: expensed R&D + additions to intangibles under development. The filing prints only the expensed
  part (3.1% in FY23). The additions may include items that are not product development.
- **Tata FY21 R&D is close to the 5% line:** 5.28%, or 4.95% without allocated central overheads.
- **Hyundai FY24 EBITDA margin is close to the 15% line:** 15.2%, or 13.1% without other income.
- **Atul FY19 production is close to the 50,000 line:** 50,153.

## Not used

- **Maruti FY25 and FY26:** no usable market share. The reports give a retail share and a rounded industry total.
  The other fields are available if this changes.
- **SML FY25:** no production, capacity or domestic units. Atul Auto replaces it.

## Inputs and pages

Pages are PDF pages for `.pdf` files and printed pages for the Tata forms. Brackets mean a loss. A check confirmed that each printed
number appears on the page cited; it is not a second read.

### Hyundai Motor India FY23 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 727,300 | `AUTO-HYUNDAI-RHP-2024.pdf` 205 |
| Capacity | 770,000 | `AUTO-HYUNDAI-RHP-2024.pdf` 205 |
| Revenue | 603,075.80 | `AUTO-HYUNDAI-RHP-2024.pdf` 99 |
| Prior-year revenue | 473,784.32 | `AUTO-HYUNDAI-RHP-2024.pdf` 99 |
| Profit before tax | 63,455.75 | `AUTO-HYUNDAI-RHP-2024.pdf` 99 |
| Finance costs | 1,424.01 | `AUTO-HYUNDAI-RHP-2024.pdf` 99 |
| Depreciation | 21,898.66 | `AUTO-HYUNDAI-RHP-2024.pdf` 99 |
| Debt and leases | 7,065.66 + 4,520.34 + 267.23 + 40.24 | `AUTO-HYUNDAI-RHP-2024.pdf` 98 |
| Market share | 14.6 | `AUTO-HYUNDAI-RHP-2024.pdf` 156 |
| R&D | 328.54 + 0.31 | `AUTO-HYUNDAI-RHP-2024.pdf` 304 |

- Capacity is the figure for the year, not dated to 31 March 2023 (accepted by the PA, 2026-12-23).
- R&D is the expensed part only; the capitalised part is not printed. It cannot matter: expensed R&D plus every rupee paid for fixed and intangible assets that year (22,609.82, PDF p. 338) is 3.8% of revenue, still under the 5% line.

### Hyundai Motor India FY24 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 7,87,500 | `AUTO-HYUNDAI-FY24.pdf` 4 |
| Capacity | 824,000 | `AUTO-HYUNDAI-FY24.pdf` 4 |
| Revenue | 698,290.57 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Prior-year revenue | 603,075.80 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Profit before tax | 82,398.74 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Finance costs | 1,580.79 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Depreciation | 22,079.31 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Debt and leases | 6,227.97 + 1,451.18 + 557.68 + 95.58 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Market share | 14.6 | `AUTO-HYUNDAI-RHP-2024.pdf` 156 |
| R&D | 553.82 | `AUTO-HYUNDAI-FY24.pdf` 14 |

- Market share is printed in the prospectus of the same company.

### Hyundai Motor India FY25 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 762,900 | `AUTO-HYUNDAI-FY25.pdf` 19 |
| Capacity | 824,000 | `AUTO-HYUNDAI-FY25.pdf` 33 |
| Revenue | 691,928.88 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Prior-year revenue | 698,290.57 | `AUTO-HYUNDAI-FY24.pdf` 51 |
| Profit before tax | 75,913.49 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Finance costs | 1,272.00 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Depreciation | 21,052.58 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Debt and leases | 5,359.88 + 2,558.37 + 474.38 + 109.67 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Market share | 598,666 ÷ 43,01,848 | `AUTO-HYUNDAI-FY26.pdf` 78, `AUTO-HYUNDAI-FY26.pdf` 76 |
| R&D | 624.34 | `AUTO-HYUNDAI-FY25.pdf` 74 |

- Market share uses the FY25 columns of the FY26 report, which prints both numbers in full.

### Hyundai Motor India FY26 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 7,69,280 | `AUTO-HYUNDAI-FY26.pdf` 59 |
| Capacity | 9,94,000 | `AUTO-HYUNDAI-FY26.pdf` 82 |
| Revenue | 707,633.34 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Prior-year revenue | 691,928.88 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Profit before tax | 72,430.57 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Finance costs | 1,064.68 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Depreciation | 21,979.96 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Debt and leases | 4,549.65 + 5,415.39 + 796.33 + 214.25 | `AUTO-HYUNDAI-FY26.pdf` 158 |
| Market share | 584,906 ÷ 46,43,439 | `AUTO-HYUNDAI-FY26.pdf` 78, `AUTO-HYUNDAI-FY26.pdf` 76 |
| R&D | 678.90 | `AUTO-HYUNDAI-FY26.pdf` 73 |

- Year-end capacity includes the Pune plant, which ran for only part of the year. On the Chennai plant alone use would be higher.

### Maruti Suzuki FY24 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 1,984,579 | `AUTO-MARUTI-FY26.pdf` 136 |
| Capacity | 1,300,000 + 0.75 million | `AUTO-MARUTI-FY24.pdf` 187, `AUTO-MARUTI-FY24.pdf` 8 |
| Revenue | 1,418,582 | `AUTO-MARUTI-FY24.pdf` 194 |
| Prior-year revenue | 1,184,099 | `AUTO-MARUTI-FY24.pdf` 194 |
| Profit before tax | 174,245 | `AUTO-MARUTI-FY24.pdf` 194 |
| Finance costs | 1,936 | `AUTO-MARUTI-FY24.pdf` 194 |
| Depreciation | 52,558 | `AUTO-MARUTI-FY24.pdf` 194 |
| Debt and leases | 331 + 677 + 178 | `AUTO-MARUTI-FY24.pdf` 194 |
| Market share | 1,759,881 ÷ 42,18,746 | `AUTO-MARUTI-FY24.pdf` 114, `AUTO-MARUTI-FY24.pdf` 113 |
| R&D | 9,135 | `AUTO-MARUTI-FY24.pdf` 186 |

- Capacity is note 46 (Haryana plants) plus the Gujarat subsidiary, the same basis the PA accepted for FY25 and FY26. Page 8 also says "about 2.35 million" overall; on that figure use would be 84.5% and score 75 instead of 90. The Haryana plants alone give 89.1% (1,158,897 on 1,300,000).
- Hyundai prospectus prints 41.8% for the same year, which agrees.
- R&D is net of 2,555 contract research income; before it, 0.82%. Both score 40.

### Tata Motors FY20 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 424,453 + 521,289 + 5,662 + 28,894 | `AUTO-TATAMOTORS-FY20.htm` 77 |
| Capacity | 1,454,900 + 848,000 + 21,200 + 100,000 | `AUTO-TATAMOTORS-FY20.htm` 77 |
| Revenue | 2,594,251.2 | `AUTO-TATAMOTORS-FY20.htm` F-11 |
| Prior-year revenue | 2,993,662.4 | `AUTO-TATAMOTORS-FY20.htm` F-11 |
| Profit before tax | (109,339.6) | `AUTO-TATAMOTORS-FY20.htm` F-11 |
| Finance costs | 72,553.1 | `AUTO-TATAMOTORS-FY20.htm` F-11 |
| Depreciation | 207,632.1 | `AUTO-TATAMOTORS-FY20.htm` F-11 |
| Debt and leases | 1,187,997 + 59,771.2 | `AUTO-TATAMOTORS-FY20.htm` F-108, `AUTO-TATAMOTORS-FY20.htm` F-44 |
| Market share | 312,267 ÷ 726,762 | `AUTO-TATAMOTORS-FY20.htm` 48 |
| R&D | 41,884.9 + 158,030.8 | `AUTO-TATAMOTORS-FY20.htm` F-71, `AUTO-TATAMOTORS-FY20.htm` F-48 |

- Commercial vehicles are the main category: 312,267 against 131,796 passenger.
- Capacity includes the China joint venture; the filing does not say whether production does (accepted by the PA for FY23, same table layout every year).

### Tata Motors FY21 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 427,200 + 402,420 + 5,688 + 31,312 | `AUTO-TATAMOTORS-FY21.htm` 71 |
| Capacity | 1,450,700 + 839,000 + 21,200 + 100,000 | `AUTO-TATAMOTORS-FY21.htm` 71 |
| Revenue | 2,481,631.4 | `AUTO-TATAMOTORS-FY21.htm` F-12 |
| Prior-year revenue | 2,594,251.2 | `AUTO-TATAMOTORS-FY21.htm` F-12 |
| Profit before tax | (116,727.3) | `AUTO-TATAMOTORS-FY21.htm` F-12 |
| Finance costs | 80,840.5 | `AUTO-TATAMOTORS-FY21.htm` F-12 |
| Depreciation | 229,638.1 | `AUTO-TATAMOTORS-FY21.htm` F-12 |
| Debt and leases | 1,358,937 + 62,260.6 | `AUTO-TATAMOTORS-FY21.htm` F-110, `AUTO-TATAMOTORS-FY21.htm` F-47 |
| Market share | 241,668 ÷ 569,307 | `AUTO-TATAMOTORS-FY21.htm` 45 |
| R&D | 52,266.2 + 78,662.6 | `AUTO-TATAMOTORS-FY21.htm` F-72, `AUTO-TATAMOTORS-FY21.htm` F-49 |

- Commercial vehicles are the main category: 241,668 against 222,074 passenger.
- R&D is close to the 5% line. Without 8,061.2 of allocated central overheads it is 4.95% and scores 40 instead of 60.
- Capacity includes the China joint venture; the filing does not say whether production does (accepted by the PA for FY23, same table layout every year).

### Tata Motors FY22 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 619,497 + 333,581 + 10,840 + 125,981 | `AUTO-TATAMOTORS-FY22.htm` 86 |
| Capacity | 1,502,000 + 797,000 + 12,185 + 200,000 | `AUTO-TATAMOTORS-FY22.htm` 86 |
| Revenue | 2,765,766.9 | `AUTO-TATAMOTORS-FY22.htm` F-10 |
| Prior-year revenue | 2,481,631.4 | `AUTO-TATAMOTORS-FY22.htm` F-10 |
| Profit before tax | (70,167.3) | `AUTO-TATAMOTORS-FY22.htm` F-10 |
| Finance costs | 93,263.1 | `AUTO-TATAMOTORS-FY22.htm` F-10 |
| Depreciation | 239,317.1 | `AUTO-TATAMOTORS-FY22.htm` F-10 |
| Debt and leases | 1,396,662.2 + 67,719.8 | `AUTO-TATAMOTORS-FY22.htm` F-100, `AUTO-TATAMOTORS-FY22.htm` F-31 |
| Market share | 370,354 ÷ 2,960,047 | `AUTO-TATAMOTORS-FY22.htm` 53 |
| R&D | 92,095.0 + 57,488.3 | `AUTO-TATAMOTORS-FY22.htm` F-61, `AUTO-TATAMOTORS-FY22.htm` 35 |

- Passenger vehicles are the main category: 370,354 against 322,682 commercial.
- Capacity includes the China joint venture; the filing does not say whether production does (accepted by the PA for FY23, same table layout every year).

### Tata Motors FY23 (INR million)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 408,018 + 386,506 + 453,800 + 10,648 + 176,048 | `AUTO-TATAMOTORS-FY23.htm` 88 |
| Capacity | 1,016,000 + 469,200 + 828,000 + 12,200 + 200,000 | `AUTO-TATAMOTORS-FY23.htm` 88 |
| Revenue | 3,442,205.3 | `AUTO-TATAMOTORS-FY23.htm` 10 |
| Prior-year revenue | 2,765,766.9 | `AUTO-TATAMOTORS-FY23.htm` 10 |
| Profit before tax | 35,201.2 | `AUTO-TATAMOTORS-FY23.htm` 10 |
| Finance costs | 102,392.3 | `AUTO-TATAMOTORS-FY23.htm` 10 |
| Depreciation | 240,885.7 | `AUTO-TATAMOTORS-FY23.htm` 10 |
| Debt and leases | 1,256,496.6 + 84,529.7 | `AUTO-TATAMOTORS-FY23.htm` F-103, `AUTO-TATAMOTORS-FY23.htm` F-98 |
| Market share | 538,518 ÷ 3,757,703 | `AUTO-TATAMOTORS-FY23.htm` 56 |
| R&D | 106,619.6 + 87,254.4 | `AUTO-TATAMOTORS-FY23.htm` F-7, `AUTO-TATAMOTORS-FY23.htm` 35 |

- Passenger vehicles are the main category: 538,518 against 392,911 commercial.
- Capacity includes the China joint venture; the filing does not say whether production does (accepted by the PA for FY23, same table layout every year).

### Atul Auto FY18 (INR lakh)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 42660 | `AUTO-ATUL-FY18.pdf` 17 |
| Capacity | 60,000 | `AUTO-ATUL-FY18.pdf` 17 |
| Revenue | 56,933.27 | `AUTO-ATUL-FY18.pdf` 86 |
| Prior-year revenue | 53,191.43 | `AUTO-ATUL-FY18.pdf` 86 |
| Profit before tax | 6,943.15 | `AUTO-ATUL-FY18.pdf` 86 |
| Finance costs | 42.16 | `AUTO-ATUL-FY18.pdf` 86 |
| Depreciation | 526.21 | `AUTO-ATUL-FY18.pdf` 86 |
| Debt and leases | nil | `AUTO-ATUL-FY18.pdf` 46 |
| Market share | 39333 ÷ 635698 | `AUTO-ATUL-FY18.pdf` 33 |
| R&D | 322.21 | `AUTO-ATUL-FY18.pdf` 109 |

- Revenue above is as filed and includes excise duty until June 2017: 1,335.38 (FY18) and 5,658.75 (FY17), PDF p. 86. Growth leaves it out:
  55,597.89 against 47,532.68 = 16.97%, scoring 60. As filed it is 7.03%, scoring 40.
- R&D is the figure in the accounts, repeated in the FY19 report. The directors report says 583.37 (1.02%, PDF p. 66). Both score 40.

### Atul Auto FY19 (INR lakh)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 50,153 | `AUTO-ATUL-FY19.pdf` 21 |
| Capacity | 60,000 | `AUTO-ATUL-FY19.pdf` 21 |
| Revenue | 66,675.70 | `AUTO-ATUL-FY19.pdf` 83 |
| Prior-year revenue | 56,933.27 | `AUTO-ATUL-FY19.pdf` 83 |
| Profit before tax | 8,195.33 | `AUTO-ATUL-FY19.pdf` 83 |
| Finance costs | 86.49 | `AUTO-ATUL-FY19.pdf` 83 |
| Depreciation | 553.52 | `AUTO-ATUL-FY19.pdf` 83 |
| Debt and leases | nil | `AUTO-ATUL-FY19.pdf` 44 |
| Market share | 44,513 ÷ 701011 | `AUTO-ATUL-FY19.pdf` 32 |
| R&D | 209.37 | `AUTO-ATUL-FY19.pdf` 62 |

- Growth leaves out FY18 excise duty of 1,335.38 (PDF p. 83): 66,675.70 against 55,597.89 = 19.92%, scoring 71.6. As filed it is 17.11%, scoring 60.

### Atul Auto FY20 (INR lakh)

| Input | As printed | File, page |
| :--- | :--- | :--- |
| Made | 43,408 | `AUTO-ATUL-FY20.pdf` 19 |
| Capacity | 60,000 | `AUTO-ATUL-FY20.pdf` 19 |
| Revenue | 62,534 | `AUTO-ATUL-FY20.pdf` 84 |
| Prior-year revenue | 66,676 | `AUTO-ATUL-FY20.pdf` 84 |
| Profit before tax | 6,703 | `AUTO-ATUL-FY20.pdf` 84 |
| Finance costs | 103 | `AUTO-ATUL-FY20.pdf` 84 |
| Depreciation | 640 | `AUTO-ATUL-FY20.pdf` 84 |
| Debt and leases | 32 + 42 | `AUTO-ATUL-FY20.pdf` 82, `AUTO-ATUL-FY20.pdf` 83 |
| Market share | 40,711 ÷ 6,36,569 | `AUTO-ATUL-FY20.pdf` 26 |
| R&D | 444.21 | `AUTO-ATUL-FY20.pdf` 58 |

- Domestic units also appear as 41,005 (PDF p. 18). The share is 6.4% either way.

## Second read (2026-12-23)

Every printed figure behind the 12 rows was looked up again in the filings, by page or by whole-file search, and all agree.
Every ratio was then recalculated from those figures. It was done by the same agent as the first read, and it confirmed values
at known pages; it was not a blind second reading. The inputs are in `auto-observations.json` and the frozen set is
`docs/integration/artifacts/w11-de-2026-12-04/auto-e06-frozen-dataset.json`.
