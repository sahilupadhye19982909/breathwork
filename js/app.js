import { TECHNIQUES, GOALS, GROUPS, ROUTINES, PICKS, LEVELS } from './data.js';
import { compile, lengthOf, hasOpen, pattern, shape, defaults, scaled, ease, WORDS } from './engine.js';
import { drawScene, fit } from './scene.js';
import { INK } from './flow.js';
import * as sound from './audio.js';
import { db, guarded, load, save, saved, restore, streak, day, daysAgo } from './store.js';
import { play, freeze, running, clock, applyView, back } from './player.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const still = matchMedia('(prefers-reduced-motion: reduce)');
load();

// ---------------------------------------------------------------- shared bits
const custom = (c) => {
  const phases = [['in', c.in], ['hold', c.hold], ['out', c.out], ['empty', c.empty]].filter((p) => p[1] > 0);
  return { id: c.id, name: c.name, group: 'mine', goals: [c.goal], level: 1, visual: phases.length > 2 ? 'box' : undefined, short: 'Your own pattern', why: 'A pattern you made.', how: ['Breathe through your nose if you can.', 'Follow the sun up and down.', 'If any part feels like a strain, edit it and make it shorter.'],
    caution: c.hold + c.empty >= 10 ? 'This has long holds. Leave them out if you are pregnant or have high blood pressure, heart disease or epilepsy.' : '', plan: { type: 'cycle', minutes: c.minutes, phases }, mine: true };
};
const isOff = (t) => db.off.includes(t.id);
const shut = (t) => t.locked && !isOff(t); // timer closed until opened for this practice
const all = () => [...db.custom.map(custom), ...TECHNIQUES];
const find = (id) => all().find((t) => t.id === id);
const lengths = (t) => t.lengths || [2, 3, 5, 10, 15, 20];
const optsFor = (t) => ({ ...defaults(t), ...db.prefs[t.id] });
const about = (t, o = optsFor(t)) => { const segs = compile(t, o), s = lengthOf(segs); return shut(t) ? '' : s < 90 && !hasOpen(segs) ? `${Math.round(s)} s` : `${hasOpen(segs) ? 'about ' : ''}${Math.max(1, Math.round(s / 60))} min`; };
const curve = (t, o) => { // one path per phase, so each keeps its session colour
  const pts = shape(t, o), at = ([x, y]) => `${(x * 100).toFixed(1)} ${(100 - y * 100).toFixed(1)}`, runs = [];
  for (let i = 1; i < pts.length; i++) { const k = pts[i][2]; if (runs.at(-1)?.k === k) runs.at(-1).d += `L${at(pts[i])}`; else runs.push({ k, d: `M${at(pts[i - 1])}L${at(pts[i])}` }); }
  if (!runs.length) runs.push({ k: 'free', d: 'M0 50L100 50' });
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${runs.map((r) => `<path class="halo" d="${r.d}" stroke="${INK[r.k]}"/>`).join('')}${runs.map((r) => `<path d="${r.d}" stroke="${INK[r.k]}"/>`).join('')}</svg>`;
};
const row = (t) => `<a class="row" href="#${t.id}"><div class="glyph ${t.goals[0]}">${curve(t)}</div><div><h3>${esc(t.name)}</h3><p>${t.trad ? `${esc(t.trad)}. ` : ''}${esc(t.short)}</p></div><div class="meta">${about(t) || 'Read'}<br>${!shut(t) ? LEVELS[t.level].split(' ')[0].replace('Some', 'Medium') : ''}</div></a>`;
const start = (t, o = optsFor(t)) => play(t, o, () => route(false));
const seg = (name, items, value) => `<div class="seg" role="group" aria-label="${name}">${items.map(([v, label]) => `<button type="button" data-set="${name}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;
const stepper = (key, label, value, unit = '') => `<div class="stepper"><span id="l-${key}">${label}</span><div><button type="button" data-step="${key}" data-d="-1" aria-label="Less: ${label}">−</button><output aria-labelledby="l-${key}">${value}${unit}</output><button type="button" data-step="${key}" data-d="1" aria-label="More: ${label}">+</button></div></div>`;
const on = (sel, ev, fn) => view.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));

// ---------------------------------------------------------------------- today
let goal = null, hero = 0;
const hello = () => { const h = new Date().getHours(); return h < 4 || h >= 21 ? 'Time to wind down' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const hourGoal = () => { const h = new Date().getHours(); return h >= 21 || h < 4 ? 'sleep' : h < 11 ? 'energy' : h < 17 ? 'focus' : 'awareness'; };

function today() {
  goal ||= hourGoal();
  const picks = PICKS[goal].map((id) => find(id === 'wim-hof' && !db.log.some((x) => x.id.startsWith('wim-hof')) ? 'wim-hof-starter' : id)), t = picks[0], r = ROUTINES[db.settings.routine] || ROUTINES.everyday;
  const run = streak(db.log), doneToday = new Set(db.log.filter((x) => day(x.at) === day(Date.now())).map((x) => x.id));
  view.innerHTML = `
  <section class="hero"><canvas id="hero" aria-hidden="true"></canvas><p class="hello"><strong>${hello()}</strong>${run ? `<span>${run} ${run === 1 ? 'day' : 'days'} in a row</span>` : ''}</p><div class="copy">
    <div class="goals" role="group" aria-label="What do you need?">${Object.entries(GOALS).map(([k, g]) => `<button type="button" data-goal="${k}" aria-pressed="${k === goal}">${g.name}</button>`).join('')}</div>
    <div class="pick"><a href="#${t.id}"><h1>${t.name}</h1><p>${pattern(t, optsFor(t))}, ${about(t)}</p></a><button type="button" class="primary" id="go">Start</button></div>
  </div></section>
  <div class="wrap"><h2>${GOALS[goal].line}</h2><div class="rows">${picks.slice(1).map(row).join('')}</div></div>
  <div class="wrap"><div class="head"><div><h2>Your day</h2><p class="note">${r.steps.filter((x) => doneToday.has(x[1])).length} of ${r.steps.length} done</p></div><select id="routine" aria-label="Choose a routine">${Object.entries(ROUTINES).map(([k, x]) => `<option value="${k}" ${x === r ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>
    <ol class="day">${r.steps.map(([when, id, m]) => { const p = find(id), d = doneToday.has(id); return `<li class="${d ? 'done' : ''}"><a href="#${id}" ${m ? `data-min="${m}"` : ''}><i aria-hidden="true">${d ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</i><div><span>${when}</span><h3>${p.name}</h3></div><span>${d ? 'Done' : about(p, { ...optsFor(p), ...(m ? { minutes: m } : {}) })}</span></a></li>`; }).join('')}</ol></div>
  <div class="wrap"><h2 style="margin-bottom:14px">Collections</h2><div class="tiles">${['pranayama', 'wimhof', 'athlete', 'work'].map((k) => `<a class="tile" href="#library" data-group="${k}"><canvas data-tile="${k}" aria-hidden="true"></canvas><div><h3>${GROUPS[k].name}</h3><p>${GROUPS[k].line}</p></div></a>`).join('')}</div></div>`;
  on('[data-goal]', 'click', (b) => { goal = b.dataset.goal; today(); view.querySelector(`[data-goal=${goal}]`).focus({ preventScroll: true }); });
  on('[data-min]', 'click', (a) => { const id = a.getAttribute('href').slice(1); db.prefs[id] = { ...db.prefs[id], minutes: +a.dataset.min }; save(); });
  on('[data-group]', 'click', (a) => { lib = { q: '', goal: '', group: a.dataset.group }; });
  on('#go', 'click', () => start(t));
  on('#routine', 'change', (s) => { db.settings.routine = s.value; save(); const y = scrollY; today(); scrollTo(0, y); $('routine').focus({ preventScroll: true }); });
  tiles();
  cancelAnimationFrame(hero);
  const breathe = (now) => {
    const cv = $('hero'); if (!cv) return;
    if (!running() && scrollY < cv.clientHeight) {
      const s = now / 1000, q = (s % 11) / 5.5, level = still.matches ? 0.75 : q < 1 ? ease(q) : 1 - ease(q - 1), { c, w, h } = fit(cv);
      drawScene(c, w, h, { goal, level, clock: s, person: true, still: still.matches });
    }
    if (!still.matches) hero = requestAnimationFrame(breathe);
  };
  hero = requestAnimationFrame(breathe);
}

const TILES = { pranayama: ['awareness', 0.9, 'body'], wimhof: ['sleep', 1, 'beads'], athlete: ['energy', 0.8, null], work: ['focus', 0.95, null] };
function tiles() {
  view.querySelectorAll('[data-tile]').forEach((cv) => {
    const [g, level, visual] = TILES[cv.dataset.tile], { c, w, h } = fit(cv);
    drawScene(c, w, h, { goal: g, level, clock: 8, visual, person: visual === 'body', seg: visual === 'beads' ? { pulse: true, breath: 21, breaths: 30, s: 1 } : null });
  });
}

// ------------------------------------------------------------------- practices
let lib = { q: '', goal: '', group: '' };
function library() {
  const chip = (k, v, label) => `<button type="button" data-f="${k}" data-v="${v}" aria-pressed="${lib[k] === v}">${label}</button>`;
  view.innerHTML = `<div class="wrap top"><h1>Practices</h1>
    <div style="margin-top:16px"><input type="search" id="q" placeholder="Search by name, goal or Sanskrit" aria-label="Search practices" value="${esc(lib.q)}"></div>
    <div class="chips scroll" role="group" aria-label="Collection">${chip('group', '', 'All')}${Object.entries(GROUPS).map(([k, g]) => chip('group', k, g.name)).join('')}</div>
    <div class="chips scroll" role="group" aria-label="Goal">${chip('goal', '', 'Any goal')}${Object.entries(GOALS).map(([k, g]) => chip('goal', k, g.name)).join('')}</div>
    <div id="found"></div></div>`;
  const list = () => {
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), words = plain(lib.q).split(/\s+/).filter(Boolean);
    const hits = all().filter((t) => (!lib.goal || t.goals.includes(lib.goal)) && (!lib.group || t.group === lib.group) && words.every((q) => plain([t.name, t.trad, t.deva, t.short, t.goals.join(' '), GROUPS[t.group]?.name].join(' ')).includes(q)));
    const sec = (title, line, items) => items.length ? `<section class="group"><h2>${title}</h2><p>${line}</p><div class="rows">${items.map(row).join('')}</div></section>` : '';
    $('found').innerHTML = [sec('Favourites', 'The ones you starred', lib.group || lib.goal || words.length ? [] : hits.filter((t) => db.favs.includes(t.id))), sec('Yours', 'Patterns you built', hits.filter((t) => t.mine)), ...Object.entries(GROUPS).map(([k, g]) => sec(g.name, g.line, hits.filter((t) => t.group === k)))].join('') || '<p class="lead" style="padding:32px 0">Nothing matches. Try fewer words or another goal.</p>';
  };
  list();
  on('#q', 'input', (i) => { lib.q = i.value; list(); });
  on('[data-f]', 'click', (b) => { lib[b.dataset.f] = b.dataset.v; view.querySelectorAll(`[data-f=${b.dataset.f}]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); list(); });
}

// ---------------------------------------------------------------------- detail
function marks(t, o) {
  const p = t.plan; if (!p) return '';
  const w = (ph) => ph[2]?.word || WORDS[ph[0]];
  if (p.type === 'cycle') return `<div class="marks">${scaled(p.phases, p, o).map((ph) => `<span style="flex-grow:${ph[1]}"><b>${p.steps ? ph[2].steps : ph[1]}</b>${ph[2]?.side ? `${ph[0] === 'in' ? 'In' : 'Out'} ${ph[2].side === 'L' ? 'left' : 'right'}` : p.phases.length > 4 ? { in: 'In', out: 'Out', hold: 'Hold', empty: 'Empty', free: 'Rest' }[ph[0]] : w(ph)}</span>`).join('')}</div>`;
  if (p.type === 'stages') return `<div class="marks">${p.stages.map((s) => { const ph = scaled(s.phases, p, o); return `<span style="flex-grow:${ph.reduce((a, x) => a + x[1], 0)}"><b>${ph.map((x) => x[1]).join(' · ')}</b>${s.name}</span>`; }).join('')}</div>`;
  if (p.type === 'rounds') return `<ul class="parts">${p.parts.map((x) => `<li>${Array.isArray(x) ? `${w(x)} ${x[1]} s` : x.retention ? '<b>Hold empty until you tap</b>' : `<b>${x.pulse ? o.breaths : x.repeat} breaths</b>`}</li>`).join('')}</ul>`;
  if (p.type === 'table') return `<ul class="parts"><li><b>Hold ${o.hold} s</b> every round</li><li>Rests: ${p.rests.slice(0, o.rounds).join(', ')} s</li></ul>`;
  return '';
}

function detail(t) {
  const p = shut(t) ? null : t.plan; let o = optsFor(t);
  const draw = () => {
    const y = scrollY, ctl = [];
    if (p?.cycleOptions) ctl.push(`<div class="field"><span>Cycles</span>${seg('cycles', p.cycleOptions.map((x) => [x, x]), o.cycles)}</div>`);
    else if (p?.minutes) ctl.push(`<div class="field"><span>Minutes</span>${seg('minutes', [...new Set([...lengths(t), o.minutes])].sort((a, b) => a - b).map((x) => [x, x]), o.minutes)}</div>`);
    if (p && ['cycle', 'stages'].includes(p.type) && !p.steps && !t.mine) ctl.push(`<div class="field"><span>Pace</span>${seg('pace', [[0.75, 'Shorter'], [1, 'Standard'], [1.25, 'Longer']], o.pace)}</div>`);
    if (p?.steps) ctl.push(stepper('spm', 'Steps a minute', o.spm));
    if (p?.rounds && !p.fixed) ctl.push(stepper('rounds', 'Rounds', o.rounds));
    if (p?.breaths) ctl.push(stepper('breaths', 'Breaths a round', o.breaths));
    if (p?.hold) ctl.push(stepper('hold', 'Hold', o.hold, ' s'));
    const fav = db.favs.includes(t.id), segs = compile(t, o);
    view.innerHTML = `<div class="band ${t.goals[0]}"><div class="wrap"><a class="back" href="#library">‹ Practices</a>
      <div class="title"><div><h1>${esc(t.name)}</h1>${t.trad ? `<p class="deva">${t.trad}${t.deva ? ` <span lang="sa">${t.deva}</span>` : ''}</p>` : ''}</div><button type="button" class="fav" id="fav" aria-pressed="${fav}">${fav ? '★ Saved' : '☆ Save'}</button></div>
      <p style="margin-top:10px;font-size:18px">${esc(t.short)}</p>${p ? `<div class="curve">${curve(t, o)}</div>${marks(t, o)}` : ''}</div></div>
    <div class="wrap cols"><aside class="setup">${p ? `${ctl.join('')}<button type="button" class="primary" id="go">Start, ${about(t, o)}</button>${hasOpen(segs) ? '<p class="note">The total depends on your holds. You end each one with a tap.</p>' : ''}${t.mine ? '<div class="actions"><button type="button" id="edit">Edit</button><button type="button" id="remove">Delete</button></div>' : ''}` : '<p>The timer is closed because this one is best learned with a teacher. If you know the practice, turn safety off to open it.</p><button type="button" id="safe-off">Turn off safety</button><a href="#nadi-shodhana" class="note">Try Nadi Shodhana instead ›</a>'}</aside>
    <div class="text"><section><h2>How to do it</h2><ol>${t.how.map((x) => `<li>${x}</li>`).join('')}</ol></section>
      <section><h2>Why this one</h2><p>${t.why}</p><p class="note" style="margin-top:8px">${LEVELS[t.level]}. Good for ${t.goals.map((g) => GOALS[g].name.toLowerCase()).join(', ')}.</p></section>
      ${t.caution ? guarded(t) || !p ? `<section class="caution"><h2>Take care</h2><p style="margin-top:6px">${t.caution}</p>${p ? '<button type="button" id="safe-off" style="margin-top:14px">Turn off for this practice</button>' : ''}</section>` : `<details><summary>Cautions</summary><p>${t.caution}</p>${isOff(t) ? '<button type="button" id="safe-on" style="margin-top:12px">Turn safety back on</button>' : ''}</details>` : ''}</div></div>`;
    scrollTo(0, y);
    const set = (k, v, sel) => { o = { ...o, [k]: v }; db.prefs[t.id] = { ...db.prefs[t.id], [k]: v }; save(); draw(); view.querySelector(sel)?.focus({ preventScroll: true }); };
    on('[data-set]', 'click', (b) => set(b.dataset.set, +b.dataset.v, `[data-set=${b.dataset.set}][data-v="${b.dataset.v}"]`));
    on('[data-step]', 'click', (b) => {
      const k = b.dataset.step, [lo, hi, by] = { rounds: [1, p.type === 'table' ? p.rests.length : 6, 1], breaths: [5, Math.max(40, p.breaths), 5], hold: [10, 120, 5], spm: [120, 200, 5] }[k];
      const cur = o[k], d = +b.dataset.d; set(k, Math.min(hi, Math.max(lo, by === 1 ? cur + d : d > 0 ? Math.floor(cur / by) * by + by : Math.ceil(cur / by) * by - by)), `[data-step=${k}][data-d="${d}"]`);
    });
    on('#fav', 'click', () => { db.favs = fav ? db.favs.filter((x) => x !== t.id) : [...db.favs, t.id]; save(); draw(); $('fav').focus({ preventScroll: true }); });
    on('#go', 'click', () => start(t, o));
    on('#safe-on', 'click', () => { db.off = db.off.filter((x) => x !== t.id); save(); detail(t); ($('safe-off') || $('go')).focus({ preventScroll: true }); });
    on('#safe-off', 'click', () => {
      const d = $('unsafe'); $('un-title').textContent = `Turn off safety for ${t.name}?`; $('un-text').textContent = t.caution;
      $('un-what').textContent = `${t.locked ? 'This opens the timer and folds' : 'This removes the check before you start and folds'} the cautions into one line, for this practice only.`;
      d.returnValue = ''; d.addEventListener('close', () => { if (d.returnValue !== 'yes') return; db.off = [...new Set([...db.off, t.id])]; save(); detail(t); $('go').focus({ preventScroll: true }); }, { once: true }); d.showModal();
    });
    on('#edit', 'click', () => { db.draft = { ...db.custom.find((c) => c.id === t.id) }; save(); location.hash = 'build'; });
    on('#remove', 'click', (b) => { if (b.dataset.sure) { db.custom = db.custom.filter((c) => c.id !== t.id); db.favs = db.favs.filter((x) => x !== t.id); db.off = db.off.filter((x) => x !== t.id); save(); location.hash = 'library'; } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } });
  };
  draw();
}

// ----------------------------------------------------------------------- build
const EMPTY = { id: '', name: '', goal: 'focus', in: 4, hold: 0, out: 6, empty: 0, minutes: 5 };
function build() {
  const d = { ...EMPTY, ...db.draft }, t = () => custom({ ...d, id: d.id || 'draft', name: d.name || 'My breath' });
  const draw = () => {
    const x = t(), cyc = d.in + d.hold + d.out + d.empty, y = scrollY;
    view.innerHTML = `<div class="wrap top"><h1>${d.id ? 'Edit your breath' : 'Build your own'}</h1><p class="lead">Set the seconds for each part. Longer out-breaths settle you, even counts keep you steady.</p></div>
    <div class="wrap cols"><div class="setup"><div class="fields">${[['in', 'Breathe in'], ['hold', 'Hold full'], ['out', 'Breathe out'], ['empty', 'Hold empty']].map(([k, l]) => stepper(k, l, d[k], ' s')).join('')}${stepper('minutes', 'Minutes', d.minutes)}</div></div>
    <div class="fields"><div class="pane ${d.goal}"><div class="curve">${curve(x)}</div>${marks(x, defaults(x))}<p style="margin-top:14px">${(60 / cyc).toFixed(1)} breaths a minute, ${cyc} seconds each</p></div>
      <div class="field"><span>Scene</span>${seg('goal', Object.entries(GOALS).map(([k, g]) => [k, g.name]), d.goal)}</div>
      <div class="field"><label for="b-name" style="display:block;font-weight:600;margin-bottom:8px">Name</label><input type="text" id="b-name" maxlength="40" placeholder="My breath" value="${esc(d.name)}"></div>
      ${x.caution && db.settings.safety ? `<p class="note">${x.caution}</p>` : ''}
      <div class="actions"><button type="button" class="primary" id="go">Try it</button><button type="button" id="keep">${d.id ? 'Save changes' : 'Save to practices'}</button>${db.draft ? '<button type="button" id="clear">Start over</button>' : ''}</div></div></div>`;
    scrollTo(0, y);
    const keep = () => { db.draft = { ...d }; save(); };
    on('[data-step]', 'click', (b) => { const k = b.dataset.step, n = +b.dataset.d; d[k] = Math.min(k === 'minutes' ? 60 : 20, Math.max(k === 'hold' || k === 'empty' ? 0 : 1, d[k] + n)); keep(); draw(); view.querySelector(`[data-step=${k}][data-d="${n}"]`).focus({ preventScroll: true }); });
    on('[data-set=goal]', 'click', (b) => { d.goal = b.dataset.v; keep(); draw(); view.querySelector(`[data-v=${d.goal}]`).focus({ preventScroll: true }); });
    on('#b-name', 'input', (i) => { d.name = i.value; keep(); });
    on('#go', 'click', () => start(t(), defaults(t())));
    on('#clear', 'click', () => { db.draft = null; save(); build(); });
    on('#keep', 'click', () => {
      const c = { ...d, name: d.name.trim() || 'My breath', id: d.id || `my-${Date.now().toString(36)}` };
      db.custom = d.id && db.custom.some((q) => q.id === d.id) ? db.custom.map((q) => (q.id === d.id ? c : q)) : [...db.custom, c];
      db.draft = null; save(); location.hash = c.id;
    });
  };
  draw();
}

// -------------------------------------------------------------------- progress
const nice = (at, o) => new Date(at).toLocaleDateString(undefined, o);
let lines = null;
function progress() {
  lines?.disconnect();
  const log = db.log, n = 28, sums = {}; log.forEach((x) => { const k = day(x.at); sums[k] = (sums[k] || 0) + x.s / 60; });
  const days = Array.from({ length: n }, (_, i) => { const at = daysAgo(n - 1 - i); return { at, m: sums[day(at)] || 0 }; });
  const top = Math.max(10, Math.ceil(Math.max(...days.map((d) => d.m)) / 10) * 10), week = days.slice(-7).reduce((a, d) => a + d.m, 0), run = streak(log);
  const min = (m) => (m && m < 1 ? 'under 1' : Math.round(m));
  const holds = log.filter((x) => x.id !== 'control-pause' && x.holds?.length).slice(-30).map((x) => ({ at: x.at, v: Math.max(...x.holds) }));
  const pause = log.filter((x) => x.id === 'control-pause' && x.holds?.length).slice(-30).map((x) => ({ at: x.at, v: x.holds[0] }));
  view.innerHTML = `<div class="wrap top"><h1>Progress</h1>${log.length ? `
    <div class="stats"><div><b>${run}</b><span>${run === 1 ? 'day' : 'days'} in a row</span></div><div><b>${min(week)}</b><span>minutes in 7 days</span></div><div><b>${log.length}</b><span>${log.length === 1 ? 'session' : 'sessions'} in all</span></div></div>
    <section class="chart"><h2>Minutes a day</h2><div class="bars"><i>${top} min</i>${days.map((d) => { const tip = `${nice(d.at, { weekday: 'short', day: 'numeric', month: 'short' })}: ${min(d.m)} min`; return `<button type="button" data-tip="${tip}" aria-label="${tip}"><span style="height:${d.m ? Math.max(2, (d.m / top) * 100) : 0}%"></span></button>`; }).join('')}</div><div class="ends"><span>${nice(days[0].at, { day: 'numeric', month: 'short' })}</span><span>Today</span></div></section>
    ${holds.length > 1 ? `<section class="chart"><h2>Longest hold each session</h2><p class="note">Lungs empty, Wim Hof rounds</p><svg class="line" id="c-holds" role="img" aria-label="Longest hold, latest ${clock(holds.at(-1).v)}"></svg></section>` : ''}
    ${pause.length > 1 ? `<section class="chart"><h2>Control pause</h2><p class="note">Time to the first urge to breathe</p><svg class="line" id="c-pause" role="img" aria-label="Control pause, latest ${clock(pause.at(-1).v)}"></svg></section>` : ''}
    <section class="chart"><h2>Sessions</h2><ul class="log">${log.slice(-40).reverse().map((x) => `<li><div><strong>${esc(x.name)}</strong><br><span class="note">${new Date(x.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}${x.holds ? `, held ${x.holds.map(clock).join(', ')}` : ''}${x.score ? `, ${x.score.right} of ${x.score.total} counts` : ''}</span></div><span>${clock(x.s)}</span><button type="button" data-del="${x.at}" aria-label="Delete ${esc(x.name)}">Delete</button></li>`).join('')}</ul></section>`
    : `<p class="lead">Your sessions, streak and breath holds will show up here after your first practice.</p><div class="actions" style="margin-top:22px;max-width:360px"><button type="button" class="primary" id="first">Do one minute now</button></div>`}
    <details><summary>Back up or move your data</summary><p class="note">Everything is stored only in this browser${saved ? '' : ', and this browser is refusing to store it, so it will be lost when you close the page'}. Copy this text somewhere safe, or paste a backup from another device.</p><textarea id="backup" aria-label="Backup text" spellcheck="false"></textarea><div class="actions"><button type="button" id="copy">Copy</button><button type="button" id="restore">Restore from this text</button></div><p class="note" id="b-msg" role="status"></p></details></div>`;
  $('backup').value = JSON.stringify(db);
  on('#first', 'click', () => start(find('cyclic-sigh'), { ...optsFor(find('cyclic-sigh')), minutes: 1 }));
  on('[data-del]', 'click', (b) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } const i = db.log.findIndex((x) => x.at === +b.dataset.del); if (i >= 0) db.log.splice(i, 1); save(); const y = scrollY; progress(); scrollTo(0, y); });
  on('#copy', 'click', async () => { try { await navigator.clipboard.writeText($('backup').value); $('b-msg').textContent = 'Copied.'; } catch { $('backup').select(); $('b-msg').textContent = 'Select the text and copy it.'; } });
  on('#restore', 'click', () => { try { restore($('backup').value); sound.configure(db.settings); progress(); } catch { $('b-msg').textContent = 'That is not a Breathwork backup. Nothing was changed.'; } });
  const charts = [['c-holds', holds], ['c-pause', pause]].filter(([id]) => $(id));
  lines = new ResizeObserver(() => charts.forEach(([id, data]) => $(id) && line($(id), data)));
  charts.forEach(([id]) => lines.observe($(id)));
}

function line(svg, data) {
  const w = svg.clientWidth, h = svg.clientHeight, max = Math.ceil(Math.max(...data.map((d) => d.v)) / 30) * 30;
  const X = (i) => 8 + (i / (data.length - 1)) * (w - 60), Y = (v) => h - 24 - (v / max) * (h - 44);
  svg.innerHTML = `<path d="M0 ${Y(0)}H${w}" stroke="var(--soft)"/><path d="M0 ${Y(max)}H${w}" stroke="var(--line)"/><text x="0" y="${Y(max) - 6}" font-size="13" fill="var(--soft)">${clock(max)}</text>
    <path d="M${data.map((d, i) => `${X(i)} ${Y(d.v)}`).join('L')}" fill="none" stroke="var(--mark)" stroke-width="2" stroke-linejoin="round"/>
    ${data.map((d, i) => { const tip = `${nice(d.at, { day: 'numeric', month: 'short' })}: ${clock(d.v)}`; return `<circle cx="${X(i)}" cy="${Y(d.v)}" r="4.5" fill="var(--mark)" stroke="var(--bg)" stroke-width="2"/><circle cx="${X(i)}" cy="${Y(d.v)}" r="16" fill="transparent" data-tip="${tip}"/>`; }).join('')}
    <text x="${X(data.length - 1) + 10}" y="${Y(data.at(-1).v) + 5}" font-size="15" font-weight="680" fill="var(--ink)">${clock(data.at(-1).v)}</text>
    <text x="0" y="${h - 4}" font-size="13" fill="var(--soft)">${nice(data[0].at, { day: 'numeric', month: 'short' })}</text>`;
}
const tip = (e) => {
  const el = e.target.closest?.('[data-tip]'), box = $('tip'); box.hidden = !el; if (!el) return;
  box.textContent = el.dataset.tip; const r = el.getBoundingClientRect(), half = box.offsetWidth / 2 + 8;
  box.style.left = `${Math.min(innerWidth - half, Math.max(half, r.left + r.width / 2))}px`; box.style.top = `${Math.max(40, r.top - 4)}px`;
};
for (const e of ['pointerover', 'focusin', 'click']) document.addEventListener(e, tip);
addEventListener('scroll', () => { $('tip').hidden = true; }, { passive: true });

// -------------------------------------------------------------------- settings
function settings() {
  const s = db.settings, d = $('settings');
  const fill = () => {
    $('set-cues').innerHTML = seg('cues', [['both', 'Voice and tones'], ['voice', 'Voice only'], ['tones', 'Tones only'], ['off', 'Silent']], s.cues);
    $('set-bed').innerHTML = seg('bed', [['ocean', 'Ocean'], ['drone', 'Drone'], ['off', 'None']], s.bed);
    $('set-view').innerHTML = seg('view', [['line', 'Glowing line'], ['scene', 'Sun and water']], s.view);
  };
  fill(); $('set-volume').value = s.volume; $('set-haptics').checked = s.haptics; $('set-safety').checked = s.safety;
  $('set-safe').hidden = !db.off.length || running(); $('set-safe').textContent = `Turn back on for ${db.off.length === 1 ? find(db.off[0])?.name || '1 practice' : `${db.off.length} practices`}`;
  $('set-safe').onclick = () => { db.off = []; save(); $('set-safe').hidden = true; $('set-safety').focus(); route(false); };
  d.onclick = (e) => { const b = e.target.closest('[data-set]'); if (!b) return; s[b.dataset.set] = b.dataset.v; save(); fill(); if (b.dataset.set === 'view') applyView(); d.querySelector(`[data-set=${b.dataset.set}][data-v=${b.dataset.v}]`).focus(); sound.unlock(); sound.configure(s); if (b.dataset.set === 'cues' && s.cues !== 'off') sound.cue({ k: 'in', s: 3, word: 'Breathe in' }); };
  $('set-volume').oninput = (e) => { s.volume = +e.target.value; save(); sound.configure(s); };
  $('set-volume').onchange = () => { sound.unlock(); sound.configure(s); sound.bell(); };
  $('set-haptics').onchange = (e) => { s.haptics = e.target.checked; save(); };
  // Turning it back on also brings back the first-time check.
  $('set-safety').onchange = (e) => { s.safety = e.target.checked; if (s.safety) db.ack = false; save(); if (!running()) route(false); };
  if (running()) { freeze(true); d.addEventListener('close', () => freeze(false), { once: true }); }
  d.showModal();
}
$('open-settings').onclick = $('s-sound').onclick = settings;

// --------------------------------------------------------------------- routing
const TABS = { today, library, build, progress };
function route(fresh = true) {
  const id = location.hash.slice(1), t = !TABS[id] && find(id), tab = TABS[id] ? id : t ? 'library' : 'today';
  cancelAnimationFrame(hero); $('tip').hidden = true;
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const y = scrollY;
  if (t) detail(t); else TABS[tab]();
  scrollTo(0, fresh ? 0 : y);
  if (fresh === true && document.activeElement !== document.body) view.focus({ preventScroll: true });
}
addEventListener('hashchange', () => route());
let resized; addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(tiles, 150); });
// The Android app asks this first when Back is pressed. True means it was handled here.
window.breathworkBack = () => {
  const open = document.querySelector('dialog[open]');
  if (open) { open.close(); return true; }
  if (running()) { back(); return true; }
  if (location.hash && location.hash !== '#today') { location.hash = TABS[location.hash.slice(1)] ? 'today' : 'library'; return true; }
  return false;
};
sound.configure(db.settings);
route();

if (!window.BreathworkNative && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { /* offline use is a bonus */ });
