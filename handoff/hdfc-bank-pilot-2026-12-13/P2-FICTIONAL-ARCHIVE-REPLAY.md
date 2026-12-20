# Fictional content-addressed archive/replay experiment

This offline fixture explores how a pinned index and content-addressed objects might support EOD replay. `createFictionalArchive` writes only hard-coded fictional literals into a newly created operating-system temporary directory; it takes no issuer, PDF or arbitrary source bytes. Tests remove their directories. It does not ingest, persist or display HDFC, BSE or NSE documents. The fixture writes an index and hash-named objects using exclusive creation; replay checks the caller-pinned index digest, selects an asserted public version, checks object bytes against their digest, and runs the platform's disabled byte/claim diagnostics. Same-day EOD is permitted in the test, and future versions do not contaminate the earlier replay. Once two revisions are public, it withholds rather than inventing precedence. The 135-day rule remains a design-only test.

**This is not an authoritative or production archive.** The filesystem is not immutable (exclusive creation only prevents initial overwrite), the source and publication dates are assertions, and the pinned index digest is caller-supplied. A deliberately adversarial test removes the revision and repins the index: replay then appears internally consistent despite incomplete history. Thus SHA checks do not establish provenance, historical completeness, rights, source authenticity, correct cell reading or identity. The hard-coded cell values and locators are assertions, not extractions from the fictional byte object. A result `FICTIONAL_REPLAY_ONLY` is not qualification, score, certification or W11 execution. Source archival, rights and access controls remain unresolved; no user-data file is stored by this fixture.

## Verification

- Five archive tests plus fourteen disabled/structural/byte tests: **19/19** pass. They exercise cross-call replay, EOD publication, future and public revisions, index/object tampering, freshness boundary, and the repinned-incomplete-index trust failure.
- Separate TypeScript no-emit check of fixture and tests passed; platform typecheck passed. The prior IID suite was 2513 passed and one skipped; no platform code was changed in this step.
- Existing frozen Consumer data is untouched.

## Remaining real boundary

A production design needs a licensed/authorized source and permitted uses, trustworthy historical publication records, independently governed durable index-head/version completeness, content-addressed retention with access control, reliable extraction and replay, validated identity, methodology and activation decisions. A synthetic archive cannot supply these authorities. Next work should specify and test a producer/consumer trust boundary where unsigned or incomplete index claims remain refused, without adding an automatic exchange PDF route or using a self-signed manifest as proof.
