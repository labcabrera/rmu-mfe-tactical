import { FC, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import CasinoIcon from '@mui/icons-material/Casino';
import { Box, Button, Stack, Tooltip, Typography } from '@mui/material';
import {
  ConfirmDialog,
  randomizeInitiatives,
  startPhase,
  startRound,
  TacticalGame,
  useApiNotify,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import type { TFunction } from 'i18next';
import type { Action } from '../../api/action.dto';
import type { ActorRound } from '../../api/actor-rounds.dto';
import { useCombatActions, useCombatGame, useCombatRound } from '../../combat/combat-context';
import { useOpenRounds } from '../../hooks/useOpenRounds';
import { useShortcut } from '../../hooks/useShortcut';
import { isActorRoundDown, isActorRoundFlatfooted } from '../../services/actor-round-service';
import { ActionDestiny, actionDestiny, freeMovementCandidates, isActionClosed } from '../../services/ap-service';
import { isGameFinished } from '../../services/game-service';
import { phaseNumber } from '../../services/phase-service';
import { canManageTactical } from '../../shared/permissions';
import { actionLabel } from './action-view';

/** Flatfooted actors do not roll initiative (§8.3 Surprise), like the ones that are down. */
const rollsInitiative = (actorRound: ActorRound) =>
  !isActorRoundDown(actorRound) && !isActorRoundFlatfooted(actorRound);

/** Name of a phase in the stepper. */
export const usePhaseLabel = () => {
  const { t } = useTranslation();
  return (phase: string) => {
    if (phase.startsWith('phase_')) return t('phase-n', { phase: phase.replace('phase_', '') });
    if (phase === 'declare_initiative') return t('initiative');
    return t(phase);
  };
};

/** What the primary button does in each phase. */
const useNextStepLabel = () => {
  const { t } = useTranslation();
  return (game: TacticalGame) => {
    if (game.phase === 'declare_initiative') return t('start-phase-n', { phase: 1 });
    if (game.phase === 'upkeep') return t('start-round-n', { round: game.round + 1 });
    const phase = parseInt(game.phase.replace('phase_', ''));
    return phase >= 4 ? t('start-upkeep') : t('start-phase-n', { phase: phase + 1 });
  };
};

type PendingAction = { key: string; line: string; destiny: ActionDestiny };

/**
 * Open and held actions that the next step leaves behind, as "Actor: action" lines with what will happen to them
 * (spec 011, §5): they go on with 1 AP more, are interrupted when the actor cannot act, stay open into the upkeep,
 * and at the end of the round go on in the next one (open rounds) or expire. The API does it on its own.
 */
const pendingActions = (
  game: TacticalGame,
  actions: Action[],
  actorRounds: ActorRound[],
  t: TFunction,
  openRounds: boolean
): PendingAction[] => {
  const phase = game.phase === 'declare_initiative' ? 0 : phaseNumber(game.phase);
  return actions
    .filter((action) => !isActionClosed(action) && action.phaseStart <= Math.max(phase, 1))
    .map((action) => {
      const actorRound = actorRounds.find((ar) => ar.actorId === action.actorId);
      return {
        key: action.id,
        line: `${actorRound?.actorName ?? ''}: ${actionLabel(action, t, actorRounds)}`,
        destiny: actionDestiny(action, actorRound, phase, openRounds),
      };
    });
};

/**
 * Actors able to act that have no action in the phase being left (workspace spec 089): a reminder for whoever manages
 * the game before moving on, which never blocks it.
 */
const actorsWithoutAction = (game: TacticalGame, actions: Action[], actorRounds: ActorRound[]): ActorRound[] =>
  game.phase.startsWith('phase_') && canManageTactical(game)
    ? freeMovementCandidates(actorRounds, actions, phaseNumber(game.phase))
    : [];

/**
 * The step buttons of the round: roll every initiative while they are declared, and one primary button that says what
 * it does ("Start phase 2"), asking first when actions or actors are left behind. Nothing in an earlier round or a
 * finished game. Also the tactical board shows them (workspace spec 107, decision 6).
 */
const RoundStepButtons: FC<{
  /** The N key does what the primary button does. */
  shortcut?: boolean;
  /** The game moved on, or the initiatives were rolled. */
  onAdvanced?: (game: TacticalGame) => void;
}> = ({ shortcut = true, onAdvanced }) => {
  const { t } = useTranslation();
  const auth = useAuth();
  const notify = useApiNotify();
  const phaseLabel = usePhaseLabel();
  const nextStepLabel = useNextStepLabel();
  const { game } = useCombatGame();
  const { actorRounds, roundActions, displayRound } = useCombatRound();
  const { setGame, setDisplayRound, setRoundActorSort, refreshActorRounds } = useCombatActions();
  const openRounds = useOpenRounds();
  const [confirm, setConfirm] = useState<'next' | 'initiatives' | null>(null);
  const advanceRef = useRef<() => void>(() => undefined);

  // N does what the main button does: start the next phase or round, asking first when something is pending.
  useShortcut(
    ['n', 'N'],
    () => {
      if (!game || !actorRounds || displayRound !== game.round || isGameFinished(game)) return false;
      const missingInitiative = actorRounds.some((ar) => rollsInitiative(ar) && !ar.initiative?.roll);
      if (game.phase === 'declare_initiative' && missingInitiative) return false;
      const actions = roundActions ?? [];
      if (
        pendingActions(game, actions, actorRounds, t, openRounds).length > 0 ||
        actorsWithoutAction(game, actions, actorRounds).length > 0
      )
        setConfirm('next');
      else advanceRef.current();
    },
    shortcut
  );

  if (!game || !actorRounds || displayRound !== game.round || isGameFinished(game)) return null;

  const active = actorRounds.filter(rollsInitiative);
  const undeclared = active.filter((ar) => !ar.initiative?.roll);
  const pending = pendingActions(game, roundActions ?? [], actorRounds, t, openRounds);
  const withoutAction = actorsWithoutAction(game, roundActions ?? [], actorRounds);
  const blocked = game.phase === 'declare_initiative' && undeclared.length > 0;

  const advance = () => {
    setConfirm(null);
    const call = game.phase === 'upkeep' ? startRound(game.id, auth) : startPhase(game.id, auth);
    call
      .then((updated: TacticalGame) => {
        setGame(updated);
        setDisplayRound(updated.round);
        onAdvanced?.(updated);
        notify.success(
          updated.phase === 'declare_initiative' ? t('round-n', { round: updated.round }) : phaseLabel(updated.phase)
        );
      })
      .catch((err) => notify.error(err));
  };

  advanceRef.current = advance;

  const rollInitiatives = () => {
    setConfirm(null);
    randomizeInitiatives(game.id, auth)
      .then(() => {
        setRoundActorSort('initiative');
        refreshActorRounds();
        notify.success(t('initiatives-rolled'));
        onAdvanced?.(game);
      })
      .catch((err) => notify.error(err));
  };

  return (
    <>
      {game.phase === 'declare_initiative' && (
        <Button
          variant="outlined"
          startIcon={<CasinoIcon />}
          onClick={() => (undeclared.length === active.length ? rollInitiatives() : setConfirm('initiatives'))}
        >
          {t('roll-all-initiatives')}
        </Button>
      )}
      {
        <Tooltip title={blocked ? t('pending-initiatives-n', { count: undeclared.length }) : ''}>
          <span>
            <Button
              variant="contained"
              disabled={blocked}
              onClick={() => (pending.length > 0 || withoutAction.length > 0 ? setConfirm('next') : advance())}
            >
              {nextStepLabel(game)}
            </Button>
          </span>
        </Tooltip>
      }
      <ConfirmDialog
        open={confirm === 'next'}
        title={nextStepLabel(game)}
        message={
          <Stack spacing={1}>
            {withoutAction.length > 0 && (
              <>
                <Typography>{t('undeclared-actors-n', { count: withoutAction.length })}</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {withoutAction.map((actorRound) => (
                    <Typography component="li" variant="body2" key={actorRound.actorId}>
                      {actorRound.actorName}
                    </Typography>
                  ))}
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {t('undeclared-actors-help')}
                </Typography>
              </>
            )}
            {pending.length > 0 && (
              <>
                <Typography>{t('open-actions-n', { count: pending.length })}</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {pending.map((item) => (
                    <Typography component="li" variant="body2" key={item.key}>
                      {item.line}
                      <Typography
                        component="span"
                        variant="body2"
                        sx={{ fontWeight: 600 }}
                        color={
                          item.destiny === 'interrupted' || item.destiny === 'expires'
                            ? 'warning.main'
                            : 'text.secondary'
                        }
                      >
                        {` → ${t(`action-destiny-${item.destiny}`)}`}
                      </Typography>
                    </Typography>
                  ))}
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {t('action-destiny-help')}
                </Typography>
              </>
            )}
          </Stack>
        }
        confirmLabel={nextStepLabel(game)}
        onClose={() => setConfirm(null)}
        onConfirm={advance}
      />
      <ConfirmDialog
        open={confirm === 'initiatives'}
        title={t('roll-all-initiatives')}
        message={t('roll-all-initiatives-confirmation')}
        confirmLabel={t('roll-all-initiatives')}
        onClose={() => setConfirm(null)}
        onConfirm={rollInitiatives}
      />
    </>
  );
};

export default RoundStepButtons;
