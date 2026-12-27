const MONTHS = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
};

const MONTH = Object.keys(MONTHS).join('|');
const LONG_DATE = new RegExp(`\\b(${MONTH})\\s+(\\d{1,2}),?\\s*(\\d{4})\\b`, 'i');
const MONTH_ONLY = new RegExp(`\\b(${MONTH}),?\\s+(\\d{4})\\b`, 'i');
const YEAR_ONLY = /\b(20\d{2})\b/;

// RSS dates ("Wed, 17 Dec 2025 …") and ISO 8601.
const MACHINE_DATE = /^([a-z]{3}, \d{1,2} [a-z]{3} \d{4}|\d{4}-\d{2}-\d{2})\b/i;

/**
 * Parse a date as precisely as the text states it: `YYYY-MM-DD`, `YYYY-MM`
 * ("End of July, 2026") or `YYYY` ("First half of 2026"). Null if there is none.
 *
 * All three sort correctly as strings. Never hand vague text to `Date`: it
 * guesses a specific day.
 */
export function parseDate(input) {
  const text = String(input || '').trim();

  const long = text.match(LONG_DATE);
  if (long) {
    return toIsoDay(Date.UTC(Number(long[3]), MONTHS[long[1].toLowerCase()], Number(long[2])));
  }

  if (MACHINE_DATE.test(text)) return toIsoDay(text);

  const month = text.match(MONTH_ONLY);
  if (month) {
    return `${month[2]}-${String(MONTHS[month[1].toLowerCase()] + 1).padStart(2, '0')}`;
  }

  return text.match(YEAR_ONLY)?.[1] ?? null;
}

/** True when a parsed date is later than today (UTC). The current month is not. */
export function isFuture(date) {
  return date > todayIso();
}

/** Whole days between a parsed date and today (UTC). */
export function daysSince(isoDay) {
  return Math.round((Date.parse(todayIso()) - Date.parse(isoDay)) / 86400000);
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDay(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
