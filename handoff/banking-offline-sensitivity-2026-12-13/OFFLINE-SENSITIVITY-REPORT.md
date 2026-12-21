# Offline Banking pilot — frozen-band sensitivity

**Historical provisional only:** standalone Q2 FY27, as of 13 December 2026 EOD IST. Not W10/W11, a current score, forecast, investment recommendation or threshold validation.

Quarterly use of the frozen bands is **UNVALIDATED_FOR_INTERIM**. Fixed reported values are used as-is: no added annualisation. Growth, operating efficiency and valuation remain neutral 50, not measured.

ICICI ROE annualisation is unconfirmed; its NIM denominator is user-attested. ICICI GNPA/NNPA use customer assets, so peer comparisons with HDFC advances-based ratios are caveated. Manual associations do not establish identity. HDFC CASA availability by cutoff and issuer conventions remain uncertain.

## Reported inputs and band scores

The band score is the frozen engine score for each ratio, not its standalone contribution to the composite. Profitability combines ROA/ROE/NIM at 40%/30%/30%; asset quality averages GNPA/NNPA; funding uses CASA; capital averages CET1/total CAR.

| Ratio | HDFC input % | HDFC band | ICICI input % | ICICI band | Pillar |
|---|---:|---:|---:|---:|---|
| ROA (BM-001) | 1.78 | 75 | 2.26 | 90 | profitability |
| ROE (BM-002) | 13.5 | 75 | 16.6 | 90 | profitability |
| NIM (BM-003) | 3.32 | 70 | 4.18 | 85 | profitability |
| CASA (BM-004) | 31.6 | 60 | 36.1 | 75 | funding-quality |
| GNPA (BM-005) | 1.11 | 75 | 1.2 | 75 | asset-quality |
| NNPA (BM-006) | 0.37 | 90 | 0.3 | 90 | asset-quality |
| CET1 (BM-014) | 17.1 | 85 | 16.01 | 85 | capital-strength |
| Total CAR (BM-015) | 18.87 | 85 | 16.68 | 85 | capital-strength |

| Pillar / composite | HDFC | ICICI |
|---|---:|---:|
| asset-quality | 82.5 | 82.5 |
| profitability | 73.5 | 88.5 |
| funding-quality | 60.0 | 75.0 |
| capital-strength | 85.0 | 85.0 |
| growth | 50.0 | 50.0 |
| operating-efficiency | 50.0 | 50.0 |
| valuation | 50.0 | 50.0 |
| **Composite** | **69.6** | **74.8** |

## Synthetic one-ratio boundary probes

Each row replaces only the named ratio, holding all seven other inputs fixed at the named bank’s actual snapshot. Values immediately below, exactly at, and immediately above each boundary use 0.001 percentage point spacing; these are fictional probes, not observations or expected changes. Each cell is the **resulting rounded composite**, with the change from that bank’s rounded baseline in parentheses. Changes include engine rounding. Boundary equality is evaluated separately because inclusive rules differ.

| Ratio | Boundary % | HDFC below / at / above | ICICI below / at / above |
|---|---:|---|---|
| ROA (BM-001) | 0.900 | 66.4 (-3.2) / 68.0 (-1.6) / 68.0 (-1.6) | 70.4 (-4.4) / 72.0 (-2.8) / 72.0 (-2.8) |
| ROA (BM-001) | 1.200 | 68.0 (-1.6) / 68.8 (-0.8) / 68.8 (-0.8) | 72.0 (-2.8) / 72.8 (-2.0) / 72.8 (-2.0) |
| ROA (BM-001) | 1.500 | 68.8 (-0.8) / 69.6 (0.0) / 69.6 (0.0) | 72.8 (-2.0) / 73.6 (-1.2) / 73.6 (-1.2) |
| ROA (BM-001) | 1.800 | 69.6 (0.0) / 69.6 (0.0) / 70.8 (+1.2) | 73.6 (-1.2) / 73.6 (-1.2) / 74.8 (0.0) |
| ROE (BM-002) | 6.000 | 66.9 (-2.7) / 68.1 (-1.5) / 68.1 (-1.5) | 71.2 (-3.6) / 72.4 (-2.4) / 72.4 (-2.4) |
| ROE (BM-002) | 10.000 | 68.1 (-1.5) / 68.7 (-0.9) / 68.7 (-0.9) | 72.4 (-2.4) / 73.0 (-1.8) / 73.0 (-1.8) |
| ROE (BM-002) | 13.000 | 68.7 (-0.9) / 69.6 (0.0) / 69.6 (0.0) | 73.0 (-1.8) / 73.9 (-0.9) / 73.9 (-0.9) |
| ROE (BM-002) | 16.000 | 69.6 (0.0) / 70.5 (+0.9) / 70.5 (+0.9) | 73.9 (-0.9) / 74.8 (0.0) / 74.8 (0.0) |
| NIM (BM-003) | 2.000 | 67.8 (-1.8) / 68.7 (-0.9) / 68.7 (-0.9) | 72.1 (-2.7) / 73.0 (-1.8) / 73.0 (-1.8) |
| NIM (BM-003) | 3.000 | 68.7 (-0.9) / 69.6 (0.0) / 69.6 (0.0) | 73.0 (-1.8) / 73.9 (-0.9) / 73.9 (-0.9) |
| NIM (BM-003) | 4.000 | 69.6 (0.0) / 70.5 (+0.9) / 70.5 (+0.9) | 73.9 (-0.9) / 74.8 (0.0) / 74.8 (0.0) |
| CASA (BM-004) | 25.000 | 66.6 (-3.0) / 69.6 (0.0) / 69.6 (0.0) | 69.6 (-5.2) / 72.6 (-2.2) / 72.6 (-2.2) |
| CASA (BM-004) | 35.000 | 69.6 (0.0) / 71.8 (+2.2) / 71.8 (+2.2) | 72.6 (-2.2) / 74.8 (0.0) / 74.8 (0.0) |
| CASA (BM-004) | 45.000 | 71.8 (+2.2) / 71.8 (+2.2) / 74.1 (+4.5) | 74.8 (0.0) / 74.8 (0.0) / 77.1 (+2.3) |
| GNPA (BM-005) | 1.000 | 71.5 (+1.9) / 69.6 (0.0) / 69.6 (0.0) | 76.7 (+1.9) / 74.8 (0.0) / 74.8 (0.0) |
| GNPA (BM-005) | 2.000 | 69.6 (0.0) / 68.3 (-1.3) / 68.3 (-1.3) | 74.8 (0.0) / 73.6 (-1.2) / 73.6 (-1.2) |
| GNPA (BM-005) | 3.000 | 68.3 (-1.3) / 65.8 (-3.8) / 65.8 (-3.8) | 73.6 (-1.2) / 71.1 (-3.7) / 71.1 (-3.7) |
| GNPA (BM-005) | 5.000 | 65.8 (-3.8) / 62.1 (-7.5) / 62.1 (-7.5) | 71.1 (-3.7) / 67.3 (-7.5) / 67.3 (-7.5) |
| NNPA (BM-006) | 0.500 | 69.6 (0.0) / 67.7 (-1.9) / 67.7 (-1.9) | 74.8 (0.0) / 73.0 (-1.8) / 73.0 (-1.8) |
| NNPA (BM-006) | 1.000 | 67.7 (-1.9) / 66.5 (-3.1) / 66.5 (-3.1) | 73.0 (-1.8) / 71.7 (-3.1) / 71.7 (-3.1) |
| NNPA (BM-006) | 1.500 | 66.5 (-3.1) / 64.0 (-5.6) / 64.0 (-5.6) | 71.7 (-3.1) / 69.2 (-5.6) / 69.2 (-5.6) |
| NNPA (BM-006) | 2.500 | 64.0 (-5.6) / 60.2 (-9.4) / 60.2 (-9.4) | 69.2 (-5.6) / 65.5 (-9.3) / 65.5 (-9.3) |
| CET1 (BM-014) | 9.000 | 65.5 (-4.1) / 67.3 (-2.3) / 67.3 (-2.3) | 70.7 (-4.1) / 72.6 (-2.2) / 72.6 (-2.2) |
| CET1 (BM-014) | 11.000 | 67.3 (-2.3) / 68.5 (-1.1) / 68.5 (-1.1) | 72.6 (-2.2) / 73.7 (-1.1) / 73.7 (-1.1) |
| CET1 (BM-014) | 13.000 | 68.5 (-1.1) / 69.6 (0.0) / 69.6 (0.0) | 73.7 (-1.1) / 74.8 (0.0) / 74.8 (0.0) |
| Total CAR (BM-015) | 11.000 | 65.5 (-4.1) / 67.3 (-2.3) / 67.3 (-2.3) | 70.7 (-4.1) / 72.6 (-2.2) / 72.6 (-2.2) |
| Total CAR (BM-015) | 13.000 | 67.3 (-2.3) / 68.5 (-1.1) / 68.5 (-1.1) | 72.6 (-2.2) / 73.7 (-1.1) / 73.7 (-1.1) |
| Total CAR (BM-015) | 15.000 | 68.5 (-1.1) / 69.6 (0.0) / 69.6 (0.0) | 73.7 (-1.1) / 74.8 (0.0) / 74.8 (0.0) |

## Interpretation limits

- These probes reveal discrete engine mechanics, not sensitivity to actual future changes, uncertainty ranges, source accuracy, or a risk forecast.
- Differences between the two banks are not a like-for-like ranking: input conventions and availability differ, and the NPA denominators are not directly equivalent.
- Two banks and synthetic examples cannot validate quarterly thresholds. No threshold, source value, identity, holding or existing snapshot is modified.

Reproduce from the repository root: `iips-platform/node_modules/.bin/tsx handoff/banking-offline-sensitivity-2026-12-13/generate-report.ts`.
