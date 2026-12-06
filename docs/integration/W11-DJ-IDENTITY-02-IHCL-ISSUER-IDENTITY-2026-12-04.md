# W11-DJ-IDENTITY-02 — IHCL Issuer Identity Evidence

**Identity is established from the issuer's own filing and the LEI is well-formed, but the LEI is not externally corroborated. The issuer is accepted by the intake; it is not observation-qualified and not certified. `W-R4` remains open and the gate stays `NOT PASSED — GATE NOT ENTERED`.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DJ-IDENTITY-02` |
| Date | `2026-12-04` |
| Addresses | the issuer-block refusal recorded in W11-DJ (§16.451) |
| Schema | `HOSP-DOC-INTAKE-V1` — **unchanged**; no field, code or rule added |
| Identity artifact | `docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json` |
| Evidence bundle | `evidence/real-issuer/W11-DJ-IDENTITY-02/` |
| Enforced by | `scripts/w11-dj-identity-02-verify.ts` — 39 independent checks |
| Reproduce | `npx tsx scripts/w11-dj-identity-02.ts` → `npx tsx scripts/w11-dj-identity-02-verify.ts` |

---

## 1. The three questions, kept apart

The instruction for this work item is explicit that **identity verification must be distinguished from observation qualification and certification**. They are four different questions and only the first is answered here.

| Question | Answer | Basis |
| :--- | :--- | :--- |
| Is the entity the documents say it is? | **ESTABLISHED** | legal name, CIN and ISIN verified against the archived filing; LEI well-formed |
| Is the LEI verified against a registrar? | **NOT VERIFIED** | all four supplied sources unreachable; zero bytes obtained |
| Is the issuer observation-qualified? | **NO** | one fiscal year, three of nine inputs, no observation record |
| Is the issuer certified or registered? | **NO** | no `EngineRegistryEntryV3`, no `CERTIFIED_ENGINES_V3`, gate not entered |

An LEI with a passing checksum is a *well-formed string*. It is not an identification. The distinction is the whole substance of this report, so it is stated before anything else.

## 2. Identity verification result

### 2.1 Verified against the archived filing

Every claim below was re-read from the 348-page annual report already in this repository — not from the unreachable sources.

| Claim | Value | Where | Status |
| :--- | :--- | :--- | :--- |
| Legal name | The Indian Hotels Company Limited | 223 pages | **VERIFIED** |
| CIN | `L74999MH1902PLC000183` | pp. 94, 101, 106, 247, 341, 343 | **VERIFIED** |
| ISIN | `INE053A01029` | p. 94 (NSDL/CDSL, equity shares) | **VERIFIED** |
| LEI | `33580076CH5SBY5HWA22` | — | shape only, see 2.2 |

The CIN was also **decoded** rather than merely matched. Its structure describes a listed (`L`), Maharashtra-registered (`MH`), 1902-incorporated (`1902`) public limited company (`PLC`) — consistent with IHCL's own description of itself throughout the filing.

### 2.2 The LEI: well-formed, and nothing more

| Check | Result |
| :--- | :--- |
| Length 20, alphanumeric | pass |
| Reserved digits 5–6 = `00` | pass |
| ISO 17442 / ISO 7064 MOD 97-10 | **remainder 1 — valid** |
| Computed check digits | `22`, equal to the stated `22` |

The verifier tests the implementation against a **known-good LEI** (passes) and a **corrupted one** (fails), so the check has teeth rather than being vacuously true.

**What a valid checksum proves:** the string is a correctly formed LEI. **What it does not prove:** whose LEI it is. That requires the registrar record, and the registrar was not reachable.

### 2.3 Not verified: the LEI's connection to this issuer

| Cross-reference | Status |
| :--- | :--- |
| LEI ↔ legal name | **UNVERIFIED** |
| LEI ↔ CIN | **UNVERIFIED** |
| LEI ↔ ISIN | **UNVERIFIED** |

A notable finding: **the LEI appears nowhere in the 348-page annual report.** The filing corroborates the CIN and the ISIN, and gives no support at all to the LEI. Nor could the BRSR or the application form be obtained, and those are precisely the IHCL documents that would co-print the identifier.

## 3. Source evidence — attempted, and recorded as attempted

All four supplied sources were requested on 2026-12-04 from this environment.

| # | Source | URL | Result | Bytes |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Bloomberg LEI Registry | `lei.bloomberg.com/leis/view/33580076CH5SBY5HWA22` | `ECONNRESET` at TLS connect | 0 |
| 2 | IHCL application form | `investor.ihcltata.com/files/Application_Form.pdf` | `ECONNRESET` at TLS connect | 0 |
| 3 | IHCL BRSR FY2025-26 | `ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf` | `ECONNRESET` at TLS connect | 0 |
| 4 | SEC EDGAR cross-reference | `www.sec.gov/Archives/edgar/data/1100663/…/primary_doc.xml` | `ECONNRESET` at TLS connect | 0 |

Control hosts in the same run: `registry.npmjs.org` **HTTP 200**, `pypi.org` **HTTP 200**. DNS resolved for all four (they are not dead names); the connections were refused. This is the egress allowlist W11-DG measured, unchanged.

**An attempt to obtain evidence is not evidence.** `evidence/real-issuer/W11-DJ-IDENTITY-02/sources/` therefore contains a README and no files. No screenshot, no remembered excerpt and no reconstructed paraphrase was placed there, because a file in that directory would claim to be bytes retrieved from a URL.

## 4. LEI / CIN / ISIN cross-reference

```
Legal name   The Indian Hotels Company Limited     ← 223 pages of filing
CIN          L74999MH1902PLC000183                 ← 6 pages of filing, structure decodes
ISIN         INE053A01029                          ← p.94, NSDL/CDSL equity
LEI          33580076CH5SBY5HWA22                  ← operator-supplied; ISO 17442 valid; NOT in the filing
                                                                          NOT corroborated externally
```

CIN and ISIN are bound together **by the filing itself** on p. 94, where both are printed within a few lines of each other in the share-registry section. The LEI is bound to neither by any document this work item was able to obtain.

## 5. W11-DH intake result

Re-run with the **unmodified** `validateIntake` and `validateIntakeIssuer` against the same bundle and the same PDF.

| | Before | After |
| :--- | :--- | :--- |
| `issuer.lei` | `null` | `33580076CH5SBY5HWA22` |
| Status | `ACCEPTED` | `ACCEPTED` |
| Received / accepted / rejected | 1 / 1 / 0 | 1 / 1 / 0 |
| Issuer rejections | `LEI_NOT_RECORDED`, `IDENTITY_UNVERIFIED` | **none** |
| `readyForObservation` | `false` | `false` |
| Missing fiscal years | `["FY2025"]` | `["FY2025"]` |

The only manifest change is the four-field `lei` group. `intake.ts` is **byte-unchanged**; the W11-DH mechanism needed no extension because it had always defined these fields — they had simply never been filled.

One deliberate awkwardness: `leiVerifiedBy` must name who performed the verification, and **nobody opened the Bloomberg page**. Naming a person would attribute an act that did not happen, so the field reads:

```
"W11-DJ-IDENTITY-02 — operator-supplied identifier, source NOT independently retrieved"
```

That is a truthful value in a field that demands an answer, not a workaround.

## 6. Reassessment: issuer identity and document readiness

| Dimension | Status | Why |
| :--- | :--- | :--- |
| Document admitted | **YES** | hash matched, twelve-month period, in window |
| Issuer admitted | **YES** (was NO) | identifier recorded, source and date named |
| Identity externally corroborated | **NO** | every identity source unreachable |
| Two fiscal years covered | **NO** | FY2025 absent |
| Observation-ready | **NO** | `readyForObservation: false` |
| Observation-qualified | **NO** | three of nine inputs; no observation record |
| Certified | **NO** | no registry entry, no certification constant |

**Document readiness improved in one dimension and one only:** the issuer block no longer blocks. The document was already admitted; it is still a single year; the extraction set is still three of nine; no observation exists.

## 7. Remaining blockers

| ID | Blocker | Severity | What clears it |
| :--- | :--- | :--- | :--- |
| `BLOCKER-IDENTITY-01` | LEI not externally corroborated | HIGH | one download from `lei.bloomberg.com` or `api.gleif.org`, archived with its SHA-256 |
| `BLOCKER-EVIDENCE-01` | FY2025 annual report absent | HIGH | the FY2025 integrated annual report, same route as FY2026 |
| `BLOCKER-OBSERVATION-01` | three of nine inputs supplied | HIGH | a governance decision on proxies, or acceptance that some issuers yield fewer than nine |
| `BLOCKER-OBSERVATION-02` | no observation record exists | INFO | not applicable by design here |

## 8. Test results

| Suite | Result |
| :--- | :--- |
| `w11-dj-identity-02-verify` | **PASS (39)** |
| `w11-dj-verify` | **PASS (51)** |
| `w11-dh-check` | **PASS (74)** |
| `w11-dh-verify` | **PASS** |
| `npm test` | **862 / 862** |
| `npm run test:iid` | **1850 / 1850** |
| `npx tsc --noEmit` | clean |
| `lint:rosters` | **PASS** |

The verifier re-derives the ISO 17442 checksum with its own implementation, re-reads every page claim from the page text, re-runs the intake from the committed manifest, and asserts that no source is marked archived and that no external verification is claimed.

## 9. What this work item does not do

It does not certify, register, score or qualify the issuer. It writes no observation record. It makes no engine, calibration, mapping or ratified-score change. It does not mark an unreachable source as verified, and it does not let an attempt stand in for retrieval. `W-R4` stays open, `PA-B4-QUAL-01` stays `NOT PASSED`, and the gate stays `NOT PASSED — GATE NOT ENTERED` with `E-06` unsatisfied.

The single sentence worth carrying forward: **IHCL is now an issuer the pipeline knows, and not an issuer the pipeline has measured.**
