# AU Small Finance Bank Q2 FY27 — real-evidence partial acceptance run

**Result: WITHHELD (0 ready, 1 withheld).** This is an actual compiler run using partial local evidence, not a complete real market-close acceptance and not an authentication, eligibility or valuation decision. No price-to-book or score is produced. The input configuration and partial adapters are research output, not authoritative datasets or synthetic test fixtures. Unverified values are deliberately null. Reproduce from the repository root:

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/compiler.py \
  --input handoff/banking-v3-blueprint/local-sidecar/real-au-q2fy27/request.json \
  --output-dir /tmp/au-q2fy27-replay
```

## Selection and sources

AU Q2 FY27 has a directly reported BVPS and standalone-scope lead: `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_Presentation.pdf` physical p10 reports BVPS ₹290; p1 contains the October 24, 2026 cover date claim and lists AUBANK/BSE scrip 540611. SHA-256 `db2152a53a5221df7576c2924a40878ce58a48de7856cbd96dd4e4a9c298a188`. `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_Results.pdf` p7 says no subsidiary/associate/JV and consolidation not applicable; SHA-256 `894f3251bafa9d60781c06ddb2ced762ee61c320a0a640608af7f6a28ad67b4e`. Source authenticity and exact BVPS numerator/share class remain unverified. The cover date is not independent dissemination proof. The period end is also recorded in `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv`, SHA-256 `4a26e2b4cc91f80c121f8e5c084487eafd37b7226db8ae62967f63a51674e54a`.

`handoff/consumer-e06-2026-12-13/reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV`, SHA-256 `137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99`, contains an AUBANK/BSE 540611/INE949L01017 row **dated 2025-05-30**, before this quarter. It is used only as a historical identification lead, not a quarter-matched EOD close, period-effective master or ordinary-share proof. The original PDFs and CSV were read to form adapters; the compiler itself reads only the JSON files below and does not independently validate their source claims.

## Exact compiler inputs

Paths below are relative to this directory; SHA-256 is over file bytes:

- `request.json`: `5d879baca1ba44a6fcaa384533522c62d22b06860ce830441ea425d4af660573`
- `security-master-partial.json`: `d7b396c94c54e10ab70c41508594103535188fe5ce758cf56f16b6327f9ec483`
- `bvps-partial.json`: `316fac8eb94fca3798bd02922415fd66a50b463b06f5ebe31850ae9881bf7183`

The join key is an internally assigned identifier, not external evidence. Both datasets have unknown capture dates and contain no asserted ordinary-share class. BVPS basis and observation date are null. As-of and market date are not chosen; the earlier 2025 close was not passed as a feed. `output/manifest.json` shows both partial adapters as LOADED because their JSON parsed; the `*_DATASET_UNAVAILABLE` exceptions reflect missing required descriptor metadata, not a contradiction.

## Exception comparison

Compare with the 19 distinct codes on this same issuer/quarter in `../banking-16-output/exceptions.json`:

- **Cleared (3):** `SCOPE_MISSING_OR_INVALID` (standalone lead from Results p7); `SECURITY_OR_LISTING_ID_MISSING` (historical identifier strings supplied, not validated for period); `BVPS_JOIN_KEY_MISSING` (internal join key supplied, not evidence).
- **Remain (16):** `AS_OF_MISSING_OR_INVALID`, `MARKET_DATE_MISSING_OR_INVALID` (no eligible selection supplied); `MARKET_FEED_UNAVAILABLE`, `FEED_ID_MISSING`, `FEED_PROVENANCE_MISSING`, `FEED_CAPTURE_DATE_MISSING_OR_INVALID`, `PUBLICATION_DATE_MISSING_OR_INVALID`, `PRICE_BASIS_UNKNOWN_OR_NOT_RAW`, `CURRENCY_MISSING_OR_NOT_INR`, `EXCHANGE_OR_SEGMENT_MISSING`, `SOURCE_KIND_INVALID`, `EOD_CLOSE_MISSING_OR_NOT_UNIQUE` (no eligible date-matched market feed); `SECURITY_MASTER_UNAVAILABLE`, `BVPS_DATASET_UNAVAILABLE` (partial adapters lack capture metadata and their evidence remains incomplete); `CALENDAR_UNAVAILABLE`, `CORPORATE_ACTIONS_UNAVAILABLE` (no matching sourced datasets supplied).
- **Newly exposed (2):** `SECURITY_MASTER_JOIN_UNRESOLVED` and `BVPS_JOIN_OR_PROVENANCE_UNRESOLVED`: parsing partial adapters exercises the joins and rejects unproved ordinary share class/basis, missing dates, and other prerequisites. Thus 18 codes are emitted, not 16; cleared missing-field codes do not imply successful joins.

## Gap classification

- **Not located locally / external evidence may be required:** eligible bank-quarter-aligned source close with provenance, a period-effective ordinary-share security master, exchange calendar coverage, complete corporate-action coverage, and explicit BVPS numerator/ordinary-share denominator proof. A 2025 actions extract and historical price cannot establish later coverage. This is a scoped workspace search, not proof those records do not exist elsewhere.
- **Selection / metadata / adapter work:** choose a defensible as-of/market date once suitable evidence exists; map genuine source fields into the sidecar's schemas and record actual capture provenance. The current compiler requires input datasets under the request directory and capture dates no later than as-of; historical sources acquired later need a separately reviewed policy/contract decision, not a backdated claim. Some gaps may be resolvable by local mapping only after the underlying records and semantics are validated.

No engine, registry, routing, frontend, snapshot, inventory or manifest files were changed. The full regression suite was not run.
