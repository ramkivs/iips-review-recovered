/**
 * IID — operator CLI tests for `reconcile-boundaries.ts`.
 *
 * The command exists because the change service could reconcile a chain but nothing could INVOKE it. These
 * tests drive the command against a real governed store in a temporary directory and assert the three
 * properties an operator depends on:
 *
 *   1 a gap is REPORTED before it is filled, and `--dry-run` fills nothing;
 *   2 a run FILLS the gap, and the boundary is a real artifact on the `icr:` chain;
 *   3 a second run creates NOTHING (idempotent), because a boundary is a pure function of the two stored
 *     payloads.
 *
 * The fail-closed paths matter as much as the happy path: no owner context and no store must each stop the
 * run with a named reason and write nothing.
 *
 * @vitest-environment node
 */
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';
import { openDatabase, GovernedArtifactStore } from 'iips-np04-governed-persistence/persistence';

import { adaptNp04Store } from '../../reports/np04-adapter';
import { canonicalizePayload } from '../../reports/canonical';
import { createInvestmentArtifactService } from '../investmentArtifacts';
import {
  PROVENANCE_SUBSTANTIVE_DIGEST,
  PROVENANCE_SUBSTANTIVE_INPUT_DIGEST,
  PROVENANCE_SUBSTANTIVE_GRAMMAR,
  PROVENANCE_SUBSTANTIVE_POLICY,
  ASSESSMENT_SUBSTANTIVE_GRAMMAR,
  assessmentSubstantiveInputDigest,
  substantiveDigestOfPayload,
} from '../substantiveIdentity';
import { M1_NOW, assembleAssessment, prepareM1Environment } from '../demo/m1Pipeline';
import { runReconcileBoundaries } from './reconcile-boundaries';
import { assessmentPayloadOf } from '../dispositionTestFixtures';
import { createHash } from 'node:crypto';

const OWNER = { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' } as const;
const ASSESSMENT = 'investment.company-assessment';

const sha = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const env = prepareM1Environment();
afterAll(() => env.cleanup());

const v1 = assembleAssessment({ identityDir: env.identityDir, datasetDir: env.datasetV1Dir, generatedAt: M1_NOW });
const BASE_PAYLOAD = assessmentPayloadOf(v1) as unknown as Record<string, any>;
const SCOPE = `co:${String(v1.identity.issuerId)}`;

/**
 * Build a second version the way a composition boundary does: mutate the payload, then recompute BOTH
 * identities. A hand-edited payload with stale digests would be refused by the recorder.
 */
function secondVersion() {
  const payload = clone(BASE_PAYLOAD) as Record<string, any>;
  payload.valuation.intrinsic.perShare.mid.value = (payload.valuation.intrinsic.perShare.mid.value ?? 100) * 1.2;
  const canonical = canonicalizePayload(payload);
  return {
    reportType: ASSESSMENT,
    scopeToken: SCOPE,
    payloadDigest: sha(canonical),
    inputDigest: v1.composed.inputDigest,
    content: {
      ...v1.composed.content,
      canonicalPayload: canonical,
      generatedAt: '2026-11-06T06:00:00.000Z',
      provenance: {
        ...v1.composed.content.provenance,
        payloadDigest: sha(canonical),
        [PROVENANCE_SUBSTANTIVE_DIGEST]: substantiveDigestOfPayload(ASSESSMENT, payload),
        [PROVENANCE_SUBSTANTIVE_INPUT_DIGEST]: assessmentSubstantiveInputDigest(payload),
        [PROVENANCE_SUBSTANTIVE_GRAMMAR]: ASSESSMENT_SUBSTANTIVE_GRAMMAR,
        [PROVENANCE_SUBSTANTIVE_POLICY]: 'substantive-identity-policy/1.0.0',
      },
    },
  } as never;
}

type Harness = {
  readonly port: unknown;
  readonly dbPath: string;
  readonly versionCount: () => number;
};

/**
 * A store holding a TWO-version assessment chain, so there is one adjacent pair to reconcile.
 */
async function withTwoVersionStore<T>(run: (harness: Harness) => T | Promise<T>): Promise<T> {
  const dbPath = join(env.root, `reconcile-${Math.random().toString(36).slice(2)}.db`);
  const database = openDatabase({ path: dbPath, createDirectory: true, migrate: true });
  try {
    const port = adaptNp04Store(new GovernedArtifactStore(database));
    const artifacts = createInvestmentArtifactService({ port, owner: OWNER });
    artifacts.recordAssessment(v1.composed);
    artifacts.recordAssessment(secondVersion());
    const versionCount = (): number => artifacts.readChain(SCOPE, ASSESSMENT).versionCount;
    // The store handle is closed AFTER the body settles: an async body would otherwise read through a
    // database handle that this `finally` had already closed.
    return await run({ port, dbPath, versionCount });
  } finally {
    (database as { close?: () => void }).close?.();
  }
}

const ownerResolver = (): { tenantId: string; ownerUserId: string } | null => ({
  tenantId: OWNER.tenantId,
  ownerUserId: OWNER.userId,
});

describe('reconcile-boundaries — the operator entry point for the change service', () => {
  it('reports the unexplained pair and writes NOTHING on a dry run', async () => {
    await withTwoVersionStore(async ({ port }) => {
      const { exitCode, output } = await runReconcileBoundaries(['--issuer', String(v1.identity.issuerId), '--dry-run'], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
      });

      if (output.status !== 'OK') console.log('FAILURE DETAIL:', JSON.stringify(output.failure));
      expect(output.status).toBe('OK');
      expect(output.dryRun).toBe(true);
      expect(output.chains).toHaveLength(1);
      const chain = output.chains[0]!;
      expect(chain.versionCount).toBe(2);
      expect(chain.pairCount).toBe(1);
      expect(chain.boundaryCountBefore).toBe(0);
      expect(chain.gaps).toHaveLength(1);
      expect(chain.complete).toBe(false);
      expect(chain.created).toHaveLength(0);
      // A remaining gap is a real outcome: the command reports it with a non-zero exit code.
      expect(exitCode).toBe(1);
      expect(output.summary.gapsRemaining).toBe(1);
    });
  });

  it('fills the gap with a boundary report, and the read surface then reports complete coverage', async () => {
    await withTwoVersionStore(async ({ port }) => {
      const { exitCode, output } = await runReconcileBoundaries(['--issuer', String(v1.identity.issuerId)], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
      });

      expect(output.status).toBe('OK');
      expect(exitCode).toBe(0);
      const chain = output.chains[0]!;
      expect(chain.created).toHaveLength(1);
      expect(chain.created[0]!.kind).toBe('VERSION_BOUNDARY');
      expect(chain.gaps).toHaveLength(0);
      expect(chain.complete).toBe(true);
      expect(output.summary.boundariesCreated).toBe(1);
      expect(output.summary.gapsRemaining).toBe(0);

      // The boundary is a real artifact on the `icr:` chain, readable through the same service.
      const { createChangeService } = await import('../changeService');
      const changes = createChangeService({ port, owner: OWNER });
      const coverage = changes.coverage({ subjectScope: SCOPE, reportType: ASSESSMENT });
      expect(coverage.boundaryCount).toBe(1);
      expect(coverage.unexplainedPairs).toHaveLength(0);
      expect(coverage.complete).toBe(true);
    });
  });

  it('creates NOTHING on a second run — a boundary is a pure function of the two stored payloads', async () => {
    await withTwoVersionStore(async ({ port }) => {
      await runReconcileBoundaries(['--issuer', String(v1.identity.issuerId)], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
      });
      const second = await runReconcileBoundaries(['--issuer', String(v1.identity.issuerId)], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
      });

      expect(second.output.summary.boundariesCreated).toBe(0);
      expect(second.output.summary.gapsRemaining).toBe(0);
      expect(second.exitCode).toBe(0);
    });
  });

  it('reconciles EVERY chain when asked for all of them', async () => {
    await withTwoVersionStore(async ({ port }) => {
      const { exitCode, output } = await runReconcileBoundaries(['--all'], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
      });

      expect(output.status).toBe('OK');
      expect(output.summary.chainCount).toBe(1);
      expect(output.summary.gapsRemaining).toBe(0);
      expect(exitCode).toBe(0);
    });
  });

  it('stops with a named reason and writes nothing when no owner context is established', async () => {
    await withTwoVersionStore(async ({ port }) => {
      const { exitCode, output } = await runReconcileBoundaries(['--all'], {
        loadPort: async () => port,
        resolveOwner: () => null,
      });

      expect(exitCode).toBe(1);
      expect(output.status).toBe('FAILED');
      expect(output.failure?.code).toBe('OWNER_CONTEXT_UNAVAILABLE');
      expect(output.chains).toHaveLength(0);
    });
  });

  it('stops with a named reason when the governed store is unavailable', async () => {
    const { exitCode, output } = await runReconcileBoundaries(['--all'], {
      loadPort: async () => null,
      resolveOwner: ownerResolver,
    });

    expect(exitCode).toBe(1);
    expect(output.failure?.code).toBe('PERSISTENCE_UNAVAILABLE');
  });

  it('refuses an invalid invocation rather than guessing a scope', async () => {
    const neither = await runReconcileBoundaries([], { resolveOwner: ownerResolver });
    expect(neither.exitCode).toBe(2);
    expect(neither.output.failure?.code).toBe('USAGE');

    const both = await runReconcileBoundaries(['--all', '--issuer', 'IN:CIN:L000000000000PLC000000'], {
      resolveOwner: ownerResolver,
    });
    expect(both.exitCode).toBe(2);
    expect(both.output.failure?.code).toBe('USAGE');
  });
});
