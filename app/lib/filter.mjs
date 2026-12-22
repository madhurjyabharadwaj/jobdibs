// Every rule that decides whether a job belongs on the list. No network, no AI.

import { fold } from './fold.mjs';
import { placeOf } from './places.mjs';
import { isInternship } from './roles.mjs';

export { fold };

export function plainText(html) {
  return String(html ?? '')
    .replace(/<\/(p|li|div|h\d|ul)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xa0;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|’/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

// ── Requirements read from the posting ──────────────────────────────

const FLUENT = String.raw`(?:fluent(?:ly)?|fluency|native|bilingual|mother tongue|full professional|proficien\w+|courante?s?|couramment|bilingues?|natif|native|maternelle?|c1|c2|maitrise parfaite|parfaite maitrise|excellente? maitrise|vloeiend\w*|fliessend\w*|verhandlungssicher\w*)`;
const LANGUAGES = {
  English: 'english|anglais', French: 'french|francais', German: 'german|allemand|deutsch', Dutch: 'dutch|neerlandais|nederlands', Spanish: 'spanish|espagnol|espanol',
  Italian: 'italian|italien|italiano', Portuguese: 'portuguese|portugais|portugues', Arabic: 'arabic|arabe',
};
const ANY = Object.values(LANGUAGES).join('|');
const OPTIONAL = /\b(plus|nice to have|bonus|preferred|advantage|asset|atout|apprecie|souhaite|not required|not mandatory|appreciated|desirable|beneficial)\b/;
// "French company", "marché français", "cloud-native": not about speaking a language.
const NOT_LANGUAGE = new RegExp(String.raw`\b(?:${ANY}) (?=compan|market|start|scale|leader|team|group|tech|law|regulat|client|customer|office|entit|unicorn|government|public)|(?:marche|client|groupe|leader|acteur|editeur|droit|territoire|sol)s? (?:${ANY})|(?:cloud|ai|ia|digital|data)[- ]native|native (?=mobile|app|ios|android|cloud|integration)`, 'g');
const SENTENCE = /[\n;•]|\.(?=\s|$)/;

/** { language, quote } for the first language the text demands fluently and you don't speak, or null. Silence means not required. */
export function languageRequirement(text, spoken) {
  for (const raw of String(text ?? '').split(SENTENCE)) {
    const s = fold(raw).replace(NOT_LANGUAGE, ' ');
    if (OPTIONAL.test(s) || !new RegExp(FLUENT).test(s)) continue;
    for (const language of Object.keys(LANGUAGES)) if (!spoken.includes(language) && demands(s, language, spoken)) return { language, quote: raw.trim().slice(0, 160) };
  }
  return null;
}

function demands(s, language, spoken) {
  const it = LANGUAGES[language], known = spoken.map((l) => LANGUAGES[l]).filter(Boolean).join('|') || '(?!)';
  if (!new RegExp(`\\b${FLUENT}\\b[^.;\\n]{0,40}\\b(?:${it})\\b|\\b(?:${it})\\b[^.;\\n]{0,40}\\b${FLUENT}\\b`).test(s)) return false;
  // "French or English": one of the two is enough.
  if (new RegExp(`(?:${it}) (?:or|and/or|ou|oder|of) (?:l')?(?:${known})|(?:${known}) (?:or|and/or|ou|oder|of) (?:le |l')?(?:${it})`).test(s)) return false;
  const others = [...s.matchAll(new RegExp(`\\b(?:${ANY})\\b`, 'g'))].filter((m) => !new RegExp(`^(?:${it})$`).test(m[0])).map((m) => m.index);
  if (!others.length) return true;
  const joined = String.raw`\s*(?:and|et|&|/|,|\+|und|en)\s*(?:le |l')?`;
  if (new RegExp(`(?:${it})${joined}(?:${ANY})|(?:${ANY})${joined}(?:${it})`).test(s)) return true;
  // "Fluent English; notions de français": the level must sit closer to this language than to another one.
  const at = s.search(new RegExp(`\\b(?:${it})\\b`));
  return [...s.matchAll(new RegExp(FLUENT, 'g'))].some((m) => others.every((o) => Math.abs(m.index - at) < Math.abs(m.index - o)));
}

const NO_SPONSOR = /(?:unable|not able|cannot|can't|can not|do not|don't|won't|will not|are not|is not)[^.;\n]{0,40}\bsponsor|\bno (?:visa )?sponsorship|sponsorship (?:is )?(?:not|un)\s?(?:available|provided|offered|possible)/;

const NUMBER_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, dix: 10 };
/** Smallest number of years the text asks for, or null. */
export function yearsRequired(text) {
  const t = fold(text).replace(/\*/g, '').replace(new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})(?= (?:years?|ans|annees)\\b)`, 'g'), (w) => NUMBER_WORDS[w]);
  const found = [];
  const patterns = [
    /(\d{1,2})\s*(?:\+|a|-|–|to|et)?\s*(?:\d{1,2})?\s*\+?\s*(?:years?|yrs|ans|annees|jaar|jahre?n?)\b[^.\n]{0,40}\b(?:experience|exp|ervaring|\w*erfahrung)\b/g,
    /experience[^.\n]{0,80}?(\d{1,2})\s*(?:\+|a|-|–|to)?\s*(?:\d{1,2})?\s*\+?\s*(?:years?|yrs|ans|annees|jaar|jahre?n?)\b/g,
  ];
  for (const re of patterns) for (const m of t.matchAll(re)) found.push(Number(m[1]));
  const sane = found.filter((n) => n > 0 && n <= 15);
  return sane.length ? Math.min(...sane) : null;
}

// ── Verdict ─────────────────────────────────────────────────────────

export const needsVisa = (job, cfg) => !!job.country && cfg.workCountries.length > 0 && !cfg.workCountries.includes(job.country);

/** Why a job is hidden, or null when it belongs on the list. */
export function hiddenReason(job, cfg) {
  const lang = languageRequirement(job.text, cfg.languages);
  if (lang) return `Asks for fluent ${lang.language}: “${lang.quote}”`;
  if (job.ai?.language && !cfg.languages.includes(job.ai.language)) return `Asks for fluent ${job.ai.language}, according to Claude`;
  if (needsVisa(job, cfg) && NO_SPONSOR.test(fold(job.text))) return 'Says it does not sponsor visas, and you would need one there';
  if (job.years && job.years > cfg.maxYearsRequired) return `Asks for ${job.years}+ years of experience`;
  const currency = cfg.currency ?? 'EUR';
  // Internships have no pay floor.
  if (job.salary?.max && !isInternship(job) && (job.salary.currency || 'EUR') === currency && job.salary.max >= 15000 && job.salary.max < cfg.salaryFloor) {
    return `Pays at most ${money(job.salary.max, currency)}, below your ${money(cfg.salaryFloor, currency)} floor`;
  }
  if (job.workplace && cfg.workplace && !cfg.workplace.includes(job.workplace)) return `It's ${job.workplace.toLowerCase()}, and you asked for ${cfg.workplace.join(' or ').toLowerCase()}`;
  for (const a of cfg.avoid ?? []) {
    if (companyKey(a) && companyKey(a) === companyKey(job.company ?? '')) return `You asked to avoid ${a}`;
    if (new RegExp(`\\b${fold(a).replace(/[^a-z0-9 ]/g, '.')}\\b`).test(fold(`${job.title ?? ''} ${job.text ?? ''}`))) return `Mentions “${a}”, which you asked to avoid`;
  }
  return null;
}

const money = (n, currency) => new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(Math.round(n / 1000)) + 'k';

export const companyKey = (name) => fold(name).replace(/\b(sas|sa|sarl|group|groupe|france|inc|ltd)\b/g, '').replace(/[^a-z0-9]/g, '');

export const titleKey = (title) => fold(title)
  .replace(/\(?\b[hfmwx](?:\s*[\/.\-]\s*(?:[hfmwxd]|nb)\b)+\)?/g, ' ')
  .replace(/\b(cdi|cdd|paris|france|hybride?|remote)\b/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

/** Same job on two sites gets the same key. */
export function jobKey({ company, title, location }) {
  const place = placeOf(location, ['Paris region']) ? 'idf' : fold(location).split(/[,;·]/)[0].trim();
  return `${companyKey(company)}|${titleKey(title)}|${place}`;
}
