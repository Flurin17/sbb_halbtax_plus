"use client";

import * as React from "react";
import { useI18n } from "@/lib/i18n";
import { productName, rankProducts, type Audience, type Product } from "@/lib/halbtax";

export type BudgetBasis = "projection" | "history" | "manual";

interface Props {
  audience: Audience;
  current: Product;
  budget: number;
  basis: BudgetBasis;
  available: { projection: number; history: number | null; manual: number };
  onBasis: (b: BudgetBasis) => void;
  onManual: (n: number) => void;
}

export function Recommendation(props: Props) {
  const { t, chf, chf0 } = useI18n();
  const rows = rankProducts(props.audience, props.budget, props.current);
  const best = rows.find((r) => r.isBest) ?? null;
  const mine = rows.find((r) => r.isCurrent) ?? null;
  const maxSavings = Math.max(1, ...rows.map((r) => r.savings));

  const verdict = !best
    ? t.rec.verdictNone
    : mine?.isBest
      ? t.rec.verdictKeep(productName(mine.product))
      : mine
        ? t.rec.verdictSwitch(
            productName(mine.product),
            productName(best.product),
            chf0(best.savings - mine.savings),
          )
        : t.rec.verdictKeep(productName(best.product));

  const bases: { id: BudgetBasis; label: string; value: number | null }[] = [
    { id: "history", label: t.rec.basisHistory, value: props.available.history },
    { id: "projection", label: t.rec.basisProjection, value: props.available.projection },
    { id: "manual", label: t.rec.basisManual, value: props.available.manual },
  ];

  return (
    <section className="border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6">
        <h2 className="type-board text-base leading-none">{t.rec.title}</h2>
        <div className="flex flex-wrap items-center gap-px bg-border p-px">
          {bases.map((b) => {
            const on = props.basis === b.id;
            return (
              <button
                key={b.id}
                type="button"
                disabled={b.value === null}
                onClick={() => props.onBasis(b.id)}
                aria-pressed={on}
                className={[
                  "type-label px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  b.value === null
                    ? "cursor-not-allowed bg-card text-muted-foreground/40"
                    : on
                      ? "bg-foreground text-background"
                      : "bg-card text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                {b.label}
              </button>
            );
          })}
          {props.basis === "manual" ? (
            <span className="flex items-baseline gap-1 bg-card px-2 py-1.5">
              <span className="type-label text-muted-foreground">CHF</span>
              <input
                type="number"
                min={0}
                step="50"
                inputMode="decimal"
                aria-label={t.rec.basisManual}
                value={Math.round(props.available.manual)}
                onChange={(e) => props.onManual(Math.max(0, Number(e.target.value) || 0))}
                className="type-figure w-20 bg-transparent text-[0.8125rem] outline-none"
              />
            </span>
          ) : (
            <span className="type-figure bg-card px-2 py-1.5 text-[0.8125rem] text-muted-foreground">
              {chf0(props.budget)}
            </span>
          )}
        </div>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[38rem] border-collapse text-sm">
          <thead>
            <tr>
              <Th>{t.rec.colPackage}</Th>
              <Th align="right">{t.rec.colPrice}</Th>
              <Th align="right">{t.rec.colCredit}</Th>
              <Th align="right">{t.rec.colPackages}</Th>
              <Th align="right" className="w-[22%]">
                {t.rec.colSavings}
              </Th>
              <Th align="right">{t.rec.colEffective}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.product.id} className="border-t border-border">
                <td className="px-4 py-3 sm:px-6">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="type-board text-[0.9375rem]">{productName(r.product)}</span>
                    {r.isBest && (
                      <span className="type-label bg-bonus px-1.5 py-0.5 text-background">
                        {t.rec.best}
                      </span>
                    )}
                    {r.isCurrent && (
                      <span className="type-label border border-foreground px-1.5 py-0.5">
                        {t.rec.current}
                      </span>
                    )}
                  </span>
                </td>
                <Td>{chf0(r.product.price)}</Td>
                <Td>{chf0(r.product.credit)}</Td>
                <Td>{r.packages || "—"}</Td>
                <td className="px-4 py-3 text-right sm:px-6">
                  <span
                    className={`type-figure text-[0.9375rem] ${
                      r.savings > 0 ? "text-bonus" : "text-muted-foreground"
                    }`}
                  >
                    {r.savings > 0 ? chf0(r.savings) : t.rec.none}
                  </span>
                  <span aria-hidden className="mt-1.5 block h-[3px] w-full bg-border">
                    <span
                      className="block h-[3px] bg-bonus"
                      style={{ width: `${Math.round((r.savings / maxSavings) * 100)}%` }}
                    />
                  </span>
                </td>
                <Td>{chf0(r.effectiveCost)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="type-board border-t border-border px-4 py-3.5 text-[0.9375rem] leading-snug sm:px-6">
        {verdict}
      </p>
    </section>
  );
}

function Th({
  children,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`type-label px-4 py-2.5 font-medium text-muted-foreground sm:px-6 ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return (
    <td className="type-figure px-4 py-3 text-right text-[0.875rem] sm:px-6">{children}</td>
  );
}
