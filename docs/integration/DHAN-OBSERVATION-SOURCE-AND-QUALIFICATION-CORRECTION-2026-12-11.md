# Dhan observation source vs provider qualification — correction overlay (2026-12-11)

This dated correction applies to W-28, W-30, W-31 and earlier Dhan reporting wherever the legacy `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` provider marker was described as if it classified every successful observation as synthetic.

## Corrected reporting

1. **Prior bounded observations and accepted personal-use scope remain valid as previously accepted.** The owner has clarified that real Dhan requests were made over the preceding two weeks, including INFY quotes, historical reads, W06 measurements, and the owner's six-holding quote sample. This correction does not withdraw those observations or reopen the accepted INFY R1/C10 or Thyrocare R2-V results. The W06 final closure already records its bounded accepted INFY quote/freshness measurement, its reported source classification and timestamps, and the limits of that evidence (`docs/snapshot-to-live-runbooks/05-W06-FINAL-CLOSURE-2026-12-01.md`).
2. **Observation facts are per response.** For each displayed observation, report the source classification and the provider-observation `asOf` timestamp, with receipt/evaluation timestamps and freshness verdict when supplied. Missing metadata remains “not reported” or unavailable; it is not inferred from the provider-level qualification marker. Freshness describes age/eligibility under the applicable rule, not the source or proof of a live exchange feed.
3. **Provider qualification remains a separate, broader claim.** Bounded successful observations and personal-use acceptance do not establish broader provider qualification. IRR must not upgrade qualification, infer every displayed observation is live, or infer every observation is synthetic from the legacy marker.

The machine-readable value `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` remains unchanged for compatibility. In IRR's quote-consumption boundary it is a fixed legacy provider-level qualification marker, not a per-observation source classification. Quote, Personal Portfolio, Watchlists, and Dhan health UI now distinguish provider-level qualification from per-observation source/timestamps/freshness. The health disclosure is a point-in-time IPD diagnostics statement, not an assertion that prior observations were synthetic or that no prior Dhan request occurred; Watchlists labels `SNAPSHOT` freshness as “Within threshold,” not “Current” or “Live.”

**Implementation/verification scope:** No new live vendor requests were made as part of this implementation or verification. W-28/W-30/W-31 focused tests used synthetic fixtures; this describes those tests only, not the prior accepted observations. No repeat vendor request was made merely to correct this wording. Within the agreed personal W-17 scope, `RISK_TIME` remains the separate outstanding observation.

## Verification after the correction

- Focused quote-boundary, Dhan health/quote/freshness, W-30 personal-portfolio and W-31 watchlist suites: **386 tests passed across 16 files**.
- `cd frontend && npm run typecheck` — passed.
- `cd frontend && npm run build` — passed; browser bundle security gate passed (4 files scanned). Vite emitted its large-chunk advisory.
- `git diff --check` — passed.
