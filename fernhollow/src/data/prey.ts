// Prey species. Data only: the hunting system will spawn and simulate these.
export interface PreyDef {
  id: string;
  name: string;
  habitat: 'grass' | 'tree' | 'water' | 'burrow';
  /** How quickly it notices a cat (0 = oblivious, 1 = very alert). */
  alertness: number;
  /** Flee speed in px/s. */
  speed: number;
  /** How filling it is for the clan's food store. */
  value: number;
}

export const PREY: PreyDef[] = [
  { id: 'fieldmouse', name: 'Field mouse', habitat: 'grass', alertness: 0.4, speed: 260, value: 1 },
  { id: 'vole', name: 'Vole', habitat: 'burrow', alertness: 0.3, speed: 220, value: 1 },
  { id: 'sparrow', name: 'Sparrow', habitat: 'tree', alertness: 0.7, speed: 420, value: 1 },
  { id: 'squirrel', name: 'Squirrel', habitat: 'tree', alertness: 0.6, speed: 380, value: 2 },
  { id: 'rabbit', name: 'Rabbit', habitat: 'grass', alertness: 0.65, speed: 520, value: 3 },
  { id: 'minnow', name: 'Minnow', habitat: 'water', alertness: 0.5, speed: 300, value: 1 },
];
