import { parseXml, findAll, textOf } from '../lib/dom.js';

/** RSS feed: one `<item>` per release. */
export default {
  id: 'amplitude',
  name: 'Amplitude',
  urls: ['https://amplitude.com/releases/feed.xml'],
  minExpected: 25,
  maxAgeDays: 30, // longest gap seen in 2026: 11 days

  parse(xml) {
    return findAll(parseXml(xml), 'item').map((item) => ({
      title: textOf(item, 'title'),
      description: textOf(item, 'description') || textOf(item, 'content:encoded'),
      date: textOf(item, 'pubDate'),
      url: textOf(item, 'link')
    }));
  }
};
