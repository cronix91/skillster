import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { TruckIcon } from "@/components/Header";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="relative grid min-h-dvh place-items-center bg-slate-900 px-4 dark:bg-slate-950">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center text-white">
          <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-amber-400 text-slate-900 shadow-lg shadow-amber-400/20">
            <TruckIcon className="size-8" />
          </span>
          <h1 className="text-2xl font-semibold">Skillster-bokning</h1>
          <p className="mt-1 text-sm text-slate-400">Logga in med dina initialer och din PIN-kod</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
