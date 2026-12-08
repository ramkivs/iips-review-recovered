# W12 — IRR ↔ IPD integration contract and dependency note (2026-12-06)

**Status: integration dependency record. (2026-12-06, third pass): the IPD governed overlay is now PUBLISHED and was CONSUMED read-only by IRR; see the addendum below. Installation remains blocked on the owner acceptance act and the `provision-identity` preflight; nothing in this note authorises it.**
**Companion to:** `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.md` (§13) and `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` (PROPOSED; `approvalState: PROPOSED_PENDING_OWNER_REVIEW`).
**Controlling record for the owner decisions recorded here:** `W12-ODR-GROUP1-2026-12-06` (RATIFIED — CONTROLLING RECORD), published at IPD branch `arena/27be6d6d-iips-production-market-data`, commit `c9610856182cdff50a1d0d0b945947d33f7bfadb`, path `docs/integration/W12-ODR-GROUP1-2026-12-06.md`, sha256 `aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f` (hash-verified in IRR 2026-12-06; see `W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md`). Decisions D1–D7 are not reopened here.

## Status addendum (2026-12-06, third pass — overlay published and reconciled)

The previously unpublished item **(b)** in §3 is now published by IPD at `ramkivs/iips-production-market-data` branch `arena/27be6d6d-iips-production-market-data`, commit **`c9610856182cdff50a1d0d0b945947d33f7bfadb`** (parent `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`; 18 files), specifically:

- `evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json` — schema `IPD_W12_GOVERNED_OVERLAY_V1`, version `W12-OVERLAY-2026-12-06-V1`, sha256 **`3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346`** (hash-verified in IRR 2026-12-06): 65 records with verified issuer identities (64 CIN-keyed + BANKBARODA `IN:EQISIN:INE028A01039`; JPL `U72900GJ2019PLC110816` pre-listing U-prefix).
- `…/w12_irr_issuer_key_supplement_v1.json` (64-entry IRR issuer-key supplement; `sourceOverlaySha256` `3621fead…` + `controllingOdrSha256` `aced990c…`; file sha256 `8546bd8f…`) and `…/w12_irr_issuer_key_supplement_odr3_v1.json` (3-entry owner-ratified set INFY/RATEGAIN/GRAUWEIL; file sha256 `c0c6607a…`) — both re-issued at IPD commit `88d0a2afdf7e34b3126a94796cbe486570c3b8a8` with the ambiguous top-level `sha256` replaced by the two explicit digest fields; entries byte-identical.
- `…/w12_irr_sector_mapping_supplement_v1.json` (65-entry `IPD_IRR_SECTOR_MAPPING_SUPPLEMENT_V1`; file sha256 `e01f2974…`) — NEW at `88d0a2af…`; pins the IRR-sector census (1 REL-1 Technology + 5 approved + 4 UNCLASSIFIED + 55 undecided), matching this proposal.
- `…/manifest.json` (re-issued; file sha256 `e6107b59…`), `…/pa_decisions_w12_supplement.json`, the `W12-CIN-VERIFICATION-STATUS-REPORT-2026-12-06.md` and `W12-L1-L4-CLASSIFICATION-REMEDIATION-REPORT-2026-12-06.md` reports, the overlay generator `scripts/build_w12_governed_overlay.py`, and additive IPD identity wiring (`src/identity/d05_w12_overlay*.ts`, `governed_fixture_master.ts`, object resolver, Mapping-2 export + delivery scope) — see the completion report for this pass (Orders 3–4 audit, Order 7).

**What changed in IRR in response (2026-12-06):** `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` was reconciled against the overlay — **62 rows corrected**, three owner-ratified rows unchanged (INFY/RATEGAIN/GRAUWEIL), `ipdGovernedOverlay` provenance block added, `counts` extended (`cinCorrectedByIpdGovernedOverlay2026_12_06: 62`). The IRR-side read-only ODR reference `W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md` was added. Tests were extended (`tests/investment/w12EligibleRosterProposal.test.ts`: 24 tests). **No IPD write path was used; no IPD/D05 file was modified; the overlay is consumed read-only; the D05 master remains IPD-owned; the three open IPD correction flags remain open.**

**What has NOT changed:** (a) no installation/provisioning — `provision-identity` remains unrun; (b) roster statuses remain `PROPOSED` / `PROPOSED_PENDING_OWNER_REVIEW`; (c) the W20 monetary-coverage gate remains blocked; (d) item (a) (a contract IPD actually publishes for IRR consumption) is partially addressed: the overlay supplements name themselves as IRR-consumable key supplements, but the overlay is an IPD-side governed artifact, and the IRR-side installation still requires the owner acceptance act plus the `provision-identity` preflight (`--preflight`, no writes) executed and reported before any `--execute`; (e) the IRR sector governance for the 55 null-sector rows remains open under the governed classification process.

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
   - `EQ_GRAUWEIL_IN`: replace `EXEMPT-STRUCT-GRAUWEIL` with owner-supplied **`L74999MH1957PLC010975`** (ODR D6b).
   *(These are IPD master actions; IRR neither performs nor simulates them. When IPD publishes the corrections through either channel, IRR consumes them through the normal provisioning flow, which re-validates and refuses conflicts.)*
3. **Listing evidence in `listing-map.json`** for the 65 issuers: for each security, the exchange, symbol, series, instrument type and effective window. GEEKAYWIRE is **NSE-only** — the absence of a BSE entry is correct and must not be "completed" by inventing one. ASKAUTOLTD is **NSE `EQ`** (series of record); the broker-reported `:B` may be admitted ONLY as a listing-declared broker-observation variant (`seriesVariants` on the EQ listing entry; resolution records `seriesVariantUsed`) — implemented and tested in this repository (W12 Order 7, `listingSeriesVariant.test.ts`); anything else is a conflict to flag for the owner, never a value IRR adopts silently.
4. **Classification**, only if IPD adopts and publishes a governed sector/industry field under a documented contract. Until then the ODR Group 1 decisions are the only classification in effect: SIYSIL/MATRIMONY/MUFTI/VMM `Consumer`, LANDMARK `Auto`, ECOSMOBLTY/GATEWAY/GPPL/IGIL explicit `UNCLASSIFIED`; the other 56 remain `null`/UNVERIFIED. **IRR will not read sector/industry from any undocumented or unversioned field**, and will not collapse the NSE L1–L4 hierarchy into `SECTOR_NAMES`.
5. **Corporate-action table**, even if `actions: []` — an explicit empty table is valid and distinct from a missing file.
6. **Digests/provenance:** the identity files themselves are content-addressed by IRR at load time; IRR additionally expects the hand-off to state the source universe identity (e.g. D05 batch id + checksum) in the accompanying note so the digest chain is auditable.
## 4. How IRR represents CIN availability and unresolved identity (already implemented — no change needed)

- CIN absent from the source roster → `RosterIssuer.cin = null` with `issuerKeyBasis = 'EQUITY_ISIN'` (GRAUWEIL's interim handling; now superseded by the owner-supplied CIN) — supported, structurally validated, never fabricated.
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

## 8. Addendum — IPD head re-pin: `d3a4e200c7a42bd3b3aa6aa1fb133aff05788291` (W12 Order 7, 2026-12-06)

Same-day update to §5 item (b) above and to §6: IPD has published Order 7 ("w12(order-7): reconcile 6 special issuers & enforce fail-closed supplement/treatment invariants"; parent `88d0a2af…`; `arena/27be6d6d-iips-production-market-data`; not merged to `main`). All pinned artifacts consumed by this contract were re-downloaded and sha256-re-verified at `d3a4e200…` on 2026-12-06 — **byte-identical** (overlay `3621fead…`; ODR `aced990c…`; issuer-key supplement `8546bd8f…`; odr3 supplement `c0c6607a…`; sector supplement `e01f2974…`; manifest `e6107b59…`). IPD additions: fail-closed `specialIssuerTreatment` validation and supplement cross-checks (`excludedStatutoryIsins` / `preListingUPrefixIsins`), GRAUWEIL JSDoc semantics, and the Order-7 reconciliation report (`W12-ORDER7-SPECIAL-ISSUER-AND-LISTING-RECONCILIATION-2026-12-06.md`, sha256 `b23c1365…`). Mapping-1/Mapping-2 outputs remain byte-identical. No IPD file was written by this addendum.

**Contract semantics unchanged.** The integration contract below is not weakened for arbitrary series mismatches: the broker `:B` observation for ASKAUTOLTD (ODR `D5`) is admissible only through a listing that **declares** `seriesVariants: ["B"]` (implemented and tested at IRR `941f728…`; `seriesVariantUsed` recorded on resolution + binding). `validateRoster` fail-closed is unchanged; the `PROPOSED` state of all 130 records and `approvalState: PROPOSED_PENDING_OWNER_REVIEW` are unchanged. The §6 checklist applies as written; the W15 ASKAUTOLTD row resolves only after step (i)–(vi) below are complete, not before.

**Executed check (2026-12-06, not asserted):** the committed W15 candidate observation (holdingIndex 5; series `B`; `ISIN:INE491J01022:B`; `NON_AUTHORITATIVE`) resolves through `resolveIdentity` against a staging-shaped source set (one NSE `EQ` listing declaring `seriesVariants: ["B"]`, asOf 2026-12-06) to **RESOLVED / ISIN / `IN:NSE:ASKAUTOLTD:EQ:EQUITY`**, `seriesVariantUsed: "B"`; the control run without the declaration reproduces `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING`. The committed W15 evidence files were not mutated.

**Conditions before any 65/65 runtime claim (none satisfied):** (i) W04 Mapping-2 export carrying the declared variant (three-file handoff — not generated, not authorized); (ii) `provision-identity --preflight` not run; (iii) owner acceptance act pending; (iv) installed bundle must load the declaration — frontend never run; (v) re-verification against the capture (binding digest changes flow from `seriesVariantUsed`); (vi) W20 gate blocked.

**Exact remaining Order 8 prerequisites (in order; none authorized by this addendum):** (1) owner acceptance act; (2) three-file `IIPS_INVESTMENT_IDENTITY_V1` handoff from IPD Mapping-2 with the `FULL_UNIVERSE` vs `PORTFOLIO_SUBSET` delivery-scope decision recorded, carrying the ASKAUTOLTD `seriesVariants` declaration; (3) `--preflight` (no writes) and refusal-list review; (4) explicit `--execute` + `--verify-only --probe`; (5) re-verification of the W15 ASKAUTOLTD row post-install; (6) IPD-owned D05 master corrections (INFY CIN, RATEGAIN CIN, GRAUWEIL marker) still open; (7) symbol-path permissive-fallback owner decision; (8) sector ratification for the 55 null rows; (9) frontend verification.

## Addendum — 2026-12-07 (IRR `main` @ `dfb3e915…`; merge reconciliation): Order 8 delivered IPD-side; IRR records receipt only

Dated statements in this document that IPD is "not merged to `main`", that the three-file identity handoff
"has not been generated" / "Orders 8–13 remain", and the requirement-list items phrased as "not authorized"
were accurate **when written (2026-12-06)** and are superseded here — nothing above is rewritten.

**Current state, read-only verified 2026-12-07:**

- IPD **PR #269 merged 2026-12-07T17:40:53Z** as IPD `main` **`ade54a3e5fae883103362b3bbcd49df27a8b9610`**, carrying the W12 Order 1–8 commits including Order 7 (`d3a4e200c7a4…`) and Order 8 (**`d3ed592e4fc74a15e77275f5a1703bc90b754aee`**, 2026-12-06T16:50:20Z: listing-variant supplement + 65-holding handoff publication).
- The three-file `IIPS_INVESTMENT_IDENTITY_V1` handoff **is generated and preserved in IPD** at `evidence/integration/w12-order8-identity-handoff-2026-12-06/`: scope **`PORTFOLIO_SUBSET`**, **65** holdings, status **`STAGED_FOR_IRR_PREFLIGHT_NOT_INSTALLED`**, mapping `IPD-IRR-IDENTITY-EXPORT-MAPPING-2`; manifest `IPD_W12_ORDER8_IDENTITY_HANDOFF_MANIFEST_V1` sha256 `e5c81b47079c203cbbd31c91d3f9479e4708c82980cb894dc500660d7d317c12`; three-file digests `2274784b…` (eligible-roster, 38,407 B, 65/65), `5bf86195…` (listing-map, 35,896 B, 65 entries, 1 `seriesVariants`), `d6bc14d1…` (corporate-actions, 70 B, 0 actions). The ASKAUTOLTD NSE `EQ` listing carries the declared `seriesVariants: ["B"]` in the handoff.
- IRR records **RECEIPT only** — `evidence/w12-order8-identity-handoff-receipt-2026-12-07/` (merged to IRR `main` via PR #713, `dfb3e915…`). The bundle was **not** copied into IRR; no digest was recomputed here from IPD bytes beyond the read-only verification recorded in the receipt.
- **Receipt ≠ preflight ≠ installation ≠ runtime acceptance.** `provision-identity --preflight` has **not** been run; no `--execute`, install, `--verify-only --probe` or runtime acceptance has been performed or authorized; W20 remains blocked; the published-set figures (65 / 66 listings) remain operator-reported. Order-8 delivery does **not** constitute the owner acceptance act: all 130 proposal records remain `PROPOSED` with `approvalState: PROPOSED_PENDING_OWNER_REVIEW`; the owner acceptance act remains the only authority for any status flip.
- Where the "exact remaining Order 8 prerequisites" lists above number the steps, step (2)-style items (handoff from IPD Mapping-2 carrying the ASKAUTOLTD `seriesVariants: ["B"]` declaration, `PORTFOLIO_SUBSET` decision recorded) are **delivered IPD-side**; prerequisite (1) (owner acceptance act) remains pending and gates everything after it; prerequisites (3)+ (`--preflight`, `--execute`, install, verify, re-verification, D05 master corrections, symbol-path permissive-fallback decision, 55 null-sector ratification, frontend verification) remain **unauthorized and unexecuted**.
- Tracker references written as §§16.390/16.391/16.392 in the 2026-12-06 records are renumbered **§16.402/§16.403/§16.404** in the 2026-12-07 merge reconciliation; references to main's own §16.400/§16.401 (Order-8 receipt correction) are unchanged.

Order-7 remains distinct from Order-8 acceptance and ASK Automotive runtime claims; nothing in this addendum authorizes, executes or implies any of them.

## Addendum — 2026-12-08 (IRR `main` @ `52c2783e…`; merge reconciliation): `DEP-7` 68-row export reconciliation merged IPD-side; IRR records receipt only

Dated statements in this document and in the W12 dependency register that the 68-vs-65 delta was "not reconciled", that the owner had not yet been given the reconciliation, were accurate **when written** and are superseded here — nothing above is rewritten.

**Current state, read-only verified 2026-12-08:**

- IPD **PR #280 merged 2026-12-08T12:45:46Z** as IPD `main` **`97c8194b61a4afd27f54fcdc8ada198ca0891e83`** (additive-only: the reconciliation record, its evidence README, row-level JSON, offline verifier and pinning test). The reconciliation establishes that the 68-row export and the 65-holding population differ by a symmetric difference of **five** rows — **four export-only** (`INE0QRL01017` ARKADE DEVELOPERS, in scope/in D05 but off the IRR W15 roster; `INE721I01024` NATIONAL STOCK EXCHANGE OF INDIA, no NSE listing; `INE583V01021` RADHIKA JEWELTECH, NSE `BE`; `INE562X01013` UNIVASTU, NSE `BE`) and **one population-only** (`INFY` `INE009A01021`, preserved REL-1 identity; no export row). **Net difference 3; there was no three-row drop.** 64 matches on exact ISIN; zero duplicates; zero unresolved; exactly the same three ISINs absent from the authenticated D05 universe as the B-06 three-failure set (rows 44/51/63).
- IRR records **RECEIPT only** — `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/` (this pass; pins all eleven artifact digests; every digest recomputed locally at IPD `main`). No IPD evidence file was copied, recreated or written by this addendum.
- **Receipt ≠ owner decision.** The three owner decisions remain `DECISION_REQUIRED_NOT_RENDERED`: `DEP7-OD-1` (universe scope for the three BE/no-NSE securities; all three fail closed `UNMAPPED_IDENTIFIER` under `AD-W1-AUTH-2026-01`; admitting them is a governance decision, not a technical fix), `DEP7-OD-2` (whether ARKADE is correctly absent from the W15 roster or an omission), `DEP7-OD-3` (INFY account representation; no position/quantity/account inferred). The accepted population remains exactly **65**. Nothing here widens the universe, adds/removes/rescopes any holding, or renders any acceptance act.
- The contract's `D7` line (§5, and its blocking of exactly-once claims against broker bytes) **remains open** until the owner renders the three decisions; this addendum does not close it. Nothing in this addendum touches the ODR `D7`/`DEP-7` supersession matters, `DEP-2`, `DEP-3`, `DEP-4`, `DEP-6`, `DEP-8`, `DEP-9`, valuation D1–D3, or the 55 `UNDECIDED_NULL` rows.

## Addendum — 2026-12-08 (IRR `main` @ `6cd0aa2b…`; post-merge, after IPD PR #283): `DEP7-OD-1` consumed — universe scope RATIFIED; retained; three securities explicitly excluded

Dated statements in this document (including the addendum immediately prior) were accurate **when written** and are superseded here only as to OD-1 — nothing above is rewritten.

**Current state, read-only verified 2026-12-08 at IPD `main` `fcf425aa540d4a2c53ace04b65e3a3b346f8e28a` (IPD PR #283, merged 2026-12-08T16:41:36Z; CI `typecheck · build · test` and `executed test count` both SUCCESS):**

- The owner **explicitly decided `DEP7-OD-1` on 2026-12-08**: *"Ratify the prior PA disposition of 2026-11-08 under §9-C. Retain the existing authorized universe and explicitly exclude all three securities: `INE721I01024` — National Stock Exchange of India; `INE583V01021` — Radhika Jeweltech; `INE562X01013` — Univastu. This is a ratification of the existing refusal of universe expansion, not a new universe authorization."* Recorded IPD-side in `docs/integration/W12-DEP7-OD1-OWNER-DISPOSITION-2026-12-08.md` (sha256 `5fd6f36b…`); the IPD Strand A tracker row is `CLOSED 2026-12-08 — RATIFIED (retain)`; the universe-scope execution record carries the dated append-only addendum; IPD focused suite `DEP7-OD1-01…11` green.
- IRR records **consumption only** — `evidence/w12-dep7-od1-consumption-addendum-2026-12-08/` (this pass; pins the disposition record, the addendum, the IPD tracker and the IPD test, plus the byte-identical preserved artifacts: deposit `b555fd28…`, manifest `7c5b6022…`, overlay `3621fead…`, reconciliation `4207578f…`, B-06 records, §9-A outcomes `e99989b9…`, ODR Group 1 `aced990c…`). No IPD artifact was written; the 2026-12-08 IRR receipt files are preserved byte-identical.
- **The three exclusions fail closed** (`UNMAPPED_IDENTIFIER`); the universe remains exactly **2,390** NSE CM EQ securities; the population remains exactly **65**; the 68-row reconciliation arithmetic is unchanged (net 3 / gross 5; not a three-row drop); B-06 remains **OPEN**; eligibility remains **`NOT_ASSERTED`**; the four `D3` UNCLASSIFIED, the 56 `null` sectors, Option A unapproved, REL-1 `INFY` — all unchanged.
- **Universe expansion remains possible** only through a separate new PA authorization act plus the complete validation and acceptance process (new deposition, revalidation, owner acceptance); this ratification grants none. For the three excluded rows, exactly-once claims against broker bytes remain impossible under the retained act — the ratified state, not a defect.
- The contract's `D7` line (§5) **remains open**: `DEP7-OD-2` (ARKADE roster composition) and `DEP7-OD-3` (INFY account representation) are still `DECISION_REQUIRED_NOT_RENDERED`. This addendum renders no decision; IRR renders none; OD-2/OD-3 are untouched.
- ODR `D7`/`DEP-7` naming distinction unchanged; W12 valuation D1–D3 UNDECIDED; 55 `UNDECIDED_NULL` rows untouched; `DEP-2`, `DEP-3`, `DEP-4`, `DEP-6`, `DEP-8`, `DEP-9` untouched.
