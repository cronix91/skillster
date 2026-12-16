"use client";

import { useActionState, useEffect, useState } from "react";
import { addStudentsAction, type AddState } from "./actions";
import { Card, input, primaryBtn } from "./ui";
import type { CreatedUser } from "@/lib/users";
import { slipsPdf } from "@/lib/slipsPdf";

export function AddStudents() {
  const [state, action, pending] = useActionState<AddState, FormData>(addStudentsAction, {});
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [state]);

  return (
    <>
      <Card
        title="Lägg till elever"
        description={
          <>
            Ett namn per rad. Användarnamnet blir två bokstäver från förnamnet och två från efternamnet (Andreas Hallgren →{" "}
            <code className="rounded bg-slate-100 dark:bg-slate-800/60 px-1">anha</code>) och varje elev får en slumpad PIN-kod.
          </>
        }
        className="print:hidden"
      >
        <form action={action} className="space-y-3">
          <textarea name="names" rows={5} placeholder={"Andreas Hallgren\nSara Lindqvist\n…"} className={input} />
          {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
          <button disabled={pending} className={primaryBtn}>
            {pending ? "Skapar…" : "Skapa konton"}
          </button>
        </form>
      </Card>

      {state.created && state.created.length > 0 && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 p-5 ring-1 ring-amber-200 dark:ring-amber-900/60 print:bg-white print:p-0 print:ring-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div>
              <h2 className="font-semibold">{state.created.length} konton skapade</h2>
              <p className="text-sm text-amber-800 dark:text-amber-300">
                Öppna PDF:en för att skriva ut eller spara lapparna – PIN-koderna visas bara nu.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openPdf(state.created!)} className={primaryBtn}>
                Öppna PDF
              </button>
              <button
                type="button"
                onClick={async () => setCopied(await copySlips(state.created!))}
                className={secondaryBtn}
              >
                {copied ? "Kopierat!" : "Kopiera"}
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-3 print:gap-0">
            {state.created.map((u) => (
              <div
                key={u.username}
                className="break-inside-avoid rounded-xl bg-white dark:bg-slate-900 p-3 ring-1 ring-amber-200 dark:ring-amber-900/60 print:rounded-none print:border print:border-dashed print:border-slate-400 print:p-4 print:ring-0"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">Skillster-bokning</p>
                <p className="font-semibold">{u.name}</p>
                <p className="mt-1 font-mono text-sm">
                  Användarnamn: <strong>{u.username}</strong>
                </p>
                <p className="font-mono text-sm">
                  PIN-kod: <strong className="tracking-widest">{u.pin}</strong>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const secondaryBtn =
  "rounded-lg px-4 py-2 text-sm font-medium ring-1 ring-amber-300 transition hover:bg-amber-100 dark:ring-amber-800 dark:hover:bg-amber-900/40";

/**
 * Öppnar lapparna som PDF i en ny flik, där man själv väljer att skriva ut eller spara.
 * Blockerar webbläsaren nya flikar laddas filen ner i stället.
 */
function openPdf(users: CreatedUser[]) {
  const date = new Date().toISOString().slice(0, 10);
  const bytes = slipsPdf(users, window.location.origin, `PIN-lappar ${date}`);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const tab = window.open(url, "_blank");
  if (!tab) {
    const a = Object.assign(document.createElement("a"), { href: url, download: `pin-lappar-${date}.pdf` });
    document.body.append(a);
    a.click();
    a.remove();
  }
  // Fliken behöver adressen så länge den är öppen (t.ex. för att spara); släpp den efter en stund.
  setTimeout(() => URL.revokeObjectURL(url), 30 * 60_000);
}

/** Kopierar listan som tabbseparerad text (går att klistra in i Excel, Word eller ett mejl). */
async function copySlips(users: CreatedUser[]): Promise<boolean> {
  const text = ["Namn\tAnvändarnamn\tPIN-kod", ...users.map((u) => `${u.name}\t${u.username}\t${u.pin}`)].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Reserv om urklipp inte är tillåtet (t.ex. över http)
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}
