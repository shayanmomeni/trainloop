// Muscle-group heuristic for v7 files that carry no `muscles` (ADR-19). Ported
// and extended from v1 StatsTab.bodyPartOf. v1 `bodyPart` values are mapped
// too so recovered programs keep their explicit assignment.
import type { MuscleGroup } from './types';
import { MUSCLE_GROUPS } from './types';

const V1_BODY_PART: Record<string, MuscleGroup[]> = {
  chest: ['chest'], back: ['back'], shoulders: ['shoulders'], biceps: ['biceps'], triceps: ['triceps'],
  legs: ['quads'], calves: ['calves'], core: ['core'], forearms: ['forearms'], other: ['other'],
};

export function musclesFromV1BodyPart(bp: unknown): MuscleGroup[] | null {
  if (typeof bp !== 'string') return null;
  return V1_BODY_PART[bp.toLowerCase()] ?? null;
}

export function isMuscleGroup(x: unknown): x is MuscleGroup {
  return typeof x === 'string' && (MUSCLE_GROUPS as readonly string[]).includes(x);
}

export function guessMuscles(name: string): MuscleGroup[] {
  const n = name.toLowerCase();
  if (/wrist|dead hang|farmer|gripper|grip crush/.test(n)) return ['forearms'];
  if (/lateral raise|shoulder press|overhead press|face pull|rear delt|reverse fly|reverse butterfly|upright row/.test(n)) return ['shoulders'];
  if (/shrug/.test(n)) return ['back'];
  if (/tricep|pushdown|skull|dip/.test(n)) return n.includes('dip') ? ['chest', 'triceps'] : ['triceps'];
  if (/bicep|curl/.test(n) && !/leg curl|wrist/.test(n)) return ['biceps'];
  // Rows/pulldowns before chest: "Chest-supported Row" is a back exercise.
  if (/pull-?up|pulldown|\brow\b|\blat\b|pullover|chin-?up/.test(n)) return ['back'];
  if (/chest|crossover|butterfly|pec|bench|incline press|fly/.test(n)) return ['chest'];
  if (/calf/.test(n)) return ['calves'];
  if (/leg curl|hamstring|rdl|romanian|good morning|nordic/.test(n)) return ['hamstrings'];
  if (/hip thrust|glute|booty|abduction|kickback/.test(n)) return ['glutes'];
  if (/squat|leg press|leg extension|hack|lunge|split squat|bulgarian/.test(n)) return ['quads'];
  if (/crunch|leg raise|dead bug|hollow|plank|ab |abs|abdominal/.test(n)) return ['core'];
  return ['other'];
}
