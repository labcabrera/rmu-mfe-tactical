import { ActorRoundDefense } from '../../../api/actor-rounds.dto';

/** Locations of Table 9-5 an attack can be aimed at. */
export const LOCATIONS = ['head', 'chest', 'abdomen', 'arms', 'legs'] as const;
export type Location = (typeof LOCATIONS)[number];

/** AT of a target with armor by location at a location of Table 9-5. */
export const locationArmorType = (
  defense: ActorRoundDefense | undefined,
  location: string | null | undefined
): number | null | undefined => {
  if (!defense || !location) return undefined;
  if (location === 'head') return defense.headAt;
  if (location === 'arms') return defense.armsAt;
  if (location === 'legs') return defense.legsAt;
  return defense.bodyAt;
};

export type LocationArmor = {
  types: Partial<Record<Location, number>>;
  /** The locations with the lowest AT. */
  lowest: Location[];
};

/** The AT of each location when they are not all the same; null for a target with the same armor everywhere. */
export const unevenArmor = (defense: ActorRoundDefense | undefined): LocationArmor | null => {
  if (!defense || (defense.at !== null && defense.at !== undefined)) return null;
  const types: LocationArmor['types'] = {};
  for (const location of LOCATIONS) {
    const at = locationArmorType(defense, location);
    if (at !== null && at !== undefined) types[location] = at;
  }
  const values = Object.values(types);
  const min = Math.min(...values);
  if (values.every((at) => at === min)) return null;
  return { types, lowest: LOCATIONS.filter((location) => types[location] === min) };
};
