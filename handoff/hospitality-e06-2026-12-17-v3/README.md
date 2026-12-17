# Hospitality `PA-W11-VER-01` Rev 5 — Verification Record v3 Evidence Bundle (`2026-12-17`)

> **Strict non-claim boundary.** This bundle documents the deterministic replay of unmodified `main@6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d` (PR `#846` merge commit) backing **Verification Record v3** (`docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v3.json`). `sector.hospitality` remains **`NOT VERIFIED`** (`registryEligible: false`, `certified: false`, `routingEligible: false`, `liveQualificationAllowed: false`). Non-structural Class C gaps (`V-08` `RD-01`, `V-09` `RD-02` `HM-010-fee-mix`, `V-10` `RD-04`) remain strictly unwaived. Prior bundles `handoff/hospitality-e06-2026-12-16/` (`5/5 OK`) and `handoff/hospitality-e06-2026-12-17/` (`4/4 OK`) remain untouched.

## Files in this directory

| File | Purpose |
| :--- | :--- |
| `README.md` | This index and scorecard summary. |
| `hospitality-verification-replay-2026-12-17-v3.json` | Verbatim JSON output of `npx tsx scripts/hospitality-verification-replay.ts` on unmodified `main@6e3b43bd` (`sha256`: `c6d27cd88aad934ebc953f0ce19ea5a531b7e0a9a3e1ada0c220f69b2be05a64`). |
| `VERIFICATION-TRANSCRIPT-2026-12-17-v3.txt` | Plain-text verification transcript covering the two-process `--determinism-only` replay (`f77657a1…` / `determinismDigest` `a0c0c300…`), W10/W11 gates, roster lint, and historical checksum checks. |
| `SHA256SUMS.txt` | Raw SHA-256 manifest covering this bundle plus `verification-record-hospitality-2026-12-17-v3.json` (`sha256sum -c`). |

## Record of record & provenance

- **Candidate SHA:** `6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d` (PR `#846` merge commit on `main`, `2026-12-17T05:57:19Z`).
- **Post-merge CI on `main@6e3b43bd`:**
  - `iips-platform` (`fetch-depth: 0`): run `49987835041` / job `154084048363` — **PASS** (2m51s).
  - `CAP-03 Revision 7 IRR-only static checks`: run `49987835112` / job `154084048660` — **PASS** (53s).
- **Verification Record v3 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v3.json` — canonical digest `cc199ded464c8bbd2488e7ce929cb13261620a45ed058df96d30c6c05f266aad` (raw SHA-256 `56a284557444ec95806fe1f897f5fee9e4e62f0fdc9277ede998cfc31fa36290`).
- **Superseded records (preserved byte-identical):** v2 `verification-record-hospitality-2026-12-17.json` (`864dcd87…`) and v1 `verification-record-hospitality-2026-12-16.json` (`712bf9bb…`).
- **Gate specification (Rev 5, digest unchanged):** `e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26`.

## Exit-criterion delta (v2 → v3)

| Criterion | v2 (`2026-12-17`, Rev 4, `ad6310dd`) | v3 (`2026-12-17`, Rev 5, `6e3b43bd`) | Reason for change |
| :-: | :--- | :--- | :--- |
| `V-12` | `PARTIAL / BLOCKED` | **`SATISFIED`** | Gate Rev 5 `RD-05` populated-cell paired bands (`66/66`: `53` equal, `13` strictly lower, `0` inflated; `12/12` throws recorded); `SM-14` fixed synthetic `HP-008` `73.05 → 73.0` (`0/12` real impact) |
| `V-09` | `PARTIAL / BLOCKED` | `PARTIAL / BLOCKED` | `RD-03` (`HM-008-gop`) resolved via Gate Rev 5; `RD-02` (`HM-010-fee-mix`, `7/12` `< 15%`) remains strictly unwaived |
| `V-08` | `PARTIAL / BLOCKED` | `PARTIAL / BLOCKED` | Unchanged — `RD-01` strictly unwaived (`5/7` rungs; missing `30`, `35`) |
| `V-10` | `INSUFFICIENT_DATA` | `INSUFFICIENT_DATA` | Unchanged — `RD-04` strictly unwaived (`0/12` real `PBT <= 0` / `NIL_BY_DISCLOSURE`; `SM-13` closed in `6e3b43bd`) |
| `V-01..V-07, V-11, V-13` | `SATISFIED` | **`SATISFIED`** | Re-verified on `main@6e3b43bd` (Manifest Rev 14, `25/25` pins, `EngineRegistry.ts` `756fb93c…`) |
| **Overall** | **`NOT VERIFIED`** (`9 / 3 / 1`) | **`NOT VERIFIED`** (`10 / 2 / 1`) | Blocked only by unwaived non-structural cohort/real-data gaps (`RD-01`, `RD-02`, `RD-04`) |
