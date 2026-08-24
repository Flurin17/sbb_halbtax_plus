/**
 * Liest den Bestellungs-Export aus sbb.ch/de/profil/bestellungen.
 *
 * Der Export sieht (Stand 2026) so aus:
 *   Tarif,Strecke,Via (optional),Preis,Mitreisende,Reisedatum,Gültigkeit,
 *   Bestelldatum,Bestellnummer,Zahlungsmittel,E-Mail Käufer:in
 *
 * Verlassen wollen wir uns darauf nicht: Trennzeichen, Spaltenreihenfolge und
 * Zahlenformat werden erkannt, Spalten über ihre Namen gesucht.
 */

export interface Ticket {
  id: string;
  /** Reisedatum, ersatzweise Bestelldatum */
  date: Date;
  amount: number;
  tariff: string;
  route: string;
  via: string;
  payment: string;
  orderNo: string;
  /** true, wenn mit Halbtax-PLUS-Guthaben bezahlt */
  fromCredit: boolean;
}

export interface ParseResult {
  tickets: Ticket[];
  /** Zeilen, die nicht gelesen werden konnten */
  skipped: number;
  /** Doppelte Bestellnummern */
  duplicates: number;
  columns: string[];
  paymentMethods: string[];
}

export class CsvError extends Error {}

const HALBTAX_PLUS = /halbtax\s*plus/i;

/* --------------------------------------------------------------- Zerlegen */

/** RFC-4180-Zerleger: Anführungszeichen, verdoppelte Quotes und Zeilenumbrüche in Feldern. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }

    if (c === '"' && field === "") {
      quoted = true;
    } else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

function detectDelimiter(firstLine: string): string {
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = -1;
  for (const d of candidates) {
    const count = firstLine.split(d).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return bestCount > 0 ? best : ",";
}

/* ------------------------------------------------------------ Feldparser */

const normalise = (s: string) =>
  s
    .replace(/^﻿/, "")
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]/g, "");

/** Erste Spalte, deren Name eines der Muster enthält. */
function columnIndex(headers: string[], patterns: string[]): number {
  const norm = headers.map(normalise);
  for (const p of patterns) {
    const exact = norm.indexOf(p);
    if (exact !== -1) return exact;
  }
  for (const p of patterns) {
    const partial = norm.findIndex((h) => h.includes(p));
    if (partial !== -1) return partial;
  }
  return -1;
}

/** "CHF 1'234.50", "1.234,50", "29.80", "-4.30" → Zahl. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/[ \s]/g, "");
  if (!s) return null;
  const negative = /^-/.test(s) || /^\(.*\)$/.test(s);
  s = s.replace(/^\(|\)$/g, "").replace(/(chf|fr\.?|sfr)/gi, "").replace(/['’`]/g, "");
  s = s.replace(/^[-+]/, "");

  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot !== -1 && lastComma !== -1) {
    // Das hintere Zeichen trennt die Rappen.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma !== -1) {
    // Ein Komma mit genau zwei Stellen dahinter ist ein Dezimalkomma.
    s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  }

  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** "24.08.2026", "24.08.2026 00:00 - …", "2026-08-24", "24/08/2026" → Datum. */
export function parseDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;

  let m = s.match(/(\d{1,2})[.](\d{1,2})[.](\d{4})/);
  if (m) return valid(new Date(+m[3], +m[2] - 1, +m[1]));

  m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(new Date(+m[1], +m[2] - 1, +m[3]));

  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return valid(new Date(+m[3], +m[2] - 1, +m[1]));

  return null;
}

function valid(d: Date): Date | null {
  return Number.isNaN(d.getTime()) ? null : d;
}

/* -------------------------------------------------------------- Einlesen */

export function parseSbbCsv(text: string): ParseResult {
  const clean = text.replace(/^﻿/, "").trim();
  if (!clean) throw new CsvError("Die Datei ist leer.");

  const delimiter = detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? "");
  const rows = parseDelimited(clean, delimiter);
  if (rows.length < 2) throw new CsvError("Die Datei enthält keine Bestellungen.");

  const headers = rows[0].map((h) => h.trim());
  const iAmount = columnIndex(headers, ["preis", "betrag", "prix", "prezzo", "price", "amount"]);
  const iTravel = columnIndex(headers, ["reisedatum", "datedevoyage", "traveldate", "gultigkeit"]);
  const iOrdered = columnIndex(headers, ["bestelldatum", "datum", "orderdate", "date"]);
  const iTariff = columnIndex(headers, ["tarif", "produkt", "product", "titre"]);
  const iRoute = columnIndex(headers, ["strecke", "parcours", "route", "von"]);
  const iVia = columnIndex(headers, ["via", "viaoptional"]);
  const iPayment = columnIndex(headers, ["zahlungsmittel", "zahlungsart", "moyendepaiement", "payment"]);
  const iOrderNo = columnIndex(headers, ["bestellnummer", "numerodecommande", "ordernumber"]);

  if (iAmount === -1) {
    throw new CsvError(
      `Keine Preisspalte gefunden. Gelesene Spalten: ${headers.join(", ") || "—"}`,
    );
  }
  const iDate = iTravel !== -1 ? iTravel : iOrdered;
  if (iDate === -1) {
    throw new CsvError(
      `Keine Datumsspalte gefunden. Gelesene Spalten: ${headers.join(", ") || "—"}`,
    );
  }

  const at = (row: string[], i: number) => (i >= 0 ? (row[i] ?? "").trim() : "");

  const tickets: Ticket[] = [];
  const seen = new Set<string>();
  const payments = new Set<string>();
  let skipped = 0;
  let duplicates = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const amount = parseAmount(at(row, iAmount));
    const date = parseDate(at(row, iDate)) ?? parseDate(at(row, iOrdered));
    if (amount === null || !date) {
      skipped++;
      continue;
    }

    const orderNo = at(row, iOrderNo);
    const payment = at(row, iPayment);
    if (payment) payments.add(payment);

    const key = orderNo || `${date.getTime()}|${amount}|${at(row, iRoute)}|${r}`;
    if (orderNo && seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);

    tickets.push({
      id: key,
      date,
      amount,
      tariff: at(row, iTariff),
      route: at(row, iRoute),
      via: at(row, iVia),
      payment,
      orderNo,
      fromCredit: HALBTAX_PLUS.test(payment),
    });
  }

  if (!tickets.length) {
    throw new CsvError("Keine Zeile liess sich lesen — stimmt das Datei­format?");
  }

  tickets.sort((a, b) => a.date.getTime() - b.date.getTime());

  return {
    tickets,
    skipped,
    duplicates,
    columns: headers,
    paymentMethods: [...payments].sort(),
  };
}

/* --------------------------------------------------------------- Auswerten */

export const inWindow = (t: Ticket, start: Date, end: Date) =>
  t.date.getTime() >= start.getTime() && t.date.getTime() <= end.getTime();

export function sumAmount(tickets: Ticket[]): number {
  return tickets.reduce((s, t) => s + t.amount, 0);
}

export interface CumulativePoint {
  date: Date;
  cumulative: number;
  amount: number;
  count: number;
}

/** Ein Punkt pro Tag mit Umsatz — die Treppe im Bildfahrplan. */
export function cumulativeByDay(tickets: Ticket[]): CumulativePoint[] {
  const byDay = new Map<number, { amount: number; count: number }>();
  for (const t of tickets) {
    const key = new Date(t.date.getFullYear(), t.date.getMonth(), t.date.getDate()).getTime();
    const cur = byDay.get(key) ?? { amount: 0, count: 0 };
    cur.amount += t.amount;
    cur.count += 1;
    byDay.set(key, cur);
  }
  let running = 0;
  return [...byDay.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, v]) => {
      running += v.amount;
      return { date: new Date(key), cumulative: running, amount: v.amount, count: v.count };
    });
}

export interface MonthBucket {
  key: string;
  label: string;
  date: Date;
  amount: number;
  count: number;
}

export function byMonth(tickets: Ticket[]): MonthBucket[] {
  const map = new Map<string, MonthBucket>();
  for (const t of tickets) {
    const d = new Date(t.date.getFullYear(), t.date.getMonth(), 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const cur =
      map.get(key) ??
      {
        key,
        date: d,
        label: d.toLocaleDateString("de-CH", { month: "short", year: "2-digit" }),
        amount: 0,
        count: 0,
      };
    cur.amount += t.amount;
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}
