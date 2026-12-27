import amplitude from './amplitude.js';
import adobeCja from './adobe-cja.js';
import googleAnalytics from './google-analytics.js';

/**
 * Every vendor is a plain object of the same shape:
 *
 *   id           stable slug, also the filter key in the UI
 *   name         display name
 *   urls         pages to fetch
 *   minExpected  fewest items a healthy run returns
 *   maxAgeDays   how old the newest entry may get before the source counts as stale
 *   parse(text)  one fetched page -> Array<{ title, description, date, url }>
 *
 * `parse` returns text as found on the page. Cleaning, date parsing, merging
 * and health checks are shared, so a parser only has to locate the fields.
 */
export const sources = [googleAnalytics, adobeCja, amplitude];
