# Issuer disclosure map v1 — CASA leads only

`issuer-disclosure-map.v1.json` is a six-row, **non-promotable research map** of issuer-reported locator leads. It does not update the coverage inventory or triage CSV, establish source authenticity or publication timing, approve a metric basis, register an engine, calculate a ratio, score a bank, or release Valuation. All six corresponding triage rows remain `AMBIGUOUS`. PDF page numbers are physical, 1-based pages.

## Schema

The top-level object has exactly `schema_version`, `purpose`, and `entries`. Each entry has exactly:

| Field | Meaning / v1 constraint |
|---|---|
| `issuer`, `field`, `quarter`, `period_end` | Issuer and quarter identity; field is `casa`; period end is ISO date. Issuer/quarter keys are unique. |
| `reported_value`, `unit` | Exact reported percentage as a decimal **string**; unit is `PERCENT`. No arithmetic is used. |
| `denominator_basis` | `domestic_deposits` for the four SBI disclosures; `unconfirmed` for HDFC Q1 FY27; `total_deposits_candidate` for AU Q3 FY26. A candidate is not approved or a basis certification. |
| `scope` | `unconfirmed`; this map does not independently establish a compatible bank/consolidation scope. |
| `inventory_status` | `AMBIGUOUS`; mirrors the existing triage state, not a status writer. |
| `promotion_eligible` | JSON boolean **false**. No v1 entry is eligible to promote or substitute. |
| `source` | Exactly `path`, `sha256`, `physical_page`, `supporting_physical_pages`. Paths are repository-relative, hashes are lowercase SHA-256 of local PDF bytes, pages are 1-based. A hash verifies bytes only, not origin, accuracy or timing. |
| `provenance_status` | `UNVERIFIED_SOURCE_AUTHENTICITY_AND_PUBLICATION`; a local PDF and its cover date are not independent provenance evidence. |
| `basis_note` | Human-readable basis and limitation, not a replacement for source review. |

SBI's cited ratios are expressly **domestic-deposit** shares and may not be silently used as whole-bank total-deposit ratios. HDFC's 32% at presentation p9 is a ratio lead with unconfirmed denominator; p14 is corroborating context. AU's 28.9% at presentation p34 is the reported Dec'25 CASA share alongside total deposits; its denominator, scope and provenance are still to be confirmed. AU pp5 and 12 report approximately 29%, not additional exact observations.

## Validate

From the repository root:

```sh
python3 handoff/banking-v3-blueprint/validate_issuer_disclosure_map.py
python3 -m unittest discover -s handoff/banking-v3-blueprint -p 'test_issuer_disclosure_map.py' -v
```

The validator uses only the Python standard library. It enforces the fixed six v1 keys, values, source paths/pages, explicit issuer-specific basis tags, false promotion flags, unconfirmed scope/provenance, source-byte SHA-256, and exactly one still-`AMBIGUOUS` triage row for each key. It rejects missing or extra fields and malformed or mismatched sources. Validation is a structural and byte-integrity check: it does **not** reread the PDF page, independently authenticate the filing, approve comparability or determine candidate readiness. A policy-reviewed schema or evidence change requires a separately versioned mapping and explicit review; never relabel an SBI domestic ratio to pass a total-deposit requirement.
