# W11-ES — `G-3.Insurance` Scope Supplement and Mapping Metadata Correction Grant

**Grant ID:** `PHASEA-IMPL-G3-INSURANCE-IM007-V3-SUPP`
**Authority Action ID:** `IRR-W11-G3-INSURANCE-IM007-SUPP-2026-12-08`
**Supplements:** `PHASEA-IMPL-G3-INSURANCE-IM007-V3` (`W11-EQ`, 2026-12-08) — supplements only; does **not** replace, amend or reinterpret it
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline commit:** `ec8e47cb9ee1a038bd12070a83cfc876d9c72e46`
**Branch:** `arena/04f25b84-iips-review-recovered` · **PR #699 OPEN, unmerged**

> ## Status: **EXECUTED**
> Executed under explicit Authority instruction on 2026-12-08. This record is the authority for the changes
> committed alongside it. `W11-EQ` is preserved unaltered; this instrument supplements it.

---

## 1. Purpose and authority

### 1.1 What happened

`ec8e47cb` implemented `W11-EQ` correctly **in substance** — one row, one band family, one `band()` call,
v1.0.0/v2.0.0 byte-identical, nine of nine acceptance criteria — but changed **19 paths `W11-EQ` §3 does not
name**, and introduced **two defects inside the `IM-007` mapping row** that exceed the parts of §3 the row
satisfies.

### 1.2 What this instrument does

1. **Ratifies** (§7) the completed changes that were a necessary consequence of what `W11-EQ` **did** authorise.
2. **Authorises** (§8) a narrowly defined correction of the two defects.
3. **Records** (§10) that two of `W11-EQ` §4's five refusal conditions are not machine-enforceable at the
   current metric-record layer — and **declines to claim otherwise**.

### 1.3 Authority this instrument does not rely on

**Sibling-grant precedent supplies no authority and is not cited as authority anywhere in this instrument.**
Five prior tranches updated the same W10 and gate artefacts. That is **practice**; it explains how the
omission arose and does not cure it. `W11-EN` is the **only** sibling carrying an explicit `generated
evidence` row — proof the clause was known to exist, making its absence from `W11-EQ` a **drafting defect**,
not implied permission.

### 1.4 Relationship to `W11-EQ`

| | `W11-EQ` | `W11-ES` (this instrument) |
| :--- | :--- | :--- |
| Grant ID | `PHASEA-IMPL-G3-INSURANCE-IM007-V3` | `PHASEA-IMPL-G3-INSURANCE-IM007-V3-SUPP` |
| Action ID | `IRR-W11-G3-INSURANCE-IM007-2026-12-08` | `IRR-W11-G3-INSURANCE-IM007-SUPP-2026-12-08` |
| Effect on the other | **Preserved unaltered.** Not rewritten, not superseded. | Supplements; §4 left intact (§10.3, D-3) |
| Status | Executed | Executed |

---

## 2. Retrospective vs prospective

| | **§7 Ratification** | **§8 Correction** |
| :--- | :--- | :--- |
| Direction | Retrospective — describes `ec8e47cb` | Prospective — writes only after execution |
| Effect | **Declaratory. Writes no file.** | Authorises enumerated edits |
| Basis | Necessary consequence of an authorised operation | New, explicit permission |
| Covers | **Paths:** 26 of 27 wholly ratified (A 7 · B-express 3 · B-forced 4 · C 12); **1 path partial** (A′ `mapping.ts`). **Fields:** 9 of that path's 11 ratified. Tracker is inside class A, not an extra item. | **3 primary paths** + **5 conditional operations across 7 files**; **exactly 2** `mapping.ts` fields (`optional`, `period`) |

**Governing rule: ratification is never used to legitimise a known factual error or semantic regression.**
`optional: false` is a factual error; the `period` override is a regression. Both are **excluded from §7** and
handed to §8.

---

## 3. `W11-EQ` §3 — all eight rows, enumerated

Verified at `ec8e47cb`. The table has **eight data rows**. **Seven name concrete file paths. The eighth is
written as `tracker` — an artefact *class*, not a path.**

| Row | §3 text (line) | Resolves to | Class |
| ---: | :--- | :--- | :--- |
| 1 | `src/sector-engines/insurance/insurance-calibration-3.0.0.json` (99) | same path | A |
| 2 | `src/sector-engines/insurance/calibration/InsuranceCalibrationV3.ts` (100) | same path | A |
| 3 | `src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts` (101) | same path | A |
| 4 | `src/investment/qualification/mapping.ts` — "one row `UNMAPPED → MAPPED`, `source: none(...)` → `metric(...)`" (102) | same path | **A′** |
| 5 | `tests/investment/g3-insurance-im007.test.ts` (103) | same path | A |
| 6 | `scripts/lib/w11dcEvidence.ts` (`PIN_ROLES`) (104) | same path | A |
| 7 | `scripts/w11-er-evidence.ts` (105) | same path | A |
| 8 | **`tracker`** — "new tracker entry" (106) | `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` | A |

### 3.1 How the `tracker` class row relates to the seven path rows

The `tracker` row is **an authorisation for an artefact class**, and that class has exactly one member in this
repository: the master tracker file. It is therefore **not a wildcard** and authorises no other file. Its
scope is fixed by `W11-EQ` §3's own words — "new tracker entry" — which permits **one new §-entry**, not edits
to existing entries.

Verified: all eight §3 rows resolve onto **eight distinct paths**, each of which appears in the 27-path commit.

### 3.2 The precise claim about A + A′

**Correct statement:** §3's eight rows resolve to **eight distinct paths**, of which **seven are fully
authorised (class A)** and **one is partially authorised (class A′, `mapping.ts`)**.

This is a claim about eight paths because eight distinct paths are actually listed above and each is confirmed
present in the commit. It is *not* a claim that all eight were implemented within their authority — row 4 was
not, which is precisely why it is A′ and why §8 exists.

---

## 4. Complete 27-path schedule

One row per unique path. Every path appears **exactly once**.

| # | Exact path | §3 row | Class | `W11-EQ` authority | Work actually performed | Ratification? |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` | **8** (`tracker`) | A | §3 "new tracker entry" | §16.494 entry added | No — content reserved (§7.4) |
| 2 | `docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md` | — (§3.2) | B-express | §3.2 "must be **reissued again**" | 2 digest strings replaced | No — expressly mandated |
| 3 | `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` | — | C | none — **generated** | Emitted by generator; IM-007 row now MAPPED | **Yes** (§7.1) |
| 4 | `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` | — | C | none — parsed by checker | Blocked sentence 14→13; row MAPPED/G; §1.1 roster; totals 66/37/13 | **Yes** (§7.1) |
| 5 | `docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv` | — | C | none — cross-checked | IM-007 row → MAPPED/G | **Yes** (§7.1) |
| 6 | `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` | — (§3.2) | B-forced | forced by gate rebuild | Manifest basis → rev 9/24; gate digest reissued | No — mechanically forced |
| 7 | `docs/integration/artifacts/w11-eq-2026-12-08/v3-a13-pin-manifest-rev9.json` | — (§3.2) | B-express | §3.2 "a new directory … is created" | Rev 9, 24 entries, digest `20c1240f…` | No — expressly mandated |
| 8 | `iips-platform/scripts/lib/w11dcEvidence.ts` | **6** | A | §3 "additive — A13 Rev 9" | 3 `PIN_ROLES` entries + `buildPinManifestCurrentV9` | No |
| 9 | `iips-platform/scripts/lib/w11deGate.ts` | — (§3.2) | B-forced | forced by gate rebuild | Imports/switches to V9 builder | No |
| 10 | `iips-platform/scripts/w10-reconciliation-check.ts` | — | C | none — hard-codes 14/7/7 | Expected values → 13/6/7; clean set +insurance | **Yes** (§7.1) |
| 11 | `iips-platform/scripts/w11-dc-check.ts` | — | C | none — pins 21 files | → 24 files; totals → 66/37/13 | **Yes** (§7.1) |
| 12 | `iips-platform/scripts/w11-dd-check.ts` | — (§3.2) | B-forced | forced by manifest regen | Pins V9 manifest; 21→24 entries; frozen-chain assertions | No |
| 13 | `iips-platform/scripts/w11-de-check.ts` | — (§3.2) | B-forced | forced by gate rebuild | Uses `buildPinManifestCurrentV9` | No |
| 14 | `iips-platform/scripts/w11-er-evidence.ts` | **7** | A | §3 "Rev 9 regeneration" | New script emitting Rev 9 | No |
| 15 | `iips-platform/src/investment/qualification/mapping.ts` | **4** | **A′** | §3 (status/source) + §3.1 (calibration/engineUnit) | **11 field dispositions** — 9 ratified, **2 exceeded** | **Partial — defects excluded (§7.5)** |
| 16 | `iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV3.ts` | **2** | A | §3 "typed loader" | New loader, 122 lines | No |
| 17 | `iips-platform/src/sector-engines/insurance/insurance-calibration-3.0.0.json` | **1** | A | §3 "the IM-007 family" | New calibration, 1 family | No |
| 18 | `iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts` | **3** | A | §3 "routes IM-007 through the family" | New engine, 354 lines | No |
| 19 | `iips-platform/tests/investment/g3-insurance-im007.test.ts` | **5** | A | §3 "targeted suite (§5)" | 12 tests, 9 criteria | No |
| 20 | `iips-platform/tests/investment/g3-materials-mm004-mm008.test.ts` | — | C | none — cross-tranche anchor | `IM-007` anchor `UNMAPPED`→`MAPPED` | **Yes** (§7.1) |
| 21 | `iips-platform/tests/investment/g3-utilities-peratio.test.ts` | — | C | none — same anchor | Same anchor flip | **Yes** (§7.1) |
| 22 | `iips-platform/tests/investment/phase-a-band-free-mappings.test.ts` | — | C | none — allowlist pin | 8th calibration admitted; insurance authority branch added | **Yes** (§7.1) |
| 23 | `iips-platform/tests/investment/w10-reconciliation-negative-control.test.ts` | — | C | none — baseline sentence | Baseline → 13; mutations rebased; disjoint test added | **Yes** (§7.1) |
| 24 | `iips-platform/tests/investment/w10IssuerEngineMapping.test.ts` | — | C | none — pins 102/6 | → 103/13/7 engines | **Yes** (§7.1) |
| 25 | `iips-platform/tests/investment/w11-db-batch5-implementation.test.ts` | — | C | none — pins blocked total | 14→13, 7→6 | **Yes** (§7.1) |
| 26 | `iips-platform/tests/investment/w11IssuerEngineExecution.test.ts` | — | C | none — asserts limitation line | 14→13 | **Yes** (§7.1) |
| 27 | `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` | — (§3.2) | B-express | §3.2 "must be advanced to Rev 9 and 24 paths" | Rev 8→9; 21→24; +3 pins | No — expressly mandated |

### 4.1 Path 15 (`mapping.ts`) — the partial case, **eleven field dispositions**

`mapping.ts` is **one path** carrying **eleven field dispositions**: **nine ratified** and **two corrected**.
Verified by diffing the row between parent `e2be764` and `ec8e47cb`.

| # | Field | Operation in `ec8e47cb` | Authorised by `W11-EQ`? | Disposition |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `status` | `UNMAPPED → MAPPED` | **Yes** — §3 row 4 | **ratified** (§7.2) |
| 2 | `source` | `none(...) → metric('IM_EXPENSE_RATIO_PCT')` | **Yes** — §3 row 4 | **ratified** (§7.2) |
| 3 | `calibration` | rewritten | **Yes** — §3.1 | **ratified** (§7.2) |
| 4 | `engineUnit` | `'PERCENT, transformed as …' → 'PERCENT'` | **Yes** — §3.1 | **ratified** (§7.2) |
| 5 | `meaning` | `'Operating expense ratio.'` → IRDAI EoM text | No — consequence | **ratified** (§7.3) |
| 6 | `scale` | frozen-path wording → v3 band wording | No — consequence | **ratified** (§7.3) |
| 7 | `sourceUnit` | `null → 'PERCENT; …'` | No — structurally forced | **ratified** (§7.3) |
| 8 | `dataQuality` | **added** | No — documentary | **ratified** (§7.3) |
| 9 | `freshness` | **added** (`FRESH_PNL`) | No — inert | **ratified** (§7.3) |
| 10 | **`optional`** | **`true → false`** | **No** | **EXCLUDED → corrected §8** |
| 11 | **`period`** | **added** (override) | **No** | **EXCLUDED → corrected §8** |

**Nine ratified + two corrected = eleven.** The five properties this row did **not** touch — `field`, `label`,
`type`, `requirement`, `currency` — are not dispositions and are not counted.

### 4.2 Subtotals

| Class | Meaning | Count |
| :--- | :--- | ---: |
| **A** | Expressly authorised by `W11-EQ` §3 | **7** |
| **A′** | Partially authorised; exceeds in part | **1** |
| **B-express** | §3.2 names the operation | **3** |
| **B-forced** | Mechanically forced by §3.2 | **4** |
| **C** | Required consequence, unauthorised → ratified §7.1 | **12** |
| | **TOTAL** | **27** |

`7 + 1 + 3 + 4 + 12 = 27`. Class A + A′ = 8 = §3's eight rows, matching the eight verified paths in §3.1.

---

## 5. The clause `W11-EQ` should have carried (adopted prospectively)

```
| generated evidence | `W10-ISSUER-TO-ENGINE-MAPPING`, W10 reconciliation doc + CSV,
|                    | `w10-reconciliation-check.ts`, the pinned-count test suites,
|                    | `w11-dc/dd/de-check.ts`, `w11deGate.ts`, the gate specification |
```

Its absence **is** the authority gap. Recording it is not a licence to have acted without it.

---

## 6. Why each class-C path is a required consequence

| Path | What forces it |
| :--- | :--- |
| `w10-reconciliation-check.ts` | Hard-codes `blocked.length !== 14`, `UNMAPPED !== 7`, `CONFLICT !== 7`, exact six-engine set. **Fails with 8 problems** if unadvanced. |
| W10 reconciliation document | The document the checker parses; a stale copy fails it. |
| `field-reconciliation.csv` | The artefact the checker cross-checks (116 rows, G/A/R, blocked set). |
| `W10-ISSUER-TO-ENGINE-MAPPING` | **Emitted** by the generator; byte-verified. Not authored. |
| `w10IssuerEngineMapping.test.ts` | Pins `requiredMappedOrDerived === 102`. |
| `w11-db-batch5-implementation.test.ts` | Pins blocked total and UNMAPPED sub-count. |
| `w11IssuerEngineExecution.test.ts` | Asserts the executor's limitation line. |
| `g3-materials-mm004-mm008.test.ts` | Pins `IM-007` as `UNMAPPED` in a cross-tranche anchor. |
| `g3-utilities-peratio.test.ts` | Same anchor pattern. |
| `phase-a-band-free-mappings.test.ts` | Pins the v3 calibration allowlist and its count. |
| `w10-reconciliation-negative-control.test.ts` | Hard-codes the document's baseline sentence. |
| `w11-dc-check.ts` | Pins "twenty-one files" against the live guard and totals `65 / 37 / 14`. |

**Stated plainly:** paths 20 and 21 **converted a pinned `UNMAPPED` into a pinned `MAPPED`**. That is correct —
it preserves the anchor's protective purpose (asserting the row did not silently *return* to `UNMAPPED`) — but
it is a substantive assertion change inside two other tranches' suites, and it is ratified, not waved through.

---

## 7. Part I — Retrospective ratification (declaratory; writes nothing)

Applies **only** to bytes as committed at `ec8e47cb`, and **excludes** every line §8 corrects.

### 7.1 Ratified — 12 class-C paths

Paths 3, 4, 5, 10, 11, 20, 21, 22, 23, 24, 25, 26, on the bases stated in §6. The 4 B-forced paths (6, 9, 12,
13) are ratified on the same footing: mechanically compelled by the §3.2 gate rebuild.

### 7.2 Ratified — the four `mapping.ts` fields `W11-EQ` expressly authorised

`status`, `source` (row 4), and `calibration`, `engineUnit` (§3.1).

### 7.3 Ratified — the five `mapping.ts` fields that were consequence, not authorisation

§7.2 ratifies the four fields `W11-EQ` expressly authorised. This section ratifies the **five** that were
consequence. **4 + 5 = 9 ratified fields**, which with the two excluded fields gives the eleven dispositions of
§4.1.

| # | Field | Position |
| ---: | :--- | :--- |
| 5 | `meaning` | Consequence of the status flip; substantively accurate. Ratified. |
| 6 | `scale` | Consequence — the frozen "doubles the input before inverting it" wording had to go once the transform no longer applies. Ratified. |
| 7 | `sourceUnit` | **Structurally forced** — a `MAPPED` row cannot carry `sourceUnit: null`; all 40 `null` values belong to unmapped-shaped rows. Ratified. |
| 8 | **`dataQuality`** | **Unauthorised in form.** Strengthens `QUALITY_DIRECT` by naming the metric, the `OPERATOR_ENTERED` floor, the unit, the IRDAI basis, and *"An absent record is MISSING and never zero; a missing expense ratio blocks rather than scoring a neutral 50."* It is `readonly dataQuality?: string` — **prose with no machine consumer**. **Ratified and retained**, because deleting it removes the only written statement of the absent-record-never-zero rule at the mapping layer. |
| 9 | **`freshness: FRESH_PNL`** | **Unauthorised and completely inert** — byte-identical to the default. **Ratified and retained unchanged** (§9.5). |

**Fields 10 and 11 — `optional` and `period` — are NOT ratified.** They are excluded by §7.5 and corrected by §8.

### 7.4 Ratified with a stated reservation

| Path | Reservation |
| :--- | :--- |
| `IIPS_V3_…TRACKER….md` (§16.494) | `W11-EQ` §3 authorises "new tracker entry". Ratified **subject to §8.5**: two statements describe the row as faithfully implemented and must be re-stated. **§16.494 is preserved as history and never rewritten**; the re-statement belongs in a new §16.496 (this instrument's own entry). |

### 7.5 Explicitly excluded from ratification

| Item | Why |
| :--- | :--- |
| `optional: false` | **Factual error** (§9.1). A false statement about the codebase cannot be ratified. |
| `period` override | **Semantic regression** (§9.2). Replaced a refusing default with a non-refusing string. |

**Both handed to §8. Ratification does not touch them.**

---

## 8. Part II — Prospective corrective authority (writes only on execution)

### 8.1 Authorised corrective scope — **3 primary paths + 5 conditional operations across 7 files**

**Primary paths (3).** Authorised unconditionally on execution:

| # | Path | Permitted operation | Hard limit |
| ---: | :--- | :--- | :--- |
| P-1 | `iips-platform/src/investment/qualification/mapping.ts` | One row (`IM-007`): `optional: false → true`; delete the `period:` override. **Retain** `freshness` and `dataQuality` unchanged. | **1 line modified, 2 lines deleted**, in one row. No other row, no other field. |
| P-2 | `iips-platform/tests/investment/g3-insurance-im007.test.ts` | Add the §11.1 assertions. | **Add-only.** |
| P-3 | `iips-platform/tests/investment/w10IssuerEngineMapping.test.ts` | Add one registry assertion. | **Add-only.** |

**Primary fields corrected: exactly 2** — `optional` and `period`. The other **9** fields of the row are
ratified, not corrected, and **must not be touched**.

#### Conditional scope — **5 atomic operations across 7 file paths, with an explicit execution order**

Operation **C-5** is a single indivisible reissue spanning three files: `verification-gate.json` is the
*output* of `w11deGate.ts`, and `PA-W11-VER-01` *cites the digest* that reissue produces.

**Reconciliation: `5 operations`; `C-5` spans 3 files, so `5 + (3 − 1) = 7 files`.**

##### The activation trigger is ONE evidence event, shared by F-1 and F-2

F-1 is a JSON artefact that can only be generated *by* the builder function that F-2 adds to
`w11dcEvidence.ts`. F-2 therefore cannot depend on F-1 when F-1 depends on F-2. Activation and
materialisation are separated:

| Step | What happens | Trigger |
| :--- | :--- | :--- |
| **Gate (the only trigger)** | §11.4 recomputes `buildPinManifestCurrentV9()` — using existing code at `ec8e47cb`, which needs no new writer — and compares its digest with `20c1240f…` | — |
| **If equal** | **All seven conditional files remain inactive. Stop. Change nothing conditional.** | match |
| **If mismatch** | **C-1 and C-2 activate together, from this one piece of evidence.** | mismatch |

##### Execution order within the conditional group — **F-2 before F-1, then F-3 … F-7**

`buildPinManifestCurrentV9()` is a **pure function that returns a manifest object**; it writes no file. Rev 9's
JSON on disk was produced by invoking the builder and persisting its return value.

| Order | File | Op | Precondition that must already hold | Permitted operation |
| :--- | :--- | :--- | :--- | :--- |
| **1st** | **F-2** `iips-platform/scripts/lib/w11dcEvidence.ts` | **C-2** | §11.4 returned a digest **≠** `20c1240f…` (shared trigger with F-1) | **Add** `buildPinManifestCurrentV10` only. **No `PIN_ROLES` change.** |
| **2nd** | **F-1** `docs/integration/artifacts/w11-es-2026-12-08/v3-a13-pin-manifest-rev10.json` | **C-1** | **F-2's builder exists and is importable** | **Create** in a new directory. **Rev 9 never rewritten or deleted.** |
| **3rd** | **F-3** `iips-platform/scripts/w11-dd-check.ts` | **C-3** | **F-1 exists** | Point comparison at Rev 10; add frozen-chain assertion. |
| **3rd** | **F-4** `iips-platform/scripts/w11-de-check.ts` | **C-4** | **F-1 exists** | Switch builder import V9 → V10. |
| **4th** | **F-5** `iips-platform/scripts/lib/w11deGate.ts` | **C-5 (a)** | **F-1 exists** | Rebuild gate against Rev 10. |
| **5th** | **F-6** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` | **C-5 (b)** | **F-5 has run** | Regenerate as gate output; **never hand-edited**. |
| **6th** | **F-7** `docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md` | **C-5 (c)** | **F-6 exists** | Update the **two cited digest strings only**. |

**Ordering rule: F-2 → F-1 → {F-3, F-4} → F-5 → F-6 → F-7.** F-3 … F-7 are strictly downstream of F-1 and
must not activate, in any part, before F-1 exists on disk.

##### Count reconciliation

| Count | Value | Composition |
| :--- | ---: | :--- |
| Conditional **operations** | **5** | C-1 · C-2 · C-3 · C-4 · C-5 |
| Conditional **files** | **7** | F-1 … F-7 (C-5 spans F-5, F-6, F-7) |
| Primary **paths** (unconditional) | **3** | P-1 · P-2 · P-3 |
| Primary **fields** corrected | **2** | `optional`, `period` |

### 8.2 The exact corrective diff — as executed

```diff
--- a/iips-platform/src/investment/qualification/mapping.ts
+++ b/iips-platform/src/investment/qualification/mapping.ts
@@ -2260,7 +2260,7 @@
     field: 'IM-007',
     label: 'Expense ratio',
     type: 'number',
-    optional: false,
+    optional: true,
     requirement: 'REQUIRED',
     status: 'MAPPED',
     meaning:
@@ -2272,8 +2272,6 @@
     calibration:
       'Weight 0.4 of underwriting …',
     source: metric('IM_EXPENSE_RATIO_PCT'),
-    period:
-      'CONSOLIDATED annual period at the pinned period end; operating expenses, commission and gross written premium all on the same IRDAI L-22 / NL-30 Total EoM basis',
     freshness: FRESH_PNL,
     dataQuality:
       'Canonical IM_EXPENSE_RATIO_PCT record: …',
```

| Property | Operation | Lines |
| :--- | :--- | ---: |
| `optional` | **Modified** | 1 |
| `period` | **Deleted** (key + value string) | **2** |
| `freshness`, `dataQuality` | unchanged | 0 |

**Net: 1 modified, 2 deleted. File 3,294 → 3,292 lines (−2).**

### 8.3 Correction to a prior claim

An earlier draft stated *"1 line changed, 3 lines removed"*. **That arithmetic was wrong**: deleting `period:`
and its value string removes **two** lines, not three. §8.2 is the authoritative figure, confirmed by the
executed diff.

### 8.4 Consequence for the corrected row

| Property | At `ec8e47cb` | After §8.2 |
| :--- | :--- | :--- |
| `optionalInInterface` | **`false`** — false, since `InsuranceInput` declares `'IM-007'?: number` | **`true`** |
| `period` | custom CONSOLIDATED string, **no refusal** | **`ANNUAL`** — *"…no quarter, TTM or mixed-period figure is substituted"* |

### 8.5 Tracker re-statement

A **new tracker entry** records: `W11-ES` execution, the two corrections, the §10 disposition, and that
§16.494's statements are **superseded as to those two fields only**. §16.494 is **never rewritten**.

### 8.6 Generated-artefact consequence

Changing `mapping.ts` changes the registry, so `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`
is **regenerated by its generator** (§11.7), never hand-edited. The regenerated document differs in exactly one
row (`IM-007`), whose `Period` column reverts from the override text to the refusing `ANNUAL` text.

---

## 9. Mapping correction specification

### 9.1 `optional: true` — mandatory

| Fact | Evidence at `ec8e47cb` |
| :--- | :--- |
| Interface declares it optional | `InsuranceInput`: `'IM-007'?: number` (line 9 of `InsuranceMetrics.ts`) |
| Field is published | `mapping.ts` → `optionalInInterface: declaration.optional` |
| Nothing cross-validates it | no consumer compares it to the interface |
| `umOefficiency` precedent **does not transfer** | its interface is `omEfficiency: number` — genuinely required, which is why its row reads `optional: false` |

**Rule:** `optionalInInterface` must state the interface's truth. It previously stated a falsehood.

### 9.2 `period` override — deletion restores a refusal

| | Value | Assessment |
| :--- | :--- | :--- |
| Default (`ANNUAL`) | *"…**no quarter, TTM or mixed-period figure is substituted**"* | Carries an explicit refusal |
| Override | *"CONSOLIDATED annual period at the pinned period end; …"* | **Dropped it**; also relocated a **scope** statement into `period`, where it does not belong |

`declaration.period ?? ANNUAL` resolves to the stricter default once the override is deleted. **Cross-check:**
`umOefficiency` sets no `period` override — it inherits `ANNUAL`. Deleting restores consistency with the very
precedent `W11-EQ` §3.1 relies on.

### 9.3 Why this is a regression, not a preference

The override's text was accurate in isolation, but it **replaced a refusing string with a non-refusing one** and
duplicated a scope condition the `SCOPE` constant and the resolver already enforce.

### 9.4 `dataQuality` — authorised for retention

Documentary purpose: names the metric and floor; states the basis requirement that §10.2 records as
**unenforceable in code**; states the refusal the engine **does** enforce. It is prose with no machine
consumer. **Retaining it preserves documentation; it does not create a control, and this instrument does not
represent it as one.**

### 9.5 `freshness` — retained unchanged

`declaration.freshness ?? FRESH_PNL`; the written value is byte-identical to the default. **Retained** — inert,
and removal would churn a row this instrument otherwise minimises.

### 9.6 Summary

| Field | Necessary? | Default exists? | Alters published semantics? | Disposition |
| :--- | :--- | :--- | :--- | :--- |
| `optional` | No | No | **Yes — wrongly** | **`false → true`** |
| `period` | No | Yes (`ANNUAL`) | **Yes — weakens** | **delete override (2 lines)** |
| `freshness` | No | **Yes, identical** | No | retain unchanged |
| `dataQuality` | No | Yes (`QUALITY_DIRECT`) | No — prose | retain, authorised |

**Net: 1 modified, 2 deleted, one row, one file.**

---

## 10. `W11-EQ` §4 refusal-condition disposition

### 10.1 Condition-by-condition — what is actually enforced

| §4 condition | Correct layer | Enforced? | Evidence |
| :--- | :--- | :--- | :--- |
| Absent / non-finite `IM-007` | Engine | ✅ **Yes** | `requireFinite('IM-007')`; test `C5`, no neutral `50` |
| `IM-007 < 0` | Engine | ✅ **Yes** | `invalid-negative IM-007`; `C5` |
| **Scope ≠ `CONSOLIDATED`** | **Resolver** | ✅ **Yes** | `resolve.ts` filters on `statementScope`; zero matches → `SCOPE_MISMATCH` / `FIELD_SCOPE_MISMATCH`, *"not substituted"* |
| **`GWP = 0`** | **Metric layer** — GWP is the denominator **inside** the metric | ❌ **No** | `OperatingMetricRecord` has **no GWP field**; `GWP` appears nowhere under `src/sector-engines/insurance/` |
| **Basis ≠ IRDAI** | **Metric layer** — **not representable** | ❌ **No** | No `basis` field; only `sourceRef`, `unit`, `validation`, `statementScope` |

### 10.2 Why §4 addressed the wrong layer

`def()` stores `definition` as **prose only** and `resolve.ts` never reads `range`. Three sibling metrics
(`PE_RATIO_X`, `FFO_TO_GROSS_DEBT_PCT`, `CM_PRICE_CONTRIBUTION_PCT`) state denominator refusals in prose and
**none is machine-enforced**. `IM_EXPENSE_RATIO_PCT` is the **outlier that omits the sentence** — a one-sentence
prose omission, not a missing guard. Adding a GWP input would **invent an engine input**, which §2 forbids.

### 10.3 Decisions

| # | Matter | Disposition | Separate authority? |
| :--- | :--- | :--- | :--- |
| **D-1** | Add the denominator refusal to the metric `definition` prose | **Recorded as required; NOT authorised here.** `W11-EQ` §2 declares the contract byte-identical. | **YES — a separate metric-contract instrument**, scoped to one `definition` string plus a test. **It would add prose, still not enforcement.** |
| **D-2** | Basis ≠ IRDAI unsatisfiable at the record layer | **Recorded as a grant-layer limitation.** No field can carry it. | **NO** — a statement of fact |
| **D-3** | §4 misplaces two conditions | **Recorded here; `W11-EQ` NOT rewritten.** | **Reserved to the Authority** if §4 is to be amended by supersession |

### 10.4 Recorded limitations vs implemented controls

**Implemented controls (demonstrated):** absent/non-finite → refuse; negative → refuse; scope mismatch → refuse
without substitution; no neutral `50`.

**Recorded limitations (nothing enforces them):** `GWP = 0`; basis ≠ IRDAI; `dataQuality` prose; `freshness`
inert.

**This instrument claims no enforcement it has not demonstrated, and invents no field.**

---

## 11. Verification requirements

### 11.1 Added assertions (delivered)

| # | Assertion | Suite |
| ---: | :--- | :--- |
| 1 | `optionalInInterface === true` | `g3-insurance-im007.test.ts` (`W11-ES-1`) |
| 2 | `period` matches *"no quarter, TTM …"* and does **not** match the override | `g3-insurance-im007.test.ts` (`W11-ES-2`) |
| 3 | `dataQuality` contains *"never zero"* / *"blocks rather than scoring a neutral 50"*; `freshness` retained | `g3-insurance-im007.test.ts` (`W11-ES-3`) |
| 4 | insurance row `optionalInInterface === true` and refusing `period` | `w10IssuerEngineMapping.test.ts` |

### 11.2 Implementation invariants that must stay green

Four bands at `0/14.99/19.99/29.99/100`; boundary equality `15→75`, `20→60`, `30→40`; monotone across 10,001
points; zero throws; absences/negatives refuse with no `50`; `100 − 2x` still holds for v1/v2; zero drift
across 72 combinations; paired non-life NA still omits `growth` and renormalises over `0.80`.

### 11.3 Regression gates

`tsc --noEmit` · investment suite · A13 `np12-n4` · `w10-reconciliation` · `w11-dc` **91** · `w11-dd` **174** ·
`w11-de` **104**.

### 11.4 A13 / pin determination (mandatory before the conditional group)

Recompute `buildPinManifestCurrentV9()` and compare to
`20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41`.

| Outcome | Consequence |
| :--- | :--- |
| **Digest matches** | **All seven conditional files remain inactive. Zero writes.** No Rev 10. Rev 9 stands. |
| **Digest differs** | **F-2 and F-1 activate together** under §8.1's shared trigger, then F-3 … F-7 in order. |

**Result: MATCHED — see §16.**

### 11.5 Revocation rule

**Rev 9 must not be replaced.** If a pin had moved, the remedy would have been a **new Revision 10 in a new
directory**. Rev 9 is never rewritten, exactly as Rev 8 was never rewritten by `W11-EQ`.

### 11.6 No-weakening

Assertion count must not fall. No test removed, renamed to conceal a guarantee, or inverted without an
equivalent or stronger replacement.

### 11.7 Generated-artefact discipline

`W10-ISSUER-TO-ENGINE-MAPPING` regenerated **via the generator**, never hand-edited.

---

## 12. A13 evidence — why the correction cannot move a pin

| # | Evidence | Verified at `ec8e47cb` |
| ---: | :--- | :--- |
| 1 | A13 pathspecs are exactly five: `iips-platform/src/sector-engines`, `iips-platform/src/integration`, `iips-cross-sector`, `program-v1.1-certification`, `ies-*` | ✅ |
| 2 | `mapping.ts` path is `iips-platform/src/investment/qualification/mapping.ts` — under `src/investment`, which **matches none of the five** | ✅ |
| 3 | `PIN_ROLES` contains **24** keys, **all 24** under `src/sector-engines`; **zero** under `src/investment` | ✅ |
| 4 | Rev 9 manifest: 24 entries, **all 24** under `src/sector-engines`; **no** `src/investment` entry; **no** `mapping.ts` entry | ✅ |
| 5 | The correction touches only `mapping.ts` in `src/investment` plus two test files (not pinned, not protected) | ✅ |

**Conclusion: Rev 9 is unaffected; no Revision 10 is required.** The manifest is **not** modified by this
instrument.

---

## 13. Execution boundary

### 13.1 Work performed under `W11-EQ` (at `ec8e47cb`) — 27 paths, fully accounted

Class **B** splits into two sub-classes, and that split is what makes the arithmetic close.

| Sub-class | Meaning | Paths | Count |
| :--- | :--- | :--- | ---: |
| **B-express** | §3.2 **names the operation** | 2, 7, 27 | **3** |
| **B-forced** | Mechanically forced *by* §3.2 | 6, 9, 12, 13 | **4** |
| | **B total** | | **7** |

| Bucket | Composition | Count |
| :--- | :--- | ---: |
| **Express authority** | A (7) + B-express (3) | **10** |
| **Consequence, no express authority** | C (12) + B-forced (4) | **16** |
| **Exceeds authority in part** | A′ (1) | **1** |
| | **TOTAL** | **27** |

**`10 + 16 + 1 = 27`.** Every path appears in exactly one bucket.

**Path counts are not field counts.** `mapping.ts` is **one path** carrying **eleven field dispositions** —
nine ratified, two corrected (§4.1). A field-level tally is never summed against a path-level tally.

### 13.2 Work proposed for retrospective ratification — three separate reconciliations

**Ratification is declaratory. It writes nothing.** The three reconciliations are kept strictly separate and
are never summed together.

#### (a) Path reconciliation — 27 unique paths

`A 7 + A′ 1 + B-express 3 + B-forced 4 + C 12 = 27`. This is the only place the 27 is derived.

#### (b) Mapping disposition reconciliation — 11 fields inside one path

`9 ratified + 2 corrected = 11`. These eleven dispositions live inside **one** path (`mapping.ts`, class A′).
**They are not added to the path count** — a field is not a path.

#### (c) Ratified scope — paths and fields stated separately

| Unit | Ratified items | Count |
| :--- | :--- | ---: |
| **Paths** fully ratified | A 7 · B-express 3 · B-forced 4 · C 12 | **26 paths** |
| **Paths** partially ratified (**not** counted as ratified) | A′ `mapping.ts` — 9 fields ratified, 2 corrected | **1 path (partial)** |
| **Fields** ratified *within* that one path | `status`, `source`, `calibration`, `engineUnit`, `meaning`, `scale`, `sourceUnit`, `dataQuality`, `freshness` | **9 fields** |
| **Tracker entry** — already counted inside class A | §16.494 | **not a separate item** |

> **Correct statement: 26 of 27 paths wholly; 1 of 27 paths in 9 of its 11 fields. No field count is added to
> any path count.**

### 13.3 Work prospectively authorised and performed by `W11-ES`

- `mapping.ts`: **1 line modified** (`optional`), **2 deleted** (`period` + value).
- **3** added assertions + 1 existing suite extension.
- `W10-ISSUER-TO-ENGINE-MAPPING` regenerated (§8.6).
- Tracker entry (§8.5).
- **Conditional group: zero of seven files touched** (§16).

### 13.4 Decisions reserved to the Authority

| # | Decision |
| :--- | :--- |
| 1 | **D-1** — authorise a separate metric-contract instrument for the prose |
| 2 | **D-3** — whether to amend `W11-EQ` §4 by supersession |
| 3 | **Merge PR #699** |

---

## 14. Exclusions and refusal conditions

### 14.1 Not granted

Any other `IM-00x` row or decision flag; any other sector; editing the three v3 implementation files; editing
`IM_EXPENSE_RATIO_PCT` or its `(null,null)` range; `CERTIFIED_ENGINES*`, `EngineRegistry.ts`, `PA-B4-QUAL-01`,
`CURRENT_DATASET_SCHEMA`, `qualification/types.ts`, or any pin beyond §8.1's conditional group; certification,
registration, routing, live qualification or release; any new derivation, line item, dataset schema, **engine
input** or **`OperatingMetricRecord` field**; changing `allowClosingBalanceRatioDerivations` or any policy
floor; **any other `G-3` tranche**; rewriting `W11-EQ`, `PA-PH-A-07` or `PA-W11-SCORE-07`; introducing a source
document.

### 14.2 Refusal conditions

Stop and report rather than widen if:

1. The correction would change any **score** or **boundary**.
2. §11.4 shows a pin moved outside §8.1's conditional group.
3. A passing test fails for a reason other than the intended assertion.
4. D-1 is executed without its own instrument.
5. Any step would touch a v1.0.0 or v2.0.0 file.
6. Any step would add a field to `OperatingMetricRecord` or an input to the v3 engine.
7. Ratification is invoked to justify `optional` or `period`.
8. More than one mapping row would change.

### 14.3 Preservation obligations

Retain the v3 implementation and its tests unchanged; preserve v1/v2 byte identity including
`100 − min(100, 2 × value)`; preserve all other sector mappings; preserve passing guarantees and **A13 Rev 9**;
do not revert broad changes merely to reduce the changed-file count.

---

## 15. Effective date and execution conditions

**Effective on the date recorded as executed.**

### 15.1 Activation prohibition

No path in §8 may be written until: explicit Authority instruction; this instrument recorded as executed; a
workspace verified at `ec8e47cb`; and §11.4 performed.

### 15.2 Merge condition

**PR #699 remains OPEN and unmerged.** Ratification alone does not authorise merge.

---

## 16. Execution record — 2026-12-08

### 16.1 Workspace

Executed in an **isolated clone** at `/tmp/w11es-work` checked out at `ec8e47cb`. The pre-existing local
workspace (HEAD `4bc9974`, 218 dirty entries) was **not touched**, not reset, not cleaned, not recovered.

### 16.2 §11.4 pin comparison — **MATCHED**

| | Value |
| :--- | :--- |
| Recomputed `buildPinManifestCurrentV9()` | `20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41` |
| Rev 9 of record | `20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41` |
| Entries | 24 / 24, zero differing |
| **Result** | **MATCHED — zero conditional writes** |

**No file among F-1 … F-7 was created, modified or regenerated. Rev 9 is unchanged. No Rev 10 exists.**

### 16.3 Corrections applied

| Path | Operation | Lines |
| :--- | :--- | ---: |
| `mapping.ts` | `optional: false → true` | +1 / −1 |
| `mapping.ts` | delete `period:` override | −2 |
| `docs/…/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` | regenerated by generator | 1 row changed |

### 16.4 Verification results

| Gate | Result |
| :--- | :--- |
| `tsc --noEmit` | **1 pre-existing error**, unrelated (`UtilitiesScoreEngineV3.ts`, introduced by `W11-ED`, untouched here) |
| Investment suite (`test:iid`) | **2150 tests, 2149 pass, 1 fail** — the single failure is the pre-existing S4-R3 host-path assertion |
| `g3-insurance-im007` | **15 / 15 pass** (12 original + 3 added) |
| `w10IssuerEngineMapping` | **17 / 17 pass** (16 + 1 added) |
| `np12-n4` (A13) | **51 / 51 pass** |
| Negative control | **8 / 8 pass** |
| `w11-dc-check` | **PASS — 91 checks** |
| `w11-dd-check` | **PASS — 174 checks** |
| `w11-de-check` | **PASS — 104 checks** |
| `w10-reconciliation-check` | **PASS — 116 rows · G 66 / A 37 / R 13** |

### 16.5 Semantic verification

| Claim | Result |
| :--- | :--- |
| v3 bands unchanged | `0 → 90`, `14.99 → 90`, `15 → 75`, `19.99 → 75`, `20 → 60`, `29.99 → 60`, `30 → 40`, `50 → 40` ✅ |
| v1 ≡ v2 frozen | identical composites across all probe points ✅ |
| `optionalInInterface` | `true` ✅ |
| `period` | refusing `ANNUAL` text ✅ |
| Scores changed by this instrument | **none** ✅ |

### 16.6 Pre-existing conditions recorded, not caused by `W11-ES`

| Item | Status | Origin |
| :--- | :--- | :--- |
| `tsc` error `UtilitiesScoreEngineV3.ts(56)` — `UtilitiesInput` used but never imported | **Pre-existing** | `W11-ED` (`45c032a4`); untouched by `ec8e47cb`; outside `W11-ES` §14.1 scope |
| `w11-dc-v3-engine-acceptance.test.ts` — 5 failures pinning Revision 5/15 paths while the manifest is Rev 9/24 | **Pre-existing** — reproduces identically at parent `e2be764` | Legacy W11-DD/W11-DS suite; superseded expectations |
| `s4R3CandidateBuild.test.ts` — hard-codes the absolute path `/home/user/iips-review-recovered` | **Environmental** — an artefact of executing in a clone at a different path | Recorded, not a regression |

**None of the three is caused by `W11-ES`, and none was altered by it.**

---

## 17. Sufficiency

**Sufficient for two things:** (1) to regularise `ec8e47cb` — all 27 paths accounted for, one class each,
subtotals summing to 27; (2) to authorise and execute the narrow correction — 3 primary paths, 1 modification
and 2 deletions in one row of one file.

**Not sufficient to:** amend the metric prose (**D-1 separate instrument**); enforce the basis condition
(**D-2 impossible at this layer**); rewrite `W11-EQ` §4 (**D-3 reserved**); certify, register, route or
qualify; authorise any other `G-3` tranche; restore the local workspace.
