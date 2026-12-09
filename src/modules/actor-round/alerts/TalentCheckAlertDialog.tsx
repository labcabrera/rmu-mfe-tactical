import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { Alert, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import {
  formatBonus,
  NumberPadField,
  OPEN_D100,
  RmuDialog,
  RollField,
  useApiNotify,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import { resolveAlert } from '../../api/actor-rounds';
import { ActorRound, ActorRoundAlert } from '../../api/actor-rounds.dto';
import { useCombatActions } from '../../combat/combat-context';
import { useBusyAction } from '../../hooks/useBusyAction';
import { attackLabel } from '../../services/attack-label';
import { actorOpenEnded } from '../../services/combat-talents-service';

/** Alerts resolved with one open-ended roll that has to go over 100 (workspace spec 119). */
export const TALENT_CHECK_ALERTS = ['iron-grip', 'passive-check'];
const PASSIVE_INJURED_BONUS = 30;
const PIVOT = 100;

/**
 * The maneuver that keeps a fumbled weapon in an Iron Grip, and the check that ends the passivity of a Passive actor
 * (+30 once hurt). The game master can change the bonus or dismiss the alert.
 */
const TalentCheckAlertDialog: FC<{
  actorRound: ActorRound;
  alert: ActorRoundAlert;
  open: boolean;
  onClose: () => void;
}> = ({ actorRound, alert, open, onClose }) => {
  const { t } = useTranslation();
  const auth = useAuth();
  const notify = useApiNotify();
  const { updateActorRound } = useCombatActions();
  const { busy, run } = useBusyAction();
  const modifierOf = (key: string) => alert.modifiers?.find((modifier) => modifier.key === key);
  const passive = alert.type === 'passive-check';
  const [roll, setRoll] = useState<number | null>(null);
  const [typedBonus, setTypedBonus] = useState<number | null>(null);
  const [injured, setInjured] = useState((modifierOf('injured')?.value ?? 0) > 0);
  const suggested = modifierOf('bonus')?.value ?? 0;
  const bonus = (typedBonus ?? suggested) + (passive && injured ? PASSIVE_INJURED_BONUS : 0);
  const total = roll === null ? null : roll + bonus;
  const outcomeText = (passed: boolean) => t(`${alert.type}-${passed ? 'passed' : 'failed'}`);

  const resolve = (check?: { roll: number; bonus: number }) =>
    run(
      resolveAlert(actorRound.id, alert.id, auth, undefined, undefined, check).then((updated) => {
        updateActorRound(updated);
        if (check) notify.success(outcomeText(check.roll + check.bonus > PIVOT));
        onClose();
      })
    );

  return (
    <RmuDialog
      open={open}
      onDismiss={onClose}
      maxWidth="sm"
      title={t(`alert-${alert.type}`)}
      subtitle={actorRound.actorName}
      buttons={[
        <Button key="cancel" onClick={onClose}>
          {t('cancel')}
        </Button>,
        <Button key="dismiss" disabled={busy} onClick={() => resolve()}>
          {t('dismiss')}
        </Button>,
        <Button
          key="resolve"
          variant="contained"
          disabled={busy || roll === null}
          onClick={() => roll !== null && resolve({ roll, bonus })}
        >
          {t('resolve')}
        </Button>,
      ]}
    >
      <Stack spacing={2}>
        <Alert severity="warning" variant="outlined">
          {t(`alert-${alert.type}-text`, { attack: attackLabel(modifierOf('attackName')?.modifier ?? '', t) })}
        </Alert>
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
            label={t('bonus')}
            value={typedBonus}
            onChange={setTypedBonus}
            placeholder={formatBonus(suggested)}
            integer
            allowNegatives
            disabled={busy}
          />
        </Stack>
        {passive && (
          <FormControlLabel
            control={<Switch checked={injured} onChange={(_, checked) => setInjured(checked)} disabled={busy} />}
            label={t('passive-check-injured', { value: formatBonus(PASSIVE_INJURED_BONUS) })}
          />
        )}
        <Typography variant="body2" aria-live="polite">
          {total === null
            ? t('talent-check-help', { bonus: formatBonus(bonus) })
            : `${t('total')} ${total} · ${outcomeText(total > PIVOT)}`}
        </Typography>
      </Stack>
    </RmuDialog>
  );
};

export default TalentCheckAlertDialog;
