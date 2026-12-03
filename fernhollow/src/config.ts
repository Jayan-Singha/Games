// Global tuning values. Everything that changes how the game *feels* lives here,
// so balancing never means hunting through gameplay code.

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** Size of one terrain tile in pixels. */
export const TILE = 32;

/** Physics runs in small fixed steps so fast movement never tunnels through terrain. */
export const PHYSICS_STEP = 1 / 240;
/** Longest frame we simulate in one go (prevents a "spiral of death" after a stall). */
export const MAX_FRAME_DT = 1 / 20;

export const CAT = {
  /** Half the hitbox width. */
  halfWidth: 16,
  heightStanding: 32,
  heightCrouched: 22,
  /** Drawing scale of the cat sprite (the hitbox above is what physics uses). */
  spriteScale: 1.2,

  runSpeed: 360,
  sprintSpeed: 640,
  stalkSpeed: 130,
  /** Absolute cap, reachable only by running downhill. */
  maxSpeed: 900,

  groundAccel: 1500,
  sprintAccel: 1100,
  /** Deceleration with no input. */
  groundFriction: 1900,
  /** Deceleration when pushing against your own motion (a skid). */
  turnDecel: 3600,
  airAccel: 1100,
  airDrag: 120,

  gravity: 2200,
  maxFallSpeed: 1150,
  jumpVelocity: 780,
  /** Upward speed is multiplied by this when jump is released early (short hops). */
  jumpCutFactor: 0.45,
  /** Running fast adds a little extra jump height. */
  jumpSpeedBonus: 0.12,

  pounceVelocityX: 720,
  pounceVelocityY: 520,
  pounceCooldown: 0.35,

  /** Grace time to still jump after running off a ledge. */
  coyoteTime: 0.1,
  /** A jump pressed this long before landing still happens. */
  jumpBuffer: 0.13,
  /** Two taps of down within this window drops through a branch. */
  doubleTapWindow: 0.3,

  /** How strongly slopes speed you up (downhill) or slow you (uphill). */
  slopeFactor: 0.38,
  /** Highest bump the cat walks up without jumping (covers 45° slopes). */
  stepUp: 21,
};

export const CAMERA = {
  /** How far ahead of the cat the camera looks, per unit of speed. */
  lookAheadPerSpeed: 0.38,
  lookAheadMax: 240,
  /** Higher = snappier. Exponential smoothing rates per second. */
  followRateX: 7,
  followRateY: 4,
  lookAheadRate: 2.2,
  /** Cat sits this far below screen centre so you see more sky and branches. */
  offsetY: -140,
  /** In the air the camera only follows vertically once the cat leaves this band. */
  airDeadzoneY: 90,
};

export const COLORS = {
  ui: '#f4ead2',
  uiSoft: '#b9c7a9',
  uiAccent: '#e8b45a',
  uiDark: '#0b1410',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
