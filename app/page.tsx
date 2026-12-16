import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBookingsBetween, getUpcomingForUser, lastBookableDate } from "@/lib/bookings";
import { bookableHours, getRoomInfo, getSettings, getStations } from "@/lib/settings";
import { addDays, isIsoDate, isoWeek, mondayOf, nowInSweden, shortDate, WEEKDAYS } from "@/lib/time";
import { listActiveStudents } from "@/lib/users";
import { Header } from "@/components/Header";
import { WeekGrid } from "@/components/WeekGrid";
import { MyBookings } from "@/components/MyBookings";
import { RoomRules } from "@/components/RoomRules";

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ vecka?: string }> }) {
  const user = await requireUser();
  const { vecka } = await searchParams;
  const now = nowInSweden();
  const thisMonday = mondayOf(now.date);
  const monday = mondayOf(isIsoDate(vecka) ? vecka : now.date);
  const sunday = addDays(monday, 6);

  const settings = getSettings();
  const stations = getStations(true);
  const hours = bookableHours(settings);
  const days = [...settings.days]
    .sort((a, b) => a - b)
    .map((d) => {
      const date = addDays(monday, d - 1);
      return { date, weekday: WEEKDAYS[d - 1], label: shortDate(date), isToday: date === now.date };
    });

  const bookings = getBookingsBetween(monday, sunday);
  const upcoming = getUpcomingForUser(user.id, now);
  const myWeekCount = bookings.filter((b) => b.userId === user.id).length;
  const isAdmin = user.role === "admin";
  const lastDate = lastBookableDate(now, settings.weeksAhead);

  const navBtn = "rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-medium shadow-xs transition hover:bg-slate-50 dark:hover:bg-slate-800";

  return (
    <>
      <Header user={user} active="week" />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {shortDate(monday)} – {shortDate(sunday)} {sunday.slice(0, 4)}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">Vecka {isoWeek(monday)}</h1>
          </div>
          <nav className="flex items-center gap-2">
            <Link href={`/?vecka=${addDays(monday, -7)}`} className={navBtn} aria-label="Föregående vecka">
              ←
            </Link>
            {monday !== thisMonday && (
              <Link href="/" className={navBtn}>
                Denna vecka
              </Link>
            )}
            <Link href={`/?vecka=${addDays(monday, 7)}`} className={navBtn} aria-label="Nästa vecka">
              →
            </Link>
          </nav>
        </div>

        {!isAdmin && (settings.maxPerWeek > 0 || settings.maxPerDay > 0) && (
          <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
            Du har bokat <strong>{myWeekCount}</strong>
            {settings.maxPerWeek > 0 && <> av max {settings.maxPerWeek}</>} pass den här veckan
            {settings.maxPerDay > 0 && <> · max {settings.maxPerDay} pass per dag</>}.
          </p>
        )}

        {stations.length === 0 || days.length === 0 || hours.length === 0 ? (
          <p className="rounded-xl bg-white dark:bg-slate-900 p-6 text-slate-600 dark:text-slate-400 shadow-sm">
            Det finns inga bokningsbara tider. {isAdmin && "Kontrollera inställningarna under Admin."}
          </p>
        ) : (
          <WeekGrid
            days={days}
            hours={hours}
            stations={stations.map((s) => ({ id: s.id, name: s.name }))}
            bookings={bookings}
            me={{ id: user.id, role: user.role }}
            now={now}
            lastBookableDate={isAdmin ? null : lastDate}
            students={isAdmin ? listActiveStudents() : []}
          />
        )}

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
          <MyBookings bookings={upcoming} stations={stations.map((s) => ({ id: s.id, name: s.name }))} now={now} />
          <RoomRules info={getRoomInfo()} />
        </div>
      </main>
    </>
  );
}
