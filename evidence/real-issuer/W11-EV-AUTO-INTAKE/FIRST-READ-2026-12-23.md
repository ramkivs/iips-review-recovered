# Auto `E-06`: first read of the five filings

**Status: first read only, 2026-12-23.** Nothing is scored or frozen. A second read is still required.
Source: branch `evidence/auto-intake-raw`, commit `e02077195fc993089818fa7c7b9646f8ffcf669f`. All five files were
re-hashed from GitHub and match the operator's sizes and SHA-256.

"PDF p." is the page of the file. EBITDA is the repository's formula (`mapping.ts`): profit before tax + finance costs +
depreciation and amortisation. **It includes other income.** Debt includes lease liabilities.

## Findings

1. **`AUTO-MARUTI-FY25.pdf` is the 2025-26 report, not 2024-25.** Its page footers say "Annual Integrated Report 2025-26".
   SHA-256 `b4319a11bf00c1649ad26e40f6d19374a014f29ef6c464eeb747087140299ced`. Treat it as Maruti **FY26**. The FY25 report is still needed.
2. **Hyundai FY24 has all seven fields.** No calculation beyond the standard formulas is needed.
3. **Tata FY23 has all seven fields** under the two rulings of 2026-12-23. Its R&D has to be calculated (below).
4. **SML cannot be used.** Production, capacity and domestic units are not in its FY25 report.
5. **Maruti's capacity conflict is settled.** The accounts give 2,400,000 for both FY25 and FY26.

## Fields read

| Field | Hyundai FY24 | Tata FY23 | Maruti FY26 | SML FY25 |
| :--- | :--- | :--- | :--- | :--- |
| `AU-001` production | 787,500 | 1,435,020 | 2,347,792 | **Missing** |
| `AU-002` capacity use | 787,500 ÷ 824,000 = 95.6% | 1,435,020 ÷ 2,525,400 = 56.8% | 2,347,792 ÷ 2,400,000 = 97.8% | **Missing** |
| `AU-003` revenue growth | 15.8% | 24.5% | 19.9% | 9.2% |
| `AU-004` EBITDA margin | 15.2% | 11.0% | 14.2% | 10.03% |
| `AU-005` market share | 14.6%, printed | 538,518 ÷ 3,757,703 = 14.3%, `DERIVED_SAME_FILING` | **Missing** | **Missing** |
| `AU-006` R&D | 0.08% | 5.6% | 0.4% net, 1.0% gross | 0.94%, printed |
| `AU-008` debt / EBITDA | 0.08 | 3.54 | under 0.01 | 1.35 |

### Sources and inputs

- **Hyundai FY24** (₹ million, consolidated).
  - Annual report: production and capacity "as of March 31, 2024", PDF p. 4; R&D 553.82 (capital 186.32, revenue 367.50), PDF p. 14.
  - Accounts: revenue 698,290.57 (603,075.80), profit before tax 82,398.74, finance costs 1,580.79, depreciation 22,079.31.
    Debt: borrowings 6,227.97 + 1,451.18, leases 557.68 + 95.58.
  - Prospectus: SIAM share chart p. 151 (PDF p. 156), table p. 169 (PDF p. 174), and plant table PDF p. 205.
  - The annual report prints R&D as 0.09% of turnover; the amounts give 0.08%. Both score 40.
  - The EBITDA margin is close to the 15% line. Without other income it would be 13.1% and score 60 instead of 71.6.
- **Tata FY23** (₹ million, consolidated).
  - Form 20-F: capacity p. 88, units p. 56, accounts and notes 14, 16B and 33.
  - Revenue 3,442,205.3 (2,765,766.9), profit before tax 35,201.2, interest 102,392.3, depreciation 240,885.7.
    Debt 1,256,496.6 + leases 84,529.7.
- **Maruti FY26** (₹ million).
  - Note 44 (PDF p. 215): capacity and production, FY26 2,400,000 / 2,347,792 and FY25 2,400,000 / 2,102,808.
    Capacity is certified by management.
  - Consolidated accounts (PDF p. 222): revenue 1,833,160 (1,529,130), profit before tax 191,185, finance costs 2,387,
    depreciation 67,417. Leases 1,025, no borrowings.
  - R&D, note 43, standalone: 17,581 before contract research income of 10,818, 6,763 after. Both score 40.
- **SML FY25** (₹ lakh).
  - Revenue 239,899.28 (219,593.38), profit before tax 16,237.68, finance costs 2,987.90, depreciation 4,835.31.
    Borrowings 6,255.36 + 25,922.61, long-term leases 249.09. R&D 2,253.34, PDF p. 51.

### Tata R&D (`AU-006`)

The filing prints only the expensed part, 3.1% of revenue. The rule also counts capitalised development, so it is calculated:

| Capitalised amount used | FY23 | FY22 |
| :--- | ---: | ---: |
| **Additions to intangibles under development (proposed)** | (106,619.6 + 87,254.4) = **5.6%** | (92,095.0 + 57,488.3) = **5.4%** |
| Same, without allocated central overheads | 5.4% | 5.2% |
| Amount moved to completed development | 5.0% (5.04) | 7.5% |

All score 60. This column may include some intangibles that are not product development, so the second reader must check it.
The 5.9% quoted earlier came from a search extract and is not in this filing.

### Why Maruti's share is missing

The FY26 report prints only a **retail** share, "about 40%" (PDF p. 131). It also gives an industry total rounded to
"around 4.7 million", and domestic units that include vehicles made for other carmakers. None of these meets D9.
For FY24, Hyundai's prospectus prints Maruti's SIAM share as 41.8% (p. 151): see decision 2.

### SML

R&D is found. The report gives sales only (14,221, buses 10,006 and trucks 4,215), with no domestic/export split.
Energy use per vehicle is rounded, so production cannot be worked back from it.
The pages without text (PDF pp. 2, 198–201) were viewed: they are covers and blank note pages.

### Hyundai FY23

Production 727,300, share 14.6% (printed), growth 27.3%, EBITDA margin 14.4%, debt / EBITDA 0.14. Still open:

- **Capacity:** the prospectus gives 770,000 for the year, not a year-end figure. Use is 94.5%, or 88.3% on the later 824,000. Both score 90.
- **R&D:** the expensed part is 328.85 million. The capital part for FY23 is not in these files.

## New plan for the set

Replace SML with **Atul Auto**, a small three-wheeler maker. Its FY21 annual report prints, for each year, vehicles made,
capacity use and an installed capacity of 60,000. These were read online and are not evidence until the files are in.

| Atul Auto | FY18 | FY19 | FY20 |
| :--- | ---: | ---: | ---: |
| Vehicles made | 42,660 | 50,153 | 43,408 |
| Capacity use | 71.1% | 83.6% | 72.35% |
| Domestic units | 39,333 | 44,513 | 40,711 or 41,005 (the report gives both) |
| Domestic three-wheeler industry | to find | to find | 637,065 |

FY19 is just above the 50,000 line and the other two are below it, so Atul alone can cover both sides for `AU-001`. FY21 and FY22 had negative
EBITDA, so the engine refuses them (D7). Still to find: R&D for each year, and the industry total for FY18 and FY19.

| Company | Years | Count | Open point |
| :--- | :--- | ---: | :--- |
| Hyundai | FY23–FY26 | 4 | FY23 capacity and R&D |
| Tata Motors | FY20–FY23 | 4 | FY20–FY22 forms not yet read |
| Atul Auto | FY18–FY20 | 3 | R&D, two industry totals |
| Maruti | FY24–FY26 | up to 3 | Market share |
| **Total** | | **11 to 14** | Floor is 12 |

So at least one Maruti year is needed, or Tata FY18 as a reserve. Tata FY19 had a very large JLR impairment and may have
negative EBITDA; check before downloading it.

**Market share above 20% (`V-09`)** no longer rests on Maruti alone. Under the ruling on Tata's main category, any year in which
Tata sold more commercial than passenger vehicles uses its commercial share, which was over 40% in FY22 and FY23.
FY20 and FY21 are likely to be such years; confirm in the forms.

## Decisions needed

1. **Replace SML with Atul Auto?** *Proposed:* yes.
2. **May Maruti's FY24 share come from Hyundai's prospectus** (41.8%, source SIAM)? D9 says "an issuer filing" without saying
   whose. *Proposed:* yes for FY24 only, with the source named, if Maruti's own FY24 report prints none.
3. **Accept 770,000 as Hyundai's FY23 capacity?** *Proposed:* yes, with a note that it is not dated to the year end. The score is the same on
   either figure.
