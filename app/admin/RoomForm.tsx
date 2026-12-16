"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { RoomInfo } from "@/lib/settings";
import { saveRoomAction, type SettingsState } from "./actions";
import { Card, input, primaryBtn } from "./ui";

let nextId = 0;
const newId = () => ++nextId;

type Code = { id: number; label: string; value: string };
type Rule = { id: number; text: string; important: boolean };

const toRules = (list: string[]): Rule[] =>
  list.map((r) => ({ id: newId(), text: r.replace(/^!\s*/, ""), important: r.startsWith("!") }));
const fromRules = (list: Rule[]) => list.map((r) => (r.important ? `!${r.text}` : r.text));

export function RoomForm({ info }: { info: RoomInfo }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveRoomAction, {});
  const [codes, setCodes] = useState<Code[]>(() => info.codes.map((c) => ({ id: newId(), ...c })));
  const [during, setDuring] = useState<Rule[]>(() => toRules(info.duringRules));
  const [leaving, setLeaving] = useState<Rule[]>(() => toRules(info.leavingRules));
  const [dirty, setDirty] = useState(false);

  // Efter lyckad sparning är formuläret inte längre "ändrat".
  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state]);

  function change<T>(setter: React.Dispatch<React.SetStateAction<T>>) {
    return (fn: (prev: T) => T) => {
      setter(fn);
      setDirty(true);
    };
  }
  const editCodes = change(setCodes);
  const editDuring = change(setDuring);
  const editLeaving = change(setLeaving);

  const data = JSON.stringify({
    codes: codes.map(({ label, value }) => ({ label, value })),
    duringRules: fromRules(during),
    leavingRules: fromRules(leaving),
  });

  return (
    <Card title="Regler och koder" description="Visas längst ner på veckosidan för inloggade. Koderna är dolda tills man trycker på dem.">
      <form action={action} className="space-y-6">
        <input type="hidden" name="data" value={data} />

        <Section title="Koder">
          <ul className="space-y-2">
            {codes.map((c) => (
              <li key={c.id} className="rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700">
                <input
                  aria-label="Rubrik"
                  placeholder="Rubrik, t.ex. Kod till dörren"
                  value={c.label}
                  onChange={(e) => editCodes((l) => l.map((x) => (x.id === c.id ? { ...x, label: e.target.value } : x)))}
                  className={`${input} bg-white dark:bg-slate-900`}
                />
                <div className="mt-2 flex items-center gap-1">
                  <input
                    aria-label="Kod"
                    placeholder="Koden"
                    value={c.value}
                    autoComplete="off"
                    data-1p-ignore
                    data-bwignore
                    data-lpignore="true"
                    onChange={(e) => editCodes((l) => l.map((x) => (x.id === c.id ? { ...x, value: e.target.value } : x)))}
                    className={`${input} min-w-0 flex-1 bg-white font-mono dark:bg-slate-900`}
                  />
                  <RemoveBtn label={`Ta bort ${c.label || "koden"}`} onClick={() => editCodes((l) => l.filter((x) => x.id !== c.id))} />
                </div>
              </li>
            ))}
          </ul>
          <AddBtn onClick={() => editCodes((l) => [...l, { id: newId(), label: "", value: "" }])}>Lägg till kod</AddBtn>
        </Section>

        <Section title="Under passet">
          <RuleList rules={during} edit={editDuring} />
        </Section>

        <Section title="Innan du lämnar rummet" hint="i ordning">
          <RuleList rules={leaving} edit={editLeaving} numbered />
        </Section>

        {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{state.error}</p>}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button disabled={pending} className={primaryBtn}>
            {pending ? "Sparar…" : "Spara regler och koder"}
          </button>
          {dirty ? (
            <span className="text-sm text-amber-700 dark:text-amber-400">Osparade ändringar</span>
          ) : (
            state.ok && <span className="text-sm text-emerald-600 dark:text-emerald-400">Sparat!</span>
          )}
        </div>
      </form>
    </Card>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
        {title} {hint && <span className="font-normal text-slate-500 dark:text-slate-400">({hint})</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function RuleList({
  rules,
  edit,
  numbered = false,
}: {
  rules: Rule[];
  edit: (fn: (prev: Rule[]) => Rule[]) => void;
  numbered?: boolean;
}) {
  const [focusId, setFocusId] = useState<number | null>(null);
  const refs = useRef(new Map<number, HTMLTextAreaElement>());

  // Fokusera en ny, tom regel direkt så man kan börja skriva.
  useEffect(() => {
    if (focusId !== null) refs.current.get(focusId)?.focus();
  }, [focusId]);

  const update = (id: number, patch: Partial<Rule>) => edit((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const move = (i: number, dir: -1 | 1) =>
    edit((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const copy = [...l];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  return (
    <>
      <ul className="space-y-2">
        {rules.map((r, i) => (
          <li
            key={r.id}
            className={`rounded-xl p-2 ring-1 transition ${
              r.important
                ? "bg-red-50 ring-red-200 dark:bg-red-950/30 dark:ring-red-900/60"
                : "bg-slate-50 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700"
            }`}
          >
            <textarea
              ref={(el) => {
                if (el) {
                  refs.current.set(r.id, el);
                  autoSize(el);
                } else refs.current.delete(r.id);
              }}
              rows={1}
              value={r.text}
              placeholder="Skriv regeln…"
              aria-label={`Regel ${i + 1}`}
              onChange={(e) => {
                autoSize(e.target);
                update(r.id, { text: e.target.value });
              }}
              className={`${input} resize-none bg-white dark:bg-slate-900`}
            />
            <div className="mt-2 flex items-center gap-1">
              {numbered && (
                <span className="mr-1 grid size-6 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  {i + 1}
                </span>
              )}
              <button
                type="button"
                aria-pressed={r.important}
                onClick={() => update(r.id, { important: !r.important })}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  r.important
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "text-slate-500 ring-1 ring-slate-300 hover:bg-white dark:text-slate-400 dark:ring-slate-600 dark:hover:bg-slate-800"
                }`}
              >
                {r.important ? "Viktig ✓" : "Markera viktig"}
              </button>
              <span className="flex-1" />
              {numbered && (
                <>
                  <IconBtn label="Flytta upp" disabled={i === 0} onClick={() => move(i, -1)}>
                    <path d="m6 15 6-6 6 6" />
                  </IconBtn>
                  <IconBtn label="Flytta ner" disabled={i === rules.length - 1} onClick={() => move(i, 1)}>
                    <path d="m6 9 6 6 6-6" />
                  </IconBtn>
                </>
              )}
              <RemoveBtn label="Ta bort regeln" onClick={() => edit((l) => l.filter((x) => x.id !== r.id))} />
            </div>
          </li>
        ))}
      </ul>
      <AddBtn
        onClick={() => {
          const id = newId();
          edit((l) => [...l, { id, text: "", important: false }]);
          setFocusId(id);
        }}
      >
        Lägg till regel
      </AddBtn>
    </>
  );
}

/** Låter textrutan växa med texten så att hela regeln alltid syns. */
function autoSize(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
}

function AddBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-500 transition hover:border-amber-500 hover:text-amber-700 dark:border-slate-700 dark:text-slate-400 dark:hover:border-amber-500 dark:hover:text-amber-400"
    >
      <span className="text-base leading-none">+</span> {children}
    </button>
  );
}

function IconBtn({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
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
      className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent sm:size-8 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function RemoveBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-red-600 transition hover:bg-red-50 sm:size-8 dark:text-red-400 dark:hover:bg-red-950/50"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden>
        <path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />
      </svg>
    </button>
  );
}
