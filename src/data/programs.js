// Trainloop program data — Shayan v3 Final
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

  window.TL.PROGRAM = {
    saturday: {
      code: 'SAT', label: 'PUSH', title: 'Chest Day',
      exercises: [
        { id: 'sat-1', code: '3042', name: 'Dual Incline Chest Press', sets: 4, repsMin: 6, repsMax: 10, rest: '2-3 min', loadType: 'stack', bodyPart: 'chest', warmup: true, note: 'Top priority — upper chest. WARM UP FULLY.', progressionMode: 'reps_first' },
        { id: 'sat-2', code: '3041', name: 'Dual Chest Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2 min', loadType: 'stack', bodyPart: 'chest', warmup: false, note: 'Mid chest. 1 light feeler then work.', progressionMode: 'reps_first' },
        { id: 'sat-3', code: '3014', name: 'Chest Crossover', sets: 2, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', bodyPart: 'chest', warmup: false, note: 'Stretch focus. Slow eccentric.', progressionMode: 'reps_first' },
        { id: 'sat-4', code: '3050', name: 'Shoulder Lateral Raise', sets: 4, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Pause 1 sec at top.', progressionMode: 'reps_first' },
        { id: 'sat-5', code: 'CBL', name: 'Cable Lateral (1-arm)', sets: 2, repsMin: 15, repsMax: 20, rest: '60s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Drop set on last set.', progressionMode: 'reps_first' },
        { id: 'sat-6', code: '4335', name: 'Triceps Dip Dual', sets: 2, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', bodyPart: 'triceps', warmup: false, note: 'Direct triceps.', progressionMode: 'reps_first' },
        { id: 'sat-7', code: '3008', name: 'Abdominal Crunch', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'core', warmup: false, note: 'Progressive overload.', progressionMode: 'reps_first' },
        { id: 'sat-8', code: 'DB', name: 'Wrist Curl', sets: 3, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', bodyPart: 'forearms', warmup: false, note: 'Flexors. Full ROM.', progressionMode: 'reps_first' },
      ]
    },
    sunday: {
      code: 'SUN', label: 'PULL', title: 'Lat Width + Rear Delts',
      exercises: [
        { id: 'sun-1', code: '3044', name: 'Dual Lat Pulldown', sets: 4, repsMin: 8, repsMax: 12, rest: '2-3 min', loadType: 'stack', bodyPart: 'back', warmup: true, note: 'Width priority. Neutral wide grip.', progressionMode: 'reps_first' },
        { id: 'sun-2', code: '4340', name: 'High Row Dual', sets: 3, repsMin: 6, repsMax: 10, rest: '2 min', loadType: 'plate', bodyPart: 'back', warmup: false, note: 'Chest-supported = back safe.', progressionMode: 'reps_first' },
        { id: 'sun-3', code: '3012', name: 'Pull Over Machine', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'back', warmup: false, note: 'Long stretch. Lats only.', progressionMode: 'reps_first' },
        { id: 'sun-4', code: '3025', name: 'Butterfly Reverse', sets: 4, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Rear delts. Squeeze 1 sec.', progressionMode: 'reps_first' },
        { id: 'sun-5', code: '4366', name: 'Biceps Overhead', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', bodyPart: 'biceps', warmup: false, note: 'Long head emphasis.', progressionMode: 'reps_first' },
        { id: 'sun-6', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'AMRAP. Lower abs.', progressionMode: 'hold' },
        { id: 'sun-7', code: 'DB', name: 'Reverse Wrist Curl', sets: 3, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', bodyPart: 'forearms', warmup: false, note: 'Extensors. Light.', progressionMode: 'reps_first' },
      ]
    },
    monday: {
      code: 'MON', label: 'LEGS A', title: 'Quad Day',
      exercises: [
        { id: 'mon-1', code: '4159', name: 'Hackenschmidt', sets: 4, repsMin: 6, repsMax: 10, rest: '2-3 min', loadType: 'plate', bodyPart: 'legs', warmup: true, note: 'Main quad lift. Deep range.', progressionMode: 'reps_first' },
        { id: 'mon-2', code: '3001', name: 'Leg Extension', sets: 3, repsMin: 12, repsMax: 15, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: '1-sec squeeze at top.', progressionMode: 'reps_first' },
        { id: 'mon-3', code: '3003', name: 'Seated Leg Curl', sets: 4, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: 'Slow 3-sec eccentric.', progressionMode: 'reps_first' },
        { id: 'mon-4', code: '3018', name: 'Standing Calf Raise', sets: 4, repsMin: 8, repsMax: 12, rest: '60s', loadType: 'stack', bodyPart: 'calves', warmup: false, note: 'Full stretch. 1-sec pause.', progressionMode: 'reps_first' },
        { id: 'mon-5', code: 'BW', name: 'Dead Bug', sets: 3, repsMin: 8, repsMax: 8, rest: '45s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: '8/side. Low back FLAT.', progressionMode: 'hold' },
        { id: 'mon-6', code: 'BW', name: 'Hollow Body Hold', sets: 3, repsMin: 30, repsMax: 45, rest: '45s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'Seconds. Low back flat.', progressionMode: 'hold' },
      ]
    },
    wednesday: {
      code: 'WED', label: 'UPPER', title: 'Shoulders + Arms Specialty',
      exercises: [
        { id: 'wed-1', code: '3042', name: 'Dual Incline Chest Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2-3 min', loadType: 'stack', bodyPart: 'chest', warmup: true, note: 'Upper chest hit #2.', progressionMode: 'reps_first' },
        { id: 'wed-2', code: '3041', name: 'Dual Chest Press', sets: 3, repsMin: 10, repsMax: 12, rest: '2 min', loadType: 'stack', bodyPart: 'chest', warmup: false, note: 'Mid chest hit #2.', progressionMode: 'reps_first' },
        { id: 'wed-3', code: 'DB', name: 'Dumbbell Lateral Raise', sets: 3, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'dumbbell', bodyPart: 'shoulders', warmup: false, note: 'Slight forward lean.', progressionMode: 'reps_first' },
        { id: 'wed-4', code: 'CBL', name: 'Cable Lateral (drop set)', sets: 1, repsMin: 15, repsMax: 20, rest: '0s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: '1 set + drop to 60%.', progressionMode: 'reps_first' },
        { id: 'wed-5', code: 'CBL', name: 'Cable Face Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'shoulders', warmup: false, note: 'Rope, high. Rear delts.', progressionMode: 'reps_first' },
        { id: 'wed-6', code: '4355', name: 'Biceps Curl Dual', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', bodyPart: 'biceps', warmup: false, note: 'Strict reps.', progressionMode: 'reps_first' },
        { id: 'wed-7', code: 'DB', name: 'Hammer Curl', sets: 2, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'dumbbell', bodyPart: 'biceps', warmup: false, note: 'Brachialis = arm thickness.', progressionMode: 'reps_first' },
        { id: 'wed-8', code: '3011', name: 'Triceps Extension', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'stack', bodyPart: 'triceps', warmup: false, note: 'Full ROM.', progressionMode: 'reps_first' },
        { id: 'wed-9', code: 'BW', name: 'Hanging Leg Raise', sets: 2, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'AMRAP.', progressionMode: 'hold' },
      ]
    },
    thursday: {
      code: 'THU', label: 'LEGS B', title: 'Glutes + Hams',
      exercises: [
        { id: 'thu-1', code: '4023', name: '45° Linear Leg Press', sets: 4, repsMin: 10, repsMax: 12, rest: '2-3 min', loadType: 'plate', bodyPart: 'legs', warmup: true, note: 'Feet close, deep. Glute emphasis.', progressionMode: 'reps_first' },
        { id: 'thu-2', code: '4352', name: 'Booty Booster', sets: 4, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'plate', bodyPart: 'legs', warmup: false, note: 'Squeeze top hard.', progressionMode: 'reps_first' },
        { id: 'thu-3', code: '3028', name: 'Abduction Machine', sets: 3, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: 'LEAN FORWARD 30°.', progressionMode: 'reps_first' },
        { id: 'thu-4', code: '3002', name: 'Lying Leg Curl', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', bodyPart: 'legs', warmup: false, note: 'Hamstring hit #2.', progressionMode: 'reps_first' },
        { id: 'thu-5', code: '3027', name: 'Seated Calf Press', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', bodyPart: 'calves', warmup: false, note: 'Slow 3-sec stretch.', progressionMode: 'reps_first' },
        { id: 'thu-6', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', bodyPart: 'core', warmup: false, note: 'AMRAP.', progressionMode: 'hold' },
      ]
    },
    tuesday: { code: 'TUE', label: 'REST', title: 'Rest Day', isRest: true, exercises: [] },
    friday:  { code: 'FRI', label: 'REST', title: 'Rest Day', isRest: true, exercises: [] },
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
