# W11-EW — Materials `v3.0.0` Score Decision: `MM-007` Removal and the Score Instrument

**Decision ID:** `PA-W11-SCORE-08`
**Authority Action ID:** `IRR-W11-MATERIALS-V3-SCORES-2026-12-22`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-22
**Baseline:** `7c786b01` · branch `arena/1620a8fa-iips-review-recovered`
**Prepared by:** implementation agent, from the Materials v3 phase/wave plan decisions

> **Status: APPROVED.** The Principal approved plan decisions D1–D7 on 2026-12-22 by instruction in the
> working session. This file is the repository's record of that instruction, not a signature image.

---

## 1. What this decision is

It fixes how Materials `v3.0.0` scores, and it is the score instrument that `PA-W11-VER-01` entry
criterion `E-03` reads for `sector.materials`.

It does not certify or verify the engine, enter it into the gate (`E-06`), make it routable or permit
live qualification. It introduces **no new threshold and no new score value**.

## 2. `MM-007` is removed (D1, applying `PA-PH-A-19`)

| Item | Ruling |
| :--- | :--- |
| Quality pillar | 100% `MM-001` (was 0.6 × `MM-001` + 0.4 × `MM-007`) |
| Risk pillar | 100% `MM-005` (was 0.7 × `MM-005` + 0.3 × `MM-007`) |
| Pillar weights | unchanged |
| A supplied `MM-007` | ignored |
| `materials-metals-calibration-3.0.0.json` | the `MM-007` family is deleted; the loader refuses a profile that reinstates it |
| `v1.0.0`, `v2.0.0` | unchanged; both still read `MM-007` |

The removed read was inverted. On one hypothetical steel input (not issuer data), with everything else
held fixed:

| `MM-007` supplied to `v3.0.0` | Composite before | Composite after |
| :--- | ---: | ---: |
| absent | 79.9 | 79.9 |
| 1 (lowest-cost quartile) | 75.3 | 79.9 |
| 4 (highest-cost quartile) | 78.1 | 79.9 |

**Restatement of the `WP-E` acceptance criterion.** The Phase A packet states
`risk === s(MM-005) * archetypeRisk`. The engine applies `archetypeRisk` to the risk **weight**, not to
the score. The criterion for this generation is therefore:

- `quality === s(MM-001)`
- `risk === s(MM-005)`, carried at weight `segment risk weight × archetypeRisk`
- `MM-007` is not read

This closes the **Materials** row of `SD-6`. The Telecom row stays open.

## 3. `MM-002` may be `NOT_APPLICABLE` only for `diversified`

`PA-B4-NA-10` limits the declaration to `diversified`, and the `v2.0.0` engine refuses it elsewhere. The
`v3.0.0` scorer accepted it from a steel issuer: on the same hypothetical input, supplying a low volume
gave 77.2 and declaring `MM-002` not applicable gave 81. From this decision the declaration is refused for
`steel`, `cement` and `aluminium`.

An `MM-002` that is simply **absent** for a single-commodity issuer is not changed: it renormalises like
any other absent `v3` input, and on that input still gives 81. Whether it should be mandatory is **not**
decided here (§6). *(Superseded by §7: it is now required.)*

## 4. The ratified `v3.0.0` ladder

Seven families. A range includes its lower bound and excludes its upper bound.

| Field | Input | Band → score | Where the values come from |
| :--- | :--- | :--- | :--- |
| `MM-001` | commodity price trend (percentile) | <40 → 40 · 40–60 → 60 · 60–75 → 74.9 · ≥75 → 90 | carried from `v1.0.0` |
| `MM-002` steel | kt | <2,000 → 40 · 2,000–5,000 → 60 · 5,000–12,000 → 75 · ≥12,000 → 90 | `PA-B4-CAL-059`, carried from `v2.0.0` |
| `MM-002` cement | kt | <5,000 → 40 · 5,000–15,000 → 60 · 15,000–35,000 → 75 · ≥35,000 → 90 | as above |
| `MM-002` aluminium | kt | <400 → 40 · 400–1,000 → 60 · 1,000–1,800 → 75 · ≥1,800 → 90 | as above |
| `MM-003` | EBITDA margin % | <8 → 40 · 8–11 → 60 · 11–15 → 74.9 · ≥15 → 90 | carried from `v1.0.0` |
| `MM-004` | ROCE % | <8 → 40 · 8–14 → 60 · 14–20 → 75 · ≥20 → 90 | boundaries `PA-PH-A-06 §12.1(2)`; scores `PA-W11-SCORE-01` |
| `MM-005` | gross debt / EBITDA | <3 → 90 · 3–5 → 74.9 · 5–9 → 60 · ≥9 → 40 | carried from `v2.0.0` |
| `MM-006` | reserve life, years | <10 → 40 · 10–15 → 60 · 15–25 → 74.9 · ≥25 → 90 | carried from `v1.0.0` |
| `MM-008` steel, aluminium | EV / trailing EBITDA | <5 → 90 · 5–7.5 → 75 · 7.5–10 → 55 · ≥10 → 35 | `PA-W11-SCORE-06` |
| `MM-008` cement | as above | <8 → 90 · 8–12 → 75 · 12–16 → 55 · ≥16 → 35 | `PA-W11-SCORE-06` |
| `MM-008` diversified | as above | <5 → 90 · 5–8 → 75 · 8–11 → 55 · ≥11 → 35 | `PA-W11-SCORE-06` |

The emitted set is `35, 40, 55, 60, 74.9, 75, 90`. Pillars: quality = `MM-001`; growth = ½ `MM-002` + ½
`MM-003` (`diversified`: `MM-003`); risk = `MM-005`; profitability = ½ `MM-003` + ½ `MM-004`; capital
efficiency = `MM-006`; valuation = `MM-008`.

`MM-008` values are ratified by `PA-W11-SCORE-06`, **not** by `PA-PH-A-06`, which approves the metric
binding and enumerates no values (`W11-EK`). This change also makes the correction `W11-EK §4.1a` left
pending on the `MM-008` mapping row.

## 5. The other plan decisions this change carries

| ID | Ruling | Where applied |
| :--- | :--- | :--- |
| D3 | Edit `3.0.0` in place: it was never registered or verified | scorer, loader, calibration; manifest Revision 17 |
| D5 | Floor: ≥12 observations, 2 fiscal years, 7 band families, 3 subsegments including `diversified`, 1 genuine `NOT_APPLICABLE` | Gate Revision 12 |
| D6 | The `v1.0.0` rows for `MM-002` and `MM-007` stay red; `MM-007` is `DECOMMISSIONED` in `laterVersions` | `qualification/mapping.ts` |
| D7 | "Wire" means the opt-in `apiVersion: '3.0'` route | `EngineRegistry.ts`, `EngineApiAdapter.ts` |

D2 (the `MM-002` mapping) shipped earlier as the Materials `v2.0.0` qualification profile. D4 (how `V-12`
applies to Materials) is approved as recommended and **not yet applied**: it amends the gate before the
`E-06` corpus is assembled.

## 6. Not decided

- **Thin inputs.** Like the other `v3` engines, Materials renormalises over what is present. `MM-001`
  alone still scores; no minimum coverage is set. The route reports each empty pillar as `null`.
  *(Decided in §7.)*
- Whether a single-commodity issuer **must** supply `MM-002`. *(Decided in §7.)*
- The `v3` route takes its verdict from the calibration bands, as every `v3` host does. The `v1`/`v2`
  decision overrides (leverage alert, governance, commodity shock, disruption) are not applied.
- `MM-003` keeps the `v2.0.0` growth table. No grant has applied the `PA-PH-A-06` margin row.
- Issuer-to-score on `v3` (a `v3` qualification profile and `v3` dispatch), which the Phase A packet does
  not approve.
- No `-3.0.0` golden, expected-output or fixture file is created. `WP-E` lists them; none was found for
  any `v3` engine.

## 7. Amendment of 2026-12-23: every input except reserve life is required

Deciding authority and method as above: PA session replies of 2026-12-23, recorded by the implementation
agent.

Measured on the 17 frozen company-years before this amendment:

- Leaving `MM-002` out raised 6 of the 15 single-commodity composites, by up to 2.5. §3 blocks that lift
  when `MM-002` is declared away.
- Leaving `MM-008` out raised 12 composites, by up to 5.9. On five of them (UltraTech FY24–FY26, Shree
  Cement FY24 and FY26) it reached or passed the score the earlier single `MM-008` ladder would give.

| Input | Ruling |
| :--- | :--- |
| `MM-001`, `MM-003`, `MM-004`, `MM-005`, `MM-008` | required: absent or non-finite is refused (`missing-or-invalid required field`) |
| `MM-002` | required for `steel`, `cement` and `aluminium`; `diversified` still declares it `NOT_APPLICABLE` (§3) |
| `MM-006` (reserve life) | optional: waived at `E-06` (`OD-4`) and in none of the records; when absent its pillar is empty and the weights renormalise |

No threshold, score value or weight changes, and no frozen composite changes. Applied in
`MaterialsScoreEngineV3` (manifest Revision 22, gate Revision 18). `v1.0.0` and `v2.0.0` are unchanged.
