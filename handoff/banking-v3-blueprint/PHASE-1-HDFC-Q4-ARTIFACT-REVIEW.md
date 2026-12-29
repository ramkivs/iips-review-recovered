# HDFC Bank Q4 FY26 — separate artifact dispositions

**Document gap: presentation_resolved. Admission: unadmitted_pending_chronology_review.** The substantive presentation has been identified and the mismatch is explained; this is not a finding that either document's provenance or timing gate has passed. No notice was overwritten, no value substituted, and no qualification, frozen V1, scoring or Phase 2 policy was changed.

The machine-readable review manifest is `PHASE-1-HDFC-Q4-ARTIFACT-MANIFEST.json` (an additive manifest, not a rewrite of the original intake/release inventories). The row explorer presents both documents on the HDFC Q4 rows and the comparison on HDFC Q4/Q2 BVPS rows.

| Submitted artifact | SHA-256 | Review |
|---|---|---|
| `1792664915776.pdf` | `34a636c43f323f5e357a6e658c819361f4b9d3bd22528dc84e628b34546bda67` | **notice_only / pointer_letter**, 1 page. Ref. SE/2026-27/14, 18 Apr 2026, points to the bank's IR page; no slides are enclosed. This is byte-identical to the previously supplied notice, which remains preserved separately. |
| `q4fy26-earnings-presentation.pdf` | `d5d998e80f1210a082f717f0a7b3e128c60089cb94fe106d32d98300054905a6` | **presentation_resolved**, 38 pages, dated 18 Apr 2026 on p1. Byte-identical to the existing HDFC Q4 intake presentation. The hash establishes equality, not issuer origin or historical possession. |

The notice's PDF signature dictionary records `2026-04-18 15:36:40 +05:30`; this is a **metadata claim**, not a validated signature or trusted timestamp. Its association with the `2026-04-18 15:41:25 +05:30` announcement slot is the operator-supplied claim, not an independently verified exchange attachment join. The pointer mentions the IR page, not a specific verified presentation byte hash. File existence, PDF dates, download or retrieval timestamps do not auto-admit either artifact. The previously known notice-versus-presentation mismatch is therefore resolved **as an artifact identification issue**, but source authentication, a provenance receipt/filing join and chronology review remain outstanding.

## BVPS cross-check — reported leads only

The 38-page presentation reports these values; page numbers are physical PDF pages:

| Q4 FY26 item | Value | Page |
|---|---:|---:|
| Standalone book value per share | ₹366/share | 30 |
| Consolidated book value per share | ₹381/share | 30 |
| Standalone equity & reserves | ₹5,629 bn | 5 |
| Average number of shares, shown with quarterly EPS | 15.39 bn | 20 |
| Standalone profit after tax | ₹192.2 bn | 4 |
| Consolidated profit | ₹203.5 bn | 27 |

The operator-reported provisional `HDFC_Bank` draft claim of **₹395** in `claims-drafts/bvps-q2fy27-drafts.json` is **₹29 above Q4 standalone** and **₹14 above Q4 consolidated**. These are only arithmetic differences across different periods and potentially different bases; they do not establish a correction or comparability. That actual draft file was not present in this checkout or the provided attachments: ₹395 is a user claim also echoed by repository review scripts, not an independent readback of the draft.

For separate context, the local Q2 FY27 presentation p31 reports **₹379 standalone / ₹395 consolidated**; its Q2 consolidated chart agrees numerically with the operator's draft claim. This does not establish the unavailable draft's scope, its source or denominator. Q4 p30 also notes pre-Q2 Sep 2025 BVPS was adjusted for the bonus issue. **Average shares used alongside quarterly EPS are not established as the period-end shares used for BVPS**; equity & reserves and PAT are not established as its numerator. Reconcile the relevant standalone/consolidated basis, shareholder attribution, numerator, exact as-of share count and action treatment against authenticated sources before Phase 2. No inferred BVPS or price-to-book has been calculated.

## Fail-closed market coverage

`corporate_actions_coverage` = **not_evidenced** and `calendar_open_record` = **not_evidenced**. The artifact dispositions and existing partial action leads do not prove comprehensive action coverage, an exchange-open calendar record, listing continuity or a valid same-share close. Neither field was promoted. All row decisions remain withheld pending their applicable gates.
