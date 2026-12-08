# W11-EB — `G-3.Utilities` `peRatio` Grant: Recorded, and Stopped at One Integrity Blocker

**Grant ID:** `PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`
**Authority Action ID:** `IRR-W11-G3-UTILITIES-PERATIO-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `4e259ab` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged

**Outcome in one line:** the grant is **recorded in full and unaltered**, but **no scoring artefact was
written**, because the four band scores in the grant point the opposite way to the metric they band and to
the defect this row exists to remove. Everything else the grant authorises was checked and is implementable.

---

## 1. What is granted (recorded verbatim)

`G-3.Utilities` is granted for **exactly one mapping row** — G-3 item **#6 of 12**:

| item | engine | field | approved metric | approved band boundaries |
| :--- | :--- | :--- | :--- | :--- |
| `#6` | `sector.utilities` | `peRatio` (`028`) | `PE_RATIO_X` | `<12x` · `12–<18x` · `18–25x` · `>25x` |

Band scores supplied by the grant, in the grant's own order:

| band | score |
| :--- | ---: |
| `<12x` | 40 |
| `12–<18x` | 60 |
| `18–25x` | 75 |
| `>25x` | 90 |

**Boundary semantics are preserved exactly as the authoritative source defines them.**
`PA-PH-A-05 §11.1(5)` is the governing text for the boundaries and reads:

> Add dedicated Utilities **`UM-PE-RATIO`** calibration bands in the `v3.0.0` calibration — **`<12x`**,
> **`12–18x`**, **`18–25x`**, **`>25x`**. **No numeric band scores are inferred or added by this ruling**;
> any band scores require separate authorization.

The four boundaries above are transcribed unchanged. Half-open intervals are applied on the lower bound,
matching every existing v3 band family (`["range", lo, hi, score]` is `lo ≤ x < hi`), so `12x` scores 60,
`18x` scores 75 and `25x` scores 75.

**This is implementation authority for the named row only.** It is **not** approval of new methodology and
**not** approval of new bands — the boundaries were approved on 2026-12-04, and the scores are supplied by
this grant under the "separate authorization" clause quoted above.

## 2. What is explicitly NOT granted (recorded, and honoured)

Not authorised, and not touched: any other Utilities G-3 metric (`ffoDebt`, `omEfficiency`, `rateBaseGrowth`,
`saidi`, `allowedRoe`, `demandGrowth`, `transitionCapexIntensity`, `ebitdaMargin`, `revenueGrowth`,
`debtEbitda`, `roe`); new or changed score bands beyond the four scores above; Utilities segment-selector
resolution; any other sector or G-3 tranche; Auto, `AU-002`, `AU-007`; certification, registration, live
qualification or routing; production, hosted or multi-user work.

---

## 3. The blocker: the granted scores invert the metric

I stopped before writing any scoring artefact. The reason is not a preference — **the granted ladder scores
expensive utilities at the top and cheap ones at the bottom**, and that is the exact defect this row was
opened to remove. Three independent pieces of repository evidence agree.

### 3.1 Every v3 valuation family in the repository scores *cheap = high*

| family | ladder | direction |
| :--- | :--- | :--- |
| `CM-009-valuation` (consumer P/E) | `<12 → 90` · `12–20 → 75` · `20–32 → 60` · `>32 → 40` | cheap = 90 |
| `MM-008` valuation, `steel`/`aluminium` | `<5 → 90` · `5–7.5 → 75` · `7.5–10 → 55` · `≥10 → 35` | cheap = 90 |
| `MM-008` valuation, `cement` | `<8 → 90` · `8–12 → 75` · `12–16 → 55` · `≥16 → 35` | cheap = 90 |
| `MM-008` valuation, `diversified` | `<5 → 90` · `5–8 → 75` · `8–11 → 55` · `≥11 → 35` | cheap = 90 |

Higher composite is better throughout: the frozen `verdictMapping` is `80–100 Strong Buy`, `70–80 Buy`,
`60–70 Accumulate`, `50–60 Hold`, `40–50 Watch`, `0–40 Avoid`. So under the granted ladder a utility at
`10×` earnings would score **40 → "Watch"** and one at `30×` would score **90 → "Strong Buy"**.

### 3.2 The item register specifies the opposite scores for this exact row

`W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` line **102**, the authoritative register entry for
input `028`, states the intended banding:

> Retain `peRatio`, replace `UM-003-leverage` wiring with dedicated `UM-PE-RATIO` **descending** bands
> (`<12:90, 12-18:75, 18-25:55, >25:30`), and bind to new closed derivation **`PE_RATIO_X`** …

That is the same four boundaries, with scores `90 / 75 / 55 / 30` — **the exact reverse** of the grant.

### 3.3 The stated purpose of the row is to stop the floor-score defect

The row is a remedy, and the defect it remedies is described in the same docket (`W10-62-INPUT-PA-DECISION-
DOCKET-2026-12-04.md`, line 380): the frozen path feeds `peRatio` into `UM-003-leverage` (`3 / 4.5 / 6`,
descending), **"so any normal utility trading at `10–30× P/E` scores `30` (floor!)"**.

The mapping row still carries that diagnosis today:

> The valuation pillar bands `peRatio` with the leverage band family, so a 25× P/E scores 30 — the same
> score as 6× leverage. No market multiple derivation is authorized for this input.

A ladder that assigns `>25× → 90` replaces "normal utility scores the floor" with "normal utility scores the
ceiling". The cross-wiring is fixed and the economics are inverted — which is not the remedy the register
describes.

### 3.4 Why this cannot be resolved by me

Neither candidate ladder is unambiguously authorised, so there is no value I may lawfully write:

- **The granted scores (`40 / 60 / 75 / 90`)** are supplied by the PA and I may not silently discard them.
- **The register's scores (`90 / 75 / 55 / 30`)** were **never approved.** `§11.1(5)` withholds numeric
  scores explicitly, and `§11.2` repeats that implementation of `UM-PE-RATIO` band scores was withheld
  pending separate authorisation. Adopting them would be me *inventing* the very numbers the ruling
  declined to set — the authority violation this programme is built to prevent.

Choosing either way is a decision reserved to the PA, so I am not making it in code.

**Resolving this does not require re-deciding `PA-PH-A-05` and does not touch any closed gate.** The
boundaries, formula, refusal behaviour and `SHARES_OUTSTANDING`/no-diluted-fallback rule are all approved
and are not in dispute. Only the four score integers are open.

---

## 4. Everything else was checked and is implementable

The grant's remaining scope was verified as sound, so no second blocker is hiding behind this one.

### 4.1 `PE_RATIO_X` already exists and already matches the approved formula

`src/investment/contracts/operatingMetrics.ts:231` declares it; `src/investment/qualification/resolve.ts`
implements it at `L2125` and `L2278`. The implementation already:

- requires `CONSOLIDATED` scope (`FIELD_SCOPE_MISMATCH` otherwise);
- computes `(R-6 price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`;
- **refuses `= 0` with `FIELD_ZERO_DENOMINATOR`** and **`< 0` with `FIELD_NEGATIVE_BASE`**, exactly as
  `PA-PH-A-05 §11.1(4)` requires — no sign-flip, no absolute value, no floor substitution, no neutral
  fallback;
- refuses imputed and nil earnings, and refuses unadjusted corporate-action boundaries.

**No derivation work is needed for this tranche** — the formula half of the grant is already satisfied.

### 4.2 The defect to remove is confirmed in code

`src/sector-engines/utilities/scoring/UtilitiesScoreEngineV2.ts`:

- `L126` — `const sVal = this.band('UM-003-leverage', nums.peRatio);`
- `L136` — `const valuation = sVal;` (valuation is 100 % of this one reading)
- `L125` — `debtEbitda` correctly uses `UM-003-leverage`

So one leverage family is doing double duty, and `peRatio` draws its score from it. The v3 fix is precisely:
give `peRatio` its own `UM-PE-RATIO` family and leave `debtEbitda` on `UM-003-leverage`.

### 4.3 Mapping status — before and after

| | value |
| :--- | :--- |
| **Before** | `sector.utilities::peRatio` = `CONFLICT` |
| **After** | `CONFLICT` — **unchanged** |

The `CONFLICT → MAPPED` transition is **not** a function of the band scores alone. Its acceptance criteria also
require the consuming engine to exist and be exercised: the row's `source` is `none('no canonical P/E metric;
frozen consumption applies leverage bands')`, and the `INVALID` disposition in the mapping docket turns on
"the pairing of source and calibration is the defect". A `MAPPED` status asserts that a value delivered through
`PE_RATIO_X` is consumed coherently by an engine. With no `UtilitiesScoreEngineV3` and no v3 calibration, that
assertion would be **false**, so the row correctly stays `CONFLICT`.

`src/investment/qualification/mapping.ts` is therefore **unmodified**.

### 4.4 Segment selectors — investigated; they do **not** block this row

`PA-PH-A-01: Option U-A` leaves `Q-GAP-3` Utilities selectors unresolved. This was checked specifically, and
the answer is that **`peRatio` is selector-independent**:

- `peRatio` is **not** in the `SAIDI`/`rateBaseGrowth` applicability matrix (`§8.1(2)`).
- `valuation` is `100 %` of one band reading and carries **no** segment multiplier.
- `UtilitiesScoreEngineV2` already enforces the closed 5-segment vocabulary and fails closed — `L249`
  rejects anything outside `regulated-electric | gas-distribution | water-utilities | ipp-merchant |
  multi-utility`, and `L251` raises `FIELD_SELECTOR_UNRESOLVED` for bare ambiguous selectors.

So `peRatio` can be banded without resolving a single selector, and **no selector, segment map or
taxonomy would be changed** by this tranche.

**One residual dependency, recorded rather than assumed.** `PA-PH-A-01 §8.1(4)` governs `multi-utility`
`saidi` through a V6 `IssuerRecord` attribute `hasElectricDistribution`. That attribute **does not exist** in
the codebase (`ISSUER_ATTRIBUTES_INTRODUCED_BY_V6` is absent; no source reference to
`hasElectricDistribution`). Its absence does **not** block `peRatio`, which needs no selector. It means a
`v3.0.0` Utilities engine must keep `multi-utility` **failing closed** as `FIELD_SELECTOR_UNRESOLVED` — not
resolve it, not exempt it, not invent the attribute. That is the compliant behaviour available today, and it
is what §5 records as ready.

### 4.5 Registration is unaffected and stays closed

`UtilitiesScoreEngineV3` and a `utilities-calibration-3.0.0.json` would be **additive, unregistered and
uncertified** — `PENDING_VERIFICATION` with `liveQualificationAllowed: false` and `certified: false`, exactly
as the four existing v3 generations are. Nothing here would touch `CERTIFIED_ENGINES_V2`, the registry,
`PA-B4-QUAL-01` or routing. The grant explicitly withholds certification, and none is implied.

---

## 5. What is ready to build the moment the direction is ruled

Recorded so no work is lost and the tranche is a single edit away. Each item is written against the approved
boundaries and against the register's descending direction; the scores are the only open input.

1. **`src/sector-engines/utilities/utilities-calibration-3.0.0.json`** — additive. Carries the five band
   families preserved from v2.0.0 (`UM-001-ebitda-margin`, `UM-003-leverage` **for `debtEbitda` only**,
   `UM-006-rate-base-growth`, `UM-008-ffo-debt`, `UM-009-om-efficiency`, `UM-011-saidi`), the five segment
   profiles, the `verdictMapping` and `regulatoryPostureRisk` unchanged, plus the new **`UM-PE-RATIO`** family
   on the four approved boundaries. `governance`: `status: PENDING_VERIFICATION`,
   `liveQualificationAllowed: false`, `certified: false`, `authority` citing
   **`G-3.Utilities` / `PA-PH-A-05 §11.1(5)`**, and **no `ratification` block** — the `PA-W11-SCORE-01/02`
   instruments did not cover this generation, and claiming one would be a false citation.
2. **`src/sector-engines/utilities/calibration/UtilitiesCalibrationV3.ts`** — loader in the established
   pattern, with a load-time guard that **fails if any family is declared both flat and elsewhere**, so
   `UM-PE-RATIO` cannot silently fall back to `UM-003-leverage`.
3. **`src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts`** — `L126` becomes
   `this.band('UM-PE-RATIO', nums.peRatio)`; `debtEbitda` keeps `UM-003-leverage`. Closed 5-segment
   vocabulary preserved; `multi-utility` `saidi` kept **fail-closed**; ranking and renormalisation
   (`Candidate 24-B`, `PA-B4-NA-08`) preserved exactly.
4. **`tests/investment/g3-utilities-peratio.test.ts`** — exact boundaries `11.99 / 12 / 17.99 / 18 / 24.99 /
   25 / 25.01`, `>25` behaviour, and refusals for zero and negative earnings; plus an assertion that
   `debtEbitda` still reads `UM-003-leverage`, which is the regression that would otherwise recur.
5. **`A13_W11_A13_V3_MANIFEST` Revision 6** in `tests/regression/np12-n4-screen-producer.test.ts` — three
   additive pins, no existing pin moved; and the "only the five authorised v3.0.0 calibrations may exist"
   assertion in `tests/investment/phase-a-band-free-mappings.test.ts` extended to six, with its Utilities
   prohibition removed for this row only.
6. **`sector.utilities::peRatio` → `MAPPED`** in `mapping.ts`, with `scale` restated to the approved ladder and
   `source` set to `derived('PE_RATIO_X')` — **only after** the engine exists and the row is exercised.

---

## 6. State preserved (verified, not asserted)

- `AU-002` **`CONFLICT`** · `AU-007` **`UNMAPPED`** · Auto blocked REQUIRED inputs **2** — unchanged.
- `PA-B4-QUAL-01` Option **Q-1 `NOT PASSED`** — not reversed, not reinterpreted.
- All `8` `CERTIFIED_ENGINES_V2` at `PENDING_VERIFICATION`, `liveQualificationAllowed: false` — unchanged.
- `PA-PH-A-05`, `PA-PH-A-01`, `PA-B4-CAL-055`, `PA-PH-A-18` — **byte-identical**; none reopened.
- **No IPD write**; IRR is the execution repository.
- **No source document or filing text committed**; no external retrieval attempted.
- **No calibration, engine, mapping, registry, schema or test file changed** by this record.
- PR **#699** OPEN and unmerged.

**GRA `61 / 37 / 18`. `G-3` 3 of 12.** Both unchanged — no row was completed.

---

## 7. The decision required

A single binary ruling, and then this tranche completes in one pass:

> **Which scores bind `UM-PE-RATIO` on the approved boundaries `<12 / 12–18 / 18–25 / >25`?**
>
> **(a) Descending** — `<12 → 90`, `12–18 → 75`, `18–25 → 55`, `>25 → 30`, as the item register specifies.
> Cheap utilities score best, consistent with `CM-009` and `MM-008` and with the defect this row exists to
> remove. **This is the recommendation**, and it is the option the register was written around.
>
> **(b) Ascending** — `<12 → 40`, `12–18 → 60`, `18–25 → 75`, `>25 → 90`, as stated in the grant. This needs
> an explicit confirmation that expensive utilities are intended to score best, because it would make a
> `30×` utility "Strong Buy" and a `10×` utility "Watch", and it would not remove the defect recorded at
> `W10-62` line 380 — it would reverse it.

Under (a) I proceed immediately: calibration, engine, the six items in §5, the full battery, A13 Revision 6,
and the `CONFLICT → MAPPED` flip. Under (b) I proceed identically with the numbers transposed, and the record
will state plainly that the ladder is ascending by direction of the PA.

Until then this row stays `CONFLICT` and no scoring artefact exists. **Nothing in §5 was written.**
