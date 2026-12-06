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
