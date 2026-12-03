// The player's cat: movement, custom tile physics, and animation.
//
// Physics is hand-written instead of using a physics engine, because a fast
// side-scroller needs precise control over slopes, ledges and momentum. The cat
// is a box whose bottom-centre ("feet") is (x, y). Each frame is split into
// small fixed steps; every step it moves sideways (stopping at walls), then
// either sticks to the ground under it or falls under gravity.
import Phaser from 'phaser';
import { CAT, PHYSICS_STEP, TILE } from '../config';
import { CAT_FRAME } from '../art/catArt';
import type { Controls } from '../input/Controls';
import type { EventBus } from '../core/events';
import type { Level } from '../world/Level';
import { Tile } from '../world/tiles';

export type CatMotion = 'idle' | 'run' | 'sprint' | 'stalk' | 'crouch' | 'skid' | 'jump' | 'fall' | 'pounce';

export class PlayerCat {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  grounded = false;
  crouching = false;
  pouncing = false;
  /** dy/dx of the ground under the cat (0 = flat, -1 = 45° uphill to the right). */
  slope = 0;
  /** When true the cat ignores input (cutscenes, menus, being carried...). */
  frozen = false;

  readonly sprite: Phaser.GameObjects.Sprite;

  private sprinting = false;
  private coyote = 0;
  private jumpBuffer = 0;
  private jumpHeld = false;
  private pounceCooldown = 0;
  private dropThrough = 0;
  private lastDownTap = -10;
  private clock = 0;
  private landSquash = 0;
  private skidding = false;
  private accumulator = 0;

  constructor(
    scene: Phaser.Scene,
    private level: Level,
    private events: EventBus,
    x: number,
    y: number,
    private textureKey = 'cat-player',
  ) {
    this.x = x;
    this.y = y;
    this.sprite = scene.add
      .sprite(x, y, textureKey, 'idle0')
      .setOrigin(CAT_FRAME.originX, CAT_FRAME.originY)
      .setDepth(10);
    this.sprite.play(`${textureKey}-idle`);
  }

  get height() {
    return this.crouching ? CAT.heightCrouched : CAT.heightStanding;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get motion(): CatMotion {
    if (this.pouncing) return 'pounce';
    if (!this.grounded) return this.vy < -60 ? 'jump' : 'fall';
    if (this.crouching) return Math.abs(this.vx) > 10 ? 'stalk' : 'crouch';
    if (this.skidding) return 'skid';
    if (Math.abs(this.vx) < 12) return 'idle';
    return Math.abs(this.vx) > CAT.runSpeed + 40 ? 'sprint' : 'run';
  }

  /** Is the cat standing on a branch? */
  get onBranch() {
    return this.grounded && this.level.surfaceTileAt(this.x, this.y) === Tile.OneWay;
  }

  teleport(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vx = this.vy = 0;
    this.grounded = false;
    this.pouncing = false;
    this.crouching = false;
    this.accumulator = 0;
    this.syncSprite(0);
  }

  update(dt: number, controls: Controls) {
    this.clock += dt;
    this.readInput(controls);

    this.accumulator += dt;
    while (this.accumulator >= PHYSICS_STEP) {
      this.step(PHYSICS_STEP, controls);
      this.accumulator -= PHYSICS_STEP;
    }
    this.syncSprite(dt);
  }

  // ---------------------------------------------------------------- input

  private readInput(c: Controls) {
    if (this.frozen) return;
    if (c.justPressed('jump')) this.jumpBuffer = CAT.jumpBuffer;
    if (this.jumpHeld && !c.isDown('jump')) {
      this.jumpHeld = false;
      if (this.vy < 0 && !this.pouncing) this.vy *= CAT.jumpCutFactor;
    }
    if (c.justPressed('down')) {
      if (this.clock - this.lastDownTap < CAT.doubleTapWindow && this.onBranch) {
        this.dropThrough = 0.25;
        this.grounded = false;
        this.y += 1;
      }
      this.lastDownTap = this.clock;
    }
    if (c.justPressed('interact')) this.events.emit('player:interact', { x: this.x, y: this.y });
    this.sprinting = c.isDown('sprint');
  }

  // -------------------------------------------------------------- physics

  private step(h: number, c: Controls) {
    const input = this.frozen ? 0 : c.moveX;
    this.coyote = Math.max(0, this.coyote - h);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - h);
    this.pounceCooldown = Math.max(0, this.pounceCooldown - h);
    this.dropThrough = Math.max(0, this.dropThrough - h);

    this.updateCrouch(!this.frozen && c.isDown('down'));
    this.tryJump();
    this.moveHorizontal(h, input);
    if (this.grounded) this.stickToGround(h);
    else this.fall(h);

    if (this.y > this.level.heightPx + 400 && !this.frozen) this.events.emit('player:respawn', { x: this.x, y: this.y });
  }

  private updateCrouch(wantsDown: boolean) {
    const was = this.crouching;
    if (wantsDown && this.grounded) this.crouching = true;
    else if (this.crouching && !this.ceilingAt(this.y - CAT.heightStanding + 1)) this.crouching = false;
    if (!this.grounded && !wantsDown) this.crouching = false;
    if (was !== this.crouching) this.events.emit('player:stalk', { active: this.crouching });
  }

  private tryJump() {
    if (this.jumpBuffer <= 0 || !(this.grounded || this.coyote > 0)) return;
    if (this.crouching && this.pounceCooldown <= 0) {
      // Pounce: a long, low leap. Core move for hunting later.
      this.vx = this.facing * Math.max(CAT.pounceVelocityX, Math.abs(this.vx));
      this.vy = -CAT.pounceVelocityY;
      this.pouncing = true;
      this.pounceCooldown = CAT.pounceCooldown;
      this.events.emit('player:pounce', { x: this.x, y: this.y, dir: this.facing });
    } else {
      this.vy = -(CAT.jumpVelocity + Math.abs(this.vx) * CAT.jumpSpeedBonus);
      this.jumpHeld = true;
      this.events.emit('player:jump', { x: this.x, y: this.y });
    }
    this.crouching = false;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
  }

  private moveHorizontal(h: number, input: number) {
    let vx = this.vx;
    const dir = Math.sign(vx);
    this.skidding = false;

    if (this.grounded) {
      const max = this.crouching ? CAT.stalkSpeed : this.sprinting ? CAT.sprintSpeed : CAT.runSpeed;
      const accel = CAT.groundAccel + (this.sprinting ? CAT.sprintAccel : 0);
      // Gravity pulls along slopes: faster downhill, slower uphill.
      if (this.slope !== 0 && !this.crouching) {
        vx += CAT.gravity * CAT.slopeFactor * Math.sin(Math.atan(this.slope)) * h;
      }
      if (input !== 0 && dir === -input && Math.abs(vx) > 40) {
        vx += input * CAT.turnDecel * h;
        this.skidding = true;
      } else if (input !== 0) {
        if (Math.abs(vx) < max || Math.sign(vx) !== input) {
          vx += input * accel * h;
          if (Math.sign(vx) === input && Math.abs(vx) > max) vx = input * max;
        } else {
          // Going faster than this gait allows (e.g. after a downhill): ease back.
          vx = approach(vx, input * max, CAT.groundFriction * 0.35 * h);
        }
      } else {
        vx = approach(vx, 0, CAT.groundFriction * h);
      }
    } else {
      const cap = this.sprinting ? CAT.sprintSpeed : CAT.runSpeed;
      const control = this.pouncing ? 0.35 : 1;
      if (input !== 0 && (Math.abs(vx) < cap || Math.sign(vx) !== input)) {
        vx += input * CAT.airAccel * control * h;
        if (Math.sign(vx) === input && Math.abs(vx) > cap) vx = input * cap;
      } else if (input === 0) {
        vx = approach(vx, 0, CAT.airDrag * h);
      }
    }
    vx = Phaser.Math.Clamp(vx, -CAT.maxSpeed, CAT.maxSpeed);
    if (input !== 0 && !this.pouncing) this.facing = input as 1 | -1;

    // Move and stop at walls.
    let nx = this.x + vx * h;
    if (vx !== 0) {
      const side = Math.sign(vx);
      const front = nx + side * CAT.halfWidth;
      if (this.wallAt(front)) {
        const col = Math.floor(front / TILE);
        nx = side > 0 ? col * TILE - CAT.halfWidth - 0.01 : (col + 1) * TILE + CAT.halfWidth + 0.01;
        vx = 0;
        this.pouncing = this.pouncing && !this.grounded;
      }
    }
    this.x = nx;
    this.vx = vx;
  }

  /** Is there a wall at world x between the cat's knees and head? */
  private wallAt(x: number) {
    // On the ground, low bumps (slopes) are climbable, so start checking above step height.
    const bottom = this.y - (this.grounded ? CAT.stepUp : 6);
    const top = this.y - this.height + 2;
    if (bottom <= top) return this.level.isWallAt(x, top);
    for (let y = bottom; y > top; y -= 8) if (this.level.isWallAt(x, y)) return true;
    return this.level.isWallAt(x, top);
  }

  private ceilingAt(headY: number) {
    return (
      this.level.isWallAt(this.x - CAT.halfWidth + 4, headY) || this.level.isWallAt(this.x + CAT.halfWidth - 4, headY)
    );
  }

  private stickToGround(h: number) {
    const oneWay = this.dropThrough <= 0;
    const stepDown = Math.abs(this.vx) * h * 1.6 + 4;
    let s = this.level.surfaceBetween(this.x, this.y - CAT.stepUp, this.y + stepDown, oneWay);
    if (s === null) {
      // Centre is over a drop; stay up if either edge of the paws still has footing.
      for (const dx of [-(CAT.halfWidth - 5), CAT.halfWidth - 5]) {
        const edge = this.level.surfaceBetween(this.x + dx, this.y - 2, this.y + 2, oneWay);
        if (edge !== null) s = edge;
      }
      if (s !== null) {
        this.y = s;
        this.slope = 0;
        return;
      }
    }
    if (s === null) {
      // Walked off a ledge, or flew off the top of a ramp: keep the slope's momentum.
      this.grounded = false;
      this.coyote = CAT.coyoteTime;
      this.vy = Math.max(this.vx * this.slope, -CAT.maxSpeed);
      if (this.vy > 0) this.vy = Math.min(this.vy, 120);
      return;
    }
    this.y = s;
    this.vy = 0;
    this.slope = this.measureSlope(s, oneWay);
  }

  private measureSlope(surfaceY: number, oneWay: boolean) {
    const probe = 6;
    const l = this.level.surfaceBetween(this.x - probe, surfaceY - probe - 2, surfaceY + probe + 2, oneWay);
    const r = this.level.surfaceBetween(this.x + probe, surfaceY - probe - 2, surfaceY + probe + 2, oneWay);
    if (l === null || r === null) return 0;
    return (r - l) / (probe * 2);
  }

  private fall(h: number) {
    this.vy = Math.min(this.vy + CAT.gravity * h, CAT.maxFallSpeed);
    const ny = this.y + this.vy * h;

    if (this.vy >= 0) {
      const oneWay = this.dropThrough <= 0;
      let land: number | null = null;
      const consider = (s: number | null) => {
        if (s !== null && (land === null || s < land)) land = s;
      };
      // Solid ground and slopes, allowing a small "lip" so you don't clip ledge corners.
      consider(this.level.surfaceBetween(this.x, this.y - 6, ny, false));
      // Branches only count if we were above them.
      if (oneWay) consider(this.level.surfaceBetween(this.x, this.y, ny, true));
      if (land === null) {
        for (const dx of [-(CAT.halfWidth - 5), CAT.halfWidth - 5]) {
          consider(this.level.surfaceBetween(this.x + dx, this.y, ny, oneWay));
        }
      }
      if (land !== null) {
        const impact = this.vy;
        this.y = land;
        this.vy = 0;
        this.grounded = true;
        this.pouncing = false;
        this.landSquash = Math.min(1, impact / 900);
        this.slope = this.measureSlope(land, oneWay);
        this.events.emit('player:land', { x: this.x, y: this.y, impact });
        return;
      }
    } else if (this.ceilingAt(ny - this.height)) {
      // Bonk: stop at the underside of the tile above.
      this.y = (Math.floor((ny - this.height) / TILE) + 1) * TILE + this.height;
      this.vy = 0;
      return;
    }
    this.y = ny;
  }

  // -------------------------------------------------------------- visuals

  private syncSprite(dt: number) {
    const s = this.sprite;
    s.setPosition(this.x, this.y + 1);
    s.setFlipX(this.facing < 0);

    const target = this.grounded ? Math.atan(this.slope) * 0.85 : this.pouncing ? -0.12 * this.facing : 0;
    s.rotation = Phaser.Math.Linear(s.rotation, target, Math.min(1, dt * 14));

    this.landSquash = Math.max(0, this.landSquash - dt * 5);
    const sq = this.landSquash * 0.22;
    s.setScale(CAT.spriteScale * (1 + sq), CAT.spriteScale * (1 - sq));

    const motion = this.motion;
    const key = `${this.textureKey}-${motion}`;
    if (s.anims.currentAnim?.key !== key) s.play(key, true);
    if (motion === 'run' || motion === 'sprint' || motion === 'stalk') {
      const base = motion === 'sprint' ? CAT.sprintSpeed : motion === 'stalk' ? CAT.stalkSpeed : CAT.runSpeed;
      s.anims.timeScale = Phaser.Math.Clamp(Math.abs(this.vx) / base, 0.45, 1.6);
    } else {
      s.anims.timeScale = 1;
    }
  }

  destroy() {
    this.sprite.destroy();
  }
}

function approach(v: number, target: number, amount: number) {
  return v < target ? Math.min(v + amount, target) : Math.max(v - amount, target);
}
