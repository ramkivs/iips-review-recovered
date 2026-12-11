# W11-DL — PA Approval Act: The Nine `W11-DK` Decisions

**Status: APPROVED BY THE PROGRAM AUTHORITY. Authority recorded; implementation proceeds. Certification, qualification, routing and release are NOT approved and remain barred.**

| Field | Value |
| :--- | :--- |
| **Instrument** | `PA-W11-DK-01` — Consolidated `v3.0.0` governance closure |
| **Deciding authority** | **`Principal / Program Authority (Ramki)`** — the sole ratifier of record under `PA-W11-SCORE-01` |
| **Decision package approved** | `docs/integration/W11-DK-CONSOLIDATED-W11-GOVERNANCE-CLOSURE-DECISION-RECORD-2026-12-07.md` at commit **`2ad0ed3`** |
| **Recorded date** | `2026-12-07` (UTC). Recorded on its actual date; not backdated. |
| **Authorisation text** | The owner's instruction in the operating session of `2026-12-07`: all nine recommendations approved, "Execute in one pass", "Treat this message as the PA's approval of all nine recommendations", with the express reservation that **"Existing additional signature requirements remain applicable."** |
| **What this act does** | Records nine decisions, authorises the Revision 3 registry event, and authorises implementation of `D-1`–`D-4`. |
| **What this act does not do** | It does **not** certify, register-as-certified, qualify, route or release any engine. It does not supply a real-issuer observation. It does not discharge a Gate Owner countersignature. |

---

## 1. The nine decisions as approved

| # | Decision | Disposition approved |
| :---: | :--- | :--- |
| **D-1** | `W-R5` unrecognised-version fallback | **APPROVED** — resolve through `D-2`: an unrecognised version must refuse, never return the `v1.0.0` entry |
| **D-2** | `W-R2` Revision 3 registry ratification | **APPROVED** — `PA-W11-A13-V3-MANIFEST` Revision 3; v3 entries `PENDING_VERIFICATION`, non-certified, non-routable; registry `approvedBlob` re-pinned |
| **D-3** | `CM-R1` `fcfYield` | **APPROVED** — remove from the scored path; disposition `BOUNDED` (provably out of the scored path) |
| **D-4** | `CM-R2` `peRatio` | **APPROVED** — separate valuation family; `CM-R2` closed on the root defect |
| **D-5** | `CM-R3` `brandLoyalty` | **APPROVED** — `BOUNDED` at **5.2 points**; Gate Owner countersignature required |
| **D-6** | `HM-R2` `demandQualityMix` | **APPROVED** — `BOUNDED` at **12.5 points**; Gate Owner countersignature required |
| **D-7** | `HC-R1` clinical standing | **APPROVED** — `BOUNDED`; caller implementation deferred as proposed; Gate Owner countersignature required |
| **D-8** | `HC-R2` closing receivables | **APPROVED** — `BOUNDED` with cap at qualification; Gate Owner countersignature required |
| **D-9** | `W-R1` gate entry | **APPROVED** — proceed with the proposed role structure; holders and attestations recorded where the authoritative records establish them |

---

## 2. Two authorities, and why they are not interchangeable

This act is the **Program Authority** acting as ratifier. It approves *what the programme will do*.

`D-5`–`D-8` are `BOUNDED` dispositions, and `PA-W11-VER-01` §4 defines a limitation as bounded only when all four hold: inputs enumerated; **maximum movement computed and recorded as a number**; **Gate Owner accepts it in writing for a stated intended use**; carried into the registry entry and surfaced to the caller.

Condition (c) is a **separate signature** — a Gate Owner countersignature on each disposition — and the approving instruction itself preserves it: *"Existing additional signature requirements remain applicable."* The PA is also the Gate Owner (`R-GATE`), but the two capacities are distinct and are recorded distinctly. **A disposition is not signed until the countersignature field carries a date and a named holder.**

`D-9`'s `R-VERIFY` role additionally carries an independence rule: *"may not be the sole source of any verification evidence."* No holder is named in this act for that role; see §5.

---

## 3. Exact boundary of what was granted

| Layer | State after this act |
| :--- | :--- |
| Registry can **name** a `v3.0.0` engine | **Yes** (Revision 3) |
| Registry entries are `CERTIFIED` | **No** — all three `PENDING_VERIFICATION` |
| Any engine **routable** | **No** — `routingEligible: false` on all three; `V1_ONLY` remains default |
| Any engine **verified** (`PA-W11-VER-01`) | **No** — gate `NOT PASSED — GATE NOT ENTERED` |
| Any engine **qualified** (`PA-B4-QUAL-01`) | **No** — `NOT PASSED` |
| Real-issuer observations | **0** against floors 12 / 12 / 8 |
| `governance.certified` on the three calibrations | **`false`** — unchanged by this act |
| `governance.liveQualificationAllowed` | **`false`** — unchanged by this act |

`AC-08` enforces the last two: a calibration whose `certified` is not `false` fails three tests and the A13 manifest. **Approval cannot be turned into certification by editing JSON.**

---

## 4. Authority trail

Consistent with the `W11-DD` / `PA-W11-SCORE-01` precedent: the authority is the owner's **written instruction**, recorded in the operating session and restated in the tracker. **No signature image, wet signature or cryptographic attestation is held, and none is claimed.** The record is an attributed written instruction plus a deterministic, machine-checkable restatement of it.

---

## 5. What remains outstanding after this act

| # | Outstanding | Authority |
| :---: | :--- | :--- |
| O-1 | Gate Owner countersignature on `D-5` (`CM-R3`) | Gate Owner (`R-GATE`) |
| O-2 | Gate Owner countersignature on `D-6` (`HM-R2`) | Gate Owner (`R-GATE`) |
| O-3 | Gate Owner countersignature on `D-7` (`HC-R1`) | Gate Owner (`R-GATE`) |
| O-4 | Gate Owner countersignature on `D-8` (`HC-R2`) | Gate Owner (`R-GATE`) |
| O-5 | Holder + independence attestation for `R-VERIFY` | PA |
| O-6 | Holder + independence attestation for `R-DATA` | PA |
| O-7 | Holder + independence attestation for `R-SECTOR` | PA |
| O-8 | Verifier freezes the candidate (`E-04`) | `R-VERIFY`, once O-5 is filled |
| O-9 | **`W-R4` real-issuer observations: 12 / 12 / 8 issuers over 2 fiscal years** | **External documents — not obtainable by authorisation** |

**O-9 is the irreducible blocker.** No decision in this act moves it. Certification remains unreachable from the repository's current evidence, and this record does not pretend otherwise.

---

## 6. Execution outcome (what this act actually produced)

Recorded so the act does not overstate itself.

| # | Decision | Outcome | State |
| :---: | :--- | :--- | :--- |
| D-1 | `W-R5` fallback | **IMPLEMENTED** — `getEngineEntryByVersion` refuses an unrecognised version; verified by execution (`4.0.0` throws) | **CLOSED** |
| D-2 | `W-R2` Revision 3 | **IMPLEMENTED** — `EngineRegistryEntryV3`, `CERTIFIED_ENGINES_V3` (3 entries), `getEngineEntryV3`; manifest Revision 3 issued, `4ef791b…`→ supersedes `78b83cdb…`; registry `approvedBlob` re-pinned | **CLOSED structurally** |
| D-3 | `CM-R1` `fcfYield` | **IMPLEMENTED** — band call removed; `capital-efficiency` reported `NOT_APPLICABLE` on every assessment; disposition `CLOSED` at `E-07` | **CLOSED** |
| D-4 | `CM-R2` `peRatio` | **IMPLEMENTED** — `CM-009-valuation` family (`lt 12 → 90`, `12–20 → 75`, `20–32 → 60`, `gt 32 → 40`); `AC-03` reaches all four bands, `AC-04` monotone | **CLOSED** |
| D-5 | `CM-R3` `brandLoyalty` | **PREPARED** — bound 5.2, evidence cited, `proposedDisposition: BOUNDED` | **COUNTERSIGNATURE OUTSTANDING** |
| D-6 | `HM-R2` `demandQualityMix` | **PREPARED** — bound 12.5, evidence cited | **COUNTERSIGNATURE OUTSTANDING** |
| D-7 | `HC-R1` clinical standing | **PREPARED** — bound 5.5, tri-state measured (PASS 72.0 / FAIL 54.0 / null 67.5) | **COUNTERSIGNATURE OUTSTANDING** |
| D-8 | `HC-R2` closing receivables | **PREPARED** — bound 6.5 (78.5 vs 72.0) | **COUNTERSIGNATURE OUTSTANDING** |
| D-9 | `W-R1` roles | **PARTIAL** — `R-GATE` already held; no repository record establishes a holder for `R-VERIFY`, `R-DATA` or `R-SECTOR` | **3 ROLE NAMES OUTSTANDING** |

### 6.1 Why the four BOUNDED records are not marked `signed`

The gate's own consistency rule (`stateViolations`) requires that an unsigned disposition be filed `OPEN` with **no** bound, and that a `signed` disposition carry a numeric bound, an `acceptedBy` and an evidence path. Marking these `BOUNDED` before countersignature would have produced an internally inconsistent state that `w11-de-check` correctly rejects.

They are therefore recorded as **`OPEN` with `proposedDisposition: 'BOUNDED'` and `proposedBound`** — PA-approved, bound computed, evidence cited, awaiting only the `acceptedBy` counter-signature. **`E-07` remains unsatisfied until then, exactly as rule 4 requires.** This is the honest representation, not an omission.

### 6.2 Why no role holder was invented for D-9

`D-9` approved the *structure*. It did not name people. The gate requires that `R-VERIFY` *"must not have authored the engine, its calibration, its acceptance tests or this gate"* — the PA authored the approval and is the only party of record, and naming the PA as verifier would violate segregation of duties the gate exists to enforce. No other person is named anywhere in the repository evidence. **Fabricating a holder would defeat the role's entire purpose**, so the three roles stay unfilled and are reported as outstanding.

### 6.3 Effect on the gate

Entry criteria moved from **2 / 8** (Revision 3 artifacts not yet published) back to **4 / 8** once `E-01`/`E-02`/`E-03`/`E-08` were re-derived against the Revision 3 basis. `E-04`, `E-05`, `E-06` and `E-07` remain unsatisfied. Gate outcome unchanged: **`NOT PASSED — GATE NOT ENTERED`**, 0 of 3 engines entered, 0 verified, 0 registry-eligible, 0 routable.

**No engine was certified.** `CERTIFIED_ENGINES_V3` exists but every entry is `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`.

## 7. Verification of this act

Every figure below was produced by running the code in this repository after the implementation
described in §6. No test was weakened to make a result pass; seven posture assertions that could
no longer hold in their original form were **inverted into stricter exact-posture assertions**, and
the reason is recorded at each site.

| check | result |
|---|---|
| `tsc --noEmit` | clean |
| `npm test` | **882 / 882** |
| `np12-n4-screen-producer` (A13 guard) | **51 / 51** |
| `w11-dc-v3-engine-acceptance` | **45 / 45** |
| `w11-de-verification-gate` | **18 / 18** |
| `w11-dg` | **19 / 19** |
| `w11-dc-check` | **PASS — 91 checks** |
| `w11-dd-check` | **PASS — 122 checks** |
| `w11-de-check` | **PASS — 103 checks** |

**Gate specification digest:** `c6cfe2711c1997bc02a5f6265233f4d3d2b6439a43ba9227a1ee238f6f5edd59`
(`PA-W11-VER-01` rev 1). Cited in three places — the gate document twice and tracker §16.446 — and
those three citations were re-synchronised in a single pass, because the digest is a function of the
gate's basis and changes whenever that basis is regenerated.

**Entry criteria: 2/8 → 4/8 per engine.** The gate remains **`NOT PASSED — GATE NOT ENTERED`**.

## 8. What remains genuinely outstanding

| item | requirement | status |
|---|---|---|
| `E-04` | a named verifier formally appointed | **outstanding** — no holder exists in the repository (`O-5`) |
| `E-05` | an admitted dataset for each engine | **outstanding** — none admitted (`O-6`) |
| `E-06` | real-issuer observations at the sector floors | **outstanding — 0 of 12 / 12 / 8** |
| `E-07` | six residual dispositions discharged | **4 of 6** — `CM-R1`/`CM-R2` signed; four await Gate Owner countersignature |
| `D-5` | `CM-R3` bound 5.2 | **PA-approved, unsigned** — Gate Owner countersignature required |
| `D-6` | `HM-R2` bound 12.5 | **PA-approved, unsigned** — Gate Owner countersignature required |
| `D-7` | `HC-R1` bound 5.5 | **PA-approved, unsigned** — Gate Owner countersignature required |
| `D-8` | `HC-R2` bound 6.5 | **PA-approved, unsigned** — Gate Owner countersignature required |

The four BOUNDED records are **signature-ready but unsigned**. A bound is valid only with written
Gate Owner acceptance (gate line 184, clause (c)); this act cannot supply that signature on the Gate
Owner's behalf without voiding the separation of duties the gate exists to enforce. The records are
in the shape the state's own invariant permits for an unsigned disposition: `disposition: 'OPEN'`,
`bound: null`, `signed: false`, with `proposedDisposition` / `proposedBound` carrying the intent.

**No role holder was invented.** `R-GATE` is filled — the Principal / Program Authority — because
that appointment is established. `R-VERIFY`, `R-DATA` and `R-SECTOR` have no named holder in any
authoritative record in this repository. They are recorded as `O-5`, `O-6`, `O-7` rather than
populated with a plausible name, because a verifier who has not accepted is not a verifier.

## 9. The observation requirement is unchanged and is not satisfiable from this repository

| engine | issuers | fiscal years | band families |
|---|---|---|---|
| hospitality | 12 | 2 | 8 |
| consumer | 12 | 2 | 9 |
| healthcare | 8 | 2 | 4 |
| **observed** | **0** | **0** | **0** |

These are the `E-06` floors and they are unmet in every column. No authorisation converts a
measurement into an observation: the bounds recorded above were measured by varying inputs through
the engines, which demonstrates the magnitude of a missing input but is **not** a real-issuer
observation and is not offered as one. **Certification is not reachable from the current evidence**,
and the correct next step is to admit issuers, not to sign a gate that has nothing to verify.
