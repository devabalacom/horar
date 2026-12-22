import { Body, Ecliptic, EclipticGeoMoon, GeoVector, MakeTime, SiderealTime, e_tilt } from "astronomy-engine";

/**
 * The chart for the moment of the question, cast the Vedic way, to match the
 * books the readings rest on (Tolmachev's Prashna practicums, Agarwal) and
 * the reference program J108:
 *
 * - sidereal zodiac, Lahiri (Chitrapaksha) ayanamsa — no other ayanamsa;
 * - whole-sign houses: the sign of the ascendant is house I, the next sign
 *   house II and so on; there are no cusps;
 * - the seven grahas plus Rahu and Ketu.
 */

export const SIGNS = [
  { name: "Овен", gen: "Овна", glyph: "♈" },
  { name: "Телец", gen: "Тельца", glyph: "♉" },
  { name: "Близнецы", gen: "Близнецов", glyph: "♊" },
  { name: "Рак", gen: "Рака", glyph: "♋" },
  { name: "Лев", gen: "Льва", glyph: "♌" },
  { name: "Дева", gen: "Девы", glyph: "♍" },
  { name: "Весы", gen: "Весов", glyph: "♎" },
  { name: "Скорпион", gen: "Скорпиона", glyph: "♏" },
  { name: "Стрелец", gen: "Стрельца", glyph: "♐" },
  { name: "Козерог", gen: "Козерога", glyph: "♑" },
  { name: "Водолей", gen: "Водолея", glyph: "♒" },
  { name: "Рыбы", gen: "Рыб", glyph: "♓" },
] as const;

/** The seven grahas that rule signs and make aspects. */
export type PlanetId = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn";

export const PLANET_IDS: PlanetId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];

export const PLANETS: Record<PlanetId, { name: string; gen: string; glyph: string; body: Body }> = {
  sun: { name: "Солнце", gen: "Солнца", glyph: "☉", body: Body.Sun },
  moon: { name: "Луна", gen: "Луны", glyph: "☽", body: Body.Moon },
  mercury: { name: "Меркурий", gen: "Меркурия", glyph: "☿", body: Body.Mercury },
  venus: { name: "Венера", gen: "Венеры", glyph: "♀", body: Body.Venus },
  mars: { name: "Марс", gen: "Марса", glyph: "♂", body: Body.Mars },
  jupiter: { name: "Юпитер", gen: "Юпитера", glyph: "♃", body: Body.Jupiter },
  saturn: { name: "Сатурн", gen: "Сатурна", glyph: "♄", body: Body.Saturn },
};

/** Rahu and Ketu: grahas of the chart, but they rule no sign here. */
export type NodeId = "rahu" | "ketu";
export const NODES: Record<NodeId, { name: string; gen: string; glyph: string }> = {
  rahu: { name: "Раху", gen: "Раху", glyph: "☊" },
  ketu: { name: "Кету", gen: "Кету", glyph: "☋" },
};
export type GrahaId = PlanetId | NodeId;
export const grahaName = (id: GrahaId) => (id === "rahu" || id === "ketu" ? NODES[id].name : PLANETS[id].name);
export const grahaGen = (id: GrahaId) => (id === "rahu" || id === "ketu" ? NODES[id].gen : PLANETS[id].gen);
export const grahaGlyph = (id: GrahaId) => (id === "rahu" || id === "ketu" ? NODES[id].glyph : PLANETS[id].glyph);

/**
 * Which lunar node: "mean" or "true" (osculating). J108 uses the true node
 * by default; with the mean one Rahu lands in another sign in about 3% of
 * moments.
 */
export const NODE_KIND: "mean" | "true" = "true";

/**
 * Whether planet positions are corrected for annual aberration. J108 takes
 * them without it (with it the Sun is ~20″ off J108), so it is off. Light
 * time is applied either way.
 */
const ABERRATION = false;

/** Sign rulers, Aries to Pisces. */
export const SIGN_RULERS: PlanetId[] = [
  "mars", "venus", "mercury", "moon", "sun", "mercury",
  "venus", "mars", "jupiter", "saturn", "saturn", "jupiter",
];

export const NAKSHATRAS = [
  "Ашвини", "Бхарани", "Криттика", "Рохини", "Мригашира", "Ардра", "Пунарвасу", "Пушья", "Ашлеша",
  "Магха", "Пурва-пхалгуни", "Уттара-пхалгуни", "Хаста", "Читра", "Свати", "Вишакха", "Анурадха", "Джйештха",
  "Мула", "Пурва-ашадха", "Уттара-ашадха", "Шравана", "Дхаништха", "Шатабхиша", "Пурва-бхадрапада", "Уттара-бхадрапада", "Ревати",
] as const;

/** Nakshatra (1–27 by index) and pada (1–4) of a sidereal longitude. */
export function nakshatraOf(lon: number): { name: string; index: number; pada: number } {
  const span = 360 / 27;
  const index = Math.floor(norm(lon) / span);
  const pada = Math.floor((norm(lon) % span) / (span / 4)) + 1;
  return { name: NAKSHATRAS[index], index, pada };
}

export type PlanetPosition = {
  id: PlanetId;
  /** Sidereal longitude. */
  lon: number;
  /** Degrees per day; negative when retrograde. */
  speed: number;
  /** Whole-sign house: counted in signs from the sign of the ascendant. */
  house: number;
};

export type NodePosition = { id: NodeId; lon: number; speed: number; house: number };

export type Chart = {
  date: Date;
  lat: number;
  lng: number;
  tz: string;
  /** Lahiri ayanamsa at the moment, degrees. */
  ayanamsa: number;
  /** Sidereal ascendant (lagna), degrees. */
  asc: number;
  /** Sign of the ascendant, 0 = Aries: house I. */
  ascSign: number;
  planets: PlanetPosition[];
  nodes: NodePosition[];
};

const rad = Math.PI / 180;
export const norm = (deg: number) => ((deg % 360) + 360) % 360;
/** Signed shortest difference b − a, in (−180, 180]. */
export const delta = (a: number, b: number) => ((b - a + 540) % 360) - 180;

const julianDay = (date: Date) => date.getTime() / 86_400_000 + 2440587.5;

/**
 * Lahiri (Chitrapaksha) ayanamsa: 23°14′43.9″ at JD 2435553.5 (21 March
 * 1956), the value Swiss Ephemeris uses, carried by IAU 2006 general
 * precession, plus nutation in longitude — so it is subtracted from true
 * longitudes of date. Gives 23°51′25″ at J2000, as the Indian Ephemeris.
 */
export function ayanamsa(date: Date): number {
  const precession = (T: number) => 5028.796195 * T + 1.1054348 * T * T; // arcsec
  const T = (julianDay(date) - 2451545) / 36525;
  const T0 = (2435553.5 - 2451545) / 36525;
  const nutation = e_tilt(MakeTime(date)).dpsi; // arcsec
  return 23.245524743 + (precession(T) - precession(T0) + nutation) / 3600;
}

/** Constant of annual aberration, arcsec. */
const KAPPA = 20.49552;

function tropicalLongitude(id: PlanetId, date: Date): number {
  if (id === "moon") {
    // The lunar theory gives the apparent Moon, annual aberration included;
    // take it out the classical way: Δλ = −κ·cos(λ☉ − λ) / cos β.
    const m = EclipticGeoMoon(MakeTime(date));
    if (ABERRATION) return m.lon;
    const sun = Ecliptic(GeoVector(Body.Sun, date, true)).elon;
    const aberration = (-KAPPA * Math.cos((sun - m.lon) * rad)) / Math.cos(m.lat * rad) / 3600;
    return norm(m.lon - aberration);
  }
  return Ecliptic(GeoVector(PLANETS[id].body, date, ABERRATION)).elon;
}

/** Sidereal longitude of a graha. */
export function longitude(id: PlanetId, date: Date): number {
  return norm(tropicalLongitude(id, date) - ayanamsa(date));
}

export function speedOf(id: PlanetId, date: Date): number {
  const half = 6 * 3600_000;
  return delta(longitude(id, new Date(date.getTime() - half)), longitude(id, new Date(date.getTime() + half))) * 2;
}

/** Mean lunar node, tropical (Meeus, ch. 47). */
function meanNode(date: Date): number {
  const T = (julianDay(date) - 2451545.0) / 36525;
  return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441);
}

/** True (osculating) lunar node, tropical: the node of the Moon's instantaneous orbit. */
function trueNode(date: Date): number {
  const vec = (d: Date) => {
    const m = EclipticGeoMoon(MakeTime(d));
    const cl = Math.cos(m.lat * rad);
    return [m.dist * cl * Math.cos(m.lon * rad), m.dist * cl * Math.sin(m.lon * rad), m.dist * Math.sin(m.lat * rad)];
  };
  const dt = 3600_000;
  const a = vec(new Date(date.getTime() - dt));
  const r = vec(date);
  const b = vec(new Date(date.getTime() + dt));
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const hx = r[1] * v[2] - r[2] * v[1];
  const hy = r[2] * v[0] - r[0] * v[2];
  return norm(Math.atan2(hx, -hy) / rad);
}

/** Sidereal longitude of Rahu; Ketu is opposite. */
export function rahuLongitude(date: Date, kind: "mean" | "true" = NODE_KIND): number {
  const tropical = kind === "true" ? trueNode(date) : meanNode(date);
  return norm(tropical - ayanamsa(date));
}

/** Tropical ascendant from the local sidereal time. */
function tropicalAscendant(date: Date, lat: number, lng: number): number {
  const eps = e_tilt(MakeTime(date)).tobl * rad;
  const ramc = norm(SiderealTime(date) * 15 + lng) * rad;
  const phi = lat * rad;
  return norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) / rad);
}

/** Whole-sign house of a sidereal longitude, for a given sign of the ascendant. */
export function houseOf(lon: number, ascSign: number): number {
  return ((signIndex(lon) - ascSign + 12) % 12) + 1;
}

/** Sign (0 = Aries) that occupies a whole-sign house. */
export function signOfHouse(house: number, ascSign: number): number {
  return (ascSign + house - 1) % 12;
}

export function castChart(date: Date, lat: number, lng: number, tz: string): Chart {
  const ay = ayanamsa(date);
  const asc = norm(tropicalAscendant(date, lat, lng) - ay);
  const ascSign = signIndex(asc);

  const planets = PLANET_IDS.map((id) => {
    const lon = longitude(id, date);
    return { id, lon, speed: speedOf(id, date), house: houseOf(lon, ascSign) };
  });

  const rahu = rahuLongitude(date);
  const half = 12 * 3600_000;
  const nodeSpeed = delta(rahuLongitude(new Date(date.getTime() - half)), rahuLongitude(new Date(date.getTime() + half)));
  const ketu = norm(rahu + 180);
  const nodes: NodePosition[] = [
    { id: "rahu", lon: rahu, speed: nodeSpeed, house: houseOf(rahu, ascSign) },
    { id: "ketu", lon: ketu, speed: nodeSpeed, house: houseOf(ketu, ascSign) },
  ];

  return { date, lat, lng, tz, ayanamsa: ay, asc, ascSign, planets, nodes };
}

export function signIndex(lon: number): number {
  return Math.floor(norm(lon) / 30);
}

export function degInSign(lon: number): number {
  return norm(lon) % 30;
}

/** 14°23′ Скорпиона */
export function formatPosition(lon: number): string {
  const inSign = degInSign(lon);
  // Truncated, not rounded, as Jyotish programs print it: 29°59.7′ stays 29°59′.
  const deg = Math.floor(inSign);
  const min = Math.floor((inSign - deg) * 60);
  return `${deg}°${String(min).padStart(2, "0")}′ ${SIGNS[signIndex(lon)].gen}`;
}

export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** 24°14′03″ — for the ayanamsa. */
export function formatDms(deg: number): string {
  const total = Math.round(deg * 3600);
  const d = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${d}°${String(m).padStart(2, "0")}′${String(s).padStart(2, "0")}″`;
}

/* ---------- time zones ---------- */

type LocalParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The wall-clock reading of an instant in a time zone. */
export function localParts(date: Date, tz: string): LocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return {
    year: +parts.year,
    month: +parts.month,
    day: +parts.day,
    hour: +parts.hour,
    minute: +parts.minute,
    weekday: WEEKDAYS.indexOf(parts.weekday),
  };
}

/** The instant a wall-clock time in a time zone stands for. */
export function zonedToDate(year: number, month: number, day: number, hour: number, minute: number, tz: string): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const offsetAt = (t: number) => {
    const p = localParts(new Date(t), tz);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 60_000) * 60_000;
  };
  let t = wall - offsetAt(wall);
  const second = offsetAt(t);
  if (wall - second !== t) t = wall - second;
  return new Date(t);
}
