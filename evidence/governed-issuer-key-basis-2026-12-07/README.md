# Governed issuer key basis (2026-12-07)

`probe-isin-to-issuer-2026-12-07.json` is the ISIN → `issuerId` mapping of the governed identity set at
`C:\iips-data\investment\identity`, and it exists because the W15 packages were keyed wrongly.

## Why it was needed

Both W15 packages name issuers `IN:EQISIN:<ISIN>`. The governed identity set does not: of its 65 issuers,
**64 are keyed `IN:CIN:<CIN>`** and exactly one — Bank of Baroda, `IN:EQISIN:INE028A01039` — is keyed by
equity ISIN. So for 64 of 65 rows the packages carried an `issuerId` the governed set does not have, while
`securityId` and `listingId` matched exactly. The equity-ISIN form is also where the first ASK correction's
wrong assumption came from: it is a real key style in this roster, just not ASK's.

## Where the mapping comes from

An **operator-reported, read-only** probe of the published set:

```
provision-identity.ts --verify-only --probe --data-root C:\iips-data --as-of 2026-11-27
```

`RESULT PASS`, `attestation READ_ONLY`, probe class `DECLARED_IDENTIFIER_SELF_CONSISTENCY`,
**131 observed / 131 resolved / 0 unresolved / 0 `ISSUER_KEY_CONFLICT`** — one observation per roster
security (ISIN path) and one per listing (exchange/symbol path).

The 65 ISIN → issuer pairs are transcribed from that output. Two independent checks on the transcription:

- the ISIN set here is **identical** to the security set of
  `evidence/w15-candidate-o1-roster-impact-2026-12-07/identity-sources/reconstructed-roster.json`;
- the counts reconcile (65 = 64 CIN + 1 equity-ISIN), the 65 issuer IDs are distinct, and the single
  equity-ISIN key is its own ISIN.

`tests/investment/governedIssuerKeyBasis.test.ts` pins all of that, including the artifact's own statement
that it is transcribed rather than machine-captured here.

## What it does and does not establish

- **Does:** name the issuer key the governed set actually uses for each of the 65 securities, which is what
  lets the W15 successor package carry governed IDs (see that package's README for the 64-row composition).
- **Does not:** read holdings, prove coverage of any portfolio or broker surface, or say anything about the
  2,388-issuer runtime roster under `H:\IIPS\runtime\…`, which this probe never touched.
