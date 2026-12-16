"use client";

import { useActionState } from "react";
import { changePinAction } from "@/app/actions";

const field =
  "mt-1 block w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 tracking-[0.3em] outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20";

export function ChangePin() {
  const [state, action, pending] = useActionState(changePinAction, {});
  return (
    <form action={action} className="mt-6 space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800">
      <h2 className="text-lg font-semibold">Byt PIN-kod</h2>
      {(["current", "next", "repeat"] as const).map((name) => (
        <label key={name} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {name === "current" ? "Nuvarande PIN-kod" : name === "next" ? "Ny PIN-kod (4–8 siffror)" : "Upprepa ny PIN-kod"}
          <input
            name={name}
            type="password"
            required
            inputMode="numeric"
            pattern="\d{4,8}"
            maxLength={8}
            autoComplete={name === "current" ? "current-password" : "new-password"}
            className={field}
          />
        </label>
      ))}
      {state.error && <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
      {state.ok && (
        <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">PIN-koden är bytt.</p>
      )}
      <button disabled={pending} className="rounded-lg bg-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60">
        {pending ? "Sparar…" : "Byt PIN-kod"}
      </button>
    </form>
  );
}
