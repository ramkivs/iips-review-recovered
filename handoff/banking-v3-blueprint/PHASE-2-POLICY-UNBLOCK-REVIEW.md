# Phase 2 policy-unblock reapplication

This report documents a **reapplication**, not byte-for-byte recovery, of the previously reported inventory. The earlier response gave aggregate counts, not the original artifact hash or complete row contents. The intake PDFs at `abec96933a66b2c4733e9710a98313e8393620ca` were re-reviewed; no new price, score or composite was invented. The existing Phase 1 candidate contract is not changed by the relaxed inventory-presence policy.

## Search and baseline

The available reflog and stashes did not contain the missing artifact. The checkout is shallow; the locally available history did not identify the policy report. GitHub branch/tag **tips** were inspected for both `PHASE-2-POLICY-UNBLOCK-REVIEW.md` and `PHASE-2-FIELD-COVERAGE.csv`: 544 remote heads and four tag refs (546 unique object IDs; no query errors). Five tips had the same older coverage CSV blob, and none had the policy report. This was a tip-tree search, not an exhaustive search of every commit reachable from every remote branch. The fetched session branch contained 26 AVAILABLE / 150 AMBIGUOUS / 16 MISSING before reapplication.

## Coverage

| State | Before | After |
|---|---:|---:|
| AVAILABLE | 26 | 123 |
| AMBIGUOUS | 150 | 53 |
| MISSING | 16 | 16 |
| Total | 192 | 192 |

All 16 MISSING entries are `marketClose`. CSV SHA-256 after reapplication: `4e643d79af28bdaaa020a5747d3c7f2306e92664ce76437eab94327379b354f2`. The earlier result did not provide a CSV digest; matching counts do not establish that the two files are identical.

Each AVAILABLE promotion records the issuer-reported value, physical page, reporting scope and known caveats in `PHASE-2-FIELD-COVERAGE.csv`. AVAILABLE is **inventory presence**, not a Phase 1 structural, provenance or comparability pass. HDFC Q1 FY27 standalone Results p1 was visually reviewed: GNPA 1.17% of gross advances and NNPA 0.41% of net advances in the June 30 column.

### Bank-quarter counts

Cells are AVAILABLE / AMBIGUOUS / MISSING. Each MISSING row is a market close.

| Bank | Q3 FY26 | Q4 FY26 | Q1 FY27 | Q2 FY27 |
|---|---:|---:|---:|---:|
| HDFC | 8 / 3 / 1 | 8 / 3 / 1 | 7 / 4 / 1 | 8 / 3 / 1 |
| ICICI | 10 / 1 / 1 | 10 / 1 / 1 | 10 / 1 / 1 | 10 / 1 / 1 |
| SBI | 4 / 7 / 1 | 4 / 7 / 1 | 5 / 6 / 1 | 5 / 6 / 1 |
| AU SFB | 7 / 4 / 1 | 9 / 2 / 1 | 9 / 2 / 1 | 9 / 2 / 1 |

### Remaining ambiguous financial rows

- **HDFC:** all four quarters have CET1, CAR and BVPS unresolved; Q1 also has CASA unresolved. Capital profit inclusion and BVPS definition need evidence.
- **ICICI:** BVPS remains unresolved for each quarter; the cited table says “book value” but does not explicitly establish per-ordinary-share basis.
- **SBI:** all quarters retain CASA, GNPA, NNPA, CET1, CAR and BVPS; Q3 and Q4 also retain discrete-quarter ROE. Denominators, values or source/period scopes still need inspection.
- **AU SFB:** CET1 and CAR remain ambiguous in all quarters; Q3 also retains CASA and gross-advances growth. The approximate CASA and gross-loan-portfolio growth are not substituted for exact candidate inputs.

For the older machine-reference triage, 44 of the 80 SBI/AU rows are now inventory AVAILABLE (SBI 14/40; AU 30/40); 36 remain ambiguous. The historical 86 also included six HDFC rows: one is now AVAILABLE and five remain ambiguous. Ambiguous is not a finding that a disclosure does not exist.

## Basis caveats

- HDFC total-assets NIM is **not** candidate average-interest-earning-assets NIM. AU's reported IEA NIM includes off-book assets; ICICI's IEA basis is not established by the cited table. SBI whole-bank and domestic NIM must not be silently combined.
- AU Q4 cost-to-income 59.2% and the subsequent presentation's 58.6% excluding CGFMU have different adjustments. HDFC reports a core cost ratio. SBI Q4 discrete ratios must not be replaced with FY ratios.
- ICICI reported total-advances growth requires candidate gross-advances basis review. AU gross-loan-portfolio and gross-advances growth are distinct. ICICI advances-based NPA ratios must remain separate from customer-assets ratios.
- The original 25-row audit is updated with explicitly tagged **board-approval or presentation-cover publication claims**, not authenticated publication facts. The ICICI Q4 capital observations cite a Q1 FY27 presentation dated July 18, 2026: do not use that citation for an earlier as-of.
- The requested December 24, 2026 cutoff is treated as a hypothetical evaluation as-of; it is later than the session-supplied current date of December 13, 2026. The later manifest/commit timestamp and the observation chronology remain unverified. Conditional date-order checks do not prove provenance; no candidate engine check was run. **No bank-quarter clears readiness**, including because all 16 market-close inputs remain missing.

## Manifest bytes — current checkout

Both manifests parse to the same 43 records, but **are not currently byte-identical**. `scripts/banking-intake/manifest_20261224_183642.csv` has a final CRLF and SHA-256 `518aef09f1f6b31ae03f62f658ae125a9d6cb51bd114d400b8e9114611751012`; the unchanged intake-commit manifest has no final newline and SHA-256 `4a26e2b4cc91f80c121f8e5c084487eafd37b7226db8ae62967f63a51674e54a`. The previous response's identical-byte claim does not hold for this checkout. The script manifest was not changed in this reapplication because the requested commit is limited to handoff artifacts.

No engine, scoring, calibration, registry, routing, frontend, Banking V1 or pilot snapshot code was changed. No full regression suite was run.
