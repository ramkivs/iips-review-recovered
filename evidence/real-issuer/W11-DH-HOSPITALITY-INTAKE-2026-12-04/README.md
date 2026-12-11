# W11-DH — operator-supplied hospitality document intake

**Empty on purpose. No document has been supplied, so nothing here is evidence.**

This bundle is the offline door into the real-issuer pipeline. `W11-DG` established that no issuer or regulator
source answers from this environment, so acquisition depends on a person downloading a document themselves.
That path is governed here.

## Supplying a document

1. Save the **original bytes** — the PDF or XBRL exactly as published. A text extraction, a print-to-PDF of a
   web page or a screenshot is refused (`SOURCE_BYTES_NOT_PRIMARY`): hashing a derivative proves nothing about
   the document it came from.
2. Place it at `documents/<issuer-slug>-<kind>-<FY>.pdf`.
3. Compute its hash: `sha256sum documents/<file>`.
4. Add an entry to `intake-manifest.json` under `documents`, and fill the `issuer` block.

## What an entry must carry

| Field | Rule |
| :--- | :--- |
| `intakeId` | Stable id, cited by the observation. Unique within the manifest. |
| `kind` | `ANNUAL_REPORT` / `RESULTS_RELEASE` / `INVESTOR_PRESENTATION` / `SEGMENT_NOTE` / `REGULATORY_FILING` |
| `fiscalYear`, `periodStart`, `periodEnd` | A 12-month period; the `FY` label must agree with the year the period ends in |
| `archivePath` | Repository-relative, under `evidence/real-issuer/` |
| `declaredSha256`, `declaredBytes` | Re-derived from the file on every run |
| `provenance` | `ISSUER_PRIMARY` or `REGULATOR_ARCHIVE`; a `THIRD_PARTY_MIRROR` needs a Gate Owner attestation |
| `sourceUrl`, `publishedAt`, `retrievedAt` | `https` only; retrieval must fall after publication |
| `declaration` | Named person, role, date, method, and a statement of at least 40 characters saying what was retrieved, from where and when |

## What the declaration does and does not do

It is **accountability, not authentication**. It records who says these bytes are what the source published.
It does not make that true, and the pipeline does not treat it as though it did: the bytes are re-hashed on
every run, the period is re-derived, the chronology is checked, and a quick check of the source is always
worth more than a longer attestation.

## Verification

```text
cd iips-platform
npx tsx scripts/w11-dh-intake.ts    # validate, decide, publish the register
npx tsx scripts/w11-dh-verify.ts    # independent recomputation, no shared code
npx tsx scripts/w11-dh-check.ts     # the machine-checkable assertions
```
