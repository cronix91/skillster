"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, revokeSessions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/audit";
import { randomPin } from "@/lib/pin";
import { saveRoomInfo, saveSettings, type Settings } from "@/lib/settings";
import { countAdmins, createStudents, getUser, setPin, type CreatedUser } from "@/lib/users";

export type AddState = { created?: CreatedUser[]; error?: string };

export async function addStudentsAction(_prev: AddState, formData: FormData): Promise<AddState> {
  const admin = await requireAdmin();
  const names = String(formData.get("names") ?? "")
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  if (names.length === 0) return { error: "Skriv minst ett namn." };
  if (names.length > 200) return { error: "Max 200 namn åt gången." };
  const created = createStudents(names);
  await audit(admin, "Lade till elever", created.map((c) => c.username).join(", "));
  revalidatePath("/admin");
  revalidatePath("/");
  return { created };
}

export async function resetPinAction(userId: number): Promise<{ pin?: string; error?: string }> {
  const admin = await requireAdmin();
  const user = getUser(userId);
  if (!user) return { error: "Användaren finns inte." };
  if (user.id === admin.id) return { error: "Byt din egen PIN-kod under Mitt konto." };
  const pin = randomPin(user.role === "admin" ? 8 : 4);
  setPin(user.id, pin);
  revokeSessions(user.id);
  await audit(admin, "Ny PIN-kod", user.username);
  revalidatePath("/admin");
  return { pin };
}

export async function toggleActiveAction(userId: number): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const user = getUser(userId);
  if (!user) return { error: "Användaren finns inte." };
  if (user.id === admin.id) return { error: "Du kan inte inaktivera dig själv." };
  if (user.active && user.role === "admin" && countAdmins() <= 1) return { error: "Det måste finnas minst en admin." };
  getDb().prepare("UPDATE users SET active = ?, locked_until = NULL, failed_attempts = 0 WHERE id = ?").run(user.active ? 0 : 1, user.id);
  if (user.active) revokeSessions(user.id);
  await audit(admin, user.active ? "Inaktiverade konto" : "Aktiverade konto", user.username);
  revalidatePath("/admin");
  revalidatePath("/");
  return {};
}

export async function unlockUserAction(userId: number): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const user = getUser(userId);
  if (!user) return { error: "Användaren finns inte." };
  getDb().prepare("UPDATE users SET locked_until = NULL, failed_attempts = 0 WHERE id = ?").run(user.id);
  await audit(admin, "Låste upp konto", user.username);
  revalidatePath("/admin");
  return {};
}

export async function toggleRoleAction(userId: number): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const user = getUser(userId);
  if (!user) return { error: "Användaren finns inte." };
  if (user.id === admin.id) return { error: "Du kan inte ändra din egen roll." };
  getDb().prepare("UPDATE users SET role = ? WHERE id = ?").run(user.role === "admin" ? "student" : "admin", user.id);
  revokeSessions(user.id);
  await audit(admin, user.role === "admin" ? "Tog bort admin" : "Gjorde till admin", user.username);
  revalidatePath("/admin");
  return {};
}

export async function deleteUserAction(userId: number): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const user = getUser(userId);
  if (!user) return { error: "Användaren finns inte." };
  if (user.id === admin.id) return { error: "Du kan inte ta bort dig själv." };
  if (user.role === "admin" && countAdmins() <= 1) return { error: "Det måste finnas minst en admin." };
  getDb().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  await audit(admin, "Tog bort konto", `${user.name} (${user.username})`);
  revalidatePath("/admin");
  revalidatePath("/");
  return {};
}

export async function renameUserAction(userId: number, name: string, username: string): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const before = getUser(userId);
  const cleanName = name.trim().replace(/\s+/g, " ");
  const cleanUser = username.trim().toLowerCase();
  if (!cleanName) return { error: "Namnet får inte vara tomt." };
  if (!/^[a-z0-9]{2,16}$/.test(cleanUser)) return { error: "Användarnamnet ska vara 2–16 tecken (a–z, 0–9)." };
  try {
    getDb().prepare("UPDATE users SET name = ?, username = ? WHERE id = ?").run(cleanName, cleanUser, userId);
  } catch (err) {
    if (err instanceof Error && /UNIQUE/i.test(err.message)) return { error: `Användarnamnet "${cleanUser}" är upptaget.` };
    throw err;
  }
  if (before) await audit(admin, "Ändrade konto", `${before.name} (${before.username}) → ${cleanName} (${cleanUser})`);
  revalidatePath("/admin");
  revalidatePath("/");
  return {};
}

export type SettingsState = { error?: string; ok?: boolean };

const int = (v: FormDataEntryValue | null) => Number.parseInt(String(v ?? ""), 10);

export async function saveSettingsAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  const s: Settings = {
    openHour: int(formData.get("openHour")),
    closeHour: int(formData.get("closeHour")),
    days: formData.getAll("days").map((d) => int(d)).filter((d) => d >= 1 && d <= 7),
    maxPerWeek: int(formData.get("maxPerWeek")),
    maxPerDay: int(formData.get("maxPerDay")),
    weeksAhead: int(formData.get("weeksAhead")),
  };
  if (![s.openHour, s.closeHour, s.maxPerWeek, s.maxPerDay, s.weeksAhead].every(Number.isInteger))
    return { error: "Fyll i alla fält med heltal." };
  if (s.openHour < 0 || s.closeHour > 24 || s.openHour >= s.closeHour)
    return { error: "Öppettiderna är ogiltiga (första pass måste börja före sista slutar)." };
  if (s.days.length === 0) return { error: "Välj minst en dag." };
  if (s.maxPerWeek < 0 || s.maxPerDay < 0 || s.weeksAhead < 1 || s.weeksAhead > 52)
    return { error: "Gränserna är ogiltiga." };

  const db = getDb();
  const stationIds = formData.getAll("stationId").map((v) => int(v));
  for (const id of stationIds) {
    const name = String(formData.get(`stationName-${id}`) ?? "").trim();
    if (!name) return { error: "Datorerna måste ha ett namn." };
    db.prepare("UPDATE stations SET name = ?, active = ? WHERE id = ?").run(
      name,
      formData.get(`stationActive-${id}`) ? 1 : 0,
      id,
    );
  }
  const newStation = String(formData.get("newStation") ?? "").trim();
  if (newStation) {
    db.prepare("INSERT INTO stations (name, sort) VALUES (?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM stations))").run(
      newStation,
    );
  }

  saveSettings(s);
  await audit(admin, "Ändrade inställningar", newStation ? `Ny dator: ${newStation}` : "");
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}

const MAX_ITEMS = 30;
const MAX_LEN = 300;
const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, MAX_LEN) : "");

export async function saveRoomAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  let data: { codes?: unknown; duringRules?: unknown; leavingRules?: unknown };
  try {
    data = JSON.parse(String(formData.get("data") ?? "{}"));
  } catch {
    return { error: "Kunde inte läsa formuläret. Ladda om sidan och försök igen." };
  }
  const list = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, MAX_ITEMS);
  const rules = (v: unknown) => list(v).map(str).filter((r) => r.replace(/^!\s*/, "") !== "");
  const codes = list(data.codes)
    .map((c) => ({ label: str((c as { label?: unknown })?.label), value: str((c as { value?: unknown })?.value) }))
    .filter((c) => c.label || c.value);
  if (codes.some((c) => !c.label || !c.value)) return { error: "Varje kod behöver både en rubrik och ett värde." };

  saveRoomInfo({ codes, duringRules: rules(data.duringRules), leavingRules: rules(data.leavingRules) });
  await audit(admin, "Ändrade regler och koder");
  revalidatePath("/");
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteStationAction(stationId: number): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const db = getDb();
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM stations").get() as { n: number };
  if (n <= 1) return { error: "Det måste finnas minst en dator." };
  const station = db.prepare("SELECT name FROM stations WHERE id = ?").get(stationId) as { name: string } | undefined;
  if (!station) return {};
  // Bokningarna på datorn tas bort automatiskt (ON DELETE CASCADE).
  db.prepare("DELETE FROM stations WHERE id = ?").run(stationId);
  await audit(admin, "Tog bort dator", station.name);
  revalidatePath("/admin");
  revalidatePath("/");
  return {};
}
