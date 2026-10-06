import { describe, expect, it } from 'vitest';
import { guessMuscles, musclesFromV1BodyPart } from './muscles';

describe('guessMuscles', () => {
  it.each([
    ['Incline Press (neutral grip)', ['chest']],
    ['Chest-supported Row', ['back']],
    ['Lat Pulldown (wide)', ['back']],
    ['Pull-ups', ['back']],
    ['Chest Crossover', ['chest']],
    ['DB Lateral Raise', ['shoulders']],
    ['Cable Face Pull', ['shoulders']],
    ['Rear Delt Cable Pull', ['shoulders']],
    ['Triceps Pushdown', ['triceps']],
    ['Parallel Bar Dips', ['chest', 'triceps']],
    ['Biceps Curl (machine)', ['biceps']],
    ['Hammer Curl', ['biceps']],
    ['Seated Leg Curl', ['hamstrings']],
    ['45° Leg Press', ['quads']],
    ['Leg Extension', ['quads']],
    ['Hip Thrust (machine)', ['glutes']],
    ['Standing Calf Raise', ['calves']],
    ['Hanging Leg Raise', ['core']],
    ['Abdominal Crunch Machine', ['core']],
    ['DB Wrist Curl', ['forearms']],
    ['Dead Hang', ['forearms']],
    ['DB Shrugs', ['back']],
    ['Mystery Machine', ['other']],
  ])('%s → %j', (name, expected) => {
    expect(guessMuscles(name)).toEqual(expected);
  });
});

describe('musclesFromV1BodyPart', () => {
  it('maps v1 body parts and rejects unknowns', () => {
    expect(musclesFromV1BodyPart('legs')).toEqual(['quads']);
    expect(musclesFromV1BodyPart('core')).toEqual(['core']);
    expect(musclesFromV1BodyPart('nope')).toBeNull();
    expect(musclesFromV1BodyPart(undefined)).toBeNull();
  });
});
