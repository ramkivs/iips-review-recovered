/**
 * KEC-2 — `CASH-SIDE-BOUND-NIL` (PA ruling `A_BOUND_NIL`, 2026-12-21; tracker §§16.556–16.557).
 *
 * A filer that presents no separate current-investments line may *declare* that line nil. Under a schema that
 * requires bound nils (V3+), a `NIL_BY_DISCLOSURE` whose `nilBinding` names the item's own section and class
 * (`BS`/`INVESTMENTS` for `CURRENT_INVESTMENTS`) counts as zero on the cash side — named in the aggregate's
 * note, with the nil observation itself unchanged — exactly as the debt side treats its declared nils.
 *
 * Everything else stays fail-closed: an unbound (legacy-form) nil still blocks, a missing line is still
 * `NOT_REPORTED` (never zeroed), a wrong-class binding still blocks, a legacy schema keeps its recorded
 * meaning, the permission does not extend to cash itself, and the one-instant invariant
 * (`CASH-SIDE-PERIOD-ALIGNMENT`, L-038) applies to the nil's declared period like any other component.
 *
 * The end-state arithmetic mirrors the KEC FY2026 probe: with the bound nil counted as zero the cash side and
 * net debt resolve (in the probe's KEC numbers that is what lets EV/EBITDA publish at ≈11.26×; here the exact
 * fixture arithmetic is asserted instead).
 *
 * Fixture arithmetic (tech issuer, ₹): FY2026 gross debt 1,540,000,000; cash 2,100,000,000; current investments
 * 600,000,000 when `PRESENT`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { LineItemId } from '../../src/investment/contracts/lineItems';
import { LEGACY_DATASET_SCHEMA, V6_DATASET_SCHEMA } from '../../src/investment/contracts/lineItems';
import type { NumericObservation } from '../../src/investment/contracts/observation';
import type { NilBinding } from '../../src/investment/contracts/nilBinding';

import { assessCompany } from '../../src/investment/assessment/engine';
import { annualPeriod, techAssessmentInput, techDataset, TECH_ANNUAL, TECH_ISSUER } from './assessmentFixtures';

/** A declared-nil observation for `item` at `periodEnd`; pass a binding to make it a bound nil. */
function declaredNil(item: LineItemId, periodEnd: string, binding?: NilBinding): NumericObservation {
  return {
    value: null,
    presence: 'NIL_BY_DISCLOSURE',
    reason: 'DECLARED_NIL_IN_SOURCE',
    source: { kind: 'FILING', ref: `filing-${TECH_ISSUER}-${periodEnd}` },
    periodEnd,
    basis: 'AS_FILED',
    note: `The consolidated balance sheet presents no ${item.toLowerCase().replaceAll('_', ' ')} line.`,
    ...(binding === undefined ? {} : { nilBinding: binding }),
  };
}

const BOUND_CI: NilBinding = { section: 'BS', class: 'INVESTMENTS', scope: 'CONSOLIDATED_GROUP' };

/**
 * Tech periods with per-period observation overrides applied. `remove` deletes the item from that period's
 * values (so the component falls back to an older period, or to `NOT_REPORTED` if absent everywhere);
 * `override` replaces the observation outright. Periods are newest-first, as `TECH_ANNUAL` declares them.
 */
function periodsWith(
  overrides: Readonly<Record<string, Readonly<Partial<Record<LineItemId, NumericObservation>>>>> = {},
  remove: Readonly<Record<string, readonly LineItemId[]>> = {},
) {
  return TECH_ANNUAL.map((spec) => {
    const values: Partial<Record<LineItemId, number>> = { ...spec.values };
    for (const item of remove[spec.periodEnd] ?? []) delete values[item];
    const period = annualPeriod(TECH_ISSUER, { ...spec, values });
    const extra = overrides[spec.periodEnd];
    if (extra === undefined) return period;
    return { ...period, values: { ...period.values, ...extra } };
  });
}

function capitalOf(periods: ReturnType<typeof periodsWith>, schema?: string) {
  const dataset = {
    ...techDataset({ periods }),
    ...(schema === undefined ? {} : { datasetSchema: schema }),
  };
  return assessCompany(techAssessmentInput({ dataset })).payload.fundamentals.capitalStructure;
}

describe('KEC-2 — bound nil current investments (CASH-SIDE-BOUND-NIL)', () => {
  test('a bound nil counts as zero on the cash side, is named in the note, and lets net debt resolve', () => {
    const capital = capitalOf(
      periodsWith({ '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31', BOUND_CI) } }),
      V6_DATASET_SCHEMA,
    );
    // The nil observation itself is untouched: still a nil, still at its own period, binding intact.
    const component = capital.components.currentInvestments!;
    assert.equal(component.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(component.value, null);
    assert.equal(component.periodEnd, '2026-03-31');
    assert.deepEqual(component.nilBinding, BOUND_CI);
    // The cash side resolves from cash alone (2,100m) and says so.
    assert.equal(capital.cashAndInvestments.presence, 'PRESENT');
    assert.equal(capital.cashAndInvestments.value, 2_100_000_000);
    assert.match(String(capital.cashAndInvestments.note), /CASH-SIDE-BOUND-NIL/);
    assert.match(String(capital.cashAndInvestments.note), /currentInvestments/);
    // Net debt now resolves at the one instant: 1,540m gross debt − 2,100m cash.
    assert.equal(capital.netDebt.presence, 'PRESENT');
    assert.equal(capital.netDebt.value, -560_000_000);
  });

  test('a PRESENT current-investments line is unaffected and carries no bound-nil note', () => {
    const capital = capitalOf(periodsWith(), V6_DATASET_SCHEMA);
    assert.equal(capital.cashAndInvestments.presence, 'PRESENT');
    assert.equal(capital.cashAndInvestments.value, 2_700_000_000);
    assert.equal(capital.cashAndInvestments.note, undefined);
    assert.equal(capital.netDebt.value, -1_160_000_000);
  });

  test('an unbound (legacy-form) nil still blocks the cash side — published unchanged, never zeroed', () => {
    const capital = capitalOf(
      periodsWith({ '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31') } }),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.components.currentInvestments!.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.components.currentInvestments!.nilBinding, undefined);
    // The blocking observation survives verbatim in both aggregates it blocks.
    assert.equal(capital.cashAndInvestments.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.equal(capital.netDebt.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.netDebt.value, null);
    assert.equal(capital.grossDebt.presence, 'PRESENT', 'the debt side is not disturbed');
  });

  test('a missing current-investments line is still NOT_REPORTED — absence is never zero-filled', () => {
    const periods = periodsWith(
      {},
      Object.fromEntries(TECH_ANNUAL.map((spec) => [spec.periodEnd, ['CURRENT_INVESTMENTS' as LineItemId]])),
    );
    const capital = capitalOf(periods, V6_DATASET_SCHEMA);
    assert.equal(capital.components.currentInvestments!.presence, 'MISSING');
    assert.equal(capital.components.currentInvestments!.reason, 'NOT_REPORTED');
    assert.equal(capital.cashAndInvestments.presence, 'MISSING');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.equal(capital.netDebt.presence, 'MISSING');
  });

  test('a binding for the wrong class does not count as this component’s nil', () => {
    const wrongClass: NilBinding = { section: 'BS', class: 'CASH', scope: 'CONSOLIDATED_GROUP' };
    const capital = capitalOf(
      periodsWith({ '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31', wrongClass) } }),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.components.currentInvestments!.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.cashAndInvestments.presence, 'NIL_BY_DISCLOSURE', 'the mis-bound nil blocks, unchanged');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.equal(capital.netDebt.value, null);
  });

  test('a binding for the wrong statement section does not count either', () => {
    const wrongSection: NilBinding = { section: 'PNL', class: 'INVESTMENTS', scope: 'CONSOLIDATED_GROUP' };
    const capital = capitalOf(
      periodsWith({ '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31', wrongSection) } }),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.cashAndInvestments.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.cashAndInvestments.value, null);
  });

  test('under a legacy schema the same bound nil keeps its recorded meaning and still blocks', () => {
    const capital = capitalOf(
      periodsWith({ '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31', BOUND_CI) } }),
      LEGACY_DATASET_SCHEMA,
    );
    assert.equal(capital.cashAndInvestments.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.equal(capital.netDebt.value, null);
  });

  test('the permission is scoped to current investments — a bound nil cash line still blocks', () => {
    const boundCash: NilBinding = { section: 'BS', class: 'CASH', scope: 'CONSOLIDATED_GROUP' };
    const capital = capitalOf(
      periodsWith({
        '2026-03-31': { CASH_AND_CASH_EQUIVALENTS: declaredNil('CASH_AND_CASH_EQUIVALENTS', '2026-03-31', boundCash) },
      }),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.components.cashAndCashEquivalents!.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.cashAndInvestments.presence, 'NIL_BY_DISCLOSURE', 'cash itself is never counted as nil-zero here');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.equal(capital.netDebt.value, null);
  });
});

describe('KEC-2 — period isolation: the nil’s instant must be the cash instant', () => {
  test('a bound nil from an older period does not blend with newer cash (PERIOD_MISMATCH)', () => {
    // FY2025 declares the nil; FY2026 simply has no current-investments line, so the component resolves to
    // the FY2025 nil while cash resolves to FY2026. One instant or no aggregate.
    const capital = capitalOf(
      periodsWith(
        { '2025-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2025-03-31', BOUND_CI) } },
        { '2026-03-31': ['CURRENT_INVESTMENTS'] },
      ),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.components.currentInvestments!.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(capital.components.currentInvestments!.periodEnd, '2025-03-31');
    assert.equal(capital.components.cashAndCashEquivalents!.periodEnd, '2026-03-31');
    assert.equal(capital.cashAndInvestments.presence, 'NOT_COMPUTABLE');
    assert.equal(capital.cashAndInvestments.reason, 'PERIOD_MISMATCH');
    assert.equal(capital.cashAndInvestments.value, null);
    assert.match(String(capital.cashAndInvestments.note), /currentInvestments@2025-03-31/);
    assert.equal(capital.netDebt.value, null);
  });

  test('a newer bound nil does not blend with older cash (PERIOD_MISMATCH)', () => {
    // FY2026 declares the nil, but its cash line is absent, so cash resolves to FY2025.
    const capital = capitalOf(
      periodsWith(
        { '2026-03-31': { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', '2026-03-31', BOUND_CI) } },
        { '2026-03-31': ['CASH_AND_CASH_EQUIVALENTS'] },
      ),
      V6_DATASET_SCHEMA,
    );
    assert.equal(capital.components.currentInvestments!.periodEnd, '2026-03-31');
    assert.equal(capital.components.cashAndCashEquivalents!.periodEnd, '2025-03-31');
    assert.equal(capital.cashAndInvestments.presence, 'NOT_COMPUTABLE');
    assert.equal(capital.cashAndInvestments.reason, 'PERIOD_MISMATCH');
    assert.equal(capital.cashAndInvestments.value, null);
  });

  test('isolation across issuers: the bound nil resolves only the instant it declares', () => {
    // Same instant on both sides is the only publishable shape: cash present at FY2026 and the nil declared at
    // FY2026, with every earlier period also carrying a bound nil. The aggregate describes FY2026 alone.
    const allNils = Object.fromEntries(
      TECH_ANNUAL.map((spec) => [
        spec.periodEnd,
        { CURRENT_INVESTMENTS: declaredNil('CURRENT_INVESTMENTS', spec.periodEnd, BOUND_CI) },
      ]),
    );
    const capital = capitalOf(periodsWith(allNils), V6_DATASET_SCHEMA);
    assert.equal(capital.components.currentInvestments!.periodEnd, '2026-03-31');
    assert.equal(capital.cashAndInvestments.value, 2_100_000_000);
    // And with the newest nil removed, the component falls back only to declare a mismatch — never to FY2026 cash.
    const { '2026-03-31': _newest, ...olderNils } = allNils;
    const stale = capitalOf(periodsWith(olderNils, { '2026-03-31': ['CURRENT_INVESTMENTS'] }), V6_DATASET_SCHEMA);
    assert.equal(stale.cashAndInvestments.reason, 'PERIOD_MISMATCH');
    assert.equal(stale.cashAndInvestments.value, null);
  });
});
