/**
 * `MM-001` (commodity price trend) for the materials `E-06` issuers, derived from the pinned price series under the
 * PA rulings `OD-1`, `OD-7`, `OD-8` and `OD-9`. It derives one input; it scores nothing and freezes nothing.
 *
 * `OD-1`: 100 × (months, of the 60 ending at the fiscal year end, at or below that fiscal year's April–March
 * average) / 60. A diversified issuer's figure is the revenue-weighted average of its commodities' figures.
 *
 * The monthly values come from `materials-series-reads.json`, which names the cells they were read from, and the
 * series each subsegment or revenue line uses come from `commodityIndex` in the intake spec.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const WINDOW = 60;
/** Values this close are equal. The series carry a few decimals, so this only absorbs floating-point error. */
const TIE = 1e-9;

export interface PriceIndex {
  /** Mean of the fiscal year's April–March values. */
  readonly average: number;
  readonly monthsAtOrBelow: number;
  /** 0–100, unrounded. */
  readonly index: number;
}

export interface Mm001Line {
  readonly line: string;
  readonly series: string;
  readonly revenue: number;
  readonly weightPct: number;
  readonly monthsAtOrBelow: number;
}

export interface Mm001Record {
  readonly slotId: string;
  readonly nseSymbol: string;
  readonly fiscalYear: string;
  readonly subSegment: string;
  /** `MM_COMMODITY_PRICE_INDEX`, 0–100, two decimals. */
  readonly value: number;
  readonly series?: string;
  readonly yearAverage?: number;
  readonly monthsAtOrBelow?: number;
  readonly basket?: readonly Mm001Line[];
  readonly leftOut?: readonly { readonly line: string; readonly revenue: number; readonly reason: string }[];
}

const round = (x: number, places: number): number => Math.round(x * 10 ** places) / 10 ** places;

/** Months since year 0, for `YYYY-MM`. */
const monthNumber = (month: string): number => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

/** `values` are monthly from `from` (`YYYY-MM`). `FY25` runs April 2024 to March 2025. */
export function priceIndex(from: string, values: readonly number[], fiscalYear: string): PriceIndex {
  const match = /^FY(\d\d)$/.exec(fiscalYear);
  if (!match) throw new Error(`not a fiscal year: ${fiscalYear}`);
  const end = monthNumber(`20${match[1]}-03`);
  const offset = end - WINDOW + 1 - monthNumber(from);
  if (offset < 0 || offset + WINDOW > values.length) throw new Error(`series does not cover the 60 months to March 20${match[1]}`);
  const window = values.slice(offset, offset + WINDOW);
  if (!window.every(Number.isFinite)) throw new Error(`series has a gap in the 60 months to March 20${match[1]}`);
  const average = window.slice(-12).reduce((sum, v) => sum + v, 0) / 12;
  const monthsAtOrBelow = window.filter((v) => v - average <= TIE * Math.abs(average)).length;
  return { average, monthsAtOrBelow, index: (100 * monthsAtOrBelow) / WINDOW };
}

const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));

/** Every materials record's `MM-001`, derived from the intake directory. Throws on anything it cannot price. */
export function deriveMm001(dir: string): Mm001Record[] {
  const spec = readJson(dir, 'materials-intake-spec.json');
  const config = spec.commodityIndex;
  const reads = readJson(dir, config.reads);
  const byId = new Map<string, any>(reads.series.map((s: any) => [s.id, s]));

  const series = (id: string): number[] => {
    const composite = config.composites[id];
    if (!composite) {
      const read = byId.get(id);
      if (!read) throw new Error(`no series read for ${id}`);
      return read.values;
    }
    const parts = composite.parts.map((part: string) => {
      const read = byId.get(part);
      if (!read || !(read.weight > 0)) throw new Error(`no weighted series read for ${part}`);
      return read;
    });
    const total = parts.reduce((sum: number, p: any) => sum + p.weight, 0);
    return parts[0].values.map((_: number, i: number) => parts.reduce((sum: number, p: any) => sum + p.weight * p.values[i], 0) / total);
  };
  const index = (id: string, fiscalYear: string): PriceIndex => priceIndex(reads.window.from, series(id), fiscalYear);

  return readJson(dir, 'materials-extraction.json').records.map((record: any): Mm001Record => {
    const { slotId } = record;
    const [, nseSymbol, fiscalYear] = slotId.split('-');
    const issuer = spec.issuers.find((i: any) => i.nseSymbol === nseSymbol);
    if (!issuer) throw new Error(`${slotId}: ${nseSymbol} is not an issuer of this intake`);
    const head = { slotId, nseSymbol, fiscalYear, subSegment: issuer.subSegment as string };

    if (issuer.subSegment !== 'diversified') {
      const id = config.bySubSegment[issuer.subSegment];
      if (!id) throw new Error(`${slotId}: no series for ${issuer.subSegment}`);
      const own = index(id, fiscalYear);
      return { ...head, value: round(own.index, 2), series: id, yearAverage: round(own.average, 4), monthsAtOrBelow: own.monthsAtOrBelow };
    }

    const revenue = record.reads[0].values.revenueByCommodity;
    if (revenue?.presence !== 'PRESENT') throw new Error(`${slotId}: revenueByCommodity is not present`);
    const { lines, excluded } = config.diversified;
    const priced: [string, number][] = [];
    const leftOut: { line: string; revenue: number; reason: string }[] = [];
    for (const [line, amount] of Object.entries(revenue.value as Record<string, number>)) {
      if (lines[line]) priced.push([line, amount]);
      else if (excluded[line]) leftOut.push({ line, revenue: amount, reason: excluded[line] });
      else throw new Error(`${slotId}: revenue line "${line}" is neither priced nor excluded`);
    }
    const total = priced.reduce((sum, [, amount]) => sum + amount, 0);
    let value = 0;
    const basket = priced.map(([line, amount]): Mm001Line => {
      const own = index(lines[line], fiscalYear);
      value += (amount / total) * own.index;
      return { line, series: lines[line], revenue: amount, weightPct: round((100 * amount) / total, 4), monthsAtOrBelow: own.monthsAtOrBelow };
    });
    return { ...head, value: round(value, 2), basket, leftOut };
  });
}

/** The recorded artefact, rebuilt from the intake directory. */
export function mm001Document(dir: string): unknown {
  return {
    derivationId: 'W11-EV-MAT-MM001-001',
    metric: 'MM_COMMODITY_PRICE_INDEX',
    record: readJson(dir, 'materials-intake-spec.json').commodityIndex.record,
    note: 'A derived input, 0–100. It is not a score, and nothing is frozen.',
    records: deriveMm001(dir),
  };
}
