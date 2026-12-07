# W12 Order-8 identity handoff — IRR receipt (2026-12-07)

This directory is a **receipt**, not the handoff. It records that IRR has identified and verified the exact bytes of
the original W12 Order-8 / Mapping-2 three-file identity handoff of 2026-12-06, preserved in the IPD repository.
IRR did not copy the bundle into this repository and did not recreate it; the bundle lives in IPD, and this
receipt is the only artefact that lives here.

## What the handoff is

| | |
|---|---|
| Source repository | `ramkivs/iips-production-market-data` (IPD) |
| Source commit | **`d3ed592e4fc74a15e77275f5a1703bc90b754aee`** — `w12(order-8): add listing-variant supplement to Mapping-2 & publish 65-holding handoff` (2026-12-06T16:50:20Z, parent `d3a4e200c7a4…`) |
| Bundle path in IPD | `evidence/integration/w12-order8-identity-handoff-2026-12-06/` |
| How it reached IPD `main` | IPD PR #269 (head `arena/27be6d6d-iips-production-market-data` @ `a98d9df6…`) merged 2026-12-07T17:40:53Z as **`ade54a3e5fae883103362b3bbcd49df27a8b9610`**. The commit existed before the merge; the merge made it an ancestor of `main`. Read-only verification was performed at `d3ed592e…` and repeated at `main` — every digest below is byte-identical in both. |
| Mapping | `IPD-IRR-IDENTITY-EXPORT-MAPPING-2` |
| Delivery scope | **`PORTFOLIO_SUBSET`** — **65** active holdings (of 2,388 exportable in the master; 2 withheld for shared-issuer reasons, `JISLDVREQS` / `JISLJALEQS`) |
| Status | **`STAGED_FOR_IRR_PREFLIGHT_NOT_INSTALLED`** |
| Manifest | `IPD_W12_ORDER8_IDENTITY_HANDOFF_MANIFEST_V1`, generated 2026-12-06 — sha256 `e5c81b47079c203cbbd31c91d3f9479e4708c82980cb894dc500660d7d317c12` (4,493 bytes) |

## The three files

| File | SHA-256 | Bytes | Contents |
|---|---|---:|---|
| `identity/eligible-roster.json` | `2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b` | 38,407 | `IIPS_INVESTMENT_IDENTITY_V1`; 65 issuers / 65 securities |
| `identity/listing-map.json` | `5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2` | 35,896 | `IIPS_INVESTMENT_IDENTITY_V1`; 65 listings; 1 entry with `seriesVariants` (ASKAUTOLTD, broker lineage `ISIN:INE491J01022:B` in `sourceRef`) |
| `identity/corporate-actions.json` | `d6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd` | 70 | `IIPS_INVESTMENT_IDENTITY_V1`; zero corporate actions |

Supporting files, same commit: `provisioning-report.json` (sha256 `e01e963cb65c3ed7e7d47bb31a210538bb83e2c1972de9f1c3879bc3e9a069d0`,
10,598 bytes, schema `IPD_IRR_IDENTITY_SOURCE_EXPORT_V1`, `result: PASS`, 0 refusals, 0 incomplete, identity files
produced), `scope-65-isins.txt` (sha256 `0f9dd16cb545eba862b10dd7c9e28008b0d5e049664af7e7649f0e99411b80c1`, 845 bytes,
65 ISINs), and the IPD-side README (sha256 `57f5261290343ebeccbd7e5ae9e69f6247d73deff59795455e6c0b43c190c8fa`, 2,899 bytes).

The manifest's embedded IRR proposal reference (`arena/89059f91-iips-review-recovered`, commit
`639f4a4f593e371f1f77760f8e999e8918bd7532`, proposal SHA-256 `bb06eead04e2dcdd3e5f17951b54ce76054ccb4e0b38884a0915bc8ddc822d0e`,
0 core identity field diffs) was checked locally: the digest matches this repository's
`docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json`.

## How it was verified

Read-only, on 2026-12-07. The seven files were fetched at ref `d3ed592e…` via the GitHub contents API, their SHA-256
and sizes were recomputed locally and compared against the manifest's own `handoffFiles`, `provisioningReport` and
`scopeIsins` tables and against the README digest table — all match. Git blob SHAs were also compared against the
commit's file list. The same fetch was repeated at IPD `main` after PR #269 merged; every file is byte-identical.
Zero IPD writes were performed, and no host path (`C:\iips-data`) was touched.

## What this receipt does NOT mean

- **Receipt ≠ preflight.** `provision-identity --preflight` was **not** run, here or anywhere in this change. The
  IPD manifest itself records that IRR loader validation, preflight, `--execute`, installation, `--verify-only`,
  runtime probes and activation were **not** executed.
- **Receipt ≠ installation.** Nothing was installed into any data root; the three files are not present at any
  `<dataRoot>/investment/identity` as a result of this record.
- **Receipt ≠ runtime acceptance.** Acceptance is not rendered. The figures associated with the governed set
  (65 issuers / 65→66 listings after the ASK correction) remain operator-reported, not Arena-observed.
- **Receipt ≠ a vendored copy.** IRR does not carry the bundle; the boundary between the repositories is preserved.

Remaining W12 steps (unchanged and unauthorised by this record): owner decision on which set IRR's runtime reads
(`C:` 65 vs `H:` 2,388), an authorised `--preflight` of the real bundle under scratch `--data-root`, the rosterLabel
provenance question for the published set (the O4 item in the handoff-status record), and the owner's acceptance act
before any status flip.
