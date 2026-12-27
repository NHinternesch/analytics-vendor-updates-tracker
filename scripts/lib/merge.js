import { parseDate, isFuture } from './dates.js';
import { toPlainText, normalizeTitle } from './text.js';

export const MAX_UPDATES_PER_VENDOR = 500;

/** Turn a parser's raw fields into a feed entry, or null if it is not one. */
export function toUpdate({ title, description, date, url }) {
  const update = {
    title: toPlainText(title, { maxLength: 150 }),
    description: toPlainText(description),
    date: parseDate(date),
    url: url.trim()
  };

  const complete = update.title && update.description && update.date && update.url;
  return complete && !isFuture(update.date) ? update : null;
}

/**
 * Merge fetched updates into the stored ones, newest first.
 *
 * The title identifies an update, because vendors revise dates and links after
 * publishing. The fetched version wins; within one list, the newest does.
 * Stored updates missing from the source are kept.
 */
export function merge(stored, fetched) {
  return [...new Map([...byTitle(stored), ...byTitle(fetched)]).values()]
    .sort(newestFirst)
    .slice(0, MAX_UPDATES_PER_VENDOR);
}

function byTitle(updates) {
  // Oldest first, so the newest of several equal titles is the one that stays.
  const oldestFirst = [...updates].sort(newestFirst).reverse();
  return new Map(oldestFirst.map((update) => [normalizeTitle(update.title), update]));
}

function newestFirst(a, b) {
  return b.date.localeCompare(a.date) || a.title.localeCompare(b.title);
}
