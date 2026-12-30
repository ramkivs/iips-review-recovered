/**
 * Strict calendar-day parsing for filing/knowledge dates.
 *
 * Date-only values and full ISO timestamps are accepted. The returned day is the calendar day written in the
 * input, matching the existing cutoff semantics; it is not a substituted or inferred date. Empty, malformed,
 * impossible, and non-string values are unknown and return null.
 */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function filingDateDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '') return null;

  const isDateOnly = DATE_ONLY.test(text);
  const isInstant = ISO_INSTANT.test(text);
  if (!isDateOnly && !isInstant) return null;

  const day = text.slice(0, 10);
  const parsedDay = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(parsedDay.getTime()) || parsedDay.toISOString().slice(0, 10) !== day) return null;
  if (isInstant && !Number.isFinite(Date.parse(text))) return null;
  return day;
}
