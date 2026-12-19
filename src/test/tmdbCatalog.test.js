import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { tmdb, formatReleaseBadge, FRANCHISE_COLLECTIONS } from '../api/tmdb.js';
import { resolveReleaseInfo } from '../utils/releaseDates.js';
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
              { id: 101, title: 'Tamil In Theater', original_language: 'ta', release_date: '2026-12-11', vote_count: 12, poster_path: '/ta.jpg' },
              { id: 102, title: 'Future Unreleased Tamil', original_language: 'ta', release_date: '2026-12-25', vote_count: 0, poster_path: '/future.jpg' },
              { id: 103, title: 'Zero Vote Unverified', original_language: 'ta', release_date: '2026-12-11', vote_count: 0, poster_path: '/unverified.jpg' },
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
              { id: 201, title: 'Hindi In Theater', original_language: 'hi', release_date: '2026-12-05', vote_count: 25, poster_path: '/hi.jpg' },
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
              { id: 301, title: 'English In Theater', original_language: 'en', release_date: '2026-12-01', vote_count: 120, poster_path: '/en.jpg' },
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
    expect(ids).not.toContain(103); // Zero-vote unverified titles excluded from All In Theatres
    expect(res.results[0].release_label).toBe('11 Dec 2026');
  });

  it('resolves India theatrical release date over global premiere date (Avengers: Doomsday case)', () => {
    const avengersDetails = {
      id: 1003596,
      title: 'Avengers: Doomsday',
      original_language: 'en',
      release_date: '2026-12-15',
      release_dates: {
        results: [
          {
            iso_3166_1: 'IN',
            release_dates: [{ type: 3, release_date: '2026-12-17T00:00:00.000Z', certification: 'U/A 13+' }],
          },
          {
            iso_3166_1: 'US',
            release_dates: [
              { type: 1, release_date: '2026-12-14T00:00:00.000Z', note: 'Los Angeles Premiere' },
              { type: 3, release_date: '2026-12-18T00:00:00.000Z', certification: 'PG-13' },
            ],
          },
        ],
      },
    };

    const resolved = resolveReleaseInfo(avengersDetails);
    expect(resolved.date).toBe('2026-12-17');
    expect(resolved.regionLabel).toBe('India');
    expect(resolved.fullDisplay).toBe('17 December 2026 (India)');

    // When India date isn't present, US theatrical (type 3) must beat LA Premiere (type 1)
    const usOnly = resolveReleaseInfo({
      ...avengersDetails,
      release_dates: { results: [avengersDetails.release_dates.results[1]] },
    });
    expect(usOnly.date).toBe('2026-12-18');
    expect(usOnly.fullDisplay).toBe('18 December 2026 (United States)');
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

  it('catalogTrending prioritizes live trending movies and strictly excludes old or unreleased titles', async () => {
    const capturedUrls = [];
    globalThis.fetch.mockImplementation(async (url) => {
      const s = decodeURIComponent(String(url));
      capturedUrls.push(s);
      if (s.includes('trending/movie/day')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 500, title: 'Live Trending Hit', original_language: 'en', release_date: '2026-12-01', vote_count: 180, vote_average: 7.9, poster_path: '/live.jpg' },
              { id: 504, title: 'Old Classic Rewatch', original_language: 'en', release_date: '2014-11-07', vote_count: 25000, vote_average: 8.7, poster_path: '/old.jpg' },
              { id: 505, title: 'Future Unreleased Hype', original_language: 'en', release_date: '2027-03-19', vote_count: 50, vote_average: 7.1, poster_path: '/future.jpg' },
              { id: 506, title: 'Unrated Zero Vote Placeholder', original_language: 'en', release_date: '2026-12-12', vote_count: 0, vote_average: 0, poster_path: '/nr.jpg' },
            ],
          }),
        };
      }
      if (s.includes('with_original_language=ta')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 501, title: 'Tamil Hit', original_language: 'ta', release_date: '2026-11-20', vote_count: 42, vote_average: 7.5, poster_path: '/ta.jpg' },
              { id: 507, title: 'Unreleased Tamil Zero Vote', original_language: 'ta', release_date: '2026-12-10', vote_count: 0, vote_average: 0, poster_path: '/ta-nr.jpg' },
            ],
          }),
        };
      }
      if (s.includes('with_original_language=hi')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ id: 502, title: 'Hindi Hit', original_language: 'hi', release_date: '2026-11-25', vote_count: 65, vote_average: 7.2, poster_path: '/hi.jpg' }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogTrending({ lang: 'all', mediaType: 'movie' });
    const ids = res.results.map((m) => m.id);
    expect(ids).toEqual([500, 501, 502]);
    expect(ids).not.toContain(504); // Old classic excluded from current Trending
    expect(ids).not.toContain(505); // Unreleased future title excluded from Trending
    expect(ids).not.toContain(506); // Zero-vote NR placeholder excluded
    expect(ids).not.toContain(507); // Zero-vote regional placeholder excluded
    // 90 days before 2026-12-15 is 2026-09-16
    expect(capturedUrls.some((u) => u.includes('primary_release_date.gte=2026-09-16'))).toBe(true);
  });

  it('catalogTrending excludes old shows and unreleased NR placeholders for TV series', async () => {
    globalThis.fetch.mockImplementation(async (url) => {
      const s = decodeURIComponent(String(url));
      if (s.includes('trending/tv/week')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 601, name: '2026 Trending Series', original_language: 'en', first_air_date: '2026-11-10', vote_count: 90, vote_average: 8.1, poster_path: '/tv1.jpg' },
              { id: 602, name: 'Old 2016 Series', original_language: 'ko', first_air_date: '2016-01-22', vote_count: 450, vote_average: 8.6, poster_path: '/tv-old.jpg' },
              { id: 603, name: 'Unreleased Future Series', original_language: 'en', first_air_date: '2026-11-01', vote_count: 0, vote_average: 0, poster_path: '/tv-nr.jpg' },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogTrending({ lang: 'all', mediaType: 'tv' });
    expect(res.results.map((t) => t.id)).toEqual([601]);
  });

  it('catalogTrending excludes premiere-only movies overridden to a future India release date and world premiere specials', async () => {
    vi.setSystemTime(new Date('2026-12-16T10:00:00+05:30'));
    globalThis.fetch.mockImplementation(async (url) => {
      const s = decodeURIComponent(String(url));
      if (s.includes('trending/movie/day')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              {
                id: 1003596,
                title: 'Avengers: Doomsday',
                original_language: 'en',
                release_date: '2026-12-15',
                vote_count: 140,
                vote_average: 8.0,
                poster_path: '/doomsday.jpg',
              },
              {
                id: 1170608,
                title: 'Dune: Part Three',
                original_language: 'en',
                release_date: '2026-12-15',
                vote_count: 124,
                vote_average: 6.8,
                poster_path: '/dune3.jpg',
              },
              {
                id: 1870711,
                title: 'Avengers: Doomsday World Premiere',
                original_language: 'en',
                release_date: '2026-12-14',
                vote_count: 6,
                vote_average: 7.5,
                poster_path: '/premiere.jpg',
              },
              {
                id: 999111,
                title: 'Low Vote English Special',
                original_language: 'en',
                release_date: '2026-12-14',
                vote_count: 2,
                vote_average: 8.0,
                poster_path: '/lowvote.jpg',
              },
              {
                id: 509,
                title: 'Already Released Hit',
                original_language: 'ta',
                release_date: '2026-12-10',
                vote_count: 2,
                vote_average: 7.8,
                poster_path: '/released.jpg',
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.catalogTrending({ lang: 'all', mediaType: 'movie' });
    const ids = res.results.map((m) => m.id);
    expect(ids).toEqual([509]);
    expect(ids).not.toContain(1003596);
    expect(ids).not.toContain(1170608);
    expect(ids).not.toContain(1870711);
    expect(ids).not.toContain(999111);
  });

  it('search merges /search/movie IN results and resolves regional artists cleanly', async () => {
    globalThis.fetch.mockImplementation(async (url) => {
      const s = decodeURIComponent(String(url));
      if (s.includes('search/person')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 12345, name: 'Sivakarthikeyan', popularity: 8.5, known_for_department: 'Acting', known_for: [] },
            ],
          }),
        };
      }
      if (s.includes('person/12345')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 12345,
            name: 'Sivakarthikeyan',
            combined_credits: {
              cast: [{ id: 888, title: 'Amaran', original_language: 'ta', release_date: '2024-10-31', popularity: 25 }],
              crew: [{ id: 889, title: 'Doctor (Producer)', original_language: 'ta', release_date: '2021-10-09', job: 'Producer', popularity: 12 }],
            },
          }),
        };
      }
      if (s.includes('search/movie')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 888, title: 'Amaran', original_language: 'ta', release_date: '2024-10-31', poster_path: '/amaran.jpg', popularity: 25 },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    });

    const res = await tmdb.search('Sivakarthikeyan');
    expect(res.artist?.name).toBe('Sivakarthikeyan');
    expect(res.artist?.filmography.map((f) => f.id)).toEqual([888, 889]);
    expect(res.results.map((m) => m.id)).toContain(888);
  });

  it('maintains unique, verified TMDB IDs across FRANCHISE_COLLECTIONS (C-01)', () => {
    expect(FRANCHISE_COLLECTIONS.pushpa.parts[0].id).toBe(690957);
    expect(FRANCHISE_COLLECTIONS.stree.parts[0].id).toBe(533991);
    expect(FRANCHISE_COLLECTIONS.devara.parts[1].id).toBe(1187293);
    expect(FRANCHISE_COLLECTIONS.kalki.parts[1].id).toBe(1310969);
    expect(FRANCHISE_COLLECTIONS.deadpool.parts.map((p) => p.id)).toEqual([293660, 383498, 533535]);
    expect(FRANCHISE_COLLECTIONS.dune.parts.map((p) => p.id)).toEqual([438631, 693134, 1170608]);

    const allIds = Object.values(FRANCHISE_COLLECTIONS).flatMap((c) => c.parts.map((p) => p.id));
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
