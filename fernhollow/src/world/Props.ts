// Decorative props (trees, ferns, rocks, logs...) placed from level markers,
// painted in the same seasonal pixel style as the scenery.
import Phaser from 'phaser';
import { TILE } from '../config';
import { makeCanvas, pixelize } from '../art/pixel';
import type { Palette } from '../scenery/palette';
import * as p from '../scenery/paint';
import type { PropKind } from './LevelData';
import type { Level } from './Level';
import { DEFAULT_TREE_SIZE, isTree } from './trees';

interface PropArt {
  w: number;
  h: number;
  /** Where the marker point sits inside the canvas (bottom-centre for most). */
  ax: number;
  ay: number;
  depth: number;
  draw: (g: CanvasRenderingContext2D, P: Palette, seed: number) => void;
}

const ART: Record<PropKind, PropArt> = {
  // Trees are sized per marker; see treeArt().
  tree: { w: 0, h: 0, ax: 0, ay: 0, depth: 3, draw: () => {} },
  pine: { w: 0, h: 0, ax: 0, ay: 0, depth: 3, draw: () => {} },
  birch: { w: 0, h: 0, ax: 0, ay: 0, depth: 3, draw: () => {} },
  fern: { w: 40, h: 30, ax: 20, ay: 28, depth: 12, draw: (g, P) => p.fern(g, 20, 28, 16, P) },
  bush: { w: 50, h: 34, ax: 25, ay: 31, depth: 6, draw: (g, P, s) => p.bush(g, 25, 31, 34, s, P) },
  rock: { w: 34, h: 20, ax: 17, ay: 19, depth: 6, draw: (g, P) => p.rock(g, 17, 19, 26, 13, P) },
  mushroom: { w: 12, h: 10, ax: 4, ay: 9, depth: 6, draw: (g, P) => p.mushrooms(g, 3, 9, P) },
  flower: { w: 30, h: 16, ax: 15, ay: 14, depth: 6, draw: (g, P, s) => void p.flowers(g, 15, 14, 5, s, P, 20) },
  stump: {
    w: 30, h: 22, ax: 15, ay: 21, depth: 6,
    draw: (g, P) => {
      g.fillStyle = P.trunk[0];
      g.fillRect(6, 6, 18, 15);
      g.fillStyle = P.trunk[1];
      g.fillRect(19, 6, 4, 15);
      p.ellipse(g, 15, 6, 9, 3, P.snowy ? P.snow[0] : '#b48a5a');
    },
  },
  reeds: {
    w: 24, h: 40, ax: 12, ay: 39, depth: 12,
    draw: (g, P, s) => {
      const col = P.snowy ? P.trunk[1] : P.season === 'autumn' ? '#a4924a' : P.grass[2];
      for (let i = 0; i < 7; i++) {
        const x = 4 + ((s * (i + 3)) % 17);
        const h = 18 + ((s * (i + 7)) % 18);
        p.line(g, x, 39, x + ((i % 3) - 1) * 2, 39 - h, col, 1);
        if (i % 2 === 0) p.px(g, x - 1, 39 - h - 1, P.trunk[1], 2, 5);
      }
    },
  },
  // Props that cover solid blocks: the marker is the block's top-centre.
  log: { w: TILE * 6 + 6, h: TILE * 2 + 4, ax: (TILE * 6) / 2, ay: 3, depth: 6, draw: (g, P) => p.log(g, 0, TILE * 2 + 3, TILE * 6, TILE * 2, P) },
  boulder: { w: TILE * 2 + 4, h: TILE + 6, ax: TILE + 2, ay: 5, depth: 6, draw: (g, P) => p.rock(g, TILE + 2, TILE + 6, TILE * 2 + 4, TILE + 4, P) },
};

function treeArt(kind: 'tree' | 'pine' | 'birch', size: number): PropArt {
  const w = Math.ceil(size * (kind === 'tree' ? 1.05 : kind === 'pine' ? 0.6 : 0.7));
  const h = Math.ceil(size + 8);
  const ax = Math.round(w / 2);
  const ay = h - 4;
  const draw = (g: CanvasRenderingContext2D, P: Palette, seed: number) => {
    if (kind === 'tree') p.oak(g, ax, ay, size, seed, P);
    else if (kind === 'pine') p.pine(g, ax, ay, size, seed, P, 6);
    else p.birch(g, ax, ay, size, seed, P);
  };
  return { w, h, ax, ay, depth: 3, draw };
}

export class Props {
  private images: Phaser.GameObjects.Image[] = [];
  private keys: string[] = [];

  constructor(private scene: Phaser.Scene, level: Level, P: Palette) {
    const id = Math.floor(Math.random() * 1e9);
    level.markers('prop').forEach((m, i) => {
      const size = m.size ?? (isTree(m.prop) ? DEFAULT_TREE_SIZE[m.prop] : 0);
      const art = isTree(m.prop) ? treeArt(m.prop, size) : ART[m.prop];
      const { c, g } = makeCanvas(art.w, art.h);
      art.draw(g, P, 11 + i * 7);
      pixelize(c, { keep: [...P.flowers, P.mushroom, '#ffffff', '#f7e27a', '#e8dcc0', '#b48a5a', '#8c6640', '#c0394a'] });
      const key = `prop-${id}-${i}`;
      scene.textures.addCanvas(key, c);
      this.keys.push(key);
      // Snap to the ground under the marker so props never float after level edits.
      const covers = m.prop === 'log' || m.prop === 'boulder';
      const y = covers ? m.y : (level.surfaceBetween(m.x, m.y - TILE * 2, m.y + TILE * 3, false) ?? m.y);

      this.images.push(
        scene.add.image(Math.round(m.x), Math.round(y), key).setOrigin(art.ax / art.w, art.ay / art.h).setDepth(art.depth),
      );
    });
  }

  destroy() {
    this.images.forEach((i) => i.destroy());
    this.keys.forEach((k) => this.scene.textures.remove(k));
  }
}
