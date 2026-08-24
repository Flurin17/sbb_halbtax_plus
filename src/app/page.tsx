"use client";

import * as React from "react";
import { AppFooter, AppHeader } from "@/components/chrome";
import { BoardHero } from "@/components/board-hero";
import { OrdersTable } from "@/components/orders-table";
import { Recommendation, type BudgetBasis } from "@/components/recommendation";
import { SetupForm } from "@/components/setup-form";
import { Tiles } from "@/components/tiles";
import { useI18n } from "@/lib/i18n";
import {
  addDays,
  atMidnight,
  computeMetrics,
  expiryFromStart,
  findProduct,
  fromISODate,
  productsFor,
  startFromExpiry,
  toISODate,
  type Audience,
  type TierId,
} from "@/lib/halbtax";
import { cumulativeByDay, inWindow, sumAmount, type ParseResult, type Ticket } from "@/lib/csv";

const SETTINGS_KEY = "halbtax-plus.settings";
const ORDERS_KEY = "halbtax-plus.orders";

interface Settings {
  audience: Audience;
  tier: TierId | null;
  expiry: string | null;
  /** Restguthaben von Hand; null heisst "aus den Bestellungen" */
  manualRemaining: number | null;
  basis: BudgetBasis;
  manualBudget: number;
  fileName: string | null;
  /** true, sobald das Formular abgeschickt wurde */
  built: boolean;
}

const DEFAULTS: Settings = {
  audience: "erwachsene",
  tier: null,
  expiry: null,
  manualRemaining: null,
  basis: "projection",
  manualBudget: 2000,
  fileName: null,
  built: false,
};

type StoredTicket = Omit<Ticket, "date"> & { date: string };

export default function Page() {
  const { t } = useI18n();
  const [ready, setReady] = React.useState(false);
  const [today, setToday] = React.useState(() => atMidnight(new Date()));
  const [settings, setSettings] = React.useState<Settings>(DEFAULTS);
  const [tickets, setTickets] = React.useState<Ticket[]>([]);
  const [inferred, setInferred] = React.useState(false);

  React.useEffect(() => {
    setToday(atMidnight(new Date()));
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) setSettings({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) });
      const orders = window.localStorage.getItem(ORDERS_KEY);
      if (orders) {
        const parsed = JSON.parse(orders) as StoredTicket[];
        setTickets(parsed.map((o) => ({ ...o, date: new Date(o.date) })));
      }
    } catch {
      // Beschädigter Speicher darf den Start nicht blockieren.
    }
    setReady(true);
  }, []);

  React.useEffect(() => {
    if (ready) window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, ready]);

  React.useEffect(() => {
    if (!ready) return;
    if (!tickets.length) {
      window.localStorage.removeItem(ORDERS_KEY);
      return;
    }
    try {
      const slim: StoredTicket[] = tickets.map((tk) => ({ ...tk, date: toISODate(tk.date) }));
      window.localStorage.setItem(ORDERS_KEY, JSON.stringify(slim));
    } catch {
      // Zu grosser Export — dann nur für diese Sitzung.
    }
  }, [tickets, ready]);

  const patch = React.useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);

  /* --------------------------------------------------------- Ableitungen */

  const product = findProduct(settings.audience, settings.tier ?? 2000);
  const expiry = settings.expiry ? fromISODate(settings.expiry) : expiryFromStart(today);
  const start = startFromExpiry(expiry);

  const creditInWindow = React.useMemo(
    () => tickets.filter((tk) => tk.fromCredit && inWindow(tk, start, expiry)),
    [tickets, start, expiry],
  );

  const spentFromOrders = tickets.length ? sumAmount(creditInWindow) : null;
  const usingOrders = settings.manualRemaining === null && spentFromOrders !== null;
  const spent =
    settings.manualRemaining !== null
      ? Math.max(0, product.credit - settings.manualRemaining)
      : (spentFromOrders ?? 0);
  const remaining = Math.max(0, product.credit - spent);
  const remainingFromOrders =
    spentFromOrders === null ? null : Math.max(0, product.credit - spentFromOrders);

  const metrics = React.useMemo(
    () => computeMetrics({ product, start, expiry, today, spent }),
    [product, start, expiry, today, spent],
  );

  const points = React.useMemo(
    () => cumulativeByDay(creditInWindow.filter((tk) => tk.date.getTime() <= today.getTime())),
    [creditInWindow, today],
  );
  const estimated = !usingOrders || points.length === 0;

  /** Der Tag, an dem das Guthaben tatsächlich leer war. */
  const ranOut = React.useMemo(
    () => points.find((p) => p.cumulative >= product.credit)?.date ?? null,
    [points, product.credit],
  );

  const historyBudget = React.useMemo(() => {
    if (!tickets.length) return null;
    const from = addDays(today, -364);
    const window = tickets.filter((tk) => tk.date >= from && tk.date <= today);
    return window.length ? sumAmount(window) : null;
  }, [tickets, today]);

  const budget =
    settings.basis === "manual"
      ? settings.manualBudget
      : settings.basis === "history"
        ? (historyBudget ?? metrics.projectedSpend)
        : metrics.projectedSpend;

  /* Beim ersten Export Laufzeit und Stufe vorschlagen. */
  const onParsed = React.useCallback((result: ParseResult, fileName: string) => {
    setTickets(result.tickets);
    setSettings((s) => {
      const next: Settings = { ...s, fileName };
      const credit = result.tickets.filter((tk) => tk.fromCredit);
      const first = credit[0] ?? result.tickets[0];
      let guessed = false;

      if (s.expiry === null && first) {
        next.expiry = toISODate(expiryFromStart(atMidnight(first.date)));
        guessed = true;
      }
      if (s.tier === null && first) {
        const from = atMidnight(first.date);
        const to = expiryFromStart(from);
        const used = sumAmount(credit.filter((tk) => inWindow(tk, from, to)));
        next.tier = (productsFor(s.audience).find((p) => p.credit >= used)?.tier ?? 3000) as TierId;
        guessed = true;
      }
      if (s.basis === "projection") next.basis = "history";
      setInferred(guessed);
      return next;
    });
  }, []);

  const clearFile = React.useCallback(() => {
    setTickets([]);
    setInferred(false);
    patch({ fileName: null, basis: "projection" });
  }, [patch]);

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <div className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-12 sm:px-8">
          <div className="h-2 w-32 animate-pulse bg-muted" />
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------ Erst das Blatt */

  if (!settings.built) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main className="flex-1">
          <SetupForm
            audience={settings.audience}
            tier={settings.tier}
            expiry={expiry}
            remaining={remaining}
            spent={spent}
            remainingFromOrders={remainingFromOrders}
            usingOrders={usingOrders}
            fileName={settings.fileName}
            orderCount={tickets.length}
            creditCount={creditInWindow.length}
            inferred={inferred}
            onAudience={(audience) => patch({ audience })}
            onTier={(tier) => patch({ tier })}
            onExpiry={(d) => patch({ expiry: toISODate(d) })}
            onRemaining={(manualRemaining) => patch({ manualRemaining })}
            onUseOrders={() => patch({ manualRemaining: null })}
            onParsed={onParsed}
            onClearFile={clearFile}
            onSubmit={() => patch({ built: true, tier: settings.tier ?? 2000 })}
          />
        </main>
        <AppFooter />
      </div>
    );
  }

  /* ----------------------------------------------------- Dann die Tafel */

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader onEdit={() => patch({ built: false })} />

      <BoardHero metrics={metrics} points={points} estimated={estimated} ranOut={ranOut} />

      <main className="mx-auto w-full max-w-[88rem] flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-8">
        <Tiles metrics={metrics} />

        <Recommendation
          audience={settings.audience}
          current={product}
          budget={budget}
          basis={settings.basis}
          available={{
            projection: metrics.projectedSpend,
            history: historyBudget,
            manual: settings.manualBudget,
          }}
          onBasis={(basis) => patch({ basis })}
          onManual={(manualBudget) => patch({ manualBudget })}
        />

        {tickets.length > 0 ? (
          <OrdersTable tickets={tickets} start={start} expiry={expiry} />
        ) : (
          <p className="border border-dashed border-border bg-card px-6 py-8 text-center text-sm text-muted-foreground">
            {t.tx.emptyUpload}
          </p>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
