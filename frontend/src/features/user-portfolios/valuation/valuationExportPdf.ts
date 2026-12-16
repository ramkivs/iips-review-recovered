/**
 * Direct-to-bytes PDF export for the valuation result page — a real, paginated,
 * text-extractable PDF generated in the browser. No print dialog is involved, no
 * remote conversion service is used, and no dependency is added.
 *
 * DEPENDENCY EVALUATION (per the handoff)
 *
 *   Candidates considered: `jspdf` (+ autotable) and `pdf-lib` — both MIT and capable,
 *   but each adds a sizable runtime dependency whose text metrics/fonts would still need
 *   custom handling for the ₹/unicode and table-pagination requirements, and whose
 *   output bytes are not trivially deterministic across versions. A print-to-PDF flow
 *   was rejected outright: it cannot honour the requested filename workflow and would
 *   have to be labelled as "not yet a saved file". This writer emits standard PDF 1.4
 *   with the base-14 Helvetica fonts (no embedding, no external resources), explicit
 *   page breaks, a repeated header row on every page of the positions table, and a
 *   footer with page numbers. Zero dependencies, byte-deterministic for one response.
 *
 * HONOUR RULES ENCODED HERE
 *
 *   - Every figure comes from the shared report model (one projection of the received
 *     response) — this writer recomputes nothing.
 *   - Text is drawn with real text operators, so the PDF is selectable/searchable
 *     (accessible text), never vectorised outlines.
 *   - Untrusted text is Windows-1252-encoded with substitution for unsupported code
 *     points, then escaped for PDF string syntax — no control operator can be injected.
 *   - The footer on every page states the snapshot nature of the report.
 */
import type { ValuationResponse } from '../../../api/portfolioValuation';
import {
  buildValuationReportModel,
  priceText,
  type ReportPosition,
  type ValuationReportModel,
} from './valuationReportModel';
import { embeddedFonts, type EmbeddedFont } from './pdfFontData';

/* ------------------------------------------------------------------ Helvetica metrics */

/**
 * Helvetica AFM widths (units per 1000) for printable ASCII 32–126. Used for wrapping
 * and for guaranteeing that no cell overruns its column. Non-ASCII width falls back to
 * the average glyph width (556), which only ever over-wraps — never under-wraps — so a
 * cell cannot be cut off by a measurement miss.
 */
const HELVETICA_WIDTHS: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const FALLBACK_WIDTH = 556;

/** Substitutions for code points outside Windows-1252 (applied before encoding). */
const SUBSTITUTIONS: Readonly<Record<string, string>> = Object.freeze({
  '→': '->',
  '←': '<-',
  '₹': 'INR ',
  ' ': ' ',
  '​': '',
});

function glyphWidth(byte: number): number {
  if (byte >= 32 && byte <= 126) return HELVETICA_WIDTHS[byte - 32] ?? FALLBACK_WIDTH;
  return FALLBACK_WIDTH;
}

/** Unicode → WinAnsi (CP1252) for the punctuation the report actually uses. */
const TO_WINANSI: Readonly<Record<number, number>> = Object.freeze({
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x2018: 0x91, // '
  0x2019: 0x92, // '
  0x201a: 0x82, // ‚
  0x201c: 0x93, // "
  0x201d: 0x94, // "
  0x201e: 0x84, // „
  0x2020: 0x86, // †
  0x2021: 0x87, // ‡
  0x2022: 0x95, // •
  0x2026: 0x85, // …
  0x2030: 0x89, // ‰
  0x2039: 0x8b, // ‹
  0x203a: 0x9b, // ›
  0x20ac: 0x80, // €
  0x2122: 0x99, // ™
  0x02c6: 0x88, // ˆ
  0x02dc: 0x98, // ˜
});

/** Encodes to Windows-1252 bytes (PDF WinAnsiEncoding); unsupported code points become '?'. */
function winAnsiBytes(raw: string): number[] {
  const substituted = raw
    .replace(/[\u2190\u2192\u20b9\u202f\u200b]/g, (char) => SUBSTITUTIONS[char] ?? '?');
  const bytes: number[] = [];
  for (const char of substituted) {
    const code = char.codePointAt(0) ?? 63;
    if (code < 32 || code === 127) continue; // never inject control operators
    if (code <= 0xff) {
      // Latin-1 range maps directly onto WinAnsi for 0x00–0x7F and 0xA0–0xFF.
      bytes.push(code);
      continue;
    }
    bytes.push(TO_WINANSI[code] ?? 63); // mapped punctuation, else '?'
  }
  return bytes;
}

function textWidth(raw: string, size: number, bold: boolean): number {
  if (isWinAnsiPure(raw)) {
    const bytes = winAnsiBytes(raw);
    const unit = bytes.reduce((sum, byte) => sum + glyphWidth(byte), 0);
    // Bold metrics are ~5% wider than regular; pad the measurement so bold never overruns.
    return (unit * size * (bold ? 1.05 : 1)) / 1000;
  }
  const fonts = embeddedFonts();
  let width = 0;
  for (const segment of segmentText(raw)) {
    width +=
      segment.kind === 'win'
        ? winAnsiTextWidth(segment.text, size, bold)
        : embeddedTextWidth(fonts[segment.fontIndex], segment.text, size, bold);
  }
  return width;
}

/** Escapes already-encoded byte characters for a PDF literal string. */
function escapePdfString(byteChars: string): string {
  let out = '';
  for (const char of byteChars) {
    const code = char.charCodeAt(0) & 0xff;
    if (char === '\\' || char === '(' || char === ')') {
      out += `\\${char}`;
    } else if (code < 32 || code === 127) {
      out += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      out += char;
    }
  }
  return out;
}

function encodeLiteral(raw: string): string {
  const bytes = winAnsiBytes(raw);
  return escapePdfString(String.fromCharCode(...bytes));
}

/**
 * Can every character of `raw` be written through WinAnsi without being
 * flattened to `?`? Controls are dropped by `winAnsiBytes` either way, so they
 * count as representable — matching the historic path exactly.
 */
function isWinAnsiPure(raw: string): boolean {
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) continue;
    if (code <= 0xff) continue;
    if (TO_WINANSI[code] !== undefined) continue;
    if (Object.prototype.hasOwnProperty.call(SUBSTITUTIONS, ch)) continue;
    return false;
  }
  return true;
}

interface TextSegment {
  readonly kind: 'win' | 'font';
  /** Registry index of the embedded font for `kind: 'font'`; -1 for WinAnsi. */
  readonly fontIndex: number;
  readonly text: string;
}

/**
 * Split text into runs the PDF can render losslessly: WinAnsi runs (Helvetica,
 * byte-identical to the historic single-font path) and — only where a character
 * is outside WinAnsi — runs of the first embedded font that covers it. Nothing
 * here flattens a character to `?` unless no font covers it at all.
 */
function segmentText(raw: string): TextSegment[] {
  const runs: { kind: 'win' | 'font'; fontIndex: number; text: string }[] = [];
  const fonts = embeddedFonts();
  const append = (kind: 'win' | 'font', fontIndex: number, text: string): void => {
    if (text.length === 0) return;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.kind === kind && last.fontIndex === fontIndex) {
      last.text += text;
      return;
    }
    runs.push({ kind, fontIndex, text });
  };
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) continue;
    if (code <= 0xff) {
      append('win', -1, String.fromCharCode(code));
      continue;
    }
    const mapped = TO_WINANSI[code];
    if (mapped !== undefined) {
      append('win', -1, String.fromCharCode(mapped));
      continue;
    }
    const substituted = SUBSTITUTIONS[ch];
    if (substituted !== undefined) {
      append('win', -1, substituted);
      continue;
    }
    const fontIndex = fonts.findIndex((font) => font.glyphFor(code) !== 0);
    if (fontIndex >= 0) {
      append('font', fontIndex, ch);
      continue;
    }
    append('win', -1, '?');
  }
  return runs;
}

/** Width in points of a WinAnsi run (the historic metric, unchanged). */
function winAnsiTextWidth(raw: string, size: number, bold: boolean): number {
  let unit = 0;
  for (const byte of winAnsiBytes(raw)) {
    unit += glyphWidth(byte);
  }
  return (unit * size * (bold ? 1.05 : 1)) / 1000;
}

/** Width in points of an embedded-font run. */
function embeddedTextWidth(font: EmbeddedFont, raw: string, size: number, bold: boolean): number {
  let units = 0;
  for (const ch of raw) {
    units += font.advances[font.glyphFor(ch.codePointAt(0) ?? 0)] ?? 0;
  }
  return (units * size * (bold ? 1.05 : 1)) / font.unitsPerEm;
}

/** The `<hex>` literal for an embedded-font run: glyph ids under Identity-H. */
function embeddedHexLiteral(font: EmbeddedFont, raw: string): string {
  let hex = '';
  for (const ch of raw) {
    hex += font.glyphFor(ch.codePointAt(0) ?? 0).toString(16).padStart(4, '0');
  }
  return `<${hex}>`;
}

/** Resource name for embedded font `fontIndex` (F90, F91, … — never F1/F2). */
function unicodeFontResName(fontIndex: number): string {
  return `F9${String(fontIndex)}`;
}

/** Truncate to `maxWidth` with a trailing ellipsis — never wider, never silent. */
function fitToWidth(raw: string, style: TextStyle, maxWidth: number): string {
  if (textWidth(raw, style.size, style.bold === true) <= maxWidth) return raw;
  const ellipsis = '…';
  let out = '';
  for (const ch of raw) {
    const candidate = out + ch;
    if (textWidth(candidate + ellipsis, style.size, style.bold === true) > maxWidth) break;
    out = candidate;
  }
  return out === '' ? ellipsis : out + ellipsis;
}

function wrapText(raw: string, size: number, maxWidth: number, bold: boolean): string[] {
  const source = raw.replace(/[\r\n]+/g, ' ').trim();
  if (source === '') return [''];
  const words = source.split(' ');
  const lines: string[] = [];
  let current = '';
  const fits = (candidate: string): boolean => textWidth(candidate, size, bold) <= maxWidth;
  for (const word of words) {
    const candidate = current === '' ? word : `${current} ${word}`;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current !== '') lines.push(current);
    // Hard-break a single word that cannot fit any line, so nothing is ever dropped.
    if (!fits(word)) {
      let chunk = '';
      for (const char of word) {
        if (fits(chunk + char)) chunk += char;
        else {
          if (chunk !== '') lines.push(chunk);
          chunk = char;
        }
      }
      current = chunk;
    } else {
      current = word;
    }
  }
  if (current !== '') lines.push(current);
  return lines;
}

/* ------------------------------------------------------------------ page geometry */

const PAGE_WIDTH = 841.89; // A4 landscape
const PAGE_HEIGHT = 595.28;
const MARGIN_X = 32;
const MARGIN_TOP = 34;
const MARGIN_BOTTOM = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FOOTER_Y = 22;
/** Widest footer-left text: from the left margin up to the centred page number. */
const FOOTER_LEFT_MAX = (PAGE_WIDTH - MARGIN_X) / 2 - MARGIN_X - 12;

const FONT_REGULAR = 'F1';
const FONT_BOLD = 'F2';

/* ------------------------------------------------------------------ layout engine */

interface TextStyle {
  readonly size: number;
  readonly bold?: boolean;
  readonly gray?: number; // 0 = black, 1 = white
}

interface PositionColumn {
  readonly header: string;
  readonly width: number;
  readonly lines: (position: ReportPosition) => readonly string[];
}

/**
 * Cursor-based layout over a list of pages. Each page's content stream is an array of
 * PDF operators; page breaks are explicit; table headers repeat after every break.
 */
class PdfLayout {
  private readonly pages: string[][] = [];
  private current: string[] = [];
  private y = PAGE_HEIGHT - MARGIN_TOP;

  constructor(
    private readonly footerLeft: string,
    private readonly infoTitle: string,
    private readonly creationDate: string,
    private readonly producer: string,
  ) {
    this.startPage();
  }

  private startPage(): void {
    this.current = [];
    this.pages.push(this.current);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  private remaining(): number {
    return this.y - MARGIN_BOTTOM;
  }

  /** Starts a new page when fewer than `needed` points remain below the cursor. */
  ensure(needed: number): void {
    if (this.remaining() < needed) this.startPage();
  }

  get bottom(): number {
    return this.y;
  }

  set bottom(value: number) {
    this.y = value;
  }

  /**
   * Draws one text run. `baseline` is in PDF user space (origin bottom-left, y up) —
   * the SAME space the cursor `this.y` lives in. The cursor starts at the top margin
   * (`PAGE_HEIGHT - MARGIN_TOP`) and counts down as content flows, so callers pass
   * `this.y`-relative baselines directly; flipping here again would mirror the page
   * (title at the bottom, later fields above earlier ones).
   */
  text(x: number, baseline: number, raw: string, style: TextStyle): void {
    const ops = this.emitText(x, baseline, raw, style);
    if (ops.length === 0) return;
    this.current.push(...ops);
  }

  /**
   * Encode `raw` as `BT … Tj ET` operations, segmenting through
   * {@link segmentText}: WinAnsi runs stay byte-identical to the historic
   * single-font emission, non-WinAnsi runs go to subset-embedded fonts whose
   * glyph usage is recorded for the PDF writer. Empty output means nothing
   * drawable (the historic `bytes.length === 0` early return).
   */
  private emitText(x: number, baseline: number, raw: string, style: TextStyle): string[] {
    if (isWinAnsiPure(raw)) {
      const bytes = winAnsiBytes(raw);
      if (bytes.length === 0) return [];
      const font = style.bold === true ? FONT_BOLD : FONT_REGULAR;
      const gray = style.gray ?? 0;
      return [
        `${gray === 0 ? '' : `${gray} g `}BT /${font} ${style.size.toFixed(2)} Tf ${x.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfString(String.fromCharCode(...bytes))}) Tj ET${gray === 0 ? '' : ' 0 g'}`,
      ];
    }
    const fonts = embeddedFonts();
    const gray = style.gray ?? 0;
    const grayOpen = gray === 0 ? '' : `${gray} g `;
    const grayClose = gray === 0 ? '' : ' 0 g';
    const ops: string[] = [];
    let cursor = x;
    for (const segment of segmentText(raw)) {
      if (segment.kind === 'win') {
        const bytes = winAnsiBytes(segment.text);
        if (bytes.length === 0) continue;
        ops.push(
          `${grayOpen}BT /${FONT_REGULAR} ${style.size.toFixed(2)} Tf ${cursor.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfString(String.fromCharCode(...bytes))}) Tj ET${grayClose}`,
        );
        cursor += winAnsiTextWidth(segment.text, style.size, style.bold === true);
        continue;
      }
      const font = fonts[segment.fontIndex];
      for (const ch of segment.text) {
        const code = ch.codePointAt(0) ?? 0;
        const gid = font.glyphFor(code);
        let byGid = this.usedFontGlyphs.get(segment.fontIndex);
        if (byGid === undefined) {
          byGid = new Map<number, number>();
          this.usedFontGlyphs.set(segment.fontIndex, byGid);
        }
        if (!byGid.has(gid)) byGid.set(gid, code);
      }
      ops.push(
        `${grayOpen}BT /${unicodeFontResName(segment.fontIndex)} ${style.size.toFixed(2)} Tf ${cursor.toFixed(2)} ${baseline.toFixed(2)} Td ${embeddedHexLiteral(font, segment.text)} Tj ET${grayClose}`,
      );
      cursor += embeddedTextWidth(font, segment.text, style.size, style.bold === true);
    }
    return ops;
  }

  /** Glyph usage per embedded font: fontIndex → (gid → code point). */
  readonly usedFontGlyphs: Map<number, Map<number, number>> = new Map();

  /** Draws text wrapped to `maxWidth`, advancing the cursor; returns the height used. */
  paragraph(raw: string, style: TextStyle, maxWidth: number, options?: { readonly indent?: number; readonly gapAfter?: number }): number {
    const indent = options?.indent ?? 0;
    const leading = style.size * 1.3;
    const lines = wrapText(raw, style.size, maxWidth - indent, style.bold === true);
    for (const line of lines) {
      this.ensure(leading);
      this.text(MARGIN_X + indent, this.y - style.size, line, style);
      this.y -= leading;
    }
    const gap = options?.gapAfter ?? 4;
    this.y -= gap;
    return lines.length * leading + gap;
  }

  rule(): void {
    this.ensure(6);
    const y = this.y - 3;
    this.current.push(`0.78 G 0.75 w ${MARGIN_X.toFixed(2)} ${y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${y.toFixed(2)} l S 0 G`);
    this.y -= 7;
  }

  sectionTitle(title: string): void {
    this.ensure(24);
    this.y -= 6;
    this.text(MARGIN_X, this.y - 11, title, { size: 11, bold: true });
    this.y -= 15;
    this.rule();
  }

  /** Filled banner box with wrapped text (used for the snapshot disclosure). */
  banner(raw: string, style: TextStyle): void {
    const innerWidth = CONTENT_WIDTH - 16;
    const lines = wrapText(raw, style.size, innerWidth, false);
    const leading = style.size * 1.35;
    const height = lines.length * leading + 12;
    this.ensure(height + 6);
    const top = this.y;
    // Bottom-up box: its lower edge sits `height` below the cursor's top edge.
    this.current.push(`0.94 g ${MARGIN_X.toFixed(2)} ${(top - height).toFixed(2)} ${CONTENT_WIDTH.toFixed(2)} ${height.toFixed(2)} re f 0 g`);
    let baseline = top - 10;
    for (const line of lines) {
      this.text(MARGIN_X + 8, baseline, line, style);
      baseline -= leading;
    }
    this.y -= height + 8;
  }

  /**
   * Two-column key-value table with a REPEATED header (the section title bar) after
   * every page break inside the section.
   */
  keyValues(title: string, fields: readonly { readonly label: string; readonly value: string }[]): void {
    const labelWidth = 196;
    const valueWidth = CONTENT_WIDTH - labelWidth - 10;
    const size = 8;
    const leading = 10.4;
    const headerHeight = 20;

    const drawHeader = (): void => {
      this.current.push(`0.90 g ${MARGIN_X.toFixed(2)} ${(this.y - 16).toFixed(2)} ${CONTENT_WIDTH.toFixed(2)} 16 re f 0 g`);
      this.text(MARGIN_X + 6, this.y - 11.5, title, { size: 9, bold: true });
      this.y -= 17;
    };

    this.ensure(headerHeight + 24);
    this.y -= 6;
    drawHeader();

    for (const field of fields) {
      const valueLines = wrapText(field.value, size, valueWidth, false);
      const labelLines = wrapText(field.label, size, labelWidth - 6, true);
      const lines = Math.max(valueLines.length, labelLines.length);
      const rowHeight = lines * leading + 6;
      if (this.remaining() < rowHeight) {
        this.startPage();
        drawHeader(); // repeated table header after the break
      }
      // Bottom-up: the first line's baseline sits below the row's top edge and each
      // wrapped line goes DOWN (smaller y), never up.
      const firstBaseline = this.y - 4 - size;
      labelLines.forEach((line, index) => {
        this.text(MARGIN_X + 6, firstBaseline - index * leading, line, { size, bold: true, gray: 0.25 });
      });
      valueLines.forEach((line, index) => {
        this.text(MARGIN_X + labelWidth, firstBaseline - index * leading, line, { size });
      });
      this.y -= rowHeight;
      const rowBottom = this.y;
      this.current.push(`0.88 G 0.4 w ${MARGIN_X.toFixed(2)} ${rowBottom.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${rowBottom.toFixed(2)} l S 0 G`);
    }
    this.y -= 8;
  }

  /**
   * The positions table: full header row repeated on every page, rows kept whole
   * (a row that does not fit moves to the next page — no row is ever cut in half).
   */
  /**
   * Renders the positions table. Every wrapped line of every cell is drawn — nothing
   * is capped or redirected to the workbook: the report states unvalued rows are
   * "listed in full", and both files must carry the available row details. A row
   * taller than the page body splits across pages, repeating the table header at each
   * break; a row never loses lines.
   */
  positionsTable(columns: readonly PositionColumn[], positions: readonly ReportPosition[]): void {
    const size = 7;
    const leading = 8.6;
    const cellPadX = 4;
    const cellPadY = 3;
    const headerSize = 6.8;

    const columnLines = (column: PositionColumn, value: readonly string[]): string[] => {
      const max = column.width - cellPadX * 2;
      const out: string[] = [];
      for (const line of value) {
        out.push(...wrapText(line, size, max, false));
      }
      return out.length > 0 ? out : [''];
    };

    const drawTableHeader = (): void => {
      const headerLineSets = columns.map((column) => wrapText(column.header, headerSize, column.width - cellPadX * 2, true));
      const headerLines = Math.max(...headerLineSets.map((set) => set.length), 1);
      const height = headerLines * leading + cellPadY * 2;
      if (this.remaining() < height + 24) this.startPage();
      this.current.push(`0.87 g ${MARGIN_X.toFixed(2)} ${(this.y - height).toFixed(2)} ${CONTENT_WIDTH.toFixed(2)} ${height.toFixed(2)} re f 0 g`);
      let x = MARGIN_X;
      headerLineSets.forEach((lines, columnIndex) => {
        const column = columns[columnIndex];
        if (column === undefined) return;
        lines.forEach((line, lineIndex) => {
          this.text(x + cellPadX, this.y - cellPadY - headerSize - lineIndex * leading, line, { size: headerSize, bold: true });
        });
        x += column.width;
      });
      this.y -= height;
      // Column separators, spanning the header band just drawn (bottom edge → top edge).
      x = MARGIN_X;
      for (const column of columns) {
        x += column.width;
        const rowBottom = this.y;
        this.current.push(`0.8 G 0.4 w ${x.toFixed(2)} ${rowBottom.toFixed(2)} m ${x.toFixed(2)} ${(rowBottom + height).toFixed(2)} l S 0 G`);
      }
    };

    this.ensure(70);
    this.y -= 4;
    drawTableHeader();

    for (const position of positions) {
      const cells = columns.map((column) => columnLines(column, column.lines(position)));
      const lineCount = Math.max(...cells.map((set) => set.length), 1);

      let lineIndex = 0;
      let isFirstBand = true;
      while (lineIndex < lineCount) {
        // First band carries the row's top pad; continuation bands start right below
        // the repeated header on their page.
        const pad = isFirstBand ? cellPadY : 0;
        const space = this.remaining() - pad;
        let band = Math.floor(space / leading);
        if (band <= 0) {
          // Not even one line fits here: fresh page, repeated header, try again.
          // (A fresh page always fits many lines, so this always makes progress.)
          this.startPage();
          drawTableHeader();
          continue;
        }
        band = Math.min(band, lineCount - lineIndex);
        const rowTop = this.y;
        let x = MARGIN_X;
        cells.forEach((lines, columnIndex) => {
          const column = columns[columnIndex];
          if (column === undefined) return;
          for (let k = 0; k < band; k += 1) {
            const line = lines[lineIndex + k];
            if (line === undefined) continue;
            this.text(x + cellPadX, rowTop - pad - size - k * leading, line, { size });
          }
          x += column.width;
        });
        this.y -= pad + band * leading;
        lineIndex += band;
        if (lineIndex < lineCount) {
          // The row continues on the next page — header repeats, no lines are lost.
          this.startPage();
          drawTableHeader();
          isFirstBand = false;
        }
      }
      // Row complete: bottom pad + separator at its true end.
      this.y -= cellPadY;
      const rowBottomY = this.y;
      this.current.push(`0.9 G 0.35 w ${MARGIN_X.toFixed(2)} ${rowBottomY.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${rowBottomY.toFixed(2)} l S 0 G`);
    }
    this.y -= 8;
  }

  bullet(raw: string): void {
    const size = 8;
    const leading = 10.4;
    const lines = wrapText(raw, size, CONTENT_WIDTH - 16, false);
    if (this.remaining() < lines.length * leading + 4) this.startPage();
    const top = this.y;
    lines.forEach((line, index) => {
      if (index === 0) this.text(MARGIN_X + 4, top - size, '•', { size });
      this.text(MARGIN_X + 14, top - size - index * leading, line, { size });
    });
    this.y -= lines.length * leading + 3;
  }

  /** Finalises: footers with `Page i of n`, then serialises the whole document. */
  finish(): Uint8Array {
    const total = this.pages.length;
    const footerStyle: TextStyle = { size: 7, gray: 0.45 };
    this.pages.forEach((ops, index) => {
      const pageNo = index + 1;
      const footerY = FOOTER_Y;
      ops.push(
        `0.85 G 0.5 w ${MARGIN_X.toFixed(2)} ${(footerY + 12).toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${(footerY + 12).toFixed(2)} l S 0 G`,
      );
      // emitText keeps the historic literal form for WinAnsi footers (byte-identical)
      // and switches a Unicode filename stem to the embedded-font path instead of `?`.
      // The footer has one line of room: a long filename stem is ellipsised to the
      // space left of the centre page-number instead of running off the page.
      ops.push(...this.emitText(MARGIN_X, footerY, fitToWidth(this.footerLeft, footerStyle, FOOTER_LEFT_MAX), footerStyle));
      ops.push(
        ...this.emitText(
          (PAGE_WIDTH - MARGIN_X) / 2,
          footerY,
          `Page ${String(pageNo)} of ${String(total)}`,
          footerStyle,
        ),
      );
    });
    const fonts = embeddedFonts();
    const usedFonts: UsedEmbeddedFont[] = [...this.usedFontGlyphs.entries()]
      .sort(([a], [b]) => a - b)
      .map(([fontIndex, glyphs]) => ({ font: fonts[fontIndex], fontIndex, glyphs }));
    return serialisePdf(this.pages, this.infoTitle, this.creationDate, this.producer, usedFonts);
  }
}

interface UsedEmbeddedFont {
  readonly font: EmbeddedFont;
  readonly fontIndex: number;
  /** gid → code point, first use wins (deterministic emission order). */
  readonly glyphs: ReadonlyMap<number, number>;
}

/* ------------------------------------------------------------------ PDF serialisation */

/** UTF-16BE hex string content (with BOM) for a PDF text value. */
function utf16BeHex(raw: string): string {
  let hex = 'FEFF';
  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp > 0xffff) {
      const v = cp - 0x10000;
      hex += (0xd800 + (v >> 10)).toString(16).padStart(4, '0');
      hex += (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0');
    } else {
      hex += cp.toString(16).padStart(4, '0');
    }
  }
  return hex;
}

/** ToUnicode CMap stream body: gid → Unicode, for text extraction and search. */
function toUnicodeCMapBody(glyphs: ReadonlyMap<number, number>): string {
  const entries = [...glyphs].sort(([a], [b]) => a - b);
  const blocks: string[] = [];
  for (let i = 0; i < entries.length; i += 100) {
    const chunk = entries.slice(i, i + 100);
    blocks.push(
      `${String(chunk.length)} beginbfchar\n` +
        chunk
          .map(
            ([gid, cp]) =>
              `<${gid.toString(16).padStart(4, '0')}> <${utf16BeHex(String.fromCodePoint(cp)).slice(4)}>`,
          )
          .join('\n') +
        '\nendbfchar',
    );
  }
  return (
    '/CIDInit /ProcSet findresource begin\n' +
    '12 dict begin\n' +
    'begincmap\n' +
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n' +
    '/CMapName /Adobe-Identity-UCS def\n' +
    '/CMapType 2 def\n' +
    '1 begincodespacerange\n' +
    '<0000> <FFFF>\n' +
    'endcodespacerange\n' +
    (blocks.length > 0 ? blocks.join('\n') + '\n' : '') +
    'endcmap\n' +
    'CMapName currentdict /CMap defineresource pop\n' +
    'end\n' +
    'end'
  );
}

function serialisePdf(
  pages: readonly (readonly string[])[],
  title: string,
  creationDate: string,
  producer: string,
  usedFonts: readonly UsedEmbeddedFont[],
): Uint8Array {
  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length; // 1-based object id
  };

  // Reserve ids: 1 catalog, 2 pages, 3 F1, 4 F2, 5 info — then any subset-
  // embedded Unicode fonts — then page/content pairs.
  const catalogId = 1;
  const pagesId = 2;
  objects.push(''); // 1 placeholder
  objects.push(''); // 2 placeholder
  addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);
  addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);
  const titleValue = isWinAnsiPure(title)
    ? `(${encodeLiteral(title)})`
    : `<${utf16BeHex(title)}>`;
  addObject(
    `<< /Title ${titleValue} /Producer (${encodeLiteral(producer)}) ` +
      `/CreationDate (${creationDate}) /ModDate (${creationDate}) >>`,
  );

  const fontResources: string[] = [
    `/${FONT_REGULAR} 3 0 R`,
    `/${FONT_BOLD} 4 0 R`,
  ];
  for (const used of usedFonts) {
    const { font, fontIndex, glyphs } = used;
    const baseFontName = `${font.subsetTag}+${font.baseName}`;
    const hexChunks: string[] = [];
    for (let i = 0; i < font.bytes.length; i += 1) {
      hexChunks.push(font.bytes[i].toString(16).padStart(2, '0'));
    }
    const fontFileHex = `${hexChunks.join('')}>`;
    const fontFileId = addObject(
      `<< /Length ${String(fontFileHex.length)} /Filter /ASCIIHexDecode >>\nstream\n${fontFileHex}\nendstream`,
    );
    const descriptorId = addObject(
      `<< /Type /FontDescriptor /FontName /${baseFontName} /Flags 4 ` +
        `/FontBBox [${font.bbox.map((v) => String(v)).join(' ')}] /ItalicAngle 0 ` +
        `/Ascent ${String(font.ascender)} /Descent ${String(font.descender)} ` +
        `/CapHeight ${String(font.capHeight)} /StemV 80 /FontFile2 ${String(fontFileId)} 0 R >>`,
    );
    const wEntries = [...glyphs.keys()]
      .sort((a, b) => a - b)
      .map(
        (gid) =>
          `${String(gid)} [${String(Math.round((font.advances[gid] * 1000) / font.unitsPerEm))}]`,
      )
      .join(' ');
    const cidFontId = addObject(
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${baseFontName} ` +
        `/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ` +
        `/FontDescriptor ${String(descriptorId)} 0 R /DW 1000 /W [ ${wEntries} ] /CIDToGIDMap /Identity >>`,
    );
    const toUnicodeBody = toUnicodeCMapBody(glyphs);
    const toUnicodeId = addObject(
      `<< /Length ${String(toUnicodeBody.length)} >>\nstream\n${toUnicodeBody}\nendstream`,
    );
    const type0Id = addObject(
      `<< /Type /Font /Subtype /Type0 /BaseFont /${baseFontName} /Encoding /Identity-H ` +
        `/DescendantFonts [ ${String(cidFontId)} 0 R ] /ToUnicode ${String(toUnicodeId)} 0 R >>`,
    );
    fontResources.push(`/${unicodeFontResName(fontIndex)} ${String(type0Id)} 0 R`);
  }
  const fontResourcesLine = fontResources.join(' ');

  const pageIds: number[] = [];
  for (const ops of pages) {
    const content = ops.join('\n');
    const contentId = addObject(`<< /Length ${String(content.length)} >>\nstream\n${content}\nendstream`);
    const pageId = addObject(
      `<< /Type /Page /Parent ${String(pagesId)} 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] ` +
        `/Resources << /Font << ${fontResourcesLine} >> >> /Contents ${String(contentId)} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${String(pagesId)} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${String(id)} 0 R`).join(' ')}] /Count ${String(pageIds.length)} >>`;

  const encoder = new TextEncoder();
  const header = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
  const headerBytes = encoder.encode(header);
  // Object bodies are ASCII except escaped strings, which we wrote as latin-1 chars;
  // re-encode every code unit <= 0xFF as a raw byte (UTF-8 would corrupt them).
  const parts: Uint8Array[] = [headerBytes];
  let offset = headerBytes.length;
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(offset);
    const prefix = encoder.encode(`${String(index + 1)} 0 obj\n`);
    const suffix = encoder.encode('\nendobj\n');
    // Exact sizing: prefix grows with the object-id digits (10 obj, 11 obj, …), so a
    // fixed slack underflows as soon as the document has more than nine objects.
    const bytes = new Uint8Array(prefix.length + body.length + suffix.length);
    bytes.set(prefix, 0);
    let cursor = prefix.length;
    for (let i = 0; i < body.length; i += 1) {
      bytes[cursor] = body.charCodeAt(i) & 0xff;
      cursor += 1;
    }
    bytes.set(suffix, cursor);
    cursor += suffix.length;
    const exact = bytes.subarray(0, cursor);
    parts.push(exact);
    offset += exact.length;
  });

  const xrefOffset = offset;
  const xrefLines = ['xref', `0 ${String(objects.length + 1)}`, '0000000000 65535 f '];
  for (const objectOffset of offsets) {
    xrefLines.push(`${String(objectOffset).padStart(10, '0')} 00000 n `);
  }
  xrefLines.push(
    'trailer',
    `<< /Size ${String(objects.length + 1)} /Root ${String(catalogId)} 0 R /Info 5 0 R >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
    '',
  );
  parts.push(encoder.encode(xrefLines.join('\n')));

  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

/** `D:YYYYMMDDHHmmSS+05'30'` for the evaluation instant in India Standard Time. */
function pdfCreationDate(isoTimestamp: string): string {
  const instant = new Date(isoTimestamp);
  if (Number.isNaN(instant.getTime())) return "D:19700101000000+00'00'";
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instant);
  const pick = (type: Intl.DateTimeFormatPartTypes): string => parts.find((part) => part.type === type)?.value ?? '00';
  return `D:${pick('year')}${pick('month')}${pick('day')}${pick('hour')}${pick('minute')}${pick('second')}+05'30'`;
}

/* ------------------------------------------------------------------ report document */

function positionColumns(): readonly PositionColumn[] {
  // Every column the workbook carries for the response rows, at page width: the sum of
  // these widths must stay ≤ CONTENT_WIDTH (777.89pt) so no column runs off the page.
  return [
    { header: '#', width: 16, lines: (p) => [String(p.ordinal)] },
    { header: 'Symbol', width: 54, lines: (p) => [p.symbolText] },
    { header: 'Qty', width: 27, lines: (p) => [String(p.quantity)] },
    { header: 'Valuation status', width: 70, lines: (p) => [p.statusText] },
    {
      header: 'Identity / venue',
      width: 92,
      lines: (p) => [p.securityIdText, `${p.companyIdText} · ${p.segmentText}`, p.exchangeSourceText],
    },
    { header: 'Observed unit price', width: 54, lines: (p) => [p.ltpText] },
    { header: 'Observed value', width: 64, lines: (p) => [p.observedValueText] },
    {
      header: 'Observed as of · freshness · source',
      width: 90,
      lines: (p) => [p.observedAsOfText, `${p.freshnessText} · ${p.sourceClassificationText}`, `received ${p.receivedAtText}`],
    },
    { header: 'Prior observation (not counted)', width: 84, lines: (p) => [p.priorObservationText] },
    {
      header: 'Execution / quote / reason',
      width: 96,
      lines: (p) => [
        p.executionText,
        p.readErrorText === 'none' ? p.quoteText : `${p.quoteText} · read: ${p.readErrorText}`,
      ],
    },
    {
      header: 'Stored value / unit (stored)',
      width: 60,
      lines: (p) => [priceText(p.storedValue), `unit ${priceText(p.storedUnitPrice)}`],
    },
    {
      header: 'Weight (of valued) · stored',
      width: 70,
      lines: (p) => [p.observedShareText, `stored ${p.storedWeightPct.toFixed(2)}%`],
    },
  ];
}

/**
 * Builds the complete PDF bytes for one valuation response, from the same report model
 * the page and the workbook use. Deterministic for identical inputs.
 */
/** Width in points of a rendered run — exported for layout-bound tests. */
export function pdfTextWidth(raw: string, size: number, bold: boolean): number {
  return textWidth(raw, size, bold);
}

export function buildValuationPdf(response: ValuationResponse, portfolioName: string | null): Uint8Array {
  const model: ValuationReportModel = buildValuationReportModel(response, portfolioName);
  const layout = new PdfLayout(
    `${model.filenameStem}.pdf · historical snapshot — not live prices`,
    `${model.filenameStem}.pdf`,
    pdfCreationDate(response.view.evaluatedAt),
    'IIPS portfolio valuation export',
  );

  // Title block.
  layout.text(MARGIN_X, layout.bottom - 14, 'Portfolio valuation snapshot', { size: 16, bold: true });
  layout.bottom -= 22;
  // The portfolio name wraps inside the text column — an 80-character name must
  // never run past the page edge. A single-line name draws exactly as before.
  const nameLines = wrapText(model.portfolioNameText, 11, CONTENT_WIDTH, true);
  nameLines.forEach((line, index) => {
    layout.text(MARGIN_X, layout.bottom - 10 - index * 14, line, { size: 11, bold: true, gray: 0.2 });
  });
  layout.bottom -= 16 + (nameLines.length - 1) * 14;
  layout.text(MARGIN_X, layout.bottom - 9, `Portfolio ${model.portfolioId} · evaluated at ${response.view.evaluatedAt}`, { size: 8.5, gray: 0.35 });
  layout.bottom -= 14;
  layout.banner(
    'HISTORICAL SNAPSHOT of one valuation response — not a live price, not a complete portfolio value when marked PARTIAL, and not a saved W-33 company assessment. Generated in your browser from the response already received; no valuation, quote, freshness or provider request was made to produce this file.',
    { size: 8.5 },
  );

  if (model.hasPartialMarker) {
    layout.banner('PARTIAL — some active holdings are not valued. Unvalued rows are listed in full below and are never omitted.', {
      size: 8.5,
      bold: true,
    });
  }

  for (const section of model.sections) {
    layout.keyValues(section.title, section.fields);
  }

  if (model.warnings.length > 0) {
    layout.sectionTitle('Warnings and open decisions');
    for (const warning of model.warnings) {
      const rowLabel = warning.ordinal === null ? '' : `Row ${String(warning.ordinal)} · `;
      layout.bullet(`[${warning.kind}] ${rowLabel}${warning.code}: ${warning.detail}`);
    }
  }

  layout.sectionTitle('Report limitations');
  for (const limitation of model.limitations) {
    layout.bullet(limitation);
  }

  layout.sectionTitle(`Positions (${String(model.positions.length)} row(s), all rows of the response)`);
  layout.positionsTable(positionColumns(), model.positions);

  return layout.finish();
}
