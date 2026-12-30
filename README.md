# Breathwork

A guided breathing app for energy, focus, awareness and sleep. It runs in any modern browser, installs to a phone's home screen, and works offline after the first visit. No account, no tracking: everything you do stays in your browser.

## What is in it

- **Pranayama**: 20 practices, including all eight classical kumbhakas. The timers for Murchha and Plavini stay closed until you turn safety off for them.
- **Wim Hof style rounds**: starter, classic and deep, with tap-to-end breath holds and saved times. Not affiliated with the Wim Hof Method.
- **Athletes**: warm-up, pre-game, between sets, running rhythm, cool-down, CO₂ table, control pause test.
- **Working day**: box breathing, stress reset, before a meeting, deep work primer, afternoon lift, coherent breathing, leaving work.
- **Rest and attention**: 4-7-8, sleep descent with a fading screen, body scan, breath counting, watching the breath.
- Your own patterns, daily routines, favourites, a streak and progress charts, and a copy-and-paste backup.

The sun rises as you breathe in and sets as you breathe out. Practices add their own guide on top: a box to trace, left and right nostril channels, a ring of beads for fast breaths, humming ripples, or a figure showing where to breathe.

## Run it

```sh
npm start     # serves http://localhost:8080 (needs Python 3)
npm test      # Node 20 or later, no packages to install
```

There is no build step. Host the folder on any static host over HTTPS. HTTPS is needed for installing, offline use and keeping the screen awake.

## Where things are

| File | What it does |
|---|---|
| `js/data.js` | Every practice, routine and home screen pick. Add a practice here and it appears everywhere |
| `js/engine.js` | Turns a practice into timed segments and plays them. No DOM, fully tested |
| `js/scene.js` | Draws the scenes and guides on canvas |
| `js/audio.js` | Tones, voice, ocean and drone, all synthesised |
| `js/player.js` | The full-screen session |
| `js/app.js` | Pages, routing, settings |
| `js/store.js` | Saving to `localStorage` |

When you add a file, list it in `sw.js` too so it is available offline.

## Safety

Strong practices show a safety check the first time, and practices list their own cautions. **Settings > Show safety messages** turns the check and reminders off and folds the cautions into one line. It is on by default. The same can be done for one practice on its own page, which is also the only way to open the Murchha and Plavini timers. Never do breath holds or fast breathing in or near water, while driving, or standing. This is a wellbeing app, not medical advice.

The Archivo typeface is used under the SIL Open Font License (`fonts/OFL.txt`).
