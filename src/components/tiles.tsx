"use client";

import { useI18n } from "@/lib/i18n";
import type { Metrics } from "@/lib/halbtax";

/** Was die Tafel nicht schon zeigt: wo der Bonus steht und was am Ende bleibt. */
export function Tiles({ metrics: m }: { metrics: Metrics }) {
  const { t, chf, date } = useI18n();

  const items: { label: string; value: string; accent?: "bonus" | "signal" }[] = [
    { label: t.tiles.banked, value: chf(m.lockedInSavings), accent: m.lockedInSavings > 0 ? "bonus" : undefined },
    { label: t.tiles.atRisk, value: chf(m.bonusAtRisk), accent: m.bonusAtRisk > 0 ? "signal" : undefined },
    { label: t.tiles.refundable, value: chf(m.refundableToday) },
    {
      label: t.tiles.breakEven,
      value:
        m.phase === "vor-breakeven"
          ? m.breakEvenDate
            ? date(m.breakEvenDate)
            : t.tiles.never
          : t.tiles.done,
    },
    { label: t.tiles.forecast, value: chf(m.projectedSpend) },
  ];

  return (
    <dl className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
      {items.map((it) => (
        <div key={it.label} className="bg-card px-4 py-4">
          <dt className="type-label text-muted-foreground">{it.label}</dt>
          <dd
            className={`type-figure mt-2 text-[1.0625rem] leading-none tracking-tight ${
              it.accent === "bonus" ? "text-bonus" : it.accent === "signal" ? "text-signal" : "text-foreground"
            }`}
          >
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
