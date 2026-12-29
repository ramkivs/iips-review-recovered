# Phase 1 blocker 1 — source-byte receipts

**Status: partially addressed; filing provenance and historical chronology remain open.** The intake manifest contains 14 candidate NSE corporate PDF URLs. Their correspondence to issuer, period, document type and local filenames is a lead, not proof that the exchange announcement linked those bytes. The existing run's timestamps, GitHub release digests and candidate filenames cannot establish possession at the historical pilot.

`local-sidecar/phase1_source_receipts.py` is a review-only acquisition and byte-comparison tool for a machine with access to NSE. It reads the 14 existing NSE candidate URLs from the unchanged intake manifest, permits only HTTPS `nsearchives.nseindia.com/corporate/<filename>.pdf`, refuses redirects, bounds downloads at 50 MiB, requires a PDF header, hashes each received body, hashes the corresponding local intake PDF and saves each received PDF and `receipts.json` to a **new** directory. Fetch failures are recorded, not silently omitted. It does not change the intake or other sources. An exact byte match supports equality to a body fetched from the candidate URL; it does **not** prove the candidate announcement attachment, publication date, earlier possession, unchanged content over time, or a financial observation's methodology. Mismatches are evidence to investigate, not replacement instructions. No row is admitted by this tool.

The recorded UTC time is the downloading machine's **clock claim**, not a trusted timestamp. HTTP Last-Modified and Content-Type are server claims, not proof of publication or capture at a past cutoff. The independently supplied review date and later intake/release claims conflict; this tool does not choose between them or rewrite history. Preserve the 2026-12-13 pilot and 2026-12-24 ceiling separately. Record and investigate clock discrepancies; an eventual 2026-12-24 study as-of is not inferred from a later capture. `retrieved_later` remains applicable whenever the verified capture is after the relevant as-of.

## Run only where NSE is reachable

From a checkout with the existing intake PDFs, using Python 3.10 or later:

```powershell
python handoff/banking-v3-blueprint/local-sidecar/phase1_source_receipts.py --repo . --output G:\iips-research\phase1-nse-receipts-NEW
```

Choose a directory that does not exist; never overwrite a prior run. Keep downloaded PDFs and receipts out of Git unless explicitly authorized. The sandbox's outbound-host restrictions prevent acquiring these NSE PDF bytes here, so **no live receipt or source-byte match is claimed by this change**. Tests use synthetic bytes and do not contact NSE. Review the actual candidate announcement and exact attachment URL, the received content and the issuer/period/document type independently; resolve mismatches and trusted chronology before changing any evidence gate. No full regression, Phase 2, score, routing or qualification policy is involved.
