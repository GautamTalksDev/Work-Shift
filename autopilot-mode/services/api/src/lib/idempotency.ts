/**
 * In-memory idempotency cache for approve/reject.
 * Key: Idempotency-Key header; Value: { statusCode, body }; TTL 24h.
 * Duplicate requests with same key return cached response without re-executing.
 */

const TTL_MS = 24 * 60 * 60 * 1000;

type Entry = { statusCode: number; body: unknown; expiresAt: number };

const cache = new Map<string, Entry>();

function prune(): void {
  const now = Date.now();
  for (const [k, v] of cache.entries()) {
    if (v.expiresAt <= now) cache.delete(k);
  }
}

export function getIdempotentResponse(key: string): { statusCode: number; body: unknown } | null {
  prune();
  const entry = cache.get(key);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return { statusCode: entry.statusCode, body: entry.body };
}

export function setIdempotentResponse(key: string, statusCode: number, body: unknown): void {
  cache.set(key, {
    statusCode,
    body,
    expiresAt: Date.now() + TTL_MS,
  });
}
