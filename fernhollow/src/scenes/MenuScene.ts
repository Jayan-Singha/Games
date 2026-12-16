// Title screen: the player's cat sits on a ledge overlooking the forest. The
// season and time of day are picked at random each time the game starts.
import Phaser from 'phaser';
import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { Controls } from '../input/Controls';
import { gameState } from '../core/GameState';
import { lookCatTexture } from '../art/catArt';
import { Menu, showControlsPanel } from '../ui/Menu';
import { SceneryView } from '../scenery/SceneryView';
import { SEASONS, TIMES, randomScenery, type SceneryState } from '../scenery/types';

const IS_DESKTOP = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

/** Random season and time of day; ?season= and ?time= in the URL can pin them (for previews). */
function initialScenery(): SceneryState {
  const q = new URLSearchParams(location.search);
  const pick = <T extends string>(list: readonly T[], v: string | null, fallback: T) => (v && list.includes(v as T) ? (v as T) : fallback);
  const rolled = randomScenery();
  return { ...rolled, season: pick(SEASONS, q.get('season'), rolled.season), time: pick(TIMES, q.get('time'), rolled.time) };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class MenuScene extends Phaser.Scene {
  private controls!: Controls;
  private view!: SceneryView;
  private menu!: Menu;
  private panel: Phaser.GameObjects.GameObject[] | null = null;

  constructor() {
    super('Menu');
  }

  create() {
    this.controls = new Controls(this);
    this.panel = null;
    const state = (this.registry.get('scenery') as SceneryState | undefined) ?? initialScenery();
    this.registry.set('scenery', state);
    // The cat sitting in the scene wears the player's coat.
    this.registry.set('titleCat', lookCatTexture(this, gameState.data.profile.look));
    this.view = new SceneryView(this, state, true);

    const title = this.add
      .text(GAME_WIDTH / 2, 44, 'Fernhollow', {
        fontFamily: FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#f6ecd2',
        stroke: '#1d2418',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(1000);
    title.setShadow(0, 3, '#1d2418', 0, true, true);
    this.add
      .text(GAME_WIDTH / 2, 80, 'a tale of the forest clans', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#f6ecd2',
        stroke: '#1d2418',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(1000);

    const items = [
      { label: 'Play', action: () => this.startGame() },
      { label: 'Your cat', action: () => this.openCustomize() },
      { label: 'Controls', action: () => this.toggleControls() },
    ];
    if (IS_DESKTOP) items.push({ label: 'Quit', action: () => window.close() });
    this.menu = new Menu(this, GAME_WIDTH / 2, 124, items);

    const small = { fontFamily: FONT, fontSize: '10px', color: '#f6ecd2', stroke: '#1d2418', strokeThickness: 3 };
    this.add.text(GAME_WIDTH - 6, GAME_HEIGHT - 5, `${cap(state.season)}  -  ${cap(state.time)}`, small).setOrigin(1, 1).setDepth(1000).setAlpha(0.85);

    this.cameras.main.fadeIn(400, 11, 20, 16);
    this.controls.sync();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.view.destroy();
    });
  }

  private toggleControls() {
    if (this.panel) {
      this.panel.forEach((o) => o.destroy());
      this.panel = null;
      this.menu.setVisible(true);
    } else {
      this.menu.setVisible(false);
      this.panel = showControlsPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30);
    }
  }

  private openCustomize() {
    this.cameras.main.fadeOut(200, 11, 20, 16);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Customize'));
  }

  private startGame() {
    this.cameras.main.fadeOut(300, 11, 20, 16);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Play'));
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.controls.update();
    this.view.update(dt);
    if (this.panel) {
      if (this.controls.justPressed('back') || this.controls.justPressed('confirm')) this.toggleControls();
      return;
    }
    this.menu.update(this.controls);
  }
}
