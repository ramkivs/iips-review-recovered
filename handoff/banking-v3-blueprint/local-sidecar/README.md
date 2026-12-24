# Offline Banking market-close sidecar — research prototype

`compiler.py` is isolated from all scoring, calibration, registry, routing and frontend code. It reads only local files, never fetches, never substitutes a price, and emits feed metadata, per-observation results and named exceptions. `CONDITIONAL_RESEARCH_READY` means only that this prototype's declared-input checks passed; it is **not** source authentication, W10/W11 qualification, a release/certification decision or an engine execution. The prototype deliberately does not calculate price-to-book or any score.

## Run and outputs

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/compiler.py \
  --input handoff/banking-v3-blueprint/local-sidecar/banking-16-requests.json \
  --output-dir handoff/banking-v3-blueprint/local-sidecar/banking-16-output
```

The checked-in acceptance request has 16 issuer/quarter pairs from the recovered coverage CSV. Quarter ends come from the intake manifest at commit `abec96933a66b2c4733e9710a98313e8393620ca` (manifest SHA-256 `4a26e2b4cc91f80c121f8e5c084487eafd37b7226db8ae62967f63a51674e54a`). No scope, as-of, market date, identity, join key, feed, price or date claim was invented. All 16 are correctly withheld.

Outputs (deterministic JSON, sorted keys, no ambient clock) are:
- `manifest.json`: compiler version, computed input/feed/dataset SHA-256, source descriptors, versions, counts and dataset load status.
- `observations.json`: one row per request with feed/security/listing IDs, market date, exact reported close if a unique matched source row exists, source-record locator, basis, BVPS join key, date roles, status and exception codes. A withheld row can carry a reported close for inspection; it must not be treated as eligible.
- `exceptions.json`: full per-row codes plus counts. Multiple codes on a row are intentional.

The SHA-256 is computed over supplied bytes; it proves byte identity only. Caller-supplied provider, locator, publication, capture, BVPS hash and corporate-action declarations are claims, not independently verified. Successful checks do not establish publication timing, issuer authorization, corporate-action completeness or release eligibility. Preserve source files alongside their manifest. The compiler does not choose or validate the current date against an external clock; callers must select a truthful as-of and resolve the existing clock discrepancy separately.

## Input contract

All `path` values are local paths **relative to the input JSON directory** and must resolve inside it. No URL/network paths are accepted. Supply `requests` as unique issuer/quarter objects with `issuer`, `quarter`, `period_end` (ISO date), `scope`, explicit `as_of` and `market_date`, `feed_id`, `security_id`, `listing_id`, and `bvps_join_key`. `scope` must be `STANDALONE` or `CONSOLIDATED`. The as-of must not precede period end; market date must equal as-of. Absent values remain null and produce exceptions.

`feeds` is an array keyed by unique `feed_id`. Each feed descriptor supplies:
- `path`, `provider`, `locator`, `capture_date`, `publication_date` and optional separately recorded `document_date`;
- `exchange`, `segment`, `currency`, `basis`, and `record_kind`.

Currently accepted values are `currency = INR`, `basis = RAW_UNADJUSTED`, and `record_kind = SOURCED_MARKET_CLOSE`. These are explicit supplied claims, not inferred from CSV labels. Publication must equal market date, capture must be no earlier than publication and no later than as-of; document date, if supplied, must not be after publication. Each feed CSV must contain `TradDt,ISIN,TckrSymb,FinInstrmId,ClsPric,Src,Sgmt`. The security-master listing determines which exact row is matched, including exchange, segment, ticker and instrument ID. Duplicate matches, invalid/zero/negative prices, unknown basis, or mismatched dates are withheld. `ClsPric` is treated as a decimal string and is not rounded. BSE sample labels alone do not prove feed-level currency, basis, source kind or completeness.

`security_master`, `calendar`, `corporate_actions` and `bvps` each have a descriptor containing `path`, `version`, `provider`, `locator`, and `capture_date`. Each referenced file is a JSON array of objects:

- **Security master:** `issuer`, `security_id` (the exact ISIN text used by the CSV), `listing_id`, `share_class` (`ORDINARY`), `exchange`, `ticker`, `instrument_id`. Matching must be unique. The dataset publisher is responsible for effective-date/corporate-identity correctness; no master authority is inferred.
- **Calendar:** `exchange`, `date`, `status`; exactly one record matching the exchange and market date must say `OPEN`.
- **Corporate actions:** `security_id`, `covered_from`, `covered_through`, `status`, `check_reference`. Exactly one record must cover period end through market date and explicitly say `VERIFIED_NO_ACTION`. This first prototype withholds **all** actions or uncertain cases; it does not adjust prices or classify dividend materiality.
- **BVPS:** `join_key`, `issuer`, `security_id`, `share_class`, `period_end`, `scope`, decimal-string `value`, `currency`, `basis`, `source_ref`, `locator`, lowercase 64-hex `sha256`, `publication_date`, and `observation_date`. Basis must be `COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE`, currency INR, share class ORDINARY, and issuer/security/period/scope must match. Publication and observation dates must lie from period end through as-of in that order. BVPS SHA-256 is a caller claim; this prototype does not independently locate or verify the filing blob.

The compiler rejects malformed or ambiguous joins and path escapes; missing required feed/dataset metadata or unmatched dates yields named exceptions. It does not implement source authenticity, schema governance, restatement selection, holiday-calendar acquisition, multi-currency conversion, W11 leaf contamination, historical security-master effective dates or action-adjusted prices. It does not create the missing data. Before production, separately review these limits, immutable-input handling, issuer/security mappings, scope semantics, and independent validation of the claims.

## Focused tests

`python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_compiler.py' -v` uses **fictional** temporary inputs to check a conditional path, missing prerequisites, basis and calendar failures, identity mismatch, date/action failures, duplicate closes, multiple feeds and path containment. These are local unit checks, not the full regression suite or evidence that any actual bank close exists.
