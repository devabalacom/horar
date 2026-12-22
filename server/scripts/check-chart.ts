/**
 * Prints charts as the site casts them, for checking against the reference
 * program J108: positions, nakshatras, whole-sign houses, dignities.
 *
 *   npx tsx scripts/check-chart.ts                         # the test charts below
 *   npx tsx scripts/check-chart.ts 2026-12-22 12:00 55.7558 37.6173 Europe/Moscow
 */
import { NODE_KIND, ROMAN, SIGNS, castChart, formatDms, formatPosition, grahaName, nakshatraOf, zonedToDate } from "../../src/lib/astro.js";
import { dignityText, judge } from "../../src/lib/judgement.js";

type Case = { name: string; date: string; time: string; lat: number; lng: number; tz: string };

const TEST_CHARTS: Case[] = [
  { name: "Ташкент", date: "2026-10-20", time: "20:10", lat: 41.3111, lng: 69.2797, tz: "Asia/Tashkent" },
  { name: "Москва", date: "2026-12-22", time: "12:00", lat: 55.7558, lng: 37.6173, tz: "Europe/Moscow" },
  { name: "Новосибирск", date: "2026-06-15", time: "09:30", lat: 55.0084, lng: 82.9357, tz: "Asia/Novosibirsk" },
  { name: "Санкт-Петербург", date: "2026-03-08", time: "18:45", lat: 59.9343, lng: 30.3351, tz: "Europe/Moscow" },
];

const args = process.argv.slice(2);
const cases: Case[] =
  args.length >= 5
    ? [{ name: "Карта", date: args[0], time: args[1], lat: Number(args[2]), lng: Number(args[3]), tz: args[4] }]
    : TEST_CHARTS;

for (const c of cases) {
  const [y, mo, d] = c.date.split("-").map(Number);
  const [h, mi] = c.time.split(":").map(Number);
  const date = zonedToDate(y, mo, d, h, mi, c.tz);
  const chart = castChart(date, c.lat, c.lng, c.tz);
  const j = judge(chart, 1, null);
  const lagna = nakshatraOf(chart.asc);
  console.log(`\n### ${c.name}: ${c.date} ${c.time} (${c.tz}), ${c.lat}, ${c.lng}`);
  console.log(`Аянамша Лахири ${formatDms(chart.ayanamsa)}; узлы: ${NODE_KIND === "mean" ? "средние" : "истинные"}\n`);
  console.log("| | Положение | Накшатра, пада | Дом | Достоинство |");
  console.log("|---|---|---|---|---|");
  console.log(`| Лагна | ${formatPosition(chart.asc)} | ${lagna.name}, ${lagna.pada} | I (${SIGNS[chart.ascSign].name}) | |`);
  for (const p of j.planets) {
    const r = p.statuses.includes("R") && !p.id.match(/rahu|ketu/) ? " R" : "";
    console.log(`| ${grahaName(p.id)}${r} | ${formatPosition(p.lon)} | ${p.nakshatra.name}, ${p.nakshatra.pada} | ${ROMAN[p.house - 1]} | ${dignityText(p)} |`);
  }
}
