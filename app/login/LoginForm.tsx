"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <form action={action} className="space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl">
      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Användarnamn</span>
        <input
          name="username"
          required
          autoFocus
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="t.ex. anha"
          className="mt-1 block w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-lg lowercase outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20"
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">PIN-kod</span>
        <input
          name="pin"
          type="password"
          required
          inputMode="numeric"
          pattern="\d{4,8}"
          maxLength={8}
          autoComplete="current-password"
          placeholder="••••"
          className="mt-1 block w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-lg tracking-[0.4em] outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20"
        />
      </label>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
        <input type="checkbox" name="remember" defaultChecked className="mt-0.5 size-4 accent-slate-900 dark:accent-slate-100" />
        <span>
          Kom ihåg mig i en vecka
          <span className="block text-xs text-slate-500 dark:text-slate-400">Bocka ur på en dator som andra också använder.</span>
        </span>
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white py-2.5 font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? "Loggar in…" : "Logga in"}
      </button>
    </form>
  );
}
