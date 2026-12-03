// Floating pollen / light motes drifting across the screen.
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { rng } from '../art/rng';

export class Ambience {
  private motes: { img: Phaser.GameObjects.Image; vx: number; vy: number; phase: number }[] = [];
  private lastX = 0;
  private lastY = 0;
  private time = 0;

  constructor(scene: Phaser.Scene, count = 34) {
    const r = rng(99);
    for (let i = 0; i < count; i++) {
      const img = scene.add
        .image(r() * GAME_WIDTH, r() * GAME_HEIGHT, 'mote')
        .setScrollFactor(0)
        .setDepth(11)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.35 + r() * 0.5)
        .setScale(0.5 + r() * 0.9);
      this.motes.push({ img, vx: 6 + r() * 14, vy: -4 - r() * 8, phase: r() * 10 });
    }
  }

  update(dt: number, scrollX: number, scrollY: number) {
    this.time += dt;
    const dx = scrollX - this.lastX;
    const dy = scrollY - this.lastY;
    this.lastX = scrollX;
    this.lastY = scrollY;
    for (const m of this.motes) {
      const i = m.img;
      i.x += m.vx * dt - dx * 0.8 + Math.sin(this.time + m.phase) * 0.2;
      i.y += m.vy * dt - dy * 0.8;
      if (i.x < -10) i.x += GAME_WIDTH + 20;
      if (i.x > GAME_WIDTH + 10) i.x -= GAME_WIDTH + 20;
      if (i.y < -10) i.y += GAME_HEIGHT + 20;
      if (i.y > GAME_HEIGHT + 10) i.y -= GAME_HEIGHT + 20;
    }
  }

  /** Call after teleporting the camera so motes don't streak. */
  reset(scrollX: number, scrollY: number) {
    this.lastX = scrollX;
    this.lastY = scrollY;
  }

  destroy() {
    this.motes.forEach((m) => m.img.destroy());
  }
}
