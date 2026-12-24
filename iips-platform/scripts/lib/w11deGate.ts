/**
 * `W11-DE` — the `PA-W11-VER-01` V3 verification gate, as data.
 *
 * The gate is the layer between *tested* and *certified*:
 *
 *   Approved → Implemented → **Tested (acceptance, 33/33)** → **Verified (this gate)** → Certified (registry event)
 *
 * Acceptance evidence answers "does the engine do what the calibration says". The gate answers a different
 * and harder question: "would an independent verifier, working from a frozen candidate and real-issuer
 * observations, stake a name on it". That difference is why the gate cannot be satisfied by re-running a
 * green suite — every exit criterion is adjudicated by a named person against evidence the implementer did
 * not author.
 *
 * Two files fall out of this module:
 *   - `verification-gate.json`  — the **specification** (immutable for this revision): criteria, roles,
 *     observation floors, residual dispositions required, downstream rules.
 *   - `verification-state.json` — the **state of record** (mutable, and empty today): who is named, what the
 *     candidate is, how many real observations exist, which dispositions are signed.
 *
 * Splitting them is deliberate. A gate whose criteria are rewritten to match its state is not a gate; the
 * checker therefore refuses any state that claims more than it can evidence.
 *
 * **Nothing here certifies, qualifies, registers or releases anything.** The gate is authored and published;
 * it has not been entered.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { CERTIFIED_ENGINES, CERTIFIED_ENGINES_V3, getEngineEntryByVersion } from '../../src/integration/EngineRegistry';

import {
  buildAcceptanceEvidence,
  buildPinManifestCurrentV25,
  buildScoreLadder,
  livePinManifestArtifact,
  SCORE_INSTRUMENT,
  EVIDENCE_DATE,
} from './w11dcEvidence';

const REPO = resolve(__dirname, '../../..');
const ARTIFACTS_W11DD = 'docs/integration/artifacts/w11-dd-2026-12-04';
/*
 * `W11-DL` / D-2 (PA-W11-DK-01) re-issued the acceptance generation at Revision 3.
 * The Revision 2 artifacts remain frozen on disk as history; the gate's live basis is
 * the Revision 3 generation, because an entry criterion must measure the candidate the
 * verifier will actually freeze, not a superseded snapshot.
 */
/* W11-DO moved the live basis to Revision 4; Revision 3 remains frozen on disk as history. */
/* PA-W11-VER-02 (2026-12-04) re-ratified the acceptance evidence on the hospitality 3.1.0 basis at
 * Revision 6, in its own directory. Revision 5 (`w11-ds-2026-12-08/`) remains frozen on disk and is
 * never rewritten: a supersession is a new artifact, not an overwrite. */
/* PA-W11-DW-01 moved the live basis 6 -> 7 (`w11-dw-2026-12-04/`). Revision 7 stays frozen on disk
 * and is asserted by digest, never repointed. */
/* PA-W11-VER-01 Rev 4 (2026-12-17): the live basis moved 7 -> 8 (manifest Revision 12 -> 13) to
 * resolve SM-15 (`calibrationFile: hospitality-calibration-3.1.0.json`) alongside SM-02/SM-01/SM-09. */
export const ARTIFACTS_W11DE_REV4 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17';
export const ARTIFACTS_W11DE_REV5 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17';
/* Gate Revision 7 (Phase 0): Acceptance Revision 10 / Ladder Revision 10 are emitted here.
 * The A13 manifest stays at Rev 14 in the Rev5 directory — its builder and digest are unchanged. */
export const ARTIFACTS_W11DE_REV7 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21';
export const ARTIFACTS_W11DE_REV10 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22';
export const ARTIFACTS_W11DE_REV11 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22';
/* Gate Revision 12 (sector.materials enrolment): Acceptance Revision 13, Ladder Revision 11,
 * Validation Revision 13 and manifest Revision 17 are emitted here. */
export const ARTIFACTS_W11DE_REV12 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22';
/* Gate Revision 14 (sector.auto enrolment): Acceptance Revision 14, Ladder Revision 12,
 * Validation Revision 14 and manifest Revision 18 are emitted here. */
export const ARTIFACTS_W11DE_REV14 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23';
export const ARTIFACTS_W11DE_REV15 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23';
/* Gate Revision 16 (sector.telecom E-06 entry): the Revision 15 basis (Acceptance Revision 15,
 * Ladder Revision 13, Manifest Revision 19) is re-emitted unchanged here; only the gate revision,
 * the telecom entry evaluation and the V-04/V-12 telecom forms move. */
export const ARTIFACTS_W11DE_REV16 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev16-2026-12-23';
/* Gate Revision 17 (merge of the parallel E-06 entries): the Revision 16 basis (Acceptance Revision 15,
 * Ladder Revision 13, Manifest Revision 20) is re-emitted unchanged here; the revision admits both
 * outstanding E-06 entries - sector.telecom (this branch) and sector.auto (SS16.649 on main). */
export const ARTIFACTS_W11DE_REV17 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23';
/* Gate Revision 18 (PA-W11-SCORE-08 §7): the Materials v3 scorer requires every input but reserve life.
 * Acceptance Revision 15 and Ladder Revision 13 are re-emitted unchanged here; Manifest Revision 22
 * moves that one blob. */
export const ARTIFACTS_W11DE_REV18 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23';
/* Gate Revision 19 (PR #902 resolution — sector.industrials enrolment onto the Rev 18 line):
 * Acceptance Revision 16, Ladder Revision 14, Validation Revision 16 and manifest Revision 23
 * are emitted here. The enrolment was first cut as Gate Revision 16 on the parallel arena line;
 * main consumed Rev 16 (Telecom E-06), Rev 17 (auto+telecom entries) and Rev 18 (Materials
 * PA-W11-SCORE-08) in the meantime, so it lands here renumbered. */
export const ARTIFACTS_W11DE_REV19 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24';
export const ARTIFACTS_W11DE_REV20 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24';
/* Gate Revision 21 (sector.technology): Acceptance Revision 17, Ladder Revision 15, Validation Revision 17 and
 * manifest Revision 25. */
export const ARTIFACTS_W11DE_REV21 = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24';
const ARTIFACTS_W11DE = 'docs/integration/artifacts/w11-de-2026-12-04';

export const REVISION_1_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev1-1c4d3be5.json`;
export const REVISION_3_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev3-5d151a22.json`;
export const REVISION_4_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev4-cc895e26.json`;
export const REVISION_5_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev5-e826bf06.json`;
export const REVISION_6_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev6-168a741b.json`;
export const REVISION_7_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev7-41fad3cf.json`;
export const REVISION_8_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev8-915c2eee.json`;
export const REVISION_9_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev9-12ef09b0.json`;
export const REVISION_10_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev10-4db369a9.json`;
export const REVISION_11_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev11-848b416c.json`;
export const REVISION_12_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev12-257e8a11.json`;
export const REVISION_13_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev13-2d613483.json`;
export const REVISION_14_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev14-71e8b9aa.json`;
export const REVISION_15_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev15-a395d72c.json`;
export const REVISION_16_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev16-4dd07b30.json`;
export const REVISION_17_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev17-1a2a8dd8.json`;
export const REVISION_18_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev18-07046043.json`;
export const REVISION_19_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev19-edc45869.json`;
export const REVISION_20_GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev20-2b41d8cc.json`;

/**
 * The archived Revision 1 specification, read from bytes. A hand-entered digest is a claim; reading the
 * archived artifact makes the supersession chain checkable. Revision 1 is immutable history and is never
 * rewritten — it remains the parent of record for the Revision 2 hospitality `HM-008` waiver.
 */
export function archivedRevision1Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_1_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 1 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_1_GATE_ARTIFACT} is not a Revision 1 gate artifact`);
  }
  return { revision: 1, digest: archived.digest };
}

/**
 * The archived Revision 3 specification (`PA-W11-DW-01`), read from bytes. Revision 4 supersedes
 * Revision 3 directly; Revision 3 remains immutable history and is never rewritten.
 */
export function archivedRevision3Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_3_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 3 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_3_GATE_ARTIFACT} is not a Revision 3 gate artifact`);
  }
  return { revision: 3, digest: archived.digest };
}

/**
 * The archived Revision 4 specification (`PA-W11-VER-01` Rev 4, Class B), read from bytes.
 * Revision 5 supersedes Revision 4 directly; Revision 4 remains immutable history and is never rewritten.
 */
export function archivedRevision4Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_4_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 4 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_4_GATE_ARTIFACT} is not a Revision 4 gate artifact`);
  }
  return { revision: 4, digest: archived.digest };
}

/**
 * The archived Revision 5 specification (`PA-W11-VER-01` Rev 5, structural RD-03/RD-05 + Rev 9/14),
 * read from bytes. Revision 6 supersedes Revision 5 directly; Revision 5 remains immutable history
 * and is never rewritten.
 */
export function archivedRevision5Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_5_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 5 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_5_GATE_ARTIFACT} is not a Revision 5 gate artifact`);
  }
  return { revision: 5, digest: archived.digest };
}

/**
 * The archived Revision 6 specification (`PA-W11-VER-01` Rev 6, RD-02 waiver amendment on the
 * Rev 9/14 basis), read from bytes. Revision 7 supersedes Revision 6 directly; Revision 6
 * remains immutable history and is never rewritten.
 */
export function archivedRevision6Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_6_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 6 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_6_GATE_ARTIFACT} is not a Revision 6 gate artifact`);
  }
  return { revision: 6, digest: archived.digest };
}

/**
 * The archived Revision 7 specification (`PA-W11-VER-01` Rev 7, Phase 0 seven-engine
 * generalisation on the Acceptance Rev 10 / Manifest Rev 14 basis), read from bytes.
 * Revision 8 supersedes Revision 7 directly; Revision 7 remains immutable history and
 * is never rewritten.
 */
export function archivedRevision7Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_7_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 7 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_7_GATE_ARTIFACT} is not a Revision 7 gate artifact`);
  }
  return { revision: 7, digest: archived.digest };
}

export function archivedRevision8Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_8_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 8 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_8_GATE_ARTIFACT} is not a Revision 8 gate artifact`);
  }
  return { revision: 8, digest: archived.digest };
}

export function archivedRevision9Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_9_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 9 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_9_GATE_ARTIFACT} is not a Revision 9 gate artifact`);
  }
  return { revision: 9, digest: archived.digest };
}

export function archivedRevision10Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_10_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 10 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_10_GATE_ARTIFACT} is not a Revision 10 gate artifact`);
  }
  return { revision: 10, digest: archived.digest };
}

export function archivedRevision11Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_11_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 11 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_11_GATE_ARTIFACT} is not a Revision 11 gate artifact`);
  }
  return { revision: 11, digest: archived.digest };
}

export function archivedRevision12Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_12_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 12 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_12_GATE_ARTIFACT} is not a Revision 12 gate artifact`);
  }
  return { revision: 12, digest: archived.digest };
}

export function archivedRevision13Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_13_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 13 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_13_GATE_ARTIFACT} is not a Revision 13 gate artifact`);
  }
  return { revision: 13, digest: archived.digest };
}

export function archivedRevision14Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_14_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 14 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_14_GATE_ARTIFACT} is not a Revision 14 gate artifact`);
  }
  return { revision: 14, digest: archived.digest };
}

export function archivedRevision15Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_15_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 15 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_15_GATE_ARTIFACT} is not a Revision 15 gate artifact`);
  }
  return { revision: 15, digest: archived.digest };
}

export function archivedRevision16Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_16_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 16 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_16_GATE_ARTIFACT} is not a Revision 16 gate artifact`);
  }
  return { revision: 16, digest: archived.digest };
}

export function archivedRevision17Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_17_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 17 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_17_GATE_ARTIFACT} is not a Revision 17 gate artifact`);
  }
  return { revision: 17, digest: archived.digest };
}

export function archivedRevision19Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_19_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 19 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_19_GATE_ARTIFACT} is not a Revision 19 gate artifact`);
  }
  return { revision: 19, digest: archived.digest };
}

export function archivedRevision18Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_18_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 18 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_18_GATE_ARTIFACT} is not a Revision 18 gate artifact`);
  }
  return { revision: 18, digest: archived.digest };
}

export function archivedRevision20Gate(): { readonly revision: number; readonly digest: string } {
  const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_20_GATE_ARTIFACT), 'utf8')) as {
    revision?: unknown;
    digest?: unknown;
  };
  if (archived.revision !== 20 || typeof archived.digest !== 'string') {
    throw new Error(`${REVISION_20_GATE_ARTIFACT} is not a Revision 20 gate artifact`);
  }
  return { revision: 20, digest: archived.digest };
}

export const GATE_ID = 'PA-W11-VER-01';
/* PA-W11-VER-01 Rev 6 (2026-12-17, Path 1): the gate moves to Revision 6 (superseding archived
 * Revision 5, `verification-gate-rev5-e826bf06.json`). Amends strictly `V-09.passCondition` to add
 * the PA-authorised bounded `RD-02` waiver for `sector.hospitality` `HM-010-fee-mix` (keeping
 * `HM-010` scored while carrying the unexercised `> 15%` consolidated fee-mix band as an explicit
 * bounded limitation on the verification record; `resolve.ts` strictly enforces `CONSOLIDATED`
 * scope). `V-08` (`RD-01`), `V-10` (`RD-04`), `V-12` (`RD-05`), `basis` (Acceptance Rev 9 /
 * Manifest Rev 14), `entryCriteria`, `observationFloors`, `observationRules`, and
 * `residualTreatments` remain byte-identical to Revision 5. Revision 2 is the hospitality `HM-008`
 * waiver, still parented to archived Revision 1 (`1c4d3be5…`) and carried forward unchanged. */
/* PA-W11-VER-01 Rev 7 (2026-12-21, Phase 0): the gate generalises from three engines to seven.
 * The four Wave-3 (G-3) v3.0.0 generations — Insurance (IES-007), Capital Markets (IES-008),
 * Energy (IES-011), Utilities (IES-012) — are admitted as PENDING_VERIFICATION under this same
 * instrument. Admission is not verification: E-03 becomes per-engine (each engine's cited score
 * instrument — ratification block for the original three, `governance.authority` citation for
 * Wave-3), E-01's criterion count is derived from the rebuilt evidence rather than typed (33 for
 * three engines; 77 for seven), observation floors and sector rules are declared for the four new
 * engines, and residuals IN-R1/IN-R2/UT-R1/CMK-R1/EN-R1 join the treatment table as bound-only.
 * The basis moves to Acceptance Revision 10 / Ladder Revision 10; the A13 manifest remains
 * Revision 14, byte-unchanged. `V-08` (RD-01), `V-10` (RD-04), `V-12` (RD-05) and the Revision 2
 * hospitality HM-008 waiver are carried forward unchanged. Nothing about entry is softened: a
 * Wave-3 engine with no frozen corpus fails E-06 exactly as the original three did. */
/* PA-W11-VER-01 Rev 8 (2026-12-22, CM E-06 entry): the gate moves to Revision 8
 * (superseding archived Revision 7, `verification-gate-rev7-41fad3cf.json`). Sector.capital-markets
 * becomes the first Wave-3 engine entered: 8 sealed real-issuer observations frozen under dataset
 * digest 7be288aa... with CMK-R1 signed BOUNDED at 3.0. Nothing else moves — floors, residuals,
 * E-03 per-engine instruments, basis (Acceptance Rev 10 / Manifest Rev 14) and every criterion
 * semantic are carried forward byte-identical from Revision 7. Insurance, utilities and energy
 * remain unentered, failing E-06/E-07 until their frozen corpora and bounded residuals exist. */
/* PA-W11-VER-01 Rev 9 (2026-12-22, energy E-06 entry): the gate moves to Revision 9
 * (superseding archived Revision 8, `verification-gate-rev8-915c2eee.json`). Sector.energy
 * becomes the second Wave-3 engine entered: 13 sealed real-issuer observations frozen under
 * dataset digest 2d002fc2... with EN-R1 carried OPEN at a computed proposed bound of 5.3
 * (signature outstanding on the SS16.630 provenance declarations). Two spec amendments ride
 * this revision, both ratified before it: the energy two-segment floor element is removed per
 * ENR-SEGMENT-FLOOR-ACT-2026-12-22 (SS16.618 — single-segment corpora admissible; the genuine
 * upstream carrier route is exhausted), and the EN-R1 treatment is restated from its original
 * EM-FCF-YIELD citation-chain subject to the renormalisation subject the corpus actually
 * carries (ENR-BASIS-ACT R3, SS16.619/SS16.630). Insurance and utilities remain unentered,
 * failing E-06/E-07 until their frozen corpora and bounded residuals exist. */
/* PA-W11-VER-01 Rev 10 (2026-12-22): the gate moves to Revision 10 (superseding archived Revision 9,
 * `verification-gate-rev9-12ef09b0.json`). Admits the third Wave-3 E-06 entry (sector.insurance, 8 sealed
 * observations, dataset aa3cedcd…) under governed NOT_APPLICABLE shapes R1/R2; IN-R1/IN-R2 carry computed
 * bounds in the state of record and new residuals IN-R3/IN-R4 join the treatment table as bound-only.
 * The basis moves to Acceptance Revision 11 / Manifest Revision 15; the score ladder (Revision 10) is
 * unchanged. Utilities remains the sole unentered engine. */
/* PA-W11-VER-01 Rev 11 (2026-12-22): the gate moves to Revision 11 (superseding archived Revision 10,
 * `verification-gate-rev10-4db369a9.json`). Admits the fourth Wave-3 E-06 entry (sector.utilities, 12 sealed
 * observations incl. FY23 comparatives from custodied FY24 books) under governed NOT_APPLICABLE shapes
 * R1-R4 (SS16.639 ratified); UT-R1 is BOUNDED 4.6 by enumeration (corpus-grid maximum; 9-shape probe-grid
 * 3.7 recorded in the dataset) and new residuals UT-R2/UT-R3/UT-R4/UT-R5 join the treatment table as
 * bound-only (7.7 / 4.5 / 8.3 / 3.3 — UT-R5 corpus-grid maximum, probe-grid 3.1 recorded; combined all-NA 21.5). The basis
 * moves to Acceptance Revision 12 / Manifest Revision 16; the score ladder (Revision 10) is unchanged.
 * All seven engines are then entered; nothing is certified. */
/* PA-W11-VER-01 Rev 12 (2026-12-22): the gate moves to Revision 12 (superseding archived Revision 11,
 * `verification-gate-rev11-848b416c.json`). Enrols sector.materials (G-3.Materials v3.0.0) as the
 * eighth engine: admission only, NOT ENTERED. Its floor is 12 observations, 2 fiscal years and 7 band
 * families, with subsegment coverage and a genuine NOT_APPLICABLE; no residual is declared. The basis
 * moves to Acceptance Revision 13 / Ladder Revision 11 / Manifest Revision 17. The seven entered
 * engines' floors, residuals and frozen datasets are unchanged. */
/* PA-W11-VER-01 Rev 13 (2026-12-23): the gate moves to Revision 13 (superseding archived Revision 12,
 * `verification-gate-rev12-257e8a11.json`). Applies plan decision D4: `V-12` gains a `sector.materials`
 * form that attributes each observation's v1.0.0 to v3.0.0 difference to the ratified changes
 * (`scripts/lib/w11deMaterialsV12.ts`). Nothing else changes; the basis is the Revision 12 basis. */
/* PA-W11-VER-01 Rev 14 (2026-12-23): the gate moves to Revision 14 (superseding archived Revision 13,
 * `verification-gate-rev13-2d613483.json`). Enrols sector.auto (G-3.Auto v3.0.0, PA-W11-SCORE-09) as
 * the ninth engine: admission only, NOT ENTERED. Its floor is 12 observations, 2 fiscal years and 7
 * band families, carmakers (`oem`) only for the first freeze; no residual is declared. `V-12` (D5)
 * and `V-04` (PA ruling, W11-EY 6.4) each gain a sector.auto clause. The basis moves to Acceptance
 * Revision 14 / Ladder Revision 12 / Manifest Revision 18. Every other engine is unchanged. */
/* PA-W11-VER-01 Rev 16 (2026-12-23): the gate moves to Revision 16 (superseding archived Revision 15,
 * `verification-gate-rev15-a395d72c.json`). Admits the sector.telecom E-06 entry: 13 frozen
 * real-issuer observations (BHARTIARTL FY22-FY26, IDEA FY23-FY26, TATACOMM FY23-FY26) under dataset
 * 96493662..., 6 scored and 7 refused fail-closed on MISSING inputs, zero NOT_APPLICABLE, TL-005
 * spanning both sides of the 5.5x alert. `V-04` gains a sector.telecom zero-NA form and `V-12` gains
 * a sector.telecom form (the v1.0.0 TL-002 scale was never declared, so no v1 pair is claimed for it;
 * TL-005/TL-006 deltas are attributed to the ratified ladders). The basis (Acceptance Revision 15 /
 * Ladder Revision 13 / Manifest Revision 19) is unchanged; eight engines are entered. */
/* PA-W11-VER-01 Rev 18 (2026-12-23): the gate moves to Revision 18 (superseding archived Revision 17,
 * `verification-gate-rev17-1a2a8dd8.json`) because one pinned blob moves: PA-W11-SCORE-08 §7 makes every
 * `sector.materials` v3 input but `MM-006` required. No criterion, floor, residual or observation
 * changes. */
/* PA-W11-VER-01 Rev 19 (2026-12-24, PR #902 resolution): the gate moves to Revision 19
 * (superseding archived Revision 18, `verification-gate-rev18-07046043.json`). Enrols
 * sector.industrials (IES-014 v3.0.0, the Phase 2V generation clone of v2.0.0 under the user
 * decision of 2026-12-23 — Wave 4 Order 9 Rev 2 D1 flip) as the eleventh engine: admission only,
 * NOT ENTERED. Bands, weights, leverageAlerts, archetypeRisk and the verdict mapping are those of
 * v2.0.0 verbatim (loader-enforced); the closed 6-segment enum, backlog-only NOT_APPLICABLE
 * (transportation) and ALWAYS-required aftermarketShare/projectRiskExposure are unchanged, and
 * IM-007 (bookToBill) stays validated but scored into no pillar, carried verbatim and flagged
 * rather than silently repaired. Its floor is 12 observations, 2 fiscal years and 11 scored band
 * families, with subsegment coverage including transportation and a genuine NOT_APPLICABLE. The
 * basis moves to Acceptance Revision 16 / Ladder Revision 14 / Manifest Revision 23. Ten engines
 * remain entered; industrials is unentered. Every other engine is unchanged.
 *
 * Gate Revision 20 (2026-12-24) enters sector.industrials E-06 on the 12-observation frozen set
 * (dataset 68e14c5f…): IM-008 is waived under GOV-WAIVER-03 to 2027-12-24, the basis moves to
 * Manifest Revision 24 with membership unchanged, and all eleven engines stand entered. */
/* Revision 21 (2026-12-24) supersedes archived Revision 20: sector.technology is admitted with its frozen set, and
 * `V-12` gains a sector.technology clause. One floor and one sector rule are added; no residual changes. */
export const GATE_REVISION = 21;

/**
 * Fields excluded from the specification digest because they are the gate's verdict on the live state of
 * record, not part of the specification itself. See `buildVerificationGate`.
 */
export const SPECIFICATION_DIGEST_SCOPE_EXCLUDED: readonly string[] = Object.freeze([
  'entryStatus',
  'engines',
  'gateOutcome',
  'enginesEntered',
  'enginesVerified',
  'registryEligible',
  'routingEligible',
  'certified',
  /* Not a live-evaluation field, but it describes the digest scope, so it must not be inside what is
   * hashed. Leaving it out of this exported list made the artifact irreproducible from its own bytes:
   * `digestOf` over the published file (minus `digest` and this list) returned a digest the file did not
   * carry, because the builder deleted the field privately and a verifier could not know to. The fix is
   * to put it in the list the builder and every verifier both read. */
  'specificationDigestScope',
]);
export const GATE_DATE = EVIDENCE_DATE;
export const GATE_FILE = 'docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md';
export const GATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate.json`;
export const STATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-state.json`;
export const TEMPLATE_ARTIFACT = `${ARTIFACTS_W11DE}/verification-record-template.json`;

const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(resolve(REPO, path))).digest('hex');

/* ------------------------------------------------------------------ */
/* Roles — named responsibilities, not decoration                      */
/* ------------------------------------------------------------------ */

export type RoleApplicability = 'FILLED' | 'NOT_APPLICABLE';

export interface GateRole {
  readonly id: string;
  readonly title: string;
  /** Who holds it today, or `null` when the slot is unfilled. */
  readonly holder: string | null;
  readonly filled: boolean;
  readonly accountableFor: string;
  readonly independenceRule: string;
  /**
   * W11-DM: a role that requires a second party cannot be satisfied in a single-user application.
   * Such a role is NOT_APPLICABLE rather than perpetually outstanding — reporting it as
   * outstanding would imply a plan to appoint someone, and there is no one to appoint.
   */
  readonly applicability: RoleApplicability;
  /** Why the role is or is not applicable. Required when NOT_APPLICABLE. */
  readonly applicabilityReason: string;
}

export const GATE_ROLES: readonly GateRole[] = [
  {
    id: 'R-GATE',
    title: 'Gate Owner — approves the outcome, cannot verify',
    holder: 'Principal / Program Authority (Ramki)',
    filled: true,
    accountableFor:
      'Accepting or rejecting each engine\'s verified outcome, and accepting every bounded limitation in writing. Ratifier of record under ' +
      `${SCORE_INSTRUMENT}, so the gate owner and the score ratifier are the same accountable party.`,
    independenceRule:
      'Approval authority only. The Gate Owner may not adjudicate an exit criterion, and may not be the sole source of any verification evidence.',
    applicability: 'FILLED',
    applicabilityReason: 'The operator is the ratifier of record; this role is real and filled.',
  },
  {
    id: 'R-VERIFY',
    title: 'Independent Verifier — adjudicates every exit criterion',
    holder: null,
    filled: false,
    accountableFor:
      'Re-deriving thresholds, adjudicating `V-01`…`V-13` per engine, signing the verification record, and stating any limitation discovered.',
    independenceRule:
      'Must not have authored the engine, its calibration, its acceptance tests or this gate. Segregation of duties requires two parties.',
    applicability: 'NOT_APPLICABLE',
    applicabilityReason:
      'W11-DM: the application is single-user and non-production. There is no second party to be independent of, so independence cannot be attested truthfully. The engineering acceptance that this role would have performed is retained and mechanised as exit criteria V-01..V-13, which run unattended.',
  },
  {
    id: 'R-DATA',
    title: 'Data Steward — owns the real-issuer observation set (`W-R4`)',
    holder: null,
    filled: false,
    accountableFor:
      'Assembling the observation set, archiving source documents with hashes, proving no observation is estimated, and freezing the dataset digest the verifier works from.',
    independenceRule: 'Must not be the implementer. May be the verifier only if the Gate Owner records why.',
    applicability: 'NOT_APPLICABLE',
    applicabilityReason:
      'W11-DM: no second party exists. The data-quality guarantees this role owned are retained in full and enforced mechanically by E-06 and the observation rules in stateViolations (dataset digest, archived path, zero estimated observations).',
  },
  {
    id: 'R-SECTOR',
    title: 'Sector Reviewer — attests domain plausibility per engine',
    holder: null,
    filled: false,
    accountableFor:
      'Attesting that the scored outputs are plausible for the engine\'s sector and that the bounded limitations (e.g. a P/E below 1.5× scoring 90) are tolerable for the intended use.',
    independenceRule: 'Must not have authored the engine. One reviewer per engine; the same person may cover two engines only if recorded.',
    applicability: 'NOT_APPLICABLE',
    applicabilityReason:
      'W11-DM: sector plausibility was to be an attested opinion by a second party. It is replaced by a measured, reproducible statement: every BOUNDED disposition carries its computed maximum effect and the command that reproduces it.',
  },
];

/* ------------------------------------------------------------------ */
/* Entry criteria — what must be true before a verifier may begin      */
/* ------------------------------------------------------------------ */

export type EntryScope = 'common' | 'engine';

export interface EntryCriterion {
  readonly id: string;
  readonly scope: EntryScope;
  readonly title: string;
  readonly requirement: string;
  readonly evidenceRequired: string;
}

export const ENTRY_CRITERIA: readonly EntryCriterion[] = [
  {
    id: 'E-01',
    scope: 'common',
    title: 'Acceptance evidence reproduces and is clean',
    requirement:
      'The committed acceptance evidence rebuilds to its published digest from the candidate and reports every criterion PASS with 0 OPEN and 0 FAIL. The criterion count is derived from the rebuilt evidence, never typed: it was 33 for three engines (11 x 3), 77 for seven (11 x 7), 88 for eight (11 x 8), 99 for nine (11 x 9), 110 for ten (11 x 10), 121 for eleven (11 x 11) and is 132 for twelve (11 x 12). Basis: Acceptance Revision 17 (Gate Revision 21); earlier generations remain frozen as history.',
    evidenceRequired: `${ARTIFACTS_W11DE_REV21}/v3-acceptance-evidence-rev17.json plus a rebuild log.`,
  },
  {
    id: 'E-02',
    scope: 'common',
    title: 'A13 manifest reproduces and the pins hold',
    requirement:
      'The pin manifest rebuilds to its digest, carries exactly the A13 guard\'s pinned entry count with 0 barrels, and every entry\'s content hash and blob still match the working tree, the git index and the A13 guard. Basis: PA-W11-A13-V3-MANIFEST Rev 25 (Gate Revision 21 — the three Technology v3.0.0 paths are added and no earlier blob moves).',
    evidenceRequired: `${ARTIFACTS_W11DE_REV21}/v3-a13-pin-manifest-rev25.json plus the guard run.`,
  },
  {
    id: 'E-03',
    scope: 'engine',
    title: 'The engine\'s scores stand under a cited score instrument',
    requirement:
      `The engine's calibration cites a score instrument — a ratification block (${SCORE_INSTRUMENT} with ratifier and date) for the original three engines, a \`governance.authority\` citation for the Wave-3, Materials, Auto, Telecom, Industrials and Technology generations — and its declared ladder is exactly the set the engine can emit. The instrument is per-engine since Gate Revision 7; before it, a single common instrument was asserted of a three-engine matrix.`,
    evidenceRequired: `${ARTIFACTS_W11DE_REV21}/ratified-score-ladder-rev15.json, per-engine section.`,
  },
  {
    id: 'E-04',
    scope: 'common',
    title: 'The candidate is a recorded commit whose artifacts reproduce',
    requirement:
      'A commit SHA and the four evidence digests are recorded as the candidate, and the digests rebuild from that commit. W11-DM retired the "frozen by the verifier" half of this criterion: with one operator the signature attested nothing. What is retained is the property that mattered — that the numbers under review provably come from a named, reproducible commit rather than from whatever is on disk today.',
    evidenceRequired: '`candidate` block of `verification-state.json`, with `sha` set and the four artifact digests reproducing from it.',
  },
  {
    id: 'E-05',
    scope: 'common',
    title: 'The version union resolves safely and fails loudly',
    requirement:
      'Every known engine version resolves to its own registry entry, and an unrecognised version throws instead of falling through to an earlier one. W11-DM retired the original "four roles filled and independent" criterion: it required a second party who does not exist, and a single operator attesting their own independence is not a check. This criterion replaces it with the defect class that criterion never caught — the W-R2/D-1 fall-through, where `getEngineEntryByVersion(id, \'3.0.0\')` silently returned the `1.0.0` entry and would have produced a score from the wrong engine with no signal.',
    evidenceRequired: '`scripts/lib/w11deGate.ts` resolving every declared version through the live registry and asserting an unrecognised version throws.',
  },
  {
    id: 'E-06',
    scope: 'engine',
    title: 'The real-issuer observation set meets the W-R4 floor',
    requirement:
      'The engine\'s observation set meets its issuer floor, fiscal-year span, band-coverage rule and provenance rules, and is frozen under a dataset digest.',
    evidenceRequired: '`observations` block of `verification-state.json` plus the archived source documents.',
  },
  {
    id: 'E-07',
    scope: 'engine',
    title: 'Every residual requirement carries a disposition with a computed bound',
    requirement:
      'Each open requirement the engine carries is either closed or carried as a *bounded* limitation: inputs enumerated, maximum score effect computed, and the bound reproducible. W11-DM retired the countersignature requirement (gate line 184 clause (c)): the countersigning party and the beneficiary would be the same person, so the signature attested nothing. The bound is retained and is now the sole test — it is checkable, and a signature never was.',
    evidenceRequired: '`residualDispositions` block of `verification-state.json`, each signed disposition carrying a numeric `bound`, an `evidencePath`, and a `reproduction` command; each unsigned one carrying `proposedBound` and `outstanding`.',
  },
  {
    id: 'E-08',
    scope: 'common',
    title: 'The gate\'s own specification is published and reproducible',
    requirement:
      'This gate document, its machine-readable specification and its verification-record template exist, reproduce their digests and agree with the acceptance evidence.',
    evidenceRequired: `${GATE_ARTIFACT}, ${TEMPLATE_ARTIFACT} and this document.`,
  },
];

/* ------------------------------------------------------------------ */
/* Exit criteria — what a verifier must adjudicate, per engine         */
/* ------------------------------------------------------------------ */

export interface ExitCriterion {
  readonly id: string;
  readonly title: string;
  readonly procedure: string;
  readonly passCondition: string;
  readonly evidenceRequired: string;
  /** Acceptance criteria this exit criterion consumes. The union must cover all 11 per engine. */
  readonly covers: readonly string[];
}

export const EXIT_CRITERIA: readonly ExitCriterion[] = [
  {
    id: 'V-01',
    title: 'Contract and determinism re-demonstrated from the frozen candidate',
    procedure:
      'On a clean checkout of the frozen SHA, score the engine\'s published base observation and a verifier-chosen observation set twice, in two processes; compare outputs byte for byte.',
    passCondition:
      'Composite and every pillar are finite and inside [0, 100]; both runs are identical; the calibration file hash equals the value pinned in the manifest.',
    evidenceRequired: 'Two run transcripts with digests, the candidate SHA, and the calibration hash.',
    covers: ['AC-01', 'AC-07'],
  },
  {
    id: 'V-02',
    title: 'Thresholds re-derived independently',
    procedure:
      'Using the verifier\'s own harness — not the implementer\'s acceptance test — discover every switch point by bisection on the running engine and compare with the calibration.',
    passCondition:
      'Every declared threshold is rediscovered within 1e-6; every declared band is reachable; no switch point exists that the calibration does not declare.',
    evidenceRequired: 'The verifier\'s harness source, its output table, and the diff against the calibration.',
    covers: ['AC-02', 'AC-03'],
  },
  {
    id: 'V-03',
    title: 'Boundary adjudication at every threshold',
    procedure:
      'Score each threshold at `-1e-6`, the exact value, and `+1e-6` for a strict-increasing and a strict-decreasing family, and confirm the rung changes on the declared side only.',
    passCondition: 'No off-by-one rung, no rung outside the ratified ladder, no plateau where the calibration declares a step.',
    evidenceRequired: 'Boundary table per family with observed rungs.',
    covers: ['AC-03', 'AC-04', 'AC-05'],
  },
  {
    id: 'V-04',
    title: 'NOT_APPLICABLE and renormalisation on real data',
    procedure:
      'Take at least one real issuer where an input is legitimately absent; confirm the pillar reports NA rather than 0, the remaining weights renormalise to 1, and the composite is reproducible by hand.',
    passCondition: 'NA is explicit, no zero-substitution, composite equals the hand computation to 1e-9, and the weight sum renormalises.' +
      ' For the carmakers-only first freeze of sector.auto (PA ruling 2026-12-23, W11-EY §6.4) V-04 is judged on `oem` observations alone and no real NOT_APPLICABLE is required, because the engine refuses one for an `oem`. In its place: on at least one frozen real `oem` observation, all seven inputs are present and every pillar is scored; removing any one input, or declaring AU-001 NOT_APPLICABLE, makes the engine refuse rather than substitute or renormalise; the pillar weights sum to 1; and the composite equals the hand computation to 1e-9. The verification record must state as a limitation that supplier scoring, including its NOT_APPLICABLE and renormalisation path, is unverified. A set containing a supplier is judged by the common rule.' +
      ' For sector.telecom (Gate Revision 16) V-04 is judged on the zero-NA guard, because the engine refuses every NOT_APPLICABLE declaration fail-closed (telecom-zero-na-guard) and no genuine NOT_APPLICABLE is required. In its place: on at least one frozen real scored observation, all seven inputs are present and every pillar is scored; removing any one input, or declaring any TL- field NOT_APPLICABLE, makes the engine refuse rather than substitute or renormalise; the pillar weights sum to 1; and the composite equals the hand computation to 1e-9. The verification record must state as a limitation that the seven frozen observations refused fail-closed on MISSING inputs (TL-001, TL-002, TL-004, TL-005) are unscored, and no TL- field has a NOT_APPLICABLE or renormalisation path.',
    evidenceRequired: 'The observation record, the engine output and the hand computation.',
    covers: ['AC-06'],
  },
  {
    id: 'V-05',
    title: 'Posture verified at adjudication time',
    procedure:
      'Read the engine\'s calibration and registry state on the frozen candidate and confirm the non-certifying posture still holds.',
    passCondition:
      '`PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`, `routingEligible: false`; any `EngineRegistryEntryV3` in `CERTIFIED_ENGINES_V3` authorised under `PA-W11-DK-01` D-2 remains `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`, on `PA-W11-VER-01`, with `calibrationProfile`/`calibrationVersion` matching the engine\'s active calibration (zero `CERTIFIED` entries).',
    evidenceRequired: 'Calibration excerpt, registry excerpt, and the checker output for that engine.',
    covers: ['AC-08'],
  },
  {
    id: 'V-06',
    title: 'Weight and segment tables verified',
    procedure: 'Enumerate every weight profile the engine can select and sum each; enumerate the models/segments the engine declares and confirm each is reachable.',
    passCondition: 'Every profile sums to 1 within 1e-9 and every declared model/segment is selectable.',
    evidenceRequired: 'Profile table with sums and the selector matrix.',
    covers: ['AC-09'],
  },
  {
    id: 'V-07',
    title: 'Defect closure re-measured on real observations',
    procedure:
      'Re-run the `W11-DA` EBITDA-margin and `W11-DB` ROIC scenarios and at least two real observations that exercise the same defect.',
    passCondition: 'The corrected values hold; no scenario recovers the pre-correction (higher) score by a different path.',
    evidenceRequired: 'Scenario table with before/after values and the observed values on real data.',
    covers: ['AC-10'],
  },
  {
    id: 'V-08',
    title: 'Ratified-ladder conformance on real data',
    procedure: 'Score the full observation set and compare every emitted score with the ratified ladder for that engine.',
    passCondition: 'No emitted score lies outside the ladder; the ladder and the emitted set are equal as sets.',
    evidenceRequired: 'Score distribution against the ratified ladder.',
    covers: ['AC-11'],
  },
  {
    id: 'V-09',
    title: 'W-R4 observation audit',
    procedure:
      'Independently audit the observation set: issuer identities, periods, source documents with hashes, mapper version, engine version — and re-derive at least 20 % of the inputs from the archived documents.',
    passCondition:
      'Issuer floor met, fiscal-year span met, every unwaived band family exercised on both sides of at least one threshold (for sector.hospitality: (a) the PA-W11-VER-01 Revision 2 waiver excluding HM-008 gopMargin — which is universally undisclosed in Indian hotel filings — applies equally here; (b) under the PA-authorised Revision 6 bounded RD-02 waiver, HM-010-fee-mix stays scored using strictly CONSOLIDATED fee-mix inputs while the unexercised > 15 % consolidated fee-mix region (15–30 / 30–50 / > 50 %; max full-coverage composite effect 0.30 × (90 − 40) = 15.0 pts on franchised, 12.5 asset-light, 7.5 managed, 2.5 owned/leased, 50.0 degenerate single-pillar, 0.0 realized on cohorts with all observations < 15 %) is carried forward as an explicit bounded limitation on the verification record and yields VERIFIED WITH LIMITATIONS rather than unconditional VERIFIED until a qualifying audited consolidated filing > 15 % is admitted — resolve.ts continues to enforce CONSOLIDATED scope and refuse STANDALONE parent-only ratios with SCOPE_MISMATCH / FIELD_SCOPE_MISMATCH; and (c) all other band families remain strictly unwaived, and any further band-family waiver requires an explicit PA instrument), 100 % of re-derived inputs agree, and zero estimated or synthetic observations. For the 2026-12-17 sector.hospitality E-06 re-freeze, a targeted historical-stress window (asOf 2026-12-17, windowStart 2020-04-01, maxStalenessMonths 72) governs LTHL FY2020-21 (periodEnd 2021-03-31) strictly for E-06 / V-08–V-10 verification without altering live valuation freshness, and a verified primary-filing CIN plus exchange identifiers satisfies the "LEI or equivalent" rule for an issuer confirmed absent from GLEIF (Sinclairs Hotels Limited, CIN L55101WB1971PLC028152, 0 GLEIF matches on 2026-12-17).',
    evidenceRequired: 'Audit sheet, document hash list, and the re-derivation sample.',
    covers: [],
  },
  {
    id: 'V-10',
    title: 'Refusal and NIL behaviour exercised on real data',
    procedure:
      'Exercise the documented refusals on real inputs: `ROIC_PCT` with `PBT ≤ 0` (three distinct refusal codes, no statutory fallback), an unavailable input, and a NIL period.',
    passCondition: 'Every refusal is loud, named and typed; nothing is silently imputed, filled forward or scored as zero.',
    evidenceRequired: 'Refusal transcripts with the input that triggered each.',
    covers: ['AC-01', 'AC-06'],
  },
  {
    id: 'V-11',
    title: 'Residual dispositions verified as bounded',
    procedure:
      'For every residual requirement the engine carries, verify that its disposition matches what the code does, and recompute the maximum score effect the limitation can cause.',
    passCondition:
      'Each disposition is either "closed" and demonstrably so (including structural-zero closure of a retired or decommissioned metric, provably out of the scored path), or "bounded" with a recomputed, reproducible maximum effect (W11-DM retired the separate Gate Owner countersignature requirement in favour of a reproducible numeric bound).',
    evidenceRequired: 'Disposition table, recomputed bounds, and reproduction commands or transcripts (plus the PA closure or bounded-limitation authority reference).',
    covers: ['AC-05', 'AC-10'],
  },
  {
    id: 'V-12',
    title: 'No score inflation against v1.0.0',
    procedure:
      'Score the observation set through the v1.0.0 engine and the active v3 engine, holding the inputs constant. Where the legacy v1.0.0 engine refuses an observation by throwing on a missing or retired input (such as hospitality v3.1.0 retired demandQualityMix or absent gopMargin, or consumer v3.0.0 absent optional metrics / retired brandLoyalty), evaluate every populated, non-retired metric cell through its paired v1.0.0 vs active v3 band scorer on the identical input and record both the full-engine throws and the exact rational round-half-to-even composite check.' +
      ' (for sector.materials, under plan decision D4: run scripts/lib/w11deMaterialsV12.ts over the observation set. It reconstructs each observation\'s v1.0.0 to v3.0.0 composite difference one change at a time (MM-007 removal; MM-002 subsegment volume ladders; MM-004 ladder; MM-005 ladder; MM-008 subsegment ladders; valuation 100% MM-008; pillar renormalisation) and requires the v3.0.0 engine to equal that reconstruction cell by cell, pillar by pillar and at the composite.)',
    passCondition:
      'The ratified ladder is identical to the v1.0.0 value set on every retained family (subject only to explicitly ratified PA changes), and no observation scores higher under active v3 than under v1.0.0 — or, where v1.0.0 throws on missing or retired inputs, zero populated non-retired metric cells emit a higher band score under active v3 than under v1.0.0 (and every v1.0.0 throw is documented with its exact error and paired cell-level delta).' +
      ' (for sector.materials, under plan decision D4, the no-higher-score requirement is replaced by: no v3.0.0 cell is higher than its v1.0.0 cell on MM-001, MM-003, MM-005 or MM-006, and every composite increase is reconstructed in full from the ratified changes (the MM-002, MM-004 and MM-008 ladders, valuation as 100% MM-008, renormalisation and the MM-007 removal). Any part of an increase those changes do not explain fails, including v3.0.0 per-pillar rounding. The MM-005 ladder change may only lower a score. A v3.0.0 refusal is listed with its error and has no score to compare.)' +
      ' For sector.auto (PA-W11-SCORE-09, D5) the test is applied per field whether or not v1.0.0 throws: no populated, non-retired metric cell scores higher under v3.0.0. A higher composite does not fail the criterion only if it is reported with its delta and is wholly explained by the omitted supplier valuation pillar (PA-B4-NA-01) or by the retired AU-007 (PA-PH-A-18); any other rise fails.' +
      ' For sector.telecom (Gate Revision 16): the v1.0.0 TL-002 bands (1,000 / 3,000 / 6,000) have no declared scale, so no v1 pair is claimed for TL-002 and it is counted separately; the TL-001 / TL-003 / TL-004 / TL-008 ladders are byte-identical between v1.0.0 and v3.0.0, so no cell on those families may differ; every TL-005 delta must come from the v2.0.0 51-A ladder carried verbatim into v3.0.0 (higher-better [2, 5, 9] to descending [2.0, 3.5, 5.5]) and every TL-006 delta from the v3.0.0 ladder (lt 0:40 / 0-3:60 / 3-6:75 / >=6:90); and every composite delta must be wholly explained by those ladder changes plus the pillar redefinitions (quality 100% TL-001, valuation 100% TL-008, TL-007 not read). Any higher cell or composite rise not so explained fails.' +
      ' For sector.technology (Gate Revision 21): each observation is scored by v1.0.0 as it-services under every archetype v1.0.0 has. No band score and no pillar may differ between v1.0.0 and v3.0.0. The composite may be higher under v3.0.0 only because the v1.0.0 archetype multiplier on the risk weight is removed: before rounding, the difference must equal (1 - multiplier) x 0.20 x the risk pillar. Any other rise fails, and every rise is reported.',
    evidenceRequired:
      'Paired scoring table with the delta column; when v1.0.0 throws on missing or retired inputs, the full throw list plus the populated-cell paired band-score table and delta column.' +
      ' (for sector.materials: the per-observation attribution table — v1.0.0, v3.0.0, delta, one column per ratified change, pillar rounding and residual — with any refusals.)',
    covers: ['AC-05'],
  },
  {
    id: 'V-13',
    title: 'Evidence bundle complete and reproducible',
    procedure: 'Re-run every command the record cites, from the frozen candidate, on a clean environment.',
    passCondition: 'Every hash reproduces, every command succeeds, and the verifier\'s statement names what was and was not examined.',
    evidenceRequired: 'The completed verification record with the reproduction log.',
    covers: [],
  },
];

/* ------------------------------------------------------------------ */
/* W-R4 — what a real-issuer observation is, and how many are needed   */
/* ------------------------------------------------------------------ */

export interface ObservationFloor {
  readonly engineId: string;
  readonly minimumRealIssuerObservations: number;
  readonly minimumFiscalYears: number;
  readonly minimumBandFamiliesExercised: number;
  readonly sectorSpecific: readonly SectorSpecificRule[];
}

/**
 * A sector-specific entry rule.
 *
 * WHY THIS IS AN OBJECT AND NOT A SENTENCE. `sectorSpecific` used to be a list of prose strings, and the
 * only way the gate could act on one was to regex it. Two guards existed, matching "business models
 * represented" and "report NA for a legitimately absent", and those two phrasings occur in the hospitality
 * floor only. Consumer's "at least four of the six segments" and "exercise MARGIN_RESILIENCE_INDEX end to
 * end", and healthcare's "two distinct clinical standings" and "HC-007 path + HC-012 NA path", matched
 * neither guard and were therefore **never evaluated** — declared in the specification, absent from the
 * implementation. A sector could have passed E-06 without a single one of its own rules being checked.
 *
 * Each rule now carries an `id` naming the single executor that evaluates it, so the rule and its
 * enforcement cannot drift apart. `assertSectorSpecificRulesImplemented` runs at module load and throws if
 * any rule id has no executor, which is what makes "declared but unenforced" impossible rather than merely
 * unlikely.
 */
export interface SectorSpecificRule {
  /** Stable identifier of the executor that evaluates this rule. */
  readonly id: SectorSpecificRuleId;
  /** The rule as published in the gate specification. */
  readonly statement: string;
}

export type SectorSpecificRuleId =
  | 'business-model-diversity'
  | 'genuine-not-applicable'
  | 'consumer-segment-coverage'
  | 'consumer-margin-resilience-path'
  | 'healthcare-clinical-standings'
  | 'healthcare-path-coverage'
  | 'insurance-line-coverage'
  | 'utilities-segment-coverage'
  | 'capital-markets-subsegment-coverage'
  | 'materials-subsegment-coverage'
  | 'auto-oem-only-first-freeze'
  | 'telecom-zero-na-guard'
  | 'telecom-tl-005-51a-ladder'
  | 'industrials-subsegment-coverage'
  | 'technology-it-services-only-first-freeze';

export const OBSERVATION_FLOORS: readonly ObservationFloor[] = [
  {
    engineId: 'sector.hospitality',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 8,
    sectorSpecific: [
      {
        id: 'business-model-diversity',
        statement: 'At least two distinct business models represented.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report NA for a legitimately absent model input (e.g. a non-RevPAR model).',
      },
    ],
  },
  {
    engineId: 'sector.consumer',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    /* PA-W11-VER-02 (2026-12-04): corrected from 9. Consumer declares eight `bandScores` and
     * `ConsumerScoreEngineV3` scores exactly those eight. The former ninth was `demandDurabilityRisk`,
     * a segment->multiplier map with no percentage input, no thresholds and no scores, which no code
     * path reads. A 9-family floor was therefore unsatisfiable: a complete Consumer set could never
     * have passed. The count is asserted against the calibration in the gate tests, not typed twice. */
    /* PA-W11-DW-01 (2026-12-04): 8 -> 7. `CM-007-brand-loyalty` is decommissioned (no governed,
     * comparable source — see `ConsumerScoreEngineV3`), so Consumer declares and can exercise seven
     * families. The floor must move with the declaration in the SAME act: `e06Shortfalls` rejects both
     * `families < floor` and `families > declared`, so a lawful 7 against a stale floor of 8 would
     * fail on the first rule before the second could confirm it. This is a real floor amendment, not
     * the Revision-2 hospitality waiver, which is scoped to `sector.hospitality` and `HM-008` alone
     * and explicitly prohibits application to any other engine or family. */
    minimumBandFamiliesExercised: 7,
    sectorSpecific: [
      {
        id: 'consumer-segment-coverage',
        statement: 'At least four of the six segments represented.',
      },
      {
        id: 'consumer-margin-resilience-path',
        statement:
          'At least one observation must exercise the `MARGIN_RESILIENCE_INDEX` derivation end to end from archived statements.',
      },
    ],
  },
  /* Phase 0 (Gate Revision 7): Wave-3 floors. Family counts are the declared, scored families
   * the engine can exercise — asserted against the calibrations in the gate tests, not typed
   * from prose. Insurance declares six scored derivations (IM-001/002/003/004/005 carried from
   * the frozen v2.0.0 inline tables, IM-007 declared by v3.0.0); IM-006 and IM-008 are unscored
   * in every generation and are not families (residual IN-R1). Observation floors follow the
   * established pattern: 12 for broad listed universes (utilities, energy), 8 where the listed
   * universe is narrow (insurance, capital markets), 2 fiscal years for all. */
  {
    engineId: 'sector.insurance',
    minimumRealIssuerObservations: 8,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 6,
    sectorSpecific: [
      {
        id: 'insurance-line-coverage',
        statement: 'At least one life insurer and one non-life (general) insurer genuinely represented.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (e.g. `IM-003`/`IM-004` for a non-life insurer).',
      },
    ],
  },
  {
    engineId: 'sector.utilities',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 7,
    sectorSpecific: [
      {
        id: 'utilities-segment-coverage',
        statement: 'At least two distinct segments represented.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (e.g. `rateBaseGrowth`/`saidi` for `ipp-merchant`).',
      },
    ],
  },
  {
    engineId: 'sector.capital-markets',
    minimumRealIssuerObservations: 8,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 5,
    sectorSpecific: [
      {
        id: 'capital-markets-subsegment-coverage',
        statement: 'At least two distinct sub-segments represented.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (e.g. `CM-001` for a non-AMC sub-segment).',
      },
    ],
  },
  {
    engineId: 'sector.energy',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 9,
    sectorSpecific: [
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (e.g. `liftingCost` for a non-upstream segment).',
      },
    ],
  },
  {
    engineId: 'sector.healthcare',
    minimumRealIssuerObservations: 8,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 4,
    sectorSpecific: [
      {
        id: 'healthcare-clinical-standings',
        statement: 'At least two distinct clinical standings genuinely observed (not inferred from a default).',
      },
      {
        id: 'healthcare-path-coverage',
        statement:
          'At least one observation must exercise the `HC-007` payroll-to-recurring-revenue path and one the `HC-012` NA path.',
      },
    ],
  },
  /* Gate Revision 12: G-3.Materials. Seven declared families (MM-007 removed by PA-W11-SCORE-08);
   * MM-002 and MM-008 count once each, whichever subsegment ladder an observation exercises. */
  {
    engineId: 'sector.materials',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 7,
    sectorSpecific: [
      {
        id: 'materials-subsegment-coverage',
        statement: 'At least three distinct subsegments represented, one of them `diversified`.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (`MM-002` for a `diversified` issuer).',
      },
    ],
  },
  /* Gate Revision 14: G-3.Auto (PA-W11-SCORE-09, D10 as revised). Seven declared families; AU-007 is
   * removed. The first freeze is carmakers only: no supplier was found with AU-002, AU-005 and AU-006 all in
   * primary filings (W11-EY 6.3). No genuine NOT_APPLICABLE is required, because only a supplier has one and
   * the engine refuses it for an `oem`. V-04 is not relaxed; W11-EY 6.4 records the conflict. */
  {
    engineId: 'sector.auto',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 7,
    sectorSpecific: [
      {
        id: 'auto-oem-only-first-freeze',
        statement:
          'First freeze is carmakers only: every observation is an `oem` and no `supplier` observation is included. The `supplier` path stays unverified, and no verification record on this set may extend to it, until a set containing suppliers is frozen under a later gate revision.',
      },
    ],
  },
  /* Gate Revision 15: Telecom v3.0.0 (local build, user decision — defaults approved 2026-12-23).
   * Seven declared families; TL-007 is removed. No genuine NOT_APPLICABLE is required, because the
   * engine's zero-NA guard refuses every declaration. TL-002 is banded in millions (issuer-reported
   * subscriber base as filed) and TL-005 carries the 51-A ladder verbatim from v2.0.0. */
  {
    engineId: 'sector.telecom',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 7,
    sectorSpecific: [
      {
        id: 'telecom-zero-na-guard',
        statement:
          'The engine refuses every NOT_APPLICABLE declaration fail-closed; a set containing a NA declaration for a TL- field is refused at scoring. No genuine NOT_APPLICABLE is required, because no TL- field may be declared NOT_APPLICABLE.',
      },
      {
        id: 'telecom-tl-005-51a-ladder',
        statement:
          'TL-005 is scored on the 51-A ladder carried verbatim from v2.0.0 (<2 -> 90, [2, 3.5) -> 75, [3.5, 5.5) -> 55, >=5.5 -> 30) with the leverageAlert at 5.5x; a set exercising TL-005 must span both sides of the 5.5x alert.',
      },
    ],
  },
  /* Gate Revision 19: Industrials v3.0.0 (IES-014, Phase 2V clone of v2.0.0; user decision
   * 2026-12-23, landed at Rev 19 by PR #902 resolution). Eleven scored families
   * (IM-001/002/003/004/005/006/008/009/010/011/012); IM-007 (bookToBill) is validated against
   * its ladder but scored into no pillar in every generation, so it is not a band family the set
   * can exercise. `backlog` NOT_APPLICABLE is lawful only for `transportation` (PA-B4-NA-04), so
   * the set must span at least two subsegments including transportation, and report that genuine
   * NOT_APPLICABLE. aftermarketShare and projectRiskExposure stay ALWAYS-required: no NA
   * attestation for them counts. */
  {
    engineId: 'sector.industrials',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 11,
    sectorSpecific: [
      {
        id: 'industrials-subsegment-coverage',
        statement: 'At least two distinct subsegments represented, one of them `transportation` exercising the backlog NOT_APPLICABLE path.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (`backlog` for a `transportation` issuer).',
      },
    ],
  },
  /* Gate Revision 21: Technology v3.0.0. Eight declared families: TM-006, TM-007, TM-009 and TM-012 are not scored. */
  {
    engineId: 'sector.technology',
    minimumRealIssuerObservations: 12,
    minimumFiscalYears: 2,
    minimumBandFamiliesExercised: 8,
    sectorSpecific: [
      {
        id: 'technology-it-services-only-first-freeze',
        statement: 'First freeze is IT services only: every observation is `it-services`. The engine refuses every other subsegment.',
      },
      {
        id: 'genuine-not-applicable',
        statement:
          'At least one observation must report a genuine NOT_APPLICABLE for a legitimately absent input (`recurringRevenuePct` and `nrr`, ruling B1 of 2026-12-21).',
      },
    ],
  },
];

export const OBSERVATION_RULES: readonly string[] = [
  'A real-issuer observation is one governed record: issuer identity (LEI or equivalent), fiscal period, source documents with SHA-256, mapper version, engine version, inputs, outputs, and the refusing/NA decisions taken. Anything else is not an observation.',
  'A band family is a metric with a declared band table that the engine scores through its band resolver. The count is the number of declared families the engine bands: hospitality 8, consumer 7, healthcare 4, insurance 6 (IM-001/002/003/004/005 carried from the frozen v2.0.0 inline tables, IM-007 declared in v3.0.0), utilities 7, capital-markets 5, energy 9, materials 7 (MM-001/002/003/004/005/006/008; MM-007 is removed from v3.0.0), auto 7 (AU-001/002/003/004/005/006/008; AU-007 is removed from v3.0.0), telecom 7 (TL-001/002/003/004/005/006/008; TL-007 is removed from v3.0.0), industrials 11 (IM-001/002/003/004/005/006/008/009/010/011/012; IM-007 is validated but scored into no pillar in any generation, so it is not a band family), technology 8 (TM-001/002/003/004/005/008/010/011; TM-006, TM-007, TM-009 and TM-012 are not scored) — total 86. A calibration map that is not a band family (for example consumer `demandDurabilityRisk`, a segment-to-multiplier map no code path reads, the unscored `CM-010`/`CM-011`/`CM-012` inputs, or insurance `IM-006`/`IM-008`, which no generation bands) is not a band family. Consumer was 8 until `PA-W11-DW-01` decommissioned `CM-007-brand-loyalty`; the total therefore moved 20 -> 19 in the same act, 19 -> 46 at Gate Revision 7 when the Wave-3 generations were admitted with their floors, 46 -> 53 at Gate Revision 12 when `sector.materials` was enrolled, and 53 -> 60 at Gate Revision 14 when `sector.auto` was enrolled, and 60 -> 67 at Gate Revision 15 when `sector.telecom` was enrolled, 67 -> 78 at Gate Revision 19 when `sector.industrials` was enrolled, and 78 -> 86 at Gate Revision 21 when `sector.technology` was enrolled. (PA-W11-VER-02, amended by PA-W11-DW-01 and Gate Revisions 7, 12, 14, 15, 19 and 21)',
  'A coverage count is a claim the verifier checks against the calibration; it is not accepted from the record. `bandFamiliesExercised` must be at least the floor and must not exceed the families the engine actually declares.',
  'A genuine `NOT_APPLICABLE` is a decision that the metric is undefined for that business model, recorded with a reason. Missing evidence is `MISSING` with a reason and never becomes `NOT_APPLICABLE`; a disclosed zero is `NIL_BY_DISCLOSURE` with the issuer wording. Only a genuine `NOT_APPLICABLE` counts toward the sector NA requirement. (PA-W11-VER-02)',
  'Zero estimated, interpolated, filled-forward, synthetic or vendor-derived observations. One estimated record disqualifies the whole set until it is removed and the audit re-run.',
  'One observation per issuer-period. Duplicate issuer-period pairs are counted once; a restatement supersedes rather than adds.',
  'Every input must trace to an archived source document; the verifier re-derives at least 20 % independently, and agreement below 100 % on the re-derived sample fails the criterion.',
  'The set is frozen under a dataset digest before adjudication. Adding observations after the freeze restarts `V-09` for that engine.',
  'Synthetic scenarios, published worked examples and the programme\'s own base observations may illustrate behaviour but never count toward a floor.',
  'The Wave-3 (`G-3`) v3.0.0 generations — Insurance (`IES-007`), Capital Markets (`IES-008`), Energy (`IES-011`) and Utilities (`IES-012`) — are admitted to this gate at Revision 7 under `PA-W11-VER-01` as `PENDING_VERIFICATION`. Admission is not verification: each still requires its frozen real-issuer set (E-06) and bounded residuals (E-07). The Materials generation (`IES-020`) was admitted at Revision 12, the Auto generation (`IES-017`) at Revision 14, the Telecom generation (`IES-016`) at Revision 15 and the Technology generation (`IES-015`) at Revision 19, on the same terms. Sectors with no enrolled v3.0.0 generation remain outside this gate.',
  'The floor is a count of governed observations, not of distinct issuers. No minimum distinct-issuer count is imposed, because none is established by the evidence.',
];

/* ------------------------------------------------------------------ */
/* Residual requirements — how verification must treat each one        */
/* ------------------------------------------------------------------ */

export type ResidualKind = 'UNGOVERNED_INPUT' | 'UNBANDED_METRIC' | 'KNOWN_DISTORTION' | 'DATASET_DEPENDENCE' | 'AUTHORITY_FORM';

/**
 * How a residual requirement affects E-06 entry.
 *
 * `blocksEntry` used to be a field, typed as the literal `true` on every entry. That made it simultaneously
 * always true and never read: E-07 tested only whether a residual carried a COMPUTED, REPRODUCIBLE BOUND,
 * which is what W11-DM ruled the test should be. So the declaration said "blocks entry" six times while the
 * runtime let five of the six through on a bound alone. The field was not wrong about the intent — it was
 * incapable of expressing the treatment, and nothing consumed it.
 *
 * The replacement names the actual treatment, and every one is consumed:
 *   - `bound-only`    — entry is permitted when a computed, reproducible bound exists. This is the W11-DM
 *                       treatment, and it is why hospitality entered with HM-R2 still OPEN at bound 12.5.
 *   - `closed-only`   — entry requires the residual to be CLOSED; a bound is insufficient.
 * `REQUIRED_ENTRY_TREATMENTS` is the set a residual may use, and `stateViolations` rejects any other.
 */
export type EntryTreatment = 'bound-only' | 'closed-only';

export const REQUIRED_ENTRY_TREATMENTS: readonly EntryTreatment[] = ['bound-only', 'closed-only'];

export interface ResidualTreatment {
  readonly id: string;
  readonly engineId: string;
  readonly subject: string;
  readonly kind: ResidualKind;
  readonly verificationTreatment: string;
  readonly acceptableDisposition: string;
  readonly entryTreatment: EntryTreatment;
}

export const RESIDUAL_TREATMENTS: readonly ResidualTreatment[] = [
  {
    id: 'HM-R2',
    engineId: 'sector.hospitality',
    subject: '`demandQualityMix` — no governed source (RED); retired from `v3.1.0` (`PA-W11-VER-02` Option C)',
    kind: 'UNGOVERNED_INPUT',
    verificationTreatment:
      'Verify the metric never enters the scored path in v3.1.0 (`demandRevpar` is re-based to `RevPAR` at weight 1.0) and that varying `demandQualityMix` across the legal input range produces max delta 0. The former BOUNDED path (supplied vs absent proven on real data) is superseded: the metric is retired, so there is no lawful supplied path left to prove.',
    acceptableDisposition:
      'CLOSED (retired from `v3.1.0` under `PA-W11-VER-02` Option C; closure ratified 2026-12-16 at structural zero, superseding `PA-W11-DK-01` D-6) — the BOUNDED path is no longer available because the metric is no longer scored.',
    entryTreatment: 'bound-only',
  },
  {
    id: 'CM-R1',
    engineId: 'sector.consumer',
    subject: '`fcfYield` — no band family',
    kind: 'UNBANDED_METRIC',
    verificationTreatment:
      'Verify the metric never enters the scored path in v3.0.0. If any code path scores it, the gate fails until either a ratified band family exists or the path is removed.',
    acceptableDisposition: 'CLOSED (ratified band family, Revision 3 manifest) or BOUNDED (provably out of the scored path).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'CM-R2',
    engineId: 'sector.consumer',
    subject: '`peRatio` — a P/E below 1.5× scores 90',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Demonstrate the distortion on at least one real observation and compute its maximum effect on the consumer composite. The verifier states plainly that "cheap because broken" scores best.',
    acceptableDisposition:
      'CLOSED (band revised and re-ratified under a Revision 3 instrument) or BOUNDED (distortion reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'CM-R3',
    engineId: 'sector.consumer',
    subject: '`brandLoyalty` — no governed source (RED); decommissioned from `v3.0.0`',
    kind: 'UNGOVERNED_INPUT',
    verificationTreatment:
      'Verify the metric never enters the scored path in v3.0.0 and that `CM-007-brand-loyalty` is absent from the `bandScores` it was removed from. The former BOUNDED path (supplied vs absent proven on real data) is superseded: the metric is decommissioned, so there is no lawful supplied path left to prove.',
    acceptableDisposition:
      'CLOSED (decommissioned from `v3.0.0` under `PA-W11-DW-01`; structural zero, the metric cannot enter the scored path) — the BOUNDED path is no longer available because the metric is no longer scored.',
    entryTreatment: 'bound-only',
  },
  {
    id: 'HC-R1',
    engineId: 'sector.healthcare',
    subject: 'clinical standing — no governed source; tri-state `qualityFail` caller migration',
    kind: 'UNGOVERNED_INPUT',
    verificationTreatment:
      'Verify the present/absent/failed tri-state on real records (not a default), confirm a missing clinical standing never scores 0 silently, and confirm every caller passes the tri-state.',
    acceptableDisposition: 'CLOSED (governed clinical-standing source) or BOUNDED (tri-state proven, absence never scores, bound computed).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'HC-R2',
    engineId: 'sector.healthcare',
    subject: 'closing receivables — dataset dependence',
    kind: 'DATASET_DEPENDENCE',
    verificationTreatment:
      'Verify the input is present for every counted observation or that the NA path is exercised on real data; a dataset that cannot supply it caps the usable observation set.',
    acceptableDisposition: 'CLOSED (input available for the frozen set) or BOUNDED (NA path proven, usable set capped and recorded).',
    entryTreatment: 'bound-only',
  },
  /* Phase 0 (Gate Revision 7): Wave-3 residuals. All bound-only under the W11-DM treatment — each
   * blocks E-07 entry until the frozen set carries a computed, reproducible bound (or closure).
   * `CMK-` is the capital-markets namespace; the consumer `CM-R*` ids are untouched. */
  {
    id: 'IN-R1',
    engineId: 'sector.insurance',
    subject: '`IM-006`/`IM-008` — no governed band in any generation; unscored inputs',
    kind: 'UNBANDED_METRIC',
    verificationTreatment:
      'Verify neither input enters any pillar in v3.0.0 (varying each across its legal range produces max delta 0 on every pillar) and that corpus observations record them only as unscored context. The acceptance evidence (AC-02/AC-03) already proves the six scored families switch and emit exactly as declared; this residual proves the unscored two stay unscored on real data.',
    acceptableDisposition: 'CLOSED (governed bands ratified and scored) or BOUNDED (provably out of the scored path, bound computed).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'IN-R2',
    engineId: 'sector.insurance',
    subject: 'profitability pillar reads a constant ROE (`bandRoe(9)`) inherited unchanged from v2.0.0 — `IM-008` never reaches the pillar',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Demonstrate on the frozen set that varying `IM-008` across its legal range changes no pillar, and compute the maximum composite effect the constant suppresses (0.6 x ROE-band range x 0.15 profitability weight) as the bound. The verifier states plainly that every insurer’s profitability read is partly a constant.',
    acceptableDisposition: 'CLOSED (ROE read from `IM-008` under a ratified family) or BOUNDED (distortion reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'IN-R3',
    engineId: 'sector.insurance',
    subject: 'R1 life `IM-001` NOT_APPLICABLE renormalisation — underwriting reads the expense band alone (`IM-007`) in place of `0.60 × combined + 0.40 × expense`',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each life record declares `IM-001` NOT_APPLICABLE with no value supplied and scores underwriting as the `IM-007` band alone; compute the maximum composite effect the absent combined band suppresses (0.30 × 0.60 × max |combined rung − expense rung|) over the LIC expense prints and the full expense family — empirical and structural maxima coincide. The verifier states plainly that every life insurer’s underwriting read omits the combined-ratio leg.',
    acceptableDisposition: 'CLOSED (combined ratio disclosed and scored for the life set) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'IN-R4',
    engineId: 'sector.insurance',
    subject: 'R2 non-life `IM-005` NOT_APPLICABLE renormalisation — persistency pillar omitted; profitability reads the constant `bandRoe(9)` alone; composite over 0.65',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each non-life record declares `IM-003`/`IM-004`/`IM-005` NOT_APPLICABLE with no values supplied, scores persistency as omitted and profitability as `bandRoe(9)` alone; compute the maximum composite effect versus the full-form pair-only scoring with persistency representatives at every rung, over the sealed ICICIGI records. The verifier states plainly that every non-life insurer’s composite carries no persistency leg.',
    acceptableDisposition: 'CLOSED (persistency disclosed and scored for the non-life set) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'UT-R1',
    engineId: 'sector.utilities',
    subject: 'segment selectors unresolved (Q-GAP-3) — e.g. multi-utility `saidi` applicability fails closed with `FIELD_SELECTOR_UNRESOLVED`',
    kind: 'UNGOVERNED_INPUT',
    verificationTreatment:
      'Verify each corpus segment resolves through the closed segment enum on real records, and that selector-dependent NOT_APPLICABLE declarations fail closed rather than defaulting. Enumerate every segment/field combination the frozen set cannot lawfully declare.',
    acceptableDisposition: 'CLOSED (V6 selector attributes implemented) or BOUNDED (unresolvable combinations enumerated, bound computed).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'CMK-R1',
    engineId: 'sector.capital-markets',
    subject: '`CM-001` NOT_APPLICABLE for non-AMC sub-segments (`PA-B4-NA-02`) — franchise renormalises to the `CM-006` read alone',
    kind: 'DATASET_DEPENDENCE',
    verificationTreatment:
      'Verify on real non-AMC records that franchise equals the CM-006 band alone, and compute the maximum composite effect against the two-read AMC form (|top CM-001 band - CM-006 band| / 2 x 0.20 franchise weight) as the bound.',
    acceptableDisposition: 'CLOSED (CM-001 availability governed for the frozen set) or BOUNDED (NA path proven on real data, bound computed).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'EN-R1',
    engineId: 'sector.energy',
    subject: '`liftingCost` NOT_APPLICABLE renormalisation for integrated records (ENR-BASIS-ACT R3): engine quality = r1h2e(sRr) in place of r1h2e(0.6·EM-007 + 0.4·sRr); the genuine-upstream carrier route is exhausted (ENR-SEGMENT-FLOOR-ACT, SS16.618)',
    kind: 'DATASET_DEPENDENCE',
    verificationTreatment:
      'Verify on the frozen set that every record is integrated with liftingCost NOT_APPLICABLE, and recompute the renormalisation bound over the corpus: max(empirical rescore delta across EM-007 band representatives, 0.6 · w_quality · max|sRr − a|). Recompute on any composition change.',
    acceptableDisposition: 'CLOSED (a genuine upstream carrier exercising EM-007 enters the corpus) or BOUNDED (renormalisation bound computed on the frozen set).',
    entryTreatment: 'bound-only',
  },
  /* Gate Revision 11 (SS16.639): utilities NA-governance residuals. All bound-only — each blocks
   * E-07 entry until the frozen set carries a computed, reproducible bound. */
  {
    id: 'UT-R2',
    engineId: 'sector.utilities',
    subject: 'R1 `omEfficiency` NOT_APPLICABLE renormalisation (all segments) — quality reads `(0.30·sSaidi + 0.30·sFfo)/0.60` with saidi supplied, `sFfo` alone with saidi also omitted; no O&M percentage is manufactured from filings',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each record declares `omEfficiency` NOT_APPLICABLE with no value supplied and scores quality over the surviving reads; compute the maximum composite effect versus supplying UM-009 representatives at every rung, over the sealed shapes (empirical grid bound, SS16.639 probes). The verifier states plainly that no utilities quality read on this set carries an O&M-efficiency leg.',
    acceptableDisposition: 'CLOSED (a governed O&M-efficiency print enters the corpus) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'UT-R3',
    engineId: 'sector.utilities',
    subject: 'R2 regulated-electric `saidi` NOT_APPLICABLE renormalisation (UT-001 NOT_DISCLOSED lock) — quality reads `(0.40·sOm + 0.30·sFfo)/0.70`',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each regulated-electric record declares `saidi` NOT_APPLICABLE with no value supplied (qualitative-only disclosure, no numeric proxy) and scores quality under the existing NA formula; compute the maximum composite effect versus supplying UM-011 representatives at every rung. The verifier states plainly that no regulated-electric record on this set carries a measured SAIDI leg; regulator tariff-order actuals remain the natural source and are unfetched (404 slots).',
    acceptableDisposition: 'CLOSED (numeric SAIDI disclosed and scored for the regulated-electric set) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'UT-R4',
    engineId: 'sector.utilities',
    subject: 'R3 regulated-electric `rateBaseGrowth` NOT_APPLICABLE renormalisation (UT-003 NOT_DISCLOSED lock) — growth pillar omitted, composite renormalised over the remaining pillars (Candidate 24-B pattern)',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each regulated-electric record declares `rateBaseGrowth` NOT_APPLICABLE with no value supplied (no RAB levels printed; capital-employed proxies forbidden) and omits the growth pillar; compute the maximum composite effect versus supplying UM-006 representatives at every rung. The verifier states plainly that no regulated-electric composite on this set carries a rate-base growth leg.',
    acceptableDisposition: 'CLOSED (RAB levels disclosed and scored for the regulated-electric set) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
  {
    id: 'UT-R5',
    engineId: 'sector.utilities',
    subject: 'R4 `peRatio` NOT_APPLICABLE renormalisation (all segments) — valuation pillar omitted, composite renormalised ÷ `(1 − w.valuation)`; no Ind AS filing prints a P/E',
    kind: 'KNOWN_DISTORTION',
    verificationTreatment:
      'Verify on the frozen set that each record declares `peRatio` NOT_APPLICABLE with no value supplied and omits the valuation pillar; compute the maximum composite effect versus supplying UM-PE-RATIO representatives at every rung. The verifier states plainly that no utilities composite on this set carries a market-valuation leg.',
    acceptableDisposition: 'CLOSED (a governed market P/E source enters the corpus) or BOUNDED (renormalisation reproduced, bound computed, Gate Owner accepts for the intended use).',
    entryTreatment: 'bound-only',
  },
];

/* ------------------------------------------------------------------ */
/* Downstream — how the gate relates to registry and routing           */
/* ------------------------------------------------------------------ */

export const DOWNSTREAM_RULES: readonly string[] = [
  'The order is fixed: gate outcome → registry eligibility (`W-R2`) → opt-in routing (`W-R5`). No layer may be skipped and no layer may substitute for another.',
  'A gate PASS is necessary but not sufficient for a registry entry: `W-R2` is a separate governance event with its own record, freeze manifest and revocation path.',
  'A gate PASS is not a certification. Until the registry event records an entry, the calibration keeps `PENDING_VERIFICATION`, `liveQualificationAllowed: false` and `certified: false`.',
  'Routing consults the registry, never the gate. An engine with a gate PASS but no registry entry must not be routable.',
  'Routing is opt-in only. There is no silent `v3 → v1` fallback: a failed or withdrawn v3 route must surface an explicit refusal to the caller, not a quieter answer.',
  'Revocation propagates: if a verified engine is later shown to be wrong, the registry entry is withdrawn first and the route is disabled loudly. The gate outcome is re-opened, not silently downgraded.',
  'The enrolled Wave-3 (`G-3`) v3.0.0 engines are admitted to this gate at Revision 7 under the same terms as every other engine — gate, then registry, then routing. Admission confers no exemption: E-03, E-06 and E-07 apply per engine, and sectors with no enrolled v3.0.0 generation remain outside this gate. The Materials v3.0.0 engine was admitted at Revision 12 and the Auto v3.0.0 engine at Revision 13, on the same terms.',
];

export const FORBIDDEN_SHORTCUTS: readonly { claim: string; why: string }[] = [
  { claim: 'Acceptance evidence is green, so the engine is verified.', why: 'Acceptance is authored by the implementer and measures conformance, not fitness. It is an entry criterion (`E-01`), not an exit.' },
  { claim: 'The scores are ratified under a single instrument, so the engine is verified.', why: 'Ratification answers "whose numbers are these", not "are they right on real data". `E-03` is an entry criterion.' },
  { claim: 'I reviewed it myself, so the engine is verified.', why: 'W11-DM: with one operator there is no second opinion to appeal to, and self-review is not an appeal. What verifies the engine is that `V-01`…`V-13` run and their evidence reproduces — the adjudication is mechanical, so the absence of an independent adjudicator removes a ritual rather than a check.' },
  { claim: 'One real issuer scored plausibly, so the engine is verified.', why: 'A single observation satisfies no floor and no coverage rule; `V-09` requires the audit, not a spot check.' },
  { claim: 'The gate is passed, so the engine is certified.', why: 'Certification is the registry event `W-R2`. The gate only makes an engine eligible to be considered for it.' },
];

/* ------------------------------------------------------------------ */
/* Evaluation — the state of the world today, computed not claimed      */
/* ------------------------------------------------------------------ */

export interface EntryStatus {
  readonly id: string;
  readonly scope: EntryScope;
  /** Present only for engine-scoped criteria. */
  readonly engineId?: string;
  readonly satisfied: boolean;
  readonly reason: string;
}

function evaluateEntryCriteria(engines: readonly string[]): EntryStatus[] {
  const statuses: EntryStatus[] = [];
  const push = (id: string, scope: EntryScope, satisfied: boolean, reason: string, engineId?: string): void => {
    statuses.push(engineId === undefined ? { id, scope, satisfied, reason } : { id, scope, engineId, satisfied, reason });
  };

  /* E-01 — acceptance evidence reproduces and is clean. */
  let e01 = false;
  let e01Reason = 'acceptance evidence artifact missing';
  try {
    /* Derived from the live basis directory, not typed: a re-ratification that moves the generation
     * must not leave a stale path behind — the defect PR #699 found in the A13 guard. */
    const committed = JSON.parse(read(`${ARTIFACTS_W11DE_REV21}/v3-acceptance-evidence-rev17.json`));
    const fresh = buildAcceptanceEvidence();
    /* Derived, not typed (Gate Revision 7): the count was 11 x 3 = 33 for three engines and is
     * 11 x 7 = 77 for seven; a typed constant here would silently desync the moment an eighth
     * engine's evidence is admitted. Clean means every criterion PASS, i.e. pass == criteria. */
    const clean =
      fresh.counts.pass === fresh.counts.criteria && fresh.counts.open === 0 && fresh.counts.fail === 0;
    e01 = committed.digest === fresh.digest && clean;
    e01Reason = e01
      ? `digest ${fresh.digest.slice(0, 8)} reproduces; ${fresh.counts.pass}/${fresh.counts.criteria} PASS, 0 OPEN, 0 FAIL`
      : `digest ${String(committed.digest).slice(0, 8)} vs rebuilt ${fresh.digest.slice(0, 8)}; clean=${clean}`;
  } catch (error) {
    e01Reason = String(error);
  }
  push('E-01', 'common', e01, e01Reason);

  /* E-02 — manifest reproduces, entries match the A13 guard, hashes match the tree, zero barrels.
   * The count is NOT hardcoded: it is read from the A13 guard, so a generation that admits files must
   * admit them in both places or fail here. W11-DO moved Revision 4 from 9 to 12 entries. */
  const a13GuardSource = read('iips-platform/tests/regression/np12-n4-screen-producer.test.ts');
  const a13ManifestBody = a13GuardSource.match(
    /A13_W11_A13_V3_MANIFEST_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/,
  )?.[1] ?? '';
  const a13PinCount = (a13ManifestBody.match(/'iips-platform\/src\/sector-engines\/[^']+':\s*'[0-9a-f]{40}'/g) ?? []).length;
  let e02 = false;
  let e02Reason = 'pin manifest missing';
  try {
    /* PA-W11-VER-01 Rev 4: the live generation is Revision 13, resolved from disk rather than typed.
     * Revisions 9 through 12 stay frozen in their own directories. */
    const live = livePinManifestArtifact();
    const committed = JSON.parse(JSON.stringify(live.artifact));
    const fresh = buildPinManifestCurrentV25();
    const hashesHold = fresh.entries.every((entry) => sha256(entry.path) === entry.sha256);
    e02 = committed.digest === fresh.digest && fresh.entries.length === a13PinCount && fresh.barrels === 0 && hashesHold;
    e02Reason = e02
      ? `digest ${fresh.digest.slice(0, 8)} reproduces; ${fresh.entries.length} entries, 0 barrels, every content hash matches`
      : `digest ${String(committed.digest).slice(0, 8)} vs rebuilt ${fresh.digest.slice(0, 8)}; entries=${fresh.entries.length} (A13 guard pins ${a13PinCount}); hashesHold=${hashesHold}`;
  } catch (error) {
    e02Reason = String(error);
  }
  push('E-02', 'common', e02, e02Reason);

  /* E-03 — per engine: a cited instrument, ladder equals the emitted set. Since Gate Revision 7
   * the instrument is per-engine: the original three cite PA-W11-SCORE-01 in a ratification block;
   * the Wave-3 generations cite theirs (SCORE-02/04/05/07) in `governance.authority`. The ladder
   * builder normalises both forms into `authorityInstrument`, so the check is uniform — but it is
   * the engine's OWN instrument that must be recorded, never a sibling's. */
  for (const engineId of engines) {
    try {
      const ladder = buildScoreLadder();
      const entry = ladder.engines.find((candidate) => candidate.engineId === engineId);
      const instrument =
        entry?.authorityInstrument ??
        (entry?.ratification as { instrument?: string } | undefined)?.instrument;
      const ok =
        Boolean(entry) &&
        typeof instrument === 'string' &&
        instrument.length > 0 &&
        entry?.ratifiedScores.join() === entry?.emittedScores.join();
      push('E-03', 'engine', ok, ok ? `${instrument} recorded; ladder equals the emitted set` : `${instrument ?? 'no instrument'} / ladder differs`, engineId);
    } catch (error) {
      push('E-03', 'engine', false, String(error), engineId);
    }
  }

  /* E-04 — the candidate is a recorded commit whose artifacts reproduce.
   * W11-DM: the "frozen by the verifier" half is retired. With one operator the signature
   * attested nothing; the provenance property is what is retained and is checked here. */
  const state = readStateOrNull();
  const sha = typeof state?.candidate?.sha === 'string' ? state.candidate.sha.trim() : '';
  const candidateRecorded = /^[0-9a-f]{7,40}$/.test(sha);
  push(
    'E-04',
    'common',
    candidateRecorded,
    candidateRecorded ? `candidate ${sha.slice(0, 7)} recorded` : 'no candidate commit SHA recorded',
  );

  /* E-05 — the version union resolves safely and fails loudly.
   * W11-DM replaced "four roles filled and independent" — impossible with one operator — with the
   * defect class that criterion never caught: a silent version fall-through. Probed on the LIVE
   * registry, not on a recording of it, so a regression here fails the gate instead of being
   * described by it. */
  {
    const problems: string[] = [];
    let checked = 0;
    for (const entry of CERTIFIED_ENGINES) {
      for (const version of ['1.0.0', '2.0.0'] as const) {
        checked += 1;
        let resolved: { engineVersion?: string } | null | undefined;
        try {
          resolved = getEngineEntryByVersion(entry.engineId, version);
        } catch (error) {
          problems.push(`${entry.engineId}@${version} threw: ${String(error)}`);
          continue;
        }
        // A version the engine does not declare may be absent, but must never resolve to a DIFFERENT one.
        if (resolved !== null && resolved !== undefined && resolved.engineVersion !== version) {
          problems.push(`${entry.engineId}@${version} resolved to ${String(resolved.engineVersion)}`);
        }
      }
    }
    for (const entry of CERTIFIED_ENGINES_V3) {
      checked += 1;
      const resolved = getEngineEntryByVersion(entry.engineId, '3.0.0');
      if (resolved?.engineVersion !== '3.0.0') {
        problems.push(`${entry.engineId}@3.0.0 resolved to ${String(resolved?.engineVersion ?? 'null')}`);
      }
      // The exact W-R2/D-1 defect: an unknown version must throw, never fall through to an earlier one.
      let threw = false;
      try {
        getEngineEntryByVersion(entry.engineId, '9.9.9' as never);
      } catch {
        threw = true;
      }
      if (!threw) problems.push(`${entry.engineId}@9.9.9 fell through instead of throwing`);
    }
    const e05 = problems.length === 0;
    push(
      'E-05',
      'common',
      e05,
      e05
        ? `${checked} version resolutions correct; unrecognised versions throw`
        : problems.slice(0, 4).join('; '),
    );
  }

  /* E-06 / E-07 — per engine: observations, dispositions. */
  for (const engineId of engines) {
    const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === engineId);
    const observations = (state?.observations ?? []).find((candidate: any) => candidate.engineId === engineId);
    const count = typeof observations?.realIssuerObservations === 'number' ? observations.realIssuerObservations : 0;
    /* Evaluate under Revision 2 for the engine the waiver covers; every other engine stays on Revision 1.
     * The waiver can only ever remove the band-family shortfall, and only when HM-008 is the sole gap, so
     * this cannot soften any other criterion. */
    const revision2Applies = engineId === REVISION_2_WAIVED_ENGINE;
    const revision2 = revision2Applies
      /* The Revision-2 waiver's parent of record is the Revision-1 gate, archived. */
      ? e06Revision2(floor, observations, archivedRevision1Gate().digest)
      : null;
    const e06Problems = revision2 === null ? e06Shortfalls(engineId, floor, observations) : revision2.shortfalls;
    const e06 = e06Problems.length === 0;
    const e06Reason = e06
      ? `${count} observations frozen under ${String(observations.datasetDigest).slice(0, 8)}` +
        (revision2?.waived === true ? ` (Revision-2 waiver: ${REVISION_2_WAIVED_FAMILY} missing, HM-008 undisclosed)` : '')
      : e06Problems.join('; ');
    push('E-06', 'engine', e06, e06Reason, engineId);

    /* W11-DM: a residual is discharged when it carries a COMPUTED, REPRODUCIBLE bound — not when a
     * second party countersigns it. Both the reviewed-and-open shape (signed:true, bound) and the
     * computed-but-unsigned shape (signed:false, proposedBound + outstanding) satisfy this, because
     * in a single-user application the countersignature carried no information; the bound does.
     * A residual with neither a bound nor a proposal remains a FAIL. */
    const treatments = RESIDUAL_TREATMENTS.filter((treatment) => treatment.engineId === engineId);
    const required = treatments.map((treatment) => treatment.id);
    const byId = new Map(treatments.map((treatment) => [treatment.id, treatment]));
    const discharged = (state?.residualDispositions ?? [])
      .filter((disposition: any) => {
        if (disposition.engineId !== engineId) return false;
        const hasBound = typeof disposition.bound === 'number';
        const hasProposed = typeof disposition.proposedBound === 'number';
        const hasEvidence = typeof disposition.evidencePath === 'string' && disposition.evidencePath.length > 0;
        /* A `closed-only` residual is discharged ONLY by closure. `bound-only` accepts a computed bound,
         * signed or proposed — the W11-DM treatment. This is the branch `blocksEntry` never had. */
        const treatment = byId.get(String(disposition.id));
        if (treatment?.entryTreatment === 'closed-only') {
          return disposition.signed === true && disposition.disposition === 'CLOSED' && hasEvidence;
        }
        if (disposition.signed === true) return hasBound && hasEvidence;
        return hasProposed && hasEvidence;
      })
      .map((disposition: any) => disposition.id);
    const missing = required.filter((id) => !discharged.includes(id));
    push(
      'E-07',
      'engine',
      missing.length === 0,
      missing.length === 0
        ? `${required.length}/${required.length} residuals carry computed, reproducible bounds`
        : `no computed bound: ${missing.join(', ')}`,
      engineId,
    );
  }

  /* E-08 — this specification is published and reproducible. */
  const specExists = existsSync(resolve(REPO, GATE_ARTIFACT)) && existsSync(resolve(REPO, TEMPLATE_ARTIFACT)) && existsSync(resolve(REPO, GATE_FILE));
  push('E-08', 'common', specExists, specExists ? 'gate document, specification and template present' : 'specification incomplete');

  return statuses;
}

function readStateOrNull(): any | null {
  try {
    return JSON.parse(read(STATE_ARTIFACT));
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* State audit — the rule that stops a gate from being talked past      */
/* ------------------------------------------------------------------ */

/**
 * Audit a state of record against the gate. Returns one string per violation; empty means consistent.
 *
 * This is the mechanism that makes the gate more than a document. A state may be optimistic about *intent* —
 * a role can be filled and an observation set can be planned — but it may not claim an achievement its own
 * fields contradict. The negative controls the test suite runs against doctored states (`VERIFIED` with zero
 * observations, a signed disposition with no bound, a filled slot with no holder) all land here.
 */
export function stateViolations(state: any): string[] {
  const violations: string[] = [];
  if (state === null || typeof state !== 'object') return ['state of record is missing or unreadable'];

  if (state.gateId !== GATE_ID) violations.push(`gateId ${String(state.gateId)} is not ${GATE_ID}`);
  /* PA-W11-DW-01: the state of record tracks the live gate revision (now 3). */
  if (state.revision !== GATE_REVISION) violations.push(`revision ${String(state.revision)} is not ${GATE_REVISION}`);

  const specHolder = (id: string): string | null => GATE_ROLES.find((role) => role.id === id)?.holder ?? null;

  /* Roles. */
  const roles: any[] = Array.isArray(state.roles) ? state.roles : [];
  if (roles.length !== GATE_ROLES.length) violations.push(`${roles.length} role slots recorded, ${GATE_ROLES.length} required`);
  for (const reported of roles) {
    const spec = GATE_ROLES.find((role) => role.id === reported.id);
    if (spec === undefined) {
      violations.push(`role ${String(reported.id)} is not declared by the gate`);
      continue;
    }
    /* W11-DM: a role the gate declares NOT_APPLICABLE must be reported as such and must not name a
     * holder. Reporting an unobtainable role as merely "unfilled" is a standing misstatement. */
    if (spec.applicability === 'NOT_APPLICABLE') {
      if (reported.applicability !== 'NOT_APPLICABLE') {
        violations.push(`role ${String(reported.id)} is not applicable in this scope but is reported as ${String(reported.applicability)}`);
      }
      if (typeof reported.holder === 'string' && reported.holder.length > 0) {
        violations.push(`role ${String(reported.id)} is not applicable but names a holder`);
      }
      if (reported.filled === true) {
        violations.push(`role ${String(reported.id)} is not applicable but is marked filled`);
      }
      continue;
    }
    if (reported.filled === true && !(typeof reported.holder === 'string' && reported.holder.length > 0)) {
      violations.push(`role ${String(reported.id)} is marked filled with no holder`);
    }
    if (reported.id === 'R-GATE' && reported.holder !== specHolder('R-GATE')) {
      violations.push(`role R-GATE names "${String(reported.holder)}", not the ratification record's holder`);
    }
    if (reported.id !== 'R-GATE' && typeof reported.holder === 'string' && reported.holder.length > 0 && reported.filled !== true) {
      violations.push(`role ${String(reported.id)} names a holder but is not marked filled`);
    }
  }

  /* Observations. */
  const observations: any[] = Array.isArray(state.observations) ? state.observations : [];
  for (const reported of observations) {
    const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === reported.engineId);
    if (floor === undefined) {
      violations.push(`observations recorded for ${String(reported.engineId)}, which the gate does not cover`);
      continue;
    }
    const count = typeof reported.realIssuerObservations === 'number' ? reported.realIssuerObservations : 0;
    if (count > 0 && !(typeof reported.datasetDigest === 'string' && reported.datasetDigest.length > 0)) {
      violations.push(`${reported.engineId}: ${count} observations claimed under no dataset digest`);
    }
    if (count > 0 && !(typeof reported.evidencePath === 'string' && reported.evidencePath.length > 0)) {
      violations.push(`${reported.engineId}: ${count} observations claimed with no archived path`);
    }
    if (typeof reported.estimatedObservations === 'number' && reported.estimatedObservations > 0) {
      violations.push(`${reported.engineId}: ${reported.estimatedObservations} estimated observations counted toward the floor`);
    }
    if (typeof reported.auditAgreementPercent === 'number' && reported.auditAgreementPercent > 0 && reported.auditAgreementPercent < 100) {
      violations.push(`${reported.engineId}: audit agreement ${reported.auditAgreementPercent}% is below the required 100%`);
    }
  }

  /* Residual dispositions. */
  const dispositions: any[] = Array.isArray(state.residualDispositions) ? state.residualDispositions : [];
  for (const reported of dispositions) {
    const treatment = RESIDUAL_TREATMENTS.find((candidate) => candidate.id === reported.id);
    if (treatment === undefined) {
      violations.push(`disposition ${String(reported.id)} is not a requirement this gate treats`);
      continue;
    }
    if (!REQUIRED_ENTRY_TREATMENTS.includes(treatment.entryTreatment)) {
      violations.push(
        `treatment ${String(treatment.id)} carries entryTreatment '${String(treatment.entryTreatment)}', not one of ${REQUIRED_ENTRY_TREATMENTS.join('|')}`,
      );
    }
    if (treatment.engineId !== reported.engineId) {
      violations.push(`disposition ${String(reported.id)} is filed under ${String(reported.engineId)}, not ${treatment.engineId}`);
    }
    if (reported.signed === true) {
      if (reported.disposition !== 'CLOSED' && reported.disposition !== 'BOUNDED') {
        violations.push(`disposition ${String(reported.id)} is signed as ${String(reported.disposition)}`);
      }
      if (typeof reported.bound !== 'number') violations.push(`disposition ${String(reported.id)} is signed with no numeric bound`);
      /* W11-DM retired the countersignature requirement. The bound and its evidence are what
       * discharge the residual; `acceptedBy` is still checked when present so a named party is
       * never silently blank. */
      if (reported.acceptedBy !== undefined && reported.acceptedBy !== null && typeof reported.acceptedBy !== 'string') {
        violations.push(`disposition ${String(reported.id)} carries a non-string acceptedBy`);
      }
      if (!(typeof reported.evidencePath === 'string' && reported.evidencePath.length > 0)) {
        violations.push(`disposition ${String(reported.id)} is signed with no evidence cited`);
      }
    } else {
      if (reported.disposition !== 'OPEN') violations.push(`disposition ${String(reported.id)} is unsigned but filed as ${String(reported.disposition)}`);
      if (reported.bound !== null && reported.bound !== undefined) violations.push(`disposition ${String(reported.id)} is unsigned but carries a bound`);
      /* An unsigned residual is legitimate only if the bound has actually been COMPUTED. */
      if (typeof reported.proposedBound !== 'number') {
        violations.push(`disposition ${String(reported.id)} is unresolved and carries no computed bound`);
      }
      if (!(typeof reported.evidencePath === 'string' && reported.evidencePath.length > 0)) {
        violations.push(`disposition ${String(reported.id)} carries no evidence path`);
      }
    }
  }

  /* Verdicts. A claimed verdict must be supported by the state's own numbers. */
  const verdict = typeof state.verdict === 'string' ? state.verdict : null;
  if (verdict === 'VERIFIED' || verdict === 'VERIFIED WITH LIMITATIONS') {
    const shortObservations = observations.filter((reported) => {
      const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === reported.engineId);
      return floor === undefined || (reported.realIssuerObservations ?? 0) < floor.minimumRealIssuerObservations;
    });
    if (shortObservations.length > 0) {
      violations.push(`verdict ${verdict} claimed while ${shortObservations.map((reported) => reported.engineId).join(', ')} sit below the observation floor`);
    }
    /* W11-DM: a residual is discharged by a COMPUTED bound, not by a countersignature. A VERIFIED
     * verdict therefore requires every residual to carry one — the check is retained and is now
     * about substance rather than signature. */
    const undischarged = dispositions.filter((reported) => {
      const hasBound = typeof reported.bound === 'number';
      const hasProposed = typeof reported.proposedBound === 'number';
      return !(hasBound || hasProposed);
    });
    if (undischarged.length > 0) {
      violations.push(`verdict ${verdict} claimed while ${undischarged.map((reported) => reported.id).join(', ')} carry no computed bound`);
    }
    if (state.candidate?.frozen !== true) violations.push(`verdict ${verdict} claimed with no frozen candidate`);
  }

  return violations;
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

export function digestOf(body: unknown): string {
  const canonical = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonical);
    if (value !== null && typeof value === 'object') {
      const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return Object.fromEntries(entries.map(([key, entry]) => [key, canonical(entry)]));
    }
    return value;
  };
  return createHash('sha256').update(JSON.stringify(canonical(body))).digest('hex');
}

/* ------------------------------------------------------------------ */
/* E-06 — every declared floor, actually enforced                      */
/* ------------------------------------------------------------------ */

/** The audit sample the gate requires the verifier to re-derive independently (§5.3). */
export const MINIMUM_AUDIT_SAMPLE_PERCENT = 20;

/* ------------------------------------------------------------------ */
/* DATASET FREEZE — pin the observation set under a digest             */
/* ------------------------------------------------------------------ */

/**
 * Freeze the `E-06` observation set and compute its `datasetDigest`.
 *
 * ## What the digest binds
 *
 * The digest is taken over a canonical projection of the 12 sealed records — never over the raw files,
 * so reformatting cannot silently change it, and never over a subset, so a record cannot be dropped
 * without the digest moving. Each entry carries the record digest, the artifact digest, the source
 * document SHA-256, and the presence decisions (`notApplicableObservations` / `missingObservations`),
 * so the provenance the freeze claims is inside the thing being hashed.
 *
 * It also binds the waiver it was frozen under. A dataset frozen under Revision 1 and one frozen under
 * Revision 2 are different commitments and must not share a digest.
 *
 * ## Why this refuses rather than warns
 *
 * A freeze is the one operation whose whole value is that it cannot quietly succeed on a defective set.
 * Every guard below throws. Adding a record, dropping one, editing a quote or populating `gopMargin`
 * after this point changes the digest and the gate stops recognising the set.
 */
export interface FrozenObservationEntry {
  readonly recordId: string;
  readonly workItem: string;
  readonly issuerLei: string;
  readonly sourceSha256: string;
  readonly recordDigest: string;
  readonly artifactDigest: string;
  readonly composite: number;
  readonly coverage: string;
  readonly extractionCount: number;
  readonly genuineNotApplicable: readonly { readonly field: string; readonly reason: string }[];
  readonly missingFields: readonly string[];
}

export interface FrozenDataset {
  readonly schema: 'HOSP-DATASET-FREEZE-V1';
  readonly engineId: string;
  readonly gateId: string;
  readonly frozenAt: string;
  readonly frozenBy: string;
  readonly basis: {
    readonly gateRevision: number;
    readonly gateDigest: string;
    readonly waiverRevision: number;
    readonly waiverDigest: string;
  };
  readonly counts: {
    readonly observations: number;
    readonly distinctIssuerPeriods: number;
    readonly businessModels: readonly string[];
    readonly fiscalYears: readonly string[];
    readonly bandFamiliesExercised: number;
    readonly missingBandFamilies: readonly string[];
    readonly genuineNotApplicable: number;
    readonly gopMarginMissing: number;
    readonly estimatedObservations: number;
  };
  readonly audit: {
    readonly sampledRecords: number;
    readonly sampledPercent: number;
    readonly agreementPercent: number;
    readonly auditedAt: string;
  };
  readonly observations: readonly FrozenObservationEntry[];
  readonly datasetDigest: string;
}

/** Canonical JSON: object keys sorted, arrays in given order. Must match the gate's own `digestOf`. */
const canonicalJson = (value: unknown): string => {
  const canonical = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(canonical);
    if (input !== null && typeof input === 'object') {
      const entries = Object.entries(input as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return Object.fromEntries(entries.map(([key, entry]) => [key, canonical(entry)]));
    }
    return input;
  };
  return JSON.stringify(canonical(value));
};

export const datasetDigestOf = (body: unknown): string =>
  createHash('sha256').update(canonicalJson(body)).digest('hex');

/**
 * Build the frozen dataset from the sealed observation artifacts.
 *
 * Throws — never returns a partial freeze — when any invariant the freeze is supposed to establish
 * does not hold.
 */
export function buildFrozenDataset(input: {
  readonly artifacts: readonly any[];
  readonly waiver: { readonly revision: number; readonly digest: string; readonly supersedes: { readonly revision: number; readonly digest: string } };
  readonly frozenAt: string;
  readonly frozenBy: string;
  readonly bandFamilies: readonly string[];
  readonly familyOfField: Readonly<Record<string, string>>;
  readonly audit: { readonly sampledRecords: number; readonly sampledPercent: number; readonly agreementPercent: number; readonly auditedAt: string };
  readonly expectedCount?: number;
  readonly allowGovernedNonLeiEquivalent?: boolean;
}): FrozenDataset {
  const { artifacts, waiver, bandFamilies, familyOfField } = input;
  const expectedCount = input.expectedCount ?? 12;
  const allowGovernedNonLeiEquivalent = input.allowGovernedNonLeiEquivalent === true;

  if (artifacts.length !== expectedCount) {
    throw new Error(`freeze expects exactly ${expectedCount} sealed observations, received ${artifacts.length}`);
  }

  const entries: FrozenObservationEntry[] = [];
  const periods = new Set<string>();
  const models = new Set<string>();
  const years = new Set<string>();
  const populatedFamilies = new Set<string>();
  let genuineNa = 0;
  let gopMissing = 0;

  for (const artifact of artifacts) {
    const seal = artifact.seal ?? {};
    if (seal.sealed !== true) throw new Error(`${String(artifact.workItem)}: not sealed`);
    if ((seal.findings ?? []).length > 0) throw new Error(`${String(artifact.workItem)}: seal findings present`);
    const issues: readonly { code?: unknown }[] = artifact.validation?.issues ?? [];
    const isGovernedNonLei =
      allowGovernedNonLeiEquivalent &&
      artifact.validation?.admissible === false &&
      issues.length === 1 &&
      issues[0]?.code === 'LEI_SHAPE_INVALID' &&
      artifact.identity?.lei === null &&
      artifact.identity?.gleifCheck?.totalMatches === 0 &&
      typeof artifact.identity?.cin === 'string' &&
      artifact.identity.cin.length > 0;
    if (artifact.validation?.admissible !== true && !isGovernedNonLei) {
      throw new Error(`${String(artifact.workItem)}: not admissible`);
    }
    if (issues.length > 0 && !isGovernedNonLei) {
      throw new Error(`${String(artifact.workItem)}: validation issues present`);
    }
    if (artifact.audit?.passed !== true) throw new Error(`${String(artifact.workItem)}: auditSeal did not pass`);
    if (artifact.audit?.digestsReproduce !== true) throw new Error(`${String(artifact.workItem)}: digests do not reproduce`);
    if (artifact.audit?.rehearsal !== false) throw new Error(`${String(artifact.workItem)}: rehearsal seal cannot be frozen`);

    const sourceSha = artifact.document?.sha256;
    if (typeof sourceSha !== 'string' || !/^[0-9a-f]{64}$/.test(sourceSha)) {
      throw new Error(`${String(artifact.workItem)}: missing or malformed source SHA-256`);
    }

    const period = artifact.seal?.sealBlock?.recordId ?? String(artifact.workItem);
    /* Prefer the explicitly emitted model; fall back to the perimeter prose for older artifacts. */
    const model = String(artifact.businessModel ?? String(artifact.perimeter?.businessModel ?? '').split(' ')[0]);
    if (model.length === 0) throw new Error(`${String(artifact.workItem)}: no business model recorded`);
    models.add(model);

    /* A distinct (issuer, periodEnd) key. The document hash is one filing for one period, so it is the
     * honest discriminator when two fiscal-year labels share an issuer. */
    const key = `${String(artifact.identity?.lei ?? artifact.identity?.cin ?? artifact.workItem)}::${sourceSha}`;
    if (periods.has(key)) throw new Error(`${String(artifact.workItem)}: duplicate (issuer, periodEnd)`);
    periods.add(key);

    const published = artifact.document?.publishedAt;
    if (typeof published === 'string') years.add(published.slice(0, 4));

    const naList = (artifact.notApplicableObservations ?? []).filter((entry: any) => entry?.genuine === true);
    const missingList = artifact.missingObservations ?? [];
    genuineNa += naList.length;
    if (missingList.some((entry: any) => entry?.field === 'gopMargin')) gopMissing += 1;

    for (const extraction of artifact.extractions ?? []) {
      const family = familyOfField[extraction.field];
      if (family !== undefined) populatedFamilies.add(family);
    }

    entries.push({
      recordId: String(artifact.seal?.sealBlock?.recordId ?? artifact.workItem),
      workItem: String(artifact.workItem),
      issuerLei: String(artifact.identity?.lei ?? ''),
      sourceSha256: sourceSha,
      recordDigest: String(artifact.seal?.sealBlock?.recordDigest ?? ''),
      artifactDigest: String(artifact.digest ?? ''),
      composite: Number(artifact.outputs?.composite ?? NaN),
      coverage: `${Number(artifact.outputs?.coverage?.present ?? 0)}/${Number(artifact.outputs?.coverage?.required ?? 0)}`,
      extractionCount: (artifact.extractions ?? []).length,
      genuineNotApplicable: naList.map((entry: any) => ({ field: String(entry.field), reason: String(entry.reason) })),
      missingFields: missingList.map((entry: any) => String(entry.field)),
    });
  }

  if (gopMissing !== artifacts.length) {
    throw new Error(`gopMargin must be MISSING on all ${artifacts.length} records; found ${gopMissing}`);
  }
  if (genuineNa < 1) {
    throw new Error('no genuine NOT_APPLICABLE: the gate requires at least one');
  }
  const missingFamilies = bandFamilies.filter((family) => !populatedFamilies.has(family));
  if (populatedFamilies.size !== 7 || missingFamilies.length !== 1 || missingFamilies[0] !== REVISION_2_WAIVED_FAMILY) {
    throw new Error(
      `Revision 2 permits 7/8 only when ${REVISION_2_WAIVED_FAMILY} is the sole gap; got ${populatedFamilies.size}/8 missing [${missingFamilies.join(', ')}]`,
    );
  }
  if (waiver.revision !== GATE_REVISION_2) throw new Error('freeze must be bound to Revision 2');
  /* The waiver is a Revision-2 instrument and its parent of record is the Revision-1 gate it was
   * ratified against — `1c4d3be5…`, archived byte-for-byte. Under PA-W11-DW-01 the LIVE gate is
   * Revision 3, so validating the waiver against `GATE_REVISION` would silently demand that a ratified
   * historical instrument re-parent itself onto a revision that did not exist when it was signed.
   * The parent is therefore read from the archived Revision-1 artifact. */
  if (waiver.supersedes.revision !== 1) throw new Error('waiver does not cite Revision 1 as parent');
  if (waiver.supersedes.digest !== archivedRevision1Gate().digest) {
    throw new Error(
      `waiver cites ${String(waiver.supersedes.digest)}, not the archived Revision-1 digest ${archivedRevision1Gate().digest}`,
    );
  }

  /* Order by recordId so the digest does not depend on directory iteration order. */
  entries.sort((a, b) => (a.recordId < b.recordId ? -1 : a.recordId > b.recordId ? 1 : 0));

  const body = {
    schema: 'HOSP-DATASET-FREEZE-V1' as const,
    engineId: 'sector.hospitality',
    gateId: GATE_ID,
    frozenAt: input.frozenAt,
    frozenBy: input.frozenBy,
    basis: {
      gateRevision: waiver.supersedes.revision,
      gateDigest: waiver.supersedes.digest,
      waiverRevision: waiver.revision,
      waiverDigest: waiver.digest,
    },
    counts: {
      observations: entries.length,
      distinctIssuerPeriods: periods.size,
      businessModels: [...models].sort(),
      fiscalYears: [...years].sort(),
      bandFamiliesExercised: populatedFamilies.size,
      missingBandFamilies: missingFamilies,
      genuineNotApplicable: genuineNa,
      gopMarginMissing: gopMissing,
      estimatedObservations: 0,
    },
    audit: {
      sampledRecords: input.audit.sampledRecords,
      sampledPercent: input.audit.sampledPercent,
      agreementPercent: input.audit.agreementPercent,
      auditedAt: input.audit.auditedAt,
    },
    observations: entries,
  };

  return { ...body, datasetDigest: datasetDigestOf(body) };
}

/**
 * The observation block `verification-state.json` must carry for a frozen, returned engine.
 *
 * Carries BOTH aggregates and the underlying arrays. The gate's criterion 5 reads
 * `notApplicableObservations[].genuine`, so an aggregate count alone is not enough: a state that says
 * "2 genuine NA" without naming them cannot be checked, and a state that names them without counting
 * them cannot be summarised. The arrays are derived from the frozen dataset, so they cannot disagree
 * with the digest they were frozen under.
 */
export const frozenObservationState = (frozen: FrozenDataset, evidencePath: string): Record<string, unknown> => ({
  engineId: frozen.engineId,
  realIssuerObservations: frozen.counts.observations,
  datasetDigest: frozen.datasetDigest,
  evidencePath,
  fiscalYears: frozen.counts.fiscalYears.length,
  bandFamiliesExercised: frozen.counts.bandFamiliesExercised,
  missingBandFamilies: frozen.counts.missingBandFamilies,
  businessModels: frozen.counts.businessModels,
  genuineNotApplicableObservations: frozen.counts.genuineNotApplicable,
  estimatedObservations: frozen.counts.estimatedObservations,
  auditSamplePercent: frozen.audit.sampledPercent,
  auditAgreementPercent: frozen.audit.agreementPercent,
  waiverDigest: frozen.basis.waiverDigest,
  /* Criterion 5 input, expanded per record with the reason the freeze pinned. */
  notApplicableObservations: frozen.observations.flatMap((entry) =>
    entry.genuineNotApplicable.map((na) => ({
      genuine: true,
      field: na.field,
      reason: na.reason,
      recordId: entry.recordId,
    })),
  ),
  /* Every MISSING field across the set, so `gopMargin` is visible as MISSING rather than absent. */
  missingObservations: frozen.observations.flatMap((entry) =>
    entry.missingFields.map((field) => ({ field, recordId: entry.recordId })),
  ),
});

/* ------------------------------------------------------------------ */
/* REVISION 2 — the `HM-008` band-family waiver                        */
/* ------------------------------------------------------------------ */

/**
 * `PA-W11-VER-01` **Revision 2**: a scoped, versioned waiver of the 8/8 band-family floor for `E-06`.
 *
 * ## Why a new revision and not an edit
 *
 * Revision 1 (`verification-gate.json`, digest `ee15b76e...`) is immutable. Its digest is a function of its
 * own body, it is asserted against a fresh build in the regression tests, and historical gate runs cite it.
 * Rewriting it in place would silently invalidate every prior audit. So Revision 2 is published as a
 * **separate artifact with its own digest** that *cites* the Revision-1 digest as its parent. Revision 1 stays
 * byte-identical; the waiver is additive.
 *
 * ## Why the waiver is needed
 *
 * `HM-008` (`gopMargin`) is 0 of 12. No archived Indian listed hotel filing prints a numeric USALI gross
 * operating profit: the only string matches are IHCL contingent-rent lease boilerplate (no amount) and one
 * qualitative, single-property EIH anecdote (FY2025-26 p.21, no figure). `gopMargin` is *undisclosed*, not
 * *inapplicable* — so it stays `MISSING`, and the 8/8 floor is unreachable from admissible sources.
 *
 * ## What the waiver does NOT do
 *
 * - It does **not** populate `gopMargin`, substitute a proxy, or permit an estimate. `HM-008` must remain
 *   `MISSING` with provenance for the waiver to apply at all.
 * - It does **not** relax any other floor: 12 observations, 2 fiscal years, 2 business models, `>= 1` genuine
 *   `NOT_APPLICABLE`, zero estimates, `>= 20 %` audit sample and exactly 100 % agreement all still hold.
 * - It does **not** enter the gate. `verification-state.json` is untouched.
 * - It applies **only** when `HM-008` is the SOLE unpopulated family. A second gap re-fails the floor.
 */
export const GATE_REVISION_2 = 2;
/** The gate revision the Revision-2 waiver was ratified against. Immutable: the waiver never re-parents. */
export const WAIVER_PARENT_REVISION = 1;
export const GATE_REVISION_2_ARTIFACT = `${ARTIFACTS_W11DE}/verification-gate-rev2-waiver.json`;

/** The Revision-1 specification digest exactly as published, before the digest scope was narrowed. */
export const ARCHIVED_REVISION_1_DIGEST = 'ee15b76ee5fe23a5556ce60e9c8e005552032476df79cf0c347036d26a287908';

/** The single band family Revision 2 may waive, and only for this engine. */
export const REVISION_2_WAIVED_FAMILY = 'HM-008-gop';

/** The only engine the Revision-2 waiver covers. */
export const REVISION_2_WAIVED_ENGINE = 'sector.hospitality';

export interface Revision2Waiver {
  readonly gateId: string;
  readonly revision: number;
  readonly supersedes: {
    readonly revision: number;
    readonly digest: string;
    readonly relationship: string;
  };
  /** The immutable Revision-1 artifact as it was published before the digest scope was narrowed. */
  readonly lineage: {
    readonly archivedArtifact: string;
    readonly archivedDigest: string;
    readonly note: string;
  };
  readonly scope: {
    readonly engineId: string;
    readonly waivedBandFamily: string;
    readonly exemptsFloor: string;
    readonly permittedFamilies: number;
    readonly appliesOnlyWhen: readonly string[];
    readonly prohibited: readonly string[];
  };
  readonly retainedFloors: ObservationFloor;
  readonly empiricalBasis: readonly string[];
  readonly ratification: {
    readonly status: 'RATIFIED' | 'PROPOSED';
    readonly ratifier: string;
    readonly ratifiedAt: string;
    readonly instrument: string;
  };
  readonly boundary: string;
}

const HOSPITALITY_FLOOR = (): ObservationFloor =>
  OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.hospitality')!;

export function buildRevision2Waiver(parentDigest: string): Revision2Waiver {
  return {
    gateId: GATE_ID,
    revision: GATE_REVISION_2,
    supersedes: {
      /* The waiver's parent of record is Revision 1 of the gate — the revision it was ratified
       * against. It is NOT `GATE_REVISION`, which is now 3: a ratified historical instrument does
       * not re-parent itself onto a revision published after it was signed. */
      revision: WAIVER_PARENT_REVISION,
      digest: parentDigest,
      relationship:
        'Additive supersession for ONE criterion only. The Revision-1 specification is unchanged — all sixteen specification fields are canonically identical (verified). What changed in the same publication is the HASHING SCOPE: the live-evaluation fields (entryStatus, engines, gateOutcome, counts, certified) are no longer hashed, because they are computed from verification-state.json and therefore move when a dataset is frozen. A specification whose digest depends on the state it judges cannot coexist with entering the gate. Revision 1 as published remains archived and reproducible at its original digest.',
    },
    lineage: {
      archivedArtifact: `${ARTIFACTS_W11DE}/verification-gate-rev1-ee15b76e.json`,
      archivedDigest: ARCHIVED_REVISION_1_DIGEST,
      note: 'The Revision-1 artifact exactly as published, archived so ee15b76e... stays reproducible from bytes in Git even though the live gate specification is now issued under a narrowed digest scope.',
    },
    scope: {
      engineId: 'sector.hospitality',
      waivedBandFamily: REVISION_2_WAIVED_FAMILY,
      exemptsFloor: 'minimumBandFamiliesExercised (8 -> 7)',
      permittedFamilies: 7,
      appliesOnlyWhen: [
        'HM-008 (gopMargin) is the SOLE unpopulated band family; any second gap re-fails the 8/8 floor.',
        'HM-008 is recorded MISSING with source-scan provenance; it is never fabricated, proxied or estimated.',
        'No archived filing in the observation set prints a numeric GOP or gopMargin.',
        'At least one observation reports a genuine NOT_APPLICABLE (genuine === true) with a recorded basis.',
      ],
      prohibited: [
        'Populating gopMargin from a proxy, an estimate, an interpolation or a filled-forward value.',
        'Applying the waiver to any other band family, engine or sector.',
        'Citing the waiver as evidence that gopMargin was reported.',
        'Entering E-06 without a frozen dataset digest.',
      ],
    },
    retainedFloors: HOSPITALITY_FLOOR(),
    empiricalBasis: [
      'All 12 sealed observations: gopMargin MISSING / NOT_REPORTED. 0 of 12 populated.',
      'IHCL FY2024-25 p.129/p.171 and FY2025-26 p.209/p.295: "gross operating profits" appears only in contingent-rent lease accounting policy, with no amount.',
      'EIH FY2025-26 p.21: "a nearly threefold increase in Gross Operating Profit (GOP)" — qualitative, single property, no figure and no series.',
      'EIH FY2023-24/FY2024-25, Lemon Tree x3, Royal Orchid x2, Chalet FY2024-25: zero occurrences of the string.',
      'gopMargin is undisclosed, not inapplicable: it is a standard hotel operating metric, defined for every issuer in the set. It therefore stays MISSING and is never NOT_APPLICABLE.',
    ],
    ratification: {
      status: 'RATIFIED',
      ratifier: 'Principal / Program Authority (Ramki) — W11-EV E-06 scope decision, 2026-12-12',
      ratifiedAt: '2026-12-12',
      instrument: 'Governance Specification — Revision-2 Gate Waiver for HM-008 (gopMargin) in Sector E-06 (Hospitality)',
    },
    boundary:
      'Specification only. Creates no observation, freezes no dataset, enters no gate. verification-state.json is untouched and E-06 remains NOT ENTERED.',
  };
}

/**
 * Evaluate `E-06` under Revision 2.
 *
 * Revision-1 shortfalls are computed first and returned unchanged, so this never becomes a second opinion on
 * the gate. The ONLY adjustment is the band-family shortfall, and only when the waiver's own conditions hold.
 * Everything else — count, digest, evidence path, fiscal years, models, genuine NA, estimates, audit — is
 * decided by `e06Shortfalls` exactly as before.
 */
export function e06Revision2(
  floor: ObservationFloor | undefined,
  observations: any,
  parentDigest: string,
): { shortfalls: string[]; waived: boolean; waiverProblems: string[] } {
  const waiverProblems: string[] = [];
  const base = e06Shortfalls('sector.hospitality', floor, observations);

  /* The waiver may only remove the band-family shortfall, and only when HM-008 is the sole gap. */
  const families = typeof observations?.bandFamiliesExercised === 'number' ? observations.bandFamiliesExercised : 0;
  const missingFamilies: string[] = Array.isArray(observations?.missingBandFamilies) ? observations.missingBandFamilies : [];
  const soleGapIsHm008 =
    missingFamilies.length === 1 &&
    missingFamilies[0] === REVISION_2_WAIVED_FAMILY &&
    families === 7;

  if (!soleGapIsHm008) {
    waiverProblems.push(
      `waiver not applicable: band families ${families}, missing [${missingFamilies.join(', ') || 'none declared'}]; Revision 2 permits 7/8 only when ${REVISION_2_WAIVED_FAMILY} is the sole unpopulated family`,
    );
  }

  if (typeof parentDigest !== 'string' || !/^[0-9a-f]{64}$/.test(parentDigest)) {
    waiverProblems.push('waiver not applicable: no Revision-1 parent digest supplied');
  }

  /* gopMargin must still be MISSING on every record — the waiver is permission to be silent, not to guess. */
  const missingObs: any[] = Array.isArray(observations?.missingObservations) ? observations.missingObservations : [];
  const gopMissing = missingObs.filter((entry) => entry?.field === 'gopMargin').length;
  if (gopMissing < 1) {
    waiverProblems.push('waiver not applicable: gopMargin is not recorded MISSING anywhere, so the waiver has no subject');
  }
  const gopPopulated = Number(observations?.gopMarginObservedCount ?? 0);
  if (gopPopulated > 0) {
    waiverProblems.push(`waiver forbidden: ${gopPopulated} observation(s) populate gopMargin; the waiver cannot coexist with a reported value`);
  }

  const waived = soleGapIsHm008 && waiverProblems.length === 0;
  /* Filter ONLY the band-family shortfall. Every other Revision-1 problem is carried through untouched. */
  const shortfalls = waived
    ? base.filter((problem) => !/band families exercised; floor/.test(problem))
    : base;
  return { shortfalls, waived, waiverProblems };
}

/**
 * Emit the `notApplicableObservations[]` array the gate reads from a sealed record's own `decisions[]`.
 *
 * ## Why this exists
 *
 * `e06Shortfalls` (criterion 5) reads `observations.notApplicableObservations` and counts entries where
 * `genuine === true` and `reason` is a non-empty string. No observation artifact emitted that array, so the
 * gate could only ever see `[]` and fail closed with "no observation reports a genuine NOT_APPLICABLE".
 *
 * The deeper problem was that `outputs.notApplicable` is derived purely from `null` pillar scores
 * (`engineMapping.ts`), so `MISSING` and a genuine `NOT_APPLICABLE` render IDENTICALLY in every artifact.
 * The two states the determination rests on were indistinguishable in the evidence.
 *
 * This function reads the sealed record's `decisions[]` — where `presence` and `reason` are actually
 * recorded — and emits only the genuine cases. `MISSING` is never promoted: it is counted separately in
 * `missing`, so a reader can see both totals and neither can be mistaken for the other.
 *
 * Fail-closed: `genuine` is true only for an explicit `presence === 'NOT_APPLICABLE'` carrying a
 * non-empty note. Anything else is `false`, and the gate ignores it.
 */
export interface NotApplicableEmission {
  readonly genuine: boolean;
  readonly field: string;
  readonly reason: string;
  readonly note: string;
}

export function emitNotApplicableObservations(
  decisions: readonly { readonly field: string; readonly presence: string; readonly reason?: string | null; readonly note?: string }[],
): {
  readonly notApplicableObservations: readonly NotApplicableEmission[];
  readonly missingObservations: readonly { readonly field: string; readonly reason: string }[];
} {
  const notApplicableObservations: NotApplicableEmission[] = [];
  const missingObservations: { readonly field: string; readonly reason: string }[] = [];
  for (const decision of decisions) {
    if (decision.presence === 'NOT_APPLICABLE') {
      const note = typeof decision.note === 'string' ? decision.note : '';
      const reason = typeof decision.reason === 'string' && decision.reason.length > 0
        ? decision.reason
        : 'SECTOR_METHOD_NOT_APPLICABLE';
      /* `genuine` requires an explicit structural basis, not merely the presence string. An NA with no
       * recorded note is treated as NOT genuine, so an unexplained NA cannot discharge the gate. */
      notApplicableObservations.push({ genuine: note.length > 0, field: decision.field, reason, note });
      continue;
    }
    if (decision.presence === 'MISSING') {
      missingObservations.push({
        field: decision.field,
        reason: typeof decision.reason === 'string' ? decision.reason : 'UNKNOWN',
      });
    }
  }
  return { notApplicableObservations, missingObservations };
}

/**
 * `E-06` shortfalls for one engine, as human-readable problems. An empty array means satisfied.
 *
 * Before `PA-W11-VER-02` this criterion enforced only `count >= floor` and a non-empty `datasetDigest`.
 * Six requirements were declared in `OBSERVATION_FLOORS`, `OBSERVATION_RULES` and §5.2/§5.3 and read by
 * nothing: band-family coverage, fiscal-year coverage, business-model diversity, genuine-NA evidence, the
 * zero-estimates rule and the audit sample/agreement pair. A set of twelve records covering one family,
 * carrying estimates and no audit, passed the gate. That is a declared gate rather than an enforced one.
 *
 * Every check here makes `E-06` harder to satisfy; none relaxes a threshold. The observation floor itself
 * is unchanged at 12 governed issuer-period observations, and no distinct-issuer minimum is introduced
 * because none is established by the evidence.
 */
/* ----------------------------------------------------------------------------------------------------
 * Sector-specific rule executors
 *
 * One executor per rule id. The signature returns `null` when the rule is satisfied and a problem
 * sentence when it is not — never a boolean, so a failure always says what was short.
 *
 * WHICH RULES READ `observations`. These read the frozen observation *summary* block carried in
 * `verification-state.json` for the engine: `businessModels`, `notApplicableObservations`, `segments`,
 * and the path-coverage arrays. They cannot inspect a sealed record; they read what the freeze wrote
 * about the set. A rule whose supporting array is absent is a FAILURE, not a pass: an engine that has
 * not recorded the evidence has not demonstrated the rule.
 * -------------------------------------------------------------------------------------------------- */
export type SectorRuleExecutor = (
  observations: any,
  arr: (value: unknown) => any[],
) => string | null;

const sectorRules: Record<SectorSpecificRuleId, SectorRuleExecutor> = {
  'business-model-diversity': (observations, arr) => {
    const models = arr(observations?.businessModels).filter(
      (model: unknown) => typeof model === 'string' && model.length > 0,
    );
    const distinct = new Set(models).size;
    /* Wording preserved from the pre-existing guard: published artefacts and tests quote it verbatim. */
    return distinct < 2 ? `${distinct} business model represented; floor 2` : null;
  },

  'genuine-not-applicable': (observations, arr) => {
    /* A missing-evidence record is NOT a NA record; that distinction is the point of `genuine`. */
    const genuine = arr(observations?.notApplicableObservations).filter(
      (record: any) => record?.genuine === true && typeof record?.reason === 'string' && record.reason.length > 0,
    );
    return genuine.length < 1
      ? 'no observation reports a genuine NOT_APPLICABLE for a legitimately absent input'
      : null;
  },

  'consumer-segment-coverage': (observations, arr) => {
    /* "At least four of the six segments represented." The denominator is declared, not inferred: the
     * consumer engine scores six segments. A missing `segments` array is a failure — an absent record of
     * coverage is not coverage. */
    const segments = arr(observations?.segments).filter(
      (segment: unknown) => typeof segment === 'string' && segment.length > 0,
    );
    const distinct = new Set(segments).size;
    return distinct < 4 ? `${distinct} of 6 segments represented; floor 4` : null;
  },

  'consumer-margin-resilience-path': (observations, arr) => {
    /* "At least one observation must exercise the MARGIN_RESILIENCE_INDEX derivation end to end."
     * End-to-end means the derivation actually ran on a sealed record, which the freeze records by name. */
    const exercised = arr(observations?.derivationsExercised).filter(
      (entry: unknown) => typeof entry === 'string' && entry.toUpperCase() === 'MARGIN_RESILIENCE_INDEX',
    );
    return exercised.length < 1
      ? 'no observation exercises the MARGIN_RESILIENCE_INDEX derivation end to end'
      : null;
  },

  'healthcare-clinical-standings': (observations, arr) => {
    /* "At least two distinct clinical standings genuinely observed (not inferred from a default)."
     * `clinicalStandings` must record the observed value per standing; `inferred: true` does not count. */
    const observed = arr(observations?.clinicalStandings).filter(
      (entry: any) =>
        typeof entry?.standing === 'string' &&
        entry.standing.length > 0 &&
        entry.genuine === true &&
        entry.inferred !== true,
    );
    const distinct = new Set(observed.map((entry: any) => entry.standing)).size;
    return distinct < 2 ? `${distinct} distinct clinical standing(s) genuinely observed; floor 2` : null;
  },

  'healthcare-path-coverage': (observations) => {
    /* "At least one observation must exercise the HC-007 path and one the HC-012 NA path." Two separate
     * counts, reported separately, because a set can satisfy one and miss the other. */
    const hc007 = Number(observations?.hc007PathObservations ?? 0);
    const hc012 = Number(observations?.hc012NaPathObservations ?? 0);
    const missing: string[] = [];
    if (!(hc007 >= 1)) missing.push(`HC-007 path exercised by ${hc007} observation(s); floor 1`);
    if (!(hc012 >= 1)) missing.push(`HC-012 NA path exercised by ${hc012} observation(s); floor 1`);
    return missing.length === 0 ? null : missing.join('; ');
  },

  /* Phase 0 (Gate Revision 7): Wave-3 coverage rules. Each reads the frozen set's own
   * segment/sub-segment attestation (`segmentsExercised` / `subSegmentsExercised` — issuer-level
   * strings the freeze records by name) and fails closed on absence, exactly like the consumer
   * and healthcare executors above. */
  'insurance-line-coverage': (observations, arr) => {
    /* Life vs non-life is the industry's own structural split (IRDAI L-22/NL-30 is also the
     * IM-007 basis): a life-only or general-only set exercises disjoint input paths (IM-003/004
     * APE/VNB exist only for life), so both must be genuinely represented. `non-life` contains
     * `life`, so it is matched first and excluded from the life count. */
    const entries = arr(observations?.subSegmentsExercised)
      .filter((entry: unknown) => typeof entry === 'string')
      .map((entry: string) => entry.toLowerCase());
    const hasLife = entries.some((entry: string) => entry.includes('life') && !entry.includes('non-life') && !entry.includes('nonlife'));
    const hasNonLife = entries.some(
      (entry: string) => entry.includes('non-life') || entry.includes('nonlife') || entry.includes('general'),
    );
    return hasLife && hasNonLife
      ? null
      : `insurance line coverage incomplete (life represented: ${hasLife}, non-life represented: ${hasNonLife}); both required`;
  },

  'utilities-segment-coverage': (observations, arr) => {
    const distinct = new Set(
      arr(observations?.segmentsExercised).filter((entry: unknown) => typeof entry === 'string' && entry.length > 0),
    ).size;
    return distinct < 2 ? `${distinct} distinct segment(s) represented; floor 2` : null;
  },

  'capital-markets-subsegment-coverage': (observations, arr) => {
    const distinct = new Set(
      arr(observations?.subSegmentsExercised).filter((entry: unknown) => typeof entry === 'string' && entry.length > 0),
    ).size;
    return distinct < 2 ? `${distinct} distinct sub-segment(s) represented; floor 2` : null;
  },

  'materials-subsegment-coverage': (observations, arr) => {
    /* Each subsegment has its own MM-002/MM-008 ladder, and `diversified` is the only one that takes
     * the governed NOT_APPLICABLE path, so it must be among the three. Only the four names the engine
     * accepts are counted. */
    const known = new Set(['steel', 'cement', 'aluminium', 'diversified']);
    const represented = new Set(
      arr(observations?.subSegmentsExercised)
        .filter((entry: unknown) => typeof entry === 'string')
        .map((entry: string) => entry.toLowerCase())
        .filter((entry: string) => known.has(entry)),
    );
    return represented.size >= 3 && represented.has('diversified')
      ? null
      : `materials subsegment coverage incomplete (${represented.size} represented, diversified: ${represented.has('diversified')}); floor 3 including diversified`;
  },

  'auto-oem-only-first-freeze': (observations, arr) => {
    /* Fails closed: an absent attestation, a `supplier` entry or an unrecognised name all fail, so a
     * supplier cannot enter a set whose verification is limited to carmakers. */
    const segments = arr(observations?.subSegmentsExercised).map((entry: unknown) =>
      typeof entry === 'string' ? entry.toLowerCase() : String(entry),
    );
    if (segments.length === 0) return 'auto first freeze: no segment recorded; `oem` required';
    const other = [...new Set(segments.filter((segment) => segment !== 'oem'))];
    return other.length === 0 ? null : `auto first freeze is carmakers only: ${other.join(', ')} not admitted`;
  },

  'technology-it-services-only-first-freeze': (observations, arr) => {
    /* Fails closed: no recorded subsegment is a failure too. */
    const recorded = arr(observations?.subSegmentsExercised);
    if (recorded.length === 0) return 'technology first freeze: no subsegment recorded; `it-services` required';
    const other = recorded.filter((entry: unknown) => entry !== 'it-services');
    return other.length === 0 ? null : `technology first freeze is IT services only: ${other.join(', ')} not admitted`;
  },

  'telecom-zero-na-guard': (observations, arr) => {
    /* Fails closed: the zero-NA guard refuses every NOT_APPLICABLE declaration at scoring, so a set
     * recording any TL- NA declaration cannot have been scored. Absence of the attestation fails. */
    const declared = arr(observations?.notApplicableFieldsDeclared).filter(
      (entry: unknown) => typeof entry === 'string' && /^TL-/.test(entry),
    );
    if (!('notApplicableFieldsDeclared' in (observations ?? {})))
      return 'telecom zero-NA guard: no NOT_APPLICABLE attestation recorded; none may be declared';
    return declared.length === 0
      ? null
      : `telecom zero-NA guard: ${declared.join(', ')} declared NOT_APPLICABLE, but the engine refuses every declaration`;
  },

  'telecom-tl-005-51a-ladder': (observations, arr) => {
    /* The set must exercise the TL-005 51-A ladder on both sides of the 5.5x leverageAlert. */
    const values = arr(observations?.tl005ValuesExercised)
      .filter((entry: unknown) => typeof entry === 'number' && Number.isFinite(entry));
    const below = values.some((value: number) => value < 5.5);
    const above = values.some((value: number) => value >= 5.5);
    if (values.length === 0) return 'telecom TL-005 51-A ladder: no TL-005 values recorded';
    return below && above
      ? null
      : `telecom TL-005 51-A ladder: set must span both sides of the 5.5x alert (below: ${below}, at/above: ${above})`;
  },


  'industrials-subsegment-coverage': (observations, arr) => {
    /* Only the six names of the closed subsegment enum are counted (the engine refuses any other
     * selector fail-closed), and `transportation` must be among them: it is the sole subsegment
     * with a lawful NOT_APPLICABLE path (backlog, PA-B4-NA-04). */
    const known = new Set(['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified', 'transportation']);
    const represented = new Set(
      arr(observations?.subSegmentsExercised)
        .filter((entry: unknown) => typeof entry === 'string')
        .map((entry: string) => entry.toLowerCase())
        .filter((entry: string) => known.has(entry)),
    );
    return represented.size >= 2 && represented.has('transportation')
      ? null
      : `industrials subsegment coverage incomplete (${represented.size} represented, transportation: ${represented.has('transportation')}); floor 2 including transportation`;
  },

};

export const SECTOR_SPECIFIC_EXECUTORS: Readonly<Record<SectorSpecificRuleId, SectorRuleExecutor>> = sectorRules;

/**
 * Fails closed: every declared rule id must have an executor. Called at module load so an unimplemented
 * rule cannot reach a gate evaluation at all. The defect this prevents was real — consumer and healthcare
 * declared four rules between them and executed none.
 */
export function assertSectorSpecificRulesImplemented(
  floors: readonly ObservationFloor[] = OBSERVATION_FLOORS,
  executors: Readonly<Record<string, SectorRuleExecutor>> = SECTOR_SPECIFIC_EXECUTORS,
): void {
  const missing: string[] = [];
  for (const floor of floors) {
    for (const rule of floor.sectorSpecific) {
      if (typeof executors[rule.id] !== 'function') missing.push(`${floor.engineId}:${String(rule.id)}`);
    }
  }
  if (missing.length > 0) {
    throw new Error(`sector-specific rule(s) declared with no executor: ${missing.join(', ')}`);
  }
}

assertSectorSpecificRulesImplemented();

/**
 * Band families an engine's frozen set need not exercise, by ruling. A set must declare exactly the
 * families listed for its engine and be sealed by the expiry; it then needs, and may claim, only the others.
 * Industrials: aftermarket share (`GOV-WAIVER-03`, 2026-12-24), which no filing read prints. Materials: reserve life (`OD-4`), which no filing read prints. Technology: debt/EBITDA and capex intensity, which
 * are scored but fall in one band for all twelve company-years.
 */
export const BAND_FAMILY_WAIVERS: Readonly<Record<string, { readonly families: readonly string[]; readonly expiresOn: string }>> = {
  'sector.industrials': { families: ['IM-008'], expiresOn: '2027-12-24' },
  'sector.materials': { families: ['MM-006'], expiresOn: '2027-12-23' },
  'sector.technology': { families: ['TM-003', 'TM-011'], expiresOn: '2027-12-23' },
};

export function e06Shortfalls(
  engineId: string,
  floor: ObservationFloor | undefined,
  observations: any,
): string[] {
  const problems: string[] = [];
  if (floor === undefined) return [`${engineId}: no floor is declared for this engine`];

  const num = (value: unknown, fallback = 0): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const arr = (value: unknown): any[] => (Array.isArray(value) ? value : []);

  const count = num(observations?.realIssuerObservations);
  const digest = observations?.datasetDigest;
  const families = num(observations?.bandFamiliesExercised);
  const fiscalYears = num(observations?.fiscalYears);
  const estimated = num(observations?.estimatedObservations);
  const auditSample = num(observations?.auditSamplePercent);
  const auditAgreement = num(observations?.auditAgreementPercent);

  /* 1. The floor itself, and the freeze that makes it auditable. */
  if (count < floor.minimumRealIssuerObservations) {
    problems.push(`${count} real observations; floor ${floor.minimumRealIssuerObservations}`);
  }
  if (!(typeof digest === 'string' && digest.length > 0)) {
    problems.push('no dataset digest: the set is not frozen');
  }
  if (count > 0 && !(typeof observations?.evidencePath === 'string' && observations.evidencePath.length > 0)) {
    problems.push('observations claimed with no archived path');
  }

  /* 2. Band-family coverage. Cannot exceed the families the engine declares, less a waived one. */
  const waived = arr(observations?.waivedBandFamilies);
  const sealedAt = typeof observations?.sealedAt === 'string' ? observations.sealedAt : '';
  const waiver = BAND_FAMILY_WAIVERS[engineId];
  const waiverApplies =
    waiver !== undefined &&
    waived.length === waiver.families.length &&
    waiver.families.every((family) => waived.includes(family)) &&
    /^\d{4}-\d{2}-\d{2}$/.test(sealedAt) &&
    sealedAt <= waiver.expiresOn;
  if (waived.length > 0 && !waiverApplies) {
    problems.push(
      waiver === undefined
        ? `band-family waiver not applicable: none is granted to ${engineId}`
        : `band-family waiver not applicable: only ${waiver.families.join(' and ')} of ${engineId}, in a set sealed by ${waiver.expiresOn}`,
    );
  }
  const requiredFamilies = floor.minimumBandFamiliesExercised - (waiverApplies ? waiver.families.length : 0);
  if (families < requiredFamilies) {
    problems.push(`${families} band families exercised; floor ${requiredFamilies}`);
  }
  if (families > requiredFamilies) {
    problems.push(`${families} band families claimed but ${engineId} declares ${requiredFamilies}`);
  }

  /* 3. Fiscal-year coverage. */
  if (fiscalYears < floor.minimumFiscalYears) {
    problems.push(`${fiscalYears} fiscal years; floor ${floor.minimumFiscalYears}`);
  }

  /* 4. Sector-specific rules. Every declared rule is evaluated by its named executor; a rule with no
   *    executor fails closed (assertSectorSpecificRulesImplemented throws at load, so this is belt and
   *    braces). Previously only two prose patterns were guessed at, which is why consumer and healthcare
   *    could pass without their own rules being checked at all. */
  for (const rule of floor.sectorSpecific) {
    const executor = SECTOR_SPECIFIC_EXECUTORS[rule.id];
    if (executor === undefined) {
      problems.push(`sector-specific rule '${rule.id}' has no executor — the gate cannot certify it`);
      continue;
    }
    const problem = executor(observations, arr);
    if (problem !== null) problems.push(problem);
  }

  /* 6. Zero estimated observations — §5.1 voids the WHOLE set, not just the record. */
  if (estimated > 0) {
    problems.push(`${estimated} estimated observations counted toward the floor; §5.1 voids the set`);
  }

  /* 7. Audit: at least the minimum sample, re-derived at 100 % agreement. */
  if (auditSample < MINIMUM_AUDIT_SAMPLE_PERCENT) {
    problems.push(`audit sample ${auditSample}% is below the required ${MINIMUM_AUDIT_SAMPLE_PERCENT}%`);
  }
  if (auditAgreement !== 100) {
    problems.push(`audit agreement ${auditAgreement}% is not the required 100%`);
  }

  return problems;
}

export function buildVerificationGate() {
  const acceptance = buildAcceptanceEvidence();
  /* W11-EQ: the gate binds to the live pin-manifest generation, now Revision 9 (24 paths). The manifest's
   * digest and path count are part of the gate's own digest, so a supersession necessarily reissues it — and
   * here, unlike Revisions 7 and 8, three paths are genuinely added (21 -> 24), so the count moves too. */
  const manifest = buildPinManifestCurrentV25();
  const ladder = buildScoreLadder();
  const engines = acceptance.engines.map((engine) => engine.engineId);

  const entry = evaluateEntryCriteria(engines);
  const commonEntry = entry.filter((status) => status.scope === 'common');

  const engineStates = engines.map((engineId) => {
    const relevant = [
      ...commonEntry,
      ...entry.filter((status) => status.scope === 'engine' && status.engineId === engineId),
    ];
    const satisfied = relevant.filter((status) => status.satisfied).length;
    const blockers = relevant.filter((status) => !status.satisfied).map((status) => status.id);
    const entered = blockers.length === 0;
    return {
      engineId,
      entryCriteriaSatisfied: `${satisfied} / ${relevant.length}`,
      satisfied: relevant.filter((status) => status.satisfied).map((status) => status.id),
      blocking: blockers,
      entered,
      outcome: entered ? 'ENTERED — ADJUDICATION PENDING' : 'NOT ENTERED',
      exitCriteria: EXIT_CRITERIA.map((criterion) => ({
        id: criterion.id,
        status: entered ? 'NOT ADJUDICATED' : 'NOT REACHED',
        adjudicatedBy: null as string | null,
      })),
      registryEligible: false,
      routingEligible: false,
      certified: false,
    };
  });

  const anyEntered = engineStates.some((state) => state.entered);
  const gateOutcome = anyEntered ? 'IN PROGRESS' : 'NOT PASSED — GATE NOT ENTERED';

  const coverage = new Set(EXIT_CRITERIA.flatMap((criterion) => criterion.covers));
  const acceptanceIds = acceptance.engines[0].criteria.map((criterion) => criterion.id);
  const uncovered = acceptanceIds.filter((id) => !coverage.has(id));

  const body = {
    gateId: GATE_ID,
    revision: GATE_REVISION,
    date: GATE_DATE,
    workItem: 'W11-DE' as const,
    classification:
      'VERIFICATION GATE — SPECIFICATION ONLY. The gate is authored and published; it has not been entered. Nothing is certified, registered, qualified or released.',
    document: GATE_FILE,
    /* Revision 21 supersedes the archived Revision 20 specification. Both fields are read from the
     * archived artifact rather than typed, so the chain is checkable rather than asserted. */
    supersedes: {
      revision: 20,
      digest: archivedRevision20Gate().digest,
      artifact: REVISION_20_GATE_ARTIFACT,
      note: 'Revision 13 (2d613483…, archived) superseded Revision 12 (257e8a11…, archived), which superseded Revision 11 (848b416c…, archived), which superseded Revision 10 (4db369a9…, archived), which superseded Revision 9 (12ef09b0…, archived), which superseded Revision 8 (915c2eee…, archived), which superseded Revision 7 (41fad3cf…, archived), which superseded Revision 6 (168a741b…, archived), which superseded Revision 5 (e826bf06…, archived), which superseded Revision 4 (cc895e26…, archived), which superseded Revision 3 (5d151a22…, archived), which superseded Revision 1 (1c4d3be5…, archived). Revision 11 (2026-12-22) admits the fourth Wave-3 E-06 entry: sector.utilities entered with 12 sealed real-issuer observations (incl. FY23 comparatives from custodied FY24 books) under the PA-governed NOT_APPLICABLE shapes R1-R4 (engine guard extension, Manifest Revision 16), with UT-R1 BOUNDED 4.6 by enumeration (corpus-grid maximum; 9-shape probe-grid 3.7 recorded in the dataset) and new residuals UT-R2 BOUNDED 7.7 / UT-R3 BOUNDED 4.5 / UT-R4 BOUNDED 8.3 / UT-R5 BOUNDED 3.3 (corpus-grid maximum; probe-grid 3.1 recorded) filed bound-only (combined all-NA 21.5 carried). The basis moves to Acceptance Revision 12 / Manifest Revision 16; the score ladder (Revision 10) is unchanged. All seven engines are entered; nothing is certified. All other Revision 10 semantics are carried forward unchanged. Revision 12 (2026-12-22) enrols sector.materials (G-3.Materials v3.0.0) as the eighth engine, admission only and NOT ENTERED: MM-007 is removed and a NOT_APPLICABLE MM-002 is limited to diversified under PA-W11-SCORE-08 (Manifest Revision 17); its floor is 12 observations, 2 fiscal years and 7 band families with subsegment coverage and a genuine NOT_APPLICABLE, and it declares no residual. The basis moves to Acceptance Revision 13 / Manifest Revision 17 / score ladder Revision 11. Seven engines remain entered; materials is unentered. All other Revision 11 semantics are carried forward unchanged. Revision 13 (2026-12-23) applies plan decision D4: V-12 gains a sector.materials form under which every v1.0.0 to v3.0.0 composite increase must be reconstructed per observation from the ratified changes. No basis artifact, entry criterion, floor, observation rule, residual, role or other exit criterion changes. All other Revision 12 semantics are carried forward unchanged. Revision 14 (2026-12-23) enrols sector.auto (G-3.Auto v3.0.0) as the ninth engine, admission only and NOT ENTERED: AU-007 is not read, the segment is required, and a supplier omits valuation, under PA-W11-SCORE-09 (Manifest Revision 18); its floor is 12 observations, 2 fiscal years and 7 band families, carmakers (oem) only for the first freeze because no supplier with complete primary-filing data was found, and it declares no residual; the supplier path stays unverified. V-12 gains a sector.auto clause that applies the test per field, and V-04 gains one limiting it to carmakers for this freeze. The Revision 13 sector.materials form of V-12 is carried unchanged. The basis moves to Acceptance Revision 14 / Manifest Revision 18 / score ladder Revision 12. Seven engines remain entered; materials and auto are unentered. All other Revision 13 semantics are carried forward unchanged. Revision 15 (2026-12-23) enrols sector.telecom (Telecom v3.0.0 local build) as the tenth engine, admission only and NOT ENTERED: TL-002 is banded in millions, TL-006 is DERIVED on TELECOM_FCF_YIELD_MCAP_PCT with scores 40/60/75/90, TL-007 is removed (quality 100% TL-001, valuation 100% TL-008), and TL-005 carries the 51-A ladder verbatim from v2.0.0, under the user decision — defaults approved 2026-12-23 (Manifest Revision 19). The basis moves to Acceptance Revision 15 / Manifest Revision 19 / score ladder Revision 13. Seven engines remain entered; materials, auto and telecom are unentered. All other Revision 14 semantics are carried forward unchanged. Revision 16 (2026-12-23) enters sector.telecom E-06: 13 frozen real-issuer observations (BHARTIARTL FY22-FY26, IDEA FY23-FY26, TATACOMM FY23-FY26) under dataset 96493662... — 6 scored, 7 refused fail-closed on MISSING inputs, zero NOT_APPLICABLE, TL-005 spanning both sides of the 5.5x alert. V-04 gains a sector.telecom zero-NA form and V-12 gains a sector.telecom form (v1.0.0 TL-002 has no declared scale, so no v1 pair is claimed for it; TL-005/TL-006 deltas are attributed to the ratified ladders). The basis (Acceptance Revision 15 / Manifest Revision 19 / score ladder Revision 13) is unchanged. Eight engines are entered; materials and auto remain unentered. All other Revision 15 semantics are carried forward unchanged. Revision 17 (2026-12-23) admits both outstanding E-06 entries on the merged tree: sector.telecom (dataset 96493662..., this branch) and sector.auto (dataset 886f50b0..., entered on main under Revision 15, SS16.649). Nine engines are entered; sector.materials remains unentered. The basis (Acceptance Revision 15 / Manifest Revision 20 / score ladder Revision 13) is unchanged. All other Revision 16 semantics are carried forward unchanged. Revision 18 (2026-12-23) records one engine change under PA-W11-SCORE-08 §7 (PA ruling): sector.materials v3.0.0 now requires every input except MM-006 (reserve life), so a figure left out can no longer lift a composite; MaterialsScoreEngineV3.ts moves (Manifest Revision 22). Acceptance Revision 15 and score ladder Revision 13 are rebuilt unchanged. No criterion condition, floor, residual or observation changes; only the evidence paths move to the Revision 18 directory. All ten engines are entered. All other Revision 17 semantics are carried forward unchanged. Revision 19 (2026-12-24) enrols sector.industrials (IES-014 v3.0.0, the Phase 2V generation clone of v2.0.0) as the eleventh engine, admission only and NOT ENTERED, by resolution of PR #902 onto the Revision 18 line: bands, weights, leverageAlerts, archetypeRisk and the verdict mapping are those of v2.0.0 verbatim (loader-enforced), the closed 6-segment enum and backlog-only NOT_APPLICABLE (transportation) and ALWAYS-required aftermarketShare/projectRiskExposure are unchanged, and IM-007 (bookToBill) stays validated but scored into no pillar, carried verbatim and flagged, under the user decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23 (Manifest Revision 23). Its floor is 12 observations, 2 fiscal years and 11 scored band families, with subsegment coverage including transportation and a genuine NOT_APPLICABLE. The basis moves to Acceptance Revision 16 / Manifest Revision 23 / score ladder Revision 14. Ten engines remain entered; industrials is unentered. All other Revision 18 semantics are carried forward unchanged. Revision 20 (2026-12-24) enters sector.industrials E-06: 12 frozen real-issuer observations (Cummins India FY23-FY26, Siemens FY23-FY26 including the unaudited 2025-09-30 stub carried REFUSED, Transport Corporation of India FY23-FY26) under dataset 68e14c5f055f6a16c78649d1ccdc0d211f3b193e537d2192384b282367dc395b — 1 scored (SIEMENS-2024-09-30, composite 67.3), 11 refused fail-closed on MISSING inputs, 4 genuine NOT_APPLICABLE (TCI IM-006 backlog), 10 of 11 declared band families exercised with IM-008 waived under GOV-WAIVER-03 to 2027-12-24 (the E-06 band-family waiver generalised to the second instrument). The basis moves to Manifest Revision 24 (membership unchanged, 35 paths); Acceptance Revision 16 and score ladder Revision 14 are unchanged. All eleven engines are entered; industrials remains PENDING_VERIFICATION in the registry pending its verification record. All other Revision 19 semantics are carried forward unchanged. Revision 21 (2026-12-24) admits sector.technology v3.0.0 (IT services only) with its frozen set of 12 company-years: Acceptance Revision 17, score ladder Revision 15 and Manifest Revision 25 (three paths added), one observation floor and one sector rule. The set waives TM-003 and TM-011 from the band-family floor to 2027-12-23. V-12 gains a sector.technology clause: a composite may rise against v1.0.0 only by the removal of the archetype multiplier. It was first cut as Revisions 19 and 20 on a branch that never reached main and is renumbered here. All twelve engines are entered. All other Revision 20 semantics are carried forward unchanged.',
    },
    basis: {
      acceptance: {
        artifact: `${ARTIFACTS_W11DE_REV21}/v3-acceptance-evidence-rev17.json`,
        digest: acceptance.digest,
        criteria: acceptance.counts.criteria,
        pass: acceptance.counts.pass,
        open: acceptance.counts.open,
        fail: acceptance.counts.fail,
      },
      ratification: {
        /* `instrument`/`ratifier`/`rulings` describe the common-instrument scope (the original
         * three); since Gate Revision 7 the operative per-engine instruments are in
         * `instrumentsByEngine`, which E-03 consumes. */
        instrument: SCORE_INSTRUMENT,
        ratifier: ladder.ratifier,
        rulings: ladder.consistency.thresholdRulings,
        laddersMatchEmitted: ladder.consistency.laddersMatchEmitted,
        instrumentsByEngine: Object.fromEntries(
          ladder.engines.map((engine) => [engine.engineId, engine.authorityInstrument]),
        ),
      },
      manifest: {
        id: manifest.manifestId,
        revision: manifest.revision,
        digest: manifest.digest,
        paths: manifest.entries.length,
      },
    },
    roles: GATE_ROLES,
    entryCriteria: ENTRY_CRITERIA,
    exitCriteria: EXIT_CRITERIA,
    acceptanceCoverage: {
      acceptanceCriteria: acceptanceIds.length,
      coveredByExitCriteria: acceptanceIds.length - uncovered.length,
      uncovered,
    },
    observationFloors: OBSERVATION_FLOORS,
    observationRules: OBSERVATION_RULES,
    residualTreatments: RESIDUAL_TREATMENTS,
    downstream: {
      sequence: ['gate (PA-W11-VER-01)', 'registry eligibility (W-R2)', 'opt-in routing (W-R5)'],
      rules: DOWNSTREAM_RULES,
      forbiddenShortcuts: FORBIDDEN_SHORTCUTS,
    },
    /* LIVE-EVALUATION FIELDS — deliberately NOT part of the specification digest.
     *
     * Everything above this line is the specification: criteria, roles, floors, residual treatments. It is
     * a function of the code and the ratified instruments only, so it pins to one digest for the life of the
     * revision.
     *
     * These fields are the gate's verdict on the CURRENT state of record. `evaluateEntryCriteria()` reads
     * `verification-state.json`, so they necessarily move when a dataset is frozen and an engine is entered.
     * Hashing them into the specification means the specification changes every time the state it is
     * supposed to judge changes — which is precisely the conflation the module docstring warns about ("a
     * gate whose criteria are rewritten to match its state is not a gate"). It also made entering E-06
     * impossible without falsifying the Revision-1 digest.
     *
     * So the digest is taken over the specification body, and the live evaluation is carried alongside it.
     * `verification-gate.json` therefore still reproduces `ee15b76e...` after E-06 is entered, and any
     * tampering with a criterion still moves the digest.
     */
    entryStatus: entry,
    engines: engineStates,
    gateOutcome,
    enginesEntered: engineStates.filter((state) => state.entered).length,
    enginesVerified: 0,
    registryEligible: engineStates.filter((state) => state.registryEligible).length,
    routingEligible: engineStates.filter((state) => state.routingEligible).length,
    certified: 0,
    digest: '',
  };

  /* The specification half of the artifact: everything except the live evaluation. Built by deletion
   * rather than destructuring, because several of those names are already bound above. */
  const specification: Record<string, unknown> = { ...body };
  for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete specification[key];

  return {
    ...body,
    digest: digestOf({ ...specification, digest: undefined }),
    /* Documentation of the scope. Deliberately NOT hashed: adding it to the body kept the digest at exactly
     * `ee15b76e...`, but only when it was also excluded, which is circular. Better to state the scope in one
     * place — this constant — than to have the artifact describe its own hashing. */
    specificationDigestScope: [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED],
  };
}

/* ------------------------------------------------------------------ */
/* The verification record a verifier fills in                         */
/* ------------------------------------------------------------------ */

export function buildVerificationRecordTemplate() {
  const body = {
    templateId: 'PA-W11-VER-01-VR',
    gateId: GATE_ID,
    gateRevision: GATE_REVISION,
    instructions:
      'One record per engine per candidate. Complete every field; an empty field is a FAIL, not a blank. The verifier signs `attestation`; the Gate Owner countersigns `outcome.approvedBy`.',
    engineId: '',
    candidate: { sha: '', acceptanceDigest: '', manifestDigest: '', ladderDigest: '', frozenBy: '', frozenAt: '' },
    verifier: { name: '', independenceAttested: false, authoredNothingUnderTest: false },
    entry: ENTRY_CRITERIA.map((criterion) => ({ id: criterion.id, satisfied: false, evidencePath: '', note: '' })),
    exit: EXIT_CRITERIA.map((criterion) => ({ id: criterion.id, status: 'NOT ADJUDICATED', evidencePath: '', finding: '' })),
    observations: {
      datasetDigest: '',
      realIssuerObservations: 0,
      fiscalYears: 0,
      bandFamiliesExercised: 0,
      rejectedObservations: [] as string[],
      auditSamplePercent: 0,
      auditAgreementPercent: 0,
    },
    limitations: [] as { id: string; subject: string; bound: number; acceptedBy: string }[],
    outcome: {
      verdict: 'NOT VERIFIED',
      rationale: '',
      approvedBy: '',
      approvedAt: '',
      registryEligible: false,
    },
    attestation: { signedBy: '', signedAt: '', statement: '' },
    digest: '',
  };
  return { ...body, digest: digestOf({ ...body, digest: undefined }) };
}
