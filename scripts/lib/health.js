import { daysSince } from './dates.js';

/**
 * Why a source looks broken, or null when it is healthy.
 *
 * The count catches a parser that stopped finding items; the age catches a
 * page that still parses perfectly but is no longer being updated.
 */
export function healthProblem({ minExpected, maxAgeDays }, found, updates) {
  if (found < minExpected) return `Returned ${found} items, expected at least ${minExpected}`;

  const newest = updates[0].date;
  const age = daysSince(newest);

  return age > maxAgeDays
    ? `Newest entry is ${age} days old (${newest}), expected one within ${maxAgeDays} days`
    : null;
}
