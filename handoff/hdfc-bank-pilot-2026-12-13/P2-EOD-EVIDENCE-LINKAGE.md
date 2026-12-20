# P2: EOD evidence-linkage experiment

## What was built

`banking_eod_evidence_candidate.py` joins the **date-only** standalone snapshot selector and eight-field contract to an offline local-manifest check. It checks the selected snapshot and each field against separate caller-supplied source IDs, manifest publication dates, local SHA-256 hashes and nonblank disclosure/permission references. It refuses missing/duplicate manifests, mismatched dates or bytes, unlinked sources, unsafe paths, future releases and ambiguous reused version identifiers. Separate documents and different publication dates are supported. It excludes a later snapshot on an earlier as-of date and conservatively refuses two already-public versions. No intraday timestamp is needed or silently converted.

`SYNTHETIC_EOD_LINKAGE_ONLY` is **not** qualification or admission. Local manifests and flags are caller assertions: matching hashes show only consistency with supplied bytes, not who published them, when they were public, whether use is lawful, or that a source cell supports a field. The selected snapshot's version ID identifies its manifest; the individual field source IDs identify their own manifests. Caller-provided histories can omit original or revised publications, and a hash does not make a source complete. The prototype does not parse a filing, establish provenance or rights, prove a field-to-cell mapping, resolve a holding, score or write production data. It is not hardened against filesystem race/TOCTOU attacks, resource exhaustion or malicious manifests. A real admission boundary must independently verify all these matters.

## Practical next source gate

For an eligible provider or permissible official disclosure, collect and independently review: immutable original **and** corrected source versions; source-to-publication-date evidence on Indian calendar dates; issuer/security and standalone/quarter identifiers; page/table/cell and unit for each field; ratio numerator, denominator, duration and averaging conventions; permitted automated access, storage, computation and owner display. Match hashes to actually retrieved permitted bytes, then reconcile all eight fields independently. Unknown rights, original-version history, scope or return basis means **WITHHELD**, not a synthetic default. A provider's `as_of` filter that returns today's corrected values does not satisfy historical replay. An already-public correction currently withholds pending an explicit version-selection policy; the prototype does not automatically prefer it.

This can be advanced using a provider's legitimately accessible terms and data without asking for uploads, but contractual entitlements and actual access cannot be inferred from public marketing material. Existing vendor leads and precise outstanding questions are in [source candidates](LICENSED-SOURCE-CANDIDATES.md); none has been selected or contacted. Quote entitlements are separate.

## Verification

`PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_banking_eod_evidence_candidate` exercises fictional temporary files: byte mutation, missing/duplicate manifests, inconsistent dates, independent sources, blank references, unsafe paths, reused IDs and restatements. No user data or actual HDFC values were used. See roadmap for full-suite counts. P2 remains blocked and this artifact does not change production policy.
