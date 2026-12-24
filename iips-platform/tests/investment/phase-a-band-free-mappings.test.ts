/**
 * Phase A `G-2a` — the three band-free mapping wirings approved by `PA-PH-A-03` and `PA-PH-A-10`.
 *
 * Scope of this file: prove that the three previously `UNMAPPED` rows now consume their approved
 * source, that the value delivered is the approved formula (including a **signed negative** free cash
 * flow), and that **no scoring band or calibration file was touched**. It asserts nothing about
 * `v3.0.0`; none of it exists.
 *
 * Row under test            -> source
 *   sector.industrials::fcfYield      -> DERIVED FCF_YIELD_MCAP_PCT   (PA-PH-A-03)
 *   sector.technology::fcfYield       -> DERIVED FCF_YIELD_MCAP_PCT   (PA-PH-A-03)
 *   sector.utilities::omEfficiency    -> MAPPED  UM_OM_EFFICIENCY_PCT (PA-PH-A-10, OPERATOR_ENTERED)
 *
 * Deliberately NOT wired (frozen band family belongs to another metric; only a `v3.0.0` calibration
 * can fix that, and `G-3` is ungranted): sector.energy::fcfYield, sector.consumer::fcfYield and
 * sector.consumer::peRatio stay `CONFLICT`.
 *
 * UPDATE (W11-ED, 2026-12-08): sector.utilities::peRatio is no longer in that list. `G-3.Utilities`
 * (PHASEA-IMPL-G3-UTILITIES-PERATIO-V3) authorises its `v3.0.0` calibration, so it moved to `DERIVED`
 * on `PE_RATIO_X`. Its assertion lives in `g3-utilities-peratio.test.ts`.
 *
 * UPDATE (W11-EN): sector.energy::fcfYield left that list too — `DERIVED` on `EM-FCF-YIELD` under
 * `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3`.
 *
 * UPDATE (PA 032 / PA-PH-A-03 §9.1, owner decision 2026-12-24): sector.consumer::fcfYield left it
 * as well — `DERIVED` on `FCF_YIELD_MCAP_PCT`, scored in `v3.0.0` through its own `CM-010-fcf-yield`
 * family (a new family, not a re-anchor of `CM-002`). Its assertions live in
 * `g3-consumer-fcfyield-disposition.test.ts`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import {
  DERIVATIONS,
  allFieldMappings,
  type FieldMapping,
} from '../../src/investment/qualification/mapping';
import { OPERATING_METRICS } from '../../src/investment/contracts/operatingMetrics';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { AS_OF, FY26, fieldOf, filed, issuer, metricRecord, period, tradingPeriodValues } from './w10Fixtures';
import type {
  DatasetContent,
  NormalizedPeriod,
  PriceRecord,
  SecurityRecord,
} from '../../src/investment/fundamentals/types';

const IND = 'IN:EQISIN:IN0000000201';
const TECH = 'IN:EQISIN:IN0000000202';
const UTIL = 'IN:EQISIN:IN0000000203';

function row(engineId: string, field: string): FieldMapping {
  const found = (allFieldMappings() as readonly FieldMapping[]).find(
    (candidate) => candidate.engineId === engineId && candidate.field === field,
  );
  assert.ok(found !== undefined, `${engineId}::${field} must exist`);
  return found as FieldMapping;
}

function secFor(issuerId: string): SecurityRecord {
  return {
    securityId: `IN:ISIN:${issuerId.slice(-12)}`,
    issuerId,
    instrumentType: 'EQUITY',
    status: 'ASSESSABLE',
    statusReason: null,
  };
}

function priceFor(securityId: string, value: number): PriceRecord {
  return {
    securityId,
    value,
    currency: 'INR',
    asOf: '2026-09-29',
    kind: 'CLOSE',
    source: 'PIT_D01',
    sourceRef: `PIT_D01:${securityId}:2026-09-29`,
    adjustment: null,
  };
}

/**
 * One CONSOLIDATED V5 annual period with an explicit free-cash-flow pair:
 * FCF = operatingCashFlow - capex, market capitalisation = price x closing shares.
 */
function fcfContent(options: {
  readonly issuerId: string;
  readonly sector: string;
  readonly subSegment: string;
  readonly operatingCashFlow: number;
  readonly capex: number;
  readonly shares: number;
  readonly price: number;
  readonly datasetSchema?: DatasetContent['datasetSchema'];
  readonly extraValues?: Record<string, unknown>;
}): DatasetContent {
  const base = tradingPeriodValues({
    fiscal: FY26,
    revenue: 1_000,
    ebitda: 170,
    netProfit: 90,
    grossDebt: { shortTerm: 100, currentMaturities: 20, longTerm: 300, leases: 30 },
    capex: options.capex,
  });
  const values = {
    ...base.values,
    OPERATING_CASH_FLOW: filed(options.operatingCashFlow, FY26.periodEnd),
    CAPITAL_EXPENDITURE: filed(options.capex, FY26.periodEnd),
    SHARES_OUTSTANDING: filed(options.shares, FY26.periodEnd),
    ...(options.extraValues ?? {}),
  };
  const security = secFor(options.issuerId);
  return {
    datasetSchema: options.datasetSchema ?? 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
    issuers: [
      issuer({
        issuerId: options.issuerId,
        legalName: `${options.sector} issuer (synthetic)`,
        sector: options.sector,
        subSegment: options.subSegment,
      }),
    ],
    securities: [security],
    listings: [],
    periods: [period({ issuerId: options.issuerId, fiscal: FY26, values: values as never, derived: base.derived })],
    prices: [priceFor(security.securityId, options.price)],
    corporateActions: [],
    operatingMetrics: [],
    issues: [],
  };
}

describe('G-2a — the three band-free rows now consume their approved source', () => {
  test('industrials and technology fcfYield are DERIVED on the PA-PH-A-03 derivation', () => {
    for (const engineId of ['sector.industrials', 'sector.technology']) {
      const mapping = row(engineId, 'fcfYield');
      assert.equal(mapping.status, 'DERIVED', `${engineId}::fcfYield status`);
      assert.deepEqual(mapping.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });
      assert.equal(mapping.requirement, 'REQUIRED');
    }
    const derivation = DERIVATIONS.FCF_YIELD_MCAP_PCT;
    assert.ok(derivation !== undefined, 'the derivation must be registered');
    assert.deepEqual([...derivation.requires].sort(), ['CAPITAL_EXPENDITURE', 'OPERATING_CASH_FLOW', 'SHARES_OUTSTANDING']);
    assert.equal(derivation.unit, 'PERCENT');
    // PA-03: closing share count only; the formula states explicitly that no diluted proxy is substituted.
    assert.match(derivation.formula, /SHARES_OUTSTANDING/);
    assert.match(derivation.formula, /DILUTED_SHARES is never substituted/);
  });

  test('utilities omEfficiency is MAPPED to the PA-PH-A-10 operator-entered metric, on the non-fuel definition', () => {
    const mapping = row('sector.utilities', 'omEfficiency');
    assert.equal(mapping.status, 'MAPPED');
    assert.deepEqual(mapping.source, { kind: 'OPERATING_METRIC', metricId: 'UM_OM_EFFICIENCY_PCT' });
    const meta = OPERATING_METRICS.UM_OM_EFFICIENCY_PCT;
    assert.equal(meta.unit, 'PERCENT');
    assert.equal(meta.minimumSourceClass, 'OPERATOR_ENTERED');
    // The approved composition and denominator are the disclosure definition, not an inference.
    assert.match(meta.definition, /repairs & maintenance/i);
    assert.match(meta.definition, /excluding fuel and impairment/i);
    assert.match(meta.definition, /revenue/i);
    // No numeric band is asserted by the metric itself (D-9: evidence-first, no invented bands).
    assert.equal(meta.range.min, null);
    assert.equal(meta.range.max, null);
  });

  test('the resolved band-change candidates stay DERIVED, and nothing reverts to CONFLICT', () => {
    // sector.utilities::peRatio left this list in W11-ED (G-3.Utilities grant): it is now DERIVED.
    // sector.energy::fcfYield left it in W11-EN (G-3.Energy fcfYield grant): it is now DERIVED on EM-FCF-YIELD.
    // sector.consumer::peRatio left it in W11-EU (G-3.Consumer grant): it is now DERIVED on PE_RATIO_X. The
    // CM-009-valuation family it scores through was already approved and live (PA-W11-DK-01 D-4); the grant
    // supplied only the registry admission, and changed no band.
    // sector.consumer::fcfYield left it under PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24): it is
    // now DERIVED on FCF_YIELD_MCAP_PCT and v3.0.0 scores it through the new CM-010-fcf-yield family —
    // a new family, not a re-anchor of CM-002. The transitions are pinned so they cannot revert silently.
    const fcf = row('sector.consumer', 'fcfYield');
    assert.equal(fcf.status, 'DERIVED', 'PA 032 (2026-12-24) admitted sector.consumer::fcfYield as DERIVED');
    // The authorised transition, pinned so it cannot revert silently.
    const pe = row('sector.consumer', 'peRatio');
    assert.equal(pe.status, 'DERIVED', 'W11-EU admitted sector.consumer::peRatio as DERIVED');
  });

  test('no scoring band text moved, and the only v3.0.0 calibrations are the authorised ones', () => {
    // The frozen band families are still exactly the ones the engines score with.
    assert.match(row('sector.industrials', 'fcfYield').units.scale, /<3 \/ 3–6 \/ 6–10 \/ ≥10/);
    assert.match(row('sector.technology', 'fcfYield').units.scale, /<2 \/ 2–4 \/ 4–7 \/ ≥7/);
    assert.match(row('sector.utilities', 'omEfficiency').units.scale, /<15 \/ 15–25 \/ 25–35 \/ >35/);

    const sectorEngines = join(process.cwd(), 'src', 'sector-engines');
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
      );
    const calibrationFiles = walk(sectorEngines).filter((path) => /calibration-\d+\.\d+\.\d+\.json$/.test(path));
    const relativeCalibrationPath = (path: string): string => relative(sectorEngines, path).replace(/\\/g, '/');
    assert.ok(calibrationFiles.length > 0, 'calibration files must exist for this test to mean anything');
    // W11-DB (owner grant, 2026-12-04) authorised two v3.0.0 calibrations for the Batch 5 corrections; W11-DD
    // (HC-R3) declared the third, so healthcare's bands stop being inlined constants. W11-DO (G-3.Materials,
    // 2026-12-08) added the fourth for the MM-004/MM-008 grant; W11-DS (G-3.Capital-Markets, 2026-12-08) added
    // the fifth for CM-001; W11-ED (G-3.Utilities, 2026-12-08) added the sixth for `peRatio` under
    // PHASEA-IMPL-G3-UTILITIES-PERATIO-V3; W11-EL (G-3.Energy, 2026-12-08) added the seventh for `roce` and
    // `evEbitda` under PHASEA-IMPL-G3-ENERGY-V3. W11-EN then added `EM-FCF-YIELD` to that SAME file — no
    // eighth calibration — for `fcfYield` under PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3. W11-EQ (G-3.Insurance,
    // 2026-12-08) added the eighth, for `IM-007` under PHASEA-IMPL-G3-INSURANCE-IM007-V3. G-3.Auto
    // (PA-W11-SCORE-09, 2026-12-23) added the ninth, for the AU-002 correction and AU-007 removal.
    // Telecom v3.0.0 (local build, 2026-12-23) adds the tenth, for TL-002/TL-006 with TL-007 removed.
    // Industrials v3.0.0 (Wave 4 Order 9 Rev 2 D1, local build 2026-12-23) adds the eleventh: a generation
    // clone of v2.0.0 whose body is deep-equal to industrials-calibration-2.0.0 (loader-enforced; no band change).
    // Technology v3.0.0 (user decision, 2026-12-23) adds the twelfth, for IT services with no archetype multiplier.
    // All eleven are additive, PENDING_VERIFICATION and uncertified: a calibration decision is not a certification.
    const v3Calibrations = calibrationFiles.filter((path) => path.endsWith('-3.0.0.json'));
    assert.deepEqual(
      v3Calibrations.map(relativeCalibrationPath).sort(),
      [
        'auto/automobile-calibration-3.0.0.json',
        'capital-markets/capital-markets-calibration-3.0.0.json',
        'consumer/consumer-calibration-3.0.0.json',
        'energy/energy-calibration-3.0.0.json',
        'healthcare/healthcare-calibration-3.0.0.json',
        'hospitality/hospitality-calibration-3.0.0.json',
        'industrials/industrials-calibration-3.0.0.json',
        'insurance/insurance-calibration-3.0.0.json',
        'materials/materials-metals-calibration-3.0.0.json',
        'technology/technology-calibration-3.0.0.json',
        'telecom/telecommunications-calibration-3.0.0.json',
        'utilities/utilities-calibration-3.0.0.json',
      ],
      'only the eleven authorised v3.0.0 calibrations may exist',
    );
    for (const path of v3Calibrations) {
      const relativePath = relativeCalibrationPath(path);
      // Telecom v3.0.0 (local build, 2026-12-23) is the tenth authorised generation: exactly one telecom
      // v3.0.0 calibration may exist, and it must be this one.
      if (relativePath.startsWith('telecom/')) {
        assert.equal(relativePath, 'telecom/telecommunications-calibration-3.0.0.json');
      }
      // Utilities is granted for `peRatio` ONLY: the one utilities calibration is the authorised generation.
      if (relativePath.startsWith('utilities/')) {
        assert.equal(relativePath, 'utilities/utilities-calibration-3.0.0.json');
      }
      // Energy is granted for `roce` and `evEbitda` ONLY (PHASEA-IMPL-G3-ENERGY-V3), so exactly one energy v3
      // calibration may exist, and it must be the authorised generation. `EM-FCF-YIELD` was excluded from the
      // grant and must not appear in it — asserted in `g3-energy-roce-evebitda.test.ts`.
      if (relativePath.startsWith('energy/')) {
        assert.equal(relativePath, 'energy/energy-calibration-3.0.0.json');
      }
      const json = JSON.parse(readFileSync(path, 'utf8')) as { governance?: { status?: string; liveQualificationAllowed?: boolean; certified?: boolean } };
      assert.equal(json.governance?.status, 'PENDING_VERIFICATION', `${path} must ship PENDING_VERIFICATION`);
      assert.equal(json.governance?.liveQualificationAllowed, false, `${path} may not authorise live qualification`);
      assert.equal(json.governance?.certified, false, `${path} may not claim certification`);
      // PA-W11-SCORE-01 ratified the three W11-DD ladders only, so only those may cite it. The materials
      // generation is authorised separately by G-3.Materials / PA-PH-A-06 §12.1; it must carry that authority in
      // governance.authority and must NOT claim the W11-DD instrument, which did not cover it.
      const ratification = (json as { ratification?: { instrument?: string; ratifiedScores?: number[] } }).ratification;
      if (relativePath.startsWith('materials/') ||
          relativePath.startsWith('capital-markets/') ||
          relativePath.startsWith('energy/') ||
          relativePath.startsWith('utilities/') ||
          relativePath.startsWith('insurance/') ||
          relativePath.startsWith('auto/') ||
          relativePath.startsWith('technology/') ||
          relativePath.startsWith('telecom/') ||
          relativePath.startsWith('industrials/')) {
        assert.equal(ratification, undefined, `${path} must not claim a ratification instrument that did not cover it`);
        const authority = (json as unknown as { governance?: { authority?: string } }).governance?.authority ?? '';
        if (relativePath.startsWith('energy/')) {
          // G-3.Energy is two rows. The bindings are PA-PH-A-06 §12.1(1)-(2), which enumerates no Energy band
          // value; the eight scores are the separate decision PA-W11-SCORE-05. Neither may be credited with
          // the other's contribution, and the grant names itself.
          assert.match(authority, /PHASEA-IMPL-G3-ENERGY-V3/, `${path} must cite its own grant authority`);
          assert.match(authority, /PA-W11-SCORE-05/, `${path} must cite the separate score decision`);
          assert.match(authority, /PA-PH-A-06/, `${path} must cite the binding authority`);
          // W11-EN added a third row under a different instrument: PA-PH-A-03 enumerates its own four scores,
          // so the file must name that grant and ruling too — and must not mis-attribute those scores to a
          // PA-W11-SCORE decision, which does not exist for this family.
          assert.match(authority, /PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3/, `${path} must cite the fcfYield grant`);
          assert.match(authority, /PA-PH-A-03/, `${path} must cite the fcfYield ruling`);
        } else if (relativePath.startsWith('auto/')) {
          assert.match(authority, /G-3\.Auto/, `${path} must cite its own grant authority`);
          assert.match(authority, /PA-W11-SCORE-09/, `${path} must cite its score decision`);
        } else if (relativePath.startsWith('utilities/')) {
          // G-3.Utilities is narrower still: one row. The authority must name the grant, and the scores must
          // be attributed to the separate score decision — never to PA-PH-A-05, which withheld them.
          assert.match(authority, /PHASEA-IMPL-G3-UTILITIES-PERATIO-V3/, `${path} must cite its own grant authority`);
          assert.match(authority, /PA-W11-SCORE-04/, `${path} must cite the separate score decision`);
        } else if (relativePath.startsWith('technology/') || relativePath.startsWith('telecom/')) {
          // Technology and Telecom v3.0.0 are local, user-decided builds (2026-12-23): no signed grant instrument exists for
          // them, so the authority must name the user decision itself and must not invent a PA-/PHASEA- instrument.
          assert.match(authority, /User decision.*2026-12-23/, `${path} must cite the user decision that authorised it`);
          assert.doesNotMatch(authority, /PA-W11-SCORE|PHASEA-IMPL/, `${path} must not claim an instrument that does not exist`);
        } else if (relativePath.startsWith('industrials/')) {
          // Industrials v3.0.0 is a local, user-decided generation clone (Wave 4 Order 9 Rev 2 D1,
          // 2026-12-23): no signed grant instrument exists for it, so the authority must name the user
          // decision itself and must not invent a PA-W11-SCORE/PHASEA-IMPL instrument.
          assert.match(authority, /User decision.*2026-12-23/, `${path} must cite the user decision that authorised it`);
          assert.doesNotMatch(authority, /PA-W11-SCORE|PHASEA-IMPL/, `${path} must not claim an instrument that does not exist`);
        } else if (relativePath.startsWith('insurance/')) {
          // G-3.Insurance is the fourth instrument shape, and the only one where the binding authority
          // enumerated NEITHER boundaries NOR scores: PA-PH-A-07 §13.1(3) approves the formula and the IRDAI
          // Total EoM basis, and its Numeric Scope Limit forbids inferring the numbers. All seven integers come
          // from the separate decision PA-W11-SCORE-07. Both must be cited, and neither may be credited with the
          // other's contribution.
          assert.match(authority, /PHASEA-IMPL-G3-INSURANCE-IM007-V3/, `${path} must cite its own grant authority`);
          assert.match(authority, /PA-W11-SCORE-07/, `${path} must cite the separate score decision`);
          assert.match(authority, /PA-PH-A-07/, `${path} must cite the binding authority`);
        } else {
          assert.match(
            authority,
            /G-3\.Materials.*PA-PH-A-06|PA-W11-SCORE-02/,
            `${path} must cite its own grant authority`,
          );
        }
      } else {
        assert.equal(ratification?.instrument, 'PA-W11-SCORE-01', `${path} must cite the ratified instrument`);
        assert.ok((ratification?.ratifiedScores ?? []).length >= 3, `${path} must record the ratified ladder`);
      }
    }
    assert.equal(existsSync(join(sectorEngines, 'materials', 'scoring', 'MaterialsScoreEngineV2.ts')), true);
  });
});

describe('G-2a — the approved formula is consumed, and a negative numerator survives', () => {
  test('industrials: 100 × (160 − 100) ÷ (25 × 100) = 2.4%', () => {
    const report = qualifyIssuerToEngines({
      content: fcfContent({ issuerId: IND, sector: 'Industrials', subSegment: 'capital goods', operatingCashFlow: 160, capex: 100, shares: 100, price: 25 }),
      issuerId: IND,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'fcfYield');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 2.4);
    assert.equal(field.unit, 'PERCENT');
  });

  test('industrials: signed negative FCF is preserved, not floored and not refused — 100 × (60 − 100) ÷ 2,500 = −1.6%', () => {
    const report = qualifyIssuerToEngines({
      content: fcfContent({ issuerId: IND, sector: 'Industrials', subSegment: 'capital goods', operatingCashFlow: 60, capex: 100, shares: 100, price: 25 }),
      issuerId: IND,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'fcfYield');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, -1.6);
    assert.ok(field.value !== null && (field.value as number) < 0, 'a negative yield must reach the engine as negative');
  });

  test('technology consumes the same derivation: 100 × (160 − 100) ÷ 2,500 = 2.4%', () => {
    const report = qualifyIssuerToEngines({
      content: fcfContent({ issuerId: TECH, sector: 'Technology', subSegment: 'it-services', operatingCashFlow: 160, capex: 100, shares: 100, price: 25 }),
      issuerId: TECH,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    const field = fieldOf(report as never, 'sector.technology', 'fcfYield');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 2.4);
  });

  test('a frozen V6 anti-smuggling guard still fires on a pre-V6 dataset', () => {
    const report = qualifyIssuerToEngines({
      content: fcfContent({
        issuerId: IND,
        sector: 'Industrials',
        subSegment: 'capital goods',
        operatingCashFlow: 160,
        capex: 100,
        shares: 100,
        price: 25,
        extraValues: { LEASE_PRINCIPAL_PAID: filed(10, FY26.periodEnd) },
      }),
      issuerId: IND,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'fcfYield');
    assert.equal(field.outcome, 'UNSUPPORTED');
    assert.ok(field.codes.includes('FIELD_SOURCE_UNSUPPORTED'), field.codes.join(','));
  });

  test('utilities omEfficiency consumes the canonical UM_OM_EFFICIENCY_PCT record', () => {
    const base = tradingPeriodValues({
      fiscal: FY26,
      revenue: 1_000,
      ebitda: 170,
      netProfit: 90,
      grossDebt: { shortTerm: 100, currentMaturities: 20, longTerm: 300, leases: 30 },
      capex: 60,
    });
    const periods: readonly NormalizedPeriod[] = [
      period({ issuerId: UTIL, fiscal: FY26, values: base.values as never, derived: base.derived }),
    ];
    const content = (withMetric: boolean): DatasetContent => ({
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
      issuers: [issuer({ issuerId: UTIL, legalName: 'Regulated Utility (synthetic)', sector: 'Utilities', subSegment: 'regulated-electric' })],
      securities: [],
      listings: [],
      periods,
      prices: [],
      corporateActions: [],
      operatingMetrics: withMetric
        ? [
            metricRecord({
              issuerId: UTIL,
              metricId: 'UM_OM_EFFICIENCY_PCT',
              value: 22,
              unit: 'PERCENT',
              periodEnd: FY26.periodEnd,
              sourceClass: 'OPERATOR_ENTERED',
              observedAt: '2026-05-16',
            }),
          ]
        : [],
      issues: [],
    });

    const resolved = qualifyIssuerToEngines({ content: content(true), issuerId: UTIL, asOf: AS_OF, engineIds: ['sector.utilities'] });
    const field = fieldOf(resolved as never, 'sector.utilities', 'omEfficiency');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 22);

    // Absence is a refusal, never a zero and never a reconstruction from OTHER_EXPENSES.
    const absent = qualifyIssuerToEngines({ content: content(false), issuerId: UTIL, asOf: AS_OF, engineIds: ['sector.utilities'] });
    const missing = fieldOf(absent as never, 'sector.utilities', 'omEfficiency');
    assert.notEqual(missing.outcome, 'RESOLVED');
    assert.ok(missing.codes.length > 0, 'an absent O&M disclosure must carry a refusal code');
    assert.equal(missing.value, null);
  });
});
