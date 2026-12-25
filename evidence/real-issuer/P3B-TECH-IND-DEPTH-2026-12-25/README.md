# PR-3B — Deeper `Technology` & `Industrials` Staging (No V5 Build, `2026-12-25`)

Additive, SHA-256-pinned skeleton staging extending `Technology` (beyond `INFY`) and `Industrials` (beyond `KEC`), stacked on **PR #930** (`arena/1ade3677-iips-review-recovered`, base `28bf155f3387ad9b83eee4a5338f8704eddca684`).

- **Mode:** **SKELETON STAGING ONLY — NO V5 BUILD**, no synthetic backfills, no raw PDFs/CSVs/ZIPs/HTML added to `main` or this branch.
- **Guardrails held:** PR #930 remains `OPEN` / unmerged; `authorizationRecords.ts`, prior O3 records, `PA-W11-VER-01`, active V5 baseline (`sha256:295ae099…`), `main`, and `IIPS_G3_DATABASE_PATH` untouched.

## Remote Custody Re-Hash (`58/58` Objects, `0` LFS Pointers)

| Sector | Remote Branch & Tip SHA | Objects | FY24–FY26 Depth PDFs | Key Deduplication / Exclusion Rules |
|---|---|---:|---:|---|
| `Technology` | `origin/evidence/technology-intake-raw` (`d4a6f5d386fb`) | `32` (`0` LFS) | `9` (`HCLTECH`, `PERSISTENT`, `TECHM`) | **Skipped `3` HTML press releases** (`TechM_Q4_FY{24,25,26}_Press_Release.html`); `3` existing `INFY` PDFs not restaged; `14` quarterly/fact-sheet PDFs cataloged; `3` shared Bhavcopy ZIPs referenced via `shared-bhavcopy-index.json` |
| `Industrials` | `origin/evidence/industrials-intake-raw` (`81eb71d7c897`) | `26` (`0` LFS) | `9` (`CUMMINSIND`, `SIEMENS`, `TCI`) | **`7/7` side-by-side `.csv` + `.csv.zip` pairs deduplicated** (verified `inner == csv` exact SHA-256); `4` shared ZIPs referenced via `shared-bhavcopy-index.json` (not re-pinned); `3` Sep-end ZIPs pinned; `3` FY23 PDFs cataloged out-of-scope |

### Skipped `Technology` HTML Press Releases (Exact SHA-256s)
- `TechM_Q4_FY24_Press_Release.html` (`164,974` B) — `sha256:ea7d515dabec0cbeedeb58a5e37d798ca915ab8f2da571fc7dfa16bdc7a2f84b` *(skipped)*
- `TechM_Q4_FY25_Press_Release.html` (`174,101` B) — `sha256:759dddae26267f9e55ff437da31532898b42f61e7472314602aed853ecbd7213` *(skipped)*
- `TechM_Q4_FY26_Press_Release.html` (`167,051` B) — `sha256:46547c01627e3bbd0a57a13d4875435fc26f6848752efbe3353470f95d162fa7` *(skipped)*

### Staged Skeletons (`ingest-input/`, `6` issuers)

- **`hcltech`** (`Technology`, `it-services`, `IN:ISIN:INE860A01027`, `PENDING_ISSUER_KEY:HCLTECH`) — `3` FY24–FY26 PDFs; confirm software-products segment split.
- **`persistent`** (`Technology`, `it-services`, `IN:ISIN:INE262H01021`, `PENDING_ISSUER_KEY:PERSISTENT`) — `3` FY24–FY26 PDFs; FY24 share count post-split (`154.05M`, INR 5 FV).
- **`techm`** (`Technology`, `it-services`, `IN:ISIN:INE669C01036`, `PENDING_ISSUER_KEY:TECHM`) — `3` FY24–FY26 PDFs (`3` HTML press releases skipped).
- **`cummins`** (`Industrials`, `capital-goods`, `PENDING_ISIN:CUMMINSIND`, `PENDING_ISSUER_KEY:CUMMINSIND`) — **ISIN conflict flagged:** worksheet `INE049A01027` vs `extraction-read1.json` `INE298A01020`.
- **`siemens`** (`Industrials`, `electrical-equipment`, `PENDING_ISIN:SIEMENS`, `PENDING_ISSUER_KEY:SIEMENS`) — **18-month FY26 transition** (`2024-10-01` → `2026-03-31`); worksheet `isin: null` vs `extraction-read1.json` `INE003A01024`.
- **`tci`** (`Industrials`, `transportation`, `PENDING_ISIN:TCI`, `PENDING_ISSUER_KEY:TCI`) — decision point `D-INT-1` pending; worksheet `isin: null` vs `extraction-read1.json` `INE688A01022`.

Shared Bhavcopy ZIPs (`20230331`, `20240328`, `20250328`, `20260330`) are referenced via `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/shared-bhavcopy-index.json` instead of being re-pinned. See `digests.json` for SHA-256 digests of every staged file.
