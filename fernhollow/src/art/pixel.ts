// Pixel-art helpers.
//
// Most art in the game is drawn with simple canvas shapes at the game's real
// (small) resolution, then "pixelized": soft anti-aliased edges are snapped to
// hard pixels and stray in-between colours are snapped to the art's main
// colours. The result is crisp pixel art that is still easy to generate and
// recolour from code (seasons, day/night, clan coats).

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

export interface PixelizeOptions {
  /** Alpha below this becomes transparent, above becomes solid. */
  alphaCut?: number;
  /** Keep partially transparent pixels (for glows and mist). */
  keepAlpha?: boolean;
  /** Snap colours to the image's own most common colours. */
  snap?: boolean;
  /** Add a 1px outline of this colour around the shape. */
  outline?: string;
  /** Colours that must survive snapping even if they're rare (moon, flowers...). */
  keep?: string[];
}

/** In-place: turns soft canvas drawing into hard-edged pixel art. */
export function pixelize(c: HTMLCanvasElement, opts: PixelizeOptions = {}) {
  const { alphaCut = 110, keepAlpha = false, snap = true, outline, keep = [] } = opts;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const n = c.width * c.height;

  // 1. Hard alpha.
  if (!keepAlpha) {
    for (let i = 0; i < n; i++) {
      const a = d[i * 4 + 3];
      if (a < alphaCut) d[i * 4 + 3] = 0;
      else {
        // Un-premultiply look: keep the colour, make it opaque.
        d[i * 4 + 3] = 255;
      }
    }
  }

  // 2. Snap blended edge colours to the main colours.
  if (snap) {
    const counts = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      if (d[i * 4 + 3] === 0) continue;
      const key = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const opaque = [...counts.values()].reduce((a, b) => a + b, 0);
    const minCount = Math.max(4, opaque * 0.0008);
    const main = [...counts.entries()]
      .filter(([, k]) => k >= minCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 64)
      .map(([key]) => [(key >> 16) & 255, (key >> 8) & 255, key & 255]);
    for (const k of keep) main.push(hexToRgb(k.slice(0, 7)));
    if (main.length > 0) {
      const cache = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        if (d[i * 4 + 3] === 0) continue;
        const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        const key = (r << 16) | (gg << 8) | b;
        let best = cache.get(key);
        if (!best) {
          let bd = Infinity;
          for (const m of main) {
            const dist = (m[0] - r) ** 2 + (m[1] - gg) ** 2 + (m[2] - b) ** 2;
            if (dist < bd) {
              bd = dist;
              best = m;
            }
          }
          cache.set(key, best!);
        }
        d[i * 4] = best![0];
        d[i * 4 + 1] = best![1];
        d[i * 4 + 2] = best![2];
      }
    }
  }

  // 3. Outline.
  if (outline) {
    const [or, og, ob] = hexToRgb(outline);
    const solid = new Uint8Array(n);
    for (let i = 0; i < n; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const w = c.width;
    for (let i = 0; i < n; i++) {
      if (solid[i]) continue;
      const x = i % w;
      const near =
        (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (i >= w && solid[i - w]) || (i + w < n && solid[i + w]);
      if (near) {
        d[i * 4] = or;
        d[i * 4 + 1] = og;
        d[i * 4 + 2] = ob;
        d[i * 4 + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Build a sprite from an ASCII map. Each character maps to a colour; '.' is transparent. */
export function spriteFromMap(rows: string[], colors: Record<string, string>) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const { c, g } = makeCanvas(w, h);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = colors[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** Lay several canvases side by side into one sheet; returns sheet + frame width. */
export function sheet(frames: HTMLCanvasElement[]) {
  const fw = Math.max(...frames.map((f) => f.width));
  const fh = Math.max(...frames.map((f) => f.height));
  const { c, g } = makeCanvas(fw * frames.length, fh);
  frames.forEach((f, i) => g.drawImage(f, i * fw, fh - f.height));
  return { canvas: c, fw, fh };
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  const h = (x: number) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Mix two hex colours; t=0 gives a, t=1 gives b. */
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
