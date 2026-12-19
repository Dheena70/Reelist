export function getClientIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req?.socket?.remoteAddress || 'unknown';
}

/**
 * Creates a bounded in-memory sliding-window rate limiter per client IP.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 60, maxTrackedIps = 2000 } = {}) {
  const ipHits = new Map();

  function resetRateLimitState() {
    ipHits.clear();
  }

  function checkRateLimit(ip, now = Date.now()) {
    if (ipHits.size >= maxTrackedIps) {
      for (const [k, entry] of ipHits.entries()) {
        if (now - entry.windowStart >= windowMs) {
          ipHits.delete(k);
        }
      }
      if (ipHits.size >= maxTrackedIps) {
        ipHits.clear();
      }
    }

    const record = ipHits.get(ip);
    if (!record || now - record.windowStart >= windowMs) {
      ipHits.set(ip, { windowStart: now, count: 1 });
      return { allowed: true, remaining: maxRequests - 1 };
    }

    if (record.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - record.windowStart)) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    record.count += 1;
    return { allowed: true, remaining: maxRequests - record.count };
  }

  return { checkRateLimit, resetRateLimitState };
}
