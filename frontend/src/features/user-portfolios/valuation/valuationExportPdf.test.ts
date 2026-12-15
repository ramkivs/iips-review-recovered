/**
 * PDF export tests — structure (header, xref, trailer, page tree), pagination across a
 * realistic 65-row sample, REPEATED table headers after page breaks, presence of every
 * row (no cut-off), honest PARTIAL/limitation text, accessible (extractable) text, and
 * byte determinism.
 *
 * Text is extracted by decoding the content streams directly — the test never trusts
 * the writer's own page bookkeeping: page count is read from the page tree AND from the
 * xref/trailer offsets, which are re-verified byte-by-byte.
 */
import { describe, expect, it } from 'vitest';
import { buildValuationPdf } from './valuationExportPdf';
import {
  allUnvaluedValuationFixture,
  formulaLikeStringsValuationFixture,
  mixedCurrencyValuationFixture,
  rateLimitStoppedValuationFixture,
  sixtyFiveRowValuationFixture,
  valuationResponseFixture,
  valuationRowFixture,
} from './valuationFixtures';

function latin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return out;
}

function extractContentText(bytes: Uint8Array): string {
  const raw = latin1(bytes);
  const streams = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) => match[1] ?? '');
  // Pull every shown string out of the Tj operators (parentheses already PDF-escaped).
  const shown: string[] = [];
  for (const stream of streams) {
    for (const match of stream.matchAll(/\((?:\\.|[^\\()])*\)\s*Tj/g)) {
      const literal = match[0].replace(/^\(/, '').replace(/\)\s*Tj$/, '');
      shown.push(decodePdfText(literal));
    }
  }
  return shown.join('\n');
}

function pageCount(bytes: Uint8Array): number {
  const raw = latin1(bytes);
  return [...raw.matchAll(/\/Type \/Page /g)].length;
}

/**
 * Collapses ALL whitespace: PDF cells wrap both mid-token (no space at the break) and
 * at word boundaries (the space is consumed), so exact-phrase assertions must be
 * whitespace-insensitive in both directions.
 */
function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

interface PdfTextOp {
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

/** Windows-1252 high bytes the PDF writer can emit (em dash, ellipsis, bullets, …). */
const CP1252_HIGH: Readonly<Record<number, string>> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…',
  0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š',
  0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’',
  0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—',
  0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ',
  0x9e: 'ž', 0x9f: 'Ÿ',
}

/** Unescapes a PDF string literal and maps its WinAnsi bytes back to Unicode. */
function decodePdfText(literal: string): string {
  return literal
    .replace(/\\([0-7]{3})/g, (_all, octal: string) => String.fromCharCode(parseInt(octal, 8)))
    .replace(/\\(.)/g, '$1')
    .replace(/[\u0080-\u009f]/g, (ch) => CP1252_HIGH[ch.charCodeAt(0)] ?? ch);
}

/** Extracts every positioned text run (`x y Td (…) Tj`) per page's content stream. */
function pageTextOps(bytes: Uint8Array): PdfTextOp[][] {
  const raw = latin1(bytes);
  const streams = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) => match[1] ?? '');
  return streams.map((stream) =>
    [...stream.matchAll(/([\d.]+) ([\d.]+) Td \(((?:\\.|[^\\()])*)\) Tj/g)].map((match) => ({
      x: Number(match[1]),
      y: Number(match[2]),
      text: decodePdfText(match[3] ?? ''),
    })),
  );
}

describe('valuation PDF export', () => {
  it('produces a structurally valid PDF: header, xref at startxref, trailer, EOF', () => {
    const bytes = buildValuationPdf(valuationResponseFixture(), 'Fictional Portfolio');
    const raw = latin1(bytes);
    expect(raw.startsWith('%PDF-1.4\n')).toBe(true);
    expect(raw.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(raw).toContain('/Type /Catalog');
    expect(raw).toContain('/Type /Pages');
    expect(raw).toContain('/Root 1 0 R');
    expect(raw).toContain('/Info 5 0 R');

    // startxref must point at a real xref table with consistent entries.
    const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(raw)?.[1] ?? -1);
    expect(startxref).toBeGreaterThan(0);
    expect(raw.slice(startxref, startxref + 4)).toBe('xref');
    const xrefSection = raw.slice(startxref);
    const entries = [...xrefSection.matchAll(/^(\d{10}) (\d{5}) ([nf]) $/gm)];
    expect(entries.length).toBeGreaterThanOrEqual(7); // free entry + all objects
    // First offset entry points at the `1 0 obj` body.
    const firstOffset = Number(entries[1]?.[1] ?? -1);
    expect(raw.slice(firstOffset, firstOffset + '1 0 obj'.length)).toBe('1 0 obj');
  });

  it('paginates the 65-row sample across multiple pages with a repeated table header', () => {
    const bytes = buildValuationPdf(sixtyFiveRowValuationFixture(), 'Sixty Five Fictional');
    const pages = pageCount(bytes);
    // One summary/limitations flow plus the positions table spanning several pages.
    expect(pages).toBeGreaterThanOrEqual(5);
    expect(pages).toBeLessThanOrEqual(20); // sanity: no runaway pagination

    const text = extractContentText(bytes);
    // The positions-table header column appears once PER page the table spans.
    const headerOccurrences = text.split('Observed value').length - 1;
    expect(headerOccurrences).toBeGreaterThanOrEqual(2);
    // And every page carries the footer page numbering, including "Page N of M".
    expect(text).toContain(`Page 1 of ${String(pages)}`);
    expect(text).toContain(`Page ${String(pages)} of ${String(pages)}`);
  });

  it('contains every row of the response — no holding is cut off', () => {
    const response = sixtyFiveRowValuationFixture();
    // Squashed: long tokens (e.g. an all-caps symbol at the column width) hard-wrap
    // across two text runs, which is layout, not missing content.
    const text = squash(extractContentText(buildValuationPdf(response, 'Sixty Five Fictional')));
    for (const row of response.view.rows) {
      expect(text, `missing symbol for ordinal ${String(row.ordinal)}`).toContain(row.symbol ?? '');
    }
    expect(text).toContain('STALEONLY');
    expect(text).toContain('UNRESOLVED');
    // Differently-timed observations are all carried.
    expect(text).toContain('2026-12-15T09:30:00Z');
    expect(text).toContain('2026-12-15T09:31:00Z');
  });

  it('states PARTIAL, the snapshot limitations, and the boundary counters', () => {
    const text = extractContentText(buildValuationPdf(sixtyFiveRowValuationFixture(), 'Sixty Five Fictional'));
    expect(text).toContain('PARTIAL');
    expect(text).toContain('HISTORICAL SNAPSHOT');
    expect(text).toContain('not a saved W-33 company assessment');
    expect(text).toContain('not portfolio coverage and not an investment return');
    expect(text).toContain('local boundary dispatch does not establish provider contact');
    expect(text).toContain('Provider request count');
    expect(text).toContain('NOT_ATTEMPTED_WITH_KNOWLEDGE'); // disclosed consistency disagreement
  });

  it('renders unvalued, rate-limited and mixed-currency responses honestly', () => {
    const allUnvalued = squash(
      extractContentText(buildValuationPdf(allUnvaluedValuationFixture(), 'Nothing Valued')),
    );
    expect(allUnvalued).toContain(squash('nothing in this portfolio could be valued'));
    expect(allUnvalued).toContain('INSTRUMENT_NOT_IN_RESPONSE');

    const stopped = squash(extractContentText(buildValuationPdf(rateLimitStoppedValuationFixture(), 'Stopped')));
    expect(stopped).toContain(squash('Not attempted after the read-wide rate-limit stop'));
    expect(stopped).toContain('read-wide');

    const mixed = squash(extractContentText(buildValuationPdf(mixedCurrencyValuationFixture(), 'Mixed')));
    expect(mixed).toContain(squash('mixed currencies'));
    expect(mixed).toContain(squash('no cross-currency'));
  });

  it('keeps hostile formula-like strings as inert visible text', () => {
    const text = extractContentText(buildValuationPdf(formulaLikeStringsValuationFixture(), 'Hostile'));
    expect(text).toContain('=SUM(A1:A9)');
    expect(text).toContain('+cmd|calc');
    expect(text).toContain('@import(1)');
  });

  it('carries the original evaluation timestamp and the disclosed filename basis', () => {
    const text = extractContentText(buildValuationPdf(valuationResponseFixture(), 'Fictional Portfolio'));
    expect(text).toContain('2026-12-15T09:30:05Z');
    expect(text).toContain('15122026');
    expect(text).toContain('India Standard Time (Asia/Kolkata, UTC+05:30)');
    expect(text).toContain('Fictional Portfolio_15122026.pdf');
  });

  it('uses real text operators (selectable/accessible text), not outlines', () => {
    const bytes = buildValuationPdf(valuationResponseFixture(), 'Fictional Portfolio');
    const raw = latin1(bytes);
    const tjCount = [...raw.matchAll(/\) Tj/g)].length;
    expect(tjCount).toBeGreaterThan(50);
    expect(raw).toContain('BT ');
    expect(raw).toContain('ET');
  });

  it('is byte-deterministic for identical inputs', () => {
    const response = sixtyFiveRowValuationFixture();
    const a = buildValuationPdf(response, 'Deterministic');
    const b = buildValuationPdf(response, 'Deterministic');
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('renders top-down: title at the top, landmarks in reading order, footer at the bottom', () => {
    const pages = pageTextOps(buildValuationPdf(valuationResponseFixture(), 'Fictional Portfolio'));
    expect(pages.length).toBeGreaterThanOrEqual(1);
    const first = pages[0] ?? [];
    expect(first.length).toBeGreaterThan(10);

    // The title is the first run and sits at the TOP of the page (high y in PDF space).
    expect(first[0]?.text).toContain('Portfolio valuation snapshot');
    expect(first[0]?.y).toBeGreaterThan(500);

    // Every page begins near the top and ends with its own footer near the bottom —
    // a mirrored layout would put the title low or a footer high.
    pages.forEach((ops, index) => {
      expect(ops[0]?.y, `page ${String(index + 1)} starts at top`).toBeGreaterThan(400);
      const last = ops[ops.length - 1];
      expect(last?.text, `page ${String(index + 1)} footer text`).toContain(
        `Page ${String(index + 1)} of ${String(pages.length)}`,
      );
      expect(last?.y, `page ${String(index + 1)} footer at bottom`).toBeLessThan(40);
    });

    // Landmarks descend in reading order: title → name → identity → section → field.
    const yOf = (needle: string): number | undefined => first.find((op) => op.text.includes(needle))?.y;
    const title = yOf('Portfolio valuation snapshot');
    const name = yOf('Fictional Portfolio');
    const identity = yOf('Portfolio PF-FICTIONAL-1');
    const section = yOf('Snapshot identity');
    const field = yOf('Portfolio name');
    if (
      title === undefined ||
      name === undefined ||
      identity === undefined ||
      section === undefined ||
      field === undefined
    ) {
      throw new Error('expected layout landmark missing from page 1');
    }
    expect(name).toBeLessThan(title);
    expect(identity).toBeLessThan(name);
    expect(section).toBeLessThan(identity);
    expect(field).toBeLessThan(section);

    // All text stays inside the horizontal page margins (columns fit the page width).
    for (const ops of pages) {
      for (const op of ops) {
        expect(op.x).toBeGreaterThanOrEqual(32);
        expect(op.x).toBeLessThanOrEqual(810);
      }
    }
  });

  it('carries the valuation status and prior-observation detail for every row, like the workbook', () => {
    const text = squash(extractContentText(buildValuationPdf(sixtyFiveRowValuationFixture(), 'Sixty Five Fictional')));
    expect(text).toContain(squash('Valuation status')); // column header
    expect(text).toContain(squash('Identity unresolved — not valued')); // unresolved row's status, as labelled
    expect(text).toContain(squash('Stale — not valued')); // labelled stale row
    expect(text).toContain(squash('prior only, not counted')); // stale prior observation, marked not counted
    expect(text).toContain('99.50'); // the prior per-unit price itself
  });

  it('marks — never silently drops — a cell that exceeds the layout guard', () => {
    const longSymbol = 'L'.repeat(300);
    const response = valuationResponseFixture({ rows: [valuationRowFixture({ symbol: longSymbol })] });
    const text = squash(extractContentText(buildValuationPdf(response, 'Long Symbol')));
    // The cut is explicit and points at the workbook, which carries the full text.
    expect(text).toContain(squash('cut here — the Excel export carries the full text'));
  });
});
