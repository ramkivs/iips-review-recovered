# W11-DV — `PA-W11-SCORE-03`: Formal Methodology Decision for the `SD-6` Auto Pillar Weights

**This is formal policy authority. It converts the `W11-DU` Option A proposal into binding method for the `SD-6` Auto row alone.**

| | |
| :--- | :--- |
| **Authority action ID** | `IRR-W11-SCORE-03-SD6-AUTO-PILLAR-WEIGHTS-2026-12-08` |
| **Instrument** | `PA-W11-SCORE-03` |
| **Deciding authority** | **Ramki** — sole owner, sole user, Principal / Program Authority |
| **Date (UTC)** | 2026-12-08 |
| **Decision class** | `SD-6` pillar-weight statement — **Auto row only**, no calibration values changed |
| **Input in scope** | `SD-6` Auto row (pillar weights for Auto `v3.0.0`) — **not** an input row; see §6 |
| **Supersedes** | nothing. `PA-W11-SCORE-01` (three W11-DD ladders) and `PA-W11-SCORE-02` (`CM-001` AUM bands) are untouched and neither extends here |
| **Builds on** | `D-8` (re-normalisation principle), `PA-PH-A-18` (`AU-007` removal; `profitability = 100% AU-004`) |
| **Proposal basis** | `W11-DU-SD6-AUTO-PILLAR-WEIGHT-VERIFICATION-2026-12-08.md` §5.1 / Appendix A (Option A, accepted verbatim) |

---

## 1. The decision, verbatim

The Program Authority approves the `SD-6` Auto pillar weights for Auto `v3.0.0`:

| Pillar | Weight |
| :--- | ---: |
| `quality` | **0.22** |
| `growth` | **0.18** |
| `risk` | **0.20** |
| `profitability` | **0.20** |
| `capitalEfficiency` | **0.10** |
| `valuation` | **0.10** |
| **Total** | **1.00** |

**`profitability` is composed of `100% AU-004`**, consistent with `PA-PH-A-18` item 2 and with the `D-8`
re-normalisation principle.

**These six values are the `v2.0.0` values already recorded in `automobile-calibration-2.0.0.json` → `weights`.
This decision *states* them; it introduces no new numeric value.** `SD-6` requires the weights to be *stated, not
inferred* — that requirement is what this instrument discharges, and nothing more.

---

## 2. What is authorised

**Policy statement only.** This instrument authorises:

1. **The six Auto `v3.0.0` top-level pillar weights** exactly as §1, recorded as stated method.
2. **The `profitability = 100% AU-004` composition** for Auto `v3.0.0`, as an application of `D-8` to the only
   remaining valid constituent of that pillar.
3. **The `SD-6` Auto row being recorded as decided** in `SD-6` and roadmap records.

**It authorises nothing else.** See §3.

---

## 3. What is explicitly NOT authorised

- **No per-segment weight maps.** `segments.oem` and `segments.supplier` are **NOT** decided. This matters
  materially: `segments.supplier.weights` differs from the top-level map (`0.25` `quality` / `0.15` `growth`
  versus `0.22` / `0.18`) and is **not read** by `v2.0.0` (`AutoScoreEngineV2` reads `calibration.weights` only).
  Whether Auto `v3.0.0` reads per-segment maps **at all** remains **undecided and expressly reserved**. A `v3.0.0`
  engine that began reading them would change the composite for every supplier-classified issuer; that change is
  **not** approved by this instrument.
- **No `AU-002` decision.** `AU-002` scoring bands are **`SD-3`**, out of scope, untouched. `AU-002` remains
  `CONFLICT`. **This decision does not make `sector.auto` policy-clean**, and any statement to that effect is
  wrong.
- **No `G-3.Auto` implementation authority.** This is a **methodology statement**, not a build authority. A
  `G-3.Auto` grant remains **separately required** and has **not** been given.
- **No implementation.** No Auto `v3.0.0` engine, calibration file, loader, mapping or test is authorised or
  created by this instrument.
- **No certification, registration, routing eligibility, qualification readiness or live qualification.** None is
  conferred or implied. No dataset is admitted and no issuer is scored.
- **No Telecom (`TL-007`) or Materials (`MM-007`) `SD-6` row.** Both remain **open**. `PA-PH-A-17` and
  `PA-PH-A-19` are referenced for consistency only and are **not** enacted, extended or reinterpreted here.
- **No other Auto row.** `AU-001`, `AU-003`–`AU-006`, `AU-008` keep their current mappings, bands and behaviour.
- **No other sector.** The seven other `v3.0.0` sectors are untouched.

---

## 4. Rationale recorded with the decision

- **The removal creates no arithmetic gap, so none may be invented.** `AU-007` sits *inside* the `profitability`
  pillar and is **not** an entry in the top-level weight map, which is keyed by pillar. Removing it leaves all six
  pillar weights untouched and the total at exactly `1.00`. Redistributing weight between pillars, or raising
  `profitability` above `0.20` to "compensate", would introduce numbers that `PA-PH-A-18` item 4 does not authorise.
- **`D-8` is satisfied, not bypassed.** `profitability` moves from `sAu004 * 0.6 + sAu007 * 0.4` to `sAu004` alone
  — a `0.6/0.4 → 1.0/0.0` re-normalisation. `AU-004` is the only remaining valid constituent, so its relative
  proportion is trivially `100%`. This is precisely the `D-8` principle, and it is independently what `PA-PH-A-18`
  item 2 states. **Two authorities agree.**
- **`D-8`'s stated precondition has been discharged.** `D-8` withheld finalisation until the rows were *"inspected
  and reconciled with `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`."* All three are recorded, and the inspection of the
  Auto row was performed and published in `W11-DU` §§1–2 with line-level source references and script-verified
  arithmetic.
- **No new score value enters the programme.** All six weights already exist in the frozen `v2.0.0` calibration.

---

## 5. Effect

| Dimension | Before | After this decision |
| :--- | :--- | :--- |
| `SD-6` **Auto** row | **open** | **DECIDED** |
| `SD-6` Telecom row (`TL-007`) | open | **open — unchanged** |
| `SD-6` Materials row (`MM-007`) | open | **open — unchanged** |
| `AU-007` policy | approved (`PA-PH-A-18`) | approved — **unchanged** |
| `AU-007` implementation | none | **none — unchanged** (`UNMAPPED`) |
| `AU-007` implementation authority | absent | **absent — unchanged** |
| `AU-002` | `CONFLICT` | **`CONFLICT` — unchanged** |
| `sector.auto` policy-clean? | **no** | **no — `AU-002` still blocks** |
| `G-3.Auto` implementation authority | absent | **absent — unchanged** |
| Per-segment weight maps | undecided | **undecided — expressly reserved** |
| `G-3` | 3 of 12 | **3 of 12 — unchanged** |
| GRA | `61 / 37 / 18` | **`61 / 37 / 18` — unchanged** |
| Certification | none | **none — unchanged** |

**This decision moves no count.** `SD-6` is a methodology-dependency register, not a `G-3` tranche. Resolving a
methodology row changes neither a GRA colour nor the `G-3` count, because nothing is implemented.

---

## 6. Note on decision class — `SD-6` is not an input row

`SD-6` is a **pillar-weight re-normalisation decision**, not one of the 62 blocked inputs, and not one of the `G-3`
twelve. `sector.auto` contributes `AU-007` to the **six rejections** and `AU-002` to the **three approvals**; it
holds **no `HOLD`** row and therefore **no `G-3` tranche** (`W11-DN` §2, §2.7). Recording `SD-6` Auto as decided
must **not** be read as implementing, clearing or advancing `AU-007` or `sector.auto`.

---

## 7. Boundaries preserved

- **`PA-PH-A-18` not reopened, weakened, reinterpreted or expanded.** It is cited, applied and left intact.
- **`D-8` not revisited.** Its principle is applied to the Auto row, which is what it reserved.
- **`AU-007` policy untouched; its implementation status unchanged** (`UNMAPPED`, no authority, no build).
- **`AU-002` unchanged** and out of scope.
- **No source, test, calibration, schema or mapping change.**
- **No `G-3` count change; no GRA change; no other sector.**
- **No certification or routing-eligibility claim.**
- **PR #699 stays OPEN and unmerged.**

---

**Recorded:** this instrument is the formal authority for the `SD-6` Auto pillar weights. Any future Auto `v3.0.0`
implementation must cite `PA-W11-SCORE-03` / `IRR-W11-SCORE-03-SD6-AUTO-PILLAR-WEIGHTS-2026-12-08` for these six
values, and must separately obtain a `G-3.Auto` implementation grant before any build begins.
