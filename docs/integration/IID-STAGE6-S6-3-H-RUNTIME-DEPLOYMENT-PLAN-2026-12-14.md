# S6-3 personal Windows install plan — reviewed identity and S4-R3 dataset

- **Plan date:** 2026-12-14 (UTC)
- **Use:** one user's personal, single-laptop, non-production application; no distribution.
- **Approval scope:** the user explicitly confirmed that no separate approval or authorization is required for this local personal use. This plan does not impose one.
- **Windows checkout / serving tree reported:** `C:\tmp\iips-review-recovered`
- **Runtime data root reported:** `H:\IIPS\runtime\iips-data`
- **Separate S4-R3 dataset candidate reported:** `C:\iips-candidates\S4-R3-preflight-7ef0f10`
- **Identity handoff:** `outputs/iid-s6-3-broad-preserving-composite.zip`
- **ZIP SHA-256:** `2309d8a7b847d5b310375e78ec61ed91f2bd7c1ab3d538137164cb770094bce4` (18 entries; also in `.zip.sha256`; archive integrity and byte-for-byte workspace contents verified). The package includes the Stage 2 sidecar-preservation guard and synchronized personal Windows wrapper/runbook.
- **Windows steps:** `outputs/iid-s6-3-broad-preserving-composite/PERSONAL-WINDOWS-APPLY.md`
- **Execution receipt:** `docs/integration/IID-STAGE6-S6-3-PERSONAL-WINDOWS-EXECUTION-RECEIPT-2026-12-18.md`

> **Execution status (operator-reported 2026-12-18): COMPLETE for the personal H: runtime deployment.** The dataset and identity publication/verification outputs passed, and the process-only diagnostic reported the expected raw serving-tree/data-root values with `networkRequests=0`. See the execution receipt for counts, scope, and the diagnostic's false-negative derived status fields. The plan-time state and pending-step list below are historical; do not repeat completed installations.
>
> This is a personal local workflow, not a production or application-distribution deployment. It does not close the separate Stage 6 S6-3 “Marico / KEC v1 mints” milestone.

## Candidate preparation (pre-execution)

The broad-preserving identity candidate is built and validated offline. It is the selected scope; do **not** substitute the old narrow 3/3/5 candidate.

- Baseline preserved unchanged: **65 issuers / 65 securities / 66 listings / 0 corporate actions**.
- Additions: Marico and KEC, contributing **2 issuers / 2 securities / 3 listings**.
- Candidate: **67 issuers / 67 securities / 69 listings / 0 corporate actions**. The baseline Infosys NSE row is retained; the separate Infosys source and its BSE listing are excluded.
- Candidate declared-identifier self-probe: **136/136 resolved**, 0 unresolved, no issuer-key conflicts. This is an internal resolver consistency check, not a holdings read or external listing verification.
- Exact output pins and normalized loader pins are in the candidate manifest and handoff README.
- The product provisioner replayed the three packaged source sets to an isolated `/tmp` data root and returned PASS; a separate verify-only replay also passed. The isolated target was not H:.
- The baseline source triple also replayed to an isolated `/tmp` root at `asOf=2026-12-18`: **65/65/66/0**, 131/131 resolved, no issuer-key conflicts.
- The Windows Stage 2 wrapper supports explicit expected counts and raw SHA-256 pins, and now blocks unknown target entries or a partial current-listing sidecar pair. Its source-contract tests passed **39/39**. The bundled Pester suite and Windows execution have not been run in this Linux workspace.
- Latest preservation-update validation: `npm run test:iid` **2,557 passed, 0 failed, 1 skipped** and `npm run typecheck` passed. Earlier `npm test` result **961/961** was not rerun for this update.

The candidate's empty corporate-action table means no source declared an action; it does not mean actions were independently checked.

## Pre-execution Windows observations and boundaries (historical)

A user-supplied process-only report stamped `2026-12-18T08:17:06.0087698Z` reports PID 19288 (`node.exe`) listening on port 8787, serving tree `C:\tmp\iips-review-recovered`, and `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data`, with `networkRequests=0`. It attributes that captured listener's root from process context only. It did not inspect H: dataset or identity files, the portfolio store, or any HTTP/API route. The timestamp is recorded as supplied; no host-clock confirmation is a prerequisite. PID 19288 is historical and must not be used as a stop command.

An earlier Windows report said H: identity was the **65/65/66/0** baseline and `H:\IIPS\runtime\iips-data\investment\dataset\manifest.json` was absent. The newer process-only report did not recheck those files. Recheck the H: identity and dataset on Windows before writing. The S4-R3 dataset candidate is separate from the identity ZIP and is not present in this Linux workspace.

The user previously reported an older combined service diagnostic that made HTTP GETs to coverage routes. **Do not rerun that combined diagnostic.** The ZIP includes the process-only diagnostic to use after a restart; it makes no network calls and still verifies process context only. The Windows runbook uses product CLIs to verify only the target identity/dataset files; it does not call coverage or holdings routes and does not read the portfolio database.

The owner-local `current-listing-evidence.json` remains outside the identity candidate. Its referenced 304-byte owner-copied excerpt was supplied and its SHA-256 matches the digest in the evidence JSON, but the excerpt says it is not a direct exchange download and its original retrieval time is unknown; the match establishes byte identity, not independent NSE authenticity. The evidence claims effective 2026-12-17, after the candidate's `asOf=2026-12-14`, so they remain excluded from the candidate. The Windows wrapper and runbook preserve the complete marker/JSON pair byte-for-byte when present, without validating the claim or extending `validUntil`.

## Execution status

The Windows runbook sequence has been completed on the personal host, according to the operator-supplied outputs recorded in the [execution receipt](IID-STAGE6-S6-3-PERSONAL-WINDOWS-EXECUTION-RECEIPT-2026-12-18.md). The H: dataset and identity are installed and passed their product verifiers; the local listener reports the expected raw serving tree and H: data root. No further install or publication execution is indicated.

The process-only diagnostic's `servingTreeStatus` / `serviceRootStatus` derived fields remain a documented false negative because its bundled-script-relative expected-root calculation is wrong for this layout. The raw process values match the runbook. No HTTP/API health test or portfolio-store access is claimed. The Windows host remains outside this Linux workspace; all Windows evidence is operator-reported.
