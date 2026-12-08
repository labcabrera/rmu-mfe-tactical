import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Chip, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ChipRow, formatBonus, OPEN_D100, RollCard, RollField } from '@labcabrera-rmu/rmu-react-shared-lib';
import { ParryDeclarationItem } from '../../../api/action.dto';
import { ActorRound } from '../../../api/actor-rounds.dto';
import { actorOpenEnded } from '../../../services/combat-talents-service';
import DifficultySelect from '../../../shared/selects/DifficultySelect';
import { MANEUVER_SUCCESS_FROM, maneuverCheck } from './maneuver-check';

/** What the game master enters for a pending maneuver: the defender's roll, or its outcome without a roll. */
export type ManeuverRollInput = { roll: number | null; difficulty: string; passed: boolean | null };

const MEDIUM = 'm';

export const emptyManeuverInput = (): ManeuverRollInput => ({ roll: null, difficulty: MEDIUM, passed: null });

/** The roll has been entered, or the game master has decided. */
export const isManeuverInputReady = (input: ManeuverRollInput | undefined): boolean =>
  !!input && (input.passed !== null || input.roll !== null);

/** What the API takes for the maneuver of a parry: the roll and its difficulty, or the game master's outcome. */
export const parryManeuverFields = (input: ManeuverRollInput | undefined): Partial<ParryDeclarationItem> => {
  if (!input) return {};
  if (input.passed !== null) return { maneuverResult: input.passed ? 'success' : 'failure' };
  return input.roll !== null ? { maneuverRoll: input.roll, maneuverDifficulty: input.difficulty } : {};
};

/** The penalties of the actor: the API takes them when it resolves the maneuver, and the prediction uses the same sum. */
export const maneuverPenaltyOf = (actor: ActorRound | undefined): number =>
  Math.min(
    0,
    (actor?.penalty?.modifiers ?? []).reduce((sum, modifier) => sum + modifier.value, 0)
  );

/**
 * An absolute maneuver of a defender in the parry step (workspace spec 077 and 084): its modifiers and the roll they
 * ask for, the roll, the difficulty (Medium by default), and the predicted total with whether it succeeds. The game
 * master may instead mark it passed or failed: the check stays in sight, it only informs.
 */
const ManeuverRollFields: FC<{
  label: string;
  input: ManeuverRollInput;
  onChange: (input: ManeuverRollInput) => void;
  /** What the skill is, with the weapon or shield it is for. */
  skillLabel: string;
  skill: number;
  penalty: number;
  actor?: ActorRound;
  disabled?: boolean;
}> = ({ label, input, onChange, skillLabel, skill, penalty, actor, disabled }) => {
  const { t } = useTranslation();
  const set = (patch: Partial<ManeuverRollInput>) => onChange({ ...input, ...patch });
  const check = maneuverCheck(input, skill, penalty);
  const decided = input.passed !== null;
  const passed = input.passed ?? check.success;
  const outcome = (success: boolean) => t(success ? 'shield-maneuver-passed' : 'shield-maneuver-failed');
  const modifiers = [
    { label: skillLabel, value: skill },
    ...(penalty ? [{ label: t('penalty'), value: penalty }] : []),
    { label: `${t('difficulty')} (${t(`difficulty-${input.difficulty}`)})`, value: check.difficulty },
  ];
  // Workspace spec 085, 2.4: the same card as the other rolls of the attack
  return (
    <RollCard
      title={label}
      status={passed === null ? 'pending' : passed ? 'done' : 'attention'}
      statusText={
        passed === null ? undefined : decided ? `${t('shield-maneuver-manual')}: ${outcome(passed)}` : outcome(passed)
      }
      field={
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 220px))' } }}>
          <RollField
            spec={OPEN_D100}
            label={t('maneuver-roll')}
            value={input.roll}
            onChange={(roll) => set({ roll: roll.total, passed: null })}
            onClear={() => set({ roll: null })}
            disabled={disabled || decided}
            openEnded={actorOpenEnded(actor)}
            fullWidth
          />
          <DifficultySelect
            value={input.difficulty}
            onChange={(value) => set({ difficulty: value })}
            disabled={disabled || decided}
            size="medium"
            minWidth={0}
          />
        </Box>
      }
      total={
        check.total === null ? undefined : (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            {check.total}
            <Chip
              component="span"
              size="small"
              color={check.success ? 'success' : 'error'}
              label={t(check.success ? 'success' : 'failure')}
            />
          </Box>
        )
      }
      totalLabel={t('predicted-total')}
      chips={
        <ChipRow>
          {modifiers.map((modifier) => (
            <Chip
              key={modifier.label}
              size="small"
              variant="outlined"
              color={modifier.value > 0 ? 'success' : modifier.value < 0 ? 'error' : 'default'}
              label={`${modifier.label}: ${formatBonus(modifier.value)}`}
            />
          ))}
          <Chip
            size="small"
            variant="outlined"
            color="primary"
            label={t('maneuver-roll-needed', { roll: check.needed, total: MANEUVER_SUCCESS_FROM })}
          />
        </ChipRow>
      }
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
        <Typography variant="caption" color="text.secondary">
          {t('shield-maneuver-manual')}
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={input.passed === null ? null : input.passed ? 'passed' : 'failed'}
          onChange={(_, value: string | null) => set({ passed: value === null ? null : value === 'passed' })}
          disabled={disabled}
          aria-label={t('shield-maneuver-manual')}
        >
          <ToggleButton value="passed" color="success">
            {t('shield-maneuver-passed')}
          </ToggleButton>
          <ToggleButton value="failed" color="error">
            {t('shield-maneuver-failed')}
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>
    </RollCard>
  );
};

export default ManeuverRollFields;
