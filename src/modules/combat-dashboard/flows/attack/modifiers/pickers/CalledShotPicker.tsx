import { FC, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, alpha, Box, Stack, Typography, useTheme } from '@mui/material';
import { NumberPadField } from '@labcabrera-rmu/rmu-react-shared-lib';
import { Location as Zone, LocationArmor } from '../../location-armor';

/** ARIA role of each clickable zone. */
const RADIO = 'radio';

// Shapes of a simple front silhouette (viewBox 140 x 220). Arms and legs are two shapes each, one zone.
const SHAPES: { zone: Zone; shape: 'circle' | 'rect'; props: Record<string, number> }[] = [
  { zone: 'head', shape: 'circle', props: { cx: 70, cy: 26, r: 20 } },
  { zone: 'chest', shape: 'rect', props: { x: 44, y: 50, width: 52, height: 46, rx: 8 } },
  { zone: 'abdomen', shape: 'rect', props: { x: 46, y: 99, width: 48, height: 40, rx: 8 } },
  { zone: 'arms', shape: 'rect', props: { x: 18, y: 52, width: 22, height: 88, rx: 10 } },
  { zone: 'arms', shape: 'rect', props: { x: 100, y: 52, width: 22, height: 88, rx: 10 } },
  { zone: 'legs', shape: 'rect', props: { x: 46, y: 142, width: 22, height: 74, rx: 10 } },
  { zone: 'legs', shape: 'rect', props: { x: 72, y: 142, width: 22, height: 74, rx: 10 } },
];

/** Where the AT of each zone is written. */
const AT_POSITIONS: { zone: Zone; x: number; y: number }[] = [
  { zone: 'head', x: 70, y: 26 },
  { zone: 'chest', x: 70, y: 73 },
  { zone: 'abdomen', x: 70, y: 119 },
  { zone: 'arms', x: 29, y: 96 },
  { zone: 'arms', x: 111, y: 96 },
  { zone: 'legs', x: 57, y: 179 },
  { zone: 'legs', x: 83, y: 179 },
];

/**
 * Called shot as a silhouette: click (or focus and press Enter or Space) the part to aim at, and the chosen part again
 * to clear it. The penalty of the called shot can be changed once a part is chosen.
 * Against a target with a different armor by location, each part shows its AT, with the lowest ones in amber.
 */
const CalledShotPicker: FC<{
  value: string;
  penalty: number | null | undefined;
  armor: LocationArmor | null;
  onChange: (zone: string) => void;
  onPenalty: (penalty: number | null) => void;
}> = ({ value, penalty, armor, onChange, onPenalty }) => {
  const { t } = useTranslation();
  const theme = useTheme();

  // Choosing the zone already chosen clears the called shot.
  const choose = (zone: Zone) => onChange(value === zone ? 'none' : zone);
  const fill = (zone: Zone) => {
    if (value === zone) return theme.palette.primary.main;
    return armor?.lowest.includes(zone)
      ? alpha(theme.palette.warning.main, 0.4)
      : alpha(theme.palette.text.secondary, 0.22);
  };
  const nameOf = (zone: Zone) =>
    armor?.types[zone] === undefined ? t(zone) : `${t(zone)}, ${t('at-short')} ${armor.types[zone]}`;
  const onKeyDown = (zone: Zone) => (event: KeyboardEvent<SVGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(zone);
    }
  };

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Box
        component="svg"
        viewBox="0 0 140 220"
        role="radiogroup"
        aria-label={t('called-shot')}
        sx={{ width: 120, height: 190, flexShrink: 0, overflow: 'visible' }}
      >
        {SHAPES.map(({ zone, shape, props }, index) => {
          const Shape = shape;
          // Only the first shape of a zone is the focusable radio; the second one is part of it.
          const first = SHAPES.findIndex((s) => s.zone === zone) === index;
          return (
            <Shape
              key={index}
              {...props}
              fill={fill(zone)}
              stroke={value === zone ? theme.palette.primary.dark : theme.palette.divider}
              strokeWidth={1.5}
              style={{ cursor: 'pointer', transition: 'fill 150ms' }}
              onClick={() => choose(zone)}
              {...(first
                ? {
                    role: RADIO,
                    'aria-checked': value === zone,
                    'aria-label': nameOf(zone),
                    tabIndex: 0,
                    onKeyDown: onKeyDown(zone),
                  }
                : { 'aria-hidden': true })}
            >
              <title>{nameOf(zone)}</title>
            </Shape>
          );
        })}
        {armor &&
          AT_POSITIONS.map(({ zone, x, y }) => (
            <text
              key={`${zone}-${x}`}
              x={x}
              y={y}
              aria-hidden
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={15}
              fontWeight={700}
              fill={value === zone ? theme.palette.primary.contrastText : theme.palette.text.primary}
              pointerEvents="none"
            >
              {armor.types[zone]}
            </text>
          ))}
      </Box>
      <Stack spacing={1} sx={{ flex: 1, minWidth: 0, maxWidth: armor ? 420 : 280 }}>
        {armor && (
          <Alert severity="warning">
            {t('called-shot-armor-alert', {
              zones: armor.lowest.map((zone) => t(zone)).join(', '),
              at: armor.types[armor.lowest[0]],
            })}
          </Alert>
        )}
        <Typography variant="caption" color="text.secondary">
          {t('called-shot')}
        </Typography>
        {value === 'none' ? (
          <Typography variant="body2" color="text.secondary">
            {t('called-shot-hint')}
          </Typography>
        ) : (
          <>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {t(value)}
            </Typography>
            <NumberPadField
              steps={[-10, -5, 5, 10]}
              label={t('called-shot-penalty')}
              value={penalty ?? null}
              onChange={onPenalty}
              integer
            />
            <Typography variant="caption" color="text.secondary">
              {t('called-shot-clear-hint')}
            </Typography>
          </>
        )}
      </Stack>
    </Stack>
  );
};

export default CalledShotPicker;
