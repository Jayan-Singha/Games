// A small "pen" for drawing levels: walk left to right laying ground, slopes,
// gaps and cliffs, then drop in branches, rocks and markers. Keeps level files
// short and readable instead of giant hand-typed grids.
import { TILE } from '../config';
import { Tile } from './tiles';
import type { LevelData, Marker, PropKind } from './LevelData';

export class LevelBuilder {
  private tiles: Tile[];
  private markers: Marker[] = [];
  private blocks: { x: number; y: number; w: number; h: number }[] = [];
  /** Next column to lay ground in. */
  private col = 0;
  /** Row whose top edge is the current ground surface. */
  private ground: number;
  private start = { x: 3 * TILE, y: 0 };

  constructor(
    private id: string,
    private name: string,
    private width: number,
    private height: number,
    groundRow: number,
  ) {
    this.tiles = new Array(width * height).fill(Tile.Empty);
    this.ground = groundRow;
    this.start.y = groundRow * TILE;
  }

  /** Current column and ground surface, handy for placing things relative to the pen. */
  get cursor() {
    return { col: this.col, row: this.ground, x: this.col * TILE, y: this.ground * TILE };
  }

  set(col: number, row: number, tile: Tile) {
    if (col < 0 || col >= this.width || row < 0 || row >= this.height) return;
    this.tiles[row * this.width + col] = tile;
  }

  private fillBelow(col: number, fromRow: number) {
    for (let r = fromRow; r < this.height; r++) this.set(col, r, Tile.Solid);
  }

  flat(n: number) {
    for (let i = 0; i < n; i++) this.fillBelow(this.col++, this.ground);
    return this;
  }

  /** 45° hill going up, n tiles high. */
  up(n: number) {
    for (let i = 0; i < n; i++) {
      this.set(this.col, this.ground - 1, Tile.SlopeUp);
      this.fillBelow(this.col++, this.ground);
      this.ground--;
    }
    return this;
  }

  /** 45° hill going down, n tiles. */
  down(n: number) {
    for (let i = 0; i < n; i++) {
      this.set(this.col, this.ground, Tile.SlopeDown);
      this.fillBelow(this.col++, this.ground + 1);
      this.ground++;
    }
    return this;
  }

  /** Gentle slope going up n tiles (takes 2n columns). */
  gentleUp(n: number) {
    for (let i = 0; i < n; i++) {
      this.set(this.col, this.ground - 1, Tile.GentleUpLow);
      this.fillBelow(this.col++, this.ground);
      this.set(this.col, this.ground - 1, Tile.GentleUpHigh);
      this.fillBelow(this.col++, this.ground);
      this.ground--;
    }
    return this;
  }

  gentleDown(n: number) {
    for (let i = 0; i < n; i++) {
      this.set(this.col, this.ground, Tile.GentleDownHigh);
      this.fillBelow(this.col++, this.ground + 1);
      this.set(this.col, this.ground, Tile.GentleDownLow);
      this.fillBelow(this.col++, this.ground + 1);
      this.ground++;
    }
    return this;
  }

  /** Sudden change in ground height (negative = step up into a cliff wall). */
  step(rows: number) {
    this.ground += rows;
    return this;
  }

  /** A bottomless gap n tiles wide. */
  gap(n: number) {
    this.col += n;
    return this;
  }

  /** Branch / ledge you can jump through from below. row is relative to current ground (negative = above). */
  branch(colOffset: number, rowOffset: number, length: number) {
    const row = this.ground + rowOffset;
    for (let i = 0; i < length; i++) this.set(this.col + colOffset + i, row, Tile.OneWay);
    return this;
  }

  /** Solid block (boulder, fallen trunk) sitting on the ground. Positioned relative to the pen like branch(). */
  block(colOffset: number, rowOffset: number, w: number, h: number) {
    this.blocks.push({ x: (this.col + colOffset) * TILE, y: (this.ground + rowOffset) * TILE, w: w * TILE, h: h * TILE });
    return this;
  }

  /** Add a marker at an offset (in tiles) from the pen; y is the ground surface by default. */
  mark(make: (x: number, y: number) => Marker, colOffset = 0, rowOffset = 0) {
    const x = (this.col + colOffset) * TILE + TILE / 2;
    const y = (this.ground + rowOffset) * TILE;
    this.markers.push(make(x, y));
    return this;
  }

  prop(prop: PropKind, colOffset = 0, rowOffset = 0, size?: number) {
    return this.mark((x, y) => ({ kind: 'prop', x, y, prop, size }), colOffset, rowOffset);
  }

  addMarker(marker: Marker) {
    this.markers.push(marker);
    return this;
  }

  playerStartHere(colOffset = 0) {
    this.start = { x: (this.col + colOffset) * TILE + TILE / 2, y: this.ground * TILE };
    return this;
  }

  build(): LevelData {
    // Close off anything left at the right edge with flat ground.
    while (this.col < this.width) this.flat(1);
    return {
      id: this.id,
      name: this.name,
      width: this.width,
      height: this.height,
      tiles: this.tiles,
      playerStart: this.start,
      markers: this.markers,
      blocks: this.blocks,
      biome: 'forest',
    };
  }
}
