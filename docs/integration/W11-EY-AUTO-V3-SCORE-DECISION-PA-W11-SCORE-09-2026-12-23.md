# W11-EY — Auto `v3.0.0` Score Decision and `G-3.Auto` Grant

**Decision ID:** `PA-W11-SCORE-09`
**Authority Action ID:** `IRR-W11-AUTO-V3-SCORES-2026-12-23`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-23
**Baseline:** `bdecf7a` · branch `arena/f3c2f477-iips-review-recovered`
**Prepared by:** implementation agent, from the Auto v3 plan (`W11-EX`)

> **Status: APPROVED.** On 2026-12-23 the Principal instructed, in the working session: "go — adopt D1-D12
> defaults on bdecf7a." This file is the repository's record of that instruction, not a signature image.

---

## 1. What this decision is

It grants `G-3.Auto` and fixes how Auto `v3.0.0` scores. It is the score instrument that `PA-W11-VER-01`
entry criterion `E-03` reads for `sector.auto`.

It does not certify or verify the engine, enter it into the gate (`E-06`), make it routable or permit live
qualification. It introduces **no new threshold and no new score value**.

## 2. Rulings

| ID | Ruling | Where applied |
| :--- | :--- | :--- |
| D1 | `G-3.Auto` granted, additive only. `v1.0.0` and `v2.0.0` stay byte-identical | new `v3` files |
| D2 | `v3.0.0` does not read `AU-007` (`PA-PH-A-18`) | scorer, calibration, loader |
| D3 | `AU-002` accepts a disclosed consolidated percentage, or output ÷ installed capacity for the same plants and period, including a chartered engineer's certificate published with a prospectus. **Capacity is the installed capacity at the fiscal year end, for every issuer** (§2.1). Later-dated capacity, single-process utilisation and press figures do not qualify | `mapping.ts` (`v2` profile and `v3` note) |
| D4 | A missing `AU-002` is refused, never renormalised | scorer |
| D5 | `V-12` is judged field by field for Auto; composite changes are reported with their cause | Gate Revision 14 |
| D6 | A supplier's valuation pillar is omitted and the other weights are divided by 0.90; the possible rise against `v1.0.0` is disclosed (§5) | scorer |
| D7 | Segment must be `oem` or `supplier`; `AU-001` is required for an OEM and refused for a supplier; a negative `AU-008` is refused and zero is valid; no leverage override | scorer |
| D8 | `AU-001` is production only. An issuer that discloses only dispatches is missing it | `mapping.ts`, `operatingMetrics.ts` |
| D9 | `AU-005` is the domestic unit share in the issuer's main SIAM category, quoted in an issuer filing **or calculated from two numbers in the same filing (§2.2, revised 2026-12-23)**. For a supplier it is a named product market with a primary source. Anything else is missing. A company-defined niche never qualifies | `E-06` corpus rule |
| D10 | Observation floor: 12 observations, 2 fiscal years, 7 band families. **Revised 2026-12-23: the first freeze is carmakers (`oem`) only** (§6.3). It first required both segments and one genuine NOT_APPLICABLE | Gate Revision 14 |
| D11 | On `v1.0.0`, `AU-002` stays `CONFLICT` and `AU-007` stays `UNMAPPED`. The `AU-006` approval is final | `mapping.ts`, reconciliation |
| D12 | Opt-in `apiVersion: '3.0'`, `PENDING_VERIFICATION`, live flags off | registry, adapter |

### 2.1 `AU-002` capacity basis

Decided by the Principal on 2026-12-23, after the rulings above: "Use year-end capacity for AU-002 across all
companies." The denominator is the installed capacity on the last day of the fiscal year. Average and
time-weighted capacity are not used, and a disclosed percentage counts only if it is on the year-end basis. An
issuer that adds capacity late in the year therefore looks less busy than it was. That is accepted in return for
one rule that applies to every issuer.

### 2.2 `AU-005` calculated from the same filing

Decided by the Principal on 2026-12-23: "allow calculated market share for AU-005 when both the company's domestic
units and the total industry/SIAM segment units appear in the same filing on matching scope and period (tag as
DERIVED_SAME_FILING with formula and page/table ref, not a printed percentage)."

`AU-005 = 100 × issuer domestic units ÷ industry domestic units`. All of these must hold, or the field is missing:

- both numbers are in one filing, for the same fiscal year and the same vehicle category;
- both are domestic. Exports, and vehicles made for other carmakers, are not in the issuer's number;
- the record carries the tag `DERIVED_SAME_FILING`, both numbers, the formula, and a page or table reference for each.
  It is never presented as a percentage the issuer printed.

The tag is a corpus-record label. No engine, mapping or gate file changes.

## 3. The ratified `v3.0.0` ladder

Seven families, all carried from `v2.0.0`. A range includes its lower bound and excludes its upper bound.

| Field | Input | Band → score |
| :--- | :--- | :--- |
| `AU-001` | vehicles produced in the year | <50,000 → 40 · 50,000–100,000 → 60 · 100,000–150,000 → 71.6 · ≥150,000 → 90 |
| `AU-002` | capacity utilisation % | <60 → 40 · 60–75 → 60 · 75–85 → 75 · ≥85 → 90 (`PA-B4-CAL-055`) |
| `AU-003` | revenue growth % | <10 → 40 · 10–18 → 60 · 18–25 → 71.6 · ≥25 → 90 |
| `AU-004` | EBITDA margin % | <10 → 40 · 10–15 → 60 · 15–22 → 71.6 · ≥22 → 90 |
| `AU-005` | market share % | <20 → 40 · 20–35 → 60 · 35–55 → 71.6 · ≥55 → 90 |
| `AU-006` | R&D as % of revenue, capitalised development included | <5 → 40 · 5–8 → 60 · 8–12 → 71.6 · ≥12 → 90 |
| `AU-008` | leverage | <1.5 → 90 · 1.5–2 → 75 · 2–4 → 71.6 · ≥4 → 40 |

The emitted set is `40, 60, 71.6, 75, 90`.

## 4. The formula

| Pillar | Weight | `oem` | `supplier` |
| :--- | ---: | :--- | :--- |
| Quality | 0.22 | ½ `AU-001` + ½ `AU-005` | `AU-005` |
| Growth | 0.18 | ½ `AU-002` + ½ `AU-003` | same |
| Risk | 0.20 | 0.6 `AU-008` + 0.4 `AU-006` | same |
| Profitability | 0.20 | `AU-004` | same |
| Capital efficiency | 0.10 | `AU-006` | same |
| Valuation | 0.10 | ½ `AU-008` + ½ `AU-001` | omitted; the other weights ÷ 0.90 |

A supplier must declare `notApplicableFields: ['AU-001']`. Every other missing input is refused. Rounding is
at the composite only: one decimal, half to even.

## 5. Effect against `v1.0.0`

No field scores higher than in `v1.0.0`. `AU-002` is the only field whose bands differ, and it can only fall.
Composites, measured on the real scorers over every band combination with `AU-007` absent from both:

| Segment | Combinations | Composites that rise | Range |
| :--- | ---: | ---: | :--- |
| OEM | 16,384 | 0 | −4.6 to 0 |
| Supplier | 4,096 | 670 | −8.8 to +4.3 (4.33 before rounding) |

The supplier rise comes only from omitting the valuation pillar. If `v1.0.0` is also given an `AU-007` in its
lowest band, an OEM composite can rise too, because `v3.0.0` no longer reads that field. `V-12` must report
both effects on the frozen corpus.

## 6. The two source checks made before Gate Revision 14

### 6.1 Supplier `AU-002`

**A qualifying `AU-002` source exists, so D4 stands.** It is not a complete supplier row; see §6.3.

- **Ramkrishna Forgings** publishes group production and installed capacity in tonnes, castings included. FY26:
  220,279 MT produced, 395,800 MT installed at year end
  ([investor presentation, 30 Oct 2026](https://www.bseindia.com/xml-data/corpfiling/AttachHis/1551ff72-da9b-46e6-b75f-d8a4c21662cb.pdf)).
- **Its FY26 `AU-002` is 55.7% (scores 40)** on the year-end basis of §2.1. Capacity rose four times in FY26;
  time-weighted capacity would have given 70.2% (60).
- **Tenneco Clean Air India** publishes utilisation per product line only (FY25: 54.81% cold end, 80.57% hot
  end, 83.00% ride products). That does not meet D3, and unlike units cannot be added.

### 6.2 `AU-006` on both sides of a threshold

`V-09` needs `AU-006` observed on both sides of a threshold, and the lowest threshold is 5%.

- Most issuers checked are below 5%.
- **Tata Motors** is above it. Reported R&D was 5.9% of revenue in FY23 and 6.7% in FY24.
- **Tata's FY23 `AU-002` can also be sourced.** Its
  [FY23 Form 20-F](https://www.sec.gov/Archives/edgar/data/926042/000119312523165196/d401436d20f.htm)
  (p. 88) tabulates output and capacity by plant group: 1,435,020 vehicles on 2,525,400 of capacity, or 56.8%.

**No `AU-006` waiver is needed if a Tata year is admitted. Without Tata, one is.** Before a Tata row is frozen,
three things must be settled from the filing:

1. The capacity table includes the Jaguar Land Rover China joint venture, which is not consolidated, and does
   not say whether the output includes it.
2. Plants are on two- and three-shift bases.
3. The R&D percentages above come from the annual report's search extract and have not been re-derived.

### 6.3 Supplier search result: the first freeze is carmakers only

The Principal instructed on 2026-12-23: "If no supplier has complete primary-filing data (AU-002, R&D, market
share), let's scope the first freeze to carmakers only and document that clearly."

**No supplier with all three was found.** The closest candidates:

| Supplier | `AU-002`, group, year-end basis | R&D | Market share, named product market |
| :--- | :--- | :--- | :--- |
| Ramkrishna Forgings, FY26 | **Yes:** 55.7% (§6.1) | Amounts only: ₹995.69 lakh, about 0.2% of consolidated revenue by our calculation; the amount may cover the parent only ([annual report](https://ramkrishnaforgings.com/wp-content/uploads/2026/08/Annual-Report-for-the-Financial-Year-2025-2026.pdf), Annexure D) | Not found |
| Automotive Axles, FY26 | No. "Around 90%", with no capacity figure or basis stated | **Yes:** reported as nil ([annual report](https://www.bseindia.com/xml-data/corpfiling/AttachHis/76987527-2303-4b3d-aee3-24417d5a4a91.pdf), Annexure B) | Not found in a filing |
| Jamna Auto, FY26 | Not found | Not found | About 85% of parabolic springs for commercial vehicles ([annual report](https://www.jaispring.com/Uploads/ReportAttachement/ff5f2748-a077-4f70-b3ac-112c00fe0273.pdf), MD&A) |
| Subros, FY26 | Not found; secondary sources give capacity per product line only | Secondary source only | 41% of passenger-car air conditioning ([investor presentation](https://www.bseindia.com/xml-data/corpfiling/AttachHis/51f872b9-37f5-48b9-8594-03f449793787.pdf)) |
| Carraro India | No. Its two plants are reported separately | Not found | Quoted only for the "non-captive" part of the market |

**Limits of the search.** It covered listed Indian suppliers through public web sources. Not every page was read:
the Automotive Axles MD&A, part of the Ramkrishna annual report, the Jamna technology annexure and the Carraro prospectus tables could not be opened.
"Not found" means not found, not that the figure does not exist. Ramkrishna is the one to revisit: it needs
a market share and a check of the R&D scope.

**What this changes**

- Every observation in the first frozen set must be a carmaker. The gate refuses a set that contains a supplier.
- The floor no longer asks for a genuine NOT_APPLICABLE. Only a supplier has one (`AU-001`), and the engine
  refuses it for an `oem`.
- The 12-observation, 2-year and 7-family minimums are unchanged, and must now be met by carmakers alone.
- The engine is unchanged. It still scores suppliers on opt-in `apiVersion: '3.0'`, but **that path is
  unverified**. No verification record on the carmaker set may extend to it.

**To bring suppliers in later:** find one complete row, revise the floor under a new gate revision, and freeze a
new set.

### 6.4 Exit criterion `V-04` for the carmakers-only freeze

`V-04` asks for a real issuer with a legitimately absent input, to prove renormalisation on real data. A carmaker
has none, so a carmakers-only set could not pass it as written. The Principal ruled on 2026-12-23: "V-04: limit to
OEMs for this freeze and note supplier scoring is unverified; don't block on suppliers."

Gate Revision 14 applies this as a clause for `sector.auto` only. In place of the real NOT_APPLICABLE, on at
least one frozen real carmaker observation:

- all seven inputs are present and every pillar is scored;
- removing any one input, or declaring `AU-001` NOT_APPLICABLE, makes the engine refuse;
- the pillar weights sum to 1, and the composite equals the hand computation to 1e-9.

**Supplier scoring is unverified**, including its NOT_APPLICABLE handling and the renormalisation that can raise a
composite by up to 4.33 (§5). The verification record must say so as a limitation. A later set containing a
supplier is judged by the common `V-04` rule.

## 7. Open before the `E-06` corpus is frozen

1. Settled: the `AU-002` capacity basis is year-end (§2.1).
2. Settled: the first freeze is carmakers only (§6.3).
3. Admit a Tata year, or grant an `AU-006` waiver.
4. Prove `AU-001` production on a real issuer. The Hyundai Motor India engineer's certificate gives FY22–FY24
   output and capacity.
5. Collect at least 12 carmaker company-years over 2 fiscal years, each with a market share from an issuer filing.

6. Settled (PA, 2026-12-23): Tata's main SIAM category is the one with more domestic units that year. FY23 is passenger
   vehicles, 14.3% (scores 40).
7. Settled (PA, 2026-12-23): Tata's FY23 capacity table is accepted as printed, 56.8%, with its China joint venture noted.
8. Settled (PA, 2026-12-23): Atul Auto replaces SML; Hyundai's FY23 capacity is 770,000, noted as not dated to the year end;
   Maruti's FY24 share may come from Hyundai's prospectus if its own report has none (it does: 41.7%).
9. First read done: 12 company-years, exactly the floor. Its three decisions are settled (PA, 2026-12-23); the second read is open. See the
   [first read](../../evidence/real-issuer/W11-EV-AUTO-INTAKE/FIRST-READ-2026-12-23.md).

The `V-04` ruling is also settled (§6.4); it applies when Auto is adjudicated, not at the freeze.

---

*Files: `AutoScoreEngineV3.ts`, `AutoCalibrationV3.ts`, `automobile-calibration-3.0.0.json`. Plan: `W11-EX`.
Gate: `PA-W11-VER-01` Revision 14. Tracker: §16.643.*
