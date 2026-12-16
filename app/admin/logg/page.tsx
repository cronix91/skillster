import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listAudit } from "@/lib/audit";
import { Header } from "@/components/Header";

const fmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const TONE: Record<string, string> = {
  "Konto spärrat": "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
  Avbokade: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  Bokade: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  "Spärrade tid": "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
};

export default async function LogPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireAdmin();
  const q = String((await searchParams).q ?? "").slice(0, 50);
  const rows = listAudit(q);

  return (
    <>
      <Header user={user} active="admin" />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-4 sm:py-6">
        <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
          ← Admin
        </Link>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Logg</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Inloggningar, bokningar och ändringar. Sparas i ett år. Visar de senaste 300.
            </p>
          </div>
          <form className="flex w-full gap-2 sm:w-auto">
            <input
              name="q"
              defaultValue={q}
              placeholder="Sök namn eller händelse…"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 sm:w-64 sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900">
              Sök
            </button>
          </form>
        </div>

        <section className="mt-5 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">Inga händelser{q && ` för "${q}"`}.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <li
                  key={r.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 px-4 py-2.5 text-sm sm:grid-cols-[7.5rem_6rem_minmax(0,1fr)_8rem] sm:items-center"
                >
                  <time className="text-xs whitespace-nowrap text-slate-500 tabular-nums sm:text-sm dark:text-slate-400">
                    {fmt.format(r.at)}
                  </time>
                  <span className="truncate font-mono text-xs font-medium sm:text-sm">{r.actor}</span>
                  <span className="col-span-2 min-w-0 sm:col-span-1">
                    <span
                      className={`mr-2 inline-block rounded-md px-1.5 py-0.5 text-xs font-medium ${
                        TONE[r.action] ?? "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                      }`}
                    >
                      {r.action}
                    </span>
                    <span className="break-words text-slate-600 dark:text-slate-300">{r.details}</span>
                  </span>
                  <span className="col-span-2 truncate font-mono text-xs text-slate-400 sm:col-span-1 sm:text-right dark:text-slate-500">
                    {r.ip}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
