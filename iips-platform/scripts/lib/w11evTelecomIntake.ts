/**
 * Read-only, fail-closed check of the telecom `E-06` filing intake
 * (`evidence/real-issuer/W11-EV-TELECOM-INTAKE/`).
 *
 * It reports what is still missing and what is wrong. It writes nothing, scores nothing and freezes
 * nothing. Band-family coverage (`V-09`, both sides of a threshold) needs derived inputs and belongs
 * to the corpus step; this check covers only the raw-input coverage each family needs.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PRESENCE = ['PRESENT', 'NIL_BY_DISCLOSURE', 'MISSING', 'NOT_APPLICABLE'];
const GROSS_DEBT_COMPONENTS = [
  'borrowingsCurrent',
  'borrowingsNonCurrent',
  'leaseLiabilitiesCurrent',
  'leaseLiabilitiesNonCurrent',
] as const;

export interface TelecomIntakeReport {
  readonly violations: readonly string[];
  /** Slots with no pinned file yet. */
  readonly awaitingFiles: readonly string[];
  /** Slots whose file is present and matches its pinned SHA-256. */
  readonly verifiedFiles: readonly string[];
  /** Annual-report slots whose two reads agree on every field and whose file is verified. */
  readonly acceptedRecords: readonly string[];
  readonly coverage: {
    readonly observations: number;
    readonly fiscalYears: readonly string[];
    readonly tl005BelowAlert: number;
    readonly tl005AtOrAboveAlert: number;
    /** Band families whose raw inputs are PRESENT in at least one accepted record. */
    readonly bandFamiliesWithInputs: readonly string[];
  };
  readonly floorShortfalls: readonly string[];
}

const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));

const sorted = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

const filled = (text: unknown): boolean => typeof text === 'string' && text.trim().length > 0;

/** Problems with one field as one reader recorded it. The zero-NA guard refuses every NOT_APPLICABLE. */
const fieldProblems = (field: string, entry: any): string[] => {
  if (!entry || !PRESENCE.includes(entry.presence)) return [`${field}: presence must be one of ${PRESENCE.join(', ')}`];
  const problems: string[] = [];
  if (entry.presence === 'NOT_APPLICABLE') {
    problems.push(
      `${field}: NOT_APPLICABLE is refused by the v3.0.0 zero-NA guard; record MISSING with a reason, or NIL_BY_DISCLOSURE only where the filing states nil`,
    );
  }
  if (entry.presence === 'PRESENT') {
    if (typeof entry.value !== 'number' || !Number.isFinite(entry.value)) problems.push(`${field}: PRESENT needs a finite number`);
    if (!Number.isInteger(entry.page) || entry.page < 1) problems.push(`${field}: PRESENT needs a page number`);
    if (!filled(entry.unit)) problems.push(`${field}: PRESENT needs a unit`);
  } else {
    if (entry.value !== null && entry.value !== undefined) problems.push(`${field}: ${entry.presence} must not carry a value`);
    if (!filled(entry.reason)) problems.push(`${field}: ${entry.presence} needs a reason`);
  }
  return problems;
};

export function checkTelecomIntake(dir: string): TelecomIntakeReport {
  const spec = readJson(dir, 'telecom-intake-spec.json');
  const worksheet = readJson(dir, 'telecom-intake-worksheet.json');
  const extraction = readJson(dir, 'telecom-extraction.json');
  const violations: string[] = [];
  const awaitingFiles: string[] = [];
  const verifiedFiles: string[] = [];

  const slots: any[] = worksheet.slots;
  const slotById = new Map(slots.map((s) => [s.slotId, s]));
  if (slotById.size !== slots.length) violations.push('worksheet: slot ids are not unique');

  /* The worksheet must list exactly the files the spec asks for. */
  const wanted = [
    ...spec.issuers.flatMap((i: any) => i.fiscalYears.map((fy: string) => `TL-${i.nseSymbol}-${fy}`)),
    ...Object.values(spec.fiscalYears).map((y: any) => `TL-PRICE-${y.priceDate.replace(/-/g, '')}`),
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
    const path = join(raw, slot.fileName);
    if (!existsSync(path)) {
      violations.push(`${slot.slotId}: SHA-256 is pinned but raw/${slot.fileName} is absent`);
      continue;
    }
    const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (actual !== String(slot.sha256).toLowerCase()) violations.push(`${slot.slotId}: raw/${slot.fileName} hashes to ${actual}`);
    else verifiedFiles.push(slot.slotId);
  }

  const acceptedRecords: string[] = [];
  const years = new Set<string>();
  let tl005BelowAlert = 0;
  let tl005AtOrAboveAlert = 0;
  const familiesWithInputs = new Set<string>();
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
    if (reads.length !== 2 || !filled(reads[0]?.reader) || !filled(reads[1]?.reader) || reads[0].reader === reads[1].reader) {
      problems.push('two reads by two different readers are required');
    } else {
      const names = spec.extractionFields.map((f: any) => f.field);
      for (const read of reads) {
        for (const extra of Object.keys(read.values ?? {}).filter((k) => !names.includes(k))) {
          problems.push(`${extra}: not an extraction field`);
        }
      }
      for (const name of names) {
        const [a, b] = reads.map((read) => read.values?.[name]);
        const own = [...new Set([...fieldProblems(name, a), ...fieldProblems(name, b)])];
        problems.push(...own);
        const figure = (e: any): string => JSON.stringify([e?.presence, sorted(e?.value ?? null), e?.unit ?? '']);
        if (own.length === 0 && figure(a) !== figure(b)) problems.push(`${name}: the two reads disagree`);
      }
    }
    if (problems.length > 0) {
      violations.push(...problems.map((p) => `record ${id}: ${p}`));
      continue;
    }
    acceptedRecords.push(id);
    years.add(slot.fiscalYear);
    /* TL-005 coverage from the W07 gross-debt components and the EBITDA, all PRESENT. */
    const first = reads[0].values;
    const grossDebt = GROSS_DEBT_COMPONENTS.every((c) => first[c]?.presence === 'PRESENT')
      ? GROSS_DEBT_COMPONENTS.reduce((sum, c) => sum + (first[c].value as number), 0)
      : null;
    if (grossDebt !== null && first.ebitda?.presence === 'PRESENT' && (first.ebitda.value as number) > 0) {
      if (grossDebt / (first.ebitda.value as number) < spec.floor.tl005LeverageAlert) tl005BelowAlert += 1;
      else tl005AtOrAboveAlert += 1;
    }
    for (const f of spec.extractionFields) {
      if (first[f.field]?.presence === 'PRESENT') for (const family of f.feeds) familiesWithInputs.add(family);
    }
  }

  const floor = spec.floor;
  const allFamilies = ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'];
  const floorShortfalls = [
    acceptedRecords.length < floor.observations ? `observations ${acceptedRecords.length}/${floor.observations}` : '',
    years.size < floor.fiscalYears ? `fiscal years ${years.size}/${floor.fiscalYears}` : '',
    tl005BelowAlert === 0 ? `TL-005 below ${floor.tl005LeverageAlert}x: 0` : '',
    tl005AtOrAboveAlert === 0 ? `TL-005 at/above ${floor.tl005LeverageAlert}x: 0` : '',
    ...allFamilies
      .filter((family) => !familiesWithInputs.has(family))
      .map((family) => `band family ${family}: no PRESENT input`),
  ].filter((x) => x !== '');

  return {
    violations,
    awaitingFiles,
    verifiedFiles,
    acceptedRecords,
    coverage: {
      observations: acceptedRecords.length,
      fiscalYears: [...years].sort(),
      tl005BelowAlert,
      tl005AtOrAboveAlert,
      bandFamiliesWithInputs: [...familiesWithInputs].sort(),
    },
    floorShortfalls,
  };
}
