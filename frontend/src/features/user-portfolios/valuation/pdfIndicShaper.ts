/**
 * Indic text shaper for the valuation PDF — a port of HarfBuzz's Indic
 * shaper (MIT, © Google / HarfBuzz authors; algorithms ported from
 * hb-ot-shaper-indic.cc / -indic-machine.rl / hb-ot-shape.cc; no HarfBuzz
 * code is shipped). It turns a run of Indic text into glyph ids, advances
 * and offsets that match HarfBuzz's output for the same font, which the PDF
 * writer then embeds (ToUnicode maps glyphs back to their source text).
 *
 * Scope and known deltas vs HarfBuzz:
 *   - Unicode normalization is skipped: input is used as-is (the export
 *     corpus is NFC; decomposed mark reordering is not implemented).
 *   - Device/variation adjustments and FeatureVariations are not applied.
 *   - Only the nine Indic scripts configured below are shaped; other
 *     scripts fall through to per-character mapping in the writer.
 */

import {
  GLOBAL_MASK,
  LayoutGlyph,
  Lookup,
  MatchContext,
  OpenTypeFont,
  applyGposLookups,
  applyGsubLookups,
  featureLookups,
  getGdef,
  getGpos,
  getGsub,
  makeGlyph,
  wouldSubstitute,
} from './pdfOpenType';
import { indicCategories } from './pdfIndicData';

/* --------------------------------------------------------------- categories */

const Cat = {
  X: 0,
  C: 1,
  V: 2,
  N: 3,
  H: 4,
  ZWNJ: 5,
  ZWJ: 6,
  M: 7,
  SM: 8,
  A: 9,
  PLACEHOLDER: 10,
  DOTTEDCIRCLE: 11,
  RS: 12,
  MPst: 13,
  Repha: 14,
  Ra: 15,
  CM: 16,
  Symbol: 17,
  CS: 18,
  SMPst: 57,
} as const;

const Pos = {
  START: 0,
  RA_TO_BECOME_REPH: 1,
  PRE_M: 2,
  PRE_C: 3,
  BASE_C: 4,
  AFTER_MAIN: 5,
  ABOVE_C: 6,
  BEFORE_SUB: 7,
  BELOW_C: 8,
  AFTER_SUB: 9,
  BEFORE_POST: 10,
  POST_C: 11,
  AFTER_POST: 12,
  SMVD: 13,
  END: 14,
} as const;

type RephMode = 'IMPLICIT' | 'EXPLICIT' | 'LOG_REPHA';
type RephPos = 'AFTER_MAIN' | 'AFTER_SUB' | 'AFTER_POST' | 'BEFORE_SUB';

interface IndicConfig {
  readonly candidates: readonly string[]; // script tag candidates, best first
  readonly rephMode: RephMode;
  readonly rephPos: RephPos;
  readonly blwfPreAndPost: boolean;
  readonly prefBase: boolean;
  readonly virama: number; // codepoint
}

function matraPositionFactory(script: 'deva' | 'beng' | 'gujr' | 'orya' | 'guru' | 'taml' | 'telu' | 'knda' | 'mlym') {
  return (cat: number, base: number): number => {
    if (cat !== Cat.M) return base;
    switch (script) {
      case 'deva':
        if (base === Pos.BELOW_C) return Pos.BELOW_C;
        if (base === Pos.ABOVE_C) return Pos.ABOVE_C;
        if (base === Pos.BEFORE_SUB) return Pos.BEFORE_SUB;
        if (base === Pos.AFTER_SUB) return Pos.AFTER_SUB;
        return Pos.AFTER_SUB;
      case 'beng':
      case 'orya':
      case 'guru':
      case 'gujr':
        if (base === Pos.BELOW_C) return Pos.BELOW_C;
        if (base === Pos.ABOVE_C) return Pos.ABOVE_C;
        if (base === Pos.BEFORE_SUB) return Pos.BEFORE_SUB;
        if (base === Pos.AFTER_SUB) return Pos.AFTER_SUB;
        return Pos.AFTER_SUB;
      case 'taml':
      case 'telu':
      case 'knda':
        if (base === Pos.BELOW_C) return Pos.BELOW_C;
        if (base === Pos.ABOVE_C) return Pos.ABOVE_C;
        if (base === Pos.BEFORE_SUB) return Pos.BEFORE_SUB;
        if (base === Pos.AFTER_SUB) return Pos.AFTER_SUB;
        return Pos.AFTER_SUB;
      case 'mlym':
        return base;
      default:
        return base;
    }
  };
}

export const INDIC_CONFIGS: Record<string, IndicConfig & { matraPos: (cat: number, base: number) => number }> = {
  deva: {
    candidates: ['dev2', 'deva'],
    rephMode: 'IMPLICIT',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: true,
    prefBase: true,
    virama: 0x094d,
    matraPos: matraPositionFactory('deva'),
  },
  beng: {
    candidates: ['bng2', 'beng'],
    rephMode: 'IMPLICIT',
    rephPos: 'AFTER_SUB',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x09cd,
    matraPos: matraPositionFactory('beng'),
  },
  guru: {
    candidates: ['gur2', 'guru'],
    rephMode: 'IMPLICIT',
    rephPos: 'AFTER_POST',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0a4d,
    matraPos: matraPositionFactory('guru'),
  },
  gujr: {
    candidates: ['gjr2', 'gujr'],
    rephMode: 'IMPLICIT',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0acd,
    matraPos: matraPositionFactory('gujr'),
  },
  orya: {
    candidates: ['ory2', 'orya'],
    rephMode: 'IMPLICIT',
    rephPos: 'AFTER_SUB',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x094d,
    matraPos: matraPositionFactory('orya'),
  },
  taml: {
    candidates: ['tml2', 'taml'],
    rephMode: 'EXPLICIT',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0bcd,
    matraPos: matraPositionFactory('taml'),
  },
  telu: {
    candidates: ['tel2', 'telu'],
    rephMode: 'EXPLICIT',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0c4d,
    matraPos: matraPositionFactory('telu'),
  },
  knda: {
    candidates: ['knd2', 'knda'],
    rephMode: 'EXPLICIT',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0ccd,
    matraPos: matraPositionFactory('knda'),
  },
  mlym: {
    candidates: ['mlm2', 'mlym'],
    rephMode: 'LOG_REPHA',
    rephPos: 'AFTER_MAIN',
    blwfPreAndPost: false,
    prefBase: false,
    virama: 0x0d4d,
    matraPos: matraPositionFactory('mlym'),
  },
};

/* ------------------------------------------------------------ feature bits */

const F_RPHF = 1 << 0;
const F_PREF = 1 << 1;
const F_BLWF = 1 << 2;
const F_ABVF = 1 << 3;
const F_HALF = 1 << 4;
const F_PSTF = 1 << 5;
const F_INIT = 1 << 6;

const NON_GLOBAL_MASKS: Record<string, number> = {
  rphf: F_RPHF,
  pref: F_PREF,
  blwf: F_BLWF,
  abvf: F_ABVF,
  half: F_HALF,
  pstf: F_PSTF,
  init: F_INIT,
};

function featureMask(tag: string): number {
  return NON_GLOBAL_MASKS[tag] ?? GLOBAL_MASK;
}

const GSUB_STAGE0 = ['rvrn', 'ltra', 'ltrm', 'frac', 'numr', 'dnom', 'rand', 'Harf', 'HARF', 'locl', 'ccmp'];
const GSUB_BASIC = ['nukt', 'akhn', 'rphf', 'rkrf', 'pref', 'blwf', 'abvf', 'half', 'pstf', 'vatu', 'cjct'];
const GSUB_FINAL = [
  'init',
  'pres',
  'abvs',
  'blws',
  'psts',
  'haln',
  'Buzz',
  'BUZZ',
  'abvm',
  'blwm',
  'mark',
  'mkmk',
  'rlig',
  'calt',
  'clig',
  'curs',
  'dist',
  'kern',
  'rclt',
];
const GPOS_TAGS = [
  'nukt',
  'akhn',
  'rphf',
  'rkrf',
  'pref',
  'blwf',
  'abvf',
  'half',
  'pstf',
  'vatu',
  'cjct',
  'init',
  'pres',
  'abvs',
  'blws',
  'psts',
  'haln',
  'abvm',
  'blwm',
  'ccmp',
  'locl',
  'mark',
  'mkmk',
  'rlig',
  'calt',
  'clig',
  'curs',
  'dist',
  'kern',
  'rclt',
];

const MANUAL_JOINERS = new Set([...GSUB_BASIC, 'init', 'pres', 'abvs', 'blws', 'psts', 'haln', 'mark', 'mkmk']);
const PER_SYLLABLE_GSUB = new Set([...GSUB_BASIC, 'init', 'pres', 'abvs', 'blws', 'psts', 'haln', 'locl', 'ccmp']);

/* ------------------------------------------------------------------ glyphs */

interface IndicGlyph extends LayoutGlyph {
  cat: number;
  pos: number;
  syllable: number;
  cluster: number;
  cp: number;
  srcStart: number;
  srcEnd: number;
}

export interface ShapedGlyph {
  gid: number;
  advance: number; // font units (natural + GPOS xAdvance)
  xPlacement: number;
  yPlacement: number;
  cluster: number;
  srcStart: number;
  srcEnd: number;
}

export interface ShapedText {
  glyphs: ShapedGlyph[];
  upem: number;
}

/* ------------------------------------------------------- font data readers */

interface FontMetrics {
  upem: number;
  numGlyphs: number;
  hmtx: Uint8Array;
  numberOfHMetrics: number;
}

function u16(bytes: Uint8Array, off: number): number {
  return (bytes[off] << 8) | bytes[off + 1];
}

function i16(bytes: Uint8Array, off: number): number {
  const v = u16(bytes, off);
  return v > 0x7fff ? v - 0x10000 : v;
}

function u32(bytes: Uint8Array, off: number): number {
  return ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0;
}

function tableEntry(font: OpenTypeFont, tag: string): { offset: number; length: number } | undefined {
  return font.tables.get(tag);
}

function readMetrics(font: OpenTypeFont): FontMetrics {
  const head = tableEntry(font, 'head');
  const hhea = tableEntry(font, 'hhea');
  const maxp = tableEntry(font, 'maxp');
  const hmtx = tableEntry(font, 'hmtx');
  const upem = head !== undefined && hhea !== undefined ? u16(font.bytes, head.offset + 18) : 1000;
  const numberOfHMetrics = hhea !== undefined ? u16(font.bytes, hhea.offset + 34) : 0;
  const numGlyphs = maxp !== undefined ? u16(font.bytes, maxp.offset + 4) : 0;
  return {
    upem,
    numGlyphs,
    hmtx: hmtx !== undefined ? font.bytes.subarray(hmtx.offset, hmtx.offset + hmtx.length) : new Uint8Array(0),
    numberOfHMetrics,
  };
}

function advanceOfMetrics(m: FontMetrics, gid: number): number {
  if (m.numberOfHMetrics === 0 || m.hmtx.length === 0) return 0;
  const idx = Math.min(gid, m.numberOfHMetrics - 1);
  return u16(m.hmtx, idx * 4);
}

function makeCmapLookup(font: OpenTypeFont): (cp: number) => number {
  const cmap = tableEntry(font, 'cmap');
  if (cmap === undefined) return () => 0;
  const bytes = font.bytes;
  const base = cmap.offset;
  const numSubtables = u16(bytes, base + 2);
  let fmt4Off = -1;
  let fmt12Off = -1;
  for (let i = 0; i < numSubtables; i += 1) {
    const rec = base + 4 + 8 * i;
    const platform = u16(bytes, rec);
    const encoding = u16(bytes, rec + 2);
    const off = base + u32(bytes, rec + 4);
    const fmt = u16(bytes, off);
    const isUnicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!isUnicode) continue;
    if (fmt === 4 && fmt4Off < 0) fmt4Off = off;
    if (fmt === 12 && fmt12Off < 0) fmt12Off = off;
  }
  return (cp: number): number => {
    if (fmt12Off >= 0 && cp >= 0x10000) {
      const nGroups = u32(bytes, fmt12Off + 12);
      let lo = 0;
      let hi = nGroups - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const p = fmt12Off + 16 + 12 * mid;
        const start = u32(bytes, p);
        const end = u32(bytes, p + 4);
        if (cp < start) hi = mid - 1;
        else if (cp > end) lo = mid + 1;
        else return u32(bytes, p + 8) + (cp - start);
      }
    }
    if (fmt4Off >= 0) {
      const segCountX2 = u16(bytes, fmt4Off + 6);
      const segCount = segCountX2 >> 1;
      const endCodes = fmt4Off + 14;
      const startCodes = endCodes + segCountX2 + 2;
      const idDeltas = startCodes + segCountX2;
      const idRangeOff = idDeltas + segCountX2;
      for (let s = 0; s < segCount; s += 1) {
        const end = u16(bytes, endCodes + 2 * s);
        if (cp > end) continue;
        const start = u16(bytes, startCodes + 2 * s);
        if (cp < start) return 0;
        const delta = i16(bytes, idDeltas + 2 * s);
        const rangeOff = u16(bytes, idRangeOff + 2 * s);
        if (rangeOff === 0) return (cp + delta) & 0xffff;
        const gidx = idRangeOff + 2 * s + rangeOff + 2 * (cp - start);
        const gid = u16(bytes, gidx);
        return gid === 0 ? 0 : (gid + delta) & 0xffff;
      }
    }
    return 0;
  };
}

/* ------------------------------------------------------- syllable scanning */

function isConsonantCat(cat: number): boolean {
  return (
    cat === Cat.C ||
    cat === Cat.CS ||
    cat === Cat.Ra ||
    cat === Cat.CM ||
    cat === Cat.V ||
    cat === Cat.PLACEHOLDER ||
    cat === Cat.DOTTEDCIRCLE
  );
}

function isJoinerCat(cat: number): boolean {
  return cat === Cat.ZWJ || cat === Cat.ZWNJ;
}

/** is_one_of: ligated glyphs are exempt ("all bets are off"). */
function isOneOf(g: IndicGlyph, test: (cat: number) => boolean): boolean {
  if ((g.props & 0x20) !== 0) return false; // LIGATED
  return test(g.cat);
}

function isConsonant(g: IndicGlyph): boolean {
  return isOneOf(g, isConsonantCat);
}

function isJoiner(g: IndicGlyph): boolean {
  return isOneOf(g, isJoinerCat);
}

function isHalant(g: IndicGlyph): boolean {
  return isOneOf(g, (cat) => cat === Cat.H);
}

/* Token matchers return the maximum end offset for that token, or -1. */

function matchN(cats: number[], p: number): number {
  let best = p;
  const prefixes: number[] = [p];
  // (ZWNJ?.RS)?
  if (cats[p] === Cat.ZWNJ && cats[p + 1] === Cat.RS) prefixes.push(p + 2);
  if (cats[p] === Cat.RS) prefixes.push(p + 1);
  for (const q of prefixes) {
    // (N.N?)?
    let e = q;
    if (cats[e] === Cat.N) {
      e += 1;
      if (cats[e] === Cat.N) e += 1;
      best = Math.max(best, e);
    }
    best = Math.max(best, q);
  }
  return best;
}

function matchCn(cats: number[], p: number): number {
  if (!isConsonantCat(cats[p])) return -1;
  let best = -1;
  const afterC = p + 1;
  const zwjEnds: number[] = [afterC];
  if (cats[afterC] === Cat.ZWJ) zwjEnds.push(afterC + 1);
  for (const q of zwjEnds) best = Math.max(best, matchN(cats, q));
  return best;
}

function matchHalantGroup(cats: number[], p: number): number {
  // z? H (ZWJ N?)?
  const zEnds = [p];
  if (isJoinerCat(cats[p])) zEnds.push(p + 1);
  let best = -1;
  for (const q of zEnds) {
    if (cats[q] !== Cat.H) continue;
    const afterH = q + 1;
    best = Math.max(best, afterH);
    if (cats[afterH] === Cat.ZWJ) {
      best = Math.max(best, afterH + 1);
      if (cats[afterH + 1] === Cat.N) best = Math.max(best, afterH + 2);
    }
  }
  return best;
}

function matchFinalHalantGroup(cats: number[], p: number): number {
  let best = matchHalantGroup(cats, p);
  if (cats[p] === Cat.H && cats[p + 1] === Cat.ZWNJ) best = Math.max(best, p + 2);
  return best;
}

function matchMatraGroup(cats: number[], p: number): number {
  // z* (M | sm? MPst) N? H?
  let q = p;
  const joinerStarts: number[] = [p];
  while (isJoinerCat(cats[q])) {
    q += 1;
    joinerStarts.push(q);
  }
  let best = -1;
  for (const start of joinerStarts) {
    let e = -1;
    if (cats[start] === Cat.M) e = start + 1;
    else if (cats[start] === Cat.MPst) e = start + 1;
    else if (cats[start] === Cat.SM && cats[start + 1] === Cat.MPst) e = start + 2;
    if (e < 0) continue;
    if (cats[e] === Cat.N) e += 1;
    if (cats[e] === Cat.H) e += 1;
    best = Math.max(best, e);
  }
  return best;
}

function matchSyllableTail(cats: number[], p: number): number {
  // (z? sm sm? ZWNJ?)? (A | VD)*
  const starts: number[] = [p];
  if (isJoinerCat(cats[p]) && cats[p + 1] === Cat.SM) {
    let e = p + 2;
    if (cats[e] === Cat.SM) e += 1;
    if (cats[e] === Cat.ZWNJ) e += 1;
    starts.push(e);
  }
  let best = -1;
  for (const q of starts) {
    let e = q;
    // A and VD share category 9 in the Indic category table.
    while (cats[e] === Cat.A) e += 1;
    best = Math.max(best, e);
  }
  return best;
}

function matchHalantOrMatra(cats: number[], p: number): number[] {
  const reachable = new Set<number>();
  const finalHalant = matchFinalHalantGroup(cats, p);
  if (finalHalant >= 0) reachable.add(finalHalant);
  // matra_group*
  let frontier = [p];
  const seen = new Set<number>([p]);
  while (frontier.length > 0) {
    const next: number[] = [];
    for (const q of frontier) {
      const e = matchMatraGroup(cats, q);
      if (e > q && !seen.has(e)) {
        seen.add(e);
        reachable.add(e);
        next.push(e);
      }
    }
    frontier = next;
  }
  reachable.add(p); // zero matra_groups
  return [...reachable];
}

function matchComplexSyllableTail(cats: number[], p: number): number {
  let best = -1;
  // (halant_group cn)*
  const seen = new Set<number>();
  let frontier = [p];
  seen.add(p);
  const finishes = new Set<number>([p]);
  while (frontier.length > 0) {
    const next: number[] = [];
    for (const q of frontier) {
      const hEnd = matchHalantGroup(cats, q);
      if (hEnd < 0) continue;
      const cEnd = matchCn(cats, hEnd);
      if (cEnd < 0) continue;
      if (!seen.has(cEnd)) {
        seen.add(cEnd);
        next.push(cEnd);
        finishes.add(cEnd);
      }
    }
    frontier = next;
  }
  for (const q of finishes) {
    // medial_group = CM?
    let mEnd = q;
    if (cats[mEnd] === Cat.CM) mEnd += 1;
    for (const hEnd of matchHalantOrMatra(cats, mEnd)) {
      const tEnd = matchSyllableTail(cats, hEnd);
      if (tEnd >= 0) best = Math.max(best, tEnd);
    }
  }
  return best;
}

function matchConsonantSyllable(cats: number[], ts: number): number {
  let p = ts;
  if (cats[p] === Cat.Repha || cats[p] === Cat.CS) p += 1;
  const cnEnd = matchCn(cats, p);
  if (cnEnd < 0) return -1;
  return matchComplexSyllableTail(cats, cnEnd);
}

function matchVowelSyllable(cats: number[], ts: number): number {
  // reph? V n? (ZWJ | complex_syllable_tail)
  let p = ts;
  if (cats[p] === Cat.Ra && cats[p + 1] === Cat.H) p += 2;
  else if (cats[p] === Cat.Repha) p += 1;
  if (cats[p] !== Cat.V) return -1;
  p += 1;
  p = matchN(cats, p);
  if (cats[p] === Cat.ZWJ) return p + 1;
  return matchComplexSyllableTail(cats, p);
}

function matchStandaloneCluster(cats: number[], ts: number): number {
  let p = ts;
  let afterPrefix = -1;
  // ((Repha|CS)? PLACEHOLDER)
  let q = ts;
  if (cats[q] === Cat.Repha || cats[q] === Cat.CS) q += 1;
  if (cats[q] === Cat.PLACEHOLDER) afterPrefix = q + 1;
  if (afterPrefix < 0) {
    // reph? DOTTEDCIRCLE
    q = ts;
    if (cats[q] === Cat.Ra && cats[q + 1] === Cat.H) q += 2;
    else if (cats[q] === Cat.Repha) q += 1;
    if (cats[q] === Cat.DOTTEDCIRCLE) afterPrefix = q + 1;
  }
  if (afterPrefix < 0) return -1;
  p = matchN(cats, afterPrefix);
  return matchComplexSyllableTail(cats, p);
}

function matchSymbolCluster(cats: number[], ts: number): number {
  if (cats[ts] !== Cat.Symbol) return -1;
  let p = ts + 1;
  if (cats[p] === Cat.N) p += 1;
  return matchSyllableTail(cats, p);
}

function matchBrokenCluster(cats: number[], ts: number): number {
  let p = ts;
  if (cats[p] === Cat.Ra && cats[p + 1] === Cat.H) p += 2;
  else if (cats[p] === Cat.Repha) p += 1;
  p = matchN(cats, p);
  return matchComplexSyllableTail(cats, p);
}

function matchJoinerRun(cats: number[], ts: number): number {
  if (!isJoinerCat(cats[ts]) || !isJoinerCat(cats[ts + 1])) return -1;
  let p = ts;
  while (isJoinerCat(cats[p])) p += 1;
  return p;
}

type SyllableType = 0 | 1 | 2 | 3 | 4 | 5;

function findSyllables(glyphs: IndicGlyph[]): void {
  const cats = glyphs.map((g) => g.cat);
  let serial = 1;
  const emit = (ts: number, te: number, type: SyllableType): void => {
    for (let i = ts; i < te; i += 1) glyphs[i].syllable = (serial << 4) | type;
    serial += 1;
    if (serial === 16) serial = 1;
  };
  let p = 0;
  while (p < cats.length) {
    const candidates: { end: number; type: SyllableType }[] = [];
    const push = (end: number, type: SyllableType): void => {
      if (end > p) candidates.push({ end, type });
    };
    push(matchConsonantSyllable(cats, p), 0);
    push(matchVowelSyllable(cats, p), 1);
    push(matchStandaloneCluster(cats, p), 2);
    push(matchSymbolCluster(cats, p), 3);
    if (cats[p] === Cat.SMPst) push(p + 1, 5);
    push(matchBrokenCluster(cats, p), 4);
    const joinerEnd = matchJoinerRun(cats, p);
    let bestEnd = -1;
    let bestType: SyllableType = 5;
    for (const c of candidates) {
      if (c.end > bestEnd) {
        bestEnd = c.end;
        bestType = c.type;
      }
    }
    if (joinerEnd > bestEnd) {
      // joiner_run: emit each joiner but the last as its own syllable,
      // then rescan from the last one (HarfBuzz found_joiner_run).
      for (let q = p; q < joinerEnd - 1; q += 1) emit(q, q + 1, 5);
      p = joinerEnd - 1;
      continue;
    }
    if (bestEnd < 0) {
      emit(p, p + 1, 5);
      p += 1;
      continue;
    }
    if (bestEnd === p) {
      emit(p, p + 1, 5);
      p += 1;
      continue;
    }
    emit(p, bestEnd, bestType);
    p = bestEnd;
  }
  void cats;
}

/* ------------------------------------------------------- property setting */

function setIndicProperties(g: IndicGlyph): void {
  const type = indicCategories(g.cp);
  g.cat = type & 0xff;
  g.pos = type >> 8;
}

function consonantPositionFromFace(
  font: OpenTypeFont,
  gsub: ReturnType<typeof getGsub>,
  cfg: IndicConfig,
  viramaGid: number,
  consonant: number,
  cache: Map<number, number>,
): number {
  const cached = cache.get(consonant);
  if (cached !== undefined) return cached;
  let result: number = Pos.BASE_C;
  if (viramaGid > 0) {
    if (
      wouldSubstitute(font, gsub, cfg.candidates, 'blwf', [viramaGid, consonant], true) ||
      wouldSubstitute(font, gsub, cfg.candidates, 'vatu', [viramaGid, consonant], true)
    ) {
      result = Pos.BELOW_C;
    } else if (
      wouldSubstitute(font, gsub, cfg.candidates, 'pstf', [consonant, viramaGid], true) ||
      wouldSubstitute(font, gsub, cfg.candidates, 'pref', [consonant, viramaGid], true)
    ) {
      result = Pos.POST_C;
    }
  }
  cache.set(consonant, result);
  return result;
}

/* -------------------------------------------------------- initial reorder */

function reverseRange(glyphs: IndicGlyph[], from: number, to: number): void {
  // [from, to)
  for (let i = from, j = to - 1; i < j; i += 1, j -= 1) {
    const t = glyphs[i];
    glyphs[i] = glyphs[j];
    glyphs[j] = t;
  }
}

function stableSortByPos(glyphs: IndicGlyph[], start: number, end: number): void {
  const slice = glyphs.slice(start, end);
  slice.sort((a, b) => a.pos - b.pos); // Array.sort is stable per spec
  for (let i = 0; i < slice.length; i += 1) glyphs[start + i] = slice[i];
}

interface ReorderState {
  cfg: IndicConfig & { matraPos: (cat: number, base: number) => number };
  script: string;
  masks: Record<string, number>;
  rphfWould: (glyphs: number[]) => boolean;
  prefWould: (glyphs: number[]) => boolean;
  viramaGid: number;
}

function initialReorderConsonant(glyphs: IndicGlyph[], start: number, end: number, st: ReorderState): void {
  const info = glyphs;
  const script = st.script;

  // Kannada compatibility: Ra+H+ZWJ behaves like Ra+ZWJ+H.
  if (
    script === 'knda' &&
    start + 3 <= end &&
    info[start].cat === Cat.Ra &&
    info[start + 1].cat === Cat.H &&
    info[start + 2].cat === Cat.ZWJ
  ) {
    const t = info[start + 1];
    info[start + 1] = info[start + 2];
    info[start + 2] = t;
  }

  // 1. Find base consonant.
  let base = end;
  let hasReph = false;
  {
    let limit = start;
    if (
      st.masks.rphf !== 0 &&
      start + 3 <= end &&
      ((st.cfg.rephMode === 'IMPLICIT' && !isJoiner(info[start + 2])) ||
        (st.cfg.rephMode === 'EXPLICIT' && info[start + 2].cat === Cat.ZWJ))
    ) {
      const g0 = info[start].gid;
      const g1 = info[start + 1].gid;
      const g2 = st.cfg.rephMode === 'EXPLICIT' ? info[start + 2].gid : 0;
      if (st.rphfWould([g0, g1]) || (st.cfg.rephMode === 'EXPLICIT' && st.rphfWould([g0, g1, g2]))) {
        limit += 2;
        while (limit < end && isJoiner(info[limit])) limit += 1;
        base = start;
        hasReph = true;
      }
    } else if (st.cfg.rephMode === 'LOG_REPHA' && info[start].cat === Cat.Repha) {
      limit += 1;
      while (limit < end && isJoiner(info[limit])) limit += 1;
      base = start;
      hasReph = true;
    }

    {
      let i = end;
      let seenBelow = false;
      do {
        i -= 1;
        if (isConsonant(info[i])) {
          if (info[i].pos !== Pos.BELOW_C && (info[i].pos !== Pos.POST_C || seenBelow)) {
            base = i;
            break;
          }
          if (info[i].pos === Pos.BELOW_C) seenBelow = true;
          base = i;
        } else {
          if (start < i && info[i].cat === Cat.ZWJ && info[i - 1].cat === Cat.H) break;
        }
      } while (i > limit);
    }

    if (hasReph && base === start && limit - base <= 2) hasReph = false;
  }

  // Reorder characters: positions.
  for (let i = start; i < base; i += 1) info[i].pos = Math.min(Pos.PRE_C, info[i].pos);
  if (base < end) info[base].pos = Pos.BASE_C;
  if (hasReph) info[start].pos = Pos.RA_TO_BECOME_REPH;

  // Attach misc marks to previous char to move with them.
  {
    let lastPos: number = Pos.START;
    for (let i = start; i < end; i += 1) {
      const cat = info[i].cat;
      if (
        cat === Cat.ZWJ ||
        cat === Cat.ZWNJ ||
        cat === Cat.N ||
        cat === Cat.RS ||
        cat === Cat.CM ||
        cat === Cat.H
      ) {
        info[i].pos = lastPos;
        if (cat === Cat.H && info[i].pos === Pos.PRE_M) {
          for (let j = i; j > start; j -= 1) {
            if (info[j - 1].pos !== Pos.PRE_M) {
              info[i].pos = info[j - 1].pos;
              break;
            }
          }
        }
      } else if (info[i].pos !== Pos.SMVD) {
        if (cat === Cat.MPst && i > start && info[i - 1].cat === Cat.SM) info[i - 1].pos = info[i].pos;
        lastPos = info[i].pos;
      }
    }
  }

  // Post-base consonants own anything before them since last consonant/matra.
  {
    let last = base;
    for (let i = base + 1; i < end; i += 1) {
      if (isConsonant(info[i])) {
        for (let j = last + 1; j < i; j += 1) {
          if (info[j].pos < Pos.SMVD) info[j].pos = info[i].pos;
        }
        last = i;
      } else if (info[i].cat === Cat.M || info[i].cat === Cat.MPst) {
        last = i;
      }
    }
  }

  // Sort by position (stable).
  stableSortByPos(info, start, end);

  // Find base again; flip left-matra sequence.
  {
    let firstLeft = end;
    let lastLeft = end;
    base = end;
    for (let i = start; i < end; i += 1) {
      if (info[i].pos === Pos.BASE_C) {
        base = i;
        break;
      }
      if (info[i].pos === Pos.PRE_M) {
        if (firstLeft === end) firstLeft = i;
        lastLeft = i;
      }
    }
    if (firstLeft < lastLeft) {
      reverseRange(info, firstLeft, lastLeft + 1);
      let i = firstLeft;
      for (let j = i; j <= lastLeft; j += 1) {
        if (info[j].cat === Cat.M || info[j].cat === Cat.MPst) {
          reverseRange(info, i, j + 1);
          i = j + 1;
        }
      }
    }
  }

  // Setup masks.
  {
    for (let i = start; i < end && info[i].pos === Pos.RA_TO_BECOME_REPH; i += 1) {
      info[i].mask |= st.masks.rphf;
    }
    let mask = st.masks.half;
    if (st.cfg.blwfPreAndPost) mask |= st.masks.blwf;
    for (let i = start; i < base; i += 1) info[i].mask |= mask;
    if (base < end) info[base].mask |= 0;
    const postMask = st.masks.blwf | st.masks.abvf | st.masks.pstf;
    for (let i = base + 1; i < end; i += 1) info[i].mask |= postMask;
  }

  // Find a Halant,Ra sequence and mark it for pre-base-reordering processing.
  if (st.masks.pref !== 0 && base + 2 < end) {
    for (let i = base + 1; i + 1 < end; i += 1) {
      if (st.prefWould([info[i].gid, info[i + 1].gid])) {
        info[i].mask |= st.masks.pref;
        info[i + 1].mask |= st.masks.pref;
        break;
      }
    }
  }

  // ZWJ/ZWNJ effects: a ZWNJ disables HALF on preceding consonant run.
  for (let i = start + 1; i < end; i += 1) {
    if (info[i].cat === Cat.ZWJ || info[i].cat === Cat.ZWNJ) {
      const nonJoiner = info[i].cat === Cat.ZWNJ;
      let j = i;
      do {
        j -= 1;
        if (nonJoiner) info[j].mask &= ~st.masks.half;
      } while (j > start && !isConsonant(info[j]));
    }
  }
}

function initialReorderSyllable(glyphs: IndicGlyph[], start: number, end: number, st: ReorderState): void {
  const type = glyphs[start].syllable & 0x0f;
  if (type === 1 || type === 0) {
    initialReorderConsonant(glyphs, start, end, st);
  } else if (type === 4 || type === 2) {
    initialReorderConsonant(glyphs, start, end, st);
  }
}

/* --------------------------------------------------------- final reorder */

function finalReorderSyllable(glyphs: IndicGlyph[], start: number, end: number, st: ReorderState): void {
  const info = glyphs;
  const viramaGid = st.viramaGid;

  // Recover H class on ligated+multiplied virama glyphs.
  if (viramaGid > 0) {
    for (let i = start; i < end; i += 1) {
      if (
        info[i].gid === viramaGid &&
        (info[i].props & 0x20) !== 0 &&
        (info[i].props & 0x40) !== 0
      ) {
        info[i].cat = Cat.H;
        info[i].props &= ~(0x20 | 0x40);
      }
    }
  }

  let tryPref = st.masks.pref !== 0;

  // Find base again.
  let base = start;
  for (base = start; base < end; base += 1) {
    if (info[base].pos >= Pos.BASE_C) {
      if (tryPref && base + 1 < end) {
        for (let i = base + 1; i < end; i += 1) {
          if ((info[i].mask & st.masks.pref) !== 0) {
            const substituted = (info[i].props & 0x10) !== 0;
            const ligatedAndDidntMultiply = (info[i].props & 0x20) !== 0 && (info[i].props & 0x40) === 0;
            if (!(substituted && ligatedAndDidntMultiply)) {
              base = i;
              while (base < end && isHalant(info[base])) base += 1;
              if (base < end) info[base].pos = Pos.BASE_C;
              tryPref = false;
            }
            break;
          }
        }
        if (base === end) break;
      }
      if (st.script === 'mlym') {
        for (let i = base + 1; i < end; i += 1) {
          while (i < end && isJoiner(info[i])) i += 1;
          if (i === end || !isHalant(info[i])) break;
          i += 1;
          while (i < end && isJoiner(info[i])) i += 1;
          if (i < end && isConsonant(info[i]) && info[i].pos === Pos.BELOW_C) {
            base = i;
            info[base].pos = Pos.BASE_C;
          }
        }
      }
      if (start < base && info[base].pos > Pos.BASE_C) base -= 1;
      break;
    }
  }
  if (base === end && start < base && info[base - 1].cat === Cat.ZWJ) base -= 1;
  if (base < end) {
    while (start < base && (info[base].cat === Cat.N || info[base].cat === Cat.H)) base -= 1;
  }

  // Reorder pre-base matras.
  if (start + 1 < end && start < base) {
    let newPos = base === end ? base - 2 : base - 1;
    if (st.script !== 'mlym' && st.script !== 'taml') {
      let searching = true;
      while (searching) {
        while (
          newPos > start &&
          !(info[newPos].cat === Cat.M || info[newPos].cat === Cat.MPst || info[newPos].cat === Cat.H)
        ) {
          newPos -= 1;
        }
        if (isHalant(info[newPos]) && info[newPos].pos !== Pos.PRE_M) {
          if (newPos + 1 < end && info[newPos + 1].cat === Cat.ZWJ) {
            if (newPos > start) {
              newPos -= 1;
              continue;
            }
          }
          searching = false;
        } else {
          newPos = start;
          searching = false;
        }
      }
    }
    if (start < newPos && info[newPos].pos !== Pos.PRE_M) {
      for (let i = newPos; i > start; i -= 1) {
        if (info[i - 1].pos === Pos.PRE_M) {
          const oldPos = i - 1;
          if (oldPos < base && base <= newPos) base -= 1;
          const tmp = info[oldPos];
          for (let k = oldPos; k < newPos; k += 1) info[k] = info[k + 1];
          info[newPos] = tmp;
          newPos -= 1;
        }
      }
    }
  }

  // Reorder reph.
  if (
    start + 1 < end &&
    info[start].pos === Pos.RA_TO_BECOME_REPH &&
    (info[start].cat === Cat.Repha) !==
      ((info[start].props & 0x20) !== 0 && (info[start].props & 0x40) === 0)
  ) {
    let newRephPos = -1;
    const rephPos = st.cfg.rephPos;
    const moveAfterFirstHalant = (): boolean => {
      let p = start + 1;
      while (p < base && !isHalant(info[p])) p += 1;
      if (p < base && isHalant(info[p])) {
        if (p + 1 < base && isJoiner(info[p + 1])) p += 1;
        newRephPos = p;
        return true;
      }
      return false;
    };
    let done = false;
    if (rephPos !== 'AFTER_POST') {
      if (moveAfterFirstHalant()) done = true;
      if (!done && rephPos === 'AFTER_MAIN') {
        let p = base;
        while (p + 1 < end && info[p + 1].pos <= Pos.AFTER_MAIN) p += 1;
        if (p < end) {
          newRephPos = p;
          done = true;
        }
      }
      if (!done && rephPos === 'AFTER_SUB') {
        let p = base;
        while (
          p + 1 < end &&
          !(
            info[p + 1].pos === Pos.POST_C ||
            info[p + 1].pos === Pos.AFTER_POST ||
            info[p + 1].pos === Pos.SMVD
          )
        ) {
          p += 1;
        }
        if (p < end) {
          newRephPos = p;
          done = true;
        }
      }
      if (!done) {
        if (moveAfterFirstHalant()) done = true;
      }
    } else {
      if (moveAfterFirstHalant()) done = true;
    }
    if (!done) {
      // Step 6: end of syllable.
      let p = end - 1;
      while (p > start && info[p].pos === Pos.SMVD) p -= 1;
      if (isHalant(info[p])) {
        for (let i = base + 1; i < p; i += 1) {
          if (info[i].cat === Cat.M || info[i].cat === Cat.MPst) p -= 1;
        }
      }
      newRephPos = p;
      done = true;
    }
    if (done && newRephPos > start) {
      const reph = info[start];
      for (let k = start; k < newRephPos; k += 1) info[k] = info[k + 1];
      info[newRephPos] = reph;
      if (start < base && base <= newRephPos) base -= 1;
    } else if (done && newRephPos === start) {
      // nothing
    }
  }

  // Reorder pre-base-reordering consonant (pref).
  if (tryPref && base + 1 < end) {
    for (let i = base + 1; i < end; i += 1) {
      if ((info[i].mask & st.masks.pref) !== 0) {
        const substituted = (info[i].props & 0x10) !== 0;
        const ligatedAndDidntMultiply = (info[i].props & 0x20) !== 0 && (info[i].props & 0x40) === 0;
        if (substituted && ligatedAndDidntMultiply) {
          let newPos = base;
          if (st.script !== 'mlym' && st.script !== 'taml') {
            while (
              newPos > start &&
              !(
                info[newPos - 1].cat === Cat.M ||
                info[newPos - 1].cat === Cat.MPst ||
                info[newPos - 1].cat === Cat.H
              )
            ) {
              newPos -= 1;
            }
          }
          if (newPos > start && isHalant(info[newPos - 1])) {
            if (newPos < end && isJoiner(info[newPos])) newPos += 1;
          }
          const oldPos = i;
          const tmp = info[oldPos];
          for (let k = oldPos; k > newPos; k -= 1) info[k] = info[k - 1];
          info[newPos] = tmp;
          if (newPos <= base && base < oldPos) base += 1;
        }
        break;
      }
    }
  }

  // Apply 'init' to a left matra at word start.
  if (info[start].pos === Pos.PRE_M) {
    let prevOk = true;
    if (start > 0) {
      prevOk = !isLetterMarkFormat(info[start - 1].cp);
    }
    if (prevOk) info[start].mask |= st.masks.init;
  }
}

function isLetterMarkFormat(cp: number): boolean {
  // FLAG_RANGE(FORMAT, NON_SPACING_MARK) in HarfBuzz's category enum:
  // {Cf, Cn, Co, Cs, Ll, Lm, Lo, Lt, Lu, Mc, Me, Mn}
  try {
    return /[\p{Cf}\p{Cn}\p{Co}\p{Cs}\p{L}\p{M}]/u.test(String.fromCodePoint(cp));
  } catch {
    return cp < 0x80 && (cp === 0x200d || cp === 0x200c);
  }
}

/* ------------------------------------------------------ dotted circles */

function insertDottedCircles(glyphs: IndicGlyph[], cmap: (cp: number) => number): boolean {
  let anyBroken = false;
  for (const g of glyphs) {
    if ((g.syllable & 0x0f) === 4) {
      anyBroken = true;
      break;
    }
  }
  if (!anyBroken) return false;
  const dottedGid = cmap(0x25cc);
  if (dottedGid === 0) return false;
  const out: IndicGlyph[] = [];
  let i = 0;
  let lastSyllable = -1;
  while (i < glyphs.length) {
    const syllable = glyphs[i].syllable;
    if (syllable !== lastSyllable && (syllable & 0x0f) === 4) {
      lastSyllable = syllable;
      // Skip leading Repha.
      while (i < glyphs.length && glyphs[i].syllable === syllable && glyphs[i].cat === Cat.Repha) {
        out.push(glyphs[i]);
        i += 1;
      }
      // Skip a leading Ra+Halant (reph written as Ra+Halant).
      if (
        i + 1 < glyphs.length &&
        glyphs[i].cat === Cat.Ra &&
        glyphs[i + 1].syllable === syllable &&
        glyphs[i + 1].cat === Cat.H
      ) {
        out.push(glyphs[i]);
        out.push(glyphs[i + 1]);
        i += 2;
      }
      const source = glyphs[i];
      const dotted: IndicGlyph = {
        ...makeGlyph(dottedGid),
        cat: Cat.DOTTEDCIRCLE,
        pos: Pos.END,
        syllable,
        cluster: source !== undefined ? source.cluster : 0,
        cp: 0x25cc,
        srcStart: source !== undefined ? source.srcStart : 0,
        srcEnd: source !== undefined ? source.srcStart : 0,
      } as IndicGlyph;
      out.push(dotted);
    } else {
      out.push(glyphs[i]);
      i += 1;
    }
  }
  glyphs.length = 0;
  glyphs.push(...out);
  return true;
}

/* --------------------------------------------------------------- shaping */

function syllableRanges(glyphs: IndicGlyph[]): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  let i = 0;
  while (i < glyphs.length) {
    const s = glyphs[i].syllable;
    let j = i;
    while (j < glyphs.length && glyphs[j].syllable === s) j += 1;
    ranges.push({ start: i, end: j });
    i = j;
  }
  return ranges;
}

function makeMatchContext(
  font: OpenTypeFont,
  table: NonNullable<ReturnType<typeof getGsub>>,
  glyphs: IndicGlyph[],
  metrics: FontMetrics,
  zwjGid: number,
  zwnjGid: number,
): MatchContext {
  return {
    table,
    gdef: getGdef(font),
    buffer: glyphs,
    zwjGid,
    zwnjGid,
    serial: { value: 0 },
    advanceOf: (gid: number) => advanceOfMetrics(metrics, gid),
    autoZwnj: true,
    autoZwj: true,
    perSyllable: false,
    lookupFlag: 0,
    markFilterSet: -1,
    mask: GLOBAL_MASK,
    nesting: 4,
  };
}

function applyFeature(
  font: OpenTypeFont,
  gsub: ReturnType<typeof getGsub>,
  gpos: ReturnType<typeof getGpos>,
  glyphs: IndicGlyph[],
  metrics: FontMetrics,
  candidates: readonly string[],
  tag: string,
  joinerGids: { zwj: number; zwnj: number },
  opts: { perSyllable: boolean; autoJoiners: boolean; gpos: boolean },
): void {
  const table = opts.gpos ? gpos : gsub;
  if (table === null) return;
  const { lookups } = featureLookups(table, candidates, tag);
  if (lookups.length === 0) return;
  const c = makeMatchContext(font, table as NonNullable<ReturnType<typeof getGsub>>, glyphs, metrics, joinerGids.zwj, joinerGids.zwnj);
  c.mask = featureMask(tag);
  c.perSyllable = opts.gpos ? false : opts.perSyllable;
  c.autoZwj = opts.autoJoiners;
  c.autoZwnj = opts.autoJoiners;
  if (opts.gpos) applyGposLookups(c, lookups as Lookup[]);
  else applyGsubLookups(c, lookups as Lookup[]);
}

export interface ShapeOptions {
  script: keyof typeof INDIC_CONFIGS | string;
}

/**
 * Shape `text` with the Indic shaper for the given font. Returns glyph runs
 * with per-source-cluster spans (cluster = UTF-16 index into `text`).
 */
export function shapeIndicText(font: OpenTypeFont, script: string, text: string): ShapedText {
  const cfg = INDIC_CONFIGS[script];
  if (cfg === undefined) throw new Error(`unsupported Indic script: ${script}`);
  const metrics = readMetrics(font);
  const cmap = makeCmapLookup(font);
  const gsub = getGsub(font);
  const gpos = getGpos(font);

  // Build glyphs.
  const glyphs: IndicGlyph[] = [];
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i) as number;
    const gid = cmap(cp);
    const g: IndicGlyph = {
      ...makeGlyph(gid),
      cat: 0,
      pos: 0,
      syllable: 0,
      cluster: i,
      cp,
      srcStart: i,
      srcEnd: i + (cp > 0xffff ? 2 : 1),
    };
    glyphs.push(g);
    i = g.srcEnd;
  }
  if (glyphs.length === 0) return { glyphs: [], upem: metrics.upem };
  const joinerGids = { zwj: cmap(0x200d), zwnj: cmap(0x200c) };

  // Per-glyph Indic properties + consonant positions from the face.
  const viramaGid = cmap(cfg.virama);
  const posCache = new Map<number, number>();
  for (const g of glyphs) {
    setIndicProperties(g);
    if (g.pos === Pos.BASE_C && isConsonantCat(g.cat)) {
      g.pos = consonantPositionFromFace(font, gsub, cfg, viramaGid, g.gid, posCache);
    }
  }

  // Syllables.
  findSyllables(glyphs);

  // Masks.
  const masks: Record<string, number> = {};
  for (const tag of [...GSUB_BASIC, 'init']) masks[tag] = featureMask(tag);
  const rphfWould = (sequence: number[]): boolean =>
    wouldSubstitute(font, gsub, cfg.candidates, 'rphf', sequence, false);
  const prefWould = (sequence: number[]): boolean =>
    wouldSubstitute(font, gsub, cfg.candidates, 'pref', sequence, true);
  const st: ReorderState & { viramaGid: number } = {
    cfg,
    script,
    masks,
    rphfWould,
    prefWould,
    viramaGid,
  };

  // Dotted circles for broken clusters, then initial reordering.
  insertDottedCircles(glyphs, cmap);
  for (const { start, end } of syllableRanges(glyphs)) {
    initialReorderSyllable(glyphs, start, end, st);
  }

  // GSUB stage 0.
  for (const tag of GSUB_STAGE0) {
    applyFeature(font, gsub, gpos, glyphs, metrics, cfg.candidates, tag, joinerGids, {
      perSyllable: PER_SYLLABLE_GSUB.has(tag),
      autoJoiners: !MANUAL_JOINERS.has(tag),
      gpos: false,
    });
  }

  // Basic features, one at a time.
  for (const tag of GSUB_BASIC) {
    applyFeature(font, gsub, gpos, glyphs, metrics, cfg.candidates, tag, joinerGids, {
      perSyllable: true,
      autoJoiners: false,
      gpos: false,
    });
  }

  // Final reordering.
  for (const { start, end } of syllableRanges(glyphs)) {
    finalReorderSyllable(glyphs, start, end, st);
  }

  // Final GSUB features.
  for (const tag of GSUB_FINAL) {
    applyFeature(font, gsub, gpos, glyphs, metrics, cfg.candidates, tag, joinerGids, {
      perSyllable: PER_SYLLABLE_GSUB.has(tag),
      autoJoiners: !MANUAL_JOINERS.has(tag),
      gpos: false,
    });
  }

  // GPOS.
  for (const tag of GPOS_TAGS) {
    applyFeature(font, gsub, gpos, glyphs, metrics, cfg.candidates, tag, joinerGids, {
      perSyllable: false,
      autoJoiners: !MANUAL_JOINERS.has(tag),
      gpos: true,
    });
  }

  // Collect output.
  const out: ShapedGlyph[] = glyphs.map((g) => ({
    gid: g.gid,
    advance: advanceOfMetrics(metrics, g.gid) + g.xAdvanceAdj,
    xPlacement: g.xPlacement,
    yPlacement: g.yPlacement,
    cluster: g.cluster,
    srcStart: g.srcStart,
    srcEnd: g.srcEnd,
  }));
  return { glyphs: out, upem: metrics.upem };
}
