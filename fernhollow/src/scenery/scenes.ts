// The title-screen scenes. Each scene is painted as five layers (sky, far,
// mid, main, front) so animated wildlife can move between them. Layouts use
// fixed seeds, so a scene keeps the same shape in every season and time of
// day; only colours, snow, leaves and water change.
import { makeCanvas, pixelize } from '../art/pixel';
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

// ------------------------------------------------------------------ glade

function glade(P: Palette): PaintedScene {
  const light = P.time === 'day' ? { x: 520, y: 58 } : { x: 500, y: 56 };
  const groundY = (x: number) => Math.round(282 + Math.sin(x / 90) * 4 + Math.sin(x / 37 + 1) * 2);
  const perches: Perch[] = [];
  const flowerPts: Perch[] = [];
  const far = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 222, 9, 3, P.far[0]);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 222, 9, 3, x), 31, P.far[0], 26, 0.5, 34);
    p.hills(g, SCENE_W, SCENE_H, 246, 7, 5, P.far[1], 2);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 246, 7, 5, x, 2), 52, P.far[1], 36, 0.4, 26);
  });
  const mid = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 268, 4, 8, P.grass[2]);
    const r = rng(12);
    for (const x of [28, 92, 236, 318, 392, 548, 612]) {
      const base = 270;
      if (r() < 0.4) perches.push(...p.pine(g, x, base, 80 + r() * 20, 100 + x, P, 4));
      else perches.push(...p.oak(g, x, base, 70 + r() * 25, 200 + x, P));
    }
    p.bush(g, 170, 272, 30, 4, P);
    p.bush(g, 470, 272, 36, 5, P);
  }, hazeOf(P));
  const main = layer((g) => {
    p.ground(g, SCENE_W, SCENE_H, groundY, 9, P);
    perches.push(...p.oak(g, 140, groundY(140) + 3, 236, 1, P));
    perches.push(...p.pine(g, 612, groundY(612) + 3, 210, 2, P, 6));
    p.bush(g, 262, groundY(262) + 2, 34, 6, P);
    p.rock(g, 520, groundY(520) + 4, 26, 14, P);
    p.log(g, 380, groundY(400) + 6, 64, 14, P);
    p.mushrooms(g, 178, groundY(178) + 4, P);
    p.mushrooms(g, 452, groundY(452) + 6, P);
    flowerPts.push(...p.flowers(g, 300, groundY(300) + 12, 9, 41, P, 50));
    flowerPts.push(...p.flowers(g, 560, groundY(560) + 16, 7, 42, P, 40));
    flowerPts.push(...p.flowers(g, 70, groundY(70) + 22, 6, 43, P, 40));
  });
  const front = layer((g) => {
    p.fern(g, 14, 362, 34, P);
    p.fern(g, 44, 364, 24, P, -1);
    p.fern(g, 626, 362, 36, P, -1);
    p.fern(g, 600, 366, 22, P);
    const r = rng(14);
    for (let i = 0; i < 16; i++) p.tuft(g, 60 + r() * 520, 352 + r() * 8, 5 + r() * 4, P, r);
  });
  return {
    palette: P,
    layers: [
      { name: 'sky', canvas: skyLayer(P, 250, light) },
      { name: 'far', canvas: far },
      { name: 'mid', canvas: mid },
      { name: 'main', canvas: main },
      { name: 'front', canvas: front },
    ],
    anchors: {
      perches, flowers: flowerPts, water: [], pads: [], stream: [], groundY,
      catSpot: { x: 420, y: groundY(400) + 6 - 14, facing: -1 },
      light,
    },
  };
}

// ------------------------------------------------------------------- pond

function pond(P: Palette): PaintedScene {
  const light = P.time === 'day' ? { x: 110, y: 62 } : { x: 120, y: 58 };
  const groundY = (x: number) => Math.round(270 + Math.sin(x / 70) * 3);
  const perches: Perch[] = [];
  const flowerPts: Perch[] = [];
  const pads: Perch[] = [];
  const water: Perch[] = [];
  const cx = 300, cy = 314, rx = 214, ry = 34;

  const far = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 214, 14, 21, P.far[0]);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 214, 14, 21, x), 22, P.far[0], 22, 0.7, 40);
    p.hills(g, SCENE_W, SCENE_H, 242, 6, 23, P.far[1], 2);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 242, 6, 23, x, 2), 24, P.far[1], 30, 0.3, 30);
  });
  const mid = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 258, 3, 25, P.grass[2]);
    const r = rng(26);
    for (const x of [20, 70, 180, 260, 340, 420, 470, 610]) {
      const kind = r();
      if (kind < 0.35) perches.push(...p.birch(g, x, 262, 70 + r() * 20, 300 + x, P));
      else if (kind < 0.6) perches.push(...p.pine(g, x, 262, 70, 300 + x, P, 4));
      else perches.push(...p.oak(g, x, 262, 64 + r() * 20, 300 + x, P));
    }
  }, hazeOf(P));
  const main = layer((g) => {
    p.ground(g, SCENE_W, SCENE_H, groundY, 27, P);
    // Pond: dark rim, water, light streaks (reflected sky), ice in winter.
    const [wl, wm, wd] = P.water;
    p.ellipse(g, cx, cy + 2, rx + 4, ry + 4, P.snowy ? P.snow[2] : P.dirt[2]);
    p.ellipse(g, cx, cy, rx, ry, wd);
    p.ellipse(g, cx, cy - 2, rx - 6, ry - 5, wm);
    const r = rng(28);
    for (let i = 0; i < 26; i++) {
      const y = cy - ry + 6 + r() * (ry * 2 - 12);
      const half = Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) * rx * 0.85;
      const x = cx + (r() - 0.5) * half * 1.6;
      p.px(g, x, y, wl, 6 + Math.floor(r() * 14), 1);
    }
    if (P.frozen) {
      for (let i = 0; i < 7; i++) {
        let x = cx + (r() - 0.5) * rx * 1.4;
        let y = cy + (r() - 0.5) * ry * 1.2;
        for (let k = 0; k < 6; k++) {
          const nx = x + (r() - 0.3) * 12;
          const ny = y + (r() - 0.5) * 6;
          p.line(g, x, y, nx, ny, '#ffffff', 1);
          x = nx;
          y = ny;
        }
      }
    } else {
      for (let i = 0; i < 40; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 0.8;
        water.push({ x: Math.round(cx + Math.cos(a) * rx * d), y: Math.round(cy + Math.sin(a) * ry * d) });
      }
      const padCols = P.season === 'autumn' ? ['#8f8a3a', '#6f6a2c'] : [P.leaf[1], P.leaf[2]];
      for (const [x, y] of [[196, 320], [262, 306], [338, 326], [404, 310], [466, 322], [228, 335]] as const) {
        p.ellipse(g, x, y, 7, 3, padCols[1]);
        p.ellipse(g, x, y - 1, 6, 2.5, padCols[0]);
        p.px(g, x + 2, y - 2, padCols[1], 3, 1);
        if (P.season === 'spring' || P.season === 'summer') {
          if ((x + y) % 3 === 0) {
            p.px(g, x - 3, y - 3, '#f4bccd', 3, 2);
            p.px(g, x - 2, y - 4, '#ffffff');
          }
        }
        pads.push({ x, y: y - 2 });
      }
    }
    // Reeds and cattails at the banks.
    for (const [bx, n] of [[96, 9], [520, 8]] as const) {
      const rr = rng(bx);
      for (let i = 0; i < n; i++) {
        const x = bx + (rr() - 0.5) * 34;
        const y = cy - ry * 0.4 + rr() * 16;
        const h = 18 + rr() * 16;
        const col = P.snowy ? P.trunk[1] : P.season === 'autumn' ? '#a4924a' : P.grass[2];
        p.line(g, x, y, x + (rr() - 0.5) * 4, y - h, col, 1);
        if (rr() < 0.5) p.px(g, x - 1, y - h - 1, P.trunk[1], 2, 5);
      }
    }
    perches.push(...p.willow(g, 560, groundY(560) + 8, 190, 29, P));
    p.rock(g, 84, groundY(84) + 30, 40, 20, P);
    p.rock(g, 112, groundY(112) + 34, 20, 10, P);
    flowerPts.push(...p.flowers(g, 160, groundY(160) + 6, 6, 61, P, 40));
    flowerPts.push(...p.flowers(g, 470, groundY(470) + 6, 6, 62, P, 40));
  });
  const front = layer((g) => {
    p.fern(g, 18, 362, 30, P);
    p.fern(g, 624, 362, 32, P, -1);
    const r = rng(30);
    for (let i = 0; i < 14; i++) p.tuft(g, 40 + r() * 560, 356 + r() * 6, 4 + r() * 4, P, r);
  });
  return {
    palette: P,
    layers: [
      { name: 'sky', canvas: skyLayer(P, 240, light) },
      { name: 'far', canvas: far },
      { name: 'mid', canvas: mid },
      { name: 'main', canvas: main },
      { name: 'front', canvas: front },
    ],
    anchors: {
      perches, flowers: flowerPts, water, pads, stream: [], groundY,
      catSpot: { x: 84, y: groundY(84) + 10, facing: 1 },
      light,
    },
  };
}

// ------------------------------------------------------------------ ridge

function ridge(P: Palette): PaintedScene {
  const light = P.time === 'day' ? { x: 566, y: 66 } : { x: 560, y: 58 };
  const groundY = (x: number) => Math.round(300 + Math.sin(x / 60) * 3);
  const perches: Perch[] = [];
  const flowerPts: Perch[] = [];

  const far = layer((g) => {
    // Mountains with snowy peaks.
    const peaks = [[0, 190], [70, 150], [150, 176], [240, 118], [330, 170], [420, 138], [520, 182], [600, 150], [640, 176]];
    g.fillStyle = P.far[0];
    g.beginPath();
    g.moveTo(0, SCENE_H);
    for (const [x, y] of peaks) g.lineTo(x, y);
    g.lineTo(SCENE_W, SCENE_H);
    g.fill();
    const capCol = P.time === 'night' ? '#5d6c90' : '#f2f5f8';
    for (const [x, y] of peaks) {
      const cap = P.snowy ? 30 : 14;
      g.fillStyle = capCol;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cap * 0.7, y + cap);
      g.lineTo(x + cap * 0.2, y + cap * 0.75);
      g.lineTo(x - cap * 0.2, y + cap * 1.05);
      g.lineTo(x - cap * 0.7, y + cap);
      g.fill();
    }
    p.hills(g, SCENE_W, SCENE_H, 224, 10, 41, P.far[1]);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 224, 10, 41, x), 42, P.far[1], 16, 1, 60);
    p.hills(g, SCENE_W, SCENE_H, 246, 9, 43, P.far[2], 1.5);
    p.treeLine(g, SCENE_W, (x) => p.hillY(SCENE_W, 246, 9, 43, x, 1.5), 44, P.far[2], 22, 1, 46);
  });
  const mid = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 272, 8, 45, P.grass[2], 1.2);
    const r = rng(46);
    for (let i = 0; i < 16; i++) {
      const x = 230 + i * 26 + r() * 10;
      perches.push(...p.pine(g, x, p.hillY(SCENE_W, 272, 8, 45, x, 1.2) + 4, 40 + r() * 30, 400 + i, P, 4));
    }
  }, hazeOf(P));
  const main = layer((g) => {
    p.ground(g, SCENE_W, SCENE_H, groundY, 47, P);
    // Rocky outcrop on the left with a flat lookout top.
    g.fillStyle = P.rock[1];
    g.beginPath();
    g.moveTo(0, 360);
    g.lineTo(0, 236);
    g.lineTo(60, 230);
    g.lineTo(120, 246);
    g.lineTo(176, 248);
    g.lineTo(214, 276);
    g.lineTo(250, 310);
    g.lineTo(250, 360);
    g.fill();
    rockTexture(g, P, 0, 228, 250, 132, 52);
    const top = P.snowy ? P.snow[0] : P.grass[1];
    g.fillStyle = top;
    g.beginPath();
    g.moveTo(0, 236);
    g.lineTo(60, 230);
    g.lineTo(120, 246);
    g.lineTo(176, 248);
    g.lineTo(184, 254);
    g.lineTo(120, 252);
    g.lineTo(60, 236);
    g.lineTo(0, 242);
    g.fill();
    perches.push(...p.pine(g, 528, groundY(528) + 4, 230, 48, P, 7));
    perches.push(...p.pine(g, 600, groundY(600) + 4, 176, 49, P, 6));
    p.bush(g, 300, groundY(300) + 3, 28, 50, P);
    p.rock(g, 420, groundY(420) + 6, 30, 14, P);
    flowerPts.push(...p.flowers(g, 360, groundY(360) + 14, 8, 71, P, 60));
    flowerPts.push(...p.flowers(g, 460, groundY(460) + 22, 6, 72, P, 40));
  });
  const front = layer((g) => {
    p.fern(g, 622, 362, 30, P, -1);
    const r = rng(51);
    for (let i = 0; i < 12; i++) p.tuft(g, 260 + r() * 360, 352 + r() * 8, 5 + r() * 4, P, r);
  });
  return {
    palette: P,
    layers: [
      { name: 'sky', canvas: skyLayer(P, 230, light) },
      { name: 'far', canvas: far },
      { name: 'mid', canvas: mid },
      { name: 'main', canvas: main },
      { name: 'front', canvas: front },
    ],
    anchors: {
      perches, flowers: flowerPts, water: [], pads: [], stream: [], groundY,
      catSpot: { x: 150, y: 249, facing: 1 },
      light,
    },
  };
}

// ------------------------------------------------------------------ brook

function brook(P: Palette): PaintedScene {
  const light = P.time === 'day' ? { x: 330, y: 50 } : { x: 300, y: 52 };
  const groundY = (x: number) => Math.round(268 + Math.sin(x / 80) * 3);
  const perches: Perch[] = [];
  const flowerPts: Perch[] = [];
  const water: Perch[] = [];
  const path: [number, number, number][] = [
    [432, 266, 8], [400, 282, 20], [340, 300, 34], [270, 320, 48], [190, 342, 64], [100, 368, 84],
  ];
  const stream: Perch[] = path.map(([x, y]) => ({ x, y }));

  const far = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 226, 8, 61, P.far[0]);
    const r = rng(62);
    for (let i = 0; i < 50; i++) {
      const x = r() * SCENE_W;
      const y = p.hillY(SCENE_W, 226, 8, 61, x) + 4;
      const h = 40 + r() * 50;
      p.px(g, x, y - h, P.far[1], 2, h);
      if (!P.bare) p.circle(g, x + 1, y - h, 6 + r() * 6, P.far[1]);
    }
    p.hills(g, SCENE_W, SCENE_H, 250, 5, 63, P.far[2], 2);
  });
  const mid = layer((g) => {
    p.hills(g, SCENE_W, SCENE_H, 262, 3, 64, P.grass[2]);
    const r = rng(65);
    for (let i = 0; i < 14; i++) {
      const x = 10 + i * 46 + r() * 20;
      perches.push(...p.birch(g, x, 264, 90 + r() * 40, 500 + i, P));
    }
  }, hazeOf(P));
  const main = layer((g) => {
    p.ground(g, SCENE_W, SCENE_H, groundY, 66, P);
    // Stream as a chain of overlapping circles, banks first.
    const r = rng(67);
    const dense: [number, number, number][] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const [x1, y1, w1] = path[i];
      const [x2, y2, w2] = path[i + 1];
      for (let t = 0; t < 1; t += 0.05) dense.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, w1 + (w2 - w1) * t]);
    }
    for (const [x, y, w] of dense) p.ellipse(g, x, y + 2, w / 2 + 3, w / 3 + 3, P.snowy ? P.snow[2] : P.dirt[1]);
    for (const [x, y, w] of dense) p.ellipse(g, x, y, w / 2, w / 3, P.water[2]);
    for (const [x, y, w] of dense) p.ellipse(g, x, y - 1, w / 2 - 2, w / 3 - 2, P.water[1]);
    if (P.frozen) {
      for (const [x, y, w] of dense) p.ellipse(g, x, y, w / 2 - 3, w / 3 - 3, P.water[0]);
      for (const [x, y, w] of dense) if (w > 14) p.ellipse(g, x, y, w / 6, w / 12, nightOr(P, '#7f9db5'));
    }
    for (let i = 0; i < 30; i++) {
      const [x, y, w] = dense[Math.floor(r() * dense.length)];
      p.px(g, x + (r() - 0.5) * w * 0.6, y + (r() - 0.5) * w * 0.2, P.water[0], 3 + Math.floor(r() * 5), 1);
      if (!P.frozen) water.push({ x: Math.round(x + (r() - 0.5) * w * 0.5), y: Math.round(y) });
    }
    // Stepping stones.
    for (const [x, y, w] of [[352, 300, 12], [290, 318, 14], [220, 338, 16], [150, 356, 18]] as const) p.rock(g, x, y + 3, w, w * 0.45, P);
    p.rock(g, 486, groundY(486) + 24, 46, 22, P);
    perches.push(...p.birch(g, 566, groundY(566) + 6, 280, 68, P));
    perches.push(...p.birch(g, 612, groundY(612) + 10, 250, 69, P));
    perches.push(...p.birch(g, 40, groundY(40) + 8, 270, 70, P));
    p.bush(g, 88, groundY(88) + 10, 30, 71, P);
    for (const [x, y] of [[420, 300], [140, 290], [520, 320]] as const) p.fern(g, x, y, 14, P);
    flowerPts.push(...p.flowers(g, 230, groundY(230) + 14, 7, 81, P, 50));
    flowerPts.push(...p.flowers(g, 440, groundY(440) + 40, 7, 82, P, 50));
  });
  const front = layer((g) => {
    p.fern(g, 610, 364, 34, P, -1);
    p.fern(g, 30, 364, 26, P);
    const r = rng(72);
    for (let i = 0; i < 10; i++) p.tuft(g, 300 + r() * 300, 354 + r() * 6, 5 + r() * 4, P, r);
  });
  return {
    palette: P,
    layers: [
      { name: 'sky', canvas: skyLayer(P, 240, light) },
      { name: 'far', canvas: far },
      { name: 'mid', canvas: mid },
      { name: 'main', canvas: main },
      { name: 'front', canvas: front },
    ],
    anchors: {
      perches, flowers: flowerPts, water, pads: [], stream, groundY,
      catSpot: { x: 488, y: groundY(486) + 3, facing: -1 },
      light,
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

function nightOr(P: Palette, c: string) {
  return P.time === 'night' ? '#3a4c72' : c;
}

const PAINTERS: Record<SceneryId, (P: Palette) => PaintedScene> = { glade, pond, ridge, brook };

export function paintScene(state: SceneryState): PaintedScene {
  const P = makePalette(state.season, state.time);
  KEEP = paletteColors(P);
  return PAINTERS[state.scene](P);
}
