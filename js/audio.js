// All sound is synthesised, so there is nothing to download and it works offline.
let ctx, master, bedGain, bedLevel, humGain, bedNodes = [], bedKind = 'off', opts = { cues: 'tones', bed: 'ocean', volume: 0.7 };
const tones = () => opts.cues === 'tones' || opts.cues === 'both';
const voice = () => opts.cues === 'voice' || opts.cues === 'both';

export function configure(o) {
  opts = { ...opts, ...o };
  if (!ctx) return;
  master.gain.setTargetAtTime(muted ? 0 : opts.volume, ctx.currentTime, 0.1);
  if (bedGain && bedKind !== opts.bed) startBed();
}

// Must be called from a tap, or browsers keep the sound off.
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = opts.volume;
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.2;
      master.connect(limit).connect(ctx.destination);
    }
    ctx.resume();
  } catch { ctx = null; }
}

function note(freq, { to = freq, dur = 1, peak = 0.2, attack = 0.03, type = 'sine', when = 0 } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export function bell(f = 396, when = 0) { [[1, 0.2, 4], [2.01, 0.08, 2.6], [2.98, 0.04, 1.6]].forEach(([m, p, d]) => note(f * m, { peak: p, dur: d, attack: 0.008, when })); }
export function tick(strong) { if (tones() || voice()) note(strong ? 1050 : 700, { dur: 0.07, peak: strong ? 0.28 : 0.14, attack: 0.004, type: 'triangle' }); }
export function finish() { [396, 495, 594].forEach((f, i) => bell(f, i * 0.45)); }

let muted = false;
export function mute(on) { muted = on; if (ctx) master.gain.setTargetAtTime(on ? 0 : opts.volume, ctx.currentTime, 0.05); if (on) quiet(); }
const native = () => window.BreathworkNative; // the Android app speaks for us: its web view cannot
function quiet() { try { native() ? native().stopSpeech() : speechSynthesis.cancel(); } catch { /* voice is optional */ } }

let spoken = '';
export function say(text) {
  if (!voice() || !text || muted) return;
  if (native()) { native().speak(text, Math.min(1, opts.volume + 0.2)); return; }
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.88; u.pitch = 0.95; u.volume = Math.min(1, opts.volume + 0.2);
    const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith('en') && x.localService); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* voice is optional */ }
}

export function cue(seg, prev) {
  if (seg.k === 'free' && seg.bell && prev) bell(330);
  if (seg.pulse) {
    if (tones()) note(seg.k === 'in' ? 300 : 210, { to: seg.k === 'in' ? 390 : 165, dur: Math.max(0.12, seg.s * 0.8), peak: 0.13, attack: 0.03 });
    if (voice()) {
      if (seg.breath === 1 && seg.start) say(seg.word === 'Pump' ? 'Pump' : 'Breathe');
      else if (seg.start && (seg.breath % 10 === 0 || seg.breath === seg.breaths)) say(seg.breath === seg.breaths ? 'Last one' : String(seg.breath));
    }
    return;
  }
  if (tones()) {
    const d = Math.min(seg.s ?? 2, 3.2);
    if (seg.k === 'in') note(220, { to: 330, dur: d, peak: 0.17, attack: d * 0.35 });
    else if (seg.k === 'out' && !seg.hum) note(330, { to: 196, dur: d, peak: 0.17, attack: d * 0.25 });
    else if (seg.k === 'hold') note(440, { dur: 1.4, peak: 0.13 });
    else if (seg.k === 'empty') note(220, { dur: 1.4, peak: 0.15 });
    else if (seg.k === 'retention') bell(264);
  }
  if (voice()) {
    const side = seg.side ? (seg.side === 'L' ? ', left' : ', right') : '';
    const extra = seg.cue && seg.cue !== spoken && (seg.s === null || seg.s >= 4) && ((seg.breath || 1) <= 1 || seg.zone) ? '. ' + seg.cue : '';
    if (extra) spoken = seg.cue;
    say(seg.word + side + extra);
  }
}

function startBed() {
  bedNodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); bedNodes = [];
  bedKind = opts.bed;
  if (opts.bed === 'off') return;
  if (opts.bed === 'ocean') {
    const len = ctx.sampleRate * 6, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.2; }
    for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[len - 4000 + i] * (1 - i / 4000); // hide the loop point
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (len - 4000) / ctx.sampleRate; s.connect(bedLevel); s.start(); bedNodes.push(s);
  } else {
    [[110, 0.3], [110.4, 0.3], [164.8, 0.18], [220.5, 0.12], [329.6, 0.04]].forEach(([f, v]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(bedLevel); o.start(); bedNodes.push(o);
    });
  }
}

export function begin() {
  if (!ctx) return;
  spoken = '';
  if (!bedGain) {
    bedLevel = ctx.createBiquadFilter(); bedLevel.type = 'lowpass'; bedLevel.frequency.value = 300;
    bedGain = ctx.createGain(); bedGain.gain.value = 0; bedLevel.connect(bedGain).connect(master);
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(); humGain = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 130.8; f.type = 'lowpass'; f.frequency.value = 380; humGain.gain.value = 0; o.connect(f).connect(humGain).connect(master); o.start();
  }
  startBed();
}

// The background swells and brightens with the breath.
export function follow(level, seg, dim = 0) {
  if (!ctx || !bedGain) return;
  const t = ctx.currentTime, quiet = 1 - dim * 0.6;
  bedGain.gain.setTargetAtTime((opts.bed === 'ocean' ? 0.1 + 0.42 * level : 0.12 + 0.1 * level) * quiet, t, 0.15);
  bedLevel.frequency.setTargetAtTime(opts.bed === 'ocean' ? 260 + 900 * level : 320 + 500 * level, t, 0.15);
  humGain.gain.setTargetAtTime(seg?.hum && tones() ? 0.09 * quiet : 0, t, 0.25);
}
export function hush() {
  if (ctx && bedGain) { const t = ctx.currentTime; bedGain.gain.setTargetAtTime(0, t, 0.3); humGain.gain.setTargetAtTime(0, t, 0.1); }
  quiet();
}
export function end() { hush(); const old = bedNodes; bedNodes = []; bedKind = 'off'; setTimeout(() => old.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }), 1500); }
