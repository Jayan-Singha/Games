// Turns the tile grid into pixel-art terrain in the current season's colours:
// layered earth, a grassy (or snowy) edge that follows slopes pixel by pixel,
// cliff shading, hanging roots and leafy branches. Drawn once into canvas
// "chunks" (strips of the level), so the runtime cost is just a few images.
import Phaser from 'phaser';
import { TILE } from '../config';
import { makeCanvas } from '../art/pixel';
import { rng } from '../art/rng';
import type { Palette } from '../scenery/palette';
import type { Level } from './Level';
import { Tile, surfaceOffset } from './tiles';

const CHUNK_COLS = 32;

export class TerrainRenderer {
  private images: Phaser.GameObjects.Image[] = [];
  private keys: string[] = [];

  constructor(private scene: Phaser.Scene, private level: Level, private P: Palette) {
    const { width } = level.data;
    const id = Math.floor(Math.random() * 1e9);
    for (let c0 = 0; c0 < width; c0 += CHUNK_COLS) {
      const c1 = Math.min(width, c0 + CHUNK_COLS);
      const key = `terrain-${id}-${c0}`;
      scene.textures.addCanvas(key, this.drawChunk(c0, c1));
      this.keys.push(key);
      this.images.push(scene.add.image(c0 * TILE, 0, key).setOrigin(0, 0).setDepth(5));
    }
  }

  /** Surface y (in pixels) of the top of the solid ground in pixel column x, or null. */
  private columnSurfaces(x: number): number[] {
    const col = Math.floor(x / TILE);
    const lx = x - col * TILE + 0.5;
    const out: number[] = [];
    for (let row = 0; row < this.level.data.height; row++) {
      const t = this.level.tileAt(col, row);
      if (t === Tile.Empty || t === Tile.OneWay) continue;
      const above = this.level.tileAt(col, row - 1);
      const exposed = above === Tile.Empty || above === Tile.OneWay || t !== Tile.Solid;
      if (!exposed) continue;
      const off = surfaceOffset(t, lx);
      if (off !== null) out.push(Math.round(row * TILE + off));
    }
    return out;
  }

  private isEarth(x: number, y: number) {
    const t = this.level.tileAtPx(x + 0.5, y + 0.5);
    if (t === Tile.Empty || t === Tile.OneWay) return false;
    if (t === Tile.Solid) return true;
    const off = surfaceOffset(t, (x % TILE) + 0.5);
    return off !== null && y % TILE >= off;
  }

  private drawChunk(c0: number, c1: number) {
    const { P, level } = this;
    const x0 = c0 * TILE;
    const w = (c1 - c0) * TILE;
    const h = level.heightPx;
    const { c, g } = makeCanvas(w, h);
    const img = g.createImageData(w, h);
    const d = img.data;
    const hex = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const put = (x: number, y: number, col: number[]) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const i = (y * w + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    };
    const dirt = P.dirt.map(hex);
    const [gLight, gMid, gDark] = (P.snowy ? P.snow : P.grass).map(hex);
    const leaf = P.leafAccent.map(hex);
    const stone = P.rock.map(hex);

    // Earth, with depth bands (dithered) and stones.
    for (let lx = 0; lx < w; lx++) {
      const x = x0 + lx;
      const tops = this.columnSurfaces(x);
      for (let y = 0; y < h; y++) {
        if (!this.isEarth(x, y)) continue;
        // Depth below the nearest surface above this pixel.
        let depth = 999;
        for (const t of tops) if (t <= y) depth = Math.min(depth, y - t);
        const band = depth < 10 ? 0 : depth < 13 ? ((x + y) % 2 === 0 ? 0 : 1) : depth < 40 ? 1 : depth < 44 ? ((x + y) % 2 === 0 ? 1 : 2) : 2;
        put(lx, y, dirt[band]);
      }
    }
    const r = rng(c0 * 7919 + 3);
    for (let i = 0; i < w * h * 0.004; i++) {
      const lx = Math.floor(r() * w);
      const y = Math.floor(r() * h);
      if (!this.isEarth(x0 + lx, y) || !this.isEarth(x0 + lx + 2, y + 1)) continue;
      const col = stone[r() < 0.5 ? 1 : 2];
      put(lx, y, col);
      put(lx + 1, y, col);
      if (r() < 0.5) put(lx, y + 1, stone[2]);
    }

    // Cliff sides: darker edge where earth meets air on the left/right.
    for (let lx = 0; lx < w; lx++) {
      const x = x0 + lx;
      for (let y = 0; y < h; y++) {
        if (!this.isEarth(x, y)) continue;
        if (!this.isEarth(x - 1, y) || !this.isEarth(x + 1, y)) put(lx, y, dirt[2]);
        if (!this.isEarth(x, y + 1) && y < h - 1) {
          put(lx, y, dirt[2]);
          // Hanging roots.
          if ((x * 13) % 9 === 0) for (let k = 1; k < 3 + ((x * 7) % 5); k++) put(lx + (k > 3 ? 1 : 0), y + k, dirt[2]);
        }
      }
    }

    // Grass or snow edge along every exposed surface, following slopes.
    for (let lx = 0; lx < w; lx++) {
      const x = x0 + lx;
      for (const top of this.columnSurfaces(x)) {
        put(lx, top, gLight);
        put(lx, top + 1, gMid);
        put(lx, top + 2, gMid);
        put(lx, top + 3, (x % 2 === 0) ? gDark : gMid);
        put(lx, top + 4, (x % 3 === 0) ? gDark : dirt[0]);
        const rr = rng(x * 31 + top);
        if (!P.snowy) {
          // Blades and the odd flower / fallen leaf.
          if (rr() < 0.35) put(lx, top - 1, rr() < 0.5 ? gMid : gLight);
          if (rr() < 0.08) {
            put(lx, top - 1, gDark);
            put(lx, top - 2, gMid);
          }
          if (P.flowers.length && rr() < 0.025) put(lx, top - 2, hex(P.flowers[Math.floor(rr() * P.flowers.length)]));
          if (leaf.length && P.season === 'autumn' && rr() < 0.12) put(lx, top + Math.floor(rr() * 3), leaf[Math.floor(rr() * leaf.length)]);
        } else {
          if (rr() < 0.3) put(lx, top - 1, gLight);
          if (rr() < 0.04) put(lx, top + 1, [255, 255, 255]);
        }
      }
    }
    g.putImageData(img, 0, 0);

    // Branches (one-way tiles), drawn on top with canvas shapes.
    for (let col = Math.max(0, c0 - 1); col < Math.min(level.data.width, c1 + 1); col++) {
      for (let row = 0; row < level.data.height; row++) {
        if (level.tileAt(col, row) === Tile.OneWay) this.drawBranch(g, col, row, x0);
      }
    }
    return c;
  }

  private drawBranch(g: CanvasRenderingContext2D, col: number, row: number, x0: number) {
    const P = this.P;
    const x = col * TILE - x0;
    const y = row * TILE;
    const leftEnd = this.level.tileAt(col - 1, row) !== Tile.OneWay;
    const rightEnd = this.level.tileAt(col + 1, row) !== Tile.OneWay;
    const r = rng(col * 92821 + row * 13);
    g.fillStyle = P.trunk[0];
    g.fillRect(x + (leftEnd ? 1 : 0), y, TILE - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 5);
    g.fillStyle = P.trunk[1];
    g.fillRect(x, y + 4, TILE, 2);
    g.fillRect(x + 3 + Math.floor(r() * 8), y + 2, 3, 1);
    if (P.snowy) {
      g.fillStyle = P.snow[0];
      g.fillRect(x, y - 1, TILE, 2);
    } else {
      g.fillStyle = P.grass[0];
      g.fillRect(x + 2, y, TILE - 4, 1);
    }
    const tuft = (lx: number, ly: number, n: number) => {
      if (P.bare) {
        for (let i = 0; i < 4; i++) {
          g.fillStyle = P.trunk[1];
          g.fillRect(lx + Math.floor((r() - 0.5) * 10), ly - Math.floor(r() * 6), 1, 3);
        }
        return;
      }
      for (let i = 0; i < n; i++) {
        const cols = [P.leaf[0], P.leaf[1], P.leaf[2], ...P.leafAccent];
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        const s = 2 + Math.floor(r() * 3);
        g.fillRect(lx + Math.floor((r() - 0.5) * 12), ly + Math.floor((r() - 0.5) * 7), s, s);
      }
    };
    if (rightEnd) tuft(x + TILE + 1, y + 2, 14);
    if (leftEnd) tuft(x - 2, y + 2, 14);
    if (r() < 0.4) tuft(x + TILE / 2, y + 8, 5);
  }

  destroy() {
    this.images.forEach((i) => i.destroy());
    this.keys.forEach((k) => this.scene.textures.remove(k));
  }
}
