# Hospitality (`sector.hospitality` / `IES-010`) — Verification Record v4 Handoff (`2026-12-17`)

- **Gate:** `PA-W11-VER-01` Revision **6** (Path 1 bounded `RD-02` waiver; canonical digest `168a741b38dc10068314eb4c07839889a9e4f61e215a4cb6fd7688767317808a`)
- **Superseded Gate:** Revision 5 archived byte-for-byte at `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev5-e826bf06.json` (`e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26`)
- **Basis:** Acceptance Rev 9 (`737ae2a2…`) / `PA-W11-A13-V3-MANIFEST` Rev 14 (`ff818db0…`, `25/25` pins) / Ratified Score Ladder Rev 9 (`12b98fc7…`) — unchanged from Rev 5 / PR `#846`
- **Candidate SHA:** `289d7b19e90895a816a3ece372ae1b127efb0e47` (`main` after PR `#849` `d01ca54a` and PR `#850` `289d7b19`; `0` bytes changed in `iips-platform/src/`)
- **Frozen `E-06` Dataset (14 obs):** `docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json` (`datasetDigest` `9f219e065e45d2ca20945e473a26c074021fca096948c6d57f2a721db47d69c8`; prior 12-obs v1 archived at `e06-frozen-dataset-v1-9c8d3610.json`, `9c8d3610…`)
- **Verification Record v4:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v4.json` (canonical digest `8f98a77751aa7f9b8d0c89f77db5627bf9b4d234a3f537cc1f7c726deac55eb4`)
- **Verdict:** **`VERIFIED WITH LIMITATIONS`** (`registryEligible: true` for `W-R2` consideration only; carries `LIM-RD02-HM010`, bound `15.0` pts full-coverage `franchised`). **Not** certified, **not** registered, **not** routable (`EngineRegistry.ts` untouched at `756fb93c…`: `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`, `certified: false`).

## Files in this bundle

1. `README.md` — this summary.
2. `hospitality-verification-replay-2026-12-17-v4.json` — full read-only replay across all 14 frozen observations (`sha256` `897b4642c966d250259c6124fdb83ff043b1b5803930b1de99e61d03f04dfe94`).
3. `VERIFICATION-TRANSCRIPT-2026-12-17-v4.txt` — exact command & verification summary (including 2-process `--determinism-only` `fa190efc…`, `tsc`, test suites, W10/W11 scripts, protected-file hashes, and shallow-clone note).
4. `SHA256SUMS.txt` — SHA-256 checksums of the 3 files above plus `verification-record-hospitality-2026-12-17-v4.json`.
