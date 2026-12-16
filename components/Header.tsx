import Link from "next/link";
import { logoutAction } from "@/app/actions";
import type { User } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ user, active }: { user: User; active: "week" | "admin" | "account" }) {
  const link = (href: string, label: string, key: typeof active) => (
    <Link
      href={href}
      className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium transition sm:flex-none sm:py-1.5 ${
        active === key ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="bg-slate-900 text-white print:hidden dark:border-b dark:border-slate-800">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-amber-400 text-slate-900">
            <TruckIcon />
          </span>
          <span className="leading-tight">
            <span className="block font-semibold">Skillster</span>
            <span className="hidden text-xs text-slate-400 sm:block">Simulatorbokning</span>
          </span>
        </Link>
        <nav className="order-last -mx-1 flex w-full items-center gap-1 sm:order-none sm:mx-0 sm:w-auto">
          {link("/", "Vecka", "week")}
          {user.role === "admin" && link("/admin", "Admin", "admin")}
          {link("/konto", "Mitt konto", "account")}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <span className="hidden text-right text-sm leading-tight sm:block">
            <span className="block font-medium">{user.name}</span>
            <span className="block text-xs uppercase tracking-wide text-slate-400">{user.username}</span>
          </span>
          <form action={logoutAction}>
            <button className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-slate-200 transition hover:bg-white/10">
              Logga ut
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function TruckIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M14 17V5H2v12h2" />
      <path d="M14 8h4l4 4v5h-2" />
      <path d="M9 17h6" />
      <circle cx="6.5" cy="17.5" r="2" />
      <circle cx="17.5" cy="17.5" r="2" />
    </svg>
  );
}
