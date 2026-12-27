import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { merge, MAX_UPDATES_PER_VENDOR } from '../scripts/lib/merge.js';
import { healthProblem } from '../scripts/lib/health.js';
import { fetchText } from '../scripts/lib/http.js';
import { embedData } from '../scripts/lib/site-data.js';
import { parseDate, todayIso } from '../scripts/lib/dates.js';

const update = (title, date, url = 'https://example.com') => ({ title, description: 'd', date, url });

test('merge: a revised date or link replaces the stored update', () => {
  const revised = update('Person-to-account', '2026-10-29', 'u#2');
  assert.deepEqual(merge([update('Person to account', '2026-10-08', 'u#1')], [revised]), [revised]);
});

test('merge: keeps stored updates the source no longer lists', () => {
  assert.deepEqual(
    merge([update('Old', '2026-01-01')], [update('New', '2026-02-01')]).map((u) => u.title),
    ['New', 'Old']
  );
});

test('merge: the newest of several equal titles wins, on every run', () => {
  const fetched = [update('Bug fixes', '2026-01-16'), update('Bug fixes', '2026-02-10')];
  const once = merge([], fetched);

  assert.deepEqual(once.map((u) => u.date), ['2026-02-10']);
  assert.deepEqual(merge(once, fetched), once);
});

test('merge: caps the list', () => {
  const many = Array.from({ length: MAX_UPDATES_PER_VENDOR + 5 }, (_, i) => update(`T${i}`, '2026-01-01'));
  assert.equal(merge([], many).length, MAX_UPDATES_PER_VENDOR);
});

test('health: flags short and stale sources', () => {
  const source = { minExpected: 2, maxAgeDays: 30 };

  assert.equal(healthProblem(source, 2, [{ date: todayIso() }]), null);
  assert.match(healthProblem(source, 1, [{ date: todayIso() }]), /at least 2/);
  assert.match(healthProblem(source, 2, [{ date: '2020-01-01' }]), /days old/);
});

test('fetchText: retries 429 but not 404', async (t) => {
  let hits = 0;
  const server = http.createServer((req, res) => {
    hits++;
    if (req.url === '/gone') res.writeHead(404).end();
    else if (hits === 1) res.writeHead(429, { 'Retry-After': '0' }).end();
    else res.end('ok');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  assert.equal(await fetchText(`${base}/limited`), 'ok');
  assert.equal(hits, 2);

  await assert.rejects(fetchText(`${base}/gone`), /HTTP 404/);
  assert.equal(hits, 3);
});

test('embedData: scraped text cannot break out of the script tag', () => {
  const data = { title: "</script><script>alert(1)</script> $& $' $`" };
  const html = embedData('<head></head><body></body>', data);

  assert.equal(html.match(/<\/script>/g).length, 1);
  const json = html.match(/window\.__DATA__ = (.*);<\/script>/)[1];
  assert.deepEqual(JSON.parse(json), data);
});

test('parseDate: keeps the precision of the text and never guesses', () => {
  assert.equal(parseDate('July 21, 2026'), '2026-07-21');
  assert.equal(parseDate('June 19,2025'), '2025-06-19');
  assert.equal(parseDate('Wed, 17 Dec 2025 00:00:00 GMT'), '2025-12-17');

  assert.equal(parseDate('September 2026'), '2026-09');
  assert.equal(parseDate('End of July, 2026'), '2026-07');
  assert.equal(parseDate('August or September 2026'), '2026-09');
  assert.equal(parseDate('First half of 2026'), '2026');

  for (const none of ['TBD', '', undefined, 'January 15']) assert.equal(parseDate(none), null);
});
