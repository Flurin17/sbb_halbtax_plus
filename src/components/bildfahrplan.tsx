"use client";

/**
 * Bildfahrplan — der grafische Fahrplan der Bahn, auf Franken umgestellt.
 *
 * Zeit läuft nach rechts, Guthaben nach oben. Die zwei Geraden sind die
 * Fahrpläne, die man halten könnte; die rote Treppe ist der echte Verbrauch.
 * Gezeichnet wird auf der Tafel (.board), darum kommen die Farben aus
 * --chart-* und nicht aus den Papierfarben.
 */

import * as React from "react";
import { useI18n } from "@/lib/i18n";
import type { CumulativePoint } from "@/lib/csv";
import type { Metrics } from "@/lib/halbtax";
import { clamp } from "@/lib/halbtax";

const PAD = { top: 22, right: 20, bottom: 30, left: 54 };
const MOBILE_PAD = { top: 18, right: 12, bottom: 26, left: 42 };

interface Props {
  metrics: Metrics;
  points: CumulativePoint[];
  estimated: boolean;
}

export function Bildfahrplan({ metrics, points, estimated }: Props) {
  const { t, chf, num, date: fmtDate, locale } = useI18n();
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const [hover, setHover] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  const compact = width > 0 && width < 640;
  const pad = compact ? MOBILE_PAD : PAD;
  const height = compact ? 260 : 400;
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const { product, start, expiry, today, spent, projectedSpend } = metrics;
  const t0 = start.getTime();
  const t1 = expiry.getTime();
  const span = Math.max(1, t1 - t0);

  const yMax = React.useMemo(() => {
    const needed = Math.max(product.credit, spent, Math.min(projectedSpend, product.credit * 1.35));
    const step = product.credit >= 2000 ? 500 : 250;
    return Math.ceil(needed / step) * step;
  }, [product.credit, spent, projectedSpend]);

  const x = React.useCallback(
    (d: Date | number) => {
      const ms = typeof d === "number" ? d : d.getTime();
      return pad.left + ((clamp(ms, t0, t1) - t0) / span) * plotW;
    },
    [pad.left, plotW, span, t0, t1],
  );
  const y = React.useCallback(
    (v: number) => pad.top + plotH - (clamp(v, 0, yMax) / yMax) * plotH,
    [pad.top, plotH, yMax],
  );

  const months = React.useMemo(() => {
    const out: { ms: number; label: string; isYear: boolean }[] = [];
    const d = new Date(start.getFullYear(), start.getMonth(), 1);
    if (d.getTime() < t0) d.setMonth(d.getMonth() + 1);
    while (d.getTime() <= t1) {
      out.push({
        ms: d.getTime(),
        label: d.toLocaleDateString(locale, { month: "short" }).replace(".", "").slice(0, 3),
        isYear: d.getMonth() === 0,
      });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  }, [start, t0, t1, locale]);

  const yTicks = React.useMemo(() => {
    const step = yMax > 2400 ? 500 : yMax > 1200 ? 250 : 200;
    const out: number[] = [];
    for (let v = step; v <= yMax + 0.5; v += step) out.push(v);
    return out;
  }, [yMax]);

  const linePath = React.useMemo(() => {
    if (!width) return "";
    if (estimated || !points.length) {
      return `M ${x(t0).toFixed(1)} ${y(0).toFixed(1)} L ${x(today).toFixed(1)} ${y(spent).toFixed(1)}`;
    }
    const parts = [`M ${x(t0).toFixed(1)} ${y(0).toFixed(1)}`];
    let prev = 0;
    for (const p of points) {
      const px = x(p.date).toFixed(1);
      parts.push(`L ${px} ${y(prev).toFixed(1)}`, `L ${px} ${y(p.cumulative).toFixed(1)}`);
      prev = p.cumulative;
    }
    parts.push(`L ${x(today).toFixed(1)} ${y(prev).toFixed(1)}`);
    return parts.join(" ");
  }, [points, width, x, y, t0, today, estimated, spent]);

  const hovered = hover !== null ? points[hover] : null;
  const hasFuture = metrics.remainingDays > 0;
  const todayX = x(today);
  const uid = React.useId();

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (estimated || !points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (px < pad.left - 6 || px > pad.left + plotW + 6) return setHover(null);
    const ms = t0 + ((px - pad.left) / plotW) * span;
    let best = 0;
    let bestD = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(p.date.getTime() - ms);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setHover(best);
  };

  const angleOf = (target: number) =>
    (Math.atan2(y(target) - y(0), x(t1) - x(t0)) * 180) / Math.PI;

  const delta = hovered
    ? hovered.cumulative - ((hovered.date.getTime() - t0) / span) * product.price
    : 0;

  return (
    <div ref={wrapRef} className="w-full">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${t.chart.title}: ${chf(spent)} ${t.chart.credit} ${chf(product.credit)}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="touch-pan-y select-none overflow-visible"
        >
          <defs>
            <pattern
              id={`h${uid}`}
              width="8"
              height="8"
              patternTransform="rotate(45)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--chart-bonus)" strokeOpacity="0.28" strokeWidth="1" />
            </pattern>
            <clipPath id={`c${uid}`}>
              <rect x={pad.left} y={pad.top - 6} width={plotW} height={plotH + 6} />
            </clipPath>
          </defs>

          {/* Bonuszone */}
          <rect
            x={pad.left}
            y={y(product.credit)}
            width={plotW}
            height={Math.max(0, y(product.price) - y(product.credit))}
            fill={`url(#h${uid})`}
          />

          {/* Raster */}
          <g stroke="var(--chart-grid)" strokeWidth="1">
            {yTicks.map((v) => (
              <line key={v} x1={pad.left} y1={y(v)} x2={pad.left + plotW} y2={y(v)} />
            ))}
            {months.map((m) => (
              <line
                key={m.ms}
                x1={x(m.ms)}
                y1={pad.top}
                x2={x(m.ms)}
                y2={pad.top + plotH}
                strokeOpacity={m.isYear ? 1 : 0.55}
              />
            ))}
          </g>

          {/* Achsen */}
          <g stroke="var(--chart-fg)" strokeWidth="1" strokeOpacity="0.5">
            <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} />
            <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} />
          </g>

          <g className="type-label" fill="var(--chart-muted)" style={{ fontSize: compact ? 8.5 : 9.5 }}>
            {yTicks.map((v) => (
              <text key={v} x={pad.left - 8} y={y(v) + 3} textAnchor="end">
                {num(v)}
              </text>
            ))}
            {months.map((m, i) =>
              compact && i % 2 === 1 ? null : (
                <text key={m.ms} x={x(m.ms)} y={pad.top + plotH + 14} textAnchor="middle">
                  {m.label}
                </text>
              ),
            )}
          </g>

          {/* Schwellen */}
          <line
            x1={pad.left}
            y1={y(product.price)}
            x2={pad.left + plotW}
            y2={y(product.price)}
            stroke="var(--chart-fg)"
            strokeWidth="1.25"
            strokeOpacity="0.75"
          />
          <line
            x1={pad.left}
            y1={y(product.credit)}
            x2={pad.left + plotW}
            y2={y(product.credit)}
            stroke="var(--chart-bonus)"
            strokeWidth="1.25"
          />

          {/* Fahrpläne */}
          <g clipPath={`url(#c${uid})`}>
            <line x1={x(t0)} y1={y(0)} x2={x(t1)} y2={y(product.credit)} stroke="var(--chart-rail)" strokeWidth="1.25" />
            <line
              x1={x(t0)}
              y1={y(0)}
              x2={x(t1)}
              y2={y(product.price)}
              stroke="var(--chart-rail)"
              strokeWidth="1.25"
              strokeDasharray="5 4"
              strokeOpacity="0.8"
            />
          </g>

          {/* Zugnummern längs der Linie */}
          {!compact && (
            <g className="type-label" fill="var(--chart-rail)" style={{ fontSize: 9 }}>
              <text
                x={x(t0) + plotW * 0.7}
                y={y(product.credit * 0.7) - 7}
                transform={`rotate(${angleOf(product.credit)} ${x(t0) + plotW * 0.7} ${y(product.credit * 0.7) - 7})`}
              >
                {t.chart.fullPace}
              </text>
              <text
                x={x(t0) + plotW * 0.32}
                y={y(product.price * 0.32) - 7}
                transform={`rotate(${angleOf(product.price)} ${x(t0) + plotW * 0.32} ${y(product.price * 0.32) - 7})`}
              >
                {t.chart.breakEven}
              </text>
            </g>
          )}

          {/* Prognose */}
          {hasFuture && (
            <line
              x1={todayX}
              y1={y(spent)}
              x2={x(t1)}
              y2={y(projectedSpend)}
              stroke="var(--chart-signal)"
              strokeWidth="1.5"
              strokeDasharray="3 5"
              strokeOpacity="0.75"
            />
          )}

          {/* Der eigene Verbrauch */}
          <g clipPath={`url(#c${uid})`}>
            <path
              d={linePath}
              fill="none"
              stroke="var(--chart-signal)"
              strokeWidth={2.25}
              strokeLinejoin="miter"
              className="[stroke-dasharray:4000] [stroke-dashoffset:4000] motion-safe:animate-[draw_1100ms_cubic-bezier(0.22,0.7,0.28,1)_forwards] motion-reduce:[stroke-dasharray:none] motion-reduce:[stroke-dashoffset:0]"
            />
          </g>

          {/* Wo die Prognose die Guthabenlinie schneidet — die Station "leer" */}
          {metrics.exhaustDate && hasFuture && (
            <g>
              <line
                x1={x(metrics.exhaustDate)}
                y1={y(product.credit)}
                x2={x(metrics.exhaustDate)}
                y2={y(product.credit) + 11}
                stroke="var(--chart-signal)"
                strokeWidth="1.25"
              />
              <circle
                cx={x(metrics.exhaustDate)}
                cy={y(product.credit)}
                r={3}
                fill="var(--chart-signal)"
              />
              <text
                x={clamp(x(metrics.exhaustDate), pad.left + 4, pad.left + plotW - 4)}
                y={y(product.credit) + 22}
                textAnchor={
                  x(metrics.exhaustDate) > pad.left + plotW - 60
                    ? "end"
                    : x(metrics.exhaustDate) < pad.left + 60
                      ? "start"
                      : "middle"
                }
                className="type-label"
                fill="var(--chart-signal)"
                style={{ fontSize: 8.5 }}
              >
                {t.chart.runsOut} {fmtDate(metrics.exhaustDate)}
              </text>
            </g>
          )}

          {/* Heute */}
          <line
            x1={todayX}
            y1={pad.top - 6}
            x2={todayX}
            y2={pad.top + plotH}
            stroke="var(--chart-fg)"
            strokeWidth="1"
            strokeDasharray="2 3"
            strokeOpacity="0.6"
          />
          <text
            x={todayX}
            y={pad.top - 11}
            textAnchor={todayX > pad.left + plotW - 34 ? "end" : "middle"}
            className="type-label"
            fill="var(--chart-fg)"
            style={{ fontSize: 8.5 }}
          >
            {t.chart.today}
          </text>

          {/* Schwellenbeschriftung */}
          <g className="type-label" textAnchor="end" style={{ fontSize: 9 }}>
            <text x={pad.left + plotW - 3} y={y(product.credit) - 6} fill="var(--chart-bonus)">
              {t.chart.credit} {num(product.credit)}
            </text>
            <text x={pad.left + plotW - 3} y={y(product.price) - 6} fill="var(--chart-fg)" fillOpacity="0.8">
              {t.chart.deposit} {num(product.price)}
            </text>
          </g>

          {/* Zeiger */}
          {hovered && (
            <g>
              <line
                x1={x(hovered.date)}
                y1={pad.top}
                x2={x(hovered.date)}
                y2={pad.top + plotH}
                stroke="var(--chart-fg)"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              <circle
                cx={x(hovered.date)}
                cy={y(hovered.cumulative)}
                r={3.5}
                fill="var(--chart-signal)"
                stroke="var(--board)"
                strokeWidth={1.5}
              />
            </g>
          )}
        </svg>
      )}

      <div className="mt-1 flex min-h-[1.5rem] flex-wrap items-baseline gap-x-4 gap-y-1">
        {hovered ? (
          <>
            <span className="type-label text-board-fg">{fmtDate(hovered.date)}</span>
            <span className="type-figure text-[0.8125rem] text-board-fg">{chf(hovered.cumulative)}</span>
            <span className="type-label text-board-muted">+{chf(hovered.amount)}</span>
            <span
              className="type-label"
              style={{ color: delta >= 0 ? "var(--chart-rail)" : "var(--chart-signal)" }}
            >
              {Math.abs(delta) < 1
                ? t.chart.onPace
                : delta > 0
                  ? t.chart.ahead(chf(delta))
                  : t.chart.behind(chf(-delta))}
            </span>
          </>
        ) : (
          estimated && <span className="type-label text-board-muted">{t.chart.estimated}</span>
        )}
      </div>
    </div>
  );
}
