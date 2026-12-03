// HUNTING SYSTEM (placeholder).
// The wiring is in place: it knows every prey spawn point in the level and
// hears the player's stalk and pounce events. The actual mechanics (prey AI,
// scent, noise, catching, carrying prey home) come later.
import type { GameSystem, SystemContext } from '../../core/GameSystem';
import { PREY } from '../../data/prey';

export class HuntingSystem implements GameSystem {
  readonly id = 'hunting';
  private ctx!: SystemContext;
  private unsubs: (() => void)[] = [];
  private stalking = false;
  private pounces = 0;

  init(ctx: SystemContext) {
    this.ctx = ctx;
    this.unsubs.push(
      ctx.events.on('player:stalk', ({ active }) => {
        this.stalking = active;
        // TODO(hunting): stalking lowers the noise the cat makes, so prey notice it later.
      }),
      ctx.events.on('player:pounce', () => {
        this.pounces++;
        // TODO(hunting): check for prey under the landing spot and resolve the catch.
      }),
    );
  }

  /** Spawn points from the level, ready for prey to be placed on. */
  get spawnPoints() {
    return this.ctx.level.markers('prey-spawn');
  }

  /** Species that can live in a habitat. */
  speciesFor(habitat: string) {
    return PREY.filter((p) => p.habitat === habitat);
  }

  update(_dt: number) {
    // TODO(hunting): update prey, senses and chases.
  }

  debugInfo() {
    return [`hunting: ${this.spawnPoints.length} spawns, stalking=${this.stalking}, pounces=${this.pounces}`];
  }

  destroy() {
    this.unsubs.forEach((u) => u());
  }
}
