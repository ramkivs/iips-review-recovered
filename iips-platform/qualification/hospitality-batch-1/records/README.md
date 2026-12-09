# Hospitality batch 1 — admissible observation corpus

**Empirically: empty. 0 records, 0 issuers, 0 observations.**

`records/*.json` is the only directory this runner reads as *admissible* observation data. A file lands here
only after `validateObservation` returns zero issues **and** the independent audit agrees at 100 %.

Nothing is here because no real hospitality issuer document could be obtained in this environment:

- the repository contains no hospitality issuer financial statements, and `operatingMetricRecords` is `0` on the
  installed dataset (`IID-S4-R6-OPERATING-METRICS-2026-11-18.md`);
- the working environment has no access to issuer filings, exchange archives or any other primary document
  source, so nothing can be archived with a SHA-256 and cited;
- an observation without an archived source document is an assertion, and `validateObservation` rejects it
  (`DOCUMENT_MISSING`, `DOCUMENT_ARCHIVE_MISSING`).

See `../intake-candidates.json` for the twelve intake candidates and the exact documents and inputs still missing for each,
and `docs/integration/W11-DF-HOSPITALITY-OBSERVATION-ACQUISITION-BATCH-1-2026-12-04.md` for the acquisition
record.

**Do not put synthetic, illustrative or reconstructed figures in this directory.** The self-test corpus lives in
`../self-test-corpus/`, is marked `synthetic: true`, and is rejected by the validator with `SYNTHETIC_RECORD`.
