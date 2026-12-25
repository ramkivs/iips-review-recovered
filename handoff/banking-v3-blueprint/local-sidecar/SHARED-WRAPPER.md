# Shared offline intake wrapper

`shared_wrapper.py` reads a local envelope and normalizes a **candidate provenance report** to stdout. It does not modify intake files, produce compiler-ready inputs, infer a price/BVPS, authenticate sources, or declare sector or valuation readiness. It preserves the selected annual statement row and its nonempty non-BVPS metrics verbatim. `WITHHELD` means at least one named exception; even `NORMALIZED_REQUIRES_SIDECAR_VALIDATION` means only that this wrapper's checks passed. Run the existing adapter/compiler and independently review the evidence before relying on any downstream conditional result.

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/shared_wrapper.py \
  --input /path/to/envelope.json --bundle-root /path/to/intake-root
```

The input is a JSON object. The envelope file itself may be outside the bundle root, but **all referenced source paths** must be relative to and resolve within that root. No network requests or file writes are performed. Exit code 0 means the envelope was processed, **not** that it is ready; check `status` and `exceptions`. An invalid top-level input returns exit code 2 and `INPUT_ERROR`.

## Envelope fields

- `issuer`: the exact namespaced issuer ID used in the periods CSV and listing map.
- `period`: `periods_path`, `period_type`, `fiscal_year` (string), `period_end`, `scope`, `as_of`, `market_date`. Dates are ISO `YYYY-MM-DD`. The wrapper preserves one uniquely matching CSV row and requires documented period start, filing reference/date, scope, taxonomy, basis and scale. The existing sidecar requires `market_date == as_of` and captures no later than as-of; do not backdate an acquisition. `NON_BVPS_METRIC_UNSUPPORTED_BY_BVPS_COMPILER` means those metrics are retained in `statement_row` and `unsupported_non_bvps_metrics`, not converted to BVPS.
- `source_manifest`: `digests_path` points to a JSON object with a `files` dictionary of relative paths to `{sha256, bytes}`; `source_bytes_path` points to a JSON `documents` dictionary whose records contain `file`, `sha256`, `bytes`; `pdf_directory` is the relative directory containing original PDFs; `document_ids` is a nonempty, unique list selecting the original documents needed. Selected PDF bytes and any PDF path directly listed in `files` must exist, begin with a PDF header, and match declared sizes and lowercase SHA-256. Input CSV, listing map, corporate-action file and source-bytes manifest must also match their `files` entries. Recorded hashes are byte claims, not authenticity proof. A missing original emits `SOURCE_BYTES_MISSING_FOR_REHASH`; an excerpt is not substituted for original PDF bytes.
- `identity`: `listing_map_path` points to a JSON object with `entries`; `listing_id` selects exactly one row matching the issuer. The supported security ID form is `IN:ISIN:<raw ISIN>`, retained separately from the namespaced listing ID. The wrapper takes `exchange`, `symbol`, `instrumentId`, and `shareClass` only if explicitly present; it never infers `ORDINARY` from `EQUITY`. For a candidate effective-window check, `effective_window_proof` must explicitly provide `kind` (`ISSUER_FILING` or `EXCHANGE_DISCLOSURE`), relative `path`, actual `sha256`, `locator`, `provider`, `publication_date`, `capture_date`, `covered_from` and `covered_through`. The file must exist and hash-match, its dates must cover period-end through market date, and publication must be at/before capture and capture at/before as-of. Otherwise `IDENTITY_EFFECTIVE_DATE_UNPROVEN` remains. Operator-recorded `effectiveFrom` alone is never filing proof. A caller-labeled proof is still a claim: the wrapper does not read its meaning or authenticate its issuer.
- `market_data`: `corporate_actions_path` points to a manifest-hashed JSON object with `entries` and explicit `coverage`. This deliberately conservative wrapper **always** emits `CORPORATE_ACTIONS_COVERAGE_UNVERIFIED` for empty `entries`, even if a coverage claim is present. A nonempty record set needs normalized event `security_id`, `event_type` (one of `SPLIT`, `BONUS`, `RIGHTS`, `DIVIDEND`) and `event_date`, plus exactly one relevant coverage object containing `security_id`, `status` `VERIFIED`, `checked_types` listing all four types, `check_reference`, `covered_from` and `covered_through` encompassing the whole requested window. An in-window event produces `CORPORATE_ACTION_BASIS_CONFLICT`. Completeness and authority still need independent review, and output coverage is **not** the adapter's `VERIFIED_NO_ACTION` input.
- `market_data.feed` and `market_data.calendar` are source descriptors with relative `path`, actual file `sha256`, `provider`, `locator`, and `capture_date`; calendar also needs `version`. Feed also needs `feed_id`, `publication_date`, `exchange`, `segment`, `currency`, `basis`, and `record_kind` using the sidecar values. The wrapper checks unique matching close and an OPEN calendar row using the existing adapter column schemas, but labels both references `REQUIRES_ADAPTER_AND_SOURCE_REVIEW`. It does not turn them into adapter files or establish their authenticity.
- `bvps` is optional. If missing or not verifiable, the report names `BVPS_DATASET_UNAVAILABLE`. A supplied descriptor has `path`, actual dataset `sha256`, `version`, `provider`, `locator`, `capture_date`, `join_key`; its file is the compiler's JSON BVPS array. Matching issuer, period, scope, ordinary security, basis, dates, and actual cited source PDF hash are checked, but equity components/share count and source authenticity still require independent review and the compiler must recheck the dataset. No value is derived from annual statement fields.

## Existing Industrials example: KEC FY26

The following envelope refers only to paths and identifiers already in `evidence/real-issuer/WI8-INDUSTRIALS-KEC-2026-11-07/`; null dates mean **unknown/not selected**, not defaults. Put it in a local input JSON and run with that evidence directory as `--bundle-root`:

```json
{
  "issuer": "IN:CIN:L45200MH2005PLC152061",
  "period": {
    "periods_path": "ingest-input/periods.csv",
    "period_type": "ANNUAL", "fiscal_year": "2026", "period_end": "2026-03-31",
    "scope": "CONSOLIDATED", "as_of": null, "market_date": null
  },
  "source_manifest": {
    "digests_path": "digests.json", "source_bytes_path": "source/source-bytes.json",
    "pdf_directory": "source", "document_ids": ["kec-ar-2025-26"]
  },
  "identity": {
    "listing_map_path": "ingest-input/identity/listing-map.json",
    "listing_id": "IN:NSE:KEC:EQ:EQUITY"
  },
  "market_data": {"corporate_actions_path": "ingest-input/identity/corporate-actions.json"}
}
```

The selected PDF is not present in that local directory, the effective start is explicitly operator-recorded, action entries are empty, and no close, calendar or BVPS is supplied. The result is therefore `WITHHELD` with the corresponding named exceptions; this is a source/layout diagnostic, not a sector assessment or proof that evidence does not exist elsewhere. The `pdf_directory` identifies where the wrapper searches, not an assertion that a missing PDF was stored there.

## Focused tests

`python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_shared_wrapper.py' -v` uses synthetic bytes and records **only in temporary test directories**. The tests exercise valid normalization and explicit failure on missing source bytes, operator-only identity, empty action entries, unsupported annual metrics and other missing or conflicting inputs.
