// The clans of the Hollow. Original to this game.
// Only data for now: the clan system will build camps, members, duties and
// relationships on top of these definitions.
export interface ClanDef {
  id: string;
  name: string;
  /** Short line shown in menus. */
  motto: string;
  home: string;
  /** Main fur colour used for this clan's cats and banner. */
  color: number;
  /** Favoured prey habitat; the hunting system can weight spawns by it. */
  favouredHabitat: 'grass' | 'tree' | 'water' | 'burrow';
}

export const CLANS: ClanDef[] = [
  {
    id: 'mossbank',
    name: 'Mossbank',
    motto: 'Soft paws, long patience.',
    home: 'the deep woods under the old oaks',
    color: 0x7f9a5a,
    favouredHabitat: 'tree',
  },
  {
    id: 'reedwater',
    name: 'Reedwater',
    motto: 'The current keeps no secrets.',
    home: 'the marsh and slow streams to the east',
    color: 0x5d8a9a,
    favouredHabitat: 'water',
  },
  {
    id: 'cinderfell',
    name: 'Cinderfell',
    motto: 'What burns grows back stronger.',
    home: 'the scorched heath and rocky slopes',
    color: 0xb4683e,
    favouredHabitat: 'burrow',
  },
  {
    id: 'galecrest',
    name: 'Galecrest',
    motto: 'Run with the wind, never against it.',
    home: 'the high open moor',
    color: 0xc2b48a,
    favouredHabitat: 'grass',
  },
];

/** Ranks a cat can hold, lowest first. Placeholder ladder for the clan system. */
export const RANKS = [
  { id: 'kit', name: 'Kit' },
  { id: 'learner', name: 'Learner' },
  { id: 'hunter', name: 'Hunter' },
  { id: 'tracker', name: 'Tracker' },
  { id: 'warden', name: 'Warden' },
  { id: 'keeper', name: 'Den Keeper' },
] as const;

export function clanById(id: string | null | undefined): ClanDef | undefined {
  return CLANS.find((c) => c.id === id);
}
