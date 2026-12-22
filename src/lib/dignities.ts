import { type GrahaId, type PlanetId, SIGN_RULERS, degInSign, delta, signIndex } from "@/lib/astro";

/**
 * Dignity of a graha by sign, the Parashari way: exaltation, moolatrikona,
 * own sign, the sign of a friend, a neutral or an enemy (natural
 * relationships), debilitation. Plus combustion and natural benefics and
 * malefics.
 */

/** Exaltation sign (0 = Aries). Debilitation is the opposite sign. */
const EXALTATION: Record<PlanetId, number> = {
  sun: 0, moon: 1, mercury: 5, venus: 11, mars: 9, jupiter: 3, saturn: 6,
};

/** Moolatrikona: sign and degree range [from, to). */
const MOOLATRIKONA: Record<PlanetId, [number, number, number]> = {
  sun: [4, 0, 20],
  moon: [1, 3, 30],
  mercury: [5, 15, 20],
  venus: [6, 0, 15],
  mars: [0, 0, 12],
  jupiter: [8, 0, 10],
  saturn: [10, 0, 20],
};

/** Natural relationships (naisargika maitri): friends and enemies; the rest are neutral. */
const FRIENDS: Record<PlanetId, PlanetId[]> = {
  sun: ["moon", "mars", "jupiter"],
  moon: ["sun", "mercury"],
  mars: ["sun", "moon", "jupiter"],
  mercury: ["sun", "venus"],
  jupiter: ["sun", "moon", "mars"],
  venus: ["mercury", "saturn"],
  saturn: ["mercury", "venus"],
};
const ENEMIES: Record<PlanetId, PlanetId[]> = {
  sun: ["venus", "saturn"],
  moon: [],
  mars: ["mercury"],
  mercury: ["moon"],
  jupiter: ["mercury", "venus"],
  venus: ["sun", "moon"],
  saturn: ["sun", "moon", "mars"],
};

export type Dignity = "exalted" | "moolatrikona" | "own" | "friend" | "neutral" | "enemy" | "debilitated";

export const DIGNITY_LABELS: Record<Dignity, string> = {
  exalted: "экзальтация",
  moolatrikona: "мулатрикона",
  own: "собственный знак",
  friend: "знак друга",
  neutral: "нейтральный знак",
  enemy: "знак врага",
  debilitated: "падение",
};

/** Strong, middling or weak, for the notes and the verdict. */
export const DIGNITY_STRENGTH: Record<Dignity, "strong" | "mid" | "weak"> = {
  exalted: "strong", moolatrikona: "strong", own: "strong", friend: "mid", neutral: "mid", enemy: "weak", debilitated: "weak",
};

export function relation(of: PlanetId, to: PlanetId): "friend" | "neutral" | "enemy" {
  if (FRIENDS[of].includes(to)) return "friend";
  if (ENEMIES[of].includes(to)) return "enemy";
  return "neutral";
}

export function dignityOf(id: PlanetId, lon: number): Dignity {
  const sign = signIndex(lon);
  const deg = degInSign(lon);
  const [mtSign, from, to] = MOOLATRIKONA[id];
  // The Moon (Taurus) and Mercury (Virgo) have exaltation and moolatrikona in
  // one sign: exalted up to where the moolatrikona begins.
  if (EXALTATION[id] === sign && !(mtSign === sign && deg >= from)) return "exalted";
  if ((EXALTATION[id] + 6) % 12 === sign) return "debilitated";
  if (mtSign === sign && deg >= from && deg < to) return "moolatrikona";
  const lord = SIGN_RULERS[sign];
  if (lord === id) return "own";
  return relation(id, lord);
}

/** Combustion orbs from the Sun; Mercury and Venus have smaller ones when retrograde. */
const COMBUST: Partial<Record<PlanetId, [number, number]>> = {
  moon: [12, 12], mars: [17, 17], mercury: [14, 12], jupiter: [11, 11], venus: [10, 8], saturn: [15, 15],
};

export function isCombust(id: PlanetId, lon: number, speed: number, sunLon: number): boolean {
  const orb = COMBUST[id];
  if (!orb) return false;
  return Math.abs(delta(lon, sunLon)) < (speed < 0 ? orb[1] : orb[0]);
}

/**
 * Natural benefics and malefics. The Moon is a benefic when waxing; Mercury
 * is counted a benefic here (a malefic only when joined by malefics, which
 * the reading weighs).
 */
export function isBenefic(id: GrahaId, moonWaxing: boolean): boolean {
  if (id === "jupiter" || id === "venus" || id === "mercury") return true;
  if (id === "moon") return moonWaxing;
  return false;
}

/** Parivartana: each stands in the other's sign. */
export function exchange(a: PlanetId, aLon: number, b: PlanetId, bLon: number): boolean {
  return a !== b && SIGN_RULERS[signIndex(aLon)] === b && SIGN_RULERS[signIndex(bLon)] === a;
}
