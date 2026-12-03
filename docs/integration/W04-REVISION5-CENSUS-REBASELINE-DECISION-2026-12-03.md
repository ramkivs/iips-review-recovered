# W04 — Revision-5 Stored-Identity Census Re-baselining — Principal Decision Record

**Date:** 2026-12-03 · **Status:** APPROVED — implemented in IRR (see §6) · **Authority:** one person — Principal = Product Owner = Program Authority (single-user IIPS)
**Decision type:** APPROVED re-baselining of the W04 current stored-identity census baseline
**Successor to:** tracker §16.286 (revision-1 accepted census) — preserved unchanged as historical evidence
**Related:** §16.327 (W11 authorized-scope record), §16.385 (latest entry; this record = §16.386)
**Scope:** IRR repository only. IPD requires NO change. Owner-bound revision-5 capture remains LOCAL-ONLY.

## 1. The decision (verbatim)

> Accept the revision-5 portfolio census as the new current stored-identity census baseline.
> Revision: 5.
> Holdings: 65.
> Stored security identity present: 65.
> Upstream identity status: RESOLVED for 65.
> Resolver/eligible-roster qualification remains a separate measurement and must retain its actual results.
> Preserve the previously accepted revision-1 census (64 holdings) unchanged as historical evidence.
> Record revision 5 as its successor, with explicit provenance and the reason for the baseline transition.

Single authoritative user decision; no committee, no quorum — Principal = Product Owner = Program Authority.

## 2. Why (reason for the baseline transition)

The IPD **exchange-persistence correction** merged as **IPD PR #246** — commit
`626042b1394cd8b4205a54d9cec7c9c4ef4c2756`, merge `0a0bb19001357cdd5c9d6a9fb704e1b19b89e8bf` —
is the **identity-supplying revision**. It ships migration `009_holding_exchange`
(checksum `2f7efce6f2676f394f9abe6a3fbe74488fa5d1935c98099ce73961805538a884`) and persists an
`exchange` per accepted holding, so revision 5 — not revision 1 — is the first revision on which
**all 65 accepted holdings carry a stored canonical `securityIdentity.securityId`**. Under the
prior state (revision 1), only 1 of 64 rows carried a stored identity (AGI `INE415A01038`); that
measurement stays valid for revision 1 and is preserved as historical evidence. It is not
overwritten and is never the pass/fail bar again.

## 3. Evidence chain (2026-12-03)

- **Gate A (IPD internal acceptance, pre-merge):** provenanceDigest
  `b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c` (lineageDigest prefix `b381ad2a...`).
  INFY `ISIN:INE009A01021:EQ` — exchange NSE, series EQ, NON_AUTHORITATIVE isinAuthority,
  observedSeries null (broker supplies ISIN+exchange only; series is canonicalised by the resolver,
  never invented). importEvidence: importedAt `2026-12-03T10:52:45.383Z`, contributedAt
  `2026-12-03T10:53:25.23Z`, disposition MERGED_INTO_EXISTING, contentDigest
  `21c5d03bd8db6eb3636cd214761abda12740055a25f040c5638528f19cc35a6c`,
  lineageDigest `b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c`.
- **Gate B (revision 5 record):** `portfolio_revisions` revision 5, MERGED, 65 holdings,
  content_digest `137093f8efe236bb6c35a025596448107287d4ae0a5e08bac2ab567799e22615`,
  import_id `06ebb729cc13cee48886eb8ace8df30d8b5373ed277e6f5504f71fdd5621ab6f`.
  Contribution outcome PARTIALLY_ACCEPTED, `unresolved_count = 2` (DHAN). audit_events.id=3
  `BROKER_IMPORT_SECURITY_IDENTITY_QUALIFICATION`, entry_checksum
  `1062509bd52a63d04aa48ad025d3ba6ffd058e7b46669eb2973ed1236d557e9b`. Counts **65 / 65 / 65 / 0 / 0**
  (resolved / stored-present / qualified-input-ready / missing-or-unresolved / unavailable).
  securityMasterBatchId `BATCH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-2026-11-08-001`
  (4680 mappings); registryDigest `e9f96ac12ca6e2970e21d0b0cbe3c35b55d189c8f71ac2dccbe737cd17a5eb7e`.
  Two rejected **negative-test** rows live in `broker_snapshot_unresolved_rows` for this import
  (row 0: AIIL `AXYZNKI`; row 1: NSE `3E3E3435`; UNMAPPED_IDENTIFIER / OUTSTANDING) — they are
  **not holdings**; never modified, never counted.
- **Gate C (exchange-specific resolution spot check):** NSE QUALIFIED `ISIN:INE009A01021:EQ` series EQ,
  companyId `EQ_INFY_IN`; BSE negative control (series `A`) — exchange-specific, never inferred.
- **W03 latest live evidence:** execution `STL-02-W03-20261203T122926Z` — result **PASS**,
  ManifestVerifyOk **true** (reports leg BLOCKED/skipped is a recorded skip, not a failure).
- **Revision-5 owner-bound capture:** `e2a3247e-064a-4733-9d00-4197bea2b47f` — CONSISTENT_CAPTURE,
  exit 0, captured 2026-12-03, reported/array 65/5, 65 stored identities RESOLVED CANONICAL_P04,
  capture-summary.json in the W03 execution package. **The owner-bound capture itself is
  LOCAL-ONLY** and is never committed to the repository.
- **W03 reports leg** remains BLOCKED/skipped by design; it does not gate W04 re-baselining.

## 4. Preservation rules (standing)

1. The revision-1 census (64 holdings, 1 resolved = AGI Greenpac `INE415A01038`, stored
   `ISIN:INE415A01038:EQ`, `holding:DHAN_PORTFOLIO:0001`, NON_AUTHORITATIVE, 63 unresolved, capture
   `d1992178-e6e6-4f52-b70a-046db66c446a`, 2026-11-22, tracker §16.286) is **unchanged historical
   evidence** — preserved verbatim in evidence, fixtures and this record; **never overwritten,
   never re-labelled, never the pass/fail bar**.
2. Revision 5 is recorded as the **successor** with the provenance and reason above. The rev-1 → rev-5
   transition is recorded in every artifact that carries the census (`baselineTransition`).
3. **Revision numbers never prove identity change.** A newer revision establishes *revision
   availability only*. The revision-5 per-holding stored-identity fact (all 65 present) is
   established by the revision-5 capture and the current route recount — not by "5 > 1".
4. **Stored identity ≠ eligible-roster qualification.** Resolver/roster results retain their actual
   values (rows with stored identity the resolver does not resolve are recorded in `DivergentRows`,
   never conflated). W06 stays COMPLETE/ACCEPTED/sealed (revision 4: 1 assessable / 65 unmatched).
   W11 actual execution remains **prohibited** until its own gates authorize it. Upstream
   `RESOLVED`/`CANONICAL_P04`/stored identity is **not** roster proof.
5. **Never fabricate** mappings or category counts; categories come only from served `raw.category`
   or an operator `-CategoryMapFile`; `-AssertCategoryCounts` stays `$false`. W05-STEP1 governance-category
   counts are never conflated with the W04 stored-identity recount.
6. No holdings/portfolio/identity/config/DB edits; **no re-import**; no service restarts; the
   owner-bound revision-5 capture stays LOCAL-ONLY; W09/W10/W11 and later sequences are not run
   out of order.

## 5. Capture limitations (disclosed; never gating)

- `peerAuthenticity` NOT_ATTESTED — the capture does not attest peer authenticity.
- `bindingIdentifiedByResponse` = false — the binding is not identified by the response alone.
- Non-atomicity — CONSISTENCY_SCOPE applies; the capture is internally consistent as a set, not
  an atomic snapshot of the underlying store.
- Build-metadata caveat — build metadata travels with the capture and is not re-verified here.

## 6. What changed in IRR (implementation, 2026-12-03)

1. `tools/windows/snapshot-to-live/03-w04-identity-coverage.ps1` — default `-W03ExecutionId`
   `STL-02-W03-20261203T122926Z`; `-Current*` parameters (`-CurrentRowCount 65`,
   `-CurrentStoredIdentityPresent 65`, `-CurrentStoredIdentityNull 0`, `-CurrentRevision 5`,
   `-CurrentAcceptedCaptureId e2a3247e-064a-4733-9d00-4197bea2b47f`, `-CurrentAcceptedCaptureIdPrefix e2a3247e`)
   are the **current census bar**; `-Historical*` parameters (`-HistoricalRowCount 64`,
   `-HistoricalStoredIdentityPresent 1`, `-HistoricalStoredIdentityNull 63`,
   `-HistoricalResolvedSecurityId ISIN:INE415A01038:EQ`, `-HistoricalCaptureId d1992178-...`,
   `-HistoricalCaptureIdPrefix d1992178`, `-HistoricalCaptureRevision 1`) are the **preserved
   historical baseline** — recorded, never the bar. Generalized resolved-identity check (no
   single-AGI equality; all 65 rows carry stored `securityIdentity.securityId`; optional INFY
   spot-check `ISIN:INE009A01021:EQ`; AGI evaluated under the historical basis only).
   `unresolved-holdings-enumerated` expects **0**. The old `-Expected*` pass/fail parameters are
   gone; nothing in the current contract can be satisfied by the rev-1 census.
2. `tools/windows/snapshot-to-live/STL-HELPERS.psm1` — `Compare-StlW04EvidenceBases`
   (`HelperVersion 3.1-current-census`): distinct current-census expectation
   (`CurrentCensusOk`, `CurrentStoredIdentityOk`, `CurrentBaselinePresent`,
   `HistoricalAcceptedEvidence`, `BaselineTransition`); historical AGI census preserved as recorded
   fact; DivergentRows and the separate evidence bases kept; revision-availability semantics
   retained (max vs preserved historical rev 1) with the transition recorded. Defect fixed en route:
   an available route with zero unresolved rows now reports `0` (never `$null`); an unavailable
   route still reports nulls (never a fabricated zero census).
3. W04→W05-STEP1 call — forwards `-ExpectedRowCount 65` and the evidence-only
   `-W04BaselineRowCount 64 -W04BaselineQualified 1 -W04BaselineMissingOrUnresolved 63`
   (splatted). **W05-STEP1 requires NO contract change; `-AssertCategoryCounts` stays `$false`.**
4. Tests — rev-5 fixtures added (`coverage-route-response-rev5.json`, `captures-rev5/`,
   `api-revisions-rev5.json`, W03 fixture `STL-02-W03-20261203T122926Z`); 3 new Its (APPROVED
   revision-5 reconciliation incl. INFY spot-check + divergence recording + historical preserved;
   `MISSING_CURRENT_BASELINE`; drifted-census `CURRENT_CENSUS_MISMATCH`); historical rev-1/rev-4
   regression Its **preserved** and evolved to the re-baselined contract; suite header/expected
   discovery **40**; `captures/` + `captures-ambiguous/` unchanged.
5. Docs — `docs/snapshot-to-live-runbooks/04-W04.md` re-baselined (APPROVED banner, provenance,
   §6 invocation `-AsOf 2026-12-03 -W03ExecutionId STL-02-W03-20261203T122926Z`, discovery count
   corrected to **40**, stored-vs-roster boundary + capture limitations retained);
   `00-MASTER-RUNBOOK.md` §6y added, seq-3 W04 row re-baselined, §16.286-contradicting clause
   superseded; W06 not reopened; W11 not authorized.

## 7. Verification status (honest)

- Implementation developed and cross-checked **offline** in the Arena sandbox. **No PowerShell
  runtime exists there — Pester was NOT run; host tests are authoritative and remain UNRUN until
  executed on the Windows host.** W04 is **not** claimed as a host PASS.
- §7 re-execution (`powershell.exe -NoExit -ExecutionPolicy Bypass -File .\03-w04-identity-coverage.ps1 -AsOf 2026-12-03 -W03ExecutionId STL-02-W03-20261203T122926Z`, expected PASS @ revision 5) is
  **NOT authorized until host tests pass**.
