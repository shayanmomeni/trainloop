// Trainloop program data — WAR MODE v4.1
// To change the program: edit this file only.
// loadType:         'stack' | 'plate' | 'dumbbell' | 'bodyweight'
// progressionMode:  'linear' | 'reps_first' | 'hold' | 'auto'
//                   linear     = bump weight on any clean session
//                   reps_first = conservative; bump weight only after 2 clean in a row (default)
//                   hold       = never bump weight, only nudge reps (default for bodyweight)
//                   auto       = resolves via active block phase
//                                  bulk/strength → linear
//                                  cut/maintenance/recomp → reps_first
;(() => {
  window.TL = window.TL || {};

  // WAR MODE v4.1 — aggressive cut 08–26 Jul 2026. 6 training days, Friday rest,
  // max 60 min/session, ABS FIRST every session. Own the weight for 10–12 clean
  // reps at RIR 1–2; failure banned except the last isolation set. Rest 2–3 min
  // on compounds, 60–90s on isolations.
  window.TL.PROGRAM = {
    saturday: {
      code: 'push-a', label: 'PUSH A', title: 'Upper chest + shoulders',
      exercises: [
        { id: 'push-a-1', code: '3008', name: 'Abdominal Crunch Machine', sets: 3, repsMin: 10, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'core', warmup: false, note: 'ABS FIRST. Weighted — progress load at 3×15 clean.', progressionMode: 'reps_first' },
        { id: 'push-a-2', code: '4329', name: 'Pure Kraft Incline Chest Press Dual', sets: 4, repsMin: 6, repsMax: 10, rest: '2-3 min', loadType: 'plate', bodyPart: 'chest', warmup: true, note: 'TOP PRIORITY. Full ramp-up 50/70/85%.', progressionMode: 'reps_first' },
        { id: 'push-a-3', code: '3022', name: 'Butterfly', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'chest', warmup: false, note: '1-sec squeeze.', progressionMode: 'reps_first' },
        { id: 'push-a-4', code: '4363', name: 'Pure Kraft Strong Shoulder Press Dual', sets: 3, repsMin: 8, repsMax: 12, rest: '2 min', loadType: 'plate', bodyPart: 'shoulders', warmup: false, note: 'Moderate load. Ribs down, stop if back talks.', progressionMode: 'reps_first' },
        { id: 'push-a-5', code: 'DB', name: 'DB Lateral Raise', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'dumbbell', bodyPart: 'shoulders', warmup: false, note: 'Pause at top.', progressionMode: 'reps_first' },
        { id: 'push-a-6', code: 'CBL', name: 'Triceps Pushdown (cable)', sets: 2, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'stack', bodyPart: 'triceps', warmup: false, note: '', progressionMode: 'reps_first' },
        { id: 'push-a-7', code: 'DB', name: 'DB Wrist Curl', sets: 2, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', bodyPart: 'forearms', warmup: false, note: 'Flexors. Full ROM.', progressionMode: 'reps_first' },
      ]
    },
    sunday: {
      code: 'pull-a', label: 'PULL A', title: 'Lat width + rear delts',
      exercises: [
        { id: 'pull-a-1', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 15, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'ABS FIRST.', progressionMode: 'hold' },
        { id: 'pull-a-2', code: 'BW', name: 'Pull-ups', sets: 3, repsMin: 4, repsMax: 10, rest: '2-3 min', loadType: 'bodyweight', bodyPart: 'back', warmup: true, note: 'AMRAP quality. Alternate wide/neutral weekly.', progressionMode: 'hold' },
        { id: 'pull-a-3', code: '3044', name: 'Dual Lat Pulldown', sets: 3, repsMin: 8, repsMax: 12, rest: '2 min', loadType: 'stack', bodyPart: 'back', warmup: false, note: 'Width priority.', progressionMode: 'reps_first' },
        { id: 'pull-a-4', code: '4340', name: 'Pure Kraft High Row Dual', sets: 3, repsMin: 8, repsMax: 10, rest: '2 min', loadType: 'plate', bodyPart: 'back', warmup: false, note: 'Chest-supported.', progressionMode: 'reps_first' },
        { id: 'pull-a-5', code: 'CBL', name: 'Single-arm Cable Rear Delt Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Per arm. Replaces reverse fly.', progressionMode: 'reps_first' },
        { id: 'pull-a-6', code: '4366', name: 'Pure Kraft Biceps Overhead', sets: 3, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'plate', bodyPart: 'biceps', warmup: false, note: 'Long head emphasis.', progressionMode: 'reps_first' },
        { id: 'pull-a-7', code: 'BW', name: 'Dead Hang', sets: 2, repsMin: 20, repsMax: 30, rest: '60s', loadType: 'bodyweight', bodyPart: 'forearms', warmup: false, note: 'Seconds. Grip + decompression.', progressionMode: 'hold' },
      ]
    },
    monday: {
      code: 'legs-a', label: 'LEGS A', title: 'Quad focus',
      exercises: [
        { id: 'legs-a-1', code: '3008', name: 'Abdominal Crunch Machine', sets: 3, repsMin: 10, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'core', warmup: false, note: 'ABS FIRST.', progressionMode: 'reps_first' },
        { id: 'legs-a-2', code: '4023', name: 'Pure Kraft 45° Linear Leg Press', sets: 4, repsMin: 8, repsMax: 12, rest: '2-3 min', loadType: 'plate', bodyPart: 'legs', warmup: true, note: 'THE quad lift. Full ramp-up.', progressionMode: 'reps_first' },
        { id: 'legs-a-3', code: '3001', name: 'Leg Extension', sets: 3, repsMin: 12, repsMax: 15, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: '1-sec squeeze.', progressionMode: 'reps_first' },
        { id: 'legs-a-4', code: '3003', name: 'Seated Leg Curl', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: '3-sec eccentric.', progressionMode: 'reps_first' },
        { id: 'legs-a-5', code: '3018', name: 'Standing Calf Raise', sets: 4, repsMin: 8, repsMax: 12, rest: '60s', loadType: 'stack', bodyPart: 'calves', warmup: false, note: 'Pause at stretch.', progressionMode: 'reps_first' },
      ]
    },
    tuesday: {
      code: 'push-b', label: 'PUSH B', title: 'Chest volume + side delts',
      exercises: [
        { id: 'push-b-1', code: 'BW', name: "Captain's Chair Leg Raise", sets: 3, repsMin: 8, repsMax: 15, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'ABS FIRST.', progressionMode: 'hold' },
        { id: 'push-b-2', code: 'DB', name: 'DB Flat Bench Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2 min', loadType: 'dumbbell', bodyPart: 'chest', warmup: true, note: 'Ramp-up.', progressionMode: 'reps_first' },
        { id: 'push-b-3', code: 'BW', name: 'Parallel Bar Dips', sets: 3, repsMin: 5, repsMax: 10, rest: '2 min', loadType: 'bodyweight', bodyPart: 'chest', warmup: false, note: 'Lean forward, lower chest.', progressionMode: 'hold' },
        { id: 'push-b-4', code: '3014', name: 'Chest Crossover', sets: 3, repsMin: 12, repsMax: 15, rest: '75s', loadType: 'stack', bodyPart: 'chest', warmup: false, note: '1-sec inner-chest squeeze at peak.', progressionMode: 'reps_first' },
        { id: 'push-b-5', code: 'DB', name: 'Seated DB Lateral Raise', sets: 3, repsMin: 15, repsMax: 20, rest: '60s', loadType: 'dumbbell', bodyPart: 'shoulders', warmup: false, note: '', progressionMode: 'reps_first' },
        { id: 'push-b-6', code: 'DB', name: 'Overhead DB Triceps Extension', sets: 2, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'dumbbell', bodyPart: 'triceps', warmup: false, note: '', progressionMode: 'reps_first' },
      ]
    },
    wednesday: {
      code: 'pull-b', label: 'PULL B', title: 'Thickness + rear delts + traps',
      exercises: [
        { id: 'pull-b-1', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 15, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'ABS FIRST.', progressionMode: 'hold' },
        { id: 'pull-b-2', code: '3045', name: 'Dual Seated Row (chest support)', sets: 4, repsMin: 8, repsMax: 10, rest: '2 min', loadType: 'stack', bodyPart: 'back', warmup: true, note: 'Ramp-up. Replaces T-bar.', progressionMode: 'reps_first' },
        { id: 'pull-b-3', code: 'CBL', name: 'Close-Grip Lat Pulldown', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'back', warmup: false, note: '', progressionMode: 'reps_first' },
        { id: 'pull-b-4', code: 'CBL', name: 'Single-arm Cable Rear Delt Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Per arm.', progressionMode: 'reps_first' },
        { id: 'pull-b-5', code: 'DB', name: 'DB Shrugs', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'dumbbell', bodyPart: 'back', warmup: false, note: 'Straight up, 1-sec hold, no rolling.', progressionMode: 'reps_first' },
        { id: 'pull-b-6', code: '3010', name: 'Biceps Curl', sets: 3, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'stack', bodyPart: 'biceps', warmup: false, note: '', progressionMode: 'reps_first' },
        { id: 'pull-b-7', code: 'DB', name: 'DB Reverse Wrist Curl', sets: 2, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', bodyPart: 'forearms', warmup: false, note: 'Extensors. Light.', progressionMode: 'reps_first' },
      ]
    },
    thursday: {
      code: 'legs-b', label: 'LEGS B', title: 'Glute + hamstring',
      exercises: [
        { id: 'legs-b-1', code: '3008', name: 'Abdominal Crunch Machine', sets: 3, repsMin: 10, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'core', warmup: false, note: 'ABS FIRST.', progressionMode: 'reps_first' },
        { id: 'legs-b-2', code: '4352', name: 'Pure Kraft Booty Booster', sets: 4, repsMin: 10, repsMax: 12, rest: '2 min', loadType: 'plate', bodyPart: 'legs', warmup: true, note: 'Ramp-up. 1-sec glute squeeze.', progressionMode: 'reps_first' },
        { id: 'legs-b-3', code: '3002', name: 'Lying Leg Curl', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: '', progressionMode: 'reps_first' },
        { id: 'legs-b-4', code: '3028', name: 'Abduction Machine', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: 'LEAN TORSO FORWARD 30°.', progressionMode: 'reps_first' },
        { id: 'legs-b-5', code: '3027', name: 'Seated Calf Press', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'calves', warmup: false, note: '3-sec stretch.', progressionMode: 'reps_first' },
      ]
    },
    friday: { code: 'rest', label: 'REST', title: 'Rest day', isRest: true, exercises: [] },
  };

  window.TL.DAY_ORDER = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

  window.TL.EFFORT_LEVELS = [
    { id: 'easy',   label: 'Easy',  sub: '3+ in tank',  cls: 'easy' },
    { id: 'good',   label: 'Good',  sub: '1-2 in tank', cls: 'good' },
    { id: 'limit',  label: 'Limit', sub: '0 in tank',   cls: 'limit' },
    { id: 'failed', label: 'Fail',  sub: 'broke form',  cls: 'fail' },
  ];

  // 12-minute daily mobility routine. priority=true items drive the streak:
  // a day "counts" for the streak only if every priority item is checked.
  window.TL.HOME_ROUTINE = [
    { id: 'couch-stretch', name: 'Couch Stretch',  detail: '90 sec each side',    priority: true },
    { id: 'pigeon-pose',   name: 'Pigeon Pose',    detail: '60 sec each side' },
    { id: 'glute-bridge',  name: 'Glute Bridge',   detail: '2 × 15' },
    { id: 'dead-bug',      name: 'Dead Bug',       detail: '2 × 10 each side',    priority: true },
    { id: 'cat-cow',       name: 'Cat-Cow',        detail: '10 reps' },
    { id: 'wall-sit',      name: 'Wall Sit',       detail: '30-60 sec (optional)' },
  ];
})();
