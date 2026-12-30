import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, streak, daysAgo, day } from '../js/store.js';

test('streak counts back from today or yesterday', () => {
  const now = new Date(2026, 2, 30, 0, 20).getTime(); // just after midnight, across a DST weekend in Europe
  const at = (n) => ({ at: daysAgo(n, now) });
  assert.equal(streak([], now), 0);
  assert.equal(streak([at(0), at(1), at(2)], now), 3);
  assert.equal(streak([at(1), at(2), at(4)], now), 2);
  assert.equal(streak([at(2)], now), 0);
  assert.equal(day(daysAgo(1, now)), '2026-03-29');
});

test('a damaged or foreign save is cleaned, not trusted', () => {
  assert.deepEqual(clean(null).log, []);
  const d = clean({ log: [{ id: 'x', at: 1, s: 2 }, { id: 5 }, null], custom: [{ id: 'my-1"><b>', in: 999, out: 'a' }], favs: 'no' });
  assert.equal(d.log.length, 1);
  assert.equal(d.custom[0].id, 'my-1b'); assert.equal(d.custom[0].in, 20); assert.equal(d.custom[0].out, 6);
  assert.deepEqual(d.favs, []);
  assert.equal(d.settings.safety, true, 'safety is on unless someone turned it off');
  assert.deepEqual(d.off, []);
  assert.deepEqual(clean({ off: ['plavini', 3] }).off, ['plavini']);
});
