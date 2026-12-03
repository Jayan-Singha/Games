// Runtime level: wraps LevelData with fast collision queries used by physics.
import { TILE } from '../config';
import { Tile, isWall, surfaceOffset } from './tiles';
import type { LevelData, Marker } from './LevelData';

export class Level {
  readonly widthPx: number;
  readonly heightPx: number;

  constructor(readonly data: LevelData) {
    this.widthPx = data.width * TILE;
    this.heightPx = data.height * TILE;
  }

  tileAt(col: number, row: number): Tile {
    const { width, height, tiles } = this.data;
    if (col < 0 || col >= width) return Tile.Solid; // level edges are walls
    if (row < 0 || row >= height) return Tile.Empty; // open sky above, pits below
    return tiles[row * width + col];
  }

  tileAtPx(x: number, y: number): Tile {
    return this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  isWallAt(x: number, y: number): boolean {
    return isWall(this.tileAtPx(x, y));
  }

  /**
   * Highest walkable surface at world x whose y lies in [yTop, yBottom].
   * One-way branches only count when includeOneWay is true.
   */
  surfaceBetween(x: number, yTop: number, yBottom: number, includeOneWay: boolean): number | null {
    const col = Math.floor(x / TILE);
    const localX = x - col * TILE;
    const firstRow = Math.floor(yTop / TILE);
    const lastRow = Math.floor(yBottom / TILE);
    for (let row = firstRow; row <= lastRow; row++) {
      const tile = this.tileAt(col, row);
      if (tile === Tile.Empty) continue;
      if (tile === Tile.OneWay && !includeOneWay) continue;
      if (col < 0 || col >= this.data.width) continue; // side walls have no floor
      const off = surfaceOffset(tile, localX);
      if (off === null) continue;
      const y = row * TILE + off;
      if (y >= yTop && y <= yBottom) return y;
    }
    return null;
  }

  /** The tile type the surface at (x, y) belongs to. */
  surfaceTileAt(x: number, surfaceY: number): Tile {
    // A surface exactly on a tile boundary belongs to the tile below it.
    return this.tileAtPx(x, surfaceY + 0.01) || this.tileAtPx(x, surfaceY - 0.01);
  }

  markers<K extends Marker['kind']>(kind: K): Extract<Marker, { kind: K }>[] {
    return this.data.markers.filter((m): m is Extract<Marker, { kind: K }> => m.kind === kind);
  }
}
