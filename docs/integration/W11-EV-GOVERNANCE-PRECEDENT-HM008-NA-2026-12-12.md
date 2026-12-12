# W11-EV — Governance & precedent note (`HM-008` and genuine `NOT_APPLICABLE`)

**Gate:** `PA-W11-VER-01` · `E-06` `sector.hospitality`
**Branch / commit:** `feat/w11-ev-next-hospitality-issuer` @ `b8d0e9b3`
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

The audit sampled 4 records and re-derived **18 input values**: **17 agree, 1 does
not**. `eih-fy2025`'s `roic` adds finance income (1,138.57) where its own locator
says subtract, yielding ROIC 16.010403 instead of 13.016495.

- `auditAgreementPercent` is therefore **94.4 %**, not the required 100 %.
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
