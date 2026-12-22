// Commands Claude uses in chat. They work on the same list as the page. Run `node app/jobs.mjs` to see them.
import { readFileSync } from 'node:fs';
import { config, load, save, readCv, saveSettings } from './lib/store.mjs';
import { jobsView } from './lib/view.mjs';
import { brief, forScoring, cleanScore } from './lib/score.mjs';
import { slots } from './lib/schedule.mjs';
import { scan, addPasted, addDream } from './scan.mjs';

const [command, ...args] = process.argv.slice(2), cfg = config(), origin = `http://localhost:${cfg.port}`;
const api = async (path, init) => (await fetch(`${origin}/api/${path}`, { ...init, headers: { origin, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000) })).json();
const day = (t) => (t ? new Date(t).toLocaleDateString('en-CA') : 'unknown');
const byId = (id) => load('jobs', {})[id] ?? fail(`No job with id ${id}`);
const fail = (m) => { console.error(m); process.exit(1); };
const line = (j) => `${j.id}  ${j.score.toFixed(1)}${j.byAi ? ` (work ${j.ai.work}, requirements ${j.ai.requirements}, level ${j.ai.level}, direction ${j.ai.direction ?? 'not marked'})` : ' (first guess)'}  ${j.title} | ${j.company} | ${j.place ?? j.location} | posted ${day(j.postedAt)}${j.dream ? ' | dream company' : ''}\n    ${j.hidden && j.tab === 'hidden' ? j.hidden : j.ai ? `For you: ${j.ai.match} Against: ${j.ai.gap}` : j.reason}${j.note ? ` | ${j.note}` : ''}\n    ${j.url}`;

const commands = {
  async check() {
    if (!cfg.ready) fail('No roles or places are set yet. Ask the person, then save them in me/settings.json or on the Settings page.');
    const due = (load('state', {}).finishedAt ?? 0) < slots(cfg.checkAt).last;
    const page = await api('list').catch(() => null);
    if (due || args.includes('--now') || page?.scanning) {
      if (!page) await scan();
      else {
        // The page does the checking when it's open, so two checks never write the list at once.
        if (!page.scanning) await api('scan', { method: 'POST', body: '{}' });
        for (let i = 0; i < 300 && (await api('list')).scanning; i++) await new Promise((r) => setTimeout(r, 1000));
      }
    }
    const s = load('state', {});
    console.log(`Last check ${new Date(s.finishedAt).toLocaleString('en-GB')}: ${s.added} new jobs. ${jobsView(cfg).filter((j) => j.tab === 'open').length} open in total.${s.problems?.length ? ` Problems: ${s.problems.join('; ')}` : ''}`);
  },
  list() {
    const tab = ['open', 'prepare', 'applied', 'skipped', 'hidden'].includes(args[0]) ? args.shift() : 'open';
    console.log(jobsView(cfg).filter((j) => j.tab === tab).slice(0, Number(args[0]) || 15).map(line).join('\n') || 'None');
  },
  read() { console.log(JSON.stringify(byId(args[0]), null, 1)); },
  toscore() {
    const role = args[1] ? (j) => j.role === args[1] : () => true;
    const store = load('jobs', {}), todo = jobsView(cfg).filter((j) => j.tab === 'open' && !j.byAi && role(j)).slice(0, Number(args[0]) || 15);
    console.log(`${brief(cfg)}\n\nPOSTINGS\n${JSON.stringify(todo.map((j) => forScoring(store[j.id])), null, 1)}`);
  },
  score() {
    const scores = load('scores', {}), store = load('jobs', {});
    const given = JSON.parse(readFileSync(args[0], 'utf8')), ok = given.filter((r) => store[r.id] && cleanScore(r));
    for (const r of ok) scores[r.id] = cleanScore(r);
    save('scores', scores);
    console.log(`Saved ${ok.length} of ${given.length} scores`);
  },
  settings() {
    saveSettings(JSON.parse(readFileSync(args[0], 'utf8')));
    const c = config();
    console.log(`Saved. Looking for ${c.roles.join(', ')} (${c.seniority.join(', ')}; ${c.contracts.join(', ')}) in ${c.places.join(', ')} (${c.workplace.join(', ')}).${c.contracts.includes('Internship') ? ` Internships: ${c.internshipRoles.join(', ') || 'all these roles'}${c.endOfStudiesFirst ? ', end-of-studies and 6-month ones first' : ''}.` : ''}`);
  },
  async dream() {
    if (!args[0]) fail('Usage: dream "<company>" [careers page or job link]');
    const { found } = await addDream(args[0], args[1]);
    console.log(found ? `${args[0]} is a dream company, and its careers page is watched.` : `${args[0]} is a dream company. No readable careers page was found, so its jobs only get a lift when they appear on job sites. A link to one of its jobs fixes that.`);
  },
  add() {
    const store = load('jobs', {}), { id, had } = addPasted(store, JSON.parse(readFileSync(args[0], 'utf8')), cfg, readCv(cfg));
    save('jobs', store);
    const j = jobsView(cfg).find((x) => x.id === id);
    console.log(`${had ? 'Already on your list' : 'Added'}: ${j ? line(j) : id}`);
  },
  mark() {
    const [id, status] = args;
    if (!['open', 'skipped', 'prepare', 'applied'].includes(status)) fail('Status must be open, prepare, applied or skipped');
    const job = byId(id), d = load('decisions', {});
    d[id] = { status, at: Date.now() };
    save('decisions', d);
    console.log(`${job.title}, ${job.company}: ${status}`);
  },
};
if (!Object.hasOwn(commands, command ?? '')) {
  console.log(`check [--now]          look for new jobs if a check is due
list [tab] [n]         best jobs first; tab is open, prepare, applied, skipped or hidden
read <id>              everything known about one job
toscore [n] [role]     scoring guide and the jobs Claude hasn't scored
score <file.json>      save scores: [{ id, work, requirements, level, direction, match, gap, languageRequired }]
settings <file.json>   save the setup answers, checked like the Settings page
dream "<company>" [url] lift a company's jobs and watch its careers page
add <file.json>        a job from a pasted link: { title, company, location, url, text, postedAt }
mark <id> <status>     open, prepare, applied or skipped`);
} else await commands[command]();
