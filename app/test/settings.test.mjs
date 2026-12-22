import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.JOBDIBS_ME = mkdtempSync(join(tmpdir(), 'jobdibs-'));
const { saveSettings, config } = await import('../lib/store.mjs');
const base = { roles: ['UX Designer'], places: ['Berlin'], checkAt: ['08:00'], yearsOfExperience: 6, fullTimeYears: 6, maxYearsRequired: 8, salaryFloor: 60000, salaryTarget: 70000 };

test('settings: new answers are saved, and what is left out keeps its default', () => {
  saveSettings({ ...base, seniority: ['Senior', 'Lead', 'Nonsense'], workplace: ['Remote'], avoid: ['gambling'], currency: 'usd', about: 'Moving from agency to product.', direction: 'Design tools.' });
  const c = config();
  assert.deepEqual(c.seniority, ['Senior', 'Lead']);
  assert.deepEqual(c.contracts, ['Permanent', 'Fixed-term']);
  assert.deepEqual(c.workplace, ['Remote']);
  assert.equal(c.currency, 'USD');
  assert.equal(c.about, 'Moving from agency to product.');
  assert.equal(c.direction, 'Design tools.');
  assert.equal(c.places[0], 'Berlin');
});

test('settings: the page keeps what it does not send', () => {
  saveSettings(base);
  assert.equal(config().about, 'Moving from agency to product.');
  assert.equal(JSON.parse(readFileSync(join(process.env.JOBDIBS_ME, 'settings.json'), 'utf8')).currency, 'EUR');
});

test('settings: internship choices are saved, kept when not sent, and limited to your roles', () => {
  const roles = ['UX Designer', 'UX Researcher'];
  saveSettings({ ...base, roles });
  assert.deepEqual([config().internshipRoles, config().endOfStudiesFirst], [[], false], 'off by default');
  saveSettings({ ...base, roles, contracts: ['Internship'], internshipRoles: ['ux researcher', 'Chef'], endOfStudiesFirst: true });
  assert.deepEqual([config().internshipRoles, config().endOfStudiesFirst], [['UX Researcher'], true]);
  saveSettings({ ...base, roles });
  assert.deepEqual([config().internshipRoles, config().endOfStudiesFirst], [['UX Researcher'], true]);
  saveSettings(base);
  assert.deepEqual(config().internshipRoles, [], 'a removed role goes from here too');
});

test('settings: clear messages for answers that cannot work', () => {
  assert.throws(() => saveSettings({ ...base, seniority: [] }), /at least one level/);
  assert.throws(() => saveSettings({ ...base, currency: 'EURO' }), /currency code/);
  assert.throws(() => saveSettings({ ...base, places: ['Springfield'] }), /Add the country/);
});
