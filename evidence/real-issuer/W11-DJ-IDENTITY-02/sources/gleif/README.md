# `sources/gleif/` — raw-byte custody for the IHCL LEI record

**Status: `CUSTODY_VERIFIED`.** The raw GLEIF response is archived here byte-for-byte. This is the first file in
this bundle that came from outside the repository.

## Contents

| File | Role |
| :--- | :--- |
| `33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json` | **The evidence.** Raw bytes, unmodified. |
| `custody.json` | Metadata: digest, size, retrieval record, LOU identity, claim boundaries. |
| `README.md` | This file. |

**3094 bytes · SHA-256 `a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914`.** No BOM, no CRLF, no
trailing newline, no re-indentation, no extraction. It was copied to this path and hashed; it was never parsed
and rewritten.

The archive may be re-verified at any time:

```powershell
Get-FileHash .\33580076CH5SBY5HWA22.gleif-lei-record.2026-12-07.json -Algorithm SHA256
```

## Why the sandbox could not have produced it

`curl`, `python3 urllib` and `node fetch` all fail against `api.gleif.org` from this environment at the TLS
connect with 0 bytes, while control hosts answer 200. The one channel that works — the Arena fetch proxy —
**re-serialises the payload**, and hashing a re-serialisation certifies the proxy, not GLEIF. The bytes here
came from the operator's Windows machine over its own egress and were verified against the operator's reported
size before archiving.

That is also why the operator's first reported digest mattered: it was **65 characters**, not a valid SHA-256,
and differed from the real digest only by a transposition (`…e6af8f1…` vs `…e6f8af1…`). The digest recorded
everywhere is the one derived from these bytes. The 65-character string is kept in `custody.json` as a
documented transcription error.

## The LOU is not Bloomberg

`managingLou` = **`335800FVH4MOKZS9VH40` — LEGAL ENTITY IDENTIFIER INDIA LIMITED** (`U74900MH2015PLC268921`), a
domestic Indian LOU. Confirmed by retrieving that LOU's own record, **not** inferred from the shared `3358`
prefix.

## What may and may not be claimed

- ✅ *The managing LOU asserts that it validated the LEI against the MCA using CIN `L74999MH1902PLC000183`.*
- ✅ *GLEIF publishes that assertion in a dated Golden Copy record, hashable and now hashed.*
- ✅ *The LEI was live — `ISSUED`, `ACTIVE`, renewal due 2027-08-06 — at `lastUpdateDate` 2026-07-14.*
- ❌ *"The MCA verified this LEI to GLEIF."* The MCA is the authority referenced, not the speaker.
- ❌ *"GLEIF independently corroborates Bloomberg."* GLEIF aggregates the LOU's own submission.

The correct framing is narrow and still useful: the LEI↔CIN link no longer rests on the operator. It rests on a
published, dated, hashed registry record. That is the gap `BLOCKER-IDENTITY-01` named, and it is now closed.
