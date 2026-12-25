# PR-3B — Fail-Closed Remediation Ledger: `Telecom`, `Energy`, & Annual `Banking` (`2026-12-25`)

Additive, SHA-256-pinned remediation ledger for the **three hard-gated sectors** stacked on **PR #930** (`arena/1ade3677-iips-review-recovered`, base `7541725f3751e124a8309dbb4ef8c9d4e63ae363`).

## Scope & Non-Mutation Guardrails

- **Additive ledger only:** no V5 candidate built, no edits to `IIPS_G3_DATABASE_PATH`, `authorizationRecords.ts`, prior O3 records, `PA-W11-VER-01`, active V5 baseline (`sha256:295ae099…`), `main`, raw PDFs/CSVs/ZIPs, or `intake-manifest.csv`.
- **PR #930 remains `OPEN` / unmerged.**

## Sector Gate Summary & Exit Criteria

| Sector | Current Gate | Key Blockers / Findings | Exit Criteria |
|---|---|---|---|
| **`Telecom`** (`IES-016`) | `GATED_FAIL_CLOSED` | `telecom-acceptance.test.ts` **exists on `main` and passes `26/26` (`7` suites)** — stale `0G/5A/3R` wording remains in `W10-TELECOM-ACCEPTANCE-SUITE-GAP-NOTE-2026-12-24.md` and `P3B-CUSTODY` addendum; `TL-005` (`51-A`, `>=5.5×`) opt-in `v2.0.0`/`v3.0.0` only (`v1.0.0` stays `CONFLICT`); `IDEA` requires all 4 W07 gross-debt components; zero-NA guard (no `NOT_APPLICABLE`); stale on-`main` `W11-EV-TELECOM-INTAKE/README.md` ("nothing downloaded"); `telecom-ev1-intake` is docs-only (`0` raw PDFs) | Reconcile stale gap-note/README docs; pin versioned `TL-005` config; verify `IDEA` FY23–FY26 W07 debt components; enforce zero-NA & V5 grammar check; cite `evidence/telecom-intake-raw` (`fb5afa5a066b`) |
| **`Energy`** | `GATED_FAIL_CLOSED` | `2` unhydrated LFS pointer stubs on `main` (`raw/67184500312.pdf`, `raw/NRG-L1-ONG-FY21.pdf`); `NRG-L1C-VOGL-FY26` `FAIL_CUSTODY_HOLD` (demerger `2026-05-01`, routed to HOEC reserves); `COALINDIA` `REFUSED_FAIL_CLOSED`; `RELIANCE` & `GAIL` `PENDING_PA_DECISION`; `4` zero-byte OCR `.txt` dupes (`e3b0c442…`); `liftingCost` missing ×6, `OIL-FY25` `reserveReplacement` `NOT_DISCLOSED_IN_VINTAGE`, `productionGrowth` `NOT_DISCLOSED` ×9 | Hydrate or formally retire the 2 LFS stubs (off-`main`); clear `VOGL`/HOEC & `COALINDIA`/`RELIANCE`/`GAIL` PA rulings; exclude zero-byte OCR blobs; retain `MISSING`/`NOT_DISCLOSED_IN_VINTAGE` without imputation |
| **`Banking` (Annual V5)** | `BLOCKED_PENDING_AUDITED_FY24_FY26_ANNUAL_REPORTS` | `43/43` blank `ContentChecked`; `5` missing optional `PressRelease` items (`SBIN` ×4, `HDFCBANK Q1FY27`); `HDFCBANK Q2FY27` CIN typo (`L66920…` vs canonical `L65920…`); `SBIN` statutory bank (no MCA CIN); `evidenceDiagnostics.ts` caps exceeded (`43 > 32`, `SBI_Q1FY27_Results.pdf` `10.26 MiB > 10 MiB`, `AUBANK` `43.43 MiB > 32 MiB`) | Audited `FY24–FY26` annual reports in verified custody; append-only `ContentChecked` attestation; keep `HDFCBANK` at `L65920MH1994PLC080618` and `SBIN` at `IN:EQISIN:INE062A01020`; explicit PA decision before any quarterly cap/policy change |

## Files & Digests

- `ledger.json` — machine-readable blockers, exact hashes/paths, required clearance evidence, and admission rules.
- `digests.json` — SHA-256 digests of `README.md` and `ledger.json`.
