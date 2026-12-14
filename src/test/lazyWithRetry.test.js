import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { isChunkLoadError, tryReloadForStaleChunk } from '../utils/lazyWithRetry.js';

describe('lazyWithRetry chunk recovery', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  it('detects stale dynamic import errors across browsers', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: /assets/ShowtimesModal-abc.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Network timeout'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('reloads once per cooldown window and avoids reload loops', () => {
    const reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload: reloadMock },
    });

    const err = new Error('Failed to fetch dynamically imported module');

    expect(tryReloadForStaleChunk(err)).toBe(true);
    expect(reloadMock).toHaveBeenCalledTimes(1);

    // Immediate second call within cooldown must NOT loop
    expect(tryReloadForStaleChunk(err)).toBe(false);
    expect(reloadMock).toHaveBeenCalledTimes(1);

    // Non-chunk error must NOT trigger reload
    expect(tryReloadForStaleChunk(new Error('Normal bug'))).toBe(false);
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });
});
