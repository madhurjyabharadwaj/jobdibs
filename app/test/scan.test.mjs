import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, markClosed, classify, addPasted } from '../scan.mjs';
import { boardFromUrl, fromWttj } from '../lib/sources.mjs';
import { googleJobs, amazonJob, bendingSpoonsJobs } from '../lib/own-sites.mjs';
import { aiScore, rank, ruleScore, total, cleanScore } from '../lib/score.mjs';

const now = Date.UTC(2026, 11, 17), DAY = 86400e3, cfg = { maxAgeDays: 30, yearsOfExperience: 4, fullTimeYears: 2, about: '', salaryFloor: 45000, salaryTarget: 50000, roles: ['Product Manager', 'Product Owner', 'Product Analyst', 'Data Analyst', 'Business Analyst'], places: ['Paris region', 'France'], workCountries: ['FR'], workRights: ['France'], languages: ['English'] };
const pm = (o = {}) => ({ source: 'Career page', title: 'Product Manager', company: 'Acme', location: 'Paris', url: 'https://a/1', postedAt: now - DAY, text: 'x', years: null, salary: null, ...o });

test('merge: keeps recent, matching jobs only', () => {
  const s = {};
  assert.equal(merge(s, [pm(), pm({ location: 'New York' }), pm({ title: 'Chef' }), pm({ company: 'Old', postedAt: now - 40 * DAY })], cfg, now), 1);
});

test('merge: the same job from two sites is one entry, and your decision survives', () => {
  const s = {};
  merge(s, [pm()], cfg, now);
  const job = Object.values(s)[0];
  job.status = 'skipped';
  assert.equal(merge(s, [pm({ source: 'Welcome to the Jungle', title: 'Product Manager (H/F)', url: 'https://w/1', postedAt: now })], cfg, now), 0);
  assert.equal(job.status, 'skipped');
  assert.equal(job.postedAt, now - DAY);
  assert.deepEqual(Object.keys(job.links), ['Career page', 'Welcome to the Jungle']);
});

test('closed: only when the source was actually read', () => {
  const s = {};
  merge(s, [pm()], cfg, now);
  const job = Object.values(s)[0];
  markClosed(s, new Set(), () => false, now); assert.equal(job.closed, undefined);
  markClosed(s, new Set(['https://a/1']), () => true, now); assert.equal(job.closed, undefined);
  markClosed(s, new Set(), () => true, now); assert.equal(job.closed, now);
  merge(s, [pm()], cfg, now); assert.equal(job.closed, undefined, 'reopens if it comes back');
});

test('career pages are recognised from a job link', () => {
  assert.deepEqual(boardFromUrl('https://jobs.lever.co/scaleway/44f5/apply?x=1'), { provider: 'lever', url: 'https://jobs.lever.co/scaleway' });
  assert.deepEqual(boardFromUrl('https://job-boards.eu.greenhouse.io/valtech/jobs/505'), { provider: 'greenhouse', url: 'https://job-boards.eu.greenhouse.io/valtech' });
  assert.deepEqual(boardFromUrl('https://modjo.teamtailor.com/jobs/88-x'), { provider: 'teamtailor', url: 'https://modjo.teamtailor.com' });
  assert.deepEqual(boardFromUrl('https://acme.wd3.myworkdayjobs.com/fr-FR/Careers/job/1'), { provider: 'workday', url: 'https://acme.wd3.myworkdayjobs.com/Careers' });
  for (const u of ['https://example.com/jobs', 'https://evil.com/?x=jobs.lever.co/a', 'nonsense']) assert.equal(boardFromUrl(u), null);
});

test('Welcome to the Jungle: monthly pay is not read as yearly', () => {
  const j = fromWttj({ name: 'PM', slug: 's', organization: { slug: 'o', name: 'O' }, offices: [{ city: 'Paris', state: 'Ile-de-France', country_code: 'FR' }], salary_period: 'monthly', salary_maximum: 4000 });
  assert.equal(j.salary, null);
  assert.equal(j.location, 'Paris, Île-de-France');
});

test('rank: a fresh job beats an equal older one, dream companies get a lift', () => {
  const j = (d, dream) => ({ rule: { score: 4 }, postedAt: now - d * DAY, dream });
  assert.ok(rank(j(0.2), cfg, now) > rank(j(5), cfg, now));
  assert.ok(rank(j(5, true), cfg, now) > rank(j(5), cfg, now));
  const paid = (max) => ({ ...j(5), salary: { max, currency: 'EUR' } });
  assert.ok(rank(paid(45000), cfg, now) < rank(paid(50000), cfg, now), 'pay under your goal moves down');
});

test('rank: internship pay is not held against it; hire-after internships come first, end-of-studies ones only if you ask', () => {
  const first = { ...cfg, endOfStudiesFirst: true };
  const intern = (text, salary) => ({ rule: { score: 4 }, postedAt: now - 5 * DAY, title: 'Stage - Product Manager', text, salary });
  const plain = rank(intern('Rejoins notre équipe produit.'), cfg, now);
  assert.equal(rank(intern('Rejoins notre équipe produit.', { max: 18000, currency: 'EUR' }), cfg, now), plain);
  assert.equal(rank(intern('Stage de fin d\'études de 6 mois.'), cfg, now), plain, 'off by default');
  assert.ok(rank(intern('Stage de fin d\'études de 6 mois.'), first, now) > plain);
  assert.ok(rank(intern('Possibilité d\'embauche en CDI à l\'issue du stage.'), cfg, now) > plain);
  assert.ok(rank(intern('A 6-month internship with a return offer.'), cfg, now) > rank(intern('A 6-month internship.'), cfg, now));
  assert.equal(rank({ rule: { score: 4 }, postedAt: now - 5 * DAY, title: 'Product Manager', text: 'Stage de fin d\'études' }, first, now), rank({ rule: { score: 4 }, postedAt: now - 5 * DAY, title: 'Product Manager', text: '' }, first, now), 'only internships get the lift');
});

test('first guess: the CV decides, never the job title', () => {
  const cv = 'SQL, Power BI, A/B tests, funnel analysis', text = 'You know SQL, Power BI, A/B testing and funnels';
  const g = (o) => ruleScore(pm(o), cfg, cv).score;
  assert.equal(g({ title: 'Product Manager', role: 'Product Manager', text }), g({ title: 'Data Analyst', role: 'Data Analyst', text }));
  assert.ok(g({ text }) > g({ text: 'You know Snowflake, dbt, Airflow and Kubernetes' }));
  assert.ok(g({ text, years: 2 }) > g({ text, years: 3 }) && g({ text, years: 3 }) > g({ text, years: 5 }));
});

test('total: one weak mark holds the score down, and direction counts', () => {
  const t = (work, requirements, level, direction) => total({ work, requirements, level, direction });
  assert.equal(t(5, 5, 5), 5);
  assert.equal(t(5, 5, 2), 3, 'too junior');
  assert.equal(t(5, 1.5, 5), 2.5, 'too many requirements missing');
  assert.ok(t(4, 4, 4.5) > t(4, 3, 2.5), 'a close analyst job beats a product job out of reach');
  assert.equal(t(4, 4, 4), 4, 'older scores have no direction mark');
  assert.deepEqual([t(4, 4, 4, 5), t(4, 4, 4, 1)], [4.3, 3.3]);
});

test('AI score: applies answers, ignores unknown ids, stops at the first error', async () => {
  const c = { ...cfg, cvPath: 'package.json', ai: { batchSize: 1, model: 'x' } };
  const jobs = [{ id: 'a', title: 't' }, { id: 'b', title: 't' }];
  let calls = 0;
  const ok = await aiScore(jobs, c, async () => { calls++; return { results: [{ id: calls === 1 ? 'a' : 'zz', work: 9, requirements: 4, level: 4, direction: 4, match: 'm', gap: 'g', languageRequired: 'French' }] }; });
  assert.equal(ok.scored, 1); assert.equal(jobs[0].ai.work, 5); assert.ok(jobs[0].hidden); assert.equal(jobs[1].ai, undefined);
  calls = 0;
  const bad = await aiScore(jobs, c, async () => { calls++; throw new Error('login expired'); });
  assert.deepEqual([bad.scored, bad.error, calls], [0, 'login expired', 1]);
});

test('settings: a removed place hides its jobs and adding it back returns them', () => {
  const s = {}, both = { ...cfg, places: ['Paris region', 'London'] };
  merge(s, [pm({ location: 'London, UK' })], both, now);
  const job = Object.values(s)[0];
  classify(s, both); assert.deepEqual([job.off, job.place, job.country, job.role], [false, 'London', 'GB', 'Product Manager']);
  classify(s, cfg); assert.equal(job.off, true);
  markClosed(s, new Set(), () => true, now); assert.equal(job.closed, undefined, 'not being searched for is not the same as closed');
  classify(s, both); assert.equal(job.off, false);
});

test('rule score: needing a visa changes nothing', () => {
  const abroad = { ...cfg, workCountries: ['FR'] }, r = (country) => ruleScore(pm({ role: 'Product Manager', country }), abroad);
  assert.deepEqual(r('GB'), r('FR'));
});

test('an answer without all four marks is thrown away', () => {
  assert.equal(cleanScore({ work: 4, requirements: 4, level: 4, match: 'm', gap: 'g' }), null);
  assert.equal(cleanScore({ work: 4, requirements: 4, level: 'high', direction: 4, match: 'm', gap: 'g' }), null);
});

test('Google career pages are recognised', () => {
  assert.equal(boardFromUrl('https://www.google.com/about/careers/applications/jobs/results/123-product-manager').provider, 'google');
  assert.equal(boardFromUrl('https://www.google.com/search?q=jobs'), null);
});

test('reads the jobs inside a Google results page', () => {
  const job = ['42', 'Product Manager', 'x', [null, '<li>Build</li>'], [null, '<li>3 years</li>'], 'p', null, 'Google', 'en-US', [['Paris, France', [], 'Paris', '75009', 'IDF', 'FR']], [null, '<p>About</p>'], [2], [1797341786, 0]];
  const { total, jobs } = googleJobs(`AF_initDataCallback({key: 'ds:1', hash: '2', data:${JSON.stringify([[job], null, 1, 20])}, sideChannel: {}});`);
  assert.equal(total, 1);
  assert.deepEqual(jobs[0], { title: 'Product Manager', url: 'https://www.google.com/about/careers/applications/jobs/results/42', locations: ['Paris, France'], postedAt: 1797341786000, description: '<p>About</p>\n<li>Build</li>\n<li>3 years</li>' });
  assert.throws(() => googleJobs('<html></html>'), /may have changed/);
});

test('Amazon and Bending Spoons career pages are recognised', () => {
  assert.equal(boardFromUrl('https://www.amazon.jobs/en/jobs/10635247/product-manager').provider, 'amazon');
  assert.equal(boardFromUrl('https://jobs.bendingspoons.com/positions/1').provider, 'bending spoons');
  assert.equal(boardFromUrl('https://www.amazon.fr/dp/123'), null);
});

test('reads an Amazon search result', () => {
  const place = (city, country) => JSON.stringify({ normalizedCityName: city, normalizedCountryName: country });
  assert.deepEqual(amazonJob({ title: 'Product Manager', job_path: '/en/jobs/1/product-manager', posted_date: 'December 22, 2026', locations: [place('Clichy', 'France'), place('Dubai', 'United Arab Emirates')], description: 'Build', basic_qualifications: '3 years', preferred_qualifications: null }),
    { title: 'Product Manager', url: 'https://www.amazon.jobs/en/jobs/1/product-manager', locations: ['Clichy, France', 'Dubai, United Arab Emirates'], postedAt: Date.UTC(2026, 11, 22), description: 'Build\n3 years' });
});

test("reads the jobs inside Bending Spoons' careers page, without closed ones or events", () => {
  const job = { id: '1', status: 'active', isEvent: false, jobTitle: 'Product manager', officeLocations: [{ title: 'Milan (Italy)' }], additionalRemoteWorkCountries: [{ name: 'France' }], highLevelDescription: 'Join', responsibilities: ['Ship'], requirements: [{ title: 'Drive', description: 'Own it.' }] };
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { list: [job, { ...job, status: 'closed' }, { ...job, isEvent: true }] } } })}</script>`;
  assert.deepEqual(bendingSpoonsJobs(html), [{ title: 'Product manager', url: 'https://opportunities.bendingspoons.com/positions/1', locations: ['Milan (Italy)', 'France'], postedAt: null, description: 'Join\nShip\nDrive. Own it.' }]);
  assert.throws(() => bendingSpoonsJobs('<html></html>'), /may have changed/);
});

test('a pasted job stays whatever its role, place or age, and a check never closes it', () => {
  const s = {};
  const { id, had } = addPasted(s, { title: 'Chef de projet', company: 'Elsewhere', location: 'Lisbon', url: 'https://x/job', postedAt: '2026-10-01', text: '3 years of experience in product.' }, cfg, '', now);
  assert.equal(had, false);
  classify(s, cfg);
  assert.equal(s[id].off, false);
  assert.equal(s[id].postedAt, Date.parse('2026-10-01'));
  assert.equal(s[id].years, 3);
  markClosed(s, new Set(), () => true, now);
  assert.equal(s[id].closed, undefined);
  assert.equal(addPasted(s, { title: 'Chef de projet', company: 'Elsewhere', location: 'Lisbon', url: 'https://x/job' }, cfg, '', now).had, true);
  assert.throws(() => addPasted(s, { title: 'No link' }, cfg), /url/);
});
