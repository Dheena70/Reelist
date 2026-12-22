import { tmdbCache } from '../utils/tmdbCache.js';
import { sanitizePath } from '../utils/tmdbValidation.js';
import { resolveReleaseInfo, isUpcomingByDate } from '../utils/releaseDates.js';
import overrides from '../data/overrides.json';

const IMAGE_BASE = 'https://image.tmdb.org/t/p';

export function posterUrl(path, size = 'w500') {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${IMAGE_BASE}/${size}${path}`;
}

export function backdropUrl(path, size = 'w1280') {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${IMAGE_BASE}/${size}${path}`;
}

export function providerLogoUrl(path, size = 'w92') {
  if (!path) return null;
  return `${IMAGE_BASE}/${size}${path}`;
}

export function profileUrl(path, size = 'w185') {
  if (!path) return null;
  return `${IMAGE_BASE}/${size}${path}`;
}

export const LANGUAGE_NAMES = {
  ta: 'Tamil',
  te: 'Telugu',
  hi: 'Hindi',
  ml: 'Malayalam',
  kn: 'Kannada',
  en: 'English',
  bn: 'Bengali',
  mr: 'Marathi',
  pa: 'Punjabi',
  gu: 'Gujarati',
  or: 'Odia',
  ur: 'Urdu',
  as: 'Assamese',
  bho: 'Bhojpuri',
  ko: 'Korean',
  ja: 'Japanese',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  de: 'German',
  zh: 'Chinese',
  ar: 'Arabic',
  ru: 'Russian',
  pt: 'Portuguese',
  sv: 'Swedish',
  hu: 'Hungarian',
};

export function getLanguageLabel(code) {
  if (!code) return 'Other';
  const clean = code.toLowerCase().trim();
  return LANGUAGE_NAMES[clean] || clean.toUpperCase();
}

export const ARTIST_ALIASES = {
  sk: 'Sivakarthikeyan',
  str: 'Silambarasan TR',
  simbu: 'Silambarasan TR',
  tr: 'T. Rajendar',
  rdj: 'Robert Downey Jr.',
  vjs: 'Vijay Sethupathi',
  thala: 'Ajith Kumar',
  ak: 'Ajith Kumar',
  thalapathy: 'Thalapathy Vijay',
  vijay: 'Thalapathy Vijay',
  superstar: 'Rajinikanth',
  thalaivar: 'Rajinikanth',
  ulaganayagan: 'Kamal Haasan',
  kamal: 'Kamal Haasan',
  d: 'Dhanush',
  dhanush: 'Dhanush',
  chiyaan: 'Vikram',
  vikram: 'Vikram',
  prabhas: 'Prabhas',
  ntr: 'N. T. Rama Rao Jr.',
  'jr ntr': 'N. T. Rama Rao Jr.',
  rc: 'Ram Charan',
  'ram charan': 'Ram Charan',
  allu: 'Allu Arjun',
  'allu arjun': 'Allu Arjun',
  aa: 'Allu Arjun',
  bunny: 'Allu Arjun',
  mb: 'Mahesh Babu',
  'mahesh babu': 'Mahesh Babu',
  srk: 'Shah Rukh Khan',
  'king khan': 'Shah Rukh Khan',
  salman: 'Salman Khan',
  aamir: 'Aamir Khan',
  hr: 'Hrithik Roshan',
  hrithik: 'Hrithik Roshan',
  rk: 'Ranbir Kapoor',
  ranbir: 'Ranbir Kapoor',
  ranveer: 'Ranveer Singh',
  fafa: 'Fahadh Faasil',
  fahadh: 'Fahadh Faasil',
  dq: 'Dulquer Salmaan',
  dulquer: 'Dulquer Salmaan',
  tovino: 'Tovino Thomas',
  prithvi: 'Prithviraj Sukumaran',
  lalettan: 'Mohanlal',
};

export const FRANCHISE_COLLECTIONS = {
  devara: {
    collectionName: 'Devara Saga',
    parts: [
      { id: 811941, title: 'Devara: Part 1', release_date: '2024-09-27' },
      { id: 1187293, title: 'Devara 2' },
    ],
  },
  pushpa: {
    collectionName: 'Pushpa Trilogy',
    parts: [
      { id: 690957, title: 'Pushpa: The Rise', release_date: '2021-12-17' },
      { id: 857598, title: 'Pushpa 2: The Rule', release_date: '2024-12-05' },
    ],
  },
  kalki: {
    collectionName: 'Kalki Cinematic Universe',
    parts: [
      { id: 801688, title: 'Kalki 2898 AD', release_date: '2024-06-27' },
      { id: 1310969, title: 'Kalki 2898-AD: Part 2' },
    ],
  },
  stree: {
    collectionName: 'Maddock Supernatural Universe',
    parts: [
      { id: 533991, title: 'Stree', release_date: '2018-08-31' },
      { id: 1112426, title: 'Stree 2', release_date: '2024-08-15' },
    ],
  },
  deadpool: {
    collectionName: 'Deadpool Collection',
    parts: [
      { id: 293660, title: 'Deadpool', release_date: '2016-02-12' },
      { id: 383498, title: 'Deadpool 2', release_date: '2018-05-18' },
      { id: 533535, title: 'Deadpool & Wolverine', release_date: '2024-07-26' },
    ],
  },
  dune: {
    collectionName: 'Dune Saga',
    parts: [
      { id: 438631, title: 'Dune: Part One', release_date: '2021-10-22' },
      { id: 693134, title: 'Dune: Part Two', release_date: '2024-03-01' },
      { id: 1170608, title: 'Dune: Part Three', release_date: '2026-12-15' },
    ],
  },
  gladiator: {
    collectionName: 'Gladiator Collection',
    parts: [
      { id: 98, title: 'Gladiator', release_date: '2000-05-05' },
      { id: 558449, title: 'Gladiator II', release_date: '2024-11-22' },
    ],
  },
};

export async function tmdbGet(path, params = {}, signal) {
  const cleanPath = sanitizePath(path);
  if (!cleanPath) {
    throw new Error('tmdbGet: valid path is required');
  }

  const query = new URLSearchParams();
  query.set('path', cleanPath);

  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      query.set(k, String(v));
    }
  });

  const cacheKey = `${cleanPath}?${query.toString()}`;
  const cached = tmdbCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const res = await fetch(`/api/tmdb?${query.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const err = new Error(`TMDB request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  tmdbCache.set(cacheKey, data);
  return data;
}

function toLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRollingDateRange(daysPast = 30, daysFuture = 30) {
  const now = new Date();
  const past = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysPast);
  const future = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFuture);
  return {
    gte: toLocalIsoDate(past),
    lte: toLocalIsoDate(future),
  };
}

export function formatReleaseBadge(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const parts = dateStr.trim().split('-');
  if (parts.length !== 3) return null;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = parts[0];
  const m = parseInt(parts[1], 10) - 1;
  const d = parts[2];
  if (m < 0 || m > 11 || !y || !d) return null;
  return `${d} ${months[m]} ${y}`;
}

function interleaveResults(lists, maxCount = 30) {
  const seen = new Set();
  const merged = [];
  let idx = 0;
  let progressed = true;

  while (progressed && merged.length < maxCount) {
    progressed = false;
    for (const list of lists) {
      if (idx < list.length) {
        progressed = true;
        const item = list[idx];
        if (item && item.id && item.poster_path && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
          if (merged.length >= maxCount) break;
        }
      }
    }
    idx += 1;
  }

  return merged;
}

function applyManualOverrides(item) {
  if (!item?.id || !Array.isArray(overrides) || overrides.length === 0) return item;
  const match = overrides.find(
    (o) => o.id === Number(item.id) || String(o.id) === String(item.id)
  );
  return match ? { ...item, ...match } : item;
}

function normalizeTvItem(item) {
  const overridden = applyManualOverrides(item);
  return {
    ...overridden,
    media_type: 'tv',
    title: overridden.title || overridden.name,
    release_date: overridden.release_date || overridden.first_air_date,
  };
}

const NON_FEATURE_PROMO_TITLE_RE = /\b(world premiere|making of|behind the scenes|on set of|red carpet)\b/i;

function filterCurrentTrending(items, { minDate, maxDate, minVotes = 5, mediaType = 'movie' }) {
  return (Array.isArray(items) ? items : [])
    .map((item) =>
      mediaType === 'tv'
        ? normalizeTvItem(item)
        : {
            ...applyManualOverrides(item),
            media_type: 'movie',
          }
    )
    .filter((item) => {
      if (!item?.id || !item?.poster_path) return false;
      if (item.exclude_trending) return false;
      const title = String(item.title || item.name || '');
      if (NON_FEATURE_PROMO_TITLE_RE.test(title)) return false;
      const date = mediaType === 'tv' ? (item.release_date || item.first_air_date) : item.release_date;
      if (!date || date > maxDate) return false;
      if (minDate && date < minDate) return false;
      const lang = String(item.original_language || '').toLowerCase();
      const effectiveMinVotes = ['ta', 'te', 'ml', 'kn', 'hi'].includes(lang)
        ? minVotes
        : Math.max(minVotes, 15);
      if ((item.vote_count || 0) < effectiveMinVotes) return false;
      if (!(item.vote_average > 0)) return false;
      if (Number(item.vote_average) >= 9.9 && (item.vote_count || 0) < 25) return false;
      return true;
    });
}

async function safeResults(promise) {
  try {
    const res = await promise;
    return Array.isArray(res?.results) ? res.results : [];
  } catch {
    return [];
  }
}

function sortByMomentum(items) {
  return [...items].sort((a, b) => {
    const tierA = (a.vote_count || 0) >= 5 ? 1 : 0;
    const tierB = (b.vote_count || 0) >= 5 ? 1 : 0;
    if (tierB !== tierA) return tierB - tierA;
    const scoreA =
      Math.log10((a.popularity || 1) + 1) * 20 +
      Math.min(35, Math.log10((a.vote_count || 0) + 1) * 14);
    const scoreB =
      Math.log10((b.popularity || 1) + 1) * 20 +
      Math.min(35, Math.log10((b.vote_count || 0) + 1) * 14);
    return scoreB - scoreA;
  });
}

function formatPersonDetails(target) {
  if (!target) return null;
  const castCredits = target.combined_credits?.cast || target.movie_credits?.cast || target.known_for || [];
  const crewCredits = target.combined_credits?.crew || target.movie_credits?.crew || [];
  const credits = [...castCredits, ...crewCredits];
  const filmography = [];
  const seenKeys = new Set();
  const langCounts = {};

  for (const item of credits) {
    if (!item || !item.id) continue;
    const itemType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    const dedupeKey = `${itemType}:${item.id}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const title = item.title || item.name || 'Untitled';
    const releaseDate = item.release_date || item.first_air_date || '';
    const year = releaseDate && releaseDate.length >= 4 ? releaseDate.slice(0, 4) : '—';
    const lang = (item.original_language || 'en').toLowerCase();
    const langLabel = getLanguageLabel(lang);

    langCounts[lang] = (langCounts[lang] || 0) + 1;

    filmography.push({
      ...item,
      title,
      name: title,
      character: item.character || item.job || '',
      release_date: releaseDate,
      first_air_date: releaseDate,
      year,
      original_language: lang,
      language_name: langLabel,
      poster_path: item.poster_path || null,
      backdrop_path: item.backdrop_path || null,
      vote_average: item.vote_average ? Number(item.vote_average.toFixed(1)) : null,
      vote_count: item.vote_count || 0,
      overview: item.overview || '',
      media_type: itemType,
      popularity: item.popularity || 0,
    });
  }

  filmography.sort((a, b) => {
    const yearA = parseInt(a.year, 10) || 0;
    const yearB = parseInt(b.year, 10) || 0;
    if (yearB !== yearA) return yearB - yearA;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  const sortedLangEntries = Object.entries(langCounts).sort((a, b) => b[1] - a[1]);
  const languages = [
    { code: 'all', name: 'All Languages', count: filmography.length },
    ...sortedLangEntries.map(([code, count]) => ({
      code,
      name: getLanguageLabel(code),
      count,
    })),
  ];

  return {
    id: target.id,
    tmdb_id: target.id,
    name: target.name || 'Artist',
    profile_path: target.profile_path || null,
    known_for_department: target.known_for_department || 'Acting',
    biography: target.biography || '',
    birthday: target.birthday || null,
    deathday: target.deathday || null,
    place_of_birth: target.place_of_birth || null,
    popularity: target.popularity || 0,
    total_films: filmography.length,
    languages,
    filmography,
  };
}

export const tmdb = {
  tmdbGet,

  trending: async (window = 'week', signal) => {
    return tmdbGet(`/trending/movie/${window}`, {}, signal);
  },

  trendingTv: async (window = 'week', signal) => {
    const data = await tmdbGet(`/trending/tv/${window}`, {}, signal);
    if (data?.results) {
      data.results = data.results.map((item) => ({
        ...item,
        media_type: 'tv',
        title: item.title || item.name,
        release_date: item.release_date || item.first_air_date,
      }));
    }
    return data;
  },

  nowPlaying: async (page = 1, region = 'IN', signal) => {
    return tmdbGet('/movie/now_playing', { page, region }, signal);
  },

  upcoming: async (page = 1, region = 'IN', signal) => {
    return tmdbGet('/movie/upcoming', { page, region }, signal);
  },

  topRatedMovies: async (page = 1, region = 'IN', signal) => {
    return tmdbGet('/movie/top_rated', { page, region }, signal);
  },

  topRatedTv: async (page = 1, signal) => {
    const data = await tmdbGet('/tv/top_rated', { page }, signal);
    if (data?.results) {
      data.results = data.results.map((item) => ({
        ...item,
        media_type: 'tv',
        title: item.title || item.name,
        release_date: item.release_date || item.first_air_date,
      }));
    }
    return data;
  },

  regional: async (langCode, page = 1, signal) => {
    const { gte, lte } = getRollingDateRange(120, 0);
    return tmdbGet('/discover/movie', {
      with_original_language: langCode,
      region: 'IN',
      'primary_release_date.gte': gte,
      'primary_release_date.lte': lte,
      sort_by: 'popularity.desc',
      page,
    }, signal);
  },

  catalogInTheaters: async (lang = 'all', signal) => {
    const todayISO = toLocalIsoDate(new Date());
    const minISO = getRollingDateRange(25, 0).gte;
    const strictPastISO = getRollingDateRange(32, 0).gte;

    const filterReleasedInTheaters = (items, minVotes = 1) =>
      sortByMomentum(
        items
          .map((m) => applyManualOverrides(m))
          .filter(
            (m) =>
              m?.poster_path &&
              m?.release_date &&
              m.release_date <= todayISO &&
              m.release_date >= strictPastISO &&
              ((m.vote_count || 0) >= minVotes ||
                (minVotes <= 1 &&
                  ['ta', 'te', 'ml', 'kn', 'hi'].includes(m.original_language) &&
                  (m.popularity || 0) >= 1.5))
          )
          .map((m) => ({
            ...m,
            media_type: 'movie',
            release_label: formatReleaseBadge(m.release_date) || 'In theaters',
          }))
      );

    if (lang === 'all') {
      const tamilRecentGte = getRollingDateRange(35, 0).gte;
      const [liveNowPlaying, tamilRecent, south, hindi, english] = await Promise.all([
        safeResults(tmdbGet('/movie/now_playing', { page: 1, region: 'IN' }, signal)),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'ta',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': tamilRecentGte,
            'release_date.lte': todayISO,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'ta|te|ml|kn',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': minISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 1,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'hi',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': minISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 1,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'en',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': minISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 5,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
      ]);

      return {
        results: interleaveResults([
          filterReleasedInTheaters(liveNowPlaying, 1),
          filterReleasedInTheaters(tamilRecent, 1),
          filterReleasedInTheaters(south, 1),
          filterReleasedInTheaters(hindi, 1),
          filterReleasedInTheaters(english, 5),
        ]),
      };
    }

    const langList = String(lang || '')
      .split('|')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const langSet = new Set(langList);
    const [liveNowPlaying, theatrical] = await Promise.all([
      safeResults(tmdbGet('/movie/now_playing', { page: 1, region: 'IN' }, signal)),
      safeResults(
        tmdbGet('/discover/movie', {
          with_original_language: langList.join('|') || lang,
          region: 'IN',
          with_release_type: '2|3',
          'release_date.gte': strictPastISO,
          'release_date.lte': todayISO,
          'vote_count.gte': 0,
          sort_by: 'popularity.desc',
          page: 1,
        }, signal)
      ),
    ]);
    const liveLangNow = liveNowPlaying
      .map((m) => applyManualOverrides(m))
      .filter((m) => {
        const orig = (m?.original_language || '').toLowerCase();
        const dubs = Array.isArray(m?.dubbed_languages)
          ? m.dubbed_languages.map((d) => String(d).toLowerCase())
          : [];
        return langSet.has(orig) || dubs.some((d) => langSet.has(d));
      });
    const filteredTheatrical = interleaveResults([
      filterReleasedInTheaters(liveLangNow, 0),
      filterReleasedInTheaters(theatrical, 0),
    ]);
    if (filteredTheatrical.length >= 4) {
      return { results: filteredTheatrical };
    }

    const fallback = await safeResults(
      tmdbGet('/discover/movie', {
        with_original_language: lang,
        region: 'IN',
        with_release_type: '2|3',
        'release_date.gte': strictPastISO,
        'release_date.lte': todayISO,
        sort_by: 'popularity.desc',
        page: 1,
      }, signal)
    );
    return {
      results: interleaveResults([filteredTheatrical, filterReleasedInTheaters(fallback, 0)]),
    };
  },

  catalogUpcoming: async (lang = 'all', signal) => {
    const todayISO = toLocalIsoDate(new Date());
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = toLocalIsoDate(tomorrow);
    const maxISO = getRollingDateRange(0, 120).lte;

    const filterFutureTheatrical = (items) =>
      items
        .map((m) => applyManualOverrides(m))
        .filter(
          (m) =>
            m?.poster_path &&
            m?.release_date &&
            m.release_date > todayISO &&
            m.release_date <= maxISO
        )
        .map((m) => ({
          ...m,
          media_type: 'movie',
          release_label: formatReleaseBadge(m.release_date) || 'Coming soon',
        }));

    if (lang === 'all') {
      const [south, hindi, english, upcoming] = await Promise.all([
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'ta|te|ml|kn',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': tomorrowISO,
            'release_date.lte': maxISO,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'hi',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': tomorrowISO,
            'release_date.lte': maxISO,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'en',
            region: 'IN',
            with_release_type: '2|3',
            'release_date.gte': tomorrowISO,
            'release_date.lte': maxISO,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(tmdbGet('/movie/upcoming', { page: 1, region: 'IN' }, signal)),
      ]);

      return {
        results: interleaveResults([
          filterFutureTheatrical(south),
          filterFutureTheatrical(hindi),
          filterFutureTheatrical(english),
          filterFutureTheatrical(upcoming),
        ]).sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '')),
      };
    }

    const theatrical = await safeResults(
      tmdbGet('/discover/movie', {
        with_original_language: lang,
        region: 'IN',
        with_release_type: '2|3',
        'release_date.gte': tomorrowISO,
        'release_date.lte': maxISO,
        sort_by: 'popularity.desc',
        page: 1,
      }, signal)
    );
    const filteredTheatrical = filterFutureTheatrical(theatrical);
    if (filteredTheatrical.length >= 6) {
      return { results: filteredTheatrical };
    }

    const fallback = await safeResults(
      tmdbGet('/discover/movie', {
        with_original_language: lang,
        region: 'IN',
        'primary_release_date.gte': tomorrowISO,
        'primary_release_date.lte': maxISO,
        sort_by: 'popularity.desc',
        page: 1,
      }, signal)
    );
    return {
      results: interleaveResults([filteredTheatrical, filterFutureTheatrical(fallback)]),
    };
  },

  catalogTrending: async ({ lang = 'all', mediaType = 'movie' } = {}, signal) => {
    const todayISO = toLocalIsoDate(new Date());
    const minMovieISO = getRollingDateRange(90, 0).gte;
    const minTvISO = getRollingDateRange(180, 0).gte;

    if (mediaType === 'tv') {
      const [tvDay, tvWeek] = await Promise.all([
        safeResults(tmdbGet('/trending/tv/day', {}, signal)),
        safeResults(tmdbGet('/trending/tv/week', {}, signal)),
      ]);
      const liveTv = interleaveResults([
        filterCurrentTrending(tvDay, { minDate: minTvISO, maxDate: todayISO, minVotes: 3, mediaType: 'tv' }),
        filterCurrentTrending(tvWeek, { minDate: minTvISO, maxDate: todayISO, minVotes: 3, mediaType: 'tv' }),
      ]);

      if (lang === 'all') {
        const indianTv = await safeResults(
          tmdbGet('/discover/tv', {
            with_original_language: 'ta|hi|te|ml|kn',
            'first_air_date.gte': minTvISO,
            'first_air_date.lte': todayISO,
            'vote_count.gte': 1,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        );
        return {
          results: interleaveResults([
            liveTv,
            filterCurrentTrending(indianTv, { minDate: minTvISO, maxDate: todayISO, minVotes: 1, mediaType: 'tv' }),
          ]),
        };
      }

      const liveLangTv = liveTv.filter((t) => t.original_language === lang);
      const langTv = await safeResults(
        tmdbGet('/discover/tv', {
          with_original_language: lang,
          'first_air_date.gte': minTvISO,
          'first_air_date.lte': todayISO,
          'vote_count.gte': 1,
          sort_by: 'popularity.desc',
          page: 1,
        }, signal)
      );
      return {
        results: interleaveResults([
          liveLangTv,
          filterCurrentTrending(langTv, {
            minDate: minTvISO,
            maxDate: todayISO,
            minVotes: 1,
            mediaType: 'tv',
          }),
        ]),
      };
    }

    if (lang === 'all') {
      const [trendingDay, trendingWeek, nowInIndia, south, hindi] = await Promise.all([
        safeResults(tmdbGet('/trending/movie/day', {}, signal)),
        safeResults(tmdbGet('/trending/movie/week', {}, signal)),
        safeResults(tmdbGet('/movie/now_playing', { page: 1, region: 'IN' }, signal)),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'ta|te|ml|kn',
            'primary_release_date.gte': minMovieISO,
            'primary_release_date.lte': todayISO,
            'vote_count.gte': 1,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'hi',
            'primary_release_date.gte': minMovieISO,
            'primary_release_date.lte': todayISO,
            'vote_count.gte': 1,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
      ]);

      const liveTrending = interleaveResults([
        sortByMomentum(filterCurrentTrending(trendingDay, { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' })),
        sortByMomentum(filterCurrentTrending(nowInIndia, { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' })),
        sortByMomentum(filterCurrentTrending(trendingWeek, { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' })),
      ]);

      return {
        results: interleaveResults([
          liveTrending,
          sortByMomentum(filterCurrentTrending(south, { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' })),
          sortByMomentum(filterCurrentTrending(hindi, { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' })),
        ]),
      };
    }

    const [trendingDay, trendingWeek, langMovies] = await Promise.all([
      safeResults(tmdbGet('/trending/movie/day', {}, signal)),
      safeResults(tmdbGet('/trending/movie/week', {}, signal)),
      safeResults(
        tmdbGet('/discover/movie', {
          with_original_language: lang,
          'primary_release_date.gte': minMovieISO,
          'primary_release_date.lte': todayISO,
          'vote_count.gte': 1,
          sort_by: 'popularity.desc',
          page: 1,
        }, signal)
      ),
    ]);

    const liveLangTrending = interleaveResults([
      filterCurrentTrending(
        trendingDay.filter((m) => m?.original_language === lang),
        { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' }
      ),
      filterCurrentTrending(
        trendingWeek.filter((m) => m?.original_language === lang),
        { minDate: minMovieISO, maxDate: todayISO, minVotes: 1, mediaType: 'movie' }
      ),
    ]);

    return {
      results: interleaveResults([
        liveLangTrending,
        filterCurrentTrending(langMovies, {
          minDate: minMovieISO,
          maxDate: todayISO,
          minVotes: 1,
          mediaType: 'movie',
        }),
      ]),
    };
  },

  catalogStream: async (lang = 'all', signal) => {
    const todayISO = toLocalIsoDate(new Date());
    const minStreamISO = getRollingDateRange(365, 0).gte;

    const formatStreamItems = (items) =>
      (Array.isArray(items) ? items : [])
        .filter((m) => m?.id && m?.poster_path && m?.release_date && m.release_date <= todayISO && (m.vote_count || 0) >= 15)
        .map((m) => ({
          ...m,
          media_type: 'movie',
          release_label: 'OTT • Rent/Buy',
        }));

    if (lang === 'all') {
      const [south, hindi, english] = await Promise.all([
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'ta|te|ml|kn',
            region: 'IN',
            with_release_type: '4',
            'release_date.gte': minStreamISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 15,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'hi',
            region: 'IN',
            with_release_type: '4',
            'release_date.gte': minStreamISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 20,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
        safeResults(
          tmdbGet('/discover/movie', {
            with_original_language: 'en',
            region: 'IN',
            with_release_type: '4',
            'release_date.gte': minStreamISO,
            'release_date.lte': todayISO,
            'vote_count.gte': 40,
            sort_by: 'popularity.desc',
            page: 1,
          }, signal)
        ),
      ]);

      return {
        results: interleaveResults([
          formatStreamItems(south),
          formatStreamItems(hindi),
          formatStreamItems(english),
        ]),
      };
    }

    const langStream = await safeResults(
      tmdbGet('/discover/movie', {
        with_original_language: lang,
        region: 'IN',
        with_release_type: '4',
        'release_date.gte': minStreamISO,
        'release_date.lte': todayISO,
        'vote_count.gte': lang === 'en' ? 30 : 10,
        sort_by: 'popularity.desc',
        page: 1,
      }, signal)
    );
    return { results: formatStreamItems(langStream) };
  },

  catalogTopRated: async ({ mediaType = 'movie' } = {}, signal) => {
    const todayISO = toLocalIsoDate(new Date());
    const filterGlobalTop = (items, minVotes = 300) =>
      (Array.isArray(items) ? items : []).filter((m) => {
        const d = m?.release_date || m?.first_air_date;
        return m?.id && m?.poster_path && (!d || d <= todayISO) && (m.vote_count || 0) >= minVotes;
      });

    if (mediaType === 'tv') {
      const [indianTopTv, globalTopTv] = await Promise.all([
        safeResults(
          tmdbGet('/discover/tv', {
            with_original_language: 'ta|hi|te|ml|kn',
            'first_air_date.lte': todayISO,
            'vote_count.gte': 30,
            sort_by: 'vote_average.desc',
            page: 1,
          }, signal)
        ),
        safeResults(tmdbGet('/tv/top_rated', { page: 1 }, signal)),
      ]);
      return {
        results: interleaveResults([
          filterGlobalTop(indianTopTv.map(normalizeTvItem), 30),
          filterGlobalTop(globalTopTv.map(normalizeTvItem), 300),
        ]),
      };
    }

    const [indianTop, globalTop] = await Promise.all([
      safeResults(
        tmdbGet('/discover/movie', {
          with_original_language: 'ta|te|hi|ml|kn',
          'primary_release_date.lte': todayISO,
          'vote_count.gte': 120,
          sort_by: 'vote_average.desc',
          page: 1,
        }, signal)
      ),
      safeResults(tmdbGet('/movie/top_rated', { page: 1, region: 'IN' }, signal)),
    ]);

    return {
      results: interleaveResults([
        filterGlobalTop(indianTop, 120),
        filterGlobalTop(globalTop, 500),
      ]),
    };
  },

  details: async (id, mediaType = 'movie', signal) => {
    // Check manual overrides if any
    const manualOverride = Array.isArray(overrides)
      ? overrides.find((o) => o.id === Number(id) || String(o.id) === String(id))
      : null;

    const isTv = mediaType === 'tv';
    const primaryPath = isTv ? `/tv/${id}` : `/movie/${id}`;

    try {
      const data = await tmdbGet(primaryPath, {
        append_to_response: 'videos,credits,watch/providers,similar,recommendations,release_dates',
      }, signal);

      const relInfo = resolveReleaseInfo({
        ...data,
        media_type: isTv ? 'tv' : 'movie',
      });

      const resolved = {
        ...data,
        media_type: isTv ? 'tv' : 'movie',
        title: data.title || data.name,
        release_date: relInfo.date || data.release_date || data.first_air_date,
        full_release_date: relInfo.fullDisplay,
        ...(manualOverride || {}),
      };
      return resolved;
    } catch (err) {
      // Fallback: If movie lookup fails, attempt tv lookup
      if (!isTv) {
        try {
          const tvData = await tmdbGet(`/tv/${id}`, {
            append_to_response: 'videos,credits,watch/providers,similar,recommendations',
          }, signal);
          return {
            ...tvData,
            media_type: 'tv',
            title: tvData.name || tvData.title,
            release_date: tvData.first_air_date || tvData.release_date,
            ...(manualOverride || {}),
          };
        } catch {
          throw err;
        }
      }
      throw err;
    }
  },

  search: async (query, page = 1, signal) => {
    const rawQ = (query || '').toLowerCase().trim();
    if (!rawQ) {
      return { page: 1, results: [], total_pages: 0, total_results: 0, artist: null, similarArtists: [] };
    }

    const resolvedCanonical = ARTIST_ALIASES[rawQ] || null;
    const queryForApi = resolvedCanonical || query;

    let artist = null;
    const similarArtists = [];

    try {
      const [multiData, movieInData, tvData, personData] = await Promise.allSettled([
        tmdbGet('/search/multi', { query: queryForApi, page, include_adult: false }, signal),
        tmdbGet('/search/movie', { query: queryForApi, page, include_adult: false, region: 'IN' }, signal),
        tmdbGet('/search/tv', { query: queryForApi, page, include_adult: false }, signal),
        tmdbGet('/search/person', { query: queryForApi, page: 1, include_adult: false }, signal),
      ]);

      const rawPersonResults = (personData.status === 'fulfilled' && personData.value?.results)
        ? personData.value.results
        : [];

      for (const p of rawPersonResults.slice(0, 6)) {
        similarArtists.push({
          id: p.id,
          tmdb_id: p.id,
          name: p.name,
          profile_path: p.profile_path,
          known_for_department: p.known_for_department || 'Acting',
          known_for: p.known_for || [],
          total_films: (p.known_for || []).length,
          popularity: p.popularity || 10,
        });
      }

      const topPerson = rawPersonResults[0];
      if (
        topPerson &&
        (topPerson.name.toLowerCase() === rawQ ||
          topPerson.name.toLowerCase() === queryForApi.toLowerCase() ||
          topPerson.name.toLowerCase().includes(rawQ) ||
          topPerson.popularity >= 2)
      ) {
        try {
          const fullPerson = await tmdbGet(`/person/${topPerson.id}`, { append_to_response: 'combined_credits' }, signal);
          artist = formatPersonDetails(fullPerson);
        } catch {
          // ignore person detail failure
        }
      }

      const mergedMap = new Map();
      const ingestList = (list, forcedType = null) => {
        for (const item of Array.isArray(list) ? list : []) {
          const mType = forcedType || item?.media_type;
          if (mType !== 'movie' && mType !== 'tv') continue;
          if (!item?.id) continue;
          const key = `${mType}:${item.id}`;
          if (!mergedMap.has(key)) {
            const overridden = applyManualOverrides(item);
            mergedMap.set(key, {
              ...overridden,
              media_type: mType,
              title: overridden.title || overridden.name,
              release_date: overridden.release_date || overridden.first_air_date,
            });
          }
        }
      };

      // Ingest India-regional movie search before global multi-search so India dates win
      if (movieInData.status === 'fulfilled' && movieInData.value?.results) {
        ingestList(movieInData.value.results, 'movie');
      }
      if (multiData.status === 'fulfilled' && multiData.value?.results) {
        ingestList(multiData.value.results);
      }
      if (tvData.status === 'fulfilled' && tvData.value?.results) {
        ingestList(tvData.value.results, 'tv');
      }

      if (mergedMap.size > 0) {
        const cleanRawQ = rawQ.replace(/[^a-z0-9\s]/g, '').trim();
        const currentYear = new Date().getFullYear();

        const filtered = Array.from(mergedMap.values()).sort((a, b) => {
          const score = (item) => {
            const t = (item.title || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
            const exact = t === cleanRawQ ? 100 : t.startsWith(cleanRawQ) ? 45 : 0;
            const yr = parseInt(String(item.release_date || '').slice(0, 4), 10) || 0;
            const recency = yr >= currentYear ? 28 : yr >= currentYear - 1 ? 15 : 0;
            const indianBoost = ['ta', 'te', 'hi', 'ml', 'kn'].includes(
              String(item.original_language || '').toLowerCase()
            )
              ? 12
              : 0;
            const pop = Math.min(35, Math.log10((item.popularity || 1) + 1) * 12);
            const hasPoster = item.poster_path ? 10 : 0;
            return exact + recency + indianBoost + pop + hasPoster;
          };
          return score(b) - score(a);
        });

        const totalPages =
          (multiData.status === 'fulfilled' && multiData.value?.total_pages) ||
          (movieInData.status === 'fulfilled' && movieInData.value?.total_pages) ||
          1;

        return {
          page: (multiData.status === 'fulfilled' && multiData.value?.page) || 1,
          results: filtered,
          total_pages: totalPages,
          total_results: filtered.length,
          artist,
          similarArtists,
        };
      }
    } catch {
      // Fallback empty search
    }

    return {
      page: 1,
      results: [],
      total_pages: 0,
      total_results: 0,
      artist: null,
      similarArtists: [],
    };
  },

  personDetails: async (id, signal) => {
    try {
      const full = await tmdbGet(`/person/${id}`, { append_to_response: 'combined_credits' }, signal);
      return formatPersonDetails(full);
    } catch {
      return null;
    }
  },

  suggest: async (query, signal) => {
    const rawQ = String(query || '').trim();
    if (rawQ.length < 2) return { movies: [], artists: [] };

    const lowerQ = rawQ.toLowerCase();
    const resolvedCanonical = ARTIST_ALIASES[lowerQ] || null;
    const personQuery = resolvedCanonical || rawQ;

    const [movieInRes, multiRes, personRes] = await Promise.allSettled([
      tmdbGet('/search/movie', { query: rawQ, page: 1, include_adult: false, region: 'IN' }, signal),
      tmdbGet('/search/multi', { query: rawQ, page: 1, include_adult: false }, signal),
      tmdbGet('/search/person', { query: personQuery, page: 1, include_adult: false }, signal),
    ]);

    const seenMedia = new Set();
    const movieCandidates = [];
    const addCandidate = (item, forcedType = null) => {
      const mType = forcedType || item?.media_type;
      if (mType !== 'movie' && mType !== 'tv') return;
      if (!item?.id) return;
      const key = `${mType}:${item.id}`;
      if (seenMedia.has(key)) return;
      seenMedia.add(key);
      const overridden = applyManualOverrides(item);
      const releaseDate = overridden.release_date || overridden.first_air_date || '';
      movieCandidates.push({
        ...overridden,
        media_type: mType,
        title: overridden.title || overridden.name || 'Untitled',
        release_date: releaseDate,
        isUpcoming: mType === 'movie' && isUpcomingByDate(releaseDate),
      });
    };

    if (movieInRes.status === 'fulfilled' && Array.isArray(movieInRes.value?.results)) {
      movieInRes.value.results.forEach((m) => addCandidate(m, 'movie'));
    }
    if (multiRes.status === 'fulfilled' && Array.isArray(multiRes.value?.results)) {
      multiRes.value.results.forEach((m) => addCandidate(m));
    }

    const cleanRaw = lowerQ.replace(/[^a-z0-9\s]/g, '').trim();
    const currentYear = new Date().getFullYear();
    movieCandidates.sort((a, b) => {
      const score = (it) => {
        const t = String(it.title || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
        const exact = t === cleanRaw ? 120 : t.startsWith(cleanRaw) ? 55 : 0;
        const yr = parseInt(String(it.release_date || '').slice(0, 4), 10) || 0;
        const recency = yr >= currentYear ? 25 : yr >= currentYear - 1 ? 12 : 0;
        const indian = ['ta', 'te', 'hi', 'ml', 'kn'].includes(String(it.original_language || '').toLowerCase()) ? 14 : 0;
        const pop = Math.min(30, Math.log10((it.popularity || 1) + 1) * 10);
        return exact + recency + indian + pop + (it.poster_path ? 8 : 0);
      };
      return score(b) - score(a);
    });

    const rawPeople =
      personRes.status === 'fulfilled' && Array.isArray(personRes.value?.results)
        ? personRes.value.results
        : [];
    const seenPeople = new Set();
    const artists = [];
    for (const p of rawPeople) {
      if (!p?.id || !p?.name || seenPeople.has(p.id)) continue;
      seenPeople.add(p.id);
      artists.push({
        id: p.id,
        tmdb_id: p.id,
        name: p.name,
        profile_path: p.profile_path || null,
        known_for_department: p.known_for_department || 'Acting',
        known_for: Array.isArray(p.known_for) ? p.known_for : [],
        popularity: p.popularity || 0,
      });
      if (artists.length >= 4) break;
    }

    return {
      movies: movieCandidates.slice(0, 5),
      artists,
    };
  },

  collection: (id, signal) => tmdbGet(`/collection/${id}`, {}, signal),
  genres: (signal) => tmdbGet('/genre/movie/list', {}, signal),
};
