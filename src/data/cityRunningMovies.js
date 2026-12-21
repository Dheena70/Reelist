import { tmdb } from '../api/tmdb.js';

/**
 * Verified TMDB movie records for city theatrical slates.
 * Ensures local towns (like Kallakurichi and Karaikal) display exact running films
 * rather than unrelated national/global catalog titles.
 */
export const VERIFIED_TMDB_MOVIES = {
  1003596: {
    id: 1003596,
    media_type: 'movie',
    title: 'Avengers: Doomsday',
    original_language: 'en',
    dubbed_languages: ['en', 'ta', 'hi', 'te'],
    genre_ids: [28, 12, 878],
    release_date: '2026-12-17',
    full_release_date: '17 December 2026 (India)',
    poster_path: '/jzPwsojjFStf5lR5Nm07w2hH56G.jpg',
    backdrop_path: '/tXNt66khUBZcusc22INKCeGRr4l.jpg',
    vote_average: 6.6,
    popularity: 95,
  },
  1675315: {
    id: 1675315,
    media_type: 'movie',
    title: 'Love Bite',
    original_language: 'ta',
    dubbed_languages: ['ta'],
    genre_ids: [35, 10749],
    release_date: '2026-12-18',
    poster_path: '/66bVBd2XqsrYyuwdFnpIVDKMaT5.jpg',
    vote_average: 9.2,
    popularity: 3.42,
  },
  1404362: {
    id: 1404362,
    media_type: 'movie',
    title: 'Mr. Bhaarath',
    original_language: 'ta',
    dubbed_languages: ['ta', 'te'],
    genre_ids: [28, 35],
    release_date: '2026-12-11',
    poster_path: '/dtCv7ukIeiein6GKpIVjSzn6qA5.jpg',
    vote_average: 9.1,
    popularity: 2.17,
  },
  1648189: {
    id: 1648189,
    media_type: 'movie',
    title: 'Arivu',
    original_language: 'ta',
    dubbed_languages: ['ta', 'te'],
    genre_ids: [18],
    release_date: '2026-12-11',
    poster_path: '/uTwLkB4tzKOn9PqBwxEdbYAK4MH.jpg',
    vote_average: 9.3,
    popularity: 1.99,
  },
  1170608: {
    id: 1170608,
    media_type: 'movie',
    title: 'Dune: Part Three',
    original_language: 'en',
    dubbed_languages: ['en', 'hi'],
    genre_ids: [878, 12],
    release_date: '2026-12-18',
    full_release_date: '18 December 2026 (India)',
    poster_path: '/d43fvHQsIMa4kpyhKXw0haEJIvI.jpg',
    vote_average: 8.7,
    popularity: 60,
  },
  1503283: {
    id: 1503283,
    media_type: 'movie',
    title: 'Makkal Kaavalan',
    original_language: 'ta',
    dubbed_languages: ['ta'],
    genre_ids: [28, 18],
    release_date: '2026-12-04',
    poster_path: '/vlMckLoefoqzdeI6YqhcYyYS6Wz.jpg',
    vote_average: 9.2,
    popularity: 4.91,
  },
  656908: {
    id: 656908,
    media_type: 'movie',
    title: 'Ramayana: Rise of a Legend',
    original_language: 'hi',
    dubbed_languages: ['hi', 'ta', 'te', 'kn'],
    genre_ids: [12, 18, 14],
    release_date: '2026-11-05',
    poster_path: '/vBQ7wks68OhJKlb3RnXSl2yXBXK.jpg',
    vote_average: 9.1,
    popularity: 45,
  },
  1489396: {
    id: 1489396,
    media_type: 'movie',
    title: 'Eetha',
    original_language: 'hi',
    dubbed_languages: ['hi'],
    genre_ids: [18],
    release_date: '2026-12-04',
    poster_path: '/fWyiD2s9bxwbpEv18FRDNNwStp4.jpg',
    vote_average: 6.0,
    popularity: 40,
  },
  1213227: {
    id: 1213227,
    media_type: 'movie',
    title: 'Train',
    original_language: 'ta',
    dubbed_languages: ['ta'],
    genre_ids: [28, 53, 9648],
    release_date: '2026-12-04',
    poster_path: '/kdR0jx7i8AmRn3UijWLb9j7osi2.jpg',
    vote_average: 8.0,
    popularity: 38,
  },
  1381071: {
    id: 1381071,
    media_type: 'movie',
    title: 'Godzilla Minus Zero',
    original_language: 'ja',
    dubbed_languages: ['ja'],
    genre_ids: [878, 27, 28],
    release_date: '2026-11-03',
    poster_path: '/hSmIJluOJmTWvJs4d7kHRxjc8s8.jpg',
    vote_average: 7.6,
    popularity: 55,
  },
  1765072: {
    id: 1765072,
    media_type: 'movie',
    title: 'You Can See Everything',
    original_language: 'en',
    dubbed_languages: ['en'],
    genre_ids: [99],
    release_date: '2026-10-16',
    poster_path: '/mVh3qkw2NUFxWWyF0G1hg2Wh0K5.jpg',
    vote_average: 8.3,
    popularity: 28,
  },
  1209723: {
    id: 1209723,
    media_type: 'movie',
    title: 'Yeh Prem Mol Liya',
    original_language: 'hi',
    dubbed_languages: ['hi'],
    genre_ids: [10749, 10751, 18],
    release_date: '2026-11-27',
    poster_path: '/f2XKJttm518cZMeUmOlC3cCZf0E.jpg',
    vote_average: 6.2,
    popularity: 30,
  },
  1827631: {
    id: 1827631,
    media_type: 'movie',
    title: 'Navoria',
    original_language: 'ta',
    dubbed_languages: ['ta'],
    genre_ids: [12, 35, 14],
    release_date: '2026-12-18',
    full_release_date: '18 December 2026 (India)',
    poster_path: '/zaVVxC1i3chs8ZX0GN38Bhdy91o.jpg',
    vote_average: 7.4,
    popularity: 26,
  },
  1145110: {
    id: 1145110,
    media_type: 'movie',
    title: 'King',
    original_language: 'hi',
    dubbed_languages: ['hi', 'ta', 'te'],
    genre_ids: [28, 53],
    release_date: '2026-12-18',
    full_release_date: '18 December 2026 (India)',
    poster_path: '/mCeqj456ZX9ylpdgOfUAdffF8xM.jpg',
    vote_average: 8.2,
    popularity: 68,
  },
  1504729: {
    id: 1504729,
    media_type: 'movie',
    title: 'Athimanoharam',
    original_language: 'ml',
    dubbed_languages: ['ml'],
    genre_ids: [80, 18, 53, 28],
    release_date: '2026-12-18',
    full_release_date: '18 December 2026 (India)',
    poster_path: '/7pu7DK7X1RxwimDee5dNPB2TMrV.jpg',
    vote_average: 8.1,
    popularity: 34,
  },
  894079: {
    id: 894079,
    media_type: 'movie',
    title: 'Kannamoochi',
    original_language: 'ta',
    dubbed_languages: ['ta'],
    genre_ids: [53, 27],
    release_date: '2026-12-21',
    full_release_date: '21 December 2026 (India)',
    poster_path: '/qzXAazPUF51vosmPOv4JT1ZQlIP.jpg',
    vote_average: 7.2,
    popularity: 22,
  },
};

export const CITY_RUNNING_SLATES = {
  chennai: [
    1003596, // Avengers: Doomsday
    1170608, // Dune: Part Three
    1675315, // Love Bite
    1145110, // King
    1404362, // Mr. Bhaarath
    1503283, // Makkal Kaavalan
    1648189, // Arivu
    1489396, // Eetha
    656908, // Ramayana: Rise of a Legend
    1504729, // Athimanoharam
    1827631, // Navoria
    894079, // Kannamoochi
    1213227, // Train
    1381071, // Godzilla Minus Zero
    1765072, // You Can See Everything
    1209723, // Yeh Prem Mol Liya
  ],
  kallakurichi: [1003596, 1675315, 1404362, 1648189],
  karaikal: [1003596, 1675315],
  puducherry: [1003596, 1170608, 1675315, 1404362, 1503283, 656908],
};

const METRO_CITY_IDS = new Set([
  'chennai',
  'bengaluru',
  'hyderabad',
  'mumbai',
  'delhi-ncr',
  'kolkata',
  'pune',
  'kochi',
  'ahmedabad',
]);

/**
 * Resolves the exact list of movies currently playing in the selected city.
 * For verified city slates (Chennai, Kallakurichi, Karaikal, Puducherry), returns ONLY those films.
 * For other towns/districts, scopes to that state's languages + active Indian theatrical releases.
 */
export function resolveCityRunningMovies(cityDetails, stateDetails, catalogMovies = []) {
  const cityId = (cityDetails?.id || '').toLowerCase();
  const catalogById = new Map();
  (catalogMovies || []).forEach((m) => {
    if (m?.id) catalogById.set(Number(m.id), m);
  });

  if (cityId && CITY_RUNNING_SLATES[cityId]) {
    return CITY_RUNNING_SLATES[cityId].map((tmdbId) => {
      const liveMatch = catalogById.get(tmdbId);
      const verified = VERIFIED_TMDB_MOVIES[tmdbId];
      if (liveMatch && verified) {
        return {
          ...verified,
          ...liveMatch,
          dubbed_languages: liveMatch.dubbed_languages || verified.dubbed_languages,
          genre_ids: liveMatch.genre_ids?.length ? liveMatch.genre_ids : verified.genre_ids,
          poster_path: liveMatch.poster_path || verified.poster_path,
        };
      }
      return liveMatch || verified;
    }).filter(Boolean);
  }

  // Merge regional catalog with verified local films when no explicit city slate exists
  const unique = [];
  const seen = new Set();
  for (const m of catalogMovies || []) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    unique.push(m);
  }

  const preferredLangs = Array.isArray(stateDetails?.preferredLanguages)
    ? stateDetails.preferredLanguages.map((l) => l.toLowerCase())
    : [];

  if (cityId && !METRO_CITY_IDS.has(cityId) && preferredLangs.length > 0) {
    const allowedSet = new Set([...preferredLangs, 'en']);
    const regionalMatches = unique.filter((m) => {
      const orig = (m.original_language || '').toLowerCase();
      const dubs = Array.isArray(m.dubbed_languages)
        ? m.dubbed_languages.map((d) => d.toLowerCase())
        : [];
      return allowedSet.has(orig) || dubs.some((d) => allowedSet.has(d));
    });
    if (regionalMatches.length > 0) {
      const rankMap = new Map(preferredLangs.map((l, idx) => [l, idx]));
      regionalMatches.sort((a, b) => {
        const ra = rankMap.has((a.original_language || '').toLowerCase())
          ? rankMap.get((a.original_language || '').toLowerCase())
          : 99;
        const rb = rankMap.has((b.original_language || '').toLowerCase())
          ? rankMap.get((b.original_language || '').toLowerCase())
          : 99;
        if (ra !== rb) return ra - rb;
        return (b.popularity || 0) - (a.popularity || 0);
      });
      return regionalMatches.slice(0, 8);
    }
  }

  return unique;
}

/**
 * Optionally fetches fresh TMDB details for a city's curated slate IDs.
 */
export async function fetchVerifiedSlateDetails(cityId) {
  const ids = CITY_RUNNING_SLATES[String(cityId || '').toLowerCase()];
  if (!ids || ids.length === 0) return {};
  const results = await Promise.allSettled(ids.map((id) => tmdb.details(id, 'movie')));
  const map = {};
  ids.forEach((id, idx) => {
    const r = results[idx];
    if (r?.status === 'fulfilled' && r.value?.id) {
      const d = r.value;
      map[id] = {
        ...VERIFIED_TMDB_MOVIES[id],
        ...d,
        genre_ids: Array.isArray(d.genres) ? d.genres.map((g) => g.id) : VERIFIED_TMDB_MOVIES[id]?.genre_ids,
        poster_path: d.poster_path || VERIFIED_TMDB_MOVIES[id]?.poster_path,
        backdrop_path: d.backdrop_path || VERIFIED_TMDB_MOVIES[id]?.backdrop_path,
      };
    }
  });
  return map;
}
