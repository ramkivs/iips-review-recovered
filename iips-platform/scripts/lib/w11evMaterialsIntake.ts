/**
 * Read-only, fail-closed check of the materials `E-06` filing intake
 * (`evidence/real-issuer/W11-EV-MATERIALS-INTAKE/`).
 *
 * It reports what is still missing and what is wrong. It writes nothing, scores nothing and freezes nothing.
 * Band-family coverage (`V-09`, both sides of a threshold) needs derived inputs and belongs to the corpus step.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PRESENCE = ['PRESENT', 'NIL_BY_DISCLOSURE', 'MISSING', 'NOT_APPLICABLE'];

export interface MaterialsIntakeReport {
  readonly violations: readonly string[];
  /** Slots with no pinned file yet. */
  readonly awaitingFiles: readonly string[];
  /** Slots whose pushed file matches its pinned SHA-256. */
  readonly verifiedFiles: readonly string[];
  /** Annual-report slots whose reads are complete (and agree, if there are two) and whose file is verified. */
  readonly acceptedRecords: readonly string[];
  /** Whether the spec records the `OD-5` waiver of the second read. */
  readonly secondReadWaived: boolean;
  /** Accepted records that rest on one read. */
  readonly singleReadRecords: readonly string[];
  readonly coverage: {
    readonly observations: number;
    readonly fiscalYears: readonly string[];
    readonly subSegments: readonly string[];
    readonly genuineNotApplicable: number;
  };
  readonly floorShortfalls: readonly string[];
}

const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));

const sorted = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

const filled = (text: unknown): boolean => typeof text === 'string' && text.trim().length > 0;

/**
 * The pushed file: the copy under `raw/` if this checkout has one, else the git object the slot records from the
 * operator's evidence branch. `null` when neither can be read. Either way the caller re-hashes the bytes.
 */
const pushedCopy = (dir: string, slot: any): Buffer | null => {
  const path = join(dir, 'raw', slot.fileName);
  if (existsSync(path)) return readFileSync(path);
  const blob = String(slot.custody?.gitBlob ?? '');
  if (!/^[0-9a-f]{40}$/.test(blob)) return null;
  try {
    return execFileSync('git', ['-C', dir, 'cat-file', 'blob', blob], {
      maxBuffer: 128 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
};

/**
 * `OD-5`: the PA waived the second read for this intake on a stated basis. The waiver counts only while the spec
 * records all of it. Otherwise two readers are still required.
 */
const secondReadWaivedBy = (spec: any): boolean => {
  const rulings = spec.paRulings;
  const od5 = rulings?.rulings?.find((r: any) => r.id === 'OD-5');
  const waiver = od5?.waiver;
  return (
    od5?.status === 'WAIVED' &&
    filled(rulings.ruledBy) &&
    filled(rulings.ruledOn) &&
    waiver?.boundedTo === spec.specId &&
    waiver.basis?.singleUser === true &&
    waiver.basis.local === true &&
    waiver.basis.production === false
  );
};

/** Problems with one field as one reader recorded it. */
const fieldProblems = (field: string, entry: any, subSegment: string): string[] => {
  if (!entry || !PRESENCE.includes(entry.presence)) return [`${field}: presence must be one of ${PRESENCE.join(', ')}`];
  const problems: string[] = [];
  if (entry.presence === 'PRESENT') {
    const value = entry.value;
    const basket = field === 'revenueByCommodity';
    const numbers = basket && value !== null && typeof value === 'object' ? Object.values(value) : [value];
    if (numbers.length === 0 || !numbers.every((x) => typeof x === 'number' && Number.isFinite(x))) {
      problems.push(`${field}: PRESENT needs ${basket ? 'an object of commodity to amount' : 'a finite number'}`);
    }
    if (!Number.isInteger(entry.page) || entry.page < 1) problems.push(`${field}: PRESENT needs a page number`);
    if (!filled(entry.unit)) problems.push(`${field}: PRESENT needs a unit`);
  } else {
    if (entry.value !== null && entry.value !== undefined) problems.push(`${field}: ${entry.presence} must not carry a value`);
    if (!filled(entry.reason)) problems.push(`${field}: ${entry.presence} needs a reason`);
  }
  const naAllowed = field === 'productionKt' && subSegment === 'diversified';
  if (entry.presence === 'NOT_APPLICABLE' && !naAllowed) {
    problems.push(`${field}: NOT_APPLICABLE is ratified only for productionKt of a diversified issuer`);
  }
  if (naAllowed && entry.presence !== 'NOT_APPLICABLE') problems.push(`${field}: a diversified issuer records NOT_APPLICABLE`);
  return problems;
};

export function checkMaterialsIntake(dir: string): MaterialsIntakeReport {
  const spec = readJson(dir, 'materials-intake-spec.json');
  const worksheet = readJson(dir, 'materials-intake-worksheet.json');
  const extraction = readJson(dir, 'materials-extraction.json');
  const violations: string[] = [];
  const awaitingFiles: string[] = [];
  const verifiedFiles: string[] = [];

  const slots: any[] = worksheet.slots;
  const slotById = new Map(slots.map((s) => [s.slotId, s]));
  if (slotById.size !== slots.length) violations.push('worksheet: slot ids are not unique');

  /* The worksheet must list exactly the files the spec asks for. */
  const wanted = [
    ...spec.issuers.flatMap((i: any) => i.fiscalYears.map((fy: string) => `MAT-${i.nseSymbol}-${fy}`)),
    ...Object.values(spec.fiscalYears).map((y: any) => `MAT-PRICE-${y.priceDate.replace(/-/g, '')}`),
    ...spec.commoditySeries.map((s: any) => s.file),
  ];
  for (const id of wanted) if (!slotById.has(id)) violations.push(`worksheet: no slot for ${id}`);
  for (const id of slotById.keys()) if (!wanted.includes(id)) violations.push(`worksheet: ${id} is not in the spec`);

  const raw = join(dir, 'raw');
  const files = existsSync(raw) ? readdirSync(raw) : [];
  for (const file of files) {
    if (!slots.some((s) => s.fileName === file)) violations.push(`raw/${file}: no worksheet slot names this file`);
  }

  for (const slot of slots) {
    if (!slot.sha256) {
      awaitingFiles.push(slot.slotId);
      continue;
    }
    const bytes = pushedCopy(dir, slot);
    if (!bytes) {
      const where = slot.custody?.branch ? ` and its git object is not here (fetch ${slot.custody.branch})` : '';
      violations.push(`${slot.slotId}: SHA-256 is pinned but raw/${slot.fileName} is absent${where}`);
      continue;
    }
    const actual = createHash('sha256').update(bytes).digest('hex');
    if (actual !== String(slot.sha256).toLowerCase()) violations.push(`${slot.slotId}: raw/${slot.fileName} hashes to ${actual}`);
    else verifiedFiles.push(slot.slotId);
  }

  const secondReadWaived = secondReadWaivedBy(spec);
  const acceptedRecords: string[] = [];
  const singleReadRecords: string[] = [];
  const years = new Set<string>();
  const subSegments = new Set<string>();
  let genuineNotApplicable = 0;
  const seen = new Set<string>();
  for (const record of extraction.records as any[]) {
    const id = record.slotId;
    const slot = slotById.get(id);
    const issuer = spec.issuers.find((i: any) => i.nseSymbol === slot?.nseSymbol);
    if (!slot || slot.kind !== 'ANNUAL_REPORT' || !issuer) {
      violations.push(`record ${id}: not an annual-report slot`);
      continue;
    }
    if (seen.has(id)) {
      violations.push(`record ${id}: duplicate issuer-period`);
      continue;
    }
    seen.add(id);
    const problems: string[] = [];
    if (!verifiedFiles.includes(id)) problems.push('its annual report is not verified');
    if (!filled(record.identity?.lei) && !filled(record.identity?.cin)) problems.push('identity needs an LEI or a CIN');
    const reads: any[] = record.reads ?? [];
    const readers = reads.map((read) => read?.reader);
    const minimum = secondReadWaived ? 1 : 2;
    if (reads.length < minimum || reads.length > 2 || !readers.every(filled) || new Set(readers).size !== readers.length) {
      problems.push(
        secondReadWaived
          ? 'needs one named read, or two by different readers'
          : 'two reads by two different readers are required',
      );
    } else {
      const applicable = spec.extractionFields.filter(
        (f: any) => f.appliesTo === 'all' || f.appliesTo === issuer.subSegment,
      );
      const names = applicable.map((f: any) => f.field);
      for (const read of reads) {
        for (const extra of Object.keys(read.values ?? {}).filter((k) => !names.includes(k))) {
          problems.push(`${extra}: not an extraction field for this issuer`);
        }
      }
      for (const name of names) {
        const entries = reads.map((read) => read.values?.[name]);
        const own = [...new Set(entries.flatMap((entry) => fieldProblems(name, entry, issuer.subSegment)))];
        problems.push(...own);
        const figure = (e: any): string => JSON.stringify([e?.presence, sorted(e?.value ?? null), e?.unit ?? '']);
        if (own.length === 0 && new Set(entries.map(figure)).size > 1) problems.push(`${name}: the two reads disagree`);
      }
    }
    if (problems.length > 0) {
      violations.push(...problems.map((p) => `record ${id}: ${p}`));
      continue;
    }
    acceptedRecords.push(id);
    if (reads.length === 1) singleReadRecords.push(id);
    years.add(slot.fiscalYear);
    subSegments.add(issuer.subSegment);
    if (reads[0].values.productionKt?.presence === 'NOT_APPLICABLE') genuineNotApplicable += 1;
  }

  const floor = spec.floor;
  const floorShortfalls = [
    acceptedRecords.length < floor.observations ? `observations ${acceptedRecords.length}/${floor.observations}` : '',
    years.size < floor.fiscalYears ? `fiscal years ${years.size}/${floor.fiscalYears}` : '',
    subSegments.size < floor.subSegments ? `subsegments ${subSegments.size}/${floor.subSegments}` : '',
    subSegments.has(floor.mustInclude) ? '' : `no ${floor.mustInclude} observation`,
    genuineNotApplicable < floor.genuineNotApplicable
      ? `genuine NOT_APPLICABLE ${genuineNotApplicable}/${floor.genuineNotApplicable}`
      : '',
  ].filter((x) => x !== '');

  return {
    violations,
    awaitingFiles,
    verifiedFiles,
    acceptedRecords,
    secondReadWaived,
    singleReadRecords,
    coverage: {
      observations: acceptedRecords.length,
      fiscalYears: [...years].sort(),
      subSegments: [...subSegments].sort(),
      genuineNotApplicable,
    },
    floorShortfalls,
  };
}
