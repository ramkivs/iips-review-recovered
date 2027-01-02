# Phase 2 — `E-06` disposition: Option A (deferral), pending owner signature

| Field | Value |
|---|---|
| **Document ID** | `PHASE2-E06-DISPOSITION-2027-01-02` |
| **Date** | 2027-01-02 |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Authority** | Phase 2 IRR plan (`PHASE-2-IRR-EXECUTION-PLAN-AND-GATE-2026-12-31.md`, §3.5); tracker §16.696 |
| **Criterion / gate** | `E-06` under gate `PA-W11-VER-01` |
| **Status** | **DRAFT — RECOMMENDS OPTION A DEFERRAL. Not in force until the owner sign-off block in §6 is completed.** |

---

## 1. Facts of record (unchanged by this disposition)

- The `E-06` floors are **32 accepted real-issuer `operatingMetricRecords`** — 12 hospitality, 12 consumer, 8 healthcare — each with identity, fiscal-year and band coverage, source provenance and supporting document hashes (`docs/integration/W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md`, §2).
- **Accepted: 0 of 32.** Gate `PA-W11-VER-01` is **NOT ENTERED**; `verification-state.json` is untouched.
- Genuinely held (§2.1 of the W-R4 record): one sealed hospitality observation (`IHCL-FY2026-OBSERVATION-01`, 7 of 9 inputs, PARTIAL) that does not count toward any floor.
- Hospitality audit (`docs/integration/W11-EV-E06-AUDIT-AND-GAP-ANALYSIS-2026-12-12.md`): 11 records re-seal byte-identical, but only **9 distinct issuer-periods**, 7 of 8 band families, **0 genuine `NOT_APPLICABLE`** ⇒ not gate-complete.
- Independent blockers (any one sufficient): (1) primary issuer/exchange documents are unreachable from the sandbox (`bseindia.com`, `nseindia.com`, issuer IR sites return HTTP 000; the repository holds four PDFs, all IHCL); (2) `operatingMetricRecords` is **0** on the installed dataset; (3) no consumer/healthcare candidate rosters exist, and the hospitality roster records all 12 candidates `NOT OBTAINED`.
- §5.1 of the gate specification voids estimated/interpolated/filled-forward values, synthetic or modelled figures presented as issuer data, vendor/aggregator values without a primary document, `G-3`-kind TRI/vendor data, duplicate issuer-period pairs, and the programme's own worked examples. A fabricated set would have to be withdrawn and re-audited.

## 2. Options

### Option A — Deferral (RECOMMENDED)

`E-06` remains **NOT SATISFIED**; `PA-W11-VER-01` remains **NOT ENTERED**. No observation is claimed, counted or carried as partial credit toward the floors. Sector routing promotions already recorded in tracker §§16.685–16.694 stand exactly as recorded — `VERIFIED WITH LIMITATIONS`, with their `PA-W11-VER-01` limitations carried verbatim; this disposition neither reopens nor extends them.

Completion path (operator host, with primary-document access):

1. Acquire primary documents and build governed records per issuer: identity (LEI or equivalent), fiscal period, source documents with SHA-256, mapper/engine versions, inputs as mapped, outputs as scored, every refusal/`NOT_APPLICABLE` decision.
2. Band coverage: every band family exercised on **both sides of at least one threshold** (8/8 hospitality, 9/9 consumer, 4/4 healthcare); ≥2 fiscal years per sector; ≥2 hospitality business models and ≥1 genuine NA observation; ≥4 of 6 consumer segments and ≥1 `MARGIN_RESILIENCE_INDEX` end-to-end; ≥2 healthcare clinical standings plus `HC-007`/`HC-012` paths.
3. Hospitality completion from the audited set: dedupe to distinct issuer-periods, close `HM-008`, add ≥1 genuine NA observation.
4. Create consumer/healthcare candidate rosters with verified identities (`identityVerified > 0`).
5. Freeze the dataset digest over the complete set before adjudication; independent verifier re-derives ≥20% of mapped inputs at 100% agreement (`V-09`).

### Option B — Owner-signed scope reduction

The owner amends the `PA-W11-VER-01` floors/spec in a signed record (restated floors per sector). The readiness checker reads floors from the gate specification, so it tracks the amendment without silent drift. Until such a record is signed, Option B does not exist and no reduced floor may be quoted.

### Option C — Real evidence completion

The only path to "`E-06` satisfied": sealed records meeting the floors, band coverage on both sides of every threshold, frozen dataset digest, and `V-09` re-derivation — as itemised in Option A's completion path. This is **not producible** in a sandbox PR; it requires operator-host primary documents. No partial credit is claimed en route.

**Forbidden under every option:** filling, interpolating or duplicating observations; counting the 9 distinct hospitality issuer-periods as 11; entering any observation into `verification-state.json` without Option C completing; restating accepted counts above the sealed evidence.

## 3. Verification performed for this record

| Check | Result |
|---|---|
| `cd iips-platform && npx tsx scripts/w11-wr4-readiness-check.ts` (branch tree, 2027-01-02) | **PASS — 18 checks**, exit 0: "historical 2026-12-10 W-R4 snapshot reproduced (W-R4 floors read from the gate; 0 of 32 accepted in that pre-W11-EV snapshot)" |
| Negative control (existing, W-R4 §6) | inflating the accepted count fails on digest + count, as intended |
| Artifact drift | This disposition changes no reconciliation artifact, sealed observation, or gate file; checker outcome is therefore identical to the W-R4 record |

## 4. Effect until signature

Until §6 is completed this document is a recorded recommendation only: `E-06` status remains exactly as §1 states, and no workflow, gate or tracker state changes on the strength of this draft alone. On signature, Option A (or the owner's substituted B/C instruction) takes effect and the master tracker entry (§16.696) is read subject to that signature.

## 5. Companion records

- `PHASE-2-IRR-EXECUTION-PLAN-AND-GATE-2026-12-31.md` §3.5 (this disposition's mandate).
- `docs/integration/W11-DC-W-R4-E06-OBSERVATION-SET-READINESS-2026-12-10.md` (floors, held evidence, blockers).
- `docs/integration/W11-EV-E06-AUDIT-AND-GAP-ANALYSIS-2026-12-12.md` (hospitality audit).
- `evidence/real-issuer/W-R4-OBSERVATION-SET-2026-12-10/observation-set-reconciliation.json` (machine-readable reconciliation; unchanged).
- Master tracker §16.696.

## 6. Owner sign-off (placeholder — complete to adopt)

- [ ] **Option A — Deferral adopted** (recommended): `E-06` remains NOT SATISFIED / gate NOT ENTERED until Option C completes on the operator host.
- [ ] **Option B — Scope reduction directed**: floors to be restated by signed amendment before any reliance.
- [ ] **Option C — Evidence completion directed**: operator-host collection per §2 Option C / §3 criteria.

Owner signature: ____________________________________  Date: ________________

Name / authority: ____________________________________

_Completing this block (and only this block) converts this draft into the governing disposition. The readiness checker, reconciliation artifact and `verification-state.json` must not be edited on the strength of an unsigned copy._
