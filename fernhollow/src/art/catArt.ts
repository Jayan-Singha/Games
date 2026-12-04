// Procedurally drawn cat sprite sheet. No image files needed, and any coat
// colours can be generated, so clanmates and rivals can reuse it later.
import Phaser from 'phaser';
import { makeCanvas, pixelize } from './pixel';
import { rigColours, type CatLook } from '../data/catLook';

export interface CatPalette {
  base: string;
  dark: string;
  light: string;
  stripe: string;
  eye: string;
  nose: string;
}

export const PLAYER_PALETTE: CatPalette = {
  base: '#7b766f',
  dark: '#4d4945',
  light: '#cfc5b4',
  stripe: '#5a5550',
  eye: '#a6d36a',
  nose: '#d39a90',
};

/** The cat is drawn at half its vector size, then pixelized with a 1px outline. */
const ART_SCALE = 0.5;
export const CAT_FRAME = { w: 44, h: 31, originX: 21 / 44, originY: 26 / 31 };
const OUTLINE = '#221d19';
const FEET_Y = 50;
const CX = 40;

interface Pose {
  /** Leg angles in radians (0 = straight down, + = forward). */
  frontNear: number; frontFar: number; backNear: number; backFar: number;
  legLen: number;
  /** Body lift above standing height (negative = lower). */
  lift: number;
  stretch: number;
  /** Body pitch in radians (+ = nose up). */
  pitch: number;
  tail: number;
  headDrop: number;
  earsBack?: boolean;
}

const STAND: Pose = {
  frontNear: 0, frontFar: 0.05, backNear: 0, backFar: -0.05,
  legLen: 14, lift: 0, stretch: 1, pitch: 0, tail: 0.9, headDrop: 0,
};

function runPose(i: number, n: number, sprint: boolean): Pose {
  const p = (i / n) * Math.PI * 2;
  const amp = sprint ? 1.05 : 0.8;
  return {
    frontNear: Math.sin(p) * amp,
    frontFar: Math.sin(p + 0.7) * amp,
    backNear: Math.sin(p + Math.PI) * amp,
    backFar: Math.sin(p + Math.PI + 0.7) * amp,
    legLen: 14,
    lift: Math.abs(Math.cos(p)) * 2.5 - 1,
    stretch: 1 + (sprint ? 0.1 : 0.05) * Math.sin(p * 2 + 1),
    pitch: Math.sin(p) * 0.05,
    tail: sprint ? 0.15 : 0.45 + Math.sin(p) * 0.1,
    headDrop: sprint ? 2 : 0,
    earsBack: sprint,
  };
}

function stalkPose(i: number, n: number): Pose {
  const p = (i / n) * Math.PI * 2;
  return {
    frontNear: Math.sin(p) * 0.55, frontFar: Math.sin(p + 0.9) * 0.55,
    backNear: Math.sin(p + Math.PI) * 0.55, backFar: Math.sin(p + Math.PI + 0.9) * 0.55,
    legLen: 8, lift: 0, stretch: 1.08, pitch: -0.04, tail: -0.05, headDrop: 5, earsBack: true,
  };
}

const POSES: Record<string, Pose> = {
  idle0: STAND,
  idle1: { ...STAND, lift: -0.8, tail: 1.0 },
  jump: { ...STAND, frontNear: 1.1, frontFar: 0.9, backNear: -1.0, backFar: -0.8, pitch: 0.22, stretch: 1.08, tail: 0.1, lift: 2 },
  apex: { ...STAND, frontNear: 0.6, frontFar: 0.4, backNear: -0.4, backFar: -0.2, pitch: 0.04, tail: 0.4, lift: 2 },
  fall: { ...STAND, frontNear: 0.4, frontFar: 0.2, backNear: 0.3, backFar: 0.1, pitch: -0.18, tail: 1.2, lift: 1 },
  pounce: { ...STAND, frontNear: 1.45, frontFar: 1.3, backNear: -1.4, backFar: -1.25, pitch: 0.1, stretch: 1.22, tail: -0.1, legLen: 15, earsBack: true },
  crouch: { ...STAND, legLen: 8, stretch: 1.06, tail: -0.05, headDrop: 5, earsBack: true },
  skid: { ...STAND, frontNear: 0.8, frontFar: 0.65, backNear: 0.5, backFar: 0.35, pitch: 0.12, tail: 1.1 },
};
for (let i = 0; i < 6; i++) POSES[`run${i}`] = runPose(i, 6, false);
for (let i = 0; i < 6; i++) POSES[`sprint${i}`] = runPose(i, 6, true);
for (let i = 0; i < 4; i++) POSES[`stalk${i}`] = stalkPose(i, 4);

export const CAT_FRAMES = Object.keys(POSES);

function drawLeg(g: CanvasRenderingContext2D, x: number, y: number, a: number, len: number, color: string, paw: string) {
  // Two segments with a soft knee so legs read as legs, not sticks.
  const kneeBend = Math.abs(a) * 0.35 + (len < 12 ? 0.5 : 0.1);
  const kx = x + Math.sin(a) * len * 0.55;
  const ky = y + Math.cos(a) * len * 0.55;
  const fx = kx + Math.sin(a - kneeBend * Math.sign(a || 1)) * len * 0.5;
  const fy = Math.min(ky + Math.cos(a - kneeBend) * len * 0.5, y + len + 1);
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(kx, ky);
  g.lineTo(fx, fy);
  g.stroke();
  g.fillStyle = paw;
  g.beginPath();
  g.ellipse(fx + 1.5, fy, 3.6, 2.4, 0, 0, Math.PI * 2);
  g.fill();
}

function drawCat(g: CanvasRenderingContext2D, ox: number, pose: Pose, pal: CatPalette) {
  g.save();
  g.translate(ox, 0);

  const cy = FEET_Y - 3 - pose.legLen - pose.lift;
  const rx = 19 * pose.stretch;
  const shoulder = { x: CX + rx * 0.6, y: cy + 3 };
  const hip = { x: CX - rx * 0.6, y: cy + 3 };

  // Body pitch: rotate everything around the body centre.
  g.translate(CX, cy);
  g.rotate(-pose.pitch);
  g.translate(-CX, -cy);

  // Tail (behind everything).
  const tx = CX - rx + 2;
  const ty = cy - 2;
  const ta = pose.tail;
  g.strokeStyle = pal.dark;
  g.lineWidth = 5.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(tx, ty);
  g.quadraticCurveTo(tx - 14, ty - ta * 6, tx - 18 - Math.cos(ta) * 4, ty - Math.sin(ta) * 18);
  g.stroke();
  g.strokeStyle = pal.base;
  g.lineWidth = 3.5;
  g.stroke();

  // Far legs (darker, behind body).
  drawLeg(g, shoulder.x - 3, shoulder.y, pose.frontFar, pose.legLen, pal.dark, pal.dark);
  drawLeg(g, hip.x + 3, hip.y, pose.backFar, pose.legLen, pal.dark, pal.dark);

  // Body.
  g.fillStyle = pal.base;
  g.beginPath();
  g.ellipse(CX, cy, rx, 9.5, 0, 0, Math.PI * 2);
  g.fill();
  // Haunch.
  g.beginPath();
  g.ellipse(hip.x + 2, cy + 1, 9, 9, 0, 0, Math.PI * 2);
  g.fill();
  // Chest.
  g.fillStyle = pal.light;
  g.beginPath();
  g.ellipse(shoulder.x + 4, cy + 3, 7, 6, 0.3, 0, Math.PI * 2);
  g.fill();
  // Stripes.
  g.strokeStyle = pal.stripe;
  g.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const sx = CX - rx * 0.55 + i * rx * 0.33;
    g.beginPath();
    g.moveTo(sx, cy - 9);
    g.quadraticCurveTo(sx + 3, cy - 4, sx + 1, cy);
    g.stroke();
  }

  // Near legs.
  drawLeg(g, shoulder.x, shoulder.y, pose.frontNear, pose.legLen, pal.base, pal.light);
  drawLeg(g, hip.x, hip.y, pose.backNear, pose.legLen, pal.base, pal.light);

  // Head.
  const hx = CX + rx + 3;
  const hy = cy - 8 + pose.headDrop;
  // Neck.
  g.fillStyle = pal.base;
  g.beginPath();
  g.ellipse((hx + CX + rx * 0.5) / 2, (hy + cy) / 2 + 1, 7, 7, 0, 0, Math.PI * 2);
  g.fill();
  // Ears.
  const earTilt = pose.earsBack ? -3 : 0;
  g.fillStyle = pal.dark;
  for (const [ex, lean] of [[-4, -1], [2, 1]] as const) {
    g.beginPath();
    g.moveTo(hx + ex - 3, hy - 5);
    g.lineTo(hx + ex + lean + earTilt, hy - 14 - (pose.earsBack ? -2 : 0));
    g.lineTo(hx + ex + 4, hy - 5);
    g.closePath();
    g.fill();
  }
  g.fillStyle = pal.base;
  g.beginPath();
  g.ellipse(hx, hy, 8.5, 7.5, 0, 0, Math.PI * 2);
  g.fill();
  // Muzzle.
  g.fillStyle = pal.light;
  g.beginPath();
  g.ellipse(hx + 6, hy + 2.5, 4.6, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = pal.nose;
  g.beginPath();
  g.ellipse(hx + 10, hy + 0.8, 1.6, 1.2, 0, 0, Math.PI * 2);
  g.fill();
  // Eye.
  g.fillStyle = pal.eye;
  g.beginPath();
  g.ellipse(hx + 3.5, hy - 2, 2.2, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#10140c';
  g.fillRect(hx + 3.6, hy - 3.6, 1.2, 3.2);
  // Head stripe.
  g.strokeStyle = pal.stripe;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(hx - 3, hy - 6.5);
  g.lineTo(hx - 1, hy - 3);
  g.stroke();

  g.restore();
}

/** A cat sitting upright, facing right (title screen, camp scenes later). */
function drawSittingCat(g: CanvasRenderingContext2D, pal: CatPalette, tail: number, blink: boolean) {
  const fx = CX;
  const fy = FEET_Y;
  // Tail curling along the ground; tail > 0 lifts the tip.
  g.strokeStyle = pal.dark;
  g.lineCap = 'round';
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(fx - 14, fy - 4);
  g.quadraticCurveTo(fx - 26, fy - 1, fx - 30, fy - 6 - tail * 10);
  g.stroke();
  g.strokeStyle = pal.base;
  g.lineWidth = 3.5;
  g.stroke();
  // Haunch and body.
  g.fillStyle = pal.base;
  g.beginPath();
  g.ellipse(fx - 6, fy - 11, 13, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(fx + 3, fy - 20, 9, 15, 0.15, 0, Math.PI * 2);
  g.fill();
  // Stripes on the haunch.
  g.strokeStyle = pal.stripe;
  g.lineWidth = 2.2;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(fx - 14 + i * 6, fy - 19);
    g.quadraticCurveTo(fx - 11 + i * 6, fy - 14, fx - 13 + i * 6, fy - 9);
    g.stroke();
  }
  // Chest.
  g.fillStyle = pal.light;
  g.beginPath();
  g.ellipse(fx + 8, fy - 20, 5, 10, 0.1, 0, Math.PI * 2);
  g.fill();
  // Front legs and paws.
  g.strokeStyle = pal.base;
  g.lineWidth = 6;
  for (const dx of [2, 9]) {
    g.beginPath();
    g.moveTo(fx + dx, fy - 16);
    g.lineTo(fx + dx, fy - 2);
    g.stroke();
  }
  g.fillStyle = pal.light;
  for (const dx of [3, 10]) {
    g.beginPath();
    g.ellipse(fx + dx, fy - 1, 4, 2.4, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Head.
  const hx = fx + 7;
  const hy = fy - 33;
  g.fillStyle = pal.dark;
  for (const [ex, lean] of [[-5, -1], [3, 1]] as const) {
    g.beginPath();
    g.moveTo(hx + ex - 3, hy - 5);
    g.lineTo(hx + ex + lean, hy - 15);
    g.lineTo(hx + ex + 4, hy - 5);
    g.closePath();
    g.fill();
  }
  g.fillStyle = pal.base;
  g.beginPath();
  g.ellipse(hx, hy, 9, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = pal.light;
  g.beginPath();
  g.ellipse(hx + 6, hy + 3, 4.6, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = pal.nose;
  g.beginPath();
  g.ellipse(hx + 10, hy + 1.5, 1.6, 1.2, 0, 0, Math.PI * 2);
  g.fill();
  if (blink) {
    g.fillStyle = '#10140c';
    g.fillRect(hx + 1.5, hy - 1.5, 5, 1.5);
  } else {
    g.fillStyle = pal.eye;
    g.beginPath();
    g.ellipse(hx + 4, hy - 1.5, 2.4, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#10140c';
    g.fillRect(hx + 4.2, hy - 3.2, 1.4, 3.4);
  }
  g.strokeStyle = pal.stripe;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(hx - 3, hy - 7);
  g.lineTo(hx - 1, hy - 3);
  g.stroke();
}

export const SIT_FRAMES = ['sit0', 'sit1', 'sit2', 'sitBlink'];
const SIT_POSES: Record<string, [number, boolean]> = { sit0: [0, false], sit1: [0.5, false], sit2: [1, false], sitBlink: [0, true] };

/** Builds a sprite sheet texture `key` with one frame per pose name. */
export function createCatTexture(scene: Phaser.Scene, key: string, pal: CatPalette) {
  if (scene.textures.exists(key)) return;
  const all = [...CAT_FRAMES, ...SIT_FRAMES];
  const { c: sheetCanvas, g: sg } = makeCanvas(CAT_FRAME.w * all.length, CAT_FRAME.h);
  all.forEach((name, i) => {
    const { c, g } = makeCanvas(CAT_FRAME.w, CAT_FRAME.h);
    g.translate(1, 1);
    g.scale(ART_SCALE, ART_SCALE);
    if (POSES[name]) drawCat(g, 0, POSES[name], pal);
    else drawSittingCat(g, pal, ...SIT_POSES[name]);
    pixelize(c, { outline: OUTLINE, alphaCut: 120, keep: [pal.eye, pal.nose, pal.light, pal.base, pal.dark, pal.stripe, '#10140c'] });
    sg.drawImage(c, i * CAT_FRAME.w, 0);
  });
  const tex = scene.textures.addCanvas(key, sheetCanvas)!;
  all.forEach((name, i) => tex.add(name, 0, i * CAT_FRAME.w, 0, CAT_FRAME.w, CAT_FRAME.h));
}

/** A sprite-sheet cat in the colours of a customised look (title screen); returns its texture key. */
export function lookCatTexture(scene: Phaser.Scene, look: CatLook) {
  const c = rigColours(look.coat);
  const pal: CatPalette = { base: c.body, dark: c.pointsDark, light: c.light, stripe: c.stripe ?? c.body, eye: c.eye, nose: c.nose };
  const key = `cat-look-${[pal.base, pal.dark, pal.light, pal.stripe, pal.eye].join('').replace(/#/g, '')}`;
  createCatTexture(scene, key, pal);
  createCatAnimations(scene, key);
  return key;
}

/** Registers the animations for a cat texture. */
export function createCatAnimations(scene: Phaser.Scene, key: string) {
  const frames = (prefix: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({ key, frame: `${prefix}${i}` }));
  const add = (name: string, f: { key: string; frame: string }[], frameRate: number, repeat = -1) => {
    const animKey = `${key}-${name}`;
    if (!scene.anims.exists(animKey)) scene.anims.create({ key: animKey, frames: f, frameRate, repeat });
  };
  add('idle', frames('idle', 2), 1.6);
  add('run', frames('run', 6), 14);
  add('sprint', frames('sprint', 6), 18);
  add('stalk', frames('stalk', 4), 6);
  add('sit', [0, 0, 0, 0, 1, 2, 2, 1, 0, 0, 3, 0].map((i) => ({ key, frame: SIT_FRAMES[i] })), 3);
  for (const single of ['jump', 'apex', 'fall', 'pounce', 'crouch', 'skid']) add(single, [{ key, frame: single }], 1, 0);
}
