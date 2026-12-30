// The picture: a sun (or moon) over water that rises as you breathe in and sets
// as you breathe out. Each goal is a time of day; some practices add a guide on top.
import { ease, levelAt } from './engine.js';

// [breathed out, breathed in] pairs are blended by how full the lungs are.
export const SKIES = {
  energy: { top: ['#c23322', '#dd5029'], low: ['#ff9250', '#ffd06a'], sun: '#fff1bd', ink: '#7a1c14', far: '#b63a32', mid: '#8c2630', sea: '#d4502f', near: '#4a0f1b' },
  focus: { top: ['#125a99', '#1c78bb'], low: ['#79c1e4', '#d6f1f4'], sun: '#fffbe3', ink: '#0d3f6b', far: '#4a93bb', mid: '#2a6d9b', sea: '#2f86bd', near: '#0a2c4c' },
  awareness: { top: ['#6d2a50', '#ad4568'], low: ['#e58a78', '#ffcda6'], sun: '#ffeedd', ink: '#6d2a50', far: '#a04c6b', mid: '#743050', sea: '#b45a72', near: '#33122b' },
  sleep: { top: ['#05121a', '#0c2b38'], low: ['#103845', '#2b6771'], sun: '#eef0dc', ink: '#12333f', far: '#123b48', mid: '#0c2a35', sea: '#0f3642', near: '#040d12' },
};

// Older Android web views lack roundRect. Square corners are fine there.
if (globalThis.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = ([a, b], t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
const fade = (h, a) => `rgba(${rgb(h).join()},${a})`;
const lerp = (a, b, t) => a + (b - a) * t;
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill(); };

function ridge(c, w, h, y, peaks, colour) {
  c.fillStyle = colour; c.beginPath(); c.moveTo(0, y); c.lineTo(0, y - peaks[0] * h);
  const n = peaks.length - 1;
  for (let i = 1; i <= n; i++) { const x0 = ((i - 1) / n) * w, x1 = (i / n) * w, m = (x0 + x1) / 2; c.bezierCurveTo(m, y - peaks[i - 1] * h, m, y - peaks[i] * h, x1, y - peaks[i] * h); }
  c.lineTo(w, y); c.fill();
}

function cloud(c, x, y, s) {
  c.beginPath(); c.arc(x - s * 0.55, y, s * 0.26, Math.PI, 0); c.arc(x - s * 0.1, y - s * 0.08, s * 0.38, Math.PI * 1.02, Math.PI * 1.95); c.arc(x + s * 0.42, y, s * 0.28, Math.PI * 1.2, 0);
  c.closePath(); c.fill();
}

// A seated figure. (x, y) is the ground between the knees and s is its height.
export function figure(c, x, y, s, pal, level = 0.5, zone = null) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = c.strokeStyle = pal.near; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-0.6, -0.05); c.bezierCurveTo(-0.58, -0.17, -0.36, -0.2, -0.15, -0.22); c.lineTo(0.15, -0.22); c.bezierCurveTo(0.36, -0.2, 0.58, -0.17, 0.6, -0.05); c.bezierCurveTo(0.6, 0.03, 0.3, 0.035, 0, 0.035); c.bezierCurveTo(-0.3, 0.035, -0.6, 0.03, -0.6, -0.05); c.fill();
  const g = 1 + 0.09 * level;
  c.beginPath(); c.moveTo(-0.155, -0.1);
  c.bezierCurveTo(-0.15, -0.26, -0.115 * g, -0.36, -0.15 * g, -0.5); c.bezierCurveTo(-0.2 * g, -0.62, -0.19 * g, -0.7, -0.05, -0.745); c.lineTo(0.05, -0.745);
  c.bezierCurveTo(0.19 * g, -0.7, 0.2 * g, -0.62, 0.15 * g, -0.5); c.bezierCurveTo(0.115 * g, -0.36, 0.15, -0.26, 0.155, -0.1); c.fill();
  c.lineWidth = 0.075;
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 0.165 * g, -0.655); c.bezierCurveTo(d * 0.25, -0.55, d * 0.27, -0.42, d * 0.3, -0.36); c.lineTo(d * 0.45, -0.175); c.stroke(); }
  c.fillRect(-0.04, -0.82, 0.08, 0.12);
  c.beginPath(); c.ellipse(0, -0.89, 0.083, 0.108, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(0, -1.005, 0.04, 0.035, 0, 0, 7); c.fill();
  if (zone) {
    const on = (z) => zone === z || zone === 'all';
    c.fillStyle = c.strokeStyle = fade(pal.sun, 0.35 + 0.6 * level);
    const spot = (px, py, rx, ry) => { c.beginPath(); c.ellipse(px, py, rx * (0.75 + 0.3 * level), ry * (0.75 + 0.3 * level), 0, 0, 7); c.fill(); };
    if (on('belly')) spot(0, -0.27, 0.095, 0.085);
    if (on('ribs')) spot(0, -0.44, 0.11, 0.075);
    if (on('chest')) spot(0, -0.6, 0.135, 0.07);
    if (on('head')) spot(0, -0.89, 0.062, 0.085);
    if (on('legs')) { spot(-0.36, -0.08, 0.17, 0.05); spot(0.36, -0.08, 0.17, 0.05); }
    if (on('arms')) { c.lineWidth = 0.035; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 0.29, -0.38); c.lineTo(d * 0.44, -0.19); c.stroke(); } }
  }
  c.restore();
}

// Where a point sits on a regular polygon outline. Corner 0 is bottom-left, moving up first.
function onShape(n, side, t, cx, cy, r) {
  const v = n === 4 ? [[-1, 1], [-1, -1], [1, -1], [1, 1]] : Array.from({ length: n }, (_, i) => { const a = Math.PI * (0.5 + 1 / n + (2 * i) / n); return [1.25 * Math.cos(a), 1.25 * Math.sin(a) + 0.1]; });
  const a = v[side % n], b = v[(side + 1) % n];
  return [cx + r * lerp(a[0], b[0], t), cy + r * lerp(a[1], b[1], t)];
}

export function drawScene(c, w, h, s) {
  const { goal = 'focus', visual, seg, t = 0, clock = 0, still = false, sides = 4, person = false } = s;
  const pal = SKIES[goal];
  const real = Math.min(1, Math.max(0, s.level));
  const level = still ? 0.6 : real;
  const time = still ? 0 : clock;
  const cx = w / 2, hz = h * 0.56, shore = h * 0.68;
  const fixed = ['box', 'beads', 'steps'].includes(visual);
  const base = Math.min(w * 0.19, h * 0.125);
  const r = base * (fixed ? 0.62 + 0.3 * level : 0.78 + 0.3 * level);
  const high = h * 0.29, cy = fixed ? high : lerp(hz - r * 0.3, high, level);

  // sky
  const g = c.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, mix(pal.top, level)); g.addColorStop(1, mix(pal.low, level));
  c.fillStyle = g; c.fillRect(0, 0, w, hz + 1);

  if (goal === 'sleep') for (let i = 0; i < 60; i++) {
    const x = ((i * 0.6180339) % 1) * w, y = ((i * 0.7548776) % 1) * hz * 0.85;
    c.fillStyle = fade(pal.sun, 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.7 + i * 2))); disc(c, x, y, i % 7 ? 0.9 : 1.7);
  }
  if (goal === 'energy') {
    c.fillStyle = fade(pal.sun, 0.05 + 0.1 * level);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + time * 0.02; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, w + h, a, a + 0.19); c.fill(); }
  }
  // glow, sun, and the ring that fills over each phase
  for (let i = 3; i > 0; i--) { c.fillStyle = fade(pal.sun, 0.09); disc(c, cx, cy, r * (1 + i * (0.16 + 0.24 * level))); }
  if (visual === 'hum' && seg?.hum && !still) {
    c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const q = (time * 0.35 + i / 6) % 1, R = r + q * w * 0.5; c.strokeStyle = fade(pal.sun, 0.75 * (1 - q)); c.beginPath();
      for (let a = 0; a <= 120; a++) { const th = (a / 120) * Math.PI * 2, rr = R + Math.sin(th * 24 + time * 14) * 3.5 * (1 - q); c.lineTo(cx + rr * Math.cos(th), cy + rr * Math.sin(th)); }
      c.stroke();
    }
  }
  c.fillStyle = pal.sun; disc(c, cx, cy, r);
  if (goal === 'sleep') { c.fillStyle = 'rgba(18,51,63,.09)'; disc(c, cx - r * 0.35, cy - r * 0.42, r * 0.2); disc(c, cx + r * 0.52, cy + r * 0.28, r * 0.15); disc(c, cx + r * 0.3, cy - r * 0.6, r * 0.1); }

  if (goal === 'focus' && visual !== 'nostrils') { c.fillStyle = 'rgba(255,255,255,.62)'; for (const [x, y, q, v] of [[0.12, 0.2, 0.2, 5], [0.86, 0.13, 0.26, 3.2], [0.66, 0.43, 0.15, 7]]) cloud(c, ((x * w + time * v + w * 0.3) % (w * 1.6)) - w * 0.3, y * h, Math.min(q * w, 190)); }
  if (goal === 'awareness') {
    c.strokeStyle = pal.near; c.lineWidth = 1.8; c.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const x = ((0.62 + i * 0.055 + time * 0.004) % 1.1) * w, y = h * (0.15 + 0.022 * Math.abs(i - 2)), f = 4 + 2 * Math.sin(time * 3 + i); c.beginPath(); c.moveTo(x - 8, y - f); c.quadraticCurveTo(x - 3, y - f - 1, x, y); c.quadraticCurveTo(x + 3, y - f - 1, x + 8, y - f); c.stroke(); }
  }

  // hills, water, reflection, shore
  ridge(c, w, h, hz + 1, [0.09, 0.13, 0.05, 0.03, 0.06, 0.02, 0.05, 0.12, 0.08], pal.far);
  ridge(c, w, h, hz + 1, [0.055, 0.03, 0.045, 0.012, 0.004, 0.006, 0.02, 0.05, 0.075], pal.mid);
  const sea = c.createLinearGradient(0, hz, 0, shore + h * 0.05); sea.addColorStop(0, pal.sea); sea.addColorStop(1, pal.mid);
  c.fillStyle = sea; c.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 10; i++) {
    const y = hz + 5 + i * (shore - hz) * 0.105, ww = r * (1.5 - i * 0.1) * (0.8 + 0.3 * Math.sin(time * 1.1 + i * 1.9));
    c.fillStyle = fade(pal.sun, 0.62 - i * 0.045); c.beginPath(); c.roundRect(cx - ww + Math.sin(time * 0.8 + i) * 5, y, ww * 2, Math.max(2, h * 0.0052), 4); c.fill();
  }
  c.fillStyle = pal.near; c.beginPath(); c.moveTo(0, h); c.lineTo(0, shore - h * 0.012); c.bezierCurveTo(w * 0.22, shore - h * 0.035, w * 0.34, shore + h * 0.022, w * 0.52, shore + h * 0.014); c.bezierCurveTo(w * 0.72, shore + h * 0.006, w * 0.82, shore - h * 0.03, w, shore - h * 0.022); c.lineTo(w, h); c.fill();
  c.strokeStyle = pal.near; c.lineCap = 'round';
  for (let i = 0; i < 16; i++) { // reeds at both edges
    const left = i % 2, x = left ? (i / 16) * w * 0.17 : w - (i / 16) * w * 0.17, H = h * (0.035 + 0.05 * ((i * 0.618) % 1)), sway = Math.sin(time * 0.9 + i) * 4 + (left ? 5 : -5);
    c.lineWidth = 2; c.beginPath(); c.moveTo(x, shore); c.quadraticCurveTo(x, shore - H * 0.6, x + sway, shore - H); c.stroke();
    if (i % 3 === 0) { c.lineWidth = 5; c.beginPath(); c.moveTo(x + sway, shore - H); c.lineTo(x + sway * 1.15, shore - H * 1.22); c.stroke(); }
  }
  if (person || visual === 'body') figure(c, cx, shore + h * 0.026, visual === 'body' && !person ? Math.min(h * 0.3, w * 0.62) : Math.min(h * 0.27, w * 0.6), pal, real, seg?.zone);

  if (!seg) return { cx, cy, r, pal };

  // guides
  if (visual === 'box') {
    const R = Math.min(w * 0.31, h * 0.175), side = s.side ?? 0;
    c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = fade(pal.sun, 0.35); c.beginPath();
    for (let i = 0; i < sides; i++) c.lineTo(...onShape(sides, i, 0, cx, cy, R)); c.closePath(); c.stroke();
    c.strokeStyle = pal.sun; c.beginPath(); c.moveTo(...onShape(sides, 0, 0, cx, cy, R)); for (let i = 1; i <= side; i++) c.lineTo(...onShape(sides, i, 0, cx, cy, R));
    const p = onShape(sides, side, Math.min(1, t / seg.s), cx, cy, R); c.lineTo(...p); c.stroke();
    c.fillStyle = pal.sun; disc(c, ...p, 11); c.fillStyle = pal.ink; disc(c, ...p, 4.5);
  } else if (visual === 'beads' || visual === 'steps') {
    const step = visual === 'steps', n = step ? 5 : seg.pulse ? seg.breaths : 0, R = base * 1.55;
    const now = step ? s.step : seg.breath;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2, lit = i < now, cur = i === now - 1;
      c.fillStyle = fade(pal.sun, lit ? 1 : 0.32); disc(c, cx + R * Math.cos(a), cy + R * Math.sin(a), Math.min(step ? 12 : 7, (R * 2.4) / n) * (cur ? 1.5 : 1));
    }
    if (!n) ring();
  } else if (visual === 'nostrils') {
    const flow = seg.k === 'in' ? 1 : seg.k === 'out' ? -1 : 0;
    for (const side of ['L', 'R']) {
      const d = side === 'L' ? -1 : 1, on = seg.side === side;
      const P = [[cx + d * w * 0.045, h * 0.66], [cx + d * w * 0.09, h * 0.5], [cx + d * w * 0.4, h * 0.52], [cx + d * Math.min(w * 0.35, h * 0.3), h * 0.2]];
      const at = (q) => [0, 1].map((k) => (1 - q) ** 3 * P[0][k] + 3 * (1 - q) ** 2 * q * P[1][k] + 3 * (1 - q) * q * q * P[2][k] + q ** 3 * P[3][k]);
      c.lineCap = 'round'; c.lineWidth = on ? 24 : 14; c.strokeStyle = fade(pal.sun, on ? 0.38 : 0.16);
      c.beginPath(); c.moveTo(...P[0]); c.bezierCurveTo(...P[1], ...P[2], ...P[3]); c.stroke();
      if (on && flow) { c.fillStyle = pal.sun; for (let i = 0; i < 9; i++) { let q = (time * 0.32 + i / 9) % 1; if (flow > 0) q = 1 - q; const p = at(q); disc(c, p[0] + Math.sin(i * 5) * 5, p[1], 4 + 2 * Math.sin(i * 3)); } }
      c.fillStyle = on ? '#fff' : fade('#ffffff', 0.62); c.font = `${on ? 700 : 500} 15px Archivo, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillText(side === 'L' ? 'Left' : 'Right', P[3][0], P[3][1] - 22);
    }
    ring();
  } else ring();

  function ring() {
    c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = pal.sun; c.beginPath();
    const q = seg.s === null ? (t % 60) / 60 : seg.k === 'free' || seg.s < 1.5 ? 0 : t / seg.s;
    if (q > 0.004) { c.arc(cx, cy, r + 10, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2); c.stroke(); }
  }

  if (s.label && !(visual === 'body')) {
    c.fillStyle = pal.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 ${Math.round(r * (s.label.length > 3 ? 0.58 : 0.86))}px Archivo, sans-serif`; c.fillText(s.label, cx, cy + r * 0.05);
  }
  return { cx, cy, r, pal };
}

// The road ahead: a few seconds behind you, the next stretch in front.
export function drawPath(c, box, runner, colour) {
  const { x, y, w, h } = box, back = 3, span = 15, X = (q) => x + ((q + back) / span) * w, Y = (l) => y + h - 5 - l * (h - 10);
  const pts = []; let i = runner.i, q = -runner.t;
  while (i > 0 && q > -back) { i--; q -= runner.segs[i].s ?? 60; }
  for (; i < runner.segs.length && q < span - back; i++) {
    const s = runner.segs[i], d = s.s ?? Math.max(20, runner.t + 20), n = s.from === s.to ? 1 : 10;
    for (let k = 0; k <= n; k++) pts.push([q + (d * k) / n, s.k === 'free' ? s.from * (1 - ease(k / 3)) : lerp(s.from, s.to, ease(k / n))]);
    q += d;
  }
  c.save(); c.beginPath(); c.rect(x, y - 8, w, h + 16); c.clip();
  c.lineWidth = 3; c.lineJoin = c.lineCap = 'round';
  const line = (style) => { c.strokeStyle = style; c.beginPath(); pts.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); };
  line(fade(colour, 0.38));
  c.save(); c.beginPath(); c.rect(x, y - 8, X(0) - x, h + 16); c.clip(); line(colour); c.restore();
  const s = runner.seg, l = s.k === 'free' || s.k === 'count' ? s.from * (1 - ease(runner.t / Math.max(1, (s.s ?? 60) * 0.3))) : levelAt(s, runner.t);
  c.fillStyle = colour; disc(c, X(0), Y(l), 7);
  c.restore();
}

// Match the canvas to its box. Returns a context scaled to CSS pixels.
export function fit(canvas) {
  const d = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
  return { c, w, h };
}
