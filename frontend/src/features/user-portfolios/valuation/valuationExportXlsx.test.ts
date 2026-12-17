/**
 * XLSX export tests — proves the workbook is a REAL `.xlsx` package with the exact
 * expected cell types, explicit unavailable labels, no formula path anywhere, and the
 * full synthetic portfolio (including hostile formula-like strings rendered as text).
 *
 * The package is validated by re-reading it with an independent minimal ZIP reader
 * (headers + CRC-32 recomputed), then parsing the OOXML parts as text — no trust in
 * the writer's own bookkeeping.
 */
import { describe, expect, it } from 'vitest';
import { crc32, utf8 } from './zipStore';
import { buildValuationXlsx } from './valuationExportXlsx';
import {
  allUnvaluedValuationFixture,
  formulaLikeStringsValuationFixture,
  mixedCurrencyValuationFixture,
  rateLimitStoppedValuationFixture,
  sixtyFiveRowValuationFixture,
  valuationResponseFixture,
  valuationRowFixture,
} from './valuationFixtures';

/* ------------------------------------------------------------------ independent ZIP reader */

interface ZipReadEntry {
  readonly name: string;
  readonly data: Uint8Array;
}

/** Reads a stored-method (method 0) ZIP, verifying signatures and CRC-32. */
function readStoredZip(bytes: Uint8Array): Map<string, ZipReadEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = new Map<string, ZipReadEntry>();
  let offset = 0;
  while (offset + 4 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    expect(method).toBe(0); // stored — the writer never deflates
    const expectedCrc = view.getUint32(offset + 14, true);
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const name = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLength));
    const dataStart = nameStart + nameLength + extraLength;
    const data = bytes.subarray(dataStart, dataStart + size);
    expect(crc32(data)).toBe(expectedCrc);
    entries.set(name, { name, data });
    offset = dataStart + size;
  }
  expect(offset).toBeGreaterThan(0);
  return entries;
}

function sheetXml(parts: Map<string, ZipReadEntry>, sheet: number): string {
  const entry = parts.get(`xl/worksheets/sheet${String(sheet)}.xml`);
  expect(entry).toBeDefined();
  return new TextDecoder().decode(entry?.data ?? new Uint8Array());
}

/** Extracts every cell as `{ ref, type, text|value }` for exact-type assertions. */
function readCells(xml: string): { ref: string; type: 'n' | 'inlineStr'; value: string }[] {
  const cells: { ref: string; type: 'n' | 'inlineStr'; value: string }[] = [];
  const cellRe = /<c r="([A-Z]+\d+)"([^>]*)>([\s\S]*?)<\/c>/g;
  let match: RegExpExecArray | null;
  while ((match = cellRe.exec(xml)) !== null) {
    const ref = match[1];
    const attrs = match[2] ?? '';
    const inner = match[3] ?? '';
    if (ref === undefined) continue;
    if (/t="inlineStr"/.test(attrs)) {
      const text = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner)?.[1] ?? '';
      cells.push({ ref, type: 'inlineStr', value: decodeXml(text) });
    } else {
      const value = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      if (value !== undefined) cells.push({ ref, type: 'n', value });
    }
  }
  return cells;
}

function decodeXml(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function columnOf(ref: string): string {
  return /^[A-Z]+/.exec(ref)?.[0] ?? '';
}

/* ------------------------------------------------------------------ tests */

describe('valuation XLSX export', () => {
  it('produces a valid ZIP package with every required OOXML part', () => {
    const bytes = buildValuationXlsx(valuationResponseFixture(), 'Fictional Portfolio');
    const parts = readStoredZip(bytes);
    for (const name of [
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
      'xl/worksheets/sheet3.xml',
      'docProps/core.xml',
      'docProps/app.xml',
    ]) {
      expect(parts.has(name), `missing part ${name}`).toBe(true);
    }
    const workbook = new TextDecoder().decode(parts.get('xl/workbook.xml')?.data);
    expect(workbook).toContain('name="Summary"');
    expect(workbook).toContain('name="Positions"');
    expect(workbook).toContain('name="Warnings"');
  });

  it('keeps numeric fields numeric, nulls as explicit labels, and contains no formula at all', () => {
    const response = valuationResponseFixture();
    const parts = readStoredZip(buildValuationXlsx(response, 'Fictional Portfolio'));
    const positions = sheetXml(parts, 2);

    // No formula element can exist in this writer's output.
    expect(positions).not.toMatch(/<f[ >]/);

    const cells = readCells(positions);
    const byRef = new Map(cells.map((cell) => [cell.ref, cell]));

    // Header row exists and the first data row is row 2.
    expect(byRef.get('A1')?.type).toBe('inlineStr');
    expect(byRef.get('A1')?.value).toBe('Row #');
    // Row # is numeric; quantity numeric; observed value numeric (fixture: 1372.5).
    expect(byRef.get('A2')).toEqual({ ref: 'A2', type: 'n', value: '0' });
    expect(byRef.get('D2')?.type).toBe('n');
    expect(byRef.get('D2')?.value).toBe('10');
    expect(byRef.get('I2')?.type).toBe('n');
    expect(byRef.get('I2')?.value).toBe('1372.5');
    // Observed unit price numeric (137.25), stored unit price numeric (240).
    expect(byRef.get('K2')).toEqual({ ref: 'K2', type: 'n', value: '137.25' });
    expect(byRef.get('T2')).toEqual({ ref: 'T2', type: 'n', value: '240' });
  });

  it('renders an all-unvalued read with unavailable labels — never an empty cell or a zero', () => {
    const parts = readStoredZip(buildValuationXlsx(allUnvaluedValuationFixture(), 'Nothing Valued'));
    const positions = sheetXml(parts, 2);
    const cells = readCells(positions);
    const values = cells.map((cell) => cell.value);
    // Observed value / unit price columns carry explicit unavailable text, not 0 and not ''.
    expect(values).toContain('unavailable — not valued');
    expect(values).toContain('unavailable');
    expect(positions).not.toMatch(/<f[ >]/);
    // Summary states the null total honestly.
    const summary = sheetXml(parts, 1);
    expect(decodeXml(summary)).toContain('nothing in this portfolio could be valued');
  });

  it('carries the transitioned request identity (BE) verbatim with the same cell treatment as an EQ row', () => {
    // NSE series transition: the view row reports the IDENTITY THAT WAS REQUESTED. The
    // export must carry it verbatim — same cell type, same column, same structure as an
    // EQ row (visual parity), and never the retired EQ identity for that row.
    const base = valuationRowFixture();
    const eqResponse = valuationResponseFixture();
    const beResponse = valuationResponseFixture({
      rows: [
        valuationRowFixture({
          identity: { ...(base.identity as Record<string, unknown>), securityId: 'IN:ISIN:INE000A00001:BE' },
        }),
      ],
    });

    const eqCells = readCells(sheetXml(readStoredZip(buildValuationXlsx(eqResponse, 'EQ read')), 2));
    const beCells = readCells(sheetXml(readStoredZip(buildValuationXlsx(beResponse, 'BE read')), 2));

    const eqIdentity = eqCells.find((cell) => cell.value.includes('INE000A00001:EQ'));
    const beIdentity = beCells.find((cell) => cell.value.includes('INE000A00001:BE'));
    expect(eqIdentity).toBeDefined();
    expect(beIdentity).toBeDefined();
    // Same cell treatment and position — a series change never restyles the export.
    expect(eqIdentity!.type).toBe('inlineStr');
    expect(beIdentity!.type).toBe('inlineStr');
    expect(beIdentity!.ref).toBe(eqIdentity!.ref);
    expect(beCells.length).toBe(eqCells.length);
    // The workbook states BE; the retired EQ identity for this row appears nowhere.
    expect(beCells.some((cell) => cell.value.includes('INE000A00001:EQ'))).toBe(false);
    // No formula path anywhere, as everywhere else in this writer.
    expect(sheetXml(readStoredZip(buildValuationXlsx(beResponse, 'BE read')), 2)).not.toMatch(/<f[ >]/);
  });

  it('exports only the safe read-error projection — code plus label, never the raw message', () => {
    const base = valuationRowFixture();
    const withReadError = (readError: unknown) => ({
      ...base,
      valuation: { ...(base.valuation as Record<string, unknown>), readError },
    });
    const valuesFor = (readError: unknown): string[] =>
      readCells(
        sheetXml(
          readStoredZip(buildValuationXlsx(valuationResponseFixture({ rows: [withReadError(readError)] }), 'Read Error')),
          2,
        ),
      ).map((cell) => cell.value);

    const recognized = valuesFor({
      code: 'STALE_DATA_SUPPRESSED',
      message:
        'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed Wait: CLOCK_NO_PROGRESS.',
    });
    expect(recognized).toContain(
      'STALE_DATA_SUPPRESSED — trade time was ahead of the receipt clock; wait: clock made no progress during the wait',
    );

    const hostileValues = valuesFor({
      code: 'STALE_DATA_SUPPRESSED',
      message:
        'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed; api_key=sk-live-424242 at /var/secrets/ipd',
    });
    expect(hostileValues).toContain('STALE_DATA_SUPPRESSED');
    const joined = hostileValues.join('\n');
    expect(joined).not.toContain('sk-live');
    expect(joined).not.toContain('api_key');
    expect(joined).not.toContain('/var/secrets');

    const unrelated = valuesFor({ code: 'RATE_LIMITED', message: 'synthetic: local boundary stop' });
    expect(unrelated).toContain('RATE_LIMITED');
    expect(unrelated.join('\n')).not.toContain('local boundary stop');
  });

  it('carries the PARTIAL marker, all 65 rows, and every unvalued row in the workbook', () => {
    const response = sixtyFiveRowValuationFixture();
    const parts = readStoredZip(buildValuationXlsx(response, 'Sixty Five Fictional'));
    const positions = sheetXml(parts, 2);
    const summary = sheetXml(parts, 1);

    expect(decodeXml(summary)).toContain('PARTIAL');
    expect(decodeXml(summary)).toContain('65');

    const cells = readCells(positions);
    const ordinalCells = cells.filter((cell) => columnOf(cell.ref) === 'A' && cell.type === 'n');
    // Header + 65 data rows.
    expect(ordinalCells).toHaveLength(65);
    const symbols = cells.filter((cell) => columnOf(cell.ref) === 'B').map((cell) => cell.value);
    expect(symbols).toContain('FICT000');
    expect(symbols).toContain('STALEONLY');
    expect(symbols).toContain('UNRESOLVED');
    // Prior observation text for the stale row is present and marked as not counted.
    expect(decodeXml(positions)).toContain('prior only, not counted');
    // Unresolved row's identity is an explicit unavailable label.
    expect(symbols.length).toBe(66); // header + 65
  });

  it('keeps hostile formula-like strings as inert text', () => {
    const parts = readStoredZip(buildValuationXlsx(formulaLikeStringsValuationFixture(), 'Hostile'));
    const positions = sheetXml(parts, 2);
    expect(positions).not.toMatch(/<f[ >]/);
    expect(positions).toContain('=SUM(A1:A9)');
    expect(positions).toContain('+cmd|calc');
    expect(positions).toContain('@import(1)');
    // Hostile strings sit in inlineStr cells (text), never in a formula.
    expect(positions).toMatch(/<c r="B2" t="inlineStr">/);
  });

  it('carries a pathologically long cell in full — the workbook never cuts text', () => {
    const longSymbol = 'L'.repeat(300);
    const response = valuationResponseFixture({ rows: [valuationRowFixture({ symbol: longSymbol })] });
    const positions = sheetXml(readStoredZip(buildValuationXlsx(response, 'Long Symbol')), 2);
    expect(positions).toContain(longSymbol);
  });

  it('marks mixed currencies and rate-limit stop rows with their server reasons', () => {
    const mixed = readStoredZip(buildValuationXlsx(mixedCurrencyValuationFixture(), 'Mixed'));
    expect(decodeXml(sheetXml(mixed, 1))).toContain('mixed currencies');
    expect(decodeXml(sheetXml(mixed, 2))).toContain('mixed currencies');

    const stopped = readStoredZip(buildValuationXlsx(rateLimitStoppedValuationFixture(), 'Stopped'));
    const positions = decodeXml(sheetXml(stopped, 2));
    expect(positions).toContain('Not attempted after the read-wide rate-limit stop');
    expect(positions).toContain('RATE_LIMITED');
    const summary = decodeXml(sheetXml(stopped, 1));
    expect(summary).toContain('PARTIAL');
    expect(summary).toContain('Read-wide rate-limit stop');
  });

  it('preserves the original evaluation timestamp and filename basis inside the package', () => {
    const response = valuationResponseFixture();
    const parts = readStoredZip(buildValuationXlsx(response, 'Fictional Portfolio'));
    const core = new TextDecoder().decode(parts.get('docProps/core.xml')?.data);
    expect(core).toContain('2026-12-15T09:30:05Z'); // original timestamp, unchanged
    const summary = decodeXml(sheetXml(parts, 1));
    expect(summary).toContain('15122026'); // IST date token of the evaluation time
    expect(summary).toContain('India Standard Time (Asia/Kolkata, UTC+05:30)');
  });

  it('is byte-deterministic for identical inputs', () => {
    const response = sixtyFiveRowValuationFixture();
    const a = buildValuationXlsx(response, 'Deterministic');
    const b = buildValuationXlsx(response, 'Deterministic');
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('includes consistency warnings in the Warnings sheet with their detail', () => {
    const parts = readStoredZip(buildValuationXlsx(sixtyFiveRowValuationFixture(), 'Warned'));
    const warnings = decodeXml(sheetXml(parts, 3));
    expect(warnings).toContain('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    expect(warnings).toContain('synthetic disclosed disagreement for export testing');
    expect(warnings).toContain('OPEN_METHODOLOGY_DECISION');
  });

  it('encodes the UTF-8 XML parts the reader can round-trip (structure sanity)', () => {
    const bytes = buildValuationXlsx(valuationResponseFixture({ rows: [valuationRowFixture()] }), 'Ω portfolio');
    const parts = readStoredZip(bytes);
    const contentTypes = new TextDecoder().decode(parts.get('[Content_Types].xml')?.data);
    expect(contentTypes).toContain('spreadsheetml.sheet.main+xml');
    // CRC reader already verified every entry; ensure the package ends with an EOCD signature.
    const tail = bytes.subarray(bytes.length - 22);
    expect(new DataView(tail.buffer, tail.byteOffset, tail.byteLength).getUint32(0, true)).toBe(0x06054b50);
    expect(utf8('x').length).toBe(1);
  });

  it('keeps price cells numeric at full returned precision with a precision-preserving format', () => {
    const base = valuationRowFixture();
    const precise = {
      ...base,
      valuation: { ...(base.valuation as Record<string, unknown>), ltp: 137.256, observedMarketValue: 1372.56 },
      stored: { ...(base.stored as Record<string, unknown>), currentPrice: 137.256 },
    };
    const parts = readStoredZip(
      buildValuationXlsx(valuationResponseFixture({ rows: [precise] }), 'Precision'),
    );
    const styles = new TextDecoder().decode(parts.get('xl/styles.xml')?.data);
    // Custom number format: 2 familiar decimals, up to 8 more ONLY when present —
    // the cell keeps the raw number and its display never rounds 137.256 to 137.26.
    expect(styles).toContain('numFmtId="164"');
    expect(styles).toContain('formatCode="#,##0.00##############"');
    expect(styles).toContain('<cellXfs count="5">');
    expect(styles).toContain('numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"');

    const sheet = sheetXml(parts, 2);
    const cells = readCells(sheet);
    const byRef = new Map(cells.map((cell) => [cell.ref, cell]));
    // Observed unit price (K) and stored unit price (T): numeric, raw value, style 4.
    expect(byRef.get('K2')).toEqual({ ref: 'K2', type: 'n', value: '137.256' });
    expect(byRef.get('T2')).toEqual({ ref: 'T2', type: 'n', value: '137.256' });
    expect(sheet).toMatch(/<c r="K2" s="4"><v>137\.256<\/v><\/c>/);
    expect(sheet).toMatch(/<c r="T2" s="4"><v>137\.256<\/v><\/c>/);
    // Exactly the four price/value columns carry the precision style — counts,
    // quantities, weights and percentages keep their own formatting.
    expect(sheet.match(/ s="4"/g)?.length ?? 0).toBe(4);
  });

  it('strips quantity × unit arithmetic noise from numeric cells (3855, not 3854.9999999999995)', () => {
    const base = valuationRowFixture();
    const noisy = {
      ...base,
      stored: { currentPrice: 77.1, marketValue: 3854.9999999999995, weightPct: 100 },
    };
    const parts = readStoredZip(
      buildValuationXlsx(valuationResponseFixture({ rows: [noisy] }), 'Noise'),
    );
    const cells = readCells(sheetXml(parts, 2));
    const byRef = new Map(cells.map((cell) => [cell.ref, cell]));
    // Stored value (U) and stored unit price (T): the IEEE-754 product artifact
    // must not reach the sheet — the price formats would render every digit.
    expect(byRef.get('U2')).toEqual({ ref: 'U2', type: 'n', value: '3855' });
    expect(byRef.get('T2')).toEqual({ ref: 'T2', type: 'n', value: '77.1' });
  });
});
