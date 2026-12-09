# W11-ED — `G-3.Utilities` `peRatio` Implementation Record

**Grant:** `PHASEA-IMPL-G3-UTILITIES-PERATIO-V3` · `IRR-W11-G3-UTILITIES-PERATIO-2026-12-08`
**Score decision:** `PA-W11-SCORE-04` · `IRR-W11-UTIL-PERATIO-SCORES-2026-12-08` (separate — see `W11-EC`)
**Date (UTC):** 2026-12-08 · **Baseline:** `6b91527` · PR #699 OPEN, unmerged

---

## 1. Scope delivered

Exactly one G-3 row: **`sector.utilities::peRatio`** (item #6 of 12).

| | before | after |
| :--- | :--- | :--- |
| mapping status | `CONFLICT` | **`DERIVED`** |
| bound source | `none` (frozen path read `UM-003-leverage`) | `PE_RATIO_X` |
| band family | `UM-003-leverage` (`3 / 4.5 / 6`, descending) | **`UM-PE-RATIO`** (`<12 / 12–18 / 18–25 / >25`) |
| score ladder | 90 / 75 / 55 / 30 — *by accident, on leverage thresholds* | 90 / 75 / 55 / 30 — **by decision, on a P/E ladder** |

The v2.0.0 behaviour was the defect: `UtilitiesScoreEngineV2.ts:L126` passes `peRatio` into `UM-003-leverage`, so
`>6×` scored 30 regardless of valuation — *"any normal utility trading at `10–30× P/E` scores `30` (floor!)"*
(`W10-62` L380). The v3 ladder restores a valuation ladder while leaving `debtEbitda` on the leverage family.

## 2. Why `DERIVED` and not `MAPPED`

The grant's shorthand said `CONFLICT → MAPPED`. `MAPPED` is not a lawful state for this row, and the difference
is **asserted**, not stylistic:

- `tests/investment/w10IssuerEngineMapping.test.ts` — a `MAPPED` row whose source is not an `OPERATING_METRIC`
  must be an enum selector kind (`ISSUER_SUBSECTOR`, `ISSUER_ARCHETYPE`, …) **and** carry `engineUnit: 'ENUM'`.
  A `MAPPED` row sourced from `PE_RATIO_X` fails that assertion.
- The registry holds **0** derivation-sourced `MAPPED` rows against **52** `DERIVED`.
- `G-3.Materials` set the precedent: `MM-004`/`MM-008` moved `CONFLICT → DERIVED`.

`DERIVED` is the stronger statement — it names the derivation and enumerates its required inputs. **No record
in this tranche claims `MAPPED`.**

## 3. Files

**Added (3, all `A`, no existing v1.0.0/v2.0.0 file edited):**

| path | purpose |
| :--- | :--- |
| `src/sector-engines/utilities/utilities-calibration-3.0.0.json` | v3.0.0 declaration: all six v2.0.0 families, five segment profiles, `regulatoryPostureRisk`, `verdictMapping` carried forward unchanged; `UM-PE-RATIO` added |
| `src/sector-engines/utilities/calibration/UtilitiesCalibrationV3.ts` | typed loader with fail-at-load guards (§4) |
| `src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts` | the engine; one functional change against v2.0.0 |

**Modified:** `mapping.ts` (one row) · `tests/investment/g3-utilities-peratio.test.ts` (new, 53 tests) ·
`phase-a-band-free-mappings.test.ts` (allowlist 5 → 6; `peRatio` removed from the stays-`CONFLICT` list) ·
`g3-materials-mm004-mm008.test.ts` (still-held list now expects `DERIVED`) ·
`w10IssuerEngineMapping.test.ts` (99 mapped-or-derived; 17 blocked; clean engines 4 → 5) ·
`np12-n4-screen-producer.test.ts` (A13 **Revision 6**, 18 pins) · `scripts/w10-reconciliation-check.ts` and the
`W10-REQUIRED-INPUT-RECONCILIATION` document + CSV artifact (62/37/17) · `scripts/w11-dc-check.ts`,
`w11-dd-check.ts`, `w11-de-check.ts`, `lib/w11dcEvidence.ts`, `lib/w11deGate.ts` (Revision 6 plumbing).

## 4. The loader's guards

Each is a fail-at-load rule, so a broken generation cannot reach scoring:

1. `UM-PE-RATIO` and `UM-003-leverage` must both exist.
2. The two ladders **must differ** — if a future edit collapsed them, `peRatio` would silently score on
   leverage thresholds again while every structural assertion still passed.
3. `governance.status` must be `PENDING_VERIFICATION`, `liveQualificationAllowed` must be `false`, `certified`
   must be `false`.

## 5. The `band()` operator — one subtlety worth stating

The approved `UM-PE-RATIO` intervals are half-open on the lower bound (`12 ≤ x < 18`), while all six inherited
families are written `lt / range / range / gt` with `range` **inclusive at both ends**. Changing `range` to
half-open would have left every inherited upper boundary (`45`, `6`, `8`, `20`, `35`, `300`) matching **no**
band. `gte` was therefore added for the new family only; `range` is unchanged.

The ladder is declared first-match-wins, ordered `gt 25 → 30`, `gte 18 → 55`, `gte 12 → 75`, `lt 12 → 90`, which
is monotone and gap-free on `x ≥ 0`. Every inherited boundary is probed in the test suite.

## 6. Segment selectors — unresolved, and deliberately untouched

`peRatio` is **not** in the `PA-PH-A-01 §8.1(2)` `SAIDI`/`rateBaseGrowth` applicability matrix, `valuation` is
100 % of one band reading with no segment multiplier, and `Q-GAP-3` therefore does not block this row. No
selector, segment map or taxonomy value changed; the closed 5-segment vocabulary and its fail-closed
behaviour are preserved.

**One directed delta, recorded rather than silent.** `multi-utility` `saidi` is now **fail-closed**
(`FIELD_SELECTOR_UNRESOLVED`). `§8.1(4)` governs that decision through a V6 `IssuerRecord` attribute
`hasElectricDistribution` which **does not exist** in this codebase. v2.0.0 permitted the NA outright, which
would exempt a multi-utility *with* distribution assets from SAIDI — the very outcome `§8.1(4)` forbids when
the attribute is `undefined | null`. `gas-distribution`, `water-utilities` and `ipp-merchant` are unchanged.

## 7. A13 Revision 6

`PA-W11-A13-V3-MANIFEST` **Revision 6**: 15 → **18** A-only v3.0.0 pins, three additive files, **no existing
pin moved**. Artifact `docs/integration/artifacts/w11-ed-2026-12-08/v3-a13-pin-manifest-rev6.json`
(digest `3aaf2ab3…`), superseding Revision 5 (`48e70f91…`, frozen in `w11-ds-2026-12-08/`). Generated by
`scripts/w11-ed-evidence.ts`; the supersession rule holds — a new generation writes a new directory, never an
overwrite.

**Consequence, and it is not cosmetic:** the `PA-W11-VER-01` gate specification embeds the manifest digest and
path count, so Revision 6 reissues it. Gate spec `dc12ba7e…` → **`26cd6e498d802bfc3b2f21779722a990b33df4d4dbf0c3822619ddafcf6e26ed`**.
**The outcome does not move: `NOT PASSED — GATE NOT ENTERED`**, every engine 7/8, `E-06` blocking.
The frozen W11-DD validation evidence is asserted as recorded and is **not** rebuilt against Revision 6 —
rebuilding would re-attribute W11-DD's measurements to W11-ED.

## 8. Consequences, stated as mapping facts

- Reconciliation **61/37/18 → 62/37/17**.
- Blocked REQUIRED inputs **18 → 17** (7 UNMAPPED + 10 CONFLICT).
- Structurally unblocked engines **4 → 5**; `utilities` joins banking, capital markets, healthcare, industrials.

**None of this is a qualification claim.** "Structurally unblocked" means every REQUIRED row names a governed
source. It does not mean the engine is usable: the v3 generation is `PENDING_VERIFICATION`, uncertified, not
routable, and `PA-B4-QUAL-01` Option `Q-1 NOT PASSED` stands. The other eleven Utilities rows and the `Q-GAP-3`
selectors remain open.

## 9. Checks

`w10-reconciliation` **PASS** · `w11-dc` **91** · `w11-dd` **153** · `w11-de` **104** · A13 `np12-n4` **51/51** ·
`g3-utilities-peratio` **53/53** · `phase-a-band-free` **9/9** · `g3-materials` **32/32** ·
`g3-capital-markets` **22/22** · `w10IssuerEngineMapping` **16/16** · `s4r6` **25/25**.

## 10. Not done, on purpose

No other Utilities row; no new or changed band outside the four authorised scores; no selector resolution; no
other sector; no Auto, `AU-002` or `AU-007` change; no certification, registration, live qualification or
routing; no `PE_RATIO_X` edit; no IPD write; no source document committed; no Materials or Capital-Markets
work repeated.
