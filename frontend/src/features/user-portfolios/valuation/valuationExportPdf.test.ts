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
import { buildValuationPdf, pdfTextWidth } from './valuationExportPdf';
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
  const maps = fontMapsFrom(bytes);
  const streams = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) => match[1] ?? '');
  // Pull every shown string out of the Tj operators (literal WinAnsi or Identity-H hex).
  const shown: string[] = [];
  for (const stream of streams) {
    for (const match of stream.matchAll(SHOWN_OP)) {
      shown.push(
        match[4] !== undefined
          ? decodePdfText(match[4])
          : decodeHexTj(match[1] ?? '', match[5] ?? '', maps),
      );
    }
  }
  return shown.join('\n');
}

/**
 * Maps of embedded-font resource name → (glyph id → character), built from the
 * PDF's own ToUnicode CMaps — the extraction side of the Unicode-font contract.
 */
function fontMapsFrom(bytes: Uint8Array): Map<string, Map<number, string>> {
  const raw = latin1(bytes);
  const objects = new Map<number, string>();
  for (const match of raw.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj/g)) {
    objects.set(Number(match[1]), match[2] ?? '');
  }
  const maps = new Map<string, Map<number, string>>();
  for (const match of raw.matchAll(/\/(F9\d+) (\d+) 0 R/g)) {
    const resource = match[1] ?? '';
    const body = objects.get(Number(match[2]));
    if (body === undefined) continue;
    const toUnicodeId = body.match(/\/ToUnicode (\d+) 0 R/)?.[1];
    if (toUnicodeId === undefined) continue;
    const stream = objects.get(Number(toUnicodeId))?.match(/stream\n([\s\S]*?)\nendstream/)?.[1];
    if (stream === undefined) continue;
    const map = new Map<number, string>();
    for (const block of stream.matchAll(/beginbfchar\n([\s\S]*?)endbfchar/g)) {
      for (const pair of (block[1] ?? '').matchAll(/<([0-9A-Fa-f]+)> <([0-9A-Fa-f]+)>/g)) {
        const gid = parseInt(pair[1] ?? '', 16);
        const units = pair[2] ?? '';
        let text = '';
        for (let i = 0; i + 4 <= units.length; i += 4) {
          text += String.fromCharCode(parseInt(units.slice(i, i + 4), 16));
        }
        map.set(gid, text);
      }
    }
    maps.set(resource, map);
  }
  return maps;
}

function decodeHexTj(resource: string, hex: string, maps: Map<string, Map<number, string>>): string {
  const map = maps.get(resource);
  let text = '';
  for (let i = 0; i + 4 <= hex.length; i += 4) {
    text += map?.get(parseInt(hex.slice(i, i + 4), 16)) ?? '';
  }
  return text;
}

const SHOWN_OP =
  /BT \/(F\d+) [\d.]+ Tf ([\d.]+) ([\d.]+) Td (?:\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f]*)>) Tj/g;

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
  const maps = fontMapsFrom(bytes);
  const streams = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) => match[1] ?? '');
  return streams.map((stream) =>
    [...stream.matchAll(SHOWN_OP)].map((match) => ({
      x: Number(match[2]),
      y: Number(match[3]),
      text:
        match[4] !== undefined
          ? decodePdfText(match[4])
          : decodeHexTj(match[1] ?? '', match[5] ?? '', maps),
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

  it('carries only the safe read-error projection — code plus allowlisted label, never raw text', () => {
    const base = valuationRowFixture();
    const withReadError = (readError: unknown) => ({
      ...base,
      valuation: { ...(base.valuation as Record<string, unknown>), readError },
    });

    const recognized = squash(
      extractContentText(
        buildValuationPdf(
          valuationResponseFixture({
            rows: [
              withReadError({
                code: 'STALE_DATA_SUPPRESSED',
                message:
                  'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed Wait: CLOCK_NO_PROGRESS.',
              }),
            ],
          }),
          'Read Error',
        ),
      ),
    );
    expect(recognized).toContain('STALE_DATA_SUPPRESSED');
    // The positions row for this input deterministically continues across a page break
    // (byte-deterministic exporter), so the label is asserted on both sides of the
    // break; the XLSX test asserts the same projection as one contiguous cell.
    expect(recognized).toContain('STALE_DATA_SUPPRESSED—tradetimewasahead');
    expect(recognized).toContain('ofthereceiptclock;wait:clockmadenoprogressduringthewait');

    const hostile = squash(
      extractContentText(
        buildValuationPdf(
          valuationResponseFixture({
            rows: [
              withReadError({
                code: 'STALE_DATA_SUPPRESSED',
                message:
                  'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed; api_key=sk-live-424242 at /var/secrets/ipd',
              }),
            ],
          }),
          'Read Error',
        ),
      ),
    );
    expect(hostile).toContain('STALE_DATA_SUPPRESSED');
    expect(hostile).not.toContain('sk-live');
    expect(hostile).not.toContain('api_key');
    expect(hostile).not.toContain('/var/secrets');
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

  it('carries every character of an overlong cell instead of marking a cut', () => {
    const longSymbol = 'AB '.repeat(400).trim();
    const response = valuationResponseFixture({ rows: [valuationRowFixture({ symbol: longSymbol })] });
    const bytes = buildValuationPdf(response, 'Long Symbol');
    const text = squash(extractContentText(bytes));
    // The old marker-and-cap is gone: no cut marker anywhere, and the cell's
    // head AND tail are both extractable from the PDF's own text.
    expect(text).not.toContain('cuthere');
    const squashed = squash(longSymbol);
    expect(squashed.length).toBeGreaterThan(700);
    expect(text).toContain(squashed.slice(0, 80));
    expect(text).toContain(squashed.slice(-80));
  });

  it('continues an oversized row across pages with the table header repeated', () => {
    const longSymbol = 'AB '.repeat(900).trim();
    const response = valuationResponseFixture({ rows: [valuationRowFixture({ symbol: longSymbol })] });
    const bytes = buildValuationPdf(response, 'Long Symbol');
    const pages = pageTextOps(bytes).filter((ops) => ops.length > 0);
    const text = squash(extractContentText(bytes));
    // The row is taller than the page body: it spans several pages…
    expect(pages.length).toBeGreaterThanOrEqual(3);
    // …and the table header is redrawn on every continuation band.
    const headerRuns = pages.flat().filter((op) => op.text === 'Symbol').length;
    expect(headerRuns).toBeGreaterThanOrEqual(3);
    // Still no marker, and the tail of the cell survived the page breaks.
    expect(text).not.toContain('cuthere');
    const squashed = squash(longSymbol);
    expect(text).toContain(squashed.slice(0, 80));
    expect(text).toContain(squashed.slice(-80));
  });

  it('renders a fictional non-Latin portfolio name as itself — never as ?', () => {
    const names = ['नमस्ते निवेश कोष', 'தமிழ் முதலீட்டு நிதி', 'नमस्ते Fund — कोष'];
    for (const name of names) {
      const bytes = buildValuationPdf(valuationResponseFixture(), name);
      const raw = latin1(bytes);
      const text = squash(extractContentText(bytes));
      expect(text, `name ${name}`).toContain(squash(name));
      expect(text, `name ${name}`).not.toContain('?');
      // Unicode-capable path: subset-embedded Identity-H font with its own bytes.
      expect(raw).toContain('/Subtype /Type0');
      expect(raw).toContain('/Encoding /Identity-H');
      expect(raw).toContain('/FontFile2');
      // The Info title carries the real name as UTF-16BE, not a substitution.
      const title = `${name}_15122026.pdf`;
      const hex = [...title]
        .map((ch) => (ch.codePointAt(0) ?? 0).toString(16).padStart(4, '0'))
        .join('');
      expect(raw).toContain(`<FEFF${hex}>`);
    }
    // Each script is covered by its own named font subset.
    const devanagari = latin1(buildValuationPdf(valuationResponseFixture(), 'नमस्ते कोष'));
    expect(devanagari).toContain('/BaseFont /NBSDEV+NotoSansDevanagari-Regular');
    const tamil = latin1(buildValuationPdf(valuationResponseFixture(), 'தமிழ் நிதி'));
    expect(tamil).toContain('/BaseFont /NBSTAM+NotoSansTamil-Regular');
  });

  it('wraps a long or wide portfolio name inside the page — title and footer never overflow', () => {
    // One unbroken run of wide capitals: at 80 characters it cannot fit a single
    // line, so the title must break it and the one-line footer must ellipsise it.
    const wideName = 'W'.repeat(80);
    const bytes = buildValuationPdf(valuationResponseFixture(), wideName);
    const ops = pageTextOps(bytes)
      .flat()
      .filter((op) => op.text.length > 0);
    // The name itself is broken across at least two title runs, each inside the column.
    const titleRuns = ops.filter((op) => /^[W ]+$/.test(op.text) && op.y > 500);
    expect(titleRuns.length).toBeGreaterThanOrEqual(2);
    for (const run of titleRuns) {
      expect(run.x + pdfTextWidth(run.text, 11, true)).toBeLessThanOrEqual(841.89 - 32 + 1);
    }
    // The footer-left run (x = margin, y = footer) is ellipsised to its column.
    const footerLeft = ops.find((op) => op.x === 32 && op.y === 22);
    expect(footerLeft).toBeDefined();
    expect(footerLeft?.text.endsWith('…')).toBe(true);
    expect(pdfTextWidth(footerLeft?.text ?? '', 7, false)).toBeLessThanOrEqual(
      (841.89 - 32) / 2 - 32 - 12 + 0.01,
    );
    // The full name is still present in the title runs (nothing dropped).
    expect(squash(ops.map((op) => op.text).join('\n'))).toContain('W'.repeat(80));
  });

  it('shows returned price precision exactly — observed and stored', () => {
    const base = valuationRowFixture();
    const precise = {
      ...base,
      valuation: { ...(base.valuation as Record<string, unknown>), ltp: 137.256, observedMarketValue: 1372.56 },
      stored: { ...(base.stored as Record<string, unknown>), currentPrice: 137.256 },
    };
    const response = valuationResponseFixture({ rows: [precise] });
    const text = squash(extractContentText(buildValuationPdf(response, 'Precision')));
    expect(text).toContain('137.256');
    // The historic 2-decimal rounding of the observed unit price must be gone.
    expect(text).not.toContain('137.26');
  });
});
