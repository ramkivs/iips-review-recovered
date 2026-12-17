# Consumer audit adapter progress

**E-06 remains NOT ENTERED.** This pass does not select/freeze observations, alter the gate/state, or touch Hospitality. All existing 14 candidate records remain unchanged.

## What was built

`iips-platform/scripts/lib/consumerAuditAdapter.ts` adds a **Consumer record-audit transcript consistency checker** bound to the exact source-hashed candidate snapshot and its deterministic proposed record sample. For each sample record it checks:

- the externally supplied expected snapshot digest, full snapshot contents and exact sample; duplicate and out-of-sample transcripts are refused;
- a digest of the relevant record, independent-source-method explanation and source-bound classification rationale;
- re-derived values, explanations and source references for **every present metric**;
- explicit `PRESENT`, `MISSING`, or `NOT_APPLICABLE` dispositions, explanations and source references for **all seven metric families**;
- an explicit, sourced no-estimate review and an independently supplied score output matching all pillars, composite and NA list;
- tolerance for numerical serialization differences of at most `1e-12` **only if** the differing values also produce exactly the same engine output. A tiny numerical change across a band threshold is rejected.

A successful result is labelled **`MECHANICAL_CONSISTENCY_ONLY`**, with `auditPassed: false` and `gateCounted: false`. This is essential: transcript claims and matching numbers **cannot prove** that a source reading actually occurred, that its interpretation is right, that the record is independent, or that a citation supports a claim. No automatic financial derivation, publication-time check, source-text interpretation or actual gate-freeze builder is supplied by this checker. It is a tested piece of the eventual audit machinery, not the gate audit itself.

The prior Consumer snapshot builder was decoupled from a large gate-helper dependency using `consumerCanonical.ts`; its digest agrees with `w11deGate.datasetDigestOf` on three checked representative cases. The new files pass a targeted strict TypeScript compile. This does not change any historical digest or gate-state data.

## Tests and boundaries

- `tsx --test` over the Consumer audit adapter, snapshot builder and record-audit preflight: **11/11 passed**, including missing and altered inputs, missing dispositions, digest tampering, duplicate/out-of-sample submissions and a `1e-13` change crossing a score threshold.
- Targeted strict TypeScript compile of the new adapter, snapshot builder and tests: **passed**.
- Platform `npm run typecheck`: **passed**.
- The test data are **synthetic**. This checker has **not been run against a complete real Consumer snapshot or source-audit transcripts**; neither exists in the required form yet. The verified/reconstructed 14-record pool and its 26/27 partial metric arithmetic comparisons do not supply these missing record-level assurances.

## Remaining final-leg work

1. Resolve HUL FY25 resilience's continuing-vs-total FY23 PBT perimeter; HUL P/E's timely filing/action coverage and HUL FY26 price-contribution scope/precision. The latter two are the active pool's only populated values in their respective families, so withholding either without another eligible observation reduces E-06 family coverage.
2. Independently complete sampled record source interpretations, identity, classifications, zero-estimate and genuine-NA review, with source-bound transcripts. The existing proposed 9-of-14 sample is provisional and must bind the actual selected dataset; no full record audit has yet been claimed.
3. Implement and validate the real Consumer gate-freeze path and its audit-evidence acceptance once those data and rules are established. Do not confuse `NOT_A_GATE_FREEZE` snapshot output or `MECHANICAL_CONSISTENCY_ONLY` checker output with that path.
4. Independently satisfy V-09 threshold evidence; this is separate from the E-06 seven-family count and currently has three provisional crossings.
