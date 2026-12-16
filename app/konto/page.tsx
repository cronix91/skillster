import { requireUser } from "@/lib/auth";
import { Header } from "@/components/Header";
import { ChangePin } from "./ChangePin";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <Header user={user} active="account" />
      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight">Mitt konto</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          {user.name} · <span className="font-mono">{user.username}</span>
        </p>
        <ChangePin />
      </main>
    </>
  );
}
