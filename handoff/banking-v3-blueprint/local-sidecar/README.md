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

## Source adapters (offline, one bank-quarter)

`adapters.py` converts a local source bundle into the existing compiler contract. It does **not** download, authenticate sources, infer a trading session, adjust a price, certify ordinary-share identity, or decide whether BVPS is eligible. A successful adapter status is `ADAPTED_NOT_AUTHENTICATED`, not a release decision; a successful compiler result is still only `CONDITIONAL_RESEARCH_READY`. All identifiers, coverage, provider and date metadata are caller claims to be independently checked. SHA-256 identifies the actual input bytes, not their origin. Unknowns must remain missing; do not backdate captures to make the checks pass.

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/adapters.py \
  --input /path/to/local-bundle/bundle.json --output-dir /path/to/new-empty-adapter-output
python3 handoff/banking-v3-blueprint/local-sidecar/compiler.py \
  --input /path/to/new-empty-adapter-output/compiler-input.json --output-dir /path/to/new-empty-compiler-output
```

Every source path in `bundle.json` must resolve to a file **inside the bundle's directory**, including after symlink resolution. The adapter output directory must be new or empty and must not contain the bundle or source files. The compiler's output must be separate. The adapter writes deterministic `compiler-input.json`, `adapter-report.json`, and, when validated, `feed.csv`, `calendar.json` and `corporate-actions.json`. Optional `security_master` and `bvps` inputs are copied byte-for-byte into the output; they remain independently validated by the compiler. The adapter's report records source paths, raw-byte SHA-256, metadata, and the original CSV data-record number (1-based, excluding header) or JSON array index (0-based). The compiler's `CSV data record 1` refers to the **adapted** file; use the adapter report to locate the original row. Status `WITHHELD` is a diagnostic even if other components could be adapted. Missing/invalid sources are omitted from `compiler-input.json`, so the compiler also withholds; do not ignore either report.

### Bundle JSON schema

Top-level object:

- `request`: one object with the **same request fields** as the compiler: `issuer`, `quarter`, `period_end`, `scope`, `as_of`, `market_date`, `feed_id`, `security_id`, `listing_id`, `bvps_join_key`. The adapter requires issuer and quarter to run; incomplete other fields generate errors or remain for the compiler to reject. Dates must be actual `YYYY-MM-DD` dates. Supply the actual intended as-of; `market_date` must equal it. No date is chosen automatically.
- `listing`: object with `ticker` and `instrument_id` as strings. It selects a raw row; it does not prove that `security_id`, `listing_id`, ticker or instrument are correctly linked. The compiler separately checks its security master.
- `feed`: object with `path`, `feed_id`, `provider`, `locator`, `capture_date`, `publication_date`, `currency`, `exchange`, `segment`, `basis`, `record_kind`; `document_date` is optional. Exact accepted values: `INR`, `RAW_UNADJUSTED`, `SOURCED_MARKET_CLOSE`. The `feed_id` must equal the request, publication date must equal market date, capture must be at/after publication and at/before as-of, and optional document date cannot be after publication. These restrictions match the current compiler, including its historical-capture limitation.
- `calendar` and `corporate_actions`: each object has `path`, `version`, `provider`, `locator`, `capture_date`. Capture must be a valid date no later than as-of. Descriptors and coverage are assertions, not automatically verified facts.
- Optional `security_master` and `bvps`: existing compiler descriptors (`path`, `version`, `provider`, `locator`, `capture_date`); files must be JSON arrays in the compiler schemas above. They are copied, not built or certified by the adapter.

### Raw source files

Each `path` must end in `.csv` or `.json` (case-insensitive). CSV must have unique headers; JSON must be an array of objects. **All listed columns must be present and string-valued in every row**, even when an inapplicable column is empty; omit a record rather than inventing a value. Dates use `YYYY-MM-DD`. Extra columns are ignored. UTF-8 with or without BOM is supported.

| Source | Required columns | Acceptance |
|---|---|---|
| `feed` | `TradDt, ISIN, TckrSymb, FinInstrmId, ClsPric, Src, Sgmt` | Exactly one row must match requested date and security, supplied ticker/instrument, exchange and segment. `ClsPric` must be a positive decimal string accepted by the compiler. Duplicates and unknown/adjusted basis fail closed. No historical price substitution. |
| `calendar` | `exchange, date, status, covered_from, covered_through` | Dates and coverage must be valid; each row's date must be inside its coverage. Exactly one row must match the feed exchange and market date with `status` `OPEN`; `CLOSED`, duplicate or out-of-window is withheld. This checks a **declared** coverage window, not independent exchange-calendar authenticity. |
| `corporate_actions` | `record_type, security_id, covered_from, covered_through, coverage_status, checked_types, check_reference, event_type, event_date` | One `COVERAGE` row for the selected security must cover **period end through market date, inclusive**, with `coverage_status` `VERIFIED`, a nonempty `check_reference`, and `checked_types` containing exactly `SPLIT`, `BONUS`, `RIGHTS`, `DIVIDEND` separated by `\|` characters (actual separator is `|`, without backslashes). Its event columns must be empty. `EVENT` rows have `security_id`, `event_type` (one of those four) and a valid `event_date`; unused required columns can be empty strings. Any event in the window, including a dividend, produces a basis conflict and no no-action record; the prototype does not judge materiality. Malformed event/coverage rows and unverified or absent coverage fail closed. |

For actions, `VERIFIED` means a caller supplies an explicit, source-backed assertion that **all four event types were checked** across the full window and supplies all relevant event rows. An empty events list by itself is not evidence of no action. Do not turn a partial exchange list or a mere absence of rows into verified coverage. The adapter emits compiler `VERIFIED_NO_ACTION` only after the declared coverage and event checks pass; the compiler itself does not re-audit raw action events.

Run focused synthetic-only tests with `python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_*.py' -v`. Test data lives in temporary directories and is not a real-evidence bundle. Full regression is not required for this isolated prototype.
