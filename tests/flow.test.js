import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.Path2D = class {}; // the drawing itself is checked in a browser
const { organFor, lineLevel, spanFor } = await import('../js/flow.js');
const { TECHNIQUES } = await import('../js/data.js');
const { compile } = await import('../js/engine.js');
const by = (id) => compile(TECHNIQUES.find((t) => t.id === id));

test('the ball starts and ends every phase on the line', () => {
  for (const t of TECHNIQUES) for (const s of compile(t)) {
    assert.equal(lineLevel(s, 0), s.k === 'retention' ? s.to : s.from);
    if (s.s && s.k !== 'free') assert.ok(Math.abs(lineLevel(s, s.s) - s.to) < 1e-9);
  }
});

test('nose, lips and sides match the practice', () => {
  const nadi = by('nadi-shodhana');
  assert.deepEqual(organFor(nadi, 0), { part: 'nose', side: 'L' });
  assert.deepEqual(organFor(nadi, 1), { part: 'nose', held: true });
  const whm = by('wim-hof'), hold = whm.findIndex((s) => s.k === 'retention');
  assert.equal(organFor(whm, 0).part, 'nose');
  assert.equal(organFor(whm, 1).open, true);
  assert.deepEqual(organFor(whm, hold), { part: 'lips', held: true });
  assert.equal(organFor(by('bhramari'), 1).hum, true);
  assert.equal(organFor(by('watching'), 0), null);
});

test('the view zooms with the pace and stays in range', () => {
  for (const t of TECHNIQUES) { const s = spanFor(compile(t)); assert.ok(s >= 8 && s <= 22, t.id); }
});
