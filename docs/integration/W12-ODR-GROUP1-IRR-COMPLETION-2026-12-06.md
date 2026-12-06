# W12 — IRR consumer-side integration: ODR Group 1 pass, completion report (2026-12-06)

**Branch:** `arena/89059f91-iips-review-recovered` · **Base:** `c57fc3f` (main merge PR #702) · **Not pushed; no PR created** (per instruction).
**Scope:** IRR repository only. Controlling owner-decision record: `W12-ODR-GROUP1-2026-12-06` (RATIFIED — CONTROLLING RECORD); decisions D1–D7 not reopened.

## 0. Integrity note on the earlier commit

The instruction cites commit `b0f8ae6` as the completed W12 commit. **That commit is not present in this checkout**: the sandbox was re-cloned (reflog: `clone` → `8024b0d`, HEAD `c57fc3f`), and `b0f8ae6` is unknown to git. The four W12 artifact files survived in the working tree in their fully amended state and were re-committed unchanged as **`11e1761`** (content verified file-by-file: JSON GRAUWEIL handling, counts, exceptions, `approvalState`; the four artifacts are byte-identical to the post-amendment state described in the prior session). No history was rewritten; nothing was lost. Provenance asymmetry to note for the owner: `b0f8ae6` (if it exists elsewhere in the owner's clone) and `11e1761` are sibling re-creations of the same content; do not merge one over the other without a content diff.

## 1. Completed in this pass (independent IRR-side work, no IPD action required)

1. GRAUWEIL CIN recorded as **owner-confirmed `L74999MH1957PLC010975`** (supersedes the earlier UNAVAILABLE handling); issuer re-keyed `IN:CIN:L74999MH1957PLC010975`; structural validation passes; `masterRecordedCin` (`EXEMPT-STRUCT-GRAUWEIL`) preserved; IPD flag re-pointed to *replace* the marker.
2. **Five ODR-approved sector mappings applied** in the proposal artifact: SIYSIL/MATRIMONY/MUFTI/VMM → `Consumer`; LANDMARK → `Auto`. Only existing `SECTOR_NAMES` values; `SECTOR_NAMES`/`SECTOR_METHODS`/valuation unchanged.
3. **Four holdings explicitly `UNCLASSIFIED`**: ECOSMOBLTY, GATEWAY, GPPL, IGIL — remain visible in the 65-holding denominator; nothing invented; NSE L1–L4 hierarchy preserved separately, never collapsed into the IRR sector. The other 56 remain `null`/UNVERIFIED.
4. Special treatments preserved: INFY REL-1 CIN retained + master flagged; RATEGAIN owner-supplied CIN recorded + master flagged; GEEKAYWIRE NSE-only (no BSE entry, `ABSENT_DO_NOT_CREATE`); ASKAUTOLTD governed NSE `EQ` with broker `:B` verbatim in `symbolSeriesLineage` and `BROKER_SERIES_B_VS_GOVERNED_EQ` flagged.
5. New committed test `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` pins the proposal invariants (exactly-once, ISIN/CIN validity via `contracts/ids.ts`, owner treatments, mappings, open IPD flags, PROPOSED state).
6. New dependency note: `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` — exact consumption paths, what IRR needs from IPD, acceptance checklist; no IPD schema invented.
7. The eligible-roster proposal report (`…-PROPOSAL-…md`) updated (§5/§6/§8/§10/§11 corrected, §12 added); the two prior W12 docs carry dated update pointers.

## 2. Validation and tests (all actually run)

- Artifact invariants validated with the repository's own validators (`isValidIsin`/`luhnCheckDigit`/`isValidCin` from `contracts/ids.ts`; `isSectorName` from `operatingMetrics.ts`): **65/65 ISINs valid; 65/65 CINs structurally valid; unique ISINs/companyIds/issuerIds; exactly-once PASS; all 130 statuses `PROPOSED`; `approvalState` unchanged.**
- `npx tsx --test tests/investment/{identity-sources,identity-resolver,identity-coverage,identity-endpoint,identity-runtime,identityProvision,rosterSectorLint,w05CensusD114Projection,dataset-identity,w12EligibleRosterProposal}.test.ts` → **196 tests, 0 failures**.
- `npm run lint:rosters` → **PASS** (19 committed rosters checked; 2 fixture exclusions printed; read-only; this proposal is not a lint-gated filename).
- `npm test` (full platform suite) → **678 tests: 648 pass, 30 fail — all 30 are `tests/regression/np12-n4-screen-producer.test.ts` "A13 Git control" protected-path guard cases; they fail identically on the pristine base commit in this re-cloned environment (verified via `git stash`) and are unrelated to W12.**
- Frontend suites NOT run (`frontend/node_modules` absent in this checkout).
- `iips-platform` was (re)installed with `npm ci --ignore-scripts` (6 packages).

## 3. Files changed in this pass

| File | Change |
|---|---|
| `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` | GRAUWEIL owner-confirmed CIN; `ownerApprovedSectorMappings` block; counts/exceptions/flags/lineage updated |
| `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` | GRAUWEIL/ODR corrections; §12 added |
| `docs/integration/W12-COMPLETION-VERIFICATION-2026-12-06.md` | dated update pointer (ODR Group 1) |
| `docs/integration/W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` | dated update pointer (ODR Group 1) |
| `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` | NEW — IPD dependency contract |
| `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` | NEW — proposal invariant tests |

Plus this report. Nothing else in the tree was modified; accepted REL-1/WI7/WI8 rosters, valuation/coverage/qualification/W20 logic, and all IPD data are unchanged.

## 4. Awaiting IPD (cannot be completed in IRR — see the dependency note)

1. IPD master corrections flow back through the governed channel: INFY CIN (`L86033MH2008PLC368891` → `L85110KA1981PLC013115`), RATEGAIN CIN (`L72900DL2012PLC244966` populate), GRAUWEIL marker replacement (`EXEMPT-STRUCT-GRAUWEIL` → `L74999MH1957PLC010975`).
2. A published IPD governed export (or the three identity files) for the 65 issuers, with provenance digests; IRR consumes only `IIPS_INVESTMENT_IDENTITY_V1` files or a contract IPD actually publishes — none exists yet.
3. Governed sector assignment for the 56 holdings outside the ODR Group 1 decisions (under the governed classification process), and any classification *field* contract if IPD supplies one.
4. Owner acceptance act (status flips), then installation via `provision-identity` (staged, rollback-safe) and re-measurement; W20 stays blocked; W14 blocked pending its decision record.
5. Broker-export 68-rows vs captured 65-holding delta — owner to reconcile the artifact of record (flagged, not edited).

## 5. Honest limitations

The controlling ODR file is absent from this checkout and from GitHub; the decisions were applied as communicated by the owner (this report and the ODR references in artifacts state that provenance explicitly). The `b0f8ae6`→`11e1761` re-creation asymmetry is recorded in §0. Frontend verification is untested in this checkout.

---

## 6. Addendum (2026-12-06, third pass — IPD overlay published; IRR reconciliation complete)

The blocker recorded in §5 ("the controlling ODR file is absent … and from GitHub") is **resolved for provenance purposes**: the ODR is published at IPD `ramkivs/iips-production-market-data` branch `arena/27be6d6d-iips-production-market-data`, commit **`c9610856182cdff50a1d0d0b945947d33f7bfadb`**, path `docs/integration/W12-ODR-GROUP1-2026-12-06.md`, v1.0 **RATIFIED — CONTROLLING RECORD**, sha256 **`aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f`** (hash-verified in IRR on 2026-12-06). An **IRR-side read-only reference** was added: `docs/integration/W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md` (canonical origin, commit, path, exact sha256, plus the overlay/manifest/supplement pins).

**What this pass did (Orders 3 & 4, authorized):** reconciled all 65 proposal rows against the published overlay `w12_governed_overlay_65.json` (sha256 `3621fead…`): **62 rows corrected**, three owner-ratified rows unchanged (INFY/RATEGAIN/GRAUWEIL); BANKBARODA recorded `cin: null` keyed `IN:EQISIN:INE028A01039` (statutory body); JPL recorded `U72900GJ2019PLC110816` (pre-listing U-prefix, MCA update pending); INFY preserved with REL-1 CIN and `Technology` sector; 55 rows remain null-sector (10 non-null in total); statuses remain `PROPOSED`; `approvalState` unchanged. Tests extended; suites green (206/206 identity/roster; 30 pre-existing A13 failures unchanged; typecheck clean). No IPD file was written; nothing was installed or provisioned; the controlling record is referenced, not replaced.

**Still awaiting (unchanged):** owner acceptance act; `provision-identity --preflight` then (only if owner authorizes) `--execute`; governed classification of the 55 null-sector rows; IPD D05 master corrections (INFY/RATEGAIN/GRAUWEIL flags remain open); frontend verification untested in this checkout. See `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` §13 and the 2026-12-06 completion report for this pass.
