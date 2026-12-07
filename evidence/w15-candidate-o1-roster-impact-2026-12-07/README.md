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

**Issuer key basis.** The frozen record names issuers `IN:EQISIN:<ISIN>`, which is not the form the
governed identity set uses. The issuer IDs here therefore come from a read-only probe of the governed set
(`--verify-only --probe`, 2026-12-07, **131 observed / 131 resolved / 0 unresolved / 0 issuer-key
conflicts**), transcribed to
`evidence/governed-issuer-key-basis-2026-12-07/probe-isin-to-issuer-2026-12-07.json`: **64
CIN-keyed and 1 equity-ISIN-keyed** (Bank of Baroda). Every `issuerId` below is
an ID the governed set actually carries.

**64 of the 65 rows carry an issuerId different from the frozen record**,
and the composition matters: **63** previously-resolved rows are pure key-basis
re-expressions — same security, same listing, same state, same resolution basis, only the key form differs — plus
**1** row the frozen record left unresolved (ASK, whose correction this package is),
whose issuerId goes null → governed key. The remaining **1** rows keep
the frozen issuerId as it stands (Bank of Baroda, whose governed key is itself the equity-ISIN form).

**A key-basis re-expression is not an identity regression.** Resolution drift against the frozen record is
**0**; the only row whose resolution changed is ASK
(`AMBIGUOUS_LISTING` → `IN:BSE:544022:B:EQUITY`), which is the accepted correction. The roster label names the
handoff this package stands in for and says what it is: `Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06 (W15 successor reconstruction: records rebuilt from the frozen outcomes record, issuer keys from the governed identity set; not the handoff bytes)`.

`effectiveFrom` on every listing is the sealed observation date. It is **not** a listing-history
date: no listing-history evidence is in the repository, and this package is valid at its as-of date
only. It is not a substitute for a roster-sourced run.

## ASK Automotive

| Field | Value |
|---|---|
| ISIN | `INE491J01022` |
| Issuer | `IN:CIN:L34300DL1988PLC030342` (CIN `L34300DL1988PLC030342` — CIN-keyed in the runtime records) |
| NSE listing (retained) | `IN:NSE:ASKAUTOLTD:EQ:EQUITY` |
| BSE listing (added) | `IN:BSE:544022:B:EQUITY` — scrip `544022`, group `B`, effective **2023-11-15** (owner-supplied) |
| Resolution here | `RESOLVED` → `IN:BSE:544022:B:EQUITY` (basis `ISIN`, seriesVariantUsed `-`) |

The broker series `B` is answered by the BSE group `B` listing as an **exact** series match. No
`seriesVariants` declaration is used on the NSE listing: the NSE listing is retained on its own
terms and is not a substitute for the BSE listing.

### Preserved source conflict — not resolved away

Three records touch ASK and all three are retained. Only the first is a source record:

1. **Broker export — the only source record.** `evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv`
   reports `ASKAUTOLTD, INE491J01022, Exchange = NSE`. Its `Exchange` column is the venue of the broker's
   own holding line, so it can neither witness nor deny a BSE listing — it simply carries no BSE field.
   This is why the frozen package never established a BSE listing. Preserved unchanged; not treated as
   the venue authority.
2. **Synthetic fixture — NOT evidence.** `frontend/server/market-data/w06CoverageHandoff.test.ts:145`
   (`makeAskAutoAmbiguousItem`) is a hand-written stub in a suite whose own header reads *"Strictly
   offline: uses synthetic/stubbed fetch handlers"*. Its `IN:BSE:544022:EQ:EQUITY` string is a test
   constant: it establishes nothing, it is not a Dhan capture, and it is not the source of this
   package's scrip code. It also records the BSE series as `EQ`, which conflicts with the confirmed
   group `B`; that conflict is preserved here rather than resolved.
3. **Owner confirmation.** Scrip `544022`, group `B`, effective `2023-11-15`. This is the authority for
   the BSE row. A security has one BSE group at a time, so `B` is emitted and `EQ` is not.

## Files

`identity-sources/` (reconstructed roster, listing map, corporate actions) · `resolver-input-65.json` (frozen input,
copied byte-for-byte) · `outcomes-65.json` · `outcomes-65.csv` · `execution-log.txt` ·
`manifest.json` · `SHA256SUMS.txt`.
