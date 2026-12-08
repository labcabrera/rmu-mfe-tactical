import { Action, ChargeSpeed } from '../api/action.dto';
import { ActorRound } from '../api/actor-rounds.dto';
import { actorRoundHasEffect, isActorRoundGrappling, isActorRoundProne } from './actor-round-service';

/**
 * Table 5-3 and the check intervals of Table 5-5 (workspace spec 081). `perRound` is BMR per round; `ap` the AP of a
 * normal movement; `penalty` the pace penalty of a free movement, null when a free movement cannot go at that pace;
 * `load` the highest load in %; `check` the i18n key of the interval of the Endurance check.
 */
export const PACES = [
  { id: 'creep', perRound: 0.5, ap: 0, penalty: 0, load: null, check: null },
  { id: 'walk', perRound: 1, ap: 1, penalty: -25, load: 90, check: 'fatigue-check-2-hours' },
  { id: 'jog', perRound: 2, ap: 2, penalty: -50, load: 60, check: 'fatigue-check-5-minutes' },
  { id: 'run', perRound: 3, ap: 3, penalty: -75, load: 45, check: 'fatigue-check-1-minute' },
  { id: 'sprint', perRound: 4, ap: 4, penalty: null, load: 30, check: 'fatigue-check-2-rounds' },
  { id: 'dash', perRound: 5, ap: 4, penalty: null, load: 15, check: 'fatigue-check-1-round' },
] as const;

export const paceIndex = (pace: string | null | undefined): number => PACES.findIndex((row) => row.id === pace);

/** Fastest pace moving backwards or prone (§5.3). */
export const SLOW_MAX_PACE = 'jog';

const HALF_MOVEMENT = 'half_movement';

/** Activity points of a round at each pace: 100 per check of Table 5-5, as the API counts them. */
const ROUND_FATIGUE: Record<string, number> = {
  creep: 0,
  walk: 0,
  jog: 100 / 60,
  run: 100 / 12,
  sprint: 50,
  dash: 100,
};

/** Pace of a round from the AP of normal movement in it (workspace spec 081, decision 5). */
export const paceOfAp = (actionPoints: number): string =>
  PACES[Math.min(Math.max(0, actionPoints), paceIndex('sprint'))].id;

/** Paces a normal movement can choose instead of the one of its AP: up to sprint (a dash has its own switch). */
export const NORMAL_PACES = PACES.filter((row) => paceIndex(row.id) <= paceIndex('sprint'));

/** Fatigue a normal movement at `pace` adds over the pace the round had reached, as the API counts it. */
export const paceFatigue = (previousPace: string | undefined, pace: string): number =>
  Math.max(0, (ROUND_FATIGUE[pace] ?? 0) - (previousPace ? (ROUND_FATIGUE[previousPace] ?? 0) : 0));

const isMovement = (action: Action) => action.actionType === 'movement';
const isResolved = (action: Action) => action.status === 'completed';

/** The fastest pace the actor already moved at in the round, and the phases of that movement. */
export type ReachedPace = { pace: string; phaseStart: number; phaseEnd: number };

const fastestPace = (movements: Action[], paceOf: (action: Action) => string | undefined, maxPace: string) =>
  movements.filter(isResolved).reduce<ReachedPace | undefined>((fastest, action) => {
    const index = Math.min(paceIndex(paceOf(action)), paceIndex(maxPace));
    if (index < 0 || (fastest && index <= paceIndex(fastest.pace))) return fastest;
    const phaseEnd = action.phaseEnd ?? action.phaseStart;
    return { pace: PACES[index].id, phaseStart: action.phaseStart, phaseEnd };
  }, undefined);

/** What the movement of an actor comes to in the round, leaving out `except` (the movement being resolved). */
export const roundMovement = (actions: Action[], actorId: string, round: number, except?: string) => {
  const own = actions.filter((a) => a.actorId === actorId && a.round === round && a.id !== except);
  const movements = own.filter(isMovement);
  const normalAp = movements
    .filter((a) => !a.freeAction && isResolved(a))
    .reduce((sum, a) => sum + (a.actionPoints ?? 0), 0);
  const moved = movements.filter(isResolved).reduce((sum, a) => sum + (a.movement?.calculated?.distance ?? 0), 0);
  // The fastest pace of the resolved normal movements, chosen or from their AP; a dash tallies its own fatigue.
  const normalPace = movements
    .filter((a) => !a.freeAction && isResolved(a) && a.movement?.modifiers?.pace !== 'dash')
    .map((a) => a.movement?.modifiers?.pace || paceOfAp(normalAp))
    .reduce<string | undefined>(
      (fastest, pace) => (fastest === undefined || paceIndex(pace) > paceIndex(fastest) ? pace : fastest),
      undefined
    );
  const freeMovements = movements.filter((a) => a.freeAction);
  return {
    own,
    movements,
    freeMovements,
    normalAp,
    normalPace,
    moved,
    /** Penalizes the actions made at the same time, as the API does: a slower movement later does not lower it. */
    freeReached: fastestPace(freeMovements, (a) => a.movement?.modifiers?.pace, 'run'),
    /** Paid with AP, a dash too: it counts for the fatigue and penalizes no action. */
    paidReached: fastestPace(
      movements.filter((a) => !a.freeAction),
      (a) => a.movement?.modifiers?.pace || paceOfAp(normalAp),
      'dash'
    ),
  };
};

/**
 * The charge of a melee attack (Table 8-2, §8.4 Closing & Charging): by the distance the actor has moved in the round
 * before the attack, more than twice its BMR for one size (jog or run, as in the example of Hildrikki), more than four
 * times for two. `jog` and `sprint` are the values the API stores for +1 and +2.
 */
export const chargeFor = (actorRound: ActorRound, actions: Action[], round: number) => {
  const { moved } = roundMovement(actions, actorRound.actorId, round);
  const bmr = actorRound.movement.bmr;
  const speed: ChargeSpeed = bmr <= 0 ? 'none' : moved > 4 * bmr ? 'sprint' : moved > 2 * bmr ? 'jog' : 'none';
  return { speed, moved, bmr };
};

/** BMR of the actor with what halves it (the API applies the same), and the keys of what does. */
export const effectiveBmr = (actorRound: ActorRound, backwards = false) => {
  const reasons: string[] = [];
  if (actorRoundHasEffect(actorRound, [HALF_MOVEMENT])) reasons.push('half-movement');
  if ((actorRound.concentration ?? []).length > 0) reasons.push('concentration');
  if (backwards) reasons.push('backwards');
  else if (actorRoundHasEffect(actorRound, ['prone'])) reasons.push('prone');
  return { bmr: actorRound.movement.bmr * 0.5 ** reasons.length, reasons };
};

/** The pace the injuries cap (workspace spec 068): a splinted or cast leg, or a lost one. */
export const injuryPaceLimit = (actorRound: ActorRound): string | undefined =>
  (actorRound.injuries ?? [])
    .filter((injury) => injury.status !== 'healed' && injury.limits?.pace)
    .map((injury) => injury.limits!.pace!)
    .reduce<string | undefined>(
      (slowest, pace) => (slowest === undefined || paceIndex(pace) < paceIndex(slowest) ? pace : slowest),
      undefined
    );

/** The fastest pace of the actor and what caps it below a dash, as i18n keys. */
export const effectiveMaxPace = (actorRound: ActorRound, actorRounds: ActorRound[] | null) => {
  const load = actorRound.movement.maxPace;
  const injury = injuryPaceLimit(actorRound);
  const prone = isActorRoundProne(actorRound);
  const twoFoci = (actorRound.concentration ?? []).length > 1;
  const index = Math.min(
    ...[load, injury, prone ? SLOW_MAX_PACE : undefined, twoFoci ? 'creep' : undefined]
      .map((pace) => paceIndex(pace))
      .filter((each) => each >= 0)
  );
  const reasons: string[] = [];
  if (paceIndex(load) >= 0 && paceIndex(load) < paceIndex('dash')) reasons.push('movement-limit-load');
  if (injury) reasons.push('movement-limit-injury');
  if (prone) reasons.push('movement-limit-prone');
  if (actorRoundHasEffect(actorRound, ['fear-retreat', 'fear-balk'])) reasons.push('movement-limit-fear');
  if (twoFoci) reasons.push('movement-limit-double-concentration');
  if (isActorRoundGrappling(actorRound, actorRounds ?? [])) reasons.push('movement-limit-grapple');
  return { pace: PACES[Number.isFinite(index) ? index : paceIndex('dash')].id as string, reasons };
};

/** Distance a movement covers in an action phase: evenly over the phases it spans. */
const distanceInPhase = (action: Action, phase: number): number => {
  const end = action.phaseEnd ?? action.phaseStart;
  if (!isMovement(action) || !isResolved(action) || phase < action.phaseStart || phase > end) return 0;
  return (action.movement?.calculated?.distance ?? 0) / (end - action.phaseStart + 1);
};

/**
 * Why the actor cannot dash, as far as the board can tell (workspace spec 081, decision 8): the API checks it again, and
 * only it knows the previous round and which actions take the instantaneous action, so neither is said here.
 */
export const dashBlockedReason = (
  actorRound: ActorRound,
  actions: Action[],
  phase: number,
  backwards: boolean
): string | undefined => {
  if (paceIndex(actorRound.movement.maxPace) < paceIndex('dash')) return 'over-max-pace';
  if (backwards || actorRoundHasEffect(actorRound, ['prone'])) return 'movement-slow-max-jog';
  const others = new Set(actions.filter((a) => !isMovement(a)).map((a) => a.id));
  if ((actorRound.apLedger ?? []).some((e) => e.kind !== 'lost' && e.ap > 0 && others.has(e.actionId ?? '')))
    return 'dash-other-actions';
  if (phase > 1) {
    const moved = actions.reduce((sum, a) => sum + distanceInPhase(a, phase - 1), 0);
    if (moved < actorRound.movement.bmr / 2) return 'dash-previous-phase';
  }
  return undefined;
};

/**
 * Workspace spec 081, decision 1: a free movement of the actor that overlaps `action` and is not resolved yet. It does
 * not count for the pace penalty until it is.
 */
export const unresolvedFreeMovement = (actions: Action[], action: Action, currentPhase: number): Action | undefined => {
  const end = Math.max(action.phaseStart, action.phaseEnd ?? currentPhase);
  return actions.find(
    (other) =>
      other.id !== action.id &&
      other.actorId === action.actorId &&
      other.round === action.round &&
      isMovement(other) &&
      other.freeAction &&
      other.status === 'declared' &&
      other.phaseStart <= end
  );
};
