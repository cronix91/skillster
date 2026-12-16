import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getRoomInfo, getSettings, getStations, stationUpcomingCounts } from "@/lib/settings";
import { nowInSweden } from "@/lib/time";
import { listUsers } from "@/lib/users";
import { Header } from "@/components/Header";
import { AddStudents } from "./AddStudents";
import { UsersTable } from "./UsersTable";
import { SettingsForm } from "./SettingsForm";
import { RoomForm } from "./RoomForm";

export default async function AdminPage() {
  const user = await requireAdmin();
  const now = nowInSweden();
  const users = listUsers(now.date);

  return (
    <>
      <Header user={user} active="admin" />
      <main className="mx-auto max-w-7xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-4 sm:py-6">
        <div className="flex items-center justify-between gap-3 print:hidden">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Admin</h1>
          <Link
            href="/admin/logg"
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-300 transition hover:bg-white dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-900"
          >
            Visa logg
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6 sm:space-y-8">
            <AddStudents />
            <UsersTable users={users} meId={user.id} />
          </div>
          <div className="min-w-0 space-y-6 sm:space-y-8 print:hidden">
            <SettingsForm settings={getSettings()} stations={getStations()} upcoming={stationUpcomingCounts(now.date)} />
            <RoomForm info={getRoomInfo()} />
          </div>
        </div>
      </main>
    </>
  );
}
