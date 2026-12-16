export function Card({ title, description, children, className = "" }: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm sm:p-5 ring-1 ring-slate-200 dark:ring-slate-800 ${className}`}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export const input =
  "block w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-base outline-none sm:text-sm transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20";
export const primaryBtn =
  "rounded-lg bg-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60";
