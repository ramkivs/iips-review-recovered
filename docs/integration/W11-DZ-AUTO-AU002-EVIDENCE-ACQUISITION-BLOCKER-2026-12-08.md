# W11-DZ — Auto `AU_CAPACITY_UTILISATION` Evidence Acquisition: Disclosure Survey and Admissibility Blocker

**Status: `EVIDENCE ATTEMPTED — NO OBSERVATION ADMITTED`. `Q-GAP-4` is NOT reduced. Nothing implemented.**

> **The outcome, stated first, as instructed by the task's own stop condition.** *"If the available filings cannot
> support a valid observation, record the precise missing disclosure and stop rather than manufacturing a value."*
> **Two independent conditions each independently prevent a valid observation.** Neither is a missing disclosure —
> the disclosures exist. Both are **acquisition-admissibility** failures under W05. **No observation was created.**

| | |
| :--- | :--- |
| **Date** | 2026-12-08 |
| **Baseline** | `0e3c82b` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged |
| **Scope** | `sector.auto::AU_CAPACITY_UTILISATION` evidence acquisition **only** |
| **`Q-GAP-4`** | **NOT reduced — unchanged** |
| **GRA / G-3** | unchanged — **61 / 37 / 18** · **3 of 12** |

---

## 1. Why no observation could be admitted — two independent blockers

### Blocker A — acquisition method: no scripted retrieval, and none may be claimed

**[OBSERVED]** `rightsRecord.ts` states the closed rule:

> *"There is no automated-exchange-retrieval member and none may be added by a caller: the W05 assessment rules out
> scripted retrieval, so no record may claim one."* (`rightsRecord.ts` L60–64)

`ACQUISITION_METHODS` is a **closed set**: `MANUAL_PERSONAL_LOCAL`, `OPERATOR_SUPPLIED_FILE`,
`SYNTHETIC_GENERATION`, `UNKNOWN`.

**What actually happened, recorded truthfully:** filings were retrieved by an **agent using a network page-fetch
tool and text-extraction pipeline**. That is **automated retrieval**. It is **not** `MANUAL_PERSONAL_LOCAL`.
Recording it as `MANUAL_PERSONAL_LOCAL` would be a **false provenance declaration** — precisely what the contract
exists to refuse. There is also **no `DOCUMENT_DIGEST_MATCHED` equivalent** available through this pipeline:
`fetch_page` returns **re-typeset text**, not source bytes, so a **source-byte SHA-256 cannot be computed** and the
"no page collation obtained" caveat cannot be discharged.

**Conclusion:** no rights record can truthfully declare this acquisition method. Fail closed.

### Blocker B — no ADMITTED source-rights declaration exists

**[OBSERVED — reproduced by execution]** Building a rights record with the evidence that *does* exist fails closed:

```
status            : UNKNOWN
entitlementStatus : UNKNOWN
retentionStatus   : UNKNOWN
statusReason      : the dataset carries no source-rights declaration;
                    an absent declaration is UNKNOWN, and nothing is not permission
```

The mechanism works exactly as designed: **an operator assertion without evidence is not permission.** A valid
observation additionally requires an **ADMITTED `SourceRightsDeclaration`** with a supported basis — which does not
exist for any Auto filing.

**These are not documentation gaps that more searching would close. They are conformance requirements that this
execution environment cannot satisfy.**

---

## 2. Disclosure survey — the filings exist, and this is what they actually disclose

**[OBSERVED]** Surveyed the primary filings directly. This part is real work and it is recorded, because it tells
the PA exactly what the eventual dataset can be built from.

| Issuer | Period | Installed capacity disclosed? | Production disclosed? | **Utilisation disclosed directly?** | Admissible? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Eicher Motors (Royal Enfield)** | FY2025-26 | ✅ ~**1.46 million** units p.a. (4 plants) | ✅ **12,41,256** units (highest ever) | ⚠️ **~90%** — *reported by an aggregator summarising the filing*; **could not be located in the fetched report text** | ❌ no |
| **Maruti Suzuki** | FY2025-26 | ⚠️ **"2.9 million units as of 30 July 2026"** — a date **after** the 31-Mar-2026 period end | ✅ **23.4 lakh** (2.34 mn) | ❌ not disclosed | ❌ no |
| **Ashok Leyland** | FY2024-25 / FY2025-26 | ❌ not located | ✅ **1,95,097** (FY25) / **2,20,437** (FY26) | ❌ not disclosed | ❌ no |

### 2.1 The Maruti Suzuki point is substantive, not pedantic

Maruti's own Annual Integrated Report 2025-26 states: *"As of **30th July 2026**, the Company's total installed
manufacturing capacity stood at **2.9 million units** per annum."* That capacity figure is dated **four months after
the 31 March 2026 period end**, and it includes capacity commissioned *after* the year. Pairing it with FY26
production would compute **a utilisation ratio over mismatched periods** — and `PA-B4-CAL-055` requires the
consolidated perimeter and rated capacity to correspond to the same disclosed basis. **The naive calculation
(2.34 mn ÷ 2.9 mn = 80.7%) would be wrong, and I have not recorded it.** A correct Maruti observation needs the
capacity *at 31-Mar-2026*, which the report does not state at that date.

### 2.2 The Eicher point is a provenance gap, not a value

Eicher is the **strongest candidate**: it discloses a stated capacity (~1.46 mn), actual production (12,41,256), and
appears to disclose a utilisation percentage (~90%). But the percentage was observed **only via a third-party
aggregator**, not in the filing text this environment could verify. **PA-B4-CAL-055 permits a directly disclosed
utilisation percentage, and a filing-backed ~90% would be a valid `AU-002` observation without any derivation.** Verifying
it requires the specific report page — which brings us back to Blocker A.

---

## 3. What would be required to produce a valid observation

**All four are mandatory; none is satisfied.** Recorded so the next attempt is unambiguous.

| # | Requirement | Status |
| --: | :--- | :--- |
| 1 | **Human operator** downloads the filing personally under `MANUAL_PERSONAL_LOCAL` | ❌ not done — retrieval was automated |
| 2 | **Source-byte SHA-256** of the filing recorded (PDF untracked, e.g. `~/.iips/sources/`) | ❌ impossible via re-typesetted text |
| 3 | **Verified page reference** showing exactly where capacity / production / utilisation appear | ❌ page collation not obtained |
| 4 | **Verified `DatasetRightsRecord`** resolving to `ELIGIBLE_LOCAL_PERSONAL_USE`, plus an ADMITTED declaration | ❌ fails closed to `UNKNOWN` |

**One thing the survey does settle:** if the operator captures the **Eicher FY2025-26 filing** with a verified page
reference to the utilisation disclosure, **no derivation is needed** — `PA-B4-CAL-055` accepts a directly disclosed
consolidated percentage. That is the smallest possible valid dataset: **one observation, one filing, one page.**

---

## 4. What this record does NOT do

- **No observation created.** No value recorded for any issuer.
- **No fabricated, reconstructed or averaged figure.** No industry average substituted for an issuer observation.
- **No projection treated as realised.** FY2023P–FY2025P remain excluded, as `PA-W11-SCORE-04` §3.2 requires.
- **No utilisation computed from mismatched periods** (§2.1).
- **No rights record committed** — a record that would resolve to `UNKNOWN` is not a valid dataset and is not
  evidence of one.

---

## 5. Gap status — nothing is reduced, and that is the honest answer

| Gap | Before | After |
| :--- | :--- | :--- |
| `Q-GAP-4` (`W05` filing datasets) | OPEN — 0 Auto datasets | **OPEN — 0 Auto datasets** |
| `Q-GAP-1` (`v2.0.0` wiring) | OPEN | OPEN |
| `Q-GAP-2` (`AU-007` Batch 6) | OPEN | OPEN |
| `Q-GAP-5` (capture-bound host pass) | OPEN | OPEN |
| `Q-GAP-6` (Stage-3 transition) | OPEN | OPEN |
| **Instrument B** | blocked | **blocked** |

**Claiming a partial closing of `Q-GAP-4` would be false.** A disclosure *survey* is not an *admitted dataset*, and
`Q-GAP-4` asks for `W05` provenance-verified filing datasets. **It remains exactly where it was.**

---

## 6. Next valid action

**Transfer the evidence task to the human operator, with this record as the specification.**

1. Operator downloads **Eicher Motors Integrated Annual Report 2025-26** personally and stores the PDF locally
   (outside the repository).
2. Operator records its **SHA-256**, locates the utilisation disclosure page, and records the **page reference**.
3. Operator completes a `DatasetRightsRecord` with `acquisitionMethod: MANUAL_PERSONAL_LOCAL` and the digest in
   `evidenceRefs`.
4. Only then may a `AU_CAPACITY_UTILISATION` observation for **one issuer-period** be written — and it should state
   whether it uses the **directly disclosed ~90%** (§2.2) or a derivation, and confirm **no page collation caveat**.

**This is evidence work. It is not a methodology decision** — `AU-002`'s bands are approved (`PA-B4-CAL-055`) and
confirmed (`PA-W11-SCORE-04`). **It is not an implementation decision.** It cannot be completed in this environment.

---

## 7. Boundaries preserved

- **IRR only.** No IPD write. Nothing installed on any host.
- **No calibration, mapping, engine, runtime or certification change.**
- **`AU-002` remains `CONFLICT`** · **`AU-007` remains `UNMAPPED`** · **2 blocked REQUIRED inputs**.
- **Instrument B not attempted.**
- **No claim that this reverses or satisfies `PA-B4-QUAL-01` Option Q-1.**
- **No supplier-level validation claimed** — no supplier evidence was sought or found.
- **GRA `61 / 37 / 18`; `G-3` 3 of 12 — unchanged.** Routing state unchanged.
- **PR #699 OPEN, unmerged.**
