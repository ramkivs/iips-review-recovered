# Archived issuer bytes

**Empty. No document was supplied.**

Files placed here must be the original published bytes, named `<issuer-slug>-<kind>-<FY>.<ext>`, and must be
described by an entry in `../intake-manifest.json`. A file with no manifest entry is invisible to the pipeline;
a manifest entry with no file is rejected as `ARCHIVE_FILE_ABSENT`.

Two things are refused here by rule:

- **derivatives** — page extracts, HTML renders, screenshots. `evidence/real-issuer/L038-DELTA-2026-11-17/source/`
  holds 52 of them for a consumer issuer; they are useful for reading, and inadmissible as primary bytes.
- **mirrors** — a copy on a code host or an aggregator. A hash proves the file did not change after download,
  not that the issuer published it.
