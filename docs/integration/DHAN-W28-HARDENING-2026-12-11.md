# W-28 hardening review — 2026-12-11

This records synthetic implementation verification and source review only; it is not a record of all prior Dhan activity. **No new live vendor requests were made as part of this implementation or verification.** The owner has clarified that prior bounded real Dhan observations (including INFY quotes, historical reads, W06 measurements, and the six-holding quote sample) and accepted personal-use results remain valid; see [`DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md`](./DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md). The committed `evidence/w28-coverage-summary.json` blocker placeholder remains unchanged.

## Baseline and installed source

- IRR `main` was inspected at `f782bd24d84b11ed36ddd6fc81be6bf4c81acf3f`; the active branch was fast-forwarded to that commit before edits.
- The open IRR PR inventory was checked; none targeted the active branch.
- `frontend/package-lock.json` pins `iips-production-market-data` to `97c8194b61a4afd27f54fcdc8ada198ca0891e83` (package version `1.0.0`, matching the installed package metadata). The installed distribution's Dhan contract declares company + exchange segment + security/ISIN resolution and fail-closed ambiguity; the package does not contain a captured deployed registry snapshot. That pin is newer than the historical W-28 manifest.
- The W-28 manifest commit `371bf3bd4bb3eba49bbf6ae614d3edaaa04793ed` is dated `2026-11-15T15:24:03Z`, approximately 26 days before this review date. It has 4,680 qualified mappings and retains only 500 sampled non-equity rows; the 19,060 no-P04 rows are not individually retained. The historical manifest is **not** asserted to match currently installed/deployed registry contents. Runtime registry equivalence remains unestablished.
- The IRR-installed package pin was compared as source metadata to the historical manifest; it exposes mapping semantics but not a complete qualified registry data snapshot. No exact defect requiring an IPD code change was established.

## Synthetic repairs

`frontend/server/w28/coverageMeasurement.ts` and the existing W-28 CLI now:

- require row-for-row flat holdings/view consistency and fail closed on disagreement rather than substituting or dropping rows;
- reject missing company identity, malformed ISINs, and contradictory persisted ISIN / nested ISIN / `securityId` / series fields;
- match the complete `companyId|exchangeSegment|securityId` key, report a company mismatch separately, and reject duplicate registry listing suffixes spanning multiple company IDs;
- preserve duplicate positions and report active/inactive counts across explicitly selected portfolio scope;
- publish through an allowlisted DTO with ordinal-only references, masked identifiers, closed enums, and generic reason strings; raw `reasonDetail`, portfolio IDs, and provenance digests remain local-only;
- require explicit absolute output paths, keep detailed output outside the repository, refuse existing output files, and never default to or overwrite the committed placeholder;
- suppress owner identifiers, messages, tokens, and filesystem paths from logs and blocker summaries;
- label the manifest historical, record its age, and disclose installed-package pin separately with runtime registry equivalence `NOT_ESTABLISHED`.

Focused fixtures cover company mismatch, duplicate listing, contradictory identity fields, flat/view mismatch, multiple portfolios, inactive rows, privacy leaks, blocker serialization, and paths/log redaction. Existing owner-bound capture tests already cover mismatched revisions/digests and malformed capture rows; they remain the capture gate and were not changed here.

## Verification in this turn

- `cd frontend && npx vitest run server/w28/coverageMeasurement.test.ts server/w28/publication.test.ts server/w28/measureCoverageCli.test.ts` — passed (32 tests on the latest rerun; the public DTO test now injects nested future-field leaks into summary/gap input and confirms those fields are not serialized).
- `cd frontend && npx tsx server/w28/run-w28-tests.mjs` — passed (21 checks, 0 failures; this lightweight legacy runner does not include every new Vitest case).
- `cd frontend && npx tsx server/w28/measureCoverageCli.ts --help` — help only; no capture or IPC was attempted.
- The broad `npx tsc -p tsconfig.investment-server.json --noEmit` check currently reports unrelated existing errors in `g10JsFreeCoverage.test.ts` and `iidInvestmentCoverageTransport.test.ts`; no owner capture was run.

The previous `DHAN-W28-MEASUREMENT-2026-11-23.md` describes the earlier implementation and CLI behavior; its default-path and publication instructions are superseded by this hardening record. No measured W-28 coverage number is available from this review.
