import { gridRows } from '../lib/markdown.js';
import { parseDate } from '../lib/dates.js';

const ORIGIN = 'https://experienceleague.adobe.com';
const RELEASES_URL = `${ORIGIN}/en/docs/analytics-platform/using/releases`;

// Adobe creates a year's archive page only once that year's first releases are
// archived, so move on to it with a few months' delay. `latest` covers the gap.
const archiveYear = new Date(Date.now() - 120 * 86400000).getUTCFullYear();

/**
 * Release notes as Markdown, one table row per feature. The last two columns
 * are the rollout and general availability dates; what precedes them is the
 * bold title and the description, in one column or (until 2025) two.
 */
export default {
  id: 'adobe-cja',
  name: 'Adobe CJA',
  urls: ['latest', archiveYear, archiveYear - 1].map((page) => `${RELEASES_URL}/${page}.md`),
  minExpected: 25,
  maxAgeDays: 100, // longest gap so far, over the 2025 holidays: 85 days

  parse(markdown) {
    // Postponed features are announced, not released.
    const [released] = markdown.split(/^## Postponed features/m);
    const items = [];

    for (const cells of gridRows(released)) {
      const content = cells.slice(0, -2).join('\n');
      const [bold, title] = content.match(/^\s*\*\*(.+?)\*\*\\?/s) || [];
      if (!title) continue;

      const description = content.slice(bold.length);
      // Drop "(Originally planned for …)" so an old date is never used.
      const [rollout, availability] = cells.slice(-2).map((cell) => cell.replace(/\([^)]*\)/g, ''));

      items.push({
        title,
        description,
        date: parseDate(rollout) || availability,
        url: documentationLink(description) || `${RELEASES_URL}/latest`
      });
    }

    return items;
  }
};

/** First Adobe docs link in the text, else the first link of any kind. */
function documentationLink(text) {
  const links = [...text.matchAll(/\]\(((?:https?:\/\/|\/en\/docs\/)[^\s)]+)/g)]
    .map((match) => new URL(match[1], ORIGIN).href);

  return links.find((link) => link.startsWith(ORIGIN)) || links[0];
}
