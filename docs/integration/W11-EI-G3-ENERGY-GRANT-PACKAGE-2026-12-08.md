# W11-EI — `G-3.Energy` Grant Package: `roce` and `evEbitda`

**Status:** **PROPOSED — AWAITING PA APPROVAL. NOT GRANTED. NOT IMPLEMENTED.**
**Work item:** W11-EI (grant preparation and verification only)
**Date:** 2026-12-08
**Baseline:** `8bd6051` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Scope:** exactly `sector.energy::roce` (input `020`) and `sector.energy::evEbitda` (input `023`)

> **This document grants nothing.** It contains no calibration change, no mapping change, no engine change
> and no test. It establishes what is already approved, what is not, and what a grant would have to say.
> Implementation does not begin until the PA approves §8.

---

## 1. Authoritative decision text

### 1.1 What `PA-PH-A-06` actually approved

`PA-PH-A-06: APPROVED — Common EV/EBITDA and ROCE Metric Bindings` (`2026-12-04`) is the governing policy.
Its approved text, `W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` §12.1, says of these two rows:

> **1. EV / Trailing EBITDA**
> Bind Energy **`evEbitda`** (input `023`) and Materials **`MM-008`** (input `062`) to the **existing**
> `EV_TO_TRAILING_EBITDA_X` metric.
> Define dedicated **`v3.0.0` calibration bands appropriate to the `steel/aluminium`, `cement`, and
> `diversified` materials subsegments**.
> Preserve sector/subsegment applicability and the existing metric semantics.
>
> **2. ROCE**
> Bind Energy **`roce`** (input `020`) and Materials **`MM-004`** (input `060`) to the **existing**
> `ROCE_CLOSING_PCT` metric.
> Use the **`EM-ROCE`** calibration for Energy.
> Define Materials **`MM-004` cyclical calibration bands: `<8%`, `8–14%`, `14–20%`, `≥20%`**.
>
> **5. Numeric Scope Limit:** **no numeric calibration scores are inferred beyond those already explicitly
> specified in this approved policy**; any other band scores require separate authorization.

### 1.2 The distinction that decides this grant

`PA-PH-A-06` **names** `EM-ROCE` for Energy. It does **not enumerate** it. Compare the two clauses:

| Row | What `§12.1` supplies | Band values approved? |
|---|---|---|
| Materials `MM-004` | metric **and** the four boundaries `<8 / 8–14 / 14–20 / ≥20 %` | **boundaries yes** (scores separately, `PA-W11-SCORE-01`) |
| Materials `MM-008` | "dedicated bands appropriate to the subsegments" — subsegments named, **no numbers** | **no** |
| Energy `roce` | "use the **`EM-ROCE`** calibration" — a **name only**, **no numbers** | **NO** |
| Energy `evEbitda` | bound to `EV_TO_TRAILING_EBITDA_X`, "preserve existing semantics" — **no numbers** | **NO** |

This is not an inference drawn here. It is recorded as authority in
`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md` §6.2 *Band provenance — approved vs. not approved*:

| Field / surface | Band values | Status |
| :--- | :--- | :--- |
| `MM-004` materials ROCE | `<8 / 8–14 / 14–20 / ≥20 %` | **APPROVED** (`PA-PH-A-06`) |
| **`EM-ROCE` energy ROCE** | *not enumerated* | **NOT APPROVED** — evidence + PA decision |
| **Materials `MM-008` EV/EBITDA** | *not enumerated* | **NOT APPROVED** — evidence + PA decision |

### 1.3 The trap: proposal ≠ approval

`W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` **§2** — headed *"**Recommended** Per-Input
Treatment (`Retain` / `Replace` / `Remove` / …)"* — contains rows that read like approvals. Lines 97 and 99
supply, for the first time, concrete Energy band values:

> | **`020`** | `energy::roce` | … fixed bands (`<8:40, 8-12:60, 12-18:75, >18:90`) … |
> | **`023`** | `energy::evEbitda` | … dedicated `EM-EV-EBITDA` descending bands (`<5:90, 5-8:75, 8-12:55, >12:30`) … |

**These are recommendations in a proposals table. They were not enacted.** Four independent confirmations:

1. The document's own §6.2 table lists `EM-ROCE` as **"NOT APPROVED — evidence + PA decision"**, published
   **after** §2 in the same document.
2. The recorded ruling §12.1 — the operative text — omits both numeric sets and closes with the §12.1(5)
   numeric-scope limit.
3. `W11-DN` §2.3 (the G-3 register) records the requirement as "*v3 energy engine + `EM-ROCE` bands*" —
   i.e. still **to be defined**, not defined.
4. `W11-EA` §A9 independently lists energy `roce` as "❌ not enumerated".

**A grant that cited `<8:40, 8-12:60, 12-18:75, >18:90` as "approved" would be false.** It would also breach
`§12.1(5)` directly. This package does not do that.

### 1.4 A governance discrepancy in the shipped Materials tranche — reported, not inherited

This investigation found something that bears on precedent reliability, and it must be recorded rather than
quietly relied upon.

`W11-DO` (the `G-3.Materials` grant) states that its `MM-008` subsegment ladders are *"transcribed from
`PA-PH-A-06 §12.1(1) … as enumerated in the approved policy table"* citing **§2, lines 107 and 109**. But:

- §2 is the **recommendations** section, not the approved policy;
- `W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md` §6.2 lists Materials `MM-008` subsegment bands as
  **"NOT APPROVED — evidence + PA decision"** — the same status as `EM-ROCE`;
- `W11-DO` nowhere acknowledges §6.2.

Meanwhile the **Utilities precedent was handled correctly**: `PA-PH-A-05` explicitly withheld the scores, and
`W11-ED` obtained a **separate** decision, `PA-W11-SCORE-04`, which states in terms that it *"is not
`PA-PH-A-05`"* and that *"no record … may say they were"* approved by it.

**Consequences for this package:**

1. The Energy inquiry does **not** become "materials did it, so energy may". The Materials precedent is
   **not safe to inherit** for band values.
2. The `MM-008` values now shipped in `materials-metals-calibration-3.0.0.json` rest on a citation to a
   recommendations table. Whether the PA's 2026-12-08 instruction was intended to adopt those numbers is a
   question **only the PA can answer**, and it is put in §8 alongside the Energy decision.
3. This does **not** reopen `W11-DO`'s implementation, revert anything, or change `MM-008`. It is recorded
   as a finding for the PA's attention.

### 1.5 A numerical discrepancy to record, not resolve

The proposal's Energy `roce` bands (`<8 / 8–12 / 12–18 / >18`) are **numerically different** from the
Materials `MM-004` bands (`<8 / 8–14 / 14–20 / ≥20`) — despite both binding to the same
`ROCE_CLOSING_PCT` metric. `PA-PH-A-06 §12.1(2)` approves different ladders per sector, so this is
permitted; but it means **the Energy boundaries cannot be inherited from Materials**, and a grant that
"reuses MM-004" would be substituting an unapproved ladder for the intended one. The PA must choose.

---

## 2. Verified technical state

### 2.1 Both derivations exist and are implemented

| Derivation | Formula | Unit | Policy gate | Used today by |
|---|---|---|---|---|
| `ROCE_CLOSING_PCT` | `100 × EBIT ÷ (TOTAL_EQUITY + GROSS_DEBT)`; `EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS`; `GROSS_DEBT` = W07 aggregate at the same pinned period end | `PERCENT` | `CLOSING_BALANCE_DENOMINATOR` | Materials `MM-004` |
| `EV_TO_TRAILING_EBITDA_X` | `((price × SHARES_OUTSTANDING) + netDebt + NCI + PREFERENCE_CAPITAL − associatesAndJV) ÷ EBITDA` at one pinned consolidated period end | `TIMES` | `NONE` | Materials `MM-008` |

**`PA-PH-A-06` requires "no new derivation", and none is needed.** Both are present in
`qualification/mapping.ts` (`DERIVATIONS`), fully specified, and already exercised by the Materials tranche.
Energy inherits them **unchanged**.

### 2.2 Current implementation gaps

| Surface | State |
|---|---|
| `EnergyScoreEngineV3.ts` / `EnergyCalibrationV3.ts` | **absent** — only `V1`/`V2` exist |
| `energy-calibration-3.0.0.json` | **absent** — only `1.0.0`/`2.0.0` |
| `EM-ROCE` band family | **absent** everywhere |
| `EM-EV-EBITDA` band family | **absent** everywhere |
| `roce` wiring (v2 L113) | **cross-wired** to `EM-006-production-growth` — *"a 12% ROCE would be read as 12% production growth"* |
| `evEbitda` wiring (v2 L115) | **cross-wired** to `EM-003-leverage` |

The two defects are exactly those `PA-PH-A-06` was written to cure, and both remain live.

### 2.3 Mapping state

Both rows are `status: 'CONFLICT'` with `source: none(...)`:

| Row | Current | Required transition |
|---|---|---|
| `sector.energy::roce` | `CONFLICT`, `source: none('no canonical ROCE metric…')` | **`DERIVED` → `ROCE_CLOSING_PCT`** |
| `sector.energy::evEbitda` | `CONFLICT`, `source: none('no canonical EV/EBITDA metric…')` | **`DERIVED` → `EV_TO_TRAILING_EBITDA_X`** |

**`DERIVED`, not `MAPPED`, and this is enforced, not stylistic.** `w10IssuerEngineMapping` asserts a `MAPPED`
row's source must be an `OPERATING_METRIC` and an enum selector kind; a row sourced from a `DERIVATIONS` entry
fails that assertion. Materials and Utilities both used `DERIVED`. Both Energy rows are derivation-sourced.

### 2.4 Independence — the question the brief asks

**The two rows are independent of each other and share no code other than a v3 engine file.**

- different derivations (`ROCE_CLOSING_PCT` vs `EV_TO_TRAILING_EBITDA_X`)
- different policy gates (`CLOSING_BALANCE_DENOMINATOR` vs `NONE`)
- different pillars — `roce` feeds `profitability`; `evEbitda` feeds `valuation`
- different units (`PERCENT` vs `TIMES`)

They are **not independently grantable in practice**, because both require the same two absent artefacts: a
`EnergyScoreEngineV3` and an `energy-calibration-3.0.0.json`. Building one without the other would create a v3
engine with a single approved row, which is a smaller but strictly more awkward artefact — and the precedent
(Materials, Utilities) is one v3 generation per sector. **Recommendation: one grant, one v3 generation, two
rows** — but the PA may split them, and if split, `roce` must come first (its policy gate already has a
working precedent in Materials, whereas `evEbitda` needs the R-6 price path proven for a new sector).

### 2.5 Dependency check — nothing else blocks

| Dependency | Status |
|---|---|
| `EM-ROCE` band family | **ABSENT — the blocking gap** (§1.2) |
| `EM-EV-EBITDA` band family | **ABSENT — the blocking gap** (§1.2) |
| Sector/segment selector (`Q-GAP-3`-style) | **none** — neither row is segment-scoped by policy |
| Evidence corpus (`EV-*`) | **none required** — both derive from filings already in the W05/V6 contract |
| `allowClosingBalanceRatioDerivations` | **acknowledgement only** — `§12.1(3)`; default stays `false`; no flag flip (Materials precedent) |
| `AU-002` / `AU-007` / Auto | **not a dependency** — different sector, not touched |
| W11-EA archive contract / hospitality intake | **not a dependency** — not imported into this grant |
| IPD (`iips-production-market-data`) | **no dependency** — no IPD reference to these rows exists; no IPD checkout is present locally and none is required |
| A13 pin manifest | **coupled** — adding v3 energy files to `PIN_ROLES` moves the manifest digest and reissues the `PA-W11-VER-01` gate spec (Utilities precedent, Rev 6 → Rev 7) |

---

## 3. G-3 grant requirements and acceptance criteria

Derived from the `W11-DO` (Materials) and `W11-ED` (Utilities) grants, which are the operative precedent:

1. An explicit **grant ID** and **Authority Action ID**, naming the PA.
2. **Exactly-scoped rows** — a "what is explicitly NOT granted" section listing every other sector and row.
3. **Values transcribed, never inferred** — every number traceable to approved text, with the citation.
4. **No flag flips** — policy acknowledgements recorded, defaults unchanged.
5. **No registry/certification change** — `CERTIFIED_ENGINES_*`, `PA-B4-QUAL-01`, pins untouched.
6. **Targeted test suite** with boundary cases enumerated to two decimal places.
7. **A13 manifest revision** regenerated through its established script, never hand-edited.
8. **Tracker entry** and GRA count update.

---

## 4. Proposed grant — `roce`

> **Grant ID:** `PHASEA-IMPL-G3-ENERGY-ROCE-V3`
> **Authority Action ID:** `IRR-W11-G3-ENERGY-ROCE-2026-12-08`

| Item | Proposed content |
| :--- | :--- |
| **Input / row** | `sector.energy::roce` (input `020`), `REQUIRED` |
| **Canonical metric** | `ROCE_CLOSING_PCT` — existing derivation, **unchanged** |
| **Unit** | `PERCENT`; engine unit `PERCENT`; scale `1 = one percentage point` |
| **Formula** | `100 × EBIT ÷ (TOTAL_EQUITY + GROSS_DEBT)`; `EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS`; `GROSS_DEBT` = W07 aggregate at the same pinned period end |
| **Band family** | new `EM-ROCE` in `energy-calibration-3.0.0.json` |
| **Bands & scores** | ⚠️ **NOT APPROVED — see §8. PA must supply.** Proposal on record: `<8:40 / 8–12:60 / 12–18:75 / >18:90` |
| **Direction** | **ascending** (higher ROCE scores higher) — the only direction consistent with the proposal and with `MM-004`; this is a *property of the proposal*, not an approval |
| **Mapping transition** | `CONFLICT → DERIVED`, `source: none(...)` → `source: derived('ROCE_CLOSING_PCT')` |
| **Engine change** | new `EnergyScoreEngineV3` routing `roce` into `EM-ROCE` instead of `EM-006-production-growth` |
| **Calibration change** | new additive `energy-calibration-3.0.0.json`; `1.0.0`/`2.0.0` untouched |
| **Refusal / no fallback** | `CLOSING_BALANCE_DENOMINATOR` gate honoured as-is; `capitalEmployed <= 0` refuses; `allowClosingBalanceRatioDerivations` default stays `false`; absent observation is `MISSING`, never zero; no production-growth fallback; no neutral default |
| **Boundary tests** | `7.99 / 8 / 11.99 / 12 / 17.99 / 18 / 18.01` (half-open `[lo, hi)`, per the SCORE-04 convention) — **adjust to the approved boundaries** |
| **Explicit exclusions** | every other Energy row (`fcfYield`, `debtEbitda`, `transitionMix`, `liftingCost`, `reserveReplacement`, …); `MM-004`; all other sectors; registry/certification/routing |

## 5. Proposed grant — `evEbitda`

> **Grant ID:** `PHASEA-IMPL-G3-ENERGY-EVEBITDA-V3`
> **Authority Action ID:** `IRR-W11-G3-ENERGY-EVEBITDA-2026-12-08`

| Item | Proposed content |
| :--- | :--- |
| **Input / row** | `sector.energy::evEbitda` (input `023`), `REQUIRED` |
| **Canonical metric** | `EV_TO_TRAILING_EBITDA_X` — existing derivation, **unchanged** |
| **Unit** | `TIMES`; scale `1 = one turn` |
| **Formula** | `((price × SHARES_OUTSTANDING) + netDebt + NCI + PREFERENCE_CAPITAL − associatesAndJV) ÷ EBITDA`, one pinned consolidated period end |
| **Band family** | new `EM-EV-EBITDA` in `energy-calibration-3.0.0.json` |
| **Bands & scores** | ⚠️ **NOT APPROVED — see §8. PA must supply.** Proposal on record: `<5:90 / 5–8:75 / 8–12:55 / >12:30` |
| **Direction** | **descending** (cheaper multiple scores higher) — matches `MM-008` and every v3 valuation family |
| **Mapping transition** | `CONFLICT → DERIVED`, `source: none(...)` → `source: derived('EV_TO_TRAILING_EBITDA_X')` |
| **Engine change** | new `EnergyScoreEngineV3` routing `evEbitda` into `EM-EV-EBITDA` instead of `EM-003-leverage` |
| **Calibration change** | same additive `energy-calibration-3.0.0.json` |
| **Refusal / no fallback** | R-6 price within 7 days and corporate-action adjusted; `SHARES_OUTSTANDING > 0`, never `DILUTED_SHARES`; incomplete `netDebt`/minority/preference refuses; `EBITDA <= 0` refuses; **no leverage fallback**, no neutral default |
| **Boundary tests** | `4.99 / 5 / 7.99 / 8 / 11.99 / 12 / 12.01` — **adjust to the approved boundaries** |
| **Explicit exclusions** | every other Energy row; `MM-008`; all other sectors; registry/certification/routing |

## 6. Files a grant would authorise (none touched today)

| File | Change |
|---|---|
| `src/sector-engines/energy/energy-calibration-3.0.0.json` | new — the two approved band families |
| `src/sector-engines/energy/calibration/EnergyCalibrationV3.ts` | new — typed loader, fails if a family is absent |
| `src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts` | new — re-routes the two rows |
| `src/investment/qualification/mapping.ts` | two rows `CONFLICT → DERIVED` |
| `src/sector-engines/CERTIFIED_ENGINES_*` / registry | **NOT touched** — explicit exclusion |
| `scripts/lib/w11dcEvidence.ts` (`PIN_ROLES`) | additive — A13 manifest Rev 7 |
| `tests/investment/g3-energy-roce-evebitda.test.ts` | new — targeted suite |
| Tracker | new §16.487 entry |

## 7. Consequences if granted

Projected, and stated as arithmetic rather than outcome: two rows move `R → G`; **authorised `99 → 101`**,
**blocked `17 → 15`**, registry `116` unchanged. `G-3` would move **4 of 12 → 6 of 12** (two rows, one
sector). `sector.energy` would join the structurally-unblocked set. **No engine becomes certifiable,
qualified or routable** — the v3 generation ships `PENDING_VERIFICATION`, and the verification gate
remains `NOT ENTERED`.

---

## 8. DECISION REQUIRED FROM THE PA

`PA-PH-A-06` settles the **metric binding** and supplies **no Energy band values**, and
`PA-PH-A-06 §12.1(5)` forbids inferring them. **Two numeric ladders must be supplied before any
implementation can lawfully begin.** They are the grant's only missing input.

### 8.1 Recommended instrument

Because `§12.1(5)` requires "separate authorization" for band scores, the cleanest route follows the
`PA-W11-SCORE-04` precedent (**Utilities**): a **separate score-methodology decision**, `PA-W11-SCORE-05`,
recorded as its own instrument — so that no record ever attributes these numbers to `PA-PH-A-06`.

`PA-PH-A-06` is then left **byte-identical**, exactly as `PA-PH-A-05` was left byte-identical when
`PA-W11-SCORE-04` supplied the Utilities scores.

### 8.2 The exact question

> **`PA-W11-SCORE-05` — `G-3.Energy` band scores.** Approve the `EM-ROCE` and `EM-EV-EBITDA` band
> **boundaries and scores** for `sector.energy::roce` and `sector.energy::evEbitda`.

| Option | `EM-ROCE` (ascending) | `EM-EV-EBITDA` (descending) |
|---|---|---|
| **A — adopt the on-record proposal** | `<8 → 40` · `8–12 → 60` · `12–18 → 75` · `>18 → 90` | `<5 → 90` · `5–8 → 75` · `8–12 → 55` · `>12 → 30` |
| **B — reuse the Materials `roce` ladder** | `<8 → 40` · `8–14 → 60` · `14–20 → 75` · `≥20 → 90` | as Option A |
| **C — PA supplies different values** | — | — |
| **D — defer** | *(no `G-3.Energy` tranche; both rows stay `CONFLICT`)* | |

**Recommendation: Option A**, on three grounds: (i) it is the only Energy band set on record, so it is the
only one that needs no new justification; (ii) `>` vs `≥` and the `12–18` vs `8–14` boundaries reflect that
Indian energy issuers run structurally lower ROCE than metals/cement, which is why `PA-PH-A-06` approved
different ladders per sector; (iii) Option B would silently substitute an unapproved ladder and should be
chosen only if the PA intends the sectors to share one ladder — which `§12.1(2)` does not.

**Option A must still be explicitly approved.** This package does not treat the proposal as approved, and
no record it produces will say it was.

### 8.3 A second question — the `MM-008` provenance (raise, do not act)

Independent of Energy, §1.4 raises a question about **already-shipped** work:

> **`PA-W11-SCORE-06` (or a recorded confirmation) — `MM-008` band provenance.** Confirm whether the
> `PA-PH-A-06 §12.1(1)` phrase *"dedicated v3.0.0 calibration bands appropriate to the steel/aluminium,
> cement, and diversified subsegments"* was intended to adopt the specific numbers in §2 lines 107–109, or
> whether those numbers require their own score decision (as `PA-PH-A-05` → `PA-W11-SCORE-04` did for
> Utilities).

*Options:* (a) confirm the numbers were adopted by the 2026-12-08 instruction and record that confirmation;
(b) issue a `PA-W11-SCORE-0x` decision ratifying them prospectively, leaving the shipped calibration
untouched; (c) take no action and record the citation defect as accepted debt.

**Recommendation: (b).** It costs one recorded decision, leaves `MM-008` behaviour byte-identical, and
removes the reliance on a recommendations table as the authority for a shipped calibration. This package
**does not act on it** and does not modify `MM-008`.

### 8.4 What approval unlocks

On approval: a `PA-W11-SCORE-05` record, an implementation grant (`PHASEA-IMPL-G3-ENERGY-V3`), the eight
files in §6, and the `G-3` move from 4 to 6 of 12. **No Energy implementation begins before that.**

---

## 9. Verification performed (documentation-only tranche)

| Check | Result |
|---|---|
| `w10-reconciliation-check` | **PASS** — 116 · 62/37/17 |
| `w11-dc-check` | **PASS** — 91 |
| `w11-dd-check` | **PASS** — 153 |
| `w11-de-check` | **PASS** — 104 |
| Energy source files modified | **none** |
| `mapping.ts` modified | **none** |
| Calibration files modified | **none** |
| IPD modified | **none** — not checked out, not required |
| Source documents added to the repository | **none** |

## 10. Preserved

`AU-002` `CONFLICT` · `AU-007` `UNMAPPED` · Auto blocked `2` · Q-1 not reversed ·
`CERTIFIED_ENGINES_V2` `PENDING_VERIFICATION`, 0 live · no certification, qualification, registration or
routing · no IPD write · no source document committed · no new methodology decision · PR #699 OPEN and
unmerged. **GRA `62 / 37 / 17`. `G-3` 4 of 12.**
