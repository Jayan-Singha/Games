// Puts a painted scene (and its living ambience) into a Phaser scene, and can
// swap it for another season / time / location on the fly.
import Phaser from 'phaser';
import { paintScene, LAYER_DEPTH, type PaintedScene } from './scenes';
import { SceneAmbience } from './Ambience';
import type { SceneryState } from './types';

let counter = 0;

export class SceneryView {
  painted!: PaintedScene;
  private images: Phaser.GameObjects.Image[] = [];
  private keys: string[] = [];
  private ambience?: SceneAmbience;

  constructor(private scene: Phaser.Scene, public state: SceneryState, private rich = true) {
    this.build();
  }

  private build() {
    this.painted = paintScene(this.state);
    const id = counter++;
    for (const l of this.painted.layers) {
      const key = `scn-${id}-${l.name}`;
      this.scene.textures.addCanvas(key, l.canvas);
      this.keys.push(key);
      this.images.push(this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LAYER_DEPTH[l.name]));
    }
    this.ambience = new SceneAmbience(this.scene, this.state, this.painted.anchors, { rich: this.rich });
  }

  set(state: SceneryState) {
    this.clear();
    this.state = state;
    this.build();
  }

  update(dt: number) {
    this.ambience?.update(dt);
  }

  private clear() {
    this.ambience?.destroy();
    this.images.forEach((i) => i.destroy());
    this.keys.forEach((k) => this.scene.textures.remove(k));
    this.images = [];
    this.keys = [];
  }

  destroy() {
    this.clear();
  }
}
