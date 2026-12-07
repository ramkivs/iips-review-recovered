# W12 ODR Group 1 — IRR-side read-only reference to the published IPD controlling record

**Status:** Read-only cross-repository pointer. This file does not reproduce, amend,
or replace the controlling record; it records verified provenance so that IRR-side
artifacts can cite the controlling document exactly. Decisions `D1`–`D7` are NOT
reopened. The owner's act of accepting these documents remains the only authority
for status flips; this pointer flips nothing.

**Written:** 2026-12-06 · **Branch:** `arena/89059f91-iips-review-recovered`

---

## 1. Controlling owner-decision record (the document this pointer is about)

| Field | Value |
|---|---|
| Canonical IPD repository | `ramkivs/iips-production-market-data` |
| Canonical origin | `https://github.com/ramkivs/iips-production-market-data.git` |
| Commit | `c9610856182cdff50a1d0d0b945947d33f7bfadb` (recovery commit "recovery(w12): publish verified 18-file W12 governed overlay and ODR v1.0"; parent `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`) |
| Document path (in IPD) | `docs/integration/W12-ODR-GROUP1-2026-12-06.md` |
| Version / status | `1.0` — **RATIFIED — CONTROLLING RECORD** (decision authority: owner; approval date 2026-12-06; scope: decisions `D1`–`D7` + preserved REL-1 INFY identity) |
| SHA-256 of the document at that commit (byte-exact) | **`aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f`** |
| Hash verification | **Verified locally on 2026-12-06 at IRR session time** by fetching `repos/ramkivs/iips-production-market-data/contents/docs/integration/W12-ODR-GROUP1-2026-12-06.md?ref=c9610856182cdff50a1d0d0b945947d33f7bfadb` with `Accept: application/vnd.github.raw` and running `sha256sum` on the retrieved bytes. The digest above matched exactly. |

## 2. Related published artifacts (same commit; consumed read-only by IRR)

| Artifact | IPD path at commit `c9610856…` | SHA-256 |
|---|---|---|
| W12 governed overlay (65 records) | `evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json` | `3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346` (verified 2026-12-06) |
| Overlay manifest | `evidence/integration/w12-governed-overlay-2026-12-06/manifest.json` | `95451d45867a1a74c22a474c7bd0caabbba099517b537c675e6d06902a0987ea` (verified 2026-12-06) |
| IRR issuer-key supplement (64 CIN-keyed rows; BANKBARODA excluded) | `evidence/integration/w12-governed-overlay-2026-12-06/w12_irr_issuer_key_supplement_v1.json` | `8546bd8fd8cd4b916b38eaae4893315cb630b74a683d901bc8bf39af429b70bb` (re-issued at IPD commit `88d0a2afdf7e34b3126a94796cbe486570c3b8a8`; supersedes `6766005812b71a0437893e0afc916bb7f79349e9252b2ed6800370cf98fe8351`, which carried the ambiguous top-level `sha256` field; entry CINs byte-identical; verified 2026-12-06) |
| IRR issuer-key supplement — owner-ratified set (INFY/RATEGAIN/GRAUWEIL; ODR D6) | `evidence/integration/w12-governed-overlay-2026-12-06/w12_irr_issuer_key_supplement_odr3_v1.json` | `c0c6607ae01fbe88586e3c73033d98f41f6fd47fde85a88f96548e2c29513fd5` (re-issued at `88d0a2af…`; supersedes `122d9a13c8c7799819e4aa08294c2e5f7635da76e29d259dbd5244e3e2727fcb`; entries byte-identical; verified 2026-12-06) |
| IRR sector mapping supplement (65 rows: 1 REL-1 Technology + 5 D2a–D2e approved + 4 D3 UNCLASSIFIED + 55 undecided null) | `evidence/integration/w12-governed-overlay-2026-12-06/w12_irr_sector_mapping_supplement_v1.json` | `e01f297433c7c740251a8a20bad0dc14ceeb0e366a8a330fb5cc8c155e714f76` (NEW at `88d0a2af…`; verified 2026-12-06) |
| Overlay manifest (v2) | `evidence/integration/w12-governed-overlay-2026-12-06/manifest.json` | `e6107b59c761b67bff145c1b15cb03b8ec0524aed85feb859ed3d94050868707` (re-issued at `88d0a2af…`; supersedes `95451d45867a1a74c22a474c7bd0caabbba099517b537c675e6d06902a0987ea`) |
| PA decisions supplement | `evidence/integration/w12-governed-overlay-2026-12-06/pa_decisions_w12_supplement.json` | `b4de7ca2824f954057d2bf556a4faa49cbbc41780b6318bb95653cb2abd55431` (verified 2026-12-06) |
| Classification remediation report | `docs/integration/W12-L1-L4-CLASSIFICATION-REMEDIATION-REPORT-2026-12-06.md` | published at the same commit (not hash-pinned in this IRR session) |
| CIN verification status report | `docs/integration/W12-CIN-VERIFICATION-STATUS-REPORT-2026-12-06.md` | published at the same commit (not hash-pinned in this IRR session) |

## 3. Authority boundaries (what this reference does and does not do)

- **Does:** records where the controlling record lives, which commit, which file, which digest — so IRR artifacts and reports can cite it without ambiguity.
- **Does not:** install, provision, or enable anything in IRR; flip any roster record out of `PROPOSED`/`PROPOSED_PENDING_OWNER_REVIEW`; authorise IPD master modification (IPD master D05/data fixes remain owned by IPD, under its own governance); relax installation gating. The IRR-side consumer remains blocked until (a) owner acceptance act and (b) the `provision-identity` preflight.
- The local bytes used for hash verification were fetched transiently and are **not** committed to this IRR repository. If byte-level re-verification is ever required, re-fetch from the IPD repository at the commit above; do not treat this file or any transferred copy as the controlling record.
- The overlay's `INFY` `irrSectorMapping` (`NOT_DECIDED_IN_GROUP1_ODR`, sector `null`) is recorded as such; it does **not** supersede IRR's preserved REL-1 sector for INFY (`Technology`), which the task owner instructed to keep verbatim.

## 4. Relationship to IRR artifacts

- `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` — consumed this overlay (2026-12-06 reconciliation; 62 rows corrected; INFY preserved; PROPOSED state unchanged). See that file's `ipdGovernedOverlay` block.
- `docs/integration/W12-ODR-GROUP1-IRR-COMPLETION-2026-12-06.md` — the IRR consumer-side completion report.

## 6. Addendum — IPD head re-pinned to `d3a4e200c7a42bd3b3aa6aa1fb133aff05788291` (W12 Order 7, 2026-12-06)

Same-day update. The controlling record remains `docs/integration/W12-ODR-GROUP1-2026-12-06.md` — its bytes are **unchanged** (`aced990c…`, RATIFIED — CONTROLLING RECORD). What changed is the consuming context: IPD later published Order 7 ("w12(order-7): reconcile 6 special issuers & enforce fail-closed supplement/treatment invariants"; parent `88d0a2af…`; branch `arena/27be6d6d-iips-production-market-data`; not merged to `main`). All six artifacts listed in §2 were re-downloaded at `d3a4e200…` and sha256-verified on 2026-12-06 — **byte-identical** (overlay `3621fead…`; manifest `e6107b59…`; issuer-key supplement `8546bd8f…`; odr3 supplement `c0c6607a…`; sector supplement `e01f2974…`; ODR `aced990c…`). IPD additionally published `docs/integration/W12-ORDER7-SPECIAL-ISSUER-AND-LISTING-RECONCILIATION-2026-12-06.md` (sha256 `b23c13659bf43ac5bb5cd31a9ececae47a0955993f99efd3f794c31e1cb280a9`) and fail-closed validation changes; no handoff was generated (Orders 8–13 remain).

Also incorporated IRR-side at the same date: the two IPD-flagged wording reversals are corrected (GRAUWEIL = `CIN_OWNER_SUPPLIED_2026-12-06`, ODR `D6b` / overlay status `VERIFIED_OWNER_SUPPLIED_AND_PRIMARY_FILING`; RATEGAIN = `CIN_OWNER_CONFIRMED_2026-12-06`, ODR `D6c` / overlay status `VERIFIED_OWNER_CONFIRMED_AND_PRIMARY_FILING`), and the ASKAUTOLTD broker lineage `brokerReportedSecurityId` is pinned to the canonical **`ISIN:INE491J01022:B`** grammar. CINs, issuerIds and statuses are unchanged; nothing in this reference is rewritten — §1–§4 remain the dated record of what was consumed when.

Authority boundaries of this reference are unchanged: it installs nothing, flips nothing, authorises nothing. Exact remaining Order 8 prerequisites: (1) owner acceptance act for the overlay-reconciled proposal; (2) three-file `IIPS_INVESTMENT_IDENTITY_V1` handoff from IPD Mapping-2 (with the `FULL_UNIVERSE` vs `PORTFOLIO_SUBSET` delivery-scope decision recorded) carrying the ASKAUTOLTD `seriesVariants: ["B"]` declaration; (3) `provision-identity --preflight` (no writes) and refusal-list review; (4) separate explicit `--execute` authorization, install, `--verify-only --probe`; (5) post-install re-verification of the W15 ASKAUTOLTD row (and the 65-row probe); (6) IPD-owned D05 master corrections (INFY CIN, RATEGAIN CIN, GRAUWEIL marker) still open; (7) symbol-path permissive-fallback owner decision; (8) governed sector ratification for the 55 null rows; (9) frontend verification. The W20 gate remains blocked; the owner acceptance act remains the only authority for status flips.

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
