/**
 * Read-only, disabled quarterly preflight. This combines the existing portfolio
 * and source-byte checks; it is NOT a qualification artifact or an execution gate.
 * No source, identity, rights, chronology or methodology assertion is trusted.
 */
import type { PortfolioRevisionEvidence } from '../execution/types';
import { inspectQuarterlyEvidenceBytes } from './evidenceDiagnostics';
import { diagnoseQuarterlyPortfolioBinding } from './portfolioDiagnostics';

export interface QuarterlyPreflightRefusal {
  readonly state: 'WITHHELD';
  readonly code: 'QUARTERLY_PATH_DISABLED';
  readonly issues: readonly string[];
}

/**
 * Aggregate informational failures in one response. It returns no engine inputs,
 * hashes, scores, plan, qualified artifact, or authorization. Both checks inspect
 * caller-owned data separately: the response is not an atomic source snapshot and
 * cannot be used as a token or proof for a later operation. The unconditional
 * `prepareQuarterlyBanking` execution boundary is independent and unchanged.
 */
export function inspectQuarterlyPreflight(
  claim: unknown,
  portfolio: PortfolioRevisionEvidence,
  evidence: unknown,
): QuarterlyPreflightRefusal {
  const issues = new Set<string>(['QUARTERLY_PATH_DISABLED', 'PREFLIGHT_NOT_ATOMIC_OR_AUTHENTICATED']);
  try {
    for (const code of diagnoseQuarterlyPortfolioBinding(claim, portfolio).issues) issues.add(code);
    for (const code of inspectQuarterlyEvidenceBytes(claim, evidence).issues) issues.add(code);
  } catch { issues.add('PREFLIGHT_UNREADABLE'); }
  return Object.freeze({
    state: 'WITHHELD', code: 'QUARTERLY_PATH_DISABLED', issues: Object.freeze([...issues].sort()),
  });
}
