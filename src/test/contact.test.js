import { describe, it, expect, beforeEach, vi } from 'vitest';

const { mockFrom, mockGetSession } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockGetSession: vi.fn(),
}));

const mockSupabaseClient = {
  from: (...args) => mockFrom(...args),
  auth: {
    getSession: (...args) => mockGetSession(...args),
  },
};

const { mockGetSupabase } = vi.hoisted(() => ({
  mockGetSupabase: vi.fn(),
}));

vi.mock('../lib/supabase.js', () => ({
  isSupabaseConfigured: true,
  getSupabase: (...args) => mockGetSupabase(...args),
  hasPersistedSession: vi.fn(() => false),
}));

import {
  sanitizeContactName,
  sanitizeContactEmail,
  sanitizeContactTopic,
  sanitizeContactMessage,
  submitContactMessage,
} from '../api/contact.js';

describe('Contact Inquiries Data Layer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSupabase.mockResolvedValue(mockSupabaseClient);
    mockGetSession.mockResolvedValue({
      data: { session: null },
    });
  });

  describe('Sanitization', () => {
    it('trims and bounds contact fields', () => {
      expect(sanitizeContactName('  Dheena  ')).toBe('Dheena');
      expect(sanitizeContactName('A'.repeat(150)).length).toBe(100);
      expect(sanitizeContactEmail('  test@example.com  ')).toBe('test@example.com');
      expect(sanitizeContactTopic('Movie Request')).toBe('Movie Request');
      expect(sanitizeContactTopic('Invalid Topic')).toBe('Other');
      expect(sanitizeContactMessage('  Hello world!  ')).toBe('Hello world!');
      expect(sanitizeContactMessage('B'.repeat(6000)).length).toBe(5000);
    });
  });

  describe('submitContactMessage', () => {
    it('validates name, email, and message length before contacting Supabase', async () => {
      const r1 = await submitContactMessage({
        name: '',
        email: 'user@example.com',
        topic: 'Feedback',
        message: 'Long enough message here',
      });
      expect(r1.success).toBe(false);
      expect(r1.error).toContain('name');

      const r2 = await submitContactMessage({
        name: 'Dheena',
        email: 'not-an-email',
        topic: 'Feedback',
        message: 'Long enough message here',
      });
      expect(r2.success).toBe(false);
      expect(r2.error).toContain('email');

      const r3 = await submitContactMessage({
        name: 'Dheena',
        email: 'user@example.com',
        topic: 'Feedback',
        message: 'Too short',
      });
      expect(r3.success).toBe(false);
      expect(r3.error).toContain('10 characters');
      expect(mockGetSupabase).not.toHaveBeenCalled();
    });

    it('submits guest inquiry with user_id: null and no select() call', async () => {
      const insertMock = vi.fn().mockResolvedValue({ error: null });
      mockFrom.mockReturnValue({ insert: insertMock });

      const res = await submitContactMessage({
        name: '  Guest User ',
        email: ' guest@example.com ',
        topic: 'Movie Request',
        message: 'Please add more classic Tamil films to the spotlight.',
      });

      expect(mockFrom).toHaveBeenCalledWith('contact_messages');
      expect(insertMock).toHaveBeenCalledWith({
        user_id: null,
        name: 'Guest User',
        email: 'guest@example.com',
        topic: 'Movie Request',
        message: 'Please add more classic Tamil films to the spotlight.',
      });
      expect(res.success).toBe(true);
      expect(res.error).toBeNull();
      expect(res.data.name).toBe('Guest User');
      expect(res.data.referenceCode).toMatch(/^RL-[A-Z0-9]{6}$/);
      expect(res.data.storedInDb).toBe(true);
    });

    it('attaches user_id when signed-in user submits inquiry', async () => {
      mockGetSession.mockResolvedValue({
        data: { session: { user: { id: 'signed-in-user-42' } } },
      });
      const insertMock = vi.fn().mockResolvedValue({ error: null });
      mockFrom.mockReturnValue({ insert: insertMock });

      const res = await submitContactMessage({
        name: 'Signed User',
        email: 'signed@example.com',
        topic: 'Partnership',
        message: 'Interested in collaborating on Chennai screenings.',
      });

      expect(insertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'signed-in-user-42',
          topic: 'Partnership',
        })
      );
      expect(res.success).toBe(true);
    });

    it('returns friendly error if Supabase client is unavailable or insert fails', async () => {
      mockGetSupabase.mockResolvedValueOnce(null);
      const r1 = await submitContactMessage({
        name: 'User',
        email: 'user@example.com',
        topic: 'Other',
        message: 'Testing when Supabase env vars are missing.',
      });
      expect(r1.success).toBe(false);
      expect(r1.error).toContain('unavailable');

      const insertMock = vi.fn().mockResolvedValue({ error: { message: 'RLS violation' } });
      mockFrom.mockReturnValue({ insert: insertMock });
      const r2 = await submitContactMessage({
        name: 'User',
        email: 'user@example.com',
        topic: 'Other',
        message: 'Testing when database insert returns an error.',
      });
      expect(r2.success).toBe(false);
      expect(r2.error).toContain('Could not send your message');

      const insertRateErr = vi.fn().mockResolvedValue({ error: { message: 'Contact inquiry rate limit reached' } });
      mockFrom.mockReturnValue({ insert: insertRateErr });
      const r3 = await submitContactMessage({
        name: 'User',
        email: 'user@example.com',
        topic: 'Other',
        message: 'Testing rate limit error mapping.',
      });
      expect(r3.success).toBe(false);
      expect(r3.error).toContain('Too many messages sent');
    });

    it('forwards submission notification to /api/contact and reports emailDelivered status', async () => {
      const insertMock = vi.fn().mockResolvedValue({ error: null });
      mockFrom.mockReturnValue({ insert: insertMock });
      const origFetch = globalThis.fetch;
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ delivered: true, id: 'resend-msg-1' }),
      });
      globalThis.fetch = fetchMock;

      try {
        const res = await submitContactMessage({
          name: 'Arun',
          email: 'arun@example.com',
          topic: 'Feedback',
          message: 'Please improve mobile spacing in the events section.',
        });

        expect(res.success).toBe(true);
        expect(res.data.storedInDb).toBe(true);
        expect(res.data.emailDelivered).toBe(true);
        expect(res.data.referenceCode).toMatch(/^RL-[A-Z0-9]{6}$/);
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/contact',
          expect.objectContaining({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          })
        );
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    it('succeeds via /api/contact email forwarding when Supabase is unavailable, without bypassing DB rate limits', async () => {
      mockGetSupabase.mockResolvedValueOnce(null);
      const origFetch = globalThis.fetch;
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ delivered: true, id: 'resend-fallback-1' }),
      });
      globalThis.fetch = fetchMock;

      try {
        const okRes = await submitContactMessage({
          name: 'Priya',
          email: 'priya@example.com',
          topic: 'Other',
          message: 'Reporting an issue when database client is offline.',
        });
        expect(okRes.success).toBe(true);
        expect(okRes.data.storedInDb).toBe(false);
        expect(okRes.data.emailDelivered).toBe(true);

        fetchMock.mockClear();
        const insertRateErr = vi.fn().mockResolvedValue({ error: { message: 'Contact inquiry rate limit reached' } });
        mockFrom.mockReturnValue({ insert: insertRateErr });
        const rateRes = await submitContactMessage({
          name: 'Priya',
          email: 'priya@example.com',
          topic: 'Other',
          message: 'Testing rate limit stops /api/contact call.',
        });
        expect(rateRes.success).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
      } finally {
        globalThis.fetch = origFetch;
      }
    });
  });
});
