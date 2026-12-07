# W11-DJ-IDENTITY-04 — GLEIF evidence custody for the IHCL LEI

**Status: custody VERIFIED. `BLOCKER-IDENTITY-01` is CLOSED.** The LEI is externally corroborated by a published,
dated, hashed registry record archived byte-for-byte in the repository. Nothing is certified, observation-qualified,
or admitted to any engine, and the gate is not entered.

| | |
| :--- | :--- |
| LEI | `33580076CH5SBY5HWA22` |
| CIN (validation authority entity ID) | `L74999MH1902PLC000183` |
| Managing LOU | `335800FVH4MOKZS9VH40` — LEGAL ENTITY IDENTIFIER INDIA LIMITED (`U74900MH2015PLC268921`) |
| Corroboration level | `FULLY_CORROBORATED` — the **LOU's** assertion, published by GLEIF |
| Validation authority | `RA000394` — Ministry of Corporate Affairs, India |
| Golden Copy publish date | `2026-12-07` |
| Source | `https://api.gleif.org/api/v1/lei-records/33580076CH5SBY5HWA22` |
| Archive | `sources/gleif/33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json` |
| Bytes · SHA-256 | **3094** · **`a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914`** |
| Custody state | **`CUSTODY_VERIFIED`** |
| `BLOCKER-IDENTITY-01` | **CLOSED** 2026-12-07 |

## 1. Byte verification

The operator's Windows machine reached `api.gleif.org`; this sandbox cannot (§5). The uploaded object was verified
before anything was written:

| Check | Result |
| :--- | :--- |
| Bytes | **3094** — exact match to the operator's report |
| SHA-256 | **`a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914`** |
| Byte-for-byte identical to upload (`cmp`) | **yes** |
| Reserialised or normalised | **no** — copied with `cp`, no reformatting |
| BOM / CRLF / trailing newline | none |
| Valid JSON | yes |
| Markdown autolink injection | none (0 occurrences) |

**The operator's first reported digest was 65 characters and therefore not a well-formed SHA-256.** It differed
from the archived file's digest only by a transposition at positions 18–21: reported `…e6af8f1…`, actual
`…e6f8af1…`. The recorded digest is the one derived from the bytes; the 65-character string is retained in
`custody.json` as a documented transcription error, not as evidence.

Identity fields confirmed from the archived bytes: `data.id` = `33580076CH5SBY5HWA22` ·
`meta.goldenCopy.publishDate` = `2026-12-07T00:00:00Z` · `entity.registeredAs` = `L74999MH1902PLC000183`.
Supporting: `validatedAs` = same CIN · `validatedAt.id` = `RA000394` · `corroborationLevel` =
`FULLY_CORROBORATED` · `registration.status` = `ISSUED` · `entity.status` = `ACTIVE` · `lastUpdateDate` =
`2026-07-14T09:34:37Z` · `nextRenewalDate` = `2027-08-06T18:30:00Z`.

## 2. What was added or changed

| Path | Change |
| :--- | :--- |
| `sources/gleif/33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json` | **Added** — the raw bytes |
| `sources/gleif/custody.json` | `PENDING_RAW_BYTES` → **`CUSTODY_VERIFIED`**, digest and size filled |
| `sources/gleif/README.md` | states the empty state → states custody verified |
| `W11-DJ-IDENTITY-02/identity-verification.json` | governance references amended (§3), digest re-stamped `85fa7328…f46d3` |
| `docs/integration/artifacts/w11-dj-identity-02-…/identity-verification.json` | kept byte-identical to the bundle copy |
| `scripts/w11-dj-identity-02-verify.ts` | 4 assertions inverted → **PASS 46** (was 39) |
| `scripts/w11-dj-identity-03-check.ts` | 4 assertions inverted → **PASS 43** (was 42) |

No document-intake schema, rule or code was touched. `HOSP-DOC-INTAKE-V1` is byte-unchanged.

## 3. Governance references

Amended **only where the contract permits**, and each records a real act:

- `leiVerifiedBy` = `W11-DJ-IDENTITY-04 — GLEIF Golden Copy record, LOU 335800FVH4MOKZS9VH40, archived with SHA-256`
- `leiVerifiedAt` = `2026-12-07`
- `leiSourceUrl` = `https://api.gleif.org/api/v1/lei-records/33580076CH5SBY5HWA22`

`externalVerification.status` → `PERFORMED_VIA_GLEIF` · `crossReference.leiBindsToCin` → `true` ·
`determination.identityVerifiedExternal` → `true` · `BLOCKER-IDENTITY-01.status` → `CLOSED` with a
`residualLimitation` field.

**Not changed:** `certified: false` · `observationQualified: false` · `admissibleObservationsAdded: 0` ·
`leiBindsToIsin: false` · `leiInFiling: ABSENT`.

## 4. The distinction that must survive

- ✅ *The managing LOU asserts that it validated the LEI against the MCA using CIN `L74999MH1902PLC000183`.*
- ✅ *GLEIF publishes that assertion in a dated Golden Copy record, archived with a verified digest.*
- ✅ *The LEI was live — `ISSUED`, `ACTIVE`, next renewal 2027-08-06 — at `lastUpdateDate` 2026-07-14, four months after the FY2026 period end.* That is new: nothing previously established the LEI had not lapsed.
- ❌ *"The MCA verified this LEI to GLEIF."* The MCA is the authority **referenced**; the speaker is the LOU.
- ❌ *"GLEIF independently corroborates Bloomberg."* GLEIF aggregates the LOU's submission; it does not re-validate.

The two ❌ statements are asserted **absent** by the verifier, so they cannot creep in unnoticed.

## 5. Why the sandbox could not do this itself

`curl` → `SSL_ERROR_SYSCALL`, 0 bytes · `python3 urllib` → TLS EOF, 0 bytes · `node fetch` → `ECONNRESET`, 0 bytes ·
control hosts `200` in the same run. The Arena fetch proxy returns the content but **re-serialises it**; hashing a
re-serialisation certifies the proxy. The proxy payload appeared to be 3094 bytes too, but a *plausibly sized
reconstruction is not the operator's bytes* — only the upload could be verified, and only the upload was.

## 6. Test results

`tsc --noEmit` clean · `w11-dj-identity-02-verify` **PASS 46** · `w11-dj-identity-03-check` **PASS 43** ·
`w11-dj-verify` **PASS 51** · `w11-dh-check` **PASS 74** · `w11-dh-verify` **PASS** · `w11-di-check` **PASS 118** ·
`w11-di-verify` **PASS 125** · `w11-dg-check` **PASS 56** · `w11-df-check` **PASS 67** · `w11-de-check`
**PASS 94** · `w11-dc-check` **PASS 89** · `w11-da-b5-check` **PASS 122** · `w10-reconciliation-check` **PASS**.

**`npm test`: 824 pass / 38 fail.** All 38 are the A13 pin family, which diffs against baseline `5ca181c7` — a
commit **absent from this shallow clone** (`.git/shallow` = `4bc9974`). The 38 also include untracked
`*V3.ts` scaffolding from unrelated sector work. **Zero failures mention identity, GLEIF or custody.** Same
38 failed before this work item.

`w11-dd-check`: 9 of 111 fail, all A13 pin comparisons returning `undefined` for the same missing baseline.

## 7. Blocker disposition

| Blocker | Status |
| :--- | :--- |
| `BLOCKER-IDENTITY-01` — LEI not externally corroborated | **CLOSED 2026-12-07** · residual limitation recorded |
| `BLOCKER-EVIDENCE-01` — FY2025 annual report absent | **OPEN** |
| `BLOCKER-OBSERVATION-01` — 3 of 9 engine inputs | **OPEN** |
| `BLOCKER-OBSERVATION-02` — no observation record | **OPEN** (by design) |

**One blocker of four is closed.** Closing it changes identity corroboration and nothing else: no observation
record, no engine input, no fiscal year, no certification. `W-R4` stays open; the gate stays
`NOT PASSED — GATE NOT ENTERED`.

## 8. Remaining limitations

- **`LEI ↔ ISIN` is still unverified.** The GLEIF record does not carry the ISIN; only the filing does.
- **The LEI remains absent from the annual report** — `leiInFiling: ABSENT` is unchanged.
- **No MCA record was retrieved directly.** The binding rests on the LOU's assertion, which is weaker than a
  registrar read and stronger than an operator assertion.
- **GLEIF is not a second validator of the LOU.** It publishes the LOU's submission.
- **The record is a daily snapshot** — `lastUpdateDate` will move on renewal; the digest pins this one.
- **The FY2025 filing is still the binding constraint** on `readyForObservation`.
