import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

/** Hashar en PIN-kod med scrypt och slumpat salt: "salt:hash" (hex). */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

/** Undvik uppenbart svaga koder som 0000, 1234, 9876. */
function isWeak(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  return "01234567890123".includes(pin) || "98765432109876".includes(pin);
}

export function randomPin(length = 4): string {
  for (;;) {
    const pin = randomInt(0, 10 ** length).toString().padStart(length, "0");
    if (!isWeak(pin)) return pin;
  }
}
