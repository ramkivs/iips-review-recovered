# W11-DJ-IDENTITY-03 — BRSR Input Review

**Work item:** W11-DJ-IDENTITY-03 · **Review date:** 2026-12-07
**Document under review:** `IHCL-BRSR-FY2025-26.pdf` — *Business Responsibility and Sustainability Report*, FY 2025-26
**Issuer:** The Indian Hotels Company Limited · CIN `L74999MH1902PLC000183`

---

> **CORRECTION (same day, after the file landed).** The PDF was subsequently archived by the operator on
> `arena/dep6-ingestion-handling-2026-12-08` as `daea13ae` (925,320 bytes, sha256 `8067a73d…5a538`), and I
> verified its content against this review. **Everything below about `gopMargin` and `demandQualityMix` holds.**
> **The `feeMix` conclusion does not, and has been superseded** — see §3, rewritten. The error was mine: I
> assessed `feeMix` against the *consolidated* perimeter on the assumption that the whole record was consolidated.
> The record's operating metrics were already **standalone** (their own locators say so), and the fee numerator and
> its denominator are two lines of the **same standalone table on p.62**. Captured. Coverage is now **7/9**.
>
> One further finding the original review missed: **this BRSR is already inside the archived 348-page Annual
> Report** at printed pp.168–212. A separate copy adds a citable document but no new content.

## 0. What was reviewed, and what was not

**The PDF is not in the repository.** `evidence/real-issuer/W11-DJ-IDENTITY-03/documents/` contains only its own
`README.md`; the intake manifest carries `"documents": []` and states that no file has been captured. That is by
design — the README says so explicitly, and nothing was fabricated to work around it.

This review was therefore conducted against the document **as served by the URL already recorded in that
README** (`ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf`), read in full: General Disclosures, Management and Process
Disclosures, and Principle-wise Performance Disclosure for Principles 1–9 plus the Leadership Indicators.

**Two consequences follow, and they bound everything below:**

1. **No extraction can be sealed from this review.** `sealObservation` requires every cited document to be
   archived in the repository (`validation.ts`, `DOCUMENT_ARCHIVE_MISSING`), and the intake gates refuse a
   derivative such as a text extraction (`intake.ts`, `SOURCE_BYTES_NOT_PRIMARY`). A figure read from a page I
   fetched but did not archive cannot enter an observation. This is the correct behaviour, not an obstacle to be
   routed around.
2. **Printed page numbers could not be recovered** from the text rendering. Every citation below is given by
   **section and indicator number**, which is a stable, checkable locator in the BRSR's fixed structure. Printed
   page numbers are marked as not recoverable rather than guessed.

**Verdict of the review, as corrected: the BRSR resolves one of the three outstanding inputs (`feeMix`) and not the
other two.** It is an ESG report, not a financial one, and the ratios it does contain are on a standalone perimeter
that only some of the record's inputs share. Detail follows.

---

## 1. The reporting boundary is the decisive fact

| | Observation `IHCL-FY2026-OBSERVATION-01` | This BRSR |
| :--- | :--- | :--- |
| Basis | **Consolidated** | **Standalone** |
| Perimeter | The Company and subsidiaries | 28 owned/managed hotels + 2 corporate offices |
| Revenue from operations | **₹9,689.22 crore** | **₹5,379.55 crore** |

The BRSR states its boundary twice, unambiguously: *"The reporting boundary for BRSR covers 28 hotels under
IHCL's ownership and management and 2 corporate offices"* (General Disclosure I.13), and several indicators are
annotated *"assessed on a standalone basis"*.

**This is not an inference — it is arithmetic the BRSR itself permits.** Principle 6, Essential Indicator 1
prints total energy consumption of **7,39,948 GJ** and an energy intensity of **137.55 GJ per ₹ crore** of
revenue from operations. Dividing one by the other recovers the denominator the Company used:

```
739,948 GJ ÷ 137.55 GJ/₹crore = ₹5,379.48 crore
```

against the **₹5,379.55 crore** turnover it states at General Disclosure Q24(ii) — agreement to **0.001 %**. The
denominator inside the BRSR is standalone revenue.

**₹5,379.55 crore is 55.52 % of the consolidated ₹9,689.22 crore** the observation is built on — a **₹4,309.67
crore** scope gap, with the consolidated figure 80.1 % larger.

Any ratio formed by dividing a BRSR numerator by the observation's consolidated denominator would be a
**perimeter-mixed artefact** — precisely the class of error that the RevPAR investigation (`§16.456`) established
must be resolved rather than carried. It is refused on that ground alone, before any question of disclosure
completeness arises.

---

## 2. `gopMargin`

| | |
| :--- | :--- |
| **Required finding** | Gross Operating Profit margin — a hotel-level operating-profit measure (USALI-style GOP over the revenue the issuer pairs it with) |
| **Availability** | **Not disclosed** |
| **Evidence** | The BRSR contains **no income statement and no operating-profit measure of any kind**. There is no "GOP", no "gross operating profit", no "hotel operating profit", no USALI reference, and no segment PBDIT. |
| **Source** | Whole document. The only financial figures anywhere in it are: turnover ₹5,379.55 crore (General Disclosure Q24(ii)); net worth ₹12,766.95 crore (Q24(ii)); the energy-intensity denominator (P6 E1); well-being cost at 0.70 % of total revenue (P3 E1.c); accounts payable days 57 (P1 L8); and inputs sourced ₹28,150 m total / ₹11,420 m sustainable (P2 E2.b). None is a profitability measure. |
| **Calculation** | Not possible. There is no numerator. `gopMargin` also has **no registered derivation** in `DERIVATIONS` — correctly, because GOP requires the issuer's own revenue pairing (see the `gopMargin` derivation note in `extraction.ts`), which the BRSR never supplies. |
| **Admissibility** | Fails twice over. (a) **No figure exists** — nothing to extract. (b) **Boundary mismatch** — even had one existed it would be standalone (₹5,379.55 crore perimeter), against a consolidated observation. Additionally the source is **not archived** (`DOCUMENT_ARCHIVE_MISSING`) and a text derivative is refused (`SOURCE_BYTES_NOT_PRIMARY`). |
| **Recommendation** | **Retain as unavailable.** Reason `NOT_REPORTED` — unchanged, and now corroborated against a second filing rather than an absence of searching. **No contract dependency.** Nothing in the existing contracts blocks capture here; the evidence simply is not published. |

---

## 3. `feeMix` — **CAPTURED** (superseding the original finding)

| | |
| :--- | :--- |
| **Required finding** | `feeMix = feeBasedRevenue ÷ totalRevenue × 100` (`DERIVATIONS`, explicitly registered) |
| **Availability** | **Disclosed and calculable** |
| **Evidence** | Printed **p.270**, FY2025-26 Annual Report, **Note 34 — Revenue from contracts with customers (Standalone)**, table (i): `Management fee 644.21 543.86` and `Total Revenue from operations 5,379.55 4,916.54`. **Both lines are in the same table.** |
| **Source** | **Primary:** printed p.270 (PDF p.208), Note 34 (Standalone), table (i). The note reconciles within itself — revenue from contracts with customers `5,331.17` + other operating revenue `48.38` = `5,379.55` total revenue from operations. **Corroborating:** printed p.62 MD&A standalone summary prints the same 644.21 / 5,379.55. |
| **Calculation** | `644.21 ÷ 5,379.55 × 100` = **11.9752 %** → band `< 15` (`HM-010-fee-mix`) → **score 40** |
| **Admissibility** | **Passes.** Registered formula used verbatim; both terms quoted and present on the cited page; both from the **same standalone perimeter**, so the ratio mixes nothing; archived in the repository; seal 0 findings, `admissible: true`. |
| **Recommendation** | **Capture.** Implemented as `IHCL-07-FEE-MIX`. |

**On the year label.** Printed p.270 / Note 34 is in the **FY2025-26** report — the one the observation records.
The FY2024-25 report has only **195 pages**, so it has no printed p.270 at all, and its own Note 34 prints the
*prior-year column* (`543.86` / `4,916.54`). The figures cited here (644.21, 5,331.17, 48.38, 5,379.55) exist only
in the FY2025-26 report. A locator pointing at the FY2024-25 report would not support them.

**What I got wrong, and why it matters.** The original review refused this on perimeter grounds: a standalone
numerator (₹5,379.55 crore) over a "consolidated" denominator. That reasoning assumed the whole record was
consolidated. It was not: the occupancy, RevPAR and RevPAR-growth extractions were **already standalone** —
their own locators read *"p.62 MD&A — Statistical Information (standalone, like-for-like)"*. Only `ebitdaMargin`,
`roic` and `debtEbitda` are consolidated. So the denominator was never the consolidated ₹9,689.22 crore; the
denominator the fee numerator belongs to is the ₹5,379.55 crore printed **three lines above it**.

**This creates a real, recorded cross-perimeter fact that is not hidden:** the record now carries standalone
operating metrics (occupancy, RevPAR, growth, **feeMix**) and consolidated financial metrics (EBITDA margin,
ROIC, net debt/EBITDA) side by side. That has been true since the record was first sealed — `feeMix` does not
introduce it — but it is now one input more visible, and it belongs in the observation's own notes rather than
only in this review. **The §16.456 RevPAR finding stands independently**: it concerns the FY2025 *comparative
restatement* (₹13,448 → ₹13,368), not the perimeter.

## 4. `demandQualityMix`

| | |
| :--- | :--- |
| **Required finding** | A single reported **percentage** of "quality" demand — scored by `demandQualityBands` (≥80 → 90, ≥60 → 75, ≥40 → 60, else 40) |
| **Availability** | **Not disclosed**, and **not calculable in principle** |
| **Evidence** | General Disclosure Q19(c) gives a **qualitative prose list** of customer types: business travellers; domestic and international tourists; event and conference attendees; wedding guests and hosts; food and beverage patrons; crew members; long-staying guests. **It carries no quantity of any kind** — no percentages, no room nights, no revenue split, no distribution-channel mix (direct / OTA / GDS), and no numeric domestic-versus-international or business-versus-leisure split anywhere in the document. |
| **Source** | General Disclosure Q19(c) ("A brief on types of customers"); no quantitative counterpart anywhere in the BRSR. |
| **Calculation** | **Not possible, and not merely because the data is missing.** `demandQualityMix` sits in `DERIVATION_GAPS` with no registered formula, on the recorded ground that *"the calibration scores a reported mix percentage; no arithmetic connects printed figures to it without inventing a definition."* The calibration's `demandQualityBands` maps an **already-computed percentage** to a score — it does not define what the percentage is. No formula, no component weights and no minimum data requirement exist anywhere in the repository. |
| **Admissibility** | Fails, and more fundamentally than the other two. Even if IHCL published a beautiful channel mix tomorrow, the engine could not consume it: there is **no defined input** to extract into. |
| **Recommendation** | **Retain as unavailable.** Reason `DERIVATION_NOT_SUPPORTED` — unchanged. **This is a specific contract dependency, and it is the only one of the three:** capturing this input requires a *methodology decision* first — define what "demand quality mix" means, its formula, its weights, and its minimum data — which is calibration/scoring work and is explicitly outside this review's scope. |

---

## 5. A secondary finding: the BRSR does not print the LEI either

`W11-DJ-IDENTITY-03` targeted this document because it is *"the IHCL document most likely to print its LEI
alongside its CIN"* (README, IDENTITY-03). **It does not.** General Disclosure I.1 prints the CIN
`L74999MH1902PLC000183` cleanly, and the LEI `33580076CH5SBY5HWA22` **does not appear anywhere in the retrieved
text** — the same negative result as the 348-page annual report.

This is recorded for completeness, not as a new blocker. Per the standing rule, **checksum or CIN corroboration is
never LEI verification**, and this document corroborates the CIN only. The identity position is unchanged:
`IDENTITY-01` remains CLOSED on the GLEIF record, and no claim is upgraded on the strength of this document.

---

## 6. Resulting input coverage — **7 of 9**

| Input | Before | After | Reason |
| :--- | :--- | :--- | :--- |
| `occupancy` | present | present | standalone, p.62 |
| `revpar` | present | present | standalone, p.62 |
| `revparGrowth` | present | present | standalone, p.62 |
| `gopMargin` | absent | **absent** | `NOT_REPORTED` |
| `ebitdaMargin` | present | present | consolidated, p.251 |
| `feeMix` | **absent** | **PRESENT** | **captured — 11.9752 %, score 40, p.62** |
| `demandQualityMix` | absent | **absent** | `DERIVATION_NOT_SUPPORTED` |
| `debtEbitda` | present | present | consolidated, p.250/251 |
| `roic` | present | present | consolidated, p.250/251 |

Composite **79.8 → 77.8**. Why it moved *down*: capturing `feeMix` turns the `earnings-quality` pillar from
`notApplicable` into a scored **40**, which carries weight 0.05 and pulls the weighted average down. That is the
calibration working as designed — a 12 % fee mix is genuinely a weak fee mix by its own bands — not a regression.

Raw verdict **`Buy`**, qualified verdict **`PARTIAL`** — the cap holds, because two required inputs are still
absent.

## 7. Why nothing was captured

Two inputs remain refused, and they are refused for different reasons:

- **`gopMargin` — an evidence gap.** IHCL does not publish a hotel-level operating profit in this filing. A
  different filing might. Retained as `NOT_REPORTED`.
- **`demandQualityMix` — a methodology gap.** There is no defined input. No filing can close this.

`feeMix` was supportable and **was** captured. For the other two the existing decisions and absence register
remain the truthful representation, and manufacturing a figure would have required inventing either a number or a
definition.

---

## 8. What would change this outcome

- **Capturing the PDF into `documents/`** through the existing intake — original bytes, ≥2,048 bytes,
  `https` retrieval after publication, hash re-derived — would make the document *citable*. It would **not**
  by itself make any of the three inputs available, because the figures are absent and the boundary is standalone.
- **A consolidated financial filing** (the annual report already served this purpose) is the right home for
  `gopMargin` and `feeMix`, not the BRSR.
- **A methodology decision** defining `demandQualityMix` — formula, weights, minimum data — is the only route to
  that input, and it is calibration work.

---

*Reviewed against the document as served at `https://ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf`. No figure from
this review entered the sealed observation, and none was archived. Calibration and scoring methodology unchanged.*
