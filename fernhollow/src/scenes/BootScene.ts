// Generates all art, registers animations, then opens the main menu.
import Phaser from 'phaser';
import { createCatAnimations, createCatTexture, PLAYER_PALETTE } from '../art/catArt';
import { createForestTextures } from '../art/forestArt';
import { createCritterTextures } from '../scenery/critters';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    createCatTexture(this, 'cat-player', PLAYER_PALETTE);
    createCatAnimations(this, 'cat-player');
    createForestTextures(this);
    createCritterTextures(this);

    // F11 toggles fullscreen anywhere in the game (browser and desktop app).
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F11') {
        e.preventDefault();
        this.scale.toggleFullscreen();
      }
    });

    this.scene.start('Menu');
  }
}
