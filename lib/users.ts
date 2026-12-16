import { getDb, transaction } from "./db";
import { hashPin, randomPin } from "./pin";
import type { Role } from "./auth";

export type UserRow = {
  id: number;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  locked: boolean;
  upcoming: number;
};

/** "Åsa Öberg" → "asob", "Andreas Hallgren" → "anha" */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");
}

export function baseUsername(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).map(normalize).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 4);
  return parts[0].slice(0, 2) + parts[parts.length - 1].slice(0, 2);
}

export type CreatedUser = { name: string; username: string; pin: string };

export function createStudents(names: string[]): CreatedUser[] {
  return transaction((db) => {
    const taken = new Set(
      (db.prepare("SELECT username FROM users").all() as { username: string }[]).map((r) => r.username.toLowerCase()),
    );
    const insert = db.prepare("INSERT INTO users (username, name, pin_hash) VALUES (?, ?, ?)");
    const created: CreatedUser[] = [];
    for (const raw of names) {
      const name = raw.trim().replace(/\s+/g, " ");
      if (!name) continue;
      const base = baseUsername(name) || "elev";
      let username = base;
      for (let i = 2; taken.has(username); i++) username = `${base}${i}`;
      taken.add(username);
      const pin = randomPin(4);
      insert.run(username, name, hashPin(pin));
      created.push({ name, username, pin });
    }
    return created;
  });
}

export function listUsers(today: string): UserRow[] {
  const rows = getDb()
    .prepare(
      `SELECT u.id, u.username, u.name, u.role, u.active, u.locked_until,
              (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id AND b.date >= ?) AS upcoming
         FROM users u
        ORDER BY u.role DESC, u.name COLLATE NOCASE`,
    )
    .all(today) as {
    id: number;
    username: string;
    name: string;
    role: Role;
    active: number;
    locked_until: number | null;
    upcoming: number;
  }[];
  const now = Date.now();
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    role: r.role,
    active: r.active === 1,
    locked: !!r.locked_until && r.locked_until > now,
    upcoming: r.upcoming,
  }));
}

export function listActiveStudents(): { id: number; username: string; name: string }[] {
  const rows = getDb()
    .prepare("SELECT id, username, name FROM users WHERE active = 1 AND role = 'student' ORDER BY name COLLATE NOCASE")
    .all() as { id: number; username: string; name: string }[];
  return rows.map((r) => ({ id: r.id, username: r.username, name: r.name }));
}

export function getUser(id: number) {
  return getDb().prepare("SELECT id, username, name, role, active, pin_hash FROM users WHERE id = ?").get(id) as
    | { id: number; username: string; name: string; role: Role; active: number; pin_hash: string }
    | undefined;
}

export function setPin(id: number, pin: string) {
  getDb()
    .prepare("UPDATE users SET pin_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?")
    .run(hashPin(pin), id);
}

export function countAdmins(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1").get() as { n: number })
    .n;
}
