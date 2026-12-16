"use client";

import { useActionState, useState, useTransition } from "react";
import type { Settings, Station } from "@/lib/settings";
import { deleteStationAction, saveSettingsAction, type SettingsState } from "./actions";
import { useConfirm } from "@/components/Dialog";
import { Card, input, primaryBtn } from "./ui";

const DAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

export function SettingsForm({
  settings,
  stations,
  upcoming,
}: {
  settings: Settings;
  stations: Station[];
  upcoming: Record<number, number>;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettingsAction, {});
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dialog, confirm] = useConfirm();

  async function removeStation(s: Station) {
    const n = upcoming[s.id] ?? 0;
    const ok = await confirm({
      title: `Ta bort ${s.name}?`,
      message: (
        <>
          {n > 0 ? (
            <>
              <strong className="text-red-600 dark:text-red-400">
                {n} kommande {n === 1 ? "bokning" : "bokningar"}
              </strong>{" "}
              på datorn tas också bort.{" "}
            </>
          ) : (
            "Datorn har inga kommande bokningar. "
          )}
          Vill du bara pausa den tillfälligt kan du avmarkera <em>Aktiv</em> i stället.
        </>
      ),
      confirmLabel: "Ta bort",
      danger: true,
    });
    if (!ok) return;
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteStationAction(s.id);
      if (res.error) setDeleteError(res.error);
    });
  }

  return (
    <Card title="Inställningar">
      <form action={action} className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Öppettider</legend>
          <div className="flex items-center gap-2 text-sm">
            <span>Från</span>
            <input name="openHour" type="number" min={0} max={23} inputMode="numeric" defaultValue={settings.openHour} className={`${input} text-center`} />
            <span>till</span>
            <input name="closeHour" type="number" min={1} max={24} inputMode="numeric" defaultValue={settings.closeHour} className={`${input} text-center`} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Hela timmar. 8 till 16 ger pass 08–09 … 15–16.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Bokningsbara dagar</legend>
          <div className="grid grid-cols-7 gap-1">
            {DAYS.map((d, i) => (
              <label key={d} className="min-w-0 cursor-pointer">
                <input type="checkbox" name="days" value={i + 1} defaultChecked={settings.days.includes(i + 1)} className="peer sr-only" />
                <span className="block rounded-lg border border-slate-300 py-2 text-center text-sm transition select-none dark:border-slate-700 peer-checked:border-slate-900 dark:peer-checked:border-slate-100 peer-checked:bg-slate-900 dark:peer-checked:bg-slate-100 dark:peer-checked:text-slate-900 peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-amber-500/30">
                  {d}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Regler för elever</legend>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["maxPerWeek", "Pass/vecka", settings.maxPerWeek, 0],
                ["maxPerDay", "Pass/dag", settings.maxPerDay, 0],
                ["weeksAhead", "Veckor framåt", settings.weeksAhead, 1],
              ] as const
            ).map(([name, label, value, min]) => (
              <label key={name} className="min-w-0 text-xs text-slate-600 dark:text-slate-400">
                <span className="block truncate">{label}</span>
                <input
                  name={name}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={name === "weeksAhead" ? 52 : undefined}
                  defaultValue={value}
                  className={`${input} mt-1 text-center`}
                />
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">0 = obegränsat antal pass.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Datorer</legend>
          <div className="space-y-2">
            {stations.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <input type="hidden" name="stationId" value={s.id} />
                <input name={`stationName-${s.id}`} defaultValue={s.name} aria-label="Namn på datorn" className={`${input} min-w-0 flex-1`} />
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <input type="checkbox" name={`stationActive-${s.id}`} defaultChecked={s.active} className="size-4 accent-slate-900 dark:accent-slate-100" />
                  Aktiv
                </label>
                <button
                  type="button"
                  title={`Ta bort ${s.name}`}
                  aria-label={`Ta bort ${s.name}`}
                  disabled={deleting || stations.length <= 1}
                  onClick={() => removeStation(s)}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-red-600 transition hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent sm:size-8 dark:text-red-400 dark:hover:bg-red-950/50"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden>
                    <path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />
                  </svg>
                </button>
              </div>
            ))}
            <input name="newStation" placeholder="+ Lägg till dator (namn)" className={input} />
          </div>
          {deleteError && (
            <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{deleteError}</p>
          )}
        </fieldset>

        {state.error && <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
        {state.ok && <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">Sparat!</p>}
        <button disabled={pending} className={primaryBtn}>
          {pending ? "Sparar…" : "Spara inställningar"}
        </button>
      </form>
      {dialog}
    </Card>
  );
}
