// Terrain tile types and their surface shapes.
// Every walkable tile is described by a "height function": given an x offset
// inside the tile (0..TILE) it returns how far below the tile's top edge the
// walkable surface is. That makes any slope shape easy to add later.
import { TILE } from '../config';

export enum Tile {
  Empty = 0,
  Solid = 1,
  /** 45° slope rising to the right ( / ). */
  SlopeUp = 2,
  /** 45° slope rising to the left ( \ ). */
  SlopeDown = 3,
  /** Gentle (22.5°) slope rising right, lower half. */
  GentleUpLow = 4,
  /** Gentle slope rising right, upper half. */
  GentleUpHigh = 5,
  /** Gentle slope rising left, upper half. */
  GentleDownHigh = 6,
  /** Gentle slope rising left, lower half. */
  GentleDownLow = 7,
  /** A branch or ledge: you can jump up through it and stand on top. */
  OneWay = 8,
}

/** Surface offset from the tile's top edge at localX, or null if the tile has no surface. */
export function surfaceOffset(tile: Tile, localX: number): number | null {
  const x = Math.min(Math.max(localX, 0), TILE);
  switch (tile) {
    case Tile.Solid:
    case Tile.OneWay:
      return 0;
    case Tile.SlopeUp:
      return TILE - x;
    case Tile.SlopeDown:
      return x;
    case Tile.GentleUpLow:
      return TILE - x / 2;
    case Tile.GentleUpHigh:
      return TILE / 2 - x / 2;
    case Tile.GentleDownHigh:
      return x / 2;
    case Tile.GentleDownLow:
      return TILE / 2 + x / 2;
    default:
      return null;
  }
}

/** Tiles that block movement from the side and from below. Slopes and branches never do. */
export function isWall(tile: Tile): boolean {
  return tile === Tile.Solid;
}

export function isSlope(tile: Tile): boolean {
  return tile >= Tile.SlopeUp && tile <= Tile.GentleDownLow;
}
