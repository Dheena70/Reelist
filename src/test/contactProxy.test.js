import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import handler, { checkRateLimit, escapeHtml, resetRateLimitState } from '../../api/contact.js';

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

describe('Contact Notification Serverless Endpoint (/api/contact)', () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitState();
    vi.restoreAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.CONTACT_TO_EMAIL;
    delete process.env.CONTACT_FROM_EMAIL;
  });

  afterEach(() => {
    process.env = { ...origEnv };
    globalThis.fetch = origFetch;
  });

  it('returns 405 for non-POST requests and 429 when rate limited', async () => {
    const res405 = createMockRes();
    await handler({ method: 'GET', headers: {} }, res405);
    expect(res405.statusCode).toBe(405);
    expect(res405.headers.Allow).toBe('POST');

    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit('203.0.113.88').allowed).toBe(true);
    }
    const res429 = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.88' },
        body: { name: 'Tester', email: 't@example.com', topic: 'Feedback', message: 'Valid feedback test message.' },
      },
      res429
    );
    expect(res429.statusCode).toBe(429);
    expect(res429.headers['Retry-After']).toBeDefined();
  });

  it('rejects invalid payloads with 400', async () => {
    const resBadJson = createMockRes();
    await handler({ method: 'POST', headers: {}, body: '{bad-json' }, resBadJson);
    expect(resBadJson.statusCode).toBe(400);

    const resBadEmail = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {},
        body: { name: 'Tester', email: 'invalid-email', topic: 'Feedback', message: 'Hello world feedback' },
      },
      resBadEmail
    );
    expect(resBadEmail.statusCode).toBe(400);
  });

  it('returns delivered:false cleanly when RESEND_API_KEY is not configured', async () => {
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {},
        body: {
          name: 'Viewer',
          email: 'viewer@example.com',
          topic: 'Feedback',
          message: 'Enjoying the Explore Entertainment update!',
          referenceCode: 'RL-123456',
        },
      },
      res
    );
    expect(res.statusCode).toBe(200);
    expect(res.body.delivered).toBe(false);
  });

  it('forwards escaped email to alonethilsh@gmail.com via Resend when RESEND_API_KEY is set', async () => {
    process.env.RESEND_API_KEY = 're_test_key_123';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'email_999' }),
    });
    globalThis.fetch = fetchMock;

    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.42' },
        body: {
          name: 'Karthik <script>',
          email: 'karthik@example.com',
          topic: 'Showtimes',
          message: 'Seat map looks great in 3D <test>.',
          referenceCode: 'RL-777888',
        },
      },
      res
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ delivered: true, id: 'email_999' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_test_key_123');
    const sent = JSON.parse(init.body);
    expect(sent.to).toEqual(['alonethilsh@gmail.com']);
    expect(sent.reply_to).toBe('karthik@example.com');
    expect(sent.subject).toContain('[Reelist Showtimes]');
    expect(sent.subject).toContain('(RL-777888)');
    expect(sent.html).not.toContain('<script>');
    expect(sent.html).toContain('&lt;script&gt;');
  });

  it('escapes HTML entities safely and returns 502 on upstream failure', async () => {
    expect(escapeHtml(`<b class="x">'hi' & "yo"</b>`)).toBe(
      '&lt;b class=&quot;x&quot;&gt;&#39;hi&#39; &amp; &quot;yo&quot;&lt;/b&gt;'
    );

    process.env.RESEND_API_KEY = 're_test_key_123';
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });

    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.99' },
        body: {
          name: 'Viewer',
          email: 'viewer@example.com',
          topic: 'Feedback',
          message: 'Checking upstream error handling properly.',
        },
      },
      res
    );
    expect(res.statusCode).toBe(502);
    expect(res.body.delivered).toBe(false);
  });
});
