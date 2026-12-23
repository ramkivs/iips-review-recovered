# Issuer-2 READ2 verification sign-off (2026-12-23)

Work item `W11-EV-INDUSTRIALS-INTAKE` · `extraction-read1.json` (READ1) cross-checked
against custodied PDFs at evidence tip `81eb71d7` (26-file bundle, SHA-256 verified).
Companions: `READ2-HEAD-CHECK-SIEMENS-FY25-FINDING-2026-12-23.md`,
`PA-DECISION-AND-READ2-PACKAGE-2026-12-23.md`, `PA-RULINGS-STAGED-2026-12-23.md`.

**Independence limitation (recorded, not waived):** READ2 was performed by the Arena
continuation agent — the same agent family that produced READ1. This is a rigorous
second pass (independent extraction path via fresh `pypdf` text, scripted presence +
recomputation), but it is **not** a different-reader read. Freeze/E-06 entry should
carry this limitation or obtain a genuinely separate reader.

## Method & results

1. **Value-presence:** 152 printed-value checks against locator pages (scope heads
   confirmed consolidated for every P&L/BS/CF page). 15 initial exceptions, all
   dispositioned below — none is a wrong value after component/note verification.
2. **Derivations:** every IM value + indicative band recomputed from printed fields —
   **0 mismatches** (after corrigenda E-C1/E-S1 below).
3. **Stub math @ ₹3,129.20 (2025-09-30):** recomputed — IM-001 14.84, IM-004 40.65,
   IM-009 −0.01, IM-012 16.64 (continuing basis). Locators in custodied pack:
   consolidated P&L PDF p11, assets/liabilities p12, cash flows p13.

## Exceptions & corrigenda

| ID | Finding | Disposition |
|---|---|---|
| E-C1 | Cummins FY24 contract assets: READ1 used 2.14 (standalone note, FY24 AR PDF p218); consolidated note (PDF p309) prints **2.85** | **Corrigendum applied** in READ1 (IM-012 0.02→0.03, band 90 unchanged). FY23 0.86 / FY25 8.85 / FY26 74.12 confirmed identical consolidated vs standalone (FY26 AR PDF p306) |
| E-S1 | Siemens closing shares: READ1 used rounded 356,000,000; share-capital notes print exact subscribed/paid-up **356,120,255 @Sep-23, 356,120,505 @Sep-24 and @Mar-26** | **Corrigendum applied** (per-period exact counts; stub uses 356,120,505). IM-004/IM-009 recomputed, bands unchanged |
| E-T1 | TCI FY25 contract assets restated in FY26 AR comparatives: 1,470.77 (FY25 AR as filed, READ1) → 1,575.45 (FY26 AR comparative after reclassification) | No change: own-year as-filed value retained (consistent READ1 method). IM-012 3.27 vs 3.51 — band 90 either way. Freeze reader to confirm policy |
| E-X1 | Presence-check classes: two-component sums (TCI gross debt NC+C; Siemens contract assets NC+C — components individually verified on BS faces), note-level contract assets (TCI Other-financial-assets notes; Cummins Other-current-assets notes), parenthesised negatives (Siemens FY26 OpsCF (5,354) on CF face) | Verified component-by-component; no value changes. TCI gross-debt components: FY23 395.58+229.64, FY24 1,020.98+482.37, FY25 1,021.79+530.70, FY26 1,428.26+758.62 — all READ1 sums confirmed |

Also verified: TCI closing share counts from BS share-capital lines
(77,563,450 / 77,745,000 / 76,610,000 / 76,745,000 — buyback-adjusted, READ1 correct);
Cummins shares 277,200,000; all R-6 closes re-read from custodied csvs in READ1 builds.

## Sign-off block

- Reader: Arena continuation agent (READ2 cross-check pass; independence limitation above)
- Date: 2026-12-23
- Corpus: NOT_ASSEMBLED — READ2 does not admit the Siemens stub, waive any field,
  or authorise freeze. PA rulings D-INT-1/4/5/6 remain outstanding.
- READ1 file digest at sign-off: see git blob of `extraction-read1.json` at commit
  carrying this sign-off (recompute `sha256sum` on the committed blob; corrigenda
  E-C1/E-S1 are included in that blob).

## PA disposition (2026-12-24)

PA Decision & Sign-Off form (`PA-DECISION-SIGNOFF-2026-12-24.md`), item 6:
**READ2 independence exception WAIVED / NOT REQUIRED** for this local, single-user,
non-production, zero-distribution build. The same-agent-family limitation recorded
above is therefore accepted at PA level for this build scope; the limitation text is
retained for provenance and must be revisited if scope changes (any external
distribution, production use, or live qualification).
