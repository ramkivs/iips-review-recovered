> **Update (2026-12-06, ODR Group 1 pass):** the eligible-roster proposal now records five owner-approved sector mappings (Consumer ×4, Auto ×1) and four explicit `UNCLASSIFIED` holdings; the other 56 remain `null`/UNVERIFIED. Coverage measurements in this document (0/65 qualified financial, 0/65 analytical, monetary coverage UNKNOWN, W20 gate unchanged) are unaffected by those classification decisions. See `W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` §12.

# W12 — Actual-Data Coverage Assessment (2026-12-06)

**Type:** assessment only. **No production logic changed. No threshold approved. No decision taken. The W20 monetary gate was not run, modified, or unblocked. Existing files and records were preserved unchanged.**
**Owner-approved policies applied (as stated by the owner for this task):**

1. Coverage denominator = the full eligible portfolio population. Missing or stale valuation data is **not** excluded from it.
2. Missing values remain unavailable and are never converted to zero. Stale values are never used as current valuations.
3. Coverage thresholds must be based on actual-data evidence and presented to the owner for approval. **No percentages are invented in this document.** Where evidence cannot support a threshold, none is proposed.

**Distinct from:** `W12-COMPLETION-VERIFICATION-2026-12-06.md` (what was done historically across both repos) and `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md` (the design). This document measures **what the actual data supports today**.
**Method note:** figures below come from (a) the published, sanitized W13 final execution report on `evidence/stl-w02-w12-publication` @ `cb3ea28576afbd0fe9e95d26fdeda0cadce80bcf`, (b) host executions recorded in the tracker and runbooks (operator-reported; host evidence directories are not in this repository), and (c) this repository's committed records. Nothing was re-executed; nothing on any host was touched. Where a figure is stored/revision-fact/reference rather than qualified observation, it is labelled so.

## Provenance classes used below

| Label | Meaning |
|---|---|
| **ACTUAL** | Operator-host real execution recorded in the tracker/runbooks or published sanitized evidence; only the named fields verified, not re-run here |
| **STORED (reference only)** | Broker revision facts (quantity, stored price, stored value, stored weight) captured in `DHAN_PORTFOLIO`; **never a qualified current price**; may be stale |
| **QUALIFIED OBSERVATION** | Resolved eligible-roster identity + quote present + IPD freshness verdict `GOOD` + eligible use (W06/W13 definition) |
| **SYNTHETIC** | Test vectors/fixtures only; never coverage evidence |
| **OPERATOR-REPORTED** | Supplied by the operator; not independently re-verified in this pass |

---

## 1. What was inspected

| Source | Revision / ref | Class |
|---|---|---|
| Published W13 report `STL-08-W13-20261201T164928Z` → `output/w13-valuation-report.json` | capture rev **4** (`5c53e6ba…3e5b`, captured 2026-11-26T04:43:41Z), evaluated 2026-12-01T16:49:34Z | ACTUAL (published sanitized; publication integrity independently audited in the 2026-12-06 verification: 45/51 indexed files present and hash-matched; six `runner.log` files absent under the repo `*.log` rule) |
| W06 final closure `05-W06-FINAL-CLOSURE-2026-12-01.md` + tracker §16.379 (`STL-04-W06-20261201T095308Z`, rev 4) | ACTUAL / OPERATOR-REPORTED |
| W04 revision-5 census re-baseline `W04-REVISION5-CENSUS-REBASELINE-DECISION-2026-12-03.md` + tracker §§16.386–16.387; host PASS `STL-03-W04-20261203T165526Z` | ACTUAL / OPERATOR-REPORTED |
| W05 acceptance record + dossier §11 (rev 1 STEP2/STEP3; publication `4640518c…`) | ACTUAL / OPERATOR-REPORTED |
| `IIPS_V3_E2E_MASTER_TRACKER…` §§16.345, .379–.389; `W20-MONETARY-COVERAGE-GATE-SYNTHETIC-IMPLEMENTATION-2026-11-24.md`; master roadmap Section K (IPD `IIPS-CURRENT-PORTFOLIO-EXECUTION-ROADMAP.md`) | Records, read verbatim |
| Synthetic vectors V1–V18, V19–V24 | **SYNTHETIC — excluded from every coverage figure herein** |

Working-tree baseline for this assessment: `arena/89059f91-iips-review-recovered` @ `c57fc3f`.

---

## 2. Headline: actual coverage against the owner-approved denominator (full eligible population = 65 active positions, 0 inactive)

| Dimension | Numerator | Denominator | Fraction | Note |
|---|---|---|---|---|
| **Identity — stored census (rev 5)** | 65 present, upstream `RESOLVED` | 65 | 65/65 stored present ≠ qualified | Broker supplies ISIN+exchange only; `NON_AUTHORITATIVE`; stored census is **not** roster qualification |
| **Identity — eligible-roster qualification (rev 4, W06 seal)** | 1 (Infosys, `ISIN:INE009A01021:EQ`, BSE_EQ, `EQ_INFY_IN`, `holding:DHAN_PORTFOLIO:0031`) | 65 rows (66 observed identities) | **1/65 ≈ 1.5%** | 64 rows `IDENTITY_UNRESOLVED`; 65 of 66 observed identities unmatched; the only qualified row produced exactly 1 quote + 1 freshness request |
| **Identity — W05 STEP2 (rev 1, 64 rows)** | 1 (AGI Greenpac, not admitted) | 64 | numerator recorded as **0** (eligible set `NOT_DESIGNATED`) | Different revision; preserved historical basis |
| **Financial** | 0 qualified/substantiated companies | 65 | **0/65** | Dataset `NONE`; completeness **0%**; **13/13 sectors UNMEASURED**; rights verified only for four Infosys sources; Marico/KEC/bhavcopy/MCA cells unverified |
| **Analytical (engine outputs)** | 0 | 65 | **0/65** | W10 authored **53/115** mandatory engine inputs (62 blocked: 44 UNMAPPED + 18 CONFLICT) → `NOT SUFFICIENT`; W11 recorded **zero executions** (refusal); no actual sector-engine output exists |
| **Monetary — qualified** | ₹11,836.00 (1 position) | **UNKNOWN** — exact D cannot be established (64 rows carry no qualified price) | **UNKNOWN** | Per Section K this reports as UNKNOWN, never 100%/0%/estimate; `θM` unset → W20 stays BLOCKED |
| **Monetary — stored reference only (NOT qualified)** | ₹11,836.00 observed | ₹479,438.10 stored active total | **2.47% (labelled reference)** | Exactly `observedCoverageOfStored`; `observedTotalIsPartial: true`; may not be cited as coverage |
| **Valuation count** | 1 `VALUED` | 65 | **1/65 ≈ 1.5%** | 64 `IDENTITY_UNRESOLVED` |
| **Stale valuations used** | 0 | — | 0 | The single observation was `GOOD` / `CURRENT` / `SNAPSHOT`, age ≈ 504 s vs 900 s threshold; the 64 unvalued rows were **never observed** (no quote called) — they are *missing*, not stale |
| **Zeros fabricated** | 0 | — | 0 | Unvalued rows contribute `null` everywhere; `null` ≠ 0 |
| **Currencies** | All INR | — | mixed-currency refusal not triggered | `mixedCurrencies: false`; no FX rate exists or is claimed |
| **Inactive rows** | 0 excluded | 0 | — | No row excluded on any inclusion ground; approved denominator applied without exclusion |

---

## 3. The one qualified observation (ACTUAL, rev 4, as published)

`30:INFY` — quantity **10**, stored price ₹1,096.40, stored value ₹10,964.00, stored weight **2.29%**;
observed LTP ₹1,183.60 (2026-12-01T09:44:51Z), stored→observed divergence ₹872.00;
observed value **₹11,836.00**; per-position and aggregate timestamps retained; IPD freshness verdict `GOOD`/`CURRENT`/`SNAPSHOT`;
`providerQualification` = `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` (static classification, per W06 closure §2 — not per-transaction provenance and not proof of synthetic origin; also not proof of live-exchange provenance).

**Stored-value reference distribution (informational only, never qualified):** total ₹479,438.10 across 65 rows; top position 5.60% (GPPL); top-5 21.86%; top-10 34.55%; 18 rows reach 50% of stored value; 37 rows reach 80%; bottom-5 combined 1.49% (₹7,120.53); quantities 2–336 (sum 3,497). No stored anomaly (zero/negative quantity or price) found in any of the 65 rows. These are broker facts; they date from the capture and have not been re-qualified.

---

## 4. Data gaps that prevent reliable calculation

1. **Roster qualification is the master blocker.** 64 of 65 rows carry stored ISIN/exchange but no governed issuer+listing resolution under the eligible-roster standard (W06 rev 4: 65/66 unmatched). Until resolved, no further dimension can qualify.
2. **No qualified prices exist for those 64 rows.** Quotes were never requested (no-call boundary correctly preserved); there is nothing to stale-check or re-observe — the rows are missing, not stale.
3. **No substantive financial dataset exists for any issuer.** `NONE` / 0% completeness / 13 sectors `UNMEASURED`; source-rights verified only for four Infosys sources; STEP2 numerator recorded as 0 with eligible set `NOT_DESIGNATED`; 63 rows `BOTH_UNIDENTIFIED` (rev 1).
4. **No engine can execute.** 62 of 115 mandatory inputs are unauthorised (44 UNMAPPED, 18 CONFLICT — e.g. `peRatio` cross-wired to leverage bands); W10 is `NOT SUFFICIENT`; W11 recorded zero executions; no analytical output exists for any issuer, including Infosys.
5. **The denominator is not exactly establishable.** Per Section K, exact D requires independently supported, reproducible valuation evidence on the same C/t policy for *every* eligible row; 64 rows fail that. The conservative-bound test (N/U ≥ θM) is also not constructible — there is no per-row supportable upper bound for the 64 rows (their exposures are unknown, not merely unqualified).
6. **Instrument-unit multipliers: none.** Every W20 audit record hard-codes `NOT_ESTABLISHED`; no `instrumentUnitMultiplier(securityId)` source exists in either repo.
7. **`C`/`t`/alignment policy values are unchosen.** Aggregation rules (per-currency, single `C` only when single-currency) are implemented; the concrete alignment window / max age is an unselected parameter. All values observed are INR, so FX qualification does not arise today but remains a hard precondition for any non-INR observation.
8. **Chronology/provenance caveats.** W05/W06/W13 timestamps are recorded as supplied; both repos were dirty at W06/W13 execution; the published W13 index declares 51 files of which 45 are present and hash-matched (six `runner.log` files absent under `*.log`).
9. **Revision mismatch to note:** the qualified observations and money figures above bind **revision 4**; the 65/65 stored census was re-baselined at **revision 5** (§16.386–16.387). No cross-revision recalculation is claimed.
10. **Formal eligible-set designation is not recorded.** No document designates an objective product-scope eligibility rule applied to this capture; this assessment uses all 65 active rows as the eligible population (0 inactive), which is the only defensible reading and must be ratified by the owner if a different scope is intended.

---

## 5. Thresholds — what the evidence supports

**None. No numeric threshold (identity, financial, analytical, monetary, or value-vs-count presentation switch) can be proposed from current actual evidence, and none is approved or implied here.**

- The only qualified population of any kind is **n = 1 position (< 2% of the portfolio)**; financial and analytical qualification are **n = 0**. A threshold derived from one resolved row (or none) would be invented, not evidenced — it would also encode Infosys's idiosyncrasies as portfolio policy.
- θM specifically cannot be established, and the conservative-bound route is unavailable (gap 5). Therefore **no monetary-coverage pass is possible or claimed**; the gate outcome available today is `UNKNOWN` / `BLOCKED`.
- GD-4 (roadmap) and Section K require thresholds to be set from *observed distributions* and the analytical purpose, ratified by the owner, with the rationale recorded — the act of proposing a number requires data that does not yet exist.

What *can* be stated from evidence (facts, not thresholds):

- 1/65 positions (≈1.5%) have a qualified valuation; ₹11,836.00 of ₹479,438.10 stored reference exposure (2.47%, labelled reference) is qualified.
- 0/65 rows are financially substantiated; 0/65 rows carry an engine output.
- All 65 stored rows are internally consistent (quantity>0, price>0, value>0, weight present) at the capture revision — this is a consistency fact about the broker snapshot, not currency/quality/staleness evidence.

If the owner wishes to set thresholds later, the minimum evidentiary preconditions are: (i) an owner-ratified eligible-scope rule for the capture in hand; (ii) materially more roster-resolved rows with qualified quotes (an owner-set minimum corpus is itself an owner decision — this assessment deliberately does not suggest one); (iii) at least one qualified financial dataset per claimed analysis, and ≥1 substantive engine output per claimed sector, before θF/θA can be evidenced; (iv) per-row supportable exposure bounds or complete qualified pricing before θM via N/D or the N/U bound. **Do not adopt any threshold at n = 1 / n = 0.**

---

## 6. Actual vs synthetic / test data — explicit separation

| Figure in this report | Class | Source |
|---|---|---|
| 1/65 identity roster, quote ₹1,183.60, ₹11,836.00, GOOD/CURRENT/504 s, stale=false | ACTUAL (operator-host, published sanitized) | W13 `…164928Z`; W06 closure §3 |
| 64× `IDENTITY_UNRESOLVED`; `observedMarketValue` null; stored census 65/65 present (rev 5); stored weights; ₹479,438.10 stored total; concentration stats | STORED reference (rev 4 capture facts) | W13 report `totals`/`positions`; W04 §§16.386–16.387 |
| Financial numerator 0; dataset NONE; 0% completeness; 13 sectors UNMEASURED; four Infosys rights sources | ACTUAL (operator-host route captures + W05 dossier), not re-derived here | W05 dossier §4/§11; acceptance record |
| W10 53/115 authorised; 44/18 split; W11 zero executions | ACTUAL / OPERATOR-REPORTED (2026-12-03 runs) | `W10-62-INPUT-GAP-DECISION-PREPARATION.md`; `STL-W09-W10-W11-HOST-EVIDENCE-RECONCILIATION-2026-12-05.md`; tracker §16.389 |
| 18/18 V1–V18 vectors; 17/17 V19–V24; all PASS/FAIL/BLOCKED mechanics; θM injection in tests | **SYNTHETIC — not used in any conclusion above** | Test files; §16.330/§16.343–16.345 |
| Provider marker `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` on the INFY row | Classification literal (not a data-class verdict either way) | W06 closure §2 |
| No other instrument, price, financial or analytical observation exists in either repository for this portfolio | Verified absence (both repos searched; IPD has no W12 package) | 2026-12-06 verification Tables C/D |

---

## 7. Cross-repository reconciliation

| Item | IRR | IPD | Agree? |
|---|---|---|---|
| Portfolio W12 methodology | Design + interface + gate merged; decisions UNDECIDED | Roadmap: "technical design now; final feasibility depends on W05/W06"; no decision doc | **Yes** |
| W-12 (quote wire) | Serializer fix consumed via pin `26855625…` (PR #627); historical contract unproven | Verification record proves builder correct on `main` `84e988b…`; no live qualification | **Yes** (different layers) |
| W06 measurement | Closure doc records rev-4 PASS | IPD `2594604d…` recorded dirty at execution; no IPD-side contradiction | Yes |
| Any W12 coverage/threshold claim | None found | None found | Yes |
| Actual portfolio bytes | Owner-local `G:\…`, never committed (`LOCAL-ONLY-DO-NOT-PUBLISH`) | n/a | Known boundary |

---

## 8. What remains unresolved (openly)

1. The denominator decision itself is now made by the owner (full eligible population; missing/stale not excluded) — and it is recorded here as owner direction, **not yet entered as a governance/acceptance record anywhere**; a formal decision entry is still required before W12 unblocks.
2. The value-weighting presentation switch threshold and any θ remain unset and must not be set from this evidence.
3. θI/θF/θA/θM are unset; W20 monetary gate remains `BLOCKED` / `THETA_M_UNESTABLISHED` (and this assessment does not unblock, weaken or re-run it).
4. 64 identities require governed resolution before any coverage threshold conversation can begin; 62 engine inputs require authority; one qualified valuation exists.
5. No staleness evidence exists for 64 rows because they were never observed — "missing" and "stale" must continue to be reported separately.
6. No acceptance is claimed for W12, W13, W20 or W14 by this document.

**Recommended next steps (for the owner; none executed here):** (a) enter the three approved policies as the W12 decision record (governance + tracker line); (b) commission identity-roster resolution for the 64 unmatched rows as the top-priority unblock; (c) once ≥ multiple qualified identities exist, rerun the coverage measurement and only then request threshold proposals; (d) keep W14 blocked until (a)–(c) and a sealed W12 publication exist.

---

## 9. Verification log

```
gh api "…/contents/docs/evidence/snapshot-to-live/W13/STL-08-W13-20261201T164928Z/output/w13-valuation-report.json?ref=evidence/stl-w02-w12-publication"
python3 aggregate of /tmp/w13-final.json   # 65 rows; 1 VALUED; stored total 479,438.10; INFY 2.47% ref
grep -n "16.38[0-9]" IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md
sed -n '26093,26330p' IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md
grep -rn "53/115" docs/integration/W10-62-INPUT-GAP-DECISION-PREPARATION.md
```

(No build, test, linter, gate, host runner or application was executed or modified in producing this assessment.)
