# W11-EX: Auto (`IES-017`) v3.0.0 audit and phase/wave plan

**Date:** 2026-12-23. **Base:** `main` `bdecf7a` (PR #890). **Engine:** `sector.auto`, `v2.0.0` → `v3.0.0`.
**Status:** `AUDIT + PROPOSAL`. This document approves nothing and changes no code, mapping, pin, gate or tracker line.
**Tracker row audited:** order 12, Wave 5, "Sector Engine: Auto".

## 1. Result

1. The row's status, `0G/6A/2R` with no `v3` files, is **correct**.
2. Its list of blockers is **incomplete**. Four more need a Program Authority (PA) ruling: there is no `G-3.Auto` implementation grant, `AU-002` has no mapping approval, the `V-12` no-inflation rule is ambiguous for suppliers, and two inputs (`AU-001`, `AU-005`) have no single definition.
3. "No verified primary-filing source" for `AU-002` **can probably be closed for OEMs**. Hyundai Motor India publishes a chartered engineer's certificate with three fiscal years of capacity, production and utilisation (§4). It is not yet in custody. **No usable supplier source was found**, so suppliers are now the harder evidence problem.
4. "Qualify `v2` after fixes" is **not recommended**. The `v2` files are SHA-pinned and still require `AU-007`; `PA-B4-QUAL-01` is not passed; and the removal ruling is for `v3`.

**Next step:** rule on D1–D12 (§5). D1–D3 unblock the build. D5, D6, D8, D9 and D10 must be settled before evidence is collected.

## 2. Tracker row against the repository

| Claim | Finding |
| :--- | :--- |
| `0G/6A/2R`, 8 fields | Confirmed in `field-reconciliation.csv` |
| 4 structural-tests-only | Confirmed: `AU-003`, `AU-004`, `AU-005`, `AU-008`. The other two ambers, `AU-001` (PA 054) and `AU-006` (PA 056), are conditional approvals, so tests alone do not clear them |
| `AU-007` unimplemented | Confirmed. `PA-PH-A-18` approves removal with profitability = 100% `AU-004`, as **policy only** |
| `AU-002` `CONFLICT` | Confirmed, but only partly open. Bands and method are approved (`PA-B4-CAL-055`, `PA-W11-SCORE-04`) and coded in `v2`. Mapping approval ("Instrument B", `W11-DW`) and evidence are open |
| No `v3` files | Confirmed. Auto is also absent from the `v3` registry, the qualification profiles (`TRACKED_ENGINE_PROFILES_V2`) and the verification gate |
| `PA-B4-VER-01: PASS` | Correct for the `v2` build. It does not qualify `v2` for live use |

### Field status

| Field | Colour | Needed for `v3` |
| :--- | :--- | :--- |
| `AU-001` production volume | A | Production-or-dispatches ruling (D8); real-issuer proof |
| `AU-002` capacity utilisation | R | Mapping approval (D3), absence rule (D4), evidence |
| `AU-003` revenue growth | A | Acceptance suite |
| `AU-004` EBITDA margin | A | Acceptance suite; becomes all of profitability |
| `AU-005` market share | A | Acceptance suite; market definition (D9) |
| `AU-006` R&D intensity | A | Final approval of PA 056 |
| `AU-007` dealer network | R | Remove from `v3` |
| `AU-008` gross debt / EBITDA | A | Acceptance suite |

## 3. Findings

**F1. No implementation grant.** The Phase A packet states there is no `G-3.Auto` grant and that Auto is not policy-clean. No later grant was found. Gate criterion `E-03` also needs a ratified `v3` score instrument.

**F2. `AU-007` removal is low risk.** `v2` throws without the field. Its bands (8/12/20) saturate, so 20 outlets and 3,000 outlets score the same. Removal moves the composite by at most **4.0** (OEM) or **4.44** (supplier).

**F3. Two rulings may collide for suppliers.** `PA-B4-NA-01` omits the valuation pillar for suppliers. `V-12` says no observation may score higher under `v3` than `v1`. `v1` scores supplier valuation from `AU-008`, so omitting it can raise the composite.

| Comparison with `v1`, across score-band combinations | Higher under `v3` | Largest rise |
| :--- | ---: | ---: |
| Individual field scores, all 7 retained fields | 0 | 0 |
| OEM composite, `AU-007` not supplied to `v1` | 0 of 16,384 (beyond ≤ 0.05 rounding) | 0 |
| OEM composite, `AU-007` ≥ 20 outlets in `v1` | 0 of 16,384 | 0 |
| Supplier composite, valuation omitted, `AU-007` not supplied | 670 of 4,096 | **+4.33** |
| Supplier composite, valuation = `AU-008` | 0 of 4,096 | 0 |

An `AU-007` below 20 supplied to `v1` can also produce an OEM rise, up to +4.05, but no OEM of interest has fewer than 20 outlets. The `v3` side is a projection of ruled policy; no `v3` scorer exists. The gate text compares **composites**, and allows a per-field comparison only where `v1` throws on a missing input. Auto `v1` renormalises instead of throwing, so the per-field reading used for energy and capital markets is **not available to Auto without a gate text change**. With that change Auto passes; without it, a supplier can fail.

**F4. `AU-001` has contradictory definitions.** `mapping.ts` accepts "production **or wholesale dispatch**". The PA 054 ruling reads "Distinguish production from wholesale dispatches"; the Part B brief takes that as forbidding substitution. The same wording is in `operatingMetrics.ts`.

**F5. `AU-005` has no market definition.** The answer changes the score. Secondary sources give Royal Enfield 8.44% of Indian motorcycles but 87% of the "mid-size" segment: 40 against 90. The field carries 11% of an OEM composite and 24.4% of a supplier's.

**F6. Smaller `v2` behaviours to settle in `v3`.**
- No segment is required, and a numeric `AU-001` is accepted for a supplier.
- Negative leverage scores 90 if passed directly; the upstream resolver does refuse negative EBITDA.
- The supplier leverage alert (3.0x) is never used: a supplier at 3.2x is judged against the OEM limit (3.5x).
- A supplier weight set exists in the calibration but is unused.

## 4. Evidence for `AU-002`

### Candidate: Hyundai Motor India

Source: [chartered engineer's certificate, 8 Oct 2024](https://www.hyundai.com/content/dam/hyundai/in/en/data/investor-relations/material-documents/Consent-letter-and-ICE-Certificate.pdf), Annexures II and III, published among the company's IPO material documents. It does not appear anywhere in this repository's docs.

| Fiscal year | Installed capacity | Production | Utilisation | `v3` score |
| :--- | ---: | ---: | ---: | ---: |
| 2022 | 758,000 | 606,100 | 79.96% | 75 |
| 2023 | 770,000 | 727,300 | 94.45% | 90 |
| 2024 | 811,000 | 787,500 | 97.10% | 90 |

The percentages recompute. The three years fall on both sides of the 85% threshold, so this one issuer could meet the coverage rule for `AU-002`. The production figures also serve `AU-001`.

Before admission:
- Archive the PDF, record its SHA-256 and make two independent reads.
- Confirm the plants listed are the full consolidated perimeter.
- Record the capacity basis. The certificate also gives 824,000 as annual capacity at 30 Jun 2024; on that base FY2024 would be 95.57%, the same band.

### Other candidates

| Issuer | State | Use |
| :--- | :--- | :--- |
| Eicher (Royal Enfield) FY26 | 1,241,256 units and "about 90%" in secondary sources only. On the 1.46m capacity quoted for the expansion it is **85.02%**, almost on the threshold | Only with the annual report's own capacity basis |
| Maruti Suzuki | 2.9m capacity is dated 30 Jul 2026, after the period | Not admissible for FY26 |
| Ashok Leyland | Capacity not located | Search |
| Ather Energy | About 39%, but for nine months and from a secondary source; loss-making, so `AU-008` is refused | Not a full observation |
| Happy Forgings (supplier) | Company reports forging 62.96% and machining 79.24% separately for FY23 | No consolidated figure; adding tonnes across sequential processes would double-count. Not admissible under the approved method |

### Other evidence risks

The gate needs every scored field seen on both sides of at least one threshold. The lowest thresholds for `AU-006` (R&D ≥ 5% of revenue) and `AU-008` (debt ≥ 1.5x EBITDA) may be hard to cross. For `AU-006`, the PA decision record already notes that OEM R&D of 1–4% scores at the floor. For `AU-008` this is a judgement. Wave 1 tests both.

## 5. PA decisions

| ID | Question | Recommendation |
| :--- | :--- | :--- |
| **D1** | Issue `G-3.Auto`? | **Yes**: additive `v3` scorer, calibration, host, mapping profile, tests, registry entry at `PENDING_VERIFICATION` |
| **D2** | Build `v3` or qualify `v2`? | **`v3`**; `v1` and `v2` stay byte-identical |
| **D3** | Approve `AU-002` mapping, and which sources count? | **Yes**, in a new versioned profile. Accept a company-disclosed consolidated figure, or output ÷ capacity for the same perimeter and period, including a chartered engineer's certificate published with a prospectus. Refuse later-dated capacity and process-level figures |
| **D4** | What if `AU-002` is absent? | **Refuse to score**, as `v2` does. Renormalising instead could move a composite by 4.5 (OEM) or 5.0 (supplier) and would need a declared bound |
| **D5** | How does `V-12` apply to Auto? | **Per field**, with composite differences reported alongside. This needs an Auto clause in the `V-12` text, added in the same Gate Rev 13 that enrols the engine |
| **D6** | Supplier valuation | **Keep it omitted** (`PA-B4-NA-01`) and disclose the +4.33 maximum. If D5 is ruled at composite level, use valuation = `AU-008` instead, which reopens `PA-B4-NA-01` |
| **D7** | Segment handling | **Require `oem` or `supplier`**; refuse `AU-001` for suppliers; keep uniform weights. Follow the other `v3` hosts: verdict from bands, no leverage override. Record that the alerts are therefore not applied |
| **D8** | `AU-001`: production only, or dispatches too? | **Production only**; correct the text in `mapping.ts` and `operatingMetrics.ts` |
| **D9** | `AU-005` market definition | **Domestic units in the issuer's main SIAM vehicle category**, never a company-defined niche. SIAM supplies the category names only: its commercial data is excluded without a licence, so the figure must come from an issuer filing. Suppliers: a named product market with a cited primary source, otherwise missing |
| **D10** | Observation floor | **12 observations, 2 fiscal years, 7 fields, both segments, 1 genuine not-applicable case** (supplier `AU-001`). *Revised 2026-12-23: first freeze carmakers only (`W11-EY` §6.3)* |
| **D11** | Colour of the `v1` rows for `AU-002` and `AU-007` | **Stay red**, with the `v3` outcome in `laterVersions`, as for Materials. Confirm PA 056 as final for `AU-006` |
| **D12** | Meaning of "wire" | **Opt-in `apiVersion: '3.0'` only**. Live issuer-to-score on `v3` is unapproved for every sector |

## 6. Phase and wave plan

This follows the Materials sequence (PRs #887, #888, #890). Each build wave is one PR.

| Phase | Wave | Work | Depends on | Exit |
| :--- | :--- | :--- | :--- | :--- |
| **0 Decide** | **0** | Rule on D1–D12; record the grant and score instrument | none | Signed rulings |
| **1 Foundations** | **1a** | Auto acceptance suite on `v1` | none | `AU-003/004/005/008` green: `4G/2A/2R` |
| | **1b** | Evidence search: Hyundai custody, one more OEM, **suppliers first**; feasibility of both sides of a threshold for all 7 fields | none to search; D3, D8, D9 to admit | Issuer list, or a named gap |
| | **1c** | `AU-002` mapping in a versioned Auto profile; `AU-001` text fix | D1, D3, D8 | Resolver refuses bad scope, date or range |
| **2 Build** | **2a** | `v3` scorer and calibration without `AU-007`; tests | D1, D2, D4–D7 | Boundary, refusal and no-inflation tests pass |
| | **2b** | Host, registry entry at `PENDING_VERIFICATION`, opt-in route | 2a | API tests pass; default route unchanged |
| | **2c** | Gate enrolment as `NOT ENTERED`; `V-12` rule and floor written into the gate | 2b, D5, D10 | Gate checks pass; only `E-06` blocks |
| **3 Evidence** | **3** | Assemble and freeze the corpus | 1b, 2c | Floor met; dataset digest recorded; engine `ENTERED` |
| **4 Verify** | **4** | Adjudicate `V-01`–`V-13`; recompute at least 20% of inputs | 3 | Verification record with limitations |
| **5 Close** | **5** | Registry flip under PA instruction, tracker close-out | 4 | `v3` verified on the opt-in route |

**Order.** 1a and the 1b search can start now, in parallel with the decisions. 1c and 2a can run in parallel once ruled on. After that the path is sequential: 2b → 2c → 3 → 4 → 5.

**Critical path:** the D1–D10 rulings, then supplier evidence. The code is a small, well-precedented change.

### Files by wave

| Wave | Main files |
| :--- | :--- |
| 1a | `tests/regression/auto-acceptance.test.ts` (new); reconciliation CSV and document; expected totals in `w11-dc-check.ts` and `technology-engine-status.ts` |
| 1c | `qualification/mapping.ts`; `contracts/operatingMetrics.ts`; regenerated mapping document; `w11-eg-check.ts` if its Auto status text changes; qualification test |
| 2a | `auto/scoring/AutoScoreEngineV3.ts`, `auto/calibration/AutoCalibrationV3.ts`, `auto/automobile-calibration-3.0.0.json` (all new); score instrument |
| 2b | `EngineRegistry.ts`, `EngineApiAdapter.ts`, `tests/integration/v3-auto-api.test.ts` (new) |
| 2c | Gate Rev 13 (*issued as Rev 14 after PR #891 took 13*), Acceptance Rev 14, Validation Rev 14, Ladder Rev 12, Manifest Rev 18, state file |
| 3–4 | `scripts/w11-ev-auto-corpus.ts` (new), frozen dataset, verification record |

Revision numbers assume no other engine enrols first. If one does, renumber.

### Proposed `v3` scoring

| Pillar | Weight | OEM | Supplier |
| :--- | ---: | :--- | :--- |
| Quality | .22 | ½ `AU-001` + ½ `AU-005` | `AU-005` |
| Growth | .18 | ½ `AU-002` + ½ `AU-003` | same |
| Risk | .20 | .6 `AU-008` + .4 `AU-006` | same |
| Profitability | .20 | **`AU-004`** | **`AU-004`** |
| Capital efficiency | .10 | `AU-006` | same |
| Valuation | .10 | ½ `AU-008` + ½ `AU-001` | omitted; other weights ÷ .90 (D6) |

No new threshold or score value is needed. `AU-002` uses the approved bands: <60 → 40, 60–75 → 60, 75–85 → 75, ≥85 → 90. The other six carry over from `v2`.

## 7. Stop conditions

| If | Then |
| :--- | :--- |
| No supplier has an admissible `AU-002` | Wave 3 stops. PA chooses between an OEM-only `v3` scope with suppliers refused, or D4 renormalisation with its 5.0 bound. Do not estimate |
| A field cannot be seen on both sides of a threshold | Ask for a bounded waiver (the Hospitality `RD-02` precedent) **before** the corpus is frozen |
| `V-12` is ruled at composite level | Rule D6 again before Wave 2a |
| Any `v1` or `v2` file hash changes | Reject the PR |

## 8. What was checked

- **Tests on this base:** unit 40/40, integration 98/98, investment 2,665 passed and 1 skipped, regression 946/946. The A13 regression tests need baseline commit `5ca181c`; a shallow clone without it shows 38 false failures.
- **Gate scripts:** `w10-reconciliation`, `w11-dc`, `w11-dd`, `w11-de` and `w11-eg` all pass.
- **Score figures:** from running the existing `v1` and `v2` scorers over score-band combinations, with `v3` projected.
- **Not done:** no filing was archived, hashed or admitted. Only the Hyundai certificate was read at source; the Eicher and Ather figures come from search results over secondary pages, and Happy Forgings from a search extract of its FY23 annual report. No `v3` code was written.
