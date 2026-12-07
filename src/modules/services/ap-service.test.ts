import { describe, expect, it } from 'vitest';
import type { Action } from '../api/action.dto';
import type { ActorRound } from '../api/actor-rounds.dto';
import { phaseDeclarations } from './ap-service';

const actor = (actorId: string, initiative: number | null, patch: object = {}): ActorRound =>
  ({
    actorId,
    initiative: initiative === null ? undefined : { total: initiative },
    effects: [],
    ...patch,
  }) as unknown as ActorRound;
const action = (actorId: string, phaseStart: number, phaseEnd: number | null = null): Action =>
  ({ id: `${actorId}-${phaseStart}`, actorId, phaseStart, phaseEnd }) as unknown as Action;

describe('phaseDeclarations', () => {
  it('gives the turn to the highest initiative without an action in the phase', () => {
    const actors = [actor('slow', 5), actor('fast', 18), actor('middle', 12)];
    expect(Object.fromEntries(phaseDeclarations(actors, [], 2))).toEqual({
      slow: 'pending',
      fast: 'turn',
      middle: 'pending',
    });
    expect(Object.fromEntries(phaseDeclarations(actors, [action('fast', 2)], 2))).toEqual({
      slow: 'pending',
      fast: 'declared',
      middle: 'turn',
    });
  });

  it('counts an action that spans the phase and not one that ended before it', () => {
    const actors = [actor('a', 10), actor('b', 8)];
    const result = phaseDeclarations(actors, [action('a', 1), action('b', 1, 1)], 2);
    expect(Object.fromEntries(result)).toEqual({ a: 'declared', b: 'turn' });
  });

  it('shares the turn on a tie and gives it to nobody without initiatives', () => {
    expect(Object.fromEntries(phaseDeclarations([actor('a', 10), actor('b', 10)], [], 1))).toEqual({
      a: 'turn',
      b: 'turn',
    });
    expect(Object.fromEntries(phaseDeclarations([actor('a', null), actor('b', null)], [], 1))).toEqual({
      a: 'pending',
      b: 'pending',
    });
  });

  it('leaves out the actors that cannot act in the phase', () => {
    const actors = [
      actor('down', 20, { effects: [{ status: 'unconscious' }] }),
      actor('stunned', 15, { apCapacity: [0, 1, 1, 1] }),
      actor('up', 3),
    ];
    expect(Object.fromEntries(phaseDeclarations(actors, [], 1))).toEqual({ up: 'turn' });
  });
});
