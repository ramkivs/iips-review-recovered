# User-supplied page extracts — reference comparison

Six files supplied by the user are preserved unchanged under `user-extracts/`, separate from the frozen E-06 dataset. Their SHA-256 hashes below identify the supplied extract bytes; the files' naming and page metadata do not independently establish the exact source PDF hash or public dissemination. We compared selected rows against the transferred PDFs and the prior PDF-page visual review; this is not a full independent audit of every table cell.

| Extract | SHA-256 |
|---|---|
| GCPL FY24 pages 469/501/502 tagged text | `df52b05a3918e93b99234370cb3a46dae83f26f4c8c6ff21343c579577d7b2fa` |
| GCPL FY24 pages 469/501/502 tables JSON | `d1bb5450691053c8cb5387398a0fbc7415748e869d5377428207a999cd5a5893` |
| ITC pages 1/2 tagged text | `2aee725e1b192c7d97d6697fce04c1a193672c1533b5e41ef97d802fba129362` |
| ITC pages 1/2 tables JSON | `ccdf9d3847cf9f16d47982a22fa6e9d4d8d5053ea4118122bd4e9dfe220ccbf0` |
| Emami pages 9/10 tagged text | `80773b3b4f2d27635ffc5c4e07c7420e1ed79091cbfbd021fd79f3a5d33ce414` |
| Emami pages 9/10 tables JSON | `2d7e63c8094f39945eb9739c1d9fc530b76264d0ee2a1efc3ca69ad8e1e3b7b7` |

## Selected cross-checks

- **GCPL FY24:** Tagged page 469 agrees on FY24 PBT ₹198.23 crore, finance costs ₹296.37 crore and tax expense ₹758.78 crore. Page 502 describes 35.41% as the weighted-average group tax rate, not the tax-expense/PBT ratio. The table JSON's page-469 extraction includes the FY24 numeric column but not all row labels and comparative columns; use the rendered source PDF and tagged text for alignment. The prior positive-PBT refusal remains a simulated-date replay, not a verified publication-time or non-positive-PBT case.
- **ITC Q2 FY27:** Tagged page 1 agrees on PBT ₹5,694.62 crore, total period profit ₹4,229.33 crore and profit attributable to owners ₹4,168.40 crore. Its table JSON merges some row labels and values, so row/column alignment must be checked against the PDF. The earlier acquisition, tax-comparability and timing cautions remain.
- **Emami Q4 FY26:** Tagged page 9 agrees on PBT ₹16,407 lakh, tax ₹2,090 lakh, total PAT ₹14,317 lakh and parent-attributable profit ₹14,318 lakh. The JSON groups many values into large cells and contains spaces inside numbers; do not parse those strings as separately labeled rows without validation.

These reference extracts support the previously checked numbers, but they do **not** supply GCPL's FY25 page 493 or FY24 debt notes 514–515, prove filing provenance/timing, or resolve the remaining V-08/V-09/V-10 eligibility and evidence gaps. See [the systematic screening note](SYSTEMATIC-SCREEN-AND-GCPL-LEADS.md) for the separate threshold leads and their limitations. They do not change gate status, admit an observation or alter the frozen dataset.
