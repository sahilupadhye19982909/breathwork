// The glowing line: a ball rides the breath, the road ahead scrolls in from the
// right, and a nose or a pair of lips fills up and empties on the figure's chest.
import { figure, SKIES } from './scene.js';

export const INK = { in: '#6fe0ff', out: '#f1e2f7', hold: '#ff4d97', empty: '#ff4d97', retention: '#ff4d97', free: '#b9b3c6', count: '#b9b3c6' };
const GOLD = '#ffd35c', RED = '#ff6f5e', TAU = Math.PI * 2;
const GROUND = { energy: ['#3a1a1e', '#6a3128', '#140709'], focus: ['#1b2540', '#38486e', '#080c17'], awareness: ['#2b1c36', '#5a4468', '#0f0814'], sleep: ['#0b1a22', '#1d3a45', '#03090c'] };
const alpha = (hex, a) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

// Straight-line fullness, so the ball always sits exactly on the drawn line.
export function lineLevel(s, t) {
  if (s.k === 'free' || s.k === 'count') return s.from * (1 - Math.min(1, t / 1.2));
  return s.from + (s.to - s.from) * (s.s ? Math.min(1, t / s.s) : 1);
}

// Seconds of road on screen: fast breathing zooms in, slow breathing zooms out.
export function spanFor(segs) {
  const d = segs.filter((s) => s.s && ['in', 'out'].includes(s.k)).map((s) => s.s).sort((a, b) => a - b);
  const m = d[Math.floor(d.length / 2)] || 5;
  return Math.min(22, Math.max(8, m * (m < 2.2 ? 9 : 4.5)));
}

// Which body part this phase uses, and how it should look.
export function organFor(segs, i) {
  const s = segs[i];
  if (s.k === 'free' || s.k === 'count') return null;
  if (s.via) return { part: s.via === 'nose' ? 'nose' : 'lips', open: s.via === 'mouth', hum: !!s.hum };
  if (s.k === 'in' || s.k === 'out') return { part: 'nose', side: s.side };
  let j = i; while (j > 0 && !['in', 'out'].includes(segs[j].k)) j--;
  return { part: segs[j].via === 'mouth' && segs[j].k === 'out' ? 'lips' : 'nose', held: true };
}

const NOSE = new Path2D('M0-.78C-.17-.78-.2-.6-.21-.44C-.23-.1-.27.12-.35.3C-.53.33-.62.5-.54.64C-.47.76-.31.76-.2.67C-.12.77.12.77.2.67C.31.76.47.76.54.64C.62.5.53.33.35.3C.27.12.23-.1.21-.44C.2-.6.17-.78 0-.78Z');
const NOSTRILS = new Path2D('M-.42.62C-.46.5-.33.46-.27.56M.42.62C.46.5.33.46.27.56');
const LIPS = new Path2D('M-1 0C-.72-.16-.42-.46-.2-.46C-.1-.46-.06-.38 0-.36C.06-.38.1-.46.2-.46C.42-.46.72-.16 1 0C.68.44.34.6 0 .6C-.34.6-.68.44-1 0Z');
const SHUT = new Path2D('M-1 0C-.6.05-.3-.06 0 .02C.3-.06.6.05 1 0');
const OPEN = new Path2D('M-1 0C-.55-.12-.25-.15 0-.1C.25-.15.55-.12 1 0C.55.2.25.25 0 .25C-.25.25-.55.2-1 0Z');

function organ(c, x, y, size, o, seg, level, clock) {
  const nose = o.part === 'nose', path = nose ? NOSE : LIPS, tint = o.held ? RED : seg.k === 'in' ? '#7fb6ff' : o.open || o.hum ? '#ffb865' : '#d9c6f5';
  c.save(); c.translate(x, y); c.scale(size, size); c.lineCap = c.lineJoin = 'round';
  const fill = (from, to, colour, l) => { // liquid with a rippling surface, inside the outline
    c.save(); c.clip(path); c.beginPath(); c.rect(from, -1, to - from, 2); c.clip();
    const top = nose ? 0.76 - l * 1.54 : 0.6 - l * 1.06;
    c.fillStyle = colour; c.beginPath(); c.moveTo(-1.1, 1);
    for (let q = -1.1; q <= 1.11; q += 0.1) c.lineTo(q, l > 0.98 ? -1 : top + 0.025 * Math.sin(q * 9 + clock * 4));
    c.lineTo(1.1, 1); c.fill(); c.restore();
  };
  if (o.held) fill(-1.1, 1.1, alpha(RED, 0.72), 1);
  else if (o.side) { const L = o.side === 'L'; fill(L ? -1.1 : 0, L ? 0 : 1.1, alpha(tint, 0.8), level); fill(L ? 0 : -1.1, L ? 1.1 : 0, alpha(RED, 0.3), 1); } else fill(-1.1, 1.1, alpha(tint, 0.78), level);
  for (const [w, a] of [[0.15, 0.13], [0.075, 0.25], [0.03, 1]]) {
    c.lineWidth = w; c.strokeStyle = alpha(o.held ? '#ffc1b4' : '#fff4fb', a); c.stroke(path);
    if (nose) c.stroke(NOSTRILS); else c.stroke(o.open && !o.held ? OPEN : SHUT);
  }
  if (nose) { c.lineWidth = 0.02; c.setLineDash([0.05, 0.05]); c.strokeStyle = '#ffffff99'; c.beginPath(); c.moveTo(0, -0.7); c.lineTo(0, 0.68); c.stroke(); c.setLineDash([]); }
  if (o.side) { // a cross on the nostril to close
    const X = o.side === 'L' ? 0.83 : -0.83; c.lineWidth = 0.055; c.strokeStyle = RED; c.beginPath(); c.moveTo(X - 0.1, 0.42); c.lineTo(X + 0.1, 0.62); c.moveTo(X + 0.1, 0.42); c.lineTo(X - 0.1, 0.62); c.stroke();
  }
  const flowing = !o.held && !o.hum && (seg.k === 'in' || seg.k === 'out');
  if (flowing) { // little arrows showing which way the air goes
    const out = seg.k === 'out', at = nose ? (o.side ? [o.side === 'L' ? -0.38 : 0.38] : [-0.38, 0.38]) : [0], q = (clock * 0.9) % 1, y0 = nose ? 0.84 : 0.72;
    c.strokeStyle = c.fillStyle = GOLD; c.lineWidth = 0.045;
    for (const ax of at) { const s = out ? q : 1 - q, yy = y0 + 0.08 + s * 0.22; c.globalAlpha = Math.sin(q * Math.PI); c.beginPath(); c.moveTo(ax, yy); c.lineTo(ax, yy + 0.16); c.stroke(); const d = out ? 1 : -1, ty = out ? yy + 0.24 : yy - 0.08; c.beginPath(); c.moveTo(ax, ty); c.lineTo(ax - 0.08, ty - 0.12 * d); c.lineTo(ax + 0.08, ty - 0.12 * d); c.fill(); }
    if (!nose) { c.globalAlpha = 0.9; c.lineWidth = 0.03; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 0.12, 0.1); c.quadraticCurveTo(d * 0.3, 0.25, d * 0.42, 0.52); c.stroke(); } }
    c.globalAlpha = 1;
  }
  if (o.hum) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(clock * 7 - i)); c.strokeStyle = GOLD; c.lineWidth = 0.05; c.beginPath(); c.arc(d * 0.9, 0.05, 0.28 + i * 0.17, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.6 : Math.PI + 0.6); c.stroke(); }
  c.restore();
}

export function drawFlow(c, w, h, { goal, run, seg, clock, span, path, organBox, bar, bursts, still, body }) {
  const [top, mid, low] = GROUND[goal], run0 = seg ? lineLevel(seg, run.t) : 0, lung = seg?.k === 'free' || seg?.k === 'count' ? 0.3 + 0.2 * Math.sin((clock * TAU) / 5) : run0;
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.45, mid); g.addColorStop(1, low);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const size = Math.min(h * 0.56, w * 1.15), base = h * 1.0, cx = w / 2;
  c.fillStyle = alpha(SKIES[goal].sun, 0.05); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(cx, base - size * 0.78, size * (0.2 + i * 0.09 + (still ? 0.05 : 0.1 * lung)), 0, TAU); c.fill(); }
  figure(c, cx, base - size * 0.02, size, { near: low, sun: SKIES[goal].sun }, lung, body ? seg?.zone : null);

  // timeline of this round, or of the whole session
  if (bar && seg) {
    const from = seg.round ? run.segs.findIndex((s) => s.round === seg.round) : 0, list = seg.round ? run.segs.filter((s) => s.round === seg.round) : run.segs;
    const len = (s) => s.s ?? Math.max(45, s === seg ? run.t : 0), total = list.reduce((a, s) => a + len(s), 0), fine = bar.w / list.length >= 2.4;
    c.save(); c.beginPath(); c.roundRect(bar.x, bar.y, bar.w, bar.h, bar.h / 2); c.clip();
    let x = bar.x;
    list.forEach((s, j) => {
      const ww = (len(s) / total) * bar.w, i = from + j, done = i < run.i ? 1 : i === run.i ? run.t / len(s) : 0, col = fine ? INK[s.k] : INK.in;
      c.fillStyle = alpha(col, 0.32); c.fillRect(x, bar.y, ww + 0.3, bar.h); if (done) { c.fillStyle = col; c.fillRect(x, bar.y, ww * done + 0.3, bar.h); } x += ww;
    });
    c.restore();
  }

  // the road
  if (seg && seg.k !== 'count' && path.h > 30) {
    const now = w * 0.34, px = (w - 0) / span, X = (q) => now + q * px, Y = (l) => path.y + path.h - 22 - l * (path.h - 54);
    let i = run.i, q = -run.t; while (i > 0 && X(q) > -20) { i--; q -= run.segs[i].s ?? run.holds.at(-1) ?? 45; }
    const past = [], next = [];
    for (; i < run.segs.length && X(q) < w + 40; i++) {
      const s = run.segs[i], d = s.s ?? (i < run.i ? run.holds.at(-1) ?? 45 : Math.max(45, run.t + span)), rest = s.k === 'free';
      const pts = rest ? [[q, s.from], [q + Math.min(1.2, d), 0], [q + d, 0]] : [[q, s.from], [q + d, s.to]];
      for (let k = 1; k < pts.length; k++) {
        const [a, la] = pts[k - 1], [b, lb] = pts[k], cut = Math.min(b, Math.max(a, 0)), lc = la + (lb - la) * ((cut - a) / (b - a || 1));
        if (cut > a) past.push([a, la, cut, lc, s]); if (b > cut) next.push([cut, lc, b, lb, s]);
      }
      q += d;
    }
    c.lineCap = c.lineJoin = 'round';
    const draw = (l, layers) => { for (const [width, a] of layers) { c.lineWidth = width; for (const [x0, y0, x1, y1, s] of l) { c.strokeStyle = alpha(INK[s.k], a); c.beginPath(); c.moveTo(X(x0), Y(y0)); c.lineTo(X(x1), Y(y1)); c.stroke(); } } };
    if (seg.k === 'hold') { c.fillStyle = alpha('#ffb865', 0.13); c.fillRect(X(-run.t), Y(run0), run.t * px, Y(0) - Y(run0) + 12); }
    c.fillStyle = '#ffffff24'; c.fillRect(now - 0.5, path.y, 1, path.h);
    draw(next, [[13, 0.1], [7, 0.62]]); draw(past, [[20, 0.1], [13, 0.2], [7, 1]]);
    // gold rings at the last turning points
    if (!still) for (const b of bursts) {
      const age = run.elapsed - b.at; if (age > 0.9) continue;
      const r = 8 + 42 * Math.sqrt(age / 0.9), bx = X(-age), by = Y(b.level);
      c.strokeStyle = c.fillStyle = alpha(GOLD, 1 - age / 0.9); c.lineWidth = 2; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.stroke();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + age; c.beginPath(); c.arc(bx + r * Math.cos(a), by + r * Math.sin(a), 2.4, 0, TAU); c.fill(); }
    }
    // the ball
    const col = INK[seg.k], by = Y(run0);
    for (const [r, a] of [[24, 0.16], [17, 0.3], [11, 1]]) { c.fillStyle = alpha(col, a); c.beginPath(); c.arc(now, by, r, 0, TAU); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(now, by, 4, 0, TAU); c.fill();
    // names at the next peak and the next trough
    c.font = '680 14px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [k, text] of [['in', 'inhale'], ['out', 'exhale']]) {
      let j = run.i, e = -run.t; while (j < run.segs.length && !(run.segs[j].k === k && run.segs[j + 1]?.k !== k)) { if (run.segs[j].s === null) { j = 1e9; break; } e += run.segs[j].s; j++; }
      const s = run.segs[j]; if (!s) continue; const at = X(e + s.s); if (at > w + 20) continue;
      c.fillStyle = seg.k === k ? GOLD : '#ffffffd0'; c.fillText(text, Math.min(w - 30, Math.max(34, at)), Y(s.to) + (k === 'in' ? -19 : 20));
    }
  }

  if (seg && !body && organBox.h > 50) { const o = organFor(run.segs, run.i); if (o) { const s = Math.min(organBox.h * (o.part === 'nose' ? 0.45 : 0.5), 74); organ(c, cx, organBox.y + organBox.h * (o.part === 'nose' ? 0.44 : 0.42), s, o, seg, run0, clock); } }
}
