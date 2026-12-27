const USER_AGENT = 'Mozilla/5.0 (compatible; AnalyticsVendorTracker/2.0; +https://github.com/NHinternesch/analytics-vendor-updates-tracker)';

const ATTEMPTS = 3;
const TIMEOUT = 20000;
const MAX_WAIT = 60000;

/** Fetch a URL as text. Retries transient failures, throws on anything else. */
export async function fetchText(url) {
  for (let attempt = 1; ; attempt++) {
    let error;
    let wait = 1000 * attempt;

    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT)
      });
      if (response.ok) return await response.text();

      error = new Error(`HTTP ${response.status} from ${url}`);

      if (response.status === 429) {
        // Rate limits need far longer to clear than a blip does.
        const seconds = Number(response.headers.get('retry-after') ?? 15 * attempt);
        wait = Math.min((seconds || 0) * 1000, MAX_WAIT);
      } else if (response.status < 500) {
        // A bad path or a removed page will not fix itself.
        attempt = ATTEMPTS;
      }
    } catch (cause) {
      error = new Error(`${cause.cause?.message || cause.message} (${url})`, { cause });
    }

    if (attempt >= ATTEMPTS) throw error;
    await delay(wait);
  }
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
