# DRAFT — tracker §16.568 (for review; NOT yet applied to the live tracker)

> **DRAFT ONLY.** Prepared 2026-12-21 for operator review. To apply: insert this section into
> `iips-platform/docs/…` tracker (`IIPS_V3_E2E_MASTER_TRACKER_RECOVERY.md`) before the
> `Next free line: §16.568` line and update that line to `§16.569`.
> Not applied while the workspace anomaly (local HEAD behind the pushed tip; Wave-1B content
> uncommitted) is unresolved.

---

### 16.568 `sector.technology` Phase-0 governance act — IES-015 decisions (usageGrowth de-universalisation · evRevenue family table · intake-IT authority sequence · final approvals) — 2026-12-15/21

**Status:** PHASE-0 GOVERNANCE COMPLETE — decision artifacts authored; **no code, no v3 design, no corpus**.
**Operator decisions (all four approved 2026-12-21):**

- **D1 — `usageGrowth` (PA 049), Option A:** drop from universal `REQUIRED` → `OPTIONAL`; qualification denominator **14 → 13** once the contract flip lands; addendum + `field-reconciliation.csv` row `R → A`. Option B (conditional-`REQUIRED`) reopens only with an authorized canonical source + `PA-PH-A-21` scope admission. Implementation vehicle: governed mapping/qualification-contract revision under `CR-5`/`CR-6` (deferred). *Scoring already safe:* `TechnologyScoreEngine.ts:81-82` growth pillar `renorm`s away a missing `TM-012`.
- **D2 — `evRevenue` (PA 044/R-09), Option A:** family-by-economics across all **8** non-`it-services` subsegments — **`EV/Revenue`** for `software-saas` · `digital-platforms` · `internet-consumer-tech` · `cybersecurity`; **`EV/EBITDA`** for `semiconductors` · `electronics-hardware` · `data-infrastructure` · `tech-enabled-services` (frozen `TM-004` as-is for the EBITDA family; revenue band table ratified at the future `technology-calibration-3.0.0` act, `CR-6`). Bundled authorisation: add the missing `tech-enabled-services` literal to the `subsector([...])` selector enum (`mapping.ts:2532-2541`) + `meaning` text — implemented with the future wave. EV-bridge unchanged (R-6 price × `SHARES_OUTSTANDING` + W07 net debt/minority/preference; no diluted fallback).
- **D3 — intake-IT authority sequence `A1 → B1 → C1 → D1` (Infosys):** **B1 effective now** — `TM_NRR` + `TM_RECURRING_REVENUE_PCT` resolve **`NOT_APPLICABLE` by disclosed-absence** for `it-services` issuers (`CR-5`), inheriting to the **S4-R6 L61 `EV_REVENUE`** `MANDATORY_METRIC_MISSING` path (field-level NA support in `qualify.ts` = deferred implementation). **A1** authorised: new staged identity-amendment bundle carrying `subSegment: 'it-services'` (S4-R2 sibling pattern; REL-1 digest-frozen untouched). **C1** authorised: re-run `debtEbitda` against the **S4-R2** input first (bound-nil borrowings → gross debt 0); only if it refuses, raise the follow-up PA decision for nil → 0 (`KEC-2` precedent, borrowings class only). **D1** authorised: freshness refresh for >200d stale snapshots (recurring obligation). All data steps **NOT executed** in this act.
- **D4 — consolidated final-approvals artifact:** `archetype` (**PA 043**) and `rdIntensity` (**PA 047**) restated **APPROVE — closed** (rows `A → G`); `grossMargin` (**PA 046**) accepted **conditionally on the issuer proof check** (row stays `A`). Proof: unit `PERCENT` guard · NA/withheld rationale · `source_class/source_ref/observed_at` provenance · never a Schedule III derivation. **NA/withheld path → Infosys** (operatingMetrics empty; `periods.csv` has no `COST_OF_REVENUE`/`COST_OF_SERVICES` in any period; INR). **Value path → FLAG: no staged technology issuer carries a disclosed gross-margin observation** — one must be staged (candidate nominated by the operator) before PA 046 can close `A → G`.

**Confirmations (operator, 2026-12-21):** tracker shorthand **`PA-W11-DE/15` → PA 049 / PA-PH-A-21** (no `PA-W11-DE` identifier exists in the `PA-W11-*` namespace); tracker shorthand **`nt1` → `nrr`** (`TM_NRR`).

**Artifacts authored (2026-12-21):**
`docs/integration/W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21.md` ·
`docs/integration/W11-Q9-TECHNOLOGY-SUBSEGMENT-MULTIPLE-TABLE-DECISION-2026-12-21.md` ·
`docs/integration/W11-TECHNOLOGY-INTAKE-IT-PHASE0-AUTHORITY-DECISION-2026-12-21.md` ·
`docs/integration/W10-62-TECHNOLOGY-FINAL-APPROVALS-2026-12-21.md` ·
`field-reconciliation.csv` (8 rows: subsegment remaining_action · archetype `A → G` · evRevenue authority/reason/remaining_action · recurringRevenuePct + nrr B1 ruling · grossMargin conditional status · rdIntensity `A → G` · usageGrowth `R → A`).

**Corrected Wave-3 external tracker row (approved text, verbatim):**
`v1.0.0 FROZEN (apiVersion 1.0 only; 422 on 2.0 and 3.0); no v2 build; v3 not started.`

**Not granted by this act:** no `mapping.ts`/`qualify.ts`/`resolve.ts` edit · no calibration change · no issuer staging or corpus work · no v3.0.0 design · no change to frozen `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (dated records preserved verbatim) · no gate/VR/handoff/manifest edits.

**Next free line: §16.569**
