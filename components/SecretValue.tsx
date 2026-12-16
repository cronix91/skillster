"use client";

import { useState } from "react";

/** Visar en kod dold tills man trycker på den – så den inte syns för alla som tittar på skärmen. */
export function SecretValue({ value, label }: { value: string; label: string }) {
  const [shown, setShown] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setShown((s) => !s)}
      aria-label={shown ? `Dölj ${label}` : `Visa ${label}`}
      className="group flex w-full items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-left ring-1 ring-slate-200 transition hover:ring-amber-400 dark:bg-slate-950 dark:ring-slate-700"
    >
      <span className={`min-w-0 truncate font-mono text-lg font-semibold ${shown ? "tracking-wider" : "tracking-[0.3em] text-slate-400"}`}>
        {shown ? value : "••••••"}
      </span>
      <span className="shrink-0 text-xs font-medium text-slate-500 group-hover:text-amber-700 dark:text-slate-400 dark:group-hover:text-amber-400">
        {shown ? "Dölj" : "Visa"}
      </span>
    </button>
  );
}
