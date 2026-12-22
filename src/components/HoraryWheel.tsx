import { type Chart, type GrahaId, SIGNS, degInSign, grahaGlyph, grahaName, signOfHouse } from "@/lib/astro";
import type { PlanetRow } from "@/lib/judgement";

/**
 * The rasi chart in the North Indian style: the houses stay in place, house
 * I at the top, counting anticlockwise; each house is one whole sign, and the
 * number written in it is the sign (1 = Aries). No cusps — a house is a sign,
 * without exceptions.
 */

const S = 400;
const M = S / 2;
const Q = S / 4;

/** Polygon, centre of the graha block, sign-number spot, layout of each house. */
type Cell = { poly: [number, number][]; at: [number, number]; num: [number, number]; perRow: number };

const CELLS: Cell[] = [
  { poly: [[M, 0], [3 * Q, Q], [M, M], [Q, Q]], at: [M, 88], num: [M, 178], perRow: 2 },
  { poly: [[0, 0], [M, 0], [Q, Q]], at: [Q, 30], num: [Q, 82], perRow: 3 },
  { poly: [[0, 0], [Q, Q], [0, M]], at: [30, Q], num: [82, Q], perRow: 1 },
  { poly: [[0, M], [Q, Q], [M, M], [Q, 3 * Q]], at: [Q - 10, M], num: [178, M], perRow: 2 },
  { poly: [[0, M], [Q, 3 * Q], [0, S]], at: [30, 3 * Q], num: [82, 3 * Q], perRow: 1 },
  { poly: [[0, S], [Q, 3 * Q], [M, S]], at: [Q, S - 30], num: [Q, 318], perRow: 3 },
  { poly: [[M, S], [Q, 3 * Q], [M, M], [3 * Q, 3 * Q]], at: [M, S - 88], num: [M, 222], perRow: 2 },
  { poly: [[M, S], [3 * Q, 3 * Q], [S, S]], at: [3 * Q, S - 30], num: [3 * Q, 318], perRow: 3 },
  { poly: [[S, S], [3 * Q, 3 * Q], [S, M]], at: [S - 30, 3 * Q], num: [318, 3 * Q], perRow: 1 },
  { poly: [[S, M], [3 * Q, 3 * Q], [M, M], [3 * Q, Q]], at: [3 * Q + 10, M], num: [222, M], perRow: 2 },
  { poly: [[S, M], [3 * Q, Q], [S, 0]], at: [S - 30, Q], num: [318, Q], perRow: 1 },
  { poly: [[S, 0], [3 * Q, Q], [M, 0]], at: [3 * Q, 30], num: [3 * Q, 82], perRow: 3 },
];

const LINE = 17;
const COL = 46;
/** Text presentation: without it some phones draw the glyphs as emoji. */
const TEXT = "︎";

type Props = {
  chart: Chart;
  planets: PlanetRow[];
  /** House asked about, shaded. */
  house?: number;
  highlight?: GrahaId[];
};

export default function HoraryWheel({ chart, planets, house, highlight = [] }: Props) {
  return (
    <svg viewBox={`-2 -2 ${S + 4} ${S + 4}`} className="rasi" role="img" aria-label="Карта на момент вопроса, дома по целым знакам">
      {CELLS.map((cell, i) => {
        const h = i + 1;
        const sign = signOfHouse(h, chart.ascSign);
        const items: { key: string; glyph: string; deg: string; title: string; on: boolean; asc?: boolean }[] = [];
        if (h === 1) {
          items.push({ key: "asc", glyph: "Лг", deg: `${Math.floor(degInSign(chart.asc))}°`, title: `Лагна ${Math.floor(degInSign(chart.asc))}° ${SIGNS[sign].gen}`, on: false, asc: true });
        }
        for (const p of planets.filter((x) => x.house === h).sort((a, b) => a.lon - b.lon)) {
          const d = Math.floor(degInSign(p.lon));
          items.push({
            key: p.id,
            glyph: grahaGlyph(p.id) + TEXT,
            deg: `${d}°${p.statuses.includes("R") ? "R" : ""}`,
            title: `${grahaName(p.id)} ${d}° ${SIGNS[sign].gen}`,
            on: highlight.includes(p.id),
          });
        }
        const rows = Math.ceil(items.length / cell.perRow);
        return (
          <g key={h} className={`rasi__cell${h === house ? " is-asked" : ""}`}>
            <title>{`${h} дом — ${SIGNS[sign].name}`}</title>
            <polygon points={cell.poly.map((p) => p.join(",")).join(" ")} />
            <text x={cell.num[0]} y={cell.num[1]} className="rasi__num">
              {sign + 1}
            </text>
            {items.map((it, k) => {
              const r = Math.floor(k / cell.perRow);
              const inRow = Math.min(cell.perRow, items.length - r * cell.perRow);
              const c = k % cell.perRow;
              const x = cell.at[0] + (c - (inRow - 1) / 2) * COL;
              const y = cell.at[1] + (r - (rows - 1) / 2) * LINE;
              return (
                <text key={it.key} x={x} y={y} className={`rasi__graha${it.on ? " is-on" : ""}${it.asc ? " is-asc" : ""}`}>
                  <title>{it.title}</title>
                  <tspan className="rasi__glyph">{it.glyph}</tspan>
                  <tspan className="rasi__deg" dx="2">
                    {it.deg}
                  </tspan>
                </text>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
