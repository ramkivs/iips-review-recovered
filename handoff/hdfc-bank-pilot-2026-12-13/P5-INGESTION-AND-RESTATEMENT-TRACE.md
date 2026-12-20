# P5 — ingestion and point-in-time restatement trace

## Material blocker reproduced

The current annual `selectSeries` prefers a `RESTATED` period for the same period end, without taking the evaluation clock as an argument. `p5-restatement-lookahead-probe.ts` uses the **existing W11/W10 code and a fictional bank** to test a revision filed after the requested as-of date:

- At synthetic as-of 2026-09-30, the original period (filed 2026-05-16) produces ROA 1 and ROE 12.
- Adding a restatement marked filed 2026-10-01 changes the selected ratios to 2 and 24 and changes the synthetic composite, even though the revision is after as-of. The output correctly points to the fictional future-revision filing reference, but the future information has already entered the calculation.
- A **fixture-only** prefilter using supplied ISO date strings restores the original result. It is only a demonstration, not a safe production fix: it does not authenticate timestamps, handle intraday timezone/revision conflicts, filter every leaf/metric, establish source rights or prove that all versions exist.

The probe asserts these observed outcomes and saves its output at `p5-restatement-lookahead-probe.json`, SHA-256 `85fa4f10ade3d59cdc997b3f96d792183baee9015949addac32c71b81171f002`. Synthetic values are not HDFC facts, and the closing-balance opt-in is **test only**. This reproduction establishes a real code-path limitation for the given controlled input; it does not establish that a real portfolio actually experienced lookahead. It blocks point-in-time use until a governed, version-aware fix and regression tests exist. Do not silently filter or rewrite protected Banking v1 behavior as part of this probe.

A second controlled probe, `p5-metric-clock-probe.ts`, tests a fictional operating metric against `2026-09-30T10:00:00Z`. Current W11 executes when `observedAt` is 09:00 that day, but also executes when it is 15:00 that same day, or the string `not-a-date`. A next-day observed time refuses with `FIELD_OBSERVED_IN_FUTURE`. In an additional controlled test, `parseOperatingMetricsCsv` accepts a fictional CSV record with `observed_at=not-a-date`, reports no parser issues and marks it VALID; supplying that parsed record to W11 also executes. **Scope correction:** intraday ordering is not a requirement for this long-term-investment pilot. Retain the probe as historical diagnostic evidence, not an intraday acceptance gate. An unknown or malformed public-availability **date** still cannot prove an end-of-day as-of assessment, and `observedAt` alone is not verified dissemination. No real source or deployed service was shown affected. Saved output `p5-metric-clock-probe.json` SHA-256 `0ab2f85102e15733424dc0301c0c73154c87f3e5aa93df7ede2fa253a563dfe2`. The existing ingestion and W10/W11 paths remain unchanged.

## Existing ingestion boundary

`ingestion/multiInput.ts` merges explicit bundles before building and is offline. It rejects duplicate/conflicting issuers across bundles and guards against replacing a destination with a dataset that drops previously present issuers. `ingestion/writer.ts` stages and verifies a complete dataset before a two-rename swap, with rollback/recovery behavior; it explicitly does **not** claim a single kernel-atomic directory replacement. Those mechanisms do not fetch disclosures, prove legal rights or reconstruct historical original versions. `sources/retrievalEvidence.ts` verifies supplied page evidence records but neither retrieves nor parses PDFs. Manifest rights declarations can be UNKNOWN or operator-asserted; a declaration is not independently verified legal permission.

Five existing suites (`ingestion.test.ts`, `multiInputIngestion.test.ts`, `retrieval-evidence.test.ts`, `s4r8-corporate-action-ingestion.test.ts`, `w12Dep6IngestionHandling.test.ts`) passed **131/131 tests**. They include synthetic cases and existing admitted test bundles, run into temporary test directories; they are not HDFC ingestion or an operational provider test. CLI tests exercise failure/partial-output options: a test of an explicit `--allow-errors` mode is not approval to publish partial pilot data.

## Required versioned path

1. Obtain source entitlement and independently evidenced per-document publication dates and original/revision versions. Separate received, filed, released and evaluation dates; refuse unknown or future availability. The design is end-of-day, not intraday; same-day eligibility does not imply earlier availability.
2. Select a single eligible issuer/scope/period/revision **before** W10 selection and before metric resolution, preserving original historical versions and provenance down to each raw leaf. Reject conflicting, missing or incomparable revisions; no global 'latest' substitution and no silent annual fallback.
3. Implement this in a separately governed path with regression tests for calendar-day boundaries, later restatements, changed source bytes, duplicate inputs, metric-only revisions, source absence, owner/issuer mismatch, stale quarter, partial failures and existing sectors. Intraday tests are not a pilot acceptance requirement. Validate source/quarter separately from the currently unapproved ratio methodology.
4. Verify atomic publication/recovery and prevent overwriting/removing unrelated datasets; exercise actual permitted connector failures, retries and monitoring without publishing partial assessments.

P5 is **IN PROGRESS for trace and controlled tests only**. There is no live source, new data admission, production fix, HDFC result, or change to a frozen engine/Consumer artifact.
