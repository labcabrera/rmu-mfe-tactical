import { MANEUVER_DIFFICULTIES } from '@labcabrera-rmu/rmu-react-shared-lib';

/** First total that is a success on the generic absolute maneuver table, the one the API reads for these maneuvers. */
export const MANEUVER_SUCCESS_FROM = 101;

/** What an absolute maneuver adds up to, as the API counts it: an informative check, the API resolves the maneuver. */
export const maneuverCheck = (input: { roll: number | null; difficulty: string }, skill: number, penalty: number) => {
  const difficulty = MANEUVER_DIFFICULTIES.find((each) => each.key === input.difficulty)?.value ?? 0;
  const modifier = skill + penalty + difficulty;
  const total = input.roll === null ? null : input.roll + modifier;
  return {
    difficulty,
    /** The lowest roll that succeeds. */
    needed: MANEUVER_SUCCESS_FROM - modifier,
    total,
    /** Null until there is a roll. */
    success: total === null ? null : total >= MANEUVER_SUCCESS_FROM,
  };
};
