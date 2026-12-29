# BSE receipt review — additive, no admission

## Done

- Archived the two operator receipts byte-for-byte. Four dated file records join to 16 unique issuer/quarter close rows; every close matches the previous sidecar numerically, and each receipt ISIN and ticker matches the expected identity. These are receipt comparisons, not independent origin or historical-capture proof.
- The March 30 CSV is already on the branch: its 871,851 bytes, SHA-256 and 5,102 data rows match the file receipt. All four identity, closing-price and last-price entries match that local file. Other three raw CSVs were not read in this environment.
- All 16 `PrevClsPric` fields in the supplied close receipt are blank; they are not independently checked and must not be inferred or filled. `ClsPric` and `LastPric` are distinct fields.

## Calendar status

The operator states that March 31 was a BSE/NSE Shri Mahavir Jayanti holiday and March 30 the applicable quarter-end session. A web-search rendering of [BSE's trading-holiday page](https://beta.bseindia.com/static/markets/marketinfo/listholi.aspx) lists “Shri Mahavir Jayanti 31-Mar-26 Tuesday” under the 2026 equity segment. Direct page retrieval returned HTTP 500; the search rendering is a **lead**, not a locally captured authenticated calendar record or proof no later change occurred. The previously preserved NSE circular NSE/CMTR/71775 separately lists March 31; it is not BSE proof. The operator's session selection is therefore recorded, but the formal BSE calendar gate is not silently promoted.

## Still open

Corporate-actions/security continuity, authenticated capture timing, BSE calendar qualification and manual mismatch/edition decisions remain open. Receipt checks do not establish price basis, historical possession, origin or eligibility. All 16 market rows remain WITHHELD and `phase1_admission_ready` stays false. Original snapshot, frozen worklist and V1 remain unchanged.
