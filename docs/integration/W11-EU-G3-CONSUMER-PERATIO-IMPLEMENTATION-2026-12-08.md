# W11-EU — `G-3.Consumer` `peRatio` Implementation Record

**Grant:** `PHASEA-IMPL-G3-CONSUMER-PERATIO-V3` · `IRR-W11-G3-CONSUMER-PERATIO-2026-12-08`
**Score decision:** `PA-W11-DK-01` **D-4** (already approved and implemented — see §2)
**Policy basis:** `PA-PH-A-05` §11.1(5)
**Date (UTC):** 2026-12-08 · **Baseline:** `6fecf104` · PR #699 OPEN, unmerged

---

## 1. Scope delivered

Exactly one G-3 row: **`sector.consumer::peRatio`** — item #8 of 12.

| | before | after |
| :--- | :--- | :--- |
| mapping status | `CONFLICT` | **`DERIVED`** |
| bound source | `none` (*"no canonical P/E metric; frozen consumption applies leverage bands"*) | **`PE_RATIO_X`** |
| band family | `CM-003-leverage` (cross-wired) | **`CM-009-valuation`** |
| score ladder | 90 / 75 / 55 / 30 — *on leverage thresholds* | 90 / 75 / 60 / 40 — **on a P/E ladder** |

The declaration edit is **3 insertions / 3 deletions in 1 file**, and touches exactly three properties:
`status`, `source`, `calibrationImplication`. Every other property — `requirement`, `units`, `sourceUnit`,
`period`, `freshness`, `dataQuality`, `optionalInInterface` — is **byte-identical** and is pinned by `EU-4`.

### 1.1 Why the calibration prose had to change

It was not cosmetic and it was not permitted to leave it. The old sentence read:

> *"No market-multiple derivation is authorized for this input… The frozen scoring reads `peRatio` through the
> `CM-003-leverage` family."*

After the edit that sentence would have been **false twice over**: a derivation *is* now authorised, and the
scoring has read `CM-009-valuation` since `W11-DL` D-4 was implemented. Leaving stale prose in a declaration
whose status had just changed would have made the registry describe a state that does not exist. `EU-3` asserts
both withdrawn sentences are absent and both current citations are present.

---

## 2. Authority — what this grant did and did NOT authorise

This distinction governed the whole tranche and is recorded because it is the easiest thing to misstate.

| Element | Authority | Status |
| :--- | :--- | :--- |
| `CM-009-valuation` scores `90 / 75 / 60 / 40` | `PA-W11-DK-01` **D-4** | **APPROVED and IMPLEMENTED** before this grant (`CM-R2` CLOSED) |
| Band boundaries `<12 / 12–20 / 20–32 / >32` | `PA-PH-A-05` §11.1(5) | APPROVED (policy) |
| The `PE_RATIO_X` derivation itself | pre-existing contract + resolver | Already implemented |
| **Mapping registry admission** (`CONFLICT → DERIVED`) | **`W11-EU`** | **Granted here, and only here** |

**`W11-EU` created no score, no band, no calibration, no derivation, no engine and no resolver behaviour.**
It performed a **registry admission** of a row whose scoring authority already existed. The live engine
(`EngineRegistry.ts:544–567`, profile `consumer-calibration-3.0.0`) was already producing `90/75/60/40`
and passing `AC-03`/`AC-04` **before** this change; `EU-12`/`EU-13` pin that unchanged behaviour.

**`W11-ED` is precedent, not authority.** It authorised the *Utilities* row. It never authorised the Consumer
row, and `W11-EU` does not inherit from it. Likewise `PA-PH-A-05` is **policy-only** — §11.2 grants **ZERO**
implementation authority — so it supplies the boundaries but not the admission.

**`D-3` remains undischarged and `W11-EQ` §4 is unamended.** Nothing in this record actioned it.

---

## 3. Why `DERIVED` and not `MAPPED`

The grant shorthand said `CONFLICT → MAPPED`. `MAPPED` is not a lawful state for this row:

- `w10IssuerEngineMapping.test.ts` requires a `MAPPED` row whose source is not an `OPERATING_METRIC` to be an
  enum selector kind with `engineUnit: 'ENUM'`. A `MAPPED` row sourced from `PE_RATIO_X` fails that assertion.
- The registry holds **0** derivation-sourced `MAPPED` rows against **52+** `DERIVED`.
- `G-3.Materials` set the precedent (`MM-004`/`MM-008` → `DERIVED`); `W11-ED` and `W11-EL` followed it.

`DERIVED` is the stronger statement: it names the derivation and enumerates its required inputs. **No record in
this tranche claims `MAPPED`.**

---

## 4. Files

**Core change (1):**
- `src/investment/qualification/mapping.ts` — consumer `peRatio` row: `status`, `source`, `calibrationImplication`.

> **Path correction.** The instrument named `src/investment/mapping.ts`. That file **does not exist**; the
> registry lives at **`src/investment/qualification/mapping.ts`**. The grant was executed against the real
> path, which is the same file `W11-ED` edited.

**Tests (1 added, 7 updated):**
- **Added** `tests/investment/g3-consumer-peratio.test.ts` — **15 assertions**, the dedicated suite for this row.
- `phase-a-band-free-mappings.test.ts` — consumer `peRatio` removed from the stays-`CONFLICT` list; `DERIVED` pinned.
- `w10IssuerEngineMapping.test.ts` — pinned totals `103 → 104`, `13 → 12`.
- `g3-utilities-peratio.test.ts` — **2 W11-ED containment guards** that asserted Consumer was untouched.
- `g3-materials-mm004-mm008.test.ts` — HOLD list carried the same Consumer containment.
- `w11-db-batch5-implementation.test.ts` — blocked count `13 → 12`, CONFLICT `7 → 6`.
- `w11IssuerEngineExecution.test.ts` — published limitation *"13 required inputs lack authorised sources"* → **12**.
- `w10-reconciliation-negative-control.test.ts` — mutation fixtures re-based on the new sentence.

**Gates / artifacts (5):**
- `scripts/w10-reconciliation-check.ts` — pins `13 → 12`, CONFLICT `7 → 6`.
- `scripts/w11-dc-check.ts` — totals pin, plus a corrected heading-drift guard (see §7.2).
- `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` — 7 coordinated edits.
- `docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv` — the `sector.consumer` row.
- `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` — **regenerated** from the registry by
  `scripts/generate-w10-mapping-doc.ts`, never hand-edited.

**Not touched:** `resolve.ts` · both Consumer engines · `consumer-calibration-3.0.0.json` · `operatingMetrics.ts` ·
`lineItems.ts` · `EngineRegistry.ts` · the A13 manifest · `W11-ED`/`W11-ES`/`W11-ET` records.

---

## 5. Test results

| Suite / gate | Result |
| :--- | :--- |
| `g3-consumer-peratio` (**new**) | **15 / 15** |
| `phase-a-band-free-mappings` | **9 / 9** |
| `w10IssuerEngineMapping` | **17 / 17** |
| `g3-utilities-peratio` | **53 / 53** |
| `g3-materials-mm004-mm008` | **32 / 32** |
| `g3-insurance-im007` | **15 / 15** |
| `w11-db-batch5-implementation` | **33 / 33** |
| `w11IssuerEngineExecution` | **36 / 36** |
| `w10-reconciliation-negative-control` | **8 / 8** |
| `np12-n4-screen-producer` (A13) | **51 / 51** |
| `w10-reconciliation-check` | **PASS** |
| `w11-dc-check` | **PASS — 95** |
| `w11-dd-check` | **PASS — 174** |
| `w11-de-check` | **PASS — 104** |
| `test:iid` (whole investment suite) | **2172 tests · 2171 pass · 1 fail** |

### 5.1 The eight required test areas, and what each actually proved

| Area | Assertions | Result |
| :--- | :--- | :--- |
| Successful `PE_RATIO_X` resolution | `EU-5` | `(100 × 10) ÷ 50 = 20` |
| Schema gate | `EU-6` | **V6 *and* V5 resolve; V4 and V3 refuse** (see §6.1) |
| Zero earnings | `EU-7` | `FIELD_ZERO_DENOMINATOR`, value `null` |
| Negative earnings | `EU-8` | `FIELD_NEGATIVE_BASE`, value `null` |
| Missing earnings | `EU-9` | refused, no neutral substitution |
| Nil earnings | `EU-10` | `FIELD_NIL_NOT_ZERO` — a nil is never a denominator |
| Consolidated scope | `EU-11` | `ENGINE_NO_CONSOLIDATED_PERIOD` (see §6.2) |
| `CM-009-valuation` boundaries + monotonicity | `EU-12`, `EU-13` | 11 boundary probes; monotone across 1–60 |
| Consumer scoring preserved | `EU-14`, `EU-15` | all seven other ladders byte-identical; 8 families |

**`EU-1`–`EU-4` additionally pin the transition itself:** `DERIVED` on `PE_RATIO_X`, `fcfYield` still
`CONFLICT`, both stale sentences gone, and no non-authorised property moved.

---

## 6. Two measured facts that contradicted the assumption

Both were discovered by probing the live resolver, not by reasoning about it. Both are **pre-existing
behaviour that this grant neither created nor changed**, and both are pinned so the record states what is
rather than what was expected.

### 6.1 `PE_RATIO_X` resolves on V5 as well as V6

`PE_RATIO_X` is registered as a **V6 operating metric** (`METRICS_INTRODUCED_BY_V6`), which invites the
conclusion that a V5 dataset must refuse. **It does not.** The derivation's two inputs are **V5-era line
items** — `SHARES_OUTSTANDING` was introduced *in V5* and `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS` is older —
and `smuggleProbeV6` rejects only **V6-introduced line items**. On a V5 dataset there is therefore nothing to
smuggle, and the derivation lawfully resolves.

Measured on the live resolver:

```
V6 -> RESOLVED 20 []          V5 -> RESOLVED 20 []
V4 -> UNSUPPORTED null [FIELD_SOURCE_UNSUPPORTED]
V3 -> UNSUPPORTED null [FIELD_SOURCE_UNSUPPORTED]
```

`EU-6` pins all four outcomes. **The refusal boundary is V4, not V5.** This is a property of the resolver's
schema model, recorded here because it is the opposite of the intuitive reading and would otherwise be
mis-stated in a future tranche.

### 6.2 The scope refusal fires one layer above the derivation

`EU-11` expected `FIELD_SCOPE_MISMATCH` from inside the `PE_RATIO_X` branch. A STANDALONE filing instead
returns **`ENGINE_NO_CONSOLIDATED_PERIOD`**: the engine finds no consolidated period at all, so the refusal
happens **before** the derivation is reached. The containment is therefore *stronger* than the branch-level
guard — the field never becomes computable in the first place. `EU-11` accepts either code and pins the
measured one.

---

## 7. GRA reconciliation

| | before | after |
| :--- | ---: | ---: |
| registry REQUIRED | 116 | **116** |
| registry authorised | 103 | **104** |
| registry blocked | 13 (6 UNMAPPED + 7 CONFLICT) | **12 (6 UNMAPPED + 6 CONFLICT)** |
| CSV GREEN | 66 | **67** |
| CSV AMBER | 37 | **37** |
| CSV RED | 13 | **12** |

`67 + 37 + 12 = 116`. **Clean engines stay at 7** — Consumer does **not** join them, because `brandLoyalty`
remains `UNMAPPED` and `fcfYield` remains `CONFLICT`.

### 7.1 Note on the rows the instrument did not name

The grant named the mapping row, its tests and the gates. It did not name the reconciliation **document**
(`W10-REQUIRED-INPUT-RECONCILIATION-…`), which publishes the same counts in five places: a field row, a
per-engine row, a section heading, a summary block and a totals row. Each was updated **because the gate
rejects a document that disagrees with the registry** — leaving them stale would have failed `W10-EU`'s own
verification. All 7 edits are the same one-row move.

### 7.2 A check that was itself defective — found, not sought

`w11-dc-check.ts` carried a heading-drift guard that blacklisted the bare pair `🟡 3 · 🔴 2`. That pair
described **Technology before `W11-DO`** — but it is *also* the correct current value for **Consumer after
this grant**. The unscoped pattern therefore reported a **false positive on accurate content**.

This is the `W10 reconciliation` negative-control lesson repeating exactly: *a check that has never been seen
to fail is indistinguishable from a check that cannot fail* — and its inverse, *a check that matches too
broadly fails on correct data*. The guard was rescoped **per engine**, so every known stale value is still
rejected (`🟡 0 · 🔴 6` for Consumer's pre-`W11-DB` heading, `🟡 3 · 🔴 2` for Technology, etc.) while the
collision is gone. `w11-dc` went **91 → 95 checks**, all PASS.

**Nothing was silenced.** The guard still fails on every stale heading it was built to catch; it now names the
engine, which is what it always meant.

---

## 8. Denominator refusal evidence

Unlike Insurance `IM-007` — where `W11-ET` had to record that the quotient is stored without its terms and
`GWP = 0` is therefore **not enforceable at this layer** — `PE_RATIO_X` **is** refused in code, because its
denominator *is* a record field.

`resolve.ts` (the `PE_RATIO_X` branch) refuses, in order:

1. `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS` nil → **`FIELD_NIL_NOT_ZERO`** (`EU-10`)
2. imputed → **`FIELD_INVALID`** — imputed observations are refused by policy
3. absent / non-finite → **`FIELD_DERIVATION_INPUT_MISSING`** (`EU-9`)
4. `=== 0` → **`FIELD_ZERO_DENOMINATOR`** (`EU-7`)
5. `< 0` → **`FIELD_NEGATIVE_BASE`** (`EU-8`) — *"a loss-making issuer has no meaningful P/E multiple and the
   ratio is never inverted"*

So a loss-making Consumer issuer **cannot** be scored as a cheap multiple. The dangerous case — a negative
earnings figure inverted into an attractive P/E — is closed at the resolver, not merely described in prose.
**This is enforcement, and this record says enforcement only where code refuses.** The calibration prose that
states the same rule is **prose**, and is not counted as a control.

---

## 9. A13 pin — unchanged

| | |
| :--- | :--- |
| manifest | `artifacts/w11-eq-2026-12-08/v3-a13-pin-manifest-rev9.json` |
| digest (declared) | **`20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41`** |
| entries | **24** |
| revision | **9** |
| git status of manifest | **unmodified** |
| `np12-n4-screen-producer` | **51 / 51** |

**No pin moved and no Rev 10 was created.** This is the expected outcome: the manifest pins *engine,
calibration and derivation* sources, and this grant changed only a **mapping declaration** — no engine, no
calibration, no derivation, no resolver. A mapping edit that moved the pin would have been evidence that the
edit had reached further than authorised.

---

## 10. Baseline exceptions — none repaired, none hidden

1. **`tsc` — exactly 1 error, pre-existing.** `UtilitiesScoreEngineV3.ts(56)` uses `UtilitiesInput` without
   importing it (`TS2552`, suggests `UtilitiesInputV3`). Introduced by `W11-ED`; outside this scope and
   intentionally not repaired. **The count is unchanged by this tranche — 1 before, 1 after.**
2. **`s4R3CandidateBuild` — 9 pass / 1 fail.** Hard-codes `/home/user/iips-review-recovered`. **Verified
   pre-existing at the clean baseline:** with this tranche stashed, the suite still reports **9 pass / 1 fail**.
3. **`w11-dc-v3-engine-acceptance` — 5 fail.** Pins Revision 5 / 15 paths against the live Revision 9 / 24
   manifest. Unrelated to this change.

**The baseline is not green and is not reported as green.** `test:iid` is **2172 / 2171 / 1**, and the single
failure is exception (2). Before this tranche it was **2157 / 2156 / 1** — the same one failure, with **15 new
tests added** by this grant.

---

## 11. Preserved

- `resolve.ts`, both Consumer engines, `consumer-calibration-3.0.0.json`, `operatingMetrics.ts` — **untouched**
- `PE_RATIO_X` definition and both refusal branches — **unchanged**
- the other seven Consumer band families — **byte-identical** (`EU-14`)
- `sector.consumer::fcfYield` `CONFLICT` · `brandLoyalty` `UNMAPPED` · clean engines **7**
- `W11-ED` / `W11-ES` / `W11-ET` records byte-identical
- `W11-EQ` §4 unamended · **D-3 not actioned, still undischarged**
- A13 **Rev 9** unchanged · manifest unmodified · **no Rev 10**
- no certification, no engine registration, no live qualification, no routing, no IPD write
- PR **#699** OPEN and unmerged

**GRA `116` registry · `104` authorised · `12` blocked (6 + 6).** **`G-3`: 9 of 12.** Remaining: telecom
`TL-002` (`CONFLICT`) and `TL-006` (`UNMAPPED`), consumer `brandLoyalty` (`UNMAPPED`) and `fcfYield`
(`CONFLICT`). **Next free tracker line: §16.498.**
