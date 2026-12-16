"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, isTrustedDevice, requireUser, revokeSessions, signIn, signOut } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { createBooking, deleteBooking } from "@/lib/bookings";
import { nowInSweden } from "@/lib/time";
import { getUser, setPin } from "@/lib/users";
import { isValidPin, verifyPin } from "@/lib/pin";

export type Result = { error?: string };
export type PinResult = { error?: string; ok?: boolean };

export async function loginAction(_prev: Result, formData: FormData): Promise<Result> {
  const username = String(formData.get("username") ?? "");
  const pin = String(formData.get("pin") ?? "");
  if (!username || !pin) return { error: "Fyll i användarnamn och PIN-kod." };
  const remember = formData.get("remember") === "on";
  const error = await signIn(username, pin, remember);
  if (error) return { error };
  redirect("/");
}

export async function logoutAction() {
  const user = await getCurrentUser();
  await signOut();
  if (user) await audit(user, "Loggade ut");
  redirect("/login");
}

export async function bookAction(
  stationId: number,
  date: string,
  hour: number,
  forUserId?: number | "block" | null,
): Promise<Result> {
  const user = await requireUser();
  const error = createBooking(user, { stationId, date, hour, forUserId }, nowInSweden());
  revalidatePath("/");
  if (error) return { error };
  const station = getDb().prepare("SELECT name FROM stations WHERE id = ?").get(stationId) as { name: string } | undefined;
  const target = typeof forUserId === "number" ? getUser(forUserId) : null;
  const what = `${station?.name ?? "Dator"}, ${date} kl ${String(hour).padStart(2, "0")}:00`;
  if (user.role === "admin" && forUserId === "block") await audit(user, "Spärrade tid", what);
  else await audit(user, "Bokade", target && target.id !== user.id ? `${what} åt ${target.username}` : what);
  return {};
}

export async function cancelAction(bookingId: number): Promise<Result> {
  const user = await requireUser();
  const b = getDb()
    .prepare(
      `SELECT s.name AS station, b.date, b.hour, u.username, b.blocked FROM bookings b
         JOIN stations s ON s.id = b.station_id JOIN users u ON u.id = b.user_id WHERE b.id = ?`,
    )
    .get(bookingId) as { station: string; date: string; hour: number; username: string; blocked: number } | undefined;
  const error = deleteBooking(user, bookingId, nowInSweden());
  revalidatePath("/");
  if (error) return { error };
  if (b) {
    const what = `${b.station}, ${b.date} kl ${String(b.hour).padStart(2, "0")}:00`;
    const owner = b.blocked ? " (spärrad tid)" : b.username !== user.username ? ` (${b.username}s bokning)` : "";
    await audit(user, "Avbokade", what + owner);
  }
  return {};
}

export async function changePinAction(_prev: PinResult, formData: FormData): Promise<PinResult> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const repeat = String(formData.get("repeat") ?? "");
  const row = getUser(user.id);
  if (!row || !verifyPin(current, row.pin_hash)) return { error: "Nuvarande PIN-kod stämmer inte." };
  if (user.role === "admin" ? !/^\d{8}$/.test(next) : !isValidPin(next))
    return { error: user.role === "admin" ? "Admin-PIN ska vara 8 siffror." : "Den nya PIN-koden ska vara 4–8 siffror." };
  if (next !== repeat) return { error: "PIN-koderna matchar inte." };
  const trusted = await isTrustedDevice(user.id);
  setPin(user.id, next);
  // Alla andra enheter loggas ut; den här loggas in igen direkt.
  revokeSessions(user.id);
  await signIn(user.username, next, trusted);
  await audit(user, "Bytte PIN-kod");
  return { ok: true };
}
