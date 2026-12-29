import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function reservationCode() {
  const bytes = randomBytes(6);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return `MC-${out}`;
}

export function randomSuffix(len = 4) {
  return randomBytes(len).toString("hex").slice(0, len);
}
