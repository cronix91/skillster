import type { RoomInfo } from "@/lib/settings";
import { SecretValue } from "./SecretValue";

const isImportant = (r: string) => r.startsWith("!");
const clean = (r: string) => r.replace(/^!\s*/, "");

export function RoomRules({ info }: { info: RoomInfo }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5 dark:bg-slate-900 dark:ring-slate-800">
      <h2 className="text-lg font-semibold">Regler i simulatorrummet</h2>

      {info.codes.length > 0 && (
        <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 sm:grid-cols-2 dark:bg-slate-800/50 dark:ring-slate-700">
          {info.codes.map((c, i) => (
            <div key={i} className="min-w-0">
              <p className="mb-1 truncate text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{c.label}</p>
              <SecretValue value={c.value} label={c.label.toLowerCase()} />
            </div>
          ))}
          <p className="text-xs text-slate-500 sm:col-span-2 dark:text-slate-400">Koderna är bara till dig – lämna inte ut dem.</p>
        </div>
      )}

      {info.duringRules.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold text-slate-700 dark:text-slate-300">Under passet</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {info.duringRules.map((r, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden />
                <span className={isImportant(r) ? "font-semibold" : "text-slate-700 dark:text-slate-300"}>{clean(r)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {info.leavingRules.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold text-slate-700 dark:text-slate-300">Innan du lämnar rummet</h3>
          <ol className="-mx-2 mt-2 space-y-1 text-sm">
            {info.leavingRules.map((r, i) =>
              isImportant(r) ? (
                <li
                  key={i}
                  className="flex items-center gap-2.5 rounded-lg bg-red-50 px-2 py-2 ring-1 ring-red-200 dark:bg-red-950/40 dark:ring-red-900/60"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-red-600 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="font-semibold text-red-800 dark:text-red-200">
                    {clean(r)}{" "}
                    <span className="ml-1 rounded bg-red-600 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-white">
                      Viktigt
                    </span>
                  </span>
                </li>
              ) : (
                <li key={i} className="flex items-center gap-2.5 px-2 py-1">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {i + 1}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{clean(r)}</span>
                </li>
              ),
            )}
          </ol>
        </>
      )}
    </section>
  );
}
