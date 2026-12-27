import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../data');

/**
 * The feed as the frontend consumes it: `updates.json` plus `lastChecked`, the
 * time of the last scrape. That timestamp comes from the gitignored health
 * report because storing it in `updates.json` would mean a commit every day.
 */
export function loadSiteData() {
  const data = JSON.parse(readFileSync(join(DATA_DIR, 'updates.json'), 'utf-8'));

  try {
    const { checkedAt } = JSON.parse(readFileSync(join(DATA_DIR, 'health.json'), 'utf-8'));
    if (checkedAt) data.lastChecked = checkedAt;
  } catch {
    // No scrape has run in this checkout; the UI just omits the check time.
  }

  return data;
}

/**
 * Embed the feed in the page. `<` is escaped so scraped text cannot close the
 * script tag, and the replacement is a function so `$&` and friends in scraped
 * text are not treated as replacement patterns.
 */
export function embedData(html, data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return html.replace('</head>', () => `<script>window.__DATA__ = ${json};</script>\n</head>`);
}
