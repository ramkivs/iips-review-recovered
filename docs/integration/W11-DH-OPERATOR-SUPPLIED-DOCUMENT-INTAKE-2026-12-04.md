# W11-DH — Operator-Supplied Primary Document Intake and the Offline Hospitality Evidence Pipeline

**Status: pipeline delivered, bundle empty. 0 documents received · 0 validated · 0 archived · 0 admitted · 0 observations. `W-R4` remains open and `PA-W11-VER-01` stays `NOT PASSED — GATE NOT ENTERED`.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DH` |
| Date | `2026-12-04` |
| Manifest | `evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/intake-manifest.json` — present, empty by design |
| Register | `docs/integration/artifacts/w11-dh-2026-12-04/intake-register.json` — digest `f77f7153c3fead285561cfe71653a774e4a5c02f10f8440e9ba7244bb36b581c` |
| Pilot result | `docs/integration/artifacts/w11-dh-2026-12-04/pilot-result.json` — digest `6c182304a263fce8521bc57ecbbfb14b439e2ee9910b87be536ad2df4bd2d7a2` |
| Enforced by | `scripts/w11-dh-check.ts`, `scripts/w11-dh-verify.ts`, `tests/regression/w11-dh-document-intake.test.ts` |
| Reproduce | `npx tsx scripts/w11-dh-intake.ts` → `npx tsx scripts/w11-dh-verify.ts` → `npx tsx scripts/w11-dh-check.ts` |

---

## 1. Why this exists

`W11-DG` measured the environment and found that **no identity source and no issuer-document source answers**: GLEIF, MCA, NSE, BSE, SEC and three investor-relations sites all refuse the connection, while npm and PyPI answer normally. Acquisition was therefore blocked on a **permission** — an egress allowlist entry — rather than on code, and a permission may never arrive.

There is a second door that needs no network at all: a named person downloads the document themselves and places it in the repository. That door has always been open and has always been **ungoverned**, which is exactly why `W11-DF` refused to take anything through it. An ungoverned file has no hash, no retrieval time, no source URL, no named owner and no way to tell a published annual report from a page someone saved in a hurry.

This work item builds the governance, not the acquisition. **It cannot by itself produce a single observation**, and this report does not pretend otherwise. What it can do is make the offline path as strict as the online one — and then report, honestly, that nobody has walked through it yet.

## 2. The intake manifest

One JSON file per bundle, schema `HOSP-DOC-INTAKE-V1`. It carries an issuer block and a list of documents; each document carries the fiscal period it covers, the URL it came from, when it was published and retrieved, the size and SHA-256 the operator declares, the provenance class, and the operator's attestation.

```jsonc
{
  "issuer": {
    "legalName": "…", "sector": "Hospitality", "businessModel": "OWNED",
    "lei": "…", "leiSourceUrl": "https://…", "leiVerifiedAt": "…", "leiVerifiedBy": "…",
    "identitySourceIntakeId": "AR-FY2025"
  },
  "documents": [{
    "intakeId": "AR-FY2025", "kind": "ANNUAL_REPORT",
    "fiscalYear": "FY2025", "periodStart": "2024-04-01", "periodEnd": "2025-03-31",
    "archivePath": "evidence/real-issuer/…/documents/…pdf",
    "declaredSha256": "…", "declaredBytes": 0,
    "provenance": "ISSUER_PRIMARY", "sourceBytesClass": "PRIMARY_BYTES",
    "sourceUrl": "https://…", "publishedAt": "…", "retrievedAt": "…",
    "declaration": { "declaredBy": "…", "declaredRole": "…", "declaredAt": "…",
                     "method": "MANUAL_DOWNLOAD", "statement": "…" }
  }]
}
```

The manifest is a **claim list**, and every claim in it is checked against something the machine can see: the bytes on disk, the calendar, the clock, the path prefix, the closed vocabularies. Nothing is taken on the operator's word except the things that only a person can know — who downloaded it, from which page, and when.

## 3. What an attestation is, and is not

**An operator declaration is accountability, not authentication.** It records that a named person states these bytes are what the source published. It does not make that true, and the pipeline never treats it as proof. That distinction drives the whole design:

- The **bytes are re-hashed on every run** — intake, then again at observation time by `validateObservation`, then a third time by the independent verifier. A file edited after acceptance is caught by the second pass, and the report names the second pass rather than the first.
- The **period is re-derived**, not read: twelve calendar months, inside the acquisition window, and the `FY` label must agree with the year the period ends in.
- The **chronology must be possible**: publication after the period ends, retrieval after publication, declaration after retrieval. A record whose timestamps cannot all be true is refused, and the refusal names which inequality failed.
- **Derivative bytes are refused outright** (`SOURCE_BYTES_NOT_PRIMARY`). `evidence/real-issuer/L038-DELTA-2026-11-17/source/` holds 52 page extracts from a consumer issuer's filings — genuinely useful for reading, and inadmissible here, because hashing a text extraction proves nothing about the PDF it came from. A screenshot is worse: it proves nothing about anything.
- **A third-party mirror is refused** without a Gate Owner chain-of-custody attestation, on the same reasoning as `W11-DG`: a hash proves the file did not change after download, not that the issuer published it.

The consequence is that a careless operator cannot make a document admissible by asserting harder. A careful one still cannot — but at least the record shows exactly what was asserted, by whom, and what was independently confirmed.

## 4. The rules, in the order they fire

Shape first, so a typo never reads as a hash failure:

| # | Rule | Refusal code |
| :--- | :--- | :--- |
| 1 | Stable unique id, known document kind, title, publisher | `DOCUMENT_ID_MISSING` · `DOCUMENT_ID_DUPLICATE` · `DOCUMENT_KIND_UNKNOWN` · `TITLE_MISSING` · `PUBLISHER_MISSING` |
| 2 | `https` source URL, publication and retrieval dates, fetch after publication | `SOURCE_URL_NOT_HTTPS` · `PUBLISHED_AT_MALFORMED` · `RETRIEVAL_PRECEDES_PUBLICATION` · `PUBLISHED_BEFORE_PERIOD_END` |
| 3 | Named declaration, role, date, a statement of at least 40 characters, declared after retrieval | `DECLARATION_MISSING` · `DECLARATION_NOT_ATTRIBUTED` · `DECLARATION_STATEMENT_INSUFFICIENT` · `DECLARATION_PREDATES_RETRIEVAL` |
| 4 | Admissible provenance; mirrors need the Gate Owner; primary bytes only | `PROVENANCE_UNKNOWN` · `MIRROR_NOT_ATTESTED` · `SOURCE_BYTES_NOT_PRIMARY` |
| 5 | Twelve-month period inside the window, label agreeing with the period end | `FISCAL_PERIOD_NOT_TWELVE_MONTHS` · `FISCAL_PERIOD_OUT_OF_WINDOW` · `FISCAL_YEAR_LABEL_MISMATCH` |
| 6 | Path relative, no traversal, inside `evidence/real-issuer/` | `ARCHIVE_PATH_INVALID` · `ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT` |
| 7 | File exists, is above the placeholder floor, matches the declared size and hash, is not a duplicate | `ARCHIVE_FILE_ABSENT` · `DOCUMENT_TOO_SMALL` · `DECLARED_BYTES_MISMATCH` · `DECLARED_HASH_MALFORMED` · `DECLARED_HASH_MISMATCH` · `DOCUMENT_DUPLICATE_CONTENT` |

The issuer block is validated separately and just as strictly: a name and a ticker are not an identifier (`LEI_NOT_RECORDED`), an identifier with no source cannot be re-checked (`LEI_SOURCE_MISSING`), a document that was itself refused cannot carry an identity (`IDENTITY_DOCUMENT_UNRESOLVED`), and identity must rest on an annual report or a regulatory filing — never a slide deck.

Forty closed codes, no free-text veto and no free-text approval. Thirty-nine of them subtract. That is the point.

## 5. Integration with the pipeline that already exists

The intake does not fork the observation pipeline; it feeds it:

- An accepted entry becomes a **`SourceDocument`** — the exact structure `W11-DF`'s observation record cites, with the hash `validateObservation` will re-check.
- `reverifyAccepted` re-hashes after acceptance, so a file edited between intake and observation is caught rather than silently scoring.
- **Period arithmetic is the same arithmetic**: `monthsBetween` from `hospitalityObservation.ts` and the same `DEFAULT_WINDOW`, so a period cannot be acceptable to intake and unacceptable to the observation validator.
- Accepted documents convert to the **`W11-DG` pilot bundle** (`PilotDocument`), with provenance and declaration carried across. That is the bridge that matters: the pilot's oldest rule was *identity must rest on a document in the bundle*, and until now there was no way to put one there without network access.
- `extractionRequirements` names, for each of the nine engine inputs, which document kinds would make extraction possible. It reports what is **possible**, never a value — after an annual report is accepted, occupancy becomes extractable and still does not exist as a number until someone reads a page, cites a locator and records it.

## 6. Result

| Measured | Value |
| :--- | :--- |
| Documents received | **0** |
| Documents validated | **0** |
| Documents archived | **0** (0 bytes) |
| Documents admitted | **0** |
| Issuer declared | **none** |
| Issuer coverage | **0 of 12** — one candidate slot exists, nothing in it |
| Fiscal-year coverage | **0 of 2** (`FY2025`, `FY2026` both missing) |
| Band-family coverage from real data | **0 of 8** |
| Admissible observations | **0** |
| Independent audit | **not performable** — no record to sample, `auditAgreementPercent: null` |
| Intake status | `EMPTY` |
| Pilot status | `NO_DOCUMENT_SUPPLIED` |

**No fixture was used as evidence.** The regression suite builds in-memory buffers to prove the door opens and 14 wrong doors stay shut; two tests assert those buffers never appear in the published register, and the checker re-derives the emptiness from the bundle rather than trusting the artifact. The distinction between *"the mechanism accepts a well-formed entry"* and *"a document exists"* is the entire difference between this tranche and a fabricated one.

## 7. Reproduction

`w11-dh-verify.ts` shares **no code** with `intake.ts` — its own canonical JSON, its own SHA-256, its own month arithmetic, its own decision rules. It reproduces the register digest, every per-document decision, the four counts and the pilot status from the manifest and the bytes, and exits non-zero on any disagreement. Re-running the validator would prove the validator is deterministic, which was never in doubt; the useful question is whether a second reader reaches the same verdict.

The register is **deterministic by construction** — no wall-clock timestamp enters its body — so its digest changes only when the evidence changes. That is the only conclusion a reproducibility check should be able to support.

## 8. Validation

`typecheck` clean · `npm test` **827 / 827** (+37) · `test:iid` **1850 / 1850** · `w11-dh-check` **PASS** · intake suite **37 / 37** · `w11-dh-verify` **PASS** · `w11-dg-check` **PASS** · `w11-df-check` **PASS** · `w11-de-check` **PASS** · `w11-dd-check` **PASS** · `w11-dc-check` **PASS** · identity coverage **46 / 46** (`tests/investment/{identity-coverage,identity-endpoint,coverage}`) · `np12-n4` **51 / 51** · `w10-reconciliation-check` **PASS** · `w11-da-b5-check` **PASS** · `lint:rosters` **PASS** · `git diff --check` clean.

## 9. Boundaries

No certification, no registry entry, no routing activation, no live qualification, no release. No engine, calibration, mapping or ratified score changed. No `G-3`. The gate's state of record was not touched: no role filled, no candidate frozen, no observation recorded. `W-R4` remains **open**, `E-06` remains unsatisfied, and the verdict remains **NOT READY FOR CERTIFICATION**.

PR **#699** remains **OPEN** and **unmerged**.

## 10. What would change the answer

One operator, one afternoon, no network policy:

1. Save the two annual reports and one results release for one hospitality issuer as the **original PDFs**.
2. Place them in `evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/documents/`.
3. Record each in `intake-manifest.json` with its URL, publication date, retrieval date, size, hash and a short attestation.
4. Run the three commands in the header.

The pipeline then accepts what it can defend, reports what it cannot, and hands the accepted documents to the pilot — which will still say `INCOMPLETE` until the nine inputs are read out of the pages and sealed into an observation. **Twelve issuers, two fiscal years, eight band families on both sides: that is the corpus `W-R4` asks for, and it is twelve times this job.**
