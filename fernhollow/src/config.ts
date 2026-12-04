// Global tuning values. Everything that changes how the game *feels* lives here,
// so balancing never means hunting through gameplay code.

// The game renders at a small pixel-art resolution and is scaled up with crisp pixels.
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;

/** Size of one terrain tile in pixels. */
export const TILE = 16;

/** Physics runs in small fixed steps so fast movement never tunnels through terrain. */
export const PHYSICS_STEP = 1 / 240;
/** Longest frame we simulate in one go (prevents a "spiral of death" after a stall). */
export const MAX_FRAME_DT = 1 / 20;

export const CAT = {
  /** Half the hitbox width. */
  halfWidth: 8,
  heightStanding: 16,
  heightCrouched: 11,

  runSpeed: 180,
  sprintSpeed: 320,
  stalkSpeed: 65,
  /** Absolute cap, reachable only by running downhill. */
  maxSpeed: 450,

  groundAccel: 750,
  sprintAccel: 550,
  /** Deceleration with no input. */
  groundFriction: 950,
  /** Deceleration when pushing against your own motion (a skid). */
  turnDecel: 1800,
  airAccel: 550,
  airDrag: 60,

  gravity: 1100,
  maxFallSpeed: 575,
  jumpVelocity: 390,
  /** Upward speed is multiplied by this when jump is released early (short hops). */
  jumpCutFactor: 0.45,
  /** Running fast adds a little extra jump height. */
  jumpSpeedBonus: 0.12,

  pounceVelocityX: 360,
  pounceVelocityY: 260,
  pounceCooldown: 0.35,
  /** Climbing trunks: much slower than walking (runSpeed 180). */
  climbSpeed: 58,
  climbAccel: 500,
  /** Gap between the bark and the cat's centre while climbing. */
  climbOffset: 6.5,
  climbLeapX: 190,
  climbLeapY: 250,

  /** Grace time to still jump after running off a ledge. */
  coyoteTime: 0.1,
  /** A jump pressed this long before landing still happens. */
  jumpBuffer: 0.13,
  /** Two taps of down within this window drops through a branch. */
  doubleTapWindow: 0.3,

  /** How strongly slopes speed you up (downhill) or slow you (uphill). */
  slopeFactor: 0.38,
  /** Highest bump the cat walks up without jumping (covers 45° slopes). */
  stepUp: 11,
};

export const CAMERA = {
  /** How far ahead of the cat the camera looks, per unit of speed. */
  lookAheadPerSpeed: 0.38,
  lookAheadMax: 120,
  /** Higher = snappier. Exponential smoothing rates per second. */
  followRateX: 7,
  followRateY: 4,
  lookAheadRate: 2.2,
  /** Cat sits this far below screen centre so you see more sky and branches. */
  offsetY: -50,
  /** In the air the camera only follows vertically once the cat leaves this band. */
  airDeadzoneY: 45,
};

export const COLORS = {
  ui: '#f4ead2',
  uiSoft: '#b9c7a9',
  uiAccent: '#e8b45a',
  uiDark: '#0b1410',
};

/** Pixel font bundled with the game (Pixelify Sans, SIL Open Font License). */
export const FONT = '"Pixelify Sans", monospace';
