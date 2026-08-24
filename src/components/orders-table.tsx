"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { byMonth, inWindow, type Ticket } from "@/lib/csv";

interface Props {
  tickets: Ticket[];
  start: Date;
  expiry: Date;
}

export function OrdersTable({ tickets, start, expiry }: Props) {
  const { t, chf, date } = useI18n();
  const [q, setQ] = React.useState("");
  const [creditOnly, setCreditOnly] = React.useState(true);
  const [windowOnly, setWindowOnly] = React.useState(true);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tickets
      .filter((tk) => (creditOnly ? tk.fromCredit : true))
      .filter((tk) => (windowOnly ? inWindow(tk, start, expiry) : true))
      .filter((tk) =>
        needle
          ? [tk.route, tk.tariff, tk.via, tk.orderNo].join(" ").toLowerCase().includes(needle)
          : true,
      )
      .slice()
      .reverse();
  }, [tickets, q, creditOnly, windowOnly, start, expiry]);

  const running = React.useMemo(() => {
    const out = new Array<number>(filtered.length);
    let sum = 0;
    for (let i = filtered.length - 1; i >= 0; i--) {
      sum += filtered[i].amount;
      out[i] = sum;
    }
    return out;
  }, [filtered]);

  const months = React.useMemo(
    () => byMonth(tickets.filter((tk) => (creditOnly ? tk.fromCredit : true))),
    [tickets, creditOnly],
  );
  const monthMax = Math.max(1, ...months.map((m) => m.amount));

  return (
    <section className="border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 sm:px-6">
        <h2 className="type-board text-base leading-none">{t.tx.title}</h2>
        <span className="type-label text-muted-foreground">
          {t.tx.showing(filtered.length, tickets.length)}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <Toggle on={creditOnly} onClick={() => setCreditOnly((v) => !v)}>
            {t.tx.creditOnly}
          </Toggle>
          <Toggle on={windowOnly} onClick={() => setWindowOnly((v) => !v)}>
            {t.tx.inWindow}
          </Toggle>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.tx.search}
              aria-label={t.tx.search}
              className="w-36 border border-border bg-card py-1.5 pl-7 pr-2 text-[0.8125rem] outline-none focus:border-foreground"
            />
          </div>
        </div>
      </header>

      {months.length > 1 && (
        <div className="border-b border-border px-4 py-4 sm:px-6">
          <ol className="flex items-end gap-1">
            {months.map((m) => {
              const outside =
                m.date < new Date(start.getFullYear(), start.getMonth(), 1) || m.date > expiry;
              return (
                <li key={m.key} className="group relative flex min-w-0 flex-1 flex-col justify-end">
                  <span
                    className={outside ? "bg-muted-foreground/30" : "bg-signal"}
                    style={{ height: `${Math.max(2, (m.amount / monthMax) * 52)}px` }}
                    title={`${m.label} · ${chf(m.amount)}`}
                  />
                  <span className="type-label mt-1.5 block truncate text-center text-[0.5rem] text-muted-foreground">
                    {m.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="max-h-[26rem] overflow-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr>
              <Th>{t.tx.colDate}</Th>
              <Th>{t.tx.colRoute}</Th>
              <Th align="right">{t.tx.colAmount}</Th>
              <Th align="right">{t.tx.colRunning}</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((tk, i) => (
              <tr key={tk.id} className="border-t border-border/60 hover:bg-accent/50">
                <td className="type-figure whitespace-nowrap px-4 py-2 text-[0.8125rem] text-muted-foreground sm:px-6">
                  {date(tk.date)}
                </td>
                <td className="px-4 py-2 text-[0.8125rem] sm:px-6">
                  {tk.route || "—"}
                  <span className="type-label ms-2 text-muted-foreground">{tk.tariff}</span>
                </td>
                <td className="type-figure whitespace-nowrap px-4 py-2 text-right text-[0.8125rem] sm:px-6">
                  {chf(tk.amount)}
                </td>
                <td className="type-figure whitespace-nowrap px-4 py-2 text-right text-[0.8125rem] text-muted-foreground sm:px-6">
                  {chf(running[i])}
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-sm text-muted-foreground">
                  {t.tx.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={[
        "type-label border px-2 py-1.5 transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        on
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      scope="col"
      className={`type-label border-b border-border px-4 py-2 font-medium text-muted-foreground sm:px-6 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}
