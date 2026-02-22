/**
 * AES-256-GCM encrypt/decrypt for Slack tokens.
 * Key must be 32 bytes (e.g. 64 hex chars). Stored format: base64(iv(12) + authTag(16) + ciphertext).
 */

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const AUTH_TAG_LEN = 16;

function getKey(encryptionKey: string): Buffer {
  const buf = Buffer.from(encryptionKey, "hex");
  if (buf.length !== 32) {
    throw new Error("ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return buf;
}

export function encrypt(plaintext: string, encryptionKey: string): string {
  const key = getKey(encryptionKey);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, enc]).toString("base64");
}

export function decrypt(encrypted: string, encryptionKey: string): string {
  const key = getKey(encryptionKey);
  const raw = Buffer.from(encrypted, "base64");
  if (raw.length < IV_LEN + AUTH_TAG_LEN) {
    throw new Error("Invalid encrypted payload");
  }
  const iv = raw.subarray(0, IV_LEN);
  const authTag = raw.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN);
  const ciphertext = raw.subarray(IV_LEN + AUTH_TAG_LEN);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(ciphertext).toString("utf8") + decipher.final("utf8");
}
