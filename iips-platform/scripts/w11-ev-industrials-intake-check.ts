/**
 * Fail-closed custody check for the Industrials Issuer-2 E-06 intake. Read-only.
 *
 * Binds three records together and recomputes every hash from the bytes on disk:
 *   1. industrials-intake-worksheet.json (expected set + custody hashes, this bundle), 
 *   2. raw/ (the operator filings as pushed on evidence/industrials-intake-raw),
 *   3. intake-check-report.json (the push script's report, when present in the bundle).
 * Also verifies fresh R-6 BhavCopy coverage: for every primary-issuer periodEnd, an
 * extracted BhavCopy CSV dated within 7 days must exist in raw/bhavcopy (selectPrice rule).
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-industrials-intake-check.ts [bundleDir]
 *      [--worksheet <path>] [--report <path>]
 * Exit 1 on any violation. Expected-but-absent files are "awaited", not violations
 * (an incomplete intake is not a violation); hash/size/report mismatches are violations.
 * Nothing is scored, extracted or frozen by this check.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';

function sha256File(path: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolvePromise(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function readJson(path: string): any {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
}

/** Parse a BhavCopy filename date: cm31MAR2023… or …_YYYYMMDD_… → ISO date or null. */
function bhavcopyDate(fileName: string): string | null {
  const a = /(\d{4})(\d{2})(\d{2})/.exec(fileName);
  const b = /(\d{2})(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(\d{4})/i.exec(fileName);
  const months: Record<string, string> = { JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06', JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12' };
  if (b) return `${b[3]}-${months[b[2].toUpperCase()]}-${b[1]}`;
  if (a && /bhav/i.test(fileName)) return `${a[1]}-${a[2]}-${a[3]}`;
  return null;
}

function daysBetween(aIso: string, bIso: string): number {
  const ms = Math.abs(Date.parse(`${aIso}T00:00:00Z`) - Date.parse(`${bIso}T00:00:00Z`));
  return Math.round(ms / 86400000);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const bundleArg = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
  const bundleDir = resolve(bundleArg ?? resolve(__dirname, '../../evidence/real-issuer/W11-EV-INDUSTRIALS-INTAKE'));
  const opt = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const worksheetPath = resolve(opt('--worksheet') ?? resolve(bundleDir, 'industrials-intake-worksheet.json'));
  const reportPath = resolve(opt('--report') ?? resolve(bundleDir, 'intake-check-report.json'));
  const rawDir = resolve(bundleDir, 'raw');

  const violations: string[] = [];
  const verifiedFiles: string[] = [];
  const awaitingFiles: string[] = [];
  const recomputed = new Map<string, { sha256: string; bytes: number }>();

  if (!existsSync(worksheetPath)) {
    console.error(`FAIL — worksheet not found: ${worksheetPath}`);
    process.exit(1);
  }
  const worksheet = readJson(worksheetPath);

  const checkFile = async (relativeName: string, expectedSha: string | null, expectedBytes: number | null, label: string): Promise<void> => {
    const path = resolve(rawDir, relativeName);
    if (!existsSync(path)) {
      awaitingFiles.push(`${label}: ${relativeName}`);
      return;
    }
    const bytes = statSync(path).size;
    const sha256 = await sha256File(path);
    recomputed.set(relativeName.replace(/\\/g, '/'), { sha256, bytes });
    if (!expectedSha || expectedBytes === null) {
      violations.push(`${label} ${relativeName}: worksheet carries no custody hash (null) — custody not yet bound`);
      return;
    }
    if (bytes !== expectedBytes) violations.push(`${label} ${relativeName}: ${bytes} bytes, worksheet says ${expectedBytes}`);
    if (sha256 !== expectedSha.toLowerCase()) violations.push(`${label} ${relativeName}: SHA-256 mismatch (disk ${sha256}, worksheet ${expectedSha})`);
    if (bytes === expectedBytes && sha256 === expectedSha.toLowerCase()) verifiedFiles.push(relativeName);
  };

  for (const f of worksheet.expectedFiles ?? []) {
    await checkFile(f.name, f.sha256 ?? null, f.bytes ?? null, 'annual-report');
  }
  const bhavVerified: any[] = worksheet.bhavcopyRequirement?.verifiedFiles ?? [];
  for (const f of bhavVerified) {
    await checkFile(f.name, f.sha256 ?? null, f.bytes ?? null, 'bhavcopy');
  }
  if (bhavVerified.length === 0) violations.push('bhavcopy: worksheet carries no verifiedFiles — R-6 custody not yet bound');

  // Fresh R-6 coverage: each primary periodEnd needs a dated BhavCopy CSV within 7 days.
  const bhavCsvDates: { file: string; date: string }[] = [];
  const bhavDir = resolve(rawDir, 'bhavcopy');
  if (existsSync(bhavDir)) {
    for (const name of readdirSync(bhavDir)) {
      if (!name.toLowerCase().endsWith('.csv')) continue;
      const date = bhavcopyDate(name);
      if (date) bhavCsvDates.push({ file: name, date });
    }
  }
  for (const issuer of worksheet.primaryIssuers ?? []) {
    for (const periodEnd of issuer.fiscalYearEnds ?? []) {
      const covered = bhavCsvDates.some((d) => daysBetween(d.date, periodEnd) <= 7);
      if (!covered) violations.push(`R-6 coverage: no BhavCopy CSV within 7 days of ${issuer.name} periodEnd ${periodEnd}`);
    }
  }

  // Push-script report, when present in the bundle, must agree with recomputation.
  if (existsSync(reportPath)) {
    const report = readJson(reportPath);
    if (report.outcome !== 'PUSHED') violations.push(`report: outcome is '${report.outcome}', not PUSHED — custody requires a real push`);
    if ((report.problems ?? []).length > 0) violations.push(`report: carries ${report.problems.length} problem(s)`);
    const reported = new Map<string, any>();
    for (const f of report.files ?? []) reported.set(String(f.name).replace(/\\/g, '/'), f);
    if (reported.size !== recomputed.size) {
      violations.push(`report: ${reported.size} file(s) reported vs ${recomputed.size} recomputed (worksheet-bound set)`);
    }
    for (const [name, got] of recomputed) {
      const r = reported.get(name);
      if (!r) { violations.push(`report: ${name} not reported by the push script run`); continue; }
      if (r.sha256 !== got.sha256) violations.push(`report: ${name} SHA-256 differs from recomputation`);
      if (r.bytes !== got.bytes) violations.push(`report: ${name} byte count differs from recomputation`);
    }
  } else {
    console.log('report           : (absent from bundle — recomputation only)');
  }

  console.log(`files verified   : ${verifiedFiles.length}`);
  console.log(`files awaited    : ${awaitingFiles.length}`);
  for (const id of awaitingFiles) console.log(`  - ${id}`);
  console.log(`bhavcopy windows : ${bhavCsvDates.length} dated CSV(s) in raw/bhavcopy`);
  console.log(`observations     : ${verifiedFiles.filter((n) => n.endsWith('.pdf')).length} annual reports verified (nothing scored, nothing frozen)`);
  if (violations.length > 0) {
    console.error(`FAIL — ${violations.length} violation(s)`);
    for (const violation of violations) console.error(`  x ${violation}`);
    process.exit(1);
  }
  console.log('PASS — intake custody consistent (nothing scored, nothing frozen)');
}

main().catch((error) => {
  console.error(`FAIL — checker errored: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
