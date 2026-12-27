import { writeFileSync, readFileSync, appendFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { sources } from './sources/index.js';
import { fetchText, delay } from './lib/http.js';
import { merge, toUpdate } from './lib/merge.js';
import { healthProblem } from './lib/health.js';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '../data');
const DATA_FILE = join(DATA_DIR, 'updates.json');
const HEALTH_FILE = join(DATA_DIR, 'health.json');

const DELAY_BETWEEN_REQUESTS = 1500;

const data = JSON.parse(readFileSync(DATA_FILE, 'utf-8'));
const before = JSON.stringify(data.competitors);
const health = [];

// A failing source must not stop the run: the others still merge and deploy,
// and check-health.js fails the workflow afterwards so the breakage is visible.
for (const source of sources) {
  const vendor = vendorFor(source);
  let found = 0;
  let error;

  try {
    const fetched = await fetchUpdates(source);
    found = fetched.length;
    vendor.updates = merge(vendor.updates, fetched);
    error = healthProblem(source, found, vendor.updates);
  } catch (cause) {
    error = cause.message;
  }

  health.push({ id: source.id, name: source.name, ok: !error, found, minExpected: source.minExpected, error });
}

// Only write when content changed, so that commits and `lastUpdated` mean
// something was actually published.
const changed = JSON.stringify(data.competitors) !== before;

if (changed) {
  data.lastUpdated = new Date().toISOString();
  writeFileSync(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
}

writeFileSync(HEALTH_FILE, `${JSON.stringify({
  checkedAt: new Date().toISOString(),
  changed,
  sources: health
}, null, 2)}\n`);

reportSummary();

async function fetchUpdates(source) {
  const updates = [];

  for (const url of source.urls) {
    const items = source.parse(await fetchText(url));
    if (!items.length) throw new Error(`Nothing found on ${url}, its format has probably changed`);

    updates.push(...items.map(toUpdate).filter(Boolean));
    await delay(DELAY_BETWEEN_REQUESTS);
  }

  return updates;
}

function vendorFor({ id, name }) {
  let vendor = data.competitors.find((candidate) => candidate.id === id);

  if (!vendor) {
    vendor = { id, name, updates: [] };
    data.competitors.push(vendor);
  }

  return vendor;
}

function reportSummary() {
  const summary = [
    '| Source | Found | Min | Status |',
    '| --- | --- | --- | --- |',
    ...health.map(({ name, found, minExpected, error }) =>
      `| ${name} | ${found} | ${minExpected} | ${error ? `❌ ${error}` : '✅ ok'} |`),
    '',
    changed ? 'Feed content changed.' : 'No feed content changes.',
    ''
  ].join('\n');

  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
}
