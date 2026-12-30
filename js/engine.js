// Turns a practice into a flat list of timed segments, then plays it.
// No DOM in here, so it can be tested in Node.

export const WORDS = { in: 'Breathe in', hold: 'Hold', out: 'Breathe out', empty: 'Hold empty', free: 'Rest', retention: 'Hold empty', count: 'Count' };
const half = (n) => Math.max(0.5, Math.round(n * 2) / 2);

export function defaults(t) {
  const p = t.plan || {};
  return { minutes: p.minutes, cycles: p.cycles, rounds: p.rounds, breaths: p.breaths, hold: p.hold, pace: 1, spm: 165 };
}

export function scaled(phases, plan, o) {
  if (plan.steps) return phases.map(([k, s, x]) => [k, (s * 60) / o.spm, { ...x, steps: s }]);
  if (!o.pace || o.pace === 1) return phases;
  return phases.map(([k, s, x]) => [k, half(s * o.pace), x]);
}

const sum = (phases) => phases.reduce((a, p) => a + p[1], 0);

export function compile(t, options = {}) {
  const p = t.plan;
  if (!p) return [];
  const o = { ...defaults(t), ...options };
  const segs = [];
  let level = 0;
  const push = (phase, meta = {}) => {
    const [k, s, x = {}] = phase;
    const to = k === 'in' ? x.to ?? 1 : k === 'out' ? x.to ?? 0 : k === 'free' || k === 'count' || k === 'retention' ? 0 : level;
    segs.push({ word: WORDS[k], cue: '', ...x, ...meta, k, s, from: level, to });
    level = to;
  };
  const cycles = (phases, n, meta) => {
    for (let i = 0; i < n; i++) phases.forEach((ph, j) => push(ph, { ...meta?.(i), start: j === 0 }));
  };

  if (p.type === 'cycle') {
    const ph = scaled(p.phases, p, o);
    const n = o.cycles || Math.max(1, Math.round((o.minutes * 60) / sum(ph)));
    cycles(ph, n, (i) => {
      const m = { breath: i + 1, breaths: n };
      if (p.scan) { const z = p.scan[Math.floor((i / n) * p.scan.length)]; m.cue = z[0]; m.zone = z[1]; }
      return m;
    });
  } else if (p.type === 'stages') {
    p.stages.forEach((st) => {
      const ph = scaled(st.phases, p, o);
      const n = Math.max(1, Math.round((o.minutes * 60 * st.share) / sum(ph)));
      cycles(ph, n, (i) => ({ stage: st.name, breath: i + 1, breaths: n }));
    });
  } else if (p.type === 'rounds') {
    for (let r = 1; r <= o.rounds; r++) {
      const meta = { round: r, rounds: o.rounds };
      p.parts.forEach((part) => {
        if (Array.isArray(part)) push(part, meta);
        else if (part.retention) push(['retention', null, { cue: part.cue }], meta);
        else {
          const n = part.pulse ? o.breaths : part.repeat;
          cycles(part.phases, n, (i) => ({ ...meta, pulse: part.pulse, breath: i + 1, breaths: n }));
        }
      });
    }
    // Resting after the final round only delays the end, unless it is the calm-down of a test.
    if (!p.fixed && segs.at(-1).k === 'free') segs.pop();
  } else if (p.type === 'table') {
    for (let r = 1; r <= o.rounds; r++) {
      const meta = { round: r, rounds: o.rounds };
      push(['free', p.rests[Math.min(r, p.rests.length) - 1] - 8, { cue: 'Breathe normally, no big breaths' }], meta);
      push(['out', 4, { cue: 'Easy breath out' }], meta);
      push(['in', 4, { cue: 'Comfortably full' }], meta);
      push(['hold', o.hold, { cue: 'Relax into it' }], meta);
      push(['out', 3, { word: 'Let go' }], meta);
    }
  } else if (p.type === 'open') {
    let left = o.minutes * 60;
    while (left > 0) { const s = Math.min(p.bell, left); push(['free', s, { word: 'Notice', cue: p.cue }], { bell: true }); left -= s; }
  } else if (p.type === 'count') {
    push(['count', o.minutes * 60, { cue: 'Tap on each breath out' }]);
  }
  return segs;
}

// Open-ended holds have no length, so estimates use a minute for each.
export const lengthOf = (segs, open = 60) => segs.reduce((a, s) => a + (s.s ?? open), 0);
export const hasOpen = (segs) => segs.some((s) => s.s === null);

export const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

export function levelAt(seg, t, clock = t) {
  if (seg.k === 'free' || seg.k === 'count') { // an unhurried natural breath, for the picture only
    const target = 0.22 + 0.18 * Math.sin((clock * 2 * Math.PI) / 5 - Math.PI / 2);
    const mix = ease(t / 2);
    return seg.from * (1 - mix) + target * mix;
  }
  return seg.from + (seg.to - seg.from) * ease(seg.s ? t / seg.s : t / 2);
}

export class Runner {
  constructor(segs, { onSegment = () => {}, onDone = () => {} } = {}) {
    Object.assign(this, { segs, onSegment, onDone, i: 0, t: 0, elapsed: 0, breaths: 0, holds: [], done: segs.length === 0, started: false });
  }
  get seg() { return this.segs[Math.min(this.i, this.segs.length - 1)]; }
  get level() { return levelAt(this.seg, this.t, this.elapsed); }
  get remaining() { return lengthOf(this.segs.slice(this.i), 0) - (this.seg.s === null ? 0 : this.t); }
  get progress() { const all = lengthOf(this.segs); return Math.min(1, 1 - (lengthOf(this.segs.slice(this.i)) - Math.min(this.t, this.seg.s ?? 60)) / all); }

  start() { if (!this.started && !this.done) { this.started = true; this.onSegment(this.seg, null); } }

  tick(dt) {
    if (this.done) return;
    this.start();
    while (dt > 0 && !this.done) {
      const s = this.seg.s;
      const step = s === null ? dt : Math.min(dt, s - this.t);
      this.t += step; this.elapsed += step; dt -= step;
      if (s !== null && this.t >= s - 1e-9) this.next();
    }
  }

  // Ends the current segment. Called by the clock, or by a tap during an open hold.
  next() {
    if (this.done) return;
    const prev = this.seg;
    if (prev.k === 'retention') this.holds.push(Math.round(this.t));
    if (prev.k === 'in' && this.segs[this.i + 1]?.k !== 'in') this.breaths++;
    this.i++; this.t = 0;
    if (this.i >= this.segs.length) { this.done = true; this.onDone(); } else this.onSegment(this.seg, prev);
  }

  // Jump past the rest of this block: the breathing in a round, or the stage.
  skip() {
    if (this.done) return;
    const { round, stage, pulse } = this.seg;
    if (!round && !stage) return;
    const same = (s) => s.round === round && s.stage === stage && s.pulse === pulse;
    let j = this.i;
    while (j < this.segs.length && same(this.segs[j])) j++;
    if (j >= this.segs.length) { this.i = this.segs.length; this.done = true; this.onDone(); return; }
    const prev = this.seg, now = this.level;
    this.i = j; this.t = 0;
    this.segs[j] = { ...this.segs[j], from: now };
    this.onSegment(this.seg, prev);
  }
}

// "4 · 7 · 8" style summary of a plan.
export function pattern(t, o = {}) {
  const p = t.plan; if (!p) return 'With a teacher';
  const opts = { ...defaults(t), ...o };
  const f = (phs) => phs.filter((x) => x[0] !== 'free').map((x) => +x[1].toFixed(1)).join(' · ');
  if (p.steps) return p.phases.map((x) => x[1]).join(' : ') + ' steps';
  if (p.type === 'cycle') return f(scaled(p.phases, p, opts));
  if (p.type === 'stages') return p.stages.length + ' stages';
  if (p.type === 'rounds') return p.fixed ? 'One timed hold' : `${opts.rounds} × ${opts.breaths} breaths`;
  if (p.type === 'table') return `${opts.rounds} × ${opts.hold} s holds`;
  return p.type === 'open' ? 'Unpaced' : 'Count to nine';
}

// Points of the breath curve for one representative stretch, x and y in 0..1.
export function shape(t, o = {}, max = 40) {
  let segs = compile(t, o);
  if (!segs.length) return [];
  const p = t.plan;
  if (p.type === 'cycle') segs = segs.slice(0, p.phases.length);
  else if (p.type === 'stages') segs = p.stages.flatMap((s) => { const a = segs.filter((x) => x.stage === s.name); return a.slice(0, s.phases.length); });
  else if (p.type === 'rounds') { const r = segs.filter((s) => s.round === 1); segs = r.filter((s) => !s.pulse || s.breath > r.filter((q) => q.pulse).at(-1).breath - 6); }
  else if (p.type === 'table') segs = segs.slice(0, 10);
  else return Array.from({ length: max + 1 }, (_, i) => [i / max, 0.3 + 0.18 * Math.sin((i / max) * Math.PI * 6)]);
  const cap = (s) => s.s === null ? 20 : p.type === 'table' ? s.s : Math.min(s.s, 20);
  const total = segs.reduce((a, s) => a + cap(s), 0);
  const pts = []; let x = 0;
  for (const s of segs) {
    const d = cap(s), n = s.from === s.to && s.k !== 'free' ? 1 : 16;
    for (let i = 0; i <= n; i++) pts.push([(x + (d * i) / n) / total, s.k === 'free' ? 0.15 * Math.sin((i / n) * Math.PI) : s.from + (s.to - s.from) * ease(i / n)]);
    x += d;
  }
  return pts;
}
