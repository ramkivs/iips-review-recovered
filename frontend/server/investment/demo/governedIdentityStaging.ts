/**
 * Stages a classified COPY of a committed identity source set for frontend suites.
 *
 * The Phase-1 governed-field gate refuses assessability for a security whose roster record
 * carries no verified NSE 4-tier `industryClassification`. The admitted evidence packs the
 * served-route suites provision from (REL-1 Infosys, WI7 Marico, WI8 KEC) predate that field,
 * so every observation over them resolves INELIGIBLE. Their bytes are admitted evidence and
 * stay untouched; instead, suites provision from a staged copy with the classification record
 * supplied — the same operator-supplies-classification shape the PHASE1 packs use.
 *
 * Tier provenance (fixture supply, asserted nowhere as operator truth):
 *   - Infosys / Marico: copied verbatim from their PHASE1-IDENTITY pack records
 *     (`evidence/real-issuer/PHASE1-IDENTITY-2026-12-31/{technology,consumer}`), same issuers,
 *     checksum-pinned there.
 *   - KEC: the IN07 branch of the repo-pinned NSE taxonomy structure PDF
 *     (`nse-industry-classification-structure-2023-07.pdf`): Industrials → Construction →
 *     Construction, whose definition expressly includes EPC companies. KEC has no PHASE1 pack
 *     yet (Industrials admission is a later phase), so this stands until that pack supplies it.
 * `classificationAsOf` is a fixture vintage predating the suites' pinned clocks; the loader
 * validates its shape and nothing compares it against an as-of date.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TAXONOMY = 'NSE_INDUSTRY_CLASSIFICATION' as const;

export interface FixtureClassification {
  readonly taxonomy: typeof TAXONOMY;
  readonly classificationAsOf: string;
  readonly macroEconomy: string;
  readonly sector: string;
  readonly industry: string;
  readonly basicIndustry: string;
}

/** Verified-classification records keyed by equity ISIN, for the admitted-pack suites. */
export const FIXTURE_CLASSIFICATIONS: Readonly<Record<string, FixtureClassification>> = Object.freeze({
  INE009A01021: {
    taxonomy: TAXONOMY,
    classificationAsOf: '2026-11-01',
    macroEconomy: 'Information Technology',
    sector: 'Information Technology',
    industry: 'IT-Software',
    basicIndustry: 'Computers-Software & Consulting',
  },
  INE196A01026: {
    taxonomy: TAXONOMY,
    classificationAsOf: '2026-11-01',
    macroEconomy: 'Fast Moving Consumer Goods',
    sector: 'Fast Moving Consumer Goods',
    industry: 'Agricultural Food & other Products',
    basicIndustry: 'Edible Oil',
  },
  INE389H01022: {
    taxonomy: TAXONOMY,
    classificationAsOf: '2026-11-01',
    macroEconomy: 'Industrials',
    sector: 'Industrials',
    industry: 'Construction',
    basicIndustry: 'Construction',
  },
});

/**
 * Copy `sourceDir` to `destDir` and supply the fixture classification to every roster security
 * whose ISIN has one. Returns `destDir`. Securities with no fixture classification are left as
 * committed (absent stays absent — the gate still refuses them, visibly).
 */
export function stageClassifiedIdentityDir(sourceDir: string, destDir: string): string {
  cpSync(sourceDir, destDir, { recursive: true });
  const rosterPath = join(destDir, 'eligible-roster.json');
  const roster = JSON.parse(readFileSync(rosterPath, 'utf8')) as {
    securities: Array<Record<string, unknown>>;
  };
  for (const security of roster.securities) {
    const classification = FIXTURE_CLASSIFICATIONS[String(security.isin)];
    if (classification !== undefined) security.industryClassification = { ...classification };
  }
  writeFileSync(rosterPath, `${JSON.stringify(roster, null, 2)}\n`, 'utf8');

  // The same gate also refuses a BSE listing with no governed scrip code. The committed packs
  // already carry the scrip as the BSE entry's governed symbol (500209 Infosys, 531642 Marico —
  // the same codes their PHASE1 pack records declare), so supply it from there; nothing invented.
  const listingMapPath = join(destDir, 'listing-map.json');
  const listingMap = JSON.parse(readFileSync(listingMapPath, 'utf8')) as {
    entries: Array<Record<string, unknown>>;
  };
  for (const entry of listingMap.entries) {
    const symbol = entry.symbol;
    if (entry.exchange === 'BSE' && typeof symbol === 'string' && /^\d{6}$/.test(symbol)) {
      entry.bseScripCode = symbol;
    }
  }
  writeFileSync(listingMapPath, `${JSON.stringify(listingMap, null, 2)}\n`, 'utf8');
  return destDir;
}
