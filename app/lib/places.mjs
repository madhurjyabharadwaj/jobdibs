// Turns "Amsterdam", "France" or "Ghent, Belgium" into something a job's location can be checked against.
import { fold } from './fold.mjs';

// Cities JobDibs knows by name, with their other spellings and suburbs. Any other city works as "City, Country".
const CITIES = {
  FR: {
    'Paris region': 'ile[- ]de[- ]france|idf|paris|livry[- ]gargan|la defense|levallois|courbevoie|puteaux|nanterre|boulogne[- ]billancourt|issy[- ]les|montrouge|clichy|saint[- ](?:denis|ouen|cloud)|neuilly|suresnes|rueil|malakoff|montreuil|pantin|ivry|vincennes|versailles|velizy|guyancourt|massy|saclay|palaiseau|cergy|bagneux|gentilly|arcueil|colombes|asnieres|gennevilliers|chatillon|noisy|champs[- ]sur[- ]marne|marne[- ]la[- ]vallee',
    Lyon: 'lyon|villeurbanne', Marseille: 'marseille|aix[- ]en[- ]provence', Lille: 'lille', Nantes: 'nantes', Bordeaux: 'bordeaux', Toulouse: 'toulouse',
    Rennes: 'rennes', Strasbourg: 'strasbourg', Montpellier: 'montpellier', Grenoble: 'grenoble', Nice: 'nice|sophia[- ]antipolis',
    'Other French cities': 'rouen|tours|angers|dijon|nancy|metz|reims|clermont[- ]ferrand|annecy|niort|brest|le mans|orleans|limoges|caen|le havre',
  },
  GB: { London: 'london', Manchester: 'manchester', Edinburgh: 'edinburgh', Bristol: 'bristol', Cambridge: 'cambridge', Oxford: 'oxford', Birmingham: 'birmingham', Leeds: 'leeds', Glasgow: 'glasgow', Belfast: 'belfast' },
  NL: { Amsterdam: 'amsterdam|amstelveen|schiphol|hoofddorp|diemen', Rotterdam: 'rotterdam', Utrecht: 'utrecht', 'The Hague': 'the hague|den haag', Eindhoven: 'eindhoven', Delft: 'delft', Haarlem: 'haarlem', Leiden: 'leiden', Groningen: 'groningen' },
  AE: { Dubai: 'dubai', 'Abu Dhabi': 'abu dhabi' }, SA: { Riyadh: 'riyadh' }, QA: { Doha: 'doha' },
  DE: { Berlin: 'berlin', Munich: 'munich|munchen', Hamburg: 'hamburg', Frankfurt: 'frankfurt', Cologne: 'cologne|koln', Dusseldorf: 'dusseldorf', Stuttgart: 'stuttgart' },
  IE: { Dublin: 'dublin', Cork: 'cork' }, BE: { Brussels: 'brussels|bruxelles|brussel', Antwerp: 'antwerp|antwerpen|anvers' },
  ES: { Barcelona: 'barcelona', Madrid: 'madrid', Valencia: 'valencia' }, PT: { Lisbon: 'lisbon|lisboa', Porto: 'porto' }, IT: { Milan: 'milan|milano', Rome: 'rome|roma' },
  CH: { Zurich: 'zurich', Geneva: 'geneva|geneve', Lausanne: 'lausanne', Basel: 'basel|bale' }, AT: { Vienna: 'vienna|wien' },
  SE: { Stockholm: 'stockholm' }, DK: { Copenhagen: 'copenhagen|kobenhavn' }, NO: { Oslo: 'oslo' }, FI: { Helsinki: 'helsinki' },
  PL: { Warsaw: 'warsaw|warszawa', Krakow: 'krakow' }, CZ: { Prague: 'prague|praha' }, SG: { Singapore: 'singapore' },
  IN: { Bangalore: 'bangalore|bengaluru', Mumbai: 'mumbai', Delhi: 'delhi|gurgaon|gurugram|noida', Hyderabad: 'hyderabad', Pune: 'pune' },
  US: { 'New York': 'new york', 'San Francisco': 'san francisco|bay area' }, CA: { Toronto: 'toronto', Montreal: 'montreal', Vancouver: 'vancouver' }, AU: { Sydney: 'sydney', Melbourne: 'melbourne' },
};
const ALSO = {
  GB: ['uk', 'u.k.', 'england', 'scotland', 'wales', 'great britain', 'angleterre'], AE: ['uae', 'u.a.e.', 'emirates'], NL: ['the netherlands', 'holland', 'nederland'],
  US: ['usa', 'u.s.', 'united states of america'], DE: ['deutschland'], ES: ['espana'], CZ: ['czech republic'], IT: ['italia'], BE: ['belgie'], CH: ['schweiz'],
};
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
// Paris, Texas and London, Ontario.
const AMERICAN_TWIN = /,\s*(texas|tx|kentucky|ky|tennessee|tn|ontario|on(?!-)|illinois|il|ohio|oh|california|ca|massachusetts|ma|connecticut|ct|alabama|al)\b/;

const english = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }), french = new Intl.DisplayNames('fr', { type: 'region', fallback: 'none' });
export const countryName = (code) => english.of(code);

const codeByName = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const code = String.fromCharCode(a, b);
  // Old and grouping codes (UK, FX, EU) resolve to something else or aren't countries.
  if (!english.of(code) || ['EU', 'EZ', 'UN', 'ZZ', 'QO', 'XA', 'XB'].includes(code) || new Intl.Locale(`und-${code}`).region !== code) continue;
  for (const n of [english.of(code), french.of(code), ...(ALSO[code] ?? [])]) codeByName.set(fold(n), code);
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (alternatives) => new RegExp(`(?<![a-z0-9])(?:${alternatives})(?![a-z0-9])`);
const anyCountry = new RegExp(word([...codeByName.keys()].sort((x, y) => y.length - x.length).map(escape).join('|')), 'g');
const countriesIn = (s) => new Set([...s.matchAll(anyCountry)].map((m) => codeByName.get(m[0])));
const citiesOf = Object.fromEntries(Object.entries(CITIES).map(([code, c]) => [code, word(Object.values(c).join('|'))]));

/** { label, country, city } or null when the text can't be understood. `city` is missing for a whole country. */
export function resolvePlace(text) {
  const t = fold(text).trim();
  if (codeByName.has(t)) return { label: countryName(codeByName.get(t)), country: codeByName.get(t) };
  const [name, rest] = t.split(/\s*,\s*/), given = codeByName.get(rest);
  if (rest && !given) return null;
  for (const [country, cities] of Object.entries(CITIES)) {
    if (given && given !== country) continue;
    for (const [label, pattern] of Object.entries(cities)) {
      if (fold(label) === name || (name.length > 2 && new RegExp(`^(?:${pattern})$`).test(name))) return { label, country, city: word(pattern) };
    }
  }
  return given && name ? { label: `${String(text).split(',')[0].trim()}, ${countryName(given)}`, country: given, city: word(escape(name)) } : null;
}

function matches(place, part) {
  const named = countriesIn(part);
  if (named.size && !named.has(place.country)) return false;
  const city = place.city ?? citiesOf[place.country];
  const twin = city && !['US', 'CA'].includes(place.country) && new RegExp(city.source + AMERICAN_TWIN.source).test(part);
  return !twin && ((!place.city && named.has(place.country)) || !!city?.test(part));
}

/** The first wanted place a job is in, or null. Cities win over their country. One match is enough when a job lists several places. */
export function placeOf(location, wanted) {
  const parts = fold(location).split(/[;·|/]|\bor\b|\bou\b/);
  const places = wanted.map(resolvePlace).filter(Boolean);
  return [...places.filter((p) => p.city), ...places.filter((p) => !p.city)].find((p) => parts.some((s) => matches(p, s))) ?? null;
}

/** Country codes for a list like ["France"] or ["EU"]. */
export const countryCodes = (names) => names.flatMap((n) => (/^(eu|european union)$/i.test(n.trim()) ? EU : codeByName.get(fold(n).trim()) ?? []));

export const knownPlaces = () => Object.entries(CITIES).flatMap(([code, c]) => [...Object.keys(c).filter((n) => n !== 'Other French cities'), countryName(code)]);
