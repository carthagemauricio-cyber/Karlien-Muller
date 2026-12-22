export const MAX_SEEN_SYNC_EVENTS = 500;
export const BASE_RECONNECT_DELAY_MS = 1000;
export const MAX_RECONNECT_DELAY_MS = 30_000;

/**
 * Exponential backoff delay for Firestore listener recovery:
 * attempt 0 -> 1s, 1 -> 2s, 2 -> 4s, 3 -> 8s, 4 -> 16s, 5+ -> 30s.
 */
export function computeReconnectDelayMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.floor(Number.isFinite(attempt) ? attempt : 0));
  return Math.min(BASE_RECONNECT_DELAY_MS * 2 ** safeAttempt, MAX_RECONNECT_DELAY_MS);
}

/**
 * Compares two ISO timestamp strings to detect stale overwrites between admins.
 * Returns false if either timestamp is absent (new records or callers without a baseline version).
 */
export function hasVersionConflict(
  serverUpdatedAt?: string,
  expectedUpdatedAt?: string
): boolean {
  if (!serverUpdatedAt || !expectedUpdatedAt) return false;
  const serverMs = Date.parse(serverUpdatedAt);
  const expectedMs = Date.parse(expectedUpdatedAt);
  if (Number.isFinite(serverMs) && Number.isFinite(expectedMs)) {
    return serverMs !== expectedMs;
  }
  return serverUpdatedAt !== expectedUpdatedAt;
}

/**
 * Records an event key in a bounded Set for idempotent real-time event deduplication.
 * Returns true if the key was newly added, or false if it was already processed.
 */
export function rememberSeenEventKey(
  seen: Set<string>,
  key: string,
  maxSize = MAX_SEEN_SYNC_EVENTS
): boolean {
  const cleanKey = key.trim();
  if (!cleanKey) return false;
  if (seen.has(cleanKey)) return false;

  seen.add(cleanKey);
  if (seen.size > maxSize) {
    const oldest = seen.values().next().value;
    if (oldest !== undefined) {
      seen.delete(oldest);
    }
  }
  return true;
}

/**
 * Creates a typed conflict error recognized by the store and dashboard UI.
 */
export function createSyncConflictError(path: string): Error & { code: string } {
  const err = new Error(`sync/conflict:${path}`) as Error & { code: string };
  err.code = 'sync/conflict';
  return err;
}

export function isSyncConflictError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'sync/conflict') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && message.startsWith('sync/conflict');
}
