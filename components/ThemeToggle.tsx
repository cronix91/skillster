"use client";

import { useEffect, useState } from "react";
import { THEME_KEY } from "@/lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
    setDark(next);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Mörkt tema"
      title={dark ? "Byt till ljust tema" : "Byt till mörkt tema"}
      onClick={toggle}
      className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full bg-white/15 ring-1 ring-white/20 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${className}`}
    >
      {/* Ikonerna i bakgrunden */}
      <SunIcon className="absolute left-1.5 size-3.5 text-amber-300" />
      <MoonIcon className="absolute right-1.5 size-3.5 text-slate-300" />
      {/* Knoppen – positionen styrs av .dark-klassen, så den står rätt redan innan React laddat */}
      <span className="absolute left-0.5 grid size-6 translate-x-0 place-items-center rounded-full bg-white text-amber-500 shadow-md transition-transform duration-200 dark:translate-x-6 dark:bg-slate-800 dark:text-sky-300">
        <SunIcon className="size-3.5 dark:hidden" />
        <MoonIcon className="hidden size-3.5 dark:block" />
      </span>
    </button>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}
