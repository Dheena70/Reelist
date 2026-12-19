import { ALL_CITIES, getCityDetails } from '../data/theaters.js';

/**
 * Clean URL slug lookup for Tamil Nadu districts & India metro cities so links like
 * `/movies/chennai` or `/movies/bengaluru` map directly to theater cities.
 */
export function getCitySlug(city) {
  if (!city) return 'chennai';
  if (city.id === 'trichy') return 'trichy';
  return String(city.id || 'chennai').toLowerCase().trim();
}

const SLUG_TO_CITY_ID = new Map();
for (const city of ALL_CITIES) {
  const id = String(city.id).toLowerCase();
  SLUG_TO_CITY_ID.set(id, city.id);
  const nameSlug = String(city.name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-');
  if (nameSlug) SLUG_TO_CITY_ID.set(nameSlug, city.id);
}
SLUG_TO_CITY_ID.set('tiruchirappalli', 'trichy');
SLUG_TO_CITY_ID.set('kovai', 'coimbatore');
SLUG_TO_CITY_ID.set('ooty', 'nilgiris');
SLUG_TO_CITY_ID.set('hosur', 'krishnagiri');
SLUG_TO_CITY_ID.set('kanyakumari', 'kanyakumari');
SLUG_TO_CITY_ID.set('kanniyakumari', 'kanyakumari');
SLUG_TO_CITY_ID.set('bangalore', 'bengaluru');
SLUG_TO_CITY_ID.set('delhi', 'delhi-ncr');
SLUG_TO_CITY_ID.set('pondicherry', 'puducherry');

export function resolveCityIdFromSlug(slug) {
  if (!slug || typeof slug !== 'string') return null;
  const clean = slug.toLowerCase().trim().replace(/^movies-/, '');
  return SLUG_TO_CITY_ID.get(clean) || null;
}

export const TOP_SEO_CITIES = [
  'chennai',
  'bengaluru',
  'hyderabad',
  'mumbai',
  'delhi-ncr',
  'coimbatore',
  'madurai',
  'trichy',
  'salem',
  'kallakurichi',
  'kochi',
  'pune',
].map((id) => {
  const city = getCityDetails(id);
  return {
    id: city.id,
    name: city.name.replace(/\s*\([^)]*\)/, ''),
    slug: id,
    href: `/movies/${id}`,
  };
});

/**
 * Parses browser pathname + hash into structured navigation state for SPA routing.
 */
export function parseAppRoute(pathname = '/', hash = '') {
  const cleanPath = String(pathname || '/').replace(/\/+$/, '') || '/';
  const cleanHash = String(hash || '');

  if (cleanPath === '/404' || cleanHash === '#/404' || cleanHash === '#404') {
    return { type: '404' };
  }
  if (cleanPath === '/privacy' || cleanHash === '#/privacy' || cleanHash === '#privacy') {
    return { type: 'legal', modal: 'privacy' };
  }
  if (cleanPath === '/terms' || cleanHash === '#/terms' || cleanHash === '#terms') {
    return { type: 'legal', modal: 'terms' };
  }
  if (cleanPath === '/contact' || cleanHash === '#/contact' || cleanHash === '#contact') {
    return { type: 'legal', modal: 'contact' };
  }

  if (cleanHash.startsWith('#/user/') || cleanHash.startsWith('#user/')) {
    const prefix = cleanHash.startsWith('#/user/') ? '#/user/' : '#user/';
    try {
      const username = decodeURIComponent(cleanHash.slice(prefix.length).trim());
      if (username) return { type: 'user', username };
    } catch {
      return { type: 'home' };
    }
  }

  if (cleanPath === '/events' || cleanHash === '#/events') {
    return { type: 'section', section: 'events' };
  }
  if (cleanPath === '/stream' || cleanHash === '#/stream') {
    return { type: 'section', section: 'stream' };
  }
  if (cleanPath === '/in-theatres' || cleanPath === '/now-playing') {
    return { type: 'section', section: 'now_playing' };
  }
  if (cleanPath === '/coming-soon' || cleanPath === '/upcoming') {
    return { type: 'section', section: 'upcoming' };
  }
  if (cleanPath === '/top-rated') {
    return { type: 'section', section: 'top_rated' };
  }

  const cityMatch = cleanPath.match(/^\/movies\/([a-z0-9-]+)$/i);
  if (cityMatch) {
    const cityId = resolveCityIdFromSlug(cityMatch[1]);
    if (cityId) {
      return { type: 'city_movies', cityId, city: getCityDetails(cityId) };
    }
  }

  return { type: 'home' };
}
