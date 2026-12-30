// Every practice in the app. Adding one here is enough to make it appear.
//
// A phase is [kind, seconds, options]
//   kind: in | hold | out | empty (hold with lungs empty) | free (breathe naturally)
//   options: cue   words under the phase name
//            word  replaces the phase name
//            to    how full the lungs end up, 0..1 (default: in 1, out 0)
//            side  L | R nostril
//            via   nose (default) | mouth | lips (closed, humming)
//            zone  part of the body to light up
//            hum   true draws and plays a humming vibration
//
// A plan is one of
//   cycle   { phases, minutes }                repeats until the time is up
//   stages  { stages:[{name, share, phases}] } several cycles in sequence
//   rounds  { rounds, parts }                  parts are phases, {repeat, phases}, or {retention}
//   table   { rounds, hold, rests }            same hold, shrinking rests
//   open    { minutes, bell }                  no pacing, a bell now and then
//   count   { minutes }                        breath-counting attention game
//
// locked: true keeps the timer closed until the person turns safety off for that practice.

export const GOALS = {
  energy: { name: 'Energy', line: 'Wake up without the coffee' },
  focus: { name: 'Focus', line: 'Settle in and stay on one thing' },
  awareness: { name: 'Awareness', line: 'Notice what is here' },
  sleep: { name: 'Sleep', line: 'Slow everything down' },
};

export const GROUPS = {
  pranayama: { name: 'Pranayama', line: 'Yogic breathing, from the first three-part breath to the classical retentions' },
  wimhof: { name: 'Wim Hof', line: 'Deep breathing rounds with timed holds. Independent of the official Wim Hof Method app' },
  athlete: { name: 'Athletes', line: 'Warm up, recover between sets, build CO₂ tolerance' },
  work: { name: 'Working day', line: 'Short resets for meetings, deep work and switching off' },
  rest: { name: 'Rest and attention', line: 'For falling asleep and for paying attention' },
};

const HOLD_CAUTION = 'Skip the holds if you are pregnant, or have high blood pressure, heart disease, glaucoma or epilepsy. A hold should never feel like a fight.';
const FAST_CAUTION = 'Not for pregnancy, high blood pressure, heart disease, epilepsy, hernia, recent surgery or a panic disorder. Practise on an empty stomach. Stop if you feel dizzy.';
const WHM_CAUTION = 'You may tingle, feel light-headed or faint. Always sit or lie on something soft. Never do this in or near water, while driving, or standing. Not for pregnancy, epilepsy, heart disease, high blood pressure or a history of fainting.';

const rest = (s, cue = 'Breathe normally') => ['free', s, { cue }];
const wimhof = (rounds, breaths) => ({
  type: 'rounds', rounds, breaths,
  parts: [
    { repeat: breaths, pulse: true, phases: [
      ['in', 1.7, { cue: 'Fully in, belly then chest' }],
      ['out', 1.4, { via: 'mouth', word: 'Let go', cue: 'Relax it out, no force', to: 0.15 }],
    ] },
    ['in', 2.5, { cue: 'One last full breath' }],
    ['out', 3, { via: 'mouth', word: 'Let go', cue: 'Now stay empty' }],
    { retention: true, cue: 'Tap when you need to breathe' },
    ['in', 3, { word: 'Recover', cue: 'One big breath in' }],
    ['hold', 15, { cue: 'Hold it, soften your face' }],
    ['out', 4, { via: 'mouth', word: 'Let go' }],
  ],
});

export const TECHNIQUES = [
  // ---------------------------------------------------------------- pranayama
  {
    id: 'dirgha', name: 'Dirgha', trad: 'Three-part breath', deva: 'दीर्घ', group: 'pranayama', goals: ['awareness', 'sleep'], level: 1, visual: 'body',
    short: 'Belly, ribs, chest. The foundation for everything else.',
    why: 'Teaches you to use your whole lung instead of just the top of your chest. If you learn one pranayama first, make it this one.',
    how: ['Lie down or sit tall, one hand on your belly and one on your chest.', 'Breathe in through your nose. Fill the belly, then the ribs, then the upper chest.', 'Breathe out in reverse: chest, ribs, belly.', 'Keep it smooth. The three parts should feel like one wave.'],
    plan: { type: 'cycle', minutes: 5, phases: [
      ['in', 2, { to: 0.34, zone: 'belly', cue: 'Fill the belly' }], ['in', 2, { to: 0.67, zone: 'ribs', cue: 'Widen the ribs' }], ['in', 2, { zone: 'chest', cue: 'Lift the chest' }],
      ['out', 2, { to: 0.67, zone: 'chest', cue: 'Chest softens' }], ['out', 2, { to: 0.34, zone: 'ribs', cue: 'Ribs close' }], ['out', 2, { zone: 'belly', cue: 'Belly falls' }]] },
  },
  {
    id: 'sama-vritti', name: 'Sama Vritti', trad: 'Equal breath', deva: 'सम वृत्ति', group: 'pranayama', goals: ['focus', 'awareness'], level: 1,
    short: 'In and out for the same count.',
    why: 'An even rhythm gives a busy mind one simple thing to hold. Good preparation for sitting meditation.',
    how: ['Sit comfortably and breathe through your nose.', 'Breathe in for the count, then out for the same count.', 'Make the start, middle and end of each breath feel the same.'],
    plan: { type: 'cycle', minutes: 5, phases: [['in', 5, { cue: 'Even and quiet' }], ['out', 5, { cue: 'Same length, same effort' }]] },
  },
  {
    id: 'visama-vritti', name: 'Visama Vritti', trad: 'Ratio breath', deva: 'विषम वृत्ति', group: 'pranayama', goals: ['focus', 'awareness'], level: 3, visual: 'box',
    short: 'The classical 1:4:2 ratio with a long hold.',
    why: 'The traditional ratio for retention practice. It builds breath control and steadiness once shorter holds feel easy.',
    how: ['Get comfortable with equal breathing and 4-4-8 alternate nostril breathing first.', 'Breathe in for one part, hold for four, breathe out for two.', 'If the out-breath rushes, your count is too long. Choose the shorter pace.'],
    caution: HOLD_CAUTION, intense: true,
    plan: { type: 'cycle', minutes: 5, phases: [['in', 3], ['hold', 12, { cue: 'Throat and shoulders soft' }], ['out', 6, { cue: 'Slow, all the way' }]] },
  },
  {
    id: 'anulom-vilom', name: 'Anulom Vilom', trad: 'Alternate nostril, no hold', deva: 'अनुलोम विलोम', group: 'pranayama', goals: ['focus', 'awareness', 'sleep'], level: 1, visual: 'nostrils',
    short: 'In one side, out the other. Balancing and gentle.',
    why: 'The everyday version of alternate nostril breathing. Many people find it settling before work or before bed.',
    how: ['Bring your right hand to your nose: thumb by the right nostril, ring finger by the left.', 'Close the right. Breathe in through the left.', 'Close the left. Breathe out through the right, then in through the right.', 'Close the right. Breathe out through the left. That is one cycle.'],
    plan: { type: 'cycle', minutes: 5, phases: [['in', 4, { side: 'L' }], ['out', 6, { side: 'R' }], ['in', 4, { side: 'R' }], ['out', 6, { side: 'L' }]] },
  },
  {
    id: 'nadi-shodhana', name: 'Nadi Shodhana', trad: 'Channel cleansing', deva: 'नाडी शोधन', group: 'pranayama', goals: ['focus', 'awareness'], level: 2, visual: 'nostrils',
    short: 'Alternate nostril breathing with a hold.',
    why: 'Adds a short retention to alternate nostril breathing. Traditionally the main preparation for meditation.',
    how: ['Hand position as in Anulom Vilom: thumb on the right, ring finger on the left.', 'In through the left, close both and hold, out through the right.', 'In through the right, close both and hold, out through the left.', 'Always start and finish on the left.'],
    caution: HOLD_CAUTION,
    plan: { type: 'cycle', minutes: 5, phases: [['in', 4, { side: 'L' }], ['hold', 4, { cue: 'Close both' }], ['out', 8, { side: 'R' }], ['in', 4, { side: 'R' }], ['hold', 4, { cue: 'Close both' }], ['out', 8, { side: 'L' }]] },
  },
  {
    id: 'ujjayi', name: 'Ujjayi', trad: 'Ocean breath', deva: 'उज्जायी', group: 'pranayama', goals: ['focus', 'awareness'], level: 1,
    short: 'A soft whisper in the throat, like surf.',
    why: 'The sound gives your attention an anchor and naturally slows the breath. Often used through yoga practice.',
    how: ['Open your mouth and sigh "haaa", as if fogging a mirror. Feel the throat narrow.', 'Close your mouth and keep that same shape in the throat.', 'Breathe in and out through the nose with a quiet ocean sound.', 'If your throat feels tight, use less.'],
    plan: { type: 'cycle', minutes: 5, phases: [['in', 5, { cue: 'Whisper in the throat' }], ['out', 7, { cue: 'Like a wave going out' }]] },
  },
  {
    id: 'bhramari', name: 'Bhramari', trad: 'Humming bee', deva: 'भ्रामरी', group: 'pranayama', goals: ['sleep', 'awareness'], level: 1, visual: 'hum',
    short: 'A long, low hum on every out-breath.',
    why: 'Humming lengthens the out-breath and the vibration is easy to follow when your mind is loud. Lovely before bed.',
    how: ['Sit tall and gently close your ears with your thumbs or index fingers.', 'Breathe in through the nose.', 'Keep your lips closed and hum, low and steady, until the breath is gone.', 'Feel the vibration in your face and skull.'],
    caution: 'Do not press into your ears. Skip this with an ear infection.',
    plan: { type: 'cycle', minutes: 5, phases: [['in', 4], ['out', 9, { via: 'lips', word: 'Hum', cue: 'Mmmmm, low and even', hum: true }]] },
  },
  {
    id: 'kapalabhati', name: 'Kapalabhati', trad: 'Skull shining', deva: 'कपालभाति', group: 'pranayama', goals: ['energy', 'focus'], level: 2, visual: 'beads', intense: true,
    short: 'Sharp belly pumps out, passive breath in.',
    why: 'A brisk cleansing practice that warms you up and clears morning fog.',
    how: ['Sit tall, hands on knees, shoulders still.', 'Snap your lower belly in to push air out through the nose.', 'Let the in-breath happen by itself.', 'After each round, take one full breath, hold comfortably, and rest.'],
    caution: FAST_CAUTION,
    plan: { type: 'rounds', rounds: 3, breaths: 30, parts: [
      { repeat: 30, pulse: true, phases: [['out', 0.35, { word: 'Pump', cue: 'Belly snaps in' }], ['in', 0.65, { word: 'Pump', cue: 'Belly snaps in', to: 0.55 }]] },
      ['out', 3, { cue: 'Empty completely' }], ['in', 4, { cue: 'One full breath' }], ['hold', 12, { cue: 'Only as long as it is easy' }], ['out', 6], rest(20)] },
  },
  {
    id: 'bhastrika', name: 'Bhastrika', trad: 'Bellows breath', deva: 'भस्त्रिका', group: 'pranayama', goals: ['energy'], level: 2, visual: 'beads', intense: true,
    short: 'Strong breaths, both in and out.',
    why: 'The most heating pranayama. Fast, full and very awake. Use it in the morning, never before bed.',
    how: ['Sit tall. Make loose fists by your shoulders if you like.', 'Breathe in and out through the nose with equal force, using your whole diaphragm.', 'You can raise your arms on the in-breath and pull them down on the out-breath.', 'Finish each round with one full breath and a short hold.'],
    caution: FAST_CAUTION,
    plan: { type: 'rounds', rounds: 3, breaths: 10, parts: [
      { repeat: 10, pulse: true, phases: [['in', 1, { cue: 'Strong, through the nose' }], ['out', 1, { cue: 'Just as strong' }]] },
      ['in', 4, { cue: 'One full breath' }], ['hold', 10, { cue: 'Only as long as it is easy' }], ['out', 6], rest(20)] },
  },
  {
    id: 'surya-bhedana', name: 'Surya Bhedana', trad: 'Sun-piercing breath', deva: 'सूर्यभेदन', group: 'pranayama', goals: ['energy'], level: 2, visual: 'nostrils',
    short: 'In through the right, out through the left.',
    why: 'The right nostril is linked with the sun and with warmth. Traditionally practised in the morning and in cold weather.',
    how: ['Thumb by the right nostril, ring finger by the left.', 'Close the left. Breathe in through the right.', 'Close both and hold briefly.', 'Open the left and breathe out. Every breath goes the same way.'],
    caution: HOLD_CAUTION,
    plan: { type: 'cycle', minutes: 3, phases: [['in', 4, { side: 'R' }], ['hold', 4, { cue: 'Close both' }], ['out', 6, { side: 'L' }]] },
  },
  {
    id: 'chandra-bhedana', name: 'Chandra Bhedana', trad: 'Moon-piercing breath', deva: 'चन्द्रभेदन', group: 'pranayama', goals: ['sleep'], level: 2, visual: 'nostrils',
    short: 'In through the left, out through the right.',
    why: 'The mirror of the sun breath: cooling and quietening. Good in the evening or after heat.',
    how: ['Thumb by the right nostril, ring finger by the left.', 'Close the right. Breathe in through the left.', 'Close both and hold briefly.', 'Open the right and breathe out. Every breath goes the same way.'],
    caution: 'Skip this if you have low blood pressure or a cold. Leave out the hold if you are pregnant.',
    plan: { type: 'cycle', minutes: 5, phases: [['in', 4, { side: 'L' }], ['hold', 4, { cue: 'Close both' }], ['out', 8, { side: 'R' }]] },
  },
  {
    id: 'sheetali', name: 'Sheetali', trad: 'Cooling breath', deva: 'शीतली', group: 'pranayama', goals: ['awareness', 'focus'], level: 1,
    short: 'Sip cool air through a curled tongue.',
    why: 'Physically cools the mouth and slows you down. Made for hot days and hot tempers.',
    how: ['Curl your tongue into a tube and let it rest just past your lips.', 'Sip air in through the tube.', 'Draw the tongue in, close your mouth, and breathe out through the nose.', 'Cannot curl your tongue? It is genetic. Use Sheetkari instead.'],
    caution: 'Avoid in cold or polluted air, and with asthma, a cold or low blood pressure.',
    plan: { type: 'cycle', minutes: 3, phases: [['in', 4, { via: 'mouth', word: 'Sip in', cue: 'Through the curled tongue' }], ['hold', 2, { cue: 'Close your mouth' }], ['out', 6, { cue: 'Through the nose' }]] },
  },
  {
    id: 'sheetkari', name: 'Sheetkari', trad: 'Hissing breath', deva: 'शीत्कारी', group: 'pranayama', goals: ['awareness', 'focus'], level: 1,
    short: 'Cool air through closed teeth.',
    why: 'The same cooling effect as Sheetali, for people who cannot curl their tongue.',
    how: ['Bring your teeth gently together and part your lips.', 'Draw air in through the teeth with a soft hiss.', 'Close your mouth and breathe out through the nose.'],
    caution: 'Avoid with sensitive teeth, in cold or polluted air, and with asthma or low blood pressure.',
    plan: { type: 'cycle', minutes: 3, phases: [['in', 4, { via: 'mouth', word: 'Hiss in', cue: 'Through the teeth' }], ['hold', 2, { cue: 'Close your mouth' }], ['out', 6, { cue: 'Through the nose' }]] },
  },
  {
    id: 'simhasana', name: 'Simhasana', trad: "Lion's breath", deva: 'सिंहासन', group: 'pranayama', goals: ['energy'], level: 1,
    short: 'Big breath in, tongue out, roar.',
    why: 'Releases the jaw, face and throat. A bit ridiculous, which is part of why it works.',
    how: ['Kneel or sit with your hands on your knees.', 'Breathe in deeply through the nose.', 'Open your mouth wide, stretch your tongue down, look up, and breathe out with a loud "haaa".', 'Relax your face completely before the next one.'],
    plan: { type: 'cycle', minutes: 2, phases: [['in', 4], ['out', 4, { via: 'mouth', word: 'Roar', cue: 'Tongue out, "haaa"' }], ['free', 4, { cue: 'Relax your face' }]] },
  },
  {
    id: 'viloma', name: 'Viloma', trad: 'Ladder breath', deva: 'विलोम', group: 'pranayama', goals: ['awareness', 'focus'], level: 2,
    short: 'Breathe in by steps, then one long breath out.',
    why: 'Pausing part-way shows you where your breath gets stuck, and gently builds capacity.',
    how: ['Breathe in a third of the way. Pause.', 'Breathe in another third. Pause.', 'Fill up completely. Pause.', 'Breathe out in one long, smooth stream.'],
    plan: { type: 'cycle', minutes: 5, phases: [
      ['in', 2, { to: 0.34, cue: 'One third' }], ['hold', 2, { word: 'Pause' }], ['in', 2, { to: 0.67, cue: 'Two thirds' }], ['hold', 2, { word: 'Pause' }], ['in', 2, { cue: 'All the way' }], ['hold', 2, { word: 'Pause' }], ['out', 7, { cue: 'One smooth stream' }]] },
  },
  {
    id: 'udgeeth', name: 'Udgeeth', trad: 'Om chanting', deva: 'उद्गीथ', group: 'pranayama', goals: ['awareness', 'sleep'], level: 1, visual: 'hum',
    short: 'A long Om on every breath out.',
    why: 'Sound, breath and attention all doing the same thing. Traditionally practised at dawn and before sleep.',
    how: ['Sit tall and breathe in through the nose.', 'Chant "Ooo" for the first half of the breath, feeling it in the chest.', 'Close your lips and let it become "mmm", feeling it in the head.', 'Listen to the silence before the next breath.'],
    plan: { type: 'cycle', minutes: 5, phases: [['in', 5], ['out', 7, { via: 'mouth', word: 'Ooo', cue: 'Feel it in the chest', to: 0.4, hum: true }], ['out', 4, { via: 'lips', word: 'Mmm', cue: 'Feel it in the head', hum: true }], ['empty', 2, { word: 'Silence', cue: 'Listen' }]] },
  },
  {
    id: 'pranav', name: 'Pranav', trad: 'Silent Om', deva: 'प्रणव', group: 'pranayama', goals: ['awareness'], level: 1, visual: 'body',
    short: 'Watch the natural breath. Hear Om in it.',
    why: 'The quiet close to a pranayama practice: no control, only attention.',
    how: ['Close your eyes and let the breath be exactly as it is.', 'Hear a silent Om riding on each breath.', 'When you notice you have wandered, come back without comment.', 'A bell sounds every minute.'],
    plan: { type: 'open', minutes: 5, bell: 60, cue: 'A silent Om on each breath' },
  },
  {
    id: 'bahya', name: 'Bahya', trad: 'External retention', deva: 'बाह्य', group: 'pranayama', goals: ['energy', 'awareness'], level: 3, intense: true,
    short: 'Hold with the lungs empty, using the three locks.',
    why: 'An advanced practice that strengthens the diaphragm and deep belly. Best learned in person first.',
    how: ['Breathe in fully, then breathe out completely.', 'With empty lungs, drop your chin (jalandhara), draw the belly in and up (uddiyana), and lift the pelvic floor (mula).', 'Hold for the count.', 'Release the locks from the bottom up, then breathe in slowly.'],
    caution: 'Empty stomach only. Not for pregnancy, menstruation, high blood pressure, heart disease, hernia, ulcers or recent abdominal surgery.',
    plan: { type: 'cycle', minutes: 3, phases: [['in', 4], ['out', 6, { cue: 'All the way out' }], ['empty', 8, { cue: 'Chin, belly, pelvic floor' }], ['in', 4, { cue: 'Release slowly' }], ['out', 5], rest(5)] },
  },
  {
    id: 'murchha', name: 'Murchha', trad: 'Swooning breath', deva: 'मूर्च्छा', group: 'pranayama', goals: ['awareness'], level: 3, intense: true,
    short: 'One of the eight classical kumbhakas. Learn it with a teacher.',
    why: 'Listed here so the classical set is complete. It uses long retention with a chin lock until the mind goes faint, so its timer stays closed while safety is on. The timer keeps the hold short.',
    how: ['In the Hatha Yoga Pradipika it is the seventh of the eight kumbhakas.', 'The practitioner breathes in fully, holds with a firm chin lock, and breathes out very slowly.', 'The aim is a light, near-fainting stillness. That is exactly why it should not be done alone.'],
    caution: 'This practice can make you pass out. Best learned in person. Sit on the floor with nothing hard around you, never in or near water, and stop at the first sign of fading vision or dizziness. Not for pregnancy, heart disease, high or low blood pressure, epilepsy, or neck problems.',
    locked: true, visual: 'body', lengths: [1, 2, 3], plan: { type: 'cycle', minutes: 2, phases: [['in', 5, { cue: 'Slow and full', zone: 'chest' }], ['hold', 8, { cue: 'Chin down, stay light', zone: 'head' }], ['out', 10, { cue: 'Very slowly, chin still low', zone: 'chest' }], rest(10, 'Lift your head, breathe normally')] },
  },
  {
    id: 'plavini', name: 'Plavini', trad: 'Floating breath', deva: 'प्लाविनी', group: 'pranayama', goals: ['awareness'], level: 3, intense: true,
    short: 'The eighth classical kumbhaka. Learn it with a teacher.',
    why: 'Listed here so the classical set is complete. It involves swallowing air into the stomach, so its timer stays closed while safety is on.',
    how: ['Air is gulped into the stomach like water until the belly is full.', 'The texts say the yogi can then float on water like a lotus leaf.', 'The air is belched out afterwards.'],
    caution: 'Swallowed air can cause pain, bloating, reflux and vomiting. Best learned in person. Stop at any discomfort. Do this on dry land only, whatever the old texts say about floating. Not for pregnancy, hernia, ulcers, reflux or recent abdominal surgery.',
    locked: true, visual: 'body', lengths: [1, 2, 3], plan: { type: 'cycle', minutes: 1, phases: [['in', 3, { via: 'mouth', word: 'Sip air', cue: 'A small mouthful', to: 0.5, zone: 'head' }], ['hold', 2, { via: 'lips', word: 'Swallow', cue: 'Gulp it down like water', zone: 'belly' }], ['out', 4, { cue: 'Through the nose' }], rest(6, 'Breathe normally, belch if you need to')] },
  },

  // ------------------------------------------------------------------ wim hof
  {
    id: 'wim-hof-starter', name: 'Wim Hof, first rounds', group: 'wimhof', goals: ['energy'], level: 1, visual: 'beads', intense: true,
    short: 'Two shorter rounds to learn the feeling.',
    why: 'Fewer breaths and fewer rounds, so you can find out how your body responds.',
    how: ['Lie down somewhere soft, or sit with support.', 'Breathe in fully, then let go without forcing. Repeat for 20 breaths.', 'After the last breath out, stay empty until you feel the urge to breathe. Tap the screen.', 'Take one big recovery breath and hold it for 15 seconds.'],
    caution: WHM_CAUTION, plan: wimhof(2, 20),
  },
  {
    id: 'wim-hof', name: 'Wim Hof, classic', group: 'wimhof', goals: ['energy', 'focus'], level: 2, visual: 'beads', intense: true,
    short: '30 deep breaths, hold empty, recover. Three times.',
    why: 'The well-known protocol. Expect tingling, warmth and a very clear head afterwards. Your hold times are saved so you can see them change.',
    how: ['Lie down somewhere soft, or sit with support. Empty stomach is best.', 'Take 30 full breaths: all the way in, relaxed letting go.', 'After the last breath out, hold with empty lungs. Tap when you need to breathe.', 'Breathe in fully and hold for 15 seconds. That is one round.'],
    caution: WHM_CAUTION, plan: wimhof(3, 30),
  },
  {
    id: 'wim-hof-long', name: 'Wim Hof, deep', group: 'wimhof', goals: ['energy', 'awareness'], level: 3, visual: 'beads', intense: true,
    short: '40 breaths and four rounds, for regular practice.',
    why: 'A longer session once three rounds feel familiar. Holds usually lengthen with each round. Let them, and do not chase them.',
    how: ['Only when you know how the classic version affects you.', 'Same method, with 40 breaths and four rounds.', 'Stay lying down for a few minutes afterwards.'],
    caution: WHM_CAUTION, plan: wimhof(4, 40),
  },

  // ----------------------------------------------------------------- athletes
  {
    id: 'nasal-warm-up', name: 'Nasal warm-up', group: 'athlete', goals: ['energy', 'focus'], level: 1,
    short: 'Nose-only breathing that deepens as you move.',
    why: 'Opens the diaphragm and keeps your early effort honest. Do it while walking, cycling easily or mobilising.',
    how: ['Mouth closed the whole time.', 'Start your usual warm-up movement.', 'Follow the breath as it lengthens over three stages.', 'If you have to open your mouth, move more slowly.'],
    plan: { type: 'stages', minutes: 5, stages: [
      { name: 'Loosen', share: 0.3, phases: [['in', 2.5, { cue: 'Nose only' }], ['out', 2.5]] },
      { name: 'Deepen', share: 0.35, phases: [['in', 3, { cue: 'Low into the belly' }], ['out', 4]] },
      { name: 'Settle', share: 0.35, phases: [['in', 4, { cue: 'Wide ribs' }], ['out', 5]] }] },
  },
  {
    id: 'power-up', name: 'Pre-game power-up', group: 'athlete', goals: ['energy'], level: 2, visual: 'beads', intense: true,
    short: 'Fast, strong breaths to switch on before effort.',
    why: 'Raises arousal just before a lift, sprint or kick-off. Finish at least two minutes before you start.',
    how: ['Sit down for this one.', 'Take 15 quick, forceful breaths.', 'Fill up, hold briefly, then let go slowly.', 'Rest until your head is completely clear before you stand.'],
    caution: 'Not under a barbell, not on a bike and never before swimming or diving: fast breathing before a breath hold causes blackouts. ' + FAST_CAUTION,
    plan: { type: 'rounds', rounds: 2, breaths: 15, parts: [
      { repeat: 15, pulse: true, phases: [['in', 0.9, { cue: 'Fast and full' }], ['out', 0.8, { via: 'mouth', cue: 'Push it out' }]] },
      ['in', 3, { cue: 'Fill up' }], ['hold', 6, { cue: 'Tall and ready' }], ['out', 5], rest(20)] },
  },
  {
    id: 'steady-hands', name: 'Pre-start calm', group: 'athlete', goals: ['focus'], level: 1,
    short: 'Sighs, then a short box. For nerves on the start line.',
    why: 'Two or three big sighs take the edge off. The box then keeps you alert, not sleepy.',
    how: ['Stand or sit with your eyes on one fixed point.', 'Double breath in through the nose, long breath out through the mouth.', 'Then follow the even 3-second box until you are called.'],
    plan: { type: 'stages', minutes: 3, stages: [
      { name: 'Sigh', share: 0.35, phases: [['in', 2.5, { to: 0.8, cue: 'Through the nose' }], ['in', 1, { word: 'Top up', cue: 'One more sip' }], ['out', 6, { via: 'mouth', cue: 'Long, through the mouth' }]] },
      { name: 'Box', share: 0.65, phases: [['in', 3], ['hold', 3], ['out', 3], ['empty', 3]] }] },
  },
  {
    id: 'between-sets', name: 'Between sets', group: 'athlete', goals: ['focus'], level: 1,
    short: 'Bring your heart rate down before the next effort.',
    why: 'Long out-breaths help you recover faster between hard efforts, so the next set starts from a lower heart rate.',
    how: ['Hands on knees or behind your head, whichever opens your ribs.', 'In through the nose, out through pursed lips.', 'If you are still gasping, breathe freely for a few breaths first.'],
    lengths: [1, 2, 3], plan: { type: 'cycle', minutes: 2, phases: [['in', 3, { cue: 'Through the nose' }], ['out', 6, { via: 'mouth', cue: 'Pursed lips, slow' }]] },
  },
  {
    id: 'running-rhythm', name: 'Running rhythm 3:2', group: 'athlete', goals: ['energy', 'focus'], level: 1, visual: 'steps',
    short: 'In for three steps, out for two. Follow the ticks.',
    why: 'The odd count means you start the out-breath on alternating feet, a popular pattern with distance runners.',
    how: ['Set the tick to your own cadence, usually 160 to 180 steps a minute.', 'Breathe in for three steps, out for two.', 'Practise walking first. Keep the screen on and listen for the ticks.'],
    caution: 'Keep one ear free and watch the road, not the screen.',
    lengths: [3, 5, 10, 20, 30], plan: { type: 'cycle', minutes: 5, steps: true, phases: [['in', 3, { cue: 'Three steps' }], ['out', 2, { cue: 'Two steps' }]] },
  },
  {
    id: 'cool-down', name: 'Post-workout cool-down', group: 'athlete', goals: ['sleep', 'awareness'], level: 1, visual: 'body',
    short: 'Shift from effort into recovery.',
    why: 'Slowing your breath straight after training starts recovery while you are still on the mat.',
    how: ['Lie on your back with your calves on a bench or chair.', 'Breathe in and out through your nose.', 'Let the out-breath get longer through three stages.'],
    plan: { type: 'stages', minutes: 5, stages: [
      { name: 'Catch up', share: 0.25, phases: [['in', 3, { zone: 'chest' }], ['out', 4, { zone: 'chest' }]] },
      { name: 'Lengthen', share: 0.35, phases: [['in', 4, { zone: 'ribs' }], ['out', 6, { zone: 'ribs' }]] },
      { name: 'Drop', share: 0.4, phases: [['in', 4, { zone: 'belly' }], ['out', 8, { zone: 'belly', cue: 'Heavy into the floor' }]] }] },
  },
  {
    id: 'co2-table', name: 'CO₂ tolerance table', group: 'athlete', goals: ['focus'], level: 3, intense: true, visual: 'table',
    short: 'Same hold every round, less rest each time.',
    why: 'Teaches you to stay relaxed as the urge to breathe builds. Used by freedivers, fighters and endurance athletes, always on dry land.',
    how: ['Sit or lie down. Dry land only.', 'Choose a hold about half of your comfortable maximum.', 'Breathe normally in the rests. Do not hyperventilate.', 'The hold stays the same and the rest shrinks every round. Stop any time.'],
    caution: 'Never in water, even shallow water, even with a friend. ' + HOLD_CAUTION,
    plan: { type: 'table', rounds: 6, hold: 25, rests: [60, 50, 40, 30, 25, 20] },
  },
  {
    id: 'control-pause', name: 'Control pause test', group: 'athlete', goals: ['awareness'], level: 1,
    short: 'A one-minute check of your CO₂ tolerance.',
    why: 'Also called the BOLT score. It measures the time to your first urge to breathe, not your maximum. Test on waking and watch the trend.',
    how: ['Sit quietly and breathe normally for a few breaths.', 'After a normal breath out, pinch your nose.', 'Tap at the first clear urge to breathe. Do not push past it.', 'Your next breath should be calm. If it is a gasp, you held too long.'],
    caution: HOLD_CAUTION,
    plan: { type: 'rounds', rounds: 1, fixed: true, parts: [
      { repeat: 4, phases: [['in', 3, { to: 0.6, cue: 'Normal, quiet breath' }], ['out', 4, { cue: 'Normal, quiet breath' }]] },
      { retention: true, cue: 'Pinch your nose. Tap at the first urge' }, rest(10, 'Breathe calmly')] },
  },

  // --------------------------------------------------------------------- work
  {
    id: 'box-breathing', name: 'Box breathing', group: 'work', goals: ['focus'], level: 1, visual: 'box',
    short: 'Four equal sides: in, hold, out, hold.',
    why: 'Calm but alert. Used by people who have to think clearly under pressure, and easy to do at a desk without anyone noticing.',
    how: ['Sit with both feet on the floor.', 'In through the nose for four, hold for four, out for four, hold for four.', 'Trace the sides of the box with your eyes.', 'If the holds feel tense, choose the shorter pace.'],
    caution: 'Leave out the holds if you are pregnant or have high blood pressure.',
    plan: { type: 'cycle', minutes: 5, phases: [['in', 4], ['hold', 4, { cue: 'Full and still' }], ['out', 4], ['empty', 4, { cue: 'Empty and still' }]] },
  },
  {
    id: 'cyclic-sigh', name: 'Stress reset', trad: 'Cyclic sighing', group: 'work', goals: ['focus', 'sleep'], level: 1,
    short: 'Double breath in, long sigh out. Works in a minute.',
    why: 'The quickest way down from a stressful moment. In a 2023 Stanford study, five minutes a day improved mood and slowed breathing rate.',
    how: ['Breathe in through the nose until almost full.', 'Take a second short sip on top.', 'Let it all go slowly through the mouth.'],
    lengths: [1, 2, 3, 5], plan: { type: 'cycle', minutes: 1, phases: [['in', 3, { to: 0.8, cue: 'Through the nose' }], ['in', 1, { word: 'Top up', cue: 'One more sip' }], ['out', 7, { via: 'mouth', word: 'Sigh', cue: 'Slowly, through the mouth' }]] },
  },
  {
    id: 'before-meeting', name: 'Before a meeting', group: 'work', goals: ['focus'], level: 1,
    short: 'Two minutes to arrive composed.',
    why: 'A small pause and a longer breath out steadies your voice before you speak.',
    how: ['Put the phone or laptop aside, or mute the call.', 'In for four, pause for two, out for six.', 'On the last breath, decide the one thing you want from the meeting.'],
    lengths: [1, 2, 3, 5], plan: { type: 'cycle', minutes: 2, phases: [['in', 4], ['hold', 2, { word: 'Pause' }], ['out', 6, { cue: 'Drop your shoulders' }]] },
  },
  {
    id: 'deep-work', name: 'Deep work primer', group: 'work', goals: ['focus'], level: 1,
    short: 'Clear the last task, then lock in on the next.',
    why: 'Sighs to let go of what you were doing, then an even rhythm, then a box to sharpen up.',
    how: ['Close every tab you do not need, then start.', 'Follow three stages: clear, settle, sharpen.', 'When the bell goes, begin with the smallest next action.'],
    plan: { type: 'stages', minutes: 5, stages: [
      { name: 'Clear', share: 0.25, phases: [['in', 3, { to: 0.8 }], ['in', 1, { word: 'Top up' }], ['out', 7, { via: 'mouth', word: 'Sigh', cue: 'Let the last task go' }]] },
      { name: 'Settle', share: 0.35, phases: [['in', 5], ['out', 5]] },
      { name: 'Sharpen', share: 0.4, phases: [['in', 4], ['hold', 4], ['out', 4], ['empty', 4]] }] },
  },
  {
    id: 'afternoon-lift', name: 'Afternoon lift', group: 'work', goals: ['energy'], level: 1, visual: 'beads', intense: true,
    short: 'Three brisk rounds instead of a third coffee.',
    why: 'Short bursts of quick nasal breathing, each followed by slow ones, so you end up awake and not wired.',
    how: ['Sit tall at the front of your chair.', 'Take 12 brisk, light breaths through the nose.', 'Follow with two slow breaths.', 'Repeat for three rounds.'],
    caution: FAST_CAUTION,
    plan: { type: 'rounds', rounds: 3, breaths: 12, parts: [
      { repeat: 12, pulse: true, phases: [['in', 0.8, { cue: 'Light and quick' }], ['out', 0.8, { cue: 'Light and quick' }]] },
      { repeat: 2, phases: [['in', 4, { cue: 'Slow and full' }], ['out', 6]] }] },
  },
  {
    id: 'coherent', name: 'Coherent breathing', group: 'work', goals: ['focus', 'awareness', 'sleep'], level: 1,
    short: 'About five and a half breaths a minute.',
    why: 'Near this pace, heart rhythm and breathing fall into step and heart rate variability tends to peak. Good daily baseline practice.',
    how: ['Breathe in through the nose for five and a half seconds.', 'Breathe out for the same.', 'Light and effortless. You should barely hear it.'],
    plan: { type: 'cycle', minutes: 5, phases: [['in', 5.5, { cue: 'Light and low' }], ['out', 5.5, { cue: 'No push' }]] },
  },
  {
    id: 'log-off', name: 'Leave work at work', group: 'work', goals: ['awareness', 'sleep'], level: 1, visual: 'hum',
    short: 'A humming transition from desk to home.',
    why: 'Marks a clear end to the working day. The hum gives your mind something other than your inbox.',
    how: ['Close the laptop first.', 'Breathe in and hum the breath out for the first stage.', 'Then let the breath go quiet and long.'],
    plan: { type: 'stages', minutes: 5, stages: [
      { name: 'Hum it out', share: 0.5, phases: [['in', 4], ['out', 7, { via: 'lips', word: 'Hum', cue: 'Low, lips closed', hum: true }]] },
      { name: 'Go quiet', share: 0.5, phases: [['in', 4], ['out', 7, { cue: 'Silent and long' }]] }] },
  },

  // --------------------------------------------------------- rest & attention
  {
    id: '4-7-8', name: '4-7-8 breath', group: 'rest', goals: ['sleep'], level: 2,
    short: 'In for 4, hold for 7, out for 8.',
    why: 'A favourite for falling asleep. The long breath out does most of the work.',
    how: ['Rest the tip of your tongue behind your upper front teeth.', 'Breathe in through the nose for four.', 'Hold for seven.', 'Breathe out through the mouth with a soft whoosh for eight.', 'Four cycles are enough when you are new to it. Do no more than eight.'],
    caution: HOLD_CAUTION,
    plan: { type: 'cycle', cycles: 4, cycleOptions: [4, 6, 8], phases: [['in', 4, { cue: 'Through the nose' }], ['hold', 7, { cue: 'Easy, no strain' }], ['out', 8, { via: 'mouth', cue: 'Whoosh, through the mouth' }]] },
  },
  {
    id: 'sleep-descent', name: 'Sleep descent', group: 'rest', goals: ['sleep'], level: 1, dim: true,
    short: 'The breath slows down and the screen goes dark.',
    why: 'Starts where you are and stretches the out-breath bit by bit. The screen fades, so you can drift off before it ends.',
    how: ['Get into bed. Put the phone face up beside you.', 'Breathe through your nose and follow the sound, not the screen.', 'If you lose track, good.'],
    lengths: [5, 10, 15, 20, 30], plan: { type: 'stages', minutes: 10, stages: [
      { name: 'Arrive', share: 0.2, phases: [['in', 4], ['out', 4]] }, { name: 'Loosen', share: 0.25, phases: [['in', 4], ['out', 6]] },
      { name: 'Sink', share: 0.25, phases: [['in', 4], ['out', 7]] }, { name: 'Drift', share: 0.3, phases: [['in', 4], ['out', 8]] }] },
  },
  {
    id: 'body-scan', name: 'Breathing body scan', group: 'rest', goals: ['sleep', 'awareness'], level: 1, visual: 'body', dim: true,
    short: 'Send each breath to a different part of the body.',
    why: 'Pairs slow breathing with moving attention from your feet to your face. Good when you are tired but still tense.',
    how: ['Lie down with your arms a little away from your body.', 'Breathe in and notice the place named on screen.', 'Breathe out and let that place get heavy.'],
    lengths: [5, 10, 15, 20], plan: { type: 'cycle', minutes: 10, phases: [['in', 4], ['out', 7]],
      scan: [['Feet', 'legs'], ['Calves and knees', 'legs'], ['Thighs', 'legs'], ['Hips', 'belly'], ['Belly', 'belly'], ['Ribs and back', 'ribs'], ['Chest', 'chest'], ['Hands and arms', 'arms'], ['Shoulders', 'chest'], ['Neck and jaw', 'head'], ['Eyes and forehead', 'head'], ['Your whole body', 'all']] },
  },
  {
    id: 'breath-counting', name: 'Breath counting', trad: 'Susokukan', group: 'rest', goals: ['awareness', 'focus'], level: 2, visual: 'body',
    short: 'Count nine breaths in your head. See if you drift.',
    why: 'A simple attention trainer. The app counts along silently and tells you whether your count was right.',
    how: ['Breathe naturally with your eyes soft.', 'Tap "Breath" on each out-breath for breaths one to eight, counting in your head.', 'On the ninth, tap "Nine" instead, then start again from one.', 'If you lose count, tap "Lost it". Noticing is the skill.'],
    lengths: [3, 5, 10], plan: { type: 'count', minutes: 5 },
  },
  {
    id: 'watching', name: 'Watching the breath', trad: 'Anapana', group: 'rest', goals: ['awareness'], level: 1, visual: 'body',
    short: 'No pacing, no counting. Just notice.',
    why: 'Plain breath awareness, the starting point of many meditation traditions.',
    how: ['Sit so you can be still.', 'Feel the breath at the edge of your nostrils.', 'Do not change it. When you wander, return.', 'A bell sounds every two minutes.'],
    plan: { type: 'open', minutes: 10, bell: 120, cue: 'Feel it at the nostrils' },
  },
];

export const ROUTINES = {
  everyday: { name: 'Everyday', steps: [['Morning', 'dirgha', 3], ['Midday', 'coherent', 5], ['Night', '4-7-8']] },
  pranayama: { name: 'Pranayama practice', steps: [['Open', 'bhastrika'], ['Cleanse', 'kapalabhati'], ['Balance', 'anulom-vilom', 5], ['Quieten', 'bhramari', 3], ['Close', 'pranav', 3]] },
  athlete: { name: 'Athlete', steps: [['On waking', 'control-pause'], ['Warm-up', 'nasal-warm-up', 5], ['Between sets', 'between-sets', 2], ['After training', 'cool-down', 5]] },
  work: { name: 'Working professional', steps: [['Before you start', 'deep-work', 5], ['Before a call', 'before-meeting', 2], ['Mid-afternoon', 'afternoon-lift'], ['Closing the laptop', 'log-off', 5]] },
  wimhof: { name: 'Wim Hof mornings', steps: [['Morning', 'wim-hof'], ['Evening', 'cool-down', 5]] },
};

// What the home screen offers first for each goal.
export const PICKS = {
  energy: ['wim-hof', 'kapalabhati', 'afternoon-lift', 'power-up'],
  focus: ['box-breathing', 'deep-work', 'anulom-vilom', 'before-meeting'],
  awareness: ['dirgha', 'breath-counting', 'nadi-shodhana', 'watching'],
  sleep: ['sleep-descent', '4-7-8', 'bhramari', 'body-scan'],
};

export const LEVELS = ['', 'Beginner', 'Some practice', 'Advanced'];
