// The plain-data description of a level. Levels are data, not code, so later
// we can load them from files or a level editor without touching the engine.
import type { Tile } from './tiles';

/** Things placed in a level that gameplay systems can react to. */
export type Marker =
  | { kind: 'checkpoint'; x: number; y: number }
  /** Where prey may appear later. habitat lets the hunting system pick species. */
  | { kind: 'prey-spawn'; x: number; y: number; habitat: 'grass' | 'tree' | 'water' | 'burrow' }
  /** A clan camp. The clan system will hang dens, elders etc. off this. */
  | { kind: 'camp'; x: number; y: number; clanId: string }
  /** Territory owned by a clan from x to x2 (in pixels). */
  | { kind: 'territory'; x: number; x2: number; clanId: string }
  /** Scent-marked border line between territories. */
  | { kind: 'border'; x: number; y: number; between: [string, string] }
  /** Purely visual props, drawn by the renderer. */
  /** size: drawing size in pixels for trees (height); other props ignore it. */
  | { kind: 'prop'; x: number; y: number; prop: PropKind; size?: number };

export type PropKind = 'fern' | 'bush' | 'rock' | 'mushroom' | 'flower' | 'log' | 'boulder' | 'stump' | 'tree' | 'pine' | 'birch' | 'reeds';

export interface LevelData {
  id: string;
  name: string;
  /** Size in tiles. */
  width: number;
  height: number;
  /** Row-major tile grid, width * height. */
  tiles: Tile[];
  playerStart: { x: number; y: number };
  markers: Marker[];
  /** Solid objects on top of the ground (fallen logs, boulders), in pixels. */
  blocks: { x: number; y: number; w: number; h: number }[];
  /** Which background set to use. */
  biome: 'forest';
}
