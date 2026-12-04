// Title screen: a living pixel forest scene that changes with the real season
// and time of day (and can be browsed with Q/E, R and T).
import Phaser from 'phaser';
import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { Controls } from '../input/Controls';
import { gameState } from '../core/GameState';
import { lookCatTexture } from '../art/catArt';
import { Menu, showControlsPanel } from '../ui/Menu';
import { SceneryView } from '../scenery/SceneryView';
import {
  SCENERIES, SCENERY_NAMES, SEASONS, TIMES, currentSeason, currentTime,
  type SceneryId, type SceneryState, type Season, type TimeOfDay,
} from '../scenery/types';

const IS_DESKTOP = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

function initialScenery(): SceneryState {
  const q = new URLSearchParams(location.search);
  const pick = <T extends string>(list: readonly T[], v: string | null, fallback: T) => (v && list.includes(v as T) ? (v as T) : fallback);
  return {
    scene: pick(SCENERIES, q.get('scene'), SCENERIES[Math.floor(Math.random() * SCENERIES.length)]),
    season: pick(SEASONS, q.get('season'), currentSeason()),
    time: pick(TIMES, q.get('time'), currentTime()),
  };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class MenuScene extends Phaser.Scene {
  private controls!: Controls;
  private view!: SceneryView;
  private menu!: Menu;
  private panel: Phaser.GameObjects.GameObject[] | null = null;
  private info!: Phaser.GameObjects.Text;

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
    this.info = this.add.text(6, GAME_HEIGHT - 5, '', small).setOrigin(0, 1).setDepth(1000);
    this.add.text(GAME_WIDTH - 6, GAME_HEIGHT - 5, 'Q/E scene   R season   T day/night', small).setOrigin(1, 1).setDepth(1000).setAlpha(0.85);
    this.updateInfo();

    const kb = this.input.keyboard!;
    kb.on('keydown-Q', () => this.cycle('scene', -1));
    kb.on('keydown-E', () => this.cycle('scene', 1));
    kb.on('keydown-R', () => this.cycle('season', 1));
    kb.on('keydown-T', () => this.cycle('time', 1));

    this.cameras.main.fadeIn(400, 11, 20, 16);
    this.controls.sync();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.view.destroy();
      kb.removeAllListeners();
    });
  }

  private cycle(what: 'scene' | 'season' | 'time', dir: number) {
    const s = { ...this.view.state };
    const step = <T>(list: readonly T[], v: T) => list[(list.indexOf(v) + dir + list.length) % list.length];
    if (what === 'scene') s.scene = step<SceneryId>(SCENERIES, s.scene);
    if (what === 'season') s.season = step<Season>(SEASONS, s.season);
    if (what === 'time') s.time = step<TimeOfDay>(TIMES, s.time);
    this.registry.set('scenery', s);
    const cam = this.cameras.main;
    cam.fadeOut(120, 11, 20, 16);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.view.set(s);
      this.updateInfo();
      cam.fadeIn(220, 11, 20, 16);
    });
  }

  private updateInfo() {
    const s = this.view.state;
    this.info.setText(`${SCENERY_NAMES[s.scene]}  -  ${cap(s.season)}  -  ${cap(s.time)}`);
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
