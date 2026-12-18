import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTracker, applyTracker } from '../lib/tracker.mjs';

test('tracker: marks the same role applied and notes other roles at that company', () => {
  const rows = parseTracker(`| # | Date | Company | Role | Score | Status | PDF |
|---|---|---|---|---|---|---|
| 17 | 2026-11-20 | Exemple Conseil | Data Product Manager - H/F | 4.2/5 | Applied | x |
| 2 | 2026-11-17 | Studio Démo | Data Product Partner | 3.6/5 | SKIP | x |`);
  assert.equal(rows.length, 2);
  const s = {
    a: { status: 'open', company: 'Exemple Conseil', title: 'Data Product Manager' },
    b: { status: 'open', company: 'Exemple Conseil', title: 'Product Owner' },
    c: { status: 'open', company: 'Studio Démo', title: 'Data Product Partner' },
  };
  applyTracker(s, rows);
  assert.equal(s.a.status, 'applied');
  assert.equal(s.b.status, 'open'); assert.match(s.b.note, /Exemple Conseil on 2026-11-20/);
  assert.equal(s.c.status, 'open'); assert.equal(s.c.note, null);
});
