import { FC, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@mui/material';
import { LoadingState, MfeRoot } from '@labcabrera-rmu/rmu-react-shared-lib';
import { Action } from '../modules/api/action.dto';
import { CombatProvider } from '../modules/combat/CombatProvider';
import { useCombatActions, useCombatGame, useCombatRound } from '../modules/combat/combat-context';
import MovementFlow from '../modules/combat-dashboard/flows/movement/MovementFlow';
import { isActionClosed } from '../modules/services/ap-service';

export type MovementActionProps = {
  gameId: string;
  actionId: string;
  /** The movement was resolved while this form was open: its distance is in `action.movement.calculated`. */
  onResolved?: (action: Action) => void;
  onDeleted?: () => void;
};

const resolved = (action: Action | undefined): boolean =>
  !!action && isActionClosed(action) && !!action.movement?.calculated;

const MovementActionForm: FC<MovementActionProps> = ({ gameId, actionId, onResolved, onDeleted }) => {
  const { t } = useTranslation();
  const { game } = useCombatGame();
  const { actorRounds, roundActions } = useCombatRound();
  const { setGameId } = useCombatActions();

  useEffect(() => {
    setGameId(gameId);
    return () => setGameId(null);
  }, [gameId, setGameId]);

  const loaded = game?.id === gameId && !!actorRounds && !!roundActions;
  const action = loaded ? roundActions.find((each) => each.id === actionId) : undefined;
  const actorRound = action ? actorRounds?.find((each) => each.actorId === action.actorId) : undefined;

  // Only a movement resolved here is reported: one that was already resolved when the form opened is not news.
  const wasResolved = useRef<boolean | null>(null);
  const isResolved = resolved(action);
  useEffect(() => {
    if (!action) return;
    if (wasResolved.current === false && isResolved) onResolved?.(action);
    wasResolved.current = isResolved;
  }, [action, isResolved, onResolved]);

  if (!loaded) return <LoadingState />;
  if (!action || !actorRound || action.actionType !== 'movement') {
    return <Alert severity="warning">{t('movement-action-not-found')}</Alert>;
  }
  return <MovementFlow action={action} actorRound={actorRound} onDeleted={() => onDeleted?.()} />;
};

/**
 * The movement form of the combat dashboard for other micro-frontends (workspace spec 106, decision 7): exposed through
 * Module Federation as `tactical/MovementAction`, so the tactical board resolves a movement with the same rules and
 * screens. It loads the combat of the game and brings its own providers; the host only needs the ones of the shell.
 */
const MovementAction: FC<MovementActionProps> = (props) => (
  // The shared lib is bundled with each micro-frontend, so the providers of the host are not the ones this code reads.
  <MfeRoot namespace="tactical">
    <CombatProvider>
      <MovementActionForm key={`${props.gameId}:${props.actionId}`} {...props} />
    </CombatProvider>
  </MfeRoot>
);

export default MovementAction;
