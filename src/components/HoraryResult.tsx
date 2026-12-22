"use client";

import HoraryWheel from "@/components/HoraryWheel";
import BookVerdict from "@/components/ReadingCard";
import type { Built } from "@/components/HoraryApp";
import { type GrahaId, PLANETS, ROMAN, SIGNS, formatDms, formatPosition, grahaGlyph, grahaName } from "@/lib/astro";
import { DUSTHANA, dignityText } from "@/lib/judgement";
import { HOUSE_MEANINGS } from "@/lib/topics";

const pad = (s: string) => s.padStart(2, "0");

export default function HoraryResult({ built, mainSite }: { built: Built; mainSite: string }) {
  const { judgement: j, title, place, question, wall, request } = built;
  const { chart } = j;
  const dayMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: chart.tz });
  const hours = (d: Date) => (d.getTime() - chart.date.getTime()) / 3600_000;

  const meta = [
    `${pad(wall.day)}.${pad(wall.month)}.${wall.year} ${pad(wall.hour)}:${pad(wall.minute)} (${chart.tz})`,
    place.label,
    `лагна в ${formatPosition(chart.asc)}`,
    `аянамша Лахири ${formatDms(chart.ayanamsa)}`,
    j.moonWaxing ? "Луна растущая" : "Луна убывающая",
  ];

  const highlight: GrahaId[] = j.significators.map((s) => s.planet);

  return (
    <div className="result">
      {/* ---------- verdict ---------- */}
      <article className="r-card r-card--dark">
        <span className="r-eyebrow">Хорарная карта</span>
        <h2 className="r-title">«{title}»</h2>
        {question && <p className="r-question">{question}</p>}
        <p className="r-meta">{meta.join(" · ")}</p>

        <BookVerdict key={JSON.stringify(request)} chart={request} judgement={j} />
      </article>

      {/* ---------- chart ---------- */}
      <article className="r-card">
        <h3 className="r-card__title">Карта прашны</h3>
        <p className="r-card__lead">
          Сидерический зодиак, аянамша Лахири, дома целыми знаками: знак лагны — I дом, следующий знак — II и
          так далее, без куспидов. Северо-индийская схема: I дом вверху, счёт против часовой стрелки, цифра в
          доме — номер знака (1 — Овен). Подсвечены сигнификаторы и дом вопроса.
        </p>
        <HoraryWheel chart={chart} planets={j.planets} house={j.house} highlight={highlight} />
      </article>

      {/* ---------- base layer ---------- */}
      <article className="r-card">
        <h3 className="r-card__title">Сфера вопроса → дом → сигнификатор</h3>
        <p className="r-card__lead">
          Базовый слой разбора: сфера жизни определяет дом, дом — это знак, у знака есть управитель; карака
          показывает сферу по своей природе.
        </p>
        <dl className="sig__facts">
          <div>
            <dt>Дом вопроса</dt>
            <dd>
              {ROMAN[j.house - 1]} — {HOUSE_MEANINGS[j.house]}
            </dd>
          </div>
          <div>
            <dt>Знак дома</dt>
            <dd>{SIGNS[j.houseSign].name}</dd>
          </div>
          <div>
            <dt>Управитель дома</dt>
            <dd>{PLANETS[j.houseLord].name}</dd>
          </div>
          <div>
            <dt>Карака темы</dt>
            <dd>{j.natural ? PLANETS[j.natural].name : "—"}</dd>
          </div>
          <div>
            <dt>В доме вопроса</dt>
            <dd>{j.occupants.length ? j.occupants.map(grahaName).join(", ") : "нет планет"}</dd>
          </div>
        </dl>
        <ul className="checks">
          {j.considerations.map((c) => (
            <li key={c.title} className={`check-item check-item--${c.level}`}>
              <strong>{c.title}</strong>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      </article>

      {/* ---------- significators ---------- */}
      <article className="r-card">
        <h3 className="r-card__title">Сигнификаторы</h3>
        <p className="r-card__lead">
          Главные действующие лица карты: управитель лагны — вы, управитель дома вопроса — то, о чём спросили,
          карака — сфера по природе, Луна — ум спрашивающего и ход дела.
        </p>
        <div className="sig-grid">
          {j.significators.map((s) => (
            <div key={s.role} className="sig">
              <span className="sig__role">{s.role}</span>
              <h4 className="sig__name">
                <span aria-hidden="true">{PLANETS[s.planet].glyph + "︎"}</span> {PLANETS[s.planet].name}
              </h4>
              <span className="sig__sub">{s.subtitle}</span>
              <dl className="sig__facts">
                <div>
                  <dt>Положение</dt>
                  <dd>{formatPosition(s.row.lon)}</dd>
                </div>
                <div>
                  <dt>Накшатра</dt>
                  <dd>
                    {s.row.nakshatra.name}, пада {s.row.nakshatra.pada}
                  </dd>
                </div>
                <div>
                  <dt>Дом</dt>
                  <dd>
                    {ROMAN[s.row.house - 1]}
                    {DUSTHANA.includes(s.row.house) ? " (дустхана)" : ""}
                  </dd>
                </div>
                <div>
                  <dt>Достоинство</dt>
                  <dd>{dignityText(s.row)}</dd>
                </div>
                {s.row.statuses.length > 0 && (
                  <div>
                    <dt>Статус</dt>
                    <dd>{s.row.statuses.join(", ")}</dd>
                  </div>
                )}
              </dl>
            </div>
          ))}
        </div>

        {j.exchange && (
          <p className="note">
            <strong>
              Обмен знаками: {PLANETS[j.lagnaLord].name} и {PLANETS[j.houseLord].name} стоят в знаках друг друга.
            </strong>{" "}
            Паривартана связывает вас и предмет вопроса и смягчает трудный аспект между ними.
          </p>
        )}
      </article>

      {/* ---------- main aspect ---------- */}
      {j.main && (
        <article className="r-card">
          <h3 className="r-card__title">Аспект управителей: итхасала или ишрафа</h3>
          <p className="r-card__lead">
            Таджика-аспект между управителем лагны и управителем дома вопроса, в пределах орбов дипташа.
            Сходящийся (итхасала) — дело складывается; расходящийся (ишрафа) — момент прошёл.
          </p>
          <div className="aspect-box">
            <p className="aspect-box__pair">
              {PLANETS[j.main.a].name} · {j.main.now?.aspect.name ?? j.main.course.perfection?.aspect.name ?? "нет аспекта"} ·{" "}
              {PLANETS[j.main.b].name}
            </p>
            <p className="aspect-box__meta">
              {j.main.now
                ? `Орбис ${j.main.now.orb.toFixed(1).replace(".", ",")}° · ${j.main.now.applying ? "итхасала (сходящийся)" : "ишрафа (расходящийся)"}`
                : "Сейчас вне орбиса"}
            </p>
            {j.main.course.refranation && (
              <p className="aspect-box__warn">
                Итхасала срывается: одна из планет уходит в ретроград раньше, чем аспект становится точным. Дело
                подходит к завершению, но не складывается.
              </p>
            )}
            <div className="sky">
              <span className="sky__title">Небо по дням</span>
              <ol>
                <li>
                  <span>сейчас</span>
                  <span>
                    {j.main.now
                      ? `${PLANETS[j.main.a].name} и ${PLANETS[j.main.b].name}: ${j.main.now.aspect.name}, до точного ${j.main.now.orb.toFixed(1).replace(".", ",")}°`
                      : `${PLANETS[j.main.a].name} и ${PLANETS[j.main.b].name} не в аспекте`}
                  </span>
                </li>
                {j.main.course.events.map((ev, i) => (
                  <li key={i} className={`sky__ev sky__ev--${ev.tone}`}>
                    <span>{hours(ev.date) < 48 ? `через ${Math.round(hours(ev.date))} ч` : dayMonth.format(ev.date)}</span>
                    <span>{ev.text}</span>
                  </li>
                ))}
                {!j.main.course.perfection && (
                  <li className="sky__ev sky__ev--bad">
                    <span>дальше</span>
                    <span>точного аспекта до смены знака нет</span>
                  </li>
                )}
              </ol>
              <p className="sky__note">
                Посчитано по эфемериде от момента вопроса в сидерическом зодиаке, время местное. Это движение
                планет, а не дата события.
              </p>
            </div>
          </div>
          <p className="note note--plain">
            <strong>Следующий аспект Луны: </strong>
            {j.moonNext
              ? `${j.moonNext.aspect.name} с планетой ${PLANETS[j.moonNext.planet].gen}, точный через ${
                  hours(j.moonNext.date) < 24
                    ? `${Math.max(1, Math.round(hours(j.moonNext.date)))} ч`
                    : `${(hours(j.moonNext.date) / 24).toFixed(1).replace(".", ",")} сут`
                }.`
              : "до выхода из знака Луна не сделает точных аспектов."}
          </p>
        </article>
      )}

      {/* ---------- helpers ---------- */}
      {j.helpers.length > 0 && (
        <article className="r-card">
          <h3 className="r-card__title">Посредники</h3>
          <p className="r-card__lead">
            Когда управители не сходятся сами, дело может довести третья планета: перенести свет от одного к
            другому (накта) или собрать обоих к себе (ямая).
          </p>
          <ul className="checks">
            {j.helpers.map((h) => (
              <li key={`${h.kind}-${h.planet}`} className="check-item check-item--ok">
                <strong>{h.kind === "translation" ? "Накта — передача света" : "Ямая — собирание света"}</strong>
                <p>
                  {h.kind === "translation"
                    ? `${PLANETS[h.planet].name} отходит от ${PLANETS[h.from].gen} и идёт к аспекту «${h.aspect.name}» с ${PLANETS[h.to].gen}: дело складывается через посредника.`
                    : `${PLANETS[h.from].name} и ${PLANETS[h.to].name} приходят к аспекту с ${PLANETS[h.planet].gen}: дело решает третья, более весомая сторона.`}
                </p>
              </li>
            ))}
          </ul>
        </article>
      )}

      {/* ---------- planets ---------- */}
      <article className="r-card">
        <h3 className="r-card__title">Планеты в карте</h3>
        <p className="r-card__lead">
          Девять грах. Дом — целым знаком: в каком знаке планета, в том доме она и стоит. Раху и Кету не
          управляют знаками, поэтому достоинство для них не указано.
        </p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Планеты в карте">
          <table className="planets">
            <thead>
              <tr>
                <th>Планета</th>
                <th>Положение</th>
                <th>Накшатра</th>
                <th>Дом</th>
                <th>Достоинство</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {j.planets.map((p) => (
                <tr key={p.id} className={highlight.includes(p.id) ? "is-sig" : ""}>
                  <td>
                    <span aria-hidden="true">{grahaGlyph(p.id) + "︎"}</span> {grahaName(p.id)}
                  </td>
                  <td>{formatPosition(p.lon)}</td>
                  <td>
                    {p.nakshatra.name}, {p.nakshatra.pada}
                  </td>
                  <td>{ROMAN[p.house - 1]}</td>
                  <td>{dignityText(p)}</td>
                  <td>
                    {p.statuses.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* ---------- next steps on the main site ---------- */}
      <div className="cross">
        <a className="cross__card" href={`${mainSite}/natal`}>
          <span className="r-eyebrow">Натальная карта</span>
          <h3>Хорар ответил на вопрос. А кто его задаёт?</h3>
          <p>Хорар видит одну минуту и одну тему. Почему вас держит именно этот вопрос, покажет карта рождения.</p>
          <span className="btn btn-sm">Рассчитать натальную карту</span>
        </a>
        <a className="cross__card" href={`${mainSite}/compatibility`}>
          <span className="r-eyebrow">Совместимость</span>
          <h3>А что между вами двумя?</h3>
          <p>Как вы устроены как пара и где искрит — покажет сравнение двух карт рождения.</p>
          <span className="btn btn-sm">Проверить совместимость</span>
        </a>
      </div>

      <p className="disclaimer">
        Астрология вопроса — традиция со своими правилами, а не точная наука. Карта строится по правилам
        индийской астрологии вопроса (прашны): сидерический зодиак, аянамша Лахири, дома целыми знаками; из
        управителей, караки и аспектов складывается предположение. Решение остаётся за вами. Информация носит информационно-развлекательный характер и
        не заменяет медицинскую, юридическую или психологическую помощь.
      </p>
    </div>
  );
}
