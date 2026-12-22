import {
  type Chart,
  type GrahaId,
  type PlanetId,
  PLANETS,
  PLANET_IDS,
  ROMAN,
  SIGNS,
  SIGN_RULERS,
  degInSign,
  delta,
  grahaName,
  nakshatraOf,
  norm,
  signOfHouse,
} from "@/lib/astro";
import {
  ORB,
  type AspectDef,
  type Course,
  type CurrentAspect,
  type MoonNext,
  course,
  currentAspect,
  lastContact,
  moonNextAspect,
} from "@/lib/aspects";
import { DIGNITY_LABELS, DIGNITY_STRENGTH, type Dignity, dignityOf, exchange, isBenefic, isCombust } from "@/lib/dignities";

/**
 * The automatic part of a Prashna reading, on a sidereal (Lahiri),
 * whole-sign chart.
 *
 * Base layer: the sphere asked about gives the house; the house is a sign,
 * so its lord is the lord of that sign; the karaka signifies the matter by
 * nature. What stands in the house and the condition of the lords and the
 * karaka are noted as facts.
 *
 * On top, for a preliminary yes or no: the Tajika aspect between the lord of
 * the lagna and the lord of the house asked about — ithasala (applying, it
 * comes together) or ishrafa (separating, it has passed) — and the third
 * grahas that carry or collect the light (nakta, yamaya). The reading from
 * the books comes on top of all this.
 */

const NAMES = Object.fromEntries(PLANET_IDS.map((p) => [p, PLANETS[p].name])) as Record<PlanetId, string>;

export type Level = "ok" | "warn" | "bad";
export type Consideration = { level: Level; title: string; text: string };

export type PlanetRow = {
  id: GrahaId;
  lon: number;
  speed: number;
  house: number;
  nakshatra: { name: string; pada: number };
  /** Null for Rahu and Ketu: they own no sign here. */
  dignity: Dignity | null;
  benefic: boolean;
  statuses: string[];
};

export type Significator = {
  role: string;
  planet: PlanetId;
  subtitle: string;
  row: PlanetRow;
};

/** A third graha that joins the significators when they do not meet. */
export type Helper = {
  /** translation = nakta, collection = yamaya. */
  kind: "translation" | "collection";
  planet: PlanetId;
  /** Translation: the significator it separates from, then the one it applies to. */
  from: PlanetId;
  to: PlanetId;
  aspect: AspectDef;
};

export type Verdict = { tone: "yes" | "hard" | "no" | "open"; title: string; text: string };

export type Judgement = {
  chart: Chart;
  house: number;
  /** Sign of the house asked about (0 = Aries) and its lord. */
  houseSign: number;
  houseLord: PlanetId;
  lagnaLord: PlanetId;
  moonWaxing: boolean;
  verdict: Verdict;
  /** Base-layer facts and cautions, in reading order. */
  considerations: Consideration[];
  significators: Significator[];
  natural: PlanetId | null;
  /** Grahas standing in the house asked about. */
  occupants: GrahaId[];
  /** Parivartana between the two lords. */
  exchange: boolean;
  main: { now: CurrentAspect | null; course: Course; a: PlanetId; b: PlanetId } | null;
  moonNext: MoonNext;
  helpers: Helper[];
  planets: PlanetRow[];
};

/** Houses 6, 8 and 12: the dusthanas. */
export const DUSTHANA = [6, 8, 12];

const list = (ids: GrahaId[]) => ids.map(grahaName).join(", ");

export function dignityText(row: PlanetRow): string {
  return row.dignity ? DIGNITY_LABELS[row.dignity] : "—";
}

export function judge(chart: Chart, house: number, natural: PlanetId | null): Judgement {
  const pos = (id: PlanetId) => chart.planets.find((p) => p.id === id)!;
  const sun = pos("sun");
  const moon = pos("moon");
  const moonWaxing = norm(moon.lon - sun.lon) < 180;

  const planets: PlanetRow[] = [
    ...chart.planets.map((p): PlanetRow => {
      const statuses: string[] = [];
      if (p.speed < 0) statuses.push("R");
      if (isCombust(p.id, p.lon, p.speed, sun.lon)) statuses.push("сожжён");
      const n = nakshatraOf(p.lon);
      return {
        id: p.id,
        lon: p.lon,
        speed: p.speed,
        house: p.house,
        nakshatra: { name: n.name, pada: n.pada },
        dignity: dignityOf(p.id, p.lon),
        benefic: isBenefic(p.id, moonWaxing),
        statuses,
      };
    }),
    ...chart.nodes.map((nd): PlanetRow => {
      const n = nakshatraOf(nd.lon);
      return {
        id: nd.id,
        lon: nd.lon,
        speed: nd.speed,
        house: nd.house,
        nakshatra: { name: n.name, pada: n.pada },
        dignity: null,
        benefic: false,
        statuses: [],
      };
    }),
  ];
  const row = (id: GrahaId) => planets.find((p) => p.id === id)!;

  const lagnaLord = SIGN_RULERS[chart.ascSign];
  const houseSign = signOfHouse(house, chart.ascSign);
  const houseLord = SIGN_RULERS[houseSign];

  const significators: Significator[] = [
    { role: "Вы", planet: lagnaLord, subtitle: `управитель лагны (I дом, ${SIGNS[chart.ascSign].name})`, row: row(lagnaLord) },
  ];
  if (houseLord !== lagnaLord) {
    significators.push({
      role: "То, о чём спросили",
      planet: houseLord,
      subtitle: `управитель ${ROMAN[house - 1]} дома (${SIGNS[houseSign].name})`,
      row: row(houseLord),
    });
  }
  if (natural && natural !== lagnaLord && natural !== houseLord && natural !== "moon") {
    significators.push({ role: "Карака темы", planet: natural, subtitle: "естественный сигнификатор сферы", row: row(natural) });
  }
  significators.push({
    role: "Ум и ход дела",
    planet: "moon",
    subtitle: natural === "moon" ? "Луна — показатель любого вопроса и карака темы" : "Луна — показатель любого вопроса",
    row: row("moon"),
  });

  /* ---------- base layer: the house, its lord, the karaka ---------- */

  const considerations: Consideration[] = [];
  const occupantsOf = (h: number) => planets.filter((p) => p.house === h).map((p) => p.id);
  const occupants = occupantsOf(house);

  const describeHouse = (h: number, name: string) => {
    const here = occupantsOf(h);
    const good = here.filter((id) => row(id).benefic);
    const bad = here.filter((id) => !row(id).benefic);
    const sign = SIGNS[signOfHouse(h, chart.ascSign)].name;
    if (!here.length) {
      considerations.push({ level: "ok", title: `${name} пуст`, text: `В ${ROMAN[h - 1]} доме (${sign}) нет планет: о сфере судим по его управителю.` });
      return;
    }
    if (good.length) {
      considerations.push({ level: "ok", title: `Благотворные в ${ROMAN[h - 1]} доме`, text: `${list(good)} в ${ROMAN[h - 1]} доме (${sign}) ${good.length > 1 ? "поддерживают" : "поддерживает"} эту сферу.` });
    }
    if (bad.length) {
      considerations.push({ level: "warn", title: `Вредители в ${ROMAN[h - 1]} доме`, text: `${list(bad)} в ${ROMAN[h - 1]} доме (${sign}) ${bad.length > 1 ? "приносят" : "приносит"} в эту сферу напряжение и задержки.` });
    }
  };

  const describeLord = (id: PlanetId, who: string) => {
    const r = row(id);
    const dignity = r.dignity!;
    const combust = r.statuses.includes("сожжён");
    const dusthana = DUSTHANA.includes(r.house);
    const level: Level = combust ? "bad" : DIGNITY_STRENGTH[dignity] === "weak" || dusthana ? "warn" : "ok";
    const label = DIGNITY_LABELS[dignity];
    const notes = [label[0].toUpperCase() + label.slice(1)];
    if (combust) notes.push("сожжён Солнцем");
    if (r.statuses.includes("R")) notes.push("ретрограден");
    considerations.push({
      level,
      title: `${who}: ${NAMES[id]}`,
      text: `${notes.join(", ")}, ${ROMAN[r.house - 1]} дом${dusthana ? " (дустхана)" : ""}. ${
        level === "ok" ? "Показатель в силе." : level === "bad" ? "Показатель бессилен: не видит ситуацию или не может действовать." : "Показатель ослаблен."
      }`,
    });
  };

  describeHouse(house, house === 1 ? "I дом" : `${ROMAN[house - 1]} дом — дом вопроса —`);
  if (house !== 1) describeHouse(1, "I дом");
  describeLord(lagnaLord, "Управитель лагны");
  if (houseLord !== lagnaLord) describeLord(houseLord, `Управитель ${ROMAN[house - 1]} дома`);
  if (natural && natural !== lagnaLord && natural !== houseLord) describeLord(natural, "Карака темы");

  const mr = row("moon");
  const moonDusthana = DUSTHANA.includes(mr.house);
  considerations.push({
    level: moonDusthana || !moonWaxing ? "warn" : "ok",
    title: `Луна ${moonWaxing ? "растущая" : "убывающая"}, ${ROMAN[mr.house - 1]} дом`,
    text: `Накшатра ${mr.nakshatra.name}, пада ${mr.nakshatra.pada}. ${
      moonDusthana
        ? "Луна в дустхане: спрашивающий встревожен, ум не на месте."
        : moonWaxing
          ? "Растущая Луна благотворна: ум собран."
          : "Убывающая Луна слабее: сил на дело меньше."
    }`,
  });

  const swap = exchange(lagnaLord, row(lagnaLord).lon, houseLord, row(houseLord).lon);
  if (swap) {
    considerations.push({ level: "ok", title: "Обмен знаками (паривартана)", text: `${NAMES[lagnaLord]} и ${NAMES[houseLord]} стоят в знаках друг друга: прочная связь между вами и предметом вопроса.` });
  }

  /* ---------- helpers: nakta and yamaya ---------- */

  const helpers: Helper[] = [];
  if (lagnaLord !== houseLord) {
    const A = pos(lagnaLord);
    const B = pos(houseLord);
    for (const p of chart.planets) {
      if (p.id === lagnaLord || p.id === houseLord) continue;
      // Nakta: a faster graha separates from one significator and applies
      // to the other, carrying the light between them.
      if (Math.abs(p.speed) > Math.abs(A.speed) && Math.abs(p.speed) > Math.abs(B.speed)) {
        const last = lastContact(p.id, chart.date, [lagnaLord, houseLord]);
        for (const [from, to] of [[lagnaLord, houseLord], [houseLord, lagnaLord]] as const) {
          if (last?.planet !== from) continue;
          const still = Math.abs(delta(pos(from).lon, p.lon));
          const sep = Math.min(...[0, 60, 90, 120, 180].map((a) => Math.abs(still - a)));
          if (sep > ORB[p.id]) continue;
          const next = course(p.id, to, chart.date, NAMES);
          if (next.perfection && !next.refranation) {
            helpers.push({ kind: "translation", planet: p.id, from, to, aspect: next.perfection.aspect });
          }
        }
      }
      // Yamaya: both significators apply to a slower graha.
      if (Math.abs(p.speed) < Math.abs(A.speed) && Math.abs(p.speed) < Math.abs(B.speed)) {
        const ca = course(lagnaLord, p.id, chart.date, NAMES);
        const cb = course(houseLord, p.id, chart.date, NAMES);
        if (ca.perfection && !ca.refranation && cb.perfection && !cb.refranation) {
          helpers.push({ kind: "collection", planet: p.id, from: lagnaLord, to: houseLord, aspect: ca.perfection.aspect });
        }
      }
    }
  }

  /* ---------- the main aspect: ithasala or ishrafa ---------- */

  let main: Judgement["main"] = null;
  let verdict: Verdict;

  if (lagnaLord === houseLord) {
    verdict = {
      tone: "open",
      title: "Один управитель на двоих",
      text: `${NAMES[lagnaLord]} управляет и лагной, и домом вопроса: вы и предмет вопроса связаны одной планетой. Ответ ищут по её силе, по Луне и по тому, что стоит в доме вопроса.`,
    };
  } else {
    const now = currentAspect(lagnaLord, houseLord, chart.date);
    const c = course(lagnaLord, houseLord, chart.date, NAMES);
    main = { now, course: c, a: lagnaLord, b: houseLord };

    const pair = `${NAMES[lagnaLord]} и ${NAMES[houseLord]}`;
    const soft = swap ? "; обмен знаками смягчает аспект" : "";
    const purna = !!now && Math.floor(degInSign(row(lagnaLord).lon)) === Math.floor(degInSign(row(houseLord).lon));
    if (purna && now) {
      const { aspect } = now;
      verdict =
        aspect.tone === "good"
          ? { tone: "yes", title: "Скорее «да»", text: `${pair} в точном аспекте «${aspect.name}» (пурна итхасала): стороны уже сошлись.` }
          : aspect.tone === "hard"
            ? { tone: swap ? "yes" : "hard", title: "«Да», но через трудности", text: `${pair} в точном квадрате: результат есть, но с препятствиями${soft}.` }
            : { tone: swap ? "hard" : "no", title: "Скорее «нет» — или с сожалением", text: `${pair} в точной оппозиции: стороны встретились, но в противостоянии${soft}.` };
    } else if (c.refranation) {
      verdict = {
        tone: "no",
        title: "Скорее «нет» — итхасала срывается",
        text: `${pair} идут к аспекту, но он не становится точным: одна из планет раньше уходит в ретроград. Дело подходит к развязке и срывается.${c.perfection ? " Позже планеты всё же сходятся — к теме, возможно, придётся вернуться." : ""}`,
      };
    } else if (c.perfection) {
      const { aspect } = c.perfection;
      if (aspect.tone === "good") {
        verdict = { tone: "yes", title: "Скорее «да»", text: `Итхасала: ${pair} сходятся в аспекте «${aspect.name}» — дело складывается.` };
      } else if (aspect.tone === "hard") {
        verdict = { tone: swap ? "yes" : "hard", title: "«Да», но через трудности", text: `Итхасала через квадрат: ${pair} сходятся, но с препятствиями и задержками${soft}.` };
      } else {
        verdict = {
          tone: swap ? "hard" : "no",
          title: swap ? "Возможно — но с сожалением" : "Скорее «нет» — или с сожалением",
          text: `Итхасала через оппозицию: ${pair} встречаются, но в противостоянии, и итог редко радует${soft}.`,
        };
      }
    } else if (helpers.length) {
      const h = helpers[0];
      verdict =
        h.kind === "translation"
          ? {
              tone: "yes",
              title: "«Да», через посредника",
              text: `${pair} не сходятся напрямую, но ${NAMES[h.planet]} переносит свет от ${PLANETS[h.from].gen} к ${PLANETS[h.to].gen} (накта): дело может сложиться через третье лицо.`,
            }
          : {
              tone: "yes",
              title: "«Да», через третью сторону",
              text: `${pair} не сходятся напрямую, но оба приходят к аспекту с ${PLANETS[h.planet].gen} (ямая): дело решается через кого-то более весомого.`,
            };
    } else if (now && !now.applying) {
      verdict = { tone: "no", title: "Момент, похоже, прошёл", text: `Ишрафа: ${pair} в аспекте «${now.aspect.name}», но он уже расходится — главное событие позади.` };
    } else {
      verdict = {
        tone: "no",
        title: "Скорее «нет» — управители не сходятся",
        text: `${pair} не приходят к точному аспекту, пока остаются в своих знаках, и посредника, который связал бы их, в карте нет.`,
      };
    }
  }

  // Helpers matter only when the lords do not meet on their own.
  const direct = !!main && (!!main.course.perfection || main.course.refranation || (!!main.now && Math.floor(degInSign(row(main.a).lon)) === Math.floor(degInSign(row(main.b).lon))));
  if (direct) helpers.length = 0;

  return {
    chart,
    house,
    houseSign,
    houseLord,
    lagnaLord,
    moonWaxing,
    verdict,
    considerations,
    significators,
    natural,
    occupants,
    exchange: swap,
    main,
    moonNext: moonNextAspect(chart.date),
    helpers,
    planets,
  };
}
