# W12 — Eligible-roster proposal reconciled against the published IPD governed overlay (2026-12-06)

**Branch:** `arena/89059f91-iips-review-recovered` · **Starting HEAD:** `67d775a2fce01c7ac608c9b5b503a969c7539194` (verified at task start) · **Authorized:** W12 Orders 3 & 4 (inventory + reconciliation pass; not read-only).
**Companions:** `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.{json,md}` (§13) · `docs/integration/W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md` (NEW, IRR-side read-only ODR pointer) · `docs/integration/W12-ODR-GROUP1-IRR-COMPLETION-2026-12-06.md` (§6) · `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` (status addendum) · tracker §16.402.

**Authorization boundary respected:** commit + push on `arena/89059f91-iips-review-recovered` only. No IPD file was written, no IPD master modification was attempted, no installation/provisioning was run, no status was flipped. The overlay and ODR were consumed **read-only**.

---

## 1. What was published (IPD side) and how it was verified in IRR

IPD `ramkivs/iips-production-market-data`, branch **`arena/27be6d6d-iips-production-market-data`**, commit **`c9610856182cdff50a1d0d0b945947d33f7bfadb`** ("recovery(w12): publish verified 18-file W12 governed overlay and ODR v1.0"; parent `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`; 18 files, +13,634/−6; recovery replacement for the lost `7801f7da…`, not the same Git object). Fetched 2026-12-06 via `gh api …/contents/<path>?ref=c9610856…` with `Accept: application/vnd.github.raw`; byte-exact `sha256sum` verification:

| IPD artifact (at `c9610856…`) | sha256 (verified locally 2026-12-06) |
|---|---|
| `evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json` (schema `IPD_W12_GOVERNED_OVERLAY_V1`, version `W12-OVERLAY-2026-12-06-V1`, 65 records) | **`3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346`** — matches the digest pinned in the task instruction ✔ |
| `docs/integration/W12-ODR-GROUP1-2026-12-06.md` (v1.0 RATIFIED — CONTROLLING RECORD; D1–D7 APPROVED/CONFIRMED) | **`aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f`** — matches the pinned digest ✔ |
| `evidence/integration/w12-governed-overlay-2026-12-06/manifest.json` | `95451d45867a1a74c22a474c7bd0caabbba099517b537c675e6d06902a0987ea` ✔ (as consumed at `c9610856`; **superseded** — see §8) |
| `evidence/integration/w12-governed-overlay-2026-12-06/w12_irr_issuer_key_supplement_v1.json` (64 CIN rows; BANKBARODA excluded) | `6766005812b71a0437893e0afc916bb7f79349e9252b2ed6800370cf98fe8351` ✔ (as consumed at `c9610856`; **superseded** — see §8) |
| `evidence/integration/w12-governed-overlay-2026-12-06/w12_irr_issuer_key_supplement_odr3_v1.json` (INFY/RATEGAIN/GRAUWEIL) | `122d9a13c8c7799819e4aa08294c2e5f7635da76e29d259dbd5244e3e2727fcb` ✔ (as consumed at `c9610856`; **superseded** — see §8) |
| `evidence/integration/w12-governed-overlay-2026-12-06/pa_decisions_w12_supplement.json` | `b4de7ca2824f954057d2bf556a4faa49cbbc41780b6318bb95653cb2abd55431` ✔ (unchanged at `88d0a2af`) |

The overlay itself carries: `summary.d05CinConflictsDetected = 65` (D05 was systematically wrong for this population); 64 verified CINs (63 L-prefix + 1 U-prefix `VERIFIED_PRIMARY_FILING_PRE_LISTING_U_PREFIX` for JPL) and 1 `EXEMPT_STATUTORY_BODY_NO_MCA_CIN` (BANKBARODA); `derivedCsvMismatchSymbols` = ARIHANTCAP, ELECON, GATEWAY, GRAUWEIL, JAMNAAUTO, VISHNU, VMM; 5 owner-approved mappings; 4 explicit unclassified; 44 distinct L4 industries. INFY's overlay `irrSectorMapping` is `NOT_DECIDED_IN_GROUP1_ODR` with `sector: null` — **not adopted**; IRR preserves the REL-1 sector `Technology` per task instruction and REL-1 primacy.

## 2. Files changed in this pass

| File | Change |
|---|---|
| `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` | **62 rows corrected** to overlay identities (CIN, `issuerKeyBasis`, `issuerId`; per-row `verification.overlayCin` pin: overlay version/status, prior D05 value, conflict reason, primary filing, effective/verified dates, `d05PriorValueSuperseded`); BANKBARODA → `cin: null`, `IN:EQISIN:INE028A01039`, flags `STATUTORY_BODY_NO_MCA_CIN` + `D05_CIN_CORRECTED_BY_IPD_GOVERNED_OVERLAY_2026-12-06`; JPL → `U72900GJ2019PLC110816`, `PRE_LISTING_U_PREFIX_CIN` flag (no L-prefix inferred); INFY/RATEGAIN/GRAUWEIL **unchanged**; INFY `Technology` preserved + `sectorNote`; `ipdGovernedOverlay` provenance block added (origin, commit `c9610856…`, overlay & ODR paths + pinned sha256, supplements, manifest); `counts` extended (`cinCorrectedByIpdGovernedOverlay2026_12_06: 62`, `statutoryNoMcaCin: 1`, `preListingUPrefixPendingMcaUpdate: 1`, `unchangedOwnerVerifiedRows: 3`, `nullSectorUnverified: 55`); `exactlyOnceCheck.method` re-verified wording; `ownerApprovedCorrections` gains `C6` (overlay reconciliation); `ipdCorrectionsFlagged` annotated VERIFIED (still open for IPD D05 itself); `limitations` amended (55 null, INFY preserved); securities re-keyed to match issuers. |
| `docs/integration/W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md` | **NEW** — IRR-side read-only pointer: canonical IPD repository origin, commit `c9610856…`, document path `docs/integration/W12-ODR-GROUP1-2026-12-06.md`, exact SHA-256 `aced990c…`, hash-verification note, read-only boundary, supplement/manifest pins, overlay-null-INFY-sector disclaimer. |
| `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` | Extended **14 → 24 tests**: overlay block pins (commit/path/sha256/version/corrected counts), per-issuer `overlayCin` pin (all 65), exactly-62 correction census + `D05_CIN_CORRECTED…` flag census + unchanged-set check, BANKBARODA null-CIN/EQISIN key + statutory note, JPL U-prefix + MCA-pending, INFY REL-1/`Technology` preservation + overlay status, sector census (10 non-null/55 null), re-keyed securities, ODR-reference file content assertions (origin/commit/path/sha256/PROPOSED boundary). |
| `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSAL-2026-12-06.md` | §13 addendum (supersession notice; 62 corrections; BANKBARODA/JPL/INFY; sector census 10/55; validation results). |
| `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` | Status addendum: item (b) now published & consumed read-only; what changed / what has not (install still blocked). |
| `docs/integration/W12-ODR-GROUP1-IRR-COMPLETION-2026-12-06.md` | §6 addendum (ODR published + hash-verified; third pass summary). |
| `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` | §16.402 appended (numbered §16.390 when written; renumbered at the 2026-12-07 merge of `main`). |
| `docs/integration/W12-IPD-OVERLAY-RECONCILIATION-2026-12-06.md` | **NEW** (this report). |

## 3. All 65 reconciliation results (exactly-once, by overlay order)

Legend: **C** = CIN/issuer key corrected to the overlay; **U** = unchanged (owner-ratified set).

| # | Symbol | companyId | Old identity (pre-pass) | Final identity (this pass = overlay) | Result |
|---|---|---|---|---|---|
| 1 | INFY | EQ_INFY_IN | L85110KA1981PLC013115 | `IN:CIN:L85110KA1981PLC013115` | **U** (REL-1 preserved; sector `Technology`) |
| 2 | HSCL | EQ_HSCL_IN | L90490MH1986PLC796526 | `IN:CIN:L27106WB1987PLC042756` | **C** |
| 3 | VMM | EQ_VMM_IN | L73577MH1987PLC821684 | `IN:CIN:L51909HR2018PLC073282` | **C** |
| 4 | BANKBARODA | EQ_BANKBARODA_IN | L98097MH2016PLC861113 | `IN:EQISIN:INE028A01039` (cin `null`) | **C** (statutory body, no MCA CIN) |
| 5 | JAMNAAUTO | EQ_JAMNAAUTO_IN | L72977MH1980PLC889961 | `IN:CIN:L35911HR1965PLC004485` | **C** |
| 6 | SUZLON | EQ_SUZLON_IN | L81574MH1996PLC745480 | `IN:CIN:L40100GJ1995PLC025447` | **C** |
| 7 | FCL | EQ_FCL_IN | L96503MH1982PLC582618 | `IN:CIN:L24100MH2004PLC144295` | **C** |
| 8 | VSSL | EQ_VSSL_IN | L92452MH2013PLC209234 | `IN:CIN:L27100PB2010PLC033930` | **C** |
| 9 | BHARATCOAL | EQ_BHARATCOAL_IN | L82073MH1985PLC488573 | `IN:CIN:L10101JH1972GOI000918` | **C** |
| 10 | ECOSMOBLTY | EQ_ECOSMOBLTY_IN | L97424MH1990PLC519030 | `IN:CIN:L74999DL1996PLC076375` | **C** (UNCLASSIFIED sector kept) |
| 11 | SIYSIL | EQ_SIYSIL_IN | L92718MH1989PLC398605 | `IN:CIN:L17116MH1978PLC020451` | **C** (Consumer mapping kept) |
| 12 | GATEWAY | EQ_GATEWAY_IN | L97750MH1991PLC910279 | `IN:CIN:L60231MH2005PLC344764` | **C** (UNCLASSIFIED sector kept) |
| 13 | PARADEEP | EQ_PARADEEP_IN | L97889MH1998PLC945175 | `IN:CIN:L20122OR1981PLC001020` | **C** |
| 14 | JAIBALAJI | EQ_JAIBALAJI_IN | L90045MH2007PLC320024 | `IN:CIN:L27102WB1999PLC089755` | **C** |
| 15 | IDFCFIRSTB | EQ_IDFCFIRSTB_IN | L98022MH2004PLC603752 | `IN:CIN:L65110TN2014PLC097792` | **C** |
| 16 | SIGMA | EQ_SIGMA_IN | L96271MH1992PLC788028 | `IN:CIN:L72200GJ2010PLC060478` | **C** |
| 17 | JPL | EQ_JPL_IN | L94113MH2015PLC700192 | `IN:CIN:U72900GJ2019PLC110816` | **C** (pre-listing U-prefix; MCA update pending) |
| 18 | OSWALPUMPS | EQ_OSWALPUMPS_IN | L99136MH1994PLC943727 | `IN:CIN:L74999HR2003PLC124254` | **C** |
| 19 | RATEGAIN | EQ_RATEGAIN_IN | L72900DL2012PLC244966 | `IN:CIN:L72900DL2012PLC244966` | **U** (D6c, owner-confirmed) |
| 20 | GMRP&UI | EQ_GMRPUI_IN | L88150MH2005PLC442450 | `IN:CIN:L45400HR2019PLC125712` | **C** |
| 21 | BLUEJET | EQ_BLUEJET_IN | L91168MH1999PLC996166 | `IN:CIN:L99999MH1968PLC014154` | **C** |
| 22 | EPACKPEB | EQ_EPACKPEB_IN | L87045MH2016PLC388811 | `IN:CIN:L74999UP1999PLC116066` | **C** |
| 23 | KROSS | EQ_KROSS_IN | L95403MH2007PLC513391 | `IN:CIN:L29100JH1991PLC004465` | **C** |
| 24 | EMSLIMITED | EQ_EMSLIMITED_IN | L84643MH2005PLC183768 | `IN:CIN:L45205DL2010PLC211609` | **C** |
| 25 | IGIL | EQ_IGIL_IN | L90652MH2017PLC411627 | `IN:CIN:L46591MH1999PLC118476` | **C** (UNCLASSIFIED sector kept) |
| 26 | STEELCAS | EQ_STEELCAS_IN | L93400MH2000PLC322000 | `IN:CIN:L27310GJ1972PLC002033` | **C** |
| 27 | KPEL | EQ_KPEL_IN | L96561MH1985PLC675235 | `IN:CIN:L40100GJ2010PLC059169` | **C** |
| 28 | KMSUGAR | EQ_KMSUGAR_IN | L92740MH2008PLC586969 | `IN:CIN:L15421UP1971PLC003492` | **C** |
| 29 | SALASAR | EQ_SALASAR_IN | L74072MH2009PLC488664 | `IN:CIN:L23201UP2001PLC209751` | **C** |
| 30 | ELECON | EQ_ELECON_IN | L89608MH2018PLC871770 | `IN:CIN:L29100GJ1960PLC001082` | **C** |
| 31 | CRAMC | EQ_CRAMC_IN | L95094MH2012PLC700196 | `IN:CIN:L65990MH1993PLC071003` | **C** |
| 32 | MUFTI | EQ_MUFTI_IN | L71858MH1986PLC642564 | `IN:CIN:L18101MH1999PLC119669` | **C** (Consumer mapping kept) |
| 33 | GRAUWEIL | EQ_GRAUWEIL_IN | L74999MH1957PLC010975 | `IN:CIN:L74999MH1957PLC010975` | **U** (D6b; `masterRecordedCin` preserved) |
| 34 | VISHNU | EQ_VISHNU_IN | L74035MH1989PLC497226 | `IN:CIN:L85200TG1993PLC046359` | **C** |
| 35 | AJAXENGG | EQ_AJAXENGG_IN | L98623MH1997PLC639090 | `IN:CIN:L28245KA1992PLC013306` | **C** |
| 36 | DAMCAPITAL | EQ_DAMCAPITAL_IN | L71154MH2003PLC376852 | `IN:CIN:L99999MH1993PLC071865` | **C** |
| 37 | WAAREERTL | EQ_WAAREERTL_IN | L95969MH2018PLC524804 | `IN:CIN:L93000MH1999PLC120470` | **C** |
| 38 | PANAMAPET | EQ_PANAMAPET_IN | L91854MH2016PLC778741 | `IN:CIN:L23209GJ1982PLC005062` | **C** |
| 39 | PREMIERPOL | EQ_PREMIERPOL_IN | L96035MH1991PLC767361 | `IN:CIN:L52109DL1992PLC049590` | **C** |
| 40 | PRECWIRE | EQ_PRECWIRE_IN | L90425MH2007PLC447087 | `IN:CIN:L27320MH1989PLC054356` | **C** |
| 41 | AGI | EQ_AGI_IN | L85548MH1981PLC810536 | `IN:CIN:L51433WB1960PLC024539` | **C** |
| 42 | ARIHANTCAP | EQ_ARIHANTCAP_IN | L97525MH1980PLC136821 | `IN:CIN:L66120MP1992PLC007182` | **C** |
| 43 | ASHOKA | EQ_ASHOKA_IN | L78548MH2007PLC199531 | `IN:CIN:L45200MH1993PLC071970` | **C** |
| 44 | IIFLCAPS | EQ_IIFLCAPS_IN | L86137MH2005PLC291839 | `IN:CIN:L99999MH1996PLC132983` | **C** |
| 45 | ASKAUTOLTD | EQ_ASKAUTOLTD_IN | L96396MH1989PLC942269 | `IN:CIN:L34300DL1988PLC030342` | **C** (governed EQ kept; broker `:B` lineage/flag kept) |
| 46 | ENGINERSIN | EQ_ENGINERSIN_IN | L74526MH2014PLC400570 | `IN:CIN:L74899DL1965GOI004352` | **C** |
| 47 | GPPL | EQ_GPPL_IN | L75891MH2015PLC372163 | `IN:CIN:L63010GJ1992PLC018106` | **C** (UNCLASSIFIED sector kept) |
| 48 | RAJOOENG | EQ_RAJOOENG_IN | L97151MH2005PLC669963 | `IN:CIN:L27100GJ1986PLC009212` | **C** |
| 49 | GHCL | EQ_GHCL_IN | L78264MH1989PLC367327 | `IN:CIN:L24100GJ1983PLC006513` | **C** |
| 50 | EMAMILTD | EQ_EMAMILTD_IN | L73544MH1982PLC334221 | `IN:CIN:L63993WB1983PLC036030` | **C** |
| 51 | LANDMARK | EQ_LANDMARK_IN | L97054MH1986PLC822903 | `IN:CIN:L50100GJ2006PLC058553` | **C** (Auto mapping kept) |
| 52 | ARROWGREEN | EQ_ARROWGREEN_IN | L72699MH1980PLC443530 | `IN:CIN:L21010MH1992PLC069281` | **C** |
| 53 | INTLCONV | EQ_INTLCONV_IN | L82485MH1990PLC281978 | `IN:CIN:L21300WB1973PLC028854` | **C** |
| 54 | JKIL | EQ_JKIL_IN | L94788MH2012PLC990938 | `IN:CIN:L74210MH1999PLC122886` | **C** |
| 55 | THYROCARE | EQ_THYROCARE_IN | L84677MH1998PLC778334 | `IN:CIN:L86905MH2000PLC123882` | **C** |
| 56 | SHARDAMOTR | EQ_SHARDAMOTR_IN | L73268MH1990PLC888179 | `IN:CIN:L74899DL1986PLC023202` | **C** |
| 57 | TITAGARH | EQ_TITAGARH_IN | L73172MH2019PLC435046 | `IN:CIN:L27320WB1997PLC084819` | **C** |
| 58 | GEEKAYWIRE | EQ_GEEKAYWIRE_IN | L98056MH2000PLC871235 | `IN:CIN:L63000TG1989PLC010271` | **C** (NSE-only kept) |
| 59 | INDRAMEDCO | EQ_INDRAMEDCO_IN | L98854MH1997PLC881957 | `IN:CIN:L24232DL1988PLC030958` | **C** |
| 60 | WEBELSOLAR | EQ_WEBELSOLAR_IN | L74481MH2001PLC934111 | `IN:CIN:L29307WB1990PLC048350` | **C** |
| 61 | PDMJEPAPER | EQ_PDMJEPAPER_IN | L95044MH2019PLC950264 | `IN:CIN:L21098PN2015PLC153717` | **C** |
| 62 | MATRIMONY | EQ_MATRIMONY_IN | L80831MH1980PLC449239 | `IN:CIN:L63090TN2001PLC047432` | **C** (Consumer mapping kept) |
| 63 | MONARCH | EQ_MONARCH_IN | L85336MH1999PLC230179 | `IN:CIN:L64990GJ1993PLC120014` | **C** |
| 64 | SHAKTIPUMP | EQ_SHAKTIPUMP_IN | L81749MH2016PLC602089 | `IN:CIN:L29120MP1995PLC009327` | **C** |
| 65 | GENUSPOWER | EQ_GENUSPOWER_IN | L77604MH2001PLC640929 | `IN:CIN:L51909UP1992PLC051997` | **C** |

**Totals: 62 CORRECTED, 3 UNCHANGED (INFY, RATEGAIN, GRAUWEIL), 0 residual differences vs the overlay** (machine-checked: `cin`, `issuerKeyBasis`, `issuerId`, `securityId` re-keying, ISIN structural validity, CIN structural validity, exactly-once over ISIN/companyId/issuerId, statuses all `PROPOSED`, `approvalState` unchanged).

## 4. INFY — REL-1 preservation evidence (explicit)

- Accepted REL-1 roster `evidence/real-issuer/REL-1-INFOSYS-2026-11-06/identity/eligible-roster.json`: `issuerId: IN:CIN:L85110KA1981PLC013115`, `sector: Technology`, `status: ELIGIBLE` — referenced as the primary provenance source; the REL-1 roster file itself was not modified.
- Overlay `cinGovernance.status = VERIFIED_REL1_ACCEPTED_AND_PRIMARY_FILING`; `verifiedCin = L85110KA1981PLC013115`; corroborating refs incl. REL-1 digests (`f38334a4…`, `a5c964c8…`).
- This pass: `cin`, `issuerId`, `issuerKeyBasis` **identical** to the pre-pass artifact; `sectorNote` records REL-1 provenance; `verification.sectorMapping` = REL-1 verbatim; D05 divergence flag `CIN_DIVERGENCE_REL1_VS_MASTER` **retained** (master still wrong); overlay `INFY` sector (`NOT_DECIDED_IN_GROUP1_ODR`, `null`) **not** adopted.

## 5. Validation and test results (all actually run, 2026-12-06, post-change)

| Check | Result |
|---|---|
| Proposal ↔ overlay invariant verifier (`/tmp/verify_w12_proposal2.ts`: 65 rows, cin/basis/issuerId/security re-key/ISIN/CIN/sector/exactly-once/pins/BANKBARODA/JPL/INFY/ODR-refs/statuses) | **ALL OVERLAY RECONCILIATION CHECKS PASS** |
| `w12EligibleRosterProposal.test.ts` (via `npx tsx --test`) | **24/24 PASS** |
| Identity/roster suites incl. w12 (`identity-*`, `identityProvision`, `rosterSectorLint`, `w05CensusD114Projection`, `dataset-identity`, `w12…`) | **206/206 PASS** (baseline before this pass: 196/196 + the 10 new w12 tests) |
| `npm run lint:rosters` | **PASS** (19 committed rosters, 0 failed, read-only) |
| `npm test` (platform suite) | **648 pass / 30 fail — byte-identical to the pre-change baseline; all 30 are the pre-existing `tests/regression/np12-n4-screen-producer.test.ts` A13 "protected path" guard cases; none touch W12 or identity** |
| `tsc --noEmit` | **clean** |
| `validateRoster(proposal)` semantics | unchanged — proposal remains **not loadable as a runtime eligible roster** (fail-closed); never coerced to pass |
| Frontend suites | **NOT run** (`frontend/node_modules` absent in this checkout) — not claimed |
| Note on `node_modules` | this re-cloned checkout had an incomplete `npm ci --ignore-scripts` result (7 packages, `.bin` missing); a clean `npm ci --ignore-scripts` was run in `iips-platform/` (6 packages: tsx/typescript/@types/node/esbuild/@esbuild/*/undici-types) before re-running suites; the 7 `rosterSectorLint` child-process failures observed with the broken install are environmental, and with the clean install the suites are 206/206 |

## 6. Statuses and authority (unchanged by this pass)

- `approvalState: PROPOSED_PENDING_OWNER_REVIEW`; every issuer/security status `PROPOSED`. **No status flips, ever, by this work — owner act only.**
- Installation/provisioning NOT run; `provision-identity --preflight` (no writes) is the next executable step after the owner-side inputs land (see §7) and in no case before the owner acceptance act.
- W20 monetary-coverage gate: still blocked; nothing here unblocks it.
- IPD D05 master: unchanged (overlay is an overlay); the three open flags (INFY CIN, RATEGAIN CIN populate, GRAUWEIL marker) remain open IPD actions, now corroborated VERIFIED by the overlay.
- REL-1/WI7/WI8 accepted rosters, REL-1/WI7/WI8 sealed evidence, valuation/coverage/qualification logic: untouched.
- ODR decisions D1–D7: not reopened; reference added, not reissued.

## 7. Updated W12 tracker pointer and next executable step

- Tracker: `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` **§16.402** (appended in this pass as §16.390; renumbered at the 2026-12-07 merge of `main`).
- Next executable step (nothing before it is authorized): **on receipt of the owner acceptance act** for the W12 ODR Group 1 / overlay-reconciled proposal — run `provision-identity --preflight` (`--preflight`, no writes) against the operator-supplied identity source set derived from this proposal, and report the preflight output; `--execute` only under a separate explicit owner authorization. Until that act, W12 stays `PROPOSED` and the runtime remains unchanged. The remaining open items (55 null-sector rows under the governed classification process; IPD D05 master corrections; frontend verification) are tracked, not advanced.

*2026-12-06 · IRR branch `arena/89059f91-iips-review-recovered` · consumes IPD commit `c9610856182cdff50a1d0d0b945947d33f7bfadb` read-only · no IPD modified · statuses PROPOSED · this pass authorizes nothing beyond reconciliation and publication of its records.*


## 8. Addendum — IPD supplement re-issue at `88d0a2afdf7e34b3126a94796cbe486570c3b8a8` (Orders 3–4 audit, W12 Order 7)

Same day, later commit (IPD `arena/27be6d6d-iips-production-market-data` @ **`88d0a2af…`**, "w12(orders-5-6)"): the two issuer-key supplements were re-issued with the ambiguous top-level `sha256` field replaced by `sourceOverlaySha256` (overlay digest `3621fead…`) + `controllingOdrSha256` (ODR digest `aced990c…`); **entries byte-identical**; new file digests: `w12_irr_issuer_key_supplement_v1.json` → **`8546bd8f…`**, `…_odr3_v1.json` → **`c0c6607a…`**. A **new** `IPD_IRR_SECTOR_MAPPING_SUPPLEMENT_V1` (`w12_irr_sector_mapping_supplement_v1.json`, sha256 **`e01f2974…`**, 65 entries) pins the IRR-sector census (1 REL-1 Technology + 5 D2 approved + 4 D3 UNCLASSIFIED + 55 undecided null), matching this proposal exactly. The overlay JSON and the controlling ODR are **byte-identical** at `88d0a2af…`; manifest re-issued (`e6107b59…`). IPD also added the additive Mapping-2 identity export and delivery-scope option (`FULL_UNIVERSE` vs `PORTFOLIO_SUBSET`) without touching Mapping-1 behavior and **without** generating the three-file handoff (Orders 8–13).

**Orders 3–4 re-audit at `88d0a2af…` (machine-checked, 2026-12-06):** overlay conformance matrix (all 65 cin/basis/issuerId) **PASS (0 differences)**; supplement CIN entries vs proposal, 64/64 exact match, BANKBARODA excluded, JPL U-prefix pre-listing **PASS**; ODR-supplement entries (INFY/RATEGAIN/GRAUWEIL) **PASS**; sector supplement vs proposal census section-for-section **PASS** (Technology 1, Consumer 4, Auto 1, UNCLASSIFIED 4, null 55); statuses all `PROPOSED`, `approvalState` unchanged **PASS**; exactly-once and 62-corrections census **PASS**. See `W12-ORDER7-LISTING-RESOLUTION-2026-12-06.md` for the full audit and the Order 7 listing-resolution treatment.

## 9. Addendum — IPD Order 7 (`d3a4e200c7a42bd3b3aa6aa1fb133aff05788291`, same day, 2026-12-06)

Later on 2026-12-06 IPD published Order 7 ("w12(order-7): reconcile 6 special issuers & enforce fail-closed supplement/treatment invariants"; parent `88d0a2afdf7e34b3126a94796cbe486570c3b8a8`; 2026-12-06T15:58:03Z; branch `arena/27be6d6d-iips-production-market-data`; not merged to `main`; 15 files): a new reconciliation report (`docs/integration/W12-ORDER7-SPECIAL-ISSUER-AND-LISTING-RECONCILIATION-2026-12-06.md`, sha256 `b23c13659bf43ac5bb5cd31a9ececae47a0955993f99efd3f794c31e1cb280a9`), fail-closed `specialIssuerTreatment` validation in `validateW12OverlayRecord()` (7 treatment codes), fail-closed supplement cross-checks in `parseSupplement()` (`excludedStatutoryIsins` / `preListingUPrefixIsins`), JSDoc clarification on GRAUWEIL primary-venue (`BSE` `505710`, group `B`) vs exported NSE trading listing semantics, and an MAPPING-2 contract line. Mapping-1 / Mapping-2 outputs remain byte-identical.

**All six pinned artifacts were re-downloaded and hash-re-verified at `d3a4e200…` on 2026-12-06 — all byte-identical:** overlay `3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346`; ODR `aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f`; issuer-key supplement v1 `8546bd8fd8cd4b916b38eaae4893315cb630b74a683d901bc8bf39af429b70bb`; odr3 supplement `c0c6607ae01fbe88586e3c73033d98f41f6fd47fde85a88f96548e2c29513fd5`; sector supplement `e01f297433c7c740251a8a20bad0dc14ceeb0e366a8a330fb5cc8c155e714f76`; manifest `e6107b59c761b67bff145c1b15cb03b8ec0524aed85feb859ed3d94050868707`. No IPD file was written.

**Cross-repository compatibility audit (2026-12-06, against IRR HEAD `941f728…`, machine-checked):** 65/65 overlay identity conformance **PASS (0 differences)**; supplement 64/64 CIN row match **PASS**; BANKBARODA exclusion (`INE028A01039`, statutory body, `IN:EQISIN:INE028A01039` key) **PASS**; JPL U-prefix (`U72900GJ2019PLC110816`, `VERIFIED_PRIMARY_FILING_PRE_LISTING_U_PREFIX`; no L-prefix inferred) **PASS**; ODR owner-ratified set **PASS**; sector supplement vs proposal census section-for-section **PASS** (Technology 1 INFY/REL-1 preserved, Consumer 4, Auto 1, UNCLASSIFIED 4, null 55); statuses all `PROPOSED`, `approvalState: PROPOSED_PENDING_OWNER_REVIEW` **PASS**; exactly-once and 62-correction census **PASS**; ASKAUTOLTD `seriesVariants: ["B"]` on both NSE `EQ` listing copies **PASS**.

**IPD's Order-7 audit (written against IRR `50c5036…`) flagged two IRR-side items, both now resolved:**
1. **Lineage prefix discrepancy** — `brokerReportedSecurityId` was `INE491J01022:B` (missing the canonical `ISIN:` prefix used by the ODR, overlay, W15 intake and the D114 projection). Corrected to **`ISIN:INE491J01022:B`** in the proposal JSON and pinned in `w12EligibleRosterProposal.test.ts`. The discrepancy flag `BROKER_SERIES_B_VS_GOVERNED_EQ` is retained.
2. **GRAUWEIL/RATEGAIN provenance-label reversal** — IRR had tagged GRAUWEIL `CIN_OWNER_CONFIRMED_2026-12-06` and RATEGAIN `CIN_OWNER_SUPPLIED_2026-12-06`; ODR `D6b` marks GRAUWEIL's CIN as **owner-supplied** (overlay status `VERIFIED_OWNER_SUPPLIED_AND_PRIMARY_FILING`) and `D6c` marks RATEGAIN's as **owner-confirmed** (overlay status `VERIFIED_OWNER_CONFIRMED_AND_PRIMARY_FILING`). Corrected in the proposal JSON/MD, the completion addenda (`W12-COMPLETION-VERIFICATION`, `W12-ODR-GROUP1-IRR-COMPLETION`) and the tests. CINs and issuerIds were identical throughout; only the wording was reversed.

**GRAUWEIL effective date and BSE-vs-NSE semantics (D6b, recorded).** Overlay `specialIssuerTreatment`: `authoritativeExchange: "BSE"` = primary listing venue (`505710`, group `B`); `authoritativeSeries: "EQ"` + `authoritativeListingId: "IN:NSE:GRAUWEIL:EQ:EQUITY"` identify the exported NSE trading listing (NSE status `Permitted to trade`, effective 2026-04-20). IRR proposal records both listings; statuses unchanged; no status flips.

**W15 intake observation — check executed (not asserted).** The committed candidate evidence `evidence/w15-candidate-o1-roster-impact-2026-11-27/resolver-input-65.json` (holdingIndex 5: series `B`, securityId `ISIN:INE491J01022:B`, `NON_AUTHORITATIVE`) resolves through `resolveIdentity` against a staging-shaped source set (one NSE `EQ` listing declaring `seriesVariants: ["B"]`, `asOf 2026-12-06`): **RESOLVED / basis `ISIN` / listing `IN:NSE:ASKAUTOLTD:EQ:EQUITY`** with `seriesVariantUsed: "B"`; a control run without the declared variant reproduces the committed outcome `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING` — the declaration is load-bearing. The committed W15 intake/outcome evidence files were **not** mutated; the 2026-11-27 recorded outcome stands for the run as executed. Claiming 65/65 runtime resolution requires the conditions below; none is satisfied by this addendum.

**Conditions that must each hold before any 65/65 runtime claim (none satisfied yet):** (i) a W04 Mapping-2 export carrying the declared ASKAUTOLTD listing variant must be generated (three-file identity handoff — not generated, not authorized in this pass); (ii) `provision-identity --preflight` has not been run; (iii) the owner acceptance act is pending; (iv) the provisioned/installed identity bundle must load the declaration (`seriesVariants`) — frontend never run; (v) re-verification of the intake observation against the capture (binding digest changes flow from `seriesVariantUsed`); (vi) W20 gate stays blocked.

**Statuses unchanged:** all 130 records `PROPOSED`; `approvalState: PROPOSED_PENDING_OWNER_REVIEW`. Dated 2026-12-06 records (§1 table, §8 addendum, tracker §16.403) retain their original values marked as consumed at the time; this §9 does not rewrite them.

**Exact remaining Order 8 prerequisites (in order, none authorized by this addendum):** (1) owner acceptance act for the overlay-reconciled proposal; (2) generation of the three-file `IIPS_INVESTMENT_IDENTITY_V1` identity handoff (roster/listing/corporate-actions) from the IPD Mapping-2 export, with the `FULL_UNIVERSE` vs `PORTFOLIO_SUBSET` delivery-scope decision recorded, carrying the ASKAUTOLTD `seriesVariants: ["B"]` declaration; (3) `provision-identity --preflight` (no writes) and review of the refusal list; (4) explicit `--execute` authorization, install and `--verify-only --probe`; (5) re-verification of the W15 ASKAUTOLTD row (and the 65-row probe) after installation; (6) IPD D05 master corrections (INFY CIN, RATEGAIN CIN population, GRAUWEIL marker) — IPD-owned and still open; (7) symbol-path permissive-fallback owner decision; (8) governed sector ratification for the 55 null rows; (9) frontend verification (`frontend/node_modules` absent).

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
