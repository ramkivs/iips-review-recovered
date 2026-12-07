# W12 — Order 7 (IRR side): Orders 3–4 audit + listing-resolution treatment for the ASKAUTOLTD broker `:B` observation (2026-12-06)

> **Addendum — IPD Order 7 published and consumed (`d3a4e200c7a42bd3b3aa6aa1fb133aff05788291`, same day, 2026-12-06).** IPD later published Order 7 ("w12(order-7): reconcile 6 special issuers & enforce fail-closed supplement/treatment invariants"; parent `88d0a2af…`; `arena/27be6d6d-iips-production-market-data`; not merged to `main`; 2026-12-06T15:58:03Z). All six pinned artifacts were re-downloaded and hash-re-verified at `d3a4e200…` — **byte-identical** (overlay `3621fead…`; ODR `aced990c…`; issuer-key supplement `8546bd8f…`; odr3 supplement `c0c6607a…`; sector supplement `e01f2974…`; manifest `e6107b59…`). IPD's Order-7 audit (written against this repository's `50c5036…`, in part pre-existing at `941f728…`) flagged two IRR-side items, both now resolved: (a) `brokerReportedSecurityId` now canonical **`ISIN:INE491J01022:B`** (test-pinned); (b) GRAUWEIL/RATEGAIN `CIN_OWNER_*` labels aligned to ODR `D6b`/`D6c` (GRAUWEIL = owner-**supplied**; RATEGAIN = owner-**confirmed**) in JSON/MD/tests. The listing-declared treatment this report specifies shipped at `941f728…`; the W15 intake observation check was executed on 2026-12-06 (see §9 of `W12-IPD-OVERLAY-RECONCILIATION-2026-12-06.md` and §15 of `W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md`): against a source set carrying the declared `seriesVariants: ["B"]`, the committed intake observation (holdingIndex 5) resolves **RESOLVED / ISIN / `IN:NSE:ASKAUTOLTD:EQ:EQUITY`** with `seriesVariantUsed: "B"`; the control without the declaration reproduces `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING`. The committed W15 evidence files were not mutated; statuses unchanged (`PROPOSED` / `PROPOSED_PENDING_OWNER_REVIEW`). This dated report is not rewritten where it records the `88d0a2af…` context. See tracker §16.404.

**Branch:** `arena/89059f91-iips-review-recovered` · **Starting HEAD:** `50c50365359080895a03b8cb1adb2e51127ba603` (remote-verified before work began) · **Authorization:** W12 Order 7, IRR side only (file modifications + commit + push on this branch).
**Companions:** `docs/integration/W12-IPD-OVERLAY-RECONCILIATION-2026-12-06.md` (§8) · `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` (§14) · `iips-platform/tests/investment/listingSeriesVariant.test.ts` · `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` · tracker §16.403.
**IPD state consumed (read-only):** `ramkivs/iips-production-market-data`, branch `arena/27be6d6d-iips-production-market-data` @ **`88d0a2afdf7e34b3126a94796cbe486570c3b8a8`** ("w12(orders-5-6): add W04 Mapping-2, fix supplement hash fields, reconcile delivery scope"; parent `c9610856…`; 15 files). No IPD file was written by this pass.

---

## 1. Orders 3–4 audit results (re-verified at `50c5036…` + independently at `88d0a2af…`)

| Audit item | Method | Result |
|---|---|---|
| Remote branch / starting HEAD | `git ls-remote` | `arena/89059f91-iips-review-recovered` == `50c50365359080895a03b8cb1adb2e51127ba603`; tree clean ✔ |
| Commit `50c50365359080895a03b8cb1adb2e51127ba603` actual contents | `git show --stat` | 8 files (proposal JSON/MD, reconciliation report, ODR reference, contract addendum, completion addendum, extended test, tracker §16.402) ✔ |
| Overlay conformance (all 65: `cin`, `issuerKeyBasis`, `issuerId`, securities re-keyed) | machine check vs `w12_governed_overlay_65.json` (`3621fead…`, **byte-identical at `88d0a2af…`**) | **0 differences** ✔ |
| 62 corrections / 3 unchanged (INFY, RATEGAIN `L72900DL2012PLC244966`, GRAUWEIL `L74999MH1957PLC010975`) | census vs both pre- and post-change artifacts | **62 / 3** ✔ |
| BANKBARODA | proposal: `cin: null`, `IN:EQISIN:INE028A01039`, `STATUTORY_BODY_NO_MCA_CIN`; supplement excludes `INE028A01039` | ✔ |
| JPL | proposal: `U72900GJ2019PLC110816`, U-prefix flag, MCA-update pending; supplement lists `INE0BJO01010` as pre-listing | ✔ |
| INFY REL-1 | `cin`/`issuerId` `L85110KA1981PLC013115`; sector `Technology` (REL-1 preserved); D05 flag retained; overlay status `VERIFIED_REL1_ACCEPTED_AND_PRIMARY_FILING` | ✔ |
| Issuer-key supplements (re-issued at `88d0a2af…`) | entries byte-identical to the c9610856 copies; 64/64 CIN row match vs proposal (machine-checked) | ✔ |
| ODR supplement (owner-ratified 3) | INFY/RATEGAIN/GRAUWEIL CINs match proposal | ✔ |
| Sector mapping supplement (NEW at `88d0a2af…`, `IPD_IRR_SECTOR_MAPPING_SUPPLEMENT_V1`) | section-for-section vs proposal: Technology 1 (INFY, `REL1_ACCEPTED_PRESERVED`), Consumer 4 (VMM/SIYSIL/MUFTI/MATRIMONY), Auto 1 (LANDMARK), UNCLASSIFIED 4 (ECOSMOBLTY/GATEWAY/GPPL/IGIL), null 55 | **exact census match** ✔ |
| Statuses / approvalState | all 130 records `PROPOSED`; `approvalState: PROPOSED_PENDING_OWNER_REVIEW` | ✔ unchanged |
| Exactly-once | 65 unique ISINs/companyIds/issuerIds; securities re-keyed; `cinCorrectedByIpdGovernedOverlay2026_12_06: 62` | ✔ |

**Superseded supplement hashes found and updated in IRR:** `67660058…` and `122d9a13…` (supplement file digests at `c9610856`) and `95451d45…` (manifest at `c9610856`) — referenced in `W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md`, `W12-IPD-OVERLAY-RECONCILIATION-2026-12-06.md` (§1 table + §8 addendum), the proposal JSON `ipdGovernedOverlay.supplements` (rewritten to `fileSha256`/`sourceOverlaySha256`/`controllingOdrSha256` + the sector supplement + `supplementsPublishedCommit: 88d0a2af…`), and the integration contract addendum. IPD replaced the ambiguous top-level `sha256` with explicit `sourceOverlaySha256` + `controllingOdrSha256`; IRR references now state the same explicitly. Dated historical records (tracker §16.402 and the c9610856 table) retain original values marked superseded/§8 — not rewritten.

## 2. Order 7 — ASKAUTOLTD broker `:B` vs governed NSE `EQ`: the explicit treatment

**Findings in `resolver.ts` before this pass.** ISIN path refused the observation (`AMBIGUOUS_LISTING`/`MULTIPLE_SECURITIES_SHARE_LISTING` — series `B` is not in the governed series vocabulary) while the symbol path silently admitted it via a permissive same-symbol fallback: inconsistent and invisible. Neither recorded that a match (if any) went through a broker artifact.

**Decision (implemented, tested):** a listing may declare **broker-observation series variants** of its own governed series (`ListingMapEntry.seriesVariants`), admitted only when an owner decision exists — no inference, ever.

- **Loader** (`sources.ts`): `seriesVariants` must be an array of 1–4 char alphanumeric codes, must not equal the listing's own series, no duplicates, per-entry; deliberately **not** restricted to `LISTING_SERIES` (the broker codes exist outside it). Any violation → the listing map fails closed.
- **Resolver** (`resolver.ts`): exact series always wins; only when no exact candidate exists, listings that **declared** the observed series as a variant are admitted — per security, then still narrowed by symbol/exchange, then chosen by the unchanged `preferListing` (EQ tie-break among otherwise-equal declared variants). The usage is recorded as `seriesVariantUsed` on `IdentityResolution` and threaded into `CompanyIdentityBinding` (so the audit trail survives into bindings).
- **Fail-closed preserved:** no declaration → behavior byte-identical to before (ISIN path still refuses; pinned by test). Variant match never bypasses symbol/exchange verification (pinned), never widens to other series, never applies to a different listing.
- **Symbol path fallback retained deliberately:** the legacy permissive same-symbol fallback (unrequested series admitted silently) is unchanged and is pinned by a test labelled as such; tightening it is out of scope and would change behavior for other instruments. Flagged for the owner in §5.
- **Artifact:** both ASKAUTOLTD NSE `EQ` listing copies in the proposal JSON carry `seriesVariants: ["B"]` with `seriesVariantsSource` (ODR D5, dated) and `symbolSeriesLineage.variantAdmission` (declaration site, resolution treatment, testing pointer). `BROKER_SERIES_B_VS_GOVERNED_EQ` remains flagged — admission does not close the discrepancy; it is re-verified against the capture before any ASSESSABLE claim.
- **digest note:** `seriesVariantUsed` is now part of every identity binding's content hash (always present, `null` when unused). Historical binding digests in pre-Order-7 evidence records were produced by the older build and remain valid dated records; new bindings carry the field.

## 3. Other special holdings — checked against the controlling ODR + overlay (all pass)

| Holding | Owner/overlay position | Result |
|---|---|---|
| GEEKAYWIRE | NSE-only (ODR D6a) — no BSE entry created; overlay CIN `L63000TG1989PLC010271` applied in Orders 3–4 | ✔ (flag `NSE_ONLY_LISTING_RECORDED` kept; `bseListing: ABSENT_DO_NOT_CREATE`) |
| GRAUWEIL | CIN `L74999MH1957PLC010975` (D6b); `masterRecordedCin: EXEMPT-STRUCT-GRAUWEIL` retained; overlay `VERIFIED_OWNER_SUPPLIED_AND_PRIMARY_FILING` | ✔ unchanged this pass |
| RATEGAIN | CIN `L72900DL2012PLC244966` (D6c); overlay `VERIFIED_OWNER_CONFIRMED_AND_PRIMARY_FILING` | ✔ unchanged this pass; IPD master populate flag still OPEN |
| BANKBARODA | `cin: null` → `IN:EQISIN:INE028A01039` (overlay `EXEMPT_STATUTORY_BODY_NO_MCA_CIN`); never assigned a CIN | ✔ |
| JPL | `U72900GJ2019PLC110816` (`VERIFIED_PRIMARY_FILING_PRE_LISTING_U_PREFIX`); MCA L-prefix not inferred; `preListingUPrefixPendingMcaUpdate: true` | ✔ |

## 4. Affected files

**Code:** `iips-platform/src/investment/identity/types.ts` (`ListingMapEntry.seriesVariants?`, `IdentityResolution.seriesVariantUsed`, `CompanyIdentityBinding.seriesVariantUsed`) · `iips-platform/src/investment/identity/sources.ts` (loader validation + carrying the field) · `iips-platform/src/investment/identity/resolver.ts` (variant-aware candidate selection in both paths; threading; ladder doc note).
**Tests:** `iips-platform/tests/investment/listingSeriesVariant.test.ts` (**NEW**, 13 tests) · `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` (27 tests; +3 Order-7 pins: supplement re-issue digests/field semantics, sector-supplement census equality, ASKAUTOLTD variant declarations on both copies).
**Artifacts/docs:** `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` (ASKAUTOLTD variant declarations + lineage note; `ipdGovernedOverlay` re-issue pins + sector supplement + manifest) · `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` (§14) · `docs/integration/W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md` (supplement/manifest digests, `88d0a2af…` context) · `docs/integration/W12-IPD-OVERLAY-RECONCILIATION-2026-12-06.md` (§8) · `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` (addendum digests + listing evidence wording) · `docs/integration/W12-ORDER7-LISTING-RESOLUTION-2026-12-06.md` (**NEW**, this report) · tracker §16.403.

## 5. Validation (all actually run, 2026-12-06)

| Check | Result |
|---|---|
| `tsc --noEmit` | clean ✔ |
| `npx tsx --test` identity/roster/resolver suites incl. new variant suite | **219/219 pass** (was 206; +13) ✔ |
| `w12EligibleRosterProposal.test.ts` | **27/27 pass** ✔ |
| Orders 3–4 audit script (`/tmp/order7_audit.ts`: overlay matrix + supplements + sector census + statuses) | **ALL CHECKS PASS** ✔ |
| Overlay verifier (`/tmp/verify_w12_proposal2.ts`, rerun after artifact edits) | **ALL OVERLAY RECONCILIATION CHECKS PASS** ✔ |
| `npm run lint:rosters` | **PASS** (19 rosters, read-only) ✔ |
| `npm test` | **648 pass / 30 fail — identical to the pre-change baseline** (all pre-existing A13 `np12-n4-screen-producer` cases) ✔ |
| Frontend | **NOT run** (`frontend/node_modules` absent) — not claimed |
| Statuses / `approvalState` / REL-1 & WI7/WI8 seals | unchanged ✔ |

## 6. Statuses and authority (unchanged)

`PROPOSED` / `PROPOSED_PENDING_OWNER_REVIEW` everywhere; nothing installed, provisioned or enabled; W20 gate blocked; IPD repository untouched by this pass (all IPD reads via API at `88d0a2af…`); ODR D1–D7 not reopened; REL-1 accepted roster untouched (sector `Technology` preserved, not re-derived). The overlay remains an overlay — the three open IPD D05 master flags are still open and belong to IPD.

## 7. Remaining handoff dependencies

1. **Owner acceptance act** for the overlay-reconciled proposal (the proposal remains fail-closed, not loadable as a runtime roster) — the single gate for everything below.
2. **Three-file identity handoff** (roster/listing/corporate-actions in `IIPS_INVESTMENT_IDENTITY_V1`) has **not** been generated — explicitly an Orders 8–13 deliverable; IPD at `88d0a2af…` adds Mapping-2 + `deliveryScope` (`FULL_UNIVERSE` vs `PORTFOLIO_SUBSET`) and the sector supplement, but does not produce that handoff.
3. **`provision-identity --preflight`** before any `--execute`; preflight only after the owner acceptance act.
4. **ASKAUTOLTD lineage closure**: `BROKER_SERIES_B_VS_GOVERNED_EQ` re-verification against the capture at next re-run before any ASSESSABLE claim (the variant admission admits the observation; it does not ratify the broker code).
5. **IPD D05 master corrections** (INFY CIN, RATEGAIN CIN populate, GRAUWEIL marker) — still open IPD actions.
6. **Symbol-path permissive fallback** (unrequested series admitted silently on the symbol path) — retained unchanged here; recommend the owner commission its removal or tightening in a separate decision before the runtime go-live.
7. **55 null-sector rows** — governed classification process remains open; sector supplement (`e01f2974…`) is a census, not an assignment source.
8. Frontend verification unexecuted; Binding digest change (§2) flows into any binding re-created after this change.

*2026-12-06 · IRR `arena/89059f91-iips-review-recovered` · consumes IPD `88d0a2afdf7e34b3126a94796cbe486570c3b8a8` read-only · final commit SHA recorded in the delivery report for this pass.*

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
