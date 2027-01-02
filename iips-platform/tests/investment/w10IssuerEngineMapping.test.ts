/**
 * W10 — issuer-to-engine mapping contract suite.
 *
 * Guards the inventory itself: every declared input of the 13 certified engines is mapped exactly once,
 * every mapping record is complete, and every mapping status is honoured by the resolver. It also pins
 * the published matrix to the registry, so the document cannot drift from the code that applies it.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CERTIFIED_ENGINES } from '../../src/integration/EngineRegistry';
import { LINE_ITEMS } from '../../src/investment/contracts/lineItems';
import { OPERATING_METRICS, type MetricId } from '../../src/investment/contracts/operatingMetrics';
import {
  DERIVATIONS,
  MATRIX_BEGIN,
  MATRIX_END,
  TRACKED_ENGINE_PROFILES,
  allFieldMappings,
  mappingTotals,
  renderMappingMatrixMarkdown,
} from '../../src/investment/qualification';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { BANK, AS_OF, bankDataset, fieldOf, FY26, metricRecord } from './w10Fixtures';

const ROOT = resolve(__dirname, '..', '..', '..');
const DOC = join(ROOT, 'docs', 'integration', 'W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md');

const MAPPINGS = allFieldMappings();

/** Extract the declared property names of an `export interface …Input { … }` block. */
function declaredFields(path: string): string[] {
  const source = readFileSync(join(ROOT, path), 'utf8');
  const block = /export interface\s+\w+Input\s*\{([\s\S]*?)\n\}/.exec(source);
  assert.ok(block !== null, `no *Input interface found in ${path}`);
  const fields: string[] = [];
  for (const line of block[1]!.split('\n')) {
    if (/\[key:\s*string\]/.test(line)) continue;
    const match = /^\s*(?:readonly\s+)?(?:'([A-Z]{2}-\d{3})'|([A-Za-z][A-Za-z0-9]*))\??\s*:/.exec(line);
    if (match === null) continue;
    const name = match[1] ?? match[2];
    if (name === undefined || name === 'readonly') continue;
    fields.push(name);
  }
  return fields;
}

describe('W10 mapping — registry completeness against the frozen engines', () => {
  test('all thirteen certified engines are represented exactly once', () => {
    assert.equal(TRACKED_ENGINE_PROFILES.length, 13);
    assert.equal(CERTIFIED_ENGINES.length, 13);
    const tracked = TRACKED_ENGINE_PROFILES.map((profile) => profile.engineId).sort();
    const certified = CERTIFIED_ENGINES.map((entry) => entry.engineId).sort();
    assert.deepEqual(tracked, certified, 'the qualification registry must cover the certified registry exactly');
  });

  test('engine identity, sector family and calibration version mirror the certified registry', () => {
    for (const profile of TRACKED_ENGINE_PROFILES) {
      const certified = CERTIFIED_ENGINES.find((entry) => entry.engineId === profile.engineId);
      assert.ok(certified !== undefined, `${profile.engineId} is not certified`);
      assert.equal(profile.certifiedSectorFamily, certified.sectorFamily);
      assert.equal(profile.engineId.startsWith('sector.'), true);
      assert.equal(profile.ies, certified.ies);
      assert.equal(profile.engineVersion, certified.engineVersion);
      assert.equal(profile.calibrationVersion, certified.calibrationProfile);
    }
  });

  test('every declared interface field is mapped exactly once, with no invented extras', () => {
    for (const profile of TRACKED_ENGINE_PROFILES) {
      const declared = declaredFields(profile.declaredIn).sort();
      const mapped = profile.fields.map((field) => field.field).sort();
      assert.deepEqual(mapped, declared, `${profile.engineId}: registry and frozen interface differ`);
      assert.equal(new Set(mapped).size, mapped.length, `${profile.engineId}: duplicate field mapping`);
    }
  });

  test('index signatures are declared as such and never expand the mapped field list', () => {
    for (const profile of TRACKED_ENGINE_PROFILES) {
      const source = readFileSync(join(ROOT, profile.declaredIn), 'utf8');
      const hasIndex = /\[key:\s*string\]:\s*unknown/.test(source);
      assert.equal(profile.hasIndexSignature, hasIndex, `${profile.engineId}: index-signature flag mismatch`);
      assert.equal(profile.fields.some((field) => field.field === '[key: string]'), false);
    }
  });

  test('every mapping publishes the complete attribute set, with no empty value', () => {
    const requiredKeys = [
      'engineId',
      'field',
      'label',
      'declaredType',
      'requirement',
      'status',
      'meaning',
      'evidenceSource',
      'transformation',
      'period',
      'basis',
      'scope',
      'missingSemantics',
      'zeroSemantics',
      'invalidSemantics',
      'freshness',
      'freshnessKind',
      'dataQuality',
      'confidence',
      'calibrationImplication',
    ] as const;
    for (const mapping of MAPPINGS) {
      for (const key of requiredKeys) {
        const value = mapping[key];
        assert.equal(typeof value, 'string', `${mapping.engineId}/${mapping.field}: ${key} must be a string`);
        assert.notEqual((value as string).trim(), '', `${mapping.engineId}/${mapping.field}: ${key} is empty`);
      }
      assert.ok(['MAPPED', 'DERIVED', 'UNMAPPED', 'CONFLICT'].includes(mapping.status));
      // 'OPTIONAL' exists solely for the PA 049 Option A contract flip (usageGrowth, executed
      // 2026-12-22): evaluated and published, never blocking.
      assert.ok(['REQUIRED', 'CONDITIONAL', 'OPTIONAL', 'DECISION_FLAG', 'DECLARED_UNUSED'].includes(mapping.requirement));
      assert.notEqual(mapping.units.engineUnit.trim(), '', `${mapping.engineId}/${mapping.field}: units missing`);
      assert.notEqual(mapping.units.scale.trim(), '', `${mapping.engineId}/${mapping.field}: scale missing`);
    }
  });

  test('MAPPED fields name a canonical operating metric whose unit the engine expects', () => {
    for (const mapping of MAPPINGS.filter((candidate) => candidate.status === 'MAPPED' && candidate.source.kind === 'OPERATING_METRIC')) {
      const source = mapping.source as { kind: 'OPERATING_METRIC'; metricId: MetricId };
      const meta = OPERATING_METRICS[source.metricId];
      assert.ok(meta !== undefined, `${mapping.engineId}/${mapping.field}: unknown metric ${source.metricId}`);
      assert.equal(mapping.units.engineUnit, meta.unit, `${mapping.engineId}/${mapping.field}: engine unit != canonical unit`);
      assert.equal(mapping.units.sourceUnit?.split(';')[0]?.trim(), meta.unit);
    }
  });

  test('MAPPED selectors are the only enum mappings, and DERIVED fields name a closed derivation', () => {
    const allowedSelectorKinds = new Set([
      'ISSUER_SUBSECTOR',
      'ISSUER_CLINICAL_QUALITY',
      'ISSUER_BUSINESS_MODEL',
      'ISSUER_ARCHETYPE',
      'ISSUER_HYBRID_DOMINANT',
    ]);
    for (const mapping of MAPPINGS) {
      if (mapping.status === 'MAPPED' && mapping.source.kind === 'SUBSECTOR_OPERATING_METRIC') {
        // PA-B4-QUAL-01 (2026-12-24): MM-002 routes to the subsegment's own operating metric on v1 too —
        // the multi-metric twin of the OPERATING_METRIC unit check above.
        const metricBySubsector = (mapping.source as { metricBySubsector: Record<string, MetricId> }).metricBySubsector;
        assert.ok(Object.keys(metricBySubsector).length > 0, `${mapping.engineId}/${mapping.field}: empty metricBySubsector`);
        for (const [subsegment, metricId] of Object.entries(metricBySubsector)) {
          const meta = OPERATING_METRICS[metricId];
          assert.ok(meta !== undefined, `${mapping.engineId}/${mapping.field}: unknown metric ${metricId} for ${subsegment}`);
          // engineUnit may carry the frozen scale qualifier (e.g. 'COUNT (tonnes/units)') around the
          // canonical unit — the same wording the certified engine contract publishes.
          assert.ok(
            mapping.units.engineUnit.includes(meta.unit),
            `${mapping.engineId}/${mapping.field}: engine unit '${mapping.units.engineUnit}' does not name canonical unit ${meta.unit} for ${subsegment}`,
          );
        }
      } else if (mapping.status === 'MAPPED' && mapping.source.kind !== 'OPERATING_METRIC') {
        assert.equal(allowedSelectorKinds.has(mapping.source.kind), true, `${mapping.engineId}/${mapping.field}: unexpected mapped source`);
        assert.equal(mapping.units.engineUnit, 'ENUM');
      }
      if (mapping.status === 'DERIVED') {
        assert.equal(mapping.source.kind, 'DERIVATION', `${mapping.engineId}/${mapping.field}: DERIVED without a derivation`);
        const id = (mapping.source as { kind: 'DERIVATION'; derivationId: keyof typeof DERIVATIONS }).derivationId;
        assert.ok(DERIVATIONS[id] !== undefined, `${mapping.engineId}/${mapping.field}: unknown derivation ${id}`);
        for (const item of DERIVATIONS[id].requires) {
          assert.ok(LINE_ITEMS[item] !== undefined, `${id} requires unknown line item ${item}`);
        }
        for (const metricId of DERIVATIONS[id].requiresMetrics ?? []) {
          assert.ok(OPERATING_METRICS[metricId] !== undefined, `${id} requires unknown operating metric ${metricId}`);
        }
      }
      if (mapping.applicability.kind === 'SUBSECTOR') {
        assert.ok(mapping.applicability.applicableSubsectors.length > 0, `${mapping.engineId}/${mapping.field}: empty applicableSubsectors`);
        assert.ok(mapping.applicability.notApplicableSubsectors.length > 0, `${mapping.engineId}/${mapping.field}: empty notApplicableSubsectors`);
        const overlap = mapping.applicability.applicableSubsectors.filter((sub) =>
          mapping.applicability.kind === 'SUBSECTOR' && mapping.applicability.notApplicableSubsectors.includes(sub),
        );
        assert.deepEqual(overlap, [], `${mapping.engineId}/${mapping.field}: overlapping subsector applicability rules`);
      }
      if (mapping.status === 'UNMAPPED') {
        assert.equal(mapping.transformation.startsWith('none'), true, `${mapping.engineId}/${mapping.field}: an unmapped field must not declare a transformation`);
      }
      if (mapping.status === 'CONFLICT') {
        assert.match(mapping.calibrationImplication, /conflict|invert|double|band|scale|direction|USD|quintile|quarter|quartile|margin/i);
      }
    }
  });

  test('decision flags and unread declarations are never required', () => {
    for (const mapping of MAPPINGS.filter((candidate) => candidate.requirement === 'DECISION_FLAG' || candidate.requirement === 'DECLARED_UNUSED')) {
      assert.notEqual(mapping.requirement, 'REQUIRED');
      assert.ok(['UNMAPPED', 'MAPPED', 'DERIVED', 'CONFLICT'].includes(mapping.status));
    }
    assert.ok(MAPPINGS.some((mapping) => mapping.requirement === 'DECISION_FLAG'));
    assert.ok(MAPPINGS.some((mapping) => mapping.requirement === 'DECLARED_UNUSED'));
  });

  test('each engine declares required inputs, and engines blocked in the registry are named', () => {
    for (const profile of TRACKED_ENGINE_PROFILES) {
      assert.ok(profile.fields.some((field) => field.requirement === 'REQUIRED'), `${profile.engineId} has no required inputs`);
    }
    const totals = mappingTotals();
    assert.equal(totals.engines, 13);
    assert.equal(totals.fields, MAPPINGS.length);
    // G-2b (PA-PH-A-20) promotes materials archetype from CONDITIONAL/UNMAPPED to REQUIRED/MAPPED: 115 -> 116.
    // PA 049 Option A (contract flip executed 2026-12-22) moves technology usageGrowth REQUIRED -> OPTIONAL:
    // 116 -> 115. The Batch-6 cut-over (2026-12-24) moves TL-007 (PA-PH-A-17), AU-007 (PA-PH-A-18),
    // MM-007 (PA-PH-A-19 Option B), brandLoyalty (PA 030 Option A) and demandQualityMix (PA 016 Option A)
    // to DECLARED_UNUSED: they leave the required register, 115 -> 110.
    // Operator ruling 2026-12-31 (INFY rdIntensity evidence review, PA 049 Option A shape) moves
    // technology rdIntensity REQUIRED -> OPTIONAL: 110 -> 109.
    assert.equal(totals.required, 109);
    // G-2a (PA-PH-A-09, -11, -16) wires three previously UNMAPPED REQUIRED rows
    // (utilities ffoDebt, industrials orderGrowth, industrials projectRiskExposure) to closed derivations,
    // and G-2b maps materials archetype, so mapped-or-derived rises 80 -> 84.
    // G-2a band-free wiring (PA-PH-A-03, PA-PH-A-10): industrials and technology fcfYield -> the common
    // FCF_YIELD_MCAP_PCT derivation, utilities omEfficiency -> UM_OM_EFFICIENCY_PCT. 84 -> 87, 32 -> 29.
    // W11-DB (Batch 5 methodology, owner-approved 2026-12-04) wires the last eight no-method rows
    // (HC-007, HC-012, hospitality ebitdaMargin/roic, consumer priceContribution/marginResilience/roic,
    // technology evRevenue): 87 -> 95, 29 -> 21 (9 UNMAPPED + 12 CONFLICT).
    // W11-DO (G-3.Materials, 2026-12-08) resolved MM-004 and MM-008: 95 -> 97, 21 -> 19. W11-DS
    // (G-3.Capital-Markets, 2026-12-08) resolved CM-001: 97 -> 98, 19 -> 18 (7 UNMAPPED + 11 CONFLICT).
    // W11-ED (G-3.Utilities, 2026-12-08) resolves utilities peRatio to DERIVED: 98 -> 99, 18 -> 17.
    // W11-EL (G-3.Energy, 2026-12-08) resolves energy roce (ROCE_CLOSING_PCT) and evEbitda
    // (EV_TO_TRAILING_EBITDA_X) to DERIVED: 99 -> 101, 17 -> 15. W11-EN resolves energy fcfYield
    // (FCF_YIELD_MCAP_PCT): 101 -> 102, 15 -> 14. W11-EQ resolves insurance IM-007 (IM_EXPENSE_RATIO_PCT):
    // 102 -> 103, 14 -> 13 (6 UNMAPPED + 7 CONFLICT). W11-EU (G-3.Consumer, 2026-12-08) resolves
    // consumer peRatio to DERIVED (PE_RATIO_X): 103 -> 104, 13 -> 12 (6 UNMAPPED + 6 CONFLICT).
    // Telecom v3.0.0 (local build, 2026-12-23) resolves TL-006 to DERIVED on TELECOM_FCF_YIELD_MCAP_PCT:
    // 104 -> 105, 11 -> 10 (4 UNMAPPED + 6 CONFLICT). PA 032 / PA-PH-A-03 §9.1 (owner decision
    // 2026-12-24) resolves sector.consumer fcfYield to DERIVED on FCF_YIELD_MCAP_PCT:
    // 105 -> 106, 10 -> 9 (4 UNMAPPED + 5 CONFLICT). The Batch-6 cut-over (2026-12-24) then removes
    // five blocked rows from the required set entirely (115 -> 110), leaving 106 authorised and
    // 4 blocked (0 UNMAPPED + 4 CONFLICT): TL-002, TL-005, AU-002, MM-002. PA-B4-QUAL-01 (2026-12-24)
    // then promotes TL-005 -> DERIVED (GROSS_DEBT_TO_EBITDA_X), AU-002 -> MAPPED and MM-002 -> MAPPED
    // (subsegment-routed V5 kt metrics): 106 -> 109 authorised, 4 -> 1 blocked (0 UNMAPPED + 1 CONFLICT):
    // TL-002 only. The EV-1 TL-002 admission (2026-12-24) then promoted TL-002 -> MAPPED on the
    // admitted nine-observation issuer corpus: 109 -> 110 authorised, 1 -> 0 blocked.
    // Operator ruling 2026-12-31 then moves technology rdIntensity (DERIVED) out of the required
    // set to OPTIONAL (no governed CONSOLIDATED nil for RD_DEVELOPMENT_CAPITALISED; declined to
    // invent a cross-scope acceptance): 110 -> 109 authorised, blocked stays 0.
    assert.equal(totals.requiredMappedOrDerived, 109);
    assert.equal(totals.required - totals.requiredMappedOrDerived, 0);
    // W11-DB closes the last two healthcare rows, so healthcare joins banking and industrials as an engine with
    // no structurally blocked required input: 2 -> 3. W11-DS closes CM-001, the only blocked Capital Markets
    // row, so capital markets joins them: 3 -> 4. W11-ED resolves the last blocked Utilities row (peRatio),
    // so utilities joins too: 4 -> 5.
    //
    // "Structurally unblocked" is a mapping statement, NOT a qualification claim: every REQUIRED Utilities
    // row now names a governed source, but the engine is still uncertified, `PENDING_VERIFICATION`, and the
    // six other Utilities G-3 items and the Q-GAP-3 selectors remain unresolved.
    // W11-EL resolved energy roce and evEbitda but left `fcfYield` CONFLICT, so energy stayed out of this set
    // and the count stayed 5 — W11-EL §8's projection was unachievable within that grant's own scope and was
    // recorded as a corrected projection. W11-EN resolves `fcfYield`, energy's last blocked REQUIRED row, so
    // energy now joins: 5 -> 6. A mapping statement only — the v3 generation ships PENDING_VERIFICATION with
    // liveQualificationAllowed false, so `sector.energy` is no closer to certification or routing.
    // W11-EQ resolves insurance IM-007, the only blocked Insurance REQUIRED row, so insurance joins: 6 -> 7.
    // A mapping statement only: `insurance-calibration-3.0.0.json` ships PENDING_VERIFICATION with
    // liveQualificationAllowed false, so `sector.insurance` is no closer to certification or routing.
    // PA 049 Option A (2026-12-22): technology's last blocked REQUIRED row (usageGrowth) left the
    // required set, so sector.technology joins the structurally unblocked engines: 7 -> 8.
    // The Batch-6 cut-over (2026-12-24) removes the last blocked rows on Consumer (brandLoyalty) and
    // Hospitality (demandQualityMix): both join, 8 -> 10. PA-B4-QUAL-01 (2026-12-24) promotes Auto
    // (AU-002) and Materials (MM-002): 10 -> 12. A mapping statement only — the certified v1 engines
    // keep their frozen reads behind the promotion. The EV-1 TL-002 admission (2026-12-24) then
    // promoted TL-002, so Telecom joins: 12 -> 13 — every engine is structurally clean.
    assert.equal(
      totals.enginesWithNoStructuralBlocker,
      13,
      'Auto (after the PA-B4-QUAL-01 AU-002 promotion), Banking (closing-balance ratio gate), Capital Markets (after CM-001), Consumer (after the Batch-6 brandLoyalty removal), Energy (after roce/evEbitda/fcfYield), Healthcare (after HC-007/HC-012), Hospitality (after the Batch-6 demandQualityMix removal), Industrials, Insurance (after IM-007), Materials (after the PA-B4-QUAL-01 MM-002 promotion), Technology (after the PA 049 usageGrowth flip), Telecom (after the EV-1 TL-002 admission), Utilities (after peRatio)',
    );

    const indArchetype = MAPPINGS.find((candidate) => candidate.engineId === 'sector.industrials' && candidate.field === 'archetype');
    assert.equal(indArchetype?.status, 'MAPPED');
    assert.equal(indArchetype?.source.kind, 'ISSUER_ARCHETYPE');

    const evEbitda = MAPPINGS.find((candidate) => candidate.engineId === 'sector.industrials' && candidate.field === 'evEbitda');
    assert.equal(evEbitda?.status, 'DERIVED');
    assert.deepEqual(evEbitda?.source, { kind: 'DERIVATION', derivationId: 'EV_TO_TRAILING_EBITDA_X' });

    // W11-EL: the two Energy rows resolve CONFLICT -> DERIVED. They are DERIVED and not MAPPED: both are
    // derivation-sourced (ROCE needs closing capital employed, EV/EBITDA needs a governed price and net debt),
    // so neither has a canonical metric to pass through unchanged.
    const energyRoce = MAPPINGS.find((candidate) => candidate.engineId === 'sector.energy' && candidate.field === 'roce');
    assert.equal(energyRoce?.status, 'DERIVED');
    assert.notEqual(energyRoce?.status, 'MAPPED');
    assert.deepEqual(energyRoce?.source, { kind: 'DERIVATION', derivationId: 'ROCE_CLOSING_PCT' });

    const energyEvEbitda = MAPPINGS.find((candidate) => candidate.engineId === 'sector.energy' && candidate.field === 'evEbitda');
    assert.equal(energyEvEbitda?.status, 'DERIVED');
    assert.notEqual(energyEvEbitda?.status, 'MAPPED');
    assert.deepEqual(energyEvEbitda?.source, { kind: 'DERIVATION', derivationId: 'EV_TO_TRAILING_EBITDA_X' });

    // W11-EN resolves the Energy row, fcfYield, on FCF_YIELD_MCAP_PCT. PA 032 / PA-PH-A-03 §9.1
    // (owner decision 2026-12-24) resolves `sector.consumer::fcfYield` on the same derivation —
    // the two rows now agree, and the consumer row carries its v3 CM-010-fcf-yield family.
    const energyFcf = MAPPINGS.find((candidate) => candidate.engineId === 'sector.energy' && candidate.field === 'fcfYield');
    assert.equal(energyFcf?.status, 'DERIVED');
    assert.deepEqual(energyFcf?.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });
    const consumerFcf = MAPPINGS.find((candidate) => candidate.engineId === 'sector.consumer' && candidate.field === 'fcfYield');
    assert.equal(consumerFcf?.status, 'DERIVED');
    assert.deepEqual(consumerFcf?.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });

    // Telecom v3.0.0 (local build, 2026-12-23): TL-006 resolves UNMAPPED -> DERIVED on
    // TELECOM_FCF_YIELD_MCAP_PCT. TL-002 moved CONFLICT -> MAPPED with the EV-1 admission
    // (2026-12-24, admitted nine-observation corpus); its v3.0.0 millions unit/bands and TL-007's
    // removal stay laterVersions dispositions.
    const tl006 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.telecom' && candidate.field === 'TL-006');
    assert.equal(tl006?.status, 'DERIVED');
    assert.deepEqual(tl006?.source, { kind: 'DERIVATION', derivationId: 'TELECOM_FCF_YIELD_MCAP_PCT' });
    const tl002 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.telecom' && candidate.field === 'TL-002');
    assert.equal(tl002?.status, 'MAPPED');
    assert.equal(tl002?.laterVersions?.[0]?.engineVersion, '3.0.0');
    assert.equal(tl002?.laterVersions?.[0]?.disposition, 'SCORED');
    const tl007 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.telecom' && candidate.field === 'TL-007');
    assert.equal(tl007?.status, 'UNMAPPED');
    assert.equal(tl007?.laterVersions?.[0]?.disposition, 'DECOMMISSIONED');

    const rdTech = MAPPINGS.find((candidate) => candidate.engineId === 'sector.technology' && candidate.field === 'rdIntensity');
    assert.equal(rdTech?.status, 'DERIVED');
    assert.deepEqual(rdTech?.source, { kind: 'DERIVATION', derivationId: 'RD_INTENSITY_PCT' });

    const rdAuto = MAPPINGS.find((candidate) => candidate.engineId === 'sector.auto' && candidate.field === 'AU-006');
    assert.equal(rdAuto?.status, 'DERIVED');
    assert.deepEqual(rdAuto?.source, { kind: 'DERIVATION', derivationId: 'RD_INTENSITY_PCT' });

    const au001 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.auto' && candidate.field === 'AU-001');
    assert.equal(au001?.status, 'MAPPED');
    assert.equal(au001?.applicability.kind, 'SUBSECTOR');

    const mm002 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.materials' && candidate.field === 'MM-002');
    assert.equal(mm002?.status, 'MAPPED');
    assert.equal(mm002?.source.kind, 'SUBSECTOR_OPERATING_METRIC');

    const feeMix = MAPPINGS.find((candidate) => candidate.engineId === 'sector.hospitality' && candidate.field === 'feeMix');
    assert.equal(feeMix?.status, 'DERIVED');
    assert.deepEqual(feeMix?.source, { kind: 'DERIVATION', derivationId: 'FEE_MIX_PCT' });

    const rabGrowth = MAPPINGS.find((candidate) => candidate.engineId === 'sector.utilities' && candidate.field === 'rateBaseGrowth');
    assert.equal(rabGrowth?.status, 'DERIVED');
    assert.deepEqual(rabGrowth?.source, { kind: 'DERIVATION', derivationId: 'RAB_GROWTH_YOY_PCT' });
    assert.equal(rabGrowth?.applicability.kind, 'SUBSECTOR');
    assert.equal(rabGrowth?.freshnessKind, 'BALANCE_SHEET');

    const cm002 = MAPPINGS.find((candidate) => candidate.engineId === 'sector.capital-markets' && candidate.field === 'CM-002');
    assert.equal(cm002?.status, 'DERIVED');
    assert.deepEqual(cm002?.source, { kind: 'DERIVATION', derivationId: 'CM_AUM_GROWTH_YOY_PCT' });
    assert.equal(cm002?.applicability.kind, 'SUBSECTOR');

    const backlog = MAPPINGS.find((candidate) => candidate.engineId === 'sector.industrials' && candidate.field === 'backlog');
    assert.equal(backlog?.status, 'DERIVED');
    assert.deepEqual(backlog?.source, { kind: 'DERIVATION', derivationId: 'BACKLOG_TO_REVENUE_X' });
    assert.equal(backlog?.applicability.kind, 'SUBSECTOR');

    const roce = MAPPINGS.find((candidate) => candidate.engineId === 'sector.industrials' && candidate.field === 'roce');
    assert.equal(roce?.status, 'DERIVED');
    assert.deepEqual(roce?.source, { kind: 'DERIVATION', derivationId: 'ROCE_CLOSING_PCT' });
    assert.equal(DERIVATIONS.ROCE_CLOSING_PCT.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
    assert.equal(roce?.freshnessKind, 'BALANCE_SHEET');
  });

  test('the published matrix is generated from this registry, byte for byte', () => {
    const document = readFileSync(DOC, 'utf8');
    const begin = document.indexOf(MATRIX_BEGIN);
    const end = document.indexOf(MATRIX_END);
    assert.notEqual(begin, -1, 'the document is missing the matrix start marker');
    assert.notEqual(end, -1, 'the document is missing the matrix end marker');
    const committed = document.slice(begin + MATRIX_BEGIN.length, end).trim();
    const generated = renderMappingMatrixMarkdown().trim();
    assert.equal(committed, generated, 'docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md is stale; regenerate it from the registry');
  });
});

describe('W10 mapping — status semantics are enforced by the resolver, not just declared', () => {
  test('the last former CONFLICT field now yields its admitted value', () => {
    // PA-B4-QUAL-01 (2026-12-24) promoted AU-002 / TL-005 / MM-002 out of CONFLICT; the EV-1 TL-002
    // admission (2026-12-24) then promoted TL-002 (A-12, undeclared subscriber scale) to MAPPED on
    // the admitted nine-observation corpus, leaving no REQUIRED CONFLICT row in the live registry —
    // the same retarget pattern the Batch-6 cut-over used for the removal disposition. The proof
    // now runs on the flip itself: with TL_SUBSCRIBERS present, TL-002 yields its value.
    const content = bankDataset({
      metrics: [
        ...bankDataset().operatingMetrics,
        metricRecord({ issuerId: BANK, metricId: 'TL_SUBSCRIBERS', value: 4_800, unit: 'COUNT', periodEnd: FY26.periodEnd }),
      ],
    });
    const report = qualifyIssuerToEngines({
      content: { ...content, issuers: [{ ...content.issuers[0]!, sector: 'Telecom' }] },
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.telecom'],
      policy: { allowClosingBalanceRatioDerivations: true },
    });
    const tl002 = fieldOf(report, 'sector.telecom', 'TL-002');
    assert.equal(tl002.status, 'MAPPED');
    assert.notEqual(tl002.outcome, 'CONFLICT');
    assert.equal(tl002.value, 4_800);
    assert.ok(!tl002.codes.includes('FIELD_SEMANTIC_CONFLICT'));
  });

  test('a removal-dispositioned field is NOT_EVALUATED with no codes and never refuses', () => {
    // Pre-cut-over this test proved the UNMAPPED + REQUIRED branch (FIELD_SOURCE_UNSUPPORTED). The
    // Batch-6 cut-over (2026-12-24) left no UNMAPPED + REQUIRED row in the live registry — AU-007 is
    // now DECLARED_UNUSED under PA-PH-A-18 — so the live semantics are the removal disposition:
    // short-circuit to NOT_EVALUATED, no codes, no value, no demand for a source.
    const report = qualifyIssuerToEngines({
      content: bankDataset(),
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.auto'],
      policy: { allowClosingBalanceRatioDerivations: true },
    });
    // Auto engine is not applicable to a Banking issuer; use the field record only through an Auto issuer instead.
    const autoContent = bankDataset();
    const autoReport = qualifyIssuerToEngines({
      content: { ...autoContent, issuers: [{ ...autoContent.issuers[0]!, sector: 'Auto' }] },
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.auto'],
    });
    const au007 = fieldOf(autoReport, 'sector.auto', 'AU-007');
    assert.equal(au007.status, 'UNMAPPED');
    assert.equal(au007.requirement, 'DECLARED_UNUSED');
    assert.equal(au007.outcome, 'NOT_EVALUATED');
    assert.equal(au007.value, null);
    assert.deepEqual(au007.codes, []);
    assert.equal(report.engines[0]!.state, 'NOT_APPLICABLE');
  });

  test('a DECISION_FLAG is recorded as a limitation and never blocks readiness', () => {
    const report = qualifyIssuerToEngines({
      content: bankDataset(),
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.banking'],
      policy: { allowClosingBalanceRatioDerivations: true },
    });
    const governance = fieldOf(report, 'sector.banking', 'governanceFlag');
    assert.equal(governance.requirement, 'DECISION_FLAG');
    assert.equal(governance.outcome, 'OPTIONAL_ABSENT');
    assert.deepEqual(governance.codes, ['FIELD_DECISION_FLAG_UNSUPPORTED']);
    assert.equal(report.engines[0]!.state, 'QUALIFIED');
    assert.ok(report.limitations.some((line) => /never read as evidence that no adverse event occurred/.test(line)));
  });

  test('a DECLARED_UNUSED field is published but not evaluated', () => {
    const report = qualifyIssuerToEngines({
      content: bankDataset(),
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.banking'],
    });
    const unusedField = TRACKED_ENGINE_PROFILES.find((profile) => profile.engineId === 'sector.banking')!.fields.find((field) => field.requirement === 'DECLARED_UNUSED');
    // Banking has no unread declaration; Capital Markets does. Use that engine on a Capital Markets issuer.
    assert.equal(unusedField, undefined);
    const cmReport = qualifyIssuerToEngines({
      content: { ...bankDataset(), issuers: [{ ...bankDataset().issuers[0]!, sector: 'Capital Markets' }] },
      issuerId: BANK,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    const cm003 = fieldOf(cmReport, 'sector.capital-markets', 'CM-003');
    assert.equal(cm003.requirement, 'DECLARED_UNUSED');
    assert.equal(cm003.outcome, 'NOT_EVALUATED');
    assert.deepEqual(cm003.codes, []);
  });

  test('mapping digest is stable and changes only with the registry', () => {
    const first = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.banking'] });
    const second = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.banking'] });
    const third = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.auto'] });
    assert.match(first.mappingDigest, /^[0-9a-f]{64}$/);
    assert.equal(first.mappingDigest, second.mappingDigest);
    assert.equal(first.mappingDigest, third.mappingDigest, 'the digest pins the registry, not the filtered evaluation set');
  });
});

describe('W11-ES — the IM-007 registry row publishes the interface truth', () => {
  test('the insurance IM-007 row agrees with InsuranceInput on optionality', () => {
    // `W11-EQ` published `optional: false` for a field `InsuranceInput` declares as `'IM-007'?: number`.
    // A false statement about the codebase cannot be ratified; `W11-ES` corrects it. This assertion pins
    // the registry surface so the error cannot silently return.
    const row = MAPPINGS.find((m) => m.engineId === 'sector.insurance' && m.field === 'IM-007');
    assert.ok(row, 'IM-007 is present in the tracked registry');
    assert.equal(row.optionalInInterface, true, 'InsuranceInput declares `\'IM-007\'?: number`');
    // The nine ratified dispositions are untouched: the row still states the refusing ANNUAL period.
    assert.match(row.period, /no quarter, TTM or mixed-period figure is substituted/);
  });
});

describe('W10 mapping — declared consumptions stay tied to the frozen calibration', () => {
  test('the pinned period is the latest annual consolidated period, not a substituted one', () => {
    const report = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.banking'] });
    assert.equal(report.periodEnd, FY26.periodEnd);
    assert.equal(report.statementScope, 'CONSOLIDATED');
  });
});
