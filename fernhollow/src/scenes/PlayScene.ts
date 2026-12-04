// The main gameplay scene. It owns the level, the player, the camera and the
// gameplay systems, and wires them together. Big features (hunting, clans)
// plug in as systems in createSystems() rather than growing this file.
import Phaser from 'phaser';
import { GAME_HEIGHT, MAX_FRAME_DT, TILE } from '../config';
import { Controls } from '../input/Controls';
import { EventBus } from '../core/events';
import { gameState } from '../core/GameState';
import { SystemManager } from '../core/GameSystem';
import { CameraRig } from '../core/CameraRig';
import { PlayerCat } from '../entities/PlayerCat';
import { Level } from '../world/Level';
import { buildForestTest } from '../world/levels/forestTest';
import { TerrainRenderer } from '../world/TerrainRenderer';
import { Backdrop } from '../world/Backdrop';
import { Props } from '../world/Props';
import { SceneAmbience } from '../scenery/Ambience';
import { makePalette } from '../scenery/palette';
import { currentSeason, currentTime, type SceneryState } from '../scenery/types';
import { Tile } from '../world/tiles';
import { HuntingSystem } from '../systems/hunting/HuntingSystem';
import { ClanSystem } from '../systems/clan/ClanSystem';

export class PlayScene extends Phaser.Scene {
  bus!: EventBus;
  level!: Level;
  player!: PlayerCat;
  systems!: SystemManager;
  controls!: Controls;

  private rig!: CameraRig;
  private backdrop!: Backdrop;
  private terrain!: TerrainRenderer;
  private props!: Props;
  private ambience!: SceneAmbience;
  private checkpoint = { x: 0, y: 0 };
  private respawning = false;
  private debug = false;
  private debugGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super('Play');
  }

  create() {
    this.bus = new EventBus();
    this.level = new Level(buildForestTest());
    this.respawning = false;
    this.debug = false;

    // Season and time of day come from the title screen (or the real clock).
    const scenery = (this.registry.get('scenery') as SceneryState | undefined) ?? {
      scene: 'glade',
      season: currentSeason(),
      time: currentTime(),
    };
    const P = makePalette(scenery.season, scenery.time);
    const refScroll = this.level.data.playerStart.y - GAME_HEIGHT * 0.62;
    this.backdrop = new Backdrop(this, P, refScroll);
    this.terrain = new TerrainRenderer(this, this.level, P);
    this.props = new Props(this, this.level, P);
    this.ambience = new SceneAmbience(
      this,
      scenery,
      {
        perches: [], flowers: [], water: [], pads: [], stream: [],
        groundY: () => GAME_HEIGHT,
        catSpot: { x: 0, y: 0, facing: 1 },
        light: { x: 500, y: 60 },
      },
      { screenSpace: true },
    );

    const saved = gameState.data.checkpoints[this.level.data.id];
    this.checkpoint = saved ?? { ...this.level.data.playerStart };
    this.player = new PlayerCat(this, this.level, this.bus, this.checkpoint.x, this.checkpoint.y);
    if (scenery.time === 'night') this.player.sprite.setTint(0xa3acd0);

    this.controls = new Controls(this);
    this.rig = new CameraRig(this.cameras.main, this.level.widthPx, this.level.heightPx);
    this.rig.snapTo(this.player);

    this.systems = new SystemManager({
      scene: this,
      events: this.bus,
      state: gameState,
      level: this.level,
      player: this.player,
    });
    this.createSystems();

    this.bus.on('player:respawn', () => this.respawn());
    this.debugGfx = this.add.graphics().setDepth(50);

    this.events.on(Phaser.Scenes.Events.RESUME, (_s: Phaser.Scene, data?: { respawn?: boolean }) => {
      this.controls.sync();
      if (data?.respawn) this.respawn();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());

    this.scene.launch('Hud');
    this.bus.emit('level:ready', { level: this.level.data });
    this.cameras.main.fadeIn(350, 11, 20, 16);
  }

  /** Register gameplay systems here. Order = update order. */
  private createSystems() {
    this.systems.add(new ClanSystem());
    this.systems.add(new HuntingSystem());
  }

  update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, MAX_FRAME_DT);
    this.controls.update();

    if (this.controls.justPressed('pause')) {
      this.scene.launch('Pause');
      this.scene.pause();
      return;
    }
    if (this.controls.justPressed('debug')) this.debug = !this.debug;

    this.player.update(dt, this.controls);
    this.checkCheckpoints();
    this.systems.update(dt);

    this.rig.update(dt, this.player);
    const cam = this.cameras.main;
    this.backdrop.update(cam.scrollX, cam.scrollY);
    this.ambience.update(dt);
    this.drawDebug();
  }

  private checkCheckpoints() {
    for (const cp of this.level.markers('checkpoint')) {
      if (cp.x > this.checkpoint.x && this.player.x >= cp.x && this.player.x - cp.x < TILE * 6 && !this.respawning) {
        this.checkpoint = { x: cp.x, y: cp.y };
        gameState.data.checkpoints[this.level.data.id] = this.checkpoint;
        gameState.save();
        this.bus.emit('checkpoint:reached', this.checkpoint);
      }
    }
  }

  respawn() {
    if (this.respawning) return;
    this.respawning = true;
    this.player.frozen = true;
    const cam = this.cameras.main;
    cam.fadeOut(220, 11, 20, 16);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.player.teleport(this.checkpoint.x, this.checkpoint.y - 2);
      this.player.frozen = false;
      this.rig.snapTo(this.player);
      cam.fadeIn(260, 11, 20, 16);
      this.respawning = false;
    });
  }

  get debugEnabled() {
    return this.debug;
  }

  private drawDebug() {
    const g = this.debugGfx;
    g.clear();
    if (!this.debug) return;
    const cam = this.cameras.main;
    const c0 = Math.floor(cam.scrollX / TILE);
    const r0 = Math.floor(cam.scrollY / TILE);
    for (let col = c0; col <= c0 + Math.ceil(cam.width / TILE); col++) {
      for (let row = r0; row <= r0 + Math.ceil(cam.height / TILE); row++) {
        const t = this.level.tileAt(col, row);
        if (t === Tile.Empty) continue;
        // Only outline tiles on the surface; buried ones just add noise.
        const buried = [this.level.tileAt(col, row - 1), this.level.tileAt(col - 1, row), this.level.tileAt(col + 1, row)].every(
          (n) => n === Tile.Solid,
        );
        if (t === Tile.Solid && buried) continue;
        const color = t === Tile.Solid ? 0xff5555 : t === Tile.OneWay ? 0x55aaff : 0xffcc33;
        g.lineStyle(1, color, 0.6).strokeRect(col * TILE, row * TILE, TILE, TILE);
      }
    }
    const p = this.player;
    g.lineStyle(1, 0x00ff88, 1).strokeRect(p.x - 8, p.y - p.height, 16, p.height);
    g.fillStyle(0xffffff, 1).fillRect(p.x - 1, p.y - 1, 2, 2);
    for (const m of this.level.markers('prey-spawn')) g.fillStyle(0xff66cc, 1).fillRect(m.x - 2, m.y - 8, 4, 4);
    for (const m of this.level.markers('checkpoint')) g.fillStyle(0x66ffff, 1).fillRect(m.x - 1, m.y - 20, 2, 20);
  }

  private cleanup() {
    this.systems.destroy();
    this.bus.destroy();
    this.controls.destroy();
    this.terrain.destroy();
    this.backdrop.destroy();
    this.props.destroy();
    this.ambience.destroy();
    this.player.destroy();
    this.scene.stop('Hud');
  }
}
