// Tiny pixel sprites for the wildlife and weather, drawn from ASCII maps.
// Each map character is a colour; '.' is transparent.
import Phaser from 'phaser';
import { makeCanvas, pixelize, sheet, spriteFromMap } from '../art/pixel';

type Frames = string[][];

const C = {
  k: '#2a2a33', // dark silhouette
  b: '#6b4f3a', // bird brown
  c: '#e9d2a6', // bird chest
  r: '#d0603d', // robin breast
  o: '#e8a33a', // beak / orange
  l: '#4a3a2e', // legs
  e: '#151515', // eye
  g: '#5e9a3a', // frog green
  G: '#8cc35a', // frog light
  W: '#f2e9c8', // frog throat
  h: '#9a7a5c', // rabbit
  H: '#c7a888', // rabbit light
  w: '#ffffff',
  B: '#3b2f2a', // bat
  u: '#7a6250', // owl
  U: '#b49a7c', // owl light
  y: '#f2d35b', // owl eyes
  d: '#3f8fd0', // dragonfly body
  D: '#cfe9f5', // dragonfly wing
};

const MAPS: Record<string, Frames> = {
  flyer: [
    ['k.....k', '.k...k.', '..kkk..', '...k...'],
    ['.......', '..kkk..', '.k.k.k.', 'k.....k'],
  ],
  songbird: [
    ['...bb..', '..bbbeo', '.bbccb.', 'bbbccc.', '...l.l.'],
    ['.......', '...bb..', '..bbbbe', '.bbcccbo', 'b..l.l.'],
    ['...bb..', '..bbbeo', 'bbbccb.', '.bbccc.', '...l.l.'],
  ],
  robin: [
    ['...bb..', '..bbbeo', '.bbrrb.', 'bbbrrc.', '...l.l.'],
    ['.......', '...bb..', '..bbbbe', '.bbrrcbo', 'b..l.l.'],
    ['...bb..', '..bbbeo', 'bbbrrb.', '.bbrrc.', '...l.l.'],
  ],
  frog: [
    ['..e.e..', '.ggggg.', 'gGGGGGg', 'g.ggg.g', 'gg...gg'],
    ['..e.e..', '.ggggg.', 'gGGWGGg', 'g.gWg.g', 'gg...gg'],
    ['...e.e..', '..ggggg.', '.gGGGGGg', 'gg.....g', 'g.......'],
  ],
  rabbit: [
    ['....HH..', '....hh..', '...hhhh.', '..hhhheh', 'hhhhhh..', 'Hhhhhh..', '.h...hh.'],
    ['...HH...', '...hh...', '..hhhh..', '.hhhhhe.', 'hhhhhhh.', 'Hhhhhh..', 'h.....h.'],
    ['........', '....HH..', '....hh..', '...hhhh.', '..hhhheh', 'Hhhhhhh.', '.hh.hh..'],
  ],
  bat: [
    ['B.....B', 'BB.B.BB', '..BBB..'],
    ['...B...', '.BBBBB.', 'B.BBB.B'],
  ],
  owl: [
    ['.u...u.', '.uuuuu.', 'uyeueyu', 'uuuouuu', 'uUUUUUu', 'uUUUUUu', '.uUUUu.', '..l.l..'],
    ['.u...u.', '.uuuuu.', 'uuuuuuu', 'uuuouuu', 'uUUUUUu', 'uUUUUUu', '.uUUUu.', '..l.l..'],
  ],
  dragonfly: [
    ['..D.D...', 'dddddddd', '..D.D...'],
    ['.D...D..', 'dddddddd', '.D...D..'],
  ],
  fish: [['..oo..', '.oooo.', 'o.oooo']],
};

const BUTTERFLY_COLORS: Record<string, string> = {
  yellow: '#f2d35b',
  white: '#f4f1e8',
  orange: '#ec8a3a',
  blue: '#7fb2ec',
  pink: '#f0a2c0',
};

export const LEAF_COLORS = ['#e8a33a', '#d0603d', '#b9442c', '#f2d35b'];

function addSheet(scene: Phaser.Scene, key: string, frames: HTMLCanvasElement[]) {
  if (scene.textures.exists(key)) return;
  const { canvas, fw, fh } = sheet(frames);
  const tex = scene.textures.addCanvas(key, canvas)!;
  frames.forEach((_, i) => tex.add(i, 0, i * fw, 0, fw, fh));
}

function glow(size: number, color: string) {
  const { c, g } = makeCanvas(size, size);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // Quantize alpha into a few steps so the glow looks pixelly.
  const img = g.getImageData(0, 0, size, size);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.round(img.data[i] / 64) * 64;
  g.putImageData(img, 0, 0);
  return c;
}

function cloud(seed: number, w: number) {
  const { c, g } = makeCanvas(w, w * 0.4);
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const h = w * 0.4;
  g.fillStyle = '#e6eef4';
  g.beginPath();
  g.ellipse(w / 2, h * 0.75, w * 0.48, h * 0.24, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#e6eef4';
    g.beginPath();
    g.arc(w * (0.2 + r() * 0.6), h * (0.45 + r() * 0.2), h * (0.18 + r() * 0.16), 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(w * (0.25 + r() * 0.4), h * (0.4 + r() * 0.15), h * (0.1 + r() * 0.1), 0, Math.PI * 2);
    g.fill();
  }
  return pixelize(c, { keep: ['#ffffff', '#e6eef4'] });
}

/** Create every critter/weather texture. Safe to call repeatedly. */
export function createCritterTextures(scene: Phaser.Scene) {
  for (const [key, frames] of Object.entries(MAPS)) addSheet(scene, `crit-${key}`, frames.map((f) => spriteFromMap(f, C)));
  for (const [name, col] of Object.entries(BUTTERFLY_COLORS)) {
    const frames = [
      ['XX.XX', 'XXkXX', '.XkX.', 'X.k.X'],
      ['..X..', '.XkX.', '..k..', '..k..'],
    ];
    addSheet(scene, `crit-butterfly-${name}`, frames.map((f) => spriteFromMap(f, { ...C, X: col })));
  }
  LEAF_COLORS.forEach((col, i) => {
    const frames = [
      ['.L.', 'LLL', '.L.'],
      ['L..', '.L.', '..L'],
      ['LL.', '.LL', '...'],
      ['..L', '.L.', 'L..'],
    ];
    addSheet(scene, `crit-leaf-${i}`, frames.map((f) => spriteFromMap(f, { L: col })));
  });
  addSheet(scene, 'crit-petal', [spriteFromMap(['PP'], { P: '#f6c3d3' }), spriteFromMap(['P', 'P'], { P: '#f6c3d3' })]);
  addSheet(scene, 'crit-snow', [spriteFromMap(['w'], C), spriteFromMap(['ww', 'ww'], C), spriteFromMap(['.w.', 'www', '.w.'], C)]);
  addSheet(scene, 'crit-star', [spriteFromMap(['w'], C), spriteFromMap(['.w.', 'www', '.w.'], C)]);
  addSheet(scene, 'crit-sparkle', [spriteFromMap(['w'], C), spriteFromMap(['.w.', 'www', '.w.'], C)]);
  addSheet(scene, 'crit-mote', [spriteFromMap(['m'], { m: '#fff6c8' })]);
  if (!scene.textures.exists('crit-firefly-glow')) scene.textures.addCanvas('crit-firefly-glow', glow(9, 'rgba(230,255,140,0.9)'));
  if (!scene.textures.exists('crit-firefly')) scene.textures.addCanvas('crit-firefly', spriteFromMap(['f'], { f: '#f6ff9a' }));
  for (let i = 0; i < 3; i++) if (!scene.textures.exists(`crit-cloud-${i}`)) scene.textures.addCanvas(`crit-cloud-${i}`, cloud(17 + i * 31, 60 + i * 22));

  const anim = (key: string, tex: string, frames: number[], rate: number, repeat = -1) => {
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames: frames.map((f) => ({ key: tex, frame: f })), frameRate: rate, repeat });
  };
  anim('flyer-flap', 'crit-flyer', [0, 1], 6);
  anim('bat-flap', 'crit-bat', [0, 1], 10);
  anim('dragonfly-buzz', 'crit-dragonfly', [0, 1], 20);
  for (const name of Object.keys(BUTTERFLY_COLORS)) anim(`butterfly-${name}`, `crit-butterfly-${name}`, [0, 1], 8);
  for (let i = 0; i < LEAF_COLORS.length; i++) anim(`leaf-${i}`, `crit-leaf-${i}`, [0, 1, 2, 3], 5);
}

export const BUTTERFLY_NAMES = Object.keys(BUTTERFLY_COLORS);
