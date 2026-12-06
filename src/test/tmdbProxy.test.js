import { describe, it, expect, beforeEach, vi } from 'vitest';
import handler, { checkRateLimit, getClientIp, resetRateLimitState } from '../../api/tmdb.js';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    body: null,
    headers,
    setHeader: vi.fn((k, v) => {
      headers[k] = v;
    }),
    status: vi.fn((code) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn((payload) => {
      res.body = payload;
      return res;
    }),
  };
  return res;
}

describe('TMDB Serverless Proxy & Rate Limiter', () => {
  beforeEach(() => {
    resetRateLimitState();
    vi.restoreAllMocks();
  });

  it('extracts client IP from x-forwarded-for or falls back cleanly', () => {
    expect(getClientIp({ headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } })).toBe('203.0.113.9');
    expect(getClientIp({ headers: { 'x-real-ip': '198.51.100.7' } })).toBe('198.51.100.7');
    expect(getClientIp({ socket: { remoteAddress: '127.0.0.1' } })).toBe('127.0.0.1');
  });

  it('enforces per-IP sliding window rate limit and resets after window expires', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 60; i++) {
      const check = checkRateLimit('203.0.113.10', t0 + i * 10);
      expect(check.allowed).toBe(true);
    }

    const blocked = checkRateLimit('203.0.113.10', t0 + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    // Separate IP is unaffected
    expect(checkRateLimit('203.0.113.11', t0 + 1000).allowed).toBe(true);

    // After 60 seconds, window resets
    expect(checkRateLimit('203.0.113.10', t0 + 60_001).allowed).toBe(true);
  });

  it('returns 405 on non-GET requests and 429 when rate limit is exceeded', async () => {
    const res405 = createMockRes();
    await handler({ method: 'POST', headers: {} }, res405);
    expect(res405.statusCode).toBe(405);
    expect(res405.headers['Cache-Control']).toBe('no-store');

    for (let i = 0; i < 60; i++) {
      checkRateLimit('192.0.2.50');
    }
    const res429 = createMockRes();
    await handler(
      { method: 'GET', headers: { 'x-forwarded-for': '192.0.2.50' }, query: { path: '/trending/movie/week' } },
      res429
    );
    expect(res429.statusCode).toBe(429);
    expect(res429.headers['Retry-After']).toBeDefined();
    expect(res429.headers['Cache-Control']).toBe('no-store');
  });

  it('blocks unauthorized paths with 400 before checking token', async () => {
    const res400 = createMockRes();
    await handler(
      { method: 'GET', headers: { 'x-forwarded-for': '192.0.2.51' }, query: { path: '/account/123' } },
      res400
    );
    expect(res400.statusCode).toBe(400);
    expect(res400.body.error).toContain('Invalid');
  });
});
