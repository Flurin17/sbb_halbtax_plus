"use client";

import * as React from "react";
import type { Metrics, Tone } from "@/lib/halbtax";
import { diffDays, verdictTone } from "@/lib/halbtax";

export type Lang = "en" | "de";
export const LANGS: { id: Lang; label: string; long: string }[] = [
  { id: "en", label: "EN", long: "English" },
  { id: "de", label: "DE", long: "Deutsch" },
];

export interface Verdict {
  tone: Tone;
  tag: string;
  headline: string;
  action: string;
}

/** Die grosse Anzeige: wann das Guthaben leer ist. */
export interface Headline {
  label: string;
  value: string;
  sub: string;
  /** true, wenn die Laufzeit endet, bevor das Guthaben aufgebraucht ist */
  shortfall: boolean;
}

interface Fmt {
  chf: (n: number) => string;
  chf0: (n: number) => string;
  num: (n: number) => string;
  date: (d: Date) => string;
}

type Dict = ReturnType<typeof en>;

/* --------------------------------------------------------------- English */

function en(f: Fmt) {
  return {
    subtitle: "Credit tracker",
    language: "Language",
    theme: "Switch theme",

    form: {
      eyebrow: "Half-fare travelcard PLUS",
      title: "What’s on your card?",
      intro: "Four answers and the year draws itself.",
      submit: "Build my dashboard",
      edit: "Edit",
      back: "Back to the form",
      usedOr: "or read it from your orders",
      inferred: "Filled in from your export",
    },

    setup: {
      title: "Your package",
      audience: "Category",
      adult: "Adult",
      youth: "Youth",
      adultHint: "25+",
      youthHint: "6–24",
      tier: "Tier",
      get: "for",
      validity: "Validity",
      expiry: "Expires on",
      start: "Starts",
      runsFrom: "Runs from",
      oneYear: "Always one year — the start is counted back for you.",
      prevMonth: "Previous month",
      nextMonth: "Next month",
      validFor: "Valid",
      used: "Credit left",
      usedHint: "the balance your SBB app shows",
      usedDerived: (v: string) => `${v} used so far`,
      fromOrders: "from orders",
      byHand: "typed in",
      useOrders: "read it from my orders",
      reset: "Clear all",
    },

    upload: {
      title: "Orders",
      drop: "Drop the SBB export",
      browse: "choose file",
      how: "sbb.ch → Profile → Orders → Export",
      privacy: "Read in your browser only.",
      counts: (total: number, credit: number) => `${total} orders · ${credit} on credit`,
      replace: "Replace",
      remove: "Remove",
      wrongType: "Not a CSV file.",
      success: (n: number) => `${n} orders read.`,
    },

    band: {
      day: (a: number, b: number) => `Day ${a} / ${b}`,
      left: (n: number) => `${n} days left`,
      lastDay: "Last day",
      expired: "Expired",
      used: "Used",
      remaining: "Left",
    },

    head: (m: Metrics, ranOut: Date | null): Headline => {
      if (m.phase === "aufgebraucht")
        return {
          label: "Ran out",
          value: ranOut ? f.date(ranOut) : "—",
          sub: `${f.chf0(m.maxSavings)} of bonus banked`,
          shortfall: false,
        };
      if (m.exhaustDate) {
        const inDays = diffDays(m.exhaustDate, m.today);
        const spare = diffDays(m.expiry, m.exhaustDate);
        return {
          label: "Runs out",
          value: f.date(m.exhaustDate),
          sub: `in ${inDays} days · ${spare} days before it expires`,
          shortfall: false,
        };
      }
      const lost = m.spent < m.product.price ? m.maxSavings : m.product.credit - m.projectedSpend;
      return {
        label: "Expires with credit left",
        value: f.date(m.expiry),
        sub: `${f.chf0(lost)} of bonus would be lost`,
        shortfall: true,
      };
    },

    burn: {
      rate: "Burn rate",
      needed: "Needed",
      left: "Credit left",
      perDay: "/ day",
      perWeek: (v: string) => `${v} / week`,
      none: "—",
      multiple: (x: string) => `you are at ${x}×`,
      short: (x: string) => `you are at ${x}×`,
    },

    chart: {
      title: "The year as a graphic timetable",
      breakEven: "break-even pace",
      fullPace: "full-credit pace",
      today: "today",
      runsOut: "runs out",
      bonus: "bonus",
      deposit: "deposit",
      credit: "credit",
      ahead: (v: string) => `${v} ahead`,
      behind: (v: string) => `${v} behind`,
      onPace: "on pace",
      estimated: "Straight line — upload your orders for the real shape",
    },

    verdict: (m: Metrics): Verdict => {
      const tone = verdictTone(m);
      const p = m.product;
      const days = m.remainingDays;

      if (tone === "done")
        return {
          tone,
          tag: "Used up",
          headline: "The credit is gone, and the whole bonus came with it.",
          action:
            days > 0
              ? "Buy the next package — it starts tomorrow and you are back on bonus."
              : "Buy the next package whenever you travel again.",
        };

      if (m.phase === "bonusphase")
        return {
          tone,
          tag: "Bonus phase",
          headline: `Your own ${f.chf0(p.price)} is spent. Everything from here is free.`,
          action:
            days <= 0
              ? "Whatever is left expires today."
              : m.exhaustDate
                ? `The credit runs out around ${f.date(
                    m.exhaustDate,
                  )} — buy the next package that day and stay on bonus.`
                : `${f.chf(m.paceForFull)} a day clears the rest by ${f.date(
                    m.expiry,
                  )}. Unspent bonus is not paid out.`,
        };

      if (tone === "good")
        return {
          tone,
          tag: "On pace",
          headline: m.breakEvenDate
            ? `On pace — you clear your deposit around ${f.date(m.breakEvenDate)}.`
            : "On pace to clear your deposit before the year is out.",
          action: m.exhaustDate
            ? `Credit runs out around ${f.date(m.exhaustDate)}. Buy the next package then.`
            : `${f.chf(m.paceForFull)} a day would take the full bonus.`,
        };

      return {
        tone,
        tag: "Below break-even",
        headline: `At this pace you finish ${f.chf0(
          Math.max(0, p.price - m.projectedSpend),
        )} short of your own deposit.`,
        action:
          days > 0
            ? `${f.chf(m.paceForBreakEven)} a day gets you there. Unspent deposit is refunded; the bonus is not.`
            : "Your unspent deposit is refunded about 15 days after expiry.",
      };
    },

    tiles: {
      banked: "Bonus banked",
      atRisk: "Bonus at risk",
      refundable: "Refundable today",
      breakEven: "Break-even",
      forecast: "Year-end forecast",
      done: "cleared",
      never: "—",
    },

    rec: {
      title: "Best package for your year",
      basisHistory: "last 12 months",
      basisProjection: "this year’s forecast",
      basisManual: "custom",
      colPackage: "Package",
      colPrice: "Pay",
      colCredit: "Get",
      colPackages: "×/yr",
      colSavings: "Saves",
      colEffective: "Travel costs",
      best: "Best",
      current: "Yours",
      none: "—",
      verdictSwitch: (from: string, to: string, v: string) =>
        `${to} beats ${from} by ${v} a year.`,
      verdictKeep: (name: string) => `${name} is the right pick for this budget.`,
      verdictNone: "No package pays for itself at this budget.",
    },

    tx: {
      title: "Orders",
      search: "Search",
      creditOnly: "On credit",
      inWindow: "This year",
      colDate: "Date",
      colRoute: "Route",
      colAmount: "Price",
      colRunning: "Total",
      empty: "Nothing matches.",
      emptyUpload: "Upload your export to see every trip.",
      showing: (n: number, total: number) => `${n} / ${total}`,
    },

    footer: {
      note: "Prices per SBB. Figures are estimates — check your SBB account.",
      source: "Halbtax PLUS",
    },
  };
}

/* ---------------------------------------------------------------- Deutsch */

function de(f: Fmt): Dict {
  return {
    subtitle: "Guthaben im Blick",
    language: "Sprache",
    theme: "Ansicht wechseln",

    form: {
      eyebrow: "Halbtax PLUS",
      title: "Was liegt auf deiner Karte?",
      intro: "Vier Angaben, und das Jahr zeichnet sich selbst.",
      submit: "Dashboard bauen",
      edit: "Ändern",
      back: "Zurück zum Formular",
      usedOr: "oder aus den Bestellungen lesen",
      inferred: "Aus deinem Export übernommen",
    },

    setup: {
      title: "Dein Paket",
      audience: "Zielgruppe",
      adult: "Erwachsene",
      youth: "Jugend",
      adultHint: "ab 25",
      youthHint: "6–24",
      tier: "Stufe",
      get: "für",
      validity: "Laufzeit",
      expiry: "Läuft ab am",
      start: "Start",
      runsFrom: "Läuft ab",
      oneYear: "Immer ein Jahr — der Start wird zurückgerechnet.",
      prevMonth: "Vorheriger Monat",
      nextMonth: "Nächster Monat",
      validFor: "Gültig",
      used: "Restguthaben",
      usedHint: "der Stand, den die SBB-App zeigt",
      usedDerived: (v: string) => `${v} bereits verbraucht`,
      fromOrders: "aus Bestellungen",
      byHand: "von Hand",
      useOrders: "aus den Bestellungen lesen",
      reset: "Alles löschen",
    },

    upload: {
      title: "Bestellungen",
      drop: "SBB-Export hier ablegen",
      browse: "Datei wählen",
      how: "sbb.ch → Profil → Bestellungen → Export",
      privacy: "Wird nur im Browser gelesen.",
      counts: (total: number, credit: number) => `${total} Bestellungen · ${credit} ab Guthaben`,
      replace: "Ersetzen",
      remove: "Entfernen",
      wrongType: "Keine CSV-Datei.",
      success: (n: number) => `${n} Bestellungen gelesen.`,
    },

    band: {
      day: (a: number, b: number) => `Tag ${a} / ${b}`,
      left: (n: number) => `noch ${n} Tage`,
      lastDay: "Letzter Tag",
      expired: "Abgelaufen",
      used: "Verbraucht",
      remaining: "Rest",
    },

    head: (m: Metrics, ranOut: Date | null): Headline => {
      if (m.phase === "aufgebraucht")
        return {
          label: "War leer am",
          value: ranOut ? f.date(ranOut) : "—",
          sub: `${f.chf0(m.maxSavings)} Bonus eingefahren`,
          shortfall: false,
        };
      if (m.exhaustDate) {
        const inDays = diffDays(m.exhaustDate, m.today);
        const spare = diffDays(m.expiry, m.exhaustDate);
        return {
          label: "Guthaben leer am",
          value: f.date(m.exhaustDate),
          sub: `in ${inDays} Tagen · ${spare} Tage vor Ablauf`,
          shortfall: false,
        };
      }
      const lost = m.spent < m.product.price ? m.maxSavings : m.product.credit - m.projectedSpend;
      return {
        label: "Läuft ab mit Restguthaben",
        value: f.date(m.expiry),
        sub: `${f.chf0(lost)} Bonus gingen verloren`,
        shortfall: true,
      };
    },

    burn: {
      rate: "Verbrauch",
      needed: "Nötig",
      left: "Restguthaben",
      perDay: "/ Tag",
      perWeek: (v: string) => `${v} / Woche`,
      none: "—",
      multiple: (x: string) => `du bist bei ${x}×`,
      short: (x: string) => `du bist bei ${x}×`,
    },

    chart: {
      title: "Das Jahr als Bildfahrplan",
      breakEven: "Tempo Break-even",
      fullPace: "Tempo volles Guthaben",
      today: "heute",
      runsOut: "leer",
      bonus: "Bonus",
      deposit: "Einzahlung",
      credit: "Guthaben",
      ahead: (v: string) => `${v} voraus`,
      behind: (v: string) => `${v} zurück`,
      onPace: "im Plan",
      estimated: "Gerade Linie — lade den Export für den echten Verlauf",
    },

    verdict: (m: Metrics): Verdict => {
      const tone = verdictTone(m);
      const p = m.product;
      const days = m.remainingDays;

      if (tone === "done")
        return {
          tone,
          tag: "Aufgebraucht",
          headline: "Das Guthaben ist weg — und der ganze Bonus mit ihm eingefahren.",
          action:
            days > 0
              ? "Löse das nächste Paket — es startet morgen und du fährst wieder auf Bonus."
              : "Löse das nächste Paket, sobald du wieder unterwegs bist.",
        };

      if (m.phase === "bonusphase")
        return {
          tone,
          tag: "Bonusphase",
          headline: `Deine ${f.chf0(p.price)} sind abgefahren. Ab hier ist alles geschenkt.`,
          action:
            days <= 0
              ? "Was übrig ist, verfällt heute."
              : m.exhaustDate
                ? `Das Guthaben ist um den ${f.date(
                    m.exhaustDate,
                  )} leer — dann gleich das nächste Paket lösen und weiter auf Bonus fahren.`
                : `${f.chf(m.paceForFull)} pro Tag räumen den Rest bis ${f.date(
                    m.expiry,
                  )}. Ungenutzter Bonus wird nicht ausbezahlt.`,
        };

      if (tone === "good")
        return {
          tone,
          tag: "Auf Kurs",
          headline: m.breakEvenDate
            ? `Auf Kurs — die Einzahlung ist um den ${f.date(m.breakEvenDate)} abgefahren.`
            : "Auf Kurs, die Einzahlung ist vor Ablauf abgefahren.",
          action: m.exhaustDate
            ? `Das Guthaben ist um den ${f.date(m.exhaustDate)} leer. Dann das nächste Paket lösen.`
            : `${f.chf(m.paceForFull)} pro Tag holten den vollen Bonus.`,
        };

      return {
        tone,
        tag: "Unter dem Break-even",
        headline: `Bei diesem Tempo bleibst du ${f.chf0(
          Math.max(0, p.price - m.projectedSpend),
        )} unter deiner Einzahlung.`,
        action:
          days > 0
            ? `${f.chf(
                m.paceForBreakEven,
              )} pro Tag reichen. Nicht Verfahrenes kommt zurück, der Bonus nicht.`
            : "Die Einzahlung kommt rund 15 Tage nach Ablauf zurück.",
      };
    },

    tiles: {
      banked: "Bonus eingefahren",
      atRisk: "Bonus in Gefahr",
      refundable: "Heute rückerstattbar",
      breakEven: "Break-even",
      forecast: "Prognose Laufzeitende",
      done: "erreicht",
      never: "—",
    },

    rec: {
      title: "Das beste Paket für dein Jahr",
      basisHistory: "letzte 12 Monate",
      basisProjection: "Prognose",
      basisManual: "eigener Betrag",
      colPackage: "Paket",
      colPrice: "Zahlen",
      colCredit: "Erhalten",
      colPackages: "×/Jahr",
      colSavings: "Spart",
      colEffective: "Reisekosten",
      best: "Bestes",
      current: "Deins",
      none: "—",
      verdictSwitch: (from: string, to: string, v: string) =>
        `${to} schlägt ${from} um ${v} pro Jahr.`,
      verdictKeep: (name: string) => `${name} ist für dieses Budget die richtige Wahl.`,
      verdictNone: "Bei diesem Budget trägt sich kein Paket.",
    },

    tx: {
      title: "Bestellungen",
      search: "Suchen",
      creditOnly: "Ab Guthaben",
      inWindow: "Diese Laufzeit",
      colDate: "Datum",
      colRoute: "Strecke",
      colAmount: "Preis",
      colRunning: "Total",
      empty: "Nichts gefunden.",
      emptyUpload: "Lade den Export für alle Fahrten.",
      showing: (n: number, total: number) => `${n} / ${total}`,
    },

    footer: {
      note: "Preise gemäss SBB. Alle Zahlen sind Schätzungen — prüfe dein SBB-Konto.",
      source: "Halbtax PLUS",
    },
  };
}

/* ---------------------------------------------------------------- Kontext */

function makeFmt(locale: string): Fmt {
  const chf = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CHF",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const chf0 = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CHF",
    maximumFractionDigits: 0,
  });
  const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const safe = (n: number) => (Number.isFinite(n) ? n : 0);
  return {
    chf: (n) => chf.format(safe(n)),
    chf0: (n) => chf0.format(safe(n)),
    num: (n) => num.format(safe(n)),
    date: (d) => d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" }),
  };
}

interface I18nValue extends Fmt {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  locale: string;
}

const I18nContext = React.createContext<I18nValue | null>(null);
const STORAGE_KEY = "halbtax-plus.lang";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("en");

  React.useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "de" || saved === "en") setLangState(saved);
  }, []);

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
    document.documentElement.lang = l === "de" ? "de-CH" : "en-CH";
  }, []);

  const value = React.useMemo<I18nValue>(() => {
    const locale = lang === "de" ? "de-CH" : "en-CH";
    const f = makeFmt(locale);
    return { ...f, lang, setLang, locale, t: lang === "de" ? de(f) : en(f) };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const v = React.useContext(I18nContext);
  if (!v) throw new Error("useI18n ausserhalb von I18nProvider");
  return v;
}
