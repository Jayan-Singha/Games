// CLAN SYSTEM (placeholder).
// For now it only knows who the player belongs to and tracks which clan's
// territory they are standing in (so the HUD can show it). Camps, clanmates,
// ranks, duties, relationships and borders come later and build on this.
import type { GameSystem, SystemContext } from '../../core/GameSystem';
import { clanById, RANKS, type ClanDef } from '../../data/clans';

export class ClanSystem implements GameSystem {
  readonly id = 'clan';
  private ctx!: SystemContext;
  private currentTerritory: string | null | undefined = undefined;

  init(ctx: SystemContext) {
    this.ctx = ctx;
  }

  get playerClan(): ClanDef | undefined {
    return clanById(this.ctx.state.data.profile.clanId);
  }

  get playerRank() {
    return RANKS.find((r) => r.id === this.ctx.state.data.profile.rankId) ?? RANKS[0];
  }

  /** Which clan owns the land at world x (null = nobody's land). */
  territoryAt(x: number): string | null {
    const t = this.ctx.level.markers('territory').find((m) => x >= m.x && x < m.x2);
    return t ? t.clanId : null;
  }

  update(_dt: number) {
    const here = this.territoryAt(this.ctx.player.x);
    if (here !== this.currentTerritory) {
      this.currentTerritory = here;
      this.ctx.events.emit('territory:enter', { clanId: here });
    }
    // TODO(clan): clanmate AI, patrols, duties, camp life.
  }

  debugInfo() {
    return [`clan: ${this.playerClan?.name ?? '?'} ${this.playerRank.name}, on ${this.currentTerritory ?? 'open'} land`];
  }

  destroy() {}
}
