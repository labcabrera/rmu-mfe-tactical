import { EXTRA_JOINTS_ATTACK_BONUS } from '@labcabrera-rmu/rmu-react-shared-lib';
import { TFunction } from 'i18next';
import { ActionAttackModifiers } from '../../../../api/action.dto';
import { ActorRound } from '../../../../api/actor-rounds.dto';
import {
  racialTrait,
  THE_SLAIN,
  VIOLENT_PREJUDICE,
  VIOLENT_PREJUDICE_BONUS,
} from '../../../../services/combat-talents-service';

export type AttackKind = 'melee' | 'ranged';
type ModifierFieldGroup = 'offense' | 'defense' | 'situation';
/**
 * What a field changes: `roll` adds to or subtracts from the attack roll; `defender` changes how the target defends
 * (DB, shield, parry) without a roll bonus; `special` changes other rules (ambush, charge) and has no fixed value.
 */
type ModifierSection = 'roll' | 'defender' | 'special';
export type ModifierOption = { key: string; value: number | null };

type Base = {
  name: keyof ActionAttackModifiers;
  /** i18n key of the label. */
  label: string;
  group: ModifierFieldGroup;
  section: ModifierSection;
  /** Attack kinds it applies to (both when omitted). */
  appliesTo?: AttackKind[];
  /** Talent the attacker needs for the field to show (workspace spec 079). */
  requiresTrait?: string;
};

/**
 * On/off modifier. `bonus` is the value it adds to the roll, shown on the chip as a hint (the API computes the
 * real value); `null` when it has no fixed value, as with the DB or shield disables.
 */
export type FlagField = Base & { kind: 'flag'; bonus: (kind: AttackKind) => number | null };
export type ChoiceField = Base & {
  kind: 'choice';
  options: (kind: AttackKind) => ModifierOption[];
  defaultValue: string;
  /** Prefix of the i18n key of each option (`<prefix><key>`); the key alone when omitted. */
  optionKeyPrefix?: string;
  /** Prefix of a whole text for each declared option (`<prefix><key>`), instead of "label: option". */
  declaredKeyPrefix?: string;
};
type NumberField = Base & { kind: 'number'; visible?: (modifiers: ActionAttackModifiers) => boolean };
export type ModifierField = FlagField | ChoiceField | NumberField;

const opts = (entries: [string, number | null][]): ModifierOption[] => entries.map(([key, value]) => ({ key, value }));

const COVER = {
  melee: opts([
    ['none', 0],
    ['soft_partial', -10],
    ['soft_half', -20],
    ['soft_full', -50],
    ['hard_partial', -20],
    ['hard_half', -40],
    ['hard_full', -100],
  ]),
  ranged: opts([
    ['none', 0],
    ['soft_partial', -20],
    ['soft_half', -40],
    ['soft_full', -100],
    ['hard_partial', -40],
    ['hard_half', -80],
    ['hard_full', -200],
  ]),
};

/**
 * Every modifier the attacker can declare, in display order. The values mirror the combat plugins of
 * rmu-api-tactical and are only hints: the breakdown returned by the API after Prepare is the reference. The API
 * works out on its own what no longer has a control here: the target's dodge and block (its declared defence mode),
 * a two-handed weapon and a flatfooted target.
 */
const ATTACK_MODIFIER_FIELDS: ModifierField[] = [
  // Attacker
  {
    kind: 'choice',
    name: 'pace',
    label: 'pace',
    group: 'offense',
    section: 'roll',
    defaultValue: 'creep',
    options: () =>
      opts([
        ['creep', 0],
        ['walk', -25],
        ['jog', -50],
        ['run', -75],
      ]),
  },
  {
    kind: 'choice',
    name: 'chargeSpeed',
    label: 'charge-speed',
    group: 'offense',
    section: 'special',
    appliesTo: ['melee'],
    defaultValue: 'none',
    // Table 8-2: the stored values (jog, sprint) are the sizes the charge adds, +1 and +2
    optionKeyPrefix: 'charge-speed-',
    options: () =>
      opts([
        ['none', null],
        ['jog', null],
        ['sprint', null],
      ]),
  },
  {
    kind: 'choice',
    name: 'calledShot',
    label: 'called-shot',
    group: 'offense',
    section: 'roll',
    defaultValue: 'none',
    options: () =>
      opts(['none', 'head', 'chest', 'abdomen', 'arms', 'legs'].map((key) => [key, key === 'none' ? 0 : -25])),
  },
  {
    kind: 'number',
    name: 'calledShotPenalty',
    label: 'called-shot-penalty',
    group: 'offense',
    section: 'roll',
    visible: (m) => !!m.calledShot && m.calledShot !== 'none',
  },
  { kind: 'flag', name: 'proneSource', label: 'attacker-prone', group: 'offense', section: 'roll', bonus: () => -50 },
  {
    kind: 'flag',
    name: 'attackerInMelee',
    label: 'in-melee',
    group: 'offense',
    section: 'roll',
    appliesTo: ['ranged'],
    bonus: () => -20,
  },
  { kind: 'flag', name: 'ambush', label: 'ambush', group: 'offense', section: 'special', bonus: () => null },
  // Workspace spec 079, D3: Extra Joints, when the flexible limb helps the attack
  {
    kind: 'flag',
    name: 'extraJoints',
    label: 'extra-joints-attack',
    group: 'offense',
    section: 'roll',
    requiresTrait: 'extra-joints',
    bonus: () => EXTRA_JOINTS_ATTACK_BONUS,
  },
  // Workspace spec 119: only shown when one of the two combatants is an NPC (its race is not stored)
  {
    kind: 'flag',
    name: 'violentPrejudice',
    label: 'violent-prejudice-attack',
    group: 'offense',
    section: 'roll',
    appliesTo: ['melee'],
    bonus: () => VIOLENT_PREJUDICE_BONUS,
  },
  {
    kind: 'flag',
    name: 'theSlain',
    label: 'the-slain-attack',
    group: 'offense',
    section: 'special',
    bonus: () => null,
  },
  { kind: 'number', name: 'customBonus', label: 'custom-bonus', group: 'offense', section: 'roll' },
  // Target
  { kind: 'flag', name: 'stunnedFoe', label: 'target-stunned', group: 'defense', section: 'roll', bonus: () => 20 },
  { kind: 'flag', name: 'surprisedFoe', label: 'target-surprised', group: 'defense', section: 'roll', bonus: () => 25 },
  {
    kind: 'flag',
    name: 'proneTarget',
    label: 'target-prone',
    group: 'defense',
    section: 'roll',
    bonus: (kind) => (kind === 'melee' ? 30 : -30),
  },
  { kind: 'flag', name: 'disabledDB', label: 'ignore-db', group: 'defense', section: 'defender', bonus: () => null },
  {
    kind: 'flag',
    name: 'disabledShield',
    label: 'ignore-shield',
    group: 'defense',
    section: 'defender',
    bonus: () => null,
  },
  {
    kind: 'flag',
    name: 'disabledParry',
    label: 'no-parry',
    group: 'defense',
    section: 'defender',
    appliesTo: ['melee'],
    bonus: () => null,
  },
  {
    kind: 'flag',
    name: 'restrictedParry',
    label: 'restricted-parry',
    group: 'defense',
    section: 'defender',
    appliesTo: ['melee'],
    bonus: () => null,
  },
  // Situation
  {
    kind: 'choice',
    name: 'positionalSource',
    label: 'positional-source',
    declaredKeyPrefix: 'attack-position-',
    group: 'situation',
    section: 'roll',
    appliesTo: ['melee'],
    defaultValue: 'none',
    options: () =>
      opts([
        ['none', 0],
        ['to_flank', -30],
        ['to_rear', -70],
      ]),
  },
  {
    kind: 'choice',
    name: 'positionalTarget',
    label: 'positional-target',
    declaredKeyPrefix: 'attack-position-',
    group: 'situation',
    section: 'roll',
    appliesTo: ['melee'],
    defaultValue: 'none',
    options: () =>
      opts([
        ['none', 0],
        ['flank', 15],
        ['rear', 35],
      ]),
  },
  {
    kind: 'choice',
    name: 'cover',
    label: 'cover',
    group: 'situation',
    section: 'roll',
    defaultValue: 'none',
    options: (kind) => COVER[kind],
  },
  {
    kind: 'choice',
    name: 'restrictedQuarters',
    label: 'restricted-quarters',
    // `close` alone is the text of the button that closes a dialog
    optionKeyPrefix: 'restricted-quarters-',
    group: 'situation',
    section: 'roll',
    defaultValue: 'none',
    options: () =>
      opts([
        ['none', 0],
        ['close', -25],
        ['cramped', -50],
        ['tight', -75],
        ['confined', -100],
      ]),
  },
  { kind: 'flag', name: 'higherGround', label: 'higher-ground', group: 'situation', section: 'roll', bonus: () => 10 },
];

export const fieldsFor = (kind: AttackKind, attackerTraits: string[] = []) =>
  ATTACK_MODIFIER_FIELDS.filter(
    (field) =>
      (!field.appliesTo || field.appliesTo.includes(kind)) &&
      (!field.requiresTrait || attackerTraits.includes(field.requiresTrait))
  );

/**
 * The racial talents the game master has to tell (workspace spec 119): the ones of a combatant against an NPC. With the
 * Violent Prejudice of the target the attack has no bonus: the target does not parry it.
 */
export const withRacialTraits = (
  fields: ModifierField[],
  attacker: ActorRound,
  target: ActorRound | undefined
): ModifierField[] =>
  fields.flatMap((field): ModifierField[] => {
    if (field.name === 'theSlain') return racialTrait(target, THE_SLAIN, attacker) === 'ask' ? [field] : [];
    if (field.name !== 'violentPrejudice' || field.kind !== 'flag') return [field];
    if (racialTrait(attacker, VIOLENT_PREJUDICE, target) === 'ask') return [field];
    return racialTrait(target, VIOLENT_PREJUDICE, attacker) === 'ask'
      ? [{ ...field, label: 'violent-prejudice-target', section: 'special', bonus: () => null }]
      : [];
  });

export const optionText = (field: ChoiceField, key: string, t: TFunction): string =>
  t(`${field.optionKeyPrefix ?? ''}${key}`);

/** A declared field in words: "From the flank", "Cover: Soft half", "Target stunned". */
export const declaredText = (field: ModifierField, modifiers: ActionAttackModifiers, t: TFunction): string => {
  if (field.kind !== 'choice') return t(field.label);
  const key = String(modifiers[field.name]);
  if (field.declaredKeyPrefix) return t(`${field.declaredKeyPrefix}${key}`);
  return `${t(field.label)}: ${optionText(field, key, t)}`;
};

/** Whether a field has a value other than its default (shown in the summary). */
export const isDeclared = (field: ModifierField, modifiers: ActionAttackModifiers): boolean => {
  const value = modifiers[field.name];
  if (field.kind === 'flag') return value === true;
  if (field.kind === 'choice') return !!value && value !== field.defaultValue;
  return typeof value === 'number' && value !== 0 && (!field.visible || field.visible(modifiers));
};

/** Hint value of a declared field, when it has a fixed one. */
export const declaredValue = (
  field: ModifierField,
  modifiers: ActionAttackModifiers,
  kind: AttackKind
): number | null => {
  const value = modifiers[field.name];
  if (field.kind === 'flag') return field.bonus(kind);
  if (field.kind === 'choice') {
    if (field.name === 'calledShot') return (modifiers.calledShotPenalty as number | null) ?? -25;
    return field.options(kind).find((option) => option.key === value)?.value ?? null;
  }
  if (field.name === 'calledShotPenalty') return null; // already counted with the called shot
  return typeof value === 'number' ? value : null;
};
