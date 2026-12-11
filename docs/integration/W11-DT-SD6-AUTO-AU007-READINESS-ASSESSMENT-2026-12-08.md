# W11-DT — `SD-6` / `G-3.Auto` / `AU-007` Readiness Assessment

**Status: `INVESTIGATION ONLY`. Nothing implemented, no grant recorded, no code, test, schema, calibration or mapping changed.**

| | |
| :--- | :--- |
| **Date** | 2026-12-08 |
| **Baseline** | `deca897` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged |
| **Scope** | `AU-007` only, and `SD-6` as it bears on it |
| **Verdict** | **`SD-6` is a genuine outstanding authority dependency, and it is *not* the only one.** Recording a `G-3.Auto` grant now would not make `AU-007` implementable, because Auto carries a second blocked row that no grant covers. |
| **GRA / G-3** | unchanged — **61 / 37 / 18** · **3 of 12** |

> **OUTCOME — 2026-12-08.** The `SD-6` Auto row this document found **open** was **decided** by
> **`PA-W11-SCORE-03`** (see `W11-DV`): six pillar weights `0.22 / 0.18 / 0.20 / 0.20 / 0.10 / 0.10 = 1.00`, with
> `profitability = 100% AU-004`. The **policy** finding stands and the **`AU-002` blocker stands** — though `W11-DW`
> (2026-12-08) shows the blocker is the **`v2.0.0` activation**, not missing bands, which were approved by
> `PA-B4-CAL-055`. See `W11-DW` §9.1.
> — `sector.auto` is still **not** policy-clean, and no implementation authority was granted. Only the `SD-6`
> methodology row moved.
>
> **CORRECTION — `W11-DU` (2026-12-08).** Two statements in §7.2 item 7 of this document are wrong and have been
> superseded. (a) It reads *"five unnamed weights … sum to 1.00"*; there are **six** pillars, the six sum to 1.00,
> and the five unnamed ones sum to 0.80. (b) It claims the weights are *"already uniform across `oem` and
> `supplier`"*; they are **not** — `segments.supplier.weights` moves 0.03 from `growth` to `quality`. Both are
> corrected, with verified source references, in **`W11-DU-SD6-AUTO-PILLAR-WEIGHT-VERIFICATION-2026-12-08.md`**.
> The conclusions of this document are unaffected; the two figures are not. **Read `W11-DU` for the numbers.**

---

## 1. What `SD-6` formally means

**Definition, verbatim** (`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04`, §10 shortfalls, line 338):

> **`SD-6`** — Weight re-normalisation of pillars **other** than the named ones when a member is removed
> (`TL-007`, `AU-007`, `MM-007`). *PA text fixes the named renormalizations; the remaining members' weights must
> be stated, not inferred.* → **PA decision, one row per sector.**

Restated (line 267, for the Materials package, same meaning):

> `SD-6` (weight re-normalisation of the *other* pillars when a member is removed — **PA text fixes only the named
> renormalizations; the remaining pillar weights are frozen as-is unless ruled**)

So `SD-6` is a **three-row decision** — Telecom (`TL-007`), Auto (`AU-007`), Materials (`MM-007`) — asking, for
each sector: *when a scored member is removed from a pillar, what happens to every weight the PA did not name?*

**It is not a defect, a metric gap or a data gap.** It is the boundary question that `PA-PH-A-17`, `-18` and `-19`
each leave open by construction, because each names only its own renormalisation.

### 1.1 The governing ruling

`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET` `§12.1`, ruling **`D-8`**:

> **principle APPROVED** — re-normalise the remaining valid constituents to 100% preserving relative proportions
> | The three sector rows may **not** be finalised until their exact contents are inspected and reconciled with
> `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`

**This is the decisive record, and it cuts both ways.** `D-8` approved the *principle*. It did **not** finalise the
Auto row, and it stated an explicit precondition — inspection and reconciliation against the three policy acts —
before any row may be finalised. **`SD-6` is therefore neither wholly un-decided nor decided.** Its principle is
settled; its Auto row is not.

---

## 2. Is `SD-6` genuinely outstanding, or stale?

**Genuinely outstanding, on its own terms — and additionally overtaken by a second blocker.**

| Test | Finding |
| :--- | :--- |
| Did `PA-PH-A-18` resolve `SD-6`? | **No.** `§21.1` names one pillar (`profitability = 100% AU-004`) and, in item 4, states that "any unspecified detail **requires supporting evidence or a separate authority decision**." It does not address the other five pillar weights. |
| Did `D-8` resolve it? | **Partly.** The principle is approved; the Auto row is expressly **not finalised**, pending the inspection `D-8` itself mandates. |
| Has any later decision resolved `SD-6`? | **No.** A full-text search of `docs/integration` and the tracker for `SD-6` returns no later resolution. The `W11-DN` register does not mention Auto at all. |
| Is the prerequisite in `D-8` now satisfiable? | **Yes — and this document supplies it.** `PA-PH-A-17`, `-18`, `-19` have all since been recorded (`§18`, `§21`, and `-19` at its own section), so the "inspected and reconciled against the three policy acts" precondition is now met for Auto. That precondition was the only thing `D-8` withheld. |
| Does any stale reference claim otherwise? | **Yes, one, and it is the source of the confusion.** See §2.1. |

### 2.1 The stale claim that makes Auto look ready

`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET` §9 step 5 and the `PA-PH-A-18` register milestone both assert that
clearing `AU-007` makes `sector.auto` the *"first Batch 4 engine with `0` blocked inputs"* / *"policy blockers all
resolved at policy level."*

**That is no longer true, and it was already incomplete when written.** The registry today shows **two** blocked
`REQUIRED` Auto rows:

| input | current status | PA decision | what it needs |
| :--- | :--- | :--- | :--- |
| `AU-002` Capacity utilisation | **`CONFLICT`** | PA 055 — **`APPROVE CORRECTION IN A VERSIONED RELEASE`** | a governed `v3.0.0` band family; frozen bands `<5 / 5–7 / 7–10 / ≥10` are applied to a `0–100%` metric, so every realistic utilisation scores 90 |
| `AU-007` | **`UNMAPPED`** | PA 057 — **`REJECT CURRENT METRIC`** (Batch 6) | removal, per `PA-PH-A-18` |

`AU-007` is the **Batch 6 rejection**, not a Batch 4 blocker. The claim "`AU-007` is the sole non-Batch-4 blocker"
is arithmetically correct but rhetorically misleading: it says *the remaining blocker is not a Batch 4 one*, and it
has been read as *there will be no blockers left*. **There will be one: `AU-002`.** Its own policy is approved
(PA 055), but a policy approval for a *versioned release correction* does not supply the band boundaries — that is
`SD-3`, the same class of gap that blocked `CM-001` until `PA-W11-SCORE-02`.

**Consequence: a `G-3.Auto` grant covering `AU-007` alone would close one of two blockers and leave the sector
still `CONFLICT`-blocked on `AU-002`.** That is a real finding, and it changes what the next roadmap action is.

---

## 3. Is Auto even in the `G-3` twelve?

**No.** This matters, because the standing request frames the work as "the remaining `SD-6` dependency for
`G-3.Auto`", and `G-3.Auto` is not one of the twelve.

The `G-3` register (`W11-DN` §2) defines the twelve as the **`12` `HOLD` rows** among the 21 RED inputs, grouped by
`PA nnn` status: `12` `HOLD` + `3` `APPROVE` + `6` `REJECT`. Auto appears in none of those groups:

- `AU-007` is `REJECT CURRENT METRIC` (Batch 6) — one of the **six rejections**, whose pending work is *enactment*,
  not a `HOLD` grant.
- `AU-002` is `APPROVE CORRECTION IN A VERSIONED RELEASE` (Batch 4) — one of the **three approvals**.

So the roadmap's own numbering calls it `G-3.Auto` (packet §9 step 5) while the `G-3` *register* — the authority
the last three tranches have been executed against — excludes it. **These are two different uses of the label**, and
reconciling them is part of the decision this document proposes. Working from the register, "`G-3` 3 of 12" is
unaffected by anything Auto does.

---

## 4. `PA-PH-A-18` — applicability and exact effect

**It applies, it is not stale, and it is narrower than the whole task.**

| Question | Answer |
| :--- | :--- |
| Is `PA-PH-A-18` valid and in force? | **Yes.** `§21`, `IRR-W10-PHASEA-PA18-AUTO-AU007-REMOVAL-2026-12-04`, 2026-12-04, recorded `§16.432` at `bfe3bfea`. |
| Does it settle `AU-007`'s methodology? | **Yes, completely.** Remove `AU-007`; `profitability = 100% AU-004`; no retention; no substitute metric; no new schema requirement; no additional formula, source or category. |
| Does it grant implementation authority? | **No.** `§21.2`: *"Policy-Only Approval (`0` Implementation Authority) … Implementation authority remains ZERO."* |
| Does it settle `SD-6`? | **No.** It names one pillar. Item 4 defers everything unspecified to "a separate authority decision". |
| Does it settle the sector? | **No.** It says nothing about `AU-002`. |
| Does it need re-opening? | **No — and it must not be.** Nothing in this assessment proposes to change, weaken or reinterpret it. |

**Verified against the code, not assumed.** `AU-007` appears in the `v2.0.0` engine on exactly **two** lines — the
`ALL_NUMERIC_FIELDS` entry and one `band('AU-007', …)` call — and in exactly **one** pillar expression
(`sAu004 * 0.6 + sAu007 * 0.4`, profitability). It appears in **no** other pillar formula — growth, risk,
capital-efficiency and valuation are untouched by its removal. Line counts were checked by script, not by eye. It is also **absent from the top-level `weights` block**, which is a pillar
map, not a row map.

**So the key structural question `SD-6` asks has a concrete, checkable answer for Auto:**

| Pillar | v2 weight | after `AU-007` removal | specified by? |
| :--- | ---: | :--- | :--- |
| profitability | 0.20 | **0.20 unchanged** | `PA-PH-A-18` names the *internal* mix (100% AU-004), not the pillar weight |
| quality | 0.22 | 0.22 | **unspecified — this is `SD-6`** |
| growth | 0.18 | 0.18 | **unspecified** |
| risk | 0.20 | 0.20 | **unspecified** |
| capital-efficiency | 0.10 | 0.10 | **unspecified** |
| valuation | 0.10 | 0.10 | **unspecified** |

**[OBSERVED]** The v2 pillar weights sum to exactly **1.00**. Because `AU-007` sits *inside* profitability and never
in the top-level weight map, removing it creates **no arithmetic gap** at the pillar level. The five unnamed
weights need no renormalisation to keep the composite well-formed. **They need a decision only because `PA-PH-A-18`
item 4 and `SD-6` require that they be *stated* rather than inferred** — not because any sum is broken.

That is the heart of the matter, and it is worth stating plainly: **`SD-6` for Auto is a decision about whether the
existing 0.22/0.18/0.20/0.10/0.10 are confirmed as-is. It is not a decision about new numbers.** This is why it is
cheap to resolve and why leaving it open is pure ceremony cost.

---

## 5. Remaining conditions beyond `SD-6`

`D-8`'s precondition is now satisfiable, `PA-PH-A-18` is complete for its row, and the pillar arithmetic is intact.
What else stands between `AU-007` and implementation?

| # | Condition | Status |
| :-- | :--- | :--- |
| 1 | `PA-PH-A-18` methodology | **CLOSED** — approved, unmodified |
| 2 | `SD-6` Auto row (confirm the five unnamed pillar weights) | **OPEN** — this document proposes it |
| 3 | `G-3.Auto` implementation grant | **OPEN** — no grant exists; `PA-PH-A-18 §21.2` = ZERO |
| 4 | Auto `v3.0.0` engine + calibration | **ABSENT** — no `*3.0.0*` file under `src/sector-engines/auto/`; `AutoEngine.ts` and `AutoEngineV2.ts` only |
| 5 | `AU-002` band family (`SD-3`) | **MIS-FRAMED — CORRECTED BY `W11-DW` (2026-12-08).** The bands were **already approved** (`PA-B4-CAL-055`, 2026-12-04) and are already shipped in `automobile-calibration-2.0.0.json`. `AU-002` is **absent** from the packet §6.2 `SD-3` table, so `SD-3` never governed it. The real blocker is the governed **`v2.0.0` activation + mapping transition**. See `W11-DW` §§2, 9. **Bands since CONFIRMED by `PA-W11-SCORE-04` (`W11-DX`, 2026-12-08) on limited industry-level evidence; mapping unchanged at `CONFLICT`; issuer/supplier validation outstanding.** |
| 6 | `W10`/`W11` wiring + `W05` datasets | **OPEN** — per `PA-PH-A-18 §21.2`'s own register milestone: *"Actual engine clearance still requires `W10`/`W11` wiring and `W05` datasets"* |
| 7 | A13 manifest / Revision 6 | **PENDING** — would follow implementation, not precede it |
| 8 | Certification / routing | **NOT CLAIMED** — would remain `PENDING_VERIFICATION`, non-routable, as with `W11-DO`/`W11-DS` |

**Condition 5 is the one the standing request does not anticipate.** Authorising `AU-007` does not make Auto
"policy-clean", because `AU-002` is a `CONFLICT`. **Correction (`W11-DW`, 2026-12-08):** a band set **does** exist — `PA-B4-CAL-055` approved `<60/60–<75/75–<85/≥85` and it is already in the `v2.0.0` calibration. What no decision supplies is the **`v2.0.0` activation** binding `sector.auto` qualification away from frozen `v1.0.0`. The conclusion is unchanged; the reason is more precise.

---

## 6. `AU-007` status, stated separately as required

| Dimension | Status | Basis |
| :--- | :--- | :--- |
| **Policy / methodology** | ✅ **APPROVED, complete** | `PA-PH-A-18 §21.1` items 1–4 |
| **Implementation authority** | ❌ **ABSENT** | `§21.2` — implementation authority ZERO; no `G-3.Auto` grant exists |
| **Technical readiness** | ⚠️ **PARTIAL** | removal is mechanically simple (2 code lines + 1 expression term, 1 calibration entry, no other pillar touched) but the `v3.0.0` engine and calibration do not exist and must be created |
| **`SD-6` (pillar weights)** | ❌ **OPEN** | `D-8` approved the principle, not the row |
| **Sector clearance** | ❌ **BLOCKED on `AU-002`** | `CONFLICT`; needs an `SD-3` band family no decision supplies |
| **Certification / routing** | ❌ **NONE** | nothing claimed; nothing implemented |

**Policy approval is not implementation authority, and implementation authority would not be certification.**
`AU-007` is **not** complete, and is **not** claimed to be.

---

## 7. `SD-6` Auto — the decision proposal

Recorded as a **proposal**. It is **not** approved, and this document does not implement it.

### 7.1 The policy question

> When `AU-007` is removed from Auto `v3.0.0`, are the five pillar weights the PA did not name — quality `0.22`,
> growth `0.18`, risk `0.20`, capital-efficiency `0.10`, valuation `0.10` — **confirmed as-is**, with profitability
> remaining `0.20` and its internal composition becoming `100% AU-004`?

### 7.2 Evidence

1. **[OBSERVED]** The **six** v2 pillar weights sum to exactly `1.00` (`automobile-calibration-2.0.0.json`
   `weights`). `PA-PH-A-18` names one of the six (`profitability`); the other **five** sum to `0.80`.
2. **[OBSERVED]** `AU-007` is a member of the **profitability pillar only**; it appears in one expression
   (`sAu004 * 0.6 + sAu007 * 0.4`) and nowhere else.
3. **[OBSERVED]** `AU-007` is absent from the top-level `weights` map entirely.
4. **[OBSERVED]** Removing it therefore changes an *internal* pillar mix (0.6/0.4 → 1.0/0.0) and creates **no**
   arithmetic gap at the pillar level. No compensating adjustment is arithmetically required.
5. **[AUTHORITY]** `D-8` approved the principle "re-normalise the remaining valid constituents to 100% preserving
   relative proportions". Applied to profitability, `0.6/0.4 → 1.0/0.0` **is** that rule, and it is what
   `PA-PH-A-18` independently specifies. The principle and the policy act agree.
6. **[AUTHORITY]** `SD-6` requires the remaining weights be *stated, not inferred*.
7. **[OBSERVED — CORRECTED BY `W11-DU`]** The weights are **not** uniform across `oem` and `supplier`:
   `segments.supplier.weights` moves `0.03` from `growth` to `quality` (`0.25`/`0.15` vs the top-level
   `0.22`/`0.18`). The engine comment asserting uniformity is inaccurate as a description of the calibration file.
   The per-segment maps are nevertheless **unread** by `v2.0.0`, so the divergence is inert — but it is a live
   `v3.0.0` question and is recorded as the one unresolved ambiguity in `W11-DU` §5.4.

### 7.3 Alternatives

| Option | Content | Assessment |
| :--- | :--- | :--- |
| **A — Confirm as-is (recommended)** | Five unnamed weights stay `0.22 / 0.18 / 0.20 / 0.10 / 0.10`; profitability stays `0.20` with `100% AU-004` | Smallest possible change; matches `D-8`'s principle exactly; introduces no new number; preserves all `v2.0.0` comparability. |
| B — Re-normalise the other five upward | Redistribute profitability's freed internal weight across other pillars | **Arithmetically unnecessary** — no gap exists — and would introduce five new numbers with no evidence base. Rejected. |
| C — Raise profitability's pillar weight | Compensate for concentrating it on `AU-004` | Introduces a new numeric value with no approved basis; `PA-PH-A-18` item 4 forbids inferring one. Rejected. |
| D — Leave `SD-6` open, defer Auto | Do nothing | Defensible, but leaves a one-line confirmation blocking a zero-cost win indefinitely. |

### 7.4 Recommendation

**Option A.** It is the only option that introduces **no new numeric value**, is consistent with both `D-8` and
`PA-PH-A-18`, and is falsifiable against the calibration file. Note that it does **not** by itself unblock the
sector — `AU-002` remains — and the proposal says so rather than implying a completion it cannot deliver.

### 7.5 Downstream effects, stated honestly

- Resolves the **Auto row** of `SD-6`; the Telecom (`TL-007`) and Materials (`MM-007`) rows remain open.
- Does **not** grant implementation authority. A separate `G-3.Auto` grant would still be required.
- Does **not** clear `sector.auto`: `AU-002` `CONFLICT` survives and needs its own `SD-3` band decision.
- Would change **no** GRA colour and **no** `G-3` count, because nothing is implemented.

---

## 8. What decision is actually required, in order

The standing request asks for one decision. The evidence shows **three**, and separating them is the main
contribution of this assessment:

1. **`SD-6` Auto row** (§7.4, Option A) — a one-line confirmation of five existing weights.
2. **`AU-002` bands** (`SD-3`) — the genuine blocker on sector clearance. Without it, `G-3.Auto` cannot make
   `sector.auto` policy-clean however `AU-007` is handled. This is the *same class* of gap that `W11-DQ`/`W11-DR`
   resolved for `CM-001`, and it would need the same treatment: a corpus, a proposed ladder, then a decision.
3. **`G-3.Auto` implementation grant** — only meaningful once (1) and (2) are settled, otherwise it authorises a
   tranche that cannot reach a clean state.

**Recommended order: (1) now, (2) as its own evidence task, (3) last.** Doing (3) first would repeat the `W11-DP`
pattern — a grant recorded against work that cannot be executed.

---

## 9. Boundaries preserved

- **No implementation.** No `v3.0.0` Auto file, no engine, no calibration, no mapping change. `AU-007` remains
  `UNMAPPED`; `AU-002` remains `CONFLICT`.
- **`PA-PH-A-18` untouched.** Not reopened, weakened, reinterpreted or expanded. `profitability = 100% AU-004`
  preserved exactly.
- **No redundant methodology decision created.** `PA-PH-A-18` already settles the methodology; this document does
  not restate it as a new act.
- **No grant recorded.** `SD-6` is recorded as a *proposal*, not an approval.
- **No other Auto row, sector or `G-3` item touched.**
- **No certification or routing claim.**
- **Read-only across repositories.** No IPD write; no cross-repository edit. IRR only.
- **PR #699** untouched, OPEN, unmerged. No merge, no checkout synchronisation, no destructive git operation.
- **GRA unchanged `61 / 37 / 18`. `G-3` unchanged at 3 of 12.**
