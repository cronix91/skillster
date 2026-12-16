// Återställer (eller skapar) adminkontot. Namn från ADMIN_USERNAME (standard admin),
// PIN från ADMIN_PIN (8 siffror) eller slumpad.
// Kör: npm run reset-admin
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "skillster.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Hittar ingen databas på ${dbPath}. Starta appen en gång först.`);
  process.exit(1);
}

const username = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
if (!/^[a-z0-9]{2,16}$/.test(username)) {
  console.error("ADMIN_USERNAME ska vara 2–16 tecken (a–z, 0–9).");
  process.exit(1);
}
const envPin = process.env.ADMIN_PIN?.trim();
if (envPin && !/^\d{8}$/.test(envPin)) {
  console.error("ADMIN_PIN måste vara exakt 8 siffror.");
  process.exit(1);
}
const pin = envPin || randomInt(0, 100_000_000).toString().padStart(8, "0");
const salt = randomBytes(16);
const hash = `${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`;

const db = new DatabaseSync(dbPath);
db.prepare(
  `INSERT INTO users (username, name, pin_hash, role, active) VALUES (?, 'Administratör', ?, 'admin', 1)
   ON CONFLICT(username) DO UPDATE SET pin_hash = excluded.pin_hash, role = 'admin', active = 1,
     failed_attempts = 0, locked_until = NULL`,
).run(username, hash);
db.prepare("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)").run(username);
try {
  db.prepare("DELETE FROM trusted_devices WHERE user_id = (SELECT id FROM users WHERE username = ?)").run(username);
} catch {
  // Äldre databas utan tabellen.
}
console.log(`Adminkontot är återställt.\n  Användarnamn: ${username}\n  PIN-kod:      ${envPin ? "(från ADMIN_PIN)" : pin}`);
