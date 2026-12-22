# W11 Technology intake-IT Phase-0 authority decision — Infosys: A1 → B1 → C1 → D1 — 2026-12-21

**Status:** PHASE-0 GOVERNANCE ONLY. B1 is a PA ruling effective on this date; A1/C1/D1 are **authorised sequences whose data work is NOT executed in this act** (no bundle staging, no qualification re-run, no corpus, no code, no v3 design).
**Parents:** [IID-S4-R6-FY26-ADOPTION-2026-11-18.md](IID-S4-R6-FY26-ADOPTION-2026-11-18.md) · [W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md](W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md) §3/§5 (14 required, 3/14 at the REL-1 clock, 0/14 at the S4-R6 clock) · `evidence/real-issuer/REL-1-INFOSYS-2026-11-06/` (digest-frozen) · `evidence/real-issuer/S4-R2-INFOSYS-BORROWINGS-2026-11-17/`.
**Operator sign-off:** 2026-12-21 — **Decision 3, sequence A1 → B1 → C1 → D1.**

## 0. Shorthand confirmation (recorded with the decision)

The Wave-3 tracker shorthand **`nt1`** maps to **`nrr` (`TM_NRR`)** (operator-confirmed 2026-12-21). No `nt1` token exists anywhere in the repository, `REL-1`, `S4-R6`, or the investment fixtures; the intake-IT missing pair is verified as `TM_NRR` + `TM_RECURRING_REVENUE_PCT` ([IID-S4-R6-FY26-ADOPTION-2026-11-18.md](IID-S4-R6-FY26-ADOPTION-2026-11-18.md) L46-47: both `MISSING / NOT_REPORTED / value:null → WITHHELD / UNAVAILABLE`).

## Verified baseline (cited, not re-run)

| Blocker | Evidence |
|---|---|
| `subSegment = null` | `REL-1 dataset-v1/issuers.json`, `ingest-input/roster.json`, `identity/eligible-roster.json` — Infosys (`IN:CIN:L85110KA1981PLC013115`) carries `subSegment: null`; qualification raises `SELECTOR_UNRESOLVED` (`mapping.ts` subsegment row: the frozen resolver's silent `software-saas` fallback is refused at qualification) |
| `TM_NRR` / `TM_RECURRING_REVENUE_PCT` | `REL-1 dataset-v1/operatingMetrics.json` = `[]` (empty); S4-R6 L46-47 both `MISSING/NOT_REPORTED`; class-wide non-disclosure by Indian IT services; **S4-R6 L61:** `EV_REVENUE` output `WITHHELD: MANDATORY_METRIC_MISSING: TM_NRR, TM_RECURRING_REVENUE_PCT` |
| `debtEbitda` | `REL-1 ingest-input/periods.csv` carries none of `LONG_TERM_BORROWINGS` / `SHORT_TERM_BORROWINGS` / `CURRENT_MATURITIES_OF_LONG_TERM_DEBT` / `PREFERENCE_CAPITAL` in any period → `FIELD_DERIVATION_INPUT_MISSING` (`GROSS_DEBT_TO_EBITDA_X`); **S4-R2 already transcribed bound-nil borrowings** and its after-state shows `capitalStructure.netDebt = PRESENT (−₹19,342 cr)`, `EV_EBITDA applied` (S4-R2 README §4) |
| `FIELD_STALE` | both clocks: 3/14 at `REL-1 asOf 2024-06-30`, 0/14 at S4-R6 (staleness >200d masks even the three derivable fields first) |

## 1. B1 — PA ruling: `NOT_APPLICABLE` by disclosed-absence (effective 2026-12-21)

**Ruling.** For an issuer whose governed `subSegment` is `it-services` (or an it-services alias), the metrics **`TM_NRR`** and **`TM_RECURRING_REVENUE_PCT`** resolve **`NOT_APPLICABLE` by disclosed-absence** — their non-disclosure is structural to the issuer class, not an observation gap. The ruling:

- inherits **`CR-5`** (explicit `NOT_APPLICABLE` treatment rather than an artificial score or a silent default);
- **extends to every path that currently treats the pair as mandatory** — specifically the S4-R6 L61 `EV_REVENUE` withholding (`MANDATORY_METRIC_MISSING`) must accept the NA disposition instead of withholding on these two metrics;
- does **not** fabricate values: any issuer that *does* disclose either metric keeps its observed value (populate-where-disclosed remains valid as a data follow-up);
- is **subsegment-scoped**: outside `it-services` (+ aliases) the pair keeps its current `MISSING` semantics under `CR-4`.

**Implementation vehicle (deferred, post-Phase-0):** field-level NA support in `qualify.ts` (`CR-5`, which the parent record notes is *"currently absent in `qualify.ts`"*) + `mapping.ts`/`resolve.ts` requirement semantics for `recurringRevenuePct`/`nrr`, with tests. Reconciliation rows `recurringRevenuePct` and `nrr` stay **`G`** at the contract layer (they are mapped and tested); their `remaining_action` now cites this ruling instead of the bare *"awaits an admitted issuer dataset"*.

## 2. A1 — authorised: identity-amendment bundle for `subSegment` (not executed in this act)

- **Pattern:** the `S4-R2` sibling-bundle precedent — `REL-1` is digest-frozen (`periods.csv` `e2cdba20…`, `roster.json` `426e8478…`, asserted untouched by the test suite) and **must not be edited in place**; `S4-R2` deliberately did not move the identity side either.
- **Scope:** a new staged bundle carrying the identity-side amendment `subSegment: 'it-services'` for Infosys, plus a re-admission record (the mapping freshness rule states *"Classification change is a dataset version change"*).
- **Artefact (when executed):** `evidence/real-issuer/S4-R?-INFOSYS-SUBSEGMENT-*/` (README + `digests.json` + inputs + before/after qualification, S4-R2 style).

## 3. C1 — authorised: re-run `debtEbitda` against the S4-R2 input first (not executed in this act)

1. Re-run `qualifyIssuerToEngines('sector.technology')` consuming the **S4-R2** input (whose bound-nil borrowings already proved `netDebt PRESENT`). Expected: `GROSS_DEBT_TO_EBITDA_X` derivable with gross debt 0 from the three filer-declared nils.
2. **Only if the derivation still refuses the bound nils:** raise a follow-up PA decision to ratify **nil → 0** for `GROSS_DEBT_TO_EBITDA_X` in the borrowings class only — the `KEC-2` `NIL_BY_DISCLOSURE` precedent, scoped, never a general zero-fill.
3. `REL-1` remains untouched either way.

## 4. D1 — authorised: freshness refresh for stale snapshots (not executed in this act)

Refresh `observed_at` on the affected observations to sit within the 200-day balance-sheet/freshness window of the evaluation clock (the `S4-R6` pattern). Recorded as a **recurring obligation**: staleness is evaluated at every run clock, so this is a refresh-on-use duty, not a one-shot fix.

## 5. Sequence, target, and boundaries

**Sequence:** A1 (identity) → B1 (NA ruling, effective now) → C1 (debtEbitda) → D1 (refresh) → **re-qualify**. Target: every remaining blocker either resolves or is governed-NA; the denominator stands at **14 → 13** once the Decision-1 `usageGrowth` flip also lands ([addendum](W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21.md)).

**Not done here:** no bundle staged, no qualification re-run, no fixture/data edit, no `mapping.ts`/`resolve.ts`/`qualify.ts` change, no corpus, no v3 design.
