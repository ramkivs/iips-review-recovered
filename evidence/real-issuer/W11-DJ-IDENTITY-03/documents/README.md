# `documents/` — empty by design

Nothing has been captured yet. **This directory must contain no placeholder, no sample PDF and no abridged copy
of a source.** A file here is a claim that these are the bytes a source published; until a person actually
downloads one, there is nothing to put here and an empty directory is the truthful artifact.

The four files that will appear here, and what each would corroborate:

| Target filename | Source | Would establish |
| :--- | :--- | :--- |
| `Bloomberg-LEI-33580076CH5SBY5HWA22.pdf` | Bloomberg LEI Registry page | LEI ↔ legal name, from a registrar-facing view |
| `IHCL-Application-Form.pdf` | `investor.ihcltata.com/files/Application_Form.pdf` | LEI ↔ CIN co-printed by the issuer |
| `IHCL-BRSR-FY2025-26.pdf` | `ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf` | LEI ↔ CIN co-printed by the issuer |
| `SEC-primary_doc-1100663.xml` | `sec.gov/Archives/edgar/data/1100663/…/primary_doc.xml` | independent registry corroboration |

## Rules the intake will enforce on whatever lands here

- **Original bytes only.** `%PDF-` for a PDF, a well-formed XML document for the SEC file. A print-to-PDF of a
  web page, a screenshot or a text extraction is refused (`SOURCE_BYTES_NOT_PRIMARY`) — hashing a derivative
  proves nothing about the document it came from.
- **At least 2,048 bytes.** Below that it is an error page and is refused (`DOCUMENT_TOO_SMALL`).
- **The hash is re-derived on every run.** A mistyped digest is a refusal, not a correction.
- **`https` URLs only, and retrieval must fall after publication.**
- **A `THIRD_PARTY_MIRROR` needs a Gate Owner attestation.** Bloomberg and SEC are mirrors in this schema's
  terms: a hash proves the file did not change, not that the issuer published it.

## Why the BRSR matters more than it looks

The 348-page annual report already in the repository was checked exhaustively for the LEI `33580076CH5SBY5HWA22`
and **it does not appear anywhere in it**. The BRSR is the IHCL document most likely to print its LEI alongside
its CIN. If it does, the LEI goes from "operator-supplied and well-formed" to "printed by the issuer", which is
the difference W11-DJ-IDENTITY-02 could not close.
