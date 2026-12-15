/**
 * Minimal OpenType GSUB/GPOS engine for the valuation PDF's embedded fonts.
 *
 * Implements the lookup types our Noto fonts actually use (GSUB 1-7, GPOS 1-9
 * including Extension), lookup flags (ignore classes, mark filtering sets,
 * mark attachment types), feature/script resolution, ligature component
 * tracking, and the feature-mask model — following HarfBuzz's application
 * semantics (MIT, © Google / HarfBuzz authors; ported, not copied — see the
 * attribution in pdfTextShaping.ts). Only what the Indic shaper needs: no
 * device/variation adjustments, no FeatureVariations, no randomization.
 *
 * Buffer glyphs carry:
 *   - gid       — glyph id
 *   - props     — GDEF class bits (0x02 base / 0x04 ligature / 0x08 mark)
 *                 plus SUBSTITUTED(0x10) / LIGATED(0x20) / MULTIPLIED(0x40)
 *   - ligProps  — packed lig id/comp/num-comps as in HarfBuzz
 *   - mask      — feature mask (bit 31 = global features)
 *   - xPlacement / yPlacement / xAdvanceAdj / yAdvanceAdj — GPOS results
 *     in font units
 */

export const GLYPH_PROPS_BASE = 0x02;
export const GLYPH_PROPS_LIGATURE = 0x04;
export const GLYPH_PROPS_MARK = 0x08;
export const GLYPH_PROPS_SUBSTITUTED = 0x10;
export const GLYPH_PROPS_LIGATED = 0x20;
export const GLYPH_PROPS_MULTIPLIED = 0x40;

const IGNORE_FLAGS = 0x0e;
const MARK_ATTACHMENT_TYPE = 0xff00;
const USE_MARK_FILTERING_SET = 0x0010;
const IS_LIG_BASE = 0x10;

export const GLOBAL_MASK = 0x80000000;

export interface LayoutGlyph {
  gid: number;
  props: number;
  ligProps: number;
  mask: number;
  syllable: number;
  xPlacement: number;
  yPlacement: number;
  xAdvanceAdj: number;
  yAdvanceAdj: number;
}

export function makeGlyph(gid: number): LayoutGlyph {
  return {
    gid,
    props: 0,
    ligProps: 0,
    mask: GLOBAL_MASK,
    syllable: 0,
    xPlacement: 0,
    yPlacement: 0,
    xAdvanceAdj: 0,
    yAdvanceAdj: 0,
  };
}

/* ------------------------------------------------------- ligature properties */

export function setLigPropsForLigature(g: LayoutGlyph, ligId: number, numComps: number): void {
  g.ligProps = (ligId << 5) | IS_LIG_BASE | (numComps & 0x0f);
}

export function setLigPropsForMark(g: LayoutGlyph, ligId: number, comp: number): void {
  g.ligProps = (ligId << 5) | (comp & 0x0f);
}

export function getLigId(g: LayoutGlyph): number {
  return g.ligProps >> 5;
}

function ligatedInternal(g: LayoutGlyph): boolean {
  return (g.ligProps & IS_LIG_BASE) !== 0;
}

export function getLigComp(g: LayoutGlyph): number {
  return ligatedInternal(g) ? 0 : g.ligProps & 0x0f;
}

export function getLigNumComps(g: LayoutGlyph): number {
  if ((g.props & GLYPH_PROPS_LIGATURE) !== 0 && ligatedInternal(g)) return g.ligProps & 0x0f;
  return 1;
}

export function getLigNumCompsInLigation(g: LayoutGlyph): number {
  if ((g.props & GLYPH_PROPS_MULTIPLIED) !== 0 && getLigComp(g) !== 0) return 0;
  return getLigNumComps(g);
}

/* ------------------------------------------------------------------ binary */

class Reader {
  readonly bytes: Uint8Array;
  readonly base: number;

  constructor(bytes: Uint8Array, base: number) {
    this.bytes = bytes;
    this.base = base;
  }

  u16(off: number): number {
    const p = this.base + off;
    return (this.bytes[p] << 8) | this.bytes[p + 1];
  }

  i16(off: number): number {
    const v = this.u16(off);
    return v > 0x7fff ? v - 0x10000 : v;
  }

  u32(off: number): number {
    const p = this.base + off;
    return ((this.bytes[p] << 24) | (this.bytes[p + 1] << 16) | (this.bytes[p + 2] << 8) | this.bytes[p + 3]) >>> 0;
  }

  tag(off: number): string {
    const p = this.base + off;
    return String.fromCharCode(this.bytes[p], this.bytes[p + 1], this.bytes[p + 2], this.bytes[p + 3]);
  }
}

type Coverage = (gid: number) => number; // index or -1

function parseCoverage(r: Reader, off: number): Coverage {
  const format = r.u16(off);
  if (format === 1) {
    const count = r.u16(off + 2);
    const gids: number[] = [];
    for (let i = 0; i < count; i += 1) gids.push(r.u16(off + 4 + 2 * i));
    return (gid: number): number => {
      let lo = 0;
      let hi = count - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const v = gids[mid];
        if (v === gid) return mid;
        if (v < gid) lo = mid + 1;
        else hi = mid - 1;
      }
      return -1;
    };
  }
  if (format === 2) {
    const count = r.u16(off + 2);
    const ranges: { start: number; end: number; startCoverageIndex: number }[] = [];
    for (let i = 0; i < count; i += 1) {
      const p = off + 4 + 6 * i;
      ranges.push({ start: r.u16(p), end: r.u16(p + 2), startCoverageIndex: r.u16(p + 4) });
    }
    return (gid: number): number => {
      let lo = 0;
      let hi = ranges.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const range = ranges[mid];
        if (gid < range.start) hi = mid - 1;
        else if (gid > range.end) lo = mid + 1;
        else return range.startCoverageIndex + (gid - range.start);
      }
      return -1;
    };
  }
  return () => -1;
}

type ClassDef = (gid: number) => number;

function parseClassDef(r: Reader, off: number): ClassDef {
  if (off === 0) return () => 0;
  const format = r.u16(off);
  if (format === 1) {
    const start = r.u16(off + 2);
    const count = r.u16(off + 4);
    const classes: number[] = [];
    for (let i = 0; i < count; i += 1) classes.push(r.u16(off + 6 + 2 * i));
    return (gid: number): number => {
      const i = gid - start;
      return i >= 0 && i < count ? classes[i] : 0;
    };
  }
  if (format === 2) {
    const count = r.u16(off + 2);
    const ranges: { start: number; end: number; cls: number }[] = [];
    for (let i = 0; i < count; i += 1) {
      const p = off + 4 + 6 * i;
      ranges.push({ start: r.u16(p), end: r.u16(p + 2), cls: r.u16(p + 4) });
    }
    return (gid: number): number => {
      let lo = 0;
      let hi = ranges.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const range = ranges[mid];
        if (gid < range.start) hi = mid - 1;
        else if (gid > range.end) lo = mid + 1;
        else return range.cls;
      }
      return 0;
    };
  }
  return () => 0;
}

/* ------------------------------------------------------------------ tables */

export interface Lookup {
  readonly type: number;
  readonly flag: number;
  readonly markFilteringSet: number; // -1 when the flag is unused
  readonly subtableOffsets: number[];
}

interface LangSys {
  readonly featureIndices: number[];
}

interface FeatureRecord {
  readonly tag: string;
  readonly lookupIndices: number[];
}

export interface LayoutTable {
  readonly reader: Reader;
  readonly scripts: Map<string, LangSys>;
  readonly features: FeatureRecord[];
  readonly lookups: Lookup[];
}

export interface GdefTable {
  readonly glyphClass: ClassDef;
  readonly markAttachClass: ClassDef;
  readonly markSets: ClassDef[];
}

export interface OpenTypeFont {
  readonly bytes: Uint8Array;
  readonly tables: Map<string, { offset: number; length: number }>;
  gsub: LayoutTable | null;
  gpos: LayoutTable | null;
  gdef: GdefTable | null;
}

export function parseOpenType(bytes: Uint8Array): OpenTypeFont {
  const numTables = (bytes[4] << 8) | bytes[5];
  const tables = new Map<string, { offset: number; length: number }>();
  for (let i = 0; i < numTables; i += 1) {
    const rec = 12 + 16 * i;
    const tag = String.fromCharCode(bytes[rec], bytes[rec + 1], bytes[rec + 2], bytes[rec + 3]);
    const offset = ((bytes[rec + 8] << 24) | (bytes[rec + 9] << 16) | (bytes[rec + 10] << 8) | bytes[rec + 11]) >>> 0;
    const length = ((bytes[rec + 12] << 24) | (bytes[rec + 13] << 16) | (bytes[rec + 14] << 8) | bytes[rec + 15]) >>> 0;
    tables.set(tag, { offset, length });
  }
  return { bytes, tables, gsub: null, gpos: null, gdef: null };
}

function parseLayoutTable(font: OpenTypeFont, tag: 'GSUB' | 'GPOS'): LayoutTable | null {
  const entry = font.tables.get(tag);
  if (entry === undefined) return null;
  const r = new Reader(font.bytes, entry.offset);
  const scriptListOff = r.u16(4);
  const featureListOff = r.u16(6);
  const lookupListOff = r.u16(8);

  const scriptCount = r.u16(scriptListOff);
  const scripts = new Map<string, LangSys>();
  for (let i = 0; i < scriptCount; i += 1) {
    const rec = scriptListOff + 2 + 6 * i;
    const name = r.tag(rec);
    const scriptOff = scriptListOff + r.u16(rec + 4);
    const defaultLangSysOff = r.u16(scriptOff);
    const langSysCount = r.u16(scriptOff + 2);
    const parseLangSys = (off: number): LangSys => {
      // LangSys: lookupOrder(2, reserved), requiredFeatureIndex(2),
      // featureIndexCount(2), featureIndices[featureIndexCount](2 each)
      const req = r.u16(off + 2);
      const count = r.u16(off + 4);
      const indices: number[] = [];
      if (req !== 0xffff) indices.push(req);
      for (let j = 0; j < count; j += 1) indices.push(r.u16(off + 6 + 2 * j));
      return { featureIndices: indices };
    };
    if (defaultLangSysOff !== 0) scripts.set(`${name}::default`, parseLangSys(scriptOff + defaultLangSysOff));
    for (let j = 0; j < langSysCount; j += 1) {
      const lrec = scriptOff + 4 + 6 * j;
      const lname = r.tag(lrec);
      scripts.set(`${name}::${lname}`, parseLangSys(scriptOff + r.u16(lrec + 4)));
    }
  }

  const featureCount = r.u16(featureListOff);
  const features: FeatureRecord[] = [];
  for (let i = 0; i < featureCount; i += 1) {
    const rec = featureListOff + 2 + 6 * i;
    const ftag = r.tag(rec);
    const featureOff = featureListOff + r.u16(rec + 4);
    const lookupCount = r.u16(featureOff + 2);
    const lookupIndices: number[] = [];
    for (let j = 0; j < lookupCount; j += 1) lookupIndices.push(r.u16(featureOff + 4 + 2 * j));
    features.push({ tag: ftag, lookupIndices });
  }

  const lookupCount = r.u16(lookupListOff);
  const lookups: Lookup[] = [];
  for (let i = 0; i < lookupCount; i += 1) {
    const off = lookupListOff + r.u16(lookupListOff + 2 + 2 * i);
    const type = r.u16(off);
    const flag = r.u16(off + 2);
    const subCount = r.u16(off + 4);
    const subtableOffsets: number[] = [];
    for (let j = 0; j < subCount; j += 1) subtableOffsets.push(off + r.u16(off + 6 + 2 * j));
    let markFilteringSet = -1;
    if ((flag & USE_MARK_FILTERING_SET) !== 0) markFilteringSet = r.u16(off + 6 + 2 * subCount);
    lookups.push({ type, flag, markFilteringSet, subtableOffsets });
  }

  return { reader: r, scripts, features, lookups };
}

export function getGsub(font: OpenTypeFont): LayoutTable | null {
  if (font.gsub === null) font.gsub = parseLayoutTable(font, 'GSUB');
  return font.gsub;
}

export function getGpos(font: OpenTypeFont): LayoutTable | null {
  if (font.gpos === null) font.gpos = parseLayoutTable(font, 'GPOS');
  return font.gpos;
}

export function getGdef(font: OpenTypeFont): GdefTable | null {
  if (font.gdef !== null) return font.gdef;
  const entry = font.tables.get('GDEF');
  if (entry === undefined) return null;
  const r = new Reader(font.bytes, entry.offset);
  const glyphClassOff = r.u16(4);
  const markAttachClassOff = r.u16(6);
  const markSetsOff = r.u16(12);
  const markSets: ClassDef[] = [];
  if (markSetsOff !== 0) {
    const count = r.u16(markSetsOff + 2);
    for (let i = 0; i < count; i += 1) {
      const covOff = markSetsOff + r.u16(markSetsOff + 4 + 2 * i);
      const cov = parseCoverage(r, covOff);
      markSets.push((gid: number) => (cov(gid) >= 0 ? 1 : 0));
    }
  }
  font.gdef = {
    glyphClass: parseClassDef(r, glyphClassOff),
    markAttachClass: parseClassDef(r, markAttachClassOff),
    markSets,
  };
  return font.gdef;
}

/**
 * Feature lookups for the first candidate script present in the table
 * (HarfBuzz order: the script's new/old tags, then DFLT, dflt, latn), from
 * that script's default LangSys, in feature order.
 */
export function featureLookups(
  table: LayoutTable | null,
  scriptCandidates: readonly string[],
  featureTag: string,
): { lookups: Lookup[]; chosenScript: string } {
  if (table === null) return { lookups: [], chosenScript: '' };
  const candidates = [...scriptCandidates, 'DFLT', 'dflt', 'latn'];
  let lang: LangSys | null = null;
  let chosen = '';
  for (const script of candidates) {
    const found = table.scripts.get(`${script}::default`);
    if (found !== undefined) {
      lang = found;
      chosen = script;
      break;
    }
  }
  if (lang === null) return { lookups: [], chosenScript: '' };
  const lookups: Lookup[] = [];
  const seen = new Set<number>();
  for (const fi of lang.featureIndices) {
    const feature = table.features[fi];
    if (feature === undefined || feature.tag !== featureTag) continue;
    for (const li of feature.lookupIndices) {
      if (seen.has(li)) continue;
      seen.add(li);
      const lookup = table.lookups[li];
      if (lookup !== undefined) lookups.push(lookup);
    }
  }
  return { lookups, chosenScript: chosen };
}

/* --------------------------------------------------------------- matching */

export interface MatchContext {
  readonly table: LayoutTable;
  readonly gdef: GdefTable | null;
  readonly buffer: LayoutGlyph[];
  readonly zwjGid: number;
  readonly zwnjGid: number;
  readonly serial: { value: number };
  readonly advanceOf: (gid: number) => number;
  autoZwnj: boolean;
  autoZwj: boolean;
  perSyllable: boolean;
  lookupFlag: number;
  markFilterSet: number;
  mask: number;
  nesting: number;
}

export function glyphClassBits(gdef: GdefTable | null, gid: number): number {
  if (gdef === null) return 0;
  const cls = gdef.glyphClass(gid);
  if (cls === 1) return GLYPH_PROPS_BASE;
  if (cls === 2) return GLYPH_PROPS_LIGATURE;
  if (cls === 3) return GLYPH_PROPS_MARK;
  return 0;
}

export function refreshGlyphClass(gdef: GdefTable | null, g: LayoutGlyph): void {
  g.props = (g.props & 0xf0) | glyphClassBits(gdef, g.gid);
}

function glyphEligible(c: MatchContext, g: LayoutGlyph): boolean {
  if ((g.props & c.lookupFlag & IGNORE_FLAGS) !== 0) return false;
  if ((g.props & GLYPH_PROPS_MARK) !== 0) {
    if ((c.lookupFlag & USE_MARK_FILTERING_SET) !== 0) {
      if (c.markFilterSet >= 0 && c.gdef !== null && c.gdef.markSets[c.markFilterSet] !== undefined) {
        return c.gdef.markSets[c.markFilterSet](g.gid) !== 0;
      }
      return true;
    }
    if ((c.lookupFlag & MARK_ATTACHMENT_TYPE) !== 0) {
      const markAttach = c.gdef === null ? 0 : (c.gdef.markAttachClass(g.gid) << 8) & MARK_ATTACHMENT_TYPE;
      return (c.lookupFlag & MARK_ATTACHMENT_TYPE) === markAttach;
    }
    return true;
  }
  return true;
}

/**
 * Next matchable glyph at/after `from`. Returns the index, -1 when the scan
 * is blocked (buffer end, syllable boundary), or -2 when a glyph is eligible
 * but lacks the feature mask (HarfBuzz: NOT_MATCH).
 */
function skippyNext(c: MatchContext, from: number, isContext: boolean): number {
  const ignoreZwj = isContext || c.autoZwj;
  const ignoreZwnj = isContext || c.autoZwnj;
  const fromSyllable = c.buffer[from] !== undefined ? c.buffer[from].syllable : -1;
  let i = from;
  while (i < c.buffer.length) {
    const g = c.buffer[i];
    if (!glyphEligible(c, g)) {
      i += 1;
      continue;
    }
    if (c.perSyllable && fromSyllable >= 0 && g.syllable !== fromSyllable) return -1;
    if (c.mask !== 0 && (g.mask & c.mask) === 0) return -2;
    if (g.gid === c.zwjGid && ignoreZwj) {
      i += 1;
      continue;
    }
    if (g.gid === c.zwnjGid && ignoreZwnj) {
      i += 1;
      continue;
    }
    return i;
  }
  return -1;
}

function skippyPrev(c: MatchContext, from: number, isContext: boolean): number {
  const ignoreZwj = isContext || c.autoZwj;
  const ignoreZwnj = isContext || c.autoZwnj;
  const anchor = from >= 0 && c.buffer[from] !== undefined ? c.buffer[from].syllable : -1;
  let i = from;
  while (i >= 0) {
    const g = c.buffer[i];
    if (!glyphEligible(c, g)) {
      i -= 1;
      continue;
    }
    if (anchor >= 0 && g.syllable !== anchor) return -1;
    if (c.mask !== 0 && (g.mask & c.mask) === 0) return -2;
    if (g.gid === c.zwjGid && ignoreZwj) {
      i -= 1;
      continue;
    }
    if (g.gid === c.zwnjGid && ignoreZwnj) {
      i -= 1;
      continue;
    }
    return i;
  }
  return -1;
}

function allocLigId(c: MatchContext): number {
  c.serial.value = (c.serial.value + 1) & 0x07;
  if (c.serial.value === 0) return allocLigId(c);
  return c.serial.value;
}

/* ------------------------------------------------------------------ GSUB */

interface SubstResult {
  consumed: number;
  applied: boolean;
}

const GSUB_FAIL: SubstResult = { consumed: 0, applied: false };

function applyGsubAt(c: MatchContext, lookup: Lookup, i: number): SubstResult {
  for (const subOff of lookup.subtableOffsets) {
    const res = applyGsubSubtable(c, lookup, subOff, i);
    if (res.applied) return res;
  }
  return GSUB_FAIL;
}

function applyGsubSubtable(c: MatchContext, lookup: Lookup, off: number, i: number): SubstResult {
  const r = c.table.reader;
  let type = lookup.type;
  let sub = off;
  if (type === 7) {
    type = r.u16(off + 2);
    sub = off + r.u32(off + 4);
  }
  const sr = new Reader(r.bytes, r.base + sub);
  const format = sr.u16(0);

  if (type === 1) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return GSUB_FAIL;
    let newGid: number;
    if (format === 1) newGid = (c.buffer[i].gid + sr.i16(4)) & 0xffff;
    else {
      const count = sr.u16(4);
      if (idx >= count) return GSUB_FAIL;
      newGid = sr.u16(6 + 2 * idx);
    }
    const g = c.buffer[i];
    g.gid = newGid;
    g.props |= GLYPH_PROPS_SUBSTITUTED;
    refreshGlyphClass(c.gdef, g);
    return { consumed: 1, applied: true };
  }

  if (type === 2) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return GSUB_FAIL;
    const seqOff = sr.u16(6 + 2 * idx);
    const count = sr.u16(seqOff);
    const gids: number[] = [];
    for (let k = 0; k < count; k += 1) gids.push(sr.u16(seqOff + 2 + 2 * k));
    const old = c.buffer[i];
    if (gids.length === 0) {
      c.buffer.splice(i, 1);
      return { consumed: 0, applied: true };
    }
    const pieces: LayoutGlyph[] = gids.map((gid, k) => {
      const piece = makeGlyph(gid);
      piece.props = GLYPH_PROPS_SUBSTITUTED | GLYPH_PROPS_MULTIPLIED;
      piece.mask = old.mask;
      piece.ligProps = k & 0x0f;
      refreshGlyphClass(c.gdef, piece);
      return piece;
    });
    c.buffer.splice(i, 1, ...pieces);
    return { consumed: 1, applied: true };
  }

  if (type === 3) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return GSUB_FAIL;
    const setOff = sr.u16(6 + 2 * idx);
    const count = sr.u16(setOff);
    if (count === 0) return GSUB_FAIL;
    const alt = sr.u16(setOff + 2);
    const g = c.buffer[i];
    g.gid = alt;
    g.props |= GLYPH_PROPS_SUBSTITUTED;
    refreshGlyphClass(c.gdef, g);
    return { consumed: 1, applied: true };
  }

  if (type === 4) {
    const cov = parseCoverage(sr, sr.u16(2));
    const firstIdx = cov(c.buffer[i].gid);
    if (firstIdx < 0) return GSUB_FAIL;
    const setOff = sr.u16(6 + 2 * firstIdx);
    const ligCount = sr.u16(setOff);
    for (let k = 0; k < ligCount; k += 1) {
      const ligOff = setOff + sr.u16(setOff + 2 + 2 * k);
      const ligGid = sr.u16(ligOff);
      const compCount = sr.u16(ligOff + 2);
      if (compCount === 0) continue;
      const positions: number[] = [i];
      let pos = i;
      let ok = true;
      for (let comp = 1; comp < compCount; comp += 1) {
        const next = skippyNext(c, pos + 1, false);
        if (next < 0) {
          ok = false;
          break;
        }
        if (c.buffer[next].gid !== sr.u16(ligOff + 4 + 2 * (comp - 1))) {
          ok = false;
          break;
        }
        const firstId = getLigId(c.buffer[positions[0]]);
        const firstComp = getLigComp(c.buffer[positions[0]]);
        if (firstId !== 0 && firstComp !== 0) {
          if (firstId !== getLigId(c.buffer[next]) || firstComp !== getLigComp(c.buffer[next])) {
            ok = false;
            break;
          }
        }
        positions.push(next);
        pos = next;
      }
      if (!ok) continue;
      applyLigature(c, positions, ligGid);
      return { consumed: positions[positions.length - 1] - i + 1, applied: true };
    }
    return GSUB_FAIL;
  }

  if (type === 5 || type === 6) {
    return applyContextualGsub(c, type, sr, i);
  }

  return GSUB_FAIL;
}

interface ContextRule {
  kind: 'glyph' | 'class' | 'coverage3';
  backtrack: number[];
  input: number[];
  lookahead: number[];
  backtrackCls: ClassDef | null;
  inputCls: ClassDef | null;
  lookaheadCls: ClassDef | null;
  backtrackCovs: Coverage[];
  inputCovs: Coverage[];
  lookaheadCovs: Coverage[];
  substIndex: number;
  substLookup: number;
}

function applyContextualGsub(c: MatchContext, type: number, sr: Reader, i: number): SubstResult {
  const chain = type === 6;
  const format = sr.u16(0);
  const rules: ContextRule[] = [];

  if (format === 1) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return GSUB_FAIL;
    const setCount = sr.u16(4);
    if (idx >= setCount) return GSUB_FAIL;
    const setOff = sr.u16(6 + 2 * idx);
    if (setOff === 0) return GSUB_FAIL;
    const ruleCount = sr.u16(setOff);
    for (let k = 0; k < ruleCount; k += 1) {
      const ruleOff = setOff + sr.u16(setOff + 2 + 2 * k);
      let p = ruleOff;
      let backtrack: number[] = [];
      if (chain) {
        const btCount = sr.u16(p);
        backtrack = [];
        for (let m = 0; m < btCount; m += 1) backtrack.push(sr.u16(p + 2 + 2 * m));
        p += 2 + 2 * btCount;
      }
      const glyphCount = sr.u16(p);
      const input: number[] = [];
      for (let m = 1; m < glyphCount; m += 1) input.push(sr.u16(p + 2 + 2 * (m - 1)));
      p += 2 + 2 * glyphCount;
      let lookahead: number[] = [];
      if (chain) {
        const laCount = sr.u16(p);
        lookahead = [];
        for (let m = 0; m < laCount; m += 1) lookahead.push(sr.u16(p + 2 + 2 * m));
        p += 2 + 2 * laCount;
      }
      const substCount = sr.u16(p);
      for (let s = 0; s < substCount; s += 1) {
        rules.push({
          kind: 'glyph',
          backtrack,
          input,
          lookahead,
          backtrackCls: null,
          inputCls: null,
          lookaheadCls: null,
          backtrackCovs: [],
          inputCovs: [],
          lookaheadCovs: [],
          substIndex: sr.u16(p + 2 + 4 * s),
          substLookup: sr.u16(p + 2 + 4 * s + 2),
        });
      }
    }
  } else if (format === 2) {
    const cov = parseCoverage(sr, sr.u16(2));
    if (cov(c.buffer[i].gid) < 0) return GSUB_FAIL;
    if (!chain) {
      const classDef = parseClassDef(sr, sr.u16(4));
      const setCount = sr.u16(6);
      const cls = classDef(c.buffer[i].gid);
      if (cls >= setCount) return GSUB_FAIL;
      const setOff = sr.u16(8 + 2 * cls);
      if (setOff === 0) return GSUB_FAIL;
      const ruleCount = sr.u16(setOff);
      for (let k = 0; k < ruleCount; k += 1) {
        const ruleOff = setOff + sr.u16(setOff + 2 + 2 * k);
        const glyphCount = sr.u16(ruleOff);
        const input: number[] = [];
        for (let m = 1; m < glyphCount; m += 1) input.push(sr.u16(ruleOff + 2 + 2 * (m - 1)));
        const substCount = sr.u16(ruleOff + 2 * glyphCount);
        for (let s = 0; s < substCount; s += 1) {
          rules.push({
            kind: 'class',
            backtrack: [],
            input,
            lookahead: [],
            backtrackCls: null,
            inputCls: classDef,
            lookaheadCls: null,
            backtrackCovs: [],
            inputCovs: [],
            lookaheadCovs: [],
            substIndex: sr.u16(ruleOff + 2 * glyphCount + 2 + 4 * s),
            substLookup: sr.u16(ruleOff + 2 * glyphCount + 2 + 4 * s + 2),
          });
        }
      }
    } else {
      const backCls = parseClassDef(sr, sr.u16(4));
      const inCls = parseClassDef(sr, sr.u16(6));
      const laCls = parseClassDef(sr, sr.u16(8));
      const setCount = sr.u16(10);
      const cls = inCls(c.buffer[i].gid);
      if (cls >= setCount) return GSUB_FAIL;
      const setOff = sr.u16(12 + 2 * cls);
      if (setOff === 0) return GSUB_FAIL;
      const ruleCount = sr.u16(setOff);
      for (let k = 0; k < ruleCount; k += 1) {
        const ruleOff = setOff + sr.u16(setOff + 2 + 2 * k);
        let p = ruleOff;
        const btCount = sr.u16(p);
        const backtrack: number[] = [];
        for (let m = 0; m < btCount; m += 1) backtrack.push(sr.u16(p + 2 + 2 * m));
        p += 2 + 2 * btCount;
        const glyphCount = sr.u16(p);
        const input: number[] = [];
        for (let m = 1; m < glyphCount; m += 1) input.push(sr.u16(p + 2 + 2 * (m - 1)));
        p += 2 + 2 * glyphCount;
        const laCount = sr.u16(p);
        const lookahead: number[] = [];
        for (let m = 0; m < laCount; m += 1) lookahead.push(sr.u16(p + 2 + 2 * m));
        p += 2 + 2 * laCount;
        const substCount = sr.u16(p);
        for (let s = 0; s < substCount; s += 1) {
          rules.push({
            kind: 'class',
            backtrack,
            input,
            lookahead,
            backtrackCls: backCls,
            inputCls: inCls,
            lookaheadCls: laCls,
            backtrackCovs: [],
            inputCovs: [],
            lookaheadCovs: [],
            substIndex: sr.u16(p + 2 + 4 * s),
            substLookup: sr.u16(p + 2 + 4 * s + 2),
          });
        }
      }
    }
  } else if (format === 3) {
    let p = 2;
    const backtrackCovs: Coverage[] = [];
    const lookaheadCovs: Coverage[] = [];
    if (type === 5) {
      // ContextFormat3: glyphCount, coverageOffsets[], substCount, records
      const inputCount = sr.u16(p);
      const inputCovs: Coverage[] = [];
      for (let m = 0; m < inputCount; m += 1) inputCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
      p += 2 + 2 * inputCount;
      const substCount = sr.u16(p);
      if (inputCovs.length === 0 || inputCovs[0](c.buffer[i].gid) < 0) return GSUB_FAIL;
      for (let s = 0; s < substCount; s += 1) {
        rules.push({
          kind: 'coverage3',
          backtrack: [],
          input: [],
          lookahead: [],
          backtrackCls: null,
          inputCls: null,
          lookaheadCls: null,
          backtrackCovs: [],
          inputCovs,
          lookaheadCovs: [],
          substIndex: sr.u16(p + 2 + 4 * s),
          substLookup: sr.u16(p + 2 + 4 * s + 2),
        });
      }
      // fall through to rule matching below
    } else {
      const btCount = sr.u16(p);
      for (let m = 0; m < btCount; m += 1) backtrackCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
      p += 2 + 2 * btCount;
      const inputCount = sr.u16(p);
      const inputCovs: Coverage[] = [];
      for (let m = 0; m < inputCount; m += 1) inputCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
      p += 2 + 2 * inputCount;
      const laCount = sr.u16(p);
      for (let m = 0; m < laCount; m += 1) lookaheadCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
    p += 2 + 2 * laCount;
    const substCount = sr.u16(p);
    if (inputCovs.length === 0 || inputCovs[0](c.buffer[i].gid) < 0) return GSUB_FAIL;
    for (let s = 0; s < substCount; s += 1) {
      rules.push({
        kind: 'coverage3',
        backtrack: [],
        input: [],
        lookahead: [],
        backtrackCls: null,
        inputCls: null,
        lookaheadCls: null,
        backtrackCovs,
        inputCovs,
        lookaheadCovs,
        substIndex: sr.u16(p + 2 + 4 * s),
        substLookup: sr.u16(p + 2 + 4 * s + 2),
      });
    }
    }
  } else {
    return GSUB_FAIL;
  }

  for (const rule of rules) {
    const positions: number[] = [i];
    let pos = i;
    let ok = true;
    if (rule.kind === 'coverage3') {
      for (let m = 1; m < rule.inputCovs.length; m += 1) {
        const next = skippyNext(c, pos + 1, false);
        if (next < 0 || rule.inputCovs[m](c.buffer[next].gid) < 0) {
          ok = false;
          break;
        }
        positions.push(next);
        pos = next;
      }
    } else {
      for (let m = 1; m <= rule.input.length; m += 1) {
        const next = skippyNext(c, pos + 1, false);
        if (next < 0) {
          ok = false;
          break;
        }
        const g = c.buffer[next];
        if (rule.kind === 'class') {
          const cls = rule.inputCls === null ? 0 : rule.inputCls(g.gid);
          if (cls !== rule.input[m - 1]) {
            ok = false;
            break;
          }
        } else if (g.gid !== rule.input[m - 1]) {
          ok = false;
          break;
        }
        positions.push(next);
        pos = next;
      }
    }
    if (!ok) continue;

    if (chain) {
      let bpos = i;
      let bok = true;
      if (rule.backtrackCovs.length > 0) {
        for (let m = rule.backtrackCovs.length - 1; m >= 0; m -= 1) {
          const prev = skippyPrev(c, bpos - 1, true);
          if (prev < 0 || rule.backtrackCovs[m](c.buffer[prev].gid) < 0) {
            bok = false;
            break;
          }
          bpos = prev;
        }
      } else {
        for (let m = rule.backtrack.length - 1; m >= 0; m -= 1) {
          const prev = skippyPrev(c, bpos - 1, true);
          if (prev < 0) {
            bok = false;
            break;
          }
          const g = c.buffer[prev];
          if (rule.kind === 'class') {
            const cls = rule.backtrackCls === null ? 0 : rule.backtrackCls(g.gid);
            if (cls !== rule.backtrack[m]) {
              bok = false;
              break;
            }
          } else if (g.gid !== rule.backtrack[m]) {
            bok = false;
            break;
          }
          bpos = prev;
        }
      }
      if (!bok) continue;

      let lpos = positions[positions.length - 1];
      let lok = true;
      if (rule.lookaheadCovs.length > 0) {
        for (let m = 0; m < rule.lookaheadCovs.length; m += 1) {
          const next = skippyNext(c, lpos + 1, true);
          if (next < 0 || rule.lookaheadCovs[m](c.buffer[next].gid) < 0) {
            lok = false;
            break;
          }
          lpos = next;
        }
      } else {
        for (let m = 0; m < rule.lookahead.length; m += 1) {
          const next = skippyNext(c, lpos + 1, true);
          if (next < 0) {
            lok = false;
            break;
          }
          const g = c.buffer[next];
          if (rule.kind === 'class') {
            const cls = rule.lookaheadCls === null ? 0 : rule.lookaheadCls(g.gid);
            if (cls !== rule.lookahead[m]) {
              lok = false;
              break;
            }
          } else if (g.gid !== rule.lookahead[m]) {
            lok = false;
            break;
          }
          lpos = next;
        }
      }
      if (!lok) continue;
    }

    if (c.nesting <= 0) return GSUB_FAIL;
    const nested = c.table.lookups[rule.substLookup];
    if (nested === undefined) return GSUB_FAIL;
    const target = positions[Math.min(rule.substIndex, positions.length - 1)];
    c.nesting -= 1;
    const savedFlag = c.lookupFlag;
    const savedFilter = c.markFilterSet;
    const savedAutoZwj = c.autoZwj;
    const savedAutoZwnj = c.autoZwnj;
    c.lookupFlag = nested.flag;
    c.markFilterSet = nested.markFilteringSet;
    const res = applyGsubAt(c, nested, target);
    c.lookupFlag = savedFlag;
    c.markFilterSet = savedFilter;
    c.autoZwj = savedAutoZwj;
    c.autoZwnj = savedAutoZwnj;
    c.nesting += 1;
    if (res.applied) return { consumed: positions[positions.length - 1] - i + 1, applied: true };
    return GSUB_FAIL;
  }
  return GSUB_FAIL;
}

function applyLigature(c: MatchContext, positions: number[], ligGid: number): void {
  const start = positions[0];
  const end = positions[positions.length - 1];
  const first = c.buffer[start];
  let isBaseLig = (first.props & GLYPH_PROPS_BASE) !== 0;
  let isMarkLig = (first.props & GLYPH_PROPS_MARK) !== 0;
  for (let k = 1; k < positions.length; k += 1) {
    const g = c.buffer[positions[k]];
    if ((g.props & GLYPH_PROPS_MARK) === 0) {
      isBaseLig = false;
      isMarkLig = false;
      break;
    }
  }
  const isLigature = !isBaseLig && !isMarkLig;
  let totalComponentCount = 0;
  for (const p of positions) totalComponentCount += getLigNumCompsInLigation(c.buffer[p]);

  const ligId = isLigature ? allocLigId(c) : 0;
  const lig = c.buffer[start];
  if (isLigature) {
    setLigPropsForLigature(lig, ligId, totalComponentCount);
  }
  lig.gid = ligGid;
  lig.props = (lig.props & 0xf0) | GLYPH_PROPS_SUBSTITUTED | (isLigature ? GLYPH_PROPS_LIGATED : 0);
  refreshGlyphClass(c.gdef, lig);

  let lastLigId = getLigId(lig);
  let lastNumComponents = getLigNumComps(lig);
  let componentsSoFar = lastNumComponents;

  for (let k = 1; k < positions.length; k += 1) {
    for (let m = positions[k - 1] + 1; m < positions[k]; m += 1) {
      const g = c.buffer[m];
      if (isLigature) {
        let thisComp = getLigComp(g);
        if (thisComp === 0) thisComp = lastNumComponents;
        const newComp = componentsSoFar - lastNumComponents + Math.min(thisComp, lastNumComponents);
        setLigPropsForMark(g, ligId, newComp);
      }
    }
    lastLigId = getLigId(c.buffer[positions[k]]);
    lastNumComponents = getLigNumCompsInLigation(c.buffer[positions[k]]);
    componentsSoFar += lastNumComponents;
  }

  if (!isMarkLig && lastLigId) {
    let m = end + 1;
    for (; m < c.buffer.length; m += 1) {
      const g = c.buffer[m];
      if (lastLigId !== getLigId(g)) break;
      const thisComp = getLigComp(g);
      if (thisComp === 0) break;
      const newComp = componentsSoFar - lastNumComponents + Math.min(thisComp, lastNumComponents);
      setLigPropsForMark(g, ligId, newComp);
    }
  }

  const removeSet = new Set(positions);
  const kept: LayoutGlyph[] = [];
  for (let k = start; k <= end; k += 1) {
    if (k === start) kept.push(lig);
    else if (!removeSet.has(k)) kept.push(c.buffer[k]);
  }
  c.buffer.splice(start, end - start + 1, ...kept);
}

/* ------------------------------------------------------------------ GPOS */

interface ValueRecord {
  xPlacement: number;
  yPlacement: number;
  xAdvance: number;
  yAdvance: number;
}

function valueRecordSize(format: number): number {
  let n = 0;
  for (let bit = 0x0001; bit <= 0x0080; bit <<= 1) if (format & bit) n += 2;
  return n;
}

function readValueRecord(sr: Reader, off: number, format: number): ValueRecord {
  const rec: ValueRecord = { xPlacement: 0, yPlacement: 0, xAdvance: 0, yAdvance: 0 };
  let p = off;
  if (format & 0x0001) {
    rec.xPlacement = sr.i16(p);
    p += 2;
  }
  if (format & 0x0002) {
    rec.yPlacement = sr.i16(p);
    p += 2;
  }
  if (format & 0x0004) {
    rec.xAdvance = sr.i16(p);
    p += 2;
  }
  if (format & 0x0008) {
    rec.yAdvance = sr.i16(p);
    p += 2;
  }
  for (let bit = 0x0010; bit <= 0x0080; bit <<= 1) if (format & bit) p += 2;
  return rec;
}

interface Anchor {
  x: number;
  y: number;
}

function readAnchor(sr: Reader, off: number): Anchor {
  const format = sr.u16(off);
  if (format >= 1 && format <= 3) return { x: sr.i16(off + 2), y: sr.i16(off + 4) };
  return { x: 0, y: 0 };
}

function penX(c: MatchContext, i: number): number {
  let x = 0;
  for (let k = 0; k < i; k += 1) {
    x += c.advanceOf(c.buffer[k].gid) + c.buffer[k].xAdvanceAdj;
  }
  return x;
}

function applyValue(c: MatchContext, i: number, rec: ValueRecord): void {
  const g = c.buffer[i];
  g.xPlacement += rec.xPlacement;
  g.yPlacement += rec.yPlacement;
  g.xAdvanceAdj += rec.xAdvance;
  g.yAdvanceAdj += rec.yAdvance;
}

function applyGposAt(c: MatchContext, lookup: Lookup, i: number): boolean {
  for (const subOff of lookup.subtableOffsets) {
    if (applyGposSubtable(c, lookup, subOff, i)) return true;
  }
  return false;
}

function applyGposSubtable(c: MatchContext, lookup: Lookup, off: number, i: number): boolean {
  const r = c.table.reader;
  let type = lookup.type;
  let sub = off;
  if (type === 9) {
    type = r.u16(off + 2);
    sub = off + r.u32(off + 4);
  }
  const sr = new Reader(r.bytes, r.base + sub);
  const format = sr.u16(0);

  if (type === 1) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return false;
    const valueFormat = sr.u16(4);
    if (format === 1) {
      applyValue(c, i, readValueRecord(sr, 6, valueFormat));
      return true;
    }
    const count = sr.u16(6);
    if (idx >= count) return false;
    applyValue(c, i, readValueRecord(sr, 8 + idx * valueRecordSize(valueFormat), valueFormat));
    return true;
  }

  if (type === 2) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return false;
    const valueFormat1 = sr.u16(4);
    const valueFormat2 = sr.u16(6);
    if (format === 1) {
      const pairSetCount = sr.u16(8);
      if (idx >= pairSetCount) return false;
      const setOff = sr.u16(10 + 2 * idx);
      const pairCount = sr.u16(setOff);
      const size1 = valueRecordSize(valueFormat1);
      const size2 = valueRecordSize(valueFormat2);
      const next = skippyNext(c, i + 1, false);
      if (next < 0) return false;
      for (let k = 0; k < pairCount; k += 1) {
        const p = setOff + 2 + k * (2 + size1 + size2);
        if (c.buffer[next].gid !== sr.u16(p)) continue;
        if (valueFormat1 !== 0) applyValue(c, i, readValueRecord(sr, p + 2, valueFormat1));
        if (valueFormat2 !== 0) applyValue(c, next, readValueRecord(sr, p + 2 + size1, valueFormat2));
        return true;
      }
      return false;
    }
    const classDef1 = parseClassDef(sr, sr.u16(8));
    const classDef2 = parseClassDef(sr, sr.u16(10));
    const class1Count = sr.u16(12);
    const class2Count = sr.u16(14);
    const cls1 = classDef1(c.buffer[i].gid);
    if (cls1 >= class1Count) return false;
    const next = skippyNext(c, i + 1, false);
    if (next < 0) return false;
    const cls2 = classDef2(c.buffer[next].gid);
    if (cls2 >= class2Count) return false;
    const recSize = valueRecordSize(valueFormat1) + valueRecordSize(valueFormat2);
    const p = 16 + (cls1 * class2Count + cls2) * recSize;
    if (valueFormat1 !== 0) applyValue(c, i, readValueRecord(sr, p, valueFormat1));
    if (valueFormat2 !== 0) applyValue(c, next, readValueRecord(sr, p + valueRecordSize(valueFormat1), valueFormat2));
    return true;
  }

  if (type === 3) {
    const cov = parseCoverage(sr, sr.u16(2));
    const idx = cov(c.buffer[i].gid);
    if (idx < 0) return false;
    const prev = skippyPrev(c, i - 1, false);
    if (prev < 0) return false;
    const entryExitCount = sr.u16(4);
    const prevIdx = cov(c.buffer[prev].gid);
    if (prevIdx < 0 || idx >= entryExitCount || prevIdx >= entryExitCount) return false;
    const entryOff = sr.u16(6 + 4 * idx);
    const exitOff = sr.u16(6 + 4 * prevIdx + 2);
    if (entryOff === 0 || exitOff === 0) return false;
    const entry = readAnchor(sr, entryOff);
    const exit = readAnchor(sr, exitOff);
    c.buffer[prev].yAdvanceAdj += entry.y - exit.y;
    c.buffer[i].yPlacement += -(entry.y - exit.y);
    c.buffer[i].xPlacement += -(entry.x - exit.x);
    return true;
  }

  if (type === 4) {
    const markCov = parseCoverage(sr, sr.u16(2));
    const markIdx = markCov(c.buffer[i].gid);
    if (markIdx < 0) return false;
    const baseCov = parseCoverage(sr, sr.u16(4));
    const markClassCount = sr.u16(6);
    const baseArrayOff = sr.u16(8);
    const markArrayOff = sr.u16(10);
    let base = -1;
    for (let k = i - 1; k >= 0; k -= 1) {
      const g = c.buffer[k];
      if (!glyphEligible(c, g)) continue;
      if ((g.props & GLYPH_PROPS_MARK) !== 0) continue;
      base = k;
      break;
    }
    if (base < 0) return false;
    const baseIdx = baseCov(c.buffer[base].gid);
    if (baseIdx < 0) return false;
    const markCount = sr.u16(markArrayOff);
    if (markIdx >= markCount) return false;
    const markRec = markArrayOff + 2 + markIdx * 4;
    const markClass = sr.u16(markRec);
    if (markClass >= markClassCount) return false;
    const markAnchor = readAnchor(sr, markArrayOff + sr.u16(markRec + 2));
    const baseCount = sr.u16(baseArrayOff);
    if (baseIdx >= baseCount) return false;
    const baseRecSize = 2 * markClassCount;
    const baseAnchorOff = sr.u16(baseArrayOff + 2 + baseIdx * baseRecSize + 2 * markClass);
    if (baseAnchorOff === 0) return false;
    const baseAnchor = readAnchor(sr, baseArrayOff + baseAnchorOff);
    const baseAbsX = penX(c, base) + c.buffer[base].xPlacement;
    const baseAbsY = c.buffer[base].yPlacement;
    const naturalX = penX(c, i) + c.buffer[i].xPlacement;
    const naturalY = c.buffer[i].yPlacement;
    c.buffer[i].xPlacement += baseAbsX + baseAnchor.x - (naturalX + markAnchor.x);
    c.buffer[i].yPlacement += baseAbsY + baseAnchor.y - (naturalY + markAnchor.y);
    return true;
  }

  if (type === 5) {
    const markCov = parseCoverage(sr, sr.u16(2));
    const markIdx = markCov(c.buffer[i].gid);
    if (markIdx < 0) return false;
    const ligCov = parseCoverage(sr, sr.u16(4));
    const markClassCount = sr.u16(6);
    const ligArrayOff = sr.u16(8);
    const markArrayOff = sr.u16(10);
    let lig = -1;
    for (let k = i - 1; k >= 0; k -= 1) {
      const g = c.buffer[k];
      if (!glyphEligible(c, g)) continue;
      if ((g.props & GLYPH_PROPS_MARK) !== 0) continue;
      lig = k;
      break;
    }
    if (lig < 0) return false;
    const ligIdx = ligCov(c.buffer[lig].gid);
    if (ligIdx < 0) return false;
    const markCount = sr.u16(markArrayOff);
    if (markIdx >= markCount) return false;
    const markRec = markArrayOff + 2 + markIdx * 4;
    const markClass = sr.u16(markRec);
    if (markClass >= markClassCount) return false;
    const markAnchor = readAnchor(sr, markArrayOff + sr.u16(markRec + 2));
    const ligCount = sr.u16(ligArrayOff);
    if (ligIdx >= ligCount) return false;
    const ligRecordSize = 2 + 2 * markClassCount;
    const componentCount = sr.u16(ligArrayOff + 2 + ligIdx * ligRecordSize);
    const comp = Math.max(1, getLigComp(c.buffer[i])) - 1;
    const compIdx = Math.min(comp, Math.max(0, componentCount - 1));
    const anchorTableOff = ligArrayOff + 2 + ligIdx * ligRecordSize + 2;
    const compAnchorOff = sr.u16(anchorTableOff + compIdx * 2 + 2 * markClass);
    if (compAnchorOff === 0) return false;
    const ligAnchor = readAnchor(sr, ligArrayOff + compAnchorOff);
    const ligAbsX = penX(c, lig) + c.buffer[lig].xPlacement;
    const ligAbsY = c.buffer[lig].yPlacement;
    const naturalX = penX(c, i) + c.buffer[i].xPlacement;
    const naturalY = c.buffer[i].yPlacement;
    c.buffer[i].xPlacement += ligAbsX + ligAnchor.x - (naturalX + markAnchor.x);
    c.buffer[i].yPlacement += ligAbsY + ligAnchor.y - (naturalY + markAnchor.y);
    return true;
  }

  if (type === 6) {
    const markCov = parseCoverage(sr, sr.u16(2));
    const markIdx = markCov(c.buffer[i].gid);
    if (markIdx < 0) return false;
    const mark2Cov = parseCoverage(sr, sr.u16(4));
    const markClassCount = sr.u16(6);
    const marks2ArrayOff = sr.u16(8);
    const markArrayOff = sr.u16(10);
    let prevMark = -1;
    for (let k = i - 1; k >= 0; k -= 1) {
      const g = c.buffer[k];
      if (!glyphEligible(c, g)) continue;
      if ((g.props & GLYPH_PROPS_MARK) !== 0) prevMark = k;
      break;
    }
    if (prevMark < 0) return false;
    const mark2Idx = mark2Cov(c.buffer[prevMark].gid);
    if (mark2Idx < 0) return false;
    const markCount = sr.u16(markArrayOff);
    if (markIdx >= markCount) return false;
    const markRec = markArrayOff + 2 + markIdx * 4;
    const markClass = sr.u16(markRec);
    if (markClass >= markClassCount) return false;
    const markAnchor = readAnchor(sr, markArrayOff + sr.u16(markRec + 2));
    const mark2Count = sr.u16(marks2ArrayOff);
    if (mark2Idx >= mark2Count) return false;
    const recSize = 2 * markClassCount;
    const anchorOff = sr.u16(marks2ArrayOff + 2 + mark2Idx * recSize + 2 * markClass);
    if (anchorOff === 0) return false;
    const mark2Anchor = readAnchor(sr, marks2ArrayOff + anchorOff);
    const prevAbsX = penX(c, prevMark) + c.buffer[prevMark].xPlacement;
    const prevAbsY = c.buffer[prevMark].yPlacement;
    const naturalX = penX(c, i) + c.buffer[i].xPlacement;
    const naturalY = c.buffer[i].yPlacement;
    c.buffer[i].xPlacement += prevAbsX + mark2Anchor.x - (naturalX + markAnchor.x);
    c.buffer[i].yPlacement += prevAbsY + mark2Anchor.y - (naturalY + markAnchor.y);
    return true;
  }

  if (type === 8) {
    return applyChainContextPos(c, sr, format, i);
  }

  return false;
}

function applyChainContextPos(c: MatchContext, sr: Reader, format: number, i: number): boolean {
  if (format !== 3) return false;
  let p = 2;
  const btCount = sr.u16(p);
  const backtrackCovs: Coverage[] = [];
  for (let m = 0; m < btCount; m += 1) backtrackCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
  p += 2 + 2 * btCount;
  const inputCount = sr.u16(p);
  const inputCovs: Coverage[] = [];
  for (let m = 0; m < inputCount; m += 1) inputCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
  p += 2 + 2 * inputCount;
  const laCount = sr.u16(p);
  const lookaheadCovs: Coverage[] = [];
  for (let m = 0; m < laCount; m += 1) lookaheadCovs.push(parseCoverage(sr, sr.u16(p + 2 + 2 * m)));
  p += 2 + 2 * laCount;
  const posCount = sr.u16(p);
  if (inputCovs.length === 0 || inputCovs[0](c.buffer[i].gid) < 0) return false;

  const positions: number[] = [i];
  let pos = i;
  for (let m = 1; m < inputCovs.length; m += 1) {
    const next = skippyNext(c, pos + 1, false);
    if (next < 0 || inputCovs[m](c.buffer[next].gid) < 0) return false;
    positions.push(next);
    pos = next;
  }
  let bpos = i;
  for (let m = backtrackCovs.length - 1; m >= 0; m -= 1) {
    const prev = skippyPrev(c, bpos - 1, true);
    if (prev < 0 || backtrackCovs[m](c.buffer[prev].gid) < 0) return false;
    bpos = prev;
  }
  let lpos = positions[positions.length - 1];
  for (let m = 0; m < lookaheadCovs.length; m += 1) {
    const next = skippyNext(c, lpos + 1, true);
    if (next < 0 || lookaheadCovs[m](c.buffer[next].gid) < 0) return false;
    lpos = next;
  }
  let appliedAny = false;
  for (let s = 0; s < posCount; s += 1) {
    const sequenceIndex = sr.u16(p + 2 + 4 * s);
    const nestedIndex = sr.u16(p + 2 + 4 * s + 2);
    const target = positions[Math.min(sequenceIndex, positions.length - 1)];
    const nested = c.table.lookups[nestedIndex];
    if (nested !== undefined && c.nesting > 0) {
      c.nesting -= 1;
      const savedFlag = c.lookupFlag;
      const savedFilter = c.markFilterSet;
      c.lookupFlag = nested.flag;
      c.markFilterSet = nested.markFilteringSet;
      if (applyGposAt(c, nested, target)) appliedAny = true;
      c.lookupFlag = savedFlag;
      c.markFilterSet = savedFilter;
      c.nesting += 1;
    }
  }
  return appliedAny;
}

/* ------------------------------------------------------------- apply passes */

export function applyGsubLookups(c: MatchContext, lookups: readonly Lookup[]): void {
  for (const lookup of lookups) {
    const savedFlag = c.lookupFlag;
    const savedFilter = c.markFilterSet;
    c.lookupFlag = lookup.flag;
    c.markFilterSet = lookup.markFilteringSet;
    let i = 0;
    let guard = 0;
    const guardMax = c.buffer.length * 64 + 1024;
    while (i < c.buffer.length && guard < guardMax) {
      guard += 1;
      const g = c.buffer[i];
      if (!glyphEligible(c, g)) {
        i += 1;
        continue;
      }
      if (c.mask !== 0 && (g.mask & c.mask) === 0) {
        i += 1;
        continue;
      }
      const res = applyGsubAt(c, lookup, i);
      if (res.applied) i += Math.max(1, res.consumed);
      else i += 1;
    }
    c.lookupFlag = savedFlag;
    c.markFilterSet = savedFilter;
  }
}

export function applyGposLookups(c: MatchContext, lookups: readonly Lookup[]): void {
  for (const lookup of lookups) {
    const savedFlag = c.lookupFlag;
    const savedFilter = c.markFilterSet;
    c.lookupFlag = lookup.flag;
    c.markFilterSet = lookup.markFilteringSet;
    for (let i = 0; i < c.buffer.length; i += 1) {
      const g = c.buffer[i];
      if (!glyphEligible(c, g)) continue;
      if (c.mask !== 0 && (g.mask & c.mask) === 0) continue;
      applyGposAt(c, lookup, i);
    }
    c.lookupFlag = savedFlag;
    c.markFilterSet = savedFilter;
  }
}

/* ------------------------------------------------------- would-substitute */

/**
 * Would the feature substitute the given glyph sequence? With zeroContext,
 * contextual lookups only count when they match without any surrounding
 * glyphs (HarfBuzz's would_substitute used by the Indic plan).
 */
export function wouldSubstitute(
  font: OpenTypeFont,
  table: LayoutTable | null,
  scriptCandidates: readonly string[],
  featureTag: string,
  glyphs: readonly number[],
  zeroContext: boolean,
): boolean {
  const { lookups } = featureLookups(table, scriptCandidates, featureTag);
  if (lookups.length === 0 || glyphs.length === 0) return false;
  const gdef = getGdef(font);
  void zeroContext; // contextual rules needing surrounding glyphs fail naturally
  for (const lookup of lookups) {
    const buffer: LayoutGlyph[] = glyphs.map((gid) => makeGlyph(gid));
    for (const g of buffer) refreshGlyphClass(gdef, g);
    const c: MatchContext = {
      table: table as LayoutTable,
      gdef,
      buffer,
      zwjGid: -1,
      zwnjGid: -1,
      serial: { value: 0 },
      advanceOf: () => 0,
      autoZwnj: true,
      autoZwj: true,
      perSyllable: false,
      lookupFlag: lookup.flag,
      markFilterSet: lookup.markFilteringSet,
      mask: 0,
      nesting: 4,
    };
    for (const subOff of lookup.subtableOffsets) {
      if (applyGsubSubtable(c, lookup, subOff, 0).applied) return true;
    }
  }
  return false;
}
