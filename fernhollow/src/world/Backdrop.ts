// Gameplay background: the same painted pixel forest as the title scenes, but
// as seamless strips that scroll slower than the world for depth (parallax).
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { makeCanvas, pixelize } from '../art/pixel';
import { rng } from '../art/rng';
import type { Palette } from '../scenery/palette';
import * as p from '../scenery/paint';

const W = 640; // strip width; every shape repeats seamlessly every W pixels

interface Strip {
  sprite: Phaser.GameObjects.TileSprite;
  factor: number;
  y: number;
}

/** Draw `fn` three times shifted by -W, 0, +W so anything crossing an edge wraps. */
function wrap(g: CanvasRenderingContext2D, fn: () => void) {
  for (const dx of [-W, 0, W]) {
    g.save();
    g.translate(dx, 0);
    fn();
    g.restore();
  }
}

function haze(g: CanvasRenderingContext2D, color: string, alpha: number, h: number) {
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(0, 0, W, h);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

export class Backdrop {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private strips: Strip[] = [];
  private keys: string[] = [];

  constructor(private scene: Phaser.Scene, P: Palette, private refScrollY: number) {
    const id = Math.floor(Math.random() * 1e9);
    const tex = (name: string, c: HTMLCanvasElement) => {
      const key = `bd-${id}-${name}`;
      scene.textures.addCanvas(key, c);
      this.keys.push(key);
      return key;
    };

    // Sky with sun or moon (fixed to the screen).
    const sky = makeCanvas(GAME_WIDTH, GAME_HEIGHT);
    p.sky(sky.g, GAME_WIDTH, GAME_HEIGHT, P.sky, 250);
    if (P.time === 'night') {
      p.stars(sky.g, GAME_WIDTH, 220, 91, 160);
      p.moon(sky.g, 500, 60, 10, P.sun, '#34457c');
    } else {
      p.sun(sky.g, 500, 60, 13, P.sun);
    }
    pixelize(sky.c, { keep: [P.sun, '#ffffff', '#e8ecff', '#34457c', '#22305e', '#d9d6c4', ...P.sky] });
    this.objs.push(scene.add.image(0, 0, tex('sky', sky.c)).setOrigin(0, 0).setScrollFactor(0).setDepth(-100));

    // Far hills with tree lines.
    const farH = 260;
    const far = makeCanvas(W, farH);
    wrap(far.g, () => {
      p.hills(far.g, W, farH, 120, 10, 3, P.far[0]);
      p.treeLine(far.g, W, (x) => p.hillY(W, 120, 10, 3, x), 31, P.far[0], 26, 0.5, 30);
      p.hills(far.g, W, farH, 150, 8, 5, P.far[1], 2);
      p.treeLine(far.g, W, (x) => p.hillY(W, 150, 8, 5, x, 2), 52, P.far[1], 34, 0.4, 24);
    });
    pixelize(far.c);
    this.addStrip(tex('far', far.c), 0.15, 110);

    // Mid forest.
    const midH = 300;
    const mid = makeCanvas(W, midH);
    const r = rng(12);
    const trees = Array.from({ length: 9 }, (_, i) => ({ x: i * (W / 9) + r() * 30, kind: r(), h: 80 + r() * 40, seed: 200 + i }));
    wrap(mid.g, () => {
      p.hills(mid.g, W, midH, 230, 4, 8, P.grass[2], 2);
      for (const t of trees) {
        if (t.kind < 0.35) p.pine(mid.g, t.x, 236, t.h, t.seed, P, 5);
        else if (t.kind < 0.55 && !P.snowy) p.birch(mid.g, t.x, 236, t.h, t.seed, P);
        else p.oak(mid.g, t.x, 236, t.h * 0.9, t.seed, P);
      }
    });
    haze(mid.g, P.sky[3], P.time === 'night' ? 0.25 : 0.3, midH);
    pixelize(mid.c);
    this.addStrip(tex('mid', mid.c), 0.4, 60);
  }

  private addStrip(key: string, factor: number, y: number) {
    const src = this.scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const sprite = this.scene.add
      .tileSprite(0, y, GAME_WIDTH, src.height, key)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-90 + this.strips.length * 5);
    this.objs.push(sprite);
    this.strips.push({ sprite, factor, y });
  }

  update(scrollX: number, scrollY: number) {
    for (const s of this.strips) {
      s.sprite.tilePositionX = Math.round(scrollX * s.factor);
      s.sprite.y = Math.round(s.y - (scrollY - this.refScrollY) * s.factor);
    }
  }

  destroy() {
    this.objs.forEach((o) => o.destroy());
    this.keys.forEach((k) => this.scene.textures.remove(k));
  }
}
