import test from 'node:test';
import assert from 'node:assert/strict';
import { sources } from '../scripts/sources/index.js';
import { toUpdate } from '../scripts/lib/merge.js';

// Samples copy the real page structure, with invented content.

const parse = (id, text) => sources
  .find((source) => source.id === id)
  .parse(text)
  .map(toUpdate)
  .filter(Boolean);

test('every source has the same shape', () => {
  for (const source of sources) {
    assert.deepEqual(Object.keys(source), ['id', 'name', 'urls', 'minExpected', 'maxAgeDays', 'parse']);
  }
});

test('Google: features under dated headings', () => {
  const page = 'https://support.google.com/analytics/answer/9164320';

  assert.deepEqual(parse('google-analytics', `
    <h2>Releases</h2>
    <h2 id="12112025">December 11, 2025</h2>
    <h3>Feature one</h3><p>First paragraph.</p><ul><li>A list item</li></ul>
    <h3>Feature two</h3><p>Another &amp; longer one.</p>
    <h2>November 6, 2025</h2>
    <h3>Feature three</h3><p>No anchor on this heading.</p>
    <h2 id="x">December 1, 2099</h2>
    <h3>Future feature</h3><p>Not listed yet.</p>`), [
    { title: 'Feature one', description: 'First paragraph. A list item', date: '2025-12-11', url: `${page}#12112025` },
    { title: 'Feature two', description: 'Another & longer one.', date: '2025-12-11', url: `${page}#12112025` },
    { title: 'Feature three', description: 'No anchor on this heading.', date: '2025-11-06', url: page }
  ]);
});

test('Amplitude: RSS items, with a fallback to the full text', () => {
  assert.deepEqual(parse('amplitude', `<?xml version="1.0"?><rss><channel><title>Releases</title>
    <item><title><![CDATA[A & B]]></title><link>https://amplitude.com/releases/a</link>
      <pubDate>Wed, 17 Dec 2025 00:00:00 GMT</pubDate><description>Some text</description></item>
    <item><title>C</title><link>https://amplitude.com/releases/c</link>
      <pubDate>Tue, 16 Dec 2025 00:00:00 GMT</pubDate><content:encoded><![CDATA[<p>Full <b>text</b></p>]]></content:encoded></item>
    <item><title>No date</title><link>https://amplitude.com/releases/d</link><description>Text</description></item>
  </channel></rss>`), [
    { title: 'A & B', description: 'Some text', date: '2025-12-17', url: 'https://amplitude.com/releases/a' },
    { title: 'C', description: 'Full text', date: '2025-12-16', url: 'https://amplitude.com/releases/c' }
  ]);
});

test('Adobe: current three-column tables', () => {
  assert.deepEqual(parse('adobe-cja', `
## New or updated features

+-----+-----+-----+
| Feature and description | [Rollout starts](/en/docs/x) | [General Availability](/en/docs/x) |
+-----+-----+-----+
| **Rolling out**\\ | October 14, 2025 | November 3, 2025 |
| Some description:\\ | | |
| | | (Originally planned for January 5, 2020) |
| - First point | | |
| See [docs](/en/docs/a#b). | | |
+-----+-----+-----+
| **GA only**\\ | | October 6, 2025 |
| No link here. | | |
+-----+-----+-----+
| **No exact day**\\ | | End of September 2025 |
| Still listed. | | |
+-----+-----+-----+
| **Future**\\ | | October 6, 2099 |
| Skipped. | | |
+-----+-----+-----+

## Postponed features

+-----+-----+-----+
| **Postponed**\\ | October 1, 2025 | TBD |
| Skipped. | | |
+-----+-----+-----+`), [
    {
      title: 'Rolling out',
      description: 'Some description: First point See docs.',
      date: '2025-10-14',
      url: 'https://experienceleague.adobe.com/en/docs/a#b'
    },
    {
      title: 'GA only',
      description: 'No link here.',
      date: '2025-10-06',
      url: 'https://experienceleague.adobe.com/en/docs/analytics-platform/using/releases/latest'
    },
    {
      title: 'No exact day',
      description: 'Still listed.',
      date: '2025-09',
      url: 'https://experienceleague.adobe.com/en/docs/analytics-platform/using/releases/latest'
    }
  ]);
});

test('Adobe: archived four-column tables with wrapped titles', () => {
  const [update] = parse('adobe-cja', `
+-----+-----+-----+-----+
| **A title that | The description | | June 19,2025 (Originally June 18, 2025) |
| wraps** | wraps too. | | |
+-----+-----+-----+-----+`);

  assert.equal(update.title, 'A title that wraps');
  assert.equal(update.description, 'The description wraps too.');
  assert.equal(update.date, '2025-06-19');
});
