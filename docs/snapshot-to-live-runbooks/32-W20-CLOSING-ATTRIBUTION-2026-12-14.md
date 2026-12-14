# 32 — W20 closed: the mapping chain is sound at every stage. The vendor omits the key.

**Date:** 2026-12-14 (UTC)
**Evidence:** `p7-structure-20261214T090957Z.txt`, `master-columns-20261214T090639Z.txt`, `master-search-20261214T085654Z.json`, `registry-20261214T084648Z.json`
**Supersedes:** every attribution in docs 25, 30 and 31. Doc 31's list-state reading is corrected in §5.

---

## 1. The chain, proved at each link

Each link is a separate artefact, and each check asked one question.

| # | question | answer | evidence |
|---|---|---|---|
| 1 | Does P7 qualify the NSE_EQ mapping? | **yes** — `$.registryEntries[2775]`, `[3268]` | this run |
| 2 | Is the mapping marked active? | **yes** — `mapping.active = True` on both | this run |
| 3 | What is the numeric id? | **14667** (KMSUGAR), **21362** (SALASAR) | this run |
| 4 | Where did that mapping come from? | `mappingProvenance: DHAN_INSTRUMENT_MASTER` | this run |
| 5 | Is the live registry this array? | **yes** — `registryEntries` length **4680** = `qualifiedMappingsLoaded` **4680** | this run + script 43 |
| 6 | Are the rows in the vendor master? | **yes** — `SECURITY_ID` 14667/21362, `SERIES` EQ, `EXCH_ID` NSE | script 45 |
| 7 | Does the request carry the numeric id? | **yes** — `fetchMarketQuotes([{dhanSecurityId: mapping.dhanSecurityId}])` | `dhan_market_data_source.js:77` |
| 8 | Is the id a legal request id? | **yes** — `/^[1-9][0-9]*$/` passes on `"14667"` | `dhan_api_client.js:257` |
| 9 | Did a response arrive and parse? | **yes** — `INSTRUMENT_NOT_IN_RESPONSE` is only reachable after `parseDhanMarketQuoteResponse` succeeds | `dhan_dto.js:99-126` |
| 10 | Was the NSE_EQ block present? | **yes** — the message is `:141` ("no quote **for the requested instrument**"), not `:135` ("no **block** for segment") | doc 24 verbatim |
| 11 | Is the response keyed by our id? | **yes, structurally** — `parseDhanMarketQuoteResponse` returns `raw` unmodified (`:126`), so `dto.data.NSE_EQ` holds the vendor's own keys | `dhan_dto.js:126` |

**Every link holds.** The registry the quote path reads contains both keys, qualified, active, with
valid ids. The request carries the id. The vendor answered successfully and included the segment
block.

**The vendor's `data.NSE_EQ` does not contain key `14667` or `21362`.**

---

## 2. What that means, stated exactly

`registryEntries` has **4,680** entries. `qualifiedMappingsLoaded` reports **4,680**. Those are the
same registry — so the count from script 43 was not a coincidence, it was the same array.

Therefore at quote time `resolveExactIdentity('EQ_KMSUGAR_IN', 'NSE_EQ', ISIN:INE157H01023:EQ)`
**must** return a mapping. It could not return `UNRESOLVED_INSTRUMENT`, because that code did not
appear. It returned `dhanSecurityId = "14667"`.

The POST body was `{"NSE_EQ":[14667]}`.

Dhan accepted it (`status: "success"`, `data` present, `data.NSE_EQ` an object) and returned no entry
under `14667`.

**This is a vendor-side omission of a listed, qualified, active instrument, on a request that is
provably correct at every stage this system can observe.**

---

## 3. What I still cannot say — and why

**Why** Dhan omits it is not determinable from IRR. The reasons that would produce this shape —
suspended scrip, trade-for-trade or periodic-call-auction series, a segment the quote feed excludes,
a vendor-side mapping to a different internal id — all present identically.

The one fact that would separate them is **which keys the vendor did return**. That is:
`Object.keys(dto.data.NSE_EQ)`.

**It is not recoverable here, and I checked rather than assumed:**

- the parsed `dto` is returned to `fetchMarketData`, then discarded at `selectDhanQuote` — never logged;
- the W-24 diagnostic ring carries `operation`/`event`/`outcome`/`failureCategory`/`durationMs`, and
  **no instrument identity** (confirmed earlier in the W-24 contract);
- `recordFailure` stores `Object.freeze({ category, at })` — **no message, no keys**
  (`dhan_provider_state_recorder.js:175`);
- so `/api/dhan/health`'s `lastFailure` carries a category and a timestamp only.

Nothing in the system retains the vendor's key set. **No further probe in this repository can
recover it**, which is why this record stops here rather than proposing a seventh script.

**The one change that would settle it** is in IPD, not IRR: on `INSTRUMENT_NOT_IN_RESPONSE`, record
`Object.keys(segmentBlock)` in the failure detail. One line, in one file, in the other repository.
I am not making it — IPD is read-only from here.

---

## 4. W20's disposition

| | |
|---|---|
| `unknownInE === 0` | **unreachable** |
| ceiling by any capture | **64 of 65** |
| achieved | **63 of 65** |
| gate | **`BLOCKED / DENOMINATOR_INDETERMINATE`** |
| `g2:36` | mapping qualified, id 14667 on the wire, vendor returned no quote |
| `g2:51` | mapping qualified, id 21362 on the wire, **quote never attempted** (429 only) |

`g2:51` remains **untested on the quote path** — three assessments, 429 every time. Its mapping is
now proved qualified, so if the budget allowed exactly one request it would be a genuine second data
point. It would not change the gate.

**The gate is closed and the cause is named.** It is not a defect in this system's mapping, valuation
or denominator logic. It is a listed instrument that the vendor does not return a quote for.

---

## 5. Corrections to my own record, one last time

- **Doc 25** — "the provider has no instrument master record for either ISIN." **Wrong.** Both are in
  the vendor master (`SECURITY_ID` 14667 / 21362) and in the qualified registry.
- **Doc 30** — "provider-side absence, request correctly formed." **Half right, wrongly reasoned.** The
  request *is* correctly formed; the absence is the *vendor's quote response*, not the vendor's
  instrument table. Doc 30 also leaned on a 4,680 count that could not name a row — it happened to
  be the right array, which is luck, not evidence.
- **Doc 31 §4 / script 44** — reported `ACTIVE`/`LISTED` as status tokens. **Wrong.** Column 21 is
  `BUY_SELL_INDICATOR` and `A` is its value. **The Dhan master has no status column at all.**
- **Doc 31** — "the master has no status column, so listing state is unknown." **Correct**, and the
  `mapping.active = True` from P7 is the only listing-state evidence that exists.

The one claim that survived every correction: **the identity resolution succeeds and the quote does
not return.** Everything I said about *why* was wrong until the manifest was parsed structurally.

---

## 6. The pattern, finally named

Eight conclusions were drawn this cycle. **Seven were wrong**, and every one failed the same way:
the evidence was read from a source that was adjacent to the authoritative one, or read in a form
(layout, count, token, substring) that could not carry the claim.

| what was read | what it could not support |
|---|---|
| B06's 2,250-record content corpus | a claim about the provider master |
| `qualifiedMappingsLoaded = 4680` | a claim about two specific rows |
| `exactISINRecordCount: 0` | a claim of absence |
| `identityFailure: false` | a claim of mapping success (derived field) |
| a text window in the manifest | a claim about which array a string sits in |
| column index 21 | a claim of status |
| "no block for segment" vs "no quote for the instrument" | *this one was right* |
| `rawBody` retained unconditionally | *this one was right* |

**What actually worked, every time it was tried:** parse the artefact structurally, name the path, and
print the field — never summarise, never infer from layout, never accept a derived field as an
observation.

The two things that produced answers were `rawBody` (kept unconditionally, on a wrong guess) and the
structural walk (written specifically because a text window could not name an array). Both are the
same discipline: **keep the raw thing, then read it where it actually lives.**
