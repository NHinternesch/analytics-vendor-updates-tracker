# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An automated tracker for monitoring news and product releases from three major analytics competitors: Google Analytics, Adobe CJA, and Amplitude. Designed for GitHub Pages deployment with automated daily scraping via GitHub Actions.

## Commands

### Development
```bash
npm install              # Install dependencies (htmlparser2 is the only one)
npm run dev             # Start dev server at http://localhost:3000
```

### Data Collection
```bash
npm run scrape          # Update data/updates.json with latest competitor data
npm run health          # Exit non-zero if any source came back short or stale
```

### Tests
```bash
npm test                # Parser, merge, health and embedding tests (node --test)
```

### Production Build
```bash
npm run build           # Build static site to dist/ with embedded data
```

## Architecture

### Three-Script System

The codebase separates concerns across three independent scripts in `scripts/`:

**1. Development Server (`server.js`)**
- Simple HTTP server for local development
- Serves static files from `public/`
- Provides `/api/updates` endpoint reading `data/updates.json`
- No build step required during development

**2. Production Build (`build.js`)**
- Reads `data/updates.json` and `public/index.html`
- Adds `lastChecked` from `data/health.json`, so the UI can show it without a daily commit
- **Critical pattern**: Embeds data as `window.__DATA__` inline in HTML
- Outputs static `dist/index.html` suitable for GitHub Pages (no API needed)
- Copies assets (logo.png) to `dist/`

**3. Data Scraper (`scraper.js` + `scripts/sources/` + `scripts/lib/`)**
- Runs the same steps for every vendor: fetch `urls` → `parse` → `toUpdate` (clean
  text, parse date) → `merge` → `healthProblem`
- Vendors differ only in their settings and `parse` function (`scripts/sources/`)
- Keeps stored updates the source no longer lists, so a broken vendor cannot wipe data
- Keeps the newest 500 updates per vendor
- **Only writes the file when feed content actually changed** (see below)
- Writes `data/health.json` (gitignored) for the workflow's health gate

**4. Health Gate (`check-health.js`)**
- Reads `data/health.json` and exits 1 if any source is unhealthy (`lib/health.js`):
  under its `minExpected`, or stale (see below)
- Runs as the *last* workflow step, after deploy, so a broken vendor turns the run
  red without blocking the vendors that still work

#### Why the health gate exists

The original scraper caught every error and returned `[]`. When Amplitude
redesigned its releases page in June 2026, the scraper silently found 0 items and
the workflow reported success for ~6 weeks. Nothing in the pipeline could tell
"no news today" apart from "totally broken". Any new source **must** declare a
`minExpected` floor so that failure mode cannot recur.

A count floor is not enough. In October 2026 Adobe stopped updating the GitHub
file we read; it kept returning 5 valid items, so runs stayed green for two months
while the published page moved on. Every source therefore also declares
`maxAgeDays`, the longest its newest entry may age before the run turns red. A page
on which `parse` finds nothing at all is always an error.

#### Why writes are conditional

`lastUpdated` used to be rewritten on every run, so `git diff` always reported a
change and the workflow committed daily no matter what. 49 of every 60 data
commits changed nothing but the timestamp. The scraper now fingerprints the
`competitors` array and skips the write entirely when nothing moved, which makes
`lastUpdated` mean "when the feed last actually changed" and makes git history a
usable record of vendor activity.

### Data Flow

```
Daily:  scraper.js → data/updates.json → [git commit] → GitHub Actions
Deploy: build.js → dist/index.html (with embedded data) → GitHub Pages

Dev:    data/updates.json ← server.js ← fetch('/api/updates') ← browser
```

### Frontend Architecture (`public/index.html`)

Single-file vanilla JavaScript application with no external dependencies:

**CompetitionTracker class** manages:
- Data loading: Checks for `window.__DATA__` (production) or fetches `/api/updates` (dev)
- State: `searchQuery`, `selectedCompetitor`, `allUpdates`, `filteredUpdates`
- Filtering: Real-time search across title/description/competitor + competitor selection
- Rendering: Imperative DOM updates based on filtered state

**Key methods**:
- `flattenUpdates()`: Transforms nested competitor structure into flat array with competitor metadata
- `filterUpdates()`: Applies search and competitor filters
- `render()`: Updates competitor list, feed, and empty states

## Data Structure

`data/updates.json` schema:

```javascript
{
  "competitors": [
    {
      "id": "competitor-slug",       // Used for filtering
      "name": "Display Name",         // Shown in UI
      "updates": [
        {
          "title": "Update Title",
          "description": "Description",
          "date": "YYYY-MM-DD",       // or YYYY-MM / YYYY if the vendor gives no day
          "url": "https://source.com" // External link
        }
      ]
    }
  ],
  "lastUpdated": "2025-12-18T10:30:00Z"  // ISO 8601 timestamp
}
```

## Extending Functionality

### Adding Competitors

Create a module in `scripts/sources/` with exactly this shape, then register it in
`scripts/sources/index.js`. No other wiring is needed.

```javascript
export default {
  id: 'new-competitor',            // stable slug, also the UI filter key
  name: 'New Competitor Name',     // display name
  urls: ['https://example.com/releases.xml'],
  minExpected: 5,                  // fewest items a healthy run returns
  maxAgeDays: 60,                  // above the vendor's longest normal gap

  parse(text) {                    // called once per URL
    return [{ title, description, date, url }];
  }
};
```

Rules for a new source:
- **Keep vendor code to locating fields.** Return text as found; cleaning, date
  parsing, merging and health checks are shared. Do not add per-vendor options.
- **Prefer a feed or a docs source over HTML.** Marketing pages get redesigned; the
  git history has five "fix scraper for new page structure" commits to prove it.
- **Set realistic `minExpected` and `maxAgeDays`.** They are what stands between you
  and another silent failure.
- **Never invent a date.** `parseDate` keeps the precision of the text (`YYYY-MM-DD`,
  `YYYY-MM` or `YYYY`); only items with no date at all are dropped.

### Data Sources

| | Google Analytics | Adobe CJA | Amplitude |
| --- | --- | --- | --- |
| Source | Support page | Release notes: `latest` + two yearly archives | RSS feed |
| Format | HTML | Markdown grid tables (`.md` suffix) | XML |
| One item | `h3` under a dated `h2` | Table row | `<item>` |
| Date | `h2` text | Rollout, else general availability | `pubDate` |
| Link | Page + `h2` id | First docs link, else the page | `link` |

- **Adobe**: do not go back to the AdobeDocs GitHub repo; it stopped receiving release
  notes in October 2026. The "Postponed features" section is ignored. Rows without an
  exact day ("End of July, 2026") are kept as `2026-07`. The archive year lags by 120 days because
  Adobe creates each year's page late.
- **Google**: publishes no feed.

**Shared behaviour:**
- The title identifies an update, since vendors revise dates and links after
  publishing. If a title recurs, only the newest entry is kept; a renamed feature
  shows up as a new entry
- 1.5-second delay between requests; three attempts per URL, with longer waits for
  HTTP 429 (honours `Retry-After`)
- A failing source is skipped, not fatal — other vendors still merge and deploy

## GitHub Actions & Deployment

### Workflow Configuration

The project includes `.github/workflows/update-and-deploy.yml` which:

- **Runs daily at 2 AM UTC** via cron schedule
- **Can be triggered manually** via workflow_dispatch
- **Runs on every push to main** for immediate deployment

The workflow automatically:
1. Installs dependencies and runs the tests
2. Runs the scraper, which updates `data/updates.json` **only if content changed**
3. Commits data changes back to the repository (no commit on a no-change day)
4. Builds the static site
5. Deploys to GitHub Pages
6. Runs the health gate — **fails the run** if any source came back short or stale

Step 6 is deliberately last. A red run therefore means "a scraper needs fixing",
not "the deploy failed"; the site is already live with whatever data did work.
Check the run's Summary tab for the per-source table.

### Enabling GitHub Pages

After pushing to GitHub, enable Pages in repository settings:

1. Go to **Settings → Pages**
2. Under "Build and deployment":
   - Source: **GitHub Actions** (not Deploy from a branch)
3. The workflow will automatically deploy on the next run

Your site will be available at: `https://<username>.github.io/<repo-name>/`

### Manual Deployment

To trigger a deployment without waiting for the daily schedule:
1. Go to **Actions** tab in GitHub
2. Select **Update Data and Deploy** workflow
3. Click **Run workflow**

### Local Testing

Before deploying, test locally:
```bash
npm run scrape  # Update data
npm run health  # Verify every source came back healthy
npm run build   # Build dist/
npm run dev     # Preview at localhost:3000
```

## Important Technical Details

- **Scraped text is untrusted**: `embedData` escapes it for the inline script, and the
  frontend must pass it through `escapeHtml` / `safeUrl`
- **ES Modules**: All scripts use `import`/`export`. `package.json` has `"type": "module"`
- **Path handling**: Scripts use `fileURLToPath(import.meta.url)` and `dirname()` for cross-platform path resolution
- **No frameworks**: Frontend is intentionally dependency-free for minimal bundle size
- **Static deployment**: Production build embeds all data inline to avoid API requirements on GitHub Pages
- **Update limits**: Scraper maintains max 500 updates per competitor to prevent unbounded growth
- **Skip CI**: Automated commits include `[skip ci]` to prevent infinite workflow loops
- **No fabricated data**: `lib/dates.js` never guesses a day. A release known only by month
  or year is stored as `YYYY-MM` or `YYYY`; an item with no date is dropped
- **UTC dates**: `"Month D, YYYY"` is built with `Date.UTC` so a local timezone
  offset cannot shift the calendar day backwards on serialization
- **Merges are additive**: the scraper only removes stored entries via the 500-item
  cap, so a vendor outage cannot erase history
- **Live site**: https://nhinternesch.github.io/analytics-vendor-updates-tracker
