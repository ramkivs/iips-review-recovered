# AU SFB Q2 FY27 — empty offline drop-ins

These are **unpopulated, fail-closed input templates**, not real-evidence datasets and not a ready observation. The two dataset files are valid empty JSON arrays; `bundle.json` has the real issuer/quarter labels but intentionally leaves every date, identity, feed and evidentiary assertion null. The adapter accepts the bundle shape, and the compiler accepts the empty-array shape; both withhold because required evidence is missing. Do not interpret `LOADED` as complete or eligible. Copy this directory before filling it; do not replace nulls with guesses or fictional data.

## Checklist

1. **Period and dates:** Set `request.period_end` from the actual quarter filing/intake record and `request.scope` from evidence. Select `request.as_of` and `request.market_date` as explicit, valid `YYYY-MM-DD` dates. The current compiler requires as-of no earlier than period end and market date **equal to as-of**, with a sourced OPEN trading session. Confirm the chosen date also supports the matching financial disclosure and EOD close. The compiler requires capture no later than as-of; do not backdate capture. Historical evidence acquired later needs a separately reviewed contract/policy decision.
2. **Security master:** Replace `security-master.json`'s empty array with actual period-effective records, and populate the bundle descriptor's `version`, `provider`, `locator`, `capture_date` from real documented metadata. Match `request.security_id`, `request.listing_id`, and `listing.ticker`/`instrument_id` to the same ordinary share, issuer and exchange. Collect and independently check effective-window and identity evidence described below.
3. **BVPS:** Replace `bvps.json`'s empty array with a genuinely reported period/scope/share-class record. Set `request.bvps_join_key` to its unique join key and bind it to the same security. Verify the **ordinary-share denominator and common-equity components** from the cited filing; the Q2 presentation's reported BVPS alone does not establish those details. Populate descriptor metadata only when supported, and calculate the source SHA-256 from actual filing bytes.
4. **Other prerequisites:** Supply genuine EOD/Bhavcopy, calendar and corporate-action evidence and fill their bundle descriptors using `../../README.md` (the sidecar README). This template supplies no prices, trading sessions, action-coverage assertions or market-source metadata. All source paths must remain inside the copied bundle directory; use a separate new/empty output directory.
5. **Review both adapter and compiler exceptions.** A syntactically passing prototype result is only `CONDITIONAL_RESEARCH_READY`, not source authentication or release/valuation readiness. Leave Valuation withheld until all independent evidence and basis reviews are satisfied.

## JSON record fields

All values below are descriptions of fields to populate **only when evidenced**, not pre-filled records. Each dataset file must remain a JSON array of objects. The sidecar compiler contract and adapter source requirements are in `../../README.md`.

### `security-master.json`

Compiler join fields: `issuer`, `security_id`, `listing_id`, `share_class`, `exchange`, `ticker`, `instrument_id`. Supply `share_class` as `ORDINARY` only if the cited identity evidence establishes it. These identifiers must uniquely match the request and the raw close listing.

For the required independent period-effective review, retain source-backed `effective_from`, `effective_through`, `identity_source_ref`, `identity_locator`, and `identity_source_sha256` with the record or its evidence package. Record actual applicability dates and hash the actual source; do not infer continuity from an old bhavcopy row. **Current compiler limitation:** it does not check these effective-window or evidence fields, nor independently authenticate the master. Their presence alone does not prove identity; review them outside the compiler before treating any result as eligible.

### `bvps.json`

Compiler join/provenance fields: `join_key`, `issuer`, `security_id`, `share_class`, `period_end`, `scope`, `value`, `currency`, `basis`, `source_ref`, `locator`, `sha256`, `publication_date`, `observation_date`. `value` is a positive decimal string, `currency` must be `INR`, and `basis` must be `COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE` **only when the filing supports it**. Dates and scope must satisfy the sidecar contract, and `sha256` must be the lowercase 64-hex digest of actual cited filing bytes.

For independent equity-component and denominator review, retain `equity_components_source_ref`, `equity_components_locator`, `ordinary_share_count_source_ref`, and `ordinary_share_count_locator` with the record or its evidence package. Record what is included/excluded, including employee options/units and any ADS/ADR distinction, using the actual source; do not create a share-count reconciliation. **Current compiler limitation:** it checks declared basis and matching fields but does not verify the equity components, share count, filing hash against the source, or source authenticity. A passed join is not proof of those facts.

## Optional empty-template dry run

From the repository root, choose two new empty output paths and run:

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/adapters.py \
  --input handoff/banking-v3-blueprint/local-sidecar/templates/au-q2fy27/bundle.json \
  --output-dir /tmp/au-template-adapter-output
python3 handoff/banking-v3-blueprint/local-sidecar/compiler.py \
  --input /tmp/au-template-adapter-output/compiler-input.json \
  --output-dir /tmp/au-template-compiler-output
```

Expected: adapter `WITHHELD`; compiler zero ready / one withheld, with missing date, market-feed, calendar, action, security-master and BVPS exceptions. These commands write only to the selected output directories, not to the templates.
