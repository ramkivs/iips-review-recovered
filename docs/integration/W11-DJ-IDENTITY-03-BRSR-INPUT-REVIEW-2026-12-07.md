# W11-DJ-IDENTITY-03 — BRSR Input Review

**Work item:** W11-DJ-IDENTITY-03 · **Review date:** 2026-12-07
**Document under review:** `IHCL-BRSR-FY2025-26.pdf` — *Business Responsibility and Sustainability Report*, FY 2025-26
**Issuer:** The Indian Hotels Company Limited · CIN `L74999MH1902PLC000183`

---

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

**Verdict of the review: the BRSR resolves none of the three outstanding inputs.** It is an ESG report, not a
financial one, and its reporting boundary is a different perimeter from the observation it would feed. Detail
follows.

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

## 3. `feeMix`

| | |
| :--- | :--- |
| **Required finding** | Management and franchise fee income over total revenue — `feeMix = feeBasedRevenue ÷ totalRevenue × 100` (`DERIVATIONS`, terms `feeBasedRevenue`, `totalRevenue`) |
| **Availability** | **Not disclosed** (numerator absent; denominator present but on the wrong perimeter) |
| **Evidence** | No management-fee income, no franchise-fee income, no fee-based revenue, and no segment note appear anywhere in the BRSR. |
| **Source** | **The near-miss to rule out:** Principle 1 disclosure Q17 gives a product/service split — Accommodation Services 44 %, Food and Beverage Services 34 %, Other Services 22 %. This is a **product mix, not a fee mix**, and is not substitutable: fee income is a *revenue type* (management and franchise contracts, largely asset-light), while "Other Services 22 %" is a residual product line that aggregates fees with everything else the hotels sell. Dividing it would report a product mix under a fee-mix label. The denominator, ₹5,379.55 crore, is at Q24(ii) and is **standalone** (§1). |
| **Calculation** | Not possible for the numerator. For the denominator, the only figure the BRSR offers is ₹5,379.55 crore standalone — which is not the observation's ₹9,689.22 crore consolidated total revenue. |
| **Admissibility** | Fails. (a) **Numerator not disclosed.** (b) **Boundary mismatch** — a standalone denominator against a consolidated record (`SCOPE_MISMATCH` in the vocabulary). (c) **Not archived**; derivative refused. Separately, the record's existing note stands: the **annual report does disclose fee income of ₹644.21 crore**, but the expected mix denominator is **undefined in the repository**, so that gap is a methodology gap and is *not* resolved by the BRSR. |
| **Recommendation** | **Retain as unavailable.** Reason `NOT_REPORTED` — unchanged. **No new contract dependency.** The pre-existing blocker (undefined mix denominator) is a methodology question, not an evidence one, and defining it is out of scope for this review. |

---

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

## 6. Resulting input coverage

**Unchanged at 6 of 9.** No input was captured, and none could be.

| Input | Before | After | Reason (unchanged) |
| :--- | :--- | :--- | :--- |
| `occupancy` | present | present | — |
| `revpar` | present | present | — |
| `revparGrowth` | present | present | — |
| `gopMargin` | **absent** | **absent** | `NOT_REPORTED` |
| `ebitdaMargin` | present | present | — |
| `feeMix` | **absent** | **absent** | `NOT_REPORTED` |
| `demandQualityMix` | **absent** | **absent** | `DERIVATION_NOT_SUPPORTED` |
| `debtEbitda` | present | present | — |
| `roic` | present | present | — |

Composite **79.8**, raw verdict **`Buy`**, qualified verdict **`PARTIAL`** — all unchanged, because no input moved.
The record was already correct; this review establishes that it is correct against a second filing as well.

---

## 7. Why nothing was captured

The three refusals are different in kind, and conflating them would obscure what would actually unblock each:

- **`gopMargin` — an evidence gap.** IHCL does not publish a hotel-level operating profit in this filing. A
  different filing might. Retained as `NOT_REPORTED`.
- **`feeMix` — an evidence gap plus a pre-existing methodology gap.** The numerator is absent here (though present
  in the annual report at ₹644.21 crore); the denominator's definition is absent from the repository. The
  methodology gap must close before the evidence gap matters.
- **`demandQualityMix` — a methodology gap.** There is no defined input. No filing can close this.

In all three cases the observation's existing decisions and absence register were already the truthful
representation. **No change to the observation was made, because none was supportable**, and manufacturing one
would have required inventing either a figure or a perimeter.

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
