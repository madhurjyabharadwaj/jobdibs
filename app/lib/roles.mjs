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

const EXCLUDED = [
  /\b(senior|sr|staff|lead|principal|head|director|directeur|directrice|vp|group product|junior)\b/,
  /\b(intern|interns|internship|stage|stagiaire|alternance|alternant|alternante|apprenti|apprentie|apprentissage|apprenticeship|apprentice|working student)\b/,
  /\b(freelance|portage)\b/,
  /\bproduct marketing\b/,
];
const words = (s) => fold(s).split(/[^a-z0-9+#]+/).filter((w) => w && !['of', 'and', 'the', 'de', 'des', 'du', 'et'].includes(w));

/** The first wanted role this title fits, or null. */
export function roleOf(title, wanted) {
  const t = fold(title), has = new Set(words(title));
  if (/\bVIE\b|\bV\.I\.E/.test(title)) return null;
  return wanted.find((role) => {
    const r = fold(role).trim();
    // Asking for "Senior Product Manager" switches off the senior rule for that role.
    if (EXCLUDED.some((re) => re.test(t) && !re.test(r))) return false;
    return KNOWN[r] ? KNOWN[r].test(t) : words(role).length > 0 && words(role).every((w) => has.has(w));
  }) ?? null;
}

export const searchTerms = (wanted) => [...new Set(wanted.flatMap((r) => KNOWN[fold(r).trim()]?.search ?? [r]))];
