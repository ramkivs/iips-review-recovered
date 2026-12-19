# IID Stage 6 S6-3 — Personal Windows Runtime Execution Receipt

- **Operator-reported execution date:** 2026-12-18
- **Related plan:** `docs/integration/IID-STAGE6-S6-3-H-RUNTIME-DEPLOYMENT-PLAN-2026-12-14.md`
- **Windows checkout / serving tree reported:** `C:\tmp\iips-review-recovered`
- **Runtime data root:** `H:\IIPS\runtime\iips-data`
- **Scope:** one user's personal, single-laptop, non-production deployment; no distribution.
- **Evidence source:** command outputs supplied by the operator in this conversation. Arena did not access the Windows host or H: directly.

## Outcome

**The personal H: dataset-and-identity deployment completed and passed the reported product verification gates.** The app listener was identified with the expected raw serving-tree and data-root values. The process-only diagnostic's derived `servingTreeStatus` is a false negative described below; it does not change the raw values recorded by that diagnostic.

This receipt records the **personal runtime deployment**, not the separate IID Stage 6 roadmap milestone “S6-3 Marico / KEC v1 mints.” No issuer assessment mint, persisted assessment, portfolio-store read, or production admission is claimed. The Stage 6 roadmap remains open unless and until its separate S6-3 acceptance criteria are met.

## Operator-reported verification results

| Gate | Result | Recorded evidence |
|---|---|---|
| S4-R3 dataset installation to H: | **PASS — 14 passed / 0 failed** | Installer reported the candidate installed and verified at expected digest `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b`. |
| Installed H: dataset verifier | **PASS — 31 passed / 0 failed; exit 0** | `verify-installed-dataset`; expected dataset version matched; 8/8 declared content-file digests recomputed; content digest verified; exact file-set, issuer/sector/period/input counts and provenance checks passed; read-only attestation reported no H: changes. `asOf` was `2026-12-18`. |
| Identity publication to H: | **PUBLISHED — 54 passed / 0 failed / 154 informational; provisioner exit 0** | Target `H:\IIPS\runtime\iips-data\investment\identity`; publication reported `published=true`, `rolledBack=false`. The sidecar-aware wrapper's checks passed. Candidate counts were 67 issuers / 67 securities / 69 listings / 0 corporate actions. |
| Identity read-only verification | **VERIFY-PASS — 28 passed / 0 failed / 147 informational; exit 0** | Candidate pins matched; the published set loaded; 136/136 declared identifiers resolved, with zero unresolved identifiers and zero issuer-key conflicts. The run reported `READ_ONLY` and no publication. |
| Process-only service-root diagnostic | **Raw runbook values match; helper classification caveat below** | Listener `node.exe`, PID `21616`, port `8787`; raw `servingTree` `C:\tmp\iips-review-recovered`; process current directory `C:\tmp\iips-review-recovered\frontend\`; `IIPS_DATA_DIR` present and `resolvedDataRoot` both `H:\IIPS\runtime\iips-data`; `networkRequests=0`. |

## Diagnostic classification caveat

The process-only diagnostic additionally reported `servingTreeStatus=DIFFERENT_CHECKOUT_PATH` and `serviceRootStatus=PROCESS_CONTEXT_READ_BUT_SERVING_CODE_UNVERIFIED`. The **raw** `servingTree` and `resolvedDataRoot` above match the runbook's required values. The bundled diagnostic derives its comparison root from two parent directories above its own `$PSScriptRoot`; because it is run from the bundle's `personal-windows` directory, that comparison root is not the repository checkout. Treat those two derived status fields as a diagnostic false negative, not as proof that the listener used a different checkout. The discrepancy was not corrected or independently re-tested in this receipt.

The diagnostic was process-metadata-only: it made no HTTP/API requests, read no dataset or identity files, and accessed no portfolio store. Thus this receipt does not claim an HTTP-route health test or any holdings inspection. The product verifiers above are the evidence for the on-disk dataset and identity state.

## Disposition

For the personal non-production Windows install plan, the installation and verification sequence is **complete**. No further installer or identity-publication execution is indicated. The existing runbook's process-context criteria are met by the reported raw values; retain the diagnostic caveat above in any later status summary.
