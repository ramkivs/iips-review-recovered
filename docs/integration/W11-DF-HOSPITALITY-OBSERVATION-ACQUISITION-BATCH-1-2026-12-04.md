# W11-DF — Governed Real-Issuer Observation Acquisition, Hospitality Batch 1

**Status: MECHANISM DELIVERED — DATA NOT OBTAINED. 0 admissible issuers, 0 admissible observations, 0 of 8 band families covered. `W-R4` remains open and `PA-W11-VER-01` entry criterion `E-06` remains unsatisfied.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DE` follow-on, `W11-DF` |
| Date | `2026-12-04` |
| Engine | `sector.hospitality` — `HospitalityScoreEngineV3`, calibration `3.0.0` (`f7f2a508…` pin), ratified under `PA-W11-SCORE-01` |
| Gate requirement served | `PA-W11-VER-01` `E-06` (observation floor) and `V-09` (observation audit) |
| Corpus | `iips-platform/qualification/hospitality-batch-1/` |
| Evidence | `docs/integration/artifacts/w11-de-2026-12-04/…` gate + `docs/integration/artifacts/w11-df-2026-12-04/acquisition-evidence.json` — digest `b8d348d7684f46424ff9ee9f41c9073fbac130a8914e2452506b83d76b5f4909` |
| Missing-observation ledger | `docs/integration/artifacts/w11-df-2026-12-04/missing-observation-ledger.json` — digest `841a9b8356dd569a0c13ecee97e59d30fd210cda3215ea2922344824d6a296ff` |
| Enforced by | `scripts/w11-df-check.ts`, `tests/regression/w11-df-observation-acquisition.test.ts` |

---

## 1. The result, first

**No real hospitality issuer observation was obtained, because no source document is reachable from this environment.**

- Repository: contains no hospitality issuer financial statements. `operatingMetricRecords` is `0` on the installed dataset (`IID-S4-R6-OPERATING-METRICS-2026-11-18.md`), so the governed-dataset path is empty too.
- Network: no access to issuer filings, exchange archives, annual-report repositories or issuer websites. Only package registries are reachable.
- Consequence: no document can be archived, hashed and cited, and an observation without a cited archive is an assertion. `validateObservation` refuses it (`DOCUMENT_MISSING`, `DOCUMENT_ARCHIVE_MISSING`).

The alternative — filling nine plausible inputs for twelve plausible issuers — is exactly what `W-R4` and `V-09` exist to prevent, and the validator refuses it as `ESTIMATED_VALUE`. **A number that cannot be sourced is not a weaker observation; it is not an observation.**

What *was* delivered is the mechanism that makes the eventual numbers admissible, plus a self-test corpus that proves the mechanism works end to end without admitting a single figure.

---

## 2. The nine deliverables

| # | Deliverable | Where it lives |
| :--- | :--- | :--- |
| 1 | Machine-readable observation record schema | `src/qualification/observations/hospitalityObservation.ts` (`HOSP-OBS-V1`) |
| 2 | Schema validator + reproducible content digest | `validation.ts`, `canonicalObservationJson` / `digestOfObservationRecord` |
| 3 | Source-document archival and provenance structure | `SourceDocument` + `qualification/hospitality-batch-1/<corpus>/archive/` |
| 4 | Issuer and fiscal-period identity mapping | `IssuerIdentity`, `FiscalPeriod`, `periodAlignment.ts` |
| 5 | Observation → engine mapping | `engineMapping.ts` (`FIELD_TO_METRIC`, `toEngineInput`, `computeOutputs`) |
| 6 | Period alignment and data-quality validation | `alignPeriod`, `dataQualityIssues`, `FIELD_RANGES`, `selectRecordsOfRecord` |
| 7 | Reproducible Hospitality V3 execution | `computeOutputs` + `scripts/w11-df-acquire.ts` (`execution` block) |
| 8 | Independent ≥ 20 % audit at 100 % agreement | `audit.ts` (`selectAuditSample`, `auditRecord`, `auditCorpus`) + the separate evaluator `recomputeOutputs` |
| 9 | Evidence supporting `W-R4` | `acquisition-evidence.json`, `missing-observation-ledger.json`, this document |

---

## 3. The record schema (`HOSP-OBS-V1`)

One record = one issuer, one 12-month period, one engine, one calibration digest, one set of archived documents, one set of inputs, one recomputable output, one audit verdict.

| Block | Contents | Why it is there |
| :--- | :--- | :--- |
| `schema`, `recordId`, `engineId`, `engineVersion`, `calibrationDigest` | Pins the record to one engine build and one calibration | A score is only meaningful against the calibration that produced it |
| `issuer` | LEI, internal id, legal name, sector, sub-segment, business model, reporting currency, identity source ref, verifier and date | Identity, not a ticker guess; the business model selects the weight profile |
| `period` | Fiscal year, start, end, `MONTH_END`/`WEEK_END`, months, basis (`AS_FILED`/`RESTATED`), filing ref, `restatementOf` | A 12-month window that can be re-checked |
| `documents[]` | Doc id, kind, title, publisher, published/retrieved dates, archive path, SHA-256, bytes, locator | Provenance that a reviewer can re-hash |
| `inputs[]` | Field, metric id, unit, `NumericObservation` (value / presence / reason / source / periodEnd), optional derivation with terms | The IID-0 vocabulary, so absence keeps its meaning |
| `decisions[]` | Field, presence, closed-vocabulary reason, note | An absence must be a decision, not a hole |
| `outputs` | Pillars, composite, `notApplicable`, input digest | Recomputed by the validator, not trusted |
| `audit` | Sampled, status, date, auditor, agreement %, findings | The independent verdict travels with the record |
| `digest` | Canonical SHA-256 of the record without its digest | Any edit after hashing is detectable |
| `synthetic` | Present only on self-test fixtures | Makes a fixture permanently inadmissible |

**Rejection codes** (closed vocabulary, 30 in total) include `SCHEMA_VERSION_UNSUPPORTED`, `SECTOR_NOT_HOSPITALITY`, `LEI_SHAPE_INVALID`, `IDENTITY_UNVERIFIED`, `SYNTHETIC_RECORD`, `PERIOD_MALFORMED`, `PERIOD_NOT_TWELVE_MONTHS`, `PERIOD_OUT_OF_WINDOW`, `DUPLICATE_ISSUER_PERIOD`, `DOCUMENT_MISSING`, `DOCUMENT_HASH_MALFORMED`, `DOCUMENT_HASH_MISMATCH`, `DOCUMENT_ARCHIVE_MISSING`, `SOURCE_REF_UNRESOLVED`, `ESTIMATED_VALUE`, `VENDOR_DERIVED_VALUE`, `UNIT_MISSING`, `UNIT_MISMATCH`, `CURRENCY_MISMATCH`, `METRIC_NOT_IN_CALIBRATION`, `INPUT_WITHOUT_DECISION`, `DECISION_CODE_UNKNOWN`, `VALUE_OUT_OF_RANGE`, `BUSINESS_MODEL_UNKNOWN`, `OUTPUT_MISMATCH`, `AUDIT_DISAGREEMENT`, `DIGEST_MISMATCH`.

Two of those were found by their own tests during this tranche, which is worth recording: `ESTIMATED_VALUE` was initially unreachable because the range check skipped non-present values *before* the imputation check, and an unknown business model crashed the engine instead of producing a verdict. Both are fixed; both are now negative controls in `w11-df-check.ts`.

---

## 4. Provenance and archival

```
qualification/hospitality-batch-1/
├── intake-candidates.json       # 12 intake candidates, 4 documents and 9 inputs each, all NOT OBTAINED
├── records/                     # ADMISSIBLE corpus — empty (0 files)
│   └── README.md                # why it is empty, and the rule against putting fixtures here
└── self-test-corpus/            # synthetic fixtures — never admissible
    ├── archive/                 # the two synthetic "documents" the fixtures cite, hashed
    └── ST-*.json                # 3 fixtures
```

A document is cited by `docId` and must exist at `archivePath` with a `sha256` the validator re-computes from the bytes on disk. Three consequences, all deliberate: a record cannot cite a document that is not stored; a record cannot keep citing a document that changed; and an archive cannot be silently swapped after the record was sealed.

---

## 5. Identity and period mapping

- **Issuer** — LEI-shaped identifier (20 characters, ISO 17442 shape, check digits *not* verified here — recorded as a shape test, stated so nobody mistakes it for validation), internal `issuerId`, legal name, sector `Hospitality`, sub-segment, business model drawn from the calibration's five (`owned`, `leased`, `managed`, `franchised`, `asset-light`), reporting currency as ISO-4217.
- **Identity verification** — must be dated and named, and sourced to a `FILING` or `DATASET` reference. An unsigned identity claim is `IDENTITY_UNVERIFIED`.
- **Period** — fiscal year label, start, end, end-kind, months, basis, filing reference. `monthsBetween` counts calendar months (inclusive), so `2025-04-01 → 2026-03-31` is 12 and nothing else passes.
- **Restatements** — a `RESTATED` period names the as-filed record it supersedes; the as-filed record is retained as superseded history (the `V-12` no-inflation check needs it). Two as-filed records for the same issuer-period are a `DUPLICATE_ISSUER_PERIOD`, not a choice.
- **Selection of record** — per issuer, the latest period end inside the window; anything older is retained but not selected.

---

## 6. Observation → engine mapping

| Input field | Metric id | Band family | Thresholds | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `occupancy` | `HM-005-occupancy` | occupancy | 60 / 70 / 80 | `%` |
| `revpar` | `HM-007-revpar` | RevPAR | 3 000 / 5 000 / 8 000 | `INR/room` |
| `revparGrowth` | `HM-009-revpar-growth` | growth | 3 / 8 / 15 | `%` |
| `gopMargin` | `HM-008-gop` | GOP margin | 15 / 25 / 35 | `%` |
| `ebitdaMargin` | `HM-011-ebitda-margin` | EBITDA margin | 15 / 25 / 35 | `%` |
| `feeMix` | `HM-010-fee-mix` | fee mix | 15 / 30 / 50 | `%` |
| `demandQualityMix` | `demand-quality-bands` | demand-quality table | 40 / 60 / 80 | `%` |
| `debtEbitda` | `HM-003-leverage` | leverage | 2 / 3.5 / 5 | `x` |
| `roic` | `HM-012-roic` | ROIC | 6 / 10 / 15 | `%` |

`toEngineInput` passes absence through: an input that is not `PRESENT` is omitted, never zeroed, and the engine reports the pillar `NOT_APPLICABLE` with weights renormalised. A record claiming a metric the calibration does not declare is refused (`METRIC_NOT_IN_CALIBRATION`), so a future band change cannot be scored under an old record.

---

## 7. Period alignment and data quality

| Rule | Effect |
| :--- | :--- |
| 12 months exactly, both declared and calendar | `PERIOD_NOT_TWELVE_MONTHS` otherwise |
| End-kind must be `MONTH_END` or `WEEK_END` | A 53-week year is recorded, not silently normalised |
| `periodEnd ≤ asOf` and `≥ windowStart` (`2022-04-01`) | `PERIOD_OUT_OF_WINDOW` |
| Age ≤ **48 months** at `asOf = 2026-12-04` (`PA-WR4-063`) | Admits `2023-03-31`, `2024-03-31`, `2025-03-31`, `2026-03-31` — FY2022-23 through FY2025-26; refuses `2022-03-31` (56 months) |
| Currency is ISO-4217 and consistent | `CURRENCY_MISMATCH` |
| Unit per field (`%`, `x`, currency-per-room) | `UNIT_MISSING`, `UNIT_MISMATCH` |
| Plausible ranges (`occupancy 0–100`, margins −200–100, `debtEbitda` 0–100 …) | `VALUE_OUT_OF_RANGE` — catches a torn or double-scaled figure before it becomes a score |
| No `IMPUTED`, no `VENDOR_ENTRY` | `ESTIMATED_VALUE`, `VENDOR_DERIVED_VALUE` |
| Every absence carries a closed-vocabulary reason | `DECISION_CODE_UNKNOWN`, `INPUT_WITHOUT_DECISION` |

---

## 8. Reproducible execution

`computeOutputs(record, calibration)` runs the real `HospitalityScoreEngineV3` and returns pillars, composite, `notApplicable` and the **input digest**. The validator recomputes and compares against the recorded output; a mismatch is `OUTPUT_MISMATCH`, a stale record digest is `DIGEST_MISMATCH`. The digest is canonical (key-sorted, non-finite numbers refused), so reformatting a file does not change its identity but editing a number does.

The acquisition run is `npx tsx scripts/w11-df-acquire.ts`; it is idempotent and its output digest is stable at `10f17f56…`.

---

## 9. The audit

- **Sample** — deterministic: every `k`-th record (smallest `k` giving ≥ 20 %), plus the highest and lowest composite, plus the record nearest a declared threshold. Input order cannot change the sample.
- **Agreement** — each sampled record is re-scored by `recomputeOutputs`, a **separate** implementation of the band tables, renormalisation, rounding and weight application written independently of the engine. Re-running the engine and calling it agreement would prove determinism, not correctness.
- **Coverage of the check** — every present input must cite an archived document or carry a derivation whose terms do; a derived value without a formula fails.
- **Verdict** — 100 % agreement or the record is inadmissible. There is no "provisional pass".

On the self-test corpus the audit reports **100 % on all three fixtures** and will *not* report agreement on an empty corpus (`passed: false`, `reason: no admissible record exists to sample — the audit cannot be attempted`).

---

## 10. Acquisition results

| Metric | Target | Obtained |
| :--- | ---: | ---: |
| Admissible issuers | 12 *(planning target — not a gate requirement; see note)* | **0** |
| Admissible observations | 12 (1 each) | **0** |
| Fiscal years represented | ≥ 2 | **0** |
| Band families exercised both sides | 8 of 8 | **0 of 8** |
| Documents archived | 48 (4 per issuer) | **0** |
| Engine inputs sourced | 216 (9 × 2 periods × 12 issuers) | **0** |
| Audit | ≥ 20 % sample at 100 % | **not attemptable** |

**Capacity under `PA-WR4-063` (added 2026-12-04).** The table above is the tranche-1 plan written against the former two-period window; it is left as written. The governed 48-month window admits **four** fiscal years, so the same twelve candidates can supply up to `12 issuers × 4 periods = 48` governed issuer-period observations against a floor of **12**, and the minimum issuer count needed to reach 12 falls from **6** to **3** (`ceil(12 ÷ 4)`). That is **capacity, not obligation**: the floor is a count of observations, no distinct-issuer minimum exists, and no figure here may be restated as an issuer requirement. At full four-period capacity the document set would be 4 annual reports per issuer rather than 2.

**Note on the issuer target (added 2026-12-10).** The `12 issuers` figure in this table is a **planning target chosen for this acquisition tranche**, not a gate requirement. The `E-06` floor is **12 governed observations**; no specification, machine-gate field or check imposes a distinct-issuer count, and `OBSERVATION_RULES` states that none is imposed. How many issuers a compliant set needs follows from the admissible period window and the one-observation-per-issuer-period rule.

The ledger names each candidate and what is missing: `missing-observation-ledger.json`, 12 entries, each `SOURCE_DOCUMENTS_UNAVAILABLE`, with the exact document set (an annual report for each fiscal year for which an observation is claimed — up to four under `PA-WR4-063` — a results release or presentation disclosing occupancy and RevPAR, and the notes carrying fee income and demand mix) and the nine inputs per period.

**Why twelve and not three.** The floor is set by coverage, not by convenience: every band family must appear on both sides of at least one threshold, which needs a spread of issuers across the occupancy, margin and leverage ranges. Three issuers cannot do it, and a smaller set would let a misplaced threshold hide.

---

## 11. What the self-test proves

Three synthetic fixtures, each rejected with `SYNTHETIC_RECORD` and nothing else:

| Fixture | Business model | Period | Composite | `NOT_APPLICABLE` | Proves |
| :--- | :--- | :--- | ---: | :--- | :--- |
| `ST-OWNED-FULL-FY2026` | owned | FY2026 | 75.0 | — | the full path, all nine inputs |
| `ST-MANAGED-RENORMALISED-FY2026` | managed | FY2026 | 45.3 | — | renormalisation inside a pillar when the demand mix is absent |
| `ST-LEASED-CAPITAL-NA-FY2025` | leased | FY2025 | 88.6 | `capital-risk` | a pillar-level `NOT_APPLICABLE` instead of a neutral default |

Together they cover **8 of 8 band families on both sides of a threshold** — which is the measurement working, not a claim about the market. Their digests, audits and coverage all reproduce, and `w11-df-check.ts` re-verifies them on every run.

---

## 12. Effect on the verification gate

| Gate element | Before `W11-DF` | After `W11-DF` |
| :--- | :--- | :--- |
| `E-06` observation floor | unsatisfied (0 observations) | **still unsatisfied** (0 admissible) |
| `V-09` observation audit | not attemptable | **not attemptable** |
| `E-04` frozen candidate | unsatisfied | unchanged |
| `E-05` roles filled | unsatisfied | unchanged — no verifier may be appointed to audit an empty set |
| Gate outcome | `NOT PASSED — GATE NOT ENTERED` | **unchanged** |

`W11-DF` delivered the *instrument*. It did not, and cannot, deliver the *evidence*. The gate's state of record is untouched: this tranche deliberately did not fill a role, freeze a candidate or record an observation, because doing so on an empty corpus is precisely the self-certification `stateViolations()` refuses.

---

## 13. What would change this result

1. **Obtain four documents per candidate** — FY2025 and FY2026 annual reports, plus the disclosure carrying occupancy and RevPAR, plus the fee/mix notes — from a primary source, and archive them under `records/<lei>/sources/` with SHA-256.
2. **Verify identity** against a regulatory source and record the LEI. Twelve candidates are named in `intake-candidates.json`; identity is currently unverified for all twelve and no identifier is asserted.
3. **Map the nine inputs**, recording a derivation with terms for every value not printed in the statements (RevPAR, margins, ROIC, leverage).
4. **Run `w11-df-acquire.ts`** — validation, coverage and audit happen automatically; the evidence re-derives; a shortfall shows up as a code, not a silent pass.
5. **Re-run `w11-de-check.ts`** — `E-06` closes only when the frozen corpus actually meets the floor.

Until step 1 happens for at least twelve issuers, `W-R4` stays open and the gate stays unentered. That is the correct state, and it is now measurable.

---

## 14. Boundaries

No certification, no registry entry, no routing activation, no live qualification, no release. No engine, calibration, mapping or ratified score changed. No synthetic figure entered the evidence. No `G-3` content. `PA-W11-SCORE-01`, the Revision 2 manifest and the `W11-DE` gate are referenced as they stand, not amended.

PR **#699** remains **OPEN** and **unmerged**.
