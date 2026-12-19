# IID Stage 6 S6-3 — Marico/KEC v1 Mint and NP-04 Reconciliation Receipt

- **Evidence source:** operator-supplied Windows outputs for Steps 1–6 and the subsequent inventory/ledger comparison reports. Arena did not access the Windows host, H: drive, or SQLite database directly.
- **S6-3 operation directory:** `C:\iips-backup\S6-3-20261218T164607040Z`
- **Baseline inventory:** `C:\iips-backup\NP04-20261115T200134629Z\inventory-after-mint.json`
- **Post inventory:** `C:\iips-backup\S6-3-20261218T164607040Z\inventory-after-s6-3.json`
- **Scope:** the two elected NP-04 assessment mints only—Marico and KEC International. Infosys v1 was already present and was not repeated.

## Input and preflight evidence

The operator reported that the admitted S4-R3 dataset verifier passed **31/31 checks**, including the expected issuer/sector/period coverage, file and provenance digest checks, zero ingestion issues, and its read-only attestation. The dataset was `OPERATOR_SUPPLIED`, with digest `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b`, data as-of `2026-09-30`, and known-as-of `2026-11-14T00:00:00.000Z`. Rights remain `OPERATOR_ASSERTED`; the verifier does not independently establish third-party terms.

The operator reported that the existing Infosys-v1 guard completed without a shown error and that both Marico and KEC dry-runs wrote nothing. No S4-R6 data or isolated KEC replay was substituted. The two mint summaries reported `CREATED`, `wrote: true`, and v1 for the expected scopes:

| Issuer | Scope | Report ID / chain root | Payload digest | Input digest | Step 06 payload read-back |
|---|---|---|---|---|---|
| Marico | `IN:CIN:L15140MH1988PLC049208` | `b1f22e2d-2d25-435b-91e0-e29abaab5ac4` | `461c908f8ba43612d683db7bc3b77d526d081745aae980c2d6799162ae55cdfa` | `sha256:235e0f6b7e56930bf57304c42b3b57146ae0d58644874bfe6dc0cfa86727b251` | **73,976 bytes**; stored and recomputed payload digests matched |
| KEC International | `IN:CIN:L45200MH2005PLC152061` | `30360009-501f-403e-80de-890dd8a3f5dd` | `0a2cf81c46f0812720ab52ca1d681634207c7b214eb1c2b90f0d1da70346f887` | `sha256:9511ac336cea2c3576c6ac1394c6d4ab7a5645360a20b4eea84d3b9f60d45224` | **67,557 bytes**; stored and recomputed payload digests matched |

Both reported one-version chains used the S4-R3 dataset digest above. Assessment adequacy was `SUFFICIENT`; quality remained `MATERIAL_CONCERNS` (Marico confidence `0.3306`, one withheld method; KEC confidence `0.3199`, two withheld methods). Inputs, model, policy, and assumptions were not changed to pursue a different verdict.

**Step distinction:** the repeated Marico payload output belongs to Step 06 and is payload read-back evidence. It is not the separate aggregate NP-04 inventory comparison below.

## Artifact-row and chain endpoint reconciliation

The operator reported running a read-only comparison between the November 15 post-Infosys inventory and the post-S6-3 inventory. Its output was `inventory-reconciliation-from-20261115.json` in the S6-3 operation directory:

- Result: **PASS**, `failures: []`.
- Artifact rows: **3 → 6**; all **3/3** baseline rows were preserved; **0** changed or missing.
- Added artifact rows: **3**; chain count: **3 → 6**.
- Added report IDs were exactly:
  - `58f669f8-6027-43ec-89f8-2aa6ce8994b7` — the documented intervening S6-1 holding-disposition v1;
  - `b1f22e2d-2d25-435b-91e0-e29abaab5ac4` — Marico v1;
  - `30360009-501f-403e-80de-890dd8a3f5dd` — KEC v1.

Thus the endpoint inventory accounts for the two S6-3 rows plus the known intervening S6-1 row, with no other reported additions. The S6-1b identical repeat was documented as a no-write.

## Migration-ledger endpoint comparison

The operator reported running a separate comparison over the ledger arrays captured in those inventory JSONs. Its output was `migration-ledger-reconciliation-from-20261115.json` in the S6-3 operation directory:

- Result: **PASS**; `baselineMatchesExpectedLedger: true`, `postMatchesExpectedLedger: true`, `ledgerUnchanged: true`, `failures: []`.
- Both endpoints contained the expected `schema_migrations` row: ordinal `1`, name `governed_persistence_baseline`, checksum `8e75ad78537530dd5a1fa9a8edd25a7fde29db528082825b9690417def8d3a7f`.
- Canonicalized ledger-array SHA-256 at both endpoints: `50631995ed5d9281ac12d48a247dc2b68a26d17470cbed8b0aae677849899fc2`.
- Inventory JSON SHA-256 values recorded by that comparison: baseline `ff60974ca7ef7166ea93ed0bf03efee304e35c48a108095e966cb84c562ef4bb`; post `16ae66e127344fe303378a8d29dfccceee190add17ae3e2bea9794739f7bded0`.

These are comparisons of ledger data captured in the inventory JSONs, not hashes of the SQLite database files. The comparison script read the JSON snapshots and wrote a report; no database was opened by that comparison step.

## Disposition and limitations

**Operator-reported status:** the Marico and KEC v1 mints and separate Step 06 chain/payload read-backs succeeded. The historical artifact-row/chain reconciliation and migration-ledger endpoint comparison both returned **PASS**.

The baseline is the **November 15 post-Infosys checkpoint**, not an immediate pre-S6-3 snapshot. Accordingly, this is an endpoint reconciliation from that checkpoint to the post-S6-3 inventory—not a strict same-window pre-/post-S6-3 comparison. The `preservedBaselineRows` result directly covers the three rows present at the November checkpoint; the known S6-1 intervening write is identified separately. Do not omit this limitation or claim a contemporaneous pre-mint snapshot existed. The overall Stage 6 program remains open beyond this scoped evidence.
