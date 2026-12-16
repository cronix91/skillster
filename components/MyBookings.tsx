"use client";

import { useState, useTransition } from "react";
import { cancelAction } from "@/app/actions";
import type { Booking } from "@/lib/bookings";
import { useConfirm } from "./Dialog";

const WEEKDAYS = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];
const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

function formatDate(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const month = d.toLocaleDateString("sv-SE", { month: "short", timeZone: "UTC" }).replace(".", "");
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${month}`;
}

export function MyBookings({
  bookings,
  stations,
  now,
}: {
  bookings: Booking[];
  stations: { id: number; name: string }[];
  now: { date: string; hour: number };
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialog, confirm] = useConfirm();
  const stationName = (id: number) => stations.find((s) => s.id === id)?.name ?? "Dator";

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5 dark:bg-slate-900 dark:ring-slate-800">
      <h2 className="text-lg font-semibold">Mina kommande bokningar</h2>
      {dialog}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}
      {bookings.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Du har inga bokade pass. Klicka på en ledig tid ovan för att boka.
        </p>
      ) : (
        <ul className="-mx-4 mt-3 -mb-4 divide-y divide-slate-100 border-t border-slate-100 sm:-mx-5 sm:-mb-5 dark:divide-slate-800 dark:border-slate-800">
          {bookings.map((b) => {
            const ongoing = b.date === now.date && b.hour === now.hour;
            return (
              <li key={b.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="h-8 w-1 rounded-full bg-amber-400" />
                <div className="flex-1">
                  <p className="font-medium first-letter:uppercase">{formatDate(b.date)}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {pad(b.hour)}–{pad(b.hour + 1)} · {stationName(b.stationId)}
                  </p>
                </div>
                {ongoing ? (
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Pågår nu</span>
                ) : (
                  <button
                    disabled={pending}
                    onClick={async () => {
                      const ok = await confirm({
                        title: "Avboka passet?",
                        message: `${formatDate(b.date)}, ${pad(b.hour)}–${pad(b.hour + 1)} · ${stationName(b.stationId)}`,
                        confirmLabel: "Avboka",
                        danger: true,
                      });
                      if (!ok) return;
                      setError(null);
                      startTransition(async () => {
                        const res = await cancelAction(b.id);
                        if (res.error) setError(res.error);
                      });
                    }}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 transition hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50"
                  >
                    Avboka
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
