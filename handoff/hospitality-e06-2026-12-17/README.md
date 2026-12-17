# Hospitality `PA-W11-VER-01` Rev 4 — Verification Record v2 (`SM-10`) Evidence Bundle (`2026-12-17`)

> **Strict non-claim boundary.** This bundle documents the deterministic replay of unmodified `main@ad6310dd76083edc9cb29c1104cbf971b4a5abee` (PR `#844` merge commit) backing **Verification Record v2** (`docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17.json`). `sector.hospitality` remains **`NOT VERIFIED`** (`registryEligible: false`, `certified: false`, `routingEligible: false`, `liveQualificationAllowed: false`). All Class C real-data/cohort gaps (`V-08`–`V-10`, `V-12` / `RD-01`–`RD-05`) remain strictly unwaived; `SM-14` (`HospitalityScoreEngineV3.ts:132`) and all 25 A13-pinned files remain byte-identical. `sector.consumer` remains `ENTERED` (`8/8`); `sector.healthcare` remains `NOT ENTERED` (`7/8`, blocking `E-06`).

## Files in this directory

| File | Purpose |
| :--- | :--- |
| `README.md` | This index and scorecard summary. |
| `hospitality-verification-replay-2026-12-17.json` | Verbatim JSON stdout of `npx tsx scripts/hospitality-verification-replay.ts` run on unmodified `main@ad6310dd` (`sha256`: `eae5bf9924d9826b076d00ff8ce7c1ba60390ff8e9be602bf96aa6740d63bb04`). |
| `VERIFICATION-TRANSCRIPT-2026-12-17.txt` | Plain-text verification transcript: two-process `--determinism-only` replay (`5b24d28a9db9637c7bfd6152e3cb661b9187d3f31de872a512092bd51709d01b`, `determinismDigest` `61fac188843bc5a7b43073a1e6770476ab1299930bda9cf16f3742de8fe9184f`), `HM-R2` sweep, W10/W11 gates, `tsc` baseline, roster lint, `EngineRegistry.ts` blob, and historical `2026-12-16` checksum verification. |
| `SHA256SUMS.txt` | Raw SHA-256 manifest covering this bundle plus `verification-record-hospitality-2026-12-17.json` (`sha256sum -c`). |

## Record of record & provenance

- **Candidate SHA:** `ad6310dd76083edc9cb29c1104cbf971b4a5abee` (PR `#844` merge commit on `main`, `2026-12-17T04:49:24Z`).
- **Post-merge CI on `main@ad6310dd`:**
  - `iips-platform` (`fetch-depth: 0`): run `49978707688` / job `154054327387` — **PASS** (2m42s).
  - `CAP-03 Revision 7 IRR-only static checks`: run `49978707585` / job `154054326613` — **PASS** (50s).
- **Verification Record v2 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17.json` — canonical digest `864dcd871e7bf1f65fe23b2dc771ecffdef38d79fbb47b640aa4474939129b9f` (raw SHA-256 `ae64b79955aa7ac5ab07741efa212648fb8bd7d0a244833212e7c5ff2f37d0bc`).
- **Verification Record v1 (superseded, preserved intact):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-16.json` — canonical digest `712bf9bb8e00b503fb3c3156ade0d858fa28cc1f70aea6478c6d7e052f5ff62e`.
- **Gate specification (Rev 4, unchanged):** `cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed`.
- **Historical `2026-12-16` bundle:** `handoff/hospitality-e06-2026-12-16/` (unchanged, `5/5 OK`).

## Exit-criterion delta (v1 → v2)

| Criterion | v1 (`2026-12-16`, Rev 3, `22ddf9a8`) | v2 (`2026-12-17`, Rev 4, `ad6310dd`) | Reason for change |
| :-: | :--- | :--- | :--- |
| `V-01` | `PARTIAL / BLOCKED` | **`SATISFIED`** | Clean post-merge `main` SHA (`ad6310dd`, `SM-10`) + archived two-process transcript |
| `V-05` | `PARTIAL / BLOCKED` | **`SATISFIED`** | `SM-01` (`V-05` D-2 alignment), `SM-02` (`EngineRegistry.ts` blob `8bdf67b7…`), `SM-15` (Rev 8 `3.1.0` path) |
| `V-11` | `PARTIAL / BLOCKED` | **`SATISFIED`** | `SM-09` (`HM-R2` & `V-11` aligned to `CM-R3` / `W11-DM`; `0.000` shift verified) |
| `V-13` | `PARTIAL / BLOCKED` | **`SATISFIED`** | PR `#842` Tier A, `SM-11` documented, archived transcripts, green full-history CI (`49978707688`, `49978707585`) |
| `V-02, V-03, V-04, V-06, V-07` | `SATISFIED` | **`SATISFIED`** | Unchanged |
| `V-08, V-09, V-12` | `PARTIAL / BLOCKED` | `PARTIAL / BLOCKED` | Unchanged — Class C (`RD-01`, `RD-02`, `RD-03`, `RD-05`) strictly unwaived |
| `V-10` | `INSUFFICIENT_DATA` | `INSUFFICIENT_DATA` | Unchanged — Class C (`RD-04`) strictly unwaived (`0/12` real `PBT <= 0` / `NIL_BY_DISCLOSURE`) |
| **Overall** | **`NOT VERIFIED`** (`5 / 7 / 1`) | **`NOT VERIFIED`** (`9 / 3 / 1`) | Remains blocked by Class C real-data/cohort gaps only |
