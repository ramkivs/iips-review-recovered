# 26 — W20 correction: what the resolve probe actually proved

**Date:** 2026-12-14 (UTC)
**Evidence:** `resolve-20261214T082043Z.json`; raw body from `resolve-20261214T081553Z.json`
**Supersedes:** doc 25 §1's prediction, and the "QUALIFIED" row of doc 25 §4's reading table.

---

## 1. The prediction was wrong, and the record has to say so first

Doc 25 §4 fixed the readings before the call:

| predicted | actual |
|---|---|
| `UNRESOLVED` → chain breaks here too | — |
| `QUALIFIED` → a mapping exists and the quote response drops it; worse defect | **this happened** |

Both identities returned **`QUALIFIED`** in 10 ms and 4 ms:

```
g2:36  INE157H01023  NSE  →  securityIdentity.securityId = ISIN:INE157H01023:EQ  (NON_AUTHORITATIVE)
g2:51  INE170V01027  NSE  →  securityIdentity.securityId = ISIN:INE170V01027:EQ  (NON_AUTHORITATIVE)
provenance: authority=IPD  mode=SNAPSHOT  dataVersion=ipd-p4-identity-http
```

Doc 25 predicted absence would show up here. It did not. **That prediction is withdrawn.**

---

## 2. But the reading I attached to `QUALIFIED` was also wrong, and this is the important part

Doc 25's table said `QUALIFIED` means *"a mapping EXISTS and the quote response drops it — a
different and worse defect"*. That framing assumed the resolve route exposes the **provider's
instrument identity**.

**It does not.** Read the response:

```json
{
  "securityIdentity": {
    "securityId": "ISIN:INE157H01023:EQ",
    "isin": "INE157H01023",
    "series": "EQ",
    "isinAuthority": "NON_AUTHORITATIVE"
  },
  "isinAuthority": "NON_AUTHORITATIVE"
}
```

`securityId` here is the **canonical D114 ISIN identity** — the same string IRR already sent.
There is **no numeric Dhan security id** anywhere in the response. `NON_AUTHORITATIVE` is
governed-roster vocabulary.

So `QUALIFIED` proves:

> the **identity/roster mapping** for these two ISINs is intact and resolves cleanly.

It does **not** prove:

> that a **provider (Dhan) instrument id** exists for them, or that the quote request carried
> one.

Confirming there is no other route that would expose the provider id: `dhanSecurityId` appears
nowhere in the IRR server outside a synthetic test fixture, and the W-24 trace ring carries no
instrument identity. **The numeric provider id is not observable from IRR at all.**

That is the correction. My reading table converted "identity resolution works" into "a mapping
to the provider exists" — **a step the evidence does not support.**

---

## 3. What the two observations together actually say

They are not contradictory. Both are true:

| probe | result | what it establishes |
|---|---|---|
| identity/resolve | `QUALIFIED` | the governed roster maps both ISINs; it always did (`identityUnresolved: 0` in every capture) |
| POST /quotes | `INSTRUMENT_NOT_IN_RESPONSE`, 118 ms | a parsed Dhan response arrived and contained **no quote block** for the requested instrument |

The resolve probe told us something we already knew from `identityUnresolved: 0`. It did not add
a new fact about the provider. **Doc 25 §4 presented it as the check that would decide ownership
of the residual. It does not decide that**, because it cannot see the layer where the question
lives.

---

## 4. So where the residual actually sits, stated without overreach

`selectDhanQuote` reaches `INSTRUMENT_NOT_IN_RESPONSE` only after `dto.data[segment]` parsed, and
only when `segmentBlock[securityId]` is absent (`dhan_dto.js:137-141`).

Two sub-cases survive, and **from IRR they are indistinguishable**:

**(a)** IPD resolved a numeric Dhan id, sent it, and Dhan's response omitted that key
→ a provider-side absence.

**(b)** IPD could not resolve a numeric id and the outbound request carried something Dhan
does not recognise → a mapping gap between the governed roster and the Dhan instrument master.

B06's `exactISINRecordCount: 0` for both ISINs supports **(b)**. But I have to be precise about
what that corpus is, and doc 25 was not:

> B06 assessed a **2,250-record corpus** (`BATCH-D05-TIER2-BROAD-UNIVERSE-2026-09-22-001`,
> `OFFLINE_BOOTSTRAP`). That is the **identity-assessment master**. It is **not established**
> that this is the same instrument master IPD uses to resolve provider ids at quote time.

So `exactISINRecordCount: 0` is strong evidence that these ISINs are outside *that* corpus. It is
**not** proof that they are outside the corpus IPD quotes from. Doc 25 said "the provider has no
instrument master record for either ISIN" — **that is stronger than the evidence, and it is
withdrawn.**

---

## 5. What would actually settle it

One of these, none of which IRR can produce:

1. **The Dhan instrument master as IPD holds it**, searched for both ISINs. Decides (a) vs (b)
   directly.
2. **IPD's outbound request for these two companyIds** — the numeric id it put on the wire, or
   its failure to produce one.
3. **The vendor's instrument listing** for `INE157H01023` and `INE170V01027` in `EQ`, which would
   also answer whether the scrips are still listed at all.

None of these is a quota question, a pacing question or a freshness question. They are lookups in
systems I do not have.

---

## 6. What this changes about closing W20

Nothing about the outcome. `unknownInE === 0` still cannot be reached while these two return no
quote. The ceiling is still 63 of 65 on the last capture, 64 of 65 at absolute best.

What changes is **the sentence attached to it**. The honest record is now:

> 63 of 65 eligible identities valued. `g2:36` (KMSUGAR) and `g2:51` (SALASAR) return no quote
> from the provider on an untouched budget, while their identity resolution succeeds
> (`QUALIFIED`, `identityUnresolved: 0`). Whether the provider lacks these instruments, or IPD
> lacks a provider id for them, is **not determined** — both would present identically at this
> boundary, and the numeric provider id is not observable from IRR.

That is weaker than doc 25 and it is what the evidence supports.

---

## 7. Two of my own errors, recorded because the pattern matters

- **Doc 25 predicted `UNRESOLVED`.** It was `QUALIFIED`. A prediction fixed in advance is only
  useful if the miss is recorded, so here it is.
- **Doc 25's reading table equated "identity resolves" with "provider mapping exists".** Those
  are different layers. The table was written before the call and was still wrong, because the
  error was in what I believed the route *returned*, not in what I believed the result *meant* —
  and no amount of pre-committing a reading fixes a wrong model of the response shape.

This session has now produced five defects with one root: **assuming a response shape instead of
reading it.** Storing `rawBody` is what finally surfaced both this one and the previous one.
