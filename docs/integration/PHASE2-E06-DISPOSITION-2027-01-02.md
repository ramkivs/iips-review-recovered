# Phase 2 — `E-06` disposition: CORRECTED record (supersedes v1 of 2027-01-02)

| Field | Value |
|---|---|
| **Document ID** | `PHASE2-E06-DISPOSITION-2027-01-02` |
| **Date** | 2027-01-02 (corrected same day) |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Authority** | Phase 2 IRR plan (`PHASE-2-IRR-EXECUTION-PLAN-AND-GATE-2026-12-31.md`, §3.5); tracker §16.697 |
| **Criterion / gate** | `E-06` under gate `PA-W11-VER-01` |
| **Status** | **CORRECTED. v1 (merged in PR #1019, commit `f3e376e`) stated the 2026-12-10 W-R4 snapshot as the current position; that was wrong. This version supersedes it. Owner ratification of the corrected record is requested in §6.** |

> **Correction notice.** On owner challenge (2027-01-02) the remote state was re-checked. v1 of this record claimed "Accepted: 0 of 32, gate NOT ENTERED, `verification-state.json` untouched" and cited sandbox inaccessibility of primary documents as a blocker. Both claims described only the **2026-12-10 W-R4 snapshot**. The repository's own `verification-state.json` and per-sector evidence packages — all in-tree since 2026-12-12 — record `E-06` as **ENTERED for 12 sectors** under successive gate revisions, entered by the Principal / Program Authority. §1 below states the verified position; §2 reframes the options against what was actually executed; §3 corrects the readiness-checker citation.

---

## 1. Verified facts of record (remote `main`, re-checked 2027-01-02)

Source: `docs/integration/artifacts/w11-de-2026-12-04/verification-state.json` (the only `verification-state.json` in the repository), `gateId: PA-W11-VER-01`, `stateStatus: ENTERED — sector.hospitality, sector.consumer, sector.healthcare, sector.capital-markets, sector.energy, sector.insurance, sector.utilities, sector.auto, sector.telecom, sector.materials, sector.industrials and sector.technology (E-06) frozen and returned`.

| Sector entry | Observations | Entered | Authority / instrument | Dataset digest (short) |
|---|---|---|---|---|
| hospitality (`e06Entry`) | 14 (prior 12) | 2026-12-12; re-frozen 2026-12-17 | Principal / Program Authority — Rev-2 waiver (`f3e9c9cc…`), re-frozen under Gate Revision 6; added LEMON-TREE-FY2021 (PR #849) + SINCLAIRS-FY2026 (PR #850) | `9f219e06…` |
| consumer | 14 | 2026-12-16 determination | `CONSUMER-E06-ADM-2026-12-16`; status `FROZEN_WITH_QUALIFICATIONS`; timing policy: 3 issuer letters, 11 accepted signing-date proxies, "not proof of dissemination" | `c6189de0…` |
| healthcare | 8 | 2026-12-15 | Principal freeze ("grounded quality decision") | `ecc6c7cc…` |
| capital-markets | 8 | 2026-12-22 | Principal freeze (stated-basis canon §§16.605/16.607) | `7be288aa…` |
| energy | 13 | 2026-12-22 | Principal freeze (§16.630) | `2d002fc2…` |
| insurance | 8 | 2026-12-22 | Principal freeze (§16.638) | `aa3cedcd…` |
| utilities | 12 | 2026-12-22 | Principal freeze (§16.640) | `ecb66d06…` |
| telecom | 13 | 2026-12-23 | Principal freeze, Gate Revision 15 | `96493662…` |
| auto | 12 | 2026-12-23 | Principal freeze (§16.649) | `886f50b0…` |
| materials | 17 | 2026-12-23 | Principal-approved frozen set (§16.660) | `6c234881…` |
| technology | 12 | 2026-12-23 | Principal-approved freeze (§16.678) | `98e9a3fa…` |
| industrials | 12 | 2026-12-24 | Principal freeze, Gate Revision 20 | `68e14c5f…` |

Supporting evidence in-tree (verified by full-tree listing, 9,620 paths):

- Per-sector evidence packages `docs/integration/artifacts/w11-ev-<sector>-e06-<date>/` for auto, capital-markets, energy, healthcare, insurance, materials, technology, telecom, utilities — each with observation JSONs, `*-e06-summary.json` (dataset digest, floors, extractions), and audit transcripts.
- 14 hospitality observation packages under `docs/integration/artifacts/w11-ev-observation-<issuer>-<fy>-2026-12-*` (Chalet, EIH, IHCL, Lemon Tree, Royal Orchid, Sinclairs), each with `observation.json` + `pages.json`.
- Consumer primary documents: `evidence/consumer-e06-source-archive/` — 8 issuers (Asian Paints, Avenue Supermarts, Britannia, Dabur, Hindustan Unilever, Jubilant FoodWorks, Marico, Nestlé India), annual reports/results releases across FY2022-23…FY2025-26, referenced by SHA-256 in `consumer-e06-frozen-dataset.json` (14 records, `ADMITTED_WITH_QUALIFICATIONS_BY_DETERMINATION`).
- 156 PDFs repository-wide. The v1 claim that "the repository holds four PDFs, all IHCL" was false for current `main`.

Open residuals (unchanged by this correction): 17 `residualDispositions` in `verification-state.json`; consumer record qualifications (majority `NOT_VERIFIED` dissemination timing; 11 top-level limitations); sector `LIM-*` limitations carried verbatim at tracker §§16.685–16.694 (`VERIFIED WITH LIMITATIONS`); hospitality HM-008 handled under the recorded governance precedent (`W11-EV-GOVERNANCE-PRECEDENT-HM008-NA-2026-12-12.md`).

## 2. Options — reframed against what was executed

v1 presented A (deferral) / B (signed scope reduction) / C (real evidence completion) as a pending choice. Re-checking shows the December programme in fact executed a **combination of C and B mechanisms**, sector by sector: primary-document evidence was collected and sealed (C-style completion), and the gate specification itself was formally revised along the way (Rev 1 → Rev 20+, Rev-2 waiver for hospitality, consumer determination `CONSUMER-E06-ADM-2026-12-16`) — i.e., scope changes were made by signed gate revision, not silently (B-style, executed by the Principal). **Option A (deferral) was not taken**; it accurately describes only the position inside the 2026-12-10 W-R4 snapshot.

For completeness, the three options as decision-point choices were:

- **Option A — Deferral:** leave `E-06` NOT SATISFIED with no claims counted, completing evidence later on an operator host. (Not the path taken.)
- **Option B — Owner-signed scope reduction:** amend `PA-W11-VER-01` floors/spec by signed record; the checker reads floors from the gate, so it tracks amendments. (Mechanism exercised via gate revisions 1–20+ and recorded determinations/waivers.)
- **Option C — Real evidence completion:** sealed records meeting the floors with frozen digests and independent re-derivation. (Mechanism exercised per sector, Dec 12–24, with qualifications recorded rather than concealed.)

Still forbidden under every option: filling, interpolating or duplicating observations; counting distinct issuer-periods inconsistently with the sealed sets; entering anything into `verification-state.json` without a recorded gate-revision instrument; restating counts above the sealed evidence.

## 3. Readiness checker — corrected scope

`cd iips-platform && npx tsx scripts/w11-wr4-readiness-check.ts` prints `PASS — 18 checks: historical 2026-12-10 W-R4 snapshot reproduced (… 0 of 32 accepted in that pre-W11-EV snapshot)`. Verified against the script source: it validates **only** that historical snapshot artifact (`evidence/real-issuer/W-R4-OBSERVATION-SET-2026-12-10/observation-set-reconciliation.json`) — its digest, the gate floors (hospitality 12 / consumer 12 / healthcare 8), and that the snapshot's held observation is PARTIAL and not floor-counted. **PASS therefore evidences snapshot integrity, not current gate state**, and v1's use of it as current-position verification was incorrect. Current state is `verification-state.json` (§1), which the checker does not read.

## 4. What remains for the owner

Not an A/B/C choice — that decision was taken and executed in December. The live items are residual: (1) disposition/closure plan for the 17 `residualDispositions` and sector `LIM-*` limitations carried at tracker §§16.685–16.694; (2) consumer qualifications (timing proxies, `FROZEN_WITH_QUALIFICATIONS`); (3) whether the Rev-2 hospitality waiver posture remains acceptable or should be retired under a later revision. §6 requests ratification of this corrected record and direction on (1)–(3).

## 5. Companion records

- `docs/integration/artifacts/w11-de-2026-12-04/verification-state.json` (governing state; 12 sector entries).
- `docs/integration/W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md` (the Dec-10 snapshot — historical only).
- `docs/integration/W11-EV-INDEPENDENT-AUDIT-2026-12-17.md`; `docs/integration/W11-EV-GOVERNANCE-PRECEDENT-HM008-NA-2026-12-12.md`.
- Per-sector `w11-ev-<sector>-e06-*` summaries/audit transcripts; `evidence/consumer-e06-source-archive/`.
- Master tracker §16.696 (superseded v1 entry) and §16.697 (correction).

## 6. Owner ratification (placeholder — complete to adopt)

- [ ] **Corrected record ratified**: §1 facts accepted as the current `E-06` position; v1 superseded.
- [ ] **Residual closure directed**: owner to disposition the 17 residual items / `LIM-*` limitations and consumer qualifications by a dated plan.
- [ ] **Waiver posture directed**: confirm or retire the hospitality Rev-2 waiver basis under current gate revision.

Owner signature: ____________________________________  Date: ________________

Name / authority: ____________________________________

_Ratifying this block adopts the corrected facts. It does not alter any sealed dataset, digest, or `verification-state.json` entry — those change only by gate-revision instrument._
