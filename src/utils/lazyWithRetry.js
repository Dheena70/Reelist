import { lazy } from 'react';

const RELOAD_KEY = 'reelist_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

/**
 * Returns true if an error was caused by a failed dynamic JS module/chunk fetch
 * (typically when a newer deployment replaces older hashed assets on the server).
 */
export function isChunkLoadError(err) {
  if (!err) return false;
  const msg = String(err.message || err).toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('loading chunk') ||
    err.name === 'ChunkLoadError'
  );
}

/**
 * Reloads the page once within a cooldown window so an already-open tab picks up
 * newly deployed asset manifests instead of getting stuck on stale chunk hashes.
 */
export function tryReloadForStaleChunk(err) {
  if (!isChunkLoadError(err)) return false;
  if (typeof window === 'undefined' || typeof window.location?.reload !== 'function') {
    return false;
  }

  try {
    const last = Number(window.sessionStorage?.getItem(RELOAD_KEY) || 0);
    const now = Date.now();
    if (last && now - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage?.setItem(RELOAD_KEY, String(now));
  } catch {
    // Ignore storage restriction errors; proceed with reload attempt
  }

  try {
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

/**
 * Wraps React.lazy with automatic single-shot page reload recovery for stale chunks.
 */
export function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((err) => {
      if (tryReloadForStaleChunk(err)) {
        return new Promise(() => {});
      }
      throw err;
    })
  );
}
