/** Telecom Decision Engine v2.0.0 — PA-B4-CAL-051 uniform leverageAlert = 5.5 and >= operator. */
import type { TelecomCalibrationProfileV2 } from '../calibration/TelecomCalibrationV2';

export interface DecisionInputV2 {
  composite: number;
  segment?: string;
  debtEbitda?: number;
  governance?: boolean;
  regulatoryShock?: boolean;
  networkOutage?: boolean;
}

export interface DecisionResultV2 {
  verdict: string;
  composite: number;
  overridesApplied: string[];
}

const CAP_RANK: Record<string, number> = { 'Strong Buy': 6, Buy: 5, Accumulate: 4, Hold: 3, Watch: 2, Avoid: 1 };

export class TelecomDecisionV2 {
  constructor(private readonly calibration: TelecomCalibrationProfileV2) {}

  decide(input: DecisionInputV2): DecisionResultV2 {
    if (typeof input.composite !== 'number' || !Number.isFinite(input.composite)) {
      throw new Error('invalid composite score');
    }
    if (input.debtEbitda !== undefined) {
      if (typeof input.debtEbitda !== 'number' || !Number.isFinite(input.debtEbitda) || input.debtEbitda < 0) {
        throw new Error(`invalid-negative-debt-ebitda: debtEbitda=${String(input.debtEbitda)} must be finite >= 0`);
      }
    }

    let verdict = this.verdictFor(input.composite);
    const overridesApplied: string[] = [];
    const cap = (v: string, vcap: string): string => (CAP_RANK[v] > CAP_RANK[vcap] ? vcap : v);

    if (input.governance) {
      verdict = cap(verdict, 'Avoid');
      overridesApplied.push('governance');
    }
    if (input.regulatoryShock) {
      verdict = cap(verdict, 'Watch');
      overridesApplied.push('regulatory-shock');
    }
    if (input.networkOutage) {
      verdict = cap(verdict, 'Watch');
      overridesApplied.push('network-outage');
    }

    const alert = this.getLeverageAlert(input.segment);
    if (input.debtEbitda !== undefined && input.debtEbitda >= alert) {
      verdict = cap(verdict, 'Watch');
      overridesApplied.push('leverage-alert');
    }

    return { verdict, composite: input.composite, overridesApplied };
  }

  private getLeverageAlert(segment?: string): number {
    if (segment && this.calibration.segments[segment]?.leverageAlert !== undefined) {
      return this.calibration.segments[segment].leverageAlert;
    }
    const first = Object.values(this.calibration.segments)[0];
    return first?.leverageAlert ?? 5.5;
  }

  private verdictFor(composite: number): string {
    for (const b of this.calibration.verdictMapping) {
      if (composite >= b.min && composite < b.max) return b.verdict;
      if (composite === 100 && b.max === 100) return b.verdict;
    }
    for (const b of this.calibration.verdictMapping) {
      if (composite >= b.min && composite <= b.max) return b.verdict;
    }
    return 'Avoid';
  }
}
