# W11-EF — External evidence archive: resolving the W11-EA §A7 conflict

**Work item:** W11-EF (consequence of W11-EA §A7)
**Date:** 2026-12-08
**Status:** Conflict 1 **RESOLVED by contract**. Conflict 2 **UNCHANGED — authority gap**. Pre-existing rule breach **found, quantified, recorded, not remediated** (PA decision, 2026-12-08).
**Authority:** standing W11-EA direction; no new authority assumed. Nothing here certifies, qualifies, registers or routes anything.

---

## 1. The two conflicts, restated separately

`W11-EA` §A7 and §A8 recorded two problems that are easy to conflate and must never be merged.

### Conflict 1 — the archive path (a *rule* conflict)

`intake.ts` hard-codes:

```ts
export const EVIDENCE_ROOT = 'evidence/real-issuer/' as const;
```

and refuses an archive path outside it (`ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT`). The hash is recomputed from the
archived bytes on every run; that recomputation is the entire integrity guarantee of `HOSP-DOC-INTAKE-V1`.

But `evidence/real-issuer/` is **not git-ignored** — `git check-ignore -v evidence/real-issuer/x.pdf` returns
nothing. So a filing placed there is committed. Two hard rules therefore collide:

| Rule | Source | Requirement |
|---|---|---|
| Governed evidence lives under `evidence/real-issuer/` | `intake.ts` L62 | archived bytes must be repository-relative |
| No source document may enter the repository | standing W11-EA direction | those bytes must never be committed |

Neither rule can be satisfied while bytes are in the tree. **That is Conflict 1, and it is a rule conflict, not a
missing capability.**

### Conflict 2 — the hospitality-only schema (an *authority* gap)

`DOCUMENT_INTAKE_SCHEMA = 'HOSP-DOC-INTAKE-V1'`; observations are `HOSP-OBS-V1` on hospitality `3.0.0`;
`sector !== 'Hospitality'` yields `SECTOR_NOT_HOSPITALITY` at `validation.ts` L84 and again at the issuer gate
L66. There is no Auto observation schema and no Auto `3.0.0` engine. That is **an absent decision, not a missing
integration**, and no archive contract can supply it.

**Status of Conflict 2: unchanged.** It requires a separate schema authority decision. It is not addressed here
and nothing in this tranche should be read as unblocking Auto intake.

---

## 2. What W11-EF implements

`iips-platform/src/qualification/observations/externalArchive.ts` (new, ~880 lines).

The design decision that makes the resolution work: **the identity of a document is its SHA-256, not its
location.** A path is a hint; the digest is the claim. Once that is true, the bytes do not need to be in the
repository for the record to be verifiable.

### 2.1 The root is external, configurable, and never recorded

- resolved from `IIPS_EVIDENCE_ARCHIVE_DIR` or an explicit argument — never hard-coded, never a personal
  Windows path;
- refused unless **absolute** (a relative root drifts with the working directory);
- refused if it resolves **inside the repository** — that is the exact hazard, so it is a rejection
  (`ARCHIVE_ROOT_INSIDE_REPOSITORY`), not a warning. `realpath` is used, so a symlink cannot smuggle it in;
- refused if missing, not a directory, or unresolvable — distinct codes, because "gone" and "not a directory"
  are different things to tell an operator.

### 2.2 References are marked, so the two worlds cannot be confused

An external document is addressed as `external:<path-relative-to-root>`. The prefix is load-bearing: without it
`external:../../etc/passwd` and `evidence/real-issuer/x.pdf` would be two spellings of one field and no reader
could tell which rule applied.

Refused: missing prefix · empty · absolute path · Windows drive letter · backslash · `..` traversal · anything
resolving back inside the repository (including via a symlink).

### 2.3 Integrity: the digest is recomputed from real bytes, every time

`verifyExternalArchiveDocument` hashes the file it actually read and compares. It refuses:

| Condition | Code |
|---|---|
| file absent | `SOURCE_FILE_ABSENT` |
| path is a directory / not a regular file | `SOURCE_FILE_NOT_REGULAR` |
| unreadable | `SOURCE_FILE_UNREADABLE` |
| digest differs from the record | `DIGEST_MISMATCH` |
| byte count differs | `SOURCE_FILE_RESIZED` |
| below the 2048-byte floor | `SOURCE_TOO_SMALL` |
| malformed digest | `DIGEST_MALFORMED` |

`reverifyExternalArchive` re-runs the check on every later use, so a file replaced between two runs is caught by
the run that would otherwise have relied on it. This is what makes an external record **durable** rather than a
snapshot of a claim.

### 2.4 Rights: an assertion is accountability, never verification

`evaluateArchiveRights` is a second implementation of the same rule as `assertSourceRights`, applied here so an
external record cannot sidestep it by carrying its own copy of the logic.

- `OPERATOR_ASSERTED` is the only passing state, and only with a non-empty `basis`;
- `UNKNOWN`, an absent declaration, and a `SYNTHETIC` declaration on a real filing all fail closed;
- `independentSourceRightsVerification` is the **literal type** `'NOT_CLAIMED'` and `redistribution` is the
  literal `'NOT_AUTHORISED'`. There is nowhere to write a claim of either, so no record can make one — the same
  device `AuthorizationReference` uses;
- the acquisition vocabulary is closed and has **no automated member**: `MANUAL_PERSONAL_LOCAL`,
  `OPERATOR_SUPPLIED_FILE`, `SYNTHETIC_GENERATION`, `UNKNOWN`. A caller passing `AUTOMATED_RETRIEVAL` or
  `SCRIPTED_SCRAPE` gets `RIGHTS_ACQUISITION_METHOD_INVALID`.

There is deliberately **no acquisition function in the module.** Nothing retrieves, downloads, schedules or
scripts a source. It describes what an operator already saved by hand.

### 2.5 Fidelity and provenance

Only `BYTE_IDENTICAL` may be cited (`FIDELITY_NOT_BYTE_IDENTICAL` otherwise): hashing a derivative proves nothing
about the document it was made from. `THIRD_PARTY_MIRROR` requires a Gate Owner chain-of-custody attestation
(`MIRROR_NOT_ATTESTED` otherwise) — a hash proves the file did not change, not that the issuer published it.

### 2.6 The committed register cannot carry a document

`ExternalArchiveRegister` has no field for bytes, base64, text or a body; the type makes it impossible. It records:

- `rootConfigured` (boolean) and `rootSource` (`'ARGUMENT' | 'ENVIRONMENT'`) — a reader learns the root *was*
  supplied at run time without learning *where* it is;
- `documentsOutsideRepository: true` — an invariant of the contract, restated in the artifact;
- `rightsPolicy` with `NOT_CLAIMED`, `NOT_AUTHORISED`, `unknownRightsFailClosed: true`,
  `automatedRetrievalSupported: false`.

Verified by test: the serialised register does not contain the root, its parent, the `%%EOF` marker, or any
base64 prefix of the payload.

---

## 3. The finding: the rule was already broken, 40 times

Building the leak guard surfaced a breach that predates this tranche. It must be stated plainly.

`assertNoSourceDocumentsCommitted` refused the run. It was right to. A sweep of `git ls-files` found
**60 binary documents committed under `evidence/`**, of which **40 sit under the governed root**
`evidence/real-issuer/`:

| Class | Count | Bytes | What it is |
|---|---|---|---|
| `SOURCE_DOCUMENT` (.pdf) | 4 | 160,428,763 | IHCL Integrated Annual Report — two distinct files, one held three times |
| `SOURCE_DOCUMENT` (.zip) | 2 | 41,124,930 | IHCL source bundle + extracted set |
| `EXCHANGE_CAPTURE` (.gz) | 34 | 1,295,472 | gzip-compressed exchange page captures (BSE/NSE/SEBI/issuer) |

Total: **202,849,165 bytes** (193.5 MiB). The four PDFs are 43,663,104 / 43,663,104 / 43,663,104 / 29,439,451
bytes — the 43 MB file appears **three times** under three paths.

The `.gz` files were checked rather than assumed: each begins `1f 8b 08` — a real gzip stream, not a Git LFS
pointer. They are small because the captured bodies are HTML pages, which compress heavily; one decompresses to
16,912 bytes of a BSE market page. So the 34 are genuine governed capture bytes and are pinned as such.

These are governed filing bytes, under a root whose own module says bytes outside it are not governed evidence,
in a tree that does not ignore them. **The standing rule was breached before W11-EE existed.**

The 20 remaining binaries are under `evidence/integration/` — UI screenshots and capability workbooks, which are
legitimate review artifacts. They are outside the guard's remit by design.

### 3.1 How they were recorded (not fixed)

Per the PA decision of 2026-12-08, they are **recorded, pinned and quantified, not deleted**:

`evidence/real-issuer/W11-EE-EXTERNAL-ARCHIVE-2026-12-08/grandfathered-source-documents.json`
(`W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1`) lists all 40 with path, SHA-256, byte count, classification and
remediation note, at baseline commit `45c032a`, with `expectedCount: 40`.

The guard treats that list as **inert**: an entry excuses a path only while its bytes still hash to the pinned
value. Change a byte and the guard refuses it again. Erroring on the side of caution, the guard also refuses if
`entries.length !== expectedCount`, so the exception list cannot be quietly shortened.

**Grandfathering records a debt; it does not authorise more of it.** Any new binary under the root fails.

### 3.2 Why deletion was not done, stated honestly

Deleting the files now would **not** un-commit them: the blobs remain in Git history and in every existing clone
until history is rewritten. A `git rm` without a history rewrite would produce the appearance of compliance while
leaving the bytes equally retrievable — strictly worse than an accurate record. History rewriting is destructive,
rewrites every commit SHA including PR #699's base, and would break the digest-pinned evidence records that cite
these files. It is a separate decision with a separate blast radius, and it is **not** taken here.

---

## 4. What was deliberately not done

- **No change to `EVIDENCE_ROOT` semantics.** The constant still governs repository-relative paths and still
  refuses everything outside them. Its comment now records the collision and names this document; the behaviour
  is byte-for-byte unchanged, and `w11-dh-document-intake.test.ts` still passes 37/37.
- **No schema broadening.** `HOSP-DOC-INTAKE-V1` untouched. Conflict 2 stands.
- **No file deleted.** See §3.2.
- **No acquisition path added.** There is no code that could fetch a filing even if asked.
- **No IPD write.** `AU-002` `CONFLICT`, `AU-007` `UNMAPPED`, Auto blocked inputs **2** — all unchanged.

### 4.1 A defect found and *not* fixed

`UtilitiesScoreEngineV3.ts` L56 references `UtilitiesInput`, which is not imported — a type-only error shipped
in W11-ED (`45c032a`). `tsc --noEmit` reports `TS2552`.

It was **reverted**, deliberately. That file is pinned in the ratified `PA-W11-A13-V3-MANIFEST` Revision 6: a
one-line change moves its content hash, which forces a digest regeneration that cascades into `w11-dd-check` and
`w11-de-check` — verified, both went red, then green again on revert. Superseding a **ratified** manifest to
correct a type annotation nobody executes is not a trade this tranche may make on its own authority. It is
recorded here as debt for a tranche that is entitled to reissue the manifest.

---

## 5. Verification

| Check | Result |
|---|---|
| `w11-ee-external-archive.test.ts` (new) | **47 / 47 pass** |
| `w11-dh-document-intake.test.ts` (untouched contract) | **37 / 37 pass** |
| `g3-utilities-peratio.test.ts` | **53 / 53 pass** |
| `g3-materials-mm004-mm008.test.ts` | **32 / 32 pass** |
| `g3-capital-markets-cm001.test.ts` | **22 / 22 pass** |
| `w10-reconciliation-check.ts` | **PASS** — 116 · 62/37/17 |
| `w11-dc-check.ts` | **PASS** — 91 |
| `w11-dd-check.ts` | **PASS** — 153 |
| `w11-de-check.ts` | **PASS** — 104 |
| `w11-dh-check.ts` | **2 of 74 fail — pre-existing**, identical at pristine `45c032a` |
| `scripts/w11-ee-check.ts` | **PASS** — root UNCONFIGURED, 0 new leaks, 40/40 grandfathered |

The `w11-dh-check` failures ("the registry still contains no v3 entry", "the v2.0.0 entries remain
PENDING_VERIFICATION") were confirmed by stashing every change and re-running at `45c032a`: identical two
failures. They are stale assertions in a W11-DH-era script that the W11-ED utilities tranche superseded — a
separate, known defect, not a regression from this work.

### 5.1 Test cases mapped to the brief

| Required case | Test |
|---|---|
| valid external file + matching digest | "matching digest is accepted…" |
| file modified after intake | "a file modified after capture is refused…" |
| missing / inaccessible archive | "a missing file fails closed…", "an inaccessible archive root…", "an unconfigured root is not an empty archive" |
| digest mismatch | "a file modified after capture…" (`DIGEST_MISMATCH`) |
| unknown / insufficient rights | "UNKNOWN rights are refused", "an absent declaration…", "OPERATOR_ASSERTED without a basis…" |
| operator assertion ≠ verification | "even a perfect declaration never claims independent verification or redistribution" |
| attempted in-repository storage | "a root inside the repository is refused", "the governed evidence root itself is refused…", symlink test |
| no source bytes in Git artifacts | "the register carries no bytes, no text and no absolute path", "a binary document under the governed evidence root is refused" |

---

## 6. Remaining blockers

1. **Conflict 2 (Auto intake)** — needs a sector-neutral intake/schema authority decision. Untouched.
2. **40 committed source documents** — recorded and pinned; removal + history rewrite is a separate authorised step.
3. **`UtilitiesScoreEngineV3` type defect** — one missing import; requires a manifest reissue to fix lawfully.
4. **`w11-dh-check` stale assertions** — two obsolete registry checks.

## 7. Next roadmap step

Conflict 1 is closed, so operator-supplied evidence can now be captured **verifiably** without touching the tree —
for hospitality, under the existing schema. The next step on the evidence track is a hospitality pilot that
exercises `external:` references end to end with the operator's real archive root supplied by environment
variable. Auto remains blocked on Conflict 2 and must not be started from this document.

**No certification, qualification, registration or routing is claimed or implied. No engine becomes routable. The
verification gate remains NOT ENTERED.**
