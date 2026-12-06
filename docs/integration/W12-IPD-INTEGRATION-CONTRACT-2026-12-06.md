# W12 — IRR ↔ IPD integration contract and dependency note (2026-12-06)

**Status: integration dependency record. IRR-side consumption is ready only for the contract that already exists; everything else is pending IPD.**
**Companion to:** `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.md` (§12) and `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` (PROPOSED; `approvalState: PROPOSED_PENDING_OWNER_REVIEW`).
**Controlling record for the owner decisions recorded here:** `W12-ODR-GROUP1-2026-12-06` (RATIFIED — CONTROLLING RECORD). The ODR file itself is not present in this checkout or on GitHub at the time of writing; decisions D1–D7 are not reopened here.

## 1. What this note pins down

Exactly what IRR expects from IPD in order to close W12 consumer-side integration, what IRR is already able to consume today (and through which code path), and which items remain blocked on the IPD governed export/overlay. It invents no field, no file name and no schema: anything not named here as existing is **unpublished**, and IRR will not parse or guess it.

## 2. What exists today in IRR (the only contract IRR can consume now)

| Surface | Path | Role |
|---|---|---|
| Identity loader (fail-closed, validates `IIPS_INVESTMENT_IDENTITY_V1`) | `iips-platform/src/investment/identity/sources.ts` — `loadIdentitySourcesFromDir(dir)` | Reads `<dir>/eligible-roster.json`, `<dir>/listing-map.json`, `<dir>/corporate-actions.json`; any issue rejects the whole set; digests computed at load |
| Roster contract | `types.ts` `RosterIssuer`: `cin: string \| null`, `issuerId` (`IN:CIN:…`/`IN:EQISIN:…`), `issuerKeyBasis`, `sector: string` (missing → explicit `UNCLASSIFIED`), `subSegment: string \| null` | CIN absence is representable; CIN-keyed issuers require a structurally valid CIN (`ids.ts isValidCin`) or the set is rejected (`CIN_INVALID` / `ISSUER_KEY_CONFLICT`) |
| Provisioning (merge/publish, never invents) | `identity/provision.ts` + CLI `src/investment/cli/provision-identity.ts` (`--source <dir>`, modes `--preflight`/`--execute`/`--verify-only`) | Merges operator-supplied identity source sets into `<IIPS_DATA_DIR>/investment/identity`; **conflicts are refused, never resolved; nothing is repaired, defaulted or invented**; sources that classify as synthetic fixtures are refused |
| Resolution | `identity/resolver.ts` `resolveIdentity` | ISIN-primary; optional caller-supplied `cin` validated and compared — a CIN/row mismatch is `ISSUER_KEY_CONFLICT`, never a preference pick; listing chosen by the observation's series/symbol/exchange narrowing; failure carries a named state and reason |
| HTTP transport | `frontend/server/investment/holding-identity-transport.ts` (`/api/investment/portfolio/:portfolioId/identities`) | Returns `issuerId: null` + named state for unresolved holdings; no fabrication; read-only |
| Ingestion sector guard | `iips-platform/src/investment/ingestion/sectorValidation.ts` (`findInvalidIssuerSectors`), repo-time `scripts/lint-roster-sectors.ts` | Rejects missing/null/out-of-vocabulary sectors at ingestion and at commit time for any committed `roster.json`/`eligible-roster.json` |
| Portfolio view contract (IPD-owned bytes, IRR mirror) | `frontend/server/user-portfolio/userPortfolioContract.ts` `G2HoldingView` / `frontend/src/api/userPortfolios.ts` | Carries `isin?`, `exchange?`, `securityIdentity {securityId, isin, series, isinAuthority: 'NON_AUTHORITATIVE'}`. **No CIN field exists on this wire.** |
| W04 surfaces in IRR | `tools/windows/snapshot-to-live/03-w04-identity-coverage.ps1` (operator Windows tool); `src/investment/cli/run-census-reconciliation.ts` (W05↔W04 reconciliation driver) | **There is no IRR W04 exporter implementation.** W04 in this repository is operational tooling + the 2026-12-03 re-baselining decision, not an identity feed |

Consumption path that already works end-to-end: **IPD (or the operator) publishes the three identity files → `provision-identity --preflight` → IRR verifies → `--execute` → loader → resolver → transport.** No new IRR code is required for that path; it requires IPD (or the owner) to supply the three files.

## 3. What IRR expects from IPD (exact dependency list)

1. **A delivery channel for the corrected governed data — one of:**
   - **(a) The three identity files** (`IIPS_INVESTMENT_IDENTITY_V1`) for the portfolio-relevant issuers, produced or approved by IPD and handed to the operator as a source directory; or
   - **(b) A versioned IPD governed export/overlay contract** (documented file names, field layout, `schemaVersion`, digests, effective dating) for the same content. Until (b) is published and pinned in both repositories, IRR treats (b) as **does not exist** and implements nothing against it.
   *There is no "W04 export" contract in IRR to build against today; (a) is the existing, tested route.*
2. **Per issuer, the CIN (or an explicit unavailability marker)** for the 65 portfolio issuers as of the governed as-of date, with provenance (file + digest + effective date). Specifically the three corrections this work has flagged:
   - `EQ_INFY_IN`: `L86033MH2008PLC368891` → **`L85110KA1981PLC013115`** (REL-1-accepted value; confirm against REL-1 evidence before merge),
   - `EQ_RATEGAIN_IN`: populate **`L72900DL2012PLC244966`** (confirm against the owner-supplied authoritative company filing),
   - `EQ_GRAUWEIL_IN`: replace `EXEMPT-STRUCT-GRAUWEIL` with owner-confirmed **`L74999MH1957PLC010975`**.
   *(These are IPD master actions; IRR neither performs nor simulates them. When IPD publishes the corrections through either channel, IRR consumes them through the normal provisioning flow, which re-validates and refuses conflicts.)*
3. **Listing evidence in `listing-map.json`** for the 65 issuers: for each security, the exchange, symbol, series, instrument type and effective window. GEEKAYWIRE is **NSE-only** — the absence of a BSE entry is correct and must not be "completed" by inventing one. ASKAUTOLTD is **NSE `EQ`**; the broker-reported `:B` lineage remains lineage, never a series override — if IPD publishes a different governed series for ASKAUTOLTD, that is a conflict to flag for the owner, not a value IRR adopts silently.
4. **Classification**, only if IPD adopts and publishes a governed sector/industry field under a documented contract. Until then the ODR Group 1 decisions are the only classification in effect: SIYSIL/MATRIMONY/MUFTI/VMM `Consumer`, LANDMARK `Auto`, ECOSMOBLTY/GATEWAY/GPPL/IGIL explicit `UNCLASSIFIED`; the other 56 remain `null`/UNVERIFIED. **IRR will not read sector/industry from any undocumented or unversioned field**, and will not collapse the NSE L1–L4 hierarchy into `SECTOR_NAMES`.
5. **Corporate-action table**, even if `actions: []` — an explicit empty table is valid and distinct from a missing file.
6. **Digests/provenance:** the identity files themselves are content-addressed by IRR at load time; IRR additionally expects the hand-off to state the source universe identity (e.g. D05 batch id + checksum) in the accompanying note so the digest chain is auditable. 
## 4. How IRR represents CIN availability and unresolved identity (already implemented — no change needed)

- CIN absent from the source roster → `RosterIssuer.cin = null` with `issuerKeyBasis = 'EQUITY_ISIN'` (GRAUWEIL's interim handling; now superseded by the owner-confirmed CIN) — supported, structurally validated, never fabricated.
- CIN present but malformed or mismatched to the issuerId → loader rejects (`CIN_INVALID`, `ISSUER_KEY_CONFLICT`): the whole identity file set is refused.
- Caller row carries a CIN conflicting with the roster (or a company-hint the roster rejects) → resolver returns `ISSUER_KEY_CONFLICT`; never a preference pick; `CompanyIdentityBinding` records it.
- Unresolved holding → identity transport emits `issuerId: null` with the named state/reason; UI shows the honest state.
- The portfolio wire (`G2HoldingView`) has **no CIN field at all**, by IPD design (`isinAuthority: 'NON_AUTHORITATIVE'` on the nested `securityIdentity`). IRR therefore does not and must not transport, default or coerce a CIN through the portfolio surface. CIN arrives exclusively through the roster provisioning path.

## 5. Items explicitly awaiting IPD (cannot be done in IRR)

| # | Dependency | Blocks |
|---|---|---|
| D1 | IPD master corrections for INFY (CIN), RATEGAIN (CIN population), GRAUWEIL (marker replacement) | Adoption of a live eligible roster containing all 65 as CIN-keyed |
| D2 | IPD publication of the corrected authenticated universe (or an overlay) carrying the three CINs with provenance | Re-validation of the proposal against fresh IPD bytes |
| D3 | Governed classification (sector) for the 56 unmapped holdings, under a documented contract | Any sector-based engine use; W12 coverage re-measurement |
| D4 | Decision on delivery channel — (a) three identity files vs (b) overlay contract — and its documentation | Any implementation of the overlay path (none started; none to be guessed) |
| D5 | Owner acceptance act (status flips `PROPOSED` → `ELIGIBLE`/`ASSESSABLE`) | Any runtime use; W04/W06-style re-measurement; W20 effect |
| D6 | Runtime installation of the accepted roster under `<IIPS_DATA_DIR>/investment/identity` (via the provisioning CLI, with rollback) | Any engine reading identity at runtime |
| D7 | Status of the broker-export 68-row vs rev-4 65-holding delta (owner to reconcile the artifact of record) | Exactly-once claims against broker bytes |

## 6. Acceptance verification checklist (when the IPD hand-off lands)

1. Record the IPD artifact identity (batch/checksum/digest) in the hand-off note; do not rewrite it.
2. `provision-identity --preflight --source <dir>` → review refusal list (expect conflicts refused, never auto-merged).
3. Diff the issuer/security/listing sets against `W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` — investigate every delta by hand; do not script-accept.
4. `--execute`, then `--verify-only --probe` against the portfolio holdings; expect 65 resolved rows once the owner has flipped statuses.
5. Re-run `npx tsx --test tests/investment/{identity-*,w12EligibleRosterProposal}.test.ts` and `npm run lint:rosters`; re-run the identity qualification measurement (W04/W06-style) only after owner acceptance; re-confirm W20 gate behaviour is unchanged; W14 remains blocked.
6. Any deviation (series, symbol, exchange, listing presence) → stop; record it; hand back to the owner. Never patch IRR to match the export silently.

## 7. Non-goals (restated)

No valuation, coverage, qualification-threshold, W20 or gate logic is modified. No REL-1/WI7/WI8 record is touched. No IPD file is read beyond what is needed for reconciliation or written at all. No IPD schema is invented; no `status` flips without an owner act; no new `eligible-roster.json` was created or modified by this work (the accepted REL-1/WI7/WI8 copies under `evidence/real-issuer/` are unchanged).
