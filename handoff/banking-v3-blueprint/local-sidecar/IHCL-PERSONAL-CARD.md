# IHCL personal evidence card

Open `ihcl_soft_warning_card.html` in a browser for the offline, non-production display. It incorporates the supplied `ihcl_sidecar_card.json` and `ihcl_sidecar_card.md`, labels every artifact by filename even when item numbers repeat, and shows missing item 4 and BVPS as N/A. No engine, score, registry, routing or readiness status is changed.

The wrapper and identity panels read the saved `ihcl-personal-boundary-result.json` snapshot. The document adapter passed the archived documents through the shared wrapper; the six personal artifact claims and identity comparisons are displayed alongside, not treated as wrapper-verified identities or listing maps. To refresh that separate snapshot first, run `python3 handoff/banking-v3-blueprint/local-sidecar/ihcl_personal_boundary.py --repo-root . > handoff/banking-v3-blueprint/local-sidecar/ihcl-personal-boundary-result.json` from the repository root, then regenerate the card. A missing or malformed boundary snapshot shows a warning rather than verification.

The HTML is a **snapshot**: its local hash/size checks reflect the files present when it was generated, not a live check. To refresh it from the repository root:

```powershell
py .\handoff\banking-v3-blueprint\local-sidecar\ihcl_soft_warning_display.py --output .\handoff\banking-v3-blueprint\local-sidecar\ihcl_soft_warning_card.html
```

Open the resulting HTML. The generator reads the supplied JSON, Markdown and local manifest, and independently compares artifact bytes and sizes with the manifest; missing or mismatched data is shown as a warning. It makes no network requests. A hash match establishes byte consistency only. The supplied `declared_date` is a manifest market-date label, not necessarily the date of the underlying artifact. The calendar is an NSE holiday list; it is not proof of a BSE open session or a license to substitute a prior close. The operator clock and capture dates are displayed as recorded claims. The original Markdown can be expanded in the card; its contents are preserved verbatim and are not independent verification.

Focused tests: `python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_ihcl_soft_warning_display.py' -v`.
