# W11-DG pilot — archived source documents

**Empty. No source document was obtained.**

Each file here must be accompanied by an entry in `documents/manifest.json`:

| Field | Rule |
| :--- | :--- |
| `docId` | Stable id, cited by the observation |
| `kind` | `ANNUAL_REPORT` / `RESULTS_RELEASE` / `INVESTOR_PRESENTATION` / `SEGMENT_NOTE` / `REGULATORY_FILING` |
| `fiscalYear` | `FY2025` or `FY2026` for the two annual reports |
| `provenanceClass` | `ISSUER_PRIMARY` or `REGULATOR_ARCHIVE`; a `THIRD_PARTY_MIRROR` needs a Gate Owner attestation |
| `sha256` | Hash of the archived bytes, re-checked on every run |

A hash proves the file did not change after download. It does **not** prove the issuer published it — which is why
`THIRD_PARTY_MIRROR` is refused without a chain-of-custody attestation from the Gate Owner.
