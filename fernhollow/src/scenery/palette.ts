// Colour palettes for every season and time of day. All scenery and terrain
// draw through these, so a new season or a dusk palette is one table away.
import { mix } from '../art/pixel';
import type { Season, TimeOfDay } from './types';

export interface Palette {
  season: Season;
  time: TimeOfDay;
  sky: [string, string, string, string];
  far: [string, string, string];
  leaf: [string, string, string]; // light, mid, dark
  leafAccent: string[]; // blossoms / autumn mixes
  pine: [string, string, string];
  trunk: [string, string];
  birch: [string, string];
  grass: [string, string, string]; // light, mid, dark
  dirt: [string, string, string];
  rock: [string, string, string];
  water: [string, string, string]; // light, mid, dark
  snow: [string, string, string];
  flowers: string[];
  mushroom: string;
  sun: string;
  /** Snow on the ground and branches? */
  snowy: boolean;
  /** Deciduous trees bare? */
  bare: boolean;
  /** Water frozen? */
  frozen: boolean;
}

type Base = Omit<Palette, 'season' | 'time' | 'sun'>;

const COMMON = {
  trunk: ['#6e4c34', '#4b3325'] as [string, string],
  birch: ['#ece6da', '#3b3430'] as [string, string],
  dirt: ['#8a6440', '#6c4a2f', '#4c3322'] as [string, string, string],
  rock: ['#a5a69c', '#83857d', '#5f615b'] as [string, string, string],
  snow: ['#f6f9fc', '#d9e4ef', '#b2c3d8'] as [string, string, string],
  mushroom: '#d4573c',
};

const SEASON_BASE: Record<Season, Base> = {
  spring: {
    ...COMMON,
    sky: ['#79bfe6', '#9dd2ec', '#c3e5ee', '#e5f3e2'],
    far: ['#a9cba1', '#8fb98a', '#76a477'],
    leaf: ['#a8d461', '#74ad45', '#4b8136'],
    leafAccent: ['#f4bccd', '#fbe3ea'],
    pine: ['#5f9a5a', '#43784a', '#2f5a3b'],
    grass: ['#a6d65e', '#7dbb4c', '#4f8a37'],
    water: ['#8fd0e6', '#5aa8cc', '#3b7ea8'],
    flowers: ['#f7e27a', '#f4bccd', '#ffffff', '#b9a3ea'],
    snowy: false, bare: false, frozen: false,
  },
  summer: {
    ...COMMON,
    sky: ['#4ea4df', '#78bde8', '#a7d5ee', '#d9eeee'],
    far: ['#96bba3', '#78a48a', '#5f8c72'],
    leaf: ['#79b447', '#4f8c34', '#305f27'],
    leafAccent: ['#8cc251'],
    pine: ['#4b8550', '#356a40', '#244d31'],
    grass: ['#8ac84e', '#5ea33a', '#3d7a2c'],
    water: ['#7cc8e0', '#4b9cc6', '#2f6f9c'],
    flowers: ['#f7d74a', '#ffffff', '#f29a4a', '#e0607a'],
    snowy: false, bare: false, frozen: false,
  },
  autumn: {
    ...COMMON,
    sky: ['#86b4d6', '#a9c8db', '#d8d6c2', '#f2d8ad'],
    far: ['#c8b393', '#b29a7a', '#94806a'],
    leaf: ['#f2b443', '#d9692c', '#a43e28'],
    leafAccent: ['#f2d35b', '#c4492c', '#8f3a2a'],
    pine: ['#5a7f52', '#3f6243', '#2c4733'],
    grass: ['#c9b65a', '#a49a48', '#77713a'],
    water: ['#8fbfd0', '#5f97b4', '#3f6f8f'],
    flowers: ['#f2d35b', '#d9692c'],
    snowy: false, bare: false, frozen: false,
  },
  winter: {
    ...COMMON,
    sky: ['#9fb8cf', '#bccddd', '#d6e0e8', '#ebf0f4'],
    far: ['#c7d2de', '#adbccc', '#93a5b9'],
    leaf: ['#8a7a6a', '#6e5d4f', '#544538'],
    leafAccent: [],
    pine: ['#4b7563', '#355a4c', '#25423a'],
    grass: ['#f6f9fc', '#d9e4ef', '#b2c3d8'],
    water: ['#e3eff6', '#c3dbe8', '#9dbdd3'],
    flowers: [],
    snowy: true, bare: true, frozen: true,
  },
};

const NIGHT_SKY: [string, string, string, string] = ['#0b1230', '#121d45', '#1d2b5a', '#2a3a6a'];
const NIGHT = '#141c3c';

/** Darken and cool a colour for moonlight. */
export function nightify(c: string, amount = 0.6) {
  return mix(c, NIGHT, amount);
}

export function makePalette(season: Season, time: TimeOfDay): Palette {
  const b = SEASON_BASE[season];
  if (time === 'day') {
    return { ...b, season, time, sun: season === 'autumn' ? '#ffe3a0' : '#fff4c4' } as Palette;
  }
  const n = (c: string) => nightify(c, season === 'winter' ? 0.5 : 0.6);
  const map3 = (a: string[]) => a.map(n) as [string, string, string];
  return {
    ...b,
    season,
    time,
    sky: season === 'winter' ? ['#101a3a', '#18264f', '#24365f', '#33466f'] : NIGHT_SKY,
    far: (season === 'winter' ? ['#3a4a6a', '#33425f', '#2b3854'] : ['#2a3858', '#23304c', '#1d2842']) as [string, string, string],
    leaf: map3(b.leaf),
    leafAccent: b.leafAccent.map(n),
    pine: map3(b.pine),
    trunk: b.trunk.map(n) as [string, string],
    birch: [n(b.birch[0]), n(b.birch[1])],
    grass: map3(b.grass),
    dirt: map3(b.dirt),
    rock: map3(b.rock),
    water: map3(b.water),
    snow: [nightify(b.snow[0], 0.42), nightify(b.snow[1], 0.48), nightify(b.snow[2], 0.52)],
    flowers: b.flowers.map((f) => nightify(f, 0.45)),
    mushroom: nightify(b.mushroom, 0.45),
    sun: '#f4f1dc',
  };
}
