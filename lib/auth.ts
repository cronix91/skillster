import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";
import { hashPin, verifyPin } from "./pin";
import { audit, clientIp } from "./audit";

export type Role = "student" | "admin";
export type User = { id: number; username: string; name: string; role: Role };

const COOKIE = "skillster_session";
const DEVICE_COOKIE = "skillster_device";

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** "Kom ihåg mig": så här länge är man inloggad. */
const REMEMBER_DAYS = Number(process.env.SESSION_DAYS) || 7;
/** Utan "Kom ihåg mig": utloggad när webbläsaren stängs, och senast efter så här många timmar. */
const SHORT_HOURS = Number(process.env.SESSION_HOURS) || 12;
const DEVICE_DAYS = 180;

/** Kontospärr: var 5:e felaktiga försök i rad spärrar kontot, varje gång dubbelt så länge (15 min → 24 h). */
const ATTEMPTS_PER_LOCK = 5;
const FIRST_LOCK_MIN = 15;
const MAX_LOCK_MIN = 24 * 60;
/** Fel från samma nätverk (IP) per timme innan nya enheter därifrån får vänta. Betrodda enheter påverkas inte. */
const IP_FAILS_PER_HOUR = Number(process.env.IP_FAILS_PER_HOUR) || 50;
/** Fel på hela sidan per 10 minuter innan inloggning från nya enheter pausas. Tecken på en attack. */
const GLOBAL_FAILS_PER_10MIN = Number(process.env.GLOBAL_FAILS_PER_10MIN) || 200;
/** En betrodd enhet som gissar fel så här många gånger förlorar sitt förtroende. */
const DEVICE_MAX_FAILURES = 10;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const secure = () => process.env.COOKIE_SECURE === "true";

let dummyHash: string | undefined;

type UserRow = {
  id: number;
  username: string;
  pin_hash: string;
  active: number;
  failed_attempts: number;
  locked_until: number | null;
};

const minutes = (ms: number) => {
  const m = Math.ceil(ms / 60000);
  return m >= 90 ? `${Math.round(m / 60)} timmar` : `${m} min`;
};

/** Returnerar ett felmeddelande, eller null om inloggningen lyckades. */
export async function signIn(usernameRaw: string, pin: string, remember: boolean): Promise<string | null> {
  const db = getDb();
  const jar = await cookies();
  const ip = await clientIp();
  const username = usernameRaw.trim().toLowerCase();
  const now = Date.now();
  const generic = "Fel användarnamn eller PIN-kod.";

  const user = db
    .prepare("SELECT id, username, pin_hash, active, failed_attempts, locked_until FROM users WHERE username = ?")
    .get(username) as UserRow | undefined;

  const deviceToken = jar.get(DEVICE_COOKIE)?.value;
  const deviceHash = deviceToken ? sha256(deviceToken) : null;
  const trusted =
    !!user &&
    !!deviceHash &&
    !!db
      .prepare("SELECT 1 FROM trusted_devices WHERE token_hash = ? AND user_id = ? AND last_used > ?")
      .get(deviceHash, user.id, now - DEVICE_DAYS * DAY);

  // Spärrarna nedan gäller bara enheter som inte redan är betrodda för kontot.
  if (!trusted) {
    const { n: global } = db.prepare("SELECT COUNT(*) AS n FROM login_failures WHERE at > ?").get(now - 10 * 60000) as {
      n: number;
    };
    if (global >= GLOBAL_FAILS_PER_10MIN) {
      return "Inloggningen är tillfälligt pausad på grund av många felaktiga försök. Försök igen om en stund.";
    }
    const { n: fromIp } = db
      .prepare("SELECT COUNT(*) AS n FROM login_failures WHERE ip = ? AND at > ?")
      .get(ip, now - HOUR) as { n: number };
    if (fromIp >= IP_FAILS_PER_HOUR) {
      return "För många felaktiga försök från det här nätverket. Vänta en stund, eller logga in på en enhet där du har valt Kom ihåg mig.";
    }
    if (user?.locked_until && user.locked_until > now) {
      return `För många felaktiga försök. Kontot är spärrat i ${minutes(user.locked_until - now)}. Läraren kan låsa upp det.`;
    }
  }

  const ok = user ? verifyPin(pin, user.pin_hash) : (verifyPin(pin, (dummyHash ??= hashPin("0000"))), false);

  if (!user || !ok) {
    db.prepare("INSERT INTO login_failures (at, ip, user_id) VALUES (?, ?, ?)").run(now, ip, user?.id ?? null);
    if (Math.random() < 0.05) db.prepare("DELETE FROM login_failures WHERE at < ?").run(now - DAY);
    if (!user) return generic;

    if (trusted) {
      const row = db
        .prepare(
          "UPDATE trusted_devices SET failures = failures + 1 WHERE token_hash = ? AND user_id = ? RETURNING failures",
        )
        .get(deviceHash, user.id) as { failures: number };
      if (row.failures >= DEVICE_MAX_FAILURES) {
        db.prepare("DELETE FROM trusted_devices WHERE token_hash = ? AND user_id = ?").run(deviceHash, user.id);
      }
      return generic;
    }

    const attempts = user.failed_attempts + 1;
    if (attempts % ATTEMPTS_PER_LOCK === 0) {
      const round = attempts / ATTEMPTS_PER_LOCK;
      const lockMin = Math.min(FIRST_LOCK_MIN * 2 ** (round - 1), MAX_LOCK_MIN);
      db.prepare("UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?").run(
        attempts,
        now + lockMin * 60000,
        user.id,
      );
      await audit(null, "Konto spärrat", `${user.username}: ${attempts} felaktiga försök i rad, spärrat ${minutes(lockMin * 60000)}`);
      return `För många felaktiga försök. Kontot är spärrat i ${minutes(lockMin * 60000)}. Läraren kan låsa upp det.`;
    }
    db.prepare("UPDATE users SET failed_attempts = ? WHERE id = ?").run(attempts, user.id);
    return generic;
  }

  if (!user.active) return "Kontot är inaktiverat. Prata med din lärare.";

  db.prepare("UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?").run(user.id);
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);

  if (remember) {
    // Markera enheten som betrodd för kontot.
    const token = deviceToken ?? randomBytes(32).toString("base64url");
    db.prepare(
      `INSERT INTO trusted_devices (token_hash, user_id, created_at, last_used) VALUES (?, ?, ?, ?)
       ON CONFLICT (token_hash, user_id) DO UPDATE SET last_used = excluded.last_used, failures = 0`,
    ).run(sha256(token), user.id, now, now);
    jar.set(DEVICE_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: secure(),
      path: "/",
      maxAge: DEVICE_DAYS * 86400,
    });
  }

  const token = randomBytes(32).toString("base64url");
  const expires = now + (remember ? REMEMBER_DAYS * DAY : SHORT_HOURS * HOUR);
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").run(
    sha256(token),
    user.id,
    expires,
    now,
  );

  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Sätt COOKIE_SECURE=true när sidan körs över https.
    secure: secure(),
    path: "/",
    // Utan "Kom ihåg mig" blir det en sessionskaka som försvinner när webbläsaren stängs.
    ...(remember ? { expires: new Date(expires) } : {}),
  });
  await audit({ id: user.id, username: user.username }, "Loggade in", remember ? "Kom ihåg mig" : "");
  return null;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  jar.delete(COOKIE);
}

/** Är den här enheten betrodd för kontot? */
export async function isTrustedDevice(userId: number): Promise<boolean> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token) return false;
  return !!getDb().prepare("SELECT 1 FROM trusted_devices WHERE token_hash = ? AND user_id = ?").get(sha256(token), userId);
}

/** Glöm att den här enheten är betrodd (t.ex. vid utloggning på en lånad dator). */
export async function forgetDevice(userId: number) {
  const jar = await cookies();
  const token = jar.get(DEVICE_COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM trusted_devices WHERE token_hash = ? AND user_id = ?").run(sha256(token), userId);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.username, u.name, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`,
    )
    .get(sha256(token), Date.now()) as User | undefined;
  return row ? { id: row.id, username: row.username, name: row.name, role: row.role } : null;
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

/** Loggar ut alla sessioner och glömmer alla betrodda enheter för en användare (t.ex. vid ny PIN-kod). */
export function revokeSessions(userId: number) {
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM trusted_devices WHERE user_id = ?").run(userId);
}
