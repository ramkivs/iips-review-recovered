# 31 — W20 resolved: the instruments ARE in the vendor master. Doc 30 is wrong.

**Date:** 2026-12-14 (UTC)
**Evidence:** `master-search-20261214T085654Z.json`
**Supersedes:** doc 30 (attribution to provider-side absence), doc 25 (provider has no record), doc 24 §3 (mapping succeeded → reframed).

---

## 1. What the vendor's own master says

Both ISINs are present in `evidence/dhan-p7/source/api-scrip-master-detailed.csv` — **the official Dhan
instrument master**, not a derived corpus, not B06's assessment extract:

```
NSE,E,14667,INE157H01023,EQUITY,,KMSUGAR,K M SUGAR MILLS LTD,KM Sugar Mills,ES,EQ,1.0,...,NA,A,...
NSE,E,21362,INE170V01027,EQUITY,,SALASAR,SALASAR TECHNO ENGG. LTD.,Salasar Techno Engineering,ES,EQ,1.0,...,NA,A,...
```

Against the **repository's own authoritative column contract**
(`dhan_instrument_master_parser.js:21-29`, `DETAILED_REQUIRED_COLUMNS`):

| column | KMSUGAR | SALASAR |
|---|---|---|
| `EXCH_ID` | **NSE** | **NSE** |
| `SEGMENT` | E | E |
| **`SECURITY_ID`** | **14667** | **21362** |
| **`ISIN`** | **INE157H01023** | **INE170V01027** |
| `INSTRUMENT` | EQUITY | EQUITY |
| **`SERIES`** | **EQ** | **EQ** |

Both rows also carry `BSE` listings (`532673`, `540642`, series `B`) in the same file.

---

## 2. This overturns three successive conclusions

| doc | claim | status now |
|---|---|---|
| 25 | "the provider has no instrument master record for either ISIN" | **wrong** — both present |
| 26 | withdrew 25 as overreach, left cause undetermined | **correct to withdraw**, but the corpus it doubted was indeed the wrong one |
| 30 | "provider-side absence, request correctly formed" | **wrong** — the provider has the scrip |

Doc 26 was right that B06's 2,250-record corpus was not the master. It was right that
`exactISINRecordCount: 0` proved nothing about the real master. **It just could not name the real
master's contents, and neither could I until this run.**

The 4,680-row registry count is now explained: it is built from this file.

---

## 3. So the contradiction is real, and it is the finding

**The vendor's master contains both instruments. The vendor's quote response contains no quote for
either.** Both are `NSE`, series `EQ`, with numeric ids `14667` and `21362`.

That is not a provider-side absence, and it is not a mapping gap. The request is correctly formed
(doc 30's control flow stands) and the instrument is correctly listed (this document). **Something
between "the scrip exists" and "the quote response includes it" is dropping these two.**

---

## 4. What I can and cannot say about column 21

Column 21 reads **`A`** on both rows. I have **not** established what `A` means, because:

- the parser's `DETAILED_REQUIRED_COLUMNS` does not include a status column;
- no header row for this file is in the IRR repository — the CSV lives on `H:`;
- the script's token scan found `ACTIVE` and `LISTED` **elsewhere in matching lines**, mostly in
  the *D05 BSE export* lines, not on these two master rows.

**So I am not claiming `A` means "active".** That would be exactly the substring-style inference this
cycle has already punished. What is established without interpretation: the rows exist, on `NSE`,
series `EQ`, with numeric ids. The `A` is reported, not read.

If `A` does mean active, the contradiction in §3 is sharper. If it means something else, the rows are
still present and still not quoted. **Either way the two rows are in the master**, which is the fact
that overturns doc 30.

---

## 5. Where W20 now stands

| item | state |
|---|---|
| Is the instrument in the vendor master? | **yes — NSE, EQ, ids 14667 / 21362** |
| Is the request correctly formed? | **yes** (doc 30, control flow) |
| Does the vendor return a quote? | **no** |
| Why not? | **not determined, and no longer attributable to either "provider lacks it" or "mapping gap"** |
| Gate | **`BLOCKED / DENOMINATOR_INDETERMINATE`**, 63/65 — **unchanged** |

The two explanations this cycle spent seven documents choosing between are **both dead.** What remains
is a genuine defect: a listed, mapped, active-looking NSE equity in the provider's own master is not
returned in a quote response that carries the correct segment block.

---

## 6. The next probe, and why it is different from the last five

Every previous probe asked a question whose answer lay **outside** this system. This one does not.

`selectDhanQuote` receives `callResult.value.dto` and looks in `dto.data['NSE_EQ']`. The master says
the id is `14667`. **If the vendor keys that block by a different id for this scrip** — a different
series encoding, an exchange-prefixed form, or an id that differs from the master snapshot's — the
lookup misses while the scrip is genuinely present.

**That is testable from within IRR with zero spend:** the raw `dto` is already discarded by the time
the error surfaces, but `INSTRUMENT_NOT_IN_RESPONSE` is produced *after* a real response parsed. One
bounded capture of `dto.data.NSE_EQ` key names for a **single request** — no quota-relevant cost
beyond one quote attempt — would show whether key `14667` is absent or present-and-differently-keyed.

I am not writing that script yet. It needs the keys, and the honest way to get them is to confirm
whether IPD already logs the parsed dto anywhere before I add another instrument.

---

## 7. The pattern, one more time

This is the seventh defect in this cycle, and the first six were mine. This one is the *sixth
successive time* a conclusion was drawn from a dataset that was not the authoritative one:

- B06's 2,250-record content corpus, presented as the provider master (doc 25)
- a 4,680 count, presented as evidence about two specific rows (doc 30 §1)
- `exactISINRecordCount: 0`, presented as absence

**The authoritative artefact was on `H:` the entire time and the repository already contained its
column contract.** What finally found it was writing a script whose whole purpose was "search the
files, print what you find, interpret nothing" — and then reading its output instead of summarising it.
