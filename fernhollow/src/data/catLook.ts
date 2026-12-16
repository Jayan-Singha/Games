// What a cat looks like: body build (sizes) and coat (colours and pattern).
// Stored in the save file and turned into rig dimensions and colours, so
// clanmates and rivals can later be generated from the same options.

export interface CatBuild {
  /** All values are slider steps 0..10; 5 is average. */
  plump: number;
  length: number;
  height: number;
  legs: number;
  tail: number;
  fur: number;
  head: number;
  ears: number;
}

export type CoatPattern = 'tabby' | 'colourpoint' | 'solid';

export interface CatCoat {
  pattern: CoatPattern;
  colour: string; // id from COAT_COLOURS
  eyes: string; // id from EYE_COLOURS
}

export interface CatLook {
  build: CatBuild;
  coat: CatCoat;
}

export const BUILD_SLIDERS: { key: keyof CatBuild; label: string; low: string; high: string }[] = [
  { key: 'head', label: 'Head size', low: 'small', high: 'big' },
  { key: 'legs', label: 'Leg length', low: 'short', high: 'long' },
  { key: 'plump', label: 'Plumpness', low: 'lean', high: 'round' },
  { key: 'length', label: 'Body length', low: 'compact', high: 'long' },
  { key: 'height', label: 'Height', low: 'low', high: 'tall' },
  { key: 'tail', label: 'Tail length', low: 'short', high: 'long' },
  { key: 'fur', label: 'Fluffiness', low: 'sleek', high: 'fluffy' },
  { key: 'ears', label: 'Ear size', low: 'small', high: 'big' },
];

export const PATTERNS: { id: CoatPattern; name: string }[] = [
  { id: 'tabby', name: 'Tabby' },
  { id: 'colourpoint', name: 'Colourpoint' },
  { id: 'solid', name: 'Solid' },
];

/** Natural coat colours: base fur, shadow, light (belly/muzzle), and tabby stripe. */
export interface CoatColour {
  id: string;
  name: string;
  base: string;
  dark: string;
  light: string;
  stripe: string;
}

export const COAT_COLOURS: CoatColour[] = [
  { id: 'grey', name: 'Grey', base: '#7b766f', dark: '#4d4945', light: '#cfc5b4', stripe: '#55504b' },
  { id: 'blue', name: 'Blue', base: '#76808a', dark: '#4a535c', light: '#b7bfc4', stripe: '#59636d' },
  { id: 'silver', name: 'Silver', base: '#b4b6b4', dark: '#7d807f', light: '#e6e6e0', stripe: '#4f5250' },
  { id: 'black', name: 'Black', base: '#2f2b2a', dark: '#1d1a19', light: '#4d4643', stripe: '#1f1c1b' },
  { id: 'white', name: 'White', base: '#ece7dc', dark: '#bdb5a6', light: '#fbf8f1', stripe: '#d2cabb' },
  { id: 'cream', name: 'Cream', base: '#e3c79d', dark: '#b8996c', light: '#f5e8cf', stripe: '#c9a777' },
  { id: 'ginger', name: 'Ginger', base: '#d0803b', dark: '#9a5523', light: '#efc58f', stripe: '#a95d27' },
  { id: 'red', name: 'Deep red', base: '#b0532a', dark: '#77341a', light: '#dc9a6c', stripe: '#843b1c' },
  { id: 'brown', name: 'Brown', base: '#8a5e3c', dark: '#5a3b24', light: '#c9a27a', stripe: '#4a2f1c' },
  { id: 'chocolate', name: 'Chocolate', base: '#5e3b29', dark: '#3c2519', light: '#8f6a52', stripe: '#3a2418' },
  { id: 'cinnamon', name: 'Cinnamon', base: '#9c6440', dark: '#6b4128', light: '#d0a37f', stripe: '#734529' },
  { id: 'lilac', name: 'Lilac', base: '#a89c9f', dark: '#7a6f73', light: '#d9d0d0', stripe: '#8a7e82' },
  { id: 'fawn', name: 'Fawn', base: '#c3ab92', dark: '#927b65', light: '#e7dacb', stripe: '#a38b73' },
  { id: 'golden', name: 'Golden', base: '#c79a52', dark: '#8f6a31', light: '#ecd3a0', stripe: '#6e5022' },
  { id: 'smoke', name: 'Smoke', base: '#55535a', dark: '#36343a', light: '#8d8a90', stripe: '#3a383e' },
];

export interface EyeColour {
  id: string;
  name: string;
  colour: string;
}

export const EYE_COLOURS: EyeColour[] = [
  { id: 'green', name: 'Green', colour: '#8fc95a' },
  { id: 'emerald', name: 'Emerald', colour: '#3fae6a' },
  { id: 'hazel', name: 'Hazel', colour: '#a9a548' },
  { id: 'yellow', name: 'Yellow', colour: '#e6cf3f' },
  { id: 'amber', name: 'Amber', colour: '#e19a2c' },
  { id: 'copper', name: 'Copper', colour: '#c8642a' },
  { id: 'blue', name: 'Blue', colour: '#6fb0e6' },
  { id: 'pale-blue', name: 'Pale blue', colour: '#aed4ee' },
];

export const DEFAULT_LOOK: CatLook = {
  build: { plump: 5, length: 5, height: 5, legs: 5, tail: 5, fur: 3, head: 5, ears: 5 },
  coat: { pattern: 'tabby', colour: 'grey', eyes: 'green' },
};

export function cloneLook(l: CatLook): CatLook {
  return { build: { ...l.build }, coat: { ...l.coat } };
}

/** Fill in anything missing (older saves) and clamp values. */
export function normalizeLook(l: Partial<CatLook> | undefined): CatLook {
  const out = cloneLook(DEFAULT_LOOK);
  if (l?.build) for (const k of Object.keys(out.build) as (keyof CatBuild)[]) {
    const v = l.build[k];
    if (typeof v === 'number') out.build[k] = Math.max(0, Math.min(10, Math.round(v)));
  }
  if (l?.coat) {
    if (PATTERNS.some((p) => p.id === l.coat!.pattern)) out.coat.pattern = l.coat.pattern;
    if (COAT_COLOURS.some((c) => c.id === l.coat!.colour)) out.coat.colour = l.coat.colour;
    if (EYE_COLOURS.some((c) => c.id === l.coat!.eyes)) out.coat.eyes = l.coat.eyes;
  }
  return out;
}

export function randomLook(rand = Math.random): CatLook {
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];
  const step = () => Math.max(0, Math.min(10, Math.round(5 + (rand() + rand() + rand() - 1.5) * 4)));
  const build = { ...DEFAULT_LOOK.build };
  for (const k of Object.keys(build) as (keyof CatBuild)[]) build[k] = step();
  return {
    build,
    coat: { pattern: pick(PATTERNS).id, colour: pick(COAT_COLOURS).id, eyes: pick(EYE_COLOURS).id },
  };
}

// ---------------------------------------------------------------- for the rig

/** Rig dimensions in world pixels, derived from the build sliders. */
export interface RigDims {
  bodyHalf: number;
  standH: number;
  crouchH: number;
  thick: number;
  chest: number;
  haunch: number;
  front: [number, number, number];
  hind: [number, number, number];
  legW: number;
  tailSegs: number;
  tailSeg: number;
  tailW: number;
  fur: number;
  head: number;
  ears: number;
  /** Head placement relative to the shoulder (standing and stalking), and neck thickness. */
  neckUp: number;
  neckUpStalk: number;
  neckFwd: number;
  neckW: number;
  /** Skull radii and ear shape, before the head scale. */
  skullW: number;
  skullH: number;
  earW: number;
  earTall: number;
  /** Gait stride multiplier: shorter legs take shorter steps. */
  stride: number;
  /** Fur tufts along the back and belly appear above this fluffiness. */
  tuftsFrom: number;
}

export function rigDims(b: CatBuild): RigDims {
  // Proportions follow a real cat: shoulder height a little over half the body
  // length, a deep chest, a short neck with the head held just above the back,
  // and smallish ears. Sliders only nudge them, so every setting still looks natural.
  const n = (v: number) => (v - 5) / 5; // -1..1
  const plump = n(b.plump);
  const legs = 1 + n(b.legs) * 0.1;
  const height = 1 + n(b.height) * 0.07;
  const s = height * legs;
  const fur = (Math.max(0, b.fur) / 10) * 0.75;
  return {
    bodyHalf: 6.1 + n(b.length) * 0.9,
    standH: 8.6 * s,
    crouchH: 5 * s,
    thick: 3.45 + plump * 0.6 + fur * 0.3,
    chest: 3.7 + plump * 0.5 + fur * 0.35,
    haunch: 3.8 + plump * 0.55 + fur * 0.25,
    front: [3.7 * s, 3.6 * s, 1.5 * height],
    hind: [4.0 * s, 3.9 * s, 2.9 * s],
    legW: 1.12 + plump * 0.13,
    tailSegs: Math.round(7 + n(b.tail) * 2),
    tailSeg: 2.3,
    tailW: 2.8 + fur * 1.3 + plump * 0.15,
    fur,
    head: 1.28 + n(b.head) * 0.1,
    ears: 0.95 + n(b.ears) * 0.15,
    neckUp: 2.9,
    neckUpStalk: 0.6,
    neckFwd: 3.4,
    neckW: 4.2,
    skullW: 3.1,
    skullH: 2.8,
    earW: 1.35,
    earTall: 2.7,
    stride: 0.8,
    tuftsFrom: 0.42,
  };
}

/** Colours for each part of the cat. Colourpoints have a pale body and coloured face, ears, legs and tail. */
export interface RigColours {
  body: string;
  bodyDark: string;
  light: string;
  points: string;
  pointsDark: string;
  stripe: string | null;
  eye: string;
  nose: string;
  pattern: CoatPattern;
}

export function rigColours(c: CatCoat): RigColours {
  const col = COAT_COLOURS.find((x) => x.id === c.colour) ?? COAT_COLOURS[0];
  const eye = (EYE_COLOURS.find((x) => x.id === c.eyes) ?? EYE_COLOURS[0]).colour;
  const nose = ['black', 'smoke', 'chocolate'].includes(col.id) ? '#3a2a28' : ['grey', 'blue', 'silver', 'lilac'].includes(col.id) ? '#c99a96' : '#d39a90';
  if (c.pattern === 'colourpoint') {
    // Warm pale body; the coat colour shows on the cooler "points".
    const body = col.id === 'white' ? '#f2ede2' : mixHex('#efe6d3', col.light, 0.25);
    return {
      body,
      bodyDark: mixHex(body, col.dark, 0.25),
      light: '#f8f3ea',
      points: col.id === 'white' ? '#cfc6b6' : col.base,
      pointsDark: col.id === 'white' ? '#b1a796' : col.dark,
      stripe: null,
      eye,
      nose,
      pattern: c.pattern,
    };
  }
  return {
    body: col.base,
    bodyDark: col.dark,
    light: col.light,
    points: col.base,
    pointsDark: col.dark,
    stripe: c.pattern === 'tabby' ? col.stripe : null,
    eye,
    nose,
    pattern: c.pattern,
  };
}

function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}
