import { createContext, useContext } from 'react';

/**
 * What the tactical board knows about an attack (workspace spec 107): how far every other actor is from the attacker,
 * in feet between the edges of their tokens, and the target chosen on the board, if any. Absent in the dashboard,
 * where nothing has a position.
 */
export type BoardTargeting = {
  distances: Record<string, number>;
  targetId?: string | null;
};

export const BoardTargetingContext = createContext<BoardTargeting | null>(null);

export const useBoardTargeting = (): BoardTargeting | null => useContext(BoardTargetingContext);

/** "12′", or "12.5′": a distance on the board. */
export const formatFeet = (distance: number): string => `${Math.round(distance * 10) / 10}′`;

/** The range a shot at that distance is declared with: the distance itself when one of the weapon's bands holds it. */
export const rangeAt = (
  ranges: { from: number; to: number }[] | undefined,
  distance: number | undefined
): number | null => {
  if (distance === undefined || !ranges?.length) return null;
  const band = ranges.find((range) => range.from <= distance && range.to >= distance);
  if (!band) return null;
  // A range of 0 reads as none: the nearest point of the band then.
  return distance > 0 ? distance : band.from + (band.to - band.from) / 2;
};
