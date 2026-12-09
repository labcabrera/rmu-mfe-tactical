import { describe, expect, it } from 'vitest';
import type { ActorRound } from '../../../../api/actor-rounds.dto';
import { racialTrait } from '../../../../services/combat-talents-service';
import { declaredValue, fieldsFor, withRacialTraits } from './attack-modifier-fields';

// Workspace spec 119
const actor = (actorType: string, raceName: string, traitIds: string[] = []) =>
  ({
    actorType,
    raceName,
    traits: traitIds.map((traitId) => ({ traitId, tier: 1, specialization: 'Orc' })),
  }) as unknown as ActorRound;
const dwarf = actor('character', 'Dwarf', ['violent-prejudice', 'the-slain']);
const orcNpc = actor('npc', 'humanoid');
const orc = actor('character', 'Orc');

const racialFields = (attacker: ActorRound, target: ActorRound, kind: 'melee' | 'ranged' = 'melee') =>
  withRacialTraits(fieldsFor(kind), attacker, target).filter((field) =>
    ['violentPrejudice', 'theSlain'].includes(field.name)
  );

describe('racial talents of an attack', () => {
  it('compares characters by race and asks for an NPC', () => {
    expect(racialTrait(dwarf, 'violent-prejudice', orc)).toBe('applies');
    expect(racialTrait(dwarf, 'violent-prejudice', actor('character', 'Elf'))).toBeNull();
    expect(racialTrait(dwarf, 'violent-prejudice', orcNpc)).toBe('ask');
    expect(racialTrait(orc, 'violent-prejudice', dwarf)).toBeNull();
  });

  it('offers the +10 to the attacker that hates, only in melee', () => {
    const [field] = racialFields(dwarf, orcNpc);
    expect(field).toMatchObject({ name: 'violentPrejudice', section: 'roll' });
    expect(declaredValue(field, { violentPrejudice: true } as never, 'melee')).toBe(10);
    expect(racialFields(dwarf, orcNpc, 'ranged')).toEqual([]);
    expect(racialFields(dwarf, orc)).toEqual([]);
  });

  it('gives no bonus when it is the target that hates', () => {
    const fields = racialFields(orcNpc, dwarf);
    expect(fields.map((field) => [field.name, field.section])).toEqual([
      ['violentPrejudice', 'special'],
      ['theSlain', 'special'],
    ]);
  });
});
