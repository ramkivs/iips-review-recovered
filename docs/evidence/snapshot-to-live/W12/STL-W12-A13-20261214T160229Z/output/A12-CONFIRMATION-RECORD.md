# W12 / A12 â€” confirmation record

Generated **20261214T092159Z** from a saved report, with the conclusions stated below.
This is one person's local, non-production application (IID PA-01): no reviewer signs this,

## The run this confirms

| | |
|---|---|
| Run label | complete measurement (run B, round 6) |
| Execution identifier | `portfolioId=DHAN_PORTFOLIO revision=5 capturedAt=2026-12-03T10:53:25.230Z provenanceDigest=b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c` |
| Report evaluated at | `2026-12-14T05:28:46.429Z` |
| Report file | `G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json` |
| Report SHA-256 | `39ad4390a180ff5dabecd14ff17b414e7171cb08b44bc6a87ee7aba5d1564b4c` |

Population: **65 positions**, 65 eligible, 63 valued, 2 unvalued, 0 inactive; `identityUnresolved` = 0.

---

## D1 â€” the denominator is the full eligible population

*Policy (decided 2026-12-08):* the denominator is the full eligible portfolio population.
Missing or stale valuation data is **never** excluded from it, and an unvalued row stays in
the population carrying a **null** exposure rather than being dropped or zeroed.

**Evidence examined**

- rows present in the report = **65** Â· positions the report declares = **65**  -> ALL POSITIONS ACCOUNTED FOR
- eligible population = all positions less inactive = **65**
- unvalued active rows still present = **2**
- those rows carrying a non-null observed exposure = **0**
- `observedTotalIsPartial` = **True**  (true means the observed total covers part of the population, and says so)
- `storedActiveMarketValue` = **479438.1**   `observedMarketValueTotal` = **600098.37**   `observedCoverageOfStored` = **125.17**

**Does the denominator the report computes equal that population's monetary total?**

> Derived answer: **NOT SETTLED, and not because anything was excluded.** The denominator
> **population** is complete (65). The denominator **monetary total** is partial by
> construction: 2 of 65 rows are unvalued, so there is no complete observed total to
> compare against. `observedTotalIsPartial = true` states this. The report does not compute
> a complete monetary total and does not claim to.

> This is the criterion that is **not** satisfied, and it is a coverage consequence
> (W20/A14), not a D1 defect: the policy is honoured, the arithmetic is correct, and the
> missing component is missing data rather than a wrong denominator.

**Conclusion** â€” as above:

- [x] D1 **HONOURED** where it applies: the population is complete and the arithmetic is correct
- [ ] D1 monetary-total clause **NOT MET** â€” 2 of 65 rows unvalued. This is a coverage gap
      (W20/A14), not a denominator defect. It closes when coverage closes.

---

## D2 â€” no stale concession

*Policy (decided 2026-12-08):* no stale concession is granted. A `STALE` observation is never
a qualified valuation, is never valued at a discount or at last trade, and remains in the
eligible population with a null exposure. No concession parameter exists to set.

**Evidence examined**

- freshness verdicts among the **63** priced rows: `GOOD`
- observations with verdict `STALE` that were priced: **0**
- unvalued rows: **2**, each with `observedMarketValue = null`
- provider qualification on the priced rows: `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED`

- [x] No stale observation contributed value
- [x] Stale/unvalued rows stayed in the population with a null value
- [x] Nothing was dropped or zeroed to make the arithmetic work

Derived conclusion: **HONOURED.** Zero stale observations were priced, so the concession
did not arise in this run. Note what that does and does not show: it confirms the policy was
not violated, not that the refusal path was exercised. The refusal path is exercised in the
run where 63 rows went `STALE` and all 63 were refused â€” that is doc 21 Â§3.

---

## D3 â€” both weightings published side by side

*Policy (decided 2026-12-08, GD-4):* both weightings are published side by side and there is
no silent switch between them. `DUV-6` (2026-12-12) makes the observed share PRIMARY and the
stored percentage SECONDARY, both labelled. `DUV-13` requires both at exactly 2 dp with the
residual left at displayed precision, never adjusted to force 100%.

**Evidence examined**

- weight field(s) in this report's totals: `storedActiveWeightPct`
- weight field(s) on each position row: `storedWeightPercentage`

> **Gap between the report and D3.** The decided pair is
> `observedShareOfValuedPct` (primary) and `storedPct` (secondary). This report carries only
> the stored side. Both weightings **are** implemented and unit-tested in the valuation view
> (`portfolioValuationView.ts`, with tests asserting `[25, 75]` and `100`), but this CLI
> report is not the surface that publishes them.
>
> Per A12's criteria, a discrepancy is "a defect to resolve before W12 can be accepted, not a
> note to be recorded and passed over". It is recorded here as a defect:
>
> 1. the CLI report is not the publication surface, and the view satisfies D3 â€” then this
>    row cites the view and its tests rather than this report;
> 2. the CLI report is a publication surface, and it should carry both â€” then this is a real
>    defect to fix before acceptance.

**Conclusion:**

The engine now publishes both weightings. The saved report above predates the fix, which is
why it still shows one - that is a property of the ARTEFACT, not of the code.

- [x] **D3 satisfied in the engine** â€” `observedShareOfValuedPct` and `observedValuedSubtotal`
      are emitted, with `storedWeightPercentage` retained beside them.
- [ ] **Confirming report not yet captured.** A valuation report generated from the current
      engine will carry both. Until one exists, this row is confirmed against source and tests,
      not against a report. That is a weaker citation and is labelled as such.

Evidence available now, from the engine source and its tests:

- `portfolioValuation.ts` declares and populates both fields; `observedValuedSubtotal` is
  published so a reader can check the division.
- `positionValuation.test.ts` asserts the pair appears on every row, that mixed currencies
  suppress every share with a stated reason, and that shares are 2 dp and NOT adjusted to
  force 100% (three equal holdings sum to 99.99).

---

## What this record does not establish

- It does not accept W12. It is the confirmation record A12 requires; acceptance is separate.
- It does not establish live-qualified valuation. Every priced observation carries
  `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED`; there is no live-qualified subset in this run.
- It does not establish complete monetary coverage: 2 of 65 rows are unvalued (W20/A14).
- Nothing is signed off. Under IID PA-01 there is no second approver to sign.
