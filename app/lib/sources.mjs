// Where jobs come from. Both sources are limited to your places before anything else happens.
import { makeHttpCtx } from '../vendor/career-ops/providers/_http.mjs';
import ashby from '../vendor/career-ops/providers/ashby.mjs';
import greenhouse from '../vendor/career-ops/providers/greenhouse.mjs';
import lever from '../vendor/career-ops/providers/lever.mjs';
import workable from '../vendor/career-ops/providers/workable.mjs';
import smartrecruiters from '../vendor/career-ops/providers/smartrecruiters.mjs';
import teamtailor from '../vendor/career-ops/providers/teamtailor.mjs';
import recruitee from '../vendor/career-ops/providers/recruitee.mjs';
import personio from '../vendor/career-ops/providers/personio.mjs';
import workday from '../vendor/career-ops/providers/workday.mjs';
import { plainText, yearsRequired, fold } from './filter.mjs';
import { placeOf, resolvePlace, countryName } from './places.mjs';
import { searchTerms } from './roles.mjs';
import { ownSites, ownSiteUrl } from './own-sites.mjs';

const ATS = { ashby, greenhouse, lever, workable, smartrecruiters, teamtailor, recruitee, personio, workday, ...ownSites };
const DAY = 86400e3;

export async function inBatches(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── Welcome to the Jungle ───────────────────────────────────────────
// Uses the same public search index as the site itself. `filters` runs on their side,
// so only permanent and fixed-term postings in your countries from the last N days are ever downloaded.

const WTTJ = 'https://www.welcometothejungle.com';

async function wttjKeys() {
  const res = await fetch(`${WTTJ}/api/env`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const env = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const appId = env.PUBLIC_ALGOLIA_APPLICATION_ID, apiKey = env.PUBLIC_ALGOLIA_API_KEY_CLIENT;
  if (!/^[A-Z0-9]{6,16}$/i.test(appId ?? '') || !apiKey) throw new Error('search keys not found; the site may have changed');
  return { appId, apiKey };
}

export function fromWttj(h, countries = ['FR']) {
  if (!h?.name || !h.slug || !h.organization?.slug) return null;
  const offices = (h.offices ?? []).filter((o) => countries.includes(o?.country_code));
  if (!offices.length) return null;
  const inFrance = offices.some((o) => o.country_code === 'FR');
  const state = (o) => (fold(o.state) === 'ile-de-france' ? 'Île-de-France' : o.state);
  const location = offices.map((o) => [o.city, state(o), o.country_code !== 'FR' && countryName(o.country_code)].filter(Boolean).join(', ') || countryName(o.country_code)).join('; ');
  // Only a yearly figure can be compared with a yearly floor.
  const yearly = h.salary_period === 'yearly';
  const min = h.salary_yearly_minimum || (yearly && h.salary_minimum) || 0, max = (yearly && h.salary_maximum) || 0;
  const text = plainText([h.summary, ...(h.key_missions ?? []), h.profile].filter(Boolean).join('\n'));
  return {
    source: 'Welcome to the Jungle',
    title: h.name.trim(), company: h.organization.name?.trim() || h.organization.slug, location,
    url: `${WTTJ}/fr/companies/${h.organization.slug}/jobs/${h.slug}`,
    postedAt: h.published_at_timestamp ? h.published_at_timestamp * 1000 : null,
    contract: { full_time: inFrance ? 'CDI' : 'Permanent', temporary: inFrance ? 'CDD' : 'Fixed-term', internship: 'Internship', vie: 'Internship', apprenticeship: 'Apprenticeship', freelance: 'Freelance' }[h.contract_type ?? 'full_time'] ?? null,
    remote: h.remote === 'fulltime', workplace: { fulltime: 'Remote', partial: 'Hybrid', punctual: 'Hybrid', no: 'On-site' }[h.remote] ?? null,
    salary: max ? { min: min || max, max, currency: h.salary_currency || 'EUR' } : min ? { min, currency: h.salary_currency || 'EUR' } : null,
    years: h.experience_level_minimum ? Math.ceil(h.experience_level_minimum) : yearsRequired(text),
    language: h.language || null, text,
    wttj: `${h.organization.slug}/jobs/${h.slug}`,
  };
}

const WTTJ_CONTRACTS = { Permanent: ['full_time'], 'Fixed-term': ['temporary'], Internship: ['internship', 'vie'], Apprenticeship: ['apprenticeship'], Freelance: ['freelance'] };

/** Returns { jobs, complete }. `complete` is false if any query was cut short. */
export async function searchWttj(cfg) {
  const { appId, apiKey } = await wttjKeys();
  const since = Math.floor((Date.now() - cfg.maxAgeDays * DAY) / 1000);
  const countries = [...new Set(cfg.places.map((p) => resolvePlace(p)?.country).filter(Boolean))];
  const byId = new Map();
  const types = (cfg.contracts ?? ['Permanent', 'Fixed-term']).flatMap((c) => WTTJ_CONTRACTS[c] ?? []).map((t) => `contract_type:${t}`).join(' OR ');
  let complete = true;
  for (const query of searchTerms(cfg.roles)) {
    const params = new URLSearchParams({
      query, hitsPerPage: '1000', restrictSearchableAttributes: '["name"]',
      filters: `(${countries.map((c) => `offices.country_code:${c}`).join(' OR ')}) AND (${types}) AND published_at_timestamp > ${since}`,
      attributesToHighlight: '[]',
      attributesToRetrieve: 'name,slug,organization,offices,remote,contract_type,published_at_timestamp,salary_yearly_minimum,salary_minimum,salary_maximum,salary_period,salary_currency,experience_level_minimum,language,summary,key_missions,profile',
    });
    const json = await getJson(`https://${appId}-dsn.algolia.net/1/indexes/wttj_jobs_production_en/query`, {
      method: 'POST', body: JSON.stringify({ params: params.toString() }),
      headers: { 'x-algolia-application-id': appId, 'x-algolia-api-key': apiKey, referer: `${WTTJ}/`, 'content-type': 'application/json' },
    });
    if (!Array.isArray(json.hits)) throw new Error('unexpected reply; the site may have changed');
    if (json.hits.length < json.nbHits) complete = false;
    for (const h of json.hits) byId.set(h.objectID, h);
  }
  return { jobs: [...byId.values()].map((h) => fromWttj(h, countries)).filter(Boolean), complete };
}

/** The employer's own application link for a Welcome to the Jungle job, if it has one. */
export async function employerLink(wttjPath) {
  const { job } = await getJson(`https://api.welcometothejungle.com/api/v1/organizations/${wttjPath}`);
  return /^https:\/\//.test(job?.apply_url ?? '') ? job.apply_url : null;
}

// ── Company career pages ────────────────────────────────────────────

/** Turns any job or careers link into the company's board address, or null if it isn't a system we can read. */
export function boardFromUrl(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  const host = u.hostname.toLowerCase(), seg = u.pathname.split('/').filter(Boolean);
  const slug = (s) => (s && /^[\w.%-]+$/.test(s) ? s : null);
  const at = (provider, url) => ({ provider, url });
  if (/^(www\.)?google\.com$/.test(host) && u.pathname.startsWith('/about/careers')) return at('google', ownSiteUrl.google);
  if (/^(www\.)?amazon\.jobs$/.test(host)) return at('amazon', ownSiteUrl.amazon);
  if (/^(jobs|opportunities)\.bendingspoons\.com$/.test(host)) return at('bending spoons', ownSiteUrl['bending spoons']);
  if (/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(host)) {
    const s = seg[0] === 'embed' ? slug(u.searchParams.get('for')) : slug(seg[0]);
    return s && at('greenhouse', `https://${host}/${s}`);
  }
  if (/^jobs(\.eu)?\.lever\.co$/.test(host)) return slug(seg[0]) && at('lever', `https://${host}/${seg[0]}`);
  if (host === 'jobs.ashbyhq.com') return slug(seg[0]) && at('ashby', `https://${host}/${seg[0]}`);
  if (host === 'apply.workable.com') return slug(seg[0]) && seg[0] !== 'j' ? at('workable', `https://${host}/${seg[0]}`) : null;
  if (/^(jobs|careers)\.smartrecruiters\.com$/.test(host)) return slug(seg[0]) && at('smartrecruiters', `https://careers.smartrecruiters.com/${seg[0]}`);
  if (/^[\w-]+(\.[a-z]{2})?\.teamtailor\.com$/.test(host)) return at('teamtailor', `https://${host}`);
  if (/^[\w-]+\.recruitee\.com$/.test(host)) return at('recruitee', `https://${host}`);
  if (/^[\w-]+\.jobs\.personio\.(de|com)$/.test(host)) return at('personio', `https://${host}`);
  if (/^[\w-]+\.wd\d+\.myworkdayjobs\.com$/.test(host)) {
    const site = /^[a-z]{2}-[A-Z]{2}$/.test(seg[0] ?? '') ? seg[1] : seg[0];
    return slug(site) && at('workday', `https://${host}/${site}`);
  }
  return null;
}

/** SmartRecruiters lists jobs without their text, so it is read one job at a time, for matches only. */
export async function smartRecruitersText(url) {
  const m = url.match(/^https:\/\/jobs\.smartrecruiters\.com\/([\w-]+)\/(\d+)/);
  if (!m) return '';
  const json = await getJson(`https://api.smartrecruiters.com/v1/companies/${m[1]}/postings/${m[2]}`);
  return plainText(Object.values(json.jobAd?.sections ?? {}).map((s) => s?.text).filter(Boolean).join('\n'));
}

const countriesOf = (places) => [...new Set(places.map((p) => resolvePlace(p)?.country).filter(Boolean))].map(countryName);

/** Reads one company's board and keeps only the jobs in your places. Throws if the board can't be read. */
export async function readBoard(company, places) {
  const entry = { name: company.name, careers_url: company.url, provider: company.provider, countries: countriesOf(places) };
  const raw = await ATS[company.provider].fetch(entry, makeHttpCtx());
  const jobs = raw.flatMap((j) => {
    const location = [...new Set([j.location, ...(j.locations ?? [])].filter(Boolean))].join('; ');
    const place = placeOf(location, places);
    if (!place) return [];
    if (j.employmentType === 'part_time') return [];
    const text = plainText(j.description);
    return [{
      source: 'Career page', title: j.title, company: company.name, location, url: j.url,
      postedAt: j.postedAt ?? null,
      contract: { temporary: place.country === 'FR' ? 'CDD' : 'Fixed-term', internship: 'Internship', contract: 'Freelance' }[j.employmentType] ?? null,
      remote: j.workplaceType === 'remote', workplace: { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }[j.workplaceType] ?? null, salary: j.salary ?? null, years: yearsRequired(text), language: null, text,
    }];
  });
  return { jobs, complete: !raw.truncated };
}

/** Finds a company's board from its name alone. Only accepts a board that lists a job in one of your places. */
export async function findBoard(name, places) {
  const base = fold(name).replace(/[^a-z0-9 -]/g, '').trim();
  if (Object.hasOwn(ownSiteUrl, base)) return { provider: base, url: ownSiteUrl[base] };
  const slugs = [...new Set([base.replace(/[ -]/g, ''), base.replace(/ +/g, '-')])].filter(Boolean);
  for (const s of slugs) {
    const tries = [
      ['ashby', `https://jobs.ashbyhq.com/${s}`], ['greenhouse', `https://job-boards.greenhouse.io/${s}`],
      ['lever', `https://jobs.lever.co/${s}`], ['lever', `https://jobs.eu.lever.co/${s}`],
      ['workable', `https://apply.workable.com/${s}`], ['teamtailor', `https://${s}.teamtailor.com`],
      ['recruitee', `https://${s}.recruitee.com`], ['smartrecruiters', `https://careers.smartrecruiters.com/${s}`],
    ];
    const hits = await Promise.all(tries.map(async ([provider, url]) => {
      try { return (await readBoard({ name, provider, url }, places)).jobs.length ? { provider, url } : null; } catch { return null; }
    }));
    const hit = hits.find(Boolean);
    if (hit) return hit;
  }
  return null;
}
