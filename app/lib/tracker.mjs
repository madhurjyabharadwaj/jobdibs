// Reads (never writes) me/past-applications.md, so jobs you already applied to don't come back as new.
import { readFileSync, existsSync } from 'node:fs';
import { companyKey, titleKey } from './filter.mjs';

export function parseTracker(markdown) {
  return markdown.split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => {
    const c = l.split('|').map((x) => x.trim());
    return { date: c[2], company: c[3], role: c[4], status: c[6] };
  });
}

export function applyTracker(store, rows) {
  for (const job of Object.values(store)) {
    const mine = rows.filter((r) => companyKey(r.company) === companyKey(job.company) && /applied|rejected|interview|offer|responded/i.test(r.status));
    const same = mine.find((r) => titleKey(r.role) === titleKey(job.title));
    if (same && job.status === 'open') { job.status = 'applied'; job.appliedAt = Date.parse(same.date) || null; }
    const other = mine.find((r) => r !== same);
    job.note = other ? `You applied to ${other.company} on ${other.date} (${other.role})` : null;
  }
}

export function syncTracker(store, path) {
  if (path && existsSync(path)) applyTracker(store, parseTracker(readFileSync(path, 'utf8')));
}
