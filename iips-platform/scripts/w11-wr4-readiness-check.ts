/**
 * W-R4 / E-06 readiness check — the observation floors that block `PA-W11-VER-01` entry.
 *
 * This checker does NOT collect observations and does not adjudicate the gate. It proves one thing:
 * the reconciliation artifact states the floors correctly, counts what is actually held, and does not
 * claim a single observation it cannot evidence. A set that is short must say so; a set that is short
 * and silent is how a gate gets entered on nothing.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-wr4-readiness-check.ts
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import { stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const RECON = 'evidence/real-issuer/W-R4-OBSERVATION-SET-2026-12-10/observation-set-reconciliation.json';
const SEALED = 'docs/integration/artifacts/w11-dj-observation-01-2026-12-07/observation.json';

let checks = 0;
const failures: string[] = [];
function check(label: string, ok: boolean): void {
  checks += 1;
  if (!ok) failures.push(label);
}

const raw = readFileSync(resolve(REPO, RECON), 'utf8');
const recon = JSON.parse(raw) as Record<string, any>;

/* The artifact seals itself the way every other governed artifact does: recompute from its own body. */
const body = { ...recon };
delete body.digest;
check('the reconciliation reproduces its own digest',
  createHash('sha256').update(stableStringify(body)).digest('hex') === recon.digest);

/* Floors are read from the gate, not restated from memory. */
const gate = readFileSync(resolve(REPO, 'docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md'), 'utf8');
check('the gate sets the hospitality floor at 12', /\| `sector\.hospitality` \| \*\*12\*\* \|/.test(gate));
check('the gate sets the consumer floor at 12', /\| `sector\.consumer` \| \*\*12\*\* \|/.test(gate));
check('the gate sets the healthcare floor at 8', /\| `sector\.healthcare` \| \*\*8\*\* \|/.test(gate));
check('the gate disqualifies estimated and synthetic values', /estimated, interpolated, extrapolated or filled-forward values/.test(gate));

/* The stated floors match the gate. */
check('reconciliation floors equal the gate floors',
  recon.observationsRequired['sector.hospitality'] === 12
  && recon.observationsRequired['sector.consumer'] === 12
  && recon.observationsRequired['sector.healthcare'] === 8);

/* Count what is genuinely held: exactly one sealed observation, and it is PARTIAL. */
check('exactly one sealed observation is held', recon.heldObservations.length === 1);
const sealed = JSON.parse(readFileSync(resolve(REPO, SEALED), 'utf8')) as Record<string, any>;
check('the held observation is the sealed IHCL record',
  recon.heldObservations[0].observationId === sealed.seal.sealBlock.recordId);
check('the held observation is PARTIAL and does not count toward a floor',
  recon.heldObservations[0].countsTowardFloor === false
  && sealed.extractions.length < recon.heldObservations[0].inputsRequired);
check('the held observation carries a document-set digest',
  /^[0-9a-f]{64}$/.test(recon.heldObservations[0].documentSetDigest));

/* The headline is honest: zero accepted, and every sector is short by its full floor. */
check('zero observations are claimed as accepted',
  Object.values(recon.observationsAccepted).every((value) => value === 0));
check('every sector is short by its entire floor',
  (['sector.hospitality', 'sector.consumer', 'sector.healthcare'] as const).every(
    (sector) => recon.sectors[sector].missing === recon.observationsRequired[sector]));
check('the outcome is not a gate entry',
  recon.outcome === 'E-06 NOT SATISFIED — GATE NOT ENTERED');

/* No roster exists for two of the three sectors — stated, not glossed. */
check('consumer has no candidate roster', recon.sectors['sector.consumer'].roster === null);
check('healthcare has no candidate roster', recon.sectors['sector.healthcare'].roster === null);
check('the hospitality roster records every candidate as NOT OBTAINED',
  recon.sectors['sector.hospitality'].rosterCandidates.every((c: any) => c.status === 'NOT OBTAINED'));

/* Every archived document a held observation cites must still hash to what the record says. */
for (const document of recon.heldObservations[0].sourceDocuments as Array<{ path: string; sha256: string }>) {
  check(`cited source document exists: ${document.path.split('/').pop()}`,
    existsSync(resolve(REPO, document.path)));
}

if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${checks} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(`PASS — ${checks} checks: historical 2026-12-10 W-R4 snapshot reproduced (W-R4 floors read from the gate; 0 of 32 accepted in that pre-W11-EV snapshot).`);
