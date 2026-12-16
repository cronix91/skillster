"use client";

import { useState, useTransition } from "react";
import { bookAction, cancelAction } from "@/app/actions";
import type { Booking } from "@/lib/bookings";
import { Modal, dialogButton, useConfirm } from "./Dialog";

type Day = { date: string; weekday: string; label: string; isToday: boolean };
type Props = {
  days: Day[];
  hours: number[];
  stations: { id: number; name: string }[];
  bookings: Booking[];
  me: { id: number; role: "student" | "admin" };
  now: { date: string; hour: number };
  /** null = ingen gräns (admin) */
  lastBookableDate: string | null;
  students: { id: number; username: string; name: string }[];
};

const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

type Selected = { booking: Booking; day: Day; hour: number; station: string };

export function WeekGrid({ days, hours, stations, bookings, me, now, lastBookableDate, students }: Props) {
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forUser, setForUser] = useState("");
  const [selected, setSelected] = useState<Selected | null>(null);
  const [dialog, confirm] = useConfirm();
  const isAdmin = me.role === "admin";

  const byKey = new Map(bookings.map((b) => [`${b.stationId}|${b.date}|${b.hour}`, b]));
  const isPast = (date: string, hour: number) => date < now.date || (date === now.date && hour < now.hour);
  const started = (date: string, hour: number) => isPast(date, hour) || (date === now.date && hour === now.hour);

  function run(key: string, fn: () => Promise<{ error?: string }>) {
    setError(null);
    setBusy(key);
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      setBusy(null);
    });
  }

  function renderSlot(day: Day, hour: number, stationId: number) {
    const key = `${stationId}|${day.date}|${hour}`;
    const b = byKey.get(key);
    const loading = busy === key && isPending;
    const base = "flex h-10 w-full min-w-0 items-center justify-center rounded-lg px-1 text-xs font-medium transition";

    if (b) {
      const mine = b.userId === me.id;
      const blocked = b.blocked;
      const canCancel = isAdmin || (mine && !started(b.date, b.hour));
      const label = blocked ? "Spärrad" : mine ? "Du" : b.username.toUpperCase();
      const station = stations.find((s) => s.id === stationId)?.name ?? "";
      const cls = blocked
        ? "bg-[repeating-linear-gradient(135deg,var(--color-slate-200)_0_6px,var(--color-slate-100)_6px_12px)] text-slate-500 dark:bg-[repeating-linear-gradient(135deg,var(--color-slate-700)_0_6px,var(--color-slate-800)_6px_12px)] dark:text-slate-400"
        : mine
          ? "bg-amber-400 text-slate-900 shadow-sm"
          : "bg-slate-700 dark:bg-slate-600 text-white";
      return (
        <div className={`relative ${isPast(b.date, b.hour) ? "opacity-50" : ""}`}>
          <button
            type="button"
            onClick={() => setSelected({ booking: b, day, hour, station })}
            title={`${b.name} (${b.username})`}
            aria-label={`${blocked ? "Spärrad tid" : b.name}, ${station} ${pad(hour)}. Visa detaljer`}
            className={`${base} ${cls} cursor-pointer hover:brightness-110`}
          >
            <span className="truncate text-[11px] tracking-tight">{loading ? "…" : label}</span>
          </button>
          {canCancel && !loading && (
            <button
              onClick={async () => {
                const ok = await confirm({
                  title: mine ? "Avboka passet?" : blocked ? "Ta bort spärren?" : `Ta bort ${b.name}s bokning?`,
                  message: `${day.weekday} ${day.label}, ${pad(hour)}–${pad(hour + 1)}`,
                  confirmLabel: mine ? "Avboka" : "Ta bort",
                  danger: true,
                });
                if (ok) run(key, () => cancelAction(b.id));
              }}
              className="absolute -top-1.5 -right-1.5 z-10 grid size-5 place-items-center rounded-full bg-white dark:bg-slate-900 text-xs leading-none text-slate-600 dark:text-slate-400 shadow ring-1 ring-slate-300 transition hover:bg-red-600 dark:ring-slate-600 hover:text-white hover:ring-red-600"
              aria-label="Avboka"
              title="Avboka"
            >
              ×
            </button>
          )}
        </div>
      );
    }

    const past = isPast(day.date, hour);
    const tooFar = lastBookableDate !== null && day.date > lastBookableDate;
    if (past || tooFar) {
      return <div className={`${base} bg-slate-100 dark:bg-slate-800/60 text-slate-300 dark:text-slate-600`}>{tooFar && !past ? "Ej öppen" : "–"}</div>;
    }
    return (
      <button
        disabled={isPending}
        onClick={() =>
          run(key, () =>
            bookAction(stationId, day.date, hour, forUser === "block" ? "block" : forUser ? Number(forUser) : null),
          )
        }
        className={`${base} border border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:border-solid hover:border-emerald-500 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 disabled:cursor-wait`}
      >
        {loading ? "Bokar…" : "Ledig"}
      </button>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
        <Legend className="border border-dashed border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40">Ledig – klicka för att boka</Legend>
        <Legend className="bg-amber-400">Din bokning</Legend>
        <Legend className="bg-slate-700 dark:bg-slate-600">Bokad</Legend>
        <Legend className="bg-[repeating-linear-gradient(135deg,var(--color-slate-300)_0_3px,var(--color-slate-100)_3px_6px)] dark:bg-[repeating-linear-gradient(135deg,var(--color-slate-600)_0_3px,var(--color-slate-800)_3px_6px)]">
          Spärrad
        </Legend>
        {isAdmin && (
          <label className="ml-auto flex items-center gap-2 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Boka åt:</span>
            <select
              value={forUser}
              onChange={(e) => setForUser(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm"
            >
              <option value="">Mig själv</option>
              <option value="block">Spärra tid (lektion, service …)</option>
<optgroup label="Elev">
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.username})
                </option>
              ))}
              </optgroup>
            </select>
          </label>
        )}
      </div>

      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(var(--days),minmax(0,1fr))]"
        style={{ "--days": days.length } as React.CSSProperties}
      >
        {days.map((day) => (
          <section
            key={day.date}
            className={`rounded-2xl bg-white dark:bg-slate-900 p-3 shadow-sm ring-1 ${day.isToday ? "ring-2 ring-amber-400" : "ring-slate-200 dark:ring-slate-800"} ${day.date < now.date ? "max-sm:hidden" : ""}`}
          >
            <header className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="font-semibold">{day.weekday}</h2>
              <span className={`text-sm ${day.isToday ? "font-semibold text-amber-700 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"}`}>
                {day.isToday ? "Idag" : day.label}
              </span>
            </header>
            <div className="mb-1 flex gap-2 pl-12 text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {stations.map((s) => (
                <span key={s.id} className="flex-1 truncate text-center">
                  {s.name}
                </span>
              ))}
            </div>
            <div className="space-y-1.5">
              {hours.map((hour) => (
                <div key={hour} className="flex items-center gap-2">
                  <span
                    className={`w-10 shrink-0 text-right text-xs tabular-nums ${
                      day.isToday && hour === now.hour ? "font-bold text-amber-700 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {pad(hour)}
                  </span>
                  <div className="flex flex-1 gap-1.5">
                    {stations.map((s) => (
                      <div key={s.id} className="min-w-0 flex-1">
                        {renderSlot(day, hour, s.id)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {dialog}
      {selected && (
        <BookingDetails
          selected={selected}
          mine={selected.booking.userId === me.id}
          canCancel={isAdmin || (selected.booking.userId === me.id && !started(selected.booking.date, selected.booking.hour))}
          onClose={() => setSelected(null)}
          onCancel={() => {
            const { booking: b } = selected;
            setSelected(null);
            run(`${b.stationId}|${b.date}|${b.hour}`, () => cancelAction(b.id));
          }}
        />
      )}
      {error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-xl bg-red-600 px-4 py-3 text-sm text-white shadow-2xl"
        >
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="font-bold text-white/80 hover:text-white" aria-label="Stäng">
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function BookingDetails({
  selected,
  mine,
  canCancel,
  onClose,
  onCancel,
}: {
  selected: Selected;
  mine: boolean;
  canCancel: boolean;
  onClose: () => void;
  onCancel: () => void;
}) {
  const { booking: b, day, hour, station } = selected;
  return (
    <Modal
      title={b.blocked ? "Spärrad tid" : mine ? "Din bokning" : "Bokad"}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={dialogButton.secondary} data-primary={!canCancel || undefined}>
            Stäng
          </button>
          {canCancel && (
            <button type="button" onClick={onCancel} className={dialogButton.danger}>
              {mine && !b.blocked ? "Avboka" : b.blocked ? "Ta bort spärren" : "Ta bort bokningen"}
            </button>
          )}
        </>
      }
    >
      <dl className="mt-1 space-y-2 text-sm">
        {!b.blocked && (
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Bokad av</dt>
            <dd className="text-base font-semibold">
              {b.name} <span className="font-mono text-sm font-normal text-slate-500 dark:text-slate-400">({b.username})</span>
            </dd>
          </div>
        )}
        {b.blocked && (
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Spärrad av</dt>
            <dd className="text-base font-semibold">{b.name}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-slate-500 dark:text-slate-400">Tid</dt>
          <dd>
            {day.weekday} {day.label}, {pad(hour)}–{pad(hour + 1)} · {station}
          </dd>
        </div>
      </dl>
    </Modal>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block size-3.5 rounded ${className}`} />
      {children}
    </span>
  );
}
