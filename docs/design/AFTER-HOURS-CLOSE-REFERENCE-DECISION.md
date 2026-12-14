# After-hours completed-close reference: source decision and phase boundary

## What is implemented in this phase

The new reference model is a pure projection over a supplied, already-available snapshot and explicit venue calendar. It has no HTTP client, provider credential, history endpoint, quote endpoint, or automatic source discovery. A separate portfolio section labels daily bars as reference-only, not live, not execution-ready, and not independently established as official exchange closes. Opening or expanding it makes no network request. Synthetic fixtures exercise the model and the UI only.

No production source adapter is enabled. Therefore the production panel currently withholds prices and states that no qualified source is available. `SYNTHETIC_FIXTURE_ONLY` exists only in test inputs and is not offered as a production source.

## Source selection decision

| Candidate | Current decision | Evidence required before an adapter is enabled |
| --- | --- | --- |
| Previously retained local snapshot | Not selected; no suitable local snapshot was verified in this checkout. The presence of a file alone would not establish provenance or freshness. | Operator-selected artifact; exact portfolio/revision binding; source and dataset version/content digest; date and venue coverage; retrieval time where available; corrections; adjustment and corporate-action basis; local-only behavior verified end to end. |
| EquiCore daily data | Candidate only for NSE; not connected or selected. No BSE coverage is assumed. | Host/source availability; supported symbols and dates; same-evening publication and finality; correction/revision behavior; currency; licence/rights; adjustment and corporate-action treatment; calendar/date coverage; source-consistent provenance. |
| Dhan daily history | Candidate only; not enabled. This is not an offline source. A future retrieval action may contact a provider through IPD and consume request budget. | Explicit operator consent and disclosure; provider host and network path; cost/budget; exact instrument/venue mapping; daily publication/finality and correction policy; date coverage; currency; adjustment/corporate-action semantics; cache/snapshot provenance; explicit request limits. |

There is no default, fallback, or mixed-source policy. Selecting a source is a separate operator decision after this evidence is reviewed. The current persisted G2 holding projection carries company/security/venue but no governed `listingId`; the typed model therefore requires a separate exact listing-map selection bound to each row and emits `LISTING_ID_UNAVAILABLE` rather than guessing from symbol until that resolver is available. No owner holdings, prices, provider numeric identifiers, credentials, or private captures are included in tests or documentation.

## Eligibility policy in the typed model

A row is reference-valued only when the exact stored company/security/listing venue matches one source observation; a covered calendar proves the latest completed session; the bar is final, current, valid, and no later than the evaluation instant; dataset and content provenance are valid; and adjustment basis plus complete corporate-action coverage/version are known. Unknown, absent, wrong-venue, unsupported, stale, corrected, invalid, unconfirmed, or incomplete evidence remains null with a visible reason. A previous bar is not used when the latest completed-session bar is missing or unconfirmed. Weekends/holidays may select a prior session only when every calendar date through the requested date is explicitly covered for that venue.

Totals are partial when rows are unvalued. Mixed currencies or session dates have no combined total; per-currency/session groups remain separate. Stored portfolio prices remain revision facts and are never substituted for close observations.

## Separate live-quote read path

The existing sourced quote view now dispatches only after the explicit “Run quote-based valuation” action. The after-hours reference section does not call that route. W30 request accounting distinguishes positions, unique identities, submissions to the local W-29 boundary, IPD quote-request attempts, IPD rate-limit responses, identities not attempted after a rate limit, returned observations, W13-eligible unique observations, and valued/unvalued positions. A local-boundary/IPD attempt is not represented as proof of a Dhan request; the provider request count remains unknown.
