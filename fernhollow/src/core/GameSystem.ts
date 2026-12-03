// The plug-in point for big gameplay features (hunting, clans, weather, AI...).
// Each one is a GameSystem: PlayScene creates them, hands them a context, and
// ticks them every frame. Adding a feature = adding a system, not editing the scene.
import type Phaser from 'phaser';
import type { EventBus } from './events';
import type { GameState } from './GameState';
import type { Level } from '../world/Level';
import type { PlayerCat } from '../entities/PlayerCat';

export interface SystemContext {
  scene: Phaser.Scene;
  events: EventBus;
  state: GameState;
  level: Level;
  player: PlayerCat;
}

export interface GameSystem {
  readonly id: string;
  init(ctx: SystemContext): void;
  /** dt in seconds. */
  update(dt: number): void;
  destroy(): void;
  /** Optional lines for the F3 debug overlay. */
  debugInfo?(): string[];
}

export class SystemManager {
  private systems: GameSystem[] = [];

  constructor(private ctx: SystemContext) {}

  add(system: GameSystem) {
    system.init(this.ctx);
    this.systems.push(system);
    return system;
  }

  get<T extends GameSystem>(id: string): T | undefined {
    return this.systems.find((s) => s.id === id) as T | undefined;
  }

  update(dt: number) {
    for (const s of this.systems) s.update(dt);
  }

  debugInfo(): string[] {
    return this.systems.flatMap((s) => s.debugInfo?.() ?? []);
  }

  destroy() {
    for (const s of this.systems) s.destroy();
    this.systems = [];
  }
}
