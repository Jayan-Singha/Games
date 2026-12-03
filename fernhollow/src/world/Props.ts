// Places decorative props (trees, ferns, rocks...) from level markers.
import Phaser from 'phaser';
import { TILE } from '../config';
import { PROPS, propTextureKey } from '../art/forestArt';
import type { Level } from './Level';

export class Props {
  private images: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, level: Level) {
    for (const m of level.markers('prop')) {
      const def = PROPS[m.prop];
      // Snap to the ground under the marker so props never float after level edits.
      const y = level.surfaceBetween(m.x, m.y - TILE * 2, m.y + TILE * 3, true) ?? m.y;
      const depth = def.back ? 3 : def.front ? 12 : 6;
      this.images.push(scene.add.image(m.x, y, propTextureKey(m.prop)).setOrigin(def.ox, def.oy).setDepth(depth));
    }
  }

  destroy() {
    this.images.forEach((i) => i.destroy());
  }
}
