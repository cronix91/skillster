"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Egen dialogruta i stället för webbläsarens confirm()/alert(), som ser olika ut
 * överallt och som vissa inbäddade webbläsare inte visar alls.
 */
export function Modal({
  title,
  children,
  onClose,
  actions,
}: {
  title: string;
  children?: React.ReactNode;
  onClose: () => void;
  actions: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    // Fokusera knappen längst till höger (huvudvalet)
    ref.current?.querySelector<HTMLButtonElement>("[data-primary]")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-slate-950/60 p-3 backdrop-blur-sm sm:place-items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        {children && <div className="mt-2 text-sm text-slate-600 dark:text-slate-400">{children}</div>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{actions}</div>
      </div>
    </div>
  );
}

const btn = "rounded-lg px-4 py-2.5 text-sm font-medium transition sm:py-2";
export const dialogButton = {
  secondary: `${btn} ring-1 ring-slate-300 hover:bg-slate-100 dark:ring-slate-700 dark:hover:bg-slate-800`,
  primary: `${btn} bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white`,
  danger: `${btn} bg-red-600 text-white hover:bg-red-700`,
};

type ConfirmOptions = { title: string; message?: React.ReactNode; confirmLabel?: string; danger?: boolean };

/** const [dialog, confirm] = useConfirm(); if (await confirm({ title: "…" })) { … } — och rendera {dialog}. */
export function useConfirm() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...opts, resolve })),
    [],
  );

  const close = useCallback(
    (ok: boolean) => {
      state?.resolve(ok);
      setState(null);
    },
    [state],
  );
  const cancel = useCallback(() => close(false), [close]);

  const dialog = state ? (
    <Modal
      title={state.title}
      onClose={cancel}
      actions={
        <>
          <button type="button" onClick={cancel} className={dialogButton.secondary}>
            Avbryt
          </button>
          <button
            type="button"
            data-primary
            onClick={() => close(true)}
            className={state.danger ? dialogButton.danger : dialogButton.primary}
          >
            {state.confirmLabel ?? "OK"}
          </button>
        </>
      }
    >
      {state.message}
    </Modal>
  ) : null;

  return [dialog, confirm] as const;
}
