/**
 * Consumer Score Engine v3.0.0 (W11-DB) — the PA 034 correction.
 *
 * What changed against v1.0.0:
 *  - ROIC is banded through `CM-005-roic`. v1.0.0 banded it with `CM-002-revenue-growth`
 *    (thresholds 2 / 5 / 10), so a 12 % ROIC and a 45 % ROIC both scored 90.
 *  - A missing input is `NOT_APPLICABLE` and the pillar / composite renormalises over what is present,
 *    instead of reaching a neutral default.
 *
 * v1.0.0 is untouched and remains the live frozen engine; this file is additive and its calibration is
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false`. `fcfYield` was deliberately left on its
 * v1.0.0 band family in the original D-3 disposition (PA 032 was not part of the W11-DB tranche); the
 * owner's 2026-12-24 decision on PA 032 / PA-PH-A-03 §9.1 supersedes that disposition and re-admits it
 * through its own family `CM-010-fcf-yield`, banded on the yield itself rather than on the
 * `CM-002-revenue-growth` table.
 */
import type { ConsumerInput } from '../metrics/ConsumerMetrics';
import type { ConsumerCalibrationProfileV3 } from '../calibration/ConsumerCalibrationV3';

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

export interface ConsumerPillarsV3 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface ConsumerScoreResultV3 {
  pillars: ConsumerPillarsV3;
  composite: number;
  notApplicable: readonly string[];
}

type Pair = readonly [number, number] | null;

function renorm(...items: readonly Pair[]): number | null {
  const available = items.filter((item): item is readonly [number, number] => item !== null);
  if (available.length === 0) return null;
  const weight = available.reduce((sum, [, w]) => sum + w, 0);
  return available.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
}

export class ConsumerScoreEngineV3 {
  constructor(private readonly calibration: ConsumerCalibrationProfileV3) {}

  score(input: ConsumerInput): ConsumerScoreResultV3 {
    const notApplicable: string[] = [];
    const raw = input as unknown as Record<string, number | undefined>;
    const value = (key: string): number | null => {
      const v = raw[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : null;
    };
    const band = (metricId: string, v: number | null): number | null =>
      v === null ? null : this.band(metricId, v);

    const sEb = band('CM-001-ebitda-margin', value('ebitdaMargin'));
    const sG = band('CM-002-revenue-growth', value('revenueGrowth'));
    const sPp = band('CM-006-pricing-power', value('priceContribution'));
    // W11-DW / PA-W11-DW-01 (2026-12-04): `brandLoyalty` is REMOVED from the scored path.
    // It carried weight 0.3 of the quality pillar through `CM-007-brand-loyalty`, but there is
    // no governed, comparable source for it: no Companies Act / Ind AS / SEBI LODR disclosure,
    // and `CR-3` bars the syndicated survey houses (Kantar / NielsenIQ / Euromonitor). PA 030
    // refused the metric as it stood and forbade procuring proprietary consumer research, so
    // the engine could only ever be fed an ungoverned value. Supplying one is barred; omitting
    // it left the family unpopulated and capped Consumer at 7 of 8 band families, which made the
    // E-06 floor unreachable by any lawful route. The metric is decommissioned rather than
    // tolerated, and the family-count floor moves with it (8 -> 7) in the same act.
    // `PA-W11-VER-01` §4 forbids deleting a metric from the matrix while leaving it reachable in
    // code; here both halves are removed together, exactly as D-3 then removed `fcfYield`
    // (re-admitted 2026-12-24 under PA 032 / PA-PH-A-03 §9.1 — see `sFcf` below).
    const sMr = band('CM-008-margin-resilience', value('marginResilience'));
    const sLev = band('CM-003-leverage', value('debtEbitda'));
    // W11-DL / D-4 (PA-W11-DK-01): `peRatio` gets its OWN valuation family. It was banded
    // through `CM-003-leverage`, whose `lt 1.5 -> 90` rule made a P/E below 1.5x score best —
    // the "cheap because broken" distortion `PA-W11-VER-01` §4 refuses to let be waved away.
    const sVal = band('CM-009-valuation', value('peRatio'));
    // W11-DB: a return measure gets a return band family.
    const sRoic = band('CM-005-roic', value('roic'));
    // PA 032 / PA-PH-A-03 §9.1(7) (owner decision 2026-12-24): `fcfYield` is RE-ADMITTED to the
    // scored path through its own family. The original D-3 (W11-DL, PA-W11-DK-01) removed it
    // because it was banded through `CM-002-revenue-growth` — a yield read through a growth
    // table, so a higher free-cash-flow yield scored higher purely because the growth band
    // rewards `>10`. That mis-anchoring is what D-3 retired; the metric itself is governed
    // (`FCF_YIELD_MCAP_PCT`, PERCENT, issuer-comparable), so the 2026-12-24 ruling supersedes
    // the removal: v3.0.0 bands the yield on its own descending table (PA-PH-A-03 §9.1(7):
    // `>6 -> 90`, `3-6 -> 75`, `0-3 -> 60`, `<0 -> 40`) and v1.0.0 keeps its mis-anchored
    // CM-002 read until certification. The family is identical point-for-point to the
    // EM-FCF-YIELD ladder energy adopted under the same §9.1(7).
    const sFcf = band('CM-010-fcf-yield', value('fcfYield'));

    // W11-DW / PA-W11-DW-01: the quality pillar renormalises over the two eligible inputs.
    // The former third input (`brandLoyalty`, weight 0.3) is decommissioned, so the two
    // surviving weights are the whole pillar: 0.4 / (0.4 + 0.3) = 4/7 and 0.3 / 0.7 = 3/7.
    // The weights are left as authored rather than rescaled to 1.0 because `renorm` already
    // divides by the sum of the weights present — so this is numerically identical to the
    // lawful v3.0.0 behaviour the engine already had when `brandLoyalty` was omitted, and it
    // keeps the authored provenance (0.4 / 0.3) visible instead of restating it as 0.5714.
    const qualityRaw = renorm(
      sPp === null ? null : [sPp, 0.4],
      sMr === null ? null : [sMr, 0.3],
    );
    if (qualityRaw === null) notApplicable.push('quality');
    const profitabilityRaw = renorm(
      sEb === null ? null : [sEb, 0.7],
      sRoic === null ? null : [sRoic, 0.3],
    );
    if (profitabilityRaw === null) notApplicable.push('profitability');
    if (sG === null) notApplicable.push('growth');
    if (sLev === null) notApplicable.push('risk');
    // PA 032 / PA-PH-A-03 §9.1(7) (2026-12-24): `capitalEfficiency` scores `fcfYield` through
    // `CM-010-fcf-yield` and is NOT_APPLICABLE only when the input is absent — the pillar set
    // and the weight tables keep it visible either way (`PA-W11-VER-01` §4), and supplying a
    // value is now the scored path rather than the mis-anchored CM-002 read of D-3.
    if (sFcf === null) notApplicable.push('capital-efficiency');
    if (sVal === null) notApplicable.push('valuation');

    const pillars: ConsumerPillarsV3 = {
      quality: qualityRaw === null ? 0 : r1h2e(qualityRaw),
      growth: sG ?? 0,
      risk: sLev ?? 0,
      profitability: profitabilityRaw === null ? 0 : r1h2e(profitabilityRaw),
      capitalEfficiency: sFcf ?? 0,
      valuation: sVal ?? 0,
    };

    const w = this.calibration.segments[input.segment].weights;
    const named: readonly (readonly [string, number, number])[] = [
      ['quality', pillars.quality, w.quality],
      ['growth', pillars.growth, w.growth],
      ['risk', pillars.risk, w.risk],
      ['profitability', pillars.profitability, w.profitability],
      ['capital-efficiency', pillars.capitalEfficiency, w.capitalEfficiency],
      ['valuation', pillars.valuation, w.valuation],
    ];
    const applicable = named.filter(([name, , weight]) => weight !== 0 && !notApplicable.includes(name));
    const weightSum = applicable.reduce((sum, [, , weight]) => sum + weight, 0);
    const composite =
      weightSum === 0 ? 0 : r1h2e(applicable.reduce((sum, [, score, weight]) => sum + score * weight, 0) / weightSum);

    return { pillars, composite, notApplicable };
  }

  private band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[];
    if (bands === undefined) {
      throw new Error(`calibration ${this.calibration.version} does not declare the band family ${metricId}`);
    }
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }
}
