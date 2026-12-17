# Consumer v3.0.0 — V-10 and V-12 evidence investigation

## Subsequent V-12 decision

The user-directed [formal V-12 disposition](CONSUMER-V3-V04-V13-ADJUDICATION-DISPOSITION.md#v-12--formal-criterion-level-disposition-version-incompatible-contracts) supersedes any earlier exploration of supplying brand loyalty or v1 FCF yield. Do not supply either field directly, synthetically, or via a proxy or default, even in a supplemental comparison. Shared-input component comparisons cannot establish full-composite parity.

## Outcome

V-10 and V-12 are **not closed**. This investigation re-ran the actual frozen-input v1 availability probe and relevant regression tests, and inspected the scorer and resolver. It does not identify or claim an admissible real-source non-positive-PBT/NIL refusal transcript or a valid v1/v3 paired comparison. Existing synthetic tests are engineering evidence, not real-source evidence. No supplemental record is selected or admitted, and no gate, frozen input, v1 registry or Hospitality artifact is changed.

## V-10: actual branch preconditions and evidence needed

`iips-platform/src/investment/qualification/resolve.ts` checks `ROIC_PCT` in this order:

1. Consolidated scope is required. PBT, finance costs, tax expense, total equity and cash must each be usable numeric observations; otherwise the resolver blocks before testing the PBT sign. Missing finance costs, tax or cash are never assumed zero.
2. PBT = 0 gives `FIELD_ZERO_DENOMINATOR`; PBT < 0 gives `FIELD_NEGATIVE_BASE`, with no statutory-rate fallback. Both have `DERIVATION_BLOCKED` status.
3. With positive PBT, tax/PBT outside [0, 1] gives `INVALID` / `FIELD_OUT_OF_RANGE`, also without fallback. It is not a third non-positive-PBT branch.
4. For an otherwise valid effective rate, the W07 gross-debt aggregate and positive invested capital are required; absent debt and non-positive capital have their own refusal paths. The derivation has the closing-balance policy gate. Therefore a real negative-PBT lead is insufficient by itself: the proper field, scope, all earlier inputs and qualification/policy setup must reach the intended branch.

The Batch-5 tests use synthetic fixtures for non-positive PBT, out-of-range tax and missing tax. They pass, but do not prove a real issuer's inputs or a real-source NIL case. The real-source requirements remain:

| Target | Required source and transcript | Current state |
|---|---|---|
| Negative PBT | Eligible Consumer, consolidated same-period PBT < 0 and source-supported finance, tax, equity and cash; archive/locate source, record page, units and publication evidence. Run the actual qualification resolver with appropriate policy; capture inputs, field status, codes, reason, no fallback and reproducible command. | Not yet identified and verified. |
| Zero PBT | Same as above with genuinely reported numeric PBT = 0, not an absent value or a rounded figure silently treated as exact. | Not yet identified and verified. |
| Unavailable input | Real source-backed unavailable/unreported field and its correct presence/reason in a real issuer period, with resolver output and no substitution. Absence from a short excerpt alone is not proof the filing lacks a value. | Not yet verified. |
| NIL period | A source that explicitly establishes the relevant NIL and period, plus exact representation and resolver behavior; distinguish an explicit NIL from an absent field and from a period for which no filing was found. | Not yet verified. |
| Positive PBT, out-of-range effective tax | Source-supported positive PBT and tax expense giving rate <0 or >1, plus preceding fields and actual refusal transcript. | Synthetic branch only; no verified real example identified here. |

For any candidate, apply the publication cutoff, scope, hash and audit rules in `CONSUMER-V3-SUPPLEMENTAL-VERIFICATION-COHORT-PLAN.md`; retain original source citations and hash, exact raw values and resolver output in a separate evidence bundle. Refusal cases may remain outside the admitted scoring cohort if unsuitable for coverage; identify this clearly. A source's signing date alone does not prove public availability. No requirement to find an exact-zero case has been waived by this investigation. If a case cannot be found, report the screened universe and seek an explicit evidence-scope decision instead of fabricating an example.

## V-12: exact frozen-input replay and comparison design

Re-ran `iips-platform/scripts/consumer-v3-exit-extra.ts` on the SHA-verified frozen dataset. The actual v1 scorer stops on the **first** missing band input: 10 records first refuse on `priceContribution`, four on `revenueGrowth`. Separately inspecting all provided metric keys finds:

| Missing v1 scorer input | Frozen records missing it, out of 14 |
|---|---:|
| `brandLoyalty` | 14 |
| `fcfYield` | 14 |
| `priceContribution` | 13 |
| `peRatio` | 13 |
| `debtEbitda` | 10 |
| `roic` | 10 |
| `marginResilience` | 5 |
| `revenueGrowth` | 4 |

All 14 refuse; the first thrown error does **not** say that brand loyalty or FCF yield was the direct first cause. All nine band inputs used by the v1 scorer, including `ebitdaMargin`, must be available and in valid bands before a v1 composite can be obtained. V3's permissible sparse inputs and removed fields do not make v1 accept them. Consequently the exact frozen-input comparison is **not calculable**, and neither inflation nor its absence is proven. The complete per-record refusals and missing lists are in `consumer-v3-exit-extra.json`; the re-run produced the counts above.

**Replacement comparison approach:** retain the literal frozen-input refusals as the primary result and follow the formal disposition above. Compare only shared, governed and scope-aligned inputs at legitimately comparable band or component level. Label synthetic shared-input checks, bind each version and calibration, and report differences and limitations. Do not directly supply, synthesize or proxy brand loyalty or v1 FCF yield for any comparison. Such partial checks cannot establish full-composite parity; the original paired table is unavailable.

Consumer FCF yield remains deferred to v3.1.0, with the two sensitivity files non-binding. No v1 registry entry or frozen observation is changed.

## Reproduction and limitations

From `iips-platform`:

```sh
./node_modules/.bin/tsx scripts/consumer-v3-exit-extra.ts
./node_modules/.bin/tsx --test tests/investment/w11-db-batch5-implementation.test.ts scripts/consumer-v3-exit-extra.test.ts
```

The second command passed **38/38 tests** in this investigation. These are selected engineering tests, not the full-platform count or a clean-environment V-13 verification log. The probe's historical-binding synthetic simulation is explicitly identified as such in its output; the separate archived-parent replay is `consumer-v3-cm-r2-historical.json`. The frozen dataset was not rewritten.

Next: source and document the real V-10 leads; simultaneously investigate whether a v1-compatible brand-loyalty field can be supported under the existing contract before allocating effort to a paired cohort. V-13 remains open until complete reproducible records and explicit dispositions are assembled.
