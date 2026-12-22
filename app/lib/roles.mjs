// Which job titles count as which role. Any role you type works; the ones below also know French titles and common traps.
import { fold } from './fold.mjs';

const KNOWN = {
  'product manager': {
    search: ['product manager', 'chef de produit', 'cheffe de produit'],
    test: (t) => /product manager|\bapm\b/.test(t)
      // "Chef de produit" is usually retail or FMCG marketing. Keep the digital ones.
      || (/chef\W*(fe)? de produits?/.test(t) && /digital|numerique|web|app\b|data|\bia\b|\bai\b|logiciel|software|saas|tech|\bit\b/.test(t)),
  },
  'product owner': {
    search: ['product owner', 'data product'],
    test: (t) => /product owner|\bpo\b/.test(t) || (/data product/.test(t) && !/analyst|responsable technique|engineer|ingenieur|architect|developp|developer|scientist/.test(t)),
  },
  'product analyst': { search: ['product analyst', 'analyste'], test: (t) => /product (data )?analyst|analyste? produit/.test(t) },
  'data analyst': { search: ['data analyst', 'analyste'], test: (t) => /data analyst|analyste? (de )?(data|donnees)/.test(t) },
  'business analyst': { search: ['business analyst', 'analyste'], test: (t) => /business analyst|analyste? business|analyste? metier/.test(t) },
};
export const knownRoles = () => ['Product Manager', 'Product Owner', 'Product Analyst', 'Data Analyst', 'Business Analyst'];

export const LEVELS = ['Junior', 'Mid-level', 'Senior', 'Lead'], CONTRACTS = ['Permanent', 'Fixed-term', 'Internship', 'Apprenticeship', 'Freelance'];
// Words that say a title's level or contract. A plain title counts as mid-level.
const LEVEL_WORDS = [
  ['Lead', /\b(staff|lead|principal|head|director|directeur|directrice|vp|group product)\b/],
  ['Senior', /\b(senior|sr)\b/],
  ['Junior', /\b(junior|jr|graduate|entry level)\b/],
];
const INTERNSHIP = /\b(intern|interns|internship|stage|stagiaire|working student|werkstudent(?:in)?|\w*praktik(?:um|ant|antin))\b/;
const CONTRACT_WORDS = [
  ['Internship', INTERNSHIP],
  ['Apprenticeship', /\b(alternance|alternant|alternante|apprenti|apprentie|apprentissage|apprenticeship|apprentice)\b/],
  ['Freelance', /\b(freelance|portage)\b/],
];
const TRAPS = [/\bproduct marketing\b/];
const levelsOf = (cfg) => cfg.seniority ?? ['Mid-level'], contractsOf = (cfg) => cfg.contracts ?? ['Permanent', 'Fixed-term'];

/** Whether a job is an internship, from the contract the site gives or its title. */
export const isInternship = (job) => job.contract === 'Internship' || INTERNSHIP.test(fold(job.title)) || /\bVIE\b|\bV\.I\.E/.test(job.title ?? '');

/** The roles a job can count as. If you want internships, they count only for the roles you chose for them, when you chose any. */
export const rolesFor = (job, cfg) => (contractsOf(cfg).includes('Internship') && cfg.internshipRoles?.length && isInternship(job) ? cfg.roles.filter((r) => cfg.internshipRoles.includes(r)) : cfg.roles);

/** Whether a job's contract, when the site says it, is one you want. */
export function contractWanted(contract, cfg) {
  const kind = { CDI: 'Permanent', CDD: 'Fixed-term' }[contract] ?? contract;
  return !kind || contractsOf(cfg).includes(kind);
}

const words = (s) => fold(s).split(/[^a-z0-9+#]+/).filter((w) => w && !['of', 'and', 'the', 'de', 'des', 'du', 'et'].includes(w));

/** The first wanted role this title fits at a level and contract you chose, or null. */
export function roleOf(title, wanted, cfg = {}) {
  const t = fold(title), has = new Set(words(title));
  const vie = /\bVIE\b|\bV\.I\.E/.test(title);
  if (vie && !contractsOf(cfg).includes('Internship')) return null;
  const [level, levelRe] = LEVEL_WORDS.find(([, re]) => re.test(t)) ?? ['Mid-level', null];
  const contracts = CONTRACT_WORDS.filter(([, re]) => re.test(t));
  return wanted.find((role) => {
    const r = fold(role).trim();
    // A role that names a level or contract ("Senior Product Designer", "Marketing Intern") allows it for that role.
    if (!levelsOf(cfg).includes(level) && !levelRe?.test(r)) return false;
    if (contracts.some(([kind, re]) => !contractsOf(cfg).includes(kind) && !re.test(r))) return false;
    if (TRAPS.some((re) => re.test(t) && !re.test(r))) return false;
    return KNOWN[r] ? KNOWN[r].test(t) : words(role).length > 0 && words(role).every((w) => has.has(w));
  }) ?? null;
}

export const searchTerms = (wanted) => [...new Set(wanted.flatMap((r) => KNOWN[fold(r).trim()]?.search ?? [r]))];
