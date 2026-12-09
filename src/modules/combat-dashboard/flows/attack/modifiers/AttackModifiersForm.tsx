import { Dispatch, FC, ReactNode, SetStateAction, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { alpha, Box, ButtonBase, Divider, IconButton, Stack, Typography } from '@mui/material';
import { formatBonus, NumberPadField, OptionGroup, Panel, signed } from '@labcabrera-rmu/rmu-react-shared-lib';
import { ActionAttackModifiers, AttackDeclaration } from '../../../../api/action.dto';
import { ActorRound } from '../../../../api/actor-rounds.dto';
import { useActorRoundOption } from '../../../../hooks/useActorRoundOption';
import { racialTrait, VIOLENT_PREJUDICE, VIOLENT_PREJUDICE_BONUS } from '../../../../services/combat-talents-service';
import { unevenArmor } from '../location-armor';
import { AttackModeFields, MeleeCoverFields } from './SpecialManeuverFields';
import {
  AttackKind,
  ChoiceField,
  declaredText,
  declaredValue,
  FlagField,
  ModifierField,
  fieldsFor,
  isDeclared,
  optionText,
  withRacialTraits,
} from './attack-modifier-fields';
import CalledShotPicker from './pickers/CalledShotPicker';
import CoverPicker from './pickers/CoverPicker';
import PositionDial from './pickers/PositionDial';
import { specialManeuverPreview } from './special-maneuvers';

type FieldName = keyof ActionAttackModifiers;

const TARGET_FLAGS: FieldName[] = ['stunnedFoe', 'surprisedFoe', 'proneTarget'];
const ATTACKER_FLAGS: FieldName[] = [
  'higherGround',
  'ambush',
  'attackerInMelee',
  'proneSource',
  'extraJoints',
  'violentPrejudice',
  'theSlain',
];
const DEFENSE_FLAGS: FieldName[] = ['disabledDB', 'disabledShield', 'disabledParry', 'restrictedParry'];

/** Inside the Target and Attacker blocks the flags do not repeat whose they are. */
const SHORT_LABELS: Partial<Record<FieldName, string>> = {
  stunnedFoe: 'modifier-short-stunned',
  surprisedFoe: 'modifier-short-surprised',
  proneTarget: 'modifier-short-prone',
  proneSource: 'modifier-short-prone',
};

/** Flags pre-filled from the target's effects (the attacker can still change them). */
const fromTargetEffects = (target: ActorRound | undefined): Partial<Record<FieldName, boolean>> => {
  const statuses = new Set(target?.effects?.map((effect) => effect.status) ?? []);
  return {
    stunnedFoe: statuses.has('stunned'),
    surprisedFoe: statuses.has('surprised'),
    proneTarget: statuses.has('prone'),
  };
};

/**
 * Modifiers of one attack, from the most to the least used: where the combatants stand (melee, as two dials) or the
 * cover (ranged), the state of the target, what the attacker does, and the uncommon ones folded in tiles that show
 * their value. The estimate beside them adds up the OB and the declared values, and each can be removed there. Target
 * fields are shared by every attack against the same target.
 */
const AttackModifiersForm: FC<{
  formData: AttackDeclaration;
  setFormData: Dispatch<SetStateAction<AttackDeclaration>>;
  index: number;
  kind: AttackKind;
  /** Some fields only show with a talent of the attacker (Extra Joints, workspace spec 079). */
  attacker: ActorRound;
  target: ActorRound | undefined;
  /** A line under a field: the pace of a free movement, the distance moved under the charge. */
  fieldHelp?: Partial<Record<FieldName, string>>;
  /** Show the attack mode and the combatants in the way (workspace spec 079). */
  special: boolean;
  /** An attack spell: it has no attack modes. */
  spell: boolean;
}> = ({ formData, setFormData, index, kind, attacker, target, fieldHelp, special, spell }) => {
  const { t } = useTranslation();
  const toOption = useActorRoundOption();
  const [open, setOpen] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const modifiers = formData.attacks?.[index]?.modifiers;
  const attackMode = modifiers?.attackMode;
  // The panel of a tile opens under the fold on low screens, and the attack mode makes it grow
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, attackMode]);
  if (!modifiers) return null;

  const auto = fromTargetEffects(target);
  const withoutShield = !!target && !target.defense?.shield;
  // A target without a shield has it disabled on its own: nothing to declare or to show
  const fields = withRacialTraits(
    fieldsFor(
      kind,
      attacker.traits?.map((trait) => trait.traitId)
    ),
    attacker,
    target
  ).filter((field) => !(field.name === 'disabledShield' && withoutShield));

  const change = (field: ModifierField, value: unknown) => {
    setFormData((prev) => {
      const targetId = prev.attacks[index]?.modifiers.targetId;
      const shared = field.group === 'defense' && !!targetId;
      const attacks = prev.attacks.map((attack, i) => {
        const applies = i === index || (shared && attack.modifiers.targetId === targetId);
        if (!applies) return attack;
        const next = { ...attack.modifiers, [field.name]: value };
        // A called shot starts with the usual penalty; going back to none clears it.
        if (field.name === 'calledShot')
          next.calledShotPenalty = value === 'none' ? 0 : (attack.modifiers.calledShotPenalty ?? -25) || -25;
        return { ...attack, modifiers: next };
      });
      return { ...prev, attacks };
    });
  };

  /** Changes of this attack only: the called shot penalty and the special maneuvers. */
  const patch = (values: Partial<ActionAttackModifiers>) =>
    setFormData((prev) => ({
      ...prev,
      attacks: prev.attacks.map((attack, i) =>
        i === index ? { ...attack, modifiers: { ...attack.modifiers, ...values } } : attack
      ),
    }));

  const clear = (field: ModifierField) => {
    if (field.kind === 'flag') change(field, false);
    else change(field, field.kind === 'choice' ? field.defaultValue : 0);
  };

  const declared = fields.filter((field) => field.name !== 'calledShotPenalty' && isDeclared(field, modifiers));
  // Workspace spec 079, A6-A7: the fixed values of the special maneuvers (the table penalty and the skill come from the API)
  const specialRows = specialManeuverPreview(modifiers, kind);
  // Workspace spec 119: against a character of the hated race it counts on its own
  if (kind === 'melee' && racialTrait(attacker, VIOLENT_PREJUDICE, target) === 'applies')
    specialRows.push({ key: VIOLENT_PREJUDICE, value: VIOLENT_PREJUDICE_BONUS });
  const estimatedTotal =
    (modifiers.bo ?? 0) +
    declared
      .filter((field) => field.section === 'roll')
      .reduce((sum, field) => sum + (declaredValue(field, modifiers, kind) ?? 0), 0) +
    specialRows.reduce((sum, row) => sum + (row.value ?? 0), 0);

  const choiceOf = (name: FieldName) =>
    fields.find((field): field is ChoiceField => field.name === name && field.kind === 'choice');
  const flagsOf = (names: FieldName[]) =>
    names
      .map((name) => fields.find((field): field is FlagField => field.name === name && field.kind === 'flag'))
      .filter((field): field is FlagField => !!field);
  const choiceValue = (field: ChoiceField) =>
    (modifiers[field.name] as string | null | undefined) || field.defaultValue;

  /** Flags as toggle chips with their values (workspace spec 085, 3.1). */
  const renderFlags = (names: FieldName[]) => {
    const flags = flagsOf(names);
    if (flags.length === 0) return null;
    return (
      <OptionGroup
        multiple
        options={flags.map((field) => {
          const fromEffect = modifiers[field.name] === true && !!auto[field.name];
          return {
            key: field.name,
            label: t(SHORT_LABELS[field.name] ?? field.label),
            value: field.bonus(kind),
            auto: fromEffect,
            hint: fromEffect ? t('from-target-effect') : undefined,
          };
        })}
        value={flags.filter((field) => modifiers[field.name] === true).map((field) => field.name)}
        onChange={(keys) => {
          const toggled = flags.find((field) => keys.includes(field.name) !== (modifiers[field.name] === true));
          if (toggled) change(toggled, !(modifiers[toggled.name] === true));
        }}
      />
    );
  };

  const renderChoice = (
    name: FieldName,
    { hint, optionWidth }: { hint?: (key: string) => string | undefined; optionWidth?: number } = {}
  ) => {
    const field = choiceOf(name);
    if (!field) return null;
    return (
      <Box>
        <OptionGroup
          label={t(field.label)}
          options={field.options(kind).map((option) => ({
            key: option.key,
            label: optionText(field, option.key, t),
            value: option.value,
            hint: hint?.(option.key),
          }))}
          showZero={false}
          optionWidth={optionWidth}
          value={choiceValue(field)}
          onChange={(key) => change(field, key)}
        />
        {fieldHelp?.[name] && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
            {fieldHelp[name]}
          </Typography>
        )}
      </Box>
    );
  };

  const renderCover = (titled = false) => {
    const field = choiceOf('cover');
    return (
      field && (
        <CoverPicker
          titled={titled}
          options={field.options(kind)}
          value={choiceValue(field)}
          onChange={(key) => change(field, key)}
        />
      )
    );
  };

  const renderDial = (name: FieldName, title: string, center: ActorRound, other: ActorRound) => {
    const field = choiceOf(name);
    const combatant = (actor: ActorRound) => ({ name: actor.actorName, imageUrl: toOption(actor).imageUrl });
    return (
      field && (
        <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
          <PositionDial
            title={title}
            center={combatant(center)}
            other={combatant(other)}
            options={field.options(kind)}
            value={choiceValue(field)}
            onChange={(key) => change(field, key)}
          />
        </Box>
      )
    );
  };

  /** Value of a choice in its tile: "Head -25", or what having none is called. */
  const choiceSummary = (name: FieldName, none: string) => {
    const field = choiceOf(name);
    if (!field || !isDeclared(field, modifiers)) return none;
    const value = declaredValue(field, modifiers, kind);
    return `${optionText(field, choiceValue(field), t)}${value ? ` ${formatBonus(value)}` : ''}`;
  };
  const isUsed = (...names: FieldName[]) => declared.some((field) => names.includes(field.name));
  const calledShot = choiceOf('calledShot');
  const customBonus = fields.find((field) => field.name === 'customBonus');
  const mode = attackMode ?? 'normal';

  const armor = unevenArmor(target?.defense);

  type Tile = { key: string; title: string; summary: string; used: boolean; warning?: string; content: ReactNode };
  const tiles: Tile[] = [
    {
      key: 'calledShot',
      title: t('called-shot'),
      summary: choiceSummary('calledShot', t('no')),
      used: isUsed('calledShot'),
      warning: armor ? t('called-shot-armor-differs') : undefined,
      content: calledShot && (
        <CalledShotPicker
          value={choiceValue(calledShot)}
          penalty={modifiers.calledShotPenalty}
          armor={armor}
          onChange={(zone) => change(calledShot, zone)}
          onPenalty={(value) => patch({ calledShotPenalty: value })}
        />
      ),
    },
    ...(kind === 'melee'
      ? [
          {
            key: 'cover',
            title: t('cover'),
            summary: choiceSummary('cover', t('no')),
            used: isUsed('cover'),
            content: renderCover(),
          },
        ]
      : []),
    {
      key: 'restrictedQuarters',
      title: t('restricted-quarters'),
      summary: choiceSummary('restrictedQuarters', t('no')),
      used: isUsed('restrictedQuarters'),
      content: renderChoice('restrictedQuarters'),
    },
    {
      key: 'defender',
      title: t('modifier-section-defender'),
      summary:
        flagsOf(DEFENSE_FLAGS)
          .filter((field) => modifiers[field.name] === true)
          .map((field) => t(field.label))
          .join(', ') || t('modifier-defense-normal'),
      used: isUsed(...DEFENSE_FLAGS),
      content: renderFlags(DEFENSE_FLAGS),
    },
    ...(special && !spell
      ? [
          {
            key: 'mode',
            title: t('attack-mode'),
            summary: t(`attack-mode-${mode}`),
            used: mode !== 'normal',
            content: <AttackModeFields modifiers={modifiers} set={patch} />,
          },
        ]
      : []),
    {
      key: 'customBonus',
      title: t('custom-bonus'),
      summary: modifiers.customBonus ? formatBonus(modifiers.customBonus) : t('no'),
      used: isUsed('customBonus'),
      content: customBonus && (
        <Box sx={{ maxWidth: 220 }}>
          <NumberPadField
            steps={[-10, -5, 5, 10]}
            label={t('custom-bonus')}
            value={modifiers.customBonus || null}
            integer
            onChange={(value) => change(customBonus, value)}
          />
        </Box>
      ),
    },
  ];
  const names = { attacker: attacker.actorName, target: target?.actorName };
  const fromTarget =
    target && renderDial('positionalTarget', t('attack-position-target-question', names), target, attacker);
  const fromAttacker =
    target && renderDial('positionalSource', t('attack-position-source-question', names), attacker, target);
  // Narrower than its longest option asks for, so that the four paces go in one line
  const pace = renderChoice('pace', { optionWidth: 118 });
  const charge = renderChoice('chargeSpeed', {
    hint: (key) => (key === 'none' ? undefined : t(`charge-speed-${key}-hint`)),
  });
  const openTile = tiles.find((tile) => tile.key === open);
  const fromBehind = !!modifiers.positionalTarget && modifiers.positionalTarget !== 'none';

  return (
    <Stack direction={{ xs: 'column', md: 'row' }} useFlexGap sx={{ gap: 3, alignItems: { md: 'flex-start' } }}>
      <Stack spacing={3} sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {kind === 'melee' && target && (
            <Block title={t('attack-position')}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                {fromTarget}
                {fromAttacker}
              </Box>
            </Block>
          )}
          {kind === 'ranged' && (
            <Block title={t('cover')}>
              {renderCover(true)}
              {special && <MeleeCoverFields modifiers={modifiers} set={patch} sourceActorId={attacker.actorId} />}
            </Block>
          )}
          <Stack spacing={3}>
            <Block title={t('target')}>{renderFlags(TARGET_FLAGS)}</Block>
            <Block title={t('attacker')}>
              {pace}
              {charge}
              {renderFlags(ATTACKER_FLAGS)}
            </Block>
          </Stack>
        </Box>
        <Divider />
        <Block title={t('modifiers-uncommon')}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1 }}>
            {tiles.map((tile) => (
              <ButtonBase
                key={tile.key}
                aria-expanded={tile.key === open}
                onClick={() => setOpen(tile.key === open ? null : tile.key)}
                sx={(theme) => ({
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  px: 1.5,
                  py: 1,
                  minHeight: 56,
                  borderRadius: `${theme.radius.sm}px`,
                  border: 1,
                  borderColor: tile.warning
                    ? 'warning.main'
                    : tile.used || tile.key === open
                      ? 'primary.main'
                      : 'divider',
                  bgcolor: tile.key === open ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                  '&:hover': { borderColor: 'primary.main' },
                  '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                })}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {tile.title}
                </Typography>
                <Typography variant="caption" color={tile.used ? 'primary' : 'text.secondary'}>
                  {tile.summary}
                </Typography>
                {tile.warning && (
                  <Typography
                    variant="caption"
                    color="warning.main"
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}
                  >
                    <WarningAmberIcon sx={{ fontSize: 16 }} />
                    {tile.warning}
                  </Typography>
                )}
              </ButtonBase>
            ))}
          </Box>
          {openTile && (
            <Box
              ref={panel}
              role="region"
              aria-label={openTile.title}
              sx={(theme) => ({
                p: 2,
                borderRadius: `${theme.radius.sm}px`,
                bgcolor: alpha(theme.palette.text.primary, 0.04),
              })}
            >
              <Box sx={{ maxWidth: 640 }}>{openTile.content}</Box>
            </Box>
          )}
        </Block>
      </Stack>
      {/* Workspace spec 085, 3.2: the estimate stays in view while the modifiers scroll */}
      {/* On narrow tablets it goes first, above the modifiers */}
      <Box
        sx={{
          width: { xs: '100%', md: 260 },
          flexShrink: 0,
          order: { xs: -1, md: 0 },
          position: { md: 'sticky' },
          // Below the step bar, which is sticky too
          top: { md: 92 },
        }}
      >
        <Panel title={t('estimated-total')} sx={{ height: 'auto' }}>
          <Typography
            aria-live="polite"
            sx={{ fontSize: 40, lineHeight: 1, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
          >
            {estimatedTotal}
          </Typography>
          <Stack spacing={0.5}>
            <PreviewRow label={t('used-ob')} value={modifiers.bo ?? 0} plain />
            {declared.map((field) => (
              <PreviewRow
                key={field.name}
                label={declaredText(field, modifiers, t)}
                value={field.section === 'roll' ? declaredValue(field, modifiers, kind) : null}
                // The pace of a free movement made during the attack counts anyway
                onRemove={field.name === 'pace' && fieldHelp?.pace ? undefined : () => clear(field)}
              />
            ))}
            {specialRows.map((row) => (
              <PreviewRow
                key={row.key}
                label={t(`modifier-label-${row.key}`, { defaultValue: t(row.key) })}
                value={row.value}
              />
            ))}
          </Stack>
          {kind === 'melee' && fromBehind && target?.defense?.shield && (
            <Typography variant="body2" color="text.secondary">
              {t('attack-position-no-shield', { target: target.actorName })}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary" component="p">
            {t('roll-preview-note')}
          </Typography>
        </Panel>
      </Box>
    </Stack>
  );
};

const Block: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <Stack component="section" aria-label={title} spacing={1.5} sx={{ minWidth: 0 }}>
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
      {title}
    </Typography>
    {children}
  </Stack>
);

/** A line of the estimate: the OB (plain) or a modifier with its signed value, if it has one, and how to remove it. */
const PreviewRow: FC<{ label: string; value: number | null; plain?: boolean; onRemove?: () => void }> = ({
  label,
  value,
  plain = false,
  onRemove,
}) => {
  const { t } = useTranslation();
  let color = 'text.primary';
  if (!plain && value) color = value > 0 ? 'success.main' : 'error.main';
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minHeight: 28 }}>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0 }}>
        {label}
      </Typography>
      {value !== null && (
        <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }} color={color}>
          {plain ? value : signed(value)}
        </Typography>
      )}
      <Box sx={{ width: 28, display: 'flex', justifyContent: 'center' }}>
        {onRemove && (
          <IconButton size="small" aria-label={`${t('remove')}: ${label}`} onClick={onRemove} sx={{ p: 0.5 }}>
            <CloseIcon sx={{ fontSize: 16 }} />
          </IconButton>
        )}
      </Box>
    </Stack>
  );
};

export default AttackModifiersForm;
