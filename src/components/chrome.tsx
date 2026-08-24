"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, SlidersHorizontal, Sun } from "lucide-react";
import { LANGS, useI18n, type Lang } from "@/lib/i18n";

export function AppHeader({ onEdit }: { onEdit?: () => void }) {
  const { t, lang, setLang } = useI18n();
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-[88rem] items-center justify-between gap-3 px-4 py-3 sm:px-8">
        <span className="type-board-black text-[0.9375rem] leading-none">
          Halbtax <span className="text-signal">PLUS</span>
        </span>
        <div className="flex items-center gap-1.5">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="type-label flex items-center gap-1.5 border border-border bg-card px-2.5 py-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <SlidersHorizontal className="size-3" aria-hidden />
              {t.form.edit}
            </button>
          )}
          <div role="group" aria-label={t.language} className="flex gap-px bg-border p-px">
            {LANGS.map((l) => (
              <LangButton key={l.id} id={l.id} label={l.label} long={l.long} active={lang === l.id} onClick={setLang} />
            ))}
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function LangButton({
  id,
  label,
  long,
  active,
  onClick,
}: {
  id: Lang;
  label: string;
  long: string;
  active: boolean;
  onClick: (l: Lang) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(id)}
      aria-pressed={active}
      title={long}
      className={[
        "type-label px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        active ? "bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={t.theme}
      className="flex size-[30px] items-center justify-center border border-border bg-card text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {dark ? <Sun className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
    </button>
  );
}

export function AppFooter() {
  const { t } = useI18n();
  return (
    <footer className="mt-auto border-t border-border">
      <p className="type-label mx-auto max-w-[88rem] px-4 py-5 text-muted-foreground normal-case tracking-[0.06em] sm:px-8">
        {t.footer.note}{" "}
        <a
          href="https://www.sbb.ch/de/billette-angebote/abos/halbtax-plus.html"
          target="_blank"
          rel="noreferrer noopener"
          className="text-rail underline underline-offset-2 hover:no-underline"
        >
          {t.footer.source}
        </a>
      </p>
    </footer>
  );
}
