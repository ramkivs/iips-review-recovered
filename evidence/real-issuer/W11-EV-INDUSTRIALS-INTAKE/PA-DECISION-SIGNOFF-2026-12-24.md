# PA Decision & Sign-Off — W11-EV-INDUSTRIALS-INTAKE (IES-014, v3.0.0)

Agent recording note (2026-12-24): form received via session chat exactly as reproduced
below. As received: **Item 6 marked WAIVED/NOT REQUIRED; Item 7 renumbering prep
AUTHORIZED in text; Items 1–5 have no option marked; the signature line is blank**
(printed name + date only). Items 1–5 therefore remain **PENDING** — no selection has
been inferred. Guardrails unchanged: corpus `NOT_ASSEMBLED`,
`liveQualificationAllowed:false`, `routingEligible:false` until assembly/freeze passes
`w11-de-check` on the re-emitted basis.

---

- **Date:** 2026-12-24
- **Scope:** Local, single-user, non-production evaluation only (no external distribution; `liveQualificationAllowed` and `routingEligible` remain gated until assembly/freeze passes `w11-de-check`).
- **Evidence Custody Anchor:** `evidence/industrials-intake-raw` @ `81eb71d7` (26/26 verified, report-bound intake check PASS, 0 violations).
- **Worksheet Anchor:** `arena/25134a6d-iips-review-recovered` @ `14035c3` (tracker §16.656, `w11-de-check` PASS 130, READ2 corrigenda E-C1 & E-S1 applied).

## Rulings
1. **D-INT-6 (Siemens FY25/FY26 Shape & Stub Admission):**
   - **Decision:** `[ ] Option (b) Admit 12M Sep-2025 stub  [ ] Option (a) 3 annual obs + top-up  [ ] Option (c) Other: ________`
   - **Basis Rule:** Lock continuing vs. total basis and 18-month duration handling (recording LVM perimeter and `IM-001`/`IM-002`/`IM-005`/`IM-012` band sensitivity as provenance metadata rather than silent defaults).
2. **D-INT-4 (Cummins -> Thermax Swap):**
   - **Decision:** `[ ] Approve swap to Thermax  [ ] Retain Cummins with waiver`
   - **Follow-up:** If approved, authorize a scoped follow-up commit on `evidence/industrials-intake-raw` for Thermax filings + manifest/SHA-256 + regenerated `intake-check-report.json`; re-bind on the worksheet arena.
3. **D-INT-1 & TCI IM-010:**
   - **Decision:** `[ ] Route (a) waiver for genuine NA backlog (IM-008)  [ ] Other: ________`
   - **IM-010 Treatment:** `[ ] Waive/exclude with flag  [ ] Hold pending re-derivation`
4. **Standalone-Order Basis:**
   - **Decision:** `[ ] Admit with caveat` (Siemens standalone order prints permitted where consolidated order intake is absent, tagged with basis provenance).
5. **GOV-WAIVER-03-Family Tuples (`GW3-CUM`, `GW3-SIE`, `GW3-TCI`):**
   - **Decision:** `[ ] Approve drafts as non-prod single-user waivers` (`proxyUsed: false`; wire into `waivers.ts` only if required by gate schema).
6. **READ2 Independence Exception (Local Non-Prod):**
   - **Decision:** **WAIVED / NOT REQUIRED.** Same-agent-family READ2 cross-check (`READ2-SIGNOFF-2026-12-23.md`, 0 derivation mismatches after E-C1 & E-S1) is accepted as sufficient for this local, single-user, non-production, zero-distribution build.
7. **PR #902 Sequencing (Arena-Only Resolution):**
   - **Decision:** Authorize arena-scoped renumbering/rebase prep from Rev 16 to **Rev 19+** (after `main` Rev 17/18) with gate/manifest/ladder re-emission and tracker §16.650+ collision resolution—without touching raw filings on `evidence/industrials-intake-raw` unless D-INT-4 requires it.

## Sign-Off
- **Principal / PA:** Ramakrishnan Venkatraman Sundararajan
- **Signature / Date:** ______________________ / 2026-12-24

---

Agent disposition (2026-12-24):
- Item 6 applied as recorded disposition in `READ2-SIGNOFF-2026-12-23.md` (independence
  exception waived for this local non-prod build; limitation text retained for provenance).
- Item 7: renumbering/rebase **prep** staged in `PR902-RENUMBER-PREP-2026-12-24.md`;
  execution (full-history rebase + Rev 19 re-emission) not yet performed.
- Items 1–5: **PENDING PA selection/signature.** No option inferred; templates in
  `PA-RULINGS-STAGED-2026-12-23.md` unchanged in substance.
