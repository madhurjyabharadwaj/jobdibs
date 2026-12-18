import test from 'node:test';
import assert from 'node:assert/strict';
import { slots } from '../lib/schedule.mjs';

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m);
test('schedule: finds the last and next check, across midnight too', () => {
  const t = ['07:00', '19:00'];
  assert.deepEqual(slots(t, at(17, 12)), { last: at(17, 7).getTime(), next: at(17, 19).getTime() });
  assert.deepEqual(slots(t, at(17, 23)), { last: at(17, 19).getTime(), next: at(18, 7).getTime() });
  assert.deepEqual(slots(t, at(17, 3)), { last: at(16, 19).getTime(), next: at(17, 7).getTime() });
  assert.equal(slots(t, at(17, 7)).last, at(17, 7).getTime());
});
