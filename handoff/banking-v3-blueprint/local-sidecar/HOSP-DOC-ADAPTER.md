# HOSP-DOC-INTAKE-V1 read-only adapter

`hosp_doc_adapter.py` translates a hospitality document-array manifest to an **ephemeral** `shared_wrapper.py` envelope and reports the result. It independently streams and SHA-256 hashes each local archived PDF and compares the bytes, size and PDF header with the manifest claims. It preserves each original document entry and archive path in its report. Matching bytes prove neither issuer authenticity nor filing rights, publication, identity or sector readiness.

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/hosp_doc_adapter.py \
  --repo-root . \
  --manifest evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json \
  --document-id IHCL-IAR-FY2026
```

The manifest must have schema `HOSP-DOC-INTAKE-V1`, a document array and unique `intakeId` values. `--document-id` selects the period metadata; **all** document entries are still inspected. Paths in `archivePath` must be repository-relative, resolve within the manifest's own bundle directory, and name PDFs; absolute paths, escapes and symlinks outside the bundle fail closed. The original documents are read, never modified.

The adapter copies source bytes to a temporary directory and creates the `documents` dictionary and `files` digest dictionary expected by the shared wrapper. Temporary filenames are aliases, not source locations. The report includes both original and temporary labels; the generated files are deleted on return, and `envelope_storage` is `EPHEMERAL_REMOVED_AFTER_RUN`. The returned envelope is an inspection record, **not** a reusable on-disk bundle. Generated-manifest hashes describe the translated bytes, not new third-party attestations. No computed digest replaces a mismatched or missing declared digest.

The selected annual-report fiscal-year label is converted from `FYyyyy` to `yyyy`; period end is copied as a claim from that document. Invalid fiscal labels, dates, chronology, paths or byte claims emit named exceptions. The issuer CIN remains an unverified manifest claim. Financial scope, periods CSV, listing identity, market date, as-of, EOD, calendar, corporate actions and BVPS are not inferred or generated. Consequently, the existing shared wrapper emits its missing-proof exceptions, including `PERIODS_UNAVAILABLE`, `IDENTITY_LISTING_MAP_UNAVAILABLE`, `CORPORATE_ACTIONS_COVERAGE_UNVERIFIED`, `MARKET_DATA_UNAVAILABLE`, `CALENDAR_UNAVAILABLE` and `BVPS_DATASET_UNAVAILABLE`. Status is always `WITHHELD`: even fully matching PDF bytes cannot promote a row or establish a zero-action window.

The command prints JSON to stdout and writes nothing to the repository. Exit code 0 means processing completed, not that evidence is ready; inspect `status` and `exceptions`. Invalid top-level input returns exit code 2 and `INPUT_ERROR`. The adapter does not perform scoring, valuation, routing, registry integration or automatic status changes.

Focused synthetic-only tests (temporary fixture bytes only):

```sh
python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_hosp_doc_adapter.py' -v
```
