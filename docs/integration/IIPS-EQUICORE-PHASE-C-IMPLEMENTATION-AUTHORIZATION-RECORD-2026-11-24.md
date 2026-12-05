# IIPS–EquiCore Phase C Implementation Authorization — Retrospective Record

> **Document ID:** `IIPS-EQUICORE-PHASE-C-IMPLEMENTATION-AUTHORIZATION-RECORD-2026-11-24`
> **Program:** Institutional Investment Platform System (IIPS)
> **Workstream:** IIPS–EquiCore integration — Phase C (IRR consumer)
> **Record type:** **RETROSPECTIVE AUTHORIZATION RECORD** — governance only; non-executable. It records an
> authorization already given on 2026-11-24. It is **not** a new authorization, **not** a ratification of a
> prior defect, and creates no new approval.
> **Deciding authority:** **Ramki / Program Authority** (sole owner and decision-maker for both applications)
> **Authorization date:** 2026-11-24, owner-confirmed session times **19:35:13** ("yes proceed" to Phase C)
> and **19:47:18** (explicit acceptance of Phase C beginning, Phase B being complete); scope recorded
> **19:47:44**
> **Source basis of the authorization:** the owner's confirmed direction of 2026-11-24. **Not** repository
> evidence and **not** transcript evidence — see §1.
> **Governing basis:** `docs/integration/IIPS-EQUICORE-PA-APPROVAL-RECORD-2026-11-24.md`
> (`PA-DEC-01`–`PA-DEC-05`), merged `f6faca18852967df6f16fcf387c926a6b00e346b` (PR #646) at
> 2026-11-24T09:15:02Z
> **Authoritative repository:** `ramkivs/iips-review-recovered`
> **Authoritative ref:** `origin/main`
> **Authoritative baseline at recording:** `origin/main@324989499a849031419d73ae693d2a77977065bc`
> **Mutation scope of this gate:** one additive governance record plus one corrective sentence in the master
> tracker; no source, configuration, persistence, API/UI, provider, EquiCore, or production mutation
> **Decision recorded:** **PHASE C IMPLEMENTATION WAS AUTHORIZED BY THE OWNER ON 2026-11-24** — scope: IRR
> transport, source selection, provenance, and NP-04 `HistoricalPriceEvidence`

---

## 1. Purpose, and the honest status of the authorization evidence

This record exists to close a **documentation attribution gap**, not an authority gap.

On 2026-11-24 the owner directed that work proceed to Phase C and accepted Phase C beginning. That
authorization was real, explicit, and **preceded the implementation it governed**. What was missing is any
record of it in this repository. Separately, the tracker entry for the implementation (§16.346) attributed
Phase C implementation authority to the PA approval record, which by its own terms authorized no runtime
implementation at all.

**This record is retrospective.** It does not manufacture, infer, back-date, or ratify anything. It states
what the owner directed on 2026-11-24 and reconciles the repository record to it.

```text
PA-DEC-01..05 APPROVED                       ✅ PA approval record, merged f6faca18 (09:15:02Z)
PA APPROVAL = IMPLEMENTATION AUTHORITY       ❌ explicitly NOT included (PA record line 13, §4.1)
OWNER PHASE C AUTHORIZATION GIVEN            ✅ 2026-11-24 ~19:35–19:47, owner-confirmed
OWNER AUTHORIZATION RECORDED IN REPO         ✅ by this record (retrospective)
PHASE C IMPLEMENTED                          ✅ PR #651, merge commit be8b85f5
PHASE C ACCEPTANCE                           ❌ not established by this record
IRR-AC-01..05                                ❌ not established by this record; IRR-AC-05 NOT SATISFIED
PHASE D / SUCCESSOR SCOPE                    ❌ not authorized by this record
```

**Evidence status of the owner conversation — stated plainly.** The session times and the direction quoted in
this record are supplied on the owner's explicit confirmation. This repository holds **no transcript**, and
this record does **not** claim repository-verifiable or transcript-verifiable evidence for them. The
authorization is attributable to the owner and is recorded on that attribution. No attempt was made to
retrieve a transcript, and none is held.

No implementation authority is inferred from Project Authority approval semantics, from Phase B's
completion, or from the fact that the implementation was subsequently merged.

---

## 2. What the governing basis did and did not authorize

`docs/integration/IIPS-EQUICORE-PA-APPROVAL-RECORD-2026-11-24.md` publishes formal owner / Program Authority
governance approvals for `PA-DEC-01`–`PA-DEC-05` and `EC-DEC-01`–`EC-DEC-04`. Its restriction is explicit and
appears twice:

- Line 13 — **"Implementation Authorization Notice: NOT INCLUDED. … It authorizes zero Phase B or Phase C
  runtime code, HTTP endpoints, ISIN indexes, pins, or gate changes. Phase B and Phase C each require
  separate explicit implementation authorization."**
- §4.1 — **"No Implementation Authorized Here: This record grants no code-execution or endpoint-implementation
  authority."** §4.3 records Phase C as **ELIGIBLE** for separate Phase C implementation authorization.

`PA-DEC-01`–`PA-DEC-05` therefore provide the **governing basis** — the approved decisions the implementation
had to conform to, including the preserved Phase C acceptance criteria `IRR-AC-01`–`IRR-AC-05`. They are
**not** the implementation authorization itself, and the PA approval record did not authorize Phase C runtime
implementation.

The separate explicit implementation authorization required by that record is the owner's direction of
2026-11-24 recorded here.

---

## 3. The authorization recorded

**Given by:** Ramki / Program Authority, sole owner and decision-maker.
**Given on:** 2026-11-24, subsequent to the PA approval record's publication at 09:15:02Z.
**Direction (owner-confirmed):**

| Session time (2026-11-24) | Owner direction |
|---|---|
| 19:34:55 | Phase B accepted with the known A9 limitation |
| 19:35:13 | **"yes proceed"** — authorization to proceed to Phase C |
| 19:47:18 | Phase C beginning **explicitly accepted**, Phase B being complete |
| 19:47:44 | Phase C scope recorded |

**Phase C implementation scope authorized (as recorded at 19:47:44):**

1. **IRR transport** — the server-side loopback transport, configuration, and route surface by which IRR
   consumes EquiCore `iips-equicore-historical/v1`.
2. **Source selection** — explicit consumer-declared source choice (`EQUICORE_NSE_EOD` vs Dhan
   `DHAN_D02_OHLCV`) with the `D-4.2` no-silent-fallback / no-blending invariants.
3. **Provenance** — provenance capture and `W16` lineage comparison over the consumed historical series.
4. **NP-04 `HistoricalPriceEvidence`** — the `D-4.7` normative `HistoricalPriceEvidence` v1 block embedded in
   NP-04 `ReportContent.canonicalPayload` and used for `W16` version diffs.

The authorization is **bounded to those four elements** for IRR in `ramkivs/iips-review-recovered`. It conveys
nothing to EquiCore, which holds no Phase C authority, and nothing beyond Phase C.

---

## 4. Implementation under that authorization

**PR #651** — `feat(equicore): Phase C IRR consumer, loopback transport, D-4.7 evidence & explicit source UI
(§16.346)`; feature commit `f77e7688` (2026-11-24T20:14:43Z), **merge commit
`be8b85f5ff771772001bddb8a8ca2546a9bf21d2`** (2026-11-24T20:48:03Z). 22 files, `+5429`/`−7`.

The implementation post-dates the owner direction by approximately six hours and is confined to IRR.

**Conformance to the four authorized elements:**

- **IRR transport** — `frontend/server/market-data/equicoreTransportConfig.ts`, `equicoreTransport.ts` and
  their tests; `equicoreRoutes.ts` mounting `/api/equicore/{health,historical,eod-observation,instruments/:isin/associations,calendar}`,
  wired through `frontend/server/executive-transport.ts`.
- **Source selection** — `frontend/server/market-data/historicalConsumptionBoundary.ts` (explicit
  `EQUICORE_NSE_EOD | DHAN_D02_OHLCV`, `D-4.2` non-fallback / non-blending, `D-4.6` canonical identity) and
  `frontend/src/api/equicoreHistorical.ts` (browser-safe `noAuthFetch` client; no transport import, URL, or
  token in the browser bundle).
- **Provenance** — `frontend/server/investment/lineage/provenanceEnvelope.ts`
  (`compareW15HistoricalEvidence`, `HISTORICAL_PRICE_EVIDENCE` source ref), additive over the pre-existing
  envelope mapping.
- **NP-04 `HistoricalPriceEvidence`** — `frontend/server/reports/historicalEvidence.ts`,
  `frontend/server/reports/artifact.ts`, `frontend/server/reports/index.ts`.

**Consequential elements, both inside the PA decisions the owner authorized proceeding under:**
`frontend/scripts/verify-browser-bundle.mjs` + test add the `IIPS_EQUICORE_*` and server-only EquiCore
boundary rules that `PA-DEC-03` itself requires; `frontend/server/market-data/dhanMarketDataTransport.ts`
gains an additive `readIpdHistoricalSeries` export preserving `PA-DEC-01`'s Dhan `D02` responsibility for
intraday and `BSE_EQ`. The `PA-DEC-05` protected surfaces (`B2`/`AD-02`, `P4`/`REG-02`, `CV-32`,
`IID R-6` in `iips-platform/src/investment/assessment/margin.ts`) are untouched by the merge.

**Finding: no part of PR #651 exceeds the phase and scope recorded in §3.**

---

## 5. Explicit non-claims

This record does **not**:

1. constitute a new authorization, a re-authorization, or a ratification of any defect;
2. assert that the owner authorization is repository-verifiable or transcript-verifiable;
3. authorize, re-authorize, or reopen **Phase B** (accepted and closed by the owner 2026-11-24 with the known
   A9 limitation; A9 remains UNMET AS WORDED in EquiCore's records, unaltered by this record);
4. authorize **Phase D** or any successor phase or scope;
5. record **Phase C acceptance, closure, or completion**;
6. establish, imply, or partially satisfy any of `IRR-AC-01`–`IRR-AC-05`;
7. amend `PA-DEC-01`–`PA-DEC-05`, the PA approval record, or any EquiCore record;
8. authorize Workstream/Snapshot-to-Live work or any item recorded under §16.347 onward.

**`IRR-AC-05` in particular remains NOT SATISFIED.** Phase C implementation authorization does not establish
that the criterion has passed. `IRR-AC-05` requires both (a) all IRR `CI`, `CAP-03`, and `Windows` checks
passing, and (b) a **live** Windows loopback end-to-end test between `serving.iips_serve` over the I5-qualified
`i4-20261008-M2` package and the IRR Node server. Conjunct (a) is evidenced by the successful checks on PR #651;
conjunct (b) has not been attempted and no such evidence exists in this repository. That requirement stands
unmet and is outside this record.

---

## 6. Documentation gap disclosed

The Phase C implementation authorization existed but was not recorded in this repository. Two attribution
inaccuracies consequently survived on `main`:

1. the master tracker entry **§16.346** attributed the implementation to Phase C scope "authorized under" the
   PA approval record, an instrument that authorizes zero Phase C runtime code — corrected by this change;
2. no repository artifact recorded the owner's 2026-11-24 direction — supplied by this record.

This record is the retrospective reconciliation. It closes the attribution gap and changes no technical
result, acceptance status, or criterion outcome.

---

## 7. Records relied on

- `docs/integration/IIPS-EQUICORE-PA-APPROVAL-RECORD-2026-11-24.md` — `PA-DEC-01`–`PA-DEC-05`; the
  implementation-authorization restriction (line 13, §4.1) and Phase C eligibility (§4.3); preserved
  `IRR-AC-01`–`IRR-AC-05` (§2.1).
- `docs/integration/IIPS-EQUICORE-SERVING-AUTHORIZATION-PROPOSAL-2026-11-23.md` — source of the `PA-DEC`
  wording and the Phase C acceptance criteria (§5).
- `docs/integration/IIPS-EQUICORE-REQUEST-RESPONSE-ARCHITECTURE-ASSESSMENT-2026-11-23.md` (Revision `1.1`) —
  governing technical input.
- `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` — §16.341 (approvals recorded),
  §16.346 (implementation), corrected by this change.
- **Owner direction of 2026-11-24** — §1, §3. Owner-confirmed; not repository- or transcript-verified.
