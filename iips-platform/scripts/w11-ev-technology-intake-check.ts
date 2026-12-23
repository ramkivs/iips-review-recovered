/**
 * Report the state of the Technology filing intake. Read-only: scores nothing, freezes nothing.
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-technology-intake-check.ts
 * Exit 1 on any violation. A missing disclosure is reported, not a violation.
 *
 * Raw files live on branch `evidence/technology-intake-raw`. If that commit is fetched, their hashes are
 * checked too; otherwise the check says so.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const intake = resolve(root, 'evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE');
const json = (path: string): any => JSON.parse(readFileSync(path, 'utf8'));
const worksheet = json(resolve(intake, 'technology-intake-worksheet.json'));
const extraction = json(resolve(intake, 'technology-extraction.json'));
const bands = json(
  resolve(__dirname, '../src/sector-engines/technology/technology-calibration-1.0.0.json'),
).bandScores;
const violations: string[] = [];

// 1. File hashes.
const { commit, path } = worksheet.corpusStatus.rawFiles;
const git = (...args: string[]): Buffer =>
  execFileSync('git', args, { cwd: root, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const files = [...worksheet.expectedFiles, ...worksheet.releaseFiles];
let hashState = `${files.length} files match`;
try {
  git('cat-file', '-e', `${commit}^{commit}`);
  for (const file of files) {
    const sha = createHash('sha256').update(git('show', `${commit}:${path}${file.fileName}`)).digest('hex');
    if (sha !== file.sha256) violations.push(`${file.fileName}: SHA-256 differs from the worksheet`);
  }
} catch {
  hashState = 'NOT CHECKED (run: git fetch --depth=1 origin evidence/technology-intake-raw)';
}

// 2. Both reads agree on every field.
let presentCount = 0;
type Metrics = Record<string, Record<string, number | string>>;
const metrics: Metrics = {};
const bounded: string[] = [];
for (const record of extraction.records) {
  const [one, two] = record.reads.map((read: any) => read.values);
  for (const field of new Set([...Object.keys(one), ...Object.keys(two)])) {
    if (one[field]?.presence !== two[field]?.presence || one[field]?.value !== two[field]?.value) {
      violations.push(`${record.slotId}.${field}: the two reads differ`);
    }
    if (one[field]?.presence === 'PRESENT') presentCount += 1;
  }

  // A figure read from a results release must name a file on the hashed list.
  for (const [field, cell] of Object.entries<any>(one)) {
    for (const name of [cell.document, ...(cell.quarters ?? []).map((q: any) => q.document)]) {
      if (name !== undefined && !files.some((file: any) => file.fileName === name)) {
        violations.push(`${record.slotId}.${field}: ${name} is not a listed file`);
      }
    }
  }

  // Tech Mahindra publishes the top-10 share by quarter only. The year's ten largest customers cannot exceed the
  // revenue-weighted average of the quarterly shares, so that average (at the top of its rounding) is an upper bound.
  const topTen = one.topTenCustomersPct;
  if (topTen.presence === 'UPPER_BOUND') {
    const total = topTen.quarters.reduce((sum: number, q: any) => sum + q.revenue, 0);
    const bound = topTen.quarters.reduce((sum: number, q: any) => sum + (q.topTenPct + 0.05) * q.revenue, 0) / total;
    if (total !== one.revenueFromOperations.value) violations.push(`${record.slotId}: quarterly revenue does not add up to the year`);
    if (Math.abs(bound - topTen.value) > 0.005) violations.push(`${record.slotId}: top-10 upper bound recomputes to ${bound}`);
    bounded.push(record.slotId);
  }

  // 3. Metrics. A nil counts as zero; a missing input leaves the metric missing.
  const v = (field: string): number =>
    one[field].presence === 'PRESENT' ? one[field].value : one[field].presence === 'NIL_BY_DISCLOSURE' ? 0 : NaN;
  const [, symbol, year] = record.slotId.split('-');
  const perUnit = one.revenueFromOperations.unit === 'INR crore' ? 1e7 : 1e6;
  const shares = v('sharesOutstanding') * (one.sharesOutstanding.unit === 'million shares' ? 1e6 : 1);
  const marketCap = (shares * extraction.closingPrices[symbol][year].close) / perUnit;
  const revenue = v('revenueFromOperations');
  const ebitda = v('profitBeforeTax') + v('financeCosts') + v('depreciationAndAmortisation');
  const debt =
    v('borrowingsCurrent') + v('borrowingsNonCurrent') + v('leaseLiabilitiesCurrent') + v('leaseLiabilitiesNonCurrent');
  const enterpriseValue =
    marketCap + debt - v('cashAndCashEquivalents') - v('currentInvestments') + v('nonControllingInterest') +
    v('preferenceCapital') - v('associatesAndJointVentures');
  const raw: Record<string, number> = {
    'TM-001 ebitdaMargin': (100 * ebitda) / revenue,
    'TM-002 revenueGrowth': 100 * (revenue / v('priorYearRevenueFromOperations') - 1),
    'TM-003 debtEbitda': debt / ebitda,
    'TM-004 evEbitda': enterpriseValue / ebitda,
    'TM-005 fcfYield': (100 * (v('operatingCashFlow') - v('capitalExpenditure'))) / marketCap,
    'TM-008 grossMargin': 100 * (1 - v('costOfSales') / revenue),
    'TM-009 rdIntensity': (100 * (v('rdExpenseRecognised') + v('rdDevelopmentCapitalised'))) / revenue,
    'TM-010 topTenCustomers': topTen.presence === 'UPPER_BOUND' ? topTen.value : v('topTenCustomersPct'),
    'TM-011 capexIntensity': (100 * v('capitalExpenditure')) / revenue,
  };
  metrics[record.slotId] = Object.fromEntries(
    Object.entries(raw).map(([name, value]) => [
      name,
      Number.isFinite(value) ? value : 'missing',
    ]),
  );
}

// 4. Band coverage: a family is covered when its values fall on both sides of at least one threshold.
const bandOf = (family: string, value: number): number =>
  bands[family].findIndex((band: any[]) =>
    band[0] === 'lt' ? value < band[1] : band[0] === 'gte' ? value >= band[1] : value >= band[1] && value < band[2],
  );
console.log(`file hashes : ${hashState}`);
console.log(`two reads   : ${presentCount} printed figures in ${extraction.records.length} observations`);
for (const [slot, row] of Object.entries(metrics)) {
  console.log(
    slot.padEnd(21) +
      Object.entries(row).map(([n, x]) => `${n.split(' ')[1]}=${n.startsWith('TM-010') && bounded.includes(slot) ? 'at most ' : ''}${typeof x === 'number' ? x.toFixed(2) : x}`).join('  '),
  );
}
console.log('\nobservations per band, low value to high');
for (const name of Object.keys(Object.values(metrics)[0])) {
  if (name.startsWith('TM-009')) continue; // left out of the IT services score, decision of 2026-12-23
  const family = name.split(' ')[0];
  const values = Object.values(metrics).map((row) => row[name]);
  const counts: number[] = bands[family].map(
    (_: unknown, i: number) => values.filter((x) => typeof x === 'number' && bandOf(family, x) === i).length,
  );
  const missing = Object.entries(metrics).filter(([, row]) => row[name] === 'missing').map(([slot]) => slot.slice(5));
  console.log(
    `  ${name.padEnd(24)} ${counts.join(' / ').padEnd(16)} ${counts.filter((n) => n > 0).length > 1 ? 'covered' : 'ONE-SIDED'}` +
      (missing.length > 0 ? `; missing: ${missing.join(', ')}` : ''),
  );
}
console.log('\nTM-006 recurringRevenue, TM-007 nrr: not disclosed by any issuer; TM-012 usageGrowth: unscored\nTM-009 rdIntensity: left out of the IT services score (decision of 2026-12-23)');
if (violations.length > 0) {
  for (const violation of violations) console.error(`  x ${violation}`);
  process.exit(1);
}
console.log('PASS (nothing scored, nothing frozen)');
