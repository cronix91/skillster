import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { hashPin, randomPin } from "./pin";

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "skillster.db");

/**
 * Migreringar körs i ordning och spåras med PRAGMA user_version.
 * Lägg bara till nya poster i slutet – ändra aldrig en befintlig.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id              INTEGER PRIMARY KEY,
    username        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    name            TEXT    NOT NULL,
    pin_hash        TEXT    NOT NULL,
    role            TEXT    NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    active          INTEGER NOT NULL DEFAULT 1,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until    INTEGER,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE sessions (
    token_hash TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE stations (
    id     INTEGER PRIMARY KEY,
    name   TEXT    NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    sort   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE bookings (
    id         INTEGER PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
    date       TEXT    NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    hour       INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (station_id, date, hour)
  );
  CREATE INDEX bookings_date ON bookings(date);
  CREATE INDEX bookings_user ON bookings(user_id, date);

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  INSERT INTO stations (name, sort) VALUES ('Dator 1', 1), ('Dator 2', 2);
  `,
  `
  -- Enheter som man har loggat in på med "Kom ihåg mig". De slipper kontospärren,
  -- så att ingen kan låsa ute en klasskompis genom att gissa fel med flit.
  CREATE TABLE trusted_devices (
    token_hash TEXT    NOT NULL,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    last_used  INTEGER NOT NULL,
    failures   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (token_hash, user_id)
  );

  -- Misslyckade inloggningar, för att se mönster per nätverk och för hela sidan.
  CREATE TABLE login_failures (
    at      INTEGER NOT NULL,
    ip      TEXT    NOT NULL,
    user_id INTEGER
  );
  CREATE INDEX login_failures_at ON login_failures(at);
  CREATE INDEX login_failures_ip ON login_failures(ip, at);

  -- Logg över vem som gjorde vad.
  CREATE TABLE audit_log (
    id       INTEGER PRIMARY KEY,
    at       INTEGER NOT NULL,
    actor_id INTEGER,
    actor    TEXT    NOT NULL,
    action   TEXT    NOT NULL,
    details  TEXT    NOT NULL DEFAULT '',
    ip       TEXT    NOT NULL DEFAULT ''
  );
  CREATE INDEX audit_log_at ON audit_log(at);

  ALTER TABLE sessions ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- Spärrade tider (lektion, service …) markeras uttryckligen, så att en admin kan boka åt sig själv.
  ALTER TABLE bookings ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0;
  `,
];

type GlobalWithDb = typeof globalThis & { __skillsterDb?: DatabaseSync };

/** Öppnas först när den behövs, och delas mellan anrop (även vid hot reload). */
export function getDb(): DatabaseSync {
  const g = globalThis as GlobalWithDb;
  if (!g.__skillsterDb) g.__skillsterDb = open();
  return g.__skillsterDb;
}

function open(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");

  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  ensureAdmin(db);
  return db;
}

/** Skapar ett adminkonto vid första start, om det inte finns något. Styrs av ADMIN_USERNAME och ADMIN_PIN. */
function ensureAdmin(db: DatabaseSync) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get() as { n: number };
  if (n > 0) return;

  const wantedName = (process.env.ADMIN_USERNAME ?? "").trim().toLowerCase();
  const username = /^[a-z0-9]{2,16}$/.test(wantedName) ? wantedName : "admin";
  if (wantedName && wantedName !== username) {
    console.warn(`ADMIN_USERNAME "${wantedName}" är ogiltigt (2–16 tecken, a–z och 0–9). Använder "admin".`);
  }
  const envPin = process.env.ADMIN_PIN?.trim();
  const pin = envPin && /^\d{8}$/.test(envPin) ? envPin : randomPin(8);
  if (envPin && pin !== envPin) console.warn("ADMIN_PIN måste vara exakt 8 siffror. En slumpad PIN används i stället.");

  db.prepare(
    `INSERT INTO users (username, name, pin_hash, role) VALUES (?, 'Administratör', ?, 'admin')
     ON CONFLICT(username) DO UPDATE SET role = 'admin', pin_hash = excluded.pin_hash, active = 1`,
  ).run(username, hashPin(pin));
  console.log(
    `\n==============================================\n` +
      ` Adminkonto skapat\n  Användarnamn: ${username}\n` +
      (pin === envPin ? `  PIN-kod:      (från ADMIN_PIN)\n` : `  PIN-kod:      ${pin}\n Byt PIN-kod efter första inloggningen.\n`) +
      `==============================================\n`,
  );
}

/** Kör fn i en skrivtransaktion. */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
