// Procedural cat body. Instead of playing a flip-book of frames, the cat is a
// little skeleton: a spine from hips to shoulders, a head, a tail made of
// springy segments, and four three-jointed legs built like a real cat's:
// front legs have an elbow that points back and a wrist that flexes forward,
// hind legs have a knee that points forward and a hock that points back. Each paw is planted
// on the real ground (or tree bark) where it lands and stays there until its
// turn in the gait comes round, so the legs follow every bump and slope.
//
// The rig is redrawn into a small canvas every frame, then pixelized with the
// same outline and colours as the rest of the art, so it still reads as
// pixel art.
import Phaser from 'phaser';
import { CAT } from '../config';
import type { CatPalette } from '../art/catArt';
import { pixelize } from '../art/pixel';
import type { Level } from '../world/Level';

type Vec = { x: number; y: number };

export interface RigInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  crouching: boolean;
  pouncing: boolean;
  /** Climbing a trunk: its bark surface x and which side of it the cat is on (+1 = trunk is to the right). */
  climb: { barkX: number; side: 1 | -1 } | null;
  /** 0..1, how hard the cat just landed (the body dips to absorb it). */
  land: number;
}

interface Leg {
  front: boolean;
  near: boolean;
  /** Offset of this leg within the gait cycle (0..1). */
  offset: number;
  paw: Vec;
  /** Where the paw left from and where it will land, while it swings. */
  from: Vec;
  to: Vec;
  swinging: boolean;
  /** Settle steps (when standing still) run on their own timer. */
  settle: number;
  settleDur: number;
  /** 0 = paw flat on the ground, 1 = wrist/hock fully folded (mid-step, tucked in the air). */
  flex: number;
}

// Sizes in world pixels.
const BODY_HALF = 6; // shoulder/hip distance from the body centre
const STAND_H = 10; // shoulder height above the ground
const CROUCH_H = 5.5;
/** Most the shoulders can sit above/below the body centre on slopes. */
const MAX_TILT = 3.2;
// Bone lengths. Front: upper arm, forearm, forepaw. Hind: thigh, shin, hind foot (to the hock).
const FRONT = [4.6, 4.4, 1.7];
const HIND = [4.6, 4.8, 3.4];
const reachOf = (front: boolean) => (front ? FRONT[0] + FRONT[1] + FRONT[2] : HIND[0] + HIND[1] + HIND[2]);
const TAIL_SEGS = 7;
const TAIL_SEG = 2.3;

const CANVAS = 80;
const ORIGIN = { x: 40, y: 52 };
const OUTLINE = '#221d19';

// Gait cycle offsets: [front-near, front-far, hind-near, hind-far].
const GAITS = {
  walk: { offsets: [0.25, 0.75, 0.0, 0.5], duty: 0.62, stride: 15, lift: 2.2 },
  trot: { offsets: [0.0, 0.5, 0.5, 0.0], duty: 0.5, stride: 24, lift: 3 },
  gallop: { offsets: [0.5, 0.6, 0.0, 0.1], duty: 0.38, stride: 38, lift: 3.5 },
  climb: { offsets: [0.0, 0.5, 0.5, 0.0], duty: 0.68, stride: 9, lift: 2 },
} as const;

export class CatRig {
  readonly image: Phaser.GameObjects.Image;
  private canvas: Phaser.Textures.CanvasTexture;
  private legs: Leg[];
  private tail: Vec[] = [];
  private tailPrev: Vec[] = [];
  private cycle = 0;
  private shoulderY = 0;
  private hipY = 0;
  private pitch = 0;
  private wasGrounded = true;
  private wasClimbing = false;
  private time = 0;
  private blink = 0;
  private keep: string[];
  /** Seconds since leaving the ground in a jump (hind paws push off for a moment). */
  private airTime = 9;
  private pushOff: Vec[] = [];

  constructor(
    scene: Phaser.Scene,
    private level: Level,
    private pal: CatPalette,
    key: string,
  ) {
    this.canvas = scene.textures.createCanvas(key, CANVAS, CANVAS)!;
    this.image = scene.add.image(0, 0, key).setOrigin(ORIGIN.x / CANVAS, ORIGIN.y / CANVAS).setDepth(10);
    this.keep = [pal.base, pal.dark, pal.light, pal.stripe, OUTLINE];
    const leg = (front: boolean, near: boolean): Leg => ({
      front,
      near,
      offset: 0,
      paw: { x: 0, y: 0 },
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      swinging: false,
      settle: 0,
      settleDur: 0,
      flex: 0,
    });
    this.legs = [leg(true, true), leg(true, false), leg(false, true), leg(false, false)];
  }

  /** Put the cat's paws straight onto the ground under it (spawn, respawn). */
  reset(s: RigInput) {
    this.shoulderY = s.y - STAND_H;
    this.hipY = s.y - STAND_H;
    for (const l of this.legs) {
      const a = this.attach(l, s);
      const x = a.x + (l.front ? 1 : -1) * s.facing;
      l.paw = { x, y: this.groundAt(x, s.y) };
      l.swinging = false;
      l.settle = 0;
    }
    this.tail = [];
    this.wasGrounded = s.grounded;
    this.wasClimbing = !!s.climb;
  }

  update(dt: number, s: RigInput, tint: number | null) {
    this.time += dt;
    if (this.wasGrounded && !s.grounded && !s.climb) {
      // Take-off: remember where the hind paws were so they can push off.
      this.airTime = 0;
      this.pushOff = this.legs.map((l) => ({ ...l.paw }));
    }
    if (s.climb) this.updateClimb(dt, s);
    else if (s.grounded) this.updateGround(dt, s);
    else this.updateAir(dt, s);
    this.wasGrounded = s.grounded && !s.climb;
    this.wasClimbing = !!s.climb;
    this.updateTail(dt, s);
    this.draw(s);
    this.image.setPosition(Math.round(s.x), Math.round(s.y));
    if (tint !== null) this.image.setTint(tint);
  }

  // ------------------------------------------------------------ skeleton

  private shoulder(s: RigInput): Vec {
    if (s.climb) return { x: s.x + s.climb.side * 1.8, y: s.y - 16 };
    return { x: s.x + s.facing * BODY_HALF * Math.cos(this.pitch), y: this.shoulderY };
  }

  private hip(s: RigInput): Vec {
    if (s.climb) return { x: s.x - s.climb.side * 1.4, y: s.y - 5 };
    return { x: s.x - s.facing * BODY_HALF * Math.cos(this.pitch), y: this.hipY };
  }

  /** Where a leg joins the body. Far legs sit a pixel further along so both pairs show. */
  private attach(l: Leg, s: RigInput): Vec {
    const p = l.front ? this.shoulder(s) : this.hip(s);
    if (s.climb) return { x: p.x + s.climb.side * 1, y: p.y + (l.near ? 0 : -1.5) };
    const along = (l.near ? 0 : 1.5) * s.facing;
    return { x: p.x + along, y: p.y + (l.front ? 1 : 0) };
  }

  private groundAt(x: number, nearY: number) {
    const y = this.level.surfaceBetween(x, nearY - 14, nearY + 14, true);
    return y ?? nearY;
  }

  // -------------------------------------------------------------- ground

  private updateGround(dt: number, s: RigInput) {
    const f = s.facing;
    const height = (s.crouching ? CROUCH_H : STAND_H) - s.land * 3.5;
    // The spine rests on the ground a little ahead of and behind the cat's centre.
    const gF = this.groundAt(s.x + f * BODY_HALF, s.y);
    const gB = this.groundAt(s.x - f * BODY_HALF, s.y);
    const speed = Math.abs(s.vx);
    const gait = speed > CAT.runSpeed + 40 ? GAITS.gallop : speed > 105 ? GAITS.trot : GAITS.walk;
    const moving = speed > 6;

    if (moving) this.cycle = (this.cycle + (speed * dt) / gait.stride) % 1;
    // Gentle bob: the body dips as paws take weight. Galloping flexes the spine instead.
    const bob = moving ? Math.sin(this.cycle * Math.PI * 4) * (gait === GAITS.walk ? 0.5 : 0.9) : 0;
    const flex = gait === GAITS.gallop && moving ? Math.sin(this.cycle * Math.PI * 2) * 1.6 : 0;
    const k = Math.min(1, dt * 22);
    // A cat keeps its back fairly level on steep ground and lets its legs take up the slope.
    const mid = (gF + gB) / 2;
    const tilt = Phaser.Math.Clamp((gF - gB) / 2, -MAX_TILT, MAX_TILT);
    this.shoulderY += (mid + tilt - height + bob - flex - this.shoulderY) * k;
    this.hipY += (mid - tilt - height + bob + flex - this.hipY) * k;
    this.pitch *= 0.8;

    // Just landed: plant every paw on whatever is under it.
    if (!this.wasGrounded) {
      for (const l of this.legs) {
        const a = this.attach(l, s);
        l.paw = { x: l.paw.x, y: this.groundAt(l.paw.x, a.y + height) };
        if (Math.abs(l.paw.x - a.x) > 7) l.paw.x = a.x;
        l.paw.y = this.groundAt(l.paw.x, s.y);
        l.swinging = false;
        l.settle = 0;
        l.flex = 0;
      }
    }

    this.legs.forEach((l, i) => {
      l.offset = gait.offsets[i];
      const a = this.attach(l, s);
      const rest = a.x + (l.front ? 0.5 : -0.5) * f;
      if (moving) this.gaitStep(l, a, rest, s.vx, speed, gait, (x) => ({ x, y: this.groundAt(x, s.y) }), 'x');
      else this.settleStep(l, dt, rest, (x) => ({ x, y: this.groundAt(x, s.y) }), 'x', gait.lift * 0.7);
    });
  }

  /**
   * Phase-driven stepping along one axis ('x' on the ground, 'y' on a trunk).
   * In stance the paw stays exactly where it landed; in swing it arcs to a
   * landing spot chosen so it will be centred under the body mid-stance.
   */
  private gaitStep(
    l: Leg,
    a: Vec,
    rest: number,
    v: number,
    speed: number,
    gait: { duty: number; stride: number; lift: number },
    plant: (s: number) => Vec,
    axis: 'x' | 'y',
  ) {
    const p = (this.cycle + l.offset) % 1;
    const dir = Math.sign(v) || 1;
    l.settle = 0;
    if (p < gait.duty) {
      if (l.swinging) {
        l.swinging = false;
        l.paw = { ...l.to };
      }
      l.flex = Math.max(0, l.flex - 0.25);
      // A planted paw that the body has left far behind gets dragged (only after big jolts).
      const reach = reachOf(l.front) + 1;
      const d = Math.hypot(l.paw.x - a.x, l.paw.y - a.y);
      if (d > reach) {
        l.paw.x = a.x + ((l.paw.x - a.x) / d) * reach;
        l.paw.y = a.y + ((l.paw.y - a.y) / d) * reach;
      }
      return;
    }
    const remaining = ((1 - p) * gait.stride) / Math.max(speed, 1);
    const landing = rest + v * remaining + dir * gait.duty * gait.stride * 0.5;
    if (!l.swinging) {
      l.swinging = true;
      l.from = { ...l.paw };
    }
    l.to = plant(landing);
    const t = (p - gait.duty) / (1 - gait.duty);
    const e = t * t * (3 - 2 * t);
    const lift = Math.sin(Math.PI * t) * gait.lift;
    // The wrist/hock folds as the paw leaves the ground and opens again to land.
    l.flex = Math.sin(Math.PI * Math.min(1, t * 1.15));
    if (axis === 'x') {
      l.paw.x = l.from.x + (l.to.x - l.from.x) * e;
      l.paw.y = l.from.y + (l.to.y - l.from.y) * e - lift;
    } else {
      l.paw.y = l.from.y + (l.to.y - l.from.y) * e;
      l.paw.x = l.from.x + (l.to.x - l.from.x) * e - lift * (l.to.x > a.x ? 1 : -1) * 0.6;
    }
  }

  /** Standing still: any paw out of place takes a small step, one at a time. */
  private settleStep(l: Leg, dt: number, rest: number, plant: (s: number) => Vec, axis: 'x' | 'y', lift: number) {
    if (l.swinging) {
      // Was mid-stride when the cat stopped: finish as a settle step.
      l.swinging = false;
      l.from = { ...l.paw };
      l.to = plant(rest);
      l.settle = 0.0001;
      l.settleDur = 0.09;
    }
    if (l.settle > 0) {
      l.settle += dt;
      const t = Math.min(1, l.settle / l.settleDur);
      const e = t * t * (3 - 2 * t);
      l.to = plant(axis === 'x' ? l.to.x : l.to.y);
      l.flex = Math.sin(Math.PI * t) * 0.7;
      if (axis === 'x') {
        l.paw.x = l.from.x + (l.to.x - l.from.x) * e;
        l.paw.y = l.from.y + (l.to.y - l.from.y) * e - Math.sin(Math.PI * t) * lift;
      } else {
        l.paw.y = l.from.y + (l.to.y - l.from.y) * e;
        l.paw.x = l.from.x + (l.to.x - l.from.x) * e;
      }
      if (t >= 1) {
        l.settle = 0;
        l.flex = 0;
        l.paw = { ...l.to };
      }
      return;
    }
    l.flex = Math.max(0, l.flex - 0.2);
    const target = plant(rest);
    const off = Math.hypot(l.paw.x - target.x, l.paw.y - target.y);
    const busy = this.legs.some((o) => o.settle > 0);
    if (off > 2.5 && !busy) {
      l.from = { ...l.paw };
      l.to = target;
      l.settle = 0.0001;
      l.settleDur = 0.11;
    }
  }

  // ----------------------------------------------------------------- air

  /**
   * A jump in phases: the hind legs push off (paws stay on the ground for a
   * moment while the body rises), the body stretches out on the way up, the
   * legs tuck at the top, and on the way down the front paws reach for the
   * ground. Landing dips the body (see updateGround).
   */
  private updateAir(dt: number, s: RigInput) {
    const f = s.facing;
    this.airTime += dt;
    // Pitch the body with the flight path: nose up rising, nose down falling.
    const target = Phaser.Math.Clamp(Math.atan2(-s.vy, Math.abs(s.vx) + 140) * 0.9, -0.55, 0.5);
    this.pitch += (target - this.pitch) * Math.min(1, dt * 10);
    const cy = s.y - STAND_H - 1;
    const sin = Math.sin(this.pitch);
    const k = Math.min(1, dt * 30);
    this.shoulderY += (cy - sin * BODY_HALF - this.shoulderY) * k;
    this.hipY += (cy + sin * BODY_HALF - this.hipY) * k;

    const phase = s.pouncing ? 'pounce' : s.vy < -150 ? 'rise' : s.vy < 110 ? 'tuck' : 'reach';
    this.legs.forEach((l, i) => {
      l.swinging = false;
      l.settle = 0;
      const a = this.attach(l, s);
      // Push-off: hind paws stay planted while the legs can still reach them.
      const pin = this.pushOff[i];
      if (!l.front && pin && this.airTime < 0.1 && s.vy < 0 && Math.hypot(pin.x - a.x, pin.y - a.y) < reachOf(false)) {
        l.paw = { ...pin };
        l.flex = 0;
        return;
      }
      let off: Vec;
      let flex: number;
      switch (phase) {
        case 'pounce':
          off = l.front ? { x: 9, y: 2 } : { x: -9, y: 3 };
          flex = 0;
          break;
        case 'rise':
          // Stretched out: forelegs reaching up and ahead, hind legs trailing straight.
          off = l.front ? { x: 6, y: 4 } : { x: -7, y: 6 };
          flex = l.front ? 0.5 : 0;
          break;
        case 'tuck':
          off = l.front ? { x: 2.5, y: 4.5 } : { x: 1, y: 5 };
          flex = 1;
          break;
        default:
          off = l.front ? { x: 4, y: 9.5 } : { x: 0.5, y: 8.5 };
          flex = 0.15;
      }
      if (!l.near) off = { x: off.x - 1.5, y: off.y - 0.5 };
      const tx = a.x + off.x * f;
      const ty = a.y + off.y;
      const r = Math.min(1, dt * 22);
      l.paw.x += (tx - l.paw.x) * r;
      l.paw.y += (ty - l.paw.y) * r;
      // Keep up with the body at speed.
      l.paw.x += s.vx * dt * (1 - r);
      l.paw.y += s.vy * dt * (1 - r);
      l.flex += (flex - l.flex) * r;
    });
  }

  // --------------------------------------------------------------- climb

  private updateClimb(dt: number, s: RigInput) {
    const c = s.climb!;
    this.pitch = 0;
    const speed = Math.abs(s.vy);
    const moving = speed > 3;
    const gait = GAITS.climb;
    if (moving) this.cycle = (this.cycle + (speed * dt) / gait.stride) % 1;
    if (!this.wasClimbing) {
      for (const l of this.legs) {
        const a = this.attach(l, s);
        l.paw = { x: c.barkX, y: a.y + (l.front ? -2 : 1) };
        l.swinging = false;
        l.settle = 0;
        l.flex = 0;
      }
    }
    const plant = (y: number) => ({ x: c.barkX, y });
    this.legs.forEach((l, i) => {
      l.offset = gait.offsets[i];
      const a = this.attach(l, s);
      const rest = a.y + (l.front ? -3.5 : 0.5);
      if (moving) this.gaitStep(l, a, rest, s.vy, speed, gait, plant, 'y');
      else this.settleStep(l, dt, rest, plant, 'y', 1.5);
    });
  }

  // ---------------------------------------------------------------- tail

  private updateTail(dt: number, s: RigInput) {
    const hip = this.hip(s);
    const sh = this.shoulder(s);
    const ux = (sh.x - hip.x) / (Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1);
    const uy = (sh.y - hip.y) / (Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1);
    const base = { x: hip.x - ux * 2.5, y: hip.y - uy * 2.5 - (s.climb ? 0 : 1) };
    if (!this.tail.length) {
      for (let i = 0; i < TAIL_SEGS; i++) this.tail.push({ x: base.x - ux * i * TAIL_SEG, y: base.y });
      this.tailPrev = this.tail.map((p) => ({ ...p }));
    }
    // The shape the tail "wants": a relaxed curve up when idle, streaming back when running,
    // low when stalking, hanging down while climbing.
    const speed = Math.abs(s.vx);
    let lift: number; // radians above the backwards direction at the base
    let curl: number; // extra bend per segment
    if (s.climb) {
      lift = 0.25;
      curl = 0.1 * Math.sin(this.time * 2);
    } else if (s.crouching) {
      lift = -0.15;
      curl = 0.05;
    } else if (!s.grounded) {
      lift = 0.3;
      curl = -0.05;
    } else if (speed > 105) {
      lift = 0.25;
      curl = 0.02;
    } else {
      lift = 0.9 + Math.sin(this.time * 1.3) * 0.12;
      curl = -0.22 + Math.sin(this.time * 1.7) * 0.06;
    }
    const back = Math.atan2(-uy, -ux);
    // Positive lift raises the tail (on a trunk: swings it out from the bark).
    const f = s.climb ? s.climb.side : s.facing;
    const pts: Vec[] = [base];
    let ang = back + lift * f;
    for (let i = 1; i < TAIL_SEGS; i++) {
      ang += curl * f;
      pts.push({ x: pts[i - 1].x + Math.cos(ang) * TAIL_SEG, y: pts[i - 1].y + Math.sin(ang) * TAIL_SEG });
    }
    // Verlet: each segment chases its target with lag, keeping its length.
    this.tail[0] = base;
    for (let i = 1; i < TAIL_SEGS; i++) {
      const p = this.tail[i];
      const prev = this.tailPrev[i];
      const vx = (p.x - prev.x) * 0.82;
      const vy = (p.y - prev.y) * 0.82;
      this.tailPrev[i] = { ...p };
      const stiff = Math.min(1, dt * (26 - i * 2.6));
      p.x += vx + (pts[i].x - p.x) * stiff;
      p.y += vy + (pts[i].y - p.y) * stiff + 12 * dt * dt;
      const a = this.tail[i - 1];
      const dx = p.x - a.x;
      const dy = p.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      p.x = a.x + (dx / d) * TAIL_SEG;
      p.y = a.y + (dy / d) * TAIL_SEG;
    }
  }

  // ---------------------------------------------------------------- draw

  private draw(s: RigInput) {
    const g = this.canvas.context;
    g.clearRect(0, 0, CANVAS, CANVAS);
    const ox = ORIGIN.x - Math.round(s.x);
    const oy = ORIGIN.y - Math.round(s.y);
    const P = (p: Vec): Vec => ({ x: p.x + ox, y: p.y + oy });
    const pal = this.pal;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    const sh = P(this.shoulder(s));
    const hip = P(this.hip(s));
    const ux = (sh.x - hip.x) / (Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1);
    const uy = (sh.y - hip.y) / (Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1);
    // "Up" for the body: away from the ground, or away from the bark.
    const f = s.climb ? s.climb.side : s.facing;
    let nx = uy * f;
    let ny = -ux * f;
    if (s.climb) {
      nx = -s.climb.side;
      ny = 0;
    }

    // Tail.
    const tail = this.tail.map(P);
    this.stroke(g, tail, pal.dark, 2.8);
    this.stroke(g, tail.slice(0, -1), pal.base, 1.6);

    // Far legs, behind the body.
    for (const l of this.legs) if (!l.near) this.drawLeg(g, l, s, P, pal.dark, pal.dark);

    // Body: a lean torso, deeper at the chest, with a tucked belly and a rounded haunch.
    const cx = (sh.x + hip.x) / 2;
    const cy = (sh.y + hip.y) / 2;
    const ang = Math.atan2(uy, ux);
    const thick = s.crouching ? 2.4 : 2.7;
    g.fillStyle = pal.base;
    g.beginPath();
    g.ellipse(cx + nx * 0.2, cy + ny * 0.2, BODY_HALF + 2.6, thick, ang, 0, Math.PI * 2);
    g.fill();
    // Chest (deeper) and haunch.
    g.beginPath();
    g.ellipse(sh.x - nx * 0.4, sh.y - ny * 0.4, 3.0, 3.1, ang, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(hip.x + nx * 0.1, hip.y + ny * 0.1, 3.0, 2.9, ang, 0, Math.PI * 2);
    g.fill();
    // Light bib on the chest.
    g.fillStyle = pal.light;
    g.beginPath();
    g.ellipse(sh.x + ux * 1.6 - nx * 1.6, sh.y + uy * 1.6 - ny * 1.6, 1.7, 1.6, ang, 0, Math.PI * 2);
    g.fill();
    // Tabby stripes across the back.
    g.strokeStyle = pal.stripe;
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const t = -0.55 + i * 0.5;
      const bx = cx + ux * t * BODY_HALF + nx * 2.5;
      const by = cy + uy * t * BODY_HALF + ny * 2.5;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx - nx * 1.8 + ux * 0.6, by - ny * 1.8 + uy * 0.6);
      g.stroke();
    }

    // Near legs.
    for (const l of this.legs) if (l.near) this.drawLeg(g, l, s, P, pal.base, pal.light);

    // Head: look direction and the head's own "up".
    const stalk = s.crouching;
    let lx: number;
    let ly: number;
    if (s.climb) {
      lx = s.climb.side * 0.45;
      ly = -0.9;
    } else {
      // Level gaze; dips a little when stalking, follows the body's pitch in the air.
      lx = f * Math.cos(this.pitch * 0.6);
      ly = -Math.sin(this.pitch * 0.6) + (stalk ? 0.15 : 0);
    }
    const ll = Math.hypot(lx, ly);
    lx /= ll;
    ly /= ll;
    const hu = { x: f * ly, y: -f * lx }; // head up
    const neckUp = s.climb ? -0.3 : stalk ? 0.8 : 3.4;
    const neckFwd = s.climb ? 3.6 : stalk ? 4.2 : 2.6;
    const hx = sh.x + ux * neckFwd + nx * neckUp;
    const hy = sh.y + uy * neckFwd + ny * neckUp;
    // Neck.
    this.stroke(g, [{ x: sh.x + nx * 0.8, y: sh.y + ny * 0.8 }, { x: hx - lx * 0.8, y: hy - ly * 0.8 }], pal.base, 3.1);
    const at = (fw: number, up: number) => ({ x: hx + lx * fw + hu.x * up, y: hy + ly * fw + hu.y * up });
    // Ears: far ear (darker) behind, near ear in front; tall triangles at the back of the skull.
    const ear = (fw: number, color: string, tall: number) => {
      const b1 = at(fw - 1.1, 1.6);
      const b2 = at(fw + 1.1, 1.9);
      const tip = at(fw + 0.2, 1.9 + tall);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(b1.x, b1.y);
      g.lineTo(tip.x, tip.y);
      g.lineTo(b2.x, b2.y);
      g.closePath();
      g.fill();
    };
    ear(-1.5, pal.dark, stalk ? 2.6 : 3.6);
    // Skull and muzzle.
    const hang = Math.atan2(ly, lx);
    g.fillStyle = pal.base;
    g.beginPath();
    g.ellipse(hx, hy, 3.0, 2.6, hang, 0, Math.PI * 2);
    g.fill();
    const m = at(2.3, -0.7);
    g.beginPath();
    g.ellipse(m.x, m.y, 1.8, 1.4, hang, 0, Math.PI * 2);
    g.fill();
    ear(0.1, pal.base, stalk ? 2.6 : 3.6);
    // Chin and cheek in the light colour.
    const chin = at(2.0, -1.4);
    g.fillStyle = pal.light;
    g.beginPath();
    g.ellipse(chin.x, chin.y, 1.4, 0.8, hang, 0, Math.PI * 2);
    g.fill();
    pixelize(this.canvas.canvas, { alphaCut: 120, outline: OUTLINE, keep: this.keep });
    // Tiny face details go on after pixelizing so they stay exact single pixels.
    // Nose tip, eye.
    const nose = at(3.9, -0.4);
    g.fillStyle = pal.nose;
    g.fillRect(Math.round(nose.x - 0.5), Math.round(nose.y - 0.5), 1, 1);
    this.blink = (this.blink + 1) % 400;
    const eye = at(1.3, 0.5);
    const ex = Math.round(eye.x - 0.5);
    const ey = Math.round(eye.y - 0.5);
    if (this.blink < 392) {
      g.fillStyle = pal.eye;
      g.fillRect(ex, ey, 1, 1);
      g.fillStyle = '#10140c';
      g.fillRect(ex + (lx >= 0 ? 1 : -1), ey, 1, 1);
    } else {
      g.fillStyle = pal.dark;
      g.fillRect(Math.min(ex, ex + (lx >= 0 ? 1 : -1)), ey, 2, 1);
    }

    this.canvas.refresh();
  }

  private drawLeg(
    g: CanvasRenderingContext2D,
    l: Leg,
    s: RigInput,
    P: (p: Vec) => Vec,
    color: string,
    paw: string,
  ) {
    const a = P(this.attach(l, s));
    const end = clampReach(a, P(l.paw), reachOf(l.front) - 0.05);
    const [l1, l2, l3] = l.front ? FRONT : HIND;
    // The last bone (forepaw / hind foot) is placed first, from the paw up to the wrist or hock,
    // then the upper two bones are solved with IK to reach that joint.
    let v: Vec;
    let bend: number;
    if (s.climb) {
      const side = s.climb.side;
      v = l.front ? { x: -side * 1.2, y: 1.1 } : { x: -side * 1.6, y: 2.8 };
      // On bark: elbows tuck down, hind knees point up like a frog's.
      bend = l.front ? side : -side;
    } else {
      const f = s.facing;
      // Stance -> folded. Front: wrist above and just behind the paw, folding forward so the paw
      // curls back under. Hind: hock up behind the paw, folding further back.
      const st = l.front ? { x: -0.35, y: -1 } : { x: -0.32, y: -1 };
      const fl = l.front ? { x: 0.85, y: -0.55 } : { x: -0.85, y: -0.55 };
      const t = l.flex;
      v = { x: (st.x + (fl.x - st.x) * t) * f, y: st.y + (fl.y - st.y) * t };
      // Front elbows point back, hind knees (stifles) point forward.
      bend = l.front ? -f : f;
    }
    const vl = Math.hypot(v.x, v.y) || 1;
    let joint = { x: end.x + (v.x / vl) * l3, y: end.y + (v.y / vl) * l3 };
    joint = clampReach(a, joint, l1 + l2 - 0.05);
    const knee = solveIK(a, joint, l1, l2, bend, !!s.climb);
    const [w1, w2, w3] = l.front ? [2.6, 1.8, 1.6] : [3.3, 1.9, 1.6];
    // Near legs get a darker edge so they read against the body.
    if (l.near) {
      this.stroke(g, [knee, joint, end], this.pal.stripe, w2 + 1);
      this.stroke(g, [a, knee], this.pal.stripe, w1 + 0.8);
    }
    this.stroke(g, [a, knee], color, w1);
    this.stroke(g, [knee, joint], color, w2);
    this.stroke(g, [joint, end], color, w3);
    g.fillStyle = paw;
    const pf = s.climb ? 0 : s.facing * 0.6;
    g.fillRect(Math.round(end.x + pf) - 1, Math.round(end.y) - 1, 2, 1);
  }

  private stroke(g: CanvasRenderingContext2D, pts: Vec[], color: string, width: number) {
    if (pts.length < 2) return;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
  }

  destroy() {
    const key = this.canvas.key;
    this.image.destroy();
    this.image.scene?.textures.remove(key);
    this.canvas.destroy();
  }
}

/** Two-bone IK: the joint between a root and an end point, bent towards one side. */
function solveIK(a: Vec, p: Vec, l1: number, l2: number, bend: number, vertical: boolean): Vec {
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const cos = Phaser.Math.Clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * Math.max(d, 0.01)), -1, 1);
  const off = Math.acos(cos);
  // Hanging legs: bend > 0 puts the joint towards +x. Sideways (climbing) legs: bend is the rotation sign.
  const sign = vertical ? bend : -bend;
  const ang = base + off * sign;
  return { x: a.x + Math.cos(ang) * l1, y: a.y + Math.sin(ang) * l1 };
}

function clampReach(a: Vec, p: Vec, reach: number): Vec {
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d <= reach) return p;
  return { x: a.x + (dx / d) * reach, y: a.y + (dy / d) * reach };
}
