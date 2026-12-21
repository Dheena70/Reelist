import { getLanguageLabel } from '../api/tmdb.js';

export const MOVIE_LANGUAGE_CHIPS = [
  { code: 'te', label: 'Telugu' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'Kannada' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'or', label: 'Odia' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'bho', label: 'Bhojpuri' },
  { code: 'as', label: 'Assamese' },
  { code: 'ur', label: 'Urdu' },
];

export const MOVIE_GENRE_CHIPS = [
  { id: 28, label: 'Action' },
  { id: 12, label: 'Adventure' },
  { id: 16, label: 'Animation' },
  { id: 35, label: 'Comedy' },
  { id: 80, label: 'Crime' },
  { id: 99, label: 'Documentary' },
  { id: 18, label: 'Drama' },
  { id: 10751, label: 'Family' },
  { id: 14, label: 'Fantasy' },
  { id: 36, label: 'History' },
  { id: 27, label: 'Horror' },
  { id: 10402, label: 'Musical' },
  { id: 9648, label: 'Mystery' },
  { id: 10749, label: 'Romantic' },
  { id: 878, label: 'Sci-Fi' },
  { id: 53, label: 'Thriller' },
  { id: 10752, label: 'War' },
];

export const MOVIE_FORMAT_CHIPS = [
  { id: '2D', label: '2D', dimension: '2D' },
  { id: '3D', label: '3D', dimension: '3D' },
  { id: 'DOLBY_2D', label: 'Dolby Cinema 2D', dimension: '2D', theaterKeyword: 'dolby' },
  { id: 'DOLBY_3D', label: 'Dolby Cinema 3D', dimension: '3D', theaterKeyword: 'dolby' },
  { id: '4DX', label: '4DX', dimension: '2D', theaterKeyword: '4dx' },
  { id: '4DX_3D', label: '4DX 3D', dimension: '3D', theaterKeyword: '4dx' },
  { id: 'IMAX_2D', label: 'IMAX 2D', dimension: '2D', theaterKeyword: 'imax' },
  { id: 'IMAX_3D', label: 'IMAX 3D', dimension: '3D', theaterKeyword: 'imax' },
  { id: 'SCREENX_3D', label: 'ScreenX 3D', dimension: '3D', theaterKeyword: 'screenx' },
  { id: 'ICE', label: 'ICE', dimension: '2D', theaterKeyword: 'ice' },
  { id: 'MX4D', label: 'MX4D', dimension: '2D', theaterKeyword: 'mx4d' },
  { id: '7D', label: '7D', dimension: '3D', theaterKeyword: '7d' },
];

/**
 * Filters a list of movies by selected Language codes, TMDB Genre IDs, and Format chips.
 */
export function filterMoviesBySelections(
  movies = [],
  { languages = [], genreIds = [] } = {}
) {
  if (!Array.isArray(movies)) return [];
  const langSet = new Set(languages.map((c) => String(c).toLowerCase()));
  const genreSet = new Set(genreIds.map((id) => Number(id)));

  return movies.filter((m) => {
    if (!m) return false;
    if (langSet.size > 0) {
      const orig = String(m.original_language || 'en').toLowerCase();
      const spoken = Array.isArray(m.spoken_languages)
        ? m.spoken_languages.map((s) => String(s?.iso_639_1 || '').toLowerCase())
        : [];
      const dubbed = Array.isArray(m.dubbed_languages)
        ? m.dubbed_languages.map((d) => String(d || '').toLowerCase())
        : [];
      const hasLang =
        langSet.has(orig) ||
        spoken.some((code) => langSet.has(code)) ||
        dubbed.some((code) => langSet.has(code));
      if (!hasLang) return false;
    }

    if (genreSet.size > 0) {
      const mGenres = Array.isArray(m.genre_ids)
        ? m.genre_ids.map(Number)
        : Array.isArray(m.genres)
        ? m.genres.map((g) => Number(g?.id))
        : [];
      if (!mGenres.some((gid) => genreSet.has(gid))) return false;
    }

    return true;
  });
}

export function getSelectedFormatDimension(formatIds = []) {
  if (!Array.isArray(formatIds) || formatIds.length === 0) return null;
  const has3D = formatIds.some((id) => {
    const found = MOVIE_FORMAT_CHIPS.find((f) => f.id === id);
    return found?.dimension === '3D' || /3d|7d/i.test(String(id));
  });
  return has3D ? '3D' : '2D';
}

export function getLanguageChipLabel(code) {
  const chip = MOVIE_LANGUAGE_CHIPS.find((c) => c.code === String(code || '').toLowerCase());
  return chip?.label || getLanguageLabel(code);
}
