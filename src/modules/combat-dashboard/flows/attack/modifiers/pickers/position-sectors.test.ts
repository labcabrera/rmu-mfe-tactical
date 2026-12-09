import { describe, expect, it } from 'vitest';
import { middleOf, pointAt, ringPath, SECTORS } from './position-sectors';

describe('sectors of the position dial', () => {
  it('cover the whole circle without gaps', () => {
    expect(SECTORS.reduce((sum, sector) => sum + sector.to - sector.from, 0)).toBe(360);
    SECTORS.slice(1).forEach((sector, index) => expect(sector.from).toBe(SECTORS[index].to));
  });

  it('have the front up and the rear down', () => {
    const y = (arc: string) => pointAt(middleOf(SECTORS.find((sector) => sector.arc === arc)!), 10).y;
    expect(y('front')).toBeCloseTo(-10);
    expect(y('rear')).toBeCloseTo(10);
  });

  it('are drawn as closed pieces of ring', () => {
    expect(ringPath(-90, 90, 5, 10)).toBe('M -10.0 -0.0 A 10 10 0 0 1 10.0 -0.0 L 5.0 -0.0 A 5 5 0 0 0 -5.0 -0.0 Z');
  });
});
