# IHCL ISIN — intake representation for owner review

**Review requested; no owner decision recorded.** Existing IHCL filing bytes explicitly report ISIN **`INE053A01029`** for equity shares. This note records source locations only; it does not amend the intake or promote any state.

| Filing | Exact local source and locator | SHA-256 |
|---|---|---|
| FY2026 integrated annual report | `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf`, PDF page **94**, “Identification Number (ISIN) in NSDL and CDSL”: `INE053A01029 (Equity Shares)` | `6c6e745bacbde99c8ba221a5336b621c6387fc714325af4fad9a4ea300d4428d` |
| FY2025 integrated annual report | `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report-FY2025.pdf`, PDF page **76**, “Dematerialization of Shares and Liquidity”: ISIN allotted to equity shares under the depository system | `478a6dc0ff2d502cfd3fb8f1176e6bf5c06765914bb82a3b547bcf3f748b829d` |

The FY2026 source is also cited in `evidence/real-issuer/W11-DJ-IDENTITY-02/identity-verification.json`, `documentUnderTest` and `internalVerification.isin` (page 94). The intake manifest's `issuer` block has no ISIN, so the current sidecar comparison remains **UNVERIFIED**. Filing text and matching hashes do not independently authenticate the source, establish a listing's effective window or prove an LEI-to-ISIN link.

**Owner decision requested:** whether and how to represent the source-located ISIN in the intake context, with the original document path, hash, page and scope retained, without silently deriving an issuer-block value or changing protected manifest baselines. No approval or schema change is implied by this note. The join and wrapper remain **WITHHELD**, and missing identity, corporate-action, period and market-data proof remains missing.
