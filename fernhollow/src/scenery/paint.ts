// Drawing primitives for the scenery: skies, hills, trees of several kinds,
// grass, flowers, rocks, water. Everything is drawn at the game's pixel
// resolution with plain shapes and later pixelized into crisp pixel art.
import { rng } from '../art/rng';
import type { Palette } from './palette';

export type G = CanvasRenderingContext2D;
export type Rand = () => number;

export function circle(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
  g.fill();
}

export function ellipse(g: G, x: number, y: number, rx: number, ry: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  g.fill();
}

export function px(g: G, x: number, y: number, color: string, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

export function line(g: G, x1: number, y1: number, x2: number, y2: number, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

/** Sky in flat bands with a 2-row checker dither between them: classic pixel-art sky. */
export function sky(g: G, w: number, h: number, colors: string[], horizon = h) {
  const band = horizon / colors.length;
  colors.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, Math.floor(i * band), w, Math.ceil(band) + 1);
  });
  g.fillStyle = colors[colors.length - 1];
  g.fillRect(0, horizon, w, h - horizon);
  for (let i = 1; i < colors.length; i++) {
    const y = Math.floor(i * band);
    const rows: [number, string, number][] = [
      [y - 2, colors[i], 4],
      [y - 1, colors[i], 2],
      [y, colors[i - 1], 2],
      [y + 1, colors[i - 1], 4],
    ];
    for (const [ry, col, step] of rows) {
      g.fillStyle = col;
      for (let x = ry & 1; x < w; x += step) g.fillRect(x, ry, 1, 1);
    }
  }
}

export function stars(g: G, w: number, h: number, seed: number, count: number, color = '#e8ecff') {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    px(g, x, y, r() < 0.2 ? '#ffffff' : color);
    if (r() < 0.08) {
      px(g, x - 1, y, color);
      px(g, x + 1, y, color);
      px(g, x, y - 1, color);
      px(g, x, y + 1, color);
    }
  }
}

export function moon(g: G, x: number, y: number, r: number, color: string, glow: string) {
  circle(g, x, y, r + 14, '#22305e');
  circle(g, x, y, r + 7, glow);
  circle(g, x, y, r, color);
  circle(g, x - r * 0.35, y - r * 0.2, r * 0.22, '#d9d6c4');
  circle(g, x + r * 0.3, y + r * 0.35, r * 0.15, '#d9d6c4');
}

export function sun(g: G, x: number, y: number, r: number, color: string) {
  circle(g, x, y, r + 8, color + '55');
  circle(g, x, y, r + 4, color + '99');
  circle(g, x, y, r, color);
}

/** A rolling ridge line filled to the bottom. */
export function hills(g: G, w: number, h: number, baseY: number, amp: number, seed: number, color: string, freq = 1) {
  const r = rng(seed);
  const p1 = r() * 10, p2 = r() * 10, p3 = r() * 10;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) {
    const t = (x / w) * Math.PI * 2 * freq;
    g.lineTo(x, baseY - Math.sin(t + p1) * amp - Math.sin(t * 2.3 + p2) * amp * 0.4 - Math.sin(t * 5.1 + p3) * amp * 0.15);
  }
  g.lineTo(w, h);
  g.fill();
}

/** Height of a hills() line at x (same maths), for placing things on top. */
export function hillY(w: number, baseY: number, amp: number, seed: number, x: number, freq = 1) {
  const r = rng(seed);
  const p1 = r() * 10, p2 = r() * 10, p3 = r() * 10;
  const t = (x / w) * Math.PI * 2 * freq;
  return baseY - Math.sin(t + p1) * amp - Math.sin(t * 2.3 + p2) * amp * 0.4 - Math.sin(t * 5.1 + p3) * amp * 0.15;
}

/** Simple silhouettes of distant trees along a line. */
export function treeLine(g: G, w: number, yAt: (x: number) => number, seed: number, color: string, size: number, pines = 0.5, count = 30) {
  const r = rng(seed);
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = (i / count) * w + r() * (w / count);
    const y = yAt(x) + 2;
    const h = size * (0.7 + r() * 0.6);
    if (r() < pines) {
      g.beginPath();
      g.moveTo(x, y - h);
      g.lineTo(x + h * 0.28, y);
      g.lineTo(x - h * 0.28, y);
      g.fill();
    } else {
      g.fillRect(x - 1, y - h * 0.4, 2, h * 0.4);
      for (let k = 0; k < 3; k++) circle(g, x + (r() - 0.5) * h * 0.3, y - h * 0.62 + (r() - 0.5) * h * 0.25, h * 0.26, color);
    }
  }
}

export interface Perch {
  x: number;
  y: number;
}

/** Branch: a tapered line with optional snow on top. */
function branch(g: G, x1: number, y1: number, x2: number, y2: number, w: number, P: Palette) {
  line(g, x1, y1, x2, y2, P.trunk[0], w);
  if (P.snowy && w >= 1.5) line(g, x1, y1 - w * 0.5, x2, y2 - w * 0.5, P.snow[0], Math.max(1, w * 0.45));
}

function bareCrown(g: G, x: number, y: number, len: number, angle: number, w: number, depth: number, r: Rand, P: Palette, perches: Perch[]) {
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;
  branch(g, x, y, x2, y2, w, P);
  if (depth === 2 && r() < 0.5) perches.push({ x: Math.round(x2), y: Math.round(y2) - 1 });
  if (depth <= 0) return;
  const n = 2 + (r() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = angle + (i - (n - 1) / 2) * (0.5 + r() * 0.3) + (r() - 0.5) * 0.2;
    bareCrown(g, x2, y2, len * (0.62 + r() * 0.15), a, Math.max(1, w * 0.62), depth - 1, r, P, perches);
  }
}

/** Leafy cluster canopy in three tones, with a bumpy leafy edge and season accents. */
function canopy(g: G, cx: number, cy: number, rx: number, ry: number, r: Rand, P: Palette, blobs = 14) {
  const n = Math.round(blobs * 1.6);
  const pts: [number, number, number][] = [];
  const base = Math.min(rx, ry);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    pts.push([cx + Math.cos(a) * rx * d * 0.78, cy + Math.sin(a) * ry * d * 0.72, (0.24 + r() * 0.24) * base]);
  }
  // Silhouette with leafy bumps.
  for (const [x, y, s] of pts) {
    circle(g, x, y + 2, s, P.leaf[2]);
    for (let k = 0; k < 4; k++) {
      const a = r() * Math.PI * 2;
      circle(g, x + Math.cos(a) * s, y + 2 + Math.sin(a) * s, s * 0.32, P.leaf[2]);
    }
  }
  // Mid tone, lit from the upper left.
  for (const [x, y, s] of pts) circle(g, x - s * 0.18, y - s * 0.22, s * 0.78, P.leaf[1]);
  // Small highlight clumps.
  for (const [x, y, s] of pts) {
    if (y > cy + ry * 0.3) continue;
    for (let k = 0; k < 3; k++) {
      const hx = x - s * 0.4 + (r() - 0.5) * s * 0.6;
      const hy = y - s * 0.5 + (r() - 0.5) * s * 0.4;
      circle(g, hx, hy, Math.max(1, s * (0.12 + r() * 0.14)), P.leaf[0]);
    }
  }
  // Dark leaf speckles for texture.
  for (let i = 0; i < n * 3; i++) {
    const [x, y, s] = pts[Math.floor(r() * pts.length)];
    px(g, x + (r() - 0.5) * s * 1.4, y + (r() - 0.3) * s, P.leaf[2], r() < 0.5 ? 2 : 1, 1);
  }
  if (P.leafAccent.length) {
    const dots = P.season === 'spring' ? n * 3 : P.season === 'autumn' ? n * 2 : 0;
    for (let i = 0; i < dots; i++) {
      const [x, y, s] = pts[Math.floor(r() * pts.length)];
      const sz = P.season === 'spring' ? 1 : 2;
      px(g, x + (r() - 0.5) * s * 1.6, y + (r() - 0.5) * s * 1.4, P.leafAccent[Math.floor(r() * P.leafAccent.length)], sz, sz === 2 && r() < 0.5 ? 1 : sz);
    }
  }
}

/** A broadleaf tree (oak-like). Bare with snow in winter. Returns perch points for birds. */
export function oak(g: G, x: number, baseY: number, h: number, seed: number, P: Palette): Perch[] {
  const r = rng(seed);
  const perches: Perch[] = [];
  const tw = Math.max(3, h * 0.11);
  // Trunk with roots.
  g.fillStyle = P.trunk[0];
  g.beginPath();
  g.moveTo(x - tw * 0.5, baseY - h * 0.55);
  g.lineTo(x + tw * 0.5, baseY - h * 0.55);
  g.lineTo(x + tw * 0.7, baseY - 3);
  g.lineTo(x + tw * 1.4, baseY);
  g.lineTo(x - tw * 1.4, baseY);
  g.lineTo(x - tw * 0.7, baseY - 3);
  g.fill();
  g.fillStyle = P.trunk[1];
  g.fillRect(x + tw * 0.15, baseY - h * 0.55, Math.max(1, tw * 0.3), h * 0.55 - 2);
  if (P.bare) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.42 + (r() - 0.5) * 0.2;
      bareCrown(g, x, baseY - h * 0.5, h * 0.24, a, tw * 0.55, 3, r, P, perches);
    }
    if (P.snowy) ellipse(g, x, baseY, tw * 2.5, 2, P.snow[1]);
    return perches;
  }
  // Main limbs, then canopy.
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.6;
    branch(g, x, baseY - h * 0.5, x + Math.cos(a) * h * 0.25, baseY - h * 0.5 + Math.sin(a) * h * 0.25, tw * 0.5, P);
  }
  const cy = baseY - h * 0.72;
  canopy(g, x, cy, h * 0.42, h * 0.3, r, P, 16);
  for (let i = 0; i < 5; i++) perches.push({ x: Math.round(x + (r() - 0.5) * h * 0.6), y: Math.round(cy - h * 0.18 + r() * 6) });
  return perches;
}

export function pine(g: G, x: number, baseY: number, h: number, seed: number, P: Palette, tiers = 5): Perch[] {
  const r = rng(seed);
  const w = h * 0.42;
  g.fillStyle = P.trunk[1];
  g.fillRect(x - 1.5, baseY - h * 0.2, 3, h * 0.2);
  const perches: Perch[] = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const top = baseY - h + t * h * 0.78;
    const tw = w * (0.3 + t * 0.7) * (0.9 + r() * 0.2);
    const th = h * 0.3;
    const tri = (dx: number, color: string, shrink = 1) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x + dx, top);
      g.lineTo(x + dx + tw * 0.5 * shrink, top + th);
      g.lineTo(x + dx - tw * 0.5 * shrink, top + th);
      g.fill();
    };
    tri(0, P.pine[2]);
    tri(-1, P.pine[1], 0.8);
    tri(-2, P.pine[0], 0.4);
    if (P.snowy) {
      g.fillStyle = P.snow[0];
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x + tw * 0.28, top + th * 0.45);
      g.lineTo(x + tw * 0.1, top + th * 0.38);
      g.lineTo(x - tw * 0.15, top + th * 0.5);
      g.lineTo(x - tw * 0.28, top + th * 0.45);
      g.fill();
      g.fillRect(x - tw * 0.45, top + th - 2, tw * 0.9, 2);
    }
    if (i > 1) perches.push({ x: Math.round(x + (r() < 0.5 ? -1 : 1) * tw * 0.35), y: Math.round(top + th * 0.75) });
  }
  return perches;
}

export function birch(g: G, x: number, baseY: number, h: number, seed: number, P: Palette): Perch[] {
  const r = rng(seed);
  const perches: Perch[] = [];
  const w = Math.max(2, h * 0.045);
  g.fillStyle = P.birch[0];
  g.fillRect(x - w / 2, baseY - h, w, h);
  for (let y = baseY - h + 4; y < baseY - 2; y += 4 + r() * 6) {
    g.fillStyle = P.birch[1];
    g.fillRect(x - w / 2 + (r() < 0.5 ? 0 : w * 0.4), y, Math.max(1, w * 0.6), 1);
  }
  for (let i = 0; i < 4; i++) {
    const y = baseY - h * (0.45 + i * 0.13);
    const dir = i % 2 ? 1 : -1;
    const len = Math.min(14, h * 0.09);
    line(g, x, y, x + dir * len, y - len * 0.6, P.trunk[1], 1);
    perches.push({ x: Math.round(x + dir * len * 0.85), y: Math.round(y - len * 0.55) });
  }
  if (!P.bare) {
    for (let i = 0; i < 5; i++) {
      canopy(g, x + (r() - 0.5) * h * 0.25, baseY - h * (0.6 + r() * 0.4), h * 0.13, h * 0.1, r, P, 5);
    }
  } else if (P.snowy) {
    px(g, x - w / 2, baseY - h, P.snow[0], w, 2);
  }
  return perches;
}

export function willow(g: G, x: number, baseY: number, h: number, seed: number, P: Palette): Perch[] {
  const r = rng(seed);
  const perches: Perch[] = [];
  const tw = h * 0.07;
  const crownY = baseY - h * 0.68;
  // Leaning trunk.
  g.fillStyle = P.trunk[0];
  g.beginPath();
  g.moveTo(x - tw * 0.4 - 6, crownY + 6);
  g.lineTo(x + tw * 0.4 - 6, crownY + 6);
  g.lineTo(x + tw, baseY);
  g.lineTo(x - tw * 1.3, baseY);
  g.fill();
  g.fillStyle = P.trunk[1];
  g.fillRect(x - 2, crownY + 14, 2, baseY - crownY - 16);
  const cx = x - 6;
  const rx = h * 0.34;
  const ry = h * 0.16;
  // Boughs.
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.45;
    const ex = cx + Math.cos(a) * rx * 0.6;
    const ey = crownY + Math.sin(a) * ry * 0.6;
    line(g, cx, crownY + 6, ex, ey, P.trunk[0], 2);
    perches.push({ x: Math.round(ex), y: Math.round(ey - 2) });
  }
  if (!P.bare) canopy(g, cx, crownY, rx, ry, r, P, 12);
  // Hanging curtains of strands.
  for (let sx = -rx; sx <= rx; sx += P.bare ? 4 : 3) {
    const edge = Math.sqrt(Math.max(0, 1 - (sx / rx) ** 2));
    const top = crownY + ry * 0.4 * edge - (P.bare ? ry * 0.6 * edge : 0);
    const len = h * (0.2 + edge * 0.3) * (0.75 + r() * 0.35);
    const col = P.bare ? P.trunk[1] : [P.leaf[0], P.leaf[1], P.leaf[2]][Math.floor(r() * 3)];
    g.strokeStyle = col;
    g.lineWidth = P.bare ? 1 : 2;
    g.beginPath();
    g.moveTo(cx + sx, top);
    g.quadraticCurveTo(cx + sx * 1.05, top + len * 0.6, cx + sx * 1.08 + 1, top + len);
    g.stroke();
    if (P.snowy && r() < 0.3) px(g, cx + sx, top - 1, P.snow[0], 2, 1);
  }
  return perches;
}

export function bush(g: G, x: number, y: number, w: number, seed: number, P: Palette) {
  const r = rng(seed);
  if (P.bare) {
    for (let i = 0; i < 9; i++) line(g, x, y, x + (r() - 0.5) * w, y - w * (0.3 + r() * 0.4), P.trunk[1], 1);
    if (P.snowy) ellipse(g, x, y - w * 0.15, w * 0.45, w * 0.18, P.snow[0]);
    return;
  }
  canopy(g, x, y - w * 0.25, w * 0.55, w * 0.32, r, P, 8);
  if (P.season === 'summer' || P.season === 'autumn') {
    for (let i = 0; i < 5; i++) px(g, x + (r() - 0.5) * w * 0.8, y - w * 0.35 + r() * w * 0.25, '#c0394a');
  }
}

export function rock(g: G, x: number, y: number, w: number, h: number, P: Palette) {
  g.fillStyle = P.rock[1];
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.quadraticCurveTo(x - w / 2, y - h, x - w * 0.05, y - h);
  g.quadraticCurveTo(x + w / 2, y - h * 0.95, x + w / 2, y);
  g.fill();
  ellipse(g, x - w * 0.15, y - h * 0.7, w * 0.22, h * 0.18, P.rock[0]);
  g.fillStyle = P.rock[2];
  g.fillRect(x - w / 2 + 2, y - 2, w - 4, 2);
  if (P.snowy) ellipse(g, x - w * 0.05, y - h + 1, w * 0.36, h * 0.15, P.snow[0]);
  else ellipse(g, x + w * 0.1, y - h + 2, w * 0.2, 1.5, P.grass[1]);
}

export function log(g: G, x: number, y: number, w: number, h: number, P: Palette) {
  g.fillStyle = P.trunk[0];
  g.fillRect(x, y - h, w, h);
  g.fillStyle = P.trunk[1];
  g.fillRect(x, y - 2, w, 2);
  for (let i = 4; i < w - 6; i += 7) g.fillRect(x + i, y - h + 3, 4, 1);
  ellipse(g, x + w, y - h / 2, h * 0.32, h / 2, '#b48a5a');
  ellipse(g, x + w, y - h / 2, h * 0.16, h * 0.25, '#8c6640');
  if (P.snowy) {
    g.fillStyle = P.snow[0];
    g.fillRect(x - 1, y - h - 2, w + 2, 3);
  } else {
    ellipse(g, x + w * 0.3, y - h, w * 0.2, 1.5, P.grass[0]);
  }
}

/** Meadow/forest floor: fills below a gently waving top edge, with tufts and texture. */
export function ground(g: G, w: number, h: number, yAt: (x: number) => number, seed: number, P: Palette) {
  const r = rng(seed);
  const [light, mid, dark] = P.snowy ? P.snow : P.grass;
  g.fillStyle = mid;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) g.lineTo(x, yAt(x));
  g.lineTo(w, h);
  g.fill();
  // Light top edge.
  for (let x = 0; x < w; x++) px(g, x, yAt(x), light);
  // Darker, dithered foreground towards the bottom for depth.
  const deep = dark;
  for (let y = 0; y < h; y++) {
    const rel = y / h;
    if (rel < 0.86) continue;
    const step = rel > 0.95 ? 2 : 4;
    g.fillStyle = deep;
    for (let x = (y & 1) * (step / 2); x < w; x += step) if (y > yAt(x) + 6) g.fillRect(x, y, 1, 1);
  }
  // Texture bands and speckles.
  for (let i = 0; i < w * 0.7; i++) {
    const x = r() * w;
    const y = yAt(x) + 3 + r() * (h - yAt(x));
    px(g, x, y, r() < 0.6 ? dark : light, r() < 0.3 ? 2 : 1, 1);
  }
  // Tufts.
  if (!P.snowy) {
    for (let i = 0; i < w / 6; i++) {
      const x = r() * w;
      const y = yAt(x) + r() * (h - yAt(x)) * 0.8;
      tuft(g, x, y, 3 + r() * 4, P, r);
    }
  } else {
    for (let i = 0; i < w / 10; i++) {
      const x = r() * w;
      px(g, x, yAt(x) + 2 + r() * (h - yAt(x)), '#ffffff');
    }
  }
  if (P.season === 'autumn') {
    for (let i = 0; i < w * 0.5; i++) {
      const x = r() * w;
      px(g, x, yAt(x) + 1 + r() * (h - yAt(x)), P.leafAccent[Math.floor(r() * P.leafAccent.length)], 2, 1);
    }
  }
}

export function tuft(g: G, x: number, y: number, hgt: number, P: Palette, r: Rand) {
  const cols = P.snowy ? [P.snow[2], P.snow[1]] : [P.grass[2], P.grass[0]];
  for (let k = -2; k <= 2; k++) {
    g.strokeStyle = cols[(k + 2) % 2];
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + k, y);
    g.lineTo(x + k * 1.6 + (r() - 0.5), y - hgt * (1 - Math.abs(k) * 0.18));
    g.stroke();
  }
}

export function flowers(g: G, x: number, y: number, n: number, seed: number, P: Palette, spread = 30): Perch[] {
  if (!P.flowers.length) return [];
  const r = rng(seed);
  const pts: Perch[] = [];
  for (let i = 0; i < n; i++) {
    const fx = x + (r() - 0.5) * spread;
    const fy = y + (r() - 0.5) * spread * 0.25;
    const hgt = 3 + r() * 4;
    line(g, fx, fy, fx, fy - hgt, P.grass[2], 1);
    const c = P.flowers[Math.floor(r() * P.flowers.length)];
    px(g, fx - 1, fy - hgt, c);
    px(g, fx + 1, fy - hgt, c);
    px(g, fx, fy - hgt - 1, c);
    px(g, fx, fy - hgt + 1, c);
    px(g, fx, fy - hgt, '#f7e27a');
    pts.push({ x: Math.round(fx), y: Math.round(fy - hgt - 2) });
  }
  return pts;
}

export function fern(g: G, x: number, y: number, size: number, P: Palette, flip = 1) {
  if (P.snowy) {
    ellipse(g, x, y - size * 0.2, size * 0.6, size * 0.3, P.snow[1]);
    ellipse(g, x - 1, y - size * 0.3, size * 0.4, size * 0.2, P.snow[0]);
    return;
  }
  const cols = P.season === 'autumn' ? [P.leaf[2], P.leaf[1], P.leaf[0]] : [P.grass[2], P.grass[1], P.grass[0]];
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.32 * flip;
    const len = size * (1 - Math.abs(i) * 0.1);
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len * 0.8;
    g.strokeStyle = cols[Math.abs(i) % 3];
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (ex - x) * 0.5, ey - 3, ex, ey + 2);
    g.stroke();
  }
}

export function mushrooms(g: G, x: number, y: number, P: Palette) {
  for (const [dx, s] of [[0, 1], [4, 0.7]] as const) {
    px(g, x + dx, y - 3 * s, '#e8dcc0', 1, Math.ceil(3 * s));
    ellipse(g, x + dx + 0.5, y - 3 * s, 2.5 * s + 0.5, 1.6 * s, P.mushroom);
    if (s === 1) px(g, x + dx, y - 4, '#f3e7cf');
  }
}
