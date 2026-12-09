import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { Alert, Button, Stack, Typography } from '@mui/material';
import {
  formatBonus,
  NumberPadField,
  OPEN_D100,
  RmuDialog,
  RollBreakdown,
  RollResultAlert,
  RollField,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import { fetchActorRound } from '../../api/actor-rounds';
import { ActorRound, ActorRoundAlert } from '../../api/actor-rounds.dto';
import { rollActorResistance } from '../../api/psychology';
import { ResistanceRollResult } from '../../api/psychology.dto';
import { useCombatActions } from '../../combat/combat-context';
import { useBusyAction } from '../../hooks/useBusyAction';
import { actorOpenEnded } from '../../services/combat-talents-service';
import { resistanceBonus } from '../psychology/ResistanceRollDialog';

export const PAIN_INTOLERANT_ALERT = 'pain-intolerant';

/**
 * Physical RR asked by an alert: the open-ended roll and the physical RR bonus (from the sheet, or typed for an NPC).
 * The API sets the attack level, applies the outcome and closes the alert. Of an actor dying in frenzy (workspace spec
 * 040, decision 14), which dies when it fails; and of a Pain Intolerant actor hit by an attack (workspace spec 119),
 * which falls unconscious.
 */
const PhysicalRrDialog: FC<{ actorRound: ActorRound; alert: ActorRoundAlert; open: boolean; onClose: () => void }> = ({
  actorRound,
  alert,
  open,
  onClose,
}) => {
  const { t } = useTranslation();
  const auth = useAuth();
  const { updateActorRound } = useCombatActions();
  const sheetBonus = resistanceBonus(actorRound, 'physical');
  const [roll, setRoll] = useState<number | null>(null);
  const [bonus, setBonus] = useState<number | null>(null);
  const { busy, run } = useBusyAction();
  const [result, setResult] = useState<ResistanceRollResult | null>(null);
  const pain = alert.type === PAIN_INTOLERANT_ALERT;
  const valueOf = (key: string) => alert.modifiers?.find((modifier) => modifier.key === key)?.value ?? 0;

  useEffect(() => {
    if (!open) return;
    setRoll(null);
    setBonus(null);
    setResult(null);
  }, [open]);

  const valid = roll !== null && (sheetBonus !== undefined || bonus !== null);

  const submit = () => {
    if (roll === null) return;
    run(
      rollActorResistance(
        actorRound.id,
        {
          kind: 'physical',
          attackLevel: 0,
          roll,
          ...(pain ? {} : { reason: 'frenzy-dying' as const }),
          alertId: alert.id,
          ...(bonus !== null ? { bonus } : {}),
        },
        auth
      ).then((rolled) => {
        setResult(rolled);
        return fetchActorRound(actorRound.id, auth).then(updateActorRound);
      })
    );
  };

  const outcome = ({ resisted, failure }: ResistanceRollResult) => {
    if (!pain) return t(resisted ? 'frenzy-dying-survives' : 'frenzy-dying-dies');
    return resisted ? t('pain-intolerant-resists') : t('pain-intolerant-falls', { count: Math.ceil(failure / 10) });
  };

  return (
    <RmuDialog
      open={open}
      onDismiss={onClose}
      title={t(pain ? 'alert-pain-intolerant' : 'frenzy-dying-rr')}
      subtitle={actorRound.actorName}
      maxWidth="sm"
      buttons={
        result ? (
          <Button variant="contained" onClick={onClose}>
            {t('close')}
          </Button>
        ) : (
          <>
            <Button onClick={onClose} disabled={busy}>
              {t('cancel')}
            </Button>
            <Button variant="contained" onClick={submit} disabled={!valid || busy}>
              {t('roll')}
            </Button>
          </>
        )
      }
    >
      {result ? (
        <RollResultAlert
          severity={result.resisted ? 'success' : 'error'}
          headline={
            result.resisted
              ? t('rr-resisted', { total: result.total, required: result.required })
              : t('rr-failed', { total: result.total, required: result.required, failure: result.failure })
          }
          lines={[outcome(result)]}
          breakdown={<RollBreakdown context="physical-rr" modifiers={result.breakdown} total={result.total} />}
        />
      ) : (
        <Stack spacing={2}>
          {pain && (
            <Alert severity="warning" variant="outlined">
              {t('alert-pain-intolerant-text', { damage: valueOf('damage'), level: valueOf('level') })}
            </Alert>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <RollField
              spec={OPEN_D100}
              value={roll}
              onChange={(value) => setRoll(value.total)}
              disabled={busy}
              openEnded={actorOpenEnded(actorRound)}
            />
            <NumberPadField
              steps={[-10, -5, 5, 10]}
              label={t('physical-rr-bonus')}
              value={bonus}
              onChange={setBonus}
              placeholder={sheetBonus !== undefined ? formatBonus(sheetBonus) : undefined}
              integer
              allowNegatives
              error={sheetBonus === undefined && bonus === null}
              disabled={busy}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {sheetBonus !== undefined
              ? t('physical-rr-bonus-sheet', { value: formatBonus(sheetBonus) })
              : t('physical-rr-bonus-required')}
          </Typography>
        </Stack>
      )}
    </RmuDialog>
  );
};

export default PhysicalRrDialog;
