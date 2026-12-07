import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FlagIcon from '@mui/icons-material/Flag';
import HistoryIcon from '@mui/icons-material/History';
import PsychologyIcon from '@mui/icons-material/Psychology';
import SortIcon from '@mui/icons-material/Sort';
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha';
import {
  Alert,
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  Step,
  StepLabel,
  // The round phase indicator is horizontal, not a guided flow: FlowSteps has no such variant (spec 066).
  // eslint-disable-next-line no-restricted-imports
  Stepper,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { LiveIndicator } from '@labcabrera-rmu/rmu-react-shared-lib';
import GroupCheckDialog from '../../actor-round/psychology/group-check/GroupCheckDialog';
import {
  useCombatGame,
  useCombatLive,
  useCombatRound,
  useCombatActions,
  type RoundActorSort,
} from '../../combat/combat-context';
import { isGameFinished } from '../../services/game-service';
import { PHASES } from '../../services/phase-service';
import RoundStepButtons, { usePhaseLabel } from './RoundStepButtons';
import SideStrengthStrip from './SideStrengthStrip';

/**
 * Header of the round board: the round (with a read-only history mode for earlier rounds), the phase
 * stepper, the order of the actors, and one primary button that says what it does ("Start phase 2"). It
 * asks for confirmation when something is left unresolved.
 */
const CombatRoundHeader: FC = () => {
  const { t } = useTranslation();
  const phaseLabel = usePhaseLabel();
  const { game } = useCombatGame();
  const { actorRounds, displayRound, roundActorSort } = useCombatRound();
  const { status: live } = useCombatLive();
  const { setDisplayRound, setRoundActorSort } = useCombatActions();
  const [groupChecks, setGroupChecks] = useState(false);

  if (!game || !actorRounds || displayRound === null) return null;

  const history = displayRound !== game.round;
  // A finished game is read-only (spec 013): no phase to advance, no initiative to roll.
  const finished = isGameFinished(game);
  const playing = !history && !finished;

  return (
    <Paper sx={{ p: 1.5 }}>
      <Stack spacing={1.5}>
        {/* Without the stepper (history, finished game) the round and the buttons share one line on every screen. */}
        <Stack
          direction={playing ? { xs: 'column', md: 'row' } : 'row'}
          spacing={1.5}
          sx={{ alignItems: playing ? { md: 'center' } : 'center', justifyContent: 'space-between' }}
        >
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Tooltip title={t('display-previous-round')}>
              <span>
                <IconButton
                  aria-label={t('display-previous-round')}
                  disabled={displayRound <= 1}
                  onClick={() => setDisplayRound(displayRound - 1)}
                >
                  <ChevronLeftIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Typography variant="h6" component="h2" sx={{ px: 0.5 }}>
              {t('round-n', { round: displayRound })}
            </Typography>
            <Tooltip title={t('display-next-round')}>
              <span>
                <IconButton
                  aria-label={t('display-next-round')}
                  disabled={!history}
                  onClick={() => setDisplayRound(displayRound + 1)}
                >
                  <ChevronRightIcon />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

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
              value={roundActorSort}
              aria-label={t('sort-order')}
              onChange={(_, sort: RoundActorSort | null) => sort && setRoundActorSort(sort)}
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
            {playing && (
              // Spec 022: fear, morale and rally checks of a group, for the game master.
              <Tooltip title={t('group-checks')}>
                <IconButton aria-label={t('group-checks')} onClick={() => setGroupChecks(true)}>
                  <PsychologyIcon />
                </IconButton>
              </Tooltip>
            )}
            {playing && <RoundStepButtons />}
          </Stack>
        </Stack>

        {/* Workspace spec 100: the strength of every side, hidden with one side only. */}
        <SideStrengthStrip />

        {finished && (
          <Alert severity="info" icon={<FlagIcon />}>
            {t('tactical-game-finished-read-only')}
          </Alert>
        )}
        {history && (
          <Alert
            severity="info"
            icon={<HistoryIcon />}
            action={
              <Button color="inherit" size="small" onClick={() => setDisplayRound(game.round)}>
                {t('back-to-current-round')}
              </Button>
            }
          >
            {t('viewing-round-read-only', { round: displayRound })}
          </Alert>
        )}
      </Stack>

      <GroupCheckDialog open={groupChecks} onClose={() => setGroupChecks(false)} />
    </Paper>
  );
};

export default CombatRoundHeader;
