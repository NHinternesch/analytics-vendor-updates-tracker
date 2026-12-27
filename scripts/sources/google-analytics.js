import { parseHtml, findAll, following, textContent } from '../lib/dom.js';

const PAGE_URL = 'https://support.google.com/analytics/answer/9164320';

/** Support page: a dated `h2`, then one `h3` plus prose per feature. */
export default {
  id: 'google-analytics',
  name: 'Google Analytics',
  urls: [`${PAGE_URL}?hl=en`],
  minExpected: 5,
  maxAgeDays: 100, // longest gap seen in 2026: 78 days

  parse(html) {
    const items = [];

    for (const heading of findAll(parseHtml(html), 'h2')) {
      const { id } = heading.attribs;

      for (const feature of following(heading, ['h3'], ['h2'])) {
        const prose = following(feature, ['p', 'ul', 'ol'], ['h2', 'h3']);

        items.push({
          title: textContent(feature),
          description: prose.map(textContent).join(' '),
          date: textContent(heading),
          url: id ? `${PAGE_URL}#${id}` : PAGE_URL
        });
      }
    }

    return items;
  }
};
