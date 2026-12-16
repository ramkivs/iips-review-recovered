# Consumer E-06 — source and lookback reconciliation

**E-06 remains NOT ENTERED.** This work uses the existing 14 records and previously supplied files; it does not change gate/state, write a freeze, or request another script.

## What was resolved in this pass

### Dabur lookback sensitivity, using the actual resolver and scoring engine

`consumer-dabur-lookback-sensitivity.json` takes the FY22 comparative already printed in the FY23 consolidated statement and hypothetically includes it as an additional annual period. The comparative's annual eligibility, scope and status are **assumptions**, not established facts. The existing source-year window is the baseline, and the clock is hypothetical; no original PDF is reread here.

| Candidate | Existing window | Hypothetical with FY22 comparative | Composite baseline → hypothetical |
|---|---:|---:|---:|
| Dabur FY25 | 0.988780 | 0.984863 | 75 → 75 |
| Dabur FY26 | 0.990067 | 0.986435 | 82.5 → 82.5 |

The extra-year scenario does not change the score in either record. This is a **single sensitivity, not a bound on all possible histories**, and it does not establish the correct input value. The mapping specifies three to five consecutive periods and says the three-period minimum applies when five consecutive periods are not filed. The resolver takes up to five periods *supplied* in the series; it does not establish that the supplied history is complete. Thus a successful three/four-year replay alone is not proof that older eligible periods were unavailable.

### Source identity inventory

Replaying the 14-record local seals yields **32 source identities**. `consumer-source-inventory.json` distinguishes:

- **2 local CSV files** actually reread and hash-matched in this pass;
- **20 of the 32 identities** whose reported source hashes match the pinned 20-document operator extract;
- **0 PDF bytes independently reread** here.

The counts overlap: the 20 are reported PDF identities, not 20 independently checked PDFs. The inventory covers the active pool's 32 identities only; some other documents were examined in separate prior reviews. The earlier Windows-side replay reported hashing the full set; that report is useful provenance but is not a fresh independent reread in this workspace. A matching CSV hash establishes file identity, not complete corporate-action coverage. Original PDFs are in the user's Windows archive, not in this workspace.

## Exact rule boundaries

- The E-06 executor checks an aggregate audit percentage of at least 20% and agreement of 100%. The older general observation rule and V-09 procedure use the word **inputs**; V-09 also separately requires every band family to cross a threshold. The code does not specify whether an input denominator means record-field pairs or underlying raw source terms. A sensible proposed convention is 43 populated record-field pairs, including repeated use in separate observations; the four-record proposal covers 9/43. That convention has **not** been adopted as a governing clarification and the nine arithmetic matches are **not** an audit pass. If raw source terms are intended, their denominator and de-duplication need explicit definition.
- PA-01 explicitly retires the independent human verifier role, while retaining E-06 data quality. It does not expressly resolve the older method-level re-derivation wording. No second-human ceremony is proposed, but separately implemented checks do not, on their own, authenticate operator-supplied page text or settle source interpretation.
- The operative `CM_PRICE_CONTRIBUTION_PCT` contract allows figures legible from the issuer's **own disclosed growth basis** for the same consolidated period; it does not require blindly pairing P&L revenue growth with UVG. HUL's disclosed underlying sales/volume pair and common FY period are therefore relevant on the face of that wording. The issuer says UVG includes product-realisation mix, however, and the contract describes the residual as price-plus-mix; whether this precise definition matches the intended metric, the rounding treatment, and publication/scope eligibility remain unresolved. The 20% is arithmetic on printed rates, not an issuer-disclosed unrounded price figure. Neither the cited metric contract nor the evidence-plan no-estimate wording explicitly bans calculations from rounded issuer disclosures: source rounding must not automatically be equated with an estimated observation. Whether the threshold-sensitive precision is acceptable still needs an explicit rule or disposition; extra precision must not be invented.
- The Consumer evidence plan calls for ≥2 business models and ≥1 genuine NA, while the Consumer-specific E-06 executor does not implement those two checks. The working pool's labels are provisional; no genuine record-level NA has been established. This discrepancy is not silently adjudicated or used to create a pass.

## The actual remaining work

The four-record calculations are matched but not a precommitted final independent audit. Source interpretation, real PDF-byte verification in the selected audit environment, as-of/source timing, classifications and no-estimate dispositions remain open across the selected population. HUL pricing is the only currently populated pricing family and its admissibility remains material. A functional Consumer verifier/freeze writer is still missing; there is no safe gate entry to perform in this pass. The audit convention and plan/executor discrepancy require an explicit project decision rather than an invented zero, NA or 100% agreement. P/E below 32 remains V-09 work, not an E-06 entry condition.

## Verification

`consumer-dabur-lookback-sensitivity.ts` uses pinned source-row checks, canonical EBITDA derivation, actual `FieldResolver`, and the actual V3 scoring engine. `consumer-source-inventory.ts` replays the pinned pool and local seals, verifies both local CSV bytes and compares reported PDF identities with the pinned extract. Seven targeted TypeScript tests and platform typecheck passed. These verifications do not constitute a completed source audit.
