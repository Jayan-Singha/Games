// Generated forest art: parallax backgrounds, props and small effects.
// Everything is drawn with the canvas API at boot, so the game ships with no
// image files and the style can be tweaked from code.
import Phaser from 'phaser';
import { GAME_HEIGHT, TILE } from '../config';
import type { PropKind } from '../world/LevelData';
import { rng } from './rng';

export const PARALLAX_WIDTH = 1024;

export interface ParallaxLayerDef {
  key: string;
  /** How fast it scrolls compared with the world (0 = fixed, 1 = with the ground). */
  factor: number;
  /** Screen y of the texture's top when the camera is at its reference height. */
  y: number;
}

export const FOREST_LAYERS: ParallaxLayerDef[] = [
  { key: 'bg-hills', factor: 0.08, y: 120 },
  { key: 'bg-far-trees', factor: 0.2, y: 150 },
  { key: 'bg-mid-trees', factor: 0.4, y: 70 - 320 },
  { key: 'bg-near-trees', factor: 0.65, y: -320 },
];

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

/** Draw a shape at x and its wrapped copies so the texture tiles seamlessly. */
function wrapped(w: number, x: number, draw: (x: number) => void) {
  draw(x);
  if (x < 200) draw(x + w);
  if (x > w - 200) draw(x - w);
}

function sky() {
  const { c, g } = canvas(4, GAME_HEIGHT);
  const grad = g.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  grad.addColorStop(0, '#6fa7ad');
  grad.addColorStop(0.45, '#b6d3b0');
  grad.addColorStop(0.75, '#e6e2b8');
  grad.addColorStop(1, '#d9cf9c');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, GAME_HEIGHT);
  return c;
}

function lightShafts() {
  const W = PARALLAX_WIDTH;
  const { c, g } = canvas(W, GAME_HEIGHT);
  const r = rng(7);
  for (let i = 0; i < 6; i++) {
    const x = r() * W;
    const w = 40 + r() * 90;
    wrapped(W, x, (x) => {
      const grad = g.createLinearGradient(0, 0, 0, GAME_HEIGHT);
      grad.addColorStop(0, 'rgba(255,248,210,0.22)');
      grad.addColorStop(1, 'rgba(255,248,210,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + w, 0);
      g.lineTo(x + w + 260, GAME_HEIGHT);
      g.lineTo(x + 200, GAME_HEIGHT);
      g.closePath();
      g.fill();
    });
  }
  return c;
}

function hills() {
  const W = PARALLAX_WIDTH;
  const H = 700;
  const { c, g } = canvas(W, H);
  g.fillStyle = '#9fbb9c';
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const t = (x / W) * Math.PI * 2;
    g.lineTo(x, 230 - Math.sin(t) * 50 - Math.sin(t * 3 + 1) * 22 - Math.sin(t * 5 + 2) * 10);
  }
  g.lineTo(W, H);
  g.fill();
  return c;
}

function treeLine(seed: number, color: string, count: number, minH: number, maxH: number, base: number, H: number) {
  const W = PARALLAX_WIDTH;
  const { c, g } = canvas(W, H);
  const r = rng(seed);
  g.fillStyle = color;
  g.fillRect(0, base, W, H - base);
  for (let i = 0; i < count; i++) {
    const x = (i / count) * W + r() * (W / count) * 0.8;
    const h = minH + r() * (maxH - minH);
    const pointy = r() < 0.45;
    const w = (pointy ? 0.32 : 0.5) * h;
    const blobs = Array.from({ length: 5 }, () => [(r() - 0.5) * w * 0.7, (r() - 0.5) * h * 0.35, w * (0.28 + r() * 0.12)]);
    wrapped(W, x, (x) => {
      g.fillStyle = color;
      if (pointy) {
        // Layered pine.
        for (let k = 0; k < 4; k++) {
          const ty = base - h + k * h * 0.2;
          const tw = w * (0.4 + k * 0.22);
          g.beginPath();
          g.moveTo(x, ty);
          g.lineTo(x + tw / 2, ty + h * 0.35);
          g.lineTo(x - tw / 2, ty + h * 0.35);
          g.fill();
        }
        g.fillRect(x - 3, base - h * 0.25, 6, h * 0.25);
      } else {
        // Round broadleaf.
        g.fillRect(x - 4, base - h * 0.45, 8, h * 0.45);
        for (const [dx, dy, rad] of blobs) {
          g.beginPath();
          g.arc(x + dx, base - h * 0.65 + dy, rad, 0, Math.PI * 2);
          g.fill();
        }
      }
    });
  }
  return c;
}

function trunkLayer(seed: number, trunk: string, leaf: string, count: number, H: number, ground: number) {
  const W = PARALLAX_WIDTH;
  // Extra solid canopy above the visible part, so looking up never shows a hard edge.
  const PAD = 320;
  const { c, g } = canvas(W, H + PAD);
  g.fillStyle = leaf;
  g.fillRect(0, 0, W, PAD + 20);
  g.translate(0, PAD);
  const r = rng(seed);
  // Canopy band across the top.
  g.fillStyle = leaf;
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const rad = 50 + r() * 70;
    const cy = r() * 70 - 10;
    wrapped(W, x, (x) => {
      g.beginPath();
      g.arc(x, cy, rad, 0, Math.PI * 2);
      g.fill();
    });
  }
  for (let i = 0; i < count; i++) {
    const x = (i / count) * W + r() * (W / count) * 0.7;
    const w = 18 + r() * 26;
    const branch = [120 + r() * 160, r() < 0.5 ? -1 : 1, 40 + r() * 40, 30 + r() * 30];
    wrapped(W, x, (x) => {
      g.fillStyle = trunk;
      g.beginPath();
      g.moveTo(x - w / 2, 0);
      g.lineTo(x + w / 2, 0);
      g.lineTo(x + w / 2 + 8, ground);
      g.lineTo(x - w / 2 - 8, ground);
      g.fill();
      // A side branch.
      const [by, dir, len, rise] = branch;
      g.lineWidth = 6;
      g.strokeStyle = trunk;
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x + dir * len, by - rise);
      g.stroke();
    });
  }
  g.fillStyle = trunk;
  g.fillRect(0, ground, W, H - ground);
  // Undergrowth bumps along the ground line.
  g.fillStyle = leaf;
  for (let x = 0; x < W; x += 22) {
    g.beginPath();
    g.arc(x, ground + 4, 18 + ((x * 7) % 13), Math.PI, 0);
    g.fill();
  }
  return c;
}

function mote() {
  const { c, g } = canvas(8, 8);
  const grad = g.createRadialGradient(4, 4, 0, 4, 4, 4);
  grad.addColorStop(0, 'rgba(255,250,210,1)');
  grad.addColorStop(1, 'rgba(255,250,210,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 8);
  return c;
}

// ------------------------------------------------------------------ props

interface PropDef {
  w: number;
  h: number;
  /** Origin within the texture (0..1). */
  ox: number;
  oy: number;
  /** Draw in front of the cat? */
  front?: boolean;
  /** Draw behind the terrain? */
  back?: boolean;
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}

function blade(g: CanvasRenderingContext2D, x: number, y: number, len: number, lean: number, width: number) {
  g.beginPath();
  g.moveTo(x - width / 2, y);
  g.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean, y - len);
  g.quadraticCurveTo(x + lean * 0.5, y - len * 0.5, x + width / 2, y);
  g.fill();
}

export const PROPS: Record<PropKind, PropDef> = {
  tree: {
    w: 300, h: 640, ox: 0.5, oy: 1, back: true,
    draw(g, w, h) {
      const r = rng(11);
      g.fillStyle = '#4a3624';
      g.beginPath();
      g.moveTo(w / 2 - 26, 0);
      g.lineTo(w / 2 + 26, 0);
      g.lineTo(w / 2 + 34, h - 30);
      g.quadraticCurveTo(w / 2 + 70, h, w / 2 + 80, h);
      g.lineTo(w / 2 - 80, h);
      g.quadraticCurveTo(w / 2 - 70, h, w / 2 - 34, h - 30);
      g.fill();
      g.strokeStyle = '#3a2a1b';
      g.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const x = w / 2 - 20 + r() * 40;
        const y = 120 + r() * (h - 180);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 6, y + 30 + r() * 40);
        g.stroke();
      }
      g.fillStyle = 'rgba(70,104,62,0.95)';
      for (let i = 0; i < 18; i++) {
        g.beginPath();
        g.arc(w / 2 + (r() - 0.5) * w * 0.9, 40 + r() * 120, 40 + r() * 40, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
  fern: {
    w: 90, h: 60, ox: 0.5, oy: 1, front: true,
    draw(g, w, h) {
      g.fillStyle = '#3f6e32';
      for (let i = -4; i <= 4; i++) blade(g, w / 2 + i * 3, h, h * (0.7 + 0.3 * Math.cos(i / 3)), i * 9, 7);
      g.fillStyle = '#5c8f42';
      for (let i = -3; i <= 3; i += 2) blade(g, w / 2 + i * 3, h, h * 0.6, i * 7, 5);
    },
  },
  reeds: {
    w: 60, h: 110, ox: 0.5, oy: 1, front: true,
    draw(g, w, h) {
      const r = rng(5);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i % 2 ? '#6f8f4a' : '#58763c';
        blade(g, w / 2 + (r() - 0.5) * 26, h, h * (0.55 + r() * 0.45), (r() - 0.5) * 24, 4);
      }
      g.fillStyle = '#6b4a2e';
      for (let i = 0; i < 3; i++) {
        const x = w / 2 + (i - 1) * 9;
        g.fillRect(x - 2.5, h * 0.12 + i * 8, 5, 20);
      }
    },
  },
  bush: {
    w: 120, h: 70, ox: 0.5, oy: 0.95,
    draw(g, w, h) {
      const r = rng(3);
      for (const [col, n] of [['#3d6431', 9], ['#55813f', 6]] as const) {
        g.fillStyle = col;
        for (let i = 0; i < n; i++) {
          g.beginPath();
          g.arc(18 + r() * (w - 36), h * 0.45 + r() * h * 0.35, 18 + r() * 12, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.fillStyle = '#b8434f';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc(20 + r() * (w - 40), h * 0.35 + r() * h * 0.4, 3, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
  rock: {
    w: 70, h: 40, ox: 0.5, oy: 0.92,
    draw(g, w, h) {
      g.fillStyle = '#7d7f78';
      g.beginPath();
      g.moveTo(4, h);
      g.quadraticCurveTo(8, 8, w * 0.45, 4);
      g.quadraticCurveTo(w - 4, 6, w - 2, h);
      g.fill();
      g.fillStyle = '#9a9c93';
      g.beginPath();
      g.ellipse(w * 0.4, h * 0.35, w * 0.2, h * 0.14, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5d8a45';
      g.beginPath();
      g.ellipse(w * 0.55, 8, w * 0.22, 5, 0, 0, Math.PI * 2);
      g.fill();
    },
  },
  boulder: {
    w: TILE * 2 + 6, h: TILE + 10, ox: 0.5, oy: 10 / (TILE + 10),
    draw(g, w, h) {
      g.fillStyle = '#6f716b';
      g.beginPath();
      g.roundRect(0, 6, w, h - 6, [16, 18, 4, 4]);
      g.fill();
      g.fillStyle = '#8e9088';
      g.beginPath();
      g.ellipse(w * 0.35, 18, w * 0.22, 7, -0.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5d8a45';
      g.beginPath();
      g.ellipse(w * 0.6, 8, w * 0.28, 6, 0, 0, Math.PI * 2);
      g.fill();
    },
  },
  log: {
    w: TILE * 6, h: TILE * 2 + 2, ox: 0.5, oy: 2 / (TILE * 2 + 2),
    draw(g, w, h) {
      g.fillStyle = '#5b3f27';
      g.beginPath();
      g.roundRect(0, 2, w, h - 2, 18);
      g.fill();
      g.strokeStyle = '#47301d';
      g.lineWidth = 3;
      for (let y = 14; y < h - 6; y += 10) {
        g.beginPath();
        g.moveTo(14, y);
        g.lineTo(w - 30, y + 2);
        g.stroke();
      }
      // Cut end.
      g.fillStyle = '#a47a4e';
      g.beginPath();
      g.ellipse(w - 16, h / 2 + 1, 14, h / 2 - 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#7d5835';
      g.lineWidth = 2;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.ellipse(w - 16, h / 2 + 1, k * 3.5, k * 7, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#5d8a45';
      g.beginPath();
      g.ellipse(w * 0.35, 4, w * 0.25, 6, 0, 0, Math.PI * 2);
      g.fill();
    },
  },
  stump: {
    w: 80, h: 56, ox: 0.5, oy: 0.96,
    draw(g, w, h) {
      g.fillStyle = '#5b3f27';
      g.beginPath();
      g.moveTo(10, h);
      g.lineTo(18, 10);
      g.lineTo(w - 18, 10);
      g.lineTo(w - 10, h);
      g.fill();
      g.fillStyle = '#a47a4e';
      g.beginPath();
      g.ellipse(w / 2, 11, w / 2 - 18, 7, 0, 0, Math.PI * 2);
      g.fill();
    },
  },
  mushroom: {
    w: 40, h: 30, ox: 0.5, oy: 1,
    draw(g, w, h) {
      for (const [x, s] of [[12, 0.8], [26, 1.1]] as const) {
        g.fillStyle = '#e8dcc0';
        g.fillRect(x - 2.5 * s, h - 16 * s, 5 * s, 16 * s);
        g.fillStyle = '#c2553c';
        g.beginPath();
        g.ellipse(x, h - 16 * s, 9 * s, 6 * s, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = '#f3e7cf';
        g.fillRect(x - 3 * s, h - 19 * s, 2, 2);
      }
    },
  },
  flower: {
    w: 40, h: 34, ox: 0.5, oy: 1,
    draw(g, w, h) {
      const r = rng(9);
      for (let i = 0; i < 4; i++) {
        const x = 6 + r() * (w - 12);
        const top = 8 + r() * 12;
        g.strokeStyle = '#4c7a37';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x, top);
        g.stroke();
        g.fillStyle = i % 2 ? '#e9d36a' : '#e7e1f0';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          g.beginPath();
          g.arc(x + Math.cos(a) * 3, top + Math.sin(a) * 3, 2.4, 0, Math.PI * 2);
          g.fill();
        }
      }
    },
  },
};

export function propTextureKey(kind: PropKind) {
  return `prop-${kind}`;
}

/** Create every forest texture. Safe to call more than once. */
export function createForestTextures(scene: Phaser.Scene) {
  const add = (key: string, c: HTMLCanvasElement) => {
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, c);
  };
  add('bg-sky', sky());
  add('bg-light', lightShafts());
  add('bg-hills', hills());
  add('bg-far-trees', treeLine(21, '#7fa184', 22, 120, 230, 330, 700));
  add('bg-mid-trees', trunkLayer(33, '#557458', '#5f8160', 9, 760, 560));
  add('bg-near-trees', trunkLayer(44, '#33483a', '#3d5a40', 5, 900, 760));
  add('mote', mote());
  for (const [kind, def] of Object.entries(PROPS) as [PropKind, PropDef][]) {
    const { c, g } = canvas(def.w, def.h);
    def.draw(g, def.w, def.h);
    add(propTextureKey(kind), c);
  }
}
