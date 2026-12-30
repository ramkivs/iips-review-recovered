# Four-bank Q2 FY27 review stage — not a delta

`review-leads.json` narrows the existing 192-row assessment to its 48 Q2 bank/field
rows. The generator verifies locally referenced PDF bytes against that assessment. It
keeps each lead, source path/page, unit/scope claim, original admission disposition,
open requirements and special basis notes. This is a review aid, **not** the publisher's
source-review input: all `admittedValue` fields are null. No scores or decisions are created.
Byte consistency does not prove filing origin, capture time, correct column/scope, rights,
or an admitted value. `retrievedLater` and capture dates remain null rather than guessed.

SBI's NPA leads retain source references but remain masked because the required standalone
advances-based denominators are not established. All four closes remain missing. The AU
CET1 lead has no local source path in the underlying assessment; a later-claimed Pillar III
capture is not substituted or backdated. ICICI's ambiguous BVPS is not promoted. HDFC IEA
and SBI whole-bank NIM distinctions are explicitly noted. PCR is separately reviewed in
`docs/integration/banking-v3-q2-delta-publication.md`; it is not a scored field here.

From the repository root, independently reproduce the ledger without changing it:

```powershell
python .\handoff\banking-v3-blueprint\q2-review-stage\build_review_stage.py
python -m unittest discover -s .\handoff\banking-v3-blueprint\q2-review-stage -p 'test_review_stage.py'
```

The first command prints JSON and writes no files. An actual publisher draft requires
resolved source/capture and authorization evidence; this ledger cannot stand in for it.

The market rows separately preserve exported `retrieved_later` tier and capture-date *claims*,
labelled not admitted, without copying an unverified close into the ledger. Some dates are after
the review date and cannot establish past capture. These claims are distinct from the still-null
verified `retrievedLater` and capture date; see the original assessment for full custody context.

The separately supplied `manifest_20261224_183642.csv` was compared on upload: its 43
parsed records match the existing `raw/intake-manifest.csv` records (the files are not
byte-identical). All 11 Q2 PDFs match their claimed SHA-256 values. The generator now
rechecks those bytes and preserves the manifest's status and run-time *claims*. The Q2
entries say `ALREADY_PRESENT`, have blank `SourceUrl`, and list candidate URLs. The owner
subsequently stated that `RunAt` is the time these PDFs were downloaded; this is retained per
row as an operator-attested download time, not silently discarded. The timezone was not
specified. The attested dates are after the historical review date; the attachment alone does
not independently authenticate capture, origin, historical possession, or any as-of claim.
