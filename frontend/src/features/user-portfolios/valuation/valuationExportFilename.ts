/**
 * Export file naming for the valuation result page: `<PortfolioName>_<ddmmyyyy>.pdf|.xlsx`.
 *
 * DATE BASIS (owner's choice, disclosed on the page and in both files)
 *
 *   The date is the VALUATION EVALUATION TIME (`view.evaluatedAt`) rendered in India
 *   Standard Time (Asia/Kolkata, UTC+05:30) — the recommendation for this NSE/BSE
 *   personal-use workflow. It is deliberately NOT a holding's observation date and NOT
 *   the stored revision's capture date. The original UTC timestamps travel inside both
 *   files unchanged; only the filename date is localised. A different date basis can be
 *   adopted later by changing this module alone.
 *
 * SANITISATION
 *
 *   Only the FILENAME is sanitised; the portfolio's displayed name is never rewritten
 *   anywhere in the UI. Control characters, path separators, Windows-invalid characters,
 *   bidi-override spoofing characters and trailing dots/spaces are removed or replaced,
 *   the base is length-capped, and an absent/empty name falls back to a fixed token —
 *   so the download can never address a path outside the browser's chosen location.
 *
 * COLLISIONS
 *
 *   Nothing is silently overwritten: the page states that an existing file with the same
 *   name is handled by the browser (suffix or prompt), which is the visible behaviour.
 */

/** The disclosed filename timezone for this workflow. */
export const VALUATION_EXPORT_TIMEZONE = 'Asia/Kolkata';
export const VALUATION_EXPORT_TIMEZONE_LABEL = 'India Standard Time (Asia/Kolkata, UTC+05:30)';

/** Fixed fallback when the portfolio has no usable display name. */
const ABSENT_NAME_BASE = 'portfolio';

/** Fallback date token when `evaluatedAt` cannot be parsed (never a different date's). */
const UNDATED_TOKEN = 'undated';

/** Longest sanitised name stem, leaving room for `_ddmmyyyy` + extension on any filesystem. */
const MAX_NAME_STEM = 80;

/**
 * Filename-invalid, path-building and spoofing characters. Applied to the filename only.
 * `<>:"/\|?*` are the Windows-invalid set (a superset of what browsers strip); the
 * control range covers NUL and C0/C1 controls; the bidi ranges are override isolates
 * that can visually reorder an extension.
 */
const UNSAFE_FILENAME = /[\u0000-\u001f\u007f-\u009f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g;

/** Windows reserved device names — prefixed rather than renamed, so the name stays recognisable. */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

/**
 * Sanitises a portfolio display name for use as a filename stem. Purely mechanical:
 * the input string itself is never modified anywhere it is displayed.
 */
export function sanitizeFilenameStem(rawName: string): string {
  const stripped = rawName.replace(UNSAFE_FILENAME, '').replace(/\s+/g, ' ').trim().replace(/[. ]+$/g, '');
  const capped = stripped.slice(0, MAX_NAME_STEM).trim().replace(/[. ]+$/g, '');
  if (capped === '' || capped === '.' || capped === '..') return ABSENT_NAME_BASE;
  if (WINDOWS_RESERVED.test(capped)) return `_${capped}`;
  return capped;
}

/**
 * `ddmmyyyy` for `isoTimestamp` as observed in India Standard Time.
 *
 * Returns `undated` (never another day's date, never capturedAt) when the timestamp is
 * not a parseable instant.
 */
export function valuationExportDateToken(isoTimestamp: string): string {
  const instant = new Date(isoTimestamp);
  if (Number.isNaN(instant.getTime())) return UNDATED_TOKEN;
  // `en-CA` formats as YYYY-MM-DD in every ICU build, which makes the dd/mm split stable.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VALUATION_EXPORT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (year === undefined || month === undefined || day === undefined) return UNDATED_TOKEN;
  return `${day}${month}${year}`;
}

/** The full filename stem: sanitised name + underscore + evaluation-date token. */
export function valuationExportFilenameStem(portfolioName: string | null, evaluatedAt: string): string {
  const nameStem = portfolioName === null ? ABSENT_NAME_BASE : sanitizeFilenameStem(portfolioName);
  return `${nameStem}_${valuationExportDateToken(evaluatedAt)}`;
}

/** One export filename, e.g. `PortfolioName_15122026.pdf`. */
export function valuationExportFilename(
  portfolioName: string | null,
  evaluatedAt: string,
  extension: 'pdf' | 'xlsx',
): string {
  return `${valuationExportFilenameStem(portfolioName, evaluatedAt)}.${extension}`;
}
