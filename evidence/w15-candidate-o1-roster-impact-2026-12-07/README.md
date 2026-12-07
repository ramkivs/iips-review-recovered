# W15 successor 65-holding identity package — 2026-11-27

Successor to the frozen package at `evidence/w15-candidate-o1-roster-impact-2026-11-27/`, which is
**not modified** by this one. It exists because the frozen package recorded ASK Automotive as
`AMBIGUOUS_LISTING` (broker series `B`, no listing), and the venue-selection correction now resolves
it to its BSE listing.

## What this package is

| | |
|---|---|
| Rows | 65 |
| Resolved | 65 |
| Unresolved | 0 |
| ASK | `RESOLVED` → `IN:BSE:544022:B:EQUITY` |

## Provenance — read before quoting any figure

The identity source set in `identity-sources/` is **reconstructed from the frozen package's own
outcome record**, not from the runtime roster. The revision-4/5 roster
(`H:\IIPS\runtime\iips-data\investment\identity`, rosterVersion `sha256:4baa4e59…e7199`, 2388
issuers/securities/listings) is a host artifact that is not published in this repository. For each of
the 64 rows that resolved, the frozen `outcomes-65.json` carries the `issuerId`, `securityId` and
`listingId` the runtime roster produced; those recorded identities are what this package rebuilds.
No identity here is invented, and every rebuilt listing carries its provenance in `sourceRef`.

`effectiveFrom` on every listing is the sealed observation date. It is **not** a listing-history
date: no listing-history evidence is in the repository, and this package is valid at its as-of date
only. It is not a substitute for a roster-sourced run.

## ASK Automotive

| Field | Value |
|---|---|
| ISIN | `INE491J01022` |
| NSE listing (retained) | `IN:NSE:ASKAUTOLTD:EQ:EQUITY` |
| BSE listing (added) | `IN:BSE:544022:B:EQUITY` — scrip `544022`, group `B` |
| Resolution here | `RESOLVED` → `IN:BSE:544022:B:EQUITY` (basis `ISIN`, seriesVariantUsed `-`) |

The broker series `B` is answered by the BSE group `B` listing as an **exact** series match. No
`seriesVariants` declaration is used on the NSE listing: the NSE listing is retained on its own
terms and is not a substitute for the BSE listing.

### Preserved source conflict — not resolved away

Two records disagree about ASK and both are retained verbatim:

1. `evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv` reports
   `Exchange = NSE` for `ASKAUTOLTD`. This is why the frozen package never established a BSE listing,
   and it is why the BSE row here rests on the owner's confirmation, not on the broker export. The
   CSV is preserved unchanged; it is not treated as the authority for the venue.
2. The W06/P7 dual-listing evidence records the BSE listing as `IN:BSE:544022:EQ:EQUITY` (series
   `EQ`). The owner-confirmed BSE group is `B`, which is what this package emits. The `EQ` form is
   preserved here as a conflicting source record and is **not** emitted; a security has one BSE group
   at a time, and the two records cannot both be true.

## Files

`identity-sources/` (reconstructed roster, listing map, corporate actions) · `resolver-input-65.json` (frozen input,
copied byte-for-byte) · `outcomes-65.json` · `outcomes-65.csv` · `execution-log.txt` ·
`manifest.json` · `SHA256SUMS.txt`.
