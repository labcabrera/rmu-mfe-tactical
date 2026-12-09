import { FC, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { alpha, Box, Stack, Typography, useTheme } from '@mui/material';
import { EntityAvatar, formatBonus, OptionGroup } from '@labcabrera-rmu/rmu-react-shared-lib';
import { ModifierOption } from '../attack-modifier-fields';
import { Arc, middleOf, pointAt, ringPath, SECTORS } from './position-sectors';

type Combatant = { name: string; imageUrl?: string | null };

const INNER = 46;
const OUTER = 104;
const MIDDLE = (INNER + OUTER) / 2;
/** Half of the drawing: the dial goes from -HALF to HALF. */
const HALF = 108;

/**
 * Where a combatant stands around another, which faces up: click the front, a flank or the rear, or use the options
 * under the drawing, which are the ones for the keyboard and screen readers; the values are in the drawing. The options are, in order, the front (no
 * modifier), the flank and the rear.
 */
const PositionDial: FC<{
  title: string;
  center: Combatant;
  other: Combatant;
  options: ModifierOption[];
  value: string;
  onChange: (key: string) => void;
}> = ({ title, center, other, options, value, onChange }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const titleId = useId();
  const arcs: Arc[] = ['front', 'flank', 'rear'];
  const optionOf = (arc: Arc) => options[arcs.indexOf(arc)];
  const selected =
    arcs[
      Math.max(
        0,
        options.findIndex((option) => option.key === value)
      )
    ];
  const place = pointAt(middleOf(SECTORS.find((sector) => sector.arc === selected)!), MIDDLE);
  const colors: Record<Arc, string> = {
    front: theme.palette.primary.main,
    flank: theme.palette.warning.main,
    rear: theme.palette.error.main,
  };
  const percent = (coordinate: number) => `${((coordinate + HALF) / (2 * HALF)) * 100}%`;
  const avatarSx = (x: number, y: number) =>
    ({
      position: 'absolute',
      left: percent(x),
      top: percent(y),
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none',
      display: 'flex',
    }) as const;

  return (
    <Stack role="group" aria-labelledby={titleId} spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
      <Typography id={titleId} variant="body2" color="text.secondary" align="center">
        {title}
      </Typography>
      <Box aria-hidden sx={{ position: 'relative', width: '100%', maxWidth: 200 }}>
        <svg viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`} style={{ display: 'block', width: '100%' }}>
          {SECTORS.map((sector) => (
            <path
              key={sector.from}
              d={ringPath(sector.from, sector.to, INNER, OUTER)}
              fill={alpha(colors[sector.arc], sector.arc === selected ? 0.5 : 0.14)}
              stroke={theme.palette.background.paper}
              strokeWidth={2}
              style={{ cursor: 'pointer' }}
              onClick={() => onChange(optionOf(sector.arc).key)}
            />
          ))}
          <path d={`M -8 -36 L 0 -45 L 8 -36 Z`} fill={theme.palette.text.secondary} />
          {SECTORS.map((sector, index) => {
            const option = optionOf(sector.arc);
            // The other combatant takes the place of the value in the first sector of the chosen arc
            const taken = sector.arc === selected && SECTORS.findIndex((each) => each.arc === sector.arc) === index;
            if (taken || !option.value) return null;
            const { x, y } = pointAt(middleOf(sector), MIDDLE);
            return (
              <text
                key={sector.from}
                x={x}
                y={y + 5}
                textAnchor="middle"
                fontSize={15}
                fontWeight={600}
                fill={theme.palette.text.primary}
                style={{ pointerEvents: 'none' }}
              >
                {formatBonus(option.value)}
              </text>
            );
          })}
        </svg>
        <Box sx={avatarSx(0, 0)}>
          <EntityAvatar name={center.name} imageUrl={center.imageUrl} size={56} />
        </Box>
        <Box sx={avatarSx(place.x, place.y)}>
          <EntityAvatar name={other.name} imageUrl={other.imageUrl} size={36} />
        </Box>
      </Box>
      <Box sx={{ width: '100%' }}>
        <OptionGroup
          options={arcs.map((arc) => ({ key: optionOf(arc).key, label: t(`attack-arc-${arc}`) }))}
          optionWidth={72}
          value={optionOf(selected).key}
          onChange={onChange}
        />
      </Box>
    </Stack>
  );
};

export default PositionDial;
