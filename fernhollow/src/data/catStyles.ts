// Art styles for the procedural cat. The rig (skeleton, IK legs, tail) is the
// same for every style; a style only changes proportions and how the head,
// body and eyes are drawn. Used to try out different looks side by side.
import type { RigDims } from './catLook';

export interface CatStyle {
  id: string;
  name: string;
  /** Turn the build sliders' dimensions into this style's proportions. */
  dims(d: RigDims): RigDims;
  /** Torso: soft ellipses (chest, belly, haunch) or one smooth capsule. */
  body: 'ellipse' | 'capsule';
  /** Head placement relative to the shoulder, and skull shape (before head scale). */
  neckUp: number;
  neckUpStalk: number;
  neckFwd: number;
  neckW: number;
  skullW: number;
  skullH: number;
  muzzle: number;
  earW: number;
  earTall: number;
  /** Eye drawing: 1px eye, 2x2 big eye with a highlight, or a 1x2 tall dark-pupil eye. */
  eyes: 'dot' | 'big' | 'tall';
  /** Gait stride/lift multiplier (short legs take shorter steps). */
  stride: number;
  pawW: number;
  /** Paint tabby stripes on the body (simple styles keep the silhouette clean). */
  stripes: boolean;
  /** Fur tufts along the back and belly appear above this fluffiness (0..0.75). */
  tuftsFrom: number;
}

const base = {
  body: 'ellipse' as const,
  neckUp: 4.6,
  neckUpStalk: 1.2,
  neckFwd: 3.0,
  neckW: 3.1,
  skullW: 3.0,
  skullH: 2.6,
  muzzle: 1,
  earW: 1.1,
  earTall: 3.6,
  eyes: 'dot' as const,
  stride: 1,
  pawW: 2,
  stripes: true,
  tuftsFrom: 0.42,
};

export const CAT_STYLES: CatStyle[] = [
  {
    ...base,
    id: 'current',
    name: 'Current',
    tuftsFrom: 0.15,
    dims: (d) => d,
  },
  {
    // Real cat anatomy: shoulder height about 0.55x body length, deep chest,
    // short neck, head held just above the back line, smaller wider ears.
    ...base,
    id: 'natural',
    name: 'Natural',
    dims: (d) => {
      const k = d.standH / 11.5;
      return {
        ...d,
        bodyHalf: d.bodyHalf * 1.02,
        standH: 8.6 * k,
        crouchH: 5 * k,
        thick: d.thick + 0.7,
        chest: d.chest + 0.7,
        haunch: d.haunch + 0.85,
        front: [3.7 * k, 3.6 * k, 1.5],
        hind: [4.0 * k, 3.9 * k, 2.9 * k],
        legW: d.legW * 1.12,
        tailW: d.tailW + 0.5,
        head: d.head * 1.12,
        ears: d.ears * 0.9,
      };
    },
    neckUp: 2.9,
    neckUpStalk: 0.6,
    neckFwd: 3.4,
    neckW: 4.2,
    skullW: 3.1,
    skullH: 2.8,
    earW: 1.35,
    earTall: 2.7,
    stride: 0.8,
  },
  {
    // Chibi / kawaii: head about as big as the body, stubby legs, round bean body, big eyes.
    ...base,
    id: 'chibi',
    name: 'Chibi',
    dims: (d) => {
      const plump = d.thick - 2.75;
      return {
        ...d,
        bodyHalf: 3.6 + (d.bodyHalf - 6) * 0.5,
        standH: 6.2,
        crouchH: 4,
        thick: 3.5 + plump * 0.6,
        chest: 3.5 + plump * 0.5,
        haunch: 3.8 + plump * 0.5,
        front: [2.3, 2.2, 1.1],
        hind: [2.5, 2.3, 1.5],
        legW: d.legW * 1.35,
        tailSegs: Math.max(4, d.tailSegs - 2),
        tailSeg: 2.0,
        tailW: d.tailW + 1.0,
        head: d.head * 1.85,
        ears: d.ears * 0.85,
      };
    },
    neckUp: 3.6,
    neckUpStalk: 1.6,
    neckFwd: 2.2,
    neckW: 4,
    skullW: 3.0,
    skullH: 2.75,
    muzzle: 0.75,
    earW: 1.3,
    earTall: 2.2,
    eyes: 'big',
    stride: 0.55,
    pawW: 2,
    stripes: true,
  },
  {
    // Soft stylized: one smooth rounded silhouette, chunky legs, bigger head,
    // tall simple eyes. Cosy and readable at small size.
    ...base,
    id: 'soft',
    name: 'Soft',
    dims: (d) => {
      const plump = d.thick - 2.75;
      return {
        ...d,
        bodyHalf: d.bodyHalf * 0.85,
        standH: 8.2,
        crouchH: 5,
        thick: 3.5 + plump * 0.7,
        chest: 3.7 + plump * 0.5,
        haunch: 3.9 + plump * 0.5,
        front: [3.3, 3.1, 1.3],
        hind: [3.5, 3.3, 2.2],
        legW: d.legW * 1.4,
        tailW: d.tailW + 0.9,
        head: d.head * 1.38,
        ears: d.ears * 0.85,
      };
    },
    body: 'capsule',
    neckUp: 3.2,
    neckUpStalk: 1.0,
    neckFwd: 2.8,
    neckW: 5,
    skullW: 3.0,
    skullH: 2.7,
    muzzle: 0.85,
    earW: 1.35,
    earTall: 2.6,
    eyes: 'tall',
    stride: 0.7,
  },
  {
    // Noodle: a long soft body low to the ground, short legs, head flowing
    // straight out of the body, long thick tail. Simple and expressive.
    ...base,
    id: 'noodle',
    name: 'Noodle',
    dims: (d) => {
      const plump = d.thick - 2.75;
      return {
        ...d,
        bodyHalf: d.bodyHalf * 1.05,
        standH: 6.9,
        crouchH: 4.2,
        thick: 3.1 + plump * 0.6,
        chest: 3.2 + plump * 0.5,
        haunch: 3.4 + plump * 0.5,
        front: [2.7, 2.6, 1.2],
        hind: [2.9, 2.7, 1.7],
        legW: d.legW * 1.3,
        tailSegs: d.tailSegs + 1,
        tailW: d.tailW + 0.9,
        head: d.head * 1.3,
        ears: d.ears * 0.8,
      };
    },
    body: 'capsule',
    neckUp: 1.9,
    neckUpStalk: 0.4,
    neckFwd: 3.8,
    neckW: 5.2,
    skullW: 3.1,
    skullH: 2.6,
    muzzle: 0.7,
    earW: 1.3,
    earTall: 2.3,
    eyes: 'tall',
    stride: 0.6,
    stripes: false,
  },
];

export function styleById(id: string): CatStyle {
  return CAT_STYLES.find((s) => s.id === id) ?? CAT_STYLES[0];
}
