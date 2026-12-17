# Consumer `PA-W11-VER-01` Rev 5 — Verification Record v1 Evidence Bundle (`2026-12-17`)

> **Strict non-claim boundary.** This bundle documents the deterministic replay of unmodified `main@6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d` (PR `#846` merge commit) backing **Consumer Verification Record v1** (`docs/integration/artifacts/w11-de-2026-12-04/verification-record-consumer-2026-12-17.json`). `sector.consumer` remains **`NOT VERIFIED`** (`registryEligible: false`, `certified: false`, `routingEligible: false`, `liveQualificationAllowed: false`). It cross-references and leaves untouched all PR `#843` (`af04e2c`) adjudication artifacts under `handoff/consumer-e06-2026-12-13/`.

## Files in this directory

| File | Purpose |
| :--- | :--- |
| `README.md` | This index and scorecard summary. |
| `consumer-verification-replay-2026-12-17.json` | Verbatim JSON output of `npx tsx scripts/consumer-verification-replay.ts` on unmodified `main@6e3b43bd` (`sha256`: `efae83e195f02f1597fa21430545c7dcbbb298e9857510bd19b02a7b86e611bb`). |
| `VERIFICATION-TRANSCRIPT-2026-12-17.txt` | Plain-text verification transcript covering the two-process `--determinism-only` replay (`63c9d3da…` / `determinismDigest` `c315859a…`), paired `v1.0.0` vs `v3.0.0` breakdown, and cross-check against PR `#843`'s `consumer-v12-shared-check.ts` (`fa64b457…`). |
| `SHA256SUMS.txt` | Raw SHA-256 manifest covering this bundle plus `verification-record-consumer-2026-12-17.json` (`sha256sum -c`). |

## Record of record & provenance

- **Candidate SHA:** `6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d` (PR `#846` merge commit on `main`, `2026-12-17T05:57:19Z`).
- **Post-merge CI on `main@6e3b43bd`:**
  - `iips-platform` (`fetch-depth: 0`): run `49987835041` / job `154084048363` — **PASS** (2m51s).
  - `CAP-03 Revision 7 IRR-only static checks`: run `49987835112` / job `154084048660` — **PASS** (53s).
- **Consumer Verification Record v1 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-consumer-2026-12-17.json` — canonical digest `9163f47953ac7ca1cf26689628f5171144ac2c74c8960091337ce10aa5200d83` (raw SHA-256 `a1178fefc605572a26fe0664707fa93d75e50df6e5fa76262ff112013b2f9206`).
- **Frozen dataset:** `docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json` (raw SHA-256 `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`, `candidateDigest` `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`).
- **External archived PDFs:** `30` PDFs on `origin/evidence/consumer-e06-2026-12-13` @ `b7359b0b09c171a611e42b9604bf33d41b7528a3` (not checked out locally; previously verified in PR `#843` `freeze-readonly` and `handoff/consumer-e06-2026-12-13/v13-verification/SHA256SUMS` `4cb9d8db…`).
- **Gate specification (Rev 5, digest unchanged):** `e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26`.

## Exit-criterion summary (VR v1)

| Criteria | Status | Key basis / open boundary |
| :--- | :--- | :--- |
| `V-01, V-02, V-03, V-04, V-05, V-06, V-07, V-11` (**8**) | **`SATISFIED`** | `14/14` exact match (sealed/replay/rational `r1h2e`), 2-proc byte-identical, `6/6` segments `ieee754Sum === 1` (`4/6` observed), `CM-R1`/`CM-R3` structural zero (`maxDelta=0`), `CM-R2` closed via `CM-009-valuation` (preserving PR `#843` scope notes) |
| `V-08` | `PARTIAL / BLOCKED` | `4/6` rungs emitted (`[40, 60, 75, 90]`); missing `30` (`Debt/EBITDA > 3.5×`) & `55` (`2.5× < Debt/EBITDA <= 3.5×`) |
| `V-09` | `PARTIAL / BLOCKED` | `3/7` multi-band; `4/7` single-sided (`CM-003`, `CM-006`, `CM-008`, `CM-009`); `3` issuer letters + `11` signing-date proxies; `53/248` (`21.37%`) leaf audit; `11` dataset qualifications |
| `V-12` | `PARTIAL / BLOCKED` | Conservatively held: `14/14` legacy `v1.0.0` throw (`10` `CM-006`, `4` `CM-002`); `38/38` retained-family cells equal; `4` `roic` (`2× 0`, `2× -15`); **`1` `peRatio` (`HINDUSTAN_UNILEVER:2025-03-31`, `51.835968×`): `+10` (`30 → 40`)** from PA-ratified `PA-W11-DK-01 D-4` (`CM-003` bottom rung `30` → `CM-009` bottom rung `40`) |
| `V-13` | `PARTIAL / BLOCKED` | Conservatively held (matching PR `#843`): `30` PDFs sit on external branch `origin/evidence/consumer-e06-2026-12-13` (not re-hashed locally here); clean candidate-era lockfile replay (`ec76ff69…`) remains partial |
| `V-10` (**1**) | `INSUFFICIENT_DATA` | `0/14` real `PBT <= 0` / NIL (PR `#843` Godrej FY24 extract `FIELD_OUT_OF_RANGE` is provisional, not primary-source verified; `SM-13` closed in `6e3b43bd`) |
| **Overall** | **`NOT VERIFIED`** (`8 / 4 / 1`) | Carries all `11` frozen dataset qualifications/limitations |
