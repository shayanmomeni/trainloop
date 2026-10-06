// Synthetic v1 blob in the exact shape documented in docs/00-audit.md §4.2.
// Built, not recorded: Shayan's real export is not in the repo. Used by the
// migration test and by the dev-only seed (?devseed=1) to exercise the
// migration screen without real data.
import type { V1Data } from '../v1-to-v2';

const SAT_16_MAY = { // Beach Body Cut v3, Saturday ids sat-*
  date: '2026-05-16', day: 'saturday', blockId: 'block_2026_05_16', programRef: 'cut_v3', startTime: 1778950800000,
  completed: true, completedAt: 1778955000000,
  exercises: [
    { id: 'sat-1', loadType: 'stack', warmups: [null, null, null], sets: [{ weight: 50, reps: 12, effort: 'good' }, { weight: 50, reps: 12, effort: 'good' }, { weight: 50, reps: 11, effort: 'limit' }] },
    { id: 'sat-2', loadType: 'stack', warmups: [{ weight: 20, reps: 8 }, { weight: 30, reps: 5 }, { weight: 35, reps: 3 }], sets: [{ weight: 40, reps: 8, effort: 'good' }, { weight: 40, reps: 8, effort: 'good' }, { weight: 40, reps: 7, effort: 'limit' }, { weight: 40, reps: 6, effort: 'failed' }] },
    { id: 'sat-3', loadType: 'stack', warmups: [null, null, null], sets: [null, null, null] },   // skipped
  ],
  garmin: { duration: 62, avgHr: 128, maxHr: 161, calories: 410, zone4Pct: 0, recoveryHr: 0, notes: 'felt strong' },
};

const WED_20_MAY_SWAP = {
  date: '2026-05-20', day: 'wednesday', blockId: 'block_2026_05_16', programRef: 'cut_v3', startTime: 1779296400000, completed: true,
  exercises: [
    { id: 'wed-1', loadType: 'stack', warmups: [null, null, null], sets: [{ weight: 30, reps: 12, effort: 'easy' }] },
    { id: 'wed-2', loadType: 'stack', warmups: [null, null, null], sets: [{ weight: 25, reps: 10, effort: 'good' }, { weight: 25, reps: 10, effort: 'good' }],
      replacement: { customName: 'Cable Row (single)', loadType: 'stack', bodyPart: 'back', slug: 'cable-row-single' } },
  ],
  garmin: null,
};

const SAT_11_JUL_WARMODE = {   // WAR MODE ids push-a-*
  date: '2026-07-11', day: 'saturday', blockId: 'block_2026_07_08', programRef: 'cut_v3', startTime: 1783785600000, completed: true, completedAt: 1783789000000,
  exercises: [
    { id: 'push-a-1', loadType: 'stack', warmups: [null, null, null], sets: [{ weight: 55, reps: 15, effort: 'good' }, { weight: 55, reps: 15, effort: 'good' }, { weight: 55, reps: 14, effort: 'limit' }] },
    { id: 'push-a-2', loadType: 'plate', warmups: [{ weight: 22.5, reps: 8 }, null, null], sets: [{ weight: 45, reps: 9, effort: 'good' }, { weight: 45, reps: 8, effort: 'good' }, { weight: 45, reps: 8, effort: 'limit' }, { weight: 45, reps: 7, effort: 'limit' }] },
  ],
  extras: [
    { id: 'push-a-extra-1', code: 'ADD', name: 'Hammer Curl', loadType: 'dumbbell', bodyPart: 'biceps', slug: 'hammer-curl', targetSets: 3, repsMin: 8, repsMax: 12, rest: '90s', warmup: false, note: '',
      sets: [{ weight: 14, reps: 12, effort: 'good' }, { weight: 14, reps: 11, effort: 'limit' }, null], warmups: [null, null, null] },
  ],
  garmin: { duration: 58, avgHr: 131, maxHr: 166, calories: 390 },
};

const PHANTOM = { date: '2026-07-12', day: 'sunday', blockId: 'block_2026_07_08', programRef: 'cut_v3', startTime: null,
  exercises: [{ id: 'pull-a-1', loadType: 'bodyweight', warmups: [null, null, null], sets: [null, null, null] }], garmin: null };

export function makeV1Sample(): V1Data {
  return {
    version: 2, savedAt: 1786000000000,
    profile: { name: 'Shayan', age: 34, heightCm: 178 },
    sessions: {
      '2026-05-16:saturday': SAT_16_MAY as V1Data['sessions'] extends Record<string, infer S> ? S : never,
      '2026-05-20:wednesday': WED_20_MAY_SWAP as never,
      '2026-07-11:saturday': SAT_11_JUL_WARMODE as never,
      '2026-07-12:sunday': PHANTOM as never,
    },
    restDays: { '2026-05-17:sunday': { date: '2026-05-17', day: 'sunday', blockId: 'block_2026_05_16', activity: 'walking', duration: 45, steps: 6500, avgHr: 105, calories: 220, homeRoutine: true, notes: '' } },
    history: {
      'sat-1': [{ date: '2026-05-16', loadType: 'stack', sets: SAT_16_MAY.exercises[0]!.sets }],
      'sat-2': [{ date: '2026-05-16', loadType: 'stack', sets: SAT_16_MAY.exercises[1]!.sets }],
      'wed-1': [{ date: '2026-05-20', loadType: 'stack', sets: [{ weight: 30, reps: 12, effort: 'easy' }] }],
      'replacement:cable-row-single': [{ date: '2026-05-20', loadType: 'stack', sets: [], replacement: true }],
      'push-a-1': [{ date: '2026-07-11', loadType: 'stack', sets: [] }],
      'push-a-2': [{ date: '2026-07-11', loadType: 'plate', sets: [] }],
      'replacement:hammer-curl': [{ date: '2026-07-11', loadType: 'dumbbell', sets: [], replacement: true, added: true }],
      'ghost-id': [{ date: '2026-04-01', loadType: 'stack', sets: [{ weight: 1, reps: 1, effort: 'good' }] }],
    },
    dailyMetrics: { '2026-05-17': { date: '2026-05-17', activeKcal: 650, totalKcal: 2400, steps: 8200, restingHr: 58, hrvStatus: 'balanced', bodyBattery: 72, sleepHours: 7.2, caloriesEaten: 1850, notes: '' } },
    blocks: {
      block_2026_05_16: { id: 'block_2026_05_16', name: 'Beach Body Cut v3', phase: 'cut', startDate: '2026-05-16', endDate: null, programRef: 'cut_v3', goal: '75kg @ 12% BF', notes: '' },
      block_2026_07_08: { id: 'block_2026_07_08', name: 'WAR MODE v4.1', phase: 'cut', startDate: '2026-07-08', endDate: '2026-07-26', programRef: 'cut_v3', goal: '76.7kg @ ~13.5%', notes: '' },
    },
    programs: {},
    measurements: {
      '2026-05-16': { date: '2026-05-16', weightKg: 81.2, bodyFatPct: 16, skeletalMuscleKg: null, waistCm: 88, frontPhotoBase64: 'data:image/jpeg;base64,/9j/4AAQ', sidePhotoBase64: null, notes: '', blockId: 'block_2026_05_16' },
      '2026-05-23': { date: '2026-05-23', weightKg: 80.4, bodyFatPct: null, skeletalMuscleKg: null, waistCm: 87.5, frontPhotoBase64: null, sidePhotoBase64: null, notes: 'post-cheat', blockId: 'block_2026_05_16' },
      '2026-05-30': { date: '2026-05-30', weightKg: null, bodyFatPct: null, skeletalMuscleKg: null, waistCm: 87, frontPhotoBase64: null, sidePhotoBase64: null, notes: 'waist only', blockId: 'block_2026_05_16' },
    },
    homeRoutine: { '2026-05-17': { items: { 'couch-stretch': 1779000000000, 'dead-bug': 1779000100000 } } },
    bannerState: {}, seedFlags: { warModeV41: true },
  };
}
