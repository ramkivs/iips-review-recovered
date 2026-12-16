/**
 * Embedded TrueType font data for the valuation PDF.
 *
 * The PDF writer normally emits WinAnsi text through the built-in Helvetica
 * fonts, but WinAnsi cannot represent every character a portfolio name may
 * legitimately contain (Indian scripts among them) — those characters used to
 * be flattened to `?`, making the PDF disagree with the result page and the
 * workbook about what the portfolio is called. When a report text run contains
 * a character outside WinAnsi, the writer switches that run to a subset-
 * embedded Unicode font from this registry (Identity-H, `ToUnicode` CMap for
 * text extraction), so the PDF renders and extracts the SAME characters the
 * other surfaces show.
 *
 * Fonts are parsed lazily: a report made only of WinAnsi text never pays for
 * it. The base64 payloads in `./fonts/` carry the unmodified TTF bytes of
 * Noto Sans Devanagari / Noto Sans Tamil Regular (SIL OFL 1.1 — see
 * `./fonts/FONT-LICENSES.md`); only the glyph subsets a report actually uses
 * are embedded in the PDF itself.
 *
 * No dependencies, no network, no build-time asset pipeline: plain TypeScript
 * with synchronous base64 decoding.
 */

import { NOTOSANSDEVANAGARI_REGULAR_BASE64 } from './fonts/fontDataNotoSansDevanagari';
import { NOTOSANSTAMIL_REGULAR_BASE64 } from './fonts/fontDataNotoSansTamil';

export interface EmbeddedFont {
  /** Six unique uppercase letters + `+` prefix for the subset BaseFont name. */
  readonly subsetTag: string;
  /** PostScript-ish name of the source font, e.g. `NotoSansDevanagari-Regular`. */
  readonly baseName: string;
  /** The complete, unmodified TTF bytes. */
  readonly bytes: Uint8Array;
  readonly unitsPerEm: number;
  /** FontBBox in font units: [xMin, yMin, xMax, yMax]. */
  readonly bbox: readonly [number, number, number, number];
  readonly ascender: number;
  readonly descender: number;
  readonly capHeight: number;
  readonly numGlyphs: number;
  /** hmtx advances in font units, indexed by glyph id. */
  readonly advances: Uint16Array;
  /** Glyph id for a code point; 0 (`.notdef`) means "not covered". */
  glyphFor(codePoint: number): number;
}

interface CmapLookup {
  /** Format 12 groups: (startChar, endChar, startGlyph) triples, sorted. */
  readonly groups12: Uint32Array | null;
  /** Format 4 segment arrays. */
  readonly ends4: Uint16Array | null;
  readonly starts4: Uint16Array | null;
  readonly deltas4: Int16Array | null;
  readonly rangeOffs4: Uint16Array | null;
  readonly rangeBase4: number;
}

const FONT_SOURCES: readonly {
  readonly baseName: string;
  readonly subsetTag: string;
  readonly base64: string;
}[] = [
  {
    baseName: 'NotoSansDevanagari-Regular',
    subsetTag: 'NBSDEV',
    base64: NOTOSANSDEVANAGARI_REGULAR_BASE64,
  },
  {
    baseName: 'NotoSansTamil-Regular',
    subsetTag: 'NBSTAM',
    base64: NOTOSANSTAMIL_REGULAR_BASE64,
  },
];

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function u16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function i16(bytes: Uint8Array, offset: number): number {
  const value = u16(bytes, offset);
  return value > 0x7fff ? value - 0x10000 : value;
}

function u32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function parseCmap(bytes: Uint8Array, cmapOffset: number): CmapLookup {
  const subtableCount = u16(bytes, cmapOffset + 2);
  let fmt4Offset: number | null = null;
  let fmt12Offset: number | null = null;
  for (let i = 0; i < subtableCount; i += 1) {
    const rec = cmapOffset + 4 + 8 * i;
    const platformId = u16(bytes, rec);
    const subOffset = cmapOffset + u32(bytes, rec + 4);
    const format = u16(bytes, subOffset);
    if (format === 4 && platformId === 3 && fmt4Offset === null) {
      fmt4Offset = subOffset;
    }
    if (format === 12 && platformId === 3 && fmt12Offset === null) {
      fmt12Offset = subOffset;
    }
  }
  let groups12: Uint32Array | null = null;
  if (fmt12Offset !== null) {
    const groupCount = u32(bytes, fmt12Offset + 12);
    const groups = new Uint32Array(groupCount * 3);
    for (let g = 0; g < groupCount; g += 1) {
      const at = fmt12Offset + 16 + 12 * g;
      groups[g * 3] = u32(bytes, at);
      groups[g * 3 + 1] = u32(bytes, at + 4);
      groups[g * 3 + 2] = u32(bytes, at + 8);
    }
    groups12 = groups;
  }
  let ends4: Uint16Array | null = null;
  let starts4: Uint16Array | null = null;
  let deltas4: Int16Array | null = null;
  let rangeOffs4: Uint16Array | null = null;
  let rangeBase4 = 0;
  if (fmt4Offset !== null && groups12 === null) {
    const segCountX2 = u16(bytes, fmt4Offset + 6);
    const segCount = segCountX2 / 2;
    ends4 = new Uint16Array(segCount);
    starts4 = new Uint16Array(segCount);
    deltas4 = new Int16Array(segCount);
    rangeOffs4 = new Uint16Array(segCount);
    const endsAt = fmt4Offset + 14;
    const startsAt = endsAt + segCountX2 + 2;
    const deltasAt = startsAt + segCountX2;
    rangeBase4 = deltasAt + segCountX2;
    for (let i = 0; i < segCount; i += 1) {
      ends4[i] = u16(bytes, endsAt + 2 * i);
      starts4[i] = u16(bytes, startsAt + 2 * i);
      deltas4[i] = i16(bytes, deltasAt + 2 * i);
      rangeOffs4[i] = u16(bytes, rangeBase4 + 2 * i);
    }
  }
  return { groups12, ends4, starts4, deltas4, rangeOffs4, rangeBase4 };
}

function glyphFromCmap(bytes: Uint8Array, cmap: CmapLookup, codePoint: number): number {
  if (cmap.groups12 !== null) {
    const groups = cmap.groups12;
    // Linear scan: Noto subtables carry a few thousand groups at most, and a
    // report only looks up the handful of characters its text actually uses.
    for (let g = 0; g < groups.length; g += 3) {
      if (codePoint < groups[g]) return 0;
      if (codePoint <= groups[g + 1]) return groups[g + 2] + (codePoint - groups[g]);
    }
    return 0;
  }
  if (cmap.ends4 === null || cmap.starts4 === null || cmap.deltas4 === null || cmap.rangeOffs4 === null) {
    return 0;
  }
  for (let i = 0; i < cmap.ends4.length; i += 1) {
    if (codePoint > cmap.ends4[i]) continue;
    if (codePoint < cmap.starts4[i]) return 0;
    if (cmap.rangeOffs4[i] === 0) {
      return (codePoint + cmap.deltas4[i]) & 0xffff;
    }
    const addr =
      cmap.rangeBase4 + 2 * i + cmap.rangeOffs4[i] + 2 * (codePoint - cmap.starts4[i]);
    const gid = u16(bytes, addr);
    return gid === 0 ? 0 : (gid + cmap.deltas4[i]) & 0xffff;
  }
  return 0;
}

function parseTtf(baseName: string, subsetTag: string, bytes: Uint8Array): EmbeddedFont {
  const numTables = u16(bytes, 4);
  const tables = new Map<string, number>();
  for (let i = 0; i < numTables; i += 1) {
    const rec = 12 + 16 * i;
    const tag = String.fromCharCode(bytes[rec], bytes[rec + 1], bytes[rec + 2], bytes[rec + 3]);
    tables.set(tag, u32(bytes, rec + 8));
  }
  const head = tables.get('head');
  const hhea = tables.get('hhea');
  const maxp = tables.get('maxp');
  const hmtx = tables.get('hmtx');
  const cmapTable = tables.get('cmap');
  const os2 = tables.get('OS/2');
  if (head === undefined || hhea === undefined || maxp === undefined || hmtx === undefined || cmapTable === undefined) {
    throw new Error(`embedded font ${baseName}: required TrueType table missing`);
  }
  const unitsPerEm = u16(bytes, head + 18);
  const bbox: [number, number, number, number] = [
    i16(bytes, head + 36),
    i16(bytes, head + 38),
    i16(bytes, head + 40),
    i16(bytes, head + 42),
  ];
  const ascender = i16(bytes, hhea + 4);
  const descender = i16(bytes, hhea + 6);
  const numberOfHMetrics = u16(bytes, hhea + 34);
  const numGlyphs = u16(bytes, maxp + 4);
  const advances = new Uint16Array(numGlyphs);
  let lastAdvance = 0;
  for (let gid = 0; gid < numGlyphs; gid += 1) {
    if (gid < numberOfHMetrics) {
      lastAdvance = u16(bytes, hmtx + 4 * gid);
    }
    advances[gid] = lastAdvance;
  }
  let capHeight = ascender;
  if (os2 !== undefined) {
    const version = u16(bytes, os2);
    if (version >= 2) {
      capHeight = i16(bytes, os2 + 88);
    }
  }
  const cmap = parseCmap(bytes, cmapTable);
  return {
    subsetTag,
    baseName,
    bytes,
    unitsPerEm,
    bbox,
    ascender,
    descender,
    capHeight,
    numGlyphs,
    advances,
    glyphFor: (codePoint: number): number => glyphFromCmap(bytes, cmap, codePoint),
  };
}

let cachedFonts: readonly EmbeddedFont[] | null = null;

/** All embedded report fonts, parsed once and memoized. */
export function embeddedFonts(): readonly EmbeddedFont[] {
  if (cachedFonts === null) {
    cachedFonts = FONT_SOURCES.map((source) =>
      parseTtf(source.baseName, source.subsetTag, base64ToBytes(source.base64)),
    );
  }
  return cachedFonts;
}

/**
 * First embedded font that covers `codePoint`, or null when no font does
 * (the writer then falls back to a `?`, exactly as before).
 */
export function fontCovering(codePoint: number): EmbeddedFont | null {
  for (const font of embeddedFonts()) {
    if (font.glyphFor(codePoint) !== 0) return font;
  }
  return null;
}
