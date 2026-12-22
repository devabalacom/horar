import { createHash } from "node:crypto";
import { z } from "zod";
import { PLANETS, ROMAN, SIGNS, formatDms, formatPosition, grahaName, zonedToDate, castChart } from "@/lib/astro";
import { DUSTHANA, type Judgement, dignityText, judge } from "@/lib/judgement";
import { HOUSE_MEANINGS, findTopic } from "@/lib/topics";

/**
 * The server never trusts a chart sent by the browser: it gets the same
 * inputs the page has (topic, moment, place) and casts the chart again with
 * the very same code in src/lib. What goes to the model and into the cache
 * key is therefore exactly what the page shows.
 */

const validTz = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const chartRequest = z
  .object({
    category: z.string().max(40),
    topic: z.string().max(40),
    house: z.number().int().min(1).max(12),
    year: z.number().int().min(1900).max(2100),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    tz: z.string().max(64).refine(validTz, "unknown time zone"),
    city: z.string().max(120).default(""),
    question: z.string().max(600).default(""),
  })
  .strict();

export type ChartRequest = z.infer<typeof chartRequest>;

/**
 * Question areas. Books are tagged with them at ingest; a reading searches
 * the books of its area plus the "general" ones.
 */
export const AREAS = ["general", "work", "money", "health", "love", "move"] as const;
export type Area = (typeof AREAS)[number];

const CATEGORY_AREA: Record<string, Area> = { work: "work", money: "money", love: "love", move: "move" };

/** For a custom question the house decides the area. */
const HOUSE_AREA: Record<number, Area> = {
  1: "general", 2: "money", 3: "move", 4: "move", 5: "love", 6: "health",
  7: "love", 8: "money", 9: "move", 10: "work", 11: "general", 12: "health",
};

export type Cast = {
  req: ChartRequest;
  key: string;
  area: Area;
  judgement: Judgement;
  title: string;
  topicText: string;
};

export function cast(req: ChartRequest): Cast {
  const found = findTopic(req.category, req.topic);
  // A known topic fixes its house; only "custom" lets the asker pick one.
  const house = found ? found.topic.house : req.house;
  const date = zonedToDate(req.year, req.month, req.day, req.hour, req.minute, req.tz);
  const chart = castChart(date, req.lat, req.lng, req.tz);
  const judgement = judge(chart, house, found?.topic.natural ?? null);
  const question = req.question.trim().replace(/\s+/g, " ");

  const key = createHash("sha256")
    .update(
      JSON.stringify([
        // Bumped when the chart is cast by different rules, so readings of
        // the old chart are not served from the cache.
        "sidereal-lahiri-whole-sign-v2-true-node-no-aberration",
        found ? `${req.category}/${req.topic}` : `house/${house}`,
        date.toISOString(),
        req.lat.toFixed(2),
        req.lng.toFixed(2),
        question.toLowerCase(),
      ]),
    )
    .digest("hex")
    .slice(0, 32);

  return {
    req: { ...req, house, question },
    key,
    area: (found && CATEGORY_AREA[found.category.id]) || HOUSE_AREA[house],
    judgement,
    title: found ? found.topic.title : `Вопрос к ${ROMAN[house - 1]} дому`,
    topicText: found ? found.topic.text : HOUSE_MEANINGS[house],
  };
}

const name = (p: keyof typeof PLANETS) => PLANETS[p].name;

/** The chart written out for the model: facts only, already computed. */
export function dossier(c: Cast): string {
  const { judgement: j, req } = c;
  const { chart } = j;
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = new Intl.DateTimeFormat("ru-RU", {
    timeZone: req.tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
  const local = (d: Date) => fmt.format(d);
  const lines: string[] = [];

  lines.push("Карта: сидерический зодиак, аянамша Лахири, дома целыми знаками (знак = дом), без куспидов.");
  lines.push(`Тема: ${c.title} — ${c.topicText}`);
  lines.push(`Дом вопроса: ${ROMAN[j.house - 1]} (${HOUSE_MEANINGS[j.house]}), знак ${SIGNS[j.houseSign].name}, управитель — ${name(j.houseLord)}.`);
  lines.push(`Карака темы: ${j.natural ? name(j.natural) : "не задана"}.`);
  if (req.question) lines.push(`Вопрос своими словами: «${req.question}»`);
  lines.push(
    `Момент: ${pad(req.day)}.${pad(req.month)}.${req.year} ${pad(req.hour)}:${pad(req.minute)} (${req.tz})${req.city ? `, ${req.city}` : ""}`,
  );
  lines.push(
    `Лагна ${formatPosition(chart.asc)} (I дом — ${SIGNS[chart.ascSign].name}), управитель лагны — ${name(j.lagnaLord)}; аянамша ${formatDms(chart.ayanamsa)}; Луна ${j.moonWaxing ? "растущая" : "убывающая"}.`,
  );
  lines.push(`В доме вопроса: ${j.occupants.length ? j.occupants.map(grahaName).join(", ") : "планет нет"}.`);

  lines.push("");
  lines.push("Базовый слой:");
  for (const k of j.considerations) lines.push(`- (${k.level}) ${k.title}. ${k.text}`);

  lines.push("");
  lines.push("Сигнификаторы:");
  for (const s of j.significators) {
    const r = s.row;
    lines.push(
      `- ${s.role}: ${name(s.planet)} (${s.subtitle}) — ${formatPosition(r.lon)}, накшатра ${r.nakshatra.name} (пада ${r.nakshatra.pada}), ${ROMAN[r.house - 1]} дом${DUSTHANA.includes(r.house) ? " (дустхана)" : ""}; ` +
        `достоинство: ${dignityText(r)}` +
        (r.statuses.length ? `; статус: ${r.statuses.join(", ")}` : ""),
    );
  }
  if (j.exchange) lines.push(`Паривартана: ${name(j.lagnaLord)} и ${name(j.houseLord)} в знаках друг друга.`);

  lines.push("");
  lines.push(`Предварительный вердикт по аспекту управителей: ${j.verdict.title}. ${j.verdict.text}`);
  for (const h of j.helpers) {
    lines.push(
      h.kind === "translation"
        ? `Накта: ${name(h.planet)} отходит от ${PLANETS[h.from].gen} и сходится (${h.aspect.name}) с ${PLANETS[h.to].gen}.`
        : `Ямая: ${name(h.from)} и ${name(h.to)} сходятся с ${PLANETS[h.planet].gen}.`,
    );
  }

  if (j.main) {
    const m = j.main;
    const now = m.now
      ? `${m.now.aspect.name}, орбис ${m.now.orb.toFixed(1)}°, ${m.now.applying ? "итхасала (сходящийся)" : "ишрафа (расходящийся)"}`
      : "сейчас вне орбиса дипташа";
    lines.push("");
    lines.push(`Таджика-аспект ${name(m.a)} — ${name(m.b)}: ${now}.`);
    if (m.course.perfection) {
      lines.push(
        `Точный ${m.course.perfection.aspect.name} наступит ${local(m.course.perfection.date)} местного времени (осталось ${m.course.perfection.distance.toFixed(1)}°).`,
      );
    } else {
      lines.push("Точного аспекта до смены знака нет.");
    }
    if (m.course.refranation) lines.push("Итхасала срывается: одна из планет уходит в ретроград до точного аспекта.");
    for (const ev of m.course.events) lines.push(`- ${local(ev.date).slice(0, 10)}: ${ev.text}`);
  }

  lines.push("");
  lines.push(
    j.moonNext
      ? `Следующий аспект Луны: ${j.moonNext.aspect.name}, планета — ${name(j.moonNext.planet)}, точный ${local(j.moonNext.date)} местного времени.`
      : "Луна до выхода из знака точных аспектов не сделает.",
  );

  lines.push("");
  lines.push("Все грахи (дом — целым знаком):");
  for (const p of j.planets) {
    lines.push(
      `- ${grahaName(p.id)}: ${formatPosition(p.lon)}, накшатра ${p.nakshatra.name} (пада ${p.nakshatra.pada}), ${ROMAN[p.house - 1]} дом, ${dignityText(p)}${p.statuses.length ? `, ${p.statuses.join(", ")}` : ""}`,
    );
  }
  return lines.join("\n");
}

/** Words of a free text, for an any-of-these-words search. */
function anyWord(text: string): string | null {
  const words = text.toLowerCase().match(/[а-яё]{4,}/g) ?? [];
  return words.length ? [...new Set(words)].slice(0, 12).join(" or ") : null;
}

/**
 * Search facets for the books. The books are Vedic Prashna practicums and the
 * chart is cast the same way (sidereal, whole signs), so the search uses
 * their vocabulary: the matter asked — the topic, its house, the asker's own
 * words — the lords and the karaka, and how the books phrase the rules.
 */
const HOUSE_ORDINALS = ["", "первый", "второй", "третий", "четвёртый", "пятый", "шестой", "седьмой", "восьмой", "девятый", "десятый", "одиннадцатый", "двенадцатый"];

export function facets(c: Cast): string[] {
  const { judgement: j } = c;
  const out = new Set<string>();
  out.add(c.title);
  for (const t of [c.topicText, HOUSE_MEANINGS[j.house], c.req.question]) {
    const q = t && anyWord(t);
    if (q) out.add(q);
  }
  for (const s of j.significators) out.add(name(s.planet));
  if (j.natural) out.add(name(j.natural));
  // How the Prashna books phrase the rules a horary verdict rests on.
  out.add(`${j.house} дом or ${HOUSE_ORDINALS[j.house]} дом`);
  out.add("итхасала or ишрафа or сходящийся аспект");
  out.add("хозяин лагны or управитель лагны or хозяин дома вопроса");
  out.add(`хозяин ${HOUSE_ORDINALS[j.house].replace(/ый$|ой$|ий$/, "ого")} дома`);
  out.add("карака or каракой or сигнификатор");
  out.add("Луна вопрос");
  if (j.occupants.length) out.add(j.occupants.map(grahaName).join(" or "));
  return [...out].map((s) => s.slice(0, 300));
}
