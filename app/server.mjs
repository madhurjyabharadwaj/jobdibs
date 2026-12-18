// The page and its scheduled checks. Only reachable from this computer.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { config, load, save, saveSettings } from './lib/store.mjs';
import { boardFromUrl, findBoard } from './lib/sources.mjs';
import { companyKey } from './lib/filter.mjs';
import { knownPlaces } from './lib/places.mjs';
import { knownRoles } from './lib/roles.mjs';
import { jobsView } from './lib/view.mjs';
import { slots } from './lib/schedule.mjs';
import { scan } from './scan.mjs';

const { port } = config();
const origins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
const openPage = () => { if (process.argv.includes('--open')) spawn('cmd', ['/c', 'start', '', origins[0]], { windowsHide: true }); };
let scanning = null, lastError = null, again = false;

function startScan() {
  scanning ??= scan().then(() => { lastError = null; }, (e) => { lastError = e.message; console.error(e); })
    .finally(() => { scanning = null; lastTry = Date.now(); if (again) { again = false; startScan(); } });
}
let lastTry = load('state', {}).finishedAt ?? 0;
// Compared against the clock each minute, so a check missed while the computer was off or asleep runs as soon as it's back.
const tick = () => { const cfg = config(); if (cfg.ready && lastTry < slots(cfg.checkAt).last) startScan(); };

function view() {
  const cfg = config(), { roles, places, workRights, languages, yearsOfExperience, fullTimeYears, maxYearsRequired, salaryFloor, salaryTarget, checkAt } = cfg;
  return {
    jobs: jobsView(cfg), ready: cfg.ready, knownRoles: knownRoles(), knownPlaces: knownPlaces(),
    settings: { roles, places, workRights, languages, yearsOfExperience, fullTimeYears, maxYearsRequired, salaryFloor, salaryTarget, checkAt },
    state: load('state', null), scanning: !!scanning, lastError, nextCheck: slots(cfg.checkAt).next,
    dream: load('dream', []), watched: load('companies', []).map(({ name, url, error, addedBy }) => ({ name, url, error, yours: addedBy === 'you' })),
  };
}

const actions = {
  scan: () => { startScan(); },
  settings: (input) => {
    saveSettings(input);
    // A check already under way is using the old settings, so run another straight after it.
    if (scanning) again = true; else startScan();
  },
  status: ({ id, status }) => {
    if (!['open', 'skipped', 'prepare', 'applied'].includes(status) || !load('jobs', {})[id]) throw new Error('Unknown job');
    const d = load('decisions', {});
    d[id] = { status, at: Date.now() };
    save('decisions', d);
  },
  addDream: async ({ name, url }) => {
    name = String(name ?? '').trim().slice(0, 80);
    if (!name) throw new Error('Type a company name');
    const known = load('companies', []).find((c) => companyKey(c.name) === companyKey(name));
    const board = (url && boardFromUrl(url)) || (known && { provider: known.provider, url: known.url }) || await findBoard(name, config().places);
    const list = load('dream', []).filter((d) => companyKey(d.name) !== companyKey(name));
    list.push({ name, ...board });
    save('dream', list);
    startScan();
    return { found: !!board };
  },
  addCompany: async ({ name, url }) => {
    name = String(name ?? '').trim().slice(0, 80);
    if (!name) throw new Error('Type a company name');
    const same = (c) => companyKey(c.name) === companyKey(name);
    if (load('companies', []).some(same)) throw new Error(`${name} is already on your list`);
    const board = (url && boardFromUrl(url)) || await findBoard(name, config().places);
    if (!board) throw new Error(`Couldn't find a careers page JobDibs can read for ${name}. Paste a link to one of its jobs and try again.`);
    await scanning; // a check rewrites this list when it ends
    const list = load('companies', []);
    if (!list.some((c) => same(c) || c.url === board.url)) save('companies', [...list, { name, ...board, addedBy: 'you' }]);
    startScan();
  },
  removeCompany: async ({ name }) => { await scanning; save('companies', load('companies', []).filter((c) => c.addedBy !== 'you' || c.name !== name)); },
  removeDream: ({ name }) => save('dream', load('dream', []).filter((d) => d.name !== name)),
};

createServer(async (req, res) => {
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };
  // Refuse other websites: the Host check stops DNS tricks, the Origin check stops forged clicks.
  if (!origins.includes(`http://${req.headers.host}`)) return send(403, { error: 'Not allowed' });
  if (req.method === 'GET' && req.url === '/') return send(200, readFileSync(new URL('./public/index.html', import.meta.url)), 'text/html');
  if (req.method === 'GET' && req.url === '/api/list') return send(200, view());
  const action = req.url.startsWith('/api/') && Object.hasOwn(actions, req.url.slice(5)) && actions[req.url.slice(5)];
  if (req.method !== 'POST' || !action) return send(404, { error: 'Not found' });
  if (!origins.includes(req.headers.origin)) return send(403, { error: 'Not allowed' });
  try {
    let body = '';
    for await (const chunk of req) if ((body += chunk).length > 10000) return send(413, { error: 'Too large' });
    send(200, { ok: true, ...(await action(JSON.parse(body || '{}')) ?? {}) });
  } catch (e) { send(400, { error: e.message }); }
}).listen(port, '127.0.0.1', () => {
  console.log(`JobDibs is running: http://localhost:${port}\nKeep this window open. It checks for new jobs at ${config().checkAt.join(' and ')}.`);
  openPage(); tick(); setInterval(tick, 60e3);
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `JobDibs is already running: http://localhost:${port}` : e.message);
  if (e.code === 'EADDRINUSE') openPage();
  process.exitCode = 1;
});
