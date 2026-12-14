import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { tmdb, formatReleaseBadge } from '../api/tmdb.js';
import { tmdbCache } from '../utils/tmdbCache.js';

describe('Multi-language Catalog & Theatrical Date Filtering', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-15T10:00:00+05:30'));
    tmdbCache.clear?.();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats YYYY-MM-DD release dates into clean readable day-month-year badges', () => {
    expect(formatReleaseBadge('2026-12-11')).toBe('11 Dec 2026');
    expect(formatReleaseBadge('2027-01-14')).toBe('14 Jan 2027');
    expect(formatReleaseBadge('invalid')).toBeNull();
  });

  it('catalogInTheaters excludes unreleased future films and interleaves multiple languages', async () => {
    globalThis.fetch.mockImplementation(async (url) => {
      const s = String(url);
      if (s.includes('with_original_language=ta')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 101, title: 'Tamil In Theater', original_language: 'ta', release_date: '2026-12-11', poster_path: '/ta.jpg' },
              { id: 102, title: 'Future Unreleased Tamil', original_language: 'ta', release_date: '2026-12-25', poster_path: '/future.jpg' },
            ],
          }),
        };
      }
      if (s.includes('with_original_language=hi')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 201, title: 'Hindi In Theater', original_language: 'hi', release_date: '2026-12-05', poster_path: '/hi.jpg' },
            ],
          }),
        };
      }
      if (s.includes('with_original_language=en')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 301, title: 'English In Theater', original_language: 'en', release_date: '2026-12-01', poster_path: '/en.jpg' },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogInTheaters('all');
    const ids = res.results.map((m) => m.id);
    expect(ids).toEqual([101, 201, 301]);
    expect(ids).not.toContain(102); // Unreleased future movie must never appear in In Theatres
    expect(res.results[0].release_label).toBe('11 Dec 2026');
  });

  it('catalogUpcoming excludes already released films and includes only future releases', async () => {
    globalThis.fetch.mockImplementation(async (url) => {
      const s = String(url);
      if (s.includes('with_original_language=ta')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 401, title: 'Already Out Film', original_language: 'ta', release_date: '2026-12-10', poster_path: '/out.jpg' },
              { id: 402, title: 'Pongal Upcoming Film', original_language: 'ta', release_date: '2027-01-14', poster_path: '/pongal.jpg' },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogUpcoming('all');
    expect(res.results.map((m) => m.id)).toEqual([402]);
    expect(res.results[0].release_label).toBe('14 Jan 2027');
  });

  it('catalogTrending covers a 4-month window and blends South Indian, Hindi, and English films', async () => {
    const capturedUrls = [];
    globalThis.fetch.mockImplementation(async (url) => {
      const s = String(url);
      capturedUrls.push(decodeURIComponent(s));
      if (s.includes('with_original_language=ta')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ id: 501, title: 'Tamil Hit', original_language: 'ta', release_date: '2026-10-10', poster_path: '/ta.jpg' }],
          }),
        };
      }
      if (s.includes('with_original_language=hi')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ id: 502, title: 'Hindi Hit', original_language: 'hi', release_date: '2026-11-01', poster_path: '/hi.jpg' }],
          }),
        };
      }
      if (s.includes('with_original_language=en')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ id: 503, title: 'English Hit', original_language: 'en', release_date: '2026-11-20', poster_path: '/en.jpg' }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogTrending({ lang: 'all', mediaType: 'movie' });
    expect(res.results.map((m) => m.original_language)).toEqual(['ta', 'hi', 'en']);
    // 120 days before 2026-12-15 is 2026-08-17
    expect(capturedUrls.some((u) => u.includes('primary_release_date.gte=2026-08-17'))).toBe(true);
  });
});
