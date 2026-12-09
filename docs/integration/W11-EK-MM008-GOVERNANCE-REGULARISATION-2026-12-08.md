# W11-EK — Governance Regularisation: `MM-008` band provenance and decision attribution

**Decision ID:** `PA-W11-SCORE-06`
**Authority Action ID:** `IRR-W11-MM008-GOVERNANCE-REGULARISATION-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `7803eab` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Raised by:** `W11-EI-G3-ENERGY-GRANT-PACKAGE-2026-12-08.md` §1.4 and §8.3

---

## 1. What this decision regularises

`W11-EI` §1.4 recorded a defect in how the completed `G-3.Materials` tranche attributes its authority. This
decision corrects the **attribution**. It changes **no behaviour, no calibration value, no score, no test**.

### 1.1 The defect, stated exactly

`W11-DO-G3-MATERIALS-GRANT-2026-12-08.md` §1 states that its `MM-008` ladders are:

> *"transcribed verbatim from `PA-PH-A-06 §12.1` as recorded in the approved policy table
> `W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` lines 107 and 109"*

Two things are wrong with that sentence:

1. **Lines 107–109 are in §2**, whose heading is *"**Recommended** Per-Input Treatment (`Retain` / `Replace` /
   `Remove` / `Conditionally Scoped` / `Explicit NA Rule`)"*. It is a **recommendations** table, not an
   approved-policy table. Calling it "the approved policy table" misrepresents it.
2. **`PA-PH-A-06 §12.1(1)` does not contain those numbers.** It directs that the bands be "appropriate to the
   `steel`/`aluminium`, `cement`, and `diversified` materials subsegments" and leaves the values to be set.
   `§12.1(5)` forbids inferring them.

Independently, `W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md` §6.2 lists
*"Materials `MM-008` EV/EBITDA, per subsegment"* with band values *"not enumerated"* and status
**"NOT APPROVED — evidence + PA decision"** — the same status it assigns to `EM-ROCE`. `W11-DO` nowhere
acknowledges §6.2.

**The consequence:** the shipped `MM-008` calibration rested on a citation that does not support it, while the
values themselves were in fact authorised by the PA's explicit instruction of 2026-12-08 to implement
`G-3.Materials` covering `MM-004` and `MM-008`. **The authority existed; the attribution was wrong.**

## 2. What the PA records

1. **The user separately and explicitly approved `G-3.Materials` implementation covering `MM-004` and
   `MM-008`**, by instruction of 2026-12-08. That instruction is the operative implementation authority for
   the Materials tranche.
2. **The `MM-008` scoring ladders already implemented remain approved, unchanged.** The four subsegment
   ladders shipped in `materials-metals-calibration-3.0.0.json` are ratified by *this* record and by the
   2026-12-08 instruction — **not** by `PA-PH-A-06 §12.1`.
3. **The recommendations table in `PA-PH-A-06` must not be misrepresented as the approval authority.**
   `W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET` §2 is a recommendation, wherever it is cited.
4. **Governance attribution and decision references are corrected** — prospectively in the surviving
   documents, and by this record for the shipped tranche.
5. **No `MM-008` calibration, score, engine behaviour or test is changed.**
6. **The completed Materials tranche is not reopened or reversed.** It stands.

## 3. The ratified `MM-008` ladders (unchanged)

Recorded here so the authority and the values sit in one place. These are the values already shipped; this
table ratifies them, it does not amend them.

| subsegment | ladder (descending score) |
| :--- | :--- |
| `steel` | `<5 → 90` · `5–7.5 → 75` · `7.5–10 → 55` · `≥10 → 35` |
| `aluminium` | `<5 → 90` · `5–7.5 → 75` · `7.5–10 → 55` · `≥10 → 35` |
| `cement` | `<8 → 90` · `8–12 → 75` · `12–16 → 55` · `≥16 → 35` |
| `diversified` | `<5 → 90` · `5–8 → 75` · `8–11 → 55` · `≥11 → 35` |

`steel` and `aluminium` share one ladder because the recommendation groups them ("`steel` & `aluminium`"),
and they are declared separately in the calibration so a future divergence is a visible edit rather than a
silent inheritance. **That design is preserved.**

## 4. What changes in the documents, and what does not

### 4.1 Corrected prospectively (annotations only, no value changes)

| Document | Correction |
| :--- | :--- |
| `W11-DO-G3-MATERIALS-GRANT-2026-12-08.md` §1 | citation corrected: the values are the PA's 2026-12-08 implementation authorisation, recommended at `QGAP2/QGAP3` §2, ratified by `PA-W11-SCORE-06` — **not** "the approved policy table" and **not** `§12.1` |

### 4.1a Why `W10-ISSUER-TO-ENGINE-MAPPING` is *not* hand-edited

The `MM-008` row in `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` carries the same defective
attribution. It was **deliberately not corrected by hand**, for a concrete reason:

**that document is a generated artefact.** `tests/investment/w10IssuerEngineMapping.test.ts` (test 10,
*"the published matrix is generated from this registry, byte for byte"*) regenerates it from the mapping
registry and asserts byte equality. A hand-edit makes it **stale** and fails the suite — which is exactly what
happened when this record first attempted the edit (observed: 16/16 → 15/16, `"…is stale; regenerate it from
the registry"`). Reverting restored 16/16.

The correct route is therefore the repository's established regeneration process, which is a **Materials
registry** change and so falls outside this governance-record tranche. It is recorded here as pending work,
not silently skipped:

> **Pending (not done here):** add the `PA-W11-SCORE-06` attribution to the `MM-008` row's `calibration` text
> in `src/investment/qualification/mapping.ts`, then regenerate the matrix with the established script. This
> touches the Materials registry and requires the Materials tranche's regeneration authority, so it is *not*
> performed under a documentation-only governance record.

**No calibration file, engine file, mapping status, test or score is edited.** The `MM-004` row is unaffected
in every respect: its boundaries were genuinely approved in `PA-PH-A-06 §12.1(2)` and its scores by
`PA-W11-SCORE-01`, and that attribution was already correct.

### 4.2 Not corrected

`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET` §6.2 is **left byte-identical**. It is a historical record of
what was *not* approved as at 2026-12-04, and it was correct on that date. Rewriting history to make an old
statement look prescient would be worse than the original defect. This record supersedes it **prospectively**
rather than editing it.

The same applies to `PA-PH-A-06`, the `W10-PHASEA-QGAP2-QGAP3` packet, and the tracker's historical entries:
**none is edited.**

## 5. Why `MM-004` is unaffected

The defect is specific to `MM-008`. `MM-004`'s boundaries `<8 / 8–14 / 14–20 / ≥20 %` appear in the
**operative ruling** `PA-PH-A-06 §12.1(2)` itself, and the Impl-Authority §6.2 table lists them as
**"APPROVED (`PA-PH-A-06`)"**. Its scores came from `PA-W11-SCORE-01`. **No correction is needed or made.**

This distinction is worth stating because a sloppy regularisation would "fix" both rows and thereby
understate what `PA-PH-A-06` actually approved. `MM-004`'s provenance was always sound.

## 6. Consequences recorded

- Ratifies the **twelve integers** already shipped across four `MM-008` ladders, with **zero behaviour change**.
- Corrects a citation, not a decision. No approval is created, inferred or back-dated; the operative
  approval is the PA's explicit 2026-12-08 instruction, now recorded.
- Does **not** reopen `W11-DO`, revert any Materials row, or alter the `G-3` count. Materials remains
  **2 of 12** rows complete, and `G-3` remains **4 of 12**.
- Does **not** touch `MM-002`, `MM-007`, `MM-005`, `MM-006` or any other Materials row.
- Does **not** authorise Energy. `PA-W11-SCORE-05` is separate.
- Grants no certification, registration, live qualification or routing.

## 7. Independence of decision IDs

`PA-W11-SCORE-06` is a **governance regularisation**, not a score decision in the `SCORE-01`/`02`/`04`/`05`
series sense: it authorises no new numeric value, because the values already shipped and already had the
PA's authority. It is numbered in the same series to keep the PA decision trail linear and searchable.

| ID | Instrument | Scope |
| :--- | :--- | :--- |
| `PA-PH-A-06` | policy | Energy + Materials **metric bindings** — byte-identical |
| `PA-W11-SCORE-01` | score ratification | three W11-DD ladders — unchanged |
| `PA-W11-SCORE-02` | score decision | `CM-001` AUM bands — unchanged |
| `PA-W11-SCORE-04` | score decision | Utilities `UM-PE-RATIO` scores — unchanged |
| `PA-W11-SCORE-05` | score decision | Energy `EM-ROCE` + `EM-EV-EBITDA` scores — separate record |
| **`PA-W11-SCORE-06`** | **governance regularisation** | **Materials `MM-008` attribution** — this record |
