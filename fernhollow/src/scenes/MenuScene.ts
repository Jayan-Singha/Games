// Title screen.
import Phaser from 'phaser';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { CAT_FRAME } from '../art/catArt';
import { Controls } from '../input/Controls';
import { Parallax } from '../world/Parallax';
import { Ambience } from '../world/Ambience';
import { Menu, showControlsPanel } from '../ui/Menu';
import { gameState } from '../core/GameState';
import { clanById } from '../data/clans';

const IS_DESKTOP = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

export class MenuScene extends Phaser.Scene {
  private controls!: Controls;
  private parallax!: Parallax;
  private ambience!: Ambience;
  private menu!: Menu;
  private panel: Phaser.GameObjects.GameObject[] | null = null;
  private scroll = 0;

  constructor() {
    super('Menu');
  }

  create() {
    this.controls = new Controls(this);
    this.parallax = new Parallax(this, 0);
    this.ambience = new Ambience(this);
    this.scroll = 0;

    // Ground strip with the cat trotting along.
    const ground = this.add.graphics().setDepth(5);
    ground.fillStyle(0x5e412a).fillRect(0, GAME_HEIGHT - 90, GAME_WIDTH, 90);
    ground.fillStyle(0x4c7b33).fillRect(0, GAME_HEIGHT - 94, GAME_WIDTH, 12);
    ground.fillStyle(0x78a94a).fillRect(0, GAME_HEIGHT - 96, GAME_WIDTH, 4);
    this.add
      .sprite(GAME_WIDTH * 0.5, GAME_HEIGHT - 94, 'cat-player', 'run0')
      .setOrigin(CAT_FRAME.originX, CAT_FRAME.originY)
      .setScale(1.6)
      .setDepth(6)
      .play('cat-player-run');

    this.add
      .text(GAME_WIDTH / 2, 150, 'Fernhollow', {
        fontFamily: FONT,
        fontSize: '96px',
        fontStyle: 'bold',
        color: COLORS.ui,
        stroke: COLORS.uiDark,
        strokeThickness: 12,
      })
      .setOrigin(0.5)
      .setDepth(1000);
    const clan = clanById(gameState.data.profile.clanId);
    this.add
      .text(GAME_WIDTH / 2, 222, `A cat of ${clan?.name ?? 'the woods'}. Run, hunt, belong.`, {
        fontFamily: FONT,
        fontSize: '26px',
        color: COLORS.ui,
        stroke: COLORS.uiDark,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(1000);

    const items = [
      { label: 'Play', action: () => this.startGame() },
      { label: 'Controls', action: () => this.toggleControls() },
    ];
    if (IS_DESKTOP) items.push({ label: 'Quit', action: () => window.close() });
    this.menu = new Menu(this, GAME_WIDTH / 2, 330, items);

    this.add
      .text(GAME_WIDTH - 16, GAME_HEIGHT - 14, 'foundation build v0.1', { fontFamily: FONT, fontSize: '16px', color: COLORS.uiSoft })
      .setOrigin(1, 1)
      .setDepth(1000);

    this.cameras.main.fadeIn(300, 11, 20, 16);
    this.controls.sync();
    this.panel = null;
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

  private startGame() {
    this.cameras.main.fadeOut(250, 11, 20, 16);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Play'));
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.controls.update();
    this.scroll += dt * 240;
    this.parallax.update(this.scroll, 0);
    this.ambience.update(dt, this.scroll * 0.3, 0);

    if (this.panel) {
      if (this.controls.justPressed('back') || this.controls.justPressed('confirm')) this.toggleControls();
      return;
    }
    this.menu.update(this.controls);
  }
}
