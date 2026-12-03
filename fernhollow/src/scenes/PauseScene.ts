// Pause overlay, drawn on top of the frozen Play scene.
import Phaser from 'phaser';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { Controls } from '../input/Controls';
import { Menu, showControlsPanel } from '../ui/Menu';

export class PauseScene extends Phaser.Scene {
  private controls!: Controls;
  private menu!: Menu;
  private panel: Phaser.GameObjects.GameObject[] | null = null;

  constructor() {
    super('Pause');
  }

  create() {
    this.controls = new Controls(this);
    this.panel = null;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b1410, 0.6).setOrigin(0, 0);
    this.add
      .text(GAME_WIDTH / 2, 170, 'Paused', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: COLORS.ui,
        stroke: COLORS.uiDark,
        strokeThickness: 10,
      })
      .setOrigin(0.5);
    this.menu = new Menu(this, GAME_WIDTH / 2, 290, [
      { label: 'Resume', action: () => this.resumeGame() },
      { label: 'Back to last checkpoint', action: () => this.restart() },
      { label: 'Controls', action: () => this.toggleControls() },
      { label: 'Main menu', action: () => this.toMenu() },
    ]);
    this.controls.sync();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.controls.destroy());
  }

  private toggleControls() {
    if (this.panel) {
      this.panel.forEach((o) => o.destroy());
      this.panel = null;
      this.menu.setVisible(true);
    } else {
      this.menu.setVisible(false);
      this.panel = showControlsPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20);
    }
  }

  private resumeGame() {
    this.scene.resume('Play');
    this.scene.stop();
  }

  private restart() {
    this.scene.resume('Play', { respawn: true });
    this.scene.stop();
  }

  private toMenu() {
    this.scene.stop('Hud');
    this.scene.stop('Play');
    this.scene.start('Menu');
  }

  update() {
    this.controls.update();
    if (this.panel) {
      if (this.controls.justPressed('back') || this.controls.justPressed('confirm')) this.toggleControls();
      return;
    }
    if (this.controls.justPressed('pause')) return this.resumeGame();
    this.menu.update(this.controls);
  }
}
