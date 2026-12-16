// Living scenery: weather, sky details and wildlife moving through a painted
// scene. Everything here is small, cheap and procedural, and picks what to
// show from the season, time of day and the scene's anchor points.
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { rng } from '../art/rng';
import { BUTTERFLY_NAMES, LEAF_COLORS } from './critters';
import type { Anchors } from './scenes';
import type { SceneryState } from './types';

const TITLE_DEPTHS = { stars: 1, clouds: 5, farFlyers: 15, midFlyers: 25, onMain: 33, weatherBack: 35, weatherFront: 45 };
// In gameplay the backdrop sits at negative depths, terrain at 5 and the cat at 10.
const GAME_DEPTHS = { stars: -98, clouds: -96, farFlyers: -88, midFlyers: -80, onMain: 8, weatherBack: 20, weatherFront: 22 };
let D = TITLE_DEPTHS;

type Sprite = Phaser.GameObjects.Sprite;
type Image = Phaser.GameObjects.Image;

interface Particle {
  obj: Sprite | Image;
  vx: number;
  vy: number;
  sway: number;
  phase: number;
}

interface Wanderer {
  obj: Sprite;
  tx: number;
  ty: number;
  speed: number;
  rest: number;
  glow?: Image;
  pulse?: number;
}

export interface AmbienceOptions {
  /** Title scenes get a few extra flourishes (a cat, more creatures). */
  rich?: boolean;
  /** Screen-space only (gameplay): no anchors-based creatures. */
  screenSpace?: boolean;
}

export class SceneAmbience {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private particles: Particle[] = [];
  private fireflies: Wanderer[] = [];
  private butterflies: Wanderer[] = [];
  private dragonflies: Wanderer[] = [];
  private flyers: { obj: Sprite; vx: number; vy: number; bob: number }[] = [];
  private clouds: { obj: Image; vx: number }[] = [];
  private ripples: { gfx: Phaser.GameObjects.Graphics; x: number; y: number; t: number; life: number }[] = [];
  private flow: { obj: Image; t: number; speed: number; off: number }[] = [];
  private frogs: { obj: Sprite; pad: number; next: number; hop?: { from: { x: number; y: number }; to: number; t: number } }[] = [];
  private perched: { obj: Sprite; next: number; frame: number }[] = [];
  private rabbit?: { obj: Sprite; dir: 1 | -1; y: number; next: number; hopT: number; pause: number; nibble: number };
  private timers: Phaser.Time.TimerEvent[] = [];
  private r = rng(Date.now() & 0xffff);
  private time = 0;
  private screenSpace: boolean;

  constructor(private scene: Phaser.Scene, private state: SceneryState, private anchors: Anchors, opts: AmbienceOptions = {}) {
    this.screenSpace = !!opts.screenSpace;
    D = this.screenSpace ? GAME_DEPTHS : TITLE_DEPTHS;
    const { season, time } = state;
    const day = time === 'day';
    const night = !day;

    if (night) this.makeStars();
    if (day) this.makeClouds(season === 'winter' ? 4 : 3);

    // Weather.
    if (season === 'winter') {
      this.makeSnow(70, D.weatherBack, 0);
      this.makeSnow(40, D.weatherFront, 1);
      if (this.r() < 0.5) this.makeSnow(10, D.weatherFront, 2);
    } else if (season === 'autumn') {
      this.makeLeaves(26);
    } else if (season === 'spring') {
      this.makePetals(day ? 22 : 10);
    } else if (day) {
      this.makeMotes(26);
    }
    if (night && season !== 'winter') this.makeFireflies(season === 'summer' ? 22 : season === 'spring' ? 14 : 7);

    if (opts.screenSpace) {
      this.every(day ? [9, 18] : [12, 24], () => (day ? this.flock(season === 'winter' ? 2 : 3 + Math.floor(this.r() * 3)) : season !== 'winter' && this.bat()));
      return;
    }

    // Sky life.
    if (day) {
      this.every([5, 12], () => this.flock(season === 'winter' ? 2 + Math.floor(this.r() * 2) : 3 + Math.floor(this.r() * 4)));
      this.flock(3);
    } else {
      if (season !== 'winter') this.every([7, 15], () => this.bat());
      this.every([12, 30], () => this.shootingStar());
    }

    // Wildlife from anchors.
    const perches = anchors.perches.filter((p) => p.y < anchors.groundY(p.x) - 12 && p.x > 8 && p.x < GAME_WIDTH - 8 && p.y > 20);
    if (day && perches.length) this.makePerchedBirds(perches, season === 'winter' ? 'robin' : 'songbird', Math.min(3, perches.length));
    if (night && perches.length) this.makeOwl(perches);
    if (day && (season === 'spring' || season === 'summer') && anchors.flowers.length) this.makeButterflies(season === 'summer' ? 5 : 4);
    if (day && season === 'summer' && anchors.water.length) this.makeDragonflies(2);
    if (anchors.pads.length && season !== 'winter') this.makeFrogs(season === 'autumn' ? 1 : 3);
    if (anchors.water.length) {
      this.every([0.5, 1.4], () => this.ripple());
      if (day) this.makeSparkles(12);
      if (day && (season === 'summer' || season === 'spring') && anchors.pads.length) this.every([8, 16], () => this.fishJump());
    }
    if (anchors.stream.length) this.makeStreamFlow(season === 'winter' ? 8 : 22);
    if (day && season === 'winter') this.makeGroundGlints(14);
    if (day && !anchors.noRabbit) this.rabbitLater(4 + this.r() * 6);
    if (opts.rich) this.makeCat();
  }

  // ------------------------------------------------------------ helpers

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    // In gameplay the ambience is a screen overlay that doesn't scroll with the world.
    if (this.screenSpace) (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0);
    this.objs.push(o);
    return o;
  }

  private every(range: [number, number], fn: () => void) {
    const schedule = () => {
      const t = this.scene.time.delayedCall((range[0] + this.r() * (range[1] - range[0])) * 1000, () => {
        fn();
        schedule();
      });
      this.timers.push(t);
    };
    schedule();
  }

  private nightTint(o: Sprite | Image) {
    if (this.state.time === 'night') o.setTint(0x8f9cc8);
    return o;
  }

  // --------------------------------------------------------------- sky

  private makeStars() {
    for (let i = 0; i < 26; i++) {
      const s = this.add(this.scene.add.image(this.r() * GAME_WIDTH, this.r() * 180, 'crit-star', this.r() < 0.3 ? 1 : 0).setDepth(D.stars));
      this.scene.tweens.add({ targets: s, alpha: { from: 1, to: 0.15 }, duration: 600 + this.r() * 1800, yoyo: true, repeat: -1, delay: this.r() * 2000 });
    }
  }

  private shootingStar() {
    const g = this.add(this.scene.add.graphics().setDepth(D.stars + 1));
    const x0 = 60 + this.r() * 500;
    const y0 = 10 + this.r() * 60;
    let t = 0;
    const ev = this.scene.time.addEvent({
      delay: 16,
      repeat: 40,
      callback: () => {
        t++;
        g.clear();
        const hx = x0 + t * 5;
        const hy = y0 + t * 2;
        for (let k = 0; k < 10; k++) {
          g.fillStyle(0xffffff, Math.max(0, 1 - k / 10) * Math.max(0, 1 - t / 40));
          g.fillRect(Math.round(hx - k * 2.5), Math.round(hy - k), 1, 1);
        }
        if (t >= 40) g.destroy();
      },
    });
    this.timers.push(ev);
  }

  private makeClouds(n: number) {
    for (let i = 0; i < n; i++) {
      const obj = this.add(
        this.scene.add
          .image(this.r() * GAME_WIDTH, 20 + this.r() * 90, `crit-cloud-${i % 3}`)
          .setDepth(D.clouds)
          .setAlpha(this.state.season === 'winter' ? 0.85 : 0.95),
      );
      this.clouds.push({ obj, vx: 2 + this.r() * 4 });
    }
  }

  private flock(n: number) {
    const dir = this.r() < 0.5 ? 1 : -1;
    const y = 30 + this.r() * 110;
    const near = this.r() < 0.4;
    for (let i = 0; i < n; i++) {
      const obj = this.add(
        this.scene.add
          .sprite(dir > 0 ? -10 - i * 9 : GAME_WIDTH + 10 + i * 9, y + Math.abs(i - n / 2) * 4 + (this.r() - 0.5) * 4, 'crit-flyer')
          .setDepth(near ? D.midFlyers : D.farFlyers)
          .setFlipX(dir < 0)
          .play({ key: 'flyer-flap', startFrame: Math.floor(this.r() * 2) }),
      );
      obj.anims.timeScale = 0.8 + this.r() * 0.5;
      if (!near) obj.setAlpha(0.7);
      this.flyers.push({ obj, vx: dir * (near ? 55 : 32) * (0.9 + this.r() * 0.2), vy: (this.r() - 0.5) * 4, bob: this.r() * 6 });
    }
  }

  private bat() {
    const dir = this.r() < 0.5 ? 1 : -1;
    const obj = this.add(
      this.scene.add.sprite(dir > 0 ? -8 : GAME_WIDTH + 8, 60 + this.r() * 140, 'crit-bat').setDepth(D.midFlyers).play('bat-flap'),
    );
    this.flyers.push({ obj, vx: dir * (70 + this.r() * 30), vy: 0, bob: this.r() * 6 + 100 });
  }

  // ----------------------------------------------------------- weather

  private particle(obj: Sprite | Image, vx: number, vy: number, sway: number) {
    this.particles.push({ obj, vx, vy, sway, phase: this.r() * 10 });
  }

  private makeSnow(n: number, depth: number, size: number) {
    for (let i = 0; i < n; i++) {
      const obj = this.add(this.scene.add.image(this.r() * GAME_WIDTH, this.r() * GAME_HEIGHT, 'crit-snow', size).setDepth(depth));
      if (this.state.time === 'night') obj.setTint(0xc8d4ff);
      const speed = [12, 22, 34][size];
      this.particle(obj, -3 - this.r() * 4, speed * (0.7 + this.r() * 0.6), 6 + this.r() * 8);
    }
  }

  private makeLeaves(n: number) {
    for (let i = 0; i < n; i++) {
      const c = Math.floor(this.r() * LEAF_COLORS.length);
      const front = this.r() < 0.35;
      const obj = this.add(
        this.scene.add
          .sprite(this.r() * GAME_WIDTH, this.r() * GAME_HEIGHT, `crit-leaf-${c}`)
          .setDepth(front ? D.weatherFront : D.weatherBack)
          .play({ key: `leaf-${c}`, startFrame: Math.floor(this.r() * 4) }),
      );
      obj.anims.timeScale = 0.5 + this.r();
      this.nightTint(obj);
      this.particle(obj, 6 + this.r() * 10, 14 + this.r() * 12, 14 + this.r() * 16);
    }
  }

  private makePetals(n: number) {
    for (let i = 0; i < n; i++) {
      const obj = this.add(this.scene.add.image(this.r() * GAME_WIDTH, this.r() * GAME_HEIGHT, 'crit-petal', this.r() < 0.5 ? 0 : 1).setDepth(D.weatherBack));
      this.nightTint(obj);
      this.particle(obj, 8 + this.r() * 8, 8 + this.r() * 8, 10 + this.r() * 10);
    }
  }

  private makeMotes(n: number) {
    for (let i = 0; i < n; i++) {
      const obj = this.add(this.scene.add.image(this.r() * GAME_WIDTH, 120 + this.r() * 220, 'crit-mote').setDepth(D.weatherBack));
      this.scene.tweens.add({ targets: obj, alpha: { from: 1, to: 0.2 }, duration: 900 + this.r() * 1500, yoyo: true, repeat: -1 });
      this.particle(obj, 2 + this.r() * 4, -3 - this.r() * 4, 6);
    }
  }

  private makeFireflies(n: number) {
    for (let i = 0; i < n; i++) {
      const x = this.r() * GAME_WIDTH;
      const y = 170 + this.r() * 170;
      const glow = this.add(this.scene.add.image(x, y, 'crit-firefly-glow').setDepth(D.weatherBack).setBlendMode(Phaser.BlendModes.ADD));
      const obj = this.add(this.scene.add.sprite(x, y, 'crit-firefly').setDepth(D.weatherBack + 1));
      this.fireflies.push({ obj, glow, tx: x, ty: y, speed: 6 + this.r() * 8, rest: 0, pulse: this.r() * 10 });
    }
  }

  // ------------------------------------------------------------ wildlife

  private makePerchedBirds(perches: { x: number; y: number }[], kind: 'songbird' | 'robin', n: number) {
    const picks = [...perches].sort(() => this.r() - 0.5).slice(0, n);
    for (const p of picks) {
      const obj = this.add(this.scene.add.sprite(p.x, p.y, `crit-${kind}`, 0).setOrigin(0.5, 1).setDepth(D.onMain).setFlipX(this.r() < 0.5));
      this.perched.push({ obj, next: 1 + this.r() * 3, frame: 0 });
    }
  }

  private makeOwl(perches: { x: number; y: number }[]) {
    const p = perches[Math.floor(this.r() * perches.length)];
    const obj = this.add(this.scene.add.sprite(p.x, p.y, 'crit-owl', 0).setOrigin(0.5, 1).setDepth(D.onMain));
    this.timers.push(
      this.scene.time.addEvent({
        delay: 2600,
        loop: true,
        callback: () => {
          obj.setFrame(1);
          this.scene.time.delayedCall(160, () => obj.active && obj.setFrame(0));
          if (this.r() < 0.25) obj.setFlipX(!obj.flipX);
        },
      }),
    );
  }

  private makeButterflies(n: number) {
    const f = this.anchors.flowers;
    for (let i = 0; i < n; i++) {
      const p = f[Math.floor(this.r() * f.length)];
      const name = BUTTERFLY_NAMES[Math.floor(this.r() * BUTTERFLY_NAMES.length)];
      const obj = this.add(this.scene.add.sprite(p.x, p.y - 20, `crit-butterfly-${name}`).setDepth(D.weatherBack).play(`butterfly-${name}`));
      this.butterflies.push({ obj, tx: p.x, ty: p.y, speed: 18 + this.r() * 10, rest: 0 });
    }
  }

  private makeDragonflies(n: number) {
    const w = this.anchors.water;
    for (let i = 0; i < n; i++) {
      const p = w[Math.floor(this.r() * w.length)];
      const obj = this.add(this.scene.add.sprite(p.x, p.y - 14, 'crit-dragonfly').setDepth(D.weatherBack).play('dragonfly-buzz'));
      this.dragonflies.push({ obj, tx: p.x, ty: p.y - 14, speed: 90, rest: 0.5 });
    }
  }

  private makeFrogs(n: number) {
    const pads = [...this.anchors.pads.keys()].sort(() => this.r() - 0.5).slice(0, n);
    for (const pad of pads) {
      const p = this.anchors.pads[pad];
      const obj = this.add(this.scene.add.sprite(p.x, p.y, 'crit-frog', 0).setOrigin(0.5, 1).setDepth(D.onMain).setFlipX(this.r() < 0.5));
      this.nightTint(obj);
      this.frogs.push({ obj, pad, next: 2 + this.r() * 6 });
    }
  }

  private ripple(at?: { x: number; y: number }, big = false) {
    const w = this.anchors.water;
    const p = at ?? w[Math.floor(this.r() * w.length)];
    if (this.ripples.length > 8) return;
    const gfx = this.add(this.scene.add.graphics().setDepth(D.onMain - 1));
    this.ripples.push({ gfx, x: p.x, y: p.y, t: 0, life: big ? 1.6 : 1.1 });
  }

  private fishJump() {
    const w = this.anchors.water;
    const p = w[Math.floor(this.r() * w.length)];
    const dir = this.r() < 0.5 ? 1 : -1;
    const fish = this.add(this.scene.add.sprite(p.x, p.y, 'crit-fish').setDepth(D.onMain).setFlipX(dir < 0));
    this.nightTint(fish);
    this.ripple(p, true);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 700,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        fish.setPosition(Math.round(p.x + dir * t * 18), Math.round(p.y - Math.sin(t * Math.PI) * 16));
        fish.setAngle(dir * (t - 0.5) * 120);
      },
      onComplete: () => {
        this.ripple({ x: p.x + dir * 18, y: p.y }, true);
        fish.destroy();
      },
    });
  }

  private makeSparkles(n: number) {
    for (let i = 0; i < n; i++) {
      const p = this.anchors.water[Math.floor(this.r() * this.anchors.water.length)];
      const s = this.add(this.scene.add.image(p.x, p.y, 'crit-sparkle', this.r() < 0.3 ? 1 : 0).setDepth(D.onMain - 1).setAlpha(0));
      this.scene.tweens.add({
        targets: s,
        alpha: { from: 0, to: 1 },
        duration: 300 + this.r() * 400,
        yoyo: true,
        repeat: -1,
        repeatDelay: 600 + this.r() * 2500,
        delay: this.r() * 3000,
        onRepeat: () => {
          const q = this.anchors.water[Math.floor(this.r() * this.anchors.water.length)];
          s.setPosition(q.x, q.y);
        },
      });
    }
  }

  private makeStreamFlow(n: number) {
    for (let i = 0; i < n; i++) {
      const obj = this.add(this.scene.add.image(0, 0, 'crit-sparkle', 0).setDepth(D.onMain - 1).setAlpha(0.8));
      if (this.state.time === 'night') obj.setTint(0x9fb4e8);
      this.flow.push({ obj, t: this.r(), speed: 0.08 + this.r() * 0.06, off: (this.r() - 0.5) * 0.6 });
    }
  }

  private makeGroundGlints(n: number) {
    for (let i = 0; i < n; i++) {
      const x = this.r() * GAME_WIDTH;
      const y = this.anchors.groundY(x) + 4 + this.r() * (GAME_HEIGHT - this.anchors.groundY(x) - 8);
      const s = this.add(this.scene.add.image(x, y, 'crit-sparkle', 0).setDepth(D.onMain - 2).setAlpha(0));
      this.scene.tweens.add({ targets: s, alpha: 1, duration: 200, yoyo: true, repeat: -1, repeatDelay: 1500 + this.r() * 4000, delay: this.r() * 4000 });
    }
  }

  private rabbitLater(sec: number) {
    this.timers.push(this.scene.time.delayedCall(sec * 1000, () => this.spawnRabbit()));
  }

  private spawnRabbit() {
    if (this.rabbit) return;
    const dir: 1 | -1 = this.r() < 0.5 ? 1 : -1;
    const x = dir > 0 ? -10 : GAME_WIDTH + 10;
    const gy = this.anchors.groundY(x);
    const y = Math.min(GAME_HEIGHT - 8, gy + 18 + this.r() * 40);
    const obj = this.add(this.scene.add.sprite(x, y, 'crit-rabbit', 0).setOrigin(0.5, 1).setDepth(D.onMain + 1).setFlipX(dir < 0));
    if (this.state.season === 'winter') obj.setTint(0xf0f0f0);
    this.nightTint(obj);
    this.rabbit = { obj, dir, y, next: 0, hopT: 0, pause: 0, nibble: 0 };
  }

  private makeCat() {
    const s = this.anchors.catSpot;
    const key = (this.scene.registry.get('titleCat') as string | undefined) ?? 'cat-player';
    const cat = this.add(this.scene.add.sprite(s.x, s.y + 4, key, 'sit0').setOrigin(21 / 44, 26 / 31).setDepth(D.onMain + 2));
    cat.setFlipX(s.facing < 0);
    this.nightTint(cat);
    cat.play(`${key}-sit`);
  }

  // -------------------------------------------------------------- update

  update(dt: number) {
    this.time += dt;
    const W = GAME_WIDTH;
    const H = GAME_HEIGHT;

    for (const c of this.clouds) {
      c.obj.x += c.vx * dt;
      if (c.obj.x - c.obj.width / 2 > W) c.obj.x = -c.obj.width / 2;
    }

    for (const p of this.particles) {
      const o = p.obj;
      o.x += (p.vx + Math.sin(this.time * 1.3 + p.phase) * p.sway) * dt;
      o.y += p.vy * dt;
      if (o.y > H + 4) {
        o.y = -4;
        o.x = this.r() * W;
      }
      if (o.y < -6) o.y = H + 4;
      if (o.x > W + 6) o.x = -6;
      if (o.x < -6) o.x = W + 6;
    }

    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.obj.x += f.vx * dt;
      f.obj.y += (f.vy + Math.sin(this.time * 3 + f.bob) * (f.bob > 50 ? 30 : 4)) * dt;
      if (f.obj.x < -40 || f.obj.x > W + 40) {
        f.obj.destroy();
        this.flyers.splice(i, 1);
      }
    }

    for (const f of this.fireflies) {
      this.wander(f, dt, () => ({ x: f.obj.x + (this.r() - 0.5) * 60, y: Phaser.Math.Clamp(f.obj.y + (this.r() - 0.5) * 40, 150, H - 10) }));
      f.pulse! += dt;
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(f.pulse! * 2.2));
      f.obj.setAlpha(a);
      f.glow!.setPosition(f.obj.x, f.obj.y).setAlpha(a * 0.9);
    }

    for (const b of this.butterflies) {
      this.wander(b, dt, () => {
        const p = this.anchors.flowers[Math.floor(this.r() * this.anchors.flowers.length)];
        return { x: p.x, y: p.y };
      }, 1.5 + this.r() * 3, true);
    }

    for (const d of this.dragonflies) {
      this.wander(d, dt, () => {
        const p = this.anchors.water[Math.floor(this.r() * this.anchors.water.length)];
        return { x: p.x, y: p.y - 8 - this.r() * 14 };
      }, 0.6 + this.r() * 1.4);
    }

    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => {
      const k = r.t / r.life;
      r.gfx.clear();
      if (k >= 1) {
        r.gfx.destroy();
        return false;
      }
      const col = this.state.time === 'night' ? 0x8fa6d8 : 0xdff3fb;
      r.gfx.lineStyle(1, col, 1 - k);
      r.gfx.strokeEllipse(r.x, r.y, 4 + k * 22, 2 + k * 8);
      return true;
    });

    const s = this.anchors.stream;
    for (const f of this.flow) {
      f.t += f.speed * dt;
      if (f.t >= 1) f.t -= 1;
      const pos = f.t * (s.length - 1);
      const i = Math.min(s.length - 2, Math.floor(pos));
      const k = pos - i;
      const x = s[i].x + (s[i + 1].x - s[i].x) * k;
      const y = s[i].y + (s[i + 1].y - s[i].y) * k;
      const width = 4 + pos * 10;
      f.obj.setPosition(Math.round(x + f.off * width), Math.round(y + f.off * width * 0.3));
    }

    for (const p of this.perched) {
      p.next -= dt;
      if (p.next <= 0) {
        p.frame = p.frame === 0 ? (this.r() < 0.6 ? 1 : 2) : 0;
        p.obj.setFrame(p.frame);
        if (p.frame === 0 && this.r() < 0.3) p.obj.setFlipX(!p.obj.flipX);
        p.next = p.frame === 0 ? 0.8 + this.r() * 3 : 0.25 + this.r() * 0.4;
      }
    }

    this.updateFrogs(dt);
    this.updateRabbit(dt);
  }

  /** Move toward a target, then pick a new one. Butterflies flutter and land. */
  private wander(w: Wanderer, dt: number, pick: () => { x: number; y: number }, restTime = 0, flutter = false) {
    if (w.rest > 0) {
      w.rest -= dt;
      if (flutter) w.obj.anims.pause(w.obj.anims.currentAnim!.frames[1]);
      if (w.rest <= 0) {
        const t = pick();
        w.tx = t.x;
        w.ty = t.y;
        if (flutter) w.obj.anims.resume();
      }
      return;
    }
    const dx = w.tx - w.obj.x;
    const dy = w.ty - w.obj.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      w.rest = restTime;
      if (restTime === 0) {
        const t = pick();
        w.tx = t.x;
        w.ty = t.y;
      }
      return;
    }
    const step = Math.min(d, w.speed * dt);
    const wob = flutter ? Math.sin(this.time * 9 + w.speed) * 18 * dt : 0;
    w.obj.x += (dx / d) * step;
    w.obj.y += (dy / d) * step + wob;
    if (Math.abs(dx) > 1) w.obj.setFlipX(dx < 0);
  }

  private updateFrogs(dt: number) {
    const pads = this.anchors.pads;
    for (const f of this.frogs) {
      if (f.hop) {
        f.hop.t += dt / 0.55;
        const to = pads[f.hop.to];
        const t = Math.min(1, f.hop.t);
        f.obj.setPosition(
          Math.round(f.hop.from.x + (to.x - f.hop.from.x) * t),
          Math.round(f.hop.from.y + (to.y - f.hop.from.y) * t - Math.sin(t * Math.PI) * 14),
        );
        if (t >= 1) {
          f.pad = f.hop.to;
          f.hop = undefined;
          f.obj.setFrame(0);
          this.ripple(to);
        }
        continue;
      }
      f.next -= dt;
      if (f.next <= 0) {
        const r = this.r();
        if (r < 0.4) {
          // Croak.
          f.obj.setFrame(1);
          this.scene.time.delayedCall(300, () => f.obj.active && !f.hop && f.obj.setFrame(0));
          this.scene.time.delayedCall(500, () => f.obj.active && !f.hop && f.obj.setFrame(1));
          this.scene.time.delayedCall(800, () => f.obj.active && !f.hop && f.obj.setFrame(0));
          f.next = 2 + this.r() * 4;
        } else {
          const taken = new Set(this.frogs.map((o) => o.pad));
          const free = pads.map((_, i) => i).filter((i) => !taken.has(i));
          if (free.length) {
            const to = free[Math.floor(this.r() * free.length)];
            f.hop = { from: { x: f.obj.x, y: f.obj.y }, to, t: 0 };
            f.obj.setFrame(2).setFlipX(pads[to].x < f.obj.x);
            this.ripple({ x: f.obj.x, y: f.obj.y + 1 });
          }
          f.next = 4 + this.r() * 6;
        }
      }
    }
  }

  private updateRabbit(dt: number) {
    const rb = this.rabbit;
    if (!rb) return;
    if (rb.pause > 0) {
      rb.pause -= dt;
      rb.nibble += dt;
      rb.obj.setFrame(Math.floor(rb.nibble * 4) % 2 === 0 ? 2 : 0);
      if (rb.pause <= 0) rb.obj.setFrame(0);
      return;
    }
    rb.hopT += dt / 0.32;
    const t = rb.hopT % 1;
    rb.obj.x += rb.dir * 42 * dt;
    rb.obj.y = Math.round(rb.y - Math.sin(t * Math.PI) * 5);
    rb.obj.setFrame(t < 0.5 ? 1 : 0);
    if (rb.hopT > 1 && t < 0.06 && this.r() < 0.06) rb.pause = 1.5 + this.r() * 3;
    if (rb.obj.x < -20 || rb.obj.x > GAME_WIDTH + 20) {
      rb.obj.destroy();
      this.rabbit = undefined;
      this.rabbitLater(14 + this.r() * 20);
    }
  }

  destroy() {
    this.timers.forEach((t) => t.remove(false));
    this.objs.forEach((o) => o.active && o.destroy());
    this.objs = [];
  }
}
