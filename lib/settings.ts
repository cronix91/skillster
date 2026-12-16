import { getDb } from "./db";

export type Settings = {
  /** Första passet börjar denna timme */
  openHour: number;
  /** Sista passet slutar denna timme */
  closeHour: number;
  /** Bokningsbara veckodagar, 1 = måndag … 7 = söndag */
  days: number[];
  /** Max antal pass per elev och vecka (0 = obegränsat) */
  maxPerWeek: number;
  /** Max antal pass per elev och dag (0 = obegränsat) */
  maxPerDay: number;
  /** Hur många veckor framåt elever får boka */
  weeksAhead: number;
};

export const DEFAULT_SETTINGS: Settings = {
  openHour: 8,
  closeHour: 16,
  days: [1, 2, 3, 4, 5],
  maxPerWeek: 4,
  maxPerDay: 2,
  weeksAhead: 3,
};

export function getSettings(): Settings {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'config'").get() as { value: string } | undefined;
  if (!row) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings) {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES ('config', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify(s));
}

export function bookableHours(s: Settings): number[] {
  const hours: number[] = [];
  for (let h = s.openHour; h < s.closeHour; h++) hours.push(h);
  return hours;
}

export type Station = { id: number; name: string; active: boolean };

export function getStations(onlyActive = false): Station[] {
  const rows = getDb()
    .prepare(`SELECT id, name, active FROM stations ${onlyActive ? "WHERE active = 1" : ""} ORDER BY sort, id`)
    .all() as { id: number; name: string; active: number }[];
  return rows.map((r) => ({ id: r.id, name: r.name, active: r.active === 1 }));
}

/* ---------- Rumsinformation: koder och regler som visas för inloggade ---------- */

export type RoomCode = { label: string; value: string };

export type RoomInfo = {
  /** Koder som visas dolda tills man trycker, t.ex. dörrkod och datorlösenord. */
  codes: RoomCode[];
  /** Regler under passet. Börjar texten med "!" markeras regeln som viktig. */
  duringRules: string[];
  /** Checklista innan man går, i ordning. Börjar texten med "!" markeras den som viktig. */
  leavingRules: string[];
};

export const DEFAULT_ROOM_INFO: RoomInfo = {
  // Riktiga koder läggs in under Admin → Regler och koder, så att de aldrig hamnar i källkoden.
  codes: [],
  duringRules: [
    "Kom i tid och lämna datorn när ditt pass är slut – nästa person kan vänta på den.",
    "Kan du inte komma? Avboka i tid så att någon annan kan använda passet.",
    "Bara de som har bokat får vara i rummet – inga kompisar eller åskådare.",
    "Är något trasigt eller fungerar inte? Säg till läraren direkt.",
  ],
  leavingRules: [
    "Stäng av datorn.",
    "Ta med dig allt du har tagit med in.",
    "Lämna rummet rent och snyggt.",
    "Släck lamporna.",
    "!Lås dörren och känn efter att den verkligen är låst.",
  ],
};

export function getRoomInfo(): RoomInfo {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'room'").get() as { value: string } | undefined;
  if (!row) return DEFAULT_ROOM_INFO;
  try {
    const p = JSON.parse(row.value);
    // Äldre format hade två fasta fält i stället för en lista med koder.
    const codes: RoomCode[] = Array.isArray(p.codes)
      ? p.codes
      : [
          ...(p.doorCode ? [{ label: "Kod till dörren", value: String(p.doorCode) }] : []),
          ...(p.computerPassword ? [{ label: "Lösenord till datorn", value: String(p.computerPassword) }] : []),
        ];
    return {
      codes,
      duringRules: Array.isArray(p.duringRules) ? p.duringRules : DEFAULT_ROOM_INFO.duringRules,
      leavingRules: Array.isArray(p.leavingRules) ? p.leavingRules : DEFAULT_ROOM_INFO.leavingRules,
    };
  } catch {
    return DEFAULT_ROOM_INFO;
  }
}

export function saveRoomInfo(info: RoomInfo) {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES ('room', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify(info));
}

/** Antal kommande bokningar per dator (från och med idag). */
export function stationUpcomingCounts(today: string): Record<number, number> {
  const rows = getDb()
    .prepare("SELECT station_id AS id, COUNT(*) AS n FROM bookings WHERE date >= ? GROUP BY station_id")
    .all(today) as { id: number; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.id, r.n]));
}
