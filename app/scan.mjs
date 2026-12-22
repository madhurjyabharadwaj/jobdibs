// One pass: search, filter, merge into the list, score.  Run alone with `npm run scan`.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { config, load, save, readCv } from './lib/store.mjs';
import { searchWttj, readBoard, employerLink, boardFromUrl, findBoard, smartRecruitersText, inBatches } from './lib/sources.mjs';
import { syncTracker } from './lib/tracker.mjs';
import { hiddenReason, jobKey, companyKey, fold, yearsRequired } from './lib/filter.mjs';
import { roleOf, rolesFor, contractWanted } from './lib/roles.mjs';
import { placeOf } from './lib/places.mjs';
import { ruleScore, aiScore, rank } from './lib/score.mjs';

const DAY = 86400e3;
const idOf = (key) => createHash('sha1').update(key).digest('hex').slice(0, 12);

/** Adds freshly found jobs to the stored list. Your own decisions live in decisions.json, which a scan never writes. */
export function merge(store, found, cfg, now = Date.now()) {
  let added = 0;
  for (const f of found) {
    if (!roleOf(f.title, rolesFor(f, cfg), cfg) || !contractWanted(f.contract, cfg) || !placeOf(f.location, cfg.places)) continue;
    const id = idOf(jobKey(f));
    const old = store[id];
    if (!old && f.postedAt && now - f.postedAt > cfg.maxAgeDays * DAY) continue;
    const { source, url, ...rest } = f;
    if (!old) {
      store[id] = { id, ...rest, links: { [source]: url }, status: 'open', firstSeen: now, lastSeen: now };
      added++;
    } else {
      old.links[source] = url;
      old.lastSeen = now;
      delete old.closed;
      // Keep the earliest date: a later one is usually the same job advertised again.
      if (f.postedAt && (!old.postedAt || f.postedAt < old.postedAt)) old.postedAt = f.postedAt;
      if ((f.text?.length ?? 0) > (old.text?.length ?? 0)) Object.assign(old, { text: f.text, years: f.years ?? old.years });
      old.salary ??= f.salary; old.contract ??= f.contract; old.workplace ??= f.workplace; old.wttj ??= f.wttj;
    }
  }
  return added;
}

/** Sorts every stored job by the current settings. `off` jobs no longer match, but come back if you change your mind. */
export function classify(store, cfg) {
  for (const job of Object.values(store)) {
    const place = placeOf(job.location, cfg.places);
    Object.assign(job, { role: contractWanted(job.contract, cfg) ? roleOf(job.title, rolesFor(job, cfg), cfg) : null, place: place?.label ?? null, country: place?.country ?? null });
    job.off = !job.pasted && (!job.role || !job.place);
  }
}

/** Marks open jobs as closed when every source that listed them was read properly and none still has them. */
export function markClosed(store, seenUrls, readOk, now = Date.now()) {
  for (const job of Object.values(store)) {
    // A check never reads a pasted job's page, so it can't tell that it closed.
    if (job.closed || job.off || job.pasted) continue;
    const gone = Object.entries(job.links).every(([source, url]) => readOk(source, job) && !seenUrls.has(url));
    if (gone) job.closed = now;
  }
}

/** A job from a link you pasted: kept whatever your settings say, so you can prepare it. */
export function addPasted(store, f, cfg, cv = '', now = Date.now()) {
  if (!f.title || !f.company || !f.url) throw new Error('A pasted job needs a title, a company and a url');
  const id = idOf(jobKey({ ...f, location: f.location ?? '' })), had = !!store[id];
  const job = store[id] ??= { id, title: f.title, company: f.company, location: f.location ?? '', links: {}, status: 'open', firstSeen: now, lastSeen: now };
  job.pasted = true;
  job.links['Pasted link'] ??= f.url;
  job.postedAt ??= typeof f.postedAt === 'string' ? Date.parse(f.postedAt) || null : f.postedAt ?? null;
  for (const k of ['salary', 'contract', 'remote', 'workplace']) job[k] ??= f[k] ?? null;
  if ((f.text?.length ?? 0) > (job.text?.length ?? 0)) job.text = f.text;
  job.years = yearsRequired(job.text) ?? job.years ?? null;
  classify({ [id]: job }, cfg);
  job.hidden = hiddenReason(job, cfg);
  job.rule = ruleScore(job, cfg, cv);
  return { id, had };
}

/** Adds a dream company, with its careers page when one can be found. Returns { found }. */
export async function addDream(name, url) {
  name = String(name ?? '').trim().slice(0, 80);
  if (!name) throw new Error('Type a company name');
  const known = load('companies', []).find((c) => companyKey(c.name) === companyKey(name));
  const board = (url && boardFromUrl(url)) || (known && { provider: known.provider, url: known.url }) || await findBoard(name, config().places);
  const list = load('dream', []).filter((d) => companyKey(d.name) !== companyKey(name));
  list.push({ name, ...board });
  save('dream', list);
  return { found: !!board };
}

export async function scan(log = console.log) {
  const cfg = config(), started = Date.now();
  if (!cfg.ready) return null;
  const store = load('jobs', {}), companies = load('companies', []), dream = load('dream', []);
  const boards = [...companies, ...dream.filter((d) => d.url && !companies.some((c) => c.url === d.url))];
  const found = [], problems = [], readCompanies = new Set();
  let wttjComplete = false;

  await Promise.all([
    searchWttj(cfg).then((r) => { found.push(...r.jobs); wttjComplete = r.complete; })
      .catch((e) => problems.push(`Welcome to the Jungle: ${e.message}`)),
    inBatches(boards, 12, async (c) => {
      try {
        const r = await readBoard(c, cfg.places);
        found.push(...r.jobs);
        if (r.complete) readCompanies.add(fold(c.name));
        delete c.error;
      } catch (e) { c.error = String(e.message).slice(0, 120); }
    }),
  ]);
  const searchMs = Date.now() - started;

  const added = merge(store, found, cfg);
  classify(store, cfg);
  const seenUrls = new Set(found.map((f) => f.url));
  markClosed(store, seenUrls, (source, job) => (source === 'Career page' ? readCompanies.has(fold(job.company))
    // Past the search window a job drops out of the results without being closed.
    : wttjComplete && job.postedAt && started - job.postedAt < (cfg.maxAgeDays - 1) * DAY));

  await inBatches(Object.values(store).filter((j) => !j.text && !j.closed && !j.off && j.links['Career page']), 6, async (job) => {
    try { job.text = await smartRecruitersText(job.links['Career page']); job.years = yearsRequired(job.text); } catch { /* next scan */ }
  });
  syncTracker(store, cfg.trackerPath);
  const scores = load('scores', {}), cv = readCv(cfg);

  for (const job of Object.values(store)) {
    if ((job.status !== 'open' || job.off) && job.rule) continue;
    job.ai = scores[job.id] ?? job.ai;
    // Job sites label the years loosely, so what the posting itself says wins.
    job.years = yearsRequired(job.text) ?? job.years;
    job.hidden = hiddenReason(job, cfg);
    job.rule = ruleScore(job, cfg, cv);
  }

  // Follow new jobs to the employer's own careers page, and start watching that page from now on.
  const known = new Set(boards.map((c) => c.url.toLowerCase()));
  const toFollow = Object.values(store).filter((j) => j.wttj && !j.followed && !j.hidden && !j.closed && !j.off);
  let learned = 0;
  await inBatches(toFollow, 4, async (job) => {
    try {
      const link = await employerLink(job.wttj);
      job.followed = true;
      if (!link) return;
      job.links.Employer = link;
      const board = boardFromUrl(link);
      if (board && !known.has(board.url.toLowerCase())) {
        known.add(board.url.toLowerCase());
        companies.push({ name: job.company, ...board, addedBy: 'found' });
        learned++;
      }
    } catch { /* tried again on the next scan */ }
  });

  const dreamKeys = new Set(dream.map((d) => companyKey(d.name)));
  for (const job of Object.values(store)) job.dream = dreamKeys.has(companyKey(job.company));
  save('jobs', store); save('companies', companies);

  let ai = { scored: 0, error: null };
  if (cfg.ai.enabled) {
    const decided = load('decisions', {});
    const queue = Object.values(store).filter((j) => j.status === 'open' && !decided[j.id] && !j.ai && !j.hidden && !j.closed && !j.off)
      .sort((a, b) => rank(b, cfg) - rank(a, cfg)).slice(0, cfg.ai.maxPerScan);
    if (queue.length) ai = await aiScore(queue, cfg);
    save('jobs', store);
  }

  const state = {
    finishedAt: Date.now(), searchMs, totalMs: Date.now() - started, added, learned,
    companies: boards.length, unreadable: boards.filter((c) => c.error).length,
    problems, ai: { enabled: cfg.ai.enabled, ...ai },
  };
  save('state', state);
  log(`Search ${(searchMs / 1000).toFixed(1)}s, ${added} new, ${learned} new career pages learned, ${state.unreadable} unreadable, AI scored ${ai.scored}${ai.error ? ` (${ai.error})` : ''}${problems.length ? ` | ${problems.join('; ')}` : ''}`);
  return state;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await scan();
