// Runtime level. The tile grid from LevelData is only a rough plan: here it is
// turned into a per-pixel terrain mask with natural, uneven ground (smoothed
// and roughened with noise), rugged cliff faces, rounded ledges, logs and
// boulders. Physics and rendering both read this mask, so what you see is
// exactly what the cat walks on.
import { TILE } from '../config';
import { rng } from '../art/rng';
import { Tile, surfaceOffset } from './tiles';
import type { LevelData, Marker } from './LevelData';
import { DEFAULT_TREE_SIZE, isTree, trunkOf } from './trees';

export const EMPTY = 0;
export const SOLID = 1;
export const ONEWAY = 2;

/** A tree trunk the cat can climb. */
export interface Climbable {
  x: number; // centre
  halfW: number;
  top: number;
  bottom: number;
}

/** Smooth 1D value noise in [-1, 1]. */
function noise1(seed: number) {
  const r = rng(seed);
  const vals = Array.from({ length: 512 }, () => r() * 2 - 1);
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = vals[((i % 512) + 512) % 512];
    const b = vals[(((i + 1) % 512) + 512) % 512];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

export class Level {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly mask: Uint8Array;
  /** Ground surface per pixel column (Infinity over pits). */
  readonly groundTop: Float64Array;
  climbables: Climbable[] = [];

  constructor(readonly data: LevelData) {
    this.widthPx = data.width * TILE;
    this.heightPx = data.height * TILE;
    this.mask = new Uint8Array(this.widthPx * this.heightPx);
    this.groundTop = new Float64Array(this.widthPx);
    this.buildMask();
    // Trunks of climbable trees.
    for (const m of this.markers('prop')) {
      if (!isTree(m.prop)) continue;
      const trunk = trunkOf(m.prop, m.size ?? DEFAULT_TREE_SIZE[m.prop]);
      const y = this.surfaceBetween(m.x, m.y - TILE * 2, m.y + TILE * 3, false) ?? m.y;
      if (trunk) this.climbables.push({ x: Math.round(m.x), halfW: trunk.halfW, top: Math.round(y - trunk.height), bottom: y });
    }
  }

  // ------------------------------------------------------------ building

  private buildMask() {
    const W = this.widthPx;
    const H = this.heightPx;
    const raw = new Float64Array(W);
    for (let x = 0; x < W; x++) raw[x] = this.rawGround(x);

    // Split into runs of connected ground (cliffs and pits break runs).
    const runs: [number, number][] = [];
    let start = -1;
    for (let x = 0; x <= W; x++) {
      const ok = x < W && Number.isFinite(raw[x]);
      const brk = ok && start >= 0 && Math.abs(raw[x] - raw[x - 1]) > 10;
      if ((!ok || brk) && start >= 0) {
        runs.push([start, x - 1]);
        start = -1;
      }
      if (ok && start < 0) start = x;
    }

    const big = noise1(11);
    const mid = noise1(23);
    const fine = noise1(37);
    const top = this.groundTop;
    top.fill(Infinity);
    for (const [a, b] of runs) {
      for (let x = a; x <= b; x++) {
        // Smooth the stair-steps of the tile plan.
        let sum = 0;
        let n = 0;
        for (let k = -7; k <= 7; k++) {
          const xx = Math.min(b, Math.max(a, x + k));
          sum += raw[xx];
          n++;
        }
        let y = sum / n;
        // Natural unevenness.
        y += big(x / 26) * 2.6 + mid(x / 9 + 50) * 1.3 + fine(x / 3.5 + 90) * 0.55;
        // Round off ledge lips; pile a little scree at the foot of cliffs.
        for (const [edge, other] of [[a, a - 1], [b, b + 1]] as const) {
          const d = Math.abs(x - edge);
          if (d > 6) continue;
          const neighbour = other >= 0 && other < W ? raw[other] : Infinity;
          if (!Number.isFinite(neighbour) || neighbour > raw[edge]) y += Math.max(0, 3 - d) ** 2 / 3;
          else y -= Math.max(0, 6 - d) * 0.7;
        }
        top[x] = Math.round(y);
      }
    }

    // Fill solid ground below the surface.
    const m = this.mask;
    for (let x = 0; x < W; x++) {
      if (!Number.isFinite(top[x])) continue;
      for (let y = Math.max(0, top[x]); y < H; y++) m[y * W + x] = SOLID;
    }
    // Rugged cliff faces: nibble the exposed vertical edges with noise.
    const rough = noise1(51);
    for (let x = 1; x < W - 1; x++) {
      for (const side of [-1, 1]) {
        const nx = x + side;
        if (!Number.isFinite(top[x])) continue;
        const nTop = Number.isFinite(top[nx]) ? top[nx] : H;
        if (nTop - top[x] < 6) continue;
        for (let y = top[x] + 3; y < Math.min(H, nTop); y++) {
          const bite = Math.round(1.2 + rough(y / 4 + x * 0.37) * 1.6);
          for (let k = 0; k < bite; k++) {
            const xx = x - side * k;
            if (xx > 0 && xx < W - 1) m[y * W + xx] = EMPTY;
          }
        }
      }
    }
    // Logs and boulders: rounded solid shapes.
    for (const blk of this.data.blocks ?? []) {
      // Settle the block onto the natural ground beneath it (its lowest-lying middle point).
      let gy = 0;
      for (let x = blk.x + 4; x < blk.x + blk.w - 4; x++) {
        const t = top[Math.max(0, Math.min(W - 1, x))];
        if (Number.isFinite(t)) gy = Math.max(gy, t);
      }
      if (gy > 0) blk.y = Math.round(gy) - blk.h + 3;
      const rad = Math.min(5, blk.h / 2);
      for (let y = blk.y; y < blk.y + blk.h + 4; y++) {
        for (let x = blk.x; x < blk.x + blk.w; x++) {
          const dx = Math.max(0, rad - (x - blk.x), x - (blk.x + blk.w - 1 - rad));
          const dy = Math.max(0, rad - (y - blk.y));
          if (dx * dx + dy * dy > rad * rad) continue;
          if (x >= 0 && x < W && y >= 0 && y < H) m[y * W + x] = SOLID;
        }
      }
      // Fill any gap between the block and the (uneven) ground under it.
      for (let x = blk.x + 2; x < blk.x + blk.w - 2; x++) {
        for (let y = blk.y + blk.h; y < Math.min(H, blk.y + blk.h + 40); y++) {
          if (m[y * W + x] === SOLID) break;
          m[y * W + x] = SOLID;
        }
      }
    }
    // Branches (one-way): a 3px tall ledge on top of each one-way tile.
    for (let row = 0; row < this.data.height; row++) {
      for (let col = 0; col < this.data.width; col++) {
        if (this.tileAt(col, row) !== Tile.OneWay) continue;
        for (let y = row * TILE; y < row * TILE + 3; y++) {
          for (let x = col * TILE; x < (col + 1) * TILE; x++) if (m[y * W + x] === EMPTY) m[y * W + x] = ONEWAY;
        }
      }
    }
  }

  /** Ground height in pixel column x from the tile plan (ignores branches). */
  private rawGround(x: number) {
    const col = Math.floor(x / TILE);
    const lx = x - col * TILE + 0.5;
    for (let row = 0; row < this.data.height; row++) {
      const t = this.tileAt(col, row);
      if (t === Tile.Empty || t === Tile.OneWay) continue;
      const off = surfaceOffset(t, lx);
      if (off !== null) return row * TILE + off;
    }
    return Infinity;
  }

  // ------------------------------------------------------------- queries

  tileAt(col: number, row: number): Tile {
    const { width, height, tiles } = this.data;
    if (col < 0 || col >= width) return Tile.Solid;
    if (row < 0 || row >= height) return Tile.Empty;
    return tiles[row * width + col];
  }

  /** Terrain at a pixel: EMPTY, SOLID or ONEWAY. Outside the sides is solid wall. */
  at(x: number, y: number) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || xi >= this.widthPx) return SOLID;
    if (yi < 0 || yi >= this.heightPx) return EMPTY;
    return this.mask[yi * this.widthPx + xi];
  }

  isWallAt(x: number, y: number) {
    return this.at(x, y) === SOLID;
  }

  isOneWayAt(x: number, y: number) {
    return this.at(x, y) === ONEWAY;
  }

  /**
   * The highest walkable surface in column x with its y in [yTop, yBottom]:
   * the top edge of a solid (or, if allowed, one-way) pixel with air above it.
   */
  surfaceBetween(x: number, yTop: number, yBottom: number, includeOneWay: boolean): number | null {
    if (x < 0 || x >= this.widthPx) return null;
    const y0 = Math.max(0, Math.ceil(yTop));
    const y1 = Math.min(this.heightPx - 1, Math.floor(yBottom));
    for (let y = y0; y <= y1; y++) {
      const v = this.at(x, y);
      if (v === SOLID || (v === ONEWAY && includeOneWay)) {
        const above = y > 0 ? this.at(x, y - 1) : EMPTY;
        if (v === SOLID ? above !== SOLID : above === EMPTY) return y;
      }
    }
    return null;
  }

  markers<K extends Marker['kind']>(kind: K): Extract<Marker, { kind: K }>[] {
    return this.data.markers.filter((m): m is Extract<Marker, { kind: K }> => m.kind === kind);
  }

  /** Climbable trunk the point is touching, if any. */
  climbableAt(x: number, y: number, slack = 2): Climbable | undefined {
    return this.climbables.find((c) => Math.abs(x - c.x) <= c.halfW + slack && y >= c.top - 2 && y <= c.bottom + 2);
  }
}
