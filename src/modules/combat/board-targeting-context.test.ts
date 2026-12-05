import { describe, expect, it } from 'vitest';
import { formatFeet, rangeAt } from './board-targeting-context';

const ranges = [
  { from: 0, to: 30 },
  { from: 30, to: 100 },
];

describe('rangeAt', () => {
  it('declares the shot at the distance of the board when a band holds it', () => {
    expect(rangeAt(ranges, 42.5)).toBe(42.5);
  });

  it('never gives 0, which reads as no range', () => {
    expect(rangeAt(ranges, 0)).toBe(15);
  });

  it('proposes nothing beyond the bands, without bands or without a distance', () => {
    expect(rangeAt(ranges, 140)).toBeNull();
    expect(rangeAt(undefined, 10)).toBeNull();
    expect(rangeAt(ranges, undefined)).toBeNull();
  });
});

describe('formatFeet', () => {
  it('rounds to the tenth', () => {
    expect(formatFeet(12)).toBe('12′');
    expect(formatFeet(12.46)).toBe('12.5′');
  });
});
