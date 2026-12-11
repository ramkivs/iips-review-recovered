# W11-DJ — The IHCL Integrated Annual Report 2025-26 as Real Evidence

**A genuine filing entered the pipeline. The document was accepted; three of nine engine inputs were supplied; the issuer was refused for want of a verified LEI. Nothing is admitted, nothing is certified, `W-R4` remains open and the gate stays `NOT PASSED — GATE NOT ENTERED`.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DJ` |
| Date | `2026-12-04` |
| Source branch | `w11-dj-ihcl-report-evidence`, commit `d805ed9` — fetched and inspected, **not merged** |
| Document | `IHCL-Annual-Report.pdf` · 29,439,451 bytes · SHA-256 `6c6e745bacbde99c8ba221a5336b621c6387fc714325af4fad9a4ea300d4428d` |
| Intake artifact | `docs/integration/artifacts/w11-dj-2026-12-04/intake.json` |
| Inspection artifact | `docs/integration/artifacts/w11-dj-2026-12-04/document-inspection.json` |
| Extraction artifact | `docs/integration/artifacts/w11-dj-2026-12-04/extraction.json` |
| Page text | `docs/integration/artifacts/w11-dj-2026-12-04/pages.json` (348 pages, pypdf 7.3.0) |
| Enforced by | `scripts/w11-dj-verify.ts` — 51 independent checks |
| Reproduce | `python3 iips-platform/scripts/w11-dj-pages.py` → `npx tsx scripts/w11-dj-inspect.ts` → `w11-dj-intake.ts` → `w11-dj-extract.ts` → `w11-dj-verify.ts` |
| Follow-up | **`W11-DJ-IDENTITY-02`** completed the issuer block — see §11 and `docs/integration/W11-DJ-IDENTITY-02-IHCL-ISSUER-IDENTITY-2026-12-04.md` |

---

## 1. What was asked, and what was found

The instruction was to fetch a remote branch, verify a claimed annual report, and run it through the existing W11-DH intake and W11-DI extraction protocols without touching either. The branch and the file are real. The protocols consumed the document without modification. The interesting result is not that they worked — it is that **a 348-page audited filing by one of India's largest hospitality companies supplies only three of the nine inputs the engine requires**, and that each of the six failures has a specific, checkable cause rather than a generic "not found".

## 2. The document

Present at `evidence/real-issuer/documents/IHCL-Annual-Report.pdf` on the evidence branch, and read from that branch's blob (`3f61950`) rather than from a working tree.

| Property | Value |
| :--- | :--- |
| Exact filename | `IHCL-Annual-Report.pdf` |
| Size | **29,439,451 bytes** (28.08 MiB) |
| SHA-256 | **`6c6e745bacbde99c8ba221a5336b621c6387fc714325af4fad9a4ea300d4428d`** |
| Git blob | `3f6195084b4a75608a176b0bd26bc3383bd07f7d` |

This branch copies the file into its own bundle — `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/` — and re-hashes it there, so nothing in this work item depends on the other branch remaining in place.

## 3. Is it a readable PDF, and what is it

Read with `pypdf` 7.3.0. Every fact below is recovered from the file's own bytes or its extracted text, not from its name.

| Question | Answer | Evidence |
| :--- | :--- | :--- |
| Is it a PDF? | Yes — `%PDF-1.6`, single `%%EOF` trailer, `startxref` at 29,416,346 | header/trailer bytes |
| Is it encrypted? | No | `PdfReader.is_encrypted == False` |
| Is it readable? | Yes — 348 pages, **1,172,502** extractable characters; only pages 346–348 yield < 20 characters | extraction pass |
| Who is the issuer? | **The Indian Hotels Company Limited** | cover, `CIN L74999MH1902PLC000183`, `ISIN INE053A01029` |
| Reporting period? | **FY2026: 1 April 2025 – 31 March 2026**, twelve months | "for the year ended March 31, 2026" |
| Document type? | **Integrated Annual Report 2025-26** (8th) | cover and Board's Report |
| When signed / produced? | Board's Report Mumbai, **11 May 2026**; PDF built 4 June 2026 | p.74; PDF `/CreationDate` |

The cover sets the title with a kerning artifact — `INTEGR ATED` — which is noted because a naive string match for "INTEGRATED" fails on it. That is a property of the file, not of the reader.

## 4. W11-DH intake: the document passes, the issuer does not

Run with the unmodified `validateIntake`; manifest at `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json`.

```
status            ACCEPTED
received 1 · accepted 1 · rejected 0
bytes 29,439,451 · sha256 6c6e745bacbde99c…  (declared = observed)
readyForObservation  false      missingFiscalYears  ["FY2025"]
document findings   [WARN] DECLARATION_NOT_ATTRIBUTED — no witness
issuer findings     [REJECT] LEI_NOT_RECORDED
                    [REJECT] IDENTITY_UNVERIFIED
```

The document-level checks all pass: hash, size, twelve-month period, publication after period end, retrieval after publication, `ISSUER_PRIMARY` provenance, `PRIMARY_BYTES`, path inside the evidence root. **[The exact blocker is the issuer block.]** W11-DH refuses an issuer with no LEI because "a name and a ticker are not an identifier", and it requires a dated, named verification of that identifier.

> **Amended by `W11-DJ-IDENTITY-02`.** An LEI (`33580076CH5SBY5HWA22`) was subsequently supplied and the issuer block completed. The intake now admits the issuer with zero rejections. **The refusal above is kept in the record** because a work item that forgets what it found is indistinguishable from one that never looked. Note what did *not* change: the LEI could not be corroborated against any registrar source, and `readyForObservation` is still `false` for want of FY2025. See §11.

IHCL's filing prints a **CIN** (`L74999MH1902PLC000183`) and an **ISIN** (`INE053A01029`). It does not print an LEI, and neither does it need to. The LEI registries are unreachable from this environment (W11-DG measured 0 of 3, `ECONNRESET`). So the identifier cannot be obtained, and **it was not invented**. That is the stopping point W11-DH was built to enforce, and it held.

## 5. W11-DI extraction: three of nine inputs

Every record below passed the **unmodified** `validateExtraction`: document hash matches the bytes on disk, the page exists, the locator is present, the quoted line appears verbatim on that page, the printed value normalises to the declared value, and the printed unit is the engine's unit for the field.

| Input | Value | Page | Source locator | Quoted line | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `occupancy` | **78 %** | 62 | MD&A, Statistical Information | `Occupancy (%) 78 77 1% point` | **SUPPLIED** |
| `revpar` | **₹14,390** | 62 | MD&A, narrative (i) | `Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368)` | **SUPPLIED** |
| `revparGrowth` | **8 %** | 62 | MD&A, narrative (i) | `… increased by 8% from the previous year` | **SUPPLIED** |
| `gopMargin` | — | — | — | no company-level gross operating profit | NOT SUPPORTED |
| `ebitdaMargin` | — | — | — | no EBITDA line in the financial statements | AMBIGUOUS |
| `feeMix` | (7.07 %) | 291 | Note 34, revenue by stream | `Management & Operating fees 685.27 562.39` | PASSES, **not** supplied |
| `demandQualityMix` | — | — | — | not disclosed in 348 pages | NOT SUPPORTED |
| `debtEbitda` | — | — | — | net debt is negative (net cash) | INCOMPUTABLE |
| `roic` | — | — | — | no NOPAT, no invested capital | NOT SUPPORTED |

### Why each of the six fails

- **`gopMargin`** — IHCL does not report gross operating profit at company level. The phrase occurs exactly twice in 348 pages, both times in lease-contingency boilerplate ("additional lease payments that are contingent on the performance viz. gross operating profits", pp. 209 and 295). GOP is a property-level metric; a group filing is not where it lives.
- **`ebitdaMargin`** — there is no line item called EBITDA anywhere in the financial statements. IHCL's headline **34.9 %** is ₹3,477 cr of EBITDA over **total income** of ₹9,971.43 cr. The protocol's formula is EBITDA ÷ *total revenue*; 3,477 / 9,689.22 = 35.89 %. The figures reconcile, but only by changing the denominator to one the protocol does not use. Recording either value would mean choosing a definition on the issuer's behalf.
- **`feeMix`** — management and operating fees of ₹685.27 cr over ₹9,689.22 cr is 7.07 %, and it is genuinely computable. But "fee-based revenue ÷ total revenue" in the calibration means a fee-driven earnings mix, not the management-contract line of a company that also owns and leases hotels. The record passes every citation check and is **deliberately not counted as supplied**: it is a PASS on the citation, not a claim of equivalence.
- **`demandQualityMix`** — absent from the document entirely, and W11-DI registers no derivation for it by design. There is nothing to compute and nothing to quote.
- **`debtEbitda`** — IHCL holds **net cash** of ₹4,293.81 cr. The protocol computes `netDebt ÷ ebitda`, and a negative numerator gives −1.51×. That number is not "excellent leverage"; it is a different capital structure the schema has no vocabulary for. An `INCOMPUTABLE` verdict is the honest one; forcing the arithmetic would produce a figure no reader could interpret.
- **`roic`** — neither NOPAT nor invested capital is disclosed. IHCL reports **RoCE of 17.4 %**, a pre-tax return on a different capital base. Substituting one return measure for another is a metric substitution, not a derivation, and the protocol refuses it by having no registered formula for the substitution.

## 6. Sealing, validation and audit

The three extractions seal into a `HOSP-OBS-V1` record with all four digests formed, `validateObservation` returns **`admissible: true`** with zero issues, and the independent audit agrees at **100 %**. Six inputs carry `MISSING` / `NOT_DISCLOSED` decisions, so no field is silently dropped.

**No observation was created from this.** The probe record is a feasibility measurement, and three facts disqualify it from being anything more:

1. its issuer carries no verified LEI, and the placeholder used is deliberately an invalid one so it cannot be mistaken for a captured identifier;
2. its three inputs are **standalone**-basis while the engine is calibrated for company-level observation;
3. it covers a third of the input contract.

## 7. Two measurements worth more than the three inputs

### 7.1 The intake over-predicts extractability

`extractionRequirements` answers a structural question — does the bundle hold a document *kind* that can carry this input — and answers **8 of 9**. The genuine filing supplied **3 of 9**.

| | Intake predicts | Document delivers |
| :--- | :--- | :--- |
| Extractable / supplied | **8 of 9** | **3 of 9** |

Document-kind presence is a **necessary** condition, not a sufficient one. Holding an annual report makes `gopMargin` structurally extractable; it does not make a gross operating profit appear in a filing that never reports one. This is the first time that gap could be measured rather than suspected, and the intake's own output should be read as "possible", exactly as its docstring says — but the size of the gap (five inputs) is worth recording.

### 7.2 Coverage renormalisation flatters sparse records

The three-input record scores a composite of **81.7**. Its `notApplicable` list is growth, profitability, earnings-quality and capital-risk — the composite renormalises over the two pillars it can score, so it is an average of *available* evidence, not a statement about the company.

A control run with all nine inputs populated by seven throwaway probe values — **explicitly not IHCL figures**, used only to demonstrate the mechanism — scored **74**. Fuller coverage at similar band levels scored *lower* than sparse coverage.

The consequence is narrow but real: **a composite is coverage-sensitive**, and two records with different coverage are not comparable on their composites alone. This is not a defect introduced by W11-DJ and nothing here changes the engine; it is an observation the first real document made possible to state with numbers.

## 8. Nothing was admitted, and nothing downstream moved

- No observation record was written; `qualification/hospitality-batch-1/records/` is still empty.
- No `EngineRegistryEntryV3`; `CERTIFIED_ENGINES_V3` does not exist.
- The hospitality calibration remains `PENDING_VERIFICATION`, `certified: false`, `liveQualificationAllowed: false`.
- `verification-state.json` untouched: gate `NOT PASSED — GATE NOT ENTERED`, `E-06` unsatisfied, `W-R4` open.
- The evidence branch was **not merged**. The PDF was copied into this branch's own bundle so this branch stands alone.
- **No replacement intake or extraction workflow was written.** The three new scripts are thin callers of the existing exports: `w11-dj-inspect.ts` hashes and identifies, `w11-dj-intake.ts` calls `validateIntake`, `w11-dj-extract.ts` calls `validateExtraction` / `sealObservation`. `intake.ts` and `extraction.ts` are **byte-unchanged** by this work item.

## 9. What this means for the programme

The pipeline met a real document and behaved correctly at every gate. It accepted what was verifiable, refused what was not, and stopped exactly where the evidence ran out. That is the first end-to-end demonstration on genuine material, and it is worth stating plainly that the result is **three inputs, not nine**.

The three blockers, in order of cost to clear:

1. **LEI.** One lookup on `api.gleif.org` with egress, or one operator who records IHCL's LEI in the manifest with a source URL and date. Every hospitality issuer in the intake list needs the same thing once.
2. **Room-nights.** `revpar` and `occupancy` on a *consolidated* basis need room-nights available and sold, which a group annual report does not publish. That is an investor-presentation or analyst-meeting figure, which W11-DH would accept as a second `DOCUMENT_KIND` if it were declared and attested.
3. **The four structural gaps.** `gopMargin`, `demandQualityMix`, `debtEbitda` and `roic` will not come out of an annual report for this issuer at all. Either the calibration accepts proxies with declared definitions, or the engine observes four inputs for asset-heavy Indian hotel groups and says so. Deciding that is a governance choice, not an extraction problem — and it is not W11-DJ's to make.

## 10. Reproduce

From `iips-platform/`:

```text
python3 -m pip install --target /tmp/pylib pypdf
PYTHONPATH=/tmp/pylib python3 scripts/w11-dj-pages.py
npx tsx scripts/w11-dj-inspect.ts
npx tsx scripts/w11-dj-intake.ts
npx tsx scripts/w11-dj-extract.ts
npx tsx scripts/w11-dj-verify.ts
```

The verifier re-reads every quoted line from its cited page, recomputes all four seal digests under its own canonicaliser, and exits non-zero on any disagreement. It reports **51 checks**.

## 11. Follow-up: `W11-DJ-IDENTITY-02` (2026-12-04)

The LEI blocker recorded in §4 was addressed in a follow-up work item. The full record is
`docs/integration/W11-DJ-IDENTITY-02-IHCL-ISSUER-IDENTITY-2026-12-04.md`; the summary:

| | Before (W11-DJ) | After (W11-DJ-IDENTITY-02) |
| :--- | :--- | :--- |
| Manifest `issuer.lei` | `null` | `33580076CH5SBY5HWA22` |
| Issuer findings | `LEI_NOT_RECORDED`, `IDENTITY_UNVERIFIED` | **none** |
| Issuer admitted | no | **yes** |
| Document admitted | yes | yes |
| `readyForObservation` | `false` (FY2025 missing) | `false` (FY2025 still missing) |
| Observation-qualified | no | **no** |
| Certified | no | **no** |

**What was verified, and against what.** The legal name (223 pages), the CIN (pp. 94, 101, 106, 247, 341, 343) and
the ISIN (p. 94) were all re-read from the archived filing. The LEI passed an independent ISO 17442 / ISO 7064
MOD 97-10 checksum, which establishes that it is a **well-formed** identifier and nothing more.

**What was not verified.** All four supplied sources — the Bloomberg LEI registry, the IHCL application form, the
IHCL BRSR and the SEC cross-reference — were **unreachable** from this environment (`ECONNRESET` at TLS connect,
0 bytes obtained, while control hosts returned `HTTP 200`). So `LEI ↔ legal name`, `LEI ↔ CIN` and `LEI ↔ ISIN`
remain **unverified against any external record**, and the artifact says so in those words. The manifest's
`leiVerifiedBy` field states the limitation rather than naming a person who did not perform the check.

**What this does not mean.** Identity being established is not observation qualification and is not certification.
The issuer is admitted to the intake; it is not observation-qualified (three of nine inputs, one fiscal year) and
it is not certified (no registry entry, no certification constant, gate `NOT PASSED — GATE NOT ENTERED`).
