import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import SortIcon from '@mui/icons-material/Sort';
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha';
import {
  Box,
  Paper,
  Stack,
  Step,
  StepLabel,
  // The round phase indicator is horizontal, not a guided flow: FlowSteps has no such variant (spec 066).
  // eslint-disable-next-line no-restricted-imports
  Stepper,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { LiveIndicator } from '@labcabrera-rmu/rmu-react-shared-lib';
import RoundStepButtons, { usePhaseLabel } from '../modules/combat-dashboard/board/RoundStepButtons';
import { useCombatGame, useCombatLive, useCombatRound, type RoundActorSort } from '../modules/combat/combat-context';
import { isGameFinished } from '../modules/services/game-service';
import { PHASES } from '../modules/services/phase-service';
import { canManageTactical } from '../modules/shared/permissions';

/**
 * The round header of the combat dashboard for the tactical board: the round, the phase stepper, the order of the
 * actors and the step buttons, with the look of `CombatRoundHeader`. The board always shows the current round, so it
 * has no history; the order belongs to the board, which lists the actors.
 */
const BoardRoundHeader: FC<{ sort: RoundActorSort; onSortChange: (sort: RoundActorSort) => void }> = ({
  sort,
  onSortChange,
}) => {
  const { t } = useTranslation();
  const phaseLabel = usePhaseLabel();
  const { game } = useCombatGame();
  const { actorRounds } = useCombatRound();
  const { status: live } = useCombatLive();

  if (!game || !actorRounds) return null;
  const playing = !isGameFinished(game);

  return (
    <Paper square sx={{ px: 2, py: 1 }}>
      <Stack
        direction={playing ? { xs: 'column', md: 'row' } : 'row'}
        spacing={1.5}
        sx={{ alignItems: playing ? { md: 'center' } : 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="h6" component="h2" sx={{ whiteSpace: 'nowrap' }}>
          {t('round-n', { round: game.round })}
        </Typography>

        {playing && (
          <Box sx={{ flex: 1, minWidth: 0, overflowX: 'auto' }}>
            <Stepper activeStep={PHASES.indexOf(game.phase)} alternativeLabel sx={{ minWidth: 420 }}>
              {PHASES.map((phase) => (
                <Step key={phase}>
                  <StepLabel>{phaseLabel(phase)}</StepLabel>
                </Step>
              ))}
            </Stepper>
          </Box>
        )}

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
          <LiveIndicator status={live} />
          <ToggleButtonGroup
            exclusive
            size="small"
            value={sort}
            aria-label={t('sort-order')}
            onChange={(_, next: RoundActorSort | null) => next && onSortChange(next)}
          >
            <ToggleButton value="name" aria-label={t('sort-by-name')}>
              <SortByAlphaIcon fontSize="small" sx={{ mr: 0.5 }} />
              {t('sort-name')}
            </ToggleButton>
            <ToggleButton value="initiative" aria-label={t('sort-by-initiative')}>
              <SortIcon fontSize="small" sx={{ mr: 0.5 }} />
              {t('sort-initiative')}
            </ToggleButton>
          </ToggleButtonGroup>
          {playing && canManageTactical(game) && <RoundStepButtons shortcut={false} />}
        </Stack>
      </Stack>
    </Paper>
  );
};

export default BoardRoundHeader;
