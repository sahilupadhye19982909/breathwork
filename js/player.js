import { compile, Runner, hasOpen } from './engine.js';
import { drawScene, drawPath, fit, SKIES } from './scene.js';
import { drawFlow, spanFor, INK } from './flow.js';
import * as sound from './audio.js';
import { db, save, guarded, streak, day, daysAgo } from './store.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let S = null; // the running session

export const running = () => !!S;

export async function play(t, opts, done) {
  if (S || (t.locked && !db.off.includes(t.id))) return;
  if (t.intense && guarded(t) && !db.ack) {
    const d = $('safety'); d.returnValue = ''; d.showModal();
    await new Promise((r) => d.addEventListener('close', r, { once: true }));
    if (d.returnValue !== 'yes') return;
    db.ack = true; save();
  }
  sound.unlock(); sound.configure(db.settings); sound.begin();
  sound.mute(false); $('s-mute').setAttribute('aria-pressed', false);
  const segs = compile(t, opts);
  S = { t, opts, done, prep: 5, paused: false, last: performance.now(), clock: 0, touched: -99, step: 0, count: 0, score: { right: 0, total: 0 }, open: hasOpen(segs), span: spanFor(segs), bursts: [], back: document.activeElement };
  S.run = new Runner(segs, { onSegment: segment, onDone: finish });
  $('session').hidden = false; $('shell').inert = true;
  $('s-name').textContent = t.name; $('s-where').textContent = ''; $('s-left').textContent = '';
  $('s-panel').hidden = true; $('s-body').hidden = false; $('s-dim').style.opacity = 0;
  $('s-text').textContent = 'Get comfortable'; $('s-num').textContent = ''; $('s-word').style.fontStretch = '100%';
  $('s-cue').textContent = t.intense && guarded(t) ? 'Sit or lie down. Never in or near water.' : 'Loosen your jaw and shoulders';
  $('s-skip').hidden = !['rounds', 'table', 'stages'].includes(t.plan.type);
  upNext(); tapArea(null); applyView();
  $('s-pause').focus({ preventScroll: true });
  lock(); S.raf = requestAnimationFrame(frame);
}

// 'line' is the glowing path, 'scene' is the sun over water.
export function applyView() { $('session').classList.toggle('flow', db.settings.view === 'line'); if (S) { if (S.prep <= 0) label(S.run.seg); if (!S.paused) $('s-word').style.fontStretch = '110%'; } }
const SHORT = { 'Breathe in': 'Inhale', 'Breathe out': 'Exhale' };
function label(seg) {
  const base = db.settings.view === 'line' ? SHORT[seg.word] || seg.word : seg.word, word = seg.side ? `${base} ${seg.side === 'L' ? 'left' : 'right'}` : base;
  if ($('s-text').textContent !== word) $('s-text').textContent = word;
  $('s-word').dataset.k = seg.k;
}
function upNext() { // the next four phases, with their lengths
  const { run } = S, kind = { in: 'In', out: 'Out', hold: 'Hold', empty: 'Hold', free: 'Rest', count: 'Count' };
  $('s-next').replaceChildren(...run.segs.slice(run.i, run.i + 4).map((s) => { const el = document.createElement('span'); el.style.setProperty('--c', INK[s.k]); el.textContent = s.k === 'retention' ? 'Hold, tap' : `${+s.s.toFixed(1)}s ${kind[s.k]}`; return el; }));
}

async function lock() { if (window.BreathworkNative) { window.BreathworkNative.keepAwake(true); return; } try { const l = await navigator.wakeLock?.request('screen'); if (S) S.wake = l; else l?.release(); } catch { /* the screen may sleep */ } }
const buzz = (p) => { if (db.settings.haptics) try { if (window.BreathworkNative) { window.BreathworkNative.vibrate([].concat(p).join()); return; } navigator.vibrate?.(p); } catch { /* not supported */ } };

function segment(seg, prev) {
  sound.cue(seg, prev);
  if (!seg.pulse) buzz({ in: 45, out: [18, 50, 18], retention: [60, 60, 60] }[seg.k] || 15);
  label(seg); upNext();
  if (prev) S.bursts = [...S.bursts.slice(-3), { at: S.run.elapsed, level: seg.from }];
  $('s-cue').textContent = seg.cue || '';
  $('s-where').textContent = seg.stage ? seg.stage : seg.round ? `Round ${seg.round} of ${seg.rounds}` : seg.breaths ? `Breath ${seg.breath} of ${seg.breaths}` : '';
  if (seg.k !== prev?.k) tapArea(seg.k);
  S.step = 0;
}

function tapArea(k) {
  const box = $('s-tap'); box.hidden = !['retention', 'count'].includes(k); box.replaceChildren();
  const add = (text, fn, big) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (big) b.className = 'big'; b.onclick = fn; box.append(b); return b; };
  if (k === 'retention') add('I need to breathe', release, true).focus({ preventScroll: true });
  if (k === 'count') {
    const mark = (ok, text) => { S.score.total++; if (ok) S.score.right++; S.count = 0; $('s-cue').textContent = text; if (ok) sound.bell(396); };
    add('Lost it', () => mark(false, 'Good noticing. Start again from one'));
    add('Breath', () => { S.count++; buzz(12); $('s-cue').textContent = 'Keep counting in your head'; }, true);
    add('Nine', () => mark(S.count === 8, S.count === 8 ? 'Spot on. Start again from one' : `That was breath ${S.count + 1}. Start again from one`));
  }
}

function release() { if (S && !S.paused && S.run.seg.k === 'retention' && S.run.t > 2) S.run.next(); }

function frame(now) {
  if (!S) return;
  S.raf = requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - S.last) / 1000); S.last = now;
  if (S.over) return;
  const { run, t } = S;
  if (!S.paused) {
    S.clock += dt;
    if (S.prep > 0) { S.prep -= dt; if (S.prep <= 0) run.start(); } else run.tick(dt);
    if (S.over) return;
  }
  const prep = S.prep > 0, seg = prep ? null : run.seg, level = prep ? 0 : run.level;
  if (seg?.steps) {
    const n = Math.min(seg.steps, Math.floor(run.t / (seg.s / seg.steps)) + 1) + (seg.k === 'out' ? run.segs[0].steps : 0);
    if (n !== S.step) { S.step = n; sound.tick(n === 1 || n === run.segs[0].steps + 1); }
  }
  let num = '';
  if (prep) num = String(Math.ceil(S.prep));
  else if (seg.k === 'retention') num = clock(run.t);
  else if (seg.pulse) num = String(seg.breath);
  else if (seg.steps) num = String(seg.k === 'out' ? S.step - run.segs[0].steps : S.step);
  else if (!seg.bell && seg.k !== 'count') num = String(Math.max(1, Math.ceil(seg.s - run.t - 0.02)));

  const { c, w, h } = fit($('stage')), pal = SKIES[t.sky || t.goals[0]];
  const phases = t.plan.type === 'cycle' ? t.plan.phases.length : 4, stagePhases = t.plan.stages ? 4 : phases;
  if (db.settings.view !== 'line') drawScene(c, w, h, { goal: t.sky || t.goals[0], visual: t.visual, seg: prep ? (t.visual === 'nostrils' ? { k: 'hold', s: 5 } : null) : seg, t: run.t, level, clock: S.clock, still: still.matches, label: num, sides: Math.max(3, stagePhases), side: run.i % phases, step: S.step });
  const box = (id) => { const b = $(id).getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }, line = db.settings.view === 'line';
  if (line) {
    drawFlow(c, w, h, { goal: t.sky || t.goals[0], run, seg: seg || run.seg, clock: S.clock, span: S.span, path: box('s-path'), organBox: box('s-organ'), bar: box('s-bar'), bursts: S.bursts, still: still.matches, body: t.visual === 'body' });
    if ($('s-num').textContent !== num) $('s-num').textContent = num;
    if (!prep) $('s-left').textContent = S.open ? clock(run.elapsed) : `${clock(Math.ceil(run.remaining))} left`;
  } else if (!prep) {
    const b = $('s-path').getBoundingClientRect(); if (b.height > 20 && seg.k !== 'count') drawPath(c, { x: b.left, y: b.top, w: b.width, h: b.height }, run, pal.sun);
    const shown = t.visual === 'body' ? num : ''; if ($('s-num').textContent !== shown) $('s-num').textContent = shown;
    if (!still.matches) $('s-word').style.fontStretch = `${Math.round(68 + 57 * level)}%`;
    $('s-left').textContent = S.open ? clock(run.elapsed) : `${clock(Math.ceil(run.remaining))} left`;
  }
  const dim = t.dim && !prep && S.clock - S.touched > 6 ? Math.min(0.9, run.progress * 1.15) : 0;
  const cur = +$('s-dim').style.opacity || 0; $('s-dim').style.opacity = (cur + (dim - cur) * Math.min(1, dt * 2)).toFixed(3);
  if (!S.paused) sound.follow(level, seg, dim);
}

const took = (s) => (s < 60 ? `${Math.round(s)} ${Math.round(s) === 1 ? 'second' : 'seconds'}` : `${clock(s)} minutes`);
export function pause() {
  if (!S || S.over || S.paused) return;
  S.paused = true; sound.hush();
  panel(`<div><h2>Paused</h2><p>${S.prep > 0 ? 'Start when you are ready.' : `${took(S.run.elapsed)} so far`}</p></div><div class="actions"><button type="button" class="big" data-a="resume">Resume</button>${S.run.elapsed >= 5 ? '<button type="button" data-a="save">Finish and save</button>' : ''}<button type="button" data-a="drop">Discard</button></div>`);
}
function resume() { if (!S?.paused) return; S.paused = false; S.last = performance.now(); $('s-panel').hidden = true; $('s-body').hidden = false; sound.unlock(); lock(); $('s-pause').focus({ preventScroll: true }); }

// Used while the sound settings are open on top of a session.
export function freeze(on) { if (!S || S.over) return; S.paused = on; S.last = performance.now(); if (on) sound.hush(); else sound.unlock(); }

function panel(html) {
  const p = $('s-panel'); p.innerHTML = `<div>${html}</div>`; p.hidden = false; $('s-body').hidden = true; $('s-dim').style.opacity = 0;
  p.onclick = (e) => { const a = e.target.dataset?.a; if (a === 'resume') resume(); else if (a === 'save') finish(); else if (a === 'again') { const { t, opts, done } = S; close(); play(t, opts, done); } else if (a) close(); };
  p.querySelector('.big').focus({ preventScroll: true });
}

const BOLT = [[10, 'Your breathing is quite sensitive to CO₂ right now. Gentle, slow nasal breathing is the place to start.'], [20, 'A common starting point. Slow nasal breathing during the day tends to move this up.'], [40, 'Good tolerance. Keep easy training nasal to hold on to it.'], [Infinity, 'Very comfortable with CO₂. Re-test now and then.']];

function finish() {
  if (!S || S.over) return;
  S.over = true; sound.hush(); sound.finish(); $('s-dim').style.opacity = 0; buzz([40, 80, 40]);
  const { run, t } = S, entry = { id: t.id, name: t.name, at: Date.now(), s: Math.round(run.elapsed), breaths: run.breaths };
  if (run.holds.length) entry.holds = run.holds;
  if (S.score.total) entry.score = S.score;
  db.log.push(entry); save();
  const max = Math.max(...run.holds, 1), test = t.id === 'control-pause';
  let extra = '';
  if (test && run.holds.length) extra = `<p><b style="font-size:44px">${run.holds[0]} seconds</b></p><p>${BOLT.find((b) => run.holds[0] < b[0])[1]}</p>`;
  else if (run.holds.length) extra = `<div class="holds">${run.holds.map((x, i) => `<div>Round ${i + 1}<i style="width:${(x / max) * 100}%"></i><b>${clock(x)}</b></div>`).join('')}</div>`;
  if (S.score.total) extra = `<p>${S.score.right} of ${S.score.total} counts right. ${S.score.right === S.score.total ? 'Steady attention.' : 'Every slip you notice is practice.'}</p>`;
  const days = streak(db.log), did = new Set(db.log.map((x) => day(x.at)));
  const week = Array.from({ length: 7 }, (_, i) => { const at = daysAgo(6 - i); return `<li class="${did.has(day(at)) ? 'on' : ''}"><i></i>${new Date(at).toLocaleDateString(undefined, { weekday: 'narrow' })}</li>`; }).join('');
  const secs = run.elapsed < 60;
  panel(`<div><h2>${run.done ? 'Well done' : 'Saved'}</h2><p>Stay where you are for a moment. Notice how you feel.</p></div>
    ${test ? '' : `<div class="sum"><div><b>${secs ? Math.round(run.elapsed) : clock(run.elapsed)}</b>${secs ? 'seconds' : 'minutes'}</div>${run.breaths ? `<div><b>${run.breaths}</b>${run.breaths === 1 ? 'breath' : 'breaths'}</div>` : ''}<div><b>${days}</b>${days === 1 ? 'day' : 'days'} in a row</div></div>`}${extra}
    <ul class="week" aria-label="The last seven days">${week}</ul>
    <div class="actions"><button type="button" class="big" data-a="close">Done</button><button type="button" data-a="again">Do it again</button></div>`);
}

function close() {
  if (!S) return;
  cancelAnimationFrame(S.raf); sound.end(); window.BreathworkNative?.keepAwake(false); try { S.wake?.release(); } catch { /* already released */ }
  const { done, back } = S; S = null;
  $('session').hidden = true; $('shell').inert = false; done?.(); if (back?.isConnected) back.focus({ preventScroll: true });
}

$('s-pause').onclick = pause;
$('s-skip').onclick = () => { if (S && S.prep <= 0) S.run.skip(); else if (S) S.prep = 0.01; };
$('s-mute').onclick = (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sound.mute(on); };
$('s-view').onclick = () => { db.settings.view = db.settings.view === 'line' ? 'scene' : 'line'; save(); $('s-num').textContent = ''; applyView(); };
$('s-restart').onclick = () => {
  if (!S || S.over) return;
  S.run = new Runner(compile(S.t, S.opts), { onSegment: segment, onDone: finish });
  Object.assign(S, { prep: 3, bursts: [], step: 0, count: 0, score: { right: 0, total: 0 } });
  tapArea(null); sound.hush(); $('s-text').textContent = 'From the start'; $('s-cue').textContent = ''; $('s-where').textContent = ''; upNext();
};
export function back() { if (!S) return; if (S.over) close(); else if (S.paused) resume(); else pause(); }
$('stage').onclick = release;
$('session').addEventListener('pointerdown', () => { if (S) S.touched = S.clock; });
addEventListener('keydown', (e) => {
  if (!S || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { e.preventDefault(); if (!S.over) S.paused ? resume() : pause(); else close(); }
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); S.run.seg?.k === 'retention' && S.prep <= 0 ? release() : S.paused ? resume() : pause(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
