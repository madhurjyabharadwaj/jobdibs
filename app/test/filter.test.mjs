import test from 'node:test';
import assert from 'node:assert/strict';
import { languageRequirement, yearsRequired, hiddenReason, jobKey, plainText } from '../lib/filter.mjs';
import { placeOf, resolvePlace, countryCodes } from '../lib/places.mjs';
import { roleOf as role, knownRoles, searchTerms, contractWanted, rolesFor } from '../lib/roles.mjs';
import { fromWttj } from '../lib/sources.mjs';

const roleOf = (t) => role(t, knownRoles());
const regionOf = (l) => placeOf(l, ['Paris region', 'France'])?.label ?? null;
const frenchRequirement = (t) => languageRequirement(t, ['English']);

const cfg = { maxYearsRequired: 6, salaryFloor: 45000, languages: ['English'], workCountries: ['FR'] };

test('roles: keeps the known roles', () => {
  assert.equal(roleOf('AI Product Manager (H/F)'), 'Product Manager');
  assert.equal(roleOf('Product Owner Data/IA - F/H'), 'Product Owner');
  assert.equal(roleOf('Product Data Analyst - Midcore Games'), 'Product Analyst');
  assert.equal(roleOf('Analyste de données H/F'), 'Data Analyst');
  assert.equal(roleOf('Chef de produit digital'), 'Product Manager');
  assert.equal(roleOf('International Product Manager'), 'Product Manager');
  assert.equal(roleOf('Product Manager Assurance Vie'), 'Product Manager');
});

test('roles: drops senior, internships, VIE, freelance and non-digital chef de produit', () => {
  for (const t of ['Senior Product Manager', 'Lead Product Owner', 'Head of Product Manager', 'Product Manager - Stage',
    'Alternance - Product Owner', 'Data Analyst Intern', 'VIE Business Analyst', 'Pflichtpraktikum Product Owner', 'Product Marketing Manager',
    'Chef de produit maquillage', 'Product Owner Freelance', 'Software Engineer', 'Responsable Technique – Data Products', 'Group Product Manager']) {
    assert.equal(roleOf(t), null, t);
  }
});

test('roles: internships come in when you ask for them', () => {
  const withInternships = { seniority: ['Junior', 'Mid-level'], contracts: ['Permanent', 'Internship'] };
  for (const t of ['Product Manager - Stage', 'Data Analyst Intern', 'Stage de fin d\'études - Product Owner (H/F)', 'Praktikum Product Manager (m/w/d)', 'Werkstudentin Data Analyst']) assert.ok(role(t, knownRoles(), withInternships), t);
  assert.equal(role('Alternance - Product Owner', knownRoles(), withInternships), null);
});

test('roles: internships only for the roles you chose for them', () => {
  const c = { roles: knownRoles(), internshipRoles: ['Product Manager', 'Product Owner'], seniority: ['Mid-level'], contracts: ['Permanent', 'Internship'] };
  const roleIn = (title, contract) => role(title, rolesFor({ title, contract }, c), c);
  assert.equal(roleIn('Stage - Product Manager'), 'Product Manager');
  assert.equal(roleIn('Product Owner Intern'), 'Product Owner');
  assert.equal(roleIn('Stage - Data Analyst'), null);
  assert.equal(roleIn('Business Analyst', 'Internship'), null, 'the site says it is an internship');
  assert.equal(roleIn('Data Analyst'), 'Data Analyst', 'full-time jobs keep every role');
  assert.equal(role('Stage - Data Analyst', rolesFor({ title: 'Stage - Data Analyst' }, { ...c, internshipRoles: [] }), c), 'Data Analyst', 'none chosen means all');
  const noInternships = { ...c, contracts: ['Permanent'], roles: ['Marketing Intern'] };
  assert.equal(role('Marketing Intern', rolesFor({ title: 'Marketing Intern' }, noInternships), noInternships), 'Marketing Intern', 'the choice is ignored when internships are not wanted');
});

test('places: France only', () => {
  assert.equal(regionOf('Paris, France'), 'Paris region');
  assert.equal(regionOf('Issy-les-Moulineaux'), 'Paris region');
  assert.equal(regionOf('London; Paris'), 'Paris region');
  assert.equal(regionOf('Lyon, Auvergne-Rhône-Alpes'), 'France');
  assert.equal(regionOf('Remote - France'), 'France');
  for (const l of ['London, United Kingdom', 'New York', 'Paris, Texas', 'Bangalore, India', 'Remote', '', 'Venice, Italy']) {
    assert.equal(regionOf(l), null, l);
  }
});

test('French: only an explicit requirement counts', () => {
  for (const s of ['Fluent French is required', 'Français courant', 'You are fluent in French and English',
    'Native or bilingual French', 'Anglais et français courants', 'French: C1 minimum', 'Vous parlez couramment français',
    'Professional English; native-level French']) assert.ok(frenchRequirement(s), s);
  for (const s of ['Fluent English', 'French is a plus', 'Fluent French is a plus', 'Anglais courant', 'CDI à Paris',
    'We are a French company with native mobile apps', 'Fluent in English, basic French', 'Fluent in French or English', '',
    'Anglais courant, notions de français', 'Excellente maîtrise du marché français', 'AI-native team serving French customers']) assert.equal(frenchRequirement(s), null, s);
});

test('experience: reads the minimum asked for', () => {
  assert.equal(yearsRequired('5+ years of experience in product'), 5);
  assert.equal(yearsRequired('Vous avez 3 à 5 ans d’expérience'), 3);
  assert.equal(yearsRequired('Expérience de 8 ans minimum'), 8);
  assert.equal(yearsRequired('Founded 12 years ago'), null);
  assert.equal(yearsRequired("Le poste demande au moins cinq ans d'expérience comme PO"), 5);
  assert.equal(yearsRequired("**Expérience** en organisation produit en tant que Product Owner ou PM d'au moins **5 ans**"), 5);
});

test('hidden: experience and salary limits', () => {
  assert.match(hiddenReason({ years: 8 }, cfg), /8\+ years/);
  assert.match(hiddenReason({ salary: { min: 35000, max: 42000, currency: 'EUR' } }, cfg), /€42k/);
  assert.equal(hiddenReason({ years: 5, salary: { min: 40000, max: 50000, currency: 'EUR' } }, cfg), null);
  assert.equal(hiddenReason({ salary: { max: 400, currency: 'EUR' } }, cfg), null, 'day rate is not a yearly salary');
  assert.equal(hiddenReason({ title: 'Stage - Product Manager', salary: { max: 18000, currency: 'EUR' } }, cfg), null, 'internships have no pay floor');
  assert.equal(hiddenReason({ title: 'Data Analyst', contract: 'Internship', salary: { max: 18000, currency: 'EUR' } }, cfg), null);
});

test('the same job on two sites shares a key', () => {
  assert.equal(
    jobKey({ company: 'Padoa', title: 'Product Manager HealthTech F/H', location: 'Paris, France' }),
    jobKey({ company: 'PADOA', title: 'Product Manager HealthTech (H/F) - CDI', location: 'Paris, Île-de-France' }));
  assert.notEqual(
    jobKey({ company: 'X', title: 'Product Owner', location: 'Lyon' }),
    jobKey({ company: 'X', title: 'Product Owner', location: 'Paris' }));
});

test('plainText strips markup', () => assert.equal(plainText('<p>A&amp;B</p><ul><li>C</li></ul>'), 'A&B\nC'));

test('roles: any title can be added, and order decides', () => {
  assert.equal(role('Growth Marketing Manager (H/F)', ['Growth Marketing Manager']), 'Growth Marketing Manager');
  assert.equal(role('Manager, Growth Marketing', ['Growth Marketing Manager']), 'Growth Marketing Manager');
  assert.equal(role('Marketing Manager', ['Growth Marketing Manager']), null);
  assert.equal(role('Product Data Analyst', ['Product Data Analyst', 'Data Analyst']), 'Product Data Analyst');
  assert.equal(role('Senior Product Manager', ['Product Manager', 'Senior Product Manager']), 'Senior Product Manager');
  assert.equal(role('Lead Product Manager', ['Product Manager', 'Senior Product Manager']), null);
  assert.deepEqual(searchTerms(['Data Analyst', 'Business Analyst', 'Scrum Master']), ['data analyst', 'analyste', 'business analyst', 'Scrum Master']);
});

test('places: cities, countries and typed-in cities', () => {
  const at = (l, ...w) => placeOf(l, w)?.label ?? null;
  assert.equal(at('Amsterdam, North Holland, Netherlands', 'Amsterdam'), 'Amsterdam');
  assert.equal(at('Schiphol', 'Amsterdam'), 'Amsterdam');
  assert.equal(at('London, England', 'France', 'London'), 'London');
  assert.equal(at('London, On-site', 'London'), 'London');
  assert.equal(at('London, Paris, Toronto, New York', 'Paris region'), 'Paris region');
  assert.equal(at('UAE; Dubai', 'Dubai'), 'Dubai');
  assert.equal(at('Manchester, UK', 'London', 'United Kingdom'), 'United Kingdom');
  assert.equal(at('Den Haag', 'Netherlands'), 'Netherlands');
  assert.equal(at('Gent or Antwerp', 'Antwerp'), 'Antwerp');
  assert.equal(at('Ghent, Belgium', 'Ghent, Belgium'), 'Ghent, Belgium');
  for (const l of ['London, Ontario', 'London, ON', 'Paris', 'New York']) assert.equal(at(l, 'London'), null, l);
  assert.equal(resolvePlace('Ghent'), null); assert.equal(resolvePlace('Atlantis, Nowhere'), null);
  assert.equal(resolvePlace('paris').label, 'Paris region'); assert.equal(resolvePlace('uk').label, 'United Kingdom'); assert.equal(resolvePlace('London, UK').label, 'London');
  assert.ok(countryCodes(['EU']).includes('NL') && !countryCodes(['EU']).includes('GB'));
});

test('languages: other countries, and languages you do speak', () => {
  const asks = (t, ...spoken) => languageRequirement(t, spoken)?.language ?? null;
  assert.equal(asks('You speak **French and English** fluently.', 'English'), 'French');
  assert.equal(asks('Fluent Dutch is required', 'English'), 'Dutch');
  assert.equal(asks('Vloeiend Nederlands in woord en geschrift', 'English'), 'Dutch');
  assert.equal(asks('Fluent in English and German', 'English'), 'German');
  assert.equal(asks('Fluent in French and English', 'English', 'French'), null);
  assert.equal(asks('Fluent in Dutch or English', 'English'), null);
  assert.equal(asks('Fluent English; Dutch is a plus', 'English'), null);
});

test('visa: only a refusal to sponsor hides a job abroad', () => {
  const job = (country, text) => hiddenReason({ country, text }, cfg);
  assert.match(job('GB', 'We are unable to sponsor visas for this role.'), /sponsor/);
  assert.equal(job('FR', 'We are unable to sponsor visas for this role.'), null);
  assert.equal(job('GB', 'Visa sponsorship available.'), null);
});

test('seniority: you pick the levels, and a plain title counts as mid-level', () => {
  const pm = ['Product Manager'], senior = { seniority: ['Senior', 'Lead'] };
  assert.equal(role('Senior Product Manager', pm, senior), 'Product Manager');
  assert.equal(role('Lead Product Manager', pm, senior), 'Product Manager');
  assert.equal(role('Product Manager', pm, senior), null);
  assert.equal(role('Junior Product Manager', pm, { seniority: ['Junior'] }), 'Product Manager');
  assert.equal(role('Junior Product Manager', pm), null, 'mid-level only unless you choose');
  assert.equal(role('Senior Product Manager', ['Senior Product Manager']), 'Senior Product Manager', 'naming the level in the role still works');
});

test('contracts: internships, apprenticeships and freelance only when you choose them', () => {
  const pm = ['Product Manager'];
  assert.equal(role('Product Manager Intern', pm, { contracts: ['Internship'] }), 'Product Manager');
  assert.equal(role('Alternance - Product Manager', pm, { contracts: ['Apprenticeship'] }), 'Product Manager');
  assert.equal(role('Product Manager Intern', pm, { contracts: ['Apprenticeship'] }), null);
  assert.equal(contractWanted('CDI', {}), true);
  assert.equal(contractWanted('CDD', { contracts: ['Permanent'] }), false);
  assert.equal(contractWanted('Internship', {}), false);
  assert.equal(contractWanted(null, { contracts: ['Internship'] }), true, 'unknown is kept');
});

test('Welcome to the Jungle: contract and remote work are read', () => {
  const h = (o) => fromWttj({ name: 'PM', slug: 'pm', organization: { slug: 'a', name: 'A' }, offices: [{ city: 'Berlin', country_code: 'DE' }], ...o }, ['DE']);
  assert.equal(h({ contract_type: 'internship' }).contract, 'Internship');
  assert.equal(h({ contract_type: 'full_time' }).contract, 'Permanent');
  assert.equal(h({ remote: 'fulltime' }).workplace, 'Remote');
  assert.equal(h({ remote: 'partial' }).workplace, 'Hybrid');
  assert.equal(h({ remote: 'no' }).workplace, 'On-site');
  assert.equal(h({ remote: 'unknown' }).workplace, null);
});

test('hidden: workplace, things to avoid and your currency', () => {
  assert.match(hiddenReason({ workplace: 'On-site' }, { ...cfg, workplace: ['Remote', 'Hybrid'] }), /on-site/i);
  assert.equal(hiddenReason({ workplace: null }, { ...cfg, workplace: ['Remote'] }), null, 'unknown is kept');
  assert.match(hiddenReason({ company: 'Betway Ltd', text: '' }, { ...cfg, avoid: ['Betway'] }), /avoid Betway/);
  assert.match(hiddenReason({ company: 'A', text: 'A leader in online gambling.' }, { ...cfg, avoid: ['gambling'] }), /gambling/);
  assert.equal(hiddenReason({ company: 'A', text: 'Fun games.' }, { ...cfg, avoid: ['gambling'] }), null);
  const usd = { ...cfg, currency: 'USD', salaryFloor: 120000 };
  assert.match(hiddenReason({ salary: { max: 100000, currency: 'USD' } }, usd), /\$100k/);
  assert.equal(hiddenReason({ salary: { max: 100000, currency: 'EUR' } }, usd), null, 'another currency is not compared');
});
