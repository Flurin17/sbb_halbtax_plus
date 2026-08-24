"use client";

import { Bildfahrplan } from "@/components/bildfahrplan";
import { useI18n } from "@/lib/i18n";
import { productName, type Metrics, type Tone } from "@/lib/halbtax";
import type { CumulativePoint } from "@/lib/csv";

const TONE: Record<Tone, string> = {
  good: "var(--chart-rail)",
  done: "var(--chart-bonus)",
  tight: "var(--board-fg)",
  warn: "var(--chart-signal)",
};

interface Props {
  metrics: Metrics;
  points: CumulativePoint[];
  estimated: boolean;
  /** Tag, an dem das Guthaben tatsächlich leer war — aus den Bestellungen */
  ranOut: Date | null;
}

/** Die Tafel: wann es leer ist, wie schnell es abfliesst, und das Jahr darunter. */
export function BoardHero({ metrics: m, points, estimated, ranOut }: Props) {
  const { t, chf, chf0, date } = useI18n();
  const head = t.head(m, ranOut);
  const v = t.verdict(m);
  const left = m.remainingDays;

  const needed = m.phase === "vor-breakeven" ? m.paceForBreakEven : m.paceForFull;
  const hasNeeded = left > 0 && Number.isFinite(needed) && needed > 0;
  const ratio = hasNeeded ? m.pace / needed : null;

  return (
    <section className="board">
      <div className="mx-auto w-full max-w-[88rem] px-4 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        {/* Laufzeile */}
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5 border-b border-board-rule pb-3.5">
          <span className="type-board text-sm leading-none">{productName(m.product)}</span>
          <span className="type-figure text-xs text-board-muted">
            {date(m.start)} – {date(m.expiry)}
          </span>
          <span className="type-label text-board-muted">{t.band.day(m.elapsedDays, m.totalDays)}</span>
          <span
            className="type-label"
            style={{ color: left <= 30 ? "var(--chart-signal)" : "var(--board-muted)" }}
          >
            {left > 1 ? t.band.left(left) : left === 1 ? t.band.lastDay : t.band.expired}
          </span>
          <span className="ms-auto type-label text-board-muted">
            {t.band.used} <span className="type-figure text-board-fg">{chf0(m.spent)}</span>
          </span>
        </div>

        {/* Wann es leer ist — und wie schnell es abfliesst */}
        <div className="grid gap-x-10 gap-y-7 py-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div>
            <p className="type-label" style={{ color: head.shortfall ? TONE.warn : TONE[v.tone] }}>
              {head.label}
            </p>
            <p className="type-board-black mt-2 text-[clamp(2.6rem,7.5vw,4.75rem)] leading-[0.9] tracking-[-0.035em] tabular-nums">
              {head.value}
            </p>
            <p className="type-label mt-3 text-board-muted normal-case tracking-[0.06em]">{head.sub}</p>
          </div>

          {/* Die Abflussrate, dreizeilig wie eine Anzeige */}
          <dl className="grid grid-cols-1 self-start border-t border-board-rule">
            <Figure
              label={t.burn.rate}
              value={chf(m.pace)}
              unit={t.burn.perDay}
              note={t.burn.perWeek(chf0(m.pace * 7))}
              accent="var(--chart-signal)"
            />
            <Figure
              label={t.burn.needed}
              value={hasNeeded ? chf(needed) : t.burn.none}
              unit={hasNeeded ? t.burn.perDay : undefined}
              note={
                ratio !== null && ratio > 0
                  ? ratio >= 1
                    ? t.burn.multiple(ratio.toFixed(1))
                    : t.burn.short(ratio.toFixed(1))
                  : undefined
              }
              accent="var(--chart-rail)"
            />
            <Figure label={t.burn.left} value={chf(m.remainingCredit)} accent="var(--board-fg)" />
          </dl>
        </div>

        <p className="type-board max-w-[70ch] text-balance text-lg leading-[1.25] sm:text-xl">
          {v.headline}{" "}
          <span className="text-board-muted">{v.action}</span>
        </p>

        <div className="mt-6">
          <Bildfahrplan metrics={m} points={points} estimated={estimated} />
        </div>
      </div>
    </section>
  );
}

function Figure({
  label,
  value,
  unit,
  note,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  accent: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-board-rule py-2.5">
      <dt className="type-label pt-1 text-board-muted">{label}</dt>
      <dd className="text-right">
        <span className="type-figure whitespace-nowrap text-[1.0625rem] leading-none" style={{ color: accent }}>
          {value}
          {unit && <span className="type-label ms-1.5 text-board-muted">{unit}</span>}
        </span>
        {note && <span className="type-label mt-1.5 block text-board-muted">{note}</span>}
      </dd>
    </div>
  );
}
