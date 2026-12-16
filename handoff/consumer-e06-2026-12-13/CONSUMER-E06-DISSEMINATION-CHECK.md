# Consumer E-06 — dissemination source check

**Result: E-06 NOT ENTERED; no frozen dataset.** The pre-write guard was run and exited 1. A functional freeze/state writer is not implemented.

For the 14 pinned annual-report PDFs below, the three dates shown are **issuer-dated letters embedded in the exact pinned PDF**. They identify the enclosed report and are addressed to BSE/NSE. They are not independently obtained exchange receipt timestamps. Other rows are **not verified by this exact-PDF check**, not a claim that the reports were late. Additional lookback and supplemental source timing also remains to be verified.

| Record | Period end | PDF SHA-256 prefix | Dated embedded letter | Citation |
|---|---|---|---|---|
| HINDUSTAN_UNILEVER | 2025-03-31 | `2f8288b1afc9` | Not established | No exact-PDF dated letter established |
| HINDUSTAN_UNILEVER | 2026-03-31 | `98219f80b284` | Not established | No exact-PDF dated letter established |
| DABUR | 2025-03-31 | `3767d5d09cc9` | Not established | No exact-PDF dated letter established |
| DABUR | 2026-03-31 | `e2677edfd9cc` | Not established | No exact-PDF dated letter established |
| ASIAN_PAINTS | 2025-03-31 | `471b651edb68` | Not established | No exact-PDF dated letter established |
| ASIAN_PAINTS | 2026-03-31 | `7942f47f1984` | Not established | No exact-PDF dated letter established |
| NESTLE_INDIA | 2025-03-31 | `b49092b9f95b` | Not established | No exact-PDF dated letter established |
| NESTLE_INDIA | 2026-03-31 | `07b4c191fe12` | 2026-06-05 | Pinned PDF p1, issuer exchange letter |
| BRITANNIA | 2025-03-31 | `7beb4f068f51` | Not established | No exact-PDF dated letter established |
| BRITANNIA | 2026-03-31 | `5af1b6c1b651` | Not established | No exact-PDF dated letter established |
| MARICO | 2025-03-31 | `c2ef1ec3e5e3` | 2025-07-24 | Pinned PDF p1, issuer exchange letter |
| MARICO | 2026-03-31 | `7ea5e097b415` | Not established | No exact-PDF dated letter established |
| AVENUE_SUPERMARTS | 2025-03-31 | `f5badec34558` | 2025-07-19 | Pinned PDF p1, issuer exchange letter |
| JUBILANT_FOODWORKS | 2025-03-31 | `35a92f90cd4c` | Not established | No exact-PDF dated letter established |

Full source paths, hashes, tested text patterns, page and qualifications are in `consumer-e06-dissemination-check.json`. In particular, HUL FY25’s May 29 report filing is corroborated by issuer/BSE sources and was admitted by the determination, but its identity to the pinned PDF was not proved here. The September-named Britannia FY26 file is not backdated to the July submission.

## Related publication leads (not exact-byte identity evidence)

- HUL FY25: [29 May 2025 issuer notice hosted by BSE](https://www.bseindia.com/xml-data/corpfiling/AttachHis/b369ac35-afc1-4ef8-a2c6-4a378736ccab.pdf) refers to the FY25 integrated report submitted that day.
- HUL FY26: [2 June 2026 BSE notice](https://www.bseindia.com/xml-data/corpfiling/AttachHis/edb4d7fc-ed70-4720-bad4-df0b4931e267.pdf) refers to report submission that day.
- Asian Paints FY25: [3 June 2025 shareholder letter](https://nsearchives.nseindia.com/corporate/ASIANPAINT_04062025002115_SEIntimationLettertoshareholderssigned.pdf); FY26: [12 June 2026 issuer shareholder letter](https://www.bseindia.com/xml-data/corpfiling/AttachLive/6e951909-ff5f-44eb-89ff-c921d7f6b5eb.pdf).
- Dabur FY26: [7 July 2026 BSE letter](https://www.bseindia.com/xml-data/corpfiling/AttachHis/77e7703f-33fc-4c65-ac3d-31586eebae8d.pdf) refers to the 6 July submission.
- Britannia FY25: [19 July 2025 BSE submission](https://www.bseindia.com/xml-data/corpfiling/attachhis/d6968b15-621d-4d61-84db-0e389944d390.pdf); FY26: [16 July 2026 BSE submission](https://www.bseindia.com/xml-data/corpfiling/AttachHis/d92eccd5-0a82-4722-a751-da1d0998a0b8.pdf). The latter is not proven identical to the pinned NSE September-named PDF.
- Jubilant FY25: [1 August 2025 BSE letter](https://www.bseindia.com/xml-data/corpfiling/AttachHis/86fbb5fe-6849-47a0-9848-d73c92e0e513.pdf) gives report access information. Marico FY26: [9 July 2026 BSE letter](https://www.bseindia.com/xml-data/corpfiling/AttachHis/da4ad099-3955-45d5-bd18-41e561dec9a0.pdf).

These retrieved leads were not archived and hash-compared to the exact candidate PDFs, so they are not counted as 14 completed checks. Report-signing dates are not silently treated as publication.

## Verification

- 46 focused Python tests, 9 targeted Consumer TypeScript tests, and platform typecheck passed.
- Determination `CONSUMER-E06-ADM-2026-12-16` and its qualified admissions are retained; no additional approval is requested.
- The existing closure/provenance/43-metric ledger were not changed; no verification-state or Hospitality files were written.
- `consumer-e06-dissemination-check.json` SHA-256: `5cd9f203d3a78dbbe07478b5b37dee6774f90952dfd6dbaf18810986d7fc4fcf`.
- `consumer-e06-post-determination-freeze-attempt.json` SHA-256: `493bf97c075b7adb15c425e11926e05b71778cbb0ccaf029508a017a8b7032cd`.
