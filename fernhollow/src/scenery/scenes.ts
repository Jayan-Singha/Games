// The title-screen scene: a cat on a rocky ledge overlooking the whole forest.
// It is painted as five layers (sky, far, mid, main, front) so animated
// wildlife can move between them. The layout uses fixed seeds, so it keeps the
// same shape in every season and time of day; only colours, snow, leaves and
// water change.
import { makeCanvas, mix, pixelize } from '../art/pixel';
import { rng } from '../art/rng';
import { makePalette, type Palette } from './palette';
import * as p from './paint';
import type { Perch } from './paint';
import type { SceneryId, SceneryState } from './types';

export const SCENE_W = 640;
export const SCENE_H = 360;

export type LayerName = 'sky' | 'far' | 'mid' | 'main' | 'front';
export const LAYER_DEPTH: Record<LayerName, number> = { sky: 0, far: 10, mid: 20, main: 30, front: 40 };

export interface Anchors {
  /** Where perched birds (or an owl) can sit. */
  perches: Perch[];
  /** Flower heads for butterflies. */
  flowers: Perch[];
  /** Points on open water for ripples, sparkles, fish. */
  water: Perch[];
  /** Lily pads for frogs. */
  pads: Perch[];
  /** Along a stream, upstream first, for flowing sparkles. */
  stream: Perch[];
  /** Ground line of the main layer. */
  groundY: (x: number) => number;
  /** Where the title-screen cat sits. */
  catSpot: { x: number; y: number; facing: 1 | -1 };
  /** Where the sun or moon is. */
  light: { x: number; y: number };
  /** No open ground for a rabbit to hop across. */
  noRabbit?: boolean;
}

export interface PaintedScene {
  layers: { name: LayerName; canvas: HTMLCanvasElement }[];
  anchors: Anchors;
  palette: Palette;
}

type Draw = (g: CanvasRenderingContext2D) => void;

/** Every colour a palette defines, so small details keep their exact colours. */
function paletteColors(P: Palette) {
  const out: string[] = ['#ffffff', '#f7e27a', '#e8dcc0', '#f3e7cf', '#b48a5a', '#8c6640', '#c0394a', '#d9d6c4', '#e8ecff', '#f4bccd'];
  for (const v of Object.values(P)) {
    if (typeof v === 'string' && v.startsWith('#')) out.push(v);
    else if (Array.isArray(v)) for (const c of v) if (typeof c === 'string') out.push(c);
  }
  return out;
}

let KEEP: string[] = [];

function layer(draw: Draw, haze?: { color: string; alpha: number }) {
  const { c, g } = makeCanvas(SCENE_W, SCENE_H);
  draw(g);
  if (haze) {
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = haze.alpha;
    g.fillStyle = haze.color;
    g.fillRect(0, 0, SCENE_W, SCENE_H);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  return pixelize(c, { keep: haze ? [] : KEEP });
}

function skyLayer(P: Palette, horizon: number, light: { x: number; y: number }) {
  return layer((g) => {
    p.sky(g, SCENE_W, SCENE_H, P.sky, horizon);
    if (P.time === 'night') {
      p.stars(g, SCENE_W, horizon * 0.9, 77, 180);
      p.moon(g, light.x, light.y, 10, P.sun, '#34457c');
    } else {
      p.sun(g, light.x, light.y, 13, P.sun);
    }
  });
}

/** Mist/haze colour used to push mid layers back. */
function hazeOf(P: Palette) {
  return { color: P.sky[3], alpha: P.time === 'night' ? 0.25 : 0.32 };
}

// --------------------------------------------------------------- overlook

/** Top of the ledge the cat sits on (x from 0 to the lip at LEDGE_LIP). */
const LEDGE_LIP = 214;
const LEDGE_TOP: [number, number][] = [[0, 238], [36, 234], [80, 240], [130, 246], [176, 250], [204, 254], [LEDGE_LIP, 262]];

function ledgeY(x: number) {
  if (x >= LEDGE_LIP) return 420; // the drop: nothing to stand on
  for (let i = 1; i < LEDGE_TOP.length; i++) {
    const [x1, y1] = LEDGE_TOP[i - 1];
    const [x2, y2] = LEDGE_TOP[i];
    if (x <= x2) return Math.round(y1 + ((x - x1) / (x2 - x1)) * (y2 - y1));
  }
  return 420;
}

/** One row of forest seen from above: a mix of oaks, pines and birches whose crowns overlap. */
function forestRow(g: CanvasRenderingContext2D, P: Palette, baseY: number, h: number, seed: number, x0: number, x1: number, gap: number, perches?: Perch[]) {
  const r = rng(seed);
  for (let x = x0 + r() * gap; x < x1; x += gap * (0.75 + r() * 0.5)) {
    const by = baseY + (r() - 0.5) * h * 0.12;
    const th = h * (0.8 + r() * 0.4);
    const kind = r();
    const s = seed * 100 + Math.round(x);
    let pts: Perch[];
    if (kind < 0.38) pts = p.pine(g, x, by, th * 1.1, s, P, 4);
    else if (kind < 0.86) pts = p.oak(g, x, by, th, s, P);
    else pts = p.birch(g, x, by, th * 1.05, s, P);
    perches?.push(...pts);
  }
}

function overlook(P: Palette): PaintedScene {
  const light = P.time === 'day' ? { x: 560, y: 70 } : { x: 548, y: 62 };
  const horizon = 206;
  const perches: Perch[] = [];
  const flowerPts: Perch[] = [];
  const floor = P.snowy ? P.snow[2] : P.time === 'night' ? P.leaf[2] : mix(P.leaf[2], P.pine[2], 0.5);
  // The river winds out of the far hills towards the viewer.
  const river: [number, number, number][] = [
    [404, 214, 1.5], [420, 222, 2.5], [396, 232, 3.5], [430, 244, 5], [474, 256, 7], [452, 272, 9],
  ];

  const far = layer((g) => {
    // Faint mountains on the horizon.
    const peaks = [[200, 196], [250, 172], [300, 188], [356, 150], [410, 182], [470, 160], [540, 186], [600, 158], [640, 178]];
    g.fillStyle = mix(P.far[0], P.sky[3], 0.45);
    g.beginPath();
    g.moveTo(200, SCENE_H);
    for (const [x, y] of peaks) g.lineTo(x, y);
    g.lineTo(SCENE_W, SCENE_H);
    g.fill();
    const capCol = P.time === 'night' ? '#4d5b80' : mix('#f2f5f8', P.sky[3], 0.3);
    for (const [x, y] of peaks) {
      const cap = P.snowy ? 18 : 8;
      g.fillStyle = capCol;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cap * 0.7, y + cap);
      g.lineTo(x + cap * 0.2, y + cap * 0.75);
      g.lineTo(x - cap * 0.2, y + cap * 1.05);
      g.lineTo(x - cap * 0.7, y + cap);
      g.fill();
    }
    // Receding bands of forest, each a little nearer and darker.
    p.hills(g, SCENE_W, SCENE_H, 204, 5, 81, P.far[0], 2);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 204, 5, 81, x, 2), 82, P.far[0], 8, 0.5, 120);
    p.hills(g, SCENE_W, SCENE_H, 218, 6, 83, P.far[1], 1.5);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 218, 6, 83, x, 1.5), 84, P.far[1], 12, 0.5, 90);
    p.hills(g, SCENE_W, SCENE_H, 236, 7, 85, P.far[2], 1.2);
    // The river, catching the sky.
    const [wl, wm] = P.water;
    for (let i = 0; i < river.length - 1; i++) {
      const [x1, y1, w1] = river[i];
      const [x2, y2, w2] = river[i + 1];
      for (let t = 0; t < 1; t += 0.08) {
        const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t, w = w1 + (w2 - w1) * t;
        p.ellipse(g, x, y, w + 1, w * 0.45 + 1, mix(wm, P.sky[3], 0.35));
        p.ellipse(g, x, y - 0.5, w * 0.6, w * 0.25, mix(wl, P.sky[3], 0.3));
      }
    }
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 236, 7, 85, x, 1.2), 86, P.far[2], 16, 0.5, 70);
  });
  const mid = layer((g) => {
    // The canopy of the valley, seen from above, over a shadowy (or snowy) forest floor.
    p.hills(g, SCENE_W, SCENE_H, 256, 3, 90, floor, 1.5);
    forestRow(g, P, 258, 26, 91, 150, SCENE_W + 20, 16);
    forestRow(g, P, 274, 34, 92, 160, SCENE_W + 20, 20);
    forestRow(g, P, 292, 42, 87, 170, SCENE_W + 20, 24);
  }, hazeOf(P));
  const main = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 312, 4, 89, floor, 1.2);
    forestRow(g, P, 326, 56, 93, 196, SCENE_W + 30, 28, perches);
    forestRow(g, P, 352, 72, 88, 206, SCENE_W + 30, 34, perches);
    forestRow(g, P, 392, 92, 94, 216, SCENE_W + 30, 44, perches);
    // Rocky ledge on the left, with an overhanging lip.
    g.fillStyle = P.rock[1];
    g.beginPath();
    g.moveTo(0, SCENE_H);
    for (const [x, y] of LEDGE_TOP) g.lineTo(x, y);
    g.lineTo(212, 276);
    g.lineTo(200, 290);
    g.lineTo(204, 310);
    g.lineTo(192, 330);
    g.lineTo(196, SCENE_H);
    g.fill();
    rockTexture(g, P, 0, 232, 216, 128, 95);
    // Grass (or snow) along the top, spilling over the edge.
    const top = P.snowy ? P.snow : P.grass;
    g.fillStyle = top[1];
    g.beginPath();
    g.moveTo(LEDGE_TOP[0][0], LEDGE_TOP[0][1] - 1);
    for (const [x, y] of LEDGE_TOP) g.lineTo(x, y - 1);
    for (let i = LEDGE_TOP.length - 1; i >= 0; i--) {
      const [x, y] = LEDGE_TOP[i];
      g.lineTo(x, y + 5 - (i === LEDGE_TOP.length - 1 ? 4 : 0));
    }
    g.fill();
    const r = rng(96);
    for (let x = 0; x < LEDGE_LIP - 6; x += 2) {
      const y = ledgeY(x);
      p.px(g, x, y - 2, top[0], 2, 1);
      if (r() < 0.35) p.px(g, x, y + 4 + Math.floor(r() * 3), top[2], 1, 1 + Math.floor(r() * 3));
    }
    // Ivy trailing over the cliff face (bare stems in winter).
    for (const [x, len] of [[188, 26], [196, 40], [204, 18], [174, 14], [210, 30]] as const) {
      const y = ledgeY(x) + 3;
      let vx = x;
      for (let k = 0; k < len; k += 2) {
        vx += Math.sin((k + x) * 0.4) * 0.6;
        p.px(g, vx, y + k, P.bare ? P.trunk[1] : P.leaf[2], 1, 2);
        if (!P.bare && k % 6 === 0) p.px(g, vx + (k % 12 ? 1 : -2), y + k, P.leaf[1], 2, 2);
      }
    }
    p.rock(g, 64, ledgeY(64) + 3, 22, 10, P);
    p.rock(g, 78, ledgeY(78) + 4, 12, 6, P);
    // A big old pine on the ledge frames the view.
    perches.push(...p.pine(g, 34, ledgeY(34) + 3, 240, 97, P, 7));
    p.bush(g, 110, ledgeY(110) + 2, 26, 98, P);
    if (!P.snowy) p.mushrooms(g, 150, ledgeY(150) + 2, P);
    flowerPts.push(...p.flowers(g, 92, ledgeY(92) + 7, 7, 99, P, 50));
  });
  const front = layer((g) => {
    p.fern(g, 16, 364, 34, P);
    p.fern(g, 54, 366, 24, P, -1);
    p.fern(g, 150, 366, 20, P);
    const r = rng(100);
    for (let i = 0; i < 9; i++) p.tuft(g, 70 + r() * 130, 352 + r() * 8, 5 + r() * 4, P, r);
  });
  return {
    palette: P,
    layers: [
      { name: 'sky', canvas: skyLayer(P, horizon, light) },
      { name: 'far', canvas: far },
      { name: 'mid', canvas: mid },
      { name: 'main', canvas: main },
      { name: 'front', canvas: front },
    ],
    anchors: {
      perches, flowers: flowerPts, water: [], pads: [], stream: [], groundY: ledgeY,
      catSpot: { x: 186, y: ledgeY(186), facing: 1 },
      light,
      noRabbit: true,
    },
  };
}

/** Strata, cracks, highlights and moss/snow patches for a rock face (clipped to what's drawn). */
function rockTexture(g: CanvasRenderingContext2D, P: Palette, x0: number, y0: number, w: number, h: number, seed: number) {
  const r = rng(seed);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  // Darker right-hand side, stepped like pixel shading.
  for (let i = 0; i < 4; i++) {
    g.fillStyle = P.rock[2];
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0 + w * (0.62 + i * 0.1) + ((y / 2) % 2); x < x0 + w; x += 2 + (3 - i)) g.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 26; i++) {
    const x = x0 + r() * w;
    const y = y0 + 8 + r() * (h - 8);
    const len = 8 + r() * 30;
    g.fillStyle = P.rock[2];
    g.fillRect(x, y, len, 1);
    g.fillStyle = P.rock[0];
    g.fillRect(x + 2, y - 1, len * 0.6, 1);
  }
  for (let i = 0; i < 6; i++) {
    let x = x0 + r() * w;
    let y = y0 + 10 + r() * (h - 20);
    for (let k = 0; k < 5; k++) {
      const nx = x + (r() - 0.5) * 6;
      const ny = y + 3 + r() * 4;
      g.fillStyle = P.rock[2];
      g.fillRect(Math.round(nx), Math.round(ny), 1, Math.round(ny - y));
      x = nx;
      y = ny;
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = x0 + r() * w;
    const y = y0 + 12 + r() * (h - 20);
    const c = P.snowy ? P.snow[1] : P.grass[2];
    g.fillStyle = c;
    g.fillRect(x, y, 4 + r() * 8, 2);
    g.fillRect(x + 2, y - 1, 3 + r() * 4, 1);
  }
  g.restore();
}

const PAINTERS: Record<SceneryId, (P: Palette) => PaintedScene> = { overlook };

export function paintScene(state: SceneryState): PaintedScene {
  const P = makePalette(state.season, state.time);
  KEEP = paletteColors(P);
  return PAINTERS[state.scene](P);
}
