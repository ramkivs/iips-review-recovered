# W-33 — Personal quote-backed valuation handoff

**Status:** implementation handoff accepted for personal, single-user, non-production decision support. This is not trading authorization, production qualification, or a provider-wide qualification claim. No live vendor request is needed for implementation or synthetic verification.

## Source rule

The existing R-6 dataset rule remains unchanged: only `PIT_D01` and `DATASET_EOD` are admissible there, with its existing knowledge-cutoff, age, and corporate-action checks. W-33 adds a separately named `W29_D01_QUOTE` basis for a new personal assessment run. An intraday quote is never relabelled as either R-6 source, and legacy dataset-based runs do not enter the quote rule.

A quote-backed run is explicitly requested with `--quote-valuation --listing-id <governedListingId> --exchange NSE|BSE`. The CLI rejects missing or repeated selection arguments. It revalidates the exact listing through W-32 using the same identity snapshot used by IID resolution, then uses the W-29 server-side quote boundary. The selected listing, exchange, provider-qualified security, returned company/exchange, and W-32 observation identity match must agree. There is no venue or source fallback.

## Quote eligibility

The W-33 personal quote policy is `personal-quote-valuation/1.0.0`:

- Quote outcome must be `CURRENT`, quality `GOOD`, freshness verdict `GOOD`, and freshness status eligible, unsuppressed, and without a stale concession. IPD's current-within-threshold result is represented by IRR as `SNAPSHOT`, not `LIVE`.
- Quote `asOf` must exactly equal the joined freshness-status `asOf`; timestamp evidence must be `VALID`. Observation, receipt, quote evaluation, freshness evaluation, and assessment clocks must be ordered; evidence evaluated after the assessment clock is rejected.
- The CLI captures its default assessment clock only after the quote/freshness response is received. At that actual assessment time, quote age must satisfy both W-33's **900-second (15-minute)** ceiling and the provider's freshness threshold (whichever is stricter). The evidence-reported age must reconcile with its timestamps. The quote must not be future-dated, must be positive and INR-denominated, and must not be earlier than the existing knowledge cutoff date.
- The joined freshness evidence must preserve a configured session calendar, covered calendar assessment, a current `OPEN` session state, calendar version, and explicit session open/close instants. Both freshness evaluation and assessment must fall inside the same attested interval; an assessment that crosses close is refused. Missing, closed, unconfigured, or uncovered session evidence refuses quote valuation; after-hours use remains parked.
- Session bounds must be bound to the calendar snapshot actually loaded by IPD, not merely to a matching version label or filename. IRR computes `calendarDigest` as `sha256:` over compact UTF-8 JSON of the normalized contract (`schemaVersion`, `id`, `version`, `reviewedBy`, and `days` sorted by exchange/date with each session and source preserved). The running IPD process must compute this digest from its in-memory loaded snapshot and return it in freshness status; its client validator must preserve it. W-33 requires exact digest equality before using a reviewed `TradingCalendar` loaded through `IIPS_W33_TRADING_CALENDAR_PATH`, then selects the matching exchange/date row and the unique session containing freshness evaluation and quote time. It performs no weekday, holiday, or default-hours inference. Version-label-only matches, missing digest, malformed/unreadable snapshots, digest mismatch, or conflicting bounds fail closed. The payload retains both digests and calendar id/version/reviewer/source. The pinned IPD contract does not yet emit/preserve `calendarDigest`, so quote valuation currently remains withheld until that IPD contract extension is deployed and pinned; a synthetic test-only digest cannot establish live eligibility.
- Corporate-action table version and actions are not proof of coverage. Valuation requires an explicit `COMPLETE` coverage attestation for the exact governed issuer/security pair, starting no later than the earliest selected financial period actually used and spanning through the assessment date; the attestation must be checked no later than the assessment clock. An empty actions list without this attestation is insufficient.
- Any relevant non-comparable corporate action effective by the assessment date causes `UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION` unless the quote has an applicable adjustment record. W-29 currently supplies no such quote adjustment, so the implementation withholds in that case. It does not infer or fabricate a factor.
- An explicit quote-run input always takes precedence as the selected source. If it is refused, the engine does not fall back to a price in the dataset.

## Immutable evidence and reads

The new assessment payload records the quote value/currency, full quote `asOf`, received/evaluated timestamps, governed issuer/security/listing and exchange, provider security/company/exchange identity, outcome/quality/freshness and eligibility decision, provider and effective age thresholds, session/calendar evidence, source classification/version/lineage/vendor tier/provider qualification, corporate-action table version, exact coverage attestation and relevant action rows, adjustment state, and any refusal. The input digest hashes the external quote and corporate-action evidence independently; the dataset's original content digest is not rewritten.

Quote-backed assessments carry `PERSONAL_QUOTE_BACKED_NON_PRODUCTION` and `PERSONAL_W29_QUOTE` labels. Historical assessment reads continue to return their stored payload verbatim; they do not call W-29 or recalculate. The `2450` value in `frontend/src/features/investment/iid6Fixtures.ts` is explicitly labelled a synthetic test fixture, not a production market observation.

## Verification boundaries

W-33 uses synthetic fixtures only in tests. Fixture values and fixture `dataVersion` labels remain visibly synthetic. Existing quote observations admitted for narrow personal viewing/comparison do not imply provider-wide qualification or trading readiness. After-hours valuation investigation remains parked.
