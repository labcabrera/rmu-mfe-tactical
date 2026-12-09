/** Where one combatant stands around another: its front (half the circle), its two flanks and its rear (60° each). */
export type Arc = 'front' | 'flank' | 'rear';

/** Sectors of the dial in degrees, clockwise from the facing, which points up. */
export const SECTORS: { arc: Arc; from: number; to: number }[] = [
  { arc: 'front', from: -90, to: 90 },
  { arc: 'flank', from: 90, to: 150 },
  { arc: 'rear', from: 150, to: 210 },
  { arc: 'flank', from: 210, to: 270 },
];

export const middleOf = ({ from, to }: { from: number; to: number }) => (from + to) / 2;

/** The point at an angle and a distance from the center of the dial. */
export const pointAt = (degrees: number, radius: number): { x: number; y: number } => {
  const radians = (degrees * Math.PI) / 180;
  return { x: radius * Math.sin(radians), y: -radius * Math.cos(radians) };
};

/** SVG path of the piece of ring between two angles (at most half a turn) and two radii. */
export const ringPath = (from: number, to: number, inner: number, outer: number): string => {
  const at = (degrees: number, radius: number) => {
    const { x, y } = pointAt(degrees, radius);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };
  return [
    `M ${at(from, outer)}`,
    `A ${outer} ${outer} 0 0 1 ${at(to, outer)}`,
    `L ${at(to, inner)}`,
    `A ${inner} ${inner} 0 0 0 ${at(from, inner)}`,
    'Z',
  ].join(' ');
};
