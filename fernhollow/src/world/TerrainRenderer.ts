// Paints the level's pixel terrain mask as natural pixel-art ground in the
// current season's colours: a grass (or snow) edge of varying thickness with
// blades and flowers, wavy dithered soil layers, embedded stones and roots,
// shaded cliff faces and leafy branches. Drawn once into canvas "chunks".
import Phaser from 'phaser';
import { TILE } from '../config';
import { makeCanvas, hexToRgb } from '../art/pixel';
import { rng } from '../art/rng';
import type { Palette } from '../scenery/palette';
import { EMPTY, SOLID, type Level } from './Level';
import { Tile } from './tiles';

const CHUNK_W = 512;

export class TerrainRenderer {
  private images: Phaser.GameObjects.Image[] = [];
  private keys: string[] = [];

  constructor(private scene: Phaser.Scene, private level: Level, private P: Palette) {
    const id = Math.floor(Math.random() * 1e9);
    for (let x0 = 0; x0 < level.widthPx; x0 += CHUNK_W) {
      const w = Math.min(CHUNK_W, level.widthPx - x0);
      const key = `terrain-${id}-${x0}`;
      scene.textures.addCanvas(key, this.drawChunk(x0, w));
      this.keys.push(key);
      this.images.push(scene.add.image(x0, 0, key).setOrigin(0, 0).setDepth(5));
    }
  }

  private drawChunk(x0: number, w: number) {
    const { P, level } = this;
    const h = level.heightPx;
    const { c, g } = makeCanvas(w, h);
    const img = g.createImageData(w, h);
    const d = img.data;
    const put = (x: number, y: number, col: number[]) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const i = (y * w + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    };
    const dirt = P.dirt.map(hexToRgb);
    const [gLight, gMid, gDark] = (P.snowy ? P.snow : P.grass).map(hexToRgb);
    const leaf = P.leafAccent.map(hexToRgb);
    const flowers = P.flowers.map(hexToRgb);
    const stone = P.rock.map(hexToRgb);
    const root = hexToRgb(P.trunk[1]);
    const at = (x: number, y: number) => level.at(x, y);
    const solid = (x: number, y: number) => at(x, y) === SOLID;

    for (let lx = 0; lx < w; lx++) {
      const x = x0 + lx;
      const r = rng(x * 7919 + 17);
      // Per-column variation of layer boundaries so bands are wavy.
      const wob = Math.sin(x / 13) * 2 + Math.sin(x / 5.3) * 1;
      const grassDepth = 3 + Math.round(1 + Math.sin(x / 7.1) * 1.2 + r());
      let surface = -1;
      for (let y = 0; y < h; y++) {
        if (!solid(x, y)) {
          surface = -1;
          continue;
        }
        if (surface < 0) surface = y;
        const depth = y - surface;
        let col: number[];
        if (depth < grassDepth) {
          col = depth === 0 ? gLight : depth < grassDepth - 1 ? gMid : (x + y) % 2 ? gDark : gMid;
        } else if (depth < 14 + wob) {
          col = depth < grassDepth + 2 && (x + y) % 2 === 0 ? gDark : dirt[0];
        } else if (depth < 17 + wob) {
          col = (x + y) % 2 ? dirt[0] : dirt[1];
        } else if (depth < 46 + wob * 2) {
          col = dirt[1];
        } else if (depth < 50 + wob * 2) {
          col = (x + y) % 2 ? dirt[1] : dirt[2];
        } else {
          col = dirt[2];
        }
        // Shaded cliff faces and undersides.
        if (depth >= 2 && (!solid(x - 1, y) || !solid(x + 1, y))) col = dirt[2];
        if (!solid(x, y + 1) && y < h - 1) col = dirt[2];
        if (!this.inBlock(x, y)) put(lx, y, col);
      }
    }

    // Stones, roots, blades, flowers, fallen leaves.
    const r = rng(x0 * 31 + 5);
    for (let i = 0; i < w * h * 0.0025; i++) {
      const lx = Math.floor(r() * w);
      const y = Math.floor(r() * h);
      const x = x0 + lx;
      if (!solid(x, y) || !solid(x + 3, y + 2) || !solid(x, y - 5)) continue;
      const big = r() < 0.3;
      const s = big ? stone[1] : stone[2];
      put(lx, y, s);
      put(lx + 1, y, s);
      if (big) {
        put(lx + 2, y, s);
        put(lx, y + 1, stone[2]);
        put(lx + 1, y + 1, stone[2]);
        put(lx + 2, y + 1, stone[2]);
        put(lx + 1, y - 1, stone[0]);
      }
    }
    for (let lx = 0; lx < w; lx++) {
      const x = x0 + lx;
      const rr = rng(x * 131 + 7);
      for (let y = 1; y < h; y++) {
        if (!solid(x, y) || at(x, y - 1) !== EMPTY) continue;
        // y is a surface pixel.
        if (!P.snowy) {
          if (rr() < 0.45) put(lx, y - 1, rr() < 0.5 ? gMid : gLight);
          if (rr() < 0.12) {
            put(lx, y - 1, gDark);
            put(lx, y - 2, gMid);
            if (rr() < 0.4) put(lx + (rr() < 0.5 ? 1 : -1), y - 3, gLight);
          }
          if (flowers.length && rr() < 0.02) {
            put(lx, y - 1, gDark);
            put(lx, y - 2, flowers[Math.floor(rr() * flowers.length)]);
          }
          if (leaf.length && P.season === 'autumn' && rr() < 0.15) put(lx, y + Math.floor(rr() * 3), leaf[Math.floor(rr() * leaf.length)]);
          // Roots just under the grass.
          if (rr() < 0.03) {
            let ry = y + 6;
            let rx = lx;
            for (let k = 0; k < 6; k++) {
              if (!solid(x0 + rx, ry)) break;
              put(rx, ry, root);
              ry++;
              if (rr() < 0.5) rx += rr() < 0.5 ? 1 : -1;
            }
          }
        } else {
          if (rr() < 0.35) put(lx, y - 1, gLight);
          if (rr() < 0.05) put(lx, y + 1, [255, 255, 255]);
        }
        // Dangling roots under overhangs and cliff lips.
        if (!solid(x - 1, y + 4) || !solid(x + 1, y + 4)) {
          if (rr() < 0.08) for (let k = 4; k < 8; k++) put(lx + (k > 6 ? 1 : 0), y + k, root);
        }
      }
    }
    g.putImageData(img, 0, 0);

    // Branches.
    const c0 = Math.floor(x0 / TILE) - 1;
    const c1 = Math.ceil((x0 + w) / TILE) + 1;
    for (let col = Math.max(0, c0); col < Math.min(level.data.width, c1); col++) {
      for (let row = 0; row < level.data.height; row++) {
        if (level.tileAt(col, row) === Tile.OneWay) this.drawBranch(g, col, row, x0);
      }
    }
    return c;
  }

  /** Pixels covered by a block's own art (log, boulder) are left for the prop to draw. */
  private inBlock(x: number, y: number) {
    for (const b of this.level.data.blocks ?? []) {
      if (x >= b.x + 3 && x < b.x + b.w - 3 && y >= b.y && y < b.y + b.h + 2) return true;
    }
    return false;
  }

  private drawBranch(g: CanvasRenderingContext2D, col: number, row: number, x0: number) {
    const P = this.P;
    const x = col * TILE - x0;
    const y = row * TILE;
    const leftEnd = this.level.tileAt(col - 1, row) !== Tile.OneWay;
    const rightEnd = this.level.tileAt(col + 1, row) !== Tile.OneWay;
    const r = rng(col * 92821 + row * 13);
    g.fillStyle = P.trunk[0];
    g.fillRect(x + (leftEnd ? 1 : 0), y, TILE - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 4);
    g.fillStyle = P.trunk[1];
    g.fillRect(x, y + 3, TILE, 2);
    g.fillRect(x + 3 + Math.floor(r() * 8), y + 1, 3, 1);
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
