// Everything stays in this browser. Nothing is sent anywhere.
const KEY = 'breathwork.v1';
const blank = () => ({ v: 1, settings: { cues: 'both', bed: 'ocean', volume: 0.7, haptics: true, view: 'line', safety: true, routine: 'everyday' }, log: [], favs: [], custom: [], prefs: {}, off: [], ack: false, draft: null });
// Are safety messages showing for this practice? There is one switch for all, and one each.
export const guarded = (t) => db.settings.safety && !db.off.includes(t.id);
export let db = blank();
export let saved = true;

export const clean = (d) => {
  const b = blank(); if (!d || typeof d !== 'object') return b;
  const list = (x) => (Array.isArray(x) ? x : []);
  const n = (x, lo, hi, or) => (Number.isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : or);
  return {
    ...b, settings: { ...b.settings, ...d.settings }, ack: !!d.ack, prefs: d.prefs && typeof d.prefs === 'object' ? d.prefs : {}, draft: d.draft ?? null,
    off: list(d.off).filter((x) => typeof x === 'string'), // practices with safety turned off
    favs: list(d.favs).filter((x) => typeof x === 'string'),
    log: list(d.log).filter((x) => x && typeof x.id === 'string' && Number.isFinite(x.at) && Number.isFinite(x.s)).map((x) => ({ id: x.id, name: String(x.name ?? x.id), at: x.at, s: x.s, breaths: +x.breaths || 0, ...(Array.isArray(x.holds) ? { holds: x.holds.map(Number).filter(Number.isFinite) } : {}), ...(x.score ? { score: { right: +x.score.right || 0, total: +x.score.total || 0 } } : {}) })).sort((a, b2) => a.at - b2.at),
    custom: list(d.custom).filter((x) => x && typeof x.id === 'string').map((x) => ({ id: x.id.replace(/[^a-z0-9-]/g, ''), name: String(x.name || 'My breath').slice(0, 40), goal: ['energy', 'focus', 'awareness', 'sleep'].includes(x.goal) ? x.goal : 'focus', in: n(x.in, 1, 20, 4), hold: n(x.hold, 0, 60, 0), out: n(x.out, 1, 30, 6), empty: n(x.empty, 0, 60, 0), minutes: n(x.minutes, 1, 60, 5) })),
  };
};
export function load() { try { db = clean(JSON.parse(localStorage.getItem(KEY))); } catch { db = blank(); } return db; }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saved = true; } catch { saved = false; } }
export function restore(text) { const d = JSON.parse(text); if (!d || !Array.isArray(d.log)) throw new Error('not a backup'); db = clean(d); save(); }

export const day = (at) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const daysAgo = (n, from = Date.now()) => { const d = new Date(from); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.getTime(); };

// Days in a row, counting back from today, or from yesterday if today is still open.
export function streak(log, now = Date.now()) {
  const days = new Set(log.map((x) => day(x.at)));
  let n = 0, i = days.has(day(now)) ? 0 : 1;
  while (days.has(day(daysAgo(i, now)))) { n++; i++; }
  return n;
}
