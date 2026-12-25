# IHCL LEI metadata — evidence-owner review

**Status: review requested; no owner sign-off recorded.** This note explains the differing local claims; it does not amend their sources, establish identity or promote readiness. The identity join and shared-wrapper result remain **WITHHELD**.

| Claim | Historical intake issuer block | Later identity-record governed block |
|---|---|---|
| LEI | `33580076CH5SBY5HWA22` | Same |
| Source | Bloomberg LEI Registry URL; operator-supplied, source not independently retrieved | GLEIF API Golden Copy archive |
| Recorded verification date | `2026-12-04` | `2026-12-07` |
| Attribution | `W11-DJ-IDENTITY-02`, operator-supplied | `W11-DJ-IDENTITY-04`, archived record and managing LOU |

The historical values are in `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json`, `issuer.leiSourceUrl`, `issuer.leiVerifiedAt` and `issuer.leiVerifiedBy`. The later values are in `evidence/real-issuer/W11-DJ-IDENTITY-02/identity-verification.json`, `governedIdentity.issuer`; its `externalVerification.gleifRecord` identifies the archive. The intake notes reference the later archive even though the issuer metadata retains the earlier values. These are different recorded claims, not an automatic metadata update.

The archived `evidence/real-issuer/W11-DJ-IDENTITY-02/sources/gleif/33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json` is 3,094 bytes and hashes to SHA-256 `a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914`, matching the identity record and `sources/gleif/custody.json`. Its `data.id` and `data.attributes.lei` match the LEI; `data.attributes.entity.registeredAs` and `data.attributes.registration.validatedAs` contain CIN `L74999MH1902PLC000183`; `registration.managingLou` is `335800FVH4MOKZS9VH40`. The registry record publishes the managing LOU's validation assertion, **not** independent MCA verification or independent corroboration of Bloomberg. Custody describes an operator download; matching local hashes alone do not independently authenticate its origin. Custody also records an initial operator-reported **65-character digest**, invalid as SHA-256; the digest above was re-derived from the archived bytes, not accepted from that initial string.

**Owner review items:**
- Review the historical Bloomberg attribution against the later GLEIF custody and governed metadata; explicitly decide how the provenance distinction should be documented without silently overwriting either claim.
- The intake issuer block has no ISIN, so the join reports its ISIN comparison as `UNVERIFIED`; do not fill it from the identity record by inference.
- `W11-DJ-IDENTITY-02/README.md` and the identity record's `statusByQuestion` retain earlier unreachable-source / not-verified statements alongside later GLEIF claims. Review and clearly label their historical scope; this note does not change them or claim owner approval.

The archive does not establish corporate-action coverage, listing effective windows, market data, financial periods or valuation readiness. The note supplies no new identity, filing or MCA proof.
