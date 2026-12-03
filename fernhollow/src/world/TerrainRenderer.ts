// Turns the tile grid into painted terrain: earth, grassy edges that follow
// slopes, cliff sides and branches. Drawn once into canvas "chunks" (strips of
// the level), so the cost at runtime is just a few images.
import Phaser from 'phaser';
import { TILE } from '../config';
import { rng } from '../art/rng';
import type { Level } from './Level';
import { Tile, isSlope, surfaceOffset } from './tiles';

const CHUNK_COLS = 16;

export class TerrainRenderer {
  private images: Phaser.GameObjects.Image[] = [];
  private keys: string[] = [];

  constructor(private scene: Phaser.Scene, private level: Level) {
    const { width } = level.data;
    for (let c0 = 0; c0 < width; c0 += CHUNK_COLS) {
      const c1 = Math.min(width, c0 + CHUNK_COLS);
      const key = `terrain-${level.data.id}-${c0}`;
      if (scene.textures.exists(key)) scene.textures.remove(key);
      scene.textures.addCanvas(key, this.drawChunk(c0, c1));
      this.keys.push(key);
      this.images.push(scene.add.image(c0 * TILE, 0, key).setOrigin(0, 0).setDepth(5));
    }
  }

  private drawChunk(c0: number, c1: number) {
    const level = this.level;
    const canvas = document.createElement('canvas');
    canvas.width = (c1 - c0) * TILE;
    canvas.height = level.heightPx;
    const g = canvas.getContext('2d')!;
    g.translate(-c0 * TILE, 0);

    const earth = g.createLinearGradient(0, 0, 0, level.heightPx);
    earth.addColorStop(0, '#7a5637');
    earth.addColorStop(0.6, '#5e412a');
    earth.addColorStop(1, '#2f2117');

    // Draw one tile beyond each edge so shapes that cross chunk borders line up.
    const from = Math.max(0, c0 - 1);
    const to = Math.min(level.data.width, c1 + 1);

    // 1. Earth.
    g.fillStyle = earth;
    for (let col = from; col < to; col++) {
      for (let row = 0; row < level.data.height; row++) {
        const t = level.tileAt(col, row);
        if (t === Tile.Empty || t === Tile.OneWay) continue;
        this.tilePath(g, t, col * TILE, row * TILE, 0.5);
        g.fill();
      }
    }

    // 2. Stones and roots inside solid ground, cliff edges.
    for (let col = from; col < to; col++) {
      for (let row = 0; row < level.data.height; row++) {
        const t = level.tileAt(col, row);
        if (t !== Tile.Solid) continue;
        const x = col * TILE;
        const y = row * TILE;
        const r = rng(col * 7919 + row * 104729);
        for (let i = 0; i < 2; i++) {
          if (r() < 0.55) continue;
          g.fillStyle = r() < 0.5 ? 'rgba(150,120,90,0.45)' : 'rgba(40,28,18,0.35)';
          g.beginPath();
          g.ellipse(x + 4 + r() * (TILE - 8), y + 4 + r() * (TILE - 8), 2 + r() * 4, 1.5 + r() * 2.5, 0, 0, Math.PI * 2);
          g.fill();
        }
        const left = level.tileAt(col - 1, row);
        const right = level.tileAt(col + 1, row);
        const below = level.tileAt(col, row + 1);
        g.fillStyle = 'rgba(30,20,12,0.45)';
        if (left === Tile.Empty || left === Tile.OneWay) g.fillRect(x, y, 4, TILE);
        if (right === Tile.Empty || right === Tile.OneWay) g.fillRect(x + TILE - 4, y, 4, TILE);
        if (below === Tile.Empty && row < level.data.height - 1) {
          g.fillRect(x, y + TILE - 5, TILE, 5);
          // Dangling roots.
          g.strokeStyle = 'rgba(70,48,30,0.9)';
          g.lineWidth = 2;
          for (let i = 0; i < 2; i++) {
            const rx = x + 4 + r() * (TILE - 8);
            g.beginPath();
            g.moveTo(rx, y + TILE);
            g.quadraticCurveTo(rx + 4, y + TILE + 8, rx - 1, y + TILE + 10 + r() * 10);
            g.stroke();
          }
        }
      }
    }

    // 3. Grass along every exposed surface.
    for (let col = from; col < to; col++) {
      for (let row = 0; row < level.data.height; row++) {
        const t = level.tileAt(col, row);
        if (t === Tile.Empty || t === Tile.OneWay) continue;
        const above = level.tileAt(col, row - 1);
        if (!isSlope(t) && above !== Tile.Empty && above !== Tile.OneWay) continue;
        this.drawGrass(g, t, col, row);
      }
    }

    // 4. Branches.
    for (let col = from; col < to; col++) {
      for (let row = 0; row < level.data.height; row++) {
        if (level.tileAt(col, row) === Tile.OneWay) this.drawBranch(g, col, row);
      }
    }
    return canvas;
  }

  /** Path of a tile's solid area (below its surface). */
  private tilePath(g: CanvasRenderingContext2D, t: Tile, x: number, y: number, pad: number) {
    const a = surfaceOffset(t, 0) ?? 0;
    const b = surfaceOffset(t, TILE) ?? 0;
    g.beginPath();
    g.moveTo(x - pad, y + a - (a === 0 ? pad : 0));
    g.lineTo(x + TILE + pad, y + b - (b === 0 ? pad : 0));
    g.lineTo(x + TILE + pad, y + TILE + pad);
    g.lineTo(x - pad, y + TILE + pad);
    g.closePath();
  }

  private drawGrass(g: CanvasRenderingContext2D, t: Tile, col: number, row: number) {
    const x = col * TILE;
    const y = row * TILE;
    const a = y + (surfaceOffset(t, 0) ?? 0);
    const b = y + (surfaceOffset(t, TILE) ?? 0);
    const r = rng(col * 31337 + row * 7);

    // Topsoil shadow then two grass strokes.
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(40,60,25,0.55)';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(x, a + 6);
    g.lineTo(x + TILE, b + 6);
    g.stroke();
    g.strokeStyle = '#4c7b33';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x, a + 2);
    g.lineTo(x + TILE, b + 2);
    g.stroke();
    g.strokeStyle = '#78a94a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, a - 1);
    g.lineTo(x + TILE, b - 1);
    g.stroke();

    // Blades.
    for (let i = 0; i < 5; i++) {
      const fx = r() * TILE;
      const fy = a + ((b - a) * fx) / TILE;
      const len = 4 + r() * 8;
      g.fillStyle = r() < 0.5 ? '#5f9140' : '#86b556';
      g.beginPath();
      g.moveTo(x + fx - 1.6, fy + 1);
      g.lineTo(x + fx + (r() - 0.5) * 5, fy - len);
      g.lineTo(x + fx + 1.6, fy + 1);
      g.fill();
    }
  }

  private drawBranch(g: CanvasRenderingContext2D, col: number, row: number) {
    const x = col * TILE;
    const y = row * TILE;
    const leftEnd = this.level.tileAt(col - 1, row) !== Tile.OneWay;
    const rightEnd = this.level.tileAt(col + 1, row) !== Tile.OneWay;
    const r = rng(col * 92821 + row * 13);

    g.fillStyle = '#5b3f27';
    g.beginPath();
    g.roundRect(x - (leftEnd ? 0 : 1), y - 1, TILE + (leftEnd ? 0 : 1) + (rightEnd ? 0 : 1), 13, [
      leftEnd ? 6 : 0, rightEnd ? 6 : 0, rightEnd ? 6 : 0, leftEnd ? 6 : 0,
    ]);
    g.fill();
    g.fillStyle = '#7a5636';
    g.fillRect(x + (leftEnd ? 4 : 0), y, TILE - (leftEnd ? 4 : 0) - (rightEnd ? 4 : 0), 3);
    g.strokeStyle = '#47301d';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x + 6, y + 7);
    g.lineTo(x + 22, y + 8);
    g.stroke();

    // Leaf clusters hanging off ends and underneath.
    const leaves = (lx: number, ly: number, n: number, rad: number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = r() < 0.5 ? '#4b7a37' : '#619449';
        g.beginPath();
        g.arc(lx + (r() - 0.5) * rad * 2, ly + (r() - 0.5) * rad, rad * (0.5 + r() * 0.5), 0, Math.PI * 2);
        g.fill();
      }
    };
    if (rightEnd) leaves(x + TILE + 4, y + 2, 6, 12);
    if (leftEnd) leaves(x - 4, y + 2, 6, 12);
    if (r() < 0.5) leaves(x + TILE / 2, y + 16, 3, 8);
  }

  destroy() {
    this.images.forEach((i) => i.destroy());
    this.keys.forEach((k) => this.scene.textures.remove(k));
  }
}
