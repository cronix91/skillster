import { getDb, transaction } from "./db";
import { addDays, isIsoDate, isoWeekday, mondayOf, type Now } from "./time";
import { getSettings, getStations } from "./settings";
import type { User } from "./auth";

export type Booking = {
  id: number;
  stationId: number;
  date: string;
  hour: number;
  userId: number;
  username: string;
  name: string;
  role: "student" | "admin";
  /** Spärrad tid (lektion, service …) i stället för en vanlig bokning. */
  blocked: boolean;
};

const SELECT = `
  SELECT b.id, b.station_id AS stationId, b.date, b.hour, b.user_id AS userId,
         u.username, u.name, u.role, b.blocked
    FROM bookings b JOIN users u ON u.id = b.user_id`;

const plain = (r: Booking): Booking => ({ ...r, blocked: !!r.blocked });

export function getBookingsBetween(from: string, to: string): Booking[] {
  return (getDb().prepare(`${SELECT} WHERE b.date BETWEEN ? AND ? ORDER BY b.date, b.hour`).all(from, to) as unknown as Booking[]).map(
    plain,
  );
}

export function getUpcomingForUser(userId: number, now: Now): Booking[] {
  return (
    getDb()
      .prepare(
        `${SELECT} WHERE b.user_id = ? AND b.blocked = 0 AND (b.date > ? OR (b.date = ? AND b.hour >= ?)) ORDER BY b.date, b.hour`,
      )
      .all(userId, now.date, now.date, now.hour) as unknown as Booking[]
  ).map(plain);
}

export const isPast = (date: string, hour: number, now: Now) =>
  date < now.date || (date === now.date && hour < now.hour);

/** Sista dagen elever får boka (söndag i sista öppna veckan). */
export function lastBookableDate(now: Now, weeksAhead: number) {
  return addDays(mondayOf(now.date), 7 * Math.max(1, weeksAhead) - 1);
}

/** forUserId: elevens id, "block" = spärra tiden, null = boka åt mig själv. */
export type BookInput = { stationId: number; date: string; hour: number; forUserId?: number | "block" | null };

/** Returnerar ett felmeddelande, eller null om bokningen gick igenom. */
export function createBooking(actor: User, input: BookInput, now: Now): string | null {
  const { stationId, date, hour } = input;
  const settings = getSettings();
  const isAdmin = actor.role === "admin";

  if (!isIsoDate(date) || !Number.isInteger(hour)) return "Ogiltig tid.";
  if (!getStations(true).some((s) => s.id === stationId)) return "Datorn finns inte eller är avstängd.";
  if (!settings.days.includes(isoWeekday(date))) return "Det går inte att boka den dagen.";
  if (hour < settings.openHour || hour >= settings.closeHour) return "Tiden ligger utanför öppettiderna.";
  if (isPast(date, hour, now)) return "Tiden har redan passerat.";

  let targetId = actor.id;
  const block = isAdmin && input.forUserId === "block";
  if (isAdmin && typeof input.forUserId === "number") {
    const target = getDb().prepare("SELECT id FROM users WHERE id = ? AND active = 1").get(input.forUserId) as
      | { id: number }
      | undefined;
    if (!target) return "Eleven finns inte.";
    targetId = target.id;
  }

  try {
    return transaction((db) => {
      if (!isAdmin) {
        if (date > lastBookableDate(now, settings.weeksAhead))
          return `Du kan bara boka ${settings.weeksAhead} veckor framåt.`;

        const sameHour = db
          .prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND date = ? AND hour = ?")
          .get(targetId, date, hour) as { n: number };
        if (sameHour.n > 0) return "Du har redan bokat den tiden på den andra datorn.";

        if (settings.maxPerDay > 0) {
          const { n } = db
            .prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND date = ?")
            .get(targetId, date) as { n: number };
          if (n >= settings.maxPerDay) return `Du kan max boka ${settings.maxPerDay} pass per dag.`;
        }
        if (settings.maxPerWeek > 0) {
          const monday = mondayOf(date);
          const { n } = db
            .prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND date BETWEEN ? AND ?")
            .get(targetId, monday, addDays(monday, 6)) as { n: number };
          if (n >= settings.maxPerWeek) return `Du kan max boka ${settings.maxPerWeek} pass per vecka.`;
        }
      }

      db.prepare("INSERT INTO bookings (user_id, station_id, date, hour, blocked) VALUES (?, ?, ?, ?, ?)").run(
        targetId,
        stationId,
        date,
        hour,
        block ? 1 : 0,
      );
      return null;
    });
  } catch (err) {
    if (err instanceof Error && /UNIQUE/i.test(err.message)) return "Någon hann boka tiden före dig.";
    throw err;
  }
}

export function deleteBooking(actor: User, bookingId: number, now: Now): string | null {
  const db = getDb();
  const b = db.prepare("SELECT user_id, date, hour FROM bookings WHERE id = ?").get(bookingId) as
    | { user_id: number; date: string; hour: number }
    | undefined;
  if (!b) return "Bokningen finns inte längre.";
  if (actor.role !== "admin") {
    if (b.user_id !== actor.id) return "Du kan bara avboka dina egna tider.";
    if (isPast(b.date, b.hour, now) || (b.date === now.date && b.hour === now.hour))
      return "Passet har redan börjat och kan inte avbokas.";
  }
  db.prepare("DELETE FROM bookings WHERE id = ?").run(bookingId);
  return null;
}
