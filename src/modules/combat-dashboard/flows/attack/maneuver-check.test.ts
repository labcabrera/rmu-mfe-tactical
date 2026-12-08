import { describe, expect, it } from 'vitest';
import { maneuverCheck } from './maneuver-check';

describe('maneuverCheck', () => {
  it('gives the roll needed before rolling', () => {
    expect(maneuverCheck({ roll: null, difficulty: 'm' }, 41, 0)).toEqual({
      difficulty: 0,
      needed: 60,
      total: null,
      success: null,
    });
  });

  it('succeeds from a total of 101', () => {
    expect(maneuverCheck({ roll: 60, difficulty: 'm' }, 41, 0)).toMatchObject({ total: 101, success: true });
    expect(maneuverCheck({ roll: 59, difficulty: 'm' }, 41, 0)).toMatchObject({ total: 100, success: false });
  });

  it('adds the penalties and the difficulty', () => {
    const { difficulty, needed, total } = maneuverCheck({ roll: 50, difficulty: 'h' }, 41, -10);
    expect(difficulty).toBeLessThan(0);
    expect(needed).toBe(70 - difficulty);
    expect(total).toBe(81 + difficulty);
  });
});
