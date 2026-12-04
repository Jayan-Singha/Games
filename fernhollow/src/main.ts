// Entry point: loads the pixel font, then creates the Phaser game with all scenes.
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { PlayScene } from './scenes/PlayScene';
import { HudScene } from './scenes/HudScene';
import { PauseScene } from './scenes/PauseScene';
import { CustomizeScene } from './scenes/CustomizeScene';
import font400 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2';
import font700 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';

async function loadFonts() {
  try {
    const faces = [new FontFace('Pixelify Sans', `url(${font400})`, { weight: '400' }), new FontFace('Pixelify Sans', `url(${font700})`, { weight: '700' })];
    for (const f of faces) document.fonts.add(await f.load());
  } catch {
    // Falls back to a system font; the game still runs.
  }
}

loadFonts().then(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0b1410',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // Scene order = draw order: HUD and Pause draw above Play.
    scene: [BootScene, MenuScene, CustomizeScene, PlayScene, HudScene, PauseScene],
  });
  // Handy for debugging from the browser console.
  (window as unknown as { game: Phaser.Game }).game = game;
});
