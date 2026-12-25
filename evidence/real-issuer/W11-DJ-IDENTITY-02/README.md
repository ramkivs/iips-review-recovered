# `W11-DJ-IDENTITY-02` — IHCL issuer identity evidence

**Status: identity established from document-internal evidence; external corroboration NOT performed. The two
sources that would carry the LEI were unreachable from this environment and no bytes from them were obtained.
`W-R4` remains open; nothing is certified.**

## What this bundle is for

W11-DJ closed with the issuer block refused for `LEI_NOT_RECORDED`: the filing prints a CIN and an ISIN but no
LEI, and the LEI registries were unreachable. This bundle records the follow-up attempt after an LEI was supplied
by the operator, and states precisely how much of the identity chain could be verified and how much could not.

## The distinction that matters

Three different questions are asked of an issuer, and only the first is answered here:

| Question | Answered by | Status here |
| :--- | :--- | :--- |
| Is the entity the documents say it is? | this bundle | **ESTABLISHED** — five internal identifiers agree |
| Is the LEI genuinely the issuer's, per its registrar? | the LOU / GLEIF record | **NOT VERIFIED** — source unreachable |
| Is the issuer fit for a qualified observation? | W11-DE gate + W11-DI extraction | **NOT ENTERED** — 3 of 9 inputs, gate not entered |

Conflating these is how a programme talks itself into a certification it has not earned.

## Files

| Path | What it is |
| :--- | :--- |
| `README.md` | this file |
| `identity-verification.json` | machine-readable verification record with per-claim status |
| `sources/README.md` | why the four supplied URLs produced no archived bytes |

## Retrieval status of the four supplied sources

All four were attempted from this environment on 2026-12-04 and **all four failed at the TLS connect with
`ECONNRESET`**, while control hosts returned `HTTP 200`. This is the same egress allowlist W11-DG measured
(identity 0/3, documents 0/6). **No bytes were obtained from any of them and none are archived here.** Nothing in
this bundle was reconstructed from memory of what those pages are believed to contain.

## To complete the LEI verification

A person or process with egress to `lei.bloomberg.com`, `api.gleif.org` or the IHCL investor site must download
the record and place it under `sources/` with its URL, retrieval date and SHA-256. The manifest field
`issuer.leiVerifiedBy` names whoever performs that act. It was not performed here, and it is not back-filled.

## Owner-approved provenance distinction (subsequent documentation)

The statements above preserve the original `2026-12-04` review snapshot, including its unreachable-source and
`NOT VERIFIED` language; they must not be read as denying the later archive. The intake manifest's issuer block
retains its historical Bloomberg URL, `2026-12-04` date and operator-supplied, not-independently-retrieved
attribution. The identity record's `governedIdentity.issuer` instead describes the later `2026-12-07` GLEIF
Golden Copy archive and `W11-DJ-IDENTITY-04` attribution. Both refer to LEI `33580076CH5SBY5HWA22`; these are
separately recorded provenance claims, not a silent update to the historical manifest.

The archived record is `sources/gleif/33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json` (3,094 bytes;
SHA-256 `a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914`). Its registry fields identify
managing LOU `335800FVH4MOKZS9VH40` and registered/validated CIN `L74999MH1902PLC000183`. The record publishes
the LOU's validation assertion; it is not independent MCA verification or independent corroboration of Bloomberg.
`sources/gleif/custody.json` describes operator acquisition and records that the initial operator-reported digest
had **65 characters** and was not a valid SHA-256; the digest above was re-derived from archived bytes. Matching
local hashes do not independently authenticate the original download.

The evidence-owner-approved distinction is recorded here as requested; see
`handoff/banking-v3-blueprint/local-sidecar/IHCL-LEI-RECONCILIATION.md` for the prior review note and claim
locators. Its earlier "no owner sign-off recorded" wording describes the note before this approval, not a separate
claim about the owner's identity or date. Neither source record has been rewritten. The intake issuer block does
not contain an ISIN, so the sidecar join's ISIN comparison remains **UNVERIFIED**; the identity record's own filing
claims are not changed. The join and wrapper remain **WITHHELD**: this documentation does not establish listing
identity, action coverage, financial periods, market data, qualification or readiness.
