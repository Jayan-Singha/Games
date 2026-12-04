export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimeOfDay = 'day' | 'night';
export type SceneryId = 'glade' | 'pond' | 'ridge' | 'brook';

export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const TIMES: TimeOfDay[] = ['day', 'night'];
export const SCENERIES: SceneryId[] = ['glade', 'pond', 'ridge', 'brook'];

export const SCENERY_NAMES: Record<SceneryId, string> = {
  glade: 'Old Oak Glade',
  pond: 'Willow Pond',
  ridge: 'Pine Ridge',
  brook: 'Birch Brook',
};

export interface SceneryState {
  scene: SceneryId;
  season: Season;
  time: TimeOfDay;
}

/** Season from the real date, flipped for the southern hemisphere (worked out from the time zone). */
export function currentSeason(date = new Date()): Season {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const south = /^(Australia|Antarctica|Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Noumea)|America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|Lima|La_Paz)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Gaborone|Lusaka|Maseru|Mbabane)|Indian\/(Mauritius|Reunion|Antananarivo))/.test(tz);
  const m = date.getMonth(); // 0 = Jan
  const north: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  const s = north[m];
  if (!south) return s;
  return ({ winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' } as const)[s];
}

export function currentTime(date = new Date()): TimeOfDay {
  const h = date.getHours();
  return h >= 6 && h < 19 ? 'day' : 'night';
}
