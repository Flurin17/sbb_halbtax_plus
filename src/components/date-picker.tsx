"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { addDays, atMidnight, startFromExpiry } from "@/lib/halbtax";

interface Props {
  value: Date;
  onChange: (d: Date) => void;
  label: string;
  /** Zeigt die zurückgerechnete Laufzeit im Fuss des Kalenders */
  showValidity?: boolean;
  validityLabel?: string;
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Eigener Kalender — Wochenstart Montag, Zahlen in der Fahrplanschrift. */
export function DatePicker({ value, onChange, label, showValidity, validityLabel }: Props) {
  const { t, locale, date: fmt } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [cursor, setCursor] = React.useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const [focused, setFocused] = React.useState(() => atMidnight(value));

  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const headingId = React.useId();

  React.useEffect(() => {
    setCursor(new Date(value.getFullYear(), value.getMonth(), 1));
    setFocused(atMidnight(value));
  }, [value]);

  /* Klick daneben und Escape schliessen den Kalender. */
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const el = gridRef.current?.querySelector<HTMLButtonElement>('[tabindex="0"]');
    el?.focus();
  }, [open, cursor]);

  const weekdays = React.useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        // 1. Januar 2024 war ein Montag.
        new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "narrow" }),
      ),
    [locale],
  );

  const days = React.useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Montag zuerst
    const gridStart = addDays(first, -offset);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [cursor]);

  const today = atMidnight(new Date());
  const monthLabel = cursor.toLocaleDateString(locale, { month: "long", year: "numeric" });

  const move = (days: number) => {
    const next = addDays(focused, days);
    setFocused(next);
    if (next.getMonth() !== cursor.getMonth() || next.getFullYear() !== cursor.getFullYear()) {
      setCursor(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
      ArrowUp: () => move(-7),
      ArrowDown: () => move(7),
      Home: () => move(-((focused.getDay() + 6) % 7)),
      End: () => move(6 - ((focused.getDay() + 6) % 7)),
      PageUp: () => shiftMonth(-1),
      PageDown: () => shiftMonth(1),
      Escape: () => {
        setOpen(false);
        triggerRef.current?.focus();
      },
      Enter: () => pick(focused),
      " ": () => pick(focused),
    };
    const fn = keys[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  const shiftMonth = (n: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + n, 1);
    setCursor(next);
    const day = Math.min(focused.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate());
    setFocused(new Date(next.getFullYear(), next.getMonth(), day));
  };

  const pick = (d: Date) => {
    onChange(atMidnight(d));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const start = startFromExpiry(value);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex w-full flex-col items-start gap-1 border border-border bg-card px-3 py-2.5 text-left outline-none transition-colors hover:border-foreground/50 focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="type-label text-muted-foreground">{label}</span>
        <span className="type-figure text-base text-foreground">{fmt(value)}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          className="absolute left-0 top-[calc(100%+4px)] z-40 w-[19rem] border border-foreground bg-popover p-3 shadow-[4px_4px_0_0_var(--border)]"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <NavButton onClick={() => shiftMonth(-1)} label={t.setup.prevMonth}>
              <ChevronLeft className="size-3.5" aria-hidden />
            </NavButton>
            <span id={headingId} aria-live="polite" className="type-board text-sm capitalize">
              {monthLabel}
            </span>
            <NavButton onClick={() => shiftMonth(1)} label={t.setup.nextMonth}>
              <ChevronRight className="size-3.5" aria-hidden />
            </NavButton>
          </div>

          <div className="grid grid-cols-7">
            {weekdays.map((w, i) => (
              <span key={i} className="type-label pb-1.5 text-center text-muted-foreground">
                {w}
              </span>
            ))}
          </div>

          <div
            ref={gridRef}
            role="grid"
            aria-labelledby={headingId}
            onKeyDown={onKeyDown}
            className="grid grid-cols-7 gap-px bg-border"
          >
            {days.map((d) => {
              const outside = d.getMonth() !== cursor.getMonth();
              const selected = sameDay(d, value);
              const isToday = sameDay(d, today);
              return (
                <button
                  key={d.getTime()}
                  type="button"
                  role="gridcell"
                  aria-selected={selected}
                  aria-current={isToday ? "date" : undefined}
                  tabIndex={sameDay(d, focused) ? 0 : -1}
                  onClick={() => pick(d)}
                  onFocus={() => setFocused(atMidnight(d))}
                  className={[
                    "type-figure py-1.5 text-center text-[0.8125rem] tabular-nums transition-colors",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal",
                    selected
                      ? "bg-foreground text-background"
                      : outside
                        ? "bg-card text-muted-foreground/45 hover:bg-accent"
                        : "bg-card text-foreground hover:bg-accent",
                    !selected && isToday ? "text-signal" : "",
                  ].join(" ")}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          {showValidity && (
            <p className="type-label mt-2.5 border-t border-border pt-2 text-muted-foreground normal-case tracking-[0.06em]">
              {validityLabel} {fmt(start)} – {fmt(value)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function NavButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-7 items-center justify-center border border-border bg-card text-muted-foreground transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
    </button>
  );
}
