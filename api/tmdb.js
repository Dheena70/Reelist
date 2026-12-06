import { validateTmdbPath, sanitizePath, filterTmdbQueryParams } from '../src/utils/tmdbValidation.js';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_TRACKED_IPS = 2000;
const ipHits = new Map();

export function resetRateLimitState() {
  ipHits.clear();
}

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

export function checkRateLimit(ip, now = Date.now()) {
  if (ipHits.size >= MAX_TRACKED_IPS) {
    for (const [k, entry] of ipHits.entries()) {
      if (now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
        ipHits.delete(k);
      }
    }
    if (ipHits.size >= MAX_TRACKED_IPS) {
      ipHits.clear();
    }
  }

  const record = ipHits.get(ip);
  if (!record || now - record.windowStart >= RATE_LIMIT_WINDOW_MS) {
    ipHits.set(ip, { windowStart: now, count: 1 });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1 };
  }

  if (record.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - record.windowStart)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  record.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - record.count };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
  }

  const rawPath = req.query?.path || '';
  if (!validateTmdbPath(rawPath)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).json({ error: 'Invalid or unauthorized path' });
  }

  const queryCheck = filterTmdbQueryParams(req.query || {});
  if (!queryCheck.valid) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).json({ error: queryCheck.error });
  }

  const token = (process.env.TMDB_TOKEN || '').trim();
  if (!token) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'TMDB_TOKEN is not configured on the server' });
  }

  const cleanPath = sanitizePath(rawPath);
  const targetUrl = new URL(`https://api.themoviedb.org/3/${cleanPath}`);

  // Forward only allowlisted query parameters
  Object.entries(queryCheck.params).forEach(([k, v]) => {
    targetUrl.searchParams.set(k, v);
  });

  const headers = { Accept: 'application/json' };
  if (token.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${token}`;
  } else {
    targetUrl.searchParams.set('api_key', token);
  }

  try {
    const upstreamRes = await fetch(targetUrl.toString(), { headers });

    const data = await upstreamRes.json();

    if (upstreamRes.ok) {
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    return res.status(upstreamRes.status).json(data);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Upstream gateway error fetching from TMDB' });
  }
}
