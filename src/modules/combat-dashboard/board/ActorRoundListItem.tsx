import { FC, memo } from 'react';
import { useTranslation } from 'react-i18next';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import PriorityHighIcon from '@mui/icons-material/PriorityHigh';
import { alpha, Box, Button, Chip, Stack, type Theme, Typography } from '@mui/material';
import { ApPips, selectableSx } from '@labcabrera-rmu/rmu-react-shared-lib';
import ActorRoundEffectsSummary from '../../actor-round/alerts/ActorRoundEffectsSummary';
import { Action } from '../../api/action.dto';
import { ActorRound } from '../../api/actor-rounds.dto';
import { useCombatGame, useCombatRound } from '../../combat/combat-context';
import { useFactionColor } from '../../hooks/useFactionColor';
import { isActorRoundDown } from '../../services/actor-round-service';
import { apCapacity, type PhaseDeclaration } from '../../services/ap-service';
import { phaseNumber } from '../../services/phase-service';
import ActorAction from './ActorAction';
import ActorActions from './ActorActions';
import ActorRoundResume from './ActorRoundResume';
import ActorRoundInitiative from './initiative/ActorRoundInitiative';

const CombatActorRoundListItem: FC<{
  actorRound: ActorRound;
  /** The game phase, or `history` for an earlier round (read-only). */
  displayPhase: string;
  onActorRoundView: (actorRound: ActorRound) => void;
  onOpenAction: (action: Action) => void;
  /** Set while actions can be declared: opens the action palette. */
  onDeclare?: (actorRound: ActorRound, anchor: HTMLElement) => void;
  /** Below `md`: a card with the actions of one phase instead of a row of the board grid. */
  compact?: boolean;
  /** The board has an effects column (when it is wide enough); otherwise compact effects go into the actor cell. */
  withEffects?: boolean;
  columns: string;
  /** Phase whose actions the compact card shows. */
  phonePhase?: number;
  selected?: boolean;
  /** Where the actor stands in the declarations of the current phase; undefined when it does not apply. */
  phaseDeclaration?: PhaseDeclaration;
}> = ({
  actorRound,
  displayPhase,
  onActorRoundView,
  onOpenAction,
  onDeclare,
  compact = false,
  withEffects = true,
  columns,
  phonePhase = 1,
  selected = false,
  phaseDeclaration,
}) => {
  const { t } = useTranslation();
  const { game } = useCombatGame();
  const factionColor = useFactionColor();

  if (!actorRound || !game) return null;

  const currentPhase = phaseNumber(displayPhase);
  const down = isActorRoundDown(actorRound);
  const effects = <ActorRoundEffectsSummary actorRound={actorRound} />;
  // The phone card has room for the full chips; the narrow actor cell of the grid gets compact badges.
  const actorCellEffects = compact ? (
    effects
  ) : withEffects ? undefined : (
    <ActorRoundEffectsSummary actorRound={actorRound} compact />
  );
  const resume = (
    <ActorRoundResume
      actorRound={actorRound}
      selected={selected}
      onActorRoundView={onActorRoundView}
      extra={actorCellEffects}
    />
  );
  const initiative = <ActorRoundInitiative actorRound={actorRound} />;
  const declaration = onDeclare && !down && (
    <Button
      variant="outlined"
      size="small"
      startIcon={<AddIcon />}
      fullWidth={compact}
      onClick={(e) => onDeclare(actorRound, e.currentTarget)}
    >
      {t('declare')}
    </Button>
  );
  const turn = phaseDeclaration === 'turn';
  const declarationState = phaseDeclaration && (
    <Chip
      size="small"
      variant={turn ? 'filled' : 'outlined'}
      color={turn ? 'warning' : phaseDeclaration === 'declared' ? 'success' : 'default'}
      icon={phaseDeclaration === 'declared' ? <CheckIcon /> : turn ? <PriorityHighIcon /> : undefined}
      label={t(`phase-declaration-${phaseDeclaration}`)}
    />
  );
  const cellSx = { minWidth: 0, borderLeft: 1, borderColor: 'divider' };
  // Action points of each phase (spec 011, §8.1): earlier rounds show them as they ended.
  const pips = (
    <ApPips
      capacity={apCapacity(actorRound)}
      ledger={actorRound.apLedger}
      currentPhase={currentPhase <= 4 ? currentPhase : 0}
    />
  );

  if (compact) {
    return (
      <Box
        sx={[
          selectableSx(selected),
          turn && ((theme: Theme) => ({ outline: `2px solid ${theme.palette.warning.main}`, outlineOffset: -2 })),
          {
            overflow: 'hidden',
            cursor: 'default',
            borderLeft: `4px solid ${factionColor(actorRound.factionId)}`,
          },
        ]}
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 132px' }}>
          {resume}
          <Box sx={cellSx}>{initiative}</Box>
        </Box>
        {(declaration || declarationState) && (
          <Stack spacing={1} sx={{ p: 1, borderTop: 1, borderColor: 'divider', alignItems: 'flex-start' }}>
            {declarationState}
            {declaration}
          </Stack>
        )}
        <Box sx={{ px: 1, py: 0.75, borderTop: 1, borderColor: 'divider' }}>{pips}</Box>
        <PhaseActions
          actorId={actorRound.actorId}
          phase={phonePhase}
          currentPhase={currentPhase}
          onClick={onOpenAction}
        />
      </Box>
    );
  }

  return (
    <Box
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: columns,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: selected ? alpha(theme.palette.primary.main, 0.12) : undefined,
        // The actor whose turn it is to declare stands out (it has the initiative and no action in the phase).
        ...(turn && { boxShadow: `inset 0 0 0 2px ${theme.palette.warning.main}`, position: 'relative', zIndex: 1 }),
      })}
    >
      <Box
        sx={(theme) => ({
          position: 'sticky',
          left: 0,
          zIndex: 1,
          minWidth: 0,
          // Opaque, so the scrolled cells pass under it.
          bgcolor: selected
            ? `color-mix(in srgb, ${theme.palette.primary.main} 12%, ${theme.palette.background.paper})`
            : 'background.paper',
          // A thin stripe in the faction color tells the sides apart without changing the board.
          boxShadow: `inset 4px 0 0 ${factionColor(actorRound.factionId)}`,
        })}
      >
        {resume}
      </Box>
      <Box sx={cellSx}>{initiative}</Box>
      <Stack spacing={1} sx={{ ...cellSx, alignItems: 'center', p: 1 }}>
        {declaration}
        {declarationState}
      </Stack>
      <Box sx={{ ...cellSx, gridColumn: 'span 4', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ flex: 1 }}>
          <ActorActions actorId={actorRound.actorId} currentPhase={currentPhase} onActionClick={onOpenAction} />
        </Box>
        {/* Same padding and gap as the action grid, so each phase's points sit under its column. */}
        <Box sx={{ px: 1, pb: 1 }}>{pips}</Box>
      </Box>
      {withEffects && <Box sx={cellSx}>{effects}</Box>}
    </Box>
  );
};

/** Compact card: the actions of the actor that take place in one phase. */
const PhaseActions: FC<{
  actorId: string;
  phase: number;
  currentPhase: number;
  onClick: (action: Action) => void;
}> = ({ actorId, phase, currentPhase, onClick }) => {
  const { t } = useTranslation();
  const { roundActions } = useCombatRound();
  const actions = (roundActions ?? []).filter(
    (a) => a.actorId === actorId && a.phaseStart <= phase && (a.phaseEnd ?? currentPhase) >= phase
  );
  return (
    <Stack spacing={0.75} sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>
      {actions.length === 0 && (
        <Typography variant="caption" color="text.secondary">
          {t('no-actions-in-phase')}
        </Typography>
      )}
      {actions.map((action) => (
        <Box key={action.id} sx={{ height: 40 }}>
          <ActorAction action={action} onClick={() => onClick(action)} />
        </Box>
      ))}
    </Stack>
  );
};

export default memo(CombatActorRoundListItem);
