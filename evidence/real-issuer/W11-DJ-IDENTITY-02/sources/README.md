# `sources/` — deliberately empty

Each of the four supplied sources was requested from this environment on 2026-12-04. Every one failed at the
TLS connect with `ECONNRESET`; the two control hosts returned `HTTP 200` in the same run, so this is an egress
allowlist and not a dead network.

| # | Source | URL | Result |
| :-- | :--- | :--- | :--- |
| 1 | Bloomberg LEI Registry | `https://lei.bloomberg.com/leis/view/33580076CH5SBY5HWA22` | `ECONNRESET` |
| 2 | IHCL application form (CIN + LEI) | `https://investor.ihcltata.com/files/Application_Form.pdf` | `ECONNRESET` |
| 3 | IHCL BRSR FY2025-26 | `https://ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf` | `ECONNRESET` |
| 4 | SEC EDGAR cross-reference | `https://www.sec.gov/Archives/edgar/data/1100663/000100472626010064/primary_doc.xml` | `ECONNRESET` |

**No placeholder, screenshot, or remembered excerpt sits in this directory.** A file here would claim to be
evidence retrieved from a URL; none was retrieved, so none is present. An empty directory with a truthful README
is the correct artifact, and it is the same decision W11-DG and W11-DH made about their empty bundles.

## What would populate it

A download of any one of the four, with its SHA-256 and retrieval date, would let `issuer.leiVerifiedBy` cite a
real act. The Bloomberg page alone would be sufficient to corroborate the LEI against the legal name.
