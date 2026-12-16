"use client";

import { useState, useTransition } from "react";
import type { UserRow } from "@/lib/users";
import {
  deleteUserAction,
  renameUserAction,
  resetPinAction,
  toggleActiveAction,
  toggleRoleAction,
  unlockUserAction,
} from "./actions";
import { Card, input } from "./ui";
import { Modal, dialogButton, useConfirm } from "@/components/Dialog";

/**
 * Samma lista för mobil och dator: på mobil är varje användare ett kort,
 * från sm och uppåt ställs fälten i kolumner som en tabell.
 */
const COLS = "sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_6rem_5.5rem_auto] sm:items-center sm:gap-3";

export function UsersTable({ users, meId }: { users: UserRow[]; meId: number }) {
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [newPins, setNewPins] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pinShown, setPinShown] = useState<{ name: string; username: string; pin: string } | null>(null);
  const [dialog, confirm] = useConfirm();

  const q = query.trim().toLowerCase();
  const shown = q ? users.filter((u) => u.name.toLowerCase().includes(q) || u.username.includes(q)) : users;
  const students = users.filter((u) => u.role === "student").length;

  function run(fn: () => Promise<{ error?: string; pin?: string }>, user?: UserRow) {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fn();
        if (res.error) setError(res.error);
        if (res.pin && user) {
          setNewPins((p) => ({ ...p, [user.id]: res.pin! }));
          setPinShown({ name: user.name, username: user.username, pin: res.pin });
        }
      } catch {
        setError("Något gick fel. Ladda om sidan och försök igen.");
      }
    });
  }

  return (
    <Card title={`Användare (${students} elever)`} className="print:hidden">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Sök namn eller användarnamn…"
        className={`${input} mb-3 sm:max-w-xs`}
      />
      {error && (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>
      )}

      <div className="-mx-4 text-sm sm:-mx-5">
        <div
          className={`hidden border-y border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium uppercase sm:px-5 tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 ${COLS}`}
        >
          <span>Namn</span>
          <span>Användarnamn</span>
          <span>Status</span>
          <span className="text-right">Kommande</span>
          <span className="w-[10.5rem]" />
        </div>

        <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800 sm:border-t-0">
          {shown.map((u) =>
            editing === u.id ? (
              <EditRow
                key={u.id}
                user={u}
                pending={pending}
                onCancel={() => setEditing(null)}
                onSave={(name, username) =>
                  run(async () => {
                    const res = await renameUserAction(u.id, name, username);
                    if (!res.error) setEditing(null);
                    return res;
                  })
                }
              />
            ) : (
              <li key={u.id} className={`px-4 py-3 sm:px-5 sm:py-2 ${COLS} ${u.active ? "" : "text-slate-400 dark:text-slate-500"}`}>
                {/* Namn */}
                <div className="flex min-w-0 items-center gap-2 font-medium">
                  <span className="truncate">{u.name}</span>
                  {u.role === "admin" && (
                    <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-white dark:bg-slate-100 dark:text-slate-900">
                      Admin
                    </span>
                  )}
                </div>

                {/* Detaljer: en rad på mobil, egna kolumner på större skärm */}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 sm:contents sm:text-sm">
                  <span className="font-mono text-slate-700 dark:text-slate-300 sm:text-current">{u.username}</span>
                  <span className="sm:hidden" aria-hidden>
                    ·
                  </span>
                  <span>
                    {!u.active ? (
                      <span className="text-xs">Inaktiv</span>
                    ) : u.locked ? (
                      <button
                        type="button"
                        disabled={pending}
                        title="Kontot är spärrat efter för många felaktiga försök. Klicka för att låsa upp."
                        onClick={() => run(() => unlockUserAction(u.id))}
                        className="rounded-md bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900"
                      >
                        Spärrad · Lås upp
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400">Aktiv</span>
                    )}
                  </span>
                  <span className="sm:hidden" aria-hidden>
                    ·
                  </span>
                  <span className="tabular-nums sm:text-right">
                    {u.upcoming}
                    <span className="sm:hidden"> kommande</span>
                  </span>
                </div>

                {newPins[u.id] && (
                  <p className="mt-2 inline-block rounded-md bg-amber-100 px-2 py-1 font-mono text-xs font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 sm:col-span-5 sm:mt-0 sm:justify-self-start">
                    Ny PIN för {u.username}: {newPins[u.id]}
                  </p>
                )}

                {/* Knappar */}
                <div className="mt-2 flex gap-1 sm:col-start-5 sm:row-start-1 sm:mt-0 sm:justify-end sm:gap-0.5">
                  {u.id === meId ? (
                    <span className="text-xs text-slate-400 sm:w-[10.5rem] sm:text-right">Du</span>
                  ) : (
                    <>
                      <IconBtn label="Ändra namn" disabled={pending} onClick={() => setEditing(u.id)}>
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </IconBtn>
                      <IconBtn
                        label="Ny PIN-kod"
                        disabled={pending}
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Ny PIN-kod för ${u.name}?`,
                            message: "Den gamla PIN-koden slutar fungera direkt och eleven loggas ut.",
                            confirmLabel: "Skapa ny PIN",
                          });
                          if (ok) run(() => resetPinAction(u.id), u);
                        }}
                      >
                        <circle cx="7.5" cy="15.5" r="4.5" />
                        <path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2" />
                      </IconBtn>
                      <IconBtn
                        label={u.active ? "Inaktivera" : "Aktivera"}
                        disabled={pending}
                        onClick={() => run(() => toggleActiveAction(u.id))}
                      >
                        <circle cx="12" cy="12" r="9" />
                        {u.active ? <path d="M10 9v6M14 9v6" /> : <path d="m10 8.5 5 3.5-5 3.5Z" />}
                      </IconBtn>
                      <IconBtn
                        label={u.role === "admin" ? "Gör till elev" : "Gör till admin"}
                        disabled={pending}
                        onClick={async () => {
                          const toAdmin = u.role !== "admin";
                          const ok = await confirm({
                            title: toAdmin ? `Gör ${u.name} till admin?` : `Gör ${u.name} till elev?`,
                            message: toAdmin
                              ? "Admin kan hantera alla elever, bokningar och inställningar."
                              : "Kontot förlorar tillgången till adminsidan.",
                            confirmLabel: toAdmin ? "Gör till admin" : "Gör till elev",
                          });
                          if (ok) run(() => toggleRoleAction(u.id));
                        }}
                      >
                        <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6Z" />
                        {u.role === "admin" ? <path d="M9 12h6" /> : <path d="M9 12h6M12 9v6" />}
                      </IconBtn>
                      <IconBtn
                        label="Ta bort"
                        danger
                        disabled={pending}
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Ta bort ${u.name}?`,
                            message: "Kontot och alla dess bokningar raderas. Det går inte att ångra.",
                            confirmLabel: "Ta bort",
                            danger: true,
                          });
                          if (ok) run(() => deleteUserAction(u.id));
                        }}
                      >
                        <path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />
                      </IconBtn>
                    </>
                  )}
                </div>
              </li>
            ),
          )}
          {shown.length === 0 && <li className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">Inga användare hittades.</li>}
        </ul>
      </div>

      {dialog}
      {pinShown && (
        <Modal
          title="Ny PIN-kod skapad"
          onClose={() => setPinShown(null)}
          actions={
            <button type="button" data-primary onClick={() => setPinShown(null)} className={dialogButton.primary}>
              Klar
            </button>
          }
        >
          <p>
            Ge den nya koden till <strong className="text-slate-900 dark:text-white">{pinShown.name}</strong>. Den visas bara
            nu.
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:ring-amber-900/60">
            <dt className="text-slate-500 dark:text-slate-400">Användarnamn</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-white">{pinShown.username}</dd>
            <dt className="text-slate-500 dark:text-slate-400">PIN-kod</dt>
            <dd className="font-mono text-2xl font-bold tracking-[0.3em] text-slate-900 dark:text-white">{pinShown.pin}</dd>
          </dl>
        </Modal>
      )}
    </Card>
  );
}

function EditRow({
  user,
  pending,
  onSave,
  onCancel,
}: {
  user: UserRow;
  pending: boolean;
  onSave: (name: string, username: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  return (
    <li className="bg-amber-50/50 px-4 py-3 sm:px-5 dark:bg-amber-950/20">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name, username);
        }}
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <label className="flex-1 text-xs text-slate-500 dark:text-slate-400">
          Namn
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-xs text-slate-500 dark:text-slate-400 sm:w-36">
          Användarnamn
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            autoCapitalize="none"
            className={`${input} mt-1 font-mono`}
          />
        </label>
        <div className="flex gap-1">
          <button
            disabled={pending}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900 sm:flex-none"
          >
            Spara
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 sm:flex-none"
          >
            Avbryt
          </button>
        </div>
      </form>
    </li>
  );
}

function IconBtn({
  label,
  danger = false,
  disabled,
  onClick,
  children,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-10 place-items-center rounded-lg ring-1 ring-slate-200 transition disabled:opacity-50 dark:ring-slate-700 sm:size-8 sm:ring-0 ${
        danger
          ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5 sm:size-4.5"
        aria-hidden
      >
        {children}
      </svg>
    </button>
  );
}
