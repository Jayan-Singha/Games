// Typed event bus. Systems talk to each other through events instead of
// holding references, so hunting, clan, AI etc. can be added (or removed)
// without rewiring the player or level code.
import Phaser from 'phaser';
import type { LevelData } from '../world/LevelData';

export interface GameEventMap {
  'level:ready': { level: LevelData };
  'player:jump': { x: number; y: number };
  'player:land': { x: number; y: number; impact: number };
  /** Started (active) or stopped climbing a trunk. */
  'player:climb': { x: number; y: number; active: boolean };
  /** Crouch-walking. The hunting system will use this for stealth. */
  'player:stalk': { active: boolean };
  /** The pounce leap. The hunting system will use this to catch prey. */
  'player:pounce': { x: number; y: number; dir: 1 | -1 };
  'player:interact': { x: number; y: number };
  'player:respawn': { x: number; y: number };
  'checkpoint:reached': { x: number; y: number };
  /** The clan system fires this when you cross into another clan's land. */
  'territory:enter': { clanId: string | null };
}

export type GameEvent = keyof GameEventMap;

export class EventBus {
  private emitter = new Phaser.Events.EventEmitter();

  on<K extends GameEvent>(event: K, fn: (payload: GameEventMap[K]) => void, ctx?: unknown) {
    this.emitter.on(event, fn, ctx);
    return () => this.emitter.off(event, fn, ctx);
  }

  emit<K extends GameEvent>(event: K, payload: GameEventMap[K]) {
    this.emitter.emit(event, payload);
  }

  destroy() {
    this.emitter.removeAllListeners();
  }
}
