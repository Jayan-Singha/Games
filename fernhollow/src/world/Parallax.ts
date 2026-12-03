// Layered forest background that scrolls slower than the world for depth.
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FOREST_LAYERS } from '../art/forestArt';

export class Parallax {
  private sky: Phaser.GameObjects.Image;
  private light: Phaser.GameObjects.TileSprite;
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number; y: number }[] = [];

  /** refScrollY: camera scrollY at which layers sit at their designed height. */
  constructor(scene: Phaser.Scene, private refScrollY = 0) {
    this.sky = scene.add
      .image(0, 0, 'bg-sky')
      .setOrigin(0, 0)
      .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
      .setScrollFactor(0)
      .setDepth(-100);
    this.light = scene.add
      .tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg-light')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-99)
      .setBlendMode(Phaser.BlendModes.ADD);
    FOREST_LAYERS.forEach((def, i) => {
      const tex = scene.textures.get(def.key).getSourceImage() as HTMLCanvasElement;
      const sprite = scene.add
        .tileSprite(0, def.y, GAME_WIDTH, tex.height, def.key)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(-90 + i);
      this.layers.push({ sprite, factor: def.factor, y: def.y });
    });
  }

  update(scrollX: number, scrollY: number) {
    this.light.tilePositionX = scrollX * 0.05;
    for (const l of this.layers) {
      l.sprite.tilePositionX = scrollX * l.factor;
      l.sprite.y = l.y - (scrollY - this.refScrollY) * l.factor;
    }
  }

  destroy() {
    this.sky.destroy();
    this.light.destroy();
    this.layers.forEach((l) => l.sprite.destroy());
  }
}
