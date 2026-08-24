"use client";

import * as React from "react";
import { ArrowRight, FileText, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { CsvError, parseSbbCsv, type ParseResult } from "@/lib/csv";
import { DatePicker } from "@/components/date-picker";
import {
  bonusOf,
  expiryFromStart,
  productsFor,
  startFromExpiry,
  type Audience,
  type TierId,
} from "@/lib/halbtax";

interface Props {
  audience: Audience;
  tier: TierId | null;
  expiry: Date;
  /** Restguthaben, wie es auf der Karte steht */
  remaining: number;
  /** Verbrauch, der sich daraus ergibt — nur als Kontrolle sichtbar */
  spent: number;
  remainingFromOrders: number | null;
  usingOrders: boolean;
  fileName: string | null;
  orderCount: number;
  creditCount: number;
  inferred: boolean;
  onAudience: (a: Audience) => void;
  onTier: (t: TierId) => void;
  onExpiry: (d: Date) => void;
  onRemaining: (n: number) => void;
  onUseOrders: () => void;
  onParsed: (r: ParseResult, fileName: string) => void;
  onClearFile: () => void;
  onSubmit: () => void;
}

/** Der Bestellschein: alles auf einem Blatt, dann wird gezeichnet. */
export function SetupForm(props: Props) {
  const { t, chf, chf0, date } = useI18n();
  const start = startFromExpiry(props.expiry);
  const ready = props.tier !== null;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-16">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit();
        }}
        className="border border-foreground bg-card"
      >
        {/* Kopfzeile wie auf dem Billett */}
        <div className="board flex items-baseline justify-between gap-4 px-5 py-3 sm:px-7">
          <span className="type-board-black text-[0.9375rem] leading-none">
            Halbtax <span className="text-signal">PLUS</span>
          </span>
          <span className="type-label text-board-muted">{date(new Date())}</span>
        </div>

        <div className="px-5 py-7 sm:px-7 sm:py-9">
          <h1 className="type-board-black text-balance text-[2rem] leading-[1.05] sm:text-[2.75rem]">
            {t.form.title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t.form.intro}</p>

          <div className="mt-8 space-y-7">
            <Row label={t.setup.audience}>
              <div className="grid grid-cols-2 gap-px bg-border">
                {(["erwachsene", "jugend"] as Audience[]).map((a) => {
                  const on = props.audience === a;
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => props.onAudience(a)}
                      aria-pressed={on}
                      className={[
                        "px-3 py-3 text-left transition-colors",
                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                        on ? "bg-foreground text-background" : "bg-card hover:bg-accent",
                      ].join(" ")}
                    >
                      <span className="type-board block text-sm leading-none">
                        {a === "jugend" ? t.setup.youth : t.setup.adult}
                      </span>
                      <span
                        className={`type-label mt-1.5 block ${on ? "text-background/60" : "text-muted-foreground"}`}
                      >
                        {a === "jugend" ? t.setup.youthHint : t.setup.adultHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Row>

            <Row label={t.setup.tier}>
              <div className="grid grid-cols-3 gap-px bg-border">
                {productsFor(props.audience).map((p) => {
                  const on = props.tier === p.tier;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => props.onTier(p.tier)}
                      aria-pressed={on}
                      className={[
                        "px-3 py-3 text-left transition-colors",
                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                        on ? "bg-foreground text-background" : "bg-card hover:bg-accent",
                      ].join(" ")}
                    >
                      <span className="type-board-black block text-2xl leading-none tabular-nums">
                        {p.tier}
                      </span>
                      <span
                        className={`type-figure mt-2 block text-xs ${on ? "text-background/70" : "text-muted-foreground"}`}
                      >
                        {t.setup.get} {chf0(p.price)}
                      </span>
                      <span
                        className={`type-label mt-1 block ${on ? "text-bonus" : "text-bonus"}`}
                      >
                        +{chf0(bonusOf(p))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Row>

            <Row label={t.setup.validity}>
              <DatePicker
                value={props.expiry}
                onChange={props.onExpiry}
                label={t.setup.expiry}
                showValidity
                validityLabel={t.setup.validFor}
              />
              <p className="type-label mt-2 flex flex-wrap items-baseline gap-x-2 text-muted-foreground normal-case tracking-[0.06em]">
                <span className="text-foreground">
                  {t.setup.runsFrom} <span className="type-figure">{date(start)}</span>
                </span>
                <span>{t.setup.oneYear}</span>
              </p>
            </Row>

            <Row label={t.setup.used}>
              <div className="flex items-baseline gap-2 border border-border bg-card px-3 py-2.5 focus-within:border-foreground">
                <span className="type-label text-muted-foreground">CHF</span>
                <input
                  type="number"
                  min={0}
                  step="0.05"
                  inputMode="decimal"
                  aria-label={t.setup.used}
                  value={Math.round(props.remaining * 100) / 100}
                  onChange={(e) => props.onRemaining(Math.max(0, Number(e.target.value) || 0))}
                  className="type-figure w-full bg-transparent text-lg outline-none"
                />
                <span className="type-label shrink-0 text-muted-foreground">
                  {props.usingOrders ? t.setup.fromOrders : t.setup.byHand}
                </span>
              </div>
              <p className="type-label mt-2 flex flex-wrap items-baseline gap-x-3 text-muted-foreground normal-case tracking-[0.06em]">
                <span className="text-foreground type-figure">{t.setup.usedDerived(chf(props.spent))}</span>
                <span>{t.setup.usedHint}</span>
                {props.remainingFromOrders !== null && !props.usingOrders && (
                  <button
                    type="button"
                    onClick={props.onUseOrders}
                    className="text-rail underline underline-offset-2 hover:no-underline"
                  >
                    {t.setup.useOrders}
                  </button>
                )}
              </p>
            </Row>

            <Row label={t.upload.title}>
              <FilePicker
                fileName={props.fileName}
                orderCount={props.orderCount}
                creditCount={props.creditCount}
                onParsed={props.onParsed}
                onClear={props.onClearFile}
              />
              {props.inferred && (
                <p className="type-label mt-2 text-rail">{t.form.inferred}</p>
              )}
            </Row>
          </div>
        </div>

        {/* Perforation — hier wird abgerissen */}
        <div
          aria-hidden
          className="h-px w-full"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to right, var(--border) 0 6px, transparent 6px 12px)",
          }}
        />

        <button
          type="submit"
          disabled={!ready}
          className="group flex w-full items-center justify-between gap-3 bg-foreground px-5 py-4 text-background transition-colors hover:bg-signal focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-signal disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:px-7 sm:py-5"
        >
          <span className="type-board-black text-lg leading-none sm:text-xl">{t.form.submit}</span>
          <ArrowRight
            className="size-5 shrink-0 transition-transform motion-safe:group-hover:translate-x-1"
            aria-hidden
          />
        </button>
      </form>

      <p className="type-label mt-4 text-center text-muted-foreground normal-case tracking-[0.06em]">
        {t.upload.privacy}
      </p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="type-label mb-2.5 text-muted-foreground">{label}</h2>
      {children}
    </section>
  );
}

function FilePicker({
  fileName,
  orderCount,
  creditCount,
  onParsed,
  onClear,
}: {
  fileName: string | null;
  orderCount: number;
  creditCount: number;
  onParsed: (r: ParseResult, fileName: string) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handle = React.useCallback(
    async (file: File) => {
      setError(null);
      if (!/\.(csv|txt)$/i.test(file.name) && file.type && !/csv|text/i.test(file.type)) {
        setError(t.upload.wrongType);
        return;
      }
      try {
        const result = parseSbbCsv(await file.text());
        onParsed(result, file.name);
        toast.success(t.upload.success(result.tickets.length));
      } catch (err) {
        setError(err instanceof CsvError ? err.message : String(err));
      }
    },
    [onParsed, t],
  );

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handle(file);
          e.target.value = "";
        }}
      />

      {fileName ? (
        <div className="flex items-center gap-3 border border-border bg-card px-3 py-3">
          <FileText className="size-4 shrink-0 text-rail" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] text-foreground">{fileName}</p>
            <p className="type-label mt-0.5 text-muted-foreground">
              {t.upload.counts(orderCount, creditCount)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="type-label shrink-0 text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            {t.upload.replace}
          </button>
          <button
            type="button"
            onClick={onClear}
            aria-label={t.upload.remove}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handle(file);
          }}
          className={[
            "flex w-full items-center gap-3 border border-dashed px-3 py-4 text-left transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            dragging ? "border-signal bg-signal-soft/40" : "border-input bg-card hover:border-foreground/50",
          ].join(" ")}
        >
          <Upload className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block text-[0.8125rem] text-foreground">{t.upload.drop}</span>
            <span className="type-label mt-0.5 block text-muted-foreground">{t.upload.how}</span>
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="mt-2 border-l-[3px] border-signal px-2.5 py-1.5 text-xs text-foreground">
          {error}
        </p>
      )}
    </div>
  );
}

export { expiryFromStart };
