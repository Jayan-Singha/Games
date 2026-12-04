// Everything about the player's run that should survive between levels and
// sessions. Kept as plain JSON so saving is just localStorage (works in the
// desktop app too). Hunting and clan systems will add their fields here.
import { DEFAULT_LOOK, cloneLook, normalizeLook, type CatLook } from '../data/catLook';

export interface PlayerProfile {
  name: string;
  clanId: string;
  rankId: string;
  /** Body build and coat, set in the customisation menu. */
  look: CatLook;
}

export interface SaveData {
  version: 1;
  profile: PlayerProfile;
  /** Last checkpoint per level id. */
  checkpoints: Record<string, { x: number; y: number }>;
  /** Reserved for the hunting system (catches, skill, etc.). */
  hunting: Record<string, unknown>;
  /** Reserved for the clan system (standing, relationships, duties, etc.). */
  clan: Record<string, unknown>;
}

const STORAGE_KEY = 'fernhollow.save.v1';

export function newSave(): SaveData {
  return {
    version: 1,
    profile: { name: 'Wren', clanId: 'mossbank', rankId: 'learner', look: cloneLook(DEFAULT_LOOK) },
    checkpoints: {},
    hunting: {},
    clan: {},
  };
}

export class GameState {
  data: SaveData;

  constructor() {
    this.data = GameState.load() ?? newSave();
  }

  static load(): SaveData | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveData;
      if (parsed.version !== 1) return null;
      parsed.profile.look = normalizeLook(parsed.profile.look);
      return parsed;
    } catch {
      return null;
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Storage can be unavailable (private browsing); the game still runs.
    }
  }

  reset() {
    this.data = newSave();
    this.save();
  }
}

/** One shared state object for the whole game. */
export const gameState = new GameState();
