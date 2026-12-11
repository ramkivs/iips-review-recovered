# W11-DI — Hospitality Extraction Protocol and Observation Sealing

**Status: protocol delivered and executed end to end; no genuine document exists to run it on. 0 documents received · 0 admissible observations added · the worked example is synthetic and is rejected by the validator for exactly that reason. `W-R4` remains open and `PA-W11-VER-01` stays `NOT PASSED — GATE NOT ENTERED`.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DI` |
| Date | `2026-12-04` |
| Protocol artifact | `docs/integration/artifacts/w11-di-2026-12-04/protocol.json` — digest `34c614d769fab853b0a1fffa2e20e859a1d61d607a1540a99769474e2f64d168` |
| Worked example | `docs/integration/artifacts/w11-di-2026-12-04/worked-example.json` — digest `d4d0d8e2fc17e26aa8f273f72938bc0218185680fb6eef939f08712c1201de32` |
| Evidence status | `docs/integration/artifacts/w11-di-2026-12-04/evidence-status.json` — digest `c741a636ad463ec0d0802111b4c7341d176929b4302cffc7f3fbb56d29d13488` |
| Implementation | `iips-platform/src/qualification/observations/extraction.ts` (schema `HOSP-EXT-V1`, seal `HOSP-OBS-SEAL-V1`) |
| Enforced by | `scripts/w11-di-check.ts`, `scripts/w11-di-verify.ts`, `tests/regression/w11-di-extraction.test.ts` |
| Reproduce | `npx tsx scripts/w11-di-worked-example.ts` → `npx tsx scripts/w11-di-evidence.ts` → `npx tsx scripts/w11-di-verify.ts` → `npx tsx scripts/w11-di-check.ts` |

---

## 1. Why this exists

`W11-DF` defined what a hospitality observation *is*: nine inputs, one fixed band set, a record schema with a content digest, and a scoring pass that a second implementation has to agree with. `W11-DG` then went looking for the documents that would fill such a record and found none — every issuer and regulator host refused the connection, and the tranche reported `BLOCKED_ACCESS` rather than manufacturing a corpus. `W11-DH` built the door that does not need the network: an operator places a file in the repository, declares where it came from, and a manifest records the hash, the retrieval and an attestation. Nobody walked through it. It reported 0 documents received.

So the pipeline now has a front door, a schema, and a validator — and **nothing that says how a number printed on page 114 of an annual report becomes one of the nine inputs**. That gap is small enough to sound bureaucratic and wide enough to swallow a programme. Without it, the only path from a filing to a sealed observation runs through a person's judgement and a text editor, and nothing downstream can tell a transcription from an invention.

W11-DI closes it. It defines an **extraction record**: this value, printed in this unit, on this page, at this locator, quoted verbatim, from a document whose bytes hash to this digest. It defines **derivations** for the four metrics that are almost never printed — RevPAR, occupancy, EBITDA margin, debt/EBITDA — plus four more, and it **recomputes** every one. It defines what an absence means, distinguishes three kinds of absence, and refuses a gap that has neither a value nor a decision. Finally it **seals**: three digests bind the record to its pages, and an observation edited after sealing fails its own audit even when every field still looks plausible.

It cannot produce an observation, because there is still no document. What it can do is make the next genuine document produce one that survives review — and make it impossible for anything else to.

## 2. The problem the protocol has to solve

A page-level citation is the difference between a number and a claim, but the naive version does not survive contact with a real filing:

| What a reviewer will ask | What the naive record answers | What the protocol does |
| :--- | :--- | :--- |
| Which document? | "The FY26 annual report." | Pins the SHA-256 of the archived bytes. If the file moves, every extraction from it fails. |
| Which page? | "Somewhere in the segment note." | A page number that must exist in the document's page text. |
| Where on the page? | Silence. | A locator, mandatory and non-empty. |
| Did you type it right? | Trust me. | The quoted line must appear on the page verbatim, once whitespace is normalised. |
| Is that rupees or rupees per room? | A number is a number. | A closed unit table, and the engine's own unit per field, so `PERCENT` cannot stand in for `INR/room`. |
| Where did RevPAR come from? | "I computed it." | A registered formula, every term quoted to its own page, recomputed by the validator. |
| What if the issuer did not disclose it? | Zero, or blank. | Three distinct absences, each with a reason and a note; a gap with no decision blocks the seal. |

Every row in the third column is a check in `validateExtraction` or `sealObservation`. None of them is advisory.

## 3. Page-level extraction records — `HOSP-EXT-V1`

```jsonc
{
  "schema": "HOSP-EXT-V1",
  "extractionId": "EX-02-REVPAR",
  "docId": "ST-PAGINATED-AR-FY2026",
  "documentSha256": "…",          // the bytes as they hashed when the figure was read
  "field": "revpar",              // one of the nine engine inputs
  "method": "DERIVED",            // DIRECT (printed) or DERIVED (computed)
  "page": 12,
  "locator": "computed from page 12 rooms revenue and room-nights",
  "quote": "Rooms revenue: ₹1,971,000,000",   // exactly as printed, whitespace aside
  "printedValue": "1,971,000,000",
  "unit": "INR",                  // PERCENT | INR | INR_MILLION | INR_CRORE | TIMES | COUNT
  "value": 5400,                  // printed number × unit scale
  "derivation": { "formula": "revpar = roomRevenue ÷ roomNightsAvailable", "terms": [ … ] },
  "extractedBy": "…", "extractedAt": "2026-12-04",
  "synthetic": false
}
```

Four checks stand behind the record, and each fails closed:

- **The document.** The cited `docId` must be an archived `SourceDocument`; its `sha256` must equal the one the extraction pins; and the bytes on disk must still hash to that value. A file rewritten after extraction fails with `DOCUMENT_HASH_MISMATCH` — the same refusal whether the edit was innocent or not.
- **The page.** The page must exist. A citation to page 99 of a three-page document is not a typo, it is a fabricated citation, and it is refused as one.
- **The quote.** The quoted line must be present on that page after whitespace normalisation. This catches the common failure — a figure remembered from a press release and attributed to the annual report.
- **The number.** `parsePrinted(printedValue) × unit scale` must equal the declared `value` to `1e-9`, so a re-typed digit fails even when the quote and page are perfect.

When a document has no extractable page text (an image-only PDF, say), the protocol does **not** fall back to trusting the quote: it records the quote as *unverified*, surfaces the count in the seal, and states that a text sidecar would close the gap. That is a warning, not a pass — and it is visible in the artifact rather than lost in a log.

## 4. Derivations

Eight formulas are registered, and only these eight. A derived input names one by its exact formula string; anything else is `DERIVATION_NOT_DEFINED`.

| Field | Formula | Note |
| :--- | :--- | :--- |
| `occupancy` | `roomNightsSold ÷ roomNightsAvailable × 100` | A 52/53-week year must use its own night count, not 365. |
| `revpar` | `roomRevenue ÷ roomNightsAvailable` | Dividing by rooms **available**, not sold — that is what separates RevPAR from ADR. |
| `revparGrowth` | `(revpar ÷ priorRevpar − 1) × 100` | Needs both periods; a printed growth percentage should be a direct extraction instead. |
| `gopMargin` | `grossOperatingProfit ÷ totalRevenue × 100` | The denominator must be the revenue the issuer pairs GOP with, not group revenue of another scope. |
| `ebitdaMargin` | `ebitda ÷ totalRevenue × 100` | EBITDA as the issuer defines it; a different definition is a different number. |
| `feeMix` | `feeBasedRevenue ÷ totalRevenue × 100` | A silently recomputed numerator is refused. |
| `debtEbitda` | `netDebt ÷ ebitda` | Net, not gross, when the issuer states net; the covenant basis is quoted so the difference is visible. |
| `roic` | `nopat ÷ investedCapital × 100` | A different capital base is recorded as such, not reconciled away. |

**`demandQualityMix` has no derivation, deliberately.** The calibration scores a single reported mix percentage and no arithmetic connects two printed figures to it without inventing a definition. The gap is published (`derivationGaps`) and a derived value for the field is refused rather than accommodated. A protocol that will not say "this one is a judgement" is a protocol that has stopped distinguishing arithmetic from opinion.

Two rules make derivation honest rather than decorative:

1. **Every term is a citation.** A term carries its own page, locator and quote, and each is checked exactly like a top-level extraction. A derivation cannot smuggle in a number from nowhere.
2. **The value is recomputed.** The validator runs the registered formula over the scaled terms and rejects a declared value that differs by more than `1e-6` relative. A hand-computed figure that is "close" is refused; the formula, not the author, decides.

## 5. Fiscal-period alignment and issuer identity

A sealed record carries a `FiscalPeriod` — `fiscalYear`, `periodStart`, `periodEnd`, `periodEndKind`, `months`, `basis`, `filingRef` — and an `IssuerIdentity` — LEI, issuer id, legal name, sector, sub-segment, business model, reporting currency, and the identity source with the person and date who verified it.

Alignment is enforced rather than assumed. `W11-DF`'s `validateObservation` checks the period's shape and its span against `monthsBetween`, and `W11-DH`'s intake already refuses a nine-month year and a fiscal-year label that disagrees with its own dates. The seal takes the period it is given and stamps it on every observation, so no input can quietly claim a different year from its neighbours. Issuer identity is the intake's business (`identitySourceIntakeId` must resolve to an *accepted* filing); the seal consumes the verified identity and does not invent one.

## 6. Mapping to the nine inputs

The nine engine inputs are fixed and ordered, and the mapping is one-to-one in both directions — an extraction names a field, a field names a metric and a unit:

| # | Field | Metric id | Engine unit |
| :--- | :--- | :--- | :--- |
| 1 | `occupancy` | `HM-005-occupancy` | `%` |
| 2 | `revpar` | `HM-007-revpar` | `INR/room` |
| 3 | `revparGrowth` | `HM-009-revpar-growth` | `%` |
| 4 | `gopMargin` | `HM-008-gop` | `%` |
| 5 | `ebitdaMargin` | `HM-011-ebitda-margin` | `%` |
| 6 | `feeMix` | `HM-010-fee-mix` | `%` |
| 7 | `demandQualityMix` | `demand-quality-bands` | `%` |
| 8 | `debtEbitda` | `HM-003-leverage` | `x` |
| 9 | `roic` | `HM-012-roic` | `%` |

The seal refuses two extractions claiming the same input (`DUPLICATE_FIELD_EXTRACTION`) rather than picking one, and refuses a field with neither an extraction nor a decision (`FIELD_NOT_COVERED`) rather than scoring it as absent by omission.

## 7. Missing, undisclosed and non-applicable

Absence is a decision with a reason, never a zero:

| Presence | Meaning | What the seal requires |
| :--- | :--- | :--- |
| `PRESENT` | An extraction exists | page, locator, quote, unit, value — all checked |
| `MISSING` | The document should state it and does not | a `MissingReason` (`NOT_DISCLOSED`, …) and a note |
| `NOT_APPLICABLE` | The metric does not apply to this issuer | a reason and a note — an asset-light operator with no room count is a real case |
| `NIL_BY_DISCLOSURE` | The source affirmatively states nil | the source's own wording, quoted |

The distinction matters more than it looks. A `NOT_APPLICABLE` input is excluded from scoring (`notApplicable`), a `MISSING` one scores nothing but leaves the record incomplete, and `NIL_BY_DISCLOSURE` is an assertion by the issuer that the protocol quotes and does not paraphrase — the `D-2` defect in this repository was exactly a nil declaration that nobody had actually printed.

A seal with **no** present input is refused (`NO_PRESENT_INPUT`): a record that scores nothing is not an observation, and admitting one would make the word meaningless.

## 8. Sealing — `HOSP-OBS-SEAL-V1`

Sealing writes the `HOSP-OBS-V1` record **and** a seal block of four digests:

```
documentSetDigest    = sha256(canonicalJson(documents the extractions cite))
extractionSetDigest  = sha256(canonicalJson(extractions sorted by field))
recordDigest         = sha256(canonicalJson(record body))          // W11-DF's own digest
provenanceDigest     = sha256(canonicalJson({schema, recordId, recordDigest,
                            documentSetDigest, extractionSetDigest, sealedAt}))
```

The design point is the third arrow: `recordDigest` is **inside** `provenanceDigest`. Editing a sealed observation changes the record digest, which changes the provenance digest, so a tamperer cannot repair one without breaking the other. `auditSeal` recomputes all four from the bytes on disk, the extraction set and the record itself, and reports a single `passed` — it does not report three of four.

Canonicalisation is key-sorted at every level with `undefined` dropped, which is what makes the digests reproducible by an independent implementation. `w11-di-verify.ts` uses its own canonicaliser precisely so that agreement means something.

## 9. Independent recomputation and audit

`auditSeal` answers three questions in order, and any "no" fails it:

1. **Are the digests still true?** Recomputed against the archive, the extraction set and the record.
2. **Does the record still validate?** `validateObservation` — period shape, units, ranges, metric binding, calibration digest, staleness.
3. **Does a second implementation agree?** `auditRecord` re-scores the record through `recomputeOutputs`/`outputMismatches` and reports an agreement percentage.

Agreement is never averaged into a pass. If the second implementation disagrees on one input out of nine, the audit fails and says which one.

## 10. Regression tests

`tests/regression/w11-di-extraction.test.ts` — **35 tests**, all passing. The value of the module is what it refuses, so most assertions try to seal a bad record: a wrong page, a missing locator, a misquote, a re-typed digit, RevPAR in `PERCENT`, leverage in `PERCENT`, crore-scaled figures that must still normalise, an invented formula, a derived `demandQualityMix`, a missing term, a term on an absent page, an altered document, an unarchived citation, a vanished file, a gap with no decision, a duplicated field, an invalid extraction, a synthetic source, a record with nothing present, an observation edited after sealing, and a dropped extraction.

Five cases are the ones worth naming:

- **`a re-typed digit is caught even when the quote is right`** — `printedValue: "9.5"`, `value: 95` → `VALUE_PARSE_MISMATCH`. The quote check alone would have passed it.
- **`a figure that does not add up is refused`** — RevPAR declared as 7,300 against terms that compute 5,400 → `DERIVATION_MISMATCH`.
- **`crore-scaled figures normalise to rupees`** — 260 crore ÷ 1,000 crore must equal 26 %, proving the scale is applied rather than ignored.
- **`a synthetic source cannot be sealed as evidence, only rehearsed`** — the same set fails as evidence and seals as a marked rehearsal whose record `validateObservation` then rejects with `SYNTHETIC_RECORD`.
- **`an observation edited after sealing fails its audit`** — including the clever tamperer who recomputes the record digest: the seal still holds the old one.

## 11. The worked example

There is **no genuine hospitality document in this repository and none could be obtained** — `W11-DG` measured 12 sources, 0 reachable; `W11-DH` reports 0 documents supplied. The conditional leg of deliverable 9 is therefore answered by its own absence, recorded in `evidence-status.json`, and the worked example runs on a synthetic fixture: `synthetic-paginated-annual-report.txt`, three labelled pages, written for this purpose.

The fixture prints: room-nights available 365,000; sold 270,100; rooms revenue ₹1,971,000,000; total revenue ₹10,000,000,000; hotel EBITDA ₹2,600,000,000; GOP ₹2,800,000,000; fee revenue ₹3,200,000,000; net debt ₹7,280,000,000; NOPAT ₹1,140,000,000; invested capital ₹10,000,000,000; RevPAR growth 9.5 %; demand-quality mix 66 %.

Nine extractions follow — seven derived, two direct — and every figure is reachable by hand:

| Input | Arithmetic | Value |
| :--- | :--- | :--- |
| `occupancy` | 270,100 ÷ 365,000 × 100 | **74 %** |
| `revpar` | 1,971,000,000 ÷ 365,000 | **₹5,400** |
| `revparGrowth` | printed | 9.5 % |
| `gopMargin` | 2,800,000,000 ÷ 10,000,000,000 × 100 | 28 % |
| `ebitdaMargin` | 2,600,000,000 ÷ 10,000,000,000 × 100 | 26 % |
| `feeMix` | 3,200,000,000 ÷ 10,000,000,000 × 100 | 32 % |
| `demandQualityMix` | printed | 66 % |
| `debtEbitda` | 7,280,000,000 ÷ 2,600,000,000 | **2.8x** |
| `roic` | 1,140,000,000 ÷ 10,000,000,000 × 100 | 11.4 % |

The seal:

```
documentSetDigest    3b405b57b06ce4491b44f846801561b12b48a0cfa0e46c431fe0179c3b2799db
extractionSetDigest  908cd7834b965c33e762d9909b8de4f5b725cd890cdcd5684c6ec31c4bcee46f
recordDigest         adf33b11138d1856c4a90052f6e1a3e66f55451665f26252fe726869e2e5f854
provenanceDigest     847f4b990071d75c0a21ac5c77e8f2333be2d3c731943fdeb77ba5d0849eb96a
9 extractions · 7 derived · 2 direct · 9 quotes verified · 0 unverified · synthetic
```

`auditSeal` agrees at **100 %**, all four digests reproduce, and the engine scores a composite of **75** with every pillar at 75 — a deliberately uninteresting number, because the point of the example is the plumbing, not the score.

And then the result that matters:

```
validateObservation → admissible: false
  SYNTHETIC_RECORD — a self-test fixture may prove the mechanism but may never enter the evidence
```

**One issue, and it is the synthetic flag.** Remove the flag and the record would be admissible; keep it and the record is evidence of nothing. That is the correct behaviour, and it is why a synthetic worked example is a demonstration rather than a compromise.

## 12. What this changes, and what it does not

**Changes.** There is now a governed, reproducible path from a printed figure to a sealed engine input. A reviewer can check any number in an eventual observation by opening one page; an auditor can recompute any derived value from the terms quoted beside it; and a record edited after sealing cannot be made to look untouched. The next operator who supplies an annual report will not have to invent a method at the same time.

**Does not change.** Nothing is certified. Nothing is registered — no `EngineRegistryEntryV3` was added, and `CERTIFIED_ENGINES_V3` does not exist. The hospitality calibration remains `PENDING_VERIFICATION` with `liveQualificationAllowed: false`. No fixture was admitted as evidence, no synthetic number entered a corpus, and no observation record was added to `hospitality-batch-1/records`. `W-R4` stays open, `PA-B4-QUAL-01` stays `NOT PASSED`, and the gate stays `NOT PASSED — GATE NOT ENTERED` with `E-06` unsatisfied.

**Evidence acquisition.** 0 documents received. The scan of `evidence/real-issuer/` finds 724 files: 0 primary filings, 52 text extractions (derivatives W11-DH already refuses as filings), 73 bookkeeping files, and 599 others from earlier non-hospitality work items. Six paths name a hospitality issuer; **all six are READMEs or a manifest, and none is a filing.** The blocker is unchanged and it is not code: a human must download one hospitality annual report, place it under `evidence/real-issuer/documents/`, and record its SHA-256.

**Next.** A W11-DJ on seal verification is the natural successor — a second-storey control that re-checks an existing seal from published artifacts alone, without the extraction module — but it would be a second lock on a door nothing has walked through. The higher-value action is still the standing one: one genuine document. Everything built in `W11-DF` through `W11-DI` is waiting for exactly that, and until it arrives the honest report is a measured zero.
