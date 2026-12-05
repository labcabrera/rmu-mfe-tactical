import { FC, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MfeRoot } from '@labcabrera-rmu/rmu-react-shared-lib';
import { Action } from '../modules/api/action.dto';
import RoundStepButtons from '../modules/combat-dashboard/board/RoundStepButtons';
import ActionResolutionDialog from '../modules/combat-dashboard/dialogs/ActionResolutionDialog';
import ActionPalette from '../modules/combat-dashboard/panel/ActionPalette';
import { CombatProvider } from '../modules/combat/CombatProvider';
import { BoardTargeting, BoardTargetingContext } from '../modules/combat/board-targeting-context';
import { useCombatActions, useCombatGame, useCombatRound } from '../modules/combat/combat-context';
import { isGameFinished } from '../modules/services/game-service';
import { phaseNumber } from '../modules/services/phase-service';
import { canManageTactical } from '../modules/shared/permissions';

export type BoardCombatProps = {
  gameId: string;
  /** Where the step buttons of the round go (roll initiatives, start the next phase or round); none without it. */
  stepsContainer?: HTMLElement | null;
  /** The actor whose action palette is open, and the element it hangs from. */
  declare?: { actorId: string; anchorEl: HTMLElement | null } | null;
  onDeclareClose: () => void;
  onDeclared: (action: Action) => void;
  /** The action open in the resolution dialog. */
  actionId?: string | null;
  /** What the board knows about the attack of the open action. Keep its identity while it does not change. */
  targeting?: BoardTargeting | null;
  onActionClose: () => void;
  /** The open action changed its status (prepared, resolved...). */
  onActionChanged?: (action: Action) => void;
  /** The game, the round or its actions changed here: the host reads them again. */
  onChanged: () => void;
  /** Bumped by the host when it changed the combat on its own: everything is loaded again. */
  refreshToken?: number;
};

const Combat: FC<BoardCombatProps> = ({
  gameId,
  stepsContainer,
  declare,
  onDeclareClose,
  onDeclared,
  actionId,
  targeting,
  onActionClose,
  onActionChanged,
  onChanged,
  refreshToken = 0,
}) => {
  const { game } = useCombatGame();
  const { actorRounds, roundActions, displayRound } = useCombatRound();
  const { setGameId, setDisplayRound, reloadCombat } = useCombatActions();

  useEffect(() => {
    setGameId(gameId);
    return () => setGameId(null);
  }, [gameId, setGameId]);

  // The board always shows the current round.
  useEffect(() => {
    if (game && displayRound !== null && displayRound !== game.round) setDisplayRound(game.round);
  }, [game, displayRound, setDisplayRound]);

  const firstToken = useRef(refreshToken);
  useEffect(() => {
    if (refreshToken !== firstToken.current) reloadCombat();
    // Only the token asks for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const loaded = !!game && game.id === gameId && !!actorRounds && !!roundActions;

  // What changes here reaches the host; the first load is not a change.
  const changed = useRef(onChanged);
  changed.current = onChanged;
  const seen = useRef(false);
  useEffect(() => {
    if (!loaded) return;
    if (seen.current) changed.current();
    seen.current = true;
  }, [loaded, game?.phase, game?.round, game?.status, actorRounds, roundActions]);

  const action = loaded && actionId ? roundActions.find((each) => each.id === actionId) : undefined;
  const actorRound = action ? actorRounds?.find((each) => each.actorId === action.actorId) : undefined;

  const actionChanged = useRef(onActionChanged);
  actionChanged.current = onActionChanged;
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    if (!action) {
      lastStatus.current = null;
      return;
    }
    const key = `${action.id}:${action.status}`;
    const previous = lastStatus.current;
    lastStatus.current = key;
    if (previous !== null && previous !== key && previous.startsWith(`${action.id}:`)) actionChanged.current?.(action);
  }, [action]);

  if (!loaded) return null;

  const declaring = declare ? actorRounds.find((each) => each.actorId === declare.actorId) : undefined;
  const canDeclare = !isGameFinished(game) && game.phase.startsWith('phase_');
  return (
    <>
      {stepsContainer && canManageTactical(game) && createPortal(<RoundStepButtons shortcut={false} />, stepsContainer)}
      <ActionPalette
        actorRound={canDeclare ? (declaring ?? null) : null}
        phase={phaseNumber(game.phase)}
        anchorEl={declare?.anchorEl ?? null}
        onClose={onDeclareClose}
        onCreated={onDeclared}
      />
      <BoardTargetingContext.Provider value={targeting ?? null}>
        <ActionResolutionDialog
          action={action}
          actorRound={actorRound}
          onClose={onActionClose}
          onDeleted={onActionClose}
        />
      </BoardTargetingContext.Provider>
    </>
  );
};

/**
 * The combat of the dashboard for the tactical board (workspace spec 107), exposed through Module Federation as
 * `tactical/BoardCombat`: the action palette, the resolution dialog of any action and the step buttons of the round,
 * over one load of the combat. The board keeps the layout and tells this module what to open; the rules and the
 * screens are the ones of the dashboard.
 */
const BoardCombat: FC<BoardCombatProps> = (props) => (
  // The shared lib is bundled with each micro-frontend, so the providers of the host are not the ones this code reads.
  <MfeRoot namespace="tactical">
    <CombatProvider>
      <Combat {...props} />
    </CombatProvider>
  </MfeRoot>
);

export default BoardCombat;
