# P4 — independent arithmetic check of the personal HDFC pilot

The fixed, manually transcribed standalone Q2 FY27 inputs and the local Banking engine output were checked using a separate Python `Decimal` implementation of the frozen band tables and weights. It directly runs the existing local score command, checks its inputs and compares all seven pillar values and the composite. This is an **independent implementation of the arithmetic**, not an independent human review or validation of source data, interim calibration, public availability, ownership, W10/W11 or investment suitability.

| Reported input | Value (%) | Frozen band score |
|---|---:|---:|
| ROA | 1.78 | 75 |
| ROE | 13.5 | 75 |
| NIM, interest-earning assets | 3.32 | 70 |
| CASA, end of period | 31.6 | 60 |
| GNPA | 1.11 | 75 |
| NNPA | 0.37 | 90 |
| CET1 | 17.1 | 85 |
| Total CAR | 18.87 | 85 |

- Profitability = 75 × 0.4 + 75 × 0.3 + 70 × 0.3 = **73.5**.
- Asset quality = (75 + 90) / 2 = **82.5**; funding = **60**; capital = (85 + 85) / 2 = **85**.
- The frozen scorer fixes growth, operating efficiency and valuation at **50 each**; those are neutral defaults, not measured quarterly performance.
- Composite = 82.5 × 0.25 + 73.5 × 0.20 + 60 × 0.15 + 85 × 0.15 + 50 × 0.10 + 50 × 0.10 + 50 × 0.05 = **69.575**, rounded to **69.6 / 100**.

The score remains **personal-use and provisional**. Quarterly thresholds are unvalidated; values and correction checks were manually reviewed, source authenticity/revision completeness are not independently certified, and the precise availability of the CASA corroborating source before 13 December EOD remains unverified. ROA, ROE and IEA NIM are used as reported without silent annualisation, and their exact issuer conventions are unknown. The 19 December holding snapshot does not establish the 13 December holding quantity. No trading decision, override, valuation, source certification or live route is implied.

`python -m unittest -v handoff/hdfc-bank-pilot-2026-12-13/test_p4_hdfc_local_arithmetic.py`: **2/2 passed**, including a comparison to the actual local command. The local holding, score and older fictional annual W11 controls passed **9/9**. The test checks this particular positive composite's rounding; it is not a general proof of equivalence between all Decimal and JavaScript rounding cases. No frozen Banking engine or Consumer/Hospitality artifact changed.
