/**
 * Halbtax PLUS — Preise, Laufzeit und die Rechnung dahinter.
 *
 * Regeln (SBB, Stand 2026):
 *  - Du zahlst `price` und bekommst `credit` als Reiseguthaben. Die Differenz ist der Bonus.
 *  - Verbraucht wird zuerst die eigene Einzahlung, danach der Bonus ("Bonusphase").
 *  - Am Ende der einjährigen Laufzeit wird das Restguthaben bis zum einbezahlten
 *    Betrag zurückerstattet, der ungenutzte Bonus verfällt.
 *  - Sobald die Bonusphase beginnt, kann ein neues Paket gelöst werden.
 *
 * Daraus folgt: unter dem Einzahlungsbetrag verlierst du kein Geld, du gewinnst nur
 * keines. Jeder Franken, den du über den Einzahlungsbetrag hinaus verfährst, ist
 * ein Franken Ersparnis — bis der Bonus aufgebraucht ist.
 */

export type Audience = "erwachsene" | "jugend";
export type TierId = 1000 | 2000 | 3000;

export interface Product {
  id: string;
  audience: Audience;
  tier: TierId;
  /** Einzahlung in CHF */
  price: number;
  /** Reiseguthaben in CHF */
  credit: number;
}

export const PRODUCTS: Product[] = [
  { id: "erwachsene-1000", audience: "erwachsene", tier: 1000, price: 800, credit: 1000 },
  { id: "erwachsene-2000", audience: "erwachsene", tier: 2000, price: 1500, credit: 2000 },
  { id: "erwachsene-3000", audience: "erwachsene", tier: 3000, price: 2100, credit: 3000 },
  { id: "jugend-1000", audience: "jugend", tier: 1000, price: 600, credit: 1000 },
  { id: "jugend-2000", audience: "jugend", tier: 2000, price: 1125, credit: 2000 },
  { id: "jugend-3000", audience: "jugend", tier: 3000, price: 1575, credit: 3000 },
];

export const AUDIENCE_LABEL: Record<Audience, string> = {
  erwachsene: "Erwachsene",
  jugend: "Jugend",
};

export function findProduct(audience: Audience, tier: TierId): Product {
  const p = PRODUCTS.find((x) => x.audience === audience && x.tier === tier);
  if (!p) throw new Error(`Kein Paket für ${audience}/${tier}`);
  return p;
}

export function productsFor(audience: Audience): Product[] {
  return PRODUCTS.filter((p) => p.audience === audience).sort((a, b) => a.tier - b.tier);
}

export const bonusOf = (p: Product) => p.credit - p.price;
/** Bonus je einbezahltem Franken. */
export const bonusRateOf = (p: Product) => bonusOf(p) / p.price;
export const productName = (p: Product) =>
  p.audience === "jugend" ? `Halbtax PLUS Jugend ${p.tier}` : `Halbtax PLUS ${p.tier}`;

/* ------------------------------------------------------------------ Daten */

export const DAY_MS = 86_400_000;

/** Lokales Datum ohne Zeitanteil — alle Rechnungen laufen auf ganzen Tagen. */
export function atMidnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toISODate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Kalenderjahre addieren; 29. Februar fällt auf den 28. zurück. */
export function addYears(d: Date, n: number): Date {
  const r = new Date(d.getFullYear() + n, d.getMonth(), d.getDate());
  if (r.getMonth() !== d.getMonth()) r.setDate(0);
  return r;
}

export function diffDays(a: Date, b: Date): number {
  return Math.round((atMidnight(a).getTime() - atMidnight(b).getTime()) / DAY_MS);
}

/** Ablauf → erster Gültigkeitstag: ein Jahr zurück, plus einen Tag. */
export function startFromExpiry(expiry: Date): Date {
  return addDays(addYears(expiry, -1), 1);
}

/** Erster Gültigkeitstag → Ablauf: ein Jahr vor, minus einen Tag. */
export function expiryFromStart(start: Date): Date {
  return addDays(addYears(start, 1), -1);
}

/* --------------------------------------------------------------- Rechnung */

/** Was ein Paket bei einem Reisebudget von `spend` einbringt — ein Paket, keine Kette. */
export function savingsFor(p: Product, spend: number): number {
  return Math.max(0, Math.min(spend, p.credit) - p.price);
}

/**
 * Ersparnis, wenn nach Aufbrauchen des Guthabens direkt ein neues Paket gelöst wird.
 * Vielfahrer:innen kaufen im Jahr mehrere Pakete — dann zählt der Bonus pro Paket.
 */
export function chainedSavings(p: Product, spend: number): { savings: number; packages: number } {
  if (spend <= 0) return { savings: 0, packages: 0 };
  const full = Math.floor(spend / p.credit);
  const rest = spend - full * p.credit;
  const restSavings = savingsFor(p, rest);
  return {
    savings: full * bonusOf(p) + restSavings,
    // Ein Restpaket zählt nur, wenn es sich überhaupt lohnt zu lösen.
    packages: full + (restSavings > 0 ? 1 : 0),
  };
}

export type PhaseId = "vor-breakeven" | "bonusphase" | "aufgebraucht";

export interface Metrics {
  product: Product;
  start: Date;
  expiry: Date;
  today: Date;
  spent: number;

  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  /** 0…1, wie viel der Laufzeit vorbei ist */
  timeShare: number;

  /** Stand, um am Ablauftag genau bei der Einzahlung zu landen */
  onScheduleBreakEven: number;
  /** Stand, um am Ablauftag genau das ganze Guthaben verbraucht zu haben */
  onScheduleFull: number;

  remainingCredit: number;
  /** Was heute noch zurückerstattet würde */
  refundableToday: number;
  /** Bereits verbrauchter Bonus */
  bonusUsed: number;
  /** Bonus, der bei sofortigem Stopp verfallen würde */
  bonusAtRisk: number;
  /** Bis zum Break-even fehlender Umsatz */
  toBreakEven: number;

  pace: number;
  paceForBreakEven: number;
  paceForFull: number;

  projectedSpend: number;
  projectedSavings: number;
  projectedRefund: number;
  breakEvenDate: Date | null;
  exhaustDate: Date | null;

  phase: PhaseId;
  /** Ersparnis, die beim aktuellen Stand schon feststeht */
  lockedInSavings: number;
  /** Maximal möglicher Bonus des Pakets */
  maxSavings: number;
}

export function computeMetrics(args: {
  product: Product;
  start: Date;
  expiry: Date;
  today: Date;
  spent: number;
}): Metrics {
  const { product, start, expiry, spent } = args;
  const today = atMidnight(args.today);

  const totalDays = Math.max(1, diffDays(expiry, start) + 1);
  const elapsedDays = clamp(diffDays(today, start) + 1, 0, totalDays);
  const remainingDays = totalDays - elapsedDays;
  const timeShare = elapsedDays / totalDays;

  const remainingCredit = Math.max(0, product.credit - spent);
  const refundableToday = Math.max(0, product.price - spent);
  // Mehr als den Bonus kann man nicht einfahren, auch wenn mehr verfahren wurde.
  const bonusUsed = Math.min(bonusOf(product), Math.max(0, spent - product.price));
  const bonusAtRisk = Math.max(0, bonusOf(product) - bonusUsed);
  const toBreakEven = refundableToday;

  const pace = elapsedDays > 0 ? spent / elapsedDays : 0;
  const paceForBreakEven = remainingDays > 0 ? toBreakEven / remainingDays : toBreakEven > 0 ? Infinity : 0;
  const paceForFull = remainingDays > 0 ? remainingCredit / remainingDays : remainingCredit > 0 ? Infinity : 0;

  const projectedSpend = spent + pace * remainingDays;

  const daysTo = (target: number) => {
    if (spent >= target) return 0;
    if (pace <= 0) return null;
    return Math.ceil((target - spent) / pace);
  };
  const dTo = (target: number) => {
    const d = daysTo(target);
    if (d === null) return null;
    const date = addDays(today, d);
    return date > expiry ? null : date;
  };

  const phase: PhaseId =
    spent >= product.credit ? "aufgebraucht" : spent >= product.price ? "bonusphase" : "vor-breakeven";

  return {
    product,
    start,
    expiry,
    today,
    spent,
    totalDays,
    elapsedDays,
    remainingDays,
    timeShare,
    onScheduleBreakEven: product.price * timeShare,
    onScheduleFull: product.credit * timeShare,
    remainingCredit,
    refundableToday,
    bonusUsed,
    bonusAtRisk,
    toBreakEven,
    pace,
    paceForBreakEven,
    paceForFull,
    projectedSpend,
    projectedSavings: savingsFor(product, projectedSpend),
    projectedRefund: Math.max(0, product.price - projectedSpend),
    breakEvenDate: dTo(product.price),
    exhaustDate: dTo(product.credit),
    phase,
    lockedInSavings: bonusUsed,
    maxSavings: bonusOf(product),
  };
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/* ------------------------------------------------------------ Empfehlung */

export interface Ranked {
  product: Product;
  savings: number;
  packages: number;
  /** Effektive Kosten der Reisen bei diesem Paket */
  effectiveCost: number;
  isCurrent: boolean;
  isBest: boolean;
}

/** Alle Pakete einer Zielgruppe, sortiert nach Ersparnis bei `annualSpend`. */
export function rankProducts(
  audience: Audience,
  annualSpend: number,
  current?: Product,
): Ranked[] {
  const rows = productsFor(audience).map((product) => {
    const { savings, packages } = chainedSavings(product, annualSpend);
    return {
      product,
      savings,
      packages,
      effectiveCost: annualSpend - savings,
      isCurrent: current?.id === product.id,
      isBest: false,
    };
  });
  const best = Math.max(...rows.map((r) => r.savings));
  for (const r of rows) r.isBest = best > 0 && r.savings === best;
  return rows.sort((a, b) => b.savings - a.savings || a.product.tier - b.product.tier);
}

/* ---------------------------------------------------------------- Verdikt */

export type Tone = "good" | "warn" | "tight" | "done";

/**
 * Der Ton des Verdikts. Der Text dazu kommt aus der Sprachdatei — hier steckt
 * nur die Regel, wie es um das Paket steht.
 */
export function verdictTone(m: Metrics): Tone {
  if (m.phase === "aufgebraucht") return "done";
  if (m.phase === "bonusphase") return "good";
  if (m.projectedSpend >= m.product.price) return "good";
  const behind = m.onScheduleBreakEven - m.spent;
  return behind > m.product.price * 0.15 ? "warn" : "tight";
}

export function dateLabel(d: Date, locale: string): string {
  return d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}
