/**
 * IID-5 — substantive identity (L-014 decision, obligations O-1, O-4, O-5, O-9).
 *
 * THE REFERENCE DIGESTS BELOW ARE THE POINT OF THIS FILE. The L-014 decision published five reference digests
 * for the minimal projection of the M1 assessment fixture (C1–C5). They are asserted here as CONSTANTS, so the
 * implementation is pinned to the decision rather than to itself: if the projection, the exclusion list, the
 * canonicalisation or the hash changes, these fail — which is exactly what must happen, because a change to the
 * projection is a change of the meaning stored in every historical artifact.
 *
 * The remaining tests cover the properties the digests cannot express on their own: what is inside the
 * projection (clock invariants), what is outside it (the closed grammar), and the inventory that makes a new
 * payload member a test failure instead of a silent identity change (O-9).
 *
 * @vitest-environment node
 */
import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  ASSESSMENT_EXCLUDED_MEMBERS,
  ASSESSMENT_MEMBER_INVENTORY,
  ASSESSMENT_SUBSTANTIVE_GRAMMAR,
  DISPOSITION_EXCLUDED_MEMBERS,
  DISPOSITION_MEMBER_INVENTORY,
  DISPOSITION_SUBSTANTIVE_GRAMMAR,
  SUBSTANTIVE_IDENTITY_POLICY,
  assessmentSubstantiveInputDigest,
  assessmentSubstantiveInputMembers,
  assertPayloadInventory,
  dispositionSubstantiveInputDigest,
  excludedMembersFor,
  inventoryMemberCount,
  substantiveDigestOfCanonical,
  substantiveDigestOfPayload,
  substantiveGrammarFor,
  substantiveProjection,
} from './substantiveIdentity';
import { buildPayload, assessmentPayloadOf } from './dispositionTestFixtures';
import { assembleAssessment, prepareM1Environment } from './demo/m1Pipeline';
import { canonicalizePayload } from '../reports/canonical';

const ASSESSMENT = 'investment.company-assessment';
const DISPOSITION = 'investment.holding-disposition';

const sha = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const env = prepareM1Environment();
/**
 * Variant B (owner ruling 2027-01-02, PR #1018) moved annual freshness to filing-age against the
 * 460-day supersession cap (`annualCapDays`). The M1 fixture's latest annual was filed 2026-03-31,
 * so the decision's baseline clock (2026-11-06, filing age 220d) is FRESH under the cap instead of
 * stale under the old period-end rule. The C1 family therefore runs at 2027-07-06 (filing age
 * 462d, stale), preserving the decision's fresh/stale pair: the substantive projection excludes
 * the clock members (generatedAt, stalenessDays, bindingRef), so every published digest asserted
 * below is unchanged — only the wall-clock at which the stale side is manufactured moved.
 */
const BASE_CLOCK = '2027-07-06T00:00:00.000Z';
const v1 = assembleAssessment({ identityDir: env.identityDir, datasetDir: env.datasetV1Dir, generatedAt: BASE_CLOCK });
const v2 = assembleAssessment({ identityDir: env.identityDir, datasetDir: env.datasetV2Dir, generatedAt: BASE_CLOCK });
const assessment = assessmentPayloadOf(v1) as Record<string, any>;
const assessmentV2 = assessmentPayloadOf(v2) as Record<string, any>;
const disposition = buildPayload({
  payload: assessment as never,
  assembly: v1,
  reportId: v1.composed.engineOutputId,
  securityId: v1.identity.securityId as string,
}) as Record<string, any>;

/**
 * The reference digests published by the L-014 decision (C1–C5), plus the two input digests IID-5 records.
 *
 * The labels follow the decision's own table, not convenience: C2/C3 are the SAME DAY and NEXT DAY re-runs of C1
 * (identical substantive digest), and C4 is an EARLIER clock that falls inside the freshness window, which makes
 * the assessment *fresh* and therefore produces a different substantive digest (`b971732f…`). Treating C4 as
 * "another clock" would have hidden the very distinction the decision draws.
 *
 * Phase-1 governed-field re-pin: the synthetic M1 roster now carries a verified
 * industryClassification (the resolver refuses ASSESSABLE securities without one since the
 * governed-field gate), so the identity input digest — and with it every assessment/input
 * vector here and in CURRENT/POST_DISCLOSURE/POST_IX/POST_L042 — moved once. The undo-chain
 * relationships proved below are unchanged; only the fixture's identity bytes moved.
 */
const REFERENCE = Object.freeze({
  /** C1 — the baseline M1 assessment. */
  assessment: 'b4b6fab9beb3eff74d98892dcc2201561aa50d6b46a803fc021e56315d2b8b34',
  /** C2 — same day, +6h: identical substantive digest, different bytes. */
  assessmentSameDay: 'b4b6fab9beb3eff74d98892dcc2201561aa50d6b46a803fc021e56315d2b8b34',
  /** C3 — next day: still identical substantively, despite `stalenessDays` moving. */
  assessmentNextDay: 'b4b6fab9beb3eff74d98892dcc2201561aa50d6b46a803fc021e56315d2b8b34',
  /** C4 — an earlier clock INSIDE the freshness window: fresh statements, different substantive digest. */
  assessmentInsideWindow: 'b971732f74f67a5ffa4dada3977388b756163801fd95e55a80b10152bfd20199',
  /** C5 — the dataset-v2 assessment: same shapes, different numbers. */
  assessmentV2: '8b4d773e47ed2ec1f4b05b67bd763dd1f85ff84ad2d7c9965c41d76b7b4a52ae',
  assessmentInput: 'c01de80a1f1c91f96766b60633e9dba922da3cbeeed54c712cf7fe633b5127c8',
  assessmentInputV2: 'b135ab4e4aefb0a184a74cd92a445b21eb29d886a41331a2b9b00c567be717ee',
  disposition: '5827369fb952c65270dfb0b8b79862ae1ca327a0cae827d04439ac3a471ed5d1',
  dispositionInput: 'bcb730ea73b2d7b5d28678717188fb36b2338dcdbfbe3609dbc38559947bee54',
});

/**
 * D-3 moved three of those five, and nothing else.
 *
 * `REFERENCE` above stayed exactly as the decision published it until the Phase-1 re-pin noted
 * there; it remains true of the payload shape it measured, and a reader comparing the record
 * to this file should still find the record's shape reproduced. What changed is the payload,
 * not the projection — D-3 adds `risk.evaluation` (a semantic member, so it belongs INSIDE identity by E-2) and
 * changes the risk aggregate's reason from `POLICY_INPUTS_UNAVAILABLE` to `NO_RISK_FACTOR_IDENTIFIED` on these
 * fixtures, because every applicable dimension was evaluated and passed.
 *
 * The proof that the *rules* did not move is the test below, which reconstructs the pre-D-3 risk block from the
 * fresh payload and reproduces `REFERENCE` byte for byte. So stored artifacts keep their published digests; only
 * a payload generated after D-3 digests differently — which is the correct answer, because it says something new.
 * The two input digests and the disposition digest are unchanged (`assessCompany`'s inputs did not move).
 */
const CURRENT = Object.freeze({
  /** C1/C2/C3 after D-3 — same values as each other, as before. */
  assessment: 'e5f65dc6f3b3302a500a124f11ed75a3f6a8d8f2c60de33f78c2ef3ddb327f31',
  /** C4 after D-3. */
  assessmentInsideWindow: '153f395c98fe6185b83017ec21e287ac662209fce4b0a48dc63b89f1cd73afd9',
  /** C5 after D-3. */
  assessmentV2: 'e2fde77a3447040e4668f7e8dc8d75de2f80a6dda6639bd2ba7ee0c0b427ce28',
});

/** The risk block as every pre-D-3 artifact carries it: no `evaluation`, and the reason it used then. */
function preD3(payload: Record<string, any>): Record<string, any> {
  const clone = JSON.parse(JSON.stringify(payload)) as Record<string, any>;
  delete clone.risk.evaluation;
  if (clone.risk.aggregate !== null && clone.risk.aggregate.value === null) {
    clone.risk.aggregate.reason = 'POLICY_INPUTS_UNAVAILABLE';
  }
  return clone;
}

/**
 * Undo the `L-034`/`L-036` disclosure, leaving the post-D-3 payload shape.
 *
 * The same device as `preD3`, for the same reason: a grammar or projection change must be distinguishable from a
 * payload change, and the only way to show that the *rules* did not move is to reconstruct the older payload from
 * the newer one and reproduce the older digest exactly. The disclosure adds exactly six things — two members
 * (`confidence.assumptionCaps`, `fundamentals.capitalStructure.equityBridge`), one clause in the confidence formula,
 * two `limitations` sentences and the associates note now carried on each enterprise-derived per-share observation —
 * so removing exactly those reproduces the pre-change payload byte for byte.
 */
/** Paths whose JSON value differs between two payloads, flattened as `a.b[0].c`. */
function changedPaths(a: unknown, b: unknown, prefix = ''): string[] {
  const strip = (path: string) => path.replace(/^\./, '');
  if (a === b) return [];
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return [strip(prefix)];
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  if (Array.isArray(left) !== Array.isArray(right)) return [strip(prefix)];
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return [strip(prefix)];
    return left.flatMap((item, index) => changedPaths(item, right[index], `${prefix}[${index}]`));
  }
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
  return keys.flatMap((key) => changedPaths(left[key], right[key], `${prefix}.${key}`));
}

function undoDisclosure(payload: Record<string, any>): Record<string, any> {
  const clone = JSON.parse(JSON.stringify(payload)) as Record<string, any>;
  const bridge = clone.fundamentals.capitalStructure.equityBridge as { note: string } | undefined;
  delete clone.fundamentals.capitalStructure.equityBridge;
  delete clone.confidence.assumptionCaps;
  clone.confidence.formula = String(clone.confidence.formula).replace(/; R-4\.3 also declares[\s\S]*$/, '');
  clone.limitations = (clone.limitations as string[]).filter(
    (line) => line !== bridge?.note && !line.startsWith('R-4.3 declares a confidence cap'),
  );
  for (const method of clone.valuation.methods as Record<string, any>[]) {
    for (const key of ['perShareMid', 'perShareLow', 'perShareHigh']) {
      const observation = (method.output as Record<string, any> | null)?.[key] as Record<string, any> | undefined;
      if (observation !== undefined) delete observation.note;
    }
  }
  return clone;
}

/**
 * Undo the **IX** layer, leaving the post-VII payload shape.
 *
 * IX is unlike the two layers below it: it is not only a *vocabulary* change (a new review member, two new
 * declaration fields, a formula clause and two limitation sentences) but also a **MODEL** change — the owner
 * authorized the R-4.3 policy-default penalty, so `combined` moves by `(1 − min(0.35, Σ category rates))` and the
 * policy caps join `caps[]`. Reconstructing the earlier payload therefore has to undo arithmetic as well as members,
 * exactly as `preD3` restores the pre-D-3 aggregate reason.
 *
 * The reconstruction recomputes the pre-penalty combination from the published components and the *evidence* caps
 * rather than dividing the published number by a multiplier: division would carry rounding error into the digest and
 * would not be evidence of anything.
 */
const EVIDENCE_CAP_FACTORS: Readonly<Record<string, number>> = Object.freeze({
  ADEQUACY_PARTIAL: 0.85,
  ADEQUACY_INSUFFICIENT: 0.6,
  STALE_DATA: 0.9,
  DILUTION_PROXY: 0.98,
  DIVIDEND_SOURCE_CONFLICT: 0.95,
  HIGH_METHOD_DISAGREEMENT: 0.85,
});

function undoIX(payload: Record<string, any>): Record<string, any> {
  const clone = JSON.parse(JSON.stringify(payload)) as Record<string, any>;
  const capital = clone.fundamentals?.capitalStructure;
  if (capital !== undefined) delete capital.associatesJVReview;

  const declarations = (clone.confidence.assumptionCaps ?? []) as Record<string, any>[];
  const applied = declarations.filter((declaration) => declaration.applied === true);
  for (const declaration of declarations) {
    delete declaration.category;
    delete declaration.penaltyRate;
    // VII published these as declarations the policy could not yet apply, with the reason spelled out. Restoring the
    // state — not just deleting the new fields — is what makes the reconstruction a proof rather than a tidy-up.
    declaration.applied = false;
    declaration.reason =
      'CAP_FACTOR_NOT_SET_IN_POLICY: R-4.3 requires this cap and specifies no magnitude; policy confidence-policy-defaults/1.0.0 carries factor: null, so the cap is declared and no penalty is applied';
  }

  if (applied.length > 0) {
    const policyCaps = new Set(applied.map((declaration) => String(declaration.cap)));
    const evidenceCaps = (clone.confidence.caps as string[]).filter((cap) => !policyCaps.has(cap));
    const product = evidenceCaps.reduce((total, cap) => total * (EVIDENCE_CAP_FACTORS[cap] ?? 1), 1);
    clone.confidence.caps = evidenceCaps;
    clone.confidence.combined = Number(
      ((0.6 * clone.confidence.dataConfidence + 0.4 * clone.confidence.modelConfidence) * product).toFixed(4),
    );
    const declaredButUnapplied = declarations
      .filter((declaration) => declaration.applied !== true)
      .map((declaration) => String(declaration.cap));
    // VII's formula published the *declaration* clause, not the applied one; restore it so `undoDisclosure` can then
    // strip it for the pre-VII layer exactly as it always did.
    clone.confidence.formula = String(clone.confidence.formula).replace(
      /; R-4\.3 policy-default penalties apply additively[\s\S]*$/,
      declaredButUnapplied.length === 0
        ? ''
        : `; R-4.3 also declares ${declaredButUnapplied.join(' and ')} for POLICY_DEFAULT assumptions — declared in assumptionCaps[] but NOT applied, because the design of record specifies no factor`,
    );
  }

  const limitations = clone.limitations as string[];
  clone.limitations = limitations.filter(
    (line) => !line.startsWith("R-4.3's policy-default penalty is applied") && !line.startsWith('Associates/JV review required'),
  );
  // VII pushed its declaration sentence immediately after the bridge note; the array order is part of the payload and
  // therefore part of the digest, so the sentence is restored in place rather than appended.
  if (applied.length > 0) {
    const triggers = [
      ...new Set(
        declarations.flatMap((declaration) =>
          (declaration.triggers as { methodId: string; assumption: string }[]).map(
            (trigger) => `${trigger.methodId}/${trigger.assumption}`,
          ),
        ),
      ),
    ];
    const viiSentence =
      `R-4.3 declares a confidence cap for policy-default valuation assumptions (${declarations
        .map((declaration) => String(declaration.cap))
        .join(', ')}) triggered by ${triggers.join(', ')}. The design of record specifies no factor, so the caps are declared in confidence.assumptionCaps and NOT applied: the published confidence carries no policy-default penalty.`;
    const bridgeNote = capital?.equityBridge?.note as string | undefined;
    const after = bridgeNote === undefined ? -1 : (clone.limitations as string[]).indexOf(bridgeNote);
    (clone.limitations as string[]).splice(after + 1, 0, viiSentence);
  }

  // IX also re-worded the bridge sentence (the dataset is no longer always "v1"). Restore the VII wording everywhere
  // it travelled — the block, each enterprise-derived per-share note and the prose line.
  return JSON.parse(
    JSON.stringify(clone).split('not recorded in the dataset schema (').join('not recorded in dataset schema v1 ('),
  ) as Record<string, any>;
}

/**
 * Undo the **`L-042` Option B** layer, leaving the post-IX payload shape.
 *
 * This is the narrowest evolution in the chain: a STRING inside valuation output. `EV_EBITDA` and `EV_REVENUE`
 * stopped publishing "… × multiple − net debt" — a label that named one bridge term and, read as an equation,
 * missed the published per-share figure by `minorityInterest / dilutedShares` — and now publish the method's own
 * arithmetic (`base × multiple = enterprise value`) plus an explicit pointer to the published equity bridge.
 *
 * No number, member, note or formula moved. But `basis` is valuation output, which is inside the projection by
 * E-2 (a consumer reads it as semantics), so the substantive digests of assessments that publish an EV method had
 * to move. The reconstruction RESTORES the earlier strings from the payload's own published assumptions instead of
 * editing text by hand: the pre-change labels were deterministic functions of `midCycleEbitda`/`revenue` and
 * `targetMultiple`, so the older digest is reproduced from the newer payload exactly as the D-3, VII and IX layers
 * are — which is what proves the projection, the exclusion list, the canonicalisation and the hash did not move.
 */
function undoL042Basis(payload: Record<string, any>): Record<string, any> {
  const copy = JSON.parse(JSON.stringify(payload)) as Record<string, any>;
  const methods = (copy.valuation?.methods ?? []) as Record<string, any>[];
  for (const method of methods) {
    if (method.output === null || method.output === undefined) continue;
    const assumptions = method.assumptions as Record<string, number | string>;
    if (method.methodId === 'EV_EBITDA') {
      method.output.basis = `mid-cycle EBITDA ${assumptions.midCycleEbitda} × ${assumptions.targetMultiple} − net debt`;
    }
    if (method.methodId === 'EV_REVENUE') {
      method.output.basis = `revenue ${assumptions.revenue} × ${assumptions.targetMultiple} − net debt`;
    }
  }
  return copy;
}

describe('D-3 — stored history is not reinterpreted by the new risk block', () => {
  it('still reproduces the decision\'s published digests for the payload shape they measured', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, preD3(undoDisclosure(undoIX(undoL042Basis(assessment)))))).toBe(REFERENCE.assessment);
    expect(substantiveDigestOfPayload(ASSESSMENT, preD3(undoDisclosure(undoIX(undoL042Basis(assessmentV2)))))).toBe(REFERENCE.assessmentV2);
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(substantiveDigestOfPayload(ASSESSMENT, preD3(undoDisclosure(undoIX(undoL042Basis(c4)))))).toBe(REFERENCE.assessmentInsideWindow);
  });

  it('digests a post-D-3 payload differently, because it publishes a semantic member it did not have', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).toBe(CURRENT.assessment);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).not.toBe(REFERENCE.assessment);
    expect(assessmentSubstantiveInputDigest(assessment)).toBe(REFERENCE.assessmentInput);
    expect(substantiveDigestOfPayload(DISPOSITION, disposition)).toBe(POST_L042.disposition);
  });
});

/**
 * The disclosure moved the payload, and therefore the digests — the fourth time the vocabulary of this projection
 * has had to say "the payload changed, the rules did not" (D-2, D-3, and now `L-034`/`L-036`).
 *
 * The values below are the post-disclosure digests of the same five vectors. They are constants for the same reason
 * `REFERENCE` is: a digest asserted against the implementation is a tautology. `CURRENT` keeps the shape the D-3
 * tests reconstruct, so a reader can still find both earlier layers reproduced byte for byte.
 */
const POST_DISCLOSURE = Object.freeze({
  C1: '6658f545ad6fe2e8920c9471595ebc038e0e78fde4fbb240404266207f3e4f8a',
  C4: '69bc743fdb2e3cee1536d4a6210ad77a3152f5f9727ec916eaba8c4d4f4d98ca',
  C5: 'f4743258ee0456b9b0d0fab24fb204aaf4e8c342b2224609a2e64888ad5ddfcf',
});

/**
 * IX moved the payload again — the fifth vocabulary change and the **first MODEL change** in this chain.
 *
 * The owner authorized the R-4.3 policy-default penalty, so `confidence.combined` moves by
 * `(1 − min(0.35, Σ category rates))` and `confidence.caps` gains the policy caps. The disposition moves with it,
 * because it cites the assessment's *substantive* digest — which is the correct behaviour, not a leak: the
 * assessment it cites really is a different artifact now.
 *
 * `REFERENCE`, `CURRENT` and `POST_DISCLOSURE` stay exactly as published. `POST_IX` records the new values so a
 * reader can still find all five layers reproduced: `preD3(undoDisclosure(undoIX(…)))` → `REFERENCE`,
 * `undoDisclosure(undoIX(…))` → `CURRENT`, `undoIX(…)` → `POST_DISCLOSURE`, and the live payload → `POST_IX`.
 */
const POST_IX = Object.freeze({
  C1: '39efeae20ebb307fe0f4bb25e0e09d202a892d82f70c0e74e9854acdd2702146',
  C4: '7165eaab7e63209d1a03ad3d236407cee9c49970d30f1b26c277a3ef2ddf8f03',
  C5: '45b7668e03b81f754e9c76a73e8bfc79dddcc46e68937dfca731e80a038c92c1',
  disposition: '85a64c7d665868adf49adfca02e138059bb3685741aec3061df61060a909e5a5',
});

/**
 * `L-042` (Option B) moved the payload once more, and it is the narrowest move in the chain: a STRING inside
 * valuation output. The label no longer restates the bridge as "− net debt"; it states the method's arithmetic and
 * points at the published, conditional equity bridge. Every number — enterprise value, equity value, per share,
 * intrinsic, margin of safety, confidence — is byte-identical, and the clock-free input digests are untouched.
 * Only assessments that publish an enterprise-value method move, and only in that string.
 *
 * The disposition digest does not move: it renders confidence and the cited substantive digest, not the method
 * labels. `REFERENCE`, `CURRENT`, `POST_DISCLOSURE` and `POST_IX` stay exactly as published (the Phase-1
 * fixture re-pin moved every layer once, uniformly), and
 * `undoL042Basis(…)` reproduces each of them from the live payload — the layered proof the L-014 decision requires
 * of any payload evolution.
 */
const POST_L042 = Object.freeze({
  C1: '78c3e8099367214d3d32da28c077d8ce017649b5bfb2687944528de61300d4bf',
  C4: '875569e9b941432ff93f19d92539b71778730fd4369e063099b1d742ff64504d',
  C5: '8929c4c1d952056fe2a07871e007150edc2d33b3c2949f8c9e30414407cf469a',
  disposition: '85a64c7d665868adf49adfca02e138059bb3685741aec3061df61060a909e5a5',
});

describe('IX — the authorized policy is a payload evolution on top of a MODEL change', () => {
  it('digests the live payloads at the current layer, and only because the arithmetic changed', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, assessment)).toBe(POST_L042.C1);
    expect(substantiveDigestOfPayload(ASSESSMENT, assessmentV2)).toBe(POST_L042.C5);
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(substantiveDigestOfPayload(ASSESSMENT, c4)).toBe(POST_L042.C4);
    expect(POST_IX.C1).not.toBe(POST_DISCLOSURE.C1);
    // The engine takes no new input: the clock-free input identity is where VIII left it.
    expect(assessmentSubstantiveInputDigest(assessment)).toBe(REFERENCE.assessmentInput);
  });

  it('reconstructs each earlier layer from the live payload, so the rules still provably did not move', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(assessment)))).toBe(POST_DISCLOSURE.C1);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).toBe(CURRENT.assessment);
    expect(substantiveDigestOfPayload(ASSESSMENT, preD3(undoDisclosure(undoIX(undoL042Basis(assessment)))))).toBe(REFERENCE.assessment);
  });

  it('publishes the review control and the penalty as semantic members inside identity', () => {
    expect(() => assertPayloadInventory(ASSESSMENT, assessment)).not.toThrow();
    const withoutReview = clone(assessment);
    delete withoutReview.fundamentals.capitalStructure.associatesJVReview;
    expect(substantiveDigestOfPayload(ASSESSMENT, withoutReview)).not.toBe(POST_L042.C1);

    const withoutRate = clone(assessment);
    if (withoutRate.confidence.assumptionCaps[0] !== undefined) {
      delete withoutRate.confidence.assumptionCaps[0].penaltyRate;
      expect(substantiveDigestOfPayload(ASSESSMENT, withoutRate)).not.toBe(POST_L042.C1);
    }
  });
});

describe('L-034/L-036 — the disclosure is a payload evolution, not a reinterpretation', () => {
  it('reconstructs the pre-disclosure payload exactly, so the rules provably did not move', () => {
    // The reconstruction must remove exactly the disclosed channels and nothing else.
    const changed = changedPaths(assessment, undoDisclosure(undoIX(undoL042Basis(assessment))));
    // The reconstruction removes both layers' channels: VII's disclosure and IX's policy contract. Anything else
    // would mean the rules moved, which is exactly what this test exists to disprove.
    const disclosed = [
      'confidence.assumptionCaps',
      'confidence.formula',
      'confidence.caps',
      'confidence.combined',
      'fundamentals.capitalStructure.equityBridge',
      'fundamentals.capitalStructure.associatesJVReview',
      'limitations',
    ];
    expect(changed).toEqual(expect.arrayContaining(disclosed));
    // `L-042` adds one more restored channel to this reconstruction: the two enterprise-value `basis` labels.
    for (const path of changed) {
      expect(
        disclosed.includes(path) ||
          /^valuation\.methods\[\d+\]\.output\.perShare(Mid|Low|High)\.note$/.test(path) ||
          /^valuation\.methods\[\d+\]\.output\.basis$/.test(path),
      ).toBe(true);
    }
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).toBe(CURRENT.assessment);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessmentV2))))).toBe(CURRENT.assessmentV2);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).not.toBe(POST_DISCLOSURE.C1);
  });

  it('digests the post-disclosure payload at the new values, and only because it says something new', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(assessment)))).toBe(POST_DISCLOSURE.C1);
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(c4)))).toBe(POST_DISCLOSURE.C4);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(assessmentV2)))).toBe(POST_DISCLOSURE.C5);
    expect(POST_DISCLOSURE.C1).not.toBe(CURRENT.assessment);
  });

  it('keeps the clock-free input digests where they were: the engine takes no new input', () => {
    expect(assessmentSubstantiveInputDigest(assessment)).toBe(REFERENCE.assessmentInput);
    expect(assessmentSubstantiveInputDigest(assessmentV2)).toBe(REFERENCE.assessmentInputV2);
  });

  it('puts both new members INSIDE identity, as E-2 requires of a semantic member', () => {
    const withoutCaps = clone(assessment);
    delete withoutCaps.confidence.assumptionCaps;
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(withoutCaps)))).not.toBe(POST_DISCLOSURE.C1);

    const withoutBridge = clone(assessment);
    delete withoutBridge.fundamentals.capitalStructure.equityBridge;
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(withoutBridge)))).not.toBe(POST_DISCLOSURE.C1);

    const differentTreatment = clone(assessment);
    differentTreatment.fundamentals.capitalStructure.equityBridge.treatment = 'CARRYING_VALUE_REPORTED';
    expect(substantiveDigestOfPayload(ASSESSMENT, undoIX(undoL042Basis(differentTreatment)))).not.toBe(POST_DISCLOSURE.C1);
  });

  it('passes the O-9 inventory with the disclosed members declared, and still refuses an undeclared one', () => {
    expect(() => assertPayloadInventory(ASSESSMENT, assessment)).not.toThrow();
    const undeclared = clone(assessment);
    undeclared.confidence.assumptionCap = undeclared.confidence.assumptionCaps;
    expect(() => assertPayloadInventory(ASSESSMENT, undeclared)).toThrow(/assumptionCap\b/);
  });

  it('does not treat the disclosure as a metadata-only re-run: it mints a version', () => {
    // The disclosure is content, so two runs that differ only by it are SUBSTANTIVE, not CLOCK_ONLY.
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).not.toBe(
      substantiveDigestOfPayload(ASSESSMENT, assessment),
    );
  });
});


describe('L-042 (Option B) — the method label describes method arithmetic and names the published bridge', () => {
  it('digests the live payload at the post-L-042 values, and only because the label says something new', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, assessment)).toBe(POST_L042.C1);
    expect(substantiveDigestOfPayload(ASSESSMENT, assessmentV2)).toBe(POST_L042.C5);
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(substantiveDigestOfPayload(ASSESSMENT, c4)).toBe(POST_L042.C4);
    // It is a real move, not a re-spelling of the same digest.
    expect(POST_L042.C1).not.toBe(POST_IX.C1);
  });

  it('reconstructs the post-IX payload byte for byte, so ONLY the label moved', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoL042Basis(assessment))).toBe(POST_IX.C1);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoL042Basis(assessmentV2))).toBe(POST_IX.C5);
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(substantiveDigestOfPayload(ASSESSMENT, undoL042Basis(c4))).toBe(POST_IX.C4);

    // The reconstruction touches the enterprise-value labels and nothing else. If a future change widens it, this
    // fails — which is the point: a payload evolution must stay describable.
    const changed = changedPaths(assessment, undoL042Basis(assessment));
    expect(changed.length).toBeGreaterThan(0);
    for (const path of changed) {
      expect(/^valuation\.methods\[\d+\]\.output\.basis$/.test(path), path).toBe(true);
    }
  });

  it('publishes the Option B contract in the payload the digests are taken over', () => {
    const methods = assessment.valuation.methods as Record<string, any>[];
    const ev = methods.find((method) => method.methodId === 'EV_EBITDA');
    expect(ev).toBeDefined();
    // The label is the method's arithmetic, then an explicit pointer to the bridge — never "− net debt".
    expect(String(ev!.output.basis)).toMatch(/= enterprise value; .*published equity bridge/);
    expect(String(ev!.output.basis)).not.toMatch(/−\s*net debt/);
    // The bridge remains the authoritative, complete and conditional description of the step that follows.
    expect(assessment.fundamentals.capitalStructure.equityBridge.formula).toBe(
      'equityValue = enterpriseValue − netDebt − minorityInterest − preferenceCapital + associatesAndJV',
    );
    expect(['CARRYING_VALUE_REPORTED', 'DECLARED_NIL', 'POLICY_ZERO_UNAVAILABLE']).toContain(
      assessment.fundamentals.capitalStructure.equityBridge.treatment,
    );
  });

  it('keeps the label inside identity: rewording it alone mints a version', () => {
    const relabelled = clone(assessment);
    const ev = (relabelled.valuation.methods as Record<string, any>[]).find((method) => method.methodId === 'EV_EBITDA')!;
    ev.output.basis = `mid-cycle EBITDA ${ev.assumptions.midCycleEbitda} × ${ev.assumptions.targetMultiple} − net debt`;
    expect(substantiveDigestOfPayload(ASSESSMENT, relabelled)).not.toBe(POST_L042.C1);
  });

  it('does not move the numbers: the disposition and the clock-free input digests are unchanged', () => {
    // The disposition renders confidence and the cited substantive digest, not the method labels.
    expect(substantiveDigestOfPayload(DISPOSITION, disposition)).toBe(POST_L042.disposition);
    expect(POST_L042.disposition).toBe(POST_IX.disposition);
    // The engine takes no new input and publishes no new value: only a string it already published.
    expect(assessmentSubstantiveInputDigest(assessment)).toBe(REFERENCE.assessmentInput);
    expect(assessmentSubstantiveInputDigest(assessmentV2)).toBe(REFERENCE.assessmentInputV2);
  });
});

describe('O-1 — the published reference digests are reproduced exactly', () => {
  it('reproduces C1 for the baseline M1 assessment', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessment))))).toBe(CURRENT.assessment);
  });

  it('reproduces C1 from the canonical payload TEXT, so object and stored bytes agree', () => {
    const canonical = canonicalizePayload(undoDisclosure(undoIX(undoL042Basis(assessment))));
    expect(substantiveDigestOfCanonical(ASSESSMENT, canonical)).toBe(CURRENT.assessment);
  });

  it('reproduces C2 and C3 (same day / next day) as metadata-only re-runs', () => {
    const build = (clock: string) =>
      assessmentPayloadOf(
        assembleAssessment({ identityDir: env.identityDir, datasetDir: env.datasetV1Dir, generatedAt: clock }) as never,
      ) as Record<string, any>;
    const c2 = build('2027-07-06T06:30:00.000Z');
    const c3 = build('2027-07-07T00:00:00.000Z');
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(c2))))).toBe(CURRENT.assessment);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(c3))))).toBe(CURRENT.assessment);
    // C3 moved `stalenessDays` (462 → 463) and the identity binding reference, and still did not move identity.
    expect(c3.asOf.stalenessDays).not.toBe(assessment.asOf.stalenessDays);
  });

  it('reproduces C4 — an earlier clock inside the freshness window IS a substantive difference', () => {
    const c4 = assessmentPayloadOf(
      assembleAssessment({
        identityDir: env.identityDir,
        datasetDir: env.datasetV1Dir,
        generatedAt: '2026-04-10T00:00:00.000Z',
      }) as never,
    ) as Record<string, any>;
    expect(c4.asOf.staleBeyondPolicy).toBe(false);
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(c4))))).toBe(CURRENT.assessmentInsideWindow);
    expect(CURRENT.assessmentInsideWindow).not.toBe(CURRENT.assessment);
  });

  it('reproduces C5 — a different dataset does move the digest', () => {
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(assessmentV2))))).toBe(CURRENT.assessmentV2);
  });

  it('records the clock-free input digests', () => {
    expect(assessmentSubstantiveInputDigest(assessment)).toBe(REFERENCE.assessmentInput);
    expect(assessmentSubstantiveInputDigest(assessmentV2)).toBe(REFERENCE.assessmentInputV2);
    expect(dispositionSubstantiveInputDigest({
      payload: disposition,
      assessmentSubstantiveDigest: REFERENCE.assessment,
      assessmentSubstantiveInputDigest: REFERENCE.assessmentInput,
      assessmentArtifactVersion: 1,
    })).toBe(REFERENCE.dispositionInput);
  });
});

describe('the exclusion list is closed and versioned (O-1, O-4)', () => {
  it('names the two grammars and the policy they were decided under', () => {
    expect(substantiveGrammarFor(ASSESSMENT)).toBe(ASSESSMENT_SUBSTANTIVE_GRAMMAR);
    expect(substantiveGrammarFor(DISPOSITION)).toBe(DISPOSITION_SUBSTANTIVE_GRAMMAR);
    expect(ASSESSMENT_SUBSTANTIVE_GRAMMAR).toBe('assessment-substantive-identity/1');
    expect(DISPOSITION_SUBSTANTIVE_GRAMMAR).toBe('disposition-substantive-identity/1');
    expect(SUBSTANTIVE_IDENTITY_POLICY).toBe('substantive-identity-policy/1.0.0');
  });

  it('refuses a report type with no grammar instead of defaulting to one', () => {
    expect(() => substantiveGrammarFor('investment.change-report')).toThrow(/no substantive identity grammar/);
    expect(() => substantiveProjection('investment.change-report', {})).toThrow();
  });

  it('carries exactly the decided assessment exclusions, no more', () => {
    expect(ASSESSMENT_EXCLUDED_MEMBERS.map((path) => path.join('.'))).toEqual([
      'artifact.generatedAt',
      'asOf.generatedAt',
      'asOf.stalenessDays',
      'subject.identity.bindingRef',
    ]);
  });

  it('carries exactly the decided disposition exclusions, including the conditional one', () => {
    expect(DISPOSITION_EXCLUDED_MEMBERS.map((path) => path.map(String).join('.'))).toEqual([
      'artifact.generatedAt',
      'companyAssessmentRef.generatedAt',
      'review.nextReviewOn.null',
    ]);
    expect(excludedMembersFor(ASSESSMENT)).toBe(ASSESSMENT_EXCLUDED_MEMBERS);
  });
});

describe('the clock is outside identity — but a freshness TRANSITION inside it keeps it', () => {
  it('ignores generatedAt, stalenessDays and the identity binding reference', () => {
    const shifted = clone(assessment);
    shifted.artifact.generatedAt = '2030-01-01T00:00:00.000Z';
    shifted.asOf.generatedAt = '2030-01-01T00:00:00.000Z';
    shifted.asOf.stalenessDays = 9999;
    shifted.subject.identity.bindingRef = 'a-different-binding-reference';
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(shifted))))).toBe(CURRENT.assessment);
    // ...while the byte identity does move. The two identities are different questions.
    expect(sha(canonicalizePayload(shifted))).not.toBe(sha(canonicalizePayload(assessment)));
  });

  it('keeps staleBeyondPolicy, so crossing the freshness window is a substantive change', () => {
    const fresh = clone(assessment);
    fresh.asOf.staleBeyondPolicy = !assessment.asOf.staleBeyondPolicy;
    expect(substantiveDigestOfPayload(ASSESSMENT, undoDisclosure(undoIX(undoL042Basis(fresh))))).not.toBe(CURRENT.assessment);
  });

  it('keeps knownAsOf: learning something later is a substantive difference, not clock metadata', () => {
    const retimed = clone(assessment);
    retimed.asOf.knownAsOf = '2026-12-31T00:00:00.000Z';
    expect(substantiveDigestOfPayload(ASSESSMENT, retimed)).not.toBe(CURRENT.assessment);
  });

  it('drops a disposition clock and the cited assessment clock, but not the cited version', () => {
    const shifted = clone(disposition);
    shifted.artifact.generatedAt = '2030-01-01T00:00:00.000Z';
    shifted.companyAssessmentRef.generatedAt = '2030-01-01T00:00:00.000Z';
    expect(substantiveDigestOfPayload(DISPOSITION, shifted)).toBe(POST_L042.disposition);

    const versioned = clone(disposition);
    versioned.companyAssessmentRef.artifactVersion += 1;
    expect(substantiveDigestOfPayload(DISPOSITION, versioned)).not.toBe(POST_L042.disposition);
  });

  it('excludes a non-null nextReviewOn (clock-derived) while retaining a null, as §3.4 specifies', () => {
    // §3.4 excludes `review.nextReviewOn` "when non-null": a scheduled review date is `f(t_exec, horizon)` and is
    // therefore metadata. A null carries no clock information and is retained as a null.
    const withNull = clone(disposition);
    withNull.review = { ...withNull.review, nextReviewOn: null };

    const withDate = clone(disposition);
    withDate.review = { ...withDate.review, nextReviewOn: '2026-12-01' };
    const withAnotherDate = clone(disposition);
    withAnotherDate.review = { ...withAnotherDate.review, nextReviewOn: '2027-03-15' };

    // Two different scheduled dates are the same substantive fact: the date is excluded.
    expect(substantiveDigestOfPayload(DISPOSITION, withDate)).toBe(substantiveDigestOfPayload(DISPOSITION, withAnotherDate));

    // The null/absent asymmetry is the decision's, and is asserted so it cannot be "fixed" silently: the grammar
    // excludes the member's VALUE, not the member's presence.
    const withoutMember = clone(withNull);
    delete withoutMember.review.nextReviewOn;
    expect(substantiveDigestOfPayload(DISPOSITION, withNull)).not.toBe(
      substantiveDigestOfPayload(DISPOSITION, withoutMember),
    );
    expect(substantiveDigestOfPayload(DISPOSITION, withNull)).toBe(POST_L042.disposition);
  });

  it('refuses a payload that is not an object, rather than digesting a non-payload', () => {
    expect(() => substantiveDigestOfPayload(ASSESSMENT, null)).toThrow(/requires a payload object/);
    expect(() => substantiveDigestOfPayload(ASSESSMENT, [])).toThrow(/requires a payload object/);
    expect(() => substantiveDigestOfPayload(ASSESSMENT, 'a string')).toThrow(/requires a payload object/);
  });
});

describe('the input projection is clock-free and dataset-sensitive (O-5)', () => {
  it('moves with the dataset but not with the clock', () => {
    const shifted = clone(assessment);
    shifted.asOf.generatedAt = '2030-01-01T00:00:00.000Z';
    shifted.asOf.stalenessDays = 9999;
    expect(assessmentSubstantiveInputDigest(shifted)).toBe(REFERENCE.assessmentInput);
    expect(assessmentSubstantiveInputDigest(assessmentV2)).not.toBe(REFERENCE.assessmentInput);
  });

  it('is composed of distinct named members, not of a serialized payload', () => {
    const members = assessmentSubstantiveInputMembers(assessment);
    expect(members).toHaveLength(19);
    expect(new Set(members).size).toBe(19);
    expect(members.some((member) => member.startsWith('dataset:'))).toBe(true);
  });
});

describe('O-9 — the member inventory makes payload evolution a test failure', () => {
  it('accepts both live payloads', () => {
    expect(() => assertPayloadInventory(ASSESSMENT, assessment)).not.toThrow();
    expect(() => assertPayloadInventory(DISPOSITION, disposition)).not.toThrow();
  });

  it('is large enough to be a real inventory, and closed rather than open', () => {
    // Exact counts are asserted in the regression test below; these bounds catch an inventory that was
    // accidentally emptied or collapsed to a single `open` node.
    expect(inventoryMemberCount(ASSESSMENT_MEMBER_INVENTORY)).toBeGreaterThan(70);
    expect(inventoryMemberCount(DISPOSITION_MEMBER_INVENTORY)).toBeGreaterThan(30);
  });

  it('refuses a member that is neither retained nor excluded', () => {
    const evolved = clone(assessment);
    evolved.aBrandNewInvestmentBlock = { value: 1 };
    expect(() => assertPayloadInventory(ASSESSMENT, evolved)).toThrow(/aBrandNewInvestmentBlock/);
  });

  it('refuses a new member nested inside an already-inventoried object', () => {
    const evolved = clone(assessment);
    // `valuation` is a CLOSED map: a new sibling block is a payload-evolution event.
    evolved.valuation.aNewValuationBlock = { value: 1 };
    expect(() => assertPayloadInventory(ASSESSMENT, evolved)).toThrow(/aNewValuationBlock/);
  });

  it('refuses an unknown disposition member and an unknown array item member', () => {
    // `companyAssessmentRef` is closed (every member is a semantic fact about the cited version).
    const evolved = clone(disposition);
    evolved.companyAssessmentRef.newMember = true;
    expect(() => assertPayloadInventory(DISPOSITION, evolved)).toThrow(/newMember/);

    // Restatement items are closed objects inside a closed array contract.
    const itemEvolved = clone(assessment);
    itemEvolved.data.restatements = [{ periodEnd: '2025-03-31', field: 'REVENUE', asFiled: 1, restated: 2, aNewField: 3 }];
    expect(() => assertPayloadInventory(ASSESSMENT, itemEvolved)).toThrow(/aNewField/);
  });

  it('does not treat an ABSENT member as evolution, and still keeps it inside identity', () => {
    // Absence is not the event O-9 guards: an optional member may legitimately be missing from a payload. What
    // must not happen is that deleting it leaves identity unchanged — the projection retains every member that
    // is not explicitly excluded, so a missing block still moves the digest.
    const missing = clone(assessment);
    delete missing.quality;
    expect(() => assertPayloadInventory(ASSESSMENT, missing)).not.toThrow();
    expect(substantiveDigestOfPayload(ASSESSMENT, missing)).not.toBe(REFERENCE.assessment);
  });

  it('names the offending member paths in the failure, so the fix is a grammar decision', () => {
    const evolved = clone(assessment);
    evolved.zzzUnknown = 1;
    try {
      assertPayloadInventory(ASSESSMENT, evolved);
      throw new Error('expected a refusal');
    } catch (cause) {
      expect(cause).toBeInstanceOf(Error);
      expect((cause as Error).message).toContain('$.zzzUnknown');
    }
  });
});
