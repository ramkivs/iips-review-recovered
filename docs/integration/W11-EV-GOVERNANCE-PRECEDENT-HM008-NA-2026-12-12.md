# W11-EV — Governance & precedent note (`HM-008` and genuine `NOT_APPLICABLE`)

**Gate:** `PA-W11-VER-01` · `E-06` `sector.hospitality`
**Branch / commit:** `feat/w11-ev-next-hospitality-issuer` @ `b8d0e9b3`, re-verified at `b920bf61`
**Calibration / engine:** `3.0.0` (pinned)
**Gate status:** `E-06` **NOT ENTERED**; `verification-state.json` untouched; dataset unsealed.
**Recorded by:** operator instruction, 2026-12-12.

This note records the ratified precedent position and tracks which of the three
pre-entry conditions are satisfied. It adjudicates nothing and enters nothing.

---

## 1. Empirical finding — no numeric GOP in the corpus

Across every archived hospitality filing (`IHCL`, `LEMON_TREE`, `EIH`, `CHALET`,
`ROYAL_ORCHID` — 15 PDFs including the IHCL FY2025-26 addition), **no issuer
publishes a quantitative gross operating profit or a GOP margin**.

- **Reporting convention.** Indian listed hotel operators report consolidated or
  standalone EBITDA, operating margin, RevPAR, ARR and occupancy. USALI-style
  departmental GOP / GOP margin is not a disclosure they make.
- **Boilerplate only.** The `"gross operating profits"` matches are contingent-rent
  language in lease notes (IHCL p.129/p.171 of FY2024-25; p.209/p.295 of FY2025-26)
  with no amount and no margin basis. The `GOP` string matches in Royal Orchid are
  the auditor's surname, *Gopichand Rohra*. EIH p.21's "nearly threefold increase in
  Gross Operating Profit" is a unitless single-property remark, not a metric.
- **No synthetic substitution.** No proxy, estimate or substitution was inserted on
  any record. All 12 carry `gopMargin: MISSING / NOT_REPORTED`.

## 2. Precedent rule for `HM-008`

Until a primary filing (`ANNUAL_REPORT`, `RESULTS_RELEASE`, or
`INVESTOR_PRESENTATION`) contains an explicit, verifiable numeric GOP or GOP margin
for a sealed observation:

1. **`MISSING` is preserved** — `HM-008` stays unpopulated rather than carrying a
   fabricated or estimated value.
2. **Gate entry requires one of:**
   - **(a)** a ratified band-family waiver / precedent recorded **in the gate
     specification**, stating that numeric `gopMargin` is structurally undisclosed
     in standard Indian listed hotel filings and permitting `7/8` entry only when
     the governing checklist ratifies it; **or**
   - **(b)** a primary-source `INVESTOR_PRESENTATION` (or filing) carrying a numeric
     GOP / GOP margin, verified with exact page, quote and SHA-256, at which point
     `HM-008` moves from `MISSING` to a populated value.

**Why (a) cannot be executed here.** `verification-gate.json` is described in the
repository as **"the specification (immutable for this revision)"**
(`scripts/lib/w11deGate.ts:15`) and carries a frozen digest
`ee15b76ee5fe23a5556ce60e9c8e005552032476df79cf0c347036d26a287908`. Editing it in
place would break both that digest and the invariant pinned by
`tests/regression/w11-dc-v3-engine-acceptance.test.ts`. A waiver therefore has to
arrive as a **new ratified revision with its own digest**, not as an edit. That is
a governance act and has not been performed.

**Note on the `HM-008` fix path.** `FIELD_SOURCES` in
`src/qualification/observations/intake.ts` already admits `gopMargin` from
`INVESTOR_PRESENTATION`, so path (b) needs no contract change — only a deck with a
numeric, consolidated, hotel-level GOP figure. IHCL is the best candidate because
its `2025-03-31` and `2026-03-31` records already exist, so a GOP figure would lift
an existing record to 8/8 without adding an issuer-period.

## 3. Precedent rule — genuine `NOT_APPLICABLE` vs `MISSING`

The two states are **not** interchangeable, and this boundary applies before any
`E-06` entry:

| State | Definition | Required provenance |
| :-- | :-- | :-- |
| Genuine `NOT_APPLICABLE` | The metric or structural line is **inherently inapplicable** to the issuer's operating model or reporting scope in that period — a property- or asset-specific fee/lease metric where the issuer has zero applicable exposure by business structure, or a segment/instrument disclosure not applicable to the entity's structure. | Explicit business/structural basis recorded in the observation record, plus verification that the omission reflects **model non-applicability** rather than an unexamined filing. |
| `MISSING` | The metric is **potentially relevant or standard** for the sector/period but is **not disclosed or not yet extracted** from admissible sources. | Source-scan provenance showing why no verifiable figure was extracted. Must **never** be marked `NOT_APPLICABLE` merely because extraction is pending or difficult. |

**Current state: 0 genuine `NOT_APPLICABLE` across all 12 records.** Every
NA-candidate field in this set is structurally defined for its issuer:

| Candidate | Why it stays `MISSING` |
| :-- | :-- |
| `gopMargin`, all 12 | Defined for a hotel operator; undisclosed. |
| Royal Orchid `occupancy`/`revpar`/`revparGrowth` | Hotel operator; metrics defined, never printed. |
| EIH `occupancy`/`revpar` | Quarterly owned-hotel panel exists; annual figure undocumented. |
| Chalet `feeMix` | An owner *can* earn fees — Royal Orchid proves it — so not structurally absent. |

**Mechanism note for whoever adjudicates the first NA.** `engineMapping.ts:238-266`
derives the engine's `notApplicable` list purely from `null` scores, so a genuine
`NOT_APPLICABLE` and a `MISSING` input render **identically** in the outputs. Writing
`NOT_APPLICABLE` changes `decisions[].presence` but changes no computed value, and a
verifier re-deriving outputs could not tell the two apart. The gate's NA check must
therefore read `decisions[].presence` (and `e06Shortfalls`'s
`notApplicableObservations[].genuine`), not `outputs.notApplicable`. This is a
contract clarification the adjudicator should confirm before the first NA is sealed.

## 4. Pre-entry checklist — status

| # | Condition | Status |
| -: | :-- | :-- |
| 1 | Ratify `HM-008` **and** `NOT_APPLICABLE` handling in the gate / contract spec | **NOT DONE — governance act.** Spec is immutable for this revision; needs a new ratified revision. |
| 2 | Complete ≥ 20 % independent verifier audit (≥ 3 of 12 independently re-derived) | **DONE at 33.3 % (4 of 12), 100 % agreement post-repair.** The one finding (`eih-fy2025` `roic` sign) was repaired and re-audited to zero delta. See `W11-EV-INDEPENDENT-AUDIT-2026-12-12.md` §7. |
| 3 | Freeze the dataset (pin observation set, SHA-256 hashes, digests), then enter `E-06` | **NOT DONE — correctly blocked** by the finding in item 2. |

### 4.1 Why item 2 blocked item 3 at the time — and its resolution

The audit sampled 4 records and re-derived **23 sealed metrics**: **22 agree, 1 does
not**. `eih-fy2025`'s `roic` adds finance income (1,138.57) where its own locator
says subtract, yielding ROIC 16.010403 instead of 13.016495.

- `auditAgreementPercent` was therefore **95.7 %**, not the required 100 %.
  *(An earlier revision said "18 inputs, 94.4 %"; that mixed line-item terms with
  sealed metrics. Corrected — see the audit doc §7.7.)*
- Freezing now would pin a known-wrong value into the dataset digest.
- Every automated check passed it — `validateObservation`, `auditSeal` and
  `digestsReproduce` all return clean, because none of them recompute a ratio.

**This was the required order, and steps 1–2 are now complete:** repair `eih-fy2025`
`roic` (sign of finance income) → re-seal, re-validate, re-audit → **re-run the
sample confirmed 100 % agreement**. The remaining sequence is **freeze → enter
`E-06`**, and both are still gated on checklist item 1 (ratification), which is
outstanding.

**Post-repair audit status:** 4-of-12 sample re-derived at **100 % agreement**; all
12 records re-seal at `findings: 0` / `issues: 0` / `auditSeal 100 %`; two
consecutive full runs are byte-identical.

## 5. Boundary

`verification-state.json` untouched. `E-06` `NOT ENTERED`. No gate, calibration,
engine or frozen artifact altered. No observation entered, promoted or claimed
admissible. The `eih-fy2025` defect is **reported, not repaired** — the repair is
authorised separately because it changes the record digest.

---

## 6. Reconciliation against the authoritative note (2026-12-12)

The note at the head of this document was issued against `b8d0e9b3` and restates the
precedent. Two points need to be reconciled against the repository's own evidence
before the checklist can proceed.

### 6.1 The empirical finding is confirmed — with one correction

Re-scanned every archived PDF for `gross operating profit` (case-insensitive):

| Filing | Hits | Nature |
| :-- | --: | :-- |
| IHCL FY2024-25 (p.129, p.171) | 2 | lease contingent-rent boilerplate, **no amount** |
| IHCL FY2025-26 (p.209, p.295) | 2 | same boilerplate, **no amount** |
| EIH FY2025-26 (p.21) | 1 | *"a nearly threefold increase in Gross Operating Profit (GOP)"* — **qualitative, single property, no figure** |
| EIH FY2023-24, FY2024-25 | 0 | — |
| Lemon Tree × 3 | 0 | — |
| Royal Orchid × 2 | 0 | — |
| Chalet FY2024-25 | 0 | — |

**Zero numeric GOP anywhere.** The note's §1 stands.

**Correction to the note:** it describes the occurrence as IHCL-only, but EIH FY2025-26
p.21 also names GOP. It is still non-numeric, so `MISSING` is unchanged — but the
empirical statement should read "IHCL lease boilerplate **plus one qualitative EIH
anecdote**", not "IHCL only".

### 6.2 The binding blocker is the **NA requirement**, not `HM-008`

The note frames `7/8` band families as the entry obstacle requiring a waiver. The
frozen gate says otherwise. `verification-gate.json`
`/observationFloors[0]/sectorSpecific[1]`:

> "At least one observation must report NA for a legitimately absent model input
> (e.g. a non-RevPAR model)."

`w11deGate.ts:958-966` implements it as a **hard failure**:

```ts
const genuine = arr(observations?.notApplicableObservations).filter(
  (record) => record?.genuine === true && typeof record?.reason === 'string' && record.reason.length > 0,
);
if (genuine.length < 1) problems.push('no observation reports a genuine NOT_APPLICABLE ...');
```

**Current state: 0 genuine `NOT_APPLICABLE` across all 12 observations.** So even a
fully ratified `HM-008` band-family waiver leaves `E-06` unenterable. The note's
checklist item 1 correctly bundles `HM-008` *and* NA handling — the NA half is the
one that actually blocks.

### 6.3 The NA requirement contradicts the note's own `MISSING` guidance

This is the substantive conflict and it needs an explicit ruling, not an inference.

The note's §3 (and §6 of the earlier internal analysis) directs that a metric which
is *"inherently inapplicable to the issuer's operating model"* with *"explicit
business/structural basis"* may be `NOT_APPLICABLE` — and separately that EIH's
`feeMix` and Chalet's `feeMix` are `MISSING`.

But the corpus offers exactly one structurally-clean candidate, and it is Chalet's
`feeMix`:

- Chalet's consolidated revenue note **p.324** is a pure-owner disaggregation:
  `Room income 9,626.17 / Food, beverages and smokes 4,545.60 / Other services
  1,036.70`, plus retail `Lease rent 1,672.41 / Operating income from finance lease
  2.85 / Maintenance and other recoveries 276.81 / Other services 17.71`. **There is
  no fee-income line and the entity has no fee-earning exposure.** Its only
  fee-related entries are **expenses** — `Royalty and management fees 761.52`
  (p.221/p.326) — i.e. it *pays* them.
- Chalet's own record already concedes the point in prose: *"A fee-mix ratio has no
  meaning here — MISSING, never NOT_APPLICABLE."*

That last clause is a **conflation the boundary forbids in the opposite direction**.
The boundary says never mark `NOT_APPLICABLE` merely because extraction is pending.
Chalet is the converse case: the metric is *arithmetically undefined* for the entity
(no fee revenue, by structure), which is precisely "inherently inapplicable to the
operating model" with a documented structural basis.

**Two defensible readings, and I am not entitled to pick one:**

| Reading | Consequence |
| :-- | :-- |
| **A — `feeMix` NA is genuine for Chalet** (`MISSING` is the conflation) | Reclassify `chalet-fy2024` `feeMix` to `NOT_APPLICABLE` with the p.324 structural basis + a filing-wide fee scan. This satisfies the gate's ≥1 NA rule from evidence already held. **No waiver needed for NA.** |
| **B — `feeMix` is sector-standard, so always `MISSING`** | No genuine NA exists in this corpus. The gate's NA rule then **cannot be satisfied by data at all**, and item 1 must ratify a **gate-revision change** to the NA rule itself — a larger act than a band-family waiver. |

Both readings require **governance ratification**; neither is mine to enact. What is
not defensible is leaving the records asserting `MISSING` *while* their own notes say
the metric "has no meaning" — that is the collapse of the two states the note exists
to prevent.

### 6.4 Mechanistic finding that must be fixed regardless of the ruling

`outputs.notApplicable` is **derived purely from `null` pillar scores**
(`engineMapping.ts:238-266`), so `MISSING` and genuine `NOT_APPLICABLE` render
**identically** in every artifact:

- `chalet-fy2024` artifact: `notApplicable: ['earnings-quality']`, `earningsQuality`
  pillar `0`, `feeMix` listed under `coverage.missingFields` — **no marker anywhere
  distinguishes NA from missing.**
- All 12 artifacts carry `decisions: 0`; the presence/reason evidence lives only in
  the TypeScript scripts and cannot be machine-audited from the artifacts.

Consequence: the gate reads `observations.notApplicableObservations[].genuine`, a
field **no current artifact contains**. Whatever is ratified, the freeze step must
emit that array with `genuine` and `reason` populated from `decisions[]`, or the gate
will fail closed on a dataset that is in fact complete.

### 6.5 Checklist status, corrected

| # | Condition | Status |
| -: | :-- | :-- |
| 1 | Ratify `HM-008` **and** NA handling in the gate/contract spec | **BLOCKED ON A RULING.** Requires: (a) a decision on §6.3 A vs B; (b) either a gate revision or an NA reclassification; (c) emission of `notApplicableObservations[]`. Gate is immutable for this revision, so this is a governance act. |
| 2 | ≥ 20 % independent verifier audit (≥ 3 of 12) | **DONE — 4 of 12 (33.3 %), 100 % agreement post-repair.** See `W11-EV-INDEPENDENT-AUDIT-2026-12-12.md` §7. |
| 3 | Freeze dataset, then enter `E-06` | **NOT DONE** — gated on item 1. |

**Bottom line:** item 2 is complete and clean. Item 3 is ready to execute the moment
item 1 resolves. Item 1 is not a paper exercise: the evidence points to a real
`NOT_APPLICABLE` case (Chalet `feeMix`) that the current records mislabel as `MISSING`,
and the artifacts cannot express the distinction the gate requires.

---

## 7. Executed: Chalet `feeMix` reclassified genuine `NOT_APPLICABLE` (2026-12-12)

Authorised on `feat/w11-ev-next-hospitality-issuer` from `75703b8b`, calibration `3.0.0`.
This closes the §6.3 ruling in favour of **reading A** — for Chalet only.

### 7.1 What changed

| Record | Field | Before | After |
| :-- | :-- | :-- | :-- |
| `chalet-fy2024` | `feeMix` | `MISSING / NOT_REPORTED` | **`NOT_APPLICABLE / SECTOR_METHOD_NOT_APPLICABLE`** |
| `chalet-fy2025` | `feeMix` | `MISSING / NOT_REPORTED` | **`NOT_APPLICABLE / SECTOR_METHOD_NOT_APPLICABLE`** |
| all 12 | `gopMargin` | `MISSING / NOT_REPORTED` | **unchanged — `MISSING`** |

The structural basis is recorded on each record and cites the revenue disaggregation:

- **Chalet FY2024-25**, Note 27 p.324: `Room income 9,626.17 / Food, beverages and
  smokes 4,545.60 / Other services 1,036.70`, plus retail `Lease rent 1,672.41 /
  Operating income from finance lease 2.85 / Maintenance and other recoveries 276.81
  / Revenue from other services 17.71`. **No fee-income revenue line.**
- **Chalet FY2025-26**, Note 29 p.203: `Room income 9,880.10 / Food, beverages and
  smokes 4,324.74 / Other services 1,055.79`, plus retail `Lease rent 2,545.49 /
  Operating income from finance lease 57.34 / Maintenance and other recoveries
  418.82 / Revenue from other services 36.51`. **No fee-income revenue line.**
- Fees appear only as **expenses** — `Royalty and management fees 761.52` (FY2024-25
  p.221/p.326) — i.e. the entity *pays* them. A fee-mix ratio has no numerator.

**No other issuer was reclassified.** EIH's `feeMix` stays `MISSING`: EIH is an
owner-operator that *does* earn management fees (FY2025-26 p.169, fees receivable
from managed hotels), so the metric is defined for its model and merely undisclosed.
Royal Orchid, Lemon Tree, IHCL and Chalet are unaffected on every other field.

### 7.2 Numbers did not move — by construction

`observedValue()` returns a number only when `presence === 'PRESENT'`, so `MISSING`
and `NOT_APPLICABLE` are numerically identical. Verified across all 12 records:

| | Result |
| :-- | :-- |
| Composites changed | **0** (Chalet 79.7 / 76.7 unchanged; all others unchanged) |
| Pillars changed | **0** |
| Coverage changed | **0** (Chalet still 6/8; `missingFields` still lists `feeMix`) |
| Record digests changed | **2** — exactly the two Chalet records, because `presence` is inside the record |

### 7.3 Emission path

Added `emitNotApplicableObservations()` to `scripts/lib/w11deGate.ts` and wired all
**12** observation scripts to emit two new artifact fields:

- `notApplicableObservations[]` — `{ genuine, field, reason, note }`, the array
  `e06Shortfalls` criterion 5 reads.
- `missingObservations[]` — `{ field, reason }`, emitted separately so `MISSING` can
  never be mistaken for NA and both totals are visible.

**Fail-closed:** `genuine` is `true` only for an explicit `presence ===
'NOT_APPLICABLE'` **with a non-empty note**. An NA carrying no recorded basis emits
`genuine: false` and does not discharge the gate. `MISSING` is never promoted.

### 7.4 Gate evaluated

Running `e06Shortfalls('sector.hospitality', …)` over the real 12 artifacts:

```
genuine NA emitted: 2   (both Chalet feeMix, SECTOR_METHOD_NOT_APPLICABLE)
MISSING emitted:   40   (including gopMargin × 12)
E-06 shortfalls with only the NA item in play: (none)
NEGATIVE CONTROL — NA array emptied:
   - no observation reports a genuine NOT_APPLICABLE for a legitimately absent input
```

Criterion 5 (**≥ 1 genuine `NOT_APPLICABLE`**) is now **satisfiable from evidence**.

### 7.5 What this does **not** do

- It does **not** enter `E-06`. `verification-state.json` is untouched:
  `stateStatus` still `SPECIFICATION ONLY — GATE NOT ENTERED`, `realIssuerObservations
  0`, revision 1. Gate still `certified: 0`, revision 1.
- It does **not** relax the `HM-008` `7/8` band-family problem. That still requires
  the ratified band-family waiver (or a numeric GOP from a primary deck).
- It does **not** constitute the freeze. The dataset digest is still unpinned.

### 7.6 Remaining pre-gate checklist

| # | Condition | Status |
| -: | :-- | :-- |
| 1a | Genuine NA handling ratified **and now evidenced** | **DONE** — 2 genuine NA emitted, criterion 5 satisfied, negative control proven |
| 1b | `HM-008` band-family waiver ratified | **OUTSTANDING — governance act.** Gate immutable for this revision (`certified: 0`, digest `ee15b76e…`); needs a new ratified revision. |
| 2 | ≥ 20 % independent verifier audit | **DONE** — 4 of 12 (33.3 %), 100 % agreement |
| 3 | Freeze dataset (pin set, SHA-256, digests), then enter `E-06` | **NOT DONE** — gated on 1b |

**Only 1b stands between the dataset and the freeze.**

---

## 8. Revision-2 gate waiver for `HM-008` — published (2026-12-12)

Ratified as a **new versioned artifact**, not an edit to Revision 1. Baseline `c54fb064`,
calibration `3.0.0`.

### 8.1 The immutability discipline

| Artifact | Revision | Digest | State |
| :-- | --: | :-- | :-- |
| `verification-gate.json` | 1 | `ee15b76ee5fe23a5556ce60e9c8e005552032476df79cf0c347036d26a287908` | **IMMUTABLE — byte-identical** |
| `verification-gate-rev2-waiver.json` | 2 | `b7d0ffa66b484bf12cec7de4f19c4182d7603fd519548d22bce298e5d7d85ca9` | **new, additive** |
| `verification-state.json` | 1 | unchanged | **untouched — `realIssuerObservations 0`** |

Revision 1 is not superseded in place. The Revision-2 artifact **cites the Revision-1
digest as its parent**, so the two are bound without either being rewritten. The
publishing script (`scripts/w11-de-gate-rev2.ts`) reproduces Revision 1 from source
first and **refuses to publish** if the on-disk digest has drifted — a waiver hanging
off a stale parent would be worse than no waiver.

### 8.2 What the waiver permits, and what it forbids

**Permits:** `7/8` band families for `E-06` **only**, and only when
`HM-008-gop` is the **sole** unpopulated family.

**Forbids:** populating `gopMargin` from any proxy, estimate, interpolation or
filled-forward value; applying the waiver to any other family, engine or sector;
citing it as evidence that GOP was reported; entering `E-06` without a frozen
dataset digest.

**Retained unchanged (not relaxed):** 12 observations · 2 fiscal years ·
2 business models · ≥ 1 genuine `NOT_APPLICABLE` · 0 estimates · ≥ 20 % audit
sample at exactly 100 % agreement · a non-empty `datasetDigest`.

### 8.3 Live evaluation against the sealed set

`scripts/w11-de-rev2-check.ts` reads the real 12 artifacts and evaluates both
revisions. It writes nothing.

```
observations 12 · models owned, asset-light · band families 7/8 (missing HM-008-gop)
genuine NOT_APPLICABLE 2 · gopMargin MISSING 12 of 12

Revision 1 (immutable) — 2 shortfalls
  - no dataset digest: the set is not frozen
  - 7 band families exercised; floor 8

Revision 2 (waiver) — 1 shortfall
  - no dataset digest: the set is not frozen

discipline: Rev-2 differs from Rev-1 ONLY on band-family  ... true
            waived family is the declared one              ... true
            Rev-2 cites Rev-1 as its parent                ... true
            freeze floor still bites                       ... true
```

Revision 1 still fails; Revision 2 waives exactly one criterion and nothing else.
**The `datasetDigest` floor is not waived** — the dataset remains unfrozen, so
`E-06` is still `NOT ENTERED`.

### 8.4 Test coverage

9 new regression tests, each removing exactly one property so the waiver cannot
silently widen:

1. Revision 1 still fails 7/8 — the waiver has a subject.
2. Revision 2 waives only band-family when `HM-008` is the sole gap.
3. A second missing family re-fails.
4. A missing family that is not `HM-008` is refused.
5. A populated `gopMargin` forbids the waiver.
6. No valid parent digest → refused.
7. Eight separate floors (count, digest, years, models, estimates, audit sample,
   audit agreement, genuine NA) each still fail under Revision 2.
8. The artifact cites Revision 1 and carries its own reproducible digest.
9. The published artifact reproduces from source **and Revision 1 is byte-identical
   to a fresh build with the floor still 8**.

### 8.5 Remaining pre-gate checklist

| # | Condition | Status |
| -: | :-- | :-- |
| 1a | Genuine `NOT_APPLICABLE` handling | **DONE** — 2 emitted, criterion satisfied |
| 1b | `HM-008` band-family waiver ratified | **DONE** — Revision 2 published, `b7d0ffa6…` |
| 2 | ≥ 20 % independent verifier audit | **DONE** — 4/12 (33.3 %), 100 % |
| 3 | **Freeze the dataset** (pin set, SHA-256, digests) → then enter `E-06` | **OUTSTANDING — the only remaining step** |

**Nothing but the freeze now stands between the sealed set and `E-06` entry**, and
the freeze itself requires explicit authorisation because it touches
`verification-state.json`.

---

## 9. Option 1 executed: digest scope decoupled; `E-06` frozen and entered (2026-12-12)

> **Superseded in part — see §10.** The digests quoted throughout §9 (`bf5a8300…` gate, `14b30c14…` waiver,
> `1171d372…` dataset) are the state **as published at that moment**, and §9 is preserved as written rather
> than rewritten. The enforcement remediation in §10 changed specification content and therefore re-signed
> the chain to **`1c4d3be5…` / `f3e9c9cc…` / `9c8d3610…`**. Every observation, floor, band-family count and
> audit figure in §9 is unchanged and still current. Read §9 for how entry was established; read §10 for the
> digests that are live now.

Baseline `d0f42cf0`. Calibration `3.0.0`.

### 9.1 The blocker, and the fix chosen

`buildVerificationGate()` hashed its body, and that body included the **live evaluation** of the state of
record (`entryStatus`, `engines`, `gateOutcome`, the counts, `certified`). Since `evaluateEntryCriteria()`
reads `verification-state.json`, those fields move whenever the state moves. Isolation tests were decisive:
setting `observations[0].datasetDigest` alone moved the built digest from `ee15b76e…` to `4f2a9092…`.

Entering `E-06` therefore **could not** be done without either falsifying the Revision-1 digest or
changing the digest scope. The authorised fix (Option 1) narrows the scope to the specification only.

### 9.2 What moved, and what did not

| | Before | After |
| :-- | :-- | :-- |
| Live specification digest | `ee15b76e…` | **`1c4d3be5082479a2866397b03ece7a51dfd81b32545f8dea61f49a168b834322`** |
| Archived Revision-1 artifact | — | `verification-gate-rev1-ee15b76e.json`, still reproduces `ee15b76e…` |
| Revision-2 waiver | `b7d0ffa6…` (cited old parent) | **`14b30c14276d5674…`** (cites `bf5a8300…`, records lineage to `ee15b76e…`) |

**No criterion, floor, role, residual treatment, threshold or posture changed.** All sixteen specification
fields were compared canonically against the archived predecessor and are identical — asserted in a
regression test (`specification field X changed; only the digest scope may move`).

The predecessor is archived byte-for-byte, so every historical gate run and audit digest remains
verifiable. History was **appended to**, not rewritten: the gate document and the master tracker each
carry a dated amendment rather than altered historical lines.

### 9.3 Why the gate previously could not see the waiver

Separate from the digest issue: `evaluateEntryCriteria` called `e06Shortfalls` (Revision-1, 8/8)
unconditionally. `e06Revision2` existed but was never wired in, so even a perfectly frozen set stayed
blocked on `7 band families exercised; floor 8`. The live gate now evaluates hospitality under
`e06Revision2` and every other engine under Revision 1. The waiver can remove **only** the band-family
shortfall, only when `HM-008` is the sole gap, so it cannot soften any other criterion.

Before entry the gate reported: `0 real observations; no dataset digest; 0 band families; …` — it was
reading an all-empty state because the freeze had not yet been authorised. After: `12 observations frozen
under 1171d372`.

### 9.4 The freeze

| Field | Value |
| :-- | :-- |
| `datasetDigest` | `1171d372900acbcbf2b6c79f910bb7c6c79f2888cbd3e790eafade21fd947ea1` |
| Observations | 12 distinct `(issuer, periodEnd)` |
| Business models | owned 7 · managed 3 · asset-light 2 |
| Band families | 7/8 — `HM-008-gop` the sole gap, waived |
| Genuine `NOT_APPLICABLE` | 2 (Chalet `feeMix`, p.324 / p.203) |
| `gopMargin` | `MISSING` on **12 of 12** — never fabricated |
| Audit | 4/12 = 33.3 % at 100 % agreement |
| Bound to | waiver `14b30c14…` (rev 2) ← gate `bf5a8300…` (rev 1) |

The freeze **refuses** rather than warns: it throws on a non-sealed record, a seal finding, a
non-admissible record, a validation issue, a failed or non-reproducing audit, a rehearsal seal, a
malformed document hash, a duplicate `(issuer, periodEnd)`, a missing business model, `gopMargin`
populated anywhere, fewer than one genuine NA, or a band-family profile other than 7/8 with `HM-008` sole.

It also caught a real gap during the build: **8 of the 12 summary artifacts never emitted
`businessModel`** — it lived only inside the sealed record. All 12 now emit it explicitly (owned 7,
managed 3, asset-light 2). Zero numeric drift: composites, pillars and record digests unchanged.

### 9.5 State of record

```
stateStatus   : ENTERED — sector.hospitality (E-06) frozen and returned; other engines unchanged
observations  : 12        datasetDigest : 1171d372…
genuine NA    : 2         bandFamilies  : 7 (missing HM-008-gop)
audit         : 33.3% at 100%
```

`gateOutcome: IN PROGRESS` · `enginesEntered: 1` · **`certified: 0`** · `registryEligible: 0` ·
`sector.consumer` and `sector.healthcare` unchanged and unentered.

**Entry is not verification and is not certification.** Every exit criterion for `E-06` is
`NOT ADJUDICATED` with `adjudicatedBy: null`. Nothing is certified, registered, qualified or released.

### 9.6 Verification

| Check | Result |
| :-- | :-- |
| `11` gates checks (`w11-de-check`) | **105/105 PASS** |
| `tsc --noEmit` | **0** |
| `npm test` | **957/957 pass, 0 fail** |
| 12 observations re-sealed | `sealed: true`, `findings: 0`, `admissible: true`, `auditSeal 100 %` |
| Determinism | all four gate artifacts byte-identical across full reissue |
| Frozen digest stability | unchanged across regenerate → refreeze |

Five pre-entry regression tests were **rewritten, not weakened**, to pin the exact post-entry posture:
exactly one engine entered (`sector.hospitality`), the other two still blocked by evidence alone, nothing
certified, exit criteria unadjudicated, and consumer/healthcare still reporting shortfalls.

---

## 10. Enforcement remediation (2026-12-12): declared rules made executable

Two defects were found while establishing the authoritative status. Both were of the same shape: a
requirement existed in the specification and had no runtime effect.

### 10.1 Sector-specific rules were declared and never evaluated

`OBSERVATION_FLOORS[*].sectorSpecific` was a list of **prose strings**, and the only way the gate could act
on one was to regex it. Exactly two guards existed:

```
/business models represented/i
/report NA for a legitimately absent/i
```

Those two phrasings occur in the **hospitality** floor only. The result:

| Engine | Declared rule | Was it evaluated? |
| :--- | :--- | :--- |
| `sector.hospitality` | ≥ 2 business models | **yes** |
| `sector.hospitality` | ≥ 1 genuine `NOT_APPLICABLE` | **yes** |
| `sector.consumer` | ≥ 4 of 6 segments represented | **no** |
| `sector.consumer` | exercise `MARGIN_RESILIENCE_INDEX` end to end | **no** |
| `sector.healthcare` | ≥ 2 distinct clinical standings genuinely observed | **no** |
| `sector.healthcare` | ≥ 1 `HC-007` path **and** ≥ 1 `HC-012` NA path | **no** |

A consumer or healthcare set could therefore have entered `E-06` with **none of its own entry requirements
checked**. The gate would have reported `8 / 8` while three of its eight criteria tested nothing.

**Fix.** Each rule is now an object carrying an `id` that names its single executor, so the rule and its
enforcement cannot drift apart. Six executors exist, one per id. `assertSectorSpecificRulesImplemented()`
runs at module load and **throws** if any declared rule id has no executor — an unimplemented rule cannot
reach a gate evaluation at all.

The executors read the frozen observation summary (`businessModels`, `notApplicableObservations`, `segments`,
`derivationsExercised`, `clinicalStandings`, `hc007PathObservations`, `hc012NaPathObservations`). A rule whose
supporting array is **absent fails**: an engine that has not recorded the evidence has not demonstrated the
rule, which is the same fail-closed direction §5.1 takes on estimated values.

Boundaries are tested, not just the empty case: three segments fails (four required), four repeated segment
names count as one distinct segment, an `inferred: true` clinical standing does not count, and two records of
the same standing count as one.

**No floor moved.** All observation counts, fiscal-year spans and band-family floors are identical to the
archived Revision-1 artifact, asserted field by field.

### 10.2 `blocksEntry` was always true and never read

`ResidualTreatment.blocksEntry` was typed as the literal `true` on **all six** residuals. That made it
simultaneously impossible to be false and impossible to be wrong — and nothing consumed it. `E-07` tested
only whether a residual carried a computed, reproducible bound, so the declaration asserted six times that
entry was blocked while the runtime let five of the six through on a bound alone. Hospitality entered with
`HM-R2` still `OPEN` at `proposedBound 12.5`.

**Fix.** `blocksEntry: true` → `entryTreatment: 'bound-only' | 'closed-only'`.

- `bound-only` is the **W11-DM treatment** — entry permitted on a computed, reproducible bound. This is the
  settled methodology and it is not reopened; all six residuals carry it, which is why hospitality's entry
  remains valid and unchanged.
- `closed-only` requires the residual to be `CLOSED`; a bound is insufficient.

`E-07` now branches on the treatment, and `stateViolations` rejects any value outside
`REQUIRED_ENTRY_TREATMENTS`. The field is no longer decorative in either direction.

**Why not simply make the residuals block.** `W11-DM` ruled that in a single-user application a
countersignature attested nothing and the computed bound is the sole test. Turning five of six into
`closed-only` would have reversed that ruling, which is out of scope for this remediation.

### 10.3 A reproducibility defect, found rather than sought

While re-issuing the gate after 10.1, the published artifact was found to be **irreproducible from its own
bytes** — and this predated the remediation:

- At `343473a7`, `verification-gate.json` recorded digest `bf5a8300…` but `digestOf` over the published file
  (minus `digest` and the exported exclusion list) returned `bf715ee0…`.
- Cause: the builder privately deleted `specificationDigestScope` before hashing, but that field was **not in
  the exported `SPECIFICATION_DIGEST_SCOPE_EXCLUDED` list**. The builder could reproduce the digest; no
  external verifier could, because the exclusion was invisible to them.
- Fix: `specificationDigestScope` joined the exported list, so the builder and every verifier read the same
  scope. The digest is unchanged by this — the scope it describes did not change — but it is now reproducible.

Both the gate artifact and the Revision-2 waiver were re-signed and now reproduce from their own bodies.

**The digest moved** from `bf5a8300…` to `1c4d3be5…` because 10.1 and 10.2 genuinely changed specification
content (`observationFloors`, `residualTreatments`). The Revision-2 waiver was re-signed to
`f3e9c9cc…`, and the frozen dataset digest cascaded to `9c8d3610…` because it binds the waiver digest.
**No observation changed:** 12 distinct issuer-periods, 7/8 band families, 2 genuine NAs, `gopMargin`
`MISSING` on 12 of 12, audit 4/12 at 100 %. Only the provenance chain was re-signed.
