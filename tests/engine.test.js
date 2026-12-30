import test from 'node:test';
import assert from 'node:assert/strict';
import { TECHNIQUES, ROUTINES, PICKS, GOALS, GROUPS } from '../js/data.js';
import { compile, lengthOf, Runner, shape, pattern, defaults, levelAt } from '../js/engine.js';

const by = (id) => TECHNIQUES.find((t) => t.id === id);

test('ids are unique, URL-safe, and every reference exists', () => {
  const ids = TECHNIQUES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z0-9-]+$/));
  Object.values(ROUTINES).forEach((r) => r.steps.forEach(([, id]) => assert.ok(by(id)?.plan, id)));
  Object.entries(PICKS).forEach(([g, l]) => l.forEach((id) => assert.ok(by(id)?.goals.includes(g), `${id} is not tagged ${g}`)));
});

test('every practice has a known group and goal, steps, and cautions when intense', () => {
  for (const t of TECHNIQUES) {
    assert.ok(GROUPS[t.group], t.id);
    assert.ok(t.goals.length && t.goals.every((g) => GOALS[g]), t.id);
    assert.ok(t.how.length >= 3 && t.why && t.short, t.id);
    if (t.intense) assert.ok(t.caution, `${t.id} needs a caution`);
  }
});

test('all eight classical kumbhakas are present', () => {
  for (const id of ['surya-bhedana', 'ujjayi', 'sheetkari', 'sheetali', 'bhastrika', 'bhramari', 'murchha', 'plavini']) assert.ok(by(id), id);
});

test('segments join up: lung level never jumps and stays within 0..1', () => {
  for (const t of TECHNIQUES) {
    let level = 0;
    for (const s of compile(t)) {
      assert.ok(Math.abs(s.from - level) < 1e-9, `${t.id} ${s.k}`);
      assert.ok(s.to >= 0 && s.to <= 1 && (s.s === null || s.s > 0), t.id);
      assert.ok(s.word, t.id);
      if (s.k === 'in') assert.ok(s.to > s.from, `${t.id}: in-breath must fill`);
      level = s.to;
    }
    if (t.plan) { assert.ok(shape(t).length > 2, t.id); assert.ok(pattern(t)); }
  }
});

test('timed sessions land close to the length asked for', () => {
  for (const t of TECHNIQUES.filter((x) => x.plan?.minutes)) {
    for (const m of t.lengths || [2, 5, 10, 20]) {
      const s = lengthOf(compile(t, { minutes: m }));
      assert.ok(Math.abs(s - m * 60) <= 30, `${t.id} ${m} min gave ${s}s`);
    }
  }
});

test('pace changes counts; running rhythm follows cadence', () => {
  assert.equal(pattern(by('box-breathing'), { pace: 1.25 }), '5 · 5 · 5 · 5');
  const [a, b] = compile(by('running-rhythm'), { spm: 180 });
  assert.ok(Math.abs(a.s - 1) < 1e-9 && Math.abs(b.s - 2 / 3) < 1e-9);
});

test('4-7-8 is capped by cycles', () => {
  assert.equal(compile(by('4-7-8')).length, 12);
  assert.equal(lengthOf(compile(by('4-7-8'))), 76);
});

test('Wim Hof waits for a tap, records the hold, and runs every round', () => {
  let done = 0;
  const r = new Runner(compile(by('wim-hof')), { onDone: () => done++ });
  for (let round = 1; round <= 3; round++) {
    for (let i = 0; i < 5000 && r.seg.k !== 'retention'; i++) r.tick(0.1);
    assert.equal(r.seg.round, round);
    r.tick(60 + round * 10);
    assert.equal(r.seg.k, 'retention', 'an open hold never ends by itself');
    r.next();
  }
  r.tick(1000);
  assert.deepEqual(r.holds, [70, 80, 90]);
  assert.equal(done, 1);
  assert.equal(r.breaths, 3 * 32);
});

test('a long frame crosses several segments without losing time', () => {
  const seen = [];
  const r = new Runner(compile(by('box-breathing'), { minutes: 1 }), { onSegment: (s) => seen.push(s.k) });
  r.tick(17);
  assert.deepEqual(seen, ['in', 'hold', 'out', 'empty', 'in']);
  assert.ok(Math.abs(r.t - 1) < 1e-9);
  assert.ok(Math.abs(r.elapsed - 17) < 1e-9);
});

test('skip moves to the next block and always terminates', () => {
  for (const t of TECHNIQUES.filter((x) => ['rounds', 'table', 'stages'].includes(x.plan?.type))) {
    const r = new Runner(compile(t)); r.start();
    for (let i = 0; i < 40 && !r.done; i++) { r.tick(0.3); const l = r.level; r.skip(); if (!r.done) assert.ok(Math.abs(levelAt(r.seg, 0) - l) < 1e-6, t.id); }
    assert.ok(r.done, t.id);
  }
});

test('progress climbs from 0 to 1', () => {
  const r = new Runner(compile(by('coherent'))); let last = -1;
  while (!r.done) { assert.ok(r.progress >= last - 1e-9 && r.progress <= 1); last = r.progress; r.tick(1); }
  assert.ok(last > 0.95);
});

test('defaults cover every adjustable value', () => {
  const d = defaults(by('co2-table'));
  assert.equal(d.hold, 25); assert.equal(d.rounds, 6);
});
