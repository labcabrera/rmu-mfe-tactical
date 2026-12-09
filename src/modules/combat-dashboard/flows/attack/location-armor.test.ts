import { describe, expect, it } from 'vitest';
import { ActorRoundDefense } from '../../../api/actor-rounds.dto';
import { unevenArmor } from './location-armor';

const defense = (change: Partial<ActorRoundDefense>) =>
  ({ at: null, headAt: null, bodyAt: null, armsAt: null, legsAt: null, ...change }) as ActorRoundDefense;

describe('unevenArmor', () => {
  it('gives the AT of each location and the lowest ones', () => {
    expect(unevenArmor(defense({ headAt: 1, bodyAt: 6, armsAt: 1, legsAt: 3 }))).toEqual({
      types: { head: 1, chest: 6, abdomen: 6, arms: 1, legs: 3 },
      lowest: ['head', 'arms'],
    });
  });

  it('is null with one AT, with the same AT everywhere and without data', () => {
    expect(unevenArmor(defense({ at: 4, headAt: 1, bodyAt: 4 }))).toBeNull();
    expect(unevenArmor(defense({ headAt: 3, bodyAt: 3, armsAt: 3, legsAt: 3 }))).toBeNull();
    expect(unevenArmor(defense({}))).toBeNull();
    expect(unevenArmor(undefined)).toBeNull();
  });
});
