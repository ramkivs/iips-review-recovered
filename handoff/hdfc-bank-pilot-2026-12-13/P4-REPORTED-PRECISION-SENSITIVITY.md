# P4 — reported presentation precision sensitivity

The local personal HDFC Q2 FY27 score uses CASA **31.6%**, GNPA **1.11%**, NNPA **0.37%**, and total CAR **18.87%** from manually reviewed/secondary-cross-checked reporting. The issuer earnings presentation also shows rounded values of **32%**, **1.1%**, **0.4%**, and **18.9%**, respectively. A local sensitivity test substitutes those displayed values while leaving ROA 1.78%, ROE 13.5%, IEA NIM 3.32% and CET1 17.1% unchanged. All four remain in the same frozen scoring bands: the pillars and composite remain **69.6/100**. This is a comparison of two displayed-precision input sets, not proof of the unrounded values or source availability.

| Measure | Original local input | Presentation-displayed value | Frozen band score, either value |
|---|---:|---:|---:|
| CASA | 31.6% | 32% | 60 |
| GNPA | 1.11% | 1.1% | 75 |
| NNPA | 0.37% | 0.4% | 90 |
| Total CAR | 18.87% | 18.9% | 85 |

This reduces the importance of the precise CASA input **for this particular set of frozen bands**, but does **not** establish that the exact earnings-presentation bytes seen at the issuer IR URL are identical to the BSE presentation announced on 17 October, prove when every source was public, authenticate the original files, establish a complete correction history, or validate interim calibration. The BSE announcement date and subsequent checks remain user-attested. The alternative test changes numerical inputs on copies of the local fixture; it retains the fixture's original source metadata and is not an evidence-bound source substitution. The real local viewer and its source limitations remain unchanged.

The same test changes GNPA to a fictional 0.99% (below the 1.0% threshold); asset quality rises from 82.5 to 90, and the composite changes. This deliberately shows why the present stability cannot be generalized to every bank, quarter or rounding boundary. Wrong scope and post-EOD dates remain refused. Tests: `test_p4_hdfc_presentation_precision.ts` plus the local score suite **6/6 passed**; strict standalone typecheck passed. No score, source receipt, or frozen engine was altered.
