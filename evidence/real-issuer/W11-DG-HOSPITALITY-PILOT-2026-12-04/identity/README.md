# W11-DG pilot — identity evidence

**Empty. No identity evidence was obtained.**

What belongs here, and nothing else:

- `identity.json` — the verified identity block: LEI, LEI source URL, legal name, CIN, sector, business model, the `docId` of the filing that names the entity, verifier name and date.
- The LEI record itself (GLEIF JSON) archived with its SHA-256, and the filing page that carries the registered office.

Neither could be obtained: `api.gleif.org`, `www.gleif.org` and `www.mca.gov.in` all refuse the connection from this environment
(see `docs/integration/artifacts/w11-dg-2026-12-04/source-reachability.json`). A ticker, a website or a memory is not identity evidence —
`IDENTITY_EVIDENCE_UNRESOLVED` in the pilot assessment.
