// Your files live in the "me" folder next to the app, so nothing personal is ever inside the app itself.
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { countryCodes, resolvePlace } from './places.mjs';
import { LEVELS, CONTRACTS } from './roles.mjs';

export const WORKPLACES = ['On-site', 'Hybrid', 'Remote'];

export const me = process.env.JOBDIBS_ME ?? fileURLToPath(new URL('../../me', import.meta.url));
const read = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);
const file = (name) => join(me, 'data', `${name}.json`), settingsFile = join(me, 'settings.json');

// Write to a side file first so a crash can't leave half a list behind.
function write(path, value) {
  mkdirSync(join(me, 'data'), { recursive: true });
  writeFileSync(`${path}.tmp`, JSON.stringify(value, null, 1));
  renameSync(`${path}.tmp`, path);
}
export const load = (name, fallback) => read(file(name), fallback);
export const save = (name, value) => write(file(name), value);

const DEFAULTS = {
  roles: [], internshipRoles: [], endOfStudiesFirst: false, seniority: ['Mid-level'], contracts: ['Permanent', 'Fixed-term'], places: [], workplace: WORKPLACES, workRights: [], languages: ['English'], avoid: [],
  yearsOfExperience: 3, fullTimeYears: 2, maxYearsRequired: 5, currency: 'EUR', salaryFloor: 0, salaryTarget: 0, checkAt: ['07:00', '19:00'], about: '', direction: '',
};
/** App settings plus yours. `ready` is false until you've said which roles and places you want. */
export function config() {
  const cfg = { ...read(fileURLToPath(new URL('../config.json', import.meta.url))), ...DEFAULTS, ...read(settingsFile, {}) };
  return { ...cfg, workCountries: countryCodes(cfg.workRights), cvPath: join(me, 'cv.md'), trackerPath: join(me, 'past-applications.md'), ready: cfg.roles.length > 0 && cfg.places.length > 0 };
}

export const readCv = (cfg) => (existsSync(cfg.cvPath) ? readFileSync(cfg.cvPath, 'utf8') : '');

/** Checks what came from the Settings page, then saves it. Throws with a message written for the person reading it. */
export function saveSettings(input) {
  const list = (key) => [...new Set((Array.isArray(input[key]) ? input[key] : []).map((x) => String(x).trim().slice(0, 80)).filter(Boolean))].slice(0, 40);
  const number = (key, max) => { const n = Number(input[key]); if (!Number.isFinite(n) || n < 0 || n > max) throw new Error('Check the numbers: one of them is not valid'); return n; };
  const pick = (key, allowed, name) => {
    if (!(key in input)) return DEFAULTS[key];
    const chosen = allowed.filter((a) => list(key).includes(a));
    if (!chosen.length) throw new Error(`Choose at least one ${name}`);
    return chosen;
  };
  const next = {
    roles: list('roles'), places: list('places'), workRights: list('workRights'), languages: list('languages').map((l) => l[0].toUpperCase() + l.slice(1).toLowerCase()),
    seniority: pick('seniority', LEVELS, 'level'), contracts: pick('contracts', CONTRACTS, 'contract type'), workplace: pick('workplace', WORKPLACES, 'way of working'), avoid: list('avoid'),
    currency: String(input.currency ?? 'EUR').trim().toUpperCase(),
    yearsOfExperience: number('yearsOfExperience', 60), fullTimeYears: number('fullTimeYears', 60), maxYearsRequired: number('maxYearsRequired', 60), salaryFloor: number('salaryFloor', 1e7), salaryTarget: number('salaryTarget', 1e7),
    checkAt: list('checkAt').sort(),
  };
  if (!Intl.supportedValuesOf('currency').includes(next.currency)) throw new Error(`"${next.currency}" isn't a currency code. Use one like EUR, GBP or USD`);
  for (const k of ['about', 'direction']) if (k in input) next[k] = String(input[k]).slice(0, 2000);
  // Which of your roles you'd take an internship in. Empty means all of them.
  const internships = ('internshipRoles' in input ? list('internshipRoles') : read(settingsFile, {}).internshipRoles ?? []).map((r) => r.toLowerCase());
  next.internshipRoles = next.roles.filter((r) => internships.includes(r.toLowerCase()));
  if ('endOfStudiesFirst' in input) next.endOfStudiesFirst = input.endOfStudiesFirst === true;
  if (!next.roles.length) throw new Error('Add at least one role');
  if (!next.places.length) throw new Error('Add at least one place');
  if (!next.checkAt.length || next.checkAt.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw new Error('Add at least one check time, like 07:00');
  next.places = next.places.map((p) => {
    const known = resolvePlace(p);
    if (!known) throw new Error(`I don't know "${p}" on its own. Add the country too, like "Ghent, Belgium"`);
    return known.label;
  });
  for (const c of next.workRights) if (!countryCodes([c]).length) throw new Error(`"${c}" isn't a country I know. Use a country name, or EU`);
  write(settingsFile, { ...read(settingsFile, {}), ...next });
}
