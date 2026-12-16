import { headers } from "next/headers";
import { getDb } from "./db";

const KEEP_DAYS = 365;

/**
 * Besökarens riktiga IP-adress. Bakom Cloudflare kommer den i CF-Connecting-IP.
 * OBS: lita bara på detta om servern enbart går att nå via Cloudflare (se README).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "";
  return ip.trim().slice(0, 64) || "okänd";
}

type Actor = { id: number; username: string } | null;

/** Skriver en rad i loggen. Fel här får aldrig stoppa själva handlingen. */
export async function audit(actor: Actor, action: string, details = "") {
  try {
    const db = getDb();
    db.prepare("INSERT INTO audit_log (at, actor_id, actor, action, details, ip) VALUES (?, ?, ?, ?, ?, ?)").run(
      Date.now(),
      actor?.id ?? null,
      actor?.username ?? "–",
      action,
      details.slice(0, 500),
      await clientIp(),
    );
    if (Math.random() < 0.02) {
      db.prepare("DELETE FROM audit_log WHERE at < ?").run(Date.now() - KEEP_DAYS * 86400_000);
    }
  } catch (err) {
    console.error("Kunde inte skriva till loggen:", err);
  }
}

export type AuditRow = { id: number; at: number; actor: string; action: string; details: string; ip: string };

export function listAudit(q: string, limit = 300): AuditRow[] {
  const like = `%${q.trim()}%`;
  return getDb()
    .prepare(
      `SELECT id, at, actor, action, details, ip FROM audit_log
        WHERE ? = '%%' OR actor LIKE ? OR action LIKE ? OR details LIKE ?
        ORDER BY id DESC LIMIT ?`,
    )
    .all(like, like, like, like, limit) as AuditRow[];
}
